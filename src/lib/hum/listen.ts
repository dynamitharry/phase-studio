// What somebody hummed, as numbers: how high, how loud, where each note begins,
// in which tempo and in which key. Nothing here knows of a browser, so all of
// it can be tested by itself, and nothing that is heard leaves the computer.
import { modes, roots, type Key } from "../patch/graph";

/** Seconds between two looks at the voice. */
export const HOP = 0.01;
const LOW = 65,
  HIGH = 2000;
/** One look: seconds, the pitch as a key with decimals or nothing, and how loud, 0 to 1. */
export type Look = { at: number; key?: number; loud: number };
/** One note as it was sung. */
export type Sung = { at: number; long: number; key: number; loud: number };
/** One note on the grid, in sixteenths from the beginning of the loop. */
export type Placed = { at: number; long: number; degree: number; force: number; /** The note it was. */ of: number };
export type Tune = {
  /** Where its one is in the recording, in seconds. */
  from?: number;
  bpm: number;
  key: Key;
  bars: number;
  /** How far the voice was from a piano, in semitones. */
  off: number;
  notes: Placed[];
  sung: Sung[];
  /** It went on for longer than there is room for. */
  more: boolean;
};
export const keyOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

// --- how high -----------------------------------------------------------------
/** What makes the sound thinner: how many numbers become one, and how much each around it weighs. */
function sieve(rate: number) {
  const step = Math.max(1, Math.round(rate / 12000)),
    half = step === 1 ? 0 : step * 4,
    taps = Float32Array.from({ length: half * 2 + 1 }, (_, i) => {
      const t = (i - half) / step;
      return (t ? Math.sin(Math.PI * t * 0.9) / (Math.PI * t * 0.9) : 1) * (0.5 + 0.5 * Math.cos((Math.PI * (i - half)) / (half + 1)));
    }),
    sum = taps.reduce((a, b) => a + b, 0);
  return { step, half, at: (x: Float32Array, i: number) => { let v = 0; for (let j = 0, from = i - half; j < taps.length; j++) v += (x[from + j] ?? 0) * taps[j]; return v / sum; } };
}
/** The sound with fewer numbers a second, and nothing left in it that they cannot hold. */
export function thinner(x: Float32Array, rate: number): { x: Float32Array; rate: number } {
  const s = sieve(rate);
  return s.step === 1 ? { x, rate } : { x: Float32Array.from({ length: Math.floor(x.length / s.step) }, (_, i) => s.at(x, i * s.step)), rate: rate / s.step };
}
type Guess = { key: number; cost: number };
const WIDE = 0.034;
/** Every pitch that this moment could have, and how unlikely each of them is. (YIN, with more than one answer.) */
function guesses(x: Float32Array, from: number, rate: number): Guess[] {
  const many = Math.round(WIDE * rate),
    most = Math.min(Math.ceil(rate / LOW), x.length - from - many - 1),
    least = Math.max(2, Math.floor(rate / HIGH)),
    d = new Float32Array(Math.max(0, most + 1));
  let sum = 0;
  for (let lag = 1; lag <= most; lag++) {
    let s = 0;
    for (let i = from, end = from + many; i < end; i++) {
      const v = x[i] - x[i + lag];
      s += v * v;
    }
    sum += s;
    d[lag] = sum ? (s * lag) / sum : 1;
  }
  const out: Guess[] = [];
  for (let lag = least; lag < most; lag++)
    if (d[lag] < 0.45 && d[lag] <= d[lag - 1] && d[lag] < d[lag + 1]) {
      const a = d[lag - 1],
        b = d[lag],
        c = d[lag + 1],
        fine = lag + (a - c) / (2 * (a - 2 * b + c) || 1);
      // Whatever repeats itself does so at twice the length too. The shorter one is the note.
      out.push({ key: keyOf(rate / fine), cost: Math.max(0, b) + 0.06 * Math.log2(fine / least) });
    }
  return out.sort((a, b) => a.cost - b.cost).slice(0, 5);
}
function loudAt(x: Float32Array, from: number, many: number) {
  let s = 0;
  for (let i = Math.max(0, from); i < from + many && i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / many);
}
const middle = (list: number[], u = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * u))] ?? 0;
/** One who listens on. What is heard is added as it comes, and the line can be asked for at any time. It is the same
 *  line, and so the same notes, as when all of it is given at once. */
