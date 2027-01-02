// Hum without a browser: a voice made of numbers is sung to it, and what it finds is held against what was sung.
// node hum-model-test.mjs [part ...]
import assert from "node:assert/strict";
import { parts as P } from "./library-parts.mjs";
import { RATE, hum, mouth } from "./hum-sound.mjs";
const { humListen: L, humBand: B, humThroat: T, humSinger: V, compile, graph, expansion } = P, only = process.argv.slice(2);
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
await part("long", async () => {
  // A whole song, slower towards the end. Every note of it is there, and it is sung through before everybody begins it again.
  const verse = tunes.frere[2], other = [[67, 4], [65, 4], [64, 4], [62, 4], [60, 4], [64, 4], [67, 8], [69, 4], [67, 4], [65, 4], [64, 4], [62, 8], [60, 8]];
  for (const [bars, parts] of [[12, [verse, other, verse]], [16, [verse, other, other, verse]], [32, [verse, other, verse, other, other, verse, other, verse]]]) {
    const notes = parts.flat(), whole = notes.reduce((n, [, l]) => n + l, 0) / 16, sound = hum(notes, { bpm: 120, drift: 0.03, late: 0.015 }), t0 = performance.now(), { tune, looks } = L.tuneOf(sound, RATE), took = performance.now() - t0;
    assert.ok(whole <= bars && !tune.more, `${whole} bars`);
    assert.equal(tune.bars, bars), assert.deepEqual(found(tune), real(notes), bars + " bars");
    assert.ok(took < 15000, `it took ${Math.round(took)} ms to hear ${Math.round(sound.length / RATE)} s`);
    assert.equal(V.perform(sound, RATE, looks, tune)[0].length, Math.round(((bars * 240) / tune.bpm) * RATE));
    for (const style of B.styles) {
      const p = B.band({ style: style.name, tune, bpm: tune.bpm, key: tune.key, sounds: { voice: "own_hum_voice" } }), { code } = compile(p, "x"), back = graph.cleaned(JSON.parse(JSON.stringify(p)));
      assert.equal(compile(back, "x").code, code, style.name + " can be kept and read back");
      const before = p.sections.slice(0, -1).reduce((n, s) => n + s.length, 0);
      assert.ok(before % bars === 0 && p.sections.at(-1).length === bars, "everybody begins where the song begins");
      assert.equal(back.nodes.find((n) => n.type === "chords").values.count, bars);
      assert.ok(code.includes(`loopAt(${bars})`));
    }
  }
  // A patch from when there was room for eight chords is as it was.
  const old = B.band({ style: "Neon", tune: undefined, bpm: 100, key: { root: "C", mode: "major" } }), chords = old.nodes.find((n) => n.type === "chords").values, had = compile(old, "x").code;
  for (const k of Object.keys(chords)) if (Array.isArray(chords[k])) chords[k] = chords[k].slice(0, 8);
  assert.equal(compile(graph.cleaned(JSON.parse(JSON.stringify(old))), "x").code, had);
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
    const [sung] = V.perform(sound, RATE, looks, tune, V.manners[0], pace);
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
await part("manners", async () => {
  const [, bpm, notes] = tunes.minor, sound = hum(notes, { bpm, off: -0.35, late: 0.03 }), { tune, looks } = L.tuneOf(sound, RATE), by = (name) => V.manners.find((m) => m.name === name);
  const keys = (x) => L.tuneOf(x, RATE).tune.sung.map((n) => n.key), home = tune.notes.map((n) => L.pitchOf(tune.key, n.degree));
  for (const m of V.manners) {
    const sides = V.perform(sound, RATE, looks, tune, m);
    assert.equal(sides.length, m.parts.length > 1 ? 2 : 1, m.name);
    for (const s of sides) assert.ok(s.length === Math.round(((tune.bars * 240) / tune.bpm) * RATE) && s.every((v) => Math.abs(v) < 0.95), m.name);
    const rms = 10 * Math.log10(sides.reduce((a, s) => a + s.reduce((b, v) => b + v * v, 0) / s.length, 0) / sides.length);
    assert.ok(rms > -18 && rms < -12, `${m.name} is as loud as the others: ${rms}`);
  }
  for (const [name, up] of [["Mouse", 12], ["Giant", -12], ["Robot", 0]]) assert.deepEqual(keys(V.perform(sound, RATE, looks, tune, by(name))[0]), home.map((k) => k + up), name);
  // As it was sung stays beside the notes, and in tune does not.
  const beside = (name) => { const l = L.follow(V.perform(sound, RATE, looks, tune, by(name))[0], RATE).flatMap((l) => (l.key === undefined ? [] : [Math.abs(l.key - Math.round(l.key))])).sort((a, b) => a - b); return l[Math.floor(l.length * 0.8)]; };
  assert.ok(beside("In tune") < beside("As you sang") * 0.6, `${beside("In tune")} and ${beside("As you sang")}`);
  // Sung higher or lower, a throat is still as large: the strongest tone of an "ah" is the one that is nearest to 800 Hz.
  const ah = new Float32Array(RATE * 3), low = 130.8;
  for (const from of [0.3, 1.1, 1.9]) for (let i = 0; i < RATE * 0.6; i++) for (let h = 1; h < 20; h++) ah[Math.round(from * RATE) + i] += (Math.sin((2 * Math.PI * low * h * i) / RATE) / (1 + ((low * h - 800) / 150) ** 2)) * 0.1 * Math.min(1, i / 900, (RATE * 0.6 - i) / 900);
  const a = L.tuneOf(ah, RATE), strongest = (turn, throat) => {
    const x = V.perform(ah, RATE, a.looks, a.tune, { name: "", blurb: "", sway: 0, parts: [{ turn, throat }] })[0].slice(RATE * 0.1, RATE * 0.5), hz = low * 2 ** (turn / 12);
    let best = [0, 0];
    for (let f = hz; f < 2500; f += hz) {
      let p = 0, q = 0;
      x.forEach((v, i) => { const w = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length)); (p += w * Math.cos((2 * Math.PI * f * i) / RATE)), (q += w * Math.sin((2 * Math.PI * f * i) / RATE)); });
      if (Math.hypot(p, q) > best[1]) best = [f, Math.hypot(p, q)];
    }
    return best[0];
  };
  for (const turn of [0, 7, -5, 4]) assert.ok(Math.abs(strongest(turn, 1) - 800) <= (low * 2 ** (turn / 12)) / 2 + 5, `${turn}: ${strongest(turn, 1)}`);
  assert.ok(strongest(7, 1.45) > 1100, "a mouse has a small one");
  // What is said between two notes is still there.
  const said = hum([[60, 4], [null, 4], [64, 4], [null, 4], [67, 8]], { bpm: 100 }), hiss = (x, from, to) => { let s = 0; for (let i = Math.round(from * RATE); i < to * RATE; i++) s += (x[i] - x[i - 1]) ** 2; return s; }, plain = said.slice();
  let seed = 9;
  for (let i = Math.round(1.28 * RATE); i < 1.46 * RATE; i++) said[i] += (((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % 1000) / 5000 - 0.1;
  const [with_, without] = [said, plain].map((x) => { const t = L.tuneOf(plain, RATE), looks = L.follow(x, RATE); return V.perform(x, RATE, looks, t.tune)[0]; });
  assert.ok(hiss(with_, 0.8, 1.15) > hiss(without, 0.8, 1.15) * 20, "an s is kept");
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
    for (const [says, ask] of Object.entries({ all: { tune, beat, sounds }, tune: { tune, sounds: { voice: sounds.voice, choir: sounds.choir } }, beat: { beat, sounds: { kit: sounds.kit } }, bare: { tune }, quiet: { tune, sounds, lead: "melody" }, toy: { tune, sounds, lead: "melody", player: "Music box" }, alone: { tune, sounds, lead: "voice" }, mixed: { tune, sounds, lead: "both", player: "Flute" } })) {
      const p = B.band({ style, bpm, key: tune.key, ...ask }), { code } = compile(p, "x"), where = `${style}, ${says}`;
      // A glide says undefined itself, where a note has no part of its own.
      assert.ok(!/undefined|\bNaN|: silence/.test(code.replaceAll("end), undefined, {", "")), where + "\n" + code);
      assert.equal(code.includes("own_hum_voice"), ["all", "tune", "alone", "mixed"].includes(says), where);
      // Where nobody sings, nothing is made of the voice, but for the choir that is called so.
      assert.equal(code.includes("own_hum_choir"), !!ask.sounds?.choir && (ask.lead !== "melody" || style === B.styles[0].name), where);
      assert.equal(!!ask.player && p.nodes.some((n) => n.name === ask.player), !!ask.player, where + ": the one that was chosen plays");
      // With the voice alone no instrument has the tune. In the choir the answer stays.
      if (says === "alone" && style !== B.styles[0].name) {
        // It may still make the picture flash.
        const tuneId = p.nodes.find((n) => n.name === "Your tune")?.id;
        assert.ok(p.cables.every((c) => c.from !== tuneId || p.nodes.find((n) => n.id === c.to).type === "screen"), where);
      }
      assert.equal(code.includes("own_hum_kick"), !!ask.beat, where);
      // It is a patch like any other: it can be kept and read back, and everybody in it is connected.
      assert.deepEqual(compile(graph.cleaned(JSON.parse(JSON.stringify(p))), "x").code, code, where);
      for (const n of p.nodes) if (n.type !== "mixer" && n.type !== "screen") assert.ok(p.cables.some((c) => c.from === n.id), `${where}: ${n.name ?? n.type} leads nowhere`);
      // Somebody is heard from the first bar.
      assert.ok(graph.heard(p, 0).size, where + " begins in silence");
    }
});
await part("live", async () => {
  // While somebody sings every note is there within a moment, none of them goes away again, and they are the same as afterwards.
  const [, bpm, notes] = tunes.minor, ways = { plain: {}, legato: { legato: true }, faint: { level: 0.012, noise: 0.0004 }, noisy: { level: 0.06, noise: 0.006 }, whistle: { up: 24, tones: [1, 0.05] }, low: { up: -14 } };
  for (const [name, { up = 0, ...way }] of Object.entries(ways)) {
    const sound = hum(notes.map(([k, l]) => [k === null ? k : k + up, l]), { bpm, ...way }), h = L.hearer(RATE), { tune } = L.tuneOf(sound, RATE);
    let seen = 0, late = 0;
    // As it comes from the microphone, and as often as a slow telephone paints.
    for (let i = 0, k = 0; i < sound.length; i += 1024, k++) {
      h.add(sound.subarray(i, i + 1024));
      if (k % 4) continue;
      h.hear();
      assert.ok(h.notes.length >= seen, `${name}: a note that was there has gone`);
      for (; seen < h.notes.length; seen++) late = Math.max(late, (i + 1024) / RATE - h.notes[seen].at);
    }
    h.hear();
    assert.deepEqual(h.notes.map((n) => n.key), tune.sung.map((n) => n.key), name);
    assert.ok(late < 0.3, `${name}: a note was first seen after ${late.toFixed(2)} s`);
  }
});
await part("both", async () => {
  // Two bars of a tune with a beat in its rests. Both are found, each where it was, and the voice is left without the strokes.
  const bpm = 100, bar = [[60, 4], [null, 4], [64, 4], [null, 4]], other = [[67, 4], [null, 4], [64, 4], [null, 4]], rows = { kick: "....x.........x.", snare: "......x.....x..." },
    sing = hum([...bar, ...other, ...bar, ...other], { bpm, noise: 0.0005 }), beats = mouth(rows, { bpm, bars: 4, noise: 0.0005 }), sound = sing.map((v, i) => v + (beats[i] ?? 0)),
    all = L.notesIn(L.follow(sound, RATE)), two = L.apart(all, L.hitsIn(sound, RATE));
  assert.ok(two, "a beat is heard between the notes");
  const clean = L.without(sound, RATE, two.hits), { tune } = L.tuneOf(clean, RATE), beat = L.beatFrom(two.hits, tune.bpm, tune.from);
  assert.deepEqual(found(tune), real([...bar, ...other, ...bar, ...other]));
  for (const d of ["kick", "snare"]) assert.equal(beat.rows[d].map((v) => (v ? "x" : ".")).join(""), rows[d], d);
  // Who only sings has no beat, however it is sung.
  for (const [, [, bpm, notes]] of Object.entries(tunes)) for (const way of ways) { const x = hum(notes, { bpm, ...way }); assert.equal(L.apart(L.notesIn(L.follow(x, RATE)), L.hitsIn(x, RATE)), undefined); }
});
await part("song", async () => {
  const [, bpm, notes] = tunes.minor, { tune } = L.tuneOf(hum(notes, { bpm }), RATE), beat = L.beatOf(mouth({ kick: "x.....x...x.....", snare: "....x.......x...", hat: "..x...x...x...x." }, { bpm }), RATE),
    // Sung later and by themselves, so a little too high, and not in the same key.
    later = L.tuneOf(hum([[70, 4], [68, 4], [66, 4], [63, 4], [65, 8], [63, 8]], { bpm: bpm + 3 }), RATE, { bpm }).tune, second = L.besides(later, tune), sounds = { voice: "own_hum_voice", kit: { kick: "own_hum_kick", snare: "own_hum_snare" } };
  assert.ok(second.bars % tune.bars === 0 || tune.bars % second.bars === 0);
  assert.deepEqual(second.notes.map((n) => L.pitchOf(tune.key, n.degree) - second.sung[n.of].key), second.notes.map(() => 0), "the chorus is moved into the key as it is, and not bent");
  for (const { name: style } of B.styles) for (const shape of ["round", "song", "build"]) for (const chorus of [undefined, { tune: second, voice: "own_hum_voice_2" }]) for (const kit of ["mouth", "machine", "band"]) {
    const ask = { style, tune, beat, bpm, key: tune.key, sounds, shape, chorus, kit }, p = B.band(ask), form = B.formOf(ask), where = [style, shape, !!chorus, kit].join(), { code } = compile(p, "x");
    assert.equal(compile(graph.cleaned(JSON.parse(JSON.stringify(p))), "x").code, code, where + " can be kept and read back");
    assert.deepEqual(p.sections, form.map(({ name, length }) => ({ name, length })));
    const on = (i) => new Set([...graph.heard(p, i)].map((id) => p.nodes.find((n) => n.id === id)?.name)), longest = Math.max(tune.bars, chorus?.tune.bars ?? 0, 4);
    // A band that breathes with the drums still listens to them where they rest.
    const beats = (i) => { const n = p.nodes.find((n) => n.name === "Your beat"); return !!n && !p.channels[n.id].rests.includes(i); };
    let at = 0;
    form.forEach((f, i) => {
      // Everything goes round from the beginning of the song, so a melody begins where its part does.
      if (shape !== "round" || f.chorus) assert.equal(at % longest, 0, `${where}: ${f.name} begins in the middle of a melody`);
      at += f.length;
      const here = on(i);
      assert.ok(here.size, `${where}: nobody is in ${f.name}`);
      assert.equal(here.has("Your voice"), f.lead && !(f.chorus && chorus), `${where}: ${f.name}`);
      assert.equal(here.has("Your chorus"), !!(f.chorus && chorus), `${where}: ${f.name}`);
      assert.equal(beats(i), kit !== "band" && !!f.drums, `${where}: ${f.name}`);
      assert.equal(here.has("Bass line"), f.bass, `${where}: ${f.name}`);
    });
    assert.equal(at % longest, 0, where + " can begin again");
    assert.equal(code.includes("own_hum_kick"), kit === "mouth", where);
    // One's own beat is there from the first bar.
    if (shape === "round" && kit !== "band") assert.ok(beats(0), where);
  }
});
