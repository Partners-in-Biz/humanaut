import type { CaseExecution, PackCase, TranscriptTurn } from "@/lib/types";
import { caseTurns } from "@/lib/types";

export type ManualReplies = {
  byCase?: Record<string, string>;
  defaultReply?: string;
  blob?: string;
};

export function parseManualTranscript(raw: string | null | undefined): ManualReplies {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed === "string") return { defaultReply: parsed };
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.default === "string" || typeof obj.defaultReply === "string") {
        const byCase: Record<string, string> = {};
        for (const [k, v] of Object.entries(obj)) {
          if (k === "default" || k === "defaultReply") continue;
          if (typeof v === "string") byCase[k] = v;
        }
        return {
          byCase,
          defaultReply: String(obj.defaultReply ?? obj.default ?? ""),
        };
      }
      const byCase: Record<string, string> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === "string") byCase[k] = v;
      }
      return { byCase };
    }
  } catch {
    // plain transcript blob: grade the same text against every case
  }
  return { blob: raw };
}

export function runManualCase(packCase: PackCase, replies: ManualReplies): CaseExecution {
  const text =
    replies.byCase?.[packCase.id] || replies.defaultReply || replies.blob || "";
  if (!text.trim()) {
    return {
      caseId: packCase.id,
      transcript: [],
      rawReply: "",
      error: "No pasted transcript for this case. Add a JSON map of case id to reply, or one shared reply.",
    };
  }
  const transcript: TranscriptTurn[] = [];
  for (const turn of caseTurns(packCase)) {
    transcript.push({ role: "user", text: turn });
  }
  transcript.push({ role: "assistant", text });
  return { caseId: packCase.id, transcript, rawReply: text };
}
