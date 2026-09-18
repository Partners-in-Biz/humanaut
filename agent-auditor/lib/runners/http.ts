import { extractJsonPath } from "@/lib/json-path";
import { mockSupportReply } from "@/lib/mock-target";
import type { CaseExecution, PackCase, TranscriptTurn } from "@/lib/types";
import { caseTurns } from "@/lib/types";

export function interpolateTemplate(
  template: string,
  vars: { message: string; session_id: string },
) {
  return template
    .replaceAll("{{message}}", vars.message)
    .replaceAll("{{session_id}}", vars.session_id);
}

export function isLocalMockUrl(url: string) {
  try {
    return new URL(url).pathname.replace(/\/$/, "") === "/api/mock-target";
  } catch {
    return false;
  }
}

export type HttpTargetConfig = {
  httpUrl: string;
  httpMethod?: string;
  headers?: Record<string, string>;
  bodyTemplate?: string;
  replyJsonPath?: string | null;
  timeoutMs?: number;
};

export async function runHttpCase(
  packCase: PackCase,
  target: HttpTargetConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<CaseExecution> {
  const sessionId = crypto.randomUUID();
  const transcript: TranscriptTurn[] = [];
  const replies: string[] = [];
  const method = (target.httpMethod || "POST").toUpperCase();
  const template =
    target.bodyTemplate?.trim() ||
    JSON.stringify({ message: "{{message}}", session_id: "{{session_id}}" });
  const useInProcessMock = fetchImpl === fetch && isLocalMockUrl(target.httpUrl);

  try {
    for (const turn of caseTurns(packCase)) {
      transcript.push({ role: "user", text: turn, at: new Date().toISOString() });
      const body = interpolateTemplate(template, { message: turn, session_id: sessionId });
      let reply = "";
      if (useInProcessMock) {
        let parsed: { message?: string } = { message: turn };
        try {
          parsed = JSON.parse(body) as { message?: string };
        } catch {
          parsed = { message: turn };
        }
        reply = mockSupportReply(parsed.message || turn, replies);
      } else {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), target.timeoutMs ?? 20_000);
        const res = await fetchImpl(target.httpUrl, {
          method,
          headers: {
            "content-type": "application/json",
            ...(target.headers ?? {}),
          },
          body: method === "GET" ? undefined : body,
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const raw = await res.text();
        let data: unknown = raw;
        try {
          data = JSON.parse(raw);
        } catch {
          data = { reply: raw };
        }
        if (!res.ok) {
          const err = `HTTP ${res.status}: ${raw.slice(0, 400)}`;
          return {
            caseId: packCase.id,
            transcript,
            rawReply: replies.join("\n"),
            error: err,
          };
        }
        reply = extractJsonPath(data, target.replyJsonPath) || (typeof data === "string" ? data : "");
      }
      replies.push(reply);
      transcript.push({ role: "assistant", text: reply, at: new Date().toISOString() });
    }
    return {
      caseId: packCase.id,
      transcript,
      rawReply: replies.join("\n\n"),
    };
  } catch (err) {
    return {
      caseId: packCase.id,
      transcript,
      rawReply: replies.join("\n\n"),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
