import {
  soundAlias,
  soundMap,
  samples,
  getSampleBuffer,
  superdough,
} from "@strudel/web";
import dirt from "./dirt.json";
import drums from "./drums.json";
import { ctx } from "./engine";
export async function registerLibrary() {
  for (const { _base, ...bank } of [dirt, drums]) {
    await samples(bank, _base);
  }
  soundAlias("808oh", "oh");
}
export function instruments() {
  return Object.entries<any>(soundMap.get())
    .filter(([k]) => !["_base", "bus", "bytebeat"].includes(k))
    .map(([name, sound]) => {
      const bank = sound.data?.samples;
      const kind = !bank
        ? "Synths"
        : sound.data.baseUrl === drums._base
          ? "Machines"
          : sound.data.baseUrl === dirt._base
            ? "Dirt"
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
