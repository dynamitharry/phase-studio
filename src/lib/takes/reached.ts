// What a take can follow and turn again: everything a panel can reach, and the
// switches of the mixer.
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import type { Target } from "../panel/reach";
import { sourceIds } from "../space/engine";

export type Reached = Target & { /** On or off. */ step?: boolean };
export function switches(p: Project, m: Session): Reached[] {
  const own = !!p.patch && p.patch.code === p.code,
    ids = own ? sourceIds(p.patch) : {};
  return m.tracks.flatMap((t) =>
    (["mute", "solo"] as const).map((k) => ({
      to: `${k}/${own ? ids[t.name] : t.name}`,
      name: k === "mute" ? "Mute" : "Solo",
      of: t.name,
      group: "Mixer" as const,
      step: true,
      get: () => (p.mix[t.id]?.[k] ? 1 : 0),
      set: (u: number) => p.mix[t.id] && p.mix[t.id][k] !== u > 0.5 && (p.mix[t.id][k] = u > 0.5),
      show: (u: number) => (u > 0.5 ? "on" : "off"),
    })),
  );
}
