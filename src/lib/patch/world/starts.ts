// Worlds to begin with. There is nothing in them that cannot be made by hand.
import { SHOT, SHOWN, STRIKE } from "./director";
import { AIR, bound, CAMERA, empty, find, fresh, modded, type World } from "./world";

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
export const chrome = () =>
  made(
    "Liquid Chrome",
    { orbit: 14, tilt: 6, far: 3.9, lens: 40, aim: [0, -0.05, 0] },
    { above: "#b9c4ff", below: "#1a0b16", strength: 0.85, floor: "polished", level: -1.35, ground: "#050509" },
    [
      ["metal", "liquid", "Liquid Chrome", { size: 0.92, drops: 14, melt: 0.42, hold: 0.82, drag: 1.1, colour: "#dfe2ee", rough: 0.03, oil: 0.55 }],
      ["whirl", "vortex", "Whirl", { axis: [0.2, 1, 0.1], strength: 3, reach: 1 }],
      ["air2", "swirl", "Restless air", { strength: 1.6, detail: 1.7, speed: 0.5 }],
      ["wave", "burst", "Shockwave", { force: 6.5, speed: 9, reach: 1.6, wide: 0.35 }],
      ["key", "light", "Key light", { at: [2.6, 4.4, 1.8], colour: "#ffe9d2", strength: 4.4 }],
      ["rim", "light", "Rim light", { at: [-4, 0.8, -2.6], colour: "#ff4f8b", strength: 6 }],
      ["cold", "light", "Cold light", { at: [3.8, -0.4, -3], colour: "#4f7dff", strength: 6 }],
    ],
    [["Gather", "metal", "hold", 0, 1], ["Burst", "wave", "force", 0, 12], ["Oil", "metal", "oil"], ["Melt", "metal", "melt"], ["Orbit", CAMERA, "orbit"]],
  );
export const exposure = () =>
  made(
    "Long Exposure",
    { orbit: 24, tilt: 14, far: 5.1, lens: 42 },
    { above: "#8a9cff", below: "#1d0a18", strength: 0.8 },
    [
      ["silk", "threads", "Silk", { many: "1 500", form: "shell", size: 1.05, long: 1.5, fine: 0.0055, colour: "#ff9d5c", colour2: "#4a2fff", rough: 0.32, glow: 0.12, spark: 0.7, hold: 0.62, drag: 0.6 }],
      ["core", "sphere", "Core", { size: 0.42, colour: "#f2f2f8", rough: 0.05 }],
      ["whirl", "vortex", "Whirl", { axis: [0.2, 1, 0.15], strength: 9, reach: 1.8 }],
      ["air2", "swirl", "Restless air", { strength: 4.5, detail: 1.5, speed: 0.35 }],
      ["wave", "burst", "Shockwave", { force: 3, speed: 7, reach: 1.2, wide: 0.3 }],
      ["key", "light", "Key light", { at: [3, 4, 2.5], colour: "#fff0de", strength: 4.5 }],
      ["rim", "light", "Rim light", { at: [-3.6, 1, -3], colour: "#5f7dff", strength: 7 }],
    ],
    [["Length", "silk", "long", 0.3, 4], ["Whirl", "whirl", "strength", -12, 16], ["Burst", "wave", "force", 0, 12], ["Glow", "silk", "glow", 0, 2], ["Orbit", CAMERA, "orbit"]],
  );
