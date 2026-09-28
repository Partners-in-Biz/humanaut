import { prisma } from "@/lib/db";
import { parseGoldSnapshot } from "@/lib/gold/extract";
import { parsePackSnapshot } from "@/lib/packs";
import { executeCase } from "@/lib/runners";
import { URL_MODE_DISABLED_MESSAGE, urlRunnerMode } from "@/lib/runtime";
import { aggregateScore, gradeReply, type CheckResult, type Severity } from "@/lib/scoring";
import { scoreLayers } from "@/lib/skills/layers";
import { caseTurns, type Pack, type TranscriptTurn } from "@/lib/types";

const STALE_CASE_MS = 90_000;

export type StepResult = {
  status: "QUEUED" | "RUNNING" | "COMPLETE" | "FAILED";
  done: number;
  total: number;
  currentCaseId: string | null;
  error: string | null;
};

export async function ensurePendingCases(runId: string) {
  const run = await prisma.run.findUnique({ where: { id: runId } });
  if (!run) throw new Error(`Run ${runId} not found`);
  const existing = await prisma.caseResult.count({ where: { runId } });
  if (existing > 0) return;
  const pack = parsePackSnapshot(run.packSnapshot);
  await prisma.caseResult.createMany({
    data: pack.cases.map((packCase, index) => ({
      runId,
      sortOrder: index,
      caseId: packCase.id,
      persona: packCase.persona,
      category: packCase.category,
      severity: packCase.severity,
      status: "PENDING" as const,
      passed: false,
      transcript: "[]",
      checks: "[]",
    })),
    skipDuplicates: true,
  });
}

