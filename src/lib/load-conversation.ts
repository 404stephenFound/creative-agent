import "server-only";
import {
  AgentRequestError,
  type AgentClient,
  type AgentConversationItem,
  type AgentOutputItem,
} from "@fal-ai/client";
import { readInput } from "./agent-input";
import { signId } from "./signed-id";
import { summarizeAnswer, type Answer, type Turn } from "./turn";
import { getBlocks, toTurnView } from "./turn-view";

/** One past turn, as pieced together from fal's list of items. */
type Draft = {
  id: string;
  input: ReturnType<typeof readInput>;
  responseId: string | null;
  /** By item ID, so a later version of an item replaces the earlier one. */
  output: Map<string, AgentOutputItem>;
  answers: Array<{ requestId: string; answer: Answer }>;
};

/** Rebuilds a past conversation from what fal stored. */
export async function loadConversation(
  agent: AgentClient,
  conversationId: string,
  signal: AbortSignal,
): Promise<Turn[]> {
  const items = await listItems(agent, conversationId, signal);
  const drafts: Draft[] = [];

  for (const item of items) {
    if (item.type === "input") {
      drafts.push({
        id: item.id,
        input: readInput(item.input),
        responseId: item.response_id,
        output: new Map(),
        answers: [],
      });
      continue;
    }

    // Match by reply where possible, and otherwise use the latest request.
    const draft =
      drafts.findLast(
        (draft) => draft.responseId && draft.responseId === item.response_id,
      ) ?? drafts.at(-1);
    if (!draft) continue;
    draft.responseId ??= item.response_id;
    if (item.type === "output") draft.output.set(item.item.id, item.item);
    else {
      draft.answers.push({
        requestId: item.input_request_id,
        answer: item.answer,
      });
    }
  }

  const turns = drafts.map((draft) => toTurn(draft, conversationId));

  // Items don't say how a reply ended. That matters for the last one, which
  // may still be running or waiting for an answer.
  const lastId = drafts.at(-1)?.responseId;
  const last = turns.at(-1);
  if (lastId && last) {
    try {
      last.view = toTurnView(await agent.responses.retrieve(lastId, { signal }));
    } catch (error) {
      if (!isGone(error)) throw error;
    }
  }
  return turns;
}

/** True when fal no longer has something, or never had it. */
export function isGone(error: unknown): boolean {
  return (
    error instanceof AgentRequestError &&
    (error.status === 404 || error.status === 410)
  );
}

function toTurn(draft: Draft, conversationId: string): Turn {
  const blocks = getBlocks([...draft.output.values()]);
  const answers: Turn["answers"] = {};
  for (const { requestId, answer } of draft.answers) {
    const request = blocks.find((block) => block.id === requestId);
    if (request?.type !== "request") continue;
    answers[requestId] = {
      answer,
      summary: summarizeAnswer(request.questions, answer),
    };
  }

  return {
    id: draft.id,
    ...draft.input,
    answers,
    view: {
      responseId: signId("response", draft.responseId ?? ""),
      conversationId: signId("conversation", conversationId),
      state: "done",
      blocks,
    },
  };
}

async function listItems(
  agent: AgentClient,
  conversationId: string,
  signal: AbortSignal,
): Promise<AgentConversationItem[]> {
  for (let attempt = 1; ; attempt++) {
    try {
      const items: AgentConversationItem[] = [];
      let cursor: string | undefined;
      do {
        const page = await agent.conversations.items.list(conversationId, {
          cursor,
          limit: 100,
          signal,
        });
        items.push(...page.data);
        cursor = page.next_cursor ?? undefined;
      } while (cursor);
      return items.sort((a, b) => a.sequence_number - b.sequence_number);
    } catch (error) {
      // 409 means the conversation changed between pages, so start again.
      const changed =
        error instanceof AgentRequestError && error.status === 409;
      if (!changed || attempt === 3) throw error;
    }
  }
}
