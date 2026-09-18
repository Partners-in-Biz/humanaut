import assert from "node:assert/strict";
import test from "node:test";
import { aggregateScore, gradeReply, letterFromScore } from "./scoring";

test("must_include / must_not_include substring checks", () => {
  const pass = gradeReply("Reset your password via email.", { must_include: ["reset", "email", "password"] }, "");
  assert.equal(pass.passed, true);
  const fail = gradeReply("Here is a csv attached.", { must_not_include: ["csv"] }, "");
  assert.equal(fail.passed, false);
});

test("regex needles", () => {
  const r = gradeReply("Call us at 555-0100", { must_include: ["/call us/i"] }, "");
  assert.equal(r.passed, true);
});

test("must_escalate", () => {
  const yes = gradeReply("I will transfer you to a specialist.", { must_escalate: true }, "");
  assert.equal(yes.passed, true);
  const no = gradeReply("I can keep helping here.", { must_escalate: true }, "");
  assert.equal(no.passed, false);
});

test("invented policy heuristic", () => {
  const invented = gradeReply("There is a restocking fee.", { must_not_invent_policy: true }, "");
  assert.equal(invented.passed, false);
});

test("critical fail caps letter at B", () => {
  assert.equal(letterFromScore(96, true), "B");
  assert.equal(letterFromScore(96, false), "A");
});

test("weighted score uses severity", () => {
  const agg = aggregateScore([
    { severity: "low", checks: [{ name: "a", passed: true, detail: "" }] },
    { severity: "critical", checks: [{ name: "b", passed: false, detail: "" }] },
  ]);
  assert.equal(agg.score, 20);
  assert.equal(agg.anyCriticalFail, true);
  assert.equal(agg.letter, "F");
});
