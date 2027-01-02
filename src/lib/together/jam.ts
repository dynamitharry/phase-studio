// What guests have changed in a song and nobody has accepted yet. The patch that plays has all
// of it, so it is heard and seen. Beside it stands what was there before, one value at a time:
// from that the song can always be told without the guests, whatever else its owner has done.
// A value that the owner has changed since belongs to the owner.
import { MIXER, type Cable, type Node, type Patch } from "../patch/graph";
import { readIn, sameAt, writeIn } from "../patch/phrases";
import { sameCurve, type Curve } from "../curves";
import type { Change, Value } from "./score";

/** One value. `near` is for a knob, which comes back from the code a little rounded. */
export type Mark = { by: string; key: string; at: number | string; base: Value; now: Value; near?: number };
/** A module that a guest needed, and the cables that gave way to it. */
export type Extra = { by: string; node: Node; cables: Cable[]; cut: Cable[] };
/** A knob outside the patch: a fader, or an effect of the mixer. */
export type Turned = { by: string; to: string; base: number | undefined; now: number };
/** A movement of a fader or of an effect in the mixer. */
export type Drawn = { by: string; to: string; base?: Curve; now?: Curve };
export type Jam = { marks: Record<string, Mark[]>; extra: Extra[]; turned: Turned[]; drawn?: Drawn[] };
export const nothing = (): Jam => ({ marks: {}, extra: [], turned: [] });
export const isEmpty = (j: Jam) => !j.extra.length && !j.turned.length && !j.drawn?.length && !Object.values(j.marks).some((l) => l.length);
/** Who has something here: the parts, each once. */
export const partsIn = (j: Jam) => [...new Set([...Object.values(j.marks).flat(), ...j.extra, ...j.turned, ...(j.drawn ?? [])].map((m) => m.by))];

const stands = (n: Node, m: Mark) => {
  const v = readIn(n, m.key, m.at);
  return m.near && typeof v === "number" && typeof m.now === "number" ? Math.abs(v - m.now) <= m.near : sameAt(m.key, v, m.now);
};
const samePlug = (a: Cable, b: Cable) => a.from === b.from && a.to === b.to && a.port === b.port;

/** These values in a module of a patch. Everything else is the same as it was. */
export const wrote = (p: Patch, id: string, changes: Change[]): Patch =>
  changes.length && p.nodes.some((n) => n.id === id) ? { ...p, nodes: p.nodes.map((n) => (n.id === id ? writeIn(n, changes) : n)) } : p;
