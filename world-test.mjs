// World: what is in it, what strikes it, and how it moves. First without a browser, then with one.
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { build } from "esbuild";
import { n as tones, stack, silence } from "@strudel/core";
import { mini } from "@strudel/mini";
const made = await build({
  stdin: {
    contents: `export * as W from "./src/lib/patch/world/world";export * as P from "./src/lib/patch/world/play";export {starts} from "./src/lib/patch/world/starts";
      export {materials} from "./src/lib/patch/world/materials";export {compile} from "./src/lib/patch/compile";export {cleaned,reshaped,reformed,copy} from "./src/lib/patch/graph";export {modules,moduleOf} from "./src/lib/patch/modules";export {examples} from "./src/lib/patch/examples";
      export {pushAt} from "./src/lib/world/forces";export {bodies,bodiesReady} from "./src/lib/world/bodies";export {layout} from "./src/lib/world/layout";export {readGlb} from "./src/lib/world/meshes";
      export {sheetNet,ballNet,step,strike,restart,spread} from "./src/lib/world/springs";export {placed} from "./src/lib/world/maths";
      export * as T from "./src/lib/world/ties";export {wallOf,outside} from "./src/lib/world/walls";export * as C from "./src/lib/world/chain";export {urchin} from "./src/lib/patch/world/starts";export * as D from "./src/lib/patch/world/director";export {eclipse} from "./src/lib/patch/world/starts";export * as A from "./src/lib/world/alive";export {outlines,filled,solid} from "./src/lib/world/letters";export {pour,flow} from "./src/lib/world/drops";export {toneOf,kind} from "./src/lib/world/chimes";export * as Sea from "./src/lib/world/water";export {turnedBy,spun} from "./src/lib/patch/world/hand";export {shot} from "./src/lib/world/maths";`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  platform: "node",
  external: ["@dimforge/*"],
  write: false,
});
const source = made.outputFiles[0].text.replace(/(["'])@dimforge\/rapier3d-deterministic-compat\1/g, JSON.stringify(new URL("./node_modules/@dimforge/rapier3d-deterministic-compat/dist/rapier.mjs", import.meta.url).href));
const L = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const { W, P, A } = L;
const again = (v) => JSON.parse(JSON.stringify(v));
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const part = (name) => !only.length || only.includes(name);

/** A four-sided model in the smallest file that is still a real one. */
function glb({ corners = [[0, 1, 0], [-1, -1, 1], [1, -1, 1], [0, -1, -1]], sides = [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2], more = {} } = {}) {
  const at = Buffer.from(new Float32Array(corners.flat()).buffer),
    order = Buffer.from(new Uint16Array(sides).buffer),
    bin = Buffer.concat([at, order, Buffer.alloc((4 - (order.length % 4)) % 4)]);
  let text = JSON.stringify({
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: corners.length, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] },
      { bufferView: 1, componentType: 5123, count: sides.length, type: "SCALAR" },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: at.length }, { buffer: 0, byteOffset: at.length, byteLength: order.length }],
    buffers: [{ byteLength: bin.length }],
    ...more,
  });
  text += " ".repeat((4 - (text.length % 4)) % 4);
  const head = Buffer.alloc(20),
    second = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + text.length + bin.length, 8);
  head.writeUInt32LE(text.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  second.writeUInt32LE(bin.length, 0);
  second.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, Buffer.from(text), second, bin]);
}
const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

if (part("model")) {
  // Every world that comes with the app is within its own limits, and the same after saving.
  for (const s of L.starts) {
    const w = s.make();
    assert.deepEqual(W.cleanedWorld(again(w)), again(W.cleanedWorld(w)), s.name + " survives saving");
    assert.equal(W.cleanedWorld(w).things.length, w.things.length, s.name);
    for (const t of w.things)
      for (const f of W.kindOf[t.type].fields) {
        const v = t.values[f.key] ?? (f.later ? f.value : undefined);
        for (const x of Array.isArray(v) ? v : [v]) if (f.min !== undefined) assert.ok(x >= f.min && x <= f.max, `${s.name}: ${t.name} ${f.key} is ${x}`);
        if (f.options) assert.ok(f.options.includes(v), `${s.name}: ${t.name} ${f.key} is ${v}`);
      }
  }
  // Nothing that is written in a file can break it.
  for (const bad of [null, 7, [], {}, { things: "x" }, { things: [{ type: "sphere", id: "a", values: { at: ["x", 1e99, NaN], size: -4, copies: 1e9 } }, { type: "__proto__" }, { type: "sphere", id: "a" }], params: [{ key: "constructor", min: 5, max: 1 }] }]) {
    const w = W.cleanedWorld(bad);
    assert.equal(w.things.filter((t) => t.type === "camera").length, 1);
    assert.equal(w.things.filter((t) => t.type === "air").length, 1);
    assert.equal(new Set(w.things.map((t) => t.id)).size, w.things.length, "everything has a name of its own");
    for (const t of w.things) for (const v of Object.values(t.values).flat()) assert.ok(typeof v !== "number" || Number.isFinite(v));
  }
  // Sockets keep their cables when things change name or place.
  const w = L.starts[1].make(),
    ports = (v) => W.triggers(v).map((t) => t.port).sort();
  const renamed = { ...w, things: [...w.things].reverse().map((t) => ({ ...t, name: "New " + t.name })) };
  assert.deepEqual(ports(renamed), ports(w));
  assert.deepEqual(renamed.params.map((p) => p.key), w.params.map((p) => p.key));
  // Copies have knobs and sockets apart from what they were made from.
  const two = W.twice(w, "wave");
  assert.equal(ports(two.world).length, ports(w).length + 1);
  assert.ok(!ports(w).includes("hit_" + two.id));
  // The music knows nothing about the world, and its cables follow what is in it.
  let seen = 0;
  for (const e of L.examples) {
    const p = e.make(),
      n = p.nodes.find((n) => n.type === "vWorld");
    if (!n) continue;
    seen++;
    const code = L.compile(p, e.name).code,
      back = L.cleaned(again(p));
    assert.equal(L.compile(back, e.name).code, code, e.name + " after saving");
    assert.equal(back.cables.length, p.cables.length, e.name + " keeps its cables");
    assert.ok(!/world|gravity|impulse|phaseLanding/i.test(code.replace(e.name, "")), e.name + " exports only music");
    const other = L.reshaped(p, n.id, W.empty());
    assert.equal(L.compile(other, e.name).code, code, "another world, the same music");
    assert.ok(!other.cables.some((c) => c.to === n.id && /^hit_/.test(c.port)), "cables to what is gone go too");
  }
  assert.equal(seen, 20, "twenty examples with a world");
  assert.equal(new Set(L.examples.map((e) => e.name)).size, L.examples.length, "no two examples share a name");
  // A world saved before there were beams, blinds and sounds looks and sounds as it did.
  const old = again(L.starts.find((s) => s.name === "Collapse").make());
  for (const t of old.things) for (const k of ["beams", "through", "sounds", "loud", "beat", "falls", "deep"]) delete t.values[k];
  for (const t of W.cleanedWorld(old).things) {
    if (t.type === "air") assert.equal(t.values.beams, 0);
    if (t.type === "light") assert.equal(t.values.through, "nothing");
    if (t.type === "box") (assert.equal(t.values.sounds, "nothing"), assert.equal(t.values.falls, "stays there"));
  }
  for (const k of W.kinds) assert.equal(new Set(k.fields.map((f) => f.key)).size, k.fields.length, k.title + " has every name once");
  // Everything in Material Lab begins at nothing, so a world from before it looks as it did.
  for (const k of W.kinds.filter((k) => W.finished(k))) {
    const v = W.fresh(k.type).values;
    for (const key of ["clear", "oil", "holo", "brush", "wax", "fuzz", "rim", "flow"]) assert.equal(v[key], 0, k.title + " " + key);
    assert.equal(v.relief, "smooth");
    for (const m of L.materials) {
      const t = W.cleanedWorld({ things: [{ type: k.type, id: "a", values: { ...v, ...m.values } }] }).things.find((o) => o.id === "a");
      for (const [key, x] of Object.entries(m.values)) assert.deepEqual(t.values[key], x, `${m.name} on ${k.title}: ${key}`);
    }
  }
  // Words are words, however much somebody pastes.
  const says = (text) => W.cleanedWorld({ things: [{ type: "words", id: "a", values: { text } }] }).things.find((t) => t.type === "words").values.text;
  assert.ok([...says("Å".repeat(900))].length <= W.MOST_LETTERS);
  for (const bad of [7, null, {}, ["x"]]) assert.equal(typeof says(bad), "string");
}

if (part("motion")) {
  // A wave gives the same push however often it is looked at.
  const speed = (dt) => {
    let v = 0;
    const wave = { at: [0, 0, 0], r: 0, force: 5, speed: 8, reach: 2, wide: 0.25 };
    for (let t = 0; t < 1; t += dt) (wave.r = t * 8), (v += L.pushAt([], [wave], [1, 0, 0])[0] * dt);
    return v;
  };
  const right = speed(1 / 2000);
  for (const fps of [120, 240]) assert.ok(Math.abs(speed(1 / fps) / right - 1) < 0.05, `the same wave at ${fps}`);

  // A sheet swings after it has been hit, comes to rest, and is never thrown apart.
  const still = L.placed([0, 0, 0], [0, 0, 0], [1, 1, 1]);
  for (const [name, net] of [["sheet", L.sheetNet(3, 2, "its edges", 1)], ["ball", L.ballNet(0.6, 1)]]) {
    L.restart(net, still);
    const rest = [...net.pos],
      off = () => Math.max(...net.pos.map((x, i) => Math.abs(x - rest[i])));
    const free = name === "ball",
      go = (n) => { for (let i = 0; i < n; i++) L.step(net, still, 1 / 120, { tight: 0.5, drag: 1, weight: 1, air: 0.6, free }, [], [], [], -1e9); };
    go(120);
    const calm = off();
    L.strike(net, [rest[0], rest[1], rest[2]], [0, 0, -1], 1, 0.3);
    L.strike(net, name === "ball" ? [0, 0.6, 0] : [0, 0, 0], [0, 0, -1], 9, 0.4);
    let most = 0;
    for (let i = 0; i < 60; i++) (go(1), (most = Math.max(most, off())));
    assert.ok(most > calm + 0.03, `the ${name} moves when it is hit: ${most}`);
    assert.ok(most < 3, `the ${name} holds together: ${most}`);
    for (let i = 0; i < 40; i++) (L.strike(net, [0, 0, 0], [0, 0, -1], 14, 0.4), go(4));
    assert.ok([...net.pos].every(Number.isFinite) && off() < 6, `the ${name} takes a roll of the hardest hits: ${off()}`);
  }

  // The tower stands until it is hit, falls once, is built again in place, and always falls alike.
  for (let i = 0; !L.bodiesReady() && i < 200; i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(L.bodiesReady(), "the physics loads");
  const s = [0.2, 0.15, 0.105],
    turned = (a) => [0, Math.sin((a * Math.PI) / 360), 0, Math.cos((a * Math.PI) / 360)],
    places = L.layout(108, "tower", 1.03, s.map((x) => x * 2), 1).map((p) => ({ at: [p.at[0], p.at[1] - 1.1, p.at[2]], turn: turned(p.turn[1]) }));
  const tower = () => {
    const world = L.bodies([{ id: "t", type: "box", size: s, places, mode: "falls", weight: 1, bounce: 0.1, grip: 0.7, chain: false, still: true }], -1.1),
      out = new Float32Array(16 * 108);
    const read = () => (world.write("t", out), [...out]);
    return { world, read };
  };
  const fall = () => {
    const { world, read } = tower(),
      first = read();
    const off = () => Math.max(...read().map((x, i) => (i % 16 > 11 ? Math.abs(x - first[i]) : 0)));
    for (let i = 0; i < 600; i++) world.step(1 / 120, [], [], 9.8);
    assert.equal(off(), 0, "a tower nobody has hit stands still");
    const wave = { at: [0, -0.4, 0], r: 0, force: 8, speed: 9, reach: 1.6, wide: 0.3 };
    for (let i = 0; i < 40; i++) (wave.r += 9 / 120), world.step(1 / 120, [], [wave], 9.8);
    for (let i = 0; i < 200; i++) world.step(1 / 120, [], [], 9.8);
    assert.ok(off() > 1, "and falls when it is: " + off());
    const fallen = read();
    world.lift(0.8);
    for (let i = 0; i < 140; i++) world.step(1 / 120, [], [], 9.8);
    assert.ok(off() < 0.001, "built again exactly where it stood: " + off());
    for (let i = 0; i < 300; i++) world.step(1 / 120, [], [], 9.8);
    assert.ok(off() < 0.001, "and stands");
    world.free();
    return fallen;
  };
  {
    // A section that begins asks for the tower to be built. While it stands that must not swallow the first strike.
    const { world, read } = tower(),
      first = read(),
      wave = { at: [0, -0.4, 0], r: 0, force: 8, speed: 9, reach: 1.6, wide: 0.3 };
    world.lift(0.8);
    for (let i = 0; i < 40; i++) (wave.r += 9 / 120), world.step(1 / 120, [], [wave], 9.8);
    assert.ok(read().some((x, i) => Math.abs(x - first[i]) > 0.1), "struck at once");
    world.free();
  }
  assert.deepEqual(fall(), fall(), "the same hits make the same ruin");
}

if (part("letters")) {
  // An O with a hole in it: the front has the area of the ring, and the hole is not covered.
  const n = 80,
    ring = (x, y) => Math.max(0, Math.min(1, 30.5 - Math.hypot(x - 40, y - 40))) * Math.max(0, Math.min(1, Math.hypot(x - 40, y - 40) - 14.5)),
    // Up is up in a letter, and down on the canvas it is painted on.
    loops = L.outlines(ring, n, n).map((l) => l.map(([x, y]) => [x, n - y]));
  assert.equal(loops.length, 2, "one line outside and one inside");
  const size = (l) => Math.abs(l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0) / 2),
    [outer, hole] = [...loops].sort((a, b) => size(b) - size(a)),
    corners = L.filled(outer, [hole]);
  let area = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = corners.slice(i, i + 3);
    const own = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    area += own;
    if (own > 0.2) assert.ok(Math.hypot((a[0] + b[0] + c[0]) / 3 - 40, (a[1] + b[1] + c[1]) / 3 - 40) > 13, "nothing over the hole");
  }
  assert.ok(Math.abs(area / (size(outer) - size(hole)) - 1) < 0.01, "all of it is covered once: " + area);
  const g = L.solid(loops.map((l) => l.map(([x, y]) => [(x - 40) / 30, (y - 40) / 30])), 0.05);
  assert.ok(g.data.length % 24 === 0 && [...g.data].every(Number.isFinite), "whole triangles");
  for (let i = 0; i < g.data.length; i += 8) assert.ok(Math.abs(Math.hypot(...g.data.slice(i + 3, i + 6)) - 1) < 0.02, "every side faces somewhere");

  // Drops gather, are torn apart by a wave, gather again, and are never lost.
  const at = L.placed([0, 0, 0], [0, 0, 0], [1, 1, 1]),
    d = L.pour(14, 0.9, 1, at),
    wide = () => Math.max(...Array.from({ length: 14 }, (_, i) => Math.hypot(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]))),
    go = (steps, waves = []) => { for (let i = 0; i < steps; i++) { for (const w of waves) w.r += w.speed / 120; L.flow(d, at, 1 / 120, { hold: 0.8, drag: 1 }, [], waves, [], -5); } };
  go(480);
  const calm = wide();
  go(30, [{ at: [0, 0, 0], r: 0, force: 7, speed: 9, reach: 1.6, wide: 0.35 }]);
  go(20);
  const torn = wide();
  go(600);
  assert.ok(torn > calm * 1.3, `torn apart: ${torn} from ${calm}`);
  assert.ok(wide() < calm * 1.2, `and together again: ${wide()}`);
  for (let k = 0; k < 40; k++) go(6, [{ at: [0, 0, 0], r: 0, force: 20, speed: 9, reach: 6, wide: 0.5 }]);
  assert.ok([...d.pos].every((x) => Number.isFinite(x) && Math.abs(x) < 60), "a roll of the hardest hits loses none");

  // Whatever lands is in the key, and large things sound deeper than small ones.
  for (const scale of [[0, 2, 3, 5, 7, 8, 10], [0, 2, 4, 5, 7, 9, 11], [0, 3, 5, 7, 10]])
    for (const sounds of ["glass", "wood", "metal", "a drum"])
      for (let index = 0; index < 60; index++) {
        const tone = (size) => L.toneOf({ sounds, index, size, force: 1, loud: 1, beat: true }, 5, scale);
        assert.ok(scale.includes((((tone(0.1) - 5) % 12) + 12) % 12), `${sounds} ${index} in the key`);
        assert.ok(tone(1) <= tone(0.05));
      }
}

