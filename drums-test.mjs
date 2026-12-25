// Drums taken out of their kit: every hit is still there, once, and as hard.
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {takeOut} from "./src/lib/patch/ideas";export {build as make} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned,connected,apart,MIXER} from "./src/lib/patch/graph";export {drumRows,drumSounds,hits} from "./src/lib/patch/modules";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { takeOut, make, compile, cleaned, connected, apart, MIXER, drumRows, drumSounds, hits } = await import(
  "data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64")
);
const env = { ...C, ...M, ...T, setcpm() {}, samples() {}, slider: (v) => C.pure(v) };
const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
function played(patch, bars = 4) {
  const labels = {};
  const { output } = transpiler(compile(patch, "test").code, { wrapAsync: false, addReturn: false });
  C.Pattern.prototype.p = function (id) {
    labels[id] = this.queryArc(0, bars).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), ...h.value }));
    return this;
  };
  Function(...names, output)(...names.map((n) => env[n]));
  return labels;
}
const key = (l) => l.map((v) => v.at + " " + (v.velocity ?? 1).toFixed(3)).sort();
const o = 0;
const rows = [
  [1, o, o, 0.5, 1, o, o, o, 1, o, 0.7, o, 1, o, o, o],
  [o, o, o, o, 1, o, o, 0.3, o, o, o, o, 1, o, o, o],
  Array(16).fill(0),
  [0.8, o, 0.5, 0.2, 0.8, o, 0.5, o, 0.8, o, 0.5, o, 0.8, o, 0.5, o],
  [o, o, 0.6, o, o, o, o, o, o, o, 0.6, o, o, o, o, o],
];
const id = (p) => p.nodes.find((n) => n.type === "drums").id;
const kits = {
  plain: { level: 1, rows },
  swung: { level: 1, rows, swing: 0.4 },
  odd: { level: 1, rows, lengths: [7, 12, 16, 13, 16], rotate: [2, 0, 0, 3, 0] },
  loose: { level: 1, rows, swing: 0.2, volume: [0.5, 1, 1, 0.8, 1], chance: Array.from({ length: 80 }, (_, i) => (i % 3 ? 1 : 0.5)), roll: Array.from({ length: 80 }, (_, i) => (i % 8 ? 1 : 2)) },
};
for (const [name, values] of Object.entries(kits)) {
  const p = make(["D", "minor"], { kit: ["drums", values] }, ["kit > mixer"]);
  const before = key(Object.values(played(p)).flat());
  for (const how of ["sound", "synth"]) {
    const all = drumRows.filter((_, i) => rows[i].some(Boolean));
    for (const some of [["kick"], ["snare", "hat"], all]) {
      const made = takeOut(p, id(p), some, how).patch;
      const after = played(made);
      assert.deepEqual(key(Object.values(after).flat()), before, `${name}: ${some} as ${how}`);
      assert.equal(made.cables.filter((c) => c.to === MIXER).length, 1 + some.length);
      const back = cleaned(JSON.parse(JSON.stringify(made)));
      assert.equal(compile(back).code, compile(made).code, "saving changes nothing");
      // Bypassed or deleted, the drum is back in the kit.
      const off = { ...made, nodes: made.nodes.map((n) => (["pick", "trigger"].includes(n.type) ? { ...n, off: true } : n)) };
      assert.deepEqual(key(Object.values(played(off)).flat()), before, `${name}: ${some} put back`);
      assert.deepEqual(takeOut(made, id(p), some, how).ids, [], "a drum is only taken out once");
    }
  }
}
// Effects on the kick reach the kick alone.
{
  const p = make(["D", "minor"], { kit: ["drums", { rows }], one: ["pick"], dirt: ["drive"] }, ["kit > mixer", "kit > one > dirt > mixer"]);
  const l = Object.values(played(p));
  const wet = l.filter((q) => q.some((v) => v.s === "sbd")),
    dry = l.filter((q) => !q.some((v) => v.s === "sbd"));
  assert.equal(wet.length, 1);
  assert.ok(wet[0].every((v) => v.s === "sbd") && dry[0].length);
  const extra = Object.keys(wet[0][0]).filter((k) => !Object.keys(dry[0][0]).includes(k));
  assert.ok(extra.length, "the kick carries the effect");
}
// What only follows a drum leaves it in the kit, and the pump still finds the kick.
{
  const p = make(["D", "minor"], { kit: ["drums", { rows }], one: ["pick"], shape: ["vShape"] }, ["kit > mixer", "kit > one > shape.hit"]);
  assert.deepEqual(apart(p, id(p)), []);
  for (const sample0 of ["", "bd", "syn:tom"]) {
    const q = make(["D", "minor"], { kit: ["drums", { rows, sample0 }], one: ["pick"], z: ["synth"], st: ["steps"], push: ["pump"] }, ["kit > mixer", "kit > one > mixer", "st > z > push > mixer", "kit > push.key"]);
    const hits = Object.values(played(q, 1)).flat().filter((v) => v.duckdepth !== undefined);
    assert.equal(hits.length, rows[0].filter(Boolean).length, "pump follows the kick " + sample0);
  }
}
// Only Drums fits, and a rhythm is not a sound.
{
  const p = make(["D", "minor"], { kit: ["drums"], z: ["synth"], one: ["pick"], tr: ["trigger"] }, ["kit > mixer"]);
  const by = (t) => p.nodes.find((n) => n.type === t).id;
  assert.ok(!connected(p, { from: by("synth"), to: by("pick"), port: "in" }));
  assert.ok(connected(p, { from: by("drums"), to: by("trigger"), port: "in" }));
  assert.ok(!connected(p, { from: by("trigger"), to: MIXER, port: "in" }));
}
// Every made sound can be chosen, and pitch moves it.
for (const [i, list] of drumSounds.entries())
  for (const name of Object.keys(list).filter((k) => k.startsWith("syn:"))) {
    assert.ok(Object.hasOwn(hits, name.slice(4)), name);
    const sound = (tune) => {
      const pitch = [0, 0, 0, 0, 0];
      pitch[i] = tune;
      const p = make(["D", "minor"], { kit: ["drums", { rows: rows.map((_, k) => (k === i ? rows[0] : Array(16).fill(0))), ["sample" + i]: name, pitch }] }, ["kit > mixer"]);
      const { at, ...v } = Object.values(played(p, 1)).flat()[0];
      return JSON.stringify(v);
    };
    assert.notEqual(sound(0), sound(7), name + " can be tuned");
  }
console.log("ok drums on their own");
