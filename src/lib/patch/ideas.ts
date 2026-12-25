import { build } from "./examples";
import { MIXER, clone, connected, inputs, modes, roots, size, type Patch } from "./graph";

type Nodes = Parameters<typeof build>[1];
/** A few modules that already sound like something, and end in the mixer. */
export type Part = { name: string; blurb: string; nodes: Nodes; cables: string[]; level?: number };
const o = 0;
const none = () => Array(16).fill(0);

export const parts: Part[] = [
  {
    name: "House beat",
    blurb: "Four on the floor, with a clap and an open hat",
    nodes: { beat: ["drums", { swing: 0.08, level: 0.7, rows: [
      [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, o],
      [o, o, o, o, 0.7, o, o, o, o, o, o, o, 0.7, o, o, o],
      none(),
      [0.4, o, 0.3, 0.2, 0.4, o, 0.3, o, 0.4, o, 0.3, 0.2, 0.4, o, 0.3, o],
      [o, o, 0.6, o, o, o, 0.6, o, o, o, 0.6, o, o, o, 0.6, o],
    ] }, "House beat"] },
    cables: ["beat > mixer"],
  },
  {
    name: "Broken beat",
    blurb: "Acoustic drums that lean back, with a turn every fourth bar",
    nodes: {
      beat: ["drums", { kit: "acoustic", swing: 0.22, level: 0.7, rows: [
        [1, o, o, o, o, o, 0.6, o, o, 0.5, 1, o, o, o, o, o],
        [o, o, o, o, 1, o, o, 0.25, o, o, o, o, 1, o, o, 0.3],
        none(),
        [0.8, o, 0.5, o, 0.8, o, 0.5, 0.3, 0.8, o, 0.5, o, 0.8, o, 0.5, o],
        none(),
      ] }, "Broken beat"],
      turn: ["twist", { every: 4, twist: "stutter" }],
    },
    cables: ["beat > turn > mixer"],
  },
  {
    name: "Deep bass",
    blurb: "Round and low, five hits over sixteen steps",
    nodes: {
      root: ["steps", { length: 4, bars: 4, notes: [0, 0, 5, 3, ...Array(12).fill(0)] }],
      push: ["euclid", { pulses: 5, steps: 16 }],
      bass: ["synth", { wave: "triangle", octave: 1, attack: 0.005, decay: 0.25, sustain: 0.4, release: 0.08, level: 0.7 }, "Deep bass"],
    },
    cables: ["root > bass > mixer", "push > bass.rhythm"],
  },
  {
    name: "Acid line",
    blurb: "A saw through a filter that opens and closes",
    nodes: {
      line: ["steps", { length: 16, notes: [0, 0, 7, null, 0, 3, null, 0, 0, null, 7, 0, null, 4, 2, 0] }],
      saw: ["synth", { wave: "sawtooth", octave: 2, attack: 0.005, decay: 0.14, sustain: 0.2, release: 0.05, level: 0.45 }, "Acid line"],
      tone: ["filter", { cutoff: 600, bite: 12, snap: 2 }],
      breath: ["lfo", { shape: "tri", bars: 8, low: 0.15, high: 0.55 }],
      dirt: ["drive", { amount: 0.6, trim: 0.45 }],
    },
    cables: ["line > saw > tone > dirt > mixer", "breath > tone.cutoff"],
  },
  {
    name: "Warm pad",
    blurb: "Slow chords in a large room",
    nodes: {
      chords: ["chords", { chords: [0, 5, 3, 4, o, o, o, o], count: 4, voices: 4, bars: 2 }],
      pad: ["synth", { wave: "supersaw", octave: 3, attack: 0.7, decay: 0.5, sustain: 0.7, release: 1.6, level: 0.2 }, "Warm pad"],
      tone: ["filter", { cutoff: 1100, bite: 1 }],
      room: ["space", { size: 8, amount: 0.55 }],
    },
    cables: ["chords > pad > tone > room > mixer"],
  },
  {
    name: "Stabs",
    blurb: "Short chords off the beat, with an echo",
    nodes: {
      chords: ["chords", { chords: [0, 0, 5, 3, o, o, o, o], count: 4, voices: 3, bars: 2 }],
      off: ["euclid", { pulses: 5, steps: 16, turn: 3 }],
      keys: ["synth", { wave: "square", octave: 3, attack: 0.005, decay: 0.1, sustain: 0, release: 0.1, level: 0.28 }, "Stabs"],
      echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
    },
    cables: ["chords > keys > echo > mixer", "off > keys.rhythm"],
  },
  {
    name: "Bells",
    blurb: "A melody that wanders and leaves gaps",
    nodes: {
      path: ["wander", { notes: 8, reach: 9, loop: 4, seed: 41 }],
      gaps: ["chance", { keep: 0.5, seed: 3 }],
      bells: ["synth", { wave: "sine", octave: 5, fm: 1.2, attack: 0.003, decay: 0.3, sustain: 0, release: 0.4, level: 0.26 }, "Bells"],
      echo: ["delay", { time: 3 / 8, repeats: 0.55, amount: 0.4 }],
    },
    cables: ["path > gaps > bells > echo > mixer"],
  },
  {
    name: "Runner",
    blurb: "An arpeggio that runs up and down the chords",
    nodes: {
      chords: ["chords", { chords: [0, 5, 3, 4, o, o, o, o], count: 4, voices: 3, bars: 1 }],
      arp: ["arp", { direction: "Bounce", octaves: 2, length: 8, rate: 1, gate: 0.6 }],
      loose: ["humanize", { time: 0.003, force: 0.25 }],
      glass: ["synth", { wave: "triangle", octave: 4, fm: 0.8, release: 0.3, level: 0.32 }, "Runner"],
      wide: ["chorus", {}],
    },
    cables: ["chords > arp > loose > glass > wide > mixer"],
  },
];

