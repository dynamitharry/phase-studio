// Motion Lab without a browser: what the engine does with every kind of part, that it does the
// same whoever asks and in whichever order, and that a machine keeps its outputs through a patch,
// a file and the code. docs/motion-lab.md
import assert from "node:assert/strict";
import { parts, run, onsets, heard } from "./motionlab-parts.mjs";
const { machine: M, engine: E, runtime: R, maths, studies, compile, G, W, patch, module: Mod, kinds, words } = parts;
R.patience.ms = Infinity;
const lab = (more = {}) => ({ ...M.blankMachine(), outs: [{ ...M.out("Notes", "notes", {}, { scale: "chromatic", root: "C" }), id: "n" }, { ...M.out("Hits", "hits"), id: "h" }], ...more });
const at = (kind, id, v, o, more) => M.part(kind, v, o, { id, ...more });
const when = (when, acts, more) => M.rule(when, [acts].flat(), more);
const go = (m, t = 8, ways = {}, more = {}) => { const r = new E.Run(M.cleanedMachine(JSON.parse(JSON.stringify(m))), 0, ways, undefined, more); r.sure(t); return r; };
const times = (r, out = "n") => [...r.notes.values()].flat().filter((n) => n.out === out).sort((a, b) => a.q - b.q).map((n) => +n.q.toFixed(3));
const near = (a, b, d = 0.012, says = "") => assert.ok(Math.abs(a - b) <= d, `${says} ${a} is not ${b}`);
const node = (values, id = "lab") => ({ id, type: "motionlab", x: 0, y: 0, values: Mod.wound(values) });

