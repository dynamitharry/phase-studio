// What grows when it hears a note. Everything here is worked out from the
// notes that have been played, so the same song always grows the same thing.
import { after, around, chance, clamp, ease, mix, spring, spun, towards, unit, type Form, type Vec } from "./body";

export type Note = {
  /** When it was played, in seconds. */
  at: number;
  /** From low to high, 0 to 1. Less than nothing when it has no pitch. */
  pitch: number;
  force: number;
};
export type Ink = (t: number) => Vec;
export type Values = Record<string, number>;
/** How many notes a form can hold. After that the ones it has light up again. */
export const FULL = 360;
const TAU = Math.PI * 2,
  GOLDEN = 2.399963;

export class Growth {
  notes: Note[] = [];
  /** Notes played after it was full, which only give light. */
  echo: (Note & { to: number })[] = [];
  heard = 0;
  twigs: Twig[] = [];
  children: number[][] = [];
  tall = 0;
  constructor(public seed: number, public rolling: boolean, public form: number) {}
  hear(n: Note) {
    const i = this.heard++,
      note = { ...n, pitch: n.pitch < 0 ? (i * 0.618034 + 0.2) % 1 : clamp(n.pitch), force: clamp(n.force, 0.15, 1) };
    if (this.notes.length < FULL) this.notes.push(note);
    else if (this.rolling) (this.notes.shift(), this.notes.push(note));
    else {
      this.echo.push({ ...note, to: Math.floor(chance(this.seed, i, 9) * FULL) });
      if (this.echo.length > 24) this.echo.shift();
    }
  }
  /** Which number in the whole song the first note it still has is. */
  get first() {
    return this.rolling ? this.heard - this.notes.length : 0;
  }
  /** The light each note still gives. */
  glow(now: number) {
    const out = new Float32Array(this.notes.length);
    this.notes.forEach((n, i) => (out[i] = n.force * Math.exp(-Math.max(0, now - n.at) * 2.6)));
    for (const e of this.echo) if (e.to < out.length) out[e.to] += e.force * Math.exp(-Math.max(0, now - e.at) * 2.6);
    return out;
  }
}
/** What is shown before anything has been played: as if a little tune had been. */
export function sketch(g: Growth, many = 64) {
  for (let i = 0; i < many; i++) g.hear({ at: -1e3 + i * 0.1, pitch: 0.5 + 0.34 * Math.sin(i * 0.71) + 0.16 * Math.sin(i * 1.93), force: 0.55 + 0.45 * chance(3, i) });
}
/** `drift` among the values is a clock that only goes while there is music. */
type Grower = (g: Growth, v: Values, now: number, ink: Ink, out: Form) => void;

