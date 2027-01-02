// A machine that somebody has built: things on a surface, and rules about what happens
// between them. Plain data, so it can be saved, undone, shared and copied into another.
// Nothing in here moves. The engine does that, with the same parts for every machine.
import { TAU, clamp, cos, rad, sin } from "./maths";

export type Kind = "body" | "emitter" | "path" | "switch" | "joint" | "field" | "zone" | "cells" | "plant" | "clock" | "memory" | "signal" | "note";
/** A number that is written down, or one that is read while the machine runs. */
export type Num = number | Live;
export type Op = { op: "+" | "-" | "*" | "/" | "%"; by: Num };
export type Live = {
  /** What is read, one of `reads`. */
  read: string;
  /** Whose: "it" and "other" in a rule, the id of a part, or "#tag" for all that carry it. */
  of?: string;
  /** The other end of a distance. */
  to?: string;
  /** From this range into that one. Without them the number goes on as it is. */
  range?: [low: number, high: number];
  into?: [low: number, high: number];
  /** Below 0 it rises late, above 0 early. */
  curve?: number;
  /** It may go outside the range. */
  loose?: boolean;
  /** Bars it takes to follow. */
  smooth?: number;
  then?: Op[];
};
export type Part = {
  id: string;
  kind: Kind;
  name?: string;
  off?: boolean;
  /** Everything about it that is a number. */
  v: Record<string, Num>;
  /** Everything about it that is chosen. */
  o: Record<string, string>;
  /** The line of a path: x and y in turn, before it is moved, turned and stretched. */
  points?: number[];
  /** Cells that are alive when it begins, a row at a time. */
  live?: string[];
  /** How many neighbours a cell needs to be born, and to stay. */
  born?: number[];
  stay?: number[];
  /** Which cells count as neighbours: 25 places round the cell, which is the one in the middle. */
  near?: string;
  /** Which part this was made from. Every rule about that one is about this one too. */
  like?: string;
};
export type When = {
  on: string;
  of?: string;
  /** Only this one, or "#tag". */
  by?: string;
  way?: string;
  /** What is watched, and the line it goes over. */
  read?: string;
  level?: Num;
  /** How long, for something that stays. */
  long?: number;
};
export type Cond = { is: "compare"; a: Num; op: "<" | ">" | "=" | "≠"; b: Num } | { is: "chance"; p: Num } | { is: "every"; n: number; at: number };
export type Action = {
  do: string;
  to?: string;
  key?: string;
  value?: Num;
  text?: string;
  /** Bars before it is done. */
  after?: Num;
  /** Bars it takes to get there. */
  glide?: number;
  /** For playing: which step, how hard, how long, and what sounds with it. */
  pitch?: Num;
  force?: Num;
  long?: Num;
  chord?: number[];
  /** It sounds until this happens, and not for a fixed time. */
  until?: "" | "leave" | "release";
  /** Do it once for each of these: living cells, branches, or everything with a tag. */
  each?: string;
  column?: Num;
  row?: Num;
};
export type Rule = { id: string; name?: string; off?: boolean; when: When; if: Cond[]; /** One of the conditions is enough. */ any?: boolean; do: Action[]; /** Bars before the same thing can set it off again. */ rest: number };
export type Out = { id: string; name: string; kind: "notes" | "hits" | "level"; off?: boolean; v: Record<string, Num>; o: Record<string, string> };
export type Knob = { id: string; name: string; min: number; max: number; value: number; unit?: string };
/** Parts and rules that belong together: something that can be kept, copied and run at a pace of its own. */
export type Mechanism = { id: string; name: string; parts: string[]; rules: string[]; off?: boolean; v: Record<string, Num>; o: Record<string, string>; /** Shown as one thing. */ shut?: boolean; /** What it brings out, as "part/value". */ knobs: string[] };
/** Something a hand did while it ran: at which bar, to what. */
export type Touch = { at: number; do: "send" | "move" | "throw" | "set" | "tap" | "reset" | "push" | "launch" | "grow" | "clear"; /** For a reset: "things" or "rules". */ of: string; x?: number; y?: number; value?: number; /** A launch: how fast across and up, for how long, and which number it remembers. A push: how far it reaches. */ vx?: number; vy?: number; life?: number; kept?: number; reach?: number; /** Whose hand it was, while they are here. It is never saved. */ by?: string };
export type Machine = {
  version: 1;
  name: string;
  /** What to try, for whoever opens it. */
  about?: string;
  by?: string;
  seed: number;
  /** The same every time it starts over, or a new throw of the same dice. */
  locked: boolean;
  /** It starts over after so many bars, at each section with -1, or runs on with 0. */
  again: number;
  parts: Part[];
  rules: Rule[];
  outs: Out[];
  knobs: Knob[];
  groups: Mechanism[];
  /** What was done by hand, played again. */
  touches?: Touch[];
};

// --- how much there may be ----------------------------------------------------------
export const MOST = { parts: 120, rules: 160, outs: 12, knobs: 12, groups: 24, points: 160, side: 32, bodies: 160, nodes: 320, waiting: 400, chain: 24, perBar: 1500, notes: 96, touches: 2000, text: 280 };
/** Steps in a bar. Everything between two of them is worked out from where it was and where it is. */
export const STEPS = 192;

