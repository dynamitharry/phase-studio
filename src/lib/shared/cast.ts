// What the patch tells the stage: which roles there are, which machines they reach, and who they
// are measured against.
import { title, type Patch } from "../patch/graph";
import type { Cast } from "./crowd";
import type { Conduct } from "./conduct";

export const PLAIN = "plain";
const plain: Conduct = { version: 1, steers: [
  { id: "tempo", name: "Tempo", says: "Slower or faster, and back to the song's own", low: 0.15, high: 0.85, home: 0.5, smooth: 0.5, reach: "tempo" },
  { id: "strength", name: "Players", says: "How strongly everything that people do is played", low: 0.1, high: 1, home: 0.7, smooth: 0.3, reach: "strength" },
] };

export function castOf(p: Patch): Cast {
  const into = (id: string, type: string) => [...new Set(p.cables.filter((c) => c.from === id && c.port === "people" && !c.off).map((c) => c.to))].filter((k) => p.nodes.some((n) => n.id === k && n.type === type && !n.off)),
    roles = p.nodes.filter((n) => n.type === "role" && !n.off);
  const on = (id: string) => p.cables.filter((c) => c.from === id && !c.off && p.nodes.some((k) => k.id === c.to && !k.off)), rows = (id: string) => [...new Set(on(id).flatMap((c) => c.rows ?? []))],
    // In a machine they have to meet in the same part or the same rule. Anywhere else it is enough that they go to the same module.
    meet = (to: string, a: string, b: string) => { const n = p.nodes.find((k) => k.id === to)!; return n.type !== "motionlab" || [...n.values.machine.parts, ...n.values.machine.rules].some((k: unknown) => { const t = JSON.stringify(k); return t.includes(`"of":"${a}"`) && t.includes(`"of":"${b}"`); }); },
    /** Which roles move the same thing as each of these controls. */
    among = (id: string) => Object.fromEntries(rows(id).map((r) => [r, [...new Set(on(id).filter((c) => c.rows?.includes(r)).flatMap((c) => roles.filter((k) => on(k.id).some((q) => q.to === c.to && q.port !== "people" && meet(c.to, c.port, q.port)))).map((k) => k.values.role.name as string))]]));
  return {
    roles: roles.map((n) => ({ id: n.id, title: title(n), role: n.values.role, machines: into(n.id, "motionlab"), used: rows(n.id) })),
    gatherings: p.nodes.filter((n) => n.type === "gathering" && !n.off).map((n) => ({ id: n.id, values: n.values, from: roles.filter((r) => into(r.id, "gathering").includes(n.id)).map((r) => r.id) })),
    // A song from before there was anything to conduct with has what every song has.
    conducts: roles.length && !p.nodes.some((n) => n.type === "conduct") ? [{ id: PLAIN, conduct: plain, used: [] }] : p.nodes.filter((n) => n.type === "conduct" && !n.off).map((n) => ({ id: n.id, conduct: n.values.conduct, used: rows(n.id), among: among(n.id) })),
    // Without a world the map has nothing to show, and the stage no more than those who are here.
    machines: p.nodes.filter((n) => n.type === "motionlab" && !n.off && p.cables.some((c) => c.to === n.id && c.port === "people" && roles.some((r) => r.id === c.from))).map((n) => ({ id: n.id, machine: n.values.machine })),
  };
}
/** What of a patch the stage is made of. As long as this is the same, nobody has to be told anything. */
export const castKey = (p: Patch) => [p.nodes.filter((n) => n.type === "role" || n.type === "gathering" || n.type === "motionlab" || n.type === "conduct"), p.cables.filter((c) => p.nodes.some((n) => (n.type === "role" || n.type === "conduct") && n.id === c.from))] as const;
