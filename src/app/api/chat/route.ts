import type { AgentInputContent } from "@fal-ai/client";
import {
  errorResponse,
  getAgent,
  missingKeyResponse,
  streamReply,
} from "@/lib/agent-server";
import {
  ACCEPTED_TYPES,
  getKind,
  MAX_ATTACHMENTS,
  parseLink,
} from "@/lib/attachment";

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

  const content = buildContent(prompt, body?.attachments ?? []);
  if (!content) {
    return errorResponse("One of the attachments can't be used.", 400);
  }

  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  // Aborting only stops watching: the task keeps running on fal.
  return streamReply(
    agent.stream(
      { input: [{ role: "user", content }], conversation },
      { signal: request.signal },
    ),
  );
}

/** Turns the request into the parts fal expects. Null if a link is invalid. */
function buildContent(
  prompt: string,
  attachments: unknown,
): AgentInputContent[] | null {
  if (!Array.isArray(attachments) || attachments.length > MAX_ATTACHMENTS) {
    return null;
  }

  const media: AgentInputContent[] = [];
  const links: string[] = [];
  for (const item of attachments) {
    const url = parseLink(String(item?.url ?? ""))?.url;
    if (!url) return null;

    // Uploaded files send their type, as their link may not show it.
    const mimeType = ACCEPTED_TYPES.find((type) => type === item.mimeType);
    if (!mimeType) links.push(url);
    else if (getKind(mimeType) === "image") {
      media.push({ type: "input_image", image_url: url });
    } else {
      media.push({ type: "input_file", file_url: url, mime_type: mimeType });
    }
  }

  // fal has no part for a web page, so the agent reads those from the text.
  const text = [prompt, ...links.map((url) => `Link: ${url}`)].join("\n");
  return [{ type: "input_text", text }, ...media];
}
