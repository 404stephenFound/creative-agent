import type { Version } from "@/lib/versions";
import { MediaActions, Picture, Thumbnail } from "./media";

/**
 * Shows the selected picture large, with every version below it. Only wide
 * screens have room for this: on a phone, pictures appear in the chat.
 */
export function Canvas({
  versions,
  selected,
  working,
  onSelect,
  onEdit,
  onAgain,
}: {
  versions: Version[];
  selected?: Version;
  working: boolean;
  onSelect: (version: Version) => void;
  onEdit: (version: Version) => void;
  onAgain?: (version: Version) => void;
}) {
  return (
    <section
      aria-label="Canvas"
      className="sticky top-0 hidden h-dvh min-w-0 flex-col gap-5 p-6 lg:flex"
    >
      {selected ? (
        <>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <Picture version={selected} className="max-h-full max-w-full" />
          </div>
          <div className="flex justify-center">
            <MediaActions
              version={selected}
              onEdit={() => onEdit(selected)}
              onAgain={onAgain && (() => onAgain(selected))}
            />
          </div>
        </>
      ) : (
        <p className="m-auto text-lg text-ink-soft">
          Your results will appear here.
        </p>
      )}

      {(versions.length > 1 || (working && selected)) && (
        <div className="flex shrink-0 gap-3 overflow-x-auto p-1.5 [justify-content:safe_center]">
          {versions.map((version, index) => (
            <Thumbnail
              key={version.id}
              version={version}
              label={`Show version ${index + 1}`}
              selected={version.id === selected?.id}
              onSelect={() => onSelect(version)}
            />
          ))}
          {working && (
            <div className="flex size-20 shrink-0 items-center justify-center bg-white">
              <span className="size-2.5 bg-cobalt motion-safe:animate-pulse" />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
