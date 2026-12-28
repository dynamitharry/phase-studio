// What the Inspector says and what the patch does with it: connections that are possible and
// those that are not, cables that are paused, ranges, groups, Tidy and search. The code that is
// written is run in Strudel itself. Without a browser. docs/patch-inspector.md
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {compile} from "./src/lib/patch/compile";export * as G from "./src/lib/patch/graph";export * as W from "./src/lib/patch/wiring";export * as L from "./src/lib/patch/layout";export * as A from "./src/lib/song/model";export * as E from "./src/lib/patch/explain";export {follower} from "./src/lib/patch/signals";export {catalog,modules} from "./src/lib/patch/modules";export {build,examples} from "./src/lib/patch/examples";',
    resolveDir: process.cwd(),
  },
  bundle: true, format: "esm", write: false, external: ["$app/*"], alias: { $lib: "./src/lib" }, loader: { ".svelte": "empty" },
  plugins: [{ name: "alone", setup(b) { b.onResolve({ filter: /^\$app|\.svelte$|@strudel\/web/ }, (a) => ({ path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => () => {} })", loader: "js" })); } }],
});
const { compile, A, G, W, L, E, follower, catalog, modules, examples, build: patch } = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
const params = Object.fromEntries("postgain orbit lpf lpq clip release duckorbit velocity pan gain".split(" ").filter((k) => !C[k]).map((k) => [k, C.registerControl(k)]));
function run(code) {
  const tracks = {},
    env = { ...C, ...M, ...T, ...params, setcpm() {}, samples() {}, slider: (v) => C.pure(v), sliderWithID: (_, v) => C.pure(v), phaseMacro: () => 0.5 };
  C.Pattern.prototype.p = function (id) { tracks[id] = this; return this; };
  const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
  Function(...names, transpiler(code, { wrapAsync: false, addReturn: false }).output)(...names.map((n) => env[n]));
  return tracks;
}
const onsets = (p, from, to) => p.queryArc(from, to).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), ...h.value }));
const cutoffs = (p) => onsets(Object.values(run(compile(p).code))[0], 0, 4).map((e) => e.FX[0].cutoff);
const by = (p, type) => p.nodes.find((n) => n.type === type);
const cable = (p, port) => p.cables.find((c) => c.port === port);
const mixed = (p, c, more) => ({ ...p, cables: p.cables.map((k) => (G.same(k, c) ? { ...k, ...more } : k)) });
const code = (p) => compile(p).code;
/** Where everything stands is not written anywhere, so only what is heard is compared. */
const voice = () => patch(["D", "minor"], {
  tune: ["steps", { length: 4, bars: 1, notes: [0, 2, 4, 7] }, "Tune"],
  sky: ["synth", {}, "Sky"],
  shade: ["filter", { cutoff: 900 }],
  sway: ["lfo", {}, "Sway"],
  slow: ["lfo", {}, "Slow"],
  low: ["steps", { length: 2, bars: 1, notes: [0, 4] }, "Low"],
  ground: ["synth", { octave: 2 }, "Ground"],
}, ["tune > sky > shade > mixer", "sway > shade.cutoff", "low > ground > mixer"]);
const show = () => {
  let p = patch(["D", "minor"], { kit: ["drums", {}, "Kit"], ring: ["vShape", {}, "Ring"], view: ["screen", {}] }, ["kit > mixer", "ring > view.image"]);
  return G.connected(p, { from: by(p, "drums").id, to: by(p, "vShape").id, port: "size", rows: ["snare"] });
};