export const title = () =>
  made(
    "Title Sequence",
    { orbit: 12, tilt: 7, far: 7, lens: 37, aim: [0, 0.25, 0] },
    { above: "#8093c9", below: "#0b0a10", strength: 0.38, floor: "polished", level: -1.05, ground: "#15141a", beams: 0.36 },
    [
      ["name", "words", "Name", { text: "PHASE", size: 0.52, at: [0, -0.5, 0], apart: 0.07, moves: "falls when struck", weight: 1.4, bounce: 0.24, grip: 0.5, sounds: "metal", loud: 0.45, material: "matte", colour: "#efe9df", rough: 0.22 }],
      ["beads", "sphere", "Beads", { at: [0, 2.6, -0.1], size: 0.075, copies: 60, layout: "cloud", gap: 1.7, moves: "falls when struck", weight: 0.3, bounce: 0.62, grip: 0.3, sounds: "glass", loud: 0.5, colour: "#ff9a63", rough: 0.08 }],
      ["blast", "burst", "Blast", { at: [0, -0.7, 1.1], force: 5, speed: 7, reach: 1.8, wide: 0.4 }],
      ["drop", "burst", "Let go", { at: [0, 2.6, 0], force: 1.4, speed: 9, reach: 1.6, wide: 0.4 }],
      ["back", "rebuild", "Rebuild", { time: 0.9, also: "with every section" }],
      ["low", "shot", "Low", { orbit: -38, tilt: 3, far: 4.6, lens: 46, aim: [0.1, -0.2, 0] }],
      ["over", "shot", "From above", { orbit: 10, tilt: 50, far: 6.4, lens: 42, aim: [0, -0.8, 0] }],
      ["close", "shot", "Close", { orbit: 46, tilt: 9, far: 4, lens: 40, aim: [0.3, -0.7, 0.4], spin: 0.03 }],
      ["next", "cut", "Next shot", { time: 0 }],
      ["key", "light", "Window light", { at: [-3.4, 4.2, 3.4], colour: "#ffd9ae", strength: 6.5, through: "a window" }],
      ["rim", "light", "Rim light", { at: [4, 1.6, -3.4], colour: "#5b7cff", strength: 6 }],
    ],
    [["Blast", "blast", "force", 0, 14], ["Beams", AIR, "beams"], ["Roughness", "name", "rough"], ["Orbit", CAMERA, "orbit"]],
  );
/** Bars on a wall, as the pins of a pinball table. They are apart, so that any one of them can be moved. */
const pegs: Put[] = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row % 2 ? 4 : 3 }, (_, i): Put => {
    const x = (i - (row % 2 ? 1.5 : 1)) * 0.78,
      warm = ["#ffcf8a", "#ff9d6b", "#e8708f", "#9a7bff"][row];
    return [`peg${row}${i}`, "box", `Peg ${"ABCD"[row]}${i + 1}`, { at: [+x.toFixed(2), +(0.95 - row * 0.62).toFixed(2), 0], turn: [0, 0, 45], size: 0.1, stretch: [1, 1, 3.4], material: "metal", colour: warm, rough: 0.16, glow: 0.32 }];
  }),
);
export const gravity = () =>
  made(
    "Gravity Keys",
    { orbit: -13, tilt: 3, far: 5.4, lens: 38, aim: [0, 0.12, 0] },
    { above: "#a9b6ff", below: "#2a1224", strength: 0.9, floor: "polished", level: -1.5, ground: "#0b0a10", beams: 0.12 },
    [
      ["balls", "sphere", "Balls", { at: [0, 2.15, 0], size: 0.115, copies: 9, layout: "line", gap: 1.18, moves: "falls", falls: "starts over", deep: 3.48, weight: 0.6, bounce: 0.52, grip: 0.1, material: "metal", colour: "#f4f1ea", rough: 0.05 }],
      ...pegs,
      ["left", "box", "Left wall", { at: [-1.75, 0.2, 0], turn: [0, 0, 6], size: 1, stretch: [0.05, 2, 0.34], material: "matte", colour: "#2a2735", rough: 0.4 }],
      ["right", "box", "Right wall", { at: [1.75, 0.2, 0], turn: [0, 0, -6], size: 1, stretch: [0.05, 2, 0.34], material: "matte", colour: "#2a2735", rough: 0.4 }],
      ["fall", "gravity", "Gravity", { strength: 5.2 }],
      ["wave", "burst", "Shockwave", { at: [0, -0.9, 0.05], force: 3.4, speed: 8, reach: 1.7, wide: 0.4 }],
      ["back", "rebuild", "Start over", { time: 0.4 }],
      ["key", "light", "Key light", { at: [2.6, 4.6, 3.6], colour: "#ffe4c4", strength: 7 }],
      ["rim", "light", "Rim light", { at: [-3.4, 1.6, -2.4], colour: "#6f84ff", strength: 9 }],
      ["warm", "light", "Warm light", { at: [3.2, -0.6, -2.2], colour: "#ff6a8a", strength: 6 }],
    ],
    [["Gravity", "fall", "strength", 0.5, 14], ["Bounce", "balls", "bounce", 0, 0.95], ["Shockwave", "wave", "force", 0, 12], ["Orbit", CAMERA, "orbit"]],
  );
