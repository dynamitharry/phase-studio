// Sound Lab: instruments as standard Strudel, without a browser.
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {compile} from "./src/lib/patch/compile";export * from "./src/lib/patch/graph";export * from "./src/lib/patch/sound/voice";export {presets} from "./src/lib/patch/sound/presets";export {build as make} from "./src/lib/patch/examples";export {moduleOf} from "./src/lib/patch/modules";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const L = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
const env = { ...C, ...M, ...T, setcpm() {}, samples() {}, slider: (v) => C.pure(v), sliderWithID: (_, v) => C.pure(v) };
const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
function played(patch, bars = 4) {
  const labels = {};
  const { code } = L.compile(patch, "test");
  if (process.env.SHOW) console.log(code);
  const { output } = transpiler(code, { wrapAsync: false, addReturn: false });
  C.Pattern.prototype.p = function (id) {
    labels[id] = this.queryArc(0, bars).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), end: +(+h.whole.end).toFixed(5), ...h.value }));
    return this;
  };
  Function(...names, output)(...names.map((n) => env[n]));
  return Object.values(labels)[0];
}
const patch = (voice, values = {}, more = {}, cables = ["notes > tone > mixer"]) => L.make(["A", "minor"], { notes: ["chords"], tone: ["tone", { voice, ...values }], ...more }, cables);
const near = (a, b, e = 1e-3, m = "") => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m} ${a} is not ${b}`);

// --- every preset plays, and says the same as the drawing does ---
for (const p of L.presets) {
  const v = p.make();
  assert.deepEqual(L.cleanedVoice(JSON.parse(JSON.stringify(v))).base, v.base, p.name + " survives a file");
  const notes = played(patch(v));
  assert.ok(notes.length, p.name);
  const knobs = Object.fromEntries(v.macros.map((m) => [m.key, m.value])),
    at = L.settledAt(v, knobs, 1),
    e = notes[0];
  for (const x of notes) for (const [k, n] of Object.entries(x)) assert.ok(typeof n !== "number" || Number.isFinite(n), p.name + " " + k);
  near(e.attack, at.attack, 2e-3, p.name);
  near(e.release, at.release, 2e-2, p.name);
  if (v.filter.shape === "low") (near(e.cutoff, at.tone, 5e-3, p.name + " tone"), at.sweep && near(e.lpenv, at.sweep, 5e-3, p.name + " sweep"));
}
// --- a knob that is patched, and a hard note ---
{
  const v = L.presets[0].make();
  const still = played(patch(v, { m_1: 0.8 }))[0],
    moved = played(patch(v, {}, { m: ["macro", { value: 0.8 }] }, ["notes > tone > mixer", "m > tone.m_1"]))[0];
  for (const k of ["cutoff", "resonance", "lpdecay"]) near(moved[k], still[k], 5e-3, k);
  assert.ok(still.cutoff > played(patch(v, { m_1: 0 }))[0].cutoff * 3 && still.lpdecay < played(patch(v, { m_1: 0 }))[0].lpdecay, "Bite opens and shortens");
  const soft = (vel) => { const n = played(L.make(["A", "minor"], { notes: ["arp"], ch: ["chords"], tone: ["tone", { voice: v }] }, ["ch > notes > tone > mixer"])); return n; };
  assert.ok(soft().length);
}
// --- every way from everything to everything ---
{
  let n = 0;
  for (const from of [L.LFO, L.VELOCITY, "m_1"]) for (const d of L.dests) for (const depth of [0.4, -0.4]) for (const patched of from === "m_1" ? [false, true] : [false]) {
    let v = L.withMacro(L.plain("All"), "One");
    v.base.blend = 0.5;
    if (!L.fits(from, d.key)) continue;
    v = L.routed(v, from, d.key, depth);
    if (d.key === "sway") v = L.routed(v, L.LFO, "tone", 0.5);
    const e = played(patch(v, { m_1: 0.5 }, patched ? { m: ["macro", { value: 0.5 }] } : {}, ["notes > tone > mixer", ...(patched ? ["m > tone.m_1"] : [])]));
    assert.ok(e.length && e.every((x) => Object.values(x).every((y) => typeof y !== "number" || Number.isFinite(y)) && !Object.values(x).some((y) => y === undefined) && x.gain > 0), `${from} ${d.key} ${depth}`);
    n++;
  }
  assert.ok(n > 60);
}
// --- one at a time, sliding, and no more than so many ---
{
  const v = L.plain("Mono");
  v.play = { mono: true, glide: 0.1, voices: 0 };
  const notes = played(patch(v));
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i].at >= notes[i - 1].end - 1e-6, "one at a time");
  assert.ok(notes.some((e) => e.penv), "slides");
  v.play = { mono: false, glide: 0, voices: 2 };
  const two = played(patch(v));
  for (const e of two) assert.ok(two.filter((o) => o.at <= e.at + 1e-6 && o.end > e.at + 1e-6).length <= 2, "two at most");
}
// --- a Synth becomes an instrument that sounds the same ---
{
  const synth = L.make(["A", "minor"], { notes: ["chords"], syn: ["synth", { fm: 1 }] }, ["notes > syn > mixer"]), n = synth.nodes.find((k) => k.type === "synth");
  const before = played(synth), v = L.fromSynth(n.values, "Same"), after = played(patch(v, { octave: n.values.octave, level: n.values.level }));
  const show = (l) => l.map(({ at, end, note, s, gain, attack, decay, sustain, release, fmi }) => JSON.stringify({ at, end, note, s, gain, attack, decay, sustain, release, fmi })).sort();
  assert.deepEqual(show(after), show(before));
}
// --- a wave that is drawn comes back out as the same wave ---
{
  const s = L.source("drawn", 0, 0, Array.from({ length: L.POINTS }, (_, i) => 0.6 * Math.sin((i / L.POINTS) * 2 * Math.PI) + 0.3 * Math.sin((i / L.POINTS) * 6 * Math.PI + 1)));
  const c = L.cycleOf(s);
  c.forEach((x, i) => near(x, s.drawn[i], 0.01, "drawn"));
}
// --- files ---
{
  const bad = L.cleanedVoice({ name: 5, base: { tone: NaN, level: 9 }, macros: [{ key: "m_1", label: "<b>" }, { key: "x'y" }], routes: [{ from: "m_1", to: "constructor", depth: 1 }, { from: "lfo", to: "attack", depth: 1 }, { from: "m_1", to: "tone", depth: 5 }] });
  assert.equal(bad.macros.length, 1);
  assert.deepEqual(bad.routes.map((r) => [r.to, r.depth]), [["tone", 1]]);
  assert.equal(bad.base.level, 1);
}
console.log("Sound Lab writes what it shows");
