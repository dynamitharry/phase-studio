// What happened in a take, on the timeline of the music: every note that was
// played, every control that moved, every scene that came in. Plain data that
// is saved with the project.
//
// All times are in bars, which are cycles. Whole numbers are where a bar begins,
// also when the recording began in the middle of one.
import type { Scene } from "../projects";
import { DRUMS, PPQ, tidied, type MidiTrack, type Song } from "./midi";

export type Note = {
  b: number;
  long: number;
  /** A MIDI key. For a drum, the key it has in the usual kit. */
  note: number;
  force: number;
  /** Which of the tracks of the take. */
  track: number;
  /** The code, a hand, or something that landed in a World. */
  by: "code" | "hand" | "world";
  drum?: boolean;
  /** By hand: the instrument that was played, the key as it was pressed, and the row for a drum kit. */
  node?: string;
  key?: number;
  row?: number;
};
export type Point = [b: number, v: number];
/** One control and where it went. */
export type Lane = { to: string; name: string; of: string; /** It is on or off, with nothing in between. */ step?: boolean; points: Point[] };
export type Mark = { b: number; kind: "play" | "scene" | "part" | "away"; name: string; /** The scene came by a glide, and not by itself. */ glide?: boolean; start?: number; length?: number; loop?: boolean };
/** Something that landed in a World: which module passed it on, or how it chimed. */
export type Fall = { b: number; node: string; step: number; force: number; pan: number } | { b: number; chime: { sounds: string; index: number; size: number; force: number; loud: number; tone: number } };
export type Pace = { b: number; /** Seconds from the beginning of the recording. */ s: number; cps: number };
export type Take = {
  id: string;
  name: string;
  /** When it was made, in milliseconds. */
  when: number;
  seconds: number;
  tempo: Pace[];
  tracks: string[];
  notes: Note[];
  lanes: Lane[];
  marks: Mark[];
  falls: Fall[];
  /** Everything as it was when the take began, so that it can be played again. */
  start?: Scene;
  /** Where in the song it began, and whether the music was going. */
  from: { song: number; /** How many bars the clock had gone. */ past: number; loop?: { name: string; start: number; length: number }; playing: boolean; /** Which end of the glide was home. */ home: number };
};
/** As it lies in the project. The long part is one text, so that nothing has to look through it when a knob is turned. */
export type KeptTake = { id: string; name: string; when: number; seconds: number; bars: number; data: string };

export const MOST_TAKES = 12;
const MOST_NOTES = 40000,
  MOST_POINTS = 4000,
  MOST_LANES = 160;

// --- time -----------------------------------------------------------------------
const paceAt = (list: Pace[], fits: (p: Pace) => boolean) => {
  let at = 0;
  for (let i = 1; i < list.length && fits(list[i]); i++) at = i;
  return list[at];
};
export function barAt(t: Pick<Take, "tempo">, s: number): number {
  const p = paceAt(t.tempo, (k) => k.s <= s);
  return p.b + (s - p.s) * p.cps;
}
export function secondAt(t: Pick<Take, "tempo">, b: number): number {
  const p = paceAt(t.tempo, (k) => k.b <= b);
  return p.s + (b - p.b) / p.cps;
}
export const beginOf = (t: Pick<Take, "tempo">) => barAt(t, 0);
export const endOf = (t: Pick<Take, "tempo" | "seconds">) => barAt(t, t.seconds);

// --- movements ------------------------------------------------------------------
export function valueAt(l: Lane, b: number): number {
  const p = l.points;
  if (!p.length) return 0;
  if (b <= p[0][0]) return p[0][1];
  let lo = 0,
    hi = p.length - 1;
  if (b >= p[hi][0]) return p[hi][1];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p[m][0] <= b) lo = m;
    else hi = m;
  }
  if (l.step) return p[lo][1];
  const [a, v] = p[lo],
    [c, w] = p[hi];
  return c === a ? w : v + ((w - v) * (b - a)) / (c - a);
}
/** The same line with as few points as it can do with, so that it can be edited. No place is further off than `off`. */
export function simplified(points: Point[], off = 0.006): Point[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const todo: [number, number][] = [[0, points.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!,
      [x0, y0] = points[a],
      [x1, y1] = points[b];
    let far = off,
      at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i],
        d = Math.abs(y - (x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)));
      if (d > far) ((far = d), (at = i));
    }
    if (at < 0) continue;
    keep[at] = 1;
    todo.push([a, at], [at, b]);
  }
  return points.filter((_, i) => keep[i]);
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** A new point. On one that is there already it takes its place. */
export function pointed(l: Lane, b: number, v: number): { lane: Lane; at: number } {
  const points = l.points.filter(([x]) => Math.abs(x - b) > 1e-4),
    i = points.findIndex(([x]) => x > b),
    at = i < 0 ? points.length : i;
  points.splice(at, 0, [Math.max(0, b), clamp(v)]);
  return { lane: { ...l, points }, at };
}
/** A point can go as far as its neighbours, and no further. */
export function movedPoint(l: Lane, i: number, b: number, v: number, end = Infinity): Lane {
  const lo = l.points[i - 1]?.[0] ?? 0,
    hi = l.points[i + 1]?.[0] ?? end;
  return { ...l, points: l.points.map((p, k) => (k === i ? [clamp(b, lo, hi), clamp(l.step ? Math.round(v) : v)] : p)) };
}
export const withoutPoint = (l: Lane, i: number): Lane => ({ ...l, points: l.points.filter((_, k) => k !== i) });

