// What goes into the case. From what is chosen in the patch, this follows the
// sound to the mixer and says what each module is there for, what else uses it
// and what will be different afterwards. Nothing here changes a patch by itself:
// it answers with another one.
import { MIXER, channel, connected, copy, find, grouped, inputs, kept, kindOf, same, size, starting, title, uid, type Cable, type Group, type Node, type Patch } from "../patch/graph";
import { playable } from "../patch/hand";
import { moduleOf, modules } from "../patch/modules";
import type { Arrange } from "../song/model";
import { carries, encased, groupOf, LARGE, treats } from "./portable";

/** Inside the case, a copy of it inside, or where it is. */
export type Fate = "in" | "copy" | "out";
export type Role = "source" | "sound" | "notes" | "moves" | "feeds" | "hears";
export type Stop = {
  id: string;
  name: string;
  /** What kind of module it is, in words. */
  kind: string;
  role: Role;
  /** What it does here: "moves tone on Filter". */
  does: string;
  /** Everything outside that needs it too, by name. */
  shared: string[];
  /** What can be done with it. */
  can: Fate[];
  fate: Fate;
  /** Why it is not simply taken in. */
  why: string;
};
export type Plan = {
  /** In the order that the sound goes. */
  sound: Stop[];
  /** What plays it, moves it or is heard by it. */
  around: Stop[];
  /** Where the sound goes on from what is in the case. */
  ends: string[];
  /** Cables to what can never be in a case, and stay where they are. */
  stays: string[];
  /** Why it cannot be made. */
  wrong?: string;
};
export type Fates = Record<string, Fate>;

const seen = (n: Node) => moduleOf(n).out === "image" || n.type === "screen";
const audio = (n: Node | undefined) => !!n && ["sound", "same"].includes(moduleOf(n).out);
/** The cables that carry the sound itself on to the next module. */
const onward = (p: Patch, id: string) =>
  p.cables.filter((c) => c.from === id && c.port === "in" && c.to !== MIXER && audio(find(p, c.to)) && !["pick", "trigger"].includes(find(p, c.to)!.type) && ["sound", "any"].includes(kindOf(p, id)));
const portName = (n: Node, port: string) => {
  const m = moduleOf(n),
    a = m.params.find((k) => k.key === port);
  return a ? (a.full ?? a.label) : (m.inputs.find((i) => i.port === port)?.label ?? port);
};
const groupAt = (p: Patch, id: string) => p.groups?.find((g) => g.members.includes(id));
/** Each name once, and how many there are of the same. */
const names = (p: Patch, ids: string[]) => {
  const all = [...new Set(ids)].map((id) => title(find(p, id)!));
  return [...new Set(all)].map((n) => { const many = all.filter((k) => k === n).length; return many > 1 ? `${n} (${many})` : n; });
};

/**
 * What would be in the case, beginning with these modules. `whole` follows the
 * sound as far as it is theirs alone. `fates` is what somebody has said instead.
 */
