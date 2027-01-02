// Rules in plain words: what can happen to each thing, what can be read from it and what
// can be done with it. The editor offers what stands here, so nothing can be chosen that
// the engine does not know, and every rule can be read out as a sentence.
import {
  about, called, isClosed, isLive, outOf, partOf, part as made, propsOf, play, read, rule, scales, uid,
  type Action, type Cond, type Kind, type Live, type Machine, type Num, type Out, type Part, type Rule, type When,
} from "./machine";
import { steer, steers, takeNote } from "./steer";

export type Event = {
  on: string;
  /** After "When" and a name: "is crossed". `%` stands for whoever does it. */
  says: string;
  /** Which way it can happen. */
  ways?: [way: string, says: string][];
  /** Somebody else can be asked for: which dots. */
  by?: boolean;
  /** What else has to be told: how near, how long, or what is watched. */
  asks?: "near" | "long" | "passes";
};
const passes: Event = { on: "passes", says: "has a value that passes", ways: [["", "either way"], ["up", "on the way up"], ["down", "on the way down"]], asks: "passes" };
const near: Event = { on: "near", says: "comes close to %", by: true, asks: "near" };
const turn: Event = { on: "turn", says: "turns back", ways: [["", "anywhere"], ["left", "at the left"], ["right", "at the right"], ["top", "at the top"], ["low", "at the bottom"]] };
const dots: Event[] = [
  { on: "hit", says: "hits, or is hit by, %", by: true }, turn, near, passes,
  { on: "pushed", says: "is reached by a wave" },
  { on: "born", says: "begins" }, { on: "gone", says: "is gone" },
];
export const events: Record<Kind, Event[]> = {
  body: dots,
  emitter: [{ on: "born", says: "sends one out" }, ...dots.filter((e) => e.on !== "born")],
  path: [
    { on: "cross", says: "is crossed by %", ways: [["", "either way"], ["on", "from its left"], ["back", "from its right"]], by: true },
    { on: "hit", says: "is hit by %", by: true },
    { on: "lap", says: "has been gone round by %", by: true },
    { on: "end", says: "ends for %", ways: [["", "at either end"], ["on", "at the far end"], ["back", "at the beginning"]], by: true },
    passes,
  ],
  switch: [{ on: "cross", says: "is reached by %", ways: [["", "open or not"], ["over", "and sends it over"], ["past", "and lets it past"]], by: true }],
  joint: [passes],
  field: [passes, near],
  zone: [{ on: "enter", says: "is entered by %", by: true }, { on: "leave", says: "is left by %", by: true }, { on: "stay", says: "has held for a while %", by: true, asks: "long" }, passes],
  cells: [
    { on: "steps", says: "take a step" },
    { on: "born", says: "have a cell born", ways: [["", "in any way"], ["grown", "by itself"], ["written", "by a rule or a hand"]] },
    { on: "dies", says: "have a cell that dies", ways: [["", "in any way"], ["grown", "by itself"], ["written", "by a rule or a hand"]] },
    { on: "enter", says: "have a living cell entered by %", by: true }, passes,
  ],
  plant: [
    { on: "grew", says: "grows a branch" }, { on: "forked", says: "forks" }, { on: "gone", says: "loses a branch" },
    { on: "stuck", says: "has a tip that stops", ways: [["", "for any reason"], ["room", "for want of room"], ["full", "since it is full grown"]] },
    { on: "hit", says: "is touched by %", by: true }, passes,
  ],
  clock: [{ on: "tick", says: "ticks" }],
  memory: [passes],
  signal: [{ on: "signal", says: "arrives" }, passes],
  note: [],
};
export const begins: Event = { on: "start", says: "starts over" };
export const eventsOf = (m: Machine, id = ""): Event[] => {
  if (!id) return [begins, { on: "hit", says: "has two dots that meet", by: true }, { on: "cross", says: "has a line or a switch passed by %", by: true, ways: [["", "either way"], ["on", "from its left"], ["back", "from its right"]] }];
  if (id.startsWith("#")) return dots;
  const k = partOf(m, id);
  return k ? events[k.kind] : m.knobs.some((a) => a.id === id) ? [passes] : [];
};
export const eventOf = (m: Machine, w: When): Event | undefined => eventsOf(m, w.of).find((e) => e.on === w.on) ?? (w.on === "start" ? begins : undefined);

export const tags = (m: Machine) => [...new Set(m.parts.map((k) => k.o.tag).filter(Boolean))].map((t) => "#" + t);
/** Whoever can do something to something: dots, one by one or by their tag. */
export const doers = (m: Machine) => [...tags(m), ...m.parts.filter((k) => k.kind === "body" || k.kind === "emitter").map((k) => k.id)];

