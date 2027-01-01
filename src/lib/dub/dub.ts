// What was sung or played over the song: the takes, and which of them is heard where.
// Plain data, and the Strudel that it becomes.
import { FINE, STEPS, padHex, written } from "../sampler/kit";

export const MOST = 24,
  lengths = [4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256];
/** Seconds that one pass can be. A longer one would be too large to keep. */
export const LONGEST = 250;
/** Seconds in which one piece gives way to the next. */
const SEAM = 0.015;
export type Take = {
  id: string;
  name: string;
  /** What is heard, and what was recorded. They are the same until something is made of the voice. */
  sound: string;
  raw: string;
  secs: number;
  /** The bar of the song in which the recording begins. */
  at: number;
  /** The tempo it was made in. */
  cps: number;
  /** Seconds that it is moved, later or earlier. */
  late: number;
  level: number;
  manner: string;
};
export type Used = { take: string; from: number; to: number };
export type Dub = { bars: number; takes: Take[]; used: Used[]; style: string; words: string };
export const styles: Record<string, { says: string; of: (one: string) => string }> = {
  "As it is": { says: "The microphone, and nothing else", of: (x) => x },
  Close: { says: "Without the rumble, and a little brighter", of: (x) => x + ".hpf(110).postgain(1.15)" },
  Twice: { says: "As if you sang it again beside yourself", of: (x) => `stack(${x}.hpf(90), ${x}.hpf(160).late(0.006).pan(0.1).mul(gain(0.5)), ${x}.hpf(160).late(0.011).pan(0.9).mul(gain(0.5)))` },
  Radio: { says: "From a small loudspeaker", of: (x) => x + ".hpf(520).lpf(2900).shape(0.35).postgain(0.8)" },
  Room: { says: "In a room with hard walls", of: (x) => x + ".hpf(90).room(0.28).roomsize(1.6)" },
  Church: { says: "High up under a vault", of: (x) => x + ".hpf(140).room(0.6).roomsize(6)" },
  Echo: { says: "Every end of a line comes back", of: (x) => x + ".hpf(110).delay(0.34).delaytime(0.375).delayfeedback(0.42)" },
};
export const emptyDub = (bars = 16): Dub => ({ bars, takes: [], used: [], style: "As it is", words: "" });
export const hueOf = (d: Dub, id: string) => padHex[(Math.max(0, d.takes.findIndex((t) => t.id === id)) * 5) % padHex.length];

