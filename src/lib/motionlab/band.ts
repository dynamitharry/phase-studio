// Instruments for a machine: one for each output that has none, of the kind that its trial
// voice sounded like. They are ordinary modules, and anything can take their place.
import { MIXER, connected, find, size, sourcesIn, type Node, type Patch } from "../patch/graph";
import { fresh as freshly } from "../patch/wiring";
import type { Machine } from "./machine";

const like: Record<string, [type: string, values: Record<string, unknown>]> = {
  glass: ["synth", { wave: "sine", fm: 2, attack: 0.004, release: 0.5, level: 0.45 }],
  pluck: ["synth", { wave: "triangle", attack: 0.003, release: 0.25, level: 0.45 }],
  bass: ["synth", { wave: "sawtooth", attack: 0.005, release: 0.12, level: 0.35 }],
  soft: ["synth", { wave: "triangle", attack: 0.08, release: 0.7, level: 0.35 }],
  bell: ["synth", { wave: "sine", fm: 5, attack: 0.002, release: 0.9, level: 0.35 }],
  kick: ["drum", { voice: "kick" }], snare: ["drum", { voice: "snare" }], hat: ["drum", { voice: "hat" }], wood: ["drum", { voice: "rim" }],
};
/** Outputs that something in the patch listens to. */
export const heardOf = (p: Patch, id: string): string[] => [...new Set(p.cables.filter((c) => c.from === id && !c.off).flatMap((c) => sourcesIn(p, c).map((s) => s.split(".").at(-1)!)))];
/** The patch with an instrument on these outputs, or on every one that has none. */
export function voiced(p: Patch, id: string, only?: string[]): { patch: Patch; made: string[] } {
  const n = find(p, id);
  if (!n) return { patch: p, made: [] };
  const has = heardOf(p, id), made: string[] = [];
  let next = p, y = n.y;
  for (const o of (n.values.machine as Machine).outs) {
    if (o.kind === "level" || (only ? !only.includes(o.id) : has.includes(o.id))) continue;
    const hit = o.kind === "hits", wish = like[o.o?.voice] ?? like.glass, [type, values] = hit ? (wish[0] === "drum" ? wish : (["drum", { voice: o.o?.voice === "bell" ? "bell" : "rim" }] as (typeof like)[string])) : wish[0] === "synth" ? wish : like.pluck,
      x = n.x + size(p, n).w + 90, base = freshly(type, { x, y }), k: Node = { ...base, name: o.name, values: { ...base.values, ...values } }, { w, h } = size(p, k);
    // Below what stands there already, and never on top of it.
    for (let i = 0; i < 40; i++) {
      const there = next.nodes.find((q) => { const s = size(next, q); return q.x < x + w && q.x + s.w > x && q.y < y + h && q.y + s.h > y; });
      if (!there) break;
      y = there.y + size(next, there).h + 34;
    }
    k.y = y;
    y += size(p, k).h + 34;
    next = { ...next, nodes: [...next.nodes, k] };
    next = connected(next, { from: id, to: k.id, port: hit ? "rhythm" : "in", rows: [o.id] }) ?? next;
    next = connected(next, { from: k.id, to: MIXER, port: "in" }) ?? next;
    made.push(k.id);
  }
  return { patch: next, made };
}
