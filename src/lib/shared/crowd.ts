// Everybody who plays a role right now, and what comes of it. Telephones, and the pretended
// ones on this screen, say what hands do. Here it becomes numbers that settle, and events that
// stand at a time nobody has heard yet, for the patch to read. Nothing in here is ever saved.
import { Fraction, Hap, Pattern, TimeSpan, signal } from "@strudel/web";
import { layerOf, lay, sounds, whenBegun } from "../motionlab/runtime";
import { part as newPart, type Machine, type Part } from "../motionlab/machine";
import { roomOf } from "../motionlab/eye";
import { bentBy, exitsIn, gathered, grids, inPlane, palette, type Exit, type Role, type Sense } from "./role";
import { measured, type Measured, type Point } from "./gathering";
import type { Values } from "../patch/graph";
import type { Conduct, Steer } from "./conduct";

/** Milliseconds without a word before somebody's finger is taken to be gone. */
export const SILENT = 2500;
/** How much may lie in one machine at once, and how much may happen in a bar for one role. */
export const ROOM = { pieces: 48, each: 24, perBar: 32, points: 40, bodies: 24 };
export type Move = { sense: string; x: number; y: number; held: boolean; force?: number; /** Two fingers: how far apart, and how far turned. */ wide?: number; turn?: number };
export const acts = ["down", "up", "shake", "draw", "plant", "launch", "push", "undo"] as const;
export type Act = { sense: string; do: (typeof acts)[number]; x?: number; y?: number; force?: number; points?: number[]; vx?: number; vy?: number; life?: number; kept?: number; /** Which of those that can be chosen. */ pick?: number };
type Hand = { x: number; y: number; wide: number; turn: number; held: boolean; force: number; at: number; speed: number; /** It has been touched at all. */ used: boolean; down: number; grown: number; piece?: string };
export type Player = { id: string; /** Who it is. Somebody who leads can have several roles at once, and is one person all the same. */ person: string; role: string; seat: number; name: string; colour: string; here: boolean; seen: number; paused: boolean; muted: boolean; pretend: boolean; hands: Map<string, Hand>; last: Map<string, number>; busy: number };
export type Happening = { /** It has sounded already, and the song leaves it alone. It is here for what is kept. */ early?: true; t: number; long?: number; step?: number; force: number; exit: string; by?: string };
/** What somebody did, in words. */
const did: Record<(typeof acts)[number], string> = { down: "touched", up: "let go", shake: "shook it", draw: "drew", plant: "planted", launch: "sent something off", push: "sent a wave", undo: "took back the last" };
/** One thing somebody did, all the way: when it came, when it is heard and what it became. */
export type Trace = { n: number; at: number; seat: number; role: string; by: string; what: string; where: [number, number]; value: string; stamp: number; to: string[]; refused?: string };
type Output = { raw: number; v: number; told: number };
type Live = { id: string; role: Role; title: string; machines: string[]; used?: string[]; outs: Map<string, Output>; list: Happening[]; heard: number; changed: number; many: number; muted: boolean; paused: boolean };
type Meeting = { id: string; values: Values; from: string[]; outs: Map<string, number>; list: Happening[]; heard: number; since: number; open: boolean; seen: Measured };
export type Piece = { id: string; machine: string; part: Part; by: string; role: string; sense: string; born: number; life: number; colour: string };
export type Cast = { roles: { id: string; title: string; role: Role; machines: string[]; /** The ways out that a cable leaves from. */ used?: string[] }[]; gatherings: { id: string; values: Values; from: string[] }[]; machines: { id: string; machine: Machine }[]; /** What the one who leads can move. */ conducts?: { id: string; conduct: Conduct; /** Those that lead somewhere. */ used: string[]; /** And which roles move the same. */ among?: Record<string, string[]> }[] };
/** One control of the one who leads, as it is right now. `to` is where the hand put it, and `v` is on its way there. */
export type Led = { node: string; steer: Steer; to: number; v: number; moved: boolean; used: boolean; among: string[] };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** The wall that the world is thrown on. */
export const WIDE = 16 / 9;
/** What is seen of a machine on the stage and on every map: all of it, and as wide as a screen. */
export function stageRoom(m: Machine): [number, number, number, number] {
  const walls = m.parts.filter((k) => k.kind === "path" && !k.off && k.points!.length > 6), all = m.parts.filter((k) => !k.off && k.kind !== "field");
  let [a, b, c, d] = roomOf(m, (walls.some((k) => k.o.gate !== "yes") ? walls : all).map((k) => k.id));
  const edge = 0.3;
  (a -= edge), (b -= edge), (c += edge), (d += edge);
  const w = c - a, h = d - b, mx = (a + c) / 2, my = (b + d) / 2;
  return w / h > WIDE ? [a, my - w / WIDE / 2, c, my + w / WIDE / 2] : [mx - (h * WIDE) / 2, b, mx + (h * WIDE) / 2, d];
}
export const worldAt = (room: [number, number, number, number], u: number, v: number): [number, number] => [room[0] + (room[2] - room[0]) * u, room[1] + (room[3] - room[1]) * v];
/** Fewer points for the same line. */
export function simpler(p: number[], most = ROOM.points): number[] {
  const line = (e: number) => {
    const keep = new Set([0, p.length / 2 - 1]), todo: [number, number][] = [[0, p.length / 2 - 1]];
    while (todo.length) {
      const [a, b] = todo.pop()!, ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, l = Math.hypot(dx, dy);
      let far = e, at = -1;
      for (let i = a + 1; i < b; i++) { const px = p[2 * i] - ax, py = p[2 * i + 1] - ay, d = l > 1e-9 ? Math.abs(px * dy - py * dx) / l : Math.hypot(px, py); if (d > far) (far = d), (at = i); }
      if (at > 0) keep.add(at), todo.push([a, at], [at, b]);
    }
    return [...keep].sort((a, b) => a - b).flatMap((i) => [p[2 * i], p[2 * i + 1]]);
  };
  let e = 0.08, out = line(e);
  while (out.length > most * 2) out = line((e *= 1.5));
  return out;
}

