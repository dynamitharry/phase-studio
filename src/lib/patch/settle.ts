// A piece of a patch on its way out of it, and on its way in again. What it was
// connected to is said before it is taken, and what it will be connected to is said
// before it is there. Plain functions, nothing here is drawn or kept.
import { MIXER, accepts, box, clone, connected, copy, find, inputs, kindOf, pictured, size, starting, title, uid, type Cable, type Node, type Patch, gives } from "./graph";
import { moduleOf, type Kind } from "./modules";
import type { Block, Socket } from "../stock/kinds";
import { portName, wordOf } from "./wiring";

const upstream = (p: Patch, id: string) => {
  const seen = new Set([id]);
  for (const k of seen) for (const c of p.cables) if (c.to === k) seen.add(c.from);
  return [...seen];
};
/** A cable from the outside into what was chosen. */
export type Feed = { cable: Cable; from: string; into: string; label: string; kind: Kind; /** Something else is fed by it as well, so a copy of it is a copy. */ shared: string[]; /** All that has to come along with it. */ needs: string[] };
export type Taken = { nodes: Node[]; inner: number; feeds: Feed[]; /** Where it leads now. That does not come along. */ leads: string[] };
/** What is chosen, and how it hangs together with the rest. */
export function looked(p: Patch, ids: string[]): Taken {
  const own = ids.filter((id) => id !== MIXER && find(p, id)),
    has = (id: string) => own.includes(id);
  return {
    nodes: own.map((id) => find(p, id)!),
    inner: p.cables.filter((c) => has(c.from) && has(c.to)).length,
    feeds: p.cables.filter((c) => !has(c.from) && has(c.to)).map((c) => {
      const from = find(p, c.from)!,
        to = find(p, c.to)!,
        kind = gives(p, c);
      return { cable: c, from: title(from), into: `${portName(to, c.port)} of ${title(to)}`, label: `${title(from)} into ${title(to)}`.slice(0, 40), kind: (c.rows ? "rhythm" : kind === "any" ? "notes" : kind) as Kind, shared: [...new Set(p.cables.filter((o) => o.from === c.from && !has(o.to)).map((o) => title(find(p, o.to)!)))], needs: upstream(p, c.from).filter((id) => !has(id)) };
    }),
    leads: [...new Set(p.cables.filter((c) => has(c.from) && !has(c.to)).map((c) => title(find(p, c.to)!)))],
  };
}
/** The block itself. A source comes along, or its place is kept open under a name. */
export function packedUp(p: Patch, ids: string[], along: (f: Feed) => boolean, called: (f: Feed) => string = (f) => f.label): Omit<Block, "name"> {
  const { feeds } = looked(p, ids),
    all = new Set(ids.filter((id) => id !== MIXER));
  for (const f of feeds) if (along(f)) for (const id of f.needs) all.add(id);
  const has = (id: string) => all.has(id),
    opens = feeds.filter((f) => !has(f.cable.from)).map((f): Socket => ({ node: f.cable.to, port: f.cable.port, label: called(f).trim().slice(0, 40) || f.label, kind: f.kind })),
    groups = (p.groups ?? []).filter((g) => g.members.every(has)),
    areas = (p.areas ?? []).filter((a) => a.members.every(has));
  return copy({
    nodes: p.nodes.filter((n) => has(n.id)),
    cables: p.cables.filter((c) => has(c.from) && has(c.to)),
    ...(groups.length ? { groups } : {}),
    ...(areas.length ? { areas } : {}),
    ...(opens.length ? { opens: opens.filter((o, i) => moduleOf(find(p, o.node)!).inputs.find((k) => k.port === o.port)?.many || opens.findIndex((k) => k.node === o.node && k.port === o.port) === i) } : {}),
  });
}
/** The sockets that wait for something. The ones that were given a name, or else the first of each beginning. */
export function opensOf(b: Omit<Block, "name">): Socket[] {
  if (b.opens?.length) return b.opens;
  return b.nodes.flatMap((n) => {
    const i = moduleOf(n).inputs.find((i) => i.port === "in");
    if (!i || moduleOf(n).group === "Rhythm" || b.cables.some((c) => c.to === n.id && ["in", "rhythm"].includes(c.port))) return [];
    return [{ node: n.id, port: "in", label: `${wordOf(i.kinds[0])[0].toUpperCase()}${wordOf(i.kinds[0]).slice(1)} into ${title(n)}`, kind: i.kinds[0] }];
  });
}
/** An effect set between a module and everything it goes to. Undefined where it cannot stand there. */
export function through(p: Patch, b: Omit<Block, "name">, after: string): Laid | undefined {
  const into = opensOf(b).findIndex((o) => o.kind === "sound"),
    out = p.cables.filter((c) => c.from === after && accepts(find(p, c.to)!, c.port).includes("sound"));
  if (into < 0 || !out.length || !b.nodes.every((n) => moduleOf(n).group === "Effects") || kindOf(p, after) !== "sound") return;
  const from = find(p, after)!,
    set = laid({ ...p, cables: p.cables.filter((c) => !out.includes(c)) }, b, { x: from.x + 40, y: from.y + 220 }, { [into]: after }),
    last = set.ids.find((id) => !b.cables.some((c) => set.ids[b.nodes.findIndex((n) => n.id === c.from)] === id))!;
  // It went into the mixer by itself. It goes where the module went instead.
  const next = { ...set.patch, cables: [...set.patch.cables.filter((c) => !(c.from === last && c.to === MIXER)), ...out.map((c) => ({ ...c, from: last }))] };
  return { ...set, patch: next, says: [`${title(from)} goes through it.`] };
}
/** Notes that wait for an instrument get a plain one, so that they can be heard. */
export function voiced(set: Laid): Laid {
  let next = set.patch;
  const more: string[] = [];
  for (const id of set.ids) {
    if (next.cables.some((c) => c.from === id) || !["notes", "rhythm"].includes(kindOf(next, id))) continue;
    const s: Node = { id: uid(), type: "synth", x: 0, y: 0, values: { ...starting("synth"), level: 0.5 } };
    next = connected({ ...next, nodes: [...next.nodes, s] }, { from: id, to: s.id, port: "in" }) ?? next;
    next = connected(next, { from: s.id, to: MIXER, port: "in" }) ?? next;
    more.push(s.id);
  }
  return { ...set, patch: next, ids: [...set.ids, ...more] };
}
export type Laid = { patch: Patch; ids: string[]; /** What it was connected to, in words. */ says: string[]; opens: (Socket & { /** The one in the patch now. */ to: string; choices: { id: string; name: string }[] })[] };
/** Set it down. Sound goes to the mixer, a picture only where none is, and what is taken already is left alone. */
export function laid(p: Patch, b: Omit<Block, "name">, at?: { x: number; y: number }, wires: Record<number, string> = {}): Laid {
  const b0 = box(b.nodes.map((n) => ({ x: n.x, y: n.y, ...size(p, n) }))),
    spot = at ?? { x: b0.x, y: b0.y },
    made = clone(b.nodes, b.cables, Math.round((spot.x - b0.x) / 8) * 8, Math.round((spot.y - b0.y) / 8) * 8, b.groups ?? [], b.areas ?? []),
    ids = made.nodes.map((n) => n.id),
    now = (id: string) => ids[b.nodes.findIndex((n) => n.id === id)],
    says: string[] = [];
  let next: Patch = { ...p, nodes: [...p.nodes, ...made.nodes], cables: [...p.cables, ...made.cables], ...(made.groups.length ? { groups: [...(p.groups ?? []), ...made.groups] } : {}), ...(made.areas.length ? { areas: [...(p.areas ?? []), ...made.areas] } : {}) };
  const opens = opensOf(b).flatMap((o, i) => {
    const to = now(o.node),
      n = to && find(next, to);
    if (!n) return [];
    const choices = p.nodes.filter((s) => s.id !== MIXER && s.type !== "screen" && accepts(n, o.port).includes(kindOf(p, s.id) as Kind) && !!connected(next, { from: s.id, to, port: o.port })).map((s) => ({ id: s.id, name: title(s) }));
    if (wires[i] && choices.some((c) => c.id === wires[i])) {
      next = connected(next, { from: wires[i], to, port: o.port }) ?? next;
      says.push(`${title(find(p, wires[i])!)} goes into ${portName(n, o.port)} of ${title(n)}.`);
    }
    return [{ ...o, to, choices }];
  });
  for (const id of ids) {
    if (next.cables.some((c) => c.from === id)) continue;
    const out = kindOf(next, id),
      name = title(find(next, id)!),
      screen = pictured(next);
    if (out === "sound") (next = connected(next, { from: id, to: MIXER, port: "in" }) ?? next), says.push(`${name} goes into the mixer, on a channel of its own.`);
    else if (out === "image" && !screen) {
      const s: Node = { id: uid(), type: "screen", x: made.nodes[0].x + 420, y: made.nodes[0].y, values: starting("screen") };
      next = connected({ ...next, nodes: [...next.nodes, s] }, { from: id, to: s.id, port: "image" }) ?? next;
      says.push(`${name} becomes the picture.`);
    } else if (out === "image" && !inputs(next, screen!.id, "image").length) (next = connected(next, { from: id, to: screen!.id, port: "image" }) ?? next), says.push(`${name} becomes the picture.`);
    else if (out === "image") says.push(`${title(find(next, inputs(next, screen!.id, "image")[0].from)!)} is the picture already, so ${name} waits beside it. Patch it into Picture to see it.`);
    else if (out === "notes" || out === "rhythm") says.push(`${name} waits. Patch it into an instrument to hear it.`);
    else if (out === "mod") says.push(`${name} waits. Patch it into any value to move it.`);
  }
  return { patch: next, ids, says, opens };
}
