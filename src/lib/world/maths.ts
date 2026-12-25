// Vectors, matrices and cameras for World. Matrices are stored column by column.
export type Vec = [number, number, number];
export type Mat = Float32Array;
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const long = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec): Vec => mul(a, 1 / (long(a) || 1));
export const RAD = Math.PI / 180;

/** The same numbers every time for the same seed. */
export function chances(seed: number) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const times = (a: Mat, b: Mat, out = new Float32Array(16)): Mat => {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
};
/** Turned around y, then x, then z, in degrees. */
export function placed(at: Vec, turn: Vec, size: Vec): Mat {
  const [x, y, z] = [turn[0] * RAD, turn[1] * RAD, turn[2] * RAD],
    [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return new Float32Array([
    (cy * cz + sy * sx * sz) * size[0], cx * sz * size[0], (-sy * cz + cy * sx * sz) * size[0], 0,
    (-cy * sz + sy * sx * cz) * size[1], cx * cz * size[1], (sy * sz + cy * sx * cz) * size[1], 0,
    sy * cx * size[2], -sx * size[2], cy * cx * size[2], 0,
    at[0], at[1], at[2], 1,
  ]);
}
export const moved = (m: Mat, p: Vec, w = 1): Vec => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w, m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w];
export function inverse(m: Mat): Mat {
  const o = new Float32Array(16),
    s = [m[0] * m[5] - m[1] * m[4], m[0] * m[6] - m[2] * m[4], m[0] * m[7] - m[3] * m[4], m[1] * m[6] - m[2] * m[5], m[1] * m[7] - m[3] * m[5], m[2] * m[7] - m[3] * m[6]],
    c = [m[8] * m[13] - m[9] * m[12], m[8] * m[14] - m[10] * m[12], m[8] * m[15] - m[11] * m[12], m[9] * m[14] - m[10] * m[13], m[9] * m[15] - m[11] * m[13], m[10] * m[15] - m[11] * m[14]],
    d = 1 / (s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0] || 1);
  o[0] = (m[5] * c[5] - m[6] * c[4] + m[7] * c[3]) * d;
  o[1] = (-m[1] * c[5] + m[2] * c[4] - m[3] * c[3]) * d;
  o[2] = (m[13] * s[5] - m[14] * s[4] + m[15] * s[3]) * d;
  o[3] = (-m[9] * s[5] + m[10] * s[4] - m[11] * s[3]) * d;
  o[4] = (-m[4] * c[5] + m[6] * c[2] - m[7] * c[1]) * d;
  o[5] = (m[0] * c[5] - m[2] * c[2] + m[3] * c[1]) * d;
  o[6] = (-m[12] * s[5] + m[14] * s[2] - m[15] * s[1]) * d;
  o[7] = (m[8] * s[5] - m[10] * s[2] + m[11] * s[1]) * d;
  o[8] = (m[4] * c[4] - m[5] * c[2] + m[7] * c[0]) * d;
  o[9] = (-m[0] * c[4] + m[1] * c[2] - m[3] * c[0]) * d;
  o[10] = (m[12] * s[4] - m[13] * s[2] + m[15] * s[0]) * d;
  o[11] = (-m[8] * s[4] + m[9] * s[2] - m[11] * s[0]) * d;
  o[12] = (-m[4] * c[3] + m[5] * c[1] - m[6] * c[0]) * d;
  o[13] = (m[0] * c[3] - m[1] * c[1] + m[2] * c[0]) * d;
  o[14] = (-m[12] * s[3] + m[13] * s[1] - m[14] * s[0]) * d;
  o[15] = (m[8] * s[3] - m[9] * s[1] + m[10] * s[0]) * d;
  return o;
}

/** Where someone looks from: degrees around, degrees up, how far away, and at what. */
export type Eye = { orbit: number; tilt: number; far: number; aim: Vec; lens: number; flat?: boolean };
export type Shot = { view: Mat; proj: Mat; both: Mat; back: Mat; eye: Vec; right: Vec; up: Vec; ahead: Vec };
export const NEAR = 0.05,
  FAR = 80;
export function look(eye: Vec, aim: Vec): { view: Mat; right: Vec; up: Vec; ahead: Vec } {
  const ahead = unit(sub(aim, eye)),
    right = unit(cross(ahead, Math.abs(ahead[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0])),
    up = cross(right, ahead);
  return { ahead, right, up, view: new Float32Array([right[0], up[0], -ahead[0], 0, right[1], up[1], -ahead[1], 0, right[2], up[2], -ahead[2], 0, -dot(right, eye), -dot(up, eye), dot(ahead, eye), 1]) };
}
export function ortho(w: number, h: number, near: number, far: number): Mat {
  return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}
export const standing = (e: Eye): Vec => {
  const o = e.orbit * RAD,
    t = Math.max(-89, Math.min(89, e.tilt)) * RAD;
  return add(e.aim, [Math.sin(o) * Math.cos(t) * e.far, Math.sin(t) * e.far, Math.cos(o) * Math.cos(t) * e.far]);
};
export function shot(e: Eye, aspect: number): Shot {
  const eye = standing(e),
    { view, right, up, ahead } = look(eye, e.aim),
    // The lens is measured across the short side, so a narrow picture shows as much.
    k = Math.tan((Math.max(5, Math.min(130, e.lens)) * RAD) / 2),
    x = aspect >= 1 ? k * aspect : k,
    y = aspect >= 1 ? k : k / aspect;
  const proj = e.flat ? ortho(x * e.far, y * e.far, -FAR, FAR) : new Float32Array([1 / x, 0, 0, 0, 0, 1 / y, 0, 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), -1, 0, 0, (-2 * FAR * NEAR) / (FAR - NEAR), 0]);
  const both = times(proj, view);
  return { view, proj, both, back: inverse(both), eye, right, up, ahead };
}
/** Where a place in the world is in the picture, from -1 to 1. Nothing when it is behind the camera. */
export function seen(s: Shot, p: Vec): [number, number, number] | undefined {
  const m = s.both,
    w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w < 1e-3) return;
  const q = moved(m, p);
  return [q[0] / w, q[1] / w, w];
}
/** The line of sight through a point in the picture. */
export function ray(s: Shot, x: number, y: number): { from: Vec; way: Vec } {
  const at = (z: number): Vec => {
    const m = s.back,
      w = m[3] * x + m[7] * y + m[11] * z + m[15],
      q = moved(m, [x, y, z]);
    return mul(q, 1 / w);
  };
  const a = at(-1),
    b = at(1);
  return { from: a, way: unit(sub(b, a)) };
}
/** "#rrggbb" as linear light. */
export const lightOf = (hex: string): Vec => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as Vec;
