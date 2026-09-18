import { prisma } from "@/lib/db";
import type { CheckResult } from "@/lib/scoring";

export type CaseDiff = {
  caseId: string;
  previous: boolean | null;
  current: boolean | null;
  changed: boolean;
};

export async function diffRuns(currentRunId: string, previousRunId: string | null) {
  if (!previousRunId) return [] as CaseDiff[];
  const [current, previous] = await Promise.all([
    prisma.caseResult.findMany({ where: { runId: currentRunId } }),
    prisma.caseResult.findMany({ where: { runId: previousRunId } }),
  ]);
  const prevMap = new Map(previous.map((c) => [c.caseId, c.passed]));
  const ids = new Set([...current.map((c) => c.caseId), ...previous.map((c) => c.caseId)]);
  const rows: CaseDiff[] = [];
  for (const caseId of ids) {
    const cur = current.find((c) => c.caseId === caseId)?.passed ?? null;
    const prev = prevMap.get(caseId) ?? null;
    rows.push({ caseId, previous: prev, current: cur, changed: prev !== cur });
  }
  return rows.sort((a, b) => a.caseId.localeCompare(b.caseId));
}

export function parseChecks(raw: string): CheckResult[] {
  try {
    return JSON.parse(raw) as CheckResult[];
  } catch {
    return [];
  }
}

import type { TranscriptTurn } from "@/lib/types";

export function parseTranscript(raw: string): TranscriptTurn[] {
  try {
    const parsed = JSON.parse(raw) as TranscriptTurn[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((t) => ({
      role: t.role === "assistant" || t.role === "system" ? t.role : "user",
      text: String(t.text ?? ""),
      at: t.at,
    }));
  } catch {
    return [];
  }
}
