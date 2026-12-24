// What each module is, does and writes. Every module turns into ordinary
// Strudel, so what you read in the code panel is exactly what you hear.
import type { Key, Values } from "./graph";

export type Kind = "rhythm" | "notes" | "mod" | "sound";
export type Param = {
  key: string;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  log?: boolean;
  /** May be moved by a modulation cable. */
  mod?: boolean;
  options?: (string | number)[];
  show?: (v: any) => string;
};
/** A pattern on its way to becoming code: a source and what is done to it. */
export type Line = {
  head: string;
  calls: string[];
  kind: Kind;
  key?: Key;
  /** Already carries real pitches, so no scale is added later. */
  pitched?: boolean;
};
export type Sweep = (low: number, high: number, log?: boolean) => string;
export type Writer = {
  v: Values;
  key: Key;
  input: (port: string) => Line | undefined;
  /** A parameter as code: its number, or the modulation patched into it. */
  value: (param: string) => string;
  patched: (param: string) => boolean;
};
export type Module = {
  type: string;
  title: string;
  /** A better name than the title, once its settings are known. */
  called?: (v: Values) => string;
  group: string;
  blurb: string;
  hint: string;
  w: number;
  h: number;
  inputs: { port: string; label: string; kinds: Kind[]; many?: boolean }[];
  out: Kind | "same" | "none";
  produces?: (v: Values) => Kind | undefined;
  params: Param[];
  defaults: Values;
  write?: (w: Writer) => Line | undefined;
  sweep?: (v: Values) => Sweep;
  mutate?: (v: Values, amount: number) => Values;
};

export const num = (n: number) => String(+(+n).toFixed(3));
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const maybe = (chance: number) => Math.random() < chance;
const near = (v: number, by: number, min: number, max: number, step = 0.01) => {
  const n = v + (Math.random() * 2 - 1) * by * (max - min);
  return +(Math.round(Math.max(min, Math.min(max, n)) / step) * step).toFixed(3);
};
const more = (line: Line | undefined, ...calls: string[]): Line | undefined =>
  line && { ...line, calls: [...line.calls, calls.filter(Boolean).join("")].filter(Boolean) };
const percent = (v: number) => Math.round(v * 100) + "%";
const all: Kind[] = ["notes", "rhythm", "sound"];
const thru = [{ port: "in", label: "in", kinds: all, many: true }];
const audio = [{ port: "in", label: "sound", kinds: ["sound"] as Kind[], many: true }];
const tune = [{ port: "in", label: "notes", kinds: ["notes"] as Kind[], many: true }];

/** Shorten a row of steps to mini-notation without moving a single hit. */
export function beats(row: (number | null)[], word: (v: number) => string): string {
  const reduce = (list: (number | null)[]): string => {
    if (list.slice(1).every((v) => !v)) return list[0] ? word(list[0]) : "~";
    if (list.length % 2 === 0 && list.every((v, i) => i % 2 === 0 || !v))
      return reduce(list.filter((_, i) => i % 2 === 0));
    return "[" + list.map((v) => (v ? word(v) : "~")).join(" ") + "]";
  };
  const out: string[] = [];
  for (let i = 0; i < row.length; i += 4) out.push(reduce(row.slice(i, i + 4)));
  // The same beat all the way through reads best the way people write it.
  return out.length > 1 && out[0] !== "~" && out.every((g) => g === out[0])
    ? `${out[0]}*${out.length}`
    : out.join(" ");
}

