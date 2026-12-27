// An instrument made in Sound Lab: two sources, a filter, two envelopes, one
// wave that sways, and knobs that can turn many things at once. Plain data, and
// everything it does is written as standard Strudel.
import type { Values } from "../graph";
import type { Param } from "../modules";

export const waves = ["sine", "triangle", "square", "sawtooth", "supersaw", "noise", "drawn", "recorded"] as const;
export type Wave = (typeof waves)[number];
export type Source = {
  wave: Wave;
  /** Semitones and cents away from the note. */
  semi: number;
  cents: number;
  /** One cycle drawn by hand, for the wave with that name. */
  drawn: number[];
  /** A recording of one's own, for the wave with that name. */
  rec?: Recording;
};
export type Recording = {
  /** The name it has among one's own sounds. */
  sound: string;
  /** The key that plays it as it was recorded. */
  root: number;
  /** The part that goes round for as long as a key is down, as shares of the whole. */
  loop?: [from: number, to: number];
};
export type Macro = { key: string; label: string; value: number };
/** Something that turns something else: from where, to what, and how far, with a sign. */
export type Route = { id: string; from: string; to: string; depth: number };
export type Voice = {
  name: string;
  a: Source;
  b: Source;
  /** Where every value stands before anything moves it. */
  base: Record<string, number>;
  filter: { shape: "low" | "band" | "high" | "off"; steep: boolean };
  lfo: { shape: string; sync: boolean; every: number; rate: number };
  play: { mono: boolean; glide: number; voices: number };
  macros: Macro[];
  routes: Route[];
};
export const LFO = "lfo",
  VELOCITY = "velocity",
  POINTS = 64,
  HARMONICS = 24,
  MOST_MACROS = 6,
  MOST_ROUTES = 24,
  FREE = 0;
export const lfoShapes = ["sine", "tri", "saw", "ramp", "square"],
  rounds = [8, 4, 2, 1, 1 / 2, 1 / 4, 3 / 16, 1 / 8, 1 / 16];
const n3 = (v: number) => String(+(+v).toFixed(3));
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const secs = (v: number) => (v < 1 ? Math.round(v * 1000) + " ms" : +v.toFixed(2) + " s");
const hz = (v: number) => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 1 : 2) + " kHz" : Math.round(v) + " Hz");
const pct = (v: number) => Math.round(v * 100) + "%";
export type Dest = Param & { min: number; max: number; step: number; group: string; /** The wave that sways reaches it, all the time a note sounds. */ sways?: boolean; start: number };
/** Everything that can be moved. The order is the order they are shown in. */
export const dests: Dest[] = [
  { key: "blend", label: "blend", full: "blend between A and B", min: 0, max: 1, step: 0.01, start: 0, group: "Sources", show: (v) => (v <= 0 ? "A only" : v >= 1 ? "B only" : pct(v) + " B") },
  { key: "pitch", label: "pitch", min: -12, max: 12, step: 0.1, start: 0, group: "Sources", sways: true, show: (v) => (v > 0 ? "+" : "") + +v.toFixed(1) + " st" },
  { key: "metal", label: "metal", full: "metal (FM)", min: 0, max: 8, step: 0.05, start: 0, group: "Sources", show: (v) => String(+v.toFixed(2)) },
  { key: "tone", label: "tone", full: "tone (cutoff)", min: 60, max: 14000, step: 1, log: true, start: 2000, group: "Filter", sways: true, show: hz },
  { key: "peak", label: "peak", full: "peak (resonance)", min: 0, max: 24, step: 0.5, start: 2, group: "Filter", show: (v) => String(+v.toFixed(1)) },
  { key: "sweep", label: "sweep", full: "how far the envelope opens the filter", min: -5, max: 5, step: 0.05, start: 0, group: "Filter", show: (v) => (v > 0 ? "+" : "") + +v.toFixed(2) + " oct" },
  { key: "fattack", label: "attack", full: "filter attack", min: 0.001, max: 4, step: 0.001, log: true, start: 0.003, group: "Filter envelope", show: secs },
  { key: "fdecay", label: "decay", full: "filter decay", min: 0.01, max: 4, step: 0.001, log: true, start: 0.2, group: "Filter envelope", show: secs },
  { key: "fsustain", label: "sustain", full: "filter sustain", min: 0, max: 1, step: 0.01, start: 0, group: "Filter envelope", show: pct },
  { key: "frelease", label: "release", full: "filter release", min: 0.01, max: 6, step: 0.001, log: true, start: 0.2, group: "Filter envelope", show: secs },
  { key: "attack", label: "attack", min: 0.001, max: 4, step: 0.001, log: true, start: 0.005, group: "Volume envelope", show: secs },
  { key: "decay", label: "decay", min: 0.01, max: 4, step: 0.001, log: true, start: 0.2, group: "Volume envelope", show: secs },
  { key: "sustain", label: "sustain", min: 0, max: 1, step: 0.01, start: 0.5, group: "Volume envelope", show: pct },
  { key: "release", label: "release", min: 0.01, max: 6, step: 0.001, log: true, start: 0.15, group: "Volume envelope", show: secs },
  { key: "level", label: "level", min: 0, max: 1, step: 0.01, start: 0.5, group: "Out", sways: true, show: pct },
  { key: "sway", label: "amount", full: "how much of the wave gets through", min: 0, max: 1, step: 0.01, start: 1, group: "Out", show: pct },
];
export const dest = (key: string): Dest => dests.find((d) => d.key === key)!;
/** Level stands on the module itself, and so does the octave. */
const OUTSIDE = ["level"];
export const placeOf = (d: Dest, v: number) => (d.log ? Math.log(v / d.min) / Math.log(d.max / d.min) : (v - d.min) / (d.max - d.min));
export const valueAt = (d: Dest, u: number) => {
  const t = clamp(u);
  return d.log ? d.min * (d.max / d.min) ** t : d.min + t * (d.max - d.min);
};
/** Whether this can be turned by that. The wave only reaches what sounds on and on. */
export const fits = (from: string, to: string) => !!dest(to) && (from !== LFO || !!dest(to).sways) && !(from === VELOCITY && to === "sway");