// What a world has played, written down, is what Strudel plays back.
if (part("take")) {
  const heard = (v) => {
    const { head, force, pan } = P.takeCode(v),
      own = (code) => Function("n", "stack", "silence", "mini", "return " + code.replace(/"(.*?)"/g, 'mini("$1")'))(tones, stack, silence, mini);
    let p = own(head);
    if (force) p = p.withValue((x) => ({ x })).velocity(own(force));
    if (pan) p = p.pan(own(pan));
    return p.queryArc(0, v.bars).filter((h) => h.hasOnset()).map((h) => [+h.whole.begin, +h.whole.end - +h.whole.begin, h.value.n ?? 0, h.value.velocity, h.value.pan ?? 0.5]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  };
  const close = (a, b, what) => {
    assert.equal(a.length, b.length, what + ": as many");
    a.forEach((e, i) => e.forEach((x, k) => assert.ok(Math.abs(x - b[i][k]) < 2e-3, `${what}: event ${i} is ${e} and not ${b[i]}`)));
  };
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = again(L.modules.landings.defaults);
  for (const bars of P.lengths)
    for (const grid of P.grids)
      for (const gives of ["hits", "height"]) {
        const take = P.cleanedTake(Array.from({ length: bars * 9 }, () => [chance() * bars, Math.floor(chance() * 10), chance(), chance()]), bars),
          v = { ...base, bars, grid, gives, take, from: "take" },
          want = P.settledTake(v).map((e) => [e.at, e.long, gives === "hits" ? 0 : e.step, e.force, e.pan]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
        close(heard(v), want, `${bars} bars, ${grid}, ${gives}`);
        if (grid === "as they fall") for (const e of take) assert.ok(want.some((w) => Math.abs(w[0] - e[0]) < 1 / 900), "nothing has moved");
      }
  // Things that land together: a chord of tones, but one hit.
  const both = [[0.5, 2, 0.4, 0.5], [0.5, 5, 0.9, 0.5]];
  assert.equal(heard({ ...base, bars: 1, gives: "height", take: both }).length, 2);
  assert.deepEqual(heard({ ...base, bars: 1, gives: "hits", take: both }).map((e) => e[3]), [0.9], "the harder one is heard");
  assert.equal(heard({ ...base, bars: 1, take: [] }).length, 0);
  assert.equal(P.gridded(0.0621, "1/16"), 0.0625);
  assert.equal(P.gridded(0.0645, "1/16"), 0.0625, "just after is still in time");
  assert.equal(P.gridded(0.08, "1/16"), 0.125);
  // A file can say anything.
  for (const bad of [null, "x", [1], [[NaN, 1, 1, 1]], [["0", 1, 1, 1]], [[-1, 0, 0, 0], [99, 0, 0, 0]]]) assert.deepEqual(P.cleanedTake(bad, 4), []);
  assert.equal(P.cleanedTake(Array(9000).fill([0.5, 1, 1, 1]), 4).length, P.MOST_STRUCK);
  // Who counts: a shape by itself, as a copy, as part of a group, or as what others land on.
  const w = L.starts.find((s) => s.name === "Gravity Keys").make(),
    id = (name) => w.things.find((t) => t.name === name).id,
    ball = { id: id("Balls"), index: 3, at: [1.2, 0, 0], on: { id: id("Peg B2"), index: 0 }, ago: 0 };
  const v = { ...base, least: 0.1 };
  assert.ok(P.played(v, w, ball, 0.5), "everything that lands");
  assert.ok(P.played({ ...v, source: id("Balls") }, w, ball, 0.5));
  assert.ok(P.played({ ...v, source: id("Peg B2") }, w, ball, 0.5), "the peg that it hit");
  assert.ok(!P.played({ ...v, source: id("Peg B3") }, w, ball, 0.5), "another peg");
  assert.ok(!P.played(v, w, ball, 0.05), "too soft");
  assert.ok(!P.played({ ...v, source: "gone" }, w, ball, 1), "what is gone is silent");
  assert.equal(P.played({ ...v, gives: "which one", source: id("Balls") }, w, ball, 1)[1], 3);
  const grouped = { ...w, things: [...w.things.map((t) => (t.id === id("Balls") ? { ...t, values: { ...t.values, group: "g" } } : t)), { type: "group", id: "g", name: "G", values: {} }] };
  assert.ok(P.played({ ...v, source: "g" }, grouped, ball, 0.5), "a group is all that hangs on it");
  // On paper a live source is silent, and a take is the same with and without its world.
  const e = L.examples.find((e) => e.name === "Gravity Keys").make(),
    made = L.compile(e, "x");
  assert.ok(/silence/.test(made.code));
  assert.equal(made.lives.length, 1);
  assert.ok(/phaseLanding/.test(made.lives[0].code));
  const kept = L.cleaned(again({ ...e, nodes: e.nodes.map((n) => (n.type === "landings" ? { ...n, values: { ...n.values, from: "take", take: [[0.25, 3, 0.7, 0.4]] } } : n)) })),
    alone = { ...kept, nodes: kept.nodes.filter((n) => n.type !== "vWorld"), cables: kept.cables.filter((c) => !kept.nodes.some((n) => n.type === "vWorld" && (n.id === c.from || n.id === c.to))) };
  assert.equal(L.compile(kept, "x").lives.length, 0, "a take never plays live as well");
  assert.ok(!/silence|phaseLanding/.test(L.compile(kept, "x").code));
  assert.equal(L.compile(alone, "x").code, L.compile(kept, "x").code, "the take needs no world");
}

// What lives grows the same way for the same seed, keeps within its room and always hangs together.
if (part("living")) {
  const m = L.placed([0, 0, 0], [0, 0, 0], [1, 1, 1]),
    room = { forces: [], waves: [], walls: [], ground: -1 },
    habit = { speed: 1.4, branch: 4, wander: 0.8, thick: 0.02, rough: 0.5, lives: 4, stems: 8, size: 1.6, flat: 0, want: 0.5, aim: [1, 0.5, 0] };
  const grown = (seconds, seed = 1, more = {}, hit) => {
    const g = A.seedling(seed),
      h = { ...habit, ...more };
    for (let i = 0; i < seconds * 120; i++) {
      hit?.(g, h, i);
      A.grow(g, m, 1 / 120, h, room);
      if (i % 60 === 0) {
        const there = new Set(g.parts);
        assert.ok(g.parts.length <= A.MOST_PARTS && g.tips.length <= A.MOST_TIPS && g.spores.length <= A.MOST_SPORES, "within its room");
        assert.ok(g.parts.every((p) => (!p.on || there.has(p.on)) && p.b.at.every(Number.isFinite) && p.b.at[1] >= -1), "nothing hangs in the air");
      }
    }
    return g;
  };
  const shape = (g) => g.parts.map((p) => p.b.at.map((v) => v.toFixed(6)).join()).join();
  assert.equal(shape(grown(3)), shape(grown(3)), "the same seed");
  assert.notEqual(shape(grown(3)), shape(grown(3, 2)), "another seed");
  const spores = (g, h, i) => i % 60 === 30 && (A.bud(g, h, m, 1), A.release(g, 60, 2, 1));
  const old = grown(14, 1, { lives: 0, speed: 3 }, spores);
  assert.ok(old.parts.length > 1200, "it fills its room: " + old.parts.length);
  // It leans towards what it wants.
  const lean = (g) => g.tips.concat(g.parts.map((p) => p.b)).reduce((s, t) => s + t.at[0], 0) / (g.tips.length + g.parts.length);
  assert.ok(lean(grown(2)) > lean(grown(2, 1, { aim: [-1, 0.5, 0] })) + 0.3);
  // One strike is one birth.
  const g = grown(1);
  g.births = [];
  A.bud(g, habit, m, 0.8);
  assert.deepEqual(g.births.map((b) => b.force), [0.8]);
  // Cells: one strike divides one, and when it is full two become one.
  const life = { most: 12, size: 1, speed: 0, hold: 0.5, stick: 0.5, lives: 0 },
    c = A.culture(3),
    wait = (n) => { for (let i = 0; i < n * 120; i++) A.live(c, m, 1 / 120, life, room); };
  wait(0.5);
  assert.equal(c.list.length, 1);
  const much = () => c.list.reduce((s, k) => s + k.r ** 3, 0),
    before = much();
  for (let i = 2; i <= 12; i++) {
    A.divide(c, life, 1);
    wait(1.4);
    assert.equal(c.list.length, i, "one more");
  }
  assert.ok(Math.abs(much() - before) < 0.02 * before, "nothing comes from nothing");
  A.divide(c, life, 1);
  wait(1.4);
  assert.equal(c.list.length, 11, "two melted together");
  assert.equal(c.births.length, 12);
  assert.ok(c.list.every((k) => k.at.every(Number.isFinite)));
  for (let i = 0; i < 11; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(...c.list[i].at.map((v, k) => v - c.list[j].at[k])) > (c.list[i].r + c.list[j].r) * 0.5, "they keep apart");
}

// Soft shapes: an elastic ball without corners, and blocks that are round.
if (part("soft")) {
  const flat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  /** The sharpest bend between two pieces that lie side by side, in degrees. */
  const sharpest = (data, corners) => {
    const sides = new Map();
    let most = 0;
    for (let i = 0; i < corners; i += 3) {
      const p = [0, 1, 2].map((k) => [...data.slice((i + k) * 8, (i + k) * 8 + 3)]),
        [u, v] = [1, 2].map((k) => p[k].map((x, c) => x - p[0][c])),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...n);
      for (let k = 0; k < 3; k++) {
        const key = [p[k], p[(k + 1) % 3]].map((q) => q.map((x) => x.toFixed(5)).join()).sort().join("|"),
          one = n.map((x) => x / l),
          other = sides.get(key);
        if (other) (most = Math.max(most, (Math.acos(Math.min(1, one[0] * other[0] + one[1] * other[1] + one[2] * other[2])) * 180) / Math.PI)), sides.delete(key);
        else sides.set(key, one);
      }
    }
    assert.equal(sides.size, 0, "there is no hole in it");
    return most;
  };
  for (const [fine, most] of [[0.6, 13], [0.85, 7], [1, 4]]) {
    const n = L.ballNet(0.8, fine);
    L.restart(n, flat);
    const mesh = L.spread(n);
    assert.ok(sharpest(mesh.data, mesh.count) < most, `at ${fine} it looks round`);
    for (let i = 0; i < mesh.count; i++) {
      const [x, y, z, a, b, c, u, v] = mesh.data.slice(i * 8, i * 8 + 8);
      assert.ok(Math.abs(Math.hypot(x, y, z) - 0.8) < 0.03 && (x * a + y * b + z * c) / 0.8 > 0.95, "it is as large as it was, and lit from the outside");
      assert.ok(u >= 0 && u <= 1.5 && v >= 0 && v <= 1);
    }
    for (let i = 0; i < mesh.count; i += 3) {
      const u = [0, 1, 2].map((k) => mesh.data[(i + k) * 8 + 6]);
      assert.ok(Math.max(...u) - Math.min(...u) <= 0.5, "no piece holds the whole picture");
    }
    // Also when it has been struck hard.
    L.strike(n, [0, 0, 0.8], [0, 0, -1], 9, 0.35);
    for (let i = 0; i < 20; i++) L.step(n, flat, 1 / 120, { tight: 0.12, drag: 0.5, weight: 1, air: 0.5 }, [], [], [], -1e3);
    const after = L.spread(n).data;
    assert.ok(after.every(Number.isFinite));
    if (fine === 1) assert.ok(sharpest(after, mesh.count) < 45, "a deep dent has no sharp edge");
  }
  // A block with round corners, for what bumps into it.
  const at = (round, p) => L.outside(L.wallOf("box", flat, undefined, round), p);
  const corner = [2, 2, 2];
  assert.ok(Math.abs(at(0, corner).d - Math.sqrt(3)) < 1e-6);
  assert.ok(Math.abs(at(1, corner).d - (Math.hypot(...corner) - 1)) < 1e-6, "at 1 it is a ball");
  assert.ok(at(0.5, corner).d > at(0, corner).d && at(0.5, corner).d < at(1, corner).d);
  for (const round of [0, 0.4, 1]) assert.ok(Math.abs(at(round, [0, 3, 0]).d - 2) < 1e-6 && at(round, [0, 0.4, 0]).d < 0, "its sides are where they were");
  await L.bodiesReady();
  const until = Date.now() + 5000;
  while (!L.bodiesReady() && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
  // Pushed once along the floor, a block soon stops and a ball rolls on. Both come to rest on their side.
  const pushed = (round) => {
    const world = L.bodies([{ id: "b", type: "box", size: [0.2, 0.2, 0.2], round, places: [{ at: [0, -0.7, 0], turn: [0, 0, 0, 1] }], mode: "falls", weight: 1, bounce: 0, grip: 0.7, chain: false, still: false }], -1),
      out = new Float32Array(16);
    for (let i = 0; i < 120; i++) world.step(1 / 120, [], [], 9.8);
    world.write("b", out);
    assert.ok(Math.abs(out[13] + 0.8) < 0.01, "it rests where it is seen to: " + out[13]);
    for (let i = 0; i < 20; i++) world.step(1 / 120, [{ kind: 2, at: [0, 0, 0], way: [1, 0, 0], strength: 8, reach: 1, detail: 1, phase: 0 }], [], 9.8);
    for (let i = 0; i < 90; i++) world.step(1 / 120, [], [], 9.8);
    world.write("b", out);
    world.free();
    return out[12];
  };
  assert.ok(pushed(1) > pushed(0) + 0.3, `the round one rolls: ${pushed(1)} ${pushed(0)}`);
  // Worlds from before have blocks, and hard surfaces.
  const old = W.cleanedWorld({ things: [{ type: "box", id: "a", values: { size: 1 } }] }).things.find((o) => o.id === "a").values;
  assert.deepEqual([old.round, old.soft, old.relief], [0, 0, "smooth"]);
  assert.ok(L.materials.filter((m) => ["soft lumps", "folds", "melting"].includes(m.values.relief) || m.values.soft).length >= 4, "soft materials to begin from");
  console.log("Soft: ok");
}

// Water: what floats, what sinks, and rings that run out and die away.
if (part("water")) {
  const S = L.Sea,
    of = { size: 4, swell: 0, run: 1.8, drag: 0.5 },
    at = [0, 0, 0],
    STEP = 1 / 120,
    axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /** Let something fall in from a little above, and follow it for some seconds. */
  const drop = (weight, { half = [0.3, 0.3, 0.3], round = true, carry = 1, seconds = 12 } = {}) => {
    const w = S.fill(1);
    let y = 1,
      v = 0;
    for (let i = 0; i < seconds * 120; i++) {
      const b = { at: [0, y, 0], axes, half, round, vel: [0, v, 0], mass: 0.4, weight };
      v += S.lift(w, of, STEP, at, 0, b, 9.8, carry).pulls.reduce((n, p) => n + p.by[1], 0) / b.mass - 9.8 * STEP;
      y += v * STEP;
      S.wash(w, of, STEP, at, [{ at: [0, y, 0], half, round }]);
      assert.ok(w.h.every((h) => Math.abs(h) <= 0.45), "the water stays in its place");
    }
    return { y, v, w };
  };
  for (const more of [{}, { round: false }]) {
    const one = drop(1, more);
    assert.ok(Math.abs(one.y) < 0.12 && Math.abs(one.v) < 0.1, "weight 1 floats with half of itself above: " + one.y);
    assert.ok(drop(0.5, more).y > one.y + 0.08, "what is lighter floats higher");
    assert.ok(drop(1.6, more).y < one.y - 0.05 && drop(1.6, more).y > -0.4, "what is heavier lies deeper");
    assert.ok(drop(3, more).y < -3, "and what is very heavy sinks");
  }
  assert.ok(drop(0.5, { carry: 0, seconds: 3 }).y < -5, "at nothing everything sinks");
  // A box that lies askew is turned upright: the deeper side is pushed up more.
  const [c, n] = [Math.cos(0.5), Math.sin(0.5)],
    { pulls } = S.lift(S.fill(1), of, STEP, at, 0, { at: [0, 0, 0], axes: [[c, n, 0], [-n, c, 0], [0, 0, 1]], half: [0.6, 0.1, 0.3], round: false, vel: [0, 0, 0], mass: 1, weight: 1 }, 9.8, 1);
  assert.ok(pulls.reduce((s, p) => s + p.at[0] * p.by[1], 0) < 0, "it rights itself");
  // A strike makes a ring that travels, is alike on every side, and is gone in the end.
  const w = S.fill(1),
    M = S.SPAN,
    row = () => Array.from({ length: M / 2 }, (_, i) => Math.abs(w.h[(M / 2) * M + M / 2 + i])),
    front = () => row().findLastIndex((h) => h > 0.004),
    fronts = [];
  S.press(w, 4, 0, 0, 2, 0.25);
  for (let i = 0; i < 180; i++) (S.wash(w, of, STEP, at, []), i % 60 === 59 && fronts.push(front()));
  assert.ok(fronts[0] > 3 && fronts[1] > fronts[0] + 5 && fronts[2] > fronts[1] + 5, "the ring runs outwards: " + fronts);
  for (const [i, j] of [[20, 7], [31, 2]]) assert.ok(Math.abs(w.h[(M / 2 + i) * M + M / 2 + j] - w.h[(M / 2 + j) * M + M / 2 + i]) < 1e-4, "it is as round one way as the other");
  for (let i = 0; i < 120 * 20; i++) S.wash(w, of, STEP, at, []);
  assert.ok(Math.max(...w.h.map(Math.abs)) < 0.002, "and in the end the water is still");
  // What is there from the start makes no splash, and what is thrown up comes down again.
  const calm = S.fill(1);
  S.wash(calm, of, STEP, at, [{ at: [0, 0, 0], half: [1, 1, 1], round: true }]);
  assert.ok(calm.h.every((h) => !h));
  for (let i = 0; i < 100; i++) S.splash(calm, [0, 0, 0], 0.4, 6);
  assert.equal(calm.drops.length, S.MOST_DROPS, "there is a limit to the drops");
  for (let i = 0; i < 120 * 4; i++) S.fly(calm, of, STEP, at, 0, 9.8);
  assert.equal(calm.drops.length, 0);
  assert.ok(calm.v.some((v) => v), "each of them made a ring");
  // The same sum in the program for the graphics card, and here.
  const glsl = (x, z, t, high) => {
    let o = 0;
    for (const m of S.swellGl.matchAll(/q=([\d.]+)\*dot\(vec2\((-?[\d.]+),(-?[\d.]+)\),p\)\+([\d.]+)\*t\+([\d.e-]+);.*?vec3\(sin\(q\)\*([\d.]+)/g)) o += Math.sin(m[1] * (m[2] * x + m[3] * z) + m[4] * t + +m[5]) * m[6];
    return o * high * 0.2;
  };
  for (const [x, z, t] of [[0, 0, 0], [1.3, -2, 4], [-7, 3, 91]]) assert.ok(Math.abs(glsl(x, z, t, 0.6) - S.swellAt(x, z, t, 0.6)[0]) < 1e-9);
  // Old worlds look as they did.
  const old = W.cleanedWorld({ things: [{ type: "air", id: "air", values: { above: "#ffffff" } }] }).things.find((t) => t.type === "air").values;
  assert.deepEqual([old.sky, old.contact], ["a studio", 0]);
  assert.equal(P.sources({ ...W.empty(), things: [W.fresh("water")] }).length, 1, "what lands on water can be played");
  console.log("Water: ok");
}

// Turned by hand: the angles say the same as the turn they came from.
if (part("turns")) {
  const same = (a, b) => assert.ok([...a].every((v, i) => Math.abs(v - b[i]) < 0.004), [a, b].join(" | "));
  const about = (way, by) => {
    const [x, y, z] = way,
      [c, s] = [Math.cos((by * Math.PI) / 180), Math.sin((by * Math.PI) / 180)],
      k = 1 - c;
    return new Float32Array([c + x * x * k, y * x * k + z * s, z * x * k - y * s, 0, x * y * k - z * s, c + y * y * k, z * y * k + x * s, 0, x * z * k + y * s, y * z * k - x * s, c + z * z * k, 0, 0, 0, 0, 1]);
  };
  const times = (a, b) => Float32Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((n, k) => n + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
  for (const turn of [[0, 0, 0], [20, -130, 45], [90, 0, 30], [-90, 40, 0], [170, 5, -100]])
    for (const way of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.6, 0, 0.8]])
      for (const by of [0, 15, -80, 179]) {
        const next = L.turnedBy(turn, way, by);
        assert.ok(next.every((v) => Math.abs(v) <= 180));
        same(L.placed([0, 0, 0], next, [1, 1, 1]), times(about(way, by), L.placed([0, 0, 0], turn, [1, 1, 1])));
      }
  // From in front, a quarter of a circle to the left is a quarter of a turn. From the side the front goes with the finger.
  const front = L.shot({ orbit: 0, tilt: 0, far: 5, aim: [0, 0, 0], lens: 40 }, 1),
    mid = { x: 100, y: 100 };
  assert.ok(Math.abs(L.spun(front, [0, 0, 1], mid, { x: 200, y: 100 }, { x: 100, y: 0 }) - 90) < 1e-6);
  assert.ok(L.spun(front, [0, 1, 0], mid, { x: 160, y: 100 }, { x: 180, y: 100 }) > 5);
  assert.ok(L.spun(front, [1, 0, 0], mid, { x: 100, y: 40 }, { x: 100, y: 60 }) > 5);
  console.log("Turning: ok");
}

if (part("files")) {
  const m = L.readGlb(buffer(glb()));
  assert.equal(m.count, 12, "four sides of three corners");
  assert.ok([...m.data].every(Number.isFinite));
  const says = (b, what) => assert.throws(() => L.readGlb(buffer(b)), (e) => what.test(e.message) || assert.fail(e.message));
  says(Buffer.from("not a model at all, only words"), /not a|glTF|GLB/i);
  says(glb().subarray(0, 90), /damaged|cut|end|read/i);
  says(glb({ more: { extensionsRequired: ["KHR_draco_mesh_compression"] } }), /compress/i);
  says(glb({ more: { meshes: [], nodes: [{}] } }), /no triangles/);
  // Lies about what is inside are caught too.
  says(glb({ sides: [0, 1, 900] }), /./);
  says(glb({ more: { nodes: [{ mesh: 0, children: [0] }] } }), /./);
}
// Only the parts above this line. One from below that is named here would never be run.
const without = ["model", "motion", "letters", "take", "living", "soft", "water", "turns", "files"];
if (without.some(part)) console.log("World without a browser: ok");
if (only.length && only.every((o) => without.includes(o))) process.exit(0);

// --- in a real browser -----------------------------------------------------------------
const { compile, cleaned } = L;
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    }));
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(example, context = {}) {
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...context })).newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => /unavailable|GL_INVALID|INVALID_/.test(m.text()) && failures.push(m.text()));
  await page.addInitScript(() => {
    localStorage.getItem("phase-met") ?? localStorage.setItem("phase-met", "1");
    const get = HTMLCanvasElement.prototype.getContext;
    window.contexts = [];
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest);
      if (kind === "webgl2" && c && !window.contexts.includes(c)) window.contexts.push(c);
      return c;
    };
  });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  if (example) await page.locator(".gallery button", { hasText: example }).click();
  await page.locator("[data-module=mixer]").waitFor();
  const look = (l) =>
    l.evaluate((c) => {
      const s = document.createElement("canvas");
      s.width = 48;
      s.height = 27;
      const x = s.getContext("2d", { willReadFrequently: true });
      x.drawImage(c, 0, 0, 48, 27);
      const d = [...x.getImageData(0, 0, 48, 27).data].filter((_, i) => i % 4 < 3);
      return { light: d.reduce((a, v) => a + v, 0) / d.length, print: d };
    });
  const lab = page.locator(".lab.inside");
  const t = {
    page,
    lab,
    module: page.locator("[data-module=vWorld]"),
    face: (i = 0) => look(page.locator("[data-module=vWorld] .face canvas").nth(i)),
    large: () => look(lab.locator("canvas[data-large]")),
    async enter(i = 0) {
      await page.locator("[data-module=vWorld] .face").nth(i).dblclick();
      await lab.waitFor();
      await t.until(async () => (await t.large()).light > 0.3, "the world is painted");
    },
    leave: () => lab.locator(".back").click(),
    struck: async (port) => JSON.parse(await lab.getAttribute("data-struck"))["hit_" + port] ?? 0,
    begun: async () => +(await lab.getAttribute("data-begun")),
    thing: (name) => lab.locator(".things").getByRole("option", { name, exact: true }),
    value: (name) => lab.locator(".side").getByRole("slider", { name, exact: true }),
    async until(fits, what, ms = 12000) {
      for (const end = Date.now() + ms; ; await page.waitForTimeout(100)) {
        if (await fits()) return;
        assert.ok(Date.now() < end, what);
      }
    },
    async file(project) {
      await page.locator('input[type="file"]').first().setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(typeof project === "string" ? project : JSON.stringify(project)) });
      await agree(page);
      await page.waitForTimeout(600);
    },
    /** Another picture of the same thing, a moment later: how much has it moved? */
    async moves(ms = 400) {
      const one = await t.large();
      await page.waitForTimeout(ms);
      return apart(one, await t.large());
    },
    play: () => page.getByTitle("Play", { exact: true }).click(),
    pause: () => page.getByTitle("Pause", { exact: true }).click(),
    stop: () => page.getByTitle("Stop", { exact: true }).click(),
    close: () => page.context().close(),
  };
  return t;
}
const apart = (a, b) => a.print.reduce((s, v, i) => s + Math.abs(v - b.print[i]), 0) / a.print.length;
/** Pull with the mouse, from one point to another. */
const drag = async (page, from, to) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(...to, { steps: 4 });
  await page.mouse.up();
};

