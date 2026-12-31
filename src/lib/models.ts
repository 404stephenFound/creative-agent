/** The only image models our fal key includes. */
const IMAGE_MODELS = [
  { name: "FLUX schnell", create: "fal-ai/flux/schnell", edit: null },
  { name: "FLUX dev", create: "fal-ai/flux/dev", edit: null },
  {
    name: "Nano Banana 2.1",
    create: "google/nano-banana-2.1",
    edit: "google/nano-banana-2.1/edit",
  },
  {
    name: "GPT Image 2",
    create: "openai/gpt-image-2",
    edit: "openai/gpt-image-2/edit",
  },
];

/** What the menu offers. An empty value lets the agent choose. */
export const MODEL_OPTIONS = [
  { value: "", label: "Auto model" },
  ...IMAGE_MODELS.map(({ name, create, edit }) => ({
    value: create,
    label: edit ? name : `${name} (no editing)`,
  })),
];

const RULES_START = "\n\nApp rules:";

/**
 * Adds the model rules to a request, because the agent otherwise picks from
 * all of fal's models. This guides the agent but can't force it: the key is
 * the real limit.
 */
export function addRules(text: string, chosen: unknown): string {
  const model = IMAGE_MODELS.find(({ create }) => create === chosen);
  const models = model ? [model] : IMAGE_MODELS;
  // A chosen model that can't edit leaves editing to the ones that can.
  const editors = (model?.edit ? [model] : IMAGE_MODELS).flatMap(({ edit }) =>
    edit ? [edit] : [],
  );

  return `${text}${RULES_START}
- To create an image, only use: ${models.map(({ create }) => create).join(", ")}.
- To edit an image, only use: ${editors.join(", ")}.
- Where there is a choice, use the cheapest that suits the request. Make one result unless asked for more.
- If a video is requested and no video model is available, say so and offer an image instead.`;
}

/** Removes the rules, so that history shows only what the user wrote. */
export function removeRules(text: string): string {
  const start = text.lastIndexOf(RULES_START);
  return start === -1 ? text : text.slice(0, start);
}
