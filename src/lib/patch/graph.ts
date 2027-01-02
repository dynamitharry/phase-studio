// The patch itself: modules, cables, a song form and a key. Plain data, so it
// can be saved, undone, shared and compiled without anything else running.
import { normalize } from "./expansion";
import { arpValues } from "./arp";
import { hexes } from "../artPalette";
import { drumRows, moduleOf, modules, wanted, type Kind, type Param } from "./modules";
import { cleanedLab, type Lab } from "./lab/shader";
import { worn } from "./lab/module";
import { cleanedWorld, type World } from "./world/world";
import { inhabited } from "./world/module";
import { cleanedTake, lengths } from "./world/play";
import { cleanedVoice, type Voice } from "./sound/voice";
import { cleanedKit } from "../sampler/kit";
import { cleanedDub } from "../dub/dub";
import { strung } from "./sound/module";
import { cleanedLook, type Look } from "../portable/look";
import { asks, cleanedDesk, heardOnly, type Desk } from "../desk/desk";
import { rewired } from "../portable/case";
import { kindOut, outAt, wound } from "../motionlab/module";
import { cleanedRole, exitsIn, recast, type Role } from "../shared/role";
import { cleanedGathering, gatheringExits } from "../shared/gathering";
import { cleanedConduct, steerExits, type Conduct } from "../shared/conduct";
import { cleanedMachine, type Machine } from "../motionlab/machine";
import { cleanedNotes, cleanedRules, minded, type Rules } from "./logic/rules";
import { tidy } from "./layout";
import { cleanedPhrases, type Phrases } from "./phrases";
import { cleanedArrange, cleanedSong, patchesIn, type Arrange, type Clip, type Song } from "../song/model";

export type Key = { root: string; mode: string };
export type Values = Record<string, any>;
export type Node = {
  id: string;
  type: string;
  x: number;
  y: number;
  name?: string;
  values: Values;
  off?: boolean;
  lock?: boolean;
  fold?: boolean;
  /** Tidy leaves it where somebody put it. */
  still?: boolean;
  /** Values that Mutate leaves alone. "*" is whatever is drawn on the face. */
  pins?: string[];
  /** How far a value has moved from its setting at the start and the end of
   *  each section, as a part of its whole range. */
  turns?: Record<string, Turn[]>;
  /** The picture of each section, for the module that shows one. */
  looks?: string[];
  /** Other notes in some of the sections. */
  phrases?: Phrases;
  /** Stands in for a closed instrument while the layout is worked out. */
  box?: { w: number; h: number };
};
export type Turn = [start: number, end: number];
export type Knob = { node: string; key: string };
/** Several modules played as one. Only a way to see and touch them: the cables
 *  and the code are the same whether it is open or closed. */
export type Group = {
  id: string;
  name: string;
  x: number;
  y: number;
  open?: boolean;
  members: string[];
  knobs: Knob[];
  /** The case of a portable. Without one it is an instrument like any other. */
  look?: Look;
  /** What its keys play, when there is more than one thing to choose from. */
  plays?: string;
  /** The one on the shelf that it is a copy of. */
  from?: string;
  /** Not heard, or the only one that is, where it goes into another machine. */
  mute?: boolean;
  solo?: boolean;
};
/** Modules with a frame, a name and a note around them. Only for the eye: nothing is
 *  played, cabled or written differently because of it. */
export type Area = {
  id: string;
  name: string;
  /** One of `tints`. */
  tint: string;
  note?: string;
  /** Put together to one small card. */
  shut?: boolean;
  members: string[];
};
export const tints = ["blue", "green", "amber", "rose", "grey"];
/** What a sound does to a value in a picture. */
export type How = "strike" | "step" | "jump" | "pitch" | "loud";
export type Cable = {
  depth?: number;
  from: string;
  to: string;
  port: string;
  /** The drums of a kit that this cable listens to. Without it, all of them. */
  rows?: string[];
  /** Set where a sound moves a value: how it does it, and for how many seconds. */
  how?: How;
  fall?: number;
  /** Seconds on the way up, where a sound pushes a value. Without it, at once. */
  rise?: number;
  /** Where a movement begins in the range of the value, 0 to 1. `depth` is where it ends,
   *  and if that is lower the movement is turned round. */
  least?: number;
  /** It lies there with all its settings, and nothing goes through it. */
  off?: boolean;
};
export const hows: How[] = ["strike", "step", "jump", "pitch", "loud"];
/** How far and for how long a new cable moves a value, before anyone has said. */
export const REACH = 0.5,
  FALL = 0.3;
export type Section = { name: string; length: number };
export type Channel = {
  level: number;
  mute?: boolean;
  solo?: boolean;
  /** Sections in which the channel rests. */
  rests: number[];
};
export type Patch = {
  version: 1;
  key: Key;
  nodes: Node[];
  cables: Cable[];
  sections: Section[];
  channels: Record<string, Channel>;
  groups?: Group[];
  areas?: Area[];
  /** Where its machines stand on the desk. */
  desk?: Desk;
  /** Values that are played by hand on a panel, as "module/value". The code leaves them open. */
  played?: string[];
  /** When its instruments play. Without it they always do, as the mixer says. */
  arrange?: Arrange;
  /** The song that this patch is one of. The others lie in it, and the code is that of the whole song. */
  song?: Song;
  /** The code this patch last wrote. If the project differs, someone edited it. */
  code: string;
};

export const MIXER = "mixer";
export const HEAD = 28,
  FOOT = 42,
  ROW = 40,
  STRIP = 34;
export const uid = () => Math.random().toString(36).slice(2, 9);
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export function blank(): Patch {
  return {
    version: 1,
    key: { root: "D", mode: "minor" },
    nodes: [{ id: MIXER, type: "mixer", x: 0, y: 0, values: {} }],
    cables: [],
    sections: [{ name: "A", length: 4 }],
    channels: {},
    code: "",
  };
}
export const channel = (p: Patch, id: string): Channel =>
  p.channels[id] ?? { level: 0.8, rests: [] };
export const find = (p: Patch, id: string) => p.nodes.find((n) => n.id === id);
export const title = (n: Node) => n.name || moduleOf(n).called?.(n.values) || moduleOf(n).title;
export const inputs = (p: Patch, id: string, port?: string) =>
  p.cables.filter((c) => c.to === id && (port === undefined || c.port === port));

/** The patch without the cables that are paused. The same patch, when there are none. */
export const flowing = (p: Patch): Patch => (p.cables.some((c) => c.off) ? { ...p, cables: p.cables.filter((c) => !c.off) } : p);

