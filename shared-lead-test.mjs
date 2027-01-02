// Play, Stage and Conduct without a browser: one person with several roles, fingers from landing to
// leaving, and controls that go out, come home and are never saved by themselves. docs/play-from-the-stage.md
// node shared-lead-test.mjs [name]
import assert from "node:assert/strict";
import { parts, run } from "./motionlab-parts.mjs";
const { runtime: R, compile, G, patch: build, roles, crowds, worlds, gatherings, conducts, paces, gestures2: T, casts } = parts;
R.patience.ms = Infinity;
const copy = (v) => JSON.parse(JSON.stringify(v)), near = (a, b, d = 0.01, says = "") => assert.ok(Math.abs(a - b) <= d, `${says} ${a} is not ${b}`);
/** The time that a hand is followed in. It goes with the song here, so that a busy computer makes no difference. */
let ms = 1000;
/** A patch that plays, with the stage told of it as the studio tells it. */
function play(p) {
  const people = crowds.people, made = run(compile(p).code);
  let at = 0;
  performance.now = () => ms;
  const w = { people, p, heard: [], id: (name) => p.nodes.find((n) => (n.name ?? n.values.role?.name) === name || n.values.role?.name === name)?.id, get at() { return at; }, go(bars) {
    for (const end = at + bars; at < end - 1e-9; ) { const to = Math.min(end, at + 0.025); ms += (to - at) * 2000; for (const [name, pat] of Object.entries(made)) for (const h of pat.queryArc(at, to, { _cps: 0.5, cyclist: "cyclist" })) if (h.hasOnset()) w.heard.push({ t: +h.whole.begin, name, v: h.value }); at = to; people.tick(); }
    return w.heard;
  } };
  people.cast({ roles: [], gatherings: [], machines: [] }), people.revert(), R.restart(), people.still();
  people.time({ next: () => at, cps: () => 0.5, on: () => true }), people.cast(casts.castOf(p));
  return w;
}
const tool = (kind, more = {}, key = kind) => ({ key, role: "r", control: { id: "c", kind, name: kind, says: "", mid: [0.5, 0.5], steps: 1, rest: 0, ...more } });
function hands() { const log = [], t = T.touches({ move: (k, m) => log.push(["move", k.key, m]), act: (k, a) => log.push([a.do, k.key, a]), choice: () => ({ pick: 0, life: 1, tune: 0 }) }); return { t, log, acts: () => log.filter((k) => k[0] !== "move"), last: () => log.findLast((k) => k[0] === "move")[2] }; }
const tests = {
  person() {
    // Two roles in two hands are one person: it takes two people to open what takes two people.
    let ms = 0; const people = crowds.crowd(() => ms), role = (id) => ({ id, title: id, role: roles.firstRole({ senses: [roles.sense("pad", { id: "p" })] }), machines: [] });
    people.cast({ roles: [role("r"), role("q")], gatherings: [{ id: "g", values: { ...gatherings.gatheringStarts, when: "touch", long: 0, calm: 0 }, from: ["r", "q"] }], machines: [] });
    people.join("host-r", "r", "Host", true, "host"), people.join("host-q", "q", "Host", true, "host");
    const hold = (...who) => { for (let i = 0; i < 4; i++) { ms += 50; for (const k of who) people.move(k, { sense: "p", x: 0.5, y: 0.5, held: true }); people.tick(); } return people.value("g", "open"); };
    assert.equal(hold("host-r", "host-q"), 0, "one person is not two"); people.join("ada", "r"); assert.equal(hold("host-r", "host-q", "ada"), 1, "and two are");
  },
  pausing() {
    // Whoever is paused and comes back is paused still, and gets their own seat.
    const people = crowds.crowd(() => 0); people.cast({ roles: [{ id: "r", title: "", role: roles.firstRole({ seats: 1 }), machines: [] }], gatherings: [], machines: [] });
    people.join("a", "r"); people.say("a", { paused: true }); people.leave("a"); assert.equal(people.join("a", "r").paused, true);
    assert.equal(people.join("b", "r"), undefined, "nobody is moved for somebody else"); people.say("a", { paused: false }); people.leave("a"); assert.ok(people.join("b", "r"));
  },
  fingers() {
    // The world is one surface, and each finger keeps what it began with.
    const { t, acts } = hands(), draw = tool("map", { does: "draw" }, "draw"), wave = tool("map", { does: "push" }, "wave");
    assert.ok(t.down(1, draw, 0.1, 0.2, 0)); t.move(1, 0.3, 0.4, 40); assert.ok(t.down(2, wave, 0.8, 0.8, 50)); t.move(1, 0.5, 0.5, 90);
    assert.equal(t.down(3, draw, 0.9, 0.9, 95), false, "a second finger on one drawing draws nothing"); t.move(3, 0.2, 0.9, 120); t.up(3, 130); assert.equal(acts().length, 0);
    t.up(2, 600); t.up(1, 700); assert.deepEqual(acts().map((k) => k[0]), ["push", "draw"]); near(acts()[0][2].force, 0.7); assert.deepEqual(acts()[1][2].points, [0.1, 0.2, 0.3, 0.4, 0.5, 0.5]);
    assert.equal(t.grips().length, 0);
  },
  staggered() {
    // Two fingers are one hand. Whichever goes first, nothing jumps and nothing rings twice.
    for (const first of [1, 2]) {
      const { t, acts, last } = hands(), air = tool("duo"); t.down(1, air, 0.2, 0.5, 0); const a = last(); t.down(2, air, 0.8, 0.7, 40); near(last().x, a.x), near(last().y, a.y);
      t.move(2, 0.9, 0.7, 80); const b = last(); t.up(first, 120); near(last().x, b.x), near(last().y, b.y); assert.equal(last().held, true);
      const left = first === 1 ? 2 : 1, [x, y] = first === 1 ? [0.9, 0.7] : [0.2, 0.5]; t.move(left, x + 0.05, y, 160); near(last().x, b.x + 0.05); t.up(left, 200); assert.equal(last().held, false); assert.deepEqual(acts().map((k) => k[0]), ["down", "up"]);
    }
  },
  cut() {
    // Taken away in the middle: it is let go, and nothing half done is made.
    const { t, acts, last } = hands(); t.down(1, tool("map", { does: "draw" }, "a"), 0.1, 0.1, 0), t.move(1, 0.6, 0.6, 50), t.down(2, tool("pad", { home: true }, "b"), 0.9, 0.9, 60), t.down(3, tool("button", {}, "c"), 0.5, 0.5, 70);
    t.letGo(100); assert.deepEqual(acts().map((k) => k[0] + k[1]), ["downb", "downc", "upb", "upc"]); assert.equal(last().held, false); assert.equal(t.grips().length, 0); t.up(1, 120), t.move(2, 0.1, 0.1, 130); assert.equal(acts().length, 4, "and what comes after is nobody's");
  },
  planes() {
    const { t, acts } = hands(), half = tool("map", { does: "plant", plane: "right" }); assert.equal(t.down(1, half, 0.2, 0.5, 0), false, "outside of what it reaches"); t.up(1, 10); assert.ok(t.down(1, half, 0.75, 0.4, 20)); near(acts()[0][2].x, 0.5); near(t.at(t.grips()[0])[0], 0.75);
  },
  flick() {
    const { t, acts } = hands(), life = tool("map", { does: "launch" }); t.down(1, life, 0.2, 0.5, 0); for (let i = 1; i < 9; i++) t.move(1, 0.2 + i * 0.03, 0.5, i * 16); t.up(1, 130); const a = acts()[0][2]; assert.ok(a.vx > 1 && Math.abs(a.vy) < 0.01, JSON.stringify(a)); near(a.x, 0.2);
    t.down(2, life, 0.6, 0.6, 500), t.up(2, 540); assert.equal(acts()[1][2].vx, 0, "a tap leaves it where it is");
  },
  saved() {
    const c = { version: 1, steers: [conducts.steer({ id: "a", low: 0.2, high: 0.8, home: 0.4, reach: "tempo" })] }; assert.deepEqual(conducts.cleanedConduct(copy(c)), c);
    const odd = conducts.cleanedConduct({ steers: [{ id: "__proto__" }, { id: "x", name: "‮y".repeat(40), low: 9, high: -3, home: NaN, reach: "constructor" }, { id: "x" }] }); assert.equal(odd.steers.length, 1); assert.equal(odd.steers[0].reach, ""); assert.ok(odd.steers[0].low <= odd.steers[0].home && odd.steers[0].home <= odd.steers[0].high);
    for (const make of [worlds.garden, worlds.stars]) { const p = make(build), back = G.cleaned(copy(p)); assert.deepEqual(copy(back.nodes.find((n) => n.type === "conduct").values), copy(p.nodes.find((n) => n.type === "conduct").values)); assert.equal(back.cables.length, p.cables.length); assert.equal(compile(back).code, compile(p).code); }
  },
  home() {
    // Out, and softly home again. It never leaves its range, and nothing of it is in the song.
    let ms = 0; const people = crowds.crowd(() => ms), c = { version: 1, steers: [conducts.steer({ id: "a", low: 0.2, high: 0.8, home: 0.4, smooth: 0.3 })] }, before = copy(c); people.cast({ roles: [], gatherings: [], machines: [], conducts: [{ id: "n", conduct: c, used: ["a"] }] });
    const wait = (s) => { const all = [people.value("n", "a")]; for (let i = 0; i < s * 60; i++) (ms += 1000 / 60), people.tick(), all.push(people.value("n", "a")); return all; };
    people.lead("n", "a", 5); const out = wait(3); near(out.at(-1), 0.8); people.lead("n", "a", NaN); near(people.led.get("n.a").to, 0.8);
    people.homeward(); const back = wait(3); near(back.at(-1), 0.4); for (const way of [out, back]) assert.ok(way.every((v, i) => !i || Math.abs(v - way[i - 1]) < 0.04), "no jump"); assert.deepEqual(c, before);
  },
  tempo() {
    // The clock goes faster, and a song whose code is read in the middle of it is as it was written.
    const people = crowds.people, clock = { cps: 0.5 }, set = (v) => (clock.cps = v), c = { version: 1, steers: [conducts.steer({ id: "t", smooth: 0, reach: "tempo" })] }; people.cast({ roles: [], gatherings: [], machines: [], conducts: [{ id: "n", conduct: c, used: [] }] });
    paces.keepPace(120, clock, () => assert.fail("nobody leads")); people.lead("n", "t", 1), people.tick(); paces.keepPace(120, clock, set); near(clock.cps, 0.7, 1e-6);
    const reading = paces.unpaced(async () => { clock.cps = 0.5; paces.keepPace(120, clock, () => assert.fail("not while it is read")); return clock.cps * 240; }); return reading.then((bpm) => { assert.equal(bpm, 120); paces.keepPace(120, clock, set); near(clock.cps, 0.7, 1e-6); people.homeward(), people.tick(), paces.keepPace(120, clock, set); assert.equal(clock.cps, 0.5); });
  },
  older() {
    // A song from before has what every song has. One with a Conduct of its own has that and nothing else.
    const p = worlds.garden(build), old = { ...p, nodes: p.nodes.filter((n) => n.type !== "conduct"), cables: p.cables.filter((c) => p.nodes.find((n) => n.id === c.from).type !== "conduct") }; assert.deepEqual(casts.castOf(old).conducts.map((c) => c.id), [casts.PLAIN]); assert.ok(compile(G.cleaned(copy(old))).code);
    const mine = casts.castOf(p).conducts; assert.equal(mine.length, 1); assert.deepEqual(mine[0].used.sort(), ["density", "gravity", "growth"]); assert.deepEqual(mine[0].among.gravity, ["Gravity"]), assert.deepEqual(mine[0].among.density, []);
  },
  gravity() {
    // A guest chooses which way, and the one who leads how hard. Home again the guest's hand is as it was.
    const w = play(worlds.garden(build)), lead = w.p.nodes.find((n) => n.type === "conduct").id, world = w.id("Gravity Garden"), sum = () => R.sounds(world).run(w.at).s.bodies.filter((b) => b.tag === "star").reduce((n, b) => n + b.vx, 0);
    w.go(0.5); w.people.join("bo", w.id("Gravity")); const lean = (bars) => { for (let i = 0; i < bars * 8; i++) w.people.move("bo", { sense: "tilt", x: 0.95, y: 0.5, held: true }), w.go(0.125); };
    w.people.lead(lead, "gravity", 0); for (let i = 0; i < 90; i++) w.people.tick(); w.people.led.get(lead + ".gravity").v = 0; const still = sum(); lean(0.5); const weak = sum() - still;
    w.people.lead(lead, "gravity", 1); w.people.led.get(lead + ".gravity").v = 1; const from = sum(); lean(0.5); const strong = sum() - from; assert.ok(strong > weak + 2, `${weak} and then ${strong}`);
    w.people.homeward(); assert.ok(w.people.players.get("bo").hands.get("tilt").held && w.people.players.get("bo").hands.get("tilt").x === 0.95, "the guest still leans");
  },
  opening() {
    // The first scene: the one who leads draws a wall, and something that a friend sent off hits it and is heard.
    const w = play(worlds.garden(build)); w.go(0.5); w.people.join("host-a", w.id("Architect"), "Host", true, "host"), w.people.join("ada", w.id("Life"));
    w.people.move("host-a", { sense: "map", x: 0.34, y: 0.2, held: true }); w.go(0.05); const now = w.heard.filter((h) => Math.abs(h.t - 0.5001) < 0.002); assert.ok(now.length, "the first touch itself is heard");
    assert.ok(w.people.act("host-a", { sense: "map", do: "draw", points: [0.34, 0.1, 0.34, 0.9], pick: 0 }).ok); const n = w.heard.length;
    assert.ok(w.people.act("ada", { sense: "map", do: "launch", x: 0.2, y: 0.5, vx: 1.5, vy: 0, life: 1, pick: 0 }).ok); w.go(1); const world = R.sounds(w.id("Gravity Garden")), hits = world.notes("strings", w.at - 1, w.at); assert.ok(hits.some((k) => k.it?.by === "ada"), "what Ada sent off rings in the wall: " + JSON.stringify(hits)); assert.ok(w.heard.length > n);
  },
};
const only = process.argv.slice(2); let bad = 0;
for (const [name, f] of Object.entries(tests)) if (!only.length || only.includes(name)) { try { await f(); console.log("ok " + name); } catch (e) { bad++; console.log("FAILED " + name, e.stack?.split("\n").slice(0, 5).join("\n")); } }
process.exit(bad ? 1 : 0);
