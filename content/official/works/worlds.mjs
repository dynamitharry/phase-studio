// D5. Five worlds. Each has something to turn, something to strike and something to find out by touching.
// All of them come with quality on "auto", which makes them simpler when the computer cannot keep up. Low is the light mode.
import { world } from "../kit.mjs";

const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "world", group: "D5", name, version: "1.0", ...more, make });
export const LIGHT = " For a slower computer or a phone, open World Lab and set quality to low: the shapes and the light stay, with fewer grains and simpler shadows.";

export default [
  work("bellbuoy", "Bell Buoy", {
    purpose: "Stand on the sea at night and make weather.",
    about: "A red mine with lamps for thorns, three crates that somebody lost, and black water. Everything floats on the same waves.",
    how: "Storm raises the sea, and the crates begin to knock against the buoy. Connect a drum to Sea and every strike throws a stone in the water, as large as Stone says. Weight decides how deep the buoy lies: at the top it goes under and its lamps light the water from below. Lamp is the only warm light there is." + LIGHT,
    finds: "With Weight at the top the buoy sinks and lights the sea from underneath. Crates that knock are heard.",
    controls: ["Storm", "Lamp", "Fog", "Around", "Stone", "Weight", "Strike the sea"], tags: ["sea", "night", "physics", "calm"], shot: { after: 7 },
    make: () => world("Bell Buoy", { orbit: 24, tilt: 8, far: 6.2, lens: 38, aim: [0, 0.35, 0] }, { sky: "stars", back: "the sky", above: "#1c2f5e", below: "#03060c", strength: 1.3, fog: 0.1, beams: 0.06 }, [
      ["sea", "water", "Sea", { at: [0, -0.5, 0], size: 7, swell: 0.4, ruffle: 0.45, colour: "#062a35", colour2: "#6fe3ff", clear: 0.35, force: 7, spread: 0.3, carry: 1.2 }],
      ["hull", "sphere", "Buoy", { at: [0, -0.1, 0], size: 0.62, stretch: [1, 0.72, 1], moves: "falls", weight: 1.1, material: "matte", colour: "#e2331f", rough: 0.35, wax: 0.4, sounds: "metal", loud: 0.3 }],
      ["thorns", "sphere", "Lamps", { size: 0.055, copies: 26, layout: "skin", on: "hull", material: "glow", colour: "#ffce7a", glow: 4 }], ["band", "torus", "Band", { at: [0, 0.02, 0], size: 0.62, turn: [90, 0, 0], stretch: [1, 1, 0.4], on: "hull", material: "metal", colour: "#2b2320" }],
      ...[[1.75, -0.5, 0.32, "#b98a4e"], [-1.5, 0.7, 0.26, "#d9b36c"], [0.95, 1.35, 0.22, "#8f6237"]].map(([x, z, size, colour], i) => ["crate" + (i + 1), "box", "Crate " + (i + 1), { at: [x, 0.2, z], size, round: 0.08, turn: [0, 20 + i * 37, 0], moves: "falls", weight: 0.9, material: "matte", colour, relief: "ridges", fine: 2.4, depth: 0.35, sounds: "wood", loud: 0.35 }]),
      ["moon", "light", "Moon", { at: [-5, 4, -4], colour: "#9fc0ff", strength: 7 }], ["lamp", "light", "Lamp", { at: [0, 0.9, 0.5], colour: "#ffb657", strength: 4, rides: "hull" }],
      ["pulls", "gravity", "Gravity", { strength: 9.8 }],
    ], [["Storm", "sea", "swell", 0.05, 1], ["Storm", "sea", "ruffle"], ["Lamp", "lamp", "strength", 0, 12], ["Lamp", "thorns", "glow"], ["Fog", "air", "fog", 0, 0.8], ["Around", "camera", "orbit"], ["Stone", "sea", "force", 0, 20], ["Weight", "hull", "weight", 0.4, 3]]),
  }),
  work("rootcellar", "Root Cellar", {
    purpose: "Grow something in the dark that you may regret.",
    about: "Three pale roots on an earth floor, and threads that find their way between them. What you do to them they remember, for about half a minute.",
    how: "Appetite is how fast the threads grow, and Wander how lost they get. A strike makes a new branch, and another strike shakes out spores that may root somewhere else. With Appetite at zero everything stands still. Rot loosens the skin of the large root and lets the threads glow." + LIGHT,
    finds: "Stop feeding it, and what is left withers in half a minute. A strike on Spores then begins it again somewhere else.",
    controls: ["Appetite", "Wander", "Rot", "Around", "New branch", "Spores"], tags: ["growth", "dark", "organic", "slow"], shot: { after: 14 },
    make: () => world("Root Cellar", { orbit: -28, tilt: 14, far: 4.6, lens: 40, aim: [0, 0.05, 0] }, { above: "#4b3a2a", below: "#0a0503", strength: 0.35, floor: "soft", level: -0.95, ground: "#1a0f09", fog: 0.12, beams: 0.22, contact: 0.7 }, [
      ["root", "sphere", "Root", { at: [0, -0.45, 0], size: 0.62, stretch: [0.8, 1.15, 0.8], material: "matte", colour: "#d9b38c", rough: 0.6, relief: "folds", depth: 0.55, fine: 1.3, wax: 0.7 }],
      ["twin", "sphere", "Small roots", { at: [0.2, -0.68, 0.35], size: 0.27, stretch: [1, 0.8, 1], copies: 4, layout: "ring", gap: 1.1, material: "matte", colour: "#b56a5a", relief: "soft lumps", depth: 0.6, wax: 0.8 }],
      ["mould", "growth", "Threads", { at: [0, 0, 0], size: 1.9, to: "root", want: 0.35, speed: 1.1, stems: 14, branch: 2.6, wander: 0.7, flat: 0.15, lives: 30, thick: 0.02, knotty: 0.6, colour: "#f3ead2", colour2: "#ff6a3d", spark: 2.6, glow: 0.15 }],
      ["spore", "spores", "Spores", { amount: 26, force: 2.4, life: 3.5 }],
      ["bulb", "pull", "Warm place", { at: [0.5, 0.9, 0.2], strength: 3, reach: 3 }],
      ["hatch", "light", "Hatch", { at: [1.4, 4.2, 1.2], colour: "#ffe0ae", strength: 6, through: "blinds" }], ["ember", "light", "Ember", { at: [-2.6, -0.3, -1.6], colour: "#ff4a1f", strength: 6 }],
    ], [["Appetite", "mould", "speed", 0, 3], ["Wander", "mould", "wander", 0, 2], ["Rot", "root", "depth", 0.1, 1], ["Rot", "mould", "glow"], ["Around", "camera", "orbit"]]),
  }),
  work("softriot", "Soft Riot", {
    purpose: "Build a wall. Knock it down. Again.",
    about: "Eighty pillows of paint-coloured clay, and one word that will not lie down. A strike throws everything into the air, and another puts it back as if nothing had happened.",
    how: "Connect a kick to Blast and a slow rhythm to Rebuild. Force is how angry it is, Gravity can be turned until things fall up. Oil gives the clay a skin that shines like petrol." + LIGHT,
    finds: "With Gravity below zero the wall leaves upwards, and only Rebuild can fetch it. The word is heavier than it looks.",
    controls: ["Force", "Gravity", "Oil", "Around", "Strike the blast", "Strike the rebuild"], tags: ["physics", "bright", "words", "loud"], shot: { after: 1.2 },
    make: () => world("Soft Riot", { orbit: 22, spin: 0.06, tilt: 9, far: 8.4, lens: 38, aim: [0, 0.95, 0] }, { above: "#fff1de", below: "#ff8f70", strength: 1, back: "the sky", floor: "soft", level: -1.3, ground: "#ffb59a", contact: 0.6 }, [
      ["wall", "box", "Blocks", { at: [0, 0.35, 0], turn: [90, 0, 0], size: 0.23, stretch: [1.2, 1, 1], round: 0.7, copies: 80, layout: "grid", gap: 0.58, moves: "falls when struck", weight: 0.7, bounce: 0.35, material: "matte", colour: "#ff3b6b", rough: 0.45, wax: 0.5, sounds: "a drum", loud: 0.25, falls: "stays there" }, [["tint", { colour: "#ffcf33", order: "by chance", amount: 1, seed: 7 }]]],
      ["word", "words", "Word", { text: "AGAIN", at: [-0.3, 2.75, 0], size: 0.5, material: "matte", colour: "#2436c9", rough: 0.25, moves: "falls when struck", weight: 5, bounce: 0.1 }],
      ["weight", "gravity", "Gravity", { strength: 7 }], ["blast", "burst", "Blast", { at: [0, -1.1, 0.2], force: 8, reach: 4, speed: 9 }], ["back", "rebuild", "Rebuild", { time: 0.7 }],
      ["sun", "light", "Sun", { at: [3, 6, 4], colour: "#fff3df", strength: 5 }], ["side", "light", "Side", { at: [-5, 1.5, 1], colour: "#5b7bff", strength: 4 }],
    ], [["Force", "blast", "force", 0, 20], ["Gravity", "weight", "strength", -4, 16], ["Oil", "wall", "oil", 0, 1], ["Around", "camera", "orbit"]]),
  }),
  work("lamproom", "Lamp Room", {
    purpose: "Dust that wants to be near the light.",
    about: "One lamp, blinds in front of the window, and thirty thousand grains that fly like insects. When they are frightened they draw threads after them.",
    how: "Hunger pulls the swarm to the lamp, Panic sends it round, and a strike scatters all of it at once. Turn Hunger below zero and the lamp becomes something to flee from." + LIGHT,
    finds: "With Hunger at its lowest there is a hole the shape of a ball round the lamp. With Wick out, only the street comes in through the blinds.",
    controls: ["Hunger", "Panic", "Wick", "Around", "Strike the swarm"], tags: ["dust", "swarm", "light", "night"], shot: { after: 6 },
    make: () => world("Lamp Room", { orbit: 14, tilt: 6, far: 5.4, lens: 42, aim: [0, 0, 0] }, { above: "#2b2140", below: "#090410", strength: 0.35, floor: "polished", level: -1.7, ground: "#0c0713", beams: 0.16, fog: 0 }, [
      ["bulb", "sphere", "Lamp", { size: 0.24, material: "glow", colour: "#ffd48a", glow: 3 }], ["shade", "torus", "Ring", { size: 0.62, turn: [68, 0, 14], stretch: [1, 1, 0.22], material: "metal", colour: "#c98b4b", rough: 0.2, brush: 0.6, spin: 0.15 }], ["cord", "tie", "Cord", { at: [0, 3.2, 0], on: "bulb", as: "a rope", how: "each by itself", fine: 0.018, colour: "#1c1420", material: "matte" }],
      ["swarm", "dust", "Swarm", { size: 1.5, amount: "36 000", form: "shell", grain: 0.011, colour: "#ffb56b", colour2: "#8a5bff", spark: 2.6, hold: 0.25, drag: 1 }], ["flight", "threads", "Flight", { size: 1.3, many: "500", form: "ball", long: 1.8, fine: 0.005, colour: "#ffe7c2", colour2: "#ff4f7b", glow: 0.6, hold: 0.3, drag: 1 }],
      ["hunger", "pull", "Hunger", { strength: 5, reach: 2.8 }], ["panic", "vortex", "Panic", { strength: 5, reach: 2.4, axis: [0.25, 1, 0.1] }], ["air1", "swirl", "Draught", { strength: 1.6, detail: 1.1, speed: 0.5 }], ["fright", "burst", "Scatter", { force: 3.5, reach: 3, speed: 6 }],
      ["street", "light", "Window", { at: [3.6, 2.4, 2.2], colour: "#6f8cff", strength: 2.6, through: "blinds" }], ["warm", "light", "Lamp light", { at: [0, 0.1, 0.4], colour: "#ffb55e", strength: 5 }],
    ], [["Hunger", "hunger", "strength", -8, 16], ["Panic", "panic", "strength", 0, 16], ["Wick", "warm", "strength", 0, 12], ["Wick", "bulb", "glow"], ["Around", "camera", "orbit"]]),
  }),
  work("ribwalk", "Rib Walk", {
    purpose: "Walk down the throat of something kind.",
    about: "Endless ribs, wet light, and far in a soft heart that jumps when it is struck. It never gets closer.",
    how: "Walk decides how fast you go, and below zero you go backwards. Swallow twists the way, Fever lights it from inside. Every strike is a heartbeat, and Grip is how hard it lands." + LIGHT,
    finds: "Stand still, with Walk at zero, and Swallow turned slowly makes the ribs close like an eye.",
    controls: ["Walk", "Swallow", "Fever", "Look", "Grip", "Strike the heart"], tags: ["passage", "endless", "organic", "strange"], shot: { after: 5 },
    make: () => world("Rib Walk", { orbit: 0, tilt: 3, far: 3.4, lens: 68, aim: [0, 0, 0] }, { above: "#ff9a86", below: "#2a0412", strength: 0.5, fog: 0.42 }, [
      ["way", "passage", "Way", { form: "ribs", size: 2.1, bend: 0.35, bendy: -0.12, twist: 0.25, speed: 0.5, colour: "#f2b8a4", rough: 0.3, lamp: "#ff3b3b", glow: 1.6 }],
      ["heart", "jelly", "Heart", { at: [0, 0, 0.2], size: 0.62, tight: 0.5, air: 0.6, force: 9, spread: 0.6, material: "matte", colour: "#c1121f", rough: 0.18, wax: 0.9, rim: 1.2, rimc: "#ffb3a7", relief: "soft lumps", depth: 0.3 }],
      ["beat", "sparks", "Drops", { at: [0, 0, 0.2], size: 0.7, amount: 60, force: 1.6, life: 1.4, colour: "#ffd2c4", glow: 5, fall: -0.4, fine: 0.014 }],
      ["torch", "light", "Torch", { at: [0.6, 1.4, 3], colour: "#ffe3d6", strength: 5 }], ["deep", "light", "Deep", { at: [0, 0.2, -2.4], colour: "#ff2f4e", strength: 8 }],
    ], [["Walk", "way", "speed", -2, 3], ["Swallow", "way", "twist", -2, 2], ["Fever", "way", "glow", 0, 6], ["Fever", "deep", "strength"], ["Look", "camera", "orbit"], ["Grip", "heart", "force", 0, 20]]),
  }),
];
