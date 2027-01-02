// What makes a machine run. It goes forward in small equal steps, 192 in a bar, and
// works out from where things were and where they are when something happened between
// two of them. Everything that may happen comes from what somebody has put on the
// surface and written in a rule: there is nothing in here about any one machine.
//
// A run is the same every time for the same machine, dice, way in and touches. It never
// looks at the clock or at the screen, so it can be asked about any bar, in any order.
import { MOST, STEPS, about, akin, called, groupAt, groupProps, outProps, isClosed, isLive, outOf, partOf, scales, rootNames, shaped, type Action, type Cond, type Live, type Machine, type Num, type Out, type Part, type Rule, type Touch } from "./machine";
import { atan2, clamp, cos, deg, dice, exp, named, rad, sin, wrap } from "./maths";

export type Body = {
  u: number; p: string; tag: string;
  x: number; y: number; vx: number; vy: number;
  /** The path it is on, how far along, and how fast. */
  on: string; s: number; v: number; laps: boolean;
  /** The pendulum it hangs in. */
  j: string; th: number; om: number;
  m: number; r: number; b: number; solid: boolean;
  born: number; life: number; kept: number; lap: number; halt?: boolean;
  /** What was left of a step when it hit a wall. The next one is that much longer. */
  rest?: number;
  /** Whoever sent it out. */
  by?: string;
};
/** A push that spreads from a place, and moves what it reaches. */
export type Wave = { x: number; y: number; t: number; force: number; reach: number; by?: string; /** Those it has passed. */ hit: number[] };
/** How far a wave gets in a bar. */
export const WAVE = 26;
export type Twig = { i: number; x: number; y: number; from: number; deep: number; h: number; born: number; kept: number; tip: boolean };
type Grid = { w: number; h: number; age: number[]; gen: number; births: number; deaths: number };
/** What a rule is about: read when it happened, and known again afterwards. */
export type It = { part: string; tag: string; x: number; y: number; u?: number; twig?: number; cell?: [number, number]; is: Record<string, number>; /** Whoever sent it out. */ by?: string };
type Wait = { t: number; n: number; r: string; a: number; it?: It; other?: It; deep: number };
type Glide = { id: string; key: string; a: number; b: number; from: number; to: number };
export type State = {
  k: number; next: number;
  bodies: Body[];
  v: Record<string, Record<string, number>>;
  o: Record<string, Record<string, string>>;
  off: Record<string, 1>;
  clocks: Record<string, { ph: number; n: number }>;
  cells: Record<string, Grid>;
  plants: Record<string, Twig[]>;
  waits: Wait[];
  glides: Glide[];
  turns: Record<string, number>;
  last: Record<string, number>;
  /** Who touches whom, and who is in which place since when. */
  touch: Record<string, number>;
  watch: Record<string, [side: number, was: number]>;
  smooth: Record<string, number>;
  geo: Record<string, number[]>;
  waves: Wave[];
  work: number; events: number; tired: number;
  /** It has said that it starts. */
  begun?: boolean;
};
type Happened = { t: number; n: number; on: string; of: string; it?: It; other?: It; way?: string; deep: number; rule?: string };
export type Note = { id: number; r: number; q: number; out: string; pitch?: number; force: number; long: number; rule: string; /** Not let go of yet. */ open?: boolean; /** The step in which it was let go of. */ closed?: number; it?: It; other?: It; read: Record<string, number>; of: string };
/** Something that happened, for the lights and for whoever asks why. */
export type Mark = { t: number; on: string; of: string; x: number; y: number; by: string; u?: number; rule?: string };
export type Missed = { t: number; rule: string; why: string; it?: It };
export type Trip = { t: number; rule: string; says: string };
export type Ways = {
  /** Hits that come in from outside, from one place to another. */
  hits?: (id: string, from: number, to: number) => { t: number; note?: number; force: number }[];
  level?: (id: string, t: number) => number | undefined;
  /** The knobs, where something else turns them. */
  knob?: (id: string, t: number) => number | undefined;
  key?: { root: number; scale: number[] };
};
/** A pause, in steps: from the first one that stands still to the first one that moves again. */
export type Hold = { from: number; to: number };
const DT = 1 / STEPS,
  LEVELS = STEPS / 2,
  WORK = 30e6,
  /** Nothing is held for longer than this. */
  HELD = 2;
const fresh = (): Omit<State, "k"> => ({ next: 1, bodies: [], v: {}, o: {}, off: {}, clocks: {}, cells: {}, plants: {}, waits: [], glides: [], turns: {}, last: {}, touch: {}, watch: {}, smooth: {}, geo: {}, waves: [], work: 0, events: 0, tired: 0 });
/** Notes stand on whole parts of a bar this fine: a quarter of a millisecond at 120. */
export const FINE = 7680;
const upwards = (t: number) => Math.ceil(t * FINE - 1e-4) / FINE;
/** The next place in the grid of an output. Never before it happened. */
export function inTime(t: number, grid: string, swing: number): number {
  const n = +grid;
  if (!n) return upwards(t);
  const at = (c: number) => (c + (c & 1 ? swing : 0)) / n;
  let cell = Math.ceil(t * n - 1e-6);
  if ((cell - 1) & 1 && at(cell - 1) >= t - 1e-6 / n) cell--;
  return at(cell);
}

/** One stretch that a machine runs without starting over. */
export class Run {
  readonly start: number;
  s: State;
  notes = new Map<number, Note[]>();
  levels = new Map<string, Map<number, Float32Array>>();
  marks: Mark[] = [];
  missed: Missed[] = [];
  trips: Trip[] = [];
  /** Kept as it was at the beginning of bars, to go back to. */
  private saved: { k: number; s: State; ids: number; wrote: [marks: number, missed: number, trips: number] }[] = [];
  /** How much was ever written, also what is forgotten since. By time alone nobody knows on which side of a bar line something was written. */
  private wrote: [marks: number, missed: number, trips: number] = [0, 0, 0];
  private ids = 1;
  private rulesOn = new Map<string, Rule[]>();
  private parts: Record<string, Part[]> = {};
  private rateOf: Record<string, string> = {};
  private lives: { id: string; key: string; v: Live }[] = [];
  private outs: Out[];
  private levelled: Out[];
  private ahead: number;
  private hash: Record<string, number> = {};
  private shapes = new Map<string, { key: number[]; line: Float64Array; far: Float64Array; box: number[] }[]>();
  private happened: Happened[] = [];
  private count = 0;
  private trail: number[][] = [];
  /** Only somebody who looks. It writes nothing down. */
  private quiet = false;
  touches: Touch[];
  /** When it stands still while the song goes on. The one who plays it writes in this list. */
  readonly holds: readonly Hold[];
  constructor(readonly m: Machine, start: number, private ways: Ways = {}, from?: State, more: { was?: Machine; touches?: Touch[]; again?: number; holds?: readonly Hold[] } = {}) {
    this.start = start;
    this.holds = more.holds ?? [];
    this.touches = more.touches ?? m.touches ?? [];
    this.again = more.again ?? 0;
    for (const k of m.parts) if (!k.off) (this.parts[k.kind] ??= []).push(k);
    for (const r of m.rules) if (!r.off && !groupAt(m, r.id)?.off) this.rulesOn.set(r.when.on, [...(this.rulesOn.get(r.when.on) ?? []), r]);
    for (const g of m.groups) {
      for (const id of [...g.parts, ...g.rules]) this.rateOf[id] = g.id;
      if (g.off) for (const kind of Object.keys(this.parts)) this.parts[kind] = this.parts[kind].filter((k) => !g.parts.includes(k.id));
    }
    for (const k of [...m.parts, ...m.outs, ...m.groups]) for (const [key, v] of Object.entries(k.v)) if (isLive(v)) this.lives.push({ id: k.id, key, v });
    this.outs = m.outs;
    this.levelled = m.outs.filter((o) => o.kind === "level");
    // A note that is cut or let go of needs to know what comes after it.
    this.ahead = m.rules.some((r) => r.do.some((a) => a.do === "play" && a.until)) ? HELD : m.outs.some((o) => o.o.over === "cut") ? 1 : 0;
    for (const r of m.rules) this.hash[r.id] = named(r.id);
    this.s = from ? this.adopted(from, more.was) : this.first(Math.round(start * STEPS));
    this.save();
  }
  /** Which start this is, for dice that are thrown anew. */
  private again: number;
  private get seed() {
    return this.m.seed + (this.m.locked ? 0 : this.again * 7919);
  }

