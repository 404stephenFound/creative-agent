import type { HistoryEntry } from "@/lib/history";

/** The user's past conversations, with a button to start another. */
export function HistoryList({
  entries,
  currentId,
  disabled,
  onOpen,
  onNew,
}: {
  entries: HistoryEntry[];
  currentId?: string;
  disabled: boolean;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <nav aria-label="Conversations" className="flex flex-col gap-4 p-3">
      <button
        type="button"
        onClick={onNew}
        disabled={disabled}
        className="h-11 rounded-lg border-2 border-ink font-semibold hover:bg-ink hover:text-white disabled:border-transparent disabled:bg-ink/15 disabled:text-ink-soft"
      >
        New chat
      </button>
      <ul className="flex flex-col gap-1">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => onOpen(entry.id)}
              disabled={disabled || entry.id === currentId}
              aria-current={entry.id === currentId ? "page" : undefined}
              className="w-full rounded-lg px-3 py-2 text-left enabled:hover:bg-ink/10 disabled:text-ink-soft aria-[current]:bg-white aria-[current]:text-ink"
            >
              <span className="block truncate font-medium">{entry.title}</span>
              <span className="block text-sm text-ink-soft">
                {new Date(entry.updatedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
