// What the stage looks like, for a wall, for a small map in somebody's hand, and for whoever plays
// without looking up. And what the song answers them.
import { Eye, type Sight } from "../motionlab/eye";
import { WAVE } from "../motionlab/engine";
import { current, layerOf, sounds, withLayer } from "../motionlab/runtime";
import { resting } from "../motionlab/face";
import type { Machine, Part } from "../motionlab/machine";
import { people } from "./crowd";
import { hues, type Card, type Scene, type Sky } from "./card";
import { lookOf, type Role } from "./role";

const eyes = new Map<string, Eye>(), whole = new WeakMap<Part[], { m: Machine; all: Machine }>();
/** A machine with what lies on it, the same one for as long as both are. */
function wholeOf(id: string, m: Machine): Machine {
  const over = layerOf(id), had = whole.get(over);
  if (!over.length) return m;
  if (had?.m === m) return had.all;
  const all = withLayer(m, over);
  whole.set(over, { m, all });
  return all;
}
/** The machine as it is at this moment, with what people have put there. */
export function sightOf(id: string, t: number, on: boolean): { m: Machine; sight?: Sight } | undefined {
  const m = people.machines.get(id);
  if (!m) return;
  const p = on ? (sounds(id) ?? current(id)) : undefined, all = p?.m ?? wholeOf(id, m);
  let eye = eyes.get(id);
  if (!eye) eyes.set(id, (eye = new Eye()));
  const at = p ?? resting(all);
  return { m: all, sight: eye.look(at, on ? t : 0) };
}
const thousand = (id: string) => { const [a, b, c, d] = people.room(id)!; return (x: number, y: number): [number, number] => [Math.round(((x - a) / (c - a)) * 1000), Math.round(((y - b) / (d - b)) * 1000)]; };
const num = (k: Part, key: string) => { const v = k.v[key]; return typeof v === "number" ? v : 0; };
/** What stands still: lines, rings, places and what pulls. */
export function sceneOf(id: string, colour: (piece: string) => string | undefined = () => undefined): Scene | undefined {
  const m = people.machines.get(id);
  if (!m || !people.room(id)) return;
  const at = thousand(id), parts: Scene["parts"] = [];
  for (const k of [...m.parts, ...layerOf(id)]) {
    if (k.off || parts.length > 90) continue;
    const c = colour(k.id) ?? (k.kind === "path" ? (k.o.wall === "yes" ? "#8b90a8" : "#c9ccdf") : k.kind === "zone" ? "#c79bff" : "#6fb7ff"), by = colour(k.id) ? { by: 1 as const } : {};
    if (k.kind === "path") { const step = Math.max(1, Math.ceil(k.points!.length / 2 / 48)), p: number[] = []; for (let i = 0; i < k.points!.length; i += 2 * step) p.push(...at(k.points![i] + num(k, "x"), k.points![i + 1] + num(k, "y"))); p.push(...at(k.points!.at(-2)! + num(k, "x"), k.points!.at(-1)! + num(k, "y"))); parts.push({ k: k.o.wall === "yes" ? "wall" : "line", c, p, ...by }); }
    else if (k.kind === "zone" || (k.kind === "field" && k.o.form !== "flow" && k.o.form !== "drag" && num(k, "reach"))) { const w = k.kind === "zone" ? num(k, "w") / 2 : num(k, "reach"), h = k.kind === "zone" ? num(k, "h") / 2 : w; parts.push({ k: k.kind as "zone", c, p: Array.from({ length: 25 }, (_, i) => at(num(k, "x") + w * Math.cos((i / 24) * 6.2832), num(k, "y") + h * Math.sin((i / 24) * 6.2832))).flat() }); }
    else if (k.kind === "plant") { const [x, y] = at(num(k, "x"), num(k, "y")); parts.push({ k: "plant", c, p: [x - 8, y, x + 8, y], ...by }); }
  }
  return { world: id, parts };
}
const tags = new Map<string, number>();
/** The same colour for everything of a kind. */
export const hueOf = (tag: string) => { if (!tags.has(tag)) tags.set(tag, tags.size % (hues.length - 1)); return tags.get(tag)!; };
export function skyOf(id: string, t: number, on: boolean): Sky | undefined {
  const it = sightOf(id, t, on);
  if (!it?.sight || !people.room(id)) return;
  const at = thousand(id), [a, , c] = people.room(id)!, s = it.sight.run.s, b: number[] = [], g: number[] = [], w: number[] = [];
  for (const k of s.bodies.slice(0, 60)) { const [x, y] = it.sight.at(k.u) ?? [k.x, k.y]; b.push(...at(x, y), Math.max(6, Math.round((k.r / (c - a)) * 1000)), hueOf(k.tag || k.p)); }
  for (const p of Object.values(s.plants)) for (const k of p) { if (g.length > 480) break; const from = p.find((q) => q.i === k.from); if (from) g.push(...at(from.x, from.y), ...at(k.x, k.y)); }
  for (const k of s.waves) w.push(...at(k.x, k.y), Math.round((Math.max(0, t - k.t) * WAVE / (c - a)) * 1000));
  return { b, ...(g.length ? { g } : {}), ...(w.length ? { w } : {}) };
}

