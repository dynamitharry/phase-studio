// What fits where, and what happens when it is connected. Plain functions on the
// patch, so that what is shown before a cable is made is what the cable then does.
import { MIXER, accepts, channel, connected, find, inputs, kindOf, reaches, same, starting, title, uid, type Cable, type Node, type Patch, gives, exitsOf, kindAt, rowNames } from "./graph";
import { drumRows, moduleOf, modules, wanted, wants, type Kind } from "./modules";
import type { Arrange } from "../song/model";

export type More = Partial<Cable>;
/** Each kind has a word and a sign of its own, beside its colour. */
export const kinds: Record<Kind, { word: string; carries: string }> = {
  rhythm: { word: "rhythm", carries: "hits in time, without a pitch" },
  notes: { word: "notes", carries: "notes, for an instrument to play" },
  mod: { word: "movement", carries: "a value that moves, to turn a knob for you" },
  sound: { word: "sound", carries: "what is heard, on its way to the mixer" },
  image: { word: "picture", carries: "a picture, on its way to the screen" },
};
export const wordOf = (k: string) => kinds[k as Kind]?.word ?? "notes, rhythm or sound";
const either = (list: string[]) => list.join(", ").replace(/, ([^,]*)$/, " or $1");
export const drumOf = (port: string): More => (port.startsWith("out.") ? { rows: [port.slice(4)] } : {});
export const ports = (n: Node) => [...moduleOf(n).inputs.map((i) => i.port), ...moduleOf(n).params.filter((a) => a.mod).map((a) => a.key)];
export const isValue = (n: Node, port: string) => !moduleOf(n).inputs.some((i) => i.port === port) && moduleOf(n).params.some((a) => a.key === port);
/** What a way in is called. */
export const portName = (n: Node, port: string) => {
  const m = moduleOf(n),
    a = m.params.find((k) => k.key === port);
  return port.startsWith("out.") ? (exitsOf(n).find((o) => o.id === port.slice(4))?.name ?? port.slice(4)) : port === "out" ? wordOf(m.out) + " out" : (m.inputs.find((i) => i.port === port)?.label ?? a?.full ?? a?.label ?? port);
};
/** The cables that go when this one comes. */
export const replaces = (p: Patch, c: Cable): Cable[] => {
  const next = connected(p, c);
  return next ? p.cables.filter((k) => !same(k, c) && !next.cables.some((o) => same(o, k))) : [];
};

/** Join a new module on to a socket that is there. */
export function joined(p: Patch, n: Node, node: string, port: string, back: boolean, into?: string): Patch | undefined {
  if (back) return connected(p, { from: n.id, to: node, port });
  const only = drumOf(port),
    list = into ? [into] : ports(n);
  // These take one drum out of a kit, and this is the one.
  if (only.rows && find(p, node)?.type === "drums" && (n.type === "trigger" || n.type === "pick")) p = { ...p, nodes: p.nodes.map((k) => (k.id === n.id ? { ...k, values: { ...k.values, row: only.rows![0] } } : k)) };
  else if (only.rows) return list.map((k) => connected(p, { ...only, from: node, to: n.id, port: k })).find(Boolean);
  for (const k of list) {
    const next = connected(p, { from: node, to: n.id, port: k });
    if (next) return next;
  }
}
/** The sockets of a new module that this can go into. */
export function openings(p: Patch, n: Node, node: string, port: string, back: boolean): string[] {
  const g = { ...p, nodes: [...p.nodes, n] };
  return back ? (joined(g, n, node, port, true) ? ["out"] : []) : ports(n).filter((k) => joined(g, n, node, port, false, k));
}

/** Something that is in the patch already and can be the other end. */
export type Way = { c: Cable; id: string; name: string; socket: string; kind: string; instead: string[]; beside: number };
export function ways(p: Patch, node: string, port: string, back: boolean): Way[] {
  const at = find(p, node);
  if (!at) return [];
  const mid = (n: Node) => Math.hypot(n.x - at.x, n.y - at.y),
    moves = back && isValue(at, port),
    all = back ? p.nodes.filter((n) => n.id !== MIXER).flatMap((n): Cable[] => (n.type === "motionlab" ? exitsOf(n).map((o) => ({ from: n.id, to: node, port, rows: [o.id] })) : [{ from: n.id, to: node, port }])) : p.nodes.flatMap((n) => ports(n).map((k): Cable => ({ ...drumOf(port), from: node, to: n.id, port: k })));
  return all
    .filter((c) => connected(p, c))
    .map((c) => {
      const other = find(p, back ? c.from : c.to)!,
        many = moduleOf(find(p, c.to)!).inputs.find((i) => i.port === c.port)?.many;
      return {
        c, id: other.id, name: title(other),
        socket: back ? (other.type === "motionlab" ? rowNames(p, c) : wordOf(gives(p, c)) + " out") : portName(other, c.port),
        kind: gives(p, c), instead: replaces(p, c).map((k) => title(find(p, k.from)!)),
        beside: many ? inputs(p, c.to, c.port).length : 0,
      };
    })
    // What was made to move things comes first for a value.
    .sort((a, b) => a.instead.length - b.instead.length || (moves ? Number(b.kind === "mod") - Number(a.kind === "mod") : 0) || mid(find(p, a.id)!) - mid(find(p, b.id)!));
}

