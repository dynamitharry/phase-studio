import { plainOrder } from "../flip/flips";
import type { Module, Param, Line, Writer } from "./modules";
import type { Values } from "./graph";
const num = (x: number) => Number(x.toFixed(5));
const grid = (key: string, label: string, min: number, max: number, step = 1): Param => ({
  key,
  label,
  min,
  max,
  step,
});
const options = (key: string, label: string, options: (string | number)[]): Param => ({ key, label, options });
const through: Module["inputs"] = [{ port: "in", label: "notes or sound", kinds: ["notes", "sound", "rhythm"] }];
const pair: Module["inputs"] = [
  { port: "in", label: "A", kinds: ["notes"] },
  { port: "b", label: "B", kinds: ["notes"] },
];
const inline = (l?: Line) => (l ? l.head + l.calls.join("") : "silence");
const base = { w: 270, h: 128, group: "Time", inputs: through, out: "same" as const };
const movable = (a: Param): Param => ({ ...a, mod: true });
/** Several melodies as one. Where they count their steps differently, each is
 *  kept, so that the instrument can turn it into pitches by itself. */
export function merged(parts: Line[], show: (l: Line) => string = inline): Line {
  const way = (l: Line) => JSON.stringify([!!l.chromatic, l.transpose, l.key, !!l.parts]);
  const mixed = parts[0].kind === "notes" && parts.some((l) => l.parts || way(l) !== way(parts[0]));
  const same = mixed ? {} : { chromatic: parts[0].chromatic, transpose: parts[0].transpose };
  return {
    head: "stack(\n  " + parts.map(show).join(",\n  ") + "\n)",
    calls: [],
    kind: parts[0].kind,
    key: mixed ? undefined : parts.find((l) => l.key)?.key,
    pitched: parts.some((l) => l.pitched),
    tuned: parts.every((l) => l.tuned),
    drums: parts.some((l) => l.drums),
    pumps: parts.flatMap((l) => l.pumps ?? []),
    ...same,
    ...(mixed ? { parts: parts.flatMap(split) } : {}),
  };
}
/** The melodies in a line, each with everything that is done to it. */
export const split = (l: Line): Line[] =>
  l.parts?.map((q) => ({
    ...q,
    calls: [...q.calls, ...l.calls],
    key: l.key ?? q.key,
    transpose: [...(q.transpose ?? []), ...(l.transpose ?? [])],
  })) ?? [l];
