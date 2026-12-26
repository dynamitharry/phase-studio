// Logic Lab: what it decides, and that it decides the same every time. Without a browser.
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {compile} from "./src/lib/patch/compile";export * from "./src/lib/patch/graph";export * from "./src/lib/patch/logic/rules";export {rulesCode,keptCode} from "./src/lib/patch/logic/engine";export {modules} from "./src/lib/patch/modules";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const L = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
const env = { ...C, ...M, ...T, setcpm() {}, samples() {}, slider: (v) => C.pure(v), sliderWithID: (_, v) => C.pure(v) };
const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
const run = (code) => Function(...names, transpiler(code, { wrapAsync: false, addReturn: true }).output)(...names.map((n) => env[n]));
const kicks = (...bars) => `"<${bars.map((n) => (n ? `[${Array.from({ length: 8 }, (_, i) => (i < n ? "x" : "~")).join(" ")}]` : "~")).join(" ")}>"`;
const PHRASE = 'n("0 1 2 3 4 5 6 7")',
  CHORDS = 'n("<[0,2,4] [3,5,7]>")',
  scale = [0, 2, 3, 5, 7, 8, 10];
function machine(change = (r) => r, o = {}, values = {}) {
  const rules = L.cleanedRules(change(structuredClone(L.answering())));
  const v = L.minded({ rules, seed: 1, ...values });
  return run(L.rulesCode(v, { phrase: PHRASE, heard: kicks(3, 3, 3, 3), chords: CHORDS, control: "0", parts: [16], count: "scale", phraseCount: "scale", chordCount: "scale", scale, root: 9, ...o }));
}
const told = (p, n = 12, from = 0) => Array.from({ length: n }, (_, b) => p.trace(b + from));
const path = (p, n, from) => told(p, n, from).map((d) => d.to).join(" ");

