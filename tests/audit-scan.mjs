import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const subscribe = require("../api/subscribe.js");
const audit = require("../api/audit-scan.js");
const scanLib = require("../lib/audit-scan.js");

const realFetch = global.fetch;
delete process.env.BREVO_API_KEY;
delete process.env.BREVO_LIST_ID;
delete process.env.BREVO_DOI_TEMPLATE_ID;
delete process.env.BREVO_DOI_REDIRECT_URL;
delete process.env.PAGESPEED_API_KEY;

function mockRes() {
  return {
    statusCode: 0,
    body: null,
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; }
  };
}

async function callSubscribe(body, ip) {
  const req = { method: "POST", body, headers: { "x-forwarded-for": ip }, socket: { remoteAddress: ip } };
  const res = mockRes();
  await subscribe(req, res);
  return res;
}

async function callAudit(method, body, ip) {
  const req = { method, body, headers: { "x-forwarded-for": ip }, socket: { remoteAddress: ip } };
  const res = mockRes();
  await audit(req, res);
  return res;
}

function checkById(report, id) {
  const found = (report.checks || []).find(function (item) { return item.id === id; });
  assert.ok(found, "missing check " + id);
  return found;
}

const fixedBudget = scanLib.FETCH_BUDGET.httpsChain
  + scanLib.FETCH_BUDGET.httpChain
  + scanLib.FETCH_BUDGET.robots
  + scanLib.FETCH_BUDGET.sitemap
  + scanLib.FETCH_BUDGET.contact
  + scanLib.FETCH_BUDGET.pagespeed;
delete process.env.AUDIT_LINK_SAMPLE;
assert.equal(scanLib.linkSampleMax(), 15);
assert.equal(scanLib.maxSubrequests(15), fixedBudget + 30);
assert.equal(scanLib.maxSubrequests(15), 45);
assert.equal(scanLib.maxSubrequests(15) < 50, true);
assert.equal(scanLib.linkSampleMax({ AUDIT_LINK_SAMPLE: "10" }), 10);
assert.equal(scanLib.linkSampleMax({ AUDIT_LINK_SAMPLE: "25" }), 25);
assert.equal(scanLib.linkSampleMax({ AUDIT_LINK_SAMPLE: "99" }), 15);
assert.equal(scanLib.linkSampleMax({ AUDIT_LINK_SAMPLE: "0" }), 15);
assert.equal(scanLib.linkSampleMax({ AUDIT_LINK_SAMPLE: "nope" }), 15);
assert.equal(scanLib.maxSubrequests(25), fixedBudget + scanLib.FETCH_BUDGET.perLink * 25);
assert.equal(fixedBudget, 15);

subscribe._hits.clear();
let brevoCalls = 0;
global.fetch = async () => {
  brevoCalls += 1;
  return { ok: true, status: 201 };
};
const unset = await callSubscribe({ email: "ada@example.com", source: "audit" }, "203.0.113.90");
assert.equal(unset.statusCode, 503);
assert.equal(unset.body.code, "not_configured");
assert.equal(brevoCalls, 0);

const badSource = await callSubscribe({ email: "ada@example.com", source: "not-a-source" }, "203.0.113.91");
assert.equal(badSource.statusCode, 400);
assert.equal(badSource.body.code, "invalid");
assert.equal(badSource.body.message, "That signup source is not one of the allowed values.");
assert.equal(brevoCalls, 0);
global.fetch = realFetch;

