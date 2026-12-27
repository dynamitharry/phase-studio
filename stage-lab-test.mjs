// Panel, Space and Player without a browser: the sums, the layout and the review.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = await build({
  stdin: {
    contents: `
      export * as room from "$lib/space/room";
      export * as reverb from "$lib/space/reverb";
      export * as routing from "$lib/space/routing";
      export * as panel from "$lib/panel/panel";
      export * as hand from "$lib/patch/hand";
      export * as review from "$lib/player/review";
      export * as show from "$lib/player/show";
      export { compile } from "$lib/patch/compile";
      export * as graph from "$lib/patch/graph";
      export { examples } from "$lib/patch/examples";
      export { starter } from "$lib/panel/starter";
      export * as portable from "$lib/portable/portable";
      export * as shelves from "$lib/portable/shelf";
    `,
    resolveDir: here("."),
    loader: "ts",
  },
  bundle: true, write: false, format: "esm", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"],
  alias: { $lib: here("./src/lib") }, external: ["@strudel/web", "idb-keyval", "$app/paths", "$app/environment"], define: { "import.meta.env.DEV": "false" },
  banner: { js: "const $state = Object.assign((v) => v, { raw: (v) => v, snapshot: (v) => v }), $derived = Object.assign((v) => v, { by: (f) => f() }), $effect = () => {};" },
  plugins: [{ name: "no-studio", setup(b) {
    // The studio itself needs sound. These parts only need its data, so whatever they ask the sound for is nothing.
    b.onResolve({ filter: /^(@strudel\/web|idb-keyval)$/ }, (a) => ({ path: a.path, namespace: "none" }));
    b.onResolve({ filter: /(^|\/)engine$/ }, (a) => {
      const full = a.path.startsWith("$lib/") ? here("./src/lib/" + a.path.slice(5)) : resolve(a.resolveDir, a.path);
      return full === here("./src/lib/engine") ? { path: "engine", namespace: "none" } : undefined;
    });
    b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "const f = () => {}; module.exports = new Proxy(f, { get: (_, k) => (k === '__esModule' ? true : k === 'then' ? undefined : f) });", loader: "js" }));
  } }],
});
const { room, reverb, routing, panel, hand, review, show, compile, graph, examples, starter, portable, shelves } = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const near = (a, b, d = 0.01, what = "") => assert.ok(Math.abs(a - b) <= d, `${what} ${a} is not near ${b}`);
const ok = (name) => console.log("ok", name);

