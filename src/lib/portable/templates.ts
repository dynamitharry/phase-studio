// Somewhere to begin. Four instruments that can be played as they are, and that
// are there to be changed. And one with nothing in it.
import { build } from "../patch/examples";
import { MIXER, blank, grouped, uid, type Group, type Patch } from "../patch/graph";
import type { Portable } from "./portable";
import { asKnobs, proposed, suggested } from "./propose";

type Nodes = Parameters<typeof build>[1];
const o = null;
export const newId = () => "p" + uid() + uid().slice(0, 4);
function from(name: string, look: Group["look"], theme: number, nodes: Nodes, cables: string[]): Portable {
  const p = build(["D", "minor"], nodes, cables),
    ids = p.nodes.filter((n) => n.id !== MIXER).map((n) => n.id),
    made = grouped({ ...p, cables: p.cables.filter((c) => c.to !== MIXER), channels: {} }, ids, name),
    g = { ...made.groups!.at(-1)!, look };
  const patch: Patch = { ...made, groups: [g] };
  return { id: newId(), name, level: 0.8, patch: { ...patch, groups: [{ ...g, knobs: asKnobs(suggested(patch, g)), look: { ...look!, case: proposed(patch, g, theme) } }] } };
}
export type Template = { id: string; title: string; says: string; has: string; make: () => Portable };
export const templates: Template[] = [
  {
    id: "synth", title: "Synth", says: "Melodies, basses and chords on the keys. Turn tone to open it up.", has: "Steps, a synth, a filter, an echo and a room",
    make: () => from("My Synth", { body: "bone", critter: "moth" }, 0, {
      line: ["steps", { length: 16, notes: [0, o, 4, o, 7, o, 4, o, 2, o, 4, o, 9, o, 7, o] }],
      voice: ["synth", { wave: "sawtooth", octave: 3, fm: 0, attack: 0.006, decay: 0.2, sustain: 0.5, release: 0.25, level: 0.4 }],
      tone: ["filter", { cutoff: 1400, bite: 6 }],
      echo: ["delay", { time: 3 / 16, repeats: 0.4, amount: 0.2 }],
      room: ["space", { size: 4, amount: 0.2 }],
    }, ["line > voice > tone > echo > room > mixer"]),
  },
  {
    id: "drums", title: "Drum machine", says: "Five drums on pads, with every step in front of you.", has: "Drums, a filter, some dirt and a room",
    make: () => from("My Drums", { body: "night", critter: "ghost" }, 4, {
      kit: ["drums", { level: 0.8, swing: 0.1, rows: [
        [1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.4],
        Array(16).fill(0),
        [0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0.3],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0],
      ] }],
      tone: ["filter", { cutoff: 9000, bite: 2 }],
      dirt: ["drive", { amount: 0.2 }],
      room: ["space", { size: 1.5, amount: 0.1 }],
    }, ["kit > tone > dirt > room > mixer"]),
  },
  {
    id: "effect", title: "Effect", says: "Makes no sound of its own. Other instruments go through it. A test sound plays into it here, and is never part of it.", has: "Drive, a filter and an echo",
    make: () => from("My Effect", { body: "sand", critter: "crab" }, 1, {
      dirt: ["drive", { amount: 0.35 }],
      tone: ["filter", { cutoff: 2400, bite: 4 }],
      echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.35 }],
    }, ["dirt > tone > echo > mixer"]),
  },
  {
    id: "groovebox", title: "Groovebox", says: "Drums, a bass and a lead in one box, a page for each and one to mix them.", has: "Drums, two synths with steps, two filters and a shared room",
    make: () => from("My Groovebox", { body: "coral", critter: "snail" }, 6, {
      kit: ["drums", { level: 0.8, rows: [
        [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        Array(16).fill(0),
        [0, 0, 0.8, 0, 0, 0, 0.8, 0, 0, 0, 0.8, 0, 0, 0, 0.8, 0.4],
        Array(16).fill(0),
      ] }, "Beat"],
      low: ["steps", { length: 16, notes: [0, o, 0, o, o, 0, o, 3, 0, o, 0, o, 4, o, 3, o] }, "Bass line"],
      bass: ["synth", { wave: "sawtooth", octave: 2, attack: 0.004, decay: 0.16, sustain: 0.35, release: 0.1, level: 0.5 }, "Bass"],
      dark: ["filter", { cutoff: 700, bite: 6 }, "Bass filter"],
      high: ["steps", { length: 16, notes: [7, o, o, 9, o, o, 7, o, 4, o, o, 2, o, o, o, o] }, "Lead line"],
      lead: ["synth", { wave: "square", octave: 4, attack: 0.005, decay: 0.15, sustain: 0.3, release: 0.2, level: 0.25 }, "Lead"],
      tone: ["filter", { cutoff: 2600, bite: 3 }, "Lead filter"],
      room: ["space", { size: 3, amount: 0.2 }, "Room"],
    }, ["low > bass > dark > mixer", "high > lead > tone > room > mixer", "kit > room"]),
  },
];
/** An instrument with nothing in it. */
export function empty(name = "New instrument"): Portable {
  const g: Group = { id: uid(), name, x: 0, y: 0, open: false, members: [], knobs: [], look: { body: "bone", critter: "jelly" } } as Group;
  return { id: newId(), name, level: 0.8, patch: { ...blank(), groups: [g] } };
}
/** One that came with Phase, or anybody's, to change without changing the first one. */
export function copied(it: Portable, name = `${it.name} copy`.slice(0, 40)): Portable {
  const next: Portable = JSON.parse(JSON.stringify(it));
  return { ...next, id: newId(), name, patch: { ...next.patch, groups: next.patch.groups!.map((g, i) => (i ? g : { ...g, name })) } };
}
