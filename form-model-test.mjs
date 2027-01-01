// What the music grows, without a browser: every form is worked out from notes, and held against what it promises.
// node form-model-test.mjs [part ...]
import { build } from "esbuild";
import assert from "node:assert/strict";
const made = await build({
  stdin: {
    contents: `export * from "./src/lib/form/body";export * from "./src/lib/form/grow";export * from "./src/lib/form/shape";
export {FORMS,GROWS,forms} from "./src/lib/patch/forms";export {build as make,examples} from "./src/lib/patch/examples";export {connected,find} from "./src/lib/patch/graph";export {modules} from "./src/lib/patch/modules";`,
    resolveDir: process.cwd(), loader: "ts",
  },
  bundle: true, format: "esm", write: false, logLevel: "silent",
});
const F = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")), only = process.argv.slice(2);
const part = async (name, run) => { if (only.length && !only.includes(name)) return; await run(), console.log("ok " + name); };
const S = F.STRIDE, ink = (t) => [0.5 + 0.5 * Math.sin(t * 6.283), 0.5, 0.5 + 0.5 * Math.cos(t * 6.283)];
/** What a module starts with, as the painter hears it: a choice is its number in the list. */
const values = (type, more = {}) => Object.fromEntries(F.forms.find((m) => m.type === type).params.map((a) => { const v = more[a.key] ?? F.modules[type].defaults[a.key]; return [a.key, a.options ? a.options.indexOf(v) : v]; }));
const tune = (many, from = 0, step = 0.1) => Array.from({ length: many }, (_, i) => ({ at: from + i * step, pitch: 0.5 + 0.34 * Math.sin(i * 0.71) + 0.16 * Math.sin(i * 1.93), force: 0.6 + 0.4 * Math.abs(Math.sin(i * 7.1)) }));
function grown(type, notes, now, more = {}, seed = 3, most = 20000) {
  const v = values(type, more), g = new F.Growth(seed, !!F.growers[type].rolling, v.form), out = new F.Form(most);
  for (const n of notes) g.hear(n);
  F.growers[type].grow(g, v, now, ink, out);
  return { out, g, v };
}
const list = (f) => F.KINDS.flatMap((k) => Array.from({ length: f.parts[k].n }, (_, i) => ({ k, d: [...f.parts[k].data.subarray(i * S, i * S + S)] })));
const sound = (f, what) => { for (const { d } of list(f)) assert.ok(d.every(Number.isFinite) && Math.abs(Math.hypot(d[4], d[5], d[6], d[7]) - 1) < 1e-3, what + " has a piece that is nowhere"); };
const ways = F.GROWS.flatMap((type) => F.modules[type].params.find((a) => a.key === "form").options.map((form) => [type, form]));

