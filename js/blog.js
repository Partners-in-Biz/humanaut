(function () {
  var list = document.getElementById("blog-list");
  if (!list) return;
  var empty = document.getElementById("blog-empty");
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function labelDate(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length !== 3) return iso || "";
    var month = months[Number(parts[1]) - 1] || "";
    return Number(parts[2]) + " " + month + " " + parts[0];
  }

  function metaText(post) {
    var date = labelDate(post.date);
    return post.readTime ? date + " · " + post.readTime : date;
  }

  function hrefFor(url) {
    if (!url) return "#";
    var raw = String(url).trim();
    if (!raw) return "#";
    if (/^https?:\/\//.test(raw)) return raw;
    var path = raw.replace(/^\/+/, "").replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, "");
    return "/" + path;
  }

  function buildCard(post, index) {
    var card = document.createElement("a");
    card.className = "post-card reveal";
    card.href = hrefFor(post.url);
    card.style.setProperty("--d", String(index % 5));
    var time = document.createElement("p");
    time.className = "post-meta";
    time.textContent = metaText(post);
    var title = document.createElement("h2");
    title.textContent = post.title;
    var summary = document.createElement("p");
    summary.textContent = post.summary || "";
    card.appendChild(time);
    card.appendChild(title);
    card.appendChild(summary);
    card.classList.add("is-in");
    return card;
  }

  function updateCard(card, post, href) {
    if (card.getAttribute("href") !== href) card.setAttribute("href", href);
    var time = card.querySelector(".post-meta");
    if (time) time.textContent = metaText(post);
    var title = card.querySelector("h2");
    if (title) title.textContent = post.title;
    var paragraphs = card.querySelectorAll("p");
    var summary = paragraphs.length > 1 ? paragraphs[paragraphs.length - 1] : null;
    if (summary && !summary.classList.contains("post-meta")) {
      summary.textContent = post.summary || "";
    }
  }

  fetch("/posts/index.json")
    .then(function (response) {
      if (!response.ok) throw new Error("missing");
      return response.json();
    })
    .then(function (data) {
      var posts = (data && data.posts ? data.posts.slice() : []).filter(function (post) {
        return post && post.title && post.url;
      });
      posts.sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      if (!posts.length) {
        if (empty && !list.querySelector("a.post-card")) empty.hidden = false;
        return;
      }
      if (empty) empty.remove();
      var existing = Object.create(null);
      Array.prototype.slice.call(list.querySelectorAll("a.post-card")).forEach(function (node) {
        var key = hrefFor(node.getAttribute("href"));
        if (key !== "#" && !existing[key]) {
          existing[key] = node;
        } else {
          node.remove();
        }
      });
      var seen = Object.create(null);
      var ordered = [];
      posts.forEach(function (post, index) {
        var href = hrefFor(post.url);
        if (seen[href]) return;
        seen[href] = true;
        var card = existing[href];
        if (card) {
          updateCard(card, post, href);
          ordered.push(card);
        } else {
          ordered.push(buildCard(post, index));
        }
      });
      Object.keys(existing).forEach(function (key) {
        if (!seen[key]) existing[key].remove();
      });
      ordered.forEach(function (card, index) {
        var current = list.children[index];
        if (current !== card) {
          list.insertBefore(card, current || null);
        }
      });
    })
    .catch(function () {
      if (empty && !list.querySelector("a.post-card")) empty.hidden = false;
    });
})();
