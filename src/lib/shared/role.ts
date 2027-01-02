// What somebody with a telephone can be in a patch: what they see, what their hands do, and
// what comes of it when several do it at once. Plain data that is saved with the song. Who it
// was that played it is never in here.
import { cleanedCase, blankCase, part, type Case } from "../portable/case";
import type { Kind, Module } from "../patch/modules";
import type { Values } from "../patch/graph";

export const senseKinds = {
  pad: { title: "Touch pad", says: "One finger, two directions" },
  tilt: { title: "Tilt", says: "How the telephone is held, or a thumb pad when it cannot tell" },
  duo: { title: "Two fingers", says: "Where they are, how far apart and how they turn" },
  button: { title: "Button", says: "Pressed, held and let go, as hard as the player chooses" },
  slider: { title: "Slider", says: "One direction, and it stays" },
  map: { title: "Map of the stage", says: "Draw, plant, launch or push where you point" },
} as const;
export type SenseKind = keyof typeof senseKinds;
/** What a finger on the map does to the machine it leads to. */
export const doings = {
  touch: { title: "only points", says: "Sends where the finger is, and nothing else" },
  draw: { title: "draws lines", says: "Each stroke becomes a line in the machine" },
  plant: { title: "plants", says: "A tap puts down a seed, and holding makes it grow" },
  launch: { title: "launches", says: "A flick sends something out, as fast as the finger went" },
  push: { title: "sends waves", says: "A tap sends a wave that moves what it reaches" },
} as const;
export type Does = keyof typeof doings;
export const planes = { all: "the whole stage", left: "the left half", right: "the right half", top: "the upper half", bottom: "the lower half" } as const;
export type Plane = keyof typeof planes;
export const gathers = { mean: "the average of them", sum: "all of them added", strongest: "whoever goes furthest", latest: "whoever moved last" } as const;
export type Gather = keyof typeof gathers;
export const marks = ["circle", "triangle", "square", "diamond", "star", "wave"] as const;
export type Mark = (typeof marks)[number];
export const grids = { "": "at once", "16": "the next sixteenth", "8": "the next eighth", "4": "the next beat", "1": "the next bar" } as const;
export type Sense = {
  id: string;
  kind: SenseKind;
  name: string;
  /** One short line on the telephone. */
  says: string;
  /** From what the hand gives to what goes out. The other way round it is turned about. */
  low: number;
  high: number;
  /** Below 0 most of it comes late, above 0 early. */
  curve: number;
  /** How far from the middle nothing happens. */
  dead: number;
  /** Seconds to follow. */
  smooth: number;
  /** It goes back to where it rests when it is let go. */
  home?: boolean;
  /** Where it rests, and what there is when nobody is there. */
  mid: [x: number, y: number];
  /** When something that happens is let out. */
  grid: keyof typeof grids;
  /** Seconds before the same player can do it again. */
  rest: number;
  /** The notes that a pad or a slider plays, from one end to the other, in steps of the scale. */
  steps: [low: number, high: number];
  does?: Does;
  /** The parts of the machine that something can be made from. With several, the player chooses. */
  into?: string[];
  plane?: Plane;
  /** How many each player may have there. The oldest goes first. */
  most?: number;
  /** Bars before what was made is gone. 0 is for as long as the room is there. */
  life?: number;
  force?: number;
};
export type Role = {
  version: 1;
  name: string;
  /** The invitation: what to do, in one line. */
  says: string;
  colour: string;
  mark: Mark;
  seats: number;
  /** Every seat has ways out of its own, and nobody is mixed with anybody. */
  apart?: boolean;
  gather: Gather;
  /** When nobody is there. */
  empty: "home" | "stay";
  /** Seconds to settle when somebody comes or goes. */
  settle: number;
  /** What somebody made, when they leave. */
  leaves: "stay" | "go";
  senses: Sense[];
  look?: Case;
  /** What in the patch lights up the telephone: something that gives hits or notes. */
  light?: Answer[];
  /** A value that is shown on it. */
  shows?: Answer;
  /** A player is told when something they sent out plays a note. */
  own: boolean;
};
export type Answer = { node: string; row?: string };
export const MOST_SENSES = 8, MOST_SEATS = 16, MOST_APART = 4;
export const palette = ["#ffb02e", "#57a0ff", "#2fe0b5", "#ff5d8f", "#a88cff", "#c9f26b", "#ff6f47", "#6fe3ff"];

