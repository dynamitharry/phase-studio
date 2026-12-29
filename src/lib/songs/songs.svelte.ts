// The songs as a collection: what is said about them, their versions, sets and the trash.
// The projects themselves lie where they always have. This lies beside them, in a place of
// its own, and is written in one piece or not at all.
import { del, get, keys, set } from "idb-keyval";
import { holds, others } from "../keep.svelte";
import { controls } from "../performance";
import type { Project } from "../projects";
import { needsOf } from "../stock/needs";
import { files as fileKinds, isFile, type FileKind } from "../stock/kinds";
import { known } from "../stock/needs";
import { admitted } from "../stock/admit";
import { dataOf, itemOf, newId, notesOf, refresh, restoreStock, say, remove as takeAway, stock, studio, unsay, uses, usersOf, type Use } from "../stock/stock.svelte";
import { view } from "../stock/shelfview.svelte";
import { around, cleanedBook, cleanedVersion, empty, namesKept, purged, said, setOf, setsWith, versionsOf, type Book, type Entry, type Said, type Setlist, type Version } from "./book";
import { example, factsOf, musical, playing } from "./facts";
import { textOf, type Row } from "./find";
import type { Sheet } from "./sheet";

const KEY = "phase-songs",
  /** What lay there and could not be understood. It is laid aside and not thrown away. */
  HURT = "phase-songs-damaged",
  AT = "phase-version/";
let book_ = $state.raw<Book>(empty()),
  /** The song that is open can have been worked on since the last writing. */
  fresh = $state.raw<Record<string, number>>({}),
  shut = false;
/** What is said about the songs. Change it with `change`. */
export const book = () => book_;
export const songs = $state({ ready: false, /** What just happened, and how to take it back. */ notice: undefined as { text: string; undo?: () => Promise<unknown>; wrong?: boolean } | undefined });
/** Ways into the parts of the studio that show the songs. The page says how they open. */
export const doors = { collect: (_what?: string) => {}, sheet: (_s: Sheet) => {}, library: () => {}, browse: () => false };
export const tell = (text: string, undo?: () => Promise<unknown>, wrong = false) => void (songs.notice = { text, undo, wrong });
/** Do it, and say why if it could not be done. */
export async function tried<T>(run: () => Promise<T>): Promise<T | undefined> {
  try {
    return await run();
  } catch (e) {
    tell(e instanceof Error ? e.message : String(e), undefined, true);
  }
}
const full = "There is no room left in this browser, so nothing was changed. Take away a film, some sounds or old versions first.";
let queue: Promise<unknown> = Promise.resolve();
/** One change after the other. It counts when it is written, and if it cannot be, everything is as it was. */
export function change(how: (b: Book) => Book): Promise<void> {
  const run = queue.then(async () => {
    if (shut) throw Error("What is said about your songs could not be read, so nothing is written over it. Close other windows and load Phase again.");
    if (!holds()) throw Error("This window does not save. Phase is open in another one, or the projects could not be read.");
    const next = JSON.parse(JSON.stringify({ ...how(book_), stamp: newId() })) as Book;
    await set(KEY, next).catch(() => {
      throw Error(full);
    });
    book_ = next;
  });
  queue = run.catch(() => {});
  return run;
}
let restoring: Promise<void> | undefined;
others.push(async () => !restoring || shut || (cleanedBook(await get(KEY)).stamp === book_.stamp));
export const restoreSongs = () =>
  (restoring ??= (async () => {
    let raw: any,
      there: string[] = [];
    try {
      raw = await get(KEY);
      there = (await keys()).filter((k): k is string => typeof k === "string" && k.startsWith(AT)).map((k) => k.slice(AT.length));
    } catch {
      shut = true;
      return;
    }
    if (raw !== undefined && (!raw || typeof raw !== "object" || Array.isArray(raw)) && holds())
      try {
        await set(HURT, { when: Date.now(), was: raw });
      } catch {
        shut = true;
      }
    const read = cleanedBook(raw),
      listed = new Set(read.versions.map((v) => v.id)),
      kept = read.versions.filter((v) => there.includes(v.id)),
      found: Version[] = [];
    // Each version says itself what it is. If the list was lost, or the page went away before it was written, it is found again.
    for (const k of there)
      if (!listed.has(k)) {
        const v = cleanedVersion(await get(AT + k).then((r: any) => r && { ...r, data: undefined }, () => undefined));
        if (v) delete (v as any).data, found.push(v);
      }
    book_ = { ...read, versions: [...kept, ...found] };
    if (holds() && !shut && (found.length || kept.length !== read.versions.length)) await change((b) => b).catch(() => {});
    songs.ready = true;
  })());

