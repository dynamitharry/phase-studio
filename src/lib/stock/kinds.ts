// Everything that can lie in the library, and what may be done with it. Only
// data: nothing in here plays, draws or keeps anything.
import { MIXER, accepts, blank, cleaned, copy, starting, uid, type Area, type Cable, type Group, type Node, type Patch } from "../patch/graph";
import { compile } from "../patch/compile";
import { cleanedLab, type Lab } from "../patch/lab/shader";
import { worn } from "../patch/lab/module";
import { cleanedWorld, type World } from "../patch/world/world";
import { inhabited } from "../patch/world/module";
import type { Kind as Carried } from "../patch/modules";
import { cleanedVoice, type Voice } from "../patch/sound/voice";
import { strung } from "../patch/sound/module";
import { cleanedRules, minded, type Rules } from "../patch/logic/rules";
import { cleanedMachine, cleanedPiece, placedIn, type Machine, type Piece } from "../motionlab/machine";
import { starter, wound } from "../motionlab/module";
import { cleanedSurface, type Surface } from "../panel/panel";
import { cleanedPortable, type Portable } from "../portable/portable";
import { patchesIn } from "../song/model";
import { imported, visiting, type Project } from "../projects";

export type Made = "project" | "portable" | "instrument" | "preset" | "shader" | "world" | "logic" | "machine" | "mechanism" | "panel";
export type FileKind = "sound" | "picture" | "film" | "model";
export type Kind = Made | FileKind;
export const kinds: { kind: Kind; title: string; many: string; says: string }[] = [
  { kind: "project", title: "Project", many: "Projects", says: "A whole piece, with its scenes, panel and room" },
  { kind: "portable", title: "Portable", many: "Portables", says: "A small machine in a case, with keys and knobs" },
  { kind: "instrument", title: "Instrument", many: "Instruments", says: "A sound made in Sound Lab" },
  { kind: "preset", title: "Preset", many: "Presets", says: "Modules with their cables and settings" },
  { kind: "sound", title: "Sample", many: "Samples", says: "A recording of your own" },
  { kind: "shader", title: "Shader", many: "Shaders", says: "A picture made in Shader Lab" },
  { kind: "world", title: "World", many: "Worlds", says: "A 3D scene made in World" },
  { kind: "logic", title: "Logic", many: "Logic", says: "Rules that answer the music, from Logic Lab" },
  { kind: "machine", title: "Machine", many: "Machines", says: "A sequencer that somebody invented in Motion Lab" },
  { kind: "mechanism", title: "Mechanism", many: "Mechanisms", says: "A part of a machine, with its rules, to build others with" },
  { kind: "panel", title: "Panel", many: "Panels", says: "Controls to play, and the patch they play" },
  { kind: "picture", title: "Picture", many: "Pictures", says: "An image of your own" },
  { kind: "film", title: "Film", many: "Films", says: "A film of your own" },
  { kind: "model", title: "Model", many: "Models", says: "A 3D model of your own" },
];
export const kindOf = (k: string) => kinds.find((o) => o.kind === k)!;
export const files: FileKind[] = ["sound", "picture", "film", "model"];
export const isFile = (k: string): k is FileKind => (files as string[]).includes(k);

/** Modules with their cables. */
export type Block = { name: string; nodes: Node[]; cables: Cable[]; groups?: Group[]; areas?: Area[]; /** Where something came in that was not taken along. */ opens?: Socket[] };
/** A place that waits for a cable, and what it is called. */
export type Socket = { node: string; port: string; label: string; kind: Carried };
/** A panel is kept with the patch it plays, so that its controls have something to hold on to. */
export type Desk = { name: string; surface: Surface; patch?: Patch; bpm?: number };
export type Data = { project: Project; portable: Portable; instrument: Voice; preset: Block; shader: Lab; world: World; logic: Rules; machine: Machine; mechanism: Piece; panel: Desk };