export const mycelium = () =>
  made(
    "Living Mycelium",
    { orbit: 22, tilt: 9, far: 4.6, lens: 40, aim: [0, 0.05, 0] },
    { above: "#7f95d8", below: "#1a0c10", strength: 0.62, floor: "soft", level: -1.25, ground: "#120f12", beams: 0.16 },
    [
      ["lure", "sphere", "Lure", { at: [0.9, 0.6, 0.3], size: 0.075, material: "glow", colour: "#ffb070", glow: 3.2 }],
      ["threads", "growth", "Mycelium", { at: [-0.5, -0.5, 0], size: 1.75, to: "lure", want: 0.34, speed: 0.5, stems: 9, branch: 3.4, wander: 0.95, lives: 14, thick: 0.02, knotty: 0.75, material: "matte", colour: "#e6d6bd", colour2: "#ff8a4a", rough: 0.42, spark: 1.6 }],
      ["spores", "spores", "Spores", { amount: 18, force: 1.7, life: 1.9 }],
      ["air2", "swirl", "Restless air", { strength: 0.8, detail: 1.6, speed: 0.3 }],
      ["key", "light", "Key light", { at: [2.4, 4.6, 2.6], colour: "#ffe3c2", strength: 6.5 }],
      ["rim", "light", "Rim light", { at: [-3.6, 1.4, -3], colour: "#5f86ff", strength: 8 }],
    ],
    [["Lure x", "lure", "at.0", -1.5, 1.5], ["Lure y", "lure", "at.1", -1, 1.4], ["Speed", "threads", "speed", 0, 2], ["Wither", "threads", "lives", 3, 40], ["Orbit", CAMERA, "orbit"]],
  );
export const division = () =>
  made(
    "Cell Division",
    { orbit: 16, tilt: 17, far: 5, lens: 38, aim: [0, -0.2, 0] },
    { above: "#ffb3cf", below: "#1a1238", strength: 0.8, floor: "polished", level: -1.12, ground: "#0c0a14" },
    [
      ["cells", "cells", "Cells", { size: 1.02, most: 56, speed: 0.2, hold: 0.55, stick: 0.5, material: "glass", colour: "#ff6f8f", colour2: "#6d5bff", rough: 0.06, glow: 0.7, spark: 1.8 }],
      ["coat", "pattern", "Coat", { form: "coral", speed: 0.8, colour: "#180c22", colour2: "#ff9d7a" }],
      ["dish", "torus", "Dish", { at: [0, -0.86, 0], turn: [90, 0, 0], size: 1.45, stretch: [1, 1, 0.55], material: "matte", colour: "#c9b8d8", rough: 0.25, skin: "living pattern" }],
      ["wave", "burst", "Shockwave", { at: [0, -0.7, 0], force: 3.4, speed: 6, reach: 1.4, wide: 0.35 }],
      ["key", "light", "Key light", { at: [2.6, 4.2, 2], colour: "#fff0e2", strength: 5 }],
      ["rim", "light", "Rim light", { at: [-3.4, 1, -2.8], colour: "#ff5f9c", strength: 7 }],
      ["cold", "light", "Cold light", { at: [3.4, 0.2, -3], colour: "#5b7cff", strength: 7 }],
    ],
    [["Growth", "cells", "speed", 0, 1.5], ["Gather", "cells", "hold", 0, 1], ["Shockwave", "wave", "force", 0, 10], ["Orbit", CAMERA, "orbit"]],
  );
export const second = () =>
  made(
    "Second Skin",
    { orbit: 24, tilt: 7, far: 4.7, lens: 36, aim: [0, 0.02, 0] },
    { above: "#7f9cff", below: "#230b1c", strength: 0.62, floor: "polished", level: -1.28, ground: "#08080c", beams: 0.1 },
    [
      ["being", "sphere", "Being", { size: 0.92, spin: 0.06, material: "matte", colour: "#141c2b", rough: 0.2, oil: 0.62, rim: 0.12, rimc: "#6cffd2", relief: "scales", depth: 0.24, fine: 1, flow: 0.16 }],
      ["halo", "torus", "Halo", { size: 1.55, turn: [78, 0, 14], stretch: [1, 1, 0.12], material: "metal", colour: "#d7dbe8", rough: 0.2, brush: 0.9 }],
      ["flash", "flash", "Flash", { on: "being", what: "a shining rim", force: 2.6, time: 0.4 }],
      ["swell", "flash", "Swell", { on: "being", what: "its surface", force: 1, time: 0.5 }],
      ["key", "light", "Key light", { at: [2.6, 3.8, 2.8], colour: "#ffe9d6", strength: 5.5 }],
      ["rim", "light", "Rim light", { at: [-3.4, 1, -3], colour: "#ff5fa0", strength: 9 }],
      ["cold", "light", "Cold light", { at: [3.6, -0.2, -2.6], colour: "#4f7dff", strength: 7 }],
    ],
    [["Surface", "being", "depth"], ["Fineness", "being", "fine", 0.4, 3], ["Oil", "being", "oil"], ["Rim", "being", "rim", 0, 3], ["Orbit", CAMERA, "orbit"]],
  );
