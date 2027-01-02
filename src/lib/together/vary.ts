// A little different, a fill, or nothing at all: whole phrases at once, told as changes. How much
// may be different has a limit, so that it is still the same phrase afterwards.
import { around, between, held, pace, tones, type Change } from "./score";

type Data = Record<string, any>;
const some = <T>(list: T[], much: number, luck: () => number): T[] => {
  const left = [...list], out: T[] = [];
  for (let n = Math.max(1, Math.round(list.length * much)); n > 0 && left.length; n--) out.push(left.splice(Math.floor(luck() * left.length), 1)[0]);
  return out;
};
const fit = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
/** `much` is how many of the notes may change, at the most: 0.3 is three in ten. */
export function varied(type: string, d: Data, much = 0.3, luck: () => number = Math.random): Change[] {
  const n: Data = structuredClone(d),
    by = () => (luck() < 0.5 ? -1 : 1);
  if (type === "steps") {
    const on = held(d),
      sounding = upTo(d.length).filter((i) => d.notes[i] !== null && !on[i]),
      rests = upTo(d.length).filter((i) => i > 0 && d.notes[i] === null);
    for (const i of some(sounding, much, luck)) {
      const how = luck();
      if (how < 0.6) n.notes[i] = fit(d.notes[i] + by() * (luck() < 0.7 ? 1 : 2), 0, 12);
      else if (how < 0.8) n.force[i] = +fit(d.force[i] + by() * 0.25, 0.2, 1).toFixed(2);
      else if (rests.length && sounding.length) { const to = rests[Math.floor(luck() * rests.length)]; n.notes[to] = d.notes[i]; n.force[to] = 0.7; }
    }
  } else if (type === "drums") {
    for (const r of upTo(5)) {
      const row = upTo(d.lengths[r]).map((i) => r * 16 + i),
        hits = row.filter((i) => d.rows[i] > 0), empty = row.filter((i) => d.rows[i] === 0 && i % 4);
      if (!hits.length) continue;
      if (r > 0) for (const i of some(empty, much * 0.15, luck)) n.rows[i] = 0.4;
      for (const i of some(hits.filter((i) => i % 16), much * 0.5, luck)) n.rows[i] = +fit(d.rows[i] + by() * 0.3, 0.2, 1).toFixed(2);
    }
  } else if (type === "euclid") n.turn = (d.turn + 1 + Math.floor(luck() * Math.max(1, d.steps - 1))) % d.steps;
  else if (type === "chords") for (const i of some(upTo(d.count).slice(1), much, luck)) luck() < 0.5 ? (n.inversion[i] = (d.inversion[i] + 1) % 3) : (n.chords[i] = fit(d.chords[i] + by() * 2, -7, 14));
  else if (type === "arp") (n.direction = "Shuffle"), (n.seed = Math.floor(luck() * 1e9));
  else if (type === "kept") {
    const all = Object.entries<number[]>(d.notes);
    for (const [k, v] of some(all, much, luck)) { const [at, up] = k.split("|").map(Number), to = `${at}|${up + by() * (luck() < 0.7 ? 1 : 2)}`; if (!n.notes[to]) delete n.notes[k], (n.notes[to] = v); }
  } else if (type === "pads") {
    const all = Object.entries<number[]>(d["kit.hits"]), long = d["kit.bars"] * 16;
    for (const [k, [force, l]] of some(all.filter(([k]) => +k.split("|")[0] % 4), much, luck)) { const [at, pad, up] = k.split("|").map(Number), to = `${(at + by() + long) % long}|${pad}|${up}`; if (!n["kit.hits"][to]) delete n["kit.hits"][k], (n["kit.hits"][to] = [fit(force, 0.3, 1), l]); }
  }
  return between(d, n);
}
/** The end of the phrase gets busy. Everything before it stays. */
export function filled(type: string, d: Data, luck: () => number = Math.random): Change[] {
  const n: Data = structuredClone(d);
  if (type === "drums") {
    for (let i = 10; i < 16; i++) (n.rows[16 + i] = +(0.45 + (i - 10) * 0.1).toFixed(2)), (n.rows[i] = i % 4 ? 0 : d.rows[i]);
    n.lengths[1] = 16, (n.roll[16 + 15] = 2), (n.chance = d.chance.map((v: number, i: number) => (i >= 16 && i < 32 ? 1 : v)));
  } else if (type === "steps") {
    const last = tones("steps", d).at(-1)?.up ?? 0, from = Math.max(1, d.length - Math.max(2, Math.round(d.length / 4)));
    for (let i = from; i < d.length; i++) (n.notes[i] = fit(last + (i - from), 0, 12)), (n.holds[i] = 0), (n.poly[i] = 0), (n.force[i] = 0.8);
  } else if (type === "pads") {
    const long = d["kit.bars"] * 16, known = Object.keys(d["kit.hits"]).map((k) => +k.split("|")[1]), pad = known.length ? known[Math.floor(luck() * known.length)] : 0;
    for (let i = long - 4; i < long; i++) n["kit.hits"][`${i}|${pad}|0`] = [+(0.55 + (i - long + 4) * 0.13).toFixed(2), 1];
  } else if (type === "euclid") n.pulses = Math.min(d.steps, d.pulses + Math.ceil(d.steps / 4));
  else return varied(type, d, 0.5, luck);
  return between(d, n);
}
export function emptied(type: string, d: Data): Change[] {
  if (type === "steps") return upTo(64).flatMap((i): Change[] => [...(d.notes[i] !== null ? [["notes", i, null] as Change] : []), ...(d.poly[i] ? [["poly", i, 0] as Change] : []), ...(d.holds[i] ? [["holds", i, 0] as Change] : []), ...(d.slide[i] ? [["slide", i, 0] as Change] : [])]);
  if (type === "drums") return upTo(80).flatMap((i): Change[] => (d.rows[i] ? [["rows", i, 0]] : []));
  if (type === "kept") return Object.keys(d.notes).map((k): Change => ["notes", k, null]);
  if (type === "pads") return Object.keys(d["kit.hits"]).map((k): Change => ["kit.hits", k, null]);
  if (type === "arp") return upTo(d.length).map((i): Change => ["order", i, null]).concat([["direction", -1, "Custom"]]);
  return [];
}
/** Bars until it begins again, all its rows together. */
export function longest(type: string, d: Data): number {
  const rows = type === "drums" ? upTo(5).filter((r) => d.rows.slice(r * 16, r * 16 + d.lengths[r]).some((v: number) => v > 0)) : [0],
    each = (rows.length ? rows : [0]).map((r) => around(type, d, r) / pace(type, d)),
    long = Math.max(...each);
  return long > 0 ? long : 1;
}
