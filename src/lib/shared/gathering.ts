// What people are to each other: how far apart their fingers are, whether they agree, whether all
// of them hold still. It listens to roles, and knows them by number and never by name.
import type { Kind } from "../patch/modules";
import type { Values } from "../patch/graph";

export const moments = {
  still: "all of them hold still",
  touch: "all of them touch",
  close: "they come close together",
  apart: "they are far apart",
  agree: "they agree",
  many: "enough of them are here",
} as const;
export type Moment = keyof typeof moments;
export const gatheringExits: { id: string; name: string; kind: Kind }[] = [
  { id: "far", name: "distance", kind: "mod" }, { id: "agree", name: "agreement", kind: "mod" }, { id: "area", name: "space between", kind: "mod" }, { id: "here", name: "how many", kind: "mod" },
  { id: "open", name: "open while", kind: "mod" }, { id: "go", name: "when it begins", kind: "rhythm" }, { id: "end", name: "when it ends", kind: "rhythm" },
];
export const gatheringStarts: Values = { when: "still", many: 2, near: 0.3, long: 0.4, calm: 0.15 };
export const cleanedGathering = (raw: any): Values => {
  const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or);
  return { when: Object.hasOwn(moments, raw?.when ?? "") ? raw.when : "still", many: Math.round(num(raw?.many, 1, 16, 2)), near: num(raw?.near, 0.02, 1, 0.3), long: num(raw?.long, 0, 8, 0.4), calm: num(raw?.calm, 0, 4, 0.15) };
};
export type Point = { x: number; y: number; held: boolean; speed: number };
export type Measured = { far: number; agree: number; area: number; here: number; fits: boolean };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** All of it from where they are now. `here` counts everybody, also those who do not touch. */
export function measured(v: Values, points: Point[], here: number): Measured {
  const on = points.filter((p) => p.held), n = on.length;
  let far = 0, pairs = 0;
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) (far += Math.hypot(on[i].x - on[k].x, on[i].y - on[k].y)), pairs++;
  far = pairs ? clamp(far / pairs / Math.SQRT2) : 0;
  const mx = on.reduce((a, p) => a + p.x, 0) / (n || 1), my = on.reduce((a, p) => a + p.y, 0) / (n || 1), ring = [...on].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx)),
    area = n < 3 ? 0 : clamp(2 * Math.abs(ring.reduce((a, p, i) => { const q = ring[(i + 1) % n]; return a + p.x * q.y - q.x * p.y; }, 0) / 2)),
    enough = n >= v.many, fits = { still: enough && on.every((p) => p.speed < 0.12), touch: enough, close: enough && far <= v.near, apart: enough && far >= v.near, agree: enough && far <= v.near, many: here >= v.many }[v.when as Moment];
  return { far, agree: n > 1 ? 1 - far : 0, area, here: clamp(here / 16), fits };
}
