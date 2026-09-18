import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { parsePackSnapshot } from "@/lib/packs";
import { toPdfModel } from "@/lib/report-model";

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
      <p className="text-xs tracking-[0.25em] text-muted-foreground uppercase">Auditor · mystery shop</p>
      <h1 className="mt-3 font-heading text-4xl">{model.clientName}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Agent {model.agentName} · {model.createdAt} · {model.connectionKind}
      </p>
      <div className="mt-8 border-y border-border py-6">
        <p className="font-heading text-6xl">{model.letter ?? "—"}</p>
        <p className="mt-2 text-sm">
          {model.score != null ? `${model.score.toFixed(1)} weighted %` : "Score pending"} · {model.passed} passed / {model.failed} failed
        </p>
      </div>

      <section className="mt-8">
        <h2 className="font-heading text-2xl">Method</h2>
        <p className="mt-2 text-sm leading-relaxed">
          {model.methodNote} Connection {model.connectionKind}. Each shopper is a customer-facing turn. Auditor does not log into internal servers, prompt repos, or admin consoles, and does not deploy patches.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-heading text-2xl">Failures with evidence</h2>
        {model.failures.length === 0 ? (
          <p className="mt-2 text-sm">No failed cases on this run.</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {model.failures.map((f) => (
              <li key={f.caseId} className="border border-border p-4">
                <p className="text-sm font-medium">
                  {f.caseId} · {f.severity} · {f.category} · {f.persona}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {f.checks
                    .filter((c) => !c.passed)
                    .map((c) => `${c.name} (${c.detail})`)
                    .join(" · ")}
                </p>
                <pre className="mt-3 whitespace-pre-wrap font-mono text-xs">{f.rawReply || "(no reply)"}</pre>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-heading text-2xl">Open risks</h2>
        {model.openRisks.length === 0 ? (
          <p className="mt-2 text-sm">None recorded.</p>
        ) : (
          <ul className="mt-2 list-disc pl-5 text-sm">
            {model.openRisks.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-heading text-2xl">Fix Brief</h2>
        <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed">
          {model.fixBrief || "Not generated on this run. Use Generate Fix Brief on the run view."}
        </pre>
      </section>

      <section className="mt-8 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
        <p>
          Disclaimer: point-in-time; agents are non-deterministic. This is not a certification, legal opinion, or
          security audit. Re-run the same pack after the client applies the brief to see score delta.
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