export function planned(p: Patch, from: string[], fates: Fates = {}, whole = true): Plan {
  const seeds = from.filter((id) => { const n = find(p, id); return n && id !== MIXER; }),
    chosen = (id: string) => fates[id] ?? "in",
    inCase = new Set(seeds.filter((id) => chosen(id) !== "out")),
    stops = new Map<string, Stop>(),
    stop = (n: Node, role: Role, more: Partial<Stop>) => stops.set(n.id, { id: n.id, name: title(n), kind: moduleOf(n).title, role, does: "", shared: [], can: ["in", "out"], fate: "in", why: "", ...more });
  const first = seeds.filter((id) => audio(find(p, id))),
    sources = playable(p).map((n) => n.id);

  // --- where the sound goes ---------------------------------------------------------
  /** Everything after them, whoever else is heard there. */
  const after = new Set(first);
  for (const id of after) for (const c of onward(p, id)) after.add(c.to);
  const depth = new Map<string, number>(),
    deep = (id: string, way: string[] = []): number => {
      if (depth.has(id)) return depth.get(id)!;
      const before = inputs(p, id, "in").filter((c) => after.has(c.from) && !way.includes(c.from)).map((c) => deep(c.from, [...way, id]) + 1);
      depth.set(id, Math.max(0, ...before));
      return depth.get(id)!;
    };
  const order = [...after].sort((a, b) => deep(a) - deep(b) || find(p, a)!.y - find(p, b)!.y);
  /** Reached without passing anything that is left out. */
  const reach = new Set(first.filter((id) => !order.some((o) => o !== id && first.includes(o) && onward(p, o).some((c) => c.to === id))));
  for (const id of order) {
    const n = find(p, id)!,
      seed = seeds.includes(id),
      before = inputs(p, id, "in").map((c) => c.from);
    const led = reach.has(id) || seed || before.some((b) => inCase.has(b));
    const others = before.filter((b) => !after.has(b) || (stops.get(b)?.fate === "out" && !inCase.has(b)) || (!inCase.has(b) && after.has(b)));
    const elsewhere = groupAt(p, id),
      own = !elsewhere || seeds.some((s) => elsewhere.members.includes(s));
    const names_ = names(p, others),
      taken = others.length > 0 || !own;
    if (!led) {
      stop(n, "sound", { can: ["out"], fate: "out", why: "It comes after something that is left out." });
      inCase.delete(id);
      continue;
    }
    if (seed) {
      const f = chosen(id);
      stop(n, sources.includes(id) ? "source" : "sound", { fate: f, shared: names_, can: taken && !sources.includes(id) ? ["in", "copy", "out"] : ["in", "out"], why: names_.length && !sources.includes(id) ? `${names_.join(" and ")} ${names_.length > 1 ? "go" : "goes"} through it too, from outside.` : "" });
      if (f === "out") inCase.delete(id);
      continue;
    }
    const can: Fate[] = taken ? ["copy", "out"] : ["in", "out"],
      wanted = fates[id] ?? (whole && !taken ? "in" : "out"),
      fate = can.includes(wanted) ? wanted : "out";
    stop(n, sources.includes(id) ? "source" : "sound", { can, fate, shared: names_, why: !own ? `It belongs to ${elsewhere!.name}.` : names_.length ? `${names_.join(" and ")} ${names_.length > 1 ? "go" : "goes"} through it too.` : fate === "out" ? "The sound goes on through it, outside the case." : "" });
    if (fate !== "out") inCase.add(id);
  }
  for (const id of seeds) if (!stops.has(id)) stop(find(p, id)!, moduleOf(find(p, id)!).out === "mod" ? "moves" : "notes", { fate: chosen(id) });

  // --- what plays it and moves it ------------------------------------------------------
  const look = [...inCase];
  for (const id of look) {
    const n = find(p, id)!;
    for (const c of inputs(p, id)) {
      if (stops.has(c.from)) {
        const k = stops.get(c.from)!;
        if (!k.does && ["moves", "notes"].includes(k.role)) k.does = k.role === "moves" ? `moves ${portName(n, c.port)} on ${title(n)}` : `plays ${title(n)}`;
        continue;
      }
      const from = find(p, c.from)!,
        param = moduleOf(n).params.some((a) => a.key === c.port),
        kind = kindOf(p, c.from),
        role: Role = param ? "moves" : c.port !== "in" && c.port !== "rhythm" && !["notes"].includes(kind) ? "hears" : kind === "sound" ? "feeds" : "notes",
        elsewhere = groupAt(p, c.from),
        own = !elsewhere || seeds.some((s) => elsewhere.members.includes(s)),
        users = p.cables.filter((k) => k.from === c.from && !inCase.has(k.to) && k.to !== c.to).map((k) => k.to),
        mixed = users.includes(MIXER),
        shared = [...names(p, users.filter((u) => u !== MIXER)), ...(mixed ? ["the mixer"] : [])],
        never = seen(from) || inputs(p, from.id).some((k) => seen(find(p, k.from)!)) || from.type === "listen",
        can: Fate[] = never ? ["out"] : shared.length || !own ? ["copy", "out"] : ["in", "copy", "out"],
        // Steps are played on the case. Anything else that plays it stays, and goes on playing it.
        usual: Fate = !whole ? "out" : role === "moves" || from.type === "steps" ? "in" : "out",
        wanted = fates[from.id] ?? usual,
        fate = can.includes(wanted) ? wanted : "out";
      const does = role === "moves" ? `moves ${portName(n, c.port)} on ${title(n)}` : role === "hears" ? `${portName(n, c.port)} on ${title(n)}` : role === "feeds" ? `is heard through ${title(n)}` : `plays ${title(n)}`;
      stop(from, role, {
        does, can, fate, shared,
        why: never ? "It looks at a picture or listens to everything, so it stays in the patch."
          : !own ? `It belongs to ${elsewhere!.name}.`
          : shared.length ? `${shared.join(" and ")} ${shared.length > 1 ? "use" : "uses"} it too.`
          : fate === "out" ? (role === "moves" ? "It goes on moving it from outside." : role === "notes" ? "It goes on playing it from outside." : "The cable stays, from outside.") : "",
      });
      if (fate !== "out") inCase.add(from.id), look.push(from.id);
    }
  }
  const list = [...stops.values()],
    ends = new Set<string>(),
    stays = new Set<string>();
  for (const k of list) {
    if (k.fate === "out") continue;
    for (const c of p.cables.filter((c) => c.from === k.id && !inCase.has(c.to))) {
      const to = find(p, c.to)!;
      if (c.to === MIXER) ends.add("the mixer");
      else if (seen(to)) stays.add(`${title(to)} is a picture. It goes on following ${k.name} from outside.`);
      else if (["pick", "trigger"].includes(to.type)) stays.add(`${title(to)} takes a drum out of ${k.name}, and stays outside.`);
      else if (k.role !== "notes" && k.role !== "moves" && stops.get(c.to)?.role === "sound") ends.add(title(to));
      else if (k.fate === "in" && !stops.has(c.to)) stays.add(`${title(to)} goes on taking in ${k.name} from outside.`);
    }
  }
  const members = [...inCase];
  return {
    sound: list.filter((k) => k.role === "source" || k.role === "sound"),
    around: list.filter((k) => k.role !== "source" && k.role !== "sound"),
    ends: [...ends],
    stays: [...stays],
    ...(!members.length ? { wrong: "Choose what makes the sound first." }
      : members.length > LARGE ? { wrong: `There is room for ${LARGE} modules in one case.` }
      : !carries(p, members) ? { wrong: "Nothing in it makes a sound, or does anything to one." } : {}),
  };
}
/** Clips and curves of a channel, for another module as well. */
function alsoIn(a: Arrange | undefined, from: string, to: string): Arrange | undefined {
  if (!a) return a;
  const lane = a.lanes.find((l) => l.of === from),
    curves = a.curves.filter((c) => c.to === "level/" + from || c.to === "pan/" + from);
  return {
    ...a,
    lanes: lane ? [...a.lanes, { ...copy(lane), of: to, clips: lane.clips.map((c) => ({ ...copy(c), id: "c" + uid() })) }] : a.lanes,
    curves: [...a.curves, ...curves.map((c) => ({ ...copy(c), id: "c" + uid(), to: c.to.split("/")[0] + "/" + to }))],
  };
}
/** The clips and curves of a channel follow it to the module that is at its end now. */
export function channelled(p: Patch, from: string, to: string): Patch {
  const one = (a: Arrange | undefined): Arrange | undefined => a && { ...a, lanes: a.lanes.map((l) => (l.of === from ? { ...l, of: to } : l)), curves: a.curves.map((c) => (c.to === "level/" + from || c.to === "pan/" + from ? { ...c, to: c.to.split("/")[0] + "/" + to } : c)) };
  return {
    ...p,
    ...(p.arrange ? { arrange: one(p.arrange) } : {}),
    ...(p.song ? { song: { ...p.song, lanes: p.song.lanes.map((l) => (l.of === p.song!.open ? { ...l, clips: l.clips.map((c) => (c.own ? { ...c, own: one(c.own) } : c)) } : l)) } } : {}),
  };
}
/**
 * Copies of these for the case alone. What the case sends goes to the copy, and what
 * the copy sends goes where the first one sends it. The first one is left to the others.
 */
