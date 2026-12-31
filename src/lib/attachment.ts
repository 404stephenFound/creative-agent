/** Something the user adds to a request for the agent to use or edit. */
export type Attachment = {
  /** A link is any page we can't tell is an image or video. */
  kind: "image" | "video" | "link";
  url: string;
  name: string;
  mimeType?: string;
};

export const MAX_ATTACHMENTS = 10;
/** Kept under the 4.5 MB that Vercel accepts in one request. */
export const MAX_FILE_MB = 4;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

export const ACCEPTED_TYPES = [...new Set(Object.values(MIME_TYPES))];

/**
 * Finds a file's type. Some systems don't know it, and browsers then send the
 * generic type below, so fall back to the file's name.
 */
export function getFileType(file: File): string | null {
  const known = file.type && file.type !== "application/octet-stream";
  const type = known ? file.type : getTypeFromName(file.name);
  return type && ACCEPTED_TYPES.includes(type) ? type : null;
}

export function getKind(mimeType: string): "image" | "video" {
  return mimeType.startsWith("video/") ? "video" : "image";
}

/** Turns pasted text into an attachment, or null if it isn't a web address. */
export function parseLink(text: string): Attachment | null {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  let url: URL;
  try {
    url = new URL(/^[a-z]+:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  const isWeb = url.protocol === "https:" || url.protocol === "http:";
  if (!isWeb || !url.hostname.includes(".")) return null;

  const mimeType = getTypeFromName(url.pathname);
  return {
    kind: mimeType ? getKind(mimeType) : "link",
    url: url.href,
    name: url.pathname.split("/").pop() || url.hostname,
    mimeType,
  };
}

function getTypeFromName(name: string): string | undefined {
  return MIME_TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
}
