import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE || "http://127.0.0.1:43123";
const pages = ["/", "/services.html", "/services/ai-lead-generation.html", "/services/ai-voice-agents.html", "/services/business-automation.html", "/services/website-builds.html", "/process.html", "/about.html", "/contact.html", "/blog/index.html", "/blog/build-your-ai-team.html", "/resources/index.html", "/privacy.html", "/404.html"];
const widths = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 }
];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});

const problems = [];
await mkdir("preview", { recursive: true });

for (const size of widths) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
  for (const path of pages) {
    const res = await page.goto(base + path, { waitUntil: "networkidle" });
    const status = res ? res.status() : 0;
    if (status !== 200) problems.push(`${size.name} ${path} status ${status}`);
    const html = await page.content();
    if (/mailto:/i.test(html) || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(html)) {
      problems.push(`${size.name} ${path} rendered an email address`);
    }
    await page.waitForTimeout(400);
    const report = await page.evaluate(() => {
      const issues = [];
      const doc = document.documentElement;
      if (doc.scrollWidth > doc.clientWidth + 1) {
        issues.push(`overflow ${doc.scrollWidth - doc.clientWidth}px`);
      }
      const heads = [...document.querySelectorAll("h1,h2,h3")];
      for (const el of heads) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) issues.push(`empty heading ${el.textContent.trim().slice(0, 40)}`);
        if (r.right > window.innerWidth + 1 || r.left < -1) {
          issues.push(`heading offscreen ${el.textContent.trim().slice(0, 40)}`);
        }
        const cs = getComputedStyle(el);
        if (cs.overflowX === "hidden" || cs.overflowY === "hidden") {
          if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
            issues.push(`clipped heading ${el.textContent.trim().slice(0, 40)}`);
          }
        }
        const text = el.innerText.replace(/\s+/g, " ").trim();
        if (/leaking\?/i.test(text) && !el.innerText.includes("?")) issues.push("missing question mark");
      }
      const bodyBits = [...document.querySelectorAll("p, li, label, .legal, .answer, .lede")];
      for (const el of bodyBits) {
        if (el.classList.contains("kicker") || el.closest(".count")) continue;
        const cs = getComputedStyle(el);
        const sizePx = parseFloat(cs.fontSize);
        if (sizePx < 16) issues.push(`small text ${sizePx}px ${el.textContent.trim().slice(0, 32)}`);
      }
      const anims = document.getAnimations().filter((a) => a.playState === "running").length;
      return { issues, anims, title: document.title };
    });
    if (report.anims < 1) problems.push(`${size.name} ${path} no running animation`);
    for (const issue of report.issues) problems.push(`${size.name} ${path} ${issue}`);
    if (path === "/") {
      await page.screenshot({ path: `preview/home-${size.name}.png`, fullPage: false });
      const heroBox = await page.locator(".hero-mark").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          w: window.innerWidth,
          h: window.innerHeight
        };
      });
      if (heroBox.left < -1 || heroBox.right > heroBox.w + 1 || heroBox.top < 0 || heroBox.bottom > heroBox.h + 1) {
        problems.push(`${size.name} hero image clipped ${JSON.stringify(heroBox)}`);
      }
      await page.waitForTimeout(900);
      const glyph = await page.evaluate(() => {
        function extra(line, side) {
          const raw = getComputedStyle(line).overflowClipMargin || "0px";
          const parts = raw.split(" ").map((value) => parseFloat(value) || 0);
          if (parts.length <= 1) return parts[0] || 0;
          if (parts.length === 2) return side === "left" || side === "right" ? parts[1] : parts[0];
          if (side === "top") return parts[0];
          if (side === "right") return parts[1];
          if (side === "bottom") return parts[2];
          return parts[3] || 0;
        }
        const issues = [];
        for (const span of document.querySelectorAll(".is-masked.is-in .line > span")) {
          const node = span.firstChild;
          if (!node || node.nodeType !== 3 || !span.textContent.trim()) continue;
          const motion = getComputedStyle(span).transform;
          if (motion && motion !== "none") {
            const parts = motion.match(/matrix\(([^)]+)\)/);
            const ty = parts ? parseFloat(parts[1].split(",")[5]) || 0 : 0;
            if (Math.abs(ty) > 1) continue;
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          const ink = range.getBoundingClientRect();
          const line = span.parentElement;
          const box = line.getBoundingClientRect();
          const right = box.right + extra(line, "right") - ink.right;
          const bottom = box.bottom + extra(line, "bottom") - ink.bottom;
          if (right < -0.5 || bottom < -0.5) {
            issues.push(`${span.textContent.trim().slice(0, 24)} r${right.toFixed(1)} b${bottom.toFixed(1)}`);
          }
        }
        return issues;
      });
      for (const issue of glyph) problems.push(`${size.name} glyph clipped ${issue}`);
      await page.evaluate(() => {
        const pin = document.querySelector(".pin");
        const top = pin.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, top + 24);
      });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `preview/process-mid-${size.name}.png`, fullPage: false });
      const stageFill = await page.locator(".story-visual").evaluate((el) => el.getBoundingClientRect().height / window.innerHeight);
      if (size.name === "desktop" && stageFill < 0.45) problems.push(`process stage fill ${stageFill.toFixed(2)}`);
    }
    if (path === "/" && size.name === "mobile") {
      const order = await page.locator("#how .step h2").evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
      if (order.join("|") !== "Audit|Deploy|Scale") problems.push(`mobile process order ${order.join("|")}`);
      for (const name of order) {
        const box = await page.locator(`#how .step h2`, { hasText: name }).first().boundingBox();
        if (!box || box.height < 8) problems.push(`mobile step missing ${name}`);
      }
    }
    if (path === "/about.html") {
      await page.evaluate(() => {
        const pin = document.querySelector(".about-pin");
        const top = pin.getBoundingClientRect().top + window.scrollY;
        const travel = Math.max(pin.offsetHeight - window.innerHeight, 0);
        window.scrollTo(0, top + travel * 0.45);
      });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `preview/about-mid-${size.name}.png`, fullPage: false });
    }
    if (path === "/blog/index.html") {
      await page.waitForTimeout(400);
      const title = await page.locator(".post-card h2").first().innerText();
      if (!title.includes("team of AI bots")) problems.push("blog card missing live title");
      await page.screenshot({ path: `preview/blog-${size.name}.png`, fullPage: false });
    }
    if (path === "/blog/build-your-ai-team.html") {
      const h1 = await page.locator("h1").innerText();
      if (!h1.includes("Here's the setup, free.")) problems.push("post title changed");
      const body = await page.locator(".post-body").innerText();
      if (!body.includes("Every morning I open one chat.")) problems.push("post body missing opener");
      const kit = await page.locator("a[href*='humanaut.notion.site']").getAttribute("rel");
      if (!kit || !kit.includes("noopener")) problems.push("kit link missing noopener");
      const signup = await page.locator("#lessons-email h2").innerText();
      if (!signup.includes("Get the checklist")) problems.push("post missing signup");
      const consent = await page.locator("#subscribe .consent a").getAttribute("href");
      if (consent !== "../privacy.html") problems.push(`post consent href ${consent}`);
      await page.screenshot({ path: `preview/post-${size.name}.png`, fullPage: false });
    }
    if (path === "/resources/index.html") {
      await page.waitForSelector("#lesson-list a.post-card");
      const count = await page.locator("#lesson-list a.post-card").count();
      if (count !== 10) problems.push(`${size.name} lesson cards ${count}`);
      const offer = await page.locator("#lessons-email h2").innerText();
      if (!offer.includes("Get the checklist")) problems.push(`resources signup ${offer}`);
      const ask = await page.locator(".close h2").innerText();
      if (ask.trim() !== "Want us to set this up for you?") problems.push(`resources close ${ask}`);
      const consent = await page.locator("#subscribe .consent a").getAttribute("href");
      if (consent !== "../privacy.html") problems.push(`resources consent href ${consent}`);
    }
    if (path === "/privacy.html") {
      const body = await page.locator("main").innerText();
      if (!body.includes("Protection of Personal Information Act")) problems.push("privacy missing POPIA");
      if (!body.includes("Brevo")) problems.push("privacy missing lessons processor");
    }
    if (path === "/contact.html") {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(500);
      await page.screenshot({ path: `preview/contact-mid-${size.name}.png`, fullPage: false });
    }
    if (path === "/services.html") {
      await page.evaluate(() => window.scrollTo(0, 280));
      await page.waitForTimeout(300);
      await page.screenshot({ path: `preview/services-mid-${size.name}.png`, fullPage: false });
    }
  }
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + "/", { waitUntil: "networkidle" });
const before = await page.locator("#leak-answer").innerText();
await page.locator(".leak[data-leak='calls']").click();
await page.waitForTimeout(250);
const pressed = await page.locator(".leak[data-leak='calls']").getAttribute("aria-pressed");
const after = await page.locator("#leak-answer").innerText();
if (pressed !== "true") problems.push("leak not selected");
if (after === before) problems.push("leak answer did not change");
await page.evaluate(() => {
  const pin = document.querySelector(".pin");
  const top = pin.getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, top + pin.offsetHeight - window.innerHeight - 8);
});
await page.waitForTimeout(500);
const step = await page.locator("[data-pin-stage]").first().getAttribute("data-step");
if (step !== "2") problems.push(`pin step stayed ${step}`);

