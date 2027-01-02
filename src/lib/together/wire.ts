// What somebody who writes a part is told about it, and what they may say. Version two of what
// goes over the line; the first is in parts.ts and is still spoken with those who know no other.
import type { Change } from "./score";
import type { Ear } from "./play";

export const SPOKEN = 3;
import { SLOTS, type Slot } from "../patch/phrases";
export { SLOTS, type Slot };
/** Which part of the song something is for: a section, counted from the first, or every one of that name. The name is told as well, since sections can have moved. */
export type To = [section: number, how: "here" | "every", name: string];
export const rights = ["play", "write", "sound", "record"] as const;
export type Right = (typeof rights)[number];
export const rightNames: Record<Right, string> = { play: "Play", write: "Write", sound: "Sound", record: "Record" };
export type Tune = { root: number; scale: number[]; /** What a height is counted in. */ unit: "scale" | "half" | "pitch"; /** The note of the lowest step. */ base: number };
export type Source = {
  id: string; type: string; name: string;
  /** Other instruments that read the same notes. */
  also: string[];
  /** It makes its notes up, and nothing can be written in it. */
  made: boolean;
  locked: boolean;
  tune: Tune;
  rows?: string[];
  /** What each chord is made of. */
  says?: string[];
  rev: number;
  data: Record<string, any>;
  /** The one with the song has been asked about it. */
  asked?: boolean;
  /** There was something else here before, and this took its place. */
  took?: boolean;
};
export type Knob = { name: string; /** Something else moves it. */ moved?: string; locked?: boolean; /** A curve that was drawn for it. */ curve?: { points: number[]; bars: number }; /** It can have one. */ draws?: boolean };
export type Yours = {
  part: string;
  may: Record<Right, boolean>;
  /** Somebody else writes this part now. */
  writer: string;
  sources: Source[];
  knobs: Knob[];
  silent: string;
  /** The section that is heard, and what a change in it means. */
  where: string;
  slots: Slot[];
  on: Slot;
  next?: { slot: Slot; at: number };
  /** It goes back by itself then. */
  fill?: number;
  /** The sections of the song, the one that is heard, and which variation each of them has of its own. Since version three. */
  form?: { name: string; bars: number }[];
  at?: number;
  of?: (Slot | "")[];
  /** One variation in one section, once. */
  once?: { slot: Slot; section: number; at: number; end: number; begun: boolean };
  undo: number;
  redo: number;
  rec: "" | "over" | "instead";
  /** Something here differs from the song as it was. */
  tried: boolean;
  /** Pictures that may be shown, and the one that is. */
  scenes?: { all: string[]; on: string };
  /** Things in the picture that can be struck. */
  strikes?: string[];
  front?: Front;
  /** A part of a bar can go round, for as long as a finger is down. */
  repeats?: boolean;
  /** How it can be heard in the telephone alone. Since version three. */
  ear?: Ear;
  /** Parts where a recording can become a pad. */
  kits?: { id: string; name: string; free: number }[];
};
/** The panel of an instrument as it was drawn, without anything that it is made of. */
export type Front = { w: number; h: number; shell: string; print: string; light: string; key: string; glass: string; ink: string; round: number; pages: { id: string; name: string }[]; parts: FrontPart[] };
export type FrontPart = { id: string; type: string; page: string; x: number; y: number; w: number; h: number; label: string; at: string; size: number; colour?: string; style: string; turned?: number; /** Which knobs it turns, from where to where. */ dests?: { knob: number; axis: "x" | "y"; from: number; till: number }[]; stays?: boolean; home?: number; stops?: number; act?: string; /** Notes, one for each pad or key. */ notes?: number[]; cols?: number; lanes?: { source: string; row: number }[]; form?: string };

const ways = ["go", "copy", "now", "show", "once", "place"] as const;
export type Way = (typeof ways)[number];
export type Wish =
  | { is: "hi"; v: number; me: string }
  | { is: "do"; n: number; part: string; source: string; rev: number; list: unknown[]; /** A variation that does not play now. */ slot?: Slot; to?: To }
  | { is: "slot"; n: number; part: string; slot: Slot; how: Way; /** What is copied. Without it, the one that plays. */ from?: Slot; to?: To }
  | { is: "act"; n: number; part: string; how: "undo" | "redo" | "vary" | "fill" | "clear" | "back"; much: number; source: string; slot?: Slot; to?: To }
  | { is: "rec"; part: string; how: "" | "over" | "instead"; source: string; slot?: Slot; to?: To }
  | { is: "ask"; part: string; source: string; how: "share" | "own" | "catch" }
  | { is: "curve"; n: number; part: string; knob: number; points: number[] | null; bars: number; /** What the knob was called where it was drawn. */ name?: string }
  | { is: "scene"; part: string; name: string }
  | { is: "hit"; part: string; at: number }
  | { is: "note"; part: string; id: string; note: number; force: number }
  | { is: "hold"; part: string; /** Steps in a bar that go round, or the knob that is thrown. */ what: "repeat" | "throw"; at: number; on: boolean; name?: string }
  | { is: "pad"; kit: string; from: number; to: number };
