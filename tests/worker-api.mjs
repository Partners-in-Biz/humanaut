import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { hits as contactHits } from "../src/contact.js";
import { hits as subHits } from "../src/subscribe.js";

// Any outbound fetch means a real send; fail the test.
globalThis.fetch = async () => { throw new Error("network call in test"); };
const ASSETS = { fetch: async () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }) };
const env = { ASSETS }; // no secrets: both forms must answer 503

function post(path, body, ip) {
  return worker.fetch(new Request("https://humanautai.com" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body)
  }), env);
}

// contact shapes
contactHits.clear();
let r = await worker.fetch(new Request("https://humanautai.com/api/contact"), env);
assert.equal(r.status, 405);
assert.equal(r.headers.get("Allow"), "POST");
assert.equal((await r.json()).code, "method");
r = await post("/api/contact", { name: "", email: "bad", message: "" }, "1.1.1.1");
assert.equal(r.status, 400);
assert.equal((await r.json()).message, "Add your name.");
r = await post("/api/contact", { name: "A", email: "a@example.com", message: "hello", company_website: "x" }, "1.1.1.2");
assert.equal(r.status, 200);
assert.deepEqual(await r.json(), { ok: true });
r = await post("/api/contact", { name: "A", email: "a@example.com", message: "hello" }, "1.1.1.3");
assert.equal(r.status, 503);
assert.equal((await r.json()).code, "not_configured");
for (let i = 0; i < 5; i++) await post("/api/contact", {}, "9.9.9.9");
r = await post("/api/contact", {}, "9.9.9.9");
assert.equal(r.status, 429);

// subscribe shapes
subHits.clear();
r = await worker.fetch(new Request("https://humanautai.com/api/subscribe"), env);
assert.equal(r.status, 405);
r = await post("/api/subscribe", { email: "nope" }, "2.2.2.1");
assert.equal(r.status, 400);
r = await post("/api/subscribe", { email: "a@example.com", company_website: "x" }, "2.2.2.2");
assert.deepEqual(await r.json(), { ok: true });
r = await post("/api/subscribe", { email: "a@example.com" }, "2.2.2.3");
assert.equal(r.status, 503);
assert.equal((await r.json()).code, "not_configured");
for (let i = 0; i < 5; i++) await post("/api/subscribe", {}, "8.8.8.8");
assert.equal((await post("/api/subscribe", {}, "8.8.8.8")).status, 429);

// headers + www redirect
r = await worker.fetch(new Request("https://humanautai.com/about"), env);
assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff");
assert.equal(r.headers.get("Content-Security-Policy"), "frame-ancestors 'none'");
r = await worker.fetch(new Request("https://www.humanautai.com/about?x=1"), env);
assert.equal(r.status, 301);
assert.equal(r.headers.get("location"), "https://humanautai.com/about?x=1");
console.log("worker-api ok");
r = await worker.fetch(new Request("https://humanautai.com/about.html"), env);
assert.equal(r.status, 308);
assert.equal(r.headers.get("location"), "/about");
