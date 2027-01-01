// What is done to a form once it has grown: many of it, bent, set on top of
// another, or on its way to becoming another.
import { after, around, clamp, Form, KINDS, mix, spun, STRIDE, TIP, towards, unit, type Kind, type Quat, type Vec } from "./body";
import type { Values } from "./grow";

const TAU = Math.PI * 2;
type Move = { at: Vec; q: Quat; k: number; /** How far round its colours are turned. */ hue?: number; light?: number };
/** Turns a colour round the grey line, which keeps about how light it is. */
function turned(c: Vec, a: number): Vec {
  const t = a * TAU,
    co = Math.cos(t),
    s = Math.sin(t) * 0.57735,
    m = ((c[0] + c[1] + c[2]) / 3) * (1 - co);
  return [Math.max(0, c[0] * co + (c[2] - c[1]) * s + m), Math.max(0, c[1] * co + (c[0] - c[2]) * s + m), Math.max(0, c[2] * co + (c[1] - c[0]) * s + m)];
}
/** One more of a form, somewhere else. */
function copied(out: Form, from: Form, m: Move) {
  for (const kind of KINDS) {
    const a = from.parts[kind],
      b = out.parts[kind],
      many = Math.min(a.n, out.most - out.n);
    if (many <= 0) continue;
    b.room(many);
    const s = a.data,
      d = b.data;
    for (let i = 0, o = b.n * STRIDE; i < many * STRIDE; i += STRIDE, o += STRIDE) {
      const p = spun(m.q, [s[i] * m.k, s[i + 1] * m.k, s[i + 2] * m.k]),
        q = after(m.q, [s[i + 4], s[i + 5], s[i + 6], s[i + 7]]);
      d[o] = p[0] + m.at[0]; d[o + 1] = p[1] + m.at[1]; d[o + 2] = p[2] + m.at[2]; d[o + 3] = s[i + 3];
      d[o + 4] = q[0]; d[o + 5] = q[1]; d[o + 6] = q[2]; d[o + 7] = q[3];
      d[o + 8] = s[i + 8] * m.k; d[o + 9] = s[i + 9] * m.k; d[o + 10] = s[i + 10] * m.k; d[o + 11] = s[i + 11] + (m.light ?? 0);
      const c: Vec = m.hue ? turned([s[i + 12], s[i + 13], s[i + 14]], m.hue) : [s[i + 12], s[i + 13], s[i + 14]];
      d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = s[i + 15];
      d[o + TIP] = s[i + TIP];
    }
    b.n += many;
    out.n += many;
  }
}
const STILL: Quat = [0, 0, 0, 1];
export const whole = (out: Form, from: Form) => copied(out, from, { at: [0, 0, 0], q: STILL, k: 1 });

// --- many of it -----------------------------------------------------------------
export function copies(out: Form, from: Form, v: Values, push: number) {
  if (!from.n) return;
  // As many as there is room for, and each of them whole.
  const many = Math.max(1, Math.min(Math.round(v.count), Math.floor(out.most / from.n))),
    far = v.apart * (1 + push * 0.35),
    turn = v.turn * TAU;
  if (v.way === 1) {
    // Each one stands on the one before, a little turned and a little smaller.
    let at: Vec = [0, 0, 0],
      q: Quat = STILL,
      k = 1;
    for (let i = 0; i < many; i++) {
      copied(out, from, { at, q, k, hue: v.hue * i });
      const o = spun(q, [0, far * 0.9 * k, 0]);
      at = [at[0] + o[0], at[1] + o[1], at[2] + o[2]];
      q = after(q, after(around([0, 1, 0], turn), around([0, 0, 1], turn * 0.35)));
      k *= v.less;
    }
    return;
  }
  for (let i = 0; i < many; i++) {
    const k = v.less ** i;
    if (v.way === 2) {
      const side = Math.ceil(Math.sqrt(many)),
        rows = Math.ceil(many / side);
      copied(out, from, { at: [((i % side) - (side - 1) / 2) * far, 0, (Math.floor(i / side) - (rows - 1) / 2) * far], q: around([0, 1, 0], i * turn), k, hue: v.hue * i });
    } else if (v.way === 3) {
      const y = many === 1 ? 1 : 1 - (2 * (i + 0.5)) / many,
        w = Math.sqrt(Math.max(0, 1 - y * y)),
        d: Vec = [Math.cos(i * 2.399963) * w, y, Math.sin(i * 2.399963) * w];
      copied(out, from, { at: [d[0] * far * 0.5, d[1] * far * 0.5, d[2] * far * 0.5], q: after(towards(d), around([0, 1, 0], i * turn)), k, hue: v.hue * i });
    } else {
      const a = (i / many) * TAU;
      // In a ring, leaning outwards as far as they are turned.
      copied(out, from, { at: [Math.cos(a) * far * 0.7, 0, Math.sin(a) * far * 0.7], q: after(around([0, 1, 0], -a), around([0, 0, 1], -turn)), k, hue: v.hue * i });
    }
  }
}

