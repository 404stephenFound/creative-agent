import type { Turn } from "./turn";

/** One image or video the agent made, with the turn it came from. */
export type Version = {
  id: string;
  kind: "image" | "video";
  url: string;
  turn: Turn;
};

/** Every image and video in a conversation, oldest first. */
export function getVersions(turns: Turn[]): Version[] {
  return turns.flatMap((turn) =>
    (turn.view?.blocks ?? []).flatMap((block): Version[] =>
      block.type === "media" &&
      (block.kind === "image" || block.kind === "video")
        ? [
            {
              id: `${turn.id}:${block.id}`,
              kind: block.kind,
              url: block.url,
              turn,
            },
          ]
        : [],
    ),
  );
}
