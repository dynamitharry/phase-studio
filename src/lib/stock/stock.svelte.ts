// The library: everything somebody has kept in this browser, in one list. Each
// thing still lies where it always has, so the shelves in Patch and in the labs
// show the same ones. What is kept here is what is said about them.
import { get, set } from "idb-keyval";
import { patchesIn } from "../song/model";
import { clipBytes, clips, forgetClip, keepClip, restoreClips } from "../clips.svelte";
import { forgetModel, keepModel, modelFile, models, restoreModels } from "../models.svelte";
import { forget, keepSound, own, soundFile } from "../own.svelte";
import { forgetPhoto, keepPhoto, photoFile, photos, restorePhotos } from "../photos.svelte";
import * as shaders from "../patch/lab/shelf";
import * as voices from "../patch/sound/presets";
import { shelf as portables, shelve, unshelve } from "../portable/shelf";
import { copy, find, title, uid } from "../patch/graph";
import type { Project } from "../projects";
import { keep as saving, others } from "../keep.svelte";
import type { Surface } from "../panel/panel";
import { cleanedItem, isFile, kindOf, nameIn, renamedItem, rewired, writtenIn, type Block, type Data, type FileKind, type Kind, type Made } from "./kinds";

/** Where a thing came from, when somebody else made it. */
export type Origin = { id: string; name: string; by: string; licence: string; version: string; url?: string };
/** What is said about a thing. All of it can be empty. */
export type Notes = {
  /** Stays the same whatever the thing is called. */
  uid: string;
  /** Files keep the name that code knows them by, and may be called something else here. */
  title?: string;
  by: string;
  version: string;
  licence: string;
  credit: string;
  about: string;
  how: string;
  tags: string[];
  folder: string;
  fav?: boolean;
  shot?: string;
  origin?: Origin;
  /** Somebody else wrote code in it, and nobody here has said yes to it. */
  guest?: boolean;
  /** Not in the list any more, but a piece still needs the file. */
  hidden?: boolean;
  /** Where it lies on Exchange, when it is one of yours. */
  shared?: string;
  changed?: number;
};
export type Item = { key: string; kind: Kind; id: string; name: string; notes: Notes };
/** Kinds that are data and nothing else, kept by their names. */
const simple = ["world", "logic", "machine", "mechanism", "panel"] as const;
type Simple = (typeof simple)[number];
const isSimple = (k: string): k is Simple => (simple as readonly string[]).includes(k);
type Kept = { version: 1; notes: Record<string, Notes>; made: Record<Simple, Record<string, any>>; folders: string[] };

const KEY = "phase-library",
  BLOCKS = "phase-blocks";
