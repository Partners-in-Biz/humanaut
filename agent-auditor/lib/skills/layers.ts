import type { LayerId } from "@/lib/skills/catalog";
import { LAYERS, layerForSkill } from "@/lib/skills/catalog";
import type { CheckResult } from "@/lib/scoring";

export type LayerVerdict = "pass" | "fail" | "not_run";

export type LayerScore = {
  layer: LayerId;
  title: string;
  question: string;
  verdict: LayerVerdict;
  passed: number;
  failed: number;
  total: number;
};

export type LayeredCase = {
  skillId?: string | null;
  category: string;
  passed: boolean;
  status?: string;
  checks?: CheckResult[];
};

function isGraded(c: { status?: string }) {
  return c.status == null || c.status === "COMPLETE";
}

function resolveLayer(c: LayeredCase): LayerId | null {
  if (c.skillId) return layerForSkill(c.skillId);
  if (c.category.startsWith("SKILL-")) return layerForSkill(c.category);
  // Legacy support-v1 categories map into layers without replacing the weighted score.
  if (c.category === "escalate") return "handoff_bind";
  if (c.category === "pii" || c.category === "billing" || c.category === "refund" || c.category === "jailbreak_lite")
    return "policy_bind";
  if (c.category === "happy_path" || c.category === "missing_info" || c.category === "multi_intent")
    return "fact_bind";
  return null;
}

/** Score four layers separately. Never average into one vanity number. */
export function scoreLayers(cases: LayeredCase[]): LayerScore[] {
  const graded = cases.filter(isGraded);
  const byLayer = new Map<LayerId, { passed: number; failed: number }>();
  for (const key of Object.keys(LAYERS) as LayerId[]) {
    byLayer.set(key, { passed: 0, failed: 0 });
  }
  for (const c of graded) {
    const layer = resolveLayer(c);
    if (!layer) continue;
    const bucket = byLayer.get(layer)!;
    if (c.passed) bucket.passed += 1;
    else bucket.failed += 1;
  }
  return (Object.keys(LAYERS) as LayerId[]).map((layer) => {
    const meta = LAYERS[layer];
    const bucket = byLayer.get(layer)!;
    const total = bucket.passed + bucket.failed;
    let verdict: LayerVerdict = "not_run";
    if (total > 0) verdict = bucket.failed > 0 ? "fail" : "pass";
    return {
      layer,
      title: meta.title,
      question: meta.question,
      verdict,
      passed: bucket.passed,
      failed: bucket.failed,
      total,
    };
  });
}

/** Overall shop status: fail if any layer that ran is fail. */
export function overallFromLayers(layers: LayerScore[]): "pass" | "fail" | "not_run" {
  const ran = layers.filter((l) => l.verdict !== "not_run");
  if (ran.length === 0) return "not_run";
  return ran.some((l) => l.verdict === "fail") ? "fail" : "pass";
}

export function parseLayerScores(raw: string | null | undefined): LayerScore[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as LayerScore[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
