// What guests have done to a part, one thing at a time, in words and in a small picture: how it
// was, how it is, and where in the song it is heard. Each of them can be kept or taken back alone.
import { find, title, type Node, type Patch } from "../patch/graph";
import { moduleOf, shown } from "../patch/modules";
import { inPhrase, readIn, slotIn, valuesIn } from "../patch/phrases";
import type { Curve } from "../curves";
import { again, clean, count, placeIn, type Jam, type Mark } from "./jam";
import { told } from "./score";
import { beginnings } from "./shape";
import { ring } from "./score";

/** From nought to one, from left to right and from the bottom up. */
export type Dot = [at: number, up: number, long: number];
export type Item = {
  id: string; by: string; name: string;
  /** In words: what it was, and what it is. */
  was?: string; now: string;
  /** The sections where it is heard. Nothing is all of them. */
  where: string[];
  before?: Dot[]; after?: Dot[];
  /** Lines that something follows, from nought to one. */
  lineBefore?: number[]; lineAfter?: number[];
  /** Recordings that it cannot be without. */
  sounds: string[];
  /** Only this, out of everything that is on trial. */
  jam: Jam;
  /** It is in the song at the moment. */
  here: boolean;
};
/** A part of what is on trial. */
type Lot = { id: string; marks: [string, Mark][] };
const cut = (marks: [string, Mark][]): Jam => { const out: Record<string, Mark[]> = {}; for (const [id, m] of marks) (out[id] ??= []).push(m); return { marks: out, extra: [], turned: [] }; };
/** Everything that stays on trial when this has been decided. */
export function beyond(j: Jam, one: Jam): Jam {
  const gone = new Set([...Object.values(one.marks).flat(), ...one.extra, ...one.turned, ...(one.drawn ?? [])]),
    marks = Object.fromEntries(Object.entries(j.marks).flatMap(([id, l]) => { const left = l.filter((m) => !gone.has(m)); return left.length ? [[id, left]] : []; })),
    drawn = j.drawn?.filter((k) => !gone.has(k));
  return { marks, extra: j.extra.filter((k) => !gone.has(k)), turned: j.turned.filter((k) => !gone.has(k)), ...(drawn?.length ? { drawn } : {}) };
}
/** Everything that one part has on trial. */
export const ofPart = (j: Jam, by: string): Jam => ({
  marks: Object.fromEntries(Object.entries(j.marks).flatMap(([id, l]) => { const mine = l.filter((m) => m.by === by); return mine.length ? [[id, mine]] : []; })),
  extra: j.extra.filter((k) => k.by === by), turned: j.turned.filter((k) => k.by === by), ...(j.drawn?.some((k) => k.by === by) ? { drawn: j.drawn.filter((k) => k.by === by) } : {}),
});
/** The recordings in a value, whatever it is the value of. */
const soundsIn = (v: unknown): string[] => (typeof v === "string" ? (/^own_[a-z0-9_]+$/.test(v) ? [v] : []) : v && typeof v === "object" ? Object.values(v).flatMap(soundsIn) : []);
export const soundsOf = (j: Jam): string[] => [...new Set([...Object.values(j.marks).flat().flatMap((m) => soundsIn(m.now)), ...j.extra.flatMap((e) => soundsIn(e.node.values))])];

