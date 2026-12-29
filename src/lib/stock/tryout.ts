// Anything from the library as a small piece that can be played. It is tried in
// the player, in a frame of its own that reaches nothing Phase keeps. When the
// frame is gone, so are its sounds and its pictures.
import { MIXER, accepts, blank, connected, find, kindOf as carriesKind, tidy, title, type Node, type Patch } from "../patch/graph";
import { build } from "../patch/examples";
import { moduleOf } from "../patch/modules";
import { voiced } from "../motionlab/band";
import { triggers } from "../patch/world/world";
import { added, blank as empty, colours, dest, play, type Surface } from "../panel/panel";
import { open } from "../panel/reach";
import { starter } from "../panel/starter";
import { look, type Parcel } from "../player/pack";
import { libraryAt, mapOf, recordings } from "../library";
import { show as plainShow } from "../player/show";
import { groupOf, reaches, unpacked, voiceOf, type Portable } from "../portable/portable";
import { patched, project, type Project } from "../projects";
import { isFile, moduleFor, writtenIn, type Block, type FileKind, type Kind } from "./kinds";
import type { Needs } from "./needs";

/** Set more modules down in a patch. */
const beside = (p: Patch, more: Node[], cables: Patch["cables"] = [], groups: Patch["groups"] = []): Patch => ({ ...p, nodes: [...p.nodes, ...more], cables: [...p.cables, ...cables], ...(groups?.length ? { groups: [...(p.groups ?? []), ...groups] } : {}) });
const cable = (p: Patch, from: string, to: string, port = "in") => connected(p, { from, to, port }) ?? p;
/** Something for a picture to move to. */
const band = () => build(["A", "minor"], {
  kit: ["drums", { rows: [[1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], Array(16).fill(0), [0.6, 0, 0.4, 0, 0.6, 0, 0.4, 0, 0.6, 0, 0.4, 0, 0.6, 0, 0.4, 0.3], Array(16).fill(0)], level: 0.6 }],
  line: ["steps", { length: 16, notes: [0, null, 4, null, 7, null, 4, null, 5, null, 3, null, 2, null, null, null] }],
  voice: ["synth", { wave: "triangle", octave: 4, release: 0.3, level: 0.3 }],
  screen: ["screen"],
}, ["kit > mixer", "line > voice > mixer"]);
const sort = (p: Patch, type: string) => p.nodes.find((n) => n.type === type)!;
/** The picture as large as it can be, and its knobs under it. */
function framed(p: Patch, id: string): Surface {
  const n = find(p, id)!,
    knobs = moduleOf(n).params.filter((a) => open(n.type, true, a)).slice(0, 8);
  let s = added(empty(), "monitor", { x: 0, y: 0, w: 24, h: knobs.length ? 12 : 16, show: "picture" }).surface;
  knobs.forEach((a, i) => (s = added(s, "knob", { x: i * 3, y: 12, w: 3, h: 4, label: a.label, dests: [dest(`node/${id}/${a.key}`)] }).surface));
  return s;
}
/** Everything in it that ends nowhere goes on to where it can be heard or seen. */
function ended(p: Patch, ids: string[]): Patch {
  let next = p;
  for (const id of ids) {
    if (next.cables.some((c) => c.from === id)) continue;
    const kind = carriesKind(next, id);
    if (kind === "sound") next = cable(next, id, MIXER);
    else if (kind === "image") {
      if (!next.nodes.some((n) => n.type === "screen")) next = beside(next, [{ id: "seen", type: "screen", x: 0, y: 0, values: { ...moduleOf({ type: "screen", values: {} } as Node).defaults } }]);
      next = cable(next, id, sort(next, "screen").id, "image");
    } else if (kind === "notes" || kind === "rhythm") {
      const synth: Node = { id: "heard" + id, type: "synth", x: 0, y: 0, values: { ...moduleOf({ type: "synth", values: {} } as Node).defaults } };
      const fits = accepts(synth, "in").includes(kind);
      if (fits) next = cable(cable(beside(next, [synth]), id, synth.id), synth.id, MIXER);
    }
  }
  return next;
}
/** A project with nothing in it but this, already heard or seen. */
export function alone(kind: Kind, data: any, name: string): Project {
  if (kind === "project" || kind === "panel" || kind === "portable") {
    const next = playable(kind, data, name);
    if (kind === "panel") next.surface!.locked = false;
    if (kind === "portable") next.surface = undefined;
    return next;
  }
  if (kind === "instrument" || kind === "model" || kind === "logic" || kind === "machine" || kind === "mechanism") {
    const next = playable(kind, data, name);
    next.surface = undefined;
    return next;
  }
  const nodes = kind === "preset" ? (data as Block).nodes : [moduleFor(kind, data, name)!];
  return patched(isFile(kind) ? name.replace(/^own_/, "").replaceAll("_", " ") : name, 104, tidy(ended(beside(blank(), nodes, kind === "preset" ? data.cables : [], kind === "preset" ? data.groups : []), nodes.map((n) => n.id))));
}
/** Effects by themselves, and what only turns a value, are heard on something that plays. */
function heardOn(b: Block): Patch | undefined {
  const quiet = b.nodes.filter((n) => !b.cables.some((c) => c.from === n.id)),
    entry = b.nodes.filter((n) => moduleOf(n).group === "Effects" && !b.cables.some((c) => c.to === n.id && c.port === "in")),
    turns = quiet.length > 0 && quiet.every((n) => moduleOf(n).out === "mod");
  if (!entry.length && !turns) return;
  const src = band();
  let p: Patch = beside(blank(), [...src.nodes.filter((n) => n.id !== MIXER && n.type !== "screen"), ...b.nodes], [...src.cables.filter((c) => c.to !== MIXER), ...b.cables], b.groups);
  const plays = src.cables.filter((c) => c.to === MIXER).map((c) => c.from);
  if (entry.length) for (const id of plays) for (const n of entry) p = cable(p, id, n.id);
  else {
    const lid: Node = { id: "turned", type: "filter", x: 0, y: 0, values: { ...moduleOf({ type: "filter", values: {} } as Node).defaults } };
    p = beside(p, [lid]);
    for (const id of plays) p = cable(p, id, lid.id);
    p = cable(cable(p, quiet[0].id, lid.id, "cutoff"), lid.id, MIXER);
  }
  return ended(p, b.nodes.filter((n) => moduleOf(n).out !== "mod").map((n) => n.id));
}
/** What is let past to hear it without its effects. */
export const effectsIn = (kind: Kind, data: any): string[] => (kind === "preset" ? (data as Block).nodes.filter((n) => moduleOf(n).group === "Effects").map((n) => n.id) : []);
export function playable(kind: Kind, data: any, name: string): Project {
  if (kind === "project") return data;
  const made = (p: Patch, s?: Surface, bpm = 104): Project => {
    const next = patched(name, bpm, p);
    next.surface = s ?? starter(p, 0);
    next.surface.locked = true;
    return next;
  };
  if (kind === "panel") {
    if (!data.patch) return { ...project(name, "silence"), surface: { ...data.surface, locked: true } };
    return made(data.patch, data.surface, data.bpm);
  }
  if (kind === "portable") {
    const it = data as Portable,
      set = unpacked({ ...blank(), key: it.patch.key }, it),
      g = set.patch.groups!.find((k) => k.id === set.id) ?? groupOf(set.patch);
    let p = set.patch;
    // One without a voice changes the sound of others, so it gets something to change.
    if (!voiceOf(p, g)) {
      const input = g.members.map((id) => find(p, id)!).find((n) => accepts(n, "in").includes("sound") && !p.cables.some((c) => c.to === n.id && c.port === "in"));
      if (input) {
        const b = band(),
          others = b.nodes.filter((n) => n.id !== MIXER && n.type !== "screen");
        p = beside(p, others, b.cables.filter((c) => c.to !== MIXER));
        for (const c of b.cables.filter((c) => c.to === MIXER)) p = cable(p, c.from, input.id);
      }
    }
    return made(p, added(empty(), "portable", { x: 0, y: 0, w: 24, h: 16, of: g.id, dests: reaches(p, g), play: play(voiceOf(p, g)?.id ?? "") }).surface);
  }
  if (kind === "preset") {
    const b = data as Block;
    const fed = heardOn(b);
    if (fed) return made(fed);
    return made(ended(beside(blank(), b.nodes, b.cables, b.groups), b.nodes.map((n) => n.id)));
  }
  if (kind === "model") {
    const world = { name, seed: 1, again: "when you press Play", quality: "auto", things: [{ id: "camera", type: "camera", name: "Camera", values: {}, bound: {} }, { id: "it", type: "model", name, values: { model: name }, bound: {} }], params: [] };
    return playable("world", world, name);
  }
  const n = moduleFor(kind, data, name)!;
  if (kind === "instrument" || kind === "sound") {
    let p = build(["A", "minor"], { line: ["steps", { length: 16, notes: [0, null, 2, null, 4, null, 7, null, 4, null, 2, null, null, null, null, null] }] }, []);
    p = cable(beside(p, [n]), n.id, MIXER);
    if (kind === "instrument") p = cable(p, sort(p, "steps").id, n.id);
    let s = added(empty(), "keys", { x: 0, y: 8, w: 24, h: 8, play: play(n.id), colour: colours[4] }).surface;
    moduleOf(n).params.filter((a) => open(n.type, false, a)).slice(0, 6).forEach((a, i) => (s = added(s, "knob", { x: i * 3, y: 0, w: 3, h: 5, label: a.label, dests: [dest(`node/${n.id}/${a.key}`)] }).surface));
    s = added(s, "monitor", { x: 18, y: 0, w: 6, h: 8, show: "scope" }).surface;
    return made(p, s);
  }
  if (kind === "machine" || kind === "mechanism") {
    const p = voiced(beside(blank(), [n]), n.id).patch;
    return made(p, framed(p, n.id));
  }
  if (kind === "logic") {
    let p = beside(band(), [n]);
    p = cable(p, sort(p, "steps").id, n.id);
    p = cable(p, sort(p, "drums").id, n.id, "heard");
    p = { ...p, cables: p.cables.filter((c) => c.to !== sort(p, "synth").id) };
    p = cable(p, n.id, sort(p, "synth").id);
    return made(p);
  }
  let p = beside(band(), [n]);
  p = cable(p, n.id, sort(p, "screen").id, "image");
  if (kind === "world") for (const t of triggers(n.values.world).slice(0, 3)) p = cable(p, sort(p, "drums").id, n.id, t.port);
  return made(p, framed(p, n.id));
}
/** What the frame is given. Its files come as bytes, from here or from a package that is not taken in. */
export async function parcelOf(kind: Kind, data: any, name: string, needs: Needs, file: (kind: FileKind, name: string) => Promise<{ type: string; data: Uint8Array<ArrayBuffer> } | undefined>, said: { by?: string; line?: string } = {}, home?: (path: string) => Promise<Uint8Array<ArrayBuffer> | undefined>): Promise<{ parcel: Parcel; files: Record<string, Uint8Array<ArrayBuffer>> }> {
  const files: Record<string, Uint8Array<ArrayBuffer>> = {},
    assets: Parcel["assets"] = [];
  for (const [i, f] of needs.files.entries()) {
    const got = await file(f.kind, f.name),
      path = `files/${i + 1}`;
    if (got) files[path] = got.data;
    assets.push({ kind: f.kind, name: f.name, path: got ? path : "", type: got?.type ?? "", bytes: got?.data.length ?? 0, ...(got ? {} : { silent: true }) });
  }
  // Recordings that lie here already are given along, so that it also sounds without a net.
  const map: Record<string, unknown> = {};
  if (home)
    for (const { name: sound } of needs.library) {
      const got = await Promise.all(recordings(sound).map(async (path) => [path, await home(path)] as const));
      if (!got.length || got.some(([, data]) => !data)) continue;
      const where = new Map(got.map(([path, data], i) => { const at = `files/${sound}-${i}`; files[at] = data!; return [path, at]; }));
      map[sound] = mapOf(sound, where);
    }
  const p = JSON.parse(JSON.stringify(playable(kind, data, name))) as Project,
    { rights: _r, left: _l, read: _d, pack: _p, ...show } = { ...plainShow(name), by: said.by ?? "", line: said.line ?? "", with: (p.surface?.controls.length ? "panel" : "picture") as "panel" | "picture" };
  return { parcel: { version: 1, project: p as any, show, look: look("ASCII", false), assets, library: { from: libraryAt, names: needs.library.map((l) => l.name), ...(needs.library.length && needs.library.every((l) => map[l.name]) ? { map } : {}) } }, files };
}
export { title, writtenIn };
