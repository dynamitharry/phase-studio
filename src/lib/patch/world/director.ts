// Director: what happens in a world, and when. Every section of the song has its own
// rows, and time in them is counted in cycles from where the section begins. That way
// a section can be moved, and everything that happens in it comes along.
import { AIR, CAMERA, find, kindOf, type Field, type Thing, type World } from "./world";

export const eases = ["straight", "soft", "slow start", "slow end", "jump"];
/** One value at one time. The ease is how it gets here from the one before. */
export type Key = { at: number; v: any; ease: string };
/** A row: a value of a thing, or its strikes, whether it shows, or which camera films. */
export type Lane = { thing: string; key: string; keys: Key[] };
export type Part = { /** Begins again every so many cycles. 0 is once through the section. */ loop: number; lanes: Lane[] };
export type Director = { off?: boolean; parts: (Part | null | undefined)[] };
/** What the world is told each moment. */
export type Cues = {
  values: Record<string, Record<string, any>>;
  /** Values that have been brought out. Their knobs are moved instead, so everything that follows one moves with it. */
  knobs: Record<string, number>;
  shown: Record<string, boolean>;
  film?: { from: string; to: string; k: number };
};
export const STRIKE = "strike!",
  SHOWN = "shown!",
  SHOT = "shot!";
export const MOST_LANES = 24,
  MOST_KEYS = 240,
  loops = [0, 1, 2, 4, 8, 16];
const SAME = 0.004;

export const fieldOf = (t: Thing | undefined, key: string): Field | undefined => {
  const f = t && kindOf[t.type].fields.find((a) => a.key === key);
  return f && ["num", "vec", "col"].includes(f.type) ? f : undefined;
};
export type Sort = "num" | "vec" | "col" | "strike" | "shown" | "shot";
/** What a row holds, or nothing if there is no such thing any more. */
export function sortOf(w: World, l: { thing: string; key: string }): Sort | undefined {
  const t = find(w, l.thing);
  if (!t) return;
  if (l.key === STRIKE) return kindOf[t.type].strikes ? "strike" : undefined;
  if (l.key === SHOWN) return kindOf[t.type].one ? undefined : "shown";
  if (l.key === SHOT) return t.id === CAMERA ? "shot" : undefined;
  return fieldOf(t, l.key)?.type as Sort | undefined;
}
export const partOf = (w: World, i: number): Part => w.director?.parts[i] ?? { loop: 0, lanes: [] };
export const laneOf = (w: World, i: number, thing: string, key: string) => partOf(w, i).lanes.find((l) => l.thing === thing && l.key === key);
/** Where a part is, when it goes round. */
export const within = (p: Part, at: number) => (p.loop ? at % p.loop : at);

