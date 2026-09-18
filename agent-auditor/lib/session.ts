import { createHmac, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "auditor_session";
export const OPERATOR_EMAIL = "operator@auditor.local";

function signingKey() {
  return process.env.ENCRYPTION_KEY || process.env.OPERATOR_PASSWORD || "dev-only-session-key";
}

export function signSession(subject: string) {
  const sig = createHmac("sha256", signingKey()).update(subject).digest("hex");
  return `${subject}.${sig}`;
}

export function verifySession(token: string | undefined | null): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const subject = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = createHmac("sha256", signingKey()).update(subject).digest("hex");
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
