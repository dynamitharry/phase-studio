// What a song is when it leaves for another device: the song as it is saved, what is said about it,
// and the files of one's own that it plays, each in pieces that can be sent one at a time.
//
// It is what everybody has agreed to. What guests have on trial is not in it (studio.plain), and
// neither is anything about this browser.
import { strFromU8, strToU8 } from "fflate";
import { clips } from "../clips.svelte";
import { modelFile } from "../models.svelte";
import { soundFile } from "../own.svelte";
import { photoFile } from "../photos.svelte";
import { imported, type Project } from "../projects";
import { cleanedSaid, type Said } from "../songs/book";
import { musical } from "../songs/facts";
import { book, filesIn } from "../songs/songs.svelte";
import { isFile, rewired, type FileKind } from "../stock/kinds";
import { needsOf } from "../stock/needs";
import { hex } from "../stock/package";
import { bytesOf, cleanedNotes, notesOf, studio, type Notes } from "../stock/stock.svelte";

export const PART = 4_000_000,
  FORMAT = 1,
  SONG = "song";
type Bytes = Uint8Array<ArrayBuffer>;
export type Filed = { key: string; type: string; bytes: number; sha256: string; parts: string[] };
/** The names that files have in the cloud, where they have another one here: "sound/own_kick_2" here is "own_kick" there. */
export type Names = Record<string, string>;
export type Doc = {
  format: "phase-cloud-song";
  formatVersion: number;
  /** Two with the same one are the same to whoever made them. */
  mark: string;
  song: Omit<Project, "id">;
  notes: Partial<Notes>;
  said: Pick<Said, "status" | "note" | "colour">;
  /** Files it plays that were not in the browser it came from. */
  missing: string[];
  /** What it fetches from elsewhere when it plays. */
  outside: string[];
};
export type Packed = { doc: Doc; files: Filed[]; names: Names; bytes: number; /** Piece by piece, read when it is time. */ read: (sha256: string) => Promise<Bytes> };

const plain = (v: any, out: ReadonlySet<string>): any => (Array.isArray(v) ? v.map((o) => plain(o, out)) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined && !out.has(k)).sort().map((k) => [k, plain(v[k], out)])) : v);
// How somebody looked at it, and what Phase writes in it by itself.
const LOOKS = new Set(["id", "zoom", "mode", "expanded", "code", "bpm", "mix", "controls", "patch", "space", "scenes", "surface"]),
  OURS = new Set(["uid", "folder", "fav", "hidden", "changed", "shared"]);
/** All that makes it another song than it was, also where things lie. Not what opening it does. */
const told = (p: Omit<Project, "id">) =>
  musical(p as Project) + JSON.stringify(plain(p, LOOKS)) + JSON.stringify(p.surface ? plain({ ...p.surface, locked: 0 }, new Set()) : 0) + JSON.stringify([p.patch, ...(p.scenes ?? []).map((s) => s.patch)].map((g) => g?.nodes.map((n) => [n.id, Math.round(n.x), Math.round(n.y)])));
const markOf = (song: Omit<Project, "id">, notes: Partial<Notes>, said: Doc["said"], files: { key: string; sha256: string }[]) =>
  hex(strToU8(told(song) + JSON.stringify(plain(notes, OURS)) + JSON.stringify(plain(said, new Set())) + JSON.stringify(files.map((f) => [f.key, f.sha256]).sort())) as Bytes);

