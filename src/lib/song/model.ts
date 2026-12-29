// When everything plays: regions for the instruments of a patch, and for whole
// patches in a song. Plain, immutable data and the changes to it. Nothing in here
// plays, draws or keeps anything. All times are in cycles, from 0.
//
// The same shape is used at both scales. In a patch a lane is an instrument or a
// group. In a song a lane is a patch, and a clip on it is one time that it plays.
import type { Patch } from "../patch/graph";

export type Ease = "line" | "step" | "soft";
/** `ease` says how it goes from here to the next point. */
export type Point = { at: number; v: number; ease?: Ease };
/** A value that moves by itself. `to` is "module/value", "level" or "pan" on a clip,
 *  and "level/lane" or "pan/lane" beside the song. `v` is 0 to 1 of its whole range. */
export type Curve = { id: string; to: string; points: Point[]; off?: boolean; /** Somebody turned it by hand meanwhile. It stays with the hand until it is given back. */ held?: boolean };
export const moves = (c: Curve) => !c.off && !c.held && c.points.length > 0;
export type Clip = {
  id: string;
  start: number;
  length: number;
  /** Where the pattern is read from: along with the song, or from its own beginning here. */
  from: "song" | "here";
  /** So many cycles into the pattern. */
  offset: number;
  /** Cycles of the pattern in one cycle of the song. */
  rate: number;
  name?: string;
  up?: number;
  gain?: number;
  pan?: number;
  /** Fades, in cycles. The picture follows the sound until it has fades of its own. */
  in?: number;
  out?: number;
  seen?: { in: number; out: number };
  /** Notes end at the right edge instead of ringing out. */
  cut?: boolean;
  /** Values that are different here, by "module/value". */
  over?: Record<string, number | string>;
  /** Curves that move with the clip. Their time counts from its left edge. */
  curves?: Curve[];
  /** A patch in a song: when its instruments play this time. Without it, as in the patch. */
  own?: Arrange;
};
export type Mode = "always" | "clips" | "off";
export type Lane = { of: string; mode: Mode; clips: Clip[] };
export type Part = { id: string; name: string; start: number; length: number };
export type Cue = {
  id: string;
  at: number;
  /** A strike in a World, once. Or Logic Lab gives one answer for a while. */
  kind: "strike" | "state";
  node: string;
  thing?: string;
  force?: number;
  state?: string;
  length?: number;
};
export type End = "on" | "once" | "repeat";
export type Arrange = {
  lanes: Lane[];
  parts: Part[];
  curves: Curve[];
  cues: Cue[];
  end: End;
  /** Longer than what is in it. */
  length?: number;
  /** Left out for a while, to hear everything as it is without it. */
  off?: boolean;
  /** The rests of the mixer, as they were before they became clips. */
  rests?: Record<string, number[]>;
};
/** A patch that the song has a playable copy of. The one that is open is the patch itself. */
export type Source = { id: string; name: string; bpm: number; patch?: Patch; /** What its tracks begin with, so that no name is used twice. */ prefix?: string; /** Where it came from, and what it looked like then. */ from?: { key: string; mark: string } };
export type Song = Arrange & { open: string; sources: Source[] };

export const SMALL = 1 / 256;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
export const tidyTime = (v: number) => +(Math.round(v * 5040 * 16) / (5040 * 16)).toFixed(9);
export const newId = () => "c" + Math.random().toString(36).slice(2, 9);
export const endOf = (c: Clip) => c.start + c.length;
export const empty = (): Arrange => ({ lanes: [], parts: [], curves: [], cues: [], end: "on" });
export const arranged = (a: Arrange | undefined): a is Arrange => !!a && !a.off && !!(a.lanes.some((l) => l.mode !== "always") || a.curves.length || a.cues.length || a.end !== "on");
export const laneOf = (a: Arrange | undefined, of: string): Lane => a?.lanes.find((l) => l.of === of) ?? { of, mode: "always", clips: [] };
export const clipOf = (a: Arrange | undefined, id: string) => a?.lanes.flatMap((l) => l.clips).find((c) => c.id === id);
/** Where the last thing in it ends. */
export const lengthOf = (a: Arrange | undefined): number =>
  Math.max(a?.length ?? 0, ...(a?.lanes ?? []).flatMap((l) => (l.mode === "clips" ? l.clips.map(endOf) : [])), ...(a?.parts ?? []).map((p) => p.start + p.length), 0);
/** How long it goes on: for ever, unless it has an end. */
export const whole = (a: Arrange | undefined) => (a && a.end !== "on" && !a.off ? Math.max(1, Math.ceil(lengthOf(a) - 1e-6)) : Infinity);

