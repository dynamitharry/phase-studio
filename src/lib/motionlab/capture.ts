// What a machine played, as something else: notes that can be edited and exported, or the
// place it has come to as a new beginning.
import { copy, isLive, type Machine, type Out, type Part } from "./machine";
import type { Run } from "./engine";
import type { Playing } from "./runtime";

/** When, for how long, which MIDI note and how hard. The first two in bars from where it begins. */
export type Kept = [at: number, long: number, pitch: number, force: number];
export const MOST_KEPT = 128;
/** What one output played in these bars, exactly as it was scheduled. */
export function passage(p: Playing, out: Out, from: number, bars: number): { notes: Kept[]; left: number } {
  const all = p.notes(out.id, from, from + bars, true).filter((n) => n.q >= from - 1e-9 && n.q < from + bars - 1e-9)
    .map((n): Kept => [+(n.q - from).toFixed(5), +Math.min(8, Math.max(1 / 128, n.long)).toFixed(5), out.kind === "hits" ? 60 : +(n.pitch ?? 60).toFixed(3), +n.force.toFixed(3)])
    .sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  return { notes: all.slice(0, MOST_KEPT), left: Math.max(0, all.length - MOST_KEPT) };
}
/** How far what was kept is from what was played, in bars. Infinity when a note is missing. */
export function apart(p: Playing, out: Out, from: number, bars: number, kept: Kept[]): number {
  const now = passage(p, out, from, bars).notes;
  if (now.length !== kept.length) return Infinity;
  return now.reduce((far, n, i) => (n[2] !== kept[i][2] || Math.abs(n[3] - kept[i][3]) > 0.002 ? Infinity : Math.max(far, Math.abs(n[0] - kept[i][0]))), 0);
}

/** The machine as it stands now, as the place it begins from. What cannot be written down is told. */
export function settled(m: Machine, run: Run): { machine: Machine; without: string[] } {
  const s = run.s, next = copy(m), without: string[] = [], r = (v: number) => +v.toFixed(4),
    keep = (k: Part, key: string, v: number) => { if (!isLive(k.v[key])) k.v[key] = r(v); };
  delete next.touches;
  for (const k of next.parts) {
    if (k.kind === "body") {
      const all = s.bodies.filter((b) => b.p === k.id), b = all[0];
      if (!b) { without.push("dots that are gone begin again"); continue; }
      if (all.length > 1) without.push("dots that were split are one again");
      if (b.on) (k.o.on = b.on, keep(k, "at", b.s), keep(k, "speed", b.v));
      else if (!b.j) {
        k.o.on = "";
        (keep(k, "x", b.x), keep(k, "y", b.y), keep(k, "speed", Math.hypot(b.vx, b.vy)), keep(k, "heading", (Math.atan2(b.vy, b.vx) * 180) / Math.PI));
      } else {
        const j = next.parts.find((j) => j.id === b.j);
        if (j) keep(j, "start", (b.th * 180) / Math.PI);
        if (Math.abs(b.om) > 0.05) without.push("a pendulum begins from where it hangs, and not with its speed");
      }
      (keep(k, "mass", b.m), keep(k, "size", b.r), keep(k, "kept", b.kept));
    } else if (k.kind === "cells") {
      const g = s.cells[k.id];
      if (g) k.live = Array.from({ length: g.h }, (_, y) => Array.from({ length: g.w }, (_, x) => (g.age[y * g.w + x] ? "x" : ".")).join(""));
    } else if (k.kind === "clock") {
      const c = s.clocks[k.id];
      if (c) keep(k, "shift", c.ph - Math.floor(c.ph));
    } else if (k.kind === "plant") { if ((s.plants[k.id]?.length ?? 0) > 1) without.push("a plant begins from its seed"); }
    else if (k.kind === "emitter") { if (s.bodies.some((b) => b.p === k.id)) without.push("dots that were sent out are not there"); }
    if (s.v[k.id] && k.kind !== "body" && k.kind !== "cells") for (const key of Object.keys(k.v)) if (!(k.kind === "clock" && key === "shift") && !(k.kind === "joint" && key === "start")) keep(k, key, s.v[k.id][key]);
  }
  for (const o of next.outs) for (const key of Object.keys(o.v)) if (!isLive(o.v[key]) && s.v[o.id]) o.v[key] = r(s.v[o.id][key]);
  return { machine: next, without: [...new Set(without)] };
}
/** Every note between two times, one line each, to compare two of them. */
export const log = (p: Playing, from: number, to: number) => p.m.outs.flatMap((o) => (o.kind === "level" ? [] : p.notes(o.id, from, to, true).filter((n) => n.q >= from).map((n) => `${n.q.toFixed(6)} ${o.id} ${n.pitch ?? "x"} ${n.force.toFixed(4)} ${n.long.toFixed(5)}`))).sort();
