// From an opened package into the library: what is there already, what to do about
// it, and then all of it or nothing.
import { bringHome } from "../library";
import { soundTrouble } from "../own.svelte";
import { uid } from "../patch/graph";
import { readGlb } from "../world/meshes";
import { alike, isFile, rewired, type FileKind, type Kind, type Made } from "./kinds";
import { saveVersion } from "../songs/songs.svelte";
import { hex, type Coming, type Opened } from "./package";
import { bytesOf, cleanedNotes, cleanedOrigin, dataOf, folder, freeName, itemOf, keep, newId, notesOf, renamedItem, say, stock, uses, whole, type Item, type Origin } from "./stock.svelte";

export type Meeting = {
  coming: Coming;
  /** The one that is here already. */
  here?: Item;
  /** The same thing, so there is nothing to choose. */
  same?: boolean;
};
export type Choice = "both" | "replace" | "skip";
/** Hold what comes against what is here. */
export function meetings(o: Opened): Meeting[] {
  return o.items.map((coming) => {
    if (isFile(coming.kind)) return { coming };
    const all = stock.items.filter((i) => i.kind === coming.kind),
      here = all.find((i) => i.notes.uid === coming.uid || i.notes.origin?.id === coming.uid) ?? (coming.kind === "portable" ? all.find((i) => i.id === coming.data.id) : undefined) ?? all.find((i) => i.name === coming.name);
    if (!here) return { coming };
    return { coming, here, same: alike(coming.kind as Made, dataOf(here.key), coming.data) };
  });
}
export type Landed = { keys: string[]; names: Record<string, string>; missing: string[] };
/** Take in what was chosen. If anything goes wrong on the way, nothing has happened. */
export async function install(o: Opened, choose: (m: Meeting) => Choice, more: { folder?: string; origin?: (c: Coming) => Origin | undefined; step?: (text: string) => void } = {}): Promise<Landed> {
  const list = meetings(o)
      .map((m) => ({ ...m, does: m.same ? ("skip" as const) : m.here ? choose(m) : ("both" as const) })),
    going = list.filter((m) => m.does !== "skip"),
    files = o.files.filter((f) => going.some((m) => (m.coming.file ? m.coming.file === f.key : uses(m.coming.data, f.kind, f.name))));
  // Everything is tried before anything is kept.
  for (const f of files) {
    if (!f.data) continue;
    more.step?.(`Looking at ${f.title || f.name.replace(/^own_/, "")}`);
    const called = f.title || f.name.replace(/^own_/, "");
    if (f.kind === "sound") {
      const wrong = await soundTrouble(f.data.slice().buffer);
      if (wrong) throw Error(`${called} is ${wrong}. Nothing has been changed here.`);
    } else if (f.kind === "picture")
      await createImageBitmap(new Blob([f.data])).then(
        (b) => b.close(),
        () => { throw Error(`${called} is not a picture this browser can read. Nothing has been changed here.`); },
      );
    else if (f.kind === "model")
      try {
        readGlb(f.data.slice().buffer);
      } catch {
        throw Error(`${called} is not a model that can be read. Nothing has been changed here.`);
      }
  }
  return whole(async (add) => {
    const names: Record<string, string> = {},
      keys: string[] = list.filter((m) => m.same).map((m) => m.here!.key);
    for (const f of files) {
      if (!f.data) {
        // Another file with the same name is not the one it wants. Better silent than wrong.
        const here = f.sha256 ? await bytesOf(f.kind, f.name) : undefined;
        if (here && (await hex(here.data)) !== f.sha256) names[f.key] = f.name + (f.kind === "sound" ? "_missing" : " (missing)");
        continue;
      }
      more.step?.(`Keeping ${f.title || f.name.replace(/^own_/, "")}`);
      const to = await add.file(f.kind, f.name, f.type ?? "", f.data);
      names[f.key] = to;
      const key = f.kind + "/" + to,
        was = notesOf(key);
      if (!was.by && !was.licence) await say(key, { ...(f.title && !was.title ? { title: f.title } : {}), by: f.by, licence: f.licence, credit: f.credit, ...(f.by || f.licence ? { origin: { id: o.items[0].uid, name: f.title || f.name.replace(/^own_/, ""), by: f.by ?? "", licence: f.licence ?? "", version: "1" } } : {}) });
    }
    if (more.folder) await folder(more.folder);
    for (const m of going) {
      const c = m.coming,
        origin = more.origin?.(c) ?? cleanedOrigin(c.origin),
        said = { by: c.by, version: c.version, licence: c.licence, credit: c.credit, about: c.about, how: c.how, tags: c.tags, folder: more.folder ?? c.folder ?? "", ...(origin ? { origin } : {}) };
      if (isFile(c.kind)) {
        const to = names[c.file!];
        if (!to) continue;
        await say(c.kind + "/" + to, { ...said, title: c.name, hidden: undefined });
        keys.push(c.kind + "/" + to);
        continue;
      }
      const kind = c.kind as Made;
      let data = rewired(c.data, names) as any;
      if (m.does === "replace" && m.here) {
        // It takes the name and the place of the one that was here. A whole piece can be had back.
        if (kind === "project") await saveVersion(m.here.id, "Before it was replaced", "", true);
        if (kind === "project" || kind === "portable") data.id = m.here.id;
        data = renamedItem(kind, data, m.here.id === m.here.name || kind !== "project" ? m.here.name : c.name);
      } else {
        if (kind === "project") data.id = newId();
        else if (kind === "portable") {
          if (itemOf("portable/" + data.id) || String(data.id).startsWith("phase-")) data.id = "p" + uid();
          const free = freeName(kind, c.name);
          if (free !== data.name) data = renamedItem(kind, data, free);
        } else data = renamedItem(kind, data, freeName(kind, c.name));
      }
      const twin = stock.items.some((i) => i.notes.uid === c.uid && i !== m.here);
      keys.push(
        await keep(kind, data, {
          ...said,
          // A copy of what somebody else has published is a thing of its own, and remembers the first one.
          uid: (m.does === "both" && (m.here || twin)) || origin?.id === c.uid ? newId() : c.uid,
          ...(m.does === "both" && m.here && !origin && c.by ? { origin: { id: c.uid, name: c.name, by: c.by, licence: c.licence, version: c.version } } : {}),
          shot: c.shot,
          // A program waits for a yes. GLSL waits in its shader.
          ...(c.written.some((w) => !w.glsl) ? { guest: true } : { guest: undefined }),
        }),
      );
    }
    await bringHome(o.recordings, [...new Set(going.flatMap((m) => m.coming.library))]);
    return { keys, names, missing: files.filter((f) => !f.data).map((f) => f.kind + "/" + (names[f.key] ?? f.name)) };
  });
}
export type { FileKind, Kind };
export { cleanedNotes };