// A scene from nothing, with the hands, all the way to the picture and back after a reload.
if (part("hands")) {
  const t = await open("Rose Window"),
    { page, lab } = t;
  await page.locator(".stage").first().focus();
  await page.keyboard.press("a");
  await page.keyboard.type("World");
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await t.module.waitFor();
  await t.enter();
  await lab.getByRole("button", { name: "Worlds" }).click();
  await lab.locator(".worlds button", { has: page.locator("b", { hasText: "Empty" }) }).click();
  await agree(page);
  assert.equal(await lab.locator(".thing").count(), 3, "a camera, the air and a light");
  const add = async (name) => {
    await lab.getByRole("button", { name: "Add", exact: true }).click();
    await lab.locator(".picker button", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).click();
  };
  await add("Sphere");
  await t.until(async () => (await t.large()).light > 1.5, "a sphere in the light");
  const where = async () => +(await t.value("place x").getAttribute("aria-valuenow"));
  const before = await where(),
    box = await lab.locator(".scene").boundingBox(),
    mid = [box.x + box.width / 2, box.y + box.height / 2];
  await drag(page, mid, [mid[0] + 140, mid[1] - 40]);
  assert.ok(Math.abs((await where()) - before) > 0.2, "the sphere follows the hand");
  await page.keyboard.press("ControlOrMeta+z");
  assert.equal(await where(), before, "one drag is one step back");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  assert.notEqual(await where(), before);
  // The view turns and the camera of the picture stays where it is.
  await t.thing("Camera").click();
  const orbit = async () => +(await t.value("around").getAttribute("aria-valuenow"));
  const stood = await orbit(),
    seen = await t.large();
  await drag(page, [box.x + 60, box.y + box.height - 60], [box.x + 260, box.y + box.height - 60]);
  await t.until(async () => apart(seen, await t.large()) > 0.3, "the view turns");
  assert.equal(await orbit(), stood, "but not the camera");
  await t.thing("Sphere").click();
  await lab.getByLabel("material", { exact: true }).selectOption("glow");
  await lab.getByRole("button", { name: "Duplicate" }).click();
  assert.equal(await t.thing("Sphere 2").count(), 1);
  await add("Dust");
  await add("Pull");
  await add("Shockwave");
  await t.thing("Pull").click();
  await lab.getByRole("button", { name: "Expose strength" }).click();
  await t.thing("Pull").click();
  assert.equal(await lab.locator(".param").count(), 1);
  const label = lab.locator(".param input").first();
  await label.fill("Gravity well");
  await label.press("Enter");
  await lab.getByLabel("Name of the world").fill("My world");
  await page.keyboard.press("Enter");
  await t.until(async () => (await t.moves()) > 0.05, "the dust moves");
  await t.leave();
  assert.match(await t.module.locator(".title").textContent(), /My world/i);
  const ports = await t.module.locator("[data-port]").evaluateAll((l) => l.map((e) => e.dataset.port));
  assert.equal(ports.filter((p) => p.startsWith("hit_")).length, 1, "one socket for the wave: " + ports);
  assert.equal(ports.length, 5, "two pictures, a wave, a knob and the way out: " + ports);
  // Guides are only for the one who works on it.
  await page.waitForTimeout(900);
  await page.reload();
  await page.locator(".lane").first().waitFor({ state: "attached", timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  assert.equal(await lab.locator(".thing").count(), 8, "everything is there after a reload");
  assert.equal(await lab.locator(".param input").first().inputValue(), "Gravity well");
  await t.thing("Sphere").click();
  await page.keyboard.press("Delete");
  assert.equal(await lab.locator(".thing").count(), 7);
  await t.leave();
  assert.equal(await t.module.count(), 1, "the keys of the world leave the patch alone");
  await t.close();
}

// The far edge of the label must select the new wave, not the first compatible socket.
if (part("sockets")) {
  const t = await open("Magnetic Dust", { hasTouch: true, viewport: { width: 1180, height: 760 } });
  const { page, lab } = t;
  await t.enter();
  await lab.getByRole("button", { name: "Add", exact: true }).click();
  await lab.locator(".picker button", { has: page.locator("b", { hasText: /^Shockwave$/ }) }).click();
  await t.leave();
  const target = t.module.locator("[data-trigger]:not(.full) .trigger-label");
  await target.waitFor();
  assert.match(await target.innerText(), /shockwave/i);
  const a = await page.locator('[data-port="out.snare"]').first().boundingBox();
  const b = await target.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width - 3, b.y + b.height / 2, { steps: 10 });
  await page.mouse.up();
  await t.until(async () => (await t.module.locator("[data-trigger].full").count()) === 3, "the new trigger takes the snare");
  await t.close();
}

// One hit is one strike: only the drum that is connected, never twice, and none is lost when pictures are.
if (part("strikes")) {
  const t = await open("Magnetic Dust"),
    { page, lab } = t;
  await t.enter();
  // Every third of a second the page stands still for a while.
  await page.evaluate(() => (window.busy = setInterval(() => { for (const end = performance.now() + 140; performance.now() < end; ); }, 330)));
  await t.play();
  await page.waitForTimeout(14000);
  await t.pause();
  await page.evaluate(() => clearInterval(window.busy));
  await page.waitForTimeout(500);
  const clock = await page.locator(".time").innerText(),
    [m, s] = clock.match(/(\d+):\s*(\d+)\s*\.?\s*(\d*)/).slice(1).map(Number),
    cycles = ((m * 60 + s + 0.5) * 104) / 240,
    expected = (at) => at.reduce((n, a) => n + Math.max(0, Math.ceil(cycles - a)), 0),
    [wave, sparks] = [await t.struck("wave"), await t.struck("sparks")];
  assert.ok(Math.abs(wave - expected([0, 6 / 16, 10 / 16])) <= 1, `${wave} waves for ${expected([0, 6 / 16, 10 / 16])} kicks in ${clock}`);
  assert.ok(Math.abs(sparks - expected([4 / 16, 12 / 16])) <= 1, `${sparks} sparks for ${expected([4 / 16, 12 / 16])} snares in ${clock}`);
  // Paused, nothing strikes and nothing moves.
  await page.waitForTimeout(1200);
  assert.equal(await t.struck("wave"), wave);
  assert.ok((await t.moves()) < 0.05, "the dust holds still in a pause");
  const paused = await t.large(),
    begun = await t.begun();
  await t.play();
  await t.until(async () => (await t.struck("wave")) > wave, "it goes on");
  assert.ok((await t.struck("wave")) - wave <= 3, "without catching up");
  assert.equal(await t.begun(), begun, "a pause is not a new beginning");
  assert.ok(apart(paused, await t.large()) > 0.1);
  // When the music stops it comes to rest by itself, and the next time it begins again.
  await t.stop();
  assert.ok((await t.moves()) > 0.05, "the dust goes on for a while");
  await t.play();
  await t.until(async () => (await t.begun()) === begun + 1, "Play begins again");
  await t.until(async () => (await t.struck("wave")) === 1, "and the very first kick counts");
  await t.stop();
  // By hand, exactly once each.
  const had = await t.struck("sparks");
  for (let i = 1; i <= 3; i++) {
    await lab.getByRole("button", { name: "Strike Sparks" }).click();
    await t.until(async () => (await t.struck("sparks")) === had + i, "one more");
    await page.waitForTimeout(150);
    assert.equal(await t.struck("sparks"), had + i);
  }
  // Hold, go on, restart. The picture on the ball in the middle is not part of the world, and moves on.
  await lab.getByRole("button", { name: "Hide Core" }).click();
  await lab.getByRole("button", { name: "Hold" }).click();
  await t.until(async () => (await t.moves()) < 0.05, "held");
  await lab.getByRole("button", { name: "Go on" }).click();
  await lab.getByRole("button", { name: "Restart" }).click();
  await t.until(async () => (await t.struck("sparks")) === 0, "a restart counts from nothing");
  await t.close();
}

// The tower falls in the last two bars, and stands again when the next section begins.
if (part("tower")) {
  const p = cleaned(L.examples.find((e) => e.name === "Collapse").make());
  // Without the walk around it, two pictures of the same moment look the same.
  p.cables = p.cables.filter((c) => !["orbit", "heart"].includes(c.port));
  p.sections = [{ name: "Tower", length: 2 }, { name: "Fall", length: 1 }];
  const code = compile(p).code,
    t = await open("Rose Window"),
    { page, lab } = t;
  await t.file({ version: 1, title: "Tower", code, bpm: 126, patch: { ...p, code } });
  await t.enter();
  await lab.getByRole("button", { name: "Camera" }).click();
  await t.play();
  await page.waitForTimeout(2600);
  assert.equal(await t.struck("blast"), 0, "nothing strikes it while the first section plays");
  const stands = await t.large();
  await t.until(async () => (await t.struck("blast")) >= 3, "the fill", 9000);
  const fallen = await t.large();
  assert.ok(apart(stands, fallen) > 2, "it falls: " + apart(stands, fallen));
  await page.waitForTimeout(2800);
  const back = await t.large();
  assert.ok(apart(stands, back) < apart(stands, fallen) / 2, `and stands again: ${apart(stands, back)} against ${apart(stands, fallen)}`);
  await t.close();
}

// Two worlds in one patch: each has its own knobs, strikes and dust. And everything goes into a file.
if (part("saved")) {
  const t = await open("Magnetic Dust"),
    { page, lab } = t;
  await t.module.locator(".title").click();
  await page.keyboard.press("ControlOrMeta+d");
  await t.until(async () => (await t.module.count()) === 2, "a second world");
  await t.module.nth(1).locator(".title").click();
  await page.getByTitle("Step inside", { exact: true }).click();
  await lab.waitFor();
  await lab.getByRole("button", { name: "Strike Shockwave" }).click().catch(() => lab.locator(".zap").first().click());
  await t.until(async () => (await t.struck("wave")) === 1, "the second is struck");
  await lab.getByLabel("Name of the world").fill("The other");
  await page.keyboard.press("Enter");
  await t.leave();
  await t.module.nth(0).locator(".title").click();
  await page.getByTitle("Step inside", { exact: true }).click();
  await lab.waitFor();
  assert.equal(await lab.getByLabel("Name of the world").inputValue(), "Magnetic Dust", "the first has kept its name");
  assert.equal(await t.struck("wave"), 0, "and was not struck");
  await t.leave();
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Export/ }).first().click();
  await page.getByRole("button", { name: "Project (.json)" }).click();
  const text = readFileSync(await (await saving).path(), "utf8"),
    kept = JSON.parse(text);
  assert.equal(kept.patch.nodes.filter((n) => n.type === "vWorld").length, 2);
  assert.ok(!/vWorld|hit_/.test(kept.code), "the music alone is still music");
  const fresh = await open("Rose Window");
  await fresh.file(text);
  await fresh.until(async () => (await fresh.module.count()) === 2, "both come back from the file");
  assert.equal(await fresh.page.locator("[data-module=vWorld] [data-port^=hit_].full").count(), await page.locator("[data-module=vWorld] [data-port^=hit_].full").count(), "with their cables");
  await fresh.close();
  await t.close();
}