/** What goes between two kinds that do not meet by themselves. */
const between: Partial<Record<string, string>> = {
  "rhythm>sound": "drum", "notes>sound": "synth", "sound>mod": "envelope", "notes>mod": "velocity", "rhythm>mod": "envelope", "sound>rhythm": "trigger", "sound>image": "vShape", "notes>image": "vNotes", "rhythm>image": "vShape", "mod>image": "vShape",
};
/** Why something cannot be the other end, and what to do instead. */
export function whyNot(p: Patch, node: string, port: string, back: boolean, other: Node, into?: string): { why: string; try?: string } | undefined {
  const here = find(p, node);
  if (!here) return;
  const from = back ? other : here,
    to = back ? here : other,
    at = back ? port : into,
    g = find(p, other.id) ? p : { ...p, nodes: [...p.nodes, other] },
    offers = from.type === "motionlab" ? exitsOf(from).map((o) => kindAt(g, from.id, "out." + o.id)) : [],
    kind = !back && port.startsWith("out.") ? kindAt(g, from.id, port) : (offers.find((k) => at && accepts(to, at).includes(k as Kind)) ?? offers[0] ?? kindOf(g, from.id)),
    takes = at ? accepts(to, at) : [...new Set(ports(to).flatMap((k) => accepts(to, k)))],
    out = moduleOf(from).out;
  if (from.id === to.id) return { why: "A cable needs two different modules." };
  if (out === "none" || from.id === MIXER) return { why: `Nothing comes out of ${title(from)}. It is where a chain ends.` };
  if (!takes.length) return { why: `Nothing goes into ${title(to)}. It is where a chain begins.` };
  const only = at && moduleOf(to).inputs.find((i) => i.port === at)?.only;
  if (only && !wanted(only, from.type)) return { why: `${title(to)} wants a ${wants(only)} here, and nothing else.`, try: [only].flat()[0] };
  if (find(p, other.id) && reaches(p, to.id, from.id)) return { why: `${title(to)} already leads to ${title(from)}. This would go round in a circle.` };
  if (from.type === "listen" && to.type !== "screen" && moduleOf(to).out !== "image") return { why: "Listen hears the finished sound, so it can only move pictures. For a value of a sound, use Envelope or Velocity.", try: "envelope" };
  if (kind !== "any" && !takes.includes(kind)) {
    const want = takes[0],
      step = between[kind + ">" + want],
      fits = step && modules[step];
    return {
      why: `${title(from)} gives ${wordOf(kind)}, and ${at ? (isValue(to, at) ? `${portName(to, at)} on ${title(to)}` : `this socket on ${title(to)}`) : title(to)} takes ${either(takes.map(wordOf))}.${kind === "mod" && !takes.includes("mod") ? " Movement goes into a value, along the lower edge of a module." : ""}${fits ? ` Put ${/^[AEIO]/.test(fits.title) ? "an" : "a"} ${fits.title} between them.` : ""}`,
      ...(fits ? { try: step } : {}),
    };
  }
  if (connected(g, { from: from.id, to: to.id, port: at ?? "" })) return;
  if (at && p.cables.some((c) => c.from === from.id && c.to === to.id && c.port === at)) return { why: "They are connected already." };
  return { why: `${title(from)} and ${title(to)} do not fit together here.` };
}

/** A channel has another module at its end now. Its clips and curves go along. */
export function renamed(g: Patch, from: string, to: string): Patch {
  const one = (a: Arrange | undefined): Arrange | undefined => a && { ...a, lanes: a.lanes.map((l) => (l.of === from ? { ...l, of: to } : l)), curves: a.curves.map((c) => (c.to === "level/" + from || c.to === "pan/" + from ? { ...c, to: c.to.split("/")[0] + "/" + to } : c)) };
  return {
    ...g,
    ...(g.arrange ? { arrange: one(g.arrange) } : {}),
    ...(g.song ? { song: { ...g.song, lanes: g.song.lanes.map((l) => (l.of === g.song!.open ? { ...l, clips: l.clips.map((c) => (c.own ? { ...c, own: one(c.own) } : c)) } : l)) } } : {}),
  };
}
/** A module that is in the patch, in the middle of a cable. What the cable was set to
 *  stays with the half that it was about. `lost` says what could not. */