export function follower(rate: number) {
  const s = sieve(rate),
    r = rate / s.step,
    hop = r * HOP,
    span = Math.round(WIDE * r),
    ahead = span + Math.ceil(r / LOW) + 2,
    loud: number[] = [],
    found: (Guess[] | undefined)[] = [];
  let raw = new Float32Array(0),
    /** How many have been let go at the beginning of `raw`. */
    gone = 0,
    x = new Float32Array(1 << 15),
    many = 0;
  const thin = (to: number) => {
      if (to > x.length) {
        const more = new Float32Array(Math.max(to, x.length * 2));
        more.set(x), (x = more);
      }
      for (; many < to; many++) x[many] = s.at(raw, many * s.step - gone);
    },
    look = (to: number) => {
      const all = x.subarray(0, many);
      for (let i = loud.length; i < to; i++) {
        loud.push(loudAt(all, Math.round(i * hop) - (span >> 2), span));
        found.push(loud[i] < 0.0015 ? undefined : guesses(all, Math.round(i * hop), r));
      }
    };
  return {
    add(piece: Float32Array) {
      const keep = Math.max(0, Math.min(raw.length, many * s.step - s.half - gone)),
        next = new Float32Array(raw.length - keep + piece.length);
      next.set(raw.subarray(keep)), next.set(piece, raw.length - keep);
      (raw = next), (gone += keep);
      thin(Math.max(many, Math.floor((gone + raw.length - s.half - 1) / s.step)));
      look(Math.max(loud.length, Math.floor((many - ahead) / hop)));
    },
    /** Nothing more comes. */
    end() {
      thin(Math.max(many, Math.floor((gone + raw.length) / s.step)));
      look(Math.floor(many / hop));
    },
    /** How many looks there are so far. */
    get many() { return loud.length; },
    /** How loud it has been where it was loud, as it came. */
    get top() { return middle(loud, 0.95); },
    /** The likeliest way through all the guesses, from one look and on. Silence is one of them. */
    looks(since = 0): Look[] {
      const top = middle(loud, 0.95),
        gate = Math.max(0.0015, Math.min(top * 0.25, Math.max(top * 0.035, middle(loud, 0.08) * 2.2))),
        SILENT = 0.5,
        TURN = 0.12;
      type Step = Guess & { back: number; total: number };
      const steps: Step[][] = [];
      let before: Step[] = [{ key: NaN, cost: 0, back: -1, total: 0 }];
      for (let i = since; i < loud.length; i++) {
        const quiet = loud[i] < gate,
          list: Guess[] = [{ key: NaN, cost: quiet ? 0 : SILENT }, ...(quiet ? [] : (found[i] ?? []))];
        const here = list.map((g) => {
          let back = 0,
            total = Infinity;
          before.forEach((b, k) => {
            const was = isNaN(b.key),
              is = isNaN(g.key),
              t = b.total + (was && is ? 0 : was || is ? TURN : Math.min(0.9, 0.11 * Math.abs(b.key - g.key)));
            if (t < total) ((total = t), (back = k));
          });
          return { ...g, back, total: total + g.cost };
        });
        steps.push((before = here));
      }
      const out: Look[] = [];
      let k = before.reduce((m, s, i) => (s.total < before[m].total ? i : m), 0);
      for (let i = steps.length - 1; i >= 0; i--) {
        const s = steps[i][k];
        out[i] = { at: (since + i) * HOP, loud: Math.min(1, loud[since + i] / (top || 1)), ...(isNaN(s.key) ? {} : { key: s.key }) };
        k = s.back;
      }
      return out;
    },
  };
}
/** The whole line, with the jumps to another octave that nobody sang taken out of it. */
export function follow(sound: Float32Array, rate: number): Look[] {
  const f = follower(rate);
  f.add(sound), f.end();
  return f.looks();
}
/** What is known while somebody still sings: the line so far, and the notes in it. Nothing that has been sung is
 *  taken away again, and the newest note grows for as long as it is held. */