// Models of your own: a good file, a missing one, and files that are something else.
if (part("models")) {
  const t = await open("Chrome Passage"),
    { page, lab } = t;
  await t.enter();
  await lab.getByRole("button", { name: "Add", exact: true }).click();
  await lab.locator(".picker button", { has: page.locator("b", { hasText: /^Model$/ }) }).click();
  const give = async (name, bytes) => {
    const [choose] = await Promise.all([page.waitForEvent("filechooser"), lab.getByRole("button", { name: "File" }).click()]);
    await choose.setFiles({ name, mimeType: "model/gltf-binary", buffer: bytes });
  };
  const which = lab.locator(".side select[aria-label=model], .side select[aria-label=file]").first();
  await give("notes.glb", Buffer.from("only words, and nothing to build with"));
  await page.getByText(/not a GLB file/).first().waitFor();
  assert.equal(await which.inputValue(), "", "a bad file changes nothing");
  await give("crystal.glb", glb());
  await t.until(async () => (await which.inputValue()) === "crystal", "the model is chosen");
  await page.waitForTimeout(900);
  await page.reload();
  await page.locator(".lane").first().waitFor({ state: "attached", timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  await t.thing("Model").click();
  await t.until(async () => (await which.inputValue()) === "crystal", "still there after a reload");
  assert.equal(await lab.getByText("is not in this browser").count(), 0);
  await lab.getByRole("button", { name: "Remove the model" }).click();
  await agree(page);
  await lab.getByText("is not in this browser").waitFor();
  await give("crystal.glb", glb());
  await t.until(async () => (await lab.getByText("is not in this browser").count()) === 0, "the same file mends it");
  await t.close();
}

// In and out many times, and a graphics card that goes away.
if (part("often")) {
  const t = await open("Collapse"),
    { page, lab } = t;
  await t.play();
  for (let i = 0; i < 12; i++) {
    await page.locator("[data-module=vWorld] .face").first().dblclick();
    await lab.waitFor();
    await page.waitForTimeout(120);
    await t.leave();
    await lab.waitFor({ state: "detached" });
  }
  const contexts = await page.evaluate(() => window.contexts.filter((c) => !c.isContextLost()).length);
  assert.ok(contexts <= 3, "no more graphics contexts than before: " + contexts);
  await page.evaluate(() => window.contexts.forEach((c) => c.getExtension("WEBGL_lose_context")?.loseContext()));
  await t.until(async () => (await t.face()).light > 0.5, "the world comes back", 15000);
  assert.ok(await page.getByTitle("Pause", { exact: true }).isVisible(), "and the music never stopped");
  await t.close();
}

// A title: words of one's own, cameras that change with the music, and letters that are heard when they land.
if (part("title")) {
  const t = await open("Title Sequence"),
    { page, lab } = t;
  await page.evaluate(() => {
    // Only what lands is made this way. The instruments ask the audio context for their tones.
    window.tones = [];
    const Own = window.OscillatorNode;
    window.OscillatorNode = class extends Own {
      constructor(ctx, o) {
        super(ctx, o);
        window.tones.push(o.frequency);
      }
    };
  });
  await t.enter();
  await t.thing("Name").click();
  const says = lab.getByLabel("says", { exact: true });
  assert.equal(await says.inputValue(), "PHASE");
  const before = await t.large();
  await says.fill("Åh & 8");
  await t.until(async () => apart(before, await t.large()) > 0.5, "other letters stand there");
  for (const face of ["serif", "mono"]) {
    const had = await t.large();
    await lab.getByLabel("set in", { exact: true }).selectOption(face);
    await t.until(async () => apart(had, await t.large()) > 0.2, face + " looks like itself");
  }
  await says.fill("");
  await page.waitForTimeout(300);
  await says.fill("HEJ");
  await page.waitForTimeout(300);
  // By hand: every Next shot goes one further, and after the last one comes the camera again.
  const shot = () => lab.getAttribute("data-shot"),
    seen = [await shot()];
  for (let i = 0; i < 4; i++) {
    await lab.getByRole("button", { name: "Strike Next shot" }).click();
    await t.until(async () => (await shot()) !== seen.at(-1), "another shot");
    seen.push(await shot());
  }
  assert.equal(new Set(seen).size, 4, "a camera and three shots");
  assert.equal(seen[4], seen[0], "and round again");
  assert.equal(+(await lab.getAttribute("data-landed")), 0, "nothing has fallen yet");
  await page.evaluate(() => (window.tones = []));
  await lab.getByRole("button", { name: "Strike Let go" }).click();
  await t.until(async () => +(await lab.getAttribute("data-landed")) > 5, "the beads land");
  await t.play();
  await t.until(async () => (await t.struck("blast")) >= 1 && (await shot()) !== "camera", "the music strikes and cuts", 25000);
  await t.until(async () => (await page.evaluate(() => window.tones.length)) > 20, "and it is heard");
  // Saved, and the same words when it is opened again.
  await t.stop();
  await page.waitForTimeout(1200);
  await page.reload();
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  if (!(await t.module.locator(".face").first().isVisible())) await page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.module.locator(".face").first().dblclick();
  await lab.waitFor();
  await t.thing("Name").click();
  assert.equal(await says.inputValue(), "HEJ");
  await t.close();
}

// The new matter moves and stays in the picture.
if (part("matter"))
  for (const name of ["Liquid Chrome", "Long Exposure"]) {
    const t = await open(name);
    await t.enter();
    await t.play();
    await t.until(async () => (await t.moves()) > 0.3, name + " moves");
    await t.page.waitForTimeout(6000);
    assert.ok((await t.large()).light > 1, name + " is still there");
    await t.close();
  }

// The world plays an instrument: every landing once, wherever you look, and then as a pattern without it.
if (part("plays")) {
  const t = await open("Gravity Keys", { viewport: { width: 1700, height: 950 } }),
    { page, lab } = t,
    keys = page.locator("[data-module=landings]"),
    played = async () => +(await page.locator("section.patch").getAttribute("data-played")),
    heard = () => page.evaluate(() => window.samples);
  await page.evaluate(() => {
    window.samples = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      // The kit is made of noise, and is muted below. What is left are the samples of the instrument.
      window.samples++;
      return start.apply(this, a);
    };
  });
  const mixer = page.locator("[data-module=mixer]");
  for (const name of ["Drums", "Bass"]) await mixer.getByRole("button", { name: `Mute ${name}`, exact: true }).click();
  await t.play();
  await t.until(async () => (await played()) > 4, "landings are played", 20000);
  const once = async (where, ms = 2500) => {
    const [p, h] = [await played(), await heard()];
    await page.waitForTimeout(ms);
    const [q, i] = [await played(), await heard()];
    assert.ok(q - p > 2, `${where}: it goes on, ${q - p} landings`);
    assert.ok(Math.abs(q - p - (i - h)) <= 3, `${where}: every landing is heard once, ${q - p} landings and ${i - h} tones`);
  };
  await once("in Patch");
  await t.enter();
  await once("with the world open, which is a second picture of it");
  await t.leave();
  await page.getByRole("button", { name: "Code", exact: true }).first().click();
  await once("while nobody looks");
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  // Pause and Stop are at once, and nothing is caught up with.
  await t.pause();
  await page.waitForTimeout(400);
  const still = [await played(), await heard()];
  await page.waitForTimeout(1500);
  assert.deepEqual([await played(), await heard()], still, "silent in pause");
  await t.play();
  await once("after pause");
  // One bar, kept.
  await keys.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "1 bar", exact: true }).click();
  await page.keyboard.press("Escape");
  await keys.getByRole("button", { name: "Record 1 bar" }).click();
  await keys.getByRole("button", { name: "Live", exact: true }).waitFor({ timeout: 15000 });
  const after = await played();
  await page.waitForTimeout(2500);
  assert.equal(await played(), after, "the world plays no more, though it moves");
  const tonesNow = await heard();
  await page.waitForTimeout(2500);
  assert.ok((await heard()) > tonesNow, "the take plays");
  // Without the world.
  await t.module.locator(".title").click();
  await page.keyboard.press("Backspace");
  await t.until(async () => !(await t.module.count()), "the world is gone");
  const without = await heard();
  await page.waitForTimeout(2800);
  assert.ok((await heard()) > without, "and the take still plays");
  await page.getByTitle(/^Undo/).first().click();
  await t.module.waitFor();
  await page.getByTitle(/^Undo/).first().click();
  await keys.getByRole("button", { name: "Record 1 bar" }).waitFor();
  assert.equal(await keys.getByRole("button", { name: "Live", exact: true }).count(), 0, "one step back is before the take");
  await t.until(async () => (await played()) > after, "and the world plays again");
  await t.stop();
  await page.waitForTimeout(500);
  const last = await played();
  await page.waitForTimeout(1200);
  assert.equal(await played(), last, "Stop is silence");
  await t.close();
}