// --- bent -----------------------------------------------------------------------
/** A soft lump of chance, which has no seams. */
const lumps = (x: number, y: number, z: number): Vec => [
  Math.sin(y * 1.7 + z * 1.1) + 0.5 * Math.sin(y * 3.1 - x * 2.3 + 1.7),
  Math.sin(z * 1.5 + x * 1.3 + 2.1) + 0.5 * Math.sin(z * 2.9 - y * 2.1 + 0.4),
  Math.sin(x * 1.6 + y * 1.2 + 4.2) + 0.5 * Math.sin(x * 3.3 - z * 1.9 + 3.3),
];
export function bent(out: Form, from: Form, v: Values, phase: number, push: number) {
  const { mid, r } = from.bounds(),
    size = Math.max(0.05, r),
    much = v.amount * (1 + push * 0.8) + push * 0.25 * Math.sign(v.amount || 1),
    fine = v.fine;
  const f = (p: Vec): Vec => {
    const x = (p[0] - mid[0]) / size,
      y = (p[1] - mid[1]) / size,
      z = (p[2] - mid[2]) / size;
    if (v.form === 0) {
      const a = y * much * 3.4 * fine + phase * 0.5 * y,
        [c, s] = [Math.cos(a), Math.sin(a)];
      return [mid[0] + (x * c - z * s) * size, p[1], mid[2] + (x * s + z * c) * size];
    }
    if (v.form === 1) {
      // The whole of it follows a curve, standing where it stood.
      const k = much * 1.7 * fine + 1e-4,
        a = (y + 1) * k * 0.9,
        w = 1 / (k * 0.9),
        sway = phase * 0.7,
        u = x * Math.cos(sway) + z * Math.sin(sway),
        o = -x * Math.sin(sway) + z * Math.cos(sway),
        X = w - (w - u) * Math.cos(a),
        Y = -1 + (w - u) * Math.sin(a);
      return [mid[0] + (X * Math.cos(sway) - o * Math.sin(sway)) * size, mid[1] + Y * size, mid[2] + (X * Math.sin(sway) + o * Math.cos(sway)) * size];
    }
    if (v.form === 2) {
      const k = 1 + much * 0.9 * Math.sin(y * 3.1 * fine * 1.6 - phase * 2);
      return [mid[0] + x * k * size, p[1], mid[2] + z * k * size];
    }
    if (v.form === 3) {
      const n = lumps(x * 2 * fine + phase * 0.6, y * 2 * fine, z * 2 * fine - phase * 0.4);
      return [p[0] + n[0] * much * 0.22 * size, p[1] + n[1] * much * 0.22 * size, p[2] + n[2] * much * 0.22 * size];
    }
    return p;
  };
  for (const kind of KINDS) {
    const a = from.parts[kind],
      b = out.parts[kind];
    b.room(a.n);
    b.data.set(a.data.subarray(0, a.n * STRIDE), 0);
    b.n = a.n;
    out.n += a.n;
    const d = b.data;
    for (let i = 0; i < a.n * STRIDE; i += STRIDE) {
      const at: Vec = [d[i], d[i + 1], d[i + 2]],
        q: Quat = [d[i + 4], d[i + 5], d[i + 6], d[i + 7]];
      if (v.form === 4) {
        // Every piece flies its own way, out from the middle.
        const own = d[i + 15],
          way = unit([at[0] - mid[0] + (own - 0.5) * 0.3 * size, at[1] - mid[1] + 1e-4, at[2] - mid[2] + (((own * 7.13) % 1) - 0.5) * 0.3 * size]),
          far = much * size * (0.35 + 0.9 * ((own * 3.71) % 1)) * 0.8,
          t = after(around(unit([way[2], own - 0.5, -way[0]]), far * 2.2 * fine + phase * own), q);
        d[i] += way[0] * far; d[i + 1] += way[1] * far; d[i + 2] += way[2] * far;
        d[i + 4] = t[0]; d[i + 5] = t[1]; d[i + 6] = t[2]; d[i + 7] = t[3];
        continue;
      }
      // Both ends are moved, so that branches still meet where they met.
      const up = spun(q, [0, 1, 0]),
        h = d[i + 9],
        top = f([at[0] + up[0] * h, at[1] + up[1] * h, at[2] + up[2] * h]),
        low = f([at[0] - up[0] * h, at[1] - up[1] * h, at[2] - up[2] * h]),
        way: Vec = [top[0] - low[0], top[1] - low[1], top[2] - low[2]],
        l = Math.hypot(...way) || 1e-6,
        now = unit(way),
        // The shortest way from how it pointed to how it points.
        c: Vec = [up[1] * now[2] - up[2] * now[1], up[2] * now[0] - up[0] * now[2], up[0] * now[1] - up[1] * now[0]],
        w = 1 + up[0] * now[0] + up[1] * now[1] + up[2] * now[2],
        n = Math.hypot(c[0], c[1], c[2], w) || 1,
        t = w < 1e-4 ? q : after([c[0] / n, c[1] / n, c[2] / n, w / n], q);
      d[i] = (top[0] + low[0]) / 2; d[i + 1] = (top[1] + low[1]) / 2; d[i + 2] = (top[2] + low[2]) / 2;
      d[i + 4] = t[0]; d[i + 5] = t[1]; d[i + 6] = t[2]; d[i + 7] = t[3];
      if (kind === "pipe" || kind === "box") d[i + 9] = l / 2;
    }
  }
}