// --- reading -------------------------------------------------------------------------------
const seen: Record<string, string> = {
  x: "place across", y: "height", speed: "speed", heading: "heading", along: "place along the path", age: "age", laps: "laps", swing: "angle", impact: "force of the hit", distance: "distance", mass: "mass", size: "size",
  kept: "remembered number", count: "count", tips: "tips that grow", deepest: "generations", depth: "generation", column: "column", row: "row", neighbours: "neighbours", alive: "how many live", density: "how full", generation: "generation",
  births: "born last", deaths: "died last", phase: "phase", ticks: "ticks", length: "length", stretch: "stretch", value: "value", force: "force", note: "note", chance: "a throw of the dice", bar: "bars gone by", side: "way it goes",
};
export const nameOf = (what: string) => seen[what] ?? what;
/** The span a reading usually has. It is where a mapping begins, before anybody has moved it. */
const span: Record<string, [number, number]> = {
  x: [-5, 5], y: [-4, 4], speed: [0, 12], heading: [-180, 180], along: [0, 1], age: [0, 4], laps: [0, 8], swing: [-90, 90], impact: [0, 20], distance: [0, 8], mass: [0, 4], size: [0, 1], kept: [0, 8], count: [0, 8], tips: [0, 12],
  deepest: [0, 12], depth: [0, 12], column: [0, 11], row: [0, 11], neighbours: [0, 8], alive: [0, 48], density: [0, 1], generation: [0, 16], births: [0, 24], deaths: [0, 24], phase: [0, 1], ticks: [0, 16], length: [0, 20], stretch: [0, 8],
  value: [0, 8], force: [0, 1], note: [36, 84], chance: [0, 1], bar: [0, 8], side: [-1, 1],
};
export function spanOf(m: Machine, l: Live): [number, number] {
  const k = partOf(m, l.of), knob = m.knobs.find((a) => a.id === l.of);
  if (knob) return [knob.min, knob.max];
  if (k?.kind === "memory" && l.read === "value" && !isLive(k.v.low) && !isLive(k.v.high)) return [k.v.low as number, k.v.high as number];
  if (k?.kind === "clock" && l.read === "count" && !isLive(k.v.round)) return [0, Math.max(1, (k.v.round as number) - 1)];
  if (k?.kind === "signal" && l.read === "value" && k.o.way === "level") return [0, 1];
  return span[l.read] ?? [0, 1];
}
const everyDot = ["y", "x", "speed", "heading", "along", "distance", "age", "laps", "swing", "impact", "mass", "size", "kept"];
/** What "it" can be asked about, in a rule that waits for this. */
export function readsOfIt(m: Machine, w?: When): string[] {
  if (!w) return ["y", "x"];
  const k = partOf(m, w.of);
  if (w.on === "tick") return ["count", "ticks"];
  if (w.on === "signal") return ["value", "force", "note"];
  if (w.on === "steps") return ["births", "deaths", "alive", "generation"];
  if (w.on === "start") return [];
  if (k?.kind === "cells" && w.on !== "enter" && w.on !== "passes") return ["row", "column", "neighbours", "y", "x", "age"];
  if (k?.kind === "plant" && w.on !== "hit" && w.on !== "passes") return ["depth", "y", "x", "heading", "kept", "age"];
  if (w.on === "passes" && k && k.kind !== "body" && k.kind !== "emitter") return ["value", "x", "y"];
  return everyDot;
}
/** What can be asked of something with a name. */
export function readsOf(m: Machine, id: string, w?: When, each?: string): string[] {
  if (id === "it" && each) { const k = partOf(m, each); return k?.kind === "cells" ? ["row", "column", "neighbours", "y", "x", "age"] : k?.kind === "plant" ? ["depth", "y", "x", "heading", "kept", "age"] : everyDot; }
  if (id === "it") return readsOfIt(m, w);
  if (id === "other") return ["y", "x", "speed", "along", "impact", "row", "column", "neighbours", "depth", "kept", "size", "mass", "age", "distance"];
  if (id.startsWith("#")) return ["count", ...everyDot.filter((k) => k !== "impact")];
  const k = partOf(m, id);
  if (!k) return m.knobs.some((a) => a.id === id) ? ["value"] : [];
  const own = about[k.kind];
  return [...new Set([...own.reads.map(([a]) => a), ...(k.kind === "body" ? everyDot : []), ...(["body", "emitter", "zone", "field", "joint", "path", "switch"].includes(k.kind) ? ["x", "y", "distance"] : []), ...own.props.map((a) => a.key)])];
}
/** Everybody a number can be read from. */
export function sources(m: Machine, w?: When, each?: string): [id: string, says: string][] {
  const it = readsOf(m, "it", w, each).length > 0;
  return [
    ...(w && it ? [["it", each ? "each of them" : itIs(m, w)] as [string, string]] : []),
    ...(w && ["cross", "hit", "enter", "leave", "stay", "near", "lap", "end", "grew"].includes(w.on) ? [["other", "what it met"] as [string, string]] : []),
    ["", "the dice, or time"],
    ...m.knobs.map((k): [string, string] => [k.id, k.name + " (knob)"]),
    ...tags(m).map((t): [string, string] => [t, called(m, t) + " together"]),
    ...m.parts.filter((k) => k.kind !== "note").map((k): [string, string] => [k.id, called(m, k.id)]),
  ];
}
export function itIs(m: Machine, w: When): string {
  const k = partOf(m, w.of);
  if (["tick", "signal", "steps"].includes(w.on)) return called(m, w.of);
  if (k?.kind === "cells" && ["born", "dies"].includes(w.on)) return "that cell";
  if (k?.kind === "plant" && w.on !== "hit" && w.on !== "passes") return "that branch";
  if (w.on === "passes" && k && k.kind !== "body" && k.kind !== "emitter") return called(m, w.of);
  return "the dot";
}
/** What is read, and of whom. A few of them are said in another way than the rest. */
function whose(what: string, who: string, name = nameOf(what)): string {
  if (what === "density") return `how full ${who} is`;
  if (what === "alive" || what === "births" || what === "deaths") return `the number ${{ alive: "alive", births: "born last", deaths: "that died last" }[what]} in ${who}`;
  if (what === "tips") return `the number of growing tips of ${who}`;
  if (what === "impact" && who === "the dot") return "how hard it hits";
  return `the ${name} of ${who}`;
}
const plain = (v: number) => String(+v.toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2));
/** A number in words. */
export function saysNum(m: Machine, v: Num | undefined, w?: When, each?: string): string {
  if (v === undefined) return "0";
  if (!isLive(v)) return plain(v);
  const of = v.of ?? "it",
    said = v.read === "chance" || v.read === "bar" ? nameOf(v.read) : of === "it" ? (each ? `its ${nameOf(v.read)}` : whose(v.read, w ? itIs(m, w) : "it")) : of === "other" ? whose(v.read, "what it met")
      : partOf(m, of)?.kind === "memory" && v.read === "value" ? called(m, of) : m.knobs.some((k) => k.id === of) ? `the knob ${called(m, of)}` : whose(v.read, called(m, of), propsOf(m, of)?.props.find((a) => a.key === v.read)?.label),
    to = v.read === "distance" ? ` to ${v.to && v.to !== "other" ? called(m, v.to) : "what it met"}` : "";
  return said + to + (v.then ?? []).map((k) => ` ${{ "+": "plus", "-": "minus", "*": "times", "/": "over", "%": "round" }[k.op]} ${saysNum(m, k.by, w, each)}`).join("");
}