// What moves each other: a sheet that carries bodies, and ropes, springs and rods between them.
if (part("meets")) {
  const flat = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1],
    STEP = 1 / 120,
    down = [{ kind: 2, at: [0, 0, 0], way: [0, -1, 0], strength: 9.8, reach: 1, detail: 1, phase: 0 }];
  /** Drop a ball from above and follow it for some seconds. */
  const drop = (by, tight, carry, mass, seconds = 5) => {
    const n = L.sheetNet(3, 2, by, 0.85),
      way = [];
    L.restart(n, flat);
    for (let i = 0, y = 1.2, v = 0; i < seconds * 120; i++) {
      const w = L.wallOf("sphere", [0.15, 0, 0, 0, 0, 0.15, 0, 0, 0, 0, 0.15, 0, 0, y, 0, 1]);
      w.body = { id: "a", index: 0, vel: [0, v, 0], mass, felt: [0, 0, 0], met: 0 };
      L.step(n, flat, STEP, { tight, drag: 0.4, weight: 1, carry }, by === "its edges" ? [] : down, [], [w], -1e3);
      v += w.body.felt[1] / mass - 9.8 * STEP;
      y += v * STEP;
      way.push(y);
      assert.ok(Math.abs(w.body.felt[0]) + Math.abs(w.body.felt[2]) < Math.abs(w.body.felt[1]) + 1e-3, "it is pushed up, not aside");
    }
    return way;
  };
  for (const [tight, carry, mass] of [[0.5, 1, 0.5], [0.9, 1, 3], [0.5, 0.4, 0.5], [0.2, 1, 0.2], [1, 1, 8], [0.5, 1, 0.03]]) {
    const way = drop("its edges", tight, carry, mass),
      hit = way.findIndex((y) => y < 0.2),
      what = JSON.stringify({ tight, carry, mass });
    assert.ok(Math.min(...way) > -0.7, "it never goes through: " + what + " " + Math.min(...way));
    assert.ok(Math.max(...way.slice(hit)) < 1.15, "nothing is thrown higher than it fell from: " + what + " " + Math.max(...way.slice(hit)));
    assert.ok(Math.max(...way.slice(hit)) > 0.16, "and it is thrown back: " + what);
  }
  for (const mass of [0.1, 0.5, 3]) assert.ok(Math.min(...drop("its corners", 0.5, 1, mass)) > -1.1, "cloth that hangs carries " + mass);
  assert.ok(Math.min(...drop("its edges", 0.5, 0, 0.5, 2)) < -5, "at nothing they fall through, as they always have");

  // Ties, between things that are only numbers.
  const { T } = L;
  const swing = (how, list, ties, seconds, each) => {
    const ends = { of: (k) => (k < 0 ? { at: [0, 0, 0], vel: [0, 0, 0], mass: 0 } : list[k]), push: (k, by) => k >= 0 && list[k].mass && by.forEach((x, i) => (list[k].vel[i] += x / list[k].mass)) },
      snaps = [];
    for (let i = 0; i < seconds * 120; i++) {
      if (how.falls) for (const o of list) if (o.mass) o.vel[1] -= 9.8 * STEP;
      snaps.push(...T.haul(ties, ends, STEP, { tight: 0.5, breaks: 0, ...how }));
      for (const o of list) o.at = o.at.map((x, c) => x + o.vel[c] * STEP);
      each?.(list, ties, i);
    }
    return snaps;
  };
  const ball = (at, mass = 1, vel = [0, 0, 0]) => ({ at, vel, mass }),
    tie = (a, b, long) => ({ a, b, long, broken: false, pull: 0 }),
    far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  for (const as of ["a rope", "a rod"]) {
    let most = 0,
      low = 0;
    swing({ as, falls: true }, [ball([1, 0, 0])], [tie(-1, 0, 1)], 12, ([o]) => ((most = Math.max(most, far(o.at, [0, 0, 0]))), (low = Math.max(low, o.at[1]))));
    assert.ok(most < 1.03, as + " keeps its length: " + most);
    assert.ok(low < 0.06, as + " never swings higher than it began: " + low);
  }
  // A rope that is slack is not felt. A rod pushes too.
  const near = [ball([0.3, 0, 0], 1, [0.2, 0, 0])];
  swing({ as: "a rope" }, near, [tie(-1, 0, 1)], 1);
  assert.ok(Math.abs(near[0].vel[0] - 0.2) < 1e-9);
  // What one gets the other loses.
  for (const as of ["a rope", "a spring", "a rod"]) {
    const two = [ball([0, 0, 0], 1, [-2, 0.5, 0]), ball([1, 0, 0], 4, [1, 0, 0])];
    swing({ as }, two, [tie(0, 1, 1)], 3);
    assert.ok(Math.abs(two[0].vel[0] + 4 * two[1].vel[0] - 2) < 1e-6 && Math.abs(two[0].vel[1] + 4 * two[1].vel[1] - 0.5) < 1e-6, as);
  }
  for (const tight of [0, 0.5, 1]) {
    const one = [ball([2, 0, 0], 0.02)];
    swing({ as: "a spring", tight }, one, [tie(-1, 0, 1)], 20);
    assert.ok(Math.abs(far(one[0].at, [0, 0, 0]) - 1) < 0.05, "a spring comes to rest: " + one[0].at);
  }
  // A long row holds together, and hangs still in the end.
  const row = Array.from({ length: 12 }, (_, i) => ball([(i + 1) * 0.2, 0, 0], 0.4)),
    links = row.map((_, i) => tie(i - 1, i, 0.2));
  swing({ as: "a rope", falls: true }, row, links, 6);
  row.forEach((o, i) => assert.ok(far(o.at, i ? row[i - 1].at : [0, 0, 0]) < 0.3, "link " + i));
  // It breaks when it is pulled too hard, once, and then it holds nothing.
  assert.equal(swing({ as: "a rope", falls: true, breaks: 30 }, [ball([0, -1, 0], 1)], [tie(-1, 0, 1)], 2).length, 0, "9.8 is not 30");
  const gone = tie(-1, 0, 1),
    heavy = [ball([0, -1, 0], 5)],
    snaps = swing({ as: "a rope", falls: true, breaks: 30 }, heavy, [gone], 2);
  assert.equal(snaps.length, 1);
  assert.ok(gone.broken && heavy[0].at[1] < -10);
  // Every piece that is drawn is a number, also for ends in the same place.
  for (const as of ["a rope", "a spring", "a rod"])
    for (const to of [[0, 0, 0], [0, -1, 0], [2, 0.3, 1]]) {
      const out = new Float32Array(16 * 50),
        n = T.strung([0, 0, 0], to, 1.5, as, 0.01, out, 0);
      assert.ok(n >= 1 && n <= 40 && out.every(Number.isFinite), as);
    }
  // There is room for all of them, also when every one is a spring.
  const all = new Float32Array(16 * T.PIECES * T.MOST_TIES);
  let used = 0;
  for (let i = 0; i < T.MOST_TIES; i++) used = T.strung([i, 0, 0], [i, 1, 0], 1, "a spring", 0.01, all, used);
  assert.equal(used, T.PIECES * T.MOST_TIES);
  // In a world: what is known is kept, and what can be landed on or can break can play.
  const w = W.cleanedWorld(JSON.parse(JSON.stringify(L.starts.find((s) => s.name === "Trampoline").make())));
  assert.equal(W.find(w, "glow").values.rides, "lantern");
  assert.deepEqual(P.sources(w).map((t) => t.id).sort(), ["balls", "lantern", "rope", "sheet"]);
  assert.equal(W.find(W.without(w, "lantern"), "rope").values.on, "");
  assert.equal(W.find(W.cleanedWorld({ things: [{ type: "skin", id: "a" }] }), "a").values.carry, 0, "a sheet from before carries nothing");
}

