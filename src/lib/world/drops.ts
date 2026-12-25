// Heavy drops that melt together. A few of them are moved here, and the graphics
// card pours one surface over all of them.
import { chances, type Mat, type Vec } from "./maths";
import { pushAt, type Force, type Wave } from "./forces";
import { outside, type Wall } from "./walls";

export const MOST_DROPS = 20;
export type Drops = { many: number; pos: Float32Array; vel: Float32Array; r: Float32Array };
export function pour(many: number, size: number, seed: number, m: Mat): Drops {
  const next = chances(seed * 13 + 3),
    n = Math.max(1, Math.min(MOST_DROPS, Math.round(many))),
    d: Drops = { many: n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), r: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    // One large, a few middling and many small, but always as much liquid in all.
    d.r[i] = 0.35 + 0.65 * (1 - i / n) ** 1.4 * (0.75 + 0.5 * next());
    const a = i * 2.39996,
      y = 1 - (2 * (i + 0.5)) / n,
      q = Math.sqrt(1 - y * y),
      far = i ? size * (0.5 + 0.5 * next()) : 0;
    d.pos.set([m[12] + Math.cos(a) * q * far, m[13] + y * far * 0.8, m[14] + Math.sin(a) * q * far], i * 3);
  }
  sized(d, size);
  return d;
}
/** How large each drop is, when all of them together would be one ball of this size. */
export function sized(d: Drops, size: number) {
  const sum = d.r.reduce((s, r) => s + r ** 3, 0),
    k = (size * 0.72) / Math.cbrt(sum || 1);
  for (let i = 0; i < d.many; i++) d.r[i] *= k;
}
export function flow(d: Drops, m: Mat, dt: number, s: { hold: number; drag: number }, forces: Force[], waves: Wave[], walls: Wall[], ground: number) {
  const { pos: p, vel: v, r, many } = d,
    push = new Float32Array(many * 3),
    calm = Math.exp(-dt * (0.25 + s.drag));
  for (let i = 0; i < many; i++) {
    const a = pushAt(forces, waves, [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
    // Small drops are thrown further than large ones.
    const light = Math.min(2, 0.3 / Math.max(0.08, r[i])) * 0.5 + 0.5;
    for (let k = 0; k < 3; k++) push[i * 3 + k] += a[k] * light + (m[12 + k] - p[i * 3 + k]) * s.hold * 14;
  }
  for (let i = 0; i < many; i++)
    for (let j = i + 1; j < many; j++) {
      const e: Vec = [p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]],
        l = Math.hypot(...e) || 1e-4,
        near = r[i] + r[j],
        x = l / near;
      if (x > 1.7) continue;
      // They keep a little apart inside, pull at each other when they part, and drag each other along.
      const f = x < 0.75 ? (0.75 - x) * -90 * near : x > 0.95 ? Math.sin(((x - 0.95) / 0.75) * Math.PI) * 4 * near * (0.3 + s.hold) : 0,
        w = [r[j] ** 3, r[i] ** 3].map((q) => q / (r[i] ** 3 + r[j] ** 3));
      for (let k = 0; k < 3; k++) {
        const g = (e[k] / l) * f + (v[j * 3 + k] - v[i * 3 + k]) * 0.9;
        push[i * 3 + k] += g * w[0] * 2;
        push[j * 3 + k] -= g * w[1] * 2;
      }
    }
  for (let i = 0; i < many; i++) {
    for (let k = 0; k < 3; k++) {
      const x = i * 3 + k;
      v[x] = Math.max(-25, Math.min(25, (v[x] + push[x] * dt) * calm));
      p[x] += v[x] * dt;
    }
    const bump = (n: Vec, deep: number) => {
      const into = v[i * 3] * n[0] + v[i * 3 + 1] * n[1] + v[i * 3 + 2] * n[2];
      for (let k = 0; k < 3; k++) (p[i * 3 + k] += n[k] * deep), (v[i * 3 + k] -= n[k] * Math.min(0, into) * 1.25);
    };
    if (p[i * 3 + 1] < ground + r[i] * 0.7) bump([0, 1, 0], ground + r[i] * 0.7 - p[i * 3 + 1]);
    for (const w of walls) {
      const { d: far, n } = outside(w, [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
      if (far < r[i] * 0.6) bump(n, r[i] * 0.6 - far);
    }
    if (!(Math.abs(p[i * 3]) + Math.abs(p[i * 3 + 1]) + Math.abs(p[i * 3 + 2]) < 60)) for (let k = 0; k < 3; k++) (p[i * 3 + k] = m[12 + k]), (v[i * 3 + k] = 0);
  }
}