// --- values over time -------------------------------------------------------------
const shape = (ease: string, t: number) => (ease === "jump" ? 0 : ease === "soft" ? t * t * (3 - 2 * t) : ease === "slow start" ? t * t * t : ease === "slow end" ? 1 - (1 - t) ** 3 : t);
const parts = (c: string) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
export function mixed(a: any, b: any, k: number): any {
  if (k <= 0) return a;
  if (k >= 1) return b;
  if (typeof a === "number") return a + (b - a) * k;
  if (Array.isArray(a)) return a.map((x, i) => x + (b[i] - x) * k);
  // Light is mixed, not numbers, so that no colour goes grey on its way.
  const [p, q] = [parts(a), parts(b)];
  return "#" + p.map((x, i) => Math.round((x + (q[i] - x) * k) ** (1 / 2.2) * 255).toString(16).padStart(2, "0")).join("");
}
/** The keys on both sides of a time, and how far it is between them. Before the first key it already stands there. */
function around(keys: Key[], at: number) {
  let i = keys.length;
  while (i && keys[i - 1].at > at) i--;
  const a = keys[Math.max(0, i - 1)],
    b = i ? (keys[i] ?? a) : a;
  return { a, b, k: a === b ? 0 : shape(b.ease, (at - a.at) / (b.at - a.at)) };
}
export function valueAt(l: Lane, at: number): any {
  const { a, b, k } = around(l.keys, at);
  return mixed(a.v, b.v, k);
}
/** Everything Director says about a world at a time in a section. */
export function directed(w: World, index: number, time: number): Cues | undefined {
  const p = w.director?.parts[index];
  if (!p?.lanes.length || w.director!.off) return;
  const at = within(p, time),
    cues: Cues = { values: {}, knobs: {}, shown: {} };
  for (const l of p.lanes) {
    const sort = l.keys.length ? sortOf(w, l) : undefined;
    if (!sort || sort === "strike") continue;
    if (sort === "shown") cues.shown[l.thing] = !!around(l.keys, at).a.v;
    else if (sort === "shot") {
      const { a, b, k } = around(l.keys, at);
      cues.film = { from: a.v, to: b.v, k };
    } else {
      const t = find(w, l.thing)!,
        f = fieldOf(t, l.key)!;
      let v = valueAt(l, at);
      if (f.step === 1 && typeof v === "number" && f.unit !== "°") v = Math.round(v);
      for (const [part, x] of sort === "vec" ? v.map((x: number, i: number) => [l.key + "." + i, x]) : [[l.key, v]]) {
        const knob = w.params.find((a) => a.key === t.bound[part]);
        if (knob && typeof x === "number") cues.knobs[knob.key] = Math.max(knob.min, Math.min(knob.max, x));
      }
      (cues.values[l.thing] ??= {})[l.key] = v;
    }
  }
  return cues;
}
/** The strikes between two times in one section: after the first, up to and with the second. */
export function strikes(w: World, index: number, after: number, to: number): { thing: string; force: number; at: number }[] {
  const p = w.director?.parts[index],
    list: { thing: string; force: number; at: number }[] = [];
  if (!p || w.director!.off || to <= after) return list;
  for (const l of p.lanes) {
    if (l.key !== STRIKE || sortOf(w, l) !== "strike") continue;
    for (const k of l.keys) {
      if (!p.loop) {
        if (k.at > after && k.at <= to) list.push({ thing: l.thing, force: k.v, at: k.at });
      } else if (k.at < p.loop)
        for (let at = k.at + Math.max(0, Math.floor((after - k.at) / p.loop)) * p.loop; at <= to; at += p.loop) if (at > after) list.push({ thing: l.thing, force: k.v, at });
    }
  }
  return list.sort((a, b) => a.at - b.at);
}

// --- changes ----------------------------------------------------------------------
export function withPart(w: World, index: number, p: Part): World {
  const list = Array.from({ length: Math.max(index + 1, w.director?.parts.length ?? 0) }, (_, i) => (i === index ? p : (w.director?.parts[i] ?? null)));
  return { ...w, director: { ...w.director, parts: list } };
}
const sorted = (keys: Key[]) => [...keys].sort((a, b) => a.at - b.at);
/** A row with one key put in. One that is already at that time gives way. */
export const keyed = (keys: Key[], k: Key) => sorted([...keys.filter((o) => Math.abs(o.at - k.at) >= SAME), k]);
export function withLane(w: World, index: number, thing: string, key: string, keys: Key[] | undefined): World {
  const p = partOf(w, index),
    had = laneOf(w, index, thing, key);
  if (!keys) return withPart(w, index, { ...p, lanes: p.lanes.filter((l) => l !== had) });
  if (!had && p.lanes.length >= MOST_LANES) return w;
  const next = { thing, key, keys: keys.slice(0, MOST_KEYS) };
  return withPart(w, index, { ...p, lanes: had ? p.lanes.map((l) => (l === had ? next : l)) : [...p.lanes, next] });
}
/** Put a value at a time. The row is made if there is none. */
export function put(w: World, index: number, thing: string, key: string, at: number, v: any, ease = "soft"): World {
  const keys = laneOf(w, index, thing, key)?.keys ?? [],
    there = keys.find((k) => Math.abs(k.at - at) < SAME);
  return withLane(w, index, thing, key, keyed(keys, { at: +at.toFixed(4), v, ease: there?.ease ?? ease }));
}
/** A movement of the hand while the music plays. What was there since the last time is written over. */
export function recorded(w: World, index: number, thing: string, key: string, at: number, v: any, since?: { at: number; v: any }): World {
  let keys = laneOf(w, index, thing, key)?.keys ?? [];
  if (since && since.at < at) {
    keys = keys.filter((k) => k.at <= since.at || k.at > at);
    // A hand that has been still held its value. It did not glide.
    if (at - since.at > 0.08) keys = keyed(keys, { at: +(at - 0.01).toFixed(4), v: since.v, ease: "straight" });
  }
  if (keys.length >= MOST_KEYS) return w;
  return withLane(w, index, thing, key, keyed(keys, { at: +at.toFixed(4), v, ease: "straight" }));
}
/** The keys a recorded movement needs, and no more. Only what lies between the two times is touched. */
export function thinned(f: Field, keys: Key[], from: number, to: number): Key[] {
  const some = keys.filter((k) => k.at >= from && k.at <= to);
  if (some.length < 3) return keys;
  const span = f.type === "col" ? 1 : f.max! - f.min!,
    off = (a: any, b: any): number => (typeof a === "number" ? Math.abs(a - b) / span : Array.isArray(a) ? Math.max(...a.map((x, i) => Math.abs(x - b[i]) / span)) : Math.max(...parts(a).map((x, i) => Math.abs(x - parts(b)[i])))),
    keep = new Set([some[0], some.at(-1)!]);
  const split = (i: number, j: number) => {
    let worst = f.type === "col" ? 0.03 : 0.006,
      at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = off(some[k].v, mixed(some[i].v, some[j].v, (some[k].at - some[i].at) / (some[j].at - some[i].at)));
      if (d > worst) (worst = d), (at = k);
    }
    if (at > 0) (keep.add(some[at]), split(i, at), split(at, j));
  };
  split(0, some.length - 1);
  return keys.filter((k) => !some.includes(k) || keep.has(k));
}
/** Without the rows of a thing that is gone, and without the shots it was. */
export function undirected(d: Director | undefined, id: string): Director | undefined {
  return (
    d && {
      ...d,
      parts: d.parts.map((p) => p && { ...p, lanes: p.lanes.filter((l) => l.thing !== id).map((l) => (l.key === SHOT ? { ...l, keys: l.keys.filter((k) => k.v !== id) } : l)).filter((l) => l.keys.length) }),
    }
  );
}

