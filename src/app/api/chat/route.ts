import {
  errorResponse,
  getAgent,
  missingKeyResponse,
  streamReply,
} from "@/lib/agent-server";

const MAX_PROMPT_LENGTH = 10_000;

/** Sends one message to the fal agent and streams the reply back. */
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

  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  // Aborting only stops watching: the task keeps running on fal.
  return streamReply(
    agent.stream({ input: prompt, conversation }, { signal: request.signal }),
  );
}