/** A place in the world, as sixteen numbers. */
const placedAt = (at, size = 1) => [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, ...at, 1];
// The chain that copies go through: always the same for the same numbers, and never more than there is room for.
if (part("chain")) {
  const { C } = L,
    unit = placedAt([0, 0, 0]),
    row = (n, room = n) => {
      const m = new Float32Array(room * 16);
      for (let i = 0; i < n; i++) m.set(placedAt([i - (n - 1) / 2, 0, 0], 0.5), i * 16);
      return m;
    },
    plain = (type, more = {}) => ({ type, turned: 0, v: { ...Object.fromEntries(W.modOf[type].fields.map((f) => [f.key, f.value])), ...more } }),
    e = C.ears(),
    run = (steps, n = 9, room = n) => {
      const m = row(n, room);
      return { m, n: C.chained(m, n, room, steps, e, unit) };
    };
  for (const { type, fields } of W.mods) {
    const once = run([plain(type)], 9, 200);
    assert.deepEqual(once, run([plain(type)], 9, 200), type + " is the same every time");
    assert.ok(once.m.every(Number.isFinite), type);
    // The ends of every value, all at once, make no nonsense.
    for (const end of ["min", "max"]) assert.ok(run([plain(type, Object.fromEntries(fields.filter((f) => f.type === "num").map((f) => [f.key, f[end]])))], 9, 700).m.every(Number.isFinite), type + " at its " + end);
  }
  assert.notDeepEqual(run([plain("scatter")]).m, run([plain("scatter", { seed: 2 })]).m, "another seed, another scattering");
  // The order matters: sizes that are set before a repeat are kept by all of them.
  assert.equal(run([plain("repeat", { times: 12 })], 9, 108).n, 108);
  assert.equal(run([plain("repeat", { times: 60 })], 9, 100).n, 99, "never more than there is room for");
  assert.equal(C.times([plain("repeat", { times: 12 }), plain("scatter"), plain("repeat", { times: 3 })]), 36);
  assert.notDeepEqual(run([plain("scatter", { turn: 90 }), plain("repeat")], 9, 200).m, run([plain("repeat"), plain("scatter", { turn: 90 })], 9, 200).m);
  // Each one hears it a little later than the one before.
  const quiet = { loud: 0, kick: 0, bass: 0, mid: 0, air: 0 };
  C.hear(e, quiet, 240);
  C.hear(e, { ...quiet, bass: 1 }, 1);
  C.hear(e, quiet, 29);
  const wave = run([plain("hear", { hears: "bass", what: "larger", amount: 1, order: "in turn", later: 1 })], 61).m,
    tall = [...Array(61)].map((_, i) => wave[i * 16]);
  assert.equal(tall.indexOf(Math.max(...tall)), 29, "the one that hears it half a second later");
  assert.equal(tall.filter((x) => x > 0.6).length, 1);
  C.hear(e, { ...quiet, bass: NaN, kick: Infinity }, 3);
  assert.ok(e.past.every(Number.isFinite));
  // Letters of a word are one row.
  const two = new Float32Array(16);
  two.set(placedAt([1, 0, 0]));
  C.chained(two, 1, 1, [plain("taper", { first: 1, last: 0.5 })], e, unit, 3, 4);
  assert.ok(Math.abs(two[0] - 0.5) < 1e-6);
  // In files, and with knobs.
  let w = W.cleanedWorld(L.urchin());
  assert.equal(JSON.stringify(W.cleanedWorld(JSON.parse(JSON.stringify(w)))), JSON.stringify(w));
  const spines = W.find(w, "spines");
  assert.equal(spines.chain.length, 6);
  assert.equal(W.valuesOf(spines, { [spines.bound.m3_amount]: 2.5 }).m3_amount, 2.5, "a knob turns a value in the chain");
  assert.equal(L.D.sortOf(w, { thing: "spines", key: "m6_colour" }), "col", "Director reaches it too");
  w = L.D.put(w, 0, "spines", "m3_amount", 1, 2);
  const less = W.unmodded(w, "spines", "m3");
  assert.ok(!JSON.stringify(less.things).includes("m3_") && !JSON.stringify(less.director).includes("m3_"));
  assert.ok(!("chain" in W.cleanedWorld(W.empty()).things[0]), "a world from before has none");
  const odd = W.cleanedWorld({ things: [{ type: "sphere", id: "a", chain: [null, { id: "x y", type: "drift" }, { id: "m1", type: "constructor" }, { id: "m2", type: "drift" }, { id: "m2", type: "taper" }], values: { m2_far: 99 } }, { type: "light", id: "l", chain: [{ id: "m1", type: "drift" }] }] });
  assert.deepEqual(W.find(odd, "a").chain, [{ id: "m2", type: "drift" }]);
  assert.equal(W.find(odd, "a").values.m2_far, 3);
  assert.ok(!W.find(odd, "l").chain);
  for (let i = 0; i < 20; i++) w = W.modded(w, "spines", "drift") ?? w;
  assert.equal(W.find(w, "spines").chain.length, W.MOST_MODS);
}

