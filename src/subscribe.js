import { EMAIL, clean, json, clientIp, readBody, makeLimiter } from "./common.js";

const LIST_ID = /^\d+$/;
const DEFAULT_REDIRECT = "https://humanautai.com/resources?confirmed=1";
const limiter = makeLimiter();
export const hits = limiter.hits;

export function validateSignup(input) {
  const body = input && typeof input === "object" ? input : {};
  const email = clean(body.email, 200);
  return {
    honeypot: String(body.company_website || "").trim().length > 0,
    firstName: clean(body.first_name, 100),
    email,
    errors: !email || !EMAIL.test(email) ? ["Add a real email address."] : []
  };
}

export function configured(env) {
  return Boolean(env.BREVO_API_KEY && LIST_ID.test(String(env.BREVO_LIST_ID || "").trim()));
}

function doiTemplateId(env) {
  const raw = String(env.BREVO_DOI_TEMPLATE_ID || "").trim();
  if (!raw) return null;
  return LIST_ID.test(raw) ? Number(raw) : false;
}

function redirectUrl(env) {
  const raw = String(env.BREVO_DOI_REDIRECT_URL || "").trim();
  return /^https?:\/\/\S+$/i.test(raw) ? raw : DEFAULT_REDIRECT;
}

function alreadySubscribed(payload) {
  if (!payload || typeof payload !== "object") return false;
  const code = String(payload.code || "");
  if (code === "duplicate_parameter" || code === "duplicate_request") return true;
  const message = String(payload.message || "");
  return /already (exist|subscribed|in list|associated)/i.test(message) || /contact already/i.test(message);
}

async function addContact(fields, env) {
  const attributes = {};
  if (fields.firstName) attributes.FIRSTNAME = fields.firstName;
  const templateId = doiTemplateId(env);
  const doi = typeof templateId === "number";
  const listId = Number(env.BREVO_LIST_ID);
  const body = doi
    ? { email: fields.email, includeListIds: [listId], templateId, redirectionUrl: redirectUrl(env) }
    : { email: fields.email, attributes, listIds: [listId], updateEnabled: true };
  if (doi && fields.firstName) body.attributes = attributes;
  const response = await fetch(
    doi ? "https://api.brevo.com/v3/contacts/doubleOptinConfirmation" : "https://api.brevo.com/v3/contacts",
    {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    }
  );
  if (response.ok) return { doi };
  let payload = null;
  try { payload = await response.json(); } catch (err) { payload = null; }
  if (alreadySubscribed(payload)) return { doi };
  throw new Error("Brevo rejected the contact");
}

export async function handleSubscribe(request, env) {
  if (request.method !== "POST") {
    return json(405, { ok: false, code: "method", message: "Send the signup with the form." }, { Allow: "POST" });
  }
  if (!limiter.allow(clientIp(request))) {
    return json(429, { ok: false, code: "rate_limit", message: "Too many signups from this connection. Wait a little, then try the contact form again." });
  }
  const parsed = validateSignup(await readBody(request));
  if (parsed.honeypot) return json(200, { ok: true });
  if (parsed.errors.length) return json(400, { ok: false, code: "invalid", message: parsed.errors[0] });
  if (!configured(env) || doiTemplateId(env) === false) {
    return json(503, { ok: false, code: "not_configured", message: "The lessons email is not set up on this copy of the site yet." });
  }
  let saved;
  try {
    saved = await addContact(parsed, env);
  } catch (err) {
    return json(502, { ok: false, code: "send_failed", message: "The signup could not be saved. Use the contact form and we will add you by hand." });
  }
  const out = { ok: true };
  if (saved && saved.doi) out.mode = "doi";
  return json(200, out);
}
