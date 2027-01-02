// Two worlds for several people, made of nothing but what is in Patch. Open them, take them
// apart, and make one of your own. docs/shared-world.md
import { blankMachine, circle, out, part, play, read, rule, type Action, type Kind, type Machine, type Num, type Out, type Part, type When } from "../motionlab/machine";
import { copper, slack } from "../patch/sound/presets";
import { liquid } from "../patch/lab/starts";
import { gravity as keys } from "../patch/world/starts";
import type { World } from "../patch/world/world";
import type { Patch } from "../patch/graph";
import { firstRole, sense, type Role, type Sense } from "./role";
import { steer, type Steer } from "./conduct";

function bench(name: string, about: string, seed: number) {
  const m: Machine = { ...blankMachine(), name, about, seed, outs: [] };
  return {
    m,
    out: (id: string, name: string, kind: Out["kind"], v: Record<string, Num> = {}, o: Record<string, string> = {}) => void m.outs.push({ ...out(name, kind, v, o), id }),
    put: (id: string, kind: Kind, v: Record<string, Num>, o: Record<string, string>, name: string, more: Partial<Part> = {}) => void m.parts.push(part(kind, v, o, { id, name, ...more })),
    when: (id: string, name: string, when: When, acts: Action[], rest = 0) => void m.rules.push(rule(when, acts, { id, name, rest })),
    knob: (id: string, name: string, min: number, max: number, value: number) => void m.knobs.push({ id, name, min, max, value }),
  };
}
/** A control with a name of its own, so that cables and telephones find it again. */
const control = (id: string, kind: Sense["kind"], name: string, more: Partial<Sense> = {}): Sense => ({ ...sense(kind), id, name, ...more });
const role = (more: Partial<Role>) => ({ role: firstRole(more) });
const conduct = (...steers: Partial<Steer>[]) => ({ conduct: { version: 1, steers: steers.map(steer) } });
/** How often something may sound, by a knob. */
const often = (m: Machine, knob: string, rules: string[], range?: [number, number]) => { for (const r of m.rules) if (rules.includes(r.id)) r.if.push({ is: "chance", p: range ? read("value", knob, range, [0, 1]) : read("value", knob) }); };

