// The tracks of a take as files: equally long, from the same sample, and in one
// archive. Laid on top of each other from zero they are the master again.
import { Zip, ZipPassThrough } from "fflate";
import type { Recorded } from "./capture";
import { Stopped, body, head, together, wav, type Bits, type Part } from "./wav";

export type Kind = "processed" | "dry";
export type Stem = { name: string; parts: Part[]; /** The loudest place, 1 is as loud as a file of whole numbers can be. */ peak: number };
/** Quieter than this is rounding, and not music. */
const HUSH = 0.004,
  /** An archive of the plain kind cannot be larger. */
  MOST = 3.9e9;
const all = (r: Recorded, tape: Recorded["master"], gain = 1): Part => ({ tape, from: 0, to: r.frames, gain });
/** What is in the master and in none of the tracks, if there is anything. */
async function left(r: Recorded): Promise<Stem | undefined> {
  const parts = [all(r, r.master), ...r.tracks.map((t) => all(r, t.wet, -1)), ...(r.room ? [all(r, r.room, -1)] : [])];
  let peak = 0;
  for (let at = 0; at < r.frames; at += r.rate * 2) {
    const [a, b] = await together(parts, at, Math.min(r.rate * 2, r.frames - at));
    for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]));
  }
  return peak > HUSH ? { name: "Everything else", parts, peak } : undefined;
}
export async function stemsOf(r: Recorded, kind: Kind): Promise<Stem[]> {
  const list: Stem[] = r.tracks.map((t) => ({ name: t.name, parts: [all(r, kind === "dry" ? t.dry : t.wet)], peak: (kind === "dry" ? t.dry : t.wet).peak }));
  if (kind === "dry") return list;
  if (r.room) list.push({ name: "Room", parts: [all(r, r.room)], peak: r.room.peak });
  const rest = r.tracks.length ? await left(r) : undefined;
  return rest ? [...list, rest] : list;
}
/** Whole numbers where they are enough. Louder than that needs a file that cannot be too loud. */
export const bitsFor = (peak: number): Bits => (peak > 1 ? 32 : 24);
export const plain = (s: string) => s.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, "").slice(0, 80) || "Take";
export const fileOf = (take: string, i: number, name: string) => `${plain(take)} - ${String(i).padStart(2, "0")} ${plain(name)}.wav`;

export function readMe(take: string, r: Recorded, kind: Kind, bits: number, bars: string): string {
  return `${take}
${kind === "dry" ? "Tracks before their effects" : "Tracks as they were heard"}

Every file begins with the same sample and is ${r.frames} samples long at ${r.rate} Hz.
Put them all at zero and they are in time with each other.
Files are ${bits === 32 ? "32 bits floating point, since something in them is louder than whole numbers can hold" : "24 bits"}. The master is 16 bits.
${bars}

${
    kind === "dry"
      ? `In these files: the notes of each track with the sound of the instrument
itself, its own filter, drive and place from left to right included.
Not in them: reverb and delay, ducking, the volume, mute and solo of the mixer,
the room, and the volume of the whole mix. They do not add up to the master.`
      : `Where the effects are
Reverb and delay belong to one track each, and are in the file of that track.
Ducking is in the file of the track that gives way.
Volume, mute and solo are as they were in the mixer while it was recorded.
The volume of the whole mix is in every file. There is nothing else on the master.
With a room on, the way each track reaches the listener is in its own file. The
echoes and the tail of the room belong to all of them, and are in Room.
Everything else holds what is in the master and on no track, such as things that
chime when they land, or a preview. It is only there when there was something.
All files together, but for the master, add up to the master.`
  }${r.over.length ? `\n\nThere was no place for: ${r.over.join(", ")}. ${kind === "dry" ? "They are not here." : "They are in Everything else."}` : ""}
`;
}
/** One archive with the master and every track. It is made a little at a time, so that the music goes on. */
export async function stemsZip(take: string, r: Recorded, kind: Kind, bars: string, step: (u: number) => void, off: () => boolean): Promise<Blob> {
  const list = await stemsOf(r, kind),
    bits = bitsFor(Math.max(0, ...list.map((s) => s.peak)));
  if (r.frames * (list.length * (bits / 4) + 4) > MOST) throw Error("All of it together is too large for one archive. Save the tracks one by one instead.");
  const out: Blob[] = [];
  let loose: Uint8Array<ArrayBuffer>[] = [],
    size = 0,
    failed: Error | undefined,
    finish!: () => void;
  const over = new Promise<void>((done) => (finish = done));
  const zip = new Zip((e, data, last) => {
    if (e) failed = e;
    else if (data) {
      loose.push(data as Uint8Array<ArrayBuffer>);
      size += data.length;
      if (size > 8e6 || last) (out.push(new Blob(loose)), (loose = []), (size = 0));
    }
    if (e || last) finish();
  });
  const files = [{ name: "Master", parts: [all(r, r.master)], bits: 16 as Bits }, ...list.map((s) => ({ ...s, bits }))],
    many = r.rate * 4;
  const note = new ZipPassThrough("Read me.txt");
  zip.add(note);
  note.push(new TextEncoder().encode(readMe(take, r, kind, bits, bars)), true);
  for (const [i, f] of files.entries()) {
    const file = new ZipPassThrough(fileOf(take, i, f.name));
    zip.add(file);
    file.push(new Uint8Array(head(r.rate, r.frames, f.bits)), false);
    for (let at = 0; at < r.frames; at += many) {
      if (off()) {
        zip.terminate();
        throw new Stopped();
      }
      const n = Math.min(many, r.frames - at);
      file.push(new Uint8Array(body(await together(f.parts, at, n), f.bits)), at + n >= r.frames);
      if (failed) throw failed;
      step((i + (at + n) / r.frames) / files.length);
      await new Promise((next) => setTimeout(next));
    }
  }
  zip.end();
  await over;
  if (failed) throw failed;
  return new Blob(out, { type: "application/zip" });
}
export const stemWav = (r: Recorded, s: Stem, step: (u: number) => void, off: () => boolean) => wav(s.parts, r.rate, 0, r.frames, bitsFor(s.peak), step, off);
export const masterWav = (r: Recorded, step?: (u: number) => void, off?: () => boolean) => wav([all(r, r.master)], r.rate, 0, r.frames, 16, step, off);
