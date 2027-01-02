// What each module is, does and writes. Every module turns into ordinary
// Strudel, so what you read in the code panel is exactly what you hear.
import { CHORDS, extra, additions, normalize, chordRows, advanced, sequence, drum, sampleTail, curve, split, paceOf, swung } from "./expansion";
import { pictures } from "./pictures";
import { shaped } from "./lab/module";
import { settled } from "./world/module";
import { gives, grids, lengths, liveCode, takeCode } from "./world/play";
import { voiceCode } from "./sound/voice";
import { copper } from "./sound/presets";
import { answering, minded, ruled } from "./logic/rules";
import { counted, countOf, keptCode, rulesCode } from "./logic/engine";
import { PIECES, REST, STEPS, plainOrder, playedFrom } from "../flip/flips";
import { strung, tuned as strungUp } from "./sound/module";
import { PADS, STEPS as IN_A_BAR, firstKit, kitCode, padCode, tidyHits, type Kit } from "../sampler/kit";
import { dubCode, emptyDub, type Dub } from "../dub/dub";
import { geared, starter as firstMachine, wound } from "../motionlab/module";
import { firstRole, seated } from "../shared/role";
import { gatheringStarts, moments } from "../shared/gathering";
import { firstConduct, type Conduct } from "../shared/conduct";
import type { Key, Values } from "./graph";

export type Kind = "rhythm" | "notes" | "mod" | "sound" | "image";
export type Param = {
  key: string;
  label: string;
  /** The whole name, where there is room for it. */
  full?: string;
  min?: number;
  max?: number;
  step?: number;
  log?: boolean;
  /** May be moved by a modulation cable. */
  mod?: boolean;
  options?: (string | number)[];
  /** Goes round: after the last value comes the first. */
  round?: boolean;
  show?: (v: any) => string;
};
/** A pattern on its way to becoming code: a source and what is done to it. */
export type Line = {
  head: string;
  /** Semitones to add once the steps have become pitches, as code. */
  transpose?: string[];
  /** Counted in semitones and not in steps of the scale. */
  chromatic?: boolean;
  /** Melodies that count differently, for the instrument to resolve. */
  parts?: Line[];
  /** It has been through an instrument and has a pitch to move. */
  tuned?: boolean;
  calls: string[];
  kind: Kind;
  key?: Key;
  /** Already carries real pitches, so no scale is added later. */
  pitched?: boolean;
  /** Has a drum machine in it, so a pump can listen for the kick alone. */
  drums?: boolean;
  /** How hard each hit of a rhythm lands, as long as nothing has changed it. */
  force?: { of: string; code: string; /** And where between left and right. */ pan?: string };
  /** Silent hits that press the whole channel down. Written where it ends. */
  pumps?: string[];
};
export type Sweep = (low: number, high: number, log?: boolean) => string;
/** Turn a value into what Strudel wants, and say whether it moves in ratios. */
export type As = { to?: (v: number) => number; log?: boolean };
import { arpCalls, arpDefaults } from "./arp";
export type Writer = {
  /** The module itself, for what has to be told from others like it. */
  id?: string;
  scale:number[];
  arp?: {voices:number; size:number};
  v: Values;
  key: Key;
  input: (port: string) => Line | undefined;
  /** A parameter as code: its number, or the modulation patched into it. */
  value: (param: string, as?: As) => string;
  patched: (param: string) => boolean;
  /** Only these rows of a drum machine, and only when they strike. */
  rows?: number[];
  beat?: boolean;
  /** How long each section is, in bars. */
  sections?: number[];
  /** Set when the code is for this studio alone, where a world can be asked what it does. */
  live?: string;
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
  /** `only` is the module that fits, or those that do, where not every sound or picture does. */
  inputs: { port: string; label: string; kinds: Kind[]; many?: boolean; only?: string | string[] }[];
  out: Kind | "same" | "none";
  produces?: (v: Values) => Kind | undefined;
  params: Param[];
  defaults: Values;
  write?: (w: Writer) => Line | undefined;
  sweep?: (v: Values,trigger?:string) => Sweep;
  mutate?: (v: Values, amount: number) => Values;
};