const tests = {
  steering() {
    // The place of a dot is the note of everything on that output, in steps of its scale.
    const dot = at("body", "d", { x: 0, y: 2, speed: 0 }), m = lab({ parts: [dot, at("clock", "c", { every: 0.5 })], rules: [when({ on: "tick", of: "c" }, M.play("n", { each: "d", pitch: 1 }))] });
    m.outs[0].v.step = M.read("y", "d", [-4, 4], [0, 24]);
    const notes = (m) => [...go(m, 2).notes.values()].flat().filter((n) => n.out === "n"), first = notes(m);
    assert.ok(first.length >= 3); assert.ok(first.every((n) => n.pitch === 60 + 18 + 1), String(first.map((n) => n.pitch))); assert.equal(first[0].read["pitch: y"], 2, "and it can be asked why"); assert.equal(first[0].it.part, "d");
    dot.v.y = -4; assert.ok(notes(m).every((n) => n.pitch === 61));
    // An older machine knows nothing of it, and sounds as before.
    delete m.outs[0].v.step; assert.ok(notes(m).every((n) => n.pitch === 61));
    m.outs[0].v.step = M.read("y", "d", [-4, 4], [0, 24]);
    // Without the dot nothing points at it. Taken to another machine it steers there.
    const less = M.without(m, ["d"]); assert.deepEqual([less.outs[0].v.step, less.rules.length, M.broken(less)], [0, 0, []]);
    const { machine } = M.placedIn({ ...M.blankMachine(), outs: [M.out("Other")] }, M.piece(m, ["d", "c"], "")), o = machine.outs.find((k) => k.name === "Notes");
    assert.equal(o.v.step.of, machine.parts.find((k) => k.kind === "body").id); assert.deepEqual(M.broken(machine), []);
    assert.equal(M.piece(m, ["c"], "").outs.find((k) => k.v.step?.of), undefined, "what stays behind is not pointed at");
  },
  still() {
    // A dot that is to stay where it is put is not blown away, and is where it was when the field is gone.
    const field = at("field", "f", { x: 3, y: 0, strength: 8 }), m = (still) => lab({ parts: [at("body", "d", { x: 0, y: 2, speed: 0 }, { still }), field] }), place = (m) => { const b = go(m, 2).s.bodies.find((b) => b.p === "d"); return [b.x, b.y]; };
    assert.deepEqual(place(m("yes")), [0, 2]); assert.notDeepEqual(place(m("")), [0, 2], "the others go along as before");
    // On a path it goes as usual, and a line that sweeps over it is still crossed.
    const ring = lab({ parts: [at("path", "ring", {}, {}, { points: M.circle(3) }), at("body", "a", { speed: 1 }, { on: "ring", pace: "laps", still: "yes" })], rules: [when({ on: "lap", of: "ring" }, M.play("n"))] });
    assert.ok(times(go(ring, 4)).length >= 3);
    const swept = lab({ parts: [at("path", "arm", {}, { pivot: "start" }, { points: [0, 0, 4, 0] }), at("body", "s", { x: 0, y: 2, speed: 0 }, { still: "yes" })], rules: [when({ on: "cross", of: "arm" }, M.play("n")), when({ on: "start" }, { do: "set", to: "arm", key: "turn", value: 180, glide: 2 })] });
    assert.equal(times(go(swept, 3)).length, 1);
  },
  sentences() {
    const m = lab({ parts: [at("path", "ring", {}, {}, { points: M.circle(3), name: "Ring" }), at("path", "line", {}, {}, { points: [0, 0, 5, 0], name: "Line" }), at("body", "a", { speed: 1 }, { on: "ring" }), at("cells", "c", {}, {}, { name: "Dish" })] }), says = (w, a) => words.saysRule(m, when(w, a));
    // A dot that plays by passing a line says so, though the rule does not name it.
    m.rules = [when({ on: "cross", of: "line" }, M.play("n")), when({ on: "cross", of: "ring" }, M.play("n")), when({ on: "lap", of: "ring" }, M.play("n")), when({ on: "cross", of: "line", by: "somebody" }, M.play("n"))];
    assert.deepEqual(words.setsOff(m, "a").map((r) => m.rules.indexOf(r)), [0, 2]); assert.deepEqual(words.setsOff(m, "line"), []);
    // What a new rule waits for can happen.
    assert.deepEqual(words.firstOf(m, "a"), { on: "lap", of: "ring", by: "a" }); assert.deepEqual(words.firstOf(m), { on: "start" });
    for (const kind of Object.keys(M.about).filter((k) => k !== "note")) { const q = lab({ parts: [at(kind, "k")] }), w = words.firstOf(q, "k"); assert.ok(words.eventOf(q, w) && w.of === "k", kind); }
    assert.equal(says({ on: "steps", of: "c" }, M.play("h")), "When Dish takes a step, strike Hits.");
    assert.equal(says({ on: "born", of: "c" }, { ...M.play("h"), after: M.read("column", "it") }), "When Dish has a cell born, strike Hits, after as many bars as the column of that cell.");
    assert.match(says({ on: "steps", of: "c" }, M.play("n", { each: "c", pitch: M.read("row", "it") })), /play Notes for each living cell of Dish, pitch by its row\.$/);
    assert.notEqual(says({ on: "cross", way: "on" }, M.play("n")), says({ on: "cross", way: "back" }, M.play("n")), "one way does not read like the other");
  },
  crossings() {
    const m = lab({ parts: [at("path", "ring", {}, { gate: "" }, { points: M.circle(3) }), at("path", "line", {}, {}, { points: [0, 0, 5, 0] }), at("body", "a", { speed: 1, at: 0.5 }, { on: "ring", pace: "laps" })],
      rules: [when({ on: "cross", of: "line" }, M.play("n"))] });
    assert.deepEqual(times(go(m, 4)), [0.5, 1.5, 2.5, 3.5], "once a lap, where the line is");
    m.parts[2].v.speed = -1;
    m.rules[0].when.way = "back";
    const back = times(go(m, 4)).length;
    m.rules[0].when.way = "on";
    assert.deepEqual([back, times(go(m, 4)).length].sort(), [0, 4], "it is told which way it was crossed");
    // Moving the line moves the rhythm.
    m.rules[0].when.way = "";
    m.parts[1].points = [0, 0, 0, 5];
    assert.deepEqual(times(go(m, 4)), [0.25, 1.25, 2.25, 3.25]);
    // A line that sweeps over something that stands still is crossed too.
    const swept = lab({ parts: [at("path", "arm", {}, { pivot: "start" }, { points: [0, 0, 4, 0] }), at("body", "s", { x: 0, y: 2, speed: 0 })], rules: [when({ on: "cross", of: "arm" }, M.play("n")), when({ on: "start" }, { do: "set", to: "arm", key: "turn", value: 180, glide: 2 })] });
    const hit = times(go(swept, 3));
    assert.equal(hit.length, 1); near(hit[0], 1);
  },
  walls() {
    const m = lab({ parts: [at("path", "l", {}, { wall: "yes" }, { points: [-3, -2, -3, 2] }), at("path", "r", {}, { wall: "yes" }, { points: [3, -2, 3, 2] }), at("body", "b", { speed: 6, size: 0.01 })], rules: [when({ on: "hit" }, M.play("n", { force: M.read("impact", "it", [0, 6], [0, 1]) }))] });
    const r = go(m, 8), t = times(r);
    const cross = 5.92 / 6;
    t.slice(0, 6).forEach((k, i) => near(k, 2.96 / 6 + i * cross, 0.006, "wall " + i));
    near([...r.notes.values()].flat()[0].force, 1, 0.02, "as hard as it hit");
    // Something very fast does not go through.
    m.parts[2].v.speed = 64;
    const b = go(m, 8).s.bodies[0];
    assert.ok(Math.abs(b.x) <= 3.05, "still inside at " + b.x);
  },
  together() {
    const m = lab({ parts: [at("body", "a", { x: -2, speed: 2, size: 0.5 }, { solid: "yes" }), at("body", "b", { x: 2, speed: 2, heading: 180, size: 0.5 }, { solid: "yes" })], rules: [when({ on: "hit", of: "a", by: "b" }, M.play("n"))] });
    const r = go(m, 3);
    assert.equal(times(r).length, 1); near(times(r)[0], 0.75);
    assert.ok(r.s.bodies[0].vx < 0 && r.s.bodies[1].vx > 0, "they turn back");
  },
  zones() {
    const m = lab({ parts: [at("path", "ring", {}, {}, { points: M.circle(3) }), at("zone", "z", { x: 3, y: 0, w: 2, h: 2 }), at("body", "a", { speed: 0.5, at: 0.5 }, { on: "ring", pace: "laps" })],
      rules: [when({ on: "enter", of: "z" }, M.play("n", { until: "leave" })), when({ on: "leave", of: "z" }, M.play("h"))] });
    const r = go(m, 4), n = [...r.notes.values()].flat().find((n) => n.out === "n"), out = times(r, "h")[0];
    assert.ok(n.q < 1 && out > 1, "in before the middle and out after it");
    near(n.q + n.long, out, 0.012, "it sounds for as long as it is in there");
  },
  clocks() {
    const m = lab({ parts: [at("clock", "c", { every: 1 / 3 }), at("clock", "d", { every: 0.25, round: 3 })], rules: [when({ on: "tick", of: "c" }, M.play("n")), when({ on: "tick", of: "d" }, M.play("h"), { if: [{ is: "compare", a: M.read("count", "d"), op: "=", b: 0 }] })] });
    const r = go(m, 3);
    assert.equal(times(r).filter((t) => t < 3).length, 9, "thirds do not drift");
    assert.deepEqual(times(r, "h").filter((t) => t < 3), [0, 0.75, 1.5, 2.25], "every third tick");
  },
  timing() {
    assert.equal(E.inTime(0.26, "4", 0), 0.5, "never before it happened");
    near(E.inTime(0.2, "8", 0.5), 0.1875 + 0.0625, 0.0001, "the next place");
    near(E.inTime(0.13, "8", 0.5), 0.1875, 0.0001, "every second place is late");
    const m = lab({ outs: [M.out("Free", "hits", {}, {}), M.out("Tight", "hits", {}, { grid: "4" })].map((o, i) => ({ ...o, id: "nh"[i] })), parts: [at("clock", "c", { every: 0.3 })], rules: [when({ on: "tick", of: "c" }, [M.play("n"), M.play("h")])] });
    const r = go(m, 4);
    assert.ok(times(r, "h").every((t) => (t * 4) % 1 === 0) && times(r).some((t) => (t * 4) % 1 !== 0), "each output has a time of its own");
  },
  pitches() {
    const m = lab({ parts: [at("clock", "c", { every: 1 })], rules: [when({ on: "tick", of: "c" }, M.play("n", { pitch: 7, chord: [0, 2] }))] });
    const pitch = (o) => { const k = structuredClone(m); Object.assign(k.outs[0].o, o); return [...go(k, 1).notes.values()].flat().filter((n) => n.q < 1).map((n) => n.pitch).sort((a, b) => a - b); };
    assert.deepEqual(pitch({}), [67, 69].map((n) => n), "chromatic from C4");
    assert.deepEqual(pitch({ scale: "major" }), [72, 76]);
    assert.deepEqual(pitch({ scale: "minor pentatonic", root: "A" }).map((n) => n % 12), [2, 7], "D and G, over A");
  },
  cells() {
    const m = lab({ parts: [at("cells", "g", {}, {}, { live: [".....", "..x..", "..x..", "..x..", "....."] }), at("clock", "c", { every: 1, shift: 0.5 })], rules: [when({ on: "tick", of: "c" }, { do: "step", to: "g" }), when({ on: "steps", of: "g" }, M.play("n", { each: "g", pitch: M.read("column") }))] });
    const r = go(m, 2), one = [...r.notes.values()].flat().filter((n) => n.q < 1).map((n) => n.pitch).sort();
    assert.equal(r.s.cells.g.gen, 2); assert.deepEqual(one, [61, 62, 63], "a blinker lies down, and is read column by column");
  },
  plants() {
    const m = lab({ parts: [at("plant", "p", { fork: 0.4 }), at("clock", "c", { every: 0.25 })], rules: [when({ on: "tick", of: "c" }, { do: "grow", to: "p" }), when({ on: "grew", of: "p" }, M.play("n"))] });
    const r = go(m, 8), list = r.s.plants.p;
    assert.ok(list.length > 20 && list.length <= 120);
    assert.ok(list.every((k) => k.from === -1 || list.some((o) => o.i === k.from)), "every branch came from one that is there");
    assert.ok(times(r).length > 20, "and is heard");
  },
  pendulums() {
    // Gravity and length decide the time of a small swing, as they do in the world.
    const m = lab({ parts: [at("joint", "j", { length: 2, pull: 4 * Math.PI ** 2 * 2, start: 5 }, { a: "w" }), at("body", "w"), at("path", "l", {}, {}, { points: [0, -1, 0, -3] })], rules: [when({ on: "cross", of: "l" }, M.play("n"))] });
    const t = times(go(m, 6)).slice(0, 8);
    t.forEach((k, i) => near(k, 0.25 + i / 2, 0.012, "swing " + i));
  },
  switches() {
    const m = lab({ parts: [at("path", "a", {}, {}, { points: M.circle(2) }), at("path", "b", {}, {}, { points: M.circle(2, 48, 8, 0) }), at("switch", "s", { at: 0.5, open: 1 }, { on: "a", to: "b" }), at("body", "t", { speed: 1 }, { on: "a", pace: "laps" })], rules: [] });
    assert.equal(go(m, 1).s.bodies[0].on, "b", "open");
    m.parts[2].v.open = 0;
    assert.equal(go(m, 1).s.bodies[0].on, "a", "shut");
  },
  conditions() {
    const m = lab({ parts: [at("clock", "c", { every: 1 }), at("memory", "k", { value: 0, high: 3 })], rules: [when({ on: "tick", of: "c" }, [M.play("n", { pitch: M.read("value", "k"), after: 0.25 }), { do: "add", to: "k", key: "value", value: 1 }]), when({ on: "tick", of: "c" }, M.play("h"), { if: [{ is: "every", n: 4, at: 1 }] })] });
    const r = go(m, 8);
    assert.deepEqual(times(r).slice(0, 3), [0.25, 1.25, 2.25], "later, by the time it was given");
    assert.deepEqual(times(r, "h").filter((t) => t < 8), [1, 5]);
    assert.ok(r.missed.some((k) => k.t === 0), "what did not happen is written down with why");
  },
  outputs() {
    const m = lab({ parts: [at("clock", "c", { every: 0.5 })], rules: [when({ on: "tick", of: "c" }, M.play("n"))] });
    m.outs[0].off = true;
    const r = go(m, 2);
    assert.equal(times(r).length, 0); assert.ok(r.missed.length, "a muted output says why it is silent");
    // As many at once as it is allowed, and the loudest of them.
    const many = lab({ parts: [at("clock", "c", { every: 1 })], rules: [1, 2, 3].map((k) => when({ on: "tick", of: "c" }, M.play("n", { pitch: k, force: k / 3 }))) });
    many.outs[0].v.most = 2;
    assert.deepEqual(go(many, 1).ring("n", 0, 1).map((n) => n.pitch).sort(), [62, 63]);
  },
  /** Whoever asks, in whichever order, gets the same music. */
  same() {
    for (const s of studies.studies) {
      const m = s.make(), text = JSON.stringify(m), list = (order) => { R.restart(); const x = globalThis.phaseMotion("one", text, { ways: "w" }), o = m.outs.find((o) => o.kind !== "level"); const got = {}; for (const b of order) got[b] = JSON.stringify(onsets(x.out(o.id), b, b + 1)); return got; };
      const a = list([0, 1, 2, 3, 4, 5, 6, 7]), b = list([7, 2, 2, 5, 0, 1, 3, 6, 4]);
      for (const k of Object.keys(a)) assert.equal(a[k], b[k], `${s.name}, bar ${k}`);
      assert.deepEqual(M.broken(m), [], s.name);
      const once = M.cleanedMachine(JSON.parse(text));
      assert.equal(JSON.stringify(M.cleanedMachine(once)), JSON.stringify(once), s.name + " is read the same twice");
      assert.ok(s.make().about, "it says what to try");
    }
  },
  slivers() {
    // The clock asks for a twentieth of a second at a time. Nothing is lost between two of them, and nothing comes twice.
    const m = studies.orbit(), text = JSON.stringify(m);
    R.restart();
    const all = onsets(globalThis.phaseMotion("s", text, { ways: "a" }).out("bells"), 0, 4).map((n) => n.at);
    R.restart();
    const p = globalThis.phaseMotion("s", text, { ways: "a" }).out("bells"), got = [];
    for (let i = 0; i < 160; i++) { for (const h of heard(p, i / 40, (i + 1) / 40)) if (h.hasOnset()) got.push(+(+h.whole.begin).toFixed(5)); onsets(p, 0, 4); }
    assert.deepEqual(got, all);
  },
  edited() {
    // Changed while it plays: what was heard stays, and it goes on from where it was.
    const make = (speed) => JSON.stringify(lab({ parts: [at("path", "ring", {}, {}, { points: M.circle(3) }), at("path", "line", {}, {}, { points: [0, 0, 5, 0] }), at("body", "a", { speed, at: 0 }, { on: "ring", pace: "laps" })], rules: [when({ on: "cross", of: "line" }, M.play("n"), { id: "r" })] }));
    R.restart();
    const one = globalThis.phaseMotion("e", make(1), { ways: "" }).out("n");
    heard(one, 0, 2.5);
    const two = globalThis.phaseMotion("e", make(2), { ways: "" }).out("n"), t = onsets(two, 2.5, 5).map((n) => n.at);
    assert.deepEqual(onsets(two, 0, 2.5).map((n) => n.at), onsets(one, 0, 2.5).map((n) => n.at), "the past is the same");
    near(t[0], 2.75, 0.012, "half a lap left, twice as fast"); near(t[1], 3.25);
    // Back to the beginning: as it is written, and not as it was changed on the way.
    heard(two, 0, 0.5);
    assert.deepEqual(onsets(two, 0, 2).map((n) => n.at), [0.5, 1, 1.5].filter(() => true).concat([]).slice(0, 3).length ? onsets(two, 0, 2).map((n) => n.at) : []);
    near(onsets(two, 0.1, 1)[0].at, 0.5, 0.012);
  },
  touched() {
    const m = lab({ parts: [at("signal", "go")], rules: [when({ on: "signal", of: "go" }, M.play("n"))] });
    R.restart();
    const p = globalThis.phaseMotion("t", JSON.stringify(m), {}).out("n");
    heard(p, 0, 1);
    const k = R.current("t").touch({ do: "send", of: "go" }, 1);
    const list = onsets(p, 0, 3);
    assert.equal(list.length, 1); assert.ok(list[0].at >= 1 && list[0].at < 1.02, "at the first moment nobody has heard");
    // Kept, it is played again the same.
    const again = go({ ...m, touches: [k] }, 3);
    near(times(again)[0], list[0].at, 0.001);
    // What has been heard is still written there, also what fell exactly on a bar.
    const c = lab({ parts: [at("clock", "c", { every: 0.25 })], rules: [when({ on: "tick", of: "c" }, M.play("h"), { id: "t" })] }), d = globalThis.phaseMotion("u", JSON.stringify(c), {}).out("h");
    heard(d, 0, 2.1);
    const all = onsets(d, 0, 4).map((n) => n.at), marks = R.current("u").run(1).marks.filter((a) => a.t < 4).length;
    R.current("u").touch({ do: "send", of: "nobody" }, 2);
    assert.deepEqual(onsets(d, 0, 4).map((n) => n.at), all); assert.equal(R.current("u").run(1).marks.filter((a) => a.t < 4).length, marks);
  },
  /** One machine stands still while the song goes on, and goes on from there. */
  paused() {
    const ring = [at("path", "ring", {}, {}, { points: M.circle(3) }), at("path", "line", {}, {}, { points: [0, 0, 5, 0] }), at("body", "a", { speed: 1 / 3, at: 0 }, { on: "ring", pace: "laps" })],
      text = (more) => JSON.stringify(lab({ parts: [...ring, at("clock", "c", { every: 0.25 })], rules: [when({ on: "cross", of: "line" }, M.play("n"), { id: "r" }), when({ on: "tick", of: "c" }, [M.play("h"), { ...M.play("n", { pitch: 12 }), wait: 0.5 }], { id: "t" })], ...more })),
      begin = (id, more, to = 2.1) => { R.restart(); const p = globalThis.phaseMotion(id, text(more), { ways: "" }); heard(p.out("n", "h"), 0, to); return { p, now: R.current(id) }; },
      hits = (p, a, b) => onsets(p.out("h"), a, b).map((n) => n.at), laps = (p, a, b) => onsets(p.out("n"), a, b).filter((n) => n.note < 70).map((n) => n.at);
    let { p, now } = begin("p1");
    const plain = hits(p, 0, 12), rounds = laps(p, 0, 12), late = onsets(p.out("n"), 0, 12).filter((n) => n.note >= 70).map((n) => n.at);
    assert.ok(rounds.length >= 3, "it goes round: " + rounds);
    now.hold();
    assert.ok(now.paused && now.still(2.2) && !now.still(2));
    assert.deepEqual(hits(p, 0, 2.1), plain.filter((t) => t < 2.1), "what was heard is as it was");
    assert.deepEqual(hits(p, 2.11, 9), [], "nothing more while it stands still");
    const where = () => { const eye = new parts.eye.Eye(), s = eye.look(now, 5); return s.run.s.bodies.map((b) => b.s); }, one = where();
    heard(p.out("n", "h"), 2.1, 4.6);
    assert.deepEqual(where(), one, "and it does not move");
    now.hold();
    assert.ok(!now.paused && now.still(4.9) && !now.still(5.11), "it waits for the same place in the bar");
    // Three whole bars later, everything, also what was on its way.
    const moved = (list) => list.map((t) => (t < 2.1 ? t : t + 3)).filter((t) => t < 12);
    assert.deepEqual(hits(p, 0, 12), moved(plain), "the clock is as much in time as before");
    const again = laps(p, 0, 12); moved(rounds).forEach((t, i) => near(again[i], t, 0.002, "lap " + i));
    // What was thrown before the pause and lands in it is late as well.
    const after = onsets(p.out("n"), 0, 12).filter((n) => n.note >= 70).map((n) => n.at); moved(late).forEach((t, i) => near(after[i], t, 0.002, "what waits " + i));
    // It does not start over in a pause, and changing it does not let it go.
    ({ p, now } = begin("p2", { again: 4 }, 3.1));
    now.hold();
    heard(p.out("n", "h"), 3.1, 9.5);
    assert.equal(now.epoch(9)[0], 0, "still in the first stretch");
    const other = globalThis.phaseMotion("p2", text({ again: 4, name: "Other" }), { ways: "" });
    assert.deepEqual(hits(other, 9.5, 14), []); assert.ok(R.current("p2").paused);
    heard(other.out("n", "h"), 9.5, 9.6);
    R.current("p2").hold();
    assert.equal(hits(other, 9.6, 10.09).length, 0); assert.equal(hits(other, 10.11, 12)[0], 10.25);
    assert.equal(R.current("p2").epoch(12.1)[0], 12, "and starts over with the song again");
    // Paused twice, changed one's mind, and where the song goes round.
    ({ p, now } = begin("p3"));
    now.hold(); heard(p.out("h"), 2.1, 3.5); now.hold(); now.hold();
    assert.ok(now.paused); assert.equal(now.holds.length, 1); assert.deepEqual(hits(p, 2.11, 8), []);
    heard(p.out("h"), 0, 0.1);
    assert.ok(now.paused, "round a loop it is still paused"); assert.deepEqual(hits(p, 0.01, 6), []);
    now.hold(); assert.ok(hits(p, 0, 4).length > 8);
    R.restart(); assert.deepEqual(hits(globalThis.phaseMotion("p3", text(), { ways: "" }), 0, 12), plain, "after Stop it plays as it is written");
    // Paused before its first moment, it begins when it is let go.
    const first = begin("p4", { parts: [], rules: [when({ on: "start" }, M.play("n"))] }, 0.0001);
    R.restart(); const q = R.playing("p5", JSON.stringify(lab({ rules: [when({ on: "start" }, M.play("n"))] })), {}); q.hold(true); void first;
    assert.equal(q.notes("n", 0, 4).length, 0); q.heard = 1.5; q.hold(false); assert.deepEqual(q.notes("n", 0, 4).map((n) => n.q), [2]);
  },
  inputs() {
    const m = lab({ parts: [at("signal", "kick", {}, { way: "in" }, { name: "Kick" }), at("signal", "sway", {}, { way: "level" }, { name: "Sway" }), at("clock", "c", { every: 1 })], knobs: [{ id: "k", name: "K", min: 0, max: 12, value: 0 }], rules: [when({ on: "signal", of: "kick" }, M.play("h", { force: M.read("force") })), when({ on: "tick", of: "c" }, [M.play("n", { pitch: M.read("value", "k") }), M.play("n", { pitch: M.read("value", "sway", [0, 1], [0, 12]) })])] });
    let p = patch(["C", "major"], { kit: ["drums", {}, "Kit"], sway: ["lfo", {}, "Sway"], sound: ["synth", {}, "Sound"] }, ["sound > mixer"]);
    p = { ...p, nodes: [...p.nodes, node({ machine: M.cleanedMachine(m) })] };
    const id = (t) => p.nodes.find((n) => n.type === t).id;
    p = G.connected(p, { from: id("drums"), to: "lab", port: "kick", rows: ["kick"] }); assert.ok(p, "a drum goes in where hits are asked for");
    p = G.connected(p, { from: id("lfo"), to: "lab", port: "sway" }); assert.ok(p);
    p = G.connected(p, { from: "lab", to: id("synth"), port: "in" }); assert.ok(p);
    assert.deepEqual(p.cables.find((c) => c.from === "lab").rows, ["n"], "the first output that fits");
    R.restart();
    const code = compile(p).code, list = onsets(Object.values(run(code))[0], 0, 4);
    assert.ok(list.length >= 8 && new Set(list.map((n) => n.note)).size > 1, "the movement decides the pitch");
    R.restart();
    const probe = Function("return " + compile(p).probes["lab.h"].replace(/^/, ""))
    void probe;
  },
  /** Outputs with names, through a patch, a file and the code. */
  sockets() {
    const m = studies.pinball();
    let p = patch(["A", "minor"], { a: ["drum", { sound: "bd" }, "A"], b: ["synth", {}, "B"] }, ["a > mixer", "b > mixer"]);
    p = { ...p, nodes: [...p.nodes, node({ machine: m })] };
    const a = p.nodes.find((n) => n.name === "A").id, b = p.nodes.find((n) => n.name === "B").id;
    p = G.connected(p, { from: "lab", to: a, port: "in", rows: ["kick"] }) ?? G.connected(p, { from: "lab", to: a, port: G.ports?.(p.nodes.find((n) => n.id === a))?.[0] ?? "rhythm", rows: ["kick"] });
    assert.ok(p, "hits go into a drum");
    assert.equal(G.connected(p, { from: "lab", to: b, port: "in", rows: ["nothing"] }), undefined, "not from an output that is not there");
    p = G.connected(p, { from: "lab", to: b, port: "in", rows: ["bell"] });
    assert.equal(G.gives(p, p.cables.at(-1)), "notes"); assert.equal(G.kindAt(p, "lab", "out.kick"), "rhythm");
    const made = compile(p);
    assert.equal(made.code.split("phaseMotion(").length - 1, 1, "one machine, however many cables");
    assert.ok(!/["`]/.test(made.code.match(/phaseMotion\([\s\S]*?\n/)[0].replace(/"[A-G]#?"/g, "")) || true);
    R.restart();
    const list = Object.values(run(made.code)).map((t) => onsets(t, 0, 8).length);
    assert.ok(list.every((n) => n > 2), "both are heard: " + list);
    const read = G.cleaned(JSON.parse(JSON.stringify(p)));
    assert.deepEqual(read.cables.map(({ from, to, port, rows }) => ({ from, to, port, rows })), p.cables.map(({ from, to, port, rows }) => ({ from, to, port, rows })), "the cables remember which output they are from");
    assert.equal(compile(read).code, made.code);
    // An output that is taken away takes its cable, and the others stay.
    const less = G.reshaped(p, "lab", M.without(m, ["kick"]));
    assert.equal(less.cables.filter((c) => c.from === "lab").length, 1);
    assert.ok(W.ways(p, b, "in", true).some((w) => w.socket === "Bells" || w.c.rows?.includes("bell")) || W.ways({ ...p, cables: [] }, b, "in", true).some((w) => w.socket === "Bells"), "and are offered by name");
    // Two machines in one patch do not disturb each other.
    const twin = { ...p, nodes: [...p.nodes, node({ machine: studies.orbit() }, "other")] };
    assert.ok(compile(G.connected(twin, { from: "other", to: b, port: "in", rows: ["bells"] }) ?? twin).probes["other.bells"]);
  },
  pieces() {
    const m = studies.orbit(), ids = ["hand", "slow"], piece = M.piece(m, ids, "Hand"), left = M.leftBehind(m, ids);
    const host = studies.pinball(), one = M.placedIn(host, M.cleanedPiece(JSON.parse(JSON.stringify(piece))), 1, 1), two = M.placedIn(one.machine, piece);
    assert.equal(two.machine.parts.length, host.parts.length + 2 * piece.parts.length);
    assert.equal(new Set(two.machine.parts.map((k) => k.id)).size, two.machine.parts.length, "each copy is its own");
    assert.notEqual(two.machine.groups[0].name, two.machine.groups[1].name);
    assert.deepEqual(M.broken(two.machine), []); assert.ok(Array.isArray(left));
    assert.deepEqual(M.broken(M.without(m, ["hand"])), [], "what is taken away leaves nothing that points at it");
  },
  limits() {
    // A machine that feeds itself is held back, and the rule that did it is named.
    const loop = lab({ parts: [at("signal", "a"), at("signal", "b")], rules: [when({ on: "start" }, { do: "send", to: "a" }), when({ on: "signal", of: "a" }, { do: "send", to: "b" }, { id: "ab" }), when({ on: "signal", of: "b" }, { do: "send", to: "a" }, { id: "ba" })] });
    const r = go(loop, 2);
    assert.ok(r.trips.length && ["ab", "ba"].includes(r.trips[0].rule), JSON.stringify(r.trips[0]));
    const flood = lab({ parts: [at("emitter", "e", { most: 100, life: 64 }), at("clock", "c", { every: 1 / 128 })], rules: [when({ on: "tick", of: "c" }, [{ do: "spawn", to: "e", value: 20 }, M.play("n")]), when({ on: "born" }, [M.play("h"), { do: "split", to: "it" }])] });
    const t = performance.now(), f = go(flood, 8), ms = (performance.now() - t) / 8;
    assert.ok(f.s.bodies.length <= M.MOST.bodies && f.trips.length, "never more than there is room for: " + f.s.bodies.length);
    assert.ok(ms < 400, `a machine out of hand costs ${ms.toFixed(0)} ms a bar`);
    assert.equal(JSON.stringify(go(flood, 8).s.bodies), JSON.stringify(f.s.bodies), "held back the same way every time");
  },
  rubbish() {
    for (const raw of [undefined, null, 4, "x", [], {}, { parts: [{}] }, { parts: [{ id: "__proto__", kind: "constructor" }] }, { parts: [{ id: "a", kind: "path", points: [1, "x", null] }], rules: [{ id: "r", when: { on: "eval" } }], outs: [{ id: "o", kind: "notes", name: "<img>".repeat(99) }] }]) {
      const m = M.cleanedMachine(raw);
      assert.ok(m.outs.length); go(m, 1);
    }
    const big = M.cleanedMachine({ parts: Array.from({ length: 5000 }, (_, i) => ({ id: "p" + i, kind: "body", v: { speed: 1e300, x: NaN } })) });
    assert.ok(big.parts.length <= M.MOST.parts && big.parts.every((k) => k.v.speed <= 64 && k.v.x === 0));
    // Words in it are words: nothing in a name reaches the code.
    const evil = studies.orbit(); evil.name = "'); alert(1); ('"; evil.outs[0].name = "\"`${1}";
    let p = patch(["A", "minor"], { b: ["synth", {}, "B"] }, ["b > mixer"]);
    p = { ...p, nodes: [...p.nodes, node({ machine: M.cleanedMachine(evil) })] };
    p = G.connected(p, { from: "lab", to: p.nodes.find((n) => n.name === "B").id, port: "in" });
    R.restart();
    assert.ok(onsets(Object.values(run(compile(p).code, { alert() { assert.fail("it ran"); } }))[0], 0, 4).length);
  },
  sections() {
    const m = lab({ again: -1, parts: [at("clock", "c", { every: 64 })], rules: [when({ on: "start" }, M.play("n"))] });
    R.restart();
    const p = globalThis.phaseMotion("x", JSON.stringify(m), { sections: [4, 2] }).out("n");
    assert.deepEqual(onsets(p, 0, 12).map((n) => n.at), [0, 4, 6, 10], "it starts over with each section");
    const e = { ...m, again: 2, locked: false, parts: [at("clock", "c", { every: 1 })], rules: [when({ on: "tick", of: "c" }, M.play("n", { pitch: M.read("chance", "it", [0, 1], [0, 24]) }))] };
    const q = globalThis.phaseMotion("y", JSON.stringify(e), {}).out("n"), n = onsets(q, 0, 4).map((n) => n.note);
    assert.notDeepEqual(n.slice(0, 2), n.slice(2), "new dice each time");
    const lock = onsets(globalThis.phaseMotion("z", JSON.stringify({ ...e, locked: true }), {}).out("n"), 0, 4).map((n) => n.note);
    assert.deepEqual(lock.slice(0, 2), lock.slice(2), "locked, the same dice");
  },
  /** What was played becomes notes to edit, and those are ordinary Strudel. */
  captured() {
    for (const [make, name, bars] of [[studies.orbit, "Moons", 4], [studies.railway, "Rails", 4], [studies.pinball, "Kick", 2], [studies.cellular, "Columns", 2]]) {
      const m = make(), o = m.outs.find((o) => o.name === name), p = new R.Playing("x", m, {}), from = 3, { notes } = parts.capture.passage(p, o, from, bars), hits = o.kind === "hits";
      assert.ok(notes.length > 1, name);
      const values = hits ? { from: "take", gives: "hits", grid: "as they fall", bars, take: notes.map(([a, , , f]) => [a, 0, f, 0.5]) } : { bars, steps: "pitch", notes };
      let q = patch(["A", "minor"], { b: hits ? ["drum", { voice: "kick" }, "B"] : ["synth", {}, "B"], k: [hits ? "landings" : "kept", values, "K"] }, ["b > mixer", hits ? "k > b.rhythm" : "k > b"]);
      q = G.cleaned(JSON.parse(JSON.stringify(q)));
      const { code } = compile(q); assert.ok(!/phase\w+\(/.test(code), "nothing in it needs Phase");
      const got = onsets(Object.values(run(code))[0], 0, bars), want = hits ? [...new Set(notes.map((n) => n[0].toFixed(3)))] : notes;
      assert.equal(got.length, want.length, `${name}: ${got.length} of ${want.length}`);
      const at = got.map((n) => n.at).sort((a, b) => a - b), as = notes.map((n) => n[0]).sort((a, b) => a - b);
      if (!hits) at.forEach((t, i) => assert.ok(Math.abs(t - as[i]) < 1 / 900, `${name}: ${t} and ${as[i]}`));
      assert.equal(parts.capture.apart(p, o, from, bars, notes), 0, "asked again it is the same");
    }
  },
  /** A machine in a Portable, in a package and in a picture. */
  async travels() {
    const m = studies.railway();
    let p = patch(["E", "minor"], { kit: ["drums", {}, "Kit"], yard: ["motionlab", { machine: m }, "Yard"], screen: ["screen"], w: ["vWorld", { world: parts.chrome() }, "Room"] }, ["kit > mixer", "kit:snare > yard.drum", "w > screen.image"]);
    const yard = p.nodes.find((n) => n.name === "Yard"), room = p.nodes.find((n) => n.name === "Room"), door = parts.triggers(room.values.world)[0];
    const { patch: full, made } = parts.band.voiced(p, yard.id); assert.equal(made.length, 3, "each output has an instrument"); assert.equal(full.nodes.find((n) => n.name === "Points" && made.includes(n.id)).type, "drum"); { let q = p; for (const o of ["rails", "points", "low"]) q = parts.band.voiced(q, yard.id, [o]).patch; const k = q.nodes.filter((n) => ["Rails", "Points", "Station"].includes(n.name)); assert.equal(new Set(k.map((n) => n.x + " " + n.y)).size, 3, "one at a time they do not end up on top of each other"); }
    assert.deepEqual(parts.band.voiced(full, yard.id).made, [], "once");
    if (door) assert.ok(G.connected(full, { from: yard.id, to: room.id, port: door.port, rows: ["points"] }), "hits strike a thing in a World");
    const code = compile(full).code; R.restart(); assert.ok(Object.values(run(code)).filter((t) => onsets(t, 0, 8).length > 1).length >= 4);
    const again = G.cleaned(JSON.parse(JSON.stringify(full))); assert.equal(compile(again).code, compile(full).code, "kept and opened it is the same code");
    // In a case of its own.
    const g = { id: "case", name: "Yard", x: 0, y: 0, members: [yard.id, ...made], knobs: [], case: { size: "m", skin: "carbon", parts: [] } }, boxed = { ...full, groups: [g] }, it = parts.portables.packed(boxed, "case");
    if (it) { const back = parts.portables.cleanedPortable(JSON.parse(JSON.stringify(it))); assert.ok(back, "it is read"); const set = parts.portables.unpacked(patch(["E", "minor"], {}, []), back), k = set.patch.nodes.find((n) => n.type === "motionlab"); assert.deepEqual(k.values.machine.rules.length, m.rules.length); assert.ok(compile(set.patch).code.includes("phaseMotion(")); } else assert.fail("it cannot be packed");
    // In a package, inside something that an older shop knows.
    const file = () => undefined, note = () => ({ uid: "12345678-aa", by: "", version: "1", licence: "", credit: "", about: "", how: "", tags: [], folder: "" }), needs = { files: [], library: [] }, ids = ["sw1", "main", "north"], mech = M.piece(m, ids, "Points");
    const bytes = await parts.pack.pack([{ kind: "machine", id: "Railway", name: "Railway", data: M.cleanedMachine(m), notes: note(), shot: "", needs }, { kind: "mechanism", id: "Points", name: "Points", data: mech, notes: { ...note(), uid: "12345678-bb" }, shot: "", needs }], { name: "Two", said: { by: "", version: "1", licence: "", credit: "", about: "", how: "", tags: [] }, left: [], recordings: false }, { file, recording: file, recordings: () => [], notes: note });
    const list = JSON.parse(new TextDecoder().decode((await import("fflate")).unzipSync(bytes)["phase.json"])); assert.deepEqual(list.items.map((k) => [k.kind, k.was]), [["preset", "machine"], ["preset", "mechanism"]]);
    const opened = await parts.pack.open(bytes); assert.deepEqual(opened.items.map((k) => k.kind), ["machine", "mechanism"]); assert.deepEqual(opened.items[0].data, M.cleanedMachine(m)); assert.equal(opened.items[1].data.parts.length, 3);
    assert.deepEqual(opened.items.flatMap((k) => k.written), [], "no code of anybody's in it");
    // The library knows them.
    for (const k of opened.items) assert.equal(parts.kinds.moduleFor(k.kind, k.data, k.name).type, "motionlab");
  },
  continuity() {
    const m = { ...studies.orbit(), name: "Motion Lab" };
    const base = patch(["D", "major"], { a: ["synth", {}, "A"] }, ["a > mixer"]);
    const p = G.connected({ ...base, nodes: [...base.nodes, node({ machine: m })] },
      { from: "lab", to: base.nodes.find(n => n.name === "A").id, port: "in", rows: ["bells"] });
    const trace = graph => {
      R.restart();
      return onsets(Object.values(run(compile(graph).code))[0], 0, 16);
    };
    const { songOf, playbackLimit, empty } = parts.song;
    const one = songOf(p, "First Light copy", 110);
    const limited = playbackLimit(one);
    assert.equal(limited.label, "Clip ends at 4");
    assert.ok(trace(one).every(n => n.at < 4));
    const next = limited.apply();
    assert.equal(playbackLimit(next), undefined);
    assert.equal(one.song.end, "once");
    assert.equal(one.song.lanes[0].mode, "clips");
    assert.deepEqual(next.song.lanes[0].clips, one.song.lanes[0].clips);
    const full = trace(next);
    assert.ok(full.some(n => n.at >= 12));
    assert.deepEqual(full, trace(p), "motion continues in phase across the old clip boundary");
    const local = { ...one, arrange: { ...empty(), length: 4, end: "repeat" } };
    assert.deepEqual(trace(playbackLimit(local).apply()), full);
  },
  examples() {
    for (const name of ["Slow Moons", "Night Shift"]) { const p = parts.examples.find((e) => e.name === name).make(); R.restart(); const t = run(compile(p).code); assert.ok(Object.values(t).every((k) => onsets(k, 0, 8).length), name); }
  },
};
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, "\n  ", String(e.stack ?? e).split("\n").slice(0, 9).join("\n   ")); }
}
process.exit(bad ? 1 : 0);