await part("grows", () => {
  for (const [type, form] of ways) {
    const what = `${type} ${form}`, sizes = [1, 8, 40, 200].map((n) => { const { out } = grown(type, tune(n), 60, { form }); sound(out, what); return out; });
    assert.ok(sizes[0].n > 0, what + " begins with the first note");
    if (type !== "gField" && form !== "knot") assert.ok(sizes[1].n > sizes[0].n && sizes[2].n > sizes[1].n, `${what} has more for every note: ${sizes.map((f) => f.n)}`);
    assert.ok(sizes[3].n < 9000 && sizes[3].bounds().r < 6, what + " keeps within bounds: " + sizes[3].n);
    // Nothing is there before it is played, and what is new is small.
    assert.ok(type === "gField" || grown(type, [], 60, { form }).out.n === 0, what + " is nothing without music");
    const [a, b] = [list(grown(type, tune(50), 9, { form }).out), list(grown(type, tune(50), 9, { form }).out)];
    assert.deepEqual(a, b, what + " is the same when the same is played");
  }
});
await part("full", () => {
  for (const [type, form] of ways) {
    const { out, g } = grown(type, tune(1500), 149, { form });
    sound(out, type);
    assert.ok(g.notes.length === F.FULL && g.heard === 1500, `${type} keeps ${g.notes.length}`);
    // Also when there is no more room, a note is seen.
    const quiet = grown(type, tune(1500), 190, { form }).out, light = (f) => list(f).reduce((a, { d }) => a + d[11], 0);
    assert.ok(light(out) > light(quiet) + 0.5, `${type} ${form} lights up when it is full: ${light(out)} ${light(quiet)}`);
  }
});
await part("pitch", () => {
  // High notes go high, in a tree and in a city.
  const at = (p) => { const { g } = grown("gPlant", [...tune(40), ...Array.from({ length: 30 }, (_, i) => ({ at: 5 + i * 0.1, pitch: p, force: 0.8 }))], 60); return g.twigs.slice(40).reduce((a, t) => a + t.tip[1], 0) / 30; };
  assert.ok(at(0.95) > at(0.05) + 0.15, `high branches for high notes: ${at(0.95)} ${at(0.05)}`);
  const tall = (p) => grown("gTowers", [{ at: 0, pitch: p, force: 0.8 }], 60).out.bounds().tall;
  assert.ok(tall(0.9) > tall(0.1) * 2, "high houses for high notes");
  // Drums have no pitch, and still do not land in one place.
  const { g } = grown("gPlant", Array.from({ length: 12 }, (_, i) => ({ at: i, pitch: -1, force: 1 })), 60);
  assert.ok(new Set(g.notes.map((n) => n.pitch.toFixed(2))).size > 9 && g.notes.every((n) => n.pitch >= 0 && n.pitch <= 1), "drums are spread");
});
await part("copies", () => {
  const one = grown("gTowers", tune(30), 60).out;
  for (const way of F.modules.gCopies.params[0].options) {
    const out = new F.Form(20000);
    F.copies(out, one, { ...values("gCopies", { way, count: 7 }) }, 0);
    sound(out, way);
    assert.equal(out.n, one.n * 7, way + " makes seven whole ones");
  }
  // Where there is no room for all of them there are fewer, and none is cut in half.
  const small = new F.Form(one.n * 3 + 5);
  F.copies(small, one, values("gCopies", { count: 20 }), 0);
  assert.equal(small.n, one.n * 3);
});
await part("bend", () => {
  const tree = grown("gPlant", tune(60), 60, { bloom: 0, sway: 0 }).out, v = (form, amount) => values("gBend", { form, amount });
  const ends = (f) => list(f).filter((p) => p.k === "pipe").map(({ d }) => { const up = F.spun([d[4], d[5], d[6], d[7]], [0, d[9], 0]); return [[d[0] - up[0], d[1] - up[1], d[2] - up[2]], [d[0] + up[0], d[1] + up[1], d[2] + up[2]]]; });
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), was = ends(tree);
  for (const form of F.modules.gBend.params[0].options) {
    const still = new F.Form(), much = new F.Form();
    F.bent(still, tree, v(form, 0), 0, 0), F.bent(much, tree, v(form, 0.8), 0.4, 0);
    sound(much, form), assert.equal(much.n, tree.n);
    assert.ok(ends(still).every((e, i) => apart(e[0], was[i][0]) < 2e-3 && apart(e[1], was[i][1]) < 2e-3), form + " at nothing leaves it alone");
    const now = ends(much);
    assert.ok(now.some((e, i) => apart(e[1], was[i][1]) > 0.1), form + " does something");
    if (form === "blow apart") continue;
    // Branches that met still meet.
    let met = 0;
    for (let i = 1; i < was.length; i++) if (apart(was[i][0], was[i - 1][1]) < 1e-4) (met++, assert.ok(apart(now[i][0], now[i - 1][1]) < 2e-3, form + " tears a branch off"));
    assert.ok(met > 50);
  }
});
await part("together", () => {
  const a = grown("gTowers", tune(20), 60).out, b = grown("gCrystal", tune(35), 60).out, tree = grown("gPlant", tune(40), 60).out, join = (blend, way = "becomes") => { const out = new F.Form(); F.joined(out, a, b, values("gJoin", { way, blend })); sound(out, way); return out; };
  const spots = (f) => new Set(list(f).map(({ d }) => d.slice(0, 3).map((x) => (Math.round(x * 500) / 500 + 0).toFixed(3)).join()));
  for (const [t, f] of [[0, a], [1, b]]) { const s = spots(f); assert.ok([...spots(join(t))].filter((k) => s.has(k)).length > s.size * 0.9, "blend ends in " + (t ? "B" : "A")); }
  assert.equal(join(0.5, "both").n, a.n + b.n, "both are there in the middle");
  const top = (share) => { const out = new F.Form(); F.topped(out, tree, b, values("gOnTop", { share }), 0); sound(out, "on top"); return (out.n - tree.n) / b.n; };
  assert.ok(Number.isInteger(top(0.3)) && top(0.3) > 2 && top(1) > top(0.3) * 2, `whole crystals, and more of them: ${top(0.3)} ${top(1)}`);
  const none = new F.Form();
  F.topped(none, tree, new F.Form(), values("gOnTop"), 0);
  assert.equal(none.n, tree.n, "without anything to set there it is the tree alone");
});
await part("cables", () => {
  const nodes = { tree: ["gPlant"], clouds: ["vNoise"], copies: ["gCopies"], studio: ["gStudio"], mirrors: ["vKaleido"], picture: ["screen"] };
  const p = F.make(["C", "major"], nodes, ["tree > copies > studio > mirrors > picture.image", "clouds > studio.b"]), id = (type) => p.nodes.find((n) => n.type === type).id;
  assert.equal(p.cables.length, 5, "a form can go on as a picture, and a picture can be mirrored in one");
  assert.ok(!F.connected(p, { from: id("vNoise"), to: id("gCopies"), port: "in" }), "a flat picture is not a form");
  assert.ok(!F.connected(p, { from: id("vKaleido"), to: id("gStudio"), port: "in" }), "nor is one that was made from a form");
  assert.ok(F.connected(p, { from: id("gPlant"), to: id("vKaleido"), port: "in" }), "every form is a picture too");
});
await part("speed", () => {
  // The largest of everything, every frame. It has to leave time for the rest.
  const time = (run) => { run(), run(); const t = performance.now(); for (let i = 0; i < 12; i++) run(); return (performance.now() - t) / 12; };
  for (const [type, form] of ways) {
    const v = values(type, { form, bloom: 1, count: F.modules[type].params.find((a) => a.key === "count")?.max }), g = new F.Growth(3, !!F.growers[type].rolling, v.form), out = new F.Form();
    for (const n of tune(F.FULL)) g.hear(n);
    const ms = time(() => F.growers[type].grow(g, v, 40, ink, out.clear()));
    assert.ok(ms < 30, `${type} ${form} takes ${ms.toFixed(1)} ms with ${out.n} pieces`);
    if (process.env.TELL) console.log(type, form, out.n, ms.toFixed(2));
  }
  const tree = grown("gPlant", tune(150), 60).out, many = new F.Form(), bent = new F.Form(), ms = time(() => (F.copies(many.clear(), tree, values("gCopies", { count: 32 }), 0), F.bent(bent.clear(), many, values("gBend"), 1, 0.5)));
  if (process.env.TELL) console.log("copies and bend", bent.n, ms.toFixed(2));
  assert.ok(ms < 70, `${bent.n} pieces copied and bent in ${ms.toFixed(1)} ms`);
});
