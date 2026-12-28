import { AgentRequestError } from "@fal-ai/client";
import {
  describeError,
  errorResponse,
  getAgent,
  missingKeyResponse,
} from "@/lib/agent-server";
import { isGone, loadConversation } from "@/lib/load-conversation";
import { readSignedId } from "@/lib/signed-id";

const GONE = "This conversation is no longer available.";

/** Loads a past conversation, so the user can read it and carry on. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/conversations/[conversationId]">,
) {
  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  const { conversationId } = await params;
  const id = readSignedId("conversation", conversationId);
  if (!id) return errorResponse(GONE, 404);

  try {
    return Response.json({
      turns: await loadConversation(agent, id, request.signal),
    });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error("fal conversation failed to load:", error);
    if (isGone(error)) return errorResponse(GONE, 404);
    if (
      error instanceof AgentRequestError &&
      (error.status === 401 || error.status === 403)
    ) {
      return errorResponse(describeError(error), 502);
    }
    return errorResponse("This conversation couldn't be opened.", 502);
  }
}