// --- doing ------------------------------------------------------------------------------------
export type Deed = {
  do: string;
  /** After the name of what it is done to, or before it when it begins with a verb. `%` is the name. */
  says: string;
  /** What else it needs to be told. */
  asks?: ("value" | "key" | "place" | "each" | "text" | "path" | "force")[];
  value?: { label: string; min: number; max: number; step: number; or: number; unit?: string };
  text?: [string, string][];
  /** Something that a new one is given. */
  with?: Partial<Action>;
};
const change: Deed[] = [
  { do: "set", says: "set % to", asks: ["key", "value"] },
  { do: "add", says: "add to %", asks: ["key", "value"] },
  { do: "times", says: "multiply %", asks: ["key", "value"] },
];
const many = (label: string, or: number, max: number) => ({ label, min: 0, max, step: 1, or });
const onDots: Deed[] = [
  { do: "reverse", says: "turn % round" }, ...change, { do: "remove", says: "take % away" }, { do: "split", says: "split %", asks: ["value"], value: { label: "into", min: 2, max: 8, step: 1, or: 2 } },
  { do: "attach", says: "put % on", asks: ["path"] }, { do: "free", says: "let go of %" }, { do: "move", says: "move % to", asks: ["place"] }, { do: "stop", says: "hold % still" }, { do: "start", says: "let % go on" },
];
export function deedsFor(m: Machine, to = "", w?: When): Deed[] {
  if (!to) return [{ do: "again", says: "start the whole machine over" }, { do: "push", says: "send out a wave from there", asks: ["value"], value: { label: "how hard", min: -60, max: 60, step: 1, or: 12 } }];
  const itPart = partOf(m, w?.of), living = to === "it" && w && !["tick", "signal", "steps", "start"].includes(w.on);
  if (to === "it") {
    if (living && itPart?.kind === "cells" && !["enter", "passes"].includes(w.on)) return [{ do: "remove", says: "kill %" }];
    if (living && itPart?.kind === "plant" && !["hit", "passes"].includes(w.on)) return [{ do: "remove", says: "cut % off" }, { do: "grow", says: "grow on from %", with: { to: itPart.id } }];
    return living ? onDots : [];
  }
  if (to === "other") return [...onDots, { do: "merge", says: "make one of both", with: {} }];
  if (to.startsWith("#")) return onDots;
  const o = outOf(m, to);
  if (o) return o.kind === "level" ? [...change, { do: "stop", says: "mute %" }, { do: "start", says: "let % be heard" }] : [
    { do: "play", says: o.kind === "hits" ? "strike %" : "play a note on %" }, { do: "release", says: "let go of what sounds on %" }, ...change, { do: "stop", says: "mute %" }, { do: "start", says: "let % be heard" },
  ];
  if (m.groups.some((g) => g.id === to)) return [{ do: "stop", says: "stop %" }, { do: "start", says: "start %" }, { do: "reset", says: "put % back as it began" }, ...change];
  if (m.knobs.some((k) => k.id === to)) return change;
  const k = partOf(m, to);
  if (!k) return [];
  const own: Partial<Record<Kind, Deed[]>> = {
    body: [...onDots, { do: "reset", says: "put % back where it began" }],
    emitter: [{ do: "spawn", says: "send out from %", asks: ["value", "text"], value: many("how many", 1, 32), text: [["", "where it stands"], ["it", "where it happened"]] }, { do: "reset", says: "take back all from %" }],
    path: [{ do: "reset", says: "put % back as it was drawn" }],
    switch: [{ do: "reverse", says: "flip %" }, { do: "reset", says: "put % back as it was" }],
    field: [{ do: "reverse", says: "turn % the other way" }, { do: "reset", says: "put % back as it was" }],
    zone: [{ do: "reset", says: "put % back as it was" }],
    joint: [{ do: "reset", says: "put % back as it was" }],
    cells: [
      { do: "step", says: "take a step in %" }, { do: "write", says: "write in %", asks: ["text", "value"], text: [["x", "alive"], [".", "dead"], ["flip", "the other of the two"]], value: many("this far round", 0, 6), with: { text: "x" } },
      { do: "fill", says: "fill % by chance", asks: ["value"], value: { label: "how full", min: 0, max: 1, step: 0.01, or: 0.3 } }, { do: "clear", says: "empty %" }, { do: "reset", says: "put % back as it began" },
    ],
    plant: [
      { do: "grow", says: "grow %", asks: ["value"], value: { ...many("tips at a time, 0 for all", 0, 32) } },
      { do: "prune", says: "prune %", asks: ["text", "value"], text: [["limb", "a whole limb"], ["tips", "at the tips"], ["newest", "the newest"], ["near", "nearest to where it happened"]], value: many("how many", 1, 32), with: { text: "limb" } }, { do: "reset", says: "back to the seed of %" },
    ],
    clock: [{ do: "step", says: "tick % once" }, { do: "stop", says: "stop %" }, { do: "start", says: "start %" }, { do: "reverse", says: "turn % round" }, { do: "reset", says: "start % over" }],
    memory: [{ do: "reverse", says: "swap % between 0 and 1" }, { do: "reset", says: "put % back" }],
    signal: [{ do: "send", says: "send %", asks: ["value", "force"], value: { label: "value", min: -1000, max: 1000, step: 0.01, or: 1 } }],
  };
  const turnable = k.kind === "note" || k.kind === "signal" ? [] : change;
  return [...(own[k.kind] ?? []), ...(k.kind === "body" ? [] : turnable), ...(["zone", "field", "path", "joint", "emitter"].includes(k.kind) ? [{ do: "stop", says: "switch % off" }, { do: "start", says: "switch % on" }] : [])];
}
/** Everything a rule can do something to. */
/** Whether what a rule calls "it" is something else than the thing it waits for, which is in the list by its own name. */
const isDot = (m: Machine, w: When) => !["tick", "signal", "steps"].includes(w.on) && !(w.on === "passes" && !!w.of && !w.of.startsWith("#") && partOf(m, w.of)?.kind !== "body");
export const targets = (m: Machine, w?: When): [group: string, list: [string, string][]][] => [
  ["Sound", m.outs.map((o): [string, string] => [o.id, o.name])],
  ["This", [...(w && isDot(m, w) && deedsFor(m, "it", w).length ? [["it", itIs(m, w)] as [string, string]] : []), ...(w && ["hit", "near"].includes(w.on) ? [["other", "the other one"] as [string, string]] : [])]],
  ["Things", m.parts.filter((k) => k.kind !== "note").map((k): [string, string] => [k.id, called(m, k.id)])],
  ["Many", tags(m).map((t): [string, string] => [t, called(m, t)])],
  ["Mechanisms", m.groups.map((g): [string, string] => [g.id, g.name])],
  ["Machine", [["", "the whole machine"]]],
];
/** Values that can be changed in something, also of a dot that has no part of its own. */
export function keysOf(m: Machine, to = ""): [key: string, says: string][] {
  const dot: [string, string][] = [["speed", "speed"], ["heading", "heading"], ["y", "height"], ["x", "place across"], ["at", "place on the path"], ["size", "size"], ["mass", "mass"], ["bounce", "bounce"], ["life", "life"], ["kept", "remembered number"]];
  if (to === "it" || to === "other" || to.startsWith("#") || partOf(m, to)?.kind === "body") return dot;
  if (m.knobs.some((k) => k.id === to)) return [["value", "value"]];
  const all = propsOf(m, to), o = outOf(m, to);
  return [...(all?.props ?? []).filter((a) => !(o && o.kind !== "level" && a.key === "value")).map((a): [string, string] => [a.key, a.label]), ...(o && o.kind === "notes" ? ([["scale", "scale"], ["root", "root"]] as [string, string][]) : [])];
}
/** The limits and the unit of one value of something. */
export function boundsOf(m: Machine, to = "", key = "value"): { min: number; max: number; step: number; unit?: string; log?: boolean } {
  const knob = m.knobs.find((k) => k.id === to);
  if (knob) return { min: knob.min, max: knob.max, step: (knob.max - knob.min) / 200 };
  const list = to === "it" || to === "other" || to.startsWith("#") ? about.body.props : (propsOf(m, to)?.props ?? about.body.props), a = list.find((k) => k.key === key) ?? about.body.props.find((k) => k.key === key);
  return a ? { min: a.min, max: a.max, step: a.step, unit: a.unit, log: a.log } : { min: -1000, max: 1000, step: 0.1 };
}
export const words = (key: string): [string, string][] => (key === "scale" ? [["", "as the patch"], ...Object.keys(scales).map((k): [string, string] => [k, k])] : ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].map((k): [string, string] => [k, k]));