const stepNames = [];
for (const mark of [0.12, 0.5, 0.88]) {
  await page.evaluate((mark) => {
    const pin = document.querySelector("#how");
    const top = pin.getBoundingClientRect().top + window.scrollY;
    const travel = Math.max(pin.offsetHeight - window.innerHeight, 1);
    window.scrollTo(0, top + travel * mark);
  }, mark);
  await page.waitForTimeout(300);
  stepNames.push((await page.locator("#how .step.is-on h2").innerText()).trim());
  if (mark === 0.5) await page.screenshot({ path: "preview/process-deploy-desktop.png", fullPage: false });
}
if (stepNames.join("|") !== "Audit|Deploy|Scale") problems.push(`process steps ${stepNames.join("|")}`);

for (const path of ["/", "/services.html"]) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  const marquee = await page.evaluate(() => {
    const root = document.querySelector(".ticker");
    const track = root && root.querySelector(".ticker-track");
    const anim = track && track.getAnimations().find((item) => item.playState === "running");
    if (!anim) return { ok: false, reason: "no anim" };
    const duration = Number(anim.effect.getComputedTiming().duration);
    const gaps = [];
    for (const turn of [0, 0.25, 0.5, 0.75, 0.99, 1.2, 1.55, 1.99]) {
      anim.currentTime = duration * turn;
      const box = root.getBoundingClientRect();
      const ink = track.getBoundingClientRect();
      if (ink.left > box.left + 1 || ink.right < box.right - 1) gaps.push(turn);
    }
    return { ok: gaps.length === 0, gaps, duration };
  });
  if (!marquee.ok) problems.push(`${path} marquee ${JSON.stringify(marquee)}`);
}

