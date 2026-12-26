// Ropes, springs and rods between bodies. Each pulls at both its ends with the same
// force, so whatever hangs in it moves what it hangs from.
import { add, unit, type Vec } from "./maths";

/** Something that a tie can hold on to. Without mass it stands where it is, whatever pulls at it. */
export type End = { at: Vec; vel: Vec; mass: number };
export type Ends = { of: (key: number) => End; push: (key: number, by: Vec) => void };
export type Tie = { a: number; b: number; long: number; broken: boolean; /** The hardest pull of the last step. */ pull: number };
export type Pull = { as: string; tight: number; breaks: number };
export type Snap = { index: number; at: Vec; force: number };
export const MOST_TIES = 240,
  /** So many pieces of pipe that one tie is at most. */
  PIECES = 40,
  ROUNDS = 6;
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** One short step. Every round goes through all of them, so that a pull travels along a row. */
export function haul(ties: Tie[], ends: Ends, dt: number, how: Pull): Snap[] {
  const snaps: Snap[] = [],
    sum = new Float64Array(ties.length);
  for (let round = 0; round < (how.as === "a spring" ? 1 : ROUNDS); round++)
    ties.forEach((t, i) => {
      if (t.broken) return;
      const a = ends.of(t.a),
        b = ends.of(t.b),
        w = (a.mass ? 1 / a.mass : 0) + (b.mass ? 1 / b.mass : 0);
      if (!w) return;
      const d = minus(b.at, a.at),
        l = Math.hypot(...d);
      if (l < 1e-5) return;
      const n: Vec = [d[0] / l, d[1] / l, d[2] / l],
        apart = dot(minus(b.vel, a.vel), n),
        over = l - t.long;
      let j: number;
      if (how.as === "a spring") {
        // Worked out for where it will be, not where it is, so that no spring is too hard to be calm.
        const k = 4 + 220 * how.tight ** 2,
          c = 0.12 * Math.sqrt(k);
        j = (dt * (k * over + (c + k * dt) * apart)) / (1 + w * dt * (c + k * dt));
      } else {
        j = (apart + Math.max(-3, Math.min(3, (over > 0 ? 0.2 : how.as === "a rope" ? 1 : 0.2) * (over / dt)))) / w;
        // A rope pulls, but never pushes.
        if (how.as === "a rope") j = Math.max(-sum[i], j);
      }
      if (!Number.isFinite(j)) return;
      sum[i] += j;
      ends.push(t.a, [n[0] * j, n[1] * j, n[2] * j]);
      ends.push(t.b, [-n[0] * j, -n[1] * j, -n[2] * j]);
    });
  ties.forEach((t, i) => {
    if (t.broken) return;
    t.pull = Math.abs(sum[i]) / dt;
    if (how.breaks > 0 && t.pull > how.breaks) snaps.push(cut(t, i, ends));
  });
  return snaps;
}
export function cut(t: Tie, index: number, ends: Ends): Snap {
  t.broken = true;
  const [a, b] = [ends.of(t.a).at, ends.of(t.b).at];
  return { index, at: [0, 1, 2].map((i) => (a[i] + b[i]) / 2) as Vec, force: Math.min(1, 0.35 + t.pull / 40) };
}
/** How one tie looks, as pieces of pipe: a rope that hangs, a rod, or a spring that coils. Answers with how many are written. */
export function strung(a: Vec, b: Vec, long: number, as: string, thick: number, out: Float32Array, n: number): number {
  const d = minus(b, a),
    l = Math.hypot(...d) || 1e-5,
    way = unit(l > 1e-4 ? d : [0, -1, 0]),
    side = unit(Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [way[2], 0, -way[0]]),
    up: Vec = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]],
    // What is left over of a rope hangs down in the middle.
    sag = as === "a rope" && long > l ? Math.sqrt(((long * long - l * l) * 3) / 16) : 0,
    many = as === "a spring" ? PIECES : sag > 1e-3 ? 10 : 1,
    coil = as === "a spring" ? Math.max(thick * 3.2, 0.035) : 0;
  const at = (t: number): Vec => {
    const p: Vec = [a[0] + d[0] * t, a[1] + d[1] * t - sag * 4 * t * (1 - t), a[2] + d[2] * t];
    if (!coil) return p;
    const r = coil * Math.min(1, t * 8, (1 - t) * 8),
      g = t * Math.PI * 2 * 6;
    return add(p, [0, 1, 2].map((i) => (side[i] * Math.cos(g) + up[i] * Math.sin(g)) * r) as Vec);
  };
  const along = (t: number) => unit(minus(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))));
  for (let i = 0; i < many && (n + 1) * 16 <= out.length; i++, n++) out.set([...at(i / many), thick, ...at((i + 1) / many), thick, ...along(i / many), 0, ...along((i + 1) / many), 0], n * 16);
  return n;
}