const fx = (w: Writer, call: string) => {
  const l = w.input("in");
  return l && { ...l, calls: [...l.calls, call] };
};
const contour = () => Array.from({ length: 16 }, (_, i) => num(Math.sin((i * Math.PI) / 8) * 0.5 + 0.5));
export function curve(points: number[]) {
  return (
    "signal(t=>{const a=[" +
    points.map(Number) +
    "];const x=((t%1+1)%1)*a.length,i=Math.floor(x);return a[i]+(a[(i+1)%a.length]-a[i])*(x-i)})"
  );
}
export const extra: Module[] = [
  {
    ...base,
    type: "transpose",
    title: "Transpose",
    group: "Melody",
    inputs: [{ ...pair[0], label: "notes" }],
    out: "notes",
    blurb: "Shift a melody in key or in semitones",
    hint: "Drag vertically for pitch.",
    params: [movable(grid("amount", "shift", -12, 12)), options("unit", "unit", ["degrees", "semitones", "octaves"])],
    defaults: { amount: 2, unit: "degrees" },
    write(w) {
      const l = w.input("in");
      if (!l) return;
      // Whole steps only, also while something moves it.
      const n = w.patched("amount") ? w.value("amount") + ".round()" : w.value("amount", { to: Math.round });
      if (w.v.unit === "degrees" && !l.pitched) return fx(w, ".add(n(" + n + "))");
      const shift =
        w.v.unit !== "octaves" ? n : w.patched("amount") ? n + ".mul(12)" : w.value("amount", { to: (v) => Math.round(v) * 12 });
      return l.pitched ? fx(w, ".add(note(" + shift + "))") : { ...l, transpose: [...(l.transpose ?? []), shift] };
    },
  },
  {
    ...base,
    type: "quantizer",
    title: "Quantizer",
    group: "Melody",
    inputs: [{ ...pair[0], label: "notes" }],
    out: "notes",
    blurb: "Snap pitches to a scale",
    hint: "Choose a root and a scale.",
    params: [
      options("root", "root", "C C# D D# E F F# G G# A A# B".split(" ")),
      options("mode", "scale", ["major", "minor", "dorian", "minor pentatonic", "major pentatonic"]),
    ],
    defaults: { root: "C", mode: "major" },
    write(w) {
      const l = w.input("in");
      if (!l) return;
      const key = { root: w.v.root, mode: w.v.mode };
      return l.pitched ? fx(w, '.scale("' + key.root + "4:" + key.mode.replace(" ", ":") + '")') : { ...l, key };
    },
  },
  {
    ...base,
    type: "humanize",
    title: "Humanize",
    blurb: "Loosen timing, dynamics and tuning",
    hint: "Drag horizontally for timing, vertically for dynamics.",
    params: [
      grid("time", "timing", 0, 0.04, 0.001),
      movable(grid("force", "velocity", 0, 0.7, 0.01)),
      grid("pitch", "cents", 0, 40),
    ],
    defaults: { time: 0.006, force: 0.16, pitch: 4 },
    write: (w) => {
      const { v } = w,
        cents = v.pitch ? "rand2.mul(" + num(v.pitch / 100) + ")" : "";
      const l = fx(
        w,
        (v.time ? ".sometimesBy(0.5,x=>x.late(" + v.time + "))" : "") +
          (w.patched("force") || v.force ? ".mul(velocity(rand.mul(" + w.value("force") + ").mul(-1).add(1)))" : ""),
      );
      if (!l || !cents) return l;
      // Steps in a scale are whole numbers, so the tuning waits for the pitch.
      if (l.kind === "notes" && !l.pitched) return { ...l, transpose: [...(l.transpose ?? []), cents] };
      return l.pitched || l.tuned ? { ...l, calls: [...l.calls, ".add(note(" + cents + "))"] } : l;
    },
  },
  {
    ...base,
    type: "ratchet",
    title: "Ratchet",
    blurb: "Repeat selected hits inside their duration",
    hint: "Drag to set the repeat count and probability.",
    params: [grid("times", "hits", 2, 8), movable(grid("chance", "chance", 0, 1, 0.01))],
    defaults: { times: 3, chance: 0.4 },
    write: (w) => fx(w, ".sometimesBy(" + w.value("chance") + (w.patched("chance") ? ".segment(8)" : "") + ", x=>x.ply(" + w.v.times + "))"),
  },
  {
    ...base,
    type: "logic",
    title: "Logic",
    group: "Rhythm",
    out: "rhythm",
    inputs: pair.map((i) => ({ ...i, kinds: ["rhythm"] })),
    blurb: "Compare trigger onsets on a grid",
    hint: "NOT inverts A. Each lit output marks a trigger.",
    params: [options("op", "rule", ["AND", "OR", "XOR", "NOT"]), grid("steps", "grid", 2, 32)],
    defaults: { op: "XOR", steps: 16 },
    write(w) {
      const op = ({ AND: "a&&b", OR: "a||b", XOR: "a!==b", NOT: "!a" } as Record<string, string>)[w.v.op];
      const size = w.v.steps;
      return {
        head:
          "((A,B)=>pure(1).fast(" +
          size +
          ").filterWhen(t=>{const hit=p=>p.queryArc(+t,+t+1/" +
          size +
          ").some(h=>h.hasOnset());const a=hit(A),b=hit(B);return " +
          op +
          "}))(" +
          inline(w.input("in")) +
          "," +
          inline(w.input("b")) +
          ")",
        calls: [],
        kind: "rhythm",
      };
    },
  },
  ...["switch", "morph"].map((type): Module => ({
    ...base,
    type,
    title: type === "switch" ? "Switch" : "Morph",
    inputs: pair,
    out: "notes",
    blurb: type === "switch" ? "Alternate two melodies" : "Gradually trade events between two melodies",
    hint: type === "switch" ? "Connect two note patterns. Drag for the cycle length." : "Connect two note patterns. By itself it goes there and back. By hand the blend decides.",
    params:
      type === "switch"
        ? [grid("bars", "bars", 1, 16)]
        : [grid("bars", "bars", 1, 16), movable(grid("blend", "blend", 0, 1, 0.01)), options("by", "moves", ["itself", "by hand"])],
    defaults: type === "switch" ? { bars: 4 } : { bars: 4, blend: 0.5, by: "itself" },
    write(w) {
      const a = w.input("in"),
        b = w.input("b");
      if (!a || !b) return a ?? b;
      const add = (l: Line, call: string): Line => ({ ...l, calls: [...l.calls, call] });
      if (type === "switch") {
        const n = w.v.bars;
        return merged([add(a, `.mask("<1@${n} 0@${n}>")`), add(b, `.mask("<0@${n} 1@${n}>")`)]);
      }
      // Chance is exactly 0 where a song begins, so the ends reach a little further.
      const past = (v: number) => v * 1.002 - 0.001;
      const moved = w.patched("blend") ? ".segment(8)" : "";
      const [on, off] =
        w.v.by === "itself"
          ? [`tri.slow(${w.v.bars}).range(-0.001, 1.001).segment(8)`, `tri.slow(${w.v.bars}).range(1.001, -0.001).segment(8)`]
          : [w.value("blend", { to: past }) + moved, w.value("blend", { to: (v) => 1 - past(v) }) + moved];
      // Each keeps what the other drops.
      return merged([add(a, `.degradeBy(${on})`), add(b, `.undegradeBy(${off})`)]);
    },
  })),
  {
    ...base,
    type: "freeze",
    title: "Freeze",
    blurb: "Hold a generated cycle before recapturing",
    hint: "Drag for the number of cycles per capture.",
    params: [grid("bars", "hold", 1, 32)],
    defaults: { bars: 4 },
    write: (w) => fx(w, ".repeatCycles(" + w.v.bars + ")"),
  },
  {
    ...base,
    type: "walk",
    title: "Random Walk",
    group: "Movement",
    out: "mod",
    inputs: [],
    blurb: "Seeded drifting modulation",
    hint: "Drag for speed and stride.",
    params: [grid("bars", "round", 1, 32), grid("stride", "stride", 0.01, 0.5, 0.01), grid("seed", "seed", 1, 999)],
    defaults: { bars: 8, stride: 0.2, seed: 27 },
    sweep: (v) => (lo, hi, log) => {
      let x = 0.5,
        s = v.seed;
      const points = Array.from({ length: 32 }, () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        x = Math.max(0, Math.min(1, x + (s / 2147483648 - 1) * v.stride));
        return num(x);
      });
      return (
        curve([...points, ...points.slice(1, -1).reverse()]) +
        ".slow(" +
        v.bars +
        ")." +
        (log ? "rangex" : "range") +
        "(" +
        lo +
        "," +
        hi +
        ")"
      );
    },
  },
  {
    ...base,
    type: "envelope",
    title: "Envelope",
    group: "Movement",
    out: "mod",
    inputs: through,
    blurb: "Retrigger a drawn curve from any pattern",
    hint: "Draw across the curve. Connect a trigger on the left.",
    params: [grid("span", "cycles", 0.0625, 2, 0.0625)],
    defaults: { span: 0.25, points: contour().map((_, i) => num((1 - i / 15) ** 2)) },
    sweep: (v, trigger) => (lo, hi, log) =>
      "((p)=>signal(t=>{const a=[" +
      v.points.map(Number) +
      "];const last=p.queryArc(t-" +
      v.span +
      ",+t+0.000001).reduce((m,h)=>Math.max(m,+h.whole.begin),-Infinity);const x=(t-last)*15/" +
      v.span +
      ";const i=Math.max(0,Math.floor(x));return x>=15?0:a[i]+(a[i+1]-a[i])*(x-i)}))(" +
      (trigger ?? "silence") +
      ")." +
      (log ? "rangex" : "range") +
      "(" +
      lo +
      "," +
      hi +
      ")",
  },
];
export const qualities: Record<string, number[]> = {
  Auto: [],
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  add9: [0, 4, 7, 14],
  Custom: [],
};
export const kinds = ["Auto", ...Object.keys(qualities).filter((k) => k !== "Auto")];
const fill = (n: number, x: number) => Array(n).fill(x);
/** How many chords there is room for: one for each bar of a long song. */
export const CHORDS = 32;
export const additions: Record<string, Values> = {
  landings: {},
  motion: {},
  chords: {
    quality: fill(CHORDS, 0),
    inversion: fill(CHORDS, 0),
    spread: fill(CHORDS, 0),
    duration: fill(CHORDS, 1),
    mask: fill(CHORDS, 145),
    leading: 0,
  },
  steps: {
    // Steps in a bar. Without a number they share the bars that were chosen.
    beat: 0,
    swing: 0,
    register: 0,
    poly: fill(64, 0),
    chance: fill(64, 1),
    gate: fill(64, 1),
    roll: fill(64, 1),
    shift: fill(64, 0),
    slide: fill(64, 0),
  },
  drums: {
    beat: 16,
    lengths: fill(5, 16),
    rotate: fill(5, 0),
    mute: fill(5, 0),
    solo: fill(5, 0),
    pan: fill(5, 0.5),
    pitch: fill(5, 0),
    volume: fill(5, 1),
    chance: fill(80, 1),
    roll: fill(80, 1),
    sample0: "",
    sample1: "",
    sample2: "",
    sample3: "",
    sample4: "",
  },
  screen: { ink: "", paper: "" },
  chance: { action: 0, field: fill(16, 1), span: 1 },
  lfo: { phase: 0, points: contour() },
  drum: { sound: "" },
};
for (const type of ["own", "sampler"])
  additions[type] = {
    end: 1,
    reverse: 0,
    looping: 0,
    attack: 0,
    release: 0.2,
    pitch: 0,
    slices: 0,
    sequence: Array.from({ length: 16 }, (_, i) => i),
    ...(type === "sampler" ? { start: 0, speed: 1, other: "" } : {}),
  };