// --- the room -----------------------------------------------------------------
{
  const s = room.space(),
    at = (x, z, y = room.EAR) => [x, y, z],
    heard = (spot, turn = 0, more = {}, src = {}) => room.hear(room.source("a", spot, { spread: 0, ...src }), spot, { at: at(0, 0), turn }, { ...s, ...more });
  const left = heard(at(-3, 0)), turned = heard(at(-3, 0), 180);
  assert.ok(room.panned(left).pan < -0.9 && room.panned(turned).pan > 0.9, "Turning round swaps the sides");
  near(heard(at(0, 3)).angle, 0), near(Math.abs(heard(at(0, -3)).angle), 180), near(heard(at(3, 0)).angle, 90);
  // Softer all the way, and never louder than it was made, also right on top of it.
  let last = Infinity;
  for (let d = 0; d < 10; d += 0.05) {
    const h = heard(at(0, d));
    assert.ok(h.gain <= 1 && h.gain <= last + 1e-9 && Number.isFinite(h.gain), "No spike near the listener");
    assert.ok(last === Infinity || last - h.gain < 0.06, "No step on the way");
    last = h.gain;
  }
  // Straight through the middle there is a moment without direction, and no jump.
  let pan;
  for (let x = -1; x <= 1; x += 0.02) {
    const next = room.panned(heard(at(x, 0))).pan;
    if (pan !== undefined) assert.ok(Math.abs(next - pan) < 0.08, "No jump from side to side at " + x);
    pan = next;
  }
  near(heard(at(0, 0)).point, 0), assert.ok(heard(at(0, 0, 4)).way[1] > 0.99, "Overhead is up");
  const wall = { id: "w", a: [-1, 2], b: [1, 2], soft: 0 },
    shut = heard(at(0, 4), 0, { walls: [wall] }), cloth = heard(at(0, 4), 0, { walls: [{ ...wall, soft: 1 }] }), free = heard(at(0, 4));
  assert.ok(shut.gain < cloth.gain && cloth.gain < free.gain && shut.dull < cloth.dull && shut.walls[0] === "w");
  let edge;
  for (let x = 0; x < 3; x += 0.05) {
    const g = heard(at(x, 4), 0, { walls: [wall] }).gain;
    if (edge !== undefined) assert.ok(Math.abs(g - edge) < 0.1, "The edge of a wall is soft");
    edge = g;
  }
  // The pitch never bends more than a semitone, whatever jumps.
  let delay = 0;
  for (let i = 0; i < 400; i++) {
    const next = room.bent(delay, i < 200 ? 0.2 : 0, 0.025, 1);
    assert.ok(Math.abs(next - delay) / 0.025 <= room.BEND + 1e-9);
    delay = next;
  }
  const moving = room.source("a", at(1, 1), { path: { kind: "circle", points: [], far: 2, bars: 4 } });
  assert.deepEqual(room.placeOf(moving, 0).map((v) => +v.toFixed(3)), room.placeOf(moving, 4).map((v) => +v.toFixed(3)));
  assert.deepEqual(room.placeOf({ ...moving, on: { world: "w", thing: "t", scale: 1, last: at(4, 4) } }, 1), at(4, 4), "What is gone is found where it was");
  assert.equal(room.cleanedSpace({ on: true, sources: [{ id: "a", at: [1e9, NaN, 2] }], walls: [{ a: "x" }] }).sources[0].at[0], room.REACH);
  const a = { ...s, sources: [room.source("a", at(-2, 0))] }, b = { ...s, sources: [room.source("a", at(4, 0))] };
  near(room.blend(a, b, 0.5).sources[0].at[0], 1);
  ok("the room: sides, distance, walls, paths, glide");
}
{
  for (const { room: r } of room.rooms) {
    const [l, right] = reverb.impulse(r, 16000);
    for (const c of [l, right]) near(c.reduce((n, v) => n + v * v, 0), 1, 0.001), assert.ok(c.every(Number.isFinite));
  }
  const [hall] = reverb.impulse(room.rooms[2].room, 16000), [soft] = reverb.impulse(room.rooms[1].room, 16000);
  assert.ok(hall.length > soft.length * 3, "The hall rings longer");
  const loud = (r) => reverb.early(r, { at: [0, 0, 0], turn: 0 }).reduce((n, e) => n + e.loud, 0);
  assert.ok(loud(room.rooms[2].room) > loud(room.rooms[1].room) * 1.5, "Tiles answer louder than curtains");
  ok("the reverb is as loud whatever the room, and finite");
}

