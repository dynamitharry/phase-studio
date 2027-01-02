// Machines while they play. Strudel asks for the same bars many times and in any order,
// so what a machine does is worked out once and written down, and every question is
// answered from there. What has been handed to the scheduler stays as it was: a machine
// that is changed, or touched, goes on from the first moment that nobody has heard yet.
import { Fraction, Hap, Pattern, TimeSpan, reify, silence, stack } from "@strudel/web";
import { MOST, STEPS, cleanedMachine, type Part, scales, rootNames, type Machine, type Out, type Touch } from "./machine";
import { Run, type Hold, type Note, type Ways } from "./engine";
import { named } from "./maths";

/** It starts over here even if nobody asked for it, so that any place in a song can be reached. */
export const LONGEST = 256;
/** How far before it is heard a machine is worked out while somebody plays it, in bars. */
const AHEAD = 1 / 32;
/** Milliseconds of a tick of the clock that a machine may take before it says that it is behind. */
export const patience = { ms: 24 };

export type Extra = { in?: Record<string, any>; set?: Record<string, any>; key?: [root: string, mode: string]; sections?: number[]; ways?: string; /** Somebody is moving it right now, so nothing of it is worked out long before it is heard. */ live?: boolean };
type Listener = (id: string) => void;
const told = new Set<Listener>();
/** Somebody wants to know when what a machine will play is not what it was. */
export const whenChanged = (f: Listener) => (told.add(f), () => void told.delete(f));
const tell = (id: string) => told.forEach((f) => f(id));

