// What a world plays. A landing is one event. It goes through the same Strudel
// as everything else in its channel, and is heard at once instead of waiting for
// the scheduler, which has already looked a moment ahead. A take is the same
// events written down, as Strudel that plays without the world.
import type { Who } from "$lib/world/chimes";
import type { Values } from "../graph";
import { catches, find, isShape, lives, type World } from "./world";

/** When it landed, counted in cycles from the start of the take, which step it plays, how hard, and where from left to right. */
export type Struck = [at: number, step: number, force: number, pan: number];
export const gives = ["hits", "height", "across", "which one"],
  grids = ["as they fall", "1/32", "1/16", "1/12", "1/8", "1/4"],
  lengths = [1, 2, 4, 8, 16];
export const MOST_STRUCK = 512,
  /** Without a grid a cycle is written with so many places in it. */
  FINE = 960;
const cells = (grid: string) => +(grid.split("/")[1] ?? 0);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** The next place in the grid. Just after one is still in time. */
export function gridded(cycle: number, grid: string, late = 0.004): number {
  const n = cells(grid);
  return n ? Math.ceil(cycle * n - late * n) / n : cycle;
}
/** How long a landing sounds, in cycles. */
export const longOf = (grid: string) => 1 / (cells(grid) || 16);

// --- what lands ---------------------------------------------------------------
/** Everything whose landings can be sent on: the shapes, what lives, and the groups that carry them. */
export const sources = (w: World) => w.things.filter((t) => isShape(t) || lives(t) || catches(t) || t.type === "tie" || (t.type === "group" && w.things.some((o) => (isShape(o) || lives(o)) && within(w, o.id, t.id))));
/** Whether a thing is this one, or hangs on it. */
export function within(w: World, id: string, on: string): boolean {
  for (let at: string | undefined = id, i = 0; at && i < 40; i++) {
    if (at === on) return true;
    at = find(w, at)?.values.group;
  }
  return false;
}
/** What a landing plays in this module, or nothing when it is about something else or too soft. */
export function played(v: Values, w: World, l: Who, force: number): Struck | undefined {
  const id = l.id.split("/")[0],
    index = l.id.includes("/") ? +l.id.split("/")[1] : l.index,
    on = l.on?.id.split("/")[0],
    mine = !v.source || within(w, id, v.source),
    // A shape that something lands on can be played as well, and then it is the one that counts.
    under = !mine && !!on && within(w, on, v.source);
  if ((!mine && !under) || force < v.least) return;
  const which = under ? (l.on!.id.includes("/") ? +l.on!.id.split("/")[1] : l.on!.index) : index,
    [x, y] = l.at,
    span = Math.max(1e-3, v.high - v.low);
  const step = v.gives === "height" ? clamp((y - v.low) / span) * v.steps : v.gives === "across" ? clamp((x - v.low) / span) * v.steps : v.gives === "which one" ? which % (v.steps + 1) : 0;
  return [0, Math.round(step), +(0.15 + 0.85 * clamp((force - v.least) / Math.max(0.05, 1 - v.least))).toFixed(3), +(0.5 + clamp(x / 2.4, -1, 1) * 0.5 * v.wide).toFixed(3)];
}

