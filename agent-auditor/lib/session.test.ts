import assert from "node:assert/strict";
import test from "node:test";
import { SESSION_MAX_AGE_SEC, signSession, verifySession } from "./session";

test("session cookie expires and rejects tampering", () => {
  const now = Date.UTC(2026, 0, 1);
  const token = signSession("operator@auditor.local", now);
  assert.equal(verifySession(token, now + 1000), "operator@auditor.local");
  assert.equal(verifySession(token, now + SESSION_MAX_AGE_SEC * 1000 + 1000), null);
  const flipped = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
  assert.equal(verifySession(flipped, now + 1000), null);
  assert.equal(verifySession("operator@auditor.local.deadbeef", now), null);
});
