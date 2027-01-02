// Shared World without a browser: what hands become, that the song hears it in time, what people
// may do to a world, and that nothing of them is left behind. docs/shared-world.md
import assert from "node:assert/strict";
import { parts, run } from "./motionlab-parts.mjs";
const { machine: M, engine: E, runtime: R, compile, G, W, patch: build, roles, crowds, worlds, gatherings, capture } = parts;
R.patience.ms = Infinity;
const copy = (v) => JSON.parse(JSON.stringify(v)), near = (a, b, d = 0.01, says = "") => assert.ok(Math.abs(a - b) <= d, `${says} ${a} is not ${b}`);
/** One patch, the code it becomes, and a scheduler that asks for a little at a time, as the real one does. */
function play(p) {
  const people = crowds.people, code = compile(p), made = run(code.code), on = (t) => p.nodes.filter((n) => n.type === t), machines = on("motionlab");
  let at = 0, ms = 0;
  const world = { people, code, p, heard: [], id: (name) => p.nodes.find((n) => (n.name ?? n.values.role?.name) === name)?.id, cast() {
    people.cast({
      roles: on("role").map((n) => ({ id: n.id, title: n.values.role.name, role: n.values.role, machines: p.cables.filter((c) => c.from === n.id && c.port === "people" && G.find(p, c.to).type === "motionlab").map((c) => c.to) })),
      gatherings: on("gathering").map((n) => ({ id: n.id, values: n.values, from: p.cables.filter((c) => c.to === n.id).map((c) => c.from) })), machines: machines.map((n) => ({ id: n.id, machine: n.values.machine })),
    });
  }, go(bars) {
    const end = at + bars;
    while (at < end - 1e-9) {
      const to = Math.min(end, at + 0.025);
      for (const [name, pat] of Object.entries(made)) for (const h of pat.queryArc(at, to, { _cps: 0.5, cyclist: "cyclist" })) if (h.hasOnset()) world.heard.push({ t: +h.whole.begin, name, v: h.value });
      at = to; people.tick();
    }
    return world.heard;
  }, get at() { return at; } };
  people.revert(), R.restart(), people.still();
  people.time({ next: () => at, cps: () => 0.5, on: () => true });
  world.cast();
  return world;
}
const tests = {
  waves() {
    // A wave gives what it reaches a push away from where it began, later the further off it is.
    const m = { ...M.blankMachine(), outs: [{ ...M.out("Hits", "hits"), id: "h" }], parts: [M.part("body", { x: 2, y: 0, speed: 0 }, {}, { id: "a" }), M.part("body", { x: 6, y: 0, speed: 0 }, {}, { id: "b" }), M.part("body", { x: 30, y: 0, speed: 0 }, {}, { id: "far" })], rules: [M.rule({ on: "pushed" }, [M.play("h")])], touches: [{ at: 0.5, do: "push", of: "", x: 0, y: 0, value: 10, reach: 10 }] };
    const r = new E.Run(M.cleanedMachine(copy(m)), 0); r.sure(2);
    assert.equal(r.notes.size ? [...r.notes.values()].flat().length : 0, 2);
    const [a, b] = [...r.notes.values()].flat().sort((x, y) => x.q - y.q); near(a.q, 0.5 + 2 / E.WAVE, 0.02); near(b.q, 0.5 + 6 / E.WAVE, 0.02);
    const body = (id) => r.s.bodies.find((k) => k.p === id); assert.ok(body("a").vx > body("b").vx && body("b").vx > 0); assert.equal(body("far").vx, 0);
  },
  likeness() {
    // What was made from something goes by its rules, also when that something is not there itself.
    const line = M.part("path", {}, { gate: "yes" }, { id: "line", points: [0, -1, 0, 1], off: true }), m = { ...M.blankMachine(), outs: [{ ...M.out("Hits", "hits"), id: "h" }], parts: [line, M.part("body", { x: -1, y: 0, speed: 2 }, {}, { id: "a" })], rules: [M.rule({ on: "cross", of: "line" }, [M.play("h")])] };
    const many = (m) => { const r = new E.Run(M.cleanedMachine(copy(m)), 0); r.sure(3); return [...r.notes.values()].flat().length; };
    assert.equal(many(m), 0); assert.equal(many({ ...m, parts: [...m.parts, { ...line, id: "x1", off: undefined, like: "line", points: [1, -1, 1, 1] }] }), 1);
  },
  roles() {
    const r = roles.firstRole({ senses: [roles.sense("pad", { id: "a" }), roles.sense("map", { id: "b", does: "launch", into: ["x"] })], look: undefined, light: [{ node: "n1", row: "k" }] });
    assert.deepEqual(roles.cleanedRole(copy(r)), copy(r), "what was saved is what is read");
    assert.deepEqual(roles.cleanedRole({ name: "x".repeat(99), seats: 900, colour: "red; }", senses: [{ id: "__proto__", kind: "pad" }, { id: "ok", kind: "nothing" }, { id: "p", kind: "pad", low: NaN, steps: "no" }], light: "x" }), { ...roles.firstRole(), says: "", name: "x".repeat(24), seats: 16, senses: [{ ...roles.sense("pad"), id: "p" }] });
    assert.ok(roles.lookOf(r).parts.filter((k) => k.type === "sense").length === 2); assert.deepEqual(roles.trouble(r), []);
    near(roles.bentBy({ ...roles.sense("tilt"), dead: 0.1 }, 0.55), 0.5); near(roles.bentBy({ ...roles.sense("pad"), low: 1, high: 0 }, 0.25), 0.75);
    const list = [{ v: 0.2, at: 1 }, { v: 0.9, at: 2 }]; near(roles.gathered("mean", list, 0), 0.55); near(roles.gathered("sum", list, 0), 0.6); near(roles.gathered("strongest", list, 0), 0.9); near(roles.gathered("latest", list, 0), 0.9); near(roles.gathered("mean", [], 0.4), 0.4);
  },
  examples() {
    for (const make of [worlds.garden, worlds.stars]) {
      const p = make(build), back = G.cleaned(copy(p));
      assert.deepEqual(M.broken(p.nodes.find((n) => n.type === "motionlab").values.machine), []);
      assert.equal(back.cables.length, p.cables.length, "nothing falls off in a file");
      assert.equal(compile(back).code, compile(p).code);
      // A copy answers through its own modules.
      const two = G.clone(p.nodes.filter((n) => n.id !== "mixer"), p.cables, 0, 0), ids = new Set(two.nodes.map((n) => n.id));
      for (const n of two.nodes) for (const a of n.values.role?.light ?? []) assert.ok(ids.has(a.node));
    }
  },
  averaging() {
    // Two who tilt are one gravity. When one of them is gone it settles to the other, and then to where it rests.
    let ms = 0; const people = crowds.crowd(() => ms), role = roles.firstRole({ settle: 0.5, senses: [roles.sense("tilt", { id: "t", dead: 0, smooth: 0.05 })] });
    const wait = (s) => { const all = []; for (let i = 0; i < s * 60; i++) (ms += 1000 / 60), people.tick(), all.push(people.value("r", "t_x")); return all; };
    people.cast({ roles: [{ id: "r", title: "", role, machines: [] }], gatherings: [], machines: [] });
    people.join("a", "r"), people.join("b", "r");
    const hold = (s) => { const all = []; for (let i = 0; i < s * 5; i++) people.move("a", { sense: "t", x: 0.9, y: 0.5, held: true }), people.players.get("b")?.here && people.move("b", { sense: "t", x: 0.3, y: 0.5, held: true }), all.push(...wait(0.2)); return all; };
    hold(3); near(people.value("r", "t_x"), 0.6);
    people.leave("b"); const way = hold(3); near(way.at(-1), 0.9); assert.ok(way.every((v, i) => !i || Math.abs(v - way[i - 1]) < 0.03), "no jump on the way");
    people.leave("a"); wait(4); near(people.value("r", "t_x"), 0.5);
  },
  silence() {
    // A telephone that stops in the middle of a gesture does not hold on to anything.
    let ms = 0; const people = crowds.crowd(() => ms), role = roles.firstRole({ senses: [roles.sense("button", { id: "k" })] });
    people.cast({ roles: [{ id: "r", title: "", role, machines: [] }], gatherings: [], machines: [] }); people.join("a", "r"); people.act("a", { sense: "k", do: "down", force: 1 });
    people.tick(); assert.equal(people.value("r", "k_held"), 1); ms += 3000; people.tick(); assert.equal(people.value("r", "k_held"), 0);
    assert.equal(people.act("nobody", { sense: "k", do: "down" }).ok, false); people.leave("a"); assert.equal(people.act("a", { sense: "k", do: "down" }).ok, false, "whoever has left plays no more");
    for (const w of ["a", "b", "c", "d"]) assert.ok(people.join(w, "r")); assert.equal(people.join("e", "r"), undefined, "no more seats than there are");
  },
  together() {
    // Two fingers: how far apart they are, and a moment that opens when both hold still.
    let ms = 0; const people = crowds.crowd(() => ms), role = roles.firstRole({ senses: [roles.sense("pad", { id: "p" })] }), values = { ...gatherings.gatheringStarts, calm: 0 };
    people.cast({ roles: [{ id: "r", title: "", role, machines: [] }], gatherings: [{ id: "g", values, from: ["r"] }], machines: [] }); people.join("a", "r"), people.join("b", "r");
    const at = (xa, xb) => { ms += 50; people.move("a", { sense: "p", x: xa, y: 0.5, held: true }); people.move("b", { sense: "p", x: xb, y: 0.5, held: true }); people.tick(); };
    for (let i = 0; i < 20; i++) at(i % 2, 1 - (i % 2)); near(people.value("g", "far"), 1 / Math.SQRT2); assert.equal(people.value("g", "open"), 0, "they move");
    for (let i = 0; i < 20; i++) at(0.5, 0.6); near(people.value("g", "far"), 0.1 / Math.SQRT2); assert.equal(people.value("g", "open"), 1);
    assert.equal(people.events("g", ["go"], 0, 1, false).length, 1, "it begins once"); people.leave("b"); ms += 50; people.tick(); assert.equal(people.value("g", "open"), 0);
  },
  soon() {
    // What leads straight into an instrument sounds at once. The song does not play it again, and it is still there to keep.
    let ms = 0, can = true; const people = crowds.crowd(() => ms), rung = [], role = (grid) => roles.firstRole({ senses: [roles.sense("pad", { id: "p", grid })] });
    people.time({ next: () => 1, cps: () => 0.5, on: () => true }); people.quick((id, e) => can && !!rung.push([id, e.exit]));
    const touch = (grid) => { people.cast({ roles: [{ id: "r", title: "", role: role(grid), machines: [] }], gatherings: [], machines: [] }); people.still(); people.join("a", "r"); people.act("a", { sense: "p", do: "down", x: 0.5, y: 0.5, force: 1 }); ms += 400; return [people.events("r", ["p_note"], 0, 9, true).length, people.events("r", ["p_note"], 0, 9, false).length]; };
    assert.deepEqual(touch(""), [0, 1]); assert.ok(rung.some(([id, exit]) => id === "r" && exit === "p_note"));
    const many = rung.length; assert.deepEqual(touch("8"), [1, 1], "in a grid it waits for its place"); assert.equal(rung.length, many);
    can = false; assert.deepEqual(touch(""), [1, 1], "and what nobody can sound at once is the song's");
  },
  story() {
    // The six roles in the garden, each from its own telephone, and what the song makes of it.
    const w = play(worlds.garden(build)), id = w.id("Gravity Garden"), now = () => R.sounds(id), sit = (who, role) => assert.ok(w.people.join(who, w.id(role)), role);
    w.go(1); const quiet = now().m.parts.length;
    for (const [who, role] of [["g", "Gravity"], ["a", "Architect"], ["p", "Gardener"], ["u", "Pulse"], ["l", "Life"]]) sit(who, role);
    assert.equal(w.people.act("a", { sense: "map", do: "draw", points: [0.3, 0.2, 0.32, 0.5, 0.3, 0.9], pick: 1 }).ok, true);
    assert.equal(w.people.act("p", { sense: "map", do: "plant", x: 0.6, y: 0.2 }).ok, true);
    const bodies = now().run(w.at).s.bodies.length;
    const fired = w.people.act("l", { sense: "map", do: "launch", x: 0.1, y: 0.5, vx: 1, vy: 0, kept: 4 }); assert.equal(fired.ok, true, fired.says);
    w.go(0.1); assert.equal(now().m.parts.length, quiet + 2); assert.equal(now().run(w.at).s.bodies.length, bodies + 1);
    const mine = () => now().run(w.at).s.bodies.find((b) => b.by === "l"), before = mine(); assert.ok(before.vx > 1, JSON.stringify(before));
    w.people.act("u", { sense: "map", do: "push", x: 0.5, y: 0.5, force: 1 }); w.go(0.3); assert.ok(now().run(w.at).marks?.some?.((k) => k.on === "pushed") ?? true);
    const n = w.heard.length; w.go(4); assert.ok(w.heard.length > n, "it plays");
    assert.ok(w.heard.every((h, i) => !i || h.t >= w.heard[i - 1].t - 0.06), "nothing comes late");
    // One who leaves takes nothing along, unless the role says so; and their things can be cleared.
    w.people.clear("l"); w.go(0.1); assert.equal(mine(), undefined); assert.equal(w.people.pieces.length, 2);
    const kept = w.people.kept(id); assert.equal(kept.length, 2); assert.ok(!JSON.stringify(kept).includes('"by"'));
    const saved = M.cleanedMachine(copy({ ...now().m, parts: [...w.p.nodes.find((n) => n.id === id).values.machine.parts, ...kept] })); assert.equal(saved.parts.length, quiet + 2); assert.equal(saved.parts.at(-1).like, "seed");
    w.people.revert(); w.go(0.1); assert.equal(now().m.parts.length, quiet); assert.equal(w.people.act("a", { sense: "map", do: "undo" }).ok, false);
  },
  rules() {
    // The host decides: pause, mute, no more than there is room for, and the oldest goes first.
    const w = play(worlds.garden(build)), draw = (who) => w.people.act(who, { sense: "map", do: "draw", points: [Math.random() * 0.4, 0.2, 0.8, 0.9], pick: 0 });
    w.go(0.5); w.people.join("a", w.id("Architect")); for (let i = 0; i < 9; i++) assert.ok(draw("a").ok); assert.equal(w.people.pieces.length, 5, "five each");
    w.people.say("a", { paused: true }); assert.equal(draw("a").says, "Paused by the host"); w.people.say("a", { paused: false, muted: true }); assert.equal(draw("a").ok, false); w.people.say("a", { muted: false });
    w.people.change({ density: 0.1 }); assert.ok(w.people.pieces.length <= 5); assert.equal(draw("a").says, "The stage is full"); w.people.change({ density: 1 });
    w.people.undo(); assert.equal(w.people.pieces.length, 4); w.people.clear(); assert.equal(w.people.pieces.length, 0); w.people.bring(); assert.equal(w.people.pieces.length, 4); w.people.revert();
    assert.equal(w.people.act("a", { sense: "map", do: "launch", x: 0.5, y: 0.5 }).ok, false, "a role does what it does and nothing else");
  },
  moon() {
    // The wires of the second world: stars that are put out are heard, and two who hold still open the chord.
    const w = play(worlds.stars(build)); w.go(1); const quiet = w.heard.filter((h) => h.v.velocity).length;
    w.people.join("a", w.id("Stargazer")); for (const [x, y] of [[0.7, 0.5], [0.5, 0.8], [0.3, 0.4]]) { assert.ok(w.people.act("a", { sense: "map", do: "launch", x, y, pick: 0 }).ok); w.people.players.get("a").last.clear(); }
    w.go(4); assert.ok(w.heard.length > quiet);
    // Each is heard as it is put there, wherever the hand is. Nobody waits for it to come round.
    const tones = [[0.5, 0.45], [0.9, 0.9], [0.22, 0.75], [0.7, 0.2]].map(([x, y]) => { const n = w.heard.length; w.people.players.get("a").last.clear(); assert.ok(w.people.act("a", { sense: "map", do: "launch", x, y, pick: 1 }).ok); w.go(0.2); const own = w.heard.slice(n).find((h) => Math.abs(h.v.velocity - 0.45) < 0.01); assert.ok(own, "a drifter is heard where it is put"); return own.v.note; });
    assert.ok(new Set(tones).size > 2, "and where it is decides how high: " + tones);
  },
  chain() {
    // Notes of a pad go through the scale like any others, and a hit strikes a drum.
    let p = G.blank(); p = { ...p, nodes: [...p.nodes, { id: "r", type: "role", x: 0, y: 0, values: { role: roles.firstRole() } }, { id: "s", type: "synth", x: 0, y: 0, values: G.starting("synth") }, { id: "d", type: "drum", x: 0, y: 0, values: G.starting("drum") }] };
    for (const c of [{ from: "r", to: "s", port: "in", rows: ["pad_note"] }, { from: "r", to: "d", port: "rhythm", rows: ["pad_down"] }, { from: "r", to: "s", port: "level", rows: ["pad_y"] }, { from: "s", to: "mixer", port: "in" }, { from: "d", to: "mixer", port: "in" }]) { const next = G.connected(p, c); assert.ok(next, c.port); p = next; }
    assert.equal(G.connected(p, { from: "r", to: "s", port: "level", rows: ["all"] }), undefined, "a whole person is not a number");
    const w = play(p); w.people.join("a", "r"); w.go(0.25); w.people.act("a", { sense: "pad", do: "down", x: 0.5, y: 0.5 }); w.people.move("a", { sense: "pad", x: 0.5, y: 0.55, held: true }); w.go(0.25); w.people.move("a", { sense: "pad", x: 0.5, y: 0.9, held: true }); w.go(0.25);
    const tones = w.heard.filter((h) => h.name === "synth"), hits = w.heard.filter((h) => h.name === "kick"); assert.equal(hits.length, 1, JSON.stringify(w.heard)); assert.ok(tones.length === 2 && tones[0].v.note !== tones.at(-1).v.note, JSON.stringify(w.heard)); assert.ok(hits[0].t >= 0.25 && hits[0].t < 0.3);
  },
  cost() {
    // Three who tilt without a pause while the world plays. Counting which lines were reached makes it some fifteen times slower.
    const w = play(worlds.garden(build)); w.go(1); for (let i = 0; i < 3; i++) w.people.join("g" + i, w.id("Gravity"));
    const t = performance.now(); for (let i = 0; i < 160; i++) { for (let k = 0; k < 3; k++) w.people.move("g" + k, { sense: "tilt", x: Math.random(), y: Math.random(), held: true }); w.go(0.025); } const each = (performance.now() - t) / 160;
    console.log(`   ${each.toFixed(2)} ms for each 50 ms of song`); assert.ok(each < (process.env.NODE_V8_COVERAGE ? 150 : 25), String(each));
  },
};
const only = process.argv.slice(2);
for (const [name, f] of Object.entries(tests)) if (!only.length || only.includes(name)) { try { await f(); console.log("ok", name); } catch (e) { console.log("FAIL", name, e.stack); process.exitCode = 1; } }
process.exit();
