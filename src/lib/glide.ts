// Between two scenes. When they are the same music with other settings, the
// settings travel. When they are different music, both play and one gives way
// to the other, while knobs they have in common still meet on the way.
import type { Dial, FX } from "./performance";
import { fxNames } from "./performance";
import type { Project } from "./projects";
import type { Track } from "./tracks";

/** Code without the values its sliders start from. */
const bare = (code: string) => code.replace(/(\bslider\s*\(\s*)-?[\d.]+(e-?\d+)?/g, "$1•").trim();
export const alike = (a: string, b: string) => bare(a) === bare(b);

type Side = Pick<Project, "mix" | "controls">;
export type Ends = { a: Side; b: Side; from: Dial[]; to: Dial[]; same: boolean };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Knobs that stand for each other: by order in the same code, else by name. */
export function pairs({ from, to, same }: Ends): [Dial, Dial][] {
  if (same && from.length === to.length) return from.map((d, i) => [d, to[i]]);
  const left = [...to];
  return from.flatMap((d) => {
    const i = left.findIndex((e) => e.label === d.label && e.label !== "Slider" && e.min === d.min && e.max === d.max);
    return i < 0 ? [] : [[d, left.splice(i, 1)[0]] as [Dial, Dial]];
  });
}
/** A wide positive range is heard in ratios, so it travels in ratios. */
export const between = (a: number, b: number, t: number, d: Pick<Dial, "min" | "max">) =>
  d.min > 0 && d.max / d.min >= 16 && a > 0 && b > 0 ? a * (b / a) ** t : lerp(a, b, t);
const rest: Record<string, number> = { Cutoff: 1, Room: 0, Delay: 0, Drive: 0 };
export function effectsBetween(a: FX = {}, b: FX = {}, t: number): FX {
  if (t <= 0) return { ...a };
  if (t >= 1) return { ...b };
  const f: FX = {};
  for (const k of fxNames) if (a[k] != null || b[k] != null) f[k] = lerp(a[k] ?? rest[k], b[k] ?? rest[k], t);
  return f;
}
export function loudness(side: Side, tracks: Track[], id: string) {
  const m = side.mix[id];
  if (!m) return 0;
  return m.mute || (!m.solo && tracks.some((t) => side.mix[t.id]?.solo)) ? 0 : m.volume / 100;
}
/** Two halves that always add up to the same energy. */
export const share = (t: number) => [Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)];