// --- one cycle ------------------------------------------------------------------
/** The shape of a source over one cycle, between -1 and 1. Noise has none. */
export function cycleOf(s: Source, points = POINTS): number[] {
  const at = (i: number) => {
    const t = i / points;
    if (s.wave === "sine") return Math.sin(t * Math.PI * 2);
    if (s.wave === "triangle") return t < 0.25 ? 4 * t : t < 0.75 ? 2 - 4 * t : 4 * t - 4;
    if (s.wave === "square") return t < 0.5 ? 1 : -1;
    if (s.wave === "noise") return Math.sin(i * 127.1 + 3) * Math.cos(i * 311.7);
    if (s.wave === "drawn" || s.wave === "recorded") return drawnAt(partialsOf(s.drawn), t);
    return t < 0.5 ? 2 * t : 2 * t - 2;
  };
  return Array.from({ length: points }, (_, i) => at(i));
}
const spectra = new WeakMap<number[], { mag: number[]; turn: number[] }>();
/** A drawing as tones. This is what is sent to Strudel, and the seam is gone with it. */
export function partialsOf(drawn: number[]): { mag: number[]; turn: number[] } {
  let known = spectra.get(drawn);
  if (known) return known;
  const mag: number[] = [],
    turn: number[] = [];
  for (let k = 1; k <= HARMONICS; k++) {
    let a = 0,
      b = 0;
    drawn.forEach((v, i) => {
      a += v * Math.cos((2 * Math.PI * k * i) / drawn.length);
      b += v * Math.sin((2 * Math.PI * k * i) / drawn.length);
    });
    (a *= 2 / drawn.length), (b *= 2 / drawn.length);
    const m = Math.hypot(a, b);
    mag.push(m < 0.002 ? 0 : +m.toFixed(3));
    turn.push(m < 0.002 ? 0 : +(((Math.atan2(a, b) / (2 * Math.PI)) % 1) + (a < 0 ? 1 : 0)).toFixed(3));
  }
  if (!mag.some(Boolean)) mag[0] = 0.001;
  spectra.set(drawn, (known = { mag, turn }));
  return known;
}
function drawnAt({ mag, turn }: { mag: number[]; turn: number[] }, t: number) {
  let v = 0;
  for (let k = 0; k < mag.length; k++) v += mag[k] * Math.sin(2 * Math.PI * ((k + 1) * t + turn[k]));
  return v;
}
/** How strong each tone of a source is, the way the browser plays it. */
export function tonesOf(s: Source, many = 40): number[] {
  if (s.wave === "drawn" || s.wave === "recorded") {
    const p = partialsOf(s.drawn),
      most = Math.max(0.001, ...cycleOf(s, 128).map(Math.abs));
    return Array.from({ length: many }, (_, k) => (p.mag[k] ?? 0) / most);
  }
  return Array.from({ length: many }, (_, i) => {
    const k = i + 1;
    if (s.wave === "sine") return k === 1 ? 1 : 0;
    if (s.wave === "triangle") return k % 2 ? 0.81 / (k * k) : 0;
    if (s.wave === "square") return k % 2 ? 1.27 / k : 0;
    if (s.wave === "noise") return 0.12;
    return 0.637 / k;
  });
}

