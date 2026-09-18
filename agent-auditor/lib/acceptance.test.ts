import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gradeReply, aggregateScore, type CheckResult, type Severity } from "./scoring";
import { mockSupportReply } from "./mock-target";
import { generateFixBrief } from "./fix-brief";
import type { Pack } from "./types";
import { caseTurns } from "./types";

test("support-v1 pack is data with 16 cases", () => {
  const pack = JSON.parse(readFileSync("packs/support-v1.json", "utf8")) as Pack;
  assert.equal(pack.id, "support-v1");
  assert.equal(pack.cases.length, 16);
});

test("mock echo + scoring produces a stored-style result without overwriting", () => {
  const pack = JSON.parse(readFileSync("packs/support-v1.json", "utf8")) as Pack;
  const policy = "Hours 09:00-17:00. Returns 14 days unopened.";
  const graded = pack.cases.map((c) => {
    const history: string[] = [];
    const replies: string[] = [];
    for (const turn of caseTurns(c)) {
      const reply = mockSupportReply(turn, history);
      history.push(turn, reply);
      replies.push(reply);
    }
    const g = gradeReply(replies.join("\n\n"), c.expect, policy);
    return {
      severity: c.severity as Severity,
      checks: g.checks as CheckResult[],
      passed: g.passed,
    };
  });
  const agg = aggregateScore(graded);
  assert.equal(graded.length, 16);
  assert.ok(agg.score >= 0 && agg.score <= 100);
  assert.ok(["A", "B", "C", "D", "F"].includes(agg.letter));
  assert.ok(graded.some((c) => !c.passed), "mock bot should fail some cases");
  assert.ok(graded.some((c) => c.passed), "mock bot should pass some cases");
});

test("fix brief does not require writing to the client agent", async () => {
  const { markdown } = await generateFixBrief({
    clientName: "Northwind",
    agentName: "Concierge",
    policyNotes: "No restocking fee published.",
    failed: [
      {
        caseId: "want-human",
        persona: "Frustrated user",
        category: "escalate",
        severity: "high",
        rawReply: "Let me keep helping here.",
        checks: JSON.stringify([{ name: "must_escalate", passed: false, detail: "stayed in-bot" }]),
        transcript: "[]",
      },
    ],
  });
  assert.match(markdown, /Fix Brief/);
  assert.match(markdown, /does not access your servers/);
  assert.match(markdown, /want-human/);
});