// --- a rule as a sentence -------------------------------------------------------------------------
export function saysWhen(m: Machine, w: When): string {
  const e = eventOf(m, w), who = w.by ? called(m, w.by) : w.on === "near" ? "another dot" : w.on === "hit" && partOf(m, w.of)?.kind !== "path" ? "anything" : "a dot";
  if (w.on === "start") return "the machine starts over";
  if (w.on === "cross" && !w.of) return `${w.by ? called(m, w.by) : "a dot"} passes a line or a switch${w.way === "on" ? " from its left" : w.way === "back" ? " from its right" : ""}`;
  if (w.on === "hit" && !w.of) return w.by ? `${called(m, w.by)} meets another` : "two dots meet";
  if (w.on === "passes") return `${partOf(m, w.of)?.kind === "memory" && (w.read ?? "value") === "value" ? called(m, w.of) : whose(w.read ?? "value", called(m, w.of))} passes ${saysNum(m, w.level)}${w.way === "up" ? " on the way up" : w.way === "down" ? " on the way down" : ""}`;
  // Cells are many, but one that has got a name is one.
  const name = w.of ? called(m, w.of) : "a dot", one = (s: string) => (partOf(m, w.of)?.name ? s.replace(/^have /, "has ").replace(/^take /, "takes ") : s), way = w.way ? " " + (e?.ways?.find(([k]) => k === w.way)?.[1] ?? "") : "";
  return `${name} ${one(e?.says ?? w.on).replace("%", who)}${way}${w.on === "stay" ? ` ${plain(w.long ?? 0.25)} bars` : ""}`;
}
export const signs: Record<string, string> = { "<": "is below", ">": "is above", "=": "is", "≠": "is not" };
export function saysCond(m: Machine, k: Cond, w?: When): string {
  if (k.is === "chance") return isLive(k.p) ? `the dice say yes, as often as ${saysNum(m, k.p, w)}` : `the dice say yes, ${Math.round(k.p * 100)} times in a hundred`;
  if (k.is === "every") return `it is number ${(k.at % k.n) + 1} of every ${k.n}`;
  return `${saysNum(m, k.a, w)} ${signs[k.op]} ${saysNum(m, k.b, w)}`;
}
export function saysAct(m: Machine, a: Action, w?: When): string {
  const d = deedsFor(m, a.to, w).find((d) => d.do === a.do), name = a.to === "it" && w ? itIs(m, w) : called(m, a.to), o = outOf(m, a.to),
    one = partOf(m, a.each)?.kind === "body", each = a.each ? (one ? ` where ${called(m, a.each)} is` : ` for each ${a.each.startsWith("#") ? "of" : partOf(m, a.each)?.kind === "plant" ? "tip of" : "living cell of"} ${called(m, a.each)}`) : "", later = a.after ? (isLive(a.after) ? `, after as many bars as ${saysNum(m, a.after, w)}` : ` after ${saysNum(m, a.after, w)} ${a.after === 1 ? "bar" : "bars"}`) : "";
  if (a.do === "play") return `${o?.kind === "hits" ? "strike" : "play"} ${name}${each}${o?.kind !== "hits" && isLive(a.pitch) ? `, pitch by ${saysNum(m, a.pitch, w, a.each)}` : ""}${isLive(a.force) ? `, loudness by ${saysNum(m, a.force, w, a.each)}` : ""}${later}`;
  if (["set", "add", "times"].includes(a.do)) {
    const key = keysOf(m, a.to).find(([k]) => k === (a.key ?? "value"))?.[1].replace(/^every$/, "time between the ticks").replace(/^turned$/, "angle").replace(/^turns$/, "turning speed") ?? a.key, what = a.key === "value" || !a.key ? name : `the ${key} of ${name}`, v = a.text !== undefined && a.value === undefined ? a.text : saysNum(m, a.value, w, a.each);
    return (a.do === "set" ? `set ${what} to ${v}` : a.do === "add" ? `add ${v} to ${what}` : `multiply ${what} by ${v}`) + (a.glide ? ` over ${plain(a.glide)} ${a.glide === 1 ? "bar" : "bars"}` : "") + each + later;
  }
  const says = (d?.says ?? a.do + " %").replace("%", name);
  return says + (a.do === "attach" ? ` ${a.key ? called(m, a.key) : "a path"}` : a.do === "move" ? ` ${a.key ? called(m, a.key) : "where it happened"}` : a.do === "split" ? ` in ${saysNum(m, a.value ?? 2, w)}` : a.do === "spawn" && a.value !== undefined && a.value !== 1 ? `, ${saysNum(m, a.value, w)} of them` : "") + each + later;
}
export function saysRule(m: Machine, r: Rule): string {
  const ifs = r.if.map((k) => saysCond(m, k, r.when)).join(r.any ? " or " : " and "), acts = r.do.map((a) => saysAct(m, a, r.when)).join(", and ");
  return `When ${saysWhen(m, r.when)}${ifs ? ", and " + ifs : ""}, ${acts || "nothing yet"}.`;
}
/** Rules that have to do with this, whether they wait for it, change it or read it. */
export const rulesAbout = (m: Machine, id: string) => m.rules.filter((r) => JSON.stringify(r).includes(`"${id}"`));

