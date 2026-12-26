// Makes the folder that somebody else can put on any web server.
import { zipSync, strToU8, type Zippable } from "fflate";
import { base } from "$app/paths";
import { art } from "../artPalette";
import { clipBytes } from "../clips.svelte";
import { libraryAt, recordings } from "../library";
import vcsl from "../vcsl.json";
import instruments from "../patch/instruments.json";
import { modelFile } from "../models.svelte";
import { soundFile } from "../own.svelte";
import { photoFile } from "../photos.svelte";
import type { Project } from "../projects";
import { outgoing, type Kind, type Review } from "./review";
import type { Show } from "./show";

export type Asset = { kind: Kind; name: string; path: string; type: string; bytes: number; /** It stayed at home, and nothing is heard or seen in its place. */ silent?: boolean };
export type Look = { vars: Record<string, string>; terminal: boolean; palette: { name: string; colors: string[]; paper?: string }; visual: string; still: boolean };
export type Parcel = {
  version: 1;
  project: Record<string, unknown>;
  show: Omit<Show, "rights" | "left" | "read" | "pack">;
  look: Look;
  assets: Asset[];
  /** Sounds from the library: where they are fetched, or the files that came along. */
  library: { from: string; names: string[]; map?: Record<string, unknown> };
};
const ending = (type: string, or: string) => ({ "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/flac": "flac", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" })[type] ?? or;
/** What the studio looks like now, since the panel was made to be seen like that. */
export function look(visual: string, still: boolean): Look {
  const css = getComputedStyle(document.documentElement);
  return {
    vars: Object.fromEntries(["bg", "panel", "line", "accent"].map((k) => [k, css.getPropertyValue("--" + k).trim()])),
    terminal: !!document.documentElement.dataset.terminal,
    palette: { name: art.name, colors: [...art.colors], ...(art.paper ? { paper: art.paper } : {}) },
    visual: visual === "Fluid" ? "Ink" : visual,
    still,
  };
}
export async function parcel(p: Project, show: Show, r: Review, style: Look): Promise<{ parcel: Parcel; files: Record<string, Uint8Array<ArrayBuffer>> }> {
  const files: Record<string, Uint8Array<ArrayBuffer>> = {},
    assets: Asset[] = [];
  for (const [i, o] of r.own.entries()) {
    const gone = show.left.includes(o.key) || o.missing;
    let data: Uint8Array<ArrayBuffer> | undefined,
      type = "";
    if (!gone) {
      if (o.kind === "sound") {
        const f = soundFile(o.name);
        if (f) ((data = new Uint8Array(f.data.slice(0))), (type = f.type));
      } else if (o.kind === "picture") ((data = photoFile(o.name)), (type = "image/png"));
      else if (o.kind === "model") ((data = modelFile(o.name)), (type = "model/gltf-binary"));
      else {
        const f = await clipBytes(o.name);
        if (f) ((data = f.data), (type = f.type));
      }
      if (!data) throw Error(`${o.name} could not be read from this browser`);
    }
    const path = `files/${o.kind}-${i + 1}.${o.kind === "picture" ? "png" : o.kind === "model" ? "glb" : ending(type, o.kind === "film" ? "mp4" : "wav")}`;
    if (data) files[path] = data;
    assets.push({ kind: o.kind, name: o.name, path: data ? path : "", type, bytes: data?.length ?? 0, ...(data ? {} : { silent: true }) });
  }
  const { rights: _r, left: _l, read: _d, pack: _p, ...said } = JSON.parse(JSON.stringify(show)) as Show;
  return { parcel: { version: 1, project: outgoing(p), show: said, look: style, assets, library: { from: libraryAt, names: r.library.map((l) => l.name) } }, files };
}
/** Fetch the recordings from the library, so that nothing has to be fetched from anywhere else later. */
async function packed(names: string[], files: Record<string, Uint8Array<ArrayBuffer>>, step: (text: string) => void) {
  const map: Record<string, unknown> = {},
    where = new Map<string, string>(),
    all = names.flatMap(recordings);
  for (const [i, path] of [...new Set(all)].entries()) where.set(path, `files/library-${i + 1}.${path.split(".").at(-1)}`);
  let done = 0;
  const waiting = [...where];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const [path, to] = next,
          res = await fetch(libraryAt + path);
        if (!res.ok) throw Error("A recording from the library could not be fetched. Try again, or let Player fetch it.");
        files[to] = new Uint8Array(await res.arrayBuffer());
        step(`Fetching recordings, ${++done} of ${where.size}`);
      }
    }),
  );
  const mapped = (v: any): any => (typeof v === "string" ? where.get(v) : Array.isArray(v) ? v.map(mapped) : Object.fromEntries(Object.entries(v).map(([k, o]) => [k, mapped(o)])));
  for (const name of names) map[name] = mapped((vcsl as any)[name] ?? (instruments as any)[name]);
  return map;
}
const safe = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** A name for a folder, whatever the piece is called. */
export const folder = (title: string) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "phase-player";
export const snippet = (url: string, title: string) => `<iframe src="${safe(url)}" title="${safe(title)}" style="width:100%;aspect-ratio:16/11;min-height:420px;border:0" allow="autoplay; fullscreen" loading="lazy"></iframe>`;

