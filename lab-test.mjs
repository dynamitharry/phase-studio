// Shader Lab without a browser: graphs, the GLSL they write, and what is saved.
import { build } from "esbuild";
import assert from "node:assert/strict";
const result = await build({
  stdin: {
    contents: `export * from "./src/lib/patch/lab/shader";export {kinds,offers,OUTPUT,PARAM} from "./src/lib/patch/lab/kinds";export {starts,cell,liquid} from "./src/lib/patch/lab/starts";
export {textsOf,exportedGlsl,faults} from "./src/lib/patch/lab/host";export {cleaned,reshaped,clone,connected,starting,blank,find,held} from "./src/lib/patch/graph";export {moduleOf} from "./src/lib/patch/modules";
export {examples} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const L = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
const again = (v) => JSON.parse(JSON.stringify(v));
const set = (lab, id, values) => ({ ...lab, nodes: lab.nodes.map((n) => (n.id === id ? { ...n, values: { ...n.values, ...values } } : n)) });

// The same graph always gives the same text, also after a journey through a file.
for (const s of L.starts) {
  const lab = s.make(),
    w = L.written(lab);
  assert.equal(w.wrong, undefined, s.name);
  assert.deepEqual(again(L.written(again(lab))), again(w), s.name + " is written the same way twice");
  const back = L.cleanedLab(again(lab));
  assert.equal(L.written(back).text, w.text, s.name + " survives being saved");
  assert.equal(L.textsOf(back).paint, L.textsOf(lab).paint);
  assert.match(L.exportedGlsl(lab), /^#version 300 es[\s\S]*vec4 image\(vec2 p\)[\s\S]*void main/);
  assert.ok(!/uniform vec2 corner_|passed\(/.test(L.exportedGlsl(lab)), "the file holds nothing from the Lab itself");
}

// Turning a value changes what is read, and never what is compiled.
{
  const lab = L.cell(),
    turned = set(lab, "wall", { centre: [0.3, 0.1] }),
    faster = set(turned, "drift", { speed: 0.9 });
  assert.equal(L.textsOf(faster).paint, L.textsOf(lab).paint);
  assert.equal(L.textsOf(faster).probe, L.textsOf(lab).probe);
  assert.notEqual(L.written(faster).text, L.written(lab).text);
  assert.notDeepEqual(L.written(faster).knobs, L.written(lab).knobs);
  const moved = { ...lab, nodes: lab.nodes.map((n) => ({ ...n, x: n.x + 50 })) };
  assert.equal(L.written(moved).text, L.written(lab).text, "moving a node says nothing new");
}

// Connections: what fits, what is turned into something else, and what is refused.
{
  const at = (type, id, values) => ({ ...L.fresh(type, 0, 0, values), id });
  const base = L.empty(),
    out = base.nodes[0].id;
  const lab = { ...base, nodes: [...base.nodes, at("coords", "uv"), at("circle", "ring"), at("glow", "glow"), at("gradient", "ramp"), at("blur", "blur"), at("previous", "old"), at("picture", "in")] };
  const c = (from, to, port, o = "out") => ({ from, out: o, to, port });
  assert.ok(L.joined(lab, c("uv", "ring", "p")));
  assert.equal(L.joined(lab, c("uv", "glow", "d")), undefined);
  assert.match(L.trouble(lab, c("uv", "glow", "d")), /Coordinates are two numbers/);
  assert.match(L.trouble(lab, c("ramp", "ring", "p")), /does not say where/);
  assert.match(L.trouble(lab, c("ring", "nobody", "p")), /no such socket/);
  assert.match(L.conversion("num", "col"), /grey/);
  assert.match(L.conversion("col", "tex"), /Painted again/);
  let g = L.joined(lab, c("ring", "glow", "d"));
  assert.match(L.trouble(g, c("glow", "ring", "radius")), /circle/);
  g = L.joined(g, c("glow", "blur", "in"));
  assert.match(L.trouble(g, c("blur", "ring", "radius")), /circle/, "a long way round is found too");
  g = L.joined(L.joined(g, c("blur", out, "in")), c("uv", "ring", "p"));
  assert.match(L.written(g).text, /vec4 glow_1_at\(vec2 p\)/, "what an effect reads becomes a function");
  assert.ok(!L.written(g).loops);
  const loop = L.joined(g, c("old", "blur", "in"));
  assert.ok(L.written(loop).loops, "the last picture is a way round without a circle");
  const two = L.joined(g, c("in", "blur", "in"));
  assert.equal(L.into(two, "blur", "in").length, 1, "a socket has one cable");
  const cut = L.without(g, [out]);
  assert.ok(cut.nodes.some((n) => n.id === out), "Output cannot be removed");
}

// Every node can be painted on its own, and every choice it has.
for (const k of L.kinds) {
  if (k.type === L.OUTPUT) continue;
  const sets = [{}, ...(k.opts ?? []).flatMap((o) => o.options.map((v) => ({ [o.key]: v })))];
  for (const values of sets) {
    const base = L.empty(),
      n = L.fresh(k.type, 0, 0, values),
      w = L.written({ ...base, nodes: [...base.nodes, n] });
    assert.ok(w.stages.includes(n.id) && !/undefined|NaN|\[object/.test(w.probe + w.text), k.title);
  }
}
for (const o of L.offers) assert.ok(L.kinds.some((k) => k.type === o.type), o.title);

// A knob is the same knob whatever it is called, and says so in every cable.
const inPatch = () => {
  let p = L.blank();
  p = { ...p, nodes: [...p.nodes, { id: "s", type: "vShader", x: 0, y: 0, values: L.starting("vShader") }, { id: "w", type: "lfo", x: 0, y: 0, values: L.starting("lfo") }, { id: "k", type: "drums", x: 0, y: 0, values: L.starting("drums") }] };
  p = L.connected(p, { from: "w", to: "s", port: "growth" });
  p = L.connected(p, { from: "k", to: "s", port: "pulse", rows: ["snare"], how: "strike", depth: 1, fall: 0.3 });
  assert.equal(p.cables.length, 2);
  return p;
};
{
  const p = inPatch(),
    lab = L.find(p, "s").values.lab;
  const renamed = L.reshaped(p, "s", { ...lab, params: lab.params.map((a) => (a.key === "growth" ? { ...a, label: "Appetite", max: 3 } : a)) });
  assert.equal(renamed.cables.length, 2, "a new name keeps the cable");
  assert.equal(L.moduleOf(L.find(renamed, "s")).params[0].label, "appetite");
  assert.equal(L.textsOf(L.find(renamed, "s").values.lab).paint.includes("Appetite"), true);
  const turned = { ...renamed, nodes: renamed.nodes.map((n) => (n.id === "s" ? { ...n, values: { ...n.values, distortion: 0.77 } } : n)) };
  const back = L.cleaned(again(turned));
  const same = (c) => [c.from, c.to, c.port, c.rows, c.how, c.fall];
  assert.deepEqual(back.cables.map(same), turned.cables.map(same), "cables survive a file");
  assert.equal(L.find(back, "s").values.distortion, 0.77, "and so do the values");
  const less = L.reshaped(p, "s", L.withoutParam(lab, "growth"));
  assert.deepEqual(less.cables.map((c) => c.port), ["pulse"], "a knob that is gone takes its cable with it");
  assert.ok(!("growth" in L.find(less, "s").values));
  assert.equal(p.cables.length, 2, "the patch before is untouched, so Undo has everything");
  // Two copies share nothing.
  const made = L.clone([L.find(p, "s")], [], 20, 20),
    ids = [made.nodes[0].id],
    both = { ...p, nodes: [...p.nodes, ...made.nodes] };
  const other = L.reshaped(both, ids[0], { ...L.find(both, ids[0]).values.lab, name: "Other", params: [] });
  assert.equal(L.find(other, "s").values.lab.name, "Organic Cell");
  assert.equal(L.moduleOf(L.find(other, "s")).params.length, 4);
  assert.equal(L.moduleOf(L.find(other, ids[0])).params.length, 0);
}
{
  const lab = L.cell(),
    more = L.exposed(lab, "organs", "scale");
  assert.equal(more.params.length, 5);
  const made = more.params.at(-1);
  assert.equal(made.value, 4.5, "it starts where the value was");
  assert.ok(L.into(more, "organs", "scale").length, "and is connected already");
  const keys = ["time", "sin", "Größe 2", "!!!", "vec3", "Pulse", "hit", "123"].reduce((l, label) => L.withParam(l, { label, min: 0, max: 1, value: 0 }).lab, lab).params.map((a) => a.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.ok(L.nameable(k), k + " can be used in GLSL");
}

// Both versions, and what was put aside, stay in the file. The graph is not touched by the text.
{
  const lab = { ...L.cell(), mode: "code", code: "vec4 image(vec2 p) { return vec4(1); }", good: "// good", shelf: "// shelf" },
    back = L.cleanedLab(again(lab));
  for (const k of ["mode", "code", "good", "shelf"]) assert.equal(back[k], lab[k]);
  assert.equal(L.textsOf({ ...back, mode: "graph" }).paint, L.textsOf(L.cell()).paint);
  assert.ok(L.textsOf(back).paint.includes(lab.code));
  assert.deepEqual(L.faults("ERROR: 0:3: 'foo' : undeclared identifier\nERROR: 0:4: '' : compilation terminated")[0], { line: 3, text: "'foo' : undeclared identifier" });
}

// What does not belong in a file is left out, and never reaches the text.
{
  const bad = "x; } void main() { evil(); //";
  const raw = again(L.cell());
  raw.params.push({ key: bad, label: "a", min: 0, max: 1, value: 0 }, { key: "sin", label: "b", min: 0, max: 1, value: 0 }, { key: "fine", label: "evil()\nevil();", min: 0, max: 1, value: 9 });
  raw.nodes.push({ id: "z", type: bad, values: {} }, { id: "__proto__", type: "constructor", values: {} }, { id: "n", type: "noise", x: "1", values: { kind: bad, scale: "evil()", speed: null } });
  raw.cables.push({ from: "n", out: bad, to: "wall", port: "p" }, { from: "flesh", out: "out", to: "wall", port: "radius" }, null);
  raw.nodes.find((n) => n.id === "ramp").values.stops = [[0, "evil()"], [2, "#fff000"], [0.5, "#000fff"]];
  const lab = L.cleanedLab(raw);
  const all = Object.values(L.textsOf(lab)).join("") + L.exportedGlsl(lab);
  assert.ok(!/\n\s*evil|= evil|void main\(\) \{ evil/.test(all.replace(/\/\/.*/g, "")), "nothing slips into the text");
  assert.deepEqual(lab.params.map((a) => a.key).slice(4), ["fine"]);
  assert.equal(lab.params.at(-1).value, 1);
  assert.equal(L.written(lab).wrong, undefined);
  for (const junk of [undefined, null, 3, "x", [], {}, { version: 2 }, { version: 1, nodes: [null, 4, {}] }, { version: 1, nodes: "no" }]) assert.equal(L.cleanedLab(junk).nodes.length, 1, "junk becomes an empty graph");
}

// Too much is refused with words, before the graphics card has to say it.
{
  let lab = L.empty(),
    last = L.fresh("noise", 0, 0, { kind: "fractal" });
  const out = lab.nodes[0].id;
  lab = { ...lab, nodes: [...lab.nodes, last] };
  for (let i = 0; i < 3; i++) {
    const n = L.fresh("blur", 0, 0);
    lab = L.joined({ ...lab, nodes: [...lab.nodes, n] }, { from: last.id, out: "out", to: n.id, port: "in" });
    last = n;
  }
  lab = L.joined(lab, { from: last.id, out: "out", to: out, port: "in" });
  assert.match(L.written(lab).wrong.text, /more than most computers/);
}

// The music does not know that the shader is there, and old projects open as before.
for (const e of L.examples) {
  const p = e.make(),
    code = L.compile(p, e.name).code;
  assert.equal(L.compile(L.cleaned(again(p)), e.name).code, code, e.name);
  assert.ok(!/image\(|vec4|Organic|gl_/.test(code), e.name + " exports only music");
  const s = p.nodes.find((n) => n.type === "vShader");
  if (s) assert.equal(L.compile(L.reshaped(p, s.id, L.liquid()), e.name).code, code, "another shader, the same music");
}

// Code from a file waits. A graph does not have to.
{
  const p = inPatch();
  const file = (lab) => L.held(L.cleaned(again(L.reshaped(p, "s", lab))));
  assert.equal(L.find(file({ ...L.cell(), code: "// hi", mode: "code" }), "s").values.lab.guest, true);
  assert.equal(L.find(file(L.cell()), "s").values.lab.guest, undefined);
}
console.log("PASS graphs, GLSL, knobs, files, copies and limits");
