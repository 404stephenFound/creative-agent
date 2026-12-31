"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSession,
  isCorrectLogin,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from "@/lib/session";

/** Returns a message if the login is wrong, and otherwise opens the app. */
export async function login(_: string | undefined, form: FormData) {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");

  if (!isCorrectLogin(username, password)) {
    // Slows down anyone trying many passwords.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return "That ID or password isn't right.";
  }

  (await cookies()).set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    sameSite: "lax",
    // Only over HTTPS when hosted. Browsers also allow it on localhost.
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_SECONDS,
    path: "/",
  });
  redirect("/");
}
