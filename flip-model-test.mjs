// Flip without a browser: a record with a known tempo is cut up, and what comes out is held against it.
// node flip-model-test.mjs [part ...]
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import { transpiler } from "@strudel/transpiler";
const made = await build({
  stdin: { contents: 'export * from "./src/lib/flip/find";export * from "./src/lib/flip/flips";export {madeUp} from "./src/lib/flip/record";export {song,beats as kits} from "./src/lib/flip/song";export {build as make} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned} from "./src/lib/patch/graph";', resolveDir: process.cwd() },
  bundle: true, format: "esm", write: false,
});
const F = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")), only = process.argv.slice(2);
const part = async (name, run) => { if (only.length && !only.includes(name)) return; await run(), console.log("ok " + name); };
const env = { ...C, ...M }, names = Object.keys(env).filter((k) => { try { return Function(k, ""), true; } catch { return false; } });
/** What is played between two bars, as Strudel itself reads it. */
const played = (code, to, cps = 0.5) => {
  const p = Function(...names, transpiler(code, { wrapAsync: false }).output)(...names.map((n) => env[n]));
  return p.queryArc(0, to, { _cps: cps }).filter((h) => h.hasOnset()).map((h) => ({ at: +h.whole.begin, long: +h.whole.duration, ...h.value })).sort((a, b) => a.at - b.at);
};
const RATE = 44100, record = F.madeUp(RATE), mono = F.one(record.sides), BAR = 240 / 88;
/** The same record, faster or slower, begun somewhere in the middle of it, and for longer. */
const other = (speed, from = 0, sway = 0, seconds = 30) => {
  const y = new Float32Array(seconds * RATE), loop = Math.round(4 * BAR * RATE);
  let at = from * RATE;
  for (let i = 0; i < y.length; i++) (y[i] = mono[Math.floor(at) % loop]), (at += speed * (1 + sway * Math.sin(i / RATE / 3)));
  return y;
};
const near = (a, b, by, says) => assert.ok(Math.abs(a - b) <= by, `${says}: ${a} and not ${b}`);