/** What leaves a module. Transformations hand on whatever they were given. */
export function kindOf(p: Patch, id: string, seen: string[] = []): Kind | "any" {
  const n = find(p, id);
  if (!n || seen.includes(id)) return "any";
  const out = moduleOf(n).out;
  if (out !== "same") return out as Kind;
  const own = moduleOf(n).produces?.(n.values);
  if (own) return own;
  const first = inputs(p, id, "in")[0];
  return first ? gives(p, first, [...seen, id]) : "any";
}
/** What a cable carries. A kit and a machine have more than one way out. */
export function gives(p: Patch, c: Cable, seen: string[] = []): Kind | "any" {
  const from = find(p, c.from);
  if (from && branched(from.type) && c.rows?.length) return exitKind(from, c.rows[0]) ?? "any";
  return kindOf(p, c.from, seen);
}
/** Modules with several ways out that each carry something of their own. */
export const branched = (type?: string) => type === "motionlab" || type === "role" || type === "gathering" || type === "conduct";
/** What one of those ways carries. Nothing, when it is not there any more. */
export function exitKind(n: Node, id: string): Kind | undefined {
  if (n.type === "motionlab") { const o = outAt(n.values.machine, id); return o && kindOut(o); }
  return (n.type === "role" ? exitsIn(n.values.role) : n.type === "gathering" ? gatheringExits : n.type === "conduct" ? steerExits(n.values.conduct) : []).find((o) => o.id === id)?.kind;
}
/** What leaves a socket, by its name. */
export const kindAt = (p: Patch, id: string, port: string): Kind | "any" => (port.startsWith("out.") ? (find(p, id)?.type === "drums" ? "rhythm" : gives(p, { from: id, to: "", port: "", rows: [port.slice(4)] })) : kindOf(p, id));
/** The ways out of a module that have names of their own. */
export const exitsOf = (n: Node): { id: string; name: string }[] => (n.type === "drums" ? drumRows.map((r) => ({ id: r, name: r })) : n.type === "motionlab" ? (n.values.machine as Machine).outs.map((o) => ({ id: o.id, name: o.name })) : n.type === "role" ? exitsIn(n.values.role).map(({ id, name }) => ({ id, name })) : n.type === "gathering" ? gatheringExits.map(({ id, name }) => ({ id, name })) : n.type === "conduct" ? steerExits(n.values.conduct).map(({ id, name }) => ({ id, name })) : []);
/** What a cable listens to, in words. */
export const rowNames = (p: Patch, c: Cable): string => { const all = exitsOf(find(p, c.from)!); return (c.rows ?? []).map((r) => all.find((o) => o.id === r)?.name ?? r).join(", "); };
/** What is asked for when somebody wants to know what goes through a cable. */
export const sourcesIn = (p: Patch, c: Cable): string[] => (c.rows?.length && branched(find(p, c.from)?.type) ? c.rows.map((r) => c.from + "." + r) : [c.from]);
export function accepts(n: Node, port: string): Kind[] {
  const m = moduleOf(n);
  return (
    m.inputs.find((i) => i.port === port)?.kinds ??
    (m.params.some((a) => a.key === port && a.mod) ? (seen(n.type) ? ["mod", "rhythm", "sound", "notes"] : ["mod"]) : [])
  );
}
/** Pictures can be moved by anything that sounds, and not only by movement. */
const seen = (type: string) => type === "screen" || modules[type].out === "image";
export const strikable = (n: Node, port: string) => (seen(n.type) || n.type === "motionlab") && accepts(n, port).includes("rhythm");
/** A cable with what belongs to it, and nothing that would mean nothing there. */
function proper(p: Patch, c: Cable): Cable {
  const to = find(p, c.to)!,
    { rows, how, fall, depth, rise, least, off, ...plain } = c,
    out: Cable = { ...plain, ...(off ? { off: true } : {}) };
  if (rows?.length && find(p, c.from)!.type === "drums" && strikable(to, c.port)) out.rows = drumRows.filter((r) => rows.includes(r));
  if (rows?.length && branched(find(p, c.from)!.type)) out.rows = [...new Set(rows)];
  const voiced = seen(to.type) && moduleOf(to).params.some((a) => a.key === c.port) && gives(p, c) !== "mod";
  if (voiced) {
    out.how = how ?? "strike";
    out.depth = Math.max(-1, Math.min(1, how && depth !== undefined ? depth : REACH));
    out.fall = Math.max(0.05, Math.min(4, fall ?? FALL));
    if (rise) out.rise = Math.max(0, Math.min(2, rise));
  } else {
    if (depth !== undefined) out.depth = Math.max(0, Math.min(1, how ? 1 : depth));
    if (least && !how) out.least = Math.max(0, Math.min(1, least));
  }
  return out;
}
/** The sockets a cable leaves from: one for each drum it listens to. */
export const leaves = (c: Cable) => (c.rows?.length ? c.rows.map((r) => "out." + r) : ["out"]);
/** The module that brings a sound to the mixer, where it can be heard on its own. */
export function outlet(p: Patch, id: string, seen: string[] = []): string | undefined {
  if (p.cables.some((c) => c.from === id && c.to === MIXER)) return id;
  for (const c of p.cables)
    if (c.from === id && !["key", "heard"].includes(c.port) && !seen.includes(c.to)) {
      const end = moduleOf(find(p, c.to)!).out === "sound" || moduleOf(find(p, c.to)!).out === "same" ? outlet(p, c.to, [...seen, id]) : undefined;
      if (end) return end;
    }
}
export function reaches(p: Patch, from: string, to: string): boolean {
  return (
    from === to ||
    p.cables.some((c) => c.from === from && reaches(p, c.to, to))
  );
}
const sound = (p: Patch) =>
  p.cables.every((c) => {
    const kind = gives(p, c),
      n = find(p, c.to);
    if (!n) return false;
    const takes = accepts(n, c.port),
      only = moduleOf(n).inputs.find((i) => i.port === c.port)?.only;
    if (!wanted(only, find(p, c.from)?.type)) return false;
    // What it hears is not known when the code is written, so only pictures can use it.
    if (find(p, c.from)?.type === "listen" && n.type !== "screen" && moduleOf(n).out !== "image") return false;
    // Not known yet, but it will be notes, a rhythm or a sound. Never movement.
    return kind === "any" ? takes.some((k) => k !== "mod" && k !== "image") : takes.includes(kind);
  });
