(function () {
  document.documentElement.classList.add("js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var toggle = document.querySelector(".nav-toggle");
  var pill = document.getElementById("nav");
  if (toggle && pill) {
    toggle.addEventListener("click", function () {
      var open = pill.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = open ? "Close" : "Menu";
    });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  var pageBar = document.getElementById("page-progress");
  var pin = document.querySelector(".pin");
  var stage = document.querySelector("[data-pin-stage]");
  var steps = document.querySelectorAll("[data-pin-step]");
    var pinNow = document.getElementById("pin-now");
    var pinBar = document.getElementById("pin-bar");
    var pinRail = document.getElementById("pin-rail");
    var pinStep = -1;

  function paintScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? window.scrollY / max : 0;
    if (pageBar) pageBar.style.transform = "scaleX(" + p + ")";
    if (!pin || !stage || window.matchMedia("(max-width: 900px)").matches) return;
    var total = pin.offsetHeight - window.innerHeight;
    var start = pin.getBoundingClientRect().top + window.scrollY;
    var local = Math.min(Math.max(window.scrollY - start, 0), Math.max(total, 1));
    var t = total > 0 ? local / total : 0;
    var step = t < 0.333 ? 0 : t < 0.666 ? 1 : 2;
    stage.setAttribute("data-step", String(step));
    if (pinNow) pinNow.textContent = "0" + (step + 1);
    if (pinBar) pinBar.style.transform = "scaleX(" + (0.08 + t * 0.92) + ")";
    if (pinRail) pinRail.style.transform = "scaleY(" + (0.08 + t * 0.92) + ")";
    if (pinNow && step !== pinStep) {
      pinStep = step;
      if (!reduce && pinNow.animate) {
        pinNow.animate(
          [{ transform: "translateY(8px)", opacity: 0.4 }, { transform: "none", opacity: 1 }],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    }
    steps.forEach(function (node, index) {
      var on = index === step;
      node.classList.toggle("is-on", on);
      node.setAttribute("aria-hidden", on ? "false" : "true");
    });
  }

  var frame = 0;
  function requestPaint() {
    if (frame) return;
    frame = requestAnimationFrame(function () {
      frame = 0;
      paintScroll();
    });
  }
  paintScroll();
  window.addEventListener("scroll", requestPaint, { passive: true });
  window.addEventListener("resize", requestPaint);

  if (!reduce && window.Lenis && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    var lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    var depth = { trigger: ".hero", start: "top top", end: "bottom top", scrub: true };
    var heroGlow = document.querySelector(".hero .hero-glow");
    var heroFigure = document.querySelector(".hero .hero-figure");
    var heroTitle = document.querySelector(".hero .display");
    var heroLede = document.querySelector(".hero .lede");
    if (heroGlow) gsap.to(heroGlow, { y: 110, ease: "none", scrollTrigger: depth });
    if (heroFigure) gsap.to(heroFigure, { y: 56, ease: "none", scrollTrigger: depth });
    if (heroTitle) gsap.to(heroTitle, { y: 22, ease: "none", scrollTrigger: depth });
    if (heroLede) gsap.to(heroLede, { y: 10, ease: "none", scrollTrigger: depth });
    var aboutGlow = document.querySelector(".about-glow");
    var aboutFigure = document.querySelector(".about-figure");
    var aboutDepth = { trigger: ".about-pin", start: "top top", end: "bottom bottom", scrub: true };
    if (aboutGlow) gsap.to(aboutGlow, { y: 80, ease: "none", scrollTrigger: aboutDepth });
    if (aboutFigure) gsap.to(aboutFigure, { y: 40, ease: "none", scrollTrigger: aboutDepth });
  }

  document.querySelectorAll(".display, .section-title, .close h2, .note h2").forEach(function (el) {
    if (el.querySelector(".line")) return;
    var parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map(function (part, index) {
      return '<span class="line" style="--i:' + index + '"><span>' + part.trim() + "</span></span>";
    }).join("");
    el.classList.add("is-masked");
  });

  document.querySelectorAll(".section-intro, .sys, .letter, .pipeline, .is-masked, .principle, .how-steps li, .about-line, .facts p, .fields label").forEach(function (el, index) {
    el.classList.add("reveal");
    el.style.setProperty("--d", String(index % 5));
  });
  var reveals = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        seen.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.15 });
    reveals.forEach(function (el) { seen.observe(el); });
  }

  if (!reduce) {
    document.querySelectorAll(".ticker").forEach(function (root) {
      var track = root.querySelector(".ticker-track");
      var set = track && track.querySelector(".ticker-set");
      if (!set) return;
      var view = root.clientWidth;
      var guard = 0;
      while (set.getBoundingClientRect().width < view + 8 && guard < 6) {
        Array.prototype.slice.call(set.children).forEach(function (node) {
          set.appendChild(node.cloneNode(true));
        });
        guard += 1;
      }
      var distance = set.getBoundingClientRect().width;
      if (distance < 1) return;
      track.appendChild(set.cloneNode(true));
      track.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(" + (-distance) + "px)" }],
        { duration: Math.max(18000, distance * 18), iterations: Infinity, easing: "linear" }
      );
    });
  }

  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!reduce && fine) {
    document.querySelectorAll(".sys, .principle").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var box = card.getBoundingClientRect();
        var px = (event.clientX - box.left) / box.width;
        var py = (event.clientY - box.top) / box.height;
        card.style.setProperty("--sx", (px * 100) + "%");
        card.style.setProperty("--sy", (py * 100) + "%");
        card.style.setProperty("--rx", ((0.5 - py) * 5).toFixed(2) + "deg");
        card.style.setProperty("--ry", ((px - 0.5) * 7).toFixed(2) + "deg");
      });
      card.addEventListener("pointerleave", function () {
        card.style.removeProperty("--rx");
        card.style.removeProperty("--ry");
        card.style.removeProperty("--sx");
        card.style.removeProperty("--sy");
      });
    });
    document.querySelectorAll("a.btn").forEach(function (btn) {
      var x = 0;
      var y = 0;
      var pressed = false;
      function paint() {
        var scale = pressed ? 0.97 : 1;
        btn.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + scale + ")";
      }
      btn.addEventListener("pointermove", function (event) {
        var box = btn.getBoundingClientRect();
        var dx = event.clientX - (box.left + box.width / 2);
        var dy = event.clientY - (box.top + box.height / 2);
        x = Math.max(-8, Math.min(8, dx * 0.18));
        y = Math.max(-6, Math.min(6, dy * 0.18));
        paint();
      });
      btn.addEventListener("pointerdown", function () { pressed = true; paint(); });
      btn.addEventListener("pointerup", function () { pressed = false; paint(); });
      btn.addEventListener("pointerleave", function () { x = 0; y = 0; pressed = false; paint(); });
    });
  }

  document.querySelectorAll("[data-count]").forEach(function (el) {
    var end = Number(el.getAttribute("data-count"));
    if (!end) return;
    function run() {
      if (reduce) {
        el.textContent = String(end);
        return;
      }
      var start = performance.now();
      function frame(now) {
        var t = Math.min(1, (now - start) / 700);
        var eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(end * eased));
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    if (!("IntersectionObserver" in window)) {
      run();
      return;
    }
    var watch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        run();
        watch.unobserve(el);
      });
    }, { threshold: 0.6 });
    watch.observe(el);
  });

  var leaks = document.querySelectorAll(".leak[data-leak]");
  var answer = document.getElementById("leak-answer");
  var patches = document.querySelectorAll("[data-patch]");
  var anims = new Map();
  var typeTimer = 0;
  var lines = {
    calls: "Calls are going unanswered. Every missed ring is a deal that never entered the system. Start with AI voice agents, then RevOps so the booking actually closes.",
    forms: "The website is a brochure. Enquiries sit in a form inbox. Start with a website wired to WhatsApp or your CRM, then lead generation so the page fills the pipeline.",
    social: "The feed goes quiet when you get busy. Start with social automations: draft, approve, publish, with the results written back.",
    ops: "Delivery lives in tabs and memory. Start with project operations and RevOps so onboarding, tasks and follow-ups run without someone chasing them."
  };
  var order = {
    calls: ["voice", "revops", "lead", "ops", "web", "social"],
    forms: ["web", "lead", "voice", "revops", "ops", "social"],
    social: ["social", "lead", "web", "ops", "revops", "voice"],
    ops: ["ops", "revops", "voice", "web", "lead", "social"]
  };

  function flipReorder(grid, ids) {
    var nodes = ids.map(function (id) {
      return grid.querySelector('[data-patch="' + id + '"]');
    }).filter(Boolean);
    var first = new Map();
    nodes.forEach(function (node) {
      first.set(node, node.getBoundingClientRect());
      var prev = anims.get(node);
      if (prev) prev.cancel();
    });
    nodes.forEach(function (node) { grid.appendChild(node); });
    if (reduce) return;
    nodes.forEach(function (node) {
      var start = first.get(node);
      var end = node.getBoundingClientRect();
      var dx = start.left - end.left;
      var dy = start.top - end.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      var anim = node.animate([
        { transform: "translate(" + dx + "px, " + dy + "px)" },
        { transform: "translate(0, 0)" }
      ], { duration: 280, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "both" });
      anims.set(node, anim);
      anim.onfinish = function () { anim.cancel(); anims.delete(node); };
    });
  }

  function say(text) {
    if (!answer) return;
    window.clearInterval(typeTimer);
    answer.textContent = text;
    if (reduce || !answer.animate) return;
    answer.getAnimations().forEach(function (anim) { anim.cancel(); });
    answer.animate(
      [{ opacity: 0.15 }, { opacity: 1 }],
      { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }

  function applyLeak(key, persist) {
    if (!lines[key]) return;
    leaks.forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-leak") === key ? "true" : "false");
    });
    say(lines[key]);
    if (patches.length && order[key]) {
      var grid = patches[0].parentElement;
      flipReorder(grid, order[key]);
      patches.forEach(function (node) { node.classList.remove("is-lead"); });
      var lead = grid.querySelector('[data-patch="' + order[key][0] + '"]');
      if (lead) lead.classList.add("is-lead");
    }
    if (persist !== false) {
      try { sessionStorage.setItem("humanaut-leak", key); } catch (err) { /* private mode */ }
    }
  }

  leaks.forEach(function (button) {
    button.addEventListener("click", function () {
      applyLeak(button.getAttribute("data-leak"), true);
    });
  });

  var saved = null;
  try { saved = sessionStorage.getItem("humanaut-leak"); } catch (err) { /* private mode */ }
  if (saved && lines[saved]) applyLeak(saved, false);

  var form = document.getElementById("note");
  if (form) {
    var error = document.getElementById("note-error");
    var fallback = document.getElementById("note-fallback");
    var success = document.getElementById("note-success");
    var submit = form.querySelector("[type='submit']");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var payload = {
        name: String(data.get("name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        business: String(data.get("business") || "").trim(),
        message: String(data.get("message") || "").trim(),
        company_website: String(data.get("company_website") || "").trim()
      };
      if (error) error.hidden = true;
      if (fallback) fallback.hidden = true;
      if (success) success.hidden = true;
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email);
      if (!payload.name || !emailOk || payload.message.length < 2) {
        if (error) {
          error.hidden = false;
          error.textContent = "Add your name, a real email, and a short message.";
        }
        var firstEmpty = form.querySelector(":invalid") || form.querySelector("[name='name']");
        if (firstEmpty) firstEmpty.focus();
        return;
      }
      if (submit) {
        submit.disabled = true;
        submit.textContent = "Sending…";
      }
      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.json().then(function (body) {
          return { status: response.status, body: body || {} };
        }).catch(function () {
          return { status: response.status, body: {} };
        });
      }).then(function (result) {
        if (result.body && result.body.ok) {
          form.reset();
          if (success) success.hidden = false;
          return;
        }
        if (result.body && result.body.code === "not_configured") {
          if (fallback) fallback.hidden = false;
          return;
        }
        if (error) {
          error.hidden = false;
          error.textContent = (result.body && result.body.message) || "The note could not be sent. Try the contact form again in a little while.";
        }
      }).catch(function () {
        if (error) {
          error.hidden = false;
          error.textContent = "The note could not be sent. Try the contact form again in a little while.";
        }
      }).then(function () {
        if (submit) {
          submit.disabled = false;
          submit.textContent = "Send a note";
        }
      });
    });
  }

  var signup = document.getElementById("subscribe");
  if (signup) {
    var signupError = document.getElementById("subscribe-error");
    var signupFallback = document.getElementById("subscribe-fallback");
    var signupSuccess = document.getElementById("subscribe-success");
    var signupButton = signup.querySelector("[type='submit']");
    var signupLabel = signupButton ? signupButton.textContent : "Email me the lessons";
    signup.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = new FormData(signup);
      var payload = {
        first_name: String(data.get("first_name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        company_website: String(data.get("company_website") || "").trim(),
        source: "resources"
      };
      if (signupError) signupError.hidden = true;
      if (signupFallback) signupFallback.hidden = true;
      if (signupSuccess) signupSuccess.hidden = true;
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email);
      if (!emailOk) {
        if (signupError) {
          signupError.hidden = false;
          signupError.textContent = "Add a real email address.";
        }
        var emailField = signup.querySelector("[name='email']");
        if (emailField) emailField.focus();
        return;
      }
      if (signupButton) {
        signupButton.disabled = true;
        signupButton.textContent = "Sending…";
      }
      fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.json().then(function (body) {
          return { status: response.status, body: body || {} };
        }).catch(function () {
          return { status: response.status, body: {} };
        });
      }).then(function (result) {
        if (result.body && result.body.ok) {
          signup.reset();
          if (signupSuccess) {
            signupSuccess.textContent = result.body.mode === "doi"
              ? "Check your inbox to confirm your email."
              : "You are on the list. We will email the checklist and new lessons.";
            signupSuccess.hidden = false;
          }
          return;
        }
        if (result.body && result.body.code === "not_configured") {
          if (signupFallback) signupFallback.hidden = false;
          return;
        }
        if (signupError) {
          signupError.hidden = false;
          signupError.textContent = (result.body && result.body.message) || "The signup could not be saved. Use the contact form and we will add you by hand.";
        }
      }).catch(function () {
        if (signupError) {
          signupError.hidden = false;
          signupError.textContent = "The signup could not be saved. Use the contact form and we will add you by hand.";
        }
      }).then(function () {
        if (signupButton) {
          signupButton.disabled = false;
          signupButton.textContent = signupLabel;
        }
      });
    });
  }
})();
