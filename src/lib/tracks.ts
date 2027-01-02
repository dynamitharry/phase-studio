import { Pattern } from "@strudel/web";
import type { Project } from "./projects";
export const colors = [
  "#a88cff",
  "#2fe0b5",
  "#ff6f47",
  "#57a0ff",
  "#ff70c0",
  "#f7d02f",
];
export type Track = { id: string; name: string; color: string; orbit: number };
export let tracks: Track[] = [];
let nextOrbit = 1;
function add(name: string) {
  const i = tracks.length;
  const track = {
    name,
    id: "track:" + name,
    color: colors[i] ?? `hsl(${i * 137.5} 68% 71%)`,
    orbit: nextOrbit++,
  };
  tracks.push(track);
  return track;
}
// The REPL installs a fresh p() registration function immediately before beforeEval.
export function discover() {
  tracks = [];
  nextOrbit = 1;
  const register = Pattern.prototype.p;
  Pattern.prototype.p = function (label: string) {
    const name = String(label);
    if (name.startsWith("_") || name.endsWith("_")) {
      // Patch solo/mute prefixes skipped labels with "_". Reserve their
      // orbits so a surviving track never reopens a muted voice's fader.
      nextOrbit++;
      return register.call(this, name);
    }
    const t =
      (!name.includes("$") && tracks.find((x) => x.name === name)) ||
      add(name.includes("$") ? "Track " + (tracks.length + 1) : name);
    return register.call(
      this.withContext((c: any) => ({ ...c, phaseId: t.id })),
      name,
    );
  };
}
export function route(pattern: any) {
  if (!tracks.length) add("Main");
  const group = tracks;
  // Every track has an orbit of its own here. What the code calls them is
  // remembered, so that one track can still duck another.
  const written = new Map<number, Set<Track>>();
  const known = pattern.withHaps((haps: any[]) => {
    for (const h of haps) {
      const t = group.find((t) => t.id === h.context.phaseId) || group[0],
        orbit = Number(h.value?.orbit ?? 1);
      if (!written.get(orbit)?.has(t)) written.set(orbit, (written.get(orbit) ?? new Set()).add(t));
    }
    return haps;
  });
  const ducked = (v: any) => {
    if (v.duckorbit == null) return {};
    const out: Record<string, number[]> = { duckorbit: [], duckdepth: [], duckattack: [], duckonset: [] };
    [v.duckorbit].flat().forEach((orbit: any, i) => {
      for (const t of written.get(Number(orbit)) ?? []) {
        out.duckorbit.push(t.orbit);
        for (const k of ["duckdepth", "duckattack", "duckonset"]) {
          const list = [v[k]].flat();
          out[k].push(list[i] ?? list[0]);
        }
      }
    });
    // Strudel's own defaults apply where nothing was asked for.
    return Object.fromEntries(Object.entries(out).map(([k, list]) => [k, list.length && list.every((n) => n !== undefined) ? list : undefined]));
  };
  return known.withHap((h: any) => {
    const t = group.find((t) => t.id === h.context.phaseId) || group[0];
    h = h.withContext((c: any) => ({ ...c, phaseId: t.id }));
    h.ensureObjectValue();
    return h.withValue((v: any) => ({ ...v, ...ducked(v), orbit: t.orbit }));
  });
}
export function settings(p: Project, t: Track) {
  return (p.mix[t.id] ??= {
    mute: false,
    solo: false,
    volume: 80,
    expanded: false,
  });
}
