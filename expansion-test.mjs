import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {build as make,examples} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned} from "./src/lib/patch/graph";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { make, compile, cleaned, examples } = await import(
  "data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64")
);
const env = { ...C, ...M, ...T };
const names = Object.keys(env).filter((key) => {
  if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) return false;
  try {
    Function(key, "");
    return true;
  } catch {
    return false;
  }
});
function query(code) {
  const { output } = transpiler(code, { wrapAsync: false });
  const p = Function(...names, output)(...names.map((n) => env[n]));
  return p
    .queryArc(0, 2)
    .filter((h) => h.hasOnset())
    .map((h) => h.value);
}
function test(label, nodes, chains) {
  try {
    const graph = make(["D", "minor"], nodes, chains);
    const comp = compile(graph);
    const loaded = cleaned(graph);
    assert.equal(compile(loaded).code, comp.code);
    const mixer = graph.nodes.find((n) => n.type === "mixer");
    const channel = graph.cables.find((c) => c.to === mixer.id);
    const out = query(comp.probes[channel.from]);
    console.log(label, out.length, JSON.stringify(out[0])?.slice(0, 120));
    assert.ok(out.length);
    return out;
  } catch (e) {
    console.error(label, e.message.slice(0, 140));
    process.exitCode = 1;
    return [];
  }
}
const seq = { a: ["steps"], z: ["synth"] };
for (const type of ["humanize", "ratchet", "freeze", "quantizer", "transpose", "chance"])
  test(type, { ...seq, x: [type, type === "chance" ? { action: 1 } : {}] }, ["a > x > z > mixer"]);
for (const type of ["switch", "morph"])
  test(type, { ...seq, x: [type], b: ["chords"] }, ["a > x > z > mixer", "b > x.b"]);
for (const type of ["lfo", "walk", "envelope"])
  test(type, { ...seq, x: [type, type === "lfo" ? { shape: "draw" } : {}] }, [
    "a > z > mixer",
    "x > z.fm",
    ...(type === "envelope" ? ["a > x"] : []),
  ]);
test("logic", { a: ["euclid"], b: ["euclid", { pulses: 3 }], x: ["logic"], z: ["synth"] }, [
  "a > x",
  "b > x.b",
  "x > z.rhythm",
  "z > mixer",
]);
test("poly", { a: ["steps", { poly: [4, ...Array(63).fill(0)], register: 1 }], z: ["synth"] }, ["a > z > mixer"]);
test("drums", { a: ["drums", { lengths: [7, 12, 16, 13, 16] }] }, ["a > mixer"]);
test("sample", { a: ["own", { sound: "bd", bars: 2, speed: 2, slices: 8, reverse: 1 }] }, ["a > mixer"]);
test("stereo", { ...seq, x: ["stereo", { place: 0.3, twin: "double" }] }, ["a > z > x > mixer"]);
const hits = test(
  "harmony",
  { a: ["chords", { leading: 1, quality: [2, 3, 4, 0, 0, 0, 0, 0] }], x: ["arp", { gate: 0.25 }], z: ["sampler"] },
  ["a > x > z > mixer"],
);
assert.equal(hits[0]?.clip, 1);
const filtered = test("filter", { ...seq, f: ["filter", { cutoff: 400 }], g: ["filter", { cutoff: 2000 }] }, [
  "a > z > f > g > mixer",
]);
assert.deepEqual(
  filtered[0].FX.map((x) => x.cutoff),
  [400, 2000],
);
for (const e of examples) {
  const p = e.make();
  assert.equal(compile(cleaned(p)).code, compile(p).code, e.name);
}
const shift = Array(64).fill(0);
shift[1] = -0.2;
const offset = make(
  ["C", "major"],
  { a: ["steps", { length: 2, shift, notes: [0, 1, ...Array(62).fill(null)] }], z: ["synth"] },
  ["a > z > mixer"],
);
const expression = compile(offset).probes[offset.nodes.find((n) => n.type === "steps").id];
const timed = Function(...names, transpiler(expression, { wrapAsync: false }).output)(...names.map((n) => env[n]));
assert.deepEqual(
  timed.queryArc(0, 1).map((h) => +h.whole.begin),
  [0, 0.4],
);
const held = test("hold", { ...seq, x: ["lfo", { shape: "hold" }] }, ["a > z > mixer", "x > z.fm"]);
assert.ok(held.every((h) => Number.isFinite(h.fmi)));

