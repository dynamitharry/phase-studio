// What the controls on a case are connected to: everything there is to connect,
// what somebody means when they search, what is in the way, and what has been lost.
import { dest, placeOf, reached, type Dest } from "../panel/panel";
import { asked, meets, wordsFor } from "../panel/words";
import { find, inputs, same, title, type Group, type Patch } from "../patch/graph";
import { moduleOf } from "../patch/modules";
import { MOST_PARTS, part, typeOf, type Case, type Part } from "./case";
import { placedIn } from "./arrange";
import { rowOf } from "./lanes";
import { dialAt, dialsIn, players, says, turnedTo, valueOf, type Dial } from "./portable";
import { portName, portsOf } from "./ports";
import { layers, type Stop } from "./signal";

export const MOST_DESTS = 12;
/** Parts that a hand turns or presses to move a value. */
export const turns = (k: Part) => ["knob", "fader", "switch"].includes(k.type) || (k.type === "button" && !k.act);
export const nameOf = (k: Part) => k.label || typeOf(k.type).title;

// --- the other end --------------------------------------------------------------------
export type Goal = { to: string; dial: Dial; name: string; of: string; node: string; /** What moves it already, inside or outside the case. */ moved?: string; words: string };
/** Every value in the case, module by module in the order the sound goes. */
export function goalsOf(p: Patch, g: Group): Goal[] {
  const order = layers(p, g).map((k) => k.id),
    all = dialsIn(p, g);
  return order.flatMap((id) => all.filter((d) => d.node === id)).map((d) => {
    const c = inputs(p, d.node, d.key)[0],
      name = d.param.full ?? d.label;
    return { to: `node/${d.node}/${d.key}`, dial: d, name, of: title(d.n), node: d.node, words: [name, d.label, title(d.n), moduleOf(d.n).title, wordsFor(d.n, d.key)].join(" "), ...(c && !c.how && !c.off ? { moved: title(find(p, c.from)!) } : {}) };
  });
}
/** What was meant. Those whose own name begins like that come first. */
export function sought(list: Goal[], text: string): Goal[] {
  const w = asked(text),
    hit = list.filter((t) => meets(w, t.words)),
    near = (t: Goal) => (w.length && t.words.toLowerCase().split(/\s+/).some((k) => k.startsWith(w[0])) ? 0 : 1);
  return hit.map((t, i) => ({ t, i })).sort((a, b) => near(a.t) - near(b.t) || a.i - b.i).map((k) => k.t);
}
/** Modules outside the case that have what somebody is looking for. */
export const missed = (p: Patch, near: Stop[], text: string): Stop[] => {
  const w = asked(text);
  return near.filter((s) => {
    const n = find(p, s.id);
    return n && (!w.length || meets(w, [title(n), moduleOf(n).title].join(" ")) || moduleOf(n).params.some((a) => meets(w, [a.full, a.label, title(n), wordsFor(n, a.key)].join(" "))));
  });
};

// --- connecting ------------------------------------------------------------------------
export const wired = (d: Dial) => dest(`node/${d.node}/${d.key}`, "y", { smooth: 0 });
/** The control that suits a value: a switch for a few choices, a fader for how loud, a knob for the rest. */
export function controlFor(d: Dial, page = ""): Part {
  const o = d.param.options?.length ?? 0,
    label = friendly(d);
  if (o >= 2 && o <= 5) return part("switch", { label, stops: o, page, dests: [wired(d)] });
  if (d.key === "level") return part("fader", { label, page, dests: [wired(d)] });
  return part("knob", { label, page, dests: [wired(d)] });
}
/** What to print beside it. An amount is called what there is an amount of. */
export const friendly = (d: Dial) => (d.key === "amount" && d.label === "amount" ? title(d.n) : d.n.type === "macro" ? title(d.n) : d.label).slice(0, 60);
/** A new control for this value, where it was let go or where there is room. */
export function withControl(c: Case, d: Dial, page: string, at?: { x: number; y: number }): { look: Case; id: string } | undefined {
  if (c.parts.length >= MOST_PARTS) return;
  const k = controlFor(d, c.pages.length > 1 ? page : "");
  return { look: placedIn(c, page, k, at), id: k.id };
}
const mended = (c: Case, id: string, how: (k: Part) => Part): Case => ({ ...c, parts: c.parts.map((k) => (k.id === id ? how(k) : k)) });
/** One more thing for this control to move, or another one in the place of number `i`. */
export function assigned(c: Case, id: string, d: Dial, i?: number): Case {
  const to = wired(d);
  return mended(c, id, (k) => ({
    ...k,
    dests: i === undefined ? (k.dests.some((q) => q.to === to.to) || k.dests.length >= MOST_DESTS ? k.dests : [...k.dests, to]) : k.dests.map((q, j) => (j === i ? { ...q, to: to.to } : q)),
    ...(!k.label && !k.dests.length && k.at !== "none" ? { label: friendly(d) } : {}),
  }));
}
export const loosened = (c: Case, id: string, i: number): Case => mended(c, id, (k) => ({ ...k, dests: k.dests.filter((_, j) => j !== i) }));
export const retuned = (c: Case, id: string, i: number, more: Partial<Dest>): Case => mended(c, id, (k) => ({ ...k, dests: k.dests.map((d, j) => (j === i ? { ...d, ...more } : d)) }));
/** Nothing else on the case moves this any more. */
export const freed = (c: Case, to: string, but: string): Case => ({ ...c, parts: c.parts.map((k) => (k.id === but ? k : { ...k, dests: k.dests.filter((d) => d.to !== to) })) });

