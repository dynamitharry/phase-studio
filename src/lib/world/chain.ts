// What is done to the copies of a shape, one step after another. It is only for the
// eye: nothing here makes a body, so thousands of copies cost no physics.
import type { Mat } from "./maths";

/** One step, with its values as they stand now. `turned` is how far what moves by itself has come. */
export type Step = { type: string; v: Record<string, any>; turned: number };
/** How loud each part of the music was, and a while back. */
export type Ears = { now: number; /** 60 a second, five of them each time. */ past: Float32Array };
export const HEARD = ["everything", "kick", "bass", "middle", "treble"],
  PAST = 240;
export const ears = (): Ears => ({ now: 0, past: new Float32Array(PAST * HEARD.length) });
export function hear(e: Ears, ear: { loud: number; kick: number; bass: number; mid: number; air: number }, steps: number) {
  for (let i = 0; i < Math.min(PAST, steps); i++) {
    e.now = (e.now + 1) % PAST;
    e.past.set([ear.loud, ear.kick, ear.bass, ear.mid, ear.air].map((x) => (Number.isFinite(x) ? Math.max(0, Math.min(1.5, x)) : 0)), e.now * HEARD.length);
  }
}
const heard = (e: Ears, which: number, ago: number) => e.past[((((e.now - Math.min(PAST - 1, Math.round(ago * 60))) % PAST) + PAST) % PAST) * HEARD.length + which];

