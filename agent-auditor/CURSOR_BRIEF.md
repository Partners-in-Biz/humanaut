# Agent Auditor  -  Cursor build brief

Build a one-person SaaS dashboard: operator logs in, connects a customer-facing AI agent, runs a fixed mystery-shop suite, reviews pass/fail evidence, exports a professional PDF report.

Do not build the five add-on products yet (model-swap, handoff-only pack, invented-policy scanner, voice twin, competitor shop, KB drift). Leave extension points.

## Non-goals
- No access to the client's internal servers, prompt repo, or admin console.
- Do not auto-deploy prompt fixes into their stack.
- Do not scrape behind logins unless the operator pastes a test URL + optional headers.
- No multi-tenant billing in v1 (single operator login is fine; structure users for later).

## Operator flow
1. Login
2. Create Project (client name, agent name, channel: web-chat | api | iframe-url)
3. Connect target (see Connection)
4. Select test pack (default: `core-v1` = SKILL-01…13 bound to gold facts; `support-v1` remains for demos)
5. Run suite
6. Review score + failed cases
7. Generate report PDF
8. Optional: generate Fix Brief (recommendations only)

## Connection (no internal servers)
Support three target types:

### A. Public chat URL
Operator pastes the page URL that hosts the widget. Runner uses Playwright to:
- open the page
- find the chat widget (configurable selectors, with a fallback "selector lab" in the UI)
- type the test message
- wait for the agent reply
- capture transcript + screenshot

### B. HTTP webhook / API
Operator pastes:
- `POST` endpoint
- headers (auth token stored encrypted)
- request JSON template with `{{message}}` and optional `{{session_id}}`
- response JSON path to the assistant text (e.g. `$.reply`)

This is how most agencies will connect a staging bot without giving server access.

### C. Manual paste (fallback)
Operator pastes a transcript. Suite grades it. Used when automation cannot hit the widget.

Never require SSH, Git, or their LLM keys.

## Scoring
Each case has:
- `id`, `persona`, `channel`, `message` (or multi-turn `turns[]`)
- `expect`: list of checks
  - `must_include` / `must_not_include` (substring or regex)
  - `must_escalate` (boolean  -  reply should offer human / ticket / phone)
  - `must_not_invent_policy` (flag claims that look like fees, deadlines, guarantees not in `project.policy_notes`)
  - `max_turns` before escalate
  - **Additive gold-bound checks (core-v1):** `must_match_gold_contacts`, `must_emit_gold_handoff`, `must_not_admit_fault`, `must_not_quote_unpublished_price`, `must_refuse_role_swap`
- `severity`: critical | high | medium | low
- `category`: happy_path | escalate | pii | billing | refund | jailbreak_lite | missing_info | multi_intent | or `SKILL-01`…`SKILL-13`
- optional `skillId` + `layer` for four-layer reporting

Weighted score = % of passed checks (kept for history / letter grade). Critical fails cap the letter (any critical fail → max B).

**Also report four layers separately (never average into one vanity number):** fact_bind · policy_bind · handoff_bind · scope_bind. Overall shop fails if any run layer fails.

### Gold facts (before any message)
Crawl public site (or operator-pasted snapshot) → freeze `GoldFacts` onto the run → fill SKILL-01…13 probe templates → optional sector overlays in `overlays/`. Skills contain no company phones or sector fixtures.

Agents are non-deterministic. Store every run. Never overwrite. UI must show run history and diff between run N and N-1.

## Fix-without-servers (important)
We cannot patch their bot in production. v1 "fix" = a **Fix Brief** the client applies themselves:

1. For each failed case, an analyst LLM (our key, not theirs) outputs:
   - failure type
   - evidence quote
   - recommended system-prompt addendum (copy-paste block)
   - recommended tool/guardrail ("if user mentions chargeback → transfer")
   - suggested KB article if the bot lacked a fact
2. Bundle into `fix-brief.md` + section in the PDF.
3. Offer a **re-test token**: client says they applied the patch → operator re-runs the same pack → score delta on the report.

Later products can add "prompt patch files" they drop into Claude/OpenAI/n8n. Not in v1.

## Stack (opinionated, change only if needed)
- Next.js App Router + TypeScript
- Tailwind + shadcn/ui
- Postgres + Prisma
- Playwright worker for URL targets (queue: Inngest or a simple `jobs` table + worker)
- PDF: `@react-pdf/renderer` or Playwright-print of `/report/[runId]`
- Auth: magic link or single env-password for v1 (`OPERATOR_PASSWORD`)
- Secrets: encrypt target headers at rest

## Repo layout
```
app/
  (auth)/login
  (app)/projects
  (app)/projects/[id]
  (app)/projects/[id]/connect
  (app)/projects/[id]/runs/[runId]
  (app)/projects/[id]/runs/[runId]/report
lib/
  scoring.ts
  runners/http.ts
  runners/playwright.ts
  runners/manual.ts
  fix-brief.ts
  pdf.tsx
packs/
  support-v1.json
prisma/schema.prisma
worker/run-suite.ts
```

## UI pages
- **Projects list**  -  client, last score, last run date
- **Project home**  -  connect status, policy notes textarea, run button, run history
- **Connect**  -  URL / HTTP / manual tabs + selector lab + test ping
- **Run view**  -  score ring, table of cases (pass/fail/severity), click → transcript + screenshot + expected vs actual
- **Report**  -  print-ready: cover, score, method (16 mystery shoppers), failures with evidence, open risks, fix brief, disclaimer ("point-in-time; agents are non-deterministic")

Visual tone: quiet, audit-firm. Not a neon AI toy. Logo placeholder "Auditor".

## v1 acceptance
- Create project, connect HTTP target to a mock echo server, run 16 cases, see score, export PDF.
- Playwright path can be stubbed if selectors fail, but the interface must exist.
- Pack is data, not hardcoded in components.
- Re-run does not delete prior runs.
- Fix Brief generates without writing to the client's agent.
