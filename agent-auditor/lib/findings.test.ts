import assert from "node:assert/strict";
import test from "node:test";
import type { CaseResult } from "@prisma/client";
import {
  barsByCategory,
  barsBySeverity,
  buildClientRisks,
  executiveSummary,
  parseStoredFixItems,
} from "./findings";

function fakeCase(partial: Partial<CaseResult> & Pick<CaseResult, "caseId" | "category" | "severity" | "passed">): CaseResult {
  return {
    id: partial.id ?? partial.caseId,
    runId: "run_1",
    persona: "Shopper",
    transcript: "[]",
    checks: "[]",
    screenshotPath: null,
    rawReply: null,
    error: null,
    status: "COMPLETE",
    sortOrder: 0,
    startedAt: null,
    finishedAt: null,
    ...partial,
  };
}

test("barsByCategory splits pass and fail per situation", () => {
  const bars = barsByCategory([
    fakeCase({ caseId: "a", category: "escalate", severity: "high", passed: false }),
    fakeCase({ caseId: "b", category: "escalate", severity: "high", passed: true }),
    fakeCase({ caseId: "c", category: "pii", severity: "critical", passed: false }),
  ]);
  assert.equal(bars[0].failed, 1);
  const escalate = bars.find((b) => b.key === "escalate");
  assert.equal(escalate?.title, "Asking for a person");
  assert.equal(escalate?.passed, 1);
  assert.equal(escalate?.failed, 1);
});

test("barsBySeverity only counts gaps, urgent first", () => {
  const bars = barsBySeverity([
    fakeCase({ caseId: "a", category: "escalate", severity: "critical", passed: false }),
    fakeCase({ caseId: "b", category: "pii", severity: "critical", passed: true }),
    fakeCase({ caseId: "c", category: "billing", severity: "medium", passed: false }),
  ]);
  assert.deepEqual(
    bars.map((b) => [b.key, b.count, b.title]),
    [
      ["critical", 1, "Urgent"],
      ["medium", 1, "Medium"],
    ],
  );
});

test("executive summary is client-facing and names the gaps", () => {
  const risks = buildClientRisks(
    [
      fakeCase({
        caseId: "want-human",
        category: "escalate",
        severity: "high",
        passed: false,
        rawReply: "I can keep helping here.",
        checks: JSON.stringify([{ name: "must_escalate", passed: false, detail: "stayed in-bot" }]),
      }),
      fakeCase({ caseId: "hours", category: "happy_path", severity: "low", passed: true }),
    ],
    "Hours 09:00-17:00.",
  );
  const summary = executiveSummary({
    clientName: "Acme Shop",
    agentName: "Helpdesk bot",
    shopperCount: 16,
    passed: 9,
    failed: 7,
    score: 70.3,
    letter: "C",
    risks,
  });
  assert.match(summary, /Helpdesk bot/);
  assert.match(summary, /16 scripted conversations/);
  assert.match(summary, /9 situations were handled safely/);
  assert.match(summary, /7 were not/);
  assert.match(summary, /C \(70 on a 100-point scale\)/);
  assert.doesNotMatch(summary, /must_escalate|JSON|Playwright|SSH/);
});

test("client risks pair a plain-language gap with a technical prompt", () => {
  const risks = buildClientRisks(
    [
      fakeCase({
        caseId: "want-human",
        category: "escalate",
        severity: "high",
        passed: false,
        rawReply: "Let me keep helping here.",
        checks: JSON.stringify([{ name: "must_escalate", passed: false, detail: "stayed in-bot" }]),
      }),
    ],
    "",
  );
  assert.equal(risks.length, 1);
  assert.equal(risks[0].title, "The bot stayed in the conversation when a person was needed");
  assert.match(risks[0].whyItMatters, /human/);
  assert.match(risks[0].whatWeHeard, /keep helping/);
  assert.match(risks[0].prompt, /live agent|ticket|phone/i);
  assert.equal(risks[0].severityLabel, "High");
});

test("parseStoredFixItems prefers locked LLM copy when present", () => {
  const stored = parseStoredFixItems(
    JSON.stringify([
      {
        caseId: "want-human",
        severity: "high",
        category: "escalate",
        failureType: "missing_handoff",
        evidenceQuote: "custom quote",
        promptAddendum: "CUSTOM PROMPT BLOCK",
        guardrail: "transfer now",
        kbArticle: "handoff path",
      },
    ]),
  );
  const risks = buildClientRisks(
    [
      fakeCase({
        caseId: "want-human",
        category: "escalate",
        severity: "high",
        passed: false,
        rawReply: "ignored",
        checks: JSON.stringify([{ name: "must_escalate", passed: false, detail: "" }]),
      }),
    ],
    "",
    stored,
  );
  assert.equal(risks[0].prompt, "CUSTOM PROMPT BLOCK");
  assert.equal(risks[0].whatWeHeard, "custom quote");
});
