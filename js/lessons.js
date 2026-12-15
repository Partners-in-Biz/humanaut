(function () {
  var list = document.getElementById("lesson-list");
  var lesson = document.getElementById("lesson");
  var confirmed = document.getElementById("confirmed-note");
  if (confirmed && new URLSearchParams(window.location.search).get("confirmed") === "1") {
    confirmed.hidden = false;
  }
  if (!list && !lesson) return;

  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function labelDate(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length !== 3) return "";
    var month = months[Number(parts[1]) - 1] || "";
    if (!month) return "";
    return Number(parts[2]) + " " + month + " " + parts[0];
  }

  function usable(item) {
    return item && item.title && item.slug && /^[a-z0-9-]+$/.test(item.slug) && Array.isArray(item.paragraphs) && item.paragraphs.length;
  }

  function addText(parent, text) {
    var value = String(text || "");
    var pattern = /https?:\/\/[^\s]+/g;
    var last = 0;
    var match;
    while ((match = pattern.exec(value))) {
      parent.appendChild(document.createTextNode(value.slice(last, match.index)));
      var link = document.createElement("a");
      link.href = match[0];
      link.textContent = match[0];
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      parent.appendChild(link);
      last = match.index + match[0].length;
    }
    parent.appendChild(document.createTextNode(value.slice(last)));
  }

  function hasStaticCards() {
    return !!(list && list.querySelector("a.post-card[href]"));
  }

  function currentSlug() {
    var params = new URLSearchParams(window.location.search);
    var fromQuery = params.get("slug");
    if (fromQuery !== null) return fromQuery;
    return lesson && lesson.dataset ? lesson.dataset.renderedSlug || "" : "";
  }

  function isStaticLessonRendered(slug) {
    return !!(lesson && slug && lesson.dataset && lesson.dataset.renderedSlug === slug);
  }

  var listAlreadyRendered = hasStaticCards();
  var initialSlug = lesson ? currentSlug() : "";
  var lessonAlreadyRendered = lesson ? isStaticLessonRendered(initialSlug) : false;

  if (listAlreadyRendered) {
    var existingEmpty = document.getElementById("lessons-empty");
    if (existingEmpty) existingEmpty.remove();
  }
  if (lessonAlreadyRendered) {
    var existingMissing = document.getElementById("lesson-missing");
    if (existingMissing) existingMissing.hidden = true;
  }
  if ((!list || listAlreadyRendered) && (!lesson || lessonAlreadyRendered)) {
    return;
  }

  fetch("/resources/lessons.json")
    .then(function (response) {
      if (!response.ok) throw new Error("missing");
      return response.json();
    })
    .then(function (data) {
      var lessons = (data && data.lessons ? data.lessons.slice() : []).filter(usable);
      lessons.sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      if (list) renderList(lessons);
      if (lesson) renderLesson(lessons);
    })
    .catch(function () {
      var empty = document.getElementById("lessons-empty");
      if (empty && !hasStaticCards()) empty.hidden = false;
      var missing = document.getElementById("lesson-missing");
      if (missing && !isStaticLessonRendered(currentSlug())) missing.hidden = false;
    });

  function renderList(lessons) {
    var empty = document.getElementById("lessons-empty");
    if (hasStaticCards()) {
      if (empty) empty.remove();
      return;
    }
    if (!lessons.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.remove();
    var cards = [];
    lessons.forEach(function (item, index) {
      var card = document.createElement("a");
      card.className = "post-card reveal";
      card.href = "/resources/lesson?slug=" + encodeURIComponent(item.slug);
      card.style.setProperty("--d", String(index % 5));
      var time = document.createElement("p");
      time.className = "post-meta";
      time.textContent = labelDate(item.date);
      var title = document.createElement("h2");
      title.textContent = item.title;
      var summary = document.createElement("p");
      summary.textContent = item.paragraphs[1] || item.paragraphs[0];
      card.appendChild(time);
      card.appendChild(title);
      card.appendChild(summary);
      list.appendChild(card);
      cards.push(card);
    });
    revealCards(cards);
  }

  function revealCards(cards) {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver !== "function") {
      cards.forEach(function (card) { card.classList.add("is-in"); });
      return;
    }
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        seen.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.15 });
    cards.forEach(function (card) {
      if (onScreen(card)) card.classList.add("is-in");
      else seen.observe(card);
    });
  }

  function onScreen(card) {
    var box = card.getBoundingClientRect();
    var view = window.innerHeight || document.documentElement.clientHeight || 0;
    return box.width > 0 && box.bottom > 0 && box.top < view;
  }

  function renderLesson(lessons) {
    var slug = currentSlug();
    var missing = document.getElementById("lesson-missing");
    if (isStaticLessonRendered(slug)) {
      if (missing) missing.hidden = true;
      return;
    }
    var match = lessons.filter(function (item) { return item.slug === slug; })[0];
    var title = document.getElementById("lesson-title");
    var meta = document.getElementById("lesson-meta");
    var body = document.getElementById("lesson-body");
    if (!match) {
      if (title) title.textContent = "This lesson is not on the list";
      if (missing) missing.hidden = false;
      return;
    }
    if (missing) missing.hidden = true;
    if (title) title.textContent = match.title;
    if (document.title === "Lesson | Humanaut AI") document.title = match.title + " | Humanaut AI";
    if (meta) meta.textContent = labelDate(match.date);
    if (!body) return;
    body.textContent = "";
    match.paragraphs.forEach(function (paragraph, index) {
      if (index === 0 && paragraph === match.title) return;
      var p = document.createElement("p");
      addText(p, paragraph);
      body.appendChild(p);
    });
  }
})();