const ids = "abcdefghijklmnopqrstuvwxyz0123456789";
const newId = () => "s" + Array.from({ length: 5 }, () => ids[Math.floor(Math.random() * ids.length)]).join("");
export function sense(kind: SenseKind, more: Partial<Sense> = {}): Sense {
  return {
    id: newId(), kind, name: senseKinds[kind].title, says: "", low: 0, high: 1, curve: 0, dead: kind === "tilt" ? 0.06 : 0, smooth: kind === "button" ? 0 : 0.08, grid: "", rest: 0, steps: [0, 9], mid: [0.5, 0.5],
    ...(kind === "tilt" ? { home: true } : {}), ...(kind === "map" ? { does: "draw" as const, into: [], plane: "all" as const, most: 6, life: 0, force: 14 } : {}), ...more,
  };
}
export const firstRole = (more: Partial<Role> = {}): Role => ({
  version: 1, name: "Player", says: "Slide your finger", colour: palette[0], mark: "circle", seats: 4, gather: "mean", empty: "home", settle: 0.8, leaves: "stay", own: true, senses: [{ ...sense("pad"), id: "pad", name: "Touch" }], ...more,
});

// --- what comes out ---------------------------------------------------------------------
export type Way = { key: string; name: string; kind: Kind; unit: string };
const mod = (key: string, name: string, unit = "0–1"): Way => ({ key, name, kind: "mod", unit }), hit = (key: string, name: string): Way => ({ key, name, kind: "rhythm", unit: "event" });
/** Everything that one control gives, by itself. */
export const waysOf = (s: Sense): Way[] => ({
  pad: [mod("x", "across"), mod("y", "up"), mod("speed", "speed"), mod("held", "held", "0 or 1"), hit("down", "touch"), hit("up", "let go"), { key: "note", name: "notes", kind: "notes" as Kind, unit: "note" }],
  tilt: [mod("x", "sideways"), mod("y", "forward"), hit("shake", "shake")],
  duo: [mod("x", "across"), mod("y", "up"), mod("wide", "apart"), mod("turn", "turned"), mod("held", "held", "0 or 1"), hit("down", "touch")],
  button: [mod("force", "strength"), mod("held", "held", "0 or 1"), hit("down", "press"), hit("up", "let go")],
  slider: [mod("x", "value"), { key: "note", name: "notes", kind: "notes" as Kind, unit: "note" }],
  map: [mod("x", "across"), mod("y", "up"), mod("held", "held", "0 or 1"), hit("down", "touch"), hit("up", "let go")],
})[s.kind];
export type Exit = { id: string; name: string; kind: Kind; sense: string; key: string; seat?: number; unit: string };
const known = new WeakMap<Role, Exit[]>();
/** The ways out of a role. The first is all of it, for a machine or for a Gathering. */
export function exitsIn(r: Role): Exit[] {
  let all = known.get(r);
  if (!all) {
    const seats = r.apart ? Array.from({ length: Math.min(MOST_APART, r.seats) }, (_, i) => i + 1) : [0];
    all = [{ id: "all", name: "everything", kind: "mod", sense: "", key: "", unit: "" }, ...r.senses.flatMap((s) => seats.flatMap((n) => waysOf(s).map((w): Exit => ({ id: `${s.id}_${w.key}${n ? "-" + n : ""}`, name: `${r.senses.length > 1 ? s.name + " " : ""}${w.name}${n ? " · " + n : ""}`, kind: w.kind, sense: s.id, key: w.key, unit: w.unit, ...(n ? { seat: n } : {}) }))))];
    known.set(r, all);
  }
  return all;
}
const shapes = new Map<string, Module>();
/** The module of this role: as tall as it has ways out. */
export function seated(base: Module, r: Role): Module {
  // Only as many as somebody can see at once. The rest are in the list of a cable and in the lab.
  const h = Math.max(base.h, 34 * exitsIn(r).length + 8), key = String(h);
  let m = shapes.get(key);
  if (!m) shapes.set(key, (m = { ...base, h }));
  return m;
}
export const roleValues = (role: Role): Values => ({ role });

