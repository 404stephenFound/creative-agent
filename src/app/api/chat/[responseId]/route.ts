import {
  getAgent,
  missingKeyResponse,
  notFoundResponse,
  streamReply,
} from "@/lib/agent-server";
import { readSignedId } from "@/lib/signed-id";

/**
 * Reconnects to a reply that already exists, for example after a refresh. This
 * only watches the task, so it never starts new work or adds a charge.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/chat/[responseId]">,
) {
  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  const responseId = readSignedId("response", (await params).responseId);
  if (!responseId) return notFoundResponse();

  return streamReply(
    agent.responses.stream(responseId, { signal: request.signal }),
  );
}
