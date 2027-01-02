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
import { find, inputs, modes, place, placed, title, turnable, type Node, type Patch } from "../patch/graph";
import { moduleOf, type Param } from "../patch/modules";
import { height, run } from "../patch/live";
import { cinematic } from "../cinema";
import { modes as pictures } from "../visuals";
import { allowed, around, between, heard as after, held, laid, lasts, lifted, pace, read, same, stepAt, told, type Change, type Value } from "./score";
import { again, clean, count, marked, partsIn, plugged, unplugged, without, wrote, type Extra } from "./jam";
import { forgetLeft, jamOf, left, setJam } from "./jams.svelte";
import { drives, instead, mover, open, silent, sourceFor, sourcesOf, wayOut } from "./source";
import { emptied, filled, longest, varied } from "./vary";
import { caseOf, frontOf, turnsIn } from "./front";
import { turnedTo, dialAt, valueOf } from "../portable/portable";
import { SLOTS, rights, type Front, type Right, type Slot, type Source, type Wish, type Yours } from "./wire";

export type Guest = { id: string; name: string; part: string; /** Counted up by everything they press. */ busy: number; /** What their page understands. */ v?: number; me?: string; /** They stand at the door. */ waits?: boolean };
/** Something that a part can turn. */
export type Turn = { to: string; name: string; get: () => number | undefined; set: (u: number) => void; moved?: string; node?: string; key?: string; param?: Param; /** In the mixer of the studio. */ mixer?: string };
export type Means = { node?: Node; drums?: Node[]; to?: Turn[] };
type Step = { source: string; before: Change[]; after: Change[] };
/** One thing that somebody did, and can take back. */
type Deed = { steps: Step[]; extra?: Extra };
type Plan = { at: number; do: () => void; slot?: Slot; done?: boolean; /** When it is instead, after the song has gone somewhere else. */ anew: () => number };
/** A bar that is different for a moment. Once it has begun it has to end, whatever else happens to the part. */
type Brief = { at: number; end: number; begun: boolean; do: () => Step[]; steps: Step[] };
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
  next?: { slot: Slot; at: number }; fill?: number;
  rec: "" | "over" | "instead";
  asks: Ask[];
};
type Around = { project: () => Project; music: Session; hands: Hands; hold: () => Hold | undefined; mount: () => void; guests: () => Guest[]; tell: (to: string, m: unknown) => void; means: Map<string, Means>; partName: (id: string) => string; /** Whether a hand can turn it while it plays. */ reaches: (to: string) => boolean };
/** Seconds before a change has to be there, so that it can be written and heard in time. */
const AHEAD = 0.45,
  /** And how long somebody may be gone before their part is free. */
  AWAY = 60e3,
  /** How much can be taken back in each variation. */
  DEEDS = 60,
  alike = (a: unknown, b: unknown) => same(a, b) || (a == null && b == null);
