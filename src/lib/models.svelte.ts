// 3D models of your own, for World. The files stay in this browser.
import { get, set } from "idb-keyval";
import { readGlb, type Mesh } from "./world/meshes";

const KEY = "phase-models",
  LIMIT = 40e6;
export const models = $state({ names: [] as string[] });
// Plain bytes, since Safari does not keep a Blob in a private window.
let kept: Record<string, Uint8Array<ArrayBuffer>> = {};
const open = new Map<string, Mesh>();
const unpack = (name: string) => open.set(name, readGlb(kept[name].buffer.slice(kept[name].byteOffset, kept[name].byteOffset + kept[name].byteLength)));
let restoring: Promise<void> | undefined;
export const restoreModels = () =>
  (restoring ??= (async () => {
    kept = (await get<typeof kept>(KEY)) ?? {};
    for (const name of Object.keys(kept))
      try {
        unpack(name);
      } catch {}
    models.names = Object.keys(kept);
  })());
/** Models that came along in a file. */
export function giveModels(files: typeof kept) {
  kept = files;
  for (const name of Object.keys(kept))
    try {
      unpack(name);
    } catch {}
  models.names = Object.keys(kept);
  return (restoring = Promise.resolve());
}
export const modelFile = (name: string) => kept[name];
export const model = (name: string) => open.get(name);

/** Take in a file, and answer with the name it is kept under. */
export async function adoptModel(file: File): Promise<string> {
  await restoreModels();
  if (/\.(gltf|obj|fbx|stl|blend|usdz?)$/i.test(file.name)) throw Error(`${file.name} is another kind of file. Export the model as binary glTF, .glb.`);
  if (file.size > LIMIT) throw Error(`${file.name} is larger than 40 MB`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let mesh: Mesh;
  try {
    mesh = readGlb(bytes.buffer);
  } catch (e) {
    const known = e instanceof Error && /^(This|There|The file)/.test(e.message);
    throw Error(`${file.name}: ${known ? (e as Error).message : "This file could not be read."}`);
  }
  const plain = file.name.replace(/\.[^.]*$/, "").trim().slice(0, 40) || "model";
  let name = plain;
  for (let i = 2; kept[name]; i++) {
    if (kept[name].length === bytes.length && kept[name].every((v, k) => v === bytes[k])) return name;
    name = `${plain} ${i}`;
  }
  const next = { ...kept, [name]: bytes };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  open.set(name, mesh);
  models.names = Object.keys(kept);
  return name;
}
/** Keep a model under this name, or the next one that is free. Answers with the name it got. */
export async function keepModel(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  await restoreModels();
  let to = name;
  for (let i = 2; kept[to]; i++) {
    if (kept[to].length === bytes.length && kept[to].every((v, k) => v === bytes[k])) return to;
    to = `${name} ${i}`;
  }
  const mesh = readGlb(bytes.slice().buffer),
    next = { ...kept, [to]: bytes };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  open.set(to, mesh);
  models.names = Object.keys(kept);
  return to;
}
export async function forgetModel(name: string) {
  const { [name]: _, ...rest } = kept;
  await set(KEY, rest);
  kept = rest;
  open.delete(name);
  models.names = Object.keys(kept);
}