// --- a plant --------------------------------------------------------------------
type Twig = { on: number; joint: number; depth: number; turn: number; a: number; b: number; c: number; /** About where it begins, ends and points, for choosing where the next one goes. */ rest: Vec; tip: Vec; way: Vec; lead: boolean };
const JOINTS = 4;
/** How each kind grows: how far it reaches for the light, how wide it leans, how thick it gets and how much shorter each branch is. */
const habits = [
  { up: 0.1, lean: 1.05, thick: 1.15, less: 0.86, trunk: 3, long: 0.44, wood: 0.37, crown: 0.62 },
  { up: 0.07, lean: 1.1, thick: 0.9, less: 0.9, trunk: 1, long: 0.36, wood: 0.33, crown: 0.1 },
  { up: 0.06, lean: 0.8, thick: 2.5, less: 0.88, trunk: 1, long: 0.3, wood: 0.25, crown: 0.25 },
  { up: 0.02, lean: 0.9, thick: 0.75, less: 0.97, trunk: 3, long: 0.46, wood: 0.2, crown: 0.05 },
];
/** Chooses where a new branch goes: where there is room and light, and a high note high up. */
function sprout(g: Growth) {
  const h = habits[g.form] ?? habits[0];
  while (g.twigs.length < g.notes.length) {
    const i = g.twigs.length,
      n = g.notes[i],
      r = (k: number) => chance(g.seed, i, k);
    let on = -1,
      joint = JOINTS - 1,
      lead = false,
      way: Vec = [0, 1, 0],
      turn = i * GOLDEN + r(1);
    const aim = (up: Vec, turn: number): Vec => {
      const d = spun(towards(up), [Math.sin(h.lean * 0.85) * Math.cos(turn), Math.cos(h.lean * 0.85), Math.sin(h.lean * 0.85) * Math.sin(turn)]);
      return unit([d[0], d[1] + h.up * 2, d[2]]);
    };
    if (i && i < h.trunk) (on = i - 1), (lead = true);
    else if (i && !(g.form === 1 && i < 6)) {
      let best = Infinity;
      // A few places are tried, and the one that is furthest from everything else is taken.
      for (let k = 0; k < 26; k++) {
        const t = Math.floor(chance(g.seed + i * 7, k, 1) * i),
          j = 1 + Math.floor(chance(g.seed + i * 7, k, 2) * (JOINTS - 1)),
          p = g.twigs[t],
          round = chance(g.seed + i * 7, k, 3) * TAU,
          d = aim(p.way, round),
          long = h.long * h.less ** (p.depth + 1),
          from = (j + 1) / JOINTS,
          tip: Vec = [p.rest[0] + (p.tip[0] - p.rest[0]) * from + d[0] * long, p.rest[1] + (p.tip[1] - p.rest[1]) * from + d[1] * long, p.rest[2] + (p.tip[2] - p.rest[2]) * from + d[2] * long];
        let room = 1;
        for (let o = 0; o < i; o++) {
          const q = g.twigs[o].tip;
          room = Math.min(room, Math.hypot(q[0] - tip[0], q[1] - tip[1], q[2] - tip[2]));
        }
        const score = -room * 1.7 + Math.abs(tip[1] - n.pitch * g.tall) * 0.35 + Math.max(0, h.crown - tip[1]) * 2.2 + g.children[t][j] * 0.12 + p.depth * 0.03;
        if (score < best) (best = score), (on = t), (joint = j), (way = d), (turn = round);
      }
    }
    const up = g.twigs[on],
      depth = up ? up.depth + (lead ? 0 : 1) : 0,
      from = (joint + 1) / JOINTS,
      rest: Vec = up ? [mix(up.rest[0], up.tip[0], from), mix(up.rest[1], up.tip[1], from), mix(up.rest[2], up.tip[2], from)] : [0, 0, 0],
      long = h.long * h.less ** depth;
    if (!up && i) way = aim([0, 1, 0], turn);
    const tip: Vec = [rest[0] + way[0] * long, rest[1] + way[1] * long, rest[2] + way[2] * long];
    g.twigs.push({ on, joint, depth, turn, a: r(2), b: r(3), c: r(4), rest, tip, way, lead });
    g.children.push([0, 0, 0, 0]);
    if (up) g.children[on][joint]++;
    g.tall = Math.max(g.tall, tip[1]);
  }
}
const plant: Grower = (g, v, now, ink, out) => {
  sprout(g);
  const h = habits[g.form] ?? habits[0],
    many = g.twigs.length,
    glow = g.glow(now),
    grown = (i: number, j: number) => ease((now - g.notes[i].at) * 2.6 - j * 0.45),
    mass = new Float32Array(many * JOINTS),
    light = new Float32Array(many * JOINTS),
    at: Vec[] = new Array(many * JOINTS),
    ways: Vec[] = new Array(many * JOINTS);
  // Everything that a branch carries makes it thicker, from the tips and down.
  for (let i = many - 1; i >= 0; i--) {
    for (let j = JOINTS - 1; j >= 0; j--) mass[i * JOINTS + j] += grown(i, j) * 0.3 + (j < JOINTS - 1 ? mass[i * JOINTS + j + 1] : 0);
    const t = g.twigs[i];
    if (t.on >= 0) mass[t.on * JOINTS + t.joint] += mass[i * JOINTS];
  }
  // A note runs as light from the root and out to the branch it became.
  const runs = [...g.notes.slice(-10).map((n, k) => ({ n, i: Math.max(0, many - 10) + k })), ...g.echo.slice(-10).map((n) => ({ n, i: n.to }))];
  for (const { n, i } of runs) {
    const age = now - n.at;
    if (age > 1.6 || i >= many) continue;
    const way: number[] = [];
    for (let t = i, j = JOINTS - 1; t >= 0; ) {
      for (; j >= 0; j--) way.push(t * JOINTS + j);
      j = g.twigs[t].joint;
      t = g.twigs[t].on;
    }
    way.reverse();
    const front = age * 34;
    way.forEach((k, d) => (light[k] += n.force * 1.1 * Math.exp(-(((d - front) / 3.2) ** 2)) * Math.exp(-age)));
  }
  const thin = 0.0105 * h.thick * v.thick,
    wood = ink(v.tone),
    fresh = ink(v.tone + 0.17);
  for (let i = 0; i < many; i++) {
    const t = g.twigs[i],
      n = g.notes[i],
      root: Vec = t.on < 0 ? (i ? [Math.cos(t.turn) * 0.06, 0, Math.sin(t.turn) * 0.06] : [0, 0, 0]) : at[t.on * JOINTS + t.joint],
      before: Vec = t.on < 0 ? [0, 1, 0] : ways[t.on * JOINTS + t.joint],
      lean = t.lead ? 0.12 * (t.a - 0.5) : t.on < 0 ? (i ? 0.75 * v.spread : 0.05) : h.lean * v.spread * (0.65 + 0.6 * t.a);
    // Away from the branch it sits on, to whichever side is its own.
    const q = towards(before);
    let way = spun(q, [Math.sin(lean) * Math.cos(t.turn), Math.cos(lean), Math.sin(lean) * Math.sin(t.turn)]),
      from = root;
    const long = (h.long * h.less ** t.depth * (0.7 + 0.5 * n.force)) / JOINTS,
      side = spun(q, [Math.cos(t.turn + 1.6), 0, Math.sin(t.turn + 1.6)]);
    for (let j = 0; j < JOINTS; j++) {
      const k = i * JOINTS + j,
        big = grown(i, j),
        wave = v.sway * 0.05 * Math.sin((v.drift ?? 0) * 1.1 + from[0] * 1.7 + from[1] * 1.2 + t.c * 2) * Math.min(1.5, from[1] + 0.2),
        curl = v.curl * (g.form === 3 ? 0.75 : 0.5),
        twist = t.turn + (k + 1) * (g.form === 3 ? 1.25 : 0.5);
      way = unit([
        way[0] + side[0] * curl * (t.b - 0.2) + (g.form === 3 ? Math.cos(twist) * v.curl * 0.55 : (chance(g.seed, k, 5) - 0.5) * 0.22) + wave,
        way[1] + h.up * (1 - v.curl * 0.5) + side[1] * curl * (t.b - 0.2),
        way[2] + side[2] * curl * (t.b - 0.2) + (g.form === 3 ? Math.sin(twist) * v.curl * 0.55 : (chance(g.seed, k, 6) - 0.5) * 0.22) + wave * 0.6,
      ]);
      const to: Vec = [from[0] + way[0] * long * big, from[1] + way[1] * long * big, from[2] + way[2] * long * big];
      at[k] = to;
      ways[k] = way;
      if (big > 0.001) {
        const thickness = (m: number) => thin * Math.max(0.35, m) ** h.wood * Math.min(1, big * 2),
          next = j < JOINTS - 1 ? mass[k + 1] : 0.15,
          young = clamp(1 - mass[k] * 0.18),
          c: Vec = [mix(wood[0], fresh[0], young), mix(wood[1], fresh[1], young), mix(wood[2], fresh[2], young)],
          end = j === JOINTS - 1 && !g.children[i][j];
        out.limb(from, to, thickness(mass[k]), thickness(next), c, { light: light[k] + glow[i] * 0.5, own: t.c, tip: end });
        if (g.form === 2 && end) out.put("ball", to, [0, 0, 0, 1], [thin * 1.5 * big, thin * 1.5 * big, thin * 1.5 * big], fresh, { light: glow[i] * 1.5, own: t.c, tip: true });
      }
      from = to;
    }
    if (v.bloom > 0.01) dressed(out, g, i, v, now, ink, at, ways, glow[i]);
  }
};
/** Flowers at the ends, and leaves along the way. */
function dressed(out: Form, g: Growth, i: number, v: Values, now: number, ink: Ink, at: Vec[], ways: Vec[], glow: number) {
  const t = g.twigs[i],
    n = g.notes[i],
    last = i * JOINTS + JOINTS - 1,
    open = ease((now - n.at) * 1.5 - 1.1),
    size = ((0.05 + 0.045 * n.force) * (0.5 + v.bloom) * v.size) / (1 + g.twigs.length / 500);
  if (open <= 0) return;
  if (!g.children[i][JOINTS - 1] && t.b < 0.25 + v.bloom * 0.75) {
    const q = towards(ways[last]),
      colour = ink(v.tone + 0.25 + 0.3 * n.pitch),
      petals = g.form === 2 ? 0 : 5;
    for (let k = 0; k < petals; k++) {
      // It opens when it is new, and a little more each time it is heard.
      const turned = after(q, after(around([0, 1, 0], (k / petals) * TAU + t.c * 6), around([1, 0, 0], mix(0.15, 1.02, open) + glow * 0.3))),
        out_ = spun(turned, [0, size * open * 0.92, 0]);
      out.put("petal", [at[last][0] + out_[0], at[last][1] + out_[1], at[last][2] + out_[2]], turned, [size * 0.56 * open, size * open, size * open], colour, { light: glow * 1.1, own: t.a });
    }
    out.put("ball", [at[last][0] + ways[last][0] * size * 0.2, at[last][1] + ways[last][1] * size * 0.2, at[last][2] + ways[last][2] * size * 0.2], q, [size * 0.24 * open, size * 0.2 * open, size * 0.24 * open], ink(v.tone + 0.62), { light: 0.15 + glow * 2, own: t.b });
  }
  if (g.form !== 2 && t.depth > 0)
    for (let j = 1; j < JOINTS; j++) {
      if (chance(g.seed, last + j, 7) > v.bloom * 0.8) continue;
      const k = i * JOINTS + j,
        turned = after(towards(ways[k]), after(around([0, 1, 0], j * GOLDEN + t.turn), around([1, 0, 0], 0.95))),
        s = size * 0.62 * open,
        o = spun(turned, [0, s, 0]);
      out.put("petal", [at[k][0] + o[0], at[k][1] + o[1], at[k][2] + o[2]], turned, [s * 0.42, s, s], ink(v.tone + 0.13 + 0.07 * t.a), { light: glow * 0.5, own: t.c });
    }
}

