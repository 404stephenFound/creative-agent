import "server-only";
import {
  AgentRequestError,
  createFalClient,
  type AgentResponseView,
} from "@fal-ai/client";
import type { ChatEvent } from "./turn";
import { toTurnView } from "./turn-view";

/** Returns null when no key is set, so each route can explain what to do. */
export function getFal() {
  const credentials = process.env.FAL_KEY;
  return credentials ? createFalClient({ credentials }) : null;
}

export function getAgent() {
  return getFal()?.agent ?? null;
}

/**
 * Sends each version of a reply to the browser as one line of JSON. Every
 * version is the full reply so far, not just the new part.
 */
export function streamReply(responses: AsyncIterable<AgentResponseView>) {
  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatEvent) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      try {
        for await (const response of responses) {
          send({ type: "update", turn: toTurnView(response) });
        }
      } catch (error) {
        if (!closed) console.error("fal agent request failed:", error);
        send({ type: "error", message: describeError(error) });
      }
      if (!closed) controller.close();
    },
    // The browser left. The task itself keeps running on fal.
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      // Ask proxies not to hold back the stream.
      "X-Accel-Buffering": "no",
    },
  });
}

export function errorResponse(message: string, status: number) {
  return Response.json({ type: "error", message } satisfies ChatEvent, {
    status,
  });
}

export function notFoundResponse() {
  return errorResponse("This reply is no longer available.", 404);
}

export function missingKeyResponse() {
  return errorResponse(
    "No fal key is set up. Add FAL_KEY to .env.local, then restart the app.",
    503,
  );
}

export function describeError(error: unknown): string {
  if (error instanceof AgentRequestError) {
    if (error.status === 401) {
      return "fal rejected the key. Check that FAL_KEY in .env.local is correct.";
    }
    // This covers several problems, such as a locked account or a key without
    // agent permission, so pass on fal's own reason.
    if (error.status === 403) {
      return `fal refused this request: ${error.message}. Check your account and key on fal.ai.`;
    }
    if (error.status === 429) {
      return "fal is receiving too many requests. Wait a minute, then send it again.";
    }
    // Other 4xx messages explain what to change, so pass them on.
    if (error.status && error.status < 500) return error.message;
    // fal had already accepted the task, so sending it again could cost twice.
    if (error.responseId) {
      return "The connection to fal dropped. Your request may still be running, and sending it again could charge you twice.";
    }
  }
  return "fal could not be reached. Check your connection, then send it again.";
}
