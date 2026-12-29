// What Phase comes with, from every corner of the studio, as things that lie in the
// library. Each is made when it is asked for, so the original can never be changed:
// what goes into a patch, or into Mine, is a copy.
import { MIXER, copy, type Values } from "../patch/graph";
import { build, examples } from "../patch/examples";
import { parts } from "../patch/ideas";
import { drumRows, drumSounds, instrumentNames, moreInstruments } from "../patch/modules";
import { starts as shaders } from "../patch/lab/starts";
import { starts as logics } from "../patch/logic/rules";
import { studies } from "../motionlab/studies";
import { presets } from "../patch/sound/presets";
import { starts as worlds } from "../patch/world/starts";
import { factory as portables } from "../portable/shelf";
import { patched } from "../projects";
import { bundled } from "../songs/facts";
import type { Block, Kind } from "./kinds";
import type { Origin } from "./stock.svelte";

export type Made_ = {
  key: string;
  kind: Kind;
  id: string;
  name: string;
  about: string;
  tags: string[];
  by: string;
  licence: string;
  /** Recordings it plays from the free library, fetched when they are first heard. */
  sounds?: string[];
  /** A drum of the kit that it suits, 0 to 4. */
  row?: number;
  make: () => any;
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Modules without the mixer, laid out as in a patch. */
function block(name: string, nodes: Parameters<typeof build>[1], cables: string[]): Block {
  const p = build(["C", "minor"], nodes, cables);
  return { name, nodes: p.nodes.filter((n) => n.id !== MIXER && n.type !== "screen"), cables: p.cables.filter((c) => c.to !== MIXER && p.nodes.find((n) => n.id === c.to)?.type !== "screen") };
}
const one = (name: string, type: string, values: Values) => () => block(name, { it: [type, values, name] }, []);

const effects: [name: string, type: string, values: Values, about: string, tags: string[]][] = [
  ["Dusk", "filter", { shape: "low", cutoff: 480, bite: 2 }, "Takes the light off the top", ["warm", "dark"]],
  ["Rubber lid", "filter", { shape: "low", cutoff: 700, bite: 12, snap: 2 }, "Closes after every note, with a bite", ["acid", "bass"]],
  ["Telephone", "filter", { shape: "band", cutoff: 1400, bite: 6 }, "Only the middle is left", ["lofi", "thin"]],
  ["Air only", "filter", { shape: "high", cutoff: 2400, bite: 1 }, "Lifts the sound off the floor", ["bright", "thin"]],
  ["Tape echo", "delay", { time: 3 / 16, repeats: 0.55, amount: 0.4 }, "Dotted, and it goes on for a while", ["echo"]],
  ["Dub echo", "delay", { time: 3 / 8, repeats: 0.78, amount: 0.55 }, "Long repeats that pile up", ["echo", "dub"]],
  ["Slapback", "delay", { time: 1 / 16, repeats: 0.15, amount: 0.35 }, "One quick answer from the wall", ["echo", "short"]],
  ["Small room", "space", { size: 1.5, amount: 0.25 }, "Four walls close by", ["reverb", "short"]],
  ["Stone hall", "space", { size: 7, amount: 0.5 }, "Large and hard", ["reverb", "long"]],
  ["Cathedral", "space", { size: 12, amount: 0.75 }, "More room than sound", ["reverb", "long", "ambient"]],
  ["Warm drive", "drive", { amount: 0.6, trim: 0.55 }, "A little hair on it", ["distortion", "warm"]],
  ["Dirty drive", "drive", { amount: 2.4, trim: 0.32 }, "Pushed until it growls", ["distortion", "bass"]],
  ["Broken console", "drive", { amount: 0.8, bits: 5, trim: 0.4 }, "Too few numbers for the sound", ["distortion", "lofi", "bitcrush"]],
  ["Wide twin", "chorus", { drift: 0.24, rate: 0.5, amount: 0.8 }, "Two of it, not quite in tune", ["wide", "detune"]],
  ["Seasick", "chorus", { drift: 0.7, rate: 1.4, amount: 1 }, "Two of it, both leaning", ["wide", "wobble"]],
  ["Slow phase", "phaser", { rate: 0.2, centre: 900, depth: 0.8 }, "A hollow place that wanders", ["sweep"]],
  ["Shiver", "tremolo", { times: 16, depth: 0.7, shape: "sine" }, "Sixteen small waves in a bar", ["pulse"]],
  ["Gate", "tremolo", { times: 8, depth: 1, shape: "square" }, "On and off, eight times in a bar", ["pulse", "rhythm"]],
  ["Dropped note", "bend", { from: 7, time: 0.09 }, "Falls into every note from above", ["pitch"]],
  ["Slide up", "bend", { from: -5, time: 0.12 }, "Leans into every note from below", ["pitch"]],
];
const movements: [name: string, values: Values, about: string][] = [
  ["Slow breath", { shape: "sine", bars: 8, low: 0.15, high: 0.75 }, "Up and down over eight bars"],
  ["Rise", { shape: "saw", bars: 4, low: 0, high: 1 }, "Climbs for four bars, then begins again"],
  ["Drifting", { shape: "perlin", bars: 2, low: 0.2, high: 0.8 }, "Wanders and never repeats"],
  ["Random steps", { shape: "hold", bars: 1, low: 0.1, high: 0.9 }, "A new place sixteen times a bar"],
];
const o = 0;
const patterns: [name: string, type: string, values: Values, about: string, tags: string[]][] = [
  ["Low pulse", "steps", { length: 8, notes: [0, 0, null, 0, 0, null, 0, 3, ...Array(8).fill(0)] }, "Mostly one note, pushed along", ["bass", "simple"]],
  ["Night walk", "steps", { length: 16, bars: 2, notes: [0, null, 2, 4, null, 7, null, 4, 5, null, 4, 2, null, 0, null, -3] }, "Two bars that go out and come home", ["melody"]],
  ["Question", "steps", { length: 16, bars: 2, notes: [0, null, 4, null, 7, null, 9, null, null, null, 8, null, null, null, null, null] }, "Climbs, and leaves it open", ["melody", "sparse"]],
  ["Four slow chords", "chords", { chords: [0, 5, 3, 4, o, o, o, o], count: 4, voices: 4, bars: 2 }, "Eight bars, wide and calm", ["chords", "ambient"]],
  ["Two chords", "chords", { chords: [0, 3, o, o, o, o, o, o], count: 2, voices: 3, bars: 1 }, "Back and forth, a bar each", ["chords", "simple"]],
  ["Descent", "chords", { chords: [7, 6, 5, 4, 3, 2, 1, 0], count: 8, voices: 3, bars: 0.5 }, "Down the scale, two to a bar", ["chords"]],
  ["Loose wander", "wander", { walk: "drift", notes: 8, reach: 8, loop: 2, seed: 77 }, "Finds its own way, and remembers it for two bars", ["melody", "random"]],
  ["Leaping wander", "wander", { walk: "leap", notes: 6, reach: 14, loop: 4, seed: 208 }, "The same with long legs", ["melody", "random"]],
  ["Three over eight", "euclid", { pulses: 3, steps: 8 }, "Three hits, as even as they can be", ["rhythm", "euclid"]],
  ["Five over sixteen", "euclid", { pulses: 5, steps: 16 }, "A push that lands late", ["rhythm", "euclid"]],
  ["Seven over sixteen", "euclid", { pulses: 7, steps: 16, turn: 2 }, "Busy, and never square", ["rhythm", "euclid"]],
];
const chains: [name: string, nodes: Parameters<typeof build>[1], cables: string[], about: string, tags: string[]][] = [
  ["Grit bass", { it: ["synth", { wave: "sawtooth", octave: 2, attack: 0.004, decay: 0.2, sustain: 0.5, release: 0.08, level: 0.5 }, "Grit bass"], lid: ["filter", { cutoff: 420, bite: 9, snap: 2 }], dirt: ["drive", { amount: 1.4, trim: 0.4 }] }, ["it > lid > dirt"], "A saw, a lid and some dirt. It plays your notes", ["bass", "acid"]],
  ["Glass pad", { it: ["synth", { wave: "supersaw", octave: 4, attack: 0.9, decay: 0.5, sustain: 0.6, release: 2, level: 0.18 }, "Glass pad"], wide: ["chorus", { drift: 0.2, rate: 0.4, amount: 0.7 }], hall: ["space", { size: 9, amount: 0.6 }] }, ["it > wide > hall"], "Wide and slow, a long way off. It plays your notes", ["pad", "ambient"]],
  ["Dust and echo", { dust: ["drive", { amount: 0.4, bits: 7, trim: 0.5 }, "Dust"], echo: ["delay", { time: 3 / 16, repeats: 0.6, amount: 0.45 }] }, ["dust > echo"], "Two effects in a row, for anything that sounds", ["effects", "lofi", "echo"]],
  ["Underwater", { lid: ["filter", { cutoff: 380, bite: 3 }, "Underwater"], sway: ["phaser", { rate: 0.3, centre: 600, depth: 0.9 }], room: ["space", { size: 5, amount: 0.45 }] }, ["lid > sway > room"], "Three effects in a row, all of them wet", ["effects", "dark"]],
];

const phase = { by: "Phase", licence: "CC0" };
function gathered(): Made_[] {
  const list: Made_[] = [],
    add = (kind: Kind, name: string, about: string, tags: string[], make: () => any, more: Partial<Made_> = {}) => list.push({ key: `factory/${kind}/${more.id ?? slug(name)}`, kind, id: slug(name), name, about, tags, ...phase, make, ...more });
  for (const f of portables) {
    const it = f.make();
    add("portable", it.name, f.blurb, ["synth", "playable"], f.make, { id: it.id });
  }
  for (const v of presets) add("instrument", v.name, v.blurb, ["synth", "sound lab"], v.make);
  for (const [name, sound] of [...Object.entries(instrumentNames), ...Object.entries(moreInstruments).map(([sound, name]) => [name, sound])]) {
    const own = Object.hasOwn(instrumentNames, name),
      said = name[0].toUpperCase() + name.slice(1);
    add("preset", said, "Recorded, from the free sound library", ["acoustic", "recorded", "instrument"], one(said, "sampler", own ? { sound: name } : { other: sound }), { id: "acoustic-" + slug(name), sounds: [sound], licence: "CC0", by: "VCSL" });
  }
  for (const [name, type, values, about, tags] of effects) add("preset", name, about, ["effect", type === "space" ? "space" : type, ...tags], one(name, type, values), { id: "effect-" + slug(name) });
  for (const [name, type, values, about, tags] of patterns) add("preset", name, about, ["pattern", ...tags], one(name, type, values), { id: "pattern-" + slug(name) });
  for (const [name, values, about] of movements) add("preset", name, about, ["movement", "lfo"], one(name, "lfo", values), { id: "movement-" + slug(name) });
  for (const [name, nodes, cables, about, tags] of chains) add("preset", name, about, ["chain", ...tags], () => block(name, nodes, cables), { id: "chain-" + slug(name) });
  for (const k of parts) {
    const drums = Object.values(k.nodes).some(([type]) => type === "drums");
    add("preset", k.name, k.blurb, ["chain", drums ? "drums" : "ready to play"], () => block(k.name, k.nodes, k.cables), { id: "part-" + slug(k.name) });
  }
  const seen = new Set<string>();
  drumSounds.forEach((row, i) => {
    for (const [sound, name] of Object.entries(row)) {
      if (seen.has(sound)) continue;
      seen.add(sound);
      const made = sound.startsWith("syn:");
      add("sound", name, made ? "Made by Phase, for a drum of a kit" : "A recording from the free sound library", ["drum", drumRows[i], made ? "synth" : "recorded"], () => undefined, { id: sound, key: "factory/sound/" + sound, row: i, ...(made ? {} : { sounds: [sound], by: "VCSL" }) });
    }
  });
  for (const s of shaders) add("shader", s.name, s.blurb, ["picture"], s.make);
  for (const s of worlds) add("world", s.name, s.blurb, ["picture", "3d"], s.make);
  for (const s of logics) add("logic", s.name, s.blurb, ["rules", "melody"], s.make);
  for (const s of studies) add("machine", s.name, s.says, ["motion lab", "sequencer"], s.make, { id: "machine-" + slug(s.name) });
  for (const e of examples)
    add("project", e.name, e.blurb, [e.blurb.split(".")[0].toLowerCase()].filter((t) => t.length < 20), () => patched(e.name, e.bpm, e.make(), e.finish));
  // The pieces in code that lie among the projects from the start. Whoever has changed one finds it whole here.
  for (const [name, [make]] of bundled()) if (!examples.some((e) => e.name === name)) add("project", name, "A piece in code, to play and take apart", ["code"], () => copy(make()));
  return list;
}
let all: Made_[] | undefined;
/** Everything that Phase comes with. The list is made once, and the things when they are wanted. */
export const factory = (): Made_[] => (all ??= gathered());
export const factoryOf = (key: string) => factory().find((f) => f.key === key);
/** Said of a copy, so that it is known where it began. */
export const originOf = (f: Made_): Origin => ({ id: "phase-" + f.id, name: f.name, by: f.by, licence: f.licence, version: "1" });
export const madeOf = (f: Made_) => copy(f.make() ?? null) ?? undefined;