/** The patch with the cable in place, or nothing when the two do not fit. */
export function connected(p: Patch, cable: Cable): Patch | undefined {
  const to = find(p, cable.to),
    from = find(p, cable.from);
  if (to && from && branched(from.type)) {
    const outs = exitsOf(from), only = moduleOf(to).inputs.find((i) => i.port === cable.port)?.only,
      // Where people go in, all that a role is goes in, and nowhere else.
      fits = (id: string) => { const k = exitKind(from, id); return !!k && accepts(to, cable.port).includes(k) && (id === "all") === (!!only && wanted(only, "role")); };
    // Nobody said which output. It is the first that fits and is not used here yet.
    const rows = cable.rows?.length ? cable.rows.filter((r) => outs.some((o) => o.id === r)) : [(outs.find((o) => fits(o.id) && !p.cables.some((c) => c.from === from.id && c.rows?.includes(o.id))) ?? outs.find((o) => fits(o.id)))?.id ?? ""];
    if (!rows.length || !rows.every(fits)) return;
    cable = { ...cable, rows };
    if (reaches(p, cable.to, cable.from)) return;
    const there = p.cables.find((c) => same(c, cable)),
      several = moduleOf(to).inputs.find((i) => i.port === cable.port)?.many;
    if (there && rows.every((r) => there.rows?.includes(r))) return;
    const kind = exitKind(from, rows[0]), kept = there && several && there.rows?.every((r) => exitKind(from, r) === kind) ? there.rows : [];
    const next = { ...p, cables: there ? p.cables.map((c) => (c === there ? proper(p, { ...there, ...cable, rows: [...kept, ...rows] }) : c)) : [...p.cables.filter((c) => several || c.to !== cable.to || c.port !== cable.port), proper(p, cable)] };
    return sound(next) ? next : undefined;
  }
  if (!to || !from || from.id === MIXER || reaches(p, cable.to, cable.from))
    return;
  if (!accepts(to, cable.port).length) return;
  const old = p.cables.find((c) => same(c, cable));
  // One more drum joins the ones that are there. Anything else is there already.
  if (old && !(cable.rows?.length && strikable(to, cable.port) && !cable.rows.every((r) => old.rows?.includes(r)))) return;
  if (cable.rows?.length && !(from.type === "drums" && strikable(to, cable.port))) return;
  if (old) return { ...p, cables: p.cables.map((c) => (c === old ? proper(p, { ...old, rows: [...(old.rows ?? []), ...cable.rows!] }) : c)) };
  const many = moduleOf(to).inputs.find((i) => i.port === cable.port)?.many;
  const next = {
    ...p,
    cables: [
      ...p.cables.filter(
        (c) => many || c.to !== cable.to || c.port !== cable.port,
      ),
      proper(p, cable),
    ],
  };
  return sound(next) ? next : undefined;
}
export const same = (a: Cable, b: Cable) =>
  a.from === b.from && a.to === b.to && a.port === b.port;

/** Whether something can be heard after this module, and not only seen or followed. */
function sounds(p: Patch, id: string): boolean {
  return (
    id === MIXER ||
    p.cables.some((c) => {
      const out = c.from === id && !["key", "heard"].includes(c.port) && moduleOf(find(p, c.to)!).out;
      return out && (c.to === MIXER || !["mod", "image", "none"].includes(out)) && sounds(p, c.to);
    })
  );
}
/** The rows of a drum machine that play somewhere else, and so not in the kit. */
export const apart = (p: Patch, id: string): number[] =>
  p.cables.flatMap((c) => {
    const n = c.from === id && find(p, c.to);
    return n && ["pick", "trigger"].includes(n.type) && !n.off && sounds(p, n.id) ? [drumRows.indexOf(n.values.row)] : [];
  });

/** Every module whose signal ends up in the speakers, in one section or any. */
export function heard(p: Patch, section?: number): Set<string> {
  p = heardOnly(p);
  const found = new Set<string>();
  const solo = Object.entries(p.channels).some(
    ([id, c]) => c.solo && inputs(p, MIXER).some((a) => a.from === id),
  );
  // What only a picture asks for must not make a muted voice count as heard.
  const visit = (id: string, watched = false) => {
    if (found.has(id)) return;
    found.add(id);
    const n = find(p, id);
    for (const c of inputs(p, id))
      if ((!n?.off || c.port === "in") && (!watched || forEye(p, c.from))) visit(c.from, watched);
  };
  for (const c of inputs(p, MIXER)) {
    const m = channel(p, c.from);
    if (!m.mute && (!solo || m.solo) && !(section !== undefined && p.sections.length > 1 && m.rests.includes(section)))
      visit(c.from);
  }
  // Everything goes through a Master, so it plays while anything does.
  if (found.size) for (const n of p.nodes) if (n.type === "master" && !n.off) visit(n.id);
  // A picture sees what is heard, and signals that were made for it alone.
  const screen = pictured(p);
  if (screen && !screen.off) {
    found.add(screen.id);
    for (const c of inputs(p, screen.id))
      if (forEye(p, c.from)) visit(c.from, true);
  }
  return found;
}

const forEye = (p: Patch, id: string) => ["mod", "image"].includes(moduleOf(find(p, id)!).out) || !reaches(p, id, MIXER);
/** Whether the picture on the screen is patched together here. */
export const painted = (p: Patch) => {
  const n = pictured(p);
  return n && !n.off ? (inputs(p, n.id, "image")[0] ?? inputs(p, n.id, "back")[0])?.from : undefined;
};
/** Everything that is only there for the eye: the pictures, and the movement that goes nowhere else. */
export function forShow(p: Patch): Set<string> {
  const ids = new Set(p.nodes.filter((n) => seen(n.type) || n.type === "listen").map((n) => n.id));
  for (let more = true; more; ) {
    more = false;
    for (const n of p.nodes) {
      const next = p.cables.filter((c) => c.from === n.id);
      if (!ids.has(n.id) && moduleOf(n).out === "mod" && next.length && next.every((c) => ids.has(c.to))) more = !!ids.add(n.id);
    }
  }
  return ids;
}
/** The module that steers the picture. The first one has it. */
export const pictured = (p: Patch) => p.nodes.find((n) => n.type === "screen" && !n.off) ?? p.nodes.find((n) => n.type === "screen");

// --- sections -------------------------------------------------------------
/** Where a value sits between its ends, 0 to 1, and back again. */
export const place = (a: Param, v: number) =>
  a.log ? Math.log(v / a.min!) / Math.log(a.max! / a.min!) : (v - a.min!) / (a.max! - a.min!);
