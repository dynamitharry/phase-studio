// Ways to put the pieces of a loop together again.
import type { Piece } from "./find";
export const STEPS = 32,
  PIECES = 16,
  REST = -1;
/** How a piece is played: as it is, backwards, or begun again two or four times. */
export const turns = ["as it is", "backwards", "twice", "four times"] as const;
/** Every piece has a colour of its own, the same wherever it is seen. */
export const pieceHue = (i: number) => `hsl(${(255 + i * 22.5) % 360} 85% 70%)`;
export type Order = { order: number[]; turn: number[] };
export const plainOrder = (): Order => ({ order: Array.from({ length: STEPS }, (_, i) => i % PIECES), turn: Array(STEPS).fill(0) });
export const flips = [
  { name: "As it was", blurb: "The loop, untouched" },
  { name: "Shuffled", blurb: "New places, same groove" },
  { name: "Stutter", blurb: "It gets stuck, on purpose" },
  { name: "Backwards", blurb: "Some of it goes the other way" },
  { name: "Hook", blurb: "One moment, over and over" },
  { name: "Holes", blurb: "Half of it, and room for more" },
] as const;
export type Flip = (typeof flips)[number]["name"];
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** The same flip and number give the same order, so that going back is possible. */
export function flipped(name: Flip, pieces: Piece[], turn = 0): Order {
  const out = plainOrder(),
    { order, turn: how } = out,
    chance = dice(turn * 7919 + name.length * 104729 + 1),
    pick = <T>(list: T[]) => list[Math.floor(chance() * list.length)],
    all = Array.from({ length: PIECES }, (_, i) => i),
    hard = [...all].sort((a, b) => pieces[b].hit + pieces[b].low * 0.5 - pieces[a].hit - pieces[a].low * 0.5),
    strong = hard.slice(0, 6);
  if (name === "Shuffled") {
    // In twos, so that what was played together stays together. A strong one takes the place of a strong one.
    const weight = (i: number) => pieces[i].hit + pieces[i].low * 0.6,
      twos = [0, 2, 4, 6, 8, 10, 12, 14];
    for (let bar = 0; bar < STEPS; bar += 8)
      for (let i = 0; i < 8; i += 2) {
        const was = (bar + i) % PIECES;
        // The first beat stays, or nobody knows where it begins.
        if ((i === 0 && bar % 16 === 0) || chance() < 0.2) continue;
        const like = twos.filter((t) => t !== was).sort((a, b) => Math.abs(weight(a) - weight(was)) - Math.abs(weight(b) - weight(was))),
          from = pick(like.slice(0, 4));
        (order[bar + i] = from), (order[bar + i + 1] = chance() < 0.25 ? pick(strong) : from + 1);
      }
  } else if (name === "Stutter") {
    for (let bar = 0; bar < STEPS; bar += 8) {
      const from = pick([2, 4, 4, 6]),
        what = (bar + pick([0, 0, 2, 4])) % PIECES;
      for (let i = from; i < Math.min(8, from + 2); i++) order[bar + i] = what;
      how[bar + 7] = bar % 16 === 8 ? 3 : 2;
      if (chance() < 0.5) how[bar + from] = 2;
    }
    // The end of it all is a roll.
    (order[29] = order[28]), (how[28] = 2), (how[29] = 2), (order[30] = order[31] = order[28]), (how[30] = how[31] = 3);
  } else if (name === "Backwards") {
    for (let bar = 0; bar < STEPS; bar += 8) {
      const at = pick([2, 4, 6]);
      for (const i of [at, at + 1]) {
        order[bar + i] = (bar + (2 * at + 1 - i)) % PIECES;
        how[bar + i] = 1;
      }
      if (chance() < 0.6) (how[bar + 7] = 1);
    }
  } else if (name === "Hook") {
    const hook = hard[turn % 6] & ~1,
      next = pick(strong.filter((s) => (s & ~1) !== hook)) ?? (hook + 2) % PIECES;
    const shape = pick([[0, 1, 2, 0, 1, -1, 0, 1], [0, 1, -1, 0, 1, 0, 1, 2], [0, 1, 2, 3, -1, 0, 1, 1]]);
    for (let i = 0; i < STEPS; i++) order[i] = shape[i % 8] < 0 ? REST : (hook + shape[i % 8]) % PIECES;
    for (const i of [14, 30]) (order[i] = next), (order[i + 1] = (next + 1) % PIECES);
    how[31] = 2;
  } else if (name === "Holes") {
    const keep = new Set<number>([0]);
    for (const i of hard) if (keep.size < 7) keep.add(i);
    for (let i = 0; i < STEPS; i++) if (!keep.has(i % PIECES)) order[i] = REST;
    for (let bar = 8; bar < STEPS; bar += 8) if (chance() < 0.7) order[bar + pick([3, 5, 7])] = pick(strong);
  }
  return out;
}
/** Those steps as few and long pieces: what follows on in the recording is played in one go. In bars. */
export type Played = { at: number; long: number; from: number; to: number; back: boolean; step: number };
export function playedFrom(order: number[], turn: number[], bars: number, length: number): Played[][] {
  const each = bars / PIECES,
    per = PIECES / bars,
    out: Played[][] = Array.from({ length: Math.max(1, Math.round(length * each)) }, () => []);
  for (let i = 0; i < length; i++) {
    const what = order[i];
    if (what < 0) continue;
    const bar = out[Math.floor(i / per)],
      at = (i % per) * each,
      how = turn[i],
      last = bar.at(-1),
      a = what / PIECES,
      b = (what + 1) / PIECES,
      touch = last && Math.abs(last.at + last.long - at) < 1e-9;
    if (how >= 2) {
      const many = how === 2 ? 2 : 4;
      for (let k = 0; k < many; k++) bar.push({ at: at + (k * each) / many, long: each / many, from: a, to: a + 1 / PIECES / many, back: false, step: i });
    } else if (touch && !how && turn[i - 1] === 0 && last.to === a) (last.long += each), (last.to = b);
    else if (touch && how === 1 && turn[i - 1] === 1 && last.from === b) (last.long += each), (last.from = a);
    else bar.push({ at, long: each, from: a, to: b, back: how === 1, step: i });
  }
  return out;
}
