// Hum in a browser: somebody sings, a band comes in, and it is kept or thrown away.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { hum, mouth, standIn, wav } from "./hum-sound.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
const TUNE = [[57, 4], [60, 2], [64, 2], [62, 4], [60, 4], [59, 4], [57, 2], [59, 2], [60, 4], [57, 8]], song = () => hum(TUNE, { bpm: 132 });
const open = async ({ sound, size = { width: 1280, height: 800 } } = {}) => {
  const c = await b.newContext({ viewport: size, serviceWorkers: "block" }), page = await c.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(e.message));
  if (sound) await standIn(page, sound);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  return { page, errors, done: async () => (assert.deepEqual(errors, []), c.close()) };
};
const go = (page) => page.locator(".transport").getByRole("button", { name: "Hum", exact: true }).click(), dialog = (page) => page.getByRole("dialog", { name: "Hum", exact: true });
const key = (page, name) => dialog(page).getByRole("button", { name, exact: true });
const name = (page) => page.locator(".project strong").textContent();
/** The sounds of one's own that are kept in this browser. */
const kept = (page) => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-sounds"); q.onsuccess = () => (ok(Object.keys(q.result ?? {}).sort()), r.result.close()); }; }));
const plays = (page) => page.locator('.play[title="Pause"]').waitFor({ state: "attached" });
const sings = async (page, what, seconds) => {
  await key(page, what).click();
  await key(page, "Done").waitFor();
  assert.equal(await page.evaluate(() => window.mic.on), 1, "the microphone is on");
  await page.waitForTimeout(seconds * 1000);
  await key(page, "Done").click();
  await page.locator(".hum.band").waitFor();
  assert.equal(await page.evaluate(() => window.mic.on), 0, "the microphone is off again");
};
/** Sung, heard as what it was, kept, and still there the next time. */
const sing = async () => {
  const { page, done } = await open({ sound: song() });
  await go(page);
  await sings(page, "Hum a tune", 6);
  await plays(page);
  const want = await page.evaluate(() => window.mic.want.audio);
  assert.ok(want.echoCancellation === false && want.noiseSuppression === false, "nothing is taken out of the voice");
  assert.match(await page.locator(".facts").textContent(), /^10 notes/);
  assert.equal(await dialog(page).getByLabel("Key", { exact: true }).inputValue(), "A");
  assert.equal(await dialog(page).getByLabel("Scale", { exact: true }).inputValue(), "minor");
  assert.ok(Math.abs(parseInt(await page.locator(".bpm").textContent()) - 132) < 4, await page.locator(".bpm").textContent());
  // Every band can take over, and the music never stops for it.
  for (const s of ["Floor", "Neon", "Fog", "Back room", "Broken"]) {
    await page.locator(".bands button", { hasText: s }).click();
    await page.waitForFunction((s) => document.querySelector(".project strong").textContent === s + " in A minor", s);
    assert.equal(await page.locator(".error").count(), 0);
    await plays(page);
  }
  const lane = (name, there = true) => page.waitForFunction(([name, there]) => [...document.querySelectorAll(".lane .track b")].some((e) => e.textContent === name) === there, [name, there]);
  await key(page, "Melody").click();
  await lane("yourVoice", false);
  await key(page, "Music box").click();
  await lane("musicBox");
  await key(page, "Your voice").click();
  await lane("yourVoice"), await lane("musicBox", false);
  // Whatever it is turned into is heard, and only the last of them is kept.
  for (const m of ["As you sang", "Three of you", "Mouse", "Giant", "Robot", "In tune", "Mouse"]) {
    await key(page, m).click();
    await page.waitForFunction(() => !document.querySelector(".hum .big.first").disabled);
    assert.equal(await key(page, m).getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".error, .hum .trouble").count(), 0, m);
    await plays(page);
  }
  await key(page, "Keep it").click();
  await dialog(page).waitFor({ state: "detached" });
  await page.locator('.module[data-module="kept"]').first().waitFor();
  await page.waitForTimeout(1200);
  const left = await kept(page);
  assert.ok(left.length === 2 && left[0] === "own_hum_choir" && left[1].startsWith("own_hum_voice"), "only the last of the voices is kept: " + left);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  assert.equal(await name(page), "Broken in A minor");
  await page.locator(".play").first().click();
  await plays(page);
  assert.equal(await page.locator(".error").count(), 0);
  await done();
};
/** Only the melody is kept, and then nothing of the voice stays behind. */
const melody = async () => {
  const { page, done } = await open();
  await go(page);
  await key(page, "Try it with a made-up voice").click();
  await page.locator(".hum.band").waitFor();
  await page.locator(".bands button", { hasText: "Neon" }).click();
  await key(page, "Melody").click(), await key(page, "Flute").click();
  await page.waitForFunction(() => [...document.querySelectorAll(".lane .track b")].some((e) => e.textContent === "flute"));
  await page.waitForFunction(() => !document.querySelector(".hum .big.first").disabled);
  await key(page, "Keep it").click();
  await dialog(page).waitFor({ state: "detached" });
  await page.locator('.module[data-module="kept"]').first().waitFor();
  await page.waitForTimeout(400);
  assert.deepEqual(await kept(page), []);
  await plays(page);
  assert.equal(await page.locator(".error").count(), 0);
  await done();
};
/** A song of sixteen bars is taken whole, and seen a few bars at a time. */
const long = async () => {
  const { page, done } = await open(), verse = [[60, 4], [62, 4], [64, 4], [60, 4], [60, 4], [62, 4], [64, 4], [60, 4], [64, 4], [65, 4], [67, 8], [64, 4], [65, 4], [67, 8]];
  await go(page);
  await dialog(page).locator("input[type=file]").setInputFiles({ name: "song.wav", mimeType: "audio/wav", buffer: wav(hum([...verse, ...verse, ...verse, ...verse], { bpm: 126 })) });
  await page.locator(".hum.band").waitFor();
  await plays(page);
  assert.match(await page.locator(".facts").textContent(), /^56 notes · 16 bars/);
  for (const m of ["Mouse", "Giant", "Robot", "As you sang", "In tune"]) {
    await key(page, m).click();
    await page.waitForFunction(() => !document.querySelector(".hum .big.first").disabled);
  }
  assert.ok((await kept(page)).filter((n) => n.startsWith("own_hum_voice")).length <= 4, "not every way is kept");
  assert.equal(await page.locator(".error, .hum .trouble").count(), 0);
  await plays(page);
  await key(page, "Keep it").click();
  await dialog(page).waitFor({ state: "detached" });
  await page.locator('.module[data-module="chords"]').first().waitFor();
  assert.equal(await page.locator(".error").count(), 0);
  await done();
};
/** Thrown away: everything is as it was, and nothing is left of it. What an earlier song uses stays. */
const away = async () => {
  const { page, done } = await open(), was = await name(page);
  await go(page);
  await key(page, "Try it with a made-up voice").click();
  await page.locator(".hum.band").waitFor();
  await plays(page);
  assert.notEqual(await name(page), was);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Throw away", exact: true }).click();
  await dialog(page).waitFor({ state: "detached" });
  assert.equal(await name(page), was);
  await page.waitForTimeout(300);
  assert.deepEqual(await kept(page), []);
  // The same voice twice: the second is thrown away, and the first still has its sounds.
  for (const keep of [true, false]) {
    await go(page);
    await key(page, "Try it with a made-up voice").click();
    await page.locator(".hum.band").waitFor();
    await plays(page);
    if (keep) await key(page, "Keep it").click();
    else {
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Throw away", exact: true }).click();
    }
    await dialog(page).waitFor({ state: "detached" });
  }
  await page.waitForTimeout(300);
  assert.deepEqual(await kept(page), ["own_hum_choir", "own_hum_voice"]);
  await done();
};
/** A beat first, and a tune to it afterwards. */
const beat = async () => {
  const { page, done } = await open({ sound: mouth({ kick: "x.....x...x.....", snare: "....x.......x...", hat: "..x.....x.....x." }, { bpm: 110 }) });
  await go(page);
  await sings(page, "Beatbox a beat", 7.5);
  await plays(page);
  assert.ok(Math.abs(parseInt(await page.locator(".bpm").textContent()) - 110) < 3);
  assert.deepEqual(await kept(page), ["own_hum_hat", "own_hum_kick", "own_hum_snare"]);
  assert.ok((await page.locator(".lane .track b").allTextContents()).includes("yourBeat"));
  await dialog(page).locator("input[type=file]").setInputFiles({ name: "memo.wav", mimeType: "audio/wav", buffer: wav(mouth({ kick: "x..............." }, { bars: 1 })) });
  await page.getByRole("alert").filter({ hasText: /No beat was found/ }).waitFor();
  assert.ok(await page.locator(".hum.band").count(), "what was made before is still there");
  await key(page, "Keep it").click();
  await page.locator('.module[data-module="drums"]').waitFor();
  await done();
};
/** No microphone, no tune in it, and a file that is no sound: each says so in words, and there is a way on. */
const trouble = async () => {
  const { page, done } = await open({ sound: new Float32Array(48000 * 2) });
  await page.evaluate(() => { window.real = MediaDevices.prototype.getUserMedia; MediaDevices.prototype.getUserMedia = async () => { throw new DOMException("no", "NotAllowedError"); }; });
  await go(page);
  const says = (text) => page.getByRole("alert").filter({ hasText: text }).waitFor();
  await key(page, "Hum a tune").click();
  await says("was not allowed to use the microphone");
  await page.evaluate(() => (MediaDevices.prototype.getUserMedia = window.real));
  await key(page, "Hum a tune").click();
  await key(page, "Done").waitFor();
  await page.waitForTimeout(600);
  await key(page, "Done").click();
  await says("Nothing was heard");
  const give = (name, buffer) => dialog(page).locator("input[type=file]").setInputFiles({ name, mimeType: "audio/wav", buffer });
  await give("letter.wav", Buffer.from("Dear you"));
  await says("letter.wav is not a sound this browser can read");
  // Away from the microphone in the middle of it: it is turned off.
  await key(page, "Hum a tune").click();
  await key(page, "Done").waitFor();
  await page.keyboard.press("Escape");
  await key(page, "Hum a tune").waitFor();
  assert.equal(await page.evaluate(() => window.mic.on), 0);
  await give("memo.wav", wav(song()));
  await page.locator(".hum.band").waitFor();
  assert.match(await page.locator(".facts").textContent(), /^10 notes/);
  await done();
};
/** In a hand, on its side and on a desk: everything can be reached, and fingers find it. */
const small = async () => {
  const { page, done } = await open({ size: { width: 390, height: 780 } });
  await go(page);
  const fits = async (where) => {
    const out = await dialog(page).evaluate((d) => [...d.querySelectorAll("button, select, h1")].filter((e) => e.offsetWidth && !e.closest(".bands, .ways-of")).map((e) => [e.textContent.trim() || e.ariaLabel, e.getBoundingClientRect()]).filter(([, q]) => q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.height < 36).map(([n, q]) => n + " " + [q.left, q.top, q.right, q.bottom].map(Math.round)));
    assert.deepEqual(out, [], where);
  };
  await fits("the beginning, in a hand");
  await key(page, "Try it with a made-up voice").click();
  await page.locator(".hum.band").waitFor();
  for (const size of [{ width: 390, height: 780 }, { width: 800, height: 400 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(200);
    await fits(size.width + " wide");
    const tall = await page.locator(".hum canvas").evaluate((e) => e.clientHeight);
    assert.ok(tall > 120, `there is room for the picture at ${size.width}: ${tall}`);
  }
  await done();
};
const tests = { sing, melody, long, away, beat, trouble, small };
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, e.stack ?? e); }
}
await b.close();
process.exit(bad ? 1 : 0);
