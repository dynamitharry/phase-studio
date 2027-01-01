// The one who sang, in the song. The whole recording is used, with its words and its breaths: it is stretched so that
// every note begins where it should, and lifted to its place in the key one wave at a time. A throat stays as large as
// it was that way, whatever it sings. (Pitch-synchronous overlap-add.) Only numbers in, and numbers out.
import { HOP, degreeOf, pitchOf, type Look, type Tune } from "./listen";
import { between } from "./throat";

type Part = { /** Steps of the scale from the tune. */ up?: number; /** Semitones, on top of that. */ turn?: number; /** How small the throat is. 1 is one's own. */ throat?: number; /** Seconds behind. */ late?: number; /** 0 is left and 1 is right. */ place?: number; level?: number };
export type Manner = { name: string; blurb: string; /** How much of what is beside the note is kept. */ sway: number; /** Neither put in the key nor wholly in time. */ free?: boolean; metal?: boolean; parts: Part[] };
export const manners: Manner[] = [
  { name: "In tune", blurb: "You, on the right notes", sway: 0.35, parts: [{}] },
  { name: "As you sang", blurb: "Every slip and slide of it", sway: 1, free: true, parts: [{}] },
  { name: "Three of you", blurb: "You sing the harmonies too", sway: 0.3, parts: [{}, { up: 2, throat: 1.05, late: 0.014, place: 0.12, level: 0.62 }, { up: -3, throat: 0.95, late: 0.021, place: 0.88, level: 0.66 }] },
  { name: "Mouse", blurb: "Very small, and very quick", sway: 0.35, parts: [{ turn: 12, throat: 1.45 }] },
  { name: "Giant", blurb: "From the bottom of a well", sway: 0.35, parts: [{ turn: -12, throat: 0.72 }] },
  { name: "Robot", blurb: "Never a wrong note", sway: 0, metal: true, parts: [{}] },
];

