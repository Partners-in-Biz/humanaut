# Humanaut AI

**Elevate. Automate. Humanaut.**

Intelligent operating systems for business growth — automation, AI agents, and RevOps — under [humanautai.com](https://humanautai.com/).

| | |
|---|---|
| **Legal** | HUMANAUT (PTY) LTD · CIPC `2025/605173/07` |
| **PiB org** | [humanaut-ai](https://partnersinbiz.online) · `jRHViFkdCsZ8HoTG5hJ2` |
| **Site** | https://humanautai.com/ |
| **GitHub** | https://github.com/Partners-in-Biz/humanaut |
| **Discovery** | [Book a discovery call](https://calendly.com/stean-humanautai/30min) (30 min with Stean) |

## What this repo is

Static multi-page marketing site for Humanaut AI (Partners-in-Biz org). Framework: none. Vercel can deploy from GitHub with **Other / no framework**, serving HTML at the repo root.

Pages:

- `/` — Name the leak (home)
- `/services` — Six systems, one operating layer
- `/process` — Audit. Deploy. Scale.
- `/about` — Studio, people, legal
- `/contact` — Discovery call

Related working files and wiki live on the Cowork rail (not in this repo):

- Workspace: `~/Cowork/partners/Humanaut AI/`
- Wiki: `~/Cowork/Cowork/agents/humanaut-ai/`

## Positioning (live site)

We design, implement, and optimize the systems under growth — from data ingestion to automated deal closing. Tooling includes n8n, Make, Zapier, OpenAI, ClickUp, Calendly, and custom agents.

Service pillars:

1. **Lead generation** — sourcing, qualification, multi-channel outreach  
2. **Project operations** — onboarding, task orchestration, reporting  
3. **AI voice agents** — inbound, booking, FAQ  
4. **RevOps & admin** — pipeline hygiene, routing, follow-ups  
5. **Website builds** — public layer wired into the OS  
6. **Social automations** — draft, approve, publish  

## People

- **Owner (PiB):** Peet Stander  
- **Director / Humanaut admin:** Stean van Wyk (`stean@partnersinbiz.online`)

## Branching

- Default branch: `main`  
- For Partners-in-Biz app repos: feature PRs target `development`, then promote `development` → `main` after approve. When `development` does not exist yet, open against `main`.

## Agent Auditor

Customer-facing agent mystery-shop dashboard lives in [`agent-auditor/`](./agent-auditor). It is a separate Next.js app so this marketing site can stay static.

```bash
cd agent-auditor
cp .env.example .env
npm install
npx prisma db push
npm run dev
```

1. Clone: `git clone https://github.com/Partners-in-Biz/humanaut.git`
2. Open `index.html` or serve the folder: `python3 -m http.server 4173`
3. Vercel: import the GitHub repo, Framework Preset **Other**, output directory empty / root. Root `vercel.json` pins that (no install/build) so the nested Next app in `agent-auditor/` is not auto-detected. `.vercelignore` keeps `agent-auditor/` out of the marketing deploy. Clean URLs: `/services`, `/process`, `/about`, `/contact`. To host Agent Auditor, create a second Vercel project with Root Directory `agent-auditor` and set `DATABASE_URL`, `OPERATOR_PASSWORD`, and `ENCRYPTION_KEY`.

CTA everywhere: **Book a discovery call** → https://calendly.com/stean-humanautai/30min

## Links

- Live marketing site: https://humanautai.com/
- Platform org: https://partnersinbiz.online (slug `humanaut-ai`)
