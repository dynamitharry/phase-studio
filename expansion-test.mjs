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