const siteJs = readFileSync(new URL("../js/site.js", import.meta.url), "utf8");
assert.match(siteJs, /source:\s*"resources"/);
const auditHtml = readFileSync(new URL("../audit.html", import.meta.url), "utf8");
assert.match(auditHtml, /noindex,\s*nofollow/);
assert.equal(auditHtml.includes(">Draft<"), false);
assert.equal(auditHtml.includes("Sample report"), false);
assert.equal(auditHtml.includes("Placeholder."), false);
assert.match(auditHtml, /source:\s*"audit"/);
assert.match(auditHtml, /Paste your website link and email\. We check speed, mobile, search basics and AI readiness, and show you what to fix first\./);
assert.match(auditHtml, /Add your full website address \(starting with https:\/\/\), your email, and tick the box\./);
assert.match(auditHtml, /Want help fixing what we found\? Book a free 30-minute call and we'll walk you through it\./);
const sitemap = readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8");
assert.equal(sitemap.includes("/audit"), false);
const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.equal(home.includes("audit.html"), false);

audit._hits.clear();
let leakedFetches = 0;
global.fetch = async () => {
  leakedFetches += 1;
  throw new Error("should not fetch");
};
const privateIp = await callAudit("POST", { url: "http://127.0.0.1/", email: "ada@example.com", consent: true }, "203.0.113.92");
assert.equal(privateIp.statusCode, 400);
assert.equal(privateIp.body.code, "invalid_url");
assert.equal(leakedFetches, 0);

const privateNet = await callAudit("POST", { url: "http://192.168.0.8/admin", email: "ada@example.com", consent: true }, "203.0.113.93");
assert.equal(privateNet.statusCode, 400);
assert.equal(leakedFetches, 0);

const withPassword = await callAudit("POST", { url: "https://user:pass@example.com/", email: "ada@example.com", consent: true }, "203.0.113.94");
assert.equal(withPassword.statusCode, 400);
assert.equal(leakedFetches, 0);

const missingConsent = await callAudit("POST", { url: "https://example.com/", email: "ada@example.com", consent: false }, "203.0.113.95");
assert.equal(missingConsent.statusCode, 400);
assert.equal(missingConsent.body.code, "missing");
assert.equal(leakedFetches, 0);

const getAudit = await callAudit("GET", { url: "https://example.com/", email: "ada@example.com", consent: true }, "203.0.113.96");
assert.equal(getAudit.statusCode, 405);
assert.equal(getAudit.body.code, "method");
global.fetch = realFetch;

const title = "Example public website title text";
assert.ok(title.length >= 30 && title.length <= 60, title.length);
const description = "This description is long enough to pass the seventy character minimum for the homepage meta tag.";
assert.ok(description.length >= 70 && description.length <= 160, description.length);
const pageHtml = "<!doctype html><html><head><title>" + title + "</title>"
  + "<meta name=\"description\" content=\"" + description + "\">"
  + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
  + "</head><body><h1>Hello</h1>"
  + "<form><label>Email <input type=\"email\"></label><button type=\"submit\">Send</button></form>"
  + "<a href=\"/about\">About</a><a href=\"/contact\">Contact</a><a href=\"mailto:hidden@example.com\">mail</a>"
  + "<script type=\"application/ld+json\">{\"@type\":\"LocalBusiness\",\"name\":\"Example\",\"telephone\":\"+1-202-555-0142\",\"url\":\"https://example.com\"}<\/script>"
  + "<script>gtag('config','G-TEST');</script>"
  + "</body></html>";
const robotsOk = "User-agent: *\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\n";
const sitemapOk = "<?xml version=\"1.0\"?><urlset><url><loc>https://example.com/</loc></url></urlset>";

function fixtureFetch(extra) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), init: init || {}, method: (init && init.method) || "GET" });
    const header = init && init.headers && init.headers["User-Agent"];
    assert.equal(header, scanLib.USER_AGENT);
    const target = new URL(String(url));
    if (extra) {
      const special = extra(target, init, calls);
      if (special) return special;
    }
    if (target.hostname === "www.googleapis.com") {
      throw new Error("pagespeed should not be called");
    }
    if (target.pathname === "/about" || target.pathname === "/contact") {
      return new Response("<p>ok</p>", { status: 200 });
    }
    if (target.pathname === "/robots.txt") return new Response(robotsOk, { status: 200 });
    if (target.pathname === "/sitemap.xml") return new Response(sitemapOk, { status: 200 });
    if (target.protocol === "http:") {
      return new Response(null, { status: 301, headers: { Location: "https://example.com/" } });
    }
    return new Response(pageHtml, { status: 200, headers: { "content-type": "text/html" } });
  };
  fn.calls = calls;
  return fn;
}