export class Playing {
  /** Stretches between two starts, by where they begin. */
  runs = new Map<number, Run>();
  touches: Touch[];
  /** As far as somebody has heard it, or is just about to. */
  heard = -1;
  /** One more each time that what comes next has become something else. */
  version = 0;
  /** It is working itself up to here, and is silent until then. */
  behind = false;
  used = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private ways: Ways;
  /** Bars of the patterns that come in, asked for once. */
  private asked = new Map<string, { t: number; note?: number; force: number }[]>();
  extra: Extra;
  constructor(readonly id: string, readonly m: Machine, extra: Extra, touches: Touch[] = []) {
    this.extra = extra;
    this.touches = [...(m.touches ?? []), ...touches].sort((a, b) => a.at - b.at);
    const [root, mode] = extra.key ?? ["D", "minor"];
    this.ways = {
      key: { root: Math.max(0, rootNames.indexOf(root)), scale: scales[mode] ?? scales.minor },
      hits: (of, from, to) => this.incoming(of, from, to),
      knob: (of, t) => this.outer(this.extra.set?.[of], t, of),
    };
    this.ways.level = (of, t) => this.outer(this.extra.in?.[of], t, of);
  }
  /** What was read at each step. It is asked for again when the machine goes back a little, and must be what it was. */
  private readings = new Map<string, Map<number, number>>();
  private incoming(of: string, from: number, to: number) {
    const p = this.extra.in?.[of], bar = Math.floor(from + 1e-9), key = of + bar;
    if (!p) return [];
    // A bar that hands are playing in is not over until it is over.
    const over = !this.extra.live || bar + 1 < this.heard;
    let list = over ? this.asked.get(key) : undefined;
    if (!list) {
      try {
        list = (over ? reify(p).queryArc(bar, bar + 1) : reify(p).queryArc(from, to)).filter((h: any) => h.whole && h.hasOnset()).map((h: any) => {
          const v = h.value, n = typeof v === "object" ? (v?.note ?? v?.n) : v;
          return { t: +h.whole.begin, ...(Number.isFinite(+n) ? { note: +n } : {}), force: Math.min(1, +(v?.velocity ?? 1)) };
        }).sort((a: any, b: any) => a.t - b.t) as { t: number; note?: number; force: number }[];
      } catch { list = []; }
      if (this.asked.size > 200) this.asked.clear();
      if (over) this.asked.set(key, list);
    }
    return list.filter((h) => h.t >= from - 1e-9 && h.t < to - 1e-9);
  }
  private outer(p: any, t: number, of: string): number | undefined {
    if (p === undefined) return;
    if (typeof p === "number") return p;
    const k = Math.round(t * 192);
    let known = this.readings.get(of);
    if (!known) this.readings.set(of, (known = new Map()));
    const old = known.get(k);
    if (old !== undefined) return old;
    try {
      const v = +(p.queryArc(t, t + 1e-6)[0]?.value);
      if (!Number.isFinite(v)) return;
      if (known.size > 3000) for (const key of [...known.keys()].slice(0, 1500)) known.delete(key);
      known.set(k, v);
      return v;
    } catch {}
  }
  /** Notes up to here are on their way to the speakers. */
  hear(from: number, to: number) {
    // Back in the song, round a loop or by hand: it is played as it is written, from the beginning of its stretch.
    if (to < this.heard - 0.25) {
      if (this.changed) this.pure(from);
      this.heard = to;
    } else this.heard = Math.max(this.heard, to);
  }
  /** It has been changed or touched on the way, and is not what it would be from the start. */
  changed = false;
  private pure(at: number) {
    // Somebody who has paused it wants it still, also where the song goes round.
    const still = this.paused;
    this.holds.length = 0;
    if (still) this.holds.push({ from: Math.ceil(Math.max(0, at) * STEPS - 1e-6), to: Infinity });
    this.version++;
    this.runs.clear();
    this.touches = this.m.touches ?? [];
    this.changed = false;
    tell(this.id);
  }
  /** When it stands still while the song goes on, in steps. The runs read the same list. */
  holds: Hold[] = [];
  /** Somebody has paused it, and it has not been told to go on. */
  get paused() { return this.holds.at(-1)?.to === Infinity; }
  /** It stands still at this time, also when it is about to go on. */
  still(t: number) {
    const k = Math.floor(t * STEPS + 1e-6);
    return this.holds.some((h) => k >= h.from && k < h.to);
  }
  /** Stand still while the song goes on, or go on from there. It goes on at the same place in the bar, so that it is as much in time as before. */
  hold(on = !this.paused, now = 0) {
    if (on === this.paused) return;
    // The first step that nobody has heard.
    const at = Math.ceil(Math.max(this.heard, now, 0) * STEPS - 1e-6), last = this.holds.at(-1);
    if (!on) last!.to = last!.from + Math.max(0, Math.ceil((at - last!.from) / STEPS)) * STEPS;
    else if (last && last.to > at) last.to = Infinity;
    else this.holds.push({ from: at, to: Infinity });
    this.version++;
    this.changed = true;
    for (const [start, r] of [...this.runs]) if (start * STEPS > at) this.runs.delete(start); else r.back(at / STEPS);
    tell(this.id);
  }
  /** It does not start over while it is paused. That waits for the next time. */
  private skipped(start: number) {
    const k = Math.round(start * STEPS);
    return this.holds.find((h) => h.from < k && k < h.to);
  }
  /** Where the machine last started over before this, and which time that was. */
  epoch(t: number): [start: number, again: number] {
    for (;;) {
      const found = this.written(t), h = this.skipped(found[0]);
      if (!h) return found;
      t = h.from / STEPS + 1e-9;
    }
  }
  private written(t: number): [start: number, again: number] {
    const { again } = this.m, parts = this.extra.sections;
    if (again === -1 && parts?.length) {
      const total = parts.reduce((a, b) => a + b, 0), round = Math.floor(t / total);
      let at = round * total;
      for (const [i, long] of parts.entries()) { if (t < at + long) return [at, round * parts.length + i]; at += long; }
    }
    const every = again > 0 ? again : LONGEST, n = Math.floor(t / every);
    return [n * every, n];
  }
  /** The stretch that this moment is in. */
  run(t: number): Run {
    const [start, again] = this.epoch(Math.max(0, t) + 1e-9);
    // One that was changed on the way begins later, and is the one that counts from there.
    let found: Run | undefined;
    for (const r of this.runs.values()) if (r.start >= start && r.start <= t + 1e-9 && this.epoch(r.start + 1e-9)[0] === start && (!found || r.start > found.start)) found = r;
    if (!found) {
      found = new Run(this.m, start, this.ways, undefined, { touches: this.touches, again, holds: this.holds });
      this.runs.set(start, found);
      if (this.runs.size > 6) for (const key of [...this.runs.keys()].sort((a, b) => Math.abs(b - t) - Math.abs(a - t)).slice(0, this.runs.size - 6)) this.runs.delete(key);
    }
    return found;
  }
  /** Work out what happens before this. Later, if there is a great deal of it. */
  ready(t: number, wait = false): boolean {
    for (const at of new Set([Math.max(0, t - 1e-6)])) {
      const run = this.run(at);
      if (run.known >= t) continue;
      if (this.behind && !wait) return false;
      if (run.sure(t, wait ? Infinity : patience.ms)) continue;
      this.behind = true;
      const on = () => {
        if (this.runs.get(run.start) !== run) return void (this.behind = false);
        if (run.sure(Math.max(t, this.wanted), 8)) { this.behind = false; tell(this.id); }
        else this.timer = setTimeout(on, 4);
      };
      this.wanted = t;
      this.timer = setTimeout(on, 0);
      return false;
    }
    this.wanted = Math.max(this.wanted, t);
    return true;
  }
  private wanted = 0;
  notes(out: string, from: number, to: number, wait = false): Note[] {
    if (to <= 0) return [];
    const all: Note[] = [];
    from = Math.max(0, from);
    // One stretch at a time, and what still rings from the one before.
    for (let t = from; t < to - 1e-9; ) {
      const [start] = this.epoch(t + 1e-9), end = Math.min(to, this.after(start));
      if (this.ready(end, wait)) all.push(...this.run(end - 1e-6).ring(out, t, end));
      for (const r of this.runs.values()) if (r !== this.run(end - 1e-6) && r.start <= t && r.start > t - 40) all.push(...r.ring(out, t, end).filter((n) => n.q < this.until(r)));
      t = end;
    }
    const seen = new Set<string>();
    return all.filter((n) => { const key = n.q + "/" + n.pitch; return !seen.has(key) && seen.add(key); });
  }
  /** Where the stretch after this one begins. */
  private after(start: number): number {
    const next = this.next(start), h = this.skipped(next);
    return !h ? next : h.to === Infinity ? Infinity : this.after(this.written(h.to / STEPS - 1e-6)[0]);
  }
  private next(start: number) {
    const parts = this.extra.sections;
    if (this.m.again === -1 && parts?.length) {
      const total = parts.reduce((a, b) => a + b, 0);
      let at = Math.floor((start + 1e-9) / total) * total;
      for (const long of parts) if ((at += long) > start + 1e-9) return at;
    }
    return start + (this.m.again > 0 ? this.m.again : LONGEST);
  }
  /** Where another run takes over from this one. */
  private until(r: Run): number {
    let end = this.after(this.epoch(r.start + 1e-9)[0]);
    for (const o of this.runs.values()) if (o !== r && o.start > r.start && o.start < end) end = o.start;
    return end;
  }
  level(out: string, t: number): number {
    t = Math.max(0, t);
    this.ready(t + 1 / 96);
    return this.run(t).level(out, t);
  }
  /** Something is done by hand. It counts from the first moment that has not been heard. */
  touch(k: Omit<Touch, "at">, now = 0): Touch {
    const at = Math.max(this.heard, now, 0) + 1e-6,
      done = { ...k, at: Math.ceil(at * 192) / 192 + 1e-7 };
    this.touches = [...this.touches, done];
    // What was done long ago is in what has come of it. Nobody goes back that far without beginning again.
    if (this.touches.length > 600) { const old = at - 12; this.touches = this.touches.filter((k) => k.at > old || this.m.touches?.includes(k)); }
    this.version++;
    this.changed = true;
    this.touches.sort((a, b) => a.at - b.at);
    for (const r of this.runs.values()) { r.touches = this.touches; r.back(done.at); }
    for (const start of [...this.runs.keys()]) if (start > done.at) this.runs.delete(start);
    tell(this.id);
    return done;
  }
  /** What a knob or a wire says has changed. What was foreseen with the old one is not true any more. */
  unsure() {
    this.version++;
    this.asked.clear();
    const at = Math.max(0, this.heard);
    for (const known of this.readings.values()) for (const k of [...known.keys()]) if (k > at * 192) known.delete(k);
    for (const start of [...this.runs.keys()]) if (start > at) this.runs.delete(start);
    for (const r of this.runs.values()) r.back(Math.max(at, r.start));
  }
  /** The same music with other rules, from here. What has been heard stays written down. */
  take(old: Playing, at: number) {
    this.holds = old.holds;
    const from = old.run(at);
    if (at <= from.start + 1e-6) return;
    from.back(at);
    from.to(at);
    const next = Run.from(from, this.m, this.ways, (this.touches = old.touches));
    this.runs = new Map([...[...old.runs].filter(([start]) => start < next.start), [next.start, next]]);
    this.heard = old.heard;
    this.version++;
    this.changed = true;
  }
  drop() {
    clearTimeout(this.timer);
  }
}

