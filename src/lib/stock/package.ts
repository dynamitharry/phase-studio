// A .phase file: a zip with a list of what is in it, the things as plain text and
// the files they play. docs/phase-package.md says what every part means. Opening
// one only reads it. Nothing in it is run, drawn or kept before somebody says so.
import { strFromU8, strToU8, zipSync, type Zippable } from "fflate";
import { LIMITS, VERSION, lidOff, looksLike } from "./box";
import { piece, type Machine } from "../motionlab/machine";
import { cleanedItem, isFile, kinds, moduleFor, nameIn, outward, rewired, waiting, writtenIn, type FileKind, type Kind, type Made, type Written } from "./kinds";
import type { Needs } from "./needs";
import type { Notes, Origin } from "./stock.svelte";

export type Said = Pick<Notes, "by" | "version" | "licence" | "credit" | "about" | "how" | "tags">;
export type FileEntry = { kind: FileKind; name: string; title?: string; path?: string; type?: string; bytes?: number; sha256?: string; /** It stayed at home, or was not there. */ left?: boolean; by?: string; licence?: string; credit?: string };
export type ItemEntry = Said & { uid: string; kind: Kind; name: string; path?: string; /** What it is, where it travels inside something else. */ was?: Kind; /** For something that is a file and nothing more. */ file?: string; shot?: string; folder?: string; origin?: Origin; needs: string[]; /** Sounds from the free library. */ library: string[] };
export type List = Said & { format: "phase-package"; formatVersion: number; name: string; made: string; items: ItemEntry[]; files: FileEntry[]; recordings: { path: string; at: string; sha256: string }[] };

export const hex = async (data: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((b) => b.toString(16).padStart(2, "0")).join("");
const ending: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/flac": "flac", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/webm": "webm", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "model/gltf-binary": "glb" };
const endingOf = (type: string, kind: FileKind) => ending[type.split(";")[0]] ?? { sound: "wav", picture: "png", film: "mp4", model: "glb" }[kind];

// --- making one -------------------------------------------------------------------------
export type Going = { kind: Kind; id: string; name: string; data?: any; notes: Notes; shot: string; needs: Needs };
export type Wrap = { name: string; said: Said; /** Files that stay at home, by "kind/name". */ left: string[]; /** Take the recordings from the free library along. */ recordings: boolean };
export async function pack(
  things: Going[],
  wrap: Wrap,
  read: { file: (kind: FileKind, name: string) => Promise<{ type: string; data: Uint8Array<ArrayBuffer> } | undefined>; recording: (path: string) => Promise<Uint8Array<ArrayBuffer>>; recordings: (name: string) => string[]; notes: (key: string) => Notes },
  step: (text: string) => void = () => {},
): Promise<Uint8Array<ArrayBuffer>> {
  const out: Zippable = {},
    list: List = { format: "phase-package", formatVersion: VERSION, name: wrap.name, ...wrap.said, made: new Date().toISOString().slice(0, 10), items: [], files: [], recordings: [] };
  for (const [i, t] of things.entries()) {
    const { notes } = t,
      entry: ItemEntry = {
        uid: notes.uid, ...(mechanical(t.kind) ? { kind: "preset" as const, was: t.kind } : { kind: t.kind }), name: t.name, by: notes.by, version: notes.version, licence: notes.licence, credit: notes.credit, about: notes.about, how: notes.how, tags: [...notes.tags],
        ...(notes.folder ? { folder: notes.folder } : {}), ...(notes.origin ? { origin: { ...notes.origin } } : {}),
        needs: t.needs.files.map((f) => f.key), library: t.needs.library.map((l) => l.name),
      };
    if (isFile(t.kind)) entry.file = t.kind + "/" + t.id;
    else {
      entry.path = `items/${i + 1}.json`;
      out[entry.path] = strToU8(JSON.stringify(t.kind === "project" ? outward(t.data) : mechanical(t.kind) ? { name: t.name, nodes: [moduleFor(t.kind, t.data, t.name)], cables: [] } : t.data, null, 1));
    }
    const shot = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(t.shot);
    if (shot) {
      entry.shot = `previews/${i + 1}.${shot[1] === "jpeg" ? "jpg" : shot[1]}`;
      out[entry.shot] = [Uint8Array.from(atob(shot[2]), (c) => c.charCodeAt(0)), { level: 0 }];
    }
    list.items.push(entry);
  }
  const files = new Map(things.flatMap((t) => t.needs.files.map((f) => [f.key, f] as const)));
  let n = 0;
  for (const f of files.values()) {
    const said = read.notes(f.key),
      entry: FileEntry = { kind: f.kind, name: f.name, ...(said.title ? { title: said.title } : {}), ...(said.by ? { by: said.by } : {}), ...(said.licence ? { licence: said.licence } : {}), ...(said.credit ? { credit: said.credit } : {}) };
    step(`Reading files, ${++n} of ${files.size}`);
    const got = await read.file(f.kind, f.name);
    // What stays at home is still told apart from another file with the same name.
    if (!got || wrap.left.includes(f.key)) Object.assign(entry, { left: true, ...(got ? { sha256: await hex(got.data) } : {}) });
    else {
      Object.assign(entry, { path: `files/${n}.${endingOf(got.type, f.kind)}`, type: got.type, bytes: got.data.length, sha256: await hex(got.data) });
      out[entry.path!] = [got.data, { level: 0 }];
    }
    list.files.push(entry);
  }
  if (wrap.recordings) {
    const paths = [...new Set(things.flatMap((t) => t.needs.library.flatMap((l) => read.recordings(l.name))))];
    let done = 0;
    const waiting = [...paths.entries()];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
          const [i, path] = next,
            at = `recordings/${i + 1}.${path.split(".").at(-1)!.toLowerCase().replace(/\W/g, "")}`;
          // It has its place in the file before it has arrived, so that the same things always make the same package.
          out[at] = new Uint8Array();
          const data = await read.recording(path);
          out[at] = [data, { level: 0 }];
          list.recordings.push({ path, at, sha256: await hex(data) });
          step(`Fetching recordings, ${++done} of ${paths.length}`);
        }
      }),
    );
    list.recordings.sort((a, b) => a.path.localeCompare(b.path));
  }
  step("Putting it together");
  const zip = zipSync({ "phase.json": strToU8(JSON.stringify(list, null, 1)), ...out }, { level: 6 }) as Uint8Array<ArrayBuffer>;
  // Refused here and not only by whoever gets it.
  if (zip.length > LIMITS.file) throw Error(`It would be ${Math.round(zip.length / 1e6)} MB, and a package can be at most ${LIMITS.file / 1e6} MB. Leave a film or some recordings out.`);
  return zip;
}

