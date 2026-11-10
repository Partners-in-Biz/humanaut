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
assert.deepEqual(sent.init.listIds, [42]);
assert.equal(sent.init.updateEnabled, true);
assert.equal(JSON.stringify(ok.body).includes("xkeysib"), false);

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

delete process.env.BREVO_API_KEY;
delete process.env.BREVO_LIST_ID;
handler._hits.clear();

console.log("subscribe api ok");
