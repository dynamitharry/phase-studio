import { MIXER, blank, connected, copy, starting, find, tidy, uid, type Cable, type Node, type Patch, type Section, type Values } from "./graph";
import { kinds } from "./expansion";
import { arpValues } from "./arp";
import { cell, coral, liquid, metal } from "./lab/starts";

/** Build a patch by hand: modules first, then the cables between them. */
export function build(
  key: [string, string],
  nodes: Record<string, [type: string, values?: Values, name?: string, more?: Pick<Node, "turns" | "looks">]>,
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
export type Example = { name: string; blurb: string; bpm: number; make: () => Patch };
const off = (n: number) => Array(n).fill(0);
export const examples: Example[] = [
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
];
/** What a new, empty patch starts with: one thing that already makes a sound. */
export function starter(): Patch {
  return build(
    ["D", "minor"],
    { tune: ["steps"], synth: ["synth"] },
    ["tune > synth > mixer"],
  );
}
