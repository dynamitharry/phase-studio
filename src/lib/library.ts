import { get, set } from "idb-keyval";
import { soundMap, samples, getSampleBuffer, superdough } from "@strudel/web";
import vcsl from "./vcsl.json";
import instrumentsMap from "./patch/instruments.json";
import { ctx } from "./engine";
// GitHub names each file in a header, and Chrome refuses those with a comma in
// the name, the piano among them. jsDelivr serves the same files without it.
const source = vcsl._base.replace(
  /^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\//,
  "https://cdn.jsdelivr.net/gh/$1@",
);
export async function registerLibrary() {
  await samples({ ...vcsl, _base: source });
  // The names strudel.cc uses, so that a patch sounds the same there.
  await samples({ ...instrumentsMap, _base: source });
  await atHome();
}
// Recordings that came along in a package. They are played from here, also
// when there is no net to fetch them from.
const HOME = "phase-recordings";
type Home = { map: unknown; files: Record<string, Uint8Array<ArrayBuffer>>; /** They are the same as those of the library. */ sure?: boolean };
const mapped = (v: any, where: Map<string, string>): any => (typeof v === "string" ? where.get(v) : Array.isArray(v) ? v.map((o) => mapped(o, where)) : Object.fromEntries(Object.entries(v).map(([k, o]) => [k, mapped(o, where)])));
const kindOfFile = (path: string) => ({ mp3: "audio/mpeg", ogg: "audio/ogg", flac: "audio/flac" })[path.split(".").at(-1)!.toLowerCase()] ?? "audio/wav";
const homed = new Set<string>();
/** The names whose recordings lie in this browser. */
export const athome = (name: string) => homed.has(name);
async function atHome() {
  const names = (await (async () => get<string[]>(HOME))().catch(() => undefined)) ?? [];
  for (const name of names) {
    const kept = await get<Home>(HOME + "/" + name).catch(() => undefined);
    if (!kept) continue;
    await playFrom(name, kept);
    if (!kept.sure) void assured(name, kept);
  }
}
async function playFrom(name: string, { map, files }: Home) {
  const where = new Map(Object.entries(files).map(([path, data]) => [path, URL.createObjectURL(new Blob([data], { type: kindOfFile(path) }))]));
  await samples({ [name]: mapped(map, where) } as any, "");
  homed.add(name);
}
/** What came in a package is held against the library itself, as soon as there is a net. */
async function assured(name: string, kept: Home): Promise<Home> {
  try {
    const files = Object.fromEntries(await Promise.all(Object.keys(kept.files).map(async (path) => {
      const res = await fetch(source + path);
      if (!res.ok) throw Error();
      return [path, new Uint8Array(await res.arrayBuffer())] as const;
    })));
    const other = Object.entries(files).some(([path, data]) => data.length !== kept.files[path].length || data.some((v, i) => v !== kept.files[path][i])),
      next = { ...kept, files, sure: true };
    await set(HOME + "/" + name, next);
    if (other) await playFrom(name, next);
    return next;
  } catch {
    return kept;
  }
}
/** Keep every recording of these sounds here. Only what belongs to the library is taken in. */
export async function bringHome(files: Record<string, Uint8Array<ArrayBuffer>>, names: string[]) {
  for (const name of names) {
    const all = recordings(name);
    if (homed.has(name) || !all.length || !all.every((path) => files[path])) continue;
    const kept: Home = { map: (vcsl as any)[name] ?? (instrumentsMap as any)[name], files: Object.fromEntries(all.map((path) => [path, files[path]])) };
    await set(HOME + "/" + name, kept);
    await set(HOME, [...new Set([...((await get<string[]>(HOME)) ?? []), name])]);
    await playFrom(name, kept);
    void assured(name, kept);
  }
}
/** The recordings of a sound as Strudel wants them, each at another address. */
export const mapOf = (name: string, where: Map<string, string>) => mapped((vcsl as any)[name] ?? (instrumentsMap as any)[name], where);
/** A recording that lies here, or nothing. */
export async function atHand(path: string): Promise<Uint8Array<ArrayBuffer> | undefined> {
  for (const name of homed) if (recordings(name).includes(path)) return (await get<Home>(HOME + "/" + name))?.files[path];
}
/** The recording itself, from here if it is here. */
export async function recording(path: string): Promise<Uint8Array<ArrayBuffer>> {
  const found = await atHand(path);
  if (found) return found;
  const res = await fetch(source + path);
  if (!res.ok) throw Error("A recording from the library could not be fetched. Try again, or let it be fetched later.");
  return new Uint8Array(await res.arrayBuffer());
}
/** Where the library lies, and every recording one of its sounds may need. */
export const libraryAt = source;
export function recordings(name: string): string[] {
  const found = (vcsl as Record<string, any>)[name] ?? (instrumentsMap as Record<string, any>)[name];
  return found ? [...new Set((typeof found === "string" ? [found] : Object.values(found).flat()) as string[])] : [];
}
export function instruments() {
  return Object.entries<any>(soundMap.get())
    .filter(([k]) => !["_base", "bus", "bytebeat"].includes(k))
    .map(([name, sound]) => {
      const bank = sound.data?.samples;
      const kind = !bank
        ? "Synths"
        : sound.data.baseUrl === source
          ? "VCSL"
          : "Custom";
      return { name, kind, bank, count: Array.isArray(bank) ? bank.length : 1 };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
let ticket = 0;
export function cancelPreview() {
  ticket++;
}
export async function audition(
  sound: ReturnType<typeof instruments>[number],
  n: number,
) {
  const request = ++ticket;
  await ctx.resume();
  const value = {
    s: sound.name,
    n,
    note: sound.bank ? 36 : 60,
    orbit: 0,
    gain: 0.45,
    clip: 1,
  };
  if (sound.bank) await getSampleBuffer(value, sound.bank);
  if (request === ticket)
    await superdough(value, ctx.currentTime + 0.02, sound.bank ? 1.8 : 0.45);
}
