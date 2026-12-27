// Clips, groups and songs: when things play, that they play once, and that a file keeps them.
// The code that is written is run in Strudel itself. Without a browser. docs/timeline-arrange.md
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {compile} from "./src/lib/patch/compile";export * as G from "./src/lib/patch/graph";export * as A from "./src/lib/song/model";export {transportPattern,position} from "./src/lib/arrangement";export {build,examples} from "./src/lib/patch/examples";',
    resolveDir: process.cwd(),
  },
  bundle: true, format: "esm", write: false, external: ["$app/*"], alias: { $lib: "./src/lib" }, loader: { ".svelte": "empty" },
  plugins: [{ name: "alone", setup(b) { b.onResolve({ filter: /^\$app|\.svelte$|@strudel\/web/ }, (a) => ({ path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => () => {} })", loader: "js" })); } }],
});
const { examples, compile, G, A, transportPattern, position, build: patch } = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
const params = Object.fromEntries("postgain orbit lpf lpq clip release duckorbit velocity pan gain".split(" ").filter((k) => !C[k]).map((k) => [k, C.registerControl(k)]));
/** The tracks of a piece, each with its own pattern. */
function run(code) {
  const tracks = {},
    env = { ...C, ...M, ...T, ...params, setcpm() {}, samples() {}, slider: (v) => C.pure(v), sliderWithID: (_, v) => C.pure(v), phaseMacro: () => 0.5 };
  C.Pattern.prototype.p = function (id) { tracks[id] = this; return this; };
  const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
  Function(...names, transpiler(code, { wrapAsync: false, addReturn: false }).output)(...names.map((n) => env[n]));
  return tracks;
}
const onsets = (p, from, to) => p.queryArc(from, to).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), end: +(+h.whole.end).toFixed(5), ...h.value, ...(typeof h.value.note === "string" ? { note: C.noteToMidi(h.value.note) } : {}) })).sort((a, b) => a.at - b.at || (a.note ?? 0) - (b.note ?? 0));
const cycles = (p, n) => [...new Set(onsets(p, 0, n).map((e) => Math.floor(e.at)))];
/** An effect lies in a chain of its own. */
const cutoff = (e) => e.FX[0].cutoff;
const span = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const trace = (code, n) => Object.fromEntries(Object.entries(run(code)).map(([k, p]) => [k, onsets(p, 0, n)]));

