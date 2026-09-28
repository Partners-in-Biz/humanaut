"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ensureOperatorUser } from "@/lib/auth";
import { clientAddress, hashClientKey, loginAttemptStatus, recordLoginAttempt } from "@/lib/rate-limit";
import {
  OPERATOR_EMAIL,
  SESSION_COOKIE,
  passwordsMatch,
  sessionCookieOptions,
  signSession,
} from "@/lib/session";

export async function loginAction(_prev: { error: string }, formData: FormData) {
  const headerList = await headers();
  const ipHash = hashClientKey(
    clientAddress(headerList.get("x-forwarded-for") || headerList.get("x-real-ip")),
  );
  const gate = await loginAttemptStatus(ipHash);
  if (!gate.allowed) return { error: gate.error };

  const password = String(formData.get("password") || "");
  const expected = process.env.OPERATOR_PASSWORD || "";
  if (!expected) {
    return { error: "OPERATOR_PASSWORD is not set on the server." };
  }
  if (!process.env.ENCRYPTION_KEY && (process.env.NODE_ENV === "production" || process.env.VERCEL === "1")) {
    return { error: "ENCRYPTION_KEY is not set on the server." };
  }
  if (!passwordsMatch(password, expected)) {
    await recordLoginAttempt(ipHash, false);
    return { error: "Incorrect password." };
  }
  await recordLoginAttempt(ipHash, true);
  await ensureOperatorUser();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession(OPERATOR_EMAIL), sessionCookieOptions());
  redirect("/projects");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
