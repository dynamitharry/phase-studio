// Six machines to take apart. Each is an ordinary document, made of the same parts and
// rules that anybody can put on an empty surface. The engine does not know their names.
import { blankMachine, circle, out, part, play, read, rounder, rule, type Action, type Cond, type Kind, type Knob, type Machine, type Num, type Out, type Part, type Rule, type When } from "./machine";
import { TAU } from "./maths";

/** Names instead of numbers, so that a study is the same text every time. */
function bench(name: string, about: string, seed = 1, again = 0) {
  const m: Machine = { ...blankMachine(), name, about, seed, again, outs: [] };
  return {
    m,
    out: (id: string, name: string, kind: Out["kind"], v: Record<string, Num> = {}, o: Record<string, string> = {}) => (m.outs.push({ ...out(name, kind, v, o), id }), id),
    put: (id: string, kind: Kind, v: Record<string, Num> = {}, o: Record<string, string> = {}, more: Partial<Part> = {}) => (m.parts.push(part(kind, v, o, { id, ...more })), id),
    when: (id: string, name: string, when: When, acts: Action[], more: Partial<Rule> = {}) => (m.rules.push(rule(when, acts, { id, name, ...more })), id),
    knob: (id: string, name: string, min: number, max: number, value: number, more: Partial<Knob> = {}) => (m.knobs.push({ id, name, min, max, value, ...more }), id),
  };
}
const of = (id: string) => read("value", id);
const line = (...points: number[]) => ({ points });
const soft = (...points: number[]) => ({ points: rounder(points, 2).map((v) => +v.toFixed(3)) });
const chance = (p: Num): Cond => ({ is: "chance", p });

