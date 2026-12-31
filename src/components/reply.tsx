"use client";

import { useEffect, useState } from "react";
import type { SavedAnswer, Turn, TurnBlock } from "@/lib/turn";
import { Request } from "./request";

/** The agent's side of one turn: its text, tasks, media and questions. */
export function Reply({
  turn,
  busy,
  stopping,
  onAnswer,
  onResend,
  onReconnect,
}: {
  turn: Turn;
  busy: boolean;
  stopping: boolean;
  onAnswer: (requestId: string, answer: SavedAnswer) => void;
  onResend?: () => void;
  onReconnect?: () => void;
}) {
  const { view, error } = turn;
  const working = !error && (!view || view.state === "working");
  const waiting = view?.state === "needs_input";
  const resend = waiting ? view.resend : undefined;
  const unsent = resend && turn.answers?.[resend.requestId];
  const problem = error ?? view?.error ?? resend?.message;
  const activity = stopping
    ? "Stopping"
    : (view?.activity ?? "Sending your request");

  // Once a reply ends, a task that never finished is no longer running.
  const blocks = view?.blocks.filter(
    (block) => block.type !== "task" || working,
  );

  return (
    <div className="flex flex-col gap-5">
      {blocks?.map((block) =>
        block.type === "request" ? (
          <Request
            key={block.id}
            block={block}
            saved={turn.answers?.[block.id]}
            // An answer fal already saved is sent again, not written again.
            open={waiting && !unsent}
            disabled={busy}
            onAnswer={(answer) => onAnswer(block.id, answer)}
          />
        ) : (
          <Block key={block.id} block={block} />
        ),
      )}

      <div className={working ? "flex items-center gap-2.5" : "sr-only"}>
        {working && (
          <span className="size-2.5 shrink-0 bg-cobalt motion-safe:animate-pulse" />
        )}
        <p role="status" className="text-ink-soft">
          {working
            ? activity
            : !problem &&
              (waiting ? "Waiting for your answer" : "Reply finished")}
        </p>
        {working && turn.startedAt && <Elapsed since={turn.startedAt} />}
      </div>

      {view?.state === "cancelled" && (
        <p className="text-ink-soft">
          Stopped. fal may still charge for work it had already started.
        </p>
      )}
      {problem && <Problem text={problem} />}
      {resend && unsent && !error && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAnswer(resend.requestId, unsent)}
          className={RECOVERY_BUTTON}
        >
          Send answer again
        </button>
      )}
      {onResend && (
        <button type="button" onClick={onResend} className={RECOVERY_BUTTON}>
          Send again
        </button>
      )}
      {error && onReconnect && (
        <button type="button" onClick={onReconnect} className={RECOVERY_BUTTON}>
          Check again
        </button>
      )}
    </div>
  );
}

const RECOVERY_BUTTON =
  "h-11 self-start rounded-lg border-2 border-ink px-4 font-semibold hover:bg-ink hover:text-white";

/** Counts up while a reply is running, so a slow video doesn't look stuck. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return (
    // Hidden from screen readers, which would announce it every second.
    <span aria-hidden className="text-ink-soft tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

function Task({ block }: { block: Extract<TurnBlock, { type: "task" }> }) {
  const percent =
    block.progress === undefined ? null : Math.round(block.progress * 100);

  return (
    <div className="w-full max-w-md bg-white p-4">
      <div className="flex justify-between gap-4">
        <p className="font-semibold [overflow-wrap:anywhere]">{block.name}</p>
        {percent !== null && <p className="tabular-nums">{percent}%</p>}
      </div>
      <p className="mt-0.5 text-ink-soft">
        {block.message ?? (block.waiting ? "Waiting to start" : "In progress")}
      </p>
      {percent !== null && (
        <div
          role="progressbar"
          aria-label={block.name}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3 h-2 bg-ink/15"
        >
          <div
            className="h-full bg-cobalt motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
    </div>
  );
}

function Block({
  block,
}: {
  block: Exclude<TurnBlock, { type: "request" }>;
}) {
  switch (block.type) {
    case "text":
      return (
        <p className="max-w-[68ch] text-[1.0625rem] leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">
          {block.text}
        </p>
      );
    case "media":
      return <Media block={block} />;
    case "task":
      return <Task block={block} />;
    case "problem":
      return <Problem text={block.text} />;
  }
}

function Media({ block }: { block: Extract<TurnBlock, { type: "media" }> }) {
  return (
    <figure className="flex flex-col items-start gap-2">
      {block.kind === "image" && (
        // fal has already sized the image and its hosts can vary, so next/image
        // would add configuration without a benefit here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={block.url}
          alt="Generated image"
          className="max-h-[70vh] max-w-full bg-ink/10"
        />
      )}
      {block.kind === "video" && (
        <video
          src={block.url}
          controls
          playsInline
          preload="metadata"
          aria-label="Generated video"
          className="max-h-[70vh] max-w-full bg-ink"
        />
      )}
      {block.kind === "audio" && (
        <audio
          src={block.url}
          controls
          aria-label="Generated audio"
          className="w-full max-w-md"
        />
      )}
      <figcaption>
        <a
          href={block.url}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-cobalt underline underline-offset-4"
        >
          Open {block.kind} in a new tab
        </a>
      </figcaption>
    </figure>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <p
      role="alert"
      className="max-w-[68ch] border-l-4 border-alarm pl-3.5 leading-7 [overflow-wrap:anywhere]"
    >
      {text}
    </p>
  );
}