const tests = {
  async connections() {
    const p = voice(), sky = by(p, "synth"), shade = by(p, "filter");
    const list = W.ways(p, shade.id, "cutoff", true);
    assert.ok(list.length && list.every((w) => w.instead.includes("Sway")), "a value takes one cable, and it is said what goes");
    assert.ok(!list.some((w) => w.name === "Tune"), "notes do not move a value");
    const into = W.ways(p, sky.id, "out", false);
    assert.ok(!into.some((w) => w.id === sky.id), "not into itself");
    // Many sockets that fit: it has to be asked.
    const kit = show(), ring = W.fresh("vShape");
    const fits = W.openings({ ...kit, nodes: [...kit.nodes, ring] }, ring, by(kit, "drums").id, "out", false);
    assert.ok(fits.length > 3 && fits.includes("size"), "a shape can take drums in many places");
    // Why something does not fit, and what does.
    const no = W.whyNot(p, sky.id, "out", false, W.fresh("synth"));
    assert.match(no.why, /gives sound/), assert.match(no.why, /takes/);
    assert.match(W.whyNot(p, by(p, "steps").id, "out", false, by(p, "filter")).why, /notes.*sound.*Synth/), assert.equal(W.whyNot(p, by(p, "steps").id, "out", false, by(p, "filter")).try, "synth");
    assert.match(W.whyNot(p, shade.id, "in", true, by(p, "lfo")).why, /[Mm]ovement/);
    assert.match(W.whyNot(p, sky.id, "out", false, sky).why, /two different/);
    const round = patch(["C", "major"], { a: ["synth"], b: ["filter"], c: ["delay"] }, ["a > b > c > mixer"]);
    assert.match(W.whyNot(round, by(round, "delay").id, "out", false, by(round, "filter")).why, /circle/);
  },
  async insertion() {
    const p = voice(), c = p.cables.find((k) => k.from === by(p, "filter").id), m = W.fresh("delay"),
      made = W.spliced({ ...p, nodes: [...p.nodes, m] }, c, m);
    assert.deepEqual(made.lost, []);
    assert.ok(made.next.cables.some((k) => k.from === c.from && k.to === m.id) && made.next.cables.some((k) => k.from === m.id && k.to === G.MIXER));
    assert.ok(!made.next.cables.some((k) => G.same(k, c)), "the old one is gone");
    assert.equal(Object.keys(run(code(made.next))).length, Object.keys(run(code(p))).length, "the same number of tracks");
    // The channel keeps its level, and its place in the mixer.
    const loud = { ...p, channels: { ...p.channels, [c.from]: { level: 0.31, rests: [] } } }, next = W.spliced({ ...loud, nodes: [...loud.nodes, m] }, c, m).next;
    assert.equal(next.channels[m.id].level, 0.31);
    assert.deepEqual(G.inputs(next, G.MIXER).map((k) => k.from), G.inputs(loud, G.MIXER).map((k) => (k.from === c.from ? m.id : k.from)));
    // What a cable was set to stays, or it is said what does not.
    const pushed = show(), push = cable(pushed, "size"), trig = W.fresh("trigger"), env = W.fresh("envelope");
    for (const n of [trig, env]) {
      const g = { ...pushed, nodes: [...pushed.nodes, n] }, one = W.fitsCable(g, push, n);
      if (!one.ok) { assert.ok(one.text.length > 10, "it is said why"); continue; }
      const done = W.spliced(g, push, n), last = done.next.cables.find((k) => k.from === n.id);
      if (last.how) assert.equal(last.fall, push.fall);
      else assert.ok(done.lost.length, "what is lost is said");
    }
    assert.equal(W.fitsCable({ ...p, nodes: [...p.nodes, W.fresh("vShape")] }, c, W.fresh("vShape")).ok, false, "a picture does not go in a sound");
  },
  async paused() {
    const p = voice(), c = cable(p, "cutoff"), off = mixed(p, c, { off: true });
    assert.ok(new Set(cutoffs(p)).size > 1, "it moves");
    assert.deepEqual([...new Set(cutoffs(off))], [900], "paused, the value is its own");
    assert.equal(code(mixed(off, c, { off: undefined })), code(p), "and back, just as before");
    assert.equal(code(off), code({ ...p, cables: p.cables.filter((k) => k !== c) }), "nothing of it is written");
    const kept = G.cleaned(JSON.parse(JSON.stringify(mixed(p, c, { off: true, depth: 0.6, least: 0.2 }))));
    assert.deepEqual((({ off, depth, least }) => ({ off, depth, least }))(cable(kept, "cutoff")), { off: true, depth: 0.6, least: 0.2 });
    // A sound that is paused on its way to the mixer is not heard.
    const quiet = mixed(p, p.cables.find((k) => k.from === by(p, "filter").id), { off: true });
    assert.equal(Object.keys(run(code(quiet))).length, 1);
  },
  // A line in Arrange waits while a cable decides, and comes back when the cable is paused or gone.
  async automation() {
    const p = voice(), n = by(p, "filter"), c = cable(p, "cutoff"),
      line = { id: "k", to: n.id + "/cutoff", points: [{ at: 0, v: 0.1 }, { at: 4, v: 0.6 }] },
      drawn = { ...p, arrange: { ...A.empty(), curves: [line] } }, cut = { ...drawn, cables: drawn.cables.filter((k) => k !== c) };
    const rises = (l) => l.every((v, i) => !i || v >= l[i - 1] - 1);
    const alone = cutoffs(cut), off = cutoffs(mixed(drawn, c, { off: true }));
    assert.ok(rises(alone) && alone.at(-1) > alone[0] * 2, "the line is heard: " + alone);
    assert.deepEqual(off, alone, "also with the cable paused");
    assert.deepEqual(cutoffs(drawn), cutoffs(p), "the cable decides over it"), assert.ok(!rises(cutoffs(drawn)));
    assert.deepEqual(mixed(drawn, c, { off: true }).arrange, drawn.arrange, "and the line is never flattened");
  },
  async mapping() {
    const p = voice(), c = cable(p, "cutoff"), a = modules.filter.params.find((k) => k.key === "cutoff"), at = (u) => G.placed(a, u);
    const within = (list, lo, hi) => list.every((v) => v >= Math.min(lo, hi) * 0.98 && v <= Math.max(lo, hi) * 1.02);
    assert.ok(within(cutoffs(mixed(p, c, { least: 0.4, depth: 0.7 })), at(0.4), at(0.7)), "it stays in its range");
    const up = cutoffs(mixed(p, c, { least: 0.2, depth: 0.8 })), down = cutoffs(mixed(p, c, { least: 0.8, depth: 0.2 }));
    up.forEach((v, i) => assert.ok(Math.abs(G.place(a, v) + G.place(a, down[i]) - 1) < 0.02, "turned round, high is low"));
    assert.equal(code(mixed(p, c, { least: undefined, depth: 1 })), code(p), "an ordinary cable is written as it always was");
  },
  async rising() {
    // At once without a rise, as before. With one it takes its time, and arrives.
    const heights = (rise) => {
      const f = follower(), out = [];
      for (let i = 0; i <= 90; i++) out.push(f.read("k", { how: "strike", fall: 0.3, rise, now: 1000 + i * 16, cycle: i * 0.008, events: () => [{ s: 0.1, e: 0.2, v: { velocity: 1 } }], height: () => 0, loud: () => 0 }));
      return out;
    };
    const fast = heights(undefined), slow = heights(0.25), top = (l) => l.indexOf(Math.max(...l));
    assert.equal(fast[13], 1, "at once"), assert.equal(fast[12], 0, "and not before");
    assert.ok(top(slow) > top(fast) + 8, "it takes its time"), assert.ok(Math.max(...slow) > 0.99, "and arrives");
    assert.ok(slow.at(-1) < 0.05, "and falls back");
  },
  async drums() {
    const p = show(), made = compile(p);
    assert.equal(cable(p, "size").rows.join(), "snare");
    // Every row can be seen, so that it can be told which are let through.
    assert.ok(["kick", "snare", "hat"].every((r) => made.probes[by(p, "drums").id + "." + r]));
    assert.equal(code(p), code({ ...p, cables: p.cables.filter((c) => c.port !== "size") }), "a picture writes nothing");
  },
  async layers() {
    const p = voice(), n = by(p, "filter"), a = modules.filter.params.find((k) => k.key === "cutoff"), state = (list) => Object.fromEntries(list.map((l) => [l.by, l.state]));
    let list = E.layersOf(p, n, a, { playing: true, level: 0.5, hand: 0.3, curve: 0.2, section: { name: "A", value: 400 } });
    assert.equal(list.filter((l) => l.state === "now").length, 1, "one of them decides");
    assert.equal(list.find((l) => l.state === "now").by, "cable", "a cable takes over all the others");
    assert.match(E.effectOf(list, a), /Sway/);
    list = E.layersOf(mixed(p, cable(p, "cutoff"), { off: true }), n, a, { playing: true, hand: 0.3, curve: 0.2, section: { name: "A", value: 400 } });
    assert.equal(state(list).cable, "paused"), assert.notEqual(list.find((l) => l.state === "now").by, "cable");
    const parts = { ...p, sections: [{ name: "A", length: 4 }, { name: "B", length: 4 }], cables: p.cables.filter((c) => c.port !== "cutoff"), nodes: p.nodes.map((k) => (k.id === n.id ? { ...k, turns: { cutoff: [0, 0.2] } } : k)) };
    const order = [{ hand: 0.3, curve: 0.2, section: { name: "A", value: 400 } }, { curve: 0.2, section: { name: "A", value: 400 } }, { section: { name: "A", value: 400 } }, undefined].map((f) => E.layersOf(f ? parts : { ...p, cables: parts.cables }, f ? by(parts, "filter") : n, a, { playing: true, ...f }).find((l) => l.state === "now").by);
    assert.equal(new Set(order).size, 4, "each gives way to the next: " + order), assert.equal(order.at(-1), "set");
    const pushed = show(), size = E.layersOf(pushed, by(pushed, "vShape"), modules.vShape.params.find((k) => k.key === "size"), { playing: true });
    assert.equal(size.find((l) => l.by === "cable").state, "adds", "a sound pushes from where the value stands");
  },
  async words() {
    for (const m of catalog) for (const a of m.params) {
      const n = W.fresh(m.type), says = E.purpose(n, a.key);
      assert.ok(says?.length > 10, `${m.type}/${a.key} is explained`);
      if (a.options) continue;
      for (const u of [0, 0.3, 0.77, 1]) { const v = G.placed(a, u), back = E.written(a, modules && E.range && shownOf(a, v)); assert.ok(back !== undefined && back >= a.min - 1e-6 && back <= a.max + 1e-6, `${m.type}/${a.key} can be written: ${shownOf(a, v)}`); }
      assert.equal(E.written(a, "nothing at all"), undefined);
    }
    const p = voice();
    for (const [text, name] of [["cutoff", "tone"], ["frequency", "tone"], ["sky", "Sky"], ["resonance", "bite"]]) assert.ok(E.search(p, text).some((k) => k.name === name), `${text} finds ${name}`);
    assert.ok(E.wordsOf(modules.filter).includes("lpf") && E.wordsOf(modules.filter).includes("cutoff"));
    assert.deepEqual(E.search(p, "  "), []);
  },
  async groups() {
    const p = voice(), ids = [by(p, "synth").id, by(p, "filter").id, by(p, "lfo").id];
    let g = G.framed(p, ids, "Lead");
    assert.equal(code(g), code(p), "a frame is not heard");
    const a = g.areas[0], shut = { ...g, areas: [{ ...a, shut: true, note: "The voice" }] };
    assert.equal(code(shut), code(p));
    const io = G.crossings(shut, shut.areas[0]);
    assert.deepEqual([io.ins.length, io.outs], [1, [by(p, "filter").id]], "what crosses the edge can be followed");
    assert.ok(!G.pieces(shut).some((k) => k.id === ids[0]) && G.pieces(shut).some((k) => k.area));
    const back = G.cleaned(JSON.parse(JSON.stringify(shut)));
    assert.deepEqual(back.areas, shut.areas, "it is there after a file");
    assert.equal(G.unframed(shut, a.id).areas, undefined), assert.deepEqual(G.unframed(shut, a.id).cables, p.cables);
    // A copy gets cables and a frame of its own.
    const made = G.clone(p.nodes.filter((n) => ids.includes(n.id)), p.cables.filter((c) => ids.includes(c.from) && ids.includes(c.to)), 40, 40, [], shut.areas);
    assert.equal(made.areas.length, 1), assert.notEqual(made.areas[0].id, a.id), assert.ok(made.areas[0].members.every((id) => !ids.includes(id))), assert.equal(made.cables.length, 2);
    // A file that is wrong, and one from before there were any.
    assert.equal(G.cleaned({ ...JSON.parse(JSON.stringify(p)), areas: [{ id: 1 }, null, { id: "x", name: "y", members: ["nobody"] }] }).areas, undefined);
    assert.equal(G.cleaned(JSON.parse(JSON.stringify(p))).areas, undefined);
    assert.deepEqual(G.cleaned(JSON.parse(JSON.stringify(p))).cables, p.cables.map((c) => ({ ...c, depth: c.depth ?? 1 })));
  },
  async layout() {
    const over = (p) => { const l = G.pieces(p); return l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).map((b) => [a.id, b.id])); };
    for (const e of examples) {
      const p = e.make(), next = L.tidy(p);
      assert.equal(code(next), code(p), e.name + " sounds the same");
      assert.deepEqual(next.cables, p.cables);
      assert.deepEqual(over(next), [], e.name + " has nothing on top of anything");
    }
    const p = voice(), pin = by(p, "filter"), still = { ...p, nodes: p.nodes.map((n) => (n.id === pin.id ? { ...n, x: 1234, y: 568, still: true } : { ...n, x: n.x + 37, y: n.y * 3 })) }, next = L.tidy(still);
    assert.deepEqual([1234, 568], [by(next, "filter").x, by(next, "filter").y], "what is pinned stays");
    assert.deepEqual(over(next), []);
    const ids = [by(p, "synth").id, by(p, "lfo").id], some = L.tidy(still, ids);
    for (const n of still.nodes) if (!ids.includes(n.id)) assert.deepEqual([n.x, n.y], (({ x, y }) => [x, y])(some.nodes.find((k) => k.id === n.id)), "only what was chosen");
    const plan = L.planned(still);
    assert.equal(plan.stays, 1), assert.ok(plan.moves.length > 0 && !plan.moves.some((k) => k.id === pin.id));
  },
};
const { shown: shownOf } = await (async () => { const r = await build({ stdin: { contents: 'export {shown} from "./src/lib/patch/modules"', resolveDir: process.cwd() }, bundle: true, format: "esm", write: false, external: ["$app/*"], alias: { $lib: "./src/lib" }, plugins: [{ name: "alone", setup(b) { b.onResolve({ filter: /^\$app|\.svelte$|@strudel\/web/ }, (a) => ({ path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => () => {} })", loader: "js" })); } }] }); return import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64")); })();
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) (await run(), console.log("ok", name));
