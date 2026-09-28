"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { buildGoldSnapshot } from "@/lib/gold/crawl";
import { parseGoldSnapshot } from "@/lib/gold/extract";
import { resolvePackForRun } from "@/lib/packs";
import { ensurePendingCases } from "@/lib/run-engine";
import { generateFixBrief, mintRetestToken } from "@/lib/fix-brief";

function parseOverlays(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function startRunAction(projectId: string, formData: FormData) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: user.id },
    include: { target: true },
  });
  if (!project?.target) return;

  const packId = String(formData.get("packId") || "core-v1");
  const overlayIds = parseOverlays(project.enabledOverlays);
  const storedGold = parseGoldSnapshot(project.goldSnapshot);
  const gold = await buildGoldSnapshot({
    siteUrl: project.siteUrl || project.target.url || null,
    storedGold,
    policyNotes: project.policyNotes,
  });
  const pack = resolvePackForRun(packId, gold, overlayIds);

  const previous = await prisma.run.findFirst({
    where: { projectId, packId: pack.id, status: "COMPLETE" },
    orderBy: { createdAt: "desc" },
  });

  const run = await prisma.run.create({
    data: {
      projectId,
      packId: pack.id,
      packSnapshot: JSON.stringify(pack),
      goldSnapshot: JSON.stringify(gold),
      status: "QUEUED",
      previousRunId: previous?.id ?? null,
    },
  });
  await prisma.job.create({
    data: { kind: "RUN_SUITE", runId: run.id, payload: JSON.stringify({ packId: pack.id }) },
  });
  await ensurePendingCases(run.id);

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

  const run = await prisma.run.create({
    data: {
      projectId,
      packId: prior.packId,
      packSnapshot: prior.packSnapshot,
      goldSnapshot: prior.goldSnapshot,
      status: "QUEUED",
      previousRunId: prior.id,
      retestToken: prior.retestToken,
    },
  });
  await prisma.job.create({
    data: {
      kind: "RUN_SUITE",
      runId: run.id,
      payload: JSON.stringify({ packId: prior.packId, retestOf: prior.id }),
    },
  });
  await ensurePendingCases(run.id);
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/runs/${run.id}`);
}

export async function generateFixBriefAction(projectId: string, runId: string) {
  const user = await requireUser();
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { id: projectId, ownerId: user.id } },
    include: { project: true, cases: true },
  });
  if (!run || run.status !== "COMPLETE") return;
  const failed = run.cases.filter((c) => c.status === "COMPLETE" && !c.passed);
  const gold = parseGoldSnapshot(run.goldSnapshot) || parseGoldSnapshot(run.project.goldSnapshot);
  const { markdown, items } = await generateFixBrief({
    clientName: run.project.clientName,
    agentName: run.project.name,
    policyNotes: run.project.policyNotes,
    gold,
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
