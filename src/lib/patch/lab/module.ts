// A shader as a module in Patch: its knobs are the parameters it brings out.
import type { Module, Param } from "../modules";
import type { Lab, LabParam } from "./shader";

const known = new WeakMap<LabParam[], Module>();
const digits = (span: number) => (span >= 20 ? 0 : span >= 2 ? 1 : 2);
export const asParam = (a: LabParam): Param => {
  const span = a.max - a.min;
  return {
    key: a.key, label: a.label.toLowerCase(), min: a.min, max: a.max, step: +(span / 200).toPrecision(2), mod: true,
    show: (v) => +v.toFixed(digits(span)) + (a.unit ? (a.unit.length > 1 ? " " : "") + a.unit : ""),
  };
};
/** The module with these knobs. It stays the same object for as long as they do. */
export function shaped(base: Module, lab: Lab): Module {
  let m = known.get(lab.params);
  if (!m) {
    const params = lab.params.map(asParam);
    m = {
      ...base,
      params,
      w: Math.max(base.w, params.length * 66),
      defaults: Object.fromEntries(lab.params.map((a) => [a.key, a.value])),
      mutate: (v, amount) => {
        const next = { ...v };
        for (const a of params)
          if (Math.random() < 0.35 + amount * 0.5) next[a.key] = +Math.max(a.min!, Math.min(a.max!, v[a.key] + (Math.random() - 0.5) * amount * (a.max! - a.min!))).toFixed(4);
        return next;
      },
    };
    known.set(lab.params, m);
  }
  return m;
}
/** The values of a shader module: one for each knob, and nothing left from knobs that are gone. */
export function worn(values: Record<string, any>): Record<string, any> {
  const lab: Lab = values.lab;
  return { lab, ...Object.fromEntries(lab.params.map((a) => {
    const v = values[a.key];
    return [a.key, typeof v === "number" && Number.isFinite(v) ? Math.max(a.min, Math.min(a.max, v)) : a.value];
  })) };
}