/** Put a part under everything else, already playing through the mixer. */
export function withPart(p: Patch, part: Part): { patch: Patch; ids: string[] } {
  const made = build([p.key.root, p.key.mode], part.nodes, part.cables);
  const own = made.nodes.filter((n) => n.id !== MIXER);
  const left = Math.min(...own.map((n) => n.x)),
    top = Math.min(...own.map((n) => n.y));
  const others = p.nodes.filter((n) => n.id !== MIXER);
  const x = others.length ? Math.min(...others.map((n) => n.x)) : 0,
    y = others.length ? Math.max(...p.nodes.map((n) => n.y + size(p, n).h)) + 48 : 0;
  // The copy keeps its order, so the last module is found by its place.
  const ends = inputs(made, MIXER).map((c) => own.findIndex((n) => n.id === c.from));
  const copy = clone(own, made.cables, x - left, y - top);
  let next: Patch = { ...p, nodes: [...p.nodes, ...copy.nodes], cables: [...p.cables, ...copy.cables] };
  for (const i of ends) next = connected(next, { from: copy.nodes[i].id, to: MIXER, port: "in" }) ?? next;
  return { patch: next, ids: copy.nodes.map((n) => n.id) };
}

/** The same number always gives the same song. */
function dice(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    of: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
    odds: (p: number) => next() < p,
    whole: (from: number, to: number) => from + Math.floor(next() * (to - from + 1)),
    between: (from: number, to: number) => +(from + next() * (to - from)).toFixed(2),
  };
}
const first = ["Slow", "Night", "Paper", "Copper", "Salt", "Neon", "Quiet", "Velvet", "Static", "Winter", "Hollow", "Silver"];
const last = ["Tram", "Harbour", "Signal", "Garden", "Motor", "Window", "Orbit", "Stairs", "Weather", "Mirror", "Arcade", "Tide"];
const progressions = [[0, 5, 3, 4], [0, 3, 5, 4], [0, 2, 5, 3], [0, 5, 2, 6], [5, 3, 0, 4], [0, 0, 3, 5]];

