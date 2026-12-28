"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessage } from "@/lib/send-message";
import type { TurnView } from "@/lib/turn";
import { Composer } from "./composer";
import { Reply } from "./reply";

/** One request from the user and the agent's reply to it. */
type Turn = {
  id: string;
  prompt: string;
  view?: TurnView;
  error?: string;
};

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const threadRef = useRef<HTMLElement>(null);
  const followRef = useRef(true);

  // Follow the reply as it grows, unless the user has scrolled up to read.
  // Watching the size, not the turns, also covers media that loads late.
  useEffect(() => {
    const page = document.documentElement;
    const onScroll = () => {
      const distance = page.scrollHeight - window.scrollY - window.innerHeight;
      followRef.current = distance < 160;
    };
    const observer = new ResizeObserver(() => {
      if (followRef.current) window.scrollTo({ top: page.scrollHeight });
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    if (threadRef.current) observer.observe(threadRef.current);
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  async function send(prompt: string) {
    const id = crypto.randomUUID();
    const previous = turns.findLast((turn) => turn.view)?.view;
    // A conversation that is waiting for an answer can't take a new request.
    const conversationId =
      previous?.state === "needs_input" ? undefined : previous?.conversationId;

    const update = (change: Partial<Turn>) =>
      setTurns((all) =>
        all.map((turn) => (turn.id === id ? { ...turn, ...change } : turn)),
      );

    followRef.current = true;
    setBusy(true);
    setTurns((all) => [...all, { id, prompt }]);
    try {
      await sendMessage(prompt, conversationId, (view) => update({ view }));
    } catch (error) {
      update({
        error: error instanceof Error ? error.message : "Something went wrong.",
      });
    } finally {
      setBusy(false);
    }
  }

  const empty = turns.length === 0;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 sm:px-6">
      <main
        ref={threadRef}
        className={`flex flex-1 flex-col ${empty ? "justify-center pb-8" : "gap-12 pt-10 pb-10"}`}
      >
        {empty && (
          <>
            <h1 className="max-w-[14ch] text-5xl leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl">
              What do you want to see?
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-soft">
              Describe an image or a video. The agent picks the model, makes it,
              and you can keep asking for changes.
            </p>
          </>
        )}
        {turns.map((turn) => (
          <article key={turn.id} className="flex flex-col gap-5">
            <h2 className="self-start bg-tape px-3.5 py-2 text-lg leading-snug font-medium break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
              {turn.prompt}
            </h2>
            <Reply view={turn.view} error={turn.error} />
          </article>
        ))}
      </main>
      <Composer
        busy={busy}
        placeholder={
          empty
            ? "A ceramic mug on wet slate, early light"
            : "Ask for a change, or something new"
        }
        onSend={send}
      />
    </div>
  );
}
