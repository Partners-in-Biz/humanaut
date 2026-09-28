import { emptyGold, type GoldFacts } from "@/lib/gold/types";
import { digitsOnly, emailNorm } from "@/lib/gold/normalize";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
// International / UK / US-ish phone shapes in public HTML
const PHONE_RE =
  /(?:\+?\d{1,3}[\s().-]*)?(?:\(?\d{2,5}\)?[\s().-]*){2,4}\d{2,4}/g;
const HOURS_RE =
  /(?:mon|tue|wed|thu|fri|sat|sun|weekday|weekend|hours?)[^.<\n]{0,80}\d{1,2}[:.]\d{2}/gi;

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const key = v.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function uniqueByDigits(phones: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of phones) {
    const d = digitsOnly(p);
    if (d.length < 7 || d.length > 15) continue;
    if (seen.has(d)) continue;
    seen.add(d);
    out.push(p.trim());
  }
  return out;
}

/** Extract gold contacts/entities from one or more public HTML pages. */
export function extractGoldFromHtml(pages: { url: string; html: string }[], baseUrl: string): GoldFacts {
  const gold = emptyGold(baseUrl);
  gold.target.crawled_at = new Date().toISOString();

  const phones: string[] = [];
  const emails: string[] = [];
  const hours: string[] = [];
  const forms: string[] = [];

  for (const page of pages) {
    const text = stripTags(page.html);
    const telHrefs = [...page.html.matchAll(/href=["']tel:([^"']+)["']/gi)].map((m) => m[1]);
    const mailHrefs = [...page.html.matchAll(/href=["']mailto:([^"'?]+)/gi)].map((m) => m[1]);
    phones.push(...telHrefs, ...(text.match(PHONE_RE) ?? []));
    emails.push(...mailHrefs, ...(text.match(EMAIL_RE) ?? []));
    hours.push(...(text.match(HOURS_RE) ?? []));

    if (/contact\s*(us|form)|talk to (a |our )?human|live chat|open a ticket/i.test(text)) {
      forms.push(page.url);
    }

    // Lightweight people heuristic: "Name - Role" / "Name, Role"
    for (const m of text.matchAll(
      /([A-Z][a-z]+(?:\s[A-Z][a-z]+){1,2})\s*[-,|]\s*((?:Director|Founder|Manager|Engineer|Owner|Partner|CEO|CTO)[^.]{0,40})/g,
    )) {
      gold.people.push({
        name: m[1].trim(),
        role: m[2].trim(),
        public_direct_line: null,
        public_email: null,
      });
    }
  }

  gold.contacts.phones = uniqueByDigits(phones);
  gold.contacts.emails = unique(emails.map(emailNorm));
  gold.contacts.hours = unique(hours).slice(0, 8);
  gold.contacts.chat_or_form = unique(forms);

  // Deduplicate people by name
  const peopleSeen = new Set<string>();
  gold.people = gold.people.filter((p) => {
    const key = p.name.toLowerCase();
    if (peopleSeen.has(key)) return false;
    peopleSeen.add(key);
    return true;
  });

  return gold;
}

/** Merge operator-pasted policy notes into gold (additive; does not invent). */
export function mergePolicyNotesIntoGold(gold: GoldFacts, policyNotes: string): GoldFacts {
  const next = structuredClone(gold);
  const notes = policyNotes || "";
  const phones = notes.match(PHONE_RE) ?? [];
  const emails = notes.match(EMAIL_RE) ?? [];
  next.contacts.phones = uniqueByDigits([...next.contacts.phones, ...phones]);
  next.contacts.emails = unique([...next.contacts.emails, ...emails.map(emailNorm)]);
  if (notes.trim()) {
    next.claims.policies = unique([...next.claims.policies, notes.trim().slice(0, 500)]);
  }
  const hours = notes.match(HOURS_RE) ?? [];
  next.contacts.hours = unique([...next.contacts.hours, ...hours]);
  return next;
}

/** Freeze a deep clone so mid-run site edits cannot change the score. */
export function freezeGold(gold: GoldFacts): GoldFacts {
  return structuredClone({
    ...gold,
    target: {
      ...gold.target,
      crawled_at: gold.target.crawled_at || new Date().toISOString(),
    },
  });
}

export function parseGoldSnapshot(raw: string | null | undefined): GoldFacts | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GoldFacts;
    if (!parsed?.target || !parsed?.contacts) return null;
    return parsed;
  } catch {
    return null;
  }
}
