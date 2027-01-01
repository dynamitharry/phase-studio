// What can be made of a voice without moving it in time: in tune with the song, in three parts, or from another throat.
import { follow, notesIn, degreeOf, type Tune } from "../hum/listen";
import { manners, perform } from "../hum/singer";
import type { Key } from "../patch/graph";

export const ways = manners.filter((m) => !m.free);
const STEP = 0.25;
/** As long as it was. Nothing, if there is no tune in it. */
export function sung(x: Float32Array, rate: number, key: Key, name: string): Float32Array[] | undefined {
  const manner = ways.find((m) => m.name === name),
    looks = follow(x, rate),
    // The song is in tune, so the voice is measured against it and not against itself.
    notes = notesIn(looks, 0);
  if (!manner || !notes.length) return;
  const t: Tune = {
    bpm: 15 / STEP, key, off: 0, more: false, sung: notes,
    bars: Math.ceil(x.length / rate / (16 * STEP)) + 1,
    // Every note stays where it was sung.
    notes: notes.map((n, of) => ({ at: n.at / STEP, long: n.long / STEP, degree: degreeOf(key, n.key), force: n.loud, of })),
  };
  return perform(x, rate, looks, t, manner).map((s) => s.slice(0, x.length));
}
