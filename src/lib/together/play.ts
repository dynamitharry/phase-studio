// What a phrase plays, as notes in time. A telephone reads it to let somebody hear what they have
// written before anybody else does. The song is played from code, and not from this.
import { chordRows } from "../patch/expansion";
import { arpRows } from "../patch/arp";
import { fine, swungAt } from "../sampler/kit";
import { held, pace, around, ring } from "./score";
import type { Source } from "./wire";

/** How a part sounds on a telephone: near enough to judge notes and time by. */
export type Ear = {
  as: "synth" | "drums" | "pads";
  wave?: string; shape?: [attack: number, decay: number, sustain: number, release: number]; level?: number; fm?: number; cutoff?: number;
  /** What is not heard there, by name. */
  plain: string[];
  /** Why it cannot sound like itself at all. Somebody has to agree to hear something else. */
  swap?: string;
};
export type Struck = { /** In bars. */ at: number; long: number; notes: number[]; /** A row or a pad, where there is no height. */ row?: number; force: number };
type Data = Record<string, any>;
type Said = Pick<Source, "id" | "type" | "tune" | "made" | "rows">;

/** The same chance for the same step of the same round, so that two looks at it agree. */
const luck = (a: number, b: number) => { let x = (Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** The note of a height, in the key of the song. */
export function noteOf(t: Source["tune"], up: number): number {
  if (t.unit === "pitch") return up;
  if (t.unit === "half") return t.base + up;
  const n = t.scale.length, turn = Math.floor(up / n);
  return t.base + 12 * turn + t.scale[up - turn * n] - t.scale[0];
}
type Step = { i: number; at: number; long: number; notes: number[]; row?: number; force: number; chance: number; roll: number; gate: number };
/** One round of it, in its own steps. */
function round(s: Said, d: Data): { long: number; pace: number; swing?: number; steps: Step[] }[] {
  const p = pace(s.type, d), plain = { chance: 1, roll: 1, gate: 1 };
  if (s.type === "steps") {
    const on = held(d), steps: Step[] = [];
    for (let i = 0; i < d.length; i++) {
      if (on[i] || (d.notes[i] === null && !d.poly[i])) continue;
      let long = 1;
      while (on[i + long]) long++;
      const all = new Set<number>(d.notes[i] === null ? [] : [d.notes[i]]);
      for (let k = 0; k < 13; k++) if (d.poly[i] & (1 << k)) all.add(k);
      steps.push({ i, at: i + d.shift[i], long, notes: [...all].map((k) => noteOf(s.tune, k + d.register * s.tune.scale.length)), force: d.force[i], chance: d.chance[i], roll: d.roll[i], gate: d.gate[i] });
    }
    return [{ long: d.length, pace: p, swing: d.swing, steps }];
  }
  if (s.type === "drums") return [0, 1, 2, 3, 4].map((r) => ({ long: d.lengths[r], pace: p, swing: d.swing, steps: d.mute[r] || (d.solo.some(Boolean) && !d.solo[r]) ? [] : Array.from({ length: d.lengths[r] }, (_, i) => i).filter((i) => d.rows[r * 16 + i]).map((i) => ({ i, at: i + d.rotate[r], long: 1, notes: [], row: r, force: d.rows[r * 16 + i] * d.volume[r], chance: d.chance[r * 16 + i], roll: d.roll[r * 16 + i], gate: 1 })) }));
  if (s.type === "euclid") return [{ long: d.steps, pace: p, steps: ring(d.pulses, d.steps, d.turn).flatMap((on, i) => (on ? [{ i, at: i, long: 1, notes: [], force: 1, ...plain }] : [])) }];
  if (s.type === "chords") {
    let at = 0;
    return [{ long: around("chords", d), pace: p, steps: chordRows(d, s.tune.scale.map((v) => v - s.tune.scale[0])).map((row, i) => { const long = d.duration[i], step = { i, at, long, notes: row.map((k) => s.tune.base + k), force: 1, ...plain }; at += long; return step; }) }];
  }
  if (s.type === "kept") return [{ long: d.bars * 16, pace: 16, steps: Object.entries<number[]>(d.notes).flatMap(([k, [long, force]], i) => { const [at, up] = k.split("|").map(Number); return at < d.bars ? [{ i, at: at * 16, long: long * 16, notes: [noteOf(s.tune, up)], force, ...plain }] : []; }) }];
  if (s.type === "pads") return [{ long: d["kit.bars"] * 16, pace: 16, steps: Object.entries<number[]>(d["kit.hits"]).flatMap(([k, [force, long]], i) => { const [at, pad] = k.split("|").map(Number); return at < d["kit.bars"] * 16 ? [{ i, at: fine(swungAt(at, d["kit.swing"])), long, notes: [], row: pad, force: force * d["kit.pads.*.level"][pad], ...plain }] : []; }) }];
  return [];
}
/** Everything that begins from one time until another. Both are bars in the song. */
export function plays(s: Said, d: Data, from: number, to: number): Struck[] {
  const out: Struck[] = [];
  round(s, d).forEach((r, k) => {
    const long = r.long / r.pace;
    if (!(long > 0)) return;
    // What swings or is moved can begin in the round beside its own.
    for (let turn = Math.floor(from / long) - 1; turn * long <= to + long; turn++)
      for (const v of r.steps) {
        if (v.chance < 1 && luck(turn * 97 + v.i, k) >= v.chance) continue;
        for (let n = 0; n < v.roll; n++) {
          // Every other step of the bar swings, and not of the row: they part when a row has a length of its own.
          const step = turn * r.long + v.at + (n * v.long) / v.roll,
            at = (step + (r.swing && Math.floor(step + 1e-6) % 2 ? r.swing : 0)) / r.pace;
          if (at >= from - 1e-9 && at < to - 1e-9) out.push({ at, long: (v.long / v.roll / r.pace) * v.gate, notes: v.notes, ...(v.row !== undefined ? { row: v.row } : {}), force: v.force });
        }
      }
  });
  return out.sort((a, b) => a.at - b.at);
}
/** All that a part plays, where one thing says which notes and another says when. */
export function heardOf(all: Said[], data: (id: string) => Data | undefined, ear: Ear, from: number, to: number): Struck[] {
  const has = all.flatMap((s) => { const d = data(s.id); return d && !s.made ? [{ s, d }] : []; }),
    is = (...t: string[]) => has.find((k) => t.includes(k.s.type));
  const own = ear.as === "drums" ? is("drums") : ear.as === "pads" ? is("pads") : undefined;
  if (own) return plays(own.s, own.d, from, to);
  if (ear.as !== "synth") return [];
  const notes = is("steps", "kept", "chords"), arp = is("arp"), when = is("euclid", "drums");
  /** What sounds at a time, whenever it began. */
  const sounds = (at: number) => { const long = notes ? around(notes.s.type, notes.d) / pace(notes.s.type, notes.d) : 1; return notes ? plays(notes.s, notes.d, at - long, at + 1e-6).filter((k) => k.at + k.long > at + 1e-6).flatMap((k) => k.notes).sort((a, b) => a - b) : []; };
  if (arp && notes) {
    const d = arp.d, per = d.length * d.rate, out: Struck[] = [];
    for (let i = Math.floor(from * per) - 1; i < to * per; i++) {
      const k = ((i % d.length) + d.length) % d.length, at = (i + (Math.abs(i) % 2 ? d.swing : 0)) / per;
      if (at < from - 1e-9 || at >= to - 1e-9) continue;
      const chord = sounds(at), row = chord.length ? arpRows(d as any, chord.length)[k] : null;
      if (row !== null) out.push({ at, long: d.gate / per, notes: [chord[row % chord.length] + 12 * Math.floor(row / chord.length)], force: d.force[k] });
    }
    return out;
  }
  if (when) return plays(when.s, when.d, from, to).flatMap((k) => { const n = notes ? sounds(k.at) : [when.s.tune.base]; return n.length ? [{ ...k, row: undefined, notes: n }] : []; });
  return notes ? plays(notes.s, notes.d, from, to) : [];
}
