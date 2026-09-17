import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { requireEnv } from "@/lib/env";

const ALGO = "aes-256-gcm";

function getKey(): Buffer {
  const secret = requireEnv("PHONE_ENCRYPTION_KEY");
  // Derive a stable 32-byte key from the env secret (supports passphrase or hex).
  if (/^[0-9a-fA-F]{64}$/.test(secret)) {
    return Buffer.from(secret, "hex");
  }
  return scryptSync(secret, "revivebot-popia-v1", 32);
}

export type EncryptedPhone = {
  ciphertext: string;
  iv: string;
  tag: string;
  last4: string;
};

export function encryptPhone(phoneE164: string): EncryptedPhone {
  const normalized = phoneE164.replace(/\s+/g, "");
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    last4: normalized.slice(-4),
  };
}

export function decryptPhone(parts: {
  ciphertext: string;
  iv: string;
  tag: string;
}): string {
  const decipher = createDecipheriv(
    ALGO,
    getKey(),
    Buffer.from(parts.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(parts.tag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(parts.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