// --- as MIDI --------------------------------------------------------------------
/** What was played, as a song for a MIDI file. Drums become a track of their own, on the channel that drums have. */
export function songOf(t: Take, ppq = PPQ): Song {
  const beat = 4 * ppq,
    tracks: MidiTrack[] = [];
  let channel = 0;
  t.tracks.forEach((name, i) => {
    const mine = t.notes.filter((n) => n.track === i);
    if (!mine.length) return;
    // How loud a track is belongs to the track. What is left is how the notes differ.
    const loud = Math.max(0.01, ...mine.map((n) => n.force)),
      as = (list: Note[], ch: number, called: string) => {
        if (list.length)
          tracks.push({
            name: called,
            volume: clamp(Math.round(127 * Math.sqrt(loud)), 1, 127),
            notes: tidied(list.map((n) => ({ tick: Math.max(0, Math.round(n.b * beat)), long: Math.max(1, Math.round((n.b + n.long) * beat) - Math.round(n.b * beat)), note: clamp(Math.round(n.note), 0, 127), force: clamp(Math.round((120 * n.force) / loud), 1, 127), channel: ch }))),
          });
      };
    const drums = mine.filter((n) => n.drum),
      tones = mine.filter((n) => !n.drum);
    if (tones.length) {
      as(tones, channel, name);
      channel = (channel + 1) % 16;
      if (channel === DRUMS) channel++;
    }
    as(drums, DRUMS, tones.length ? name + " drums" : name);
  });
  const tempo: Song["tempo"] = [];
  t.tempo.forEach((p, i) => {
    const bpm = Math.round(p.cps * 240 * 1000) / 1000,
      was = tempo.at(-1);
    if (was && Math.abs(was.bpm - bpm) < 0.005) return;
    const tick = i ? Math.max(0, Math.round(p.b * beat)) : 0;
    if (was && was.tick === tick) was.bpm = bpm;
    else tempo.push({ tick, bpm });
  });
  return { ppq, name: t.name, tempo, tracks };
}

// --- saved ----------------------------------------------------------------------
const sign = (v: any): v is string => typeof v === "string" && /^[\w-]{4,60}$/.test(v);
const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : ""),
  number = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or),
  list = (v: any, most: number): any[] => (Array.isArray(v) ? v.slice(0, most) : []),
  FAR = 1e5,
  BY = ["code", "hand", "world"] as const;
