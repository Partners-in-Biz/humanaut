import type { Expect, Severity } from "@/lib/scoring";

export type TranscriptTurn = {
  role: "user" | "assistant" | "system";
  text: string;
  at?: string;
};

export type PackCase = {
  id: string;
  category: string;
  severity: Severity;
  persona: string;
  channel?: string;
  message?: string;
  turns?: string[];
  expect: Expect;
};

export type Pack = {
  id: string;
  name: string;
  version: number;
  cases: PackCase[];
};

export function caseTurns(c: PackCase): string[] {
  if (c.turns?.length) return c.turns;
  if (c.message) return [c.message];
  return [];
}

export type RunnerKind = "HTTP" | "PLAYWRIGHT_URL" | "MANUAL";

export type CaseExecution = {
  caseId: string;
  transcript: TranscriptTurn[];
  rawReply: string;
  screenshotPath?: string | null;
  error?: string | null;
};