const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : "");
/** The patch with only these modules in it. */
export const around = (b: Omit<Block, "name">): Patch => ({ ...blank(), nodes: [...blank().nodes, ...copy(b.nodes)], cables: copy(b.cables), ...(b.groups?.length ? { groups: copy(b.groups) } : {}), ...(b.areas?.length ? { areas: copy(b.areas) } : {}) });
/** Read what somebody else may have written. Nothing is run, and what cannot be understood is refused. */
export function cleanedItem<K extends Made>(kind: K, raw: any): Data[K] | undefined {
  const made = ((): unknown => {
    if (!raw || typeof raw !== "object") return;
    if (kind === "project") return imported(raw);
    if (kind === "portable") return cleanedPortable(raw);
    if (kind === "instrument") return cleanedVoice(raw);
    if (kind === "shader") return Array.isArray(raw.nodes) || typeof raw.code === "string" ? cleanedLab(raw) : undefined;
    if (kind === "world") return Array.isArray(raw.things) ? cleanedWorld(raw) : undefined;
    if (kind === "logic") return Array.isArray(raw.states) ? cleanedRules(raw) : undefined;
    if (kind === "machine") return Array.isArray(raw.parts) && Array.isArray(raw.rules) ? cleanedMachine(raw) : undefined;
    if (kind === "mechanism") return cleanedPiece(raw);
    if (kind === "panel") {
      const surface = cleanedSurface(raw.surface);
      return surface && { name: word(raw.name, 40) || "Panel", surface, ...(raw.patch ? { patch: cleaned(raw.patch) } : {}), ...(Number.isFinite(raw.bpm) ? { bpm: Math.max(20, Math.min(400, raw.bpm)) } : {}) };
    }
    const p = Array.isArray(raw.nodes) ? cleaned({ ...blank(), nodes: raw.nodes, cables: raw.cables, groups: raw.groups, areas: raw.areas }) : undefined,
      nodes = p?.nodes.filter((n) => n.id !== MIXER);
    const opens = (Array.isArray(raw.opens) ? raw.opens : []).slice(0, 40).flatMap((o: any): Socket[] => {
      const n = nodes?.find((n) => n.id === o?.node),
        fits = n && typeof o.port === "string" ? accepts(n, o.port) : [];
      return fits.length ? [{ node: n!.id, port: o.port, label: word(o.label, 40) || "Input", kind: fits.includes(o.kind) ? o.kind : fits[0] }] : [];
    });
    return nodes?.length ? { ...(opens.length ? { opens } : {}), name: word(raw.name, 40) || "Preset", nodes, cables: p!.cables.filter((c) => c.to !== MIXER), ...(p!.groups ? { groups: p!.groups } : {}), ...(p!.areas ? { areas: p!.areas } : {}) } : undefined;
  })();
  return made as Data[K] | undefined;
}
/** The name it carries in itself. */
export const nameIn = (kind: Made, data: any): string => String(data?.name ?? "").trim().slice(0, 60) || kindOf(kind).title;
export function renamedItem<K extends Made>(kind: K, data: Data[K], name: string): Data[K] {
  const next = copy(data) as any;
  next.name = name;
  if (kind === "portable") for (const g of next.patch.groups ?? []) g.name = name.slice(0, 40);
  return next;
}
const node = (type: string, values: Record<string, any>, name?: string): Node => ({ id: uid(), type, x: 0, y: 0, ...(name ? { name: name.slice(0, 40) } : {}), values });
/** The module that holds it. */
export function moduleFor(kind: Kind, data: any, name: string): Node | undefined {
  if (kind === "instrument") return node("tone", strung({ voice: copy(data), octave: 3, level: data.base.level }));
  if (kind === "shader") return node("vShader", worn({ lab: copy(data) }));
  if (kind === "world") return node("vWorld", inhabited({ world: copy(data) }));
  if (kind === "logic") return node("rules", minded({ ...starting("rules"), rules: copy(data) }));
  if (kind === "machine") return node("motionlab", wound({ machine: copy(data) }), data.name);
  // A mechanism alone is a machine with nothing else in it.
  if (kind === "mechanism") return node("motionlab", wound({ machine: { ...placedIn({ ...starter(), outs: [] }, data).machine, name: data.name } }), data.name);
  if (kind === "sound") return name.startsWith("syn:") ? node("drum", starting("drum", { sound: name })) : node("own", starting("own", { sound: name }));
  if (kind === "picture" || kind === "film") return node("vPhoto", starting("vPhoto", { image: name }));
}
/** Its modules, whatever it is. A project and a panel have a patch of their own. */
export function patchIn(kind: Kind, data: any, name: string): Patch | undefined {
  if (kind === "project" || kind === "panel") return data.patch && (kind === "panel" || data.patch.code === data.code) ? data.patch : undefined;
  if (kind === "portable") return data.patch;
  if (kind === "preset") return around(data);
  const n = moduleFor(kind, data, name);
  return n && { ...blank(), nodes: [...blank().nodes, n] };
}

