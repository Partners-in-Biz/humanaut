// Shared helpers for the Worker form handlers (ported from api/contact.js and api/subscribe.js).
export const WINDOW_MS = 15 * 60 * 1000;
export const MAX_HITS = 5;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function json(status, body, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, headers)
  });
}

// cf-connecting-ip is set by Cloudflare; x-forwarded-for is client-controlled there.
export function clientIp(request) {
  const raw = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  return String(raw).split(",")[0].trim() || "unknown";
}

export async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  try {
    if (type.includes("application/x-www-form-urlencoded")) {
      return Object.fromEntries(new URLSearchParams(await request.text()));
    }
    const parsed = JSON.parse(await request.text());
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (err) {
    return {};
  }
}

// In-memory limiter: the fallback the Vercel code uses when RUNTIME_CACHE_* is unset.
export function makeLimiter() {
  const hits = new Map();
  function allow(ip, now) {
    const stamp = now || Date.now();
    const recent = (hits.get(ip) || []).filter(function (time) { return stamp - time < WINDOW_MS; });
    if (recent.length >= MAX_HITS) {
      hits.set(ip, recent);
      return false;
    }
    recent.push(stamp);
    hits.set(ip, recent);
    return true;
  }
  return { allow, hits };
}
