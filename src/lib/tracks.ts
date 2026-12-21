import { Pattern } from "@strudel/web";
import type { Project } from "./projects";
export const colors = [
  "#b39aff",
  "#56dbcc",
  "#ff9678",
  "#75afff",
  "#ed8bcc",
  "#ebce76",
];
export type Track = { id: string; name: string; color: string; orbit: number };
export let tracks: Track[] = [];
function add(name: string) {
  const i = tracks.length;
  const track = {
    name,
    id: "track:" + name,
    color: colors[i] ?? `hsl(${i * 137.5} 68% 71%)`,
    orbit: i + 1,
  };
  tracks.push(track);
  return track;
}
// The REPL installs a fresh p() registration function immediately before beforeEval.
export function discover() {
  tracks = [];
  const register = Pattern.prototype.p;
  Pattern.prototype.p = function (label: string) {
    const name = String(label);
    if (name.startsWith("_") || name.endsWith("_"))
      return register.call(this, name);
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
  return pattern.withHap((h: any) => {
    const t = group.find((t) => t.id === h.context.phaseId) || group[0];
    h = h.withContext((c: any) => ({ ...c, phaseId: t.id }));
    h.ensureObjectValue();
    return h.withValue((v: any) => ({ ...v, orbit: t.orbit }));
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
