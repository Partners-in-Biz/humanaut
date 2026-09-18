"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ensureOperatorUser } from "@/lib/auth";
import {
  OPERATOR_EMAIL,
  SESSION_COOKIE,
  passwordsMatch,
  signSession,
} from "@/lib/session";

export async function loginAction(_prev: { error: string }, formData: FormData) {
  const password = String(formData.get("password") || "");
  const expected = process.env.OPERATOR_PASSWORD || "";
  if (!expected) {
    return { error: "OPERATOR_PASSWORD is not set on the server." };
  }
  if (!passwordsMatch(password, expected)) {
    return { error: "Incorrect password." };
  }
  await ensureOperatorUser();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession(OPERATOR_EMAIL), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  redirect("/projects");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
