// A world as a module in Patch: its knobs are the values it brings out, and
// everything in it that waits for a strike has a socket of its own.
import type { Kind, Module } from "../modules";
import { asParam } from "../lab/module";
import { triggers, type World } from "./world";

const known = new WeakMap<World["params"], Map<string, Module>>();
/** The module of this world. It stays the same object for as long as its sockets and knobs do. */
export function settled(base: Module, world: World): Module {
  const hits = triggers(world),
    key = JSON.stringify(hits);
  let all = known.get(world.params);
  if (!all) known.set(world.params, (all = new Map()));
  let m = all.get(key);
  if (!m) {
    const params = world.params.map(asParam);
    m = {
      ...base,
      params,
      inputs: [...base.inputs, ...hits.map((t) => ({ port: t.port, label: t.label, kinds: ["rhythm", "sound", "notes"] as Kind[], many: true }))],
      w: Math.max(base.w, params.length * 66),
      h: Math.max(base.h, 34 * (base.inputs.length + hits.length) + 42),
      defaults: Object.fromEntries(world.params.map((a) => [a.key, a.value])),
      mutate: (v, amount) => {
        const next = { ...v };
        for (const a of params)
          if (Math.random() < 0.35 + amount * 0.5) next[a.key] = +Math.max(a.min!, Math.min(a.max!, v[a.key] + (Math.random() - 0.5) * amount * (a.max! - a.min!))).toFixed(4);
        return next;
      },
    };
    all.set(key, m);
  }
  return m;
}
/** The values of a world module: one for each knob, and nothing left from knobs that are gone. */
export function inhabited(values: Record<string, any>): Record<string, any> {
  const world: World = values.world;
  return { world, ...Object.fromEntries(world.params.map((a) => {
    const v = values[a.key];
    return [a.key, typeof v === "number" && Number.isFinite(v) ? Math.max(a.min, Math.min(a.max, v)) : a.value];
  })) };
}
