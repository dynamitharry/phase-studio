// Pictures of your own, for the Image module. The files stay in this browser.
import { get, set } from "idb-keyval";

const KEY = "phase-images",
  LIMIT = 25e6,
  LARGEST = 2048;
export const photos = $state({ names: [] as string[] });
// Plain bytes, since Safari does not keep a Blob in a private window.
let kept: Record<string, Uint8Array<ArrayBuffer>> = {};
const open = new Map<string, ImageBitmap>();

async function unpack(name: string) {
  open.set(name, await createImageBitmap(new Blob([kept[name]], { type: "image/png" })));
}
let restoring: Promise<void> | undefined;
export const restorePhotos = () =>
  (restoring ??= (async () => {
    kept = (await get<typeof kept>(KEY)) ?? {};
    for (const name of Object.keys(kept)) await unpack(name).catch(() => {});
    photos.names = Object.keys(kept);
  })());
/** Pictures that came along in a file. Nothing is read from this browser, and nothing is kept in it. */
export function givePhotos(files: typeof kept) {
  kept = files;
  return (restoring = (async () => {
    for (const name of Object.keys(kept)) await unpack(name).catch(() => {});
    photos.names = Object.keys(kept);
  })());
}
/** The file itself, for whoever takes it along. */
export const photoFile = (name: string) => kept[name];
export const photo = (name: string) => open.get(name);
export const pictureFile = (file: File) => file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file.name);

/** Take in a file, and answer with the name it is kept under. */
export async function adoptPhoto(file: File, taken: string[] = []): Promise<string> {
  await restorePhotos();
  if (file.size > LIMIT) throw Error(`${file.name} is larger than 25 MB`);
  // Through an element, since a drawing in vectors has no bitmap of its own.
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
  } catch {
    throw Error(`${file.name} is not a picture this browser can read`);
  } finally {
    URL.revokeObjectURL(url);
  }
  const w = img.naturalWidth || 1024,
    h = img.naturalHeight || 1024,
    k = Math.min(1, LARGEST / Math.max(w, h)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/png"));
  if (!blob) throw Error(`${file.name} could not be read`);
  const small = new Uint8Array(await blob.arrayBuffer());
  const plain = file.name.replace(/\.[^.]*$/, "").trim().slice(0, 40) || "picture";
  let name = plain;
  for (let i = 2; kept[name] || taken.includes(name); i++) {
    // The same picture again keeps the name it has.
    if (kept[name]?.length === small.length && kept[name].every((v, i) => v === small[i])) return name;
    name = `${plain} ${i}`;
  }
  const next = { ...kept, [name]: small };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  await unpack(name);
  photos.names = Object.keys(kept);
  return name;
}
/** Keep a picture under this name, or the next one that is free. Answers with the name it got. */
export async function keepPhoto(name: string, bytes: Uint8Array<ArrayBuffer>, taken: string[] = []): Promise<string> {
  await restorePhotos();
  let to = name;
  for (let i = 2; kept[to] || taken.includes(to); i++) {
    if (kept[to]?.length === bytes.length && kept[to].every((v, i) => v === bytes[i])) return to;
    to = `${name} ${i}`;
  }
  const next = { ...kept, [to]: bytes };
  await set(KEY, next).catch(() => {
    throw Error("There is no room left in this browser for that file");
  });
  kept = next;
  await unpack(to);
  photos.names = Object.keys(kept);
  return to;
}
export async function forgetPhoto(name: string) {
  const { [name]: _, ...rest } = kept;
  await set(KEY, rest);
  kept = rest;
  open.delete(name);
  photos.names = Object.keys(kept);
}
