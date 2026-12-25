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
      'export {parts,withPart,surprise} from "./src/lib/patch/ideas";export {starter} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned,inputs,size,MIXER} from "./src/lib/patch/graph";export {modules} from "./src/lib/patch/modules";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { parts, withPart, surprise, starter, compile, cleaned, inputs, size, MIXER, modules } = await import(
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
const seen = new Set();
for (let seed = 0; seed < 150; seed++) {
  const song = surprise(seed);
  assert.deepEqual(cleaned(JSON.parse(JSON.stringify(song.patch))).nodes.length, song.patch.nodes.length, "seed " + seed);
  assert.ok(apart(song.patch), "seed " + seed + " overlaps");
  within(song.patch, "seed " + seed);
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