const word = (v: unknown, most = 80) => (typeof v === "string" && v.length <= most ? v : undefined),
  num = (v: unknown, a: number, b: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined),
  one = <T extends string>(v: unknown, of: readonly T[]) => (of.includes(v as T) ? (v as T) : undefined),
  count = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : undefined);
const where = (v: unknown): To | undefined => (Array.isArray(v) && v.length === 3 && Number.isInteger(v[0]) && v[0] >= 0 && v[0] < 16 && (v[1] === "here" || v[1] === "every") && word(v[2]) !== undefined ? [v[0], v[1], v[2]] : undefined);
/** How short something can be that goes round, in parts of a bar. */
export const REPEATS = [2, 4, 8, 16, 32];
/** What is held says so again as often as this, and is let go when it has not been heard for twice as long. */
export const ALIVE = 1000;
/** Changes in one message. A whole kit with everything in it is less. */
export const MANY = 700;
/** What somebody wishes, or nothing at all when it is not quite right. */
export function wished(m: any): Wish | undefined {
  if (!m || typeof m !== "object") return;
  const all = (o: Record<string, unknown>) => (Object.values(o).some((v) => v === undefined) ? undefined : (o as any));
  if (m.hi && typeof m.hi === "object") return all({ is: "hi", v: count(m.hi.v), me: typeof m.hi.me === "string" && /^[a-z0-9]{16,40}$/.test(m.hi.me) ? m.hi.me : undefined });
  if (Array.isArray(m.do)) { const [n, part, source, rev, list, slot, to] = m.do; return all({ ...(slot ? { slot: one(slot, SLOTS) } : {}), ...(to ? { to: where(to) } : {}), is: "do", n: count(n), part: word(part), source: word(source), rev: num(rev, 0, 1e9), list: Array.isArray(list) && list.length <= MANY ? list : undefined }); }
  if (Array.isArray(m.slot)) { const [n, part, slot, how, from, to] = m.slot; return all({ ...(from ? { from: one(from, SLOTS) } : {}), ...(to ? { to: where(to) } : {}), is: "slot", n: count(n), part: word(part), slot: one(slot, SLOTS), how: one(how, ways) }); }
  if (Array.isArray(m.act)) { const [n, part, how, source, much, slot, to] = m.act; return all({ ...(slot ? { slot: one(slot, SLOTS) } : {}), ...(to ? { to: where(to) } : {}), is: "act", n: count(n), part: word(part), how: one(how, ["undo", "redo", "vary", "fill", "clear", "back"]), source: word(source ?? ""), much: num(much ?? 0.3, 0.05, 1) }); }
  if (Array.isArray(m.rec)) { const [part, how, source, slot, to] = m.rec; return all({ ...(slot ? { slot: one(slot, SLOTS) } : {}), ...(to ? { to: where(to) } : {}), is: "rec", part: word(part), how: one(how, ["", "over", "instead"]), source: word(source ?? "") }); }
  if (Array.isArray(m.ask)) { const [part, source, how] = m.ask; return all({ is: "ask", part: word(part), source: word(source), how: one(how, ["share", "own", "catch"]) }); }
  if (Array.isArray(m.curve)) {
    const [n, part, knob, points, bars, name] = m.curve;
    return all({ ...(name ? { name: word(name, 32) } : {}), is: "curve", n: count(n), part: word(part), knob: Number.isInteger(knob) ? num(knob, 0, 63) : undefined, points: points === null ? null : Array.isArray(points) && points.length === 16 && points.every((v) => num(v, 0, 1) !== undefined) ? points.map((v) => +num(v, 0, 1)!.toFixed(3)) : undefined, bars: [0.25, 0.5, 1, 2, 4, 8].includes(bars) ? bars : undefined });
  }
  if (Array.isArray(m.scene)) return all({ is: "scene", part: word(m.scene[0]), name: word(m.scene[1]) });
  if (Array.isArray(m.hit)) return all({ is: "hit", part: word(m.hit[0]), at: Number.isInteger(m.hit[1]) ? num(m.hit[1], 0, 63) : undefined });
  if (Array.isArray(m.note)) return all({ is: "note", part: word(m.note[0]), id: word(m.note[1], 12), note: Number.isInteger(m.note[2]) ? num(m.note[2], 0, 127) : undefined, force: num(m.note[3], 0, 1) });
  if (Array.isArray(m.hold)) { const [part, what, at, on, name] = m.hold; return all({ ...(name ? { name: word(name, 32) } : {}), is: "hold", part: word(part), what: one(what, ["repeat", "throw"]), at: what === "repeat" ? (REPEATS.includes(at) ? at : undefined) : Number.isInteger(at) ? num(at, 0, 63) : undefined, on: on === 1 || on === 0 ? !!on : undefined }); }
  if (Array.isArray(m.pad)) { const [kit, from, to] = m.pad; return all({ is: "pad", kit: word(kit), from: num(from, 0, 1), to: num(to, 0, 1) }); }
}
export type Did = [n: number, source: string, rev: number, refused?: string, instead?: Change[]];
