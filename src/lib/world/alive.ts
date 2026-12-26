// Things that live: threads of mycelium that grow towards what draws them, and
// cells that divide and melt together. Everything moves in the same short steps
// as the rest of the world, and the same seed grows the same way every time.
import { add, chances, cross, dot, long, mul, sub, unit, type Mat, type Vec } from "./maths";
import { pushAt, type Force, type Wave } from "./forces";
import { outside, type Wall } from "./walls";

export const MOST_PARTS = 2400,
  MOST_TIPS = 48,
  MOST_SPORES = 90,
  MOST_CELLS = 120;
/** A new branch or a new cell. Patch can play it. */
export type Birth = { at: Vec; index: number; force: number };
type Room = { forces: Force[]; waves: Wave[]; walls: Wall[]; ground: number };
type Joint = { at: Vec; way: Vec; r: number; born: number; /** How far out in the branches it is. */ level: number };
type Part = { a: Joint; b: Joint; /** What it grew from, and how much has grown from it. */ on?: Part; kids: number; /** When it began to draw back. */ dies: number };
type Tip = { from: Joint; on?: Part; at: Vec; way: Vec; bend: Vec; level: number; left: number; pace: number };
type Spore = { at: Vec; vel: Vec; age: number; life: number; r: number };
export type Growth = { next: () => number; clock: number; parts: Part[]; tips: Tip[]; spores: Spore[]; near: Map<number, number[]>; count: number; wait: number; births: Birth[] };
export type Habit = { speed: number; branch: number; wander: number; thick: number; rough: number; lives: number; stems: number; size: number; flat: number; aim?: Vec; want: number };

/** Somewhere on a ball, the same way every time. */
function anywhere(next: () => number): Vec {
  const y = next() * 2 - 1,
    a = next() * Math.PI * 2,
    r = Math.sqrt(1 - y * y);
  return [r * Math.cos(a), y, r * Math.sin(a)];
}
export const seedling = (seed: number): Growth => ({ next: chances(seed * 101 + 11), clock: 0, parts: [], tips: [], spores: [], near: new Map(), count: 0, wait: 0, births: [] });
const SEG = 0.055,
  CELL = 0.16;