const lookup = async () => ["93.184.216.34"];
const noKeyFetch = fixtureFetch();
const quiet = await scanLib.scan("https://example.com/", {
  fetch: noKeyFetch,
  lookup: lookup,
  pagespeedKey: "",
  linkSample: 5
});
assert.equal(quiet.ok, true);
assert.equal(quiet.note, scanLib.NOTE);
assert.equal(checkById(quiet, "https").status, "pass");
assert.equal(checkById(quiet, "https").line, "The site loads over HTTPS (200).");
assert.equal(checkById(quiet, "speed").status, "not_checked");
assert.equal(checkById(quiet, "speed").line, "not checked");
assert.equal(checkById(quiet, "viewport").status, "pass");
assert.equal(checkById(quiet, "contact").line, "A contact form was found.");
assert.equal(checkById(quiet, "schema").status, "pass");
assert.equal(checkById(quiet, "tracking").status, "pass");
assert.match(checkById(quiet, "tracking").line, /GA4/);
assert.equal(checkById(quiet, "links").status, "pass");
assert.equal(quiet.requests <= scanLib.maxSubrequests(5), true);
assert.equal(noKeyFetch.calls.length, quiet.requests);
assert.equal(noKeyFetch.calls.some(function (call) { return call.url.includes("pagespeedonline"); }), false);
assert.equal(JSON.stringify(quiet).includes("score was"), false);

const psiFetch = fixtureFetch(function (target) {
  if (target.hostname !== "www.googleapis.com") return null;
  assert.equal(target.searchParams.get("strategy"), "mobile");
  assert.equal(target.searchParams.get("key"), "test-key");
  return new Response(JSON.stringify({
    lighthouseResult: {
      categories: { performance: { score: 0.92 } },
      audits: {
        "largest-contentful-paint": { numericValue: 2400 },
        "cumulative-layout-shift": { numericValue: 0.05 },
        "total-blocking-time": { numericValue: 80 }
      }
    },
    loadingExperience: {
      metrics: {
        LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2000, category: "FAST" },
        INTERACTION_TO_NEXT_PAINT: { percentile: 180, category: "FAST" },
        CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 5, category: "FAST" }
      }
    }
  }), { status: 200, headers: { "content-type": "application/json" } });
});
const paced = await scanLib.scan("https://example.com/paced", {
  fetch: psiFetch,
  lookup: lookup,
  pagespeedKey: "test-key",
  linkSample: 5
});
const speed = checkById(paced, "speed");
assert.equal(speed.status, "pass");
assert.match(speed.line, /score was 92/);
assert.match(speed.line, /Largest Contentful Paint was 2\.4s/);
assert.match(speed.line, /Real visitors \(CrUX, mobile\) had LCP 2s, INP 180ms, CLS 0\.05\./);
assert.equal(JSON.stringify(paced).includes("test-key"), false);
assert.equal(paced.score, undefined);

const blockedLookupFetch = fixtureFetch();
await assert.rejects(
  scanLib.scan("https://intranet.example/", { fetch: blockedLookupFetch, lookup: async () => ["10.1.2.3"], pagespeedKey: "" }),
  function (err) { return err && err.code === "invalid_url"; }
);
assert.equal(blockedLookupFetch.calls.length, 0);

