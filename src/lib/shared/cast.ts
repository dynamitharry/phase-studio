// What the patch tells the stage: which roles there are, which machines they reach, and who they
// are measured against.
import { title, type Patch } from "../patch/graph";
import type { Cast } from "./crowd";

export function castOf(p: Patch): Cast {
  const into = (id: string, type: string) => [...new Set(p.cables.filter((c) => c.from === id && c.port === "people" && !c.off).map((c) => c.to))].filter((k) => p.nodes.some((n) => n.id === k && n.type === type && !n.off)),
    roles = p.nodes.filter((n) => n.type === "role" && !n.off);
  return {
    roles: roles.map((n) => ({ id: n.id, title: title(n), role: n.values.role, machines: into(n.id, "motionlab") })),
    gatherings: p.nodes.filter((n) => n.type === "gathering" && !n.off).map((n) => ({ id: n.id, values: n.values, from: roles.filter((r) => into(r.id, "gathering").includes(n.id)).map((r) => r.id) })),
    // Without a world the map has nothing to show, and the stage no more than those who are here.
    machines: p.nodes.filter((n) => n.type === "motionlab" && !n.off && p.cables.some((c) => c.to === n.id && c.port === "people" && roles.some((r) => r.id === c.from))).map((n) => ({ id: n.id, machine: n.values.machine })),
  };
}
/** What of a patch the stage is made of. As long as this is the same, nobody has to be told anything. */
export const castKey = (p: Patch) => [p.nodes.filter((n) => n.type === "role" || n.type === "gathering" || n.type === "motionlab"), p.cables.filter((c) => c.port === "people")] as const;
