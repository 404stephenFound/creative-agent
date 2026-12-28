import {
  errorResponse,
  getAgent,
  missingKeyResponse,
} from "@/lib/agent-server";

/**
 * Asks fal to stop a task. fal may take a moment, so the page keeps watching
 * the reply until it reports that the task was cancelled.
 */
export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/chat/[responseId]/stop">,
) {
  const { responseId } = await params;
  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  try {
    await agent.responses.cancel(responseId);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("fal agent stop failed:", error);
    return errorResponse("This couldn't be stopped. Try again.", 502);
  }
}
