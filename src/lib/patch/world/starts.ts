// Worlds to begin with. There is nothing in them that cannot be made by hand.
import { AIR, bound, CAMERA, empty, find, fresh, type World } from "./world";

type Put = [id: string, type: string, name: string, values?: Record<string, any>];
type Knob = [label: string, thing: string, key: string, min?: number, max?: number];
function made(name: string, camera: Record<string, any>, air: Record<string, any>, things: Put[], knobs: Knob[], more: Partial<World> = {}): World {
  let w: World = { ...empty(), name, ...more, things: [fresh(CAMERA, camera, undefined, CAMERA), fresh(AIR, air, undefined, AIR), ...things.map(([id, type, title, values]) => fresh(type, values, title, id))] };
  for (const [label, thing, key, min, max] of knobs) {
    w = bound(w, thing, key)!;
    const p = w.params.at(-1)!,
      k = label.toLowerCase().replace(/\W/g, "");
    // The name is chosen here, and never changes after this.
    w = { ...w, params: [...w.params.slice(0, -1), { ...p, key: k, label, min: min ?? p.min, max: max ?? p.max }], things: w.things.map((t) => (t.id === thing ? { ...t, bound: { ...t.bound, [key]: k } } : t)) };
  }
  for (const [, thing] of knobs) if (!find(w, thing)) throw Error("No such thing: " + thing);
  return w;
}
/** With `dressed`, the mirror in the middle wears a picture from Patch. */
export const magnetic = (dressed = false) =>
  made(
    "Magnetic Dust",
    { orbit: 18, tilt: 8, far: 4.3, lens: 42 },
    { above: "#8ea6ff", below: "#1c0d1a", strength: 0.9 },
    [
      ["dust", "dust", "Dust", { amount: "64 000", form: "ball", size: 1.2, grain: 0.006, colour: "#cfd3e6", colour2: "#ff8a5c", rough: 0.28, spark: 1.1, hold: 0.34, drag: 1 }],
      ["core", "sphere", "Core", { size: 0.46, colour: "#e8e9f2", rough: 0.06, spin: 0.2, ...(dressed ? { skin: "picture", glow: 2.2 } : {}) }],
      ["pull", "pull", "Magnet", { strength: 5, reach: 1.4 }],
      ["air2", "swirl", "Restless air", { strength: 1.5, detail: 2.6, speed: 0.4 }],
      ["whirl", "vortex", "Whirl", { axis: [0.25, 1, 0.1], strength: 2.6, reach: 1.2 }],
      ["wave", "burst", "Shockwave", { force: 5, speed: 8, reach: 1.1, wide: 0.2 }],
      ["sparks", "sparks", "Sparks", { size: 0.9, amount: 420, force: 5, life: 0.8, fall: 0.6, fine: 0.0035, colour: "#ff9a4d", glow: 10 }],
      ["key", "light", "Key light", { at: [3, 4, 2.5], colour: "#fff1e0", strength: 5 }],
      ["rim", "light", "Rim light", { at: [-4, 1.2, -3], colour: "#5f7dff", strength: 7 }],
    ],
    [["Pull", "pull", "strength", -6, 20], ["Burst", "wave", "force", 0, 14], ["Roughness", "dust", "rough"], ["Orbit", CAMERA, "orbit"]],
  );
export const resonant = () =>
  made(
    "Resonant Skin",
    { orbit: 24, tilt: 19, far: 5, lens: 38, aim: [0, 0.05, 0] },
    { above: "#ff9a6a", below: "#120d24", strength: 0.55, floor: "polished", level: -1.05, ground: "#15131c" },
    [
      ["skin", "skin", "Skin", { at: [0, -0.35, 0], turn: [-72, 0, 0], wide: 4, high: 2.7, held: "its edges", tight: 0.36, drag: 0.4, force: 7, spread: 0.3, material: "metal", colour: "#e0a988", rough: 0.12 }],
      ["breath", "swirl", "Breath", { strength: 2.2, detail: 1.5, speed: 0.5 }],
      ["ball", "jelly", "Bubble", { at: [0.75, 0.75, 0.1], size: 0.52, tight: 0.22, air: 0.6, drag: 0.35, force: 3, colour: "#ffc4d8", rough: 0.05, material: "glass" }],
      ["bead", "sphere", "Bead", { at: [-0.95, 0.62, -0.25], size: 0.24, material: "metal", colour: "#cfd4ff", rough: 0.05 }],
      ["key", "light", "Key light", { at: [2.5, 4.5, 1.5], colour: "#ffe6d2", strength: 3.6 }],
      ["rim", "light", "Rim light", { at: [-4, 1.6, -3.5], colour: "#6f6bff", strength: 5 }],
    ],
    [["Tension", "skin", "tight"], ["Damping", "skin", "drag", 0, 3], ["Where", "skin", "hitx"], ["Force", "skin", "force", 0, 14], ["Orbit", CAMERA, "orbit"]],
  );