export const softly = () =>
  made(
    "Soft Body",
    { orbit: 18, tilt: 9, far: 5.6, lens: 36, aim: [0, -0.05, 0] },
    { above: "#ffd2dc", below: "#3b1a4a", strength: 0.75, floor: "polished", level: -1.35, ground: "#1a0f1c", sky: "clouds", contact: 0.6 },
    [
      ["body", "sphere", "Body", { size: 1, spin: 0.05, material: "matte", colour: "#ff8f9e", rough: 0.2, wax: 0.55, fuzz: 0.15, rim: 0.1, rimc: "#ffd9a8", relief: "soft lumps", depth: 0.45, fine: 0.9, flow: 0.16 }],
      ["stones", "box", "Pebbles", { at: [0, 3.1, 0], size: 0.17, stretch: [1.25, 0.8, 1], round: 0.95, copies: 14, layout: "ring", gap: 0.62, material: "metal", colour: "#e9d9ff", rough: 0.12, moves: "falls", bounce: 0.35, grip: 0.4, falls: "starts over", deep: 5, sounds: "wood", loud: 0.3 }],
      ["weight", "gravity", "Gravity", { strength: 5 }],
      ["near", "pull", "Keeps them near", { at: [0, -1.2, 0], strength: 1.2, reach: 4 }],
      ["swell", "flash", "Swell", { on: "body", what: "its surface", force: 0.7, time: 0.6 }],
      ["key", "light", "Key light", { at: [2.4, 4, 2.6], colour: "#fff0dc", strength: 5.5 }],
      ["rim", "light", "Rim light", { at: [-3.2, 1.2, -3], colour: "#8f7bff", strength: 9 }],
      ["warm", "light", "Warm light", { at: [3.4, -0.4, -2.4], colour: "#ff9a5c", strength: 6 }],
    ],
    [["Shape", "body", "depth"], ["Fineness", "body", "fine", 0.4, 2.5], ["Round", "stones", "round", 0, 1], ["Orbit", CAMERA, "orbit"]],
  );
