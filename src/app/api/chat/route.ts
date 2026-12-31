import { buildInput } from "@/lib/agent-input";
import {
  errorResponse,
  getAgent,
  missingKeyResponse,
  streamReply,
} from "@/lib/agent-server";
import { readSignedId } from "@/lib/signed-id";

const MAX_PROMPT_LENGTH = 10_000;

/** Sends one message to the fal agent and streams the reply back. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";

  if (!prompt) return errorResponse("Type a request first.", 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return errorResponse(
      `Shorten your request to ${MAX_PROMPT_LENGTH.toLocaleString("en")} characters or fewer.`,
      400,
    );
  }

  const input = buildInput(prompt, body?.attachments ?? [], body?.model);
  if (!input) {
    return errorResponse("One of the attachments can't be used.", 400);
  }

  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  let conversation: string | undefined;
  if (body?.conversationId) {
    const id = readSignedId("conversation", String(body.conversationId));
    if (!id) {
      return errorResponse(
        "This conversation can't be continued. Start a new chat.",
        404,
      );
    }
    conversation = id;
  }

  // Aborting only stops watching: the task keeps running on fal.
  return streamReply(
    agent.stream({ input, conversation }, { signal: request.signal }),
  );
}
