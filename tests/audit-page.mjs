import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const root = normalize(new URL("..", import.meta.url).pathname);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json"
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch (err) {
    res.writeHead(404);
    res.end("missing");
  }
});

await new Promise(function (resolve) { server.listen(0, "127.0.0.1", resolve); });
const base = "http://127.0.0.1:" + server.address().port;
const problems = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});

const reportBody = {
  ok: true,
  note: "This is an automated lite scan of public pages, not a full Humanaut website audit. Unmeasured items are marked not checked.",
  checks: [{ id: "https", label: "HTTP, HTTPS, redirects", status: "pass", line: "The site loads over HTTPS (200)." }],
  fixes: [],
  fixesLine: "The lite checks found no issues in scope.",
  signal: null,
  notice: null,
  requests: 1
};

async function open(width) {
  const page = await browser.newPage({ viewport: { width: width, height: 900 } });
  let scans = 0;
  let subscribeMode = "down";
  await page.route("**/api/subscribe", async (route) => {
    const body = route.request().postDataJSON();
    if (!body || body.source !== "audit") {
      await route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ ok: false, code: "invalid" }) });
      return;
    }
    if (subscribeMode === "down") {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, code: "not_configured" })
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await page.route("**/api/audit-scan", async (route) => {
    scans += 1;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reportBody) });
  });
  await page.goto(base + "/audit.html", { waitUntil: "domcontentloaded" });
  return { page, get scans() { return scans; }, set mode(value) { subscribeMode = value; } };
}

for (const width of [1440, 390]) {
  const session = await open(width);
  const page = session.page;
  const html = await page.content();
  if (html.includes(">Draft<") || html.includes("Sample report") || html.includes("Placeholder.")) {
    problems.push(width + " still shows draft copy");
  }
  const robots = await page.locator("meta[name='robots']").getAttribute("content");
  if (robots !== "noindex, nofollow") problems.push(width + " robots " + robots);
  const lede = await page.locator(".lede").innerText();
  if (lede !== "Paste your website link and email. We check speed, mobile, search basics and AI readiness, and show you what to fix first.") {
    problems.push(width + " lede changed");
  }
  await page.locator("#audit button[type='submit']").click();
  const validation = await page.locator("#audit-error").innerText();
  if (validation !== "Add your full website address (starting with https://), your email, and tick the box.") {
    problems.push(width + " validation " + validation);
  }
  if (await page.locator("#report").isVisible()) problems.push(width + " report shown before a valid submit");

  await page.locator("[name='website']").fill("https://humanautai.com");
  await page.locator("[name='email']").fill("ada@example.com");
  await page.locator("[name='consent']").check();
  await page.locator("#audit button[type='submit']").click();
  await page.locator("#audit-error").waitFor({ state: "visible" });
  const capture = await page.locator("#audit-error").innerText();
  if (!capture.includes("could not save your email")) problems.push(width + " capture error " + capture);
  if (await page.locator("#report").isVisible()) problems.push(width + " report shown after capture failed");
  if (session.scans !== 0) problems.push(width + " scan ran before capture");

  session.mode = "ok";
  await page.locator("#audit button[type='submit']").click();
  await page.locator("#report").waitFor({ state: "visible" });
  const reportText = await page.locator("#report").innerText();
  if (!reportText.includes("The site loads over HTTPS (200).")) problems.push(width + " missing https line");
  if (!reportText.includes("Pass")) problems.push(width + " missing pass label");
  if (!reportText.includes("The lite checks found no issues in scope.")) problems.push(width + " missing empty fixes line");
  if (!reportText.includes("This is an automated lite scan of public pages")) problems.push(width + " missing note");
  if (!reportText.includes("Want help fixing what we found? Book a free 30-minute call and we'll walk you through it.")) {
    problems.push(width + " book line changed");
  }
  const book = await page.locator("#report .btn").getAttribute("href");
  if (book !== "https://calendly.com/stean-humanautai/30min") problems.push(width + " book href " + book);
  if (session.scans !== 1) problems.push(width + " scan count " + session.scans);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) problems.push(width + " overflow " + overflow);
  await page.close();
}

await browser.close();
server.close();
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("audit page ok");
