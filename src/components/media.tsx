"use client";

import type { MouseEvent } from "react";
import type { Version } from "@/lib/versions";

/** A generated image, or a video with its controls. */
export function Picture({
  version,
  className,
}: {
  version: Version;
  className: string;
}) {
  return version.kind === "image" ? (
    // fal has already sized the image and its hosts can vary, so next/image
    // would add configuration without a benefit here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={version.url} alt="Generated image" className={className} />
  ) : (
    <video
      key={version.url}
      src={version.url}
      controls
      playsInline
      preload="metadata"
      aria-label="Generated video"
      className={className}
    />
  );
}

/** A small picture that shows its full version on the canvas when pressed. */
export function Thumbnail({
  version,
  label,
  selected,
  onSelect,
}: {
  version: Version;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const className = "size-full object-cover";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onSelect}
      className="block size-20 shrink-0 bg-ink/10 outline-offset-2 hover:outline-2 hover:outline-ink/40 aria-pressed:outline-3 aria-pressed:outline-cobalt"
    >
      {version.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={version.url} alt="" className={className} />
      ) : (
        <video
          src={version.url}
          muted
          preload="metadata"
          className={className}
        />
      )}
    </button>
  );
}

/** What the user can do next with a picture. */
export function MediaActions({
  version,
  onEdit,
  onAgain,
}: {
  version: Version;
  onEdit: () => void;
  /** Missing while the agent is busy. */
  onAgain?: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {version.kind === "image" && (
        <button
          type="button"
          onClick={onEdit}
          className="h-11 rounded-lg bg-ink px-4 font-semibold text-white hover:bg-cobalt"
        >
          Edit this
        </button>
      )}
      <button
        type="button"
        onClick={onAgain}
        disabled={!onAgain}
        className={`${OUTLINE_BUTTON} disabled:border-transparent disabled:bg-ink/15 disabled:text-ink-soft`}
      >
        Try another
      </button>
      <a
        href={version.url}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => download(event, version.url)}
        className={`${OUTLINE_BUTTON} flex items-center`}
      >
        Download
      </a>
    </div>
  );
}

const OUTLINE_BUTTON =
  "h-11 rounded-lg border-2 border-ink px-4 font-semibold hover:bg-ink hover:text-white";

/**
 * Saves the file. Browsers ignore a link's "download" setting for files on
 * another site, so fetch it first. If that fails, open it in a new tab.
 */
async function download(event: MouseEvent, url: string) {
  event.preventDefault();
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Download failed");
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = new URL(url).pathname.split("/").pop() || "creative-agent";
    link.click();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}
