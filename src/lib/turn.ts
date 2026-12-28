import type {
  AgentAnswer,
  AgentArtifact,
  AgentInputRequest,
  AgentResponseView,
} from "@fal-ai/client";

/**
 * What the browser needs to draw one agent reply. The server converts fal's
 * response into this, so the page never depends on fal's own data shape.
 */
export type TurnView = {
  /** Identifies this reply on fal, so we can reconnect to it or stop it. */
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

export function toTurnView(response: AgentResponseView): TurnView {
  const state = getState(response);
  return {
    responseId: response.id,
    conversationId: response.fal.conversation_id,
    state,
    activity: state === "working" ? getActivity(response) : undefined,
    blocks: getBlocks(response),
    error:
      state === "failed"
        ? (response.error?.message ?? "The agent stopped before finishing.")
        : undefined,
    resend: response.fal.pending_submission && {
      requestId: response.fal.pending_submission.input_request_id,
      message: response.fal.pending_submission.error.message,
    },
  };
}

function getState(response: AgentResponseView): TurnView["state"] {
  if (response.status === "completed") return "done";
  if (response.status === "cancelled") return "cancelled";
  if (response.status === "failed" || response.status === "incomplete") {
    return "failed";
  }
  if (
    response.fal.phase === "waiting_for_input" ||
    response.fal.pending_submission
  ) {
    return "needs_input";
  }
  return "working";
}

function getActivity(response: AgentResponseView): string {
  if (response.fal.phase === "cancelling") return "Stopping";
  const running = response.fal.activities?.findLast(
    (activity) => activity.status === "running",
  );
  return running?.label ?? "Working on it";
}

/** Keeps fal's order, so text and media appear in the order they were made. */
function getBlocks(response: AgentResponseView): TurnBlock[] {
  const blocks: TurnBlock[] = [];

  for (const item of response.output) {
    switch (item.type) {
      case "message": {
        const text = item.content
          .map((part) =>
            part.type === "output_text" ? part.text : part.fallback_text,
          )
          .join("\n\n")
          .trim();
        if (text) blocks.push({ type: "text", id: item.id, text });
        break;
      }
      case "fal.artifact": {
        const media = getMedia(item);
        if (media) blocks.push({ type: "media", id: item.id, ...media });
        break;
      }
      case "fal.input_request": {
        blocks.push({
          type: "request",
          id: item.id,
          prompt: item.prompt,
          status: item.status,
          questions:
            item.kind === "clarification"
              ? item.questions.map((question) => ({
                  id: question.id,
                  text: question.text,
                  multiple: question.multiple,
                  allowText: question.allow_text,
                  options: question.options,
                }))
              : [],
          decisions: item.kind === "approval" ? item.accepted_answers : [],
        });
        break;
      }
      case "fal.operation": {
        // The response can complete even when one generation inside it failed.
        if (item.status === "failed") {
          blocks.push({
            type: "problem",
            id: item.id,
            text: item.error?.message ?? `${item.name} failed.`,
          });
        }
        // A finished task is replaced by the media it made.
        if (item.status === "queued" || item.status === "in_progress") {
          blocks.push({
            type: "task",
            id: item.id,
            name: item.name,
            waiting: item.status === "queued",
            message: item.progress?.message,
            progress: item.progress?.total
              ? Math.min(item.progress.completed / item.progress.total, 1)
              : undefined,
          });
        }
        break;
      }
    }
  }

  return blocks;
}

function getMedia(
  artifact: AgentArtifact,
): { kind: MediaKind; url: string } | null {
  const files = (artifact.files ?? []).filter((file) =>
    file.url.startsWith("https://"),
  );

  // An artifact can hold several files, such as a video and its thumbnail.
  // Prefer the one that matches what the artifact says it is.
  const wanted = artifact.media_type;
  const file =
    files.find((file) => wanted && file.mime_type.startsWith(`${wanted}/`)) ??
    files[0];
  if (!file) return null;

  const family = file.mime_type.split("/")[0];
  const kind: MediaKind =
    family === "image" || family === "video" || family === "audio"
      ? family
      : "file";
  return { kind, url: file.url };
}