/** A role as a telephone is told of it: looks and limits, and nothing of the patch. */
export function cardOf(id: string, r: Role, machines: string[], taken: number, paused: boolean): Card {
  const world = machines[0], m = world ? people.machines.get(world) : undefined;
  return {
    id, name: r.name, says: r.says, colour: r.colour, mark: r.mark, seats: r.seats, taken, paused, look: lookOf(r), ...(world ? { world } : {}),
    controls: r.senses.map((s) => ({
      id: s.id, kind: s.kind, name: s.name, says: s.says, home: s.home, mid: s.mid, does: s.does, plane: s.plane, force: s.force, rest: s.rest, steps: Math.abs(s.steps[1] - s.steps[0]) + 1,
      ...(s.kind === "map" ? { picks: (s.into ?? []).flatMap((k) => { const p = m?.parts.find((q) => q.id === k); return p ? [{ id: p.id, name: (p.name ?? p.kind).slice(0, 16), ...(typeof p.v.mass === "number" ? { weight: p.v.mass } : {}) }] : []; }) } : {}),
    })),
  };
}
export const cards = (): Card[] => [...people.roles.values()].map((r) => cardOf(r.id, r.role, r.machines, people.inRole(r.id).length, r.paused));

const letters = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** What in the song answers a role. Somebody asks a few times in every beat. */
export function answering(events: (node: string, row: string | undefined, now: number) => { s: number; v: any }[]) {
  let then = 0;
  const note = (v: any) => { const n = typeof v?.note === "number" ? v.note : undefined; return n === undefined ? "It rang" : `${letters[((Math.round(n) % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`; };
  return (now: number) => {
    if (now < then || now - then > 1) return void (then = now);
    for (const r of people.roles.values()) {
      const here = people.inRole(r.id);
      if (!here.length) continue;
      let best: { force: number; says: string } | undefined;
      for (const a of r.role.light ?? []) for (const e of events(a.node, a.row, now)) if (e.s > then && e.s <= now) { const force = Math.min(1, +(e.v?.velocity ?? 0.8)); if (!best || force > best.force) best = { force, says: note(e.v) }; }
      const own = new Map<string, { force: number; says: string }>();
      if (r.role.own) for (const id of r.machines) { const p = sounds(id); if (p) for (const o of p.m.outs) if (o.kind !== "level") for (const n of p.notes(o.id, Math.max(0, then), now)) if (n.q > then && n.it?.by) own.set(n.it.by, { force: n.force, says: `Yours played ${note({ note: n.pitch })}` }); }
      for (const p of here) { const k = own.get(p.id) ?? best; if (k) people.light(p.id, k); }
    }
    then = now;
  };
}
