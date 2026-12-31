import type { Attachment } from "./attachment";
import type { Answer, ChatEvent, Turn, TurnView } from "./turn";

type OnUpdate = (view: TurnView) => void;

/** How many times in a row to reconnect without hearing anything new. */
const MAX_RECONNECTS = 3;

const CONNECTION_LOST =
  "The connection dropped before the reply finished. Your request may still be running, and sending it again could charge you twice.";

/**
 * Sends a request and calls onUpdate with every version of the reply. Throws
 * an Error whose message can be shown to the user.
 */
export async function sendRequest(
  prompt: string,
  attachments: Attachment[],
  model: string,
  conversationId: string | undefined,
  onUpdate: OnUpdate,
  signal: AbortSignal,
) {
  let latest: TurnView | undefined;

  try {
    await readReply(
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, attachments, model, conversationId }),
        signal,
      },
      (view) => {
        latest = view;
        onUpdate(view);
      },
    );
  } catch (error) {
    // Without a response ID there is nothing to reconnect to.
    if (!latest) throw error;
  }

  if (!latest) throw new Error(CONNECTION_LOST);
  // Never send the request twice: reconnect to the task that already exists.
  if (latest.state === "working") {
    await watchReply(latest.responseId, onUpdate, signal);
  }
}

/** Follows an existing reply until it finishes, reconnecting if needed. */
export async function watchReply(
  responseId: string,
  onUpdate: OnUpdate,
  signal: AbortSignal,
) {
  let latest = "";
  let finished = false;
  let failures = 0;

  for (;;) {
    let problem = new Error(CONNECTION_LOST);
    try {
      await readReply(
        `/api/chat/${encodeURIComponent(responseId)}`,
        { signal },
        (view) => {
          // Reconnecting repeats the last version, which isn't progress.
          const version = JSON.stringify(view);
          if (version !== latest) failures = 0;
          latest = version;
          finished = view.state !== "working";
          onUpdate(view);
        },
      );
    } catch (error) {
      if (error instanceof Error) problem = error;
    }

    if (finished || signal.aborted) return;
    failures += 1;
    if (failures > MAX_RECONNECTS) throw problem;
    await new Promise((resolve) => setTimeout(resolve, 1000 * failures));
  }
}

/**
 * Answers a question or approval, then follows the reply as it continues.
 * Sending the same answer twice is safe: the server gives both the same key.
 */
export async function sendAnswer(
  responseId: string,
  requestId: string,
  answer: Answer,
  onUpdate: OnUpdate,
  signal: AbortSignal,
) {
  let response: Response;
  let event: ChatEvent;
  try {
    response = await fetch(
      `/api/chat/${encodeURIComponent(responseId)}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, answer }),
      },
    );
    event = await response.json();
  } catch {
    throw new Error("Your answer may not have been sent. Send it again.");
  }

  // The question changed or closed, so load what fal has now.
  if (response.status === 409) return watchReply(responseId, onUpdate, signal);
  if (event.type === "error") throw new ServerError(event.message);

  onUpdate(event.turn);
  if (event.turn.state === "working") {
    await watchReply(responseId, onUpdate, signal);
  }
}

/** Asks the server to stop a reply. watchReply reports when it has stopped. */
export async function stopReply(responseId: string) {
  const response = await fetch(
    `/api/chat/${encodeURIComponent(responseId)}/stop`,
    { method: "POST" },
  );
  if (!response.ok) throw new Error("Stop failed");
}

/** A past conversation that fal no longer has. Trying again won't help. */
export class ConversationGoneError extends Error {}

/** Loads a past conversation from fal. */
export async function fetchConversation(
  conversationId: string,
  signal: AbortSignal,
): Promise<Turn[]> {
  let response: Response;
  let result: { turns?: Turn[]; message?: string };
  try {
    response = await fetch(
      `/api/conversations/${encodeURIComponent(conversationId)}`,
      { signal },
    );
    result = await response.json();
  } catch {
    throw new Error("This conversation couldn't be opened.");
  }
  if (response.status === 404) throw new ConversationGoneError(result.message);
  if (!result.turns) throw new Error(result.message);
  return result.turns;
}

/** Uploads a file and returns its link on fal. */
export async function uploadFile(file: File, signal: AbortSignal) {
  const body = new FormData();
  body.append("file", file);

  let response: Response;
  let result: { url?: string; message?: string };
  try {
    response = await fetch("/api/upload", { method: "POST", body, signal });
    result = await response.json();
  } catch {
    throw new Error("This file couldn't be uploaded. Try again.");
  }
  if (!response.ok || !result.url) {
    throw new Error(result.message ?? "This file couldn't be uploaded.");
  }
  return result.url;
}

/** Reads one streamed response, line by line. */
async function readReply(url: string, init: RequestInit, onUpdate: OnUpdate) {
  const handleLine = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as ChatEvent;
    if (event.type === "error") throw new ServerError(event.message);
    onUpdate(event.turn);
  };

  try {
    const response = await fetch(url, init);
    if (!response.body) throw new Error("Missing response body");

    // Network chunks can end mid-line, so keep the unfinished part for later.
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (buffer + value).split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    }
    handleLine(buffer);
  } catch (error) {
    if (error instanceof ServerError) throw error;
    throw new Error(CONNECTION_LOST);
  }
}

/** An error our server explained, as opposed to a broken connection. */
class ServerError extends Error {}
