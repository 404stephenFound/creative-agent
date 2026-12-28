import type { Turn } from "./turn";

const KEY = "creative-agent:thread";

/**
 * Keeps the open thread in this browser tab, so a refresh doesn't lose it.
 * Storage can be full or blocked. The chat still works without it.
 */
export function saveThread(turns: Turn[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(turns));
  } catch {}
}

export function loadThread(): Turn[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function clearThread() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
