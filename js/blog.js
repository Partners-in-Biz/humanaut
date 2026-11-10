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

  function hrefFor(url) {
    if (!url) return "#";
    if (/^https?:\/\//.test(url)) return url;
    var path = String(url).replace(/^\//, "");
    if (/\.html$/.test(path)) return "/" + path;
    return "/" + path + ".html";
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
      if (!posts.length) return;
      if (empty) empty.remove();
      posts.forEach(function (post, index) {
        var card = document.createElement("a");
        card.className = "post-card reveal";
        card.href = hrefFor(post.url);
        card.style.setProperty("--d", String(index % 5));
        var time = document.createElement("p");
        time.className = "post-meta";
        time.textContent = labelDate(post.date) + " · " + (post.readTime || "");
        var title = document.createElement("h2");
        title.textContent = post.title;
        var summary = document.createElement("p");
        summary.textContent = post.summary || "";
        card.appendChild(time);
        card.appendChild(title);
        card.appendChild(summary);
        list.appendChild(card);
        card.classList.add("is-in");
      });
    })
    .catch(function () {
      if (empty) empty.hidden = false;
    });
})();
