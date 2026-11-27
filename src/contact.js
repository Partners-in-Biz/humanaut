import { EMAIL, clean, json, clientIp, readBody, makeLimiter } from "./common.js";

const limiter = makeLimiter();
export const hits = limiter.hits;

export function validateEnquiry(input) {
  const body = input && typeof input === "object" ? input : {};
  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const errors = [];
  if (!name) errors.push("Add your name.");
  if (!email || !EMAIL.test(email)) errors.push("Add a real email address.");
  const message = String(body.message || "").trim().slice(0, 5000);
  if (message.length < 2) errors.push("Add a short message.");
  return {
    honeypot: String(body.company_website || "").trim().length > 0,
    name, email, business: clean(body.business, 160), message, errors
  };
}

export function configured(env) {
  return Boolean(env.RESEND_API_KEY && env.CONTACT_TO && env.CONTACT_FROM);
}

async function sendEnquiry(fields, env) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: [env.CONTACT_TO],
      reply_to: fields.email,
      subject: "Note for Humanaut from " + fields.name,
      text: ["Name: " + fields.name, "Email: " + fields.email, "Business: " + (fields.business || "(not given)"), "", fields.message].join("\n")
    })
  });
  if (!response.ok) throw new Error("Resend rejected the email");
}

export async function handleContact(request, env) {
  if (request.method !== "POST") {
    return json(405, { ok: false, code: "method", message: "Send the note with the form." }, { Allow: "POST" });
  }
  if (!limiter.allow(clientIp(request))) {
    return json(429, { ok: false, code: "rate_limit", message: "Too many notes from this connection. Wait a little, then try the contact form again." });
  }
  const parsed = validateEnquiry(await readBody(request));
  if (parsed.honeypot) return json(200, { ok: true });
  if (parsed.errors.length) return json(400, { ok: false, code: "invalid", message: parsed.errors[0] });
  if (!configured(env)) {
    return json(503, { ok: false, code: "not_configured", message: "Email sending is not set up on this copy of the site yet." });
  }
  try {
    await sendEnquiry(parsed, env);
  } catch (err) {
    return json(502, { ok: false, code: "send_failed", message: "The note could not be sent. Try the contact form again in a little while." });
  }
  return json(200, { ok: true });
}
