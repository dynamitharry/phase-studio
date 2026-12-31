// The editors that open inside a module. Together they are a good part of the program, and nobody
// needs one to hear a song. So they come after the first picture, before anybody has had time to
// ask. If somebody is quicker than that, or the net is gone, the place says so.
import type { Component } from "svelte";
const from = {
  vWorld: () => import("./world/World.svelte"),
  tone: () => import("./sound/SoundLab.svelte"),
  rules: () => import("./logic/LogicLab.svelte"),
  motionlab: () => import("../motionlab/MotionLab.svelte"),
  vShader: () => import("./lab/Lab.svelte"),
};
type From = typeof from;
export type Editor = keyof From;
type Editors = { [K in Editor]?: Awaited<ReturnType<From[K]>>["default"] };
let here = $state.raw<Editors>({}), missing = $state.raw<Partial<Record<Editor, boolean>>>({});
const asked = new Map<Editor, Promise<void>>();
export const editors = {
  get here() { return here; },
  /** It was asked for and did not come. */
  missing: (k: string) => !!missing[k as Editor],
};
export function fetchEditor(k: string): Promise<void> {
  const key = k as Editor;
  if (!from[key]) return Promise.resolve();
  let on = asked.get(key);
  if (!on) {
    missing = { ...missing, [key]: false };
    on = (from[key]() as Promise<{ default: Component<any> }>).then(
      (m) => { here = { ...here, [key]: m.default }; },
      () => { asked.delete(key); missing = { ...missing, [key]: true }; },
    );
    asked.set(key, on);
  }
  return on;
}
/** All of them, one at a time, when there is nothing else to do. */
export function fetchEditors() {
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)), left = Object.keys(from),
    next = () => { const k = left.shift(); if (k) void fetchEditor(k).then(() => idle(next)); };
  idle(next);
}