const short = (v: number, n = 5) => +v.toFixed(n);
/** Notes are many, so each is only a row of numbers. */
const packed = (n: Note): unknown[] => {
  const row: unknown[] = [short(n.b), short(n.long), short(n.note, 2), short(n.force, 3), n.track, BY.indexOf(n.by), n.drum ? 1 : 0];
  if (n.node !== undefined) row.push(n.node, n.key ?? n.note, n.row ?? 0);
  return row;
};
export function keep(t: Take): KeptTake {
  return {
    id: t.id, name: t.name, when: t.when, seconds: short(t.seconds), bars: short(endOf(t) - beginOf(t), 3),
    data: JSON.stringify({ ...t, notes: t.notes.map(packed), lanes: t.lanes.map((l) => ({ ...l, points: l.points.map(([b, v]) => [short(b), short(v)]) })) }),
  };
}
/** What a take says, whatever it was that somebody put in the file. Nothing when there is no take in it. */
export function cleanedTake(raw: any, scene: (raw: any) => Scene | undefined = () => undefined): Take | undefined {
  if (!raw || typeof raw !== "object") return;
  const seconds = number(raw.seconds, 0, 7200, 0);
  if (!seconds) return;
  const tempo: Pace[] = [];
  for (const p of list(raw.tempo, 5000)) {
    const cps = number(p?.cps, 0.001, 100, 0),
      s = number(p?.s, 0, 7200, -1),
      b = number(p?.b, 0, FAR, -1),
      was = tempo.at(-1);
    if (cps && s >= 0 && b >= 0 && (!was || (s >= was.s && b >= was.b))) tempo.push({ b, s, cps });
  }
  if (!tempo.length) tempo.push({ b: 0, s: 0, cps: 0.5 });
  tempo[0].s = 0;
  const tracks = list(raw.tracks, 128).map((n) => word(n, 60) || "Track"),
    notes: Note[] = [],
    lanes: Lane[] = [],
    marks: Mark[] = [],
    falls: Fall[] = [];
  for (const r of list(raw.notes, MOST_NOTES)) {
    if (!Array.isArray(r) || !r.slice(0, 5).every((v) => Number.isFinite(v)) || !tracks[r[4]]) continue;
    const n: Note = { b: clamp(r[0], 0, FAR), long: clamp(r[1], 0, 1000), note: clamp(r[2], 0, 127), force: clamp(r[3]), track: r[4], by: BY[r[5]] ?? "code", ...(r[6] ? { drum: true } : {}) };
    if (typeof r[7] === "string" && /^[\w-]{0,40}$/.test(r[7])) Object.assign(n, { node: r[7], key: number(r[8], 0, 127, n.note), row: Math.round(number(r[9], 0, 15, 0)) });
    notes.push(n);
  }
  for (const l of list(raw.lanes, MOST_LANES)) {
    const to = word(l?.to, 160),
      points = list(l?.points, MOST_POINTS).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p): Point => [clamp(p[0], 0, FAR), clamp(p[1])]);
    if (to && points.length && !lanes.some((o) => o.to === to)) lanes.push({ to, name: word(l.name, 80) || to, of: word(l.of, 80), ...(l.step ? { step: true } : {}), points: points.sort((a, b) => a[0] - b[0]) });
  }
  for (const m of list(raw.marks, 2000))
    if (["play", "scene", "part", "away"].includes(m?.kind) && Number.isFinite(m.b))
      marks.push({ b: clamp(m.b, 0, FAR), kind: m.kind, name: word(m.name, 80), ...(m.glide ? { glide: true } : {}), ...(m.kind === "part" ? { start: number(m.start, 0, FAR, 0), length: number(m.length, 0, FAR, 0), loop: !!m.loop } : {}) });
  for (const f of list(raw.falls, MOST_NOTES)) {
    const b = number(f?.b, 0, FAR, -1);
    if (b < 0) continue;
    if (f.chime) falls.push({ b, chime: { sounds: word(f.chime.sounds, 20), index: Math.round(number(f.chime.index, 0, 1e4, 0)), size: number(f.chime.size, 0.001, 100, 0.2), force: number(f.chime.force, 0, 1, 0.5), loud: number(f.chime.loud, 0, 4, 1), tone: number(f.chime.tone, 0, 127, 60) } });
    else if (typeof f.node === "string" && /^[\w-]{1,40}$/.test(f.node)) falls.push({ b, node: f.node, step: Math.round(number(f.step, -200, 200, 0)), force: number(f.force, 0, 1, 0.8), pan: number(f.pan, 0, 1, 0.5) });
  }
  let start: Scene | undefined;
  try {
    start = raw.start ? scene(raw.start) : undefined;
  } catch {
    // Without it the movements can still be played over what is open.
  }
  const f = raw.from ?? {},
    loop = f.loop && number(f.loop.length, 0, FAR, 0) ? { name: word(f.loop.name, 80), start: number(f.loop.start, 0, FAR, 0), length: number(f.loop.length, 0, FAR, 1) } : undefined;
  return {
    id: sign(raw.id) ? raw.id : Math.random().toString(36).slice(2, 12),
    name: word(raw.name, 80) || "Take",
    when: number(raw.when, 0, 1e14, 0),
    seconds, tempo, tracks,
    notes: notes.sort((a, b) => a.b - b.b), lanes, marks: marks.sort((a, b) => a.b - b.b), falls: falls.sort((a, b) => a.b - b.b),
    ...(start ? { start } : {}),
    from: { song: number(f.song, 0, FAR, 0), past: Math.floor(number(f.past, 0, FAR, 0)), ...(loop ? { loop } : {}), playing: !!f.playing, home: f.home ? 1 : 0 },
  };
}
/** The takes of a project from a file. What is not one is left out. */
export function cleanedTakes(raw: any, scene?: (raw: any) => Scene | undefined): KeptTake[] {
  const out: KeptTake[] = [];
  for (const k of list(raw, MOST_TAKES)) {
    if (typeof k?.data !== "string" || k.data.length > 2e7) continue;
    try {
      const t = cleanedTake(JSON.parse(k.data), scene);
      if (!t) continue;
      if (sign(k.id)) t.id = k.id;
      if (word(k.name, 80)) t.name = word(k.name, 80);
      while (out.some((o) => o.id === t.id)) t.id += "x";
      out.push(keep(t));
    } catch {
      // One that is damaged takes none of the others with it.
    }
  }
  return out;
}
let known: { data: string; take: Take } | undefined;
/** A take, taken out of its text. It has been cleaned on its way in. */
export function opened(k: KeptTake): Take | undefined {
  if (known?.data === k.data) return { ...known.take, id: k.id, name: k.name };
  try {
    const raw = JSON.parse(k.data),
      take = cleanedTake(raw, (s) => s as Scene);
    if (!take) return;
    known = { data: k.data, take };
    return { ...take, id: k.id, name: k.name };
  } catch {}
}
