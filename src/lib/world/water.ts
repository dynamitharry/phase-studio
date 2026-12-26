// Water: a surface of heights that ripples run over. What is in it pushes it
// aside, so rings and wakes come by themselves, and it lifts what floats. The
// long, slow swell is a sum written twice, here and for the graphics card.
import { chances, type Vec } from "./maths";

/** So many heights along each side, on every computer, so that things float alike. */
export const SPAN = 128;
export const MOST_DROPS = 160;
type Drop = { at: Vec; vel: Vec; r: number };
export type Water = {
  h: Float32Array;
  v: Float32Array;
  /** How much of the water is taken up by things, now and a step ago. */
  taken: Float32Array;
  had: Float32Array;
  /** Nothing has been in it yet, so what is there from the start makes no splash. */
  still: boolean;
  drops: Drop[];
  /** Heights and speeds beside each other, for the graphics card. */
  out: Float32Array;
  /** When each body was last in it. */
  wet: Map<number, number>;
  next: () => number;
};
export type Sea = { size: number; swell: number; run: number; drag: number };
/** Something in the water, as a round or a square shape that stands straight. */
export type Bulk = { at: Vec; half: Vec; round: boolean };

const edge = new Float32Array(SPAN * SPAN).map((_, i) => {
  const far = Math.max(Math.abs((i % SPAN) / (SPAN - 1) - 0.5), Math.abs(Math.floor(i / SPAN) / (SPAN - 1) - 0.5)) * 2;
  return 1 - 0.12 * Math.max(0, (far - 0.75) / 0.25) ** 2;
});
export const fill = (seed: number): Water => {
  const page = () => new Float32Array(SPAN * SPAN);
  return { h: page(), v: page(), taken: page(), had: page(), still: true, drops: [], out: new Float32Array(SPAN * SPAN * 2), wet: new Map(), next: chances(seed * 13 + 3) };
};

// Which way each wave goes, how close its tops are, how high it is and how fast.
const WAVES = [[0.8, 0.6, 1.5, 0.5, 1.2], [-0.35, 0.94, 2.6, 0.27, 1.7], [0.95, -0.3, 4.3, 0.13, 2.3], [0.2, -0.98, 6.7, 0.06, 3]];
/** How high the swell is at a place, and how it leans there. */
export function swellAt(x: number, z: number, t: number, high: number): Vec {
  const o: Vec = [0, 0, 0];
  WAVES.forEach(([dx, dz, k, a, w], i) => {
    const p = k * (dx * x + dz * z) + w * t + i * 1.7,
      c = Math.cos(p) * a * k;
    (o[0] += Math.sin(p) * a), (o[1] += c * dx), (o[2] += c * dz);
  });
  return o.map((v) => v * high * 0.2) as Vec;
}
const real = (v: number) => (Number.isInteger(v) ? v + "." : String(v));
export const swellGl = `
vec3 swellAt(vec2 p, float t, float high){ vec3 o=vec3(0); float q,c;
${WAVES.map(([dx, dz, k, a, w], i) => `q=${real(k)}*dot(vec2(${real(dx)},${real(dz)}),p)+${real(w)}*t+${real(i * 1.7)}; c=cos(q)*${real(a * k)}; o+=vec3(sin(q)*${real(a)},c*${real(dx)},c*${real(dz)});`).join("\n")}
return o*high*.2; }`;

