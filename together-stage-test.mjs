// Playing together as a performance: heard before it is sent, held for a moment, drawn for a fader, and looked through afterwards.
// node together-stage-test.mjs [ear] [listen] [hold] [curves] [bend] [shape] [--webkit]
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
import { chromium, webkit } from "playwright";
import { bare, bundle, by, drag, failures, finish, gathered, node, notes, pause, play, same, saved, sayYes, spot, takes, until, whole } from "./together/people.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), PASS = "Pass It On";
/** What the song plays, out of its own code. */
function played(code, from, to) {
  const tracks = {}, env = { ...C, ...M, ...T, ...Object.fromEntries("postgain orbit lpf lpq clip release duckorbit velocity pan gain".split(" ").filter((k) => !C[k]).map((k) => [k, C.registerControl(k)])), setcpm() {}, samples() {}, slider: (v) => C.pure(v) };
  C.Pattern.prototype.p = function (id) { tracks[id] = this.queryArc(from, to).filter((h) => h.hasOnset()).map((h) => [+(+h.whole.begin).toFixed(4), typeof h.value.note === "string" ? C.noteToMidi(h.value.note) : h.value.note, +(h.value.velocity ?? 1).toFixed(3)]).sort((a, b) => a[0] - b[0]); return this; };
  const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
  Function(...names, transpiler(code, { wrapAsync: false, addReturn: false }).output)(...names.map((n) => env[n]));
  return Object.values(tracks);
}
by(chromium, webkit, wk);
const parts = {
  async ear() {
    // What somebody hears in their telephone has the notes and the time of the song, to the last of them.
    const m = await bundle('export * from "./src/lib/together/play"; export {told} from "./src/lib/together/score"; export {sourcesOf,sourceFor,earOf} from "./src/lib/together/source"; export {compile} from "./src/lib/patch/compile"; export {build} from "./src/lib/patch/examples"; export {cleanedKit} from "./src/lib/sampler/kit"; export {normalize} from "./src/lib/patch/expansion";');
    const n = null, full = (k, v) => Array(k).fill(v), some = (k, or, at) => Object.assign(full(k, or), at);
    const cases = {
      steps: [{ a: ["steps", { length: 7, beat: 8, bars: 1, notes: [0, n, 2, 9, n, 12, 4], force: [1, 1, 0.5, 1, 1, 0.3, 1], holds: [0, 1, 0, 0, 1, 0, 0] }], s: ["synth", { octave: 2 }] }, ["a > s > mixer"]],
      swung: [{ a: ["steps", { length: 8, bars: 1, swing: 0.3, notes: [0, 1, 2, 3, 4, 5, 6, 7] }], s: ["synth", {}] }, ["a > s > mixer"]],
      fine: [{ a: ["steps", { length: 8, bars: 2, register: -1, notes: [0, n, 2, 3, 4, n, 6, 7], poly: some(64, 0, { 2: 0b10100 }), roll: some(64, 1, { 3: 3 }), shift: some(64, 0, { 4: 0.25, 0: -0.25 }) }], s: ["synth", {}] }, ["a > s > mixer"]],
      drums: [{ d: ["drums", { swing: 0.2, lengths: [16, 12, 16, 5, 16], rotate: [0, 0, 0, 3, 0], mute: [0, 0, 0, 0, 1] }] }, ["d > mixer"]],
      ring: [{ e: ["euclid", { pulses: 5, steps: 8, turn: 3 }], a: ["steps", { length: 4, bars: 1, notes: [0, 2, n, 5] }], s: ["synth", {}] }, ["a > s > mixer", "e > s.rhythm"]],
      chords: [{ c: ["chords", { chords: [0, 3, 4, 5], count: 4, bars: 1, voices: 4 }], s: ["synth", {}] }, ["c > s > mixer"]],
      rich: [{ c: ["chords", { chords: [0, 3, 4, 5], count: 3, bars: 2, voices: 3, leading: 1, inversion: some(32, 0, { 1: 1 }), duration: some(32, 1, { 0: 2 }) }], s: ["synth", {}] }, ["c > s > mixer"]],
      kept: [{ a: ["kept", { bars: 2, steps: "semitones", notes: [[0, 0.25, 3, 0.8], [0.3, 0.1, 7, 0.5], [1.75, 0.5, -2, 1]] }], s: ["synth", {}] }, ["a > s > mixer"]],
      pads: [{ p: ["pads", { kit: m.cleanedKit({ bars: 1, swing: 0.4, pads: [{ sound: "bd" }, { sound: "sd" }], hits: [{ at: 0, pad: 0, force: 1, long: 1, up: 0 }, { at: 3, pad: 1, force: 0.5, long: 1, up: 0 }, { at: 9, pad: 0, force: 1, long: 1, up: 0 }] }) }] }, ["p > mixer"]],
      arp: [{ c: ["chords", { chords: [0, 3], count: 2 }], r: ["arp", { direction: "Bounce", octaves: 2, length: 6, rate: 2 }], s: ["synth", {}] }, ["c > r > s > mixer"]],
    };
    for (const [name, [nodes, cables]] of Object.entries(cases)) {
      const p = m.build(["A", "minor"], nodes, cables, [{ name: "A", length: 4 }]), voice = p.nodes.find((k) => ["synth", "drums", "pads"].includes(k.type)), from = m.sourcesOf(p, voice.id), ear = m.earOf(p, voice.id, from.map((n) => ({ n })));
      const all = from.map((k) => ({ ...m.sourceFor(p, k, voice, [voice.id]), id: k.id })), data = (id) => { const k = from.find((v) => v.id === id); return m.told(k.type, m.normalize(k.type, k.values)); };
      const mine = m.heardOf(all, data, ear, 0, 8).flatMap((k) => (k.notes.length ? k.notes : [undefined]).map((v) => [+k.at.toFixed(4), v, +k.force.toFixed(3)])), theirs = played(m.compile(p).code, 0, 8)[0];
      const say = (list) => list.map(([at, v]) => at.toFixed(3) + (ear.as !== "synth" ? "" : " " + v)).sort().join("|");
      assert.ok(mine.length > 7, name), assert.equal(say(mine), say(theirs), name);
      if (name === "steps") assert.deepEqual(mine.map((k) => k[2]), theirs.map((k) => k[2]), "and as hard");
      // In two halves it is the same as in one, so that nothing is played twice or left out.
      const halves = []; for (let t = 0; t < 8; t += 0.07) halves.push(...m.heardOf(all, data, ear, t, Math.min(8, t + 0.07)));
      assert.equal(halves.length, m.heardOf(all, data, ear, 0, 8).length, name + " in pieces");
    }
    // What cannot be the same is said.
    const q = m.build(["A", "minor"], { a: ["steps", {}], t: ["tone", {}, "Glass"], e: ["delay", {}, "Long echo"], p: ["pads", {}] }, ["a > t > e > mixer", "p > mixer"], [{ name: "A", length: 4 }]), by_ = (t) => { const k = q.nodes.find((v) => v.type === t); return m.earOf(q, k.id, m.sourcesOf(q, k.id).map((n) => ({ n }))); };
    assert.match(by_("tone").swap, /Glass/), assert.deepEqual(by_("tone").plain, ["Long echo"]), assert.match(by_("pads").swap, /recordings/);
  },
  async listen() {
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira");
    await mira.evaluate(() => { window.hits = []; for (const of of [OscillatorNode, AudioBufferSourceNode]) { const s = of.prototype.start; of.prototype.start = function (at, ...more) { window.hits.push([performance.now() + (at - this.context.currentTime) * 1000, this.frequency?.value]); return s.call(this, at, ...more); }; } });
    await takes(mira, "Bass");
    const hits = () => mira.evaluate(() => window.hits), heard = () => h.evaluate(() => window.told.length);
    await pause(400), assert.equal((await hits()).length, 0, "nothing sounds before somebody asks for it");
    // The song stands still, and B is listened to all the same. Nobody else hears it.
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor(), await mira.getByRole("button", { name: "Clear" }).click(), await same(() => notes(mira), [], "B is empty"), await drag(mira, await spot(mira, 0, 7)), await same(() => notes(mira), [[0, 7, 1]], "and has one note");
    const before = await heard();
    await mira.getByRole("button", { name: "Listen to B here" }).click(), await mira.getByText("Only you hear this.").waitFor(), await until(async () => (await hits()).length >= 2, "it is heard here", 9000);
    assert.equal(await heard(), before, "and not where the song is");
    // E1 is 41.2 Hz, and an octave up is the seventh step.
    assert.ok((await hits()).every(([, hz]) => Math.abs(hz - 82.4) < 0.5), JSON.stringify((await hits()).slice(0, 3)));
    // With the song it is in time with it. Both pages are on one computer, and their clocks can be compared.
    await play(h), await pause(1500), await mira.evaluate(() => (window.hits = []));
    const bar = 240 / 118, zero = await h.evaluate(() => performance.timeOrigin), off = await mira.evaluate(() => performance.timeOrigin) - zero;
    await until(async () => (await hits()).length >= 3, "it goes on", 16000);
    const at = (await hits()).map(([v]) => (v + off) / 1000), gaps = at.slice(1).map((v, i) => v - at[i]);
    console.log(`   every two bars, ${gaps.map((g) => ((g - bar * 2) * 1000).toFixed(1)).join(" and ")} ms from it`);
    assert.ok(gaps.every((g) => Math.abs(g - bar * 2) < 0.03), gaps.join());
    // Another note, and it is the next that is heard. What is stopped is quiet at once, and a page that is put away as well.
    await mira.getByRole("button", { name: "Stop listening here" }).click(), await pause(200); const n = (await hits()).length; await pause(1200), assert.equal((await hits()).length, n, "stopped");
    await mira.getByRole("button", { name: "Listen to B here" }).click(), await pause(200), await mira.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }), document.dispatchEvent(new Event("visibilitychange")); }), await mira.getByRole("button", { name: "Listen to B here" }).waitFor();
    // A sampler cannot sound like itself here. It is said, and somebody has to agree.
    await mira.getByRole("button", { name: "Choose something else" }).click(), await takes(mira, "Hands", "Sequence"), await mira.evaluate(() => { delete document.hidden; window.hits = []; }), await mira.getByRole("button", { name: "Listen to A here" }).click(), await mira.getByText("recordings stay with the song").waitFor(), await pause(600), assert.equal((await hits()).length, 0, "nothing in its place without a yes");
    await mira.getByRole("button", { name: "Listen with a plain sound" }).click(), await until(async () => (await hits()).length > 4, "then it is heard"), await mira.getByText("A plain sound stands in").waitFor();
    await t.done();
  },
  async hold() {
    // A finger on a telephone makes a beat go round, and it ends with the finger, or with the telephone.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), bar = 240 / 118;
    await takes(mira, "Bass", "Sequence"), await mira.getByRole("button", { name: "Wherever A is" }).click(), await mira.getByRole("button", { name: "Clear" }).click(), await same(() => notes(mira), [], "nothing"), await drag(mira, await spot(mira, 0, 7)), await same(() => notes(mira), [[0, 7, 1]], "one note in two bars");
    await h.evaluate(() => {
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (at, ...more) { if (this.context instanceof AudioContext) (window.ac = this.context), (window.lastNote = at); return start.call(this, at, ...more); };
      const to = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (b, ...more) { if (b instanceof DelayNode) window.delays = [...(window.delays ?? []), [b.delayTime.value, b.context.currentTime]]; return to.call(this, b, ...more); };
    });
    const bass = h.locator('[data-module="mixer"] [data-channel]', { hasText: "Ba" });
    await play(h);
    const only = h.getByRole("button", { name: /^Solo (Filter|Bass)/ }); console.log("   solo:", await only.count(), await bass.count());
    await only.first().evaluate((e) => e.click());
    await mira.getByRole("tab", { name: "Play" }).click(), await pause(bar * 2200);
    /** The sound of the whole song for a while, in tenths of a beat. */
    const listen = (ms) => h.evaluate(async (ms) => { const all = []; for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 15))) all.push([window.ac.currentTime, parseFloat(document.querySelector(".db").textContent.replace("−∞", "-200").replace("−", "-"))]); return all; }, ms);
    const before = async () => { const ms = await h.evaluate((two) => { let at = window.lastNote; while (at < window.ac.currentTime + 0.35) at += two; window.due = at; return (at - window.ac.currentTime) * 1000; }, bar * 2); await pause(ms - 170); return h.evaluate(() => window.due); };
    const button = mira.getByRole("button", { name: "Repeat 1/4 while held" }), finger = (type) => button.dispatchEvent(type, { pointerId: 5, pointerType: "touch", bubbles: true });
    const due = await before(); await finger("pointerdown");
    const loud = await listen(bar * 1350), beat = bar / 4, top = (k) => Math.max(...loud.filter(([at]) => at > due + k * beat && at < due + (k + 1) * beat).map(([, v]) => v));
    console.log("   each beat while it is held:", [0, 1, 2, 3, 4].map((k) => top(k).toFixed(1)).join(" "));
    assert.ok([1, 2, 3, 4].every((k) => Math.abs(top(k) - top(0)) < 3), "it goes round"), assert.equal(await h.evaluate(() => window.delays.length > 0 && window.delays.every(([t]) => Math.abs(t - 240 / 118 / 4) < 1e-3)), true, "as long as a beat");
    await finger("pointerup"), await pause(450); const quiet = await listen(250); assert.ok(quiet.every(([, v]) => v < top(0) - 12), "let go, it is gone: " + quiet.map(([, v]) => v).join(" ")), await until(async () => !(await mira.getByText("Round").count()), "and says so");
    // The song has gone on beneath it, and the next note comes when it would have.
    const next = await before(), then = await listen(700); assert.ok(Math.max(...then.filter(([at]) => at > next && at < next + 0.4).map(([, v]) => v)) > top(0) - 3, "the next note is there");
    // The telephone is gone in the middle: no finger is lifted, and it ends all the same.
    await before(), await finger("pointerdown"), await pause(700), await mira.evaluate(() => { for (const s of window.lines) s.send = () => {}; WebSocket.prototype.send = () => {}; });
    await pause(3200); const end = await h.evaluate(() => window.lastNote), rest = (await listen(bar * 2000)).filter(([at]) => ((at - end) % (bar * 2) + bar * 2) % (bar * 2) > 1.1); assert.ok(rest.length > 20 && rest.every(([, v]) => v < top(0) - 12), "nobody holds on for a telephone that is gone");
    // A throw. It is the one with the song who puts the knob back, and then there is nothing to decide.
    const otto = await t.guest("Otto"); await takes(otto, "Effects");
    const stand = () => otto.getByRole("slider", { name: /Room/ }).first().getAttribute("aria-valuenow"), was = await stand(), fling = otto.getByRole("group", { name: "Throws" }).getByRole("button").first();
    await fling.dispatchEvent("pointerdown", { pointerId: 6, pointerType: "touch", bubbles: true }), await same(stand, "85", "thrown"), await otto.close(), await pause(1200);
    const ines = await t.guest("Ines"); await takes(ines, "Effects"), await same(() => ines.getByRole("slider", { name: /Room/ }).first().getAttribute("aria-valuenow"), was, "back where it was"), await until(async () => !(await t.side.locator(".trial", { hasText: "Effects" }).count()), "and nothing is on trial");
    await t.done();
  },
  async curves() {
    // A curve for a fader: it goes round with the song, is on trial like everything else, and the fader comes back softly.
    const m = await bundle('export * from "./src/lib/curves"; export * from "./src/lib/together/jam";');
    const c = (v, bars = 1) => ({ points: Array.from({ length: 16 }, (_, i) => v(i)), bars }), up = c((i) => i / 16, 2);
    assert.ok([0, 0.5, 1, 1.5, 7, -1.5].every((t) => Math.abs(m.curveAt(up, t) - ((((t / 2) % 1) + 1) % 1)) < 1e-9)), assert.ok(Math.abs(m.curveAt(up, 2 - 1 / 16) - 15 / 32) < 1e-9, "and round the end");
    const none = { fx: {}, values: {}, bindings: {} }, one = m.withCurve(none, "fx/track:a/b/Delay", up); assert.deepEqual(one.curves, { "track:a/b": { Delay: up } }), assert.deepEqual(m.withCurve(one, "fx/track:a/b/Delay"), none), assert.equal(m.curveIn(m.withCurve(one, "mix/track:a/b", up), "mix/track:a/b"), up);
    let j = m.drew(m.nothing(), "x", "mix/track:a", undefined, up); const down = c((i) => 1 - i / 16); j = m.drew(j, "x", "mix/track:a", up, down); assert.equal(j.drawn[0].base, undefined), assert.deepEqual(m.drew(j, "x", "mix/track:a", down, undefined), m.nothing());
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), otto = await t.guest("Otto"), bar = 240 / 118;
    await takes(mira, "The mixer"); await play(h), await h.getByRole("button", { name: /^Solo (Filter|Bass)/ }).first().evaluate((e) => e.click()), await until(async () => (await mira.getByRole("slider").count()) === 1, "only what is heard alone has a fader"), await pause(900); const before = await whole(h);
    const names = await mira.getByRole("slider").evaluateAll((a) => a.map((e) => e.getAttribute("aria-label"))), i = names.findIndex((n) => /bass/i.test(n)); assert.ok(i >= 0, names.join());
    await h.evaluate(() => { const s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (at, ...more) { if (this.context instanceof AudioContext) window.ac = this.context; return s.call(this, at, ...more); }; });
    const half = Array.from({ length: 16 }, (_, k) => (k < 8 ? 0.9 : 0.02)), strip = async (k) => (await whole(h)).controls.curves;
    await mira.getByRole("button", { name: "A curve for " + names[i] }).click();
    await mira.getByRole("group", { name: `Draw how ${names[i]} moves` }).scrollIntoViewIfNeeded(); const area = await mira.getByRole("group", { name: `Draw how ${names[i]} moves` }).boundingBox(); await drag(mira, [area.x + 3, area.y + 4], [area.x + area.width - 3, area.y + area.height - 4]);
    await mira.getByText("A curve moves it").waitFor().catch(async (e) => { await mira.screenshot({ path: (process.env.S ?? ".") + "/curve.png" }); throw e; });
    await mira.evaluate(([i, half]) => window.say({ curve: ["mixer", i, half, 1] }), [i, half]), await pause(1200);
    await mira.evaluate(([i, half]) => window.say({ curve: ["mixer", i, half.map(() => 0), 1, "somebody else"] }), [i, half]), await mira.getByText("The knobs are others now").waitFor();
    const heard = (ms) => h.evaluate(async (ms) => { const all = []; for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 15))) all.push([window.ac.currentTime, parseFloat(document.querySelector(".db").textContent.replace("−∞", "-200").replace("−", "-"))]); return all; }, ms);
    const list = await heard(bar * 3000), low = list.filter(([, v]) => v < -45), high = list.filter(([, v]) => v > -38); console.log(`   loud ${high.length}, soft ${low.length} of ${list.length}`);
    assert.ok(low.length > list.length * 0.25 && high.length > list.length * 0.25, "half of each bar is soft");
    // It is not in the song, and whoever else has that fader is told whose it is.
    assert.deepEqual((await whole(h)).controls, before.controls), await h.getByRole("button", { name: "Code", exact: true }).first().click(), await h.getByRole("button", { name: /^Curves of/ }).waitFor();
    await takes(otto, "Chords").catch(() => {});
    await mira.getByRole("button", { name: "Choose something else" }).click(), await takes(mira, "The mixer"), await mira.getByText("A curve moves it").waitFor();
    // Kept, and there after a reload. Then away with it: the sound comes back, and not with a jump.
    await t.side.getByRole("button", { name: "Keep The mixer" }).click(), await sayYes(h, "Keep"), await until(async () => !!(await strip()), "it is saved"); const kept = await strip(); assert.deepEqual(Object.values(kept)[0].Volume, { points: half, bars: 1 });
    h.on("dialog", (d) => d.accept()), await pause(500), await h.reload(), await h.locator(".lane").first().waitFor(), assert.deepEqual(await strip(), kept, "the same after a reload");
    await h.getByRole("button", { name: /^Curves of/ }).evaluate((e) => e.click()), await sayYes(h, "Stand still"), await until(async () => !(await strip()), "and it stands still"), assert.deepEqual((await whole(h)).mix, before.mix, "where it stood");
    await t.done();
  },
  async bend() {
    // Each knob by itself, back again, inside what is marked, and never what is pinned.
    const m = await bundle('export * from "./src/lib/together/shape"; export {told,heard,tones,allowed} from "./src/lib/together/score"; export {cleanedKit} from "./src/lib/sampler/kit"; export {normalize} from "./src/lib/patch/expansion"; export {build} from "./src/lib/patch/examples";');
    const tune = { root: 0, scale: [0, 2, 3, 5, 7, 8, 10], unit: "scale", base: 36 }, half = { ...tune, unit: "half" }, n = null, none = new Set();
    const fresh = { steps: { length: 16, bars: 2, notes: [0, n, n, 0, n, 4, n, n, 3, n, n, 3, n, 2, n, n], force: [1, 1, 1, 0.6, 1, 0.9, 1, 1, 1, 1, 1, 0.5, 1, 0.8, 1, 1] }, kept: { bars: 1, grid: "1/16", steps: "semitones", notes: [[0, 0.25, 0, 1], [0.3, 0.1, 3, 0.5], [0.5, 0.25, 7, 0.9], [0.8, 0.1, 10, 0.4]] }, drums: {}, pads: { kit: m.cleanedKit({ bars: 1, pads: [{ sound: "bd" }, { sound: "sd" }], hits: [{ at: 0, pad: 0, force: 1, long: 1, up: 0 }, { at: 3, pad: 1, force: 0.5, long: 1, up: 0 }, { at: 9, pad: 0, force: 1, long: 1, up: 0 }] }) }, euclid: { pulses: 5, steps: 8, turn: 0 }, chords: { chords: [0, 3, 4, 5], count: 4 } };
    const p = m.build(["C", "minor"], Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, [k, v]])), [], [{ name: "A", length: 4 }]);
    const data = Object.fromEntries(p.nodes.filter((k) => fresh[k.type]).map((k) => [k.type, m.told(k.type, m.normalize(k.type, k.values))])), all = { from: 0, to: 16, pins: none };
    const count = (t, d) => (t === "steps" || t === "kept" ? m.tones(t, d).length : t === "drums" ? d.rows.filter(Boolean).length : t === "pads" ? Object.keys(d["kit.hits"]).length : 0);
    for (const [type, d] of Object.entries(data)) {
      const t = type === "kept" ? half : tune;
      assert.deepEqual(m.bent(type, d, m.straight(3), all, t), [], type + " straight is nothing");
      for (let seed = 1; seed < 40; seed++) for (const key of m.bends[type]) for (const v of key === "chance" ? [0.4] : key === "register" ? [-7, 3] : key === "density" ? [-0.6, 0.6] : [0.7]) {
        const b = { ...m.straight(seed), [key]: v }, list = m.bent(type, d, b, all, t), next = m.heard(d, list), what = `${type} ${key} ${v} ${seed}`;
        for (const c of list) assert.ok(m.allowed(type, [c[0], c[1], c[2] ?? null]), what + " " + JSON.stringify(c)), c[0] === "notes" && type === "steps" && assert.ok(c[2] === null || Number.isInteger(c[2]), what);
        assert.deepEqual(m.bent(type, d, b, all, t), list, "the same twice");
        if (["steps", "kept", "drums", "pads"].includes(type)) {
          if (key === "density") assert.ok(v < 0 ? count(type, next) < count(type, d) : count(type, next) > count(type, d), what); else assert.equal(count(type, next), count(type, d), what + " has as many");
          // The first half only, with a pin in it.
          const at = type === "pads" || type === "drums" ? "0/0" : "0", area = { from: 0, to: 8, pins: new Set([at]) }, part = m.bent(type, d, b, area, t), where = (c) => (type === "steps" ? c[1] : type === "drums" ? c[1] % 16 : type === "pads" ? +String(c[1]).split("|")[0] : +String(c[1]).split("|")[0] * 16);
          for (const c of part) assert.ok(where(c) < 8, what + " is outside " + c), assert.ok(!(where(c) === 0 && (type === "steps" || type === "kept" || c[1] === 0 || c[1] === "0|0|0")), what + " moved the pin " + c);
        }
        if (type === "kept" && key !== "density") for (const k of Object.keys(next.notes)) assert.ok(tune.scale.includes((((+k.split("|")[1]) % 12) + 12) % 12), what + " leaves the key");
        if (type === "steps" && key === "notes") assert.ok(next.notes.every((v) => v === null || (v >= 0 && v <= 4)), "within what it had");
      }
      const role = m.roleOf(type, tune); if (type !== "euclid") for (const [id] of m.moves[role]) { const list = m.moved(type, d, id, all, t); assert.ok(list.length || id === "close", type + " " + id); for (const c of list) assert.ok(m.allowed(type, [c[0], c[1], c[2] ?? null]), id + JSON.stringify(c)); assert.ok(m.moved(type, d, id, { ...all, pins: new Set(Array.from({ length: 16 }, (_, i) => String(i))) }, t).length === 0, type + " " + id + " with everything pinned"); }
    }
    assert.ok(m.bent("steps", data.steps, { ...m.straight(1), density: -0.5 }, all, tune).every((c) => c[1] !== 0), "the first beat is the last to go");
  },
  async shape() {
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira", undefined, { width: 320, height: 568 });
    await takes(mira, "Bass", "Sequence"); const a = await notes(mira), before = await saved(h);
    await mira.getByRole("button", { name: "Wherever A is" }).click(), await mira.getByRole("button", { name: "Shape" }).click();
    await mira.getByRole("button", { name: "Mark steps" }).click(), await drag(mira, await spot(mira, 8, 6), await spot(mira, 15, 6)), await mira.getByText("Steps 9 to 16 change").waitFor();
    await mira.getByRole("button", { name: "Pin", exact: true }).click(), await mira.mouse.click(...(await spot(mira, 8, 6))), await mira.getByRole("button", { name: "Pin", exact: true }).click(), await mira.getByText("1 pinned place stays").waitFor();
    const box = await mira.locator(".roll .grid").boundingBox(); assert.ok(box.height > 120 && box.y > 0 && box.y + box.height < 568, "the notes are in sight on a small telephone: " + JSON.stringify(box));
    const sent = await mira.evaluate(() => window.sent.length);
    await mira.getByRole("slider", { name: "Notes", exact: true }).fill("0.6"), await until(async () => (await notes(mira)).length > a.length, "more of them"); const more = await notes(mira);
    assert.deepEqual(more.filter(([at]) => at < 9), a.filter(([at]) => at < 9), "what is not marked, and what is pinned, is as it was"), await pause(700), assert.equal(await mira.evaluate(() => window.sent.length), sent, "nothing has been sent");
    await mira.getByRole("slider", { name: "Notes", exact: true }).fill("0"), await same(() => notes(mira), a, "back with the knob");
    await mira.getByRole("button", { name: "Pickup" }).click(), await until(async () => (await notes(mira)).some(([at]) => at === 15), "a pickup"); const pick = await notes(mira);
    await mira.getByRole("button", { name: "Listen to A here" }).click(), await mira.getByText("Only you hear this").waitFor(), await mira.getByRole("button", { name: "Stop listening here" }).click();
    await mira.getByRole("button", { name: "Use it" }).click(), await same(() => notes(mira), pick, "it is used"), await until(async () => await mira.getByLabel("Everything has arrived").count(), "it arrived"), await pause(300);
    await mira.getByRole("button", { name: "Undo" }).click(), await same(() => notes(mira), a, "one step back is all of it");
    // Another instrument has pins of its own.
    await mira.getByRole("button", { name: "Choose something else" }).click(), await takes(mira, "Drums", "Sequence"), await mira.getByRole("button", { name: "Shape" }).click(), await mira.getByText("All of it may change.").waitFor();
    await mira.getByRole("button", { name: "No kick" }).click(), await same(() => mira.locator('[data-cell^="0/"][aria-pressed="true"]').count(), 0, "no kick"), await mira.getByRole("button", { name: "Leave it" }).click(), await same(() => mira.locator('[data-cell^="0/"][aria-pressed="true"]').count(), 3, "and it is back"), await pause(900);
    assert.deepEqual(bare(await saved(h)), bare(before), "and the song has nothing of it");
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await finish();
assert.deepEqual(failures, []);
console.log("Performing together works in " + (wk ? "WebKit" : "Chrome"));
