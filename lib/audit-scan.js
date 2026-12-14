const dns = require("dns").promises;

const USER_AGENT = "HumanautAudit/1.0 (+https://humanautai.com)";
const NOTE = "This is an automated lite scan of public pages, not a full Humanaut website audit. Unmeasured items are marked not checked.";
const FIXES_LINE = "The lite checks found no issues in scope.";
const CHAT_LINE = "Possible chat or messenger script in the page code. This needs a human check. A visitor screenshot is required before anyone can say a chat widget is visible.";

// Broken-link sample size. Default 15 keeps the worst case under 50 fetch() calls.
// AUDIT_LINK_SAMPLE may set an integer from 1 to 25. The Workers plan is unverified.
const LINK_SAMPLE_DEFAULT = 15;
const LINK_SAMPLE_CAP = 25;

// Each number is the most fetch() calls that step will make.
// Redirects are followed by hand, so each hop is one call.
// https and http allow 4 calls so a chain of more than two hops can still land.
// robots, sitemap, and the contact page allow 2 (the first response, plus one hop).
// PageSpeed is one call, and only when PAGESPEED_API_KEY is set.
// Each sampled link allows 2 (HEAD, then either one redirect hop or one GET).
const FETCH_BUDGET = {
  httpsChain: 4,
  httpChain: 4,
  robots: 2,
  sitemap: 2,
  contact: 2,
  pagespeed: 1,
  perLink: 2
};

const CHECK_DEFS = [
  ["https", "HTTP, HTTPS, redirects"],
  ["speed", "Mobile lab speed and CrUX"],
  ["meta", "Title, meta description, H1"],
  ["viewport", "Mobile viewport"],
  ["contact", "Contact form, phone, click-to-call"],
  ["schema", "Schema / LocalBusiness"],
  ["robots", "robots.txt and sitemap"],
  ["tracking", "Basic tracking pixels"],
  ["links", "Broken links (sample)"]
].map(function (pair) { return { id: pair[0], label: pair[1] }; });

const FETCH_TIMEOUT_MS = 6000;
const PSI_TIMEOUT_MS = 15000;
const BODY_LIMIT = 1000000;

const LOCAL_TYPES = new Set((
  "LocalBusiness AnimalShelter ArchiveOrganization AutomotiveBusiness AutoDealer AutoRepair GasStation MotorcycleDealer " +
  "ChildCare Dentist DryCleaningOrLaundry EmergencyService EmploymentAgency EntertainmentBusiness " +
  "FinancialService AccountingService BankOrCreditUnion InsuranceAgency " +
  "FoodEstablishment Restaurant Bakery BarOrPub CafeOrCoffeeShop FastFoodRestaurant IceCreamShop " +
  "GovernmentOffice PostOffice HealthAndBeautyBusiness BeautySalon HairSalon NailSalon DaySpa HealthClub " +
  "HomeAndConstructionBusiness Electrician GeneralContractor HVACBusiness HousePainter Locksmith MovingCompany Plumber RoofingContractor " +
  "InternetCafe LegalService Attorney Notary Library LodgingBusiness Hotel Hostel Motel " +
  "MedicalBusiness Hospital Pharmacy Physician VeterinaryCare ProfessionalService RadioStation RealEstateAgent " +
  "RecyclingCenter SelfStorage ShoppingCenter SportsActivityLocation Store ClothingStore GroceryStore ConvenienceStore " +
  "ShoeStore ElectronicsStore FurnitureStore HardwareStore JewelryStore BookStore TelevisionStation TouristInformationCenter TravelAgency"
).split(/\s+/));

const ORG_TYPES = new Set((
  "Organization Corporation NGO OnlineBusiness EducationalOrganization GovernmentOrganization MedicalOrganization " +
  "NewsMediaOrganization PerformingGroup SportsOrganization"
).split(/\s+/));

function linkSampleMax(env) {
  const source = env && typeof env === "object" ? env : process.env;
  const raw = String(source.AUDIT_LINK_SAMPLE || "").trim();
  if (!/^\d+$/.test(raw)) return LINK_SAMPLE_DEFAULT;
  const n = Number(raw);
  if (n < 1 || n > LINK_SAMPLE_CAP) return LINK_SAMPLE_DEFAULT;
  return n;
}

function maxSubrequests(sampleSize) {
  const size = Number.isInteger(sampleSize) && sampleSize > 0 ? sampleSize : linkSampleMax();
  return FETCH_BUDGET.httpsChain
    + FETCH_BUDGET.httpChain
    + FETCH_BUDGET.robots
    + FETCH_BUDGET.sitemap
    + FETCH_BUDGET.contact
    + FETCH_BUDGET.pagespeed
    + FETCH_BUDGET.perLink * size;
}

function parseHttpUrl(input) {
  const raw = String(input || "").trim();
  if (!raw || raw.length > 300) return null;
  let url;
  try { url = new URL(raw); } catch (err) { return null; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!url.hostname || url.hostname.length > 253) return null;
  url.hash = "";
  return {
    href: url.href,
    hostname: url.hostname,
    host: url.host,
    origin: url.origin,
    protocol: url.protocol,
    pathname: url.pathname,
    search: url.search,
    key: url.origin.toLowerCase() + url.pathname + url.search
  };
}

function decode(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d{1,7});/g, function (all, n) {
      const code = Number(n);
      if (!code || code > 0x10ffff) return all;
      try { return String.fromCodePoint(code); } catch (err) { return all; }
    })
    .replace(/&#x([0-9a-f]{1,6});/gi, function (all, n) {
      const code = parseInt(n, 16);
      if (!code || code > 0x10ffff) return all;
      try { return String.fromCodePoint(code); } catch (err) { return all; }
    });
}

