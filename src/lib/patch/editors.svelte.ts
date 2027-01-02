// The editors that open inside a module. Together they are a good part of the program, and nobody
// needs one to hear a song. So they come after the first picture, before anybody has had time to
// ask. If somebody is quicker than that, or the net is gone, the place says so.
import type { Component } from "svelte";
const from = {
  vWorld: () => import("./world/World.svelte"),
  tone: () => import("./sound/SoundLab.svelte"),
  dub: () => import("../dub/Dub.svelte"),
  pads: () => import("../sampler/Sampler.svelte"),
  rules: () => import("./logic/LogicLab.svelte"),
  motionlab: () => import("../motionlab/MotionLab.svelte"),
  role: () => import("../shared/RoleLab.svelte"),
  conduct: () => import("../shared/ConductLab.svelte"),
  vShader: () => import("./lab/Lab.svelte"),
};
type From = typeof from;
export type Editor = keyof From;
type Editors = { [K in Editor]?: Awaited<ReturnType<From[K]>>["default"] };
let here = $state.raw<Editors>({}), missing = $state.raw<Partial<Record<Editor, number>>>({});
const asked = new Map<Editor, Promise<void>>();
export const editors = {
  get here() { return here; },
  /** How many times it was asked for and did not come. Safari remembers that a file was not
   *  there, so the second time only the whole page can be asked for again. */
  missing: (k: string) => missing[k as Editor] ?? 0,
};
export function fetchEditor(k: string): Promise<void> {
  const key = k as Editor;
  if (!from[key]) return Promise.resolve();
  let on = asked.get(key);
  if (!on) {
    on = (from[key]() as Promise<{ default: Component<any> }>).then(
      (m) => { here = { ...here, [key]: m.default }; },
      () => { asked.delete(key); missing = { ...missing, [key]: (missing[key] ?? 0) + 1 }; },
    );
    asked.set(key, on);
  }
  return on;
}
/** All of them, one at a time, when there is nothing else to do. */
export function fetchEditors() {
  // What is tried from the library plays in a frame that reaches nothing, and nobody builds there.
  if (self.origin === "null") return;
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)), left = Object.keys(from),
    next = () => { const k = left.shift(); if (k) void fetchEditor(k).then(() => idle(next)); };
  idle(next);
}