/** Where in the recording each moment of the loop is: pairs of seconds that belong together. */
function way(sound: Float32Array, rate: number, t: Tune, bpm: number, free: boolean): { from: number[]; to: number[] } {
  const step = 15 / bpm,
    pace = t.bpm / bpm,
    at = t.notes.map((n) => t.sung[n.of].at),
    grid = t.notes.map((n) => n.at * step),
    // How far beside the beat each note was, as the notes around it have it.
    beside = at.map((a, i) => a * pace - grid[i]),
    goal = grid.map((g, i) => {
      if (!free) return g;
      const near = beside.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b);
      return g + Math.max(-0.05, Math.min(0.05, (beside[i] - near[near.length >> 1]) * 0.6));
    }),
    ahead = Math.min(0.3, at[0]),
    from = [at[0] - ahead],
    to = [goal[0] - ahead];
  at.forEach((a, i) => {
    // What is said just before the tone is as quick as it was.
    const lead = i ? Math.min(0.06, (a - at[i - 1]) * 0.4, (goal[i] - goal[i - 1]) * 0.4) : 0;
    if (lead > 0.005) from.push(a - lead), to.push(goal[i] - lead);
    from.push(a), to.push(goal[i]);
  });
  const last = t.notes.at(-1)!.of,
    s = t.sung[last],
    end = Math.min(sound.length / rate, s.at + s.long + 0.4, (t.sung[last + 1]?.at ?? Infinity) - 0.02);
  if (end > s.at) from.push(end), to.push(goal.at(-1)! + (end - s.at) * pace);
  return { from, to };
}
/** The top of every wave, where there is a tone. Each is laid where it is most like the one before. */
function waves(x: Float32Array, rate: number, keyAt: (s: number) => number | undefined): { at: number; long: number }[] {
  const out: { at: number; long: number }[] = [];
  let i = 0;
  const end = x.length - rate * 0.02;
  while (i < end) {
    const key = keyAt(i / rate);
    if (key === undefined) {
      i += rate * 0.003;
      continue;
    }
    const long = rate / (440 * 2 ** ((key - 69) / 12)),
      last = out.at(-1);
    let best = i;
    if (last && i - last.at < long * 1.5) {
      const reach = Math.max(1, Math.round(long * 0.16)),
        half = Math.round(long / 2),
        skip = Math.max(1, Math.round(long / 60)),
        a = Math.round(last.at),
        b = Math.round(i);
      let most = -Infinity;
      for (let d = -reach; d <= reach; d++) {
        let v = 0;
        for (let k = -half; k < half; k += skip) v += (x[a + k] ?? 0) * (x[b + d + k] ?? 0);
        if (v > most) ((most = v), (best = b + d));
      }
    } else {
      let most = 0;
      for (let k = 0; k < long; k++) if (Math.abs(x[Math.round(i) + k] ?? 0) > most) ((most = Math.abs(x[Math.round(i) + k])), (best = Math.round(i) + k));
    }
    out.push({ at: best, long });
    i = best + long;
  }
  return out;
}
/** As loud to the ear whoever it has become, with the few tops that are too high bent and not cut. */
function even(sides: Float32Array[]): Float32Array[] {
  let sum = 0,
    many = 0;
  for (const s of sides) for (const v of s) if (Math.abs(v) > 0.01) ((sum += v * v), many++);
  const by = many ? 0.2 / Math.sqrt(sum / many) : 0;
  for (const s of sides)
    for (let i = 0; i < s.length; i++) {
      const v = Math.abs(s[i] * by);
      s[i] = Math.sign(s[i]) * (v > 0.6 ? 0.6 + 0.32 * Math.tanh((v - 0.6) / 0.32) : v);
    }
  return sides;
}
/** What is sung, exactly as long as the loop. What hangs over the end of it is at the beginning. */
export function perform(sound: Float32Array, rate: number, looks: Look[], t: Tune, manner: Manner = manners[0], bpm = t.bpm): Float32Array[] {
  const total = Math.round(((t.bars * 16 * 15) / bpm) * rate),
    sides = manner.parts.length > 1 ? [new Float32Array(total), new Float32Array(total)] : [new Float32Array(total)];
  if (!t.notes.length) return sides;
  // The rumble of a room and of a hand on the telephone is below every voice.
  const x = new Float32Array(sound.length),
    k = 1 - Math.exp((-2 * Math.PI * 75) / rate);
  let low = 0,
    lower = 0;
  for (let i = 0; i < x.length; i++) {
    low += k * (sound[i] - low);
    const v = sound[i] - low;
    lower += k * (v - lower);
    x[i] = v - lower;
  }
  // A look sees a little way ahead.
  const look = (s: number) => looks[Math.max(0, Math.min(looks.length - 1, Math.round((s - 0.02) / HOP)))],
    tops = waves(x, rate, (s) => look(s)?.key),
    { from, to } = way(x, rate, t, bpm, !!manner.free);
  // Shy notes come forward, and what is only the room steps back.
  const near = looks.map((_, i) => looks.slice(Math.max(0, i - 12), i + 13).reduce((m, l) => Math.max(m, l.loud), 0)),
    lift = near.map((_, i) => {
      const l = near.slice(Math.max(0, i - 6), i + 7),
        m = l.reduce((a, b) => a + b, 0) / l.length;
      return (0.8 / Math.max(0.25, m)) ** 0.7 * Math.min(1, (m / 0.07) ** 1.5);
    });
  // Which note it is on at each look, and where that note belongs.
  const noteAt = new Int32Array(looks.length);
  for (let i = 0, n = 0; i < looks.length; i++) {
    while (n < t.sung.length - 1 && i * HOP >= t.sung[n + 1].at) n++;
    noteAt[i] = n;
  }
  const goals = manner.parts.map((p) => t.sung.map((n) => pitchOf(t.key, degreeOf(t.key, n.key) + (p.up ?? 0)) + (p.turn ?? 0))),
    first = to[0],
    last = Math.min(to.at(-1)!, to[0] + total / rate - 0.01);
  manner.parts.forEach((part, which) => {
    const throat = part.throat ?? 1,
      gains = sides.length > 1 ? [Math.cos(((part.place ?? 0.5) * Math.PI) / 2), Math.sin(((part.place ?? 0.5) * Math.PI) / 2)] : [1],
      late = part.late ?? 0;
    let at = first,
      leg = 0,
      top = 0,
      // Where it is on its way from one note to the next. Nobody is there at once, but for a robot.
      here = NaN;
    while (at < last) {
      while (leg < to.length - 2 && at >= to[leg + 1]) leg++;
      const was = from[leg] + ((at - to[leg]) / (to[leg + 1] - to[leg] || 1)) * (from[leg + 1] - from[leg]),
        i = Math.max(0, Math.min(looks.length - 1, Math.round((was - 0.02) / HOP))),
        key = looks[i]?.key,
        mid = was * rate;
      while (top < tops.length - 1 && Math.abs(tops[top + 1].at - mid) <= Math.abs(tops[top].at - mid)) top++;
      const wave = tops[top],
        tone = key !== undefined && wave && Math.abs(wave.at - mid) < wave.long * 1.2;
      let next = 0.008,
        centre = mid,
        half = 0.008 * rate;
      if (tone) {
        const n = noteAt[i],
          home = t.sung[n].key,
          beside = Math.max(-1.5, Math.min(1.5, key! - t.off - home));
        let pitch = key! - t.off + (part.turn ?? 0);
        if (!manner.free) {
          const goal = goals[which][n];
          here = isNaN(here) || !manner.sway ? goal : here + (goal - here) * 0.28;
          pitch = here + beside * manner.sway;
        }
        next = 1 / (440 * 2 ** ((pitch - 69) / 12));
        centre = wave.at;
        half = wave.long / throat;
      } else here = NaN;
      const edge = Math.min(1, (at - first) / 0.02, (last - at) / 0.05),
        gain = (lift[i] ?? 1) * edge * (part.level ?? 1) * Math.min(1.6, Math.sqrt((next * rate) / half)),
        out = (at + late) * rate,
        begin = Math.ceil(out - half),
        stop = Math.floor(out + half),
        by = tone ? throat : 1;
      for (let o = begin; o <= stop; o++) {
        const v = between(x, centre + (o - out) * by) * (0.5 + 0.5 * Math.cos((Math.PI * (o - out)) / half)) * gain,
          place = ((o % total) + total) % total;
        for (let s = 0; s < sides.length; s++) sides[s][place] += v * gains[s];
      }
      at += next;
    }
  });
  if (manner.metal)
    for (const s of sides) {
      // A short pipe. Twice round, so that what rings over the end rings at the beginning.
      const pipe = Math.round(rate * 0.0061),
        ring = new Float32Array(pipe);
      for (let i = 0; i < total * 2; i++) {
        const v = (s[i % total] ?? 0) + ring[i % pipe] * 0.62;
        ring[i % pipe] = v;
        if (i >= total) s[i - total] = s[i - total] * 0.35 + v * 0.65;
      }
    }
  return even(sides);
}