// --- what there is to know about each part ------------------------------------------------
export type Prop = { key: string; label: string; min: number; max: number; step: number; value: number; unit?: string; log?: boolean; says?: string };
export type Choice = { key: string; label: string; options: [value: string, label: string][]; value: string; /** A part of this kind, or none. */ part?: Kind; /** Something somebody writes. */ free?: boolean; says?: string };
const p = (key: string, label: string, min: number, max: number, step: number, value: number, unit = "", says = "", log = false): Prop => ({ key, label, min, max, step, value, unit, ...(says ? { says } : {}), ...(log ? { log } : {}) });
const c = (key: string, label: string, options: [string, string][], value = options[0]?.[0] ?? "", says = ""): Choice => ({ key, label, options, value, ...(says ? { says } : {}) });
const one = (key: string, label: string, part: Kind, says = ""): Choice => ({ key, label, options: [], value: "", part, ...(says ? { says } : {}) });
const tag: Choice = { key: "tag", label: "tag", options: [], value: "", free: true, says: "A word that rules can ask for, so that they mean only these" };
const place = [p("x", "across", -40, 40, 0.05, 0), p("y", "height", -40, 40, 0.05, 0)];
const TURN = p("turn", "turned", -3600, 3600, 1, 0, "°");
export type About = { title: string; many: string; says: string; props: Prop[]; choices: Choice[]; /** Can be read, though nobody sets it. */ reads: [key: string, label: string][] };
export const about: Record<Kind, About> = {
  body: {
    title: "Dot", many: "Dots", says: "Something that moves: along a path, on a pendulum or freely",
    props: [...place, p("speed", "speed", -64, 64, 0.05, 2, "a bar", "How far it goes in a bar, or how many laps. Below zero it goes the other way."), p("heading", "heading", -360, 360, 1, 0, "°"), p("at", "starts at", 0, 1, 0.005, 0, "", "How far along the path it begins"), p("mass", "mass", 0.05, 50, 0.05, 1, "", "", true), p("size", "size", 0.04, 3, 0.01, 0.16), p("life", "life", 0, 64, 0.125, 0, "bars", "How long it stays. 0 is for ever."), p("bounce", "bounce", 0, 1.2, 0.01, 1, "", "How much of its speed is left when it has hit something"), p("kept", "memory", -1000, 1000, 0.01, 0, "", "A number it carries with it")],
    choices: [one("on", "moves on", "path", "Without a path it is free, and fields and walls act on it"), c("pace", "speed is", [["far", "distance in a bar"], ["laps", "laps in a bar"]], "far", "Laps stay in time when the path is reshaped"), c("still", "when pushed", [["", "goes along"], ["yes", "stays where it is put"]], "", "What fields and hits do to it. A hand and a rule can still move it."), c("solid", "solid", [["", "passes through others"], ["yes", "bounces off others"]]), tag],
    reads: [["along", "place on the path"], ["age", "age"], ["laps", "laps"], ["swing", "angle of the pendulum"], ["impact", "force of the hit"]],
  },
  emitter: {
    title: "Emitter", many: "Emitters", says: "Sends out dots, when a rule asks for it",
    props: [...place, p("speed", "speed", -64, 64, 0.05, 4, "a bar"), p("heading", "heading", -360, 360, 1, 90, "°"), p("spread", "spread", 0, 360, 1, 20, "°"), p("life", "life", 0, 64, 0.125, 2, "bars"), p("most", "at most", 1, 100, 1, 12, "dots"), p("mass", "mass", 0.05, 50, 0.05, 1, "", "", true), p("size", "size", 0.04, 3, 0.01, 0.12), p("bounce", "bounce", 0, 1.2, 0.01, 1), p("at", "starts at", 0, 1, 0.005, 0), p("kept", "memory", -1000, 1000, 0.01, 0)],
    choices: [one("on", "sends them on", "path"), c("pace", "speed is", [["far", "distance in a bar"], ["laps", "laps in a bar"]]), c("full", "when it is full", [["wait", "waits"], ["oldest", "the oldest goes"]]), c("solid", "solid", [["", "pass through others"], ["yes", "bounce off others"]]), tag],
    reads: [["count", "dots that are out"]],
  },
  path: {
    title: "Path", many: "Paths", says: "A line you draw. It can be a track, a wall, something that is crossed, or all three",
    props: [p("x", "moved across", -40, 40, 0.05, 0), p("y", "moved up", -40, 40, 0.05, 0), TURN, p("size", "stretched", 0.05, 8, 0.01, 1, "×", "", true), p("twist", "twist", -360, 360, 1, 0, "°", "Turns the outside more than the middle"), p("morph", "towards the other", 0, 1, 0.01, 0, "", "How far it has become the path it turns into")],
    choices: [c("wall", "wall", [["", "lets dots through"], ["yes", "stops dots"]]), c("gate", "crossed", [["yes", "notices what crosses it"], ["", "notices nothing"]], "yes"), c("end", "at the end", [["round", "goes round"], ["bounce", "turns back"], ["stop", "stops"], ["fall", "falls off"], ["on", "goes on to another path"]]), one("next", "goes on to", "path"), one("into", "turns into", "path"), c("pivot", "turns about", [["middle", "its middle"], ["start", "its beginning"]])],
    reads: [["length", "length"], ["count", "dots on it"]],
  },
  switch: {
    title: "Switch", many: "Switches", says: "Where one track leads into another. Open, it sends dots over",
    props: [p("at", "place on the track", 0, 1, 0.005, 0.5), p("open", "open", 0, 1, 1, 0), p("toAt", "comes in at", 0, 1, 0.005, 0)],
    choices: [one("on", "on track", "path"), one("to", "leads to", "path")],
    reads: [],
  },
  joint: {
    title: "Joint", many: "Joints", says: "Holds a dot: a pendulum it swings from, or a spring that pulls it",
    props: [...place, p("length", "length", 0.05, 20, 0.05, 3), p("pull", "gravity", 0, 2000, 1, 60, "", "How fast a pendulum falls", true), p("stiff", "stiffness", 0, 2000, 1, 40, "", "How hard a spring pulls", true), p("drag", "friction", 0, 20, 0.01, 0, "", "How soon it comes to rest"), p("start", "starts at", -180, 180, 1, 60, "°")],
    choices: [c("form", "is a", [["swing", "pendulum"], ["spring", "spring"]]), one("a", "holds", "body"), one("b", "and", "body", "A spring between two dots. Without it the spring sits in its own place")],
    reads: [["swing", "angle"], ["stretch", "stretch"]],
  },
  field: {
    title: "Field", many: "Fields", says: "Pushes or pulls the dots that are free",
    props: [...place, p("strength", "strength", -2000, 2000, 1, 60, "", "Below zero it pushes away"), p("reach", "reach", 0, 40, 0.1, 0, "", "How far it is felt. 0 is everywhere."), TURN],
    choices: [c("form", "does", [["pull", "pulls to the middle"], ["swirl", "sweeps round"], ["flow", "blows one way"], ["drag", "slows down"]]), one("follow", "goes with", "body")],
    reads: [["count", "dots in it"]],
  },
  zone: {
    title: "Zone", many: "Zones", says: "A place. It knows who comes, who stays and who leaves",
    props: [...place, p("w", "width", 0.1, 40, 0.05, 3), p("h", "tall", 0.1, 40, 0.05, 3)],
    choices: [c("form", "shape", [["round", "round"], ["box", "square"]]), one("follow", "goes with", "body")],
    reads: [["count", "dots in it"]],
  },
  cells: {
    title: "Cells", many: "Cells", says: "Squares that live and die by their neighbours",
    props: [...place, p("w", "width", 0.5, 40, 0.1, 8), p("h", "tall", 0.5, 40, 0.1, 8)],
    choices: [c("edge", "at the edge", [["round", "goes on at the other side"], ["", "nothing is there"]])],
    reads: [["alive", "how many live"], ["density", "part that lives"], ["generation", "generation"], ["births", "born last"], ["deaths", "died last"]],
  },
  plant: {
    title: "Plant", many: "Plants", says: "Grows branch by branch, and remembers where each came from",
    props: [...place, p("heading", "heading", -360, 360, 1, 90, "°"), p("reach", "length of a step", 0.05, 4, 0.05, 0.6), p("bend", "bends", 0, 180, 1, 18, "°", "How much each step may turn"), p("fork", "forks", 0, 1, 0.01, 0.2, "", "The chance that a tip becomes two"), p("angle", "angle of a fork", 0, 180, 1, 35, "°"), p("room", "needs room", 0, 4, 0.05, 0.35, "", "A tip that has others this close stops growing"), p("most", "at most", 2, 300, 1, 120, "branches"), p("lean", "leans to fields", -1, 1, 0.01, 0), p("drift", "memory drifts", 0, 12, 0.1, 1, "", "How far the number a branch carries may be from the one it grew from")],
    choices: [],
    reads: [["count", "branches"], ["tips", "tips that grow"], ["deepest", "generations"]],
  },
  clock: {
    title: "Clock", many: "Clocks", says: "Ticks in a time of its own",
    props: [p("every", "every", 0.0078125, 64, 0.0078125, 0.25, "bars", "", true), p("shift", "shifted", 0, 1, 0.005, 0, "", "How far into its own time it begins"), p("run", "runs", -1, 1, 1, 1, "", "0 stands still, and below zero it runs backwards"), p("round", "counts to", 1, 64, 1, 8)],
    choices: [],
    reads: [["count", "count"], ["phase", "phase"], ["ticks", "ticks since it began"]],
  },
  memory: {
    title: "Memory", many: "Memories", says: "A number that rules write and read",
    props: [p("value", "begins at", -10000, 10000, 0.01, 0), p("low", "lowest", -10000, 10000, 0.01, 0), p("high", "highest", -10000, 10000, 0.01, 8)],
    choices: [c("over", "past the end", [["round", "begins again"], ["stop", "stays there"]]), c("resets", "goes back", [["", "when the machine starts over"], ["1", "every bar"], ["2", "every 2 bars"], ["4", "every 4 bars"], ["8", "every 8 bars"], ["16", "every 16 bars"]])],
    reads: [],
  },
  signal: {
    title: "Signal", many: "Signals", says: "A name that rules send and listen for. As a way in, something in the patch can send it",
    props: [p("value", "value", -1000, 1000, 0.01, 0)],
    choices: [c("way", "comes from", [["", "rules in here"], ["in", "outside, as hits"], ["level", "outside, as movement"], ["out", "in here, for others"]])],
    reads: [["force", "force"], ["note", "note"]],
  },
  note: { title: "Note", many: "Notes", says: "Words on the surface. They do nothing", props: [...place], choices: [{ key: "text", label: "text", options: [], value: "", free: true }], reads: [] },
};
/** An output is a part of its own kind: what is played there, and how. */
export const scales: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11], "minor pentatonic": [0, 3, 5, 7, 10], "major pentatonic": [0, 2, 4, 7, 9], "whole tone": [0, 2, 4, 6, 8, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const rootNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const grids: [string, string][] = [["", "as it happens"], ["64", "1/64"], ["48", "1/48"], ["32", "1/32"], ["24", "1/24"], ["16", "1/16"], ["12", "1/12"], ["8", "1/8"], ["6", "1/6"], ["4", "1/4"], ["3", "1/3"], ["2", "1/2"], ["1", "a bar"]];
export const voices: [string, string][] = [["glass", "Glass"], ["pluck", "Pluck"], ["bass", "Bass"], ["soft", "Soft"], ["kick", "Kick"], ["snare", "Snare"], ["hat", "Hat"], ["wood", "Wood"], ["bell", "Bell"]];
export const outProps: Prop[] = [
  p("octave", "octave", 0, 8, 1, 4), p("step", "higher by", -48, 48, 1, 0, "steps", "Moves everything that is played here, in steps of the scale"), p("swing", "swing", 0, 0.6, 0.01, 0, "", "How late every second place in the grid is"), p("long", "length", 0.01, 8, 0.01, 0.125, "bars", "Where the rule does not say how long", true), p("force", "force", 0, 1, 0.01, 1), p("most", "at once", 1, 16, 1, 6, "notes", "The softest are left out when there are more"), p("value", "value", -1000, 1000, 0.01, 0, "", "What comes out of a level"), p("smooth", "smooth", 0, 8, 0.01, 0, "bars"),
];
export const outChoices: Choice[] = [
  c("grid", "in time", grids, "", "A note waits for the next place in the grid"),
  c("scale", "scale", [["", "as the patch"], ...Object.keys(scales).map((k): [string, string] => [k, k]), ["free", "no steps at all"]]),
  c("root", "root", [["", "as the patch"], ...rootNames.map((k): [string, string] => [k, k])]),
  c("over", "a new note", [["ring", "lets the others ring"], ["cut", "ends the one before"]]),
  c("voice", "tried with", voices, "glass", "What you hear in here, before it is connected to an instrument"),
];
export const groupProps: Prop[] = [p("rate", "pace", 0, 16, 0.01, 1, "×", "How fast time goes for everything in it"), p("run", "runs", 0, 1, 1, 1)];

export const uid = () => Math.random().toString(36).slice(2, 8);
export const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export const isLive = (v: any): v is Live => !!v && typeof v === "object" && typeof v.read === "string";
export const partOf = (m: Machine, id = "") => m.parts.find((k) => k.id === id);
/** The same part, or one that was made from it. */
export const akin = (m: Machine, id: string | undefined, want: string) => id === want || (!!id && partOf(m, id)?.like === want);
export const outOf = (m: Machine, id = "") => m.outs.find((k) => k.id === id);
/** Everything with values that a rule can change: parts, outputs, mechanisms and the machine's knobs. */
export function propsOf(m: Machine, id: string): { title: string; props: Prop[]; choices: Choice[]; reads: [string, string][] } | undefined {
  const k = partOf(m, id);
  if (k) return { ...about[k.kind], title: called(m, id) };
  if (outOf(m, id)) return { title: called(m, id), props: outProps, choices: outChoices, reads: [] };
  if (m.groups.some((g) => g.id === id)) return { title: called(m, id), props: groupProps, choices: [], reads: [] };
  const knob = m.knobs.find((a) => a.id === id);
  if (knob) return { title: knob.name, props: [], choices: [], reads: [["value", knob.name]] };
}
/** What something is called, with a number where nobody has given it a name. */
export function called(m: Machine, id = ""): string {
  if (id === "it") return "it";
  if (id === "other") return "the other one";
  if (id.startsWith("#")) return "every " + id.slice(1);
  const k = partOf(m, id);
  if (k) {
    if (k.name) return k.name;
    const same = m.parts.filter((o) => o.kind === k.kind && !o.name);
    return about[k.kind].title + (same.length > 1 ? " " + (same.indexOf(k) + 1) : "");
  }
  return outOf(m, id)?.name ?? m.groups.find((g) => g.id === id)?.name ?? m.knobs.find((a) => a.id === id)?.name ?? "something that is gone";
}
export const groupAt = (m: Machine, id: string) => m.groups.find((g) => g.parts.includes(id) || g.rules.includes(id));

// --- making -----------------------------------------------------------------------------
const defaults = (props: Prop[], choices: Choice[]) => ({ v: Object.fromEntries(props.map((a) => [a.key, a.value])) as Record<string, Num>, o: Object.fromEntries(choices.map((a) => [a.key, a.value])) });
export function part(kind: Kind, v: Record<string, Num> = {}, o: Record<string, string> = {}, more: Partial<Part> = {}): Part {
  const base = defaults(about[kind].props, about[kind].choices);
  return {
    id: uid(), kind, v: { ...base.v, ...v }, o: { ...base.o, ...o },
    ...(kind === "path" ? { points: [-2, 0, 2, 0] } : {}),
    ...(kind === "cells" ? { live: Array(12).fill("............"), born: [3], stay: [2, 3], near: NEAR } : {}),
    ...more,
  };
}
/** The eight cells round one. */
export const NEAR = "......xxx..x.x..xxx......";
export const out = (name: string, kind: Out["kind"] = "notes", v: Record<string, Num> = {}, o: Record<string, string> = {}): Out => {
  const base = defaults(outProps, outChoices);
  return { id: uid(), name, kind, v: { ...base.v, ...v }, o: { ...base.o, ...o } };
};
export const rule = (when: When, acts: Action[], more: Partial<Rule> = {}): Rule => ({ id: uid(), when, if: [], do: acts, rest: 0, ...more });
export const play = (to: string, more: Partial<Action> = {}): Action => ({ do: "play", to, pitch: 0, force: 0.8, ...more });
export const read = (what: string, of = "it", range?: [number, number], into?: [number, number], more: Partial<Live> = {}): Live => ({ read: what, of, ...(range && into ? { range, into } : {}), ...more });
export function blankMachine(): Machine {
  return { version: 1, name: "Machine", seed: 1, locked: true, again: 0, parts: [], rules: [], outs: [out("Notes")], knobs: [], groups: [] };
}
export const group = (name: string, parts: string[], rules: string[], more: Partial<Mechanism> = {}): Mechanism => ({ id: uid(), name, parts, rules, v: { rate: 1, run: 1 }, o: {}, knobs: [], ...more });

// --- shapes ---------------------------------------------------------------------------------
export const isClosed = (points: number[]) => points.length > 4 && Math.hypot(points[0] - points.at(-2)!, points[1] - points.at(-1)!) < 1e-6;
/** The line of a path where its values have put it. */
export function shaped(points: number[], v: { x: number; y: number; turn: number; size: number; twist: number; morph: number }, about: string, into?: number[]): Float64Array {
  let raw = points;
  if (into && v.morph) {
    // Both lines are walked at the same pace, so any one can become any other.
    const a = evenly(points, 64),
      b = evenly(into, 64);
    raw = a.map((k, i) => k + (b[i] - k) * v.morph);
  } else if (v.twist) raw = evenly(points, Math.max(points.length / 2, 48));
  const n = raw.length / 2,
    out = new Float64Array(raw.length);
  let cx = 0,
    cy = 0,
    far = 1e-6;
  if (about === "start") ((cx = raw[0]), (cy = raw[1]));
  else {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      box[0] = Math.min(box[0], raw[2 * i]);
      box[1] = Math.min(box[1], raw[2 * i + 1]);
      box[2] = Math.max(box[2], raw[2 * i]);
      box[3] = Math.max(box[3], raw[2 * i + 1]);
    }
    cx = (box[0] + box[2]) / 2;
    cy = (box[1] + box[3]) / 2;
  }
  if (v.twist) for (let i = 0; i < n; i++) far = Math.max(far, Math.sqrt((raw[2 * i] - cx) ** 2 + (raw[2 * i + 1] - cy) ** 2));
  const still = rad(v.turn);
  let co = cos(still),
    si = sin(still);
  for (let i = 0; i < n; i++) {
    const dx = raw[2 * i] - cx,
      dy = raw[2 * i + 1] - cy;
    if (v.twist) {
      const a = still + rad(v.twist) * (Math.sqrt(dx * dx + dy * dy) / far);
      co = cos(a);
      si = sin(a);
    }
    out[2 * i] = cx + v.x + (dx * co - dy * si) * v.size;
    out[2 * i + 1] = cy + v.y + (dx * si + dy * co) * v.size;
  }
  return out;
}
/** The same line with so many points, equally far from each other. */
export function evenly(points: ArrayLike<number>, n: number): number[] {
  const m = points.length / 2,
    far = [0];
  for (let i = 1; i < m; i++) far.push(far[i - 1] + Math.sqrt((points[2 * i] - points[2 * i - 2]) ** 2 + (points[2 * i + 1] - points[2 * i - 1]) ** 2));
  const out: number[] = [];
  for (let k = 0, i = 1; k < n; k++) {
    const d = (far[m - 1] * k) / (n - 1);
    while (i < m - 1 && far[i] < d) i++;
    const u = far[i] > far[i - 1] ? (d - far[i - 1]) / (far[i] - far[i - 1]) : 0;
    out.push(points[2 * i - 2] + (points[2 * i] - points[2 * i - 2]) * u, points[2 * i - 1] + (points[2 * i + 1] - points[2 * i - 1]) * u);
  }
  return out;
}
export const circle = (r: number, n = 48, x = 0, y = 0) => Array.from({ length: n + 1 }, (_, i) => [+(x + r * cos((TAU * (i % n)) / n)).toFixed(3), +(y + r * sin((TAU * (i % n)) / n)).toFixed(3)]).flat();
export const spiral = (turns: number, inner: number, outer: number, n = 96) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, r = inner + (outer - inner) * u; return [+(r * cos(TAU * turns * u)).toFixed(3), +(r * sin(TAU * turns * u)).toFixed(3)]; }).flat();
/** What a finger drew, with only the points that say something. */
/** Rounder where it bends softly. What was meant as a corner stays one. */
export function rounder(points: number[], times = 2): number[] {
  let p = points;
  for (let r = 0; r < times && p.length < 1600; r++) {
    const n = p.length / 2, round = isClosed(p), q: number[] = round ? [] : [p[0], p[1]],
      at = (i: number) => (round ? ((i % (n - 1)) + (n - 1)) % (n - 1) : i);
    for (let i = round ? 0 : 1; i < n - 1; i++) {
      const [a, b, c] = [at(i - 1), i, at(i + 1)], ax = p[2 * a], ay = p[2 * a + 1], bx = p[2 * b], by = p[2 * b + 1], cx = p[2 * c], cy = p[2 * c + 1],
        ux = bx - ax, uy = by - ay, vx = cx - bx, vy = cy - by, long = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      if (!long || (ux * vx + uy * vy) / long < 0.55) q.push(bx, by);
      else q.push(ax + ux * 0.75, ay + uy * 0.75, bx + vx * 0.25, by + vy * 0.25);
    }
    if (round) q.push(q[0], q[1]);
    else q.push(p[2 * n - 2], p[2 * n - 1]);
    p = q;
  }
  return p;
}
export function simpler(points: number[], close: number): number[] {
  const n = points.length / 2;
  if (n < 3) return points;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!,
      ax = points[2 * a], ay = points[2 * a + 1], dx = points[2 * b] - ax, dy = points[2 * b + 1] - ay,
      long = dx * dx + dy * dy;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = points[2 * i] - ax, py = points[2 * i + 1] - ay,
        u = long ? clamp((px * dx + py * dy) / long) : 0,
        d = Math.hypot(px - u * dx, py - u * dy);
      if (d > worst) ((worst = d), (at = i));
    }
    if (worst > close) (keep[at] = 1, stack.push([a, at], [at, b]));
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[2 * i], points[2 * i + 1]);
  return out.length > MOST.points * 2 ? simpler(out, close * 1.6) : out;
}