/** The ripples at a place: how high, and how they lean. Beside the grid there are none. */
function rippleAt(w: Water, size: number, x: number, z: number): Vec {
  const gap = (2 * size) / (SPAN - 1),
    u = (x + size) / gap,
    v = (z + size) / gap,
    i = Math.floor(u),
    j = Math.floor(v);
  if (!(i >= 0 && j >= 0 && i < SPAN - 1 && j < SPAN - 1)) return [0, 0, 0];
  const [a, b, c, d] = [w.h[j * SPAN + i], w.h[j * SPAN + i + 1], w.h[(j + 1) * SPAN + i], w.h[(j + 1) * SPAN + i + 1]],
    [s, t] = [u - i, v - j];
  return [(a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t, ((b - a) * (1 - t) + (d - c) * t) / gap, ((c - a) * (1 - s) + (d - b) * s) / gap];
}
/** The whole surface at a place in the world: how high it stands, and how it leans. */
export function surface(w: Water, at: Vec, s: Sea, t: number, x: number, z: number): Vec {
  const a = rippleAt(w, s.size, x - at[0], z - at[2]),
    b = swellAt(x, z, t, s.swell);
  return [at[1] + a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
/** Push the water down, or up when force is less than nothing. Place counts from its middle. */
export function press(w: Water, size: number, x: number, z: number, force: number, spread: number) {
  const gap = (2 * size) / (SPAN - 1),
    r = Math.max(spread, gap * 1.2),
    reach = Math.ceil((r * 2.5) / gap),
    [i0, j0] = [Math.round((x + size) / gap), Math.round((z + size) / gap)];
  for (let j = Math.max(1, j0 - reach); j <= Math.min(SPAN - 2, j0 + reach); j++)
    for (let i = Math.max(1, i0 - reach); i <= Math.min(SPAN - 2, i0 + reach); i++) {
      const d = ((i * gap - size - x) ** 2 + (j * gap - size - z) ** 2) / (r * r);
      // Down in the middle and up around it, so that no water is lost.
      w.v[j * SPAN + i] -= force * Math.exp(-d) * (1 - d);
    }
}
/** One step of time. */
export function wash(w: Water, s: Sea, dt: number, at: Vec, things: Bulk[]) {
  const { h, v } = w,
    gap = (2 * s.size) / (SPAN - 1),
    k = (Math.min(s.run, (0.55 * gap) / dt) / gap) ** 2 * dt,
    calm = Math.exp(-dt * s.drag);
  // What each thing takes up, column by column. The difference since the last step has to go somewhere.
  [w.taken, w.had] = [w.had, w.taken];
  w.taken.fill(0);
  for (const { at: p, half, round } of things) {
    const [x, y, z] = [p[0] - at[0] + s.size, p[1] - at[1], p[2] - at[2] + s.size];
    if (y - half[1] > 0) continue;
    const [i0, i1, j0, j1] = [Math.ceil((x - half[0]) / gap), Math.floor((x + half[0]) / gap), Math.ceil((z - half[2]) / gap), Math.floor((z + half[2]) / gap)];
    for (let j = Math.max(1, j0); j <= Math.min(SPAN - 2, j1); j++)
      for (let i = Math.max(1, i0); i <= Math.min(SPAN - 2, i1); i++) {
        const d = round ? ((i * gap - x) / half[0]) ** 2 + ((j * gap - z) / half[2]) ** 2 : 0;
        if (d >= 1) continue;
        const high = half[1] * Math.sqrt(1 - d);
        w.taken[j * SPAN + i] += Math.max(0, Math.min(0, y + high) - (y - high));
      }
  }
  if (w.still) (w.had.set(w.taken), (w.still = false));
  for (let i = 0; i < h.length; i++) h[i] += Math.max(-0.01, Math.min(0.01, (w.taken[i] - w.had[i]) * 0.24));
  for (let j = 1; j < SPAN - 1; j++)
    for (let i = j * SPAN + 1, end = j * SPAN + SPAN - 1; i < end; i++) v[i] = (v[i] + (h[i - 1] + h[i + 1] + h[i - SPAN] + h[i + SPAN] - 4 * h[i]) * k - h[i] * 0.5 * dt) * calm * edge[i];
  for (let i = 0; i < h.length; i++) h[i] = Math.max(-0.45, Math.min(0.45, (h[i] + v[i] * dt) * edge[i]));
  // The sharpest edges go first, or the squares of the grid would show.
  for (let j = 1; j < SPAN - 1; j++) for (let i = j * SPAN + 1, end = j * SPAN + SPAN - 1; i < end; i++) h[i] += (h[i - 1] + h[i + 1] + h[i - SPAN] + h[i + SPAN] - 4 * h[i]) * 0.02;
}
/** Drops that something heavy throws up when it falls in. */
export function splash(w: Water, at: Vec, wide: number, hard: number) {
  const many = Math.min(MOST_DROPS - w.drops.length, Math.round(2 + hard * 2)),
    high = Math.min(2.8, hard);
  for (let i = 0; i < many; i++) {
    const a = w.next() * Math.PI * 2,
      out = (0.12 + 0.22 * w.next()) * high,
      [x, z] = [Math.cos(a), Math.sin(a)];
    w.drops.push({ at: [at[0] + x * wide * 0.8, at[1] + 0.02, at[2] + z * wide * 0.8], vel: [x * out, (0.3 + 0.45 * w.next()) * high, z * out], r: Math.min(0.03, wide * 0.22) * (0.2 + 0.8 * w.next() ** 3) });
  }
}
export function fly(w: Water, s: Sea, dt: number, at: Vec, t: number, falls: number) {
  w.drops = w.drops.filter((d) => {
    d.vel[1] -= Math.max(2, falls) * dt;
    for (let i = 0; i < 3; i++) d.at[i] += d.vel[i] * dt;
    if (d.vel[1] > 0 || d.at[1] > surface(w, at, s, t, d.at[0], d.at[2])[0]) return d.at[1] > at[1] - 5;
    // A drop that comes back makes a ring of its own.
    press(w, s.size, d.at[0] - at[0], d.at[2] - at[2], d.r * 12, d.r * 2);
    return false;
  });
}
export type Pull = { by: Vec; at: Vec };
/**
 * What the water does to a body: it lifts what is under, slows it down, and lets it slide off a wave.
 * A body of weight 1 floats with half of itself above. At 2 it hangs just under the surface, and above that it sinks.
 */
export function lift(w: Water, s: Sea, dt: number, at: Vec, t: number, b: { at: Vec; axes: Vec[]; half: Vec; round: boolean; vel: Vec; mass: number; weight: number }, falls: number, carry: number): { under: number; pulls: Pull[]; top: number } {
  // A round one is felt in its middle. Others are felt at six places, so that they right themselves.
  const tall = Math.max(0.01, b.round ? b.half[1] : b.axes.reduce((n, a, i) => n + Math.abs(a[1]) * b.half[i], 0) * 0.6),
    places: Vec[] = b.round ? [b.at] : b.axes.flatMap((a, i) => [-0.62, 0.62].map((k) => b.at.map((v, c) => v + a[c] * b.half[i] * k) as Vec)),
    share = b.mass / places.length,
    pulls: Pull[] = [];
  let under = 0,
    top = 0;
  for (const p of places) {
    const [y, lx, lz] = surface(w, at, s, t, p[0], p[2]),
      k = Math.max(0, Math.min(1, (y - p[1]) / (2 * tall) + 0.5));
    top += y / places.length;
    if (!k) continue;
    under += k / places.length;
    const up = ((falls * 2 * carry) / b.weight) * k,
      slow = (rate: number, v: number) => -v * (1 - Math.exp(-rate * k * dt));
    pulls.push({ at: p, by: [share * (-lx * falls * 0.8 * k * dt + slow(1, b.vel[0])), share * (up * dt + slow(2.6, b.vel[1])), share * (-lz * falls * 0.8 * k * dt + slow(1, b.vel[2]))] });
  }
  return { under, pulls, top };
}
export function pageOf(w: Water): Float32Array {
  for (let i = 0; i < w.h.length; i++) (w.out[i * 2] = w.h[i]), (w.out[i * 2 + 1] = w.v[i]);
  return w.out;
}
/** Drops as small capsules, drawn out the way they fly. */
export function dropsOf(w: Water, out: Float32Array): number {
  w.drops.forEach((d, i) => {
    const l = Math.hypot(...d.vel) || 1,
      n = d.vel.map((v) => v / l),
      long = Math.min(0.025, l * 0.006);
    out.set([...d.at, d.r, ...d.at.map((v, k) => v + n[k] * long), d.r, ...n, 0, ...n, 0], i * 16);
  });
  return w.drops.length;
}
/** Half of how wide, high and deep a shape is, straight up and down, whichever way it is turned. */
export const upright = (axes: Vec[], half: Vec): Vec => [0, 1, 2].map((c) => axes.reduce((n, a, i) => n + Math.abs(a[c]) * half[i], 0)) as Vec;
