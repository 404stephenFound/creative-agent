import "server-only";
import type { AgentInputContent, AgentRequest } from "@fal-ai/client";
import {
  ACCEPTED_TYPES,
  getKind,
  MAX_ATTACHMENTS,
  parseLink,
  type Attachment,
} from "./attachment";
import { addRules, removeRules } from "./models";

/** Marks a page link in the text, so that readInput can find it again. */
const LINK_PREFIX = "Link: ";

/** Turns a request into the parts fal expects. Null if a link is invalid. */
export function buildInput(
  prompt: string,
  attachments: unknown,
  model: unknown,
): AgentRequest["input"] | null {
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
  const text = addRules(
    [prompt, ...links.map((url) => LINK_PREFIX + url)].join("\n"),
    model,
  );
  return [{ role: "user", content: [{ type: "input_text", text }, ...media] }];
}

/** The reverse of buildInput, for showing a past request in the thread. */
export function readInput(input: AgentRequest["input"]): {
  prompt: string;
  attachments: Attachment[];
} {
  const content: AgentInputContent[] =
    typeof input === "string"
      ? [{ type: "input_text", text: input }]
      : input.flatMap((message) => message.content);

  const text = content
    .flatMap((part) => (part.type === "input_text" ? [part.text] : []))
    .join("\n");
  const lines = removeRules(text).split("\n");
  const links: Attachment[] = [];
  while (lines.at(-1)?.startsWith(LINK_PREFIX)) {
    const url = lines.pop()!.slice(LINK_PREFIX.length);
    links.unshift({ kind: "link", url, name: url });
  }

  const media = content.flatMap((part): Attachment[] => {
    if (part.type === "input_image") {
      return [{ kind: "image", url: part.image_url, name: "Your image" }];
    }
    if (part.type === "input_file") {
      const kind = getKind(part.mime_type ?? "");
      return [{ kind, url: part.file_url, name: `Your ${kind}` }];
    }
    return [];
  });

  return { prompt: lines.join("\n"), attachments: [...media, ...links] };
}
