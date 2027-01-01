import { build } from "./examples";
import { drumRows, modules } from "./modules";
import { starting, MIXER, accepts, apart, channel, find, pictured, clone, connected, inputs, uid, modes, roots, size, tidy, type Cable, type Node, type Patch, type Values } from "./graph";
import { cell, liquid } from "./lab/starts";
import { GROWS } from "./forms";

type Nodes = Parameters<typeof build>[1];
/** A few modules that already sound like something, and end in the mixer. */
export type Part = { name: string; blurb: string; nodes: Nodes; cables: string[] };
const o = 0;
const none = () => Array(16).fill(0);
/** The drums of a kit made with ordinary synths, first the voice and then what shapes it. */
const noise = (decay: number, level: number) => ({ wave: "noise", attack: 0.001, decay, sustain: 0, release: 0.03, level });
const voices: Record<string, [type: string, values: Values, name?: string][]> = {
  kick: [
    ["synth", { wave: "sine", octave: 1, fm: 0.4, attack: 0.001, decay: 0.34, sustain: 0, release: 0.05, level: 0.9 }, "Synth kick"],
    ["bend", { from: 12, time: 0.07 }],
  ],
  snare: [["synth", noise(0.15, 0.6), "Synth snare"], ["filter", { shape: "band", cutoff: 1900, bite: 1 }]],
  clap: [["synth", noise(0.1, 0.7), "Synth clap"], ["filter", { shape: "band", cutoff: 1200, bite: 5 }]],
  hat: [["synth", noise(0.04, 0.35), "Synth hat"], ["filter", { shape: "high", cutoff: 8000, bite: 1 }]],
  open: [["synth", noise(0.24, 0.28), "Synth open"], ["filter", { shape: "high", cutoff: 6500, bite: 1 }]],
};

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
    name: "Synth kit",
    blurb: "Drums played by five synths, each with knobs of its own",
    nodes: {
      kit: ["drums", { level: 1, rows: [
        [1, o, o, o, o, o, 0.8, o, o, o, 1, o, o, o, o, o],
        [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.4],
        [o, o, o, o, o, o, o, o, o, o, o, o, 0.8, o, o, o],
        [0.9, o, 0.5, 0.3, 0.9, o, 0.5, o, 0.9, o, 0.5, 0.3, 0.9, o, 0.5, o],
        [o, o, o, o, o, o, o, o, o, o, o, o, o, o, 0.8, o],
      ] }],
      ...Object.fromEntries(drumRows.flatMap((row): [string, Nodes[string]][] => [
        [row, ["trigger", { row }]],
        ...voices[row].map(([type, values, name], i): [string, Nodes[string]] => [row + i, [type, values, name]]),
      ])),
      room: ["space", { size: 1.5, amount: 0.12 }, "Synth kit"],
    },
    cables: drumRows.flatMap((row) => [`kit > ${row}`, `${row} > ${row}0.rhythm`, [...voices[row].map((_, i) => row + i), "room"].join(" > ")]).concat("room > mixer"),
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

/** Pictures that already move. They end in Picture, and look for something in
 *  the patch to follow: `beat` strikes them, and `tune` is painted note by note. */