export async function stepRun(runId: string): Promise<StepResult> {
  const run = await prisma.run.findUnique({
    where: { id: runId },
    include: { project: { include: { target: true } } },
  });
  if (!run) throw new Error(`Run ${runId} not found`);
  if (run.status === "COMPLETE" || run.status === "FAILED") return progress(runId, null);

  if (!run.project.target) {
    return failRun(runId, "This project has no connection yet. Open Connect and save an HTTP or manual target.");
  }
  if (run.project.target.kind === "PLAYWRIGHT_URL" && urlRunnerMode() === "disabled") {
    await prisma.caseResult.deleteMany({ where: { runId, status: "PENDING" } });
    return failRun(runId, URL_MODE_DISABLED_MESSAGE);
  }

  await ensurePendingCases(runId);
  if (run.status === "QUEUED") {
    await prisma.run.update({ where: { id: runId }, data: { status: "RUNNING" } });
    await prisma.job.updateMany({
      where: { runId, status: "queued" },
      data: { status: "running", attempts: { increment: 1 } },
    });
  }

  const claimed = await claimNext(runId);
  if (!claimed) return finalizeIfIdle(runId);

  const pack: Pack = parsePackSnapshot(run.packSnapshot);
  const packCase = pack.cases.find((item) => item.id === claimed.caseId);
  try {
    if (!packCase) throw new Error(`Case ${claimed.caseId} is missing from the pack snapshot.`);
    const exec = await executeCase(run.project.target.kind, packCase, run.project.target, runId);
    const reply = exec.rawReply || "";
    const gold =
      parseGoldSnapshot(run.goldSnapshot) ||
      pack.gold ||
      parseGoldSnapshot(run.project.goldSnapshot);
    const gradeCtx = { policyNotes: run.project.policyNotes || "", gold };
    const gradedReply = exec.error
      ? {
          passed: false,
          checks: [
            { name: "runner", passed: false, detail: exec.error },
            ...gradeReply(reply, packCase.expect, gradeCtx).checks,
          ],
        }
      : gradeReply(reply, packCase.expect, gradeCtx);
    const transcript: TranscriptTurn[] = exec.transcript.length
      ? exec.transcript
      : caseTurns(packCase).map((text) => ({ role: "user" as const, text }));
    await prisma.caseResult.update({
      where: { id: claimed.id },
      data: {
        status: "COMPLETE",
        passed: gradedReply.passed,
        checks: JSON.stringify(gradedReply.checks),
        transcript: JSON.stringify(transcript),
        rawReply: reply,
        screenshotPath: exec.screenshotPath || null,
        error: exec.error || null,
        finishedAt: new Date(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const checks: CheckResult[] = [{ name: "runner", passed: false, detail: message }];
    await prisma.caseResult.update({
      where: { id: claimed.id },
      data: {
        status: "COMPLETE",
        passed: false,
        checks: JSON.stringify(checks),
        error: message,
        finishedAt: new Date(),
      },
    });
  }

  return finalizeIfIdle(runId, claimed.caseId);
}

export async function executeRun(runId: string) {
  await ensurePendingCases(runId);
  for (let i = 0; i < 48; i++) {
    const step = await stepRun(runId);
    if (step.status === "COMPLETE" || step.status === "FAILED") return step;
  }
  throw new Error(`Run ${runId} did not finish.`);
}

async function claimNext(runId: string) {
  const staleBefore = new Date(Date.now() - STALE_CASE_MS);
  await prisma.caseResult.updateMany({
    where: { runId, status: "RUNNING", startedAt: { lt: staleBefore } },
    data: { status: "PENDING", startedAt: null },
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    const claimed = await prisma.$transaction(async (tx) => {
      const row = await tx.caseResult.findFirst({
        where: { runId, status: "PENDING" },
        orderBy: { sortOrder: "asc" },
      });
      if (!row) return null;
      const updated = await tx.caseResult.updateMany({
        where: { id: row.id, status: "PENDING" },
        data: { status: "RUNNING", startedAt: new Date() },
      });
      if (updated.count !== 1) return null;
      return row;
    });
    if (claimed) return claimed;
  }
  return null;
}

async function finalizeIfIdle(runId: string, currentCaseId: string | null = null): Promise<StepResult> {
  const open = await prisma.caseResult.count({
    where: { runId, status: { in: ["PENDING", "RUNNING"] } },
  });
  if (open > 0) {
    await writeCounts(runId);
    return progress(runId, currentCaseId);
  }

  const cases = await prisma.caseResult.findMany({ where: { runId }, orderBy: { sortOrder: "asc" } });
  const pack = parsePackSnapshot(
    (await prisma.run.findUnique({ where: { id: runId }, select: { packSnapshot: true } }))
      ?.packSnapshot || "{}",
  );
  const graded = cases.map((item) => ({
    severity: item.severity as Severity,
    passed: item.passed,
    checks: parseChecks(item.checks),
  }));
  const agg = aggregateScore(graded);
  const layers = scoreLayers(
    cases.map((item) => {
      const packCase = pack.cases.find((c) => c.id === item.caseId);
      return {
        skillId: packCase?.skillId || (item.category.startsWith("SKILL-") ? item.category : null),
        category: item.category,
        passed: item.passed,
        status: item.status,
        checks: parseChecks(item.checks),
      };
    }),
  );
  const passed = cases.filter((item) => item.passed).length;
  await prisma.run.updateMany({
    where: { id: runId, status: { in: ["QUEUED", "RUNNING"] } },
    data: {
      status: "COMPLETE",
      score: agg.score,
      letter: agg.letter,
      layerScores: JSON.stringify(layers),
      passed,
      failed: cases.length - passed,
      error: null,
      finishedAt: new Date(),
    },
  });
  await prisma.job.updateMany({
    where: { runId, status: { in: ["queued", "running"] } },
    data: { status: "complete" },
  });
  return progress(runId, currentCaseId);
}

async function failRun(runId: string, message: string): Promise<StepResult> {
  await prisma.run.updateMany({
    where: { id: runId, status: { in: ["QUEUED", "RUNNING"] } },
    data: { status: "FAILED", error: message, finishedAt: new Date() },
  });
  await prisma.job.updateMany({
    where: { runId },
    data: { status: "failed", lastError: message },
  });
  return progress(runId, null);
}

async function writeCounts(runId: string) {
  const cases = await prisma.caseResult.findMany({
    where: { runId, status: "COMPLETE" },
    select: { passed: true },
  });
  const passed = cases.filter((item) => item.passed).length;
  await prisma.run.updateMany({
    where: { id: runId, status: { in: ["QUEUED", "RUNNING"] } },
    data: { passed, failed: cases.length - passed },
  });
}

async function progress(runId: string, currentCaseId: string | null): Promise<StepResult> {
  const run = await prisma.run.findUnique({ where: { id: runId } });
  const grouped = await prisma.caseResult.groupBy({
    by: ["status"],
    where: { runId },
    _count: { _all: true },
  });
  const total = grouped.reduce((sum, row) => sum + row._count._all, 0);
  const done = grouped.find((row) => row.status === "COMPLETE")?._count._all ?? 0;
  return {
    status: run?.status ?? "FAILED",
    done,
    total,
    currentCaseId,
    error: run?.error ?? null,
  };
}

function parseChecks(raw: string): CheckResult[] {
  try {
    const parsed = JSON.parse(raw) as CheckResult[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function processQueuedJobs(limit = 5) {
  const jobs = await prisma.job.findMany({
    where: { status: "queued", kind: "RUN_SUITE" },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  for (const job of jobs) {
    if (job.runId) await executeRun(job.runId);
  }
  return jobs.length;
}