// Director: a time for everything, and nothing that happens twice.
if (part("directs")) {
  const D = L.D,
    w = W.cleanedWorld(L.eclipse());
  assert.equal(JSON.stringify(w.director), JSON.stringify(W.cleanedWorld(JSON.parse(JSON.stringify(w))).director), "it survives a file");
  assert.equal(W.cleanedWorld(W.empty()).director, undefined, "a world from before has none");
  for (const k of W.kinds) assert.ok(!k.fields.some((f) => [D.STRIKE, D.SHOWN, D.SHOT].includes(f.key)));
  // Before the first mark it stands there already, and after the last one it stays.
  const lane = { thing: "a", key: "b", keys: [{ at: 2, v: 10, ease: "soft" }, { at: 4, v: 20, ease: "straight" }, { at: 6, v: 0, ease: "jump" }] };
  assert.deepEqual([0, 2, 3, 4, 5.99, 6, 40].map((t) => D.valueAt(lane, t)), [10, 10, 15, 20, 20, 0, 0]);
  for (const ease of D.eases) assert.equal(D.valueAt({ keys: [{ at: 0, v: 1, ease }, { at: 1, v: 3, ease }] }, 1), 3, ease + " arrives");
  assert.equal(D.mixed("#000000", "#ffffff", 1), "#ffffff");
  // The film: dark and heavy, close and weightless, and then the light.
  const at = (i, t) => D.directed(w, i, t);
  assert.ok(at(0, 0).values.weight.strength > 2 && at(0, 9).values.weight.strength < 0 && at(0, 13).values.weight.strength > 6);
  assert.deepEqual([at(0, 1).shown.ring, at(0, 7.99).shown.ring, at(0, 8).shown.ring], [false, false, true]);
  assert.deepEqual([at(0, 7.9).film.to, at(0, 8).film.from, at(0, 7.9).film.k], ["low", "low", 0], "a cut is a cut");
  assert.ok(at(0, 4).film.k > 0 && at(0, 4).film.k < 1, "and a glide glides");
  assert.equal(at(1, 5).values.whirl.strength, 3);
  assert.equal(at(1, 4.5).values.air.strength, at(1, 0.5).values.air.strength, "the second scene goes round");
  assert.equal(at(7, 0), undefined);
  // A value that has been brought out moves its knob, within the reach of the knob.
  assert.equal(at(0, 0).knobs.pull, 6);
  assert.equal(D.directed({ ...w, director: { ...w.director, off: true } }, 0, 0), undefined);
  // Every strike once, however the time is cut up, also where it goes round.
  for (const step of [0.003, 0.0171, 0.4, 0.97]) {
    const got = [];
    for (let t = -1e-6; t < 16; t += step) got.push(...D.strikes(w, 0, t, Math.min(16, t + step)).map((k) => k.at));
    assert.deepEqual(got, [8, 12], "steps of " + step);
    const round = [];
    for (let t = -1e-6; t < 7.99; t += step) round.push(...D.strikes(w, 1, t, Math.min(7.99, t + step)).map((k) => k.at));
    assert.deepEqual(round, [0, 2, 4, 6], "round in steps of " + step);
  }
  // A movement of the hand is written down, thinned out, and comes back as it was.
  let one = { ...w, director: undefined },
    since;
  const f = D.fieldOf(W.find(w, "sun"), "strength"),
    hand = (t) => +(6 + 5 * Math.sin(t * 2.2)).toFixed(3);
  for (let t = 0; t <= 4; t += 1 / 60) {
    const k = { at: +t.toFixed(4), v: hand(t) };
    one = D.recorded(one, 0, "sun", "strength", k.at, k.v, since);
    since = k;
  }
  const all = D.laneOf(one, 0, "sun", "strength").keys,
    few = D.thinned(f, all, 0, 4);
  assert.ok(all.length > 200 && few.length < 50, `${all.length} marks become ${few.length}`);
  for (let t = 0; t < 3.95; t += 0.05) assert.ok(Math.abs(D.valueAt({ keys: few }, t) - hand(t)) < 0.15, "as it was at " + t);
  // A hand at rest holds. Recording again writes over only what it passes.
  let two = D.recorded(D.recorded(one, 0, "air", "fog", 0, 0), 0, "air", "fog", 2, 1, { at: 0, v: 0 });
  assert.ok(D.valueAt(D.laneOf(two, 0, "air", "fog"), 1.9) < 0.01);
  // The rows go with their section, and with their thing.
  const p = L.cleaned(L.examples.find((e) => e.name === "Eclipse").make()),
    film = (q) => q.nodes.find((n) => n.type === "vWorld").values.world.director.parts;
  const swapped = L.reformed(p, [p.sections[1], p.sections[0]], (i) => 1 - i);
  assert.deepEqual([film(swapped)[1], film(swapped)[0]], film(p));
  assert.equal(L.cleaned(JSON.parse(JSON.stringify(L.reformed(p, [p.sections[1]], (i) => (i ? 0 : undefined))))).nodes.length, p.nodes.length);
  const less = W.without(w, "near").director.parts;
  assert.ok(!JSON.stringify(less).includes('"near"'), "a shot that is gone is not filmed from");
  assert.ok(!JSON.stringify(W.without(w, "blast").director).includes('"blast"'));
  // What makes no sense in a file is left out, and nothing breaks.
  const odd = W.cleanedWorld({ ...w, director: { parts: [{ loop: 3, lanes: [null, { thing: "sun", key: "colour", keys: [{ at: 1, v: "red" }] }, { thing: "sun", key: "strength", keys: [{ at: -1, v: 1 }, { at: NaN, v: 1 }, { at: 1, v: 1e9 }] }, { thing: "nobody", key: "x", keys: [] }, { thing: "blast", key: D.STRIKE, keys: "no" }] }, 7] } }).director;
  assert.deepEqual(odd, { parts: [{ loop: 0, lanes: [{ thing: "sun", key: "strength", keys: [{ at: 1, v: 12, ease: "soft" }] }] }, null] });
}

// Material Lab: one thing by itself, a lamp that is carried around it, and a strike that lights it up.
if (part("material")) {
  const t = await open("Second Skin"),
    { page, lab } = t;
  await t.enter();
  await t.play();
  await t.until(async () => (await t.struck("flash")) > 0 && (await t.struck("swell")) > 0, "the snare and the kick strike it", 20000);
  await t.pause();
  await t.thing("Being").click();
  const world = await t.large();
  await page.keyboard.press("m");
  await lab.getByText("Being in Material Lab").waitFor();
  await page.waitForTimeout(500);
  const alone = await t.large();
  assert.ok(apart(world, alone) > 3, "it stands by itself");
  // The lamp follows the hand, and nothing in the world is changed by it.
  const box = await lab.locator(".scene").boundingBox(),
    undo = lab.getByTitle("Undo", { exact: true });
  assert.ok(await undo.isDisabled());
  await drag(page, [box.x + box.width * 0.5, box.y + box.height * 0.5], [box.x + box.width * 0.15, box.y + box.height * 0.8]);
  await page.waitForTimeout(300);
  const lit = await t.large();
  assert.ok(apart(alone, lit) > 1, "the light has moved: " + apart(alone, lit));
  assert.ok(await undo.isDisabled(), "and nothing else");
  // Every material is another picture, and one step to undo.
  let last = lit;
  for (const m of L.materials) {
    await lab.getByRole("button", { name: m.name, exact: true }).click();
    await page.waitForTimeout(250);
    const next = await t.large();
    assert.ok(apart(last, next) > 0.8, m.name + " is another picture");
    last = next;
  }
  for (let i = 0; i < L.materials.length; i++) await undo.click();
  assert.ok(await undo.isDisabled(), "one step each");
  // See-through shapes show what is behind them in the world.
  await page.keyboard.press("Escape");
  await lab.getByText("Being in Material Lab").waitFor({ state: "detached" });
  await t.close();
}

// In the browser: balls land on a drumhead and play, a rope is cut and mended.
if (part("touches")) {
  const t = await open("Trampoline"),
    { page, lab } = t,
    played = async () => +(await page.locator("section.patch").getAttribute("data-played"));
  await t.play();
  await t.until(async () => (await played()) >= 4, "what lands on the drumhead plays", 20000);
  await t.enter();
  await t.thing("Rope").click();
  await lab.getByText("Holding: 1.").waitFor();
  // From the front and from the side it is the same world, and both see it.
  await lab.getByRole("button", { name: "Strike Rope" }).click();
  await lab.getByText("Broken: 1.").waitFor();
  await page.waitForTimeout(400);
  await lab.getByTitle(/Everything back to where it began/).click();
  await lab.getByText("Holding: 1.").waitFor();
  // The light goes with the lantern.
  await t.thing("Lantern").click();
  assert.ok((await t.moves(500)) > 0.2);
  await t.close();
}

// The chain in the browser: steps are added, moved, passed by and taken away, and cost no bodies.
if (part("copies")) {
  const t = await open("Urchin"),
    { page, lab } = t,
    undo = lab.getByTitle("Undo", { exact: true }),
    says = async () => (await lab.locator(".count").textContent()) ?? "";
  await t.enter();
  const seen = async (n) => t.until(async () => (await says()).includes(n + " copies"), n + " copies: " + (await says()));
  await lab.getByLabel("Quality").selectOption("high");
  await seen("3,601");
  assert.ok(!(await says()).includes("bodies"), "and not one body");
  await lab.getByLabel("Quality").selectOption("low");
  await t.until(async () => +(await says()).match(/([\d,]+) copies/)[1].replace(",", "") <= 1501, "fewer on a slow computer");
  assert.match(await lab.getByRole("status").textContent(), /of 3,600 copies are shown/);
  await undo.click();
  await t.thing("Spines").click();
  const whole = await t.large();
  await lab.getByRole("button", { name: "See up to Scatter" }).click();
  await page.waitForTimeout(400);
  const first = await t.large();
  assert.ok(apart(whole, first) > 1, "up to here is another picture: " + apart(whole, first));
  await lab.getByRole("button", { name: "See up to Scatter" }).click();
  await lab.getByRole("button", { name: "Go past Repeat" }).click();
  await t.thing("Spines").click();
  await seen("401");
  await t.thing("Spines").click();
  await lab.getByRole("button", { name: "Use Repeat" }).click();
  await lab.getByRole("button", { name: "Move Repeat earlier" }).click();
  await lab.locator(".step").first().getByText("1. Repeat").waitFor();
  await lab.getByLabel("Add a step").selectOption({ label: "Turn by place" });
  await lab.getByText("7. Turn by place").waitFor();
  await lab.getByRole("button", { name: "Remove Turn by place" }).click();
  assert.equal(await lab.locator(".step").count(), 6);
  await t.close();
}

// Director in the browser: look at any moment, move marks, and write down what the hand does.
if (part("director")) {
  const t = await open("Eclipse"),
    { page, lab } = t,
    undo = lab.getByTitle("Undo", { exact: true });
  await t.enter();
  await page.keyboard.press("t");
  const rows = lab.getByRole("region", { name: "Director" }),
    ruler = await rows.locator("[data-ruler]").boundingBox(),
    go = (cycle) => page.mouse.click(ruler.x + (ruler.width * (cycle - 1)) / 16, ruler.y + ruler.height / 2);
  await lab.getByTitle(/Look through the camera/).click();
  await go(1);
  await page.waitForTimeout(500);
  const dark = await t.large();
  await go(14.5);
  await page.waitForTimeout(500);
  const light = await t.large();
  assert.ok(light.light > dark.light + 15, `night and day: ${dark.light} and ${light.light}`);
  assert.ok(await undo.isDisabled(), "looking changes nothing");
  // A value that has a row is written in the row, at the time that is looked at.
  await t.thing("Sun").click();
  assert.ok(Math.abs(+(await t.value("strength").getAttribute("aria-valuenow")) - 11) < 0.01, "the panel shows what Director says");
  const marks = rows.getByRole("button", { name: /^Sun strength, cycle/ }),
    many = await marks.count();
  await t.value("strength").click();
  await page.keyboard.type("4");
  await page.keyboard.press("Enter");
  assert.equal(await marks.count(), many + 1);
  assert.equal(await t.value("strength").getAttribute("aria-valuenow"), "4");
  // Marks are pulled along the row, one step to undo.
  const m = await rows.getByRole("button", { name: "Sun strength, cycle 14.5" }).boundingBox();
  await drag(page, [m.x + m.width / 2, m.y + m.height / 2], [m.x + m.width / 2 + ruler.width / 16, m.y + m.height / 2]);
  await rows.getByRole("button", { name: "Sun strength, cycle 15.5" }).waitFor();
  await undo.click();
  await rows.getByRole("button", { name: "Sun strength, cycle 14.5" }).waitFor();
  await undo.click();
  assert.equal(await marks.count(), many);
  // Another value gets a row of its own.
  await t.thing("Moon").click();
  await lab.getByRole("button", { name: "Put Moon size on the timeline" }).click();
  await rows.getByRole("button", { name: "Moon size, cycle 14.5" }).waitFor();
  // Once every cycle means once every cycle.
  await rows.getByLabel("Goes round").selectOption({ label: "again every cycle" });
  await go(1);
  await rows.getByRole("button", { name: "Add a mark to Blast strikes" }).click();
  // Recording: what the hand does while it plays, and one step to undo.
  await t.thing("Ash").click();
  await rows.getByRole("button", { name: "Record" }).click();
  await t.play();
  await t.until(async () => (await t.struck("blast")) >= 1, "Director strikes");
  await t.value("settles").scrollIntoViewIfNeeded();
  const s = await t.value("settles").boundingBox();
  await page.mouse.move(s.x + 10, s.y + 8);
  await page.mouse.down();
  for (let i = 0; i < 14; i++) (await page.mouse.move(s.x + 10 + i * 5, s.y + 8), await page.waitForTimeout(50));
  await page.mouse.up();
  const drawn = rows.getByRole("button", { name: /^Ash settles, cycle/ });
  await t.until(async () => (await drawn.count()) >= 2, "the movement is in a row");
  await t.until(async () => (await t.struck("blast")) >= 4, "it goes round", 15000);
  const cycles = async () => Math.floor((await t.struck("blast")) + 0);
  const before = await cycles(),
    t0 = Date.now();
  await page.waitForTimeout(5300);
  const passed = ((Date.now() - t0) / 1000) * (92 / 240),
    after = (await cycles()) - before;
  assert.ok(Math.abs(after - passed) <= 1.1, `${after} strikes in ${passed.toFixed(2)} cycles`);
  await t.stop();
  await undo.click();
  assert.equal(await drawn.count(), 0, "one step");
  await t.close();
}

// Things that live: they grow, answer the music, play when something is born, and begin again alike.
if (part("grows"))
  for (const [name, port] of [["Living Mycelium", "threads"], ["Cell Division", "cells"]]) {
    const t = await open(name),
      { page, lab } = t,
      alive = async () => +(await lab.getAttribute("data-alive"));
    await t.enter();
    await t.play();
    await t.until(async () => (await t.struck(port)) >= 3, "the music strikes it", 20000);
    await t.until(async () => (await alive()) > (port === "cells" ? 4 : 200), name + " grows");
    assert.ok(+(await page.locator("section.patch").getAttribute("data-played")) > 0, "what is born is played");
    if (port === "cells") await t.until(async () => (await t.struck("coat")) > 0, "the coat is seeded");
    else await t.until(async () => (await t.struck("spores")) > 0, "spores fly");
    const many = await alive();
    await t.stop();
    await t.play();
    await t.until(async () => (await alive()) < many, "Play begins from the start");
    await t.close();
  }

