// Those who write in the song from their telephones. What they write lands in the modules of the
// patch itself, so it is heard through the same instrument and the same effects, and the one who
// has the song sees it where it has always been. Until it is accepted it is on trial: see jam.ts.
import { clock, cycleDue } from "../playback.svelte";
import { repl } from "../engine";
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import type { Hold } from "../song/hold.svelte";
import type { Hands } from "../panel/hands";
import { own, settleLent } from "../own.svelte";
import { doubled, find, inputs, modes, place, placed, title, turnable, type Node, type Patch } from "../patch/graph";
import { moduleOf, type Param } from "../patch/modules";
import { height, run } from "../patch/live";
import { cinematic } from "../cinema";
import { modes as pictures } from "../visuals";
import { allowed, around, between, heard as after, held, laid, lasts, lifted, pace, read, same, stepAt, told, written, type Change, type Value } from "./score";
import { sameCurve, type Curve } from "../curves";
import { again, clean, count, curveIn, drew, placeIn, joined, resumed, withCurve, marked, partsIn, plugged, unplugged, without, wrote, type Extra, type Jam } from "./jam";
import { beyond, itemsOf, ofPart, soundsOf, type Item } from "./review";
import { forgetLeft, jamOf, left, setJam } from "./jams.svelte";
import { drives, earOf, instead, mover, open, silent, sourceFor, sourcesOf, wayOut } from "./source";
import { emptied, filled, longest, varied } from "./vary";
import { caseOf, frontOf, turnsIn } from "./front";
import { turnedTo, dialAt, valueOf } from "../portable/portable";
import { inPhrase, phrasable, picked, readIn, sameAt, wearing } from "../patch/phrases";
import { SLOTS, rights, type To, type Front, type Right, type Slot, type Source, type Wish, type Yours } from "./wire";

export type Guest = { id: string; name: string; part: string; /** Counted up by everything they press. */ busy: number; /** What their page understands. */ v?: number; me?: string; /** They stand at the door. */ waits?: boolean; /** What they are in a world that several play. */ role?: string };
/** Something that a part can turn. */
export type Turn = { to: string; name: string; get: () => number | undefined; set: (u: number) => void; moved?: string; node?: string; key?: string; param?: Param; /** In the mixer of the studio. */ mixer?: string };
export type Means = { node?: Node; drums?: Node[]; to?: Turn[] };
/** What was written. Its addresses are those of the variation it was done in, except where it says which variation a section has. */
type Step = { source: string; before: Change[]; after: Change[]; form?: boolean };
/** One thing that somebody did, and can take back. */
type Deed = { steps: Step[]; extra?: Extra; curve?: { to: string; before?: Curve; after?: Curve } };
type Plan = { at: number; do: () => void; slot?: Slot; done?: boolean; /** When it is instead, after the song has gone somewhere else. */ anew: () => number };
/** A bar that is different for a moment. Once it has begun it has to end, whatever else happens to the part. */
type Brief = { at: number; end: number; begun: boolean; slot: Slot; /** One variation in one section, or else a fill. */ section?: number; do: (f: Brief) => Step[]; steps: Step[] };
export type Ask = { id: number; guest: string; name: string; part: string; source: string; how: "share" | "own" | "catch"; says: string };
export type Lot = {
  id: string; name: string;
  may: Record<Right, boolean>;
  /** Knobs that stay where they are, by what they turn. */
  locked: string[];
  /** Nobody writes in it. */
  shut: boolean;
  /** Who writes in it, by what their telephone calls itself. */
  owner: string; ownerName: string;
  /** Sources that others read as well, and that it may write in all the same. */
  shared: string[];
  on: Slot; slots: Slot[];
  /** The patch has been asked which variations it has. */
  read?: boolean;
  once?: { slot: Slot; section: number; at: number; end: number; begun: boolean };
  next?: { slot: Slot; at: number }; fill?: number;
  rec: "" | "over" | "instead";
  asks: Ask[];
};
type Around = { project: () => Project; music: Session; hands: Hands; hold: () => Hold | undefined; mount: () => void; guests: () => Guest[]; tell: (to: string, m: unknown) => void; means: Map<string, Means>; partName: (id: string) => string; /** Whether the code has a slider for it, so that a hand can turn it while it plays. */ reaches: (to: string) => boolean };
/** Seconds before a change has to be there, so that it can be written and heard in time. */
const AHEAD = 0.45,
  /** And how long somebody may be gone before their part is free. */
  AWAY = 60e3,
  /** How much can be taken back in each variation. */
  DEEDS = 60,
  /** One has to be left for the sections that have none of their own. */
  OWN = 3,
  alike = (a: unknown, b: unknown) => same(a, b) || (a == null && b == null);
