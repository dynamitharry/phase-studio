// Sounds of your own. The files stay in this browser and are given to Strudel
// under a plain name, so that code can say s("own_name").
import { get, set } from "idb-keyval";
import { samples, soundMap } from "@strudel/web";
import { ctx } from "./engine";

type Kept = Record<string, { type: string; data: ArrayBuffer }>;
const KEY = "phase-sounds",
  LIMIT = 25e6;
export const own = $state({ names: [] as string[] });
let kept: Kept = {};

async function register(name: string) {
  const { type, data } = kept[name];
  await samples({ [name]: [URL.createObjectURL(new Blob([data], { type }))] } as any, "");
}
export async function restoreOwn() {
  kept = (await get<Kept>(KEY)) ?? {};
  for (const name of Object.keys(kept)) await register(name);
  own.names = Object.keys(kept);
}
/** The file itself, for whoever takes it along. */
export const soundFile = (name: string): { type: string; data: ArrayBuffer } | undefined => kept[name];
/** Take in a file, and answer with the name it can be played by. */
export async function adopt(file: File): Promise<string> {
  if (file.size > LIMIT) throw Error(`${file.name} is larger than 25 MB`);
  const data = await file.arrayBuffer();
  try {
    await ctx.decodeAudioData(data.slice(0));
  } catch {
    throw Error(`${file.name} is not a sound this browser can read`);
  }
  const plain =
    "own_" +
    (file.name
      .replace(/\.[^.]*$/, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 28) || "sound");
  const same = (name: string) => {
    const a = new Uint8Array(kept[name].data),
      b = new Uint8Array(data);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  };
  let name = plain;
  for (let i = 2; kept[name] && !same(name); i++) name = plain + "_" + i;
  if (kept[name]) return name;
  const next = { ...kept, [name]: { type: file.type, data } };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  await register(name);
  own.names = Object.keys(kept);
  return name;
}
export async function forget(name: string) {
  const { [name]: _, ...rest } = kept;
  await set(KEY, rest);
  kept = rest;
  soundMap.setKey(name, undefined as any);
  own.names = Object.keys(kept);
}