// --- from a hand to a number --------------------------------------------------------------
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** What goes out for what a finger gave, 0 to 1. Nothing about time in here. */
export function bentBy(s: Sense, u: number): number {
  let v = clamp(u);
  if (s.dead) { const d = v - 0.5, a = Math.abs(d); v = a <= s.dead ? 0.5 : 0.5 + Math.sign(d) * ((a - s.dead) / (0.5 - s.dead)) * 0.5; }
  if (s.curve) v = v ** (2 ** (-s.curve * 2));
  return clamp(s.low + (s.high - s.low) * v);
}
/** What many hands are together, each of them 0 to 1, counted from where it rests. */
export function gathered(how: Gather, list: { v: number; at: number }[], or: number, mid = 0.5): number {
  if (!list.length) return or;
  if (how === "latest") return list.reduce((a, b) => (b.at > a.at ? b : a)).v;
  if (how === "strongest") return list.reduce((a, b) => (Math.abs(b.v - mid) > Math.abs(a.v - mid) ? b : a)).v;
  if (how === "sum") return clamp(mid + list.reduce((n, k) => n + k.v - mid, 0));
  return list.reduce((n, k) => n + k.v, 0) / list.length;
}
/** A place in the part of the stage that a map reaches, 0 to 1 both ways. */
export const inPlane = (p: Plane | undefined, x: number, y: number): [number, number] => (p === "left" ? [x / 2, y] : p === "right" ? [0.5 + x / 2, y] : p === "top" ? [x, 0.5 + y / 2] : p === "bottom" ? [x, y / 2] : [x, y]);

// --- the telephone --------------------------------------------------------------------------
/** A telephone for a role that nobody has designed one for. Everything that can be done is on it, as large as there is room for. */
export function plainLook(r: Role): Case {
  const w = 390, h = 690, wants = (s: Sense) => (s.kind === "map" ? 4.2 : s.kind === "slider" ? 1 : s.kind === "button" ? (r.senses.length === 1 ? 3 : 1.5) : 3), list = r.senses, all = list.reduce((n, s) => n + wants(s), 0) || 1, top = 58, left = h - top - 78;
  let y = top;
  const parts = list.flatMap((s, i) => {
    const tall = (left * wants(s)) / all - 12, at = y;
    y += tall + 12;
    return [part("sense", { id: "c" + i, x: 14, y: at, w: w - 28, h: Math.max(64, tall), label: s.name, sense: s.id, colour: r.colour })];
  });
  return blankCase({
    w, h, round: 0, sides: "none", screws: "none", wear: 0, seed: 7, shell: "#0b0c12", print: "#eef0fa", light: r.colour, key: "#1a1c28", glass: "#12141d", ink: r.colour, pages: [{ id: "a", name: "1" }],
    parts: [part("label", { id: "says", x: 14, y: 12, w: w - 28, h: 36, label: r.says, size: 21, colour: "#eef0fa" }), ...parts, part("answer", { id: "answer", x: 14, y: h - 68, w: w - 28, h: 54, label: "" })],
  });
}
/** The telephone as it was designed, without what has gone since. */
export const lookOf = (r: Role): Case => r.look ?? plainLook(r);
/** What could be said about it before somebody takes it up. */
export function trouble(r: Role): string[] {
  const shown = new Set(lookOf(r).parts.flatMap((k) => (k.type === "sense" && k.sense ? [k.sense] : [])));
  return r.senses.filter((s) => !shown.has(s.id)).map((s) => `${s.name} is not on the telephone, so nobody can use it.`);
}