export function hearer(rate: number) {
  const f = follower(rate);
  let line: Look[] = [],
    notes: Sung[] = [],
    off = 0,
    from = 0;
  return {
    add: f.add,
    get line() { return line; },
    get notes() { return notes; },
    /** How far from a piano the voice is, as far as is known. */
    get off() { return off; },
    get top() { return f.top; },
    /** Look again at what is new. */
    hear() {
      const fresh = f.looks(from);
      line = [...line.slice(0, from), ...fresh];
      off = astray(line);
      notes = [...notes.filter((n) => n.at < from * HOP - 1e-6), ...notesIn(fresh, off)];
      // What lies behind a silence of a quarter of a second is settled, and is not asked for again.
      let quiet = 0;
      for (let i = fresh.length - 1; i > 0; i--) {
        if (fresh[i].key !== undefined) { quiet = 0; continue; }
        if (++quiet >= 25 && fresh.length - i > 60) { from += i + 12; break; }
      }
      // Whoever never breathes is not listened to from the beginning each time.
      if (fresh.length > 1200 && notes.length > 2) from = Math.round(notes.at(-2)!.at / HOP);
    },
    /** The tone right now, if there is one. */
    get now() { const l = line.at(-1); return l?.key === undefined ? undefined : l.key; },
  };
}

