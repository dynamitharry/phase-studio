// What a thing needs from this browser before it can go anywhere, found by the
// same review that a player goes through.
import { clips } from "../clips.svelte";
import { recordings } from "../library";
import { models } from "../models.svelte";
import { own } from "../own.svelte";
import { photos } from "../photos.svelte";
import { review, type Own, type Review } from "../player/review";
import { project, type Project } from "../projects";
import { compile } from "../patch/compile";
import { cleanedNotes, notesOf, type Notes } from "./stock.svelte";
import { isFile, patchIn, writtenIn, type FileKind, type Kind, type Written } from "./kinds";
import { licenceOf } from "./licences";

export type Need = Own & {
  /** What is known of the file itself. */
  notes: Notes;
  /** Somebody else made it, and has not said that it may be handed on. */
  bound: boolean;
};
export type Needs = { files: Need[]; library: Review["library"]; requests: string[]; written: Written[]; unsupported: string[] };
/** As a project, so that everything can be looked at in the same way. */
export function asProject(kind: Kind, data: any, name: string): Project {
  if (kind === "project") return data;
  const p = project(name),
    patch = patchIn(kind, data, name);
  if (patch) {
    p.code = compile(patch, name).code || "//";
    p.patch = { ...patch, code: p.code };
  }
  if (kind === "panel") p.surface = data.surface;
  return p;
}
export const known = () => ({ sounds: own.names, pictures: photos.names, films: clips.names, models: models.names, library: recordings });
export function needsOf(kind: Kind, data: any, name: string, here = known(), said: (key: string) => Notes = notesOf): Needs {
  const wrap = (o: Own): Need => {
    const notes = said(o.key);
    return { ...o, notes, bound: !!notes.origin && !licenceOf(notes.licence)?.share };
  };
  if (isFile(kind)) return { files: [wrap({ kind, name, by: [], key: kind + "/" + name, missing: !({ sound: here.sounds, picture: here.pictures, film: here.films, model: here.models } as Record<FileKind, string[]>)[kind].includes(name) })], library: [], requests: [], written: [], unsupported: [] };
  const r = review(asProject(kind, data, name), here);
  return { files: r.own.map(wrap), library: r.library, requests: r.requests, written: writtenIn(kind, data, name), unsupported: r.unsupported };
}
/** One list for many things. */
export function together(all: Needs[]): Needs {
  const files = new Map<string, Need>(),
    library = new Map<string, Needs["library"][number]>();
  for (const n of all) {
    for (const f of n.files) files.set(f.key, files.has(f.key) ? { ...f, by: [...new Set([...files.get(f.key)!.by, ...f.by])] } : f);
    for (const l of n.library) library.set(l.name, library.has(l.name) ? { ...l, by: [...new Set([...library.get(l.name)!.by, ...l.by])] } : l);
  }
  return { files: [...files.values()], library: [...library.values()], requests: [...new Set(all.flatMap((n) => n.requests))], written: all.flatMap((n) => n.written), unsupported: [...new Set(all.flatMap((n) => n.unsupported))] };
}
export { cleanedNotes };
