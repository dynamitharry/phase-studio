// Makes the packages of the official collection, and the list of what is in it.
//   node content/official/build.mjs          writes dist/*.phase and catalog.json
//   node content/official/build.mjs --check  builds, and fails if the list would become another one
// The same sources always make the same bytes, so that a changed package is a changed work.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { DAY, parts, steady } from "./kit.mjs";
import { all, made } from "./works.mjs";

const here = (p) => new URL(p, import.meta.url), sha = (b) => createHash("sha256").update(b).digest("hex");
const BY = "Phase", LICENCE = "CC BY 4.0";
/** The only thing in the collection that Phase has not made. */
const VCSL = { name: "Versilian Community Sample Library", by: "Versilian Studios LLC and contributors", licence: "CC0 1.0", url: "https://github.com/sgossner/VCSL" };
export const groups = {
  D1: { title: "Portables", least: 12 }, D2: { title: "Grooveboxes", least: 6 }, D3: { title: "Sound Lab instruments", least: 10 }, D4: { title: "Shaders", least: 10 },
  D5: { title: "Worlds", least: 5 }, D6: { title: "Audiovisual compositions", least: 5 }, D7: { title: "Virtual studios", least: 3 },
};
/** A recording from the free library. It is fetched once and kept in dist, which is not in the repo. */
async function recording(path) {
  const kept = here("./dist/.recordings/" + sha(path) + "." + path.split(".").at(-1));
  if (!existsSync(kept)) {
    const res = await fetch(parts.library.libraryAt + path);
    if (!res.ok) throw Error(`${path} could not be fetched (${res.status})`);
    mkdirSync(here("./dist/.recordings"), { recursive: true });
    writeFileSync(kept, new Uint8Array(await res.arrayBuffer()));
  }
  return new Uint8Array(readFileSync(kept));
}
/** What it says about itself, wherever it goes. */
function notesOf(w, library) {
  const more = [w.controls?.length ? "Controls: " + w.controls.join(", ") + "." : "", w.arc ? "Parts: " + w.arc.join(". ") + "." : "", w.maps ? "What moves it: " + [w.maps].flat().join(". ").replace(/\.$/, "") + "." : "", w.finds ? "To find: " + w.finds : ""].filter(Boolean).join("\n\n"),
    how = [w.how, more].filter(Boolean).join("\n\n"), about = w.purpose + " " + w.about,
    credit = "Made by Phase for the official collection." + (library.length ? ` It plays recordings from the ${VCSL.name}, ${VCSL.licence}, ${VCSL.url}` : "");
  if (how.length > 2000 || about.length > 1000) throw Error(`${w.name} says too much: ${about.length} and ${how.length}`);
  return parts.stock.cleanedNotes({ uid: w.uid, by: BY, version: w.version, licence: LICENCE, about, how, credit, tags: w.tags });
}
export async function packed(w) {
  const { data } = await made(w), needs = parts.needs.needsOf(w.kind, data, w.name), shot = here(`./previews/${w.uid}.jpg`);
  if (needs.files.length || needs.requests.length || needs.unsupported.length) throw Error(`${w.name} needs something that is not in the collection: ${JSON.stringify(needs)}`);
  if (!existsSync(shot)) throw Error(`${w.name} has no preview. Make one with shoot.mjs`);
  // Everything that is waited for is fetched before the clock stands still.
  const paths = [...new Set(needs.library.flatMap((l) => parts.library.recordings(l.name)))], sounds = new Map();
  for (const p of paths) sounds.set(p, await recording(p));
  const notes = notesOf(w, needs.library), picture = readFileSync(shot),
    bytes = await steady(w.uid, () => parts.pack.pack([{ kind: w.kind, id: w.uid, name: w.name, data, notes, shot: "data:image/jpeg;base64," + picture.toString("base64"), needs }],
      { name: w.name, said: notes, left: [], recordings: paths.length > 0 }, { file: async () => undefined, recording: async (p) => sounds.get(p), recordings: parts.library.recordings, notes: () => parts.stock.cleanedNotes({}) }));
  return { bytes, entry: {
    uid: w.uid, group: w.group, kind: w.kind, name: w.name, version: w.version, by: BY, licence: LICENCE, purpose: w.purpose, controls: w.controls, tags: [...notes.tags],
    file: w.uid + ".phase", bytes: bytes.length, sha256: sha(bytes), preview: `previews/${w.uid}.jpg`, source: sourceOf(w),
    ...(needs.written.length ? { asks: "GLSL written for this work. The picture is dark until somebody has pressed Run it in Shader Lab." } : {}),
    rights: { made: "Original work by Phase. No samples, pictures, fonts or presets from anybody else, apart from what is listed under sources.", sources: needs.library.map((l) => ({ ...VCSL, used: l.name, recordings: l.files, included: true })) },
    dependencies: { works: w.uses ?? [], library: needs.library.map((l) => l.name), files: [] },
  } };
}
const texts = Object.fromEntries(readdirSync(here("./works")).map((f) => [f, readFileSync(here("./works/" + f), "utf8")]));
const sourceOf = (w) => "content/official/works/" + Object.keys(texts).find((f) => texts[f].includes(`work("${w.uid.slice(9)}"`) || texts[f].includes(`"${w.uid}"`));
/** All of it, told how it went. Nothing is written. */
export async function collection(told = () => {}) {
  const files = new Map(), items = [];
  for (const w of all) { const { bytes, entry } = await packed(w); files.set(entry.file, bytes), items.push(entry), told(entry); }
  const list = { format: "phase-official", version: 1, name: "Phase official collection", made: DAY, by: BY, licence: LICENCE, counts: Object.fromEntries(Object.entries(groups).map(([g, { title }]) => [g, { title, count: items.filter((i) => i.group === g).length }])), items };
  return { files, text: JSON.stringify(list, null, 1) + "\n" };
}
if (process.argv[1] && import.meta.url.endsWith(encodeURI(process.argv[1].split("/").slice(-3).join("/")))) {
  const { files, text } = await collection((e) => console.log(e.group, e.uid.padEnd(26), String(Math.round(e.bytes / 1000)).padStart(6), "kB", e.sha256.slice(0, 12))), list = here("./catalog.json");
  if (process.argv.includes("--check")) {
    if (readFileSync(list, "utf8") !== text) throw Error("catalog.json is not what the sources make. Run node content/official/build.mjs");
    console.log("catalog.json is what the sources make");
  } else {
    mkdirSync(here("./dist"), { recursive: true });
    for (const f of readdirSync(here("./dist"))) if (f.endsWith(".phase") && !files.has(f)) rmSync(here("./dist/" + f));
    for (const [f, bytes] of files) writeFileSync(here("./dist/" + f), bytes);
    writeFileSync(list, text);
    console.log(files.size, "packages in content/official/dist");
  }
}