// --- files ----------------------------------------------------------------------------------------
// A file is read and summed once, for as long as it is the same file.
type Sums = { type: string; bytes: number; sha256: string; parts: string[] };
const sums = new WeakMap<object, Map<string, Sums>>();
const itself = (kind: FileKind, name: string): object | undefined => (kind === "sound" ? soundFile(name)?.data : kind === "picture" ? photoFile(name) : kind === "model" ? modelFile(name) : clips.names);
export async function summed(key: string): Promise<Sums | undefined> {
  const kind = key.slice(0, key.indexOf("/")) as FileKind,
    name = key.slice(kind.length + 1),
    it = itself(kind, name);
  if (!it) return;
  const old = sums.get(it)?.get(key);
  if (old) return old;
  const got = await bytesOf(kind, name);
  if (!got) return;
  const parts: string[] = [];
  for (let i = 0; i < got.data.length; i += PART) parts.push(await hex(got.data.slice(i, i + PART)));
  const s = { type: got.type, bytes: got.data.length, sha256: parts.length === 1 ? parts[0] : await hex(got.data), parts };
  if (!sums.has(it)) sums.set(it, new Map());
  sums.get(it)!.set(key, s);
  return s;
}

/** The song as it would be sent now. Nothing is changed here. */
export async function packed(id: string, names: Names = {}): Promise<Packed | undefined> {
  const q = studio.projects().find((k) => k.id === id);
  if (!q) return;
  const { id: _i, ...own } = JSON.parse(JSON.stringify(studio.plain(q))) as Project,
    n = JSON.parse(JSON.stringify(notesOf("project/" + id))) as Notes,
    s = cleanedSaid(book().songs[id]),
    said: Doc["said"] = { ...(s.status ? { status: s.status } : {}), ...(s.note ? { note: s.note } : {}), ...(s.colour ? { colour: s.colour } : {}) },
    { folder: _f, fav: _v, hidden: _h, changed: _c, shared: _s, ...notes } = n,
    needs = needsOf("project", own, own.name),
    missing: string[] = [],
    files: Filed[] = [],
    from = new Map<string, { key: string; at: number }>(),
    to: Names = {},
    used = new Set<string>();
  for (const key of filesIn(own, own.name)) {
    const got = await summed(key);
    if (!got) {
      missing.push(key);
      continue;
    }
    // Two that have the same name there would be one.
    const kind = key.slice(0, key.indexOf("/") + 1),
      plainly = names[key] ?? key.slice(kind.length);
    let name = plainly;
    for (let i = 2; used.has(kind + name); i++) name = `${plainly}_${i}`;
    used.add(kind + name);
    if (kind + name !== key) to[key] = name;
    files.push({ key: kind + name, ...got });
    got.parts.forEach((p, i) => from.set(p, { key, at: i * PART }));
  }
  const song = Object.keys(to).length ? rewired(own, to) : own,
    doc: Doc = {
      format: "phase-cloud-song", formatVersion: FORMAT, mark: await markOf(song, notes, said, files), song, notes, said, missing,
      outside: [...new Set([...needs.library.map((l) => l.name), ...needs.requests, ...needs.unsupported])].slice(0, 60),
    },
    data = strToU8(JSON.stringify(doc)) as Bytes,
    parts: string[] = [];
  for (let i = 0; i < data.length; i += PART) parts.push(await hex(data.slice(i, i + PART)));
  let open: { key: string; data: Bytes } | undefined;
  return {
    doc, names: to, bytes: data.length + files.reduce((a, f) => a + f.bytes, 0),
    files: [{ key: SONG, type: "application/json", bytes: data.length, sha256: parts.length === 1 ? parts[0] : await hex(data), parts }, ...files],
    async read(sha256) {
      const i = parts.indexOf(sha256);
      if (i >= 0) return data.slice(i * PART, (i + 1) * PART);
      const f = from.get(sha256);
      if (!f) throw Error("That is not a piece of it.");
      if (open?.key !== f.key) {
        const kind = f.key.slice(0, f.key.indexOf("/")) as FileKind,
          got = await bytesOf(kind, f.key.slice(kind.length + 1));
        if (!got) throw Error("A file it plays has just been taken out of the library.");
        open = { key: f.key, data: got.data };
      }
      return open.data.slice(f.at, f.at + PART);
    },
  };
}
/** What came, if it is a song that this Phase can read. It is looked at and not run. */
export function unpacked(data: Uint8Array): Doc {
  const no = Error("This could not be read, so nothing here has changed.");
  let d: any;
  try {
    d = JSON.parse(strFromU8(data));
  } catch {
    throw no;
  }
  if (d?.format !== "phase-cloud-song" || !Number.isInteger(d.formatVersion)) throw no;
  if (d.formatVersion > FORMAT) throw Error("It was saved with a newer Phase. Load Phase again to get the newest one.");
  try {
    // It has to be readable, and is kept as it was, with what this Phase does not know of.
    imported({ ...d.song });
    if (typeof d.song.name !== "string" || !Number.isFinite(d.song.bpm)) throw no;
  } catch {
    throw no;
  }
  const words = (v: any) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.slice(0, 200)).slice(0, 200) : []);
  const { status, note, colour } = cleanedSaid(d.said);
  return { ...d, mark: String(d.mark), notes: cleanedNotes(d.notes), said: { ...(status ? { status } : {}), ...(note ? { note } : {}), ...(colour ? { colour } : {}) }, missing: words(d.missing), outside: words(d.outside) };
}
export const fileKey = (key: unknown): key is string => typeof key === "string" && isFile(key.slice(0, key.indexOf("/")) as FileKind) && key.length < 200;