// --- which notes ---------------------------------------------------------------
/** How far from a piano the voice stands as a whole, -0.5 to 0.5. */
export function astray(looks: Look[]): number {
  let a = 0,
    b = 0;
  looks.forEach((l, i) => {
    const was = looks[i - 3]?.key;
    // Only where it stands still. A slide is on its way through everything.
    if (l.key === undefined || was === undefined || Math.abs(was - l.key) > 0.12) return;
    a += Math.cos(l.key * 2 * Math.PI) * l.loud;
    b += Math.sin(l.key * 2 * Math.PI) * l.loud;
  });
  return a || b ? Math.atan2(b, a) / (2 * Math.PI) : 0;
}
/** From a line to notes: where it stays, where it moves on, and where the same note is sung again. */
export function notesIn(looks: Look[], off = astray(looks)): Sung[] {
  const heard = looks.flatMap((l) => (l.key === undefined ? [] : [l.key - off]));
  if (!heard.length) return [];
  const low = Math.floor(Math.min(...heard)) - 1,
    many = Math.ceil(Math.max(...heard)) + 2 - low;
  const out: Sung[] = [];
  /** One breath, divided where it goes to another note. */
  const breath = (from: number, to: number) => {
    const MOVE = 5;
    let cost = new Float64Array(many);
    const backs: Int16Array[] = [];
    for (let i = from; i < to; i++) {
      const key = looks[i].key! - off - low,
        next = new Float64Array(many),
        back = new Int16Array(many);
      let best = 0;
      for (let s = 1; s < many; s++) if (cost[s] < cost[best]) best = s;
      for (let s = 0; s < many; s++) {
        const stay = cost[s] <= cost[best] + MOVE;
        back[s] = stay ? s : best;
        next[s] = (stay ? cost[s] : cost[best] + MOVE) + Math.min(2.5, (key - s) ** 2);
      }
      backs.push(back), (cost = next);
    }
    let s = cost.indexOf(Math.min(...cost));
    const way: number[] = [];
    for (let i = backs.length - 1; i >= 0; i--) ((way[i] = s), (s = backs[i][s]));
    // The same note again: the voice sinks and comes back.
    const again = new Set<number>();
    for (let i = from + 6; i < to - 5; i++) {
      const here = looks[i].loud;
      if (looks.slice(i - 4, i + 5).some((l) => l.loud < here)) continue;
      const left = Math.max(...looks.slice(Math.max(from, i - 14), i).map((l) => l.loud)),
        right = Math.max(...looks.slice(i + 1, Math.min(to, i + 15)).map((l) => l.loud));
      if (here < left * 0.62 && here < right * 0.62) (again.add(i), (i += 8));
    }
    let start = from;
    for (let i = from + 1; i <= to; i++)
      if (i === to || way[i - from] !== way[i - 1 - from] || again.has(i)) {
        const part = looks.slice(start, i);
        out.push({ at: looks[start].at, long: (i - start) * HOP, key: way[start - from] + low, loud: middle(part.map((l) => l.loud), 0.8) });
        start = i;
      }
  };
  for (let i = 0; i < looks.length; ) {
    if (looks[i].key === undefined) {
      i++;
      continue;
    }
    let to = i;
    while (to < looks.length && looks[to].key !== undefined) to++;
    breath(i, to), (i = to);
  }
  // What is too short to be a note belongs to the one it leads to, or to the one it came from.
  const kept: Sung[] = [];
  for (let i = 0; i < out.length; i++) {
    const n = out[i],
      next = out[i + 1],
      last = kept.at(-1);
    if (n.long >= 0.085) {
      if (last && last.key === n.key && n.at - (last.at + last.long) < 0.035 && n.loud > 0.1 && last.long < 0.085) last.long = n.at + n.long - last.at;
      else kept.push({ ...n });
    } else if (next && next.at - (n.at + n.long) < 0.02) out[i + 1] = { ...next, at: n.at, long: next.long + n.long };
    else if (last && n.at - (last.at + last.long) < 0.02) last.long += n.long;
  }
  return kept.filter((n) => n.long >= 0.085 && n.loud > 0.08);
}

// --- in which tempo --------------------------------------------------------------
const SLACK = 0.032;
/** How well these beginnings stand on sixteenths of this length, if the tempo may lean a little on the way.
 *  A perfect fit is 1, and no better than chance is 0. */
function walk(at: number[], weight: number[], long: number) {
  let here = long,
    ref = at[0],
    place = 0,
    fit = 0,
    sum = 0;
  const places = [0];
  for (let i = 1; i < at.length; i++) {
    const n = Math.round((at[i] - ref) / here),
      miss = at[i] - ref - n * here;
    place += n;
    places.push(place);
    fit += weight[i] * Math.exp(-((miss / SLACK) ** 2));
    sum += weight[i];
    if (n) {
      ref += n * here + miss * 0.55;
      here = Math.max(long * 0.93, Math.min(long * 1.07, here + (miss * 0.12) / Math.min(n, 8)));
    }
  }
  const chance = Math.min(0.97, (SLACK * Math.sqrt(Math.PI)) / long);
  return { places, fit: (fit / (sum || 1) - chance) / (1 - chance) };
}
/** Beats in a minute, and the sixteenth that each beginning stands on. Of two tempos that are as good, the one
 *  that is nearest to `near` is taken. */
