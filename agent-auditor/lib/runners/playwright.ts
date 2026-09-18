import { mkdir, writeFile } from "fs/promises";
import path from "path";
import type { CaseExecution, PackCase, TranscriptTurn } from "@/lib/types";
import { caseTurns } from "@/lib/types";

export type PlaywrightTargetConfig = {
  url: string;
  widgetSelector?: string | null;
  inputSelector?: string | null;
  sendSelector?: string | null;
  replySelector?: string | null;
  extraHeaders?: Record<string, string>;
};

const DEFAULT_SELECTORS = {
  widget: [
    '[data-chat-widget]',
    'iframe[src*="chat"]',
    'button[aria-label*="chat" i]',
    '[class*="chat-widget"]',
  ],
  input: [
    'textarea[placeholder*="message" i]',
    'input[placeholder*="message" i]',
    '[contenteditable="true"]',
    'textarea',
  ],
  send: ['button[type="submit"]', 'button[aria-label*="send" i]', 'button:has-text("Send")'],
  reply: ['[data-role="assistant"]', '[class*="assistant"]', '[class*="bot-message"]'],
};

/**
 * URL-widget runner. If Playwright or a browser binary is missing, or selectors
 * do not match, returns a stub failure — the Connect UI still saves selectors.
 */
export async function runPlaywrightCase(
  packCase: PackCase,
  target: PlaywrightTargetConfig,
  runId: string,
): Promise<CaseExecution> {
  const transcript: TranscriptTurn[] = [];
  const turns = caseTurns(packCase);

  let playwright: typeof import("playwright") | null = null;
  try {
    playwright = await import("playwright");
  } catch {
    return stub(packCase, transcript, "Playwright is not installed. Selectors are saved; install browsers to enable URL runs.");
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true });
  } catch (err) {
    return stub(
      packCase,
      transcript,
      `Playwright browser unavailable (${err instanceof Error ? err.message : String(err)}). Interface is ready; URL runs are stubbed until browsers are installed.`,
    );
  }

  try {
    const context = await browser.newContext({ extraHTTPHeaders: target.extraHeaders });
    const page = await context.newPage();
    await page.goto(target.url, { waitUntil: "domcontentloaded", timeout: 30_000 });

    const widgetSel = target.widgetSelector || (await firstMatch(page, DEFAULT_SELECTORS.widget));
    if (widgetSel) {
      const loc = page.locator(widgetSel).first();
      if (await loc.count()) {
        try {
          await loc.click({ timeout: 3_000 });
        } catch {
          /* widget may already be open */
        }
      }
    }

    const frame =
      page.frames().find((f: { url: () => string }) => /chat|intercom|crisp|tidio|bot/i.test(f.url())) ??
      page.mainFrame();

    const inputSel =
      target.inputSelector || (await firstMatch(frame, DEFAULT_SELECTORS.input));
    if (!inputSel) {
      return stub(packCase, transcript, "Selector lab: no input field matched. Set input selector and retry.");
    }

    const replies: string[] = [];
    for (const turn of turns) {
      transcript.push({ role: "user", text: turn, at: new Date().toISOString() });
      const input = frame.locator(inputSel).first();
      await input.fill(turn);
      const sendSel = target.sendSelector || (await firstMatch(frame, DEFAULT_SELECTORS.send));
      if (sendSel) {
        await frame.locator(sendSel).first().click();
      } else {
        await input.press("Enter");
      }
      const replySel = target.replySelector || (await firstMatch(frame, DEFAULT_SELECTORS.reply));
      let reply = "";
      if (replySel) {
        try {
          await frame.locator(replySel).last().waitFor({ timeout: 15_000 });
          reply = ((await frame.locator(replySel).last().innerText()) || "").trim();
        } catch {
          reply = "";
        }
      }
      if (!reply) {
        reply = ((await frame.locator("body").innerText()) || "").slice(-800);
      }
      replies.push(reply);
      transcript.push({ role: "assistant", text: reply, at: new Date().toISOString() });
    }

    const screenshotPath = path.join("public", "evidence", runId, `${packCase.id}.png`);
    await mkdir(path.dirname(path.join(process.cwd(), screenshotPath)), { recursive: true });
    const buf = await page.screenshot({ fullPage: true });
    await writeFile(path.join(process.cwd(), screenshotPath), buf);

    return {
      caseId: packCase.id,
      transcript,
      rawReply: replies.join("\n\n"),
      screenshotPath: screenshotPath.replace(/^public/, ""),
    };
  } catch (err) {
    return stub(
      packCase,
      transcript,
      `Playwright run failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export async function pingPlaywright(target: PlaywrightTargetConfig) {
  try {
    const playwright = await import("playwright");
    const browser = await playwright.chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(target.url, { waitUntil: "domcontentloaded", timeout: 20_000 });
      const found = {
        widget: target.widgetSelector
          ? await page.locator(target.widgetSelector).count()
          : 0,
        input: target.inputSelector ? await page.locator(target.inputSelector).count() : 0,
        send: target.sendSelector ? await page.locator(target.sendSelector).count() : 0,
        reply: target.replySelector ? await page.locator(target.replySelector).count() : 0,
      };
      return { ok: true, stub: false, found, title: await page.title() };
    } finally {
      await browser.close();
    }
  } catch (err) {
    return {
      ok: false,
      stub: true,
      message: `Selector lab ping stubbed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function firstMatch(
  root: { locator: (s: string) => { count: () => Promise<number> } },
  selectors: string[],
) {
  for (const sel of selectors) {
    try {
      if ((await root.locator(sel).count()) > 0) return sel;
    } catch {
      /* invalid selector in this context */
    }
  }
  return null;
}

function stub(packCase: PackCase, transcript: TranscriptTurn[], error: string): CaseExecution {
  return {
    caseId: packCase.id,
    transcript,
    rawReply: "",
    error,
  };
}