export const placed = (a: Param, u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return a.log ? a.min! * (a.max! / a.min!) ** t : a.min! + t * (a.max! - a.min!);
};
export const turnable = (a: Param) => !!a.mod && !a.options;
export const turnsOf = (p: Patch, n: Node, key: string): Turn[] | undefined => {
  const list = p.sections.length > 1 ? n.turns?.[key] : undefined;
  return list && p.sections.map((_, i) => list[i] ?? [0, 0]);
};
/** A value where the song is now, moved by its section. */
export function turned(p: Patch, n: Node, a: Param, song: number): number {
  const list = turnsOf(p, n, a.key);
  if (!list) return n.values[a.key];
  const at = placeIn(p.sections, song),
    [from, to] = list[at.index],
    t = (at.at - at.start) / p.sections[at.index].length;
  // As the code does it: along the line between the two ends as they are heard.
  const u = (off: number) => Math.max(0, Math.min(1, place(a, n.values[a.key]) + off));
  return placed(a, u(from) + (u(to) - u(from)) * t);
}
/** The song form has changed. Everything that belongs to a section follows. */
export function reformed(p: Patch, sections: Section[], moved?: (index: number) => number | undefined): Patch {
  if (!moved) return { ...p, sections };
  const follow = <T>(list: T[]) => {
    const next: T[] = [];
    list.forEach((v, i) => {
      const k = moved(i);
      if (k !== undefined) next[k] = v;
    });
    return next;
  };
  return {
    ...p,
    sections,
    channels: Object.fromEntries(Object.entries(p.channels).map(([id, c]) => [id, { ...c, rests: c.rests.map(moved).filter((k) => k !== undefined) }])),
    nodes: p.nodes.map((n) => ({
      ...n,
      ...(n.turns ? { turns: Object.fromEntries(Object.entries(n.turns).map(([k, list]) => [k, follow(list)])) } : {}),
      ...(n.looks ? { looks: follow(n.looks) } : {}),
      ...(n.phrases ? { phrases: { ...n.phrases, of: Array.from(follow(n.phrases.of), (s) => s ?? "") } } : {}),
      ...(n.values.world?.director ? { values: { ...n.values, world: { ...n.values.world, director: { ...n.values.world.director, parts: Array.from(follow(n.values.world.director.parts), (part) => part ?? null) } } } } : {}),
    })),
  };
}
/** A section once more, right after itself. Whatever belongs to the first belongs to the second, until somebody changes one of them. */
export function doubled(p: Patch, i: number): Patch {
  const sections = [...p.sections.slice(0, i + 1), { ...p.sections[i] }, ...p.sections.slice(i + 1)],
    next = reformed(p, sections, (k) => (k > i ? k + 1 : k)),
    both = <T>(list: T[] | undefined, none: T) => list && Array.from({ length: Math.max(list.length, i + 2) }, (_, k) => list[k === i + 1 ? i : k] ?? none);
  return {
    ...next,
    channels: Object.fromEntries(Object.entries(next.channels).map(([id, c]) => [id, c.rests.includes(i) ? { ...c, rests: [...c.rests, i + 1].sort((a, b) => a - b) } : c])),
    nodes: next.nodes.map((n) => ({
      ...n,
      ...(n.turns ? { turns: Object.fromEntries(Object.entries(n.turns).map(([k, list]) => [k, both(list, [0, 0] as Turn)!])) } : {}),
      ...(n.looks ? { looks: both(n.looks, "") } : {}),
      ...(n.phrases ? { phrases: { ...n.phrases, of: both(n.phrases.of, "")! } } : {}),
      ...(n.values.world?.director ? { values: { ...n.values, world: { ...n.values.world, director: { ...n.values.world.director, parts: both(n.values.world.director.parts, null) } } } } : {}),
    })),
  };
}
/** What Mutate made of a module, with the pinned values put back. */
export function pinned(n: Node, next: Values): Values {
  if (!n.pins?.length) return next;
  const known = moduleOf(n).params.map((a) => a.key);
  return Object.fromEntries(
    Object.entries(next).map(([k, v]) => [k, n.pins!.includes(known.includes(k) ? k : "*") ? n.values[k] : v]),
  );
}

// --- instruments ----------------------------------------------------------
const FACE = 104;
export const shell = (p: Patch, id: string) =>
  p.groups?.find((g) => !g.open && g.members.includes(id));
