// Sounds on their way in and out of the sampler: read once, and kept among
// one's own sounds like every other.
import { getSampleBuffer, soundMap } from "@strudel/web";
import { ctx } from "../engine";
import { adopt, keepSound } from "../own.svelte";
import { body, head, type Stereo } from "../takes/wav";
import { soundsIn, type Kit } from "./kit";

export type Heard = { sides: Float32Array[]; rate: number; secs: number };
const read = new Map<string, { bank: unknown; heard: Promise<Heard | undefined> }>();
/** The recording itself. Nothing, when it is not in this browser. */
export function heardAs(name: string): Promise<Heard | undefined> {
  const bank = (soundMap as any).get()[name]?.data?.samples,
    known = read.get(name);
  if (!bank) return Promise.resolve(undefined);
  // Another file can have come under the same name.
  if (known && known.bank === bank) return known.heard;
  const heard = Promise.resolve((getSampleBuffer as any)({ s: name, n: 0, note: 36 }, bank))
    .then(({ buffer }: { buffer: AudioBuffer }) => ({ sides: Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i)), rate: buffer.sampleRate, secs: buffer.duration }))
    .catch(() => (read.delete(name), undefined));
  if (read.size > 48) read.delete(read.keys().next().value!);
  read.set(name, { bank, heard });
  return heard;
}
/** Everything is here before the first note, so that it is not late. */
export const ready = (k: Kit) => void soundsIn(k).forEach((s) => void heardAs(s));
/** Keep what was made here, and say what it is called. */
export async function put(sides: Float32Array[], rate: number, name: string): Promise<string> {
  const both = [sides[0], sides[1] ?? sides[0]] as Stereo,
    file = new Uint8Array(44 + sides[0].length * 2 * sides.length);
  // One channel is half as large, and a voice only has one.
  const bytes = sides.length > 1 ? body(both, 16) : whole(sides[0]);
  file.set(new Uint8Array(head(rate, sides[0].length, 16, sides.length)).subarray(0, 44));
  file.set(new Uint8Array(bytes), 44);
  const plain = name.replace(/^own_/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28) || "sound",
    kept = await keepSound("own_" + plain, "audio/wav", file.buffer);
  await heardAs(kept);
  return kept;
}
function whole(x: Float32Array): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(x.length * 2));
  for (let i = 0; i < x.length; i++) out.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
  return out.buffer as ArrayBuffer;
}
export async function fromFile(file: File): Promise<string> {
  const name = await adopt(file);
  await heardAs(name);
  return name;
}
/** Hundreds of pairs, the lowest and the highest at each place. */
export function shapeOf(h: Heard, many: number, from = 0, to = 1): Float32Array {
  const out = new Float32Array(many * 2),
    a = from * h.sides[0].length,
    each = ((to - from) * h.sides[0].length) / many;
  for (let i = 0; i < many; i++) {
    let low = 0,
      high = 0;
    const end = Math.max(a + i * each + 1, a + (i + 1) * each),
      step = Math.max(1, Math.floor(each / 160));
    for (const s of h.sides) for (let k = Math.floor(a + i * each); k < end && k < s.length; k += step) (low = Math.min(low, s[k])), (high = Math.max(high, s[k]));
    (out[i * 2] = low), (out[i * 2 + 1] = high);
  }
  return out;
}
export const awakeNow = () => (ctx.state === "running" ? Promise.resolve() : ctx.resume().catch(() => {}));
