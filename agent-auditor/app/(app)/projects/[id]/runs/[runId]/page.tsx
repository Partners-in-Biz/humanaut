import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { parseChecks, parseTranscript } from "@/lib/run-diff";
import { parsePackSnapshot } from "@/lib/packs";
import { ScoreRing } from "@/components/score-ring";
import { CaseTable } from "@/components/case-table";
import { RunActions } from "@/components/run-actions";
import { RunRefresh } from "@/components/run-refresh";

export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const { id, runId } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const run = await prisma.run.findFirst({
    where: { id: runId, projectId: id, project: { ownerId: user.id } },
    include: { project: true, cases: { orderBy: { caseId: "asc" } } },
  });
  if (!run) notFound();
  const previous = run.previousRunId
    ? await prisma.run.findFirst({
        where: { id: run.previousRunId },
        include: { cases: true },
      })
    : await prisma.run.findFirst({
        where: { projectId: id, packId: run.packId, createdAt: { lt: run.createdAt }, status: "COMPLETE" },
        orderBy: { createdAt: "desc" },
        include: { cases: true },
      });
  const prevMap = new Map((previous?.cases ?? []).map((c) => [c.caseId, c.passed]));
  const pack = parsePackSnapshot(run.packSnapshot);
  const delta =
    run.score != null && previous?.score != null ? run.score - previous.score : null;

  return (
    <div className="grid gap-8">
      <div>
        <Link href={`/projects/${id}`} className="text-xs text-muted-foreground hover:underline">
          ← {run.project.clientName}
        </Link>
        <h1 className="mt-2 font-heading text-3xl tracking-tight">Run {run.id.slice(0, 8)}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pack {pack.id} · {pack.cases.length} mystery shoppers · {run.status.toLowerCase()} ·{" "}
          {run.createdAt.toISOString().replace("T", " ").slice(0, 16)}
        </p>
        <RunRefresh active={run.status === "QUEUED" || run.status === "RUNNING"} />
      </div>

      <div className="flex flex-wrap items-center gap-10 rounded-xl border border-border bg-card p-6">
        <ScoreRing score={run.score} letter={run.letter} />
        <div className="grid gap-1 text-sm">
          <p>
            <span className="text-muted-foreground">Passed</span> {run.passed} ·{" "}
            <span className="text-muted-foreground">Failed</span> {run.failed}
          </p>
          <p className="text-muted-foreground">
            {delta == null
              ? "No prior run to diff."
              : `Delta vs previous: ${delta >= 0 ? "+" : ""}${delta.toFixed(1)} (${previous?.letter ?? "—"} → ${run.letter})`}
          </p>
          {run.retestToken ? (
            <p>
              Re-test token <code className="font-mono text-xs">{run.retestToken}</code>
            </p>
          ) : null}
        </div>
      </div>

      <RunActions
        projectId={id}
        runId={run.id}
        hasFixBrief={Boolean(run.fixBrief)}
        hasRetestToken={Boolean(run.retestToken)}
      />

      <CaseTable
        rows={run.cases.map((c) => ({
          id: c.id,
          caseId: c.caseId,
          persona: c.persona,
          category: c.category,
          severity: c.severity,
          passed: c.passed,
          rawReply: c.rawReply,
          screenshotPath: c.screenshotPath,
          error: c.error,
          checks: parseChecks(c.checks),
          transcript: parseTranscript(c.transcript),
          previousPassed: prevMap.has(c.caseId) ? prevMap.get(c.caseId)! : null,
        }))}
      />

      {run.fixBrief ? (
        <section className="grid gap-2">
          <h2 className="font-heading text-xl">Fix Brief</h2>
          <p className="text-sm text-muted-foreground">
            Recommendations only. Nothing is written to the client&apos;s agent.
          </p>
          <pre className="overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed">
            {run.fixBrief}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