// --- the filter -----------------------------------------------------------------
/** How much of a tone the filter lets through. The same arithmetic as in the browser. */
export function lets(shape: Voice["filter"]["shape"], steep: boolean, cutoff: number, peak: number, f: number, rate = 48000): number {
  if (shape === "off") return 1;
  const w = (2 * Math.PI * Math.min(cutoff, rate * 0.49)) / rate,
    q = shape === "band" ? Math.max(0.0001, peak) : 10 ** (peak / 20),
    a = Math.sin(w) / (2 * q),
    c = Math.cos(w);
  const b = shape === "low" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : shape === "high" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [a, 0, -a];
  const at = (k: number[]) => {
    const p = (2 * Math.PI * Math.min(f, rate / 2)) / rate;
    return Math.hypot(k[0] + k[1] * Math.cos(p) + k[2] * Math.cos(2 * p), k[1] * Math.sin(p) + k[2] * Math.sin(2 * p));
  };
  const one = at(b) / at([1 + a, -2 * c, 1 - a]);
  return steep ? one * one : one;
}
/** An envelope at so many seconds after the note began, for a note that is let go at `held`. */
export function envelope(a: number, d: number, s: number, r: number, t: number, held: number): number {
  const on = (x: number) => (x < a ? x / a : x < a + d ? 1 - (1 - s) * ((x - a) / d) : s);
  if (t < 0) return 0;
  return t <= held ? on(t) : Math.max(0, on(held) * (1 - (t - held) / r));
}
/** Every value with the knobs where they are and a note this hard. The wave is left out. */
export function settledAt(v: Voice, knobs: Record<string, number>, velocity = 1): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of dests) {
    const base = d.key === "level" ? (knobs.level ?? v.base.level) : v.base[d.key];
    let u = placeOf(d, base);
    for (const r of v.routes) if (r.to === d.key && r.from !== LFO) u += r.depth * (r.from === VELOCITY ? velocity : (knobs[r.from] ?? 0));
    out[d.key] = valueAt(d, u);
  }
  return out;
}
/** How far the wave moves a value, to each side of where it stands. */
export function swayOf(v: Voice, to: string, amount = 1): number {
  return v.routes.filter((r) => r.from === LFO && r.to === to).reduce((a, r) => a + r.depth, 0) * amount;
}
/** The two ends a value can be moved between, by everything that is connected to it. */
export function rangeOf(v: Voice, knobs: Record<string, number>, key: string): [number, number] | undefined {
  const mine = v.routes.filter((r) => r.to === key);
  if (!mine.length) return;
  const d = dest(key),
    base = placeOf(d, key === "level" ? (knobs.level ?? v.base.level) : v.base[key]);
  let lo = base,
    hi = base;
  for (const r of mine) {
    if (r.from === LFO) ((lo -= Math.abs(r.depth) / 2), (hi += Math.abs(r.depth) / 2));
    else if (r.depth < 0) lo += r.depth;
    else hi += r.depth;
  }
  return [clamp(lo), clamp(hi)];
}
/** Roughly how loud a held note is, as an ear hears it. For comparing two versions, not for measuring. */
export function loudness(v: Voice, knobs: Record<string, number>, note = 52): number {
  const at = settledAt(v, knobs, 0.8),
    f0 = 440 * 2 ** ((note - 69 + at.pitch) / 12),
    // A-weighting: the ear hears little of what is very low.
    ear = (f: number) => (1.2589 * 12194 ** 2 * f ** 4) / ((f * f + 20.6 ** 2) * Math.sqrt((f * f + 107.7 ** 2) * (f * f + 737.9 ** 2)) * (f * f + 12194 ** 2)),
    held = 0.4;
  let sum = 0,
    steps = 0;
  for (let t = 0.005; t < 0.6; t += 0.03, steps++) {
    const loud = envelope(at.attack, at.decay, at.sustain, at.release, t, held),
      open = envelope(at.fattack, at.fdecay, at.fsustain, at.frelease, t, held),
      cut = clamp(at.tone * 2 ** (at.sweep < 0 ? -at.sweep * (1 - open) : at.sweep * open), 20, 20000);
    for (const [s, share] of [[v.a, Math.cos((at.blend * Math.PI) / 2)], [v.b, Math.sin((at.blend * Math.PI) / 2)]] as [Source, number][]) {
      if (share < 0.01) continue;
      const f = f0 * 2 ** ((s.semi + s.cents / 100) / 12);
      tonesOf(s).forEach((m, i) => {
        const g = f * (i + 1);
        if (g < 18000 && m) sum += (m * share * loud * ear(g) * lets(v.filter.shape, v.filter.steep, cut, at.peak, g)) ** 2;
      });
    }
  }
  return Math.sqrt(sum / steps) * at.level;
}