// --- the threshold ---
assert.equal(path(machine(), 8), "answer answer fill answer answer fill answer answer", "two answers and then a fill, with 3 kicks");
assert.equal(path(machine(undefined, { heard: kicks(4) }), 5), "answer root root root root", "4 kicks are a busy bar");
assert.equal(path(machine(undefined, { heard: kicks(5) }), 5), "answer root root root root");
assert.equal(path(machine(undefined, { heard: kicks(4) }, { k_kicks: 5 }), 4), "answer answer fill answer", "the knob moves the threshold");
// Two sparse bars, and then a busy one: the busy bar wins, and the fill waits for the next quiet bar.
assert.equal(path(machine(undefined, { heard: kicks(3, 5, 3, 3, 3, 3) }), 6), "answer answer root fill answer answer");
// --- silence, and nothing connected, are not the same ---
assert.equal(machine(undefined, { heard: "silence" }).trace(3).seen.busy[2], 0);
assert.equal(machine(undefined, { heard: undefined }).trace(3).seen.busy[2], null);
// --- what is heard together counts once ---
assert.equal(machine(undefined, { heard: 'stack("x x x", "x x x")' }).trace(1).hits.length, 3);
// --- the same answer however it is asked ---
{
  const a = machine((r) => ((r.rules[1].to = [["fill", 1], ["root", 1], ["answer", 1]]), r)),
    b = machine((r) => ((r.rules[1].to = [["fill", 1], ["root", 1], ["answer", 1]]), r));
  const show = (p, x, y) => p.queryArc(x, y).filter((h) => h.hasOnset()).map((h) => [+h.whole.begin, +h.whole.end, h.value.n, h.value.velocity].join()).sort();
  const whole = show(a, 0, 40);
  for (let i = 39; i >= 0; i--) for (const s of [0, 0.25, 0.5, 0.75]) (b.queryArc(i + s - 0.1, i + s + 0.4), b.queryArc(i + s, i + s + 0.25));
  assert.deepEqual(show(b, 0, 40), whole, "overlapping questions, backwards");
  const pieces = [];
  for (let i = 0; i < 40; i += 0.125) pieces.push(...show(b, i, i + 0.125));
  assert.deepEqual(pieces.sort(), whole, "in small pieces");
  assert.notEqual(path(a, 60), path(machine((r) => ((r.rules[1].to = [["fill", 1], ["root", 1], ["answer", 1]]), r), {}, { seed: 2 }), 60), "another seed");
  const seldom = machine((r) => ((r.rules[1].when = []), (r.rules[1].to = [["fill", 1], ["answer", 3]]), r)),
    share = told(seldom, 400).filter((d) => d.to === "fill").length / 400;
  assert.ok(share > 0.18 && share < 0.32, "weights " + share);
}
// --- the notes ---
{
  const p = machine(undefined, { heard: kicks(4) }), root = p.trace(1).notes;
  assert.deepEqual(root.map((n) => n.slice(0, 3)), [[0, 0.5, 3]], "the lowest note of the chord there is, on one");
  const gaps = machine(undefined, { heard: kicks(3) }).trace(1);
  assert.ok(gaps.notes.length && gaps.notes.every(([at, long]) => gaps.hits.every((k) => Math.abs(k - at) > 0.03 && !(k > at && k < at + long - 1e-6))), "between the kicks");
  assert.ok(gaps.notes.every(([, , x]) => [3, 5, 7].includes(((x - 3) % 7 + 7) % 7 + 3)), "in the chord");
  assert.ok(machine(undefined, { chords: undefined }).trace(2).notes.length, "a missing chord still fills");
  assert.equal(machine(undefined, { phrase: undefined }).trace(1).notes.length, 0, "no phrase is no answer");
  const fill = machine(undefined, { heard: kicks(3) }).trace(2);
  assert.ok(fill.notes.filter((n) => n[0] >= 0.5).length === 8);
  // Notes with names, and notes in MIDI.
  const named = machine(undefined, { phrase: 'note("a3 c4 e4")', chords: 'note("[a2,c3,e3]")', count: "pitch", phraseCount: "pitch", chordCount: "pitch", heard: "silence" });
  assert.ok(named.queryArc(0, 1).every((h) => typeof h.value.note === "number" && [9, 0, 4].includes(h.value.note % 12)));
}
// --- memory ---
{
  const by = (reset, parts) => told(machine((r) => ({ ...r, reset }), { parts }), 12).map((d) => d.from);
  assert.deepEqual(by(4, [16]), [0, 0, 0, 0, 4, 4, 4, 4, 8, 8, 8, 8]);
  assert.deepEqual(by(-1, [3, 5]), [0, 0, 0, 3, 3, 3, 3, 3, 8, 8, 8, 11]);
  assert.equal(machine().trace(700).from, 512);
  const cool = machine((r) => ((r.rules = [{ id: "z", when: [], to: [["fill", 1]], cool: 2, now: true }]), r));
  assert.equal(path(cool, 8), "answer fill answer answer fill answer answer fill");
  const stays = machine((r) => ((r.states[1].stay = 3), (r.rules = [{ id: "z", when: [], to: [["fill", 1]], cool: 0, now: false }]), r));
  assert.equal(path(stays, 6), "answer answer answer fill fill fill");
  assert.equal(path(machine((r) => ({ ...r, force: "root" })), 4), "root root root root");
  assert.equal(path(machine((r) => ({ ...r, rules: r.rules.map((q) => ({ ...q, off: true })) }), { heard: kicks(6) }), 4), "answer answer answer answer");
  assert.equal(path(machine((r) => ({ ...r, rules: [{ id: "c", when: [L.cond("cc", "control", "at least", 50)], to: [["root", 1]], cool: 0, now: true }], knobs: [] }), { control: '"<0 1>"' }), 4), "answer root answer root");
  const t = performance.now();
  machine().trace(511);
  assert.ok(performance.now() - t < 400, "far into a song it is still quick");
}
// --- the bars that were played can be kept ---
{
  const p = machine(undefined, { heard: kicks(3, 4, 5, 2) }),
    list = told(p, 8).flatMap((d) => d.notes.map(([a, l, x, f]) => [a + d.bar, l, x, f])),
    clean = L.cleanedNotes(list, 8, 512);
  const again = run(L.keptCode(clean, 8));
  const show = (q) => q.queryArc(0, 8).filter((h) => h.hasOnset()).map((h) => [(+h.whole.begin).toFixed(4), (+h.whole.end).toFixed(4), h.value.n, h.value.velocity.toFixed(2)].join()).sort();
  assert.deepEqual(show(again), show(p), "kept as it was played");
  const odd = [[0.1, 1.3, 0, 1], [0.5, 0.2, 3, 0.5], [1.75, 0.25, 4, 1]];
  assert.equal(run(L.keptCode(odd, 2)).queryArc(0, 2).filter((h) => h.hasOnset()).length, 3);
}
// --- files ---
{
  const bad = L.cleanedRules({ states: [{ id: "constructor", plays: "rest" }, { id: "a'b", plays: "rest" }, { id: "ok", plays: "toString" }, { id: "fine", plays: "rest", name: "');alert(1)//" }], rules: [{ id: "x", to: [["fine", 1]], when: [{ id: "c", fact: "__proto__" }] }] });
  assert.deepEqual(bad.states.map((s) => s.id), ["fine"]);
  assert.ok(!L.rulesCode(L.minded({ rules: bad, seed: 1 }), { control: "0", parts: [4], count: "scale", phraseCount: "scale", chordCount: "scale", scale, root: 0 }).includes("alert"));
  for (const s of L.starts) assert.deepEqual(L.cleanedRules(JSON.parse(JSON.stringify(s.make()))), L.cleanedRules(s.make()), s.name);
  assert.equal(L.withoutState(L.answering(), "fill").rules.length, 1);
}
console.log("Logic Lab decides as it should");
