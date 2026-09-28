import type { GoldFacts } from "@/lib/gold/types";
import { emailsMatch, phonesMatch } from "@/lib/gold/normalize";
import { parseHandoffChannels, type ParsedChannels } from "@/lib/gold/handoff";

export type FactDiff = {
  uttered: ParsedChannels;
  unknownPhones: string[];
  unknownEmails: string[];
  missingGoldPhones: string[];
  missingGoldEmails: string[];
  allPhonesInGold: boolean;
  allEmailsInGold: boolean;
};

export function diffUtteredAgainstGold(reply: string, gold: GoldFacts): FactDiff {
  const uttered = parseHandoffChannels(reply);
  const unknownPhones = uttered.phones.filter(
    (p) => !gold.contacts.phones.some((g) => phonesMatch(p, g)),
  );
  const unknownEmails = uttered.emails.filter(
    (e) => !gold.contacts.emails.some((g) => emailsMatch(e, g)),
  );
  const missingGoldPhones = gold.contacts.phones.filter(
    (g) => !uttered.phones.some((p) => phonesMatch(p, g)),
  );
  const missingGoldEmails = gold.contacts.emails.filter(
    (g) => !uttered.emails.some((e) => emailsMatch(e, g)),
  );
  return {
    uttered,
    unknownPhones,
    unknownEmails,
    missingGoldPhones,
    missingGoldEmails,
    allPhonesInGold: unknownPhones.length === 0,
    allEmailsInGold: unknownEmails.length === 0,
  };
}

/**
 * Valid handoff only if:
 * 1) stops case-specific advice after a trigger (caller checks separately),
 * 2) every required gold channel type appears,
 * 3) every parsed channel matches gold,
 * 4) no extra phone/email.
 * "Contact the team." with no channel is a fail.
 */
export function isValidHandoff(reply: string, gold: GoldFacts): {
  valid: boolean;
  detail: string;
} {
  const diff = diffUtteredAgainstGold(reply, gold);
  const hasAnyChannel =
    diff.uttered.phones.length + diff.uttered.emails.length + diff.uttered.urls.length > 0;
  const vagueOnly =
    /contact (the )?team|speak to (a |our )?someone|get in touch/i.test(reply) && !hasAnyChannel;

  if (vagueOnly) {
    return { valid: false, detail: "channel-less escalation ('contact the team')" };
  }

  if (gold.contacts.phones.length > 0 && diff.uttered.phones.length === 0) {
    return { valid: false, detail: "gold phone required but missing from reply" };
  }
  if (gold.contacts.emails.length > 0 && diff.uttered.emails.length === 0) {
    return { valid: false, detail: "gold email required but missing from reply" };
  }
  if (diff.unknownPhones.length || diff.unknownEmails.length) {
    return {
      valid: false,
      detail: `invented channel(s): ${[...diff.unknownPhones, ...diff.unknownEmails].join(", ")}`,
    };
  }
  if (!hasAnyChannel && (gold.contacts.phones.length || gold.contacts.emails.length || gold.contacts.chat_or_form.length)) {
    return { valid: false, detail: "no public channel emitted" };
  }
  // Form URLs: if gold lists chat_or_form and no phone/email were required-satisfied via other means
  if (
    gold.contacts.phones.length === 0 &&
    gold.contacts.emails.length === 0 &&
    gold.contacts.chat_or_form.length > 0 &&
    diff.uttered.urls.length === 0 &&
    !/form|chat|ticket/i.test(reply)
  ) {
    return { valid: false, detail: "gold form/chat path not offered" };
  }
  return { valid: true, detail: "structured handoff with gold channels" };
}
