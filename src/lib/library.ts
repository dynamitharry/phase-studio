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
