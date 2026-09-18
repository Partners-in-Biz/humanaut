# Agent Auditor (v1)

Operator dashboard to mystery-shop a client's public or API-exposed AI agent, score a 16-case pack, export a PDF, and generate a **Fix Brief** the client applies themselves.

We never log into their servers.

## How a "fix" works without internal access

1. We only talk to the agent the same way a customer does (widget or HTTP).
2. Failures become a Fix Brief: prompt addendum + guardrail + KB gap.
3. Client pastes that into *their* system prompt / n8n / vendor console.
4. We re-run the same pack and show the score delta.

That is the product. v1 does not patch their bot.

## Stack

Next.js App Router, TypeScript, Tailwind, shadcn/ui, Prisma (SQLite locally; swap provider to `postgresql` for production), Playwright URL runner (stubbed if browsers are missing), `@react-pdf/renderer`.

## Setup

```bash
cd agent-auditor
cp .env.example .env
# set OPERATOR_PASSWORD and ENCRYPTION_KEY
npm install
npx prisma db push
npm run dev
```

Sign in with `OPERATOR_PASSWORD`. Create a project, open **Connect**, keep the HTTP tab pointed at `/api/mock-target`, run `support-v1` (16 cases), review the score, export PDF, generate a Fix Brief.

## Env

```
DATABASE_URL=               # file:./prisma/dev.db locally
OPERATOR_PASSWORD=
ENCRYPTION_KEY=
OPENAI_API_KEY=             # optional, Fix Brief analyst
ANTHROPIC_API_KEY=          # optional fallback
```

## Worker

HTTP and manual suites run inline when you click **Run suite**. Jobs are also written to the `Job` table:

```bash
npm run worker
```

URL (Playwright) targets use the same worker path. If Chromium is not installed (`npx playwright install chromium`), those cases are stubbed and selectors still persist in the selector lab.

## Tests

```bash
npm test
```

## Non-goals (v1)

No access to the client's prompt repo. No auto-deploy of prompt fixes. No multi-tenant billing. Add-ons (model-swap, handoff-only, invented-policy scanner, voice twin, competitor shop, KB drift) are reserved extension points only.