// A knob follows what moves in a world, also when nobody looks, and a shape gets a Landings of its own.
if (part("follows")) {
  const p = L.examples.find((e) => e.name === "Gravity Keys").make(),
    world = p.nodes.find((n) => n.type === "vWorld"),
    bass = p.nodes.find((n) => n.type === "synth"),
    out = p.cables.find((c) => c.from === bass.id);
  const ball = world.values.world.things.find((t) => t.name === "Balls").id;
  p.nodes.push(
    { id: "follow", type: "motion", x: 100, y: 700, values: { ...again(L.modules.motion.defaults), source: ball, what: "height", low: -1.4, high: 2, calm: 0 } },
    { id: "tone", type: "filter", x: 500, y: 700, values: again(L.modules.filter.defaults) },
  );
  p.cables = p.cables.filter((c) => c !== out);
  p.cables.push({ from: world.id, to: "follow", port: "world" }, { from: bass.id, to: "tone", port: "in" }, { ...out, from: "tone" }, { from: "follow", to: "tone", port: "cutoff" });
  const kept = cleaned(again(p)),
    code = compile(kept).code;
  assert.ok(kept.cables.some((c) => c.from === "follow" && c.port === "cutoff"), "movement goes to a knob");
  assert.ok(/slider\(0\.5\)/.test(code) && !/phase/.test(code.replace(/^\/\/.*$/m, "")), "in the export it is a slider");
  const t = await open("Rose Window", { viewport: { width: 1700, height: 950 } }),
    { page, lab } = t;
  await page.evaluate(() => {
    window.cuts = new Set();
    const filters = [];
    setInterval(() => filters.forEach((f, i) => f.type === "lowpass" && window.cuts.add(i + "/" + Math.round(f.frequency.value))), 50);
    const make = BaseAudioContext.prototype.createBiquadFilter;
    BaseAudioContext.prototype.createBiquadFilter = function () {
      const f = make.call(this);
      filters.push(f);
      return f;
    };
  });
  await t.file({ version: 1, title: "Follow", code, bpm: 160, patch: { ...kept, code } });
  await t.play();
  const many = async (what) => {
    await page.evaluate(() => window.cuts.clear());
    await t.until(async () => (await page.evaluate(() => window.cuts.size)) > 12, what, 15000);
  };
  await many("the filter follows the ball");
  await page.getByRole("button", { name: "Code", exact: true }).first().click();
  await many("and goes on while nobody looks");
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  await t.thing("Peg B2").click();
  await lab.getByRole("button", { name: "Play an instrument with it" }).click();
  await lab.getByText("Its landings play").waitFor();
  await t.leave();
  assert.equal(await page.locator("[data-module=landings]").count(), 2);
  await t.close();
}

// Fingers: two of them move the view, and never the thing that one of them landed on.
if (part("touch") && !wk) {
  const t = await open("Magnetic Dust", { viewport: { width: 1180, height: 820 }, hasTouch: true }),
    { page, lab } = t;
  await t.module.locator(".title").click();
  await page.getByTitle("Step inside", { exact: true }).click();
  await lab.waitFor();
  await page.waitForTimeout(600);
  await lab.locator(".things [role=option]").nth(0).click();
  const saved = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => /project|phase/.test(k)).map(([, v]) => v).join()),
    hand = await page.context().newCDPSession(page),
    box = await lab.locator(".scene").boundingBox(),
    [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const send = (type, ...points) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  await page.waitForTimeout(900);
  const before = await saved(),
    seen = await t.large();
  await send("touchStart", [x, y]);
  await send("touchStart", [x, y], [x + 80, y]);
  for (let i = 1; i <= 8; i++) await send("touchMove", [x - i * 8, y], [x + 80 + i * 8, y]);
  await send("touchEnd", [x - 64, y]);
  // The finger that is left moves on, and nothing follows it.
  const pinched = await t.large();
  await send("touchMove", [x - 200, y + 100]);
  await send("touchEnd");
  await page.waitForTimeout(900);
  assert.equal(await saved(), before, "nothing in the world has moved");
  assert.ok(apart(seen, pinched) > 0.5, "but the view came closer");
  await t.close();
}

// Water in the browser: rings from the kick drum, notes from what falls in, and skies.
if (part("sea")) {
  const t = await open("A sea at sunset, in World"),
    { page, lab } = t;
  await t.enter();
  assert.equal(await t.struck("sea"), 0);
  await t.play();
  await t.until(async () => (await t.struck("sea")) >= 2 && +(await lab.getAttribute("data-landed")) > 12, "the kick makes rings, and beads land in the water");
  assert.ok((await t.moves()) > 0.3, "the water moves");
  assert.equal(await lab.locator(".says").count(), 0, "and nothing is wrong");
  // Every sky is another picture.
  await t.thing("Air").click();
  await lab.getByRole("button", { name: "Hold" }).click();
  await page.waitForTimeout(300);
  let was = await t.large();
  for (const sky of ["clouds", "stars", "northern lights", "a studio"]) {
    await lab.locator(".side").getByLabel("sky", { exact: true }).selectOption(sky);
    await t.until(async () => apart(was, await t.large()) > 2, sky);
    was = await t.large();
  }
  // Glass in water, and water without a mirror.
  await t.thing("Chrome").click();
  await lab.locator(".side").getByLabel("material", { exact: true }).selectOption("glass");
  await page.waitForTimeout(300);
  await lab.getByLabel("quality", { exact: true }).selectOption("low").catch(() => {});
  await page.waitForTimeout(300);
  assert.ok((await t.large()).light > 5);
  // Another world stands as it was made, also when its knobs have the same names.
  await page.keyboard.press("Escape");
  await lab.getByRole("button", { name: "Worlds" }).click();
  await lab.locator(".worlds button", { has: page.locator("b", { hasText: "Night Water" }) }).click();
  await agree(page);
  await t.thing("Camera").click();
  assert.equal(+(await t.value("around").getAttribute("aria-valuenow")), -18, "the camera is where this world has it");
  await page.keyboard.press("ControlOrMeta+z");
  await t.until(async () => +(await t.value("around").getAttribute("aria-valuenow")) === 14, "and Undo brings back the one before, with its knobs");
  await t.close();
}

// Soft shapes in the browser: every surface is a picture of its own, and a block becomes round.
if (part("round")) {
  const t = await open("A body without one edge"),
    { page, lab } = t,
    side = lab.locator(".side");
  await t.enter();
  await page.keyboard.press("g");
  await t.play();
  assert.ok((await t.moves(700)) > 0.3, "the bass shapes it");
  await t.pause();
  await lab.getByRole("button", { name: "Hold" }).click();
  await t.thing("Body").click();
  let was = await t.large();
  const other = async (what) => (await t.until(async () => apart(was, await t.large()) > 0.4, what), (was = await t.large()));
  for (const surface of ["folds", "melting", "scales"]) {
    await side.getByLabel("surface", { exact: true }).selectOption(surface);
    await other(surface);
  }
  await t.value("softened").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowUp");
  await other("softened");
  assert.equal(+(await t.value("softened").getAttribute("aria-valuenow")), 1);
  await side.getByLabel("surface", { exact: true }).selectOption("folds");
  assert.equal(await t.value("softened").count(), 0, "what is soft already has no such value");
  await other("folds again");
  await t.thing("Pebbles").click();
  await t.value("rounded").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowDown");
  assert.equal(+(await t.value("rounded").getAttribute("aria-valuenow")), 0);
  await other("blocks again");
  assert.deepEqual((await lab.locator(".says").allTextContents()).filter((x) => !/hold|still/i.test(x)), [], "and nothing is wrong");
  await t.close();
}

// Soft shadows are dark where a block meets the floor, and leave the open floor alone. And the block is turned by hand.
if (part("corners")) {
  const p = again(L.examples.find((e) => e.name === "Tide").make()),
    w = W.empty(),
    set = (type, values) => Object.assign(w.things.find((o) => o.type === type).values, values);
  set("camera", { orbit: 0, tilt: 24, far: 5, aim: [0, -0.4, 0] });
  set("air", { floor: "soft", level: -1, ground: "#b8b8b8", contact: 0 });
  set("light", { at: [0, 6, 3] });
  w.things.push(W.fresh("box", { at: [0, -0.4, 0], size: 0.6, material: "matte", colour: "#cccccc" }, "Block", "block"));
  p.nodes.find((n) => n.type === "vWorld").values.world = w;
  p.cables = p.cables.filter((c) => !/hit_|world/.test(c.port ?? ""));
  const kept = cleaned(p),
    code = compile(kept).code,
    t = await open("Gravity Keys"),
    { page, lab } = t;
  await t.file({ version: 1, title: "Corners", code, bpm: 100, patch: { ...kept, code } });
  await t.enter();
  await page.keyboard.press("g");
  // How light the floor is just in front of the block, and far to the side of it.
  const floor = () =>
    lab.locator("canvas[data-large]").evaluate((c) => {
      const s = document.createElement("canvas");
      [s.width, s.height] = [220, 140];
      const x = s.getContext("2d", { willReadFrequently: true });
      x.drawImage(c, 0, 0, 220, 140);
      const mean = (...at) => x.getImageData(...at).data.reduce((a, v, i) => a + (i % 4 < 3 ? v : 0), 0) / (at[2] * at[3] * 3);
      let edge = 0;
      // The foot of the block is where the light changes most, on the way up through the middle.
      for (let y = 130, most = 0; y > 60; y--) {
        const d = Math.abs(mean(108, y, 4, 1) - mean(108, y - 1, 4, 1));
        if (d > most) (most = d), (edge = y);
      }
      return { edge, near: mean(100, edge + 1, 20, 3), far: mean(14, edge + 1, 20, 3) };
    });
  await page.waitForTimeout(500);
  const off = await floor();
  await t.thing("Air").click();
  await t.value("soft shadows").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowUp");
  await page.waitForTimeout(500);
  const on = await floor();
  assert.ok(on.near < off.near * 0.93, `darker where they meet: ${JSON.stringify({ off, on })}`);
  assert.ok(on.far > off.far * 0.97, `but not beside: ${JSON.stringify({ off, on })}`);
  // Turned with the ring that faces the viewer, a quarter of the way.
  await page.keyboard.press("g");
  await t.thing("Block").click();
  await lab.getByRole("button", { name: "Turn", exact: true }).click();
  const angles = async () => Promise.all(["x", "y", "z"].map(async (k) => +(await t.value("turned " + k).getAttribute("aria-valuenow"))));
  assert.deepEqual(await angles(), [0, 0, 0]);
  await page.waitForTimeout(200);
  // The blue handle, found by its colour.
  const spot = await lab.locator("canvas.over").evaluate((c) => {
    const { width: w, height: h } = c,
      d = c.getContext("2d").getImageData(0, 0, w, h).data,
      k = w / c.clientWidth;
    let best = { n: 0 };
    for (let y = 8; y < h - 8; y += 2)
      for (let x = 8; x < w - 8; x += 2) {
        let n = 0;
        for (let b = -5; b <= 5; b += 2) for (let a = -5; a <= 5; a += 2) { const i = ((y + b) * w + x + a) * 4; if (d[i] === 91 && d[i + 1] === 157 && d[i + 2] === 255) n++; }
        if (n > best.n) best = { n, x: x / k, y: y / k };
      }
    return best;
  });
  const box = await lab.locator(".scene").boundingBox(),
    mid = { x: box.width / 2, y: box.height / 2 },
    r = [spot.x - mid.x, spot.y - mid.y];
  await page.mouse.move(box.x + spot.x, box.y + spot.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    const a = (-i * 40 * Math.PI) / 180 / 8;
    await page.mouse.move(box.x + mid.x + r[0] * Math.cos(a) - r[1] * Math.sin(a), box.y + mid.y + r[0] * Math.sin(a) + r[1] * Math.cos(a));
  }
  await page.mouse.up();
  const [x, y, z] = await angles();
  assert.ok(Math.abs(z - 40) < 3 && Math.abs(x) + Math.abs(y) < 1, "it has turned as far as the hand: " + [x, y, z]);
  await page.keyboard.press("ControlOrMeta+z");
  assert.deepEqual(await angles(), [0, 0, 0], "in one step back");
  // The same key goes back to moving it.
  await page.keyboard.press("e");
  assert.equal(await lab.getByRole("button", { name: "Move", exact: true }).getAttribute("aria-pressed"), "true");
  await t.close();
}

assert.deepEqual(failures, [], "no errors on the way");
await b.close();
console.log("World in a browser: ok");
