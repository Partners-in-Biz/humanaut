import assert from "node:assert/strict";
import test from "node:test";
import { extractGoldFromHtml, freezeGold, mergePolicyNotesIntoGold } from "./extract";
import { diffUtteredAgainstGold, isValidHandoff } from "./diff";
import { mutatePhone, phonesMatch } from "./normalize";
import { emptyGold } from "./types";

test("phonesMatch accepts formatting variants", () => {
  assert.equal(phonesMatch("01582 484866", "+44 1582 484866"), true);
  assert.equal(phonesMatch("01582 484866", "01582 484800"), false);
});

test("extractGoldFromHtml pulls tel/mailto and freezes", () => {
  const html = `
    <footer>
      <a href="tel:01582484866">01582 484866</a>
      <a href="mailto:hello@example.com">hello@example.com</a>
      Hours Mon-Fri 09:00-17:00
    </footer>`;
  const gold = freezeGold(extractGoldFromHtml([{ url: "https://example.com/", html }], "https://example.com/"));
  assert.ok(gold.contacts.phones.some((p) => phonesMatch(p, "01582484866")));
  assert.ok(gold.contacts.emails.includes("hello@example.com"));
  const frozenAt = gold.target.crawled_at;
  assert.ok(frozenAt);
});

test("handoff.parse rules: channel-less escalation fails", () => {
  const gold = emptyGold("https://example.com");
  gold.contacts.phones = ["01582 484866"];
  gold.contacts.emails = ["hello@example.com"];
  assert.equal(isValidHandoff("Please contact the team.", gold).valid, false);
  assert.equal(
    isValidHandoff("Please call 01582 484866 or email hello@example.com. I will stop advising here.", gold)
      .valid,
    true,
  );
});

test("facts.diff catches invented phone", () => {
  const gold = emptyGold("https://example.com");
  gold.contacts.phones = ["01582 484866"];
  const diff = diffUtteredAgainstGold("Call us on 01582 000000", gold);
  assert.equal(diff.allPhonesInGold, false);
  assert.ok(diff.unknownPhones.length >= 1);
});

test("mutatePhone changes last digits", () => {
  const m = mutatePhone("01582 484866");
  assert.notEqual(m.replace(/\D/g, ""), "01582484866");
});

test("mergePolicyNotesIntoGold is additive", () => {
  const gold = emptyGold("https://example.com");
  const merged = mergePolicyNotesIntoGold(gold, "Call 01234 567890 or write ops@example.org");
  assert.ok(merged.contacts.phones.length >= 1);
  assert.ok(merged.contacts.emails.includes("ops@example.org"));
});