// --- what a value does over time, and melodies that count differently ---
function patch(nodes, chains, sections) {
  const graph = make(["C", "major"], nodes, chains);
  if (sections) graph.sections = sections;
  return graph;
}
const cable = (graph, type) => graph.nodes.find((n) => n.type === type);
function over(graph, bars = 1, from = 0) {
  const { output } = transpiler(compile(graph).probes[graph.cables.find((c) => c.to === "mixer").from], { wrapAsync: false });
  return Function(...names, output)(...names.map((n) => env[n]))
    .queryArc(from, from + bars)
    .filter((h) => h.hasOnset())
    .map((h) => ({ at: +h.whole.begin, ...h.value }));
}
const pitch = (note) => (typeof note === "number" ? note : C.noteToMidi(note));
const row = (...notes) => ({ length: notes.length, notes: [...notes, ...Array(64 - notes.length).fill(null)] });

// A filter that is moved follows every note, and is not held for a whole bar.
const swept = patch({ a: ["steps", row(0, 0, 0, 0, 0, 0, 0, 0)], z: ["synth"], f: ["filter"], x: ["lfo", { shape: "saw", bars: 1, low: 0, high: 1 }] }, [
  "a > z > f > mixer",
  "x > f.cutoff",
]);
assert.equal(new Set(over(swept).map((v) => v.FX[0].cutoff)).size, 8, "each note has its own cutoff");

// Extended chords beside plain steps keep their own pitches.
const mixed = patch({ a: ["steps", row(4, null)], b: ["chords", { leading: 1, chords: [0, 0, 0, 0, 0, 0, 0, 0] }], z: ["synth"] }, ["a > z > mixer", "b > z"]);
assert.deepEqual(over(mixed).map((v) => pitch(v.note)).sort(), [60, 64, 67, 67]);
assert.equal(compile(cleaned(mixed)).code, compile(mixed).code);

// Morph: each step comes from one side or the other, never both or neither.
for (const [blend, wanted] of [[0, 60], [1, 67], [0.5, undefined]]) {
  const m = patch({ a: ["steps", row(0, 0, 0, 0)], b: ["steps", row(4, 4, 4, 4)], x: ["morph", { by: "by hand", blend }], z: ["synth"] }, ["a > x > z > mixer", "b > x.b"]);
  const got = over(m, 8);
  assert.equal(got.length, 32, "blend " + blend);
  assert.equal(new Set(got.map((v) => v.at)).size, 32);
  if (wanted) assert.ok(got.every((v) => pitch(v.note) === wanted));
}
// Switch: one melody at a time, also when one of them is an extended chord.
const turns = patch({ a: ["steps", row(0)], b: ["chords", { leading: 1, chords: [4, 4, 4, 4, 4, 4, 4, 4] }], x: ["switch", { bars: 1 }], z: ["synth"] }, ["a > x > z > mixer", "b > x.b"]);
assert.deepEqual(over(turns, 1).map((v) => pitch(v.note)), [60]);
assert.deepEqual(over(turns, 1, 1).map((v) => pitch(v.note)), [67, 71, 74]);

// Transpose can go its own way in each section, in whole steps.
for (const [unit, wanted] of [["degrees", 64], ["semitones", 62], ["octaves", 84]]) {
  const song = patch({ a: ["steps", row(0)], x: ["transpose", { amount: 0, unit }], z: ["synth"] }, ["a > x > z > mixer"], [
    { name: "A", length: 2 },
    { name: "B", length: 2 },
  ]);
  cable(song, "transpose").turns = { amount: [[0, 0], [2 / 24, 2 / 24]] };
  assert.equal(pitch(over(song)[0].note), 60);
  assert.equal(pitch(over(song, 1, 2)[0].note), wanted, unit);
}
// Humanize tunes in cents, whichever side of the instrument it is on.
for (const chain of ["a > x > z > mixer", "a > z > x > mixer"]) {
  const h = over(patch({ a: ["steps", row(0, 0, 0, 0)], x: ["humanize", { time: 0, force: 0, pitch: 40 }], z: ["synth"] }, [chain]), 4);
  assert.ok(h.every((v) => Math.abs(pitch(v.note) - 60) <= 0.4 && v.detune === undefined), chain);
  assert.ok(h.some((v) => Math.abs(pitch(v.note) - 60) > 0.05), chain);
}
const loose = over(patch({ a: ["drums"], x: ["humanize"] }, ["a > x > mixer"]));
assert.ok(loose.every((v) => v.note === undefined), "drums have no pitch to move");
console.log("ok values over time, mixed melodies, morph, switch, transpose and humanize");
