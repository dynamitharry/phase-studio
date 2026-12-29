// A plain copy of each project, made anew only when something in that one has changed. With
// hundreds of them, every turn of a knob would otherwise copy them all.
import type { Project } from "../projects";

const all = new WeakMap<object, () => Project>();
function still(p: Project): () => Project {
  let read!: () => Project;
  // It belongs to the project, and not to whoever happened to read it first.
  $effect.root(() => {
    const copy = $derived($state.snapshot(p) as Project);
    read = () => copy;
  });
  return read;
}
/** Read it, and do not change it. */
export function plain(p: Project): Project {
  let one = all.get(p);
  if (!one) all.set(p, (one = still(p)));
  return one();
}
