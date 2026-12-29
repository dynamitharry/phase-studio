// Arithmetic that is the same in every browser. Adding, multiplying and square roots are,
// but the sine of one browser differs from another in its last digits, and a machine that
// throws things about makes a new rhythm out of the last digits. So Motion Lab has its own.
export const TAU = 6.283185307179586;
const HALF = TAU / 4;

/** Sine of an angle in radians. */
export function sin(x: number): number {
  if (!Number.isFinite(x)) return 0;
  let a = x - Math.floor(x / TAU) * TAU,
    sign = 1;
  if (a > TAU / 2) ((a -= TAU / 2), (sign = -1));
  if (a > HALF) a = TAU / 2 - a;
  const q = a * a;
  return sign * a * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))));
}
export const cos = (x: number) => sin(x + HALF);
/** The angle of a direction, in radians. */
export function atan2(y: number, x: number): number {
  if (!x && !y) return 0;
  const ax = Math.abs(x),
    ay = Math.abs(y);
  let t = Math.min(ax, ay) / Math.max(ax, ay);
  // Halved twice, where the series is short.
  t = t / (1 + Math.sqrt(1 + t * t));
  t = t / (1 + Math.sqrt(1 + t * t));
  const q = t * t;
  let a = 4 * t * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q / 13))))));
  if (ay > ax) a = HALF - a;
  if (x < 0) a = TAU / 2 - a;
  return y < 0 ? -a : a;
}
/** e to the power of x. */
export function exp(x: number): number {
  if (x > 60) x = 60;
  if (x < -60) return 0;
  const n = Math.ceil(Math.abs(x) * 4),
    d = n ? x / 2 ** Math.ceil(Math.log2(n + 1)) : 0;
  let v = 1 + d * (1 + (d / 2) * (1 + (d / 3) * (1 + (d / 4) * (1 + (d / 5) * (1 + (d / 6) * (1 + d / 7))))));
  for (let i = n ? Math.ceil(Math.log2(n + 1)) : 0; i > 0; i--) v *= v;
  return v;
}
export const rad = (degrees: number) => (degrees * TAU) / 360;
export const deg = (radians: number) => (radians * 360) / TAU;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** The rest after division, never below zero. */
export const wrap = (v: number, n = 1) => v - Math.floor(v / n) * n;

/** A name as a number, so that each rule has dice of its own. */
export function named(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** A throw of the dice, 0 to 1: the same for the same three numbers, always. */
export function dice(seed: number, who: number, turn: number): number {
  let x = Math.imul(seed + 1, 668265263) ^ Math.imul(who + 1, 374761393) ^ Math.imul(turn + 1, 1103515245);
  x = Math.imul(x ^ (x >>> 15), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
