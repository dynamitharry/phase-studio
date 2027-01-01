// Sounds that nobody has recorded, for whoever wants to play at once. They are
// worked out here, so they belong to nobody and nothing has to be fetched.
import { dice } from "../flip/flips";
import { type Pad } from "./kit";

type Made = { name: string; sides: Float32Array[]; pad?: Partial<Pad> };
export type Ready = { name: string; says: string; make: (rate: number) => Made[] };
const TAU = 2 * Math.PI,
  sin = (x: number) => Math.sin(TAU * x),
  hz = (k: number) => 440 * 2 ** ((k - 69) / 12);
/** A sound in one channel, which ends without a click. */
function one(rate: number, long: number, f: (t: number, i: number) => number): Float32Array[] {
  const many = Math.round(long * rate),
    out = Float32Array.from({ length: many }, (_, i) => f(i / rate, i) * Math.min(1, (many - i) / (rate * 0.01)));
  let top = 1e-6;
  for (const v of out) top = Math.max(top, Math.abs(v));
  return [out.map((v) => (v * 0.9) / top)];
}
/** Noise with only what lies about `at` left in it. */
function band(rate: number, seed: number, at: number, narrow: number) {
  const roll = dice(seed);
  let low = 0,
    mid = 0;
  const f = 2 * Math.sin((Math.PI * Math.min(at, rate / 6.5)) / rate);
  return () => {
    low += f * mid;
    const high = roll() * 2 - 1 - low - narrow * mid;
    mid += f * high;
    return { low, mid, high };
  };
}
const kick = (rate: number, to: number, drop: number, long: number, click: number) => {
  let turn = 0;
  return one(rate, long * 2.6, (t) => {
    turn += (to + drop * Math.exp(-t * 38)) / rate;
    return Math.tanh(1.6 * sin(turn) * Math.exp(-t / long * 2.2)) + click * Math.exp(-t * 900) * sin(2400 * t);
  });
};
const snare = (rate: number, note: number, long: number, seed: number) => {
  const n = band(rate, seed, 3400, 0.9);
  return one(rate, long * 2.4, (t) => 0.7 * Math.exp(-t * 24) * (sin(note * t) + 0.5 * sin(note * 1.68 * t)) + n().high * 0.45 * Math.exp((-t / long) * 2.6));
};
const metal = (rate: number, long: number, seed: number) => {
  const n = band(rate, seed, 8200, 0.5),
    tones = [3127, 4211, 5393, 6229, 7541, 8887];
  return one(rate, long * 2.2, (t) => (n().high * 0.6 + tones.reduce((s, f) => s + Math.sign(sin(f * t)), 0) * 0.07) * Math.exp((-t / long) * 2.4));
};
const clap = (rate: number, seed: number) => {
  const n = band(rate, seed, 1500, 0.7);
  return one(rate, 0.4, (t) => n().mid * ([0, 0.011, 0.023].reduce((s, a) => s + (t >= a ? Math.exp(-(t - a) * 190) : 0), 0) + (t > 0.03 ? 0.8 * Math.exp(-(t - 0.03) * 17) : 0)));
};
const tom = (rate: number, note: number) => {
  let turn = 0;
  return one(rate, 0.7, (t) => ((turn += (note * (1 + 0.7 * Math.exp(-t * 22))) / rate), (sin(turn) + 0.2 * sin(turn * 1.5)) * Math.exp(-t * 6.5)));
};
/** Something struck that rings, by how its overtones lie. */
const struck = (rate: number, note: number, parts: [number, number, number][], long: number) => one(rate, long, (t) => parts.reduce((s, [k, loud, fast]) => s + loud * sin(hz(note) * k * t) * Math.exp(-t * fast), 0) * Math.min(1, t / 0.002));
/** A chord on a worn-out tape. */
const stab = (rate: number, notes: number[], long: number, bright: number) =>
  one(rate, long, (t) => {
    const worn = 1 + 0.0025 * sin(5.1 * t);
    return notes.reduce((s, n, i) => {
      let v = 0;
      for (let h = 1; h <= 6; h++) v += (sin(hz(n) * h * (1 + i * 0.0012) * t * worn) / h) * Math.exp(-t * (1.6 + h * bright));
      return s + v;
    }, 0) * Math.min(1, t / 0.004);
  });
/** A throat that says something, with the mouth on its way from one vowel to another. */
const says = (rate: number, note: number, from: number[], to: number[], long: number, glide = 0) => {
  let turn = 0;
  return one(rate, long, (t) => {
    const u = Math.min(1, t / (long * 0.7)),
      f = hz(note + glide * u + 0.25 * sin(5.5 * t) * u);
    turn += f / rate;
    let v = 0;
    for (let h = 1; h * f < 5200; h++) {
      let loud = 0;
      for (let k = 0; k < 3; k++) {
        const at = from[k] + (to[k] - from[k]) * u;
        loud += [1, 0.6, 0.25][k] / (1 + ((h * f - at) / (70 + k * 40)) ** 2);
      }
      v += (loud * sin(h * turn)) / h ** 0.3;
    }
    return v * Math.min(1, t / 0.025) * Math.min(1, (long - t) / (long * 0.35));
  });
};
const AH = [760, 1150, 2600], OO = [330, 800, 2300], EE = [290, 2250, 3000], OH = [480, 880, 2500];
const keys = (root: number): Partial<Pad> => ({ root });