additions.chop = plainOrder();
/** How many steps go by in one bar. */
export const paceOf = (type: string, v: Values): number => (type === "drums" ? v.beat || 16 : v.beat || v.length / v.bars);
/** Every other step comes late. */
export const swung = (amount: number, pace: number) => (amount ? `.swingBy(${num(amount)}, ${num(pace / 2)})` : "");
export function normalize(type: string, raw: Values) {
  const v = { ...additions[type], ...raw };
  // There was room for eight of them once.
  if (type === "chords")
    for (const k of ["chords", "quality", "inversion", "spread", "duration", "mask"])
      if (Array.isArray(v[k]) && v[k].length < CHORDS) v[k] = [...v[k], ...(k === "chords" ? fill(CHORDS, 0) : additions.chords[k])].slice(0, CHORDS);
  if (type === "steps")
    for (const k of ["notes", "holds", "force"])
      v[k] = Array.from({ length: 64 }, (_, i) =>
        i < (raw[k]?.length ?? 0) ? raw[k][i] : k === "notes" ? null : k === "force" ? 1 : 0,
      );
  return v;
}
export function chordRows(v: Values, scale: number[]) {
  const degree = (d: number) =>
    scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
  let prev: number[] = [];
  return v.chords.slice(0, v.count).map((d: number, i: number) => {
    const kind = kinds[v.quality[i]];
    const intervals =
      kind === "Custom" ? Array.from({ length: 12 }, (_, k) => k).filter((k) => v.mask[i] & (1 << k)) : qualities[kind];
    let notes = intervals?.length
      ? intervals.map((k) => degree(d) + k)
      : Array.from({ length: v.voices }, (_, k) => degree(d + k * 2));
    for (let j = 0; j < v.inversion[i] % notes.length; j++) {
      const first = notes.shift()!;
      notes.push(first + 12 * Math.max(1, Math.floor((notes.at(-1)! - first) / 12) + 1));
    }
    if (v.leading && prev.length)
      notes = notes.map((n, k) => n + 12 * Math.round(((prev[k % prev.length] ?? n) - n) / 12)).sort((a, b) => a - b);
    notes = notes.map((n, k) => n + (k % 2 ? 12 * v.spread[i] : 0)).sort((a, b) => a - b);
    prev = notes;
    return notes;
  }) as number[][];
}
export const advanced = (v: Values) =>
  v.leading ||
  ["quality", "inversion", "spread"].some((k) => v[k]?.some(Boolean)) ||
  v.duration?.some((d: number) => d !== 1);
