// A phrase bent by hand: busier or calmer, higher or lower, earlier and later, less certain. Each
// of them by itself, within what somebody has marked, and never what they have pinned. It always
// begins from the phrase as it was, so that going back with a knob goes all the way back.
import { between, held, type Change } from "./score";
import type { Tune } from "./wire";

type Data = Record<string, any>;
export type Bend = {
  /** Fewer notes or more, from -1 to 1. */ density: number;
  /** Steps of the scale, up or down. */ register: number;
  /** How many of the notes come at another time, and how many are other notes. */ rhythm: number; notes: number;
  /** How likely they are. One is always. */ chance: number;
  seed: number;
};
export const straight = (seed = 1): Bend => ({ density: 0, register: 0, rhythm: 0, notes: 0, chance: 1, seed });
export const isStraight = (b: Bend) => !b.density && !b.register && !b.rhythm && !b.notes && b.chance === 1;
/** What somebody works in: from one step until another, and what stays as it is: "4" is a step in every row, "1/4" a step in one, "1/" all of a row. */
export type Area = { from: number; to: number; pins: ReadonlySet<string> };
/** What there is to bend in each kind. */
export const bends: Record<string, (keyof Omit<Bend, "seed">)[]> = {
  steps: ["density", "register", "rhythm", "notes", "chance"], kept: ["density", "register", "rhythm", "notes"],
  drums: ["density", "rhythm", "chance"], pads: ["density", "rhythm"], euclid: ["density", "rhythm"], chords: ["register", "notes"],
};
type Event = { at: number; row: number; ups: number[]; long: number; force: number; chance?: number; key?: string };
const fit = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  upTo = (n: number) => Array.from({ length: n }, (_, i) => i),
  /** The same place always draws the same lot. */
  lot = (seed: number, a: number, b = 0) => { let x = (Math.imul(seed + 11, 374761393) ^ Math.imul(a + 1, 668265263) ^ Math.imul(b + 5, 2147483647)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** How much the bar leans on a step: the first of it most. */
const weight = (at: number, bar: number) => (at % bar === 0 ? 1 : at % (bar / 2) === 0 ? 0.8 : at % (bar / 4) === 0 ? 0.6 : at % (bar / 8) === 0 ? 0.3 : 0);
/** Notes of the scale above or below a note, whatever it is counted in. */
export function along(t: Tune, up: number, by: number): number {
  if (t.unit === "scale" || !by) return up + by;
  const note = t.unit === "half" ? t.base + up : up, n = t.scale.length, home = Math.floor((note - t.root) / 12) * 12 + t.root;
  let i = 0;
  while (i < n - 1 && home + t.scale[i + 1] <= note) i++;
  const k = i + by, to = home + 12 * Math.floor(k / n) + t.scale[((k % n) + n) % n];
  return t.unit === "half" ? to - t.base : to;
}
export const longOf = (type: string, d: Data): number => (type === "steps" ? d.length : type === "kept" ? d.bars * 16 : type === "pads" ? d["kit.bars"] * 16 : type === "chords" ? d.count : type === "euclid" ? d.steps : 16);
const barOf = (type: string, d: Data) => (type === "steps" ? d.beat || d.length / d.bars : 16);

/** The phrase as things that begin, and how one of them is put in or taken away. */
function opened(type: string, n: Data): { all: Event[]; rows: number[]; free: (at: number, row: number) => boolean; take: (e: Event) => void; put: (e: Event) => void } | undefined {
  if (type === "steps") {
    const on = () => held(n);
    const all = on().flatMap((h: boolean, i: number): Event[] => { if (h || (n.notes[i] === null && !n.poly[i])) return []; let long = 1; while (on()[i + long]) long++; const ups = new Set<number>(n.notes[i] === null ? [] : [n.notes[i]]); for (const k of upTo(13)) if (n.poly[i] & (1 << k)) ups.add(k); return [{ at: i, row: 0, ups: [...ups], long, force: n.force[i], chance: n.chance[i] }]; });
    return {
      all, rows: [0], free: (at) => at < n.length && n.notes[at] === null && !n.poly[at] && !on()[at],
      take: (e) => { for (let i = e.at + e.long - 1; i >= e.at; i--) { if (i > e.at) n.holds[i] = 0; n.notes[i] = null, (n.poly[i] = 0), (n.slide[i] = 0); } n.chance[e.at] = 1; },
      put: (e) => { n.notes[e.at] = e.ups[0], (n.poly[e.at] = e.ups.length > 1 ? e.ups.reduce((a, k) => a | (1 << k), 0) : 0), (n.holds[e.at] = 0), (n.force[e.at] = e.force), (n.chance[e.at] = e.chance ?? 1); for (let i = e.at + 1; i < e.at + e.long && i < n.length && n.notes[i] === null; i++) n.holds[i] = 1; },
    };
  }
  if (type === "kept") {
    const key = (e: Event) => e.key ?? `${+(e.at / 16).toFixed(4)}|${e.ups[0]}`, all = Object.entries<number[]>(n.notes).map(([k, [long, force]]): Event => { const [at, up] = k.split("|").map(Number); return { at: at * 16, row: 0, ups: [up], long: long * 16, force, key: k }; }).filter((e) => e.at < n.bars * 16);
    return { all, rows: [0], free: (at) => !Object.keys(n.notes).some((k) => Math.abs(+k.split("|")[0] * 16 - at) < 0.5), take: (e) => void delete n.notes[key(e)], put: (e) => void (n.notes[key({ ...e, key: undefined })] = [e.long / 16, e.force]) };
  }
  if (type === "drums") {
    const all = upTo(5).flatMap((row) => upTo(n.lengths[row]).filter((i) => n.rows[row * 16 + i] > 0).map((at): Event => ({ at, row, ups: [], long: 1, force: n.rows[row * 16 + at], chance: n.chance[row * 16 + at] })));
    return { all, rows: [...new Set(all.map((e) => e.row))], free: (at, row) => at < n.lengths[row] && !n.rows[row * 16 + at], take: (e) => ((n.rows[e.row * 16 + e.at] = 0), void (n.chance[e.row * 16 + e.at] = 1)), put: (e) => ((n.rows[e.row * 16 + e.at] = e.force), void (n.chance[e.row * 16 + e.at] = e.chance ?? 1)) };
  }
  if (type === "pads") {
    const hits = () => n["kit.hits"] as Record<string, number[]>, all = Object.entries(hits()).map(([k, [force, long]]): Event => { const [at, row, up] = k.split("|").map(Number); return { at, row, ups: [up], long, force, key: k }; }).filter((e) => e.at < n["kit.bars"] * 16);
    return { all, rows: [...new Set(all.map((e) => e.row))], free: (at, row) => !Object.keys(hits()).some((k) => +k.split("|")[1] === row && Math.abs(+k.split("|")[0] - at) < 0.5), take: (e) => void delete hits()[e.key ?? `${e.at}|${e.row}|${e.ups[0] ?? 0}`], put: (e) => void (hits()[`${+e.at.toFixed(4)}|${e.row}|${e.ups[0] ?? 0}`] = [e.force, e.long]) };
  }
}
/** What begins in a phrase, and where, for a picture of it. Sounds of a kit stand above each other. */
export function beginnings(type: string, d: Data): { long: number; list: { at: number; long: number; up: number }[] } | undefined {
  const o = opened(type, structuredClone(d));
  return o && { long: Math.max(1, longOf(type, d)), list: o.all.flatMap((e) => (type === "drums" || type === "pads" || !e.ups.length ? [{ at: e.at, long: e.long, up: -e.row }] : e.ups.map((up) => ({ at: e.at, long: e.long, up })))) };
}
export const pinned = (pins: ReadonlySet<string>, at: number, row = 0) => pins.has(String(Math.round(at))) || pins.has(`${row}/${Math.round(at)}`) || pins.has(`${row}/`);

/** What has to be written for the phrase to be bent like this. */
export function bent(type: string, d: Data, b: Bend, area: Area, t: Tune): Change[] {
  const n: Data = structuredClone(d), inside = (at: number) => at >= area.from && at < area.to, loose = (at: number, row = 0) => inside(at) && !pinned(area.pins, at, row), bar = barOf(type, d);
  if (type === "euclid") { n.pulses = fit(Math.round(d.pulses + (b.density > 0 ? (d.steps - d.pulses) * b.density : (d.pulses - 1) * b.density)), 1, d.steps), (n.turn = (d.turn + Math.round(b.rhythm * (d.steps - 1))) % d.steps); return between(d, n); }
  if (type === "chords") {
    for (const i of upTo(d.count)) if (loose(i)) {
      if (b.register) (n.inversion[i] = fit(d.inversion[i] + Math.round(Math.abs(b.register) / 2), 0, 4)), b.register < 0 && (n.chords[i] = fit(d.chords[i] - (t.scale.length || 7), -7, 14));
      if (i && b.notes > lot(b.seed, i, 3)) n.chords[i] = fit(n.chords[i] + (lot(b.seed, i, 4) < 0.5 ? -2 : 2), -7, 14);
    }
    return between(d, n);
  }
  const o = opened(type, n);
  if (!o) return [];
  const mine = o.all.filter((e) => loose(e.at, e.row)), all = [...mine],
    heights = o.all.flatMap((e) => e.ups), low = Math.min(...heights), high = Math.max(...heights), within = (v: number) => (type === "steps" ? fit(v, Math.max(0, low), Math.min(12, high)) : fit(v, low, high));
  const drop = (e: Event) => { o.take(e); all.splice(all.indexOf(e), 1); }, add = (e: Event) => { o.put(e); all.push(e); };
  // The soft ones off the beat go first, and those that were played hard on it are the last.
  if (b.density < 0) for (const e of [...mine].sort((x, y) => x.force + weight(x.at, bar) + lot(b.seed, x.at, x.row) * 0.3 - (y.force + weight(y.at, bar) + lot(b.seed, y.at, y.row) * 0.3)).slice(0, Math.round(mine.length * -b.density))) drop(e);
  else if (b.density > 0) {
    const empty = o.rows.flatMap((row) => upTo(Math.floor(longOf(type, d))).filter((at) => loose(at, row) && o.free(at, row)).map((at) => ({ at, row }))).sort((x, y) => lot(b.seed, y.at, y.row) + weight(y.at, bar) * 0.5 - lot(b.seed, x.at, x.row) - weight(x.at, bar) * 0.5);
    for (const { at, row } of empty.slice(0, Math.round(empty.length * b.density * 0.8))) {
      const near = [...o.all.filter((e) => e.row === row)].sort((x, y) => Math.abs(x.at - at) - Math.abs(y.at - at))[0];
      add({ at, row, ups: type === "drums" ? [] : type === "pads" ? [near?.ups[0] ?? 0] : [within(along(t, near?.ups[0] ?? 0, [-1, 0, 1, 2][Math.floor(lot(b.seed, at, 9) * 4)]))], long: 1, force: 0.5, chance: 1 });
    }
  }
  if (b.rhythm) for (const e of [...all]) {
    if (e.at % bar === 0 || lot(b.seed, e.at, e.row + 20) >= b.rhythm) continue;
    const by = (lot(b.seed, e.at, e.row + 40) < 0.5 ? -1 : 1) * (b.rhythm > 0.6 && lot(b.seed, e.at, e.row + 60) < 0.4 ? 2 : 1), to = [e.at + by, e.at - by].find((at) => at >= 0 && loose(at, e.row) && o.free(at, e.row));
    if (to !== undefined) drop(e), add({ ...e, at: to, key: undefined });
  }
  if (b.notes || b.register) for (const e of [...all]) {
    if (type === "drums" || type === "pads") break;
    const by = b.notes > lot(b.seed, e.at, 80) ? [-2, -1, 1, 2][Math.floor(lot(b.seed, e.at, 81) * 4)] : 0, size = t.unit === "scale" ? t.scale.length : 12;
    const ups = e.ups.map((v) => { let to = along(t, by ? within(along(t, v, by)) : v, Math.round(b.register)); if (type === "steps") { while (to > 12) to -= size; while (to < 0) to += size; } return to; });
    if (ups.some((v, i) => v !== e.ups[i])) drop(e), add({ ...e, ups: [...new Set(ups)], key: undefined });
  }
  if (b.chance < 1) for (const e of [...all]) if (e.force < 0.95 || weight(e.at, bar) < 0.6) o.take(e), o.put({ ...e, chance: +(b.chance * (e.chance ?? 1)).toFixed(2) });
  return between(d, n);
}

// --- what each of them does best -------------------------------------------------------------
export type Role = "bass" | "chords" | "drums" | "pads" | "line";
export const roleOf = (type: string, t: Tune): Role => (type === "drums" || type === "pads" || type === "chords" ? type : t.base < 45 ? "bass" : "line");
export const moves: Record<Role, [id: string, name: string, says: string][]> = {
  bass: [["pickup", "Pickup", "Climbs to the next bar"], ["octaves", "Octaves", "Every other note an octave away"], ["roots", "Roots", "The first note, on every beat"]],
  line: [["pickup", "Pickup", "Climbs to the next bar"], ["answer", "Answer", "The second half turns the first upside down"], ["sparse", "Breathe", "Only what is on the beat"]],
  chords: [["open", "Open", "The voices further apart"], ["turn", "Turn over", "The lowest note goes to the top"], ["close", "Close", "As near as they can be"]],
  drums: [["ghosts", "Ghosts", "Soft ones between the beats"], ["half", "Half time", "The snare once in the bar"], ["nokick", "No kick", "Everything but the kick"], ["roll", "Roll", "The last step runs"]],
  pads: [["stutter", "Stutter", "The last hit again and again"], ["mirror", "Mirror", "Backwards in time"], ["offbeat", "Off the beat", "Everything half a beat later"]],
};
/** One of them, in what is marked. Nothing that is pinned. */
export function moved(type: string, d: Data, id: string, area: Area, t: Tune): Change[] {
  const n: Data = structuredClone(d), loose = (at: number, row = 0) => at >= area.from && at < area.to && !pinned(area.pins, at, row), bar = barOf(type, d), size = t.scale.length;
  if (type === "chords") { for (const i of upTo(d.count)) if (loose(i)) id === "open" ? (n.spread[i] = Math.min(2, d.spread[i] + 1)) : id === "close" ? ((n.spread[i] = 0), (n.inversion[i] = 0)) : (n.inversion[i] = (d.inversion[i] + 1) % 4); return between(d, n); }
  const o = opened(type, n);
  if (!o) return [];
  const mine = o.all.filter((e) => loose(e.at, e.row)), end = Math.min(area.to, Math.floor(longOf(type, d))), first = o.all.find((e) => e.ups.length)?.ups[0] ?? 0;
  const set = (at: number, row: number, e: Partial<Event>) => { if (!loose(at, row)) return; for (const k of o.all.filter((k) => k.row === row && at >= k.at && at < k.at + k.long && loose(k.at, row))) o.take(k); if (o.free(at, row)) o.put({ at, row, ups: [0], long: 1, force: 0.8, chance: 1, ...e }); };
  if (id === "pickup") { const k = Math.max(2, Math.round(bar / 4)); for (const i of upTo(k)) set(end - k + i, 0, { ups: [along(t, first, i + (type === "steps" && first + k > 12 ? -k : 0))].map((v) => (type === "steps" ? fit(v, 0, 12) : v)), force: +(0.55 + (0.4 * (i + 1)) / k).toFixed(2) }); }
  else if (id === "octaves") mine.forEach((e, i) => { if (i % 2) { const by = t.unit === "scale" ? size : 12, up = e.ups[0] + by; o.take(e), o.put({ ...e, ups: [type === "steps" && up > 12 ? e.ups[0] - by >= 0 ? e.ups[0] - by : e.ups[0] : up], key: undefined }); } });
  else if (id === "roots" || id === "sparse") { for (const e of mine) if (id === "roots" || e.at % (bar / 4)) o.take(e); if (id === "roots") for (let at = Math.ceil(area.from / (bar / 4)) * (bar / 4); at < end; at += bar / 4) if (Number.isInteger(at) && loose(at) && o.free(at, 0)) o.put({ at, row: 0, ups: [first], long: 1, force: at % bar ? 0.8 : 1, chance: 1 }); }
  else if (id === "answer") { const mid = area.from + Math.floor((end - area.from) / 2), head = o.all.filter((e) => e.at >= area.from && e.at < mid); for (const e of mine) if (e.at >= mid) o.take(e); for (const e of head) { const at = e.at + mid - area.from; if (at < end && loose(at) && o.free(at, 0)) o.put({ ...e, at, ups: e.ups.map((v) => { const to = along(t, first, -(v - first)); return type === "steps" ? fit(to < 0 ? to + size : to, 0, 12) : to; }), key: undefined }); } }
  else if (id === "ghosts") { for (const at of [3, 6, 7, 9, 11, 14, 15]) if (loose(at, 1) && o.free(at, 1)) o.put({ at, row: 1, ups: [], long: 1, force: 0.25, chance: 1 }); }
  else if (id === "half") { for (const e of mine) if (e.row === 1 || e.row === 2 || (e.row === 0 && e.at)) o.take(e); set(8, 1, { ups: [], force: 1 }), set(10, 0, { ups: [], force: 0.7 }); }
  else if (id === "nokick") { for (const e of mine) if (e.row === 0) o.take(e); }
  else if (id === "roll") { const row = o.rows.includes(1) ? 1 : (o.rows[0] ?? 1), at = Math.min(end, d.lengths[row]) - 1; set(at, row, { ups: [], force: 0.8 }); if (loose(at, row)) n.roll[row * 16 + at] = 4; }
  else if (id === "stutter") { const last = [...mine].sort((a, b) => a.at - b.at).at(-1); if (last) for (let at = Math.round(last.at) + 1; at < end && at < last.at + 5; at++) if (loose(at, last.row) && o.free(at, last.row)) o.put({ ...last, at, force: +(last.force * 0.8).toFixed(2), key: undefined }); }
  else if (id === "mirror" || id === "offbeat") { for (const e of mine) o.take(e); for (const e of mine) { const wide = end - area.from, at = id === "mirror" ? area.from + end - 1 - Math.round(e.at) : area.from + ((Math.round(e.at) + 2 - area.from) % wide); if (loose(at, e.row) && o.free(at, e.row)) o.put({ ...e, at, key: undefined }); else if (o.free(e.at, e.row)) o.put(e); } }
  return between(d, n);
}
