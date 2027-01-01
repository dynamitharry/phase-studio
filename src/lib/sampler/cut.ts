// What can be done to a recording: where something is struck in it, its length
// without its pitch, its pitch without its length. Only numbers in and out.
import { one, stirred, LOOK } from "../flip/find";
import { FINE, PADS, STEPS, hit, tidyHits, type Hit } from "./kit";

export type Strike = { /** Seconds. */ at: number; /** How much it stands out, 0 to 1. */ hard: number };
/** Every place where something begins, the faint ones too. */
export function strikesIn(sides: Float32Array[], rate: number): Strike[] {
  const x = one(sides),
    { all: stir, tops } = stirred(x, rate),
    found: Strike[] = [],
    loud = tops.reduce((a, b) => Math.max(a, b), 0);
  if (loud < 1e-4) return [];
  let most = 0;
  for (const v of stir) most = Math.max(most, v);
  for (let i = 0; i < stir.length; i++) {
    let around = 0,
      many = 0,
      top = true;
    for (let k = Math.max(0, i - 12); k <= Math.min(stir.length - 1, i + 12); k++) {
      (around += stir[k]), many++;
      if (Math.abs(k - i) <= 4 && (stir[k] > stir[i] || (stir[k] === stir[i] && k < i))) top = false;
    }
    if (!top || stir[i] < most * 0.04 || stir[i] < (around / many) * 1.35) continue;
    // What rises out of nothing but noise is nothing.
    if (Math.max(...tops.slice(i, i + 6)) < loud * 0.02) continue;
    found.push({ at: begins(x, rate, i * LOOK), hard: stir[i] / (most || 1) });
  }
  // A sound that is there from the very first has not been seen to begin.
  if (!found.length || found[0].at > 0.08) {
    const from = tops.findIndex((v) => v > loud * 0.03);
    if (from >= 0 && from * LOOK < (found[0]?.at ?? Infinity) - 0.05) found.unshift({ at: from < 2 ? 0 : begins(x, rate, from * LOOK), hard: 1 });
  } else if (found[0].at < 0.012 || Math.max(tops[0], tops[1] ?? 0) > loud * 0.1) found[0] = { at: 0, hard: 1 };
  return found.filter((s, i) => !i || s.at - found[i - 1].at > 0.03);
}
/** The very beginning of a stroke that was seen about here: where it is still quiet, on a zero. */
function begins(x: Float32Array, rate: number, near: number): number {
  const ms = Math.max(1, Math.round(rate / 1000)),
    from = Math.max(0, Math.round((near - 0.035) * rate)),
    many = Math.min(75, Math.floor((x.length - from) / ms)),
    e: number[] = [];
  for (let k = 0; k < many; k++) {
    let s = 0;
    for (let i = from + k * ms; i < from + (k + 1) * ms; i++) s += Math.abs(x[i]);
    e.push(s / ms);
  }
  let at = 0,
    rise = -1;
  for (let k = 1; k < many - 4; k++) {
    const r = (e[k] + e[k + 1] + e[k + 2] + e[k + 3]) / 4 - (e[k - 1] + (e[k - 2] ?? e[k - 1])) / 2;
    if (r > rise) (rise = r), (at = k);
  }
  const top = Math.max(...e.slice(at, at + 5));
  while (at > 0 && e[at - 1] > top * 0.12 && e[at - 1] < e[at]) at--;
  let i = from + at * ms;
  for (let k = 0; k < ms * 2 && i - k > 0; k++) if (x[i - k - 1] <= 0 !== x[i - k] <= 0) return (i - k) / rate;
  return i / rate;
}
/** The places to cut at, the plainest first when there are too many of them. */
export function cutsAt(all: Strike[], fine: number, most = PADS): number[] {
  const least = 0.5 * (1 - fine) ** 2;
  return all
    .filter((s, i) => !i || s.hard >= least)
    .map((s, i) => ({ ...s, hard: i ? s.hard : 2 }))
    .sort((a, b) => b.hard - a.hard)
    .slice(0, most)
    .map((s) => s.at)
    .sort((a, b) => a - b);
}
export const evenly = (from: number, to: number, many: number) => Array.from({ length: many }, (_, i) => from + ((to - from) * i) / many);
/** How many bars a loop most likely is, going by the tempo of the song. */
export function barsIn(seconds: number, bpm: number): number {
  const off = (bars: number) => Math.abs(Math.log((bars * 240) / seconds / bpm));
  return [1, 2, 4, 8].reduce((a, b) => (off(b) < off(a) ? b : a));
}
/** The pieces played as they came, each where it was struck. They follow the tempo of the song from there. */
export function asItWas(cuts: number[], from: number, to: number, bars: number, pads: number[]): Hit[] {
  const whole = bars * STEPS,
    at = (s: number) => ((s - from) / (to - from)) * whole;
  return tidyHits(cuts.map((c, i) => hit(at(c), pads[i], 1, Math.max(1 / FINE, at(cuts[i + 1] ?? to) - at(c)))), bars);
}

