// The shelf: the portables that somebody keeps in this browser, and the ones that
// come with Phase. A patch always has a copy of its own of what it plays.
import { build } from "../patch/examples";
import { copper, presets } from "../patch/sound/presets";
import { MIXER, grouped } from "../patch/graph";
import { MOST, cleanedPortable, type Look, type Portable } from "./portable";

const KEY = "phase-portables";
export function shelf(): Portable[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.slice(0, MOST).flatMap((k) => cleanedPortable(k) ?? []) : [];
  } catch {
    return [];
  }
}
function put(list: Portable[]): string | undefined {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return "This browser has no room left for it.";
  }
}
/** Put one on the shelf, in place of the same one from before. Says what went wrong, if anything did. */
export function shelve(it: Portable): string | undefined {
  const list = shelf(),
    i = list.findIndex((k) => k.id === it.id);
  if (i < 0 && list.length >= MOST) return `There is room for ${MOST} on the shelf. Take one away first.`;
  return put(i < 0 ? [it, ...list] : list.map((k) => (k.id === it.id ? it : k)));
}
export const unshelve = (id: string) => put(shelf().filter((k) => k.id !== id));

// --- the ones that come with Phase ---------------------------------------------------
type Nodes = Parameters<typeof build>[1];
const o = null;
const preset = (name: string) => presets.find((k) => k.name === name)!.make();
function ready(id: string, name: string, look: Look, nodes: Nodes, cables: string[], knobs: string[], level = 0.8): Portable {
  const p = build(["D", "minor"], nodes, cables),
    names = Object.keys(nodes),
    of = (n: string) => p.nodes.filter((k) => k.id !== MIXER)[names.indexOf(n)].id,
    made = grouped({ ...p, cables: p.cables.filter((c) => c.to !== MIXER), channels: {} }, names.map(of), name),
    g = made.groups!.at(-1)!;
  return { id: "phase-" + id, name, level, patch: { ...made, groups: [{ ...g, look, knobs: knobs.map((k) => ({ node: of(k.split(".")[0]), key: k.split(".")[1] })) }] } };
}
export const factory: { blurb: string; make: () => Portable }[] = [
  {
    blurb: "A bright little lead with an echo",
    make: () =>
      ready("lead", "Pip", { body: "lime", critter: "moth" }, {
        line: ["steps", { length: 16, notes: [0, o, 4, o, 7, o, 4, 2, o, 5, o, 4, 9, o, 7, o] }],
        voice: ["synth", { wave: "square", octave: 4, fm: 0, attack: 0.004, decay: 0.12, sustain: 0.3, release: 0.12, level: 0.3 }],
        tone: ["filter", { cutoff: 2600, bite: 4 }],
        echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.3 }],
      }, ["line > voice > tone > echo > mixer"], ["tone.cutoff", "tone.bite", "voice.fm", "voice.release"]),
  },
  {
    blurb: "One low note at a time, sliding into the next",
    make: () =>
      ready("bass", "Dune", { body: "sand", critter: "snail" }, {
        line: ["steps", { length: 16, notes: [0, o, o, 0, o, o, 3, o, 0, o, o, 7, o, 4, o, o] }],
        voice: ["tone", { voice: { ...preset("Rubber"), name: "Dune" }, octave: 2, level: 0.6 }],
        dirt: ["drive", { amount: 0.25 }],
      }, ["line > voice > dirt > mixer"], ["voice.m_1", "dirt.amount", "voice.octave", "voice.level"]),
  },
  {
    blurb: "A pluck of copper. Bite opens it",
    make: () =>
      ready("pluck", "Kettle", { body: "coral", critter: "crab" }, {
        line: ["steps", { length: 16, notes: [0, 2, o, 4, o, 7, o, o, 5, o, 4, o, 2, o, o, o] }],
        voice: ["tone", { voice: { ...copper(), name: "Kettle" }, octave: 3 }],
        room: ["space", { size: 2, amount: 0.2 }],
      }, ["line > voice > room > mixer"], ["voice.m_1", "voice.m_2", "room.amount", "voice.level"]),
  },
  {
    blurb: "A slow, wide pad for chords held by hand",
    make: () =>
      ready("pad", "Fog Horn", { body: "clear", critter: "jelly" }, {
        voice: ["tone", { voice: { ...preset("Slack Water"), name: "Fog Horn" }, octave: 3 }],
        wide: ["chorus", {}],
        room: ["space", { size: 7, amount: 0.45 }],
      }, ["voice > wide > room > mixer"], ["voice.m_1", "voice.m_2", "room.amount", "voice.level"]),
  },
  {
    blurb: "Five drums on five pads",
    make: () =>
      ready("drums", "Knock", { body: "night", critter: "ghost" }, {
        kit: ["drums", { level: 0.8, swing: 0.12, rows: [
          [1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.4],
          Array(16).fill(0),
          [0.8, 0, 0.5, 0.3, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0.3, 0.8, 0, 0.5, 0],
          Array(16).fill(0),
        ] }],
        tone: ["filter", { cutoff: 9000, bite: 2 }],
        dirt: ["drive", { amount: 0.2 }],
      }, ["kit > tone > dirt > mixer"], ["tone.cutoff", "dirt.amount", "kit.swing", "kit.level"]),
  },
];
