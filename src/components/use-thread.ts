"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Attachment } from "@/lib/attachment";
import {
  ConversationGoneError,
  fetchConversation,
  sendAnswer,
  sendRequest,
  stopReply,
  watchReply,
} from "@/lib/chat-client";
import { rememberConversation } from "@/lib/history";
import { clearThread, loadThread, saveThread } from "@/lib/saved-thread";
import type { SavedAnswer, Turn, TurnView } from "@/lib/turn";

/** A past conversation that is being opened, or that failed to open. */
type Opening = {
  id: string;
  problem?: { message: string; gone: boolean };
};

/** Holds the open conversation and everything the user can do with it. */
export function useThread() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [stopState, setStopState] = useState<"idle" | "stopping" | "failed">(
    "idle",
  );
  const [opening, setOpening] = useState<Opening>();
  /** Whatever we are following now. Aborting it never stops work on fal. */
  const active = useRef<AbortController>(null);

  const updateTurn = useCallback((id: string, change: Partial<Turn>) => {
    setTurns((all) =>
      all.map((turn) => (turn.id === id ? { ...turn, ...change } : turn)),
    );
  }, []);

  /** Lets go of the current work, so only one thing updates the page. */
  const begin = useCallback(() => {
    active.current?.abort();
    active.current = new AbortController();
    return active.current.signal;
  }, []);

  /** Runs one reply to its end, and keeps the page in step with it. */
  const run = useCallback(
    async (
      id: string,
      work: (
        onUpdate: (view: TurnView) => void,
        signal: AbortSignal,
      ) => Promise<void>,
    ) => {
      const signal = begin();
      setBusy(true);
      setStopState("idle");
      try {
        await work((view) => {
          if (!signal.aborted) updateTurn(id, { view });
        }, signal);
      } catch (error) {
        if (signal.aborted) return;
        updateTurn(id, {
          error:
            error instanceof Error ? error.message : "Something went wrong.",
        });
      }
      // If the user has moved on, "busy" now describes something else.
      if (!signal.aborted) setBusy(false);
    },
    [begin, updateTurn],
  );

  const reconnect = useCallback(
    (turn: Turn) => {
      const responseId = turn.view?.responseId;
      if (!responseId) return;
      updateTurn(turn.id, { error: undefined });
      run(turn.id, (onUpdate, signal) =>
        watchReply(responseId, onUpdate, signal),
      );
    },
    [run, updateTurn],
  );

  // After a refresh, bring the thread back and pick up any unfinished reply.
  useEffect(() => {
    const saved = loadThread();
    const last = saved.at(-1);
    if (last && !last.view && !last.error) {
      last.error =
        "The page closed before fal confirmed this request. It may still be running, and sending it again could charge you twice.";
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't read this tab's storage, so it has to load after the first render
    setTurns(saved);
    // A question may have been answered or expired since, so check it too.
    if (last && isOpen(last)) reconnect(last);
    return () => active.current?.abort();
  }, [reconnect]);

  useEffect(() => {
    if (turns.length > 0) saveThread(turns);
  }, [turns]);

  const current = turns.at(-1);
  const waiting = current?.view?.state === "needs_input";
  // Until fal accepts the request there is no ID, so nothing to stop yet.
  const stoppableId = busy || waiting ? current?.view?.responseId : undefined;
  // Leaving before then would lose track of a request that may cost money.
  const canLeave = !busy || current?.view !== undefined;

  function send(prompt: string, attachments: Attachment[], model: string) {
    const id = crypto.randomUUID();
    const title = turns[0]?.prompt ?? prompt;
    let remembered = false;

    setTurns((all) => [
      ...all,
      { id, prompt, attachments, model, startedAt: Date.now() },
    ]);
    run(id, (onUpdate, signal) =>
      sendRequest(
        prompt,
        attachments,
        model,
        turns.findLast((turn) => turn.view)?.view?.conversationId,
        (view) => {
          if (!remembered) rememberConversation(view.conversationId, title);
          remembered = true;
          onUpdate(view);
        },
        signal,
      ),
    );
  }

  /** Sends a failed or stopped request again, as a new paid request. */
  function resend(turn: Turn) {
    // Without a reply there is nothing to keep, so replace the old attempt.
    if (!turn.view) {
      setTurns((all) => all.filter((other) => other.id !== turn.id));
    }
    send(turn.prompt, turn.attachments ?? [], turn.model ?? "");
  }

  function answer(turn: Turn, requestId: string, saved: SavedAnswer) {
    const responseId = turn.view?.responseId;
    if (!responseId || busy) return;

    updateTurn(turn.id, {
      error: undefined,
      answers: { ...turn.answers, [requestId]: saved },
    });
    run(turn.id, (onUpdate, signal) =>
      sendAnswer(responseId, requestId, saved.answer, onUpdate, signal),
    );
  }

  async function stop() {
    if (!stoppableId || !current) return;
    const signal = active.current?.signal;
    setStopState("stopping");
    try {
      await stopReply(stoppableId);
    } catch {
      if (!signal?.aborted) setStopState("failed");
      return;
    }
    // Nothing follows a reply while it waits for an answer, so start again.
    if (!busy && !signal?.aborted) reconnect(current);
  }

  function leave() {
    const signal = begin();
    clearThread();
    setTurns([]);
    setBusy(false);
    setStopState("idle");
    setOpening(undefined);
    return signal;
  }

  /** Opens a past conversation. Work in the one left behind carries on. */
  async function open(id: string) {
    const signal = leave();
    setOpening({ id });
    try {
      const loaded = await fetchConversation(id, signal);
      if (signal.aborted) return;
      setOpening(undefined);
      setTurns(loaded);
      const last = loaded.at(-1);
      if (last && isOpen(last)) reconnect(last);
    } catch (error) {
      if (signal.aborted) return;
      setOpening({
        id,
        problem: {
          message:
            error instanceof Error
              ? error.message
              : "This conversation couldn't be opened.",
          gone: error instanceof ConversationGoneError,
        },
      });
    }
  }

  return {
    turns,
    busy,
    waiting,
    opening,
    canLeave,
    stopState,
    conversationId:
      opening?.id ??
      turns.findLast((turn) => turn.view)?.view?.conversationId,
    send,
    resend,
    answer,
    reconnect,
    open,
    startNew: () => void leave(),
    stop: stoppableId && stopState !== "stopping" ? stop : undefined,
  };
}

/** True while fal is still working on this turn or waiting for an answer. */
export function isOpen(turn: Turn) {
  return turn.view?.state === "working" || turn.view?.state === "needs_input";
}
