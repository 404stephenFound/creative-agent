import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

/**
 * Whether visitors must log in. A production build without a login set is
 * "missing" and stays closed, so nobody can spend the fal credit by accident.
 */
export function getLoginMode(): "on" | "off" | "missing" {
  if (process.env.APP_USERNAME && process.env.APP_PASSWORD) return "on";
  return process.env.NODE_ENV === "production" ? "missing" : "off";
}

export function isCorrectLogin(username: string, password: string): boolean {
  if (getLoginMode() !== "on") return false;
  // Check both every time, so the timing doesn't reveal which one was wrong.
  const usernameOk = isSame(username, process.env.APP_USERNAME!);
  const passwordOk = isSame(password, process.env.APP_PASSWORD!);
  return usernameOk && passwordOk;
}

/** The cookie holds only an expiry time and our signature, not the password. */
export function createSession(): string {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires)}`;
}

export function isValidSession(session: string | undefined): boolean {
  const [expires, signature] = session?.split(".") ?? [];
  if (!expires || !signature) return false;
  return isSame(signature, sign(expires)) && Number(expires) > Date.now();
}

function sign(expires: string): string {
  const { APP_SECRET, FAL_KEY, APP_USERNAME, APP_PASSWORD } = process.env;
  const secret = APP_SECRET || FAL_KEY;
  if (!secret) throw new Error("Set FAL_KEY before logging in");
  // Including the login means that changing it logs everyone out.
  return createHmac("sha256", secret)
    .update(JSON.stringify(["session", APP_USERNAME, APP_PASSWORD, expires]))
    .digest("base64url");
}

/** Hashing first gives equal lengths, which timingSafeEqual needs. */
function isSame(a: string, b: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}
