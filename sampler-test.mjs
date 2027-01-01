// The sampler in a real browser: pads, recordings, cutting up, and a pattern that is played in.
// node sampler-test.mjs [part ...] [--webkit]
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { hum, standIn, wav } from "./hum-sound.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173", failures = [];
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
async function open({ size = { width: 1440, height: 900 }, sound, example = "Sixteen Pads" } = {}) {
  const c = await b.newContext({ viewport: size, serviceWorkers: "block" }), page = await c.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => failures.push(e.message));
  if (sound) await standIn(page, sound);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: example }).first().click();
  await page.locator('[data-module="pads"]').waitFor();
  const lab = page.locator("[data-lab=sampler]"), t = {
    page, lab, done: () => c.close(), wait: (ms) => page.waitForTimeout(ms),
    enter: async () => { await page.locator('[data-module="pads"] .title').click(); await page.keyboard.press("f"); await page.waitForTimeout(450); await page.locator('[data-module="pads"] .open-lab').click(); await lab.waitFor(); },
    key: (name) => lab.getByRole("button", { name, exact: true }),
    pad: (i) => lab.locator(`[data-pad="${i}"]`),
    names: () => lab.locator("[data-pad]").evaluateAll((l) => l.map((e) => [+e.dataset.pad, e.ariaLabel.split(", ")[1]]).sort((a, c) => a[0] - c[0]).map((x) => x[1])),
    level: async () => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")),
    async loudest(ms = 1200) { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(50)) top = Math.max(top, await t.level()); return top; },
    until: async (fits, what, ms = 15000) => { for (const end = Date.now() + ms; ; await page.waitForTimeout(100)) { if (await fits()) return; assert.ok(Date.now() < end, what); } },
    quiet: () => t.until(async () => (await t.loudest(250)) < -65, "it falls silent"),
    hits: () => lab.locator(".roll canvas").evaluate((e) => +e.dataset.hits),
    kits: async (name) => { await t.key("Kits").click(); await lab.locator(".load", { hasText: name }).click(); await lab.locator(".busy").waitFor({ state: "detached" }); },
    play: () => page.locator('.play[title="Play"]').click(), stop: () => page.getByTitle("Stop", { exact: true }).first().click(),
    cell: async (row, step, rows = 16) => { const q = await lab.locator(".roll canvas").boundingBox(), steps = await lab.getByLabel("Length of the pattern").inputValue() * 16; return { x: q.x + 86 + (step + 0.5) * (q.width - 86) / steps, y: q.y + (row + 0.5) * q.height / rows, one: (q.width - 86) / steps }; },
  };
  return t;
}
const parts = {
  async pads() {
    const t = await open();
    await t.enter();
    assert.deepEqual((await t.names()).slice(0, 4), ["Kick", "Snare", "Hat", "Open hat"]);
    await t.kits("Dusty");
    assert.equal((await t.names()).filter((n) => n !== "empty").length, 16);
    const q = await t.pad(0).boundingBox();
    await t.page.mouse.move(q.x + 20, q.y + 10), await t.page.mouse.down();
    assert.ok((await t.loudest(700)) > -40, "a pad is heard under a finger"), await t.page.mouse.up();
    await t.quiet();
    await t.page.keyboard.press("v");
    assert.equal(await t.pad(3).getAttribute("aria-pressed"), "true", "the lowest row of letters is the lowest row of pads"), assert.ok((await t.loudest(500)) > -50);
    // One that is held sounds for as long as it is, and not longer.
    await t.pad(10).click(), await t.lab.getByLabel("How it is played").selectOption("round"), await t.quiet();
    await t.page.keyboard.down("e"), await t.wait(2600);
    assert.ok((await t.loudest(400)) > -45, "it goes round while it is held"), await t.page.keyboard.up("e"), await t.quiet();
    // As a melody.
    await t.key("Keys").click(), await t.page.keyboard.down("d");
    assert.ok((await t.loudest(500)) > -45), await t.page.keyboard.up("d"), await t.quiet();
    await t.key("Undo").click(), await t.key("Undo").click();
    await t.key("Pads").click(), assert.equal((await t.names())[0], "Kick"), assert.equal((await t.names())[15], "empty", "undo brings back the kit that was here");
    // Two change places, and one is copied.
    await t.pad(0).click(), await t.key("Change places with another pad").click(), await t.pad(9).click();
    assert.deepEqual([(await t.names())[0], (await t.names())[9]], ["empty", "Kick"]);
    await t.key("Copy the pad").click(), await t.pad(12).click(), assert.equal((await t.names())[12], "Kick");
    await t.done();
  },
  async pattern() {
    const t = await open();
    await t.enter(), await t.kits("Dusty");
    await t.key("Clear").click(), assert.equal(await t.hits(), 0);
    const a = await t.cell(0, 0), m = t.page.mouse;
    await m.click(a.x, a.y), assert.equal(await t.hits(), 1);
    const c = await t.cell(2, 0), d = await t.cell(2, 7);
    await m.move(c.x, c.y), await m.down(), await m.move(d.x, d.y, { steps: 8 }), await m.up(), assert.equal(await t.hits(), 9, "a row is painted");
    await m.click(a.x, a.y), assert.equal(await t.hits(), 8, "and a tap takes one away");
    await t.key("Undo").click(), assert.equal(await t.hits(), 9), await t.key("Undo").click(), await t.key("Undo").click(), assert.equal(await t.hits(), 0, "what was painted in one go is undone in one");
    await t.lab.locator(".roll canvas").focus(), await t.page.keyboard.press("ArrowRight"), await t.page.keyboard.press("Enter"), assert.equal(await t.hits(), 1, "without a mouse too");
    await t.key("New beat").click(), await t.until(async () => (await t.hits()) > 12, "a beat is made"), await t.play();
    assert.ok((await t.loudest(2500)) > -35, "the pattern is heard");
    // What is played along is put in, once its place has gone by.
    await t.key("Clear").click(), await t.key("Record what I play").click();
    for (let i = 0; i < 4; i++) await t.page.keyboard.press("z"), await t.wait(430);
    await t.until(async () => (await t.hits()) >= 3, "what was played stays in the pattern"), assert.ok((await t.hits()) <= 4);
    await t.key("Record what I play").click(), await t.stop(), await t.quiet();
    await t.key("Patch").click(), await t.page.locator('[data-module="pads"]').waitFor();
    await t.done();
  },
  async ways() {
    const t = await open();
    await t.enter(), await t.kits("Dusty"), await t.key("Clear").click(), await t.pad(8).click();
    const a = await t.cell(8, 0), m = t.page.mouse;
    await m.click(a.x, a.y), await m.move(a.x, a.y), await m.down(), await m.move(a.x + a.one * 7, a.y, { steps: 6 }), await m.up(), assert.equal(await t.hits(), 1);
    await t.play();
    const choose = (label, v) => t.lab.getByLabel(label).selectOption(v), turn = async (name, keys) => { const s = t.lab.getByRole("slider", { name, exact: true }); await s.focus(); for (const k of keys) await s.press(k); };
    // Everything a pad can be asked to do is heard, in the pattern and under a finger.
    for (const [what, run] of [
      ["held", () => choose("How it is played", "held")], ["a part of it, held", () => turn("where it ends", Array(40).fill("ArrowLeft"))], ["a bar long, held", () => choose("How long it lasts", "1")], ["backwards", () => t.key("Backwards").click()],
      ["round and round, backwards", () => choose("How it is played", "round")], ["once, a bar long", () => choose("How it is played", "once")], ["with a tone, a bite and grit", async () => { await choose("How long it lasts", "0"); await turn("tone, dark to the left and thin to the right", Array(12).fill("ArrowLeft")); await turn("how sharp the tone is", Array(5).fill("ArrowRight")); await turn("grit, as from an old sampler", Array(6).fill("ArrowRight")); }],
      ["in a group", () => choose("What it silences", "B")],
    ]) {
      await run(), await t.wait(500);
      assert.ok((await t.loudest(2900)) > -48, what), assert.equal(await t.page.locator(".error").count(), 0, what);
    }
    await t.stop(), await t.quiet(), await t.page.keyboard.press("a"), await t.pad(8).click(), assert.ok((await t.loudest(600)) > -48, "and by hand"), await t.quiet();
    await t.done();
  },
  async cut() {
    const t = await open();
    await t.enter(), await t.kits("Empty"), await t.kits("Four bars to cut up");
    const go = t.lab.getByRole("button", { name: /^Put \d+ on the pads$/ });
    await t.until(async () => +(await go.textContent()).match(/\d+/)[0] >= 8, "it finds what is struck");
    const many = +(await go.textContent()).match(/\d+/)[0];
    await go.click();
    assert.equal((await t.names()).filter((n) => n !== "empty").length, many), assert.equal(await t.hits(), many), assert.equal(await t.lab.getByLabel("Length of the pattern").inputValue(), "4");
    await t.play(), assert.ok((await t.loudest(2500)) > -35, "the pieces play as they came"), await t.stop(), await t.quiet();
    // Made into something new, each time as a sound of its own.
    await t.lab.locator("summary").click();
    for (const what of ["As loud as it can be", "Cut away the rest", "Close the loop"]) {
      const was = await t.lab.getByLabel("Sound on the pad").inputValue();
      await t.key(what).click(), await t.until(async () => (await t.lab.getByLabel("Sound on the pad").inputValue()) !== was && !(await t.lab.locator(".busy").count()), what);
    }
    await t.lab.getByLabel("Bars to last").selectOption("0.5"), await t.key("Make it last").click();
    const secs = async () => { const v = await t.lab.getByRole("slider", { name: "where it ends" }).getAttribute("aria-valuetext"); return parseFloat(v) / (v.includes("ms") ? 1000 : 1); };
    await t.until(async () => Math.abs((await secs()) - 120 / 92) < 0.02, "half a bar at this tempo");
    await t.done();
  },
  async record() {
    const t = await open({ sound: hum([[60, 4], [60, 4]], { bpm: 120 }) });
    await t.enter(), await t.kits("Empty");
    await t.key("Record").click(), await t.lab.getByRole("button", { name: /^Stop/ }).waitFor(), await t.wait(1900), await t.lab.getByRole("button", { name: /^Stop/ }).click();
    await t.until(async () => (await t.names())[0] === "Recording 1", "the recording is on the pad"), assert.equal(await t.page.evaluate(() => window.mic.on), 0, "the microphone is off again");
    assert.ok((await t.loudest(700)) > -45, "and it is heard at once"), await t.quiet();
    await t.lab.locator("summary").click(), await t.key("Find its note").click(), await t.lab.getByText(/It sounds like C4/).waitFor();
    // And what Phase plays, on the next one.
    await t.kits("Dusty"), await t.pad(15).click(), await t.key("Empty the pad").click(), await t.play(), await t.wait(300);
    await t.key("From the music").click(), await t.lab.getByRole("button", { name: /^Stop/ }).waitFor(), await t.wait(1500), await t.lab.getByRole("button", { name: /^Stop/ }).click(), await t.stop();
    await t.until(async () => (await t.names())[15] === "From the music 1", "the music is on the pad"), await t.quiet();
    await t.page.keyboard.press("4"), assert.ok((await t.loudest(900)) > -45, "and it is not silence");
    await t.done();
  },
  async tab() {
    const t = await open();
    // Another tab plays one tone on each side. Nothing is asked of the computer.
    await t.page.evaluate(() => {
      window.shared = { on: 0 };
      MediaDevices.prototype.getDisplayMedia = async (want) => {
        window.shared.want = want;
        if (window.shared.mute) return document.createElement("canvas").captureStream();
        const c = new AudioContext(), to = c.createMediaStreamDestination(), both = c.createChannelMerger(2);
        [262, 392].forEach((hz, i) => { const o = new OscillatorNode(c, { frequency: hz }), g = new GainNode(c, { gain: 0.3 }); o.connect(g).connect(both, 0, i), o.start(); });
        both.connect(to), await c.resume(), window.shared.on++;
        const [track] = to.stream.getTracks(), stop = track.stop.bind(track);
        track.stop = () => (window.shared.on--, stop(), void c.close());
        return to.stream;
      };
    });
    await t.enter(), await t.kits("Empty");
    await t.key("From a tab").click(), await t.lab.getByText(/belongs to them/).waitFor(), await t.wait(1200), await t.lab.getByRole("button", { name: /^Stop/ }).click();
    await t.until(async () => (await t.names())[0] === "From a tab 1", "what the other tab played is on the pad");
    assert.equal(await t.page.evaluate(() => window.shared.on), 0, "and nothing is shared any more");
    const sides = await t.page.evaluate(async () => {
      const kept = await new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-sounds"); q.onsuccess = () => ok(Object.entries(q.result).find(([k]) => k.startsWith("own_from_a_tab"))[1].data); }; });
      const x = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(kept.slice(0));
      return Array.from({ length: x.numberOfChannels }, (_, c) => { const d = x.getChannelData(c); let n = 0; for (let i = 1; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) n++; return n / x.duration; });
    });
    assert.ok(Math.abs(sides[0] - 262) < 6 && Math.abs(sides[1] - 392) < 6, "both sides are there, each on its own: " + sides);
    await t.page.evaluate(() => (window.shared.mute = true)), await t.key("From a tab").click(), await t.lab.getByText(/No sound came along/).waitFor();
    await t.done();
  },
  async files() {
    const t = await open();
    await t.enter(), await t.kits("Empty");
    const tone = (key) => wav(hum([[key, 4]], { bpm: 120 })).toString("base64");
    await t.pad(5).evaluate((el, list) => { const d = new DataTransfer(); for (const [name, data] of list) d.items.add(new File([Uint8Array.from(atob(data), (x) => x.charCodeAt(0))], name, { type: "audio/wav" })); el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: d })); }, [["Dörr.wav", tone(60)], ["Katt.wav", tone(64)], ["trasig.wav", "AAAA"]]);
    await t.until(async () => (await t.names())[6] === "Katt", "one on each pad"), assert.equal((await t.names())[5], "Dörr"), await t.lab.getByText(/trasig\.wav is not a sound/).waitFor();
    // It is all there when the page is opened again.
    await t.cell(5, 0).then((q) => t.page.mouse.click(q.x, q.y)), await t.wait(1500), await t.page.reload(), await t.page.locator(".lane").first().waitFor();
    await t.page.getByRole("button", { name: "Patch", exact: true }).click(), await t.page.locator('[data-module="pads"]').waitFor(), await t.enter();
    assert.deepEqual((await t.names()).slice(4, 8), ["empty", "Dörr", "Katt", "empty"]), assert.equal(await t.hits(), 1);
    await t.pad(6).click(), assert.ok((await t.loudest(700)) > -45, "the file came along");
    await t.done();
  },
  async phone() {
    const t = await open({ size: { width: 390, height: 780 } });
    await t.enter(), await t.kits("Toy box");
    for (const x of ["[data-pad='3']", ".wave", ".roll canvas", ".knobs"]) { const e = t.lab.locator(x); await e.scrollIntoViewIfNeeded(); const q = await e.boundingBox(); assert.ok(q.x >= 0 && q.x + q.width <= 391 && q.height > 20, x + " fits"); }
    assert.ok(await t.lab.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "nothing is wider than the telephone");
    await t.pad(3).scrollIntoViewIfNeeded(), await t.pad(3).click(), assert.ok((await t.loudest(600)) > -50);
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await b.close();
assert.deepEqual(failures, []);
console.log("The sampler plays in " + (wk ? "WebKit" : "Chrome"));
