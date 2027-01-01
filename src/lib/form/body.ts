// A form in three dimensions is a heap of pieces: where each is, how it is
// turned, how large it is, and its colour. Whatever makes a form fills such a
// heap, and whatever changes one reads a heap and fills another.
export type Vec = [number, number, number];
export type Quat = [number, number, number, number];
export type Kind = "pipe" | "ball" | "box" | "shard" | "petal";
export const KINDS: Kind[] = ["pipe", "ball", "box", "shard", "petal"];

/** place 3, taper · turn 4 · half its size 3, light · colour 3, a number of its own · whether something can sit on it */
export const STRIDE = 17;
export const TIP = 16;

export class Part {
  data = new Float32Array(STRIDE * 64);
  n = 0;
  room(more: number) {
    const want = (this.n + more) * STRIDE;
    if (want <= this.data.length) return;
    const next = new Float32Array(Math.max(want, this.data.length * 2));
    next.set(this.data.subarray(0, this.n * STRIDE));
    this.data = next;
  }
}
export class Form {
  parts = Object.fromEntries(KINDS.map((k) => [k, new Part()])) as Record<Kind, Part>;
  n = 0;
  /** What would not fit is left out. */
  constructor(public most = 20000) {}
  clear() {
    for (const k of KINDS) this.parts[k].n = 0;
    this.n = 0;
    return this;
  }
  put(kind: Kind, at: Vec, q: Quat, size: Vec, colour: Vec, more: { light?: number; taper?: number; own?: number; tip?: boolean } = {}) {
    // Too small to be seen, or not a number at all.
    if (this.n >= this.most || !(Math.max(size[0], size[1], size[2]) > 1e-4)) return;
    const p = this.parts[kind];
    p.room(1);
    const d = p.data;
    let i = p.n++ * STRIDE;
    this.n++;
    d[i++] = at[0]; d[i++] = at[1]; d[i++] = at[2]; d[i++] = more.taper ?? 1;
    d[i++] = q[0]; d[i++] = q[1]; d[i++] = q[2]; d[i++] = q[3];
    d[i++] = size[0]; d[i++] = size[1]; d[i++] = size[2]; d[i++] = more.light ?? 0;
    d[i++] = colour[0]; d[i++] = colour[1]; d[i++] = colour[2]; d[i++] = more.own ?? 0;
    d[i] = more.tip ? 1 : 0;
  }
  /** A branch from one place to another, as thick as this at each end. */
  limb(a: Vec, b: Vec, r0: number, r1: number, colour: Vec, more: { light?: number; own?: number; tip?: boolean } = {}) {
    const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d);
    if (l < 1e-5) return;
    this.put("pipe", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], towards([d[0] / l, d[1] / l, d[2] / l]), [r0, l / 2, r0], colour, { ...more, taper: r1 / Math.max(1e-6, r0) });
  }
  /** Where its middle is, how far out it reaches, and where it stands. */
  bounds() {
    const low: Vec = [Infinity, Infinity, Infinity],
      high: Vec = [-Infinity, -Infinity, -Infinity];
    for (const k of KINDS) {
      const { data: d, n } = this.parts[k];
      for (let i = 0; i < n * STRIDE; i += STRIDE) {
        // How far it reaches along each axis, turned as it is.
        const up = spun([d[i + 4], d[i + 5], d[i + 6], d[i + 7]], [0, d[i + 9], 0]),
          wide = Math.max(d[i + 8], d[i + 10]);
        for (let a = 0; a < 3; a++) {
          const by = Math.abs(up[a]) + wide * 0.8;
          low[a] = Math.min(low[a], d[i + a] - by);
          high[a] = Math.max(high[a], d[i + a] + by);
        }
      }
    }
    if (!this.n) return { mid: [0, 0, 0] as Vec, r: 0, low: 0, tall: 0, wide: 0 };
    const mid: Vec = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
    return { mid, r: Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2, low: low[1], tall: (high[1] - low[1]) / 2, wide: Math.hypot(high[0] - low[0], high[2] - low[2]) / 2 };
  }
}

export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Turned so that what stood straight up points this way. */
export function towards(d: Vec): Quat {
  if (d[1] < -0.99999) return [1, 0, 0, 0];
  const w = 1 + d[1],
    l = Math.hypot(d[2], d[0], w);
  return [d[2] / l, 0, -d[0] / l, w / l];
}
export const around = (axis: Vec, a: number): Quat => {
  const s = Math.sin(a / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)];
};
/** First b, and then a. */
export const after = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export function spun(q: Quat, v: Vec): Vec {
  const [x, y, z, w] = q,
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const ease = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
/** Comes up a little too far, and then settles. */
export const spring = (v: number) => (v <= 0 ? 0 : v > 6 ? 1 : 1 - Math.exp(-v * 3.2) * Math.cos(v * 4.6));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** A number from 0 to 1 that is always the same for the same place in the row. */
export function chance(seed: number, i: number, k = 0) {
  let t = (Math.imul(seed + 1, 374761393) + Math.imul(i + 1, 668265263) + Math.imul(k + 1, 2147483647 - 1640531526)) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  t = Math.imul(t ^ (t >>> 15), 2246822519);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