export function copiedFor(p: Patch, members: string[], ids: string[]): { patch: Patch; ids: Map<string, string> } {
  const list = p.nodes.filter((n) => ids.includes(n.id));
  if (!list.length) return { patch: p, ids: new Map() };
  const made = list.map((n) => ({ ...copy(n), id: uid(), y: n.y + size(p, n).h + 40 })),
    as = new Map(list.map((n, i) => [n.id, made[i].id])),
    mine = (id: string) => members.includes(id) && !as.has(id),
    cables: Cable[] = [];
  let next: Patch = { ...p, nodes: [...p.nodes, ...made] };
  for (const c of p.cables) {
    const from = as.get(c.from),
      to = as.get(c.to);
    if (from && to) cables.push(c, { ...c, from, to });
    // What moves or plays the case is the copy of it from now on.
    else if (from && mine(c.to)) cables.push({ ...c, from });
    else if (to && mine(c.from)) cables.push({ ...c, to });
    else {
      cables.push(c);
      const n = from ? find(p, c.from)! : undefined;
      // A copied effect is heard where the first one is, and as loud.
      if (from && audio(n) && (c.to === MIXER || c.port === "in" || c.port === "key") && inputs(p, c.from).some((k) => mine(k.from) || as.has(k.from))) {
        cables.push({ ...c, from });
        if (c.to === MIXER) next = { ...next, channels: { ...next.channels, [from]: copy(channel(p, c.from)) }, ...(p.arrange ? { arrange: alsoIn(next.arrange, c.from, from) } : {}) };
      }
      // It is moved by the same things, and played by the same ones. Another track does not go through it.
      if (to && !(c.port === "in" && kindOf(p, c.from) === "sound")) cables.push({ ...c, to });
    }
  }
  return { patch: { ...next, cables }, ids: as };
}
/** The patch with these in a case, as the plan says. One change, so one step back undoes it. */
export function made(p: Patch, plan: Plan, name: string): { patch: Patch; id: string } | undefined {
  if (plan.wrong) return;
  const all = [...plan.sound, ...plan.around].filter((k) => k.fate !== "out"),
    { patch, ids } = copiedFor(p, all.map((k) => k.id), all.filter((k) => k.fate === "copy").map((k) => k.id));
  return encased(patch, all.map((k) => ids.get(k.id) ?? k.id), name);
}

