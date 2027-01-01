// Dub without a browser: where a recording lies in the song, which take is heard, and the code it becomes.
// node dub-model-test.mjs [part ...]
import { build } from "esbuild";
import assert from "node:assert/strict";
const made = await build({
  stdin: { contents: `export * from "./src/lib/dub/dub";export {sung,ways} from "./src/lib/dub/sing";export {stretched} from "./src/lib/sampler/cut";export {follow,keyOf} from "./src/lib/hum/listen";export {compile} from "./src/lib/patch/compile";export {cleaned} from "./src/lib/patch/graph";export {build as make} from "./src/lib/patch/examples";`, resolveDir: process.cwd(), loader: "ts" },
  bundle: true, format: "esm", write: false, logLevel: "silent",
});
const K = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")), only = process.argv.slice(2);
const part = (name, run) => { if (only.length && !only.includes(name)) return; run(), console.log("ok " + name); };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and not ${b}`);
const R = 48000, take = (id, more) => ({ id, name: id, sound: "own_" + id, raw: "own_" + id, secs: 20, at: 0, cps: 0.5, late: 0, level: 1, manner: "", ...more });

part("sweeps", () => {
  const u = (...l) => l.map(([take, from, to]) => ({ take, from, to }));
  let d = K.laid([], 0, 8, "a");
  d = K.laid(d, 2, 4, "b");
  assert.deepEqual(d, u(["a", 0, 2], ["b", 2, 4], ["a", 4, 8]));
  assert.deepEqual(K.laid(d, 2, 4, "a"), u(["a", 0, 8]), "what goes on in the same take is one part");
  assert.deepEqual(K.laid(d, 1, 5), u(["a", 0, 1], ["a", 5, 8]), "nothing is heard where nothing is chosen");
  assert.deepEqual(K.laid(d, 0, 8, "c"), u(["c", 0, 8]));
});
part("pieces", () => {
  const d = { ...K.emptyDub(8), takes: [take("a", { at: -0.06 }), take("b", { at: 2.9, late: 0.02, secs: 4 })], used: [{ take: "a", from: 0, to: 3.5 }, { take: "b", from: 3.5, to: 8 }] },
    a = K.piecesOf(d, d.takes[0]), b = K.piecesOf(d, d.takes[1]);
  assert.deepEqual(a.map((p) => [p.at, p.long]), [[0, 1], [1, 1], [2, 1], [3, 0.5]], "a bar at the most");
  // Every piece is the place in the recording that belongs to its bar.
  for (const [t, list] of [[d.takes[0], a], [d.takes[1], b]]) for (const p of list) near(t.at + (p.begin * t.secs + t.late) * t.cps, p.at, 1e-5, "its place");
  near(b.at(-1).at + b.at(-1).long, 2.9 + 4.02 * 0.5, 0.006, "it ends where the recording does");
  const code = K.dubCode(d);
  assert.match(code[0], /^begin\("\[.+\]\/8"\)\.s\("own_a"\)\.clip\(1\)\.attack\(0\.015\)\.decay\(0\)\.sustain\(1\)\.release\(0\.015\)/);
  assert.equal(code.length, 2), assert.equal(K.dubCode(K.emptyDub()).length, 0);
  for (const style of Object.keys(K.styles)) assert.ok(K.dubCode({ ...d, style })[0].includes("own_a"), style);
});
part("cleans", () => {
  const d = K.cleanedDub({ bars: 7, style: "constructor", words: 4, takes: [take("a", { level: 9, late: NaN }), take("a"), { id: "x", sound: 'own_a").fetch("' }, null], used: [{ take: "a", from: -4, to: 4 }, { take: "gone", from: 0, to: 1 }, { take: "a", from: 5, to: 2 }, 3] });
  assert.deepEqual([d.bars, d.style, d.words, d.takes.length, d.takes[0].level, d.takes[0].late, d.used], [16, "As it is", "", 1, 1.5, 0, [{ take: "a", from: 0, to: 4 }]]);
  assert.deepEqual(K.cleanedDub(d), d), assert.deepEqual(K.cleanedDub(undefined), K.emptyDub());
});
part("patch", () => {
  const p = K.make(["C", "minor"], { beat: ["drums", {}], voice: ["dub", { dub: { ...K.emptyDub(8), takes: [take("a")], used: [{ take: "a", from: 0, to: 8 }] } }] }, ["beat > mixer", "voice > mixer"]);
  assert.match(K.compile(p).code, /s\("own_a"\)/);
  assert.deepEqual(K.cleaned(JSON.parse(JSON.stringify(p))).nodes.find((n) => n.type === "dub").values, p.nodes.find((n) => n.type === "dub").values);
});
part("rounds", () => {
  // The song goes round eight bars, and somebody claps on every bar. The clap comes `lag` too late to the microphone.
  const cps = 0.5, lag = 0.137, zero = 100, start = 99.2, secs = 40, x = new Float32Array(secs * R);
  for (let bar = 0; bar < 19; bar++) x[Math.round((zero + bar / cps + lag - start) * R)] = 1;
  for (const wraps of [false, true]) {
    const marks = [];
    for (let t = zero + 0.011; t < start + secs - 0.02; t += 1 / 60) { const bar = (t - zero) * cps; marks.push({ t, bar: wraps ? bar % 8 : bar, cps }); }
    const r = K.roundsIn(marks, start, R, x.length, lag, 8);
    assert.equal(r.length, 3, "one for each time round");
    let claps = 0;
    for (const one of r) for (let i = one.from; i < one.to; i++) if (x[i]) { const bar = one.at + ((i - one.from) / R) * one.cps; near(bar, Math.round(bar), 0.0002, "a clap is on its bar"); if (bar > -0.01 && bar < 7.9) claps++; }
    assert.equal(claps, 19, "and none is lost");
    assert.ok(r[0].at <= 0, "the first one is there from its very beginning");
  }
  assert.deepEqual(K.roundsIn([], start, R, R, 0.1, 8), []);
});
part("lag", () => {
  for (const lag of [0.008, 0.045, 0.21]) {
    const x = new Float32Array(4 * R), clicks = [0.1, 0.6, 1.04, 1.6, 2.07, 2.6];
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() - 0.5) * 0.01 + 0.05 * Math.sin(i / 90);
    for (const c of clicks) for (let i = 0; i < 0.05 * R; i++) x[Math.round((c + lag) * R) + i] += 0.2 * Math.sin((2 * Math.PI * 1760 * i) / R) * Math.exp(-i / R / 0.008);
    near(K.lagIn(x, R, clicks), lag, 0.0015, "the delay");
  }
  assert.equal(K.lagIn(Float32Array.from({ length: 4 * R }, () => (Math.random() - 0.5) * 0.1), R, [0.1, 0.6, 1.04, 1.6]), undefined, "noise is not a click");
});
/** Somebody who sings these keys, a little beside them. */
const voice = (keys, each = 0.5) => { const x = new Float32Array(keys.length * each * R); let phase = 0; keys.forEach((k, n) => { for (let i = 0; i < each * R; i++) { phase += (440 * 2 ** ((k - 69) / 12)) / R; const e = Math.min(1, i / 900, (each * R - i) / 2500); x[n * each * R + i] = 0.3 * e * (Math.sin(2 * Math.PI * phase) + 0.5 * Math.sin(4 * Math.PI * phase) + 0.3 * Math.sin(6 * Math.PI * phase)); } }); return x; };
part("sings", () => {
  const x = voice([60.35, 62.3, 63.4, 67.3, 65.35, 63.3]), key = { root: "C", mode: "minor" }, goals = [60, 62, 63, 67, 65, 63];
  const [y] = K.sung(x, R, key, "In tune");
  assert.equal(y.length, x.length, "as long as it was");
  const looks = K.follow(y, R);
  goals.forEach((g, n) => { const mine = looks.filter((l) => l.key !== undefined && l.at > n * 0.5 + 0.15 && l.at < n * 0.5 + 0.4).map((l) => l.key).sort((a, b) => a - b); near(mine[mine.length >> 1], g, 0.2, `note ${n}, where it was sung`); });
  assert.equal(K.sung(x, R, key, "Three of you").length, 2);
  for (const w of K.ways) assert.ok(K.sung(x, R, key, w.name)[0].every(Number.isFinite), w.name);
  assert.equal(K.sung(new Float32Array(R), R, key, "In tune"), undefined, "silence has no tune");
});
part("long", () => {
  const x = voice(Array.from({ length: 120 }, (_, i) => 57 + (i * 5) % 12 + 0.2)), from = performance.now();
  K.sung(x, R, { root: "A", mode: "minor" }, "In tune");
  const mid = performance.now();
  K.stretched([x], R, 1.1);
  console.log(`   a minute: sung in ${((mid - from) / 1000).toFixed(1)} s, stretched in ${((performance.now() - mid) / 1000).toFixed(1)} s`);
  assert.ok(performance.now() - from < 30000);
});
