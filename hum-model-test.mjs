// Hum without a browser: a voice made of numbers is sung to it, and what it finds is held against what was sung.
// node hum-model-test.mjs [part ...]
import assert from "node:assert/strict";
import { parts as P } from "./library-parts.mjs";
import { RATE, hum, mouth } from "./hum-sound.mjs";
const { humListen: L, humBand: B, humThroat: T, compile, graph, expansion } = P, only = process.argv.slice(2);
const part = async (name, run) => { if (only.length && !only.includes(name)) return; await run(), console.log("ok " + name); };
const tunes = {
  frere: ["C major", 100, [[60, 4], [62, 4], [64, 4], [60, 4], [60, 4], [62, 4], [64, 4], [60, 4], [64, 4], [65, 4], [67, 8], [64, 4], [65, 4], [67, 8]]],
  minor: ["A minor", 92, [[57, 4], [60, 2], [64, 2], [62, 4], [60, 4], [59, 4], [57, 2], [59, 2], [60, 4], [57, 4], [65, 4], [64, 2], [62, 2], [60, 4], [59, 4], [57, 12], [null, 4]]],
  offbeat: ["E minor", 108, [[64, 3], [67, 3], [71, 2], [69, 3], [67, 5], [64, 3], [67, 3], [66, 2], [64, 8]]],
  high: ["F major", 84, [[77, 4], [81, 4], [84, 4], [81, 2], [79, 2], [77, 8], [74, 4], [77, 4], [79, 4], [77, 4], [72, 4], [76, 4], [77, 16]]],
};
/** Where each note began and which key it was. */
const real = (notes) => { let at = 0; return notes.flatMap(([k, l]) => { const here = at; at += l; return k === null ? [] : [here + ":" + k]; }); };
const found = (t) => t.notes.map((n) => n.at + ":" + L.pitchOf(t.key, n.degree));
/** As people sing: as written, too low and without a breath, slower and slower, shaky in a noisy room, late. */
const ways = [{}, { off: -0.4, legato: true }, { drift: 0.05, late: 0.02, seed: 11 }, { off: 0.3, noise: 0.01, sway: 0.4, seed: 5 }, { late: 0.03, seed: 21 }];

