import {
  getAgent,
  missingKeyResponse,
  streamReply,
} from "@/lib/agent-server";

/**
 * Reconnects to a reply that already exists, for example after a refresh. This
 * only watches the task, so it never starts new work or adds a charge.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/chat/[responseId]">,
) {
  const { responseId } = await params;
  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  return streamReply(
    agent.responses.stream(responseId, { signal: request.signal }),
  );
}
