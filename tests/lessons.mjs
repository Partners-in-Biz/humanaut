import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";

const data = JSON.parse(readFileSync(new URL("../resources/lessons.json", import.meta.url), "utf8"));
const lessons = data.lessons;
assert.equal(lessons.length, 10);

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${months[Number(m) - 1]} ${y}`;
}

const banned = [
  "/workspace/",
  "scripts/build_visuals",
  "SAST",
  "stean_wyk",
  "@",
  "activity-",
  "First comment",
  "10:00",
  "09:00",
  "POST-READY"
];

const slugs = new Set();
for (const lesson of lessons) {
  assert.match(lesson.slug, /^[a-z0-9-]+$/);
  assert.equal(slugs.has(lesson.slug), false);
  slugs.add(lesson.slug);
  assert.match(lesson.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(lesson.title.length > 12);
  assert.ok(lesson.paragraphs.length >= 2);
  const blob = JSON.stringify(lesson);
  for (const word of banned) {
    assert.equal(blob.includes(word), false, `${lesson.slug} contains ${word}`);
  }
  assert.equal(lesson.paragraphs[0].startsWith(lesson.title.replace(/\.$/, "")) || lesson.paragraphs.join("\n").includes(lesson.title.replace(/\.$/, "")), true);
}

const joined = lessons.map((lesson) => lesson.paragraphs.join("\n")).join("\n");
assert.match(joined, /I approve the words before I ask for the image/);
assert.match(joined, /We keep image generation behind copy approval/);
assert.match(joined, /Lighthouse lab test on 23 Oct/);
assert.match(joined, /largest contentful paint of 3\.1 seconds/);
assert.match(joined, /Messages sent\. Connections accepted\. Replies\. Calls booked/);
assert.match(joined, /label it unknown/);
assert.match(joined, /Does each image match the spoken line/);
assert.match(joined, /This is a practical review checklist\. We have no watch-time/);
assert.match(joined, /I won't promise a 10x result I can't verify/);
assert.match(joined, /We won't attach a 10x promise/);
assert.match(joined, /https:\/\/humanaut\.notion\.site\/Build-your-AI-team-3fe58b0de70981f68672e7cba24e29e4/);
assert.match(joined, /https:\/\/humanautai\.com\/blog\/build-your-ai-team/);

function assertNonBlockingFonts(html, label) {
  const switzerUrl = "https://api.fontshare.com/v2/css?f[]=switzer@400,500,600&display=swap";
  const monoUrl = "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap";
  for (const fontUrl of [switzerUrl, monoUrl]) {
    assert.ok(
      html.includes(`<link href="${fontUrl}" rel="stylesheet" media="print" onload="this.media='all'">`),
      `${label} missing non-blocking font link for ${fontUrl}`
    );
    assert.ok(
      html.includes(`<noscript><link href="${fontUrl}" rel="stylesheet"></noscript>`),
      `${label} missing noscript fallback for ${fontUrl}`
    );
    const stripped = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, "");
    assert.equal(
      stripped.includes(`<link href="${fontUrl}" rel="stylesheet">`),
      false,
      `${label} still has render-blocking font link for ${fontUrl}`
    );
  }
}

// 1. Static lesson pages
const meta = JSON.parse(readFileSync(new URL("../scripts/lesson-meta.json", import.meta.url), "utf8"));
const titles = new Set();
for (const lesson of lessons) {
  const m = meta[lesson.slug];
  assert.ok(m, `${lesson.slug} has no lesson meta`);
  assert.ok(m.title.length >= 50 && m.title.length <= 60, `${lesson.slug} title length`);
  assert.ok(m.description.length >= 70 && m.description.length <= 160, `${lesson.slug} description length`);
  assert.equal(titles.has(m.title), false);
  titles.add(m.title);
  const html = readFileSync(new URL(`../resources/lessons/${lesson.slug}.html`, import.meta.url), "utf8");
  assert.ok(html.includes(`<title>${m.title}</title>`), `${lesson.slug} page title`);
  assert.ok(html.includes(`<link rel="canonical" href="https://humanautai.com/resources/lesson?slug=${lesson.slug}">`));
  assert.ok(html.includes(`<meta property="og:image" content="https://humanautai.com/assets/logo.png">`));
  assert.ok(html.includes(`<article class="wrap post" id="lesson" data-rendered-slug="${lesson.slug}">`), `${lesson.slug} missing data-rendered-slug`);
  assert.ok(html.includes(`<p class="post-meta" id="lesson-meta">${formatDate(lesson.date)}</p>`), `${lesson.slug} missing static date`);
  assert.ok(html.includes(`<h1 class="section-title" id="lesson-title">${lesson.title}</h1>`), `${lesson.slug} missing static h1`);
  const bodyMatch = html.match(/<div class="post-body" id="lesson-body">([\s\S]*?)<\/div>/);
  assert.ok(bodyMatch, `${lesson.slug} missing #lesson-body`);
  const expectedBodyCount = lesson.paragraphs.filter((p, idx) => !(idx === 0 && p === lesson.title)).length;
  const renderedParagraphs = [...bodyMatch[1].matchAll(/<p>([\s\S]*?)<\/p>/g)];
  assert.equal(renderedParagraphs.length, expectedBodyCount, `${lesson.slug} paragraph count mismatch`);
  if (lesson.paragraphs[0] === lesson.title) {
    assert.equal(renderedParagraphs[0][1], lesson.paragraphs[1], `${lesson.slug} must deduplicate paragraphs[0] === title`);
  }
  const urlsInLesson = lesson.paragraphs.join("\n").match(/https?:\/\/[^\s]+/g) || [];
  for (const url of urlsInLesson) {
    assert.ok(
      bodyMatch[1].includes(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`),
      `${lesson.slug} missing linkified URL ${url}`
    );
  }
  assertNonBlockingFonts(html, `resources/lessons/${lesson.slug}.html`);
}

// 2. Static resources/index.html cards + non-blocking fonts across resources and blog HTML
const sortedLessons = lessons.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
const resourcesHtml = readFileSync(new URL("../resources/index.html", import.meta.url), "utf8");
assertNonBlockingFonts(resourcesHtml, "resources/index.html");
assertNonBlockingFonts(
  readFileSync(new URL("../resources/lesson-template.html", import.meta.url), "utf8"),
  "resources/lesson-template.html"
);
for (const file of readdirSync(new URL("../blog/", import.meta.url))) {
  if (!file.endsWith(".html")) continue;
  assertNonBlockingFonts(
    readFileSync(new URL(`../blog/${file}`, import.meta.url), "utf8"),
    `blog/${file}`
  );
}

const lessonListMatch = resourcesHtml.match(/<section[^>]*id="lesson-list"[^>]*>([\s\S]*?)<\/section>/);
assert.ok(lessonListMatch, "resources/index.html must contain #lesson-list");
assert.equal(lessonListMatch[1].includes('id="lessons-empty"'), false, "#lessons-empty must not render when static cards exist");
const staticCardRegex = /<a\s+class="post-card reveal is-in"\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
const staticCards = [...lessonListMatch[1].matchAll(staticCardRegex)].map((m) => ({ href: m[1], inner: m[2] }));
assert.equal(staticCards.length, sortedLessons.length, "resources/index.html must pre-render all 10 lessons");
for (let i = 0; i < sortedLessons.length; i += 1) {
  const item = sortedLessons[i];
  const card = staticCards[i];
  assert.equal(card.href, `/resources/lesson?slug=${item.slug}`);
  assert.ok(card.inner.includes(`<p class="post-meta">${formatDate(item.date)}</p>`), `card ${i} date`);
  assert.ok(card.inner.includes(`<h2>${item.title}</h2>`), `card ${i} title`);
  assert.ok(card.inner.includes(`<p>${item.paragraphs[1] || item.paragraphs[0]}</p>`), `card ${i} summary`);
}

// 3. Vercel rewrites untouched
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
assert.equal(vercel.rewrites.length, lessons.length + 1); // + fallback to lesson-template
assert.equal(vercel.rewrites.at(-1).destination, "/resources/lesson-template");

// 4. Shipped js/lessons.js runtime checks (no duplicate cards, ?confirmed=1, static lesson skip, dynamic fallback)
const lessonsJs = readFileSync(new URL("../js/lessons.js", import.meta.url), "utf8");

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.attributes = Object.create(null);
    this.dataset = Object.create(null);
    this.children = [];
    this.parentNode = null;
    this._textContent = "";
    this.hidden = false;
    this.style = { setProperty() {} };
    this.classList = {
      add: (c) => {
        const s = new Set((this.className || "").split(/\s+/).filter(Boolean));
        s.add(c);
        this.className = [...s].join(" ");
      }
    };
  }
  get className() { return this.attributes.class || ""; }
  set className(v) { this.attributes.class = String(v); }
  get href() { return this.attributes.href || ""; }
  set href(v) { this.attributes.href = String(v); }
  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join("");
    return this._textContent;
  }
  set textContent(v) {
    this.children = [];
    this._textContent = String(v);
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => {
      for (const ch of n.children) {
        if (sel === "a.post-card[href]" && ch.tagName === "A" && (ch.className || "").split(/\s+/).includes("post-card") && ch.href) {
          out.push(ch);
        }
        walk(ch);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

async function runLessonsJs({ elements, search = "", fetchImpl, title = "Lesson | Humanaut AI" }) {
  const document = {
    title,
    documentElement: { clientHeight: 800 },
    getElementById(id) { return elements[id] || null; },
    createElement(tag) { return new FakeElement(tag); },
    createTextNode(text) { return { textContent: String(text) }; }
  };
  const window = {
    location: { search },
    innerHeight: 800,
    matchMedia: () => ({ matches: true })
  };
  vm.runInNewContext(lessonsJs, { document, window, URLSearchParams, fetch: fetchImpl });
  await new Promise((r) => setTimeout(r, 10));
  return { document, window };
}

// Case A: Static #lesson-list skips re-injection and keeps ?confirmed=1 working
{
  const list = new FakeElement("section");
  const card = new FakeElement("a");
  card.className = "post-card reveal is-in";
  card.href = "/resources/lesson?slug=date-the-score";
  list.appendChild(card);
  const confirmed = new FakeElement("p");
  confirmed.hidden = true;
  let fetched = false;
  await runLessonsJs({
    elements: { "lesson-list": list, "confirmed-note": confirmed },
    search: "?confirmed=1",
    fetchImpl: async () => { fetched = true; return { ok: true, json: async () => data }; }
  });
  assert.equal(fetched, false, "should skip fetching lessons.json when static cards exist");
  assert.equal(list.children.length, 1, "should not duplicate static lesson cards");
  assert.equal(confirmed.hidden, false, "?confirmed=1 must reveal #confirmed-note");
}

// Case B: Empty #lesson-list fetches JSON and renders all 10 cards newest-first
{
  const list = new FakeElement("section");
  const empty = new FakeElement("p");
  empty.hidden = true;
  list.appendChild(empty);
  await runLessonsJs({
    elements: { "lesson-list": list, "lessons-empty": empty },
    fetchImpl: async () => ({ ok: true, json: async () => data })
  });
  assert.equal(list.querySelectorAll("a.post-card[href]").length, 10, "dynamic fallback renders 10 cards");
  assert.equal(empty.parentNode, null, "removes #lessons-empty after rendering");
}

// Case C: Pre-rendered lesson page with matching data-rendered-slug skips replacing #lesson-body
{
  const lessonEl = new FakeElement("article");
  lessonEl.dataset.renderedSlug = "date-the-score";
  const body = new FakeElement("div");
  const staticP = new FakeElement("p");
  staticP.textContent = "Static body preserved";
  body.appendChild(staticP);
  const missing = new FakeElement("p");
  missing.hidden = true;
  let fetched = false;
  await runLessonsJs({
    elements: { lesson: lessonEl, "lesson-body": body, "lesson-missing": missing },
    search: "?slug=date-the-score",
    fetchImpl: async () => { fetched = true; return { ok: true, json: async () => data }; }
  });
  assert.equal(fetched, false, "should skip fetching lessons.json when static lesson slug matches");
  assert.equal(body.children[0], staticP, "#lesson-body must not be replaced");
  assert.equal(missing.hidden, true);
}

// Case D: Dynamic fallback on lesson-template.html renders known slug and shows missing on unknown slug
{
  const lessonEl = new FakeElement("article");
  const titleEl = new FakeElement("h1");
  titleEl.textContent = "Lesson";
  const metaEl = new FakeElement("p");
  const bodyEl = new FakeElement("div");
  const missingEl = new FakeElement("p");
  missingEl.hidden = true;
  await runLessonsJs({
    elements: { lesson: lessonEl, "lesson-title": titleEl, "lesson-meta": metaEl, "lesson-body": bodyEl, "lesson-missing": missingEl },
    search: "?slug=date-the-score",
    fetchImpl: async () => ({ ok: true, json: async () => data })
  });
  assert.equal(titleEl.textContent, "Our site scored 87 on mobile in a Lighthouse lab test on 23 Oct.");
  assert.equal(metaEl.textContent, "10 Nov 2026");
  assert.equal(bodyEl.children.length, 2, "deduplicates paragraphs[0] === title");
  assert.equal(missingEl.hidden, true);
}
{
  const lessonEl = new FakeElement("article");
  const titleEl = new FakeElement("h1");
  const bodyEl = new FakeElement("div");
  const missingEl = new FakeElement("p");
  missingEl.hidden = true;
  await runLessonsJs({
    elements: { lesson: lessonEl, "lesson-title": titleEl, "lesson-body": bodyEl, "lesson-missing": missingEl },
    search: "?slug=does-not-exist",
    fetchImpl: async () => ({ ok: true, json: async () => data })
  });
  assert.equal(titleEl.textContent, "This lesson is not on the list");
  assert.equal(missingEl.hidden, false);
}

console.log("lessons ok");