export function timeOf(at: number[], weight: number[] = at.map(() => 1), near?: number): { bpm: number; places: number[]; fit: number } {
  if (at.length < 2) return { bpm: near ?? 96, places: at.map(() => 0), fit: 0 };
  let best = { bpm: near ?? 96, places: at.map(() => 0), fit: -Infinity };
  const tries = Array.from({ length: 221 }, (_, i) => 60 + i / 2);
  for (const bpm of tries) {
    const long = 15 / bpm,
      w = walk(at, weight, long),
      // A tune that only uses every other sixteenth is a tune at half the speed.
      steps = w.places.slice(1).map((p, i) => p - w.places[i]),
      share = (by: number) => steps.filter((s) => s % by === 0).length / steps.length,
      crowd = steps.filter((s) => s === 0).length / steps.length,
      usual = Math.exp(-((Math.log2(bpm / (near ?? 104)) / (near ? 0.45 : 0.75)) ** 2)),
      score = w.fit * (0.55 + 0.25 * share(2) + 0.2 * share(4)) * (0.55 + 0.45 * usual) - crowd;
    if (score > best.fit) best = { bpm, places: w.places, fit: score };
  }
  if (best.places.at(-1)) {
    // Not the tempo that was guessed, but the one that the whole of it took.
    const n = at.length,
      mx = best.places.reduce((a, b) => a + b, 0) / n,
      my = at.reduce((a, b) => a + b, 0) / n,
      slope = best.places.reduce((s, p, i) => s + (p - mx) * (at[i] - my), 0) / (best.places.reduce((s, p) => s + (p - mx) ** 2, 0) || 1);
    if (slope > 0) best.bpm = Math.max(50, Math.min(190, Math.round(15 / slope)));
  }
  return best;
}
/** How much each sixteenth of a bar weighs. */
export const WEIGHT = [1, 0.1, 0.3, 0.1, 0.6, 0.1, 0.3, 0.15, 0.8, 0.1, 0.3, 0.1, 0.6, 0.1, 0.3, 0.15];
/** Which sixteenth of a bar the first note stands on. Most tunes begin on the one, and some just before it. */
function upbeat(places: number[], weight: number[]): number {
  let best = 0,
    most = -Infinity;
  for (let shift = 0; shift < 16; shift += 2) {
    const score = places.reduce((s, p, i) => s + weight[i] * WEIGHT[(p + shift) % 16], 0) / (weight.reduce((a, b) => a + b, 0) || 1) + (shift === 0 ? 0.16 : shift % 4 === 0 ? 0 : -0.04);
    if (score > most + 1e-9) ((most = score), (best = shift));
  }
  return best;
}

// --- in which key ------------------------------------------------------------------
// How much each step belongs in a key. (Krumhansl and Kessler.)
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const like = (a: number[], b: number[]) => {
  const m = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length,
    [p, q] = [m(a), m(b)];
  let ab = 0,
    aa = 0,
    bb = 0;
  a.forEach((x, i) => ((ab += (x - p) * (b[i] - q)), (aa += (x - p) ** 2), (bb += (b[i] - q) ** 2)));
  return ab / Math.sqrt(aa * bb || 1);
};
export function keyIn(notes: { key: number; long: number }[]): Key {
  const bins = Array(12).fill(0),
    of = (k: number) => ((Math.round(k) % 12) + 12) % 12;
  for (const n of notes) bins[of(n.key)] += Math.min(1.2, n.long) + 0.08;
  const first = notes[0] && of(notes[0].key),
    last = notes.at(-1) && of(notes.at(-1)!.key);
  let best: Key = { root: "C", mode: "major" },
    most = -Infinity;
  for (let r = 0; r < 12; r++)
    for (const [mode, shape] of [["major", MAJOR], ["minor", MINOR]] as const) {
      const turned = bins.map((_, i) => bins[(i + r) % 12]),
        inside = modes[mode].reduce((s, i) => s + turned[i], 0) / (bins.reduce((a, b) => a + b, 0) || 1),
        score = like(turned, shape) + inside * 0.9 + (last === r ? 0.15 : 0) + (first === r ? 0.08 : 0);
      if (score > most) ((most = score), (best = { root: roots[r], mode }));
    }
  return best;
}
/** The step of the scale that is nearest, counted from the root in octave 4. */
export function degreeOf(key: Key, pitch: number): number {
  const scale = modes[key.mode],
    from = Math.round(pitch) - 60 - roots.indexOf(key.root),
    turn = Math.floor(from / 12),
    rest = from - turn * 12;
  let best = 0;
  for (let i = 0; i <= scale.length; i++) {
    const at = (k: number) => scale[k] ?? 12;
    if (Math.abs(at(i) - rest) < Math.abs(at(best) - rest)) best = i;
  }
  return turn * scale.length + best;
}
export const pitchOf = (key: Key, degree: number) => {
  const scale = modes[key.mode],
    turn = Math.floor(degree / scale.length);
  return 60 + roots.indexOf(key.root) + 12 * turn + scale[degree - turn * scale.length];
};

