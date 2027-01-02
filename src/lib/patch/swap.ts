// Something else in the place of a module, while everything around it stays. Plain
// functions on the patch: nothing is heard, drawn or kept here. The module keeps its
// identity, so the cables, the timeline and the panel go on finding it, and whatever
// does not find a place in the new one is told of and never just left out.
import { MIXER, accepts, box, connected, copy, find, inputs, kept, kindOf, place, placed, size, title, strikable, turnable, uid, type Area, type Cable, type Group, type Node, type Patch, type Turn, gives, rowNames } from "./graph";
import { drumName, drumRows, moduleOf, modules, wanted, wants as wants_, type Kind, type Param } from "./modules";
import { additions, normalize } from "./expansion";
import { portName, renamed, wordOf } from "./wiring";
import type { Arrange, Clip, Curve } from "../song/model";
import type { Surface } from "../panel/panel";

/** A module of the patch, or one drum of a kit. */
export type Target = { id: string; row?: number };
/** What may take its place. */
export type Part = {
  name: string;
  nodes: Node[];
  cables: Cable[];
  groups?: Group[];
  areas?: Area[];
  /** A recording by its name, which is all that a drum of a kit wants. */
  sound?: string;
  /** Values that say nothing about the thing itself, so the ones that were there stay. */
  open?: string[];
};
/** Something that found the module before and does not find the same thing now. */
export type Loss = {
  id: string;
  says: string;
  why: string;
  /** What it can hold on to instead. */
  choices: { to: string; label: string }[];
  /** It is not in the patch, so it only rests, and is there again if the old one comes back. */
  rests?: boolean;
};
/** What somebody has said about each loss: the new place, or "" to leave it out. */
export type Repairs = Record<string, string>;
export type Swapped = {
  patch: Patch;
  /** Every one there was, also those that have been answered. */
  losses: Loss[];
  open: Loss[];
  notes: string[];
  /** The modules that came. */
  ids: string[];
  /** The channels that sound different, by the module that feeds the mixer. */
  channels: string[];
  /** From when it is heard: a pattern waits for the bar, the rest for the beat. */
  step: "beat" | "bar";
};
export type Refused = { why: string };
export const refused = (s: Swapped | Refused): s is Refused => "why" in s;
/** What else holds on to modules, outside the patch. */
export type Around = { surface?: Surface; /** The channels that have a place in the room. */ room?: string[]; /** The knobs that something with MIDI turns. */ midi?: string[] };

export type Family = "voice" | "drum" | "kit" | "effect" | "pattern" | "movement" | "picture";
export const families: Record<Family, string> = { voice: "an instrument", drum: "one drum", kit: "a drum kit", effect: "an effect", pattern: "a pattern", movement: "a movement", picture: "a picture" };
/** What a module does for the ones around it. */
export function familyOf(n: Node): Family | undefined {
  const m = moduleOf(n);
  if (n.type === MIXER || n.type === "screen" || n.type === "code" || m.out === "none") return;
  if (n.type === "drums") return "kit";
  if (n.type === "pick" || n.type === "listen") return;
  if (m.out === "image") return "picture";
  if (m.out === "mod") return n.type === "while" || n.type === "motion" ? undefined : "movement";
  if (m.group === "Instruments") return "voice";
  if (m.group === "Effects") return "effect";
  return "pattern";
}
/** Why nothing can take its place, in words. */
export function fixed(p: Patch, t: Target): string | undefined {
  const n = find(p, t.id);
  if (!n) return "It is not in the patch any more.";
  if (familyOf(n)) return;
  if (n.type === MIXER || n.type === "screen") return `Everything ends in ${title(n)}, so nothing can take its place.`;
  if (n.type === "pick") return `${title(n)} takes one drum out of a kit. Swap the drum in the kit itself.`;
  return `${title(n)} belongs to what it is connected to, and has no other of its kind.`;
}
export const targetName = (p: Patch, t: Target) => {
  const n = find(p, t.id);
  return !n ? "" : t.row === undefined ? title(n) : `${drumRows[t.row][0].toUpperCase() + drumRows[t.row].slice(1)} in ${title(n)}`;
};
export const familyAt = (p: Patch, t: Target): Family | undefined => {
  const n = find(p, t.id);
  return n && (t.row === undefined ? familyOf(n) : n.type === "drums" ? "drum" : undefined);
};
/** What is there now, for the one that compares. */
export const originalName = (p: Patch, t: Target): string => {
  const n = find(p, t.id);
  if (!n) return "";
  if (t.row !== undefined) return drumName(String(n.values["sample" + t.row] ?? "")) || (n.values.kit ? `${n.values.kit} ${drumRows[t.row]}` : drumRows[t.row]);
  return moduleOf(n).called?.(n.values) || n.name || moduleOf(n).title;
};

