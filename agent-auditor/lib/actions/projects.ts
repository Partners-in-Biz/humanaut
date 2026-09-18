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