// --- dates ------------------------------------------------------------------------------------
let watched: { id: string; mark: string } | undefined,
  timer: ReturnType<typeof setTimeout> | undefined,
  had: Set<string> | undefined;
/** Another song is on its way in. What changes until it is there is not somebody's work. */
export const leaving = () => void (watched = undefined);
/** It is open now, and this is how it was. */
export function arrived(p: Project) {
  watched = { id: p.id, mark: musical(studio.plain(p)) };
  if (songs.ready) void change((b) => said(b, [p.id], { opened: Date.now() })).catch(() => {});
}
/** This one brings its dates with it, or has none. */
export const expected = (id: string) => void had?.add(id);
/** Called with what is about to be saved. Finds out whether somebody has worked on the open song. */
export function noticed(list: Project[], id: string) {
  // One that was not here a moment ago has just come.
  const now = list.map((p) => p.id),
    came = had ? now.filter((k) => !had!.has(k) && !book_.songs[k]?.created) : [];
  had = new Set(now);
  if (came.length && songs.ready) void change((b) => came.reduce((n, k) => (n.songs[k]?.created ? n : said(n, [k], { created: Date.now() })), b)).catch(() => {});
  const p = list.find((k) => k.id === id);
  if (!p || watched?.id !== id) return;
  const mark = musical(p);
  if (mark === watched.mark) return;
  watched = { id, mark };
  // One of its own scenes was launched. That is playing it.
  if (p.scenes.length) {
    const at = playing(p);
    if (p.scenes.some((s) => playing(s) === at)) return;
  }
  fresh = { ...fresh, [id]: Date.now() };
  timer ??= setTimeout(written, 1500);
}
/** Write down when songs were worked on. Not at every touch, so it is also done when the page goes. */
export function written() {
  clearTimeout(timer);
  timer = undefined;
  const now = fresh;
  if (!Object.keys(now).length) return;
  void change((b) => Object.entries(now).reduce((n, [k, edited]) => said(n, [k], { edited }), b)).then(() => (fresh = Object.fromEntries(Object.entries(fresh).filter(([k, v]) => now[k] !== v))), () => {});
}
export const saidOf = (id: string): Said => (fresh[id] ? { ...book_.songs[id], edited: fresh[id] } : (book_.songs[id] ?? {}));

// --- the list -----------------------------------------------------------------------------------
export const binned = (id: string) => !!book_.songs[id]?.trashed;
studio.binned = binned;
export const songOf = (id: string) => studio.projects().find((p) => p.id === id);
/** Whether anybody has said something about it, so that it is theirs whatever is in it. */
const claimed = (id: string, b: Book) => { const s = b.songs[id]; return !!s && !!(s.edited || s.status || s.note || s.colour) || b.versions.some((v) => v.song === id); };
/** Every song as a line. Nothing in it is run or drawn. */
export function rows(): Row[] {
  void stock.turn;
  const b = book_,
    heard = new Map(view.heard.map((h) => [h.key, h.at])),
    mine = new Set([...b.versions.map((v) => v.song), ...b.sets.flatMap((s) => s.entries.map((e) => e.song))]);
  return studio.projects().map((q, place) => {
    const p = studio.plain(q),
      s = saidOf(p.id),
      n = notesOf("project/" + p.id);
    return {
      id: p.id, name: p.name, facts: factsOf(p), said: s, folder: n.folder, tags: n.tags, pinned: !!n.fav, shot: n.shot ?? "",
      example: !mine.has(p.id) && !claimed(p.id, b) && !n.folder && !n.tags.length && example(p),
      heard: heard.get("project/" + p.id), place, text: textOf(p, s, n.folder, n.tags, n.about),
    };
  });
}