  // --- beginning ------------------------------------------------------------------------
  private first(k: number): State {
    const s = { k, ...fresh() } as State;
    this.s = s;
    for (const g of this.m.groups) s.v[g.id] = this.numbers(g.v);
    for (const o of this.m.outs) ((s.v[o.id] = this.numbers(o.v)), (s.o[o.id] = { ...o.o }));
    for (const a of this.m.knobs) s.v[a.id] = { value: this.ways.knob?.(a.id, k / STEPS) ?? a.value };
    for (const p of this.m.parts) ((s.v[p.id] = this.numbers(p.v)), (s.o[p.id] = { ...p.o }));
    for (const list of Object.values(this.parts)) for (const p of list) this.begin(p);
    this.follow(k / STEPS, 0);
    // What reads something else begins where that is.
    for (const p of this.parts.body ?? []) if (Object.values(p.v).some(isLive)) for (const b of s.bodies) if (b.p === p.id) this.put(b, p);
    return s;
  }
  private numbers(v: Record<string, Num>): Record<string, number> {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, isLive(x) ? (x.into?.[0] ?? 0) : x]));
  }
  private begin(p: Part) {
    const s = this.s;
    if (p.kind === "body") this.put(this.made(p, s.k / STEPS), p);
    if (p.kind === "clock") {
      const v = s.v[p.id];
      s.clocks[p.id] = { ph: v.shift, n: v.shift > 0 ? 0 : -1 };
    }
    if (p.kind === "cells") {
      const w = p.live![0].length, h = p.live!.length;
      s.cells[p.id] = { w, h, age: p.live!.flatMap((r) => [...r].map((c) => (c === "x" ? 1 : 0))), gen: 0, births: 0, deaths: 0 };
    }
    if (p.kind === "plant") s.plants[p.id] = [{ i: s.next++, x: s.v[p.id].x, y: s.v[p.id].y, from: -1, deep: 0, h: s.v[p.id].heading, born: s.k / STEPS, kept: 0, tip: true }];
  }
  private made(p: Part, t: number): Body {
    const v = this.s.v[p.id], o = this.s.o[p.id],
      b: Body = { u: this.s.next++, p: p.id, tag: o.tag, x: v.x, y: v.y, vx: 0, vy: 0, on: "", s: 0, v: v.speed, laps: o.pace === "laps", j: "", th: 0, om: 0, m: v.mass, r: v.size, b: v.bounce, solid: o.solid === "yes", born: t, life: v.life, kept: v.kept, lap: 0 };
    this.s.bodies.push(b);
    return b;
  }
  /** Where a dot begins: on its path, in its pendulum, or free. */
  private put(b: Body, p: Part) {
    const v = this.s.v[p.id], o = this.s.o[p.id];
    b.v = v.speed;
    b.on = this.track(o.on) ? o.on : "";
    b.j = "";
    b.s = v.at;
    const joint = (this.parts.joint ?? []).find((j) => j.o.form !== "spring" && j.o.a === p.id && !b.on);
    if (b.on) [b.x, b.y] = this.at(b.on, b.s);
    else if (joint) {
      b.j = joint.id;
      b.th = rad(this.s.v[joint.id].start);
      b.om = 0;
      this.hang(b);
    } else {
      b.vx = v.speed * cos(rad(v.heading));
      b.vy = v.speed * sin(rad(v.heading));
      ((b.x = v.x), (b.y = v.y));
    }
    // One that is to stay where it is put is held, as long as nothing carries it.
    if (o.still === "yes") b.halt = !b.on && !b.j;
  }
  /** The machine has been changed while it ran. Whatever is still there goes on from where it is. */
  private adopted(old: State, was?: Machine): State {
    const kept: State = structuredClone(old);
    this.s = { k: kept.k, ...fresh(), next: kept.next } as State;
    const s = this.first(kept.k);
    s.begun = kept.begun;
    s.next = Math.max(s.next, kept.next);
    for (const [id, values] of Object.entries(kept.v)) {
      const now = s.v[id], base = was && [...was.parts, ...was.outs, ...was.groups].find((k) => k.id === id), mine = [...this.m.parts, ...this.m.outs, ...this.m.groups].find((k) => k.id === id);
      if (!now || !base || !mine) continue;
      // A value that a hand has just changed is the new one. The others are where the rules have put them.
      for (const key of Object.keys(values)) if (JSON.stringify(base.v[key]) === JSON.stringify(mine.v[key])) now[key] = values[key];
      for (const key of Object.keys(kept.o[id] ?? {})) if (base.o[key] === mine.o[key] && s.o[id]) s.o[id][key] = kept.o[id][key];
    }
    const same = (id: string, what: (k: Part) => unknown) => { const a = was && partOf(was, id), b = partOf(this.m, id); return !!a && !!b && JSON.stringify(what(a)) === JSON.stringify(what(b)); },
      own = new Set(s.bodies.map((b) => b.p)),
      alive = kept.bodies.filter((b) => partOf(this.m, b.p) && !partOf(this.m, b.p)!.off);
    for (const b of alive) {
      const p = partOf(this.m, b.p)!, a = was && partOf(was, b.p);
      if (!a) continue;
      for (const [key, to] of [["mass", "m"], ["size", "r"], ["bounce", "b"], ["life", "life"], ["kept", "kept"]] as const) if (JSON.stringify(a.v[key]) !== JSON.stringify(p.v[key])) b[to] = s.v[p.id][key];
      ((b.solid = p.o.solid === "yes"), (b.tag = p.o.tag), (b.laps = p.o.pace === "laps"));
      if ((a.o.still === "yes") !== (p.o.still === "yes") && !b.on && !b.j) b.halt = p.o.still === "yes";
      if (JSON.stringify([a.v.x, a.v.y, a.v.at, a.o.on]) !== JSON.stringify([p.v.x, p.v.y, p.v.at, p.o.on]) || (b.on && !this.track(b.on)) || (b.j && !partOf(this.m, b.j))) this.put(b, p);
      else if (!b.j && !b.on && (this.parts.joint ?? []).some((j) => j.o.form !== "spring" && j.o.a === p.id && partOf(was!, j.id)?.o.a !== p.id)) this.put(b, p);
      else if (JSON.stringify([a.v.speed, a.v.heading]) !== JSON.stringify([p.v.speed, p.v.heading])) this.setBody(b, "speed", s.v[p.id].speed, a.v.heading === p.v.heading ? undefined : s.v[p.id].heading);
    }
    s.bodies = [...alive, ...s.bodies.filter((b) => own.has(b.p) && !kept.bodies.some((k) => k.p === b.p) && !(was && partOf(was, b.p) && !partOf(was, b.p)!.off))];
    for (const k of this.parts.clock ?? []) if (kept.clocks[k.id]) s.clocks[k.id] = kept.clocks[k.id];
    for (const k of this.parts.cells ?? []) if (kept.cells[k.id] && same(k.id, (p) => p.live)) s.cells[k.id] = kept.cells[k.id];
    for (const k of this.parts.plant ?? []) if (kept.plants[k.id] && same(k.id, (p) => [p.v.x, p.v.y, p.v.heading])) s.plants[k.id] = kept.plants[k.id];
    s.waits = kept.waits.filter((w) => { const r = this.m.rules.find((r) => r.id === w.r), q = was?.rules.find((r) => r.id === w.r); return r && !r.off && JSON.stringify(r.do[w.a]) === JSON.stringify(q?.do[w.a]); });
    s.glides = kept.glides.filter((g) => s.v[g.id] || s.bodies.some((b) => "u" + b.u === g.id));
    ((s.turns = kept.turns), (s.last = kept.last), (s.touch = kept.touch), (s.watch = kept.watch), (s.smooth = kept.smooth), (s.work = kept.work), (s.events = kept.events), (s.off = kept.off), (s.waves = kept.waves ?? []));
    // What was not here before, and was made from something that is off, is on all the same.
    for (const k of this.m.parts) if (k.like && !k.off) delete s.off[k.id];
    // The line may have been redrawn under a dot. It is not crossed because of that.
    s.geo = {};
    return s;
  }
  /** Go on from another run with a machine that has been changed. */
  static from(old: Run, m: Machine, ways: Ways, touches: Touch[]): Run {
    return new Run(m, old.s.k / STEPS, ways, old.s, { was: old.m, touches, again: old.again, holds: old.holds });
  }

  // --- time ------------------------------------------------------------------------------
  get now() {
    return this.s.k / STEPS;
  }
  private save() {
    this.saved = this.saved.filter((a) => a.k < this.s.k);
    this.saved.push({ k: this.s.k, s: structuredClone(this.s), ids: this.ids, wrote: [...this.wrote] });
    // Close together near the end, and further apart before that.
    if (this.saved.length > 40) this.saved = this.saved.filter((a, i, all) => i === 0 || i >= all.length - 12 || i % 2 === 0);
  }
  /** Run until here. False when it was not done in the time it was given. */
  to(t: number, ms = Infinity): boolean {
    const end = Math.ceil(t * STEPS - 1e-9),
      from = ms === Infinity ? 0 : performance.now();
    for (let i = 0; this.s.k < end; i++) {
      if (ms !== Infinity && i % 16 === 15 && performance.now() - from > ms) return false;
      this.step();
    }
    return true;
  }
  /** Everything that sounds before this is known, also how long it lasts. */
  sure(t: number, ms?: number) {
    return this.to(t + this.ahead, ms);
  }
  /** As far as everything is known. */
  get known() {
    return this.now - this.ahead;
  }
  /** Forget what comes after this, since something else is going to happen. */
  back(t: number) {
    const k = Math.floor(t * STEPS + 1e-9);
    if (k >= this.s.k) return;
    const from = [...this.saved].reverse().find((a) => a.k <= k) ?? this.saved[0],
      left = <T>(list: T[], i: number) => list.slice(0, Math.max(0, list.length - (this.wrote[i] - from.wrote[i])));
    this.saved = this.saved.filter((a) => a.k <= from.k);
    this.s = structuredClone(from.s);
    for (const [bar, list] of this.notes) {
      const left = list.filter((n) => n.id < from.ids);
      for (const n of left) if (n.closed !== undefined && n.closed >= from.k) ((n.open = true), delete n.closed);
      if (left.length) this.notes.set(bar, left);
      else this.notes.delete(bar);
    }
    this.marks = left(this.marks, 0);
    this.missed = left(this.missed, 1);
    this.trips = left(this.trips, 2);
    this.wrote = [...from.wrote];
    this.to(k / STEPS);
    // Hands move many times in a bar, and each time this is asked for again from nearly the same place.
    if (!this.quiet && this.s.k > from.k + 6) this.save();
  }
  /** As it was at some time, to look at. It leaves this run alone. */
  seen(t: number): Run {
    const k = Math.floor(t * STEPS + 1e-9),
      from = [...this.saved].reverse().find((a) => a.k <= k) ?? this.saved[0],
      eye = Object.create(Run.prototype) as Run;
    Object.assign(eye, this, { s: structuredClone(from.s), saved: [], notes: new Map(), levels: new Map(), marks: [], missed: [], trips: [], wrote: [0, 0, 0], happened: [], trail: [], shapes: new Map(), quiet: true });
    eye.to(t);
    return eye;
  }

  // --- reading ------------------------------------------------------------------------------
  private track(id: string): Part | undefined {
    return id && !this.s.off[id] ? (this.parts.path ?? []).find((k) => k.id === id) : undefined;
  }
  /** The line of a path as it is now: its points, and how far along each of them is. */
  line(id: string, v = this.s.v[id]) {
    let known = this.shapes.get(id);
    if (!known) this.shapes.set(id, (known = []));
    // Asked for thousands of times in a bar, so the numbers are compared as they are.
    let l: (typeof known)[number] | undefined;
    for (const a of known) { const k = a.key; if (k[0] === v.x && k[1] === v.y && k[2] === v.turn && k[3] === v.size && k[4] === v.twist && k[5] === v.morph) { l = a; break; } }
    if (!l) {
      const p = partOf(this.m, id)!, key = [v.x, v.y, v.turn, v.size, v.twist, v.morph], other = v.morph ? partOf(this.m, p.o.into)?.points : undefined,
        line = shaped(p.points!, v as any, p.o.pivot, other),
        n = line.length / 2,
        far = new Float64Array(n),
        box = [line[0], line[1], line[0], line[1]];
      for (let i = 1; i < n; i++) {
        const x = line[2 * i], y = line[2 * i + 1];
        far[i] = far[i - 1] + Math.sqrt((x - line[2 * i - 2]) ** 2 + (y - line[2 * i - 1]) ** 2);
        if (x < box[0]) box[0] = x;
        if (y < box[1]) box[1] = y;
        if (x > box[2]) box[2] = x;
        if (y > box[3]) box[3] = y;
      }
      this.s.work += n * 2;
      l = { key, line, far, box };
      known.push(l);
      if (known.length > 3) known.shift();
    }
    return l;
  }
  /** A place on a path, and which way it goes there. */
  at(id: string, s: number): [x: number, y: number, dx: number, dy: number] {
    const { line, far } = this.line(id),
      n = far.length,
      d = clamp(s) * far[n - 1];
    let a = 0, b = n - 1;
    while (b - a > 1) {
      const c = (a + b) >> 1;
      if (far[c] <= d) a = c;
      else b = c;
    }
    const long = far[b] - far[a] || 1e-9,
      u = (d - far[a]) / long,
      dx = line[2 * b] - line[2 * a], dy = line[2 * b + 1] - line[2 * a + 1];
    return [line[2 * a] + dx * u, line[2 * a + 1] + dy * u, dx / long, dy / long];
  }
  /** The place on a path that is nearest, 0 to 1. */
  nearest(id: string, x: number, y: number): number {
    const { line, far } = this.line(id);
    let best = Infinity, at = 0;
    for (let i = 1; i < far.length; i++) {
      const ax = line[2 * i - 2], ay = line[2 * i - 1], dx = line[2 * i] - ax, dy = line[2 * i + 1] - ay,
        q = dx * dx + dy * dy, u = q ? clamp(((x - ax) * dx + (y - ay) * dy) / q) : 0,
        d = (ax + dx * u - x) ** 2 + (ay + dy * u - y) ** 2;
      if (d < best) ((best = d), (at = far[i - 1] + (far[i] - far[i - 1]) * u));
    }
    return at / (far[far.length - 1] || 1);
  }
  private speed(b: Body): number {
    if (b.halt) return 0;
    if (b.on) return b.v;
    if (b.j) return Math.abs(b.om) * this.s.v[b.j].length;
    return Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  }
  private heading(b: Body): number {
    if (b.on) { const [, , dx, dy] = this.at(b.on, b.s); return deg(atan2(dy * (b.v < 0 ? -1 : 1), dx * (b.v < 0 ? -1 : 1))); }
    if (b.j) return deg(b.th) + (b.om < 0 ? 180 : 0);
    return deg(atan2(b.vy, b.vx));
  }
  private about(b: Body, t = this.now, x = b.x, y = b.y, more: Record<string, number> = {}): It {
    return { part: b.p, tag: b.tag, x, y, u: b.u, ...(b.by ? { by: b.by } : {}), is: { speed: Math.abs(this.speed(b)), heading: this.heading(b), along: b.s, age: t - b.born, laps: b.lap, swing: deg(b.th), mass: b.m, size: b.r, kept: b.kept, side: b.v < 0 ? -1 : 1, ...more } };
  }
  private twig(id: string, k: Twig, t = this.now): It {
    return { part: id, tag: "", x: k.x, y: k.y, twig: k.i, is: { depth: k.deep, heading: k.h, age: t - k.born, kept: k.kept } };
  }
  private cell(id: string, c: number, r: number): It {
    const g = this.s.cells[id], v = this.s.v[id];
    return { part: id, tag: "", x: v.x - v.w / 2 + ((c + 0.5) * v.w) / g.w, y: v.y + v.h / 2 - ((r + 0.5) * v.h) / g.h, cell: [c, r], is: { column: c, row: r, age: g.age[r * g.w + c], neighbours: this.around(id, c, r) } };
  }
  private around(id: string, c: number, r: number): number {
    const g = this.s.cells[id], p = partOf(this.m, id)!, round = this.s.o[id].edge === "round";
    let n = 0;
    for (let i = 0; i < 25; i++) {
      if (p.near![i] !== "x") continue;
      let x = c + (i % 5) - 2, y = r + Math.floor(i / 5) - 2;
      if (round) ((x = (x + g.w) % g.w), (y = (y + g.h) % g.h));
      else if (x < 0 || y < 0 || x >= g.w || y >= g.h) continue;
      if (g.age[y * g.w + x]) n++;
    }
    return n;
  }
  /** Where something is. */
  private where(id: string, it?: It, other?: It): [number, number] | undefined {
    if (id === "it" || !id) return it && [it.x, it.y];
    if (id === "other") return other && [other.x, other.y];
    if (id.startsWith("#")) { const b = this.s.bodies.find((b) => b.tag === id.slice(1)); return b && [b.x, b.y]; }
    const p = partOf(this.m, id), v = this.s.v[id];
    if (!p) return;
    if (p.kind === "body") { const b = this.s.bodies.find((b) => b.p === id); return b && [b.x, b.y]; }
    if (p.kind === "path") { const { box } = this.line(id); return [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; }
    if (p.kind === "switch") return this.track(this.s.o[id].on) ? (this.at(this.s.o[id].on, v.at).slice(0, 2) as [number, number]) : undefined;
    if ((p.kind === "field" || p.kind === "zone") && this.s.o[id].follow) { const b = this.s.bodies.find((b) => b.p === this.s.o[id].follow); if (b) return [b.x, b.y]; }
    return "x" in v ? [v.x, v.y] : undefined;
  }
  private inZone(id: string, x: number, y: number): boolean {
    const [cx, cy] = this.where(id) ?? [0, 0], v = this.s.v[id],
      dx = (x - cx) / (v.w / 2), dy = (y - cy) / (v.h / 2);
    return this.s.o[id].form === "box" ? Math.abs(dx) <= 1 && Math.abs(dy) <= 1 : dx * dx + dy * dy <= 1;
  }
  private bodiesOf(id: string): Body[] {
    return id.startsWith("#") ? this.s.bodies.filter((b) => b.tag === id.slice(1)) : this.s.bodies.filter((b) => b.p === id);
  }
  /** Read one thing. `who` is whose dice are thrown. */
  private reading(l: Live, it: It | undefined, other: It | undefined, who: string): number {
    const s = this.s, of = l.of ?? "it";
    if (l.read === "chance") return this.throw(who);
    if (l.read === "bar") return this.now;
    if (l.read === "distance") {
      const a = this.where(of, it, other), b = this.where(l.to ?? "other", it, other);
      return a && b ? Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) : 0;
    }
    if (of === "it" || of === "other") {
      const w = of === "it" ? it : other;
      if (!w) return 0;
      return l.read === "x" ? w.x : l.read === "y" ? w.y : (w.is[l.read] ?? s.v[w.part]?.[l.read] ?? 0);
    }
    const p = partOf(this.m, of);
    if (of.startsWith("#") || p?.kind === "body" || (p?.kind === "emitter" && !(l.read in s.v[of]))) {
      const list = this.bodiesOf(of);
      if (l.read === "count") return list.length;
      if (!list.length) return p ? (s.v[of][l.read] ?? 0) : 0;
      let sum = 0;
      for (const b of list) { const w = l.read === "x" ? b.x : l.read === "y" ? b.y : l.read === "speed" ? Math.abs(this.speed(b)) : this.about(b).is[l.read] ?? 0; sum += w; }
      return sum / list.length;
    }
    if (p) {
      if (p.kind === "clock") {
        const c = s.clocks[of], v = s.v[of];
        if (l.read === "phase") return wrap(c.ph);
        if (l.read === "count") return wrap(Math.max(0, c.n), Math.max(1, Math.round(v.round)));
        if (l.read === "ticks") return c.n;
      }
      if (p.kind === "cells") {
        const g = s.cells[of];
        if (l.read === "alive") return g.age.reduce((n, a) => n + +!!a, 0);
        if (l.read === "density") return g.age.reduce((n, a) => n + +!!a, 0) / g.age.length;
        if (l.read === "generation") return g.gen;
        if (l.read === "births") return g.births;
        if (l.read === "deaths") return g.deaths;
      }
      if (p.kind === "plant") {
        const k = s.plants[of];
        if (l.read === "count") return k.length;
        if (l.read === "tips") return k.filter((a) => a.tip).length;
        if (l.read === "deepest") return k.reduce((n, a) => Math.max(n, a.deep), 0);
      }
      if (p.kind === "zone" && l.read === "count") return s.bodies.filter((b) => this.inZone(of, b.x, b.y)).length;
      if (p.kind === "field" && l.read === "count") { const at = this.where(of)!; return s.bodies.filter((b) => !s.v[of].reach || (b.x - at[0]) ** 2 + (b.y - at[1]) ** 2 < s.v[of].reach ** 2).length; }
      if (p.kind === "path" && l.read === "length") { const { far } = this.line(of); return far[far.length - 1]; }
      if (p.kind === "path" && l.read === "count") return s.bodies.filter((b) => b.on === of).length;
      if (p.kind === "joint" && l.read === "swing") return deg(s.bodies.find((b) => b.j === of)?.th ?? 0);
      if (p.kind === "joint" && l.read === "stretch") { const a = this.where(s.o[of].a), b = s.o[of].b ? this.where(s.o[of].b) : [s.v[of].x, s.v[of].y]; return a && b ? Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) : 0; }
      if (l.read === "x" || l.read === "y") { const at = this.where(of); if (at) return at[l.read === "x" ? 0 : 1]; }
    }
    return s.v[of]?.[l.read] ?? 0;
  }
  private throw(who: string) {
    const n = (this.s.turns[who] = (this.s.turns[who] ?? 0) + 1);
    return dice(this.seed, (this.hash[who] ??= named(who)), n);
  }
  /** A number, whatever it takes to know it. */
  num(v: Num | undefined, it?: It, other?: It, who = "", or = 0): number {
    if (v === undefined) return or;
    if (typeof v === "number") return v;
    let x = this.reading(v, it, other, who);
    if (v.range && v.into) {
      const [a, b] = v.range;
      let u = b === a ? 0 : (x - a) / (b - a);
      if (!v.loose) u = clamp(u);
      if (v.curve && u > 0 && u < 1) {
        const k = v.curve * 6;
        u = (1 - exp(-k * u)) / (1 - exp(-k));
      }
      x = v.into[0] + (v.into[1] - v.into[0]) * u;
    }
    for (const k of v.then ?? []) {
      const by = this.num(k.by, it, other, who);
      x = k.op === "+" ? x + by : k.op === "-" ? x - by : k.op === "*" ? x * by : k.op === "/" ? (by ? x / by : 0) : by ? wrap(x, Math.abs(by)) : 0;
    }
    return Number.isFinite(x) ? clamp(x, -1e5, 1e5) : 0;
  }

  // --- one step ---------------------------------------------------------------------------------
  private pace(id: string): number {
    const g = this.rateOf[id];
    return g ? (this.s.off[g] ? 0 : this.s.v[g].rate * this.s.v[g].run) : 1;
  }
  /** Everything that follows something else, and everything on its way to somewhere. */
  private follow(t: number, dt: number) {
    const s = this.s;
    for (const a of this.m.knobs) { const v = this.ways.knob?.(a.id, t); if (v !== undefined) s.v[a.id].value = v; }
    for (const p of this.parts.signal ?? []) if (s.o[p.id].way === "level") { const v = this.ways.level?.(p.id, t); if (v !== undefined) s.v[p.id].value = v; }
    if (s.glides.length) {
      for (const g of s.glides) this.set(g.id, g.key, g.a + (g.b - g.a) * clamp((t - g.from) / Math.max(1e-6, g.to - g.from)));
      s.glides = s.glides.filter((g) => g.to > t);
    }
    for (const { id, key, v } of this.lives) {
      let x = this.num(v, undefined, undefined, id + key);
      if (v.smooth) {
        const k = id + "/" + key, old = s.smooth[k];
        x = s.smooth[k] = old === undefined || !dt ? x : old + (x - old) * (1 - exp(-dt / v.smooth));
      }
      this.set(id, key, x);
    }
    for (const p of this.parts.memory ?? []) { const every = +s.o[p.id].resets; if (every && s.k % (every * STEPS) === 0) s.v[p.id].value = this.num(p.v.value); }
  }
  private bounds(id: string, key: string, x: number): number {
    const p = partOf(this.m, id), a = (p ? about[p.kind].props : outOf(this.m, id) ? outProps : groupProps).find((k) => k.key === key);
    if (p?.kind === "memory" && key === "value") {
      const { low, high } = this.s.v[id];
      return this.s.o[id].over === "round" ? low + wrap(x - low, Math.max(1e-6, high - low + (Number.isInteger(low) && Number.isInteger(high) ? 1 : 0))) : clamp(x, Math.min(low, high), Math.max(low, high));
    }
    return a ? clamp(x, a.min, a.max) : x;
  }
  /** Set a value of a part, or of one dot. */
  private set(id: string, key: string, raw: number) {
    if (id.startsWith("u")) {
      const b = this.s.bodies.find((b) => "u" + b.u === id);
      if (b) return this.setBody(b, key, raw);
    }
    const x = this.bounds(id, key, raw), v = this.s.v[id];
    if (!v) return;
    v[key] = x;
    if (partOf(this.m, id)?.kind === "body") for (const b of this.s.bodies) if (b.p === id) this.setBody(b, key, x);
  }
  private setBody(b: Body, key: string, x: number, heading?: number) {
    if (key === "speed" || key === "heading") {
      if (b.on) { if (key === "speed") b.v = x; return; }
      if (b.j) { if (key === "speed") b.om = (b.om < 0 ? -1 : 1) * (x / Math.max(0.05, this.s.v[b.j].length)); return; }
      const d = heading !== undefined ? rad(heading) : key === "heading" ? rad(x) : b.vx || b.vy ? atan2(b.vy, b.vx) : rad(this.s.v[b.p]?.heading ?? 0),
        v = key === "speed" ? x : Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      ((b.vx = v * cos(d)), (b.vy = v * sin(d)));
      if (key === "speed") b.v = x;
    } else if (key === "x" || key === "y") { if (!b.on && !b.j) b[key] = x; }
    else if (key === "at") { b.s = clamp(x); if (b.on) [b.x, b.y] = this.at(b.on, b.s); }
    else if (key === "mass") b.m = Math.max(0.05, x);
    else if (key === "size") b.r = clamp(x, 0.02, 4);
    else if (key === "bounce") b.b = clamp(x, 0, 1.2);
    else if (key === "life") b.life = Math.max(0, x);
    else if (key === "kept") b.kept = x;
  }
  private hang(b: Body) {
    const v = this.s.v[b.j], a = this.s.o[b.j].b ? this.where(this.s.o[b.j].b) : undefined;
    b.x = (a ? a[0] : v.x) + v.length * sin(b.th);
    b.y = (a ? a[1] : v.y) - v.length * cos(b.th);
  }
  private say(t: number, on: string, of: string, it?: It, other?: It, way?: string, deep = 0, rule?: string) {
    this.happened.push({ t: Math.round(t * 1e9) / 1e9, n: this.count++, on, of, it, other, way, deep, rule });
  }
  private hears(on: string) {
    return this.rulesOn.has(on);
  }
  step() {
    const s = this.s, t = s.k / STEPS;
    if (s.k % STEPS === 0) ((s.work = 0), (s.events = 0));
    if (this.holds.some((h) => s.k >= h.from && s.k < h.to)) {
      this.hold(t);
      s.k++;
      this.sample(s.k);
      if (!this.quiet && s.k % STEPS === 0) this.save();
      return;
    }
    if (s.tired && s.k < s.tired) {
      s.k++;
      this.sample(s.k);
      if (s.k % STEPS === 0) this.save();
      return;
    }
    s.tired = 0;
    this.happened = [];
    this.count = 0;
    this.follow(t, DT);
    if (!s.begun) ((s.begun = true), this.say(t, "start", ""));
    this.move(t);
    this.sense(t);
    this.clocks(t);
    this.outside(t);
    while (this.happened.length) {
      this.happened.sort((a, b) => a.t - b.t || a.n - b.n);
      const e = this.happened.shift()!;
      this.answer(e);
    }
    if (s.work > WORK) {
      s.tired = (Math.floor(s.k / STEPS) + 1) * STEPS;
      this.trip(t, "", "There is more to work out than a bar has room for, so it rests until the next one");
    }
    s.k++;
    this.sample(s.k);
    if (!this.quiet && s.k % STEPS === 0) this.save();
  }
  /** One step of a pause. Whatever has a time is moved along, so that nothing is older or nearer afterwards. */
  private hold(t: number) {
    const s = this.s;
    if (this.holds.some((h) => h.from === s.k)) this.release(() => true, t);
    this.happened = [];
    this.byHand(t);
    for (const w of s.waits) w.t += DT;
    for (const g of s.glides) ((g.from += DT), (g.to += DT));
    for (const b of s.bodies) b.born += DT;
    for (const list of Object.values(s.plants)) for (const k of list) k.born += DT;
    for (const who of Object.keys(s.last)) s.last[who] += DT;
    // Since when somebody is in a zone.
    for (const key of Object.keys(s.touch)) if (key.startsWith("z/")) s.touch[key] += DT;
  }
  private trip(t: number, rule: string, says: string) {
    const last = this.trips.at(-1);
    if (last && last.rule === rule && last.says === says && t - last.t < 1) return;
    this.trips.push({ t, rule, says });
    this.wrote[2]++;
    if (this.trips.length > 60) this.trips.shift();
  }
  private sample(k: number) {
    if (k % 2) return;
    for (const o of this.levelled) {
      let all = this.levels.get(o.id);
      if (!all) this.levels.set(o.id, (all = new Map()));
      const bar = Math.floor((k - 1) / STEPS), v = this.s.v[o.id], x = this.s.off[o.id] || o.off ? 0 : v.value;
      let to = x;
      if (v.smooth) to = this.s.smooth[o.id] = (this.s.smooth[o.id] ?? x) + (x - (this.s.smooth[o.id] ?? x)) * (1 - exp((-2 * DT) / v.smooth));
      for (const [b, i] of [[bar, (k - bar * STEPS) / 2], ...(k % STEPS === 0 ? [[k / STEPS, 0]] : [])]) {
        let list = all.get(b);
        if (!list) {
          all.set(b, (list = new Float32Array(LEVELS + 1).fill(NaN)));
          if (all.size > 300) all.delete(all.keys().next().value!);
        }
        list[i] = to;
      }
    }
  }
  /** What a level is at some time. */
  level(id: string, t: number): number {
    const bar = Math.floor(t), list = this.levels.get(id)?.get(bar);
    if (!list) return this.s.v[id]?.value ?? 0;
    const at = (t - bar) * LEVELS, i = Math.floor(at), a = list[i], b = list[Math.min(LEVELS, i + 1)];
    return Number.isNaN(a) ? (Number.isNaN(b) ? (this.s.v[id]?.value ?? 0) : b) : Number.isNaN(b) ? a : a + (b - a) * (at - i);
  }

  // --- moving ---------------------------------------------------------------------------------------
  private move(t: number) {
    const s = this.s, springs = (this.parts.joint ?? []).filter((j) => s.o[j.id].form === "spring" && !s.off[j.id]),
      fields = (this.parts.field ?? []).filter((f) => !s.off[f.id]).map((f) => ({ v: s.v[f.id], o: s.o[f.id], at: this.where(f.id) ?? [0, 0] })),
      push = new Map<number, [number, number]>();
    for (const j of springs) {
      const v = s.v[j.id], o = s.o[j.id], a = s.bodies.find((b) => b.p === o.a), b = o.b ? s.bodies.find((k) => k.p === o.b) : undefined;
      if (!a || (o.b && !b)) continue;
      const bx = b ? b.x : v.x, by = b ? b.y : v.y, dx = bx - a.x, dy = by - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6,
        va = this.velocity(a), vb = b ? this.velocity(b) : [0, 0],
        f = (v.stiff * (d - v.length)) / d, fx = f * dx + v.drag * (vb[0] - va[0]), fy = f * dy + v.drag * (vb[1] - va[1]);
      const add = (k: Body, x: number, y: number) => { const p = push.get(k.u) ?? [0, 0]; push.set(k.u, [p[0] + x, p[1] + y]); };
      add(a, fx, fy);
      if (b) add(b, -fx, -fy);
    }
    this.trail = [];
    const gone: Body[] = [];
    for (const b of s.bodies) {
      const path: number[] = [];
      this.trail.push(path);
      const dt = b.halt ? 0 : DT * this.pace(b.p);
      if (b.life && t + DT - b.born >= b.life) gone.push(b);
      if (b.on) {
        // The path may have moved under it.
        this.ride(b, dt, t, path);
        continue;
      }
      let ax = 0, ay = 0;
      const p = push.get(b.u);
      if (p) ((ax += p[0] / b.m), (ay += p[1] / b.m));
      for (const { v, o, at } of fields) {
        const dx = at[0] - b.x, dy = at[1] - b.y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
        if (v.reach && d > v.reach) continue;
        const fade = v.reach ? 1 - d / v.reach : 1;
        if (o.form === "pull") { const g = v.strength / (d2 + 0.05); ((ax += (g * dx) / (d || 1)), (ay += (g * dy) / (d || 1))); }
        else if (o.form === "swirl") ((ax += (-dy / (d || 1)) * -v.strength * fade), (ay += (dx / (d || 1)) * -v.strength * fade));
        else if (o.form === "flow") ((ax += v.strength * cos(rad(v.turn))), (ay += v.strength * sin(rad(v.turn))));
        else { const [vx, vy] = this.velocity(b); ((ax -= v.strength * 0.1 * vx), (ay -= v.strength * 0.1 * vy)); }
        s.work += 6;
      }
      const x0 = b.x, y0 = b.y;
      if (b.j && partOf(this.m, b.j) && !s.off[b.j]) {
        const v = s.v[b.j], long = Math.max(0.05, v.length), was = b.om;
        b.om += dt * (-(v.pull / long) * sin(b.th) + (ax * cos(b.th) + ay * sin(b.th)) / long - v.drag * b.om);
        b.om = clamp(b.om, -400, 400);
        b.th += b.om * dt;
        this.hang(b);
        if ((was < 0) !== (b.om < 0) && dt && was) { const u = was / (was - b.om); this.say(t + u * DT, "turn", b.p, this.about(b, t), undefined, sin(b.th) < 0 ? "left" : "right"); }
      } else {
        const ox = b.vx, oy = b.vy, more = dt ? dt * (1 + (b.rest ?? 0)) : 0;
        delete b.rest;
        ((b.vx += ax * more), (b.vy += ay * more));
        const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (v > 400) ((b.vx *= 400 / v), (b.vy *= 400 / v));
        ((b.x += b.vx * more), (b.y += b.vy * more));
        if (dt) this.walls(b, x0, y0, t);
        if (this.hears("turn") && dt) {
          if (ox && (ox < 0) !== (b.vx < 0)) this.say(t + clamp(ox / (ox - b.vx)) * DT, "turn", b.p, this.about(b, t), undefined, ox > 0 ? "right" : "left");
          if (oy && (oy < 0) !== (b.vy < 0)) this.say(t + clamp(oy / (oy - b.vy)) * DT, "turn", b.p, this.about(b, t), undefined, oy > 0 ? "top" : "low");
        }
        // Far out nobody will see it again.
        if (Math.abs(b.x) > 400 || Math.abs(b.y) > 400) gone.push(b);
      }
      path.push(x0, y0, 0, b.x, b.y, 1);
    }
    this.meet(t);
    this.surge(t);
    for (const b of new Set(gone)) this.lose(b, t + (b.life ? clamp((b.born + b.life - t) / DT) * DT : 0));
  }
  /** Waves reach what they reach, one ring at a time, and are weaker the further they have gone. */
  private surge(t: number) {
    const s = this.s;
    if (!s.waves.length) return;
    for (const w of s.waves) {
      const from = (t - w.t) * WAVE, to = from + DT * WAVE;
      s.work += s.bodies.length;
      for (const b of s.bodies) {
        const dx = b.x - w.x, dy = b.y - w.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= to || d < from - 1 || d > w.reach || w.hit.includes(b.u)) continue;
        w.hit.push(b.u);
        const hard = (w.force * (1 - 0.7 * (d / w.reach))) / b.m, nx = d > 1e-4 ? dx / d : 0, ny = d > 1e-4 ? dy / d : 1;
        // What follows a line is shaken off it, when the push is stronger than its hold.
        if (b.on && hard > 2) this.loose(b);
        if (b.on) { const [, , ax, ay] = this.at(b.on, b.s); b.v += hard * (nx * ax + ny * ay); }
        else if (b.j) b.om += (hard * (nx * cos(b.th) + ny * sin(b.th))) / Math.max(0.05, s.v[b.j].length);
        else { if (b.halt) ((b.halt = false), (b.vx = 0), (b.vy = 0)); ((b.vx += hard * nx), (b.vy += hard * ny)); }
        this.say(t + clamp((d - from) / (to - from)) * DT, "pushed", b.p, this.about(b, t, b.x, b.y, { impact: hard }));
      }
    }
    s.waves = s.waves.filter((w) => (t - w.t) * WAVE < w.reach);
  }
  private velocity(b: Body): [number, number] {
    if (b.halt) return [0, 0];
    if (b.on) { const [, , dx, dy] = this.at(b.on, b.s), { far } = this.line(b.on), v = b.v * (b.laps ? far[far.length - 1] : 1); return [dx * v, dy * v]; }
    if (b.j) { const v = b.om * this.s.v[b.j].length; return [v * cos(b.th), v * sin(b.th)]; }
    return [b.vx, b.vy];
  }
  /** Along a path, over switches and past its ends. */
  private ride(b: Body, dt: number, t: number, path: number[]) {
    const s = this.s;
    if (!this.track(b.on)) return this.loose(b);
    let left = dt, u = 0;
    for (let i = 0; i < 6; i++) {
      const { far, line } = this.line(b.on), long = b.laps ? 1 : far[far.length - 1] || 1e-6, [x0, y0] = i ? this.at(b.on, b.s) : [b.x, b.y];
      const to = b.s + (b.v * left) / long, closed = isClosed(line as any), forward = b.v >= 0;
      let stop = to, sw: Part | undefined;
      for (const k of this.parts.switch ?? []) {
        const v = s.v[k.id], o = s.o[k.id];
        if (o.on !== b.on || s.off[k.id] || !this.track(o.to)) continue;
        for (const at of closed ? [v.at, v.at + (forward ? 1 : -1)] : [v.at]) if (forward ? b.s < at && at <= stop : b.s > at && at >= stop) ((stop = at), (sw = k));
      }
      const done = Math.abs(to - b.s) > 1e-12 ? clamp((stop - b.s) / (to - b.s)) : 1;
      if (sw) {
        const [x, y] = this.at(b.on, wrap(stop) || (stop >= 1 ? 1 : 0)), u1 = u + ((left * done) / (dt || 1)) * 1;
        path.push(x0, y0, u, x, y, u1);
        this.say(t + u1 * DT, "cross", sw.id, this.about(b, t, x, y), this.thing(sw.id), s.v[sw.id].open >= 0.5 ? "over" : "past");
        if (s.v[sw.id].open >= 0.5) ((b.on = s.o[sw.id].to), (b.s = s.v[sw.id].toAt));
        else b.s = stop + (forward ? 1e-9 : -1e-9);
        ((left *= 1 - done), (u = u1));
        [b.x, b.y] = this.at(b.on, wrap(b.s) || clamp(b.s));
        if (left <= 1e-12) return;
        continue;
      }
      if (to >= 0 && to < 1) {
        b.s = to;
        [b.x, b.y] = this.at(b.on, b.s);
        path.push(x0, y0, u, b.x, b.y, 1);
        return;
      }
      // Past an end.
      const edge = to >= 1 ? 1 : 0, part = Math.abs(to - b.s) > 1e-12 ? clamp((edge - b.s) / (to - b.s)) : 1, u1 = dt ? u + (left * part) / dt : 1,
        [x, y] = this.at(b.on, edge), how = closed ? "round" : s.o[b.on].end, on = b.on;
      path.push(x0, y0, u, x, y, u1);
      const first = !b.halt && Math.abs(b.v) > 1e-9;
      if (first) {
        b.lap += edge ? 1 : -1;
        this.say(t + u1 * DT, closed || how === "round" ? "lap" : "end", on, this.about(b, t, x, y), this.thing(on), edge ? "on" : "back");
      }
      left *= 1 - part;
      u = u1;
      if (how === "round") b.s = 1 - edge;
      else if (how === "bounce") ((b.s = edge), (b.v = -b.v));
      else if (how === "on" && this.track(s.o[on].next)) {
        b.on = s.o[on].next;
        b.s = this.nearest(b.on, x, y);
        if (b.s >= 1 && b.v > 0) b.v = -b.v;
        else if (b.s <= 0 && b.v < 0) b.v = -b.v;
      } else if (how === "fall") {
        b.s = edge;
        [b.x, b.y] = [x, y];
        return this.loose(b);
      } else {
        ((b.s = edge), (b.halt = true));
        [b.x, b.y] = [x, y];
        return;
      }
      [b.x, b.y] = this.at(b.on, b.s);
      if (left <= 1e-12) return;
    }
  }
  /** Off its path or its pendulum, with the speed it had. */
  private loose(b: Body) {
    const [vx, vy] = b.on && !partOf(this.m, b.on) ? [0, 0] : this.velocity(b);
    ((b.on = ""), (b.j = ""), (b.vx = vx), (b.vy = vy));
  }
  private thing(id: string): It {
    const at = this.where(id) ?? [0, 0];
    return { part: id, tag: this.s.o[id]?.tag ?? "", x: at[0], y: at[1], is: { ...this.s.v[id] } };
  }
  private lose(b: Body, t: number) {
    const s = this.s, i = s.bodies.indexOf(b);
    if (i < 0) return;
    s.bodies.splice(i, 1);
    this.trail.splice(i, 1);
    this.say(t, "gone", b.p, this.about(b, t));
    this.release((n) => n.it?.u === b.u, t);
    for (const key of Object.keys(s.touch)) if (key.endsWith("/" + b.u) || key.includes("/" + b.u + "/")) delete s.touch[key];
  }
  private walls(b: Body, x0: number, y0: number, t: number) {
    const s = this.s;
    for (const w of this.parts.path ?? []) {
      if (s.o[w.id].wall !== "yes" || s.off[w.id]) continue;
      const now = this.line(w.id), was = s.geo[w.id] ? this.line(w.id, this.values(s.geo[w.id])) : now, { box } = now, r = b.r, key = `w/${w.id}/${b.u}`;
      if (Math.max(x0, b.x) + r < box[0] - 1 || Math.min(x0, b.x) - r > box[2] + 1 || Math.max(y0, b.y) + r < box[1] - 1 || Math.min(y0, b.y) - r > box[3] + 1) { delete s.touch[key]; continue; }
      const l = now.line, n = l.length / 2;
      let best: { d: number; qx: number; qy: number; nx: number; ny: number; u: number; wx: number; wy: number; through: boolean } | undefined, close = false;
      s.work += n;
      // Where a wall stands still, only the pieces beside the way the dot went can be hit.
      const near = r * 1.08 + 0.02, stands = was === now, left = Math.min(x0, b.x) - near, right = Math.max(x0, b.x) + near, low = Math.min(y0, b.y) - near, high = Math.max(y0, b.y) + near;
      for (let i = 1; i < n; i++) {
        const ax = l[2 * i - 2], ay = l[2 * i - 1], ex_ = l[2 * i], ey_ = l[2 * i + 1];
        if (stands && ((ax < left && ex_ < left) || (ax > right && ex_ > right) || (ay < low && ey_ < low) || (ay > high && ey_ > high))) continue;
        const dx = ex_ - ax, dy = ey_ - ay, q = dx * dx + dy * dy;
        if (!q) continue;
        const w1 = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / q), qx = ax + dx * w1, qy = ay + dy * w1, ex = b.x - qx, ey = b.y - qy, d = Math.sqrt(ex * ex + ey * ey);
        // Where it came from says which side it belongs on.
        const long = Math.sqrt(q), nx0 = -dy / long, ny0 = dx / long, bx = was.line.length === l.length ? was.line[2 * i - 2] : ax, by = was.line.length === l.length ? was.line[2 * i - 1] : ay,
          s0 = (x0 - bx) * nx0 + (y0 - by) * ny0, s1 = (b.x - ax) * nx0 + (b.y - ay) * ny0, side = s0 < 0 ? -1 : 1;
        let through = false;
        if (s0 * s1 < 0) { const u = s0 / (s0 - s1), cx = x0 + (b.x - x0) * u, cy = y0 + (b.y - y0) * u, k = ((cx - ax) * dx + (cy - ay) * dy) / q; through = k >= 0 && k <= 1; }
        if (d < r * 1.08 + 0.01) close = true;
        if (!(d < r || through) || (best && !through && best.d <= d)) continue;
        const flat = w1 > 0 && w1 < 1, nx = through || flat || !d ? nx0 * side : ex / d, ny = through || flat || !d ? ny0 * side : ey / d,
          d0 = Math.abs(s0), wx = was.line.length === l.length ? ((ax - bx) + ((l[2 * i] - was.line[2 * i]) - (ax - bx)) * w1) / DT : 0, wy = was.line.length === l.length ? ((ay - by) + ((l[2 * i + 1] - was.line[2 * i + 1]) - (ay - by)) * w1) / DT : 0;
        const [px, py, u] = through ? (() => { const k = s0 / (s0 - s1); return [x0 + (b.x - x0) * k, y0 + (b.y - y0) * k, k]; })() : [qx, qy, clamp(d0 > d ? (d0 - r) / (d0 - d) : 0)];
        best = { d: through ? -1 : d, qx: px, qy: py, nx, ny, u, wx, wy, through };
        if (through) break;
      }
      if (!best) { if (!close) delete s.touch[key]; continue; }
      const vn = (b.vx - best.wx) * best.nx + (b.vy - best.wy) * best.ny;
      ((b.x = best.qx + best.nx * r * 1.0001), (b.y = best.qy + best.ny * r * 1.0001));
      if (vn >= 0) continue;
      ((b.vx -= (1 + b.b) * vn * best.nx), (b.vy -= (1 + b.b) * vn * best.ny));
      const fresh = !(key in s.touch);
      s.touch[key] = t;
      if (fresh) b.rest = Math.min(1, 1 - best.u);
      // Something that lies still against a wall does not keep on hitting it.
      if (fresh && -vn > 0.25) this.say(t + best.u * DT, "hit", w.id, this.about(b, t, b.x, b.y, { impact: -vn }), { ...this.thing(w.id), x: best.qx, y: best.qy, is: { ...s.v[w.id], impact: -vn } });
    }
  }
  /** Dots that meet each other. */
  private meet(t: number) {
    const s = this.s, list = s.bodies, n = list.length;
    if (!this.hears("hit") && !list.some((b) => b.solid)) return;
    s.work += (n * n) / 2;
    // Those that touched and have parted can meet again.
    const by = new Map(list.map((b) => [b.u, b]));
    for (const key of Object.keys(s.touch)) {
      if (!key.startsWith("b/")) continue;
      const [, u, w] = key.split("/"), a = by.get(+u), b = by.get(+w);
      if (!a || !b || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 > ((a.r + b.r) * 1.08) ** 2) delete s.touch[key];
    }
    for (let i = 0; i < n; i++) {
      const a = list[i];
      for (let j = i + 1; j < n; j++) {
        const b = list[j], r = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
        const d = Math.sqrt(dx * dx + dy * dy), key = `b/${a.u}/${b.u}`;
        if (d >= r) continue;
        const [avx, avy] = this.velocity(a), [bvx, bvy] = this.velocity(b), nx = d ? dx / d : 1, ny = d ? dy / d : 0, vn = (avx - bvx) * nx + (avy - bvy) * ny,
          ta = this.trail[i], tb = this.trail[j], d0 = ta?.length && tb?.length ? Math.sqrt((tb[0] - ta[0]) ** 2 + (tb[1] - ta[1]) ** 2) : d, u = clamp(d0 > d ? (d0 - r) / (d0 - d) : 0),
          fresh = !(key in s.touch);
        s.touch[key] = t;
        const force = Math.sqrt((avx - bvx) ** 2 + (avy - bvy) ** 2);
        if (fresh && force > 0.02) { const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; this.say(t + u * DT, "hit", "", this.about(a, t, at.x, at.y, { impact: force }), this.about(b, t, at.x, at.y, { impact: force })); }
        if (!a.solid || !b.solid || vn <= 0) continue;
        const fa = a.on || a.j || a.halt ? 0 : 1 / a.m, fb = b.on || b.j || b.halt ? 0 : 1 / b.m;
        if (a.j && b.j && !a.halt && !b.halt) { const v = a.om * s.v[a.j].length, w = b.om * s.v[b.j].length; ((a.om = (w * Math.min(a.b, b.b)) / s.v[a.j].length), (b.om = (v * Math.min(a.b, b.b)) / s.v[b.j].length)); continue; }
        if (!fa && !fb) continue;
        const k = ((1 + Math.min(a.b, b.b)) * vn) / (fa + fb), gap = (r - d) / (fa + fb);
        ((a.vx -= k * fa * nx), (a.vy -= k * fa * ny), (b.vx += k * fb * nx), (b.vy += k * fb * ny));
        if (fa) ((a.x -= gap * fa * nx), (a.y -= gap * fa * ny));
        if (fb) ((b.x += gap * fb * nx), (b.y += gap * fb * ny));
      }
    }
  }

  // --- noticing ------------------------------------------------------------------------------------------
  private values(g: number[]): Record<string, number> {
    return { x: g[0], y: g[1], turn: g[2], size: g[3], twist: g[4], morph: g[5] };
  }
  private sense(t: number) {
    const s = this.s;
    for (const g of this.parts.path ?? []) {
      const v = s.v[g.id], now = [v.x, v.y, v.turn, v.size, v.twist, v.morph], was = s.geo[g.id] ?? now;
      s.geo[g.id] = now;
      if (s.o[g.id].gate !== "yes" || s.off[g.id]) continue;
      const b = this.line(g.id), still = now.every((x, i) => x === was[i]);
      let a = still ? b : this.line(g.id, this.values(was));
      if (a.line.length !== b.line.length) a = b;
      const n = b.line.length / 2, box = [Math.min(a.box[0], b.box[0]), Math.min(a.box[1], b.box[1]), Math.max(a.box[2], b.box[2]), Math.max(a.box[3], b.box[3])];
      s.bodies.forEach((k, at) => {
        if (k.on === g.id) return;
        const path = this.trail[at];
        let last = -1, lastWay = 0;
        for (let q = 0; path && q < path.length; q += 6) {
          const x0 = path[q], y0 = path[q + 1], u0 = path[q + 2], x1 = path[q + 3], y1 = path[q + 4], u1 = path[q + 5];
          if (Math.max(x0, x1) < box[0] || Math.min(x0, x1) > box[2] || Math.max(y0, y1) < box[1] || Math.min(y0, y1) > box[3]) continue;
          s.work += n;
          for (let i = 1; i < n; i++) {
            const A = a.line, B = b.line, p = 2 * i - 2;
            // How far to the left of this piece it is, while both of them move.
            const side = (w: number) => {
              const m = u0 + (u1 - u0) * w, ax = A[p] + (B[p] - A[p]) * m, ay = A[p + 1] + (B[p + 1] - A[p + 1]) * m, ex = A[p + 2] + (B[p + 2] - A[p + 2]) * m, ey = A[p + 3] + (B[p + 3] - A[p + 3]) * m;
              return (ex - ax) * (y0 + (y1 - y0) * w - ay) - (ey - ay) * (x0 + (x1 - x0) * w - ax);
            };
            const f0 = side(0), f1 = side(1);
            if (f0 >= 0 === f1 >= 0) continue;
            let lo = 0, hi = 1, flo = f0, fhi = f1, w = f0 / (f0 - f1);
            if (!still) for (let z = 0; z < 4; z++) { const f = side(w); if (Math.abs(f) < 1e-12) break; if (f >= 0 === flo >= 0) ((lo = w), (flo = f)); else ((hi = w), (fhi = f)); w = lo + ((hi - lo) * flo) / (flo - fhi); }
            const m = u0 + (u1 - u0) * w, ax = A[p] + (B[p] - A[p]) * m, ay = A[p + 1] + (B[p + 1] - A[p + 1]) * m, dx = A[p + 2] + (B[p + 2] - A[p + 2]) * m - ax, dy = A[p + 3] + (B[p + 3] - A[p + 3]) * m - ay,
              x = x0 + (x1 - x0) * w, y = y0 + (y1 - y0) * w, z = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-12);
            if (z < -1e-9 || z > 1 + 1e-9) continue;
            const way = f0 >= 0 ? 1 : -1;
            if (Math.abs(m - last) < 1e-6 && way === lastWay) continue;
            ((last = m), (lastWay = way));
            const { far } = b, along = (far[i - 1] + (far[i] - far[i - 1]) * clamp(z)) / (far[n - 1] || 1);
            this.say(t + m * DT, "cross", g.id, this.about(k, t, x, y), { ...this.thing(g.id), x, y, is: { ...s.v[g.id], along } }, way > 0 ? "on" : "back");
          }
        }
      });
    }
    for (const z of this.parts.zone ?? []) {
      if (s.off[z.id]) continue;
      const zone = z.id;
      s.work += s.bodies.length;
      for (const [i, b] of s.bodies.entries()) {
        const key = `z/${zone}/${b.u}`, within = this.inZone(zone, b.x, b.y), was = key in s.touch, path = this.trail[i];
        if (within && !was) {
          // Somewhere between the two steps. Found by halving.
          let lo = 0, hi = 1;
          if (path?.length) for (let q = 0; q < 12; q++) { const u = (lo + hi) / 2, [x, y] = along(path, u); if (this.inZone(zone, x, y)) hi = u; else lo = u; }
          s.touch[key] = t + hi * DT;
          this.say(t + hi * DT, "enter", zone, this.about(b, t), this.thing(zone));
        } else if (!within && was) {
          let lo = 0, hi = 1;
          if (path?.length) for (let q = 0; q < 12; q++) { const u = (lo + hi) / 2, [x, y] = along(path, u); if (this.inZone(zone, x, y)) lo = u; else hi = u; }
          delete s.touch[key];
          this.say(t + hi * DT, "leave", zone, this.about(b, t), this.thing(zone));
        }
      }
      for (const r of this.rulesOn.get("stay") ?? []) if (r.when.of && akin(this.m, zone, r.when.of)) for (const b of s.bodies) {
        const since = s.touch[`z/${zone}/${b.u}`], due = since + (r.when.long ?? 0.25);
        if (since !== undefined && due >= t && due < t + DT) this.say(due, "stay", zone, this.about(b, t), this.thing(zone), undefined, 0, r.id);
      }
    }
    for (const g of this.parts.cells ?? []) if (this.hears("enter")) {
      const c = s.cells[g.id];
      for (const b of s.bodies) {
        const at = this.cellAt(g.id, b.x, b.y), key = `c/${g.id}/${b.u}`, now = at ? at[1] * c.w + at[0] : -1;
        if (now !== (s.touch[key] ?? -1)) {
          s.touch[key] = now;
          if (at && c.age[now]) this.say(t + DT / 2, "enter", g.id, this.about(b, t), this.cell(g.id, at[0], at[1]));
        }
      }
    }
    for (const p of this.parts.plant ?? []) if (this.hears("hit")) {
      const twigs = s.plants[p.id];
      s.work += twigs.length * s.bodies.length;
      for (const b of s.bodies) {
        const near = twigs.find((k) => (k.x - b.x) ** 2 + (k.y - b.y) ** 2 < (b.r + 0.08) ** 2), key = `p/${p.id}/${b.u}`;
        if (near && s.touch[key] !== near.i) { s.touch[key] = near.i; this.say(t + DT / 2, "hit", p.id, this.about(b, t, b.x, b.y, { impact: Math.abs(this.speed(b)) }), this.twig(p.id, near, t)); }
        else if (!near) delete s.touch[key];
      }
    }
    for (const r of this.rulesOn.get("near") ?? []) {
      const far = this.num(r.when.level, undefined, undefined, r.id, 1), mine = this.crowd(r.when.of), others = this.crowd(r.when.by);
      s.work += mine.length * others.length;
      for (const a of mine) for (const b of others) {
        if (a.u === b.u && a.part === b.part) continue;
        if (r.when.of === r.when.by && a.u! > b.u!) continue;
        const d = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2), key = `n/${r.id}/${a.u ?? a.part}/${b.u ?? b.part}`, was = s.watch[key];
        if (d < far && !(was && was[0] > 0)) {
          if (was) this.say(t + (was[1] > d ? clamp((was[1] - far) / (was[1] - d)) : 0) * DT, "near", r.when.of ?? "", a, b, undefined, 0, r.id);
          s.watch[key] = [1, d];
        } else s.watch[key] = [was && was[0] > 0 && d < far * 1.05 ? 1 : -1, d];
      }
    }
    for (const r of this.rulesOn.get("passes") ?? []) {
      const of = r.when.of ?? "", what: Live = { read: r.when.read ?? "value", of: "it" }, over = this.num(r.when.level, undefined, undefined, r.id), kind = partOf(this.m, of)?.kind,
        many = of.startsWith("#") || kind === "body" || kind === "emitter" && !["count"].includes(what.read);
      for (const it of many ? this.crowd(of) : [undefined]) {
        const v = it ? this.reading(what, it, undefined, r.id) : this.reading({ ...what, of }, undefined, undefined, r.id), key = `v/${r.id}/${it?.u ?? ""}`, was = s.watch[key], slack = 0.002 * (Math.abs(over) + 1),
          side = !was ? (v >= over ? 1 : -1) : was[0] > 0 ? (v < over - slack ? -1 : 1) : v >= over ? 1 : -1;
        if (was && side !== was[0]) this.say(t + clamp((over - was[1]) / (v - was[1] || 1)) * DT, "passes", of, it ?? this.thing(of), undefined, side > 0 ? "up" : "down", 0, r.id);
        s.watch[key] = [side, v];
      }
    }
  }
  /** Those that a rule means, each as something to read from. */
  private crowd(id = ""): It[] {
    const p = partOf(this.m, id);
    if (!id) return this.s.bodies.map((b) => this.about(b));
    if (id.startsWith("#") || p?.kind === "body" || p?.kind === "emitter") return this.bodiesOf(id).map((b) => this.about(b));
    return p ? [this.thing(id)] : [];
  }
  cellAt(id: string, x: number, y: number): [number, number] | undefined {
    const v = this.s.v[id], g = this.s.cells[id], c = Math.floor(((x - v.x + v.w / 2) / v.w) * g.w), r = Math.floor(((v.y + v.h / 2 - y) / v.h) * g.h);
    return c >= 0 && r >= 0 && c < g.w && r < g.h ? [c, r] : undefined;
  }
  private clocks(t: number) {
    const s = this.s;
    for (const c of this.parts.clock ?? []) {
      const k = s.clocks[c.id], v = s.v[c.id], by = s.off[c.id] ? 0 : (DT * this.pace(c.id) * v.run) / Math.max(1 / 128, v.every);
      if (k.n === -1 && k.ph === 0 && by >= 0) {
        k.n = 0;
        if (by) this.say(t, "tick", c.id, this.ticked(c.id));
      }
      if (!by) continue;
      const from = k.ph, to = k.ph + by;
      // So close to a whole number that it can only be rounding.
      const clean = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x);
      k.ph = clean(to);
      const a = Math.floor(clean(from)), b = Math.floor(k.ph);
      for (let i = 1, n = Math.abs(b - a); i <= n && i <= 8; i++) {
        const whole = by > 0 ? a + i : a - i + 1, u = (whole - from) / by;
        k.n = by > 0 ? whole : whole - 1;
        this.say(Math.min(t + u * DT, t + DT), "tick", c.id, this.ticked(c.id));
      }
    }
  }
  private ticked(id: string): It {
    const v = this.s.v[id], n = this.s.clocks[id].n, at = this.thing(id);
    return { ...at, is: { ...at.is, count: wrap(n, Math.max(1, Math.round(v.round))), ticks: n } };
  }
  /** What comes from other places: the patch, somebody's hand, and what was put off until now. */
  private outside(t: number) {
    const s = this.s, end = t + DT;
    for (const p of this.parts.signal ?? []) if (s.o[p.id].way === "in") for (const h of this.ways.hits?.(p.id, t, end) ?? []) this.sent(p.id, h.t, h.note ?? 0, h.force, 0, h.note);
    this.byHand(t);
    const due = s.waits.filter((w) => w.t < end);
    if (due.length) {
      s.waits = s.waits.filter((w) => w.t >= end);
      for (const w of due.sort((a, b) => a.t - b.t || a.n - b.n)) {
        const r = this.m.rules.find((r) => r.id === w.r), a = r?.do[w.a];
        if (r && a && !r.off) this.act(r, a, w.a, Math.max(w.t, t), w.it, w.other, w.deep, "");
      }
    }
  }
  /** What fingers do. That works in a pause as well, but nothing answers it then. */
  private byHand(t: number) {
    const s = this.s, end = t + DT;
    for (const k of this.touches) {
      if (k.at < t - 1e-9 || k.at >= end - 1e-9) continue;
      if (k.do === "push") { s.waves = [...s.waves.slice(-11), { x: k.x ?? 0, y: k.y ?? 0, t: k.at, force: clamp(k.value ?? 12, -60, 60), reach: clamp(k.reach ?? 10, 0.5, 60), hit: [], ...(k.by ? { by: k.by } : {}) }]; continue; }
      if (k.do === "clear") { for (const b of s.bodies.filter((b) => b.by && (!k.by || b.by === k.by))) this.lose(b, k.at); continue; }
      const p = partOf(this.m, k.of), b = s.bodies.find((b) => b.p === k.of || "u" + b.u === k.of);
      if (k.do === "reset") {
        // What moves and grows, or what the rules remember. Each by itself.
        for (const q of this.m.parts) if (this.parts[q.kind]?.includes(q) && (k.of === "rules") === (q.kind === "memory" || q.kind === "clock")) this.renew(q, false, k.at);
        if (k.of === "rules") ((s.turns = {}), (s.last = {}), (s.waits = []));
        else this.release(() => true, k.at);
      } else if (k.do === "send" && p) this.sent(k.of, k.at, k.value ?? 1, 1, 0);
      else if (k.do === "set") { const a = this.m.knobs.find((a) => a.id === k.of); if (a) s.v[a.id].value = clamp(k.value ?? 0, a.min, a.max); }
      else if (k.do === "tap" && p?.kind === "plant") this.prune(k.of, "near", 1, k.at, { part: k.of, tag: "", x: k.x ?? 0, y: k.y ?? 0, is: {} });
      else if (k.do === "tap" && p?.kind === "cells") { const at = this.cellAt(k.of, k.x ?? 0, k.y ?? 0); if (at) this.write(k.of, at[0], at[1], k.value === undefined ? "flip" : k.value ? "x" : ".", k.at, 0); }
      else if (k.do === "tap" && p?.kind === "emitter") this.spawn(p, 1, k.at, 0, undefined);
      else if (k.do === "launch" && p?.kind === "emitter") {
        const before = s.next;
        this.spawn(p, 1, k.at, 0, { ...this.thing(k.of), x: k.x ?? s.v[k.of].x, y: k.y ?? s.v[k.of].y });
        const made = s.bodies.find((b) => b.u >= before && b.p === k.of);
        if (made) { if (!made.on) ((made.vx = clamp(k.vx ?? made.vx, -60, 60)), (made.vy = clamp(k.vy ?? made.vy, -60, 60))); if (k.life !== undefined) made.life = Math.max(0, k.life); if (k.kept !== undefined) made.kept = k.kept; if (k.by) made.by = k.by; }
      } else if (k.do === "grow" && p?.kind === "plant" && s.plants[k.of]) this.grow(k.of, undefined, Math.round(k.value ?? 1), k.at, 0, "");
      else if (k.do === "tap" && (p?.kind === "switch" || p?.kind === "clock" || p?.kind === "field")) this.turn(k.of);
      else if (b && (k.do === "move" || k.do === "throw")) {
        if (b.on) { b.s = this.nearest(b.on, k.x ?? b.x, k.y ?? b.y); [b.x, b.y] = this.at(b.on, b.s); }
        else if (b.j) { const v = s.v[b.j]; b.th = atan2((k.x ?? b.x) - v.x, v.y - (k.y ?? b.y)); b.om = 0; this.hang(b); }
        else if (k.do === "move") ((b.x = k.x ?? b.x), (b.y = k.y ?? b.y), (b.vx = 0), (b.vy = 0));
        else ((b.vx = k.x ?? 0), (b.vy = k.y ?? 0));
      } else if (k.do === "move" && s.v[k.of] && "x" in s.v[k.of]) ((s.v[k.of].x = k.x ?? s.v[k.of].x), (s.v[k.of].y = k.y ?? s.v[k.of].y));
    }
  }
  private sent(id: string, t: number, value: number, force: number, deep: number, note?: number) {
    this.s.v[id].value = value;
    const at = this.thing(id);
    this.say(t, "signal", id, { ...at, is: { ...at.is, value, force, note: note ?? value } }, undefined, undefined, deep);
  }

  // --- rules ----------------------------------------------------------------------------------------------------
  private means(want: string | undefined, it: It | undefined): boolean {
    return !want || (!!it && (want.startsWith("#") ? it.tag === want.slice(1) : akin(this.m, it.part, want)));
  }
  private answer(e: Happened) {
    const s = this.s;
    let mark: Mark | undefined;
    if (e.it && !this.quiet) {
      this.marks.push(mark = { t: e.t, on: e.on, of: e.of || e.it.part, x: e.other && e.on === "cross" ? e.it.x : e.it.x, y: e.it.y, by: e.it.part, u: e.it.u });
      this.wrote[0]++;
      if (this.marks.length > 3000) this.marks.splice(0, 1000);
    }
    if (e.on === "leave") this.release((n) => n.it?.u === e.it?.u && n.of === e.of && (n as any).until === "leave", e.t);
    for (const r of this.rulesOn.get(e.on) ?? []) {
      if (e.rule && e.rule !== r.id) continue;
      const w = r.when;
      let it = e.it, other = e.other;
      if (e.on === "hit") {
        // Either of the two may be the one that is meant.
        const fits = (a?: It, b?: It) => this.means(w.by, a) && a?.u !== undefined && this.means(w.of, b);
        if (!fits(it, other)) { if (fits(other, it)) [it, other] = [other, it]; else continue; }
      } else {
        if (w.of && !akin(this.m, e.of, w.of) && !(w.of.startsWith("#") && this.means(w.of, e.it))) continue;
        if (!this.means(w.by, e.it)) continue;
      }
      if (w.way && w.way !== e.way) continue;
      if (++s.events > MOST.perBar) {
        this.trip(e.t, r.id, "Too much happened in one bar. The rest of the bar is left out");
        s.tired = (Math.floor(s.k / STEPS) + 1) * STEPS;
        this.happened = [];
        return;
      }
      if (e.deep > MOST.chain) { this.trip(e.t, r.id, "It sets itself off again and again. It was stopped after " + MOST.chain); continue; }
      const who = r.id + "/" + (it?.u ?? it?.part ?? "");
      if (r.rest && e.t - (s.last[who] ?? -1e9) < r.rest / Math.max(0.01, this.pace(r.id)) - 1e-9) { this.miss(e.t, r, "it happened again too soon", it); continue; }
      if (!this.pace(r.id) && this.rateOf[r.id]) { this.miss(e.t, r, `${called(this.m, this.rateOf[r.id])} stands still`, it); continue; }
      const why = this.fails(r, it, other);
      if (why) { this.miss(e.t, r, why, it); continue; }
      s.last[who] = e.t;
      if (mark) mark.rule ??= r.id;
      r.do.forEach((a, i) => {
        const after = this.num(a.after, it, other, r.id) / Math.max(0.01, this.pace(r.id));
        if (after > 0) {
          if (s.waits.length >= MOST.waiting) return this.trip(e.t, r.id, `More than ${MOST.waiting} things were waiting`);
          s.waits.push({ t: e.t + after, n: s.next++, r: r.id, a: i, it, other, deep: 0 });
        } else this.act(r, a, i, e.t, it, other, e.deep, e.of);
      });
    }
  }
  private miss(t: number, r: Rule, why: string, it?: It) {
    if (this.quiet) return;
    const last = this.missed.at(-1);
    if (last && last.rule === r.id && t - last.t < 1 / 64) return;
    this.missed.push({ t, rule: r.id, why, it });
    this.wrote[1]++;
    if (this.missed.length > 600) this.missed.splice(0, 200);
  }
  /** Why the conditions say no, or nothing when they say yes. */
  private fails(r: Rule, it?: It, other?: It): string {
    if (!r.if.length) return "";
    let first = "";
    r.if.some((k: Cond, i) => {
      let no = "";
      if (k.is === "chance") { const p = this.num(k.p, it, other, r.id), x = this.throw(r.id + "?" + i); if (x >= p) no = `the dice said no: ${Math.round(x * 100)} against ${Math.round(p * 100)}%`; }
      else if (k.is === "every") { const n = (this.s.turns[r.id + "#" + i] = (this.s.turns[r.id + "#" + i] ?? 0) + 1) - 1; if (n % k.n !== k.at % k.n) no = `it was number ${(n % k.n) + 1} of ${k.n}, and it waits for number ${(k.at % k.n) + 1}`; }
      else {
        const a = this.num(k.a, it, other, r.id), b = this.num(k.b, it, other, r.id), same = Math.abs(a - b) < 1e-6;
        if (!(k.op === "<" ? a < b && !same : k.op === ">" ? a > b && !same : k.op === "=" ? same || Math.round(a) === b : !same)) no = `${isLive(k.a) ? k.a.read : "it"} was ${+a.toFixed(2)}, and not ${k.op === "<" ? "below" : k.op === ">" ? "above" : k.op === "=" ? "" : "other than"} ${+b.toFixed(2)}`.replace("  ", " ");
      }
      if (r.any) { if (!no) return !(first = ""); first ||= no; return false; }
      return !!(first = no);
    });
    return first;
  }
  private one(id: string | undefined, it?: It, other?: It): { b?: Body; id?: string; it?: It }[] {
    if (!id || id === "it" || id === "other") {
      const w = id === "other" ? other : it;
      if (!w) return [];
      if (w.u !== undefined) { const b = this.s.bodies.find((b) => b.u === w.u); return b ? [{ b, it: w }] : []; }
      return [{ id: w.part, it: w }];
    }
    if (id.startsWith("#")) return this.bodiesOf(id).map((b) => ({ b }));
    return partOf(this.m, id)?.kind === "body" ? [{ id }] : [{ id }];
  }
  /** The other way round. */
  private turn(id: string, b?: Body) {
    const s = this.s, p = partOf(this.m, id), v = s.v[id];
    if (b) { ((b.v = -b.v), (b.vx = -b.vx), (b.vy = -b.vy), (b.om = -b.om)); return; }
    if (p?.kind === "body") for (const k of this.bodiesOf(id)) this.turn("", k);
    else if (p?.kind === "switch") v.open = v.open >= 0.5 ? 0 : 1;
    else if (p?.kind === "clock") v.run = v.run ? -v.run : 1;
    else if (p?.kind === "field") v.strength = -v.strength;
    else if (p?.kind === "memory") v.value = this.bounds(id, "value", v.value ? 0 : 1);
    else if (v && "rate" in v) v.run = v.run ? 0 : 1;
  }
  private act(r: Rule, a: Action, index: number, t: number, it: It | undefined, other: It | undefined, deep: number, of: string) {
    if (a.each) {
      const list = this.items(a, it, other, r.id);
      if (list.length > MOST.notes) this.trip(t, r.id, `Only the first ${MOST.notes} were used`);
      for (const k of list.slice(0, MOST.notes)) this.act(r, { ...a, each: undefined }, index, t, k, it, deep, of);
      return;
    }
    const s = this.s, val = (or = 0) => this.num(a.value, it, other, r.id, or), to = a.to ?? "it";
    if (a.do === "play") return this.play(r, a, t, it, other, of);
    if (a.do === "release") return this.release((n) => n.out === a.to, t);
    if (a.do === "again") {
      const k = s.k, { turns, next, events, work } = s;
      this.release(() => true, t);
      this.s = this.first(k);
      Object.assign(this.s, { next: this.s.next + next, events, work, ...(this.m.locked ? {} : { turns }) });
      return;
    }
    if (a.do === "send") { if (a.to && s.v[a.to]) this.sent(a.to, t, val(it?.is.kept ?? 1), clamp(this.num(a.force, it, other, r.id, 1)), deep + 1); return; }
    if (a.do === "push") { const at = this.where(a.to ?? "", it, other); if (at) s.waves = [...s.waves.slice(-11), { x: at[0], y: at[1], t, force: clamp(val(12), -60, 60), reach: 10, hit: [] }]; return; }
    if (a.do === "merge") {
      const x = this.one("it", it)[0]?.b, y = this.one("other", it, other)[0]?.b;
      if (!x || !y || x === y) return;
      const m = x.m + y.m;
      ((x.vx = (x.vx * x.m + y.vx * y.m) / m), (x.vy = (x.vy * x.m + y.vy * y.m) / m), (x.r = Math.min(3, Math.sqrt(x.r * x.r + y.r * y.r))), (x.m = m));
      return this.lose(y, t);
    }
    if (a.do === "spawn") { const p = partOf(this.m, a.to); if (p?.kind === "emitter") this.spawn(p, Math.round(val(1)), t, deep, a.text === "it" ? it : undefined, r.id); return; }
    if (a.do === "write") {
      const g = a.to ? s.cells[a.to] : undefined;
      if (!g || !a.to) return;
      const at = a.column !== undefined || a.row !== undefined ? [Math.round(this.num(a.column, it, other, r.id)), Math.round(this.num(a.row, it, other, r.id))] : it ? this.cellAt(a.to, it.x, it.y) : undefined;
      if (!at) return;
      const big = Math.min(6, Math.round(val(0)));
      for (let y = -big; y <= big; y++) for (let x = -big; x <= big; x++) if (x * x + y * y <= big * big + 0.5) this.write(a.to, at[0] + x, at[1] + y, a.text ?? "x", t, deep + 1);
      return;
    }
    if (a.do === "grow") { for (const id of Object.keys(s.plants)) if (a.to && akin(this.m, id, a.to)) this.grow(id, it?.part === id ? it.twig : undefined, Math.round(val(0)), t, deep + 1, r.id); return; }
    if (a.do === "prune") { if (a.to && s.plants[a.to]) this.prune(a.to, a.text || "it", Math.max(1, Math.round(val(1))), t, it, deep + 1); return; }
    for (const k of this.one(to, it, other)) {
      const id = k.id ?? "", p = partOf(this.m, id), group = this.m.groups.find((g) => g.id === id);
      if (a.do === "set" || a.do === "add" || a.do === "times") {
        const key = a.key ?? "value";
        if (a.text !== undefined && a.value === undefined && s.o[id]) { s.o[id][key] = a.text; continue; }
        const old = k.b ? this.of(k.b, key) : p?.kind === "body" && this.bodiesOf(id)[0] ? this.of(this.bodiesOf(id)[0], key) : (s.v[id]?.[key] ?? 0),
          x = a.do === "set" ? val() : a.do === "add" ? old + val() : old * val(1),
          ref = k.b ? "u" + k.b.u : id;
        s.glides = s.glides.filter((g) => g.id !== ref || g.key !== key);
        if (a.glide) s.glides.push({ id: ref, key, a: old, b: x, from: t, to: t + a.glide / Math.max(0.01, this.pace(r.id)) });
        else this.set(ref, key, x);
        if (k.it && k.b) k.it.is[key] = x;
      } else if (a.do === "reverse") this.turn(id, k.b);
      else if (a.do === "start" || a.do === "stop") {
        const on = a.do === "start";
        if (k.b) k.b.halt = !on;
        else if (p?.kind === "body") for (const b of this.bodiesOf(id)) b.halt = !on;
        else if (p?.kind === "clock") s.v[id].run = on ? s.v[id].run || 1 : 0;
        else if (group) s.v[id].run = +on;
        else if (on) delete s.off[id];
        else { s.off[id] = 1; if (outOf(this.m, id)) this.release((n) => n.out === id, t); }
      } else if (a.do === "reset" || a.do === "clear") {
        for (const q of group ? group.parts.map((i) => partOf(this.m, i)!) : p ? [p] : k.b ? [partOf(this.m, k.b.p)!] : []) this.renew(q, a.do === "clear", t);
      } else if (a.do === "remove") {
        if (k.b) this.lose(k.b, t);
        else if (k.it?.twig !== undefined) this.prune(id, "it", 1, t, k.it, deep + 1);
        else if (k.it?.cell) this.write(id, k.it.cell[0], k.it.cell[1], ".", t, deep + 1);
        else for (const b of this.bodiesOf(id)) this.lose(b, t);
      } else if (a.do === "split" && k.b) {
        const n = clamp(Math.round(val(2)), 2, 8), b = k.b, d = atan2(b.vy, b.vx), v = this.speed(b);
        if (s.bodies.length + n > MOST.bodies) { this.trip(t, r.id, `There are ${MOST.bodies} dots, and no room for more`); continue; }
        for (let i = 1; i < n; i++) {
          const q: Body = { ...b, u: s.next++, born: t }, h = d + rad(((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 60) / (n - 1));
          if (!q.on && !q.j) ((q.vx = v * cos(h)), (q.vy = v * sin(h)));
          else if (q.on) q.v = i % 2 ? -q.v : q.v * (1 + i / 7);
          s.bodies.push(q);
          this.trail.push([]);
          this.say(t, "born", q.p, this.about(q, t), undefined, undefined, deep + 1);
        }
      } else if (a.do === "move") {
        const at = this.where(a.key ?? "", it, other);
        for (const b of k.b ? [k.b] : this.bodiesOf(id)) if (at) { ((b.on = ""), (b.j = ""), (b.x = at[0]), (b.y = at[1])); this.still(b); }
        if (at && p && p.kind !== "body" && "x" in s.v[id]) ((s.v[id].x = at[0]), (s.v[id].y = at[1]));
      } else if (a.do === "attach" || a.do === "free") {
        for (const b of k.b ? [k.b] : this.bodiesOf(id)) {
          if (a.do === "free") { if (b.on || b.j) this.loose(b); b.halt = false; continue; }
          const on = partOf(this.m, a.key === "other" ? other?.part : a.key && akin(this.m, of, a.key) ? of : a.key);
          if (on?.kind === "path" && this.track(on.id)) {
            const [vx, vy] = this.velocity(b), s1 = a.value !== undefined ? clamp(val()) : this.nearest(on.id, b.x, b.y), [x, y, dx, dy] = this.at(on.id, s1), v = Math.sqrt(vx * vx + vy * vy), way = vx * dx + vy * dy < 0 ? -1 : 1;
            if (!b.on) b.v = (b.laps ? Math.abs(b.v) : v) * way;
            ((b.j = ""), (b.on = on.id), (b.s = s1), (b.x = x), (b.y = y), (b.halt = false));
            this.still(b);
          } else if (on?.kind === "joint" && this.s.o[on.id].form !== "spring") {
            const [vx, vy] = this.velocity(b), v = s.v[on.id];
            ((b.on = ""), (b.j = on.id), (b.th = atan2(b.x - v.x, v.y - b.y)));
            b.om = (vx * cos(b.th) + vy * sin(b.th)) / Math.max(0.05, v.length);
            this.hang(b);
            this.still(b);
          } else if (on?.kind === "joint") s.o[on.id].a = b.p;
        }
      } else if (a.do === "step") {
        if (p?.kind === "clock") { const c = s.clocks[id]; c.n += 1; c.ph = c.n; this.say(t, "tick", id, this.ticked(id), undefined, undefined, deep + 1); }
        if (p?.kind === "cells") this.live(p, t, deep + 1);
      } else if (a.do === "fill" && p?.kind === "cells") {
        const g = s.cells[id], much = val(0.3);
        for (let i = 0; i < g.age.length; i++) g.age[i] = this.throw(r.id) < much ? 1 : 0;
      }
    }
  }
  /** It was put here, and did not travel. Nothing is crossed on the way. */
  private still(b: Body) {
    const i = this.s.bodies.indexOf(b);
    if (this.trail[i]) this.trail[i] = [];
    for (const key of Object.keys(this.s.touch)) if (key.startsWith("w/") && key.endsWith("/" + b.u)) delete this.s.touch[key];
  }
  private of(b: Body, key: string): number {
    return key === "x" ? b.x : key === "y" ? b.y : key === "speed" ? (b.on ? b.v : this.speed(b)) : key === "heading" ? this.heading(b) : key === "at" ? b.s : key === "mass" ? b.m : key === "size" ? b.r : key === "bounce" ? b.b : key === "life" ? b.life : key === "kept" ? b.kept : 0;
  }
  private renew(p: Part, empty: boolean, t: number) {
    const s = this.s;
    s.v[p.id] = this.numbers(p.v);
    s.o[p.id] = { ...p.o };
    delete s.off[p.id];
    s.glides = s.glides.filter((g) => g.id !== p.id);
    if (p.kind === "emitter") for (const b of this.bodiesOf(p.id)) this.lose(b, t);
    else if (p.kind === "body") { s.bodies = s.bodies.filter((b) => b.p !== p.id); this.begin(p); this.trail = s.bodies.map(() => []); }
    else this.begin(p);
    if (empty && p.kind === "cells") s.cells[p.id].age.fill(0);
  }
  private items(a: Action, it: It | undefined, other: It | undefined, who: string): It[] {
    const s = this.s, id = a.each!, p = partOf(this.m, id);
    if (p?.kind === "cells") {
      const g = s.cells[id], c = a.column === undefined ? -1 : wrap(Math.round(this.num(a.column, it, other, who)), g.w), r = a.row === undefined ? -1 : wrap(Math.round(this.num(a.row, it, other, who)), g.h), list: It[] = [];
      s.work += g.age.length;
      for (let i = 0; i < g.age.length && list.length <= MOST.notes; i++) if (g.age[i] && (c < 0 || i % g.w === c) && (r < 0 || Math.floor(i / g.w) === r)) list.push(this.cell(id, i % g.w, Math.floor(i / g.w)));
      return list;
    }
    if (p?.kind === "plant") return s.plants[id].filter((k) => k.tip || a.text === "all").map((k) => this.twig(id, k));
    return this.crowd(id);
  }

  // --- things that come and go --------------------------------------------------------------------------------------
  private spawn(p: Part, n: number, t: number, deep: number, at?: It, rule = "") {
    const s = this.s, v = s.v[p.id];
    if (s.off[p.id]) return;
    for (let i = 0; i < clamp(n, 0, 32); i++) {
      if (this.bodiesOf(p.id).length >= v.most) {
        if (s.o[p.id].full !== "oldest") return;
        this.lose(this.bodiesOf(p.id)[0], t);
      }
      if (s.bodies.length >= MOST.bodies) return this.trip(t, rule, `There are ${MOST.bodies} dots, and no room for more`);
      const b = this.made(p, t), h = rad(v.heading + (this.throw(p.id) - 0.5) * v.spread);
      ((b.vx = v.speed * cos(h)), (b.vy = v.speed * sin(h)));
      if (at) ((b.x = at.x), (b.y = at.y));
      if (this.track(s.o[p.id].on)) { b.on = s.o[p.id].on; b.s = at ? this.nearest(b.on, at.x, at.y) : v.at; [b.x, b.y] = this.at(b.on, b.s); }
      this.trail.push([]);
      this.say(t, "born", p.id, this.about(b, t), undefined, undefined, deep + 1);
    }
  }
  private write(id: string, c: number, r: number, to: string, t: number, deep: number) {
    const g = this.s.cells[id], round = this.s.o[id].edge === "round";
    if (round) ((c = wrap(c, g.w)), (r = wrap(r, g.h)));
    if (c < 0 || r < 0 || c >= g.w || r >= g.h) return;
    const i = r * g.w + c, was = !!g.age[i], now = to === "flip" ? !was : to !== ".";
    if (was === now) return;
    g.age[i] = +now;
    if (this.hears(now ? "born" : "dies")) this.say(t, now ? "born" : "dies", id, this.cell(id, c, r), undefined, "written", deep);
  }
  /** One generation. */
  private live(p: Part, t: number, deep: number) {
    const s = this.s, g = s.cells[p.id], next = g.age.slice(), born: number[] = [], dead: number[] = [];
    s.work += g.age.length * 26;
    for (let i = 0; i < g.age.length; i++) {
      const n = this.around(p.id, i % g.w, Math.floor(i / g.w));
      if (g.age[i]) { if (p.stay!.includes(n)) next[i] = g.age[i] + 1; else ((next[i] = 0), dead.push(i)); }
      else if (p.born!.includes(n)) ((next[i] = 1), born.push(i));
    }
    Object.assign(g, { age: next, gen: g.gen + 1, births: born.length, deaths: dead.length });
    this.say(t, "steps", p.id, { ...this.thing(p.id), is: { ...s.v[p.id], births: born.length, deaths: dead.length, generation: g.gen, alive: next.reduce((n, a) => n + +!!a, 0) } }, undefined, undefined, deep);
    if (this.hears("born")) for (const i of born.slice(0, MOST.notes)) this.say(t, "born", p.id, this.cell(p.id, i % g.w, Math.floor(i / g.w)), undefined, "grown", deep);
    if (this.hears("dies")) for (const i of dead.slice(0, MOST.notes)) this.say(t, "dies", p.id, this.cell(p.id, i % g.w, Math.floor(i / g.w)), undefined, "grown", deep);
  }
  private grow(id: string, only: number | undefined, most: number, t: number, deep: number, rule: string) {
    const s = this.s, list = s.plants[id], v = s.v[id], tips = list.filter((k) => k.tip && (only === undefined || k.i === only));
    for (const tip of most > 0 ? tips.slice(0, most) : tips) {
      if (list.length >= Math.min(v.most, MOST.nodes)) {
        for (const k of list) k.tip = false;
        this.say(t, "stuck", id, this.twig(id, tip, t), undefined, "full", deep);
        if (list.length >= MOST.nodes) this.trip(t, rule, `The plant has ${MOST.nodes} branches, and grows no more`);
        return;
      }
      let h = tip.h;
      if (v.lean) {
        let ax = 0, ay = 0;
        for (const f of this.parts.field ?? []) if (!s.off[f.id]) {
          const [x, y] = this.where(f.id) ?? [0, 0], q = s.v[f.id], form = s.o[f.id].form, dx = x - tip.x, dy = y - tip.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (q.reach && d > q.reach) continue;
          const f0 = Math.sign(q.strength);
          if (form === "pull") ((ax += (f0 * dx) / d), (ay += (f0 * dy) / d));
          if (form === "flow") ((ax += f0 * cos(rad(q.turn))), (ay += f0 * sin(rad(q.turn))));
          if (form === "swirl") ((ax += (f0 * dy) / d), (ay -= (f0 * dx) / d));
        }
        if (ax || ay) { const to = deg(atan2(ay, ax)), off = wrap(to - h + 180, 360) - 180; h += off * v.lean * 0.5; }
      }
      // Asked for each tip, so that a fork can depend on where it is.
      const p = partOf(this.m, id)!, me = this.twig(id, tip, t), fork = isLive(p.v.fork) && p.v.fork.of === "it" ? this.num(p.v.fork, me, undefined, id) : v.fork,
        forks = this.throw(id) < fork, ways = forks ? [-0.5, 0.5] : [0];
      let grew = 0;
      for (const w of ways) {
        const to = h + w * v.angle * 2 * 0.5 + (this.throw(id) - 0.5) * 2 * v.bend, x = tip.x + v.reach * cos(rad(to)), y = tip.y + v.reach * sin(rad(to));
        s.work += list.length;
        if (v.room && list.some((k) => k !== tip && (k.x - x) ** 2 + (k.y - y) ** 2 < v.room * v.room)) continue;
        const k: Twig = { i: s.next++, x, y, from: tip.i, deep: tip.deep + 1, h: to, born: t, kept: tip.kept + Math.round((this.throw(id) - 0.5) * 2 * v.drift), tip: true };
        list.push(k);
        grew++;
        this.say(t, "grew", id, this.twig(id, k, t), me, undefined, deep);
        if (list.length >= Math.min(v.most, MOST.nodes)) break;
      }
      tip.tip = false;
      if (grew > 1) this.say(t, "forked", id, me, undefined, undefined, deep);
      if (!grew) this.say(t, "stuck", id, me, undefined, "room", deep);
    }
  }
  private prune(id: string, how: string, n: number, t: number, it?: It, deep = 0) {
    const s = this.s, list = s.plants[id];
    let from: Twig[] = [];
    if (how === "it") from = it?.part === id ? list.filter((k) => k.i === it.twig) : it ? nearest(list, it, 1.2) : [];
    else if (how === "near") from = it ? nearest(list, it, 1.2) : [];
    else if (how === "tips") from = list.filter((k) => k.tip).slice(0, n);
    else {
      // Whole limbs, and never the root.
      const limbs = list.filter((k) => k.deep === (how === "limb" ? 1 : 2));
      from = how === "newest" ? list.slice(1).slice(-n) : (limbs.length ? limbs : list.slice(1)).slice(0, n);
    }
    const gone = new Set(from.filter((k) => k.from !== -1).map((k) => k.i));
    if (!gone.size) return;
    const parents = new Set(list.filter((k) => gone.has(k.i)).map((k) => k.from));
    for (let more = true; more; ) { more = false; for (const k of list) if (!gone.has(k.i) && gone.has(k.from)) more = !!gone.add(k.i); }
    for (const k of list.filter((k) => gone.has(k.i)).slice(0, MOST.notes)) this.say(t, "gone", id, this.twig(id, k, t), undefined, undefined, deep);
    s.plants[id] = list.filter((k) => !gone.has(k.i));
    // Where it was cut it can grow again.
    for (const k of s.plants[id]) if (parents.has(k.i)) k.tip = true;
  }

  // --- what is heard ---------------------------------------------------------------------------------------------------
  private play(r: Rule, a: Action, t: number, it: It | undefined, other: It | undefined, of: string) {
    const o = outOf(this.m, a.to), s = this.s;
    if (!o || o.kind === "level") return;
    const v = s.v[o.id], ch = s.o[o.id], raw = this.num(a.pitch, it, other, r.id), force = clamp(this.num(a.force, it, other, r.id, 0.8)) * clamp(v.force);
    if (o.off || s.off[o.id]) return this.miss(t, r, `${o.name} is muted`, it);
    if (force < 0.005) return this.miss(t, r, "it was so soft that it is a rest", it);
    const q = inTime(t, ch.grid, v.swing), bar = Math.floor(q), long = clamp(a.long === undefined ? v.long : this.num(a.long, it, other, r.id, v.long), 1 / 128, 8);
    let list = this.notes.get(bar);
    if (!list) this.notes.set(bar, (list = []));
    if (list.length >= MOST.notes * 4) return this.trip(t, r.id, "More notes in a bar than can be played");
    const read: Record<string, number> = {};
    for (const [key, x] of [["pitch", a.pitch], ["force", a.force], ["long", a.long]] as const) if (isLive(x)) read[`${key}: ${x.read}`] = +this.reading(x.read === "chance" ? { ...x, read: "bar" } : x, it, other, r.id).toFixed(3);
    // What the output itself follows has a say as well.
    for (const [key, x] of [["pitch", o.kind === "notes" ? o.v.step : 0], ["force", o.v.force], ["long", a.long === undefined ? o.v.long : 0]] as const) if (isLive(x)) read[`${key}: ${x.read}`] ??= +this.reading(x, it, other, r.id).toFixed(3);
    for (const step of o.kind === "hits" ? [0] : a.chord?.length ? a.chord : [0]) {
      list.push({ id: this.ids++, r: t, q, out: o.id, ...(o.kind === "hits" ? {} : { pitch: this.pitched(o.id, raw + step + (v.step ?? 0)) }), force, long: a.until ? HELD : long, rule: r.id, it, other, read, of, ...(a.until ? { open: true, until: a.until } : {}) } as Note);
    }
  }
  /** A step as a MIDI number, in the scale the output has now. */
  pitched(id: string, step: number): number {
    const o = this.s.o[id], v = this.s.v[id], key = this.ways.key ?? { root: 2, scale: scales.minor }, root = o.root ? rootNames.indexOf(o.root) : key.root, base = 12 * (Math.round(v.octave) + 1) + root;
    if (o.scale === "free") return clamp(+(base + step).toFixed(3), 0, 127);
    const scale = scales[o.scale] ?? key.scale, d = Math.round(step), up = Math.floor(d / scale.length);
    return clamp(base + 12 * up + scale[d - up * scale.length], 0, 127);
  }
  private release(which: (n: Note) => boolean, t: number) {
    for (let bar = Math.floor(t); bar >= Math.floor(t) - HELD - 1; bar--) for (const n of this.notes.get(bar) ?? []) if (n.open && which(n)) ((n.long = Math.max(1 / 128, t - n.q)), (n.open = false), (n.closed = this.s.k));
  }
  /** What an output plays from one time to another: what begins there, and what still sounds. */
  ring(id: string, from: number, to: number): Note[] {
    const o = outOf(this.m, id);
    if (!o) return [];
    const found: Note[] = [];
    for (let bar = Math.max(Math.floor(this.start), Math.floor(from) - 8); bar < to; bar++) for (const n of this.notes.get(bar) ?? []) if (n.out === id && n.q < to) found.push(n);
    // The same tone twice at once is one, as loud as the louder. The softest go when there are too many.
    const heard = new Map<string, Note>();
    for (const n of found) { const key = n.q.toFixed(6) + "/" + (n.pitch ?? ""), old = heard.get(key); if (!old || old.force < n.force) heard.set(key, old ? { ...n, long: Math.max(n.long, old.long) } : n); }
    const times = new Map<string, Note[]>(), most = Math.max(1, Math.round(this.s.v[id]?.most ?? 6));
    for (const n of heard.values()) { const key = n.q.toFixed(6); times.set(key, [...(times.get(key) ?? []), n]); }
    const all = [...times.values()].flatMap((l) => (l.length > most ? [...l].sort((a, b) => b.force - a.force || a.id - b.id).slice(0, most) : l)).sort((a, b) => a.q - b.q || (a.pitch ?? 0) - (b.pitch ?? 0));
    if (o.o.over === "cut" || this.s.o[id]?.over === "cut") {
      const next = (q: number) => { for (let bar = Math.floor(q); bar <= Math.floor(q) + 1; bar++) { const l = (this.notes.get(bar) ?? []).filter((n) => n.out === id && n.q > q + 1e-6).map((n) => n.q); if (l.length) return Math.min(...l); } return Infinity; };
      return all.map((n) => ({ ...n, long: Math.max(1 / 128, Math.min(n.long, next(n.q) - n.q)) })).filter((n) => n.q + n.long > from);
    }
    return all.filter((n) => n.q + n.long > from);
  }
}
function along(path: number[], u: number): [number, number] {
  for (let q = 0; q < path.length; q += 6) if (u <= path[q + 5] || q + 6 >= path.length) { const w = clamp((u - path[q + 2]) / (path[q + 5] - path[q + 2] || 1)); return [path[q] + (path[q + 3] - path[q]) * w, path[q + 1] + (path[q + 4] - path[q + 1]) * w]; }
  return [0, 0];
}
function nearest(list: Twig[], it: { x: number; y: number }, within: number): Twig[] {
  let best: Twig | undefined, d = within * within;
  for (const k of list) { const q = (k.x - it.x) ** 2 + (k.y - it.y) ** 2; if (k.from !== -1 && q < d) ((best = k), (d = q)); }
  return best ? [best] : [];
}