const challengeFetch = fixtureFetch(function (target) {
  if (target.protocol === "https:" && target.pathname === "/blocked") {
    return new Response("Just a moment", { status: 403 });
  }
  return null;
});
const blockedPage = await scanLib.scan("https://example.com/blocked", {
  fetch: challengeFetch,
  lookup: lookup,
  pagespeedKey: "test-key",
  linkSample: 5
});
assert.equal(checkById(blockedPage, "https").status, "fail");
assert.match(checkById(blockedPage, "https").line, /status 403/);
assert.equal(checkById(blockedPage, "speed").status, "not_checked");
assert.match(blockedPage.notice, /challenge page/);
assert.equal(challengeFetch.calls.some(function (call) { return call.url.includes("pagespeedonline"); }), false);
assert.equal(challengeFetch.calls.some(function (call) { return call.url.includes("/robots.txt"); }), false);

const linkHtml = "<!doctype html><html><head><title>" + title + "</title>"
  + "<meta name=\"description\" content=\"" + description + "\">"
  + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
  + "</head><body><h1>Hello</h1><a href=\"/a\">A</a><a href=\"/b\">B</a><a href=\"/c\">C</a></body></html>";
const brokenFetch = fixtureFetch(function (target) {
  if (target.pathname === "/a" || target.pathname === "/b" || target.pathname === "/c") {
    return new Response("missing", { status: 404 });
  }
  if (target.protocol === "https:" && target.pathname === "/links") return new Response(linkHtml, { status: 200 });
  return null;
});
const broken = await scanLib.scan("https://example.com/links", {
  fetch: brokenFetch,
  lookup: lookup,
  pagespeedKey: "",
  linkSample: 5
});
assert.equal(checkById(broken, "links").status, "fail");
assert.match(checkById(broken, "links").line, /Checked 3 links; 3 returned an error/);
assert.ok(broken.fixes.length >= 1 && broken.fixes.length <= 3);
assert.equal(broken.fixes[0].status, "fail");

const disallowFetch = fixtureFetch(function (target) {
  if (target.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { status: 200 });
  if (target.pathname === "/sitemap.xml") return new Response("nope", { status: 404 });
  return null;
});
const blockedBots = await scanLib.scan("https://example.com/robots", {
  fetch: disallowFetch,
  lookup: lookup,
  pagespeedKey: "",
  linkSample: 2
});
assert.equal(checkById(blockedBots, "robots").status, "fail");
assert.match(checkById(blockedBots, "robots").line, /Disallow: \//);

audit._hits.clear();
let sawAgent = false;
let liveCalls = 0;
global.fetch = async (url, init) => {
  liveCalls += 1;
  const header = init && init.headers && (init.headers["User-Agent"] || init.headers.get && init.headers.get("User-Agent"));
  if (header && String(header).includes("https://humanautai.com")) sawAgent = true;
  return realFetch(url, init);
};
const live = await callAudit("POST", {
  url: "https://humanautai.com",
  email: "ada@example.com",
  consent: true
}, "203.0.113.97");
global.fetch = realFetch;
assert.equal(live.statusCode, 200, JSON.stringify(live.body && live.body.checks ? live.body.checks.map(function (item) { return item.id + ":" + item.status; }) : live.body));
assert.equal(live.body.ok, true);
assert.equal(live.body.note, scanLib.NOTE);
assert.equal(live.body.score, undefined);
assert.equal(checkById(live.body, "speed").status, "not_checked");
assert.equal(checkById(live.body, "speed").line, "not checked");
assert.equal(JSON.stringify(live.body).includes("performance score was"), false);
assert.equal(live.body.checks.length, 9);
assert.ok(live.body.fixes.length <= 3);
assert.equal(live.body.requests <= scanLib.maxSubrequests(scanLib.linkSampleMax()), true);
assert.equal(live.body.requests, liveCalls);
assert.equal(sawAgent, true);
live.body.checks.forEach(function (item) {
  assert.match(item.status, /^(pass|warn|fail|not_checked)$/);
  assert.equal(typeof item.line, "string");
  assert.ok(item.line.length > 0);
});

console.log("audit scan ok");
console.log("live requests " + live.body.requests + " of " + scanLib.maxSubrequests(scanLib.linkSampleMax()));
console.log(live.body.checks.map(function (item) { return item.status + " " + item.id + ": " + item.line; }).join("\n"));
