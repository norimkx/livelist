"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createSessionToken, isValidPassword, SESSION_COOKIE_NAME } from "@/lib/auth";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export async function login(password: string): Promise<{ ok: boolean; error?: string }> {
  if (!isValidPassword(password)) {
    return {
      ok: false,
      error: process.env.APP_PASSWORD
        ? "パスワードが違います"
        : "サーバー側でAPP_PASSWORDが設定されていません",
    };
  }

  const token = await createSessionToken();
  if (!token) {
    return { ok: false, error: "サーバー側でAPP_PASSWORDが設定されていません" };
  }

  cookies().set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  redirect("/");
}

export async function logout(): Promise<void> {
  cookies().delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
