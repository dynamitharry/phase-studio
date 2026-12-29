// What is said about the songs and is nobody else's business: when they were worked on, how
// far they have come, private notes, sets, and the list of versions. Plain data. It lies
// beside the projects and not in them, so it never follows one out of this browser, and if
// all of it were lost every song would still be there.
import { copy } from "../patch/graph";

export const statuses = ["Sketch", "In progress", "Ready", "Finished"] as const;
export type Status = (typeof statuses)[number];
export type Said = {
  /** When it came here, and when its music was changed last. Older songs have neither. */
  created?: number;
  edited?: number;
  opened?: number;
  status?: Status;
  /** For whoever made it. Never goes along in a package. */
  note?: string;
  colour?: string;
  archived?: number;
  trashed?: number;
};
/** One place in a set. The same song can have several. */
export type Entry = { id: string; song: string; /** What it was called, for when it is gone. */ name: string; cue: string };
export type Setlist = { id: string; name: string; about: string; made: number; entries: Entry[] };
export type Version = {
  id: string;
  song: string;
  /** What the song was called then. */
  name: string;
  at: number;
  label: string;
  note: string;
  /** Phase made it, before it put something in the place of the song. */
  auto?: boolean;
  /** Somebody else wrote code in it, and nobody here had said yes to it. */
  guest?: boolean;
  /** How much room it takes. */
  bytes: number;
  /** Two versions with the same music have the same one. */
  sum: string;
  /** The files of your own that it plays, as "kind/name", so that they are not thrown away under it. */
  files: string[];
};
export type Book = { version: 1; stamp: string; songs: Record<string, Said>; sets: Setlist[]; versions: Version[]; /** Where somebody is in a set. */ at?: { set: string; entry: string } };

export const colours = ["#a88cff", "#ff7a59", "#ffc145", "#63d6b4", "#4aa8ff", "#ff6fae", "#b7c26a", "#9aa0aa"];
export const empty = (): Book => ({ version: 1, stamp: "", songs: {}, sets: [], versions: [] });
const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : ""),
  id = (v: any): v is string => typeof v === "string" && !!v && v.length <= 80,
  list = (v: any): any[] => (Array.isArray(v) ? v : []),
  when = (v: any) => (Number.isFinite(v) && v > 0 ? { v } : undefined);
