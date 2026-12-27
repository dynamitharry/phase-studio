// Takes: a performance recorded once, and everything that is made of it.
// node production-test.mjs [parts] [--webkit]. The part "maths" needs no browser.
// Parts can be named, so that they can run beside each other: maths stems room log replay midi sound film drift ways takes
import { chromium, webkit } from "playwright";
import { unzipSync } from "fflate";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
const args = process.argv.slice(2),
  wk = args.includes("--webkit"),
  only = args.filter((a) => !a.startsWith("--"));
const wanted = (name) => !only.length || only.includes(name);

async function pure() {
  const out = await build({
    stdin: { contents: ["wav", "midi", "log"].map((f) => `export * from "./src/lib/takes/${f}.ts"`).join("\n"), resolveDir: process.cwd() },
    bundle: true, format: "esm", write: false, platform: "node", alias: { $lib: resolve("src/lib") }, logLevel: "silent",
  });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
}
const url = process.env.URL || "http://localhost:5173",
  failures = [];
let b;
const until = async (what, says, ms = 9000) => {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) {
    const got = await what();
    if (got) return got;
    assert.ok(Date.now() < end, says);
  }
};
/** A page with one of the pieces open. */
async function fresh(name = "Midnight Drift", size = { width: 1280, height: 820 }, before) {
  const context = await b.newContext({ viewport: size, acceptDownloads: true }),
    page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  if (before) await page.addInitScript(before);
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  if (name !== "Midnight Drift") {
    await page.locator("button.project").click();
    await page.locator(".menu button", { hasText: name }).click();
    await page.locator("button.project", { hasText: name }).waitFor();
  }
  await page.waitForTimeout(300);
  return page;
}
const play = (page) => page.locator("button.play").click(),
  halt = (page) => page.locator('button[title="Stop"]').click(),
  rec = (page) => page.locator("button.rec").click(),
  takes = (page) => page.locator("button.totakes").click(),
  out = (page, name) => page.locator(".outs button", { hasText: name }).click(),
  cycle = (page) => page.locator(".transport .cycle").innerText().then((t) => +t.match(/\d+/)[0]);
async function download(page, press) {
  const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), press()]);
  return { name: d.suggestedFilename(), data: await readFile(await d.path()) };
}
/** Everything that is saved of the piece that is open. */
const stored = (page) =>
  page.evaluate(
    () =>
      new Promise((done, fail) => {
        const ask = indexedDB.open("keyval-store");
        ask.onerror = fail;
        ask.onsuccess = () => {
          const get = ask.result.transaction("keyval").objectStore("keyval").get("phase-v1");
          get.onsuccess = () => (ask.result.close(), done(JSON.parse(JSON.stringify(get.result.list.find((p) => p.id === get.result.id)))));
        };
      }),
  );
const lastTake = async (page, many = 1) => {
  const p = await until(async () => { const p = await stored(page); return (p.takes?.length ?? 0) >= many && p; }, "The take is saved with the project");
  return JSON.parse(p.takes.at(-1).data);
};
const buffer = (d) => d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength);
const loudness = (c, a = 0, e = c.length) => { let s = 0; for (let i = a; i < e; i++) s += c[i] * c[i]; return Math.sqrt(s / (e - a)); };
/** How far two sounds are from being the same, at the worst place, and moved by some samples. */
function apart(a, b, by = 0) {
  let worst = 0;
  for (let i = Math.max(0, -by); i < Math.min(a.length, b.length - by); i++) worst = Math.max(worst, Math.abs(a[i] - b[i + by]));
  return worst;
}
const part = async (name, run) => {
  if (!wanted(name)) return;
  b ??= await (wk
    ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
    : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] }));
  await run();
  console.log("ok", name);
};
const near = (a, b, off, say) => assert.ok(Math.abs(a - b) <= off, `${say ?? "near"}: ${a} and ${b}`);