export function orbit(): Machine {
  const b = bench("Orbit", "Drag the planet, or change how hard it pulls, and hear the rhythm move. Then draw a second line for the moons to cross.", 3);
  b.out("bells", "Moons", "notes", { octave: 4, long: 0.4 }, { scale: "minor pentatonic", voice: "glass" });
  b.out("low", "Outer moon", "notes", { octave: 2, long: 0.75 }, { scale: "minor pentatonic", voice: "bass" });
  b.knob("grav", "Gravity", 80, 500, 230);
  b.put("sun", "field", { strength: of("grav") }, { form: "pull" }, { name: "Planet" });
  // How far out it is decides how long a lap takes: these are 1, 2, 3 and 4 bars.
  for (const [id, r, tag] of [["m1", 1.8, "moon"], ["m2", 2.857, "moon"], ["m3", 3.744, "moon"], ["m4", 4.535, "far"]] as const)
    b.put(id, "body", { x: 0, y: r, heading: 180, speed: +((TAU * r) / (r / 1.8) ** 1.5).toFixed(3), size: tag === "far" ? 0.26 : 0.16 }, { tag });
  b.put("hand", "path", {}, { pivot: "start" }, { ...line(0, 0, 6.4, 0), name: "Hand" });
  b.put("slow", "clock", { every: 4 }, {}, { name: "Every four bars" });
  b.when("ring", "A moon passes the hand", { on: "cross", of: "hand", by: "#moon" }, [play("bells", { pitch: { ...read("distance", "it", [1.2, 5], [9, 0]), to: "sun" }, force: read("speed", "it", [4, 14], [0.45, 0.95]) })]);
  b.when("deep", "The outer moon passes", { on: "cross", of: "hand", by: "#far" }, [play("low", { pitch: 0, chord: [0, 2], force: 0.8 })]);
  b.when("move", "The hand moves on", { on: "tick", of: "slow" }, [{ do: "add", to: "hand", key: "turn", value: 45, glide: 1 }]);
  return b.m;
}
export function pinball(): Machine {
  const b = bench("Pinball", "Draw a bumper of your own and make it a wall. Then choose which sound it plays, and let how hard it is hit decide how loud.", 7);
  b.out("kick", "Kick", "hits", {}, { voice: "kick", grid: "16" });
  b.out("snare", "Snare", "hits", {}, { voice: "snare", grid: "16" });
  b.out("hat", "Hat", "hits", {}, { voice: "hat", grid: "32" });
  b.out("bell", "Bells", "notes", { octave: 5, long: 0.2 }, { voice: "bell", grid: "16", scale: "minor pentatonic" });
  b.knob("tilt", "Slope", 10, 120, 46);
  b.put("down", "field", { strength: of("tilt"), turn: -90 }, { form: "flow" }, { name: "Slope" });
  b.put("frame", "path", {}, { wall: "yes", gate: "" }, { ...line(-4, -4.6, -4.6, 3, -3, 4.8, 3, 4.8, 4.6, 3, 4, -4.6), name: "Frame" });
  b.put("floor", "path", {}, { wall: "yes", gate: "" }, { ...line(-4.2, -4.6, 4.2, -4.6), name: "Spring" });
  b.put("b1", "path", {}, { wall: "yes", gate: "" }, { points: circle(0.9, 36, -1.9, 1.7), name: "Left bumper" });
  b.put("b2", "path", {}, { wall: "yes", gate: "" }, { points: circle(0.9, 36, 1.9, 1.7), name: "Right bumper" });
  b.put("b3", "path", {}, { wall: "yes", gate: "" }, { points: circle(0.6, 28, 0, -0.6), name: "Middle bumper" });
  b.put("arm", "path", { turn: 0 }, { wall: "yes", gate: "", pivot: "middle" }, { ...line(-1.3, -2.8, 1.3, -2.8), name: "Paddle" });
  for (const [id, x, h] of [["p1", -3, 70], ["p2", 0.7, 100], ["p3", 3, 115]] as const) b.put(id, "body", { x, y: -4, heading: h, speed: 24, size: 0.2, bounce: 0.94 }, { solid: "yes", tag: "ball" });
  b.put("beat", "clock", { every: 0.5, round: 2 }, {}, { name: "Paddle clock" });
  const hard = read("impact", "it", [1, 26], [0.25, 1]);
  b.when("rb1", "The left bumper is a kick", { on: "hit", of: "b1" }, [play("kick", { force: hard })]);
  b.when("rb2", "The right bumper is a snare", { on: "hit", of: "b2" }, [play("snare", { force: hard })]);
  b.when("rb3", "The middle one rings", { on: "hit", of: "b3" }, [play("bell", { pitch: read("speed", "it", [4, 28], [0, 9]), force: hard })]);
  b.when("rf", "The frame ticks", { on: "hit", of: "frame" }, [play("hat", { force: hard })]);
  b.when("up", "The spring shoots it back", { on: "hit", of: "floor" }, [{ do: "set", to: "it", key: "speed", value: 25 }, { do: "set", to: "it", key: "heading", value: read("chance", "it", [0, 1], [62, 118]) }]);
  b.when("ball", "Two balls meet", { on: "hit", of: "#ball", by: "#ball" }, [play("bell", { pitch: 7, force: 0.5 })]);
  b.when("swat", "The paddle swings", { on: "tick", of: "beat" }, [{ do: "set", to: "arm", key: "turn", value: read("count", "it", [0, 1], [-24, 24]), glide: 0.06 }]);
  return b.m;
}
export function railway(): Machine {
  const b = bench("Railway", "Connect a drum to Drum in the patch and let it fight the dice for the points. Or tap a switch while the trains run.", 5);
  b.out("rails", "Rails", "notes", { octave: 4, long: 0.16 }, { scale: "minor pentatonic", voice: "pluck", grid: "16" });
  b.out("points", "Points", "hits", {}, { voice: "wood" });
  b.out("low", "Station", "notes", { octave: 2, long: 0.5 }, { scale: "minor pentatonic", voice: "bass" });
  b.knob("luck", "Restless", 0, 1, 0.35);
  b.put("main", "path", {}, { gate: "" }, { points: circle(3.4, 64), name: "Main line" });
  b.put("north", "path", {}, { gate: "", end: "on", next: "main" }, { ...soft(3.4, 0, 4.6, 1.6, 5.2, 3.6, 3.6, 4.7, 1.4, 4.5, 0, 3.4), name: "North branch" });
  b.put("south", "path", {}, { gate: "", end: "on", next: "main" }, { ...soft(-3.4, 0, -4.8, -1.4, -5.4, -3.4, -3.8, -4.7, -1.6, -4.5, 0, -3.4), name: "South branch" });
  b.put("sw1", "switch", { at: 0, open: 1 }, { on: "main", to: "north" }, { name: "East points" });
  b.put("sw2", "switch", { at: 0.5, open: 0 }, { on: "main", to: "south" }, { name: "West points" });
  b.put("t1", "body", { at: 0.1, speed: 10, size: 0.24 }, { on: "main", tag: "train" });
  b.put("t2", "body", { at: 0.55, speed: 10, size: 0.24, kept: 5 }, { on: "main", tag: "train" });
  b.put("t3", "body", { at: 0.8, speed: 15, size: 0.18, kept: 7 }, { on: "main", tag: "train" });
  const sleepers: [string, number[]][] = [["g1", [2, 2, 3, 3]], ["g2", [-2, 2, -3, 3]], ["g3", [-2, -2, -3, -3]], ["g4", [2, -2, 3, -3]], ["g5", [4.6, 3.2, 6, 3.6]], ["g6", [2.4, 4, 2.4, 5.4]], ["g7", [-4.6, -3.2, -6, -3.6]], ["g8", [-2.4, -4, -2.4, -5.4]]];
  sleepers.forEach(([id, p], i) => b.put(id, "path", {}, { tag: "" }, { ...line(...p), name: `Sleeper ${i + 1}` }));
  b.put("drum", "signal", {}, { way: "in" }, { name: "Drum" });
  b.when("click", "A train passes a sleeper or a switch", { on: "cross", by: "#train" }, [play("rails", { pitch: { ...read("y", "it", [-5, 5], [0, 9]), then: [{ op: "+", by: read("kept", "it") }] }, force: read("speed", "it", [6, 16], [0.5, 0.9]) })], { rest: 0.03 });
  for (const s of ["sw1", "sw2"]) b.when("dice" + s, "The dice throw the points", { on: "cross", of: s, by: "#train" }, [{ do: "reverse", to: s }, play("points", { force: 0.5 })], { if: [chance(of("luck"))] });
  b.when("take", "The drum throws them too", { on: "signal", of: "drum" }, [{ do: "reverse", to: "sw1" }, play("points", { force: 0.8 })], { rest: 0.2 });
  b.when("home", "Home again", { on: "lap", of: "main" }, [play("low", { pitch: read("kept", "it"), force: 0.7 })]);
  return b.m;
}
export function organism(): Machine {
  const b = bench("Organism", "Tap a branch to cut it off, and hear what grows in its place. Then let a field pull the tips to one side.", 11);
  b.out("tips", "Tips", "notes", { octave: 4, long: 0.35, most: 4 }, { scale: "dorian", voice: "soft", grid: "16" });
  b.out("fork", "Forks", "notes", { octave: 5, long: 0.5 }, { scale: "dorian", voice: "bell", grid: "8" });
  b.out("cut", "Cuts", "hits", {}, { voice: "wood" });
  b.out("size", "How big", "level", { value: read("count", "tree", [0, 90], [0, 1]), smooth: 0.5 });
  b.knob("wild", "Wildness", 0, 0.8, 0.3);
  b.put("tree", "plant", { x: 0, y: -4.4, heading: 90, reach: 0.72, bend: 16, fork: of("wild"), angle: 42, room: 0.42, most: 90, drift: 1.4 }, {}, { name: "Tree" });
  b.put("beat", "clock", { every: 0.25 }, {}, { name: "Growth" });
  b.put("year", "clock", { every: 4, shift: 0 }, {}, { name: "Season" });
  b.when("grow", "It grows a step", { on: "tick", of: "beat" }, [{ do: "grow", to: "tree", value: 3 }]);
  b.when("sing", "Every new branch sings what it remembers", { on: "grew", of: "tree" }, [play("tips", { pitch: read("kept", "it"), force: read("depth", "it", [0, 14], [0.85, 0.35]) })]);
  b.when("split", "A fork rings", { on: "forked", of: "tree" }, [play("fork", { pitch: read("kept", "it"), chord: [0, 4], force: 0.5 })]);
  b.when("fall", "Each season a limb falls", { on: "tick", of: "year" }, [{ do: "prune", to: "tree", text: "oldest", value: 1 }, play("cut", { force: 0.7 })], { if: [{ is: "compare", a: read("count", "tree"), op: ">", b: 12 }] });
  b.when("renew", "When there is no room, it is cut back", { on: "stuck", of: "tree" }, [{ do: "prune", to: "tree", text: "limb", value: 1 }, play("cut", { force: 0.4 })], { rest: 1, if: [{ is: "compare", a: read("tips", "tree"), op: "<", b: 2 }] });
  return b.m;
}
export function pendulum(): Machine {
  const b = bench("Pendulum", "Make one of the strings longer. Or tighten the springs between them until they swing as one.", 2);
  b.out("ping", "One way", "notes", { octave: 4, long: 0.3 }, { scale: "major pentatonic", voice: "pluck" });
  b.out("pong", "The other way", "notes", { octave: 3, long: 0.3 }, { scale: "major pentatonic", voice: "soft" });
  b.out("lean", "Drift", "level", { value: { read: "swing", of: "s1", range: [-60, 60], into: [0, 1] } });
  b.knob("tie", "Coupling", 0, 14, 2);
  const g = 158;
  // As long as they must be to swing 4, 5, 6, 7 and 8 times in four bars.
  [4, 5, 6, 7, 8].forEach((n, i) => {
    const x = (i - 2) * 2.3, t = 4 / n, long = +((g * t * t) / (TAU * TAU)).toFixed(3);
    b.put("s" + (i + 1), "joint", { x, y: 3.4, length: long, pull: g, start: 34, drag: 0 }, { form: "swing", a: "w" + (i + 1) }, { name: `String ${i + 1}` });
    b.put("w" + (i + 1), "body", { size: 0.24, kept: i * 2 }, { tag: "weight" }, { name: `Weight ${i + 1}` });
    b.put("l" + (i + 1), "path", {}, {}, { ...line(x, 3.4 - long + 0.5, x, 3.4 - long - 0.6), name: `Mark ${i + 1}` });
    if (i) b.put("k" + i, "joint", { stiff: of("tie"), length: 2.3 }, { form: "spring", a: "w" + i, b: "w" + (i + 1) }, { name: `Spring ${i}` });
  });
  b.when("right", "Through the middle one way", { on: "cross", by: "#weight", way: "on" }, [play("ping", { pitch: read("kept", "it"), force: read("speed", "it", [0, 16], [0.3, 0.9]) })]);
  b.when("left", "And back again", { on: "cross", by: "#weight", way: "back" }, [play("pong", { pitch: read("kept", "it"), force: read("speed", "it", [0, 16], [0.2, 0.7]) })]);
  return b.m;
}
export function cellular(): Machine {
  const b = bench("Cellular", "Paint cells while it plays. Then change how many neighbours a cell needs to be born, and listen to what survives.", 4);
  b.out("chord", "Columns", "notes", { octave: 4, long: 0.14, most: 5 }, { scale: "minor pentatonic", voice: "glass", grid: "16" });
  b.out("birth", "Births", "hits", {}, { voice: "hat", grid: "32" });
  b.out("turn", "Generation", "hits", {}, { voice: "kick" });
  b.out("life", "Life", "level", { value: read("density", "dish", [0, 0.5], [0, 1]), smooth: 0.25 });
  b.knob("rain", "Rain", 0, 1, 0.4);
  b.put("dish", "cells", { w: 12, h: 6 }, { edge: "round" }, {
    name: "Dish", born: [3], stay: [2, 3],
    live: ["..x.............", "...x........x...", ".xxx.......xx...", "............xx..", "................", ".....xxx........", "................", "..........xxx..."],
  });
  b.put("scan", "clock", { every: 0.0625, round: 16 }, {}, { name: "Scanner" });
  b.put("gen", "clock", { every: 1 }, {}, { name: "Generation" });
  b.when("read", "Each step reads a column", { on: "tick", of: "scan" }, [play("chord", { each: "dish", column: read("count", "scan"), pitch: read("row", "it", [0, 7], [9, 0]), force: read("neighbours", "it", [0, 4], [0.45, 0.9]) })]);
  b.when("next", "Every bar is a generation", { on: "tick", of: "gen" }, [{ do: "step", to: "dish" }, play("turn", { force: 0.8 })]);
  b.when("new", "Births are heard", { on: "born", of: "dish", way: "grown" }, [play("birth", { force: 0.5, after: read("column", "it", [0, 16], [0, 1]) })]);
  b.when("seed", "When few are left it rains", { on: "steps", of: "dish" }, [{ do: "write", to: "dish", text: "x", column: read("chance", "it", [0, 1], [0, 15]), row: read("chance", "it", [0, 1], [0, 7]), value: 1 }], { if: [{ is: "compare", a: read("alive", "dish"), op: "<", b: 14 }, chance({ ...read("value", "rain") })] });
  return b.m;
}
export const studies: { name: string; says: string; make: () => Machine }[] = [
  { name: "Orbit", says: "Moons round a planet pass a hand that turns", make: orbit },
  { name: "Pinball", says: "Bumpers with a sound each, as loud as they are hit", make: pinball },
  { name: "Railway", says: "Trains, points, and dice that throw them", make: railway },
  { name: "Organism", says: "Something that grows, remembers and is cut back", make: organism },
  { name: "Pendulum", says: "Five unequal strings with springs between them", make: pendulum },
  { name: "Cellular", says: "Generations of cells, read a column at a time", make: cellular },
];
