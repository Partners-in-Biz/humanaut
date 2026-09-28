import { createHash } from "crypto";
import { prisma } from "@/lib/db";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;

export function hashClientKey(ip: string) {
  const salt = process.env.ENCRYPTION_KEY || "dev-rate-limit";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export function clientAddress(headerValue: string | null, fallback = "local") {
  const first = headerValue?.split(",")[0]?.trim();
  return first || fallback;
}

export async function loginAttemptStatus(ipHash: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  await prisma.loginAttempt.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });
  const failures = await prisma.loginAttempt.count({
    where: { ipHash, success: false, createdAt: { gte: since } },
  });
  if (failures >= MAX_FAILURES) {
    return {
      allowed: false,
      error: "Too many sign-in attempts. Wait 15 minutes and try again.",
    };
  }
  return { allowed: true, error: "" };
}

export async function recordLoginAttempt(ipHash: string, success: boolean) {
  await prisma.loginAttempt.create({ data: { ipHash, success } });
}