// --- versions -------------------------------------------------------------------------------------
type Record_ = Version & { data: Record<string, unknown> };
/** A short number for a long text. Only used to see that two are the same. */
function sumOf(text: string): string {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${text.length}`;
}
/** All of the song as it is, whatever is in it. What was recorded in Takes stays with the song and is not copied. */
export function captured(p: Project): Record<string, unknown> {
  const { id: _i, takes: _t, ...data } = JSON.parse(JSON.stringify(p));
  return data;
}
/** Every file of one's own that is named in it, there or not. */
export function filesIn(p: any, name: string): string[] {
  const here = known(),
    lists: Record<FileKind, string[]> = { sound: here.sounds, picture: here.pictures, film: here.films, model: here.models },
    needs = needsOf("project", p, name).files.map((f) => f.key);
  return [...new Set([...needs, ...fileKinds.flatMap((k) => lists[k].filter((n) => uses(p, k, n)).map((n) => `${k}/${n}`))])];
}
export async function saveVersion(id: string, label = "", note = "", auto = false): Promise<Version> {
  // Every file it plays has to be known by name, or one could be thrown away under it.
  await Promise.all([restoreSongs(), restoreStock()]);
  const p = songOf(id);
  if (!p) throw Error("The song is not here any more.");
  const data = captured(studio.plain(p)),
    text = JSON.stringify(data),
    // Not the name, and not that a track was seen at its usual level.
    sum = sumOf(JSON.stringify({ ...data, name: "", mix: Object.fromEntries(Object.entries((data.mix ?? {}) as Project["mix"]).filter(([, m]) => m.volume !== 80 || m.mute || m.solo)) })),
    same = auto && versionsOf(book_, id).find((v) => v.sum === sum);
  if (same) return same;
  const v: Version = { id: newId(), song: id, name: p.name, at: Date.now(), label: label.trim().slice(0, 60), note: note.trim().slice(0, 1000), ...(auto ? { auto } : {}), ...(notesOf("project/" + id).guest ? { guest: true } : {}), bytes: new Blob([text]).size, sum, files: filesIn({ ...data, scenes: data.scenes ?? [] }, p.name) };
  if (!holds()) throw Error("This window does not save. Phase is open in another one, or the projects could not be read.");
  await set(AT + v.id, { ...v, data } satisfies Record_).catch(() => {
    throw Error(full);
  });
  try {
    await change((b) => ({ ...b, versions: [...b.versions, v] }));
  } catch (e) {
    await del(AT + v.id).catch(() => {});
    throw e;
  }
  return v;
}
// For the backup, which puts everything in at once and writes the list afterwards.
export const versionRecord = (id: string) => get<Record_>(AT + id);
export const putVersion = (v: Version, data: Record<string, unknown>) =>
  set(AT + v.id, { ...v, data }).catch(() => {
    throw Error(full);
  });
export const unputVersion = (id: string) => del(AT + id).catch(() => {});
/** The song in a version, as a project. */
export async function versionData(id: string): Promise<Project> {
  const r = await get<Record_>(AT + id).catch(() => undefined);
  if (!r?.data || typeof r.data.code !== "string") throw Error("This version could not be read.");
  const d = JSON.parse(JSON.stringify(r.data)) as Project;
  d.controls ??= controls();
  d.scenes ??= [];
  d.mix ??= {};
  return d;
}
/** Go back to a version. How the song is now is kept as a version of its own first, and if that cannot be done, nothing is. */
export async function goBack(id: string): Promise<Version | undefined> {
  const v = book_.versions.find((k) => k.id === id),
    p = v && songOf(v.song);
  if (!v || !p) throw Error("The song is not here any more. Open the version as a project of its own.");
  const key = "project/" + p.id,
    read = await versionData(id),
    // Going back to it can make it run.
    data = await admitted({ key, kind: "project", name: p.name, notes: { ...notesOf(key), guest: v.guest } }, read);
  if (!data) return;
  const was = JSON.parse(JSON.stringify(studio.plain(p))) as Project,
    before = await saveVersion(p.id, (v.auto || !v.label ? "Before going back" : `Before going back to “${v.label.slice(0, 36)}”`), "", true);
  studio.swap(p.id, { ...data, id: p.id, name: was.name, takes: was.takes });
  if (!(await studio.save())) {
    studio.swap(p.id, was);
    throw Error(full);
  }
  await change((b) => said(b, [p.id], { edited: Date.now() })).catch(() => {});
  return before;
}
/** A version as a song of its own. Answers with its id. */
export async function asNew(id: string): Promise<string> {
  const v = book_.versions.find((k) => k.id === id);
  const data = await versionData(id),
    to = newId();
  if (v?.guest || (v && notesOf("project/" + v.song).guest)) await say("project/" + to, { guest: true });
  studio.add({ ...data, id: to, name: `${data.name}, ${v?.label || "older version"}`.slice(0, 60) });
  return to;
}
export const relabel = (id: string, more: Partial<Pick<Version, "label" | "note">>) => change((b) => ({ ...b, versions: b.versions.map((v) => (v.id === id ? { ...v, ...more } : v)) }));
/** Files that were taken out of the library and that nothing but these versions plays. They go with them. */
export function lonely(ids: string[]): { key: string; name: string }[] {
  const going = book_.versions.filter((v) => ids.includes(v.id)),
    left = new Set(book_.versions.filter((v) => !ids.includes(v.id)).flatMap((v) => v.files));
  return [...new Set(going.flatMap((v) => v.files))].flatMap((key) => {
    const i = itemOf(key),
      kind = key.slice(0, key.indexOf("/")) as FileKind;
    return i?.notes.hidden && !left.has(key) && !usersOf(kind, key.slice(kind.length + 1)).some((u) => !u.older) ? [{ key, name: i.name }] : [];
  });
}
export async function dropVersions(ids: string[]) {
  await restoreStock();
  const files = lonely(ids);
  if (!holds()) throw Error("This window does not save. Phase is open in another one, or the projects could not be read.");
  // The large part first, so that it can be done when there is no room left.
  for (const id of ids) await del(AT + id);
  await change((b) => ({ ...b, versions: b.versions.filter((v) => !ids.includes(v.id)) }));
  for (const f of files) await takeAway(f.key).catch(() => {});
}

// --- away and back ----------------------------------------------------------------------------------
/** Into the trash. The song that is open is closed first, and the next one waits without a sound. */
export async function trash(ids: string[]): Promise<void> {
  await Promise.all([restoreSongs(), restoreStock()]);
  const here = ids.filter(songOf),
    open = studio.current()?.id,
    names = here.map((k) => songOf(k)!.name);
  if (!here.length) return;
  await change((b) => said(namesKept(b, namesNow()), here, { trashed: Date.now() }));
  if (open && here.includes(open)) await openNext();
  refreshed();
  tell(here.length === 1 ? `${names[0]} is in the trash.` : `${here.length} projects are in the trash.`, async () => {
    await untrash(here);
    if (open && here.includes(open)) await studio.open(open);
  });
}
studio.trash = trash;
/** The one that was opened last among those that are left, or a new one. */
async function openNext() {
  // One that has to be read first is not opened by itself.
  const left = studio.projects().filter((p) => !binned(p.id) && !notesOf("project/" + p.id).guest),
    last = left.slice().sort((a, b) => (saidOf(b.id).opened ?? 0) - (saidOf(a.id).opened ?? 0))[0];
  await studio.open(last?.id ?? "");
}
export async function untrash(ids: string[]) {
  await change((b) => said(b, ids, { trashed: undefined }));
  refreshed();
}
export async function archive(ids: string[], on = true) {
  await change((b) => said(b, ids, { archived: on ? Date.now() : undefined }));
  tell(ids.length === 1 ? `${songOf(ids[0])?.name} is ${on ? "in the archive" : "back among your projects"}.` : `${ids.length} projects are ${on ? "in the archive" : "back among your projects"}.`, () => change((b) => said(b, ids, { archived: on ? undefined : Date.now() })));
}
export const mark = (ids: string[], more: Partial<Said>) => change((b) => said(b, ids, more));
const namesNow = () => new Map(studio.projects().map((p) => [p.id, p.name]));
const refreshed = () => void (stock.ready && refresh());

/** What goes when these are deleted for good, and what stays. */
export type Loss = { songs: string[]; versions: number; bytes: number; sets: Setlist[]; /** Files that were taken out of the library already and that only these played. */ files: { key: string; name: string }[]; /** Files that stay, since the library has them or something else plays them. */ kept: number };
export function lossOf(ids: string[]): Loss {
  const mine = book_.versions.filter((v) => ids.includes(v.song)),
    used = new Set([...ids.flatMap((k) => { const p = songOf(k); return p ? filesIn(studio.plain(p), p.name) : []; }), ...mine.flatMap((v) => v.files)]),
    there = [...used].filter((k) => itemOf(k)),
    files = there.filter((k) => itemOf(k)!.notes.hidden && !stillPlayed(k, ids)).map((key) => ({ key, name: itemOf(key)!.name }));
  return { songs: ids.flatMap((k) => songOf(k)?.name ?? []), versions: mine.length, bytes: mine.reduce((n, v) => n + v.bytes, 0), sets: book_.sets.filter((s) => s.entries.some((e) => ids.includes(e.song))), files, kept: there.length - files.length };
}
function stillPlayed(key: string, but: string[]): boolean {
  const kind = key.slice(0, key.indexOf("/")) as FileKind,
    name = key.slice(kind.length + 1);
  return usersOf(kind, name).some((u) => !but.some((id) => u.key === "project/" + id));
}
/** The trash and the older versions play files too. */
studio.unseen = (kind, name): Use[] => {
  const key = `${kind}/${name}`,
    out: Use[] = studio.projects().filter((p) => binned(p.id) && uses(studio.plain(p), kind, name)).map((p) => ({ key: "project/" + p.id, name: p.name + " in the trash", kind: "project" }));
  for (const v of book_.versions)
    if (v.files.includes(key) && !out.some((u) => u.key === "project/" + v.song)) out.push({ key: "project/" + v.song, name: `an older version of ${songOf(v.song)?.name ?? v.name}`, kind: "project", older: true });
  return out;
};
/** For good. Only what lies in the trash can go. */
export async function purge(ids: string[]) {
  await restoreStock();
  const going = ids.filter(binned),
    { files } = lossOf(going),
    versions = book_.versions.filter((v) => going.includes(v.song)).map((v) => v.id);
  if (!holds()) throw Error("This window does not save. Phase is open in another one, or the projects could not be read.");
  const names = namesNow();
  for (const id of going) if (songOf(id)) studio.drop(id);
  // As long as the browser still has them written down, what they need stays: they may be there when the page is loaded again.
  const saved = await studio.save();
  refreshed();
  if (!saved) throw Error("The browser could not write that down, so their versions, sounds and pictures are left as they were. If they are in the trash when you load Phase again, delete them once more.");
  for (const v of versions) await del(AT + v);
  await change((b) => purged(namesKept(b, names), going));
  await unsay(going.map((k) => "project/" + k)).catch(() => {});
  for (const f of files) if (isFile(f.key.split("/")[0])) await takeAway(f.key).catch(() => {});
  refreshed();
}

// --- sets ----------------------------------------------------------------------------------------------
/** Open a song of one's own accord. Code from somebody else is shown first. Answers whether it is open. */
export async function openSong(id: string): Promise<boolean> {
  const p = songOf(id);
  if (!p) return false;
  const key = "project/" + id,
    notes = notesOf(key);
  if (notes.guest) {
    const d = await admitted({ key, kind: "project", name: p.name, notes }, dataOf(key));
    if (!d) return false;
    studio.swap(id, d);
  }
  await studio.open(id);
  return true;
}
export const canOpen = (id: string) => !!songOf(id) && !binned(id);
/** Open the song at a place in a set, and remember where that is. The music stops, as whenever a song is opened. */
export async function goTo(set: string, entry: string) {
  const e = setOf(book_, set)?.entries.find((k) => k.id === entry);
  if (!e || !canOpen(e.song)) return;
  if (await openSong(e.song)) await change((b) => ({ ...b, at: { set, entry } })).catch(() => (book_ = { ...book_, at: { set, entry } }));
}
export const leaveSet = () => change((b) => ({ ...b, at: undefined }));
/** Where in which set the open song is, and what is next. */
export function stage(): { set: Setlist; entry: Entry; at: number; before?: Entry; after?: Entry } | undefined {
  const s = book_.at && setOf(book_, book_.at.set),
    entry = s?.entries.find((e) => e.id === book_.at!.entry);
  return s && entry ? { set: s, entry, ...around(s, entry.id, canOpen) } : undefined;
}
export { setsWith, versionsOf };
