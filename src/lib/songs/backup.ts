// A backup is for whoever made it: every project as it is, with its notes, versions, sets and
// files. A package (stock/package.ts) is for others and leaves all that out. The two are
// different files, so that one is never sent in the place of the other.
import { strFromU8, strToU8 } from "fflate";
import { imported, type Project } from "../projects";
import { readGlb } from "../world/meshes";
import { alike, cleanedItem, isFile, renamedItem, rewired, type FileKind, type Made } from "../stock/kinds";
import { hex } from "../stock/package";
import { cleanedNotes, freeName, keep, bytesOf, dataOf, folder, itemOf, newId, notesOf, restoreStock, say, sayAll, shotOf, stock, studio, whole, type Notes } from "../stock/stock.svelte";
import { cleanedSearch } from "../stock/seek";
import { view, takeBack, type Saved } from "../stock/shelfview.svelte";
import { cleanedFilter } from "./find";
import { cleanedBook, cleanedSaid, said, type Book, type Entry, type Said, type Setlist, type Version } from "./book";
import { musical } from "./facts";
import { book, change, expected, filesIn, putVersion, saveVersion, unputVersion, versionRecord } from "./songs.svelte";
import { unzipper, zipper, type Bytes } from "./zip";

const LIST = "phase-backup.json",
  VERSION = 1;
type Lying = { path: string; sha256: string };
type FileIn = Lying & { kind: FileKind; name: string; type: string; bytes: number };
type List = {
  format: "phase-backup";
  formatVersion: number;
  made: string;
  /** Everything, and not a few that were chosen. */
  whole: boolean;
  projects: (Lying & { id: string; name: string })[];
  versions: (Lying & { id: string; song: string })[];
  things: (Lying & { kind: Made; name: string; key: string })[];
  files: FileIn[];
  /** Files that something plays and that were not in the browser any more. */
  missing: string[];
  songs: Record<string, Said>;
  sets: Setlist[];
  notes: Record<string, Notes>;
  shots: Record<string, string>;
  folders: string[];
  searches: Saved[];
  stars: string[];
};
export type Wrapped = { file: Blob; projects: number; versions: number; files: number; missing: string[] };
export class Called extends Error {}

