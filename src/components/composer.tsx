"use client";

import {
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { ACCEPTED_TYPES, type Attachment } from "@/lib/attachment";
import { MODEL_OPTIONS } from "@/lib/models";
import { Examples, type Example } from "./examples";
import {
  useFileDrop,
  type DraftAttachment,
  type useAttachments,
} from "./use-attachments";

export function Composer({
  busy,
  waiting,
  placeholder,
  notice,
  showExamples,
  attachments,
  textRef,
  onSend,
  onStop,
}: {
  busy: boolean;
  /** The agent has asked something, so the next message would be ignored. */
  waiting: boolean;
  placeholder: string;
  notice?: string;
  showExamples: boolean;
  attachments: ReturnType<typeof useAttachments>;
  textRef: RefObject<HTMLTextAreaElement | null>;
  onSend: (prompt: string, attachments: Attachment[], model: string) => void;
  /** Missing while there is nothing that can be stopped. */
  onStop?: () => void;
}) {
  const [text, setText] = useState("");
  const [model, setModel] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const dragging = useFileDrop(attachments.addFiles);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSend =
    !busy && !waiting && text.trim() !== "" && attachments.ready;
  const problem = notice ?? attachments.notice;

  function submit() {
    if (!canSend) return;
    onSend(text.trim(), attachments.take(), model);
    setText("");
    setAddingLink(false);
  }

  function pickExample(example: Example) {
    setText(example.prompt);
    textRef.current?.focus();
    if (example.needsFile) fileInputRef.current?.click();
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

  function handlePaste(event: ClipboardEvent) {
    // Copied text can include a picture of itself, so prefer the text.
    const { files, types } = event.clipboardData;
    if (files.length === 0 || types.includes("text/plain")) return;
    event.preventDefault();
    attachments.addFiles([...files]);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="sticky bottom-0 -mx-4 bg-inherit px-4 pb-5 sm:-mx-6 sm:px-6"
    >
      {showExamples && <Examples onPick={pickExample} />}
      {problem && (
        <p role="alert" className="pb-2 text-alarm [overflow-wrap:anywhere]">
          {problem}
        </p>
      )}
      <div
        className={`rounded-2xl border-2 border-ink p-2 has-[textarea:focus]:outline-3 has-[textarea:focus]:outline-offset-2 has-[textarea:focus]:outline-cobalt ${dragging ? "bg-tape" : "bg-white"}`}
      >
        {attachments.items.length > 0 && (
          <ul
            aria-label="Attachments"
            className="flex max-h-44 flex-wrap gap-2 overflow-y-auto p-1 pb-2"
          >
            {attachments.items.map((item) => (
              <DraftItem
                key={item.id}
                item={item}
                onRetry={() => attachments.retry(item)}
                onRemove={() => attachments.remove(item.id)}
              />
            ))}
          </ul>
        )}
        <textarea
          ref={textRef}
          aria-label="Describe an image or video"
          autoFocus
          rows={1}
          maxLength={10_000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={dragging ? "Drop to attach" : placeholder}
          className="field-sizing-content block max-h-48 min-h-11 w-full resize-none bg-transparent px-2.5 py-2.5 text-base leading-6 outline-none placeholder:text-ink-soft"
        />
        {addingLink && (
          <LinkField
            onAdd={attachments.addLink}
            onClose={() => setAddingLink(false)}
          />
        )}
        <div className="flex items-end gap-1">
          <div className="flex min-w-0 flex-wrap gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              accept={ACCEPTED_TYPES.join(",")}
              onChange={(event) => {
                attachments.addFiles([...(event.target.files ?? [])]);
                // Lets the same file be chosen again after it is removed.
                event.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={TOOL_BUTTON}
            >
              Add file
            </button>
            <button
              type="button"
              aria-expanded={addingLink}
              onClick={() => setAddingLink((open) => !open)}
              className={TOOL_BUTTON}
            >
              Add link
            </button>
            <select
              aria-label="Image model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              className={`${TOOL_BUTTON} max-w-full bg-transparent`}
            >
              {MODEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {busy || waiting ? (
            <button
              type="button"
              onClick={onStop}
              disabled={!onStop}
              className="ml-auto h-11 w-20 shrink-0 rounded-lg border-2 border-ink font-semibold hover:bg-ink hover:text-white disabled:border-transparent disabled:bg-ink/15 disabled:text-ink-soft"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="ml-auto h-11 w-20 shrink-0 rounded-lg bg-ink font-semibold text-white hover:bg-cobalt disabled:bg-ink/15 disabled:text-ink-soft"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

const TOOL_BUTTON =
  "h-11 rounded-lg px-2.5 font-medium text-cobalt hover:bg-cobalt/10";

function DraftItem({
  item,
  onRetry,
  onRemove,
}: {
  item: DraftAttachment;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const status = item.error
    ? item.error
    : item.url
      ? { image: "Image", video: "Video", link: "Link" }[item.kind]
      : "Uploading";

  return (
    <li className="flex max-w-full items-center gap-3 rounded-lg bg-lightbox p-1.5 pl-2.5">
      {item.preview && (
        // A local preview, so next/image has nothing to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.preview}
          alt=""
          className="-ml-1 size-10 shrink-0 rounded object-cover"
        />
      )}
      <div className="min-w-0 text-sm">
        <p className="max-w-52 truncate font-medium">{item.name}</p>
        <p
          role="status"
          className={`max-w-64 ${item.error ? "text-alarm" : "text-ink-soft"}`}
        >
          {status}
        </p>
      </div>
      {item.error && (
        <button
          type="button"
          onClick={onRetry}
          className="h-9 rounded px-2 text-sm font-medium text-cobalt hover:bg-cobalt/10"
        >
          Retry
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${item.name}`}
        className="h-9 rounded px-2 text-sm font-medium text-cobalt hover:bg-cobalt/10"
      >
        Remove
      </button>
    </li>
  );
}

function LinkField({
  onAdd,
  onClose,
}: {
  onAdd: (text: string) => boolean;
  onClose: () => void;
}) {
  const [link, setLink] = useState("");

  function add() {
    if (onAdd(link)) onClose();
  }

  return (
    <div className="flex gap-2 px-1 pb-2">
      <input
        type="text"
        inputMode="url"
        autoFocus
        aria-label="Link to an image, video or page"
        placeholder="Link to an image, video or page"
        value={link}
        onChange={(event) => setLink(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
          if (event.key !== "Enter") return;
          // This sits inside the message form, which Enter would send.
          event.preventDefault();
          add();
        }}
        className="h-11 min-w-0 flex-1 rounded-lg border-2 border-ink/50 px-3 outline-none placeholder:text-ink-soft focus:border-cobalt"
      />
      <button
        type="button"
        onClick={add}
        disabled={link.trim() === ""}
        className="h-11 shrink-0 rounded-lg border-2 border-ink px-4 font-semibold hover:bg-ink hover:text-white disabled:border-transparent disabled:bg-ink/15 disabled:text-ink-soft"
      >
        Add
      </button>
    </div>
  );
}
