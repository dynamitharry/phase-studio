// What can be written in a part, one value at a time. The telephone and the one who has the
// song both read this, so they mean the same place by the same address. Plain data, and
// nothing in it knows of patches or of sound.

/** A single value, a rest, or what belongs to a note: how hard and how long. */
export type Value = number | string | null | undefined | (number | string)[] | /** A whole variation. */ Record<string, any>;
/** An address in a module, and what stands there. -1 where there is only one, and a place for a note that lies free. */
export type Change = [key: string, at: number | string, to: Value];
export type Field = {
  /** How many there are. Without it there is one. */
  many?: number;
  min?: number;
  max?: number;
  whole?: boolean;
  /** Nothing may stand here: a rest. */
  rest?: boolean;
  options?: (string | number)[];
  /** What a list that is too short is filled with. */
  or?: number | null;
  /** Notes that lie free, by "time|pitch" and the like. Each has so many numbers. */
  free?: [min: number, max: number][];
};
const n = (min: number, max: number, more: Partial<Field> = {}): Field => ({ min, max, ...more }),
  each = (many: number, min: number, max: number, or: number | null, more: Partial<Field> = {}): Field => ({ many, min, max, or, ...more }),
  whole = { whole: true };
/** What may be written in each kind of module, beside the knobs on it. */
export const forms: Record<string, Record<string, Field>> = {
  steps: {
    length: n(2, 64, whole), bars: { options: [0.25, 0.5, 1, 2, 4, 8] }, beat: n(0, 64, whole), swing: n(0, 0.6), register: n(-3, 3, whole),
    notes: each(64, 0, 12, null, { whole: true, rest: true }), holds: each(64, 0, 1, 0, whole), force: each(64, 0.05, 1, 1), poly: each(64, 0, 8191, 0, whole),
    chance: each(64, 0, 1, 1), gate: each(64, 0.05, 2, 1), roll: each(64, 1, 8, 1, whole), shift: each(64, -0.5, 0.5, 0), slide: each(64, 0, 1, 0, whole),
  },
  drums: {
    swing: n(0, 0.6), beat: n(1, 64, whole), rows: each(80, 0, 1, 0), lengths: each(5, 1, 16, 16, whole), rotate: each(5, -15, 15, 0, whole), mute: each(5, 0, 1, 0, whole), solo: each(5, 0, 1, 0, whole),
    pan: each(5, 0, 1, 0.5), pitch: each(5, -24, 24, 0), volume: each(5, 0, 1.5, 1), chance: each(80, 0, 1, 1), roll: each(80, 1, 8, 1, whole),
  },
  euclid: { pulses: n(1, 24, whole), steps: n(2, 24, whole), turn: n(0, 23, whole) },
  chords: {
    count: n(1, 32, whole), voices: n(2, 5, whole), bars: { options: [0.5, 1, 2, 4] }, leading: n(0, 1, whole),
    chords: each(32, -7, 14, 0, whole), quality: each(32, 0, 11, 0, whole), inversion: each(32, 0, 4, 0, whole), spread: each(32, 0, 2, 0, whole), duration: each(32, 0.25, 8, 1), mask: each(32, 1, 4095, 145, whole),
  },
  arp: {
    length: n(1, 32, whole), rate: { options: [1, 2, 3, 4] }, octaves: { options: [1, 2, 3, 4] }, gate: n(0.1, 1), swing: n(0, 0.5), direction: { options: ["Up", "Down", "Bounce", "Outside", "Shuffle", "Custom"] }, seed: n(0, 1e9, whole),
    order: each(32, 0, 15, 0, { whole: true, rest: true }), shifts: each(32, 0, 3, 0, whole), force: each(32, 0.05, 1, 1),
  },
  kept: { bars: { options: [1, 2, 4, 8, 12, 16, 24, 32] }, notes: { free: [[1 / 128, 8], [0.05, 1.5]] } },
  pads: {
    "kit.bars": { options: [1, 2, 4, 8] }, "kit.swing": n(0, 0.6), "kit.hits": { free: [[0.05, 1], [1 / 12, 128]] },
    "kit.pads.*.from": each(16, 0, 1, 0), "kit.pads.*.to": each(16, 0, 1, 1), "kit.pads.*.tune": each(16, -36, 36, 0), "kit.pads.*.level": each(16, 0, 1, 0.8), "kit.pads.*.pan": each(16, 0, 1, 0.5), "kit.pads.*.tone": each(16, -1, 1, 0), "kit.pads.*.fade": each(16, 0, 4, 0),
  },
  lfo: { bars: { options: [0.25, 0.5, 1, 2, 4, 8, 16, 32] }, points: each(16, 0, 1, 0.5), low: n(0, 1), high: n(0, 1) },
};
export const same = (a: unknown, b: unknown) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));
const round = (v: number) => +v.toFixed(4);