/** Whether a socket that wants certain modules takes this one. */
export const wanted = (only: string | string[] | undefined, type?: string) => !only || (type !== undefined && [only].flat().includes(type));
/** What such a socket wants, in words. */
export const wants = (only: string | string[]) => (Array.isArray(only) ? "3D form" : modules[only].title);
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
const thru = [{ port: "in", label: "notes or sound", kinds: all, many: true }];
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
/** Which notes of a chord go on. */
export const takes = ["lowest", "middle", "highest", "all but lowest", "all but highest"];
/** The five sounds of a kit. The ones that are made and not recorded are tuned here. */
const drumVoice: Record<string, ((tune: number) => string)[]> = {
  synth: [
    (t) => `s("sbd")${t ? `.note(${num(29 + t)})` : ""}`,
    (t) => `s("pink").decay(0.13).sustain(0).hpf(${tuned(900, t)}).gain(0.7)`,
    (t) => `s("pink").decay(0.09).sustain(0).bpf(${tuned(1500, t)}).bpq(2)`,
    (t) => `s("white").decay(0.035).sustain(0).hpf(${tuned(8000, t)}).gain(0.4)`,
    (t) => `s("white").decay(0.2).sustain(0).hpf(${tuned(6500, t)}).gain(0.3)`,
  ],
  acoustic: ['s("bd")', 's("sd")', 's("cp")', 's("hh").gain(0.6)', 's("oh").gain(0.5)'].map((code) => () => code),
};
const tuned = (hz: number, t: number) => Math.round(Math.min(18000, hz * 2 ** (t / 12)));
/** Drums are chosen among a few that suit the row. A made sound is kept as "syn:tom". */
export const drumSounds: Record<string, string>[] = [
  { "syn:kick": "Synth kick", "syn:tom": "Synth tom", bd: "Bass drum", vcsl_bass_drum_2: "Concert bass drum", vcsl_bass_drum_3_legacy: "Big bass drum", vcsl_cajon: "Cajon", vcsl_frame_drum: "Frame drum", vcsl_tom_2_mallet: "Low tom" },
  { "syn:snare": "Synth snare", "syn:rim": "Synth rim", sd: "Snare", vcsl_snare_drum_modern_2: "Bright snare", vcsl_snare_drum_modern_3: "Tight snare", vcsl_snare_drum_rope_tension_low: "Rope snare", vcsl_legacy_snares_oldsnare: "Old snare", vcsl_slapstick: "Slapstick" },
  { "syn:clap": "Synth clap", "syn:rim": "Synth rim", cp: "Claps", vcsl_claps: "More claps", vcsl_claves: "Claves", vcsl_woodblock: "Woodblock", vcsl_bongos: "Bongos", vcsl_conga: "Conga", cb: "Cowbell" },
  { "syn:hat": "Synth hat", "syn:shaker": "Synth shaker", hh: "Hi-hat", shaker: "Shaker", vcsl_shaker_small: "Small shaker", vcsl_cabasa: "Cabasa", vcsl_tambourine_1: "Tambourine", vcsl_triangles: "Triangle" },
  { "syn:bell": "Synth bell", "syn:shaker": "Synth shaker", oh: "Open hi-hat", vcsl_hi_hat_cymbal: "Hi-hat cymbal", vcsl_suspended_cymbal_1: "Cymbal", vcsl_clash_cymbals_1: "Crash", vcsl_sleigh_bells: "Sleigh bells", vcsl_tambourine_2: "Tambourine" },
];
/** What a row sounds like, and whether its pitch is already in it. */
function rowSound(v: Values, i: number): { code: string; pitched: boolean } {
  const name = v["sample" + i] as string,
    made = name.startsWith("syn:") && Object.hasOwn(hits, name.slice(4)) && hits[name.slice(4)];
  if (made) {
    const code = made.code((as) => num((as.to ?? ((t: number) => t))(v.pitch[i])), num(made.length));
    return { code: code + (["kick", "tom"].includes(name.slice(4)) ? "" : `.gain(${i > 2 ? 0.4 : 0.6})`), pitched: true };
  }
  if (/^\w+$/.test(name)) return { code: `s("${name}")`, pitched: false };
  return { code: drumVoice[v.kit][i](v.kit === "synth" ? v.pitch[i] : 0), pitched: v.kit === "synth" };
}
/** One row as a rhythm for something else to play, with how hard each hit lands. */
function rowBeat(v: Values, i: number): Line {
  const length = v.lengths[i],
    row = v.rows[i].slice(0, length) as number[],
    plain = length === 16 && paceOf("drums", v) === 16 && !v.rotate[i] && ["chance", "roll"].every((k) => v[k].slice(i * 16, i * 16 + 16).every((x: number) => x === 1)),
    swing = swung(v.swing, paceOf("drums", v));
  const code = v.mute[i] || (v.solo.some(Boolean) && !v.solo[i]) || !row.some(Boolean) ? "" : plain ? `"${beats(row, () => "x")}"` : drum(v, i, '"x"', true);
  if (!code) return { head: "silence", calls: [], kind: "rhythm" };
  const hard = row.map((h) => (h ? h * v.volume[i] : 0)),
    struck = hard.filter((_, k) => row[k]),
    head = code + swing;
  const force = struck.every((h) => h === struck[0])
    ? num(struck[0])
    : `"${hard.map((h, k) => (row[k] ? num(h) : 1)).join(" ")}"${length === paceOf("drums", v) ? "" : `.slow(${length}/${paceOf("drums", v)})`}${v.rotate[i] ? `.late(${v.rotate[i]}/${paceOf("drums", v)})` : ""}`;
  return { head, calls: [], kind: "rhythm", ...(force === "1" ? {} : { force: { of: head, code: force } }) };
}
/** Hits from a drum machine keep how hard they were drawn. */
const dynamics = (rhythm?: Line) => (rhythm?.force && rhythm.force.of === rhythm.head && !rhythm.calls.length ? `.mul(velocity(${rhythm.force.code}))${rhythm.force.pan ? `.pan(${rhythm.force.pan})` : ""}` : "");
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
/** More of them, to be found under Edit. The names are those of strudel.cc. */
export const moreInstruments: Record<string, string> = {
  steinway: "grand piano",
  kawai: "bright grand piano",
  piano1: "digital piano",
  clavisynth: "clavi synth",
  sax: "tenor sax",
  sax_vib: "tenor sax, vibrato",
  saxello: "saxello",
  ocarina: "ocarina",
  ocarina_vib: "ocarina, vibrato",
  recorder_alto_sus: "alto recorder",
  recorder_tenor_sus: "tenor recorder",
  recorder_bass_sus: "bass recorder",
  harmonica: "harmonica",
  super64: "chromatic harmonica",
  organ_full: "chamber organ",
  organ_4inch: "small chamber organ",
  pipeorgan_loud: "loud pipe organ",
  psaltery_pluck: "plucked psaltery",
  psaltery_bow: "bowed psaltery",
  dantranh: "dan tranh",
  dantranh_tremolo: "dan tranh, tremolo",
  kalimba: "kalimba",
  kalimba3: "mbira",
  kalimba5: "nyunga nyunga",
  vibraphone: "hard vibraphone",
  vibraphone_bowed: "bowed vibraphone",
  xylophone_medium_pp: "xylophone",
  tubularbells2: "church bells",
  balafon_hard: "hard balafon",
};
/** One drum at a time. Tuned in semitones, all made by Strudel itself. */
const up = (hz: number) => ({ to: (t: number) => hz * 2 ** (t / 12), log: true });
export const hits: Record<string, { length: number; code: (tune: (as: As) => string, length: string) => string }> = {
  kick: { length: 0.5, code: (tune, d) => `s("sbd").note(${tune({ to: (t) => 29 + t })}).decay(${d})` },
  tom: { length: 0.35, code: (tune, d) => `s("sine").note(${tune({ to: (t) => 45 + t })}).penv(9).pattack(0.001).pdecay(0.07).psustain(0).panchor(0).decay(${d}).sustain(0)` },
  snare: { length: 0.14, code: (tune, d) => `s("pink").hpf(${tune(up(900))}).decay(${d}).sustain(0)` },
  clap: { length: 0.1, code: (tune, d) => `s("pink").bpf(${tune(up(1500))}).bpq(2).decay(${d}).sustain(0)` },
  rim: { length: 0.03, code: (tune, d) => `s("triangle").note(${tune({ to: (t) => 81 + t })}).fm(2).decay(${d}).sustain(0)` },
  bell: { length: 0.22, code: (tune, d) => `s("square").note(${tune({ to: (t) => 77 + t })}).fm(1.5).bpf(2600).decay(${d}).sustain(0)` },
  hat: { length: 0.04, code: (tune, d) => `s("white").hpf(${tune(up(8000))}).decay(${d}).sustain(0)` },
  shaker: { length: 0.07, code: (tune, d) => `s("white").bpf(${tune(up(5200))}).attack(0.02).decay(${d}).sustain(0)` },
};
/** The sound of a Drum module that plays a recording. */
const recorded = (v: Values) => (/^\w+$/.test(v.sound ?? "") ? (v.sound as string) : "");
/** Which row of the kit a drum is like, for the sounds that suit it. */
export const likeRow: Record<string, number> = { kick: 0, tom: 0, snare: 1, clap: 2, rim: 2, bell: 4, hat: 3, shaker: 3 };
export const drumName = (name: string) => drumSounds.map((row) => row[name]).find(Boolean) ?? name.replace(/^(own|vcsl)_/, "").replaceAll("_", " ");
/** The recording an Acoustic module plays. */
export const instrumentOf = (v: Values): string => (Object.hasOwn(moreInstruments, v.other ?? "") ? v.other : (instrumentNames[v.sound] ?? v.sound));
const plainId = (s: unknown) => String(s).replace(/\W/g, "");
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const seconds = (v: number) => (v < 1 ? Math.round(v * 1000) + "ms" : num(+v.toFixed(1)) + "s");
const waves: Record<string, string> = { sine: "sine", triangle: "tri", square: "sqr", sawtooth: "saw", supersaw: "super", noise: "noise" };
const strudelMode = (key: Key) => key.mode.replace(" ", ":");

