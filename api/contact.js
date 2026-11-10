const WINDOW_MS = 15 * 60 * 1000;
const MAX_HITS = 5;
const hits = new Map();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function validateEnquiry(input) {
  const body = input && typeof input === "object" ? input : {};
  const honeypot = String(body.company_website || "").trim();
  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const business = clean(body.business, 160);
  const message = String(body.message || "").trim().slice(0, 5000);
  const errors = [];
  if (!name) errors.push("Add your name.");
  if (!email || !EMAIL.test(email)) errors.push("Add a real email address.");
  if (message.length < 2) errors.push("Add a short message.");
  return {
    honeypot: honeypot.length > 0,
    name,
    email,
    business,
    message,
    errors
  };
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown";
  return String(raw).split(",")[0].trim() || "unknown";
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) {
      return {};
    }
  }
  return {};
}

function allowMemory(ip, stamp) {
  const recent = (hits.get(ip) || []).filter(function (time) { return stamp - time < WINDOW_MS; });
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(stamp);
  hits.set(ip, recent);
  return true;
}

async function allowRemote(ip, stamp) {
  const { getCache } = require("@vercel/functions");
  const crypto = require("crypto");
  const cache = getCache({ namespace: "contact" });
  const id = crypto.createHash("sha256").update(String(ip)).digest("hex").slice(0, 32);
  const current = await cache.get(id);
  const recent = Array.isArray(current) ? current.filter(function (time) { return stamp - time < WINDOW_MS; }) : [];
  if (recent.length >= MAX_HITS) {
    await cache.set(id, recent, { ttl: 900 });
    return false;
  }
  recent.push(stamp);
  await cache.set(id, recent, { ttl: 900 });
  return true;
}

async function allowRequest(ip, now) {
  const stamp = now || Date.now();
  if (process.env.RUNTIME_CACHE_ENDPOINT && process.env.RUNTIME_CACHE_HEADERS) {
    try {
      return await allowRemote(ip, stamp);
    } catch (err) {
      return allowMemory(ip, stamp);
    }
  }
  return allowMemory(ip, stamp);
}

function configured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_TO && process.env.CONTACT_FROM);
}

async function sendEnquiry(fields) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM,
      to: [process.env.CONTACT_TO],
      reply_to: fields.email,
      subject: "Note for Humanaut from " + fields.name,
      text: [
        "Name: " + fields.name,
        "Email: " + fields.email,
        "Business: " + (fields.business || "(not given)"),
        "",
        fields.message
      ].join("\n")
    })
  });
  if (!response.ok) {
    const err = new Error("Resend rejected the email");
    err.status = response.status;
    throw err;
  }
}

async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, code: "method", message: "Send the note with the form." });
    return;
  }

  const ip = clientIp(req);
  if (!(await allowRequest(ip))) {
    res.status(429).json({
      ok: false,
      code: "rate_limit",
      message: "Too many notes from this connection. Wait a little, or email stean@humanautai.com."
    });
    return;
  }

  const parsed = validateEnquiry(readBody(req));
  if (parsed.honeypot) {
    res.status(200).json({ ok: true });
    return;
  }
  if (parsed.errors.length) {
    res.status(400).json({ ok: false, code: "invalid", message: parsed.errors[0] });
    return;
  }
  if (!configured()) {
    res.status(503).json({
      ok: false,
      code: "not_configured",
      message: "Email sending is not set up on this copy of the site yet."
    });
    return;
  }

  try {
    await sendEnquiry(parsed);
  } catch (err) {
    res.status(502).json({
      ok: false,
      code: "send_failed",
      message: "The note could not be sent. Email stean@humanautai.com and Stean will read it himself."
    });
    return;
  }

  res.status(200).json({ ok: true });
}

module.exports = handler;
module.exports.validateEnquiry = validateEnquiry;
module.exports.allowRequest = allowRequest;
module.exports.configured = configured;
module.exports._hits = hits;