const wants: Record<Family, Kind[]> = { voice: ["sound"], drum: ["sound"], kit: ["sound"], effect: ["sound"], pattern: ["notes", "rhythm"], movement: ["mod"], picture: ["image"] };
const inner = (part: Part): Patch => ({ version: 1, key: { root: "C", mode: "major" }, nodes: [{ id: MIXER, type: "mixer", x: 0, y: 0, values: {} }, ...part.nodes], cables: part.cables, sections: [{ name: "A", length: 4 }], channels: {}, code: "" });
type Cut = { primary: string; exit: string; keep: Set<string>; cables: Cable[]; notes: string[] };
const back = (cables: Cable[], id: string) => cables.filter((c) => c.to === id).map((c) => c.from);
function upstream(cables: Cable[], id: string): Set<string> {
  const seen = new Set([id]);
  for (const k of seen) for (const f of back(cables, k)) seen.add(f);
  return seen;
}
/** The part of it that can do what the module did. */
function cutFor(part: Part, family: Family, need: Kind | "any"): Cut | string {
  const nodes = part.nodes.filter((n) => n.id !== MIXER && n.type !== "screen" && n.type !== "master"),
    has = (id: string) => nodes.some((n) => n.id === id),
    p = inner({ ...part, nodes, cables: part.cables.filter((c) => has(c.from) && has(c.to)) }),
    cables = p.cables.filter((c) => !c.off),
    of = (id: string) => familyOf(find(p, id)!),
    notes: string[] = [];
  const kinds = need !== "any" && family === "pattern" ? [need] : wants[family],
    of_ = (n: Node) => { const k = kindOf(p, n.id); return kinds.includes(k as Kind) || (family === "pattern" && k === "any"); };
  if (family === "pattern") {
    // The last module that still hands on notes, however much sound comes after it.
    const all = nodes.filter((n) => of_(n) && of(n.id) === "pattern"),
      ends = all.filter((n) => !cables.some((c) => c.from === n.id && all.some((o) => o.id === c.to)));
    const main = ends.length > 1 ? ends.filter((n) => cables.some((c) => c.from === n.id && c.port === (need === "rhythm" ? "rhythm" : "in"))) : ends;
    if (!main.length) return kinds.includes("rhythm") && !kinds.includes("notes") ? "it has no rhythm to give" : "it has no notes to give";
    if (main.length > 1) return "it has more than one pattern. Keep one of them by itself first";
    const keep = upstream(cables, main[0].id);
    if (keep.size < nodes.length) notes.push("Only its pattern is used. Your own sound plays it.");
    return { primary: main[0].id, exit: main[0].id, keep, cables: p.cables.filter((c) => keep.has(c.from) && keep.has(c.to)), notes };
  }
  const exits = nodes.filter((n) => of_(n) && of(n.id) && !cables.some((c) => c.from === n.id && kindOf(p, c.to) === kindOf(p, n.id)));
  if (!exits.length) return `it does not give ${wordOf(kinds[0])}`;
  if (exits.length > 1) return `it has ${exits.length} of them side by side. Keep one of them by itself first`;
  const exit = exits[0].id,
    all = upstream(cables, exit);
  if (family === "movement") return { primary: exit, exit, keep: all, cables: p.cables.filter((c) => all.has(c.from) && all.has(c.to)), notes };
  if (family === "picture") {
    // The one that something else can be laid into is where the old cable goes.
    let first = exit;
    for (let next: string | undefined = exit; next; next = cables.find((c) => c.to === next && c.port === "in" && gives(p, c) === "image")?.from) first = next;
    return { primary: first, exit, keep: all, cables: p.cables.filter((c) => all.has(c.from) && all.has(c.to)), notes };
  }
  const chain = [exit];
  for (let at = exit; of(at) === "effect"; ) {
    const from: string[] = cables.filter((c) => c.to === at && c.port === "in").map((c) => c.from);
    if (from.length > 1) return "more than one sound goes through it. Keep one of them by itself first";
    if (!from.length) break;
    chain.unshift((at = from[0]));
  }
  const head = chain[0],
    kind = of(head);
  let primary = head;
  if (family === "effect") {
    if (kind === "effect") primary = head;
    else if (chain.length > 1) (primary = chain[1]), notes.push("Only its effects are used. Your own sound goes through them.");
    else return kind === "kit" ? "it is a drum kit, and not an effect" : "it is an instrument, and not an effect";
  } else if (family === "kit") {
    if (kind !== "kit") return kind === "effect" ? "it is an effect, and makes no sound by itself" : "it is an instrument, and brings no drums of its own";
  } else if (kind === "effect") return "it is an effect, and makes no sound by itself";
  else if (kind === "kit") return "it is a drum kit with a rhythm of its own, and would not play your notes";
  // What fed it at home stays there. The modules around the old one feed it here.
  const fed = family === "kit" ? [] : cables.filter((c) => c.to === primary && ["in", "rhythm"].includes(c.port)),
    left = p.cables.filter((c) => !fed.some((f) => f.from === c.from && f.to === c.to && f.port === c.port)),
    keep = upstream(left, exit);
  if (fed.length && family === "voice") notes.push("Its own notes are left out. Yours play it.");
  return { primary, exit, keep, cables: left.filter((c) => keep.has(c.from) && keep.has(c.to)), notes };
}