const spot = (p: Vec, i = 0, j = 0, k = 0) => (Math.floor(p[0] / CELL) + i + 512) + (Math.floor(p[1] / CELL) + j + 512) * 1024 + (Math.floor(p[2] / CELL) + k + 512) * 1048576;
/** A new tip. Every one of them is a birth. */
function sprout(g: Growth, h: Habit, at: Vec, way: Vec, level: number, force: number, on?: Part) {
  if (g.tips.length >= MOST_TIPS) return;
  const joint: Joint = { at: [...at], way, r: on?.b.r ?? 1, born: g.clock, level };
  if (on) on.kids++;
  g.tips.push({ from: joint, on, at: [...at], way, bend: anywhere(g.next), level, left: h.size * (1.5 + g.next()) * 0.75 ** level, pace: 0.7 + 0.6 * g.next() });
  g.births.push({ at: [...at], index: g.count++, force });
}
/** Strike it, and a new branch leaves the part that is nearest to what it wants, or anywhere if it wants nothing. */
export function bud(g: Growth, h: Habit, m: Mat, force: number) {
  const mid: Vec = [m[12], m[13], m[14]];
  if (!g.parts.length) return sprout(g, h, mid, anywhere(g.next), 0, force);
  let best = g.parts[Math.floor(g.next() * g.parts.length)];
  if (h.aim)
    for (let i = 0; i < 24; i++) {
      const p = g.parts[Math.floor(g.next() * g.parts.length)];
      if (long(sub(p.b.at, h.aim)) < long(sub(best.b.at, h.aim))) best = p;
    }
  // A struck branch is always let in, however many there are.
  if (g.tips.length >= MOST_TIPS) quit(g, g.tips[0]);
  sprout(g, h, best.b.at, unit(add(best.b.way, mul(anywhere(g.next), 1.3))), 1, force, best);
}
/** A tip that has come to its end. */
function quit(g: Growth, t: Tip) {
  if (t.on) t.on.kids--;
  g.tips.splice(g.tips.indexOf(t), 1);
}
export function release(g: Growth, many: number, force: number, life: number) {
  for (let i = 0; i < many && g.parts.length; i++) {
    if (g.spores.length >= MOST_SPORES) g.spores.shift();
    const p = g.parts[Math.floor(g.next() * g.parts.length)].b;
    g.spores.push({ at: [...p.at], vel: mul(add(anywhere(g.next), [0, 0.5, 0]), force * (0.4 + 0.8 * g.next())), age: 0, life: life * (0.6 + 0.8 * g.next()), r: 0.7 + 0.9 * g.next() });
  }
}
function clear(p: Vec, r: number, room: Room, vel?: Vec) {
  const bump = (n: Vec, deep: number) => {
    for (let k = 0; k < 3; k++) p[k] += n[k] * deep;
    if (vel) {
      const into = Math.min(0, dot(vel, n));
      for (let k = 0; k < 3; k++) vel[k] -= n[k] * into;
    }
  };
  if (p[1] < room.ground + r) bump([0, 1, 0], room.ground + r - p[1]);
  for (const w of room.walls) {
    const { d, n } = outside(w, p);
    if (d < r) bump(n, r - d);
  }
}
export function grow(g: Growth, m: Mat, dt: number, h: Habit, room: Room) {
  g.clock += dt;
  const mid: Vec = [m[12], m[13], m[14]],
    { next } = g;
  if (!g.parts.length && !g.tips.length) for (let i = 0; i < h.stems; i++) sprout(g, h, mid, unit(add(anywhere(next), [0, -0.1, 0])), 0, 0.5);
  // It never quite stops. When the tips have come to an end, new ones leave from somewhere older.
  g.wait -= dt;
  if (g.tips.length < Math.max(1, h.stems / 2) && g.wait <= 0 && g.parts.length) {
    g.wait = 0.25 + next() * 0.6;
    const p = g.parts[Math.floor(next() * g.parts.length)];
    sprout(g, h, p.b.at, unit(add(mul(p.b.way, 0.6), anywhere(next))), 1, 0.35, p);
  }
  // When there is no more room the tips wait until something old has drawn back.
  for (const t of g.parts.length + MOST_TIPS > MOST_PARTS ? [] : [...g.tips]) {
    const steer: Vec = [0, 0, 0],
      lean = (v: Vec, k: number) => ((steer[0] += v[0] * k), (steer[1] += v[1] * k), (steer[2] += v[2] * k));
    // What pulls and blows on everything else bends the tips as well.
    const pulled = pushAt(room.forces, room.waves, t.at),
      f = long(pulled);
    if (f > 1e-3) lean(pulled, Math.min(1, 3 / f) * 0.8);
    let there = false;
    if (h.aim) {
      const to = sub(h.aim, t.at),
        far = long(to);
      there = far < 0.16;
      // From afar they all lean that way, and close by they grope for it.
      lean(unit(to), h.want * 3 * Math.min(1, far / 0.5));
    }
    t.bend = unit(add(t.bend, mul(anywhere(next), 0.2)));
    lean(t.bend, h.wander * 3);
    const away = sub(t.at, mid),
      far = long(away) / h.size;
    if (far > 0.85) lean(unit(away), -6 * (far - 0.85));
    if (h.flat) lean([0, away[1], 0], -h.flat * 9);
    // Threads keep out of each other's way, and give up where it is crowded.
    let crowd = 0;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++) {
          const c = g.near.get(spot(t.at, i, j, k));
          if (!c || !c[3]) continue;
          crowd += c[3];
          const d: Vec = [t.at[0] - c[0] / c[3], t.at[1] - c[1] / c[3], t.at[2] - c[2] / c[3]];
          if (dot(d, t.way) < 0.03) lean(unit(d), Math.min(1.5, c[3] * 0.25));
        }
    t.way = unit(add(t.way, mul(steer, dt * 1.6)));
    const step = h.speed * t.pace * dt * (h.aim ? 1 : 0.9);
    t.at = add(t.at, mul(t.way, step));
    clear(t.at, h.thick * 0.8, room);
    t.left -= step;
    const gone = sub(t.at, t.from.at);
    if (long(gone) >= SEG) {
      const to: Joint = { at: [...t.at], way: unit(gone), r: Math.max(0.45, Math.min(1.7, t.from.r + (next() - 0.5) * h.rough)), born: g.clock, level: t.from.level };
      const part: Part = { a: t.from, b: to, on: t.on, kids: 1, dies: 0 };
      g.parts.push(part);
      t.on = part;
      const key = spot(to.at),
        c = g.near.get(key) ?? [0, 0, 0, 0];
      for (let k = 0; k < 3; k++) c[k] += to.at[k];
      c[3]++;
      g.near.set(key, c);
      t.from = to;
      if (next() < h.branch * SEG * (t.level > 3 ? 0.3 : 1) && t.left > 0.2 && g.tips.length < MOST_TIPS) {
        const side = unit(cross(t.way, anywhere(next)));
        sprout(g, h, to.at, unit(add(t.way, mul(side, 0.5 + 0.7 * next()))), t.level + 1, 0.5 * 0.85 ** t.level, part);
      }
      if (t.left <= 0 || (there && next() < 0.25) || (crowd > 46 && next() < 0.3)) quit(g, t);
    }
  }
  // It draws back from its ends when it is old, so that what is left always hangs together.
  const full = (g.parts.length / MOST_PARTS - 0.85) / 0.15,
    limit = Math.min(h.lives || Infinity, full > 0 ? 8 * Math.max(0, 1 - full) : Infinity);
  let gone = false;
  for (const p of g.parts) {
    if (p.kids > 0 || g.clock - p.b.born < limit) continue;
    p.dies ||= g.clock;
    if (g.clock - p.dies < FADE) continue;
    gone = true;
    if (p.on) p.on.kids--;
    const key = spot(p.b.at),
      c = g.near.get(key);
    if (!c) continue;
    for (let k = 0; k < 3; k++) c[k] -= p.b.at[k];
    if (--c[3] <= 0) g.near.delete(key);
  }
  if (gone) g.parts = g.parts.filter((p) => !(p.dies && p.kids <= 0 && g.clock - p.dies >= FADE));
  for (const s of [...g.spores]) {
    s.age += dt;
    const a = pushAt(room.forces, room.waves, s.at),
      slow = Math.exp(-dt * 2.2);
    for (let k = 0; k < 3; k++) s.vel[k] = (s.vel[k] + (a[k] * 0.35 + (k === 1 ? -0.25 : 0)) * dt) * slow;
    s.at = add(s.at, mul(s.vel, dt));
    clear(s.at, 0.02, room, s.vel);
    if (s.age < s.life) continue;
    // Where it comes to rest something new begins.
    g.spores.splice(g.spores.indexOf(s), 1);
    if (long(sub(s.at, mid)) < h.size * 1.4 && next() < 0.5) sprout(g, h, s.at, anywhere(next), 2, 0.6);
  }
}
const FADE = 0.09;
/** Where it is right now, as pieces of pipe: both ends with their thickness, the way it runs at each, and how new it is. */
export function branches(g: Growth, h: Habit, out: Float32Array): number {
  let n = 0;
  // What is old grows thin before it goes.
  const thick = (j: Joint) => {
    const age = g.clock - j.born;
    return h.thick * j.r * 1.5 * 0.68 ** Math.min(5, j.level) * (0.3 + 0.7 * (1 - Math.exp(-age * 0.6))) * (h.lives ? 1 - 0.45 * Math.min(1, Math.max(0, age / h.lives - 0.8) * 2) : 1);
  };
  const put = (a: Vec, ra: number, b: Vec, rb: number, da: Vec, db: Vec, young: number) => {
    if ((n + 1) * 16 > out.length) return;
    out.set([...a, ra, ...b, rb, ...da, young, ...db, 0], n++ * 16);
  };
  for (const { a, b, dies } of g.parts) put(a.at, thick(a), b.at, dies ? thick(b) * 0.3 : thick(b), a.way, b.way, Math.exp((b.born - g.clock) * 1.4));
  for (const t of g.tips) put(t.from.at, thick(t.from), t.at, h.thick * 0.12, t.from.way, t.way, 1);
  return n;
}
export function sporesOf(g: Growth, h: Habit, out: Float32Array): number {
  g.spores.forEach((s, i) => {
    const r = Math.max(0.003, h.thick * 0.8 * s.r * Math.min(1, s.age * 6, (s.life - s.age) * 3));
    out.set([...s.at, r, ...add(s.at, [0, 1e-3, 0]), r, 0, 1, 0, 1, 0, 1, 0, 196], i * 16);
  });
  return g.spores.length;
}