/** Rules that wait for any dot, and that this one can set off by getting there. They do not say its name. */
export function setsOff(m: Machine, id: string): Rule[] {
  const k = partOf(m, id);
  if (!k || (k.kind !== "body" && k.kind !== "emitter")) return [];
  const own = rulesAbout(m, id);
  return m.rules.filter((r) => {
    const w = r.when, of = partOf(m, w.of);
    if (own.includes(r) || r.off || (w.by && w.by !== "#" + k.o.tag)) return false;
    if (!eventOf(m, w)?.by && !(w.of && w.of === "#" + k.o.tag)) return false;
    // It never crosses the path that it follows, and goes round no other.
    if (of?.kind === "path" && k.o.on) return ["lap", "end"].includes(w.on) ? k.o.on === of.id : k.o.on !== of.id;
    return !["body", "emitter"].includes(of?.kind ?? "");
  });
}
/** What a new rule about this waits for first: something that does happen to it. */
export function firstOf(m: Machine, id = ""): When {
  const k = partOf(m, id), on = k && partOf(m, k.o.on);
  if (k?.kind === "body" && on?.kind === "path") return { on: isClosed(on.points!) || on.o.end === "round" ? "lap" : "end", of: on.id, by: id };
  if (k?.kind === "body") return { on: m.parts.some((j) => j.kind === "joint" && j.o.form !== "spring" && j.o.a === id) ? "turn" : "hit", of: id };
  const first: Partial<Record<Kind, string>> = { clock: "tick", zone: "enter", path: k?.o.wall ? "hit" : "cross", cells: "steps", plant: "grew", signal: "signal", emitter: "born", switch: "cross", memory: "passes", field: "near", joint: "passes" };
  const say = k && first[k.kind];
  return say ? { on: say, of: id, ...(say === "passes" ? { read: k!.kind === "memory" ? "value" : readsOf(m, id)[0], level: 1 } : say === "near" ? { level: 1 } : {}) } : { on: "start" };
}

