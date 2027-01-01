// Where the beats are in a recording, which bars of it go round best, and those
// bars cut out so that every beat is equally long. Only numbers in and out.

/** How often the sound is looked at, in seconds. */
export const LOOK = 0.01;
/** Longer than this nobody cuts up in one go. */
export const MOST = 420;
export type Found = {
  bpm: number;
  /** When each beat falls, in seconds. */
  beats: number[];
  /** Which beat the first whole bar begins on. */
  first: number;
  /** How much happens at every look, between 0 and 1. */
  stir: Float32Array;
  /** The loudest at every look, for the picture. */
  tops: Float32Array;
  /** There was no beat to follow, so the whole sound is taken for even bars. */
  loose: boolean;
};
/** All channels as one. */
export function one(sides: Float32Array[]): Float32Array {
  if (sides.length === 1) return sides[0];
  const out = new Float32Array(sides[0].length);
  for (const s of sides) for (let i = 0; i < out.length; i++) out[i] += s[i] / sides.length;
  return out;
}
const SIZE = 1024;
/** How loud each of 24 bands is, from low to high. */
function bands(rate: number) {
  const cos = new Float32Array(SIZE / 2),
    sin = new Float32Array(SIZE / 2),
    window = new Float32Array(SIZE),
    re = new Float32Array(SIZE),
    im = new Float32Array(SIZE),
    flip = new Uint16Array(SIZE),
    bits = Math.log2(SIZE);
  for (let i = 0; i < SIZE / 2; i++) (cos[i] = Math.cos((2 * Math.PI * i) / SIZE)), (sin[i] = -Math.sin((2 * Math.PI * i) / SIZE));
  for (let i = 0; i < SIZE; i++) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (SIZE - 1));
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    flip[i] = r;
  }
  const edge = Array.from({ length: 25 }, (_, i) => Math.max(i + 1, Math.round((40 * (Math.min(rate * 0.45, 15000) / 40) ** (i / 24) * SIZE) / rate)));
  return (x: Float32Array, from: number, out: Float32Array) => {
    for (let i = 0; i < SIZE; i++) (re[flip[i]] = (x[from + i] ?? 0) * window[i]), (im[i] = 0);
    for (let n = 2; n <= SIZE; n *= 2)
      for (let s = 0; s < SIZE; s += n)
        for (let k = 0, t = 0; k < n / 2; k++, t += SIZE / n) {
          const a = s + k,
            b = a + n / 2,
            r = re[b] * cos[t] - im[b] * sin[t],
            j = re[b] * sin[t] + im[b] * cos[t];
          (re[b] = re[a] - r), (im[b] = im[a] - j), (re[a] += r), (im[a] += j);
        }
    for (let b = 0; b < 24; b++) {
      let e = 0;
      const end = Math.max(edge[b] + 1, edge[b + 1]);
      for (let k = edge[b]; k < end; k++) e += re[k] * re[k] + im[k] * im[k];
      out[b] = Math.log1p(Math.sqrt(e / (end - edge[b])) * 4);
    }
  };
}
/** What begins at every look: all of it, and only what is low. */
export function stirred(x: Float32Array, rate: number) {
  const many = Math.max(0, Math.floor(x.length / rate / LOOK)),
    all = new Float32Array(many),
    low = new Float32Array(many),
    tops = new Float32Array(many),
    look = bands(rate);
  let was = new Float32Array(24),
    is = new Float32Array(24);
  for (let i = 0; i < many; i++) {
    const at = Math.round(i * LOOK * rate),
      end = Math.min(x.length, Math.round((i + 1) * LOOK * rate));
    for (let k = at; k < end; k++) tops[i] = Math.max(tops[i], Math.abs(x[k]));
    look(x, at - (SIZE >> 1), is);
    let a = 0,
      l = 0;
    for (let b = 0; b < 24; b++) {
      const up = Math.max(0, is[b] - was[b]);
      a += up;
      if (b < 6) l += up;
    }
    (all[i] = i ? a : 0), (low[i] = i ? l : 0);
    [was, is] = [is, was];
  }
  // What stands out from the half second around it.
  const clear = (f: Float32Array) => {
    const sum = new Float64Array(many + 1);
    for (let i = 0; i < many; i++) sum[i + 1] = sum[i] + f[i];
    const out = f.map((v, i) => {
      const a = Math.max(0, i - 25),
        b = Math.min(many, i + 26);
      return Math.max(0, v - (sum[b] - sum[a]) / (b - a));
    });
    const top = [...out].sort((a, b) => b - a)[Math.floor(many * 0.01)] || 1;
    return out.map((v) => Math.min(1, v / top));
  };
  return { all: clear(all), low: clear(low), tops };
}
/** How long a beat is, counted in looks. */
function beatLong(all: Float32Array): { long: number; sure: number } {
  // Against what is usual, or noise would be as alike as music.
  const usual = all.reduce((a, b) => a + b, 0) / all.length,
    stir = all.map((v) => v - usual);
  const most = Math.min(stir.length - 1, 480),
    like = new Float64Array(most + 1);
  let self = 0;
  for (const v of stir) self += v * v;
  for (let d = 20; d <= most; d++) {
    let s = 0;
    for (let i = d; i < stir.length; i++) s += stir[i] * stir[i - d];
    like[d] = (s / (stir.length - d)) * (stir.length / (self || 1));
  }
  const at = (d: number) => {
    const i = Math.floor(d);
    return i + 1 > most ? 0 : Math.max(like[i], like[i + 1], like[i - 1] ?? 0);
  };
  let best = { long: 50, score: -1, sure: 0 };
  for (let bpm = 66; bpm <= 180; bpm += 0.5) {
    const d = 60 / bpm / LOOK,
      score = (at(d) + at(d * 2) * 0.8 + at(d * 4) * 0.9 + at(d / 2) * 0.3) * Math.exp(-0.5 * (Math.log2(bpm / 108) / 0.62) ** 2);
    if (score > best.score) best = { long: d, score, sure: Math.max(at(d), at(d * 2)) };
  }
  return best;
}
/** The likeliest way through all beats: on what stands out, and evenly. */
function walked(stir: Float32Array, long: number, tight = 300): number[] {
  const many = stir.length,
    score = new Float64Array(many),
    back = new Int32Array(many).fill(-1),
    near = Math.round(long * 0.6),
    far = Math.round(long * 1.6);
  for (let i = 0; i < many; i++) {
    let best = 0;
    for (let d = near; d <= far && i - d >= 0; d++) {
      const s = score[i - d] - tight * Math.log(d / long) ** 2;
      if (s > best) (best = s), (back[i] = i - d);
    }
    // What lies a look beside still counts, a little less.
    score[i] = best + Math.max(stir[i], 0.7 * Math.max(stir[i - 1] ?? 0, stir[i + 1] ?? 0));
  }
  let i = many - 1;
  for (let k = Math.max(0, many - Math.round(long * 1.2)); k < many; k++) if (score[k] > score[i]) i = k;
  const out: number[] = [];
  for (; i >= 0; i = back[i]) out.unshift(i);
  return out;
}
/** How much the beats have to be moved for every one to begin just before what is struck, in seconds. */
function nudge(x: Float32Array, rate: number, beats: number[]): number {
  const ms = Math.round(rate / 1000),
    loud = (t: number) => {
      const a = Math.round(t * rate);
      let e = 0;
      for (let k = Math.max(0, a); k < a + ms * 5; k++) e += Math.abs(x[k] ?? 0);
      return e;
    };
  let best = { by: 0, rise: -Infinity };
  for (let by = -30; by <= 20; by++) {
    let rise = 0;
    for (const b of beats) rise += Math.max(0, loud(b + by / 1000) - loud(b + by / 1000 - 0.005));
    if (rise > best.rise) best = { by, rise };
  }
  return (best.by - 1) / 1000;
}
/** Even bars over the whole of it, for what has no beat: a voice, a door, rain. */
function even(seconds: number): { bpm: number; beats: number[] } {
  let beats = 4;
  while ((beats * 60) / seconds < 70 && beats < 512) beats *= 2;
  const bpm = (beats * 60) / seconds;
  return { bpm, beats: Array.from({ length: beats + 1 }, (_, i) => (i / beats) * seconds) };
}
export function beatsIn(sound: Float32Array, rate: number, bpm?: number): Found | undefined {
  const x = sound.subarray(0, MOST * rate),
    seconds = x.length / rate;
  let top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  if (seconds < 0.3 || top < 0.003) return;
  const { all: stir, low, tops } = stirred(x, rate),
    found = bpm ? { long: 60 / bpm / LOOK, sure: 1 } : beatLong(stir);
  let places = seconds < 2 || found.sure < 0.26 ? [] : walked(stir, found.long);
  if (places.length < 5) return { ...even(seconds), first: 0, stir, tops, loose: true };
  // The straight line through them says how fast it goes, as long as it goes straight.
  const n = places.length,
    mid = (n - 1) / 2,
    mean = places.reduce((a, b) => a + b, 0) / n,
    slope = places.reduce((s, p, i) => s + (i - mid) * (p - mean), 0) / places.reduce((s, _, i) => s + (i - mid) ** 2, 0),
    off = places.reduce((m, p, i) => Math.max(m, Math.abs(p - (mean + (i - mid) * slope))), 0);
  // A machine does not waver, and looks are coarse. Then the line is truer than what was seen.
  if (off < 2.5) places = places.map((_, i) => mean + (i - mid) * slope);
  const rough = places.map((p) => p * LOOK),
    by = nudge(x, rate, rough),
    beats = rough.map((t) => Math.max(0, t + by)),
    step = slope * LOOK;
  while (beats[0] - step > -0.03) beats.unshift(Math.max(0, beats[0] - step));
  while (beats.at(-1)! + step <= seconds + 0.03) beats.push(Math.min(seconds, beats.at(-1)! + step));
  // The one is where the low comes in.
  const heavy = [0, 1, 2, 3].map((k) => {
    let s = 0,
      many = 0;
    for (let i = k; i < beats.length; i += 4) {
      const p = Math.round(beats[i] / LOOK);
      s += Math.max(low[p] ?? 0, low[p - 1] ?? 0, low[p + 1] ?? 0) + 0.25 * (stir[p] ?? 0);
      many++;
    }
    return s / many;
  });
  const most = Math.max(...heavy),
    // Two that are as heavy as each other: the one it begins with.
    first = heavy.findIndex((v) => v > most * 0.93);
  return { bpm: 60 / step, beats, first, stir, tops, loose: false };
}
/** Where a loop of so many bars is best begun, as a beat. */
export function bestLoop(f: Found, bars: number): number {
  const long = bars * 4,
    last = f.beats.length - 1 - long;
  if (last <= 0) return 0;
  const sum = (from: number, to: number, x: Float32Array) => {
      let s = 0;
      for (let i = Math.round(from / LOOK); i < to / LOOK; i++) s += x[i] ?? 0;
      return s / Math.max(1, (to - from) / LOOK);
    },
    loud = f.beats.slice(0, -1).map((b, i) => sum(b, f.beats[i + 1], f.tops)),
    busy = f.beats.slice(0, -1).map((b, i) => sum(b, f.beats[i + 1], f.stir)),
    top = Math.max(...loud) || 1,
    most = Math.max(...busy) || 1;
  let best = { at: f.first <= last ? f.first : 0, score: -Infinity };
  for (let i = f.first; i <= last; i += 4) {
    const on = loud.slice(i, i + long).map((v) => v / top),
      level = on.reduce((a, b) => a + b, 0) / long,
      // Nobody wants a loop with a hole in it, or one that grows and then begins again.
      hole = Math.min(...on),
      lean = Math.abs(on.slice(0, long / 2).reduce((a, b) => a + b, 0) - on.slice(long / 2).reduce((a, b) => a + b, 0)) / (long / 2),
      score = level + hole * 0.5 + (busy.slice(i, i + long).reduce((a, b) => a + b, 0) / long / most) * 0.6 - lean * 0.8 - (i / f.beats.length) * 0.05;
    if (score > best.score) best = { at: i, score };
  }
  return best.at;
}
/** Between two samples, as round as what is around them. */
function at(x: Float32Array, t: number): number {
  const i = Math.floor(t),
    u = t - i,
    a = x[i - 1] ?? 0,
    b = x[i] ?? 0,
    c = x[i + 1] ?? 0,
    d = x[i + 2] ?? 0;
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
/** The bars from one beat on, every beat as long as the others, and going round without a click. */
export function cut(sides: Float32Array[], rate: number, beats: number[], from: number, bars: number): { sound: Float32Array[]; bpm: number } {
  const marks = beats.slice(from, from + bars * 4 + 1),
    many = marks.length - 1,
    beat = Math.round(((marks[many] - marks[0]) / many) * rate),
    seam = Math.min(Math.round(0.006 * rate), beat >> 3);
  const sound = sides.map((x) => {
    const out = new Float32Array(beat * many);
    for (let b = 0; b < many; b++) {
      const a = marks[b] * rate,
        step = ((marks[b + 1] - marks[b]) * rate) / beat;
      for (let i = 0; i < beat; i++) out[b * beat + i] = at(x, a + i * step);
    }
    // The last of it becomes what came before the first.
    for (let i = 0; i < seam; i++) {
      const u = (i + 1) / seam,
        k = out.length - seam + i,
        before = marks[0] * rate - seam + i;
      out[k] = out[k] * Math.cos((u * Math.PI) / 2) + (before < 0 ? 0 : at(x, before)) * Math.sin((u * Math.PI) / 2);
    }
    return out;
  });
  // As loud as it gets without being cut off, unless there was nearly nothing.
  let top = 0;
  for (const s of sound) for (const v of s) top = Math.max(top, Math.abs(v));
  const up = top > 0.02 ? 0.89 / top : 1;
  for (const s of sound) for (let i = 0; i < s.length; i++) s[i] *= up;
  return { sound, bpm: (60 * rate) / beat };
}
export type Piece = { /** How hard it begins. */ hit: number; loud: number; low: number };
/** What is in each piece of a loop, so that one can stand in for another. */
export function piecesOf(sound: Float32Array, rate: number, many: number): Piece[] {
  const long = sound.length / many,
    out = Array.from({ length: many }, (_, i) => {
      const a = Math.round(i * long),
        b = Math.round(a + long),
        head = Math.min(b, a + Math.round(0.045 * rate));
      let e = 0,
        h = 0,
        before = 0,
        l = 0,
        low = 0;
      const keep = Math.exp((-2 * Math.PI * 130) / rate);
      for (let k = a; k < b; k++) {
        const v = sound[k];
        e += v * v;
        low = low * keep + v * (1 - keep);
        if (k < head) (h += v * v), (l += low * low);
      }
      for (let k = Math.max(0, a - Math.round(0.03 * rate)); k < a; k++) before += sound[k] ** 2;
      return { loud: Math.sqrt(e / (b - a)), hit: Math.max(0, Math.sqrt(h / (head - a)) - (a ? Math.sqrt(before / (0.03 * rate)) : 0)), low: Math.sqrt(l / (head - a)) };
    });
  const top = (k: keyof Piece) => Math.max(...out.map((p) => p[k])) || 1,
    [x, y, z] = [top("hit"), top("loud"), top("low")];
  return out.map((p) => ({ hit: p.hit / x, loud: p.loud / y, low: p.low / z }));
}