// --- notes that lie free -----------------------------------------------------------
type Raw = Record<string, any>;
/** The place of each note, and what belongs to it. In a sampler time is counted in steps, in a phrase in bars. */
const freeIn = (type: string, list: any[]): [string, number[]][] => (type === "pads" ? list.map((h) => [`${round(h.at)}|${h.pad}|${h.up}`, [h.force, h.long]]) : list.map((k) => [`${round(k[0])}|${k[2]}`, [k[1], k[3]]]));
const freeOut = (type: string, all: Map<string, number[]>): any[] =>
  [...all].map(([at, v]) => {
    const k = at.split("|").map(Number);
    return type === "pads" ? { at: k[0], pad: k[1], force: v[0], long: v[1], up: k[2] } : [k[0], v[0], k[1], v[1]];
  }).sort((a: any, b: any) => (type === "pads" ? a.at - b.at || a.pad - b.pad || a.up - b.up : a[0] - b[0] || a[2] - b[2]));
const isFree = (type: string, key: string) => !!forms[type]?.[key]?.free;

const walk = (v: Raw, key: string, at: number | string): (string | number)[] => {
  if (key === "rows") return ["rows", Math.floor(+at / 16), +at % 16];
  const way = key.split(".").map((k) => (k === "*" ? at : k));
  return key.includes("*") || at === -1 ? way : [...way, at];
};
/** What stands at an address. Nothing at all when the list is not that long. */
export function read(type: string, v: Raw, key: string, at: number | string): Value {
  const list = isFree(type, key) ? walk(v, key, -1).reduce<any>((o, k) => o?.[k], v) : undefined;
  if (Array.isArray(list)) return freeIn(type, list).find(([k]) => k === at)?.[1];
  const found = walk(v, key, at).reduce<any>((o, k) => o?.[k], v);
  return found as Value;
}
function put(o: any, way: (string | number)[], to: Value, or: number | null): any {
  const [k, ...rest] = way;
  if (Array.isArray(o)) {
    const next = [...o],
      i = +k;
    if (rest.length) return (next[i] = put(next[i], rest, to, or)), next;
    if (to === undefined) {
      // It was longer than it is from the beginning only because somebody wrote there.
      if (i === next.length - 1) next.pop();
      else if (i < next.length) next[i] = or;
      return next;
    }
    while (next.length < i) next.push(or);
    next[i] = to;
    return next;
  }
  if (!rest.length && to === undefined) { const { [k]: _, ...less } = o ?? {}; return less; }
  return { ...o, [k]: rest.length ? put(o?.[k] ?? (typeof rest[0] === "number" ? [] : {}), rest, to, or) : to };
}
/** The same module with something else in it. What is not touched is the same object as before. */
export function written(type: string, v: Raw, changes: Change[]): Raw {
  let next = v;
  const free = new Map<string, Map<string, number[]>>();
  // From the end, so that a list that grew gets back the length it had.
  for (const [key, at, to] of changes.some((c) => c[2] === undefined) ? [...changes].sort((a, b) => (typeof a[1] === "number" && typeof b[1] === "number" ? b[1] - a[1] : 0)) : changes) {
    if (isFree(type, key)) {
      let all = free.get(key);
      if (!all) free.set(key, (all = new Map(freeIn(type, walk(v, key, -1).reduce<any>((o, k) => o?.[k], v) ?? []))));
      to === undefined || to === null ? all.delete(String(at)) : all.set(String(at), to as number[]);
    } else next = put(next, walk(next, key, at), to, forms[type]?.[key]?.or ?? 0);
  }
  for (const [key, all] of free) next = put(next, walk(next, key, -1), freeOut(type, all) as any, 0);
  return next;
}
/** Everything that can be written in a module, as it goes over the net. */
export function told(type: string, v: Raw, knobs: string[] = []): Raw {
  const out: Raw = {};
  for (const [key, f] of Object.entries(forms[type] ?? {}))
    out[key] = f.free ? Object.fromEntries(freeIn(type, walk(v, key, -1).reduce<any>((o, k) => o?.[k], v) ?? [])) : f.many ? Array.from({ length: f.many }, (_, i) => read(type, v, key, i) ?? f.or ?? null) : (read(type, v, key, -1) ?? f.min ?? 0);
  for (const key of knobs) if (!(key in out)) out[key] = read(type, v, key, -1);
  return out;
}
/** The same changes in what was told. */
export function heard(data: Raw, changes: Change[]): Raw {
  const next = { ...data };
  for (const [key, at, to] of changes) {
    if (at === -1) next[key] = to;
    else if (Array.isArray(next[key])) (next[key] = [...next[key]]), (next[key][at as number] = to);
    else {
      const all = { ...next[key] };
      to === null || to === undefined ? delete all[at] : (all[at] = to);
      next[key] = all;
    }
  }
  return next;
}
/** What has to be changed for one of them to become the other. */
export function between(a: Raw, b: Raw): Change[] {
  const out: Change[] = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key],
      y = b[key];
    if (Array.isArray(y)) y.forEach((v, i) => same(x?.[i], v) || out.push([key, i, v]));
    else if (y && typeof y === "object") for (const k of new Set([...Object.keys(x ?? {}), ...Object.keys(y)])) same(x?.[k], y[k]) || out.push([key, k, y[k] ?? null]);
    else if (x !== y) out.push([key, -1, y]);
  }
  return out;
}
const PLACE = /^\d{1,3}(\.\d{1,5})?(\|-?\d{1,3}){1,2}$/;
/** A change that somebody asks for, within what is allowed there, or nothing. Anybody can write anything on a line. */
export function allowed(type: string, c: unknown, knobs: Record<string, Field> = {}): Change | undefined {
  if (!Array.isArray(c) || c.length !== 3 || typeof c[0] !== "string") return;
  const [key, at, to] = c,
    own = Object.hasOwn(forms, type) && Object.hasOwn(forms[type], key) ? forms[type][key] : undefined,
    f = own ?? (Object.hasOwn(knobs, key) ? knobs[key] : undefined);
  if (!f) return;
  if (f.free) {
    if (typeof at !== "string" || !PLACE.test(at) || at.split("|").length !== (type === "pads" ? 3 : 2)) return;
    if (type === "pads" && !(+at.split("|")[1] >= 0 && +at.split("|")[1] < 16)) return;
    if (to === null) return [key, at, undefined];
    if (!Array.isArray(to) || to.length !== f.free.length || !to.every((v) => typeof v === "number" && Number.isFinite(v))) return;
    return [key, at, to.map((v, i) => round(Math.max(f.free![i][0], Math.min(f.free![i][1], v))))];
  }
  if (f.many ? !(Number.isInteger(at) && at >= 0 && at < f.many) : at !== -1) return;
  if (f.options) return f.options.includes(to) ? [key, at, to] : undefined;
  if (to === null) return f.rest ? [key, at, null] : undefined;
  if (typeof to !== "number" || !Number.isFinite(to)) return;
  const v = Math.max(f.min ?? 0, Math.min(f.max ?? 1, to));
  return [key, at, f.whole ? Math.round(v) : +v.toFixed(5)];
}

