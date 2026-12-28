// Whether an instrument stands on its own legs. It is read as whoever gets it would
// read it, from a file and without the patch it was made in.
import { inputs, kindOf, title, find, type Group, type Patch } from "../patch/graph";
import { moduleOf } from "../patch/modules";
import type { View } from "./drafts";
import { exits, fromFile, groupOf, pedal, players, toFile, type Portable } from "./portable";
import { portName, portsOf } from "./ports";
import { idle, lost, nameOf } from "./wires";

export type Finding = {
  /** It will not work, it is good to know, or it is as it should be. */
  level: "wrong" | "know" | "fine";
  text: string;
  /** Where to do something about it. */
  go?: { view: View; label: string; part?: string; node?: string };
  /** A module outside that could be taken in, or be let in through a socket. */
  outside?: { node: string; into: string; port: string };
};
export type Lacking = { missing: string[]; along: string[]; requests: string[]; unsupported: string[] };
/** The way in is on the case, so whoever plays it can see that something belongs there. */
export const declared = (p: Patch, g: Group, node: string, key: string): boolean =>
  !!g.look?.case ? g.look.case.parts.some((k) => k.port?.io === "in" && k.port.node === node && k.port.key === key) : portsOf(p, g).some((q) => portName(q) === portName({ io: "in", node, key }));

export function examined(it: Portable, needs: Lacking, around?: { p: Patch; g: Group }): { found: Finding[]; opened?: Portable } {
  const found: Finding[] = [],
    say = (level: Finding["level"], text: string, more: Partial<Finding> = {}) => found.push({ level, text, ...more }),
    g = groupOf(it.patch),
    build = (node?: string): Finding["go"] => ({ view: "build", label: "Show it in Build", node });
  // --- as somebody else gets it ---
  let opened: Portable | undefined;
  try {
    opened = fromFile(toFile(it));
  } catch {}
  if (!opened) {
    say("wrong", g.members.length ? "Nothing in it makes a sound, or does anything to one." : "There is nothing in it yet.", { go: { view: "build", label: "Add a module" } });
    return { found };
  }
  const p = opened.patch,
    og = groupOf(p);
  if (p.nodes.length !== it.patch.nodes.length || p.cables.length !== it.patch.cables.length) say("wrong", "Something in it did not come through a file. Take away what was added last, and try again.", { go: build() });
  // --- what comes out ---
  const outs = exits(p, og).filter((id) => kindOf(p, id) === "sound" || pedal(p, og)),
    voices = players(p, og);
  if (!outs.length) say("wrong", "No sound comes out of it. The last module has nothing to send.", { go: build() });
  for (const n of p.nodes.filter((n) => og.members.includes(n.id) && n.off && moduleOf(n).group === "Instruments")) say("know", `${title(n)} is turned off, so it is not heard.`, { go: build(n.id) });
  if (it.level === 0) say("wrong", "Its channel in the mixer is all the way down.");
  // --- what it needs ---
  for (const f of needs.missing) say("wrong", `${f} is not in this browser, so what plays it is silent.`, { go: build() });
  for (const f of needs.along) say("know", `It needs ${f}. A package takes it along, a small file does not.`);
  for (const r of needs.requests) say("know", `Its code asks for ${r}`);
  for (const r of needs.unsupported) say("wrong", r);
  // --- the panel ---
  if (g.look?.case) {
    for (const l of lost(it.patch, g, g.look.case)) say("wrong", l.text + ".", { go: { view: "connect", label: "Repair it", part: l.part } });
    for (const k of idle(g.look.case)) say("know", `${nameOf(k)} is not connected to anything.`, { go: { view: "connect", label: "Connect it", part: k.id } });
  }
  // --- what it leans on in the patch ---
  if (around)
    for (const id of around.g.members)
      for (const c of inputs(around.p, id)) {
        if (around.g.members.includes(c.from)) continue;
        const from = title(find(around.p, c.from)!),
          to = find(around.p, id)!,
          a = moduleOf(to).params.find((k) => k.key === c.port),
          what = a ? `${from} moves ${a.full ?? a.label} on ${title(to)}` : `${from} goes into ${title(to)}`;
        if (declared(around.p, around.g, id, c.port)) say("fine", `${what} from outside, through its own socket. That is as it should be.`);
        else say("know", a ? `${what} from outside. Anywhere else it stands still.` : `${what} from outside. Anywhere else nothing comes in there.`, { outside: { node: c.from, into: id, port: c.port }, go: build(id) });
      }
  if (pedal(p, og)) say("fine", "It works on the sound of others. A test sound plays into it here, and is never saved with it.");
  else if (voices.length && !found.some((f) => f.level === "wrong")) say("fine", `It has everything it needs: ${og.members.length} ${og.members.length > 1 ? "modules" : "module"}, and nothing of it is missing.`);
  return { found, opened };
}
