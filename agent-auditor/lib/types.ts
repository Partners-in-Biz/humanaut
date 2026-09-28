import type { Expect, Severity } from "@/lib/scoring";
import type { GoldFacts } from "@/lib/gold/types";
import type { LayerId, SkillId } from "@/lib/skills/catalog";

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
  /** Core skill id when this case was generated from SKILL-01…13. */
  skillId?: SkillId;
  /** Four-layer bucket for reporting (additive to weighted score). */
  layer?: LayerId;
  expect: Expect;
};

export type Pack = {
  id: string;
  name: string;
  version: number;
  cases: PackCase[];
  /** Frozen gold snapshot for gold-bound packs (core-v1). */
  gold?: GoldFacts;
  /** Optional sector overlay ids applied on top of core skills. */
  overlays?: string[];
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
