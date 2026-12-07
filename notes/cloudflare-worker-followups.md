# Cloudflare Worker follow-ups

This note is for Peet. It is not applied to PR 19 (`PAR-15136-m2-1d-humanaut-workers-static-config-plus-worker-handlers-for-the-two-forms`). The Worker files exist only on that branch, so this branch does not copy `src/` and does not push to that branch.

The Vercel handlers on this branch are the ones to port:

- `api/subscribe.js` for the `source` field
- `api/audit-scan.js` and `lib/audit-scan.js` for `POST /api/audit-scan`

## 1. Subscribe source patch for `src/subscribe.js`

Unknown `source` values are rejected with 400. A missing or blank `source` stays valid and does not send `SOURCE`. The names map to the Brevo category attribute `SOURCE`: `audit` = 1, `calendly` = 2, `resources` = 3. The list id stays `env.BREVO_LIST_ID`.

Add the map and helper next to `LIST_ID`:

```js
export const SOURCE_IDS = { audit: 1, calendly: 2, resources: 3 };

function readSource(body) {
  if (!body || !Object.prototype.hasOwnProperty.call(body, "source")) return {};
  if (body.source == null || String(body.source).trim() === "") return {};
  const key = String(body.source).trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(SOURCE_IDS, key)) {
    return { error: "That signup source is not one of the allowed values." };
  }
  return { id: SOURCE_IDS[key] };
}
```

Replace `validateSignup` with:

```js
export function validateSignup(input) {
  const body = input && typeof input === "object" ? input : {};
  const email = clean(body.email, 200);
  const source = readSource(body);
  const errors = [];
  if (!email || !EMAIL.test(email)) errors.push("Add a real email address.");
  if (source.error) errors.push(source.error);
  return {
    honeypot: String(body.company_website || "").trim().length > 0,
    firstName: clean(body.first_name, 100),
    email,
    sourceId: source.id || null,
    errors
  };
}
```

In `addContact`, set the attribute and send it on the double opt-in path too:

```js
  const attributes = {};
  if (fields.firstName) attributes.FIRSTNAME = fields.firstName;
  if (fields.sourceId) attributes.SOURCE = fields.sourceId;
```

```js
  if (doi && (fields.firstName || fields.sourceId)) body.attributes = attributes;
```

`handleSubscribe` can stay as it is. A source error is `errors[0]` after the honeypot check, so it returns 400 before the 503 not_configured check. Missing `BREVO_API_KEY` or `BREVO_LIST_ID` still returns 503 `not_configured` and does not call Brevo.

Suggested checks to add in `tests/worker-api.mjs` on that branch: env unset plus `source: "audit"` returns 503; `source: "not-a-source"` returns 400 and does not call fetch; a mocked contact create sends `attributes.SOURCE` of 1, 2, or 3.

## 2. Audit scan route

Add this branch of `route` in `src/worker.js`, next to the other API routes:

```js
import { handleAuditScan } from "./audit-scan.js";

if (url.pathname === "/api/audit-scan") return withHeaders(await handleAuditScan(request, env));
```

`src/audit-scan.js` should answer with the same JSON as `api/audit-scan.js`. Port that handler to the Worker style (`json()`, `clientIp()`, `readBody()`, `env`). Read `env.PAGESPEED_API_KEY` and `env.AUDIT_LINK_SAMPLE`. Do not put either value in the response. `AUDIT_LINK_SAMPLE` is optional. When it is unset, the sample size is 15.

`lib/audit-scan.js` uses Node `dns` and `process`. On the Worker, pass `lookup` and `linkSample` into `scan()` if you import a shared build, or port the same checks. Keep these rules:

- Reject non-http(s) URLs and private, loopback, and link-local targets before fetch, including on each redirect.
- User-Agent: `HumanautAudit/1.0 (+https://humanautai.com)`.
- Missing PageSpeed key, quota, or API failure: the speed row is `not checked`. Do not invent a number.
- Rate limit by IP and by URL. In-memory is enough, same as the other Worker handlers.
- The page calls `POST /api/subscribe` with `source: "audit"` first. The scan route also requires `email` and `consent: true`. If subscribe fails, the page does not show the report.

Worst-case `fetch()` calls, using the caps in `FETCH_BUDGET` inside `lib/audit-scan.js`:

| Step | Calls |
| --- | --- |
| HTTPS page, manual redirects | 4 |
| HTTP twin, manual redirects | 4 |
| robots.txt | 2 |
| one sitemap | 2 |
| one contact page | 2 |
| PageSpeed, only when a key is set | 1 |
| each sampled homepage link | 2 |

Formula: `15 + 2 * sample size`. DNS lookups are not fetch calls. The sample size is the single value from `linkSampleMax()` (`AUDIT_LINK_SAMPLE`, default 15, allowed range 1 to 25). With 15, the worst case is 45 fetch() calls, which is under the Workers Free limit of 50. With 25, the worst case is 65, which is over that limit, so leave the env unset until the plan is confirmed. The Workers plan (Free or Paid) is UNVERIFIED.