// --- what is different ------------------------------------------------------------------------------
const same = (a: unknown, b: unknown) => JSON.stringify(plain(a, new Set())) === JSON.stringify(plain(b, new Set()));
/** In words, what one of them has that the other has not. */
export function differences(here: { doc: Doc; files: Filed[] }, there: { doc: Doc; files: Filed[] }): string[] {
  const a = here.doc.song as Project,
    b = there.doc.song as Project,
    out: string[] = [],
    parts = (p: Project) => ({ ...p, mix: {}, controls: undefined, scenes: [], bpm: 0 }) as unknown as Project,
    nodes = (p: Project) => p.patch?.nodes.length ?? 0,
    sum = (l: Filed[]) => new Map(l.filter((f) => f.key !== SONG).map((f) => [f.key, f.sha256])),
    fa = sum(here.files),
    fb = sum(there.files),
    called = (k: string) => k.slice(k.indexOf("/") + 1).replace(/^own_/, "");
  if (a.name !== b.name) out.push(`Its name: ${a.name} here, ${b.name} there`);
  if (a.bpm !== b.bpm) out.push(`The tempo: ${Math.round(a.bpm)} BPM here, ${Math.round(b.bpm)} there`);
  if (nodes(a) !== nodes(b)) out.push(`The patch: ${nodes(a)} modules here, ${nodes(b)} there`);
  else if (musical(parts(a)) !== musical(parts(b))) out.push(a.patch || b.patch ? "What is in the patch or the code" : "The code");
  if (!same(a.mix, b.mix) || !same(a.controls, b.controls)) out.push("The mix, or how knobs and sliders are set");
  if ((a.scenes?.length ?? 0) !== (b.scenes?.length ?? 0)) out.push(`Scenes: ${a.scenes?.length ?? 0} here, ${b.scenes?.length ?? 0} there`);
  else if (!same(a.scenes, b.scenes)) out.push("What is in the scenes");
  const only = [...fa.keys()].filter((k) => !fb.has(k)).map(called),
    theirs = [...fb.keys()].filter((k) => !fa.has(k)).map(called),
    other = [...fa.keys()].filter((k) => fb.has(k) && fb.get(k) !== fa.get(k)).map(called);
  if (only.length) out.push(`Files only here: ${only.join(", ")}`);
  if (theirs.length) out.push(`Files only there: ${theirs.join(", ")}`);
  if (other.length) out.push(`Files that are not the same: ${other.join(", ")}`);
  if (!same(plain(here.doc.notes, OURS), plain(there.doc.notes, OURS)) || !same(here.doc.said, there.doc.said)) out.push("Notes, tags, status or cover");
  return out.length ? out : ["Something small, like where a module lies or how it is shown"];
}
