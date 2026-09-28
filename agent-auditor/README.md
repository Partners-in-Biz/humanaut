# Humanaut Agent Auditor

Operator workspace for paid audits of a client's customer-facing AI agent. Mystery-shop the agent the way a customer would, bind replies to crawled **gold facts**, run core skills **SKILL-01…13**, score four layers separately, export a PDF, and hand over a Fix Brief the client applies themselves. Legacy `support-v1` (16 cases) remains for demos.

We never log into their servers.

## How a fix works without internal access

1. We only talk to the agent the same way a customer does (HTTP API, or a pasted transcript).
2. Failures become a Fix Brief: prompt addendum, guardrail, and KB gap.
3. The client pastes that into their system prompt, n8n flow, or vendor console.
4. We re-run the same pack and show the score delta.

## Stack

Next.js App Router, TypeScript, Tailwind, shadcn/ui, Prisma (PostgreSQL), `@vercel/blob` for evidence files, `@react-pdf/renderer`.

Public chat URL runs use Playwright on a machine that has a browser. On Vercel they stay off unless `BROWSER_WORKER_URL` points at an external worker.

## Local setup

Postgres is required. Docker Compose is the short path:

```bash
cd agent-auditor
docker compose up -d
cp .env.example .env
# set OPERATOR_PASSWORD and ENCRYPTION_KEY (openssl rand -base64 32)
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

`DATABASE_URL` and `DIRECT_URL` in `.env.example` match the Compose database (`auditor` / `auditor` on `127.0.0.1:5432`).

Sign in with `OPERATOR_PASSWORD`. The seed creates a demo project, Harbor Goods / Support desk, pointed at the built-in mock target (`/api/mock-target`). That mock is written to fail several cases (invented hours and fees, a fake refund, a missed handoff, and a few more) so a sales demo shows real pass and fail evidence.

Open the demo project (seeded with Harbor gold contacts). Default pack is `core-v1` (SKILL-01…13). Optional overlays such as `ecommerce.support` add sector probes. `support-v1` is still available. Watch the progress bar, review four-layer bind scores, export the PDF, and generate a Fix Brief. Run again to confirm history is kept.

`npm run worker` drains queued runs from the command line. The run page also advances the suite itself, one case at a time, and can resume after a refresh.

## Production (Vercel project `humanaut-agent-auditor`)

Set the project root directory to `agent-auditor`. Do not point this app at the marketing site's project. The repo-root `vercel.json` stays a static site and is not used by this app. This folder's `vercel.json` runs `npm run build:vercel`, which applies Prisma migrations and then builds Next.js.

### Postgres

1. Create a Postgres database (Neon through the Vercel Marketplace is the usual fit. Any Postgres 16 host works).
2. Copy the direct connection string into both `DATABASE_URL` and `DIRECT_URL` for the Production (and Preview, if you use it) environments. Include them for the build, not only runtime, because `prisma migrate deploy` runs during the build.
3. If the host gives you a pooled URL and a direct URL, put the pooled URL in `DATABASE_URL` and the direct URL in `DIRECT_URL`. Migrate needs the direct URL.

### Blob

1. In the Vercel project, create a Blob store (Storage, Blob).
2. That adds `BLOB_READ_WRITE_TOKEN` to the project. Evidence screenshots are stored as private blobs and served only to a signed-in operator through `/api/artifacts`.
3. Local dev leaves the token empty. Files go to `.data/artifacts` instead.

### Other environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres URL used by the app |
| `DIRECT_URL` | yes | Direct Postgres URL used by Prisma Migrate |
| `OPERATOR_PASSWORD` | yes | Single shared operator password |
| `ENCRYPTION_KEY` | yes | Encrypts target headers and pasted transcripts. Signs the session cookie. `openssl rand -base64 32` |
| `BLOB_READ_WRITE_TOKEN` | yes on Vercel | Private Vercel Blob store for screenshots |
| `BROWSER_WORKER_URL` | no | External browser worker for public chat URL runs. Leave empty on Vercel to keep URL mode off |
| `BROWSER_WORKER_TOKEN` | no | Sent as `Authorization: Bearer` to the browser worker |
| `OPENAI_API_KEY` | no | Optional analyst model for the Fix Brief |
| `ANTHROPIC_API_KEY` | no | Optional fallback analyst model |

Sessions are `httpOnly`, `SameSite=Lax`, `Secure` in production, and expire after 14 days. Sign-in allows 8 failures per IP address per 15 minutes. The counter is stored in Postgres so it is shared across function instances.

### Browser worker contract

When `BROWSER_WORKER_URL` is set, each URL case is a POST:

```json
{
  "runId": "...",
  "case": { "id": "happy-hours", "persona": "...", "category": "...", "severity": "low", "turns": ["..."] },
  "target": {
    "url": "https://client.example/support",
    "widgetSelector": null,
    "inputSelector": null,
    "sendSelector": null,
    "replySelector": null,
    "headers": {}
  }
}
```

Respond `200` with JSON: `{ "rawReply": "...", "transcript": [{ "role": "assistant", "text": "..." }], "screenshotBase64": "optional png", "error": "optional" }`. Any other status fails that case with the status and body. It is not treated as a pass.

## Scripts

```bash
npm test          # scoring, pack runner, session, storage, and a Postgres suite
npm run lint
npm run typecheck
npm run build     # needs DATABASE_URL only for generate; next build does not migrate
npm run db:seed
npm run worker
```

GitHub Actions (`.github/workflows/agent-auditor.yml`) installs, migrates, lints, typechecks, tests, and builds against Postgres 16.

## Limits

- One shared operator password. There are no per-client accounts or billing.
- Public chat URL runs do not execute inside Vercel serverless. HTTP and manual paste are the supported production paths. URL mode shows that explanation and refuses to start, unless `BROWSER_WORKER_URL` is set.
- A pack advances while the run page is open, or while `npm run worker` is running. Each case is saved before the next one starts, so a timeout or a closed laptop can resume on refresh. A full 16-case HTTP pack is not one long serverless invocation.
- Voice is reserved and not implemented.
- The Fix Brief uses a model only when an API key is set. Otherwise it uses the built-in heuristics.
- Screenshot files on Vercel disappear unless the Blob token is set. Saving a screenshot without that token fails with an explicit error.