// --- changes ----------------------------------------------------------------------
export const withLane = (a: Arrange, of: string, change: Partial<Lane>): Arrange => {
  const next = { ...laneOf(a, of), ...change };
  return { ...a, lanes: a.lanes.some((l) => l.of === of) ? a.lanes.map((l) => (l.of === of ? next : l)) : [...a.lanes, next] };
};
/** Explain the two independent boundaries on the open patch. Keep the clips for undo and later arranging. */
export function playbackLimit(p: Patch) {
  const song = p.song?.off ? undefined : p.song;
  const lane = song && laneOf(song, song.open);
  const local = p.arrange?.off ? undefined : p.arrange;
  const reasons: string[] = [];
  if (lane?.mode === "off") reasons.push("Patch off");
  if (lane?.mode === "clips") {
    const [clip] = lane.clips;
    reasons.push(!clip ? "No clips" : lane.clips.length === 1 && clip.start === 0
      ? "Clip ends at " + endOf(clip) : lane.clips.length + (lane.clips.length === 1 ? " clip" : " clips"));
  }
  for (const [label, plan] of [["Song", song], ["Patch", local]] as const) {
    if (plan && plan.end !== "on") reasons.push(label + (plan.end === "once" ? " ends at " : " repeats at ") + whole(plan));
  }
  if (!reasons.length) return;
  return { label: reasons[0], detail: reasons.join(" · "),
    apply(): Patch {
      const next = { ...p };
      if (song) next.song = { ...song, ...withLane(song, song.open, { mode: "always" }), end: "on" };
      if (local && local.end !== "on") next.arrange = { ...local, end: "on" };
      return next;
    },
  };
}