/** Make one. With no ids it is everything there is. */
export async function backUp(ids: string[] | undefined, step: (text: string) => void = () => {}, off: () => boolean = () => false): Promise<Wrapped> {
  await restoreStock();
  const b = JSON.parse(JSON.stringify(book())) as Book,
    all = studio.projects().map((p) => studio.plain(p)),
    going = ids ? all.filter((p) => ids.includes(p.id)) : all,
    mine = new Set<string>(going.map((p) => p.id)),
    versions = b.versions.filter((v) => !ids || mine.has(v.song)),
    things = ids ? [] : stock.items.filter((i) => i.kind !== "project" && !isFile(i.kind)),
    zip = zipper(),
    list: List = {
      format: "phase-backup", formatVersion: VERSION, made: new Date().toISOString(), whole: !ids, projects: [], versions: [], things: [], files: [], missing: [],
      songs: Object.fromEntries(Object.entries(b.songs).filter(([k]) => mine.has(k))),
      sets: ids ? b.sets.filter((s) => s.entries.length && s.entries.every((e) => mine.has(e.song))) : b.sets,
      notes: {}, shots: {}, folders: ids ? [] : [...stock.folders], searches: ids ? [] : view.saved.map((s) => ({ ...s })), stars: ids ? [] : [...view.stars],
    };
  const note = (key: string) => {
    const n = JSON.parse(JSON.stringify(notesOf(key))) as Notes;
    if (JSON.stringify({ ...n, uid: "" }) !== JSON.stringify({ ...cleanedNotes({}), uid: "" })) list.notes[key] = n;
  };
  // The list goes first in the file, so everything it speaks of is weighed before anything is packed.
  const waiting: [string, Uint8Array][] = [],
    lay = async (path: string, data: unknown): Promise<Lying> => {
      const bytes = strToU8(JSON.stringify(data)) as Bytes;
      waiting.push([path, bytes]);
      return { path, sha256: await hex(bytes) };
    };
  for (const [i, p] of going.entries()) list.projects.push({ id: p.id, name: p.name, ...(await lay(`projects/${i + 1}.json`, p)) }), note("project/" + p.id);
  for (const [i, v] of versions.entries()) {
    const r = await versionRecord(v.id);
    if (r) list.versions.push({ id: v.id, song: v.song, ...(await lay(`versions/${i + 1}.json`, { ...r, ...v })) });
  }
  for (const [i, t] of things.entries()) {
    list.things.push({ kind: t.kind as Made, name: t.name, key: t.key, ...(await lay(`things/${i + 1}.json`, dataOf(t.key))) });
    note(t.key);
    if (shotOf(t)) list.shots[t.key] = shotOf(t);
  }
  const wanted = new Set([...going.flatMap((p) => filesIn(p, p.name)), ...versions.flatMap((v) => v.files), ...(ids ? [] : stock.items.filter((i) => isFile(i.kind)).map((i) => i.key))]);
  let n = 0;
  for (const key of wanted) {
    if (off()) throw new Called("Called off.");
    const kind = key.slice(0, key.indexOf("/")) as FileKind,
      name = key.slice(kind.length + 1),
      got = await bytesOf(kind, name);
    step(`Looking at files, ${++n} of ${wanted.size}`);
    if (!got) {
      list.missing.push(key);
      continue;
    }
    list.files.push({ kind, name, type: got.type, bytes: got.data.length, path: `files/${list.files.length + 1}`, sha256: await hex(got.data) });
    note(key);
  }
  zip.add(LIST, strToU8(JSON.stringify(list)));
  for (const [path, bytes] of waiting) zip.add(path, bytes);
  n = 0;
  for (const f of list.files) {
    if (off()) throw new Called("Called off.");
    step(`Packing files, ${++n} of ${list.files.length}`);
    zip.add(f.path, (await bytesOf(f.kind, f.name))!.data, true);
    await new Promise((ok) => setTimeout(ok));
  }
  return { file: zip.end(), projects: list.projects.length, versions: list.versions.length, files: list.files.length, missing: list.missing };
}
export const nameOfFile = (all: boolean, now = new Date()) => `Phase ${all ? "backup" : "backup of a few"} ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.phase-backup`;