/** Where the quiet before and after ends, in seconds. */
export function awake(sides: Float32Array[], rate: number): [number, number] {
  const x = one(sides),
    each = Math.max(1, Math.round(rate * 0.005)),
    tops: number[] = [];
  let loud = 0;
  for (let i = 0; i < x.length; i += each) {
    let t = 0;
    for (let k = i; k < Math.min(x.length, i + each); k++) t = Math.max(t, Math.abs(x[k]));
    tops.push(t), (loud = Math.max(loud, t));
  }
  const whole = x.length / rate;
  if (loud < 1e-4) return [0, whole];
  const a = tops.findIndex((t) => t > loud * 0.05),
    b = tops.findLastIndex((t) => t > loud * 0.012);
  return [Math.max(0, (a * each) / rate - 0.006), Math.min(whole, ((b + 1) * each) / rate + 0.02)];
}
/** As loud as it can be, and no louder than that. */
export function raised(sides: Float32Array[], top = 0.95): Float32Array[] {
  let most = 0;
  for (const s of sides) for (const v of s) most = Math.max(most, Math.abs(v));
  return most < 1e-5 ? sides : sides.map((s) => s.map((v) => (v * top) / most));
}
export const portion = (sides: Float32Array[], rate: number, from: number, to: number): Float32Array[] => {
  const a = Math.max(0, Math.round(from * rate)),
    b = Math.min(sides[0].length, Math.max(a + 1, Math.round(to * rate))),
    edge = Math.min(Math.round(rate * 0.002), (b - a) >> 1);
  return sides.map((s) => {
    const out = s.slice(a, b);
    for (let i = 0; i < edge; i++) (a ? (out[i] *= i / edge) : 0), b < s.length && (out[out.length - 1 - i] *= i / edge);
    return out;
  });
};
/**
 * Another length, and the same pitch. Short pieces are laid over each other, and
 * each is moved a little so that its wave goes on where the last one was. Where
 * something is struck a piece is taken just there, so that it stays one stroke.
 */
export function stretched(sides: Float32Array[], rate: number, by: number, strikes: number[] = []): Float32Array[] {
  const many = sides[0].length,
    long = Math.round(many * by);
  if (Math.abs(by - 1) < 1e-4 || many < rate * 0.03) return sides.map((s) => s.slice());
  const size = Math.round(rate * 0.046) & ~1,
    hop = size >> 1,
    seek = Math.round(rate * 0.011),
    thin = Math.max(1, Math.round(rate / 11000)),
    mono = one(sides),
    window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)),
    out = sides.map(() => new Float32Array(long + size)),
    hits = strikes.map((s) => Math.round(s * rate)).sort((a, b) => a - b);
  let was = -hop;
  for (let at = -hop; at < long; at += hop) {
    const ideal = Math.round((at + hop) / by) - hop,
      goes = was + hop;
    let from = ideal;
    // The middle of this piece is where it is heard the most, so a stroke has to come there.
    const strike = hits.find((h) => Math.abs(h * by - (at + hop * 0.5)) <= hop / 2);
    if (strike !== undefined) from = strike - Math.round(strike * by - at);
    else {
      let best = -Infinity;
      for (let d = -seek; d <= seek; d += thin) {
        let ab = 0,
          bb = 1e-9;
        for (let i = 0; i < hop; i += thin) {
          const a = mono[goes + i] ?? 0,
            b = mono[ideal + d + i] ?? 0;
          (ab += a * b), (bb += b * b);
        }
        const like = ab / Math.sqrt(bb);
        if (like > best) (best = like), (from = ideal + d);
      }
    }
    for (let c = 0; c < sides.length; c++) for (let i = 0; i < size; i++) if (at + i >= 0) out[c][at + i] += (sides[c][from + i] ?? 0) * window[i];
    was = from;
  }
  return out.map((s) => s.slice(0, long));
}
/** Another pitch, and the same length. */
export function pitched(sides: Float32Array[], rate: number, semitones: number, strikes: number[] = []): Float32Array[] {
  const by = 2 ** (semitones / 12),
    slow = stretched(sides, rate, by, strikes),
    many = sides[0].length;
  return slow.map((s) =>
    Float32Array.from({ length: many }, (_, i) => {
      const t = i * by,
        k = Math.floor(t),
        u = t - k,
        [a, b, c, d] = [s[k - 1] ?? 0, s[k] ?? 0, s[k + 1] ?? 0, s[k + 2] ?? 0];
      // A curve through four points, which keeps the bright parts.
      return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    }),
  );
}

