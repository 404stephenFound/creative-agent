"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";

export function Composer({
  busy,
  waiting,
  placeholder,
  notice,
  onSend,
  onStop,
}: {
  busy: boolean;
  /** The agent has asked something, so the next message would be ignored. */
  waiting: boolean;
  placeholder: string;
  notice?: string;
  onSend: (prompt: string) => void;
  /** Missing while there is nothing that can be stopped. */
  onStop?: () => void;
}) {
  const [text, setText] = useState("");
  const canSend = !busy && !waiting && text.trim() !== "";

  function submit() {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent) {
    // Enter sends and Shift+Enter adds a line. While composing (for example,
    // typing Japanese), Enter only confirms the word.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="sticky bottom-0 bg-lightbox pb-5">
      {notice && (
        <p role="alert" className="pb-2 text-alarm">
          {notice}
        </p>
      )}
      <div className="flex items-end gap-2 rounded-2xl border-2 border-ink bg-white p-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-cobalt">
        <textarea
          aria-label="Describe an image or video"
          autoFocus
          rows={1}
          maxLength={10_000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="field-sizing-content max-h-48 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base leading-6 outline-none placeholder:text-ink-soft"
        />
        {busy || waiting ? (
          <button
            type="button"
            onClick={onStop}
            disabled={!onStop}
            className="h-11 w-20 shrink-0 rounded-lg border-2 border-ink font-semibold hover:bg-ink hover:text-white disabled:border-transparent disabled:bg-ink/15 disabled:text-ink-soft"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            className="h-11 w-20 shrink-0 rounded-lg bg-ink font-semibold text-white hover:bg-cobalt disabled:bg-ink/15 disabled:text-ink-soft"
          >
            Send
          </button>
        )}
      </div>
    </form>
  );
}