// --- having it back ------------------------------------------------------------------------------
/** Whether a file is one of these, whatever it is called. */
export async function isBackup(file: Blob): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 30 + LIST.length).arrayBuffer());
  return b[0] === 0x50 && b[1] === 0x4b && strFromU8(b.subarray(30)) === LIST;
}
export type Read = {
  made: string;
  whole: boolean;
  projects: { data: Project; /** How it meets what is here. */ meets: "new" | "same" | "differs"; here?: string }[];
  versions: (Version & { data: Record<string, unknown> })[];
  things: { kind: Made; key: string; data: any }[];
  files: (FileIn & { read: () => Promise<Bytes> })[];
  missing: string[];
  skipped: string[];
  book: Book;
  notes: Record<string, any>;
  shots: Record<string, string>;
  folders: string[];
  searches: Saved[];
  stars: string[];
};
const same = (a: Project, b: Project) => a.name === b.name && musical(a) === musical(b);
const array = (v: any): any[] => (Array.isArray(v) ? v : []);
const record = (v: any): Record<string, any> => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
/** Read all of it and hold every piece against its sum. Nothing here is changed, and nothing in it is run. */
export async function readBackup(file: Blob, step: (text: string) => void = () => {}): Promise<Read> {
  await restoreStock();
  const inside = await unzipper(file).catch(() => { throw Error("The file is damaged, or not all of it is here. Nothing has been changed."); }),
    piece = async (o: any): Promise<Bytes> => {
      const got = await inside.get(String(o?.path))?.read();
      if (!got || (await hex(got)) !== o.sha256) throw Error("Part of the file is damaged. Nothing has been changed. Try another copy of it.");
      return got;
    };
  let list: List;
  try {
    list = JSON.parse(strFromU8(await inside.get(LIST)!.read()));
  } catch {
    throw Error("This is not a backup from Phase. Nothing has been changed.");
  }
  if (list.format !== "phase-backup" || !Number.isInteger(list.formatVersion)) throw Error("This is not a backup from Phase. Nothing has been changed.");
  if (list.formatVersion > VERSION) throw Error("It was made with a newer Phase. Load Phase again to get the newest one. Nothing has been changed.");
  const out: Read = { made: String(list.made ?? ""), whole: !!list.whole, projects: [], versions: [], things: [], files: [], missing: array(list.missing).filter((m) => typeof m === "string"), skipped: [], book: cleanedBook({ songs: list.songs, sets: list.sets }), notes: record(list.notes), shots: record(list.shots), folders: array(list.folders).filter((f) => typeof f === "string"), searches: array(list.searches), stars: array(list.stars).filter((s) => typeof s === "string") };
  const here = studio.projects().map((p) => studio.plain(p));
  step("Reading the projects");
  for (const o of array(list.projects)) {
    const data = JSON.parse(strFromU8(await piece(o)));
    try {
      // It has to be readable, but is kept as it was, with what this Phase does not know of.
      imported(data);
      if (typeof data.id !== "string" || !data.id || typeof data.name !== "string" || !Number.isFinite(data.bpm)) throw undefined;
    } catch {
      out.skipped.push(String(o.name ?? "A project"));
      continue;
    }
    const old = here.find((p) => p.id === data.id),
      twin = old && same(old, data) ? old : here.find((p) => same(p, data));
    out.projects.push({ data, meets: twin ? "same" : old ? "differs" : "new", ...(twin || old ? { here: (twin ?? old)!.id } : {}) });
  }
  for (const o of array(list.versions)) {
    const r = JSON.parse(strFromU8(await piece(o)));
    if (typeof r?.data?.code === "string" && typeof r.id === "string" && typeof r.song === "string") out.versions.push(r);
    else out.skipped.push("A version");
  }
  for (const o of array(list.things)) {
    const data = JSON.parse(strFromU8(await piece(o)));
    if (["portable", "instrument", "preset", "shader", "world", "logic", "panel"].includes(o.kind) && typeof o.key === "string" && cleanedItem(o.kind as Made, data)) out.things.push({ kind: o.kind, key: o.key, data });
    else out.skipped.push(String(o.name ?? "Something in the library"));
  }
  let n = 0;
  for (const o of array(list.files)) {
    step(`Looking at files, ${++n} of ${list.files.length}`);
    if (!isFile(o?.kind) || typeof o.name !== "string") continue;
    const data = await piece(o);
    if (o.kind === "model")
      try {
        readGlb(data.slice().buffer);
      } catch {
        out.skipped.push(o.name);
        continue;
      }
    out.files.push({ ...o, read: () => piece(o) });
  }
  return out;
}
export type Back = { added: number; kept: number; versions: number; sets: number; files: number; copies: number };
/** Take it in. All of it or nothing: if anything fails or somebody calls it off, everything is as it was. */
export async function bringBack(r: Read, differing: "both" | "replace", step: (text: string) => void = () => {}, off: () => boolean = () => false): Promise<Back> {
  const was = book(),
    laid: string[] = [],
    stop = () => {
      if (off()) throw new Called("Called off. Everything is as it was.");
    };
  return whole(async (add) => {
    try {
      const names: Record<string, string> = {},
        ids = new Map<string, string>(),
        fresh: string[] = [],
        back: Back = { added: 0, kept: 0, versions: 0, sets: 0, files: 0, copies: 0 };
      let n = 0;
      for (const f of r.files) {
        stop();
        step(`Keeping files, ${++n} of ${r.files.length}`);
        const key = `${f.kind}/${f.name}`,
          to = await add.file(f.kind, f.name, f.type ?? "", await f.read());
        names[key] = to;
        back.files++;
        const there = notesOf(`${f.kind}/${to}`);
        if (r.notes[key] && !there.by && !there.licence && !there.folder && !there.tags.length) await say(`${f.kind}/${to}`, cleanedNotes(r.notes[key]));
      }
      const turned = Object.entries(names).some(([k, v]) => k.slice(k.indexOf("/") + 1) !== v),
        fit = <T>(d: T): T => (turned ? rewired(d, names) : d);
      step("Keeping the projects");
      // They are as old as they say, and not from today.
      const come = (id: string) => (fresh.push(id), expected(id));
      for (const { data, meets, here } of r.projects) {
        stop();
        if (meets === "same") {
          ids.set(data.id, here!);
          back.kept++;
          continue;
        }
        const next = fit(JSON.parse(JSON.stringify(data)) as Project);
        if (meets === "differs" && differing === "replace" && !r.notes["project/" + data.id]?.guest) {
          const v = await saveVersion(here!, "Before the backup", "", true);
          laid.push(v.id);
          studio.swap(here!, next);
          ids.set(data.id, here!);
        } else {
          if (meets === "differs") (next.id = newId()), (next.name = `${next.name} (backup)`.slice(0, 60)), back.copies++;
          ids.set(data.id, next.id);
          come(next.id);
          studio.add(next);
        }
        back.added++;
      }
      step("Keeping versions and sets");
      const have = new Set(book().versions.map((v) => v.id)),
        versions: Version[] = [];
      for (const { data, ...v } of r.versions) {
        stop();
        if (have.has(v.id)) continue;
        const one = { ...v, song: ids.get(v.song) ?? v.song, files: array(v.files).map((k: string) => (names[k] ? k.slice(0, k.indexOf("/") + 1) + names[k] : k)) } as Version;
        laid.push(v.id);
        await putVersion(one, fit(data));
        versions.push(one);
      }
      back.versions = versions.length;
      await change((b) => {
        let next: Book = { ...b, versions: [...b.versions, ...versions] };
        for (const [from, to] of ids) {
          const theirs = cleanedSaid(r.book.songs[from]);
          // What is said here already counts, unless the song itself came from the backup.
          next = said(next, [to], fresh.includes(to) ? theirs : { ...theirs, ...b.songs[to], ...(b.songs[to]?.trashed && !theirs.trashed ? { trashed: undefined } : {}) });
        }
        for (const s of r.book.sets) {
          const entries = s.entries.map((e): Entry => ({ ...e, song: ids.get(e.song) ?? e.song })),
            old = next.sets.find((k) => k.id === s.id);
          if (old && JSON.stringify(old.entries) === JSON.stringify(entries) && old.name === s.name) continue;
          back.sets++;
          next = { ...next, sets: [...next.sets, old ? { ...s, id: newId(), name: `${s.name} (backup)`.slice(0, 60), entries: entries.map((e) => ({ ...e, id: newId() })) } : { ...s, entries }] };
        }
        return next;
      });
      for (const f of r.folders) await folder(f);
      const about = new Map([...ids].flatMap(([from, to]): [string, Partial<Notes>][] => {
        const notes = r.notes["project/" + from] && cleanedNotes(r.notes["project/" + from]);
        return notes && (fresh.includes(to) || !notesOf("project/" + to).folder) ? [["project/" + to, fresh.includes(to) ? notes : { folder: notes.folder }]] : [];
      }));
      await sayAll([...about.keys()], (_n, key) => about.get(key)!);
      for (const t of r.things) {
        stop();
        const data = fit(t.data),
          old = itemOf(t.key),
          notes = r.notes[t.key] ? cleanedNotes(r.notes[t.key]) : undefined;
        if (old && alike(t.kind, dataOf(t.key), data)) continue;
        const next = old ? renamedItem(t.kind, data, freeName(t.kind, data.name)) : data;
        if (old && t.kind === "portable") (next as any).id = "p" + newId().slice(0, 8);
        await keep(t.kind, next as any, { ...(notes ?? {}), ...(old ? { uid: newId() } : {}), ...(r.shots[t.key] ? { shot: r.shots[t.key] } : {}) });
      }
      stop();
      step("Saving");
      if (!(await studio.save())) throw Error("There is no room for it in this browser. Everything is as it was.");
      takeBack(r.searches.flatMap((s: any) => (typeof s?.name === "string" ? [{ name: s.name.slice(0, 160), source: ["mine", "factory", "exchange"].includes(s.source) ? s.source : "mine", search: cleanedSearch(s.search), ...(s.songs ? { songs: { view: String(s.songs.view ?? "all"), filter: cleanedFilter(s.songs.filter) } } : {}) } as Saved] : [])), r.stars);
      return back;
    } catch (e) {
      await change(() => was).catch(() => {});
      const there = new Set(was.versions.map((v) => v.id));
      for (const id of laid) if (!there.has(id)) await unputVersion(id);
      throw e;
    }
  });
}