// --- all of them --------------------------------------------------------------------------
const all = new Map<string, Playing>();
/** The one of each module that is heard now. */
const front = new Map<string, Playing>();
let turn = 0,
  sounding = false;
/** What people put into a machine while they play it: lines, seeds, whatever it was. It lies on top, and is not a part of the song before somebody keeps it. */
const layers = new Map<string, { v: number; parts: Part[] }>();
let laid = 0;
export const layerOf = (id: string): Part[] => layers.get(id)?.parts ?? [];
export function lay(id: string, parts: Part[]) {
  if (!parts.length && !layers.has(id)) return;
  layers.set(id, { v: ++laid, parts });
  // Nothing plays it, so there is nobody to take over from.
  if (!sounding) for (const [k, p] of [...all]) if (p.id === id) (p.drop(), all.delete(k), front.delete(id));
  tell(id);
}
/** The machine with what people have put there. What it was made from says how it looks and which rules it has. */
export const withLayer = (m: Machine, parts: Part[]): Machine => (parts.length ? { ...m, parts: [...m.parts, ...parts.slice(0, Math.max(0, MOST.parts - m.parts.length))] } : m);
const machines = new Map<string, Machine>();
/** A machine from its text. Read once, however often it is asked for. */
function machineOf(text: string): Machine {
  let m = machines.get(text);
  if (!m) {
    let raw: unknown;
    try { raw = JSON.parse(text); } catch {}
    machines.set(text, (m = cleanedMachine(raw)));
    if (machines.size > 60) machines.delete(machines.keys().next().value!);
  }
  return m;
}
export function playing(id: string, text: string, extra: Extra = {}): Playing {
  const key = `${id}|${named(text)}|${text.length}|${extra.ways ?? ""}|${layers.get(id)?.v ?? 0}`;
  let p = all.get(key);
  if (!p) {
    p = new Playing(id, withLayer(machineOf(text), layerOf(id)), extra);
    const old = front.get(id);
    if (old && sounding && old.heard > 0 && !old.behind) p.take(old, old.heard);
    all.set(key, p);
    const mine = [...all].filter(([, o]) => o.id === id && o !== p && o !== old).sort((a, b) => a[1].used - b[1].used);
    for (const [k, o] of mine.slice(0, Math.max(0, mine.length - 5))) (o.drop(), all.delete(k));
  }
  p.used = ++turn;
  return p;
}
/** The one that is heard, or was last asked for. */
export const current = (id: string): Playing | undefined => front.get(id) ?? [...all.values()].filter((p) => p.id === id).sort((a, b) => b.used - a.used)[0];
/** Only one that the song plays right now. */
export const sounds = (id: string): Playing | undefined => (sounding ? front.get(id) : undefined);
/** Pause this machine while the song goes on, or let it go on. */
export const hold = (id: string) => sounds(id)?.hold();
const begun = new Set<() => void>();
/** Somebody else who has to begin again when the machines do. */
export const whenBegun = (f: () => void) => (begun.add(f), () => void begun.delete(f));
/** The music has stopped, or jumped. The machines begin again as they were made. */
export function restart(still = true) {
  sounding = !still;
  for (const p of all.values()) p.drop();
  const ids = new Set([...all.values()].map((p) => p.id));
  all.clear();
  front.clear();
  ids.forEach(tell);
  begun.forEach((f) => f());
}
/** A knob was turned that this machine reads. */
export function unsure(id: string) {
  for (const p of all.values()) if (p.id === id) p.unsure();
  tell(id);
}
/** This is the one that is heard now, between these two times. */
export function listening(id: string, p: Playing, a: number, b: number) {
  const before = front.get(id);
  if (before !== p) {
    if (before && sounding && before.heard > p.heard && Math.abs(before.heard - a) < 1) { p.take(before, Math.max(before.heard, a)); tell(id); }
    front.set(id, p);
  }
  sounding = true;
  p.hear(a, b);
}
const valued = (n: Note, kind: Out["kind"]) => ({ ...(kind === "hits" ? {} : { note: n.pitch }), velocity: +n.force.toFixed(3) });

