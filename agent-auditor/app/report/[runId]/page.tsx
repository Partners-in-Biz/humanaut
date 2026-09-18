import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export default async function ReportAlias({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { ownerId: user.id } },
  });
  if (!run) redirect("/projects");
  redirect(`/projects/${run.projectId}/runs/${run.id}/report`);
}
