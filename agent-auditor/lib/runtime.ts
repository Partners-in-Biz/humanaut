export const URL_MODE_DISABLED_MESSAGE =
  "Public chat URL runs are turned off on this host. Vercel serverless cannot launch the Playwright browser. Use HTTP or manual paste. To enable URL runs later, set BROWSER_WORKER_URL to an external browser worker (the request contract is in the README).";

export type UrlRunnerMode = "playwright" | "worker" | "disabled";

export function urlRunnerMode(): UrlRunnerMode {
  if (process.env.BROWSER_WORKER_URL?.trim()) return "worker";
  if (process.env.VERCEL === "1") return "disabled";
  return "playwright";
}

export function urlModeNote(): string | null {
  const mode = urlRunnerMode();
  if (mode === "disabled") return URL_MODE_DISABLED_MESSAGE;
  if (mode === "worker") {
    return "Public chat URL runs are sent to the external browser worker configured for this host.";
  }
  return "On this machine, URL runs use Playwright. If Chromium is missing, the case is recorded as not completed. It is not marked as a silent pass.";
}