/** One drum into one socket of a picture, as a cable is written in the examples. */
type Struck = [drum: string, node: string, port: string, more?: Partial<Cable>];
export type Sight = Part & { drums?: Struck[]; beat?: string[]; tune?: string[]; /** Needs a stronger machine, so it is only shown when asked for. */ heavy?: boolean };
export const sights: Sight[] = [
  {
    name: "Organic Cell",
    blurb: "A living cell made in Shader Lab. The snare lights it up and the tune colours it",
    nodes: { cell: ["vShader", { lab: cell(), pulse: 0 }], glow: ["vLight", { form: "glow", amount: 0.7, reach: 0.45, edge: 0.12 }] },
    cables: ["cell > glow > screen.image"],
    drums: [["snare", "cell", "pulse", { how: "strike", depth: 0.8, fall: 0.4 }]],
  },
  {
    name: "Molten word",
    blurb: "Letters seen through liquid glass, made in Shader Lab. The snare melts them",
    nodes: {
      words: ["vLetters", { text: "MELT", size: 1.3, rows: 1, speed: 0, tone: 0.1, pulse: 0 }],
      glass: ["vShader", { lab: liquid(), melting: 0.12 }],
      glow: ["vLight", { form: "glow", amount: 0.6, reach: 0.4, edge: 0.15 }],
    },
    cables: ["words > glass > glow > screen.image"],
    drums: [["snare", "glass", "melting", { how: "strike", depth: 0.5, fall: 0.6 }], ["kick", "glass", "split", { how: "strike", depth: 0.35, fall: 0.25 }]],
  },
  {
    name: "Drum faces",
    blurb: "The kick, the snare and the hat each strike a shape of their own",
    nodes: {
      ticks: ["vLines", { form: "rings", count: 9, width: 0.12, speed: 0.3, tone: 0.66 }, "Hat rings"],
      deep: ["vShape", { form: "circle", size: 0.5, line: 0.35, soft: 0.05, speed: 0, tone: 0, pulse: 2 }, "Kick circle"],
      crack: ["vShape", { form: "star", sides: 9, size: 0.3, line: 0, soft: 0.05, speed: 0.4, tone: 0.33, pulse: 1.4 }, "Snare star"],
      first: ["vBlend", { way: "add", amount: 0.8 }],
      second: ["vBlend", { way: "over", amount: 1 }],
    },
    cables: ["ticks > first > second > screen.image", "deep > first.b", "crack > second.b"],
    drums: [
      ["kick", "deep", "hit"],
      ["snare", "crack", "hit"],
      ["snare", "crack", "tone", { how: "jump", depth: 1, fall: 0.05 }],
      ["hat", "ticks", "hit"],
    ],
  },
  {
    name: "Valley",
    blurb: "A flight into the sunset, over hills that the sound raises",
    nodes: {
      hills: ["vLand", { form: "mountains", height: 0.85, sound: 0.7, lines: 0.3, mist: 0.45, speed: 0.5, tone: 0.55 }, "Hills"],
      sky: ["vBack", { form: "sunset", tone: 0.02, to: 0.6, light: 0.6, place: 0.22, speed: 0.4 }, "Sky"],
    },
    cables: ["hills > screen.image", "sky > screen.back"],
    beat: ["hills"],
  },
  {
    name: "Neon sign",
    blurb: "Words drawn in light, that break when the snare hits",
    nodes: {
      words: ["vLetters", { text: "PHASE", size: 1.15, rows: 1, speed: 0, tone: 0 }],
      neon: ["vEdges", { width: 1.8, edge: 0.6, keep: 0.04, spread: 0.15, tone: 0.02 }],
      glow: ["vLight", { form: "glow", amount: 0.9, reach: 0.4, edge: 0.1 }],
      broken: ["vGlitch", { form: "slices", amount: 0.55, rest: 0.04, split: 0.35 }],
      wall: ["vBack", { form: "studio", tone: 0.62, to: 0.3, light: 0.35 }, "Wall"],
    },
    cables: ["words > neon > glow > broken > screen.image", "wall > screen.back"],
    drums: [
      ["kick", "glow", "hit"],
      ["snare", "broken", "hit"],
    ],
  },
  {
    name: "Fireflies",
    blurb: "Lights in the dark, in front of a slow wash of colour",
    nodes: {
      flies: ["vDust", { form: "fireflies", amount: 0.65, size: 1.3, wind: 0.2, speed: 0.7, tone: 0.1 }],
      dusk: ["vBack", { form: "wash", tone: 0.55, to: 0.8, light: 0.3, speed: 0.6 }, "Dusk"],
    },
    cables: ["flies > screen.image", "dusk > screen.back"],
    beat: ["flies"],
  },
  {
    name: "Tunnel",
    blurb: "A shape that falls into its own memory",
    nodes: {
      shape: ["vShape", { form: "polygon", sides: 5, size: 0.16, line: 0.8, soft: 0, rest: 0.02, speed: 0.8, tone: 0 }],
      memory: ["vFeedback", { keep: 0.87, zoom: 0.4, turn: 0.22, hue: 0.4, smear: 0 }],
      drift: ["lfo", { shape: "sine", bars: 8, low: 0.35, high: 0.68 }, "Turning"],
    },
    cables: ["shape > memory > screen.image", "drift > memory.turn"],
    beat: ["shape", "memory"],
  },
  {
    name: "Stained glass",
    blurb: "Cells of light in a flower of mirrors",
    nodes: {
      cells: ["vNoise", { kind: "cells", scale: 1.5, contrast: 0.35, speed: 0.6, tone: 0.1 }],
      mirrors: ["vKaleido", { slices: 8, zoom: 1.1, look: 0.2, speed: 0.25 }],
      paint: ["vColour", { palette: "candy", reach: 2, contrast: 1.1, speed: 0.15 }],
      look: ["lfo", { shape: "sine", bars: 16, low: 0.35, high: 0.75 }, "Looking"],
    },
    cables: ["cells > mirrors > paint > screen.image", "look > mirrors.look"],
    beat: ["mirrors", "paint"],
  },
  {
    name: "Mercury",
    blurb: "Drops of metal that melt into each other",
    nodes: {
      light: ["vNoise", { kind: "smoke", scale: 1.1, contrast: 0.4, speed: 0.7, tone: 0.15 }],
      drops: ["vSolid", { form: "sphere", count: 5, size: 1.05, melt: 0.8, twist: 0.1, shine: 1, speed: 0.6, tone: 0.1 }],
      melt: ["lfo", { shape: "sine", bars: 4, low: 0.35, high: 0.95 }, "Melting"],
    },
    cables: ["light > drops > screen.image", "melt > drops.melt"],
    beat: ["drops"],
  },
  {
    name: "Loud letters",
    blurb: "Rows of words that slide and bend",
    nodes: {
      words: ["vLetters", { text: "PHASE", size: 0.75, rows: 5, speed: 0.4, wave: 0, tone: 0 }],
      bend: ["vWarp", { form: "liquid", amount: 0.22, scale: 0.8, speed: 0.6 }],
    },
    cables: ["words > bend > screen.image"],
    beat: ["words", "bend"],
  },
  {
    name: "Night garden",
    blurb: "Every note opens like a flower, and drifts away",
    nodes: {
      notes: ["vNotes", { form: "petals", size: 0.7, stay: 1.8, spread: 0.7, tone: 0 }, "Flowers"],
      memory: ["vFeedback", { keep: 0.8, zoom: 0.14, turn: 0.06, rise: 0.12, hue: 0.12, smear: 0.12 }],
    },
    cables: ["notes > memory > screen.image"],
    beat: ["memory"],
    tune: ["notes"],
  },
  {
    name: "Mountains",
    blurb: "The sound itself as a landscape of lines",
    nodes: { hills: ["vBands", { form: "ridges", count: 48, height: 1.1, width: 0.35, tone: 0.05 }, "Mountains"] },
    cables: ["hills > screen.image"],
    beat: ["hills"],
  },
  {
    name: "Print",
    blurb: "A body in space, printed in dots",
    nodes: {
      knot: ["vSolid", { form: "knot", size: 1.5, melt: 0, twist: 0.15, shine: 0.55, speed: 0.6, tone: 0.3 }],
      dots: ["vPixels", { form: "dots", count: 70 }],
    },
    cables: ["knot > dots > screen.image"],
    beat: ["knot"],
  },
  {
    name: "Interference",
    blurb: "Circles that cut each other to pieces",
    nodes: {
      lines: ["vLines", { form: "moiré", count: 34, width: 0.42, speed: 0.6, tone: 0 }],
      star: ["vShape", { form: "star", sides: 5, size: 0.8, line: 0, soft: 0, speed: -0.3, tone: 0.65 }],
      cut: ["vBlend", { way: "difference", amount: 1 }],
    },
    cables: ["lines > cut > screen.image", "star > cut.b"],
    beat: ["star", "lines"],
  },
  {
    name: "Galaxy window",
    blurb: "A painted scene in a flower of mirrors, moved by the bass",
    nodes: {
      space: ["vScene", { scene: "Galaxy", light: 1.3 }],
      mirrors: ["vKaleido", { slices: 6, zoom: 1, look: 0.3, speed: 0.2 }],
      ear: ["listen", { to: "bass", reach: 0.8, calm: 0.4 }],
    },
    cables: ["space > mirrors > screen.image", "ear > mirrors.zoom"],
    beat: ["mirrors"],
    heavy: true,
  },
  {
    name: "A tree from the tune",
    blurb: "It grows a branch for every note, and flowers when it is heard",
    nodes: {
      tree: ["gPlant", { form: "tree", bloom: 0.75, tone: 0.02, ink: "#8a5a44 #ff8fb1 #ffd166 #7bd389" }, "Tree"],
      room: ["gStudio", { look: "clay", light: "from the side", floor: "shadow", high: 9, near: 1.15 }],
    },
    cables: ["tree > room > screen.image"],
    tune: ["tree"],
    beat: ["room"],
  },
  {
    name: "City of notes",
    blurb: "Every note builds a house, and the lamps are lit while it sounds",
    nodes: {
      city: ["gTowers", { form: "spiral", count: 110, tone: 0.1, ink: "#ff8a5c #ffd27a #5cc8ff #7a6cff" }, "City"],
      room: ["gStudio", { look: "metal", light: "in colour", floor: "mirror", high: 24, near: 1.25 }],
    },
    cables: ["city > room > screen.image"],
    tune: ["city"],
    beat: ["room"],
  },
  {
    name: "Ice flower",
    blurb: "Six arms that grow alike, as on a cold window",
    nodes: {
      flake: ["gCrystal", { form: "snow", small: 0.6, tone: 0.15, reach: 0.5, ink: "#dff6ff #8fd3ff #b8a4ff" }, "Flake"],
      wave: ["gBend", { form: "crumple", amount: 0.12, fine: 0.8, speed: 0.4 }],
      room: ["gStudio", { look: "glass", light: "from behind", floor: "none", high: 12, near: 1.2, speed: 0.25 }],
    },
    cables: ["flake > wave > room > screen.image"],
    tune: ["flake"],
    beat: ["wave"],
  },
  {
    name: "Melody in space",
    blurb: "The tune as a ribbon that ties itself into a knot",
    nodes: {
      ribbon: ["gRibbon", { form: "knot", thick: 1.6, beads: 1, count: 110, tone: 0.1, ink: "#ff7a9c #ffc56b #6fd6ff #9d85ff" }, "Melody"],
      room: ["gStudio", { look: "pearl", light: "in colour", floor: "none", high: 10, near: 1.2, speed: 0.5 }],
    },
    cables: ["ribbon > room > screen.image"],
    tune: ["ribbon"],
    beat: ["room"],
  },
  {
    name: "Ball of pillars",
    blurb: "Every note goes round it as a wave, and the beat crumples it",
    nodes: {
      ball: ["gField", { form: "ball", piece: "pillars", count: 24, lift: 1.1, tone: 0.02, reach: 0.6, ink: "#2f6bff #35e0d0 #ffe08a #ff6b8b" }, "Ball"],
      crumple: ["gBend", { form: "crumple", amount: 0.1, fine: 1, speed: 0.5 }],
      room: ["gStudio", { look: "metal", light: "in colour", floor: "mirror", high: 12, near: 1.15, speed: 0.4 }],
    },
    cables: ["ball > crumple > room > screen.image"],
    tune: ["ball"],
    beat: ["crumple"],
  },
  {
    name: "Quick cuts",
    blurb: "Three pictures that change with the bars",
    nodes: {
      rings: ["vLines", { form: "rings", count: 14, width: 0.35, speed: 0.6, tone: 0 }],
      star: ["vShape", { form: "star", sides: 7, size: 0.7, line: 0.4, soft: 0.1, speed: 0.5, tone: 0.35 }],
      cells: ["vNoise", { kind: "cells", scale: 1.6, contrast: 0.6, speed: 0.7, tone: 0.65 }],
      cut: ["vCut", { bars: 1 }],
    },
    cables: ["rings > cut > screen.image", "star > cut.b", "cells > cut.c"],
    beat: ["rings", "star", "cells"],
    heavy: true,
  },
];
/** Add a picture and let it follow what the patch already plays. */
export function withSight(p: Patch, sight: Sight): { patch: Patch; ids: string[] } {
  const made = build([p.key.root, p.key.mode], { ...sight.nodes, screen: ["screen"] }, sight.cables);
  const old = pictured(p),
    mine = pictured(made)!;
  const own = made.nodes.filter((n) => n.id !== MIXER && !(old && n.id === mine.id));
  const left = Math.min(...own.map((n) => n.x)),
    top = Math.min(...own.map((n) => n.y));
  const others = p.nodes.filter((n) => n.id !== MIXER);
  const x = others.length ? Math.min(...others.map((n) => n.x)) : 0,
    y = others.length ? Math.max(...p.nodes.map((n) => n.y + size(p, n).h)) + 60 : 0;
  const copy = clone(own, made.cables, x - left, y - top);
  let next: Patch = { ...p, nodes: [...p.nodes, ...copy.nodes], cables: [...p.cables, ...copy.cables] };
  const join = (from: string | undefined, to: string, port: string) => {
    if (from) next = connected(next, { from, to, port }) ?? next;
  };
  if (old) for (const port of ["image", "back"]) for (const c of inputs(made, mine.id, port)) join(copy.nodes[own.findIndex((n) => n.id === c.from)].id, old.id, port);
  const names = Object.keys(sight.nodes),
    placed = (name: string) => copy.nodes[own.findIndex((n) => n.id === made.nodes[1 + names.indexOf(name)].id)];
  for (const [name, port] of [...(sight.beat ?? []).map((n) => [n, "hit"]), ...(sight.tune ?? []).map((n) => [n, "notes"])] as [string, string][]) {
    const from = port === "hit" ? beatOf(p) : tuneOf(p);
    // What grows does it from the tune, or from the beat where there is no tune.
    if (port === "notes" && GROWS.includes(placed(name).type)) join(from ?? beatOf(p), placed(name).id, "hit");
    else if (accepts(placed(name), port).length) join(from, placed(name).id, port);
  }
  const kit = p.nodes.find((n) => n.type === "drums" && !n.off);
  for (const [drum, name, port, more] of sight.drums ?? []) {
    // Without that drum another one steps in, and without a kit whatever keeps the beat.
    const row = kit && [drum, ...(drum === "kick" ? [] : drum === "snare" ? ["clap", "open", "hat"] : ["open", "clap"])].find((r) => kit.values.rows[drumRows.indexOf(r)].some(Boolean));
    if (kit && row) next = connected(next, { from: kit.id, to: placed(name).id, port, rows: [row], ...more }) ?? next;
    else if (port === "hit") join(beatOf(p), placed(name).id, port);
  }
  return { patch: next, ids: copy.nodes.map((n) => n.id) };
}
/** The kick if there is one, or else the drums, or else any rhythm. */
function beatOf(p: Patch) {
  const of = (type: string, fits = (_: Patch["nodes"][number]) => true) => p.nodes.find((n) => n.type === type && !n.off && fits(n))?.id;
  return of("drum", (n) => n.values.voice === "kick") ?? of("drums", (n) => n.values.rows[0].some(Boolean)) ?? of("drum") ?? of("euclid");
}
/** The instrument that plays the most, if several do. */
function tuneOf(p: Patch) {
  const voices = p.nodes.filter((n) => ["synth", "sampler"].includes(n.type) && !n.off);
  const busy = (id: string): number => Math.max(0, ...inputs(p, id, "in").map((c) => (["arp", "wander"].includes(find(p, c.from)!.type) ? 3 : find(p, c.from)!.type === "steps" ? 1 + (find(p, c.from)!.values.length > 4 ? 1 : 0) : busy(c.from))));
  return voices.sort((a, b) => busy(b.id) - busy(a.id))[0]?.id;
}