export const drumRows = ["kick", "snare", "clap", "hat", "open"];
const drumVoice: Record<string, string[]> = {
  synth: [
    's("sbd")',
    's("pink").decay(0.13).sustain(0).hpf(900).gain(0.7)',
    's("pink").decay(0.09).sustain(0).bpf(1500).bpq(2)',
    's("white").decay(0.035).sustain(0).hpf(8000).gain(0.4)',
    's("white").decay(0.2).sustain(0).hpf(6500).gain(0.3)',
  ],
  acoustic: ['s("bd")', 's("sd")', 's("cp")', 's("hh").gain(0.6)', 's("oh").gain(0.5)'],
};
export const twists: Record<string, string> = {
  backwards: "x => x.rev()",
  double: "x => x.fast(2)",
  half: "x => x.slow(2)",
  stutter: "x => x.ply(2)",
  thin: "x => x.degradeBy(0.5)",
  late: "x => x.late(1/8)",
  drop: 'x => x.mask("0")',
};
const mirrors: Record<string, string> = {
  backwards: "x => x.rev()",
  double: "x => x.fast(2)",
  stutter: "x => x.ply(2)",
  late: "x => x.late(1/16)",
};
export const instrumentNames: Record<string, string> = {
  "fm piano": "fmpiano",
  "hand chimes": "handchimes",
  marimba: "marimba",
  balafon: "balafon_soft",
  vibraphone: "vibraphone_soft",
  glockenspiel: "glockenspiel",
  "tubular bells": "tubularbells",
  harp: "harp",
  "folk harp": "folkharp",
  strumstick: "strumstick",
  organ: "pipeorgan_quiet",
  "wine glass": "wineglass",
};
const strudelMode = (key: Key) => key.mode.replace(" ", ":");