// --- all of it -----------------------------------------------------------------------
/** The longest song there is room for, in bars. */
export const MOST = 32;
const fits = (steps: number) => [1, 2, 4, 8, 12, 16, 24, MOST].find((b) => b * 16 >= steps) ?? MOST;
/** Notes on a grid, in a key. What is known already can be said. */
export function arrangeTune(sung: Sung[], off: number, known: { bpm?: number; key?: Key } = {}): Tune {
  const weight = sung.map((n) => Math.min(0.8, n.long) * (0.5 + 0.5 * n.loud)),
    time = timeOf(sung.map((n) => n.at), weight, known.bpm),
    key = known.key ?? keyIn(sung),
    shift = upbeat(time.places, weight),
    step = 15 / time.bpm;
  // The last beginning says how long it is. A note that is held past the end is cut there.
  const last = (time.places.at(-1) ?? 0) + shift,
    bars = fits(last + 1),
    notes: Placed[] = [];
  sung.forEach((n, i) => {
    const at = time.places[i] + shift;
    if (at >= bars * 16) return;
    const next = time.places[i + 1] === undefined ? bars * 16 : time.places[i + 1] + shift,
      long = Math.max(1, Math.min(next - at, Math.round(n.long / step))),
      was = notes.at(-1);
    // Two on the same place: the longer one is the note, and the other an ornament.
    if (was && was.at === at) {
      if (sung[was.of].long >= n.long) return;
      notes.pop();
    }
    // A short breath before the next note is not a rest.
    notes.push({ at, long: next - at - long === 1 && long > 1 ? long + 1 : long, degree: degreeOf(key, n.key), force: +Math.max(0.45, Math.min(1, 0.4 + n.loud * 0.6)).toFixed(2), of: i });
  });
  return { bpm: time.bpm, key, bars, off, notes, sung, more: last >= MOST * 16, ...(sung.length ? { from: sung[0].at - shift * step } : {}) };
}
export function tuneOf(sound: Float32Array, rate: number, known: { bpm?: number; key?: Key } = {}): { looks: Look[]; tune?: Tune } {
  const looks = follow(sound, rate),
    off = astray(looks),
    sung = notesIn(looks, off);
  return { looks, ...(sung.length >= 3 ? { tune: arrangeTune(sung, off, known) } : {}) };
}

/** A second melody for the same song, as a chorus is to a verse. It is put in the key of the first, as near to where it
 *  was sung as it can be, and is as long as fits with the first when both go round. */
export function besides(t: Tune, first: Tune): Tune {
  const inside = (turn: number) => t.sung.reduce((s, n) => s + n.long * (Math.abs(pitchOf(first.key, degreeOf(first.key, n.key + turn)) - n.key - turn) < 0.5 ? 1 : 0), 0) / (t.sung.reduce((s, n) => s + n.long, 0) || 1);
  let turn = 0;
  for (const k of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) if (inside(k) - Math.abs(k) * 0.015 > inside(turn) - Math.abs(turn) * 0.015 + 0.08) turn = k;
  const sung = t.sung.map((n) => ({ ...n, key: n.key + turn })),
    own = arrangeTune(sung, t.off - turn, { bpm: first.bpm, key: first.key }),
    bars = [1, 2, 4, 8, 12, 16, 24, MOST].find((b) => b >= own.bars && (b % first.bars === 0 || first.bars % b === 0)) ?? first.bars;
  return { ...own, bars, notes: own.notes.filter((n) => n.at < bars * 16).map((n) => ({ ...n, long: Math.min(n.long, bars * 16 - n.at) })), more: own.more || own.bars > bars };
}

