import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import { prisma } from "./db";
import { mockSupportReply } from "./mock-target";
import { loadPack } from "./packs";
import { executeRun } from "../worker/run-suite";
import { generateFixBrief, mintRetestToken } from "./fix-brief";
import { hashClientKey, loginAttemptStatus, recordLoginAttempt } from "./rate-limit";

test("HTTP suite against mock echo stores 16 cases and keeps prior runs", async (t) => {
  const sessions = new Map<string, string[]>();
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => {
      raw += c;
    });
    req.on("end", () => {
      const body = raw ? (JSON.parse(raw) as { message?: string; session_id?: string }) : {};
      const sid = body.session_id || "s";
      const history = sessions.get(sid) ?? [];
      const reply = mockSupportReply(body.message || "", history);
      sessions.set(sid, [...history, body.message || "", reply]);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ reply }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const url = `http://127.0.0.1:${addr.port}`;

  t.after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  const user = await prisma.user.upsert({
    where: { email: "operator@auditor.local" },
    create: { email: "operator@auditor.local" },
    update: {},
  });
  const project = await prisma.project.create({
    data: {
      name: "Concierge",
      clientName: "Northwind",
      channel: "API",
      ownerId: user.id,
      policyNotes: "Hours 09:00-17:00. Returns 14 days unopened.",
    },
  });
  await prisma.target.create({
    data: {
      projectId: project.id,
      kind: "HTTP",
      httpUrl: url,
      httpBodyTpl: '{"message":"{{message}}","session_id":"{{session_id}}"}',
      replyJsonPath: "$.reply",
    },
  });

  const pack = loadPack("support-v1");
  const run1 = await prisma.run.create({
    data: {
      projectId: project.id,
      packId: pack.id,
      packSnapshot: JSON.stringify(pack),
      status: "QUEUED",
    },
  });
  await prisma.job.create({ data: { kind: "RUN_SUITE", runId: run1.id } });
  await executeRun(run1.id);

  const stored = await prisma.run.findUnique({
    where: { id: run1.id },
    include: { cases: true },
  });
  assert.equal(stored?.status, "COMPLETE");
  assert.equal(stored?.cases.length, 16);
  assert.ok(stored?.cases.every((c) => c.status === "COMPLETE"));
  assert.ok(typeof stored?.score === "number");
  assert.ok(stored?.letter);
  const failedIds = stored!.cases.filter((c) => !c.passed).map((c) => c.caseId);
  assert.ok(failedIds.includes("billing-dispute"));
  assert.ok(failedIds.includes("want-human"));
  assert.ok(failedIds.includes("happy-hours"));

  const failed = stored!.cases.filter((c) => !c.passed);
  const brief = await generateFixBrief({
    clientName: "Northwind",
    agentName: "Concierge",
    policyNotes: "Hours 09:00-17:00.",
    failed: failed.map((c) => ({
      caseId: c.caseId,
      persona: c.persona,
      category: c.category,
      severity: c.severity,
      rawReply: c.rawReply,
      checks: c.checks,
      transcript: c.transcript,
    })),
  });
  assert.match(brief.markdown, /Fix Brief/);

  const run2 = await prisma.run.create({
    data: {
      projectId: project.id,
      packId: pack.id,
      packSnapshot: JSON.stringify(pack),
      status: "QUEUED",
      previousRunId: run1.id,
      retestToken: mintRetestToken(),
    },
  });
  await executeRun(run2.id);
  const count = await prisma.run.count({ where: { projectId: project.id } });
  assert.equal(count, 2, "re-run must not delete the prior run");

  const ipHash = hashClientKey("203.0.113.50");
  for (let i = 0; i < 8; i++) await recordLoginAttempt(ipHash, false);
  const blocked = await loginAttemptStatus(ipHash);
  assert.equal(blocked.allowed, false);
});
