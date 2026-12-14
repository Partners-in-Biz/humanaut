import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const handler = require("../api/subscribe.js");

function mockRes() {
  return {
    statusCode: 0,
    body: null,
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; }
  };
}

async function call(method, body, ip) {
  const req = {
    method,
    body,
    headers: { "x-forwarded-for": ip },
    socket: { remoteAddress: ip }
  };
  const res = mockRes();
  await handler(req, res);
  return res;
}

const valid = {
  first_name: "Ada",
  email: "ada@example.com"
};

handler._hits.clear();
delete process.env.BREVO_API_KEY;
delete process.env.BREVO_LIST_ID;
delete process.env.BREVO_DOI_TEMPLATE_ID;
delete process.env.BREVO_DOI_REDIRECT_URL;

const get = await call("GET", valid, "203.0.113.21");
assert.equal(get.statusCode, 405);
assert.equal(get.body.code, "method");

const bad = await call("POST", { email: "not-an-email" }, "203.0.113.22");
assert.equal(bad.statusCode, 400);
assert.equal(bad.body.code, "invalid");

const stringBody = await call("POST", JSON.stringify({ email: "ada@example.com" }), "203.0.113.23");
assert.equal(stringBody.statusCode, 503);
assert.equal(stringBody.body.code, "not_configured");

let fetched = 0;
global.fetch = async () => {
  fetched += 1;
  return { ok: true, status: 201 };
};
const honey = await call("POST", { ...valid, company_website: "https://spam.example" }, "203.0.113.24");
assert.equal(honey.statusCode, 200);
assert.equal(honey.body.ok, true);
assert.equal(fetched, 0, "honeypot must not call Brevo");

const missing = await call("POST", valid, "203.0.113.25");
assert.equal(missing.statusCode, 503);
assert.equal(missing.body.code, "not_configured");
assert.equal(fetched, 0, "missing env must not call Brevo");
assert.equal(handler.configured(), false);

const sourced = await call("POST", { ...valid, source: "audit" }, "203.0.113.80");
assert.equal(sourced.statusCode, 503);
assert.equal(sourced.body.code, "not_configured");
assert.equal(fetched, 0, "accepted source with env unset must not call Brevo");

const badSource = await call("POST", { ...valid, source: "not-a-source" }, "203.0.113.81");
assert.equal(badSource.statusCode, 400);
assert.equal(badSource.body.code, "invalid");
assert.equal(badSource.body.message, "That signup source is not one of the allowed values.");
assert.equal(badSource.body.message.includes("not-a-source"), false);
assert.equal(fetched, 0, "rejected source must not call Brevo");

process.env.BREVO_API_KEY = "xkeysib-test-not-a-real-key";
process.env.BREVO_LIST_ID = "not-a-list";
assert.equal(handler.configured(), false);
const badList = await call("POST", valid, "203.0.113.26");
assert.equal(badList.statusCode, 503);
assert.equal(badList.body.code, "not_configured");

process.env.BREVO_LIST_ID = "42";
assert.equal(handler.configured(), true);

let sent = null;
global.fetch = async (url, init) => {
  sent = { url, init: JSON.parse(init.body), key: init.headers["api-key"] };
  return { ok: true, status: 201 };
};
const ok = await call("POST", valid, "203.0.113.27");
assert.equal(ok.statusCode, 200);
assert.equal(ok.body.ok, true);
assert.equal(sent.url, "https://api.brevo.com/v3/contacts");
assert.equal(sent.key, "xkeysib-test-not-a-real-key");
assert.equal(sent.init.email, "ada@example.com");
assert.equal(sent.init.attributes.FIRSTNAME, "Ada");
assert.equal(sent.init.attributes.SOURCE, undefined);
assert.deepEqual(sent.init.listIds, [42]);
assert.equal(sent.init.updateEnabled, true);
assert.equal(JSON.stringify(ok.body).includes("xkeysib"), false);

const fromResources = await call("POST", { ...valid, source: "resources" }, "203.0.113.82");
assert.equal(fromResources.statusCode, 200);
assert.equal(sent.init.attributes.SOURCE, 3);
assert.equal(sent.init.attributes.FIRSTNAME, "Ada");

const fromCalendly = await call("POST", { email: "cal@example.com", source: " Calendly " }, "203.0.113.83");
assert.equal(fromCalendly.statusCode, 200);
assert.equal(sent.init.attributes.SOURCE, 2);
assert.equal(sent.init.attributes.FIRSTNAME, undefined);

const blankSource = await call("POST", { email: "blank@example.com", source: "  " }, "203.0.113.84");
assert.equal(blankSource.statusCode, 200);
assert.equal(sent.init.attributes.SOURCE, undefined);

let blockedFetches = 0;
global.fetch = async () => {
  blockedFetches += 1;
  return { ok: true, status: 201 };
};
const rejected = await call("POST", { ...valid, source: "1" }, "203.0.113.85");
assert.equal(rejected.statusCode, 400);
assert.equal(rejected.body.code, "invalid");
assert.equal(blockedFetches, 0, "a category id is not an accepted source name");
global.fetch = async (url, init) => {
  sent = { url, init: JSON.parse(init.body), key: init.headers["api-key"] };
  return { ok: true, status: 201 };
};

