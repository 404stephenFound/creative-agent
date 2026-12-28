import { createHash } from "node:crypto";
import { AgentRequestError } from "@fal-ai/client";
import {
  describeError,
  errorResponse,
  getAgent,
  missingKeyResponse,
  notFoundResponse,
} from "@/lib/agent-server";
import { readSignedId } from "@/lib/signed-id";
import type { Answer, ChatEvent } from "@/lib/turn";
import { toTurnView } from "@/lib/turn-view";

/** Sends the user's answer to a question or approval, so the task continues. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/chat/[responseId]/answer">,
) {
  const body = await request.json().catch(() => null);
  const requestId = typeof body?.requestId === "string" ? body.requestId : "";
  const answer = parseAnswer(body?.answer);
  if (!requestId || !answer) {
    return errorResponse("Answer every question first.", 400);
  }

  const agent = getAgent();
  if (!agent) return missingKeyResponse();

  const responseId = readSignedId("response", (await params).responseId);
  if (!responseId) return notFoundResponse();

  // The same answer always gets the same key, so if it is sent twice, fal
  // treats it as one answer instead of approving or charging twice.
  const idempotencyKey = createHash("sha256")
    .update(JSON.stringify([responseId, requestId, answer]))
    .digest("hex");

  try {
    const response = await agent.responses.answer(
      responseId,
      { input_request_id: requestId, answer },
      { idempotencyKey },
    );
    return Response.json({
      type: "update",
      turn: toTurnView(response),
    } satisfies ChatEvent);
  } catch (error) {
    console.error("fal agent answer failed:", error);
    const status =
      error instanceof AgentRequestError ? error.status : undefined;
    if (status === 409) {
      return errorResponse("This question is no longer open.", 409);
    }
    if (!status || status >= 500) {
      return errorResponse(
        "Your answer may not have reached fal. Send it again.",
        502,
      );
    }
    return errorResponse(describeError(error), 502);
  }
}

/** Rebuilds the answer from known fields, so nothing unexpected reaches fal. */
function parseAnswer(value: unknown): Answer | null {
  const answer = value as Partial<Answer> | null | undefined;

  if (answer?.kind === "approval") {
    const { decision } = answer;
    return decision === "approve" || decision === "reject"
      ? { kind: "approval", decision }
      : null;
  }

  if (answer?.kind === "answers" && Array.isArray(answer.answers)) {
    const answers = answer.answers.map((item) => ({
      question_id: String(item?.question_id ?? ""),
      selected_option_ids: Array.isArray(item?.selected_option_ids)
        ? item.selected_option_ids.map(String)
        : [],
      text: item?.text ? String(item.text) : undefined,
    }));
    const complete = answers.every(
      (item) =>
        item.question_id && (item.selected_option_ids.length > 0 || item.text),
    );
    return answers.length > 0 && complete ? { kind: "answers", answers } : null;
  }

  return null;
}
