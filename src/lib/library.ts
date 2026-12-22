import { soundMap, samples, getSampleBuffer, superdough } from "@strudel/web";
import vcsl from "./vcsl.json";
import { ctx } from "./engine";
export async function registerLibrary() {
  await samples(vcsl);
}
export function instruments() {
  return Object.entries<any>(soundMap.get())
    .filter(([k]) => !["_base", "bus", "bytebeat"].includes(k))
    .map(([name, sound]) => {
      const bank = sound.data?.samples;
      const kind = !bank
        ? "Synths"
        : sound.data.baseUrl === vcsl._base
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