export type Clash = { kind: "control" | "moved"; text: string };
/** What is in the way, told before anything is done about it. */
export function clashes(p: Patch, c: Case, id: string, d: Dial): Clash[] {
  const to = `node/${d.node}/${d.key}`,
    others = c.parts.filter((k) => k.id !== id && k.dests.some((q) => q.to === to)),
    cable = inputs(p, d.node, d.key)[0],
    what = `${d.param.full ?? d.label} on ${title(d.n)}`;
  return [
    ...(others.length ? [{ kind: "control" as const, text: `${others.map(nameOf).join(" and ")} ${others.length > 1 ? "turn" : "turns"} ${what} already. With both, whichever is turned last decides.` }] : []),
    ...(cable && !cable.how && !cable.off ? [{ kind: "moved" as const, text: `${title(find(p, cable.from)!)} moves ${what} through a cable, and a cable wins over a hand. The control does nothing while it is there.` }] : []),
  ];
}
/** Take the cables away that move this value. */
export const uncabled = (p: Patch, d: Dial): Patch => ({ ...p, cables: p.cables.filter((c) => !inputs(p, d.node, d.key).some((k) => same(k, c))) });
/** What every connection does when the control stands here. */
export const readings = (p: Patch, g: Group, k: Part, u: number) =>
  k.dests.flatMap((d, i) => {
    const dial = dialAt(p, g, d.to);
    return dial ? [{ i, dial, d, value: valueOf(dial, reached(d, u)), text: says(dial, valueOf(dial, reached(d, u))) }] : [];
  });
/** Where the control stands now, seen from the first thing it moves. */
export function standing(p: Patch, g: Group, k: Part, at: (d: Dial) => number = (d) => turnedTo(d)): number {
  for (const d of k.dests) {
    const dial = dialAt(p, g, d.to);
    if (dial) return placeOf(d, at(dial));
  }
  return 0;
}

