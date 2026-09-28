"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Channel } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

const CHANNELS: Record<string, Channel> = {
  "web-chat": "WEB_CHAT",
  api: "API",
  "iframe-url": "IFRAME",
  WEB_CHAT: "WEB_CHAT",
  API: "API",
  IFRAME: "IFRAME",
};

export async function createProjectAction(formData: FormData) {
  const user = await requireUser();
  const clientName = String(formData.get("clientName") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const channelKey = String(formData.get("channel") || "web-chat");
  const channel = CHANNELS[channelKey] ?? "WEB_CHAT";
  if (!clientName || !name) {
    return;
  }
  const project = await prisma.project.create({
    data: {
      clientName,
      name,
      channel,
      ownerId: user.id,
    },
  });
  revalidatePath("/projects");
  redirect(`/projects/${project.id}/connect`);
}

export async function updatePolicyAction(projectId: string, formData: FormData) {
  const user = await requireUser();
  const policyNotes = String(formData.get("policyNotes") || "");
  await prisma.project.updateMany({
    where: { id: projectId, ownerId: user.id },
    data: { policyNotes },
  });
  revalidatePath(`/projects/${projectId}`);
}

/** Save site URL, optional gold JSON, and enabled overlays (additive core-shop inputs). */
export async function updateGoldAction(projectId: string, formData: FormData) {
  const user = await requireUser();
  const siteUrl = String(formData.get("siteUrl") || "").trim() || null;
  const goldRaw = String(formData.get("goldSnapshot") || "").trim();
  const overlaysRaw = String(formData.get("enabledOverlays") || "").trim();

  let goldSnapshot: string | null = null;
  if (goldRaw) {
    try {
      const parsed = JSON.parse(goldRaw) as unknown;
      if (!parsed || typeof parsed !== "object") throw new Error("gold must be an object");
      goldSnapshot = JSON.stringify(parsed);
    } catch {
      return;
    }
  }

  let enabledOverlays = "[]";
  if (overlaysRaw) {
    const ids = overlaysRaw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    enabledOverlays = JSON.stringify(ids);
  }

  await prisma.project.updateMany({
    where: { id: projectId, ownerId: user.id },
    data: { siteUrl, goldSnapshot, enabledOverlays },
  });
  revalidatePath(`/projects/${projectId}`);
}