// --- a beat made with the mouth ----------------------------------------------------------
export const DRUMS = ["kick", "snare", "hat"] as const;
export type Drum = (typeof DRUMS)[number];
export type Hit = { at: number; loud: number; drum: Drum; /** Seconds until it has died away. */ long: number };
export type Beat = { bpm: number; bars: number; rows: Record<Drum, number[]>; hits: (Hit & { place: number })[] };
/** A plain filter that lets through what is below, run twice. */
function below(x: Float32Array, rate: number, hz: number) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / rate),
    out = new Float32Array(x.length);
  let a = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) ((a += k * (x[i] - a)), (b += k * (a - b)), (out[i] = b));
  return out;
}
/** Every stroke, and which drum it is most like. "Boots and cats" is enough. */
export function hitsIn(sound: Float32Array, rate: number): Hit[] {
  const hop = Math.round(rate * 0.004),
    many = Math.floor(sound.length / hop),
    deep = below(sound, rate, 320),
    mid = below(sound, rate, 3600),
    energy = (x: (i: number) => number) => {
      const out = new Float32Array(many);
      for (let k = 0; k < many; k++) {
        let s = 0;
        for (let i = k * hop; i < (k + 1) * hop; i++) s += x(i) ** 2;
        out[k] = Math.sqrt(s / hop);
      }
      return out;
    },
    all = energy((i) => sound[i]),
    low = energy((i) => deep[i]),
    high = energy((i) => sound[i] - mid[i]),
    top = middle([...all], 0.985) || 1e-9,
    floor = Math.max(top * 0.06, middle([...all], 0.3) * 1.6, 0.0012);
  const rise = Float32Array.from({ length: many }, (_, k) => {
    const was = Math.max(all[k - 3] ?? 0, all[k - 4] ?? 0, all[k - 5] ?? 0, floor * 0.5);
    return all[k] > floor ? Math.log(all[k] / was) : 0;
  });
  const out: Hit[] = [];
  let quiet = 0;
  for (let k = 0; k < many; k++) {
    if (k < quiet || rise[k] < 0.75) continue;
    // The top of this stroke, within the next 40 ms.
    let peak = k;
    for (let j = k; j < k + 10 && j < many; j++) if (all[j] > all[peak]) peak = j;
    let end = peak;
    while (end < many && end < peak + 90 && all[end] > all[peak] * 0.12) end++;
    const sum = (x: Float32Array) => { let s = 0; for (let j = k; j < Math.min(many, k + 22); j++) s += x[j] ** 2; return s; },
      e = sum(all) || 1e-12,
      bass = sum(low) / e,
      hiss = sum(high) / e;
    out.push({ at: (k * hop) / rate, loud: Math.min(1, all[peak] / top), drum: bass > 0.42 ? "kick" : hiss > 0.62 && all[peak] < top * 0.9 ? "hat" : hiss > 0.8 ? "hat" : "snare", long: ((end - k) * hop) / rate });
    quiet = k + 20;
  }
  return out;
}
/** Somebody who sings and beats in the same breath. Strokes are what is struck where nobody sings. Nothing comes back
 *  unless it is clearly a beat, for everybody who sings also breathes and says "t". */
