import type { AgentAnswer, AgentInputRequest } from "@fal-ai/client";
import type { Attachment } from "./attachment";

/** One request from the user and the agent's reply to it. */
export type Turn = {
  id: string;
  prompt: string;
  attachments?: Attachment[];
  /** The image model the user chose. Empty means the agent chooses. */
  model?: string;
  /** Missing when the turn was loaded from history. */
  startedAt?: number;
  view?: TurnView;
  error?: string;
  /** What the user answered, by request ID. */
  answers?: Record<string, SavedAnswer>;
};

export type SavedAnswer = {
  answer: Answer;
  /** The answer in words, one line per question, to show in the thread. */
  summary: string[];
};

/**
 * What the browser needs to draw one agent reply. The server converts fal's
 * response into this, so the page never depends on fal's own data shape.
 */
export type TurnView = {
  /**
   * Identifies this reply, so we can reconnect to it or stop it. Both IDs are
   * signed by the server (see signed-id.ts), and the page only passes them on.
   */
  responseId: string;
  conversationId: string;
  state: "working" | "needs_input" | "done" | "failed" | "cancelled";
  /** What the agent is doing right now. Only set while working. */
  activity?: string;
  blocks: TurnBlock[];
  error?: string;
  /** fal saved an answer but could not continue, so it must be sent again. */
  resend?: { requestId: string; message: string };
};

export type TurnBlock =
  | { type: "text"; id: string; text: string }
  | { type: "media"; id: string; kind: MediaKind; url: string }
  | {
      type: "task";
      id: string;
      name: string;
      waiting: boolean;
      message?: string;
      /** From 0 to 1. Missing when fal does not report a total. */
      progress?: number;
    }
  | RequestBlock
  | { type: "problem"; id: string; text: string };

/** Something the agent needs from the user before it can continue. */
export type RequestBlock = {
  type: "request";
  id: string;
  prompt: string;
  status: AgentInputRequest["status"];
  /** Empty for an approval, which only needs a yes or no. */
  questions: Question[];
  /** The decisions fal accepts. Empty for questions. */
  decisions: Array<"approve" | "reject">;
};

export type Question = {
  id: string;
  text: string;
  multiple: boolean;
  allowText: boolean;
  options: Array<{ id: string; label: string; description?: string }>;
};

export type Answer = AgentAnswer;

export type MediaKind = "image" | "video" | "audio" | "file";

/** One line of the /api/chat response, sent as JSON followed by a newline. */
export type ChatEvent =
  | { type: "update"; turn: TurnView }
  | { type: "error"; message: string };

/** Puts an answer into words, one line per question. */
export function summarizeAnswer(
  questions: Question[],
  answer: Answer,
): string[] {
  if (answer.kind === "approval") {
    return [answer.decision === "approve" ? "Approved" : "Declined"];
  }
  return questions.map((question) => {
    const given = answer.answers.find(
      (item) => item.question_id === question.id,
    );
    const labels = question.options
      .filter((option) => given?.selected_option_ids.includes(option.id))
      .map((option) => option.label);
    return [...labels, given?.text].filter(Boolean).join(", ");
  });
}