sent = null;
const emailOnly = await call("POST", { email: "no-name@example.com" }, "203.0.113.28");
assert.equal(emailOnly.statusCode, 200);
assert.deepEqual(sent.init.attributes, {});

global.fetch = async () => ({ ok: false, status: 400 });
const failed = await call("POST", valid, "203.0.113.29");
assert.equal(failed.statusCode, 502);
assert.equal(failed.body.code, "send_failed");
assert.match(failed.body.message, /contact form/);
assert.equal(failed.body.message.includes("@"), false);
assert.equal(JSON.stringify(failed.body).includes("xkeysib"), false);

handler._hits.clear();
global.fetch = async () => ({ ok: true, status: 204 });
const ip = "203.0.113.30";
for (let i = 0; i < 5; i += 1) {
  const res = await call("POST", valid, ip);
  assert.equal(res.statusCode, 200, `hit ${i + 1} should pass`);
}
const limited = await call("POST", valid, ip);
assert.equal(limited.statusCode, 429);
assert.equal(limited.body.code, "rate_limit");

delete process.env.BREVO_DOI_TEMPLATE_ID;
delete process.env.BREVO_DOI_REDIRECT_URL;
process.env.BREVO_API_KEY = "xkeysib-test-not-a-real-key";
process.env.BREVO_LIST_ID = "42";
process.env.BREVO_DOI_TEMPLATE_ID = "7";

function brevoError(status, payload) {
  return {
    ok: false,
    status,
    json: async () => payload
  };
}

sent = null;
global.fetch = async (url, init) => {
  sent = { url, init: JSON.parse(init.body), key: init.headers["api-key"] };
  return { ok: true, status: 201, json: async () => ({}) };
};
const doi = await call("POST", valid, "203.0.113.31");
assert.equal(doi.statusCode, 200);
assert.equal(doi.body.ok, true);
assert.equal(doi.body.mode, "doi");
assert.equal(sent.url, "https://api.brevo.com/v3/contacts/doubleOptinConfirmation");
assert.equal(sent.init.email, "ada@example.com");
assert.deepEqual(sent.init.includeListIds, [42]);
assert.equal(sent.init.templateId, 7);
assert.equal(sent.init.redirectionUrl, "https://humanautai.com/resources?confirmed=1");
assert.equal(sent.init.attributes.FIRSTNAME, "Ada");
assert.equal(sent.init.attributes.SOURCE, undefined);
assert.equal(JSON.stringify(doi.body).includes("xkeysib"), false);

const doiAudit = await call("POST", { ...valid, source: "audit" }, "203.0.113.86");
assert.equal(doiAudit.statusCode, 200);
assert.equal(doiAudit.body.mode, "doi");
assert.equal(sent.init.attributes.SOURCE, 1);
assert.equal(sent.init.attributes.FIRSTNAME, "Ada");
assert.deepEqual(sent.init.includeListIds, [42]);
assert.equal(Object.keys(doi.body).join(","), "ok,mode");

process.env.BREVO_DOI_REDIRECT_URL = "https://humanautai.com/thanks";
const redirected = await call("POST", { email: "no-name@example.com" }, "203.0.113.32");
assert.equal(redirected.statusCode, 200);
assert.equal(redirected.body.mode, "doi");
assert.equal(sent.init.redirectionUrl, "https://humanautai.com/thanks");
assert.equal(sent.init.attributes, undefined);

global.fetch = async () => brevoError(400, { code: "duplicate_parameter", message: "Contact already exist" });
const duplicate = await call("POST", valid, "203.0.113.33");
assert.equal(duplicate.statusCode, 200);
assert.equal(duplicate.body.ok, true);
assert.equal(duplicate.body.mode, "doi");
assert.equal(JSON.stringify(duplicate.body).includes("already"), false);
assert.equal(JSON.stringify(duplicate.body).includes("duplicate_parameter"), false);

global.fetch = async () => brevoError(400, { code: "invalid_parameter", message: "Contact already subscribed to the list" });
const subscribed = await call("POST", valid, "203.0.113.34");
assert.equal(subscribed.statusCode, 200);
assert.equal(subscribed.body.mode, "doi");
assert.equal(JSON.stringify(subscribed.body).includes("subscribed"), false);

global.fetch = async () => brevoError(400, { code: "invalid_parameter", message: "api-key xkeysib-test-not-a-real-key was rejected" });
const leaked = await call("POST", valid, "203.0.113.35");
assert.equal(leaked.statusCode, 502);
assert.equal(leaked.body.code, "send_failed");
assert.equal(JSON.stringify(leaked.body).includes("xkeysib"), false);
assert.equal(JSON.stringify(leaked.body).includes("rejected"), false);

process.env.BREVO_DOI_TEMPLATE_ID = "not-a-template";
let doiFetches = 0;
global.fetch = async () => {
  doiFetches += 1;
  return { ok: true, status: 201 };
};
const badTemplate = await call("POST", valid, "203.0.113.36");
assert.equal(badTemplate.statusCode, 503);
assert.equal(badTemplate.body.code, "not_configured");
assert.equal(doiFetches, 0);

delete process.env.BREVO_API_KEY;
delete process.env.BREVO_LIST_ID;
delete process.env.BREVO_DOI_TEMPLATE_ID;
delete process.env.BREVO_DOI_REDIRECT_URL;
handler._hits.clear();

console.log("subscribe api ok");