await page.goto(base + "/contact.html", { waitUntil: "networkidle" });
const field = await page.locator("input[name='name']").evaluate((el) => {
  const cs = getComputedStyle(el);
  return { bg: cs.backgroundColor, color: cs.color, h: el.getBoundingClientRect().height };
});
if (field.h < 44) problems.push(`field height ${field.h}`);
if (field.bg === field.color) problems.push("field color matches background");

await page.goto(base + "/", { waitUntil: "networkidle" });
await page.locator(".links a[href='services.html']").click();
await page.waitForURL("**/services.html");
const current = await page.locator(".links a[aria-current='page']").innerText();
if (current.trim() !== "Services") problems.push(`nav current ${current}`);
const lead = await page.locator("#lead").count();
if (lead !== 1) problems.push("services #lead missing");

const calendly = "https://calendly.com/stean-humanautai/30min";
const pagesForLinks = ["/", "/services.html", "/process.html", "/about.html", "/contact.html"];
let calendlyCount = 0;
for (const path of pagesForLinks) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  const hrefs = await page.locator(`a[href="${calendly}"]`).evaluateAll((nodes) =>
    nodes.map((node) => node.textContent.replace(/\s+/g, " ").trim())
  );
  calendlyCount += hrefs.length;
  for (const label of hrefs) {
    if (label !== "Book a discovery call") problems.push(`${path} calendly label ${label}`);
  }
}
if (calendlyCount < 12) problems.push(`calendly count ${calendlyCount}`);