export const kits: Ready[] = [
  {
    name: "Dusty",
    says: "Worn drums, a chord, a voice and a bass",
    make: (r) => [
      { name: "Kick", sides: kick(r, 48, 150, 0.3, 0.3) }, { name: "Snare", sides: snare(r, 186, 0.22, 3) }, { name: "Hat", sides: metal(r, 0.06, 5), pad: { group: "A", level: 0.5 } }, { name: "Open hat", sides: metal(r, 0.42, 6), pad: { group: "A", level: 0.45 } },
      { name: "Clap", sides: clap(r, 8), pad: { level: 0.65 } }, { name: "Rim", sides: struck(r, 86, [[1, 1, 70], [1.72, 0.7, 90]], 0.16), pad: { level: 0.5 } }, { name: "Low tom", sides: tom(r, 92), pad: { level: 0.7 } }, { name: "High tom", sides: tom(r, 148), pad: { level: 0.7 } },
      { name: "Chord", sides: stab(r, [57, 60, 64, 67], 1.6, 1.4), pad: { level: 0.5, root: 57 } }, { name: "Other chord", sides: stab(r, [53, 57, 60, 64], 1.6, 1.4), pad: { level: 0.5, root: 53 } }, { name: "Bass", sides: struck(r, 33, [[1, 1, 1.6], [2, 0.45, 3.5], [3, 0.2, 7]], 1.6), pad: { ...keys(33), way: "held", fade: 0.08, level: 0.85 } }, { name: "Ahh", sides: says(r, 57, OO, AH, 0.9), pad: { ...keys(57), level: 0.55 } },
      { name: "Hey", sides: says(r, 60, EE, AH, 0.34, -3), pad: { level: 0.6 } }, { name: "Ooh", sides: says(r, 64, OH, OO, 0.8), pad: { ...keys(64), level: 0.55 } }, { name: "Glass", sides: struck(r, 81, [[1, 1, 3], [2.76, 0.5, 5], [5.4, 0.3, 9]], 1.4), pad: { ...keys(81), level: 0.4 } }, { name: "Deep", sides: kick(r, 37, 60, 0.9, 0), pad: { level: 0.8 } },
    ],
  },
  {
    name: "Toy box",
    says: "Blips, pots, squeaks and small animals",
    make: (r) => [
      { name: "Boom", sides: kick(r, 62, 260, 0.16, 0.6) }, { name: "Tick", sides: struck(r, 96, [[1, 1, 120], [1.5, 0.5, 140]], 0.1), pad: { level: 0.6 } }, { name: "Pot", sides: struck(r, 67, [[1, 1, 9], [2.32, 0.8, 13], [4.25, 0.5, 20]], 0.7), pad: { level: 0.55 } }, { name: "Lid", sides: struck(r, 74, [[1, 0.6, 6], [2.71, 1, 9], [4.9, 0.7, 12]], 0.9), pad: { level: 0.45 } },
      { name: "Blip", sides: one(r, 0.14, (t) => Math.sign(sin(hz(76) * t)) * Math.exp(-t * 22)), pad: { ...keys(76), level: 0.35 } }, { name: "Zap", sides: one(r, 0.3, (t) => sin(90 / 11 * (1 - Math.exp(-t * 11)) * 9) * Math.exp(-t * 9)), pad: { level: 0.55 } }, { name: "Spring", sides: one(r, 0.6, (t) => sin(320 * t + 5 * sin(17 * t) * Math.exp(-t * 3)) * Math.exp(-t * 6)), pad: { level: 0.5 } }, { name: "Shake", sides: metal(r, 0.09, 12), pad: { level: 0.4 } },
      { name: "Music box", sides: struck(r, 72, [[1, 1, 3.2], [3.93, 0.35, 8], [9.2, 0.12, 20]], 1.5), pad: { ...keys(72), level: 0.55 } }, { name: "Mew", sides: says(r, 76, EE, OO, 0.55, 4), pad: { level: 0.5 } }, { name: "Yip", sides: says(r, 72, OH, EE, 0.16, 7), pad: { level: 0.55 } }, { name: "Moo", sides: says(r, 43, OO, OH, 1.1, -3), pad: { level: 0.7 } },
      { name: "Quack", sides: says(r, 62, [900, 1700, 2500], AH, 0.2, -4), pad: { level: 0.55 } }, { name: "Peep", sides: one(r, 0.16, (t) => sin(2600 * t + 9 * sin(6 * t)) * Math.sin(Math.PI * Math.min(1, t / 0.16))), pad: { level: 0.4 } }, { name: "Choir", sides: says(r, 60, OO, AH, 1.4), pad: { ...keys(60), way: "round", from: 0.3, to: 0.62, attack: 0.05, fade: 0.3, level: 0.45 } }, { name: "Gong", sides: struck(r, 45, [[1, 1, 1.2], [1.48, 0.7, 1.6], [2.31, 0.6, 2.2], [3.6, 0.4, 3.5]], 2.6), pad: { level: 0.6 } },
    ],
  },
];
