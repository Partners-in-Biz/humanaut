import { createHmac, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "auditor_session";
export const OPERATOR_EMAIL = "operator@auditor.local";
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14;

function signingKey() {
  const key = process.env.ENCRYPTION_KEY;
  if (key) return key;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") return null;
  return "dev-only-session-key";
}

export function sessionCookieOptions() {
  const secure = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  };
}

export function signSession(subject: string, now = Date.now()) {
  const key = signingKey();
  if (!key) throw new Error("ENCRYPTION_KEY is required to sign a session.");
  const exp = Math.floor(now / 1000) + SESSION_MAX_AGE_SEC;
  const payload = `${subject}|${exp}`;
  const sig = createHmac("sha256", key).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined | null, now = Date.now()): string | null {
  const key = signingKey();
  if (!key || !token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const pipe = payload.lastIndexOf("|");
  if (pipe <= 0) return null;
  const subject = payload.slice(0, pipe);
  const exp = Number(payload.slice(pipe + 1));
  if (!subject || !Number.isFinite(exp) || exp * 1000 <= now) return null;
  const expected = createHmac("sha256", key).update(payload).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!timingSafeEqual(a, b)) return null;
  return subject;
}

export function passwordsMatch(input: string, expected: string) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    timingSafeEqual(a, Buffer.alloc(a.length));
    return false;
  }
  return timingSafeEqual(a, b);
}
