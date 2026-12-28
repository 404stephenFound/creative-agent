"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sendRequest, stopReply, watchReply } from "@/lib/chat-client";
import {
  clearThread,
  loadThread,
  saveThread,
  type Turn,
} from "@/lib/saved-thread";
import type { TurnView } from "@/lib/turn";
import { Composer } from "./composer";
import { Reply } from "./reply";

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [stop, setStop] = useState<"idle" | "stopping" | "failed">("idle");
  const threadRef = useRef<HTMLElement>(null);
  const followRef = useRef(true);

  const updateTurn = useCallback((id: string, change: Partial<Turn>) => {
    setTurns((all) =>
      all.map((turn) => (turn.id === id ? { ...turn, ...change } : turn)),
    );
  }, []);

  /** Runs one request to the end, and keeps the page's state in step. */
  const follow = useCallback(
    async (id: string, work: () => Promise<void>, signal?: AbortSignal) => {
      setBusy(true);
      setStop("idle");
      try {
        await work();
      } catch (error) {
        updateTurn(id, {
          error:
            error instanceof Error ? error.message : "Something went wrong.",
        });
      }
      // A cancelled run must not mark a newer one as finished.
      if (!signal?.aborted) setBusy(false);
    },
    [updateTurn],
  );

  const reconnect = useCallback(
    (turn: Turn, signal?: AbortSignal) => {
      const responseId = turn.view?.responseId;
      if (!responseId) return;
      updateTurn(turn.id, { error: undefined });
      const onUpdate = (view: TurnView) => {
        if (!signal?.aborted) updateTurn(turn.id, { view });
      };
      return follow(
        turn.id,
        () => watchReply(responseId, onUpdate, signal),
        signal,
      );
    },
    [follow, updateTurn],
  );

  // After a refresh, bring the thread back and pick up any unfinished reply.
  useEffect(() => {
    const saved = loadThread();
    const last = saved.at(-1);
    if (!last) return;

    const controller = new AbortController();
    if (!last.view && !last.error) {
      last.error =
        "The page closed before fal confirmed this request. It may still be running, and sending it again could charge you twice.";
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't read this tab's storage, so it has to load after the first render
    setTurns(saved);
    if (last.view?.state === "working") reconnect(last, controller.signal);
    return () => controller.abort();
  }, [reconnect]);

  useEffect(() => {
    if (turns.length > 0) saveThread(turns);
  }, [turns]);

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

  function handleSend(prompt: string) {
    const id = crypto.randomUUID();
    const previous = turns.findLast((turn) => turn.view)?.view;
    // A conversation that is waiting for an answer can't take a new request.
    const conversationId =
      previous?.state === "needs_input" ? undefined : previous?.conversationId;

    followRef.current = true;
    setTurns((all) => [...all, { id, prompt, startedAt: Date.now() }]);
    follow(id, () =>
      sendRequest(prompt, conversationId, (view) => updateTurn(id, { view })),
    );
  }

  // Until fal accepts the request there is no ID, so nothing to stop yet.
  const current = turns.at(-1);
  const stoppableId = busy ? current?.view?.responseId : undefined;

  async function handleStop() {
    if (!stoppableId) return;
    setStop("stopping");
    try {
      await stopReply(stoppableId);
    } catch {
      setStop("failed");
    }
  }

  function handleNewChat() {
    clearThread();
    setTurns([]);
  }

  const empty = turns.length === 0;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 sm:px-6">
      {!empty && (
        <header className="flex justify-end pt-5">
          <button
            type="button"
            onClick={handleNewChat}
            disabled={busy}
            className="min-h-11 px-2 font-medium text-cobalt underline underline-offset-4 disabled:text-ink-soft disabled:no-underline"
          >
            New chat
          </button>
        </header>
      )}
      <main
        ref={threadRef}
        className={`flex flex-1 flex-col ${empty ? "justify-center pb-8" : "gap-12 pt-4 pb-10"}`}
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
            <Reply
              turn={turn}
              stopping={turn === current && stop === "stopping"}
              onReconnect={
                turn === current && turn.view?.state === "working"
                  ? () => reconnect(turn)
                  : undefined
              }
            />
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
        notice={
          busy && stop === "failed"
            ? "This couldn't be stopped. Try again."
            : undefined
        }
        onSend={handleSend}
        onStop={stoppableId && stop !== "stopping" ? handleStop : undefined}
      />
    </div>
  );
}
