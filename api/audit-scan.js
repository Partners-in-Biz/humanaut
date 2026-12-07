const { scan, parseHttpUrl, linkSampleMax } = require("../lib/audit-scan");

const WINDOW_MS = 15 * 60 * 1000;
const MAX_IP = 5;
const MAX_URL = 3;
const hits = new Map();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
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

function allow(key, max, stamp) {
  const recent = (hits.get(key) || []).filter(function (time) { return stamp - time < WINDOW_MS; });
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(stamp);
  hits.set(key, recent);
  return true;
}

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}

async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    send(res, 405, { ok: false, code: "method", message: "Send the check with the form." });
    return;
  }

  const stamp = Date.now();
  const ip = clientIp(req);
  if (!allow("ip:" + ip, MAX_IP, stamp)) {
    send(res, 429, {
      ok: false,
      code: "rate_limit",
      message: "Too many checks from this connection. Please try again later."
    });
    return;
  }

  const body = readBody(req);
  const email = clean(body.email, 200);
  const consent = body.consent === true;
  if (!email || !EMAIL.test(email) || !consent) {
    send(res, 400, {
      ok: false,
      code: "missing",
      message: "Add your email and tick the box before the check can run."
    });
    return;
  }

  const parsed = parseHttpUrl(body.url);
  if (!parsed) {
    send(res, 400, {
      ok: false,
      code: "invalid_url",
      message: "That website address is not a public http or https link."
    });
    return;
  }
  if (!allow("url:" + parsed.key, MAX_URL, stamp)) {
    send(res, 429, {
      ok: false,
      code: "rate_limit",
      message: "This website was checked recently. Please try again later."
    });
    return;
  }

  try {
    const report = await scan(parsed.href, { linkSample: linkSampleMax() });
    send(res, 200, report);
  } catch (err) {
    if (err && err.code === "invalid_url") {
      send(res, 400, {
        ok: false,
        code: "invalid_url",
        message: "That website address is not a public http or https link."
      });
      return;
    }
    send(res, 502, {
      ok: false,
      code: "scan_failed",
      message: "The check did not finish. Please try again."
    });
  }
}

module.exports = handler;
module.exports._hits = hits;
