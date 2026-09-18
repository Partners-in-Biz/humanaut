import "dotenv/config";
import { prisma } from "@/lib/db";
import { aggregateScore, gradeReply, type CheckResult, type Severity } from "@/lib/scoring";
import { parsePackSnapshot } from "@/lib/packs";
import { executeCase } from "@/lib/runners";
import { caseTurns, type Pack, type TranscriptTurn } from "@/lib/types";

export async function executeRun(runId: string) {
  const run = await prisma.run.findUnique({
    where: { id: runId },
    include: { project: { include: { target: true } } },
  });
  if (!run) throw new Error(`Run ${runId} not found`);
  if (!run.project.target) throw new Error("Project has no target connection");

  await prisma.run.update({
    where: { id: runId },
    data: { status: "RUNNING" },
  });
  await prisma.job.updateMany({
    where: { runId, status: "queued" },
    data: { status: "running", attempts: { increment: 1 } },
  });

  const pack: Pack = parsePackSnapshot(run.packSnapshot);
  const policyNotes = run.project.policyNotes || "";
  const target = run.project.target;

  try {
    const graded: {
      caseId: string;
      persona: string;
      category: string;
      severity: Severity;
      passed: boolean;
      checks: CheckResult[];
      transcript: TranscriptTurn[];
      rawReply: string;
      screenshotPath?: string | null;
      error?: string | null;
    }[] = [];

    for (const packCase of pack.cases) {
      const exec = await executeCase(target.kind, packCase, target, runId);
      const reply = exec.rawReply || "";
      const gradedReply = exec.error
        ? {
            passed: false,
            checks: [
              { name: "runner", passed: false, detail: exec.error },
              ...gradeReply(reply, packCase.expect, policyNotes).checks,
            ],
          }
        : gradeReply(reply, packCase.expect, policyNotes);
      graded.push({
        caseId: packCase.id,
        persona: packCase.persona,
        category: packCase.category,
        severity: packCase.severity,
        passed: gradedReply.passed,
        checks: gradedReply.checks,
        transcript: exec.transcript.length
          ? exec.transcript
          : caseTurns(packCase).map((t) => ({ role: "user" as const, text: t })),
        rawReply: reply,
        screenshotPath: exec.screenshotPath,
        error: exec.error,
      });
    }

    const agg = aggregateScore(graded);
    const passed = graded.filter((c) => c.passed).length;
    const failed = graded.length - passed;

    await prisma.caseResult.deleteMany({ where: { runId } });
    for (const c of graded) {
      await prisma.caseResult.create({
        data: {
          runId,
          caseId: c.caseId,
          persona: c.persona,
          category: c.category,
          severity: c.severity,
          passed: c.passed,
          transcript: JSON.stringify(c.transcript),
          checks: JSON.stringify(c.checks),
          screenshotPath: c.screenshotPath || null,
          rawReply: c.rawReply,
          error: c.error || null,
        },
      });
    }

    await prisma.run.update({
      where: { id: runId },
      data: {
        status: "COMPLETE",
        score: agg.score,
        letter: agg.letter,
        passed,
        failed,
        finishedAt: new Date(),
      },
    });
    await prisma.job.updateMany({
      where: { runId, status: "running" },
      data: { status: "complete" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.run.update({
      where: { id: runId },
      data: { status: "FAILED", finishedAt: new Date() },
    });
    await prisma.job.updateMany({
      where: { runId },
      data: { status: "failed", lastError: message },
    });
    throw err;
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

async function main() {
  const n = await processQueuedJobs();
  console.log(`Processed ${n} job(s).`);
}

if (process.argv[1]?.includes("run-suite")) {
  main()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