const alike = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === b.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Every channel that something of this module ends up in. */
export function channelsAfter(p: Patch, id: string): string[] {
  const seen = new Set([id]),
    out = new Set<string>();
  for (const k of seen) for (const c of p.cables) if (c.from === k) c.to === MIXER ? out.add(k) : seen.add(c.to);
  if (moduleOf(find(p, id)!).out === "none") for (const c of inputs(p, MIXER)) out.add(c.from);
  return [...out];
}

/** The patch with this in the place of that, or why it cannot be. */
export function exchanged(p: Patch, target: Target, part: Part, repairs: Repairs = {}, around: Around = {}): Swapped | Refused {
  const there = find(p, target.id),
    family = familyAt(p, target);
  if (!there || !family) return { why: fixed(p, target) ?? "Nothing can take its place." };
  const old: Node = there,
    name = targetName(p, target);
  if (target.row !== undefined) {
    if (!part.sound) return { why: `${name} plays a sample. ${part.name} is not one. Take the drum out of the kit first, and it can be any instrument.` };
    const nodes = p.nodes.map((n) => (n === old ? { ...n, values: { ...n.values, ["sample" + target.row]: part.sound } } : n));
    return { patch: { ...p, nodes }, losses: [], open: [], notes: ["Only this drum changes. The others, and its steps, stay."], ids: [old.id], channels: channelsAfter(p, old.id), step: "beat" };
  }
  const need = kindOf(p, old.id),
    cut = cutFor(part, family, need === "any" ? "any" : (need as Kind));
  if (typeof cut === "string") return { why: `${part.name} cannot take the place of ${name}: ${cut}.` };

  // --- who is who
  const lone = cut.primary !== cut.exit && inputs(p, MIXER).some((c) => c.from === old.id),
    holds = (id: string) =>
      Object.keys(old.turns ?? {}).length > 0 || inputs(p, id).some((c) => moduleOf(old).params.some((a) => a.key === c.port)) || JSON.stringify([p.groups, p.arrange, p.song?.lanes, p.played]).includes(`"${id}/`) ||
      (p.groups ?? []).some((g) => g.knobs.some((k) => k.node === id) || g.plays === id) || !!around.surface?.controls.some((c) => c.play?.node === id || c.dests.some((d) => d.to.startsWith(`node/${id}/`))),
    placed_ = (id: string) => !!around.room?.includes(id) || !!around.surface?.controls.some((c) => c.dests.some((d) => d.to.startsWith("channel/" + id))),
    // The channel is known by the last module. When nobody turns the old one, that one can have its identity.
    asExit = lone && placed_(old.id) && !holds(old.id),
    ids = new Map<string, string>();
  for (const id of cut.keep) ids.set(id, id === (asExit ? cut.exit : cut.primary) ? old.id : uid());
  const main = ids.get(cut.primary)!,
    exit = ids.get(cut.exit)!,
    first = part.nodes.find((n) => n.id === cut.primary)!,
    values = copy(first.values);
  for (const k of part.open ?? []) if (k in values && k in old.values) values[k] = old.values[k];
  if (additions[first.type]) Object.assign(values, normalize(first.type, values));
  const now: Node = { id: main, type: first.type, x: old.x, y: old.y, values };
  if (old.name) now.name = old.name;
  if (old.off) now.off = true;
  if (old.lock) now.lock = true;
  if (old.fold) now.fold = true;
  if (old.still) now.still = true;
  if (old.phrases && old.type === now.type) now.phrases = copy(old.phrases);
  else if (old.phrases) cut.notes.push("The variations it has in single sections are left behind.");
  const was = moduleOf(old),
    is = moduleOf(now),
    losses: Loss[] = [],
    notes = [...cut.notes],
    turns_ = (a: Param) => turnable(a);
  const lose = (l: Loss): string | undefined => {
    losses.push(l);
    const said = repairs[l.id];
    return said && l.choices.some((c) => c.to === said) ? said : undefined;
  };

  // --- values that somebody or something turns
  const asked = new Map<string, string | undefined>(),
    label = (a: Param | undefined, key: string) => a?.full ?? a?.label ?? key;
  /** The same value in the new one. Each is asked about once, however many hold on to it. */
  function valueOf(key: string, moves: boolean): string | undefined {
    if (asked.has(key)) return asked.get(key);
    const a = was.params.find((k) => k.key === key),
      fits = is.params.filter((k) => !a || (moves ? turns_(k) : !!k.options === !!a.options)),
      same = fits.find((k) => k.key === key) ?? (a && fits.find((k) => alike(label(k, k.key), label(a, key))));
    const to =
      same?.key ??
      lose({ id: "value/" + key, says: `${label(a, key)[0].toUpperCase() + label(a, key).slice(1)} is turned by something`, why: `${part.name} has no ${label(a, key)}.`, choices: fits.filter((k) => !k.options).map((k) => ({ to: k.key, label: label(k, k.key) })) });
    asked.set(key, to);
    return to;
  }
  if (old.turns) {
    const turns: Record<string, Turn[]> = {};
    for (const [k, list] of Object.entries(old.turns)) if (list.some((t) => t[0] || t[1])) { const to = valueOf(k, true); if (to) turns[to] = list; }
    if (Object.keys(turns).length) now.turns = turns;
  }
  const pins = old.pins?.filter((k) => k === "*" || is.params.some((a) => a.key === k));
  if (pins?.length) now.pins = pins;

  // --- the modules that come along
  const dx = old.x - first.x,
    dy = old.y - first.y,
    more = part.nodes.filter((n) => ids.has(n.id) && n.id !== cut.primary).map((n): Node => ({ ...copy(n), id: ids.get(n.id)!, x: Math.round((n.x + dx) / 8) * 8, y: Math.round((n.y + dy) / 8) * 8 }));
  let next: Patch = { ...p, nodes: [...p.nodes.map((n) => (n === old ? now : n)), ...more], cables: [] };
  if (more.length) {
    const others = p.nodes.filter((n) => n !== old).map((n) => ({ x: n.x, y: n.y, ...size(p, n) })),
      hit = (by: number) => more.some((n) => { const s = size(next, n); return [...others, { x: now.x, y: now.y, ...size(next, now) }].some((o) => n.x < o.x + o.w + 16 && n.x + s.w + 16 > o.x && n.y + by < o.y + o.h + 16 && n.y + by + s.h + 16 > o.y); });
    // They keep how they stand to each other, and go where nothing else stands.
    let by = 0;
    for (let i = 0; i < 80 && hit(by); i++) by += 56;
    if (by) for (const n of more) n.y += by;
  }
  let own = cut.cables.map((c) => ({ ...c, from: ids.get(c.from)!, to: ids.get(c.to)! }));

  // --- cables. In the order they were, since that is the order of the mixer.
  // A place for one cable has room for one, and the cables that find their own place come first.
  const taken = new Set<string>(),
    same_ = (c: Cable) => {
      const a = was.params.find((k) => k.key === c.port),
        fits = is.params.filter((k) => turns_(k) && accepts(now, k.key).includes(gives(p, c) as Kind));
      return (fits.find((k) => k.key === c.port) ?? (a && fits.find((k) => alike(label(k, k.key), label(a, c.port)))))?.key;
    },
    meant = new Set(inputs(p, old.id).filter((c) => !was.inputs.some((i) => i.port === c.port)).map(same_));
  /** What it brought along to move this value gives way for what moves the value here. */
  const claim = (c: Cable, port: string): string => {
    taken.add(port);
    const its = own.find((o) => o.to === main && o.port === port);
    if (its) {
      own = own.filter((o) => o !== its);
      notes.push(`${title(find(p, c.from)!)} moves ${label(is.params.find((k) => k.key === port), port)}, and not what ${part.name} moves it with by itself.`);
    }
    return port;
  };
  const socket = (c: Cable): string | undefined => {
    const kind = gives(p, c),
      takes = (port: string) => { const l = accepts(now, port); return kind === "any" ? l.some((k) => k !== "mod" && k !== "image") : l.includes(kind); },
      only = (port: string) => is.inputs.find((i) => i.port === port)?.only,
      free = (port: string) => (is.inputs.find((i) => i.port === port)?.many || !taken.has(port)) && !own.some((o) => o.to === main && o.port === port) && wanted(only(port), find(p, c.from)?.type),
      open = is.inputs.filter((i) => takes(i.port) && free(i.port));
    if (!was.inputs.some((i) => i.port === c.port)) {
      const a = was.params.find((k) => k.key === c.port),
        direct = same_(c),
        same = is.params.filter((k) => turns_(k) && takes(k.key) && !taken.has(k.key) && !meant.has(k.key)),
        to = direct && !taken.has(direct) ? direct : lose({ id: `in/${c.from}/${c.port}`, says: `${title(find(p, c.from)!)} moves ${label(a, c.port)}`, why: `${part.name} has no ${label(a, c.port)}.`, choices: same.map((k) => ({ to: k.key, label: label(k, k.key) })) });
      return to && claim(c, to);
    }
    const to = (open.find((i) => i.port === c.port) ?? (c.port === "in" || c.port === "rhythm" ? open.find((i) => i.port === "in" || i.port === "rhythm") : undefined))?.port ??
      lose({ id: `in/${c.from}/${c.port}`, says: `${title(find(p, c.from)!)} goes into ${portName(old, c.port)}`, why: is.inputs.length ? `${part.name} has no place for ${wordOf(kind)} there.` : `Nothing goes into ${part.name}. It is where a chain begins.`, choices: open.map((i) => ({ to: i.port, label: i.label })) });
    if (to) taken.add(to);
    return to;
  };
  // Those that are inside first, so that what a module gives is known when it is asked.
  let wired: Patch;
  const cables: Cable[] = [],
    leaving: string[] = [];
  let out = 0;
  for (const c of p.cables) {
    if (c.to === old.id) {
      const port = socket(c);
      if (!port) continue;
      // Single drums are only chosen where something is struck. Anywhere else the cable would be gone when the song is opened again.
      const { rows, ...whole } = c, k: Cable = rows && find(p, c.from)?.type === "drums" && !strikable(now, port) ? { ...whole, to: main, port } : { ...c, to: main, port };
      if (!cables.some((o) => o.from === k.from && o.to === k.to && o.port === k.port)) cables.push(k);
    } else cables.push(c.from === old.id ? { ...c, from: exit } : c);
  }
  // What only moved a value that something here moves now has nothing left to do.
  const needed = upstream(own, exit).add(main);
  for (const n of [...more])
    if (!needed.has(n.id)) {
      more.splice(more.indexOf(n), 1);
      next.nodes = next.nodes.filter((k) => k !== n);
      own = own.filter((o) => o.to !== n.id && o.from !== n.id);
      for (const [k, id] of ids) if (id === n.id) ids.delete(k);
    }
  // Everything that goes out is laid once more, since the new one may give something else.
  const outs = p.cables.filter((c) => c.from === old.id);
  wired = { ...next, cables: [...cables.filter((c) => c.from !== exit || c.to === exit), ...own.filter((o) => !cables.some((c) => c.from === o.from && c.to === o.to && c.port === o.port))] };
  const laid = new Map<Cable, Cable | undefined>();
  for (const c of outs) {
    const to = find(next, c.to)!,
      { rows, ...plain } = c,
      follows = now.type === "drums" && exit === main,
      only = moduleOf(to).inputs.find((i) => i.port === c.port)?.only,
      k: Cable = { ...(follows ? c : plain), from: exit },
      done = connected(wired, k);
    if (!done) {
      lose({ id: `out/${c.to}/${c.port}`, says: `${title(old)} goes into ${title(to)}`, why: only ? `${title(to)} wants a ${wants_(only)}, and nothing else.` : `${title(to)} does not take what ${part.name} gives.`, choices: [] });
      leaving.push(c.to);
      laid.set(c, undefined);
      continue;
    }
    out++;
    if (rows && !follows) lose({ id: `rows/${c.to}/${c.port}`, says: `${title(to)} follows the ${rowNames(p, c)}`, why: `${part.name} is one sound, so all of it is followed.`, choices: [] });
    laid.set(c, done.cables.at(-1)!);
    wired = done;
  }
  if (outs.length && !out) return { why: `${part.name} cannot take the place of ${name}: ${title(find(p, outs[0].to)!)} does not take what it gives.` };
  const mine = new Set(outs.map((c) => cables.findIndex((k) => k.from === exit && k.to === c.to && k.port === c.port)));
  next = { ...next, cables: [...cables.flatMap((c, i) => (mine.has(i) ? [...laid].filter(([o]) => o.to === c.to && o.port === c.port).flatMap(([, k]) => (k ? [k] : [])) : [c])), ...own] };

  // --- the channel, if another module is the last one now
  if (exit !== old.id && inputs(p, MIXER).some((c) => c.from === old.id)) {
    const { [old.id]: level, ...rest } = p.channels;
    next = renamed({ ...next, channels: { ...rest, ...(level ? { [exit]: level } : {}) } }, old.id, exit);
  }
  // --- instruments and frames
  const come = more.map((n) => n.id);
  if (next.groups?.some((g) => g.members.includes(old.id)))
    next.groups = next.groups.map((g) => {
      if (!g.members.includes(old.id)) return g;
      const of = (id: string, key: string): [string, string] | undefined => {
        if (id !== old.id) return [id, key];
        const to = old.type === "macro" && key === "value" ? "value" : valueOf(key, false);
        return to ? [main, to] : undefined;
      };
      const knobs = g.knobs.flatMap((k) => { const to = of(k.node, k.key); return to ? [{ node: to[0], key: to[1] }] : []; }),
        look = g.look?.case && { ...g.look, case: { ...g.look.case, parts: g.look.case.parts.map((q) => ({
          ...q,
          dests: q.dests.flatMap((d) => { const [kind, id, key] = d.to.split("/"); if (kind !== "node" || id !== old.id) return [d]; const to = of(id, key); return to ? [{ ...d, to: ["node", ...to].join("/") }] : []; }),
          ...(q.play?.node === old.id ? { play: { ...q.play, node: main } } : {}),
          ...(q.lanes ? { lanes: q.lanes.filter((l) => l.node !== old.id || now.type === old.type || (lose({ id: "lane/" + q.id, says: "The sequencer on the case writes its steps", why: `${part.name} has no steps to write.`, choices: [] }), false)) } : {}),
        })) } };
      return { ...g, members: [...g.members, ...come], knobs, ...(g.plays === old.id ? { plays: main } : {}), ...(look ? { look } : {}) };
    });
  else if (part.groups?.length) {
    const own = part.groups.filter((g) => g.members.every((id) => ids.has(id)) && g.members.length > 1);
    if (own.length) next.groups = [...(next.groups ?? []), ...own.map((g) => ({ ...copy(g), id: uid(), open: true, members: g.members.map((id) => ids.get(id)!), knobs: g.knobs.map((k) => ({ ...k, node: ids.get(k.node)! })), plays: g.plays && ids.get(g.plays), look: undefined }))];
  }
  if (next.areas?.some((a) => a.members.includes(old.id))) next.areas = next.areas.map((a) => (a.members.includes(old.id) ? { ...a, members: [...a.members, ...come] } : a));

  // --- the timeline
  const address = (to: string): string | undefined => {
    const [id, key] = to.split("/");
    if (id !== old.id || !key) return to;
    const k = valueOf(key, true);
    return k && main + "/" + k;
  };
  const curves = (list: Curve[]) => list.flatMap((c) => { const to = address(c.to); return to === c.to ? [c] : to ? [{ ...c, to }] : []; });
  const clip = (c: Clip): Clip => {
    const over = c.over && Object.fromEntries(Object.entries(c.over).flatMap(([k, v]) => {
      const [id, key] = k.split("/");
      if (id !== old.id) return [[k, v]];
      const a = was.params.find((o) => o.key === key),
        to = valueOf(key, false),
        b = to && is.params.find((o) => o.key === to);
      if (!to || !b) return [];
      if (b.options) return b.options.includes(v as never) ? [[main + "/" + to, v]] : [];
      // As far round as it was, in the range of the other one.
      return typeof v === "number" ? [[main + "/" + to, a && !a.options && (a.min !== b.min || a.max !== b.max) ? placed(b, place(a, v)) : v]] : [];
    }));
    return { ...c, ...(over ? { over } : {}), ...(c.curves ? { curves: curves(c.curves) } : {}), ...(c.own ? { own: arranged(c.own) } : {}) };
  };
  const things = (n: Node): { id: string; name: string }[] => (n.values.world?.things ?? []) as { id: string; name: string }[],
    states = (n: Node): { id: string; name: string }[] => (n.values.rules?.states ?? []) as { id: string; name: string }[];
  /** A thing in a world or an answer of Logic, by the name it had. */
  function one(id: string, says: string, from: (n: Node) => { id: string; name: string }[]): string | undefined {
    const list = now.type === old.type ? from(now) : [],
      name = from(old).find((k) => k.id === id)?.name ?? "";
    return (list.find((k) => k.id === id && (!name || alike(k.name, name))) ?? list.find((k) => name && alike(k.name, name)) ?? list.find((k) => k.id === id))?.id ?? lose({ id: `thing/${id}`, says, why: `${part.name} has no ${name || "such thing"}.`, choices: list.map((k) => ({ to: k.id, label: k.name })) });
  }
  function arranged(a: Arrange): Arrange {
    return {
      ...a,
      curves: curves(a.curves),
      lanes: a.lanes.map((l) => ({ ...l, clips: l.clips.map(clip) })),
      cues: a.cues.flatMap((c) => {
        if (c.node !== old.id) return [c];
        if (c.kind === "state") { const to = c.state && one(c.state, "The timeline asks for one of its answers", states); return to ? [{ ...c, state: to }] : []; }
        if (!c.thing) return now.type === old.type ? [c] : [];
        const to = one(c.thing, "The timeline strikes one of its things", things);
        return to ? [{ ...c, thing: to }] : [];
      }),
    };
  }
  if (next.arrange) next.arrange = arranged(next.arrange);
  if (next.song) next.song = { ...next.song, lanes: next.song.lanes.map((l) => (l.of === next.song!.open ? { ...l, clips: l.clips.map(clip) } : l)) };
  // --- modules that point at something inside it
  if (old.type === "vWorld" || old.type === "rules")
    next.nodes = next.nodes.map((n) => {
      if (!next.cables.some((c) => c.from === exit && c.to === n.id)) return n;
      const values = { ...n.values };
      for (const [k, from] of old.type === "vWorld" ? ([["source", things], ["to", things]] as const) : ([["state", states]] as const))
        if (["landings", "motion", "while", "cue"].includes(n.type) && values[k] && from(old).some((t) => t.id === values[k])) values[k] = one(values[k], `${title(n)} follows one of its ${old.type === "rules" ? "answers" : "things"}`, from) ?? "";
      return { ...n, values };
    });

  // --- outside the patch. Nothing is written there, so all of it is back with the old one.
  for (const c of around.surface?.controls ?? []) {
    const called = c.label || "A control";
    for (const d of c.dests) {
      const [kind, id, key] = d.to.split("/");
      if (kind === "node" && id === old.id && !(main === old.id && is.params.some((a) => a.key === key))) losses.push({ id: `panel/${c.id}/${key}`, says: `${called} on the panel turns ${label(was.params.find((a) => a.key === key), key)}`, why: `${part.name} has none, so the control rests.`, choices: [], rests: true });
      if (kind === "channel" && id === old.id && exit !== old.id) losses.push({ id: `panel/${c.id}/channel`, says: `${called} on the panel holds the channel of ${title(old)}`, why: "Another module is the last one now, so the control rests.", choices: [], rests: true });
    }
  }
  if (around.room?.includes(old.id) && exit !== old.id) losses.push({ id: "room", says: `${title(old)} has a place in the room`, why: "Another module is the last one now, so it is heard from the front until you place it.", choices: [], rests: true });

  const lab = find(next, main);
  if (lab?.type === "vShader" && !next.cables.some((c) => c.to === main && ["a", "b", "in"].includes(c.port)) && lab.values.lab.nodes.some((k: any) => k.type === "picture")) notes.push(`${part.name} changes a picture that is connected to it. Nothing is yet, so it may be dark.`);
  if (old.type === "macro" && now.type !== "macro" && around.midi?.includes(old.id)) losses.push({ id: "midi", says: `${title(old)} is turned with MIDI`, why: `${part.name} is not a knob, so there is nothing to turn.`, choices: [], rests: true });
  next = kept(next);
  const seen = new Set<string>(),
    each = losses.filter((l) => !seen.has(l.id) && !!seen.add(l.id));
  return {
    patch: next,
    losses: each,
    // An answer that something else has taken since is asked for again.
    open: each.filter((l) => !(l.id in repairs) || !!(repairs[l.id] && !l.choices.some((c) => c.to === repairs[l.id]))),
    notes,
    ids: [main, ...come],
    channels: [...new Set([...channelsAfter(p, old.id), ...channelsAfter(next, main), ...channelsAfter(next, exit)])],
    step: family === "pattern" || family === "kit" ? "bar" : "beat",
  };
}
export { box };
