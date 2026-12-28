import type { Attachment } from "./attachment";
import type { Answer, TurnView } from "./turn";

/** One request from the user and the agent's reply to it. */
export type Turn = {
  id: string;
  prompt: string;
  attachments?: Attachment[];
  startedAt: number;
  view?: TurnView;
  error?: string;
  /** What the user answered, by request ID. */
  answers?: Record<string, SavedAnswer>;
};

export type SavedAnswer = {
  answer: Answer;
  /** The answer in words, one line per question, to show in the thread. */
  summary: string[];
};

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