/** Notes reach an instrument as scale degrees. Here they become pitches. */
function voice(w: Writer, ...calls: string[]): Line | undefined {
  const rhythm = w.input("rhythm");
  let line = w.input("in");
  if (!line && !rhythm) return;
  line ??= { head: 'n("0")', calls: [], kind: "notes" };
  const pitches = (l: Line) => {
    const key = l.key ?? w.key;
    return [
      l.pitched ? "" : `.scale("${key.root}${w.v.octave}:${l.chromatic ? "chromatic" : strudelMode(key)}")`,
      ...(l.transpose ?? []).map((t) => `.add(note(${t}))`),
    ];
  };
  return {
    head: line.parts ? "stack(\n  " + split(line).map((l) => inline(l) + pitches(l).join("")).join(",\n  ") + "\n)" : line.head,
    calls: [
      ...(line.parts ? [] : line.calls),
      ...(line.parts ? [] : pitches(line)),
      rhythm ? ".struct(" + inline(rhythm) + ")" + dynamics(rhythm) : "",
      calls.filter(Boolean).join(""),
    ].filter(Boolean),
    kind: "sound",
    tuned: true,
  };
}
export const inline = (line: Line) => line.head + line.calls.join("");
const isSound = (code: string) => /(^|[^\w])(s|sound)\s*\(/.test(code);
const isNotes = (code: string) => /(^|[^\w])(n|note|freq)\s*\(/.test(code);

const list: Module[] = [
  ...extra,
  ...pictures,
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
      { key: "pulses", label: "hits", min: 1, max: 24, step: 1, mod: true },
      { key: "steps", label: "steps", min: 2, max: 24, step: 1 },
      { key: "turn", label: "turn", min: 0, max: 23, step: 1 },
    ],
    defaults: { pulses: 5, steps: 8, turn: 0 },
    write: ({ v, patched, value }) => {
      const turn = v.turn % v.steps;
      // One count for each bar, so the circle is never redrawn halfway round.
      if (patched("pulses"))
        return {
          head: '"x"',
          calls: [`.euclidRot(${value("pulses", { to: (n) => Math.min(n, v.steps) })}.round().segment(1), ${v.steps}, ${turn})`],
          kind: "rhythm",
        };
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
      const v = normalize("drums", w.v);
      if (w.beat) return rowBeat(v, w.rows![0]);
      const voices = drumRows
        .map((_, i) => {
          if (w.rows && !w.rows.includes(i)) return "";
          const { code, pitched } = rowSound(v, i);
          if (
            v.lengths[i] !== 16 ||
            paceOf("drums", v) !== 16 ||
            v.rotate[i] ||
            v.solo.some(Boolean) ||
            v.mute[i] ||
            v["sample" + i] ||
            v.pan[i] !== 0.5 ||
            v.pitch[i] ||
            v.volume[i] !== 1 ||
            ["chance", "roll"].some((k) => v[k].slice(i * 16, i * 16 + 16).some((x: number) => x !== 1))
          )
            return drum(pitched ? { ...v, pitch: v.pitch.map(() => 0) } : v, i, code);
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
        head: !voices.length ? "silence" : voices.length === 1 ? voices[0] : "stack(\n  " + voices.join(",\n  ") + "\n)",
        calls: [],
        kind: "sound",
        drums: !w.rows || w.rows.length > 1,
      };
      return more(
        line,
        swung(w.v.swing, paceOf("drums", v)),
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
    hint: "Draw across the grid, tap a note to rest. Below: drag for how hard a step lands, tap to hold the note before it.",
    w: 336,
    h: 200,
    inputs: [],
    out: "notes",
    params: [
      { key: "length", label: "steps", min: 2, max: 64, step: 1 },
      { key: "bars", label: "bars", options: [0.25, 0.5, 1, 2, 4, 8] },
    ],
    defaults: {
      length: 8,
      bars: 1,
      notes: [0, null, 2, 4, null, 7, 4, 2, 0, null, 2, 4, null, 7, 4, 2],
      holds: Array(16).fill(0),
      force: Array(16).fill(1),
    },
    write: ({ v: raw, scale }) => {
      const v = normalize("steps", raw);
      if (
        v.register ||
        ["poly", "shift", "slide"].some((k) => v[k].some(Boolean)) ||
        ["gate", "chance", "roll"].some((k) => v[k].some((x: number) => x !== 1))
      )
        return { head: sequence(v, scale, tied(v)), calls: [timed(v)].filter(Boolean), kind: "notes" };
      const held = tied(v),
        force = v.force.slice(0, v.length) as number[],
        sounding = force.filter((_, i) => !held[i] && v.notes[i] !== null);
      return {
        head:
          'n("' +
          v.notes
            .slice(0, v.length)
            .map((d: number | null, i: number) => (held[i] ? "_" : d === null ? "~" : d))
            .join(" ") +
          '")',
        calls: [(sounding.some((f) => f !== 1) ? `.velocity("${force.map(num).join(" ")}")` : "") + timed(v)].filter(Boolean),
        kind: "notes",
      };
    },
    mutate: (v, amount) => ({
      ...v,
      notes: v.notes.map((d: number | null, i: number) => {
        if (!maybe(amount * 0.45)) return d;
        if (d === null) return pick([0, 2, 4, 7]);
        if (i && maybe(0.25)) return null;
        return Math.max(0, Math.min(12, d + pick([-2, -1, 1, 2])));
      }),
      holds: v.holds.map((h: number, i: number) => (i && maybe(amount * 0.12) ? 1 - h : h)),
      force: v.force.map((f: number) => (maybe(amount * 0.25) ? pick([0.4, 0.6, 0.8, 1]) : f)),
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
      { key: "count", label: "chords", min: 1, max: CHORDS, step: 1 },
      { key: "voices", label: "notes", min: 2, max: 5, step: 1 },
      { key: "bars", label: "bars each", options: [0.5, 1, 2, 4] },
    ],
    defaults: { count: 4, voices: 3, bars: 1, chords: [0, 5, 2, 6, 0, 3, 4, 4, ...Array(CHORDS - 8).fill(0)] },
    write: ({ v, scale }) =>
      advanced(v)
        ? {
            head:
              "timeCat(" +
              chordRows(v, scale)
                .map((ns, i) => "[" + v.duration[i] + ',n("[' + ns.join(",") + ']")]')
                .join(",") +
              ")",
            calls: [".slow(" + v.duration.slice(0, v.count).reduce((a: number, b: number) => a + b, 0) * v.bars + ")"],
            kind: "notes",
            chromatic: true,
          }
        : {
            head:
              'n("<' +
              v.chords
                .slice(0, v.count)
                .map((d: number) => "[" + Array.from({ length: v.voices }, (_, i) => d + i * 2).join(",") + "]")
                .join(" ") +
              '>")',
            calls: [slower(v.bars)].filter(Boolean),
            kind: "notes",
          },
    mutate: (v, amount) => ({
      ...v,
      chords: v.chords.map((d: number, i: number) => (i && maybe(amount * 0.7) ? pick([0, 2, 3, 4, 5, 6].filter((n) => n !== d)) : d)),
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
    hint: "Connect Chords. Choose a direction or draw notes. Tap a lit note for a rest. Drag VEL for accents.",
    w: 400,
    h: 284,
    inputs: tune,
    out: "notes",
    params: [
      { key: "length", label: "steps", min: 1, max: 32, step: 1 },
      { key: "rate", label: "per bar", options: [1, 2, 3, 4] },
      { key: "octaves", label: "octaves", options: [1,2,3,4] },
      { key: "gate", label: "gate", min: 0.1, max: 1, step: 0.05, show: percent },
      { key: "swing", label: "swing", min: 0, max: 0.5, step: 0.01, show: percent },
    ],
    defaults: arpDefaults,
    write(w) {
      const line = w.input("in");
      if (!line) return;
      const calls = arpCalls(w.v, w.arp?.voices ?? 3, line.pitched || line.chromatic ? 12 : (w.arp?.size ?? 7), line.pitched);
      return { ...line, calls: [...line.calls, ...calls] };
    },
    mutate: (v, amount) => maybe(amount) ? { ...v, direction: "Shuffle", seed: Math.floor(Math.random()*1e9) } : v,
  },
  {
    type: "voice",
    title: "One voice",
    called: (v) => (v.take === "lowest" ? "Lowest note" : v.take === "highest" ? "Highest note" : v.take === "middle" ? "Middle notes" : capital(v.take)),
    group: "Melody",
    blurb: "Takes one note out of each chord, or everything but that one",
    hint: "Tap a line to choose. Connect Chords, and give the bass and the top a sound of their own.",
    w: 240,
    h: 124,
    inputs: tune,
    out: "notes",
    params: [{ key: "take", label: "takes", options: takes }],
    defaults: { take: "lowest" },
    write: (w) => {
      const line = w.input("in");
      // Notes that begin together are one chord, whatever they are written as.
      const keep = { lowest: "i === 0", highest: "i === all.length - 1", middle: "all.length < 3 || (i > 0 && i < all.length - 1)", "all but lowest": "i > 0", "all but highest": "i < all.length - 1" }[w.v.take as string];
      return more(
        line,
        `.withHaps(haps => { const high = v => { const n = v?.note ?? v?.n ?? v; return isNaN(n) ? noteToMidi(n) : +n }; return haps.filter(h => { const all = [...new Set(haps.filter(o => o.whole && h.whole && +o.whole.begin === +h.whole.begin).map(o => high(o.value)))].sort((a, b) => a - b), i = all.indexOf(high(h.value)); return ${keep} }) })`,
      );
    },
    mutate: (v) => ({ ...v, take: pick(takes) }),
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
      { key: "keep", label: "keep", min: 0, max: 1, step: 0.01, mod: true, show: percent },
      { key: "seed", label: "seed", min: 0, max: 99, step: 1 },
    ],
    defaults: { keep: 0.6, seed: 0 },
    write: (w) => {
      const v = w.v;
      if (v.action || v.field?.some((x: number) => x !== 1)) {
        const line = w.input("in");
        const prob =
          (w.patched("keep") ? w.value("keep") + ".segment(16)" : "pure(" + w.value("keep") + ")") +
          '.mul("' +
          v.field.map(Number).join(" ") +
          '").slow(' +
          v.span +
          ")";
        const fn = [
          "",
          "x.ply(2)",
          "x.add(n(" + (line?.chromatic ? 12 : w.scale.length) + "))",
          "x.mul(velocity(0.45))",
          "x.late(1/16)",
          "x.rev()",
        ][v.action];
        return more(
          line,
          fn ? ".sometimesBy(" + prob + ",x=>" + fn + ")" : ".degradeBy(" + prob + ".mul(-1).add(1))",
          v.seed ? ".seed(" + v.seed + ")" : "",
        );
      }
      return more(
        w.input("in"),
        w.patched("keep")
          ? `.degradeBy(${w.value("keep", { to: (v) => 1 - v })}.segment(8))`
          : w.v.keep < 1
            ? `.degradeBy(${num(1 - w.v.keep)})`
            : "",
        (w.patched("keep") || w.v.keep < 1) && w.v.seed ? `.seed(${w.v.seed})` : "",
      );
    },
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
      { key: "wave", label: "wave", options: ["sine", "triangle", "square", "sawtooth", "supersaw", "noise"], show: (v) => waves[v] },
      { key: "octave", label: "octave", min: 1, max: 7, step: 1 },
      { key: "fm", label: "metal", min: 0, max: 8, step: 0.1, mod: true },
      { key: "attack", label: "attack", min: 0.001, max: 2, step: 0.001, log: true, mod: true, show: seconds },
      { key: "release", label: "release", min: 0.01, max: 4, step: 0.001, log: true, mod: true, show: seconds },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { wave: "triangle", octave: 4, fm: 0, level: 0.4, attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.2 },
    write: (w) => {
      const v = w.v;
      return voice(
        w,
        `.s("${v.wave === "noise" ? "white" : v.wave}")`,
        w.patched("fm") || v.fm ? `.fm(${w.value("fm")})` : "",
        `.attack(${w.value("attack")}).decay(${num(v.decay)}).sustain(${num(v.sustain)}).release(${w.value("release")})`,
        `.gain(${w.value("level")})`,
      );
    },
    mutate: (v, amount) => ({
      ...v,
      wave: v.wave !== "noise" && maybe(amount * 0.4) ? pick(["sine", "triangle", "square", "sawtooth", "supersaw"]) : v.wave,
      fm: maybe(amount * 0.4) ? pick([0, 0, 0.5, 1, 2, 3]) : v.fm,
      decay: near(v.decay, amount * 0.25, 0.03, 1.5),
      sustain: near(v.sustain, amount * 0.4, 0, 1),
      release: near(v.release, amount * 0.2, 0.02, 2),
    }),
  },
  {
    type: "tone",
    title: "Sound Lab",
    called: (v) => v.voice.name,
    group: "Instruments",
    blurb: "An instrument of your own: two waves, a filter and knobs that turn many things",
    hint: "Open Lab to shape it. The knobs below are the ones it brings out. Drag up to open the filter, sideways to blend its two waves.",
    w: 304,
    h: 172,
    inputs: [
      { port: "in", label: "notes", kinds: ["notes"], many: true },
      { port: "rhythm", label: "rhythm", kinds: ["rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "octave", label: "octave", min: 1, max: 7, step: 1 },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: strung({ voice: copper(), octave: 3 }),
    write: (w) => {
      const line = voice(w);
      return line && { ...line, calls: [...line.calls, ...voiceCode(w.v.voice, w)] };
    },
  },
  {
    type: "rules",
    title: "Logic Lab",
    called: (v) => v.rules.name,
    group: "Melody",
    blurb: "Listens to one part, remembers it, and decides how another answers",
    hint: "Patch a phrase into it, the chords it plays over and something to listen to. Each square is a bar. Tap one to see why it was chosen.",
    w: 448,
    h: 196,
    inputs: [
      { port: "in", label: "phrase", kinds: ["notes"], many: true },
      { port: "heard", label: "listens to", kinds: ["rhythm", "sound", "notes"], many: true },
      { port: "chords", label: "chords", kinds: ["notes"] },
    ],
    out: "notes",
    params: [
      { key: "control", label: "control", min: 0, max: 1, step: 0.01, mod: true, show: percent },
      { key: "seed", label: "dice", min: 0, max: 999, step: 1 },
    ],
    defaults: minded({ rules: answering(), seed: 1 }),
    write: (w) => {
      const phrase = w.input("in"),
        heard = w.input("heard"),
        chords = w.input("chords"),
        key = phrase?.key ?? chords?.key ?? w.key,
        count = counted(phrase, chords, w.key);
      return {
        head: rulesCode(w.v, {
          phrase: phrase && inline(phrase), heard: heard && inline(heard), chords: chords && inline(chords), control: w.value("control"),
          parts: w.sections ?? [4], count, phraseCount: countOf(phrase), chordCount: countOf(chords), scale: w.scale, root: rootNames.indexOf(key.root),
        }),
        calls: [],
        kind: "notes",
        key,
        ...(phrase?.transpose ? { transpose: phrase.transpose } : {}),
        ...(count === "pitch" ? { pitched: true } : count === "semitones" ? { chromatic: true } : {}),
      };
    },
    mutate: (v) => ({ ...v, seed: Math.floor(Math.random() * 1000) }),
  },
  {
    type: "motionlab",
    title: "Motion Lab",
    called: (v) => v.machine.name,
    group: "Rhythm",
    blurb: "A sequencer you build yourself: draw paths, set things moving, and decide what plays",
    hint: "Tap Open Lab to see inside and change it. Drag from an output on the right to an instrument, a drum or a value.",
    w: 304,
    h: 196,
    inputs: [],
    out: "same",
    produces: (v) => (v.machine.outs[0]?.kind === "hits" ? "rhythm" : v.machine.outs[0]?.kind === "level" ? "mod" : "notes"),
    params: [],
    defaults: wound({ machine: firstMachine() }),
  },
  {
    type: "role",
    title: "Player",
    called: (v) => v.role.name,
    group: "People",
    blurb: "Somebody with a telephone: their hands as values, hits and notes",
    hint: "Tap Open Role to decide what they see and do. Drag from an output on the right to anything that can be played or moved.",
    w: 264,
    h: 148,
    inputs: [],
    out: "same",
    produces: () => "mod",
    params: [],
    defaults: { role: firstRole() },
  },
  {
    type: "gathering",
    title: "Gathering",
    group: "People",
    blurb: "What players are to each other: how far apart, whether they agree, whether all hold still",
    hint: "Connect the players on the left. Distance and agreement move things, and a moment opens something for as long as it lasts.",
    w: 264,
    h: 246,
    inputs: [{ port: "people", label: "players", kinds: ["mod"], many: true, only: "role" }],
    out: "same",
    produces: () => "mod",
    params: [
      { key: "when", label: "opens", full: "The moment", options: Object.keys(moments), show: (v) => moments[v as keyof typeof moments] },
      { key: "many", label: "at least", full: "At least so many", min: 1, max: 16, step: 1, show: (v) => `${v} ${v === 1 ? "player" : "players"}` },
      { key: "near", label: "how near", full: "How near counts", min: 0.02, max: 1, step: 0.01, show: (v) => Math.round(v * 100) + "%" },
      { key: "long", label: "for", full: "For how long", min: 0, max: 8, step: 0.1, show: (v) => v.toFixed(1) + " s" },
      { key: "calm", label: "calms", full: "Settles in", min: 0, max: 4, step: 0.05, show: (v) => v.toFixed(2) + " s" },
    ],
    defaults: gatheringStarts,
  },
  {
    type: "conduct",
    title: "Conduct",
    group: "People",
    blurb: "A few large controls for the one who leads, with a safe range and a way home",
    hint: "Connect each control to what it should change. They are played under Conduct on the stage.",
    w: 264,
    h: 148,
    inputs: [],
    out: "same",
    produces: () => "mod",
    params: [],
    defaults: { conduct: firstConduct() },
  },
  {
    type: "kept",
    title: "Kept phrase",
    group: "Melody",
    blurb: "Notes that were kept from Logic Lab, to edit and play without it",
    hint: "Tap to add a note or to take one away. Drag a note to move it, or its right end to make it longer.",
    w: 400,
    h: 188,
    inputs: [],
    out: "notes",
    params: [
      { key: "bars", label: "bars", options: [1, 2, 4, 8, 12, 16, 24, 32] },
      { key: "grid", label: "grid", options: ["1/8", "1/12", "1/16", "1/32"] },
    ],
    defaults: { bars: 8, grid: "1/16", steps: "scale", notes: [] },
    write: ({ v }) => ({
      head: keptCode(v.notes.filter((n: number[]) => n[0] < v.bars), v.bars, v.steps === "pitch" ? "note" : "n"),
      calls: [],
      kind: "notes",
      ...(v.steps === "pitch" ? { pitched: true } : v.steps === "semitones" ? { chromatic: true } : {}),
    }),
  },
  {
    type: "sampler",
    title: "Acoustic",
    called: (v) => capital(moreInstruments[v.other] ?? v.sound),
    group: "Instruments",
    blurb: "Recorded instruments, from marimba to wine glass",
    hint: "Drag sideways for another instrument. Edit has many more.",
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
      { key: "ring", label: "ring", min: 0.2, max: 8, step: 0.1, mod: true, show: (v) => "×" + num(v) },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { sound: "fm piano", octave: 4, ring: 4, level: 0.7 },
    write: (w) =>
      voice(
        w,
        `.s("${instrumentOf(w.v)}").mul(clip(${w.value("ring")}))${w.v.start && !w.v.slices ? ".begin(" + w.v.start + ")" : ""}${w.v.speed !== 1 ? ".speed(" + w.v.speed + ")" : ""}${sampleTail(w.v)}`,
        `.gain(${w.value("level")})`,
      ),
    mutate: (v) => ({ ...v, sound: pick(Object.keys(instrumentNames)), other: "" }),
  },
  {
    type: "drum",
    title: "Drum",
    called: (v) => capital(recorded(v) ? drumName(v.sound) : v.voice),
    group: "Instruments",
    blurb: "One drum that plays any rhythm you patch into it",
    hint: "Drag sideways to tune it, up to let it ring. Tap for another drum. Edit has recorded ones.",
    w: 240,
    h: 132,
    inputs: [{ port: "rhythm", label: "rhythm", kinds: ["rhythm"], many: true }],
    out: "sound",
    params: [
      { key: "voice", label: "drum", options: Object.keys(hits) },
      { key: "tune", label: "tune", min: -12, max: 12, step: 1, mod: true, show: signed },
      { key: "length", label: "length", min: 0.2, max: 4, step: 0.05, log: true, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { voice: "kick", sound: "", tune: 0, length: 1, level: 0.8 },
    write: (w) => {
      const rhythm = w.input("rhythm"),
        hit = hits[w.v.voice];
      if (!rhythm) return;
      const sound = recorded(w.v);
      if (sound)
        return {
          head: `s("${sound}")`,
          calls: [
            `.struct(${inline(rhythm)})` + dynamics(rhythm),
            (w.patched("tune") || w.v.tune ? `.speed(${w.value("tune", up(1))})` : "") +
              // Left alone a recording rings for as long as it is.
              (w.patched("length") || w.v.length !== 1 ? `.decay(${w.value("length", { to: (v) => v * 0.25, log: true })}).sustain(0)` : "") +
              `.gain(${w.value("level")})`,
          ],
          kind: "sound",
        };
      const [head, ...rest] = hit.code((as) => w.value("tune", as), w.value("length", { to: (v) => v * hit.length, log: true })).split(/(?<=^s\("\w+"\))/);
      return {
        head,
        calls: [`.struct(${inline(rhythm)})` + dynamics(rhythm), rest.join("") + `.gain(${w.value("level")})`],
        kind: "sound",
      };
    },
    mutate: (v, amount) => ({
      ...v,
      tune: Math.round(near(v.tune, amount * 0.3, -12, 12, 1)),
      length: near(v.length, amount * 0.25, 0.3, 3, 0.05),
    }),
  },
  {
    type: "pick",
    title: "One drum",
    called: (v) => v.row[0].toUpperCase() + v.row.slice(1),
    group: "Instruments",
    blurb: "Takes one drum out of Drums, for effects of its own",
    hint: "Tap the drum to take out. It leaves the kit while this plays, and comes back if you bypass it.",
    w: 224,
    h: 124,
    inputs: [{ port: "in", label: "drums", kinds: ["sound"], only: "drums" }],
    out: "sound",
    params: [{ key: "row", label: "drum", options: drumRows }],
    defaults: { row: "kick" },
    write: (w) => w.input("in"),
  },
  {
    type: "trigger",
    title: "Trigger",
    called: (v) => v.row[0].toUpperCase() + v.row.slice(1) + " trigger",
    group: "Rhythm",
    blurb: "One drum's hits from Drums, for a synth to play instead",
    hint: "Tap the drum to follow. Connect it to rhythm on any instrument, which then plays that drum in the kit.",
    w: 224,
    h: 124,
    inputs: [{ port: "in", label: "drums", kinds: ["sound"], only: "drums" }],
    out: "rhythm",
    params: [{ key: "row", label: "drum", options: drumRows }],
    defaults: { row: "kick" },
    write: (w) => w.input("in"),
  },
  {
    type: "landings",
    title: "Landings",
    called: (v) => (v.from === "take" ? "Take" : "Landings"),
    group: "Rhythm",
    blurb: "What falls in a World plays an instrument, and becomes a pattern you can keep",
    hint: "Patch a World into it, and connect it to an instrument. Record keeps the next bars as a pattern. In a take, tap to add or remove a hit and drag to move it.",
    w: 304,
    h: 172,
    inputs: [{ port: "world", label: "world", kinds: ["image"], only: "vWorld" }],
    out: "same",
    produces: (v) => (v.gives === "hits" ? "rhythm" : "notes"),
    params: [
      { key: "gives", label: "plays", options: gives },
      { key: "grid", label: "in time", options: grids },
      { key: "least", label: "force", full: "from force", min: 0, max: 0.95, step: 0.01, show: percent },
      { key: "rest", label: "apart", full: "at least apart", min: 0, max: 1, step: 0.01, show: seconds },
      { key: "wide", label: "wide", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { from: "live", source: "", gives: "hits", grid: "1/16", least: 0.05, rest: 0.05, wide: 0.6, low: -1.5, high: 1.5, steps: 9, bars: 4, take: [] },
    write: ({ v, live }) => {
      const kind: Kind = v.gives === "hits" ? "rhythm" : "notes";
      if (v.from === "take") {
        const { head, force, pan } = takeCode(v);
        return { head, calls: [], kind, ...(force ? { force: { of: head, code: force, pan } } : {}) };
      }
      // Nobody knows beforehand when something will land, so on paper it is silent.
      if (!live) return { head: "silence /* played by what lands, live. Record a take to keep it */", calls: [], kind };
      const ask = (key: string) => liveCode(live, key);
      if (kind === "notes") return { head: `n(${ask("n")}).velocity(${ask("velocity")}).pan(${ask("pan")})`, calls: [], kind };
      return { head: ask("x"), calls: [], kind, force: { of: ask("x"), code: ask("velocity"), pan: ask("pan") } };
    },
  },
  {
    type: "own",
    title: "Sample",
    called: (v) => (v.sound ? v.sound.replace(/^own_/, "").replaceAll("_", " ") : "Sample"),
    group: "Instruments",
    blurb: "Your own recording, from a file on this device",
    hint: "Drag sideways to choose where it starts. Drop a sound file anywhere on the patch to add one.",
    w: 288,
    h: 154,
    inputs: [
      { port: "in", label: "notes", kinds: ["notes"], many: true },
      { port: "rhythm", label: "rhythm", kinds: ["rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "bars", label: "plays", options: [0, 1, 2, 4, 8, 12, 16, 24, 32], show: (v) => (v ? v + (v === 1 ? " bar" : " bars") : "once") },
      { key: "octave", label: "octave", min: 0, max: 5, step: 1 },
      { key: "start", label: "start", min: 0, max: 0.95, step: 0.01, mod: true, show: percent },
      { key: "speed", label: "speed", min: 0.25, max: 4, step: 0.05, log: true, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { sound: "", bars: 0, octave: 2, start: 0, speed: 1, level: 0.8 },
    write: (w) => {
      // The name becomes code, so nothing but a plain name is let through.
      if (!/^\w+$/.test(w.v.sound)) return;
      const notes = w.input("in"),
        rhythm = w.input("rhythm");
      const tail = [!w.v.slices && (w.patched("start") || w.v.start) ? `.begin(${w.value("start")})` : "", `.gain(${w.value("level")})`];
      tail.push(sampleTail(w.v));
      const speed = w.patched("speed") || w.v.speed !== 1 ? `.speed(${w.value("speed")})` : "";
      if (notes) return voice(w, `.s("${w.v.sound}")`, speed, ...tail);
      return {
        head: `s("${w.v.sound}")`,
        // Alone it is a loop, stretched to a number of bars. A rhythm cuts it.
        calls: rhythm
          ? [`.struct(${inline(rhythm)})${dynamics(rhythm)}`, speed + tail.join("")]
          : [w.v.bars ? `.loopAt(${w.v.bars})` + (speed ? `.mul(speed(${w.value("speed")}))` : "") : speed, tail.join("")].filter(Boolean),
        kind: "sound",
      };
    },
    mutate: (v, amount) => ({ ...v, start: near(v.start, amount * 0.3, 0, 0.9) }),
  },
  {
    type: "dub",
    title: "Dub",
    group: "Instruments",
    blurb: "Sing or play over the song, in as many takes as you like",
    hint: "What you have sung over the song. Open Dub to record, and to choose between the takes.",
    w: 384,
    h: 132,
    inputs: [],
    out: "sound",
    params: [{ key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent }],
    defaults: { dub: emptyDub(), level: 0.8 },
    write: (w) => {
      const parts = dubCode(w.v.dub as Dub);
      return { head: !parts.length ? "silence" : parts.length === 1 ? parts[0] : "stack(\n  " + parts.join(",\n  ") + "\n)", calls: [`.mul(gain(${w.value("level")}))`], kind: "sound" };
    },
  },
  {
    type: "pads",
    title: "Sampler",
    group: "Instruments",
    blurb: "Sixteen pads with any sounds, to play, record, cut up and sequence",
    hint: "Tap a pad to hear it, and the grid to put a hit in. Open Sampler for everything else.",
    w: 384,
    h: 214,
    inputs: [
      { port: "in", label: "notes", kinds: ["notes"], many: true },
      { port: "rhythm", label: "rhythm", kinds: ["rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "lead", label: "pad", full: "the pad that cables play", options: Array.from({ length: PADS }, (_, i) => i + 1) },
      { key: "octave", label: "octave", min: 1, max: 7, step: 1 },
      { key: "tune", label: "tune", min: -12, max: 12, step: 1, mod: true, show: signed },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { kit: firstKit(), lead: 1, octave: 4, tune: 0, level: 0.8 },
    write: (w) => {
      const kit = w.v.kit as Kit,
        by = plainId(w.id ?? "pads"),
        parts = kitCode(kit, by),
        i = Math.round(w.v.lead) - 1,
        p = kit.pads[i],
        rhythm = w.input("rhythm");
      // What is patched in plays one pad, beside what the sampler plays by itself.
      if (p?.sound && !p.mute) {
        if (w.input("in")) {
          const by_ = 36 + p.tune - p.root,
            line = voice(w, by_ ? `.add(note(${num(by_)}))` : "", padCode(p, i, by));
          if (line) parts.push(inline(line));
        } else if (rhythm) parts.push(`note(${num(36 + p.tune)}).struct(${inline(rhythm)})${dynamics(rhythm)}${padCode(p, i, by)}`);
      }
      const line: Line = { head: !parts.length ? "silence" : parts.length === 1 ? parts[0] : "stack(\n  " + parts.join(",\n  ") + "\n)", calls: [], kind: "sound" };
      return more(line, w.patched("tune") || w.v.tune ? `.add(note(${w.value("tune")}))` : "", `.mul(gain(${w.value("level")}))`);
    },
    // Another beat on the same pads. How they sound is not known here, so their order decides.
    mutate: (v, amount) => {
      const kit = v.kit as Kit,
        on = kit.hits.filter(() => !maybe(amount * 0.35)),
        free = kit.pads.flatMap((p, i) => (p.sound ? [i] : []));
      for (let k = 0; k < Math.round(amount * 6) && free.length; k++) on.push({ at: Math.floor(Math.random() * kit.bars * IN_A_BAR), pad: pick(free), force: pick([0.5, 0.7, 1]), long: 1, up: 0 });
      return { ...v, kit: { ...kit, hits: tidyHits(on, kit.bars) } };
    },
  },
  {
    type: "chop",
    title: "Chop",
    called: (v) => (v.sound ? v.sound.replace(/^own_/, "").replaceAll("_", " ") : "Chop"),
    group: "Instruments",
    blurb: "A loop cut into 16 pieces, played in another order",
    hint: "Drag a step up or down to choose its piece. Tap it for a rest. Open Edit to play pieces backwards or in rolls.",
    w: 352,
    h: 200,
    inputs: [],
    out: "sound",
    params: [
      { key: "bars", label: "the loop is", options: [1, 2, 4], show: (v) => v + (v === 1 ? " bar" : " bars") },
      { key: "length", label: "steps", options: [16, 32] },
      { key: "tune", label: "tune", min: -12, max: 12, step: 1, show: (v) => (v > 0 ? "+" : "") + v },
      { key: "ring", label: "length", min: 0.1, max: 1, step: 0.01, mod: true, show: percent },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { sound: "", bars: 2, length: 32, tune: 0, ring: 1, level: 0.8, ...plainOrder() },
    write: (w) => {
      if (!/^\w+$/.test(w.v.sound)) return;
      const whole = (v: number, low: number, high: number) => Math.max(low, Math.min(high, Math.round(v) || 0)),
        order = (w.v.order as number[]).map((v) => whole(v, REST, PIECES - 1)),
        turn = (w.v.turn as number[]).map((v) => whole(v, 0, 3)),
        bars = playedFrom(order, turn, w.v.bars, w.v.length);
      if (!bars.flat().length) return;
      // What follows on in the recording is one piece, so a loop that is left alone is not cut at all.
      const code = (say: (p: (typeof bars)[number][number]) => string) =>
        `"<${bars
          .map((bar) => {
            const out: string[] = [],
              small = w.v.bars / PIECES / 4,
              // Counted in the largest step that everything in this bar fits.
              fits = [16, 8, 4, 2].find((k) => bar.every((p) => [p.at, p.long].every((t) => Math.round(t / small) % k === 0)) && Math.round(1 / small) % k === 0) ?? 1,
              unit = small * fits;
            let at = 0;
            const held = (long: number) => (Math.round(long / unit) === 1 ? "" : "@" + Math.round(long / unit));
            for (const p of bar) {
              if (p.at - at > 1e-6) out.push("~" + held(p.at - at));
              out.push(say(p) + held(p.long));
              at = p.at + p.long;
            }
            if (1 - at > 1e-6) out.push("~" + held(1 - at));
            return `[${out.join(" ")}]`;
          })
          .join(" ")}>"`;
      const flat = bars.flat(),
        back = flat.some((p) => p.back),
        up = 2 ** (w.v.tune / 12),
        // A piece that is played backwards is found from the other end.
        of = (v: number) => String(+v.toFixed(6));
      return {
        head: `begin(${code((p) => of(p.back ? 1 - p.to : p.from))})`,
        calls: [
          `.end(${code((p) => of(p.back ? 1 - p.from : p.to))})`,
          `.s("${w.v.sound}").fit()` + (back ? `.mul(speed(${code((p) => of(p.back ? -up : up))}))` : up !== 1 ? `.mul(speed(${of(up)}))` : ""),
          `.clip(${w.value("ring")}).release(0.006).gain(${w.value("level")})`,
        ],
        kind: "sound",
      };
    },
    mutate: (v, amount) => ({ ...v, order: v.order.map((s: number) => (s >= 0 && Math.random() < amount * 0.5 ? (s + 2 * Math.floor(Math.random() * 8)) % PIECES : s)) }),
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
      { key: "snap", label: "snap", min: 0, max: 6, step: 0.25, mod: true },
    ],
    defaults: { shape: "low", cutoff: 1200, bite: 4, snap: 0 },
    write: (w) => {
      const f = ({ low: "lp", band: "bp", high: "hp" } as Record<string, string>)[w.v.shape];
      return more(
        w.input("in"),
        `.FX(steady({}).${f}f(${w.value("cutoff")})`,
        w.patched("bite") || w.v.bite ? `.${f}q(${w.value("bite")})` : "",
        w.patched("snap") || w.v.snap ? `.${f}env(${w.value("snap")}).${f}decay(0.16).${f}sustain(0)` : "",
        ")",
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
      { key: "time", label: "time", options: [1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2], mod: true, show: fraction },
      { key: "repeats", label: "repeats", min: 0.05, max: 0.9, step: 0.01, mod: true, show: percent },
      { key: "amount", label: "amount", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { time: 3 / 16, repeats: 0.5, amount: 0.4 },
    write: (w) =>
      more(
        w.input("in"),
        `.delay(${w.value("amount")}).delaysync(${w.patched("time") ? w.value("time") : fraction(w.v.time)}).delayfeedback(${w.value("repeats")})`,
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
      { key: "bits", label: "bits", min: 2, max: 16, step: 1, mod: true, show: (v) => (v === 16 ? "clean" : String(v)) },
      { key: "trim", label: "out", min: 0.1, max: 1, step: 0.01, show: percent },
    ],
    defaults: { amount: 1, bits: 16, trim: 0.5 },
    write: (w) =>
      more(
        w.input("in"),
        w.patched("bits") || w.v.bits < 16 ? `.crush(${w.value("bits")})` : "",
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
          : `.juxBy(${num(w.v.width)}, ${mirrors[w.v.twin]})` +
              (w.patched("place") || w.v.place !== 0.5
                ? `.add(pan(pure(${w.value("place")}).sub(0.5))).withValue(v=>({...v,pan:Math.max(0,Math.min(1,v.pan))}))`
                : ""),
      ),
    mutate: (v) => ({ ...v, place: near(v.place, 0.3, 0.1, 0.9), twin: pick(["none", ...Object.keys(mirrors)]) }),
  },
  {
    type: "pump",
    title: "Pump",
    group: "Effects",
    blurb: "The kick pushes everything in this chain down",
    hint: "Drag up to push harder, sideways for how slowly it comes back.",
    w: 256,
    h: 132,
    inputs: [
      { port: "in", label: "sound", kinds: ["sound"], many: true },
      { port: "key", label: "pushed by", kinds: ["sound", "rhythm"] },
    ],
    out: "sound",
    params: [
      { key: "push", label: "push", min: 0, max: 1, step: 0.01, mod: true, show: percent },
      { key: "back", label: "back in", min: 0.03, max: 1.5, step: 0.01, log: true, mod: true, show: seconds },
    ],
    defaults: { push: 0.8, back: 0.25 },
    write: (w) => {
      const line = w.input("in"),
        key = w.input("key");
      if (!line) return;
      const by = !key ? '"x*4"' : inline(key) + (key.drums ? `.filterValues(v => v.s === "sbd" || v.s === "bd")` : "");
      const hit = `s("sbd").struct(${by}).gain(0)\n  .duckdepth(${w.value("push")}).duckattack(${w.value("back")})`;
      return { ...line, pumps: [...(line.pumps ?? []), hit] };
    },
    mutate: (v, amount) => ({ push: near(v.push, amount * 0.2, 0.3, 1), back: near(v.back, amount * 0.15, 0.08, 0.6) }),
  },
  {
    type: "chorus",
    title: "Chorus",
    group: "Effects",
    blurb: "A second player, never quite in tune with the first",
    hint: "Drag up for more drift between the two, sideways for how fast.",
    w: 240,
    h: 124,
    inputs: audio,
    out: "sound",
    params: [
      { key: "drift", label: "drift", min: 0.02, max: 1, step: 0.01, mod: true, show: (v) => num(+v.toFixed(2)) },
      { key: "rate", label: "rate", min: 0.1, max: 8, step: 0.1, log: true, mod: true, show: (v) => num(+v.toFixed(1)) + "Hz" },
      { key: "amount", label: "second", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { drift: 0.2, rate: 0.7, amount: 0.8 },
    write: (w) =>
      more(
        w.input("in"),
        `.superimpose(x => x.vib(${w.value("rate")}).vibmod(${w.value("drift")}).late(0.008).mul(velocity(${w.value("amount")})))`,
      ),
    mutate: (v, amount) => ({ ...v, drift: near(v.drift, amount * 0.2, 0.05, 0.5), rate: near(v.rate, amount * 0.2, 0.2, 5, 0.1) }),
  },
  {
    type: "phaser",
    title: "Phaser",
    group: "Effects",
    blurb: "A notch that sweeps through the sound and back",
    hint: "Drag sideways to place the notch, up to make it deeper.",
    w: 240,
    h: 132,
    inputs: audio,
    out: "sound",
    params: [
      { key: "rate", label: "rate", min: 0.1, max: 12, step: 0.1, log: true, mod: true, show: (v) => num(+v.toFixed(1)) + "Hz" },
      { key: "centre", label: "centre", min: 200, max: 6000, step: 1, log: true, mod: true, show: hertz },
      { key: "depth", label: "depth", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { rate: 0.5, centre: 1000, depth: 0.75 },
    write: (w) => more(w.input("in"), `.phaser(${w.value("rate")}).phasercenter(${w.value("centre")}).phaserdepth(${w.value("depth")})`),
    mutate: (v, amount) => ({
      rate: near(v.rate, amount * 0.2, 0.1, 6, 0.1),
      centre: Math.round(Math.max(250, Math.min(5000, v.centre * 2 ** ((Math.random() * 2 - 1) * 2 * amount)))),
      depth: near(v.depth, amount * 0.3, 0.3, 1),
    }),
  },
  {
    type: "tremolo",
    title: "Tremolo",
    group: "Effects",
    blurb: "Turns the volume up and down in time with the bar",
    hint: "Drag sideways for how often, up for how much. Tap for another shape.",
    w: 240,
    h: 116,
    inputs: audio,
    out: "sound",
    params: [
      { key: "times", label: "per bar", min: 1, max: 32, step: 1 },
      { key: "depth", label: "depth", min: 0, max: 1, step: 0.01, mod: true, show: percent },
      { key: "shape", label: "shape", options: ["sine", "tri", "square", "saw", "ramp"] },
    ],
    defaults: { times: 8, depth: 0.7, shape: "sine" },
    write: (w) => more(w.input("in"), `.tremolosync(${w.v.times}).tremolodepth(${w.value("depth")}).tremoloshape("${w.v.shape}")`),
    mutate: (v, amount) => ({ ...v, times: pick([3, 4, 6, 8, 12, 16]), depth: near(v.depth, amount * 0.3, 0.2, 1) }),
  },
  {
    type: "bend",
    title: "Bend",
    group: "Effects",
    blurb: "Notes slide into place, and tremble once they are there",
    hint: "Drag up or down for where each note comes from, sideways for how long it takes.",
    w: 240,
    h: 132,
    inputs: audio,
    out: "sound",
    params: [
      { key: "from", label: "from", min: -12, max: 12, step: 0.5, mod: true, show: signed },
      { key: "time", label: "takes", min: 0.01, max: 1, step: 0.01, log: true, mod: true, show: seconds },
      { key: "wobble", label: "tremble", min: 0, max: 2, step: 0.05, mod: true, show: (v) => num(+v.toFixed(2)) },
      { key: "rate", label: "rate", min: 1, max: 12, step: 0.5, mod: true, show: (v) => num(+v.toFixed(1)) + "Hz" },
    ],
    defaults: { from: -5, time: 0.08, wobble: 0, rate: 5 },
    write: (w) =>
      more(
        w.input("in"),
        w.patched("from") || w.v.from ? `.penv(${w.value("from", { to: (v) => -v })}).pattack(${w.value("time")})` : "",
        w.patched("wobble") || w.v.wobble ? `.vib(${w.value("rate")}).vibmod(${w.value("wobble")})` : "",
      ),
    mutate: (v, amount) => ({
      ...v,
      from: maybe(amount) ? pick([-12, -7, -5, -2, 2, 5, 12]) : v.from,
      time: near(v.time, amount * 0.15, 0.03, 0.4),
      wobble: maybe(amount * 0.4) ? pick([0, 0.1, 0.25, 0.5]) : v.wobble,
    }),
  },
  {
    type: "master",
    title: "Master",
    group: "Effects",
    blurb: "Everything in the mixer at once: a sweep, a chop and the volume",
    hint: "Drag left to go under water, right to lose the bass, up to chop. It needs no cables.",
    w: 256,
    h: 132,
    inputs: [],
    out: "none",
    params: [
      { key: "tone", label: "tone", min: -1, max: 1, step: 0.01, mod: true, show: (v) => (Math.abs(v) < 0.02 ? "open" : (v < 0 ? "dark " : "thin ") + percent(Math.abs(v))) },
      { key: "chop", label: "chop", min: 0, max: 1, step: 0.01, mod: true, show: percent },
      { key: "times", label: "per bar", options: [4, 8, 16, 32] },
      { key: "level", label: "level", min: 0, max: 1, step: 0.01, mod: true, show: percent },
    ],
    defaults: { tone: 0, chop: 0, times: 16, level: 1 },
    write: (w) => ({
      head: "",
      calls: [
        // From about 120 Hz to 3.5 kHz. Further out there would be nothing left.
        w.patched("tone") || w.v.tone ? `.djf(${w.value("tone", { to: (v) => 0.5 + v * 0.35 })})` : "",
        w.patched("chop") || w.v.chop ? `.tremolosync(${w.v.times}).tremolodepth(${w.value("chop")}).tremoloshape("square")` : "",
        w.patched("level") || w.v.level !== 1 ? `.mul(postgain(${w.value("level")}))` : "",
      ].filter(Boolean),
      kind: "sound",
    }),
    mutate: (v, amount) => ({ ...v, tone: near(v.tone, amount * 0.2, -0.6, 0.6), times: pick([8, 16]) }),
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
      { key: "shape", label: "shape", options: ["sine", "tri", "saw", "square", "perlin", "draw", "hold"] },
      { key: "bars", label: "round", options: [0.25, 0.5, 1, 2, 4, 8, 16, 32], show: (v) => fraction(v) + (v > 1 ? " bars" : " bar") },
    ],
    defaults: { shape: "sine", bars: 4, low: 0.2, high: 0.8 },
    sweep: (v) => (low, high, log) => {
      const at = (u: number) => (log ? low * (high / low) ** u : low + (high - low) * u);
      const range = `${num(at(v.low))}, ${num(at(v.high))}`;
      const wave = v.shape === "draw" ? curve(v.points) : v.shape === "hold" ? "rand.segment(16)" : v.shape;
      return `${wave}${v.phase ? ".early(" + v.phase + ")" : ""}.${log ? "rangex" : "range"}(${range})${slower(v.bars)}`;
    },
    mutate: (v, amount) => ({
      shape: maybe(amount * 0.4) ? pick(["sine", "tri", "saw", "perlin"]) : v.shape,
      bars: pick([1, 2, 4, 8]),
      low: near(v.low, amount * 0.2, 0, 0.45),
      high: near(v.high, amount * 0.2, 0.55, 1),
    }),
  },
  {
    type: "listen",
    title: "Listen",
    group: "Movement",
    blurb: "Follows what you hear, or one sound of it, to move a picture",
    hint: "Patch it into any value of a picture. Drag up for more. It hears the whole mix until a sound is patched into it.",
    w: 240,
    h: 116,
    inputs: [{ port: "sound", label: "only this sound", kinds: ["sound"] }],
    out: "mod",
    params: [
      { key: "to", label: "to", options: ["bass", "middle", "treble", "volume", "kick"] },
      { key: "reach", label: "reach", min: 0.2, max: 3, step: 0.05, log: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "calm", label: "calm", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { to: "bass", reach: 1, calm: 0.3 },
    // It is heard as it happens, in the picture. There is nothing to write as code.
    sweep: () => () => "pure(0)",
    mutate: (v) => ({ ...v, to: pick(["bass", "middle", "treble", "volume"]) }),
  },
  {
    type: "motion",
    title: "Motion",
    called: (v) => capital(v.what),
    group: "Movement",
    blurb: "Where something is in a World, as movement for any knob",
    hint: "Patch a World into it, and choose what to follow. Drag sideways to move the range, up and down to change how wide it is.",
    w: 304,
    h: 132,
    inputs: [{ port: "world", label: "world", kinds: ["image"], only: "vWorld" }],
    out: "mod",
    params: [
      { key: "what", label: "follows", options: ["height", "across", "depth", "speed", "turning", "distance"] },
      { key: "low", label: "from", min: -10, max: 10, step: 0.05 },
      { key: "high", label: "to", min: -10, max: 12, step: 0.05 },
      { key: "calm", label: "calm", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { source: "", to: "", what: "height", low: -1.5, high: 1.5, calm: 0.2, flip: 0 },
    // In code it is a slider, which this studio moves. Anywhere else it stands still, and can be turned by hand.
    sweep: () => (low, high, log) => `.${log ? "rangex" : "range"}(${num(low)}, ${num(high)})`,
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
    type: "while",
    title: "While",
    called: (v) => "While " + (v.name || "it plays"),
    group: "Movement",
    blurb: "Turns a knob for as long as Logic Lab plays one of its answers",
    hint: "Patch a Logic Lab into it, and choose the answer to follow. Patch it up into a value.",
    w: 240,
    h: 116,
    inputs: [{ port: "in", label: "Logic Lab", kinds: ["notes"], only: "rules" }],
    out: "mod",
    params: [
      { key: "low", label: "otherwise", min: 0, max: 1, step: 0.01, show: percent },
      { key: "high", label: "while", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { state: "fill", name: "Fill", low: 0.15, high: 1 },
    sweep: (v, trigger) => (lo, hi, log) =>
      `((p) => signal(t => p.choice?.(t) === '${plainId(v.state)}' ? ${num(v.high)} : ${num(v.low)}))(${trigger ?? "silence"}).${log ? "rangex" : "range"}(${num(lo)}, ${num(hi)})`,
  },
  {
    type: "cue",
    title: "Cue",
    called: (v) => "Cue on " + (v.name || "it"),
    group: "Rhythm",
    blurb: "A hit on the first beat when Logic Lab chooses one of its answers",
    hint: "Patch a Logic Lab into it, choose the answer, and let it strike a drum or a picture.",
    w: 240,
    h: 116,
    inputs: [{ port: "in", label: "Logic Lab", kinds: ["notes"], only: "rules" }],
    out: "rhythm",
    params: [{ key: "when", label: "hits", options: ["every time", "when it begins"] }],
    defaults: { state: "fill", name: "Fill", when: "every time" },
    write: (w) => {
      const line = w.input("in");
      const is = `p.choice?.(t) === '${plainId(w.v.state)}'`;
      return line && { head: `((p) => "x".filterWhen(t => ${is}${w.v.when === "every time" ? "" : ` && (+t < 1 || p.choice?.(t - 1) !== '${plainId(w.v.state)}')`}))(${inline(line)})`, calls: [], kind: "rhythm" };
    },
  },
  {
    type: "velocity",
    title: "Velocity",
    group: "Movement",
    blurb: "How hard each note lands, as movement for any knob",
    hint: "Patch notes or a sound into it, and it up into a value. Pull the two lines to set how far it moves.",
    w: 240,
    h: 116,
    inputs: [{ port: "in", label: "notes or sound", kinds: ["notes", "sound", "rhythm"] }],
    out: "mod",
    params: [
      { key: "low", label: "soft", min: 0, max: 1, step: 0.01, show: percent },
      { key: "high", label: "hard", min: 0, max: 1, step: 0.01, show: percent },
    ],
    defaults: { low: 0, high: 1 },
    sweep: (v, trigger) => (lo, hi, log) =>
      `((p) => signal(t => { const last = p.queryArc(Math.max(0, t - 2), +t + 0.000001).filter(h => h.whole).reduce((m, h) => !m || +h.whole.begin >= +m.whole.begin ? h : m, undefined); return ${num(v.low)} + ${num(v.high - v.low)} * Math.min(1, last ? last.value?.velocity ?? 1 : 0) }))(${trigger ?? "silence"}).${log ? "rangex" : "range"}(${num(lo)}, ${num(hi)})`,
  },
  {
    type: "screen",
    title: "Picture",
    group: "Picture",
    blurb: "The picture on the screen: one of the scenes, or your own",
    hint: "Patch a picture into it to show your own, and one behind it as background. Drag sideways to turn its colours, up to come closer.",
    w: 320,
    h: 216,
    inputs: [
      { port: "flash", label: "strikes", kinds: ["rhythm", "sound", "notes"], many: true },
      { port: "image", label: "picture", kinds: ["image"] },
      { port: "back", label: "background", kinds: ["image"] },
    ],
    out: "none",
    params: [
      { key: "hue", label: "colour", min: 0, max: 1, step: 0.01, mod: true, round: true, show: (v) => Math.round(v * 360) + "°" },
      { key: "near", label: "closer", min: 1, max: 3, step: 0.01, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "speed", label: "speed", min: 0, max: 3, step: 0.05, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "force", label: "force", min: 0, max: 2, step: 0.05, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
      { key: "pulse", label: "pulse", min: 0, max: 2, step: 0.01, mod: true, show: percent },
      { key: "glow", label: "light", min: 0.1, max: 2.5, step: 0.05, mod: true, show: (v) => "×" + num(+v.toFixed(2)) },
    ],
    defaults: { scene: "Aurora", hue: 0, near: 1, speed: 1, force: 1, pulse: 1, glow: 1 },
    mutate: (v, amount) => ({ ...v, hue: near(v.hue, amount, 0, 1), near: near(v.near, amount * 0.2, 1, 2) }),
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
for(const m of list) if(additions[m.type])m.defaults=normalize(m.type,m.defaults)
export const modules: Record<string, Module> = Object.fromEntries(list.map((m) => [m.type, m]));
/** What a module is. A shader decides for itself which knobs it has. */
export const moduleOf = (n: { type: string; values?: Values }): Module => (n.type === "vShader" && n.values?.lab ? shaped(modules.vShader, n.values.lab) : n.type === "vWorld" && n.values?.world ? settled(modules.vWorld, n.values.world) : n.type === "tone" && n.values?.voice ? strungUp(modules.tone, n.values.voice) : n.type === "rules" && n.values?.rules ? ruled(modules.rules, n.values.rules) : n.type === "motionlab" && n.values?.machine ? geared(modules.motionlab, n.values.machine) : n.type === "role" && n.values?.role ? seated(modules.role, n.values.role) : n.type === "conduct" && n.values?.conduct ? led(modules.conduct, n.values.conduct) : modules[n.type]);
const ledAs = new Map<number, Module>();
/** As tall as it has controls. */
function led(base: Module, c: Conduct): Module { const h = Math.max(base.h, 34 * c.steers.length + 8); let m = ledAs.get(h); if (!m) ledAs.set(h, (m = { ...base, h })); return m; }
export const groups = ["Rhythm", "Melody", "Instruments", "Time", "Effects", "Movement", "People", "3D forms", "Pictures", "Picture effects", "Picture", "Custom"];
/** The basics come first in each group, and the more particular modules after them. */
export const catalog = [...list.filter((m) => m.type !== "mixer" && !extra.includes(m)), ...extra];

const rootNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** Steps that really hold a note: one that sounds, or is held, comes before. */
export function tied(v: Values): boolean[] {
  const out: boolean[] = [];
  for (let i = 0; i < v.length; i++) out.push(i > 0 && !!v.holds[i] && (out[i - 1] || v.notes[i - 1] !== null));
  return out;
}
/** How long the row is, and how it sways. */
const timed = (v: Values) => (v.beat ? (v.length === v.beat ? "" : `.slow(${v.length}/${v.beat})`) : slower(v.bars)) + swung(v.swing, paceOf("steps", v));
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
function signed(v: number) {
  return (v > 0 ? "+" : "") + num(+v.toFixed(1));
}
function side(v: number) {
  const n = Math.round((v - 0.5) * 200);
  return n ? (n < 0 ? "L " : "R ") + Math.abs(n) : "centre";
}
export const shown = (a: Param, v: any) => (a.show ? a.show(v) : typeof v === "number" ? num(v) : String(v));