export const clip = (start: number, length: number, more: Partial<Clip> = {}): Clip => ({ id: newId(), start: tidyTime(start), length: tidyTime(length), from: "song", offset: 0, rate: 1, ...more });
const cutAt = (points: Point[], x: number): { v: number; ease?: Ease } => ({ v: valueAt(points, x), ease: points.findLast((p) => p.at <= x)?.ease });
/** The curves of a part of a clip. At a new edge they stand where they stood. */
function curvesIn(list: Curve[] | undefined, from: number, to: number, scale = 1): Curve[] | undefined {
  return list?.map((c) => {
    if (near(from, 0) && c.points.every((p) => p.at <= to)) return { ...c, points: c.points.map((p) => ({ ...p, at: p.at * scale })) };
    const inside = c.points.filter((p) => p.at > from + 1e-9 && p.at < to - 1e-9),
      a = cutAt(c.points, from),
      last = c.points.at(-1)!;
    return { ...c, points: [{ at: from, ...a }, ...inside, ...(last.at >= to - 1e-9 ? [{ at: to, v: before(c.points, to) }] : [])].map((p) => ({ ...p, at: tidyTime((p.at - from) * scale) })) };
  });
}
/** What a clip becomes when its edges move. The music that is seen stays where it is. */
export function trimmed(c: Clip, start: number, end: number): Clip {
  const by = start - c.start,
    length = Math.max(SMALL, end - start);
  const curves = by >= 0 ? curvesIn(c.curves, by, by + length) : c.curves?.map((k) => ({ ...k, points: k.points.map((p) => ({ ...p, at: p.at - by })) }));
  return {
    ...c,
    start: tidyTime(start),
    length: tidyTime(length),
    offset: c.from === "here" ? tidyTime(c.offset + by * c.rate) : c.offset,
    ...(c.in ? { in: Math.min(c.in, length) } : {}),
    ...(c.out ? { out: Math.min(c.out, length) } : {}),
    ...(curves ? { curves } : {}),
  };
}
/** The same music in another length: its rate changes, and what moves with it. */
export const stretched = (c: Clip, length: number): Clip => {
  const k = length / c.length;
  return { ...c, from: "here", offset: c.from === "here" ? c.offset : tidyTime(c.start * c.rate + c.offset), length: tidyTime(length), rate: c.rate / k, ...(c.in ? { in: c.in * k } : {}), ...(c.out ? { out: c.out * k } : {}), ...(c.curves ? { curves: c.curves.map((v) => ({ ...v, points: v.points.map((p) => ({ ...p, at: p.at * k })) })) } : {}) };
};
/** A fade that a split goes through cannot be told as two fades. It becomes a curve of the level. */
function plainFades(c: Clip): Clip {
  if (!c.in && !c.out) return c;
  const old = c.curves?.find((k) => k.to === "level" && !k.off),
    places = new Set([0, c.length, ...(old?.points.map((p) => p.at) ?? [])]);
  for (let i = 0; i <= 8; i++) (places.add(((c.in ?? 0) * i) / 8), places.add(c.length - ((c.out ?? 0) * i) / 8));
  const points = [...places].filter((x) => x >= 0 && x <= c.length).sort((a, b) => a - b).map((at) => ({ at: tidyTime(at), v: +(fadeAt(c, at) * (old ? valueAt(old.points, at) : 1)).toFixed(4) }));
  const { in: _i, out: _o, ...rest } = c;
  return { ...rest, curves: [...(c.curves ?? []).filter((k) => k !== old), { id: old?.id ?? newId(), to: "level", points }] };
}
/** Two clips that together sound like the one. A note that is held goes on over the split. */
export function split(c: Clip, at: number): [Clip, Clip] {
  const inside = (c.in && at < c.start + c.in) || (c.out && at > endOf(c) - c.out),
    k = inside ? plainFades(c) : c;
  const a = trimmed(k, k.start, at),
    b = { ...trimmed(k, at, endOf(k)), id: newId() };
  if (!inside) {
    delete a.out;
    delete b.in;
  }
  // What rings over the split would be cut in the middle otherwise.
  delete a.cut;
  return [a, b];
}
/** Clips put on a lane. What they cover is trimmed, split or taken away. */
export function laid(clips: Clip[], add: Clip[]): Clip[] {
  let list = clips.filter((c) => !add.some((n) => n.id === c.id));
  for (const n of add)
    list = list.flatMap((c) => {
      const s = n.start,
        e = endOf(n);
      if (endOf(c) <= s + 1e-6 || c.start >= e - 1e-6) return [c];
      const out: Clip[] = [];
      if (c.start < s - 1e-6) out.push(trimmed(c, c.start, s));
      if (endOf(c) > e + 1e-6) out.push({ ...trimmed(c, e, endOf(c)), ...(c.start < s - 1e-6 ? { id: newId() } : {}) });
      return out;
    });
  return [...list, ...add].sort((a, b) => a.start - b.start);
}
/** What would be covered, in words, before it is done. */
export function covers(clips: Clip[], add: Clip[]): string {
  const hit = clips.filter((c) => !add.some((n) => n.id === c.id) && add.some((n) => c.start < endOf(n) - 1e-6 && endOf(c) > n.start + 1e-6)),
    gone = hit.filter((c) => add.some((n) => n.start <= c.start + 1e-6 && endOf(n) >= endOf(c) - 1e-6)).length;
  return !hit.length ? "" : gone === hit.length ? `replaces ${gone} clip${gone > 1 ? "s" : ""}` : `trims ${hit.length - gone} clip${hit.length - gone > 1 ? "s" : ""}${gone ? `, replaces ${gone}` : ""}`;
}
export function put(a: Arrange, of: string, add: Clip[]): Arrange {
  return withLane(a, of, { mode: "clips", clips: laid(laneOf(a, of).clips, add) });
}
export const changed = (a: Arrange, ids: string[], how: (c: Clip) => Clip): Arrange => ({ ...a, lanes: a.lanes.map((l) => (l.clips.some((c) => ids.includes(c.id)) ? { ...l, clips: l.clips.map((c) => (ids.includes(c.id) ? how(c) : c)) } : l)) });
/** The lane stays a lane of clips, so that nothing sounds because something was taken away. */
export const without = (a: Arrange, ids: string[]): Arrange => ({ ...a, lanes: a.lanes.map((l) => (l.clips.some((c) => ids.includes(c.id)) ? { ...l, clips: l.clips.filter((c) => !ids.includes(c.id)) } : l)) });
/** Clips in other places, also on other lanes. */
export function moved(a: Arrange, list: { clip: Clip; of: string }[]): Arrange {
  let next = without(a, list.map((m) => m.clip.id));
  for (const of of new Set(list.map((m) => m.of))) next = put(next, of, list.filter((m) => m.of === of).map((m) => m.clip));
  return next;
}
const again = (c: Clip): Clip => ({ ...c, id: newId(), ...(c.curves ? { curves: c.curves.map((k) => ({ ...k, id: newId() })) } : {}) });
/** Copies, placed after what was copied, once or more. */
export function repeated(a: Arrange, ids: string[], times = 1): { next: Arrange; ids: string[] } {
  const lanes = a.lanes.flatMap((l) => l.clips.filter((c) => ids.includes(c.id)).map((c) => ({ of: l.of, c })));
  if (!lanes.length) return { next: a, ids };
  const from = Math.min(...lanes.map((k) => k.c.start)),
    long = Math.max(...lanes.map((k) => endOf(k.c))) - from,
    out = Array.from({ length: times }, (_, i) => lanes.map((k) => ({ of: k.of, clip: { ...again(k.c), start: tidyTime(k.c.start + long * (i + 1)) } }))).flat();
  let next = a;
  for (const of of new Set(out.map((m) => m.of))) next = put(next, of, out.filter((m) => m.of === of).map((m) => m.clip));
  return { next, ids: out.map((m) => m.clip.id) };
}

