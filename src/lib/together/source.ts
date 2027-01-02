// Where the notes of an instrument come from, what else they drive, and what can be turned on
// the way to the mixer. All of it is read from the cables, and nothing is guessed from names.
import { MIXER, channel, find, flowing, inputs, midi, modes, outlet, roots, title, uid, type Cable, type Node, type Patch } from "../patch/graph";
import { drumRows, moduleOf } from "../patch/modules";
import { chordRows, normalize } from "../patch/expansion";
import { laneOf } from "../song/model";
import { padName, type Kit } from "../sampler/kit";
import type { Extra } from "./jam";
import type { Ear } from "./play";
import type { Source, Tune } from "./wire";

/** What can be written in on a telephone. */
export const open = ["steps", "drums", "euclid", "chords", "arp", "kept", "pads"];
const carries = ["notes", "rhythm"];
const ports = (n: Node) => moduleOf(n).inputs.filter((i) => !i.only && i.kinds.some((k) => carries.includes(k))).map((i) => i.port);
/** Every module that decides what this one plays, the nearest first. */
export function sourcesOf(p: Patch, id: string): Node[] {
  const out: Node[] = [],
    flow = flowing(p),
    seen = new Set<string>();
  const back = (at: string, first = false) => {
    if (seen.has(at)) return;
    seen.add(at);
    const n = find(flow, at);
    if (!n || (n.off && !first)) return;
    const from = ports(n).flatMap((port) => inputs(flow, at, port));
    // A kit and a sampler hold their own hits, whatever else strikes them.
    if (open.includes(n.type) || (!first && !from.length && carries.concat("same").includes(moduleOf(n).out))) out.push(n);
    for (const c of from) back(c.from);
  };
  back(id, true);
  return out;
}
/** The instruments that one of them reaches. */
export function drives(p: Patch, id: string): Node[] {
  const out: Node[] = [],
    seen = new Set<string>();
  const on = (at: string) => {
    if (seen.has(at)) return;
    seen.add(at);
    const n = find(p, at);
    if (!n || at === MIXER) return;
    if (moduleOf(n).group === "Instruments") return void out.push(n);
    for (const c of flowing(p).cables) if (c.from === at && c.to !== MIXER && ports(find(p, c.to)!).includes(c.port)) on(c.to);
  };
  on(id);
  return out;
}
/** What the sound of it goes through, with itself, as far as the mixer. */
export function wayOut(p: Patch, id: string): Node[] {
  const out: Node[] = [];
  let at: string | undefined = id;
  const end = outlet(p, id);
  for (const seen = new Set<string>(); at && !seen.has(at); ) {
    seen.add(at);
    const n = find(p, at);
    if (n) out.push(n);
    if (at === end) break;
    at = flowing(p).cables.find((c) => c.from === at && c.to !== MIXER && c.port === "in" && !seen.has(c.to) && (c.to === end || !!outlet(p, c.to)))?.to;
  }
  return out;
}
/** Why nothing is heard of it, in words. */
export function silent(p: Patch, id: string, now: { muted: boolean; section: number }): string {
  const out = outlet(p, id);
  if (!out) return "It is not connected to the mixer, so nobody can hear it.";
  const c = channel(p, out),
    solo = Object.entries(p.channels).some(([k, v]) => v.solo && k !== out && inputs(p, MIXER).some((a) => a.from === k));
  if (c.mute || now.muted) return "It is muted in the mixer.";
  if (solo && !c.solo) return "Something else is heard alone.";
  if (c.rests.includes(now.section) && p.sections.length > 1) return `It rests in ${p.sections[now.section]?.name ?? "this section"}.`;
  if (p.arrange && !p.arrange.off && laneOf(p.arrange, out).mode === "off") return "It is switched off in the arrangement.";
  return "";
}
function tune(p: Patch, n: Node, voice?: Node): Tune {
  const scale = modes[p.key.mode] ?? modes.minor,
    octave = typeof voice?.values.octave === "number" ? voice.values.octave : 3,
    unit = n.type === "kept" ? (n.values.steps === "pitch" ? "pitch" : n.values.steps === "semitones" ? "half" : "scale") : "scale";
  return { root: roots.indexOf(p.key.root), scale, unit, base: midi(p.key, octave, 0) };
}
/** One of them as a telephone gets to see it, without what is written in it. */
export function sourceFor(p: Patch, n: Node, voice: Node, mine: string[]): Omit<Source, "data" | "rev"> {
  const all = drives(p, n.id),
    others = all.filter((k) => !mine.includes(k.id)).map((k) => title(k).slice(0, 24)),
    v = n.type === "chords" ? normalize("chords", n.values) : n.values,
    scale = modes[p.key.mode] ?? modes.minor;
  return {
    id: n.id, type: n.type, name: title(n).slice(0, 32), also: others.slice(0, 6),
    made: !open.includes(n.type), locked: !!n.lock,
    tune: tune(p, n, voice),
    ...(n.type === "drums" ? { rows: drumRows.map((r) => r[0].toUpperCase() + r.slice(1)) } : {}),
    ...(n.type === "pads" ? { rows: (n.values.kit as Kit).pads.map((k, i) => (k.sound ? padName(k, i).slice(0, 16) : "")) } : {}),
    ...(n.type === "chords" ? { says: chordRows(v, scale).map((r: number[]) => r.map((h) => names[(((h + roots.indexOf(p.key.root)) % 12) + 12) % 12]).join(" ")) } : {}),
  };
}
/** How a telephone can play this by itself, and what is missing when it does. */
export function earOf(p: Patch, id: string, from: { n: Node }[]): Ear | undefined {
  const n = find(p, id);
  if (!n || !from.some((k) => open.includes(k.n.type))) return;
  const v = n.values, way = wayOut(p, id).slice(1).filter((k) => !k.off), low = way.find((k) => k.type === "filter" && k.values.shape === "low"),
    // What changes the notes on the way, and is not written in, is only known to the song.
    between = flowing(p).nodes.filter((k) => !open.includes(k.type) && k.id !== id && !k.off && carries.concat("same").includes(moduleOf(k).out) && drives(p, k.id).some((d) => d.id === id)),
    plain = [...new Set([...between, ...way.filter((k) => k !== low)].map((k) => title(k).slice(0, 24)))].slice(0, 6),
    bright = low ? { cutoff: Math.round(low.values.cutoff * (1 + low.values.snap / 3)) } : {};
  if (n.type === "drums") return { as: "drums", plain, ...(v.kit === "synth" && [0, 1, 2, 3, 4].every((i) => !v["sample" + i] || v["sample" + i].startsWith("syn:")) ? {} : { swap: "These drums are recordings, and recordings stay with the song." }) };
  if (n.type === "pads") return { as: "pads", plain, swap: "These pads are recordings, and recordings stay with the song." };
  const shape = ["attack", "decay", "sustain", "release"].map((k) => v[k]);
  if (n.type === "synth" && shape.every((k) => typeof k === "number")) return { as: "synth", wave: v.wave, shape: shape as [number, number, number, number], level: v.level, ...(v.fm ? { fm: v.fm } : {}), ...bright, plain };
  return { as: "synth", plain, ...bright, swap: `${title(n).slice(0, 24)} is an instrument that only the song can play.` };
}
const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** A module of one's own in the place of one that others read as well, or of one that makes things up. */
export function instead(p: Patch, old: string, mine: string[], by: string, type?: string, values?: Record<string, any>): Extra | undefined {
  const n = find(p, old);
  if (!n) return;
  const node: Node = { id: uid(), type: type ?? n.type, x: n.x, y: n.y + moduleOf(n).h + 60, values: structuredClone(values ?? n.values), ...(n.name ? { name: n.name } : {}) },
    // Only the cables that lead to these instruments, and not those that lead to somebody else's.
    cut = p.cables.filter((c) => c.from === old && c.to !== MIXER && (mine.includes(c.to) || (drives(p, c.to).length > 0 && drives(p, c.to).every((k) => mine.includes(k.id)))) && ports(find(p, c.to)!).includes(c.port));
  if (!cut.length) return;
  const kept = type ? [] : p.cables.filter((c) => c.to === old).map((c): Cable => ({ ...c, to: node.id }));
  return { by, node, cut, cables: [...cut.map((c): Cable => ({ ...c, from: node.id })), ...kept] };
}
/** A curve on a knob that nothing else moves. */
export const mover = (p: Patch, to: string, key: string, points: number[], bars: number, by: string): Extra | undefined => {
  const n = find(p, to);
  if (!n || inputs(p, to, key).length) return;
  const node: Node = { id: uid(), type: "lfo", x: n.x - 300, y: n.y + moduleOf(n).h + 40, values: { ...structuredClone(moduleOf({ type: "lfo", values: {} } as any).defaults), shape: "draw", points, bars, low: 0, high: 1 } };
  return { by, node, cables: [{ from: node.id, to, port: key }], cut: [] };
};