export type Writing = ReturnType<typeof writing>;
export function writing(o: Around) {
  let lots = $state<Record<string, Lot>>({}),
    /** The one with the song listens to how it was. What is on trial comes back after it. */
    aside = $state.raw<{ part: string; id?: string; jam: Jam }>(),
    asks = $state.raw<Ask[]>([]),
    many = 0;
  const jam = () => jamOf(o.project().id),
    /** Kept beside the lots, since nobody draws it. */
    slots = new Map<string, Partial<Record<Slot, Record<string, Record<string, any>>>>>(),
    done = new Map<string, Deed[]>(), undone = new Map<string, Deed[]>(),
    plans = new Map<string, Plan[]>(),
    fills = new Map<string, Brief>(),
    /** What was told of each source the last time, and when each value in it was changed and by whom. */
    known = new Map<string, { values: unknown; data: Record<string, any>; rev: number; since: Map<string, [number, string]> }>(),
    sent = new Map<string, { text: string; revs: Map<string, number>; slots: Map<Slot, string> }>(),
    last = new Map<string, number>(),
    gone = new Map<string, number>(),
    taking = new Map<string, Take>();
  type Take = { slot: Slot; source: string; how: "over" | "instead"; deed: Deed; old: Set<string>; from: number; downs: Map<string, { at: number; up: number; force: number; cycle: number }>; wiped: number };
  const graph = () => { const h = o.hold(); return h && !h.detached ? h.graph : undefined; };
  const lot = (id: string): Lot => (lots[id] ??= { id, name: o.partName(id), may: { play: true, write: true, sound: true, record: true }, locked: [], shut: false, owner: "", ownerName: "", shared: [], on: "A", slots: ["A"], rec: "", asks: [] });
  const list = <T>(m: Map<string, T[]>, id: string): T[] => m.get(id) ?? (m.set(id, []), m.get(id)!),
    /** What can be taken back belongs to the variation it was done in. */
    deeds = (m: Map<string, Deed[]>, part: string, slot = lot(part).on) => list(m, part + " " + slot),
    fresh = (part: string) => { for (const s of SLOTS) done.delete(part + " " + s), undone.delete(part + " " + s); };

  // --- what a part is made of ------------------------------------------------------------
  const nodesOf = (part: string): string[] => { const m = o.means.get(part); return m?.drums?.map((n) => n.id) ?? (m?.node ? [m.node.id] : []); };
  function sources(p: Patch, part: string): { n: Node; voice: Node }[] {
    const out: { n: Node; voice: Node }[] = [];
    for (const id of nodesOf(part)) for (const n of sourcesOf(p, id)) if (!out.some((k) => k.n.id === n.id)) out.push({ n, voice: find(p, id)! });
    return out;
  }
  /** What a source holds now. Whatever is new in it has come from somewhere else. */
  function look(n: Node, by = "") {
    const old = known.get(n.id);
    if (old?.values === n.values) return old;
    const data = told(n.type, n.values),
      list = old ? between(old.data, data) : [],
      now = { values: n.values, data, rev: old ? old.rev + +(list.length > 0) : 1, since: old?.since ?? new Map<string, [number, string]>() };
    for (const [k, a] of list) now.since.set(k + "@" + a, [now.rev, by]);
    known.set(n.id, now);
    return now;
  }
  // --- variations, and the sections that have one of their own -----------------------------
  /** What a variation in the patch plays, as it is told. */
  const worn = new WeakMap<object, { values: unknown; data: Record<string, any> }>();
  function inside(n: Node, slot: Slot): Record<string, any> | undefined {
    const is = n.phrases?.is[slot];
    if (!is) return;
    let w = worn.get(is);
    if (w?.values !== n.values) worn.set(is, (w = { values: n.values, data: told(n.type, wearing(n.type, n.values, is)) }));
    return w!.data;
  }
  /** What one of the variations of a part plays, wherever it is: in the module, in one of the sections, or only here. */
  const dataOf = (part: string, slot: Slot, n: Node): Record<string, any> | undefined => (slot === lot(part).on ? look(n).data : (inside(n, slot) ?? slots.get(part)?.[slot]?.[n.id]));
  const phrased = (p: Patch, part: string) => sources(p, part).map((k) => k.n).filter((n) => open.includes(n.type));
  /** Which variation is heard in a section. */
  const letter = (p: Patch, part: string, section: number): Slot => { for (const n of phrased(p, part)) { const s = n.phrases?.of[section]; if (s && n.phrases!.is[s]) return s; } return lot(part).on; };
  /** The patch knows of variations that nobody here has made: they were kept another day. */
  function letters(l: Lot, p: Patch) {
    const has = new Set(phrased(p, l.id).flatMap((n) => Object.keys(n.phrases?.is ?? {}) as Slot[]));
    if (!l.read) { l.read = true; if (has.size) (l.on = SLOTS.find((s) => !has.has(s)) ?? "A"), (l.slots = [l.on]); }
    if ([...has].some((s) => !l.slots.includes(s))) l.slots = SLOTS.filter((s) => l.slots.includes(s) || has.has(s));
  }
  const mapped = (p: Patch, part: string, slot: Slot) => phrased(p, part).some((n) => !!n.phrases?.is[slot]);
  /** The sections that somebody means, or nothing when the song has another form by now. */
  const meant = (p: Patch, [i, how, name]: To) => (p.sections[i]?.name !== name ? undefined : how === "here" ? [i] : p.sections.flatMap((s, k) => (s.name === name ? [k] : [])));
  /** These sections have this variation from now on. Sections that have none play what the module itself has. */
  function assign(part: string, sections: number[], slot: Slot, at?: number, like: Slot = slot, sure = false): Step[] {
    const p = graph(), l = lot(part), out: Step[] = [];
    if (!p) return out;
    for (const n of phrased(p, part)) {
      if (!sure && (n.lock || shared(l, p, n))) continue;
      const old = n.phrases, data = dataOf(part, like, n), to = slot === l.on ? "" : slot,
        of = p.sections.map((_, i) => (sections.includes(i) ? to : old?.is[old.of[i] as Slot] ? old.of[i] : "")), list: Change[] = [];
      if (to && !old?.is[to]) { if (!data) continue; list.push(["@" + to, -1, picked(n.type, written(n.type, n.values, between(look(n).data, data)))]); }
      for (const s of Object.keys(old?.is ?? {}) as Slot[]) if (!of.includes(s)) list.push(["@" + s, -1, null]);
      of.forEach((s, i) => s !== (old?.of[i] ?? "") && list.push(["@of", i, s]));
      const w = raw(part, n.id, list, "", at);
      if (w) out.push({ ...w, form: true });
    }
    return out;
  }
  /** The variation that a change in these sections belongs in. One that is heard elsewhere as well is copied first, so that nothing else is changed. */
  function aimed(part: string, to: To): { slot: Slot; steps: Step[] } | string {
    const p = graph(), secs = p && meant(p, to), l = lot(part);
    if (!p || !secs) return "The song has another form now. Choose the section once more.";
    const now = letter(p, part, to[0]), all = secs.every((i) => letter(p, part, i) === now), elsewhere = p.sections.some((_, i) => !secs.includes(i) && letter(p, part, i) === now);
    if (!elsewhere) return { slot: now, steps: all ? [] : assign(part, secs, now) };
    const free = SLOTS.find((s) => !l.slots.includes(s)), own = new Set(p.sections.map((_, i) => letter(p, part, i)).filter((s) => s !== l.on));
    if (!free || own.size >= OWN) return "All four variations are in use. Give this section one that is there, or change it everywhere.";
    const steps = assign(part, secs, free, undefined, now);
    if (!steps.length) return "It cannot be written in.";
    deeds(done, part, free).length = deeds(undone, part, free).length = 0;
    l.slots = SLOTS.filter((s) => s === free || l.slots.includes(s));
    return { slot: free, steps };
  }
  const shared = (l: Lot, p: Patch, n: Node) => !l.shared.includes(n.id) && drives(p, n.id).some((k) => !nodesOf(l.id).includes(k.id));
  const owns = (g: Guest, l: Lot) => !l.shut && !!g.me && l.owner === g.me;
  const can = (g: Guest, l: Lot, what: Right) => (what === "play" ? !l.shut && l.may.play : owns(g, l) && l.may[what]);

  /** What the sound of an instrument can be turned by: itself, what it goes through and its place in the mixer. */
  function knobs(p: Patch, part: string, targets: Map<string, { to: string; name: string; of: string; get: () => number | undefined; set: (u: number) => void; moved?: string }>): Turn[] {
    const m = o.means.get(part),
      out: Turn[] = [],
      way = (m?.drums ?? (m?.node ? [m.node] : [])).flatMap((n) => wayOut(p, n.id));
    for (const n of new Set(way)) for (const a of moduleOf(n).params) {
      const t = targets.get(`node/${n.id}/${a.key}`);
      if (t) out.push({ to: t.to, name: (n.id === m?.node?.id ? "" : title(n) + ": ") + t.name, get: t.get, set: t.set, moved: t.moved, node: n.id, key: a.key, param: a });
    }
    const it = m?.node && caseOf(p, m.node.id);
    // What is on its own panel comes first, and a switch on it is a knob with a few places.
    const front = (it ? turnsIn(it.c) : []).flatMap((to): Turn[] => {
      const t = targets.get(to), d = dialAt(p, it!.g, to);
      if (!d) return [];
      const more = { to, name: (d.n.id === m!.node!.id || d.n.type === "macro" ? "" : title(d.n) + ": ") + d.label, node: d.node, key: d.key, param: d.param };
      return [t ? { ...more, get: t.get, set: t.set, moved: t.moved } : { ...more, get: () => { const n = graph() && find(graph()!, d.node); return n ? turnedTo({ ...d, n }) : undefined; }, set: () => {} }];
    });
    const first = /cutoff|freq|reson|\bq$|attack|decay|sustain|release|tone|drive|amount|room|time|feedback/i;
    return [...front, ...[...out.filter((t) => first.test(t.key ?? "")), ...out.filter((t) => !first.test(t.key ?? ""))].filter((t) => !front.some((f) => f.to === t.to)).slice(0, 12)];
  }
  const moverOf = (p: Patch, t: Turn) => {
    const c = t.node && t.key ? inputs(p, t.node, t.key)[0] : undefined,
      n = c && !c.off && !c.how ? find(p, c.from) : undefined;
    return n?.type === "lfo" && n.values.shape === "draw" && p.cables.filter((k) => k.from === n.id).length === 1 ? n : undefined;
  };
  const world = (p: Patch) => p.nodes.filter((n) => n.type === "vWorld" && !n.off).flatMap((n) => moduleOf(n).inputs.filter((i) => i.port.startsWith("hit_")).map((i) => ({ node: n.id, port: i.port, name: i.label })));
  const screen = (p: Patch) => p.nodes.find((n) => n.type === "screen" && !inputs(p, n.id, "image").length);

  function yours(g: Guest): { it: Omit<Yours, "sources"> & { sources: Omit<Source, "data" | "rev">[] }; all: Node[] } | undefined {
    const p = graph(), part = g.part;
    if (!part) return;
    const l = lot(part),
      mine = owns(g, l),
      from = p ? sources(p, part) : [],
      m = o.means.get(part),
      h = o.hold(),
      w = (p && letters(l, p), h?.where()),
      at = p && w ? section(p, w.at) : 0,
      // An instrument of several is silent when all of it is.
      quiet = p ? nodesOf(part).map((id) => { const t = h!.tracks.find((t) => !t.source && wayOut(p, id).some((n) => n.id === t.channel)); return silent(p, id, { muted: !!t && !!h!.mix["track:" + t.label]?.mute, section: at }); }) : [],
      front: Front | undefined = p && m?.node ? frontOf(p, m.node, m.to ?? []) : undefined;
    return {
      all: from.map((k) => k.n),
      it: {
        part,
        may: Object.fromEntries(rights.map((r) => [r, can(g, l, r)])) as Record<Right, boolean>,
        writer: mine ? "" : l.shut ? "The one who has the song" : l.owner ? l.ownerName : "",
        sources: from.map(({ n, voice }) => {
          const s = sourceFor(p!, n, voice, nodesOf(part));
          return { ...s, also: l.shared.includes(n.id) ? [] : s.also, ...(asks.some((a) => a.part === part && a.source === n.id) ? { asked: true } : {}), ...(jam().extra.some((e) => e.node.id === n.id) ? { took: true } : {}) };
        }),
        knobs: (m?.to ?? []).map((t) => {
          const by = p && moverOf(p, t);
          if (t.mixer) {
            const c = curveIn(o.project().controls, t.mixer), other = jam().drawn?.find((k) => k.to === t.mixer && k.by !== part);
            return { name: t.name.slice(0, 32), ...(l.locked.includes(t.to) ? { locked: true } : {}), ...(other ? { moved: o.partName(other.by) || "Somebody else" } : { draws: true, ...(c ? { curve: { points: [...c.points], bars: c.bars } } : {}) }) };
          }
          return { name: t.name.slice(0, 32), ...(t.moved && !by ? { moved: t.moved } : {}), ...(l.locked.includes(t.to) ? { locked: true } : {}), ...(by ? { curve: { points: by.values.points.slice(0, 16), bars: by.values.bars } } : {}), ...(t.param && turnable(t.param) && !t.moved ? { draws: true } : {}) };
        }),
        silent: quiet.length && quiet.every(Boolean) ? quiet[0] : "",
        where: (g.v ?? 1) < 3 && p && p.sections.length > 1 ? `${p.sections[at]?.name ?? ""} plays. What you write is heard in every section${p.sections.some((_, i) => letter(p, part, i) !== l.on) ? " that has nothing of its own" : ""}.` : "",
        slots: l.slots, on: l.on, ...(l.next ? { next: { ...l.next } } : {}), ...(l.fill ? { fill: l.fill } : {}),
        ...((g.v ?? 1) > 2 && p && p.sections.length > 1 && from.some((k) => open.includes(k.n.type)) ? { form: p.sections.map((s) => ({ name: s.name.slice(0, 24), bars: s.length })), at, of: p.sections.map((_, i) => { const s = letter(p, part, i); return s === l.on ? "" : s; }), ...(l.once ? { once: { ...l.once } } : {}) } : {}),
        undo: deeds(done, part).length, redo: deeds(undone, part).length, rec: l.rec,
        tried: partsIn(jam()).includes(part),
        ...(part === "picture" && p ? { ...(screen(p) ? { scenes: { all: pictures.filter(cinematic), on: screen(p)!.values.scene } } : {}), strikes: world(p).map((s) => s.name) } : {}),
        ...(front ? { front } : {}),
        ...((g.v ?? 1) > 2 && orbitsOf(part).length ? { repeats: true } : {}),
        ...((g.v ?? 1) > 2 && p && m?.node ? (() => { const ear = earOf(p, m.node.id, from); return ear ? { ear } : {}; })() : {}),
        ...(part === "voice" ? { kits: kits(p) } : {}),
      },
    };
  }
  /** Where the sound of a part is mixed. Under the effects lies all of it. */
  function orbitsOf(part: string): number[] {
    const p = graph(), h = o.hold();
    if (!p || !h || h.detached) return [];
    const mine = part === "effects" ? undefined : nodesOf(part).flatMap((id) => wayOut(p, id).map((n) => n.id)), of = h.tracks.filter((t) => !t.source && (!mine || mine.includes(t.channel))).map((t) => "track:" + t.label);
    return o.music.tracks.filter((t) => of.includes(t.id)).map((t) => t.orbit);
  }
  const kits = (p?: Patch) => (p?.nodes ?? []).filter((n) => n.type === "pads" && !n.off).map((n) => ({ id: n.id, name: title(n).slice(0, 32), free: n.values.kit.pads.filter((k: any) => !k.sound).length }));
  const section = (p: Patch, at: number) => { const all = p.sections.reduce((n, s) => n + s.length, 0); let t = ((at % all) + all) % all, i = 0; while (i < p.sections.length - 1 && t >= p.sections[i].length) t -= p.sections[i++].length; return i; };
  /** Everybody who writes hears of what is new in their own part, and of nobody else's. */
  function tellAll() {
    for (const g of o.guests()) {
      if ((g.v ?? 1) < 2 || g.waits) continue;
      const y = yours(g), was = sent.get(g.id);
      if (!y) { if (was) sent.delete(g.id); continue; }
      const text = JSON.stringify(y.it), here = y.all.map((n) => [n, look(n)] as const);
      if (!was || was.text !== text) {
        o.tell(g.id, { yours: { ...y.it, sources: y.it.sources.map((s, i) => (was?.revs.get(s.id) === here[i][1].rev ? s : { ...s, rev: here[i][1].rev, data: here[i][1].data })) } });
        sent.set(g.id, { text, revs: new Map(here.map(([n, k]) => [n.id, k.rev])), slots: was?.slots ?? new Map() });
      } else for (const [n, k] of here) {
        const rev = was.revs.get(n.id)!;
        if (rev === k.rev) continue;
        was.revs.set(n.id, k.rev);
        o.tell(g.id, { more: [n.id, k.rev, [...k.since].filter(([, [r]]) => r > rev).map(([a]): Change => { const cut = a.indexOf("@"), key = a.slice(0, cut), at = a.slice(cut + 1), i = at.includes("|") ? at : +at; return [key, i, i === -1 ? k.data[key] : (k.data[key]?.[i] ?? null)]; })] });
      }
      // What a section has of its own is heard, so it is told without being asked for.
      const p = graph(), told_ = sent.get(g.id)!.slots;
      if (!y.it.of) continue;
      for (const s of new Set(y.it.of)) if (s) {
        const m = [s, phrase(p!, g.part, s), deeds(done, g.part, s).length, deeds(undone, g.part, s).length, 1], now = JSON.stringify(m);
        if (told_.get(s) !== now) told_.set(s, now), o.tell(g.id, { slot: m });
      }
    }
  }

  // --- writing ---------------------------------------------------------------------------
  /** As it stands in the patch, whatever it is. */
  function raw(part: string, source: string, changes: Change[], by = "", at?: number): Step | undefined {
    unhear();
    const h = o.hold(), n = graph() && find(graph()!, source);
    if (!h || !n || !changes.length) return;
    const before = changes.map(([k, a]): Change => [k, a, readIn(n, k, a) as Value]);
    // A variation that no section has any more is still there to be looked at.
    for (const [k, , to] of changes) if (k[0] === "@" && k.length === 2 && !to) { const s = k[1] as Slot, d = inside(n, s); if (d) slots.set(part, { ...slots.get(part), [s]: { ...slots.get(part)?.[s], [source]: d } }); }
    setJam(o.project().id, marked(jam(), n, part, changes));
    look(n);
    h.outside((p) => wrote(p, source, changes), at);
    look(find(h.graph, source)!, by);
    return { source, before, after: changes };
  }
  /** What stands at an address of a variation. */
  function stands(part: string, slot: Slot, n: Node, key: string, at: number | string): Value {
    if (!open.includes(n.type) || slot === lot(part).on || !inPhrase(n.type, key)) return read(n.type, n.values, key, at);
    if (n.phrases?.is[slot]) return readIn(n, `@${slot}/${key}`, at) as Value;
    const d = slots.get(part)?.[slot]?.[n.id];
    return d && there(d, [key, at, null])[2];
  }
  /** Write in a variation, wherever it is. */
  function write(part: string, source: string, changes: Change[], by = "", at?: number, slot = lot(part).on): Step | undefined {
    unhear();
    const p = graph(), n = p && find(p, source);
    if (!n || !changes.length) return;
    // A fill is gone in a moment, and nobody wants to go back to it.
    const before = changes.map(([k, a]): Change => [k, a, beneath(part, slot, source, k, a, stands(part, slot, n, k, a))]),
      on = slot === lot(part).on || !open.includes(n.type), own = !!n.phrases?.is[slot] && phrasable(n.type),
      list = changes.flatMap(([k, a, v]): Change[] => (!inPhrase(n.type, k) ? [[k, a, v]] : [...(on ? [[k, a, v] as Change] : []), ...(own ? [[`@${slot}/${k}`, a, v] as Change] : [])]));
    if (list.length) raw(part, source, list, by, at);
    if (!on && !own) { const all = slots.get(part)?.[slot], d = all?.[source]; if (!d) return; all![source] = after(d, changes.map(([k, a, v]): Change => [k, a, v ?? null])); }
    return { source, before, after: changes };
  }
  /** One more thing that can be taken back, in the variation it was done in. What changed nothing is none. */
  function did(part: string, deed: Deed, slot = lot(part).on) {
    if (!deed.extra && !deed.curve && !deed.steps.some((s) => s.after.some((c, i) => !alike(c[2], s.before[i]?.[2])))) return;
    const l = deeds(done, part, slot);
    l.push(deed);
    if (l.length > DEEDS) l.shift();
    deeds(undone, part, slot).length = 0;
  }
  const ONCE = " once",
    /** What only waits never begins. */
    waitless = (part: string) => { for (const k of [part, part + ONCE]) if (!fills.get(k)?.begun) unfill(k); };
  /** What stands under a fill, where the fill is still what is there. */
  function beneath(part: string, slot: Slot, source: string, key: string, at: number | string, now: Value): Value {
    const f = fills.get(part);
    if (f?.begun && f.slot === slot) for (const s of f.steps) if (s.source === source) { const i = s.after.findIndex((c) => c[0] === key && c[1] === at); if (i >= 0 && alike(s.after[i][2], now)) return s.before[i][2]; }
    return now;
  }
  /** What has begun goes back, and what has not never begins. */
  function unfill(name: string, at?: number) {
    const f = fills.get(name), part = name.replace(ONCE, "");
    if (!f) return;
    fills.delete(name);
    lot(part)[f.section === undefined ? "fill" : "once"] = undefined;
    if (f.begun) back(part, { steps: f.steps }, false, at, f.slot);
  }
  /** A fill inside something else for a moment ends before it. */
  const unfillAll = (part: string, at?: number) => (unfill(part, at), unfill(part + ONCE, at));
  /** Only what nobody has changed since goes back. */
  function back(part: string, deed: Deed, redo = false, at?: number, slot = lot(part).on) {
    const h = o.hold();
    if (!h) return;
    if (deed.curve) { const c = deed.curve; if (sameCurve(curveIn(o.project().controls, c.to), redo ? c.before : c.after)) draws(part, c.to, redo ? c.after : c.before); }
    if (redo && deed.extra) plug(deed.extra);
    for (const s of redo ? deed.steps : [...deed.steps].reverse()) {
      const n = graph() && find(graph()!, s.source);
      if (!n) continue;
      const [from, to] = redo ? [s.before, s.after] : [s.after, s.before];
      if (s.form) raw(part, s.source, to.filter((_, i) => sameAt(from[i][0], readIn(n, from[i][0], from[i][1]), from[i][2])), "", at);
      else write(part, s.source, to.filter((_, i) => alike(stands(part, slot, n, from[i][0], from[i][1]), from[i][2])), "", at, slot);
    }
    if (!redo && deed.extra) unplug(deed.extra.node.id);
  }
  /** A fader or an effect of the mixer follows a curve, or stands still again. */
  function draws(part: string, to: string, now?: Curve) {
    unhear();
    const pr = o.project(), was = curveIn(pr.controls, to), plain = (c?: Curve) => c && { points: [...c.points], bars: c.bars };
    setJam(pr.id, drew(jam(), part, to, plain(was), plain(now)));
    const next = withCurve($state.snapshot(pr.controls) as Project["controls"], to, plain(now));
    next.curves ? (pr.controls.curves = next.curves) : delete pr.controls.curves;
  }
  function plug(e: Extra, at?: number) {
    unhear();
    const h = o.hold();
    if (!h) return;
    setJam(o.project().id, { ...jam(), extra: [...jam().extra, e] });
    h.outside((p) => plugged(p, e), at);
  }
  function unplug(id: string) {
    const e = jam().extra.find((k) => k.node.id === id);
    if (!e) return;
    setJam(o.project().id, { ...jam(), extra: jam().extra.filter((k) => k !== e) });
    o.hold()?.outside((p) => unplugged(p, e));
  }

  /** What a part is called when there is no room to ask. */
  const named = (p: Patch | undefined, id: string) => { const n = p && find(p, id.replace("play/", "")); return n ? (caseOf(p, n.id)?.g.name ?? title(n)) : ({ "play/drums": "Drums", mixer: "The mixer", effects: "Effects", sound: "The sound", picture: "The picture", voice: "Your voice" }[id] ?? "A part that is gone"); };

  // --- time ------------------------------------------------------------------------------
  const playing = () => clock.status === "Playing",
    cps = () => repl?.scheduler?.cps || 0.5,
    /** How far the clock is ahead of the place in the song. */
    shift = () => { const w = o.hold()?.where(), c = Math.max(0, cycleDue()); return w ? Math.round((c - w.at) * 96) / 96 : 0; };
  /** When the phrase of this part begins again, by the clock. */
  function turnOf(part: string, bars?: number): number {
    const p = graph(), c = Math.max(0, cycleDue()), s = shift(),
      long = bars ?? Math.max(1 / 64, ...(p ? sources(p, part) : []).filter((k) => open.includes(k.n.type)).map((k) => longest(k.n.type, look(k.n).data)));
    return Math.ceil((c - s + AHEAD * 1.25 * cps()) / long - 1e-6) * long + s;
  }
  function plan(part: string, one: Plan) {
    plans.set(part, [...list(plans, part).filter((k) => k.at !== one.at), one].sort((a, b) => a.at - b.at));
  }
  /** When a section begins the next time, by the clock: the first of these. */
  function sectionOf(sections: number[]): { section: number; at: number; end: number } | undefined {
    const p = graph();
    if (!p) return;
    const c = Math.max(0, cycleDue()), s = shift(), all = p.sections.reduce((n, k) => n + k.length, 0), from = c - s + AHEAD * 1.25 * cps();
    return sections.filter((i) => p.sections[i]).map((i) => { const start = p.sections.slice(0, i).reduce((n, k) => n + k.length, 0), at = Math.ceil((from - start) / all - 1e-6) * all + start + s; return { section: i, at, end: at + p.sections[i].length }; }).sort((a, b) => a.at - b.at)[0];
  }
  /** What a variation plays in every source, without the fill that is heard just now. */
  const phrase = (p: Patch, part: string, slot = lot(part).on) => Object.fromEntries(phrased(p, part).flatMap((n) => { const d = dataOf(part, slot, n); return d ? [[n.id, settled(part, slot, n.id, d)]] : []; }));
  const settled = (part: string, slot: Slot, id: string, d: Record<string, any>) => { const f = fills.get(part); return f?.begun && f.slot === slot ? after(d, f.steps.filter((s) => s.source === id).flatMap((s) => s.after.map(([a, i]): Change => [a, i, beneath(part, slot, id, a, i, there(d, [a, i, null])[2]) ?? null]))) : d; };
  function change(part: string, slot: Slot, at?: number) {
    const p = graph(), l = lot(part), mine = slots.get(part) ?? {};
    if (!p || l.on === slot) return;
    mine[l.on] = phrase(p, part);
    unfill(part, at);
    const to = phrase(graph()!, part, slot);
    slots.set(part, mine);
    for (const n of phrased(graph()!, part)) if (to[n.id] && !shared(l, p, n) && !n.lock) raw(part, n.id, between(look(n).data, to[n.id]), "", at);
    l.on = slot;
    // A section that had it as its own shares it with the rest now.
    const own = p.sections.flatMap((_, i) => (phrased(p, part).some((n) => n.phrases?.of[i] === slot) ? [i] : []));
    if (own.length) assign(part, own, slot, at);
  }
  /** The section that is heard, and when it ends by the clock. */
  function nowIn() {
    const p = graph(), w = o.hold()?.where();
    if (!p || !w) return;
    const i = section(p, w.at), all = p.sections.reduce((n, k) => n + k.length, 0), start = p.sections.slice(0, i).reduce((n, k) => n + k.length, 0);
    return { section: i, end: Math.floor((w.at - start) / all + 1e-6) * all + start + p.sections[i].length + shift() };
  }
  let went: { c: number; shift: number } | undefined;
  /** Called all the time: what is due is done a little before it is heard. */
  function tick() {
    const c = playing() ? cycleDue() : undefined,
      // While it is paused everything waits. When it has stopped there is nothing to wait for.
      over = clock.status === "Stopped",
      s = c === undefined ? 0 : shift(),
      // The clock has begun again, or the song goes on from another place.
      moved = c !== undefined && !!went && (c < went.c - 0.5 || Math.abs(s - went.shift) > 0.02);
    if (c !== undefined) went = { c, shift: s }; else if (over) went = undefined;
    const due = (at: number) => over || (c !== undefined && c >= at - AHEAD * cps());
    for (const [name, f] of [...fills]) {
      const l = lot(name.replace(ONCE, "")), here = f.section !== undefined && moved ? nowIn() : undefined;
      // A bar that is no longer where the song is has nothing to fill. Inside the same section it goes on.
      if ((moved && f.begun && (here === undefined || here.section !== f.section)) || (over && !f.begun)) { unfill(name), tellAll(); continue; }
      if (moved && f.section !== undefined) { const k = f.begun ? { at: f.at, end: here!.end } : sectionOf([f.section]); if (k) (f.at = k.at), (f.end = k.end), (l.once = { ...l.once!, at: k.at, end: k.end }); }
      else if (moved) (f.at = turnOf(l.id, 1)), (f.end = l.fill = f.at + 1);
      if (!f.begun && due(f.at)) { f.begun = true, (f.steps = f.do(f)); if (l.once && f.section !== undefined) l.once = { ...l.once, begun: true }; tellAll(); }
      if (f.begun && due(f.end)) unfill(name, over ? undefined : f.end), tellAll();
    }
    for (const [part, all] of plans) {
      const l = lot(part);
      if (moved) for (const k of all) if (!k.done) { k.at = k.anew(); if (k.slot && l.next) l.next = { ...l.next, at: k.at }; }
      for (const k of all) if (!k.done && due(k.at)) (k.done = true), k.do();
      const leftOver = all.filter((k) => !(k.done && (over || (c !== undefined && c >= k.at))));
      if (leftOver.length !== all.length) {
        plans.set(part, leftOver);
        if (l.next && !leftOver.some((k) => k.slot)) l.next = undefined;
        tellAll();
      }
    }
    if (c === undefined) return;
    for (const [part, t] of taking) if (t.how === "instead") wipe(part, t, c - s);
  }

  // --- recording ---------------------------------------------------------------------------
  const stepsOf = (t: Take) => { const p = graph(), n = p && find(p, t.source); if (!n) return; const d = dataOf(partOf(t), t.slot, n) ?? look(n).data; return { n, d, pace: pace(n.type, d), long: around(n.type, d) }; };
  const partOf = (t: Take) => [...taking].find(([, k]) => k === t)?.[0] ?? "";
  /** Whether what is recorded in is what is heard at a place in the song. */
  const hears = (part: string, t: Take, at: number) => { const p = graph(); return !!p && letter(p, part, section(p, at)) === t.slot; };
  /** What was there is taken away as it is gone past, and what has just been played stays. */
  function wipe(part: string, t: Take, at: number) {
    const s = stepsOf(t);
    if (!s || at - t.wiped < 0.2 * cps()) return;
    const from = t.wiped;
    t.wiped = at;
    if (!hears(part, t, from)) return;
    const out: Change[] = [];
    for (const id of [...t.old]) {
      const cut = id.indexOf("@"), key = id.slice(0, cut), where = id.slice(cut + 1),
        long = s.n.type === "drums" ? s.d.lengths[Math.floor(+where / 16)] : s.long,
        place = s.n.type === "drums" ? +where % 16 : s.n.type === "kept" ? +where.split("|")[0] * 16 : +where.split("|")[0],
        now = (c: number) => (((c * s.pace) % long) + long) % long, a = now(from), b = now(at);
      if (!(b >= a ? place >= a && place < b : place >= a || place < b)) continue;
      t.old.delete(id);
      if (s.n.type === "steps") out.push(...lifted(s.d, +where)); else out.push([key, where.includes("|") ? where : +where, s.n.type === "drums" ? 0 : undefined]);
    }
    const w = out.length ? write(part, t.source, out, "", undefined, t.slot) : undefined;
    if (w) t.deed.steps.push(w);
  }
  function record(g: Guest, part: string, how: "" | "over" | "instead", source: string, slot?: Slot, to?: To): string | void {
    const l = lot(part), t = taking.get(part), p = graph();
    if (t) {
      for (const name of [...t.downs.keys()]) up(part, name);
      taking.delete(part);
      did(part, t.deed, t.slot);
    }
    l.rec = "";
    if (!how || !p) return;
    const n = find(p, source);
    if (!n || !["steps", "kept", "drums", "pads"].includes(n.type) || !writable(g, l, p, n) || !can(g, l, "record")) return;
    const aim = to ? aimed(part, to) : { slot: slot ?? l.on, steps: [] };
    if (typeof aim === "string") return aim;
    const d = dataOf(part, aim.slot, find(graph()!, source)!);
    if (!d) return `${aim.slot} is not there any more.`;
    const
      old = how === "instead" ? (n.type === "steps" ? d.notes.flatMap((v: any, i: number) => (i < d.length && v !== null && !held(d)[i] ? ["notes@" + i] : [])) : n.type === "drums" ? d.rows.flatMap((v: number, i: number) => (v ? ["rows@" + i] : [])) : Object.keys(d[n.type === "pads" ? "kit.hits" : "notes"]).map((k) => (n.type === "pads" ? "kit.hits@" : "notes@") + k)) : [];
    l.rec = how;
    taking.set(part, { slot: aim.slot, source, how, deed: { steps: aim.steps }, old: new Set(old), from: cycleDue(), downs: new Map(), wiped: cycleDue() - shift() });
  }
  /** A note that somebody plays, in so many seconds from now. */
  function down(g: Guest, part: string, name: string, pad: number, note: number | undefined, force: number, after: number) {
    const t = taking.get(part), s = t && stepsOf(t);
    if (!t || !s || !playing() || !owns(g, lot(part))) return;
    const cycle = Math.max(0, cycleDue() + after * cps()),
      at = cycle - shift();
    if (!hears(part, t, at)) return;
    if (s.n.type === "drums") {
      if (pad > 4) return;
      const i = pad * 16 + (Math.round(stepAt("drums", s.d, at, pad)) % s.d.lengths[pad]);
      t.old.delete("rows@" + i);
      // It has just been heard. In the pattern it is heard the next time.
      setTimeout(() => { const w = taking.get(part) === t || deeds(done, part, t.slot).includes(t.deed) ? write(part, t.source, [["rows", i, +force.toFixed(2)]], g.me, undefined, t.slot) : undefined; if (w) t.deed.steps.push(w), tellAll(); }, after * 1000 + 220);
      return;
    }
    const scale = modes[graph()!.key.mode].length;
    let up = pad;
    if (s.n.type === "steps") { up -= s.d.register * scale; while (up < 0) up += scale; while (up > 12) up -= scale; }
    else if (s.n.type === "kept" && s.n.values.steps !== "scale") up = note === undefined ? pad : s.n.values.steps === "pitch" ? note : note - 48;
    t.downs.set(name, { at, up, force, cycle });
  }
  function up(part: string, name: string) {
    const t = taking.get(part), k = t?.downs.get(name), s = t && stepsOf(t);
    if (!t || !k || !s) return;
    t.downs.delete(name);
    const long = Math.max(0, cycleDue() - k.cycle) * s.pace,
      fine = (v: number) => +v.toFixed(3);
    let list: Change[];
    if (s.n.type === "steps") {
      const at = Math.round((((k.at * s.pace) % s.long) + s.long) % s.long) % s.long;
      t.old.delete("notes@" + at);
      list = laid(s.d, at, k.up, Math.max(1, Math.round(long)), +k.force.toFixed(2), !t.old.has("notes@" + at) && s.d.notes[at] !== null);
      for (let i = at + 1; i < at + Math.round(long); i++) t.old.delete("notes@" + i);
    } else {
      const at = (((Math.round(k.at * s.pace * 4) / 4) % s.long) + s.long) % s.long;
      list = s.n.type === "pads" ? [["kit.hits", `${fine(at)}|${k.up}|0`, [fine(k.force), fine(Math.max(0.5, long))]]] : [["notes", `${+(at / 16).toFixed(4)}|${k.up}`, [fine(Math.max(1 / 32, long / 16)), fine(k.force)]]];
    }
    const w = write(part, t.source, list, "", undefined, t.slot);
    if (w) t.deed.steps.push(w), tellAll();
  }

  // --- what they wish ----------------------------------------------------------------------
  const writable = (g: Guest, l: Lot, p: Patch, n: Node) => can(g, l, "write") && open.includes(n.type) && !n.lock && !shared(l, p, n) && sources(p, l.id).some((k) => k.n.id === n.id);
  const SHUT = "What that would change is locked now, or belongs to somebody else.",
    /** Whether everything that it touched is still open to them. A curve or a picture is no phrase, and is asked for in another way. */
    mayGo = (g: Guest, l: Lot, p: Patch | undefined, d: Deed) => d.steps.every((s) => { const n = p && find(p, s.source); return !n || (open.includes(n.type) ? writable(g, l, p!, n) : can(g, l, "sound") && !n.lock); });
  /** A variation that does not play is only looked after here, and nothing of it is in the patch. */
  const show = (g: Guest, part: string, slot: Slot) => { const p = graph(); o.tell(g.id, { slot: [slot, p ? phrase(p, part, slot) : {}, deeds(done, part, slot).length, deeds(undone, part, slot).length] }); };
  const there = (d: Record<string, any>, [k, a]: Change): Change => [k, a, a === -1 ? d[k] : (d[k]?.[a] ?? null)];
  const why = (g: Guest, l: Lot, p: Patch | undefined, n?: Node) => (!p ? "The song is not a patch just now." : !n ? "It is not there any more." : !owns(g, l) ? "Somebody else writes this part now." : !l.may.write ? "This part is locked for writing." : n.lock ? "It is locked in the patch." : shared(l, p, n) ? "Other instruments play the same notes. Ask first." : "It cannot be written in.");
  function heard(g: Guest, s: Wish) {
    if (s.is === "hi") {
      g.v = s.v;
      g.me = s.me;
      gone.delete(s.me);
      for (const l of Object.values(lots)) if (l.owner === s.me) l.ownerName = g.name;
      sent.delete(g.id);
      return;
    }
    if (!("part" in s) || s.part !== g.part) return;
    // Whoever writes does it in what is on trial, and not in how it was.
    if (["do", "act", "rec", "ask", "curve", "scene"].includes(s.is) || (s.is === "slot" && s.how !== "show")) unhear();
    const l = lot(s.part), p = graph();
    if (p) letters(l, p);
    // The same thing once more, after a while without a net.
    if ("n" in s) {
      if (s.n <= (last.get(g.me ?? g.id) ?? 0)) return void o.tell(g.id, { did: [s.n, "", 0] });
      last.set(g.me ?? g.id, s.n);
    }
    const no = (text: string, source = "") => o.tell(g.id, { did: ["n" in s ? s.n : 0, source, known.get(source)?.rev ?? 0, text] });
    g.busy++;
    if (s.is === "do") {
      const n = p && find(p, s.source);
      if (!p || !n || !writable(g, l, p, n)) return no(why(g, l, p, n), s.source);
      const fit = s.list.map((c) => allowed(n.type, c));
      if (fit.some((c) => !c)) return no("That does not fit here.", s.source);
      const aim = s.to ? aimed(s.part, s.to) : { slot: s.slot ?? l.on, steps: [] as Step[] };
      if (typeof aim === "string") return tellAll(), no(aim, s.source);
      const { slot } = aim;
      if (slot !== l.on) {
        const step = write(s.part, n.id, fit as Change[], g.me, undefined, slot);
        did(s.part, { steps: [...aim.steps, ...(step ? [step] : [])] }, slot);
        // Which variation it was is told first, so that what they see goes straight from their own to what is there.
        if (s.to) tellAll();
        o.tell(g.id, { did: [s.n, n.id, 0] });
        return s.to ? undefined : mapped(p, s.part, slot) ? tellAll() : show(g, s.part, slot);
      }
      const k = look(n), fine: Change[] = [], late: Change[] = [];
      for (const c of fit as Change[]) {
        const at = k.since.get(c[0] + "@" + c[1]);
        if (at && at[0] > s.rev && at[1] !== g.me) late.push([c[0], c[1], read(n.type, n.values, c[0], c[1]) ?? null]); else fine.push(c);
      }
      const step = write(s.part, n.id, fine, g.me);
      if (step || aim.steps.length) did(s.part, { steps: [...aim.steps, ...(step ? [step] : [])] });
      const now = look(find(graph()!, n.id)!);
      if (s.to) tellAll();
      // They have it themselves already.
      else if (!late.length) sent.get(g.id)?.revs.get(n.id) === k.rev && sent.get(g.id)!.revs.set(n.id, now.rev);
      o.tell(g.id, { did: [s.n, n.id, now.rev, ...(late.length ? ["Somebody changed the same place just before you, and that is what stands.", late] : [])] });
    } else if (s.is === "act") {
      const t = taking.get(s.part);
      if (t) record(g, s.part, "", "");
      if (!can(g, l, "write")) return no(why(g, l, p));
      let slot = s.slot ?? l.on;
      if (s.how === "undo" || s.how === "redo") {
        const from = deeds(s.how === "undo" ? done : undone, s.part, slot), to = deeds(s.how === "undo" ? undone : done, s.part, slot), d = from.at(-1);
        if (d && !mayGo(g, l, p, d)) return no(SHUT);
        from.pop();
        if (d) back(s.part, d, s.how === "redo", undefined, slot), to.push(d);
      } else if (p) {
        const all = sources(p, s.part).filter((k) => writable(g, l, p, k.n) && (!s.source || k.n.id === s.source));
        if (!all.length) return no(why(g, l, p, sources(p, s.part)[0]?.n));
        if (s.how === "fill") {
          if (fills.has(s.part)) return no("One fill at a time.");
          if (!playing()) return no("A fill is for when the song plays.");
          const at = turnOf(s.part, 1);
          l.fill = at + 1;
          fills.set(s.part, { at, end: at + 1, begun: false, slot: l.on, steps: [], do: (f) => {
            // It goes into what is heard in that bar.
            f.slot = letter(graph()!, s.part, section(graph()!, f.at - shift()));
            return all.flatMap((k) => { const p = graph(), n = p && find(p, k.n.id), d = n && dataOf(s.part, f.slot, n), w = d && !n.lock && !shared(l, p!, n) ? write(s.part, n.id, filled(n.type, d), "", f.at, f.slot) : undefined; return w ? [w] : []; });
          } });
        } else {
          const was = clean(p, jam(), s.part), secs = s.to && meant(p, s.to), old = secs && secs.map((i) => phrased(was, s.part).map((n) => n.phrases?.of[i]).find((v) => v) || l.on);
          if (s.to && s.how === "back" && secs && old!.some((v, k) => v !== letter(p, s.part, secs[k]))) {
            // The section has what it had before anybody gave it something of its own.
            slot = old![0];
            did(s.part, { steps: secs.flatMap((i, k) => assign(s.part, [i], old![k])) }, slot);
          } else {
            const aim = s.to ? aimed(s.part, s.to) : { slot, steps: [] as Step[] };
            if (typeof aim === "string") return tellAll(), no(aim);
            slot = aim.slot;
            const deed: Deed = { steps: [...aim.steps] };
            for (const k of all) {
              const n = find(graph()!, k.n.id)!, d = dataOf(s.part, slot, n), first = find(was, n.id) ?? n;
              if (!d) continue;
              const c = s.how === "vary" ? varied(n.type, d, s.much) : s.how === "clear" ? emptied(n.type, d) : between(d, inside(first, slot) ?? told(n.type, first.values)),
                w = write(s.part, n.id, c, "", undefined, slot);
              if (w) deed.steps.push(w);
            }
            did(s.part, deed, slot);
          }
        }
      }
      if (s.to) tellAll();
      o.tell(g.id, { did: [s.n, "", 0] });
      if (slot !== l.on && graph() && !mapped(graph()!, s.part, slot)) show(g, s.part, slot);
    } else if (s.is === "slot") {
      if (!p || !can(g, l, "write")) return no(why(g, l, p));
      if (s.how === "show") show(g, s.part, s.slot);
      else if (s.how === "copy") {
        // Which one is copied is said by the telephone. Older ones mean the one that plays.
        const from = s.from ?? l.on, it = phrase(p, s.part, from);
        if (!l.slots.includes(from) || !Object.keys(it).length) return no(`${from} is not there any more.`);
        if (l.slots.includes(s.slot)) return show(g, s.part, s.slot), no(`There is something in ${s.slot} already.`);
        slots.set(s.part, { ...slots.get(s.part), [s.slot]: { ...it } });
        deeds(done, s.part, s.slot).length = deeds(undone, s.part, s.slot).length = 0;
        l.slots = SLOTS.filter((k) => k === s.slot || l.slots.includes(k));
        show(g, s.part, s.slot);
      } else if (!l.slots.includes(s.slot)) return no("There is nothing there yet.");
      else if (s.how === "place" || s.how === "once") {
        const secs = s.to && meant(p, s.to);
        if (!secs) return no("The song has another form now. Choose the section once more.");
        if (!phrased(p, s.part).some((n) => writable(g, l, p, n))) return no(why(g, l, p, phrased(p, s.part)[0]));
        if (s.how === "place") did(s.part, { steps: assign(s.part, secs, s.slot) }, s.slot);
        else {
          if (!playing()) return no("That is for when the song plays.");
          const k = sectionOf(secs.filter((i) => letter(p, s.part, i) !== s.slot));
          if (!k) return no(`${s.slot} plays there already.`);
          unfill(s.part + ONCE);
          l.once = { slot: s.slot, ...k, begun: false };
          fills.set(s.part + ONCE, { ...k, begun: false, slot: s.slot, steps: [], do: (f) => assign(s.part, [f.section!], s.slot, playing() ? f.at : undefined) });
        }
      } else {
        plans.set(s.part, list(plans, s.part).filter((k) => !k.slot || k.done));
        l.next = undefined;
        unfill(s.part + ONCE);
        if (s.slot === l.on) void 0;
        else if (s.how === "now" || !playing()) change(s.part, s.slot);
        else {
          const at = turnOf(s.part);
          l.next = { slot: s.slot, at };
          const one: Plan = { at, slot: s.slot, anew: () => turnOf(s.part), do: () => change(s.part, s.slot, playing() ? one.at : undefined) };
          plan(s.part, one);
        }
      }
      if (s.to) tellAll();
      o.tell(g.id, { did: [s.n, "", 0] });
    } else if (s.is === "rec") {
      const said = record(g, s.part, s.how, s.source, s.slot, s.to);
      if (said) return tellAll(), no(said);
    }
    else if (s.is === "ask") {
      const n = p && find(p, s.source);
      if (!p || !n || !owns(g, l) || !sources(p, s.part).some((k) => k.n.id === n.id) || asks.some((a) => a.part === s.part && a.source === n.id)) return;
      if (s.how === "catch" ? open.includes(n.type) : !shared(l, p, n)) return;
      const also = drives(p, n.id).filter((k) => !nodesOf(s.part).includes(k.id)).map(title).join(", ");
      asks = [...asks, { id: ++many, guest: g.id, name: g.name, part: s.part, source: n.id, how: s.how, says: s.how === "share" ? `wants to write in ${title(n)}, which ${also} plays as well.` : s.how === "own" ? `wants a copy of ${title(n)} for ${o.partName(s.part)} alone. ${also} keeps the old one.` : `wants four bars of what ${title(n)} plays now, to write in. ${title(n)} stays in the patch, and is connected again with Revert.` }];
    } else if (s.is === "curve") {
      const t = o.means.get(s.part)?.to?.[s.knob];
      if (t && s.name && s.name !== t.name.slice(0, 32)) return no("The knobs are others now. Try once more.");
      if (t?.mixer && !l.locked.includes(t.to) && can(g, l, "sound")) {
        const now = s.points ? { points: s.points, bars: s.bars } : undefined, was = curveIn(o.project().controls, t.mixer), other = jam().drawn?.find((k) => k.to === t.mixer && k.by !== s.part);
        if (other) return no(`${o.partName(other.by) || "Somebody else"} has drawn for that one.`);
        const before = was && { points: [...was.points], bars: was.bars };
        draws(s.part, t.mixer, now), did(s.part, { steps: [], curve: { to: t.mixer, before, after: now } });
        o.tell(g.id, { did: [s.n, "", 0] });
        return void tellAll();
      }
      if (!p || !t?.node || !t.key || !t.param || l.locked.includes(t.to) || !can(g, l, "sound")) return no("That one cannot be drawn for.");
      const by = moverOf(p, t);
      if (by && s.points) { const w = write(s.part, by.id, [...s.points.map((v, i): Change => ["points", i, v]), ["bars", -1, s.bars]], g.me); if (w) did(s.part, { steps: [w] }); }
      else if (by) {
        // One that was there before belongs to the song, and is only laid flat.
        const e = jam().extra.find((k) => k.node.id === by.id);
        if (e) unplug(by.id); else { const mid = by.values.points.reduce((a: number, b: number) => a + b, 0) / by.values.points.length, w = write(s.part, by.id, by.values.points.map((_: number, i: number): Change => ["points", i, +mid.toFixed(3)])); if (w) did(s.part, { steps: [w] }); }
      } else if (s.points) {
        const e = mover(p, t.node, t.key, s.points, s.bars, s.part);
        if (!e) return no("Something else moves it already.");
        plug(e), did(s.part, { steps: [], extra: e });
      }
      o.tell(g.id, { did: [s.n, "", 0] });
    } else if (s.is === "scene") {
      const n = p && screen(p);
      if (n && can(g, l, "sound") && pictures.filter(cinematic).includes(s.name)) write(s.part, n.id, [["scene", -1, s.name]], g.me);
    } else if (s.is === "hit") {
      const w = p && can(g, l, "play") ? world(p)[s.at] : undefined;
      if (w) o.hold()?.strike(w.node, w.port, 1);
    }
    tellAll();
  }
  const reachable = (t: Turn) => o.reaches(t.to);
  /** Somebody turns a knob. Says whether they may, and remembers where it stood. */
  const turnedAt = new Map<string, number>();
  /** "put" is when it has been written in the patch, since the code has no slider for it: there is nothing more to do. */
  function turns(g: Guest, t: Turn, to: number): boolean | "put" {
    unhear();
    const l = lot(g.part), sure = performance.now() - (turnedAt.get(t.to) ?? -1e9) < 2000;
    // Those with an older page have no name of their own, and can only play along.
    if (l.shut || !l.may.sound || l.locked.includes(t.to) || t.moved || (t.mixer && curveIn(o.project().controls, t.mixer)) || (l.owner && l.owner !== (g.me ?? g.id))) return false;
    turnedAt.set(t.to, performance.now());
    const id = o.project().id, j = jam(), p = graph(), n = p && t.node ? find(p, t.node) : undefined;
    if (n && t.key && p && (t.param?.options || !reachable(t))) {
      const g_ = caseOf(p, n.id)?.g, d = g_ && dialAt(p, g_, t.to);
      if (d) return write(g.part, n.id, [[t.key, -1, valueOf(d, to)]], g.me) ? "put" : false;
      return !!t.param && !t.param.options && !!write(g.part, n.id, [[t.key, -1, +placed(t.param, to).toFixed(5)]], g.me) && "put";
    }
    if (n && t.key) {
      const a = t.param, now = a ? +placed(a, to).toFixed(5) : to;
      setJam(id, marked(j, n, g.part, [[t.key, -1, now]], a ? (a.log ? Math.abs(now) * 0.03 : (a.max! - a.min!) * 0.012) : 0.012, sure));
    } else if (t.mixer) {
      const old = j.turned.find((k) => k.to === t.mixer), stood = t.get(), base = old && (sure || Math.abs((stood ?? 0) - old.now) < 0.006) ? old.base : stood;
      // Back where it was, there is nothing left to decide.
      setJam(id, { ...j, turned: [...j.turned.filter((k) => k !== old), ...(Math.abs((base ?? (t.mixer.startsWith("fx/") ? 0 : 9)) - to) < 0.004 ? [] : [{ by: g.part, to: t.mixer, base, now: to }])] });
    }
    return true;
  }

  // --- the one who has the song ---------------------------------------------------------------
  /** What is outside the patch: faders, effects and the curves they follow. What somebody has turned since stays where it is. */
  function faders(one: Jam, back: boolean) {
    const pr = o.project(), near = (a = 0, b = 0) => Math.abs(a - b) < 0.006;
    for (const t of one.turned) {
      const [track, key] = placeIn(t.to), [from, to] = back ? [t.now, t.base] : [t.base, t.now];
      if (t.to.startsWith("mix/")) { const m = pr.mix[track]; if (m && to !== undefined && (from === undefined || near(m.volume / 100, from))) m.volume = Math.round(to * 100); }
      else { const f = (pr.controls.fx[track] ??= {}) as Record<string, number>; if (near(f[key], from)) to === undefined ? delete f[key] : (f[key] = to); }
    }
    for (const t of one.drawn ?? []) if (sameCurve(curveIn(pr.controls, t.to), back ? t.now : t.base)) { const next = withCurve($state.snapshot(pr.controls) as Project["controls"], t.to, back ? t.base : t.now); next.curves ? (pr.controls.curves = next.curves) : delete pr.controls.curves; }
  }
  const items = (part: string): Item[] => itemsOf(o.hold()?.graph ?? o.project().patch, jam(), part, (to) => o.means.get(part)?.to?.find((t) => t.mixer === to)?.name),
    /** All that a part has on trial, or one thing of it. */
    these = (part: string, id?: string): Jam | undefined => (id === undefined ? ofPart(jam(), part) : items(part).find((k) => k.id === id)?.jam);
  /** Listen to it as it was. Nothing is decided by that, and it ends by itself as soon as anybody writes. */
  function hear(part: string, id?: string) {
    const again_ = aside?.part === part && aside.id === id;
    unhear();
    const h = o.hold();
    if (again_ || !h || h.detached) return;
    unfillAll(part);
    const one = these(part, id);
    if (!one) return;
    faders(one, true), h.outside((p) => clean(p, one));
    aside = { part, id, jam: one };
    tellAll();
  }
  function unhear() {
    const was = aside;
    if (!was) return;
    aside = undefined;
    faders(was.jam, false);
    const h = o.hold();
    if (h && !h.detached) h.outside((p) => resumed(p, was.jam));
    tellAll();
  }
  function giveBack(part: string, id?: string) {
    unhear();
    const h = o.hold(), one = these(part, id);
    if (!one) return;
    if (h && !h.detached) {
      // A variation that no section has any more can still be looked at by the one who made it.
      if (id !== undefined) for (const [source, l] of Object.entries(one.marks)) for (const m of l) { const s = m.key[1] as Slot, n = m.key[0] === "@" && m.key.length === 2 && !m.base ? find(h.graph, source) : undefined, d = n && inside(n, s); if (d) slots.set(part, { ...slots.get(part), [s]: { ...slots.get(part)?.[s], [source]: d } }); }
      h.outside((p) => clean(p, one));
    }
    faders(one, true);
    setJam(o.project().id, beyond(jam(), one));
    id === undefined ? forget(part) : fresh(part);
  }
  /** What could be taken back, what waits and what is recorded: all of it is about something that is over. */
  function forget(part: string) {
    fresh(part), plans.delete(part), taking.delete(part), fills.delete(part), fills.delete(part + ONCE);
    slots.delete(part);
    const l = lots[part];
    if (l) Object.assign(l, { next: undefined, fill: undefined, once: undefined, rec: "", on: "A", slots: ["A"], read: false });
    asks = asks.filter((a) => a.part !== part);
  }
  const here = (sound: string) => own.names.includes(sound) || own.lent.includes(sound);
  /** It is the song's from now on. Says why, when it cannot be: then nothing has been kept. */
  async function keep(part: string, id?: string): Promise<string | undefined> {
    unhear();
    // A fill that is heard just now is not what they keep.
    unfillAll(part);
    const h = o.hold(), one = these(part, id), song = o.project().id;
    if (!one) return;
    if (soundsOf(one).some((s) => !here(s))) return "A recording that it needs is gone, and without it a pad would be silent. It can be recorded once more, or taken back.";
    if (h && !h.detached) {
      const without_ = clean(h.graph, beyond(jam(), one)), needed = new Set([...soundsOf(one), ...without_.nodes.flatMap((e) => (e.type === "pads" ? e.values.kit.pads.map((k: any) => k.sound as string) : []))]);
      try { for (const s of needed) if (own.lent.includes(s)) await settleLent(s); } catch (e) { return (e instanceof Error ? e.message : "The recording could not be kept") + ". Nothing has been kept, and it is still on trial."; }
      if (o.project().id !== song) return;
    }
    // While the recordings were put away somebody may have written more.
    unhear();
    const now = these(part, id);
    if (!now) return;
    if (h && !h.detached) h.settle(clean(h.graph, now));
    setJam(song, beyond(jam(), now));
    fresh(part);
    tellAll();
  }
  async function answer(a: Ask, yes: boolean) {
    asks = asks.filter((k) => k !== a);
    const p = graph(), l = lot(a.part), n = p && find(p, a.source);
    if (yes && p && n) {
      if (a.how === "share") l.shared = [...l.shared, a.source];
      else {
        const caught = a.how === "catch" ? await caughtFrom(a.source) : undefined;
        if (a.how === "catch" && !caught) o.tell(a.guest, { did: [0, a.source, 0, "Nothing that could be written down was played in those bars."] });
        else { const e = instead(graph()!, a.source, nodesOf(a.part), a.part, caught && "kept", caught); if (e) plug(e), did(a.part, { steps: [], extra: e }); }
      }
    } else o.tell(a.guest, { did: [0, a.source, 0, "The one who has the song said no to that."] });
    tellAll();
  }
  /** Four bars of what something plays, from where the song is. It is written down as it was heard. */
  async function caughtFrom(id: string, bars = 4) {
    const code = o.music.made()?.probes[id];
    if (!code) return;
    try {
      const pattern = await run(code), from = Math.floor(o.hold()?.where()?.at ?? 0),
        all = pattern.queryArc(from, from + bars).filter((h: any) => h.whole && h.hasOnset()),
        plain = all.every((h: any) => h.value?.note === undefined && Number.isFinite(+h.value?.n)),
        notes = all.slice(0, 400).map((h: any) => [+(+h.whole.begin - from).toFixed(5), +Math.max(1 / 64, +h.whole.end - +h.whole.begin).toFixed(5), plain ? Math.round(+h.value.n) : Math.round(height({ s: 0, e: 0, v: h.value })), +Math.min(1, h.value?.velocity ?? h.value?.gain ?? 1).toFixed(3)]);
      return notes.length ? { bars, grid: "1/16", steps: plain ? "scale" : "pitch", notes } : undefined;
    } catch {}
  }
  return {
    orbitsOf,
    get lots() { return lots; },
    get asks() { return asks; },
    lot, heard, tick, tellAll, turns, can, owns, knobs, down, up, plug, write, did, answer, keep,
    revert: (part: string, id?: string) => (giveBack(part, id), tellAll()),
    items, hear, unhear,
    get aside() { return aside; },
    /** Recordings of what was left from the last time that are not here any more. */
    get lost() { const j = left(o.project().id); return j ? soundsOf(j).filter((s) => !here(s)).length : 0; },
    /** The sections, and which variation each of them has in this part. Nothing where there is no phrase to have. */
    sectionsOf(part: string): Slot[] { const p = graph(); if (!p || !lots[part] || p.sections.length < 2 || !phrased(p, part).length) return []; return p.sections.map((_, i) => letter(p, part, i)); },
    /** The one with the song gives a section a variation, or a copy of its own to work in. What is not about a trial needs no trial. */
    place(part: string, section: number, slot: Slot | "new") {
      const h = o.hold(), p = graph(), l = lot(part);
      if (!h || !p) return;
      const fresh_ = !partsIn(jam()).includes(part), now = letter(p, part, section), to = slot === "new" ? SLOTS.find((s) => !l.slots.includes(s)) : slot;
      if (!to || (slot === "new" && new Set(p.sections.map((_, i) => letter(p, part, i)).filter((s) => s !== l.on)).size >= OWN)) return;
      const steps = assign(part, [section], to, undefined, slot === "new" ? now : to, true);
      if (!steps.length) return;
      l.slots = SLOTS.filter((s) => s === to || l.slots.includes(s));
      if (fresh_) setJam(o.project().id, without(jam(), part)), h.settle(p); else did(part, { steps }, to);
      tellAll();
    },
    /** The parts there are, so that the one with the song can arrange those that nobody has taken. */
    know(ids: string[]) { const p = graph(); if (p && p.sections.length > 1) for (const id of ids) letters(lot(id), p); },
    twice(i: number) { unhear(); const h = o.hold(), p = graph(); if (h && p && p.sections.length < 16) h.edit(doubled(p, i)); tellAll(); },
    get form() { return graph()?.sections ?? []; },
    /** What is on trial in this song, by part. */
    get trials() {
      const j = jam(), p = o.hold()?.graph ?? o.project().patch;
      return partsIn(j).map((id) => ({ id, name: lots[id]?.name || o.partName(id) || named(p, id), ...count(p, j, id) }));
    },
    /** A scene, or a page that was loaded anew, took the place of it. */
    again(part?: string) {
      const id = o.project().id, j = part ? jam() : left(id);
      if (!j || !o.hold()) return;
      if (!part) {
        unhear(), forgetLeft(id), setJam(id, joined(jam(), j));
        // The song was saved without them, so the faders and their curves are put there as well.
        faders(j, false);
        o.hold()!.outside((p) => resumed(p, j));
        return tellAll();
      }
      faders(ofPart(j, part), false);
      o.hold()!.outside((p) => again(p, j, part));
      tellAll();
    },
    get left() { void jam(); return left(o.project().id); },
    forgetLeft: () => forgetLeft(o.project().id),
    take(g: Guest) {
      if (!g.part) return;
      if ((g.part.startsWith("play/") || g.part === "picture") && !o.hold()) o.mount();
      const l = lot(g.part), me = g.me ?? g.id;
      l.name = o.partName(g.part) || l.name;
      if (!l.shut && (!l.owner || !(o.guests().some((k) => (k.me ?? k.id) === l.owner && k.part === l.id) || (gone.get(l.owner) ?? 0) > Date.now()))) (l.owner = me), (l.ownerName = g.name);
      sent.delete(g.id);
    },
    leave(g: Guest, away = false) {
      const me = g.me ?? g.id;
      for (const l of Object.values(lots)) if (l.owner === me) {
        if (l.rec) record(g, l.id, "", "");
        // What was asked for goes on, and what was only waiting does not begin.
        if (away && g.me) gone.set(me, Date.now() + AWAY); else l.owner = l.ownerName = "";
      }
      if (!away) asks = asks.filter((a) => a.guest !== g.id);
      sent.delete(g.id);
    },
    /** The part goes to somebody else, or to nobody. */
    give(part: string, to?: Guest) {
      const l = lot(part), was = o.guests().find((g) => (g.me ?? g.id) === l.owner);
      if (was && l.rec) record(was, part, "", "");
      plans.delete(part);
      waitless(part);
      Object.assign(l, { owner: to ? (to.me ?? to.id) : "", ownerName: to?.name ?? "", shut: !to, next: undefined, rec: "" });
      if (to) o.tell(to.id, { go: part });
      tellAll();
    },
    openAgain: (part: string) => { const l = lot(part); l.shut = false; for (const g of o.guests()) if (g.part === part && !l.owner) (l.owner = g.me ?? g.id), (l.ownerName = g.name); tellAll(); },
    allow(part: string, what: Right, yes: boolean) { const l = lot(part); l.may[what] = yes; if (!yes && (what === "record" || what === "write") && l.rec) { const g = o.guests().find((k) => k.me === l.owner); if (g) record(g, part, "", ""); } if (!yes && what === "write") { plans.delete(part), (l.next = undefined); waitless(part); } tellAll(); },
    lockKnob(part: string, to: string, yes: boolean) { const l = lot(part); l.locked = yes ? [...l.locked, to] : l.locked.filter((k) => k !== to); tellAll(); },
    /** The room is closed. What was only for a moment ends, and what waited does not begin. */
    rest() { for (const part of [...fills.keys()]) unfill(part); plans.clear(); for (const [part, t] of [...taking]) taking.delete(part), did(part, t.deed); gone.clear(), (went = undefined); },
    /** Another song is open. Nothing that waited is for this one. */
    moved() { aside = undefined; for (const id of Object.keys(lots)) forget(id); lots = {}; known.clear(), sent.clear(); },
    nodesOf, kits, shift,
  };
}
