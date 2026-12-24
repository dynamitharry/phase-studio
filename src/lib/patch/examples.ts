import { MIXER, blank, connected, copy, find, tidy, uid, type Patch, type Section, type Values } from "./graph";
import { modules } from "./modules";

/** Build a patch by hand: modules first, then the cables between them. */
export function build(
  key: [string, string],
  nodes: Record<string, [type: string, values?: Values, name?: string]>,
  cables: string[],
  sections: Section[] = [{ name: "A", length: 4 }],
  channels: Record<string, { level?: number; rests?: number[] }> = {},
): Patch {
  let p = blank();
  p.key = { root: key[0], mode: key[1] };
  p.sections = sections;
  const ids: Record<string, string> = { mixer: MIXER };
  for (const [name, [type, values, label]] of Object.entries(nodes)) {
    ids[name] = uid();
    p.nodes.push({
      id: ids[name],
      type,
      x: 0,
      y: 0,
      values: { ...copy(modules[type].defaults), ...values },
      ...(label ? { name: label } : {}),
    });
  }
  // "a > b > mixer" follows the main sockets. "lfo > filter.cutoff" names one.
  for (const chain of cables) {
    const stops = chain.split(" > ");
    for (let i = 1; i < stops.length; i++) {
      const [to, port = "in"] = stops[i].split(".");
      const cable = { from: ids[stops[i - 1].split(".")[0]], to: ids[to], port };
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
export type Example = { name: string; blurb: string; bpm: number; make: () => Patch };
export const examples: Example[] = [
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
];
/** What a new, empty patch starts with: one thing that already makes a sound. */
export function starter(): Patch {
  return build(
    ["D", "minor"],
    { tune: ["steps"], synth: ["synth"] },
    ["tune > synth > mixer"],
  );
}
