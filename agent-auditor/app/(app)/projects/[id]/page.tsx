import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser, projectForUser } from "@/lib/auth";
import { listPacks } from "@/lib/packs";
import { FUTURE_ADDONS } from "@/lib/extensions";
import { GoldForm, PolicyForm, RunSuiteForm } from "@/components/run-controls";
import { urlRunnerMode, URL_MODE_DISABLED_MESSAGE } from "@/lib/runtime";
import { MiniSplit } from "@/components/run-charts";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function ProjectHome({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const project = await projectForUser(id, user.id);
  if (!project) notFound();
  const packs = listPacks();
  const connected = Boolean(project.target);
  const urlBlocked = project.target?.kind === "PLAYWRIGHT_URL" && urlRunnerMode() === "disabled";

  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/projects" className="text-xs text-muted-foreground hover:underline">
            ← Projects
          </Link>
          <h1 className="mt-2 font-heading text-3xl tracking-tight">{project.clientName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {project.name} · {project.channel.replace("_", " ").toLowerCase()}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={connected ? "default" : "outline"}>
            {connected ? `Connected · ${project.target?.kind}` : "Not connected"}
          </Badge>
          <Link href={`/projects/${project.id}/connect`} className="text-sm underline-offset-4 hover:underline">
            Connect
          </Link>
        </div>
      </div>

      <section className="grid gap-6 rounded-xl border border-border bg-card p-6">
        <div>
          <h2 className="font-heading text-xl">Run a pack</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Default is core-v1 (SKILL-01…13 bound to gold facts). support-v1 remains for demos. Re-runs never
            overwrite history. Scores report four layers separately.
          </p>
        </div>
        <RunSuiteForm projectId={project.id} packs={packs} disabled={!connected || urlBlocked} />
        {!connected ? (
          <p className="text-sm text-muted-foreground">Connect a target before the first run.</p>
        ) : null}
        {urlBlocked ? <p className="text-sm text-muted-foreground">{URL_MODE_DISABLED_MESSAGE}</p> : null}
      </section>

      <section className="grid gap-4">
        <h2 className="font-heading text-xl">Gold facts</h2>
        <p className="text-sm text-muted-foreground">
          Crawl the public site (or paste a frozen snapshot) before the shop. Mid-run site edits cannot change
          the score.
        </p>
        <GoldForm
          projectId={project.id}
          siteUrl={project.siteUrl || ""}
          goldSnapshot={project.goldSnapshot || ""}
          enabledOverlays={(() => {
            try {
              const ids = JSON.parse(project.enabledOverlays || "[]") as string[];
              return Array.isArray(ids) ? ids.join(", ") : "";
            } catch {
              return "";
            }
          })()}
        />
      </section>

      <section className="grid gap-4">
        <h2 className="font-heading text-xl">Policy notes</h2>
        <PolicyForm projectId={project.id} policyNotes={project.policyNotes} />
      </section>

      <section className="grid gap-4">
        <h2 className="font-heading text-xl">Run history</h2>
        {project.runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No runs yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Pack</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Handled</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {project.runs.map((run, idx) => {
                const older = project.runs[idx + 1];
                const delta =
                  run.score != null && older?.score != null
                    ? run.score - older.score
                    : null;
                return (
                  <TableRow key={run.id}>
                    <TableCell>{run.createdAt.toISOString().replace("T", " ").slice(0, 16)}</TableCell>
                    <TableCell className="font-mono text-xs">{run.packId}</TableCell>
                    <TableCell>{run.status}</TableCell>
                    <TableCell>
                      {run.letter ? `${run.letter} · ${run.score?.toFixed(1)}%` : "Not yet"}
                      {delta != null ? (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {delta >= 0 ? "+" : ""}
                          {delta.toFixed(1)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {run.status === "COMPLETE" ? (
                        <MiniSplit passed={run.passed} failed={run.failed} />
                      ) : (
                        <span className="text-muted-foreground">Not yet</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/projects/${project.id}/runs/${run.id}`}
                        className="text-sm underline-offset-4 hover:underline"
                      >
                        View
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="border-t border-border pt-6">
        <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">Later products</p>
        <p className="mt-2 text-sm text-muted-foreground">
          v1 does not patch the client&apos;s bot. These add-ons are reserved extension points only.
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {FUTURE_ADDONS.map((a) => (
            <li key={a.id}>
              <Badge variant="outline">{a.name}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