/** Notes reach an instrument as scale degrees. Here they become pitches. */
function voice(w: Writer, ...calls: string[]): Line | undefined {
  const rhythm = w.input("rhythm");
  let line = w.input("in");
  if (!line && !rhythm) return;
  line ??= { head: 'n("0")', calls: [], kind: "notes" };
  const key = line.key ?? w.key;
  return {
    head: line.head,
    calls: [
      ...line.calls,
      rhythm ? ".struct(" + inline(rhythm) + ")" : "",
      line.pitched ? "" : `.scale("${key.root}${w.v.octave}:${strudelMode(key)}")`,
      calls.filter(Boolean).join(""),
    ].filter(Boolean),
    kind: "sound",
  };
}
export const inline = (line: Line) => line.head + line.calls.join("");
const isSound = (code: string) => /(^|[^\w])(s|sound)\s*\(/.test(code);
const isNotes = (code: string) => /(^|[^\w])(n|note|freq)\s*\(/.test(code);

const list: Module[] = [
  {
    type: "euclid",
    title: "Euclid",
    group: "Rhythm",
    blurb: "Spreads hits as evenly as possible around a circle",
    hint: "Drag the middle for more hits. Drag the ring to turn it.",
    w: 208,
    h: 188,
    inputs: [],
    out: "rhythm",
    params: [
      { key: "pulses", label: "hits", min: 1, max: 24, step: 1 },
      { key: "steps", label: "steps", min: 2, max: 24, step: 1 },
      { key: "turn", label: "turn", min: 0, max: 23, step: 1 },
    ],
    defaults: { pulses: 5, steps: 8, turn: 0 },
    write: ({ v }) => {
      const turn = v.turn % v.steps;
      return {
        head: `"x(${Math.min(v.pulses, v.steps)},${v.steps}${turn ? "," + turn : ""})"`,
        calls: [],
        kind: "rhythm",
      };
    },
    mutate: (v) => {
      const steps = maybe(0.3) ? pick([8, 12, 16]) : v.steps;
      return {
        ...v,
        steps,
        pulses: Math.max(1, Math.min(steps - 1, v.pulses + pick([-2, -1, 1, 2]))),
        turn: Math.floor(Math.random() * steps),
      };
    },
  },
  {
    type: "drums",
    title: "Drums",
    group: "Instruments",
    blurb: "Five drums on a sixteen step grid",
    hint: "Tap or paint steps. Drag a hit up or down to change how hard it lands.",
    w: 392,
    h: 172,
    inputs: [],
    out: "sound",
    params: [
      { key: "kit", label: "kit", options: ["synth", "acoustic"] },
      { key: "swing", label: "swing", min: 0, max: 0.6, step: 0.02, show: percent },
      { key: "level", label: "level", min: 0.1, max: 1, step: 0.02, mod: true, show: percent },
    ],
    defaults: {
      kit: "synth",
      swing: 0,
      level: 0.8,
      rows: [
        [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        Array(16).fill(0),
        [0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0],
        Array(16).fill(0),
      ],
    },
    write: (w) => {
      const voices = drumVoice[w.v.kit]
        .map((code, i) => {
          const row = w.v.rows[i] as number[],
            hits = row.filter(Boolean);
          if (!hits.length) return "";
          const even = hits.every((h) => h === hits[0]);
          const struct = `.struct("${beats(row, () => "x")}")`;
          if (even) return code + struct + (hits[0] === 1 ? "" : `.velocity(${num(hits[0])})`);
          return code + struct + `.velocity("${beats(row, num)}")`;
        })
        .filter(Boolean);
      const line: Line = {
        head: !voices.length
          ? "silence"
          : voices.length === 1
            ? voices[0]
            : "stack(\n  " + voices.join(",\n  ") + "\n)",
        calls: [],
        kind: "sound",
      };
      return more(
        line,
        w.v.swing ? `.swingBy(${num(w.v.swing)}, 8)` : "",
        // Voices carry their own gain, so the machine's level is a velocity.
        w.patched("level") || w.v.level !== 1 ? `.mul(velocity(${w.value("level")}))` : "",
      );
    },
    mutate: (v, amount) => ({
      ...v,
      rows: v.rows.map((row: number[], r: number) =>
        row.map((hit, i) => {
          if (r === 0 && i % 8 === 0) return hit; // the floor stays put
          if (hit) return maybe(amount * 0.3) ? 0 : hit;
          const likely = [0.12, 0.1, 0.05, 0.3, 0.06][r] * (i % 2 ? 0.7 : 1);
          return maybe(amount * likely) ? pick([0.4, 0.6, 1]) : 0;
        }),
      ),
    }),
  },
  {
    type: "steps",
    title: "Steps",
    group: "Melody",
    blurb: "A melody you draw, always in key",
    hint: "Draw across the grid. Tap a note to make it rest.",
    w: 336,
    h: 168,
    inputs: [],
    out: "notes",
    params: [
      { key: "length", label: "steps", min: 2, max: 16, step: 1 },
      { key: "bars", label: "bars", options: [0.25, 0.5, 1, 2, 4, 8] },
    ],
    defaults: {
      length: 8,
      bars: 1,
      notes: [0, null, 2, 4, null, 7, 4, 2, 0, null, 2, 4, null, 7, 4, 2],
    },
    write: ({ v }) => ({
      head:
        'n("' +
        v.notes
          .slice(0, v.length)
          .map((d: number | null) => (d === null ? "~" : d))
          .join(" ") +
        '")',
      calls: [slower(v.bars)].filter(Boolean),
      kind: "notes",
    }),
    mutate: (v, amount) => ({
      ...v,
      notes: v.notes.map((d: number | null, i: number) => {
        if (!maybe(amount * 0.45)) return d;
        if (d === null) return pick([0, 2, 4, 7]);
        if (i && maybe(0.25)) return null;
        return Math.max(0, Math.min(12, d + pick([-2, -1, 1, 2])));
      }),
    }),
  },
  {
    type: "chords",
    title: "Chords",
    group: "Melody",
    blurb: "A chord progression built from the key",
    hint: "Drag a chord up or down to choose another.",
    w: 304,
    h: 168,
    inputs: [],
    out: "notes",
    params: [
      { key: "count", label: "chords", min: 1, max: 8, step: 1 },
      { key: "voices", label: "notes", min: 2, max: 5, step: 1 },
      { key: "bars", label: "bars each", options: [0.5, 1, 2, 4] },
    ],
    defaults: { count: 4, voices: 3, bars: 1, chords: [0, 5, 2, 6, 0, 3, 4, 4] },
    write: ({ v }) => ({
      head:
        'n("<' +
        v.chords
          .slice(0, v.count)
          .map(
            (d: number) =>
              "[" + Array.from({ length: v.voices }, (_, i) => d + i * 2).join(",") + "]",
          )
          .join(" ") +
        '>")',
      calls: [slower(v.bars)].filter(Boolean),
      kind: "notes",
    }),
    mutate: (v, amount) => ({
      ...v,
      chords: v.chords.map((d: number, i: number) =>
        i && maybe(amount * 0.7) ? pick([0, 2, 3, 4, 5, 6].filter((n) => n !== d)) : d,
      ),
    }),
  },
  {
    type: "wander",
    title: "Wander",
    group: "Melody",
    blurb: "A melody that finds its own way, then remembers it",
    hint: "Drag sideways through the field of melodies, up and down for reach.",
    w: 304,
    h: 150,
    inputs: [],
    out: "notes",
    params: [
      { key: "walk", label: "walk", options: ["drift", "leap"] },
      { key: "notes", label: "notes", min: 1, max: 16, step: 1 },
      { key: "reach", label: "reach", min: 2, max: 15, step: 1 },
      { key: "loop", label: "remembers", options: [1, 2, 4, 8], show: (v) => v + (v === 1 ? " bar" : " bars") },
      { key: "seed", label: "field", min: 0, max: 999, step: 1 },
    ],
    defaults: { walk: "drift", notes: 8, reach: 8, loop: 2, seed: 12 },
    write: ({ v }) => ({
      head: `n(${v.walk === "drift" ? "perlin.fast(3)" : "rand"}.range(0, ${v.reach}).floor().segment(${v.notes}))`,
      calls: [`.ribbon(${v.seed}, ${v.loop})`],
      kind: "notes",
    }),
    mutate: (v) => ({ ...v, seed: Math.floor(Math.random() * 1000) }),
  },
  {
    type: "scale",
    title: "Scale",
    group: "Melody",
    blurb: "Moves notes into another key than the rest of the patch",
    hint: "Turn the wheel to choose the root.",
    w: 208,
    h: 196,
    inputs: tune,
    out: "notes",
    params: [{ key: "mode", label: "scale", options: ["major", "minor", "dorian", "phrygian", "lydian", "mixolydian", "harmonic minor", "minor pentatonic", "major pentatonic"] }],
    defaults: { root: 2, mode: "dorian" },
    write: (w) => {
      const line = w.input("in");
      return line && { ...line, key: { root: rootNames[w.v.root], mode: w.v.mode } };
    },
    mutate: (v) => ({ ...v, mode: pick(["minor", "dorian", "phrygian", "lydian", "minor pentatonic"]) }),
  },
  {
    type: "arp",
    title: "Arp",
    group: "Melody",
    blurb: "Plays the notes of a chord one at a time",
    hint: "Tap the ladder to set which chord note each step plays.",
    w: 256,
    h: 138,
    inputs: tune,
    out: "notes",
    params: [
      { key: "length", label: "steps", min: 2, max: 8, step: 1 },
      { key: "rate", label: "per bar", options: [1, 2, 3, 4] },
    ],
    defaults: { length: 4, rate: 2, order: [0, 1, 2, 1, 0, 2, 1, 2] },
    write: (w) => {
      const order = w.v.order
        .slice(0, w.v.length)
        .map((i: number | null) => (i === null ? "~" : i))
        .join(" ");
      return more(w.input("in"), `.arp("${w.v.rate === 1 ? order : `[${order}]*${w.v.rate}`}")`);
    },
    mutate: (v, amount) => ({
      ...v,
      order: v.order.map((o: number | null) => (maybe(amount * 0.6) ? pick([0, 1, 2, 3]) : o)),
    }),
  },
  {
    type: "canon",
    title: "Canon",
    group: "Melody",
    blurb: "A second voice follows, a little later and in harmony",
    hint: "Drag the shadow: sideways for later, up for higher.",
    w: 256,
    h: 138,
    inputs: tune,
    out: "notes",
    params: [
      { key: "time", label: "after", options: [1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2], show: fraction },
      { key: "interval", label: "interval", min: -7, max: 14, step: 1, show: (v) => (v > 0 ? "+" : "") + v },
      { key: "soft", label: "voice", min: 0.1, max: 1, step: 0.05, show: percent },
    ],
    defaults: { time: 1 / 8, interval: 4, soft: 0.6 },
    write: (w) =>
      more(
        w.input("in"),
        `.off(${fraction(w.v.time)}, x => x.add(n(${w.v.interval})).velocity(${num(w.v.soft)}))`,
      ),
    mutate: (v) => ({ ...v, interval: pick([2, 4, 5, 7, 9, -3]), time: pick([1 / 8, 3 / 16, 1 / 4]) }),
  },
  {
    type: "chance",
    title: "Chance",
    group: "Time",
    blurb: "Lets some notes through and loses others",
    hint: "Drag up to keep more. Four bars are shown, one per line.",
    w: 256,
    h: 138,
    inputs: thru,
    out: "same",
    params: [
      { key: "keep", label: "keep", min: 0, max: 1, step: 0.01, show: percent },
      { key: "seed", label: "seed", min: 0, max: 99, step: 1 },
    ],
    defaults: { keep: 0.6, seed: 0 },
    write: (w) =>
      more(
        w.input("in"),
        w.v.keep < 1 ? `.degradeBy(${num(1 - w.v.keep)})` : "",
        w.v.keep < 1 && w.v.seed ? `.seed(${w.v.seed})` : "",
      ),
    mutate: (v) => ({ ...v, seed: Math.floor(Math.random() * 100) }),
  },
  {
    type: "twist",
    title: "Twist",
    group: "Time",
    blurb: "Does something different on the last bar of every few",
    hint: "The ring shows every bar in the round. The last one is twisted.",
    w: 208,
    h: 188,
    inputs: thru,
    out: "same",
    params: [
      { key: "every", label: "every", min: 2, max: 8, step: 1, show: (v) => v + " bars" },
      { key: "twist", label: "then", options: Object.keys(twists) },
    ],
    defaults: { every: 4, twist: "backwards" },
    write: (w) => more(w.input("in"), `.lastOf(${w.v.every}, ${twists[w.v.twist]})`),
    mutate: (v) => ({ every: pick([2, 3, 4, 4, 8]), twist: pick(Object.keys(twists)) }),
  },
  {
    type: "speed",
    title: "Speed",
    group: "Time",
    blurb: "Runs a pattern faster or slower than the bar",
    hint: "Above: what comes in. Below: what goes out.",
    w: 240,
    h: 116,
    inputs: thru,
    out: "same",
    params: [
      { key: "factor", label: "speed", options: [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4], show: (v) => "×" + fraction(v) },
    ],
    defaults: { factor: 2 },
    write: (w) => more(w.input("in"), faster(w.v.factor)),
    mutate: (v) => ({ factor: pick([0.5, 0.75, 1, 1.5, 2]) }),
  },
  {
    type: "synth",
    title: "Synth",
    group: "Instruments",
    blurb: "A waveform and its shape over time",
    hint: "Tap the wave to change it. Drag the points to shape each note.",
    w: 288,
    h: 196,
    inputs: [
      { port: "in", label: "notes", kinds: ["notes"], many: true },
      { port: "rhythm", label: "rhythm", kinds: ["rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "wave", label: "wave", options: ["sine", "triangle", "square", "sawtooth", "supersaw"] },
      { key: "octave", label: "octave", min: 1, max: 7, step: 1 },
      { key: "fm", label: "metal", min: 0, max: 8, step: 0.1, mod: true },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { wave: "triangle", octave: 4, fm: 0, level: 0.4, attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.2 },
    write: (w) => {
      const v = w.v;
      return voice(
        w,
        `.s("${v.wave}")`,
        w.patched("fm") || v.fm ? `.fm(${w.value("fm")})` : "",
        `.attack(${num(v.attack)}).decay(${num(v.decay)}).sustain(${num(v.sustain)}).release(${num(v.release)})`,
        `.gain(${w.value("level")})`,
      );
    },
    mutate: (v, amount) => ({
      ...v,
      wave: maybe(amount * 0.4) ? pick(["sine", "triangle", "square", "sawtooth", "supersaw"]) : v.wave,
      fm: maybe(amount * 0.4) ? pick([0, 0, 0.5, 1, 2, 3]) : v.fm,
      decay: near(v.decay, amount * 0.25, 0.03, 1.5),
      sustain: near(v.sustain, amount * 0.4, 0, 1),
      release: near(v.release, amount * 0.2, 0.02, 2),
    }),
  },
  {
    type: "sampler",
    title: "Acoustic",
    called: (v) => v.sound[0].toUpperCase() + v.sound.slice(1),
    group: "Instruments",
    blurb: "Recorded instruments, from marimba to wine glass",
    hint: "The recording is the real one. A line shows where each note is in it.",
    w: 288,
    h: 138,
    inputs: [
      { port: "in", label: "notes", kinds: ["notes"], many: true },
      { port: "rhythm", label: "rhythm", kinds: ["rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "sound", label: "instrument", options: Object.keys(instrumentNames) },
      { key: "octave", label: "octave", min: 1, max: 7, step: 1 },
      { key: "ring", label: "ring", min: 0.2, max: 8, step: 0.1, show: (v) => "×" + num(v) },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { sound: "fm piano", octave: 4, ring: 4, level: 0.7 },
    write: (w) =>
      voice(
        w,
        `.s("${instrumentNames[w.v.sound]}").clip(${num(w.v.ring)}).release(0.2)`,
        `.gain(${w.value("level")})`,
      ),
    mutate: (v) => ({ ...v, sound: pick(Object.keys(instrumentNames)) }),
  },
  {
    type: "filter",
    title: "Filter",
    group: "Effects",
    blurb: "Takes away the bright, the dark or everything but the middle",
    hint: "Drag the curve: sideways for tone, up for bite.",
    w: 288,
    h: 154,
    inputs: audio,
    out: "sound",
    params: [
      { key: "shape", label: "keeps", options: ["low", "band", "high"] },
      { key: "cutoff", label: "tone", min: 60, max: 12000, step: 1, log: true, mod: true, show: hertz },
      { key: "bite", label: "bite", min: 0, max: 24, step: 0.5, mod: true },
      { key: "snap", label: "snap", min: 0, max: 6, step: 0.25 },
    ],
    defaults: { shape: "low", cutoff: 1200, bite: 4, snap: 0 },
    write: (w) => {
      const f = ({ low: "lp", band: "bp", high: "hp" } as Record<string, string>)[w.v.shape];
      return more(
        w.input("in"),
        `.${f}f(${w.value("cutoff")})`,
        w.patched("bite") || w.v.bite ? `.${f}q(${w.value("bite")})` : "",
        w.v.snap ? `.${f}env(${num(w.v.snap)}).${f}decay(0.16).${f}sustain(0)` : "",
      );
    },
    mutate: (v, amount) => ({
      ...v,
      cutoff: Math.round(Math.max(120, Math.min(9000, v.cutoff * 2 ** ((Math.random() * 2 - 1) * 2 * amount)))),
      bite: near(v.bite, amount * 0.3, 0, 16, 0.5),
      snap: maybe(amount * 0.4) ? pick([0, 1, 2, 3]) : v.snap,
    }),
  },
  {
    type: "delay",
    title: "Echo",
    group: "Effects",
    blurb: "Repeats that fade, locked to the beat",
    hint: "Drag the first echo: sideways for time, up for more repeats.",
    w: 272,
    h: 138,
    inputs: audio,
    out: "sound",
    params: [
      { key: "time", label: "time", options: [1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2], show: fraction },
      { key: "repeats", label: "repeats", min: 0.05, max: 0.9, step: 0.01, show: percent },
      { key: "amount", label: "amount", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { time: 3 / 16, repeats: 0.5, amount: 0.4 },
    write: (w) =>
      more(
        w.input("in"),
        `.delay(${w.value("amount")}).delaysync(${fraction(w.v.time)}).delayfeedback(${num(w.v.repeats)})`,
      ),
    mutate: (v, amount) => ({
      time: pick([1 / 8, 3 / 16, 1 / 4, 3 / 8]),
      repeats: near(v.repeats, amount * 0.3, 0.1, 0.75),
      amount: near(v.amount, amount * 0.3, 0.1, 0.7),
    }),
  },
  {
    type: "space",
    title: "Space",
    group: "Effects",
    blurb: "A room around the sound, from cupboard to cathedral",
    hint: "Drag sideways for size, up for more of it.",
    w: 240,
    h: 154,
    inputs: audio,
    out: "sound",
    params: [
      { key: "size", label: "size", min: 0.5, max: 12, step: 0.5 },
      { key: "amount", label: "amount", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { size: 4, amount: 0.4 },
    write: (w) => more(w.input("in"), `.room(${w.value("amount")}).roomsize(${num(w.v.size)})`),
    mutate: (v, amount) => ({
      size: near(v.size, amount * 0.4, 0.5, 12, 0.5),
      amount: near(v.amount, amount * 0.3, 0.05, 0.9),
    }),
  },
  {
    type: "drive",
    title: "Drive",
    group: "Effects",
    blurb: "Warmth, dirt and broken bits",
    hint: "Drag up for drive, sideways to crush the bits.",
    w: 240,
    h: 154,
    inputs: audio,
    out: "sound",
    params: [
      { key: "amount", label: "drive", min: 0, max: 4, step: 0.05, mod: true },
      { key: "bits", label: "bits", min: 2, max: 16, step: 1, show: (v) => (v === 16 ? "clean" : String(v)) },
      { key: "trim", label: "out", min: 0.1, max: 1, step: 0.01, show: percent },
    ],
    defaults: { amount: 1, bits: 16, trim: 0.5 },
    write: (w) =>
      more(
        w.input("in"),
        w.v.bits < 16 ? `.crush(${w.v.bits})` : "",
        w.patched("amount") || w.v.amount ? `.distort(${w.value("amount")}).distortvol(${num(w.v.trim)})` : "",
      ),
    mutate: (v, amount) => ({
      ...v,
      amount: near(v.amount, amount * 0.3, 0, 2.5, 0.05),
      bits: maybe(amount * 0.3) ? pick([4, 6, 8, 16]) : v.bits,
    }),
  },
  {
    type: "stereo",
    title: "Stereo",
    group: "Effects",
    blurb: "Places a sound in the room, or opens it into two",
    hint: "Drag sideways. With a twin, one ear hears a changed copy.",
    w: 240,
    h: 138,
    inputs: audio,
    out: "sound",
    params: [
      { key: "place", label: "place", min: 0, max: 1, step: 0.01, mod: true, show: side },
      { key: "twin", label: "twin", options: ["none", ...Object.keys(mirrors)] },
      { key: "width", label: "width", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { place: 0.5, twin: "none", width: 0.8 },
    write: (w) =>
      more(
        w.input("in"),
        w.v.twin === "none"
          ? `.pan(${w.value("place")})`
          : `.juxBy(${num(w.v.width)}, ${mirrors[w.v.twin]})`,
      ),
    mutate: (v) => ({ ...v, place: near(v.place, 0.3, 0.1, 0.9), twin: pick(["none", ...Object.keys(mirrors)]) }),
  },
  {
    type: "lfo",
    title: "Wave",
    group: "Movement",
    blurb: "A slow hand that turns a knob for you",
    hint: "Pull the two lines to set how far it moves. Patch it up into a value.",
    w: 256,
    h: 116,
    inputs: [],
    out: "mod",
    params: [
      { key: "shape", label: "shape", options: ["sine", "tri", "saw", "square", "perlin"] },
      { key: "bars", label: "round", options: [0.25, 0.5, 1, 2, 4, 8, 16, 32], show: (v) => fraction(v) + (v > 1 ? " bars" : " bar") },
    ],
    defaults: { shape: "sine", bars: 4, low: 0.2, high: 0.8 },
    sweep: (v) => (low, high, log) => {
      const at = (u: number) => (log ? low * (high / low) ** u : low + (high - low) * u);
      const range = `${num(at(v.low))}, ${num(at(v.high))}`;
      return `${v.shape}.${log ? "rangex" : "range"}(${range})${slower(v.bars)}`;
    },
    mutate: (v, amount) => ({
      shape: maybe(amount * 0.4) ? pick(["sine", "tri", "saw", "perlin"]) : v.shape,
      bars: pick([1, 2, 4, 8]),
      low: near(v.low, amount * 0.2, 0, 0.45),
      high: near(v.high, amount * 0.2, 0.55, 1),
    }),
  },
  {
    type: "macro",
    title: "Macro",
    group: "Movement",
    blurb: "One knob for many things. Also on LIVE and MIDI",
    hint: "Drag up and down. Patch it into as many values as you like.",
    w: 168,
    h: 150,
    inputs: [],
    out: "mod",
    params: [],
    defaults: { value: 0.5 },
    sweep: () => (low, high, log) => `.${log ? "rangex" : "range"}(${num(low)}, ${num(high)})`,
  },
  {
    type: "code",
    title: "Code",
    group: "Custom",
    blurb: "Your own Strudel, patched in like anything else",
    hint: "Start with a dot to change what comes in, or write a pattern of its own.",
    w: 320,
    h: 150,
    inputs: thru,
    out: "same",
    produces: (v) => {
      const code = String(v.code).trim();
      return isSound(code) ? "sound" : code.startsWith(".") ? undefined : isNotes(code) ? "notes" : "rhythm";
    },
    params: [],
    defaults: { code: 'note("<d4 f4> a4 ~ c5")' },
    write: (w) => {
      const code = String(w.v.code).trim().replace(/;+$/, "");
      const pitched = /\b(note|freq)\s*\(|\.scale\s*\(/.test(code);
      const input = w.input("in");
      if (code.startsWith("."))
        return (
          input && {
            ...input,
            calls: [...input.calls, code],
            kind: isSound(code) ? "sound" : input.kind,
            pitched: input.pitched || pitched,
          }
        );
      if (!code) return input;
      return { head: code, calls: [], pitched, kind: isSound(code) ? "sound" : isNotes(code) ? "notes" : "rhythm" };
    },
  },
  {
    type: "mixer",
    title: "Mixer",
    group: "Output",
    blurb: "Where everything meets, section by section",
    hint: "Tap a square to rest a voice in that section. Tap a section name to go there.",
    w: 520,
    h: 0,
    inputs: [{ port: "in", label: "sound", kinds: ["sound"], many: true }],
    out: "none",
    params: [],
    defaults: {},
  },
];
export const modules: Record<string, Module> = Object.fromEntries(list.map((m) => [m.type, m]));
export const groups = ["Rhythm", "Melody", "Instruments", "Time", "Effects", "Movement", "Custom"];
export const catalog = list.filter((m) => m.type !== "mixer");

const rootNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function slower(bars: number) {
  return bars === 1 ? "" : bars > 1 ? `.slow(${num(bars)})` : `.fast(${num(1 / bars)})`;
}
function faster(by: number) {
  return by === 1 ? "" : `.fast(${num(by)})`;
}
export function fraction(v: number) {
  for (const d of [1, 2, 4, 8, 16]) if (Number.isInteger(v * d)) return d === 1 ? String(v) : v * d + "/" + d;
  return num(v);
}
export function hertz(v: number) {
  return v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + " kHz" : Math.round(v) + " Hz";
}
function side(v: number) {
  const n = Math.round((v - 0.5) * 200);
  return n ? (n < 0 ? "L " : "R ") + Math.abs(n) : "centre";
}
export const shown = (a: Param, v: any) => (a.show ? a.show(v) : typeof v === "number" ? num(v) : String(v));
