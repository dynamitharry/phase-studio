// Sounds of your own. The files stay in this browser and are given to Strudel
// under a plain name, so that code can say s("own_name").
import { del, get, set } from "idb-keyval";
import { samples, soundMap } from "@strudel/web";
import { ctx } from "./engine";

type Kept = Record<string, { type: string; data: ArrayBuffer }>;
const KEY = "phase-sounds",
  /** What guests have recorded and nobody has decided about yet. It is here after the page has been loaded anew as well. */
  LENT = "phase-sounds-lent",
  LIMIT = 25e6;
export const own = $state({ names: [] as string[], /** Here for now, and not kept: what a guest has recorded. */ lent: [] as string[] });
const lent: Kept = {};
let kept: Kept = {};

async function register(name: string) {
  const { type, data } = kept[name];
  await samples({ [name]: [URL.createObjectURL(new Blob([data], { type }))] } as any, "");
}
export async function restoreOwn() {
  kept = (await get<Kept>(KEY)) ?? {};
  for (const name of Object.keys(kept)) await register(name);
  own.names = Object.keys(kept);
  // A recording that nothing waits for any more is thrown away.
  let waits = "";
  try { waits = (localStorage.getItem("phase-together-jam") ?? "") + (localStorage.getItem("phase-together-jam-before") ?? ""); } catch {}
  const old = (await get<Kept>(LENT).catch(() => undefined)) ?? {};
  for (const [name, it] of Object.entries(old)) if (waits.includes(`"${name}"`) && !kept[name]) (lent[name] = it), await playable(name, it);
  own.lent = Object.keys(lent);
  if (Object.keys(old).length !== own.lent.length) await put();
}
const playable = (name: string, { type, data }: Kept[string]) => samples({ [name]: [URL.createObjectURL(new Blob([data], { type }))] } as any, ""),
  put = () => (Object.keys(lent).length ? set(LENT, { ...lent }) : del(LENT)).catch(() => {});
/** A sound that can be played, and is not among the others until somebody keeps it. */
export async function lend(name: string, type: string, data: ArrayBuffer): Promise<string> {
  const plain = "own_" + (name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28) || "guest");
  let to = plain;
  for (let i = 2; kept[to] || lent[to]; i++) to = plain + "_" + i;
  lent[to] = { type, data };
  await playable(to, lent[to]);
  own.lent = Object.keys(lent);
  await put();
  return to;
}
/** It stays from now on. */
export async function settleLent(name: string) {
  const it = lent[name];
  if (!it) return;
  await keepSound(name, it.type, it.data, true);
  delete lent[name];
  own.lent = Object.keys(lent);
  await put();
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
  for (let i = 2; lent[name] || (kept[name] && !same(name)); i++) name = plain + "_" + i;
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
const same = (a: ArrayBuffer, b: ArrayBuffer) => {
  const x = new Uint8Array(a),
    y = new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};
/** Whether a file from somebody else is a sound. Says so before anything is kept. */
export async function soundTrouble(data: ArrayBuffer): Promise<string | undefined> {
  if (data.byteLength > LIMIT) return "larger than 25 MB";
  return ctx.decodeAudioData(data.slice(0)).then(() => undefined, () => "not a sound this browser can read");
}
/** Keep a sound under this name, or the next one that is free. Answers with the name it got. */
export async function keepSound(name: string, type: string, data: ArrayBuffer, instead = false): Promise<string> {
  const plain = /^own_[a-z0-9_]{1,40}$/.test(name) ? name : "own_" + (name.toLowerCase().replace(/^own_/, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 36) || "sound");
  let to = plain;
  if (!instead) for (let i = 2; lent[to] || (kept[to] && !same(kept[to].data, data)); i++) to = plain + "_" + i;
  if (kept[to] && same(kept[to].data, data)) return to;
  const next = { ...kept, [to]: { type, data } };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  await register(to);
  own.names = Object.keys(kept);
  return to;
}
export async function forget(name: string) {
  const { [name]: _, ...rest } = kept;
  await set(KEY, rest);
  kept = rest;
  soundMap.setKey(name, undefined as any);
  own.names = Object.keys(kept);
}