// --- a crystal --------------------------------------------------------------------
const crystal: Grower = (g, v, now, ink, out) => {
  const glow = g.glow(now),
    s = v.size;
  if (g.form === 2) return snow(g, v, now, ink, out, glow);
  g.notes.forEach((n, i) => {
    const r = (k: number) => chance(g.seed, i, k),
      big = spring((now - n.at) * 2.2);
    // Every new one points where there is most room.
    const y = g.form === 1 ? 1 - ((i * 0.754878 + 0.05) % 1) * 0.92 : 1 - 2 * ((i * 0.754878 + 0.31) % 1),
      a = i * 0.569841 * TAU + r(2) * 0.4,
      w = Math.sqrt(Math.max(0, 1 - y * y)),
      d: Vec = [Math.cos(a) * w, y, Math.sin(a) * w],
      later = 1 + Math.min(1.1, i / 130),
      long = (0.22 + 0.5 * n.pitch + 0.24 * n.force) * later * (g.form === 1 ? 0.55 + 0.65 * y : 0.85) * s,
      thick = (0.035 + 0.055 * n.force * (0.5 + r(3))) * v.thick * later ** 0.5,
      q = after(towards(d), around([0, 1, 0], r(4) * TAU)),
      c = ink(v.tone + n.pitch * v.reach);
    out.put("shard", [d[0] * long * big, d[1] * long * big, d[2] * long * big], q, [thick * Math.min(1, big), long * big, thick * Math.min(1, big)], c, { light: glow[i] * 1.4, own: r(5), tip: true });
    for (let k = 0; k < Math.round(v.small * 3); k++) {
      const lean = after(towards(d), after(around([0, 1, 0], k * 2.1 + r(6) * 6), around([1, 0, 0], 0.4 + 0.3 * r(7 + k)))),
        l = long * (0.3 + 0.3 * r(10 + k)),
        b = spring((now - n.at) * 2 - 0.25 - k * 0.12),
        o = spun(lean, [0, l * b, 0]);
      out.put("shard", o, lean, [thick * 0.6 * Math.min(1, b), l * b, thick * 0.6 * Math.min(1, b)], c, { light: glow[i] * 0.7, own: r(13 + k) });
    }
  });
};
/** Six arms that are always alike, as in a flake of snow. */
function snow(g: Growth, v: Values, now: number, ink: Ink, out: Form, glow: Float32Array) {
  const s = v.size * 0.95,
    BONES = 26,
    thin = 0.011 * v.thick * s,
    step = (b: number) => 0.09 + b * 0.037,
    // Long in the middle of each arm and short at its ends, which makes it round.
    shape = (b: number) => 0.3 + 0.7 * Math.sin(Math.PI * ((b + 1.5) / (BONES + 2)) ** 0.8);
  if (!g.notes.length) return;
  let arm = 0.05;
  g.notes.forEach((n, i) => (arm = Math.max(arm, (step(Math.min(i, BONES)) + 0.03) * ease((now - n.at) * 2.5))));
  const side: number[] = [];
  g.notes.forEach((n, i) => {
    const b = i % BONES;
    side[b] = Math.max(side[b] ?? 0, (0.07 + 0.34 * n.pitch) * (0.65 + 0.35 * n.force) * shape(b) * Math.min(1, spring((now - n.at) * 2.4)));
  });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU,
      to = (u: number, w: number, z: number): Vec => [(Math.cos(a) * u - Math.sin(a) * w) * s, (Math.sin(a) * u + Math.cos(a) * w) * s, z * s],
      flat = (d: Vec) => after(towards(unit(d)), around([0, 1, 0], 0.5));
    out.limb([0, 0, 0], to(arm, 0, 0), thin * 1.6, thin * 0.8, ink(v.tone), { light: 0.05 });
    g.notes.forEach((n, i) => {
      const b = i % BONES,
        layer = Math.floor(i / BONES),
        big = spring((now - n.at) * 2.4),
        u = step(b),
        c = ink(v.tone + n.pitch * v.reach),
        more = { light: glow[i], own: chance(g.seed, i, 2) };
      for (const w of [-1, 1]) {
        if (!layer) {
          const l = side[b],
            end = to(u + l * 0.5, w * l * 0.866, 0);
          out.limb(to(u, 0, 0), end, thin, thin * 0.55, c, { ...more, tip: v.small < 0.05 });
          if (v.small > 0.05) {
            const r = 0.03 * v.small * (0.5 + n.force) * Math.min(1, big) * s;
            out.put("shard", end, flat([end[0] - to(u, 0, 0)[0], end[1] - to(u, 0, 0)[1], 1e-4]), [r * 0.55, r * 1.7, r * 0.55], c, { ...more, light: glow[i] * 1.5, tip: true });
          }
          continue;
        }
        // Once every bone is there, the next notes make the branches finer, and the flake thicker.
        const f = ((layer * 0.381966 + 0.2) % 0.8) + 0.12,
          l = side[b] * f,
          at = to(u + l * 0.5, w * l * 0.866, 0),
          m = (0.03 + 0.06 * n.pitch) * (1 - f * 0.5) * big,
          z = (layer % 2 ? 1 : -1) * 0.02 * v.thick * Math.ceil(layer / 2);
        out.limb(at, to(u + l * 0.5 + m, w * l * 0.866, z), thin * 0.75, thin * 0.35, c, more);
        out.limb(at, to(u + l * 0.5 - m * 0.5, w * (l * 0.866 + m * 0.866), z), thin * 0.75, thin * 0.35, c, more);
      }
    });
  }
}