// --- later on -----------------------------------------------------------------------------
const members = (p: Patch, gid: string, how: (ids: string[]) => string[]): Patch => ({ ...p, groups: p.groups!.map((g) => (g.id === gid ? { ...g, members: how(g.members) } : g)) });
/** Take in a module that was left outside. Everything on the case stays as it is. */
export function joined(p: Patch, gid: string, id: string, fate: Fate): Patch {
  const g = p.groups?.find((k) => k.id === gid);
  if (!g || fate === "out" || g.members.includes(id)) return p;
  if (fate === "in") return kept({ ...members(p, gid, (m) => [...m, id]), groups: members(p, gid, (m) => [...m, id]).groups!.map((k) => (k.id === gid ? k : { ...k, members: k.members.filter((m) => m !== id) })) });
  const { patch, ids } = copiedFor(p, g.members, [id]);
  return members(patch, gid, (m) => [...m, ids.get(id)!]);
}
/** Put it back in the patch around the case. The cables stay. */
export const released = (p: Patch, gid: string, id: string): Patch => members(p, gid, (m) => (m.length > 1 ? m.filter((k) => k !== id) : m));
/** The modules around the case that are cabled to it, in the same words as before it was made. */
export function neighbours(p: Patch, g: Group): Stop[] {
  const plan = planned(p, g.members, {}, false),
    out = [...plan.sound, ...plan.around].filter((k) => !g.members.includes(k.id));
  return out.filter((k) => p.cables.some((c) => (c.from === k.id && g.members.includes(c.to)) || (c.to === k.id && g.members.includes(c.from))));
}