// --- what to do next --------------------------------------------------------------------------------
export type Offer = { says: string; more?: string; do: (m: Machine) => Machine; main?: boolean };
const rules = (m: Machine, ...more: Rule[]): Machine => ({ ...m, rules: [...m.rules, ...more] });
const part = (m: Machine, id: string, f: (k: Part) => Part): Machine => ({ ...m, parts: m.parts.map((k) => (k.id === id ? f(k) : k)) });
/** An output of this kind: the one there is, or one more. */
export function someOut(m: Machine, kind: Out["kind"], make: (m: Machine) => { machine: Machine; id: string }): { machine: Machine; id: string } {
  const has = m.outs.find((o) => o.kind === kind);
  return has ? { machine: m, id: has.id } : make(m);
}
/** What a tap on something offers. The first is what most would want, and nothing here does what the editor cannot. */
export function offers(m: Machine, id: string, add: (kind: Out["kind"]) => (m: Machine) => { machine: Machine; id: string }): Offer[] {
  const k = partOf(m, id), list: Offer[] = [], mine = m.rules.filter((r) => r.when.of === id), plays = mine.filter((r) => r.do.some((a) => a.do === "play"));
  if (!k) return list;
  const name = called(m, id),
    sound = (when: When, says: string, kind: Out["kind"], more: Partial<Action> = {}, main = true): Offer => ({ says, main, do: (m) => { const o = someOut(m, kind, add(kind)); return rules(o.machine, rule(when, [play(o.id, more)])); } }),
    act = (when: When, says: string, a: Action): Offer => ({ says, do: (m) => rules(m, rule(when, [a])) }),
    tune = (says: string, key: "pitch" | "force", v: Live, main = false): Offer => ({ says, main, do: (m) => ({ ...m, rules: m.rules.map((r) => (r.when.of === id ? { ...r, do: r.do.map((a) => (a.do === "play" && !(key === "pitch" && outOf(m, a.to)?.kind === "hits") ? { ...a, [key]: v } : a)) } : r)) }) }),
    tuneable = (key: "pitch" | "force") => plays.some((r) => r.do.some((a) => a.do === "play" && !isLive(a[key]) && (key === "force" || outOf(m, a.to)?.kind === "notes")));
  if (k.kind === "path") {
    const wall = k.o.wall === "yes", on = m.parts.filter((b) => b.kind === "body" && b.o.on === id);
    if (wall ? !mine.some((r) => r.when.on === "hit") : !mine.some((r) => r.when.on === "cross")) {
      list.push(sound({ on: wall ? "hit" : "cross", of: id }, wall ? "Play a note when it is hit" : "Play a note when crossed", "notes", {}, !on.length));
      list.push(sound({ on: wall ? "hit" : "cross", of: id }, wall ? "Strike a drum when it is hit" : "Strike a drum when crossed", "hits", {}, false));
    }
    if (tuneable("pitch")) list.push(tune("Higher up, higher note", "pitch", read("y", "it", [-4, 4], [0, 9]), true));
    if (tuneable("force") && plays.length) list.push(tune(wall ? "Harder hit, louder" : "Faster, louder", "force", wall ? read("impact", "it", [0, 20], [0.25, 1]) : read("speed", "it", [0, 10], [0.3, 1])));
    if (!wall) list.push({ says: "Put a dot on it", main: !!on.length, do: (m) => ({ ...m, parts: [...m.parts, dotOn(m, id, on.length ? 0.5 : 0, 1)] }) });
    if (on.length) list.push({ says: "Add a dot that goes backwards", main: on.length === 1, do: (m) => ({ ...m, parts: [...m.parts, dotOn(m, id, 0, -1)] }) });
    list.push({ says: wall ? "Let dots through" : "Make it a wall", do: (m) => part(m, id, (k) => ({ ...k, o: { ...k.o, wall: wall ? "" : "yes", gate: wall ? "yes" : k.o.gate } })) });
    const other = m.parts.find((q) => q.kind === "path" && q.id !== id && q.points!.length > 6);
    if (on.length && other) list.push({ says: `Add a switch over to ${called(m, other.id)}`, do: (m) => ({ ...m, parts: [...m.parts, { ...blank("switch"), o: { on: id, to: other.id } }] }) });
  } else if (k.kind === "body" || k.kind === "emitter") {
    if (k.kind === "body") {
      const has = steers(m, id), free = has[0]?.out;
      if (!has.length) list.push({ says: "Its height is the note", main: true, do: (m) => takeNote(m, id, add("notes")) });
      else if (!has.some((s) => s.axis === "x") && !has.some((s) => s.aim === "force")) list.push({ says: "Further right, louder", main: true, do: (m) => steer(m, id, free.id, "x", "force") });
    }
    if (k.kind === "body" && k.o.on) list.push({ says: "Go the other way", main: true, do: (m) => part(m, id, (k) => ({ ...k, v: { ...k.v, speed: isLive(k.v.speed) ? k.v.speed : -(k.v.speed as number) } })) });
    if (k.kind === "body" && !k.o.on && k.v.speed === 0) list.push({ says: "One more beside it", do: (m) => ({ ...m, parts: [...m.parts, { ...JSON.parse(JSON.stringify(k)), id: uid(), name: undefined, v: { ...k.v, x: isLive(k.v.x) ? k.v.x : +(k.v.x + 1.2).toFixed(3) } }] }) });
    else if (k.kind === "body") list.push({ says: "One more, a little faster", do: (m) => ({ ...m, parts: [...m.parts, { ...JSON.parse(JSON.stringify(partOf(m, id))), id: uid(), name: undefined, v: { ...k.v, speed: isLive(k.v.speed) ? k.v.speed : +(((k.v.speed as number) || 1) * 1.5).toFixed(3) } }] }) });
    if (k.kind === "emitter" && !m.rules.some((r) => r.do.some((a) => a.do === "spawn" && a.to === id))) list.push({ says: "Send one out every beat", main: true, do: (m) => { const c = { ...blank("clock"), v: { ...blank("clock").v, every: 0.25 } }; return rules({ ...m, parts: [...m.parts, c] }, rule({ on: "tick", of: c.id }, [{ do: "spawn", to: id, value: 1 }])); } });
    if (!mine.some((r) => r.when.on === "hit")) list.push(sound({ on: "hit", of: id }, "Play when it hits something", "notes", {}, k.kind === "body" && !k.o.on && !steers(m, id).length));
    if (tuneable("pitch")) list.push(tune("Higher up, higher note", "pitch", read("y", "it", [-4, 4], [0, 9]), true));
  } else if (k.kind === "zone") {
    if (!mine.some((r) => r.when.on === "enter")) list.push(sound({ on: "enter", of: id }, "Play a note when a dot comes in", "notes"));
    list.push({ says: "Hold a note while a dot is in it", do: (m) => { const o = someOut(m, "notes", add("notes")); return rules(o.machine, rule({ on: "enter", of: id }, [play(o.id, { until: "leave" })])); } });
    list.push(act({ on: "enter", of: id }, "Turn dots round that come in", { do: "reverse", to: "it" }));
    if (tuneable("pitch")) list.push(tune("Higher up, higher note", "pitch", read("y", "it", [-4, 4], [0, 9]), true));
  } else if (k.kind === "clock") {
    if (!plays.length) list.push(sound({ on: "tick", of: id }, "Play a note at every tick", "notes"));
    if (tuneable("pitch")) list.push(tune("A new step for each count", "pitch", read("count", id), true));
    for (const q of m.parts.filter((q) => q.kind === "cells" || q.kind === "plant" || q.kind === "emitter").slice(0, 3)) list.push(act({ on: "tick", of: id }, q.kind === "cells" ? `Take a step in ${called(m, q.id)}` : q.kind === "plant" ? `Grow ${called(m, q.id)}` : `Send out from ${called(m, q.id)}`, { do: q.kind === "cells" ? "step" : q.kind === "plant" ? "grow" : "spawn", to: q.id }));
  } else if (k.kind === "cells" || k.kind === "plant") {
    const cells = k.kind === "cells", clock = m.parts.find((q) => q.kind === "clock"), goes = m.rules.some((r) => r.do.some((a) => a.to === id && a.do === (cells ? "step" : "grow")));
    if (!goes) list.push({ says: cells ? "Let it live, eight steps a bar" : "Let it grow, four times a bar", main: true, do: (m) => { const c = clock ?? { ...blank("clock"), v: { ...blank("clock").v, every: cells ? 0.125 : 0.25 } }; return rules(clock ? m : { ...m, parts: [...m.parts, c] }, rule({ on: "tick", of: c.id }, [{ do: cells ? "step" : "grow", to: id }])); } });
    if (!plays.length) list.push(sound({ on: cells ? "born" : "grew", of: id }, cells ? "Play every cell that is born" : "Play every new branch", "notes", { pitch: cells ? read("row", "it", [11, 0], [0, 11]) : read("depth", "it"), force: 0.6 }, goes));
  } else if (k.kind === "joint") {
    list.push(...(partOf(m, k.o.a) ? offers(m, k.o.a, add).filter((o) => /hits/.test(o.says)) : []));
    if (partOf(m, k.o.a)) list.unshift(sound({ on: "turn", of: k.o.a }, "Play a note where it turns", "notes"));
  } else if (k.kind === "field") {
    list.push({ says: "Turn it the other way", do: (m) => part(m, id, (k) => ({ ...k, v: { ...k.v, strength: isLive(k.v.strength) ? k.v.strength : -(k.v.strength as number) } })) });
    const b = m.parts.find((q) => q.kind === "body");
    if (b && !k.o.follow) list.push({ says: `Let it go with ${called(m, b.id)}`, do: (m) => part(m, id, (k) => ({ ...k, o: { ...k.o, follow: b.id } })) });
  } else if (k.kind === "signal") {
    if (!mine.length) list.push(sound({ on: "signal", of: id }, "Play a note when it arrives", "notes"));
  } else if (k.kind === "switch") {
    list.push({ says: "Flip it each time something gets there", main: true, do: (m) => rules(m, rule({ on: "cross", of: id }, [{ do: "reverse", to: id }])) });
    list.push({ says: "Let the dice decide", do: (m) => rules(m, rule({ on: "cross", of: id }, [{ do: "set", to: id, key: "open", value: read("chance", "it", [0.49, 0.51], [0, 1]) }])) });
  } else if (k.kind === "memory") list.push({ says: "Count up with a clock", main: true, do: (m) => { const c = m.parts.find((q) => q.kind === "clock") ?? blank("clock"); return rules(partOf(m, c.id) ? m : { ...m, parts: [...m.parts, c] }, rule({ on: "tick", of: c.id }, [{ do: "add", to: id, value: 1 }])); } });
  void name;
  return list;
}
const blank = (kind: Kind): Part => made(kind);
/** A dot on a path. How fast it goes is chosen so that a lap is about a bar, whatever was drawn. */
export function dotOn(m: Machine, path: string, at: number, way: 1 | -1): Part {
  const on = m.parts.filter((k) => k.kind === "body" && k.o.on === path).length;
  return made("body", { speed: way * [0.5, 0.75, 1, 0.375, 0.625][on % 5], at }, { on: path, pace: "laps" });
}