// --- sections -----------------------------------------------------------------------
/** What lies between two times, counted from the first. */
function piece(a: Arrange, from: number, to: number): Pick<Arrange, "lanes" | "curves" | "cues"> {
  return {
    lanes: a.lanes.map((l) => ({ ...l, clips: l.clips.filter((c) => c.start < to - 1e-6 && endOf(c) > from + 1e-6).map((c) => shiftedClip(trimmed(c, Math.max(from, c.start), Math.min(to, endOf(c))), -from)) })),
    curves: a.curves.map((c) => ({ ...c, points: c.points.filter((p) => p.at >= from - 1e-6 && p.at < to - 1e-6).map((p) => ({ ...p, at: p.at - from })) })),
    cues: a.cues.filter((c) => c.at >= from - 1e-6 && c.at < to - 1e-6).map((c) => ({ ...c, at: c.at - from })),
  };
}
const shiftedClip = (c: Clip, by: number): Clip => ({ ...c, start: tidyTime(c.start + by) });
/** The time after another time is moved, for everything in it. */
export function made(a: Arrange, order: { part?: Part; from: number; to: number; copy?: boolean }[]): Arrange {
  let at = 0;
  const out: Arrange = { ...a, lanes: a.lanes.map((l) => ({ ...l, clips: [] })), curves: a.curves.map((c) => ({ ...c, points: [] })), cues: [], parts: [] },
    used = new Set<string>(),
    /** Which clip the last piece on each lane was cut from. */
    cutFrom: string[] = [];
  for (const o of order) {
    const p = piece(a, o.from, o.to);
    p.lanes.forEach((l, i) => {
      for (const c of l.clips) {
        const fresh = o.copy || used.has(c.id),
          next = shiftedClip(fresh ? again(c) : c, at),
          last = out.lanes[i].clips.at(-1);
        // A copy of a section is not the same clip, also when it follows at once.
        const from = c.id + (o.copy ? " again" : ""),
          one = cutFrom[i] === from;
        used.add(c.id);
        cutFrom[i] = from;
        // One clip that went over the edge between two sections is still one, when they still follow each other.
        if (last && one && joins(last, next)) out.lanes[i].clips[out.lanes[i].clips.length - 1] = { ...last, length: tidyTime(last.length + next.length), ...(next.out ? { out: next.out } : {}) };
        else out.lanes[i].clips.push(next);
      }
    });
    p.curves.forEach((c, i) => out.curves[i].points.push(...c.points.map((k) => ({ ...k, at: tidyTime(k.at + at) }))));
    out.cues.push(...p.cues.map((c) => ({ ...c, at: tidyTime(c.at + at), ...(o.copy ? { id: newId() } : {}) })));
    if (o.part) out.parts.push({ ...o.part, start: tidyTime(at), ...(o.copy ? { id: newId() } : {}) });
    at += o.to - o.from;
  }
  return out;
}
const joins = (a: Clip, b: Clip) => {
  const { id: _a, start: s, length: n, offset: o, out: _o, ...x } = a,
    { id: _b, start: t, length: _m, offset: q, out: _p, in: i, ...y } = b;
  return near(s + n, t) && !i && !a.curves && !b.curves && near(a.from === "here" ? o + n * a.rate : o, q) && JSON.stringify({ ...x, in: undefined }) === JSON.stringify({ ...y, in: undefined });
};
/** The song as pieces, with the sections as they lie and whatever is between them. */
export function pieces(a: Arrange): { part?: Part; from: number; to: number; copy?: boolean }[] {
  const list: { part?: Part; from: number; to: number }[] = [],
    end = Math.max(lengthOf(a), ...a.cues.map((c) => c.at + SMALL), ...a.curves.flatMap((c) => c.points.map((p) => p.at + SMALL)));
  let at = 0;
  for (const part of [...a.parts].sort((x, y) => x.start - y.start)) {
    if (part.start > at + 1e-6) list.push({ from: at, to: part.start });
    list.push({ part, from: part.start, to: part.start + part.length });
    at = part.start + part.length;
  }
  if (end > at + 1e-6) list.push({ from: at, to: end });
  return list;
}
/** A section earlier or later among the others, with everything in it. */
export function reordered(a: Arrange, id: string, by: -1 | 1): Arrange {
  const list = pieces(a),
    i = list.findIndex((k) => k.part?.id === id);
  let j = i + by;
  while (list[j] && !list[j].part) j += by;
  if (i < 0 || !list[j]) return a;
  [list[i], list[j]] = [list[j], list[i]];
  return made(a, list);
}
export function doubled(a: Arrange, id: string): Arrange {
  const list = pieces(a),
    i = list.findIndex((k) => k.part?.id === id);
  return i < 0 ? a : made(a, [...list.slice(0, i + 1), { ...list[i], copy: true }, ...list.slice(i + 1)]);
}
/** A section and the time it took. */
export const taken = (a: Arrange, id: string): Arrange => made(a, pieces(a).filter((k) => k.part?.id !== id));

/** Rests in the mixer as clips. The rests are taken away in the patch, and kept here, so that nothing is held back twice. */
export function fromRests(p: Patch): Patch {
  const a = p.arrange ?? empty(),
    total = p.sections.reduce((s, k) => s + k.length, 0),
    ids = p.cables.filter((c) => c.to === "mixer").map((c) => c.from).filter((id) => p.channels[id]?.rests.length && laneOf(a, id).mode === "always");
  let at = 0;
  const parts = p.sections.map((s) => ({ id: newId(), name: s.name, start: (at += s.length) - s.length, length: s.length }));
  let next: Arrange = { ...a, end: a.end === "on" ? "repeat" : a.end, length: Math.max(a.length ?? 0, total), parts: a.parts.length ? a.parts : parts, rests: { ...a.rests, ...Object.fromEntries(ids.map((id) => [id, p.channels[id].rests])) } };
  for (const id of ids) {
    const clips: Clip[] = [];
    parts.forEach((s, i) => {
      if (p.channels[id].rests.includes(i)) return;
      const last = clips.at(-1);
      if (last && near(endOf(last), s.start)) last.length += s.length;
      else clips.push(clip(s.start, s.length));
    });
    next = withLane(next, id, { mode: "clips", clips });
  }
  return { ...p, arrange: next, channels: Object.fromEntries(Object.entries(p.channels).map(([id, c]) => [id, ids.includes(id) ? { ...c, rests: [] } : c])) };
}
export function toRests(p: Patch): Patch {
  const { rests, ...a } = p.arrange!;
  let next: Arrange = a;
  for (const id of Object.keys(rests ?? {})) next = withLane(next, id, { mode: "always", clips: [] });
  return { ...p, arrange: { ...next, end: "on" }, channels: { ...p.channels, ...Object.fromEntries(Object.entries(rests ?? {}).map(([id, r]) => [id, { ...(p.channels[id] ?? { level: 0.8 }), rests: r }])) } };
}