await page.goto(base + "/", { waitUntil: "networkidle" });
const externals = await page.locator("footer a").evaluateAll((nodes) =>
  nodes.map((node) => node.getAttribute("href"))
);
for (const href of [
  "https://x.com/stean_wyk",
  "https://www.linkedin.com/company/108225073/",
  "privacy.html",
  calendly
]) {
  if (!externals.includes(href)) problems.push(`missing footer link ${href}`);
}

for (const path of ["/", "/contact.html", "/about.html", "/blog/index.html"]) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  const socials = await page.locator("footer a.social").evaluateAll((nodes) =>
    nodes.map((node) => ({
      href: node.getAttribute("href"),
      target: node.getAttribute("target"),
      rel: node.getAttribute("rel") || "",
      label: node.getAttribute("aria-label") || ""
    }))
  );
  const x = socials.find((item) => item.href === "https://x.com/stean_wyk");
  const li = socials.find((item) => item.href === "https://www.linkedin.com/company/108225073/");
  if (!x || x.target !== "_blank" || !x.rel.includes("noopener") || x.label !== "Stean on X") {
    problems.push(`${path} X link ${JSON.stringify(x)}`);
  }
  if (!li || li.target !== "_blank" || !li.rel.includes("noopener") || li.label !== "Humanaut on LinkedIn") {
    problems.push(`${path} LinkedIn link ${JSON.stringify(li)}`);
  }
}
await page.goto(base + "/about.html", { waitUntil: "domcontentloaded" });
const aboutCount = await page.locator(".social-row a").count();
await page.goto(base + "/contact.html", { waitUntil: "domcontentloaded" });
const contactCount = await page.locator(".social-row a").count();
if (aboutCount < 2 || contactCount < 2) problems.push(`page socials about ${aboutCount} contact ${contactCount}`);

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobile.goto(base + "/", { waitUntil: "networkidle" });
const menu = mobile.locator(".nav-toggle");
const linksVisible = await mobile.locator(".links").evaluate((el) => getComputedStyle(el).display !== "none");
if (linksVisible) problems.push("mobile links visible before menu");
await menu.click();
const expanded = await menu.getAttribute("aria-expanded");
const linksOpen = await mobile.locator(".links").evaluate((el) => getComputedStyle(el).display !== "none");
if (expanded !== "true" || !linksOpen) problems.push("mobile menu did not open");
await mobile.locator(".links a[href='contact.html']").click();
await mobile.waitForURL("**/contact.html");
await mobile.close();

await page.goto(base + "/contact.html", { waitUntil: "networkidle" });
await page.locator("#note button[type='submit']").click();
const clientError = await page.locator("#note-error").innerText();
if (!/name/i.test(clientError)) problems.push(`client validation ${clientError}`);
if (await page.locator("#note-success").isVisible()) problems.push("success shown on empty form");

await page.route("**/api/contact", async (route) => {
  const body = route.request().postDataJSON();
  const code = body && body.business === "fail" ? "send_failed" : body && body.business === "ready" ? "ok" : "not_configured";
  if (code === "ok") {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    return;
  }
  const status = code === "send_failed" ? 502 : 503;
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify({
      ok: false,
      code,
      message: code === "send_failed" ? "The note could not be sent. Try the contact form again in a little while." : "Email sending is not set up on this copy of the site yet."
    })
  });
});

async function fillNote(business, message) {
  await page.locator("input[name='name']").fill("Ada Owner");
  await page.locator("input[name='email']").fill("ada@example.com");
  await page.locator("input[name='business']").fill(business);
  await page.locator("textarea[name='message']").fill(message);
  await page.locator("#note button[type='submit']").click();
  await page.waitForTimeout(200);
}

