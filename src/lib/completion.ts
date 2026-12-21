import {
  autocompletion,
  type CompletionContext,
} from "@codemirror/autocomplete";
import { soundMap } from "@strudel/web";
import docs from "./reference.json";
const options = docs.map((d) => ({
  label: d.name,
  type: "function",
  detail: d.tags.split(",")[0],
  info: [d.description, ...d.params, d.examples[0]]
    .filter(Boolean)
    .join("\n\n"),
}));
options.push({
  label: "slider",
  type: "function",
  detail: "Live",
  info: "slider(value, min, max, step)\n\n.lpf(slider(800, 100, 5000, 10))",
});
export function complete(context: CompletionContext) {
  const prefix = context.state.sliceDoc(
    Math.max(0, context.pos - 200),
    context.pos,
  );
  const sound = /(?:^|\W)(?:s|sound)\(\s*["'`][^"'`]*$/.test(prefix);
  const word = context.matchBefore(/\w*/)!;
  if (!context.explicit && !word.text && !prefix.endsWith(".") && !sound)
    return null;
  if (!context.explicit && !sound && /^\d+$/.test(word.text)) return null;
  return {
    from: word.from,
    options: sound
      ? Object.keys(soundMap.get()).map((label) => ({
          label,
          type: "constant",
          detail: "Sound",
        }))
      : options,
    validFor: /^\w*$/,
  };
}
export const completion = autocompletion({
  override: [complete],
  activateOnTyping: true,
  maxRenderedOptions: 30,
});