// --- code that somebody wrote ---------------------------------------------------
export type Written = { by: string; text: string; /** GLSL runs on the graphics card and reaches nothing else. */ glsl?: boolean };
const body = (code: string) => code.replace(/^(\/\/[^\n]*\n|\s*\n)+/, "");
/** Whether the code is what the patch writes, and not something that only says so. */
function honest(p: Patch, code: string): boolean {
  try {
    return p.code === code && body(compile(p).code) === body(code);
  } catch {
    return false;
  }
}
/** Everything in it that is a program and not settings. */
export function writtenIn(kind: Kind, data: any, name: string): Written[] {
  const out: Written[] = [],
    look = (p: Patch | undefined) => {
      for (const n of patchesIn(p).flatMap((k) => k.nodes)) {
        if (n.type === "code" && String(n.values.code ?? "").trim()) out.push({ by: n.name || "A Code module", text: String(n.values.code) });
        const lab = n.type === "vShader" ? (n.values.lab as Lab) : undefined;
        if (typeof lab?.code === "string" && lab.code) out.push({ by: `The shader ${lab.name}`, text: lab.code, glsl: true });
        for (const k of lab?.nodes ?? []) if (k.type === "glsl") out.push({ by: `GLSL in ${lab!.name}`, text: String(k.values.code ?? ""), glsl: true });
      }
    };
  if (kind === "project")
    for (const part of [data, ...(data.scenes ?? [])] as { code: string; patch?: Patch; name: string }[]) {
      look(part.patch);
      if (part.patch && honest(part.patch, part.code)) continue;
      if (part.code?.trim()) out.push({ by: part === data ? "The piece" : `The scene ${part.name}`, text: part.code });
    }
  else if (!isFile(kind)) look(patchIn(kind, data, name));
  return out.filter((w, i) => out.findIndex((o) => o.text === w.text) === i);
}
/** Shaders that somebody else wrote wait until they are let in. */
export function waiting<K extends Made>(kind: K, data: Data[K]): Data[K] {
  const next = copy(data) as any,
    hold = (lab: Lab) => (lab.code !== undefined || lab.nodes.some((k) => k.type === "glsl")) && (lab.guest = true);
  if (kind === "shader") hold(next);
  else if (kind === "project") visiting(next);
  else for (const n of kind === "preset" ? next.nodes : patchesIn(next.patch).flatMap((k) => k.nodes)) if (n.type === "vShader") hold(n.values.lab);
  return next;
}
/** Somebody has read it and said yes. */
export function welcomed<K extends Made>(kind: K, data: Data[K]): Data[K] {
  const next = copy(data) as any;
  if (kind === "shader") delete next.guest;
  else for (const nodes of kind === "preset" ? [next.nodes] : [next.patch, ...(kind === "project" ? next.scenes.map((s: any) => s.patch) : [])].flatMap((g) => patchesIn(g).map((k) => k.nodes))) for (const n of nodes ?? []) if (n.type === "vShader") delete n.values.lab.guest;
  return next;
}

// --- files by name ------------------------------------------------------------------
/** The same thing with other names on the files it uses, "kind/name" to a name. */
export function rewired<T>(data: T, names: Record<string, string>): T {
  const sounds = Object.entries(names).filter(([k, v]) => k.startsWith("sound/") && k !== "sound/" + v).map(([k, v]) => [k.slice(6), v] as const),
    swap = sounds.length ? new RegExp(`\\b(?:${sounds.map(([k]) => k.replace(/\W/g, "\\$&")).join("|")})\\b`, "g") : undefined,
    to = Object.fromEntries(sounds);
  const walk = (v: any, key = ""): any => {
    if (typeof v === "string") {
      if (key === "image") return names["picture/" + v] ?? names["film/" + v] ?? v;
      if (key === "model") return names["model/" + v] ?? v;
      return swap ? v.replace(swap, (k) => to[k]) : v;
    }
    if (Array.isArray(v)) return v.map((o) => walk(o, key));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, o]) => [k, walk(o, k)]));
    return v;
  };
  return walk(data);
}
/** Two of them that are the same to whoever plays them. Numbers for the place on the screen and the like do not count. */
export function alike(kind: Made, a: any, b: any): boolean {
  const plain = (v: any): any => (Array.isArray(v) ? v.map(plain) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined && !["guest", "from", ...(kind === "project" ? ["id", "zoom", "mode", "expanded", "rights", "left", "read"] : kind === "portable" ? ["id"] : [])].includes(k)).sort().map((k) => [k, plain(v[k])])) : v);
  // Read in the same way, since reading fills in what was left out. A track that nobody has touched is as good as none.
  const read = (v: any) => {
    const next: any = cleanedItem(kind, copy(v)) ?? v;
    if (kind === "project") for (const s of [next, ...next.scenes]) s.mix = Object.fromEntries(Object.entries<any>(s.mix ?? {}).filter(([, m]) => m.volume !== 80 || m.mute || m.solo));
    return plain(next);
  };
  return JSON.stringify(read(a)) === JSON.stringify(read(b));
}
/** What a project says to others: nothing about this browser, nothing about how it was sent before,
 * and not what was played in its takes. A take holds older versions of the piece, which nobody asked for. */
export function outward(p: Project): Record<string, unknown> {
  const { id: _i, show, takes: _t, ...rest } = copy(p) as Project;
  return { ...rest, ...(show ? { show: { ...show, rights: {}, left: [], read: "" } } : {}) };
}
