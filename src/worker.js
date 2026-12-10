import { handleContact } from "./contact.js";
import { handleSubscribe } from "./subscribe.js";

const WWW_HOST = "www.humanautai.com";
const APEX = "https://humanautai.com";

// Same four headers as vercel.json, on every response.
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Content-Security-Policy": "frame-ancestors 'none'"
};

function withHeaders(response) {
  const out = new Response(response.body, response);
  for (const key of Object.keys(SECURITY_HEADERS)) out.headers.set(key, SECURITY_HEADERS[key]);
  return out;
}

export async function route(request, env) {
  const url = new URL(request.url);
  if (url.hostname === WWW_HOST) {
    return withHeaders(Response.redirect(APEX + url.pathname + url.search, 301));
  }
  if (url.pathname === "/api/contact") return withHeaders(await handleContact(request, env));
  if (url.pathname === "/api/subscribe") return withHeaders(await handleSubscribe(request, env));
  // cleanUrls: Vercel answers .html with a 308 (Workers assets would use 307).
  if (/\.html$/.test(url.pathname) && (request.method === "GET" || request.method === "HEAD")) {
    const clean = url.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    return withHeaders(new Response(null, { status: 308, headers: { Location: (clean || "/") + url.search } }));
  }
  // trailingSlash: false: Vercel answers 308 here (Workers assets would use 307).
  if (url.pathname.length > 1 && url.pathname.endsWith("/") && (request.method === "GET" || request.method === "HEAD")) {
    return withHeaders(new Response(null, { status: 308, headers: { Location: url.pathname.replace(/\/+$/, "") + url.search } }));
  }
  return withHeaders(await env.ASSETS.fetch(request));
}

export default { fetch: route };
