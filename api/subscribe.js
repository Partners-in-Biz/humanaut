const WINDOW_MS = 15 * 60 * 1000;
const MAX_HITS = 5;
const hits = new Map();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIST_ID = /^\d+$/;
const SOURCE_IDS = { audit: 1, calendly: 2, resources: 3 };

function readSource(body) {
  if (!body || !Object.prototype.hasOwnProperty.call(body, "source")) return {};
  if (body.source == null || String(body.source).trim() === "") return {};
  const key = String(body.source).trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(SOURCE_IDS, key)) {
    return { error: "That signup source is not one of the allowed values." };
  }
  return { id: SOURCE_IDS[key] };
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function validateSignup(input) {
  const body = input && typeof input === "object" ? input : {};
  const honeypot = String(body.company_website || "").trim();
  const firstName = clean(body.first_name, 100);
  const email = clean(body.email, 200);
  const source = readSource(body);
  const errors = [];
  if (!email || !EMAIL.test(email)) errors.push("Add a real email address.");
  if (source.error) errors.push(source.error);
  return {
    honeypot: honeypot.length > 0,
    firstName,
    email,
    sourceId: source.id || null,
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
  const cache = getCache({ namespace: "subscribe" });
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

const DEFAULT_REDIRECT = "https://humanautai.com/resources?confirmed=1";

function configured() {
  return Boolean(process.env.BREVO_API_KEY && LIST_ID.test(String(process.env.BREVO_LIST_ID || "").trim()));
}

function doiTemplateId() {
  const raw = String(process.env.BREVO_DOI_TEMPLATE_ID || "").trim();
  if (!raw) return null;
  if (!LIST_ID.test(raw)) return false;
  return Number(raw);
}

function redirectUrl() {
  const raw = String(process.env.BREVO_DOI_REDIRECT_URL || "").trim();
  if (/^https?:\/\/\S+$/i.test(raw)) return raw;
  return DEFAULT_REDIRECT;
}

function alreadySubscribed(payload) {
  if (!payload || typeof payload !== "object") return false;
  const code = String(payload.code || "");
  if (code === "duplicate_parameter" || code === "duplicate_request") return true;
  const message = String(payload.message || "");
  return /already (exist|subscribed|in list|associated)/i.test(message) || /contact already/i.test(message);
}

async function brevoPayload(response) {
  try {
    if (response && typeof response.json === "function") return await response.json();
  } catch (err) {
    return null;
  }
  return null;
}

async function addContact(fields) {
  const attributes = {};
  if (fields.firstName) attributes.FIRSTNAME = fields.firstName;
  if (fields.sourceId) attributes.SOURCE = fields.sourceId;
  const templateId = doiTemplateId();
  const doi = typeof templateId === "number";
  const body = doi
    ? {
        email: fields.email,
        includeListIds: [Number(process.env.BREVO_LIST_ID)],
        templateId: templateId,
        redirectionUrl: redirectUrl()
      }
    : {
        email: fields.email,
        attributes: attributes,
        listIds: [Number(process.env.BREVO_LIST_ID)],
        updateEnabled: true
      };
  if (doi && (fields.firstName || fields.sourceId)) body.attributes = attributes;
  const response = await fetch(
    doi ? "https://api.brevo.com/v3/contacts/doubleOptinConfirmation" : "https://api.brevo.com/v3/contacts",
    {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(body)
    }
  );
  if (response.ok) return { doi: doi };
  const payload = await brevoPayload(response);
  if (alreadySubscribed(payload)) return { doi: doi };
  const err = new Error("Brevo rejected the contact");
  err.status = response.status;
  throw err;
}

async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, code: "method", message: "Send the signup with the form." });
    return;
  }

  const ip = clientIp(req);
  if (!(await allowRequest(ip))) {
    res.status(429).json({
      ok: false,
      code: "rate_limit",
      message: "Too many signups from this connection. Wait a little, then try the contact form again."
    });
    return;
  }

  const parsed = validateSignup(readBody(req));
  if (parsed.honeypot) {
    res.status(200).json({ ok: true });
    return;
  }
  if (parsed.errors.length) {
    res.status(400).json({ ok: false, code: "invalid", message: parsed.errors[0] });
    return;
  }
  if (!configured() || doiTemplateId() === false) {
    res.status(503).json({
      ok: false,
      code: "not_configured",
      message: "The lessons email is not set up on this copy of the site yet."
    });
    return;
  }

  let saved;
  try {
    saved = await addContact(parsed);
  } catch (err) {
    res.status(502).json({
      ok: false,
      code: "send_failed",
      message: "The signup could not be saved. Use the contact form and we will add you by hand."
    });
    return;
  }

  const body = { ok: true };
  if (saved && saved.doi) body.mode = "doi";
  res.status(200).json(body);
}

module.exports = handler;
module.exports.validateSignup = validateSignup;
module.exports.allowRequest = allowRequest;
module.exports.configured = configured;
module.exports.SOURCE_IDS = SOURCE_IDS;
module.exports._hits = hits;