// --- working inside -----------------------------------------------------------------------
/** The modules in the case in the order they are passed, and how far in each of them is. */
export function layers(p: Patch, g: Group): { id: string; at: number }[] {
  const at = new Map<string, number>(),
    has = (id: string) => g.members.includes(id),
    deep = (id: string, way: string[] = []): number => {
      if (at.has(id)) return at.get(id)!;
      const v = Math.max(0, ...inputs(p, id).filter((c) => has(c.from) && !way.includes(c.from)).map((c) => deep(c.from, [...way, id]) + 1));
      at.set(id, v);
      return v;
    };
  return g.members.filter((id) => find(p, id)).map((id) => ({ id, at: deep(id) })).sort((a, b) => a.at - b.at);
}
/** The last module that the sound passes, where the next effect would go. */
export const lastOf = (p: Patch, g: Group): string | undefined => {
  const list = layers(p, g).filter((k) => audio(find(p, k.id)) && kindOf(p, k.id) === "sound");
  return list.findLast((k) => !p.cables.some((c) => c.from === k.id && g.members.includes(c.to) && c.port === "in"))?.id ?? list.at(-1)?.id;
};
/** What can be put in a case, in the order somebody would look for it. */
export const shelves: { title: string; says: string; types: string[] }[] = [
  { title: "Makes the sound", says: "Something for the keys to play", types: ["synth", "tone", "sampler", "drums", "own", "drum"] },
  { title: "Changes the sound", says: "Goes after what is there", types: ["filter", "drive", "delay", "space", "chorus", "phaser", "tremolo", "stereo", "bend", "pump"] },
  { title: "Plays notes", says: "Goes into the instrument", types: ["steps", "chords", "wander", "arp", "euclid", "chance", "quantizer", "twist", "speed"] },
  { title: "Moves a value", says: "Choose afterwards what it moves", types: ["macro", "lfo", "envelope", "velocity"] },
].map((s) => ({ ...s, types: s.types.filter((t) => modules[t]) }));
/**
 * One more module in the case, joined on where it belongs: an effect after `after` or last
 * of all, notes before the instrument. What moves values waits until somebody says what.
 */
