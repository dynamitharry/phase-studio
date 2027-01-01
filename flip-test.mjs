// Flip in a browser: a record goes in, is put together in another way, and is kept or thrown away.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mouth, standIn, wav } from "./hum-sound.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
const groove = () => mouth({ kick: "x.....x...x.....", snare: "....x.......x...", hat: "..x...x...x...x." }, { bpm: 104 });
const open = async ({ sound, size = { width: 1280, height: 860 } } = {}) => {
  const c = await b.newContext({ viewport: size, serviceWorkers: "block" }), page = await c.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(e.message));
  if (sound) await standIn(page, sound);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  return { page, done: async () => (assert.deepEqual(errors, []), c.close()) };
};
const dialog = (page) => page.getByRole("dialog", { name: "Flip", exact: true }), key = (page, name) => dialog(page).getByRole("button", { name, exact: true });
const go = (page) => page.locator(".transport").getByRole("button", { name: "Flip", exact: true }).click();
const bench = (page) => page.locator(".flip.bench").waitFor(), plays = (page) => page.locator('.play[title="Pause"]').waitFor({ state: "attached" });
const name = (page) => page.locator(".project strong").textContent();
const kept = (page) => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-sounds"); q.onsuccess = () => (ok(Object.keys(q.result ?? {}).sort()), r.result.close()); }; }));
const order = (page) => dialog(page).locator("[data-step]").evaluateAll((l) => l.map((e) => e.ariaLabel));
const calm = (page) => page.waitForFunction(() => !document.querySelector(".flip .last .big")?.disabled);
const flip = (page, text) => page.locator(".flips button", { hasText: text }).click();
const make = async () => {
  const { page, done } = await open();
  await go(page);
  await key(page, "Try it with a made-up record").click();
  await bench(page), await plays(page);
  assert.match(await page.locator(".facts").textContent(), /88 BPM/);
  const first = await order(page);
  for (const f of ["Stutter", "Backwards", "Hook", "Holes", "As it was", "Shuffled"]) {
    const was = await order(page);
    await flip(page, f);
    assert.notDeepEqual(await order(page), was, f);
    await calm(page), await plays(page);
    assert.equal(await page.locator(".error").count(), 0, f);
  }
  assert.deepEqual(await order(page), first, "the same throw again");
  await flip(page, "Shuffled");
  assert.notDeepEqual(await order(page), first, "another throw");
  await key(page, "Undo").click();
  assert.deepEqual(await order(page), first);
  // By hand: a piece, how it is played, and where. Once more on the same place is a rest.
  await key(page, "Piece 9").click(), await key(page, "backwards").click();
  const third = dialog(page).locator('[data-step="2"]');
  await third.click();
  assert.equal(await third.getAttribute("aria-label"), "Step 3: piece 9, backwards");
  await third.click();
  assert.equal(await third.getAttribute("aria-label"), "Step 3: rest");
  // Drawn over several steps, and taken back as one thing.
  const before = await order(page), at = async (i) => { const q = await dialog(page).locator(`[data-step="${i}"]`).boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  await page.mouse.move(...(await at(8))), await page.mouse.down(), await page.mouse.move(...(await at(11)), { steps: 12 }), await page.mouse.up();
  assert.deepEqual((await order(page)).slice(8, 12), [9, 10, 11, 12].map((n) => `Step ${n}: piece 9, backwards`));
  await key(page, "Undo").click();
  assert.deepEqual(await order(page), before);
  // Played in with the keys.
  await calm(page), await key(page, "as it is").click(), await key(page, "Play it in").click();
  await page.keyboard.press("KeyV");
  await page.waitForFunction(() => [...document.querySelectorAll(".flip [data-step]")].some((e) => /piece 16$/.test(e.ariaLabel)));
  await calm(page), await page.waitForTimeout(300), await calm(page);
  const last = await order(page);
  await key(page, "Keep it").click();
  await dialog(page).waitFor({ state: "detached" });
  const chop = page.locator('.module[data-module="chop"]');
  await chop.waitFor();
  assert.equal((await kept(page)).length, 1);
  await chop.getByLabel("Edit Chop").click({ force: true });
  await page.locator("aside [data-step]").first().waitFor();
  assert.deepEqual(await page.locator("aside [data-step]").evaluateAll((l) => l.map((e) => e.ariaLabel)), last, "what was put is in the patch");
  await page.waitForTimeout(700), await page.reload();
  await page.locator(".play").first().waitFor({ timeout: 30000 });
  await page.waitForFunction(() => document.querySelector(".project strong")?.textContent === "Made-up record, flipped");
  await done();
};
/** A file that is dropped on the studio, other bars of it, and away with it again. */
const file = async () => {
  const { page, done } = await open(), was = await name(page), data = wav(groove()).toString("base64");
  const toss = (name, data) => page.evaluate(([name, data]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(data), (x) => x.charCodeAt(0))], name, { type: "audio/wav" })); (document.querySelector(".flip") ?? document.body).dispatchEvent(new DragEvent("drop", { dataTransfer: d, bubbles: true, cancelable: true })); }, [name, data]);
  await toss("My groove.wav", data);
  await bench(page), await plays(page);
  const facts = await page.locator(".facts").textContent();
  assert.match(facts, /^My groove/);
  const bpm = +facts.match(/(\d+) BPM/)[1];
  assert.ok([52, 104, 208].some((v) => Math.abs(v - bpm) <= 1), facts);
  for (const bars of ["1 bar", "2 bars"]) await key(page, bars).click(), await page.waitForTimeout(250), await calm(page), await plays(page);
  await key(page, "A beat later").click(), await page.waitForTimeout(300), await calm(page);
  assert.equal(await page.locator(".flip .trouble").count(), 0);
  // What is no sound says so, and what was there stays.
  await toss("letter.wav", btoa("Dear you"));
  await page.getByRole("alert").filter({ hasText: "letter.wav is not a sound this browser can read" }).waitFor();
  await bench(page);
  await page.keyboard.press("Escape"), await page.getByRole("button", { name: "Throw away", exact: true }).click();
  await dialog(page).waitFor({ state: "detached" });
  assert.equal(await name(page), was);
  await page.waitForTimeout(300);
  assert.deepEqual(await kept(page), []);
  await done();
};
const microphone = async () => {
  const { page, done } = await open({ sound: groove() });
  await go(page), await key(page, "Record something").click(), await key(page, "Done").waitFor();
  await page.waitForTimeout(6500), await key(page, "Done").click();
  await bench(page), await plays(page);
  assert.equal(await page.evaluate(() => window.mic.on), 0, "the microphone is off again");
  await done();
};
/** Everything can be reached on every screen. */
const small = async () => {
  const { page, done } = await open({ size: { width: 390, height: 780 } });
  await go(page), await key(page, "Try it with a made-up record").click(), await bench(page);
  for (const size of [{ width: 390, height: 780 }, { width: 800, height: 400 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size), await page.waitForTimeout(250);
    const q = await dialog(page).evaluate((d) => {
      const s = d.querySelector(".scroll");
      return { wide: s.scrollWidth - s.clientWidth, out: [...d.querySelectorAll(".last button, .top button")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.height < 36; }).map((e) => e.textContent || e.ariaLabel), tall: d.querySelector("canvas").clientHeight };
    });
    assert.deepEqual(q.out, [], size.width + " wide"), assert.ok(q.wide <= 1, `nothing beside the edge at ${size.width}: ${q.wide}`), assert.ok(q.tall >= 120, `room for the picture at ${size.width}: ${q.tall}`);
    await dialog(page).locator('[data-step="31"]').click();
  }
  await done();
};
const tests = { make, file, microphone, small };
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, e.stack ?? e); }
}
await b.close();
process.exit(bad ? 1 : 0);