// --- copying -------------------------------------------------------------------------------------
/** Every id in it that is known by the map gets the new one, wherever it stands. */
function renamed<T>(v: T, ids: Map<string, string>): T {
  if (typeof v === "string") {
    if (ids.has(v)) return ids.get(v) as T;
    const at = v.indexOf("/");
    return (at > 0 && ids.has(v.slice(0, at)) ? ids.get(v.slice(0, at)) + v.slice(at) : v) as T;
  }
  if (Array.isArray(v)) return v.map((k) => renamed(k, ids)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, o]) => [k, k === "name" || k === "text" || k === "tag" ? o : renamed(o, ids)])) as T;
  return v;
}
const mentions = (v: any, id: string): boolean => v === id || (typeof v === "string" && v.startsWith(id + "/")) || (Array.isArray(v) ? v.some((k) => mentions(k, id)) : !!v && typeof v === "object" && Object.values(v).some((k) => mentions(k, id)));
/** A piece of a machine that stands on its own: these parts, the rules between them, and the outputs they play. */
export type Piece = { version: 1; name: string; parts: Part[]; rules: Rule[]; outs: Out[]; knobs: string[]; /** Knobs of the machine that it reads. Each copy gets its own. */ dials?: Knob[] };
export function piece(m: Machine, ids: string[], name: string): Piece {
  const parts = m.parts.filter((k) => ids.includes(k.id)),
    strangers = m.parts.filter((k) => !ids.includes(k.id)).map((k) => k.id),
    own = m.groups.find((g) => g.parts.length === ids.length && g.parts.every((id) => ids.includes(id)));
  // A rule comes along when it is about these. One that also needs something else stays.
  const rules = m.rules.filter((r) => (ids.some((id) => mentions(r, id)) || !!own?.rules.includes(r.id)) && !strangers.some((id) => mentions(r, id)));
  const dials = m.knobs.filter((k) => mentions(parts, k.id) || mentions(rules, k.id));
  return copy({ version: 1, name, parts, rules, outs: without({ ...m, rules: [], groups: [], parts: [] }, strangers).outs.filter((o) => rules.some((r) => mentions(r, o.id)) || ids.some((id) => mentions(o.v, id))), knobs: own?.knobs ?? [], ...(dials.length ? { dials } : {}) });
}
/** What the rules that are left behind would have needed. */
export const leftBehind = (m: Machine, ids: string[]) => m.rules.filter((r) => ids.some((id) => mentions(r, id)) && m.parts.some((k) => !ids.includes(k.id) && mentions(r, k.id)));
/** The piece in the machine, as something of its own. An output with the same name and kind is shared. */
export function placedIn(m: Machine, raw: Piece, dx = 0, dy = 0): { machine: Machine; group: string } {
  const ids = new Map<string, string>();
  for (const k of [...raw.parts, ...raw.rules]) ids.set(k.id, uid());
  const outs = [...m.outs], knobs = [...m.knobs];
  for (const k of raw.dials ?? []) {
    // There is no room for more knobs, so the copy shares the one that has the same name.
    const same = knobs.length >= MOST.knobs && (knobs.find((a) => a.name === k.name) ?? knobs[0]);
    if (same) { ids.set(k.id, same.id); continue; }
    ids.set(k.id, uid());
    let name = k.name;
    for (let i = 2; knobs.some((a) => a.name === name); i++) name = `${k.name} ${i}`;
    knobs.push({ ...k, id: ids.get(k.id)!, name });
  }
  for (const o of raw.outs) {
    const same = outs.find((k) => k.name === o.name && k.kind === o.kind);
    if (same) ids.set(o.id, same.id);
    else {
      ids.set(o.id, uid());
      outs.push({ ...renamed(copy(o), ids), id: ids.get(o.id)! });
    }
  }
  const parts = raw.parts.map((k) => moved({ ...renamed(copy(k), ids), id: ids.get(k.id)! }, dx, dy)),
    rules = raw.rules.map((r) => ({ ...renamed(copy(r), ids), id: ids.get(r.id)! })),
    names = new Set(m.groups.map((g) => g.name));
  let name = raw.name;
  for (let i = 2; names.has(name); i++) name = `${raw.name} ${i}`;
  const g = group(name, parts.map((k) => k.id), rules.map((r) => r.id), { knobs: renamed(raw.knobs, ids) });
  return { machine: { ...m, parts: [...m.parts, ...parts], rules: [...m.rules, ...rules], outs, knobs, groups: [...m.groups, g] }, group: g.id };
}
/** Moved over the surface. A path carries its points along. */
export function moved(k: Part, dx: number, dy: number): Part {
  if (!dx && !dy) return k;
  if (k.points) return { ...k, points: k.points.map((v, i) => +(v + (i % 2 ? dy : dx)).toFixed(4)) };
  if (!("x" in k.v)) return k;
  const to = (v: Num, d: number): Num => (typeof v === "number" ? +(v + d).toFixed(4) : v);
  return { ...k, v: { ...k.v, x: to(k.v.x, dx), y: to(k.v.y, dy) } };
}
/** Without these. Rules that were about them go too, and what is left does not point at nothing. */
export function without(m: Machine, ids: string[]): Machine {
  const gone = (v: any) => ids.some((id) => mentions(v, id)),
    rules = m.rules.filter((r) => !ids.includes(r.id) && !gone(r.when)).map((r) => ({ ...r, do: r.do.filter((a) => !gone(a)), if: r.if.filter((k) => !gone(k)) })).filter((r) => r.do.length || !m.rules.find((o) => o.id === r.id)!.do.length),
    still = (v: Record<string, Num>, base: Prop[]) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, isLive(x) && gone(x) ? (base.find((a) => a.key === k)?.value ?? 0) : x])),
    parts = m.parts.filter((k) => !ids.includes(k.id)).map((k) => ({ ...k, v: still(k.v, about[k.kind].props), o: Object.fromEntries(Object.entries(k.o).map(([a, x]) => [a, ids.includes(x) ? "" : x])) }));
  return {
    ...m, parts, rules,
    outs: m.outs.filter((o) => !ids.includes(o.id)).map((o) => ({ ...o, v: still(o.v, outProps) })),
    knobs: m.knobs.filter((k) => !ids.includes(k.id)),
    groups: m.groups.filter((g) => !ids.includes(g.id)).map((g) => ({ ...g, parts: g.parts.filter((id) => parts.some((k) => k.id === id)), rules: g.rules.filter((id) => rules.some((r) => r.id === id)), knobs: g.knobs.filter((k) => !ids.some((id) => mentions(k, id))) })).filter((g) => g.parts.length || g.rules.length),
    ...(m.touches ? { touches: m.touches.filter((k) => !ids.includes(k.of)) } : {}),
  };
}
/** Rules that point at something that is not there, or at something that does not do that. */
export function broken(m: Machine): { rule?: string; part?: string; says: string }[] {
  const list: { rule?: string; part?: string; says: string }[] = [],
    there = (id?: string) => !id || ["it", "other"].includes(id) || id.startsWith("#") || !!propsOf(m, id);
  const num = (v: Num | undefined, at: { rule?: string; part?: string }) => {
    if (!isLive(v)) return;
    if (!there(v.of) || !there(v.to)) list.push({ ...at, says: "It reads something that is gone" });
    for (const k of v.then ?? []) num(k.by, at);
  };
  for (const r of m.rules) {
    const at = { rule: r.id };
    if (!there(r.when.of) || !there(r.when.by)) list.push({ ...at, says: "What it waits for is gone" });
    if (!r.do.length) list.push({ ...at, says: "Nothing happens yet" });
    num(r.when.level, at);
    for (const k of r.if) if (k.is === "compare") (num(k.a, at), num(k.b, at)); else if (k.is === "chance") num(k.p, at);
    for (const a of r.do) {
      if (a.do === "play" && !outOf(m, a.to)) list.push({ ...at, says: "It plays an output that is gone" });
      else if (!there(a.to) || !there(a.each)) list.push({ ...at, says: "What it changes is gone" });
      const to = a.key && a.to && ["set", "add", "times"].includes(a.do) ? (partOf(m, a.to) ?? outOf(m, a.to)) : undefined;
      if (to && isLive(to.v[a.key!])) list.push({ ...at, says: `${called(m, a.to)} follows something else already, so this changes nothing` });
      for (const v of [a.value, a.after, a.pitch, a.force, a.long, a.column, a.row]) num(v, at);
    }
  }
  for (const k of m.parts) {
    for (const v of Object.values(k.v)) num(v, { part: k.id });
    if (k.kind === "switch" && (!partOf(m, k.o.on) || !partOf(m, k.o.to))) list.push({ part: k.id, says: "It needs a track, and another one to lead to" });
    if (k.kind === "joint" && !partOf(m, k.o.a)) list.push({ part: k.id, says: "It holds nothing yet" });
  }
  return list;
}