/** What a knob on an instrument turns. A macro is a knob in itself. */
export function knob(p: Patch, k: Knob): Param | undefined {
  const n = find(p, k.node);
  if (!n) return;
  if (n.type === "macro" && k.key === "value")
    return { key: "value", label: title(n), min: 0, max: 1, step: 0.01, show: (v) => Math.round(v * 100) + "%" };
  return moduleOf(n).params.find((a) => a.key === k.key);
}
/** The outside of an instrument: its sockets, its knobs and its size. */
export function outside(p: Patch, g: Group) {
  const has = (id: string) => g.members.includes(id),
    nodes = p.nodes.filter((n) => has(n.id));
  const outs = nodes
    .filter((n) => {
      const next = p.cables.filter((c) => c.from === n.id);
      return moduleOf(n).out !== "none" && (!next.length || next.some((c) => !has(c.to)));
    })
    .map((n) => n.id);
  const ins = nodes.flatMap((n) =>
    moduleOf(n).inputs
      .filter((i) => {
        const from = inputs(p, n.id, i.port);
        return !from.length || from.some((c) => !has(c.from));
      })
      .map((i) => ({ node: n.id, key: i.port })),
  );
  // Whatever is moved from outside needs a socket, chosen as a knob or not.
  const moved = p.cables
    .filter((c) => has(c.to) && !has(c.from) && moduleOf(find(p, c.to)!).params.some((a) => a.key === c.port))
    .map((c) => ({ node: c.to, key: c.port }))
    .filter((k) => !g.knobs.some((a) => a.node === k.node && a.key === k.key));
  const knobs = [...g.knobs.filter((k) => knob(p, k)), ...moved];
  const face = Math.max(FACE, 24 + 34 * Math.max(ins.length, outs.length));
  return { ins, outs, knobs, face, w: Math.max(200, knobs.length * 64), h: HEAD + face + (knobs.length ? FOOT : 0) };
}
/** Where a module's socket comes out on the instrument it sits in. */
export function through(p: Patch, g: Group, id: string, port: string) {
  const o = outside(p, g);
  if (port.startsWith("out")) {
    const i = Math.max(0, o.outs.indexOf(id));
    return moduleOf(find(p, id)!).out === "mod"
      ? { x: (o.w * (i + 1)) / (o.outs.length + 1), y: 0, dx: 0, dy: -1 }
      : { x: o.w, y: HEAD + 24 + i * 34, dx: 1, dy: 0 };
  }
  const i = o.ins.findIndex((k) => k.node === id && k.key === port);
  if (i >= 0) return { x: 0, y: HEAD + 24 + i * 34, dx: -1, dy: 0 };
  const k = o.knobs.findIndex((a) => a.node === id && a.key === port);
  return { x: ((Math.max(0, k) + 0.5) * o.w) / Math.max(1, o.knobs.length), y: o.h, dx: 0, dy: 1 };
}
export type Piece = { id: string; x: number; y: number; w: number; h: number; ids: string[]; node?: Node; group?: Group; area?: Area };
/** The group a module is out of sight in. */
export const under = (p: Patch, id: string) => p.areas?.find((a) => a.shut && a.members.includes(id));
/** What crosses the edge of a group: the sockets that something outside goes into, and the modules that something outside listens to. */
export function crossings(p: Patch, a: Area) {
  const has = (id: string) => a.members.includes(id),
    ins: { node: string; key: string }[] = [],
    outs: string[] = [];
  for (const c of p.cables) {
    if (has(c.to) && !has(c.from) && !ins.some((k) => k.node === c.to && k.key === c.port)) ins.push({ node: c.to, key: c.port });
    if (has(c.from) && !has(c.to) && !outs.includes(c.from)) outs.push(c.from);
  }
  return { ins, outs };
}
const CARD = { w: 216, h: 62, step: 22 };
/** A closed group as a card, where the first of its modules stands. */
export function card(p: Patch, a: Area) {
  const own = p.nodes.filter((n) => a.members.includes(n.id)),
    at = own.length ? { x: Math.min(...own.map((n) => shell(p, n.id)?.x ?? n.x)), y: Math.min(...own.map((n) => shell(p, n.id)?.y ?? n.y)) } : { x: 0, y: 0 },
    { ins, outs } = crossings(p, a);
  return { ...at, w: CARD.w, h: HEAD + Math.max(CARD.h, 18 + CARD.step * Math.max(ins.length, outs.length)) };
}
/** Where a socket comes out on the card of the group it is in. */
export function edge(p: Patch, a: Area, id: string, port: string) {
  const { ins, outs } = crossings(p, a),
    out = port.startsWith("out"),
    i = out ? outs.indexOf(id) : ins.findIndex((k) => k.node === id && k.key === port);
  return { x: out ? CARD.w : 0, y: HEAD + 18 + Math.max(0, i) * CARD.step, dx: out ? 1 : -1, dy: 0 };
}
/** Everything that can be seen: loose modules, and instruments and groups that are closed. */
export function pieces(p: Patch): Piece[] {
  return [
    ...p.nodes.filter((n) => !shell(p, n.id) && !under(p, n.id)).map((n) => ({ id: n.id, x: n.x, y: n.y, ...size(p, n), ids: [n.id], node: n })),
    ...(p.groups ?? [])
      .filter((g) => !g.open && !under(p, g.members[0]))
      .map((g) => {
        const { w, h } = outside(p, g);
        return { id: g.id, x: g.x, y: g.y, w, h, ids: g.members, group: g };
      }),
    ...(p.areas ?? []).filter((a) => a.shut).map((a) => ({ id: a.id, ...card(p, a), ids: a.members, area: a })),
  ];
}
export function box(list: { x: number; y: number; w: number; h: number }[]) {
  const x = Math.min(...list.map((a) => a.x)),
    y = Math.min(...list.map((a) => a.y));
  return { x, y, w: Math.max(...list.map((a) => a.x + a.w)) - x, h: Math.max(...list.map((a) => a.y + a.h)) - y };
}
/** Move modules, and any closed instrument they fill. */
export function shifted(p: Patch, ids: string[], dx: number, dy: number): Patch {
  return {
    ...p,
    nodes: p.nodes.map((n) => (ids.includes(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
    ...(p.groups ? { groups: p.groups.map((g) => (g.members.every((id) => ids.includes(id)) ? { ...g, x: g.x + dx, y: g.y + dy } : g)) } : {}),
  };
}
/** An instrument made of these modules, with a few likely knobs brought out. */
export function grouped(p: Patch, ids: string[], name: string): Patch {
  const members = p.nodes.filter((n) => ids.includes(n.id) && n.id !== MIXER);
  if (!members.length) return p;
  const at = box(members.map((n) => ({ x: n.x, y: n.y, ...size(p, n) })));
  const likely = members.map((n) =>
    n.type === "macro"
      ? [{ node: n.id, key: "value" }]
      : moduleOf(n).params
          .filter((a) => !a.options && !inputs(p, n.id, a.key).length)
          .sort((a, b) => +!!b.mod - +!!a.mod)
          .map((a) => ({ node: n.id, key: a.key })),
  );
  // Macros were made to be played, so they come first. Then one from each.
  const knobs = [...members.flatMap((n, i) => (n.type === "macro" ? likely[i] : []))];
  for (let k = 0; k < 2; k++)
    members.forEach((n, i) => n.type !== "macro" && likely[i][k] && knobs.push(likely[i][k]));
  const g: Group = { id: uid(), name, x: at.x, y: at.y, members: members.map((n) => n.id), knobs: knobs.slice(0, 4) };
  return kept({
    ...p,
    groups: [...(p.groups ?? []).map((o) => ({ ...o, members: o.members.filter((id) => !g.members.includes(id)) })), g],
  });
}
/** Show what is inside, where the closed instrument stood. */
export function opened(p: Patch, id: string): Patch {
  const g = p.groups?.find((a) => a.id === id);
  if (!g) return p;
  const at = box(p.nodes.filter((n) => g.members.includes(n.id)).map((n) => ({ x: n.x, y: n.y, ...size(p, n) })));
  const next = shifted(p, g.members, g.x - at.x, g.y - at.y);
  next.groups = next.groups!.map((a) => (a.id === id ? { ...g, open: true } : a));
  const all = pieces(next),
    mine = { x: g.x, y: g.y, w: at.w, h: at.h };
  const hit = all.some((a) => !g.members.includes(a.id) && a.x < mine.x + mine.w && a.x + a.w > mine.x && a.y < mine.y + mine.h && a.y + a.h > mine.y);
  return hit ? tidy(next) : next;
}
export function closed(p: Patch, id: string): Patch {
  const g = p.groups?.find((a) => a.id === id);
  if (!g) return p;
  const at = box(p.nodes.filter((n) => g.members.includes(n.id)).map((n) => ({ x: n.x, y: n.y, ...size(p, n) })));
  return { ...p, groups: p.groups!.map((a) => (a.id === id ? { ...a, open: false, x: at.x, y: at.y } : a)) };
}
/** A frame around these modules. One that is in a frame already leaves it, and an instrument comes whole. */
export function framed(p: Patch, ids: string[], name: string, tint = tints[(p.areas ?? []).length % tints.length]): Patch {
  const members = whole(p, ids);
  if (!members.length) return p;
  const rest = (p.areas ?? []).map((a) => ({ ...a, members: a.members.filter((id) => !members.includes(id)) })).filter((a) => a.members.length);
  return { ...p, areas: [...rest, { id: uid(), name, tint, members }] };
}
const whole = (p: Patch, ids: string[]) => {
  const more = new Set([...ids, ...(p.groups ?? []).filter((g) => g.members.some((id) => ids.includes(id))).flatMap((g) => g.members)]);
  return p.nodes.filter((n) => more.has(n.id) && n.id !== MIXER).map((n) => n.id);
};
/** Take the frame away. What was in it stays as it is. */
export function unframed(p: Patch, id: string): Patch {
  const { areas, ...rest } = p,
    left = (areas ?? []).filter((a) => a.id !== id);
  return left.length ? { ...rest, areas: left } : rest;
}
/** Groups forget modules that are gone, and hold the whole of an instrument or none of it. */
function framesKept(p: Patch): Patch {
  if (!p.areas) return p;
  const used = new Set<string>();
  let changed = !p.areas.length;
  const areas = p.areas.map((a) => {
    const members = whole(p, a.members).filter((id) => !used.has(id));
    members.forEach((id) => used.add(id));
    if (members.length === a.members.length && members.every((id) => a.members.includes(id))) return a;
    changed = true;
    return { ...a, members };
  });
  if (!changed) return p;
  const { areas: _, ...rest } = p,
    left = areas.filter((a) => a.members.length);
  return left.length ? { ...rest, areas: left } : rest;
}
/** Instruments forget modules that are gone, and disappear with the last one. */
export const kept = (p: Patch): Patch => framesKept(instrumentsKept(p));
function instrumentsKept(p: Patch): Patch {
  if (!p.groups) return p;
  const whole = p.groups.every((g) => g.members.length && g.members.every((id) => find(p, id)) && g.knobs.every((k) => g.members.includes(k.node)));
  if (whole) return p;
  return {
    ...p,
    groups: p.groups
      .map((g) => {
        const members = g.members.filter((id) => find(p, id));
        return { ...g, members, knobs: g.knobs.filter((k) => members.includes(k.node)) };
      })
      .filter((g) => g.members.length),
  };
}

export function size(p: Patch, n: Node) {
  if (n.box) return n.box;
  const m = moduleOf(n);
  if (n.type === MIXER)
    return {
      w: m.w,
      h: HEAD + STRIP + (inputs(p, MIXER).length + 1) * ROW,
    };
  if (n.fold) return { w: Math.min(m.w, 190), h: HEAD + 6 };
  return { w: m.w, h: HEAD + m.h + (m.params.length ? FOOT : 0) };
}
/** Where a socket sits, relative to its module, and which way it faces. */
export function socket(p: Patch, n: Node, port: string, from?: string) {
  const { w, h } = size(p, n),
    m = moduleOf(n);
  // A machine has a socket for each thing that comes out of it.
  if (branched(n.type) && port.startsWith("out") && !n.box) {
    const i = Math.max(0, exitsOf(n).findIndex((o) => o.id === port.slice(4)));
    return { x: w, y: n.fold ? HEAD / 2 : HEAD + 24 + i * 34, dx: 1, dy: 0 };
  }
  // Every drum has a socket beside its row, and the whole kit has one above them.
  if (n.type === "drums" && port.startsWith("out") && !n.fold && !n.box) {
    const i = drumRows.indexOf(port.slice(4));
    return { x: w, y: i < 0 ? HEAD / 2 : HEAD + 7 + ((m.h - 14) * (i + 0.5)) / 5, dx: 1, dy: 0 };
  }
  if (port.startsWith("out"))
    return m.out === "mod"
      ? { x: w / 2, y: 0, dx: 0, dy: -1 }
      : { x: w, y: n.fold ? HEAD / 2 : HEAD + 24, dx: 1, dy: 0 };
  if (n.type === MIXER) {
    const rows = inputs(p, MIXER),
      i = from ? rows.findIndex((c) => c.from === from) : rows.length;
    return {
      x: 0,
      y: HEAD + STRIP + ((i < 0 ? rows.length : i) + 0.5) * ROW,
      dx: -1,
      dy: 0,
    };
  }
  const i = m.inputs.findIndex((a) => a.port === port);
  if (i >= 0)
    return { x: 0, y: n.fold ? HEAD / 2 : HEAD + 24 + i * 34, dx: -1, dy: 0 };
  const k = m.params.findIndex((a) => a.key === port);
  return {
    x: n.fold ? w / 2 : ((k + 0.5) * w) / m.params.length,
    y: h,
    dx: 0,
    dy: 1,
  };
}

/** Copies of some modules and the cables between them, with new identities. */
export function clone(nodes: Node[], cables: Cable[], dx: number, dy: number, groups: Group[] = [], areas: Area[] = []) {
  const ids = new Map(nodes.map((n) => [n.id, uid()]));
  return {
    nodes: copy(nodes).map((n) => ({
      ...n,
      ...(n.type === "role" ? { values: { ...n.values, role: recast(n.values.role, ids) } } : {}),
      id: ids.get(n.id)!,
      x: n.x + dx,
      y: n.y + dy,
    })),
    cables: cables
      .filter((c) => ids.has(c.from) && ids.has(c.to))
      .map((c) => ({ ...c, from: ids.get(c.from)!, to: ids.get(c.to)! })),
    groups: groups
      .filter((g) => g.members.every((id) => ids.has(id)))
      // Whether the first one is heard is not a thing of the copy.
      .map(({ mute: _m, solo: _s, ...g }) => ({
        ...g,
        id: uid(),
        x: g.x + dx,
        y: g.y + dy,
        members: g.members.map((id) => ids.get(id)!),
        ...(g.plays ? { plays: ids.get(g.plays) } : {}),
        ...(g.look?.case ? { look: { ...g.look, case: rewired(copy(g.look.case), ids) } } : {}),
        knobs: g.knobs.filter((k) => ids.has(k.node)).map((k) => ({ ...k, node: ids.get(k.node)! })),
      })),
    areas: areas.filter((a) => a.members.every((id) => ids.has(id))).map((a) => ({ ...a, id: uid(), members: a.members.map((id) => ids.get(id)!) })),
  };
}

/** Read a patch from a file. Anything unknown is refused rather than guessed. */
export function cleaned(raw: any): Patch | undefined {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.nodes)) return;
  const p = blank();
  const number = (v: any, fallback: number) => (Number.isFinite(v) ? v : fallback);
  if (typeof raw.key?.root === "string" && /^[A-G]#?$/.test(raw.key.root) && raw.key.mode in modes)
    p.key = { root: raw.key.root, mode: raw.key.mode };
  p.nodes = raw.nodes
    // The name of a module is written in the code, so nothing but plain names is let through.
    .filter((n: any) => typeof n?.id === "string" && /^[\w-]+$/.test(n.id) && Object.hasOwn(modules, n.type))
    .map((n: any) => ({
      id: n.id,
      type: n.type,
      x: number(n.x, 0),
      y: number(n.y, 0),
      ...(typeof n.name === "string" ? { name: n.name.slice(0, 40) } : {}),
      values: restored(n.type, n.values),
      ...(n.off ? { off: true } : {}),
      ...(n.lock ? { lock: true } : {}),
      ...(n.fold ? { fold: true } : {}),
      ...(n.still ? { still: true } : {}),
      ...extras({ ...n, values: restored(n.type, n.values) }),
    }));
  p.nodes = p.nodes.filter(
    (n, i) =>
      (n.type === MIXER) === (n.id === MIXER) &&
      p.nodes.findIndex((m) => m.id === n.id) === i,
  );
  if (!find(p, MIXER)) p.nodes.push(blank().nodes[0]);
  let next = p;
  for (const c of Array.isArray(raw.cables) ? raw.cables : [])
    next = connected(next, { from: String(c?.from), to: String(c?.to), port: String(c?.port), depth: Math.max(-1, Math.min(1,number(c?.depth,1))),
      ...(Array.isArray(c?.rows) && c.rows.some((r: any) => drumRows.includes(r)) && !branched(find(next, String(c?.from))?.type) ? { rows: drumRows.filter((r) => c.rows.includes(r)) } : {}),
      ...(Array.isArray(c?.rows) && branched(find(next, String(c?.from))?.type) ? { rows: c.rows.filter((r: any) => typeof r === "string" && exitKind(find(next, String(c.from))!, r)).slice(0, 12) } : {}),
      ...(hows.includes(c?.how) ? { how: c.how, fall: number(c?.fall, FALL), rise: number(c?.rise, 0) } : { least: number(c?.least, 0) }),
      ...(c?.off === true ? { off: true } : {}) }) ?? next;
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .slice(0, 16)
    .map((s: any) => ({
      name: String(s?.name ?? "").slice(0, 16) || "Part",
      length: Math.max(1, Math.min(64, Math.round(number(s?.length, 4)))),
    }));
  if (sections.length) next.sections = sections;
  for (const [id, c] of Object.entries<any>(raw.channels ?? {}))
    if (find(next, id))
      next.channels[id] = {
        level: Math.max(0, Math.min(1.2, number(c?.level, 0.8))),
        mute: !!c?.mute,
        solo: !!c?.solo,
        rests: Array.isArray(c?.rests) ? c.rests.filter(Number.isInteger) : [],
      };
  const groups = instruments(next, raw.groups);
  if (groups.length) next.groups = groups;
  const areas = frames(next, raw.areas);
  if (areas.length) next.areas = areas;
  next = framesKept(next);
  const desk = cleanedDesk(raw.desk, groups);
  if (desk) next.desk = desk;
  // These become names in the code, so nothing but plain addresses is let through.
  const played = (Array.isArray(raw.played) ? raw.played : []).filter((k: any) => typeof k === "string" && /^[\w-]+\/[\w-]+$/.test(k)).slice(0, 200);
  if (played.length) next.played = played;
  const arrange = cleanedArrange(raw.arrange),
    song = raw.song ? cleanedSong(raw.song, cleaned) : undefined;
  if (arrange) allowedIn(next, arrange);
  if (song)
    for (const l of song.lanes) {
      const of = l.of === song.open ? next : song.sources.find((s) => s.id === l.of)?.patch;
      for (const c of l.clips) {
        if (of) (keptOf(of, c), c.own && allowedIn(of, c.own));
        else delete c.over;
      }
    }
  if (arrange) next.arrange = { ...arrange, lanes: arrange.lanes.filter((l) => find(next, l.of) || groups.some((g) => g.id === l.of)) };
  if (song) next.song = song;
  next.code = typeof raw.code === "string" ? raw.code : "";
  return next;
}
/** Groups from a file. What is not known about them is left out. */
export function frames(p: Patch, raw: any): Area[] {
  const list: Area[] = [];
  for (const a of Array.isArray(raw) ? raw.slice(0, 200) : []) {
    if (typeof a?.id !== "string" || !/^[\w-]+$/.test(a.id) || find(p, a.id) || p.groups?.some((g) => g.id === a.id) || list.some((k) => k.id === a.id)) continue;
    const members = (Array.isArray(a.members) ? a.members : []).filter((id: any, i: number, all: any[]) => id !== MIXER && find(p, id) && all.indexOf(id) === i && !list.some((k) => k.members.includes(id)));
    if (members.length)
      list.push({ id: a.id, name: String(a.name ?? "").slice(0, 40) || "Group", tint: tints.includes(a.tint) ? a.tint : tints[0], ...(typeof a.note === "string" && a.note ? { note: a.note.slice(0, 400) } : {}), ...(a.shut === true ? { shut: true } : {}), members });
  }
  return list;
}
export function instruments(p: Patch, raw: any): Group[] {
  const taken = new Set([MIXER]),
    list: Group[] = [];
  for (const g of Array.isArray(raw) ? raw : []) {
    if (typeof g?.id !== "string" || find(p, g.id) || list.some((a) => a.id === g.id)) continue;
    const members: string[] = (Array.isArray(g.members) ? g.members : []).filter((id: any, i: number, all: any[]) => find(p, id) && !taken.has(id) && all.indexOf(id) === i);
    if (!members.length) continue;
    members.forEach((id) => taken.add(id));
    list.push({
      id: g.id,
      name: String(g.name ?? "").slice(0, 40) || "Instrument",
      x: Number.isFinite(g.x) ? g.x : find(p, members[0])!.x,
      y: Number.isFinite(g.y) ? g.y : find(p, members[0])!.y,
      ...(g.open ? { open: true } : {}),
      members,
      ...(g.look ? { look: cleanedLook(g.look) } : {}),
      ...(g.mute === true ? { mute: true } : {}),
      ...(g.solo === true ? { solo: true } : {}),
      ...(members.includes(g.plays) ? { plays: g.plays } : {}),
      ...(typeof g.from === "string" && /^[\w-]{1,24}$/.test(g.from) ? { from: g.from } : {}),
      knobs: (Array.isArray(g.knobs) ? g.knobs : [])
        .map((k: any) => ({ node: String(k?.node), key: String(k?.key) }))
        .filter((k: Knob, i: number, all: Knob[]) => members.includes(k.node) && knob(p, k) && all.findIndex((a) => a.node === k.node && a.key === k.key) === i),
    });
  }
  return list;
}
function extras(raw: any): Partial<Node> {
  const params = moduleOf(raw).params,
    out: Partial<Node> = {};
  if (Array.isArray(raw.pins)) {
    const pins = raw.pins.filter((k: any) => k === "*" || params.some((a) => a.key === k));
    if (pins.length) out.pins = pins;
  }
  const turns: Record<string, Turn[]> = {};
  const off = (v: any) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  for (const a of params) {
    const list = turnable(a) && raw.turns && Object.hasOwn(raw.turns, a.key) ? raw.turns[a.key] : undefined;
    if (Array.isArray(list)) turns[a.key] = list.slice(0, 16).map((t: any): Turn => [off(t?.[0]), off(t?.[1])]);
  }
  if (Object.keys(turns).length) out.turns = turns;
  if (raw.type === "screen" && Array.isArray(raw.looks))
    out.looks = Array.from(raw.looks.slice(0, 16), (s: any) => (typeof s === "string" ? s.slice(0, 40) : ""));
  const phrases = raw.phrases && cleanedPhrases(raw.type, raw.values, raw.phrases, (v) => restored(raw.type, v));
  if (phrases) out.phrases = phrases;
  return out;
}
/** What a clip has of its own is a knob or a choice of a module, and never code, a file or a name. */
function keptOf(p: Patch, c: Clip) {
  const over = Object.fromEntries(Object.entries(c.over ?? {}).filter(([to, v]) => {
    const [id, key] = to.split("/"), n = find(p, id), a = n && moduleOf(n).params.find((k) => k.key === key);
    return a && (a.options ? a.options.includes(v as never) : typeof v === "number" && restored(n.type, { ...n.values, [key]: v })[key] === v);
  }));
  if (Object.keys(over).length) c.over = over;
  else delete c.over;
}
const allowedIn = (p: Patch, a: Arrange) => a.lanes.forEach((l) => l.clips.forEach((c) => keptOf(p, c)));
function restored(type: string, raw: any): Values {
  if(type==="steps" && Array.isArray(raw?.notes))raw=normalize(type,raw);
  if(type==="chords" && raw && typeof raw==="object")raw=normalize(type,raw);
  if(type==="arp" && raw?.order?.length===8) raw=arpValues(raw);
  // A shader brings its own knobs, so it is read before their values are.
  const own = type === "vShader" ? { lab: cleanedLab(raw?.lab) } : type === "vWorld" ? { world: cleanedWorld(raw?.world) } : type === "tone" ? { voice: cleanedVoice(raw?.voice) } : type === "dub" ? { dub: cleanedDub(raw?.dub) } : type === "pads" ? { kit: cleanedKit(raw?.kit ?? modules.pads.defaults.kit) } : type === "rules" ? { rules: cleanedRules(raw?.rules) } : type === "motionlab" ? { machine: cleanedMachine(raw?.machine ?? modules.motionlab.defaults.machine) } : type === "role" ? { role: cleanedRole(raw?.role) } : type === "gathering" ? cleanedGathering(raw) : type === "conduct" ? { conduct: cleanedConduct(raw?.conduct) } : undefined;
  const m = own ? moduleOf({ type, values: own }) : modules[type],
    base: Values = { ...copy(m.defaults), ...own },
    params = m.params;
  for (const key of Object.keys(base)) {
    if (own && key in own) continue;
    const v = raw?.[key],
      a = params.find((b) => b.key === key);
    if (v === undefined || typeof v !== typeof base[key]) continue;
    if (Array.isArray(base[key]) !== Array.isArray(v)) continue;
    if (a?.options && !a.options.includes(v)) continue;
    if (typeof v === "number" && !Number.isFinite(v)) continue;
    if (Array.isArray(v) && !fits(base[key], v)) continue;
    if ((type === "steps" || type === "drums") && (key === "beat" || (key === "swing" && !a))) {
      base[key] = key === "swing" ? Math.max(0, Math.min(0.6, v)) : v < 1 ? base[key] : Math.min(64, Math.round(v));
      continue;
    }
    if (key === "ink" || key === "paper") {
      base[key] = hexes(v).slice(0, key === "paper" ? 1 : undefined).join(" ");
      continue;
    }
    if (typeof v === "string" && v.length > 80 && key === "text") {
      base[key] = v.slice(0, 80);
      continue;
    }
    if (type === "kept" && key === "notes") continue;
    if (key === "steps" && type === "kept" && !["scale", "semitones", "pitch"].includes(v)) continue;
    if ((type === "while" || type === "cue") && (key === "state" || key === "name")) {
      base[key] = key === "state" ? v.replace(/\W/g, "").slice(0, 24) : v.slice(0, 20);
      continue;
    }
    if (type === "rules" && key === "drum" && ![...drumRows, "every drum"].includes(v)) continue;
    if (type === "landings" && key === "take") continue;
    if (type === "landings" && key === "bars" && !lengths.includes(v)) continue;
    if (type === "landings" && ["low", "high", "steps"].includes(key)) {
      base[key] = key === "steps" ? Math.max(1, Math.min(28, Math.round(v))) : Math.max(-10, Math.min(10, v));
      continue;
    }
    if (typeof v === "string" && v.length > 64 && key === "source") continue;
    base[key] = a && !a.options && typeof v === "number" ? Math.max(a.min!, Math.min(a.max!, v)) : copy(v);
  }
  if (type === "kept") base.notes = cleanedNotes(raw?.notes, 32, 1024);
  if (type === "landings") {
    base.take = cleanedTake(raw?.take, base.bars);
    if (base.from !== "take") base.from = "live";
  }
  return base;
}
// Lists hold numbers and rests, or rows of numbers. Never text: it becomes code.
function fits(base: any[], v: any[]): boolean {
  return (
    v.length === base.length &&
    v.every((a, i) =>
      Array.isArray(base[i])
        ? Array.isArray(a) && fits(base[i], a)
        : a === null || Number.isFinite(a),
    )
  );
}

export const roots = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const modes: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11],
  "minor pentatonic": [0, 3, 5, 7, 10],
  "major pentatonic": [0, 2, 4, 7, 9],
};
export function midi(key: Key, octave: number, degree: number) {
  const scale = modes[key.mode],
    d = Math.round(degree),
    turn = Math.floor(d / scale.length);
  return 12 * (octave + 1 + turn) + roots.indexOf(key.root) + scale[d - turn * scale.length];
}
export const pitchName = (m: number) =>
  roots[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

/** Which section a cycle of the song falls in, and how far into the song. */
export function placeIn(sections: Section[], cycle: number) {
  const total = sections.reduce((n, s) => n + s.length, 0),
    at = ((cycle % total) + total) % total;
  let start = 0;
  for (let i = 0; i < sections.length; i++) {
    if (at < start + sections[i].length) return { index: i, start, at, total };
    start += sections[i].length;
  }
  return { index: 0, start: 0, at: 0, total };
}

/** A cable from a machine that has been changed: what it carries has to be there, and be what it was. */
function stillOut(p: Patch, c: Cable, n: Node): Cable[] {
  const to = find(p, c.to)!,
    rows = (c.rows ?? []).filter((r) => { const o = exitKind(n, r); return o && accepts(to, c.port).includes(o); });
  return rows.length ? [rows.length === c.rows!.length ? c : { ...c, rows }] : [];
}
/** Another shader, or another world, in a module. Cables, journeys and pins stay with the knobs that are still there. */
export function reshaped(p: Patch, id: string, inside: Lab | World | Voice | Rules | Machine | Role | Conduct): Patch {
  const n = find(p, id)!,
    values = "steers" in inside ? { conduct: inside } : "senses" in inside ? { role: inside } : "outs" in inside ? wound({ ...n.values, machine: inside }) : "things" in inside ? inhabited({ ...n.values, world: inside }) : "routes" in inside ? strung({ ...n.values, voice: inside }) : "states" in inside ? minded({ ...n.values, rules: inside }) : worn({ ...n.values, lab: inside }),
    m = moduleOf({ type: n.type, values }),
    has = (key: string) => m.params.some((a) => a.key === key);
  if (m === moduleOf(n) && n.type !== "role" && n.type !== "conduct") return { ...p, nodes: p.nodes.map((k) => (k === n ? { ...n, values } : k)) };
  const turns = n.turns && Object.fromEntries(Object.entries(n.turns).filter(([k]) => has(k))),
    pins = n.pins?.filter((k) => k === "*" || has(k));
  return {
    ...p,
    nodes: p.nodes.map((k) => (k === n ? { ...n, values, turns: turns && Object.keys(turns).length ? turns : undefined, pins: pins?.length ? pins : undefined } : k)),
    cables: p.cables.filter((c) => c.to !== id || has(c.port) || m.inputs.some((i) => i.port === c.port)).flatMap((c) => (c.from === id && branched(n.type) ? stillOut(p, c, { ...n, values }) : [c])),
    ...(p.groups ? { groups: p.groups.map((g) => ({ ...g, knobs: g.knobs.filter((k) => k.node !== id || has(k.key)) })) } : {}),
  };
}
/** What plays hits begins to play tones, or the other way. Its cables move to the socket that fits, where there is one. */
export function refitted(p: Patch, id: string): Patch {
  let next: Patch = { ...p, cables: p.cables.filter((c) => c.from !== id) };
  for (const c of p.cables)
    if (c.from === id) {
      const other = { ...c, port: c.port === "in" ? "rhythm" : c.port === "rhythm" ? "in" : c.port };
      next = connected(next, c) ?? connected(next, other) ?? next;
    }
  return next;
}
/** The values of a new module, with some of them chosen. */
export const starting = (type: string, values: Values = {}): Values =>
  type === "vShader" ? worn({ lab: copy(modules.vShader.defaults.lab), ...values }) : type === "vWorld" ? inhabited({ world: copy(modules.vWorld.defaults.world), ...values }) : type === "tone" ? strung(values.voice ? { octave: 3, ...values } : { ...copy(modules.tone.defaults), ...values }) : type === "motionlab" ? wound(values.machine ? values : { ...copy(modules.motionlab.defaults), ...values }) : type === "chords" ? normalize(type, { ...copy(modules.chords.defaults), ...values }) : type === "rules" ? minded(values.rules ? values : { ...copy(modules.rules.defaults), ...values }) : { ...copy(modules[type].defaults), ...values };
/** GLSL that came with a file is not run until someone says yes to it. */
export function held(p: Patch): Patch {
  for (const n of patchesIn(p).flatMap((k) => k.nodes)) if (n.type === "vShader" && (n.values.lab.code !== undefined || n.values.lab.nodes.some((k: any) => k.type === "glsl"))) n.values.lab.guest = true;
  return p;
}
asks((p, id) => kindOf(p, id));

export { tidy };