/** A machine in Strudel code. It needs Phase: strudel.cc does not know the word. */
export function phaseMotion(id: string, text: string, extra: Extra = {}, eye = false) {
  const known = () => {
    const p = playing(id, text, extra);
    if (!eye) p.extra = extra;
    return p;
  };
  const m = machineOf(text);
  const pattern = (out: Out) =>
    new Pattern((q: any) => {
      const a = +q.span.begin, b = +q.span.end, p = known();
      // Only the scheduler says how fast it goes and asks for a sliver at a time. Those are the notes somebody hears.
      const live = !eye && q.controls?._cps !== undefined && q.controls?.cyclist !== undefined;
      if (live) listening(id, p, a, b);
      // Whoever only looks does not ask for what hands have not done yet.
      const end = !live && p.extra.live && sounding ? Math.min(b, Math.max(a, p.heard + AHEAD)) : b;
      return p.notes(out.id, a, Math.max(end, a + 1e-9)).flatMap((n) => {
        const begin = Fraction(Math.round(n.q * 7680)).div(7680), whole = new TimeSpan(begin, begin.add(Fraction(Math.max(1, Math.round(n.long * 7680))).div(7680))), part = q.span.begin.equals(q.span.end) ? (whole.begin.lte(q.span.begin) && whole.end.gt(q.span.begin) ? q.span : undefined) : whole.intersection(q.span);
        return part && (part.end.gt(part.begin) || q.span.begin.equals(q.span.end)) ? [new Hap(whole, part, out.kind === "hits" ? 1 : valued(n, out.kind), { locations: [] })] : [];
      });
    });
  return {
    /** Notes or hits from one output, or several together. */
    out: (...ids: string[]) => { const list = ids.map((k) => m.outs.find((o) => o.id === k)).filter((o): o is Out => !!o && o.kind !== "level").map(pattern); return !list.length ? silence : list.length === 1 ? list[0] : stack(...list); },
    /** How hard, for hits that go into a rhythm. */
    force: (...ids: string[]) => new Pattern((q: any) => {
      const p = known();
      return ids.flatMap((k) => p.notes(k, +q.span.begin, Math.max(+q.span.end, +q.span.begin + 1e-6))).flatMap((n) => {
        const begin = Fraction(Math.round(n.q * 7680)).div(7680), whole = new TimeSpan(begin, begin.add(Fraction(Math.max(1, Math.round(n.long * 7680))).div(7680))), part = whole.intersection(q.span);
        return part ? [new Hap(whole, part, +n.force.toFixed(3), { locations: [] })] : [];
      });
    }),
    /** A level as a movement, 0 to 1. */
    level: (k: string) => new Pattern((q: any) => {
      const t = (+q.span.begin + +q.span.end) / 2;
      return [new Hap(undefined, q.span, Math.max(0, Math.min(1, known().level(k, t))))];
    }),
  };
}
(globalThis as any).phaseMotion = phaseMotion;