// --- the panel ------------------------------------------------------------------
{
  const d = panel.dest("master", "y", { from: 0.8, till: 0.2, curve: 0.6 });
  for (let u = 0; u <= 1; u += 0.1) near(panel.placeOf(d, panel.reached(d, u)), u, 0.001);
  assert.ok(panel.pickup(undefined, 0.1, 0.8) === false && panel.pickup(0.7, 0.9, 0.8) && !panel.pickup(0.1, 0.4, 0.8));
  let s = panel.blank(), ids = [];
  for (const k of panel.kinds) { const m = panel.added(s, k.type); s = m.surface; ids.push(m.id); }
  const inside = (list, w, h) => list.every((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= w && c.y + c.h <= h);
  assert.ok(inside(s.controls, panel.WIDE, panel.TALL));
  s = panel.moved(s, ids, -99, 99);
  assert.ok(inside(s.controls, panel.WIDE, panel.TALL), "Nothing is pushed off the edge");
  s = { ...s, controls: s.controls.map((c, i) => (i < 2 ? { ...c, group: "g" } : c)) };
  const two = panel.doubled(s, panel.together(s, [ids[0]]));
  assert.equal(two.ids.length, 2);
  const copies = two.surface.controls.filter((c) => two.ids.includes(c.id));
  assert.ok(copies[0].group && copies[0].group === copies[1].group && copies[0].group !== "g");
  assert.deepEqual(panel.cleanedSurface(JSON.parse(JSON.stringify(s))), JSON.parse(JSON.stringify(s)), "Saved and read again it is the same");
  assert.equal(panel.cleanedSurface({ controls: [{ type: "bomb", id: "a" }, { type: "knob", id: "../x" }, { type: "knob", id: "a", x: 1e9, dests: [{ to: 4 }] }] }).controls.length, 1);
  const up = panel.upright(s);
  assert.equal(up.controls.length, s.controls.length);
  assert.ok(inside(up.controls, up.wide, up.tall) && !up.controls.some((a, i) => up.controls.some((b, k) => k > i && panel.overlaps(a, b))), "Upright, nothing lies on something else");
  ok("the panel: ranges, layout, groups, files, phones");
}

// --- what is played by hand -----------------------------------------------------
const make = (name) => { const e = examples.find((k) => k.name === name); return e.make(); };
{
  let played = 0;
  for (const e of examples) {
    const p = e.make();
    for (const n of hand.playable(p)) {
      const h = hand.handed(p, n.id, 0.8);
      assert.ok(h?.code, `${n.type} in ${e.name} can be played by hand`);
      assert.doesNotThrow(() => new Function("return " + h.code), `${e.name}, ${n.type}: ${h.code}`);
      played++;
    }
    // A panel made from it reaches only what is there, and leaves it open in the code.
    const s = starter(p, 2), open = panel.played(s), code = compile({ ...p, played: open });
    assert.deepEqual(Object.keys(code.open).sort(), open, "Everything on the panel is open in " + e.name);
  }
  assert.ok(played > 60);
  const p = make("Copper Wire"), id = p.nodes.find((n) => n.type === "tone").id;
  assert.equal(compile({ ...p, played: undefined }).code, compile(p).code, "Without a panel the code is as it was");
  assert.match(compile({ ...p, played: [id + "/m_2"] }).code, /const \w+ = slider\(/);
  ok(`${played} instruments can be played by hand`);
}

// --- one channel each ---------------------------------------------------------------
{
  let p = graph.blank();
  p = { ...p, nodes: [...p.nodes, ...[["a", "synth"], ["b", "synth"], ["f", "filter"], ["n", "steps"]].map(([id, type]) => ({ id, type, x: 0, y: 0, values: graph.starting(type) }))] };
  for (const c of [["n", "a", "in"], ["n", "b", "in"], ["a", "f", "in"], ["b", "f", "in"], ["f", "mixer", "in"]]) { const next = graph.connected(p, { from: c[0], to: c[1], port: c[2] }); assert.ok(next, c.join()); p = next; }
  assert.deepEqual(routing.voices(p, "f").sort(), ["a", "b"]);
  const q = routing.parted(p, "f"), ends = q.cables.filter((c) => c.to === "mixer").map((c) => c.from);
  assert.equal(ends.length, 2);
  for (const e of ends) assert.equal(routing.voices(q, e).length, 1);
  assert.equal(Object.keys(compile(q).labels).length, 2, "Two tracks, that can be placed apart");
  ok("sounds that share a way can be parted");
}

// --- what goes out --------------------------------------------------------------------
{
  const p = { ...make("Night Garden") }, code = compile(p).code;
  const mine = { id: "secret-id", name: "N", code, bpm: 72, master: 75, zoom: 4, mode: "Steps", controls: { values: {}, fx: {}, bindings: { "1:7": "master" } }, scenes: [], mix: {}, patch: { ...p, code }, surface: { ...panel.blank(), controls: [{ ...panel.added(panel.blank(), "knob").surface.controls[0], midi: "1:7" }] }, show: show.show("N") };
  const known = { sounds: ["own_dog"], pictures: ["Cat"], films: [], models: [], library: (n) => (n === "vibraphone_soft" ? ["a.wav", "b.wav"] : []) };
  let r = review.review(mine, known);
  assert.deepEqual([r.own, r.library, r.requests, r.written], [[], [], [], []], "The garden is made of nothing that needs an answer");
  const went = JSON.stringify(review.outgoing(mine));
  assert.ok(!/secret-id|1:7|rights/.test(went), "Nothing about whoever made it goes along");
  const add = (type, values, name) => ({ id: type + name, type, x: 0, y: 0, name, values: { ...graph.starting(type), ...values } });
  mine.patch.nodes = [...p.nodes, add("own", { sound: "own_dog" }, "Bark"), add("own", { sound: "own_gone" }, "Howl"), add("vPhoto", { image: "Cat" }, "Poster"), add("code", { code: 'fetch("https://example.com/x"), samples("https://strudel.cc/x.json")' }, "Mine"), add("sampler", { sound: "vibraphone_soft" }, "Vibes"), add("vCamera", {}, "Eye")];
  r = review.review(mine, known);
  assert.deepEqual(r.own.map((o) => [o.name, o.missing]), [["own_dog", false], ["own_gone", true], ["Cat", false]]);
  assert.match(r.own[1].by[0], /Howl/);
  assert.equal(r.library[0].files, 2);
  assert.ok(r.requests.includes("https://example.com/x") && r.requests.includes("https://strudel.cc/x.json") && r.written.length === 1 && r.unsupported.some((u) => /camera/.test(u)));
  let said = review.problems(r, {}, [], "");
  assert.equal(said.length, 4), assert.ok(said.some((s) => /Howl/.test(s.text) && /not in this browser/.test(s.text)));
  said = review.problems(r, { "sound/own_dog": "mine", "picture/Cat": "allowed" }, ["sound/own_gone"], r.mark + r.requests.join());
  assert.deepEqual(said, []);
  assert.equal(review.problems(r, { "sound/own_dog": "unclear", "picture/Cat": "allowed" }, ["sound/own_gone"], r.mark + r.requests.join()).length, 1, "Unclear is not yes");
  assert.match(review.without(r.own[1]), /silent/);
  assert.equal(show.cleanedShow({ cover: "javascript:alert(1)", volume: 900 }).cover, "");
  ok("the review names what is missing, unclear and written by hand");
}

// --- portables ------------------------------------------------------------------
{
  const code = (p) => compile(p).code.replace(/^.*\n/, "");
  for (const { make } of shelves.factory) {
    const it = make(), base = graph.blank(), one = portable.unpacked(base, it), two = portable.unpacked(one.patch, it), g = one.patch.groups[0];
    assert.ok((code(one.patch).length > 40 || portable.hollow(one.patch, g) || portable.pedal(one.patch, g)) && !/\((undefined|NaN)\)/.test(code(one.patch)), it.name + " writes code: " + code(one.patch));
    assert.equal(portable.dialsOf(one.patch, g).length, 4, it.name + " has its four knobs");
    assert.equal(new Set(two.patch.nodes.map((n) => n.id)).size, two.patch.nodes.length, "two copies share nothing");
    const ends = portable.exits(one.patch, g).length;
    assert.equal(two.patch.cables.filter((c) => c.to === "mixer").length, 2 * ends);
    // A pedal has no voice of its own. Everything else has.
    assert.equal(!portable.voiceOf(one.patch, g), portable.pedal(one.patch, g));
    if (!portable.pedal(one.patch, g)) assert.ok(hand.handed(one.patch, portable.voiceOf(one.patch, g).id, 0.8), it.name + " can be played by hand");
    // Out to a file and in again, and through a saved project.
    const back = portable.fromFile(portable.toFile(portable.packed(two.patch, two.id)));
    assert.equal(back.id, it.id, "it knows which one it is a copy of");
    assert.equal(code(portable.unpacked(base, back).patch), code(one.patch), it.name + " comes back the same");
    assert.deepEqual(graph.cleaned(JSON.parse(JSON.stringify(two.patch))).groups, two.patch.groups, "a project keeps the case");
    // Every knob goes from end to end, and says something.
    for (const d of portable.dialsOf(one.patch, g)) for (const u of [0, 0.5, 1]) {
      const v = portable.valueOf(d, u);
      near(portable.turnedTo(d, v), u, d.param.options ? 0.5 : 0.1, it.name + " " + d.label);
      assert.ok(portable.says(d, v));
    }
  }
  const lead = shelves.factory[0].make(), other = portable.unpacked({ ...graph.blank(), key: { root: "G", mode: "major" } }, lead).patch;
  assert.match(code(other), /g\d?:major/i, "it takes the key of the patch");
  // Steps, by hand.
  const g = portable.groupOf(lead.patch), s = portable.stepsOf(lead.patch, g), v = portable.voiceOf(lead.patch, g);
  assert.deepEqual([62, 64, 65, 69, 74].map((n) => portable.degreeOf(lead.patch, v, n)), [0, 1, 2, 4, 7], "keys become steps of the scale");
  for (let n = 0; n < 128; n++) { const d = portable.degreeOf(lead.patch, v, n); assert.ok(Number.isInteger(d) && d >= 0 && d <= 12); }
  assert.equal(portable.stepAt(s, 3.5), 8);
  assert.equal(portable.stepAt(s, -1), -1);
  assert.equal(portable.lamps({ ...s, values: { ...s.values, ...portable.written(s, 1, 5) } })[1].on, true);
  assert.equal(portable.lamps({ ...s, values: { ...s.values, ...portable.written(s, 0, null) } })[0].on, false);
  const pad = shelves.factory[3].make().patch, given = portable.withSteps(pad, portable.groupOf(pad));
  assert.ok(portable.hollow(pad, portable.groupOf(pad)) && portable.stepsOf(given, portable.groupOf(given)), "one without steps can get them");
  assert.equal(portable.hollow(given, portable.groupOf(given)), false);
  // Nonsense stays out.
  for (const bad of ["", "{}", "[1]", JSON.stringify({ kind: "phase-portable", version: 1 }), JSON.stringify({ kind: "phase-portable", version: 1, patch: { version: 1, nodes: [] } }), portable.toFile({ ...lead, patch: { ...lead.patch, groups: [] } })]) assert.throws(() => portable.fromFile(bad), /not a portable/);
  const odd = JSON.parse(portable.toFile(lead));
  odd.level = 99; odd.id = "<b>"; odd.patch.groups[0].look = { body: "constructor", critter: 5 }; odd.patch.groups[0].knobs.push({ node: "x", key: "y" });
  const tame = portable.cleanedPortable(odd);
  assert.deepEqual([tame.level, tame.patch.groups[0].look, tame.patch.groups[0].knobs.length, /^[\w-]+$/.test(tame.id)], [1.2, { body: "bone", critter: "moth" }, 4, true]);
  // A picture has no sound to carry.
  const night = examples.find((e) => e.name === "Night Garden").make();
  assert.equal(portable.carries(night, night.nodes.filter((n) => n.type === "vWorld").map((n) => n.id)), false);
  // On a panel, and after its knobs have changed.
  const put = portable.unpacked(graph.blank(), lead), mine = put.patch.groups[0],
    surface = panel.added(panel.blank(), "portable", { of: mine.id, dests: portable.reaches(put.patch, mine), play: panel.play(portable.voiceOf(put.patch, mine).id) }).surface;
  assert.deepEqual(panel.cleanedSurface(JSON.parse(JSON.stringify(surface))), surface, "a project keeps it on the panel");
  assert.equal(panel.played(surface).length, 4);
  assert.equal(portable.followed(surface, put.patch), undefined);
  assert.equal(portable.followed(surface, { ...put.patch, groups: [{ ...mine, knobs: mine.knobs.slice(1) }] }).controls[0].dests.length, 3);
  ok("portables");
}
