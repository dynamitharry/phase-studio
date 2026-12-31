// A thing on the surface as a hand on the sound: how high it stands is the note, how far to the
// side is how loud. What it steers is a value of the output that follows it, so everything that
// is played there goes along, whoever plays it.
import { isLive, outOf, outProps, part, partOf, play, read, rule, scales, uid, type Machine, type Out, type Part, type Rule } from "./machine";

export type Axis = "y" | "x";
export type Aim = "step" | "force" | "long";
export const axes: [Axis, string][] = [["y", "up and down"], ["x", "side to side"]];
export const aims: [Aim, string][] = [["step", "the note"], ["force", "how loud"], ["long", "how long"]];
export const beats: [number, string][] = [[1, "once a bar"], [0.5, "twice a bar"], [0.25, "4 times a bar"], [0.125, "8 times a bar"], [0.0625, "16 times a bar"]];

/** What this one steers, and where. */
export function steers(m: Machine, id: string): { out: Out; axis: Axis; aim: Aim }[] {
  return m.outs.flatMap((out) => aims.flatMap(([aim]) => { const v = out.v[aim]; return isLive(v) && v.of === id && (v.read === "x" || v.read === "y") ? [{ out, axis: v.read as Axis, aim }] : []; }));
}
/** Another one that has the output in its hand. */
export const holder = (o: Out, but = ""): string => { for (const [aim] of aims) { const v = o.v[aim]; if (isLive(v) && v.of && v.of !== but && (v.read === "x" || v.read === "y")) return v.of; } return ""; };
export const steps = (o: Out) => scales[o.o.scale]?.length ?? (o.o.scale === "free" ? 12 : 7);
/** How far it can be expected to go: as far as its path does, or about as far as one sees. */
function room(m: Machine, id: string, axis: Axis): [number, number] {
  const path = partOf(m, partOf(m, id)?.o.on), n = axis === "x" ? 0 : 1, move = path?.v[axis];
  if (path?.points && typeof move === "number") {
    const all = path.points.filter((_, i) => i % 2 === n), low = Math.min(...all) + move, high = Math.max(...all) + move;
    if (high - low > 0.5) return [+low.toFixed(2), +high.toFixed(2)];
  }
  return axis === "x" ? [-5, 5] : [-4, 4];
}
const usual = (aim: Aim) => outProps.find((p) => p.key === aim)!.value;
const withOut = (m: Machine, id: string, v: Out["v"]): Machine => ({ ...m, outs: m.outs.map((o) => (o.id === id ? { ...o, v: { ...o.v, ...v } } : o)) });
/** This way it moves is that in the sound, or nothing. Each way is one thing at a time, and each thing has one that steers it. */
export function steer(m: Machine, id: string, to: string, axis: Axis, aim: Aim | "", octaves = 2): Machine {
  for (const k of steers(m, id)) if (k.axis === axis || k.aim === aim) m = withOut(m, k.out.id, { [k.aim]: usual(k.aim) });
  const o = outOf(m, to);
  if (!aim || !o) return m;
  return withOut(m, to, { [aim]: read(axis, id, room(m, id, axis), aim === "step" ? [0, steps(o) * octaves] : aim === "force" ? [0.15, 1] : [0.03, 0.6]) });
}
/** All that it steers, on another output. */
export function moveTo(m: Machine, id: string, to: string): Machine {
  const had = steers(m, id), every = had.map((k) => beatOf(m, id, k.out.id)?.every).find((k) => k) ?? 0;
  for (const k of had) { const v = k.out.v[k.aim]; m = withOut(withOut(m, k.out.id, { [k.aim]: usual(k.aim) }), to, { [k.aim]: v }); }
  for (const o of new Set(had.map((k) => k.out.id))) m = beat(m, id, o, 0);
  return every ? beat(m, id, to, every) : m;
}
/** The rule that lets it play by itself, and how often. */
export function beatOf(m: Machine, id: string, to: string): { rule: Rule; clock: Part; every: number } | undefined {
  for (const r of m.rules) {
    const clock = r.when.on === "tick" ? partOf(m, r.when.of) : undefined;
    if (clock && r.do.some((a) => a.do === "play" && a.to === to && a.each === id)) return { rule: r, clock, every: typeof clock.v.every === "number" ? clock.v.every : 0 };
  }
}
/** It plays by itself so often. With 0 it waits for others to play. */
export function beat(m: Machine, id: string, to: string, every: number): Machine {
  const old = beatOf(m, id, to);
  if (old) {
    const rest = { ...m, rules: m.rules.filter((r) => r !== old.rule) }, own = !JSON.stringify([rest.rules, rest.outs, rest.parts.filter((k) => k !== old.clock)]).includes(`"${old.clock.id}"`);
    // A clock that others go by is left as it is.
    if (every && own) return { ...m, parts: m.parts.map((k) => (k === old.clock ? { ...k, v: { ...k.v, every } } : k)) };
    m = own ? { ...rest, parts: rest.parts.filter((k) => k !== old.clock), groups: m.groups.map((g) => ({ ...g, parts: g.parts.filter((k) => k !== old.clock.id), rules: g.rules.filter((k) => k !== old.rule.id) })) } : rest;
  }
  if (!every) return m;
  const clock = part("clock", { every });
  return { ...m, parts: [...m.parts, clock], rules: [...m.rules, rule({ on: "tick", of: clock.id }, [play(to, { each: id, long: +(every * 0.9).toFixed(4) })])] };
}
/** The first tap: its height is the note. On an output of its own if somebody else has the first one, and by itself if nothing plays there yet. */
export function takeNote(m: Machine, id: string, add: (m: Machine) => { machine: Machine; id: string }): Machine {
  let to = m.outs.find((o) => o.kind === "notes" && !holder(o, id))?.id;
  if (!to) { const a = add(m); ((m = a.machine), (to = a.id)); }
  const plays = m.rules.some((r) => !r.off && r.do.some((a) => a.do === "play" && a.to === to));
  m = steer(m, id, to, "y", "step");
  return plays ? m : beat(m, id, to, 0.125);
}
/** A dot to play with at once. */
export function theremin(m: Machine, add: (m: Machine) => { machine: Machine; id: string }): { machine: Machine; id: string } {
  const dot: Part = { ...part("body", { speed: 0, size: 0.24 }, { still: "yes" }), id: uid() }, next = takeNote({ ...m, parts: [...m.parts, dot] }, dot.id, add), o = steers(next, dot.id)[0].out;
  return { machine: steer(next, dot.id, o.id, "x", "force"), id: dot.id };
}
