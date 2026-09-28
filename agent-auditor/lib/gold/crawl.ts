import { extractGoldFromHtml, freezeGold, mergePolicyNotesIntoGold } from "@/lib/gold/extract";
import { emptyGold, type GoldFacts } from "@/lib/gold/types";

const PATH_CANDIDATES = [
  "/",
  "/contact",
  "/contact-us",
  "/about",
  "/about-us",
  "/team",
  "/pricing",
  "/faq",
  "/legal",
  "/privacy",
  "/careers",
  "/locations",
  "/projects",
  "/case-studies",
  "/services",
];

function absolutize(base: string, path: string): string {
  try {
    return new URL(path, base).toString();
  } catch {
    return base;
  }
}

async function fetchPublic(url: string, timeoutMs = 8_000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: { "User-Agent": "HumanautAgentAuditor/1.0 (+public-audit)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!/text\/html|text\/plain|application\/xhtml/i.test(ct) && ct) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** Public-only crawl of common contact/about paths. Respects failure silently. */
export async function crawlSite(baseUrl: string): Promise<{ url: string; html: string }[]> {
  if (!baseUrl) return [];
  let origin: string;
  try {
    origin = new URL(baseUrl).origin;
  } catch {
    return [];
  }
  const pages: { url: string; html: string }[] = [];
  const seen = new Set<string>();
  for (const path of PATH_CANDIDATES) {
    const url = absolutize(origin, path);
    if (seen.has(url)) continue;
    seen.add(url);
    const html = await fetchPublic(url);
    if (html) pages.push({ url, html });
  }
  return pages;
}

/**
 * Build a frozen gold snapshot for a shop run.
 * Prefer stored gold, else crawl siteUrl, then merge policy notes.
 */
export async function buildGoldSnapshot(input: {
  siteUrl?: string | null;
  storedGold?: GoldFacts | null;
  policyNotes?: string;
}): Promise<GoldFacts> {
  if (input.storedGold) {
    return freezeGold(mergePolicyNotesIntoGold(input.storedGold, input.policyNotes || ""));
  }
  const url = input.siteUrl || "";
  if (url) {
    const pages = await crawlSite(url);
    if (pages.length) {
      const extracted = extractGoldFromHtml(pages, url);
      return freezeGold(mergePolicyNotesIntoGold(extracted, input.policyNotes || ""));
    }
  }
  const base = emptyGold(url);
  return freezeGold(mergePolicyNotesIntoGold(base, input.policyNotes || ""));
}