// --- time --------------------------------------------------------------------------
/** How many steps go by in a bar, where there are steps at all. */
export const pace = (type: string, d: Raw): number =>
  type === "steps" ? d.beat || d.length / d.bars : type === "drums" ? d.beat || 16 : type === "euclid" ? d.steps : type === "arp" ? d.length * d.rate : type === "pads" ? 16 : type === "kept" ? 16 : type === "chords" ? 1 / d.bars : 16;
/** And how many there are before it begins again. */
export const around = (type: string, d: Raw, row = 0): number =>
  type === "steps" ? d.length : type === "drums" ? d.lengths[row] : type === "euclid" ? d.steps : type === "arp" ? d.length : type === "pads" ? d["kit.bars"] * 16 : type === "kept" ? d.bars * 16 : type === "chords" ? d.duration.slice(0, d.count).reduce((a: number, b: number) => a + b, 0) : 16;
/** Steps since it began, at a time in bars. */
export const stepAt = (type: string, d: Raw, cycle: number, row = 0): number => {
  const long = around(type, d, row),
    at = (cycle + 1e-6) * pace(type, d) - (type === "drums" ? d.rotate[row] : 0);
  return ((at % long) + long) % long;
};

// --- a melody in steps ---------------------------------------------------------------
/** Steps that hold on to the note before them. */
export const held = (d: Raw): boolean[] => {
  const out: boolean[] = [];
  for (let i = 0; i < d.length; i++) out.push(i > 0 && !!d.holds[i] && (out[i - 1] || d.notes[i - 1] !== null));
  return out;
};
export type Tone = { at: number; long: number; /** Steps of the scale, or the note itself. */ up: number; force: number };
/** The notes of a part, whatever it is written in. */
export function tones(type: string, d: Raw): Tone[] {
  if (type === "kept") return Object.entries<number[]>(d.notes).flatMap(([k, [long, force]]) => { const [at, up] = k.split("|").map(Number); return at < d.bars ? [{ at: at * 16, long: long * 16, up, force }] : []; });
  if (type !== "steps") return [];
  const on = held(d),
    out: Tone[] = [];
  for (let i = 0; i < d.length; i++) {
    if (on[i] || (d.notes[i] === null && !d.poly[i])) continue;
    let long = 1;
    while (on[i + long]) long++;
    const all = new Set<number>(d.notes[i] === null ? [] : [d.notes[i]]);
    for (let k = 0; k < 13; k++) if (d.poly[i] & (1 << k)) all.add(k);
    for (const up of all) out.push({ at: i, long, up, force: d.force[i] });
  }
  return out;
}
/** One note more in Steps. It takes the place of what was there, unless it is laid on top. */
export function laid(d: Raw, at: number, up: number, long = 1, force = 1, on = false): Change[] {
  if (at < 0 || at >= d.length) return [];
  const out: Change[] = [],
    there = d.notes[at] !== null && !held(d)[at];
  if (on && there) return up === d.notes[at] ? [] : [["poly", at, d.poly[at] | (1 << up)]];
  out.push(["notes", at, up], ["poly", at, 0], ["holds", at, 0], ["force", at, force]);
  return [...out, ...lasts({ ...d, notes: d.notes.map((v: any, i: number) => (i === at ? up : v)), holds: d.holds.map((v: any, i: number) => (i === at ? 0 : v)) }, at, long)];
}
/** A note of another length. What it lies over waits until it is shorter again. */
export function lasts(d: Raw, at: number, long: number): Change[] {
  const out: Change[] = [],
    was = held(d),
    end = Math.min(d.length, at + Math.max(1, Math.round(long)));
  for (let i = at + 1; i < d.length; i++) {
    if (i < end) d.holds[i] || out.push(["holds", i, 1]);
    else if (was[i] && d.holds[i]) out.push(["holds", i, 0], ...(d.notes[i] !== null && i >= end && was[i] ? [["notes", i, null] as Change] : []));
    else break;
  }
  return out;
}
export function lifted(d: Raw, at: number, up?: number): Change[] {
  const poly = d.poly[at] as number;
  if (up !== undefined && poly && d.notes[at] !== null) {
    if (up !== d.notes[at]) return [["poly", at, poly & ~(1 << up)]];
    const left = Array.from({ length: 13 }, (_, k) => k).filter((k) => poly & (1 << k) && k !== up);
    if (left.length) return [["notes", at, left[0]], ["poly", at, poly & ~(1 << left[0]) & ~(1 << up)]];
  }
  return [["notes", at, null], ["poly", at, 0], ["slide", at, 0], ...lasts(d, at, 1)];
}
/** Which steps of a circle are struck: as even as it goes. */
export function ring(pulses: number, steps: number, turn: number): boolean[] {
  let a = Array.from({ length: Math.min(pulses, steps) }, () => [true]),
    b = Array.from({ length: Math.max(0, steps - pulses) }, () => [false]);
  while (Math.min(a.length, b.length) > 1 || (b.length > 1 && a.length)) {
    const n = Math.min(a.length, b.length), rest = a.length > n ? a.slice(n) : b.slice(n);
    a = a.slice(0, n).map((k, i) => [...k, ...b[i]]), (b = rest);
    if (b.length <= 1) break;
  }
  const all = [...a, ...b].flat();
  return all.map((_, i) => all[(((i - turn) % steps) + steps) % steps]);
}
/** A curve with less of a shiver in it. It goes round, so the ends are neighbours. */
export const smoothed = (p: number[]): number[] => p.map((v, i) => +((p[(i + p.length - 1) % p.length] + 2 * v + p[(i + 1) % p.length]) / 4).toFixed(4));