const three = () => patch(["D", "minor"], {
  tune: ["steps", { length: 8, bars: 1, notes: [0, null, 2, null, 4, null, 7, null] }, "Tune"],
  sky: ["synth", {}, "Sky"],
  seq: ["steps", { length: 4, bars: 2, notes: [4, 5, 6, 7, 1, 2, 3, null] }, "Bell notes"],
  arp: ["chance", { amount: 0.5 }],
  bells: ["synth", { octave: 5 }, "Handchimes"],
  low: ["steps", { length: 2, bars: 1, notes: [0, 4] }, "Low"],
  ground: ["synth", { octave: 2 }, "Ground"],
  shade: ["filter", { cutoff: 4000 }],
}, ["tune > sky > mixer", "seq > bells > shade > mixer", "low > ground > mixer"]);
const idOf = (p, name) => p.nodes.find((n) => (name === "Shade" ? n.type === "filter" : n.name === name)).id;
const put = (p, id, ...clips) => ({ ...p, arrange: A.put(p.arrange ?? A.empty(), id, clips) });
const tests = {
  // I1, I4
  regions() {
    const p = three(), bells = idOf(p, "Shade"), before = trace(compile(p).code, 16);
    const q = put(p, bells, A.clip(4, 4)), after = trace(compile(q).code, 16);
    assert.deepEqual(after.sky, before.sky, "an untouched source plays as before");
    assert.deepEqual(after.ground, before.ground);
    assert.deepEqual([...new Set(after.handchimes.map((e) => Math.floor(e.at)))], span(4, 8), "the bells play in cycles 5 to 8");
    assert.deepEqual(after.handchimes, before.handchimes.filter((e) => e.at >= 4 && e.at < 8), "the same notes, with their whole length");
    const none = { ...q, arrange: A.without(q.arrange, [q.arrange.lanes[0].clips[0].id]) };
    assert.equal(none.arrange.lanes[0].mode, "clips");
    assert.deepEqual(trace(compile(none).code, 8).handchimes, [], "without its last clip a lane is silent");
    const off = { ...q, arrange: A.withLane(q.arrange, bells, { mode: "off" }) };
    assert.deepEqual(trace(compile(off).code, 8).handchimes, []);
    const always = { ...q, arrange: A.withLane(q.arrange, bells, { mode: "always" }) };
    assert.equal(compile(always).code, compile(p).code, "back to Always is the very same code");
    assert.equal(compile({ ...q, arrange: { ...q.arrange, off: true } }).code, compile(p).code, "and so is the patch without its arrangement");
  },
  // I2, C3
  edges() {
    const p = three(), bells = idOf(p, "Shade"),
      heard = (c, n = 24) => trace(compile(put(p, bells, ...[c].flat())).code, n).handchimes,
      free = trace(compile(p).code, 32).handchimes,
      same = (a, b, why) => assert.deepEqual(a.map(({ at, end, ...v }) => [at, end, v.note]), b.map(({ at, end, ...v }) => [at, end, v.note]), why);
    const c = A.clip(4, 4);
    same(heard(A.trimmed(c, 4, 12)), free.filter((e) => e.at >= 4 && e.at < 12), "a longer clip shows more of the same pattern");
    const here = A.clip(5, 4, { from: "here" });
    assert.deepEqual(heard(here).map((e) => +(e.at - 5).toFixed(4)), free.filter((e) => e.at < 4).map((e) => e.at), "Restart here begins at the beginning");
    same(heard(A.trimmed(here, 6, 9)), heard(here).filter((e) => e.at >= 6), "a trimmed left edge does not move the music");
    for (const one of [c, here, A.clip(3, 5, { from: "here", offset: 0.5, rate: 2 }), A.clip(2.25, 4.5, { rate: 1.5 })])
      for (const at of [4.5, 6, 6.125]) if (at > one.start) same(heard(A.split(one, at)), heard(one), "a split clip sounds like the whole one");
    const quick = A.stretched(here, 2);
    assert.equal(quick.rate, 2);
    assert.deepEqual(heard(quick).map((e) => +((e.at - 5) * 2).toFixed(4)), heard(here).map((e) => +(e.at - 5).toFixed(4)), "stretching keeps the notes and changes their speed");
    // Where two clips meet, a note on the edge belongs to the second one.
    const meet = heard([A.clip(0, 4), A.clip(4, 4)]);
    same(meet, free.filter((e) => e.at < 8), "clips that touch play every note once");
    assert.deepEqual(A.laid([A.clip(0, 8, { id: "a" })], [A.clip(2, 2, { id: "b" })]).map((k) => [k.start, k.length]), [[0, 2], [2, 2], [4, 4]], "a clip in the middle of another parts it");
    assert.match(A.covers([A.clip(0, 8)], [A.clip(2, 2)]), /trims 1 clip/);
    assert.match(A.covers([A.clip(2, 1)], [A.clip(0, 4)]), /replaces 1 clip/);
  },
  // I4: a note over the edge rings out, or is cut when that is asked for.
  tails() {
    const p = patch(["C", "major"], { chords: ["chords", { chords: [0, 3, 4, 5, 0, 0, 0, 0], count: 2, voices: 3, bars: 8 }], pad: ["synth", {}, "Pad"] }, ["chords > pad > mixer"]),
      pad = idOf(p, "Pad"),
      long = trace(compile(put(p, pad, A.clip(0, 2))).code, 16).pad;
    assert.equal(long[0].end, trace(compile(p).code, 16).pad[0].end, "it is held for as long as it was");
    assert.ok(long[0].end > 2);
    const cut = trace(compile(put(p, pad, A.clip(0, 2, { cut: true }))).code, 16).pad;
    assert.equal(cut[0].end, 2);
    assert.equal(cut[0].clip, 1, "and a recording stops as well");
    const [a, b] = A.split(A.clip(0, 8), 2);
    assert.deepEqual(trace(compile(put(p, pad, a, b)).code, 16).pad.map((e) => [e.at, e.end]), trace(compile(put(p, pad, A.clip(0, 8))).code, 16).pad.map((e) => [e.at, e.end]), "a held chord goes on over a split, and is not struck again");
  },
  // C2: four from one source.
  variations() {
    const p = three(), bells = idOf(p, "Shade"), synth = idOf(p, "Handchimes"),
      at = (n, more) => A.clip(n * 4, 4, { from: "here", ...more }),
      q = put(p, bells, at(0, { id: "A" }), at(1, { up: 12 }), at(2, { rate: 2 }), at(3, { over: { [bells + "/cutoff"]: 500 }, gain: 0.5, pan: 0.2 })),
      all = trace(compile(q).code, 16).handchimes,
      part = (n) => all.filter((e) => e.at >= n * 4 && e.at < n * 4 + 4),
      [a, b, c, d] = [0, 1, 2, 3].map(part);
    assert.deepEqual(b.map((e) => e.note), a.map((e) => e.note + 12), "B is an octave up");
    assert.equal(c.length, a.length * 2, "C goes twice as fast");
    assert.deepEqual([...new Set(a.map((e) => cutoff(e)))], [4000]);
    assert.deepEqual([...new Set(d.map((e) => cutoff(e)))], [500], "D has a lower cutoff");
    assert.ok(Math.abs(d[0].postgain / a[0].postgain - 0.5) < 1e-3 && d[0].pan === 0.2);
    assert.equal(find(q, synth).values.octave, 5, "and the source is as it was");
    // An edit of the source is heard in every clip.
    const r = { ...q, nodes: q.nodes.map((n) => (n.id === synth ? { ...n, values: { ...n.values, octave: 4 } } : n)) },
      lower = trace(compile(r).code, 16).handchimes;
    assert.deepEqual(lower.map((e) => e.note), all.map((e) => e.note - 12));
  },
  // I3
  groups() {
    const p = three(), bells = idOf(p, "Shade"), sky = idOf(p, "Sky");
    const g = G.grouped(p, [sky, idOf(p, "Tune"), bells, idOf(p, "Handchimes"), idOf(p, "Bell notes")], "Air"),
      id = g.groups[0].id;
    let q = put(g, id, A.clip(2, 4));
    q = put(q, bells, A.clip(4, 8));
    const t = trace(compile(q).code, 16), free = trace(compile(p).code, 16);
    assert.deepEqual(t.sky, free.sky.filter((e) => e.at >= 2 && e.at < 6), "a child that always plays, plays with its group");
    assert.deepEqual(t.handchimes, free.handchimes.filter((e) => e.at >= 4 && e.at < 6), "and with clips of its own where the two meet");
    assert.deepEqual(t.ground, free.ground);
    assert.equal(Object.keys(t).length, 3, "nothing is there twice");
  },
  // S5
  rests() {
    const p = { ...three(), sections: [{ name: "A", length: 4 }, { name: "B", length: 4 }] }, bells = idOf(p, "Shade");
    p.channels = { ...p.channels, [bells]: { level: 0.8, rests: [0] } };
    const q = A.fromRests(p);
    assert.deepEqual(q.channels[bells].rests, [], "the rest is not there twice");
    assert.deepEqual(trace(compile(q).code, 16).handchimes.map((e) => [e.at, e.note]), trace(compile(p).code, 16).handchimes.map((e) => [e.at, e.note]), "brought into Arrange it plays as before");
    assert.equal(compile(A.toRests(q)).code, compile(p).code, "and there is a way back");
    const held = put(p, bells, A.clip(2, 4));
    assert.deepEqual([...new Set(trace(compile(held).code, 8).handchimes.map((e) => Math.floor(e.at)))], [4, 5], "a section that rests holds a clip back");
  },
  // A1
  curves() {
    const p = three(), bells = idOf(p, "Shade"),
      curve = { id: "k", to: bells + "/cutoff", points: [{ at: 0, v: 0 }, { at: 4, v: 1, ease: "step" }, { at: 6, v: 0.5 }] },
      cut = (q, n = 16) => trace(compile(q).code, n).handchimes.map((e) => [e.at, Math.round(cutoff(e))]);
    const beside = { ...p, arrange: { ...A.empty(), curves: [curve] } },
      a = cut(beside, 8);
    assert.ok(a[0][1] < a[3][1] && a[3][1] < a[7][1], "the cutoff opens");
    assert.equal(a.find(([t]) => t >= 5)[1], a.find(([t]) => t >= 4)[1], "a step stays until the next point");
    // On a clip it moves with the clip.
    const c = A.clip(4, 4, { from: "here", curves: [curve] }),
      there = cut(put(p, bells, c)), later = cut(put(p, bells, { ...c, start: 8 }));
    assert.deepEqual(later.map(([t, v]) => [+(t - 4).toFixed(4), v]), there);
    // And a split keeps the value where it is cut.
    const [x, y] = A.split(c, 5.5);
    assert.deepEqual(cut(put(p, bells, x, y)), there);
    const level = put(p, bells, A.clip(0, 4, { in: 2, out: 1 })), v = trace(compile(level).code, 4).handchimes.map((e) => e.postgain);
    assert.ok(v[0] < 0.01 && v[4] > 0.79 && v.at(-1) < v.at(-3));
    const [m, n] = A.split(A.clip(0, 4, { in: 2 }), 1);
    const parted = trace(compile(put(p, bells, m, n)).code, 4).handchimes.map((e) => e.postgain);
    parted.forEach((g, i) => assert.ok(Math.abs(g - trace(compile(put(p, bells, A.clip(0, 4, { in: 2 }))).code, 4).handchimes[i].postgain) < 0.02, "a fade goes on over a split"));
  },
  // I5
  ends() {
    const p = three(), bells = idOf(p, "Shade"), q = put(p, bells, A.clip(1, 2)), free = trace(compile(p).code, 16);
    const once = trace(compile({ ...q, arrange: { ...q.arrange, end: "once", length: 4 } }).code, 16);
    assert.deepEqual(once.sky, free.sky.filter((e) => e.at < 4), "played once, everything stops at the end");
    const again = trace(compile({ ...q, arrange: { ...q.arrange, end: "repeat", length: 4 } }).code, 12);
    assert.deepEqual([...new Set(again.handchimes.map((e) => Math.floor(e.at)))], [1, 2, 5, 6, 9, 10]);
    // Sections move with what is in them.
    const a = { ...A.put(A.empty(), "x", [A.clip(0, 2, { id: "one" }), A.clip(4, 4, { id: "two" })]), parts: [{ id: "a", name: "A", start: 0, length: 4 }, { id: "b", name: "B", start: 4, length: 4 }], cues: [{ id: "c", at: 4, kind: "strike", node: "w" }], curves: [{ id: "k", to: "x/y", points: [{ at: 1, v: 0 }, { at: 5, v: 1 }] }] };
    const turned = A.reordered(a, "b", -1);
    assert.deepEqual(turned.lanes[0].clips.map((c) => [c.id, c.start]), [["two", 0], ["one", 4]]);
    assert.deepEqual([turned.cues[0].at, turned.curves[0].points.map((k) => k.at)], [0, [1, 5]]);
    const twice = A.doubled(a, "a");
    assert.deepEqual(twice.parts.map((k) => [k.name, k.start]), [["A", 0], ["A", 4], ["B", 8]]);
    assert.deepEqual(twice.lanes[0].clips.map((c) => c.start), [0, 4, 8]);
    assert.equal(new Set(twice.lanes[0].clips.map((c) => c.id)).size, 3);
    assert.deepEqual(A.made(a, A.pieces(a)).lanes, a.lanes, "nothing moves when nothing is moved");
    // A clip over an edge between sections comes back as one.
    const over = { ...a, lanes: [{ of: "x", mode: "clips", clips: [A.clip(2, 4)] }] };
    assert.deepEqual(A.made(over, A.pieces(over)).lanes, over.lanes);
  },
  // V2: loops and cues.
  loop() {
    const pad = run(`pad: note("c3").slow(4)`).pad,
      heard = (move, n = 12) => onsets(transportPattern(pad, move, true), 0, n).map((e) => e.at);
    assert.deepEqual(heard({ at: 0, from: 2, loop: { name: "", start: 2, length: 4 } }), [2, 6, 10], "a note that was held when the loop began is not struck again");
    const cue = { id: "s", at: 24, kind: "strike", node: "w" },
      hits = (move, times) => times.slice(1).flatMap((t, i) => A.passed(A.played(times[i], t, move), [cue]).map((k) => +k.at.toFixed(3))),
      frames = Array.from({ length: 1001 }, (_, i) => i * 0.0123);
    assert.deepEqual(hits({ at: 0, from: 22, loop: { start: 22, length: 4 } }, frames), [2, 6, 10], "once in every pass of the loop");
    assert.deepEqual(hits({ at: 0, from: 25, loop: null }, frames), [], "and not when it was jumped over");
    assert.deepEqual(hits({ at: 0, from: 24, loop: null }, frames), [0], "but when the jump lands on it");
    assert.deepEqual(hits({ at: 3, from: 23, loop: null }, frames), [4], "after a jump that waited for its cycle");
  },
  // S1 to S4
  song() {
    const garden = put(three(), "", A.clip(0, 1)); garden.arrange = undefined;
    const bells = idOf(garden, "Shade"),
      a = put(garden, bells, A.clip(4, 4)),
      transit = patch(["A", "minor"], { tune: ["steps"], synth: ["synth", {}, "Sky"] }, ["tune > synth > mixer"]);
    let p = A.songOf(a, "Garden", 90);
    p = { ...p, song: A.changed(p.song, [p.song.lanes[0].clips[0].id], (c) => ({ ...c, length: 8, out: 2 })) };
    assert.deepEqual(trace(compile(p).code, 8).handchimes, trace(compile(a).code, 8).handchimes.map((e) => ({ ...e, postgain: trace(compile(p).code, 8).handchimes.find((k) => k.at === e.at)?.postgain })), "in a song it plays as it did");
    const put2 = A.added(p, { name: "Transit", bpm: 120, patch: transit }, 6, 10);
    p = put2.next;
    const second = A.clip(16, 8, { from: "here", id: "second" });
    p = { ...p, song: { ...A.put(p.song, p.song.open, [second]), lanes: A.put(p.song, p.song.open, [second]).lanes.map((l) => (l.of === put2.source ? { ...l, clips: l.clips.map((c) => ({ ...c, in: 2 })) } : l)) } };
    let t = trace(compile(p).code, 32);
    assert.deepEqual(Object.keys(t).sort(), ["ground", "handchimes", "sky", "transitSky"], "tracks of two patches never share a name");
    const orbits = Object.values(t).map((l) => l[0].orbit);
    assert.equal(new Set(orbits).size, 4, "nor effects");
    assert.deepEqual([...new Set(t.transitSky.map((e) => Math.floor(e.at)))], span(6, 16));
    assert.deepEqual([...new Set(t.handchimes.map((e) => Math.floor(e.at)))], [...span(4, 8), ...span(20, 24)]);
    assert.ok(t.transitSky[0].postgain < 0.1 && t.transitSky.find((e) => e.at >= 8).postgain > 0.79);
    // Only the bells of the second time are moved.
    const own = A.put(a.arrange, bells, [{ ...a.arrange.lanes[0].clips[0], start: 6, length: 2 }]);
    const q = { ...p, song: A.changed(p.song, ["second"], (c) => ({ ...c, own })) },
      u = trace(compile(q).code, 32);
    assert.deepEqual([...new Set(u.handchimes.map((e) => Math.floor(e.at)))], [...span(4, 8), 22, 23]);
    assert.deepEqual(u.handchimes.filter((e) => e.at < 16), t.handchimes.filter((e) => e.at < 16), "the first time is as before");
    assert.deepEqual(u.sky, t.sky);
    // Working on another patch changes nothing that is heard.
    const other = A.turnedTo(q, put2.source);
    assert.equal(compile(other).code, compile(q).code);
    assert.equal(compile(A.turnedTo(other, q.song.open)).code, compile(q).code);
    // This time on its own.
    const free = A.independent(q, "second"), v = trace(compile(free).code, 32);
    assert.equal(free.song.sources.length, 3);
    assert.deepEqual(v.gardenCopyHandchimes.map((e) => [e.at, e.note]), u.handchimes.filter((e) => e.at >= 16).map((e) => [e.at, e.note]));
    // A file keeps it all, and a song cannot hold a song.
    const back = G.cleaned(JSON.parse(JSON.stringify({ ...q, code: "" })));
    assert.equal(compile(back).code, compile(q).code, "saved and read again it is the same");
    assert.equal(A.added(p, { name: "x", bpm: 100, patch: q }, 0), undefined);
    const nested = JSON.parse(JSON.stringify(q)); nested.song.sources[1].patch.song = JSON.parse(JSON.stringify(q.song));
    assert.equal(G.cleaned(nested).song.sources[1].patch.song, undefined);
    assert.equal(A.alone(q).song, undefined);
    // Where the clock is, seen from inside the patch that is open.
    const flow = A.inPatch(q, A.played(21, 23, { at: 0, from: 0, loop: null }));
    assert.deepEqual(flow.map((f) => [f.from, f.to, f.at]), [[21, 23, 5]]);
    assert.deepEqual(A.inPatch(q, A.played(9, 15, { at: 0, from: 0, loop: null })), [], "and between its times it is nowhere");
  },
  // Logic Lab gives the answer that was asked for, and decides by itself again afterwards.
  logic() {
    const p = patch(["A", "minor"], { kick: ["drums"], tune: ["steps"], brain: ["rules"], bass: ["synth", {}, "Bass"] }, ["tune > brain > bass > mixer", "kick > brain.heard"]),
      brain = p.nodes.find((n) => n.type === "rules"),
      state = brain.values.rules.states.find((s) => s.plays === "fill").id,
      q = { ...p, arrange: { ...A.empty(), cues: [{ id: "c", at: 2, length: 2, kind: "state", node: brain.id, state }] } },
      a = trace(compile(p).code, 8).bass, b = trace(compile(q).code, 8).bass;
    assert.match(compile(q).code, /forced: \[\[2, 4, '/);
    assert.deepEqual(b.filter((e) => e.at < 2), a.filter((e) => e.at < 2));
    assert.notDeepEqual(b.filter((e) => e.at >= 2 && e.at < 4), a.filter((e) => e.at >= 2 && e.at < 4));
    assert.deepEqual(trace(compile(q).code, 8).bass, b, "asking twice gives the same answer");
  },
  // Damaged files, and old ones.
  files() {
    assert.equal(G.cleaned(JSON.parse(JSON.stringify(three()))).arrange, undefined, "an old patch gets no arrangement");
    const p = three(), id = idOf(p, "Shade");
    const q = G.cleaned({ ...JSON.parse(JSON.stringify(p)), arrange: { lanes: [{ of: id, mode: "clips", clips: [{ start: 2, length: 4, rate: 1e9 }, { start: 3, length: 4 }, { start: "x" }, null] }, { of: "nobody", clips: [] }], curves: [{ to: "a b", points: [{ at: 0, v: 0 }] }], cues: "no", end: "never" } });
    assert.equal(q.arrange.lanes.length, 1);
    assert.deepEqual(q.arrange.lanes[0].clips.map((c) => [c.start, c.length]), [[2, 1], [3, 4]], "two that lie over each other are parted");
    assert.equal(q.arrange.end, "on");
    assert.equal(position(3, { at: 0, from: 2, loop: null }), 5);
  },
  // R4, R5: what somebody else wrote is only ever settings
  strangers() {
    const p = JSON.parse(JSON.stringify(examples.find((e) => e.name === "Night Crossing").make())), l = p.song.lanes[1].clips[0], w = p.song.sources[1].patch;
    w.nodes.push({ id: "own1", type: "code", x: 0, y: 0, values: { code: 's("bd")' } });
    const synth = w.nodes.find((n) => n.name === "engine");
    l.over = { "own1/code": "alert(1)", [synth.id + "/wave"]: 'x");alert(1);("', [synth.id + "/attack"]: "alert(1)", [synth.id + "/forced"]: "alert(1)", [synth.id + "/octave"]: 3 };
    p.sections = [{ name: "\nalert(1)//", length: 4 }, { name: "\u2028alert(1)//", length: 4 }];
    p.song.sources[1].name = "T\u2029alert(1)//";
    p.nodes.push({ id: "x');alert(1);('", type: "macro", x: 0, y: 0, values: { value: 0.5 } });
    const q = G.cleaned(p);
    assert.deepEqual(Object.keys(q.song.lanes[1].clips[0].over), [synth.id + "/octave"], "a knob or a choice, and nothing else");
    for (const one of [q, { ...q, song: undefined }]) for (const line of compile(one, "a\u2028alert(1)").code.split(/[\n\r\u2028\u2029]/)) assert.ok(!/alert/.test(line) || line.startsWith("//"), line);
    const deep = { ...p, song: { ...p.song, sources: p.song.sources.map((s) => (s.patch ? { ...s, patch: { ...s.patch, song: p.song } } : s)) } };
    assert.ok(G.cleaned(deep).song.sources.every((s) => !s.patch?.song), "a song holds no song");
  },
  // V2: Night Crossing, as it is shipped
  crossing() {
    const p = examples.find((e) => e.name === "Night Crossing").make(), all = run(compile(p).code), at = (name) => cycles(all[name], 40);
    assert.deepEqual(at("handchimes"), [...span(4, 8), ...span(22, 24)], "the bells play in cycles 5 to 8 and 23 to 24");
    assert.deepEqual(at("sky"), [...span(0, 8), ...span(16, 24)], "Garden plays 1 to 8 and 17 to 24");
    assert.deepEqual(at("transitWheels"), span(6, 16), "Transit plays 7 to 16");
    assert.equal(Math.min(...at("afterglowGlow")), 24);
    assert.ok(Math.max(...Object.keys(all).flatMap(at)) < 32, "nothing begins after cycle 32");
    const level = (name, a, b) => onsets(all[name], a, b).map((e) => [e.at, e.postgain]), wheels = level("transitWheels", 6, 10), ground = level("ground", 4, 8);
    assert.ok(wheels[0][1] < 0.01 && wheels.filter(([t]) => t > 6.5 && t < 7.5).every(([, v]) => v > 0.2 && v < 0.74), "Transit fades in from cycle 7");
    assert.ok(wheels.filter(([t]) => t >= 8).every(([, v]) => Math.abs(v - 0.75) < 1e-6), "and is all there at cycle 9");
    assert.ok(ground.filter(([t]) => t < 6).every(([, v]) => v === 0.85) && ground.at(-1)[1] < 0.25, "while Garden goes");
    const cut = onsets(all.transitEngine, 6, 16).map((e) => cutoff(e));
    assert.ok(Math.max(...cut) > cut[0] * 3, "the cutoff moves");
    // Around cycles 23 to 26: the same onsets every time, and one wave.
    const loop = { at: 0, from: 22, loop: { name: "", start: 22, length: 4 } };
    for (const name of ["handchimes", "sky", "ground", "afterglowGlow", "afterglowDrops"]) {
      const once = onsets(all[name], 22, 26).map((e) => [e.at - 22, e.note]), twice = onsets(transportPattern(all[name], loop, true), 0, 8).map((e) => [e.at, e.note]), near = (l) => l.map(([t, n]) => [Math.round(t * 1000), n]);
      assert.deepEqual(near(twice), near([...once, ...once.map(([t, n]) => [t + 4, n])]), name + " goes round without a beginning too many");
    }
    const waves = (from, to, move) => { let n = 0; for (let t = from; t < to; t += 0.013) n += A.passed(A.round(A.played(t, Math.min(to, t + 0.013), move), p.song), p.song.cues).length; return n; };
    assert.equal(waves(0, 12, loop), 3, "one wave every time round");
    assert.equal(waves(0, 5, { at: 0, from: 25, loop: null }), 0, "a jump into cycle 26 does not strike what was passed over");
    assert.equal(waves(0, 40, { at: 0, from: 0, loop: null }), 1);
    // Moving the bells the second time leaves the first as it was.
    const home = A.laneOf(p.song, p.song.open), second = home.clips[1], lane = second.own.lanes[0],
      later = { ...p, song: A.changed(p.song, [second.id], (c) => ({ ...c, own: A.changed(c.own, [lane.clips[0].id], (k) => A.trimmed(k, 7, 8)) })) };
    assert.deepEqual(cycles(run(compile(later).code).handchimes, 32), [...span(4, 8), 23]);
    // A file keeps all of it, and a split changes nothing.
    const again = G.cleaned(JSON.parse(JSON.stringify(p)));
    assert.equal(compile(again).code, compile(p).code);
    const cutUp = { ...p, song: { ...p.song, lanes: p.song.lanes.map((l) => (l === home ? { ...l, clips: [...A.split(home.clips[0], 3.5), second] } : l)) } };
    assert.deepEqual(trace(compile(cutUp).code, 32), trace(compile(p).code, 32), "a split in a held chord is not heard");
  },
};
const find = (p, id) => p.nodes.find((n) => n.id === id);
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
for (const [name, run] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await run(); } catch (e) { console.error("FAILED in " + name); throw e; }
}
console.log("OK arrange");