// --- files ------------------------------------------------------------------------
export function cleanedDirector(raw: any, w: World): Director | undefined {
  if (!raw || !Array.isArray(raw.parts)) return;
  const list = raw.parts.slice(0, 16).map((p: any): Part | null => {
    if (!p || !Array.isArray(p.lanes)) return null;
    const lanes: Lane[] = [];
    for (const l of p.lanes.slice(0, 200)) {
      const row = { thing: String(l?.thing), key: String(l?.key) },
        sort = sortOf(w, row);
      if (!sort || !Array.isArray(l.keys) || lanes.length >= MOST_LANES || lanes.some((o) => o.thing === row.thing && o.key === row.key)) continue;
      const f = fieldOf(find(w, row.thing), row.key),
        ok = (x: any) => typeof x === "number" && Number.isFinite(x),
        fit = (x: number) => Math.max(f!.min!, Math.min(f!.max!, x));
      const value = (v: any) =>
        sort === "num" ? (ok(v) ? fit(v) : undefined)
        : sort === "vec" ? (Array.isArray(v) && v.length === 3 && v.every(ok) ? v.map(fit) : undefined)
        : sort === "col" ? (/^#[0-9a-f]{6}$/i.test(v) ? v : undefined)
        : sort === "strike" ? (ok(v) ? Math.max(0, Math.min(2, v)) : 1)
        : sort === "shown" ? (v ? 1 : 0)
        : v === CAMERA || find(w, String(v))?.type === "shot" ? v : undefined;
      let keys: Key[] = [];
      for (const k of l.keys.slice(0, MOST_KEYS)) {
        const v = value(k?.v);
        if (v !== undefined && ok(k.at) && k.at >= 0 && k.at <= 64) keys = keyed(keys, { at: k.at, v, ease: eases.includes(k.ease) ? k.ease : "soft" });
      }
      if (keys.length) lanes.push({ ...row, keys });
    }
    return lanes.length || p.loop ? { loop: loops.includes(p.loop) ? p.loop : 0, lanes } : null;
  });
  return list.some(Boolean) || raw.off ? { ...(raw.off ? { off: true } : {}), parts: list } : undefined;
}
/** Words for a row: whose it is, and what. */
export function named(w: World, l: { thing: string; key: string }): [string, string] {
  const t = find(w, l.thing)!;
  return l.key === SHOT ? ["Camera", "which shot"] : [t.id === AIR ? "Air" : t.name, l.key === STRIKE ? "strikes" : l.key === SHOWN ? "shows" : kindOf[t.type].fields.find((f) => f.key === l.key)!.label];
}