export function apart(all: Sung[], hits: Hit[]): { sung: Sung[]; hits: Hit[] } | undefined {
  const held = all.filter((n) => n.long >= 0.2),
    free = hits.filter((h) => h.loud > 0.12 && !held.some((n) => h.at > n.at - 0.12 && h.at < n.at + n.long + 0.02)),
    // A kick out of a mouth has a tone too, and so it was taken for a short note.
    struck = (n: Sung) => n.long < 0.2 && free.some((h) => Math.abs(h.at - n.at) < 0.06),
    sung = all.filter((n) => !struck(n)),
    bare = free.filter((h) => !all.some((n) => h.at > n.at - 0.06 && h.at < n.at + n.long && !struck(n)));
  const kinds = new Set(bare.map((h) => h.drum));
  if (sung.length < 3 || bare.length < 4 || kinds.size < 2 || !kinds.has("kick") || !kinds.has("snare")) return;
  return { sung, hits: bare };
}
/** A recording without some of the strokes in it. */
export function without(sound: Float32Array, rate: number, hits: Hit[]): Float32Array {
  const out = sound.slice(),
    edge = Math.round(0.006 * rate);
  for (const h of hits) {
    const a = Math.round((h.at - 0.012) * rate),
      b = Math.round((h.at + Math.min(0.3, h.long + 0.06)) * rate);
    for (let i = Math.max(0, a); i < b && i < out.length; i++) out[i] *= Math.max(0, 1 - Math.min(i - a, b - i) / edge);
  }
  return out;
}
/** The strokes as a bar or two on a grid. What comes back in most of the bars is the beat. */
export function beatOf(sound: Float32Array, rate: number, bpm?: number): Beat | undefined {
  return beatFrom(hitsIn(sound, rate), bpm);
}
/** `from` is where a bar begins, when a tune in the same recording has already said so. */
export function beatFrom(hits: Hit[], bpm?: number, from?: number): Beat | undefined {
  if (hits.length < 3) return;
  const weight = hits.map((h) => (h.drum === "kick" ? 1 : h.drum === "snare" ? 0.9 : 0.5) * h.loud),
    step = 15 / (bpm || 100),
    time = from === undefined ? timeOf(hits.map((h) => h.at), weight, bpm) : { bpm: bpm!, places: hits.map((h) => Math.round((h.at - from) / step)) };
  // What was struck before the tune began belongs to the bars before it.
  const early = Math.ceil(Math.max(0, -Math.min(...time.places)) / 16) * 16;
  // The one is where the kick is, and the snare is rarely there.
  let shift = 0,
    most = -Infinity;
  for (let s = 0; s < 16 && from === undefined; s += 2) {
    const score = hits.reduce((n, h, i) => {
      const p = (time.places[i] + s) % 16;
      return n + (h.drum === "kick" ? (p === 0 ? 1.2 : p === 8 ? 0.5 : 0) : h.drum === "snare" ? (p === 4 || p === 12 ? 1 : p === 0 ? -0.8 : 0) : 0) * h.loud;
    }, 0) / hits.length + (s === 0 ? 0.12 : 0);
    if (score > most + 1e-9) ((most = score), (shift = s));
  }
  const placed = hits.map((h, i) => ({ ...h, place: time.places[i] + shift + early })),
    last = placed.at(-1)!.place,
    bars = Math.max(1, Math.min(8, Math.round((last + 2) / 16))),
    rows = Object.fromEntries(DRUMS.map((d) => [d, Array(16).fill(0)])) as Beat["rows"];
  for (const d of DRUMS)
    for (let p = 0; p < 16; p++) {
      const mine = new Map<number, number>();
      for (const h of placed) if (h.drum === d && h.place % 16 === p) mine.set(Math.floor(h.place / 16), h.loud);
      // In a recording where somebody also sings there are bars without a stroke, and twice is enough.
      if (mine.size && (mine.size * 2 >= bars || (from !== undefined && mine.size > 1))) rows[d][p] = +Math.max(0.3, Math.min(1, [...mine.values()].reduce((a, b) => a + b, 0) / mine.size)).toFixed(2);
    }
  return { bpm: time.bpm, bars, rows, hits: placed };
}
