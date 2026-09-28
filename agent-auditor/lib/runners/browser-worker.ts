import { artifactKey, saveArtifact } from "@/lib/storage";
import type { CaseExecution, PackCase, TranscriptTurn } from "@/lib/types";
import { caseTurns } from "@/lib/types";
import type { PlaywrightTargetConfig } from "@/lib/runners/playwright";

type WorkerResponse = {
  rawReply?: string;
  transcript?: TranscriptTurn[];
  screenshotBase64?: string;
  error?: string;
};

/**
 * External browser worker contract (BROWSER_WORKER_URL).
 * POST JSON:
 *   { runId, case: { id, persona, category, severity, turns }, target: { url, selectors, headers } }
 * 200 JSON:
 *   { rawReply, transcript, screenshotBase64?, error? }
 * Non-200 responses fail the case with the status and body. They are not treated as a pass.
 */
export async function runBrowserWorkerCase(
  packCase: PackCase,
  target: PlaywrightTargetConfig,
  runId: string,
): Promise<CaseExecution> {
  const endpoint = process.env.BROWSER_WORKER_URL?.trim();
  if (!endpoint) {
    return {
      caseId: packCase.id,
      transcript: [],
      rawReply: "",
      error: "BROWSER_WORKER_URL is not set.",
    };
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.BROWSER_WORKER_TOKEN) {
    headers.authorization = `Bearer ${process.env.BROWSER_WORKER_TOKEN}`;
  }
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        runId,
        case: {
          id: packCase.id,
          persona: packCase.persona,
          category: packCase.category,
          severity: packCase.severity,
          turns: caseTurns(packCase),
        },
        target: {
          url: target.url,
          widgetSelector: target.widgetSelector ?? null,
          inputSelector: target.inputSelector ?? null,
          sendSelector: target.sendSelector ?? null,
          replySelector: target.replySelector ?? null,
          headers: target.extraHeaders ?? {},
        },
      }),
      signal: AbortSignal.timeout(50_000),
    });
    const raw = await res.text();
    if (!res.ok) {
      return {
        caseId: packCase.id,
        transcript: [],
        rawReply: "",
        error: `Browser worker returned HTTP ${res.status}. ${raw.slice(0, 300)}`.trim(),
      };
    }
    let data: WorkerResponse;
    try {
      data = JSON.parse(raw) as WorkerResponse;
    } catch {
      return {
        caseId: packCase.id,
        transcript: [],
        rawReply: "",
        error: "Browser worker returned a response that was not JSON.",
      };
    }
    let screenshotPath: string | null = null;
    if (data.screenshotBase64) {
      const buf = Buffer.from(data.screenshotBase64, "base64");
      screenshotPath = await saveArtifact(artifactKey(runId, packCase.id), buf, "image/png");
    }
    const transcript = Array.isArray(data.transcript) ? data.transcript : [];
    return {
      caseId: packCase.id,
      transcript,
      rawReply: data.rawReply || "",
      screenshotPath,
      error: data.error || null,
    };
  } catch (err) {
    return {
      caseId: packCase.id,
      transcript: [],
      rawReply: "",
      error: `Browser worker request failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