/** A short film in two scenes, for a song of sixteen cycles and eight. */
export const eclipse = () => {
  const w = made(
    "Eclipse",
    { orbit: 28, tilt: 9, far: 9, lens: 34, aim: [0, 0, 0] },
    { above: "#5c6fc4", below: "#0a0710", strength: 0.12, floor: "polished", level: -1.7, ground: "#07070a", beams: 0.25 },
    [
      ["moon", "sphere", "Moon", { size: 0.82, spin: 0.04, material: "matte", colour: "#8c8a92", rough: 0.55, relief: "stone", depth: 0.2, fine: 1.4, rimc: "#ffd9b0" }],
      ["ash", "dust", "Ash", { size: 1.5, form: "sheet", amount: "36 000", grain: 0.011, colour: "#d9d3cc", colour2: "#ff9c5a", spark: 2.4, hold: 0.06, drag: 0.7 }],
      ["ring", "torus", "Ring", { size: 1.9, turn: [82, 0, 8], stretch: [1, 1, 0.08], material: "metal", colour: "#efe6da", rough: 0.16, brush: 0.7 }],
      ["weight", "gravity", "Gravity", { strength: 2.5 }],
      ["core", "pull", "Pull", { strength: 6, reach: 3 }],
      ["whirl", "vortex", "Whirl", { strength: 0, reach: 3.5 }],
      ["blast", "burst", "Blast", { force: 9, reach: 5, speed: 6 }],
      ["sun", "light", "Sun", { at: [-2.5, 2.2, -4], colour: "#ff7a3c", strength: 1.5 }],
      ["near", "shot", "Close", { orbit: -34, tilt: 4, far: 2.7, lens: 38, aim: [0, 0.1, 0] }],
      ["low", "shot", "From below", { orbit: 64, tilt: -7, far: 5.4, lens: 46, aim: [0, 0.35, 0] }],
    ],
    [["Pull", "core", "strength", -8, 16], ["Rim", "moon", "rim", 0, 4], ["Orbit", CAMERA, "orbit"]],
  );
  const lane = (thing: string, key: string, ...keys: [number, any, string?][]) => ({ thing, key, keys: keys.map(([at, v, ease = "soft"]) => ({ at, v, ease })) });
  w.director = {
    parts: [
      {
        loop: 0,
        lanes: [
          lane(CAMERA, SHOT, [0, CAMERA], [3, CAMERA], [5, "near"], [8, "low", "jump"], [12, "low"], [14, CAMERA]),
          lane(AIR, "strength", [0, 0.06], [4, 0.12], [8, 0.5], [12, 0.7], [15.5, 1.5, "slow start"]),
          lane("weight", "strength", [0, 2.5], [4, 2.5], [5, -0.6], [12, -0.6], [12.5, 7]),
          lane("core", "strength", [0, 6], [4, 6], [8, 3], [12, 9]),
          lane("whirl", "strength", [0, 0], [8, 0], [8.5, 7, "slow end"], [12, 5], [13, 0]),
          lane("blast", STRIKE, [8, 1.4], [12, 0.8]),
          lane("sun", "colour", [0, "#ff5a28"], [8, "#ff9a5c"], [12, "#ffffff"]),
          lane("sun", "strength", [0, 1.2], [4, 3], [8, 9, "slow end"], [12, 11]),
          lane("ring", SHOWN, [0, 0, "jump"], [8, 1, "jump"]),
        ],
      },
      {
        loop: 4,
        lanes: [
          lane(CAMERA, SHOT, [0, "low"], [2, "near", "jump"]),
          lane(AIR, "strength", [0, 1.5], [1, 0.9]),
          lane("sun", "colour", [0, "#ffffff"]),
          lane("sun", "strength", [0, 12], [3.9, 6]),
          lane("whirl", "strength", [0, 3]),
          lane("blast", STRIKE, [0, 1], [2, 0.6]),
        ],
      },
    ],
  };
  return w;
};
/** One ball, and a chain of steps that makes a sculpture of it. */
export const urchin = () => {
  const w = made(
    "Urchin",
    { orbit: 26, tilt: 17, far: 6.1, lens: 36, aim: [0, 0, 0] },
    { above: "#a9bdff", below: "#2a1022", strength: 0.85, floor: "polished", level: -1.9, ground: "#08080b" },
    [
      ["form", "sphere", "Form", { size: 0.72, material: "matte", colour: "#0d0b12", rough: 0.35, rim: 0.25, rimc: "#ff5c6e" }],
      ["spines", "sphere", "Spines", { size: 0.3, stretch: [0.055, 1, 0.055], copies: 400, layout: "skin", on: "form", spin: 0, material: "metal", colour: "#e9e7f2", rough: 0.12 }],
      ["key", "light", "Key light", { at: [2.5, 4.2, 2.8], colour: "#fff0e0", strength: 5 }],
      ["rim", "light", "Rim light", { at: [-3.6, 0.8, -2.8], colour: "#ff5c8a", strength: 9 }],
      ["cold", "light", "Cold light", { at: [3.4, -0.4, -3], colour: "#4f8cff", strength: 7 }],
    ],
    [],
  );
  const step = (type: string, values: Record<string, any>) => {
    const next = modded(w, "spines", type)!,
      t = find(next, "spines")!,
      id = t.chain!.at(-1)!.id;
    for (const [k, v] of Object.entries(values)) t.values[id + "_" + k] = v;
    w.things = next.things;
  };
  step("scatter", { far: 0.02, turn: 9, size: 0.45, seed: 4 });
  step("repeat", { times: 9, form: "ball", far: 0.07, size: 0.8 });
  step("hear", { hears: "kick", what: "taller", amount: 1.6, order: "by chance", later: 0.35 });
  step("hear", { hears: "treble", what: "outwards", amount: 0.5, order: "by chance", later: 0.6 });
  step("drift", { far: 0.05, fine: 1.3, speed: 0.14 });
  step("tint", { colour: "#ff3d5e", order: "by height", reach: 1.3, amount: 0.95 });
  w.params = [];
  return [["Reach", "m3_amount", 0, 3], ["Drift", "m5_far", 0, 0.6], ["Second colour", "m6_amount", 0, 1]].reduce((at, [label, key, min, max]) => {
    const next = bound(at, "spines", key as string)!,
      p = next.params.at(-1)!;
    return { ...next, params: [...next.params.slice(0, -1), { ...p, label: label as string, min: min as number, max: max as number }] };
  }, w);
};
/** Things that move each other: a sheet that carries balls, and a lantern that swings on its rope and lights them. */
export const trampoline = () =>
  made(
    "Trampoline",
    { orbit: 24, tilt: 19, far: 6.4, lens: 38, aim: [0, 0.25, 0] },
    { above: "#6f7fd8", below: "#2b0f1e", strength: 0.34, floor: "polished", level: -1.6, ground: "#08080c", beams: 0.07 },
    [
      ["glow", "light", "Lantern light", { rides: "lantern", at: [0, 0, 0], colour: "#ffb37a", strength: 8 }],
      ["sheet", "skin", "Drumhead", { at: [0, -0.55, 0], turn: [90, 0, 0], wide: 3.6, high: 2.7, tight: 0.62, drag: 0.7, carry: 1, force: 4.5, spread: 0.7, material: "metal", colour: "#c9a06a", rough: 0.2, oil: 0.35, brush: 0.2 }],
      ["balls", "sphere", "Balls", { at: [0, 1.5, 0], size: 0.15, copies: 9, layout: "cloud", gap: 2.6, moves: "falls", falls: "starts over", deep: 3.6, weight: 1, bounce: 0.5, grip: 0.2, material: "metal", colour: "#f3f0f6", rough: 0.05 }],
      ["lantern", "sphere", "Lantern", { at: [1.15, 1.35, 0.35], size: 0.16, moves: "falls", weight: 2.4, bounce: 0.3, material: "glow", colour: "#ffc48c", glow: 1.6 }],
      ["rope", "tie", "Rope", { on: "lantern", at: [0, 2.5, 0], as: "a rope", fine: 0.011, material: "matte", colour: "#d8c7b2" }],
      ["fall", "gravity", "Gravity", { strength: 6 }],
      ["home", "pull", "Keeps them there", { at: [0, 0.4, 0], strength: 1.6, reach: 2.6 }],
      ["push", "burst", "Push", { at: [1.6, 0.6, 0.9], force: 3, speed: 7, reach: 2.2, wide: 0.5 }],
      ["rim", "light", "Rim light", { at: [-3.6, 1.4, -3], colour: "#5f7bff", strength: 9 }],
      ["warm", "light", "Warm light", { at: [3.4, 0.2, -3], colour: "#ff4f86", strength: 7 }],
      ["side", "shot", "From the side", { orbit: 78, tilt: 3, far: 4.6, lens: 40, aim: [0, 0.1, 0] }],
      ["cut", "cut", "Next shot", { time: 1.6 }],
    ],
    [["Throw", "sheet", "force", 0, 12], ["Tight", "sheet", "tight"], ["Gravity", "fall", "strength", 0.5, 14], ["Orbit", CAMERA, "orbit"]],
  );
