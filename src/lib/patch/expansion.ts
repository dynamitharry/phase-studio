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
const through: Module["inputs"] = [{ port: "in", label: "input", kinds: ["notes", "sound", "rhythm"] }];
const pair: Module["inputs"] = [
  { port: "in", label: "A", kinds: ["notes"] },
  { port: "b", label: "B", kinds: ["notes"] },
];
const inline = (l?: Line) => (l ? l.head + l.calls.join("") : "silence");
const base = { w: 270, h: 128, group: "Time", inputs: through, out: "same" as const };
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
    inputs: pair.slice(0, 1),
    out: "notes",
    blurb: "Shift a melody in key or in semitones",
    hint: "Drag vertically for pitch.",
    params: [grid("amount", "shift", -12, 12), options("unit", "unit", ["degrees", "semitones", "octaves"])],
    defaults: { amount: 2, unit: "degrees" },
    write(w) {
      const l = w.input("in");
      if (!l) return;
      const n = w.v.amount;
      if (w.v.unit === "degrees" && !l.pitched) return fx(w, ".add(n(" + n + "))");
      const shift = w.v.unit === "octaves" ? n * 12 : n;
      return l.pitched ? fx(w, ".add(note(" + shift + "))") : { ...l, transpose: (l.transpose ?? 0) + shift };
    },
  },
  {
    ...base,
    type: "quantizer",
    title: "Quantizer",
    group: "Melody",
    inputs: pair.slice(0, 1),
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
      grid("force", "velocity", 0, 0.7, 0.01),
      grid("pitch", "cents", 0, 40),
    ],
    defaults: { time: 0.006, force: 0.16, pitch: 4 },
    write: ({ v, ...rest }) =>
      fx(
        { v, ...rest },
        (v.time ? ".sometimesBy(0.5,x=>x.late(" + v.time + "))" : "") +
          (v.force ? ".mul(velocity(rand.range(" + num(1 - v.force) + ",1)))" : "") +
          (v.pitch ? ".detune(rand2.mul(" + v.pitch + "))" : ""),
      ),
  },
  {
    ...base,
    type: "ratchet",
    title: "Ratchet",
    blurb: "Repeat selected hits inside their duration",
    hint: "Drag to set the repeat count and probability.",
    params: [grid("times", "hits", 2, 8), grid("chance", "chance", 0, 1, 0.01)],
    defaults: { times: 3, chance: 0.4 },
    write: (w) => fx(w, ".sometimesBy(" + w.v.chance + ", x=>x.ply(" + w.v.times + "))"),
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
    hint: "Connect two note patterns. Drag for the cycle length.",
    params: [grid("bars", "bars", 1, 16)],
    defaults: { bars: 4 },
    write(w) {
      const a = w.input("in"),
        b = w.input("b");
      if (!a || !b) return a ?? b;
      const f = "tri.slow(" + w.v.bars + ")";
      return {
        ...a,
        head:
          type === "switch"
            ? "arrange([" + w.v.bars + "," + inline(a) + "],[" + w.v.bars + "," + inline(b) + "])"
            : "stack(" +
              inline(a) +
              ".degradeBy(" +
              f +
              ")," +
              inline(b) +
              ".degradeBy(" +
              f +
              ".rev().mul(-1).add(1)))",
        calls: [],
      };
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
export const additions: Record<string, Values> = {
  chords: {
    quality: fill(8, 0),
    inversion: fill(8, 0),
    spread: fill(8, 0),
    duration: fill(8, 1),
    mask: fill(8, 145),
    leading: 0,
  },
  steps: {
    register: 0,
    poly: fill(64, 0),
    chance: fill(64, 1),
    gate: fill(64, 1),
    roll: fill(64, 1),
    shift: fill(64, 0),
    slide: fill(64, 0),
  },
  drums: {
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
  chance: { action: 0, field: fill(16, 1), span: 1 },
  lfo: { phase: 0, points: contour() },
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
    ...(type === "sampler" ? { start: 0, speed: 1 } : {}),
  };
export function normalize(type: string, raw: Values) {
  const v = { ...additions[type], ...raw };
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
export function drum(v: Values, i: number, source: string) {
  if (v.mute[i] || (v.solo.some(Boolean) && !v.solo[i])) return "";
  const length = v.lengths[i],
    name = v["sample" + i];
  if (/^\w+$/.test(name)) source = 's("' + name + '")';
  const row = v.rows[i].slice(0, length);
  if (!row.some(Boolean)) return "";
  const parts = row.map((a: number, k: number) => {
    const j = i * 16 + k;
    if (!a) return "silence";
    return (
      source +
      ".velocity(" +
      a +
      ")" +
      (v.roll[j] > 1 ? ".ply(" + v.roll[j] + ")" : "") +
      (v.chance[j] < 1 ? ".degradeBy(" + num(1 - v.chance[j]) + ")" : "")
    );
  });
  return (
    "fastcat(" +
    parts.join(",") +
    ").slow(" +
    length +
    "/16)" +
    (v.rotate[i] ? ".late(" + v.rotate[i] + "/16)" : "") +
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
