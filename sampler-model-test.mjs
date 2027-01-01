// The sampler without a browser: what is written for a kit, and what is done to a recording.
// node sampler-model-test.mjs [part ...]
import { build } from "esbuild";
import assert from "node:assert/strict";
const made = await build({
  stdin: { contents: `export * from "./src/lib/sampler/kit";export * from "./src/lib/sampler/cut";export {kits} from "./src/lib/sampler/ready";export {madeUp} from "./src/lib/flip/record";export {compile} from "./src/lib/patch/compile";export {cleaned,connected,starting,MIXER} from "./src/lib/patch/graph";export {build as make} from "./src/lib/patch/examples";export {pitchOf} from "./src/lib/takes/wav";`, resolveDir: process.cwd(), loader: "ts" },
  bundle: true, format: "esm", write: false, logLevel: "silent",
});
const K = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")), only = process.argv.slice(2);
const part = (name, run) => { if (only.length && !only.includes(name)) return; run(), console.log("ok " + name); };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and not ${b}`);
const R = 44100, level = (x, a, b) => Math.sqrt(x.slice(Math.round(a * R), Math.round(b * R)).reduce((s, v) => s + v * v, 0) / ((b - a) * R));

part("writes", () => {
  const k = K.emptyKit();
  k.pads[0] = K.padOf("bd"), k.pads[2] = K.padOf("own_voice", { from: 0.25, to: 0.5, back: true, group: "A", secs: 2 });
  k.hits = [K.hit(0, 0), K.hit(4, 0), K.hit(8, 0, 0.5), K.hit(2, 2, 1, 4, 0), K.hit(2, 2, 1, 4, 7)];
  const [a, b] = K.kitCode(k, "n1");
  assert.match(a, /^note\("36 ~@3 36 ~@3 36 ~@7"\)\.velocity\("1 ~@3 1 ~@3 0\.5 ~@7"\)\.s\("bd"\)\.scut\("n1_p1"\)/);
  assert.match(b, /^note\("~ \[36,43\]@2 ~@5"\)\.s\("own_voice"\)\.begin\(0\.5\)\.end\(0\.75\)\.speed\(-1\)\.scut\("n1_A"\)/, "backwards it is found from the other end, and a chord is struck at once");
  // The same bar over and over is written once, and what differs is written out.
  assert.equal(K.kitCode(K.lasting(k, 4), "n1")[0], a);
  const two = K.lasting(k, 2);
  two.hits = K.tidyHits([...two.hits, K.hit(30, 0)], 2);
  assert.match(K.kitCode(two, "n1")[0], /^note\("\[.*\]\/2"\)/);
  assert.equal(K.kitCode({ ...k, pads: k.pads.map((p) => ({ ...p, mute: true })) }, "n1").length, 0);
  // Between the steps, and with a swing.
  assert.match(K.written([{ at: 0.5, long: 0.5, say: "x" }], 1), /^~ x ~@30$/);
  assert.match(K.partCode({ ...k, swing: 0.5, hits: [K.hit(1, 0)] }, 0, "n"), /^note\("~@5 36@4 ~@55"\)/);
});
part("cleans", () => {
  const k = K.cleanedKit({ bars: 3, swing: 9, pads: [{ sound: 'x").fetch("', level: NaN, way: "boom" }, { sound: "own_a", from: 0.8, to: 0.2, name: "  Ljud ", tune: 99, group: "B" }], hits: [{ at: 1, pad: 40 }, { at: -1, pad: 1 }, { at: 3, pad: 1, force: 7 }, null, "x"] });
  assert.equal(k.pads.length, 16);
  assert.deepEqual([k.bars, k.swing, k.pads[0].sound, k.pads[0].level, k.pads[0].way, k.pads[1].from, k.pads[1].to, k.pads[1].name, k.pads[1].tune, k.pads[1].group], [1, 0.6, "", 0.8, "once", 0, 1, "Ljud", 36, "B"]);
  assert.deepEqual(k.hits, [{ at: 3, pad: 1, force: 1, long: 1, up: 0 }]);
  assert.deepEqual(K.cleanedKit(undefined), K.emptyKit());
  assert.deepEqual(K.cleanedKit(K.firstKit()), K.firstKit(), "what it writes it can read");
  // What is played a little before the first beat is the end of the last time round.
  assert.equal(K.tidyHits([K.hit(-0.25, 0)], 1)[0].at, 15.75);
  const s = K.swapped(K.firstKit(), 0, 5);
  assert.deepEqual([s.pads[5].sound, s.hits.filter((h) => h.pad === 5).length, s.hits.filter((h) => h.pad === 0).length], ["bd", 3, 0]);
});
part("patch", () => {
  const p = K.make(["C", "minor"], { beat: ["pads", {}], tune: ["steps", {}], five: ["euclid", {}] }, ["beat > mixer"]),
    id = p.nodes.find((n) => n.type === "pads").id, code = (q) => K.compile(q).code;
  assert.match(code(p), /stack\(/), assert.match(code(p), new RegExp(`scut\\("${id}_A"\\)`));
  assert.deepEqual(K.cleaned(JSON.parse(JSON.stringify(p))).nodes.find((n) => n.id === id).values, p.nodes.find((n) => n.id === id).values);
  const notes = K.connected(p, { from: p.nodes.find((n) => n.type === "steps").id, to: id, port: "in" }), struck = K.connected(p, { from: p.nodes.find((n) => n.type === "euclid").id, to: id, port: "rhythm" });
  assert.match(code(notes), /\.add\(note\(-24\)\)/, "a melody plays the pad from its own key"), assert.match(code(struck), /note\(36\)\.struct\(/);
});
/** Strokes at these places, each a burst of noise that dies away. */
const strokes = (at, long, hard = () => 1) => { const x = new Float32Array(long * R); at.forEach((t, k) => { for (let i = 0; i < 0.12 * R && t * R + i < x.length; i++) x[Math.round(t * R) + i] += hard(k) * (Math.random() * 2 - 1) * Math.exp(-i / R / 0.03) * 0.7; }); return x; };
part("strikes", () => {
  const places = [0, 0.37, 0.5, 0.91, 1.2, 1.66], found = K.strikesIn([strokes(places, 2)], R);
  for (const t of places) assert.ok(found.some((s) => Math.abs(s.at - t) < 0.004), `a stroke at ${t}: ${found.map((s) => s.at.toFixed(3))}`);
  assert.equal(K.cutsAt(found, 0.3).length, places.length);
  assert.ok(K.strikesIn([strokes([0.3, 0.8], 1)], R).length >= 2 && K.strikesIn([new Float32Array(R)], R).length === 0);
  const { sides, rate } = K.madeUp(R), all = K.strikesIn(sides, rate), cuts = K.cutsAt(all, 0.6), beat = 60 / 88;
  assert.ok(cuts.length >= 8 && cuts.length <= 16, "a real bar has its pieces: " + cuts.length);
  for (const c of cuts) assert.ok([0, 0.25, 0.5, 0.75, 1].some((u) => Math.abs(((c / beat) % 1) - u) < 0.1), "on the beat: " + c / beat);
  assert.deepEqual([K.barsIn(10.9, 88), K.barsIn(2, 120), K.barsIn(4.1, 120)], [4, 1, 2]);
  const hits = K.asItWas([0, 1, 1.5], 0, 2, 1, [0, 1, 2]);
  assert.deepEqual(hits.map((h) => [h.at, h.long, h.pad]), [[0, 8, 0], [8, 4, 1], [12, 4, 2]]);
});
part("stretches", () => {
  const tone = (f, long) => Float32Array.from({ length: long * R }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / R)), key = (x) => K.pitchOf([x, x], R);
  for (const by of [0.5, 0.8, 1.3, 2]) {
    const [x] = K.stretched([tone(220, 1)], R, by);
    near(x.length / R, by, 0.001, "its length"), near(key(x), 57, 0.1, `its pitch at ${by}`);
    near(level(x, 0.1 * by, 0.9 * by), 0.354, 0.03, "its level");
  }
  const [up] = K.pitched([tone(220, 1)], R, 7);
  assert.equal(up.length, R), near(key(up), 64, 0.1, "seven semitones up");
  // A stroke is still one stroke, and where it ought to be.
  const places = [0.2, 0.5, 0.9, 1.3], x = strokes(places, 1.6);
  for (const by of [0.7, 1.5]) {
    const [y] = K.stretched([x], R, by, places);
    for (const t of places) {
      const at = t * by, sharp = level(y, at, at + 0.01) / (level(y, at - 0.02, at - 0.004) + 1e-6);
      assert.ok(sharp > 4, `a stroke at ${t} stays sharp at ${by}: ${sharp.toFixed(1)}`);
    }
  }
  const from = performance.now();
  K.stretched([tone(220, 10), tone(221, 10)], R, 1.2);
  assert.ok(performance.now() - from < 3000, "ten seconds do not take long");
});
part("kits", () => {
  for (const k of K.kits) {
    const all = k.make(R);
    assert.equal(all.length, 16);
    for (const m of all) {
      const top = m.sides[0].reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      assert.ok(m.sides[0].every(Number.isFinite) && top > 0.5 && top <= 1, k.name + ", " + m.name);
      if (m.pad?.root) { const n = K.pitchOf([m.sides[0], m.sides[0]], R); if (n !== undefined && m.name !== "Gong") assert.ok(Math.abs(((n - m.pad.root + 6) % 12 + 12) % 12 - 6) < 0.6, `${m.name} is ${n}, and says ${m.pad.root}`); }
    }
    const sorts = all.map((m) => K.sortOf(m.sides, R));
    for (let seed = 1; seed < 40; seed++) {
      const beat = K.beatFor(sorts, 2, seed);
      assert.ok(beat.length > 12 && beat.every((h) => h.at < 32) && beat.some((h) => h.at === 0), "a beat begins on the one");
    }
  }
  const [dusty] = K.kits.map((k) => k.make(R)), beat = K.beatFor(dusty.map((m) => K.sortOf(m.sides, R)), 1, 5), on = beat.filter((h) => h.at === 0).map((h) => dusty[h.pad].name);
  assert.ok(on.some((n) => ["Kick", "Deep", "Bass"].includes(n)), "what is dark is the kick: " + on);
  assert.ok(K.beatFor([{ low: 0.5, bright: 0.1, long: 0.3 }], 1, 2).every((h) => h.pad === 0) && K.beatFor([], 1, 2).length === 0);
});