export function withModule(p: Patch, gid: string, type: string, after?: string): { patch: Patch; id: string } {
  const g = p.groups!.find((k) => k.id === gid)!,
    m = modules[type],
    id = uid(),
    mine = p.nodes.filter((n) => g.members.includes(n.id)),
    last = mine.at(-1),
    n: Node = { id, type, x: last ? last.x + 40 : g.x, y: last ? last.y + size(p, last).h + 60 : g.y, values: starting(type) };
  let next: Patch = members({ ...p, nodes: [...p.nodes, n] }, gid, (l) => [...l, id]);
  const at = after ?? lastOf(p, g),
    effect = m.out === "same" || (m.out === "sound" && m.inputs.some((i) => i.port === "in" && i.kinds.includes("sound")));
  if (effect && at && kindOf(p, at) === "sound" && m.inputs.some((i) => i.port === "in" && i.kinds.includes("sound"))) {
    // Everything that went on from there goes on from here.
    const cut = p.cables.filter((c) => c.from === at && (c.to === MIXER || c.port === "in") && !["pick", "trigger"].includes(find(p, c.to)!.type)),
      first = connected({ ...next, cables: next.cables.filter((c) => !cut.some((k) => same(k, c))) }, { from: at, to: id, port: "in" });
    if (first) {
      next = first;
      for (const c of cut) {
        const on = connected(next, { ...c, from: id });
        if (!on) continue;
        next = on;
        if (c.to === MIXER) next = channelled({ ...next, channels: { ...next.channels, [id]: copy(channel(p, at)) } }, at, id);
      }
    }
  } else if (m.group === "Instruments" && m.out === "sound") {
    // The first effect that has nothing before it takes the sound in. In a patch it is heard at once.
    const open = mine.find((k) => audio(k) && !playable(p).some((q) => q.id === k.id) && !inputs(p, k.id, "in").length),
      out = open ? connected(next, { from: id, to: open.id, port: "in" }) : undefined;
    next = out ?? next;
    const feeder = mine.find((k) => ["notes", "any"].includes(kindOf(p, k.id)) && moduleOf(k).out === "notes" && !p.cables.some((c) => c.from === k.id));
    if (feeder) next = connected(next, { from: feeder.id, to: id, port: "in" }) ?? next;
  } else if (m.out === "notes" || type === "euclid" || (m.out === "same" && !effect)) {
    const to = playable(p).find((k) => g.members.includes(k.id) && k.type !== "drums" && !inputs(p, k.id, m.out === "rhythm" ? "rhythm" : "in").length);
    if (to) next = connected(next, { from: id, to: to.id, port: m.out === "rhythm" ? "rhythm" : "in" }) ?? next;
  }
  return { patch: next, id };
}
/** Take a module away for good. The sound goes past where it was. */
export function withoutModule(p: Patch, id: string): Patch {
  let next: Patch = { ...p, nodes: p.nodes.filter((n) => n.id !== id), cables: p.cables.filter((c) => c.from !== id && c.to !== id) };
  for (const a of inputs(p, id, "in"))
    for (const b of p.cables.filter((c) => c.from === id)) {
      const on = connected(next, { ...b, from: a.from });
      if (!on) continue;
      next = on;
      if (b.to === MIXER) next = channelled({ ...next, channels: { ...next.channels, [a.from]: copy(channel(p, id)) } }, id, a.from);
    }
  return kept(next);
}
/** What could go into a socket or move a value, among what is in the case and beside it. */
export const fitting = (p: Patch, g: Group, to: string, port: string): Node[] =>
  p.nodes.filter((n) => n.id !== MIXER && n.id !== to && g.members.includes(n.id) && !p.cables.some((c) => c.from === n.id && c.to === to && c.port === port) && !!connected({ ...p, cables: p.cables.filter((c) => c.to !== to || c.port !== port) }, { from: n.id, to, port }));

// --- by itself --------------------------------------------------------------------------
export const TEST = "phase_test_sound";
/** Something for an effect to work on. It is only there while it is listened to. */
export const tests = {
  pluck: { title: "Plucks", type: "synth", values: { wave: "sawtooth", octave: 3, attack: 0.003, decay: 0.25, sustain: 0.1, release: 0.2, level: 0.5 } },
  drums: { title: "Drums", type: "drums", values: { level: 0.8 } },
} as const;
export type Test = keyof typeof tests | "none";
/**
 * An instrument as it is heard by itself: nothing but what is in it, on to a mixer of its own.
 * The modules keep their names, so that a hand finds them. An effect gets something to work on.
 */
export function alone(p: Patch, level: number, test: Test = "pluck", levels: Record<string, number> = {}): Patch {
  const g = groupOf(p);
  let next = p;
  const has = (id: string) => g.members.includes(id),
    ins = treats(p, g.members).filter((n) => !n.off && !inputs(p, n.id, "in").length);
  if (test !== "none" && ins.length && !playable(p).some((n) => has(n.id))) {
    const t = tests[test];
    next = { ...next, nodes: [...next.nodes, { id: TEST, type: t.type, x: 0, y: 0, values: starting(t.type, copy(t.values)) }] };
    for (const n of ins) next = connected(next, { from: TEST, to: n.id, port: "in" }) ?? next;
  }
  for (const n of p.nodes)
    if (has(n.id) && audio(n) && kindOf(next, n.id) === "sound" && !next.cables.some((c) => c.from === n.id && !["key", "heard"].includes(c.port) && audio(find(next, c.to)))) {
      next = connected(next, { from: n.id, to: MIXER, port: "in" }) ?? next;
      next = { ...next, channels: { ...next.channels, [n.id]: { ...channel(next, n.id), level: levels[n.id] ?? level } } };
    }
  return next;
}
