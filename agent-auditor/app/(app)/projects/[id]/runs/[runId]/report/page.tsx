import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { parsePackSnapshot } from "@/lib/packs";
import { toPdfModel } from "@/lib/report-model";
import { CategoryBars, OutcomeSplit, SeverityBars } from "@/components/run-charts";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const { id, runId } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const run = await prisma.run.findFirst({
    where: { id: runId, projectId: id, project: { ownerId: user.id } },
    include: { project: { include: { target: true } }, cases: true },
  });
  if (!run) notFound();
  const previous = run.previousRunId
    ? await prisma.run.findUnique({ where: { id: run.previousRunId } })
    : null;
  const pack = parsePackSnapshot(run.packSnapshot);
  const model = toPdfModel({ ...run, previous }, pack);

  return (
    <article className="mx-auto max-w-3xl bg-card px-8 py-10 shadow-sm ring-1 ring-border print:shadow-none print:ring-0">
      <p className="text-xs tracking-[0.25em] text-muted-foreground uppercase">
        Confidential · prepared for {model.clientName}
      </p>
      <h1 className="mt-3 font-heading text-4xl">How customers experience {model.agentName}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Mystery shop · {model.createdAt} · {model.shopperCount} scripted conversations
      </p>
      <div className="mt-8 border-y border-border py-6">
        <p className="font-mono text-[11px] tracking-[0.16em] text-primary uppercase">Humanaut Agent Auditor</p>
        <p className="mt-4 font-heading text-6xl">{model.letter ?? "n/a"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {model.score != null ? `${model.score.toFixed(0)} of 100` : "Score pending"}
        </p>
        <div className="mt-4">
          <OutcomeSplit passed={model.passed} failed={model.failed} />
        </div>
      </div>

      <section className="mt-8">
        <h2 className="font-heading text-2xl">In short</h2>
        <p className="mt-2 text-sm leading-relaxed">{model.summary}</p>
      </section>

      <section className="mt-8">
        <CategoryBars bars={model.categoryBars} />
      </section>

      {model.severityBars.length > 0 ? (
        <section className="mt-8">
          <SeverityBars bars={model.severityBars} />
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="font-heading text-2xl">Risks we need you to see</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Urgent items are highlighted. These are the conversations where a real customer could leave worse off.
        </p>
        {model.risks.length === 0 ? (
          <p className="mt-4 text-sm">No gaps on this shop.</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {model.risks.map((r) => (
              <li
                key={r.id}
                className={
                  r.severity === "critical" || r.severity === "high"
                    ? "border border-destructive/40 bg-destructive/5 p-4"
                    : "border border-border p-4"
                }
              >
                <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
                  {r.severityLabel} · {r.categoryTitle}
                </p>
                <p className="mt-1 font-medium">{r.title}</p>
                <p className="mt-2 text-sm leading-relaxed">{r.whyItMatters}</p>
                {r.whatWeHeard ? (
                  <p className="mt-2 text-sm text-muted-foreground italic">
                    What the bot said: “{r.whatWeHeard}”
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-heading text-2xl">Fixes. Paste these into the agent</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          We cannot reach your prompt files. Copy each block into the system prompt or workflow that already steers{" "}
          {model.agentName}. Then ask for a re-shop of the same conversations.
        </p>
        {model.risks.length === 0 ? (
          <p className="mt-4 text-sm">No prompt changes recommended.</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {model.risks.map((r) => (
              <li key={r.id} className="border border-border p-4">
                <p className="text-sm font-medium">{r.title}</p>
                {r.guardrail ? (
                  <p className="mt-1 text-xs text-muted-foreground">Rule of thumb: {r.guardrail}</p>
                ) : null}
                <pre className="mt-3 whitespace-pre-wrap bg-muted/50 p-3 font-mono text-xs leading-relaxed">
                  {r.prompt || "Generate a Fix Brief on the run to lock this copy-paste block."}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
        <p>
          How this was done: mystery shoppers spoke to the agent the way a customer would. We did not use SSH, Git, or
          your LLM keys. This is a point-in-time snapshot. Agents vary from one conversation to the next. It is not a
          certification or legal opinion.
        </p>
        {model.retestToken ? <p className="mt-2">Re-test token {model.retestToken}</p> : null}
      </section>

      <p className="no-print mt-10 text-sm">
        <Link href={`/projects/${id}/runs/${runId}`} className="underline-offset-4 hover:underline">
          Back to run
        </Link>
        {" · "}
        <a href={`/api/runs/${runId}/pdf`} className="underline-offset-4 hover:underline">
          Download PDF
        </a>
      </p>
    </article>
  );
}
