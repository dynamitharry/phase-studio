// A Sound Lab instrument as a module in Patch: its knobs are the ones it brings out.
import type { Module } from "../modules";
import { cleanedVoice, dest, type Macro, type Voice } from "./voice";

const known = new WeakMap<Macro[], Module>();
/** The module of this instrument. It stays the same object for as long as its knobs do. */
export function tuned(base: Module, voice: Voice): Module {
  let m = known.get(voice.macros);
  if (!m) {
    const params = [...voice.macros.map((a) => ({ key: a.key, label: a.label.toLowerCase(), min: 0, max: 1, step: 0.01, mod: true, show: dest("level").show })), ...base.params];
    m = {
      ...base,
      params,
      w: Math.max(base.w, params.length * 60),
      defaults: { ...base.defaults, ...Object.fromEntries(voice.macros.map((a) => [a.key, a.value])) },
      mutate: (v, amount) => {
        const next = { ...v };
        for (const a of voice.macros) next[a.key] = +Math.max(0, Math.min(1, v[a.key] + (Math.random() - 0.5) * amount)).toFixed(3);
        return next;
      },
    };
    known.set(voice.macros, m);
  }
  return m;
}
/** The values of an instrument: one for each knob, and nothing left from knobs that are gone. */
export function strung(values: Record<string, any>): Record<string, any> {
  const voice: Voice = values.voice,
    num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or);
  return {
    voice,
    ...Object.fromEntries(voice.macros.map((a) => [a.key, num(values[a.key], 0, 1, a.value)])),
    octave: Math.round(num(values.octave, 1, 7, 3)),
    level: num(values.level, 0, 1, voice.base.level),
  };
}
export { cleanedVoice };
