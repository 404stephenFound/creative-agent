import type { ChatEvent, TurnView } from "./turn";

/**
 * Posts a message to our server and calls onUpdate for every snapshot of the
 * reply. Throws an Error with a message that is safe to show the user.
 */
export async function sendMessage(
  prompt: string,
  conversationId: string | undefined,
  onUpdate: (turn: TurnView) => void,
) {
  let finished = false;

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as ChatEvent;
    if (event.type === "error") throw new ServerError(event.message);
    finished = event.turn.state !== "working";
    onUpdate(event.turn);
  };

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, conversationId }),
    });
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

  if (!finished) throw new Error(CONNECTION_LOST);
}

const CONNECTION_LOST =
  "The connection dropped before the reply finished. Your request may still be running, and sending it again could charge you twice.";

/** An error our server explained, as opposed to a broken connection. */
class ServerError extends Error {}
