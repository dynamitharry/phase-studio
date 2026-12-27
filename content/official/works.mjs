// Every work in the collection, in the order it is told of.
import { parts, plain, steady } from "./kit.mjs";
import portables from "./works/portables.mjs";
import grooveboxes from "./works/grooveboxes.mjs";
import instruments from "./works/instruments.mjs";
import shaders from "./works/shaders.mjs";
import worlds from "./works/worlds.mjs";
import compositions from "./works/compositions.mjs";
import studios from "./works/studios.mjs";
export const all = [...portables, ...grooveboxes, ...instruments, ...shaders, ...worlds, ...compositions, ...studios];
/** The work itself, read once the way a stranger's file is read. */
export async function made(w) {
  return steady(w.uid, async () => {
    const data = plain(await w.make()), read = parts.kinds.cleanedItem(w.kind, plain(data));
    if (!read || !parts.kinds.alike(w.kind, data, read)) throw Error(w.name + " does not come back the same");
    return { data };
  });
}