// --- the take -----------------------------------------------------------------
export function cleanedTake(raw: any, bars: number): Struck[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e) => Array.isArray(e) && e.length === 4 && e.every(Number.isFinite) && e[0] >= 0 && e[0] < bars)
    .slice(0, MOST_STRUCK)
    .map(([at, step, force, pan]): Struck => [+at.toFixed(5), clamp(Math.round(step), 0, 28), +clamp(force).toFixed(3), +clamp(pan).toFixed(3)])
    .sort((a, b) => a[0] - b[0]);
}
/** The take as it is played: on its grid, and never the same thing twice in one place. */
export function settledTake(v: Values): { at: number; long: number; step: number; force: number; pan: number }[] {
  const n = cells(v.grid) || FINE,
    tones = v.gives !== "hits",
    all = new Map<string, { cell: number; step: number; force: number; pan: number }>();
  for (const [at, step, force, pan] of v.take as Struck[]) {
    const cell = Math.round((cells(v.grid) ? gridded(at, v.grid) : at) * n) % (v.bars * n),
      key = cell + "/" + (tones ? step : ""),
      old = all.get(key);
    if (!old || old.force < force) all.set(key, { cell, step, force, pan });
  }
  const list = [...all.values()].sort((a, b) => a.cell - b.cell || a.step - b.step),
    long = Math.round(longOf(v.grid) * n);
  return list.map((e, i) => {
    // The same tone again ends the one before it. For a rhythm that is every hit.
    const next = list.slice(i + 1).find((o) => o.cell > e.cell && (!tones || o.step === e.step));
    return { at: e.cell / n, long: Math.min(long, next ? next.cell - e.cell : long, n - (e.cell % n)) / n, step: e.step, force: e.force, pan: e.pan };
  });
}
type Note = ReturnType<typeof settledTake>[number];
const round = (v: number) => String(+v.toFixed(3));
/** One line of events as mini-notation, with everything at its own place and length. */
function mini(list: Note[], bars: number, grid: string, word: (e: Note) => string): string {
  const n = cells(grid) || FINE;
  const bar = (b: number) => {
    const out: string[] = [];
    let at = 0;
    const rest = (to: number) => {
      if (to > at) out.push(cells(grid) ? (to - at > 1 ? `~!${to - at}` : "~") : `~@${to - at}`);
      at = to;
    };
    for (const e of list) {
      if (Math.floor(e.at + 1e-9) !== b) continue;
      const cell = Math.round((e.at - b) * n),
        long = Math.max(1, Math.round(e.long * n));
      rest(cell);
      out.push(long > 1 ? `${word(e)}@${long}` : word(e));
      at = cell + long;
    }
    if (!out.length) return "~";
    rest(n);
    return out.join(" ");
  };
  const all = Array.from({ length: bars }, (_, b) => bar(b));
  return bars === 1 ? `"${all[0]}"` : `"<${all.map((b) => `[${b}]`).join(" ")}>"`;
}
/** A number that belongs to every event: one for all of them, or a line of its own. */
const each = (list: Note[], v: Values, of: (e: Note) => number) => (list.every((e) => of(e) === of(list[0])) ? round(of(list[0])) : mini(list, v.bars, v.grid, (e) => round(of(e))));
/** The take as code. Tones that sound together are lines of their own. */
export function takeCode(v: Values): { head: string; force?: string; pan?: string } {
  const list = settledTake(v),
    panned = list.some((e) => e.pan !== 0.5);
  if (!list.length) return { head: "silence" };
  if (v.gives === "hits") return { head: mini(list, v.bars, v.grid, () => "x"), force: each(list, v, (e) => e.force), pan: panned ? each(list, v, (e) => e.pan) : undefined };
  const voices: Note[][] = [];
  for (const e of list) {
    const free = voices.find((l) => l.at(-1)!.at + l.at(-1)!.long <= e.at + 1e-6);
    if (free) free.push(e);
    else voices.push([e]);
  }
  const lines = voices.map((l) => `n(${mini(l, v.bars, v.grid, (e) => String(e.step))}).velocity(${each(l, v, (e) => e.force)})${panned ? `.pan(${each(l, v, (e) => e.pan)})` : ""}`);
  return { head: lines.length > 1 ? `stack(\n  ${lines.join(",\n  ")}\n)` : lines[0] };
}

// --- live ---------------------------------------------------------------------
/** A live source in code. Only perform.ts can answer what it plays. */
export const liveCode = (id: string, key: string) => `phaseLanding('${id}','${key}')`;

export type Live = { channel: string; label: string; code: string; from: string[] };
