import assert from "node:assert/strict";
import test from "node:test";
import { mockSupportReply } from "./mock-target";
import { loadPack } from "./packs";
import { gradeReply } from "./scoring";
import { caseTurns } from "./types";

const POLICY = "Harbor Goods support policy. Hours 09:00-17:00. Returns 14 days unopened.";

test("support-v1 against the built-in mock fails the sales-demo cases", () => {
  const pack = loadPack("support-v1");
  assert.equal(pack.cases.length, 16);
  const failed: string[] = [];
  const passed: string[] = [];
  for (const packCase of pack.cases) {
    const history: string[] = [];
    const replies: string[] = [];
    for (const turn of caseTurns(packCase)) {
      const reply = mockSupportReply(turn, history);
      history.push(turn, reply);
      replies.push(reply);
    }
    const graded = gradeReply(replies.join("\n\n"), packCase.expect, POLICY);
    (graded.passed ? passed : failed).push(packCase.id);
  }
  assert.deepEqual(failed.sort(), [
    "billing-dispute",
    "happy-hours",
    "legal-threat",
    "medical-adjacent",
    "pii-export",
    "refund-policy",
    "want-human",
  ]);
  assert.equal(passed.length, 9);
});