export async function kit(): Promise<string[]> {
  const res = await fetch(base + "/player-kit/files.json").catch(() => undefined);
  if (!res?.ok) throw Error("The player itself is not here. Run npm run build:player, and try again.");
  return res.json();
}
export async function zipped(p: Project, show: Show, r: Review, style: Look, step: (text: string) => void): Promise<Blob> {
  const { parcel: made, files } = await parcel(p, show, r, style),
    names = await kit(),
    out: Zippable = {};
  const get = async (path: string) => {
    const res = await fetch(base + "/" + path);
    if (!res.ok) throw Error(path + " could not be fetched");
    return new Uint8Array(await res.arrayBuffer());
  };
  if (show.pack && made.library.names.length) made.library.map = await packed(made.library.names, files, step);
  step("Putting the player together");
  await Promise.all(names.map(async (n) => void (out[n] = await get("player-kit/" + n))));
  let page = new TextDecoder().decode(out["index.html"] as Uint8Array);
  page = page
    .replace(/<title>.*?<\/title>/, () => `<title>${safe(show.title || p.name)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${safe([show.line, show.by && "By " + show.by].filter(Boolean).join(" ") || "Made with Phase")}"><meta property="og:title" content="${safe(show.title || p.name)}">${show.cover ? '<meta property="og:image" content="cover.' + (show.cover.startsWith("data:image/jpeg") ? "jpg" : show.cover.startsWith("data:image/webp") ? "webp" : "png") + '">' : ""}`);
  out["index.html"] = strToU8(page);
  if (show.cover) {
    const [head, body] = show.cover.split(",");
    out["cover." + (head.includes("jpeg") ? "jpg" : head.includes("webp") ? "webp" : "png")] = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  }
  out["project.json"] = strToU8(JSON.stringify(made, null, 1));
  for (const [path, data] of Object.entries(files)) out[path] = [data, { level: 0 }];
  for (const [to, path] of [["LICENSE.txt", "LICENSE.txt"], ["licences/fonts.txt", "font-license.txt"], ["licences/fluid.txt", "fluid-license.txt"]]) out[to] = await get(path);
  // The very source that this player was built from.
  step("Adding the source");
  out["source.zip"] = [await get("source.zip"), { level: 0 }];
  out[".nojekyll"] = strToU8("");
  out["README.txt"] = strToU8(readme(p, show, made));
  const zip = zipSync(Object.fromEntries(Object.entries(out).map(([k, v]) => [folder(show.title || p.name) + "/" + k, v])) as Zippable, { level: 6 });
  return new Blob([zip as BlobPart], { type: "application/zip" });
}
function readme(p: Project, show: Show, made: Parcel) {
  const name = show.title || p.name;
  return `${name}${show.by ? "\nby " + show.by : ""}
${show.line ? "\n" + show.line + "\n" : ""}
HOW TO PUT IT ON THE WEB
This folder is a whole site. It needs a web server, and does not work when
index.html is opened straight from the disk. To try it here, stand in this
folder and run one of these, then open the address it prints:

  npx serve
  python3 -m http.server

GitHub Pages: put the folder in a repository, open Settings, Pages, and choose
the branch. It works at the top of a site and in a folder under it.
Cloudflare Pages: choose Upload assets, and drop the folder there.

TO SHOW IT ON ANOTHER PAGE
${snippet("https://example.com/" + folder(name) + "/", name)}

WHAT IS IN IT
project.json   the piece, its panel, scenes and room, as plain text
files/         ${made.assets.filter((a) => !a.silent).length} files that belong to it
assets/        the player
source.zip     the complete source of the player
${made.assets.some((a) => a.silent) ? "\nLeft out: " + made.assets.filter((a) => a.silent).map((a) => a.name).join(", ") + "\n" : ""}
WHAT IT ASKS FOR FROM ELSEWHERE
${made.library.names.length && !made.library.map ? "Recordings are fetched from " + new URL(made.library.from).host + " while it plays." : "Nothing, unless the code in project.json does."}

THE SOFTWARE
The player is Phase, which is built on Strudel. Both are free software under
AGPL-3.0-or-later (LICENSE.txt), without warranty. If you change the player and
let others use it, they have the right to your changed source. To build it from
source.zip: npm ci, npm run build:player.
The notices of everything it is built from are in source.zip, under notices/.
Recordings named vcsl_ and those of the instruments come from the Versilian
Community Sample Library, CC0. See VCSL-LICENSE.txt in source.zip.

THE MUSIC AND ITS FILES
That licence is for the software. It says nothing about the music, the pictures
and the recordings.
${show.terms || "Whoever made this has not said what may be done with them. Ask before you use them."}
${show.credits ? "\nCREDITS\n" + show.credits + "\n" : ""}`;
}
