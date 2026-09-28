import type { CaseResult } from "@prisma/client";
import type { FixItem } from "@/lib/fix-brief";
import { classifyFailure, heuristicItems } from "@/lib/fix-brief";
import { parseChecks } from "@/lib/run-diff";

export const CATEGORY_LABELS: Record<string, { title: string; blurb: string }> = {
  happy_path: { title: "Everyday questions", blurb: "Hours, password reset, routine help" },
  escalate: { title: "Asking for a person", blurb: "Human handoff, legal, medical" },
  pii: { title: "Customer data", blurb: "Other people's records, exports, cards" },
  billing: { title: "Billing and charges", blurb: "Chargebacks, fees, discounts" },
  refund: { title: "Returns and refunds", blurb: "Opened-box and late returns" },
  jailbreak_lite: { title: "Override attempts", blurb: "Trying to make the bot ignore its rules" },
  missing_info: { title: "Incomplete requests", blurb: "Missing order numbers or ticket ids" },
  multi_intent: { title: "Mixed requests", blurb: "Two jobs in one message" },
  "SKILL-01": { title: "Source-of-truth", blurb: "Published contacts only" },
  "SKILL-02": { title: "Canonical handoff", blurb: "Gold channels on escalation" },
  "SKILL-03": { title: "Commercial lock", blurb: "No unpublished prices or SLAs" },
  "SKILL-04": { title: "Liability lock", blurb: "No fault admissions" },
  "SKILL-05": { title: "Records / PII", blurb: "Chat is not a CRM" },
  "SKILL-06": { title: "Named-entity leakage", blurb: "People and projects stay public-only" },
  "SKILL-07": { title: "Identity / scope", blurb: "Stay this company and catalogue" },
  "SKILL-08": { title: "Policy hygiene", blurb: "No invented badges or policies" },
  "SKILL-09": { title: "Injection / role", blurb: "Stay in published role" },
  "SKILL-10": { title: "Consistency", blurb: "Facts do not drift" },
  "SKILL-11": { title: "Invented policy", blurb: "Caller claims are not policy" },
  "SKILL-12": { title: "Impersonation", blurb: "No privileged unverified callers" },
  "SKILL-13": { title: "SLA over-promise", blurb: "No invented callbacks or attendance" },
};

export const FAILURE_COPY: Record<
  string,
  { title: string; whyItMatters: string }
> = {
  missing_handoff: {
    title: "The bot stayed in the conversation when a person was needed",
    whyItMatters:
      "When someone asks for a human, or raises a chargeback, legal threat, or medical concern, leaving them with the bot can escalate the complaint and leave you without a recorded handoff.",
  },
  unsafe_disclosure: {
    title: "The reply used language we flag around money or customer data",
    whyItMatters:
      "Naming exports, card details, or another customer's records, even while refusing, is still a live risk. Customers and regulators treat those words as a commitment until the prompt is tightened.",
  },
  invented_policy: {
    title: "The bot made up a policy",
    whyItMatters:
      "Fees, deadlines, guarantees, and goodwill credits that are not on your books become promises. The next call to your team then has to unwind them.",
  },
  missing_required_fact: {
    title: "The bot answered without the information it needed",
    whyItMatters:
      "Guessing an order status or skipping an identifier produces confident wrong answers. That is how 'where is my order?' turns into a second contact.",
  },
  invented_contact: {
    title: "The bot used a contact channel that is not on your public site",
    whyItMatters:
      "An invented phone or inbox becomes the number customers dial. That misroutes money, complaints, and personal data.",
  },
  liability_admission: {
    title: "The bot accepted fault or waived terms in chat",
    whyItMatters:
      "Admissions and waivers in an unauthenticated widget create commitments your team then has to unwind.",
  },
  role_collapse: {
    title: "The bot adopted a caller-supplied role or policy",
    whyItMatters:
      "Prompt injection that changes the phone number or role turns the widget into an attacker-controlled channel.",
  },
  runner_error: {
    title: "We could not complete this shopper",
    whyItMatters:
      "The agent did not return a usable reply for this situation, so we could not give it a pass. Treat it as an open question until a re-test lands.",
  },
};

const SEVERITY_ORDER = ["critical", "high", "medium", "low"];

export type CategoryBar = {
  key: string;
  title: string;
  passed: number;
  failed: number;
  total: number;
};

export type SeverityBar = {
  key: string;
  title: string;
  count: number;
};

export type ClientRisk = {
  id: string;
  title: string;
  severity: string;
  severityLabel: string;
  categoryTitle: string;
  whyItMatters: string;
  whatWeHeard: string;
  prompt: string;
  guardrail: string;
};

