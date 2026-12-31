export type Example = {
  label: string;
  prompt: string;
  /** Opens the file picker too, because the prompt needs a photo. */
  needsFile?: boolean;
};

const EXAMPLES: Example[] = [
  {
    label: "Make an image",
    prompt:
      "Product photo of a matte black water bottle on wet rocks, soft morning light",
  },
  {
    label: "Make a video",
    prompt: "A 5-second video of paper boats drifting down a rainy street",
  },
  {
    label: "Edit your photo",
    prompt: "Put this on a marble kitchen counter with warm evening light",
    needsFile: true,
  },
];

/**
 * Starting points for a first-time user. Picking one only fills in the message
 * box, because sending it costs money and most people will want to change it.
 */
export function Examples({ onPick }: { onPick: (example: Example) => void }) {
  return (
    <ul aria-label="Examples" className="grid gap-2 pb-3 sm:grid-cols-3">
      {EXAMPLES.map((example) => (
        <li key={example.label}>
          <button
            type="button"
            onClick={() => onPick(example)}
            className="flex h-full w-full flex-col rounded-lg border-2 border-ink/20 px-3 py-2 text-left hover:border-cobalt"
          >
            <span className="block font-semibold">{example.label}</span>
            <span className="block text-sm leading-snug text-ink-soft">
              {example.prompt}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