/** Give drums of a kit a channel each, with their own sound or played by synths. */
export function takeOut(p: Patch, id: string, rows: string[], how: "sound" | "synth"): { patch: Patch; ids: string[] } {
  // They keep the level and the rests that the kit has in the mixer.
  const end = (at: string, seen: string[] = []): string | undefined =>
    p.cables.some((c) => c.from === at && c.to === MIXER)
      ? at
      : p.cables.filter((c) => c.from === at && c.port !== "key" && !seen.includes(c.to)).map((c) => end(c.to, [...seen, at])).find(Boolean);
  const desk = channel(p, end(id) ?? id),
    kit = find(p, id)!;
  let next = p,
    y = Math.max(...p.nodes.map((n) => n.y + size(p, n).h)) + 60;
  const ids: string[] = [],
    there = apart(p, id).map((i) => drumRows[i]);
  for (const row of rows.filter((name) => !there.includes(name))) {
    const chain: [string, Values, string?][] = how === "sound" ? [["pick", { row }]] : [["trigger", { row }], ...voices[row]];
    let x = kit.x,
      from = id,
      tall = 0;
    for (const [type, values, name] of chain) {
      const n: Node = { id: uid(), type, x, y, values: starting(type, values), ...(name ? { name } : {}) };
      next = { ...next, nodes: [...next.nodes, n] };
      next = connected(next, { from, to: n.id, port: from !== id && type === "synth" ? "rhythm" : "in" }) ?? next;
      const s = size(next, n);
      x += s.w + 52;
      tall = Math.max(tall, s.h);
      from = n.id;
      ids.push(n.id);
    }
    next = connected(next, { from, to: MIXER, port: "in" }) ?? next;
    next = { ...next, channels: { ...next.channels, [from]: { ...desk, rests: [...desk.rests] } } };
    y += tall + 44;
  }
  return { patch: next, ids };
}