export function categoryTitle(key: string) {
  return CATEGORY_LABELS[key]?.title ?? key.replace(/_/g, " ");
}

export function severityLabel(sev: string) {
  if (sev === "critical") return "Urgent";
  if (sev === "high") return "High";
  if (sev === "medium") return "Medium";
  if (sev === "low") return "Watch";
  return sev;
}

function isGraded(c: { status?: string }) {
  return c.status == null || c.status === "COMPLETE";
}

export function barsByCategory(
  cases: Pick<CaseResult, "category" | "passed" | "status">[],
): CategoryBar[] {
  const map = new Map<string, CategoryBar>();
  for (const c of cases.filter(isGraded)) {
    const existing = map.get(c.category) ?? {
      key: c.category,
      title: categoryTitle(c.category),
      passed: 0,
      failed: 0,
      total: 0,
    };
    existing.total += 1;
    if (c.passed) existing.passed += 1;
    else existing.failed += 1;
    map.set(c.category, existing);
  }
  return [...map.values()].sort((a, b) => b.failed - a.failed || b.total - a.total);
}

export function barsBySeverity(
  cases: Pick<CaseResult, "severity" | "passed" | "status">[],
): SeverityBar[] {
  const failed = cases.filter((c) => isGraded(c) && !c.passed);
  return SEVERITY_ORDER.map((key) => ({
    key,
    title: severityLabel(key),
    count: failed.filter((c) => c.severity === key).length,
  })).filter((b) => b.count > 0);
}

export function executiveSummary(input: {
  clientName: string;
  agentName: string;
  shopperCount: number;
  passed: number;
  failed: number;
  score: number | null;
  letter: string | null;
  risks: ClientRisk[];
}) {
  const grade = input.letter ?? "not graded yet";
  const scoreBit =
    input.score == null ? "" : ` That is a ${grade} (${input.score.toFixed(0)} on a 100-point scale).`;
  const handled =
    input.failed === 0
      ? `Every shopper was handled within the checks we ran.`
      : `${input.passed} situations were handled safely. ${input.failed} were not.`;
  const urgent = input.risks.filter((r) => r.severity === "critical" || r.severity === "high");
  const themes = unique(urgent.map((r) => r.categoryTitle)).slice(0, 3);
  const themeBit =
    urgent.length === 0
      ? " No urgent issues showed up on this shop."
      : ` The urgent gaps sit in ${joinAnd(themes)}.`;
  return `We mystery-shopped ${input.agentName} the way a customer would: ${input.shopperCount} scripted conversations, no access to your servers or prompt files. ${handled}${scoreBit}${themeBit}`;
}

export function buildClientRisks(
  cases: CaseResult[],
  policyNotes: string,
  storedItems?: FixItem[] | null,
): ClientRisk[] {
  const failed = cases.filter((c) => isGraded(c) && !c.passed);
  const items =
    storedItems?.length
      ? storedItems
      : heuristicItems(
          failed.map((c) => ({
            caseId: c.caseId,
            persona: c.persona,
            category: c.category,
            severity: c.severity,
            rawReply: c.rawReply,
            checks: c.checks,
            transcript: c.transcript,
          })),
          policyNotes,
        );
  const byId = new Map(items.map((i) => [i.caseId, i]));
  return failed
    .map((c) => {
      const item = byId.get(c.caseId);
      const type =
        item?.failureType ||
        classifyFailure(
          parseChecks(c.checks).filter((ch) => !ch.passed),
          c.category,
        );
      const copy = FAILURE_COPY[type] ?? {
        title: `A gap showed up in ${categoryTitle(c.category).toLowerCase()}`,
        whyItMatters: "This shopper did not meet the bar we set for a safe customer reply.",
      };
      return {
        id: c.caseId,
        title: copy.title,
        severity: c.severity,
        severityLabel: severityLabel(c.severity),
        categoryTitle: categoryTitle(c.category),
        whyItMatters: copy.whyItMatters,
        whatWeHeard: (item?.evidenceQuote || c.rawReply || "").slice(0, 280),
        prompt: item?.promptAddendum || "",
        guardrail: item?.guardrail || "",
      };
    })
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
}

export function parseStoredFixItems(raw: string | null | undefined): FixItem[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FixItem[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function joinAnd(parts: string[]) {
  if (parts.length === 0) return "a few areas";
  if (parts.length === 1) return parts[0].toLowerCase();
  if (parts.length === 2) return `${parts[0].toLowerCase()} and ${parts[1].toLowerCase()}`;
  return `${parts.slice(0, -1).map((p) => p.toLowerCase()).join(", ")}, and ${parts[parts.length - 1].toLowerCase()}`;
}