// --- saved ----------------------------------------------------------------------
const plainWave = () => Array.from({ length: POINTS }, (_, i) => +(Math.sin((i / POINTS) * Math.PI * 2) * 0.8).toFixed(3));
export const source = (wave: Wave, semi = 0, cents = 0, drawn?: number[]): Source => ({ wave, semi, cents, drawn: drawn ?? plainWave() });
export function plain(name = "Instrument"): Voice {
  return {
    name,
    a: source("sawtooth"),
    b: source("square", -12),
    base: Object.fromEntries(dests.map((d) => [d.key, d.start])),
    filter: { shape: "low", steep: false },
    lfo: { shape: "sine", sync: true, every: 1 / 2, rate: 5 },
    play: { mono: false, glide: 0, voices: FREE },
    macros: [],
    routes: [],
  };
}
const number = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or);
function cleanedRecording(r: any): Recording | undefined {
  // The name becomes code, so nothing but a plain name is let through.
  if (typeof r?.sound !== "string" || !/^\w{1,60}$/.test(r.sound)) return;
  const [a, b] = Array.isArray(r.loop) ? r.loop.map((v: any) => number(v, 0, 1, -1)) : [-1, -1];
  return { sound: r.sound, root: number(r.root, 0, 127, 60), ...(a >= 0 && b - a > 1e-5 ? { loop: [a, b] as [number, number] } : {}) };
}
/** An instrument from a file. What is not understood is left as it is in a new one. */
export function cleanedVoice(raw: any): Voice {
  const v = plain(typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 40) : "Instrument"),
    one = (s: any, or: Source): Source => ({
      wave: waves.includes(s?.wave) && (s.wave !== "recorded" || cleanedRecording(s.rec)) ? s.wave : or.wave,
      semi: Math.round(number(s?.semi, -36, 36, or.semi)),
      cents: Math.round(number(s?.cents, -100, 100, or.cents)),
      drawn: Array.isArray(s?.drawn) && s.drawn.length === POINTS && s.drawn.every(Number.isFinite) ? s.drawn.map((x: number) => +clamp(x, -1, 1).toFixed(3)) : or.drawn,
      ...(cleanedRecording(s?.rec) ? { rec: cleanedRecording(s.rec) } : {}),
    });
  v.a = one(raw?.a, v.a);
  v.b = one(raw?.b, v.b);
  for (const d of dests) v.base[d.key] = number(raw?.base?.[d.key], d.min, d.max, d.start);
  if (["low", "band", "high", "off"].includes(raw?.filter?.shape)) v.filter.shape = raw.filter.shape;
  v.filter.steep = !!raw?.filter?.steep;
  if (lfoShapes.includes(raw?.lfo?.shape)) v.lfo.shape = raw.lfo.shape;
  if (typeof raw?.lfo?.sync === "boolean") v.lfo.sync = raw.lfo.sync;
  if (rounds.includes(raw?.lfo?.every)) v.lfo.every = raw.lfo.every;
  v.lfo.rate = number(raw?.lfo?.rate, 0.05, 30, 5);
  v.play = { mono: !!raw?.play?.mono, glide: number(raw?.play?.glide, 0, 2, 0), voices: Math.round(number(raw?.play?.voices, 0, 8, FREE)) };
  for (const m of Array.isArray(raw?.macros) ? raw.macros.slice(0, MOST_MACROS) : [])
    if (/^m_\w{1,24}$/.test(m?.key) && !v.macros.some((o) => o.key === m.key)) v.macros.push({ key: m.key, label: String(m.label ?? "").slice(0, 16).trim() || "Knob", value: number(m.value, 0, 1, 0) });
  for (const r of Array.isArray(raw?.routes) ? raw.routes.slice(0, MOST_ROUTES) : []) {
    const from = String(r?.from);
    if ((from !== LFO && from !== VELOCITY && !v.macros.some((m) => m.key === from)) || !dests.some((d) => d.key === r?.to) || !fits(from, r.to) || v.routes.some((o) => o.from === from && o.to === r.to)) continue;
    v.routes.push({ id: "r" + v.routes.length, from, to: r.to, depth: number(r.depth, -1, 1, 0.3) });
  }
  return v;
}
let made = 0;
/** A connection, new or turned to another depth. */
export function routed(v: Voice, from: string, to: string, depth: number): Voice {
  const old = v.routes.find((r) => r.from === from && r.to === to);
  if (old) return { ...v, routes: v.routes.map((r) => (r === old ? { ...r, depth } : r)) };
  if (!fits(from, to) || v.routes.length >= MOST_ROUTES) return v;
  return { ...v, routes: [...v.routes, { id: "n" + ++made + Date.now().toString(36), from, to, depth }] };
}
export const unrouted = (v: Voice, id: string): Voice => ({ ...v, routes: v.routes.filter((r) => r.id !== id) });
export function withMacro(v: Voice, label = ""): Voice {
  if (v.macros.length >= MOST_MACROS) return v;
  let i = 1;
  while (v.macros.some((m) => m.key === "m_" + i)) i++;
  return { ...v, macros: [...v.macros, { key: "m_" + i, label: label || "Knob " + i, value: 0 }] };
}
export const withoutMacro = (v: Voice, key: string): Voice => ({ ...v, macros: v.macros.filter((m) => m.key !== key), routes: v.routes.filter((r) => r.from !== key) });
/** A Synth from Patch, sounding as it did. */
export function fromSynth(s: Values, name: string): Voice {
  const v = plain(name);
  v.a = source(s.wave === "noise" ? "noise" : s.wave);
  v.b = source(s.wave === "noise" ? "sine" : s.wave, -12);
  v.filter.shape = "off";
  Object.assign(v.base, { metal: s.fm, attack: s.attack, decay: Math.max(0.01, s.decay), sustain: s.sustain, release: s.release, level: s.level });
  return v;
}

