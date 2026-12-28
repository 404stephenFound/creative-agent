import { AgentRequestError, createFalClient } from "@fal-ai/client";
import { toTurnView, type ChatEvent } from "@/lib/turn";

const MAX_PROMPT_LENGTH = 10_000;

/**
 * Sends one message to the fal agent and streams the reply back as lines of
 * JSON. The fal key is only ever read here, on the server.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const conversation =
    typeof body?.conversationId === "string" && body.conversationId
      ? body.conversationId
      : undefined;

  if (!prompt) return errorResponse("Type a request first.", 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return errorResponse(
      `Shorten your request to ${MAX_PROMPT_LENGTH.toLocaleString("en")} characters or fewer.`,
      400,
    );
  }

  const credentials = process.env.FAL_KEY;
  if (!credentials) {
    return errorResponse(
      "No fal key is set up. Add FAL_KEY to .env.local, then restart the app.",
      503,
    );
  }

  const { agent } = createFalClient({ credentials });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

      try {
        // Each response is the full reply so far, not just the new part.
        // Aborting only stops watching: the task keeps running on fal.
        const responses = agent.stream(
          { input: prompt, conversation },
          { signal: request.signal },
        );
        for await (const response of responses) {
          send({ type: "update", turn: toTurnView(response) });
        }
      } catch (error) {
        // The browser has gone, so there is nobody to tell.
        if (request.signal.aborted) return;
        console.error("fal agent request failed:", error);
        send({ type: "error", message: describeError(error) });
      }
      controller.close();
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

function errorResponse(message: string, status: number) {
  return Response.json({ type: "error", message } satisfies ChatEvent, {
    status,
  });
}

function describeError(error: unknown): string {
  if (error instanceof AgentRequestError) {
    if (error.status === 401 || error.status === 403) {
      return "fal rejected the key. Check that FAL_KEY is correct and was created with the AGENT preset.";
    }
    if (error.status === 429) {
      return "fal is receiving too many requests. Wait a minute, then send it again.";
    }
    // fal had already accepted the task, so sending it again could cost twice.
    if (error.responseId) {
      return "The connection to fal dropped. Your request may still be running, and sending it again could charge you twice.";
    }
    // Other 4xx messages explain what to change, so pass them on.
    if (error.status && error.status < 500) return error.message;
  }
  return "fal could not be reached. Check your connection, then send it again.";
}