// --- values over time ---------------------------------------------------------------
const shapes: Record<Ease, (k: number) => number> = { line: (k) => k, step: () => 0, soft: (k) => k * k * (3 - 2 * k) };
export function valueAt(points: Point[], t: number): number {
  if (!points.length) return 0;
  let i = points.findLastIndex((p) => p.at <= t + 1e-9);
  if (i < 0) return points[0].v;
  const a = points[i],
    b = points[i + 1];
  return b ? a.v + (b.v - a.v) * shapes[a.ease ?? "line"]((t - a.at) / (b.at - a.at)) : a.v;
}
/** Where it was heading just before a time, so that a step at the very edge is not heard too early. */
const before = (points: Point[], t: number) => {
  const i = points.findLastIndex((p) => p.at < t - 1e-9);
  return points[i]?.ease === "step" ? points[i].v : valueAt(points, t);
};
export function pointed(c: Curve, at: number, v: number, ease?: Ease): Curve {
  const old = c.points.find((p) => near(p.at, at));
  return { ...c, points: [...c.points.filter((p) => p !== old), { at: tidyTime(Math.max(0, at)), v: Math.max(0, Math.min(1, v)), ...(ease ?? old?.ease ? { ease: ease ?? old?.ease } : {}) }].sort((a, b) => a.at - b.at) };
}
/** How loud a clip is because of its fades, at a time from its left edge. Two that cross are equally loud all the way. */
export function fadeAt(c: Pick<Clip, "length" | "in" | "out">, x: number): number {
  const k = Math.max(0, Math.min(1, c.in ? x / c.in : 1)),
    o = Math.max(0, Math.min(1, c.out ? (c.length - x) / c.out : 1));
  return Math.sin((k * Math.PI) / 2) * Math.sin((o * Math.PI) / 2);
}

// --- where the music is -------------------------------------------------------------
/** A stretch of clock time, and what is read then. */
export type Flow = { from: number; to: number; at: number; rate: number; clip?: Clip };
export const readAt = (f: Flow, t: number) => f.at + (t - f.from) * f.rate;
/** Where in the pattern a clip begins to read. */
export const begins = (c: Clip) => (c.from === "here" ? c.offset : c.start * c.rate + c.offset);
/** Through the lane: only what lies in its clips goes on. */
export function through(list: Flow[], l: Lane): Flow[] {
  if (l.mode === "always") return list;
  if (l.mode === "off") return [];
  return list.flatMap((f) =>
    l.clips.flatMap((c) => {
      const from = f.from + Math.max(0, (c.start - f.at) / f.rate),
        to = Math.min(f.to, f.from + (endOf(c) - f.at) / f.rate);
      return to > from + 1e-12 ? [{ from, to, at: begins(c) + (readAt(f, from) - c.start) * c.rate, rate: f.rate * c.rate, clip: c }] : [];
    }),
  );
}
/** A song that has an end stops there, or begins again. */
export function round(list: Flow[], a: Arrange | undefined): Flow[] {
  const long = whole(a);
  if (long === Infinity) return list;
  return list.flatMap((f) => {
    const out: Flow[] = [];
    for (let from = f.from; from < f.to - 1e-12; ) {
      const t = readAt(f, from),
        pass = Math.floor(t / long + 1e-9);
      if (a!.end === "once" && pass > 0) break;
      const to = Math.min(f.to, from + ((pass + 1) * long - t) / f.rate);
      if (to <= from) break;
      out.push({ ...f, from, to, at: Math.max(0, t - pass * long) });
      from = to;
    }
    return out;
  });
}
export type Move = { at: number; from: number; loop: { start: number; length: number } | null };
/** What the transport reads between two times of the clock. */
export function played(from: number, to: number, move: Move): Flow[] {
  const out: Flow[] = [];
  let t = Math.max(from, move.at);
  if (!move.loop) return to > t ? [{ from: t, to, at: move.from + t - move.at, rate: 1 }] : [];
  const { length } = move.loop;
  while (to > t + 1e-12) {
    const pass = Math.floor((t - move.at) / length + 1e-9),
      end = Math.min(to, move.at + (pass + 1) * length);
    out.push({ from: t, to: end, at: move.from + Math.max(0, t - move.at - pass * length), rate: 1 });
    t = end;
  }
  return out;
}
/** Cues that the music passed. One at the left edge is passed, one at the right edge is not yet. */
export const passed = (list: Flow[], cues: Cue[]): { cue: Cue; at: number }[] =>
  list.flatMap((f) => cues.flatMap((cue) => (cue.at >= f.at - 1e-7 && cue.at < readAt(f, f.to) - 1e-7 ? [{ cue, at: f.from + (cue.at - f.at) / f.rate }] : []))).sort((a, b) => a.at - b.at);
