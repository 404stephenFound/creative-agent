"use client";

import { useEffect, useRef, useState } from "react";
import {
  getFileType,
  getKind,
  MAX_ATTACHMENTS,
  MAX_FILE_BYTES,
  MAX_FILE_MB,
  parseLink,
  type Attachment,
} from "@/lib/attachment";
import { uploadFile } from "@/lib/chat-client";

/** An attachment in the message box. A file has no link until it uploads. */
export type DraftAttachment = Omit<Attachment, "url"> & {
  id: string;
  url?: string;
  /** The local copy of an image, shown while it uploads. */
  preview?: string;
  error?: string;
  /** Kept so that a failed upload can be tried again. */
  file?: File;
};

/** Holds the attachments for the next message and uploads its files. */
export function useAttachments() {
  const [items, setItems] = useState<DraftAttachment[]>([]);
  const [notice, setNotice] = useState<string>();
  const uploads = useRef(new Map<string, AbortController>());

  function update(id: string, change: Partial<DraftAttachment>) {
    setItems((all) =>
      all.map((item) => (item.id === id ? { ...item, ...change } : item)),
    );
  }

  async function upload(id: string, file: File) {
    const controller = new AbortController();
    uploads.current.set(id, controller);
    update(id, { error: undefined });
    try {
      update(id, { url: await uploadFile(file, controller.signal) });
    } catch (error) {
      if (controller.signal.aborted) return;
      update(id, {
        error: error instanceof Error ? error.message : "Upload failed.",
      });
    }
    uploads.current.delete(id);
  }

  function addFiles(files: File[]) {
    setNotice(undefined);
    let room = MAX_ATTACHMENTS - items.length;

    for (const file of files) {
      const mimeType = getFileType(file);
      if (!mimeType) {
        setNotice(
          `${file.name} can't be attached. Use a JPG, PNG, WebP, GIF, MP4, WebM or MOV file.`,
        );
      } else if (file.size > MAX_FILE_BYTES) {
        setNotice(`${file.name} is over ${MAX_FILE_MB} MB. Choose a smaller one.`);
      } else if (room <= 0) {
        setNotice(`You can attach up to ${MAX_ATTACHMENTS} items.`);
      } else {
        room -= 1;
        const id = crypto.randomUUID();
        const kind = getKind(mimeType);
        const preview =
          kind === "image" ? URL.createObjectURL(file) : undefined;
        setItems((all) => [
          ...all,
          { id, kind, name: file.name, mimeType, preview, file },
        ]);
        upload(id, file);
      }
    }
  }

  /** Returns false if the text isn't a link, so the user can correct it. */
  function addLink(text: string) {
    const link = parseLink(text);
    if (!link) {
      setNotice("That isn't a web link. It should look like example.com/photo.jpg.");
      return false;
    }
    if (items.length >= MAX_ATTACHMENTS) {
      setNotice(`You can attach up to ${MAX_ATTACHMENTS} items.`);
      return false;
    }
    setNotice(undefined);
    setItems((all) => [...all, { ...link, id: crypto.randomUUID() }]);
    return true;
  }

  /** Attaches a picture the agent made, so the user can ask for changes. */
  function addImage(url: string) {
    if (items.some((item) => item.url === url)) return;
    if (items.length >= MAX_ATTACHMENTS) {
      setNotice(`You can attach up to ${MAX_ATTACHMENTS} items.`);
      return;
    }
    setNotice(undefined);
    const id = crypto.randomUUID();
    setItems((all) => [
      ...all,
      { id, kind: "image", name: "Image to edit", url, preview: url },
    ]);
  }

  function remove(id: string) {
    uploads.current.get(id)?.abort();
    uploads.current.delete(id);
    release(items.filter((item) => item.id === id));
    setItems((all) => all.filter((item) => item.id !== id));
    setNotice(undefined);
  }

  /** Hands over the finished attachments and empties the message box. */
  function take(): Attachment[] {
    const ready = items.flatMap(({ kind, name, mimeType, url }) =>
      url ? [{ kind, name, mimeType, url }] : [],
    );
    release(items);
    setItems([]);
    setNotice(undefined);
    return ready;
  }

  return {
    items,
    notice,
    /** True only when every attachment has a link to send. */
    ready: items.every((item) => item.url),
    addFiles,
    addLink,
    addImage,
    remove,
    retry: (item: DraftAttachment) => item.file && upload(item.id, item.file),
    take,
  };
}

/** Frees the memory used by local previews. */
function release(items: DraftAttachment[]) {
  for (const item of items) {
    if (item.preview) URL.revokeObjectURL(item.preview);
  }
}

/** Accepts files dropped anywhere on the page. Returns true during a drag. */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    // Without preventDefault, the browser leaves the page to open the file.
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const onDragLeave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      onFiles([...(event.dataTransfer?.files ?? [])]);
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [onFiles]);

  return dragging;
}
