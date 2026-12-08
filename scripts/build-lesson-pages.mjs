// Builds one static page per lesson in resources/lessons/<slug>.html from resources/lesson-template.html,
// so each lesson has its own title, description, canonical and og tags in the HTML crawlers read.
// vercel.json rewrites /resources/lesson?slug=<slug> to these files. Run: node scripts/build-lesson-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const template = readFileSync(new URL("resources/lesson-template.html", root), "utf8");
export const meta = JSON.parse(readFileSync(new URL("scripts/lesson-meta.json", root), "utf8"));
const base = "https://humanautai.com/resources/lesson?slug=";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

mkdirSync(new URL("resources/lessons/", root), { recursive: true });
for (const [slug, m] of Object.entries(meta)) {
  if (m.title.length < 50 || m.title.length > 60) throw new Error(`${slug} title ${m.title.length}`);
  if (m.description.length < 70 || m.description.length > 160) throw new Error(`${slug} description ${m.description.length}`);
  const url = base + slug;
  let html = template
    .replace("<title>Lesson | Humanaut AI</title>", `<title>${esc(m.title)}</title>`)
    .replace('content="A free lesson from running an AI team at Humanaut."', `content="${esc(m.description)}"`)
    .replace('<link rel="canonical" href="https://humanautai.com/resources/lesson">', `<link rel="canonical" href="${url}">`)
    .replace('<meta property="og:url" content="https://humanautai.com/resources/lesson">', `<meta property="og:url" content="${url}">`)
    .replace(/content="Lesson \| Humanaut AI"/g, `content="${esc(m.title)}"`)
    .replace(/content="A free lesson from running an AI team at Humanaut\."/g, `content="${esc(m.description)}"`);
  writeFileSync(new URL(`resources/lessons/${slug}.html`, root), html);
}
console.log(`built ${Object.keys(meta).length} lesson pages`);