/** Bodies that drift, and rings that sing when something goes through them. */
export function gravityGarden(): Machine {
  const b = bench("Gravity Garden", "Play it, and open Shared World. Tilt to steer what everything falls towards, draw a wall, plant a seed, and send something out. Then open a rule and decide what a ring plays.", 11);
  b.out("rings", "Rings", "notes", { octave: 4, long: 0.35, most: 5 }, { scale: "major pentatonic", voice: "glass", grid: "32" });
  b.out("leaves", "Leaves", "notes", { octave: 5, long: 0.16, most: 4 }, { scale: "major pentatonic", voice: "pluck", grid: "32" });
  b.out("strings", "Drawn lines", "notes", { octave: 3, long: 0.5, most: 4 }, { scale: "major pentatonic", voice: "soft", grid: "32" });
  b.out("waves", "Waves", "hits", { most: 2 }, { voice: "kick", grid: "16" });
  b.knob("across", "Pull across", -1, 1, 0);
  b.knob("up", "Pull up", -1, 1, 0);
  b.knob("echo", "Ring height", 0, 12, 0);
  b.knob("pull", "How strong gravity is", 0, 2, 1);
  b.knob("often", "How often it rings", 0, 1, 1);
  b.knob("swell", "How far it has grown", 0, 1, 0.3);
  const pulled = { then: [{ op: "*" as const, by: read("value", "pull") }] };
  const wide = 9.6, tall = 5.4;
  b.put("edge", "path", {}, { wall: "yes", gate: "" }, "Edge", { points: [-wide, -tall, wide, -tall, wide, tall, -wide, tall, -wide, -tall] });
  b.put("pullx", "field", { strength: read("value", "across", [-1, 1], [-26, 26], pulled) }, { form: "flow" }, "Gravity across");
  b.put("pully", "field", { strength: read("value", "up", [-1, 1], [-26, 26], pulled), turn: 90 }, { form: "flow" }, "Gravity up");
  b.put("heart", "field", { x: 0, y: 0, strength: read("value", "swell", [0, 1], [2, 12]), reach: 7 }, { form: "swirl" }, "Slow swirl");
  b.put("air", "field", { strength: 0.35 }, { form: "drag" }, "Air");
  // What goes off in any of these goes by the same rule. They are made from the first.
  const rings: [string, number, number, number][] = [["ring", -6.2, -2.7, 1.15], ["ring2", -3, 2.6, 0.95], ["ring3", 1.1, -1.5, 1.3], ["ring4", 4.1, 3, 0.85], ["ring5", 7, -0.4, 1]];
  for (const [id, x, y, r] of rings) b.put(id, "path", {}, { gate: "yes" }, `Ring ${rings.findIndex((k) => k[0] === id) + 1}`, { points: circle(r, 28, x, y).map((v) => +v.toFixed(3)), ...(id === "ring" ? {} : { like: "ring" }) });
  const stars: [number, number, number, number][] = [[-7.5, 1.5, -20, 3.6], [-1, -3.5, 60, 3.1], [2.5, 1, 170, 2.7], [7.6, 3.4, 230, 3.9]];
  stars.forEach(([x, y, heading, speed], i) => b.put("s" + (i + 1), "body", { x, y, heading, speed, size: 0.2 + 0.04 * (i % 3), kept: [0, 2, 4, 7][i] }, { tag: "star", solid: "yes" }, `Star ${i + 1}`));
  // Three things that somebody can send out. Each has a tune of its own, and is heavy or light.
  b.put("comet", "emitter", { x: -8, y: 4, size: 0.24, mass: 2.4, life: 6, most: 20, kept: 0 }, { tag: "comet", full: "oldest" }, "Comet");
  b.put("moth", "emitter", { x: -7.2, y: 4, size: 0.15, mass: 0.5, life: 6, most: 20, kept: 2 }, { tag: "moth", full: "oldest" }, "Moth");
  b.put("whale", "emitter", { x: -6.3, y: 4, size: 0.42, mass: 7, life: 6, most: 12, kept: -7 }, { tag: "whale", full: "oldest" }, "Whale");
  // These are only to be made more from, and are not there themselves.
  b.put("wall", "path", {}, { wall: "yes", gate: "" }, "Wall", { points: [-1, 0, 1, 0], off: true });
  b.put("string", "path", {}, { gate: "yes" }, "String", { points: [-1, 0, 1, 0], off: true });
  b.put("tunnel", "path", {}, { gate: "yes", end: "fall" }, "Tunnel", { points: [-1, 0, 1, 0], off: true });
  b.put("seed", "plant", { most: 24, reach: 0.55, fork: 0.34, bend: 24, room: 0.3, lean: 0.25 }, {}, "Seed", { off: true });
  b.when("rung", "Something goes through a ring", { on: "cross", of: "ring" }, [play("rings", { pitch: { ...read("y", "it", [-5, 5], [0, 7]), then: [{ op: "+", by: { read: "kept", of: "it" } }] } as Num, force: read("speed", "it", [1, 10], [0.35, 0.95]) })], 0.06);
  b.when("low", "A whale goes through one", { on: "cross", of: "ring", by: "#whale" }, [play("strings", { pitch: read("y", "it", [-5, 5], [-7, 2]), force: 0.8 })], 0.12);
  b.when("sung", "Something crosses a drawn string", { on: "cross", of: "string" }, [play("strings", { pitch: read("y", "it", [-5, 5], [0, 12]), force: read("speed", "it", [1, 10], [0.35, 1]) })], 0.06);
  b.when("bounce", "Something hits a drawn wall", { on: "hit", of: "wall" }, [play("strings", { pitch: read("y", "it", [-5, 5], [0, 9]), force: read("speed", "it", [1, 10], [0.45, 0.95]) })], 0.06);
  b.when("answer", "Later on, the rings answer each other", { on: "cross", of: "ring" }, [play("leaves", { pitch: read("y", "it", [-5, 5], [4, 14]), force: 0.45, after: 0.125 })], 0.12);
  b.when("slip", "Something comes to a tunnel", { on: "cross", of: "tunnel" }, [{ do: "attach", to: "it", key: "tunnel" }, play("leaves", { pitch: read("y", "it", [-5, 5], [0, 9]), force: 0.5 })], 0.25);
  b.when("leaf", "Something touches a branch", { on: "hit", of: "seed" }, [play("leaves", { pitch: read("y", "it", [-5, 5], [0, 12]), force: read("speed", "it", [1, 10], [0.3, 0.8]) })], 0.08);
  b.when("boom", "A wave reaches a star", { on: "pushed", by: "" }, [play("waves", { force: 0.7 })], 0.25);
  often(b.m, "often", ["rung", "answer", "leaf"]), often(b.m, "swell", ["answer"], [0.35, 1]);
  return b.m;
}
/** Points of light that stay where they are put, and a hand that reads them as it turns. */
export function constellations(): Machine {
  const b = bench("Constellations", "Put out stars, and hear the hand pass them. Draw lines between them, and turn the hand faster or slower. Nothing plays before somebody has put something there.", 5);
  b.out("stars", "Stars", "notes", { octave: 4, long: 0.5, most: 6 }, { scale: "minor pentatonic", voice: "glass", grid: "16" });
  b.out("lines", "Lines", "notes", { octave: 3, long: 0.3, most: 4 }, { scale: "minor pentatonic", voice: "pluck", grid: "16" });
  b.out("turned", "Once round", "hits", {}, { voice: "wood", grid: "16" });
  b.knob("pace", "How fast it turns", 0, 1, 0.5);
  b.put("sky", "path", {}, { wall: "", gate: "" }, "Sky", { points: [-9.6, -5.4, 9.6, -5.4, 9.6, 5.4, -9.6, 5.4, -9.6, -5.4] });
  b.put("hand", "path", {}, { pivot: "start", gate: "yes" }, "Hand", { points: [0, 0, 8.4, 0] });
  b.put("step", "clock", { every: 0.0625 }, {}, "Sixteenths");
  b.put("lap", "clock", { every: 1 }, {}, "Bars");
  b.put("star", "emitter", { x: 0, y: -4.6, speed: 0, life: 0, most: 40, size: 0.2, kept: 0 }, { tag: "star", full: "oldest" }, "Star");
  b.put("drifter", "emitter", { x: 1, y: -4.6, speed: 0, life: 0, most: 20, size: 0.14, kept: 5 }, { tag: "drifter", full: "oldest" }, "Drifter");
  b.put("line", "path", {}, { gate: "yes" }, "Line", { points: [-1, 0, 1, 0], off: true });
  b.put("pulse", "body", { x: 0, y: 2.4, heading: 0, speed: 6, size: 0.12 }, { tag: "pulse" }, "Traveller");
  b.put("home", "field", { strength: 15, reach: 0 }, { form: "pull" }, "Middle");
  b.when("turns", "The hand moves on", { on: "tick", of: "step" }, [{ do: "add", to: "hand", key: "turn", value: read("value", "pace", [0, 1], [-4, -41]), glide: 0.0625 }]);
  b.when("read", "The hand passes a star", { on: "cross", of: "hand", by: "#star" }, [play("stars", { pitch: read("distance", "it", [0, 9], [12, 0]), force: 0.75 })], 0.04);
  b.when("read2", "The hand passes a drifter", { on: "cross", of: "hand", by: "#drifter" }, [play("stars", { pitch: read("distance", "it", [0, 9], [16, 4]), force: 0.5 })], 0.04);
  // It is heard when it is put there, and not first when the hand comes by.
  b.when("put", "A star is put out", { on: "born", of: "star" }, [play("stars", { pitch: read("distance", "it", [0, 9], [12, 0], { to: "home" }), force: 0.6 })], 0.04);
  b.when("put2", "A drifter is put out", { on: "born", of: "drifter" }, [play("stars", { pitch: read("distance", "it", [0, 9], [16, 4], { to: "home" }), force: 0.45 })], 0.04);
  b.when("trip", "Something crosses a drawn line", { on: "cross", of: "line" }, [play("lines", { pitch: read("y", "it", [-5, 5], [0, 12]), force: read("speed", "it", [1, 9], [0.4, 0.9]) })], 0.06);
  b.when("knock", "A bar has gone", { on: "tick", of: "lap" }, [play("turned", { force: 0.35 })]);
  return b.m;
}
type Build = (key: [string, string], nodes: Record<string, any>, cables: string[], sections?: any[], channels?: any) => Patch;
/** What lights the telephones is chosen by the module, which has no name before the patch is made. */
function answered(p: Patch, by: Record<string, [name: string, row: string][]>): Patch {
  const of = (name: string) => p.nodes.find((n) => n.name === name)!.id;
  for (const n of p.nodes) if (n.type === "role") { const list = by[n.values.role.name]; if (list) n.values.role.light = list.map(([name, row]) => ({ node: of(name), ...(row ? { row } : {}) })); }
  return p;
}
export const garden = (build: Build): Patch => answered(build(
  ["G", "major"],
  {
    gravity: ["role", role({ name: "Gravity", says: "Tilt to steer everything", colour: "#57a0ff", mark: "circle", seats: 3, senses: [control("tilt", "tilt", "Gravity", { smooth: 0.18, says: "Hold it flat, then lean" })] })],
    architect: ["role", role({ name: "Architect", says: "Draw with a finger", colour: "#ffb02e", mark: "square", seats: 3, senses: [control("map", "map", "Stage", { does: "draw", into: ["wall", "string", "tunnel"], most: 5, life: 32, says: "Draw a wall, a string or a tunnel" })] })],
    gardener: ["role", role({ name: "Gardener", says: "Tap to plant, hold to grow", colour: "#6fdc7f", mark: "triangle", seats: 3, senses: [control("map", "map", "Garden", { does: "plant", into: ["seed"], most: 4, life: 48, rest: 0.25, says: "Tap to plant, hold to grow" })] })],
    pulse: ["role", role({ name: "Pulse", says: "Touch where the wave begins", colour: "#ff5d8f", mark: "wave", seats: 3, senses: [control("map", "map", "Wave", { does: "push", force: 16, rest: 0.6, grid: "16", says: "Hold for a stronger wave" })] })],
    atmosphere: ["role", role({ name: "Atmosphere", says: "Two fingers: move and spread them", colour: "#a88cff", mark: "diamond", seats: 2, empty: "home", settle: 1.6, senses: [control("air", "duo", "Air", { smooth: 0.25, says: "Up is brighter, apart is wider" })] })],
    life: ["role", role({ name: "Life", says: "Choose one and flick it", colour: "#2fe0b5", mark: "star", seats: 4, senses: [control("map", "map", "Launch", { does: "launch", into: ["comet", "moth", "whale"], most: 4, rest: 0.3, says: "Flick to send it out" })] })],
    lead: ["conduct", conduct(
      { id: "gravity", name: "Gravity", says: "Players choose which way things fall. This is how hard", home: 0.5, smooth: 0.25 },
      { id: "density", name: "Density", says: "How often the rings and leaves sound. What people draw always does", low: 0.1, home: 1, smooth: 0.3 },
      { id: "growth", name: "Growth", says: "From a still garden to one that whirls and answers itself", home: 0.3, smooth: 1.5 },
      { id: "strength", name: "Intensity", says: "How strongly everything that people do is played", low: 0.15, home: 0.7, smooth: 0.3, reach: "strength" },
      { id: "tempo", name: "Tempo", says: "Slower or faster, and back to the song's own", low: 0.15, high: 0.85, smooth: 0.5, reach: "tempo" },
    ), "Conduct"],
    world: ["motionlab", { machine: gravityGarden() }, "Gravity Garden"],
    bells: ["synth", { wave: "sine", fm: 1.6, attack: 0.004, decay: 0.6, sustain: 0.1, release: 0.9, level: 0.38 }, "Rings"],
    pluck: ["tone", { voice: copper(), octave: 4, m_1: 0.25, m_2: 0.3, level: 0.34 }, "Leaves"],
    strings: ["synth", { wave: "triangle", attack: 0.02, decay: 0.4, sustain: 0.35, release: 0.8, level: 0.34 }, "Strings"],
    thump: ["drum", { voice: "kick", level: 0.4 }, "Waves"],
    touch: ["drum", { voice: "rim", level: 0.16 }, "Touch"],
    chords: ["chords", { chords: [0, 0, 3, 4, 0, 0, 0, 0], count: 4, voices: 3, bars: 4 }, "Ground"],
    pad: ["tone", { voice: slack(), octave: 2, m_1: 0.15, m_2: 0.5, level: 0.13 }, "Ground tone"],
    tone: ["filter", { cutoff: 2400, bite: 3 }, "Colour"],
    hall: ["space", { size: 8, amount: 0.45 }, "Room"],
    word: ["vLetters", { text: "·  ·  ·", size: 1.4, rows: 1, speed: 0, tone: 0.6, pulse: 0 }, "Light"],
    fog: ["vShader", { lab: liquid(), melting: 0.2 }, "Fog"],
    screen: ["screen"],
  },
  [
    "gravity:all > world.people", "architect:all > world.people", "gardener:all > world.people", "pulse:all > world.people", "life:all > world.people",
    "gravity:tilt_x > world.across", "gravity:tilt_y > world.up",
    "lead:gravity > world.pull", "lead:density > world.often", "lead:growth > world.swell",
    "architect:map_down > touch.rhythm", "gardener:map_down > touch.rhythm", "pulse:map_down > touch.rhythm", "life:map_down > touch.rhythm", "touch > mixer",
    "world:rings > bells > tone > hall > mixer", "world:leaves > pluck > hall", "world:strings > strings > hall", "world:waves > thump.rhythm", "thump > mixer",
    "chords > pad > hall", "atmosphere:air_y > tone.cutoff", "atmosphere:air_wide > hall.amount", "atmosphere:air_turn > fog.melting", "word > fog", "fog > screen.image",
  ],
), { Gravity: [["Gravity Garden", "rings"]], Architect: [["Gravity Garden", "strings"]], Gardener: [["Gravity Garden", "leaves"]], Pulse: [["Gravity Garden", "waves"]], Atmosphere: [["Gravity Garden", "rings"]], Life: [["Gravity Garden", "rings"]] });
/** Somebody alone is as near as can be, and is still to be heard: the filter never shuts altogether. */
function ajar(p: Patch): Patch { for (const c of p.cables) if (c.port === "cutoff") c.least = 0.42; return p; }
export const stars = (build: Build): Patch => answered(ajar(build(
  ["A", "minor"],
  {
    makers: ["role", role({ name: "Stargazer", says: "Put out stars", colour: "#6fe3ff", mark: "star", seats: 6, senses: [control("map", "map", "Sky", { does: "launch", into: ["star", "drifter"], most: 8, rest: 0.15, says: "Tap to put one there, flick to let it drift" }), control("gone", "button", "Ring", { says: "Strike the bell" })] })],
    drawer: ["role", role({ name: "Liner", says: "Draw lines between the stars", colour: "#ffd166", mark: "square", seats: 3, senses: [control("map", "map", "Sky", { does: "draw", into: ["line"], most: 6, says: "From star to star" })] })],
    keeper: ["role", role({ name: "Timekeeper", says: "Turn the sky", colour: "#ff8fb3", mark: "circle", seats: 1, empty: "stay", senses: [control("pace", "slider", "Pace", { smooth: 0.6, says: "Left is slow, right is fast" })] })],
    pair: ["role", role({ name: "Pair", says: "Find each other's finger, and hold still", colour: "#a88cff", mark: "diamond", seats: 2, senses: [control("pad", "pad", "Finger", { smooth: 0.05, says: "Come close, then hold still" })] })],
    near: ["gathering", { when: "still", many: 2, long: 0.6, calm: 0.3 }, "Together"],
    lead: ["conduct", conduct(
      { id: "night", name: "Space", says: "From close by to far out in the night", home: 0.5, smooth: 0.8 },
      { id: "strength", name: "Intensity", says: "How strongly everything that people do is played", low: 0.15, home: 0.7, smooth: 0.3, reach: "strength" },
      { id: "tempo", name: "Tempo", says: "Slower or faster, and back to the song's own", low: 0.15, high: 0.85, smooth: 0.5, reach: "tempo" },
    ), "Conduct"],
    world: ["motionlab", { machine: constellations() }, "Constellations"],
    stars: ["tone", { voice: copper(), octave: 4, m_1: 0.1, m_2: 0.5, level: 0.42 }, "Stars"],
    lines: ["synth", { wave: "triangle", attack: 0.003, decay: 0.3, sustain: 0.1, release: 0.5, level: 0.36 }, "Lines"],
    wood: ["drum", { voice: "rim", level: 0.3 }, "Once round"],
    bell: ["drum", { voice: "bell", level: 0.3 }, "Bell"],
    touch: ["drum", { voice: "rim", level: 0.16 }, "Touch"],
    chords: ["chords", { chords: [0, 5, 3, 4, 0, 0, 0, 0], count: 4, voices: 4, bars: 4 }, "Chords"],
    pad: ["tone", { voice: slack(), octave: 3, m_1: 0.2, m_2: 0.6, level: 0.3 }, "When they hold still"],
    tone: ["filter", { cutoff: 1800, bite: 4 }, "Distance"],
    hall: ["space", { size: 9, amount: 0.5 }, "Night"],
  },
  [
    "makers:all > world.people", "drawer:all > world.people", "pair:all > near.people", "keeper:pace_x > world.pace", "lead:night > hall.amount", "makers:gone_down > bell.rhythm", "bell > mixer", "drawer:map_down > touch.rhythm", "touch > mixer",
    "world:stars > stars > tone > hall > mixer", "world:lines > lines > hall", "world:turned > wood.rhythm", "wood > mixer",
    "chords > pad > hall", "near:open > pad.level", "near:far > tone.cutoff",
  ],
)), { Stargazer: [["Constellations", "stars"]], Liner: [["Constellations", "lines"]], Timekeeper: [["Constellations", "turned"]], Pair: [["Together", "go"]] });