/** Take the bass or the top out of the chords, and let another synth play it. */
export function divide(p: Patch, id: string, take: "lowest" | "highest"): { patch: Patch; ids: string[] } {
  const chords = find(p, id)!,
    y = Math.max(...p.nodes.map((n) => n.y + size(p, n).h)) + 60;
  const own = take === "lowest"
    ? { wave: "triangle", octave: 3, attack: 0.005, decay: 0.3, sustain: 0.5, release: 0.15, level: 0.5 }
    : { wave: "sine", octave: 4, fm: 1, attack: 0.005, decay: 0.4, sustain: 0.2, release: 0.5, level: 0.3 };
  let next = p,
    x = chords.x;
  const put = (type: string, values: Values, name?: string, at = y) => {
    const n: Node = { id: uid(), type, x, y: at, values: starting(type, values), ...(name ? { name } : {}) };
    next = { ...next, nodes: [...next.nodes, n] };
    return n;
  };
  const join = (from: string, to: string, port = "in") => (next = connected(next, { from, to, port }) ?? next);
  const one = put("voice", { take });
  x += size(next, one).w + 52;
  const synth = put("synth", own, take === "lowest" ? "Bass" : "Top");
  join(id, one.id);
  join(one.id, synth.id);
  join(synth.id, MIXER);
  // Everything that played whole chords now plays them without that note.
  const heard = p.cables.filter((c) => c.from === id && accepts(find(p, c.to)!, c.port).includes("notes") && !["image", "none"].includes(modules[find(p, c.to)!.type].out) && find(p, c.to)!.type !== "voice");
  const ids = [one.id, synth.id];
  if (heard.length) {
    x = chords.x;
    const rest = put("voice", { take: "all but " + take }, undefined, y + size(next, synth).h + 44);
    join(id, rest.id);
    for (const c of heard) {
      const cut = { ...next, cables: next.cables.filter((k) => k !== c) };
      next = connected(cut, { ...c, from: rest.id }) ?? next;
    }
    ids.push(rest.id);
  }
  return { patch: tidy(next), ids };
}

