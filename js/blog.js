function formatPostDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!match) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[Number(match[2]) - 1];
  if (!month) return "";
  return Number(match[3]) + " " + month + " " + match[1];
}

function postUrl(url) {
  if (typeof url !== "string") return "";
  if (!url.startsWith("/") || url.startsWith("//") || url.includes("/_")) return "";
  return url;
}

function publishedPosts(posts) {
  return (Array.isArray(posts) ? posts : [])
    .filter((post) => {
      return post
        && typeof post.title === "string"
        && post.title.trim()
        && typeof post.summary === "string"
        && post.summary.trim()
        && postUrl(post.url)
        && /^\d{4}-\d{2}-\d{2}$/.test(post.date || "");
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderPosts(posts) {
  const list = document.getElementById("blog-list");
  const empty = document.getElementById("blog-empty");
  if (!list) return;

  const items = publishedPosts(posts);
  if (!items.length) return;

  if (empty) empty.remove();

  items.forEach((post) => {
    const link = document.createElement("a");
    link.className = "card post-card";
    link.href = postUrl(post.url);

    const kicker = document.createElement("p");
    kicker.className = "kicker";
    const time = document.createElement("time");
    time.dateTime = post.date;
    time.textContent = formatPostDate(post.date);
    kicker.append(time);
    if (post.readTime) {
      kicker.append(document.createTextNode(" · " + String(post.readTime).trim()));
    }

    const title = document.createElement("h2");
    title.textContent = post.title.trim();

    const summary = document.createElement("p");
    summary.textContent = post.summary.trim();

    const more = document.createElement("span");
    more.className = "post-card-more";
    more.textContent = "Read";

    link.append(kicker, title, summary, more);
    list.append(link);
  });
}

async function initBlogIndex() {
  const list = document.getElementById("blog-list");
  if (!list) return;

  try {
    const response = await fetch("/posts/index.json", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const data = await response.json();
    renderPosts(data && data.posts);
  } catch (err) {
    /* Leave the empty state in place. */
  }
}

function initCopyButtons() {
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-copy-target");
      const node = id ? document.getElementById(id) : null;
      if (!node) return;
      const raw = typeof node.innerText === "string" ? node.innerText : node.textContent;
      const text = raw.replace(/\n$/, "");
      const label = btn.textContent;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied";
      } catch (err) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(range);
        }
        btn.textContent = "Selected";
      }
      window.setTimeout(() => {
        btn.textContent = label;
      }, 1600);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initBlogIndex();
  initCopyButtons();
});
