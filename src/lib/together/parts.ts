// What there is to take for those who come in, and when a note of theirs sounds. Plain
// data: the page that they get (src/join) knows nothing of patches and has no sound of its own.
import type { Card } from "../shared/card";
export type Part = {
  id: string;
  kind: "drums" | "pads" | "notes" | "turn" | "voice";
  name: string;
  hue: number;
  /** What stands on each pad. An empty one cannot be played. */
  pads?: string[];
  /** Which of them are home in the key. */
  home?: number[];
  knobs?: string[];
};
export type Stage = { title: string; parts: Part[]; /** Two, when the one with the song lets others write in it. */ v?: number; /** What there is to be in a world that several play. Older telephones do not know of it. */ roles?: Card[] };
export type Beat = { /** Bars since the beginning, when it was said. */ cycle: number; cps: number; on: boolean; /** How far that is ahead of the place in the song. */ shift?: number };
export const VOICE = "voice";
/** Letters of sound in one message, and altogether: about four seconds. */
export const PIECE = 48_000, MOST = 900_000, LONG = 4;

const text = (v: unknown, most: number) => (typeof v === "string" ? v.slice(0, most) : ""),
  unit = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : undefined),
  whole = (v: unknown, below: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < below ? (v as number) : undefined);
export type Said =
  | { is: "take"; part: string }
  | { is: "down"; part: string; pad: number; force: number }
  | { is: "up"; part: string; pad: number }
  | { is: "turn"; part: string; knob: number; to: number; /** What it was called where it was turned, since the list can be another by now. */ name?: string }
  | { is: "voice"; at: number; of: number; data: string };
/** What a guest said, or nothing. Anybody can write anything on a line, so all of it is looked at. */
export function understood(m: any): Said | undefined {
  if (!m || typeof m !== "object") return;
  if (typeof m.take === "string") return { is: "take", part: text(m.take, 80) };
  if (Array.isArray(m.down)) {
    const pad = whole(m.down[1], 64), force = unit(m.down[2]);
    return pad === undefined || force === undefined ? undefined : { is: "down", part: text(m.down[0], 80), pad, force: Math.max(0.1, force) };
  }
  if (Array.isArray(m.up)) {
    const pad = whole(m.up[1], 64);
    return pad === undefined ? undefined : { is: "up", part: text(m.up[0], 80), pad };
  }
  if (Array.isArray(m.turn)) {
    const knob = whole(m.turn[1], 64), to = unit(m.turn[2]);
    return knob === undefined || to === undefined ? undefined : { is: "turn", part: text(m.turn[0], 80), knob, to, ...(typeof m.turn[3] === "string" ? { name: text(m.turn[3], 32) } : {}) };
  }
  if (Array.isArray(m.voice)) {
    const of = whole(m.voice[1], Math.ceil(MOST / PIECE) + 1), at = of ? whole(m.voice[0], of) : undefined;
    return !of || at === undefined || typeof m.voice[2] !== "string" || m.voice[2].length > PIECE ? undefined : { is: "voice", at, of, data: m.voice[2] };
  }
}
export const grids = [
  { name: "Sixteenths", steps: 16 },
  { name: "Eighths", steps: 8 },
  { name: "Beats", steps: 4 },
  { name: "As they press", steps: 0 },
];
/** Seconds to wait so that a note lands on the next step. One that is only a little late sounds at once. */
export function wait(cycle: number, cps: number, steps: number): number {
  if (!steps || !(cps > 0)) return 0;
  const past = (((cycle * steps) % 1) + 1) % 1;
  return past < 0.3 ? 0 : (1 - past) / steps / cps;
}
