// Finding things. Plain functions: what a thing answers to, how a list is narrowed
// and put in order, and a small drawing of the ones that have no picture.
import { find, type Node, type Values } from "../patch/graph";
import { drumRows, moduleOf } from "../patch/modules";
import { kindOf, type Kind } from "./kinds";

export type Source = "mine" | "factory" | "exchange";
/** What a thing is good for. A chain with an instrument and three effects is found under all of it. */
export type Facet = Kind | "effect" | "pattern" | "movement" | "chain";
export const facets: { facet: Facet; many: string; says: string }[] = [
  { facet: "portable", many: "Portables", says: "Small machines in a case, with keys and knobs" },
  { facet: "instrument", many: "Instruments", says: "What plays notes" },
  { facet: "effect", many: "Effects", says: "What a sound goes through" },
  { facet: "pattern", many: "Patterns", says: "Notes, chords and rhythms" },
  { facet: "chain", many: "Chains", says: "Several modules with their cables" },
  { facet: "sound", many: "Samples", says: "One recording, or one drum" },
  { facet: "movement", many: "Movement", says: "What turns a value by itself" },
  { facet: "shader", many: "Shaders", says: "Pictures made in Shader Lab" },
  { facet: "world", many: "Worlds", says: "3D scenes" },
  { facet: "logic", many: "Logic", says: "Rules that answer the music" },
  { facet: "machine", many: "Machines", says: "Sequencers that somebody invented in Motion Lab" },
  { facet: "mechanism", many: "Mechanisms", says: "Parts to build machines with" },
  { facet: "panel", many: "Panels", says: "Controls to play, and the patch they play" },
  { facet: "project", many: "Projects", says: "Whole pieces" },
  { facet: "preset", many: "Presets", says: "Everything that is modules with their settings" },
  { facet: "picture", many: "Pictures", says: "Images" },
  { facet: "film", many: "Films", says: "Films" },
  { facet: "model", many: "Models", says: "3D models" },
];
export type Entry = {
  /** One of its own among everything here, and the same the next time. */
  key: string;
  source: "mine" | "factory";
  kind: Kind;
  id: string;
  name: string;
  by: string;
  licence: string;
  version: string;
  about: string;
  tags: string[];
  folder: string;
  fav: boolean;
  /** When it was kept or changed last. */
  changed: number;
  facets: Facet[];
  /** A drum that it suits. */
  row?: number;
  /** All of it that is searched, in small letters. */
  text: string;
};
/** What it can do, from what is in it. */
export function facetsOf(kind: Kind, nodes: Node[] = []): Facet[] {
  if (kind === "portable") return ["portable", ...(nodes.some((n) => moduleOf(n).group === "Instruments") ? ["instrument" as const] : [])];
  if (kind === "machine") return ["machine", "pattern"];
  if (kind !== "preset") return [kind];
  const out = new Set<Facet>(["preset"]);
  for (const n of nodes) {
    const m = moduleOf(n);
    if (m.group === "Instruments" && n.type !== "pick") out.add("instrument");
    else if (m.group === "Effects") out.add("effect");
    else if (["Rhythm", "Melody", "Time"].includes(m.group)) out.add("pattern");
    else if (m.out === "mod") out.add("movement");
  }
  if (nodes.length > 1) out.add("chain");
  return [...out];
}
/** Other words for the same thing. Whoever comes from another program uses those. */
const said: string[][] = [
  ["reverb", "space", "room", "hall", "echo chamber"],
  ["delay", "echo"],
  ["distortion", "drive", "overdrive", "saturation", "fuzz", "dirt", "grit"],
  ["bitcrush", "bitcrusher", "crusher", "lofi", "lo-fi"],
  ["filter", "eq", "lowpass", "highpass", "cutoff"],
  ["sidechain", "pump", "ducking", "compressor"],
  ["pan", "stereo", "width"],
  ["lfo", "movement", "modulation", "sway"],
  ["arp", "arpeggio", "arpeggiator"],
  ["sequence", "sequencer", "steps", "pattern", "melody"],
  ["euclid", "euclidean"],
  ["machine", "motion lab", "mechanism", "physics", "sequencer"],
  ["drums", "drum", "kit", "beat", "percussion"],
  ["hat", "hihat", "hi-hat"],
  ["kick", "bass drum", "bd"],
  ["snare", "sd"],
  ["clap", "claps", "handclap"],
  ["pad", "strings", "ambient"],
  ["synth", "synthesizer", "synthesiser"],
  ["sample", "recording", "sampler"],
  ["visual", "picture", "shader", "visuals", "image"],
  ["3d", "world", "scene"],
  ["chain", "rack", "block", "preset"],
  ["piano", "keys"],
];
const others = new Map<string, string[]>();
for (const group of said) for (const w of group) others.set(w, [...(others.get(w) ?? []), ...group.filter((o) => o !== w)]);
/** The words somebody looks for, each with the others it can be said with. */
export const wordsOf = (query: string): string[][] => query.toLowerCase().split(/\s+/).filter(Boolean).map((w) => [w, ...(others.get(w) ?? [])]);
const boundary = (text: string, w: string) => (w.length > 3 ? text.includes(w) : new RegExp(`(^|[^\\p{L}\\d])${w.replace(/[^\p{L}\d]/gu, "\\$&")}`, "u").test(text));
/** Every word has to be there. Another word for it counts only as a whole one. */
export const answers = (text: string, words: string[][]) => words.every(([w, ...rest]) => text.includes(w) || rest.some((o) => boundary(text, o)));
export const textOf = (e: Pick<Entry, "name" | "by" | "kind" | "tags" | "about" | "facets">, more = "") => [e.name, e.by, kindOf(e.kind).title, ...e.facets, ...e.tags, e.about, more].join(" ").toLowerCase();

