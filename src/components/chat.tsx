"use client";

import { useCallback, useEffect, useRef } from "react";
import { forgetConversation, useHistory } from "@/lib/history";
import type { Turn } from "@/lib/turn";
import { Composer } from "./composer";
import { HistoryList } from "./history-list";
import { Reply } from "./reply";
import { SentAttachments } from "./sent-attachments";
import { isOpen, useThread } from "./use-thread";

export function Chat() {
  const thread = useThread();
  const history = useHistory();
  const contentRef = useRef<HTMLElement>(null);
  const historyRef = useRef<HTMLDialogElement>(null);
  const keepAtEnd = useKeepAtEnd(contentRef);

  const { turns, busy, waiting, opening } = thread;
  const current = turns.at(-1);
  const empty = turns.length === 0 && !opening;
  const hasHistory = history.length > 0;

  const historyList = (
    <HistoryList
      entries={history}
      currentId={thread.conversationId}
      disabled={!thread.canLeave}
      onOpen={(id) => {
        historyRef.current?.close();
        keepAtEnd();
        thread.open(id);
      }}
      onNew={() => {
        historyRef.current?.close();
        thread.startNew();
      }}
    />
  );

  return (
    <div className={hasHistory ? "lg:grid lg:grid-cols-[17rem_1fr]" : ""}>
      {hasHistory && (
        <>
          <aside className="sticky top-0 hidden h-dvh overflow-y-auto bg-ink/5 lg:block">
            {historyList}
          </aside>
          <dialog
            ref={historyRef}
            aria-label="Conversations"
            // The dialog fills its own area, so this is a click outside it.
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                event.currentTarget.close();
              }
            }}
            className="m-0 h-dvh max-h-none w-80 max-w-[85vw] overflow-y-auto bg-lightbox text-ink backdrop:bg-ink/50 lg:hidden"
          >
            {historyList}
          </dialog>
        </>
      )}

      <div className="mx-auto flex min-h-dvh w-full max-w-3xl min-w-0 flex-col px-4 sm:px-6">
        {(!empty || hasHistory) && (
          <header
            className={`flex justify-between pt-3 ${hasHistory ? "lg:hidden" : ""}`}
          >
            <button
              type="button"
              onClick={() => historyRef.current?.showModal()}
              className={`${HEADER_BUTTON} ${hasHistory ? "" : "invisible"}`}
            >
              History
            </button>
            {!empty && (
              <button
                type="button"
                onClick={thread.startNew}
                disabled={!thread.canLeave}
                className={HEADER_BUTTON}
              >
                New chat
              </button>
            )}
          </header>
        )}

        <main
          ref={contentRef}
          className={`flex flex-1 flex-col ${empty ? "justify-center py-8" : "gap-12 pt-4 pb-10 lg:pt-8"}`}
        >
          {empty && (
            <>
              <h1 className="max-w-[14ch] text-5xl leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl">
                What do you want to see?
              </h1>
              <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-soft">
                Describe an image or a video, or add your own to edit. The
                agent makes it, and you can keep asking for changes.
              </p>
            </>
          )}
          {opening && (
            <OpeningNotice
              problem={opening.problem}
              onRetry={() => thread.open(opening.id)}
              onForget={() => {
                forgetConversation(opening.id);
                thread.startNew();
              }}
            />
          )}
          {turns.map((turn) => (
            <article key={turn.id} className="flex flex-col gap-5">
              <h2 className="self-start bg-tape px-3.5 py-2 text-lg leading-snug font-medium break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                {turn.prompt}
              </h2>
              {turn.attachments && turn.attachments.length > 0 && (
                <SentAttachments items={turn.attachments} />
              )}
              <Reply
                turn={turn}
                busy={busy}
                stopping={turn === current && thread.stopState === "stopping"}
                onAnswer={(requestId, saved) => {
                  keepAtEnd();
                  thread.answer(turn, requestId, saved);
                }}
                onResend={
                  turn === current && !busy && canResend(turn)
                    ? () => {
                        keepAtEnd();
                        thread.resend(turn);
                      }
                    : undefined
                }
                onReconnect={
                  turn === current && isOpen(turn)
                    ? () => thread.reconnect(turn)
                    : undefined
                }
              />
            </article>
          ))}
        </main>

        <Composer
          busy={busy}
          waiting={waiting || opening !== undefined}
          placeholder={
            opening
              ? "Open or start a conversation to continue"
              : empty
                ? "A ceramic mug on wet slate, early light"
                : waiting && !busy
                  ? "Answer above to continue"
                  : "Ask for a change, or something new"
          }
          notice={
            (busy || waiting) && thread.stopState === "failed"
              ? "This couldn't be stopped. Try again."
              : undefined
          }
          showExamples={empty}
          onSend={(prompt, attachments, model) => {
            keepAtEnd();
            thread.send(prompt, attachments, model);
          }}
          onStop={thread.stop}
        />
      </div>
    </div>
  );
}

/** True when a request ended without a result and can't carry on by itself. */
function canResend({ view, error }: Turn) {
  if (!view) return error !== undefined;
  return view.state === "failed" || view.state === "cancelled";
}

const HEADER_BUTTON =
  "min-h-11 px-2 font-medium text-cobalt underline underline-offset-4 disabled:text-ink-soft disabled:no-underline";

function OpeningNotice({
  problem,
  onRetry,
  onForget,
}: {
  problem?: { message: string; gone: boolean };
  onRetry: () => void;
  onForget: () => void;
}) {
  if (!problem) {
    return (
      <p role="status" className="flex items-center gap-2.5 text-ink-soft">
        <span className="size-2.5 bg-cobalt motion-safe:animate-pulse" />
        Opening conversation
      </p>
    );
  }
  return (
    <div className="flex flex-col items-start gap-5">
      <p role="alert" className="border-l-4 border-alarm pl-3.5 leading-7">
        {problem.message}
      </p>
      <button
        type="button"
        onClick={problem.gone ? onForget : onRetry}
        className="h-11 rounded-lg border-2 border-ink px-4 font-semibold hover:bg-ink hover:text-white"
      >
        {problem.gone ? "Remove from history" : "Try again"}
      </button>
    </div>
  );
}

/**
 * Follows the reply as it grows, unless the user has scrolled up to read.
 * Returns a function that jumps back to following it.
 */
function useKeepAtEnd(contentRef: React.RefObject<HTMLElement | null>) {
  const following = useRef(true);

  // Watching the size, not the turns, also covers media that loads late.
  useEffect(() => {
    const page = document.documentElement;
    const onScroll = () => {
      const distance = page.scrollHeight - window.scrollY - window.innerHeight;
      following.current = distance < 160;
    };
    const observer = new ResizeObserver(() => {
      if (following.current) window.scrollTo({ top: page.scrollHeight });
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    if (contentRef.current) observer.observe(contentRef.current);
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [contentRef]);

  return useCallback(() => {
    following.current = true;
  }, []);
}
