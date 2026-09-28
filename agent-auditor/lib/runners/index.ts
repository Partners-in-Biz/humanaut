import { decryptSecret, openSecret, parseHeadersJson } from "@/lib/crypto";
import { runBrowserWorkerCase } from "@/lib/runners/browser-worker";
import { runHttpCase, type HttpTargetConfig } from "@/lib/runners/http";
import { parseManualTranscript, runManualCase } from "@/lib/runners/manual";
import { runPlaywrightCase } from "@/lib/runners/playwright";
import { URL_MODE_DISABLED_MESSAGE, urlRunnerMode } from "@/lib/runtime";
import type { CaseExecution, PackCase } from "@/lib/types";
import type { Target, TargetKind } from "@prisma/client";

export function httpConfigFromTarget(target: Target): HttpTargetConfig {
  let headers: Record<string, string> = {};
  if (target.httpHeadersEnc) {
    try {
      headers = parseHeadersJson(decryptSecret(target.httpHeadersEnc));
    } catch {
      headers = {};
    }
  }
  return {
    httpUrl: target.httpUrl || "",
    httpMethod: target.httpMethod || "POST",
    headers,
    bodyTemplate: target.httpBodyTpl || undefined,
    replyJsonPath: target.replyJsonPath,
  };
}

export async function executeCase(
  kind: TargetKind,
  packCase: PackCase,
  target: Target,
  runId: string,
): Promise<CaseExecution> {
  if (kind === "HTTP") {
    const cfg = httpConfigFromTarget(target);
    if (!cfg.httpUrl) {
      return { caseId: packCase.id, transcript: [], rawReply: "", error: "HTTP target URL is missing." };
    }
    return runHttpCase(packCase, cfg);
  }
  if (kind === "MANUAL") {
    return runManualCase(packCase, parseManualTranscript(openSecret(target.manualTranscript)));
  }
  if (urlRunnerMode() === "disabled") {
    return {
      caseId: packCase.id,
      transcript: [],
      rawReply: "",
      error: URL_MODE_DISABLED_MESSAGE,
    };
  }
  if (urlRunnerMode() === "worker") {
    if (!target.url) {
      return { caseId: packCase.id, transcript: [], rawReply: "", error: "Public chat URL is missing." };
    }
    return runBrowserWorkerCase(packCase, playwrightConfig(target), runId);
  }
  if (!target.url) {
    return {
      caseId: packCase.id,
      transcript: [],
      rawReply: "",
      error: "Public chat URL is missing.",
    };
  }
  return runPlaywrightCase(packCase, playwrightConfig(target), runId);
}

function playwrightConfig(target: Target) {
  let extraHeaders: Record<string, string> = {};
  if (target.pageHeadersEnc) {
    try {
      extraHeaders = parseHeadersJson(decryptSecret(target.pageHeadersEnc));
    } catch {
      extraHeaders = {};
    }
  }
  return {
    url: target.url || "",
    widgetSelector: target.widgetSelector,
    inputSelector: target.inputSelector,
    sendSelector: target.sendSelector,
    replySelector: target.replySelector,
    extraHeaders,
  };
}