/** Only when, and not what: how a group lets its members through. */
export const gate = (l: Lane): Lane => ({ ...l, clips: l.clips.map((c) => ({ ...c, from: "song", offset: 0, rate: 1 })) });
export const topOf = (p: Patch): Arrange | undefined => (p.song && !p.song.off ? p.song : p.arrange);
/** What the open patch reads then: its own time, whichever song it is in. */
export function inPatch(p: Patch, list: Flow[]): Flow[] {
  if (p.song && !p.song.off) return through(round(list, p.song), laneOf(p.song, p.song.open)).flatMap((f) => round([f], f.clip?.own ?? p.arrange));
  return round(list, p.arrange);
}
/** The arrangement that counts for the open patch in one of its places. */
export const localOf = (p: Patch, f?: Flow): Arrange | undefined => {
  const a = (p.song && !p.song.off && f?.clip && p.song.lanes.some((l) => l.clips.includes(f.clip!)) ? f.clip.own : undefined) ?? p.arrange;
  return a?.off ? undefined : a;
};

// --- sources ------------------------------------------------------------------------
export const sourceName = (s: Song, id: string) => s.sources.find((k) => k.id === id)?.name ?? "";
const bare = (p: Patch): Patch => {
  const { song: _, ...rest } = p;
  return rest;
};
export const patchOf = (p: Patch, id: string): Patch | undefined => (!p.song || p.song.open === id ? bare(p) : p.song.sources.find((s) => s.id === id)?.patch);
/** Every patch in it: itself, and the others of the song. */
export const patchesIn = (p: Patch | undefined): Patch[] => (p ? [p, ...(p.song?.sources ?? []).flatMap((s) => (s.id !== p.song!.open && s.patch ? [s.patch] : []))] : []);
/** Another patch of the song is the one that is worked on. What is heard is the same. */
export function turnedTo(p: Patch, id: string): Patch {
  const to = p.song?.sources.find((s) => s.id === id);
  if (!to?.patch || p.song!.open === id) return p;
  return { ...to.patch, played: p.played, code: p.code, song: { ...p.song!, open: id, sources: p.song!.sources.map((s) => (s.id === id ? { ...s, patch: undefined } : s.id === p.song!.open ? { ...s, patch: { ...bare(p), code: "" } } : s)) } };
}
/** The patch becomes the first of a song, and plays the whole of it as before. */
export function songOf(p: Patch, name: string, bpm: number): Patch {
  if (p.song) return p;
  const id = newId();
  return { ...p, song: { ...empty(), end: "once", open: id, sources: [{ id, name, bpm }], lanes: [{ of: id, mode: "clips", clips: [clip(0, Math.max(4, Math.ceil(lengthOf(p.arrange)) || p.sections.reduce((s, k) => s + k.length, 0)), { from: "here" })] }] } };
}
/** Everything in a patch gets a name of its own, so that two copies never answer for each other. The new names
 *  come from the old ones, so a later version of the same patch gets the same names again. */