export type Sort = { /** How much of it is low, and how much is bright. */ low: number; bright: number; /** Seconds until it has nearly died away. */ long: number };
/** What sort of a sound it is, for whoever has to find something for it to do. */
export function sortOf(sides: Float32Array[], rate: number, from = 0, to = Infinity): Sort {
  const x = one(sides).subarray(Math.round(from * rate), Math.min(sides[0].length, Math.round(Math.min(to, from + 2) * rate)));
  let slow = 0,
    quick = 0,
    a = 0,
    b = 0,
    all = 1e-9,
    top = 0;
  const k = 1 - Math.exp((-2 * Math.PI * 180) / rate),
    q = 1 - Math.exp((-2 * Math.PI * 3500) / rate),
    each = Math.round(rate * 0.01),
    loud: number[] = [];
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    (slow += k * (x[i] - slow)), (quick += q * (x[i] - quick));
    (a += slow * slow), (b += (x[i] - quick) ** 2), (all += x[i] * x[i]), (sum += x[i] * x[i]);
    if ((i + 1) % each === 0) loud.push(sum), (top = Math.max(top, sum)), (sum = 0);
  }
  return { low: a / all, bright: b / all, long: ((loud.findLastIndex((v) => v > top * 0.01) + 1) * each) / rate };
}
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A beat for the sounds that are there: the darkest is the kick, the brightest the hat, and the rest answer. */
export function beatFor(sorts: (Sort | undefined)[], bars: number, seed: number): Hit[] {
  const roll = dice(seed),
    pick = <T>(list: T[]) => list[Math.floor(roll() * list.length)],
    left = new Set(sorts.flatMap((s, i) => (s ? [i] : []))),
    take = (worth: (s: Sort) => number, least = -Infinity) => {
      const best = [...left].map((i) => [worth(sorts[i]!), i]).sort((a, b) => b[0] - a[0])[0];
      if (!best || best[0] < least) return;
      left.delete(best[1]);
      return best[1];
    },
    out: Hit[] = [],
    put = (pad: number | undefined, at: number, force: number, long = 1) => pad !== undefined && out.push(hit(at, pad, force, long));
  const kick = take((s) => s.low * 2 - s.bright - Math.max(0, s.long - 0.8)),
    hat = take((s) => s.bright * 2 - s.low - s.long, 0.1),
    snare = take((s) => 1 - Math.abs(s.bright - 0.35) - s.low - Math.max(0, s.long - 0.5)),
    clap = take((s) => s.bright - s.low - s.long, 0.05),
    rest = [...left].sort(() => roll() - 0.5).slice(0, 5);
  const low = pick([[0, 10], [0, 7, 10], [0, 6, 10], [0, 3, 10], [0, 8], [0, 4, 8, 12], [0, 6, 8, 14]]),
    back = pick([[4, 12], [4, 12], [4, 12, 15], [8], [4, 11]]),
    beat = pick([2, 2, 1, 4]),
    // What answers says something, and says it again.
    says = rest.map(() => Array.from({ length: 1 + Math.floor(roll() * 3) }, () => pick([2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 0]))),
    when = rest.map(() => (bars > 1 && roll() < 0.5 ? Math.floor(roll() * 2) : -1));
  for (let bar = 0; bar < bars; bar++) {
    const on = bar * STEPS,
      last = bar === bars - 1;
    for (const t of low) put(kick, on + t, t ? 0.85 : 1);
    if (last && roll() < 0.6) put(kick, on + pick([13, 14, 15]), 0.7);
    for (const t of back) put(snare, on + t, t % 4 ? 0.55 : 1);
    if (clap !== undefined) put(clap, on + 12, 0.7);
    for (let t = 0; t < STEPS; t += beat) put(hat, on + t, t % 4 === 0 ? 0.9 : t % 2 ? 0.45 : 0.65);
    rest.forEach((pad, i) => (when[i] < 0 || when[i] === bar % 2) && says[i].forEach((t) => put(pad, on + t, 0.6 + roll() * 0.3, 2)));
  }
  return tidyHits(out, bars);
}
