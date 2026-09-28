"use server";

import { revalidatePath } from "next/cache";
import type { TargetKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { encryptSecret, sealSecret } from "@/lib/crypto";
import { httpConfigFromTarget } from "@/lib/runners";
import { runHttpCase } from "@/lib/runners/http";
import { pingPlaywright } from "@/lib/runners/playwright";
import { loadPack } from "@/lib/packs";
import { URL_MODE_DISABLED_MESSAGE, urlRunnerMode } from "@/lib/runtime";

export async function saveTargetAction(projectId: string, formData: FormData) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({ where: { id: projectId, ownerId: user.id } });
  if (!project) return;

  const kind = String(formData.get("kind") || "HTTP") as TargetKind;
  const headersRaw = String(formData.get("httpHeaders") || "").trim();
  const pageHeadersRaw = String(formData.get("pageHeaders") || "").trim();
  const existing = await prisma.target.findUnique({ where: { projectId } });

  const data = {
    kind,
    url: existing?.url ?? null,
    widgetSelector: existing?.widgetSelector ?? null,
    inputSelector: existing?.inputSelector ?? null,
    sendSelector: existing?.sendSelector ?? null,
    replySelector: existing?.replySelector ?? null,
    pageHeadersEnc: existing?.pageHeadersEnc ?? null,
    httpUrl: existing?.httpUrl ?? null,
    httpMethod: existing?.httpMethod ?? "POST",
    httpHeadersEnc: existing?.httpHeadersEnc ?? null,
    httpBodyTpl: existing?.httpBodyTpl ?? '{"message":"{{message}}","session_id":"{{session_id}}"}',
    replyJsonPath: existing?.replyJsonPath ?? "$.reply",
    manualTranscript: existing?.manualTranscript ?? null,
  };

  if (kind === "PLAYWRIGHT_URL") {
    data.url = String(formData.get("url") || "") || null;
    data.widgetSelector = String(formData.get("widgetSelector") || "") || null;
    data.inputSelector = String(formData.get("inputSelector") || "") || null;
    data.sendSelector = String(formData.get("sendSelector") || "") || null;
    data.replySelector = String(formData.get("replySelector") || "") || null;
    if (pageHeadersRaw) data.pageHeadersEnc = encryptSecret(pageHeadersRaw);
  } else if (kind === "HTTP") {
    data.httpUrl = String(formData.get("httpUrl") || "") || null;
    data.httpMethod = String(formData.get("httpMethod") || "POST") || "POST";
    if (headersRaw) data.httpHeadersEnc = encryptSecret(headersRaw);
    data.httpBodyTpl =
      String(formData.get("httpBodyTpl") || "") ||
      '{"message":"{{message}}","session_id":"{{session_id}}"}';
    data.replyJsonPath = String(formData.get("replyJsonPath") || "$.reply") || "$.reply";
  } else {
    const manual = String(formData.get("manualTranscript") || "");
    data.manualTranscript = manual.trim() ? sealSecret(manual) : null;
  }

  if (kind === "PLAYWRIGHT_URL" && urlRunnerMode() === "disabled") {
    return;
  }

  await prisma.target.upsert({
    where: { projectId },
    create: { projectId, ...data },
    update: data,
  });
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/connect`);
}

export async function pingTargetAction(projectId: string) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: user.id },
    include: { target: true },
  });
  if (!project?.target) return { error: "Save a connection first." };
  const target = project.target;

  if (target.kind === "HTTP") {
    const cfg = httpConfigFromTarget(target);
    if (!cfg.httpUrl) return { error: "HTTP URL missing." };
    const pack = loadPack("support-v1");
    const pingCase = {
      ...pack.cases[0],
      id: "ping",
      turns: ["ping from Humanaut Agent Auditor"],
      expect: {},
    };
    const result = await runHttpCase(pingCase, cfg);
    if (result.error) return { error: result.error, reply: result.rawReply };
    return { ok: true, reply: result.rawReply };
  }

  if (target.kind === "PLAYWRIGHT_URL") {
    if (urlRunnerMode() === "disabled") return { error: URL_MODE_DISABLED_MESSAGE, disabled: true };
    if (!target.url) return { error: "Public chat URL missing." };
    return pingPlaywright({
      url: target.url,
      widgetSelector: target.widgetSelector,
      inputSelector: target.inputSelector,
      sendSelector: target.sendSelector,
      replySelector: target.replySelector,
    });
  }

  return {
    ok: true,
    reply: target.manualTranscript
      ? "Manual transcript is stored. Suite will grade the paste; no live ping."
      : "Paste a transcript before running.",
  };
}
