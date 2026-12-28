import type { TurnBlock, TurnView } from "@/lib/turn";

/** The agent's side of one turn: its text, media, questions and problems. */
export function Reply({ view, error }: { view?: TurnView; error?: string }) {
  const working = !error && (!view || view.state === "working");
  const problem = error ?? view?.error;

  return (
    <div className="flex flex-col gap-5">
      {view?.blocks.map((block) => (
        <Block key={block.id} block={block} />
      ))}

      <p role="status" className={working ? "text-ink-soft" : "sr-only"}>
        {working ? (
          <span className="flex items-center gap-2.5">
            <span className="size-2.5 shrink-0 bg-cobalt motion-safe:animate-pulse" />
            {view?.activity ?? "Sending your request"}
          </span>
        ) : (
          !problem && "Reply finished"
        )}
      </p>

      {view?.state === "needs_input" && (
        <p className="text-ink-soft">
          Answering here isn&rsquo;t available yet. Send a new request that
          includes these details.
        </p>
      )}
      {view?.state === "cancelled" && (
        <p className="text-ink-soft">This request was cancelled.</p>
      )}
      {problem && <Problem text={problem} />}
    </div>
  );
}

function Block({ block }: { block: TurnBlock }) {
  switch (block.type) {
    case "text":
      return (
        <p className="max-w-[68ch] text-[1.0625rem] leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">
          {block.text}
        </p>
      );
    case "media":
      return <Media block={block} />;
    case "question":
      return (
        <div>
          <p className="font-semibold">{block.text}</p>
          {block.options.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {block.options.map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          )}
        </div>
      );
    case "problem":
      return <Problem text={block.text} />;
  }
}

function Media({ block }: { block: Extract<TurnBlock, { type: "media" }> }) {
  return (
    <figure className="flex flex-col items-start gap-2">
      {block.kind === "image" && (
        // fal has already sized the image and its hosts can vary, so next/image
        // would add configuration without a benefit here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={block.url}
          alt="Generated image"
          className="max-h-[70vh] max-w-full bg-ink/10"
        />
      )}
      {block.kind === "video" && (
        <video
          src={block.url}
          controls
          playsInline
          preload="metadata"
          aria-label="Generated video"
          className="max-h-[70vh] max-w-full bg-ink"
        />
      )}
      {block.kind === "audio" && (
        <audio
          src={block.url}
          controls
          aria-label="Generated audio"
          className="w-full max-w-md"
        />
      )}
      <figcaption>
        <a
          href={block.url}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-cobalt underline underline-offset-4"
        >
          Open {block.kind} in a new tab
        </a>
      </figcaption>
    </figure>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <p
      role="alert"
      className="max-w-[68ch] border-l-4 border-alarm pl-3.5 leading-7 [overflow-wrap:anywhere]"
    >
      {text}
    </p>
  );
}