// --- a city --------------------------------------------------------------------
const towers: Grower = (g, v, now, ink, out) => {
  const glow = g.glow(now),
    places = Math.round(v.count),
    side = Math.max(3, Math.round(Math.sqrt(places))),
    had = new Map<number, { high: number; glow: number; note: Note; big: number; i: number; size: number }>(),
    gap = 0.19 * (0.5 + v.gap);
  g.notes.forEach((n, i) => {
    const no = i + g.first,
      cell = g.form === 1 ? (Math.floor(no / side) % side) * side + Math.min(side - 1, Math.floor(n.pitch * side)) : g.form === 2 ? Math.min(places - 1, Math.floor(((Math.floor(no / 16) % Math.max(1, Math.round(places / 24))) + n.pitch * 0.999) * 24)) : no % places,
      big = spring((now - n.at) * 2),
      more = (0.12 + 0.85 * n.pitch ** 1.3 + 0.2 * n.force) * big,
      old = had.get(cell);
    // Where there is a tower already, it becomes taller.
    if (old) (old.high += more * 0.42), (old.glow = Math.max(old.glow, glow[i])), (old.note = n);
    else had.set(cell, { high: more, glow: glow[i], note: n, big: Math.min(1, big), i, size: 0.75 + 0.5 * chance(g.seed, cell, 1) });
  });
  for (const [cell, t] of had) {
    let x: number, z: number, turn = 0;
    if (g.form === 1) (x = ((cell % side) - (side - 1) / 2) * gap), (z = -(Math.floor(cell / side) - (side - 1) / 2) * gap);
    else if (g.form === 2) {
      const ring = Math.floor(cell / 24),
        a = ((cell % 24) / 24) * TAU,
        r = gap * (4.4 + ring * 1.15);
      (x = Math.cos(a) * r), (z = Math.sin(a) * r), (turn = -a);
    } else {
      const r = gap * 0.62 * Math.sqrt(cell + 0.35),
        a = cell * GOLDEN;
      (x = Math.cos(a) * r), (z = Math.sin(a) * r), (turn = -a);
      t.high *= 1.25 - 0.75 * Math.sqrt(cell / places);
    }
    const high = t.high * v.height,
      w = 0.072 * v.width * t.size * t.big,
      q = around([0, 1, 0], turn),
      c = ink(v.tone + t.note.pitch * v.reach),
      steps = high < 0.25 ? 1 : high < 0.6 ? 2 : 3,
      own = chance(g.seed, cell, 2);
    if (v.piece === 2) {
      const n = Math.max(1, Math.min(14, Math.round(high / (w * 1.9))));
      for (let k = 0; k < n; k++) {
        const r = w * (1 - 0.35 * (k / n));
        out.put("ball", [x, w + k * w * 1.72, z], q, [r, r, r], k === n - 1 ? ink(v.tone + t.note.pitch * v.reach + 0.3) : c, { light: t.glow * (k === n - 1 ? 2 : 0.6), own, tip: k === n - 1 });
      }
      continue;
    }
    let y = 0;
    for (let k = 0; k < steps; k++) {
      const part = (high * [1, 0.62, 0.5][steps - 1] * [1, 0.62, 0.38][k]) / 2,
        r = w * (1 - k * 0.24);
      out.put(v.piece === 1 ? "pipe" : "box", [x, y + part, z], q, [r, part, r], c, { light: t.glow * (0.4 + 0.5 * k), own, taper: v.piece === 1 ? 0.92 : 1, tip: k === steps - 1 });
      y += part * 2;
    }
    // A lamp on the roof, which burns while the note is new.
    out.put(v.piece === 1 ? "ball" : "box", [x, y + w * 0.16, z], q, [w * 0.34, w * 0.16, w * 0.34], ink(v.tone + t.note.pitch * v.reach + 0.34), { light: 0.25 + t.glow * 3, own });
  }
};

