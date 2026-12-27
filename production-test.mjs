// Takes: a performance recorded once, and everything that is made of it.
// node production-test.mjs [parts] [--webkit]. The part "maths" needs no browser.
// Parts can be named, so that they can run beside each other: maths stems room log edit kept onset pause look sound film frames broken drift (mp4 or codecs)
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
    stdin: { contents: ["wav", "midi", "log", "mp4"].map((f) => `export * from "./src/lib/takes/${f}.ts"`).join("\n"), resolveDir: process.cwd() },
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
/** Cutting out a sound, without the studio around it. */
async function cutting() {
  const stand = { "../engine": "export const ctx = {};", "../own.svelte": 'export const adopt = async (f) => "own_" + f.name.replace(/\\W.*/, "").toLowerCase();', "@strudel/web": "export const getSampleBuffer = 0, soundMap = { get: () => ({}) };" };
  const out = await build({
    stdin: { contents: 'export * from "./src/lib/takes/resample.ts"', resolveDir: process.cwd() },
    bundle: true, format: "esm", write: false, platform: "node", alias: { $lib: resolve("src/lib") }, logLevel: "silent",
    plugins: [{ name: "stand", setup(b) {
      b.onResolve({ filter: /engine$|own\.svelte$|^@strudel\/web$/ }, (a) => (a.path in stand ? { path: a.path, namespace: "stand" } : undefined));
      b.onLoad({ filter: /.*/, namespace: "stand" }, (a) => ({ contents: stand[a.path] }));
    } }],
  });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
}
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
/** A piece with a panel, a room and scenes. */
async function garden(before) {
  const page = await fresh(undefined, undefined, before);
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator("button", { hasText: "Night Garden" }).first().click();
  await page.locator('[data-module="mixer"]').waitFor({ state: "attached" });
  await page.locator(".workspaces button", { hasText: "Panel" }).click();
  await page.locator('[data-label="Walk"]').waitFor();
  await page.waitForTimeout(600);
  return page;
}
const spot = async (page, label, x = 0.5, y = 0.5) => {
  const k = await page.locator(`[data-label="${label}"]`).boundingBox();
  return [k.x + k.width * x, k.y + k.height * y];
};
/** Something of everything: a control that moves, notes by hand, another speed, a scene and a glide. */
async function perform(page) {
  const { mouse } = page;
  await mouse.move(...(await spot(page, "Walk", 0.3, 0.4)));
  await mouse.down();
  for (let i = 0; i <= 12; i++) (await mouse.move(...(await spot(page, "Walk", 0.3 + 0.03 * i, 0.4 + 0.02 * i))), await page.waitForTimeout(60));
  await mouse.up();
  for (const y of [0.3, 0.6]) {
    await mouse.move(...(await spot(page, "Bass", 0.5, y)));
    await mouse.down();
    await page.waitForTimeout(450);
    await mouse.up();
    await page.waitForTimeout(250);
  }
  // The scene comes in with a bar of its own, and the glide goes back by hand.
  await page.locator('[data-label="Scenes"], .place').locator("button", { hasText: "Dawn" }).first().click();
  await page.waitForTimeout(5200);
  const [x, y] = await spot(page, "Dusk → Dawn", 0.02, 0.5),
    [z] = await spot(page, "Dusk → Dawn", 0.99, 0.5);
  await mouse.move(x, y);
  await mouse.down();
  for (let i = 1; i <= 25; i++) (await mouse.move(x + ((z - x) * i) / 25, y), await page.waitForTimeout(70));
  await mouse.up();
  await page.waitForTimeout(500);
  await page.getByLabel("BPM").fill("84");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  await mouse.move(...(await spot(page, "Dust", 0.5, 0.5)));
  await mouse.down();
  await page.waitForTimeout(300);
  await mouse.up();
  await page.waitForTimeout(400);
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
  // What some browsers wrap around the two bytes that a decoder needs is taken away.
  assert.deepEqual([...api.bare(Uint8Array.from(Buffer.from("038080802200000004808080144014001800000000000000000005808080021190068080800102", "hex")))], [0x11, 0x90]);
  assert.deepEqual([...api.bare(new Uint8Array([0x11, 0x90]))], [0x11, 0x90]);
  // Whoever wants to hear of a new sound is told, and one who fails does not lose it.
  {
    const c = await cutting(),
      tape = api.tape(),
      side = new Int16Array(48000).map((_, i) => Math.sin((2 * Math.PI * 220 * i) / 48000) * 8000);
    tape.add({ frames: 48000, peak: 1, mono: true, data: side.buffer });
    const heard = [];
    c.onKeep.add(() => { throw Error("somebody else"); });
    c.onKeep.add((k) => heard.push(k));
    const k = await c.keepSound([{ tape, from: 0, to: tape.frames }], 48000, { from: 4800, to: 28800, loop: [9600, 24000], root: 57, level: true, name: "Bell" }, { take: "Take 1", tracks: ["Bell"], bars: [0, 1] });
    assert.equal(heard[0], k);
    assert.equal(k.file.name, "Bell.wav");
    near(k.loop[0], 0.2, 1e-6), near(k.loop[1], 0.8, 1e-6), near(k.seconds, 0.5, 1e-6);
    assert.equal(k.voice.a.wave, "recorded");
    const made = api.readWav(await k.file.arrayBuffer());
    assert.equal(made.channels[0].length, 24000);
    near(api.pitchOf(made.channels, 48000), 57, 0.05, "it is the sound that was cut out");
    near(api.topOf(made.channels), 0.95, 0.03, "as loud as it can be");
  }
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
  await part("log", async () => {
    // A whole performance, written down on the timeline, played again, and the same once more.
    const page = await garden();
    await page.getByLabel("BPM").fill("120");
    await page.keyboard.press("Enter");
    await play(page);
    await until(async () => (await cycle(page)) >= 4, "Three bars have gone", 15000);
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.waitForTimeout(700);
    await perform(page);
    await rec(page);
    const one = await lastTake(page);
    await halt(page);
    assert.ok(one.from.playing && one.from.past >= 3, "It began in the middle of the piece");
    const kinds = one.marks.map((m) => m.kind + "/" + m.name + (m.glide ? "/glide" : ""));
    assert.ok(kinds.includes("scene/Dawn") && kinds.includes("scene/Dusk/glide"), "A scene and a glide: " + kinds);
    assert.ok(Number.isInteger(one.marks.find((m) => m.kind === "scene" && !m.glide).b), "The scene is on the bar line");
    assert.deepEqual(one.tempo.map((t) => Math.round(t.cps * 240)), [120, 84], "The speed changed once");
    const hand = one.notes.filter((n) => n[5] === 1);
    assert.equal(hand.length, 5, "Two notes by one finger and three by another");
    assert.ok(one.lanes.some((l) => l.to === "glide") && one.lanes.some((l) => l.to === "space/walk/x") && one.lanes.some((l) => /\/m_1$/.test(l.to)), "The movements are there");
    assert.ok(one.notes.filter((n) => n[5] === 0).length > 40, "And the notes that the piece made itself");

    await takes(page);
    await page.getByRole("button", { name: "Replay and record" }).click();
    await page.getByRole("button", { name: "Stop replay" }).waitFor();
    await page.getByRole("button", { name: "Stop replay" }).waitFor({ state: "detached", timeout: 40000 });
    const two = await lastTake(page, 2);
    assert.equal(await page.locator(".note", { hasText: "Not here" }).count(), 0, "Everything it moved is still here");
    const ONE = { ...one, lanes: one.lanes }, TWO = two,
      // The second one begins at a bar line, and the first one somewhere in that bar.
      from = one.tempo[0].b + 0.05,
      // It was started from standing still, so its first bar is the one where Play is.
      on = two.marks.find((m) => m.kind === "play").b,
      till = Math.min(api.endOf(one), api.endOf(two) - on) - 0.05;
    const slack = process.env.CI ? 15 : 4;
    for (const l of ONE.lanes) {
      const other = TWO.lanes.find((k) => k.to === l.to);
      assert.ok(other, l.name + " moved again");
      let off = 0;
      // As far apart as they are when either may be 0.03 bars late. The borrowed computers of GitHub are later than that.
      for (let b = Math.max(from, l.points[0][0] + 0.03); b < till; b += 0.01) {
        const v = api.valueAt(l, b);
        off = Math.max(off, Math.min(...Array.from({ length: 2 * slack + 1 }, (_, i) => (i - slack) / 100).map((d) => Math.abs((l.to === "glide" && one.from.home !== two.from.home ? 1 - api.valueAt(other, b + on + d) : api.valueAt(other, b + on + d)) - v))));
      }
      assert.deepEqual(two.marks.filter((m) => m.kind === "scene").map((m) => m.name), one.marks.filter((m) => m.kind === "scene").map((m) => m.name));
      assert.ok(off < 0.06, `${l.name} went the same way at the same time: ${off}`);
    }
    const again = two.notes.filter((n) => n[5] === 1);
    assert.equal(again.length, hand.length, "The same notes by hand");
    hand.forEach((n, i) => (assert.equal(again[i][2], n[2]), near(again[i][0] - on, n[0], 0.02, "in time")));
    const code = (t, on) => new Set(t.notes.filter((n) => n[5] === 0 && n[0] - on > from && n[0] - on < till - 0.1).map((n) => [(n[0] - on).toFixed(3), n[2], t.tracks[n[4]]].join("/"))),
      [a, c] = [code(one, 0), code(two, on)],
      same = [...a].filter((k) => c.has(k)).length;
    assert.ok(same > a.size * 0.97 && Math.abs(a.size - c.size) < a.size * 0.05, `The piece played the same notes: ${same} of ${a.size}, and ${c.size}`);
    // What was open before can be put back.
    await page.getByRole("button", { name: "Put back" }).click();
    await page.getByRole("button", { name: "Put back" }).waitFor({ state: "detached" });
    // It is saved: after a reload the take is there, and its sound is not.
    await page.reload();
    await page.locator("button.totakes:enabled").waitFor({ timeout: 30000 });
    await takes(page);
    await until(async () => (await page.locator(".list [role=option]").count()) === 2, "Both takes are there");
    assert.equal(await page.getByText("only what was played").count(), 2);
    await page.context().close();
  });
  await part("edit", async () => {
    // A movement is bent by hand, undone, done again and played as it was bent. The notes go out as MIDI and are compared.
    const page = await garden();
    await play(page);
    await page.waitForTimeout(900);
    await rec(page);
    await page.waitForTimeout(500);
    const { mouse } = page;
    await mouse.move(...(await spot(page, "Room", 0.5, 0.8)));
    await mouse.down();
    for (let i = 0; i <= 10; i++) (await mouse.move(...(await spot(page, "Room", 0.5, 0.8 - 0.05 * i))), await page.waitForTimeout(50));
    await mouse.up();
    await page.waitForTimeout(3000);
    await rec(page);
    const one = await lastTake(page);
    await halt(page);
    await takes(page);
    const lane = page.locator('.lane[data-lane="space/room/amount"]');
    await lane.locator("button.name").click();
    const line = lane.locator("[role=application]"),
      box = await line.boundingBox(),
      was = one.lanes.find((l) => l.to === "space/room/amount").points;
    // The far end has nothing yet. A tap there makes a point, and it can be dragged down.
    await mouse.move(box.x + box.width * 0.8, box.y + 30);
    await mouse.down();
    await mouse.move(box.x + box.width * 0.8, box.y + box.height - 9, { steps: 5 });
    await mouse.up();
    const lanes = async () => JSON.parse((await stored(page)).takes.at(-1).data).lanes.find((l) => l.to === "space/room/amount").points;
    await until(async () => (await lanes()).length === was.length + 1, "A point more");
    const low = (await lanes()).at(-1);
    assert.ok(low[1] < 0.03, "It was dragged to the bottom: " + low);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await until(async () => (await lanes()).length === was.length, "Undone");
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await until(async () => (await lanes()).length === was.length + 1, "And there again");
    // By keys: the point is moved and raised, one is added and one taken away.
    await line.focus();
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowUp");
    await until(async () => Math.abs((await lanes()).at(-1)[1] - low[1] - 0.05) < 0.002, "Raised");
    await page.keyboard.press("Enter");
    await until(async () => (await lanes()).length === was.length + 2, "Added by a key");
    await page.keyboard.press("Delete");
    await until(async () => (await lanes()).length === was.length + 1, "Taken away by a key");
    // Played again, the room does what the line says now, and not what the hand did.
    await page.getByRole("button", { name: "Replay", exact: true }).click();
    await page.getByRole("button", { name: "Stop replay" }).waitFor();
    await page.getByRole("button", { name: "Stop replay" }).waitFor({ state: "detached", timeout: 30000 });
    near((await stored(page)).space.room.amount, (await lanes()).at(-1)[1], 0.03, "The bent line was played");

    await out(page, "MIDI");
    const mid = await download(page, () => page.getByRole("button", { name: "Save MIDI" }).click()),
      song = api.readMidi(mid.data),
      played = api.songOf(api.opened((await stored(page)).takes.at(-1)));
    assert.match(mid.name, /Night Garden - Take 1\.mid/);
    assert.ok(song.tracks.length >= 2 && song.tracks.every((t) => t.notes.length));
    assert.deepEqual(api.compared(played, song).says, []);
    await page.locator('.file input[type="file"]').setInputFiles({ name: "a.mid", mimeType: "audio/midi", buffer: mid.data });
    await page.getByText(/All \d+ notes are the same/).waitFor();
    song.tracks[0].notes.pop();
    await page.locator('.file input[type="file"]').setInputFiles({ name: "b.mid", mimeType: "audio/midi", buffer: Buffer.from(api.writeMidi(song)) });
    await page.getByText(/1 missing/).waitFor();
    await page.context().close();
  });

  await part("kept", async () => {
    // A controller turns a volume, a keyboard plays, a track is muted. It is in the log, and it comes along in a file.
    const page = await fresh(undefined, undefined, () => {
      const input = { name: "Keys", state: "connected" };
      navigator.requestMIDIAccess = async () => ({ inputs: new Map([["a", input]]) });
      window.send = (...data) => input.onmidimessage({ data: new Uint8Array(data) });
    });
    const tab = (name) => page.locator(".tabs button", { hasText: name }).click();
    await tab("MIDI");
    await page.getByRole("button", { name: "Connect MIDI" }).click();
    await page.getByLabel("Knob or fader turns").selectOption({ label: "Hats volume" });
    await page.getByRole("button", { name: "Connect a knob" }).click();
    await page.evaluate(() => send(176, 20, 100));
    await tab("Code");
    await play(page);
    await page.waitForTimeout(1000);
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.waitForTimeout(600);
    for (let v = 100; v >= 40; v -= 5) (await page.evaluate((v) => send(176, 20, v), v), await page.waitForTimeout(40));
    await page.evaluate(() => (send(144, 64, 100), send(144, 67, 60)));
    await page.waitForTimeout(500);
    await page.locator('button[title="Mute Bass"]').click();
    await page.waitForTimeout(700);
    await rec(page);
    const take = await lastTake(page),
      names = take.lanes.map((l) => l.name + " of " + l.of);
    await halt(page);
    const hats = take.lanes.find((l) => /hats/i.test(l.name + l.of)),
      mute = take.lanes.find((l) => /^mute\//.test(l.to));
    assert.ok(hats && hats.points.length > 1, "The controller: " + names);
    assert.ok(mute?.step && mute.points.at(-1)[1] === 1, "The mute: " + names);
    const keys = take.notes.filter((n) => n[5] === 1).map((n) => n[2]).sort();
    assert.deepEqual(keys, [64, 67], "The two keys at once");
    // Replayed, the bass is muted again.
    await page.locator('button[title="Mute Bass"]').click();
    await takes(page);
    await page.getByRole("button", { name: "Replay", exact: true }).click();
    await page.getByRole("button", { name: "Stop replay" }).waitFor();
    await page.getByRole("button", { name: "Stop replay" }).waitFor({ state: "detached", timeout: 30000 });
    await until(async () => Object.values((await stored(page)).mix).filter((m) => m.mute).length === 1, "The bass is muted by the replay");
    // As a file, to somebody else, who has the take and not its sound.
    await page.locator("button", { hasText: "Export" }).first().click();
    const file = await download(page, () => page.locator(".menu button", { hasText: "Project (.json)" }).click());
    await page.context().close();
    const other = await fresh(),
      bring = async (buffer) => {
        await other.locator('input[type="file"][accept*=".strudel"]').setInputFiles({ name: "a.json", mimeType: "application/json", buffer });
        await other.getByRole("button", { name: "Open", exact: true }).click();
        await other.waitForTimeout(900);
      };
    await bring(file.data);
    await until(async () => (await stored(other)).takes?.length === 1, "The take came along");
    const there = await lastTake(other);
    assert.deepEqual([there.notes.length, there.lanes.length, there.tempo], [take.notes.length, take.lanes.length, take.tempo]);
    await other.locator("button.totakes:enabled").waitFor();
    await takes(other);
    await other.getByText("only what was played").waitFor();
    // An old project, and one with nonsense in it, open as before.
    const old = JSON.parse(file.data);
    for (const wrong of [undefined, 5, [null, 3, { id: 1 }, { data: "{" }]]) {
      await bring(Buffer.from(JSON.stringify({ ...old, name: "Old", takes: wrong })));
      await other.locator("button.project", { hasText: "Old" }).waitFor();
      await until(async () => (await stored(other)).name === "Old", "It opens");
      assert.ok(!(await stored(other)).takes?.length, "No take is made of nonsense");
    }
    await other.context().close();
  });
  await part("onset", async () => {
    // The log and the sound say the same: every kick in the log is where a kick is in the WAV.
    const page = await fresh();
    await page.getByLabel("BPM").fill("120");
    await page.keyboard.press("Enter");
    await play(page);
    await page.waitForTimeout(1300);
    await rec(page);
    await page.waitForTimeout(5000);
    await rec(page);
    const take = await lastTake(page);
    await halt(page);
    await takes(page);
    await out(page, "Stems");
    const s = api.readWav(buffer((await download(page, () => page.locator(".stems button", { hasText: "Kick" }).click())).data)),
      [l] = s.channels,
      top = l.reduce((a, v) => Math.max(a, Math.abs(v)), 0),
      hits = [];
    for (let i = 1; i < l.length; i++) if (Math.abs(l[i]) > top * 0.15 && i - (hits.last ?? -9e9) > s.rate * 0.3) hits.push(i / s.rate), (hits.last = i);
    const kicks = take.notes.filter((n) => take.tracks[n[4]] === "Kick").map((n) => api.secondAt(take, n[0]));
    assert.ok(kicks.length >= 9, kicks.length + " kicks");
    const late = kicks.map((k) => Math.min(...hits.map((h) => Math.abs(h - k))));
    assert.ok(late.filter((d) => d < 0.012).length >= kicks.length - 1, "In the log and in the sound at the same time: " + late.map((d) => d.toFixed(3)));
    assert.equal(take.notes.find((n) => take.tracks[n[4]] === "Kick")[2], 36, "A kick is a kick in MIDI too");
    await page.context().close();
  });
  await part("pause", async () => {
    // Pausing stops the clock and the take with it. It can be finished while it is paused, and what comes after is whole.
    const page = await fresh();
    await play(page);
    await page.waitForTimeout(1200);
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.waitForTimeout(2000);
    await page.locator("button.play").click();
    await page.waitForTimeout(2500);
    await rec(page);
    const take = await lastTake(page);
    assert.ok(take.seconds > 1.2 && take.seconds < 3.2, "Standing still is not recorded: " + take.seconds);
    const wav = api.readWav(buffer((await download(page, () => page.locator('a.wav[title="Download last take"]').click())).data));
    near(wav.channels[0].length / wav.rate, take.seconds, 0.001);
    await play(page);
    await rec(page);
    await page.waitForTimeout(1500);
    // Stop ends the take as well.
    await halt(page);
    assert.ok((await lastTake(page, 2)).seconds > 0.8, "Stop finishes it");
    await page.context().close();
  });
  await part("look", async () => {
    // At every size the way in is on the screen, and nothing sticks out.
    for (const [width, height] of [[1280, 820], [1180, 820], [744, 1133]]) {
      const page = await garden();
      await play(page);
      await rec(page);
      await page.locator("button.rec.recording").waitFor();
      await page.waitForTimeout(500);
      await perform(page);
      await rec(page);
      await lastTake(page);
      await halt(page);
      await page.setViewportSize({ width, height });
      await takes(page);
      for (const name of ["Stems", "MIDI", "Film", "New sound"]) {
        await out(page, name);
        await page.waitForTimeout(500);
        const wide = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll(".totakes, .outs button, .titles button, .side button, .panel_ button, .panel_ input")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 80))]);
        assert.ok(wide[0] <= wide[1] && wide.length === 2, `${name} fits at ${width}: ${wide}`);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}-${width}-${name.split(" ")[0]}${wk ? "-w" : ""}.png` });
      }
      await page.context().close();
    }
  });
  await part("sound", async () => {
    // A note that was played becomes an instrument. Its key is found, it goes round, and it sounds in the patch.
    const page = await garden(),
      { mouse } = page;
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.waitForTimeout(500);
    await mouse.move(...(await spot(page, "Bass", 0.5, 0.4)));
    await mouse.down();
    await page.waitForTimeout(3200);
    await mouse.up();
    await page.waitForTimeout(300);
    await rec(page);
    const take = await lastTake(page),
      [note] = take.notes.filter((n) => n[5] === 1);
    assert.ok(note, "The note is in the log, though the piece stands still");
    await takes(page);
    await out(page, "New sound");
    const lane = take.tracks[note[4]],
      begins = api.secondAt(take, note[0]);
    await page.locator(".panel_ fieldset label", { hasText: "Master" }).locator("input").uncheck().catch(() => {});
    await page.locator(".panel_ fieldset label", { hasText: lane }).locator("input").check();
    await page.getByLabel("Before or after effects").selectOption("dry");
    await page.getByLabel("Count in").selectOption("seconds");
    const box = (l) => page.locator(".cut label").filter({ hasText: l }).locator('input[type="number"]');
    await box(/^to/).first().fill((begins + 2.6).toFixed(2)), await page.keyboard.press("Enter");
    await box(/^From/).first().fill((begins + 0.4).toFixed(2)), await page.keyboard.press("Enter");
    await page.getByLabel("Loop while a key is held").check();
    await page.getByRole("button", { name: "Find the key" }).click();
    await page.getByText(/It sounds like/).waitFor();
    const key = +(await page.getByLabel("Key that plays it as it is").inputValue());
    assert.equal(key, Math.round(note[2]), "The key that was played is found");
    await page.locator(".cut").getByLabel("Name").fill("Pond");
    // Listening is not recorded: a take of it is silent, and it stops when a take begins.
    await page.getByRole("button", { name: "Listen" }).click();
    await page.locator(".cut").getByRole("button", { name: "Stop" }).waitFor();
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    assert.ok(await page.getByRole("button", { name: "Listen" }).isDisabled(), "Nothing else is played while a take is recorded");
    await page.waitForTimeout(1500);
    await rec(page);
    await lastTake(page, 2);
    const quiet = api.readWav(buffer((await download(page, () => page.locator('a.wav[title="Download last take"]').click())).data));
    assert.ok(loudness(quiet.channels[0]) < 1e-3, "No monitoring in the take: " + loudness(quiet.channels[0]));
    // Back to the first take, and into the patch.
    await page.locator(".list [role=option]", { hasText: "Take 1" }).click();
    if (!(await page.locator(".cut").count())) await out(page, "New sound");
    await page.locator(".panel_ fieldset label", { hasText: lane }).locator("input").check();
    await page.getByLabel("Before or after effects").selectOption("dry");
    await page.getByLabel("Count in").selectOption("seconds");
    await box(/^to/).first().fill((begins + 2.6).toFixed(2)), await page.keyboard.press("Enter");
    await box(/^From/).first().fill((begins + 0.4).toFixed(2)), await page.keyboard.press("Enter");
    if (!(await page.getByLabel("Loop while a key is held").isChecked())) await page.getByLabel("Loop while a key is held").check();
    await page.getByRole("button", { name: "Find the key" }).click();
    await page.getByText(/It sounds like/).waitFor();
    await page.locator(".cut").getByLabel("Name").fill("Pond");
    await page.getByRole("button", { name: "Play it in Patch" }).click();
    await page.getByLabel("Name of the instrument").waitFor();
    assert.equal(await page.getByLabel("Name of the instrument").inputValue(), "Pond");
    assert.equal(await page.getByLabel("Wave of source A").inputValue(), "recorded");
    // A key on its keyboard is held for longer than the piece is, and it is in tune.
    await page.waitForTimeout(1200);
    await rec(page);
    await page.locator("button.rec.recording").waitFor();
    await page.keyboard.down("a");
    await page.waitForTimeout(5500);
    await page.keyboard.up("a");
    await page.waitForTimeout(300);
    await rec(page);
    await lastTake(page, 3);
    const wav = api.readWav(buffer((await download(page, () => page.locator('a.wav[title="Download last take"]').click())).data)),
      r = wav.rate,
      part_ = (a, e) => wav.channels.map((c) => c.slice(a * r, e * r));
    assert.ok(loudness(wav.channels[0], r * 1, r * 2) > 1e-3, "It sounds");
    assert.ok(loudness(wav.channels[0], Math.round(r * 4.3), Math.round(r * 5.2)) > loudness(wav.channels[0], r * 1, r * 2) * 0.3, "And goes on after the piece is over");
    const pitch = api.pitchOf(part_(1, 2), r),
      off = ((pitch % 12) + 18) % 12 - 6;
    assert.ok(Math.abs(off) < 0.25, "The C key plays a C: " + pitch);
    const p = await stored(page);
    assert.ok(/own_/.test(JSON.stringify(p.patch.nodes.at(-1).values)), "It is in the patch that is saved");
    // And in the library, with where it came from.
    await page.getByTitle("Library", { exact: true }).click();
    await page.locator(".stock").getByText("Pond", { exact: true }).first().waitFor();
    await page.context().close();
  });

  // --- the film: a click and a flash every two seconds, from the same clock ---
  const marks = () => {
    const plain = AudioNode.prototype.connect,
      draw = CanvasRenderingContext2D.prototype.drawImage,
      done = new WeakSet();
    let clock;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && this instanceof GainNode && this.context instanceof AudioContext && !done.has(this)) {
        done.add(this);
        clock = this.context;
        const r = clock.sampleRate,
          buffer = clock.createBuffer(1, r * 2, r),
          d = buffer.getChannelData(0),
          s = clock.createBufferSource(),
          at = Math.ceil(clock.currentTime / 2 + 0.05) * 2;
        for (let i = 0; i < r * 0.03; i++) d[i] = 0.9 * Math.cos((2 * Math.PI * 2000 * i) / r);
        s.buffer = buffer;
        s.loop = true;
        plain.call(s, this);
        s.start(at);
      }
      return plain.call(this, to, ...rest);
    };
    CanvasRenderingContext2D.prototype.drawImage = function (...a) {
      draw.apply(this, a);
      const c = this.canvas;
      if (!clock || c.isConnected || !(c.width === 1280 || c.width === 1920) || a[0] instanceof HTMLVideoElement) return;
      const was = [this.globalAlpha, this.fillStyle];
      this.globalAlpha = 1;
      this.fillStyle = clock.currentTime % 2 < 0.5 ? "#fff" : "#000";
      this.fillRect(0, 0, c.width, c.height);
      [this.globalAlpha, this.fillStyle] = was;
    };
  };
  const filmed = async (page, seconds) => {
      const button = page.locator("button.film");
      await button.click();
      await page.locator("button.film.chosen").waitFor();
      await page.waitForTimeout(seconds * 1000);
      if (await page.locator("button.film.chosen").count()) await button.click();
      const link = page.locator(".analyzer-head a.wav");
      await link.waitFor({ timeout: 60000 });
      return link;
    },
    /** How long after its click every flash comes, at the beginning and at the end. */
    measured = (link) =>
      link.evaluate(async (a) => {
        const bytes = await (await fetch(a.href)).arrayBuffer(),
          size = bytes.byteLength,
          sound = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes),
          d = sound.getChannelData(0),
          clicks = [];
        for (let i = 0, last = -1e9; i < d.length; i++) if (Math.abs(d[i]) > 0.25) (i - last > 48000 && clicks.push(i / 48000), (last = i));
        const v = document.createElement("video");
        v.muted = true;
        v.playsInline = true;
        v.style.cssText = "position:fixed;left:0;top:0;width:64px;height:36px;z-index:9999";
        document.body.append(v);
        v.src = a.href;
        await new Promise((done, fail) => ((v.onloadeddata = done), (v.onerror = () => fail(Error("the film does not open: " + v.error?.message)))));
        const c = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d", { willReadFrequently: true });
        const look = async (from, long) => {
          const flashes = [];
          if (from) await new Promise((r) => ((v.onseeked = r), (v.currentTime = from)));
          let was;
          await v.play();
          await new Promise((done) => {
            const out = setTimeout(done, long * 1000 + 3000),
              each = (_, m) => {
                c.drawImage(v, 0, 0, 8, 8);
                const light = c.getImageData(4, 4, 1, 1).data[0] > 128;
                if (was === false && light) flashes.push(m.mediaTime);
                was = light;
                if (m.mediaTime > from + long || v.ended) (clearTimeout(out), done());
                else v.requestVideoFrameCallback(each);
              };
            v.onended = done;
            v.requestVideoFrameCallback(each);
          });
          v.pause();
          // WebKit takes what comes before the sound away twice when it only reads a file, and not when it plays it.
          const gone = v.duration - sound.duration,
            late = Math.abs(gone - 2112 / 48000) < 0.004 ? gone : 0;
          return flashes.map((f) => f - late).map((f) => clicks.reduce((m, k) => (Math.abs(f - k) < Math.abs(m) ? f - k : m), 9));
        };
        const long = Number.isFinite(v.duration) ? v.duration : sound.duration,
          start = await look(0, Math.min(6, long - 0.3)),
          end = long > 20 ? await look(long - 7, 6.5) : undefined;
        const got = { size: [v.videoWidth, v.videoHeight], bytes: size, video: v.duration, sound: sound.duration, clicks: clicks.length, start, end };
        v.remove();
        return got;
      });
  const mean = (l) => l.reduce((n, v) => n + v, 0) / l.length,
    middle = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  /** Seconds between picture and sound that are let through. The borrowed computers of GitHub have no
   *  graphics card and paint each picture later, 0.08 to 0.12, so there it only tells whether they drift apart. */
  const inStep = process.env.CI ? 0.15 : 0.08;
  const wish = (way) => `localStorage.setItem("phase-takes", '{"apart":false,"way":"${way}"}');(${marks})()`;
  /** Playing and stopped again, so that the sound is on its way and nothing but the clicks is heard. */
  const silent = async (before) => {
    const page = await fresh(undefined, undefined, before);
    await play(page);
    await page.waitForTimeout(800);
    await halt(page);
    await page.waitForTimeout(1200);
    return page;
  };
  await part("film", async () => {
    // Every way that makes a film file here: it opens, and the picture and the sound are together.
    for (const way of only.filter((a) => a in { webm: 1, mp4: 1, codecs: 1 }).concat(only.some((a) => a in { webm: 1, mp4: 1, codecs: 1 }) ? [] : ["mp4", "codecs", "webm"])) {
      const page = await silent(wish(way)),
        link = await filmed(page, 7),
        name = await link.getAttribute("download");
      const got = await measured(link);
      console.log(way, JSON.stringify(got));
      assert.match(name, way === "webm" ? /\.webm$/ : /\.mp4$/);
      assert.deepEqual(got.size, [1280, 720]);
      assert.ok(got.start.length >= 2, "The flashes are seen");
      assert.ok(Math.abs(mean(got.start)) < inStep, way + ": picture and sound are together: " + got.start);
      await page.context().close();
    }
  });
  await part("frames", async () => {
    // Without a recorder and without encoders: pictures and a WAV, and the film can be called off while it is packed.
    const bare = `delete window.MediaRecorder;delete window.VideoEncoder;delete window.AudioEncoder;${wish("")}`;
    const page = await silent(bare),
      link = await filmed(page, 6),
      zip = unzipSync((await download(page, () => link.click())).data),
      names = Object.keys(zip).filter((n) => n.endsWith(".jpg")).sort(),
      wav = api.readWav(buffer(zip["Sound.wav"])),
      long = wav.channels[0].length / wav.rate;
    assert.ok(Math.abs(names.length / 24 - long) < 0.05, `${names.length} pictures for ${long} seconds`);
    const clicks = [];
    wav.channels[0].forEach((v, i) => Math.abs(v) > 0.25 && (!clicks.length || i / wav.rate - clicks.at(-1) > 1) && clicks.push(i / wav.rate));
    const lights = await page.evaluate(async (list) => {
      const c = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d");
      const out = [];
      for (const b of list) {
        const i = new Image();
        i.src = "data:image/jpeg;base64," + b;
        await i.decode();
        c.drawImage(i, 0, 0, 8, 8);
        out.push(c.getImageData(4, 4, 1, 1).data[0] > 128);
      }
      return out;
    }, names.map((n) => Buffer.from(zip[n]).toString("base64")));
    const flashes = lights.flatMap((l, i) => (i && l && !lights[i - 1] ? [i / 24] : [])),
      off = flashes.map((f) => clicks.reduce((m, k) => (Math.abs(f - k) < Math.abs(m) ? f - k : m), 9));
    console.log("frames", JSON.stringify(off));
    assert.ok(off.length >= 2 && off.every((d) => Math.abs(d) < 0.1), "Pictures and sound are together: " + off);
    assert.match(new TextDecoder().decode(zip["Read me.txt"]), /ffmpeg/);
    await page.context().close();
  });
  await part("broken", async () => {
    // The encoder gives up in the middle. What there was is kept, somebody is told, and the next one goes another way.
    const dies = {
      mp4: `{const s=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...a){s.apply(this,a);setTimeout(()=>this.state!=="inactive"&&this.stop(),3500)}}`,
      codecs: `{const V=VideoEncoder;let n=0;window.VideoEncoder=class extends V{constructor(i){super(i);this.i=i}encode(...a){super.encode(...a);if(++n===60)super.flush().then(()=>{this.close();this.i.error(new DOMException("out of memory"))})}}}`,
    };
    for (const way of ["mp4", "codecs"]) {
      const page = await silent(dies[way] + wish(way)),
        link = await filmed(page, 6),
        got = await measured(link);
      console.log("broken", way, JSON.stringify(got));
      assert.ok(got.video > 1 && got.video < 5, "The first part is kept: " + got.video);
      assert.ok(got.start.length && Math.abs(mean(got.start)) < inStep + 0.02, "And in time");
      const take = await lastTake(page);
      assert.ok(take.seconds > 1, "The sound and the log of the take are kept as well");
      await takes(page);
      await page.locator(".note", { hasText: "ended early" }).waitFor();
      await out(page, "Film");
      assert.ok(!/^MP4H/.test((await page.locator(".ways label").nth(1).innerText()).replace(/\s/g, "")) || way !== "mp4", "Another way comes first now");
      await page.context().close();
    }
    // Called off while it is put together: no film, and the take is there.
    const page = await silent(wish("frames"));
    await page.locator("button.film").click();
    await page.locator("button.film.chosen").waitFor();
    await page.waitForTimeout(9000);
    await takes(page);
    await page.locator("button.rec").click();
    // At once: on a quick computer it is soon done.
    await page.locator(".job button", { hasText: "Cancel" }).dispatchEvent("click");
    await lastTake(page);
    await page.locator(".job").waitFor({ state: "detached" });
    await out(page, "Film");
    await page.getByText("There is no film of this take").waitFor();
    await page.context().close();
  });
  await part("drift", async () => {
    // More than a minute: the flash is as far from its click at the end as at the beginning.
    for (const way of only.filter((a) => a in { mp4: 1, codecs: 1 }).concat(only.some((a) => a in { mp4: 1, codecs: 1 }) ? [] : ["mp4", "codecs"])) {
      const page = await silent(wish(way)),
        got = await measured(await filmed(page, 66)),
        drift = middle(got.end) - middle(got.start);
      console.log("drift", way, JSON.stringify({ ...got, drift }));
      assert.ok(got.start.length >= 2 && got.end.length >= 2, "Flashes at both ends");
      assert.ok(got.video > 65 && Math.abs(got.video - got.sound) < 0.15, `As long as each other: ${got.video} and ${got.sound}`);
      assert.ok(Math.abs(drift) < 0.035, "No more than about a picture of drift: " + drift);
      await page.context().close();
    }
  });
} finally {
  await b?.close();
}
assert.deepEqual(failures, [], "No errors on the page");