export type Order = "changed" | "name" | "by" | "heard";
export const orders: Record<Order, string> = { changed: "Newest first", name: "By name", by: "By maker", heard: "Heard last" };
/** One way of looking at the library. It can be kept under a name, and answers anew every time. */
export type Search = { query: string; facet: Facet | "all" | "fav" | "heard"; tag: string; folder: string; by: string; order: Order };
export const everything = (): Search => ({ query: "", facet: "all", tag: "", folder: "", by: "", order: "changed" });
export const sameSearch = (a: Search, b: Search) => (Object.keys(everything()) as (keyof Search)[]).every((k) => a[k] === b[k]);
export function cleanedSearch(raw: any): Search {
  const e = everything(),
    word = (k: "query" | "tag" | "folder" | "by") => (typeof raw?.[k] === "string" ? raw[k].slice(0, 80) : "");
  return {
    query: word("query"), tag: word("tag"), folder: word("folder"), by: word("by"),
    facet: ["all", "fav", "heard"].includes(raw?.facet) || facets.some((f) => f.facet === raw?.facet) ? raw.facet : e.facet,
    order: Object.hasOwn(orders, raw?.order) ? raw.order : e.order,
  };
}
/** What answers to it, in its order. `heard` says when a thing was heard last. */
export function sought(list: Entry[], s: Search, heard: Map<string, number> = new Map()): Entry[] {
  const words = wordsOf(s.query),
    exact = s.query.trim().toLowerCase();
  const found = list.filter((e) => (s.facet === "all" || (s.facet === "fav" ? e.fav : s.facet === "heard" ? heard.has(e.key) : e.facets.includes(s.facet))) && (!s.folder || e.folder === s.folder) && (!s.tag || e.tags.includes(s.tag)) && (!s.by || e.by === s.by) && answers(e.text, words));
  // What is called so comes before what only mentions it.
  const near = (e: Entry) => { if (!exact) return 0; const n = e.name.toLowerCase(); return n === exact ? 3 : n.startsWith(exact) ? 2 : n.includes(exact) ? 1 : 0; };
  const order = s.facet === "heard" ? "heard" : s.order;
  return found.sort((a, b) => near(b) - near(a) || (order === "heard" ? (heard.get(b.key) ?? 0) - (heard.get(a.key) ?? 0) : 0) || +b.fav - +a.fav || (order === "by" ? a.by.localeCompare(b.by) : order === "changed" ? b.changed - a.changed : 0) || (order === "changed" && a.source === "factory" ? 0 : a.name.localeCompare(b.name)));
}

