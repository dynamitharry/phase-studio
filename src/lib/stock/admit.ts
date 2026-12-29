// Code from somebody else runs as soon as it plays, so somebody has to have seen it first.
import { askSure } from "../question.svelte";
import { welcomed, writtenIn, type Made } from "./kinds";
import { say, type Item } from "./stock.svelte";

/** Shows what is written in it, and answers with the thing when somebody trusts it. */
export async function admitted(i: Pick<Item, "key" | "kind" | "name" | "notes">, d: any): Promise<any | undefined> {
  if (!i.notes.guest) return d;
  const text = writtenIn(i.kind, d, i.name).filter((w) => !w.glsl).map((w) => `${w.by}:\n${w.text}`).join("\n\n");
  if (!(await askSure(`${i.name} has code of its own`, "It runs in this browser when you play it, and it can reach everything Phase keeps here. Go on only if you trust whoever made it.\n\n" + text.slice(0, 900) + (text.length > 900 ? "\n…" : ""), "I trust it"))) return;
  await say(i.key, { guest: undefined });
  return welcomed(i.kind as Made, d);
}