export type Writing = ReturnType<typeof writing>;
export function writing(o: Around) {
  let lots = $state<Record<string, Lot>>({}),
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
    sent = new Map<string, { text: string; revs: Map<string, number> }>(),
    last = new Map<string, number>(),
    gone = new Map<string, number>(),
    taking = new Map<string, Take>();
  type Take = { source: string; how: "over" | "instead"; deed: Deed; old: Set<string>; from: number; downs: Map<string, { at: number; up: number; force: number; cycle: number }>; wiped: number };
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
      w = h?.where(),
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
          return { name: t.name.slice(0, 32), ...(t.moved && !by ? { moved: t.moved } : {}), ...(l.locked.includes(t.to) ? { locked: true } : {}), ...(by ? { curve: { points: by.values.points.slice(0, 16), bars: by.values.bars } } : {}), ...(t.param && turnable(t.param) && !t.moved ? { draws: true } : {}) };
        }),
        silent: quiet.length && quiet.every(Boolean) ? quiet[0] : "",
        where: p && p.sections.length > 1 ? `${p.sections[at]?.name ?? ""} plays. What you write is heard in every section.` : "",
        slots: l.slots, on: l.on, ...(l.next ? { next: { ...l.next } } : {}), ...(l.fill ? { fill: l.fill } : {}),
        undo: deeds(done, part).length, redo: deeds(undone, part).length, rec: l.rec,
        tried: partsIn(jam()).includes(part),
        ...(part === "picture" && p ? { ...(screen(p) ? { scenes: { all: pictures.filter(cinematic), on: screen(p)!.values.scene } } : {}), strikes: world(p).map((s) => s.name) } : {}),
        ...(front ? { front } : {}),
        ...(part === "voice" ? { kits: kits(p) } : {}),
      },
    };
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
        sent.set(g.id, { text, revs: new Map(here.map(([n, k]) => [n.id, k.rev])) });
      } else for (const [n, k] of here) {
        const rev = was.revs.get(n.id)!;
        if (rev === k.rev) continue;
        was.revs.set(n.id, k.rev);
        o.tell(g.id, { more: [n.id, k.rev, [...k.since].filter(([, [r]]) => r > rev).map(([a]): Change => { const cut = a.indexOf("@"), key = a.slice(0, cut), at = a.slice(cut + 1), i = at.includes("|") ? at : +at; return [key, i, i === -1 ? k.data[key] : (k.data[key]?.[i] ?? null)]; })] });
      }
    }
  }

  // --- writing ---------------------------------------------------------------------------
  function write(part: string, source: string, changes: Change[], by = "", at?: number): Step | undefined {
    const h = o.hold(), n = graph() && find(graph()!, source);
    if (!h || !n || !changes.length) return;
    // A fill is gone in a moment, and nobody wants to go back to it.
    const before = changes.map(([k, a]): Change => [k, a, beneath(part, source, k, a, read(n.type, n.values, k, a))]);
    setJam(o.project().id, marked(jam(), n, part, changes));
    look(n);
    h.outside((p) => wrote(p, source, changes), at);
    look(find(h.graph, source)!, by);
    return { source, before, after: changes };
  }
  /** One more thing that can be taken back, in the variation it was done in. What changed nothing is none. */
  function did(part: string, deed: Deed, slot = lot(part).on) {
    if (!deed.extra && !deed.steps.some((s) => s.after.some((c, i) => !alike(c[2], s.before[i]?.[2])))) return;
    const l = deeds(done, part, slot);
    l.push(deed);
    if (l.length > DEEDS) l.shift();
    deeds(undone, part, slot).length = 0;
  }
  /** What stands under a fill, where the fill is still what is there. */
  function beneath(part: string, source: string, key: string, at: number | string, now: Value): Value {
    const f = fills.get(part);
    if (f?.begun) for (const s of f.steps) if (s.source === source) { const i = s.after.findIndex((c) => c[0] === key && c[1] === at); if (i >= 0 && alike(s.after[i][2], now)) return s.before[i][2]; }
    return now;
  }
  /** A fill that has begun goes back, and one that has not never begins. */
  function unfill(part: string, at?: number) {
    const f = fills.get(part);
    if (!f) return;
    fills.delete(part);
    lot(part).fill = undefined;
    if (f.begun) back(part, { steps: f.steps }, false, at);
  }
  /** Only what nobody has changed since goes back. */
  function back(part: string, deed: Deed, redo = false, at?: number) {
    const h = o.hold();
    if (!h) return;
    if (redo && deed.extra) plug(deed.extra);
    for (const s of redo ? deed.steps : [...deed.steps].reverse()) {
      const n = graph() && find(graph()!, s.source);
      if (!n) continue;
      const [from, to] = redo ? [s.before, s.after] : [s.after, s.before],
        fits = (i: number) => { const now = read(n.type, n.values, from[i][0], from[i][1]); return same(now, from[i][2]) || (now == null && from[i][2] == null); };
      write(part, s.source, to.filter((_, i) => fits(i)), "", at);
    }
    if (!redo && deed.extra) unplug(deed.extra.node.id);
  }
  function plug(e: Extra, at?: number) {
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
  const phrase = (p: Patch, part: string) => Object.fromEntries(sources(p, part).filter((k) => open.includes(k.n.type)).map((k) => [k.n.id, settled(part, k.n.id, look(k.n).data)]));
  /** The phrase as it is without the fill that is heard just now. */
  const settled = (part: string, id: string, d: Record<string, any>) => { const f = fills.get(part); return f?.begun ? after(d, f.steps.filter((s) => s.source === id).flatMap((s) => s.after.map(([a, i]): Change => [a, i, beneath(part, id, a, i, there(d, [a, i, null])[2]) ?? null]))) : d; };
  function change(part: string, slot: Slot, at?: number) {
    const p = graph(), l = lot(part), mine = slots.get(part) ?? {};
    if (!p || l.on === slot) return;
    mine[l.on] = phrase(p, part);
    unfill(part, at);
    slots.set(part, mine);
    const to = mine[slot], deed: Deed = { steps: [] };
    for (const { n } of sources(graph()!, part)) if (to?.[n.id] && !shared(l, p, n) && !n.lock) { const s = write(part, n.id, between(look(n).data, to[n.id]), "", at); if (s) deed.steps.push(s); }
    l.on = slot;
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
    for (const [part, f] of [...fills]) {
      // A bar that is no longer where the song is has nothing to fill.
      if ((moved && f.begun) || (over && !f.begun)) { unfill(part), tellAll(); continue; }
      if (moved) (f.at = turnOf(part, 1)), (f.end = lot(part).fill = f.at + 1);
      if (!f.begun && due(f.at)) (f.begun = true), (f.steps = f.do());
      if (f.begun && due(f.end)) unfill(part, over ? undefined : f.end), tellAll();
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
  const stepsOf = (t: Take) => { const p = graph(), n = p && find(p, t.source); return n && { n, d: look(n).data, pace: pace(n.type, look(n).data), long: around(n.type, look(n).data) }; };
  /** What was there is taken away as it is gone past, and what has just been played stays. */
  function wipe(part: string, t: Take, at: number) {
    const s = stepsOf(t);
    if (!s || at - t.wiped < 0.2 * cps()) return;
    const from = t.wiped;
    t.wiped = at;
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
    const w = out.length ? write(part, t.source, out) : undefined;
    if (w) t.deed.steps.push(w);
  }
  function record(g: Guest, part: string, how: "" | "over" | "instead", source: string) {
    const l = lot(part), t = taking.get(part), p = graph();
    if (t) {
      for (const name of [...t.downs.keys()]) up(part, name);
      taking.delete(part);
      did(part, t.deed);
    }
    l.rec = "";
    if (!how || !p) return;
    const n = find(p, source);
    if (!n || !["steps", "kept", "drums", "pads"].includes(n.type) || !writable(g, l, p, n) || !can(g, l, "record")) return;
    const d = look(n).data,
      old = how === "instead" ? (n.type === "steps" ? d.notes.flatMap((v: any, i: number) => (i < d.length && v !== null && !held(d)[i] ? ["notes@" + i] : [])) : n.type === "drums" ? d.rows.flatMap((v: number, i: number) => (v ? ["rows@" + i] : [])) : Object.keys(d[n.type === "pads" ? "kit.hits" : "notes"]).map((k) => (n.type === "pads" ? "kit.hits@" : "notes@") + k)) : [];
    l.rec = how;
    taking.set(part, { source, how, deed: { steps: [] }, old: new Set(old), from: cycleDue(), downs: new Map(), wiped: cycleDue() - shift() });
  }
  /** A note that somebody plays, in so many seconds from now. */
  function down(g: Guest, part: string, name: string, pad: number, note: number | undefined, force: number, after: number) {
    const t = taking.get(part), s = t && stepsOf(t);
    if (!t || !s || !playing() || !owns(g, lot(part))) return;
    const cycle = Math.max(0, cycleDue() + after * cps()),
      at = cycle - shift();
    if (s.n.type === "drums") {
      if (pad > 4) return;
      const i = pad * 16 + (Math.round(stepAt("drums", s.d, at, pad)) % s.d.lengths[pad]);
      t.old.delete("rows@" + i);
      // It has just been heard. In the pattern it is heard the next time.
      setTimeout(() => { const w = taking.get(part) === t || deeds(done, part).includes(t.deed) ? write(part, t.source, [["rows", i, +force.toFixed(2)]], g.me) : undefined; if (w) t.deed.steps.push(w), tellAll(); }, after * 1000 + 220);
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
    const w = write(part, t.source, list);
    if (w) t.deed.steps.push(w), tellAll();
  }

  // --- what they wish ----------------------------------------------------------------------
  const writable = (g: Guest, l: Lot, p: Patch, n: Node) => can(g, l, "write") && open.includes(n.type) && !n.lock && !shared(l, p, n) && sources(p, l.id).some((k) => k.n.id === n.id);
  const SHUT = "What that would change is locked now, or belongs to somebody else.",
    /** Whether everything that it touched is still open to them. A curve or a picture is no phrase, and is asked for in another way. */
    mayGo = (g: Guest, l: Lot, p: Patch | undefined, d: Deed) => d.steps.every((s) => { const n = p && find(p, s.source); return !n || (open.includes(n.type) ? writable(g, l, p!, n) : can(g, l, "sound") && !n.lock); });
  /** A variation that does not play is only looked after here, and nothing of it is in the patch. */
  const show = (g: Guest, part: string, slot: Slot) => o.tell(g.id, { slot: [slot, slots.get(part)?.[slot] ?? {}, deeds(done, part, slot).length, deeds(undone, part, slot).length] });
  const there = (d: Record<string, any>, [k, a]: Change): Change => [k, a, a === -1 ? d[k] : (d[k]?.[a] ?? null)];
  function aside(part: string, slot: Slot, source: string, list: Change[]): Step | undefined {
    const all = slots.get(part)?.[slot], d = all?.[source];
    if (!d || !list.length) return;
    all[source] = after(d, list.map(([k, a, v]): Change => [k, a, v ?? null]));
    return { source, before: list.map((c) => there(d, c)), after: list };
  }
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
    const l = lot(s.part), p = graph();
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
      if (s.slot && s.slot !== l.on) {
        const fit = s.list.map((c) => allowed(n.type, c));
        if (fit.some((c) => !c)) return no("That does not fit here.", s.source);
        const step = aside(s.part, s.slot, n.id, fit as Change[]);
        if (step) did(s.part, { steps: [step] }, s.slot);
        o.tell(g.id, { did: [s.n, n.id, 0] });
        return show(g, s.part, s.slot);
      }
      const k = look(n), fine: Change[] = [], late: Change[] = [];
      for (const raw of s.list) {
        const c = allowed(n.type, raw);
        if (!c) return no("That does not fit here.", s.source);
        const at = k.since.get(c[0] + "@" + c[1]);
        if (at && at[0] > s.rev && at[1] !== g.me) late.push([c[0], c[1], read(n.type, n.values, c[0], c[1]) ?? null]); else fine.push(c);
      }
      const step = write(s.part, n.id, fine, g.me);
      if (step) did(s.part, { steps: [step] });
      const now = look(find(graph()!, n.id)!);
      // They have it themselves already.
      if (!late.length) sent.get(g.id)?.revs.get(n.id) === k.rev && sent.get(g.id)!.revs.set(n.id, now.rev);
      o.tell(g.id, { did: [s.n, n.id, now.rev, ...(late.length ? ["Somebody changed the same place just before you, and that is what stands.", late] : [])] });
    } else if (s.is === "act") {
      const t = taking.get(s.part);
      if (t) record(g, s.part, "", "");
      if (!can(g, l, "write")) return no(why(g, l, p));
      if (s.slot && s.slot !== l.on) {
        const { slot } = s, mine = slots.get(s.part)?.[slot];
        if (s.how === "undo" || s.how === "redo") {
          const from = deeds(s.how === "undo" ? done : undone, s.part, slot), to = deeds(s.how === "undo" ? undone : done, s.part, slot), d = from.at(-1);
          if (d && !mayGo(g, l, p, d)) return no(SHUT);
          from.pop();
          if (d) { for (const k of s.how === "undo" ? [...d.steps].reverse() : d.steps) aside(s.part, slot, k.source, s.how === "undo" ? k.before : k.after); to.push(d); }
        } else if (p && mine && s.how !== "fill") {
          const deed: Deed = { steps: [] };
          for (const { n } of sources(p, s.part)) if (mine[n.id] && writable(g, l, p, n) && (!s.source || s.source === n.id)) { const k = aside(s.part, slot, n.id, s.how === "vary" ? varied(n.type, mine[n.id], s.much) : s.how === "clear" ? emptied(n.type, mine[n.id]) : between(mine[n.id], told(n.type, (find(clean(p, jam(), s.part), n.id) ?? n).values))); if (k) deed.steps.push(k); }
          did(s.part, deed, slot);
        }
        o.tell(g.id, { did: [s.n, "", 0] });
        return show(g, s.part, slot);
      }
      if (s.how === "undo" || s.how === "redo") {
        const from = deeds(s.how === "undo" ? done : undone, s.part), to = deeds(s.how === "undo" ? undone : done, s.part), d = from.at(-1);
        if (d && !mayGo(g, l, p, d)) return no(SHUT);
        from.pop();
        if (d) back(s.part, d, s.how === "redo"), to.push(d);
      } else if (p) {
        const all = sources(p, s.part).filter((k) => writable(g, l, p, k.n) && (!s.source || k.n.id === s.source));
        if (!all.length) return no(why(g, l, p, sources(p, s.part)[0]?.n));
        if (s.how === "fill") {
          if (fills.has(s.part)) return no("One fill at a time.");
          if (!playing()) return no("A fill is for when the song plays.");
          const at = turnOf(s.part, 1);
          l.fill = at + 1;
          fills.set(s.part, { at, end: at + 1, begun: false, steps: [], do: () => {
            const from = fills.get(s.part)?.at;
            return all.flatMap((k) => { const p = graph(), n = p && find(p, k.n.id), w = n && !n.lock && !shared(l, p!, n) ? write(s.part, n.id, filled(n.type, look(n).data), "", from) : undefined; return w ? [w] : []; });
          } });
        } else {
          const deed: Deed = { steps: [] };
          for (const { n } of all) {
            const d = look(n).data,
              c = s.how === "vary" ? varied(n.type, d, s.much) : s.how === "clear" ? emptied(n.type, d) : between(d, told(n.type, (find(clean(p, jam(), s.part), n.id) ?? n).values)),
              w = write(s.part, n.id, c);
            if (w) deed.steps.push(w);
          }
          did(s.part, deed);
        }
      }
      o.tell(g.id, { did: [s.n, "", 0] });
    } else if (s.is === "slot") {
      if (!p || !can(g, l, "write")) return no(why(g, l, p));
      if (s.how === "show") show(g, s.part, s.slot);
      else if (s.how === "copy") {
        // Which one is copied is said by the telephone. Older ones mean the one that plays.
        const from = s.from ?? l.on, it = from === l.on ? phrase(p, s.part) : slots.get(s.part)?.[from];
        if (!it || !l.slots.includes(from)) return no(`${from} is not there any more.`);
        if (l.slots.includes(s.slot)) return show(g, s.part, s.slot), no(`There is something in ${s.slot} already.`);
        slots.set(s.part, { ...slots.get(s.part), [s.slot]: { ...it } });
        deeds(done, s.part, s.slot).length = deeds(undone, s.part, s.slot).length = 0;
        if (!l.slots.includes(s.slot)) l.slots = SLOTS.filter((k) => k === s.slot || l.slots.includes(k));
        show(g, s.part, s.slot);
      } else if (!l.slots.includes(s.slot)) return no("There is nothing there yet.");
      else {
        plans.set(s.part, list(plans, s.part).filter((k) => !k.slot || k.done));
        l.next = undefined;
        if (s.slot === l.on) void 0;
        else if (s.how === "now" || !playing()) change(s.part, s.slot);
        else {
          const at = turnOf(s.part);
          l.next = { slot: s.slot, at };
          const one: Plan = { at, slot: s.slot, anew: () => turnOf(s.part), do: () => change(s.part, s.slot, playing() ? one.at : undefined) };
          plan(s.part, one);
        }
      }
      o.tell(g.id, { did: [s.n, "", 0] });
    } else if (s.is === "rec") record(g, s.part, s.how, s.source);
    else if (s.is === "ask") {
      const n = p && find(p, s.source);
      if (!p || !n || !owns(g, l) || !sources(p, s.part).some((k) => k.n.id === n.id) || asks.some((a) => a.part === s.part && a.source === n.id)) return;
      if (s.how === "catch" ? open.includes(n.type) : !shared(l, p, n)) return;
      const also = drives(p, n.id).filter((k) => !nodesOf(s.part).includes(k.id)).map(title).join(", ");
      asks = [...asks, { id: ++many, guest: g.id, name: g.name, part: s.part, source: n.id, how: s.how, says: s.how === "share" ? `wants to write in ${title(n)}, which ${also} plays as well.` : s.how === "own" ? `wants a copy of ${title(n)} for ${o.partName(s.part)} alone. ${also} keeps the old one.` : `wants four bars of what ${title(n)} plays now, to write in. ${title(n)} stays in the patch, and is connected again with Revert.` }];
    } else if (s.is === "curve") {
      const t = o.means.get(s.part)?.to?.[s.knob];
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
  function turns(g: Guest, t: Turn, to: number): boolean {
    const l = lot(g.part), sure = performance.now() - (turnedAt.get(t.to) ?? -1e9) < 2000;
    // Those with an older page have no name of their own, and can only play along.
    if (l.shut || !l.may.sound || l.locked.includes(t.to) || t.moved || (l.owner && l.owner !== (g.me ?? g.id))) return false;
    turnedAt.set(t.to, performance.now());
    const id = o.project().id, j = jam(), p = graph(), n = p && t.node ? find(p, t.node) : undefined;
    if (n && t.key && p && (t.param?.options || !reachable(t))) {
      const g_ = caseOf(p, n.id)?.g, d = g_ && dialAt(p, g_, t.to);
      if (d) write(g.part, n.id, [[t.key, -1, valueOf(d, to)]], g.me);
      return false;
    }
    if (n && t.key) {
      const a = t.param, now = a ? +placed(a, to).toFixed(5) : to;
      setJam(id, marked(j, n, g.part, [[t.key, -1, now]], a ? (a.log ? Math.abs(now) * 0.03 : (a.max! - a.min!) * 0.012) : 0.012, sure));
    } else if (t.mixer) {
      const old = j.turned.find((k) => k.to === t.mixer), stood = t.get();
      setJam(id, { ...j, turned: [...j.turned.filter((k) => k !== old), { by: g.part, to: t.mixer, base: old && (sure || Math.abs((stood ?? 0) - old.now) < 0.006) ? old.base : stood, now: to }] });
    }
    return true;
  }

  // --- the one who has the song ---------------------------------------------------------------
  function giveBack(part: string) {
    const h = o.hold(), j = jam(), id = o.project().id, pr = o.project();
    for (const t of j.turned) if (t.by === part) {
      const cut = t.to.lastIndexOf("/");
      if (t.to.startsWith("mix/")) { const m = pr.mix[t.to.slice(4)]; if (m && t.base !== undefined) m.volume = Math.round(t.base * 100); }
      else { const f = (pr.controls.fx[t.to.slice(3, cut)] ??= {}) as Record<string, number>; t.base === undefined ? delete f[t.to.slice(cut + 1)] : (f[t.to.slice(cut + 1)] = t.base); }
    }
    if (h && !h.detached) h.outside((p) => clean(p, j, part));
    setJam(id, without(j, part));
    forget(part);
  }
  /** What could be taken back, what waits and what is recorded: all of it is about something that is over. */
  function forget(part: string) {
    fresh(part), plans.delete(part), taking.delete(part), fills.delete(part);
    slots.delete(part);
    const l = lots[part];
    if (l) Object.assign(l, { next: undefined, fill: undefined, rec: "", on: "A", slots: ["A"] });
    asks = asks.filter((a) => a.part !== part);
  }
  async function keep(part: string) {
    const h = o.hold();
    if (h && !h.detached) {
      for (const e of h.graph.nodes) if (e.type === "pads") for (const k of e.values.kit.pads) if (own.lent.includes(k.sound)) await settleLent(k.sound);
      // A fill that is heard just now is not what they keep.
      unfill(part);
      h.settle(clean(h.graph, jam(), part));
    }
    setJam(o.project().id, without(jam(), part));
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
    get lots() { return lots; },
    get asks() { return asks; },
    lot, heard, tick, tellAll, turns, can, owns, knobs, down, up, plug, write, did, answer, keep,
    revert: (part: string) => (giveBack(part), tellAll()),
    /** What is on trial in this song, by part. */
    get trials() {
      const j = jam(), p = o.hold()?.graph ?? o.project().patch;
      return partsIn(j).map((id) => ({ id, name: lots[id]?.name || o.partName(id) || named(p, id), ...count(p, j, id) }));
    },
    /** A scene, or a page that was loaded anew, took the place of it. */
    again(part?: string) {
      const id = o.project().id, j = part ? jam() : left(id);
      if (!j || !o.hold()) return;
      if (!part) setJam(id, j);
      o.hold()!.outside((p) => again(p, j, part));
      tellAll();
    },
    get left() { void jam(); return partsIn(jam()).length ? undefined : left(o.project().id); },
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
      if (!fills.get(part)?.begun) unfill(part);
      Object.assign(l, { owner: to ? (to.me ?? to.id) : "", ownerName: to?.name ?? "", shut: !to, next: undefined, rec: "" });
      if (to) o.tell(to.id, { go: part });
      tellAll();
    },
    openAgain: (part: string) => { const l = lot(part); l.shut = false; for (const g of o.guests()) if (g.part === part && !l.owner) (l.owner = g.me ?? g.id), (l.ownerName = g.name); tellAll(); },
    allow(part: string, what: Right, yes: boolean) { const l = lot(part); l.may[what] = yes; if (!yes && (what === "record" || what === "write") && l.rec) { const g = o.guests().find((k) => k.me === l.owner); if (g) record(g, part, "", ""); } if (!yes && what === "write") { plans.delete(part), (l.next = undefined); if (!fills.get(part)?.begun) unfill(part); } tellAll(); },
    lockKnob(part: string, to: string, yes: boolean) { const l = lot(part); l.locked = yes ? [...l.locked, to] : l.locked.filter((k) => k !== to); tellAll(); },
    /** The room is closed. What was only for a moment ends, and what waited does not begin. */
    rest() { for (const part of [...fills.keys()]) unfill(part); plans.clear(); for (const [part, t] of [...taking]) taking.delete(part), did(part, t.deed); gone.clear(), (went = undefined); },
    /** Another song is open. Nothing that waited is for this one. */
    moved() { for (const id of Object.keys(lots)) forget(id); lots = {}; known.clear(), sent.clear(); },
    nodesOf, kits, shift,
  };
}
