// What can be cabled to a machine, and what comes out of it. A cable between two
// machines is an ordinary cable between two modules in the patch.
import { MIXER, channel, connected, copy, find, inputs, kindOf, knob, outside, same, title, type Cable, type Group, type Patch, gives } from "../patch/graph";
import { moduleOf } from "../patch/modules";
import { exits, pedal, players, treats } from "./portable";

export type Port = {
  io: "in" | "out";
  kind: "sound" | "notes" | "clock" | "control";
  /** The module it belongs to, and its socket. Every way out is called out. */
  node: string;
  key: string;
  label: string;
  /** Cables to and from the outside, the mixer left out. */
  cables: Cable[];
  /** It goes straight to the mixer, so it is heard although no other machine takes it. */
  mixed?: boolean;
};
export const portName = (q: Pick<Port, "io" | "node" | "key">) => [q.io, q.node, q.key].join("/");
/** Every useful way in and out of a machine. */
export function portsOf(p: Patch, g: Group): Port[] {
  const has = (id: string) => g.members.includes(id),
    out: Port[] = [],
    add = (q: Omit<Port, "cables" | "mixed">) => {
      if (out.some((o) => portName(o) === portName(q))) return;
      out.push({ ...q, cables: p.cables.filter((c) => (q.io === "in" ? c.to === q.node && c.port === q.key && !has(c.from) : c.from === q.node && !has(c.to) && c.to !== MIXER)) , ...(q.io === "out" && p.cables.some((c) => c.from === q.node && c.to === MIXER) ? { mixed: true } : {}) });
    };
  const effects = treats(p, g.members).map((n) => n.id),
    voices = players(p, g);
  const many = (list: { node: string }[], node: string, text: string) => (list.length > 1 ? title(find(p, node)!) + " " + text : text);
  const ins = outside(p, g).ins.filter((i) => effects.includes(i.node) && i.key === "in");
  for (const i of ins) add({ io: "in", kind: "sound", ...i, label: many(ins, i.node, "sound in") });
  const notes = voices.filter((n) => moduleOf(n).inputs.some((i) => i.port === "in" && i.kinds.includes("notes")));
  for (const n of notes) add({ io: "in", kind: "notes", node: n.id, key: "in", label: many(notes.map((k) => ({ node: k.id })), n.id, "notes in") });
  for (const i of outside(p, g).ins) {
    const n = find(p, i.node)!,
      kinds = moduleOf(n).inputs.find((a) => a.port === i.key)?.kinds ?? [];
    if (kinds.includes("rhythm") && !kinds.includes("sound") && moduleOf(n).out !== "image") add({ io: "in", kind: "clock", ...i, label: title(n) + " strikes" });
    else if (kinds.length === 1 && kinds[0] === "notes" && moduleOf(n).out !== "image") add({ io: "in", kind: "notes", ...i, label: title(n) + " notes" });
  }
  // A knob that is on the case can be moved from outside, unless something in the case moves it.
  const knobs = [...g.knobs, ...(g.look?.case?.parts.flatMap((k) => k.dests.map((d) => ({ node: d.to.split("/")[1], key: d.to.split("/")[2] }))) ?? []),
    // One that somebody has put a socket for is a way in, whether a knob turns it or not.
    ...(g.look?.case?.parts.flatMap((k) => (k.port?.io === "in" ? [{ node: k.port.node, key: k.port.key }] : [])) ?? [])];
  for (const k of knobs) if (has(k.node) && find(p, k.node)?.type !== "macro" && knob(p, k)?.mod && !inputs(p, k.node, k.key).some((c) => has(c.from))) add({ io: "in", kind: "control", ...k, label: title(find(p, k.node)!) + " " + knob(p, k)!.label });
  const sounds = exits(p, g).filter((id) => kindOf(p, id) === "sound" || pedal(p, g));
  for (const id of sounds) add({ io: "out", kind: "sound", node: id, key: "out", label: many(sounds.map((node) => ({ node })), id, "sound out") });
  for (const n of p.nodes) {
    if (!has(n.id) || n.off) continue;
    const kind = kindOf(p, n.id);
    if (kind === "notes") add({ io: "out", kind: "notes", node: n.id, key: "out", label: title(n) + " notes" });
    else if (kind === "rhythm") add({ io: "out", kind: "clock", node: n.id, key: "out", label: title(n) + " strikes" });
    else if (kind === "mod" && n.type !== "macro") add({ io: "out", kind: "control", node: n.id, key: "out", label: title(n) });
  }
  return out;
}
export const groupAt = (p: Patch, node: string) => p.groups?.find((g) => g.members.includes(node));
/** Whether these two go together. A way round in a circle never does. */
export const fits = (p: Patch, a: Port, b: Port) => !!plugged(p, a, b);
/** Cable one machine into another. A sound that goes into a pedal is heard through
 *  it, and no longer past it as well. */
export function plugged(p: Patch, a: Port, b: Port): Patch | undefined {
  const [from, to] = a.io === "out" ? [a, b] : [b, a];
  if (from.io !== "out" || to.io !== "in") return;
  let next = connected(p, { from: from.node, to: to.node, port: to.key });
  const g = groupAt(p, to.node);
  if (!next || !g || from.kind !== "sound" || to.kind !== "sound") return next;
  const was = p.cables.some((c) => c.from === from.node && c.to === MIXER),
    ends = exits(next, g);
  for (const id of ends) {
    if (next.cables.some((c) => c.from === id)) continue;
    next = connected(next, { from: id, to: MIXER, port: "in" }) ?? next;
    if (was) next = { ...next, channels: { ...next.channels, [id]: copy(channel(p, from.node)) } };
  }
  return was ? { ...next, cables: next.cables.filter((c) => c.from !== from.node || c.to !== MIXER) } : next;
}
/** Pull a cable out. A sound that then goes nowhere is back in the mixer. */
export function unplugged(p: Patch, cable: Cable): Patch {
  const next = { ...p, cables: p.cables.filter((c) => !same(c, cable)) };
  if (gives(p, cable) !== "sound" || next.cables.some((c) => c.from === cable.from)) return next;
  return connected(next, { from: cable.from, to: MIXER, port: "in" }) ?? next;
}