// --- opening one --------------------------------------------------------------------------
export type Coming = Omit<ItemEntry, "path" | "shot"> & { data?: any; shot: string; written: Written[] };
export type Opened = Said & {
  name: string;
  /** How it came: a package, or a file from before there were any. */
  from: "package" | "portable" | "project";
  items: Coming[];
  files: (FileEntry & { key: string; data?: Uint8Array<ArrayBuffer> })[];
  recordings: Record<string, Uint8Array<ArrayBuffer>>;
  /** What was found and could not be read, in plain words. */
  skipped: string[];
};
const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : ""),
  words = (v: any, most: number, long: number): string[] => (Array.isArray(v) ? v : []).filter((k: any) => typeof k === "string" && k.length <= long).slice(0, most);
const said = (r: any): Said => ({ by: word(r?.by, 80), version: word(r?.version, 20) || "1", licence: word(r?.licence, 40), credit: word(r?.credit, 1000), about: word(r?.about, 1000), how: word(r?.how, 2000), tags: words(r?.tags, 12, 24) });
const broken = (why: string) => Error(`This package cannot be opened. ${why} Nothing has been changed here.`);
export async function open(bytes: Uint8Array<ArrayBuffer>): Promise<Opened> {
  if (bytes.length > LIMITS.file) throw broken(`It is larger than ${LIMITS.file / 1e6} MB.`);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return old(bytes);
  // First only the list of what is in it, before a single byte is unpacked.
  const { list, got } = (() => {
    try {
      return lidOff(bytes);
    } catch (e) {
      throw broken((e as Error).message);
    }
  })();
  const json = (path: string) => {
    try {
      return JSON.parse(strFromU8(got[path]));
    } catch {
      throw broken("The text in it is damaged.");
    }
  };
  const skipped: string[] = [];
  const plain = (path: string) => got[path] as Uint8Array<ArrayBuffer> | undefined;
  const files: Opened["files"] = [];
  for (const f of (Array.isArray(list.files) ? list.files : []).slice(0, LIMITS.entries)) {
    if (!isFile(f?.kind) || !word(f.name, 80) || (f.kind === "sound" && !/^own_[a-z0-9_]{1,40}$/.test(f.name))) {
      skipped.push(`A file without a name that can be used`);
      continue;
    }
    const entry = { kind: f.kind, name: f.name, key: f.kind + "/" + f.name, title: word(f.title, 60), type: word(f.type, 60), by: word(f.by, 80), licence: word(f.licence, 40), credit: word(f.credit, 1000) };
    if (f.left || !f.path) {
      files.push({ ...entry, left: true, ...(/^[0-9a-f]{64}$/.test(f.sha256) ? { sha256: f.sha256 } : {}) });
      continue;
    }
    const data = plain(word(f.path, 40));
    if (!data) throw broken(`The ${f.kind} ${f.name.replace(/^own_/, "")} is listed and is not there.`);
    if (data.length !== f.bytes || (await hex(data)) !== f.sha256) throw broken(`The ${f.kind} ${f.name.replace(/^own_/, "")} has been damaged on the way.`);
    if (!looksLike(f.kind, data)) throw broken(`${f.name.replace(/^own_/, "")} is not a ${f.kind}.`);
    files.push({ ...entry, path: f.path, bytes: data.length, data });
  }
  const recordings: Opened["recordings"] = {};
  for (const r of (Array.isArray(list.recordings) ? list.recordings : []).slice(0, LIMITS.entries)) {
    const data = plain(word(r?.at, 40));
    if (!data || typeof r.path !== "string" || (await hex(data)) !== r.sha256) throw broken("A recording in it has been damaged on the way.");
    if (looksLike("sound", data)) recordings[r.path] = data;
  }
  const items: Coming[] = [];
  for (const raw of (Array.isArray(list.items) ? list.items : []).slice(0, LIMITS.items)) {
    const name = word(raw?.name, 60).trim() || "Without a name";
    if (!kinds.some((k) => k.kind === raw?.kind)) {
      skipped.push(`${name}, which this Phase does not know the kind of`);
      continue;
    }
    const inside = isFile(raw.kind) ? undefined : got[word(raw.path, 40)] ? reading(raw.kind as Made, json(word(raw.path, 40))) : undefined,
      own = raw.kind === "preset" && mechanical(raw.was) ? unwrapped(raw.was, inside) : undefined,
      kind = (own ? raw.was : raw.kind) as Kind,
      data = own ?? inside;
    if (isFile(kind) ? !files.some((f) => f.key === raw.file) : !data) {
      skipped.push(`${name}, which could not be read`);
      continue;
    }
    const shot = plain(word(raw.shot, 40));
    items.push({
      ...said(raw),
      uid: typeof raw.uid === "string" && /^[\w-]{8,64}$/.test(raw.uid) ? raw.uid : crypto.randomUUID(),
      kind, name, data,
      ...(isFile(kind) ? { file: raw.file } : {}),
      ...(word(raw.folder, 40) ? { folder: word(raw.folder, 40) } : {}),
      ...(raw.origin ? { origin: raw.origin } : {}),
      needs: words(raw.needs, 500, 120).filter((k) => files.some((f) => f.key === k)),
      library: words(raw.library, 200, 80),
      shot: shot && shot.length < 3e5 && looksLike("picture", shot) ? `data:image/${raw.shot.endsWith("jpg") ? "jpeg" : raw.shot.split(".").at(-1)};base64,${base64(shot)}` : "",
      written: isFile(kind) ? [] : writtenIn(kind, data, name),
    });
  }
  if (!items.length) throw broken("There is nothing in it that this Phase can read.");
  return { ...said(list), name: word(list.name, 60).trim() || items[0].name, from: "package", items, files, recordings, skipped };
}
const base64 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
/** Machines from Motion Lab travel inside a module, so that a shop or a Phase that has not heard of them still knows what to do. */
const mechanical = (k: unknown): k is "machine" | "mechanism" => k === "machine" || k === "mechanism";
function unwrapped(kind: "machine" | "mechanism", block: any) {
  const m = block?.nodes?.length === 1 && block.nodes[0].type === "motionlab" ? (block.nodes[0].values.machine as Machine) : undefined;
  return m && (kind === "machine" ? m : piece(m, m.parts.map((k) => k.id), m.name));
}
function reading(kind: Made, raw: any): any {
  try {
    const data = cleanedItem(kind, raw);
    return data && waiting(kind, data as any);
  } catch {
    return;
  }
}
/** Files from before there were packages: a portable, or a whole project. Their samples were never in them. */
function old(bytes: Uint8Array<ArrayBuffer>): Opened {
  let raw: any;
  try {
    if (bytes.length > LIMITS.text) throw undefined;
    raw = JSON.parse(strFromU8(bytes));
  } catch {
    throw Error("This is not a file from Phase. Nothing has been changed here.");
  }
  const kind: Made | undefined = raw?.kind === "phase-portable" ? "portable" : typeof raw?.code === "string" ? "project" : undefined;
  if (kind === "portable" && raw.version !== 1) throw Error("This portable was made with a newer Phase. Nothing has been changed here.");
  const data = kind && reading(kind, raw);
  if (!data) throw Error("This is not a file from Phase. Nothing has been changed here.");
  const name = nameIn(kind, data);
  return { ...said({}), name, from: kind as "portable" | "project", items: [{ ...said({}), uid: crypto.randomUUID(), kind, name, data, needs: [], library: [], shot: "", written: writtenIn(kind, data, name) }], files: [], recordings: {}, skipped: [] };
}
export { LIMITS, VERSION, looksLike, rewired };