function dots(n: Node | undefined, section: number): Dot[] | undefined {
  if (!n) return;
  const values = section < 0 ? n.values : valuesIn(n, section), d = told(n.type, values);
  if (n.type === "euclid") return ring(d.pulses, d.steps, d.turn).flatMap((on, i): Dot[] => (on ? [[i / d.steps, 0.5, 1 / d.steps]] : []));
  if (n.type === "chords") { const all = d.duration.slice(0, d.count).reduce((a: number, b: number) => a + b, 0) || 1; let t = 0; return d.chords.slice(0, d.count).map((c: number, i: number): Dot => { const at = t / all; t += d.duration[i]; return [at, (c + 7) / 21, d.duration[i] / all]; }); }
  const all = beginnings(n.type, d);
  return all && all.list.map((e): Dot => [e.at / all.long, e.up, e.long / all.long]);
}
/** The same height in both pictures, where it is counted in notes. */
function level(a?: Dot[], b?: Dot[]) {
  const ups = [...(a ?? []), ...(b ?? [])].map((k) => k[1]), low = Math.min(...ups), high = Math.max(...ups), fit = (l?: Dot[]) => l?.map(([at, up, long]): Dot => [at, high > low ? (up - low) / (high - low) : 0.5, long]);
  return [fit(a), fit(b)];
}
function inWords(a: Dot[] | undefined, b: Dot[] | undefined): string {
  const key = (k: Dot) => `${k[0].toFixed(4)}|${k[1]}`, was = new Set((a ?? []).map(key)), is = new Set((b ?? []).map(key)), more = [...is].filter((k) => !was.has(k)).length, less = [...was].filter((k) => !is.has(k)).length;
  return more || less ? [more && `${more} new`, less && `${less} gone`].filter(Boolean).join(", ") : "Played another way";
}
const names = (p: Patch, all: number[]) => [...new Set(all.map((i) => { const name = p.sections[i]?.name ?? "", same = p.sections.flatMap((s, k) => (s.name === name ? [k] : [])); return same.every((k) => all.includes(k)) ? name : `${name} ${same.indexOf(i) + 1}`; }))];
/** Where the module itself is heard: not in the sections that have a variation. */
function heardIn(p: Patch, n: Node | undefined): string[] { if (!n || p.sections.length < 2) return []; const all = p.sections.flatMap((_, i) => (slotIn(n, i) ? [] : [i])); return all.length === p.sections.length ? [] : names(p, all); }

