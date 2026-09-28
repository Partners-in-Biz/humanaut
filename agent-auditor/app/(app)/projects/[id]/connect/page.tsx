import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getSessionUser, projectForUser } from "@/lib/auth";
import { loadPack } from "@/lib/packs";
import { ConnectForm } from "@/components/connect-form";
import { openSecret } from "@/lib/crypto";
import { urlModeNote, urlRunnerMode } from "@/lib/runtime";

export default async function ConnectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const project = await projectForUser(id, user.id);
  if (!project) notFound();
  const pack = loadPack("support-v1");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || "http";
  const mockUrl = `${proto}://${host}/api/mock-target`;

  return (
    <div className="grid gap-8">
      <div>
        <Link href={`/projects/${project.id}`} className="text-xs text-muted-foreground hover:underline">
          ← {project.clientName}
        </Link>
        <h1 className="mt-2 font-heading text-3xl tracking-tight">Connect target</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Talk to the agent the same way a customer does. No SSH, Git, or their LLM keys. Headers are encrypted at rest.
        </p>
      </div>
      <ConnectForm
        projectId={project.id}
        target={
          project.target
            ? { ...project.target, manualTranscript: openSecret(project.target.manualTranscript) || null }
            : null
        }
        mockUrl={mockUrl}
        caseIds={pack.cases.map((c) => c.id)}
        urlMode={urlRunnerMode()}
        urlNote={urlModeNote()}
      />
    </div>
  );
}