/** Read what lies there. What a newer Phase has written in it and this one does not know stays in it. */
export function cleanedSaid(raw: any): Said {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {},
    out: any = { ...r };
  for (const k of ["created", "edited", "opened", "archived", "trashed"] as const) if (k in out && !when(out[k])) delete out[k];
  if ("status" in out && !statuses.includes(out.status)) delete out.status;
  if ("note" in out && !(out.note = word(out.note, 4000))) delete out.note;
  if ("colour" in out && !/^#[0-9a-f]{6}$/i.test(out.colour)) delete out.colour;
  return out;
}
export const cleanedSet = (s: any): Setlist | undefined =>
  id(s?.id) ? { ...s, name: word(s.name, 60) || "A set", about: word(s.about, 1000), made: when(s.made)?.v ?? 0, entries: list(s.entries).flatMap((e) => (id(e?.id) && id(e.song) ? [{ ...e, name: word(e.name, 60), cue: word(e.cue, 1000) }] : [])).slice(0, 1000) } : undefined;
export const cleanedVersion = (v: any): Version | undefined =>
  id(v?.id) && id(v.song) ? { ...v, name: word(v.name, 60), at: when(v.at)?.v ?? 0, label: word(v.label, 60), note: word(v.note, 1000), bytes: when(v.bytes)?.v ?? 0, sum: word(v.sum, 40), files: list(v.files).filter((f) => typeof f === "string") } : undefined;
export function cleanedBook(raw: any): Book {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return empty();
  return {
    ...raw,
    version: 1,
    stamp: word(raw.stamp, 60),
    songs: Object.fromEntries(Object.entries(raw.songs && typeof raw.songs === "object" ? raw.songs : {}).map(([k, v]) => [k, cleanedSaid(v)])),
    sets: list(raw.sets).flatMap((s) => cleanedSet(s) ?? []),
    versions: list(raw.versions).flatMap((v) => cleanedVersion(v) ?? []),
    at: id(raw.at?.set) && id(raw.at?.entry) ? { set: raw.at.set, entry: raw.at.entry } : undefined,
  };
}

// --- changing it: each answers with a new one ------------------------------------------------
export const said = (b: Book, ids: string[], more: Partial<Said>): Book => ({ ...b, songs: { ...b.songs, ...Object.fromEntries(ids.map((k) => [k, cleanedSaid({ ...b.songs[k], ...more })])) } });
export const setOf = (b: Book, k: string) => b.sets.find((s) => s.id === k);
const inSet = (b: Book, k: string, how: (s: Setlist) => Setlist): Book => ({ ...b, sets: b.sets.map((s) => (s.id === k ? how(s) : s)) });
export const newSet = (name: string, songs: { id: string; name: string }[] = [], now = Date.now()): Setlist => ({ id: crypto.randomUUID(), name: name.trim().slice(0, 60) || "A set", about: "", made: now, entries: songs.map(entryFor) });
const entryFor = (s: { id: string; name: string }): Entry => ({ id: crypto.randomUUID(), song: s.id, name: s.name, cue: "" });
export const withSet = (b: Book, s: Setlist): Book => ({ ...b, sets: [...b.sets, s] });
export const withoutSet = (b: Book, k: string): Book => ({ ...b, sets: b.sets.filter((s) => s.id !== k), ...(b.at?.set === k ? { at: undefined } : {}) });
export const renamedSet = (b: Book, k: string, more: Partial<Pick<Setlist, "name" | "about">>) => inSet(b, k, (s) => ({ ...s, ...more }));
/** At the end, or right after one that is there. Nothing keeps a song from being in it twice. */
export const added = (b: Book, k: string, songs: { id: string; name: string }[], after?: string): Book =>
  inSet(b, k, (s) => { const at = after ? s.entries.findIndex((e) => e.id === after) + 1 : s.entries.length; return { ...s, entries: [...s.entries.slice(0, at || s.entries.length), ...songs.map(entryFor), ...s.entries.slice(at || s.entries.length)] }; });
export const removed = (b: Book, k: string, entry: string): Book => ({ ...inSet(b, k, (s) => ({ ...s, entries: s.entries.filter((e) => e.id !== entry) })), ...(b.at?.entry === entry ? { at: undefined } : {}) });
export const cued = (b: Book, k: string, entry: string, cue: string) => inSet(b, k, (s) => ({ ...s, entries: s.entries.map((e) => (e.id === entry ? { ...e, cue: cue.slice(0, 1000) } : e)) }));
/** Let it lie at this place, counted from 0, among the others. */
export const placed = (b: Book, k: string, entry: string, to: number): Book =>
  inSet(b, k, (s) => {
    const it = s.entries.find((e) => e.id === entry),
      rest = s.entries.filter((e) => e.id !== entry),
      at = Math.max(0, Math.min(rest.length, to));
    return it ? { ...s, entries: [...rest.slice(0, at), it, ...rest.slice(at)] } : s;
  });
/** The names follow the songs, so that a place still says what lay there when its song is gone. */
export const namesKept = (b: Book, names: Map<string, string>): Book => ({ ...b, sets: b.sets.map((s) => (s.entries.some((e) => names.has(e.song) && names.get(e.song) !== e.name) ? { ...s, entries: s.entries.map((e) => (names.has(e.song) ? { ...e, name: names.get(e.song)! } : e)) } : s)) });
/** The songs are gone for good. Their places stay, with the name that lay there. */
export function purged(b: Book, ids: string[]): Book {
  const songs = { ...b.songs };
  for (const k of ids) delete songs[k];
  return { ...b, songs, versions: b.versions.filter((v) => !ids.includes(v.song)) };
}
export const setsWith = (b: Book, song: string) => b.sets.filter((s) => s.entries.some((e) => e.song === song));
export const versionsOf = (b: Book, song: string) => b.versions.filter((v) => v.song === song).sort((x, y) => y.at - x.at);
/** What comes before and after a place, past the ones that cannot be opened. */
export function around(s: Setlist, entry: string, can: (song: string) => boolean): { before?: Entry; after?: Entry; at: number } {
  const at = s.entries.findIndex((e) => e.id === entry);
  return { at, before: s.entries.slice(0, Math.max(0, at)).findLast((e) => can(e.song)), after: s.entries.slice(at + 1).find((e) => can(e.song)) };
}
export { copy };
