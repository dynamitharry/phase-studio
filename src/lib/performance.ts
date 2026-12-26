import { signal, evalScope, stack } from "@strudel/web";
import type { Project } from "./projects";
import type { Track } from "./tracks";
export const fxNames = ["Cutoff", "Room", "Delay", "Drive"] as const;
export type FX = Partial<Record<(typeof fxNames)[number], number>>;
export type Dial = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
};
export type Controls = {
  fx: Record<string, FX>;
  values: Record<string, number>;
  bindings: Record<string, string>;
};
export function controls(): Controls {
  return { fx: {}, values: {}, bindings: {} };
}
export function clean(raw: any) {
  const v = controls();
  for (const [id, m] of Object.entries<any>(raw?.fx ?? {}))
    if (id.startsWith("track:")) {
      const settings: FX = {};
      for (const k of fxNames)
        if (Number.isFinite(m?.[k]))
          settings[k] = Math.max(0, Math.min(1, m[k]));
      v.fx[id] = settings;
    }
  for (const [id, n] of Object.entries<any>(raw?.values ?? {}))
    if ((id.startsWith("slider_") || /^node\/[\w-]+\/[\w-]+$/.test(id)) && Number.isFinite(n)) v.values[id] = n;
  for (const [id, n] of Object.entries(raw?.bindings ?? {}))
    if (/^\d+:\d+$/.test(id) && typeof n === "string") v.bindings[id] = n;
  return v;
}
export function effects(project: Project, id: string) {
  const f = project.controls.fx[id] ?? {};
  return {
    ...(f.Cutoff != null ? { cutoff: Math.round(60 * 333 ** f.Cutoff) } : {}),
    ...(f.Room != null ? { room: f.Room } : {}),
    ...(f.Delay != null ? { delay: f.Delay } : {}),
    ...(f.Drive != null ? { distort: f.Drive } : {}),
  };
}
/** Sliders that something else moves right now, by the name they have in the code. */
export const carried = new Map<string, number>();
export async function registerSliders(p: Project) {
  const dials: Dial[] = [];
  const controls = p.controls;
  await evalScope({
    sliderWithID(
      id: string,
      value: number,
      min = 0,
      max = 1,
      step = (max - min) / 100,
    ) {
      if (
        ![value, min, max, step].every(Number.isFinite) ||
        max <= min ||
        step <= 0
      )
        throw Error(
          "slider(value, min, max, step) requires a positive range and step",
        );
      const key = id + ":" + value;
      const pos = Number(id.slice(7));
      const label =
        p.code
          .slice(0, pos)
          .match(/([\w$]+)\s*(?:=|\()\s*slider\s*\(\s*$/)?.[1] ?? "Slider";
      if (!dials.some((d) => d.key === key))
        dials.push({ key, label, min, max, step });
      controls.values[key] = Math.max(
        min,
        Math.min(max, controls.values[key] ?? value),
      );
      return signal(() => carried.get(label) ?? controls.values[key]);
    },
  });
  return dials;
}
export function stage(old: any, next: any, boundary: number) {
  const onset = (h: any) => +(h.whole ?? h.part).begin;
  return stack(
    old.filterHaps((h: any) => onset(h) < boundary),
    next.filterHaps((h: any) => onset(h) >= boundary),
  );
}
export function targets(p: Project, tracks: Track[], dials: Dial[], glide?: (at: number) => void) {
  return [
    ...(glide ? [{ key: "glide", label: "Glide between scenes", get: () => undefined as number | undefined, set: glide }] : []),
    {
      key: "master",
      label: "Master",
      get: (): number | undefined => p.master / 100,
      set: (v: number) => (p.master = Math.round(v * 100)),
    },
    ...dials.map((d) => ({
      key: d.key,
      label: d.label,
      get: (): number | undefined => (p.controls.values[d.key] - d.min) / (d.max - d.min),
      set: (v: number) =>
        (p.controls.values[d.key] = Math.min(
          d.max,
          d.min + d.step * Math.round(((d.max - d.min) * v) / d.step),
        )),
    })),
    ...tracks.flatMap((t) => [
      {
        key: t.id,
        label: t.name + " volume",
        get: (): number | undefined => (p.mix[t.id]?.volume ?? 0) / 100,
        set: (v: number) => (p.mix[t.id].volume = Math.round(v * 100)),
      },
      ...fxNames.map((k) => ({
        key: t.id + "/" + k,
        label: t.name + " " + k,
        // Until it is turned the code decides, and nobody knows where that is.
        get: () => p.controls.fx[t.id]?.[k],
        set: (v: number) => {
          p.controls.fx[t.id] ??= {};
          p.controls.fx[t.id][k] = v;
        },
      })),
    ]),
  ];
}
