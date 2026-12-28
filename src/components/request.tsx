"use client";

import { useState, type FormEvent } from "react";
import type { SavedAnswer } from "@/lib/saved-thread";
import type { Question, RequestBlock } from "@/lib/turn";

type RequestProps = {
  block: RequestBlock;
  saved?: SavedAnswer;
  /** False when this can no longer be answered, such as after stopping. */
  open: boolean;
  disabled: boolean;
  onAnswer: (answer: SavedAnswer) => void;
};

/** A question or approval from the agent, and the user's answer to it. */
export function Request({
  block,
  saved,
  open,
  disabled,
  onAnswer,
}: RequestProps) {
  if (!open || block.status !== "pending") {
    return <ClosedRequest block={block} saved={saved} />;
  }
  if (block.questions.length === 0) {
    return (
      <ApprovalForm block={block} disabled={disabled} onAnswer={onAnswer} />
    );
  }
  return <QuestionForm block={block} disabled={disabled} onAnswer={onAnswer} />;
}

function ClosedRequest({
  block,
  saved,
}: {
  block: RequestBlock;
  saved?: SavedAnswer;
}) {
  const texts =
    block.questions.length > 0
      ? block.questions.map((question) => question.text)
      : [block.prompt];
  const answered = block.status === "answered" || block.status === "rejected";

  return (
    <dl className="flex flex-col gap-3">
      {texts.map((text, index) => (
        <div key={index}>
          <dt className="font-semibold">{text}</dt>
          <dd className="text-ink-soft [overflow-wrap:anywhere]">
            {answered
              ? (saved?.summary[index] ?? "Answered")
              : block.status === "expired"
                ? "This expired before it was answered."
                : "Not answered"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type FormProps = Pick<RequestProps, "block" | "disabled" | "onAnswer">;

function ApprovalForm({ block, disabled, onAnswer }: FormProps) {
  const decide = (decision: "approve" | "reject") =>
    onAnswer({
      answer: { kind: "approval", decision },
      summary: [decision === "approve" ? "Approved" : "Declined"],
    });

  return (
    <div className="w-full max-w-xl bg-white p-4">
      <p className="font-semibold [overflow-wrap:anywhere]">{block.prompt}</p>
      <p className="mt-0.5 text-ink-soft">
        Approving lets the agent go ahead, which can use your fal credit.
      </p>
      <div className="mt-4 flex gap-3">
        {block.decisions.includes("approve") && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => decide("approve")}
            className={PRIMARY_BUTTON}
          >
            Approve
          </button>
        )}
        {block.decisions.includes("reject") && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => decide("reject")}
            className="h-11 rounded-lg border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-white disabled:border-ink/15 disabled:bg-transparent disabled:text-ink-soft"
          >
            Decline
          </button>
        )}
      </div>
    </div>
  );
}

/** What the user has picked and typed for one question. */
type Draft = { optionIds: string[]; text: string };

const EMPTY_DRAFT: Draft = { optionIds: [], text: "" };

function QuestionForm({ block, disabled, onAnswer }: FormProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const getDraft = (question: Question) => drafts[question.id] ?? EMPTY_DRAFT;

  const complete = block.questions.every((question) => {
    const draft = getDraft(question);
    return draft.optionIds.length > 0 || draft.text.trim() !== "";
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!complete || disabled) return;
    onAnswer({
      answer: {
        kind: "answers",
        answers: block.questions.map((question) => {
          const { optionIds, text } = getDraft(question);
          return {
            question_id: question.id,
            selected_option_ids: optionIds,
            text: text.trim() || undefined,
          };
        }),
      },
      summary: block.questions.map((question) => {
        const { optionIds, text } = getDraft(question);
        const labels = question.options
          .filter((option) => optionIds.includes(option.id))
          .map((option) => option.label);
        return [...labels, text.trim()].filter(Boolean).join(", ");
      }),
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-xl flex-col gap-6 bg-white p-4"
    >
      {block.questions.map((question) => (
        <QuestionField
          key={question.id}
          question={question}
          name={`${block.id}:${question.id}`}
          draft={getDraft(question)}
          disabled={disabled}
          onChange={(draft) =>
            setDrafts((all) => ({ ...all, [question.id]: draft }))
          }
        />
      ))}
      <button
        type="submit"
        disabled={!complete || disabled}
        className={`${PRIMARY_BUTTON} self-start`}
      >
        Send answer
      </button>
    </form>
  );
}

function QuestionField({
  question,
  name,
  draft,
  disabled,
  onChange,
}: {
  question: Question;
  name: string;
  draft: Draft;
  disabled: boolean;
  onChange: (draft: Draft) => void;
}) {
  function toggle(optionId: string, checked: boolean) {
    const others = question.multiple
      ? draft.optionIds.filter((id) => id !== optionId)
      : [];
    onChange({
      ...draft,
      optionIds: checked ? [...others, optionId] : others,
    });
  }

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 font-semibold [overflow-wrap:anywhere]">
        {question.text}
        {question.multiple && (
          <span className="font-normal text-ink-soft"> Pick any that fit.</span>
        )}
      </legend>
      {question.options.map((option) => (
        <label
          key={option.id}
          className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border-2 border-ink/20 px-3 py-2 has-checked:border-cobalt has-checked:bg-cobalt/5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cobalt"
        >
          <input
            type={question.multiple ? "checkbox" : "radio"}
            name={name}
            checked={draft.optionIds.includes(option.id)}
            onChange={(event) => toggle(option.id, event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-cobalt outline-none"
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {option.label}
            {option.description && (
              <span className="block text-sm text-ink-soft">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
      {question.allowText && (
        <label className="mt-1 flex flex-col gap-1.5">
          <span className="text-sm text-ink-soft">
            {question.options.length > 0
              ? "Add your own words (optional)"
              : "Your answer"}
          </span>
          <input
            type="text"
            maxLength={2000}
            value={draft.text}
            onChange={(event) =>
              onChange({ ...draft, text: event.target.value })
            }
            className="h-11 rounded-lg border-2 border-ink/50 px-3 outline-none focus:border-cobalt"
          />
        </label>
      )}
    </fieldset>
  );
}

const PRIMARY_BUTTON =
  "h-11 rounded-lg bg-ink px-5 font-semibold text-white hover:bg-cobalt disabled:bg-ink/15 disabled:text-ink-soft";