export function sequence(v: Values, scale: number[], held: boolean[]) {
  const size = scale.length;
  const pitch = (d: number) => 12 * Math.floor(d / size) + scale[((d % size) + size) % size];
  const parts: string[] = [];
  const timed = v.shift.slice(0, v.length).some(Boolean);
  for (let i = 0; i < v.length; i++) {
    if (held[i]) continue;
    let len = 1;
    while (held[i + len]) len++;
    const notes = Array.from({ length: 13 }, (_, k) => k).filter((k) => v.poly[i] & (1 << k));
    if (v.notes[i] != null && !notes.includes(v.notes[i])) notes.unshift(v.notes[i]);
    const tones = notes.map((k) => k + v.register * size);
    let hit = tones.length ? 'n("[' + tones.join(",") + ']")' : "silence";
    if (tones.length) {
      if (v.force[i] !== 1) hit += ".velocity(" + v.force[i] + ")";
      if (v.chance[i] !== 1) hit += ".degradeBy(" + num(1 - v.chance[i]) + ")";
      if (v.gate[i] !== 1) hit += ".legato(" + v.gate[i] + ")";
      if (v.roll[i] > 1) hit += ".ply(" + v.roll[i] + ")";

      if (v.slide[i] && i && v.notes[i - 1] != null)
        hit += ".penv(" + num(pitch(v.notes[i - 1]) - pitch(v.notes[i])) + ").pdecay(0.1).psustain(0)";
    }
    // Shift after compression so early notes can cross the left edge of their step.
    if (timed) {
      if (tones.length)
        parts.push(
          hit +
            ".compress(" +
            i +
            "/" +
            v.length +
            "," +
            (i + len) +
            "/" +
            v.length +
            ")" +
            (v.shift[i] ? ".late(" + v.shift[i] + "/" + v.length + ")" : ""),
        );
    } else parts.push("[" + len + "," + hit + "]");
  }
  if (timed) return parts.length ? "stack(" + parts.join(",") + ")" : "silence";
  return "timeCat(" + parts.join(",") + ")";
}
/** One row of drums, step by step. As a rhythm it is only when, and not how. */
export function drum(v: Values, i: number, source: string, beat = false) {
  if (v.mute[i] || (v.solo.some(Boolean) && !v.solo[i])) return "";
  const length = v.lengths[i];
  const row = v.rows[i].slice(0, length);
  if (!row.some(Boolean)) return "";
  const parts = row.map((a: number, k: number) => {
    const j = i * 16 + k;
    if (!a) return "silence";
    return (
      source +
      (beat ? "" : ".velocity(" + a + ")") +
      (v.roll[j] > 1 ? ".ply(" + v.roll[j] + ")" : "") +
      (v.chance[j] < 1 ? ".degradeBy(" + num(1 - v.chance[j]) + ")" : "")
    );
  });
  const line = "fastcat(" + parts.join(",") + ").slow(" + length + "/" + paceOf("drums", v) + ")" + (v.rotate[i] ? ".late(" + v.rotate[i] + "/" + paceOf("drums", v) + ")" : "");
  if (beat) return line;
  return (
    line +
    (v.pan[i] !== 0.5 ? ".pan(" + v.pan[i] + ")" : "") +
    (v.pitch[i] ? ".speed(" + num(2 ** (v.pitch[i] / 12)) + ")" : "") +
    (v.volume[i] !== 1 ? ".mul(velocity(" + v.volume[i] + "))" : "")
  );
}
export function sampleTail(v: Values) {
  const slices = [4, 8, 16, 32].includes(v.slices) ? v.slices : 0;
  const speed = (v.reverse ? -1 : 1) * 2 ** (v.pitch / 12);
  const start = v.start ?? 0,
    end = Math.max(start + 0.001, v.end);
  return (
    (slices
      ? ".slice(" + slices + ',"' + v.sequence.map((s: number) => Math.abs(Math.trunc(s)) % slices).join(" ") + '")'
      : v.end < 1
        ? ".end(" + num(end) + ")"
        : "") +
    (v.looping ? ".loop(1).loopBegin(" + start + ").loopEnd(" + num(end) + ")" : "") +
    (speed !== 1 ? ".mul(speed(" + num(speed) + "))" : "") +
    (v.attack ? ".attack(" + v.attack + ")" : "") +
    ".release(" +
    v.release +
    ")"
  );
}