/** A sea at sunset. What falls in it floats, and every ring is seen on the bottom as well. */
export const tide = () =>
  made(
    "Tide",
    { orbit: 14, tilt: 9, far: 6.6, lens: 40, aim: [0, 0.1, 0] },
    { sky: "sunset", above: "#5a78d8", below: "#5a2347", strength: 0.95, back: "the sky", contact: 0.5, floor: "soft", level: -2.4, ground: "#c9a27c" },
    [
      ["sea", "water", "Sea", { at: [0, -0.7, 0], size: 4.5, swell: 0.3, ruffle: 0.3, run: 1.9, drag: 0.45, hitx: 0, hitz: -0.15, force: 6, spread: 0.32, colour: "#0c4a5c", clear: 0.62 }],
      ["moon", "sphere", "Chrome", { at: [0.1, 0.35, -0.2], size: 0.62, moves: "falls", weight: 1.05, bounce: 0.2, material: "metal", colour: "#f1edf0", rough: 0.03 }],
      ["ring", "torus", "Ring", { at: [-1.75, 0.5, -0.5], turn: [70, 0, 12], size: 0.6, moves: "falls", weight: 0.8, bounce: 0.2, material: "matte", colour: "#ff6a3d", rough: 0.28 }],
      ["crates", "box", "Blocks", { at: [1.75, 0.5, -0.3], turn: [12, 24, 8], size: 0.24, copies: 3, layout: "cloud", gap: 2.6, moves: "falls", weight: 0.75, bounce: 0.15, material: "matte", colour: "#f2dcc0", rough: 0.45 }],
      ["rain", "sphere", "Beads", { at: [0, 2.7, 0.3], size: 0.085, copies: 12, layout: "cloud", gap: 5.4, moves: "falls", falls: "starts over", deep: 4.6, weight: 3.2, bounce: 0.2, grip: 0.1, material: "metal", colour: "#ffd9a8", rough: 0.08 }],
      ["fall", "gravity", "Gravity", { strength: 5 }],
      ["home", "pull", "Keeps them there", { at: [0, -0.7, 0], strength: 0.9, reach: 4 }],
      ["key", "light", "Sun", { at: [-3.6, 0.75, -7.5], colour: "#ffa45e", strength: 9 }],
      ["fill", "light", "Soft light", { at: [3.4, 3.4, 4], colour: "#b9c8ff", strength: 2.6 }],
    ],
    [["Kick", "sea", "force", 0, 16], ["Swell", "sea", "swell"], ["Clear", "sea", "clear"], ["Orbit", CAMERA, "orbit"]],
  );
