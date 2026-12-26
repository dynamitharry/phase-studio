// The sound of the room itself, worked out from its size, how long it rings and
// what the walls are made of. It is an approximation: no real room is measured.
import type { Room } from "./room";

/** A repeatable stream of chance, so that the same room always sounds the same. */
function chance(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
}
/** The answer of the room to one click, for the left and the right ear. As loud whatever its length. */
export function impulse(room: Room, rate: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const long = Math.max(256, Math.ceil(rate * Math.min(8, room.decay * 1.15))),
    start = Math.floor(rate * Math.min(0.06, room.size / 343 / 2)),
    swell = Math.max(1, rate * Math.min(0.05, room.size / 343));
  return [11, 97].map((seed) => {
    const next = chance(seed),
      out = new Float32Array(new ArrayBuffer((long + start) * 4));
    let low = 0,
      energy = 0;
    for (let i = 0; i < long; i++) {
      const t = i / rate,
        // What is soft takes the treble first, and more of it for every time round.
        dull = Math.min(0.985, room.absorb * (0.45 + 0.5 * Math.min(1, t / (0.35 * room.decay))));
      low += (next() - low) * (1 - dull);
      const v = low * 10 ** ((-3 * t) / room.decay) * Math.min(1, i / swell);
      out[start + i] = v;
      energy += v * v;
    }
    const k = 1 / Math.sqrt(energy || 1);
    for (let i = 0; i < out.length; i++) out[i] *= k;
    return out;
  }) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
}
/** The first answers from the four walls: how late, how loud and from which side. */
export function early(room: Room, l: { at: [number, number, number]; turn: number }) {
  const half = room.size / 2,
    clamp = (v: number) => Math.max(0.4, v),
    hard = (1 - room.absorb) ** 0.7;
  return [
    { far: clamp(half - l.at[0]), toward: 90 },
    { far: clamp(half + l.at[0]), toward: -90 },
    { far: clamp(half - l.at[2]), toward: 0 },
    { far: clamp(half + l.at[2]), toward: 180 },
  ].map(({ far, toward }) => ({
    late: Math.min(0.12, (2 * far) / 343 + 0.004),
    loud: (hard * 0.5) / (1 + far / 3),
    pan: Math.sin(((toward - l.turn) * Math.PI) / 180) * 0.85,
  }));
}
/** Whether two rooms are so alike that nobody would hear the change. */
export const near = (a: Room | undefined, b: Room) =>
  !!a && Math.abs(a.size - b.size) < 0.04 * b.size && Math.abs(a.decay - b.decay) < 0.04 * b.decay && Math.abs(a.absorb - b.absorb) < 0.02;