const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : "");
export const newId = () => crypto.randomUUID();
export function cleanedOrigin(o: any): Origin | undefined {
  return o && typeof o === "object" && word(o.id, 64) ? { id: word(o.id, 64), name: word(o.name, 60), by: word(o.by, 80), licence: word(o.licence, 40), version: word(o.version, 20), ...(/^https?:\/\/[^\s"<>]{1,300}$/.test(o.url) ? { url: o.url } : {}) } : undefined;
}
export function cleanedNotes(raw: any): Notes {
  const r = raw && typeof raw === "object" ? raw : {},
    origin = cleanedOrigin(r.origin);
  return {
    uid: typeof r.uid === "string" && /^[\w-]{8,64}$/.test(r.uid) ? r.uid : newId(),
    ...(word(r.title, 60) ? { title: word(r.title, 60) } : {}),
    by: word(r.by, 80),
    version: word(r.version, 20) || "1",
    licence: word(r.licence, 40),
    credit: word(r.credit, 1000),
    about: word(r.about, 1000),
    how: word(r.how, 2000),
    tags: (Array.isArray(r.tags) ? r.tags : []).filter((t: any) => typeof t === "string" && t.trim()).map((t: string) => t.trim().toLowerCase().slice(0, 24)).slice(0, 12),
    folder: word(r.folder, 40),
    ...(r.fav ? { fav: true } : {}),
    ...(typeof r.shot === "string" && r.shot.length < 4e5 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(r.shot) ? { shot: r.shot } : {}),
    ...(origin ? { origin } : {}),
    ...(r.guest ? { guest: true } : {}),
    ...(r.hidden ? { hidden: true } : {}),
    ...(word(r.shared, 64) ? { shared: word(r.shared, 64) } : {}),
    ...(Number.isFinite(r.changed) ? { changed: r.changed } : {}),
  };
}

let kept: Kept = { version: 1, notes: {}, made: { world: {}, logic: {}, machine: {}, mechanism: {}, panel: {} }, folders: [] };
/** What the studio does for the library. */
export const studio = {
  projects: (): Project[] => [],
  current: (): Project | undefined => undefined,
  add: (_p: Project) => {},
  /** Put another one in its place. */
  swap: (_id: string, _p: Project) => {},
  drop: (_id: string) => {},
  open: async (_id: string) => {},
  /** A plain copy that is made anew only when the project has changed. */
  plain: (p: Project): Project => $state.snapshot(p) as Project,
  /** Save now, and answer whether it went well. */
  save: async () => true,
  /** Whether it lies in the trash. Then it is in no list here. */
  binned: (_id: string) => false,
  trash: async (_ids: string[]) => {},
  /** What plays a file and is not in any list: the trash, and older versions of songs. */
  unseen: (_kind: FileKind, _name: string): Use[] => [],
};
export const stock = $state({ items: [] as Item[], folders: [] as string[], ready: false, /** Something in it has changed. */ turn: 0 });

// --- the shelves it is made of ------------------------------------------------------
/** A shelf is read once for each time it was written. One with a thousand things is asked for by every row. */
function once<T>(key: string, shelf: () => T[]): () => T[] {
  let raw: string | null | undefined, list: T[] = [];
  return () => {
    try {
      const now = localStorage.getItem(key);
      if (now !== raw) (list = shelf()), (raw = now);
      return list;
    } catch {
      return shelf();
    }
  };
}
const blocks = once(BLOCKS, (): Block[] => {
  try {
    const list = JSON.parse(localStorage.getItem(BLOCKS) ?? "[]");
    return Array.isArray(list) ? list.flatMap((b) => cleanedItem("preset", b) ?? []) : [];
  } catch {
    return [];
  }
});
const kits = once("phase-portables", portables),
  sounds_ = once("phase-sounds", voices.shelf),
  labs = once("phase-shaders", shaders.shelf);
function putBlocks(list: Block[]): string | undefined {
  try {
    localStorage.setItem(BLOCKS, JSON.stringify(list));
  } catch {
    return "This browser has no room left for it.";
  }
}
const named = { shader: () => labs().map((k) => k.lab.name || k.name), instrument: () => sounds_().map((v) => v.name), preset: () => blocks().map((b) => b.name) };
function listed(): [Kind, string, string][] {
  const out: [Kind, string, string][] = [];
  for (const p of studio.projects()) if (!studio.binned(p.id)) out.push(["project", p.id, p.name]);
  for (const k of kits()) out.push(["portable", k.id, k.name]);
  for (const kind of ["instrument", "shader", "preset"] as const) for (const n of new Set(named[kind]())) out.push([kind, n, n]);
  for (const kind of simple) for (const n of Object.keys(kept.made[kind])) out.push([kind, n, n]);
  for (const [kind, names] of [["sound", own.names], ["picture", photos.names], ["film", clips.names], ["model", models.names]] as [FileKind, string[]][]) for (const n of names) out.push([kind, n, n.replace(/^own_/, "").replaceAll("_", kind === "sound" ? " " : "_")]);
  return out;
}
const plain: Record<string, Notes> = {};
/** What is said about it. Until somebody says something, it is nothing. */
export const notesOf = (key: string): Notes => kept.notes[key] ?? (plain[key] ??= cleanedNotes({}));
export function refresh() {
  stock.items = listed().map(([kind, id, name]) => {
    const key = kind + "/" + id,
      notes = notesOf(key);
    return { key, kind, id, name: (isFile(kind) && notes.title) || name, notes };
  });
  stock.folders = [...new Set([...kept.folders, ...stock.items.map((i) => i.notes.folder)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  stock.turn++;
}
/** A new stamp each time it is written, so that another window can see that it was. */
type Stamped = Kept & { stamp?: string };
async function store(next: Stamped) {
  // The other window has a newer one, and would lose what it said.
  if (saving.trouble === "elsewhere") throw Error("Phase is open in another window, and that one saves. Go on here first, or do it there.");
  next.stamp = newId();
  await set(KEY, JSON.parse(JSON.stringify(next))).catch(() => {
    throw Error("There is no room left in this browser");
  });
  kept = next;
}
let restoring: Promise<void> | undefined;
others.push(async () => !restoring || (await get<Stamped>(KEY))?.stamp === (kept as Stamped).stamp);
export const restoreStock = () =>
  (restoring ??= (async () => {
    const raw: any = await get(KEY).catch(() => undefined);
    await Promise.allSettled([restorePhotos(), restoreClips(), restoreModels()]);
    const group = (kind: Simple) => Object.fromEntries(Object.entries(raw?.made?.[kind] ?? {}).flatMap(([n, v]) => { const d = cleanedItem(kind, v); return d ? [[n, d]] : []; }));
    kept = {
      version: 1,
      ...(typeof raw?.stamp === "string" ? { stamp: raw.stamp } : {}),
      notes: Object.fromEntries(Object.entries(raw?.notes ?? {}).map(([k, v]) => [k, cleanedNotes(v)])),
      made: { world: group("world"), logic: group("logic"), machine: group("machine"), mechanism: group("mechanism"), panel: group("panel") },
      folders: (Array.isArray(raw?.folders) ? raw.folders : []).filter((f: any) => typeof f === "string").slice(0, 100),
    };
    refresh();
    stock.ready = true;
  })());

// --- one thing ------------------------------------------------------------------------
export const itemOf = (key: string) => stock.items.find((i) => i.key === key);
/** The same for somebody who is about to do something with it. A project that was made a moment ago is not in the list yet. */
const surely = (key: string): Item => itemOf(key) ?? (refresh(), itemOf(key)) ?? (() => { throw Error("It is not here any more."); })();
export const visible = () => stock.items.filter((i) => !i.notes.hidden);
/** A copy of what it is. Files have only their bytes. */
export function dataOf(key: string): any {
  const kind = key.slice(0, key.indexOf("/")) as Kind,
    id = key.slice(kind.length + 1);
  const found =
    kind === "project" ? studio.projects().find((p) => p.id === id)
    : kind === "portable" ? kits().find((k) => k.id === id)
    : kind === "instrument" ? sounds_().find((v) => v.name === id)
    : kind === "shader" ? labs().find((k) => (k.lab.name || k.name) === id)?.lab
    : kind === "preset" ? blocks().find((b) => b.name === id)
    : isSimple(kind) ? kept.made[kind][id]
    : undefined;
  return found && copy($state.snapshot(found) as any);
}
export async function bytesOf(kind: FileKind, name: string): Promise<{ type: string; data: Uint8Array<ArrayBuffer> } | undefined> {
  if (kind === "sound") {
    const f = soundFile(name);
    return f && { type: f.type || "audio/wav", data: new Uint8Array(f.data.slice(0)) };
  }
  if (kind === "film") return clipBytes(name);
  const data = kind === "picture" ? photoFile(name) : modelFile(name);
  return data && { type: kind === "picture" ? "image/png" : "model/gltf-binary", data };
}
export const shotOf = (i: Item): string => i.notes.shot || (i.kind === "shader" ? (labs().find((k) => (k.lab.name || k.name) === i.id)?.shot ?? "") : "");
/** Whether a name is taken among things of the same kind. A project can share its name with another one. */
export const taken = (kind: Kind, name: string, but = "") => stock.items.some((i) => i.kind === kind && i.key !== but && (isFile(kind) ? i.id : i.name) === name);
export function freeName(kind: Kind, name: string): string {
  let to = name.slice(0, kind === "portable" || kind === "preset" ? 40 : 60);
  for (let i = 2; taken(kind, to); i++) to = `${name.slice(0, 36)} ${i}`;
  return to;
}
async function put(kind: Made, id: string, data: any, shot = "") {
  let wrong: string | undefined;
  if (kind === "project") {
    if (studio.projects().some((p) => p.id === id)) studio.swap(id, data);
    else studio.add(data);
  } else if (kind === "portable") wrong = shelve(data);
  else if (kind === "instrument") wrong = voices.keep(data);
  else if (kind === "shader") wrong = shaders.keep(data, shot);
  else if (kind === "preset") wrong = putBlocks([...blocks().filter((b) => b.name !== data.name), data]);
  else await store({ ...kept, made: { ...kept.made, [kind]: { ...kept.made[kind as "world"], [id]: data } } });
  if (wrong) throw Error(wrong);
}
async function take(kind: Kind, id: string) {
  if (kind === "project") studio.drop(id);
  else if (kind === "portable") unshelve(id);
  else if (kind === "instrument") voices.drop(id);
  else if (kind === "shader") shaders.drop(id);
  else if (kind === "preset") putBlocks(blocks().filter((b) => b.name !== id));
  else if (kind === "sound") await forget(id);
  else if (kind === "picture") await forgetPhoto(id);
  else if (kind === "film") await forgetClip(id);
  else if (kind === "model") await forgetModel(id);
  else {
    const { [id]: _, ...rest } = kept.made[kind as "world"];
    await store({ ...kept, made: { ...kept.made, [kind]: rest } });
  }
}
const idIn = (kind: Made, data: any) => (kind === "project" || kind === "portable" ? data.id : data.name);
/** Keep a thing. With the name of one that is there, it takes its place and what was said about it stays. */
export async function keep<K extends Made>(kind: K, data: Data[K], more: Partial<Notes> = {}): Promise<string> {
  await restoreStock();
  const clean = kind === "project" ? data : cleanedItem(kind, copy(data));
  if (!clean) throw Error("There is nothing in it to keep");
  const name = nameIn(kind, clean),
    said: any = kind === "project" || kind === "portable" ? clean : renamedItem(kind, clean as any, name),
    id = idIn(kind, said),
    key = kind + "/" + id;
  await put(kind, id, said, more.shot ?? shotOf({ key, kind, id, name, notes: notesOf(key) }));
  await say(key, { ...more, changed: Date.now() });
  return key;
}
/** Say something about it. */
export async function say(key: string, more: Partial<Notes>) {
  await store({ ...kept, notes: { ...kept.notes, [key]: cleanedNotes({ ...notesOf(key), ...more }) } });
  delete plain[key];
  refresh();
}
/** Say something about many at once, with one writing. */
export async function sayAll(keys: string[], more: (n: Notes, key: string) => Partial<Notes>) {
  await store({ ...kept, notes: { ...kept.notes, ...Object.fromEntries(keys.map((k) => [k, cleanedNotes({ ...notesOf(k), ...more(notesOf(k), k) })])) } });
  for (const k of keys) delete plain[k];
  refresh();
}
/** Nothing is said about these any more. */
export async function unsay(keys: string[]) {
  if (keys.some((k) => k in kept.notes)) await store({ ...kept, notes: Object.fromEntries(Object.entries(kept.notes).filter(([k]) => !keys.includes(k))) });
  refresh();
}
export async function rename(key: string, name: string): Promise<string> {
  const i = surely(key),
    said = name.trim().slice(0, i.kind === "portable" ? 40 : 60);
  if (!said || said === i.name) return key;
  if (isFile(i.kind)) return await say(key, { title: said }), key;
  const kind = i.kind as Made;
  if (kind !== "project" && kind !== "portable" && taken(kind, said, key)) throw Error(`There is a ${kindOf(kind).title.toLowerCase()} called ${said} already.`);
  if (kind === "project") {
    const p = studio.projects().find((k) => k.id === i.id);
    if (p) p.name = said;
    return refresh(), key;
  }
  const next = renamedItem(kind, dataOf(key), said),
    id = idIn(kind, next),
    to = kind + "/" + id,
    notes = notesOf(key);
  await put(kind, id, next, shotOf(i));
  if (to !== key) {
    await take(kind, i.id);
    const { [key]: _, ...rest } = kept.notes;
    await store({ ...kept, notes: { ...rest, [to]: notes } });
  }
  refresh();
  return to;
}
export async function duplicate(key: string): Promise<string> {
  const i = surely(key),
    { uid: _u, shared: _s, ...said } = $state.snapshot(i.notes) as Notes;
  if (isFile(i.kind)) {
    // The same bytes always have one name, so a copy of a file is the file.
    throw Error("One copy of a file is enough. Everything that plays it uses the same one.");
  }
  const kind = i.kind as Made,
    data = renamedItem(kind, dataOf(key), kind === "project" ? i.name + " copy" : freeName(kind, i.name + " copy"));
  if (kind === "project") ((data as any).id = newId()), delete said.fav;
  if (kind === "portable") (data as any).id = "p" + uid();
  return keep(kind, data, { ...said, shot: shotOf(i) });
}

// --- who needs whom ---------------------------------------------------------------------
export type Use = { key: string; name: string; kind: Kind; /** Only an older version of it does. */ older?: true };
/** Whether this file is named in there. */
export function uses(data: any, kind: FileKind, name: string): boolean {
  if (kind === "sound") return new RegExp(`\\b${name.replace(/\W/g, "\\$&")}\\b`).test(JSON.stringify(data));
  let found = false;
  const walk = (v: any, key = "") => {
    if (found) return;
    if (typeof v === "string") found = v === name && key === (kind === "model" ? "model" : "image");
    else if (Array.isArray(v)) for (const o of v) walk(o, key);
    else if (v && typeof v === "object") for (const [k, o] of Object.entries(v)) walk(o, k);
  };
  walk(data);
  return found;
}
/** Everything that would be silent or empty without this file. */
export const usersOf = (kind: FileKind, name: string): Use[] =>
  [...stock.items.filter((i) => !isFile(i.kind)).flatMap((i) => { const d = dataOf(i.key); return d && uses(d, kind, name) ? [{ key: i.key, name: i.name, kind: i.kind }] : []; }), ...studio.unseen(kind, name)];
/** Projects with a copy of this portable. They keep it whatever happens here. */
export const copiesOf = (id: string): Use[] => studio.projects().filter((p) => [p.patch, ...p.scenes.map((s) => s.patch)].flatMap(patchesIn).some((g) => g.groups?.some((k) => k.from === id))).map((p) => ({ key: "project/" + p.id, name: p.name, kind: "project" }));
export async function remove(key: string, forGood = true) {
  const i = itemOf(key);
  if (!i) return;
  if (!forGood) return say(key, { hidden: true });
  // A whole piece can always be had back.
  if (i.kind === "project") return studio.trash([i.id]);
  await take(i.kind, i.id);
  const { [key]: _, ...rest } = kept.notes;
  await store({ ...kept, notes: rest });
  refresh();
}
/** Put another file in the place of one, in this thing and nowhere else. */
export async function relink(key: string, names: Record<string, string>) {
  const kind = key.split("/")[0] as Made,
    data = rewired(dataOf(key), names);
  if (kind === "project") studio.swap(data.id, data);
  else await put(kind, idIn(kind, data), data, shotOf(surely(key)));
  refresh();
}

// --- folders ------------------------------------------------------------------------------
export async function folder(name: string) {
  const said = name.trim().slice(0, 40);
  if (said && !kept.folders.includes(said)) await store({ ...kept, folders: [...kept.folders, said] });
  refresh();
}
/** What is in it stays, and lies outside. */
export async function unfold(name: string) {
  await store({ ...kept, folders: kept.folders.filter((f) => f !== name), notes: Object.fromEntries(Object.entries(kept.notes).map(([k, n]) => [k, n.folder === name ? { ...n, folder: "" } : n])) });
  refresh();
}
export async function refold(name: string, to: string) {
  const said = to.trim().slice(0, 40);
  if (!said) return;
  await store({ ...kept, folders: [...new Set(kept.folders.map((f) => (f === name ? said : f)))], notes: Object.fromEntries(Object.entries(kept.notes).map(([k, n]) => [k, n.folder === name ? { ...n, folder: said } : n])) });
  refresh();
}

// --- all or nothing -------------------------------------------------------------------------
const SHELVES = ["phase-portables", "phase-sounds", "phase-shaders", BLOCKS];
/** Do this, and if it fails put everything back as it was. */
export async function whole<T>(run: (added: { file: (kind: FileKind, name: string, type: string, data: Uint8Array<ArrayBuffer>) => Promise<string> }) => Promise<T>): Promise<T> {
  await restoreStock();
  const was = kept,
    shelves = SHELVES.map((k) => [k, localStorage.getItem(k)] as const),
    projects = studio.projects().map((p) => $state.snapshot(p) as Project),
    added: [FileKind, string][] = [];
  try {
    return await run({
      async file(kind, name, type, data) {
        const before = { sound: own.names, picture: photos.names, film: clips.names, model: models.names }[kind].slice(),
          to = kind === "sound" ? await keepSound(name, type, data.slice().buffer) : kind === "picture" ? await keepPhoto(name, data, clips.names) : kind === "film" ? await keepClip(name, type, data, photos.names) : await keepModel(name, data);
        if (!before.includes(to)) added.push([kind, to]);
        return to;
      },
    });
  } catch (e) {
    for (const [k, v] of shelves) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    for (const p of studio.projects().slice()) if (!projects.some((q) => q.id === p.id)) studio.drop(p.id);
    for (const q of projects) if (JSON.stringify($state.snapshot(studio.projects().find((p) => p.id === q.id))) !== JSON.stringify(q)) studio.swap(q.id, q);
    await store(was).catch(() => {});
    for (const [kind, name] of added) await take(kind, name).catch(() => {});
    refresh();
    throw e;
  }
}

// --- panels ------------------------------------------------------------------------------------
/** A panel from somewhere else, held against this patch. A control finds the same module, or one of the same sort and name. */
export function fittedPanel(s: Surface, from: Data["panel"]["patch"], to: Data["panel"]["patch"]): { surface: Surface; lost: number } {
  let lost = 0;
  const ids = new Map<string, string | undefined>(),
    twin = (id: string): string | undefined => {
      if (!ids.has(id)) {
        const n = from && find(from, id),
          there = to?.nodes.find((k) => k.id === id && (!n || k.type === n.type)),
          alikes = n ? (to?.nodes.filter((k) => k.type === n.type) ?? []) : [];
        ids.set(id, (there ?? alikes.find((k) => title(k) === title(n!)) ?? (alikes.length === 1 ? alikes[0] : undefined))?.id);
      }
      return ids.get(id);
    };
  const group = (id: string) => {
    const g = from?.groups?.find((k) => k.id === id);
    return to?.groups?.find((k) => k.look && (k.id === id || (g && k.name === g.name)))?.id;
  };
  const surface: Surface = {
    ...copy(s),
    controls: copy(s).controls.map((c) => {
      const before = lost;
      const dests = c.dests.map((d) => {
        const [kind, id, ...rest] = d.to.split("/");
        if (kind !== "node") return d;
        const other = twin(id);
        if (!other) lost++;
        return other ? { ...d, to: ["node", other, ...rest].join("/") } : d;
      });
      const next = { ...c, dests };
      if (c.play?.node) {
        const other = twin(c.play.node);
        if (other) next.play = { ...c.play, node: other };
        else if (lost === before) lost++;
      }
      if (c.of && c.type === "portable") next.of = group(c.of) ?? c.of;
      if (c.of && c.type === "monitor" && c.show === "module") next.of = twin(c.of) ?? c.of;
      return next;
    }),
  };
  return { surface, lost };
}
export { renamedItem, writtenIn };