if (wanted("maths")) {
  const api = await pure();
  // --- WAV ---
  const rate = 48000,
    tape = api.tape();
  const wave = (i) => 1.7 * Math.sin(i / 20);
  for (let k = 0; k < 40; k++) {
    if (k % 5 === 4) {
      tape.add({ frames: 8192, peak: 0, mono: true });
      continue;
    }
    const v = new Int16Array(8192 * 2);
    for (let i = 0; i < 8192; i++) ((v[i * 2] = Math.round((wave(k * 8192 + i) / 1.7) * 32767)), (v[i * 2 + 1] = -v[i * 2]));
    tape.add({ frames: 8192, peak: 1.7, mono: false, data: v.buffer });
  }
  assert.equal(tape.frames, 40 * 8192);
  const [l, r] = await tape.read(8000, 30000);
  for (let i = 0; i < 30000; i += 7) {
    const at = 8000 + i,
      quiet = Math.floor(at / 8192) % 5 === 4;
    near(l[i], quiet ? 0 : wave(at), 2e-4, "tape at " + at);
    near(r[i], quiet ? 0 : -wave(at), 2e-4);
  }
  const before = await tape.read(-10, 20);
  assert.ok(before[0].slice(0, 10).every((v) => v === 0), "silent before the beginning");
  for (const bits of [16, 24, 32]) {
    const blob = await api.wav([{ tape, from: 0, to: tape.frames, gain: bits === 32 ? 1 : 0.5 }], rate, 100, 300100, bits),
      back = api.readWav(await blob.arrayBuffer());
    assert.equal(back.rate, rate);
    assert.equal(back.bits, bits);
    assert.equal(back.channels.length, 2);
    assert.equal(back.channels[0].length, 300000);
    for (let i = 0; i < 32000; i += 11) near(back.channels[0][i], wave(100 + i) * (bits === 32 ? 1 : 0.5), 2e-4, bits + " bits");
  }
  await assert.rejects(api.wav([{ tape, from: 0, to: tape.frames }], rate, 0, tape.frames, 16, undefined, () => true), "can be stopped");
  assert.throws(() => api.readWav(new ArrayBuffer(100)));
  // Two parts that meet are heard as one, on the very frame.
  const two = await api.together([{ tape, from: 0, to: 1000 }, { tape, from: 1000, to: 5000 }], 990, 20);
  for (let i = 0; i < 20; i++) near(two[0][i], wave(990 + i), 2e-4, "no gap and no overlap");
  // The recorder itself: many inputs, one beginning, and one length.
  const source = await readFile("src/lib/takes/capture.ts", "utf8"),
    [text, LONG, DRY] = [source.match(/export const processor = `([\s\S]*?)`;/)[1], 8192, 26],
    { runInNewContext } = await import("node:vm"),
    told = [];
  let Take;
  const world = { currentFrame: 0, AudioWorkletProcessor: class { port = { postMessage: (m) => told.push(m) }; }, registerProcessor: (_, C) => (Take = C), Float32Array, Int16Array, Array, Math, Infinity };
  runInNewContext(text.replaceAll("${LONG}", LONG).replaceAll("${DRY}", DRY), world);
  const rec = new Take({ processorOptions: { many: 30 } });
  rec.port.onmessage({ data: 1000 });
  const ear = (v) => [new Float32Array(128).fill(v), new Float32Array(128).fill(-v)];
  for (let k = 0; k < 200; k++) {
    world.currentFrame = k * 128;
    rec.process(Array.from({ length: 30 }, (_, i) => (i === 0 ? ear(0.5) : i === 2 ? ear(2) : i === 26 ? ear(2) : i === 27 && k > 100 ? ear(1) : [])), [], { loud: new Float32Array([0.25]) });
  }
  rec.port.onmessage({ data: "stop" });
  assert.equal(told.shift().began, 1024, "it begins where it was told to");
  assert.equal(told.at(-1), null);
  const got = Array.from({ length: 30 }, api.tape);
  for (const m of told.slice(0, -1)) got[m.lane].add(m);
  assert.ok(got.every((t) => t.frames === 192 * 128), "every tape is equally long");
  near((await got[0].read(500, 1))[1][0], -0.5, 1e-4, "the master as it was");
  near((await got[2].read(500, 1))[0][0], 0.5, 1e-4, "a track with the volume of the mix");
  near((await got[26].read(500, 1))[0][0], 2, 1e-3, "a dry track without it, however loud");
  near((await got[27].read(93 * 128 - 1, 1))[0][0], 0, 1e-4, "a track that came later is silent until then");
  near((await got[27].read(93 * 128, 1))[0][0], 1, 1e-3);
  // The loop has no step in it where it goes round.
  const tone = Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i / 17.3));
  const [loop] = api.seamless([tone.slice(), tone.slice()], 10000, 40011, rate);
  near(loop[40010], tone[9999], 0.01, "the end leads into the beginning");
  for (const hz of [55, 110, 220, 440, 880]) {
    const s = Float32Array.from({ length: 48000 }, (_, i) => 0.4 * Math.sin((2 * Math.PI * hz * i) / rate) + 0.3 * Math.sin((4 * Math.PI * hz * i) / rate));
    near(api.pitchOf([s, s], rate), 69 + 12 * Math.log2(hz / 440), 0.15, hz + " Hz");
  }
  let seed = 1;
  const noise = Float32Array.from({ length: 48000 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5);
  assert.equal(api.pitchOf([noise, noise], rate), undefined, "noise has no note");

  // --- MIDI ---
  const take = {
    id: "abcd", name: "Prøve", when: 5, seconds: 20, tracks: ["Lead", "Kit", "Quiet"],
    tempo: [{ b: 0.5, s: 0, cps: 0.5 }, { b: 3, s: 5, cps: 0.625 }],
    notes: [
      { b: 1, long: 0.25, note: 60, force: 0.8, track: 0, by: "code" },
      { b: 1, long: 0.5, note: 64, force: 0.4, track: 0, by: "hand", node: "n1", key: 64, row: 0 },
      { b: 1, long: 0.5, note: 67, force: 0.4, track: 0, by: "code" },
      // The same key again before it was let go, and then a rest of two bars.
      { b: 1.125, long: 0.25, note: 60, force: 0.6, track: 0, by: "code" },
      { b: 4, long: 1 / 3, note: 72.2, force: 0.8, track: 0, by: "world" },
      ...[0, 0.25, 0.5, 0.75].map((b) => ({ b: 2 + b, long: 0.05, note: 36, force: 1, track: 1, by: "code", drum: true })),
      { b: 2, long: 0.05, note: 42, force: 0.3, track: 1, by: "code", drum: true },
    ],
    lanes: [], marks: [], falls: [], from: { song: 0, past: 0, playing: true, home: 0 },
  };
  const song = api.songOf(take),
    file = api.writeMidi(song),
    back = api.readMidi(file);
  assert.equal(back.name, "Prøve");
  assert.deepEqual(back.tracks.map((t) => t.name), ["Lead", "Kit"], "a track without notes is left out");
  assert.deepEqual(api.compared(song, back), { same: 10, missing: 0, extra: 0, says: [] });
  const lead = back.tracks[0].notes;
  assert.deepEqual(lead.filter((n) => n.tick === 3840).map((n) => n.note), [60, 64, 67], "a chord stays a chord");
  assert.equal(lead.find((n) => n.tick === 3840 && n.note === 60).long, 480, "cut where the same key comes again");
  assert.equal(lead.at(-1).tick, 4 * 3840, "the rest is kept");
  assert.equal(lead.at(-1).note, 72);
  assert.ok(back.tracks[1].notes.every((n) => n.channel === 9));
  near(back.tempo[0].bpm, 120, 0.01);
  near(back.tempo[1].bpm, 150, 0.01);
  assert.equal(back.tempo[1].tick, 3 * 3840);
  const other = structuredClone(back);
  other.tracks[0].notes[0].note = 61;
  assert.equal(api.compared(song, other).missing, 1, "the comparison sees a wrong note");
  // A file as other programs write it: running status, a note off as a strike of nothing, two tracks in one.
  const strange = new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, 0, 16, 0, 0x90, 60, 100, 48, 64, 90, 48, 60, 0, 0, 64, 0, 0, 255, 47]);
  const s = api.readMidi(strange);
  assert.deepEqual(s.tracks[0].notes.map((n) => [n.tick, n.long, n.note, n.force]), [[0, 96, 60, 100], [48, 48, 64, 90]]);
  assert.throws(() => api.readMidi(new Uint8Array(20)));
  assert.equal(api.drumOf("sbd"), 36);
  assert.equal(api.drumOf("RolandTR909_hh"), 42);
  assert.equal(api.drumOf("triangle"), undefined, "the wave and not the instrument");
  assert.equal(api.drumOf("piano"), undefined);
  assert.equal(api.noteName(60), "C4");

  // --- the log ---
  near(api.barAt(take, 6), 3.625, 1e-9);
  near(api.secondAt(take, 3.625), 6, 1e-9);
  const many = Array.from({ length: 400 }, (_, i) => [i / 100, 0.5 + 0.4 * Math.sin(i / 40)]),
    few = api.simplified(many);
  assert.ok(few.length < 40, few.length + " points");
  for (const [b, v] of many) near(api.valueAt({ points: few }, b), v, 0.0061);
  const lane = { to: "x", name: "x", of: "", points: [[1, 0.2], [2, 0.8]] },
    more = api.pointed(lane, 1.5, 2);
  assert.deepEqual(more.lane.points, [[1, 0.2], [1.5, 1], [2, 0.8]]);
  assert.deepEqual(api.movedPoint(more.lane, 1, 9, 0.4).points[1], [2, 0.4], "a point stops at its neighbour");
  assert.equal(api.withoutPoint(more.lane, 1).points.length, 2);
  const kept = api.keep({ ...take, lanes: [lane], falls: [{ b: 1, node: "w1", step: 3, force: 0.5, pan: 0.5 }], marks: [{ b: 2, kind: "scene", name: "Verse" }] }),
    [clean] = api.cleanedTakes(JSON.parse(JSON.stringify([kept]))),
    open = api.opened(clean);
  assert.equal(open.notes.length, take.notes.length);
  assert.equal(open.notes.find((n) => n.by === "hand").node, "n1");
  assert.deepEqual(open.lanes[0].points, lane.points);
  assert.equal(open.falls.length, 1);
  assert.equal(open.marks[0].name, "Verse");
  // Whatever is in the file, it is either a take or left out.
  for (const bad of [null, 3, "x", {}, [null, 4, {}, { data: "{" }, { data: "null" }, { data: '{"seconds":"a"}' }, { data: 5 }]]) assert.deepEqual(api.cleanedTakes(bad), []);
  const wild = { seconds: 1e99, tempo: [{ b: -1 }, { b: 0, s: 0, cps: Infinity }, null], tracks: [5, null], notes: [[1], null, [0, 1, 999, 7, 0, 9, 1, "<script>"], [0, 1, 60, 1, 88]], lanes: [{ to: 4 }, { to: "a", points: [[1, 9], ["x"], [0, -1]] }], marks: [{ b: 1, kind: "eval" }], falls: [{ b: 1, node: "../x" }], start: "boo", id: "../../x" };
  const [w] = api.cleanedTakes([{ data: JSON.stringify(wild) }], () => { throw Error("no"); }),
    wo = api.opened(w);
  assert.equal(wo.notes.length, 1);
  assert.equal(wo.notes[0].node, undefined);
  assert.equal(wo.notes[0].note, 127);
  assert.deepEqual(wo.lanes[0].points, [[0, 0], [1, 1]]);
  assert.equal(wo.marks.length + wo.falls.length, 0);
  assert.equal(wo.start, undefined);
  assert.ok(!wo.id.includes("/"));
  console.log("maths: WAV, MIDI and the log hold");
}

