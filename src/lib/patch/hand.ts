// One note through one instrument, and through everything that comes after it
// on the way to the mixer. What else plays there is left out.
import { compile } from "./compile";
import { MIXER, channel, find, midi, modes, outlet, roots, type Node, type Patch } from "./graph";
import { moduleOf } from "./modules";

/** What can be played by hand: it makes a sound of a note, or of a strike. */
export const playable = (p: Patch): Node[] => p.nodes.filter((n) => moduleOf(n).group === "Instruments" && !["pick", "mixer"].includes(n.type) && !n.off);
export type Handed = { code: string; /** The channel it is heard in, if it reaches the mixer. */ channel?: string; drums: boolean };
const HAND = "phase_hand_note";
/** The code for one strike in cycle 0. Notes are written as 48, and moved from there. */
export function handed(p: Patch, id: string, force: number, row = 0): Handed | undefined {
  const n = find(p, id);
  if (!n) return;
  const out = outlet(p, id),
    way = new Set<string>([id]);
  // One that is tried on its own has no mixer. It goes through what it stands before all
  // the same, as far as that goes.
  let last = id;
  if (!out) for (const seen = new Set([id]); ; seen.add(last)) {
    const on = p.cables.find((c) => c.from === last && c.to !== MIXER && c.port === "in" && !seen.has(c.to) && moduleOf(find(p, c.to)!).out === "sound" && moduleOf(find(p, c.to)!).inputs.some((i) => i.port === "in" && i.kinds.includes("sound")));
    if (!on) break;
    last = on.to;
  }
  // Everything between the instrument and its channel.
  const leads = (from: string, seen: string[] = []): boolean => {
    if (from === (out ?? last)) return true;
    let any = false;
    for (const c of p.cables)
      if (c.from === from && c.to !== MIXER && !seen.includes(c.to) && ["in"].includes(c.port) && leads(c.to, [...seen, from])) (any = true), way.add(c.to);
    return any;
  };
  leads(id);
  const m = moduleOf(n),
    notes = m.inputs.find((i) => i.kinds.includes("notes")),
    beat = m.inputs.find((i) => i.kinds.includes("rhythm")),
    drums = n.type === "drums",
    port = notes?.port ?? beat?.port;
  const cables = p.cables.filter((c) => {
    if (c.to === MIXER) return c.from === out;
    if (!way.has(c.to)) return !["pick", "trigger"].includes(find(p, c.to)!.type);
    // Movement stays. Of the sound only what comes from the instrument itself does.
    const input = moduleOf(find(p, c.to)!).inputs.find((i) => i.port === c.port);
    return !input || (way.has(c.from) && c.to !== id);
  });
  const nodes: Node[] = p.nodes.map((k) => {
    if (k.id !== id || !drums) return k;
    const only = (r: number) => Array.from({ length: 16 }, (_, i) => (r === row && !i ? force : 0));
    return { ...k, values: { ...k.values, rows: [0, 1, 2, 3, 4].map(only), lengths: Array(5).fill(16), rotate: Array(5).fill(0), mute: Array(5).fill(false), solo: Array(5).fill(false), chance: Array(80).fill(1), roll: Array(80).fill(1), swing: 0, beat: 16 } };
  });
  if (port && !drums) {
    nodes.push({ id: HAND, type: "code", x: 0, y: 0, values: { code: notes ? `note(48).velocity(${force})` : `"x".velocity(${force})` } });
    cables.push({ from: HAND, to: id, port });
    // What answers to how hard a note lands hears this one.
    for (const [i, c] of cables.entries()) if (find(p, c.to)?.type === "velocity" && c.port === "in") cables[i] = { ...c, from: HAND };
  }
  if (!out) cables.push({ from: last, to: MIXER, port: "in" });
  const made = compile({ ...p, arrange: undefined, song: undefined, nodes, cables, sections: [{ name: "A", length: 1 }], channels: out ? { [out]: { ...channel(p, out), mute: false, solo: false, rests: [] } } : {} }),
    end = out ?? last;
  if (!made.probes[end]) return;
  return { code: `(${made.probes[end]})${made.tails[end] ?? ""}`, channel: out, drums };
}
/** The note of one step in the scale of the patch, on this instrument. */
export function pitch(p: Patch, n: Node, step: number, octave = 0): number {
  const base = typeof n.values.octave === "number" ? n.values.octave : 3;
  return midi(p.key, base + octave, step);
}
/** Whether a key on a keyboard belongs to the scale. */
export const inScale = (p: Patch, note: number) => modes[p.key.mode].includes((((note - roots.indexOf(p.key.root)) % 12) + 12) % 12);