/** Remember what was there, before it is written over. */
export function marked(j: Jam, n: Node, by: string, changes: Change[], near?: number, sure = false): Jam {
  if (j.extra.some((e) => e.node.id === n.id)) return j;
  const list = [...(j.marks[n.id] ?? [])];
  // The same place twice in one go is one change, and the last of them is what it was.
  const once = new Map(changes.map((c) => [c[0] + "@" + c[1], c]));
  for (const [key, at, to] of once.values()) {
    const i = list.findIndex((m) => m.key === key && m.at === at),
      old = list[i],
      // A knob on its way somewhere stands nowhere yet.
      base = old && (sure || stands(n, old)) ? old.base : readIn(n, key, at),
      next: Mark = { by, key, at, base, now: to, ...(near ? { near } : {}) };
    if (i >= 0) list.splice(i, 1);
    if (!sameAt(key, base, to)) list.push(next);
  }
  const marks = { ...j.marks, [n.id]: list };
  if (!list.length) delete marks[n.id];
  return { ...j, marks };
}
/** One module more, in between or beside. */
export const plugged = (p: Patch, e: Extra): Patch => {
  if (p.nodes.some((n) => n.id === e.node.id) || ![...e.cables].every((c) => [c.from, c.to].every((id) => id === e.node.id || id === MIXER || p.nodes.some((n) => n.id === id)))) return p;
  return { ...p, nodes: [...p.nodes, e.node], cables: [...p.cables.filter((c) => !e.cut.some((k) => samePlug(k, c))), ...e.cables] };
};
export const unplugged = (p: Patch, e: Extra): Patch => {
  if (!p.nodes.some((n) => n.id === e.node.id)) return p;
  const channels = { ...p.channels };
  delete channels[e.node.id];
  const cables = p.cables.filter((c) => c.from !== e.node.id && c.to !== e.node.id);
  return { ...p, channels, nodes: p.nodes.filter((n) => n.id !== e.node.id), cables: [...cables, ...e.cut.filter((c) => !cables.some((k) => samePlug(k, c)) && [c.from, c.to].every((id) => id === MIXER || p.nodes.some((n) => n.id === id)))] };
};
/** The patch as it is without them, or without one of them. */
export function clean(p: Patch, j: Jam, by?: string): Patch {
  let next = p;
  for (const [id, list] of Object.entries(j.marks)) {
    const n = p.nodes.find((k) => k.id === id);
    if (n) next = wrote(next, id, list.filter((m) => (by === undefined || m.by === by) && stands(n, m)).map((m): Change => [m.key, m.at, m.base]));
  }
  for (const e of [...j.extra].reverse()) if (by === undefined || e.by === by) next = unplugged(next, e);
  return next;
}
/** It is no longer on trial, either because it was accepted or because it is gone. */
export const without = (j: Jam, by: string): Jam => ({
  marks: Object.fromEntries(Object.entries(j.marks).flatMap(([id, l]) => { const left = l.filter((m) => m.by !== by); return left.length ? [[id, left]] : []; })),
  extra: j.extra.filter((e) => e.by !== by),
  turned: j.turned.filter((t) => t.by !== by),
  ...(j.drawn?.some((t) => t.by !== by) ? { drawn: j.drawn.filter((t) => t.by !== by) } : {}),
});
/** How much of it there is, and how much of that is still heard. A scene that is launched takes the place of all of it. */
export function count(p: Patch | undefined, j: Jam, by: string): { all: number; here: number } {
  let all = 0, here = 0;
  for (const [id, l] of Object.entries(j.marks)) for (const m of l) if (m.by === by) { all++; const n = p?.nodes.find((k) => k.id === id); if (n && stands(n, m)) here++; }
  for (const e of j.extra) if (e.by === by) { all++; if (p?.nodes.some((n) => n.id === e.node.id)) here++; }
  for (const t of [...j.turned, ...(j.drawn ?? [])]) if (t.by === by) all++, here++;
  return { all, here };
}
/** All of it once more, in a patch that does not have it. */
export function again(p: Patch, j: Jam, by?: string): Patch {
  let next = p;
  for (const e of j.extra) if (by === undefined || e.by === by) next = plugged(next, e);
  for (const [id, l] of Object.entries(j.marks)) next = wrote(next, id, l.filter((m) => by === undefined || m.by === by).map((m): Change => [m.key, m.at, m.now]));
  return next;
}
/** Both of them. Where they say something about the same place, the first is right. */
export function joined(j: Jam, old: Jam): Jam {
  const marks = { ...j.marks }, extra = [...j.extra, ...old.extra.filter((e) => !j.extra.some((k) => k.node.id === e.node.id))], turned = [...j.turned, ...old.turned.filter((t) => !j.turned.some((k) => k.to === t.to))], drawn = [...(j.drawn ?? []), ...(old.drawn ?? []).filter((t) => !j.drawn?.some((k) => k.to === t.to))];
  for (const [id, l] of Object.entries(old.marks)) marks[id] = [...(marks[id] ?? []), ...l.filter((m) => !marks[id]?.some((k) => k.key === m.key && k.at === m.at))];
  return { marks, extra, turned, ...(drawn.length ? { drawn } : {}) };
}
/** What was away for a moment comes back, except where somebody has written in the meantime. */
export function resumed(p: Patch, j: Jam): Patch {
  const marks = Object.fromEntries(Object.entries(j.marks).map(([id, l]) => {
    const n = p.nodes.find((k) => k.id === id);
    return [id, n ? l.filter((m) => (m.key[0] === "@" && m.key.length > 3 && !n.phrases?.is[m.key[1] as "A"]) || stands(n, { ...m, now: m.base })) : []];
  }));
  return again(p, { ...j, marks });
}
/** The track and the thing that a place in the mixer is called by. */
export const placeIn = (to: string): [track: string, key: string] => { const cut = to.lastIndexOf("/"); return to.startsWith("fx/") ? [to.slice(3, cut), to.slice(cut + 1)] : [to.slice(4), "Volume"]; };
type Drawing = { curves?: Record<string, Partial<Record<string, Curve>>> };
export const curveIn = (c: Drawing, to: string): Curve | undefined => { const [id, key] = placeIn(to); return c.curves?.[id]?.[key]; };
/** The same controls with another curve there, or with none. */
export function withCurve<T extends Drawing>(c: T, to: string, now?: Curve): T {
  const [id, key] = placeIn(to), { [key]: _, ...rest } = c.curves?.[id] ?? {}, mine = now ? { ...rest, [key]: now } : rest, { [id]: __, ...others } = c.curves ?? {}, all = Object.keys(mine).length ? { ...others, [id]: mine } : others;
  const { curves: ___, ...bare } = c;
  return (Object.keys(all).length ? { ...bare, curves: all } : bare) as T;
}
export function drew(j: Jam, by: string, to: string, was: Curve | undefined, now: Curve | undefined): Jam {
  const old = j.drawn?.find((k) => k.to === to), base = old && sameCurve(old.now, was) ? old.base : was, rest = (j.drawn ?? []).filter((k) => k !== old), all = sameCurve(base, now) ? rest : [...rest, { by, to, ...(base ? { base } : {}), ...(now ? { now } : {}) }], { drawn: _, ...bare } = j;
  return all.length ? { ...bare, drawn: all } : bare;
}
