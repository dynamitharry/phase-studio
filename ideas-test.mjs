// Ready-made parts and surprise songs: they compile, play and keep their promises.
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {parts,withPart,sights,withSight,surprise} from "./src/lib/patch/ideas";export {starter,examples} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned,inputs,size,painted,connected,MIXER} from "./src/lib/patch/graph";export {modules} from "./src/lib/patch/modules";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { parts, withPart, sights, withSight, surprise, starter, examples, compile, cleaned, inputs, size, painted, connected, MIXER, modules } = await import(
  "data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64")
);
const env = { ...C, ...M, ...T, setcpm() {}, samples() {}, slider: (v) => C.pure(v) };
const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && !["default"].includes(k));
/** Every channel in a patch, as the notes it plays from one cycle to another. */
function channels(patch, from, to) {
  // A label keeps its pattern where the test can reach it.
  const labels = [];
  const source = compile(patch, "test").code;
  const { output } = transpiler(source, { wrapAsync: false, addReturn: false });
  C.Pattern.prototype.p = function (id) {
    labels.push([id, this]);
    return this;
  };
  Function(...names, output)(...names.map((n) => env[n]));
  return Object.fromEntries(labels.map(([id, p]) => [id, p.queryArc(from, to).filter((h) => h.hasOnset()).map((h) => h.value)]));
}
const apart = (p) =>
  p.nodes.every((a, i) =>
    p.nodes.slice(i + 1).every((b) => {
      const s = size(p, a), t = size(p, b);
      return a.x + s.w <= b.x || b.x + t.w <= a.x || a.y + s.h <= b.y || b.y + t.h <= a.y;
    }),
  );

let patch = starter();
for (const part of parts) {
  const before = inputs(patch, MIXER).length;
  const made = withPart(patch, part);
  assert.equal(inputs(made.patch, MIXER).length, before + 1, part.name + " reaches the mixer");
  assert.ok(apart(made.patch), part.name + " lands on free ground");
  patch = made.patch;
}
assert.equal(new Set(patch.nodes.map((n) => n.id)).size, patch.nodes.length);
const all = channels(patch, 0, 8);
assert.ok(Object.values(all).filter((l) => l.length).length >= parts.length + 1, "every part is heard: " + Object.entries(all).map(([k, l]) => k + " " + l.length).join(", "));
console.log("ok parts");

/** Every value is one its module can show and hold. */
const within = (p, label) => {
  for (const n of p.nodes)
    for (const a of modules[n.type].params) {
      const v = n.values[a.key];
      assert.ok(a.options ? a.options.includes(v) : v >= a.min && v <= a.max, `${label}: ${n.type}.${a.key} is ${v}`);
    }
};
within(patch, "parts");
// Every way in says what it is, and the names of the values fit under the picture.
for (const m of Object.values(modules)) {
  const names = m.inputs.map((i) => i.label);
  assert.equal(new Set(names).size, names.length, m.type + " has two sockets with one name");
  for (const i of m.inputs) assert.ok(!["in", "input", "hit", ""].includes(i.label) && (i.label !== "A" || names.includes("B")), `${m.type}.${i.port} is called "${i.label}"`);
  // Ten pixels of a monospaced typeface are six wide, and long names in narrow places stand closer.
  const room = m.w / m.params.length;
  for (const a of m.params) assert.ok(a.label.length * (room < 52 && a.label.length > 7 ? 5.35 : 6) <= room - 2, `${m.type}: ${a.label} is cut off`);
}
// Pictures follow the music and never change it.
for (const e of examples) {
  const song = e.make();
  const before = compile(song, "x").code;
  for (const sight of sights) {
    const { patch: made } = withSight(song, sight);
    const label = e.name + " with " + sight.name;
    assert.equal(compile(made, "x").code, before, label + " leaves the code alone");
    assert.equal(made.nodes.filter((n) => n.type === "screen").length, 1, label + " has one Picture");
    assert.ok(painted(made) && painted(made) !== painted(song), label + " is what is shown");
    assert.ok(apart(made), label + " lands on free ground");
    const back = cleaned(JSON.parse(JSON.stringify(made)));
    assert.equal(back.nodes.length, made.nodes.length, label + " survives saving");
    assert.equal(back.cables.length, made.cables.length, label + " keeps its cables");
    within(made, label);
  }
}
const garden = withSight(examples.find((e) => e.name === "Undertow").make(), sights.find((s) => s.name === "Night garden")).patch;
assert.ok(garden.cables.some((c) => c.port === "notes") && garden.cables.some((c) => c.port === "hit"), "a picture finds the tune and the kick");
// Sound does not fit where a picture goes, and the other way round.
const mixed = withSight(starter(), sights.find((s) => s.name === "Tunnel")).patch;
const synth = mixed.nodes.find((n) => n.type === "synth"), shape = mixed.nodes.find((n) => n.type === "vShape"), memory = mixed.nodes.find((n) => n.type === "vFeedback");
assert.ok(!connected(mixed, { from: synth.id, to: memory.id, port: "in" }) && !connected(mixed, { from: shape.id, to: MIXER, port: "in" }), "pictures and sound keep apart");
console.log("ok pictures", sights.length);
const seen = new Set();
for (let seed = 0; seed < 150; seed++) {
  const song = surprise(seed);
  assert.deepEqual(cleaned(JSON.parse(JSON.stringify(song.patch))).nodes.length, song.patch.nodes.length, "seed " + seed);
  assert.ok(apart(song.patch), "seed " + seed + " overlaps");
  within(song.patch, "seed " + seed);
  assert.ok(painted(song.patch), "seed " + seed + " has a picture");
  const code = compile(song.patch, "x").code;
  seen.add(code);
  if (seed % 10) continue;
  const full = channels(song.patch, 12, 28);
  for (const [id, l] of Object.entries(full)) {
    assert.ok(l.length, `seed ${seed}: ${id} is silent when everything should play`);
    for (const v of l) if (typeof v.note === "number") assert.ok(Number.isFinite(v.note) && v.note > 15 && v.note < 102, `seed ${seed}: ${id} plays ${v.note}`);
  }
}
assert.ok(seen.size > 145, "surprises differ: " + seen.size);
const strip = (s) => compile(s.patch, "x").code;
assert.equal(strip(surprise(7)), strip(surprise(7)), "one seed, one song");
console.log("ok surprises", seen.size);