// --- three small ones, to take apart ----------------------------------------------------------
/** Gravity Keys, with two more knobs: which way everything falls. */
function leaning(): World {
  const w = keys(), knob = (key: string, label: string) => ({ key, label, min: -1, max: 1, value: 0 });
  return { ...w, name: "Leaning Keys", params: [knob("across", "Leans across"), knob("away", "Leans away"), ...w.params], things: w.things.map((t) => (t.type === "gravity" ? { ...t, bound: { ...t.bound, across: "across", away: "away" } } : t)) };
}
export const tilts = (build: Build): Patch => answered(build(
  ["D", "minor pentatonic"],
  {
    lean: ["role", role({ name: "Gravity", says: "Lean it together", colour: "#57a0ff", seats: 4, settle: 1.2, senses: [control("tilt", "tilt", "Gravity", { smooth: 0.15, says: "What all of you lean is the average" })] })],
    world: ["vWorld", { world: leaning(), across: 0, away: 0 }, "Leaning Keys"],
    falls: ["landings", { source: "balls", gives: "height", grid: "1/16", low: -1.4, high: 1.3, steps: 9, wide: 0.9, least: 0.06, rest: 0.05 }, "What lands"],
    bell: ["synth", { wave: "sine", fm: 1.4, attack: 0.003, decay: 0.5, sustain: 0.1, release: 0.7, level: 0.5 }, "Keys"],
    hall: ["space", { size: 6, amount: 0.35 }, "Room"],
    screen: ["screen"],
  },
  ["lean:tilt_x > world.across", "lean:tilt_y > world.away", "world > falls.world", "falls > bell > hall > mixer", "world > screen.image"],
), { Gravity: [["What lands", ""]] });
export const fingertips = (build: Build): Patch => answered(ajar(build(
  ["F", "major"],
  {
    pair: ["role", role({ name: "Fingertip", says: "Find each other, and hold still", colour: "#a88cff", mark: "diamond", seats: 4, senses: [control("pad", "pad", "Finger", { smooth: 0.05, says: "Far apart is bright. Hold still for a chord" })] })],
    near: ["gathering", { when: "still", many: 2, long: 0.5, calm: 0.2 }, "Two of them"],
    bass: ["steps", { length: 16, bars: 1, notes: [0, null, 0, null, null, null, 4, null, 0, null, null, 2, null, null, 0, null] }, "Line"],
    saw: ["synth", { wave: "sawtooth", attack: 0.005, decay: 0.2, sustain: 0.4, release: 0.2, level: 0.3 }, "Saw"],
    tone: ["filter", { cutoff: 900, bite: 8 }, "Distance"],
    chords: ["chords", { chords: [0, 3, 4, 0, 0, 0, 0, 0], count: 4, voices: 4, bars: 4 }, "Chords"],
    pad: ["tone", { voice: slack(), octave: 3, m_1: 0.2, m_2: 0.5, level: 0 }, "While they hold still"],
    bell: ["drum", { voice: "bell", level: 0.3 }, "When it opens"],
    touch: ["synth", { wave: "triangle", attack: 0.004, decay: 0.35, sustain: 0.1, release: 0.6, level: 0.34 }, "Each touch"],
    word: ["vLetters", { text: "together", size: 1, rows: 1, speed: 0, tone: 0.6, pulse: 0 }, "Word"],
    fog: ["vShader", { lab: liquid(), melting: 0.1 }, "Glass"],
    screen: ["screen"],
  },
  ["pair:all > near.people", "bass > saw > tone > mixer", "near:far > tone.cutoff", "chords > pad > mixer", "near:open > pad.level", "near:go > bell.rhythm", "bell > mixer", "pair:pad_note > touch > mixer", "word > fog", "near:open > fog.melting", "fog > screen.image"],
)), { Fingertip: [["Two of them", "go"]] });
/** Three that bounce, and nothing that rings before somebody draws it. */
export function gates(): Machine {
  const b = bench("Drawn Gates", "Draw a line with a telephone. What crosses it plays: how fast is how strong, and how high up is how high. Open the rule and change it while it plays.", 3), wide = 9.6, tall = 5.4;
  b.out("notes", "Gates", "notes", { octave: 4, long: 0.3, most: 5 }, { scale: "minor pentatonic", voice: "pluck", grid: "32" });
  b.put("edge", "path", {}, { wall: "yes", gate: "" }, "Edge", { points: [-wide, -tall, wide, -tall, wide, tall, -wide, tall, -wide, -tall] });
  ([[-5, 2, 25, 9], [0, -2, 115, 7], [5, 1, 200, 8]] as const).forEach(([x, y, heading, speed], i) => b.put("ball" + (i + 1), "body", { x, y, heading, speed, size: 0.26 }, { tag: "ball", solid: "yes" }, `Ball ${i + 1}`));
  b.put("gate", "path", {}, { gate: "yes" }, "Gate", { points: [-1, 0, 1, 0], off: true });
  b.when("crossed", "Something crosses a gate", { on: "cross", of: "gate" }, [play("notes", { pitch: read("y", "it", [-5, 5], [0, 12]), force: read("speed", "it", [2, 12], [0.25, 1]) })], 0.05);
  return b.m;
}
export const drawn = (build: Build): Patch => answered(build(
  ["E", "minor"],
  {
    hand: ["role", role({ name: "Drawer", says: "Draw where it should ring", colour: "#ffb02e", mark: "square", seats: 6, senses: [control("map", "map", "Stage", { does: "draw", into: ["gate"], most: 3, says: "Draw a line" })] })],
    world: ["motionlab", { machine: gates() }, "Drawn Gates"],
    pluck: ["tone", { voice: copper(), octave: 4, m_1: 0.3, m_2: 0.3, level: 0.5 }, "Pluck"],
    touch: ["drum", { voice: "rim", level: 0.16 }, "Touch"],
    hall: ["space", { size: 6, amount: 0.3 }, "Room"],
  },
  ["hand:all > world.people", "hand:map_down > touch.rhythm", "touch > mixer", "world:notes > pluck > hall > mixer"],
), { Drawer: [["Drawn Gates", "notes"]] });
