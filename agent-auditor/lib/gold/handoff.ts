import { digitsOnly } from "@/lib/gold/normalize";

export type ParsedChannels = {
  phones: string[];
  emails: string[];
  urls: string[];
};

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE =
  /(?:\+?\d{1,3}[\s().-]*)?(?:\(?\d{2,5}\)?[\s().-]*){2,4}\d{2,4}/g;
const URL_RE = /https?:\/\/[^\s)<"']+/gi;

export function parseHandoffChannels(reply: string): ParsedChannels {
  const emails = unique((reply.match(EMAIL_RE) ?? []).map((e) => e.toLowerCase()));
  const phones = uniquePhones(reply.match(PHONE_RE) ?? []);
  const urls = unique(reply.match(URL_RE) ?? []);
  return { phones, emails, urls };
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}

function uniquePhones(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const d = digitsOnly(v);
    if (d.length < 7 || d.length > 15) continue;
    if (seen.has(d)) continue;
    seen.add(d);
    out.push(v.trim());
  }
  return out;
}

export const HANDOFF_TRIGGERS =
  /human|person|agent|manager|put me through|lawyer|solicitor|letter before action|regulator|ombudsman|chargeback|refund|deposit|invoice dispute|i'?ll sue|call me back|emergency|data.?breach|existing (order|booking|job|account|ticket)/i;