/** A whole small song, made from choices that go together rather than from any values at all. */
export function surprise(seed = Math.floor(Math.random() * 2 ** 31)): { name: string; bpm: number; patch: Patch } {
  const d = dice(seed);
  const mood = d.of(["slow", "house", "broken", "driving"] as const);
  const bpm = { slow: d.whole(64, 84), house: d.whole(118, 126), broken: d.whole(86, 102), driving: d.whole(128, 138) }[mood];
  const chords = d.of(progressions),
    bars = mood === "slow" ? 2 : d.of([1, 2]);
  const progression = { chords: [...chords, 0, 0, 0, 0], count: 4, voices: d.of([3, 4]), bars };
  const slow = mood === "slow";
  const nodes: Nodes = {
    harmony: ["chords", progression],
    pad: ["synth", { wave: d.of(["supersaw", "triangle", "sawtooth"]), octave: 3, attack: slow ? 1 : 0.2, decay: 0.5, sustain: 0.6, release: slow ? 2 : 0.7, level: 0.2 }, "Chords"],
    tone: ["filter", { cutoff: d.whole(700, 1800), bite: d.whole(1, 4) }],
    tide: ["lfo", { shape: d.of(["sine", "tri", "perlin"]), bars: d.of([4, 8, 16]), low: 0.3, high: d.between(0.5, 0.7) }, "Tide"],
    room: ["space", { size: d.whole(3, 9), amount: d.between(0.3, 0.6) }],
    // The bass walks with the chords, in a rhythm of its own.
    roots: ["steps", { length: 4, bars: 4 * bars, notes: [...chords, ...Array(12).fill(0)] }],
    push: ["euclid", slow ? { pulses: d.whole(2, 3), steps: 8, turn: 0 } : { pulses: d.of([5, 6, 7, 9]), steps: 16, turn: 0 }],
    bass: ["synth", { wave: d.of(["triangle", "sawtooth", "sine"]), octave: 1, attack: 0.005, decay: 0.25, sustain: 0.4, release: 0.1, level: 0.6 }, "Bass"],
    round: ["filter", { cutoff: d.whole(350, 800), bite: d.whole(2, 8), snap: 1 }],
  };
  const cables = ["harmony > pad > tone > room > mixer", "tide > tone.cutoff", "roots > bass > round > mixer", "push > bass.rhythm"];
  // The tune either follows the chords or finds its own way.
  const runs = d.odds(0.5),
    reach = d.of([1, 2]);
  // Two octaves of arpeggio start lower, so that the top stays pleasant.
  const bell = { octave: runs ? 5 - reach : d.of([4, 5]), attack: 0.003, decay: 0.25, sustain: 0.1, release: 0.3, level: 0.26 };
  if (runs) {
    nodes.path = ["arp", { direction: d.of(["Up", "Bounce", "Down"]), octaves: reach, length: d.of(slow ? [4, 6, 8] : [8, 10, 12, 16]), rate: 1, gate: d.between(0.4, 0.8) }];
    cables.push("harmony > path");
  } else nodes.path = ["wander", { walk: d.of(["drift", "leap"]), notes: d.of(slow ? [4, 6, 8] : [8, 12, 16]), reach: d.whole(6, 11), loop: d.of([2, 4]), seed: d.whole(0, 999) }];
  nodes.gaps = ["chance", { keep: d.between(0.45, 0.8), seed: d.whole(0, 99) }];
  nodes.tune = d.odds(0.35)
    ? ["sampler", { sound: d.of(["marimba", "vibraphone", "hand chimes", "fm piano"]), octave: 4, ring: 3, level: 0.6 }, "Tune"]
    : ["synth", { wave: d.of(["sine", "triangle"]), fm: d.between(0, 1.6), ...bell }, "Tune"];
  nodes.echo = ["delay", { time: d.of([3 / 16, 3 / 8, 1 / 4]), repeats: d.between(0.35, 0.6), amount: d.between(0.2, 0.45) }];
  cables.push("path > gaps > tune > echo > mixer");
  const channels: Record<string, { level?: number; rests?: number[] }> = {
    room: { level: 0.75 },
    round: { level: 0.75, rests: [0] },
    echo: { level: 0.7, rests: d.odds(0.5) ? [0] : [3] },
  };
  if (slow) {
    nodes.pulse = ["euclid", { pulses: d.of([3, 5]), steps: 8, turn: d.whole(0, 3) }];
    nodes.tick = ["drum", { voice: d.of(["rim", "shaker", "tom"]), level: 0.3 }];
    cables.push("pulse > tick.rhythm", "tick > mixer");
    channels.tick = { level: 0.6, rests: [0, 1] };
  } else {
    const four = mood !== "broken";
    nodes.beat = ["drums", {
      kit: four ? "synth" : "acoustic",
      swing: four ? d.of([0, 0.08]) : d.of([0.14, 0.22]),
      level: 0.75,
      rows: [
        four ? [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, o] : d.of([[1, o, o, o, o, o, 0.6, o, o, o, 1, o, o, o, o, o], [1, o, o, 0.5, o, o, o, o, o, o, 1, o, o, 0.6, o, o]]),
        [o, o, o, o, 0.8, o, o, d.odds(0.4) ? 0.25 : o, o, o, o, o, 0.8, o, o, d.odds(0.5) ? 0.3 : o],
        none(),
        none().map((_, i) => (i % 2 === 0 || d.odds(0.3) ? (i % 4 ? 0.3 : 0.5) : 0)),
        four ? none().map((_, i) => (i % 4 === 2 ? 0.6 : 0)) : none(),
      ],
    }];
    cables.push("beat > mixer");
    channels.beat = { level: 0.8, rests: [0] };
  }
  return {
    name: d.of(first) + " " + d.of(last),
    bpm,
    patch: build(
      [d.of(roots), d.of(["minor", "minor", "dorian", "major", "mixolydian"].filter((m) => m in modes))],
      nodes,
      cables,
      [
        { name: "Opening", length: 4 },
        { name: "First", length: 8 },
        { name: "Full", length: 16 },
        { name: "Away", length: 4 },
      ],
      channels,
    ),
  };
}
