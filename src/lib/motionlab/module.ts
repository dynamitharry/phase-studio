// A machine as a module in Patch. What it brings out are its knobs and its ways in, and
// each output has a socket of its own.
import type { Kind, Module, Param } from "../patch/modules";
import type { Values } from "../patch/graph";
import type { Machine, Out } from "./machine";
import { blankMachine, copy, out } from "./machine";

export const kindOut = (o?: Out): Kind => (o?.kind === "hits" ? "rhythm" : o?.kind === "level" ? "mod" : "notes");
/** The kinds of an output, by its id. The first one speaks for the module. */
export const outAt = (m: Machine, id?: string) => m.outs.find((o) => o.id === id) ?? (id ? undefined : m.outs[0]);
export const waysIn = (m: Machine) => m.parts.filter((k) => k.kind === "signal" && k.o.way === "in");
export const levelsIn = (m: Machine) => m.parts.filter((k) => k.kind === "signal" && k.o.way === "level");
/** Every number that can be turned from outside. */
export function turned(m: Machine): Param[] {
  return [
    ...m.knobs.map((k): Param => ({ key: k.id, label: k.name.toLowerCase().slice(0, 14), full: k.name, min: k.min, max: k.max, step: (k.max - k.min) / 200, mod: true, show: (v: number) => String(+(+v).toFixed(k.max - k.min > 20 ? 0 : 2)) + (k.unit ? " " + k.unit : "") })),
    ...levelsIn(m).map((k): Param => ({ key: k.id, label: (k.name ?? "in").toLowerCase().slice(0, 14), full: k.name ?? "In", min: 0, max: 1, step: 0.005, mod: true, show: (v: number) => Math.round(v * 100) + "%" })),
  ];
}
const known = new Map<string, Module>();
/** The module of this machine. It stays the same object for as long as its sockets and knobs do. */
export function geared(base: Module, m: Machine): Module {
  const params = turned(m),
    ins = [...waysIn(m).map((k) => ({ port: k.id, label: (k.name ?? "hits").toLowerCase(), kinds: ["rhythm", "notes", "sound"] as Kind[], many: true })), { port: "people", label: "players", kinds: ["mod"] as Kind[], many: true, only: "role" }],
    key = JSON.stringify([m.knobs, params, ins, m.outs.map((o) => [o.id, o.kind, o.name])]);
  let made = known.get(key);
  if (!made) {
    made = {
      ...base, params, inputs: ins,
      w: Math.max(base.w, params.length * 62),
      h: Math.max(base.h, 30 + 34 * Math.max(ins.length, m.outs.length)),
      defaults: Object.fromEntries(params.map((a) => [a.key, m.knobs.find((k) => k.id === a.key)?.value ?? 0])),
      // Another throw of the dice. The machine itself is somebody's drawing.
      mutate: (v) => ({ ...v, machine: { ...v.machine, seed: Math.floor(Math.random() * 1000) } }),
    };
    if (known.size > 200) known.clear();
    known.set(key, made);
  }
  return made;
}
/** The values of the module: one for each knob, and nothing left from knobs that are gone. */
export function wound(values: Values): Values {
  const machine: Machine = values.machine;
  return { machine, ...Object.fromEntries(turned(machine).map((a) => {
    const v = values[a.key], or = machine.knobs.find((k) => k.id === a.key)?.value ?? 0;
    return [a.key, typeof v === "number" && Number.isFinite(v) ? Math.max(a.min!, Math.min(a.max!, v)) : or];
  })) };
}
let first: Machine | undefined;
/** What a new one is: an empty surface, and somewhere to play. */
export const starter = (): Machine => copy((first ??= { ...blankMachine(), name: "Motion Lab", outs: [{ ...out("Notes"), id: "notes" }] }));