export const collapse = () =>
  made(
    "Collapse",
    { orbit: 32, tilt: 13, far: 7.4, lens: 38, aim: [0, 0.35, 0] },
    { above: "#9fb4ff", below: "#120f14", strength: 0.75, floor: "polished", level: -1.1, ground: "#17181f" },
    [
      ["tower", "box", "Tower", { at: [0, -1.1, 0], size: 0.15, stretch: [1.35, 1, 0.7], copies: 108, layout: "tower", gap: 1.03, moves: "falls", weight: 1, bounce: 0.12, grip: 0.7, material: "metal", colour: "#d9d3c8", rough: 0.24 }],
      ["heart", "sphere", "Heart", { at: [0, 0.35, 0], size: 0.24, material: "glow", colour: "#ff6a3d", glow: 2.2 }],
      ["blast", "burst", "Blast", { at: [0, -0.4, 0], force: 7, speed: 9, reach: 1.5, wide: 0.3 }],
      ["sparks", "sparks", "Embers", { at: [0, 0.2, 0], size: 0.5, amount: 160, force: 3.5, life: 1.2, fall: 5, fine: 0.005, colour: "#ff9a5c", glow: 8 }],
      ["back", "rebuild", "Rebuild", { time: 0.9, also: "with every section" }],
      ["key", "light", "Key light", { at: [3, 5, 2.5], colour: "#fff0df", strength: 3.4 }],
      ["warm", "light", "Heart light", { at: [0, 0.35, 0], colour: "#ff6a3d", strength: 1.6 }],
      ["rim", "light", "Rim light", { at: [-4.5, 2, -3], colour: "#5b7cff", strength: 4 }],
    ],
    [["Blast", "blast", "force", 0, 16], ["Roughness", "tower", "rough"], ["Heart", "heart", "glow"], ["Orbit", CAMERA, "orbit"]],
  );
export const passage = () =>
  made(
    "Chrome Passage",
    { orbit: 0, tilt: 0, far: 3, lens: 78, aim: [0, 0, -3] },
    { above: "#ff9a78", below: "#141026", strength: 0.7, fog: 0.4 },
    [
      ["hall", "passage", "Passage", { form: "tunnel", size: 1.9, bend: 0, twist: 0.5, colour: "#b9bfd6", rough: 0.12, glow: 1.2, lamp: "#a9c8ff" }],
      ["ride", "group", "Ride", { at: [0, 0, -4.2], spin: 0.25 }],
      ["rings", "torus", "Rings", { group: "ride", size: 0.2, copies: 10, layout: "ring", gap: 1.5, colour: "#ffd2b0", rough: 0.05 }],
      ["heart", "sphere", "Heart", { group: "ride", size: 0.34, colour: "#ffffff", rough: 0.03 }],
      ["sparks", "sparks", "Sparks", { at: [0, 0, -4.2], size: 0.4, amount: 180, force: 4, life: 0.8, fall: 0, fine: 0.004, colour: "#ffc9a0", glow: 9 }],
      ["key", "light", "Key light", { at: [1.2, 1.3, -1.5], colour: "#ffc9a0", strength: 1.6 }],
      ["deep", "light", "Far light", { at: [-0.8, -0.6, -7], colour: "#6a86ff", strength: 2 }],
    ],
    [["Travel", "hall", "travel"], ["Bend", "hall", "bend", -1.5, 1.5], ["Lamps", "hall", "glow"], ["Twist", "hall", "twist"], ["Roughness", "hall", "rough"]],
  );
export type Start = { name: string; blurb: string; make: () => World };
export const starts: Start[] = [
  { name: "Empty", blurb: "A camera, a sky and one light", make: empty },
  { name: "Magnetic Dust", blurb: "A metal cloud held by an invisible pull. Strikes send waves through it.", make: () => magnetic() },
  { name: "Resonant Skin", blurb: "A sheet of copper that rings like a drumhead, and a bubble that wobbles", make: resonant },
  { name: "Collapse", blurb: "A tower that falls when it is struck, and builds itself again", make: collapse },
  { name: "Chrome Passage", blurb: "A polished tunnel without end, to travel through in time with the music", make: passage },
];
