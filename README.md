# Humanaut AI

**Elevate. Automate. Humanaut.**

Intelligent operating systems for business growth. The public site is [humanautai.com](https://humanautai.com/).

| | |
|---|---|
| **Legal** | HUMANAUT (PTY) LTD · CIPC `2025/605173/07` |
| **Site** | https://humanautai.com/ |
| **GitHub** | https://github.com/Partners-in-Biz/humanaut |
| **Discovery** | [Book a discovery call](https://calendly.com/stean-humanautai/30min) (30 min with Stean) |

## What this repo is

Static marketing site plus two serverless functions. Vercel serves the HTML from the repo root (`cleanUrls` on, so `services.html` is `/services`). No framework build.

Pages:

- `/` — What is leaking?
- `/services` — Six systems, one layer
- `/process` — Audit, deploy, scale
- `/about` — Studio and founder note
- `/blog` — Notes, including `/blog/build-your-ai-team`
- `/resources` — Free lessons from running an AI team
- `/contact` — Discovery call and note form (`POST /api/contact`)
- `/privacy` — Privacy and POPIA notice

The discovery button goes to https://calendly.com/stean-humanautai/30min.

## Run locally

```bash
python3 -m http.server 43123
```

Open http://127.0.0.1:43123. The Python server does not run `/api/contact` or `/api/subscribe`. On Vercel, a missing env var returns `503` with `not_configured`, and the page shows a fallback instead of saving the submission.

```bash
npm install
npm test
```

`node tests/check.mjs` needs Chrome and a local server on port 43123.

## Environment

Copy `.env.example`. Set the values on the Vercel project. Do not commit real keys.

Contact notes (Resend). All three are required:

- `RESEND_API_KEY`
- `CONTACT_TO` (the studio inbox; set on Vercel, left empty in this repo)
- `CONTACT_FROM` (an address on a domain verified in Resend; set on Vercel, left empty in this repo)

Lessons list (Brevo). The key and list id are required:

- `BREVO_API_KEY`
- `BREVO_LIST_ID` (numeric Brevo list id)
- `BREVO_DOI_TEMPLATE_ID` (optional numeric double opt-in template id)
- `BREVO_DOI_REDIRECT_URL` (optional confirmation redirect)

`POST /api/subscribe` checks the email and ignores a filled honeypot field. First name is optional. If the key or list id is missing, the handler returns `503` `not_configured` and does not call Brevo. When `BREVO_DOI_TEMPLATE_ID` is set, the handler asks Brevo to send a confirmation email and the page says to check the inbox. When it is unset, the handler adds the contact to the list directly. The default confirmation redirect is `https://humanautai.com/resources?confirmed=1`.

## Add a lesson

Edit `resources/lessons.json`. Add one object. The hub and the lesson page read that file. No template change is required.

```json
{
  "slug": "short-kebab-title",
  "title": "First sentence of the lesson.",
  "date": "2026-11-16",
  "paragraphs": ["First sentence of the lesson.", "The rest of the public text."]
}
```

Use a lowercase slug with hyphens. Put only the public lesson text in `title` and `paragraphs`.

## Add a blog post

A post is one HTML file plus one entry in `posts/index.json`. Copy `blog/build-your-ai-team.html`, keep the nav, footer, and the email block at the end (`#lessons-email`), and replace the article. Then add the manifest entry:

```json
{
  "title": "Post title",
  "date": "2026-11-16",
  "summary": "One or two plain sentences.",
  "readTime": "2 min read",
  "url": "/blog/post-slug"
}
```

Add the public URL to `sitemap.xml`.

## People

- **Owner:** Peet Stander
- **Founder:** Stean van Wyk

The public way to write to the studio is the [contact form](https://humanautai.com/contact).
