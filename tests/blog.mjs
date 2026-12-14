import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";

const postsData = JSON.parse(readFileSync(new URL("../posts/index.json", import.meta.url), "utf8"));
const blogHtml = readFileSync(new URL("../blog/index.html", import.meta.url), "utf8");
const blogJs = readFileSync(new URL("../js/blog.js", import.meta.url), "utf8");

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${months[Number(m) - 1]} ${y}`;
}

const expectedPosts = postsData.posts
  .filter((p) => p && p.title && p.url)
  .slice()
  .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

assert.equal(expectedPosts.length, 4, "expected 4 published posts in posts/index.json");

// 1. Static HTML verification (non-JS)
const listMatch = blogHtml.match(/<section[^>]*id="blog-list"[^>]*>([\s\S]*?)<\/section>/);
assert.ok(listMatch, "blog/index.html must contain #blog-list section");
const listHtml = listMatch[1];

assert.equal(listHtml.includes('id="blog-empty"'), false, "#blog-empty should not be rendered when static posts exist");

const cardRegex = /<a\s+class="post-card"\s+href="([^"]+)">([\s\S]*?)<\/a>/g;
const staticCards = [...listHtml.matchAll(cardRegex)].map((match) => ({
  href: match[1],
  inner: match[2]
}));

assert.equal(staticCards.length, expectedPosts.length, "blog/index.html must pre-render all published posts");

for (let i = 0; i < expectedPosts.length; i += 1) {
  const post = expectedPosts[i];
  const card = staticCards[i];
  const cleanUrl = "/" + String(post.url).replace(/^\/+/, "").replace(/\.html$/, "");

  assert.equal(card.href, cleanUrl, `card ${i} href must be clean URL ${cleanUrl}`);
  assert.equal(card.href.endsWith(".html"), false, `card ${i} href must not end with .html`);

  const htmlFile = new URL(`..${cleanUrl}.html`, import.meta.url);
  assert.equal(existsSync(htmlFile), true, `target page ${cleanUrl}.html must exist`);

  const expectedMeta = `${formatDate(post.date)} · ${post.readTime}`;
  assert.ok(card.inner.includes(`<p class="post-meta">${expectedMeta}</p>`), `card ${i} missing meta ${expectedMeta}`);
  assert.ok(card.inner.includes(`<h2>${post.title}</h2>`), `card ${i} missing title ${post.title}`);
  assert.ok(card.inner.includes(`<p>${post.summary}</p>`), `card ${i} missing summary`);
}

// 2. Minimal DOM harness to run shipped js/blog.js
class FakeClassList {
  constructor(el) {
    this.el = el;
  }
  _set() {
    return new Set((this.el.className || "").split(/\s+/).filter(Boolean));
  }
  add(name) {
    const s = this._set();
    s.add(name);
    this.el.className = [...s].join(" ");
  }
  contains(name) {
    return this._set().has(name);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.attributes = Object.create(null);
    this.children = [];
    this.parentNode = null;
    this.textContent = "";
    this.hidden = false;
    this.style = {
      props: Object.create(null),
      setProperty(k, v) {
        this.props[k] = v;
      }
    };
    this.classList = new FakeClassList(this);
  }
  get className() {
    return this.attributes.class || "";
  }
  set className(val) {
    this.attributes.class = String(val);
  }
  get href() {
    return this.attributes.href || "";
  }
  set href(val) {
    this.attributes.href = String(val);
  }
  get id() {
    return this.attributes.id || "";
  }
  set id(val) {
    this.attributes.id = String(val);
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }
  setAttribute(name, val) {
    this.attributes[name] = String(val);
  }
  appendChild(child) {
    if (child.parentNode) child.remove();
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore(child, ref) {
    if (child.parentNode) child.remove();
    child.parentNode = this;
    if (!ref) {
      this.children.push(child);
      return child;
    }
    const idx = this.children.indexOf(ref);
    if (idx === -1) {
      this.children.push(child);
    } else {
      this.children.splice(idx, 0, child);
    }
    return child;
  }
  remove() {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }
  _matches(selector) {
    if (selector === "a.post-card") return this.tagName === "A" && this.classList.contains("post-card");
    if (selector === ".post-meta") return this.classList.contains("post-meta");
    if (selector === "h2") return this.tagName === "H2";
    if (selector === "p") return this.tagName === "P";
    throw new Error(`Unsupported selector: ${selector}`);
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child._matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function makeStaticCard(href, meta, titleText, summaryText) {
  const a = new FakeElement("a");
  a.className = "post-card";
  a.setAttribute("href", href);
  const pMeta = new FakeElement("p");
  pMeta.className = "post-meta";
  pMeta.textContent = meta;
  const h2 = new FakeElement("h2");
  h2.textContent = titleText;
  const pSum = new FakeElement("p");
  pSum.textContent = summaryText;
  a.appendChild(pMeta);
  a.appendChild(h2);
  a.appendChild(pSum);
  return a;
}

async function runBlogScript({ initialCards = [], includeEmpty = false, fetchImpl }) {
  const list = new FakeElement("section");
  list.id = "blog-list";
  let empty = null;
  if (includeEmpty) {
    empty = new FakeElement("article");
    empty.className = "post-card";
    empty.id = "blog-empty";
    empty.hidden = true;
    list.appendChild(empty);
  }
  for (const card of initialCards) list.appendChild(card);

  const document = {
    getElementById(id) {
      if (id === "blog-list") return list;
      if (id === "blog-empty") return empty;
      return null;
    },
    createElement(tag) {
      return new FakeElement(tag);
    }
  };

  vm.runInNewContext(blogJs, { document, fetch: fetchImpl });
  await new Promise((resolve) => setTimeout(resolve, 10));
  return { list, empty };
}

// Case A: Pre-rendered static cards reconcile with posts/index.json without duplication
{
  const seeded = expectedPosts.map((p) =>
    makeStaticCard(p.url, `${formatDate(p.date)} · ${p.readTime}`, p.title, p.summary)
  );
  const { list } = await runBlogScript({
    initialCards: seeded,
    includeEmpty: false,
    fetchImpl: async (url) => {
      assert.equal(url, "/posts/index.json");
      return { ok: true, json: async () => postsData };
    }
  });
  const cards = list.querySelectorAll("a.post-card");
  assert.equal(cards.length, 4, "must render exactly 4 cards without duplication");
  for (let i = 0; i < 4; i += 1) {
    assert.equal(cards[i], seeded[i], `static card ${i} should be reused in place`);
    assert.equal(cards[i].getAttribute("href"), expectedPosts[i].url);
    assert.equal(cards[i].getAttribute("href").endsWith(".html"), false);
  }
}

// Case B: Strips .html, preserves external URLs, inserts new posts newest-first, removes stale cards
{
  const existingLegacy = makeStaticCard(
    "/blog/what-our-ai-team-does-alone.html",
    "old meta",
    "old title",
    "old summary"
  );
  const stale = makeStaticCard("/blog/removed-post", "1 Jan 2025", "Stale", "Gone");
  const { list } = await runBlogScript({
    initialCards: [existingLegacy, stale],
    includeEmpty: false,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        posts: [
          {
            title: "What our AI team does alone, and what waits for a yes",
            date: "2026-12-01",
            summary: "Updated summary",
            readTime: "5 min read",
            url: "/blog/what-our-ai-team-does-alone.html"
          },
          {
            title: "Brand new post",
            date: "2026-12-10",
            summary: "Fresh note",
            readTime: "3 min read",
            url: "blog/brand-new-post"
          },
          {
            title: "External note",
            date: "2026-11-01",
            summary: "Hosted outside",
            readTime: "4 min read",
            url: "https://example.com/note.html"
          }
        ]
      })
    })
  });
  const cards = list.querySelectorAll("a.post-card");
  assert.equal(cards.length, 3, "stale card removed and new posts added without duplicates");
  assert.deepEqual(
    cards.map((c) => c.getAttribute("href")),
    ["/blog/brand-new-post", "/blog/what-our-ai-team-does-alone", "https://example.com/note.html"]
  );
  assert.equal(cards[1], existingLegacy, "existing card normalized from .html to clean URL in place");
  assert.equal(cards[1].querySelector("h2").textContent, "What our AI team does alone, and what waits for a yes");
}

// Case C: Fetch failure preserves pre-rendered static cards and does not show #blog-empty
{
  const seeded = expectedPosts.map((p) =>
    makeStaticCard(p.url, `${formatDate(p.date)} · ${p.readTime}`, p.title, p.summary)
  );
  const { list, empty } = await runBlogScript({
    initialCards: seeded,
    includeEmpty: true,
    fetchImpl: async () => {
      throw new Error("offline");
    }
  });
  assert.equal(list.querySelectorAll("a.post-card").length, 4);
  assert.equal(empty.hidden, true, "#blog-empty must stay hidden when static cards exist");
}

// Case D: Empty list + fetch failure reveals #blog-empty
{
  const { list, empty } = await runBlogScript({
    initialCards: [],
    includeEmpty: true,
    fetchImpl: async () => ({ ok: false })
  });
  assert.equal(list.querySelectorAll("a.post-card").length, 0);
  assert.equal(empty.hidden, false, "#blog-empty should become visible when no cards exist and fetch fails");
}

// Case E: Empty list + populated posts removes #blog-empty and renders clean URLs
{
  const { list, empty } = await runBlogScript({
    initialCards: [],
    includeEmpty: true,
    fetchImpl: async () => ({ ok: true, json: async () => postsData })
  });
  assert.equal(empty.parentNode, null, "#blog-empty should be removed when posts load");
  const cards = list.querySelectorAll("a.post-card");
  assert.equal(cards.length, 4);
  for (const card of cards) {
    assert.equal(card.getAttribute("href").endsWith(".html"), false);
  }
}

console.log("blog ok");