// --- a drawing of what has no picture -----------------------------------------------------
export type Drawing = { /** Steps or notes: from, how long, how high, all 0 to 1. */ bars?: [number, number, number][]; /** A line from left to right, -1 to 1. */ line?: number[]; /** The bars are how loud it is, from the middle out. */ solid?: boolean; seed: number };
const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const tune = (v: Values): [number, number, number][] => {
  const n = Math.min(64, v.length ?? 16),
    list = (v.notes as (number | null)[]).slice(0, n),
    all = list.filter((k): k is number => k !== null),
    low = Math.min(...all),
    wide = Math.max(1, Math.max(...all) - low);
  return list.flatMap((k, i) => (k === null || k === undefined ? [] : [[i / n, 0.8 / n, (k - low) / wide] as [number, number, number]]));
};
/** What it does, as far as that can be seen from its settings. */
export function drawn(key: string, nodes: Node[] = []): Drawing {
  const seed = seedOf(key),
    of = (type: string) => nodes.find((n) => n.type === type)?.values,
    at = Array.from({ length: 48 }, (_, i) => i / 47);
  const drums = of("drums");
  if (drums) return { seed, bars: (drums.rows as number[][]).flatMap((row, r) => row.slice(0, 16).flatMap((h, i) => (h ? [[i / 16, 0.045, 1 - r / (drumRows.length - 1)] as [number, number, number]] : []))) };
  const steps = of("steps");
  if (steps) return { seed, bars: tune(steps) };
  const chords = of("chords");
  if (chords) return { seed, bars: (chords.chords as number[]).slice(0, chords.count).flatMap((c, i, l) => Array.from({ length: chords.voices }, (_, k) => [i / l.length, 0.92 / l.length, Math.min(1, (c + k * 2) / 14)] as [number, number, number])) };
  const e = of("euclid");
  if (e) return { seed, bars: Array.from({ length: e.steps }, (_, i) => i).filter((i) => ((i + e.turn) * e.pulses) % e.steps < e.pulses).map((i) => [i / e.steps, 0.7 / e.steps, 0.5]) };
  const w = of("wander");
  if (w) return { seed, bars: Array.from({ length: w.notes }, (_, i) => [i / w.notes, 0.8 / w.notes, seedOf(key + i)]) };
  const l = of("lfo");
  if (l) return { seed, line: at.map((t) => { const u = (t * 2) % 1; const v = l.shape === "saw" ? u : l.shape === "square" ? +(u < 0.5) : l.shape === "tri" ? 1 - Math.abs(2 * u - 1) : l.shape === "hold" ? seedOf(key + Math.floor(t * 12)) : l.shape === "perlin" ? 0.5 + 0.5 * Math.sin(t * 9 + 2 * Math.sin(t * 5)) : 0.5 - 0.5 * Math.cos(u * 2 * Math.PI); return (l.low + (l.high - l.low) * v) * 2 - 1; }) };
  // A tone as it leaves the effects: what each of them does to it can be seen.
  const fx = nodes.filter((n) => moduleOf(n).group === "Effects");
  if (fx.length || nodes.some((n) => moduleOf(n).group === "Instruments")) {
    const has = (type: string) => fx.find((n) => n.type === type)?.values;
    const f = has("filter"), d = has("drive"), y = has("delay"), r = has("space"), t = has("tremolo"), p = has("phaser") ?? has("chorus"), b = has("bend");
    const tone = (x: number) => { const k = 9 + seed * 5; let v = Math.sin(x * k * 2 * Math.PI) + (f && f.shape === "low" ? 0 : 0.35 * Math.sin(x * k * 5 * Math.PI)); if (b) v = Math.sin((x + 0.12 * Math.exp(-x * 6) * Math.sign(b.from)) * k * 2 * Math.PI); if (p) v += 0.6 * Math.sin(x * k * 2.14 * Math.PI); return v; };
    return { seed, line: at.flatMap((x) => [x, x + 0.5 / 48]).map((x) => {
      let env = y ? [0, 1, 2, 3].reduce((s, i) => { const u = x - i * 0.25; return s + (u >= 0 ? Math.exp(-u * 14) * (y.repeats as number) ** i : 0); }, 0) : r ? Math.exp(-x * (9 / (1 + r.size))) : 0.35 + 0.65 * Math.exp(-x * 2.4);
      if (t) env *= 1 - t.depth * (0.5 + 0.5 * Math.sin(x * t.times * 2 * Math.PI));
      let v = tone(x) * env;
      if (d) v = Math.tanh(v * (1 + d.amount * 2)) * 0.8;
      if (d && d.bits < 12) v = Math.round(v * 5) / 5;
      return Math.max(-1, Math.min(1, v * 0.8));
    }) };
  }
  return { seed };
}
/** How a recording looks, from its samples: the loudest of each stretch. */
export function outline(data: Float32Array, many = 64): number[] {
  const step = Math.max(1, Math.floor(data.length / many)),
    out = Array.from({ length: many }, (_, i) => { let top = 0; for (let k = i * step; k < Math.min(data.length, (i + 1) * step); k += 4) top = Math.max(top, Math.abs(data[k])); return top; }),
    most = Math.max(...out, 1e-6);
  return out.map((v) => v / most);
}
export { find };
