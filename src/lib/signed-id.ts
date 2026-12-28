import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

type Kind = "conversation" | "response";

/**
 * Adds a signature to a fal ID before it goes to the browser. Every visitor
 * shares one fal account, so an ID alone must not be enough to open something:
 * only a browser that was given the signed ID can use it.
 */
export function signId(kind: Kind, id: string): string {
  return `${id}.${getSignature(kind, id)}`;
}

/** Returns the fal ID, or null if we never signed it. */
export function readSignedId(kind: Kind, signedId: string): string | null {
  const split = signedId.lastIndexOf(".");
  if (split < 1) return null;

  const id = signedId.slice(0, split);
  const given = Buffer.from(signedId.slice(split + 1));
  const expected = Buffer.from(getSignature(kind, id));
  // A normal comparison would take longer the closer a guess gets.
  const valid =
    given.length === expected.length && timingSafeEqual(given, expected);
  return valid ? id : null;
}

function getSignature(kind: Kind, id: string): string {
  // With APP_SECRET set, changing the fal key doesn't invalidate saved history.
  const secret = process.env.APP_SECRET || process.env.FAL_KEY;
  if (!secret) throw new Error("Set FAL_KEY before signing IDs");
  return createHmac("sha256", secret)
    .update(`${kind}:${id}`)
    .digest("base64url");
}