// --- cells --------------------------------------------------------------------
type Cell = { at: Vec; vel: Vec; axis: Vec; r: number; /** 0 is one cell and 1 is two. */ split: number; /** Whether it is coming apart, going together or neither. */ way: 1 | 0 | -1; born: number; lit: number; hue: number; pace: number };
export type Cells = { next: () => number; clock: number; list: Cell[]; count: number; births: Birth[] };
export type Life = { most: number; size: number; speed: number; hold: number; stick: number; lives: number };
export const culture = (seed: number): Cells => ({ next: chances(seed * 57 + 5), clock: 0, list: [], count: 0, births: [] });
const HALF = 0.7937;
const cell = (c: Cells, at: Vec, r: number, hue: number): Cell => ({ at, vel: [0, 0, 0], axis: anywhere(c.next), r, split: 0, way: 0, born: c.clock, lit: 0, hue, pace: 0.6 + 0.8 * c.next() });
const apart = (l: Life) => l.size / Math.cbrt(l.most) * 1.05;
/** Strike it, and the largest one divides. When there is no more room two of them melt together instead. */
export function divide(c: Cells, l: Life, force: number) {
  const whole = c.list.filter((k) => !k.way).sort((a, b) => b.r - a.r)[0];
  if (c.list.length >= l.most || !whole) return void merge(c, force);
  begin(c, whole, force);
}
function begin(c: Cells, k: Cell, force: number) {
  k.way = 1;
  k.axis = anywhere(c.next);
  k.lit = Math.max(k.lit, force);
  c.births.push({ at: [...k.at], index: c.count++, force });
}
function merge(c: Cells, force: number) {
  let best: [Cell, Cell] | undefined,
    least = Infinity;
  const free = c.list.filter((k) => !k.way);
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++) {
      const d = long(sub(free[i].at, free[j].at)) - free[i].r - free[j].r + (free[i].r + free[j].r) * 0.6;
      if (d < least) (least = d), (best = [free[i], free[j]]);
    }
  if (!best) return;
  const [a, b] = best,
    r = Math.cbrt(a.r ** 3 + b.r ** 3),
    e = sub(b.at, a.at);
  Object.assign(a, { at: mul(add(a.at, b.at), 0.5), axis: unit(e), r, split: Math.min(1, long(e) / 2 / (r * 0.8)), way: -1, lit: Math.max(a.lit, force), hue: (a.hue + b.hue) / 2 });
  c.list.splice(c.list.indexOf(b), 1);
  c.births.push({ at: [...a.at], index: c.count++, force });
}
export function live(c: Cells, m: Mat, dt: number, l: Life, room: Room) {
  c.clock += dt;
  const mid: Vec = [m[12], m[13], m[14]],
    full = apart(l);
  if (!c.list.length) c.list.push(cell(c, [...mid], full, c.next()));
  for (const k of [...c.list]) {
    k.lit *= Math.exp(-dt * 2.4);
    if (k.way) {
      k.split = Math.max(0, Math.min(1, k.split + k.way * dt * (0.9 + l.speed)));
      if (k.way < 0 && !k.split) k.way = 0;
      if (k.way > 0 && k.split === 1) {
        // Two of them now, exactly where the halves were.
        const off = mul(k.axis, k.r * 0.8),
          other = cell(c, add(k.at, off), k.r * HALF, (k.hue + (c.next() - 0.5) * 0.35 + 1) % 1);
        other.vel = add(k.vel, mul(k.axis, 0.3));
        other.lit = k.lit;
        Object.assign(k, { at: sub(k.at, off), vel: sub(k.vel, mul(k.axis, 0.3)), r: k.r * HALF, split: 0, way: 0, born: c.clock });
        c.list.push(other);
      }
      continue;
    }
    const age = c.clock - k.born,
      old = l.lives && age > l.lives * (0.7 + 0.6 * k.pace) && c.list.length > 2;
    if (old) {
      k.r -= dt * full * 0.6;
      if (k.r < full * 0.1) c.list.splice(c.list.indexOf(k), 1);
      continue;
    }
    k.r += (full - k.r) * Math.min(1, dt * l.speed * k.pace * 0.9);
    if (l.speed && k.r > full * 0.94 && c.list.length < l.most && c.next() < dt * l.speed * 0.5) begin(c, k, 0.4);
  }
  const n = c.list.length,
    push = c.list.map((k) => {
      const a = pushAt(room.forces, room.waves, k.at);
      return [0, 1, 2].map((i) => a[i] * 0.5 + (mid[i] - k.at[i]) * l.hold * 9) as Vec;
    });
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = c.list[i],
        b = c.list[j],
        x = b.at[0] - a.at[0],
        y = b.at[1] - a.at[1],
        z = b.at[2] - a.at[2],
        near = a.r * (1 + a.split * 0.5) + b.r * (1 + b.split * 0.5),
        q = x * x + y * y + z * z;
      if (q > near * near * 1.7) continue;
      const d = Math.sqrt(q) || 1e-4,
        k = d < near * 0.94 ? (d - near * 0.94) * 70 : (d - near * 0.94) * l.stick * 16,
        f = k / d;
      push[i][0] += x * f, push[i][1] += y * f, push[i][2] += z * f;
      push[j][0] -= x * f, push[j][1] -= y * f, push[j][2] -= z * f;
    }
  const calm = Math.exp(-dt * 5);
  c.list.forEach((k, i) => {
    for (let a = 0; a < 3; a++) {
      k.vel[a] = Math.max(-12, Math.min(12, (k.vel[a] + push[i][a] * dt) * calm));
      k.at[a] += k.vel[a] * dt;
    }
    clear(k.at, k.r * 0.9, room, k.vel);
    if (!(long(k.at) < 60)) (k.at = [...mid]), (k.vel = [0, 0, 0]);
  });
}
export function bodiesOf(c: Cells, out: Float32Array): number {
  let n = 0;
  for (const k of c.list) {
    if ((n + 1) * 16 > out.length) break;
    // They are never quite round, and never quite still.
    const off = mul(k.axis, k.r * (0.05 + 0.03 * Math.sin(c.clock * 1.7 + k.hue * 20) + 0.8 * k.split * k.split * (3 - 2 * k.split))),
      r = k.r * (1 - (1 - HALF) * k.split);
    out.set([...sub(k.at, off), r, ...add(k.at, off), r, ...k.axis, Math.min(1, k.lit), ...k.axis, k.split ** 1.4 * 0.93 + 2 * Math.floor(k.hue * 99)], n++ * 16);
  }
  return n;
}