/** Lanterns on dark water that lights up where it is stirred, under northern lights. */
export const lanterns = () =>
  made(
    "Night Water",
    { orbit: -18, tilt: 11, far: 6.4, lens: 46, aim: [0, 0.35, 0] },
    { sky: "northern lights", above: "#3dffb0", below: "#6a48ff", strength: 0.9, back: "the sky", contact: 0.4 },
    [
      ["sea", "water", "Sea", { at: [0, -0.6, 0], size: 4.5, swell: 0.18, ruffle: 0.14, run: 1.5, drag: 0.4, force: 6, spread: 0.3, colour: "#04141d", clear: 0.35, glow: 1.4, colour2: "#38e8ff" }],
      ["lanterns", "box", "Lanterns", { at: [0, 0.1, -0.2], size: 0.17, stretch: [1, 1.25, 1], copies: 11, layout: "cloud", gap: 6, moves: "falls", weight: 0.7, bounce: 0.1, material: "glow", colour: "#ff7420", glow: 0.25 }],
      ["name", "words", "Word", { text: "DRIFT", at: [0, 0.2, -1.5], size: 0.5, apart: 0.16, moves: "falls", weight: 0.62, bounce: 0.1, material: "metal", colour: "#e8f0ff", rough: 0.08 }],
      ["fall", "gravity", "Gravity", { strength: 5 }],
      ["home", "pull", "Keeps them there", { at: [0, -0.6, -0.4], strength: 0.22, reach: 5 }],
      ["apart", "pull", "Keeps them apart", { at: [0, -0.6, -0.2], strength: -0.9, reach: 1.2 }],
      ["round", "vortex", "Slow current", { at: [0, -0.6, -0.4], strength: 0.3, reach: 4 }],
      ["key", "light", "Moon", { at: [4, 4.2, -6], colour: "#cfe0ff", strength: 4 }],
      ["warm", "light", "Lantern light", { at: [0, 0.4, 0.4], colour: "#ff8a3d", strength: 2.4 }],
    ],
    [["Kick", "sea", "force", 0, 16], ["Shine", "sea", "glow", 0, 4], ["Swell", "sea", "swell"], ["Orbit", CAMERA, "orbit"]],
  );