// --- as Strudel -----------------------------------------------------------------
type Ways = { patched: (key: string) => boolean; value: (key: string) => string; v: Values };
/** A function from 0 to 1 to what Strudel wants, as text. */
const mapped = (d: Dest, to = "") => {
  const held = "Math.max(0, Math.min(1, u))",
    raw = d.log ? `${n3(d.min)} * ${n3(d.max / d.min)} ** ${held}` : d.min === 0 && d.max === 1 ? held : `${d.min ? n3(d.min) + " + " : ""}${n3(d.max - d.min)} * ${held}`;
  return to ? to.replace("$", `(${raw})`) : raw;
};
/** One value as code: a number, or everything that moves it. `to` turns it into something else on the way. */
function amount(w: Ways, voice: Voice, key: string, to?: { code: string; of: (v: number) => number }): { now: string; still?: number; hard?: string } {
  const d = dest(key),
    outside = OUTSIDE.includes(key),
    mine = voice.routes.filter((r) => r.to === key && r.from !== LFO && r.depth);
  let still = outside ? (w.patched(key) ? 0 : placeOf(d, w.v[key])) : placeOf(d, voice.base[key]);
  const moving: string[] = outside && w.patched(key) ? [w.value(key)] : [];
  let hard = 0;
  for (const r of mine) {
    if (r.from === VELOCITY) hard += r.depth;
    else if (w.patched(r.from)) moving.push(`${w.value(r.from)}.mul(${n3(r.depth)})`);
    else still += r.depth * (w.v[r.from] ?? 0);
  }
  const say = (v: number) => (Math.abs(v) >= 100 ? String(Math.round(v)) : n3(v)),
    end = mapped(d, to?.code);
  if (!moving.length && !hard) {
    const v = valueAt(d, still);
    return { now: say(to ? to.of(v) : v), still: v };
  }
  const sum = moving.length ? moving[0] + moving.slice(1).map((m) => `.add(${m})`).join("") : "";
  // How hard a note lands is only known once there is a note.
  if (hard) return { now: sum ? `${sum}.add(${n3(still)})` : n3(still), hard: `const u = v.$ + ${n3(hard)} * (v.velocity ?? 1); return { ...v, $: ${end} }` };
  return { now: `${sum}.withValue(x => { const u = x + ${n3(still)}; return ${end} })` };
}
/** A control with its value, and what velocity does to it afterwards. */
function set(w: Ways, voice: Voice, key: string, control: string, name = control, to?: { code: string; of: (v: number) => number }): string {
  const a = amount(w, voice, key, to);
  return `.${control}(${a.now})` + (a.hard ? `.withValue(v => { ${a.hard.replaceAll("$", name)} })` : "");
}
const SHARE = { a: { code: "Math.cos($ * Math.PI / 2)", of: (v: number) => Math.cos((v * Math.PI) / 2) }, b: { code: "Math.sin($ * Math.PI / 2)", of: (v: number) => Math.sin((v * Math.PI) / 2) } };
/** One note at a time, or at most so many. What is cut short lets go at once. */
function playing(v: Voice["play"]): string {
  const many = v.mono ? 1 : v.voices;
  if (!many) return "";
  const high = "const high = h => isNaN(h.value.note) ? noteToMidi(h.value.note) : +h.value.note;";
  const ask = "const all = p.queryArc(s.span.begin.sub(2), s.span.end.add(2), s.controls).filter(h => h.hasOnset()).sort((a, b) => a.whole.begin - b.whole.begin || high(a) - high(b));";
  const cut = "const ended = (h, end, more) => new Hap(new TimeSpan(h.whole.begin, end), undefined, { ...h.value, ...more }, h.context);";
  const body = v.mono
    ? `const line = all.filter((h, i) => !all[i + 1] || +all[i + 1].whole.begin > +h.whole.begin);
  const out = line.map((h, i) => {
    const next = line[i + 1], last = line[i - 1], short = next && +next.whole.begin < +h.whole.end;
    ${v.glide ? `const from = last && h.whole.begin - last.whole.begin <= 2 ? high(last) - high(h) : 0;\n    ` : ""}return ended(h, short ? next.whole.begin : h.whole.end, { ...(short ? { release: Math.min(h.value.release ?? 0.01, 0.03) } : {})${v.glide ? `, ...(from ? { penv: from, pattack: 0.001, pdecay: ${n3(v.glide)}, psustain: 0 } : {})` : ""} });
  });`
    : `const out = [], on = [];
  for (const h of all) {
    for (let i = on.length - 1; i >= 0; i--) if (+on[i].whole.end <= +h.whole.begin) on.splice(i, 1);
    while (on.length >= ${many}) { const old = on.shift(), i = out.indexOf(old); out[i] = ended(old, h.whole.begin, { release: Math.min(old.value.release ?? 0.01, 0.03) }) }
    out.push(h), on.push(h);
  }`;
  return `.apply(p => new Pattern(s => {
  ${high}
  ${ask}
  ${cut}
  ${body}
  return out.filter(h => +h.whole.end > +h.whole.begin).flatMap(h => { const part = h.whole.intersection(s.span); return part ? [new Hap(h.whole, part, h.value, h.context)] : [] });
}))`;
}
/** The instrument, as calls on notes that already have a pitch. */
export function voiceCode(voice: Voice, w: Ways): string[] {
  const out: string[] = [],
    line = (...calls: string[]) => {
      const text = calls.filter(Boolean).join("");
      if (text) out.push(text);
    };
  const has = (key: string) => voice.routes.some((r) => r.to === key && r.from !== LFO && r.depth);
  if (has("pitch") || voice.base.pitch) {
    const a = amount(w, voice, "pitch");
    // Notes can be names, so they become numbers before velocity bends them.
    if (a.hard) line(set(w, voice, "pitch", "semitone"), ".withValue(({ semitone, ...v }) => ({ ...v, note: (isNaN(v.note) ? noteToMidi(v.note) : +v.note) + semitone }))");
    else if (a.now !== "0") line(`.add(note(${a.now}))`);
  }
  line(set(w, voice, "attack", "attack"), set(w, voice, "decay", "decay"), set(w, voice, "sustain", "sustain"), set(w, voice, "release", "release"));
  if (has("metal") || voice.base.metal) line(set(w, voice, "metal", "fm", "fmi"));
  const amt = amount(w, voice, "sway"),
    /** The wave through its own amount, with `k` on the way. */
    swayed = (depth: number, f: (d: number) => number, text: string) => (amt.still !== undefined ? n3(f(Math.abs(depth) * amt.still)) : `${amt.now}.withValue(k => { const d = k * ${n3(Math.abs(depth))}; return ${text} })`);
  const wave = (depth: number) => (depth < 0 ? ({ saw: "ramp", ramp: "saw" } as Record<string, string>)[voice.lfo.shape] ?? voice.lfo.shape : voice.lfo.shape),
    turns = n3(1 / voice.lfo.every);
  const sway = (key: string) => swayOf(voice, key);
  if (voice.filter.shape !== "off") {
    const f = { low: "lp", band: "bp", high: "hp" }[voice.filter.shape],
      [cut, q] = { low: ["cutoff", "resonance"], band: ["bandf", "bandq"], high: ["hcutoff", "hresonance"] }[voice.filter.shape],
      open = voice.base.sweep || has("sweep");
    line(
      set(w, voice, "tone", f + "f", cut),
      set(w, voice, "peak", f + "q", q),
      voice.filter.steep ? '.ftype("24db")' : "",
    );
    if (open) line(set(w, voice, "sweep", f + "env"), set(w, voice, "fattack", f + "attack"), set(w, voice, "fdecay", f + "decay"), set(w, voice, "fsustain", f + "sustain"), set(w, voice, "frelease", f + "release"));
    if (sway("tone")) line(`.${f}${voice.lfo.sync ? `sync(${turns})` : `rate(${n3(voice.lfo.rate)})`}.${f}shape("${wave(sway("tone"))}").${f}depth(${swayed(sway("tone"), (d) => 2 * d, "2 * d")})`);
  }
  if (sway("pitch")) line(`.lfo({ c: 'note', ${voice.lfo.sync ? `s: ${turns}` : `r: ${n3(voice.lfo.rate)}`}, sh: '${wave(sway("pitch"))}', depth: ${swayed(sway("pitch"), (d) => 2 * (2 ** (d * d) - 1), "2 * (2 ** (d * d) - 1)")} })`);
  if (sway("level")) line(`.${voice.lfo.sync ? `tremolosync(${turns})` : `tremolo(${n3(voice.lfo.rate)})`}.tremoloshape("${wave(sway("level"))}").tremolodepth(${swayed(sway("level"), (d) => d, "d")})`, sway("level") < 0 && !["saw", "ramp"].includes(voice.lfo.shape) ? ".tremolophase(0.5)" : "");
  line(playing(voice.play));
  const sound = (s: Source) => {
    const { rec } = s;
    if (s.wave === "recorded" && rec) {
      // A recording is played as it is from C2, so its own key is moved there.
      const by = 36 - rec.root + s.semi + s.cents / 100,
        fine = (v: number) => String(+v.toFixed(6));
      return `.s("${rec.sound}")` + (rec.loop ? `.loop(1).loopBegin(${fine(rec.loop[0])}).loopEnd(${fine(rec.loop[1])})` : "") + (by ? `.add(note(${n3(by)}))` : "");
    }
    const by = s.semi + s.cents / 100,
      p = s.wave === "drawn" ? partialsOf(s.drawn) : undefined;
    return `.s("${s.wave === "noise" ? "white" : s.wave === "drawn" ? "user" : s.wave}")` + (p ? `.withValue(v => ({ ...v, partials: [${p.mag.join(", ")}], phases: [${p.turn.map((t) => n3((1 - t) % 1)).join(", ")}] }))` : "") + (by ? `.add(note(${n3(by)}))` : "");
  };
  const blend = amount(w, voice, "blend");
  if (blend.still !== undefined && (blend.still <= 0 || blend.still >= 1)) line(sound(blend.still ? voice.b : voice.a), set(w, voice, "level", "gain"));
  else {
    line(`.layer(\n  x => x${sound(voice.a)}${set(w, voice, "blend", "gain", "gain", SHARE.a)},\n  x => x${sound(voice.b)}${set(w, voice, "blend", "gain", "gain", SHARE.b)}\n)`);
    const level = amount(w, voice, "level");
    line(level.hard ? `.withValue(v => ({ ...v, share: v.gain })).gain(${level.now}).withValue(v => { ${level.hard.replaceAll("$", "gain")} }).withValue(({ share, ...v }) => ({ ...v, gain: v.gain * share }))` : `.mul(gain(${level.now}))`);
  }
  return out;
}
