// The deciding, as text. The same words play here, draw the history in Logic Lab
// and go along to strudel.cc, so they can never disagree. It must not hold a
// double quote or a backtick, since Strudel reads those as patterns.
import type { Key, Values } from "../graph";
import type { Line } from "../modules";
import { against, type Note, type Rules } from "./rules";

const ENGINE = `(phrase, heard, chords, control, r) => {
  // Every bar is decided once, from the bars before it. Asking twice never counts twice.
  const struck = new Map(), bars = new Map(), written = new Map();
  const kept = (map, b, make) => { if (!map.has(b)) { if (map.size > 4000) map.clear(); map.set(b, make()) } return map.get(b) };
  const on = (p, b) => (p ? p.queryArc(b, b + 1) : []).filter(h => h.hasOnset()).sort((x, y) => x.whole.begin - y.whole.begin);
  const hits = b => kept(struck, b, () => [...new Set(on(heard, b).map(h => +h.whole.begin.sub(b)))]);
  const total = r.parts.reduce((a, b) => a + b, 0);
  const first = b => {
    if (r.reset > 0) return b - b % r.reset;
    let s = b - b % total;
    if (r.reset < 0) for (const long of r.parts) { if (b < s + long) return s; s += long }
    return b - b % ${512};
  };
  const chance = (b, k) => {
    let x = Math.imul(b + 1, 374761393) ^ Math.imul(r.seed + 1, 668265263) ^ Math.imul(k + 1, 1103515245);
    x = Math.imul(x ^ x >>> 15, 2246822507); x = Math.imul(x ^ x >>> 13, 3266489909);
    return ((x ^ x >>> 16) >>> 0) / 4294967296;
  };
  const step = (b, from) => {
    const last = bars.get(b - 1);
    if (b === from) return { to: r.force || r.start, why: r.force ? 'forced' : 'start', stay: 1, seen: {}, cool: {} };
    const back = (n, ok) => { let i = b - 1; while (i >= from && i >= b - n && ok(i)) i--; return b - 1 - i };
    const found = c => {
      if (c.fact === 'hits') { if (!heard) return null; let n = 0; back(c.bars, i => (n += hits(i).length, true)); return n }
      if (c.fact === 'quiet') return heard ? back(b, i => !hits(i).length) : null;
      if (c.fact === 'count') { let n = 0; back(b, i => { const to = bars.get(i).to; if (to === c.since) return false; if (to === c.of) n++; return true }); return n }
      if (c.fact === 'last') return +(last.to === c.of);
      if (c.fact === 'stay') return last.stay;
      if (c.fact === 'place') return (b - from) % c.bars + 1;
      return Math.round(100 * (control.queryArc(b, b + 1 / 1024)[0]?.value ?? 0));
    };
    const seen = {}, bound = last.stay < r.states[last.to].stay;
    let to, why, roll, cool = last.cool;
    if (r.force) to = r.force, why = 'forced';
    else if ((b - from) % r.every) to = last.to, why = 'between';
    else {
      r.rules.forEach((q, k) => {
        const facts = q.when.map(found), waits = (cool[q.id] ?? 0) > b;
        const holds = q.when.every((c, i) => facts[i] !== null && (c.op > 0 ? facts[i] >= c.value : c.op < 0 ? facts[i] <= c.value : facts[i] === c.value));
        seen[q.id] = [holds, waits, ...facts];
        if (to || !holds || waits || bound && !q.now) return;
        roll = chance(b, k);
        let left = roll * q.to.reduce((a, t) => a + t[1], 0);
        to = (q.to.find(t => (left -= t[1]) < 0) ?? q.to[0])[0], why = q.id;
        if (q.cool) cool = { ...cool, [q.id]: b + q.cool + 1 };
      });
      if (!to) to = bound ? last.to : r.otherwise, why = bound ? 'stay' : 'otherwise';
    }
    return { to, why, roll, seen, stay: to === last.to ? last.stay + 1 : 1, cool };
  };
  const decide = b => {
    if (b < 0) return { to: r.start, why: 'start', stay: 1, seen: {}, cool: {} };
    const from = first(b);
    let at = b;
    while (at > from && !bars.has(at)) at--;
    for (; at <= b; at++) if (!bars.has(at)) bars.set(at, step(at, from));
    const found = bars.get(b);
    if (bars.size > 4000) bars.clear();
    return found;
  };
  // Notes are counted in steps of the scale, in semitones, or as they are in MIDI.
  const size = r.count === 'scale' ? r.scale.length : 12, home = r.count === 'pitch' ? 48 + r.root : 0;
  const semis = d => 12 * Math.floor(d / r.scale.length) + r.scale[(d % r.scale.length + r.scale.length) % r.scale.length];
  const read = (v, count) => {
    const x = v?.note ?? v?.n ?? v?.value ?? v, n = isNaN(x) ? noteToMidi(x) : +x;
    return count === r.count ? n : r.count === 'pitch' ? home + (count === 'scale' ? semis(n) : n) : count === 'scale' ? semis(n) : n;
  };
  const chord = (b, at) => (chords ? chords.queryArc(Fraction(b).add(at), Fraction(b).add(at).add(1 / 1024)) : []).map(h => read(h.value, r.chordCount)).sort((x, y) => x - y);
  const root = b => chord(b, 0)[0] ?? home;
  const near = (x, tones) => tones.map(t => t + size * Math.round((x - t) / size)).reduce((a, t) => Math.abs(t - x) < Math.abs(a - x) ? t : a, Infinity);
  const notes = b => b < 0 ? [] : kept(written, b, () => {
    const s = r.states[decide(b).to], beat = hits(b), run = 1 - s.long;
    const phrase_ = () => on(phrase, b).map(h => ({ at: h.whole.begin.sub(b), long: h.whole.end.sub(h.whole.begin), x: read(h.value, r.phraseCount), force: h.value?.velocity ?? 1, v: typeof h.value === 'object' ? h.value : {} }));
    const gaps = to => phrase_().filter(e => +e.at < to && !beat.some(k => Math.abs(k - e.at) < 1 / 32)).map(e => {
      const next = Math.min(to, ...beat.filter(k => k > +e.at));
      return +e.at + +e.long > next && next <= 1 ? { ...e, long: Fraction(next).sub(e.at) } : e;
    });
    let out = [];
    if (s.kept) out = s.kept.map(([at, long, x, force]) => ({ at: Fraction(Math.round(at * 960)).div(960), long: Fraction(Math.round(long * 960)).div(960), x: root(b) + x, force, v: {} }));
    else if (s.plays === 'phrase') out = phrase_();
    else if (s.plays === 'gaps') out = gaps(1);
    else if (s.plays === 'root') out = [{ at: Fraction(0), long: Fraction(s.long), x: root(b), force: 1, v: {} }];
    else if (s.plays === 'echo') out = b - s.back < first(b) ? gaps(1) : notes(b - s.back).map(e => ({ ...e, x: e.x + root(b) - root(b - s.back) }));
    else if (s.plays === 'fill') {
      const tones = chord(b, run), some = tones.length ? tones : [home, home + 2, home + 4], many = s.long * 16, way = chance(b, 99);
      const ladder = Array.from({ length: many }, (_, i) => some[i % some.length] + size * Math.floor(i / some.length));
      const line = way < 0.4 ? ladder : way < 0.7 ? ladder.map((x, i) => ladder[Math.max(0, Math.min(many - 1, i + (i % 2 ? -1 : 1)))]) : [...ladder.slice(0, many / 2), ...ladder.slice(0, many / 2).reverse()];
      out = [...gaps(run), ...line.map((x, i) => ({ at: Fraction(run).add(Fraction(i).div(16)), long: Fraction(1).div(16), x, force: 0.6 + 0.4 * (i + 1) / many, v: {} }))];
    }
    const snaps = s.snap && !s.kept && s.plays !== 'root';
    return out.map(e => {
      const tones = snaps ? chord(b, e.at) : [];
      return { ...e, x: (tones.length ? near(e.x, tones) : e.x) + (s.plays === 'echo' && !s.kept ? 0 : s.octave * size), force: e.force * s.force };
    });
  });
  const pattern = new Pattern(q => {
    const out = [], begin = Math.floor(+q.span.begin);
    for (let b = begin - 1; b === begin || b < +q.span.end; b++) for (const e of notes(b)) {
      const whole = new TimeSpan(e.at.add(b), e.at.add(b).add(e.long)), part = whole.intersection(q.span);
      if (part) out.push(new Hap(whole, part, { ...e.v, [r.count === 'pitch' ? 'note' : 'n']: e.x, velocity: +e.force.toFixed(3) }));
    }
    return out;
  });
  // For what follows the choice, and for the history in Logic Lab.
  pattern.choice = b => decide(Math.floor(+b)).to;
  pattern.trace = b => ({ bar: b, from: first(b), ...decide(b), hits: hits(b), notes: notes(b).map(e => [+e.at, +e.long, e.x, e.force]), root: root(b), size });
  return pattern;
}`;
/** Somebody arranged that it gives one answer for a while. The rest of the time it decides by itself. */
const led = ENGINE.replace("const step = (b, from) => {\n", `const step = (b, from) => {
    const now = r.forced.find(([s, e]) => b >= s && b < e), was = bars.get(b - 1);
    if (now) return { to: now[2], why: 'forced', stay: was && was.to === now[2] ? was.stay + 1 : 1, seen: {}, cool: was ? was.cool : {} };
`);
/** Data as code, with single quotes. Everything in it has been through cleanedRules. */
function said(v: unknown): string {
  if (typeof v === "string") return "'" + v.replace(/[^\w ]/g, "") + "'";
  if (Array.isArray(v)) return "[" + v.map(said).join(", ") + "]";
  if (v && typeof v === "object") return "{ " + Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${/^[a-z_]\w*$/i.test(k) ? k : "'" + k + "'"}: ${said(x)}`).join(", ") + " }";
  return String(typeof v === "number" ? +v.toFixed(5) : v);
}
export type Count = "scale" | "semitones" | "pitch";
export const countOf = (l?: Line): Count => (!l ? "scale" : l.pitched ? "pitch" : l.chromatic ? "semitones" : "scale");
/** What the answers are counted in: the finest of what comes in, or MIDI where the keys differ. */
export function counted(phrase: Line | undefined, chords: Line | undefined, key: Key): Count {
  const a = countOf(phrase),
    b = countOf(chords),
    same = (x?: Key, y?: Key) => (x ?? key).root === (y ?? key).root && (x ?? key).mode === (y ?? key).mode;
  if (a === "pitch" || b === "pitch" || (phrase && chords && !same(phrase.key, chords.key))) return "pitch";
  return a === "semitones" || b === "semitones" ? "semitones" : "scale";
}
const upward = (steps: number, scale: number[]) => 12 * Math.floor(steps / scale.length) + scale[((steps % scale.length) + scale.length) % scale.length];
/** A pinned answer in whatever is counted now. */
function recounted(notes: Note[], from: "scale" | "semitones", to: Count, scale: number[]): Note[] {
  if (from === "scale") return to === "scale" ? notes : notes.map(([a, l, x, f]) => [a, l, upward(Math.round(x), scale), f]);
  if (to !== "scale") return notes;
  // The step of the scale that is closest, since there is nothing between them.
  return notes.map(([a, l, x, f]) => {
    let best = 0;
    for (let d = -28; d <= 28; d++) if (Math.abs(upward(d, scale) - x) < Math.abs(upward(best, scale) - x)) best = d;
    return [a, l, best, f];
  });
}
/** The rules as one Strudel pattern. */
export function rulesCode(v: Values, o: { phrase?: string; heard?: string; chords?: string; control: string; parts: number[]; count: Count; phraseCount: Count; chordCount: Count; scale: number[]; root: number }): string {
  const r: Rules = v.rules;
  const forced = (Array.isArray(v.forced) ? v.forced : []).filter((f: any) => r.states.some((s) => s.id === f[2]));
  const data = {
    ...(forced.length ? { forced } : {}),
    seed: v.seed, every: r.every, reset: r.reset, start: r.start, otherwise: r.otherwise, force: r.force,
    parts: o.parts, count: o.count, phraseCount: o.phraseCount, chordCount: o.chordCount, scale: o.scale, root: o.root,
    states: Object.fromEntries(r.states.map((s) => [s.id, { plays: s.plays, snap: s.snap, octave: s.octave, force: s.force, stay: s.stay, long: s.long, back: s.back, kept: s.kept && recounted(s.kept, s.steps ?? "scale", o.count, o.scale) }])),
    rules: r.rules.filter((q) => !q.off).map((q) => ({ id: q.id, to: q.to, cool: q.cool, now: q.now, when: q.when.map((c) => ({ fact: c.fact, op: c.op === "at least" ? 1 : c.op === "at most" ? -1 : 0, value: against(v, c), of: c.of, since: c.since, bars: c.bars })) })),
  };
  const usesControl = r.rules.some((q) => q.when.some((c) => c.fact === "control"));
  return `(${forced.length ? led : ENGINE})(\n  ${o.phrase ?? "null"},\n  ${o.heard ?? "null"},\n  ${o.chords ?? "null"},\n  ${usesControl ? `reify(${o.control})` : "null"},\n  ${said(data)}\n)`;
}

// --- notes that were kept ---------------------------------------------------------
const round = (v: number) => String(+v.toFixed(3));
/** Notes written down as Strudel: with places, lengths, rests and how hard. */
export function keptCode(notes: Note[], bars: number, as = "n"): string {
  if (!notes.length) return "silence";
  // The coarsest grid that everything stands on.
  const n = [4, 8, 16, 12, 24, 32, 48, 96, 192].find((g) => notes.every(([a, l]) => [a, l].every((x) => Math.abs(x * g - Math.round(x * g)) < 0.002))) ?? 960;
  type Cell = { at: number; long: number; step: number; force: number };
  const lanes: Cell[][] = [];
  for (const [a, l, step, force] of notes) {
    const at = Math.round(a * n),
      cell = { at, long: Math.max(1, Math.min(bars * n - at, Math.round(l * n))), step, force },
      free = lanes.find((lane) => lane.at(-1)!.at + lane.at(-1)!.long <= at);
    if (free) free.push(cell);
    else lanes.push([cell]);
  }
  return joined(
    lanes.map((lane) => {
      // A bar at a time reads best. A note that crosses a bar line needs the whole length.
      const crosses = lane.some((c) => Math.floor(c.at / n) !== Math.floor((c.at + c.long - 1) / n));
      const write = (from: number, to: number, word: (c: Cell) => string) => {
        const out: string[] = [];
        let at = from;
        const rest = (till: number) => till > at && out.push(till - at > 1 ? `~@${till - at}` : "~");
        for (const c of lane.filter((k) => k.at >= from && k.at < to)) {
          rest(c.at);
          out.push(c.long > 1 ? `${word(c)}@${c.long}` : word(c));
          at = c.at + c.long;
        }
        if (at === from) return "~";
        rest(to);
        return out.join(" ");
      };
      const all = (word: (c: Cell) => string) => (crosses || bars === 1 ? `"${write(0, bars * n, word)}"` : `"<${Array.from({ length: bars }, (_, b) => `[${write(b * n, (b + 1) * n, word)}]`).join(" ")}>"`),
        slow = crosses && bars > 1 ? `.slow(${bars})` : "",
        even = lane.every((c) => round(c.force) === round(lane[0].force));
      return `${as}(${all((c) => round(c.step))}).velocity(${even ? round(lane[0].force) : all((c) => round(c.force))})${slow}`;
    }),
  );
}
const joined = (list: string[]) => (list.length > 1 ? `stack(\n  ${list.join(",\n  ")}\n)` : list[0]);
