import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const handler = require("../api/contact.js");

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
  name: "Ada Owner",
  email: "ada@example.com",
  business: "Ada Co",
  message: "Calls are going unanswered."
};

handler._hits.clear();
delete process.env.RESEND_API_KEY;
delete process.env.CONTACT_TO;
delete process.env.CONTACT_FROM;

const get = await call("GET", valid, "203.0.113.1");
assert.equal(get.statusCode, 405);
assert.equal(get.body.code, "method");

const bad = await call("POST", { name: "", email: "not-an-email", message: "x" }, "203.0.113.2");
assert.equal(bad.statusCode, 400);
assert.equal(bad.body.code, "invalid");

const stringBody = await call("POST", JSON.stringify({ email: "ada@example.com", message: "Hello there" }), "203.0.113.3");
assert.equal(stringBody.statusCode, 400);
assert.match(stringBody.body.message, /name/i);

let fetched = 0;
const originalFetch = global.fetch;
global.fetch = async () => {
  fetched += 1;
  return { ok: true };
};
const honey = await call("POST", { ...valid, company_website: "https://spam.example" }, "203.0.113.4");
assert.equal(honey.statusCode, 200);
assert.equal(honey.body.ok, true);
assert.equal(fetched, 0, "honeypot must not send");

const missing = await call("POST", valid, "203.0.113.5");
assert.equal(missing.statusCode, 503);
assert.equal(missing.body.code, "not_configured");
assert.equal(fetched, 0, "missing env must not send");
assert.equal(handler.configured(), false);

process.env.RESEND_API_KEY = "re_test_not_a_real_key";
process.env.CONTACT_TO = "inbox@example.com";
process.env.CONTACT_FROM = "Humanaut <notes@example.com>";
assert.equal(handler.configured(), true);

let sent = null;
global.fetch = async (url, init) => {
  sent = { url, init: JSON.parse(init.body), auth: init.headers.Authorization };
  return { ok: true, status: 200 };
};
const ok = await call("POST", valid, "203.0.113.6");
assert.equal(ok.statusCode, 200);
assert.equal(ok.body.ok, true);
assert.equal(sent.url, "https://api.resend.com/emails");
assert.equal(sent.auth, "Bearer re_test_not_a_real_key");
assert.equal(sent.init.to[0], "inbox@example.com");
assert.equal(sent.init.from, "Humanaut <notes@example.com>");
assert.equal(sent.init.reply_to, "ada@example.com");
assert.match(sent.init.text, /Calls are going unanswered/);
assert.equal(JSON.stringify(ok.body).includes("re_test"), false);

global.fetch = async () => ({ ok: false, status: 422 });
const failed = await call("POST", valid, "203.0.113.7");
assert.equal(failed.statusCode, 502);
assert.equal(failed.body.code, "send_failed");
assert.match(failed.body.message, /contact form/);
assert.equal(failed.body.message.includes("@"), false);
assert.equal(JSON.stringify(failed.body).includes("re_test"), false);

handler._hits.clear();
global.fetch = async () => ({ ok: true, status: 200 });
const ip = "203.0.113.8";
for (let i = 0; i < 5; i += 1) {
  const res = await call("POST", valid, ip);
  assert.equal(res.statusCode, 200, `hit ${i + 1} should pass`);
}
const limited = await call("POST", valid, ip);
assert.equal(limited.statusCode, 429);
assert.equal(limited.body.code, "rate_limit");

global.fetch = originalFetch;
delete process.env.RESEND_API_KEY;
delete process.env.CONTACT_TO;
delete process.env.CONTACT_FROM;
handler._hits.clear();

console.log("contact api ok");