// --- reading what somebody else may have written --------------------------------------------------
const word = (v: any, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u2028\u2029]/g, " ").slice(0, most) : "");
const isId = (v: any): v is string => typeof v === "string" && /^[\w-]{1,24}$/.test(v);
const isRef = (v: any): v is string => isId(v) || (typeof v === "string" && /^#[\p{L}\p{N} _-]{1,24}$/u.test(v));
const finite = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or);
export const readable = ["x", "y", "speed", "heading", "along", "age", "laps", "swing", "impact", "distance", "mass", "size", "kept", "count", "tips", "deepest", "depth", "column", "row", "neighbours", "alive", "density", "generation", "births", "deaths", "phase", "ticks", "length", "stretch", "value", "force", "note", "chance", "bar", "turn", "open", "strength", "rate", "octave", "side", "born", "index"];
export function cleanedNum(raw: any, or: number, low = -10000, high = 10000, depth = 0): Num {
  if (typeof raw === "number") return finite(raw, low, high, or);
  if (!isLive(raw) || depth > 3 || !/^\w{1,16}$/.test(raw.read)) return or;
  const pair = (v: any): [number, number] | undefined => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [clamp(v[0], -10000, 10000), clamp(v[1], -10000, 10000)] : undefined),
    range = pair(raw.range), into = pair(raw.into),
    then = (Array.isArray(raw.then) ? raw.then : []).slice(0, 6).filter((k: any) => ["+", "-", "*", "/", "%"].includes(k?.op)).map((k: any): Op => ({ op: k.op, by: cleanedNum(k.by, 0, -10000, 10000, depth + 1) }));
  return {
    read: raw.read, ...(isRef(raw.of) ? { of: raw.of } : {}), ...(isRef(raw.to) ? { to: raw.to } : {}), ...(range && into ? { range, into } : {}),
    ...(raw.curve ? { curve: finite(raw.curve, -1, 1, 0) } : {}), ...(raw.loose === true ? { loose: true } : {}), ...(raw.smooth ? { smooth: finite(raw.smooth, 0, 16, 0) } : {}), ...(then.length ? { then } : {}),
  };
}
const valued = (raw: any, props: Prop[], choices: Choice[]) => ({
  v: Object.fromEntries(props.map((a) => [a.key, cleanedNum(raw?.v?.[a.key], a.value, a.min, a.max)])) as Record<string, Num>,
  o: Object.fromEntries(choices.map((a) => { const v = raw?.o?.[a.key]; return [a.key, a.free ? word(v, a.key === "tag" ? 24 : MOST.text).replace(a.key === "tag" ? /[^\p{L}\p{N} _-]/gu : /$^/, "") : a.part ? (isId(v) ? v : "") : a.options.some(([k]) => k === v) ? v : a.value]; })) as Record<string, string>,
});
const counts = (v: any, or: number[]) => (Array.isArray(v) ? [...new Set(v.filter((n: any) => Number.isInteger(n) && n >= 0 && n <= 24))] as number[] : or);
export function cleanedPart(raw: any): Part | undefined {
  if (!isId(raw?.id) || !Object.hasOwn(about, raw?.kind)) return;
  const kind = raw.kind as Kind,
    k: Part = { id: raw.id, kind, ...(word(raw.name, 40) ? { name: word(raw.name, 40) } : {}), ...(raw.off === true ? { off: true } : {}), ...(isId(raw.like) && raw.like !== raw.id ? { like: raw.like } : {}), ...valued(raw, about[kind].props, about[kind].choices) };
  if (kind === "path") {
    const points = (Array.isArray(raw.points) ? raw.points : []).slice(0, MOST.points * 2 + 2).map((v: any) => +finite(v, -400, 400, 0).toFixed(4));
    if (points.length < 4) return;
    k.points = points.length % 2 ? points.slice(0, -1) : points;
  }
  if (kind === "cells") {
    const rows = (Array.isArray(raw.live) ? raw.live : []).slice(0, MOST.side).map((r: any) => word(r, MOST.side).replace(/[^x]/g, ".")),
      wide = Math.max(2, ...rows.map((r: string) => r.length));
    k.live = (rows.length > 1 ? rows : Array(12).fill("")).map((r: string) => r.padEnd(rows.length > 1 ? wide : 12, "."));
    k.born = counts(raw.born, [3]);
    k.stay = counts(raw.stay, [2, 3]);
    k.near = typeof raw.near === "string" && /^[x.]{25}$/.test(raw.near) ? raw.near.slice(0, 12) + "." + raw.near.slice(13) : NEAR;
  }
  return k;
}
export const eventNames = ["pushed", "cross", "enter", "leave", "stay", "hit", "near", "turn", "passes", "tick", "born", "gone", "dies", "grew", "forked", "stuck", "signal", "start", "end", "lap", "steps"];
export const deeds = ["play", "release", "set", "add", "times", "reverse", "start", "stop", "reset", "spawn", "split", "merge", "remove", "move", "attach", "free", "step", "write", "clear", "fill", "grow", "prune", "send", "push", "again"];
export function cleanedRule(raw: any): Rule | undefined {
  if (!isId(raw?.id) || !eventNames.includes(raw?.when?.on)) return;
  const w = raw.when,
    when: When = { on: w.on, ...(isRef(w.of) ? { of: w.of } : {}), ...(isRef(w.by) ? { by: w.by } : {}), ...(word(w.way, 12) ? { way: word(w.way, 12) } : {}), ...(readable.includes(w.read) ? { read: w.read } : {}), ...(w.level !== undefined ? { level: cleanedNum(w.level, 0) } : {}), ...(w.long !== undefined ? { long: finite(w.long, 0.01, 64, 0.25) } : {}) };
  const ifs = (Array.isArray(raw.if) ? raw.if : []).slice(0, 8).flatMap((k: any): Cond[] =>
    k?.is === "compare" && ["<", ">", "=", "≠"].includes(k.op) ? [{ is: "compare", a: cleanedNum(k.a, 0), op: k.op, b: cleanedNum(k.b, 0) }]
    : k?.is === "chance" ? [{ is: "chance", p: cleanedNum(k.p, 0.5) }]
    : k?.is === "every" ? [{ is: "every", n: Math.round(finite(k.n, 1, 256, 2)), at: Math.round(finite(k.at, 0, 255, 0)) }] : []);
  const acts = (Array.isArray(raw.do) ? raw.do : []).slice(0, 12).flatMap((a: any): Action[] => {
    if (!deeds.includes(a?.do)) return [];
    const next: Action = { do: a.do };
    if (isRef(a.to)) next.to = a.to;
    if (isRef(a.each)) next.each = a.each;
    if (typeof a.key === "string" && /^\w{1,16}$/.test(a.key)) next.key = a.key;
    if (typeof a.text === "string") next.text = word(a.text, 40);
    for (const k of ["value", "after", "pitch", "force", "long", "column", "row"] as const) if (a[k] !== undefined) next[k] = cleanedNum(a[k], 0);
    if (a.glide) next.glide = finite(a.glide, 0, 64, 0);
    if (Array.isArray(a.chord)) next.chord = a.chord.filter(Number.isFinite).slice(0, 8).map((n: number) => clamp(Math.round(n), -48, 48));
    if (["leave", "release"].includes(a.until)) next.until = a.until;
    return [next];
  });
  return { id: raw.id, ...(word(raw.name, 60) ? { name: word(raw.name, 60) } : {}), ...(raw.off === true ? { off: true } : {}), when, if: ifs, ...(raw.any === true ? { any: true } : {}), do: acts, rest: finite(raw.rest, 0, 64, 0) };
}
const cleanedOut = (raw: any): Out | undefined => (isId(raw?.id) && ["notes", "hits", "level"].includes(raw?.kind) ? { id: raw.id, name: word(raw.name, 24) || "Out", kind: raw.kind, ...(raw.off === true ? { off: true } : {}), ...valued(raw, outProps, outChoices) } : undefined);
const list = <T extends { id: string }>(raw: any, most: number, read: (v: any) => T | undefined, taken: Set<string>): T[] => {
  const all: T[] = [];
  for (const r of Array.isArray(raw) ? raw.slice(0, most) : []) {
    const v = read(r);
    if (!v || taken.has(v.id)) continue;
    taken.add(v.id);
    all.push(v);
  }
  return all;
};
export function cleanedMachine(raw: any): Machine {
  const taken = new Set(["it", "other"]),
    parts = list(raw?.parts, MOST.parts, cleanedPart, taken),
    rules = list(raw?.rules, MOST.rules, cleanedRule, taken),
    outs = list(raw?.outs, MOST.outs, cleanedOut, taken),
    knobs = list(raw?.knobs, MOST.knobs, (k): Knob | undefined => {
      if (!isId(k?.id)) return;
      const min = finite(k.min, -10000, 10000, 0), max = finite(k.max, -10000, 10000, 1);
      return { id: k.id, name: word(k.name, 24) || "Knob", min: Math.min(min, max), max: min === max ? min + 1 : Math.max(min, max), value: finite(k.value, Math.min(min, max), Math.max(min, max), min), ...(word(k.unit, 8) ? { unit: word(k.unit, 8) } : {}) };
    }, taken),
    claimed = new Set<string>(),
    mine = (ids: any, all: { id: string }[]) => (Array.isArray(ids) ? ids : []).filter((id: any) => all.some((k) => k.id === id) && !claimed.has(id) && claimed.add(id)) as string[],
    groups = list(raw?.groups, MOST.groups, (g): Mechanism | undefined => (isId(g?.id) ? { id: g.id, name: word(g.name, 40) || "Mechanism", parts: mine(g.parts, parts), rules: mine(g.rules, rules), ...(g.off === true ? { off: true } : {}), ...(g.shut === true ? { shut: true } : {}), ...valued(g, groupProps, []), knobs: (Array.isArray(g.knobs) ? g.knobs : []).filter((k: any) => typeof k === "string" && /^[\w-]+\/\w+$/.test(k) && parts.some((o) => k.startsWith(o.id + "/"))).slice(0, 12) } : undefined), taken).filter((g) => g.parts.length || g.rules.length),
    touches = (Array.isArray(raw?.touches) ? raw.touches : []).slice(0, MOST.touches).filter((k: any) => Number.isFinite(k?.at) && k.at >= 0 && (["send", "move", "throw", "set", "tap", "reset", "launch", "grow"].includes(k.do) && isRef(k.of) || ["push", "clear"].includes(k.do))).map((k: any): Touch => ({ at: k.at, do: k.do, of: isRef(k.of) ? k.of : "", ...Object.fromEntries(["x", "y", "value", "vx", "vy", "life", "kept", "reach"].filter((a) => Number.isFinite(k[a])).map((a) => [a, clamp(k[a], -10000, 10000)])) })).sort((a: Touch, b: Touch) => a.at - b.at);
  return {
    version: 1, name: word(raw?.name, 40).trim() || "Machine", ...(word(raw?.about, MOST.text) ? { about: word(raw.about, MOST.text) } : {}), ...(word(raw?.by, 60) ? { by: word(raw.by, 60) } : {}),
    seed: Math.round(finite(raw?.seed, 0, 9999, 1)), locked: raw?.locked !== false, again: [0, 1, 2, 4, 8, 16, 32, 64, -1].includes(raw?.again) ? raw.again : 0,
    parts, rules, outs: outs.length ? outs : [out("Notes")], knobs, groups, ...(touches.length ? { touches } : {}),
  };
}
export function cleanedPiece(raw: any): Piece | undefined {
  if (!raw || !Array.isArray(raw.parts) || !Array.isArray(raw.rules)) return;
  const m = cleanedMachine({ ...raw, groups: [], knobs: raw.dials ?? [] }), dials = m.knobs;
  if (!m.parts.length && !m.rules.length) return;
  return { version: 1, name: word(raw.name, 40).trim() || "Mechanism", parts: m.parts, rules: m.rules, outs: Array.isArray(raw.outs) && raw.outs.length ? m.outs : [], knobs: (Array.isArray(raw.knobs) ? raw.knobs : []).filter((k: any) => typeof k === "string" && m.parts.some((o) => k.startsWith(o.id + "/"))).slice(0, 12), ...(dials.length ? { dials } : {}) };
}