await part("notes", async () => {
  for (const [name, [key, bpm, notes]] of Object.entries(tunes))
    for (const way of ways) {
      const { tune } = L.tuneOf(hum(notes, { bpm, ...way }), RATE), says = name + " " + JSON.stringify(way);
      assert.deepEqual(found(tune), real(notes), says);
      assert.equal(`${tune.key.root} ${tune.key.mode}`, key, says);
      assert.ok(Math.abs(tune.bpm - bpm) <= (way.drift ? 5 : 1), `${says}: ${tune.bpm} and not ${bpm}`);
    }
});
await part("nothing", async () => {
  // A quiet room, a hiss and a single tone are no tunes, and nothing falls over because of them.
  let r = 1;
  const hiss = Float32Array.from({ length: RATE * 3 }, () => (((r = (r * 1103515245 + 12345) & 0x7fffffff) >> 8) % 1000) / 5000 - 0.1);
  for (const x of [new Float32Array(RATE * 2), new Float32Array(0), new Float32Array(200), hiss, hum([[60, 16]])]) assert.equal(L.tuneOf(x, RATE).tune, undefined);
  for (const x of [new Float32Array(RATE * 2), new Float32Array(0), new Float32Array(200)]) assert.equal(L.beatOf(x, RATE), undefined);
});
await part("beats", async () => {
  const beats = { rock: { kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x." }, broken: { kick: "x.....x...x.....", snare: "....x.......x...", hat: "..x.....x.....x." }, four: { kick: "x...x...x...x...", hat: "..x...x...x...x." } };
  for (const [name, rows] of Object.entries(beats))
    for (const bpm of [88, 104, 124]) {
      const b = L.beatOf(mouth(rows, { bpm }), RATE);
      assert.ok(Math.abs(b.bpm - bpm) <= 1, `${name}: ${b.bpm} and not ${bpm}`);
      for (const d of L.DRUMS) assert.equal(b.rows[d].map((v) => (v ? "x" : ".")).join(""), rows[d] ?? "................", `${name}, ${d}, at ${bpm}`);
      const cut = T.strokes(mouth(rows, { bpm }), RATE, b);
      assert.deepEqual(Object.keys(cut), Object.keys(rows));
      for (const x of Object.values(cut)) assert.ok(x.length > RATE * 0.03 && x.length < RATE * 0.45 && x.every(Number.isFinite));
    }
});
await part("voice", async () => {
  // Sung too low and out of time. What comes back is in tune, in time, and as long as the loop.
  const [, bpm, notes] = tunes.minor, sound = hum(notes, { bpm, off: -0.35, late: 0.03, drift: 0.05 }), { tune, looks } = L.tuneOf(sound, RATE);
  for (const pace of [tune.bpm, 120]) {
    const sung = T.inTime(sound, RATE, tune, pace);
    assert.equal(sung.length, Math.round(((tune.bars * 16 * 15) / pace) * RATE));
    const again = L.tuneOf(sung, RATE);
    assert.ok(Math.abs(again.tune.off) < 0.06, "it is still " + again.tune.off + " away");
    assert.deepEqual(found(again.tune), found(tune));
    for (const [i, n] of again.tune.sung.entries()) assert.ok(Math.abs(n.at - (tune.notes[i].at * 15) / pace) < 0.045, `note ${i} at ${n.at}`);
  }
  // Everybody in the choir sings the same note, and there is no seam where it goes round.
  const c = T.choir(sound, RATE, looks, tune), twice = new Float32Array(c.sound[0].length * 2);
  twice.set(c.sound[0]), twice.set(c.sound[0], c.sound[0].length);
  const keys = L.follow(twice, RATE).flatMap((l) => (l.key === undefined ? [] : [l.key])).sort((a, b) => a - b), mid = keys[keys.length >> 1];
  assert.ok(Math.abs(mid - c.root) < 0.2, `they sing ${mid}, and it is said to be ${c.root}`);
  const jump = (i) => Math.abs(twice[i] - twice[i - 1]), most = Math.max(...Array.from({ length: 4000 }, (_, i) => jump(1000 + i)));
  assert.ok(jump(c.sound[0].length) <= most * 1.2, "the seam is heard");
  assert.ok(c.sound[0].some((v, i) => Math.abs(v - c.sound[1][i]) > 0.02), "they stand beside each other");
});
await part("chords", async () => {
  for (const [name, [, bpm, notes]] of Object.entries(tunes)) {
    const { tune } = L.tuneOf(hum(notes, { bpm }), RATE), ways = [0, 1, 2, 3].map((turn) => B.harmony(tune, tune.key, turn));
    for (const w of ways) assert.ok(w.length === Math.max(4, tune.bars) && w.every((c) => c >= 0 && c < 7));
    assert.equal(new Set(ways.map(String)).size, 4, name + ": another way is another way: " + ways.join(" | "));
    assert.equal(ways[0][0], 0, name + " begins at home");
    // Wherever they go, the hands stay where they are.
    for (const w of ways) {
      const lie = B.voiced(w, tune.key), rows = expansion.chordRows(expansion.normalize("chords", { chords: lie.chords, inversion: lie.inversion, count: w.length, voices: 4 }), graph.modes[tune.key.mode]), mid = rows.map((r) => r.reduce((a, b) => a + b, 0) / r.length);
      assert.ok(Math.max(...mid) - Math.min(...mid) < 5, `${w} wanders: ${mid}`);
    }
  }
});
await part("bands", async () => {
  const [, bpm, notes] = tunes.minor, { tune } = L.tuneOf(hum(notes, { bpm }), RATE), beat = L.beatOf(mouth({ kick: "x.....x...x.....", snare: "....x.......x..." }), RATE),
    sounds = { voice: "own_hum_voice", choir: { sound: "own_hum_choir", root: 57 }, kit: { kick: "own_hum_kick", snare: "own_hum_snare" } };
  for (const { name: style } of B.styles)
    for (const [says, ask] of Object.entries({ all: { tune, beat, sounds }, tune: { tune, sounds: { voice: sounds.voice, choir: sounds.choir } }, beat: { beat, sounds: { kit: sounds.kit } }, bare: { tune }, quiet: { tune, sounds, sing: false } })) {
      const p = B.band({ style, bpm, key: tune.key, ...ask }), { code } = compile(p, "x"), where = `${style}, ${says}`;
      // A glide says undefined itself, where a note has no part of its own.
      assert.ok(!/undefined|\bNaN|: silence/.test(code.replaceAll("end), undefined, {", "")), where + "\n" + code);
      assert.equal(code.includes("own_hum_voice"), says === "all" || says === "tune", where);
      assert.equal(code.includes("own_hum_choir"), !!ask.sounds?.choir, where);
      assert.equal(code.includes("own_hum_kick"), !!ask.beat, where);
      // It is a patch like any other: it can be kept and read back, and everybody in it is connected.
      assert.deepEqual(compile(graph.cleaned(JSON.parse(JSON.stringify(p))), "x").code, code, where);
      for (const n of p.nodes) if (n.type !== "mixer" && n.type !== "screen") assert.ok(p.cables.some((c) => c.from === n.id), `${where}: ${n.name ?? n.type} leads nowhere`);
      // Somebody is heard from the first bar.
      assert.ok(graph.heard(p, 0).size, where + " begins in silence");
    }
});