// --- a ribbon --------------------------------------------------------------------
const ribbon: Grower = (g, v, now, ink, out) => {
  const keep = Math.round(v.count),
    notes = g.notes.slice(-keep - 2),
    first = g.heard - notes.length,
    glow = g.glow(now).slice(-notes.length);
  if (!notes.length) return;
  // The newest end glides on, and does not jump.
  let head = first - 1;
  for (const n of notes) head += ease((now - n.at) * 4);
  const place = (i: number, pitch: number): { at: Vec; r: number } => {
    const back = i - head,
      a = i * v.turn * 0.9;
    if (g.form === 1) {
      const u = i * v.turn * 0.24,
        k = 0.36 * (0.78 + 0.5 * pitch) * v.size;
      return { at: [(Math.sin(u) + 2 * Math.sin(2 * u)) * k, (Math.cos(u) - 2 * Math.cos(2 * u)) * k, -Math.sin(3 * u) * k * 1.3], r: 1 };
    }
    if (g.form === 2) {
      const k = Math.exp(back * 0.035) * v.size;
      return { at: [Math.cos(a) * k, Math.sin(a) * k, (pitch - 0.5) * 0.25 * k], r: k * 4.2 };
    }
    if (g.form === 3) {
      const r = (0.45 + 0.6 * pitch) * v.size;
      return { at: [Math.cos(a) * r, Math.sin(a) * r, back * 0.045], r: 1 };
    }
    return { at: [Math.cos(a) * 0.85 * v.size, pitch * 0.8 * v.size + back * 0.02 * v.size, Math.sin(a) * 0.85 * v.size], r: 1 };
  };
  const STEPS = 6,
    last = notes.length - 1,
    pitchAt = (i: number) => notes[clamp(i, 0, last)].pitch,
    fade = (i: number) => clamp((i + first - (head - keep)) / 8) * clamp(head - (i + first) + 1);
  let from: ReturnType<typeof place> | undefined;
  for (let i = 0; i <= last; i++) {
    const n = notes[i],
      c = ink(v.tone + n.pitch * v.reach),
      f = fade(i),
      r = 0.022 * v.thick;
    if (i < last)
      for (let k = from ? 1 : 0; k <= STEPS; k++) {
        const u = k / STEPS,
          [p0, p1, p2, p3] = [pitchAt(i - 1), pitchAt(i), pitchAt(i + 1), pitchAt(i + 2)],
          pitch = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3),
          here = Math.min(i + first + u, head),
          to = place(here, pitch);
        if (from && here > i + first) {
          const c2 = ink(v.tone + mix(p1, p2, u) * v.reach),
            w = r * mix(f, fade(i + 1), u);
          out.limb(from.at, to.at, w * from.r, w * to.r, c2, { light: mix(glow[i], glow[i + 1], u) * 0.8, own: u });
        }
        from = to;
      }
    if (v.beads > 0.01) {
      const p = place(Math.min(i + first, head), n.pitch),
        b = (0.03 + 0.055 * n.force) * v.beads * spring((now - n.at) * 3) * clamp(f) * (1 + glow[i] * 0.6) * (g.form === 2 ? p.r * 0.8 : 1);
      out.put("ball", p.at, [0, 0, 0, 1], [b, b, b], ink(v.tone + n.pitch * v.reach + 0.3), { light: 0.1 + glow[i] * 2, own: chance(g.seed, i + first), tip: true });
    }
  }
};