const api = await pure();
try {
  await part("stems", async () => {
    const page = await fresh();
    await play(page);
    await page.waitForTimeout(1500);
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.waitForTimeout(2500);
    // The volume of the mix and of a track move while it is recorded.
    for (const v of [40, 55, 90, 70]) (await page.getByLabel("Master volume").fill(String(v)), await page.waitForTimeout(250));
    await page.locator('.lane input[type="range"]').first().fill("30").catch(() => {});
    await page.waitForTimeout(1200);
    await rec(page);
    // One press and one more, and the WAV is there, as before.
    const wav = await download(page, () => page.locator('a.wav[title="Download last take"]').click());
    await halt(page);
    const quick = api.readWav(buffer(wav.data));
    assert.equal(quick.bits, 16);
    assert.ok(loudness(quick.channels[0]) > 0.01, "The WAV sounds");
    await takes(page);
    await out(page, "Stems");
    await page.locator(".stems button").first().waitFor();
    const names = await page.locator(".stems button").allInnerTexts();
    assert.deepEqual(names.map((n) => n.trim()), ["Kick", "Hats", "Bass", "Chords", "Arp"], "Every track, and nothing left over");
    const zip = await download(page, () => page.getByRole("button", { name: "Save all as a zip" }).click()),
      files = unzipSync(zip.data),
      list = Object.keys(files);
    assert.match(zip.name, /Midnight Drift - Take 1 - stems\.zip/);
    assert.ok(list.includes("Midnight Drift - Take 1 - 01 Kick.wav"), list.join());
    const sounds = Object.fromEntries(list.filter((n) => n.endsWith(".wav")).map((n) => [n, api.readWav(buffer(files[n]))])),
      master = sounds["Midnight Drift - Take 1 - 00 Master.wav"],
      stems = Object.entries(sounds).filter(([n]) => !n.includes("Master"));
    for (const [n, s] of stems) {
      assert.equal(s.rate, master.rate, n);
      assert.equal(s.channels[0].length, master.channels[0].length, n + " is as long as the master");
      assert.ok(loudness(s.channels[0]) > 1e-4, n + " sounds");
    }
    for (const c of [0, 1]) {
      const sum = new Float32Array(master.channels[c].length);
      for (const [, s] of stems) for (let i = 0; i < sum.length; i++) sum[i] += s.channels[c][i];
      const clear = sum.map((v) => Math.max(-1, Math.min(1, v))),
        off = apart(clear, master.channels[c]);
      assert.ok(off < 2e-3, "All of them together are the master, on the sample: " + off);
      assert.ok(apart(clear, master.channels[c], 1) > off * 5, "And one sample beside it they are not");
    }
    assert.match(new TextDecoder().decode(files["Read me.txt"]), /Reverb and delay belong to one track each/);
    // Before the effects: as long, from the same sample, and not the same sound.
    await page.getByLabel("Before effects").check();
    await page.locator(".stems button", { hasText: "Arp" }).waitFor();
    const dry = api.readWav(buffer((await download(page, () => page.locator(".stems button", { hasText: "Arp" }).click())).data)),
      wet = sounds["Midnight Drift - Take 1 - 05 Arp.wav"];
    assert.equal(dry.channels[0].length, wet.channels[0].length);
    assert.ok(loudness(dry.channels[0]) > 1e-3 && apart(dry.channels[0], wet.channels[0]) > 0.01, "Dry is another sound");
    // The first strong wave of a kick is at the same place in both, so they line up.
    const kick = api.readWav(buffer((await download(page, () => page.locator(".stems button", { hasText: "Kick" }).click())).data)).channels[0],
      heard = sounds["Midnight Drift - Take 1 - 01 Kick.wav"].channels[0],
      window_ = kick.slice(0, master.rate * 1.5),
      match = (by) => { let s = 0; for (let i = 100; i < window_.length - 100; i++) s += window_[i] * heard[i + by]; return s; },
      best = Array.from({ length: 81 }, (_, i) => i - 40).reduce((a, k) => (match(k) > match(a) ? k : a), 0);
    assert.equal(best, 0, "Dry and processed begin together");
    await page.context().close();
  });
  await part("room", async () => {
    // With a room on, every track goes another way, and what they share has a file of its own.
    const page = await fresh();
    await page.getByRole("button", { name: "Space", exact: true }).click();
    const on = page.locator("button.go", { hasText: "Turn the room on" });
    await on.click();
    await play(page);
    await page.waitForTimeout(1500);
    await rec(page);
    await page.waitForTimeout(3500);
    await rec(page);
    await halt(page);
    await takes(page);
    await out(page, "Stems");
    await page.locator(".stems button").first().waitFor();
    const zip = await download(page, () => page.getByRole("button", { name: "Save all as a zip" }).click()),
      files = Object.entries(unzipSync(zip.data)).filter(([n]) => n.endsWith(".wav")).map(([n, d]) => [n, api.readWav(buffer(d))]),
      master = files.find(([n]) => n.includes("Master"))[1],
      stems = files.filter(([n]) => !n.includes("Master"));
    assert.ok(stems.some(([n, s]) => n.includes("Room") && loudness(s.channels[0]) > 1e-4), "The room is heard in its own file: " + stems.map(([n]) => n));
    assert.ok(!stems.some(([n]) => n.includes("Everything else")), "Nothing is left over");
    for (const c of [0, 1]) {
      const sum = new Float32Array(master.channels[c].length);
      for (const [, s] of stems) for (let i = 0; i < sum.length; i++) sum[i] += s.channels[c][i];
      const off = apart(sum.map((v) => Math.max(-1, Math.min(1, v))), master.channels[c]);
      assert.ok(off < 3e-3, "Still the master when it is put together: " + off);
    }
    await page.context().close();
  });
} finally {
  await b?.close();
}
assert.deepEqual(failures, [], "No errors on the page");
