const CALENDLY = "https://calendly.com/stean-humanautai/30min";

const LEAKS = {
  idle: {
    kicker: "SYS · AWAITING LEAK NAME · STANDBY",
    log: "The operator is standing by. Name the leak and this page stops being generic.",
    meta: "TEL · IDLE · Q:0 · PATCH:NONE",
    inbound: "Queue idle",
    pipeline: "Deals · warmed",
    signal: "Awaiting leak",
    kin: "KIN · IDLE",
    ops: "Dashboard on",
  },
  calls: {
    kicker: "SYS · LEAK NAMED · INBOUND",
    log: "After-hours rings die in the dark. Patch: always-on voice so the front desk never goes quiet.",
    meta: "TEL · LIVE · Q:INBOUND · PATCH:VOICE",
    inbound: "Rings after hours",
    pipeline: "Bookings missed",
    signal: "Missed calls",
    kin: "KIN · VOICE",
    ops: "Night desk dark",
  },
  forms: {
    kicker: "SYS · LEAK NAMED · PUBLIC",
    log: "The site is a brochure. Enquiries rot. Patch: capture every form and wire it into the OS.",
    meta: "TEL · LIVE · Q:PUBLIC · PATCH:SITE",
    inbound: "Forms unread",
    pipeline: "Enquiries rotting",
    signal: "Dead forms",
    kin: "KIN · PUBLIC",
    ops: "Brochure mode",
  },
  social: {
    kicker: "SYS · LEAK NAMED · SOCIAL",
    log: "The feed only moves when you do. Patch: draft, approve, publish without a daily babysitter.",
    meta: "TEL · LIVE · Q:SOCIAL · PATCH:CONTENT",
    inbound: "Feed idle",
    pipeline: "Attention cold",
    signal: "Silent social",
    kin: "KIN · SOCIAL",
    ops: "Manual posts",
  },
  ops: {
    kicker: "SYS · LEAK NAMED · DELIVERY",
    log: "Delivery lives in memory and extra tabs. Patch: one source of truth for onboarding, tasks and reporting.",
    meta: "TEL · LIVE · Q:DELIVERY · PATCH:OPS",
    inbound: "Handoffs lost",
    pipeline: "Work in tabs",
    signal: "Messy ops",
    kin: "KIN · DELIVERY",
    ops: "Memory OS",
  },
};

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function applyLeak(name) {
  const leak = LEAKS[name] || LEAKS.idle;
  setText("leak-kicker", leak.kicker);
  setText("leak-log", leak.log);
  setText("leak-meta", leak.meta);
  setText("hud-inbound", leak.inbound);
  setText("hud-pipeline", leak.pipeline);
  setText("hud-signal", leak.signal);
  setText("hud-kin", leak.kin);
  setText("hud-ops-status", leak.ops);

  document.querySelectorAll("[data-leak]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-leak") === name);
  });
}

function initNameTheLeak() {
  const buttons = document.querySelectorAll("[data-leak]");
  if (!buttons.length) return;

  applyLeak("idle");

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-leak");
      const already = btn.classList.contains("is-active");
      applyLeak(already ? "idle" : next);
    });
  });
}

function initNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".nav");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

function initCtas() {
  document.querySelectorAll("[data-cta='discovery']").forEach((el) => {
    if (el.tagName === "A") el.setAttribute("href", CALENDLY);
  });
}

function oneLine(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

function initEnquiry() {
  const form = document.querySelector(".enquiry-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = oneLine(form.elements.name && form.elements.name.value);
    const email = oneLine(form.elements.email && form.elements.email.value);
    const business = oneLine(form.elements.business && form.elements.business.value);
    const message = String((form.elements.message && form.elements.message.value) || "").trim();
    const body = [
      "Name: " + name,
      "Email: " + email,
      "Business: " + business,
      "",
      message,
    ].join("\n");
    const href =
      "mailto:stean@humanautai.com?subject=" +
      encodeURIComponent("Enquiry from " + name) +
      "&body=" +
      encodeURIComponent(body);
    const status = document.getElementById("enquiry-status");
    if (status) {
      status.hidden = false;
      status.textContent =
        "Your email app should open with this enquiry addressed to stean@humanautai.com. Send that email to reach Stean. He replies by email.";
    }
    window.location.href = href;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initCtas();
  initNav();
  initNameTheLeak();
  initEnquiry();
});