function visibleText(html) {
  return decode(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function row(id, label, status, line) {
  return { id: id, label: label, status: status, line: line };
}

function worse(a, b) {
  const rank = { pass: 1, warn: 2, fail: 3, not_checked: 0 };
  return (rank[a] || 0) >= (rank[b] || 0) ? a : b;
}

function finish(partial, extra) {
  const byId = new Map(partial.map(function (item) { return [item.id, item]; }));
  const checks = CHECK_DEFS.map(function (def) {
    return byId.get(def.id) || row(def.id, def.label, "not_checked", "not checked");
  });
  const order = new Map(CHECK_DEFS.map(function (def, index) { return [def.id, index]; }));
  const ranked = checks.filter(function (item) { return item.status === "fail" || item.status === "warn"; });
  ranked.sort(function (a, b) {
    if (a.status !== b.status) return a.status === "fail" ? -1 : 1;
    return order.get(a.id) - order.get(b.id);
  });
  const fixes = ranked.slice(0, 3).map(function (item) {
    return { label: item.label, status: item.status, line: item.line };
  });
  return {
    ok: true,
    note: NOTE,
    checks: checks,
    fixes: fixes,
    fixesLine: fixes.length ? "" : FIXES_LINE,
    signal: extra && extra.signal ? extra.signal : null,
    notice: extra && extra.notice ? extra.notice : null,
    requests: extra && extra.requests ? extra.requests : 0
  };
}

function blockedName(host) {
  const name = String(host || "").toLowerCase().replace(/\.$/, "");
  if (!name) return true;
  if (name === "localhost" || name.endsWith(".localhost") || name.endsWith(".local") || name.endsWith(".localdomain") || name.endsWith(".internal")) return true;
  if (name === "metadata.google.internal" || name === "metadata.google.com") return true;
  return false;
}

function ipv4Parts(host) {
  if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)) return null;
  const nums = [];
  const pieces = host.split(".");
  for (let i = 0; i < pieces.length; i += 1) {
    if (pieces[i].length > 1 && pieces[i].startsWith("0")) return "ambiguous";
    const n = Number(pieces[i]);
    if (!Number.isInteger(n) || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isPrivateIpv4(nums) {
  const a = nums[0];
  const b = nums[1];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function expandIpv6(input) {
  let host = String(input || "").toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  const zone = host.indexOf("%");
  if (zone !== -1) host = host.slice(0, zone);
  if (host.includes(".")) {
    const last = host.lastIndexOf(":");
    const parts = ipv4Parts(host.slice(last + 1));
    if (!parts || parts === "ambiguous") return null;
    const hi = ((parts[0] << 8) + parts[1]).toString(16);
    const lo = ((parts[2] << 8) + parts[3]).toString(16);
    host = host.slice(0, last + 1) + hi + ":" + lo;
  }
  const halves = host.split("::");
  if (halves.length > 2) return null;
  let groups;
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];
    if (left.length + right.length > 8) return null;
    groups = left.concat(Array(8 - left.length - right.length).fill("0"), right);
  } else {
    groups = host.split(":");
    if (groups.length !== 8) return null;
  }
  if (groups.some(function (group) { return !/^[0-9a-f]{1,4}$/.test(group); })) return null;
  return groups.map(function (group) { return group.padStart(4, "0"); });
}

function isPrivateIpv6(host) {
  const groups = expandIpv6(host);
  if (!groups) return true;
  if (groups.every(function (group) { return group === "0000"; })) return true;
  if (groups.slice(0, 7).every(function (group) { return group === "0000"; }) && groups[7] === "0001") return true;
  const head = parseInt(groups[0], 16);
  if ((head & 0xfe00) === 0xfc00) return true;
  if ((head & 0xffc0) === 0xfe80) return true;
  if (groups[0] === "2001" && groups[1] === "0db8") return true;
  if (groups.slice(0, 5).every(function (group) { return group === "0000"; }) && groups[5] === "ffff") {
    const hex = groups[6] + groups[7];
    return isPrivateIpv4([
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      parseInt(hex.slice(6, 8), 16)
    ]);
  }
  return false;
}

function isPrivateAddress(host) {
  const name = String(host || "").toLowerCase();
  if (ipv4Parts(name)) {
    const parts = ipv4Parts(name);
    if (parts === "ambiguous") return true;
    return isPrivateIpv4(parts);
  }
  if (name.includes(":")) return isPrivateIpv6(name);
  return false;
}

function normalizeHost(hostname) {
  return String(hostname || "").toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
}

async function defaultLookup(hostname) {
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  return records.map(function (record) { return record.address; });
}

function makeHostGate(lookup) {
  const cache = new Map();
  return async function allowHost(hostname) {
    const host = normalizeHost(hostname);
    if (!host) return { ok: false, reason: "name" };
    if (cache.has(host)) return await cache.get(host);
    const pending = resolveHost(host, lookup);
    cache.set(host, pending);
    const result = await pending;
    cache.set(host, result);
    return result;
  };
}

async function resolveHost(host, lookup) {
  if (blockedName(host) || /^\d+$/.test(host)) return { ok: false, reason: "name" };
  if (ipv4Parts(host) || host.includes(":")) {
    return isPrivateAddress(host) ? { ok: false, reason: "private" } : { ok: true };
  }
  let addresses;
  try {
    addresses = await lookup(host);
  } catch (err) {
    return { ok: false, reason: "dns" };
  }
  const list = (Array.isArray(addresses) ? addresses : []).map(function (item) {
    return typeof item === "string" ? item : item && item.address;
  }).filter(Boolean);
  if (!list.length) return { ok: false, reason: "dns" };
  if (list.some(function (address) { return isPrivateAddress(address); })) return { ok: false, reason: "private" };
  return { ok: true };
}

function classifyFetchError(err) {
  const name = String(err && err.name || "");
  const code = String((err && err.cause && err.cause.code) || (err && err.code) || "");
  const msg = String(err && err.message || "");
  if (name === "TimeoutError" || name === "AbortError" || /aborted|timeout/i.test(msg)) return "timeout";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN" || code === "ENODATA" || /getaddrinfo|ENOTFOUND/i.test(msg)) return "dns";
  if (/CERT|TLS|SSL|certificate/i.test(code + " " + msg)) return "tls";
  return "unreachable";
}

function createBudget(max) {
  let used = 0;
  return {
    get used() { return used; },
    take() {
      if (used + 1 > max) return false;
      used += 1;
      return true;
    }
  };
}

async function discard(response) {
  try {
    if (response && response.body && typeof response.body.cancel === "function") await response.body.cancel();
  } catch (err) {
    return;
  }
}

async function readLimited(response, maxBytes) {
  if (!response) return "";
  try {
    if (!response.body || typeof response.body.getReader !== "function") {
      const text = typeof response.text === "function" ? await response.text() : "";
      return String(text || "").slice(0, maxBytes);
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (size < maxBytes) {
      const step = await reader.read();
      if (step.done) break;
      chunks.push(Buffer.from(step.value));
      size += step.value.byteLength;
    }
    try { await reader.cancel(); } catch (err) { /* already done */ }
    return Buffer.concat(chunks).subarray(0, maxBytes).toString("utf8");
  } catch (err) {
    return "";
  }
}

async function requestOnce(target, options) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, options.timeoutMs);
  try {
    const response = await options.fetchImpl(target, {
      method: options.method,
      redirect: "manual",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
      },
      signal: controller.signal
    });
    return { response: response };
  } catch (err) {
    return { error: classifyFetchError(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function single(target, method, ctx) {
  let parsed;
  try { parsed = new URL(target); } catch (err) { return { error: "blocked" }; }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return { error: "blocked" };
  const host = await ctx.allowHost(parsed.hostname);
  if (!host.ok) return { error: host.reason === "dns" ? "dns" : "blocked" };
  if (!ctx.budget.take()) return { error: "budget" };
  const outcome = await requestOnce(parsed.href, {
    method: method,
    timeoutMs: ctx.timeoutMs || FETCH_TIMEOUT_MS,
    fetchImpl: ctx.fetchImpl
  });
  if (outcome.error) return { error: outcome.error, finalUrl: parsed.href };
  const response = outcome.response;
  const location = response.headers && response.headers.get ? response.headers.get("location") : "";
  return {
    response: response,
    status: response.status,
    location: location || "",
    headers: response.headers,
    finalUrl: parsed.href
  };
}

async function follow(startHref, options) {
  const ctx = options.ctx;
  const maxRequests = options.maxRequests;
  let current = startHref;
  let verb = options.method;
  const chain = [];
  for (let i = 0; i < maxRequests; i += 1) {
    if (chain.some(function (item) { return item.url === current; })) {
      return { error: "loop", chain: chain, finalUrl: current };
    }
    const hit = await single(current, verb, ctx);
    if (hit.error) return { error: hit.error, chain: chain, finalUrl: hit.finalUrl || current };
    const status = hit.status;
    chain.push({ url: hit.finalUrl, status: status });
    const redirect = status >= 300 && status < 400 && hit.location;
    const last = i === maxRequests - 1;
    if (!redirect || last) {
      let body = "";
      if (options.readBody && verb !== "HEAD") body = await readLimited(hit.response, BODY_LIMIT);
      else await discard(hit.response);
      return {
        status: status,
        body: body,
        headers: hit.headers,
        finalUrl: hit.finalUrl,
        location: redirect ? hit.location : "",
        stillRedirecting: Boolean(redirect),
        chain: chain
      };
    }
    await discard(hit.response);
    let next;
    try { next = new URL(hit.location, hit.finalUrl); } catch (err) {
      return { error: "blocked", chain: chain, finalUrl: hit.finalUrl };
    }
    if (next.protocol !== "http:" && next.protocol !== "https:") {
      return { error: "blocked", chain: chain, finalUrl: hit.finalUrl };
    }
    if (status === 303) verb = "GET";
    current = next.href;
  }
  return { error: "blocked", chain: chain, finalUrl: current };
}

function hopCount(result) {
  if (!result || !result.chain) return 0;
  return result.chain.filter(function (item) { return item.status >= 300 && item.status < 400; }).length;
}

function endHref(result) {
  if (!result) return "";
  if (result.stillRedirecting && result.location) {
    try { return new URL(result.location, result.finalUrl).href; } catch (err) { return result.finalUrl || ""; }
  }
  return result.finalUrl || "";
}

function hostOf(href) {
  try { return new URL(href).hostname.toLowerCase(); } catch (err) { return ""; }
}

function httpUpgrades(httpResult) {
  if (!httpResult || httpResult.error) return false;
  const urls = (httpResult.chain || []).map(function (item) { return item.url; });
  if (httpResult.location) {
    try { urls.push(new URL(httpResult.location, httpResult.finalUrl).href); } catch (err) { /* ignore bad location */ }
  }
  return urls.some(function (href, index) { return index > 0 && /^https:/i.test(href); })
    || (httpResult.location ? /^https:/i.test(String(httpResult.location)) : false);
}

function wwwMismatch(httpsResult, httpResult) {
  const left = hostOf(endHref(httpsResult));
  const right = hostOf(endHref(httpResult));
  if (!left || !right) return false;
  const bare = function (host) { return host.replace(/^www\./, ""); };
  return bare(left) === bare(right) && left.startsWith("www.") !== right.startsWith("www.");
}

function httpsFail(word) {
  return row("https", "HTTP, HTTPS, redirects", "fail", "The page did not load over HTTPS (status " + word + ").");
}

function httpsCheck(httpsResult, httpResult) {
  if (!httpsResult || httpsResult.error === "timeout") return { check: httpsFail("timeout"), stop: true };
  if (httpsResult.error === "dns") return { check: httpsFail("dns"), stop: true };
  if (httpsResult.error === "tls") return { check: httpsFail("bad cert"), stop: true };
  if (httpsResult.error === "loop") return { check: httpsFail("loop"), stop: true };
  if (httpsResult.error) return { check: httpsFail("blocked"), stop: true };
  const status = httpsResult.status || 0;
  let proto = "";
  try { proto = new URL(endHref(httpsResult)).protocol; } catch (err) { proto = ""; }
  if (proto !== "https:") return { check: httpsFail(status || "blocked"), stop: true };
  if (status >= 400 || status < 200) return { check: httpsFail(status || "blocked"), stop: true };
  if (httpsResult.stillRedirecting) {
    return { check: row("https", "HTTP, HTTPS, redirects", "warn", "The redirect chain is more than two hops."), stop: true };
  }
  if (status !== 200) return { check: httpsFail(status), stop: true };
  const warns = [];
  if (hopCount(httpsResult) > 2) warns.push("The redirect chain is more than two hops.");
  if (!httpUpgrades(httpResult)) warns.push("The secure page loads, but the http address does not redirect to https.");
  if (wwwMismatch(httpsResult, httpResult)) warns.push("The www address and the non-www address do not end on the same host.");
  if (!warns.length) {
    return { check: row("https", "HTTP, HTTPS, redirects", "pass", "The site loads over HTTPS (200)."), stop: false };
  }
  return { check: row("https", "HTTP, HTTPS, redirects", "warn", warns.join(" ")), stop: false };
}

function isChallenge(result) {
  if (!result || result.error) return false;
  const status = result.status;
  if (status === 401 || status === 403) return true;
  const mitigated = result.headers && result.headers.get ? result.headers.get("cf-mitigated") : "";
  if (mitigated) return true;
  if (status === 503 && /cf-challenge|cf-browser-verification|Just a moment/i.test(String(result.body || "").slice(0, 2500))) return true;
  return false;
}

function headHtml(html) {
  const match = String(html || "").match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  return match ? match[1] : String(html || "");
}

function titlesOf(head) {
  const found = [];
  const re = /<title\b[^>]*>([\s\S]*?)<\/title>/gi;
  let match;
  while ((match = re.exec(head))) found.push(visibleText(match[1]));
  return found;
}

function metaContent(head, name) {
  const re = /<meta\b[^>]*>/gi;
  let match;
  while ((match = re.exec(head))) {
    const tag = match[0];
    const named = tag.match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i);
    if (!named || named[1].toLowerCase() !== name) continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i);
    if (content) return decode(content[1]).replace(/\s+/g, " ").trim();
    return "";
  }
  return null;
}

function h1sOf(html) {
  const found = [];
  const re = /<h1\b[^>]*>([\s\S]*?)<\/h1>/gi;
  let match;
  while ((match = re.exec(html))) {
    const text = visibleText(match[1]);
    if (text) found.push(text);
  }
  return found;
}

function metaCheck(html) {
  const head = headHtml(html);
  const titles = titlesOf(head);
  const presentTitles = titles.filter(Boolean);
  const description = metaContent(head, "description");
  const h1s = h1sOf(html);
  const missing = [];
  if (!presentTitles.length) missing.push("No title tag was found.");
  if (description == null || description === "") missing.push("No meta description was found.");
  if (!h1s.length) missing.push("No H1 was found.");
  if (missing.length || titles.length > 1) {
    const bits = missing.slice();
    if (titles.length > 1) bits.push("More than one title tag was found.");
    return row("meta", "Title, meta description, H1", "fail", bits.join(" "));
  }
  let status = "pass";
  const titleLen = presentTitles[0].length;
  const metaLen = description.length;
  if (titleLen < 30 || titleLen > 60) status = worse(status, "warn");
  if (metaLen < 70 || metaLen > 160) status = worse(status, "warn");
  if (h1s.length > 1) status = worse(status, "warn");
  const line = "The homepage title is " + titleLen + " characters, the meta description is " + metaLen + " characters, and there is " + h1s.length + " H1.";
  return row("meta", "Title, meta description, H1", status, line);
}

function viewportCheck(html) {
  const content = metaContent(headHtml(html), "viewport");
  if (content == null) return row("viewport", "Mobile viewport", "fail", "No mobile viewport tag was found, so phones may show a desktop layout.");
  if (/width\s*=\s*device-width/i.test(content)) return row("viewport", "Mobile viewport", "pass", "A mobile viewport tag is present.");
  return row("viewport", "Mobile viewport", "warn", "A viewport tag is present, but it does not set width=device-width.");
}

function hasContactForm(html) {
  const forms = String(html || "").match(/<form\b[\s\S]*?<\/form>/gi) || [];
  for (let i = 0; i < forms.length; i += 1) {
    const form = forms[i];
    if (/type\s*=\s*["']?(?:submit|email|tel)\b/i.test(form)) return true;
    if (/<button\b/i.test(form)) return true;
    if (/\b(?:email|tel|phone)\b/i.test(form)) return true;
  }
  return /hs-form|hbspt\.forms|typeform\.com|jotform\.com|formspree\.io|getform\.io|forms\.gle|docs\.google\.com\/forms/i.test(html);
}

function hasTel(html) {
  return /href\s*=\s*["']\s*tel:/i.test(html);
}

function phoneInText(html) {
  const text = visibleText(String(html || "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " "));
  const re = /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]){1,4}\d{3,4}/g;
  let match;
  while ((match = re.exec(text))) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15) return true;
  }
  return false;
}

function contactCheck(pages) {
  const html = pages.join("\n");
  if (hasContactForm(html)) return row("contact", "Contact form, phone, click-to-call", "pass", "A contact form was found.");
  if (hasTel(html)) return row("contact", "Contact form, phone, click-to-call", "pass", "A click-to-call phone link was found.");
  if (phoneInText(html)) return row("contact", "Contact form, phone, click-to-call", "warn", "A phone number is shown, but it is not a click-to-call link.");
  return row("contact", "Contact form, phone, click-to-call", "fail", "No contact form or click-to-call link was found on the pages checked.");
}

function typeName(value) {
  return String(value || "").replace(/^https?:\/\/schema\.org\//i, "").trim();
}

function walkSchema(node, found) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach(function (item) { walkSchema(item, found); });
    return;
  }
  if (node["@type"]) {
    const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
    found.push({
      types: types.map(typeName).filter(Boolean),
      name: Boolean(node.name),
      contact: Boolean(node.address || node.telephone || node.url)
    });
  }
  if (node["@graph"]) walkSchema(node["@graph"], found);
}

function schemaNodes(html) {
  const found = [];
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let saw = false;
  while ((match = re.exec(html))) {
    saw = true;
    try { walkSchema(JSON.parse(match[1]), found); } catch (err) { found.push({ invalid: true, types: [], name: false, contact: false }); }
  }
  const micro = /itemtype\s*=\s*["']https?:\/\/schema\.org\/([^"']+)["']/gi;
  while ((match = micro.exec(html))) {
    saw = true;
    const slice = html.slice(match.index, match.index + 8000);
    found.push({
      types: [match[1]],
      name: /itemprop\s*=\s*["']name["']/i.test(slice),
      contact: /itemprop\s*=\s*["'](?:address|telephone|url)["']/i.test(slice)
    });
  }
  const rdfa = /typeof\s*=\s*["'](?:schema:)?([A-Za-z0-9]+)["']/gi;
  while ((match = rdfa.exec(html))) {
    saw = true;
    const slice = html.slice(match.index, match.index + 8000);
    found.push({
      types: [match[1]],
      name: /property\s*=\s*["'](?:schema:)?name["']/i.test(slice),
      contact: /property\s*=\s*["'](?:schema:)?(?:address|telephone|url)["']/i.test(slice)
    });
  }
  return { found: found, saw: saw };
}

function schemaQualifies(node) {
  if (!node || node.invalid) return false;
  if (node.types.some(function (type) { return LOCAL_TYPES.has(type); })) return true;
  return node.types.some(function (type) { return ORG_TYPES.has(type); }) && node.name && node.contact;
}

function schemaCheck(html) {
  const parsed = schemaNodes(html);
  if (parsed.found.some(schemaQualifies)) {
    return row("schema", "Schema / LocalBusiness", "pass", "LocalBusiness structured data is present.");
  }
  if (parsed.saw || parsed.found.length) {
    return row("schema", "Schema / LocalBusiness", "warn", "Some structured data is present, but no LocalBusiness markup was found.");
  }
  return row("schema", "Schema / LocalBusiness", "fail", "No structured data (schema) was found on the homepage.");
}

function trackingCheck(html) {
  const names = [];
  if (/gtag\s*\(|googletagmanager\.com\/gtag|google-analytics\.com|gtag\/js\?id=G-/i.test(html)) names.push("GA4");
  if (/googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+/i.test(html)) names.push("Google Tag Manager");
  if (/fbq\s*\(|fbevents\.js|connect\.facebook\.net/i.test(html)) names.push("Meta pixel");
  if (/snap\.licdn\.com|linkedin\.com\/px|_linkedin_partner_id/i.test(html)) names.push("LinkedIn Insight");
  if (/analytics\.tiktok\.com|ttq\.load|tiktok\.com\/i18n\/pixel/i.test(html)) names.push("TikTok");
  if (!names.length) {
    return row("tracking", "Basic tracking pixels", "warn", "No common analytics or ad pixels were found in the page code. This does not prove tracking is absent.");
  }
  if (names.length === 1) {
    return row("tracking", "Basic tracking pixels", "pass", "A " + names[0] + " snippet was found in the page code.");
  }
  const parts = names.map(function (name) { return "a " + name + " snippet"; });
  parts[0] = "A " + names[0] + " snippet";
  const line = parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] + " were found in the page code.";
  return row("tracking", "Basic tracking pixels", "pass", line);
}

function chatSignal(html) {
  if (/intercom\.io|intercomcdn\.com|crisp\.chat|tawk\.to|tidio\.co|wa\.me\/|api\.whatsapp\.com|whatsapp\.com\/send|wix-chat|engage\.wixapps\.net/i.test(html)) {
    return CHAT_LINE;
  }
  return null;
}

function robotsBlocksAll(text) {
  const lines = String(text || "").split(/\r?\n/);
  const groups = [];
  let agents = [];
  let rules = [];
  function flush() {
    if (!agents.length) return;
    groups.push({ agents: agents, rules: rules });
    agents = [];
    rules = [];
  }
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].split("#")[0].trim();
    if (!trimmed) { flush(); continue; }
    const match = trimmed.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const val = match[2].trim();
    if (key === "user-agent") {
      if (rules.length) flush();
      agents.push(val.toLowerCase());
    } else if (key === "disallow" || key === "allow") {
      rules.push({ key: key, val: val });
    }
  }
  flush();
  return groups.some(function (group) {
    if (!group.agents.includes("*")) return false;
    const disallowAll = group.rules.some(function (rule) { return rule.key === "disallow" && rule.val === "/"; });
    const allowSome = group.rules.some(function (rule) { return rule.key === "allow" && rule.val; });
    return disallowAll && !allowSome;
  });
}

function sitemapUrls(text) {
  const urls = [];
  const lines = String(text || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^\s*sitemap\s*:\s*(\S+)/i);
    if (match) urls.push(match[1]);
  }
  return urls;
}

function countSitemapUrls(xml) {
  const text = String(xml || "");
  if (!/<(urlset|sitemapindex)\b/i.test(text)) return { valid: false, count: 0 };
  const count = (text.match(/<loc\b[^>]*>/gi) || []).length;
  return { valid: true, count: count };
}

function safeHttp(value, base) {
  try {
    const url = new URL(value, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    return url.href;
  } catch (err) {
    return null;
  }
}

async function robotsCheck(origin, ctx) {
  const robots = await follow(origin + "/robots.txt", { method: "GET", maxRequests: FETCH_BUDGET.robots, readBody: true, ctx: ctx });
  let robotsStatus = "pass";
  let robotsLine = "robots.txt is reachable and does not block the whole site.";
  let declared = [];
  if (robots.error) {
    robotsStatus = "warn";
    robotsLine = "robots.txt could not be read (" + robots.error + ").";
  } else if (robots.status === 404) {
    robotsStatus = "warn";
    robotsLine = "No robots.txt was found (404).";
  } else if (robots.status >= 500) {
    robotsStatus = "fail";
    robotsLine = "robots.txt returned status " + robots.status + ".";
  } else if (robots.status >= 400) {
    robotsStatus = "warn";
    robotsLine = "robots.txt returned status " + robots.status + ".";
  } else if (robots.status >= 200 && robots.status < 300 && robotsBlocksAll(robots.body)) {
    robotsStatus = "fail";
    robotsLine = "robots.txt blocks all crawlers (Disallow: /).";
  } else if (!(robots.status >= 200 && robots.status < 300)) {
    robotsStatus = "warn";
    robotsLine = "robots.txt returned status " + (robots.status || "blocked") + ".";
  } else {
    declared = sitemapUrls(robots.body);
  }

  const declaredUrl = declared.length ? safeHttp(declared[0], origin + "/") : "";
  const target = declaredUrl || (origin + "/sitemap.xml");
  const sitemap = await follow(target, { method: "GET", maxRequests: FETCH_BUDGET.sitemap, readBody: true, ctx: ctx });
  let siteStatus = "warn";
  let siteLine = "No sitemap was found.";
  if (sitemap.error) {
    siteStatus = declaredUrl ? "fail" : "warn";
    siteLine = declaredUrl ? "The sitemap named in robots.txt could not be read." : "No sitemap was found.";
  } else if (sitemap.status >= 400) {
    siteStatus = declaredUrl ? "fail" : "warn";
    siteLine = declaredUrl
      ? "The sitemap named in robots.txt returned status " + sitemap.status + "."
      : "No sitemap was found.";
  } else if (sitemap.status >= 200 && sitemap.status < 300) {
    const counted = countSitemapUrls(sitemap.body);
    if (!counted.valid) {
      siteStatus = "fail";
      siteLine = "The sitemap was not valid XML.";
    } else if (!counted.count) {
      siteStatus = "warn";
      siteLine = "A sitemap was found (0 URLs).";
    } else {
      siteStatus = "pass";
      siteLine = "A sitemap was found (" + counted.count + " URLs).";
    }
  }

  const status = worse(robotsStatus, siteStatus);
  let line = robotsLine;
  if (robotsStatus === "pass" && siteStatus === "pass") {
    line = "robots.txt is reachable and does not block the whole site. " + siteLine;
  } else if (siteLine && siteLine !== robotsLine) {
    line = robotsLine + " " + siteLine;
  }
  return row("robots", "robots.txt and sitemap", status, line);
}

function extractAnchors(html, base) {
  const out = [];
  const re = /<a\b([^>]*?)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = re.exec(html))) {
    const hrefMatch = match[1].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!hrefMatch) continue;
    const raw = decode(hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || "").trim();
    if (!raw || raw.startsWith("#") || /^(?:mailto:|tel:|javascript:)/i.test(raw)) continue;
    let url;
    try { url = new URL(raw, base); } catch (err) { continue; }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    url.hash = "";
    out.push({ url: url, text: visibleText(match[2] || "") });
  }
  return out;
}

function findContactLink(html, pageHref) {
  const page = new URL(pageHref);
  const anchors = extractAnchors(html, page);
  for (let i = 0; i < anchors.length; i += 1) {
    const link = anchors[i];
    if (link.url.origin !== page.origin) continue;
    if (link.url.href === page.href) continue;
    const path = link.url.pathname.toLowerCase();
    const text = link.text.toLowerCase();
    if (path === "/contact" || path.endsWith("/contact") || path.includes("/contact-us") || text === "contact" || text === "contact us") {
      return link.url.href;
    }
  }
  return "";
}

function isDownload(pathname) {
  return /\.(pdf|zip|gz|tgz|rar|7z|doc|docx|xls|xlsx|ppt|pptx|mp3|mp4|mov|avi|webm|dmg|exe|pkg|iso)$/i.test(pathname);
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await fn(items[current], current);
    }
  }
  const workers = [];
  const count = Math.min(limit, items.length);
  for (let i = 0; i < count; i += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

async function checkOneLink(url, ctx) {
  const path = (url.pathname || "/").slice(0, 120);
  const download = isDownload(url.pathname || "");
  let used = 0;
  async function once(target, method) {
    if (used >= FETCH_BUDGET.perLink) return { error: "budget" };
    used += 1;
    return single(target, method, ctx);
  }
  function judge(hit) {
    if (!hit || hit.error) return { checked: true, ok: false, path: path };
    const ok = hit.status >= 200 && hit.status < 300;
    return { checked: true, ok: ok, path: path };
  }
  const head = await once(url.href, "HEAD");
  if (head.error === "timeout" && download) return { skip: true };
  if (head.error === "budget") return { skip: true };
  if (head.error) {
    const got = await once(url.href, "GET");
    if (got.error === "timeout" && download) return { skip: true };
    if (got.error === "budget") return { skip: true };
    return judge(got);
  }
  await discard(head.response);
  if (head.status >= 300 && head.status < 400 && head.location) {
    let next;
    try { next = new URL(head.location, url.href); } catch (err) { return { checked: true, ok: false, path: path }; }
    if (next.protocol !== "http:" && next.protocol !== "https:") return { checked: true, ok: false, path: path };
    const followed = await once(next.href, "HEAD");
    if (followed.error === "timeout" && download) return { skip: true };
    if (followed.response) await discard(followed.response);
    if (followed.error === "budget") return { skip: true };
    return judge(followed);
  }
  if (head.status === 405 || head.status === 501 || head.status >= 400) {
    const got = await once(url.href, "GET");
    if (got.error === "timeout" && download) return { skip: true };
    if (got.response) await discard(got.response);
    if (got.error === "budget") return { skip: true };
    return judge(got);
  }
  return judge(head);
}

async function linksCheck(html, pageHref, sampleSize, ctx) {
  const page = new URL(pageHref);
  const anchors = extractAnchors(html, page);
  const chosen = [];
  const seen = new Set();
  for (let i = 0; i < anchors.length && chosen.length < sampleSize; i += 1) {
    const link = anchors[i].url;
    if (link.origin !== page.origin) continue;
    if (link.href === page.href) continue;
    const key = link.origin + link.pathname + link.search;
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(link);
  }
  if (!chosen.length) return row("links", "Broken links (sample)", "not_checked", "not checked");
  const outcomes = await mapPool(chosen, 6, function (link) { return checkOneLink(link, ctx); });
  const checked = outcomes.filter(function (item) { return item && item.checked; });
  if (!checked.length) return row("links", "Broken links (sample)", "not_checked", "not checked");
  const errors = checked.filter(function (item) { return !item.ok; });
  if (!errors.length) {
    return row("links", "Broken links (sample)", "pass", "Checked " + checked.length + " links from the homepage; all returned a successful response.");
  }
  const paths = errors.slice(0, 5).map(function (item) { return item.path; });
  const status = errors.length >= 3 ? "fail" : "warn";
  return row("links", "Broken links (sample)", status, "Checked " + checked.length + " links; " + errors.length + " returned an error: " + paths.join(", ") + ".");
}

function formatMs(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
  const rounded = Math.round(ms);
  if (rounded >= 1000) {
    const tenths = Math.round(rounded / 100) / 10;
    const text = tenths.toFixed(1).replace(/\.0$/, "");
    return text + "s";
  }
  return rounded + "ms";
}

function formatCls(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return String(Math.round(value * 1000) / 1000);
}

function categoryStatus(category) {
  const value = String(category || "").toUpperCase();
  if (value === "FAST") return "pass";
  if (value === "AVERAGE") return "warn";
  if (value === "SLOW") return "fail";
  return null;
}

function thresholdStatus(value, good, poor) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value <= good) return "pass";
  if (value <= poor) return "warn";
  return "fail";
}

function metricNumber(metrics, key) {
  const metric = metrics && metrics[key];
  if (!metric || typeof metric.percentile !== "number") return null;
  return metric;
}

function fieldSentence(data) {
  const urlData = data && data.loadingExperience;
  const originData = data && data.originLoadingExperience;
  let metrics = null;
  let origin = false;
  if (urlData && urlData.metrics && !urlData.origin_fallback) {
    metrics = urlData.metrics;
  } else if (originData && originData.metrics) {
    metrics = originData.metrics;
    origin = true;
  } else if (urlData && urlData.metrics) {
    metrics = urlData.metrics;
    origin = Boolean(urlData.origin_fallback);
  }
  if (!metrics) return { line: "", status: null };
  const lcp = metricNumber(metrics, "LARGEST_CONTENTFUL_PAINT_MS");
  const inp = metricNumber(metrics, "INTERACTION_TO_NEXT_PAINT");
  const cls = metricNumber(metrics, "CUMULATIVE_LAYOUT_SHIFT_SCORE");
  const bits = [];
  let status = null;
  function take(metric, formatted, good, poor, scaled) {
    if (!metric || formatted == null) return;
    bits.push(formatted);
    const fromCategory = categoryStatus(metric.category);
    const numeric = scaled == null ? metric.percentile : scaled;
    const fromNumber = thresholdStatus(numeric, good, poor);
    status = worse(status || "pass", fromCategory || fromNumber || "pass");
  }
  const lcpText = lcp ? formatMs(lcp.percentile) : null;
  const inpText = inp ? formatMs(inp.percentile) : null;
  const clsText = cls ? formatCls(cls.percentile / 100) : null;
  if (lcpText) take(lcp, "LCP " + lcpText, 2500, 4000, lcp.percentile);
  if (inpText) take(inp, "INP " + inpText, 200, 500, inp.percentile);
  if (clsText) take(cls, "CLS " + clsText, 0.1, 0.25, cls.percentile / 100);
  if (!bits.length) return { line: "", status: null };
  const who = origin ? "Real visitors (CrUX, mobile, site origin) had " : "Real visitors (CrUX, mobile) had ";
  return { line: who + bits.join(", ") + ".", status: status || "pass" };
}

function speedFromApi(data) {
  const lighthouse = data && data.lighthouseResult;
  const rawScore = lighthouse && lighthouse.categories && lighthouse.categories.performance
    ? lighthouse.categories.performance.score
    : null;
  if (typeof rawScore !== "number" || !Number.isFinite(rawScore)) {
    return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
  }
  const score = rawScore > 1 ? Math.round(rawScore) : Math.round(rawScore * 100);
  const audits = lighthouse.audits || {};
  const lcp = formatMs(audits["largest-contentful-paint"] && audits["largest-contentful-paint"].numericValue);
  const cls = formatCls(audits["cumulative-layout-shift"] && audits["cumulative-layout-shift"].numericValue);
  const tbt = formatMs(audits["total-blocking-time"] && audits["total-blocking-time"].numericValue);
  let status = score >= 90 ? "pass" : score >= 50 ? "warn" : "fail";
  let line = "On mobile, the PageSpeed lab performance score was " + score + ".";
  if (lcp) line += " Largest Contentful Paint was " + lcp + ".";
  if (cls) line += " Cumulative Layout Shift was " + cls + ".";
  if (tbt) line += " Total Blocking Time was " + tbt + ".";
  const field = fieldSentence(data);
  if (field.line) {
    line += " " + field.line;
    if (field.status) status = worse(status, field.status);
  } else {
    line += " Not enough real-visitor data for this URL.";
  }
  return row("speed", "Mobile lab speed and CrUX", status, line);
}

async function speedCheck(target, key, ctx) {
  if (!key) return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
  if (!ctx.budget.take()) return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", target);
  endpoint.searchParams.set("strategy", "mobile");
  endpoint.searchParams.set("category", "performance");
  endpoint.searchParams.set("key", key);
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, PSI_TIMEOUT_MS);
  try {
    const response = await ctx.fetchImpl(endpoint.href, {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal
    });
    if (!response || response.status === 429 || response.status >= 400) {
      await discard(response);
      return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
    }
    const data = typeof response.json === "function" ? await response.json() : null;
    if (!data || data.error) return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
    return speedFromApi(data);
  } catch (err) {
    return row("speed", "Mobile lab speed and CrUX", "not_checked", "not checked");
  } finally {
    clearTimeout(timer);
  }
}

