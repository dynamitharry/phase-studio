// Playing together as a performance: heard before it is sent, held for a moment, drawn for a fader, and looked through afterwards.
// node together-stage-test.mjs [ear] [listen] [hold] [curves] [bend] [shape] [items] [review] [lent] [knob] [times] [stale] [full] [--webkit]
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
import { chromium, webkit } from "playwright";
import { hum } from "./hum-sound.mjs";
import { bare, bundle, by, drag, failures, finish, gathered, node, notes, pause, play, same, saved, sayYes, spot, takes, until, url, whole } from "./together/people.mjs";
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
  async items() {
    // What is on trial, told one thing at a time. Each can go alone, and all of them together are everything.
    const m = await bundle('export * from "./src/lib/together/review"; export * from "./src/lib/together/jam"; export {build} from "./src/lib/patch/examples"; export {picked} from "./src/lib/patch/phrases";');
    const p0 = m.build(["C", "minor"], { b: ["steps", { length: 8, bars: 1, notes: [0, null, 2, null, 4, null, null, null] }], f: ["filter", { cutoff: 800 }] }, [], [{ name: "Verse", length: 4 }, { name: "Chorus", length: 4 }, { name: "Verse", length: 4 }]), [b, f] = ["steps", "filter"].map((t) => p0.nodes.find((n) => n.type === t));
    let p = p0, j = m.nothing(); const put = (id, list, near) => { const n = p.nodes.find((k) => k.id === id); (j = m.marked(j, n, "bass", list, near)), (p = m.wrote(p, id, list)); };
    put(b.id, [["notes", 1, 3]]), put(b.id, [["@C", -1, m.picked("steps", b.values)], ["@of", 1, "C"]]), put(b.id, [["@C/notes", 7, 5], ["@C/notes", 0, null]]), put(f.id, [["cutoff", -1, 1200]], 24);
    const extra = { by: "bass", node: { id: "new1", type: "pads", x: 0, y: 0, values: { kit: { pads: [{ sound: "own_guest" }], hits: [], bars: 1 } } }, cables: [{ from: "new1", to: "mixer", port: "in" }], cut: [] }; (j = { ...j, extra: [extra] }), (p = m.plugged(p, extra)); j = { ...j, turned: [{ by: "bass", to: "mix/track:Bass", base: 0.8, now: 0.5 }, { by: "drums", to: "mix/track:Drums", base: 0.8, now: 0.5 }] };
    const all = m.itemsOf(p, j, "bass"), by = (id) => all.find((k) => k.id.startsWith(id));
    assert.deepEqual(all.map((k) => k.id.split(" ")[0]), ["phrase", "slot", "new", "knob", "turned"]), assert.deepEqual([by("phrase").now, by("phrase").where], ["1 new", ["Verse"]]), assert.deepEqual([by("slot").name, by("slot").where], ["Variation C", ["Chorus"]]);
    assert.ok(by("slot").after.length === 3 && by("slot").before.length >= 3), assert.deepEqual([by("turned").was, by("turned").now], ["80", "50"]), assert.deepEqual(by("new").sounds, ["own_guest"]), assert.match(by("knob").was + by("knob").now, /800.*1/);
    const plain = (x) => JSON.parse(JSON.stringify(x));
    for (const k of all) { const rest = m.beyond(j, k.jam), left = m.clean(p, k.jam); assert.deepEqual(plain(m.clean(left, rest)), plain(m.clean(p, j)), k.id + " first, and then the rest"), assert.deepEqual(plain(m.resumed(left, k.jam)).nodes.map((n) => n.values), plain(p).nodes.map((n) => n.values), k.id + " comes back"), assert.equal(m.itemsOf(left, rest, "bass").length, all.length - 1); }
    // The one with the song has written in the meantime, and it stays.
    const gone = m.clean(p, by("phrase").jam), mine = m.wrote(gone, b.id, [["notes", 1, 6]]); assert.equal(m.resumed(mine, by("phrase").jam).nodes.find((n) => n.id === b.id).values.notes[1], 6);
    // Variation C is never kept in a section without its notes.
    const kept = m.clean(p, m.beyond(j, by("slot").jam)).nodes.find((n) => n.id === b.id); assert.equal(kept.phrases.of[1], "C"), assert.equal(kept.phrases.is.C.notes[7], 5), assert.equal(kept.values.notes[1], null);
    // Two times of it: what is new wins, and nothing is lost.
    const two = m.joined({ marks: { a: [{ by: "x", key: "k", at: 1, base: 0, now: 1 }] }, extra: [], turned: [] }, { marks: { a: [{ by: "x", key: "k", at: 1, base: 0, now: 2 }, { by: "x", key: "k", at: 2, base: 0, now: 3 }] }, extra: [], turned: [] }); assert.deepEqual(two.marks.a.map((k) => k.now), [1, 3]);
  },
  async review() {
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), before = await saved(h), side = t.side, button = (name) => side.getByRole("button", { name, exact: true });
    await takes(mira, "Bass", "Sequence"), await mira.getByRole("button", { name: "Wherever A is" }).click(); const a = await notes(mira);
    await drag(mira, await spot(mira, 1, 5)), await until(async () => (await notes(mira)).length === a.length + 1, "one more note"); const b = await notes(mira);
    await mira.getByRole("tab", { name: "Sound" }).click(); const knob = mira.getByRole("slider").first(), stood = await knob.getAttribute("aria-valuenow"); await knob.focus(); for (let i = 0; i < 6; i++) await mira.keyboard.press(+stood > 50 ? "ArrowDown" : "ArrowUp"); const turned = await until(async () => { const v = await knob.getAttribute("aria-valuenow"); return v !== stood && v; }, "a knob is turned");
    await mira.getByRole("tab", { name: "Sequence" }).click();
    await button("What is different in Bass").click(); const rows = side.locator(".review > li"); await until(async () => (await rows.count()) === 2, "two things are different"), await rows.first().getByText("1 new").waitFor(), assert.ok((await rows.first().locator("rect").count()) > a.length);
    // As it was, and back again. Nothing is decided by listening, and the saved song is the same all the time.
    await rows.first().getByRole("button", { name: /^Hear it without/ }).click(), await same(() => notes(mira), a, "as it was"), await pause(900), assert.deepEqual(bare(await saved(h)), bare(before));
    await rows.first().getByRole("button", { name: /^Hear it without/ }).click(), await same(() => notes(mira), b, "and as it is");
    // Mira writes while it is away: hers comes back first, and the new one is added to it.
    await button("Hear Bass as it was").click(), await same(() => notes(mira), a, "all of it as it was"), await drag(mira, await spot(mira, 15, 7)), await until(async () => (await notes(mira)).length === b.length + 1, "both of hers"), assert.equal(await button("Hear Bass as it was").getAttribute("aria-pressed"), "false");
    const c = await notes(mira);
    // The knob is taken back and the phrase stays. Then the phrase is kept alone.
    await rows.nth(1).getByRole("button", { name: /^Revert only/ }).click(), await sayYes(h, "Take it back"), await until(async () => (await rows.count()) === 1, "one thing is left"), await same(() => notes(mira), c, "the phrase is as Mira has it");
    await mira.getByRole("tab", { name: "Sound" }).click(), await until(async () => (await mira.getByRole("slider").first().getAttribute("aria-valuenow")) === stood, "the knob is where it was"), void turned;
    await rows.first().getByRole("button", { name: /^Keep only/ }).click(), await until(async () => !(await side.locator(".trial").count()), "nothing is left to decide"), await pause(900);
    const now = await saved(h); assert.equal(node(now, "steps").values.notes.filter((v) => v !== null).length, node(before, "steps").values.notes.filter((v) => v !== null).length + 2), assert.deepEqual(now.nodes.filter((n) => n.type !== "steps").map((n) => n.values), before.nodes.filter((n) => n.type !== "steps").map((n) => n.values), "and nothing else");
    // The page goes away with something on trial, and Mira writes before anybody has decided. Both can be had.
    await mira.getByRole("tab", { name: "Sequence" }).click(), await drag(mira, await spot(mira, 1, 9)), await side.locator(".trial").waitFor(), await pause(500); const lost = await notes(mira);
    h.on("dialog", (d) => d.accept()), await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" }), await h.getByTitle("Play together").click(), await h.getByText("From the last time").waitFor(), await h.getByRole("button", { name: "Open a room" }).click();
    await until(async () => (await notes(mira)).length === lost.length - +(lost.length > c.length) && !(await mira.getByText("away for a moment").count()), "Mira is back"), await drag(mira, await spot(mira, 3, 10)), await side.locator(".trial").waitFor(), await h.getByText("From the last time").waitFor();
    await side.getByRole("button", { name: "Put it back" }).click(), await until(async () => { const all = await notes(mira); return all.some(([at, up]) => at === 1 && up === 9) && all.some(([at, up]) => at === 3 && up === 10); }, "what was left, and what is new"), assert.equal(await h.getByText("From the last time").count(), 0);
    await button("Revert Bass").click(), await sayYes(h, "Take it back"), await pause(900), assert.deepEqual(bare(await saved(h)), bare(now));
    await t.done();
  },
  async lent() {
    // A recording is here after the page has been away, and a pad is never kept without the sound it needs.
    const t = await gathered({ example: PASS }), h = t.host, otto = await t.guest("Otto", hum([[60, 24]], { bpm: 120 }));
    await takes(otto, "Your voice"); const q = await otto.locator(".mic").boundingBox();
    await otto.mouse.move(q.x + 50, q.y + 30), await otto.mouse.down(), await otto.getByText("I am listening").waitFor(), await pause(1200), await otto.mouse.up(), await otto.getByText("Hold to sing something else").waitFor(), await otto.getByRole("button", { name: "Make a rhythm of it" }).click(), await t.side.locator(".trial").waitFor(), await pause(600);
    const store = (key) => h.evaluate((key) => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get(key); q.onsuccess = () => (ok(Object.keys(q.result ?? {})), r.result.close()); }; }), key);
    const [name] = await store("phase-sounds-lent"); assert.ok(name), assert.ok(!(await store("phase-sounds")).includes(name), "it is not among the sounds of the one with the song");
    h.on("dialog", (d) => d.accept()); const back = async () => { await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" }), await h.getByTitle("Play together").click(), await h.getByText("From the last time").waitFor(); };
    await back(), await h.getByRole("button", { name: "Put it back" }).click(), await h.locator(".trial").waitFor(), await h.getByRole("button", { name: /^What is different/ }).click(), await h.locator(".review").getByText("1 new recording").waitFor(), await pause(600);
    // The recording is lost. It is said, and it cannot be kept.
    await h.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const w = r.result.transaction("keyval", "readwrite"), s = w.objectStore("keyval"), q = s.get("phase-sounds-lent"); q.onsuccess = () => { window.name = ""; s.put(q.result, "test-aside"), s.delete("phase-sounds-lent"); }; w.oncomplete = () => (ok(), r.result.close()); }; }));
    await back(), await h.getByText("could not be saved on this computer").waitFor(), await h.getByRole("button", { name: "Put it back" }).click(), await h.locator(".trial").waitFor();
    const keep = async () => { await t.side.getByRole("button", { name: /^Keep / }).first().click(), await sayYes(h, "Keep"); }; await keep(), await h.getByText("A recording that it needs is gone").waitFor(), await pause(700), assert.ok(!JSON.stringify((await saved(h)).nodes).includes(name), "nothing silent has been kept");
    // It is found again, and kept with the song.
    await h.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const w = r.result.transaction("keyval", "readwrite"), s = w.objectStore("keyval"), q = s.get("test-aside"); q.onsuccess = () => s.put(q.result, "phase-sounds-lent"); w.oncomplete = () => (ok(), r.result.close()); }; }));
    await back(), await h.getByRole("button", { name: "Put it back" }).click(), await h.locator(".trial").waitFor(), await keep(), await until(async () => JSON.stringify((await saved(h)).nodes).includes(name), "it is kept"), assert.ok((await store("phase-sounds")).includes(name), "with the recording"), assert.deepEqual(await store("phase-sounds-lent"), []);
    await t.done();
  },
  async knob() {
    // A knob of a module that the one with the song has on no panel. It is heard all the same, and is on trial like a note.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), before = await saved(h); await takes(mira, "Bass", "Sound");
    const knob = mira.getByRole("slider").first(), stood = +(await knob.getAttribute("aria-valuenow")), code = () => whole(h).then((p) => p.code), was = await code();
    for (const say of ["stopped", "playing"]) {
      if (say === "playing") await play(h);
      await knob.focus(); for (let i = 0; i < 6; i++) await mira.keyboard.press("ArrowUp");
      await until(async () => +(await knob.getAttribute("aria-valuenow")) > stood + 5, say + ": it is turned"), await t.side.getByText("1 thing is different").waitFor(); const at = await knob.getAttribute("aria-valuenow"); await pause(900), assert.equal(await knob.getAttribute("aria-valuenow"), at, say + ": and stays there"), assert.deepEqual(bare(await saved(h)), bare(before)), assert.equal(await code(), was);
      if (say === "stopped") await t.side.getByRole("button", { name: "Revert Bass" }).click(), await sayYes(h, "Take it back"), await until(async () => +(await knob.getAttribute("aria-valuenow")) === stood, "it is back on the telephone as well");
    }
    await t.side.getByRole("button", { name: "Keep Bass" }).click(), await sayYes(h, "Keep"), await until(async () => (await code()) !== was, "it is in what is heard");
    assert.equal((await saved(h)).nodes.filter((n) => JSON.stringify(n.values) !== JSON.stringify(before.nodes.find((k) => k.id === n.id).values)).length, 1, "and one module is different");
    await t.done();
  },
  async times() {
    // What waits for the chorus finds it, whatever happens to the song on the way there.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"); await takes(mira, "Bass");
    const strip = mira.getByRole("group", { name: "Sections" }), letters = async () => (await strip.locator("small").allTextContents()).join(""), waits = mira.getByText(/B in Chorus 1, once, in [\d.]+ (bars|beats)/), any = mira.getByText(/B in Chorus \d, once, in [\d.]+ (bars|beats)/);
    await h.getByRole("button", { name: "Put away" }).click(), await h.locator(".tools").getByRole("button", { name: "Arrange", exact: true }).click(), await h.locator(".arranger").waitFor(), await pause(300);
    const x = async (bar) => { const q = await h.locator(".ar-tick").evaluateAll((l) => l.map((e) => [+e.textContent, e.getBoundingClientRect().left])), r = await h.locator(".arranger [data-ruler]").boundingBox(); await h.mouse.click(q[0][1] + ((bar - q[0][0]) * (q[1][1] - q[0][1])) / (q[1][0] - q[0][0]) + 2, r.y + r.height / 2); };
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor(), await mira.getByRole("button", { name: "Clear" }).click(), await drag(mira, await spot(mira, 0, 12)), await same(() => notes(mira), [[0, 12, 1]], "with one note");
    await play(h), await mira.getByRole("button", { name: "Next Verse only" }).waitFor();
    const queue = async () => { await strip.getByRole("button").nth(1).click(), await mira.getByRole("button", { name: "Look at B" }).click(), await mira.getByRole("button", { name: "Next Chorus only" }).click(), await any.waitFor(); };
    await queue(), await waits.waitFor();
    // Another tempo, and a pause: it goes on waiting, and comes in the chorus and not before.
    await h.getByLabel("BPM", { exact: true }).first().fill("150"), await h.getByLabel("BPM", { exact: true }).first().press("Enter"), await pause(400), assert.equal(await letters(), "AAAA"), await waits.waitFor();
    await h.locator('.play[title="Pause"]').click(), await pause(1500), assert.equal(await letters(), "AAAA", "nothing begins while it is paused"), await play(h);
    await until(async () => (await letters()) === "ABAA", "B has the chorus", 14000), await until(() => strip.getByRole("button").nth(1).evaluate((e) => e.classList.contains("plays")), "and it is the chorus that plays", 1200), assert.equal(await letters(), "ABAA");
    // Back to the first bar in the middle of it: the chorus is over, and has its own again.
    await x(1), await until(async () => (await letters()) === "AAAA", "gone with the chorus", 3000);
    // Past the chorus while it waits: it is for the next time round. Then close before it: it is soon.
    await queue(); const far = async () => parseFloat((await waits.textContent()).match(/in ([\d.]+) (bars|beats)/)?.[1]) / ((await waits.textContent()).includes("beats") ? 4 : 1);
    await x(10), await until(async () => (await far()) > 6, "a long way round"), assert.equal(await letters(), "AAAA"), await x(4), await until(async () => (await letters()) === "ABAA", "and then it is there", 6000), await until(async () => (await letters()) === "AAAA", "once", 14000);
    // Stopped, nothing that waited is heard, and nothing is left behind.
    await queue(), await h.getByTitle(/^Stop/).first().click(), await until(async () => !(await any.count()), "stopped is stopped"), assert.equal(await letters(), "AAAA"), await pause(900), assert.equal(node(await saved(h), "steps").phrases, undefined);
    await t.done();
  },
  async stale() {
    // What was sent for one part is never done in another, however late it comes, and not twice.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), before = await saved(h); await takes(mira, "Bass", "Sequence"); const a = await notes(mira);
    await mira.evaluate(() => { const s = WebSocket.prototype.send; window.queue = []; WebSocket.prototype.send = function (m) { const t = JSON.parse(m).say; return t && (t.do || t.slot || t.act) ? void window.queue.push([this, m]) : s.call(this, m); }; window.free = () => { WebSocket.prototype.send = s; for (const [w, m] of window.queue) s.call(w, m), s.call(w, m); return window.queue.length; }; });
    await mira.getByRole("button", { name: "Wherever A is" }).click(), await drag(mira, await spot(mira, 1, 5)), await until(async () => (await notes(mira)).length === a.length + 1, "it is seen at once"), await mira.getByLabel("On its way").waitFor();
    await mira.getByRole("button", { name: "Choose something else" }).click(), await takes(mira, "Drums", "Sequence"), await until(async () => (await mira.locator('[data-cell][aria-pressed="true"]').count()) > 3, "the drums are here");
    assert.ok((await mira.evaluate(() => window.free())) > 0), await pause(900), assert.equal(await t.side.locator(".trial").count(), 0, "nothing was written"), assert.deepEqual(bare(await saved(h)), bare(before));
    // What is not allowed is told, and is what it was on the telephone as well.
    await mira.getByRole("button", { name: "Wherever A is" }).click(); const cell = mira.locator('[data-cell="2/0"]'); await cell.click(), await t.side.locator(".trial").waitFor(), await until(async () => await mira.getByLabel("Everything has arrived").count(), "applied");
    await t.done();
  },
  async full() {
    // As many as there is room for, each with a name, and one more who is told that there is none. Those who write go on writing.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), otto = await t.guest("Otto"); await takes(mira, "Bass", "Sequence"), await takes(otto, "Drums", "Sequence");
    await mira.evaluate(async ([at, code]) => { window.crowd = []; for (let i = 0; i < 14; i++) await new Promise((ok) => { const w = new WebSocket(at.replace("http", "ws") + "/room/" + code); w.onopen = () => (w.send(JSON.stringify({ hello: { name: "Nr " + i } })), ok()); w.onerror = ok; window.crowd.push(w); }); }, [t.at, t.code]);
    await t.side.getByText("16 are here").waitFor();
    const more = await t.page({ width: 390, height: 780 }); await more.goto(url.replace(/\/$/, "") + "/join/#" + t.code), await more.getByLabel("What are you called?").fill("Late"), await more.getByRole("button", { name: "Come in" }).click(), await more.getByText(/full/i).first().waitFor();
    await play(h), await mira.getByRole("button", { name: "Wherever A is" }).click(); const a = await notes(mira);
    const began = Date.now(); for (let i = 0; i < 10; i++) { await mira.mouse.click(...(await spot(mira, 1, 9 + (i % 3)))), await otto.locator(`[data-cell="2/${i}"]`).click(); } await until(async () => await mira.getByLabel("Everything has arrived").count(), "everything has arrived", 4000), assert.ok(Date.now() - began < 20000);
    await until(async () => (await notes(mira)).length >= a.length, "and is there"), assert.ok((await t.loudest(1500)) > -45, "and the song goes on");
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await finish();
assert.deepEqual(failures, []);
console.log("Performing together works in " + (wk ? "WebKit" : "Chrome"));