/** The same number for the same copy and the same seed, always. 0 to 1. */
export function chance(i: number, seed: number, nth: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seed + 17, 0x85ebca6b) ^ Math.imul(nth + 3, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** How many there will be of each copy when the chain is through. */
export const times = (steps: Step[]) => steps.reduce((n, s) => n * (s.type === "repeat" ? Math.max(1, Math.round(s.v.times)) : 1), 1);

const AXES = ["x", "y", "z"];
/** Turn a copy where it stands. */
function spin(m: Float32Array, o: number, axis: number, a: number) {
  const c = Math.cos(a),
    s = Math.sin(a),
    p = (axis + 1) % 3,
    q = (axis + 2) % 3;
  for (let k = 0; k < 12; k += 4) {
    const x = m[o + k + p],
      y = m[o + k + q];
    (m[o + k + p] = x * c - y * s), (m[o + k + q] = x * s + y * c);
  }
}
const grow = (m: Float32Array, o: number, k: number) => {
  for (let i = 0; i < 11; i++) if ((i & 3) < 3) m[o + i] *= k;
};
/**
 * Send copies through the chain. `mats` holds `count` of them, and has room for `most`.
 * Places are read from `about`, the middle of the thing. How much of the second colour a
 * copy has is left in the fourth number, which is otherwise nothing.
 */
export function chained(mats: Float32Array, count: number, most: number, steps: Step[], e: Ears, about: Mat, first = 0, total = count): number {
  const [cx, cy, cz] = [about[12], about[13], about[14]],
    unit = Math.max(1e-4, Math.hypot(about[0], about[1], about[2]));
  for (const { type, v, turned } of steps) {
    if (type === "repeat") {
      const n = Math.min(Math.max(1, Math.round(v.times)), Math.max(1, Math.floor(most / Math.max(1, count))));
      const was = mats.slice(0, count * 16);
      for (let i = count - 1; i >= 0; i--)
        for (let k = n - 1; k >= 0; k--) {
          const o = (i * n + k) * 16,
            id = (first + i) * n + k;
          mats.set(was.subarray(i * 16, i * 16 + 16), o);
          let x = 0,
            y = 0,
            z = 0;
          const u = n > 1 ? k / n : 0,
            a = u * Math.PI * 2 + turned * 6.2832;
          if (v.form === "ring") (x = Math.cos(a)), (z = Math.sin(a));
          else if (v.form === "ball") {
            // Spread evenly over a ball, by turning a little more than a third each time.
            const h = 1 - (2 * k + 1) / n,
              r = Math.sqrt(1 - h * h),
              g = k * 2.39996 + turned * 6.2832;
            (x = r * Math.cos(g)), (y = h), (z = r * Math.sin(g));
          } else if (v.form === "spiral") (x = Math.cos(a * 3) * u), (y = u * 2 - 1), (z = Math.sin(a * 3) * u);
          else (x = chance(id, v.seed, 0) * 2 - 1), (y = chance(id, v.seed, 1) * 2 - 1), (z = chance(id, v.seed, 2) * 2 - 1);
          const far = v.far * unit;
          // They stand around the copy in its own directions, so they turn with it.
          for (let c = 0; c < 3; c++) {
            const l = [0, 4, 8].map((s) => Math.hypot(mats[o + s], mats[o + s + 1], mats[o + s + 2]) || 1);
            mats[o + 12 + c] = was[i * 16 + 12 + c] + ((was[i * 16 + c] / l[0]) * x + (was[i * 16 + 4 + c] / l[1]) * y + (was[i * 16 + 8 + c] / l[2]) * z) * far;
          }
          grow(mats, o, v.size);
        }
      count *= n;
      first *= n;
      total *= n;
      continue;
    }
    const which = HEARD.indexOf(v.hears),
      axis = Math.max(0, AXES.indexOf(v.axis)),
      along = Math.max(0, AXES.indexOf(v.along));
    for (let i = 0; i < count; i++) {
      const o = i * 16,
        id = first + i,
        u = total > 1 ? id / (total - 1) : 0,
        x = (mats[o + 12] - cx) / unit,
        y = (mats[o + 13] - cy) / unit,
        z = (mats[o + 14] - cz) / unit;
      if (type === "scatter") {
        for (let c = 0; c < 3; c++) mats[o + 12 + c] += (chance(id, v.seed, c) * 2 - 1) * v.far * unit;
        if (v.turn) for (let c = 0; c < 3; c++) spin(mats, o, c, ((chance(id, v.seed, 3 + c) * 2 - 1) * v.turn * Math.PI) / 180);
        if (v.size) grow(mats, o, Math.max(0.02, 1 + (chance(id, v.seed, 6) * 2 - 1) * v.size));
      } else if (type === "drift") {
        // Slow waves in three directions that never meet in the same way.
        const f = v.fine,
          t = turned * 6.2832,
          s = v.seed * 1.7;
        mats[o + 12] += (Math.sin(y * f * 1.7 + t + s) + Math.sin(z * f * 2.9 - t * 0.7 + s * 2)) * 0.5 * v.far * unit;
        mats[o + 13] += (Math.sin(z * f * 1.9 + t * 0.9 + s * 3) + Math.sin(x * f * 2.6 - t * 0.6 + s)) * 0.5 * v.far * unit;
        mats[o + 14] += (Math.sin(x * f * 1.8 + t * 1.1 + s * 2) + Math.sin(y * f * 2.7 - t * 0.8 + s * 4)) * 0.5 * v.far * unit;
      } else if (type === "hear") {
        const back = v.order === "in turn" ? u : v.order === "from the middle" ? Math.min(1, Math.hypot(x, y, z) / 3) : v.order === "by chance" ? chance(id, v.seed, 9) : 0,
          k = heard(e, Math.max(0, which), back * v.later) * v.amount;
        if (v.what === "taller") for (let c = 4; c < 7; c++) mats[o + c] *= Math.max(0.02, 1 + k);
        else if (v.what === "outwards") {
          const l = Math.hypot(x, y, z) || 1;
          (mats[o + 12] += (x / l) * k * unit), (mats[o + 13] += (y / l) * k * unit), (mats[o + 14] += (z / l) * k * unit);
        } else if (v.what === "upwards") mats[o + 13] += k * unit;
        else grow(mats, o, Math.max(0.02, 1 + k));
      } else if (type === "twist") spin(mats, o, axis, (([x, y, z][along] * v.amount + turned * 360) * Math.PI) / 180);
      else if (type === "taper") {
        const t = v.order === "in turn" ? u : Math.min(1, Math.hypot(x, y, z) / Math.max(0.05, v.reach));
        grow(mats, o, Math.max(0.001, v.first + (v.last - v.first) * t));
      } else if (type === "tint") {
        const t = v.order === "in turn" ? u : v.order === "by height" ? Math.max(0, Math.min(1, y / Math.max(0.05, v.reach) / 2 + 0.5)) : v.order === "with the music" ? Math.min(1, heard(e, Math.max(0, which), chance(id, v.seed, 11) * 0.5)) : chance(id, v.seed, 10);
        mats[o + 3] = Math.max(0, Math.min(1, t * v.amount));
      }
    }
  }
  return count;
}