/** Three lights that float round each other. One knob sets how far apart, on every arm at once. */
export function garden(): World {
  let w = made(
    "Night Garden",
    { orbit: 0, tilt: 33, far: 8.6, lens: 42, aim: [0, 0.1, 0] },
    { sky: "northern lights", above: "#28507a", below: "#160b22", strength: 0.45, back: "the sky", contact: 0.6 },
    [
      ["pond", "water", "Pond", { at: [0, -1.05, 0], size: 6.5, swell: 0.1, ruffle: 0.1, run: 1.2, drag: 0.5, force: 3, spread: 0.3, colour: "#03101a", clear: 0.3, glow: 1.5, colour2: "#7fd8ff" }],
      ["turn", "group", "Slow turn", { spin: 0.045 }],
      ["arm1", "group", "Arm of the bell", { turn: [0, -160, 0], group: "turn" }],
      ["arm2", "group", "Arm of the bass", { turn: [0, 80, 0], group: "turn" }],
      ["arm3", "group", "Arm of the dust", { turn: [0, -40, 0], group: "turn" }],
      ["bell", "sphere", "Bell", { at: [0, 0.35, 0.95], size: 0.42, group: "arm1", material: "glow", colour: "#ffb02e", glow: 0.7, rim: 1.6, rimc: "#fff1c9", relief: "soft lumps", depth: 0.12, flow: 0.3 }],
      ["bass", "sphere", "Bass", { at: [0, -0.15, 0.95], size: 0.62, group: "arm2", material: "metal", colour: "#57a0ff", rough: 0.16, glow: 0.5, rim: 1.4, rimc: "#9fd0ff", relief: "folds", depth: 0.22, flow: 0.2 }],
      ["dust", "dust", "Dust", { at: [0, 0.25, 0.95], size: 0.75, group: "arm3", amount: "36 000", form: "ball", grain: 0.011, colour: "#ff5d8f", colour2: "#ffd0e0", spark: 2.2, hold: 0.32, drag: 1.2 }],
      ["stir", "swirl", "Night air", { strength: 0.8, detail: 1.6, speed: 0.3 }],
      ["moon", "light", "Moon", { at: [-4, 5, -4], colour: "#bcd4ff", strength: 2.6 }],
      ["warm", "light", "Warm light", { at: [3, 3.5, 4], colour: "#ffd9a8", strength: 1.4 }],
    ],
    [["Daylight", AIR, "strength", 0.1, 3], ["Ring", "pond", "force", 0, 14], ["Bell glow", "bell", "glow", 0, 5], ["Bass glow", "bass", "glow", 0, 4]],
  );
  w = bound(w, "bell", "at.2")!;
  const p = w.params.at(-1)!;
  w = { ...w, params: [...w.params.slice(0, -1), { ...p, key: "spread", label: "Spread", min: 0.3, max: 4 }], things: w.things.map((t) => (t.id === "bell" ? { ...t, bound: { ...t.bound, "at.2": "spread" } } : t)) };
  return bound(bound(w, "bass", "at.2", "spread")!, "dust", "at.2", "spread")!;
}
export type Start = { name: string; blurb: string; make: () => World };
export const starts: Start[] = [
  { name: "Empty", blurb: "A camera, a sky and one light", make: empty },
  { name: "Gravity Keys", blurb: "Balls that fall between pegs. Patch what lands into an instrument, and move a peg to change the tune", make: gravity },
  { name: "Tide", blurb: "A sea at sunset. Things float in it, beads fall in it, and every ring is seen on the bottom", make: tide },
  { name: "Night Garden", blurb: "Three lights over dark water, on arms that one knob makes longer", make: garden },
  { name: "Night Water", blurb: "Lanterns and a word on dark water that lights up where it is stirred, under northern lights", make: lanterns },
  { name: "Living Mycelium", blurb: "Threads that grow towards a light, branch and wither. Spores begin again elsewhere", make: mycelium },
  { name: "Cell Division", blurb: "One cell that becomes many, in a dish with a coat that lives", make: division },
  { name: "Soft Body", blurb: "A body without one edge, shaped by the bass, with round pebbles falling around it", make: softly },
  { name: "Second Skin", blurb: "A being whose skin rises with the bass, and whose rim lights up when it is struck", make: second },
  { name: "Eclipse", blurb: "A short film: a dark moon, a burst, a ring. Open Director to see what happens when", make: eclipse },
  { name: "Urchin", blurb: "One ball that a chain of steps makes into thousands. Every one hears the music", make: urchin },
  { name: "Trampoline", blurb: "A drumhead that throws balls in the air, under a lantern on a rope", make: trampoline },
  { name: "Magnetic Dust", blurb: "A metal cloud held by an invisible pull. Strikes send waves through it.", make: () => magnetic() },
  { name: "Resonant Skin", blurb: "A sheet of copper that rings like a drumhead, and a bubble that wobbles", make: resonant },
  { name: "Collapse", blurb: "A tower that falls when it is struck, and builds itself again", make: collapse },
  { name: "Chrome Passage", blurb: "A polished tunnel without end, to travel through in time with the music", make: passage },
  { name: "Liquid Chrome", blurb: "Liquid metal that a strike tears apart, and that melts together again", make: chrome },
  { name: "Long Exposure", blurb: "Thousands of threads that remember where the air has carried them", make: exposure },
  { name: "Title Sequence", blurb: "Your own words in light from a window. They fall, and are heard when they land", make: title },
];