await part("beats", async () => {
  for (const [speed, from, sway] of [[1, 0, 0], [0.85, 0, 0], [1, 1.37, 0], [1.2, 0.5, 0], [1.45, 2, 0], [1.15, 3.1, 0.015]]) {
    const f = F.beatsIn(other(speed, from, sway), RATE), says = `${speed} from ${from}`, bar = BAR / speed, one = ((BAR - (from % BAR)) % BAR) / speed;
    assert.ok(!f.loose, says);
    near(f.bpm, 88 * speed, sway ? 1.5 : 0.1, says);
    // The first bar begins where it did, or some whole bars later.
    const off = (((f.beats[f.first] - one) % bar) + bar) % bar;
    near(Math.min(off, bar - off), 0, sway ? 0.02 : 0.004, says + ", the one");
  }
});
await part("loose", async () => {
  // What has no beat is still cut into even bars, and silence is nothing.
  const drop = F.dice(3), rain = Float32Array.from({ length: RATE * 5 }, () => (drop() - 0.5) * 0.2), door = new Float32Array(RATE);
  for (let i = 0; i < 9000; i++) door[i + 300] = Math.sin(i / 20) * Math.exp(-i / 2000);
  for (const x of [rain, door]) {
    const f = F.beatsIn(x, RATE);
    assert.ok(f.loose && f.bpm >= 70 && f.bpm < 280 && (f.beats.length - 1) % 4 === 0, `${f.bpm}, ${f.beats.length}`);
    near(f.beats.at(-1), x.length / RATE, 1e-6, "all of it");
    assert.ok(F.cut([x], RATE, f.beats, F.bestLoop(f, 1), 1).sound[0].every(Number.isFinite));
  }
  for (const x of [new Float32Array(RATE * 3), new Float32Array(0), new Float32Array(99)]) assert.equal(F.beatsIn(x, RATE), undefined);
});
await part("cut", async () => {
  const f = F.beatsIn(mono, RATE);
  for (const bars of [1, 2, 4]) {
    const from = F.bestLoop(f, bars), c = F.cut(record.sides, RATE, f.beats, from, bars);
    assert.equal(c.sound.length, 2);
    near(c.sound[0].length / RATE, bars * BAR, 0.01, bars + " bars long");
    near(c.bpm, 88, 0.1, "as fast");
    assert.equal(from % 4, f.first % 4, "it begins on a one");
    // Round it goes, and the seam is no larger a step than others.
    const x = c.sound[0], step = (i) => Math.abs(x[i % x.length] - x[i - 1]);
    let most = 0;
    for (let i = 1; i < x.length; i++) most = Math.max(most, step(i));
    assert.ok(step(x.length) <= most, "the seam");
    const p = F.piecesOf(x, RATE, 16);
    assert.ok(p.length === 16 && p.every((k) => [k.hit, k.loud, k.low].every((v) => v >= 0 && v <= 1)));
  }
  // No piece has the beginning of the next one at its end.
  const x = F.cut([mono], RATE, f.beats, 0, 2).sound[0], ms = RATE / 1000, loud = (a, b) => { let e = 0; for (let i = Math.round(a); i < b; i++) e = Math.max(e, Math.abs(x[(i + x.length) % x.length])); return e; };
  for (const k of [2, 5, 6, 8, 10, 13, 14]) { const at = (k * x.length) / 16; assert.ok(loud(at - 3 * ms, at - 0.5 * ms) < loud(at, at + 12 * ms) * 0.75, `piece ${k + 1} is heard too early`); }
});
await part("flips", async () => {
  const f = F.beatsIn(mono, RATE), p = F.piecesOf(F.cut([mono], RATE, f.beats, 0, 2).sound[0], RATE, 16), plain = F.plainOrder();
  for (const { name } of F.flips) {
    const seen = new Set();
    for (let turn = 0; turn < 12; turn++) {
      const o = F.flipped(name, p, turn);
      assert.ok(o.order.length === 32 && o.turn.length === 32 && o.order.every((v) => Number.isInteger(v) && v >= -1 && v < 16) && o.turn.every((v) => [0, 1, 2, 3].includes(v)), name);
      assert.deepEqual(F.flipped(name, p, turn), o, name + " comes back the same");
      assert.ok(o.order[0] >= 0, name + " begins with something");
      if (name !== "As it was") assert.notDeepEqual(o, plain, name);
      seen.add(JSON.stringify(o));
    }
    assert.ok(name === "As it was" ? seen.size === 1 : seen.size > 5, `${name} has ${seen.size} ways`);
  }
});
await part("module", async () => {
  const write = (values) => { const g = F.make(["C", "major"], { a: ["chop", { sound: "own_x", ...values }] }, ["a > mixer"]), c = F.compile(g), id = g.nodes.find((n) => n.type === "chop").id; assert.equal(F.compile(F.cleaned(JSON.parse(JSON.stringify(g)))).code, c.code); return c.probes[id]; };
  // Left alone it is the recording, one bar at a time, and as fast as the music.
  const plain = played(write({}), 4);
  assert.deepEqual(plain.map((e) => [e.at, e.long, e.begin, e.end]), [[0, 1, 0, 0.5], [1, 1, 0.5, 1], [2, 1, 0, 0.5], [3, 1, 0.5, 1]]);
  for (const e of plain) (assert.equal(e.unit, "c"), near(e.speed, 0.25, 1e-9, "half the recording in two seconds"));
  const o = F.plainOrder();
  (o.order[1] = -1), (o.order[2] = 9), (o.turn[3] = 1), (o.turn[4] = 2), (o.turn[5] = 3);
  const e = played(write(o), 1), at = (t) => e.find((k) => Math.abs(k.at - t) < 1e-6);
  assert.ok(!at(1 / 8), "a rest");
  near(at(2 / 8).begin, 9 / 16, 1e-5, "another piece");
  // Backwards it is found from the other end of the recording, and runs the other way.
  near(at(3 / 8).begin, 1 - 4 / 16, 1e-5, "backwards"), near(at(3 / 8).end, 1 - 3 / 16, 1e-5, "backwards"), assert.ok(at(3 / 8).speed < 0);
  assert.equal(e.filter((k) => k.at >= 4 / 8 - 1e-6 && k.at < 5 / 8 - 1e-6).length, 2), assert.equal(e.filter((k) => k.at >= 5 / 8 - 1e-6 && k.at < 6 / 8 - 1e-6).length, 4);
  for (const k of e.filter((k) => k.at >= 4 / 8 - 1e-6 && k.at < 6 / 8 - 1e-6)) near(k.speed, 0.25, 1e-4, "a roll is as high as the rest");
  near(played(write({ tune: 12 }), 1)[0].speed, 0.5, 1e-9, "an octave up");
  for (const bars of [1, 2, 4]) for (const length of [16, 32]) { const long = (length * bars) / 16, all = played(write({ bars, length }), long); near(all.reduce((s, k) => s + k.long, 0), long, 1e-6, `${bars} bars, ${length} steps`); }
  // What comes from a strange file is never code.
  const bad = F.cleaned({ ...F.make(["C", "major"], { a: ["chop"] }, ["a > mixer"]) });
  bad.nodes.find((n) => n.type === "chop").values.sound = 'x");alert(1);("';
  assert.ok(!F.compile(bad).code.includes("alert"));
  for (const k of F.kits) { const c = F.compile(F.song({ ...F.plainOrder(), sound: "own_x", bars: 2, tune: 0, drums: k.name, tone: 0.7 })).code; assert.ok(c.includes("own_x") && !/\bNaN/.test(c), k.name); assert.equal(c.includes("sbd"), !!k.rows, k.name); }
});