function stopped(httpsRow, notice, requests) {
  return finish([httpsRow], { notice: notice, requests: requests });
}

async function scan(rawUrl, options) {
  const settings = options || {};
  const sampleSize = Number.isInteger(settings.linkSample) && settings.linkSample > 0
    ? settings.linkSample
    : linkSampleMax();
  const budget = createBudget(maxSubrequests(sampleSize));
  const fetchImpl = settings.fetch || globalThis.fetch;
  const lookup = settings.lookup || defaultLookup;
  const key = settings.pagespeedKey !== undefined ? String(settings.pagespeedKey || "") : String(process.env.PAGESPEED_API_KEY || "");
  const allowHost = makeHostGate(lookup);
  const ctx = { budget: budget, fetchImpl: fetchImpl, allowHost: allowHost, timeoutMs: FETCH_TIMEOUT_MS };
  const parsed = parseHttpUrl(rawUrl);
  if (!parsed) {
    const err = new Error("invalid_url");
    err.code = "invalid_url";
    throw err;
  }
  const initial = await allowHost(parsed.hostname);
  if (!initial.ok && initial.reason !== "dns") {
    const err = new Error("invalid_url");
    err.code = "invalid_url";
    throw err;
  }
  const httpsUrl = parsed.protocol === "https:"
    ? parsed.href
    : "https://" + parsed.host + parsed.pathname + parsed.search;
  const httpUrl = "http://" + parsed.host + parsed.pathname + parsed.search;
  if (initial.reason === "dns") {
    const failed = row("https", "HTTP, HTTPS, redirects", "fail", "The page did not load over HTTPS (status dns).");
    return stopped(failed, "The rest of the checks were not run.", budget.used);
  }

  const pair = await Promise.all([
    follow(httpsUrl, { method: "GET", maxRequests: FETCH_BUDGET.httpsChain, readBody: true, ctx: ctx }),
    follow(httpUrl, { method: "HEAD", maxRequests: FETCH_BUDGET.httpChain, readBody: false, ctx: ctx })
  ]);
  const httpsResult = pair[0];
  const httpResult = pair[1];
  if (isChallenge(httpsResult)) {
    const status = httpsResult.status || 403;
    const failed = row("https", "HTTP, HTTPS, redirects", "fail", "The page did not load over HTTPS (status " + status + ").");
    return stopped(failed, "The site responded with a block or a challenge page, so the rest of the check was not run.", budget.used);
  }
  const judged = httpsCheck(httpsResult, httpResult);
  if (judged.stop) {
    return stopped(judged.check, "The rest of the checks were not run.", budget.used);
  }

  const html = httpsResult.body || "";
  const pageHref = httpsResult.finalUrl || httpsUrl;
  let origin = parsed.origin;
  try { origin = new URL(pageHref).origin; } catch (err) { origin = parsed.origin; }
  const contactHref = findContactLink(html, pageHref);
  const contactPromise = contactHref
    ? follow(contactHref, { method: "GET", maxRequests: FETCH_BUDGET.contact, readBody: true, ctx: ctx })
    : Promise.resolve(null);
  const side = await Promise.all([
    robotsCheck(origin, ctx),
    contactPromise,
    speedCheck(pageHref, key, ctx),
    linksCheck(html, pageHref, sampleSize, ctx)
  ]);
  const contactPage = side[1] && side[1].status >= 200 && side[1].status < 400 ? side[1].body : "";
  const pages = contactPage ? [html, contactPage] : [html];
  return finish([
    judged.check,
    side[2],
    metaCheck(html),
    viewportCheck(html),
    contactCheck(pages),
    schemaCheck(html),
    side[0],
    trackingCheck(html),
    side[3]
  ], {
    signal: chatSignal(pages.join("\n")),
    requests: budget.used
  });
}

module.exports = {
  scan: scan,
  parseHttpUrl: parseHttpUrl,
  linkSampleMax: linkSampleMax,
  maxSubrequests: maxSubrequests,
  FETCH_BUDGET: FETCH_BUDGET,
  USER_AGENT: USER_AGENT,
  NOTE: NOTE,
  FIXES_LINE: FIXES_LINE,
  CHAT_LINE: CHAT_LINE
};