// --- what has been lost ------------------------------------------------------------------
export type Lost = { part: string; name: string; page: string; /** Number of the connection, for a control. */ i?: number; what: "moves" | "plays" | "steps" | "shows" | "socket"; text: string };
/** Everything on the case that leads to something which is gone. */
export function lost(p: Patch, g: Group, c: Case): Lost[] {
  const ports = c.parts.some((k) => k.port) ? portsOf(p, g) : [],
    voices = players(p, g);
  return c.parts.flatMap((k): Lost[] => {
    const say = (what: Lost["what"], text: string, i?: number): Lost => ({ part: k.id, name: nameOf(k), page: k.page, what, text, ...(i === undefined ? {} : { i }) });
    return [
      ...k.dests.flatMap((d, i) => (dialAt(p, g, d.to) ? [] : [say("moves", `${nameOf(k)} has lost ${d.to.split("/")[2] ?? "what it moved"}`, i)])),
      ...(k.play?.node && !voices.some((n) => n.id === k.play!.node) ? [say("plays", `${nameOf(k)} has lost what it played`)] : []),
      ...(k.lanes ?? []).flatMap((l, i) => (rowOf(p, l) && g.members.includes(l.node) ? [] : [say("steps", `${nameOf(k)} has lost row ${i + 1}`, i)])),
      ...(k.screen?.shows === "shader" && k.screen.of && !g.members.includes(k.screen.of) ? [say("shows", `${nameOf(k)} has lost its animation`)] : []),
      ...(k.port && !ports.some((q) => portName(q) === portName(k.port!)) ? [say("socket", `${nameOf(k)} leads nowhere`)] : []),
    ];
  });
}
/** A value of the same kind that is still there, for a control that has lost its own. */
export const standIn = (p: Patch, g: Group, was: Dest, before?: Patch): Dial | undefined => {
  const [, node, key] = was.to.split("/"),
    old = before && find(before, node),
    all = dialsIn(p, g).filter((d) => d.key === key);
  const kin = old && all.find((d) => d.n.type === old.type);
  if (kin || all.length < 2) return kin ?? all[0];
  // Several have a value like it. The right one has everything else the lost one had,
  // and is most likely the one that nothing on the panel turns yet.
  const dests = g.look?.case?.parts.flatMap((k) => k.dests.map((d) => d.to.split("/"))) ?? [],
    keys = dests.filter((d) => d[1] === node).map((d) => d[2]),
    dials = dialsIn(p, g),
    like = all.filter((d) => keys.every((k) => dials.some((q) => q.node === d.node && q.key === k))),
    free = like.filter((d) => !dests.some((q) => q[1] === d.node));
  return like.length === 1 ? like[0] : free.length === 1 ? free[0] : undefined;
};
/** Take away every connection that leads nowhere. The parts stay where they are. */
export function cleared(p: Patch, g: Group, c: Case): Case {
  const gone = lost(p, g, c);
  return { ...c, parts: c.parts.map((k) => {
    const mine = gone.filter((q) => q.part === k.id);
    if (!mine.length) return k;
    const at = (what: Lost["what"]) => mine.filter((q) => q.what === what).map((q) => q.i);
    return {
      ...k,
      dests: k.dests.filter((_, i) => !at("moves").includes(i)),
      ...(k.lanes ? { lanes: k.lanes.filter((_, i) => !at("steps").includes(i)) } : {}),
      ...(at("plays").length ? { play: { ...k.play!, node: "" } } : {}),
      ...(at("shows").length ? { screen: { ...k.screen!, of: undefined } } : {}),
      ...(at("socket").length ? { port: undefined } : {}),
    };
  }) };
}
/** The controls that would lose something if this module went away. */
export const leaning = (p: Patch, g: Group, node: string): string[] => {
  const c = g.look?.case;
  if (!c) return g.knobs.filter((k) => k.node === node).flatMap((k) => dialAt(p, g, `node/${k.node}/${k.key}`)?.label ?? []);
  return c.parts.filter((k) => k.dests.some((d) => d.to.startsWith(`node/${node}/`)) || k.play?.node === node || k.lanes?.some((l) => l.node === node) || k.screen?.of === node || k.port?.node === node).map(nameOf);
};
/** Controls that are there and do nothing. */
export const idle = (c: Case): Part[] => c.parts.filter((k) => (turns(k) && !k.dests.length) || (k.type === "socket" && !k.port) || (k.type === "sequencer" && !k.lanes?.length));
/** A way in from outside that can be seen on the case: a socket, or a knob on the ready-made one. */
export function exposed(p: Patch, gid: string, node: string, key: string): Patch {
  const g = p.groups!.find((k) => k.id === gid)!,
    c = g.look?.case,
    n = find(p, node)!,
    a = moduleOf(n).params.find((k) => k.key === key),
    put = (more: Partial<Group>): Patch => ({ ...p, groups: p.groups!.map((k) => (k.id === gid ? { ...k, ...more } : k)) });
  if (c) return c.parts.some((k) => k.port?.io === "in" && k.port.node === node && k.port.key === key) ? p : put({ look: { ...g.look!, case: placedIn(c, c.pages[0].id, part("socket", { label: (a ? a.label : title(n) + " in").slice(0, 60), page: c.pages.length > 1 ? c.pages[0].id : "", port: { io: "in", node, key } })) } });
  return !a || g.knobs.some((k) => k.node === node && k.key === key) ? p : put({ knobs: [...g.knobs.slice(0, 5), { node, key }] });
}
