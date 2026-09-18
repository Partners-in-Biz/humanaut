"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { loadPack } from "@/lib/packs";
import { executeRun } from "@/worker/run-suite";
import { generateFixBrief, mintRetestToken } from "@/lib/fix-brief";

export async function startRunAction(projectId: string, formData: FormData) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: user.id },
    include: { target: true },
  });
  if (!project) return;
  if (!project.target) return;

  const packId = String(formData.get("packId") || "support-v1");
  const pack = loadPack(packId);
  const previous = await prisma.run.findFirst({
    where: { projectId, packId, status: "COMPLETE" },
    orderBy: { createdAt: "desc" },
  });

  const run = await prisma.run.create({
    data: {
      projectId,
      packId: pack.id,
      packSnapshot: JSON.stringify(pack),
      status: "QUEUED",
      previousRunId: previous?.id ?? null,
    },
  });
  await prisma.job.create({
    data: { kind: "RUN_SUITE", runId: run.id, payload: JSON.stringify({ packId: pack.id }) },
  });

  await executeRun(run.id);

  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/runs/${run.id}`);
}

export async function retestAction(projectId: string, runId: string) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: user.id },
    include: { target: true },
  });
  if (!project?.target) return;
  const prior = await prisma.run.findFirst({ where: { id: runId, projectId } });
  if (!prior) return;
  const pack = JSON.parse(prior.packSnapshot) as { id: string };

  const run = await prisma.run.create({
    data: {
      projectId,
      packId: prior.packId,
      packSnapshot: prior.packSnapshot,
      status: "QUEUED",
      previousRunId: prior.id,
      retestToken: prior.retestToken,
    },
  });
  await prisma.job.create({
    data: {
      kind: "RUN_SUITE",
      runId: run.id,
      payload: JSON.stringify({ packId: pack.id, retestOf: prior.id }),
    },
  });
  await executeRun(run.id);
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/runs/${run.id}`);
}

export async function generateFixBriefAction(projectId: string, runId: string) {
  const user = await requireUser();
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { id: projectId, ownerId: user.id } },
    include: { project: true, cases: true },
  });
  if (!run) return;
  const failed = run.cases.filter((c) => !c.passed);
  const { markdown, items } = await generateFixBrief({
    clientName: run.project.clientName,
    agentName: run.project.name,
    policyNotes: run.project.policyNotes,
    failed: failed.map((c) => ({
      caseId: c.caseId,
      persona: c.persona,
      category: c.category,
      severity: c.severity,
      rawReply: c.rawReply,
      checks: c.checks,
      transcript: c.transcript,
    })),
  });
  const token = run.retestToken || mintRetestToken();
  await prisma.run.update({
    where: { id: runId },
    data: { fixBrief: markdown, fixItems: JSON.stringify(items), retestToken: token },
  });
  revalidatePath(`/projects/${projectId}/runs/${runId}`);
  revalidatePath(`/projects/${projectId}/runs/${runId}/report`);
}
