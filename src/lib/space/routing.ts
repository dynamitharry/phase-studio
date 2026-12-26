// What really goes where. A sound can only be placed if it has a way of its own
// to the mixer, so this finds out which ones share one, and can part them.
import { MIXER, channel, copy, find, inputs, title, uid, type Patch } from "../patch/graph";
import { moduleOf } from "../patch/modules";

/** The instruments that are heard through one channel, in the order they come in. */
export function voices(p: Patch, id: string, seen = new Set<string>()): string[] {
  const n = find(p, id);
  if (!n || seen.has(id)) return [];
  seen.add(id);
  if (moduleOf(n).group === "Instruments") return [id];
  const from = inputs(p, id, "in").flatMap((c) => voices(p, c.from, seen));
  return from.length ? from : [id];
}
/** Each instrument gets the same effects in a channel of its own. The sound is the same until something is moved. */
export function parted(p: Patch, id: string): Patch {
  const all = voices(p, id);
  if (all.length < 2) return p;
  const next = copy(p);
  // The chain from one instrument to the mixer, without the instrument.
  const way = (from: string): string[] | undefined => {
    if (from === id) return [];
    for (const c of p.cables)
      if (c.from === from && c.port === "in" && c.to !== MIXER) {
        const rest = way(c.to);
        if (rest) return [c.to, ...rest];
      }
  };
  const at = next.cables.findIndex((c) => c.from === id && c.to === MIXER);
  all.slice(1).forEach((voice, k) => {
    const chain = way(voice);
    if (!chain?.length) return;
    const names = new Map(chain.map((old) => [old, uid()]));
    for (const old of chain) {
      const n = find(p, old)!;
      next.nodes.push({ ...copy(n), id: names.get(old)!, x: n.x, y: n.y + 190 * (k + 1), name: undefined });
      // What moves the effect moves its twin.
      for (const c of inputs(p, old)) if (c.port !== "in") next.cables.push({ ...c, to: names.get(old)!, ...(names.has(c.from) ? { from: names.get(c.from)! } : {}) });
    }
    next.cables = next.cables.filter((c) => !(c.from === voice && c.to === chain[0] && c.port === "in"));
    next.cables.push({ from: voice, to: names.get(chain[0])!, port: "in" });
    chain.slice(1).forEach((to, i) => next.cables.push({ from: names.get(chain[i])!, to: names.get(to)!, port: "in" }));
    const end = names.get(id)!;
    next.cables.splice(at + 1 + k, 0, { from: end, to: MIXER, port: "in" });
    next.channels = { ...next.channels, [end]: copy(channel(p, id)) };
  });
  for (const n of next.nodes) if (n.name === undefined) delete n.name;
  return next;
}
export const namesOf = (p: Patch, ids: string[]) => ids.map((id) => title(find(p, id)!));