export function spliced(p: Patch, c: Cable, m: Node, into?: string): { next: Patch; port: string; lost: string[] } | undefined {
  const old = p.cables.find((k) => same(k, c));
  if (!old || m.id === c.from || m.id === c.to) return;
  const cut = { ...p, cables: p.cables.filter((k) => k !== old) },
    lost: string[] = [];
  const row = old.rows?.length === 1 ? "out." + old.rows[0] : "out",
    single = (m.type === "trigger" || m.type === "pick") && find(p, old.from)?.type === "drums";
  const first = (old.rows ? (single && old.rows.length > 1 ? undefined : (into ? [into] : ports(m)).map((k) => (single ? joined(cut, m, c.from, row, false, k) : connected(cut, { from: c.from, to: m.id, port: k, rows: old.rows }))).find(Boolean)) : undefined) ?? joined(cut, m, c.from, "out", false, into);
  if (!first) return;
  const half = first.cables.find((k) => k.from === c.from && k.to === m.id)!;
  if (old.off) half.off = true;
  if (old.rows && !half.rows && !(single && old.rows.length === 1)) lost.push(`The cable listened to the ${either(old.rows).replace(" or ", " and ")}. ${title(m)} gets the whole kit.`);
  const { rows: _r, off: _o, ...set } = old;
  let next = connected(first, { ...set, from: m.id });
  if (!next) return;
  const second = next.cables.find((k) => k.from === m.id && k.to === c.to && k.port === c.port)!;
  if (old.how && !second.how) lost.push(`How the sound pushed ${portName(find(p, c.to)!, c.port)} is replaced by the movement of ${title(m)}.`);
  if (c.to === MIXER) {
    // Keep the channel, its level and its rests in the same place.
    const cables = next.cables.filter((k) => k !== second);
    cables.splice(p.cables.indexOf(old), 0, second);
    next = renamed({ ...next, cables, channels: { ...next.channels, [m.id]: channel(p, c.from) } }, c.from, m.id);
  }
  return { next, port: half.port, lost };
}
/** Whether a module that lies loose can go into a cable, and why not. */
export function fitsCable(p: Patch, c: Cable, m: Node): { ok: boolean; text: string; ports: string[] } {
  const a = find(p, c.from)!,
    b = find(p, c.to)!,
    list = ports(m).filter((k) => spliced(p, c, m, k)),
    made = list.length ? spliced(p, c, m, list[0])! : undefined;
  if (made) return { ok: true, ports: list, text: [`${title(m)} between ${title(a)} and ${title(b)}`, ...made.lost].join(". ") };
  const into = whyNot(p, c.from, "out", false, m),
    out = whyNot({ ...p, cables: p.cables.filter((k) => !same(k, c)) }, c.to, c.port, true, m);
  return { ok: false, ports: [], text: (into ?? out)?.why ?? `${title(m)} does not fit in this cable.` };
}
export const fresh = (type: string, at = { x: 0, y: 0 }, more: Record<string, any> = {}): Node => ({ id: uid(), type, x: Math.round(at.x / 8) * 8, y: Math.round(at.y / 8) * 8, values: starting(type, more) });

/** Every cable on the way to this one, and on from it. */
export function traced(p: Patch, from: { up?: string[]; down?: string[]; cable?: Cable }): Cable[] {
  const found = new Set<Cable>(),
    up = [...(from.up ?? [])],
    down = [...(from.down ?? [])],
    was = { up: new Set<string>(), down: new Set<string>() };
  if (from.cable) {
    const c = p.cables.find((k) => same(k, from.cable!));
    if (c) found.add(c), up.push(c.from), down.push(c.to);
  }
  for (let id; (id = up.pop()); ) if (!was.up.has(id) && was.up.add(id)) for (const c of p.cables) if (c.to === id && id !== MIXER) found.add(c), up.push(c.from);
  for (let id; (id = down.pop()); ) if (!was.down.has(id) && was.down.add(id)) for (const c of p.cables) if (c.from === id) found.add(c), down.push(c.to);
  return [...found];
}
/** The cables that a value is moved through, all the way from where the movement is made. */
export const sourcesOf = (p: Patch, id: string, port: string): Cable[] => {
  const own = inputs(p, id, port);
  return [...own, ...traced(p, { up: own.map((c) => c.from) })];
};
export { drumRows };
