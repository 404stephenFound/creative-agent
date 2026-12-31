"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { forgetConversation, useHistory } from "@/lib/history";
import type { Turn } from "@/lib/turn";
import { getVersions, type Version } from "@/lib/versions";
import { Canvas } from "./canvas";
import { Composer } from "./composer";
import { HistoryList } from "./history-list";
import { MediaActions, Picture, Thumbnail } from "./media";
import { Reply } from "./reply";
import { SentAttachments } from "./sent-attachments";
import { useAttachments } from "./use-attachments";
import { isOpen, useThread } from "./use-thread";

export function Chat() {
  const thread = useThread();
  const history = useHistory();
  const contentRef = useRef<HTMLElement>(null);
  const historyRef = useRef<HTMLDialogElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const attachments = useAttachments();
  const keepAtEnd = useKeepAtEnd(contentRef);
  // The count is kept so that a new picture takes over from an older choice.
  const [choice, setChoice] = useState<{ id: string; count: number }>();

  const { turns, busy, waiting, opening } = thread;
  const current = turns.at(-1);
  const empty = turns.length === 0 && !opening;
  const hasHistory = history.length > 0;

  const versions = getVersions(turns);
  const selected =
    (choice?.count === versions.length &&
      versions.find((version) => version.id === choice.id)) ||
    versions.at(-1);

  function select(version: Version) {
    setChoice({ id: version.id, count: versions.length });
  }

  function edit(version: Version) {
    attachments.addImage(version.url);
    textRef.current?.focus();
  }

  /** Asks for the same thing again, which makes a new paid picture. */
  function tryAnother(version: Version) {
    keepAtEnd();
    thread.resend(version.turn);
  }
  const onAgain = busy || waiting ? undefined : tryAnother;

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
    <div
      className={
        !empty
          ? "lg:grid lg:grid-cols-[27rem_minmax(0,1fr)]"
          : hasHistory
            ? "lg:grid lg:grid-cols-[17rem_1fr]"
            : ""
      }
    >
      {hasHistory && (
        <>
          {empty && (
            <aside className="sticky top-0 hidden h-dvh overflow-y-auto bg-ink/5 lg:block">
              {historyList}
            </aside>
          )}
          <dialog
            ref={historyRef}
            aria-label="Conversations"
            // The dialog fills its own area, so this is a click outside it.
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                event.currentTarget.close();
              }
            }}
            className="m-0 h-dvh max-h-none w-80 max-w-[85vw] overflow-y-auto bg-lightbox text-ink backdrop:bg-ink/50"
          >
            {historyList}
          </dialog>
        </>
      )}

      <div
        className={`mx-auto flex min-h-dvh w-full max-w-3xl min-w-0 flex-col bg-lightbox px-4 sm:px-6 ${empty ? "" : "lg:bg-white"}`}
      >
        {(!empty || hasHistory) && (
          <header
            className={`flex justify-between pt-3 ${empty ? "lg:hidden" : ""}`}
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
          className={`flex flex-1 flex-col ${empty ? "justify-center py-8" : "gap-12 pt-4 pb-10"}`}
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
              <h2 className="self-start bg-tape px-3.5 py-2 text-lg leading-snug lg:text-base font-medium break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                {turn.prompt}
              </h2>
              {turn.attachments && turn.attachments.length > 0 && (
                <SentAttachments items={turn.attachments} />
              )}
              <Reply
                turn={turn}
                busy={busy}
                stopping={turn === current && thread.stopState === "stopping"}
                renderMedia={(blockId) => {
                  const version = versions.find(
                    ({ id }) => id === `${turn.id}:${blockId}`,
                  );
                  return (
                    version && (
                      <>
                        <div className="hidden lg:block">
                          <Thumbnail
                            version={version}
                            label="Show on the canvas"
                            selected={version.id === selected?.id}
                            onSelect={() => select(version)}
                          />
                        </div>
                        <div className="flex flex-col items-start gap-3 lg:hidden">
                          <Picture
                            version={version}
                            className="max-h-[70vh] max-w-full"
                          />
                          <MediaActions
                            version={version}
                            onEdit={() => edit(version)}
                            onAgain={onAgain && (() => onAgain(version))}
                          />
                        </div>
                      </>
                    )
                  );
                }}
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
          attachments={attachments}
          textRef={textRef}
          onSend={(prompt, files, model) => {
            keepAtEnd();
            thread.send(prompt, files, model);
          }}
          onStop={thread.stop}
        />
      </div>

      {!empty && (
        <Canvas
          versions={versions}
          selected={selected}
          working={busy}
          onSelect={select}
          onEdit={edit}
          onAgain={onAgain}
        />
      )}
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
    let lastY = window.scrollY;
    const onScroll = () => {
      const distance = page.scrollHeight - window.scrollY - window.innerHeight;
      // The page can also grow between scrolling and this event, so being far
      // from the end only counts if the user moved up.
      if (distance < 160) following.current = true;
      else if (window.scrollY < lastY) following.current = false;
      lastY = window.scrollY;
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
