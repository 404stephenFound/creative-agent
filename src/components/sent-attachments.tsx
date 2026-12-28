import type { Attachment } from "@/lib/attachment";

/** What the user attached to a request, shown under it in the thread. */
export function SentAttachments({ items }: { items: Attachment[] }) {
  return (
    <ul aria-label="Your attachments" className="flex flex-wrap gap-3">
      {items.map((item, index) => (
        <li key={index} className="max-w-full">
          {item.kind === "video" ? (
            <video
              src={item.url}
              controls
              playsInline
              preload="metadata"
              aria-label={item.name}
              className="h-40 max-w-full bg-ink"
            />
          ) : (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="block font-medium text-cobalt underline underline-offset-4 [overflow-wrap:anywhere]"
            >
              {item.kind === "image" ? (
                // The host varies, so next/image can't be set up for it.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.url}
                  alt={item.name}
                  className="h-40 max-w-full bg-ink/10 object-contain"
                />
              ) : (
                item.url
              )}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