export function crowd(now: () => number = () => performance.now()) {
  const roles = new Map<string, Live>(), meetings = new Map<string, Meeting>(), machines = new Map<string, Machine>(), rooms = new Map<string, [number, number, number, number]>(), players = new Map<string, Player>();
  let asked = 0, waiting = false, timer: ReturnType<typeof setInterval> | undefined;
  let pieces: Piece[] = [], gone: Piece[][] = [], traces: Trace[] = [], n = 0, then = now(), version = 0;
  const told = new Set<() => void>(), stirring = new Set<() => void>(), lit = new Set<(player: string, what: { sense?: string; force: number; says: string }) => void>();
  /** The first moment in the song that nobody has heard, where nothing else knows. */
  let clock: { next: () => number; cps: () => number; on: () => boolean } = { next: () => 0, cps: () => 0.5, on: () => false };
  const caps = { density: 1, volume: 1 };
  const led = new Map<string, Led>();
  const ledKey = (node: string, id: string) => node + "." + id;
  /** How hard people are played: what is set for the room, and what the one who leads makes of it. */
  const strong = () => { let v = caps.volume; for (const l of led.values()) if (l.steer.reach === "strength") v *= l.v / Math.max(0.05, l.steer.home); return clamp(v, 0, 1.5); };
  /** How the values have moved lately, sixteen to the bar, for whoever wants to keep it. */
  const past = new Map<string, Map<number, number>>();
  let stepped = -1, busyAt = now();
  const tell = () => { version++; told.forEach((f) => f()); };
  const at = (r: { heard: number }) => { const next = clock.next(); return Math.abs(next - r.heard) < 1 ? Math.max(next, r.heard) : clock.on() ? next : Math.max(0, r.heard); };
  /** Somebody asks for these from the song itself, so until here it has been heard. */
  const hear = (r: { heard: number; list: Happening[] }, to: number) => { if (to < r.heard - 0.25) r.list = []; r.heard = to; };
  const put = (r: { list: Happening[] }, e: Happening) => void (r.list = [...r.list.slice(-95), e]);
  const fresh = (): Hand => ({ x: 0.5, y: 0.5, wide: 0.5, turn: 0.5, held: false, force: 0, at: 0, speed: 0, used: false, down: 0, grown: 0 });
  const hand = (p: Player, s: Sense) => { let h = p.hands.get(s.id); if (!h) p.hands.set(s.id, (h = { ...fresh(), x: s.mid[0], y: s.mid[1] })); return h; };
  const inRole = (id: string) => [...players.values()].filter((p) => p.role === id && p.here).sort((a, b) => a.seat - b.seat);
  const heights = (s: Sense, v: number) => Math.round(s.steps[0] + (s.steps[1] - s.steps[0]) * clamp(v));

  function cast(c: Cast) {
    for (const k of [...roles.keys()]) if (!c.roles.some((r) => r.id === k)) { for (const p of players.values()) if (p.role === k) leave(p.id, true); roles.delete(k); }
    for (const r of c.roles) {
      const old = roles.get(r.id);
      if (old) { const same = old.role === r.role; (old.role = r.role), (old.title = r.title), (old.machines = r.machines), (old.used = r.used); if (!same) for (const k of [...old.outs.keys()]) if (!exitsIn(r.role).some((e) => e.id === k)) old.outs.delete(k); }
      else roles.set(r.id, { ...r, outs: new Map(), list: [], heard: 0, changed: 0, many: 0, muted: false, paused: false });
      // Fewer seats than there are people: the last who came has to stand up.
      for (const p of inRole(r.id)) if (p.seat > r.role.seats) leave(p.id, true);
    }
    for (const k of [...meetings.keys()]) if (!c.gatherings.some((g) => g.id === k)) meetings.delete(k);
    for (const g of c.gatherings) { const old = meetings.get(g.id); if (old) (old.values = g.values), (old.from = g.from); else meetings.set(g.id, { ...g, outs: new Map(), list: [], heard: 0, since: 0, open: false, seen: { far: 0, agree: 0, area: 0, here: 0, fits: false } }); }
    const steers = new Set<string>();
    for (const c_ of c.conducts ?? []) for (const s of c_.conduct.steers) {
      const k = ledKey(c_.id, s.id), old = led.get(k), used = !!s.reach || c_.used.includes(s.id), among = c_.among?.[s.id] ?? [];
      steers.add(k);
      // A new range or a new home is felt at once, and a hand that has moved it keeps its place.
      if (old) { (old.steer = s), (old.used = used), (old.among = among), (old.to = old.moved ? clamp(old.to, s.low, s.high) : s.home); }
      else led.set(k, { node: c_.id, steer: s, to: s.home, v: s.home, moved: false, used, among });
    }
    for (const k of [...led.keys()]) if (!steers.has(k)) led.delete(k);
    machines.clear();
    for (const m of c.machines) machines.set(m.id, m.machine), rooms.set(m.id, stageRoom(m.machine));
    // What was made from something that is not there any more has nothing to look like.
    drop((k) => !machines.has(k.machine) || !machines.get(k.machine)!.parts.some((q) => q.id === k.part.like));
    // It costs nothing where nobody can play.
    if ((roles.size || led.size) && !timer && typeof window !== "undefined") timer = setInterval(tick, 16);
    else if (!roles.size && !led.size && timer) timer = void clearInterval(timer) as undefined;
    tell();
  }

  // --- who is here ------------------------------------------------------------------------
  function join(id: string, role: string, name = "", pretend = false, person = id): Player | undefined {
    const r = roles.get(role), old = players.get(id);
    if (!r) return;
    if (old?.role === role && old.here) return (old.seen = now()), old;
    const taken = new Set(inRole(role).map((p) => p.seat));
    // Whoever comes back gets the seat they had.
    let seat = old && old.role === role && !taken.has(old.seat) ? old.seat : 1;
    while (taken.has(seat)) seat++;
    if (seat > r.role.seats) return;
    // From one role to another in one step, so that nobody is told that they have none.
    if (old && old.role !== role) leave(id, true, true);
    const used = new Set([...players.values()].filter((p) => p.here).map((p) => p.colour)),
      colour = old?.colour && !used.has(old.colour) ? old.colour : !used.has(r.role.colour) ? r.role.colour : (palette.find((c) => !used.has(c)) ?? palette[(seat + 2) % palette.length]),
      // Going out and coming in again is no way round what the host said.
      same = old?.role === role,
      p: Player = { id, person, role, seat, name, colour, here: true, seen: now(), paused: !!same && old!.paused, muted: !!same && old!.muted, pretend, hands: new Map(), last: new Map(), busy: 0 };
    players.set(id, p);
    r.changed = now();
    tell();
    return p;
  }
  function letGo(p: Player) { for (const [k, h] of p.hands) if (h.held) { h.held = false; h.speed = 0; h.piece = undefined; const s = roles.get(p.role)?.role.senses.find((q) => q.id === k); if (s) happens(p, s, "up", 0); } }
  function leave(id: string, forget = false, quiet = false) {
    const p = players.get(id), r = p && roles.get(p.role);
    if (!p) return;
    if (p.here) {
      letGo(p);
      p.here = false;
      if (r) { r.changed = now(); if (r.role.leaves === "go") clear(id); }
    }
    if (forget) players.delete(id);
    if (!quiet) tell();
  }

  // --- what hands do ------------------------------------------------------------------------
  function trace(p: Player, r: Live, s: Sense | undefined, what: string, where: [number, number], value: string, stamp: number, to: string[], refused?: string) {
    traces = [...traces.slice(-39), { n: ++n, at: now(), seat: p.seat, role: r.title, by: p.id, what: (s ? s.name + ": " : "") + what, where, value, stamp, to, ...(refused ? { refused } : {}) }];
  }
  const names = (r: Live, s: Sense, key: string, seat: number) => exitsIn(r.role).filter((e) => e.sense === s.id && e.key === key && (!e.seat || e.seat === seat)).map((e) => e.id);
  function stamp(r: Live, s: Sense) { const t = at(r) + 1e-4, g = +grids_(s.grid); return g ? Math.ceil(t * g - 1e-6) / g : Math.ceil(t * 7680) / 7680; }
  const grids_ = (g: keyof typeof grids) => g || 0;
  let sooner: ((role: string, e: Happening) => boolean) | undefined;
  function happens(p: Player, s: Sense, key: string, force: number, step?: number): number | undefined {
    const r = roles.get(p.role)!;
    if (p.muted || r.muted) return;
    const t = stamp(r, s), ids = names(r, s, key, p.seat);
    if (r.list.filter((e) => e.t > t - 1 && e.by === p.id).length >= ROOM.perBar * caps.density) return;
    for (const exit of ids) {
      const e: Happening = { t, exit, force: clamp(force * strong()), by: p.id, ...(step === undefined ? {} : { step, long: 0.125 }) };
      // Straight into an instrument, and in no grid: then nobody waits for the song to come and fetch it.
      if (!s.grid && clock.on() && sooner?.(r.id, e)) e.early = true;
      put(r, e);
    }
    return t;
  }
  function move(id: string, m: Move) {
    const p = players.get(id), r = p && roles.get(p.role), s = r?.role.senses.find((k) => k.id === m.sense);
    if (!p || !r || !s || !p.here || p.paused || r.paused) return;
    const h = hand(p, s), t = now(), dt = Math.max(0.008, (t - h.at) / 1000), x = clamp(m.x), y = clamp(m.y);
    p.seen = t;
    if (Math.hypot(x - h.x, y - h.y) > 0.02) busyAt = t;
    if (h.used && h.held && m.held) { const fast = Math.hypot(x - h.x, y - h.y) / dt; h.speed += (clamp(fast / 3) - h.speed) * Math.min(1, dt * 12); } else h.speed = 0;
    const was = heights(s, s.kind === "slider" ? h.x : h.y), is = heights(s, s.kind === "slider" ? x : y);
    if (!h.used) r.changed = t;
    Object.assign(h, { x, y, at: t, used: true, ...(m.wide === undefined ? {} : { wide: clamp(m.wide) }), ...(m.turn === undefined ? {} : { turn: clamp(m.turn) }), ...(m.force === undefined ? {} : { force: clamp(m.force) }) });
    // A finger that slides over notes plays them on the way.
    if ((s.kind === "pad" || s.kind === "slider") && m.held && (!h.held || was !== is)) happens(p, s, "note", 0.45 + 0.5 * (s.kind === "pad" ? Math.max(x, h.speed) : 0.6), is);
    // Two events may have gone missing on the way. What is held says so itself.
    if (m.held !== h.held && s.kind !== "tilt") { h.held = m.held; if (m.held) h.down = t; else h.piece = undefined; happens(p, s, m.held ? "down" : "up", h.force || 0.7); }
    if (s.kind === "tilt") h.held = true;
  }
  /** Something that happens once. The answer is what became of it, for the telephone. */
  function act(id: string, a: Act): { ok: boolean; says: string } {
    const p = players.get(id), r = p && roles.get(p.role), s = r?.role.senses.find((k) => k.id === a.sense), no = (says: string) => { if (p && r) trace(p, r, s, a.do, [a.x ?? 0.5, a.y ?? 0.5], "", at(r), [], says); return { ok: false, says }; };
    if (!p || !r || (!s && a.do !== "undo")) return { ok: false, says: "Nobody is listening" };
    p.seen = busyAt = now();
    if (!p.here) return no("You are not in this role any more");
    if (p.paused || r.paused) return no("Paused by the host");
    if (a.do === "undo") { const last = pieces.findLast((k) => k.by === id); if (!last) return no("Nothing of yours is left"); remove((k) => k === last); trace(p, r, undefined, "undo", [0.5, 0.5], "", at(r), [last.machine]); return { ok: true, says: "Taken away" }; }
    const h = hand(p, s!), t = now(), x = clamp(a.x ?? h.x), y = clamp(a.y ?? h.y), force = clamp(a.force ?? 0.8), last = p.last.get(s!.id + a.do) ?? -1e9;
    if (a.do !== "up" && s!.rest && t - last < s!.rest * 1000) return no(`Wait ${((s!.rest * 1000 - (t - last)) / 1000).toFixed(1)} s`);
    if (a.do !== "up") p.last.set(s!.id + a.do, t);
    p.busy++;
    if (a.do === "down" || a.do === "up") { (h.held = a.do === "down"), (h.used = true), (h.at = t); if (a.do === "down") (h.x = x), (h.y = y), (h.down = t), (h.force = force); else h.speed = 0, (h.piece = undefined); }
    if (["down", "up", "shake"].includes(a.do)) { const q = happens(p, s!, a.do, force); if (a.do === "down" && (s!.kind === "pad" || s!.kind === "slider")) happens(p, s!, "note", 0.5 + 0.5 * force, heights(s!, s!.kind === "slider" ? x : y)); trace(p, r, s, { down: "touched", up: "let go", shake: "shaken" }[a.do as "down"], [x, y], a.do === "up" ? "" : Math.round(force * 100) + " %", q ?? at(r), [], q === undefined ? "Muted, or too much in this bar" : undefined); return { ok: q !== undefined || a.do === "up", says: q === undefined ? "Not heard now" : "" }; }
    if (s!.kind !== "map" || s!.does !== a.do) return no("This role does not do that");
    if (p.muted || r.muted) return no("Muted by the host");
    return makes(p, r, s!, a, x, y, force, no);
  }
  const pick = (m: Machine, s: Sense, i = 0) => { const list = (s.into ?? []).flatMap((id) => m.parts.find((k) => k.id === id) ?? []); return list[i] ?? list[0]; };
  function makes(p: Player, r: Live, s: Sense, a: Act, x: number, y: number, force: number, no: (why: string) => { ok: boolean; says: string }) {
    let done = 0, says = "";
    const to: string[] = [];
    let when = at(r);
    for (const id of r.machines) {
      const m = machines.get(id), room = rooms.get(id);
      if (!m || !room) continue;
      const place = (u: number, v: number) => worldAt(room, ...inPlane(s.plane, clamp(u), clamp(v))), [wx, wy] = place(x, y), from = pick(m, s, a.pick), playing = sounds(id);
      if (a.do === "push") {
        if (!playing) { says = "Nothing plays yet"; continue; }
        when = playing.touch({ do: "push", of: "", x: wx, y: wy, value: (s.force ?? 14) * (0.25 + 0.75 * force), reach: (0.35 + 0.65 * force) * (room[2] - room[0]) * 0.5, by: p.id }, clock.next()).at;
        says = "Wave sent";
      } else if (a.do === "launch") {
        if (from?.kind !== "emitter") { says = "There is nothing to launch"; continue; }
        if (!playing) { says = "Nothing plays yet"; continue; }
        const mine = playing.run(Math.max(0, playing.heard)).s.bodies.filter((b) => b.by === p.id).length;
        if (mine >= Math.min(s.most ?? 6, ROOM.bodies)) { says = `You have ${mine} out there already`; continue; }
        const fast = (room[3] - room[1]) * 1.2;
        when = playing.touch({ do: "launch", of: from.id, x: wx, y: wy, vx: clamp(a.vx ?? 0, -3, 3) * fast, vy: clamp(a.vy ?? 0, -3, 3) * fast, life: clamp(a.life ?? 1) * 7 + 1, kept: Math.round(clamp(a.kept ?? 0, -24, 24)), by: p.id }, clock.next()).at;
        says = `${from.name ?? "It"} is on its way`;
      } else {
        const kind = a.do === "draw" ? "path" : "plant";
        if (from?.kind !== kind) { says = a.do === "draw" ? "There is nothing to draw with" : "There is nothing to plant"; continue; }
        if (pieces.length >= Math.round(ROOM.pieces * caps.density)) { says = "The stage is full"; continue; }
        let made: Part;
        if (a.do === "draw") {
          const raw = (a.points ?? []).slice(0, 400), world: number[] = [];
          for (let i = 0; i + 1 < raw.length; i += 2) world.push(...place(raw[i], raw[i + 1]));
          const points = world.length >= 4 ? simpler(world) : world, long = points.reduce((l, _, i) => (i >= 2 && i % 2 === 0 ? l + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]) : l), 0);
          if (points.length < 4 || long < 0.3) { says = "A little longer"; continue; }
          made = newPart("path", { ...from.v, x: 0, y: 0 }, { ...from.o }, { points: points.map((v) => Math.round(v * 1000) / 1000) });
        } else made = newPart("plant", { ...from.v, x: wx, y: wy }, { ...from.o });
        made = { ...made, id: "x" + made.id.replace(/\W/g, "").slice(0, 10) + (++n).toString(36), like: from.id, ...(from.name ? { name: from.name } : {}) };
        const own = pieces.filter((k) => k.by === p.id && k.sense === s.id && k.machine === id);
        if (own.length >= (s.most ?? 6)) remove((k) => k === own[0], false);
        pieces = [...pieces, { id: made.id, machine: id, part: made, by: p.id, role: r.id, sense: s.id, born: clock.next(), life: s.life ?? 0, colour: p.colour }];
        laid(id);
        const h = hand(p, s);
        if (a.do === "plant") (h.piece = made.id), (h.grown = 0), (h.down = now());
        says = a.do === "draw" ? "Drawn" : "Planted. Hold to let it grow";
      }
      done++, to.push(id);
    }
    if (!done) return no(says || "This leads nowhere yet");
    trace(p, r, s, did[a.do], [x, y], a.do === "draw" ? `${(a.points?.length ?? 0) / 2} points` : a.do === "launch" ? `speed ${Math.hypot(a.vx ?? 0, a.vy ?? 0).toFixed(2)}` : Math.round(force * 100) + " %", when, to);
    tell();
    return { ok: true, says };
  }

  // --- what lies on the stage ------------------------------------------------------------------
  const laid = (id: string) => lay(id, pieces.filter((k) => k.machine === id).map((k) => k.part));
  function drop(which: (k: Piece) => boolean) { const out = pieces.filter(which); if (!out.length) return out; pieces = pieces.filter((k) => !out.includes(k)); for (const id of new Set(out.map((k) => k.machine))) laid(id); return out; }
  function remove(which: (k: Piece) => boolean, back = true) { const out = drop(which); if (out.length) { if (back) gone = [...gone.slice(-19), out]; tell(); } return out; }
  /** Everything of one player, or of everybody. */
  function clear(by?: string) {
    remove((k) => !by || k.by === by);
    for (const id of machines.keys()) sounds(id)?.touch({ do: "clear", of: "", ...(by ? { by } : {}) }, clock.next());
  }
  /** The last thing that was made, or the last that was taken away. */
  function undo() { const last = pieces.at(-1); return last ? remove((k) => k === last, false)[0] : undefined; }
  function bring() { const last = gone.pop(); if (!last) return; pieces = [...pieces, ...last.filter((k) => machines.has(k.machine))].slice(-ROOM.pieces); for (const id of new Set(last.map((k) => k.machine))) laid(id); tell(); }
  /** What people made, as parts of the machine: nothing of it says who it was. */
  const kept = (id: string): Part[] => pieces.filter((k) => k.machine === id).map(({ part }) => structuredClone(part));
  const revert = () => { clear(); gone = []; tell(); };

  // --- as time goes -------------------------------------------------------------------------------
  function towards(r: Live | Meeting, id: string, goal: number, tau: number, dt: number) {
    const outs = r.outs as Map<string, any>, old = outs.get(id), o: Output = typeof old === "object" ? old : { raw: goal, v: goal, told: NaN };
    o.raw = goal;
    o.v = tau < 0.005 || Math.abs(goal - o.v) < 1e-4 ? goal : o.v + (goal - o.v) * (1 - Math.exp(-dt / tau));
    outs.set(id, o);
    return o;
  }
  function tick() {
    const t = now(), dt = Math.min(0.25, Math.max(0, (t - then) / 1000)), stirred = new Set<string>();
    then = t;
    for (const p of players.values()) {
      if (!p.here) continue;
      // Nothing has been heard of them, so nothing of theirs is held. A hand that is still says so itself.
      if (t - p.seen > SILENT && !p.pretend) { letGo(p); for (const h of p.hands.values()) if (h.used) { h.used = false; const r = roles.get(p.role); if (r) r.changed = t; } }
      for (const [k, h] of p.hands) if (h.held && t - h.at > 90) { h.speed *= Math.exp(-dt * 10); const r = roles.get(p.role), s = r?.role.senses.find((q) => q.id === k); if (r && s && h.piece) grows(p, r, s, h, t); }
    }
    for (const r of roles.values()) {
      const all = inRole(r.id).filter((p) => !p.paused && !p.muted), many = all.length;
      if (many !== r.many) (r.many = many), (r.changed = t);
      const quiet = r.paused || r.muted, settling = t - r.changed < r.role.settle * 3000;
      for (const s of r.role.senses) for (const seat of r.role.apart ? [...new Set(exitsIn(r.role).flatMap((e) => (e.seat ? [e.seat] : [])))] : [0]) {
        const on = quiet ? [] : all.filter((p) => !seat || p.seat === seat).flatMap((p) => { const h = p.hands.get(s.id); return h?.used && (h.held || !s.home) ? [h] : []; }),
          ids = (key: string) => `${s.id}_${key}${seat ? "-" + seat : ""}`,
          value = (key: "x" | "y" | "wide" | "turn" | "force" | "speed", rest: number) => {
            const id = ids(key), old = r.outs.get(id), nobody = !on.length && r.role.empty === "stay" && old;
            const goal = nobody ? old.raw : on.length ? gathered(r.role.gather, on.map((h) => ({ v: h[key], at: h.at })), rest, rest) : rest;
            const o = towards(r, id, goal, settling ? Math.max(s.smooth, r.role.settle / 2) : s.smooth, dt);
            if (Math.abs(o.v - o.told) > 0.004 || Number.isNaN(o.told)) (o.told = o.v), stirred.add(r.id);
          };
        if (s.kind !== "button") value("x", s.mid[0]);
        if (s.kind !== "button" && s.kind !== "slider") value("y", s.mid[1]);
        if (s.kind === "duo") value("wide", 0.5), value("turn", 0.5);
        if (s.kind === "button") value("force", 0);
        if (s.kind === "pad") value("speed", 0);
        const down = +on.some((h) => h.held), o = r.outs.get(ids("held"));
        if (!o || o.v !== down) r.outs.set(ids("held"), { raw: down, v: down, told: down }), stirred.add(r.id);
      }
    }
    for (const g of meetings.values()) {
      const hands = new Map<string, Point & { at: number }>(), there = new Set<string>();
      for (const id of g.from) { const r = roles.get(id); if (r && !r.paused) for (const p of inRole(id)) { there.add(p.person); if (p.paused || p.muted) continue; const s = r.role.senses.find((k) => k.kind !== "button"), h = s && p.hands.get(s.id); if (h?.used && (s!.kind !== "map" || h.held)) { const [x, y] = s!.kind === "map" ? inPlane(s!.plane, h.x, h.y) : [h.x, h.y]; const had = hands.get(p.person);
        // Two hands of one person are still one person: the one that touches, or the one that moved last.
        if (!had || +h.held > +had.held || (h.held === had.held && h.at > had.at)) hands.set(p.person, { x, y, held: h.held, speed: h.speed, at: h.at }); } } }
      const m = (g.seen = measured(g.values, [...hands.values()], there.size));
      if (!m.fits) g.since = t;
      const open = m.fits && t - g.since >= g.values.long * 1000;
      if (open !== g.open) { g.open = open; put(g, { t: Math.ceil(at(g) * 7680 + 0.5) / 7680, exit: open ? "go" : "end", force: clamp(0.9 * strong()) }); }
      for (const [k, goal] of [["far", m.far], ["agree", m.agree], ["area", m.area], ["here", m.here], ["open", +open]] as [string, number][]) { const o = towards(g, k, goal, k === "open" ? 0 : g.values.calm, dt); if (Math.abs(o.v - o.told) > 0.004 || Number.isNaN(o.told)) (o.told = o.v), stirred.add(g.id); }
    }
    for (const l of led.values()) if (l.v !== l.to) { l.v = l.steer.smooth < 0.005 || Math.abs(l.to - l.v) < 5e-4 ? l.to : l.v + (l.to - l.v) * (1 - Math.exp(-dt / l.steer.smooth)); stirred.add(l.node); }
    remember();
    if (clock.on()) { const c = clock.next(), old = pieces.filter((k) => k.life && (c > k.born + k.life || c < k.born - 1)); if (old.length) remove((k) => old.includes(k), false); }
    // Ten times a second is as often as anything that is only looked at has to be asked again.
    if (t - asked > 90 && (stirred.size || waiting || (clock.on() && players.size))) (asked = t), (waiting = false), stirring.forEach((f) => f());
    else if (stirred.size) waiting = true;
  }
  /** A seed that is held grows by a branch at each half beat. */
  function grows(p: Player, r: Live, s: Sense, h: Hand, t: number) {
    const piece = pieces.find((k) => k.id === h.piece), beats = ((t - h.down) / 1000) * clock.cps() * 8;
    if (!piece || h.grown >= 14 || beats < h.grown + 1) return;
    h.grown++;
    sounds(piece.machine)?.touch({ do: "grow", of: piece.id, value: 1, by: p.id }, clock.next());
  }
  function remember() {
    if (!clock.on()) return;
    const k = Math.floor(clock.next() * 16);
    if (k === stepped) return;
    if (k < stepped) past.clear();
    stepped = k;
    for (const r of roles.values()) for (const e of exitsIn(r.role)) if (e.kind === "mod" && e.id !== "all") {
      const key = r.id + "." + e.id, list = past.get(key) ?? past.set(key, new Map()).get(key)!;
      list.set(k, valueOf(r.id, e.id));
      if (list.size > 320) list.delete(list.keys().next().value!);
    }
  }
  const valueOf = (id: string, exit: string): number => {
    const l = led.get(ledKey(id, exit));
    if (l) return l.v;
    const g = meetings.get(id);
    if (g) return clamp((g.outs.get(exit) as any)?.v ?? 0);
    const r = roles.get(id), e = r && exitsIn(r.role).find((k) => k.id === exit), s = e && r.role.senses.find((k) => k.id === e.sense);
    if (!r || !e || !s) return 0.5;
    const o = r.outs.get(exit)?.v;
    return ["x", "y", "wide", "turn"].includes(e.key) ? bentBy(s, o ?? (e.key === "x" ? s.mid[0] : e.key === "y" ? s.mid[1] : 0.5)) : clamp(o ?? 0);
  };
  const listOf = (id: string): (Live | Meeting) | undefined => roles.get(id) ?? meetings.get(id);
  return {
    cast, join, leave, move, act, tick, clear, undo, bring, kept, revert, value: valueOf,
    /** Something in the song answers somebody, or everybody in a role. */
    light: (player: string, what: { sense?: string; force: number; says: string }) => lit.forEach((f) => f(player, what)),
    whenLit: (f: (player: string, what: { sense?: string; force: number; says: string }) => void) => (lit.add(f), () => void lit.delete(f)),
    whenTold: (f: () => void) => (told.add(f), () => void told.delete(f)),
    whenStirred: (f: () => void) => (stirring.add(f), () => void stirring.delete(f)),
    time: (c: typeof clock) => void (clock = c),
    /** Who can sound a note at once. It answers whether it did. */
    quick: (f: typeof sooner) => void (sooner = f),
    get version() { return version; }, get traces() { return traces; }, get pieces() { return pieces; }, get roles() { return roles; }, get meetings() { return meetings; }, get players() { return players; }, get machines() { return machines; }, get rooms() { return rooms; }, caps,
    /** A value in these bars, sixteen to each, or nothing if it stood still. */
    moved(id: string, exit: string, from: number, bars: number): number[] | undefined {
      const list = past.get(id + "." + exit), out: number[] = [];
      if (!list) return;
      for (let k = from * 16; k < (from + bars) * 16; k++) out.push(list.get(k) ?? out.at(-1) ?? list.values().next().value ?? 0);
      return Math.max(...out) - Math.min(...out) > 0.03 ? out : undefined;
    },
    get led() { return led; },
    /** The one who leads moves a control. It never leaves the range that it was given. */
    lead(node: string, id: string, v: number) { const l = led.get(ledKey(node, id)); if (!l || !Number.isFinite(v)) return; (l.to = clamp(v, l.steer.low, l.steer.high)), (l.moved = Math.abs(l.to - l.steer.home) > 1e-4), (busyAt = now()); },
    /** Back to where it began, as softly as it follows a hand. What people have made stays. */
    homeward(node?: string, id?: string) { for (const l of led.values()) if ((!node || l.node === node) && (!id || l.steer.id === id)) (l.to = l.steer.home), (l.moved = false); },
    /** Seconds since anybody did anything. */
    idle: () => (now() - busyAt) / 1000,
    inRole, room: (id: string) => rooms.get(id),
    say: (id: string, what: { paused?: boolean; muted?: boolean }) => { const p = players.get(id) ?? roles.get(id); if (p) { if (what.paused && "hands" in p) letGo(p as Player); Object.assign(p, what); tell(); } },
    change: (c: Partial<typeof caps>) => { Object.assign(caps, c); if (pieces.length > ROOM.pieces * caps.density) remove((k) => pieces.indexOf(k) < pieces.length - Math.round(ROOM.pieces * caps.density)); tell(); },
    events(id: string, exits: string[], a: number, b: number, live: boolean): Happening[] { const r = listOf(id); if (!r) return []; if (live) hear(r, b); return r.list.filter((e) => !(live && e.early) && exits.includes(e.exit) && e.t >= a - 1e-9 && e.t < b - 1e-9); },
    /** The music stands still, or has jumped. Nothing that was on its way is left. */
    still() { for (const r of [...roles.values(), ...meetings.values()]) (r.list = []), (r.heard = 0); past.clear(); for (const k of pieces) k.born = 0; },
  };
}
export type Crowd = ReturnType<typeof crowd>;
/** There is one stage, whoever looks at it. */
export const people = crowd();
whenBegun(people.still);

/** A role in Strudel code. It needs Phase, and somebody with a telephone. */
export function phaseWho(id: string) {
  const haps = (exits: string[], value: (e: Happening) => unknown) => new Pattern((q: any) => {
    const a = +q.span.begin, b = +q.span.end, live = q.controls?._cps !== undefined && q.controls?.cyclist !== undefined;
    return people.events(id, exits, a, Math.max(b, a + 1e-9), live).map((e) => {
      const begin = Fraction(Math.round(e.t * 7680)).div(7680).max(q.span.begin), whole = new TimeSpan(begin, begin.add(Fraction(Math.round((e.long ?? 1 / 16) * 7680)).div(7680)));
      return new Hap(whole, whole.intersection(q.span) ?? whole, value(e), { locations: [] });
    });
  });
  return {
    value: (exit: string) => signal(() => people.value(id, exit)),
    hits: (...exits: string[]) => haps(exits, () => 1),
    force: (...exits: string[]) => haps(exits, (e) => +e.force.toFixed(3)),
    notes: (...exits: string[]) => haps(exits, (e) => ({ n: e.step ?? 0, velocity: +e.force.toFixed(3) })),
  };
}
(globalThis as any).phaseWho = phaseWho;
export type { Exit };
export { layerOf };