// --- one on top of another ---------------------------------------------------------
export function topped(out: Form, under: Form, over: Form, v: Values, push: number) {
  whole(out, under);
  if (!over.n) return;
  const spots: { kind: Kind; i: number }[] = [];
  for (const all of [false, true]) {
    for (const kind of KINDS) for (let i = 0; i < under.parts[kind].n; i++) if (all || under.parts[kind].data[i * STRIDE + TIP] > 0.5) spots.push({ kind, i });
    if (spots.length) break;
  }
  // A share of the places, spread over all of it, and as many as there is room for.
  const want = Math.max(1, Math.min(Math.ceil(spots.length * v.share), Math.floor((out.most - out.n) / over.n))),
    b = over.bounds(),
    k = (v.size * 0.34 * (1 + push * 0.5)) / Math.max(0.05, b.r),
    size = under.bounds().r || 1;
  for (let n = 0; n < want; n++) {
    const { kind, i } = spots[Math.floor(((n + 0.5) / want) * spots.length)],
      d = under.parts[kind].data,
      o = i * STRIDE,
      q: Quat = [d[o + 4], d[o + 5], d[o + 6], d[o + 7]],
      // A piece that is still small carries something small.
      young = clamp((Math.max(d[o + 8], d[o + 9]) / size) * 60),
      up = spun(q, [0, d[o + 9] - b.low * k * young * v.stand, 0]);
    copied(out, over, { at: [d[o] + up[0], d[o + 1] + up[1], d[o + 2] + up[2]], q: after(q, around([0, 1, 0], n * 2.4 + v.turn * TAU)), k: k * young, hue: v.hue * d[o + 15], light: d[o + 11] * 0.5 });
  }
}

// --- two of them --------------------------------------------------------------------
export function joined(out: Form, a: Form, b: Form, v: Values) {
  if (!b.n) return whole(out, a);
  if (!a.n) return whole(out, b);
  if (v.way === 0) {
    // Both, until one of them is turned down.
    const [k, l] = [clamp(2 - 2 * v.blend), clamp(2 * v.blend)],
      x = v.apart / 2;
    copied(out, a, { at: [-x, 0, 0], q: STILL, k });
    return copied(out, b, { at: [x, 0, 0], q: STILL, k: l });
  }
  // Every piece travels to a piece of the other, and takes its shape on the way.
  const list = (f: Form) => KINDS.flatMap((kind) => Array.from({ length: f.parts[kind].n }, (_, i) => ({ kind, d: f.parts[kind].data, o: i * STRIDE }))),
    [A, B] = [list(a), list(b)],
    many = Math.min(out.most, Math.max(A.length, B.length)),
    t = clamp(v.blend);
  for (let i = 0; i < many; i++) {
    const p = A[Math.floor((i * A.length) / many)],
      q = B[Math.floor((i * B.length) / many)],
      // Where several become one, they share the room there.
      late = clamp(t * (1 + v.apart * 0.5) - ((i * 0.618034) % 1) * v.apart * 0.5),
      u = late * late * (3 - 2 * late),
      g = (k: number) => mix(p.d[p.o + k], q.d[q.o + k], u),
      dot = p.d[p.o + 4] * q.d[q.o + 4] + p.d[p.o + 5] * q.d[q.o + 5] + p.d[p.o + 6] * q.d[q.o + 6] + p.d[p.o + 7] * q.d[q.o + 7],
      s = dot < 0 ? -1 : 1,
      w = [4, 5, 6, 7].map((k) => mix(p.d[p.o + k], q.d[q.o + k] * s, u)) as Quat,
      l = Math.hypot(...w) || 1,
      arc = Math.sin(u * Math.PI) * v.apart * 0.3 * (((i * 0.7548) % 1) - 0.5);
    out.put(u < 0.5 ? p.kind : q.kind, [g(0) + arc, g(1) + Math.abs(arc), g(2) - arc], [w[0] / l, w[1] / l, w[2] / l, w[3] / l], [g(8), g(9), g(10)], [g(12), g(13), g(14)], { taper: g(3), light: g(11), own: g(15), tip: (u < 0.5 ? p.d[p.o + TIP] : q.d[q.o + TIP]) > 0.5 });
  }
}
