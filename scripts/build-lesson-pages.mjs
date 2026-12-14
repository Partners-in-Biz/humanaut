// Builds one static page per lesson in resources/lessons/<slug>.html from resources/lesson-template.html,
// and pre-renders static lesson cards in resources/index.html from resources/lessons.json,
// so crawlers and mobile visitors receive full content on first paint without layout shift.
// vercel.json rewrites /resources/lesson?slug=<slug> to these files. Run: node scripts/build-lesson-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const template = readFileSync(new URL("resources/lesson-template.html", root), "utf8");
const lessonsData = JSON.parse(readFileSync(new URL("resources/lessons.json", root), "utf8"));
export const meta = JSON.parse(readFileSync(new URL("scripts/lesson-meta.json", root), "utf8"));

const base = "https://humanautai.com/resources/lesson?slug=";
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const escText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => escText(s).replace(/"/g, "&quot;");

function labelDate(iso) {
  const parts = String(iso || "").split("-");
  if (parts.length !== 3) return "";
  const month = months[Number(parts[1]) - 1] || "";
  if (!month) return "";
  return `${Number(parts[2])} ${month} ${parts[0]}`;
}

function usable(item) {
  return (
    item &&
    item.title &&
    item.slug &&
    /^[a-z0-9-]+$/.test(item.slug) &&
    Array.isArray(item.paragraphs) &&
    item.paragraphs.length > 0
  );
}

function linkifyHtml(text) {
  const value = String(text || "");
  const pattern = /https?:\/\/[^\s]+/g;
  let out = "";
  let last = 0;
  let match;
  while ((match = pattern.exec(value))) {
    out += escText(value.slice(last, match.index));
    const url = match[0];
    out += `<a href="${escAttr(url)}" target="_blank" rel="noopener noreferrer">${escText(url)}</a>`;
    last = match.index + url.length;
  }
  out += escText(value.slice(last));
  return out;
}

function replaceExact(source, target, replacement, label) {
  if (!source.includes(target)) {
    throw new Error(`Expected placeholder not found (${label}): ${target}`);
  }
  return source.replace(target, replacement);
}

const lessons = (lessonsData.lessons || [])
  .filter(usable)
  .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
const lessonsBySlug = new Map(lessons.map((item) => [item.slug, item]));

mkdirSync(new URL("resources/lessons/", root), { recursive: true });
for (const [slug, m] of Object.entries(meta)) {
  if (m.title.length < 50 || m.title.length > 60) throw new Error(`${slug} title ${m.title.length}`);
  if (m.description.length < 70 || m.description.length > 160) throw new Error(`${slug} description ${m.description.length}`);
  const item = lessonsBySlug.get(slug);
  if (!item) throw new Error(`${slug} missing from resources/lessons.json`);

  const url = base + slug;
  const bodyParagraphs = item.paragraphs
    .filter((paragraph, index) => !(index === 0 && paragraph === item.title))
    .map((paragraph) => `        <p>${linkifyHtml(paragraph)}</p>`)
    .join("\n");

  let html = template
    .replace("<title>Lesson | Humanaut AI</title>", `<title>${escText(m.title)}</title>`)
    .replace('content="A free lesson from running an AI team at Humanaut."', `content="${escAttr(m.description)}"`)
    .replace('<link rel="canonical" href="https://humanautai.com/resources/lesson">', `<link rel="canonical" href="${url}">`)
    .replace('<meta property="og:url" content="https://humanautai.com/resources/lesson">', `<meta property="og:url" content="${url}">`)
    .replace(/content="Lesson \| Humanaut AI"/g, `content="${escAttr(m.title)}"`)
    .replace(/content="A free lesson from running an AI team at Humanaut\."/g, `content="${escAttr(m.description)}"`);

  html = replaceExact(
    html,
    '<article class="wrap post" id="lesson">',
    `<article class="wrap post" id="lesson" data-rendered-slug="${escAttr(slug)}">`,
    `${slug} #lesson`
  );
  html = replaceExact(
    html,
    '<p class="post-meta" id="lesson-meta"></p>',
    `<p class="post-meta" id="lesson-meta">${escText(labelDate(item.date))}</p>`,
    `${slug} #lesson-meta`
  );
  html = replaceExact(
    html,
    '<h1 class="section-title" id="lesson-title">Lesson</h1>',
    `<h1 class="section-title" id="lesson-title">${escText(item.title)}</h1>`,
    `${slug} #lesson-title`
  );
  html = replaceExact(
    html,
    '<div class="post-body" id="lesson-body"></div>',
    `<div class="post-body" id="lesson-body">\n${bodyParagraphs}\n      </div>`,
    `${slug} #lesson-body`
  );

  writeFileSync(new URL(`resources/lessons/${slug}.html`, root), html);
}

const resourcesIndexUrl = new URL("resources/index.html", root);
const resourcesHtml = readFileSync(resourcesIndexUrl, "utf8");
const lessonListPattern = /(<section\s+class="wrap blog-list lesson-list"\s+id="lesson-list"\s+aria-label="Lessons">)[\s\S]*?(<\/section>)/;
if (!lessonListPattern.test(resourcesHtml)) {
  throw new Error("Could not find #lesson-list section in resources/index.html");
}

const cardsHtml = lessons
  .map((item, index) => {
    const href = `/resources/lesson?slug=${encodeURIComponent(item.slug)}`;
    const summary = item.paragraphs[1] || item.paragraphs[0];
    return [
      `      <a class="post-card reveal is-in" href="${escAttr(href)}" style="--d:${index % 5}">`,
      `        <p class="post-meta">${escText(labelDate(item.date))}</p>`,
      `        <h2>${escText(item.title)}</h2>`,
      `        <p>${escText(summary)}</p>`,
      `      </a>`
    ].join("\n");
  })
  .join("\n");

const updatedResourcesHtml = resourcesHtml.replace(
  lessonListPattern,
  `$1\n${cardsHtml}\n    $2`
);
writeFileSync(resourcesIndexUrl, updatedResourcesHtml);

console.log(`built ${Object.keys(meta).length} lesson pages and updated resources/index.html (${lessons.length} cards)`);
