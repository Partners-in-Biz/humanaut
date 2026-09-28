import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const DEV_KEY = "dev-only-insecure-encryption-key";

export function encryptionKeyRequired() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

function keyBytes() {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    if (encryptionKeyRequired()) {
      throw new Error("ENCRYPTION_KEY is required in production.");
    }
    return createHash("sha256").update(DEV_KEY).digest();
  }
  return createHash("sha256").update(raw).digest();
}

const SEAL_PREFIX = "enc:v1:";

export function sealSecret(plain: string) {
  return `${SEAL_PREFIX}${encryptSecret(plain)}`;
}

export function openSecret(stored: string | null | undefined) {
  if (!stored) return "";
  if (!stored.startsWith(SEAL_PREFIX)) return stored;
  return decryptSecret(stored.slice(SEAL_PREFIX.length));
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptSecret(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}

export function parseHeadersJson(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string") out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}