// --- a field --------------------------------------------------------------------
/** It is all there from the beginning. Every note goes through it as a wave. */
const field: Grower = (g, v, now, ink, out) => {
  const side = Math.round(v.count),
    waves = g.notes.slice(-12).filter((n) => now - n.at < 3.5),
    spots: { at: Vec; up: Vec }[] = [];
  if (g.form === 1) {
    const n = side * side;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        w = Math.sqrt(1 - y * y),
        d: Vec = [Math.cos(i * GOLDEN) * w, y, Math.sin(i * GOLDEN) * w];
      spots.push({ at: d, up: d });
    }
  } else if (g.form === 2) {
    const n = Math.max(2, Math.round(side ** (2 / 3) * 1.15));
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
      const at = [x, y, z].map((k) => (k / (n - 1)) * 1.5 - 0.75) as Vec;
      spots.push({ at, up: unit([at[0], at[1] + 1e-3, at[2]]) });
    }
  } else if (g.form === 3) {
    const round = side * 2,
      tube = Math.max(4, Math.round(side / 2));
    for (let i = 0; i < round; i++) for (let j = 0; j < tube; j++) {
      const a = (i / round) * TAU,
        b = ((j + (i % 2) / 2) / tube) * TAU,
        up: Vec = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      spots.push({ at: [Math.cos(a) * 0.8 + up[0] * 0.32, up[1] * 0.32, Math.sin(a) * 0.8 + up[2] * 0.32], up });
    }
  } else for (let x = 0; x < side; x++) for (let z = 0; z < side; z++) spots.push({ at: [(x / (side - 1)) * 2.4 - 1.2, 0, (z / (side - 1)) * 2.4 - 1.2], up: [0, 1, 0] });
  const from = waves.map((n) => {
      const k = Math.floor(chance(g.seed, Math.round(n.pitch * 97), 3) * spots.length);
      return g.form === 0 ? ([n.pitch * 2 - 1, 0, chance(g.seed, Math.round(n.pitch * 97), 4) * 1.6 - 0.8] as Vec) : spots[k].at;
    }),
    size = (1.15 / side) * v.size * (g.form === 1 ? 0.95 : g.form === 2 ? 1.3 : 1);
  spots.forEach((s, i) => {
    let up = 0;
    waves.forEach((n, k) => {
      const age = now - n.at,
        d = Math.hypot(s.at[0] - from[k][0], s.at[1] - from[k][1], s.at[2] - from[k][2]);
      up += n.force * Math.exp(-(((d - age * 1.5) / (0.16 + age * 0.1)) ** 2)) * Math.exp(-age * 1.1);
    });
    const still = 0.5 + 0.5 * Math.sin(s.at[0] * 2.3 + s.at[2] * 1.7 + s.at[1] * 2 + (v.drift ?? 0) * 0.35),
      lift = (up * 0.55 + still * 0.05) * v.lift,
      r = size * (0.45 + 0.1 * still + Math.min(0.7, up) * 0.6),
      q = towards(s.up),
      c = ink(v.tone + (ease(up * 0.9) * 0.85 + still * 0.15) * v.reach);
    const tall = v.piece === 2 ? r * 0.22 + lift * 0.5 : r,
      wide = v.piece === 2 ? r * 0.5 : r * (v.piece === 1 ? 0.8 : 1),
      by = v.piece === 2 ? tall : lift;
    out.put(v.piece === 0 ? "ball" : v.piece === 1 ? "box" : "pipe", [s.at[0] + s.up[0] * by, s.at[1] + s.up[1] * by, s.at[2] + s.up[2] * by], q, [wide, v.piece === 2 ? tall : wide, wide], c, { light: Math.min(0.9, up * 0.7), own: chance(g.seed, i), tip: true });
  });
};

export const growers: Record<string, { grow: Grower; /** Lets go of the oldest when it is full. */ rolling?: boolean }> = {
  gPlant: { grow: plant },
  gCrystal: { grow: crystal },
  gTowers: { grow: towers, rolling: true },
  gRibbon: { grow: ribbon, rolling: true },
  gField: { grow: field, rolling: true },
};