/** One drum strikes the picture. It stays in the kit, since nothing is played with it. */
export function striking(p: Patch, id: string, row: string): { patch: Patch; ids: string[] } {
  const kit = find(p, id)!,
    y = Math.max(...p.nodes.map((n) => n.y + size(p, n).h)) + 60;
  let next = p,
    shown = pictured(p);
  const put = (type: string, x: number, values: Values = {}) => {
    const n: Node = { id: uid(), type, x, y, values: starting(type, values) };
    next = { ...next, nodes: [...next.nodes, n] };
    return n;
  };
  shown ??= put("screen", kit.x + 300);
  // What the whole kit struck before is now struck by this drum alone.
  const spots: [string, string][] = [[shown.id, "flash"]];
  const visit = (at: string) => {
    for (const c of inputs(p, at))
      if (modules[find(p, c.from)!.type].out === "image" && !spots.some(([k]) => k === c.from)) {
        const feeds = inputs(p, c.from).some((k) => modules[find(p, k.from)!.type].out === "image");
        if (accepts(find(p, c.from)!, "hit").length && (!feeds || inputs(p, c.from, "hit").some((k) => k.from === id))) spots.push([c.from, "hit"]);
        visit(c.from);
      }
  };
  visit(shown.id);
  next = { ...next, cables: next.cables.filter((c) => !(c.from === id && spots.some(([k, port]) => k === c.to && port === c.port))) };
  for (const [to, port] of spots) next = connected(next, { from: id, to, port, rows: [row] }) ?? next;
  return { patch: next, ids: pictured(p) ? [shown.id] : [id, shown.id] };
}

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
  const song = build(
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
    );
  const name = d.of(first) + " " + d.of(last);
  // The song gets a picture that follows it, often with a turn of its own.
  const sight = d.of(sights.filter((s) => !s.heavy)),
    turn = d.between(0, 1),
    word = name.split(" ")[d.whole(0, 1)].toUpperCase();
  const dressed = Object.fromEntries(
    Object.entries(sight.nodes).map(([key, [type, values, ...rest]]) => [
      key,
      [type, { ...values, ...(values && "tone" in values ? { tone: +((values.tone + turn) % 1).toFixed(2) } : {}), ...(type === "vLetters" ? { text: word } : {}) }, ...rest],
    ]),
  ) as Nodes;
  return { name, bpm, patch: tidy(withSight(song, { ...sight, nodes: dressed }).patch) };
}