const TAG = /^c\w{7}_/;
export function renewed(p: Patch, tag: string): Patch {
  const deep = renaming(p, tag);
  // Worlds, shaders and rules have names of their own inside them, which nothing outside them uses.
  return { ...deep({ ...bare(p), nodes: [] }), nodes: p.nodes.map((n) => ({ ...n, id: deep(n.id) })) };
}
function renaming(p: Patch, tag: string) {
  const ids = new Set([...p.nodes.map((n) => n.id).filter((id) => id !== "mixer"), ...(p.groups ?? []).map((g) => g.id), ...(p.arrange?.lanes ?? []).flatMap((l) => l.clips.map((c) => c.id)), ...(p.arrange?.cues ?? []).map((c) => c.id), ...(p.arrange?.parts ?? []).map((c) => c.id)]),
    to = new Map([...ids].map((id) => [id, (tag + "_" + id.replace(TAG, "")).slice(0, 40)]));
  const name = (s: string) => to.get(s) ?? (s.includes("/") ? s.split("/").map((k) => to.get(k) ?? k).join("/") : s);
  const deep = (v: any): any => (typeof v === "string" ? name(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [name(k), deep(x)])) : v);
  return deep as <T>(v: T) => T;
}
const word = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim();
/** A patch comes into the song as a copy that the song owns. */
export function added(p: Patch, one: { name: string; bpm: number; patch: Patch; from?: Source["from"] }, at: number, length?: number): { next: Patch; source: string; clip: string } | undefined {
  const song = p.song;
  if (!song || one.patch.song) return;
  const id = newId(),
    own = renewed(one.patch, id),
    long = length ?? Math.max(4, Math.ceil(lengthOf(own.arrange)) || own.sections.reduce((s, k) => s + k.length, 0)),
    names = new Set(song.sources.map((s) => s.prefix ?? "")),
    base = word(one.name) || "Patch";
  let prefix = base;
  for (let i = 2; names.has(prefix); i++) prefix = base + " " + i;
  const c = clip(at, long, { from: "here" });
  return { next: { ...p, song: { ...song, sources: [...song.sources, { id, name: one.name, bpm: one.bpm, patch: { ...own, code: "" }, prefix, ...(one.from ? { from: one.from } : {}) }], lanes: [...song.lanes, { of: id, mode: "clips", clips: [c] }] } }, source: id, clip: c.id };
}
/** This time it plays gets a patch of its own. The others keep theirs. */
export function independent(p: Patch, clipId: string): Patch {
  const song = p.song!,
    lane = song.lanes.find((l) => l.clips.some((c) => c.id === clipId))!,
    c = lane.clips.find((k) => k.id === clipId)!,
    from = song.sources.find((s) => s.id === lane.of)!,
    patch = patchOf(p, lane.of)!;
  const { own, ...plain } = c,
    /** The original has its own names without a tag. */
    made = added({ ...p, song: { ...song, lanes: song.lanes.map((l) => (l === lane ? { ...l, clips: l.clips.filter((k) => k !== c) } : l)) } }, { name: from.name + " copy", bpm: from.bpm, patch: { ...patch, ...(own ? { arrange: own } : {}) } }, c.start, c.length)!;
  return { ...made.next, song: { ...made.next.song!, lanes: made.next.song!.lanes.map((l) => (l.of === made.source ? { ...l, clips: [renaming(patch, made.source)(plain)] } : l)) } };
}
/** Without a patch, and without every time it plays. The one that is open cannot go. */
export function dropped(p: Patch, id: string): Patch {
  const song = p.song!;
  if (song.open === id) {
    const other = song.sources.find((s) => s.id !== id);
    return other ? dropped(turnedTo(p, other.id), id) : p;
  }
  return { ...p, song: { ...song, sources: song.sources.filter((s) => s.id !== id), lanes: song.lanes.filter((l) => l.of !== id) } };
}
/** Only the open patch, as it is without the song. */
export const alone = (p: Patch) => bare(p);

// --- files --------------------------------------------------------------------------
const finite = (v: any): v is number => typeof v === "number" && Number.isFinite(v),
  fit = (v: any, a: number, b: number, or: number) => (finite(v) ? Math.max(a, Math.min(b, v)) : or),
  id = (v: any) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : newId()),
  text = (v: any, most = 40) => (typeof v === "string" ? v.slice(0, most) : ""),
  LONGEST = 1e6;
