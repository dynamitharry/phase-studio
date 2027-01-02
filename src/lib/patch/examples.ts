import { out, read } from "../motionlab/machine";
import { emptyKit, hit, padOf, tidyHits } from "../sampler/kit";
import { orbit, railway } from "../motionlab/studies";
import { garden as gravityWorld, stars, tilts, fingertips, drawn } from "../shared/worlds";
import { MIXER, blank, channel, connected, copy, grouped, size, starting, find, tidy, uid, type Cable, type Node, type Patch, type Section, type Values } from "./graph";
import { kinds } from "./expansion";
import { arpValues } from "./arp";
import { copper, presets, slack } from "./sound/presets";
import type { Project, snapshot } from "../projects";
import { nightGarden } from "../player/garden";
import { afterglow, garden as gardenPatch, nightCrossing, transit } from "../song/examples";
import { answering } from "./logic/rules";
import { cell, coral, liquid, metal } from "./lab/starts";
import { blankCase, part } from "../portable/case";
import { settings } from "../portable/settings";
import { dest } from "../panel/panel";
import { garden, tide, lanterns, chrome, trampoline, urchin, division, eclipse, exposure, gravity, mycelium, second, softly, title, collapse, magnetic, passage, resonant } from "./world/starts";

/** Build a patch by hand: modules first, then the cables between them. */
export function build(
  key: [string, string],
  nodes: Record<string, [type: string, values?: Values, name?: string, more?: Pick<Node, "turns" | "looks" | "phrases">]>,
  cables: string[],
  sections: Section[] = [{ name: "A", length: 4 }],
  channels: Record<string, { level?: number; rests?: number[] }> = {},
): Patch {
  let p = blank();
  p.key = { root: key[0], mode: key[1] };
  p.sections = sections;
  const ids: Record<string, string> = { mixer: MIXER };
  for (const [name, [type, values, label, extra]] of Object.entries(nodes)) {
    ids[name] = uid();
    p.nodes.push({
      id: ids[name],
      type,
      x: 0,
      y: 0,
      values: type==="arp" ? copy(arpValues(values??{})) : starting(type, values),
      ...(label ? { name: label } : {}),
      ...extra,
    });
  }
  // "kit:snare > star.tone*jump" is one drum of a kit, and what it does to a value.
  // "a > b > mixer" follows the main sockets. "lfo > filter.cutoff" names one.
  for (const chain of cables) {
    const stops = chain.split(" > ");
    for (let i = 1; i < stops.length; i++) {
      const [to, way = "in"] = stops[i].split("."),
        [port, how, depth, fall] = way.split("*"),
        [from, row] = stops[i - 1].split(".")[0].split(":");
      const cable: Cable = { from: ids[from], to: ids[to], port, ...(row ? { rows: [row] } : {}), ...(how ? { how: how as Cable["how"], depth: +(depth ?? 0.5), fall: +(fall ?? 0.3) } : {}) };
      const next = connected(p, cable);
      if (!next || !find(p, cable.from)) throw Error("Example cable does not fit: " + chain);
      p = next;
    }
  }
  for (const [name, c] of Object.entries(channels))
    p.channels[ids[name]] = { level: c.level ?? 0.8, rests: c.rests ?? [] };
  return tidy(p);
}
const o = 0;
export type Example = { name: string; blurb: string; bpm: number; make: () => Patch; /** A panel, a room and scenes that come with it. */ finish?: (p: Project, keep: typeof snapshot) => void };
const off = (n: number) => Array(n).fill(0);
const none_ = () => off(16);
/** Two bars by hand: nothing lies quite on its step, and the hats say what the kick does not. */
function drumKit() {
  const k = emptyKit(),
    sounds: [string, string, object?][] = [["bd", "Kick", { tone: -0.25 }], ["sd", "Snare", { level: 0.7, tune: -2 }], ["hh", "Hat", { group: "A", level: 0.4 }], ["oh", "Open hat", { group: "A", level: 0.35, fade: 0.25 }], ["cp", "Clap", { level: 0.4, pan: 0.6 }], ["vcsl_conga", "Conga", { level: 0.5, pan: 0.35 }], ["vcsl_woodblock", "Block", { level: 0.3, pan: 0.7 }], ["shaker", "Shaker", { level: 0.35, pan: 0.4 }]];
  sounds.forEach(([sound, name, more], i) => (k.pads[i] = padOf(sound, { name, ...more })));
  const row = (pad: number, late: number, hits: [number, number][]) => hits.forEach(([at, force]) => k.hits.push(hit(at + late, pad, force)));
  row(0, 0, [[0, 1], [7, 0.7], [10, 0.9], [16, 1], [19, 0.6], [26, 0.9], [31, 0.5]]);
  row(1, 0.17, [[4, 1], [12, 1], [15, 0.25], [20, 1], [25, 0.25], [28, 1]]);
  row(2, 0.08, [0, 2, 4, 6, 8, 10, 12, 16, 18, 20, 22, 24, 26, 28, 29].map((t, i) => [t, i % 2 ? 0.55 : 0.9]));
  row(3, 0.08, [[14, 0.8], [30, 0.8]]), row(4, 0.25, [[28, 0.7]]), row(5, 0.08, [[3, 0.6], [6, 0.9], [11, 0.5], [22, 0.9], [23, 0.5], [27, 0.7]]), row(6, 0, [[9, 0.7], [21, 0.5]]);
  return { ...k, bars: 2, swing: 0.18, hits: tidyHits(k.hits, 2) };
}
/** How likely each step of a drum machine is, for the ones that do not always play. */
const maybe = (row: number, steps: Record<number, number>) => Array.from({ length: 80 }, (_, i) => (Math.floor(i / 16) === row ? (steps[i % 16] ?? 1) : 1));
/** A channel that is there to be tried, and silent until then. */
const muted = (p: Patch, name: string): Patch => {
  const id = p.nodes.find((n) => n.name === name)!.id;
  return { ...p, channels: { ...p.channels, [id]: { ...channel(p, id), mute: true } } };
};
export const examples: Example[] = [
  {
    name: "Gravity Garden",
    blurb: "A world for several people with telephones: one tilts what everything falls towards, others draw, plant, push and launch, and every ring that is crossed sings. Open Play together, and then Shared World",
    bpm: 92,
    make: () => gravityWorld(build),
  },
  {
    name: "Constellations",
    blurb: "Put out stars with a telephone and hear a hand pass them. Two who hold still together open a chord",
    bpm: 84,
    make: () => stars(build),
  },
  {
    name: "Two Tilts",
    blurb: "Everybody who leans their telephone has a say in which way the balls of a World fall. Without anybody they fall straight down",
    bpm: 96,
    make: () => tilts(build),
  },
  {
    name: "Fingertips",
    blurb: "How far apart two fingers are is how bright it sounds. When both hold still, a chord opens, and both telephones light up",
    bpm: 104,
    make: () => fingertips(build),
  },
  {
    name: "Drawn Gates",
    blurb: "Silence, until somebody draws a line with a telephone. How fast it is crossed is how strong, and how high up is how high",
    bpm: 100,
    make: () => drawn(build),
  },
  {
    name: "Night Garden",
    blurb: "An instrument to walk in: three lights to play, a field to cross, and a glide from dusk to dawn. Opens on its Panel",
    bpm: 72,
    finish: nightGarden,
    make: () =>
      build(
        ["E", "lydian"],
        {
          drops: ["steps", { length: 16, bars: 4, notes: [7, null, null, 4, null, null, 9, null, null, 6, null, null, 4, null, null, null], force: [0.7, 1, 1, 0.5, 1, 1, 0.8, 1, 1, 0.55, 1, 1, 0.6, 1, 1, 1] }, "Drops"],
          bell: ["tone", { voice: presets.find((v) => v.name === "Thin Ice")!.make(), octave: 4, m_1: 0.3, m_2: 0.4, level: 0.34 }, "Bell"],
          echo: ["delay", { time: 3 / 8, repeats: 0.45, amount: 0.22 }, "Bell echo"],
          deep: ["steps", { length: 8, bars: 4, notes: [0, null, null, null, 4, null, 2, null, ...Array(8).fill(null)], holds: [1, 1, 1, 0, 1, 0, 1, 0, ...off(8)] }, "Roots"],
          bass: ["synth", { wave: "triangle", octave: 2, fm: 0.35, attack: 0.02, decay: 0.9, sustain: 0.55, release: 0.7, level: 0.55 }, "Bass"],
          glints: ["arp", { direction: "Random", octaves: 2, length: 16, rate: 2, gate: 0.4, force: [0.5, 0, 0.3, 0, 0, 0.6, 0, 0.35, 0, 0.45, 0, 0, 0.7, 0, 0.3, 0, ...Array(16).fill(1)] }, "Glints"],
          chords: ["chords", { chords: [0, 4, 1, 5, ...off(4)], count: 4, voices: 3, bars: 4 }],
          dust: ["synth", { wave: "sine", octave: 5, fm: 1.4, attack: 0.004, decay: 0.22, sustain: 0.1, release: 0.5, level: 0.26 }, "Dust"],
          haze: ["delay", { time: 1 / 4, repeats: 0.6, amount: 0.4 }, "Dust haze"],
          garden: ["vWorld", { world: garden() }, "Garden"],
          picture: ["screen"],
        },
        [
          "drops > bell > echo > mixer",
          "deep > bass > mixer",
          "chords > glints > dust > haze > mixer",
          "bell > garden.bellglow*strike*0.5*0.6",
          "bass > garden.bassglow*strike*0.45*0.7",
          "bass > garden.hit_pond",
          "garden > picture.image",
        ],
        [{ name: "A", length: 16 }],
      ),
  },
  {
    name: "Night Crossing",
    blurb: "A song of three patches: a garden, a train, the garden again and the glow after it. Open Arrange to see how it is laid out",
    bpm: 84,
    make: () => nightCrossing(),
  },
  {
    name: "Slow Moons",
    blurb: "Moons round a planet play when they pass a hand that turns, and the outermost of them melts the glass. Open the lab and drag one",
    bpm: 72,
    make: () => {
      const m = orbit();
      m.name = "Slow Moons";
      // How high the outer moon stands, for the picture to follow.
      m.outs.push({ ...out("Tide", "level", { value: read("y", "m4", [-4.6, 4.6], [0, 1]), smooth: 0.05 }), id: "tide" });
      return build(
        ["D", "minor"],
        {
          moons: ["motionlab", { machine: m }, "Slow Moons"],
          bells: ["synth", { wave: "sine", fm: 2, attack: 0.004, decay: 0.5, sustain: 0.1, release: 0.8, level: 0.4 }, "Bells"],
          low: ["tone", { voice: copper(), octave: 2, m_1: 0.1, m_2: 0.4, level: 0.5 }, "Low bell"],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 4, bars: 4 }],
          pad: ["tone", { voice: slack(), octave: 3, m_1: 0.2, m_2: 0.6, level: 0.26 }],
          hall: ["space", { size: 8, amount: 0.5 }],
          word: ["vLetters", { text: "MOONS", size: 1.2, rows: 1, speed: 0, tone: 0.55, pulse: 0 }, "Word"],
          glass: ["vShader", { lab: liquid(), melting: 0.1 }, "Glass"],
          screen: ["screen"],
        },
        ["moons:bells > bells > hall > mixer", "moons:low > low > mixer", "chords > pad > mixer", "word > glass", "moons:tide > glass.melting", "glass > screen.image"],
      );
    },
  },
  {
    name: "Night Shift",
    blurb: "Trains on a line with two switches. The snare throws the points, and where the trains go is the tune",
    bpm: 108,
    make: () =>
      build(
        ["E", "minor"],
        {
          kit: ["drums", { rows: [[1, o, o, o, o, o, 0.8, o, 1, o, o, o, o, o, o, o], [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o], off(16), [0.5, o, 0.35, o, 0.5, o, 0.35, o, 0.5, o, 0.35, o, 0.5, o, 0.35, 0.3], off(16)] }],
          yard: ["motionlab", { machine: { ...railway(), name: "Night Shift" } }, "Night Shift"],
          rails: ["tone", { voice: copper(), octave: 3, m_1: 0.25, m_2: 0.4, level: 0.5 }, "Rails"],
          points: ["drum", { voice: "rim" }, "Points"],
          station: ["synth", { wave: "sawtooth", octave: 2, attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.2, level: 0.35 }, "Station"],
          echo: ["delay", { time: 3 / 16, repeats: 0.35, amount: 0.25 }],
        },
        ["kit > mixer", "kit:snare > yard.drum", "yard:rails > rails > echo > mixer", "yard:points > points.rhythm", "points > mixer", "yard:low > station > mixer"],
      ),
  },
  {
    name: "Answering Machine",
    blurb: "A bass that listens to the kick, answers in its gaps, and fills when it has been quiet",
    bpm: 104,
    make: () =>
      muted(
        build(
          ["D", "dorian"],
          {
            drums: ["drums", {
              swing: 0.08,
              rows: [
                [1, o, o, 0.8, o, o, 0.9, o, 1, o, o, 0.7, o, o, 0.8, o],
                [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.4],
                off(16),
                [0.6, o, 0.4, o, 0.6, o, 0.4, o, 0.6, o, 0.4, o, 0.6, o, 0.4, 0.3],
                off(16),
              ],
              // The kick is busy in some bars and sparse in others.
              chance: maybe(0, { 3: 0.35, 6: 0.55, 11: 0.35, 14: 0.4 }),
            }],
            chords: ["chords", { chords: [0, 3, 5, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
            pad: ["tone", { voice: slack(), octave: 3, m_1: 0.2, m_2: 0.7, level: 0.32 }],
            phrase: ["steps", { length: 16, bars: 1, notes: [0, null, 2, 4, null, 7, null, 4, 2, null, 4, null, 7, 6, null, 4], force: [1, 1, 0.7, 0.8, 1, 1, 1, 0.7, 0.8, 1, 0.9, 1, 1, 0.7, 1, 0.8] }, "Phrase"],
            mind: ["rules", { rules: answering(), seed: 7 }, "Answering Machine"],
            bass: ["tone", { voice: copper(), octave: 2, m_1: 0.18, m_2: 0.6, level: 0.62 }],
            lift: ["while", { state: "fill", name: "Fill", low: 0.18, high: 0.95 }],
            plain: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.1, level: 0.5 }, "Plain bass"],
          },
          ["drums > mixer", "chords > pad > mixer", "phrase > mind > bass > mixer", "drums > mind.heard", "chords > mind.chords", "mind > lift > bass.m_1", "mind > plain > mixer"],
        ),
        "Plain bass",
      ),
  },
  {
    name: "Copper Wire",
    blurb: "An instrument from Sound Lab. The harder a note lands, the more it bites",
    bpm: 112,
    make: () =>
      build(
        ["A", "minor"],
        {
          chords: ["chords", { chords: [0, 5, 2, 6, ...off(4)], count: 4, voices: 4, bars: 1 }],
          arp: ["arp", { direction: "Bounce", octaves: 2, length: 12, rate: 1, gate: 0.6, force: [1, 0.5, 0.65, 0.9, 0.45, 0.6, 1, 0.5, 0.7, 0.85, 0.4, 0.6, 1, 0.5, 0.65, 0.9, ...Array(16).fill(1)] }],
          pluck: ["tone", { voice: copper(), octave: 3, m_1: 0.2, m_2: 0.5, level: 0.5 }],
          hard: ["velocity", { low: 0, high: 0.75 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.4, amount: 0.28 }],
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, 0.7, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o],
              off(16),
              [0.5, o, 0.35, o, 0.5, o, 0.35, o, 0.5, o, 0.35, o, 0.5, o, 0.35, 0.3],
              off(16),
            ],
          }],
        },
        ["chords > arp > pluck > echo > mixer", "arp > hard > pluck.m_1", "drums > mixer"],
      ),
  },
  {
    name: "Slack Water",
    blurb: "A slow pad that opens and closes, and a reed drawn by hand above it",
    bpm: 66,
    make: () =>
      build(
        ["F", "lydian"],
        {
          chords: ["chords", { chords: [0, 4, 5, 1, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["tone", { voice: slack(), octave: 3, m_1: 0.25, m_2: 0.8, level: 0.5 }],
          tide: ["lfo", { shape: "sine", bars: 16, low: 0.1, high: 0.7 }, "Tide"],
          hall: ["space", { size: 9, amount: 0.45 }],
          line: ["steps", { length: 8, bars: 4, notes: [4, null, 6, 7, null, 9, 8, 4, ...Array(8).fill(null)], holds: [0, 1, 0, 0, 1, 0, 0, 0, ...off(8)] }, "Line"],
          reed: ["tone", { voice: presets.find((v) => v.name === "Paper Reed")!.make(), octave: 4, m_1: 0.3, m_2: 0.45, level: 0.3 }],
          echo: ["delay", { time: 3 / 8, repeats: 0.5, amount: 0.35 }],
        },
        ["chords > pad > hall > mixer", "tide > pad.m_1", "line > reed > echo > mixer"],
      ),
  },
  {
    name: "Drum Faces",
    blurb: "Every drum has a picture of its own, in colours chosen by hand",
    bpm: 112,
    make: () =>
      build(
        ["D", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.8, o, 1, o, o, 0.5, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.4],
              Array(16).fill(0),
              [0.7, 0.3, 0.6, 0.3, 0.7, 0.3, 0.6, 0.3, 0.7, 0.3, 0.6, 0.3, 0.7, 0.3, 0.6, 0.3],
              [o, o, o, o, o, o, o, o, o, o, 0.8, o, o, o, o, o],
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, 0, null, 7, null, null, 3, null, 0, null, null, 4, null, 2] }],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.2, sustain: 0.3, release: 0.1, level: 0.6 }, "Bass"],
          warm: ["filter", { cutoff: 600, bite: 7, snap: 1.4 }],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 3, bars: 2 }],
          keys: ["sampler", { sound: "fm piano", octave: 4, ring: 0.8, level: 0.5 }, "Keys"],
          room: ["space", { size: 4, amount: 0.35 }],
          deep: ["vShape", { form: "circle", size: 0.5, line: 0.35, soft: 0.05, speed: 0, tone: 0, pulse: 2, ink: "#ff3d2e" }, "Kick circle"],
          crack: ["vShape", { form: "star", sides: 9, size: 0.3, line: 0, soft: 0.05, speed: 0.4, tone: 0, pulse: 1.4, ink: "#ffe14d #38f2c2 #ff7ad9 #6a5cff" }, "Snare star"],
          ticks: ["vLines", { form: "rings", count: 9, width: 0.12, speed: 0.3, tone: 0, ink: "#2447ff #1aa7ff" }, "Hat rings"],
          first: ["vBlend", { way: "add", amount: 0.8 }],
          second: ["vBlend", { way: "over", amount: 1 }],
          picture: ["screen", { ink: "#ff3d2e #ffe14d #2447ff", paper: "#140a24" }],
        },
        [
          "drums > mixer",
          "line > bass > warm > mixer",
          "chords > keys > room > mixer",
          "ticks > first > second > picture.image",
          "deep > first.b",
          "crack > second.b",
          "drums:kick > deep.hit",
          "drums:snare > crack.hit",
          "drums:snare > crack.tone*jump*1*0.05",
          "drums:hat > ticks.hit",
          "drums:hat > ticks.width*strike*0.4*0.2",
          "bass > deep.line*pitch*0.5*0.3",
        ],
      ),
  },
  {
    name: "Sixteen Pads",
    blurb: "A Sampler with drums from the library, hit a little late and a little differently each time. Open it and put your own sounds on the empty pads",
    bpm: 92,
    make: () =>
      build(
        ["A", "dorian"],
        {
          pads: ["pads", { level: 0.85, kit: drumKit() }, "Pads"],
          dust: ["drive", { amount: 0.18, bits: 16, trim: 0.9 }],
          room: ["space", { size: 1.4, amount: 0.12 }],
          chords: ["chords", { chords: [0, 3, 0, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          keys: ["synth", { wave: "sine", octave: 3, fm: 1.1, attack: 0.008, decay: 0.9, sustain: 0.25, release: 0.7, level: 0.24 }, "Keys"],
          sway: ["tremolo", { times: 6, depth: 0.35 }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, 0, null, null, 4, null, 3, null, null, 3, null, 2, null, null] }],
          bass: ["synth", { wave: "triangle", octave: 2, attack: 0.008, decay: 0.3, sustain: 0.6, release: 0.12, level: 0.55 }, "Bass"],
        },
        ["pads > dust > room > mixer", "chords > keys > sway > mixer", "line > bass > mixer"],
        [{ name: "Pads", length: 4 }, { name: "All", length: 12 }],
        { room: { level: 0.85 }, sway: { level: 0.7, rests: [0] }, bass: { level: 0.8, rests: [0] } },
      ),
  },
  {
    name: "Orchard",
    blurb: "Every note of the tune is a branch. The bells set crystals on the ends, and after sixteen bars a new tree grows",
    bpm: 84,
    make: () =>
      build(
        ["D", "lydian"],
        {
          chords: ["chords", { chords: [0, 4, 1, 5, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "supersaw", octave: 3, attack: 0.6, decay: 0.6, sustain: 0.7, release: 1.6, level: 0.16 }, "Pad"],
          soft: ["filter", { cutoff: 1100, bite: 1 }],
          room: ["space", { size: 7, amount: 0.45 }],
          run: ["arp", { direction: "Bounce", octaves: 2, length: 7, rate: 1, gate: 0.6 }],
          harp: ["synth", { wave: "triangle", octave: 3, fm: 0.4, attack: 0.003, decay: 0.4, sustain: 0.1, release: 0.6, level: 0.34 }, "Harp"],
          echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.35 }],
          wander: ["wander", { walk: "drift", notes: 4, reach: 7, loop: 4, seed: 41 }],
          bells: ["synth", { wave: "sine", octave: 5, fm: 2.2, attack: 0.002, decay: 0.7, sustain: 0, release: 0.9, level: 0.16 }, "Bells"],
          root: ["steps", { length: 4, bars: 8, notes: [0, 4, 1, 5, ...Array(12).fill(0)] }],
          bass: ["synth", { wave: "sine", octave: 2, attack: 0.02, decay: 0.5, sustain: 0.7, release: 0.5, level: 0.5 }, "Bass"],
          drums: ["drums", { kit: "acoustic", swing: 0.12, level: 0.45, rows: [
            [1, o, o, o, o, o, o, o, 0.8, o, o, o, o, o, 0.4, o],
            [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, 0.2],
            none_(),
            [0.4, o, 0.3, o, 0.4, o, 0.3, 0.2, 0.4, o, 0.3, o, 0.4, o, 0.3, o],
            none_(),
          ] }],
          tree: ["gPlant", { form: "tree", spread: 0.85, curl: 0.3, bloom: 0.7, thick: 1.1, again: "16 bars", tone: 0.02, ink: "#8a5a44 #ff8fb1 #ffd166 #7bd389" }, "Tree"],
          ice: ["gCrystal", { form: "star", size: 1, thick: 1.4, small: 0.4, again: "16 bars", tone: 0.1, ink: "#9be7ff #c8a8ff #ffffff" }, "Ice"],
          fruit: ["gOnTop", { share: 0.14, size: 0.42, stand: 0.2 }, "Fruit"],
          studio: ["gStudio", { look: "clay", light: "from the side", floor: "mirror", high: 10, near: 1.15, speed: 0.35, mist: 0.2 }],
          dusk: ["vBack", { form: "spot", tone: 0.6, to: 0.8, light: 0.35, ink: "#1d2b53 #5b2a6e #0b1020" }, "Dusk"],
          picture: ["screen"],
        },
        [
          "chords > pad > soft > room > mixer",
          "chords > run > harp > echo > mixer",
          "wander > bells > room",
          "root > bass > mixer",
          "drums > mixer",
          "harp > tree.hit",
          "bells > ice.hit",
          "tree > fruit > studio > picture.image",
          "ice > fruit.b",
          "drums:snare > fruit.hit",
          "dusk > picture.back",
        ],
        [{ name: "A", length: 16 }],
      ),
  },
  {
    name: "Cathedral of Glass",
    blurb: "A tower for every note, eight cities in a ring, and the kick wrings all of it",
    bpm: 122,
    make: () =>
      build(
        ["F", "minor"],
        {
          drums: ["drums", { level: 0.75, rows: [
            [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, o],
            [o, o, o, o, 0.7, o, o, o, o, o, o, o, 0.7, o, o, o],
            none_(),
            [0.3, 0.2, 0.5, 0.2, 0.3, 0.2, 0.5, 0.2, 0.3, 0.2, 0.5, 0.2, 0.3, 0.2, 0.5, 0.3],
            [o, o, 0.5, o, o, o, 0.5, o, o, o, 0.5, o, o, o, 0.5, o],
          ] }],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 3, bars: 2 }],
          run: ["arp", { direction: "Up", octaves: 3, length: 11, rate: 1, gate: 0.4 }],
          lead: ["synth", { wave: "sawtooth", octave: 3, attack: 0.003, decay: 0.2, sustain: 0.15, release: 0.2, level: 0.26 }, "Lead"],
          open: ["filter", { cutoff: 1700, bite: 6, snap: 1.2 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.3 }],
          off: ["euclid", { pulses: 4, steps: 16, turn: 2 }],
          root: ["steps", { length: 4, bars: 8, notes: [0, 5, 3, 4, ...Array(12).fill(0)] }],
          bass: ["synth", { wave: "square", octave: 1, attack: 0.004, decay: 0.2, sustain: 0.4, release: 0.1, level: 0.42 }, "Bass"],
          round: ["filter", { cutoff: 420, bite: 6, snap: 1 }],
          city: ["gTowers", { form: "rows", piece: "blocks", count: 49, height: 1.3, width: 1, gap: 0.55, tone: 0.1, reach: 0.6, again: "16 bars", ink: "#ff3d6e #ffb347 #48d6ff #7a5cff" }, "City"],
          ring: ["gCopies", { way: "ring", count: 8, apart: 1.9, turn: 0.015, hue: 0.06 }],
          wring: ["gBend", { form: "wring", amount: 0.1, fine: 0.8, speed: 0 }],
          studio: ["gStudio", { look: "glass", light: "in colour", floor: "mirror", high: 24, near: 1.35, speed: 0.5, mist: 0.35 }],
          glow: ["vLight", { form: "glow", amount: 0.5, reach: 0.4, edge: 0.35 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "chords > run > lead > open > echo > mixer",
          "root > bass > round > mixer",
          "off > bass.rhythm",
          "lead > city.hit",
          "city > ring > wring > studio > glow > picture.image",
          "drums:kick > wring.hit",
          "drums:snare > ring.hit",
        ],
        [{ name: "A", length: 16 }],
      ),
  },
  {
    name: "Becoming",
    blurb: "A knot of melody that turns into a vine and back again, piece by piece",
    bpm: 76,
    make: () =>
      build(
        ["A", "minor"],
        {
          wander: ["wander", { walk: "drift", notes: 8, reach: 9, loop: 4, seed: 12 }],
          keys: ["sampler", { sound: "fm piano", octave: 4, ring: 1.4, level: 0.5 }, "Keys"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          room: ["space", { size: 8, amount: 0.5 }],
          chords: ["chords", { chords: [0, 3, 5, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "triangle", octave: 3, attack: 0.8, decay: 0.5, sustain: 0.8, release: 1.8, level: 0.22 }, "Pad"],
          beat: ["euclid", { pulses: 5, steps: 16 }],
          tap: ["drum", { voice: "kick", level: 0.5 }, "Heart"],
          ribbon: ["gRibbon", { form: "knot", count: 120, thick: 1.5, beads: 1, tone: 0, reach: 0.5 }, "Melody"],
          vine: ["gPlant", { form: "vine", curl: 0.6, bloom: 0.8, spread: 0.9, tone: 0.35 }, "Vine"],
          slow: ["lfo", { shape: "sine", bars: 16, low: 0, high: 1 }, "Slowly"],
          become: ["gJoin", { way: "becomes", apart: 1.4 }],
          studio: ["gStudio", { look: "pearl", light: "in colour", floor: "none", high: 12, near: 1.2, speed: 0.4, mist: 0.2 }],
          picture: ["screen"],
        },
        [
          "wander > keys > echo > room > mixer",
          "chords > pad > room",
          "beat > tap.rhythm", "tap > mixer",
          "keys > ribbon.hit",
          "keys > vine.hit",
          "ribbon > become > studio > picture.image",
          "vine > become.b",
          "slow > become.blend",
          "tap > studio.hit",
        ],
        [{ name: "A", length: 16 }],
      ),
  },
  {
    name: "Night Drive Home",
    blurb: "A slow beat, a flight over hills of sound, and a sunset behind them",
    bpm: 92,
    make: () =>
      build(
        ["F", "minor"],
        {
          drums: ["drums", {
            swing: 0.1,
            rows: [
              [1, o, o, o, o, o, 0.7, o, o, o, 1, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o],
              Array(16).fill(0),
              [0.6, o, 0.4, o, 0.6, o, 0.4, 0.25, 0.6, o, 0.4, o, 0.6, o, 0.4, o],
              [o, o, o, o, o, o, o, o, o, o, o, o, o, o, 0.6, o],
            ],
          }],
          chords: ["chords", { chords: [0, 5, 2, 6, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "supersaw", octave: 3, attack: 0.5, decay: 0.6, sustain: 0.7, release: 1.4, level: 0.2 }, "Pad"],
          tone: ["filter", { cutoff: 1000, bite: 2 }],
          hall: ["space", { size: 8, amount: 0.5 }],
          root: ["steps", { length: 4, bars: 8, notes: [0, 5, 2, 6, ...Array(12).fill(0)] }],
          push: ["euclid", { pulses: 7, steps: 16 }],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.1, level: 0.55 }, "Bass"],
          round: ["filter", { cutoff: 520, bite: 5, snap: 1 }],
          run: ["arp", { direction: "Bounce", octaves: 2, length: 12, rate: 1, gate: 0.5 }],
          glass: ["synth", { wave: "triangle", octave: 4, fm: 0.9, attack: 0.003, decay: 0.25, sustain: 0.1, release: 0.4, level: 0.24 }, "Lights"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          tide: ["lfo", { shape: "sine", bars: 8, low: 0.35, high: 0.6 }, "Tide"],
          sky: ["vBack", { form: "sunset", tone: 0, to: 0.62, light: 0.6, place: 0.22, speed: 0.4, ink: "#ff5a36 #ff2e7e #3a1a8c" }, "Sky"],
          hills: ["vLand", { form: "mountains", height: 0.85, sound: 0.7, lines: 0.35, mist: 0.45, speed: 0.6, tone: 0.5, ink: "#ff4f8b #35d6ff #5b2bff" }, "Hills"],
          lamps: ["vDust", { form: "fireflies", amount: 0.35, size: 0.9, wind: -0.3, speed: 0.8, tone: 0, ink: "#ffd27a #ff8a5c" }, "Lamps"],
          layers: ["vLayers", { way: "over", depth: 0.15, speed: 0.5 }],
          torn: ["vGlitch", { form: "slices", amount: 0.3, rest: 0, split: 0.25, rate: 10 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "chords > pad > tone > hall > mixer",
          "root > bass > round > mixer",
          "push > bass.rhythm",
          "chords > run > glass > echo > mixer",
          "tide > tone.cutoff",
          "hills > layers > torn > picture.image",
          "lamps > layers.b",
          "sky > picture.back",
          "drums:kick > hills.hit",
          "drums:hat > lamps.hit",
          "drums:snare > torn.hit",
        ],
      ),
  },
  {
    name: "First Light",
    blurb: "Ambient. Slow chords, wandering chimes and one knob for the sky",
    bpm: 68,
    make: () =>
      build(
        ["D", "major"],
        {
          chords: ["chords", { chords: [0, 5, 3, 4, 0, 2, 3, 4], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "supersaw", octave: 3, attack: 1.4, decay: 0.6, sustain: 0.7, release: 2.4, level: 0.2 }, "Sky"],
          tone: ["filter", { cutoff: 900, bite: 1 }],
          hall: ["space", { size: 10, amount: 0.7 }],
          sky: ["macro", { value: 0.35 }, "Open"],
          path: ["wander", { notes: 8, reach: 10, loop: 4, seed: 41 }],
          chance: ["chance", { keep: 0.55, seed: 3 }],
          chimes: ["sampler", { sound: "hand chimes", octave: 4, ring: 6, level: 0.6 }],
          echo: ["delay", { time: 3 / 8, repeats: 0.6, amount: 0.5 }],
          air: ["stereo", {}],
          sway: ["lfo", { shape: "sine", bars: 4, low: 0.2, high: 0.8 }, "Sway"],
          root: ["steps", { length: 4, bars: 4, notes: [0, null, 4, null, ...Array(12).fill(0)] }],
          low: ["synth", { wave: "sine", octave: 2, attack: 0.3, decay: 0.5, sustain: 0.8, release: 1.5, level: 0.4 }, "Ground"],
        },
        [
          "chords > pad > tone > hall > mixer",
          "sky > tone.cutoff",
          "path > chance > chimes > echo > air > mixer",
          "sway > air.place",
          "root > low > mixer",
        ],
      ),
  },
  {
    name: "Living Cell",
    blurb: "A picture built from nothing in Shader Lab. A wave makes it grow, the bass bends it, the tune colours it and the snare lights it up",
    bpm: 104,
    make: () =>
      build(
        ["F", "minor"],
        {
          tide: ["lfo", { shape: "sine", bars: 8, low: 0.42, high: 0.68 }, "Wave"],
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.7, o, o, o, 1, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o],
              Array(16).fill(0),
              [0.6, o, 0.4, 0.2, 0.6, o, 0.4, o, 0.6, o, 0.4, 0.2, 0.6, o, 0.4, 0.3],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, 0, null, null, 3, null, null, null, 0, null, 5, null, 4, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.01, decay: 0.25, sustain: 0.4, release: 0.15, level: 0.6 }, "Bass"],
          warm: ["filter", { cutoff: 480, bite: 8, snap: 1.6 }],
          tune: ["wander", { notes: 8, reach: 9, loop: 4, seed: 12 }, "Tune"],
          gaps: ["chance", { keep: 0.62, seed: 5 }],
          bells: ["synth", { wave: "sine", octave: 4, fm: 1.4, attack: 0.004, decay: 0.4, sustain: 0.1, release: 0.6, level: 0.3 }, "Bells"],
          echo: ["delay", { time: 3 / 16, repeats: 0.55, amount: 0.4 }],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 3, bars: 2 }],
          pad: ["synth", { wave: "triangle", octave: 3, attack: 0.6, decay: 0.4, sustain: 0.7, release: 1.4, level: 0.26 }, "Pad"],
          room: ["space", { size: 6, amount: 0.45 }],
          cell: ["vShader", { lab: cell() }],
          glow: ["vLight", { form: "glow", amount: 0.7, reach: 0.45, edge: 0.12 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > warm > mixer",
          "tune > gaps > bells > echo > mixer",
          "chords > pad > room > mixer",
          "tide > cell.growth",
          "bass > cell.distortion*strike*0.5*0.35",
          "tune > cell.hue*pitch*0.7*0.2",
          "drums:snare > cell.pulse*strike*1*0.45",
          "cell > glow > picture.image",
        ],
        [{ name: "A", length: 8 }],
        { warm: { level: 0.75 }, room: { level: 0.7 } },
      ),
  },
  {
    name: "Molten Letters",
    blurb: "A word seen through liquid glass from Shader Lab. The snare melts it and the kick splits its colours",
    bpm: 92,
    make: () =>
      build(
        ["A", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, 0.8, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.3],
              Array(16).fill(0),
              [0.6, 0.2, 0.5, 0.2, 0.6, 0.2, 0.5, 0.2, 0.6, 0.2, 0.5, 0.2, 0.6, 0.2, 0.5, 0.2],
              Array(16).fill(0),
            ],
          }],
          roots: ["chords", { chords: [0, 3, 5, 4, ...off(4)], count: 4, voices: 4, bars: 1 }],
          keys: ["sampler", { sound: "fm piano", octave: 4, ring: 1.2, level: 0.5 }, "Keys"],
          wobble: ["chorus", {}],
          line: ["steps", { length: 16, notes: [0, null, null, null, null, null, null, 0, 4, null, null, 2, null, null, 0, null] }],
          bass: ["synth", { wave: "triangle", octave: 2, attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.2, level: 0.6 }, "Bass"],
          words: ["vLetters", { text: "MELT", size: 1.3, rows: 1, speed: 0, tone: 0.1, pulse: 0 }],
          glass: ["vShader", { lab: liquid(), melting: 0.1 }],
          glow: ["vLight", { form: "glow", amount: 0.6, reach: 0.4, edge: 0.15 }],
          slow: ["lfo", { shape: "sine", bars: 16, low: 0, high: 0.35 }, "Heat wave"],
          wall: ["vBack", { form: "spot", tone: 0.6, to: 0.75, light: 0.3 }, "Wall"],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "roots > keys > wobble > mixer",
          "line > bass > mixer",
          "words > glass > glow > picture.image",
          "wall > picture.back",
          "slow > glass.heat",
          "drums:snare > glass.melting*strike*0.55*0.6",
          "drums:kick > glass.split*strike*0.35*0.25",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Gravity Keys",
    blurb: "Balls fall between pegs in a World, and every landing plays. Move a peg, then press Record to keep the tune",
    bpm: 104,
    make: () =>
      build(
        ["A", "minor pentatonic"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, 0.9, o, o, o, o, o, 0.5, o],
              [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, o],
              Array(16).fill(0),
              [o, o, 0.35, o, o, o, 0.35, o, o, o, 0.35, o, o, o, 0.35, 0.2],
              Array(16).fill(0),
            ],
            level: 0.6,
          }],
          world: ["vWorld", { world: gravity() }],
          keys: ["landings", { source: "balls", gives: "height", grid: "1/16", low: -1.4, high: 1.3, steps: 9, wide: 0.9, least: 0.06, rest: 0.05 }, "Keys"],
          bell: ["sampler", { sound: "vibraphone", octave: 4, ring: 4, level: 0.62 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.35, amount: 0.22 }],
          hall: ["space", { size: 6, amount: 0.35 }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, null, null, null, 0, null, 3, null, null, null, 2, null, null, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 2, fm: 0.4, decay: 0.4, sustain: 0.3, release: 0.2, level: 0.55 }, "Bass"],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "drums:kick > world.hit_wave",
          "world > keys.world",
          "keys > bell > echo > hall > mixer",
          "world > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Living Mycelium",
    blurb: "The melody starts new branches, the snare shakes out spores, and every branch that is born plays a bell",
    bpm: 84,
    make: () =>
      build(
        ["D", "dorian"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.5, o, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, 0.7, o, o, o, o, o, o, o, 0.7, o, o, 0.25],
              Array(16).fill(0),
              [0.3, o, 0.2, o, 0.3, o, 0.2, o, 0.3, o, 0.2, o, 0.3, 0.15, 0.2, o],
              Array(16).fill(0),
            ],
            level: 0.5,
          }],
          tune: ["steps", { length: 16, bars: 2, notes: [0, null, null, 4, null, null, 6, null, null, 7, null, null, 4, null, null, null] }, "Tune"],
          keys: ["synth", { wave: "triangle", octave: 4, decay: 0.5, sustain: 0.1, release: 0.4, level: 0.4 }, "Keys"],
          drift: ["lfo", { shape: "sine", bars: 8, low: 0.1, high: 0.95 }, "Drift"],
          rise: ["lfo", { shape: "sine", bars: 4, low: 0.15, high: 0.85 }, "Rise"],
          world: ["vWorld", { world: mycelium() }],
          births: ["landings", { source: "threads", gives: "height", grid: "1/16", low: -1.1, high: 1.2, steps: 11, least: 0.2, rest: 0.22, wide: 0.9 }, "Births"],
          bell: ["sampler", { sound: "vibraphone", octave: 5, ring: 3, level: 0.4 }],
          hall: ["space", { size: 8, amount: 0.45 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "tune > keys > mixer",
          "tune > world.hit_threads",
          "drums:snare > world.hit_spores",
          "drift > world.lurex",
          "rise > world.lurey",
          "world > births.world",
          "births > bell > hall > mixer",
          "world > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Cell Division",
    blurb: "Every kick divides a cell, and every new cell plays. When the dish is full they melt together again",
    bpm: 118,
    make: () =>
      build(
        ["F", "major pentatonic"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, 0.5],
              [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, o],
              Array(16).fill(0),
              [o, o, 0.4, o, o, o, 0.4, o, o, o, 0.4, o, o, o, 0.4, o],
              Array(16).fill(0),
            ],
            level: 0.6,
          }],
          world: ["vWorld", { world: division() }],
          births: ["landings", { source: "cells", gives: "which one", grid: "1/16", steps: 7, least: 0.1, rest: 0.1, wide: 0.9 }, "Births"],
          pluck: ["synth", { wave: "sine", octave: 5, fm: 1.4, decay: 0.25, sustain: 0, release: 0.2, level: 0.45 }, "Pluck"],
          echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.3 }],
          line: ["steps", { length: 16, bars: 1, notes: [0, null, null, 0, null, null, 2, null, 0, null, null, 3, null, null, 2, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 2, decay: 0.2, sustain: 0.2, release: 0.1, level: 0.4 }, "Bass"],
          tone: ["filter", { cutoff: 700 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > tone > mixer",
          "drums:kick > world.hit_cells",
          "drums:snare > world.hit_wave",
          "drums:hat > world.hit_coat",
          "world > births.world",
          "births > pluck > echo > mixer",
          "world > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Tide",
    blurb: "A sea at sunset, in World. The kick drum makes rings, and every bead that falls in the water plays a note",
    bpm: 88,
    make: () =>
      build(
        ["D", "major pentatonic"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, 0.8, o, o, o, o, o, o, o],
              [o, o, o, o, 0.5, o, o, o, o, o, o, o, 0.5, o, o, o],
              Array(16).fill(0),
              [0.25, o, 0.4, o, 0.25, o, 0.4, o, 0.25, o, 0.4, o, 0.25, o, 0.4, 0.2],
              Array(16).fill(0),
            ],
            level: 0.5,
          }],
          sea: ["vWorld", { world: tide() }],
          land: ["landings", { source: "rain", gives: "across", grid: "1/16", low: -2.6, high: 2.6, steps: 9, wide: 0.9, least: 0.1, rest: 0.05 }, "Landings"],
          bell: ["sampler", { sound: "vibraphone", octave: 4, ring: 3, level: 0.5 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.3 }],
          hall: ["space", { size: 8, amount: 0.5 }],
          pad: ["chords", {}, "Pad"],
          air: ["synth", { wave: "sine", octave: 3, attack: 0.6, decay: 0.4, sustain: 0.7, release: 1.2, level: 0.26 }, "Air"],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "pad > air > hall > mixer",
          "drums:kick > sea.hit_sea",
          "sea > land.world",
          "land > bell > echo > hall",
          "sea > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Night Water",
    blurb: "Lanterns and a word on dark water that lights up where it is stirred. Northern lights above, and the bass moves the swell",
    bpm: 76,
    make: () =>
      build(
        ["A", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, 0.5, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, o],
              Array(16).fill(0),
              [0.2, o, 0.3, 0.2, 0.2, o, 0.3, o, 0.2, 0.2, 0.3, o, 0.2, o, 0.3, o],
              Array(16).fill(0),
            ],
            level: 0.55,
          }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, null, null, null, 0, null, null, null, 2, null, null, null, null, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 2, fm: 0.4, decay: 0.6, sustain: 0.4, release: 0.4, level: 0.5 }, "Bass"],
          pad: ["chords", {}, "Pad"],
          air: ["synth", { wave: "sawtooth", octave: 3, attack: 0.8, decay: 0.4, sustain: 0.6, release: 1.4, level: 0.16 }, "Air"],
          tone: ["filter", { cutoff: 900 }],
          hall: ["space", { size: 9, amount: 0.55 }],
          water: ["vWorld", { world: lanterns() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "pad > air > tone > hall > mixer",
          "drums:kick > water.hit_sea",
          "water > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Trampoline",
    blurb: "The kick drum throws balls from a drumhead, and every ball that lands on it plays a note. Things in World move each other now",
    bpm: 96,
    make: () =>
      build(
        ["F", "major pentatonic"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, 0.2],
              Array(16).fill(0),
              [0.3, o, 0.3, o, 0.3, o, 0.3, o, 0.3, o, 0.3, o, 0.3, o, 0.3, 0.2],
              Array(16).fill(0),
            ],
            level: 0.55,
          }],
          room: ["vWorld", { world: trampoline() }],
          land: ["landings", { source: "sheet", gives: "across", grid: "1/16", low: -1.7, high: 1.7, steps: 9, wide: 0.9, least: 0.1, rest: 0.05 }, "Landings"],
          bell: ["sampler", { sound: "vibraphone", octave: 4, ring: 3, level: 0.55 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.4, amount: 0.25 }],
          hall: ["space", { size: 6, amount: 0.4 }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, null, null, 0, null, null, 2, null, null, null, 4, null, 2, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 2, fm: 0.5, decay: 0.4, sustain: 0.3, release: 0.2, level: 0.5 }, "Bass"],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "drums:kick > room.hit_sheet",
          "drums:snare > room.hit_push",
          "room > land.world",
          "land > bell > echo > hall > mixer",
          "room > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Urchin",
    blurb: "One ball becomes 3 600 needles, through a chain of steps. The kick drum makes them long, and each one hears the hats in its own time",
    bpm: 112,
    make: () =>
      build(
        ["G", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, 0.5],
              [o, o, o, o, 0.8, o, o, o, o, o, o, o, 0.8, o, o, o],
              Array(16).fill(0),
              [0.3, o, 0.7, 0.2, 0.3, o, 0.7, o, 0.3, 0.2, 0.7, o, 0.3, o, 0.7, 0.4],
              Array(16).fill(0),
            ],
            level: 0.65,
          }],
          line: ["steps", { length: 16, notes: [0, null, 0, null, null, 0, null, null, 0, null, 3, null, null, 2, null, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, decay: 0.25, sustain: 0.3, release: 0.12, level: 0.5 }, "Bass"],
          tone: ["filter", { cutoff: 700 }],
          pad: ["chords", {}, "Pad"],
          air: ["synth", { wave: "sine", octave: 4, attack: 0.3, decay: 0.4, sustain: 0.6, release: 0.8, level: 0.24 }, "Air"],
          hall: ["space", { size: 6, amount: 0.5 }],
          urchin: ["vWorld", { world: urchin() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > tone > mixer",
          "pad > air > hall > mixer",
          "urchin > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Eclipse",
    blurb: "A short film in two scenes, led by Director: a dark moon, weight that lets go, a burst and a ring of light. It moves with the sections of the song",
    bpm: 92,
    make: () =>
      build(
        ["D", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, o, o, o, o, 0.9, o, o, o, o, o, o, o],
              Array(16).fill(0),
              [0.3, o, 0.2, o, 0.3, o, 0.2, 0.2, 0.3, o, 0.2, o, 0.3, o, 0.2, o],
              Array(16).fill(0),
            ],
            level: 0.55,
          }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, null, null, null, 0, null, null, null, 2, null, null, null, 4, null] }, "Bass line"],
          bass: ["synth", { wave: "sine", octave: 1, fm: 1.2, decay: 0.5, sustain: 0.5, release: 0.4, level: 0.6 }, "Bass"],
          pad: ["chords", {}, "Pad"],
          air: ["synth", { wave: "triangle", octave: 4, attack: 0.6, decay: 0.5, sustain: 0.6, release: 1.2, level: 0.24 }, "Air"],
          hall: ["space", { size: 9, amount: 0.6 }],
          film: ["vWorld", { world: eclipse() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "pad > air > hall > mixer",
          "film > picture.image",
        ],
        [{ name: "Night", length: 16 }, { name: "Day", length: 8 }],
      ),
  },
  {
    name: "Soft Body",
    blurb: "A body without one edge. The bass shapes it, the kick makes it swell and round pebbles fall around it",
    bpm: 84,
    make: () =>
      build(
        ["F#", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, 0.5, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, o],
              Array(16).fill(0),
              [0.3, o, 0.4, o, 0.3, o, 0.4, 0.2, 0.3, o, 0.4, o, 0.3, o, 0.4, 0.2],
              Array(16).fill(0),
            ],
            level: 0.5,
          }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, 0, null, null, 2, null, 4, null, null, 2, null, null, 0, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 1, attack: 0.03, decay: 0.5, sustain: 0.5, release: 0.4, level: 0.75 }, "Bass"],
          pad: ["chords", { chords: [0, 5, 2, 4, 0, 5, 3, 4], count: 4, voices: 4, bars: 2 }, "Pad"],
          air: ["synth", { wave: "sine", octave: 4, attack: 0.6, decay: 0.6, sustain: 0.7, release: 1.6, level: 0.24 }, "Air"],
          hall: ["space", { size: 8, amount: 0.55 }],
          ear: ["listen", { to: "volume", reach: 1, calm: 0.6 }, "Hear the bass"],
          body: ["vWorld", { world: softly() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "pad > air > hall > mixer",
          "bass > ear.sound",
          "ear > body.shape",
          "drums:kick > body.hit_swell",
          "body > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Second Skin",
    blurb: "The bass makes the skin of a being rise, and the snare lights up its rim. Open Material Lab to change what it is made of",
    bpm: 98,
    make: () =>
      build(
        ["E", "phrygian"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.7, o, o, o, 0.9, o, o, o, o, o],
              [o, o, o, o, 0.9, o, o, o, o, o, o, o, 0.9, o, o, 0.3],
              Array(16).fill(0),
              [0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.3],
              Array(16).fill(0),
            ],
            level: 0.6,
          }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, 0, null, null, 0, null, 1, null, null, 0, null, null, 3, 1, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, decay: 0.3, sustain: 0.35, release: 0.15, level: 0.6 }, "Bass"],
          sweep: ["lfo", { shape: "sine", bars: 4, low: 0.35, high: 0.6 }, "Sweep"],
          tone: ["filter", { cutoff: 600 }],
          pad: ["chords", {}, "Pad"],
          air: ["synth", { wave: "triangle", octave: 4, attack: 0.4, decay: 0.5, sustain: 0.6, release: 0.8, level: 0.22 }, "Air"],
          hall: ["space", { size: 7, amount: 0.5 }],
          ear: ["listen", { to: "volume", reach: 1, calm: 0.35 }, "Hear the bass"],
          being: ["vWorld", { world: second() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > tone > mixer",
          "sweep > tone.cutoff",
          "pad > air > hall > mixer",
          "tone > ear.sound",
          "ear > being.surface",
          "drums:snare > being.hit_flash",
          "drums:kick > being.hit_swell",
          "being > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Magnetic Dust",
    blurb: "A metal cloud around a mirror in World. The kick sends a wave through it, the snare throws sparks and the bass pulls it in",
    bpm: 104,
    make: () =>
      build(
        ["F", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.8, o, o, o, 1, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o],
              Array(16).fill(0),
              [0.5, 0.2, 0.4, 0.2, 0.5, 0.2, 0.4, 0.3, 0.5, 0.2, 0.4, 0.2, 0.5, 0.3, 0.4, 0.2],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, 0, null, null, null, 0, null, null, 5, null, null, null, 3, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.01, decay: 0.25, sustain: 0.4, release: 0.15, level: 0.55 }, "Bass"],
          dark: ["filter", { cutoff: 480, bite: 6, snap: 1.2 }, "Dark"],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "triangle", octave: 3, fm: 0.8, attack: 0.5, decay: 0.5, sustain: 0.7, release: 1.6, level: 0.26 }, "Pad"],
          room: ["space", { size: 8, amount: 0.5 }],
          skin: ["vShader", { lab: cell() }, "Skin"],
          dust: ["vWorld", { world: magnetic(true) }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > dark > mixer",
          "chords > pad > room > mixer",
          "drums:kick > dust.hit_wave",
          "drums:snare > dust.hit_sparks",
          "bass > dust.pull*strike*0.45*0.35",
          "skin > dust",
          "dust > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Resonant Skin",
    blurb: "A sheet of copper that the bass plays like a drumhead, and a bubble that wobbles with the clap, in World",
    bpm: 92,
    make: () =>
      build(
        ["A", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, 0.6, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 0.8, o, o, o, o, o, o, o, 0.8, o, o, 0.3],
              Array(16).fill(0),
              [o, o, 0.5, o, o, 0.2, 0.5, o, o, o, 0.5, o, o, 0.2, 0.5, 0.3],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, null, null, null, 4, null, null, 2, null, null, 3, null, null, null] }, "Bass line"],
          bass: ["synth", { wave: "sine", octave: 2, fm: 1.5, attack: 0.005, decay: 0.5, sustain: 0.2, release: 0.4, level: 0.6 }, "Drumhead"],
          tune: ["wander", { notes: 8, reach: 7, loop: 4, seed: 12 }, "Tune"],
          bells: ["sampler", { sound: "vibraphone", octave: 4, ring: 4, level: 0.4 }, "Bells"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          copper: ["vWorld", { world: resonant() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "tune > bells > echo > mixer",
          "line > copper.hit_skin",
          "line > copper.where*jump*1*0.02",
          "drums:snare > copper.hit_ball",
          "copper > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Collapse",
    blurb: "A tower in World that stands for six bars. Then the fill tears it down, and the next section builds it again",
    bpm: 126,
    make: () =>
      build(
        ["C", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, o],
              [o, o, o, o, 0.8, o, o, o, o, o, o, o, 0.8, o, o, o],
              Array(16).fill(0),
              [o, o, 0.6, o, o, o, 0.6, 0.2, o, o, 0.6, o, o, 0.2, 0.6, o],
              Array(16).fill(0),
            ],
          }],
          fill: ["drums", {
            rows: [
              [1, o, o, 0.8, o, o, 1, o, o, 0.8, o, o, 1, o, 0.8, 0.8],
              [o, o, 0.4, o, 1, o, 0.5, o, 0.6, o, 0.8, 0.5, 1, 0.6, 0.8, 1],
              Array(16).fill(0),
              Array(16).fill(0.4),
              Array(16).fill(0),
            ],
          }, "Fill"],
          line: ["steps", { length: 16, notes: [null, null, 0, null, null, null, 0, 0, null, null, 0, null, null, 3, 2, null] }, "Bass line"],
          bass: ["synth", { wave: "square", octave: 1, attack: 0.01, decay: 0.18, sustain: 0.35, release: 0.1, level: 0.5 }, "Bass"],
          warm: ["filter", { cutoff: 700, bite: 8, snap: 1.6 }, "Warm"],
          chords: ["chords", { chords: [0, 0, 5, 4, ...off(4)], count: 4, voices: 3, bars: 2 }],
          stab: ["synth", { wave: "sawtooth", octave: 4, attack: 0.01, decay: 0.4, sustain: 0.1, release: 0.4, level: 0.24 }, "Stab"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          slow: ["lfo", { shape: "sine", bars: 16, low: 0.45, high: 0.68 }, "Walk around"],
          tower: ["vWorld", { world: collapse() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "fill > mixer",
          "line > bass > warm > mixer",
          "chords > stab > echo > mixer",
          "fill:kick > tower.hit_blast",
          "fill:snare > tower.hit_sparks",
          "drums:kick > tower.heart*strike*0.5*0.3",
          "slow > tower.orbit",
          "tower > picture.image",
        ],
        [{ name: "Tower", length: 6 }, { name: "Fall", length: 2 }],
        { drums: { rests: [1] }, fill: { rests: [0] } },
      ),
  },
  {
    name: "Chrome Passage",
    blurb: "A polished tunnel in World that moves on one segment every four bars, and bends with the tune",
    bpm: 118,
    make: () =>
      build(
        ["G", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, 0.5],
              [o, o, o, o, 0.9, o, o, o, o, o, o, o, 0.9, o, o, o],
              Array(16).fill(0),
              [0.4, 0.2, 0.6, 0.2, 0.4, 0.2, 0.6, 0.2, 0.4, 0.2, 0.6, 0.2, 0.4, 0.2, 0.6, 0.3],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, 0, null, null, 0, null, 0, null, 0, null, null, 4, null, 3, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.01, decay: 0.18, sustain: 0.3, release: 0.1, level: 0.55 }, "Bass"],
          dark: ["filter", { cutoff: 540, bite: 9, snap: 1.5 }, "Dark"],
          tune: ["wander", { notes: 4, reach: 9, loop: 4, seed: 44 }, "Tune"],
          glass: ["synth", { wave: "sine", octave: 4, fm: 2.4, attack: 0.01, decay: 0.5, sustain: 0.2, release: 0.8, level: 0.3 }, "Glass"],
          echo: ["delay", { time: 3 / 16, repeats: 0.6, amount: 0.45 }],
          room: ["space", { size: 7, amount: 0.4 }],
          ride: ["lfo", { shape: "saw", bars: 4, low: 0, high: 1 }, "One segment"],
          turn: ["lfo", { shape: "sine", bars: 16, low: 0.3, high: 0.7 }, "Turning"],
          hall: ["vWorld", { world: passage() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > dark > mixer",
          "tune > glass > echo > room > mixer",
          "ride > hall.travel",
          "turn > hall.twist",
          "tune > hall.bend*pitch*0.5*1.2",
          "drums:kick > hall.lamps*strike*0.45*0.25",
          "drums:snare > hall.hit_sparks",
          "hall > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Liquid Chrome",
    blurb: "Liquid metal in World that the kick tears apart. It melts together again before the next one",
    bpm: 112,
    make: () =>
      build(
        ["D", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.7, o, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 0.9, o, o, o, o, o, o, o, 0.9, o, o, 0.3],
              Array(16).fill(0),
              [0.3, o, 0.6, 0.2, 0.3, o, 0.6, o, 0.3, 0.2, 0.6, o, 0.3, o, 0.6, 0.3],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, 0, null, null, null, 3, null, null, 0, null, null, 4, null, null, 3] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.01, decay: 0.22, sustain: 0.35, release: 0.12, level: 0.55 }, "Bass"],
          dark: ["filter", { cutoff: 420, bite: 12, snap: 1.8 }, "Dark"],
          chords: ["chords", { chords: [0, 5, 2, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "triangle", octave: 4, fm: 1.2, attack: 0.4, decay: 0.6, sustain: 0.6, release: 1.8, level: 0.22 }, "Pad"],
          room: ["space", { size: 8, amount: 0.5 }],
          slow: ["lfo", { shape: "sine", bars: 8, low: 0.35, high: 0.65 }, "Walk around"],
          metal: ["vWorld", { world: chrome() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > dark > mixer",
          "chords > pad > room > mixer",
          "drums:kick > metal.hit_wave",
          "drums:snare > metal.oil*step*0.6*0.4",
          "slow > metal.orbit",
          "metal > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Long Exposure",
    blurb: "Four thousand threads in World, drawn by whatever the air carries. The kick parts them, and the tune turns the whirl",
    bpm: 88,
    make: () =>
      build(
        ["E", "dorian"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, o, o, o, o, 0.8, o, o, o, o, o, o, 0.2],
              Array(16).fill(0),
              [0.4, o, 0.2, o, 0.4, o, 0.2, 0.2, 0.4, o, 0.2, o, 0.4, 0.2, 0.2, o],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, null, null, null, null, null, null, null, 4, null, null, null, null, null] }, "Bass line"],
          bass: ["synth", { wave: "sine", octave: 2, fm: 0.8, attack: 0.02, decay: 0.7, sustain: 0.4, release: 0.6, level: 0.6 }, "Bass"],
          tune: ["wander", { notes: 8, reach: 8, loop: 4, seed: 27 }, "Tune"],
          harp: ["synth", { wave: "triangle", octave: 4, fm: 1.6, attack: 0.005, decay: 0.6, sustain: 0.1, release: 1.2, level: 0.32 }, "Harp"],
          echo: ["delay", { time: 3 / 16, repeats: 0.6, amount: 0.5 }],
          room: ["space", { size: 9, amount: 0.5 }],
          slow: ["lfo", { shape: "sine", bars: 16, low: 0.3, high: 0.7 }, "Walk around"],
          silk: ["vWorld", { world: exposure() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "tune > harp > echo > room > mixer",
          "drums:kick > silk.hit_wave",
          "tune > silk.whirl*pitch*0.35*0.8",
          "slow > silk.orbit",
          "silk > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Title Sequence",
    blurb: "A name in light from a window, in World. The beads and the letters fall in the second part, and play the key as they land",
    bpm: 96,
    make: () =>
      build(
        ["C", "minor pentatonic"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, 0.9, o, o, 0.5, o, o, o, o],
              [o, o, o, o, 0.7, o, o, o, o, o, o, o, 0.7, o, o, o],
              Array(16).fill(0),
              [o, o, 0.4, o, o, o, 0.4, o, o, o, 0.4, o, o, 0.2, 0.4, o],
              Array(16).fill(0),
            ],
          }],
          fall: ["drums", {
            rows: [
              [1, o, o, o, o, o, o, o, 1, o, o, o, o, o, o, o],
              [1, o, o, o, o, o, o, o, o, o, o, o, o, o, o, o],
              Array(16).fill(0),
              [0.15, ...Array(15).fill(0)],
              Array(16).fill(0),
            ],
          }, "Fall"],
          line: ["steps", { length: 16, notes: [0, null, null, null, null, null, 0, null, 2, null, null, null, null, null, 1, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 1, fm: 0.6, attack: 0.01, decay: 0.5, sustain: 0.4, release: 0.3, level: 0.6 }, "Bass"],
          chords: ["chords", { chords: [0, 3, ...off(6)], count: 2, voices: 3, bars: 2 }],
          pad: ["synth", { wave: "sawtooth", octave: 3, attack: 0.8, decay: 0.6, sustain: 0.6, release: 2, level: 0.16 }, "Pad"],
          soft: ["filter", { cutoff: 900, bite: 2, snap: 0.2 }, "Soft"],
          room: ["space", { size: 9, amount: 0.55 }],
          titles: ["vWorld", { world: title() }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "fall > mixer",
          "line > bass > mixer",
          "chords > pad > soft > room > mixer",
          "fall:snare > titles.hit_drop",
          "fall:kick > titles.hit_blast",
          "fall:hat > titles.hit_next",
          "titles > picture.image",
        ],
        [{ name: "Name", length: 4 }, { name: "Fall", length: 4 }],
        { fall: { rests: [0] } },
      ),
  },
  {
    name: "Coral Garden",
    blurb: "Two dyes that grow into each other in Shader Lab. The snare plants more, and the bass makes them shine",
    bpm: 98,
    make: () =>
      build(
        ["D", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, 0.6, o, o, 1, o, o, o, 0.8, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, o],
              Array(16).fill(0),
              [0.5, 0.2, 0.4, 0.2, 0.5, 0.2, 0.4, 0.3, 0.5, 0.2, 0.4, 0.2, 0.5, 0.3, 0.4, 0.2],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, null, 0, null, null, 4, null, null, null, 3, null, 0, null, null, null] }, "Bass line"],
          bass: ["synth", { wave: "triangle", octave: 2, attack: 0.01, decay: 0.3, sustain: 0.45, release: 0.2, level: 0.62 }, "Bass"],
          chords: ["chords", { chords: [0, 5, 2, 6, ...off(4)], count: 4, voices: 4, bars: 2 }],
          keys: ["sampler", { sound: "fm piano", octave: 4, ring: 1.6, level: 0.42 }, "Keys"],
          wobble: ["chorus", {}],
          room: ["space", { size: 7, amount: 0.5 }],
          drift: ["lfo", { shape: "sine", bars: 16, low: 0.02, high: 0.4 }, "Tide"],
          reef: ["vShader", { lab: coral() }],
          glow: ["vLight", { form: "glow", amount: 0.45, reach: 0.35, edge: 0.3 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "chords > keys > wobble > room > mixer",
          "drums:snare > reef.plant*strike*1*0.05",
          "bass > reef.shine*strike*0.5*0.4",
          "drift > reef.colour",
          "reef > glow > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Mercury",
    blurb: "A body of liquid metal, built in three dimensions in Shader Lab. The kick swells it and the tune makes it tremble",
    bpm: 112,
    make: () =>
      build(
        ["E", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, 0.4],
              [o, o, o, o, 0.8, o, o, o, o, o, o, o, 0.8, o, o, o],
              Array(16).fill(0),
              [o, o, 0.6, o, o, o, 0.6, 0.2, o, o, 0.6, o, o, 0.2, 0.6, o],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, notes: [null, null, 0, null, null, null, 0, 0, null, null, 3, null, null, null, 2, null] }, "Bass line"],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.12, level: 0.55 }, "Bass"],
          warm: ["filter", { cutoff: 620, bite: 7, snap: 1.4 }],
          tune: ["wander", { notes: 8, reach: 8, loop: 4, seed: 31 }, "Tune"],
          bells: ["synth", { wave: "sine", octave: 4, fm: 2, attack: 0.004, decay: 0.35, sustain: 0.1, release: 0.5, level: 0.28 }, "Bells"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          mercury: ["vShader", { lab: metal() }],
          glow: ["vLight", { form: "glow", amount: 0.5, reach: 0.4, edge: 0.3 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > warm > mixer",
          "tune > bells > echo > mixer",
          "drums:kick > mercury.swell*strike*0.6*0.1",
          "tune > mercury.wobble*strike*0.4*0.3",
          "mercury > glow > picture.image",
        ],
        [{ name: "A", length: 8 }],
      ),
  },
  {
    name: "Rose Window",
    blurb: "Its own picture: an organ and a window of coloured glass, turning together",
    bpm: 76,
    make: () =>
      build(
        ["D", "dorian"],
        {
          chords: ["chords", { chords: [0, 3, 6, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          organ: ["synth", { wave: "triangle", octave: 3, fm: 0.5, attack: 0.5, decay: 0.4, sustain: 0.8, release: 1.8, level: 0.3 }, "Organ"],
          nave: ["space", { size: 9, amount: 0.6 }],
          arp: ["arp", { direction: "Bounce", length: 8, octaves: 2, rate: 2, gate: 0.6 }],
          bells: ["sampler", { sound: "vibraphone", octave: 4, ring: 5, level: 0.45 }, "Bells"],
          echo: ["delay", { time: 3 / 16, repeats: 0.55, amount: 0.35 }],
          step: ["euclid", { pulses: 3, steps: 16 }, "Steps"],
          floor: ["drum", { voice: "kick", length: 1.3, tune: -3, level: 0.6 }, "Floor"],
          cells: ["vNoise", { kind: "cells", scale: 1.5, contrast: 0.35, speed: 0.6, tone: 0.1 }, "Glass"],
          mirrors: ["vKaleido", { slices: 8, zoom: 1.1, look: 0.2, speed: 0.25 }, "Rose"],
          paint: ["vColour", { palette: "candy", reach: 2, contrast: 1.1, speed: 0.15 }],
          sun: ["lfo", { shape: "sine", bars: 16, low: 0.3, high: 0.75 }, "Sun"],
          picture: ["screen"],
        },
        [
          "chords > organ > nave > mixer",
          "chords > arp > bells > echo > mixer",
          "step > floor.rhythm",
          "floor > mixer",
          "cells > mirrors > paint > picture.image",
          "sun > mirrors.look",
          "floor > mirrors.hit",
          "floor > paint.hit",
        ],
      ),
  },
  {
    name: "Long Tunnel",
    blurb: "Its own picture: every kick sends a new ring towards you",
    bpm: 128,
    make: () =>
      build(
        ["G", "minor"],
        {
          four: ["euclid", { pulses: 4, steps: 16 }, "Four"],
          kick: ["drum", { voice: "kick", length: 0.9, level: 0.9 }],
          ticks: ["euclid", { pulses: 7, steps: 16, turn: 2 }, "Ticks"],
          hat: ["drum", { voice: "hat", level: 0.3 }],
          line: ["steps", { length: 16, notes: [null, null, 0, 0, null, 0, 3, null, null, null, 0, 0, null, 4, 2, null] }],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.18, sustain: 0.3, release: 0.06, level: 0.6 }, "Bass"],
          tone: ["filter", { cutoff: 520, bite: 9, snap: 1.5 }],
          chords: ["chords", { chords: [0, 0, 5, 3, ...off(4)], count: 4, voices: 3, bars: 2 }],
          stab: ["synth", { wave: "square", octave: 3, attack: 0.005, decay: 0.1, sustain: 0, release: 0.1, level: 0.28 }, "Stab"],
          five: ["euclid", { pulses: 5, steps: 16, turn: 3 }, "Five"],
          echo: ["delay", { time: 3 / 16, repeats: 0.6, amount: 0.45 }],
          ring: ["vShape", { form: "polygon", sides: 5, size: 0.16, line: 0.8, soft: 0, rest: 0.02, speed: 0.8, tone: 0 }, "Ring"],
          memory: ["vFeedback", { keep: 0.87, zoom: 0.4, turn: 0.22, hue: 0.4, smear: 0 }, "Tunnel"],
          drift: ["lfo", { shape: "sine", bars: 8, low: 0.35, high: 0.68 }, "Turning"],
          picture: ["screen"],
        },
        [
          "four > kick.rhythm",
          "kick > mixer",
          "ticks > hat.rhythm",
          "hat > mixer",
          "line > bass > tone > mixer",
          "chords > stab > echo > mixer",
          "five > stab.rhythm",
          "ring > memory > picture.image",
          "drift > memory.turn",
          "drift > tone.cutoff",
          "kick > ring.hit",
          "kick > memory.hit",
        ],
      ),
  },
  {
    name: "Quicksilver",
    blurb: "Its own picture: drops of metal that swell with the bass and melt together",
    bpm: 98,
    make: () =>
      build(
        ["C", "minor"],
        {
          drums: ["drums", {
            swing: 0.16,
            rows: [
              [1, o, o, o, o, o, 0.8, o, o, o, 1, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.3],
              Array(16).fill(0),
              [0.7, o, 0.4, 0.3, 0.7, o, 0.4, o, 0.7, o, 0.4, 0.3, 0.7, o, 0.4, 0.3],
              Array(16).fill(0),
            ],
          }],
          line: ["steps", { length: 16, bars: 2, notes: [0, null, null, 0, null, null, 4, null, 3, null, null, 3, null, 2, null, null] }],
          bass: ["synth", { wave: "sine", octave: 2, fm: 0.8, attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.2, level: 0.7 }, "Bass"],
          chords: ["chords", { chords: [0, 5, 3, 6, ...off(4)], count: 4, voices: 4, bars: 2 }],
          keys: ["synth", { wave: "supersaw", octave: 3, attack: 0.3, decay: 0.4, sustain: 0.6, release: 1.2, level: 0.2 }, "Haze"],
          tone: ["filter", { cutoff: 1300, bite: 2 }],
          hall: ["space", { size: 7, amount: 0.5 }],
          light: ["vNoise", { kind: "smoke", scale: 1.1, contrast: 0.4, speed: 0.7, tone: 0.15 }, "Reflections"],
          drops: ["vSolid", { form: "sphere", count: 5, size: 1.05, melt: 0.8, twist: 0.1, shine: 1, speed: 0.6, tone: 0.1 }, "Drops"],
          melt: ["lfo", { shape: "sine", bars: 4, low: 0.35, high: 0.95 }, "Melting"],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > mixer",
          "chords > keys > tone > hall > mixer",
          "light > drops > picture.image",
          "melt > drops.melt",
          "melt > tone.cutoff",
          "bass > drops.hit",
        ],
      ),
  },
  {
    name: "Loud Letters",
    blurb: "Its own picture: a wall of words. Write your own in Text",
    bpm: 118,
    make: () =>
      build(
        ["E", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, 0.6],
              Array(16).fill(0),
              [o, o, o, o, 0.9, o, o, o, o, o, o, o, 0.9, o, o, o],
              Array(16).fill(0),
              [o, o, 0.8, o, o, o, 0.8, o, o, o, 0.8, o, o, o, 0.8, o],
            ],
          }],
          line: ["steps", { length: 16, notes: [0, null, 0, null, 7, null, 0, 3, null, 0, null, 4, null, 0, 2, null] }],
          bass: ["synth", { wave: "square", octave: 1, attack: 0.005, decay: 0.15, sustain: 0.3, release: 0.05, level: 0.5 }, "Bass"],
          tone: ["filter", { cutoff: 700, bite: 8, snap: 1.5 }],
          chords: ["chords", { chords: [0, 5, 0, 6, ...off(4)], count: 4, voices: 3, bars: 1 }],
          keys: ["sampler", { sound: "fm piano", octave: 4, ring: 0.6, level: 0.6 }, "Keys"],
          push: ["euclid", { pulses: 3, steps: 8, turn: 1 }, "Push"],
          room: ["space", { size: 3, amount: 0.3 }],
          words: ["vLetters", { text: "LOUDER", size: 0.75, rows: 5, speed: 0.4, wave: 0, tone: 0 }],
          bend: ["vWarp", { form: "liquid", amount: 0.22, scale: 0.8, speed: 0.6 }],
          picture: ["screen"],
        },
        [
          "drums > mixer",
          "line > bass > tone > mixer",
          "chords > keys > room > mixer",
          "push > keys.rhythm",
          "words > bend > picture.image",
          "drums > words.hit",
          "drums > bend.hit",
        ],
      ),
  },
  {
    name: "Basement",
    blurb: "Techno. A rolling bass whose filter breathes against the kick",
    bpm: 130,
    make: () =>
      build(
        ["A", "minor"],
        {
          drums: ["drums", {
            rows: [
              [1, o, o, o, 1, o, o, o, 1, o, o, o, 1, o, o, o],
              Array(16).fill(0),
              [o, o, o, o, 0.8, o, o, o, o, o, o, o, 0.8, o, o, 0.3],
              [0.3, 0.2, o, 0.2, 0.3, 0.2, o, 0.2, 0.3, 0.2, o, 0.2, 0.3, 0.2, o, 0.4],
              [o, o, 0.8, o, o, o, 0.8, o, o, o, 0.8, o, o, o, 0.8, o],
            ],
          }],
          line: ["steps", { length: 16, notes: [null, 0, 0, 7, null, 0, 0, 2, null, 0, 0, 7, null, 4, 0, 2] }],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.16, sustain: 0.2, release: 0.06, level: 0.6 }, "Bass"],
          acid: ["filter", { cutoff: 500, bite: 12, snap: 2 }],
          dirt: ["drive", { amount: 0.8, trim: 0.5 }],
          breath: ["lfo", { shape: "tri", bars: 16, low: 0.1, high: 0.52 }, "Breath"],
          pulse: ["euclid", { pulses: 5, steps: 16, turn: 3 }],
          stab: ["chords", { chords: [0, 0, 5, 0, 0, 0, 0, 0], count: 4, voices: 3, bars: 2 }],
          keys: ["synth", { wave: "square", octave: 3, attack: 0.005, decay: 0.09, sustain: 0, release: 0.1, level: 0.3 }, "Stab"],
          echo: ["delay", { time: 3 / 16, repeats: 0.62, amount: 0.5 }],
          room: ["space", { size: 6, amount: 0.35 }],
        },
        [
          "drums > mixer",
          "line > bass > acid > dirt > mixer",
          "breath > acid.cutoff",
          "stab > keys > echo > room > mixer",
          "pulse > keys.rhythm",
        ],
        [
          { name: "Floor", length: 8 },
          { name: "Bass", length: 8 },
          { name: "Full", length: 16 },
        ],
        { dirt: { rests: [0], level: 0.7 }, room: { rests: [0, 1], level: 0.7 } },
      ),
  },
  {
    name: "Undertow",
    blurb: "One kick that pushes the bass, the chords and the picture",
    bpm: 126,
    make: () =>
      build(
        ["F", "minor"],
        {
          four: ["euclid", { pulses: 4, steps: 16 }, "Four"],
          kick: ["drum", { voice: "kick", length: 0.9, level: 0.9 }],
          offbeat: ["euclid", { pulses: 2, steps: 8, turn: 2 }, "Backbeat"],
          clap: ["drum", { voice: "clap", level: 0.55 }],
          eleven: ["euclid", { pulses: 11, steps: 16, turn: 3 }, "Eleven"],
          hat: ["drum", { voice: "hat", level: 0.32 }],
          five: ["euclid", { pulses: 5, steps: 16, turn: 6 }, "Five"],
          tom: ["drum", { voice: "tom", tune: 5, level: 0.4 }],
          line: ["steps", {
            length: 16,
            notes: [0, 0, null, 0, 0, null, 3, 0, 0, 0, null, 0, 4, 0, 2, null],
            holds: [0, 1, ...off(5), 1, ...off(5), 1, 0, 0],
            force: [1, 1, 1, 0.5, 0.8, 1, 1, 1, 1, 0.5, 1, 0.6, 1, 1, 0.8, 1],
          }],
          bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.2, sustain: 0.5, release: 0.06, level: 0.6 }, "Bass"],
          open: ["filter", { cutoff: 420, bite: 9, snap: 1 }, undefined, { turns: { cutoff: [[-0.12, -0.12], [-0.12, 0.3], [0.12, 0.12], [0.12, -0.2]] } }],
          press: ["pump", { push: 0.85, back: 0.24 }],
          chords: ["chords", { chords: [0, 5, 3, 4, ...off(4)], count: 4, voices: 4, bars: 2 }],
          pad: ["synth", { wave: "supersaw", octave: 3, attack: 0.25, decay: 0.4, sustain: 0.7, release: 0.8, level: 0.22 }, "Water"],
          wide: ["chorus", { drift: 0.15, rate: 0.5, amount: 0.7 }],
          soft: ["filter", { cutoff: 1500, bite: 1 }, undefined, { turns: { cutoff: [[-0.1, -0.1], [-0.1, 0.18], [0, 0], [0, -0.2]] } }],
          breathe: ["pump", { push: 0.95, back: 0.38 }],
          path: ["wander", { notes: 8, reach: 9, loop: 4, seed: 117 }],
          keep: ["chance", { keep: 0.5, seed: 4 }],
          glass: ["synth", { wave: "sine", octave: 5, fm: 1.2, attack: 0.003, decay: 0.25, sustain: 0, release: 0.3, level: 0.26 }, "Glass"],
          slide: ["bend", { from: -2, time: 0.06 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.6, amount: 0.3 }, undefined, { turns: { amount: [[0, 0], [0, 0.45], [0, 0], [0.2, 0.4]] } }],
          sway: ["lfo", { shape: "sine", bars: 16, low: 0, high: 0.35 }, "Tide"],
          picture: ["screen", {}, undefined, {
            turns: { near: [[0, 0], [0, 0.35], [0, 0], [0, 0.1]] },
            looks: ["Aurora", "Singularity", "Rhizome", "Aurora"],
          }],
        },
        [
          "four > kick.rhythm",
          "kick > mixer",
          "line > bass > open > press > mixer",
          "kick > press.key",
          "chords > pad > wide > soft > breathe > mixer",
          "kick > breathe.key",
          "path > keep > glass > slide > echo > mixer",
          "offbeat > clap.rhythm",
          "clap > mixer",
          "eleven > hat.rhythm",
          "hat > mixer",
          "five > tom.rhythm",
          "tom > mixer",
          "kick > picture.flash",
          "sway > picture.hue",
        ],
        [
          { name: "Shore", length: 8 },
          { name: "Swell", length: 8 },
          { name: "Under", length: 16 },
          { name: "Ebb", length: 8 },
        ],
        {
          kick: { level: 0.85, rests: [0] },
          press: { level: 0.75, rests: [0] },
          breathe: { level: 0.8 },
          echo: { level: 0.7 },
          clap: { level: 0.7, rests: [0, 1] },
          hat: { level: 0.7, rests: [0] },
          tom: { level: 0.7, rests: [0, 1, 3] },
        },
      ),
  },
  {
    name: "Loose Change",
    blurb: "Drums that never play the same bar twice, yet always the same song",
    bpm: 94,
    make: () =>
      build(
        ["E", "minor pentatonic"],
        {
          beat: ["drums", {
            kit: "acoustic",
            swing: 0.24,
            rows: [
              [1, o, o, o, o, o, 0.6, o, o, o, 1, o, o, o, o, o],
              [o, o, o, o, 1, o, o, 0.25, o, 0.25, o, o, 1, o, o, 0.3],
              Array(16).fill(0),
              Array(16).fill(0),
              Array(16).fill(0),
            ],
          }],
          fill: ["twist", { every: 4, twist: "stutter" }],
          hats: ["drums", {
            swing: 0.24,
            rows: [Array(16).fill(0), Array(16).fill(0), Array(16).fill(0), Array(16).fill(0).map((_, i) => (i % 4 ? 0.5 : 0.9)), [o, o, o, o, o, o, o, o, o, o, o, o, o, o, 0.8, o]],
          }, "Hats"],
          dice: ["chance", { keep: 0.68, seed: 7 }],
          ears: ["lfo", { shape: "perlin", bars: 1, low: 0.2, high: 0.8 }, "Ears"],
          pan: ["stereo", {}],
          bass: ["steps", { length: 8, notes: [0, null, null, 0, 3, null, 2, null, ...Array(8).fill(0)] }],
          low: ["synth", { wave: "triangle", octave: 2, decay: 0.3, sustain: 0.2, release: 0.1, level: 0.7 }, "Bass"],
          tune: ["wander", { walk: "leap", notes: 8, reach: 9, loop: 2, seed: 88 }],
          gate: ["chance", { keep: 0.45, seed: 21 }],
          marimba: ["sampler", { sound: "marimba", octave: 4, ring: 3, level: 0.7 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.4, amount: 0.3 }],
        },
        [
          "beat > fill > mixer",
          "hats > dice > pan > mixer",
          "ears > pan.place",
          "bass > low > mixer",
          "tune > gate > marimba > echo > mixer",
        ],
      ),
  },
  {
    name: "Glass Lead",
    blurb: "One melody, a voice that follows it and four knobs to play",
    bpm: 112,
    make: () =>
      build(
        ["F", "lydian"],
        {
          tune: ["steps", { length: 16, bars: 2, notes: [0, null, 4, 7, null, 6, 4, null, 2, null, 4, 8, null, 7, 4, 2] }],
          canon: ["canon", { time: 3 / 16, interval: 4, soft: 0.5 }],
          turn: ["twist", { every: 4, twist: "backwards" }],
          lead: ["synth", { wave: "sine", octave: 4, fm: 1.5, attack: 0.005, decay: 0.35, sustain: 0.1, release: 0.4, level: 0.45 }, "Lead"],
          tone: ["filter", { cutoff: 3000, bite: 3 }],
          echo: ["delay", { time: 3 / 16, repeats: 0.55, amount: 0.4 }],
          room: ["space", { size: 7, amount: 0.4 }],
          metal: ["macro", { value: 0.2 }, "Metal"],
          bright: ["macro", { value: 0.75 }, "Bright"],
          far: ["macro", { value: 0.4 }, "Far"],
          deep: ["macro", { value: 0.35 }, "Deep"],
          chords: ["chords", { chords: [0, 1, 5, 4, 0, 0, 0, 0], count: 4, voices: 3, bars: 1 }],
          arp: ["arp", { length: 6, rate: 2, order: [0, 2, 1, 2, 0, 1, 0, 0] }],
          pluck: ["synth", { wave: "triangle", octave: 3, decay: 0.14, sustain: 0, release: 0.1, level: 0.35 }, "Pluck"],
          kick: ["drums", { level: 0.7 }],
        },
        [
          "tune > canon > turn > lead > tone > echo > room > mixer",
          "metal > lead.fm",
          "bright > tone.cutoff",
          "far > echo.amount",
          "deep > room.amount",
          "chords > arp > pluck > mixer",
          "kick > mixer",
        ],
      ),
  },
  {
    name: "Orrery",
    blurb: "Three circles of different length, meeting now and then",
    bpm: 96,
    make: () =>
      build(
        ["G", "dorian"],
        {
          a: ["euclid", { pulses: 3, steps: 8 }, "Inner"],
          b: ["euclid", { pulses: 5, steps: 12, turn: 2 }, "Middle"],
          c: ["euclid", { pulses: 7, steps: 16, turn: 5 }, "Outer"],
          slow: ["speed", { factor: 0.75 }],
          high: ["chords", { chords: [0, 3, 4, 2, 0, 0, 0, 0], count: 4, voices: 2, bars: 2 }],
          bell: ["sampler", { sound: "vibraphone", octave: 5, ring: 6, level: 0.5 }],
          mid: ["synth", { wave: "triangle", octave: 3, fm: 1, decay: 0.2, sustain: 0.05, release: 0.2, level: 0.4 }, "Wood"],
          low: ["synth", { wave: "sine", octave: 2, decay: 0.4, sustain: 0.1, release: 0.2, level: 0.7 }, "Drum"],
          seven: ["steps", { length: 7, bars: 2, notes: [0, 4, 2, 7, 5, 4, 9, ...Array(9).fill(0)] }],
          left: ["stereo", { place: 0.25 }],
          right: ["stereo", { place: 0.75 }],
          hall: ["space", { size: 8, amount: 0.5 }],
        },
        [
          "high > bell > left > hall > mixer",
          "a > slow > bell.rhythm",
          "seven > mid > right > mixer",
          "b > mid.rhythm",
          "c > low.rhythm",
          "low > mixer",
        ],
      ),
  },
  {
    name: "Four Rooms",
    blurb: "A small song: intro, verse, lift and a way home",
    bpm: 120,
    make: () =>
      build(
        ["C", "minor"],
        {
          prog: ["chords", { chords: [0, 5, 2, 6, 0, 5, 3, 4], count: 8, voices: 3, bars: 1 }],
          piano: ["sampler", { sound: "fm piano", octave: 3, ring: 1, level: 0.6 }, "Keys"],
          pianoRoom: ["space", { size: 5, amount: 0.3 }],
          arp: ["arp", { length: 4, rate: 4, order: [0, 1, 2, 1, 0, 0, 0, 0] }],
          spark: ["synth", { wave: "square", octave: 4, decay: 0.08, sustain: 0, release: 0.08, level: 0.22 }, "Spark"],
          tone: ["filter", { cutoff: 1800, bite: 5 }],
          rise: ["lfo", { shape: "saw", bars: 8, low: 0.35, high: 0.85 }, "Rise"],
          echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.4 }],
          beat: ["euclid", { pulses: 5, steps: 8 }],
          roots: ["steps", { length: 8, bars: 8, notes: [0, 5, 2, 6, 0, 5, 3, 4, ...Array(8).fill(0)] }],
          bass: ["synth", { wave: "sawtooth", octave: 2, decay: 0.2, sustain: 0.35, release: 0.08, level: 0.5 }, "Bass"],
          warm: ["filter", { cutoff: 480, bite: 4, snap: 1.5 }],
          drums: ["drums", {
            rows: [
              [1, o, o, o, o, o, 0.8, o, 1, o, o, o, o, o, o, o],
              [o, o, o, o, 1, o, o, o, o, o, o, o, 1, o, o, 0.3],
              Array(16).fill(0),
              [0.8, o, 0.5, o, 0.8, o, 0.5, 0.3, 0.8, o, 0.5, o, 0.8, o, 0.5, o],
              Array(16).fill(0),
            ],
          }],
        },
        [
          "prog > piano > pianoRoom > mixer",
          "prog > arp > spark > tone > echo > mixer",
          "rise > tone.cutoff",
          "roots > bass > warm > mixer",
          "beat > bass.rhythm",
          "drums > mixer",
        ],
        [
          { name: "Intro", length: 8 },
          { name: "Verse", length: 8 },
          { name: "Lift", length: 8 },
          { name: "Home", length: 8 },
        ],
        { echo: { rests: [0, 1] }, warm: { rests: [0, 3] }, drums: { rests: [0, 3], level: 0.8 } },
      ),
  },
  {
    name: "Glass Circuit",
    blurb: "Inverted chords, drifting filters and a seven-step kick. Press Edit on a module to reshape it",
    bpm: 112,
    make:()=>build(["F","minor"],{
      harmony:["chords",{quality:[kinds.indexOf("m7"),kinds.indexOf("maj7"),kinds.indexOf("sus2"),kinds.indexOf("Minor"),0,0,0,0],inversion:[0,1,1,0,0,0,0,0],leading:1}],
      arp:["arp",{direction:"Bounce",length:8,octaves:2,rate:1,gate:.65}],
      human:["humanize",{time:.002}],
      synth:["synth",{wave:"triangle",fm:1.6,release:.42}],
      movement:["walk",{bars:8}],
      tone:["filter",{cutoff:2300}],
      shade:["filter",{cutoff:4500}],
      echo:["delay",{amount:.18}],
      beat:["drums",{lengths:[7,16,16,13,16],level:.5}],
    },["harmony > arp > human > synth > tone > shade > echo > mixer","movement > tone.cutoff","beat > mixer"])
  },
  {
    name: "Prism Steps",
    blurb: "Two octaves of glassy synth. Draw a new path in Arp",
    bpm: 106,
    make: () => build(["D", "minor"], {
      chords: ["chords", { chords: [0,5,3,4,0,3,4,4] }],
      arp: ["arp", { direction:"Bounce", octaves:2, length:10, rate:1, gate:0.65,
        force:Array.from({length:32},(_,i)=>[1,0.5,0.7,0.55,0.85][i%5]) }],
      synth: ["synth", {fm:0.6,release:0.35}],
    }, ["chords > arp > synth > mixer"]),
  },
  {
    name: "Pass It On",
    blurb: "A verse and a chorus for several to play together: bass, drums, a sampler, chords and a lamp to play",
    bpm: 118,
    make: passed,
  },
  { name: "Garden", blurb: "Sky, handchimes and ground. Three tracks to try Arrange on", bpm: 84, make: () => gardenPatch() },
  { name: "Transit", blurb: "Wheels on a rail, and lights that pass", bpm: 112, make: () => transit() },
  { name: "Afterglow", blurb: "What is left when the train has gone. A picture that fades into a world", bpm: 72, make: () => afterglow() },
];
/** Made to be played by several at once. Everything in it can be written in from a telephone, and the chorus looks another way than the verse. */
function passed(): Patch {
  const n = null, k = emptyKit();
  [["vcsl_conga", "Conga", { level: 0.55, pan: 0.35 }], ["vcsl_woodblock", "Block", { level: 0.35, pan: 0.7 }], ["shaker", "Shaker", { level: 0.3, pan: 0.4 }], ["cp", "Clap", { level: 0.35, pan: 0.6 }]].forEach(([sound, name, more], i) => (k.pads[i] = padOf(sound as string, { name: name as string, ...(more as object) })));
  const hits = ([[0, [3, 6, 11, 14]], [1, [7, 15]], [2, [2, 6, 10, 14]]] as [number, number[]][]).flatMap(([pad, at]) => at.map((t, i) => hit(t, pad, i % 2 ? 0.6 : 0.9)));
  const p = build(
    ["E", "minor"],
    {
      drums: ["drums", { swing: 0.06, rows: [
        [1, o, o, o, o, o, o, 0.6, o, o, 1, o, o, o, o, o],
        [o, o, o, o, 1, o, o, o, o, 0.3, o, o, 1, o, o, o],
        none_(),
        [0.7, o, 0.45, o, 0.7, o, 0.45, 0.25, 0.7, o, 0.45, o, 0.7, o, 0.45, o],
        [o, o, o, o, o, o, o, o, o, o, o, o, o, o, 0.5, o],
      ] }, "Drums"],
      line: ["steps", { length: 16, bars: 2, notes: [0, n, n, 0, n, 4, n, n, 3, n, n, 3, n, 2, n, n] }, "Bass line"],
      bass: ["synth", { wave: "sawtooth", octave: 1, attack: 0.005, decay: 0.22, sustain: 0.3, release: 0.09, level: 0.55 }, "Bass"],
      round: ["filter", { cutoff: 620, bite: 4, snap: 1.2 }],
      hands: ["pads", { level: 0.7, kit: { ...k, bars: 1, swing: 0.06, hits } }, "Hands"],
      chords: ["chords", { chords: [0, 5, 2, 6, 0, 5, 3, 4], count: 4, voices: 4, bars: 1 }, "Chords"],
      warm: ["synth", { wave: "triangle", octave: 3, attack: 0.25, decay: 0.5, sustain: 0.7, release: 0.9, level: 0.3 }, "Warm"],
      hall: ["space", { size: 6, amount: 0.4 }],
      lamps: ["steps", { length: 16, bars: 1, notes: [7, n, 4, n, n, 9, n, 7, n, n, 11, n, 9, n, n, 4], force: [1, 1, 0.6, 1, 1, 0.9, 1, 0.5, 1, 1, 1, 1, 0.7, 1, 1, 0.5] }, "Lamps"],
      glow: ["synth", { wave: "triangle", octave: 4, fm: 1.2, attack: 0.003, decay: 0.22, sustain: 0.1, release: 0.35, level: 0.32 }, "Glow"],
      shade: ["filter", { cutoff: 3200, bite: 3 }],
      porch: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.3 }],
      picture: ["screen", { scene: "Rhizome" }, "Picture", { looks: ["Rhizome", "Aurora", "Rhizome", "Aurora"] }],
    },
    ["drums > mixer", "line > bass > round > mixer", "hands > mixer", "chords > warm > hall > mixer", "lamps > glow > shade > porch > mixer"],
    [{ name: "Verse", length: 4 }, { name: "Chorus", length: 4 }, { name: "Verse", length: 4 }, { name: "Chorus", length: 4 }],
    { hall: { level: 0.6, rests: [0] }, hands: { level: 0.7, rests: [2] }, porch: { level: 0.5, rests: [0, 2] } },
  );
  // The lamps are a Portable with a panel of its own: three knobs, its steps and some keys.
  const of = (name: string, type: string) => p.nodes.find((k) => k.name === name || (!k.name && k.type === type))!.id,
    lamps = of("Lamps", ""), glow = of("Glow", ""), shade = p.cables.find((c) => c.from === glow)!.to, porch = p.cables.find((c) => c.from === shade)!.to,
    made = grouped(p, [lamps, glow, shade, porch], "Porch Light"), turn = (node: string, key: string) => [dest(`node/${node}/${key}`, "y", { smooth: 0 })];
  const look = blankCase({
    ...settings.find((k) => k.title === "Kiosk")!.more, w: 560, h: 430, shape: "box", round: 26, seed: 31, wear: 0.2,
    parts: [
      part("label", { x: 34, y: 24, w: 250, h: 50, label: "porch light", size: 36 }),
      part("knob", { x: 300, y: 24, w: 72, h: 96, label: "bright", size: 14, dests: turn(shade, "cutoff") }),
      part("knob", { x: 382, y: 24, w: 72, h: 96, label: "glass", size: 14, dests: turn(glow, "fm") }),
      part("knob", { x: 464, y: 24, w: 72, h: 96, label: "echo", size: 14, dests: turn(porch, "amount") }),
      part("sequencer", { x: 30, y: 136, w: 500, h: 84, lanes: [{ node: lamps, row: 0 }], tools: ["step", "note", "force"] }),
      part("keys", { x: 30, y: 240, w: 500, h: 160, play: { node: "", steps: [0], row: 0, octave: 0, cols: 2, rows: 1 } }),
    ],
  });
  const out = tidy({ ...made, groups: made.groups!.map((g) => (g.name === "Porch Light" ? { ...g, look: { body: "coral", critter: "moth", case: look }, knobs: [{ node: shade, key: "cutoff" }, { node: glow, key: "fm" }, { node: porch, key: "amount" }] } : g)) });
  // Opened, the lamps need more room than their case does, and the picture stands below all of it.
  const inside = out.groups!.find((g) => g.name === "Porch Light")!.members, low = Math.max(...out.nodes.filter((k) => inside.includes(k.id)).map((k) => k.y + size(out, k).h)) + 60;
  return { ...out, nodes: out.nodes.map((k) => (k.type === "screen" ? { ...k, y: Math.max(k.y, low) } : k)) };
}
/** What a new, empty patch starts with: one thing that already makes a sound. */
export function starter(): Patch {
  return build(
    ["D", "minor"],
    { tune: ["steps"], synth: ["synth"] },
    ["tune > synth > mixer"],
  );
}
