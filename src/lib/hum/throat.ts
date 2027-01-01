// What is made of the voice itself: the tune sung in time and in tune, a choir
// of the one who sang, and drums out of a mouth. Only numbers in, and numbers out.
import { HOP, pitchOf, type Beat, type Drum, type Look, type Tune } from "./listen";
import type { Stereo } from "../takes/wav";

/** The sound between two numbers. */
const between = (x: Float32Array, at: number) => {
  const i = Math.floor(at),
    u = at - i,
    [a, b, c, d] = [x[i - 1] ?? 0, x[i] ?? 0, x[i + 1] ?? 0, x[i + 2] ?? 0];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
};
/** As loud as it may be. */
export function levelled<T extends Float32Array[]>(sides: T, top = 0.89): T {
  let most = 0;
  for (const s of sides) for (const v of s) most = Math.max(most, Math.abs(v));
  if (most > 1e-5) for (const s of sides) for (let i = 0; i < s.length; i++) s[i] *= top / most;
  return sides;
}
/** The tune as it was sung, each note moved to its place in the bar and turned to its place in the key.
 *  It is exactly as long as the loop, and what hangs over the end is at the beginning. */
export function inTime(sound: Float32Array, rate: number, t: Tune, bpm = t.bpm): Float32Array {
  const step = (15 / bpm) * rate,
    total = Math.round(t.bars * 16 * step),
    out = new Float32Array(total);
  t.notes.forEach((n, i) => {
    const s = t.sung[n.of],
      was = t.sung[n.of - 1],
      after = t.sung[n.of + 1],
      // The consonant before the tone comes along, and not the end of the note before.
      lead = Math.min(0.07, was ? Math.max(0.006, (s.at - was.at - was.long) * 0.7) : 0.07),
      end = Math.min(s.at + s.long + 0.08, after ? Math.max(s.at + s.long, after.at - 0.012) : Infinity),
      turn = 2 ** ((pitchOf(t.key, n.degree) - (s.key + t.off)) / 12),
      next = t.notes[(i + 1) % t.notes.length],
      gap = ((next.at - n.at + t.bars * 16 - 1) % (t.bars * 16)) + 1,
      many = Math.min(((end - s.at + lead) * rate) / turn, gap * step + lead * rate),
      from = (s.at - lead) * rate,
      to = n.at * step - (lead * rate) / turn,
      a = Math.min(many / 4, 0.006 * rate),
      b = Math.min(many / 3, 0.035 * rate),
      // Shy notes come forward a little.
      gain = (0.55 + 0.45 * n.force) / Math.max(0.3, s.loud);
    for (let k = 0; k < many; k++) {
      const env = Math.min(1, k / a) * Math.min(1, (many - k) / b);
      out[(((Math.round(to) + k) % total) + total) % total] += between(sound, from + k * turn) * env * gain;
    }
  });
  return levelled([out])[0];
}
/** Where the voice stands still the longest: seconds from, seconds to, and the key. */
export function still(looks: Look[], t: Tune): { from: number; to: number; key: number } | undefined {
  let best: { from: number; to: number; key: number; worth: number } | undefined;
  for (const n of t.sung) {
    const a = Math.round(n.at / HOP) + 5,
      b = Math.round((n.at + n.long) / HOP) - 5;
    for (let i = a; i < b; i++) {
      let j = i,
        loud = 0;
      while (j < b && looks[j]?.key !== undefined && Math.abs(looks[j].key! - t.off - n.key) < 0.45 && looks[j].loud > 0.3) loud += looks[j++].loud;
      // Long is good, loud is good, and very high voices sound small when they are played low.
      const worth = Math.min(1.2, (j - i) * HOP) * (loud / (j - i || 1)) * (n.key > 76 ? 0.6 : 1);
      if ((j - i) * HOP >= 0.12 && worth > (best?.worth ?? 0)) best = { from: i * HOP, to: j * HOP, key: n.key + t.off, worth };
      i = Math.max(i, j);
    }
  }
  return best;
}
/** Many of the same person, each a little beside the others and none of them breathing at the same time. It goes round
 *  without a seam. */
export function choir(sound: Float32Array, rate: number, looks: Look[], t: Tune, people = 7): { sound: Stereo; root: number } | undefined {
  const s = still(looks, t);
  if (!s) return;
  let seed = 11;
  const chance = () => (((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % 1e6) / 1e6,
    total = Math.round(rate * 4),
    out: Stereo = [new Float32Array(total), new Float32Array(total)],
    grain = Math.round(Math.min(0.16, (s.to - s.from) * 0.7) * rate),
    hop = grain / 4,
    many = Math.round(total / hop);
  for (let who = 0; who < people; who++) {
    const beside = ((who - (people - 1) / 2) / people) * 0.22,
      place = people > 1 ? who / (people - 1) : 0.5,
      [l, r] = [Math.cos((place * Math.PI) / 2), Math.sin((place * Math.PI) / 2)],
      late = chance() * hop;
    for (let g = 0; g < many; g++) {
      const at = s.from * rate + chance() * Math.max(0, (s.to - s.from) * rate - grain * 1.05),
        here = looks[Math.round((at + grain / 2) / rate / HOP)]?.key ?? s.key,
        // A tremor in the voice is straightened, and everybody has a slow one of their own.
        turn = 2 ** ((s.key - here + beside + 0.05 * Math.sin((2 * Math.PI * (2 + who) * g) / many)) / 12),
        to = Math.round((g * total) / many + late);
      for (let k = 0; k < grain; k++) {
        const v = between(sound, at + k * turn) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / grain)),
          o = (to + k) % total;
        out[0][o] += v * l;
        out[1][o] += v * r;
      }
    }
  }
  return { sound: levelled(out, 0.8), root: s.key };
}
/** The best stroke of each drum, cut out. */
export function strokes(sound: Float32Array, rate: number, beat: Beat): Partial<Record<Drum, Float32Array>> {
  const out: Partial<Record<Drum, Float32Array>> = {};
  for (const drum of ["kick", "snare", "hat"] as const) {
    let best: { i: number; worth: number } | undefined;
    beat.hits.forEach((h, i) => {
      const room = (beat.hits[i + 1]?.at ?? Infinity) - h.at,
        worth = h.loud * Math.min(1, room / 0.16);
      if (h.drum === drum && worth > (best?.worth ?? 0)) best = { i, worth };
    });
    if (!best) continue;
    const h = beat.hits[best.i],
      room = (beat.hits[best.i + 1]?.at ?? Infinity) - h.at - 0.01,
      many = Math.round(Math.max(0.04, Math.min(h.long + 0.05, room, 0.4)) * rate),
      from = Math.round((h.at - 0.003) * rate),
      piece = Float32Array.from({ length: many }, (_, k) => (sound[from + k] ?? 0) * Math.min(1, k / (0.002 * rate)) * Math.min(1, (many - k) / (many * 0.35)));
    out[drum] = levelled([piece], drum === "hat" ? 0.6 : 0.92)[0];
  }
  return out;
}
