// Moving pictures of your own: files for the Image module, and the camera. The
// files stay in this browser, and what the camera sees is never kept or sent.
import { get, set, del } from "idb-keyval";

const KEY = "phase-clips",
  LIMIT = 100e6;
const at = (name: string) => KEY + "/" + name;
export const clips = $state({ names: [] as string[] });
const open = new Map<string, HTMLVideoElement>(),
  opening = new Set<string>();

export const clipFile = (file: File) => file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm)$/i.test(file.name);

function player(source: string | MediaStream) {
  const el = document.createElement("video");
  el.muted = el.loop = el.playsInline = true;
  el.preload = "auto";
  if (typeof source === "string") el.src = source;
  else el.srcObject = source;
  return el;
}
/** Resolves when there is something to see, and fails when it cannot be read. */
const seen = (el: HTMLVideoElement) =>
  new Promise<void>((done, fail) => {
    if (el.readyState >= 2) return done();
    const wait = setTimeout(() => fail(Error("no picture came")), 15000);
    el.addEventListener("loadeddata", () => (clearTimeout(wait), done()), { once: true });
    el.addEventListener("error", () => (clearTimeout(wait), fail(Error("not a film"))), { once: true });
    el.load();
  });

let restoring: Promise<void> | undefined;
export const restoreClips = () => (restoring ??= (async () => void (clips.names = (await get<string[]>(KEY)) ?? []))());

/** Films that came along, by their address. */
export function giveClips(files: Record<string, string>) {
  for (const [name, url] of Object.entries(files)) open.set(name, player(url));
  clips.names = Object.keys(files);
  return (restoring = Promise.resolve());
}
export const clipBytes = (name: string) => get<{ type: string; data: Uint8Array<ArrayBuffer> }>(at(name));
/** The film by this name. It is fetched the first time somebody asks. */
export function clip(name: string): HTMLVideoElement | undefined {
  const el = open.get(name);
  if (el || !clips.names.includes(name) || opening.has(name)) return el;
  opening.add(name);
  get<{ type: string; data: Uint8Array<ArrayBuffer> }>(at(name))
    .then((kept) => {
      if (kept && clips.names.includes(name)) open.set(name, player(URL.createObjectURL(new Blob([kept.data], { type: kept.type }))));
    })
    // Left among those being opened, so that a broken one is not tried for ever.
    .then(() => open.has(name) && opening.delete(name), () => {});
  return;
}
/** Films move while the music does. */
export function roll(on: boolean, wanted: Set<string>) {
  for (const [name, el] of open)
    if (on && wanted.has(name)) el.paused && el.play().catch(() => {});
    else if (!el.paused) el.pause();
}
/** Keep a film under this name, or the next one that is free. Answers with the name it got. */
export async function keepClip(name: string, type: string, data: Uint8Array<ArrayBuffer>, taken: string[] = []): Promise<string> {
  await restoreClips();
  let to = name;
  for (let i = 2; clips.names.includes(to) || taken.includes(to); i++) {
    const there = clips.names.includes(to) ? (await clipBytes(to))?.data : undefined;
    if (there?.length === data.length && there.every((v, k) => v === data[k])) return to;
    to = `${name} ${i}`;
  }
  try {
    await set(at(to), { type, data });
    await set(KEY, [...clips.names, to]);
  } catch {
    await del(at(to)).catch(() => {});
    throw Error("There is no room left in this browser for that file");
  }
  clips.names = [...clips.names, to];
  return to;
}
export async function adoptClip(file: File, taken: string[]): Promise<string> {
  await restoreClips();
  if (file.size > LIMIT) throw Error(`${file.name} is larger than 100 MB`);
  const url = URL.createObjectURL(file),
    trial = player(url);
  try {
    await seen(trial);
    if (!trial.videoWidth) throw Error();
  } catch {
    throw Error(`${file.name} is not a film this browser can show`);
  } finally {
    trial.removeAttribute("src");
    trial.load();
    URL.revokeObjectURL(url);
  }
  const data = new Uint8Array(await file.arrayBuffer()),
    plain = file.name.replace(/\.[^.]*$/, "").trim().slice(0, 40) || "film";
  let name = plain;
  for (let i = 2; clips.names.includes(name) || taken.includes(name); i++) name = `${plain} ${i}`;
  try {
    await set(at(name), { type: file.type || "video/mp4", data });
    await set(KEY, [...clips.names, name]);
  } catch {
    await del(at(name)).catch(() => {});
    throw Error("There is no room left in this browser for that file");
  }
  clips.names = [...clips.names, name];
  return name;
}
export async function forgetClip(name: string) {
  await set(KEY, clips.names.filter((n) => n !== name));
  await del(at(name));
  const el = open.get(name);
  if (el) {
    el.pause();
    URL.revokeObjectURL(el.src);
  }
  open.delete(name);
  opening.delete(name);
  clips.names = clips.names.filter((n) => n !== name);
}

/** The camera is only turned on by a press, never by opening a patch. */
export const camera = $state({ on: false, waiting: false });
let lens: HTMLVideoElement | undefined,
  asked = 0;
export const view = () => (camera.on ? lens : undefined);
export async function look() {
  if (camera.on || camera.waiting) return;
  if (!navigator.mediaDevices?.getUserMedia) throw Error("This browser gives no access to a camera here");
  const turn = ++asked;
  camera.waiting = true;
  let stream: MediaStream | undefined;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const el = player(stream);
    await el.play();
    if (turn !== asked) return stream.getTracks().forEach((t) => t.stop());
    stream.getVideoTracks()[0].addEventListener("ended", stopLooking);
    lens = el;
    camera.on = true;
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    throw Error((e as Error)?.name === "NotAllowedError" ? "The browser was not allowed to use the camera" : "No camera could be started");
  } finally {
    if (turn === asked) camera.waiting = false;
  }
}
export function stopLooking() {
  asked++;
  (lens?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
  lens = undefined;
  camera.on = camera.waiting = false;
}
