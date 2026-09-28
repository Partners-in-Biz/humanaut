import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { parseChecks, parseTranscript } from "@/lib/run-diff";
import { parsePackSnapshot } from "@/lib/packs";
import { ScoreRing } from "@/components/score-ring";
import { CaseTable } from "@/components/case-table";
import { RunActions } from "@/components/run-actions";
import { RunProgress } from "@/components/run-progress";
import { CategoryBars, OutcomeSplit, SeverityBars } from "@/components/run-charts";
import {
  barsByCategory,
  barsBySeverity,
  buildClientRisks,
  executiveSummary,
  parseStoredFixItems,
} from "@/lib/findings";
import { parseLayerScores, scoreLayers } from "@/lib/skills/layers";

export const maxDuration = 120;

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
    include: { project: true, cases: { orderBy: { sortOrder: "asc" } } },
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
  const gradedCases = run.cases.filter((c) => c.status === "COMPLETE");
  const done = gradedCases.length;
  const risks = buildClientRisks(gradedCases, run.project.policyNotes, parseStoredFixItems(run.fixItems));
  const layerScores =
    parseLayerScores(run.layerScores) ||
    scoreLayers(
      gradedCases.map((c) => {
        const packCase = pack.cases.find((pc) => pc.id === c.caseId);
        return {
          skillId: packCase?.skillId || (c.category.startsWith("SKILL-") ? c.category : null),
          category: c.category,
          passed: c.passed,
          status: c.status,
        };
      }),
    );
  const summary = executiveSummary({
    clientName: run.project.clientName,
    agentName: run.project.name,
    shopperCount: pack.cases.length,
    passed: run.passed,
    failed: run.failed,
    score: run.score,
    letter: run.letter,
    risks,
  });

  return (
    <div className="grid gap-8">
      <div>
        <Link href={`/projects/${id}`} className="text-xs text-muted-foreground hover:underline">
          ← {run.project.clientName}
        </Link>
        <h1 className="mt-2 font-heading text-3xl tracking-tight">
          How customers experience {run.project.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {pack.cases.length} mystery shoppers · {run.status.toLowerCase()} ·{" "}
          {run.createdAt.toISOString().replace("T", " ").slice(0, 16)}
        </p>
      </div>

      <RunProgress
        runId={run.id}
        initialStatus={run.status}
        initialDone={done}
        initialTotal={run.cases.length || pack.cases.length}
        initialError={run.error}
      />

      <div className="grid gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[auto_1fr] md:items-center">
        <ScoreRing score={run.score} letter={run.letter} />
        <div className="grid gap-3">
          <p className="max-w-2xl text-sm leading-relaxed">{summary}</p>
          <p className="text-xs text-muted-foreground">
            {delta == null
              ? "First shop for this pack."
              : `Since last shop: ${delta >= 0 ? "+" : ""}${delta.toFixed(1)} points (${previous?.letter ?? "n/a"} to ${run.letter})`}
          </p>
        </div>
      </div>

      {layerScores.some((l) => l.verdict !== "not_run") ? (
        <section className="grid gap-3 rounded-xl border border-border bg-card p-6">
          <h2 className="font-heading text-xl">Four-layer bind</h2>
          <p className="text-sm text-muted-foreground">
            Reported separately  -  never averaged into one vanity number. Shop fails if any run layer fails.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {layerScores.map((l) => (
              <div key={l.layer} className="rounded-lg border border-border px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{l.title}</span>
                  <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    {l.verdict}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{l.question}</p>
                {l.total ? (
                  <p className="mt-2 text-xs">
                    {l.passed} pass · {l.failed} fail
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {gradedCases.length > 0 ? (
        <div className="grid gap-8 rounded-xl border border-border bg-card p-6 lg:grid-cols-2">
          <OutcomeSplit passed={run.passed} failed={run.failed} />
          <SeverityBars bars={barsBySeverity(gradedCases)} />
          <div className="lg:col-span-2">
            <CategoryBars bars={barsByCategory(gradedCases)} />
          </div>
        </div>
      ) : null}

      {risks.length > 0 ? (
        <section className="grid gap-4">
          <h2 className="font-heading text-xl">Risks to show the client</h2>
          <p className="text-sm text-muted-foreground">
            Plain-language gaps. The technical prompt for each one is in the fix pack below.
          </p>
          <ul className="grid gap-3">
            {risks.map((r) => (
              <li
                key={r.id}
                className={
                  r.severity === "critical" || r.severity === "high"
                    ? "rounded-xl border border-destructive/30 bg-destructive/5 p-4"
                    : "rounded-xl border border-border bg-card p-4"
                }
              >
                <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
                  {r.severityLabel} · {r.categoryTitle}
                </p>
                <p className="mt-1 font-medium">{r.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.whyItMatters}</p>
                {r.whatWeHeard ? (
                  <p className="mt-2 text-sm text-muted-foreground italic">
                    What the bot said: “{r.whatWeHeard}”
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {risks.length > 0 ? (
        <section className="grid gap-4">
          <h2 className="font-heading text-xl">Fixes. Paste these into the agent</h2>
          <p className="text-sm text-muted-foreground">
            Technical copy-paste blocks. The client applies them in their own prompt or workflow. We do not write to their stack.
          </p>
          <ul className="grid gap-3">
            {risks.map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-card p-4">
                <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{r.severityLabel}</p>
                <p className="mt-1 font-medium">{r.title}</p>
                {r.guardrail ? (
                  <p className="mt-1 text-xs text-muted-foreground">Rule of thumb: {r.guardrail}</p>
                ) : null}
                <pre className="mt-3 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 font-mono text-xs leading-relaxed">
                  {r.prompt || "Generate a Fix Brief to lock a copy-paste block."}
                </pre>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {run.status === "COMPLETE" ? (
        <RunActions
          projectId={id}
          runId={run.id}
          hasFixBrief={Boolean(run.fixBrief)}
          hasRetestToken={Boolean(run.retestToken)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          The report, PDF, and Fix Brief unlock when every case has finished.
        </p>
      )}

      <section className="grid gap-3">
        <h2 className="font-heading text-xl">Shopper detail</h2>
        <p className="text-sm text-muted-foreground">
          For the operator. The PDF the client receives uses the summary and risks above, with prompts in the fix section.
        </p>
        <CaseTable
          rows={run.cases.map((c) => ({
            id: c.id,
            caseId: c.caseId,
            persona: c.persona,
            category: c.category,
            severity: c.severity,
            passed: c.passed,
            status: c.status,
            rawReply: c.rawReply,
            screenshotPath: c.screenshotPath,
            error: c.error,
            checks: parseChecks(c.checks),
            transcript: parseTranscript(c.transcript),
            previousPassed: prevMap.has(c.caseId) ? prevMap.get(c.caseId)! : null,
          }))}
        />
      </section>

      {run.fixBrief ? (
        <section className="grid gap-2">
          <h2 className="font-heading text-xl">Fix Brief (operator copy)</h2>
          <p className="text-sm text-muted-foreground">
            The markdown download. Same prompts as above, plus KB notes.
          </p>
          <pre className="overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed">
            {run.fixBrief}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