const list = (v: any, most: number): any[] => (Array.isArray(v) ? v.slice(0, most).filter((x) => x && typeof x === "object") : []);
function cleanedCurves(raw: any): Curve[] {
  return list(raw, 400).flatMap((c) => {
    if (typeof c.to !== "string" || !/^[\w-]+(\/[\w-]+)?$/.test(c.to)) return [];
    const points = list(c.points, 4000).filter((p) => finite(p.at) && finite(p.v)).map((p) => ({ at: fit(p.at, 0, LONGEST, 0), v: fit(p.v, 0, 1, 0), ...(["step", "soft"].includes(p.ease) ? { ease: p.ease as Ease } : {}) })).sort((a, b) => a.at - b.at);
    return points.length ? [{ id: id(c.id), to: c.to, points, ...(c.off ? { off: true } : {}), ...(c.held ? { held: true } : {}) }] : [];
  });
}
function cleanedClip(c: any, inSong: boolean): Clip | undefined {
  if (!finite(c.start) || !finite(c.length) || c.length <= 0) return;
  const over = Object.fromEntries(Object.entries(c.over && typeof c.over === "object" ? c.over : {}).filter(([k, v]) => /^[\w-]+\/[\w-]+$/.test(k) && (finite(v) || typeof v === "string")).slice(0, 200).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 80) : v])) as Record<string, number | string>,
    curves = cleanedCurves(c.curves),
    length = fit(c.length, SMALL, LONGEST, 1),
    own = inSong ? cleanedArrange(c.own) : undefined;
  return {
    id: id(c.id), start: fit(c.start, 0, LONGEST, 0), length, from: c.from === "here" ? "here" : "song", offset: fit(c.offset, -LONGEST, LONGEST, 0), rate: fit(c.rate, 1 / 64, 64, 1),
    ...(text(c.name) ? { name: text(c.name) } : {}),
    ...(c.up && finite(c.up) ? { up: fit(c.up, -48, 48, 0) } : {}),
    ...(finite(c.gain) ? { gain: fit(c.gain, 0, 2, 1) } : {}),
    ...(finite(c.pan) ? { pan: fit(c.pan, 0, 1, 0.5) } : {}),
    ...(finite(c.in) && c.in > 0 ? { in: Math.min(length, c.in) } : {}),
    ...(finite(c.out) && c.out > 0 ? { out: Math.min(length, c.out) } : {}),
    ...(c.seen && finite(c.seen.in) && finite(c.seen.out) ? { seen: { in: fit(c.seen.in, 0, length, 0), out: fit(c.seen.out, 0, length, 0) } } : {}),
    ...(c.cut ? { cut: true } : {}),
    ...(Object.keys(over).length ? { over } : {}),
    ...(curves.length ? { curves } : {}),
    ...(own ? { own } : {}),
  };
}
export function cleanedArrange(raw: any, inSong = false): Arrange | undefined {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.lanes)) return;
  const seen = new Set<string>(),
    lanes = list(raw.lanes, 400).flatMap((l): Lane[] => {
      if (typeof l.of !== "string" || seen.has(l.of)) return [];
      seen.add(l.of);
      const clips = list(l.clips, 4000).map((c) => cleanedClip(c, inSong)).filter((c) => !!c).sort((a, b) => a.start - b.start);
      return [{ of: l.of, mode: ["always", "off"].includes(l.mode) ? l.mode : "clips", clips: clips.reduce<Clip[]>((all, c) => (all.length && endOf(all.at(-1)!) > c.start + 1e-6 ? laid(all, [c]) : [...all, c]), []) }];
    });
  const rests = raw.rests && typeof raw.rests === "object" ? (Object.fromEntries(Object.entries(raw.rests).filter(([, r]) => Array.isArray(r) && r.every(Number.isInteger))) as Record<string, number[]>) : undefined;
  return {
    lanes,
    parts: list(raw.parts, 400).filter((p) => finite(p.start) && finite(p.length) && p.length > 0).map((p) => ({ id: id(p.id), name: text(p.name) || "Section", start: fit(p.start, 0, LONGEST, 0), length: fit(p.length, SMALL, LONGEST, 1) })).sort((a, b) => a.start - b.start),
    curves: cleanedCurves(raw.curves),
    cues: list(raw.cues, 4000).filter((c) => finite(c.at) && typeof c.node === "string").map((c) => ({ id: id(c.id), at: fit(c.at, 0, LONGEST, 0), node: text(c.node), ...(c.kind === "state" ? { kind: "state" as const, state: text(c.state), length: fit(c.length, 1, LONGEST, 1) } : { kind: "strike" as const, thing: text(c.thing), force: fit(c.force, 0, 2, 1) }) })),
    end: ["once", "repeat"].includes(raw.end) ? raw.end : "on",
    ...(finite(raw.length) && raw.length > 0 ? { length: fit(raw.length, 1, LONGEST, 1) } : {}),
    ...(raw.off ? { off: true } : {}),
    ...(rests && Object.keys(rests).length ? { rests } : {}),
  };
}
/** `clean` reads a patch. A song inside a song is left out, so nothing can hold itself. */
export function cleanedSong(raw: any, clean: (raw: any) => Patch | undefined): Song | undefined {
  const a = cleanedArrange(raw, true);
  if (!a || typeof raw.open !== "string") return;
  const sources = list(raw.sources, 64).flatMap((s): Source[] => {
    const patch = s.id === raw.open ? undefined : clean({ ...s.patch, song: undefined });
    if (typeof s.id !== "string" || (s.id !== raw.open && !patch)) return [];
    return [{ id: s.id, name: text(s.name, 60) || "Patch", bpm: fit(s.bpm, 20, 400, 120), ...(patch ? { patch } : {}), ...(text(s.prefix) ? { prefix: word(text(s.prefix)) } : {}), ...(typeof s.from?.key === "string" && typeof s.from?.mark === "string" ? { from: { key: s.from.key.slice(0, 80), mark: s.from.mark.slice(0, 40) } } : {}) }];
  });
  return sources.some((s) => s.id === raw.open) ? { ...a, open: raw.open, sources, lanes: a.lanes.filter((l) => sources.some((s) => s.id === l.of)) } : undefined;
}

/** A newer version of a patch that came from somewhere else, in the place of the old one. What each time it plays has of its own stays. */
export function adopted(p: Patch, id: string, one: { patch: Patch; mark: string; name: string; bpm: number }): Patch {
  const song = p.song!,
    patch = { ...renewed(one.patch, id), code: "" },
    sources = song.sources.map((s) => (s.id === id ? { ...s, bpm: one.bpm, patch: s.id === song.open ? undefined : patch, from: { key: s.from?.key ?? "", mark: one.mark } } : s));
  return song.open === id ? { ...patch, played: p.played, code: p.code, song: { ...song, sources } } : { ...p, song: { ...song, sources } };
}
/** A short mark of what a patch is, to see whether it has changed. */
export function markOf(p: Patch): string {
  const { code: _c, played: _p, ...rest } = p;
  let h = 5381;
  for (const k of JSON.stringify(rest)) h = ((h * 33) ^ k.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
/** How strong the picture of a clip is, at a time from its left edge. */
export const seenAt = (c: Clip, x: number) => fadeAt({ length: c.length, in: c.seen?.in ?? c.in, out: c.seen?.out ?? c.out }, x);