// --- from a file --------------------------------------------------------------------------------
const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or),
  word = (v: any, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, most) : ""),
  one = <T extends string>(v: any, of: readonly T[] | Record<T, unknown>, or: T): T => (typeof v === "string" && (Array.isArray(of) ? of.includes(v as T) : Object.hasOwn(of, v)) ? (v as T) : or);
export function cleanedRole(raw: any): Role {
  const b = firstRole();
  if (!raw || typeof raw !== "object") return b;
  const seen = new Set<string>(),
    senses = (Array.isArray(raw.senses) ? raw.senses : []).filter((s: any) => /^[a-z][a-z0-9]{0,11}$/.test(s?.id) && s.id !== "all" && Object.hasOwn(senseKinds, s?.kind) && !seen.has(s.id) && seen.add(s.id)).slice(0, MOST_SENSES).map((s: any): Sense => {
      const or = sense(s.kind), steps = Array.isArray(s.steps) ? s.steps : or.steps;
      return {
        id: s.id, kind: s.kind, name: word(s.name, 24).trim() || or.name, says: word(s.says, 80), low: num(s.low, 0, 1, 0), high: num(s.high, 0, 1, 1), curve: num(s.curve, -1, 1, 0), dead: num(s.dead, 0, 0.45, or.dead), smooth: num(s.smooth, 0, 4, or.smooth), ...(s.home === true ? { home: true } : {}),
        grid: one(s.grid, grids, ""), rest: num(s.rest, 0, 8, 0), mid: [num(s.mid?.[0], 0, 1, 0.5), num(s.mid?.[1], 0, 1, 0.5)], steps: [Math.round(num(steps[0], -28, 28, 0)), Math.round(num(steps[1], -28, 28, 9))],
        ...(s.kind === "map" ? { does: one(s.does, doings, "touch"), into: [...new Set<string>((Array.isArray(s.into) ? s.into : [s.into]).filter((k: any) => typeof k === "string" && /^[\w-]{1,40}$/.test(k)))].slice(0, 5), plane: one(s.plane, planes, "all"), most: Math.round(num(s.most, 1, 24, 6)), life: num(s.life, 0, 64, 0), force: num(s.force, 1, 40, 14) } : {}),
      };
    }),
    look = cleanedCase(raw.look), answer = (v: any): Answer[] => (v && /^[\w-]{1,40}$/.test(v.node) ? [{ node: v.node, ...(typeof v.row === "string" && /^[\w-]{1,40}$/.test(v.row) ? { row: v.row } : {}) }] : []),
    light = (Array.isArray(raw.light) ? raw.light : []).slice(0, 8).flatMap(answer), [shows] = answer(raw.shows);
  return {
    version: 1, name: word(raw.name, 24).trim() || b.name, says: word(raw.says, 80), colour: /^#[0-9a-f]{6}$/i.test(raw.colour) ? raw.colour.toLowerCase() : b.colour, mark: one(raw.mark, marks, "circle"), seats: Math.round(num(raw.seats, 1, MOST_SEATS, 4)), ...(raw.apart === true ? { apart: true } : {}),
    gather: one(raw.gather, gathers, "mean"), empty: one(raw.empty, ["home", "stay"] as const, "home"), settle: num(raw.settle, 0.05, 8, 0.8), leaves: one(raw.leaves, ["stay", "go"] as const, "stay"), senses, own: raw.own !== false, ...(look ? { look } : {}), ...(light.length ? { light } : {}), ...(shows ? { shows } : {}),
  };
}
/** The same role among modules with other names, as in a copy. */
export function recast(r: Role, ids: Map<string, string>): Role {
  const of = (a: Answer) => ({ ...a, node: ids.get(a.node) ?? a.node });
  return { ...r, ...(r.light ? { light: r.light.map(of) } : {}), ...(r.shows ? { shows: of(r.shows) } : {}) };
}
