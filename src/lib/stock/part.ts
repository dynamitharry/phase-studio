// Anything from the library as modules, so that it can be heard in the place of
// something in a patch, or beside it.
import { MIXER } from "../patch/graph";
import type { Part } from "../patch/swap";
import { kindOf, moduleFor, type Kind } from "./kinds";
const not: Partial<Record<Kind, string>> = {
  project: "is a whole project. Open it, or keep a part of it by itself first",
  panel: "is a panel, and not a module",
  model: "is a model. It stands inside a World",
};
/** `id` is what a file is called by code, which may be something else than its name. */
export function partOf(kind: Kind, data: any, name: string, id = name): Part | { why: string } {
  if (not[kind]) return { why: `${name} ${not[kind]}.` };
  if (kind === "preset") return { name, nodes: data.nodes, cables: data.cables, groups: data.groups, areas: data.areas };
  if (kind === "portable") {
    const { nodes, cables, groups } = data.patch;
    return { name, nodes: nodes.filter((n: any) => n.id !== MIXER), cables: cables.filter((c: any) => c.to !== MIXER && c.from !== MIXER), groups: groups?.map((g: any) => ({ ...g, look: undefined })) };
  }
  const n = moduleFor(kind, data, kind === "sound" || kind === "picture" || kind === "film" ? id : name);
  if (!n) return { why: `${kindOf(kind).title} cannot be put there.` };
  return { name, nodes: [n], cables: [], open: ["octave"], ...(kind === "sound" ? { sound: id } : {}) };
}
