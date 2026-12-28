import {
  errorResponse,
  getAgent,
  missingKeyResponse,
  notFoundResponse,
} from "@/lib/agent-server";
import { readSignedId } from "@/lib/signed-id";

/**
 * Asks fal to stop a task. fal may take a moment, so the page keeps watching
 * the reply until it reports that the task was cancelled.
 */
export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/chat/[responseId]/stop">,
) {
  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  const responseId = readSignedId("response", (await params).responseId);
  if (!responseId) return notFoundResponse();

  try {
    await agent.responses.cancel(responseId);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("fal agent stop failed:", error);
    return errorResponse("This couldn't be stopped. Try again.", 502);
  }
}