const between = (v: unknown, lo: number, hi: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
const plain = (v: unknown) => (typeof v === "string" && /^own_[a-z0-9_]{1,40}$/.test(v) ? v : "");
export function cleanedDub(raw: any): Dub {
  const ids = new Set<string>(),
    takes: Take[] = (Array.isArray(raw?.takes) ? raw.takes : []).slice(0, MOST).flatMap((t: any, i: number) => {
      const sound = plain(t?.sound),
        id = typeof t?.id === "string" && /^\w{1,16}$/.test(t.id) ? t.id : "t" + i;
      if (!sound || ids.has(id)) return [];
      ids.add(id);
      return [{ id, sound, raw: plain(t.raw) || sound, name: typeof t.name === "string" ? t.name.trim().slice(0, 32) || "Take" : "Take", secs: between(t.secs, 0.01, 3600, 1), at: between(t.at, -8, 1024, 0), cps: between(t.cps, 0.05, 4, 0.5), late: between(t.late, -0.5, 0.5, 0), level: between(t.level, 0, 1.5, 1), manner: typeof t.manner === "string" ? t.manner.slice(0, 24) : "" }];
    });
  const bars = lengths.includes(raw?.bars) ? raw.bars : 16;
  let used: Used[] = [];
  for (const u of Array.isArray(raw?.used) ? raw.used.slice(0, 400) : []) {
    const from = between(u?.from, 0, bars, NaN),
      to = between(u?.to, 0, bars, NaN);
    if (ids.has(u?.take) && to > from) used = laid(used, from, to, u.take);
  }
  return { bars, takes, used, style: Object.hasOwn(styles, String(raw?.style)) ? raw.style : "As it is", words: typeof raw?.words === "string" ? raw.words.slice(0, 6000) : "" };
}
/** This take is heard here, whatever was heard before. Without a take nothing is. */
export function laid(used: Used[], from: number, to: number, take?: string): Used[] {
  const out: Used[] = [];
  for (const u of used) {
    if (u.to <= from + 1e-6 || u.from >= to - 1e-6) { out.push(u); continue; }
    if (u.from < from - 1e-6) out.push({ ...u, to: from });
    if (u.to > to + 1e-6) out.push({ ...u, from: to });
  }
  if (take && to > from) out.push({ take, from, to });
  out.sort((a, b) => a.from - b.from);
  // What goes on in the same take is one part.
  return out.reduce<Used[]>((list, u) => {
    const last = list.at(-1);
    if (last && last.take === u.take && Math.abs(last.to - u.from) < 1e-6) list[list.length - 1] = { ...last, to: u.to };
    else list.push(u);
    return list;
  }, []);
}
/** From where to where a take has anything to play, in bars of the song. */
export const reach = (t: Take, bars: number): [number, number] => [Math.max(0, t.at + t.late * t.cps), Math.min(bars, t.at + (t.secs + t.late) * t.cps)];
export const soundsOf = (d: Dub) => [...new Set(d.takes.flatMap((t) => [t.sound, t.raw]))];
export const offTempo = (d: Dub, cps: number) => d.takes.filter((t) => Math.abs(t.cps / cps - 1) > 0.004);

const n6 = (v: number) => String(+v.toFixed(7)),
  n3 = (v: number) => String(+v.toFixed(3));
/** The pieces of a take, a bar at the most, so that it is heard wherever the song is begun. */
export function piecesOf(d: Dub, t: Take): { at: number; long: number; begin: number }[] {
  const whole = STEPS * FINE,
    out: { at: number; long: number; begin: number }[] = [],
    [a, b] = reach(t, d.bars);
  for (const u of d.used) {
    if (u.take !== t.id) continue;
    // Only whole twelfths of a step can be written.
    let at = Math.ceil(Math.max(u.from, a) * whole - 1e-6) / whole + 0;
    const end = Math.floor(Math.min(u.to, b) * whole + 1e-6) / whole;
    while (at < end - 1e-9) {
      const next = Math.min(end, Math.floor(at + 1e-9) + 1);
      out.push({ at, long: next - at, begin: Math.max(0, Math.min(0.9999999, ((at - t.at) / t.cps - t.late) / t.secs)) });
      at = next;
    }
  }
  return out;
}
/** One line for each take that is heard. Two pieces that follow on fade into each other, and since they are the same
 *  sound at the same place, nothing is heard of it. */
export function dubCode(d: Dub): string[] {
  return d.takes.flatMap((t) => {
    const list = piecesOf(d, t);
    if (!list.length || !t.level) return [];
    const body = written(list.map((p) => ({ at: p.at * STEPS, long: p.long * STEPS, say: n6(p.begin) })), d.bars),
      one = `begin("${body}").s("${t.sound}").clip(1).attack(${SEAM}).decay(0).sustain(1).release(${SEAM}).color("${hueOf(d, t.id)}").gain(${n3(t.level)})`;
    return [(styles[d.style] ?? styles["As it is"]).of(one)];
  });
}

// --- while it is recorded ------------------------------------------------------------
/** Where the song was at a moment of the sound clock. */
export type Mark = { t: number; bar: number; cps: number };
export type Round = { /** Samples of the recording. */ from: number; to: number; /** The bar that its first sample belongs to. */ at: number; cps: number };
/** A recording in its rounds. Each time the song begins again, or jumps, another one starts. `start` is the time of
 *  the first sample and `lag` how long it takes from the music to the microphone. */
export function roundsIn(marks: Mark[], start: number, rate: number, frames: number, lag: number, bars: number): Round[] {
  const runs: { t0: number; t1: number; bar: number; cps: number }[] = [];
  let last: Mark | undefined;
  for (const m of marks) {
    const run = runs.at(-1);
    if (run && last && Math.abs(m.bar - (last.bar + (m.t - last.t) * run.cps)) < 0.04 && Math.abs(m.cps / run.cps - 1) < 1e-3) run.t1 = m.t;
    else {
      if (run) run.t1 = m.t;
      runs.push({ t0: m.t, t1: m.t, bar: m.bar, cps: m.cps });
    }
    last = m;
  }
  const out: Round[] = [],
    close = 0.12;
  runs.forEach((r, k) => {
    // The song may have gone on for a moment after the last look at it.
    const ends = k === runs.length - 1 ? start + frames / rate - lag : r.t1;
    // Something that begins on a bar was first looked at a moment after it.
    const since = r.bar % 1;
    for (let a = since < 0.1 ? r.bar - since : r.bar; ; ) {
      const turn = Math.floor(a / bars + 1e-9),
        b = Math.min((turn + 1) * bars, r.bar + (ends - r.t0) * r.cps);
      if (!(b - a >= 1e-3)) break;
      const time = (bar: number) => r.t0 + (bar - r.bar) / r.cps + lag - start,
        from = Math.max(0, Math.round((time(a) - close) * rate)),
        to = Math.min(frames, Math.round((time(b) + close) * rate));
      if (to - from > rate * 0.3) out.push({ from, to, cps: r.cps, at: +(r.bar + (from / rate + start - lag - r.t0) * r.cps - turn * bars).toFixed(7) });
      a = b;
      if (b < (turn + 1) * bars - 1e-6) break;
    }
  });
  return out;
}
/** Seconds from a click to where it is heard, from clicks at known times. Nothing if they cannot be told from the room. */
export function lagIn(x: Float32Array, rate: number, clicks: number[]): number | undefined {
  const hop = Math.round(rate * 0.0005),
    loud = new Float32Array(Math.floor(x.length / hop));
  let low = 0;
  for (let i = 0; i < loud.length; i++) {
    let top = 0;
    for (let k = i * hop; k < (i + 1) * hop; k++) {
      // Only what is quick counts. A voice and a fan are slow.
      const v = x[k] - low;
      low += v * 0.2;
      top = Math.max(top, Math.abs(v));
    }
    loud[i] = top;
  }
  const many = Math.round(0.45 / 0.0005),
    sum = new Float32Array(many);
  for (const c of clicks) {
    const from = Math.round((c * rate) / hop),
      part = loud.subarray(Math.max(0, from), from + many),
      most = part.reduce((a, b) => Math.max(a, b), 1e-5);
    for (let i = 0; i < part.length; i++) sum[i] += part[i] / most / clicks.length;
  }
  let best = 0;
  for (let i = 1; i < many; i++) if (sum[i] > sum[best]) best = i;
  const usual = [...sum].sort((a, b) => a - b)[many >> 1];
  if (sum[best] < 0.6 || sum[best] < usual * 3) return;
  // Where it begins, and not where it is loudest.
  while (best > 0 && sum[best - 1] > sum[best] * 0.35 && sum[best - 1] > usual * 2) best--;
  return (best * hop) / rate;
}
