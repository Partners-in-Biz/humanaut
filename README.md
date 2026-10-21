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
- `/blog` — Notes (empty until a post is published)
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

## Getting started

Static files. No package install.

1. Clone: `git clone https://github.com/Partners-in-Biz/humanaut.git`
2. Open `index.html` or serve the folder: `python3 -m http.server 4173`
3. Vercel: import the GitHub repo, Framework Preset **Other**, output directory empty / root. `vercel.json` enables clean URLs (`/services`, `/process`, `/about`, `/blog`, `/contact`). No build command.

CTA everywhere: **Book a discovery call** → https://calendly.com/stean-humanautai/30min

## Add a blog post

There is no build step. A post is one HTML file plus one entry in `posts/index.json`. Vercel serves the new file on the next deploy from `main`. `cleanUrls` turns `blog/name-the-leak.html` into `https://humanautai.com/blog/name-the-leak`.

`/blog` reads `posts/index.json` and lists published posts newest first (title, date, summary, read time, link). The `posts` array ships empty, so the page shows **First post coming soon** until you add a real entry. Do not invent posts to fill the gap.

`posts/_example.html` is an unlisted template (URL `/posts/_example`). It is marked `noindex` and is not in the manifest or the sitemap. Leave it that way.

### Each week

1. Copy the template:

   ```bash
   cp posts/_example.html blog/name-the-leak.html
   ```

   Use a lowercase slug with hyphens. Do not start the file name with `_`.

2. Edit `blog/name-the-leak.html` and replace every sample field.

   - `<title>` and the meta description.
   - Canonical, `og:url`, `og:title`, `og:description`, and the Twitter tags. Use `https://humanautai.com/blog/name-the-leak`.
   - `og:image` and `twitter:image`. Leave the logo if there is no hero. For a wide hero, point both at the absolute image URL and set `twitter:card` to `summary_large_image`.
   - `article:published_time` and the `datePublished` value in the JSON-LD block.
   - Delete the `<meta name="robots" content="noindex, follow">` line.
   - Delete the template notice (`post-notice`) and change the eyebrow.
   - Set the `<h1>`, the `<time datetime="YYYY-MM-DD">` text, and the read time.
   - Replace the body. Keep the heading, list, figure, code, and prompt blocks you need. Delete the ones you do not.
   - Leave the closing **Book a discovery call** block. The link is the existing Calendly URL: https://calendly.com/stean-humanautai/30min

3. Add one object to the `posts` array in `posts/index.json`. Order in the file does not matter. The page sorts by `date`, newest first. An entry is skipped when the title, summary, or `YYYY-MM-DD` date is missing, or when `url` is not a site path. Paths that contain `/_` are skipped, so the template cannot show up on the index by mistake.

   ```json
   {
     "title": "Post title",
     "date": "2026-10-26",
     "summary": "One or two plain sentences.",
     "readTime": "6 min read",
     "url": "/blog/name-the-leak"
   }
   ```

4. Add the public URL to `sitemap.xml`:

   ```xml
   <url><loc>https://humanautai.com/blog/name-the-leak</loc></url>
   ```

5. Preview from the repo root:

   ```bash
   python3 -m http.server 4173
   ```

   On that server, open `http://127.0.0.1:4173/blog/`, `http://127.0.0.1:4173/blog/name-the-leak.html`, and the template at `http://127.0.0.1:4173/posts/_example.html`. Python keeps the `.html` suffix. Vercel `cleanUrls` serves the same files at `/blog`, `/blog/name-the-leak`, and `/posts/_example`.

### Field notes

- **Read time.** Divide the word count by 200 and round to the nearest minute. The shortest label is `1 min read`.
- **Hero image.** Optional. Delete the `<figure class="post-hero">` block to publish without one. The sample uses `is-mark` so the logo stays small. For a real photo, remove that class. Put files in `assets/` and reference them as `/assets/your-file.jpg`.
- **Body images.** A `<figure>` or `<img>` in `.post-body` spans the column. Remove `is-mark` on wide photos.
- **Prompts.** Each copy button needs its own `data-copy-target`, matching the `id` on that block's `<pre>`.
- **Paths.** Posts live in a folder, so CSS, JS, images, and nav hrefs start with `/` (`/css/site.css`, not `css/site.css`).
- **Do not list the template.** Never add `posts/_example.html` to `posts/index.json` or `sitemap.xml`.

## Links

- Live marketing site: https://humanautai.com/
- Platform org: https://partnersinbiz.online (slug `humanaut-ai`)