await fillNote("Studio", "Calls are going unanswered.");
if (await page.locator("#note-fallback").isHidden()) problems.push("fallback hidden when not configured");
if (await page.locator("#note-success").isVisible()) problems.push("success shown when not configured");
const fallbackText = await page.locator("#note-fallback").innerText();
if (!fallbackText.includes("contact form")) problems.push("fallback missing contact form");
if (fallbackText.includes("@")) problems.push("fallback shows an email address");

await page.goto(base + "/contact.html", { waitUntil: "networkidle" });
await fillNote("fail", "Please reply.");
if (await page.locator("#note-error").isHidden()) problems.push("send failure hid error");
const sendError = await page.locator("#note-error").innerText();
if (!sendError.includes("contact form")) problems.push(`send error copy ${sendError}`);
if (sendError.includes("@")) problems.push("send error shows an email address");

await page.goto(base + "/contact.html", { waitUntil: "networkidle" });
await fillNote("ready", "Please reply.");
if (await page.locator("#note-success").isHidden()) problems.push("success hidden after ok");
const nameLeft = await page.locator("input[name='name']").inputValue();
if (nameLeft) problems.push("form not reset after success");

await page.route("**/api/subscribe", async (route) => {
  const body = route.request().postDataJSON();
  if (body && body.email === "ready@example.com") {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    return;
  }
  if (body && body.email === "doi@example.com") {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, mode: "doi" }) });
    return;
  }
  await route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ ok: false, code: "not_configured", message: "The lessons email is not set up on this copy of the site yet." })
  });
});
await page.goto(base + "/resources/index.html", { waitUntil: "networkidle" });
await page.locator("#subscribe input[name='email']").fill("ada@example.com");
await page.locator("#subscribe button[type='submit']").click();
await page.waitForTimeout(200);
if (await page.locator("#subscribe-fallback").isHidden()) problems.push("lessons fallback hidden");
if (await page.locator("#subscribe-success").isVisible()) problems.push("lessons success shown when not configured");
await page.goto(base + "/resources/lesson?slug=approve-words-before-image", { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelector("#lesson-title") && document.querySelector("#lesson-title").textContent.includes("approve the words"));
const lessonBody = await page.locator("#lesson-body").innerText();
if (!lessonBody.includes("Save the correction.")) problems.push("lesson body missing post copy");
const lessonHtml = await page.content();
if (/mailto:/i.test(lessonHtml) || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(lessonHtml)) {
  problems.push("lesson page rendered an email address");
}
await page.locator("#subscribe input[name='email']").fill("ready@example.com");
await page.locator("#subscribe button[type='submit']").click();
await page.waitForTimeout(200);
if (await page.locator("#subscribe-success").isHidden()) problems.push("lesson signup success hidden");
const addedText = await page.locator("#subscribe-success").innerText();
if (!addedText.includes("You are on the list")) problems.push(`direct success copy ${addedText}`);
const emailLeft = await page.locator("#subscribe input[name='email']").inputValue();
if (emailLeft) problems.push("lesson signup not reset");

await page.goto(base + "/resources/index.html?confirmed=1", { waitUntil: "networkidle" });
if (await page.locator("#confirmed-note").isHidden()) problems.push("confirmed note hidden");
const confirmedText = await page.locator("#confirmed-note").innerText();
if (confirmedText !== "You're confirmed. Lessons below.") problems.push(`confirmed copy ${confirmedText}`);
await page.locator("#subscribe input[name='email']").fill("doi@example.com");
await page.locator("#subscribe button[type='submit']").click();
await page.waitForTimeout(200);
const doiText = await page.locator("#subscribe-success").innerText();
if (doiText !== "Check your inbox to confirm your email.") problems.push(`doi success copy ${doiText}`);

const quiet = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const quietPage = await quiet.newPage();
await quietPage.goto(base + "/", { waitUntil: "networkidle" });
const motion = await quietPage.evaluate(() => ({
  lenis: document.documentElement.classList.contains("lenis"),
  brand: getComputedStyle(document.querySelector(".brand img")).animationName
}));
if (motion.lenis) problems.push("lenis ran under reduced motion");
if (motion.brand !== "none") problems.push(`brand animation under reduced motion ${motion.brand}`);
await quiet.close();

await page.close();
await browser.close();
if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("playwright ok");