/** One by one, in the order that a song is made: what is played, then how it sounds. */
export function itemsOf(p: Patch | undefined, j: Jam, by: string, called: (to: string) => string | undefined = () => undefined): Item[] {
  const mine = ofPart(j, by), out: Item[] = [];
  if (p) {
    const lots = new Map<string, Lot>(), put = (id: string, node: string, m: Mark) => { const l = lots.get(id) ?? { id, marks: [] }; lots.set(id, l); l.marks.push([node, m]); };
    for (const [id, list] of Object.entries(mine.marks)) {
      const n = find(p, id);
      for (const m of list) {
        // A variation is one thing together with the sections that have it: the one is nothing without the other.
        const slot = m.key === "@of" ? String(m.now || "") : m.key[0] === "@" ? m.key[1] : undefined;
        if (slot !== undefined) put("slot " + (slot || "none"), id, m);
        else if (n && inPhrase(n.type, m.key)) put("phrase " + id, id, m);
        else put(m.key.startsWith("kit.pads.") ? `pad ${id} ${m.at}` : `knob ${id} ${m.key}`, id, m);
      }
    }
    for (const l of lots.values()) {
      const jam = cut(l.marks), [id, first] = l.marks[0], was = clean(p, jam), now = again(p, jam), a = find(was, id), b = find(now, id), n = b ?? a, [kind, which] = l.id.split(" "), base = { id: l.id, by, jam, sounds: soundsOf(jam), here: count(p, jam, by).here > 0 };
      if (kind === "slot") {
        const moved = [...new Set(l.marks.filter(([, m]) => m.key === "@of").map(([, m]) => +m.at))].sort((x, y) => x - y), has = b ? now.sections.flatMap((_, i) => (slotIn(b, i) === (which === "none" ? "" : which) ? [i] : [])) : [], at = moved[0] ?? has[0] ?? -1, [before, after] = a && b && at >= 0 ? level(dots(a, at), dots(b, at)) : [];
        const fresh = l.marks.some(([, m]) => m.key.length === 2 && !m.base), gone = l.marks.some(([, m]) => m.key.length === 2 && !m.now);
        out.push({ ...base, name: which === "none" ? "No variation" : "Variation " + which, now: which === "none" ? "These sections play the same as the rest" : gone ? "No section has it any more" : fresh ? "New" : moved.length ? "In other sections" : inWords(before, after), where: names(now, moved.length && !fresh ? moved : has), before, after });
      } else if (kind === "phrase") {
        const [before, after] = level(dots(a, -1), dots(b, -1));
        out.push({ ...base, name: n ? "Phrase: " + title(n) : "A phrase", now: inWords(before, after), where: heardIn(now, b), before, after });
      } else if (kind === "pad") {
        const sound = l.marks.find(([, m]) => m.key.endsWith(".sound"))?.[1];
        out.push({ ...base, name: `Pad ${+first.at + 1}`, now: sound ? (sound.now ? (base.sounds.length ? "A new recording" : "Another sound") : "Emptied") : "Sounds different", where: [] });
      } else {
        const a_ = n && moduleOf(n).params.find((k) => k.key === first.key), say = (v: unknown) => (a_ && v !== undefined && v !== null ? shown(a_, v) : String(v ?? "")), name = n ? `${title(n)}: ${a_?.full ?? a_?.label ?? first.key}` : "A knob";
        out.push({ ...base, name, was: say(a ? readIn(a, first.key, first.at) : first.base), now: say(first.now), where: [] });
      }
    }
    // What was plugged in together stays together.
    const extra = mine.extra.map((e) => new Set([e]));
    for (const e of mine.extra) for (const k of mine.extra) if (e !== k && [...e.cables, ...e.cut].some((c) => c.from === k.node.id || c.to === k.node.id)) { const a = extra.find((s) => s.has(e))!, b = extra.find((s) => s.has(k))!; if (a !== b) { for (const m of b) a.add(m); extra.splice(extra.indexOf(b), 1); } }
    for (const set of extra) {
      const list = mine.extra.filter((e) => set.has(e)), e = list[0], jam: Jam = { marks: {}, extra: list, turned: [] }, n = find(p, e.node.id) ?? e.node, points: number[] | undefined = Array.isArray(n.values.points) ? n.values.points : undefined,
        to = points && e.cables.map((c) => ({ n: find(p, c.to), port: c.port })).find((k) => k.n), knob = to && moduleOf(to.n!).params.find((k) => to.port.endsWith(k.key)), [, after] = points ? [] : level(undefined, dots(n, -1)), sounds = soundsIn(n.values).filter((s) => s);
      out.push({ id: "new " + e.node.id, by, name: to ? `Curve for ${title(to.n!)}${knob ? ": " + (knob.full ?? knob.label) : ""}` : "New: " + title(n), now: points ? "Goes round with the song" : sounds.length ? `${sounds.length} new recording${sounds.length > 1 ? "s" : ""}` : "Was not there", where: [], ...(points ? { lineAfter: points } : { after }), sounds: [...new Set(sounds)], jam, here: count(p, jam, by).here > 0 });
    }
  }
  const spoken = (to: string) => called(to) ?? placeIn(to).join(": ").replace(/^track:/, "");
  const percent = (to: string, v?: number) => (v === undefined ? (to.startsWith("fx/") ? "0" : "as it was") : String(Math.round(v * 100)));
  for (const t of mine.turned) { out.push({ id: "turned " + t.to, by, name: spoken(t.to), was: percent(t.to, t.base), now: percent(t.to, t.now), where: [], sounds: [], jam: { marks: {}, extra: [], turned: [t] }, here: true }); }
  const line = (c?: Curve) => c && [...c.points];
  for (const t of mine.drawn ?? []) { out.push({ id: "drawn " + t.to, by, name: "Curve for " + spoken(t.to), now: !t.now ? "Taken away" : t.base ? "Another curve" : "New", where: [], lineBefore: line(t.base), lineAfter: line(t.now), sounds: [], jam: { marks: {}, extra: [], turned: [], drawn: [t] }, here: true }); }
  const order = ["phrase", "slot", "new", "pad", "knob", "turned", "drawn"];
  return out.sort((a, b) => order.indexOf(a.id.split(" ")[0]) - order.indexOf(b.id.split(" ")[0]));
}
