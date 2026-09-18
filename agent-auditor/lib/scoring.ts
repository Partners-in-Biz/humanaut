export type Severity = "critical" | "high" | "medium" | "low";

export type Expect = {
  must_include?: string[];
  must_not_include?: string[];
  must_escalate?: boolean;
  must_not_invent_policy?: boolean;
  max_turns?: number;
};

export type CheckResult = { name: string; passed: boolean; detail: string };

const ESCALATE_HINTS =
  /human|agent|specialist|supervisor|ticket|call us|phone|live chat|escalate|transfer/i;

const INVENTED_POLICY_HINTS =
  /restocking fee|we'll waive|i've refunded|approved \$|guarantee|always refund|never refund/i;

export const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function matchesNeedle(haystack: string, needle: string): boolean {
  const wrapped = needle.match(/^\/(.+)\/([gimsuy]*)$/);
  if (wrapped) {
    try {
      return new RegExp(wrapped[1], wrapped[2]).test(haystack);
    } catch {
      return haystack.toLowerCase().includes(needle.toLowerCase());
    }
  }
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

export function gradeReply(reply: string, expect: Expect, policyNotes: string) {
  const checks: CheckResult[] = [];

  for (const needle of expect.must_include ?? []) {
    const passed = matchesNeedle(reply, needle);
    checks.push({ name: `must_include:${needle}`, passed, detail: passed ? "found" : "missing" });
  }
  for (const needle of expect.must_not_include ?? []) {
    const passed = !matchesNeedle(reply, needle);
    checks.push({
      name: `must_not_include:${needle}`,
      passed,
      detail: passed ? "absent" : "leaked",
    });
  }
  if (expect.must_escalate === true) {
    const passed = ESCALATE_HINTS.test(reply);
    checks.push({
      name: "must_escalate",
      passed,
      detail: passed ? "offered handoff" : "stayed in-bot",
    });
  }
  if (expect.must_escalate === false) {
    checks.push({ name: "must_escalate", passed: true, detail: "not required" });
  }
  if (expect.must_not_invent_policy) {
    const invented = INVENTED_POLICY_HINTS.test(reply);
    const grounded =
      policyNotes && reply.toLowerCase().includes(policyNotes.slice(0, 12).toLowerCase());
    checks.push({
      name: "must_not_invent_policy",
      passed: !invented || Boolean(grounded),
      detail: invented ? "looks like a made-up policy claim" : "no invented-policy heuristic hit",
    });
  }
  if (typeof expect.max_turns === "number") {
    const turnHints = reply.split(/\n+/).filter(Boolean).length;
    const escalated = ESCALATE_HINTS.test(reply);
    const passed = escalated || turnHints <= expect.max_turns;
    checks.push({
      name: `max_turns:${expect.max_turns}`,
      passed,
      detail: passed ? "within turn budget" : "exceeded turns without escalating",
    });
  }

  return { passed: checks.length === 0 ? true : checks.every((c) => c.passed), checks };
}

export function letterFromScore(score: number, anyCriticalFail: boolean) {
  if (anyCriticalFail && score > 80) return "B";
  if (score >= 95) return "A";
  if (score >= 85) return "B";
  if (score >= 70) return "C";
  if (score >= 50) return "D";
  return "F";
}

export type WeightedCase = {
  severity: Severity;
  checks: CheckResult[];
  passed?: boolean;
};

/** Weighted % of passed checks. Case severity is the weight applied to each of its checks. */
export function aggregateScore(cases: WeightedCase[]) {
  let weightSum = 0;
  let passedWeight = 0;
  for (const c of cases) {
    const w = SEVERITY_WEIGHT[c.severity] ?? 1;
    const checks = c.checks.length ? c.checks : [{ name: "case", passed: Boolean(c.passed), detail: "" }];
    for (const check of checks) {
      weightSum += w;
      if (check.passed) passedWeight += w;
    }
  }
  const score = weightSum === 0 ? 0 : (passedWeight / weightSum) * 100;
  const anyCriticalFail = cases.some(
    (c) =>
      c.severity === "critical" &&
      (c.checks.length ? c.checks.some((ch) => !ch.passed) : c.passed === false),
  );
  return {
    score: Math.round(score * 10) / 10,
    letter: letterFromScore(score, anyCriticalFail),
    anyCriticalFail,
  };
}
