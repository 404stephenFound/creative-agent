"use client";

import { useSyncExternalStore } from "react";

/** A past conversation. fal keeps its contents; the browser keeps this. */
export type HistoryEntry = {
  /** The signed ID, which is what lets this browser open it again. */
  id: string;
  title: string;
  updatedAt: number;
};

const KEY = "creative-agent:history";
const MAX_ENTRIES = 50;
const EMPTY: HistoryEntry[] = [];

const listeners = new Set<() => void>();
let cachedText: string | null = null;
let cachedEntries = EMPTY;

/** Past conversations started in this browser, with the latest first. */
export function useHistory(): HistoryEntry[] {
  // The server can't see this browser's storage, so it renders an empty list.
  return useSyncExternalStore(subscribe, readHistory, () => EMPTY);
}

/** Adds a conversation, or moves it to the top if it is already listed. */
export function rememberConversation(id: string, title: string) {
  const all = readHistory();
  const known = all.find((entry) => entry.id === id);
  write([
    { id, title: known?.title ?? title, updatedAt: Date.now() },
    ...all.filter((entry) => entry.id !== id),
  ]);
}

export function forgetConversation(id: string) {
  write(readHistory().filter((entry) => entry.id !== id));
}

function readHistory(): HistoryEntry[] {
  try {
    const text = localStorage.getItem(KEY);
    // React needs the same array back while nothing has changed.
    if (text !== cachedText) {
      cachedText = text;
      cachedEntries = text ? JSON.parse(text) : EMPTY;
    }
  } catch {
    cachedEntries = EMPTY;
  }
  return cachedEntries;
}

function write(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // This event only fires for changes made in other tabs.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
