// Dub in a real browser: somebody sings over the song, and it has to lie where it was sung.
// node dub-test.mjs [part ...] [--webkit]
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { hum, standIn, wav } from "./hum-sound.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173", failures = [];
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
/** A microphone that hears exactly what comes out of the loudspeakers, 120 thousandths of a second later. */
const overhear = (page) => page.addInitScript(() => {
  // When each click and each recording is told to sound.
  window.told = { clicks: [], sounds: [] };
  for (const [of, to] of [[OscillatorNode, "clicks"], [AudioBufferSourceNode, "sounds"]]) {
    const start = of.prototype.start;
    of.prototype.start = function (t, ...more) { if (t > 0 && this.context instanceof AudioContext) window.told[to].push(t); return start.call(this, t, ...more); };
  }
  let air, room;
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...more) {
    if (to === this.context.destination && this.context instanceof AudioContext) {
      if (!air) (air = new DelayNode(this.context, { maxDelayTime: 1, delayTime: 0.12 })), (room = this.context.createMediaStreamDestination()), connect.call(air, room);
      if (this.context === air.context) connect.call(this, air);
    }
    return connect.call(this, to, ...more);
  };
  MediaDevices.prototype.getUserMedia = async () => room.stream.clone();
});
async function open({ size = { width: 1440, height: 900 }, sound, example = "Undertow" } = {}) {
  const c = await b.newContext({ viewport: size, serviceWorkers: "block" }), page = await c.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => failures.push(e.message));
  if (sound) await standIn(page, sound);
  else await overhear(page);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: example }).first().click();
  await page.locator('[data-module="mixer"]').waitFor();
  const lab = page.locator("[data-lab=dub]"), t = {
    page, lab, done: () => c.close(), wait: (ms) => page.waitForTimeout(ms),
    enter: async () => { await page.locator(".transport").getByRole("button", { name: "Dub", exact: true }).click(); await lab.waitFor(); },
    key: (name) => lab.getByRole("button", { name, exact: true }),
    takes: () => lab.locator(".row .pick span").allTextContents(),
    level: async () => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")),
    async loudest(ms = 1200) { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(50)) top = Math.max(top, await t.level()); return top; },
    until: async (fits, what, ms = 15000) => { for (const end = Date.now() + ms; ; await page.waitForTimeout(100)) { if (await fits()) return; assert.ok(Date.now() < end, what); } },
    /** A take that goes on for so long after the count. */
    sing: async (ms) => { const n = (await t.takes()).length; await t.key("Record").click(); await lab.getByText("Recording", { exact: true }).waitFor(); await t.wait(ms); await lab.getByRole("button", { name: /^Done/ }).click(); await t.until(async () => (await t.takes()).length > n && !(await lab.locator(".busy").count()), "the take is kept"); },
  };
  return t;
}
const code = async (t) => { await t.page.locator(".tools button", { hasText: "Code" }).click(); const s = await t.page.locator(".drawer pre").innerText(); await t.page.getByTitle("Close code").click(); return s; };
const parts = {
  async time() {
    const t = await open({ example: "Sixteen Pads" });
    await t.enter();
    // The delay is measured with clicks, and is what it is.
    await t.key("Measure the delay").click();
    const said = await t.lab.getByText(/thousandths of a second/).textContent(), ms = +said.match(/(\d+)/)[1];
    assert.ok(ms >= 118 && ms <= 220, "the delay of this microphone: " + ms);
    // It begins at the second bar. In the bar before it there are clicks exactly on the beats, and the microphone hears them.
    const board = await t.lab.locator("canvas").boundingBox(), long = +(await t.lab.getByLabel("Bars to record over").inputValue());
    for (let n = 1; n <= 3; n++) {
      await t.page.mouse.click(board.x + (1.5 / long) * board.width, board.y + 12);
      await t.page.evaluate(() => (window.told = Object.assign(window.told, { clicks: [], sounds: [] })));
      await t.sing(3600);
      assert.equal((await t.takes()).length, n);
      // The count belongs to the song: one bar after the first click there is a drum, and at the click itself if the song is heard under it.
      const gap = await t.page.evaluate((bar) => { const due = window.told.clicks[0] + bar; return Math.min(...window.told.sounds.map((s) => Math.abs(s - due))) * 1000; }, 240 / 92);
      assert.ok(gap < 1, `the count and the drums are together: ${gap.toFixed(1)} ms`);
      await t.key("Patch").click();
      const text = await code(t), list = [...text.matchAll(/begin\("\[([^\]]+)\]\/(\d+)"\)\.s\("(own_\w+)"\)/g)].at(-1);
      assert.ok(list, "the take is in the song");
      const first = list[1].split(" ").map((s) => parseFloat(s)).filter(Number.isFinite), sound = list[3];
      const found = await t.page.evaluate(async ([sound, begins, cps]) => {
        const kept = await new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-sounds"); q.onsuccess = () => ok(q.result[sound].data); }; });
        const x = (await new OfflineAudioContext(1, 1, 48000).decodeAudioData(kept.slice(0))), d = x.getChannelData(0), rate = x.sampleRate;
        // The same click, laid at every place around where it ought to be.
        const one = Math.round(0.05 * rate), beat = (0.25 / cps) * rate, zero = begins[1] * d.length;
        const wave = (hz) => Float32Array.from({ length: one }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate) * 0.002 ** (i / one));
        return [1, 2, 3].map((k) => {
          const click = wave(1174), ought = zero - k * beat;
          let best = 0, where = 0;
          for (let o = Math.round(-0.06 * rate); o < 0.06 * rate; o++) { let sum = 0; for (let i = 0; i < one; i += 2) sum += click[i] * (d[Math.round(ought) + o + i] ?? 0); if (sum > best) (best = sum), (where = o); }
          return (where / rate) * 1000;
        });
      }, [sound, first, 92 / 240]);
      // A microphone is a few thousandths earlier or later each time it is turned on.
      for (const ms of found) assert.ok(Math.abs(ms) < 8, `the song and the take are together: ${found.map((v) => v.toFixed(1))} ms apart`);
      console.log("   beside the beat: " + found.map((v) => v.toFixed(1)).join(", ") + " ms");
      await t.enter();
    }
    await t.done();
  },
  async takes() {
    const t = await open({ sound: hum(Array.from({ length: 24 }, (_, i) => [57 + (i % 5) * 2, 4]), { bpm: 126 }) });
    await t.enter();
    await t.sing(3500), await t.sing(5200);
    assert.deepEqual(await t.takes(), ["Take 1", "Take 2"]);
    assert.equal(await t.page.evaluate(() => window.mic.on), 0, "the microphone is off again");
    assert.equal(await t.page.locator('.play[title="Play"]').count(), 1, "the song stops with the take");
    const q = await t.lab.locator("canvas").boundingBox(), lane = (i) => q.y + 24 + 86 + i * 54 + 25, m = t.page.mouse, bars = +(await t.lab.getByLabel("Bars to record over").inputValue()), x = (bar) => q.x + (bar / bars) * q.width;
    await m.move(x(0.1), lane(0)), await m.down(), await m.move(x(0.9), lane(0), { steps: 5 }), await m.up();
    await t.key("Patch").click();
    let text = await code(t);
    const names = () => new Set([...text.matchAll(/s\("(own_\w+)"\)/g)].map((k) => k[1]));
    assert.equal(names().size, 2, "a bar of the first and the rest of the second");
    await t.enter(), await t.key("Hear all of Take 1").click(), await t.key("Only this one").click(), await t.key("Patch").click();
    text = await code(t), assert.equal(names().size, 1);
    await t.enter(), await t.key("Undo").click(), await t.key("Undo").click(), await t.key("Patch").click(), text = await code(t), assert.equal(names().size, 2, "and back");
    // In tune, and as it was.
    await t.enter();
    await t.lab.getByLabel("What is made of the voice").selectOption("In tune"), await t.until(async () => (await t.lab.locator(".row small", { hasText: "In tune" }).count()) === 1 && !(await t.lab.locator(".busy").count()), "it is sung again");
    // Another tempo, and the takes follow.
    await t.page.getByTitle("Decrease BPM").click(), await t.page.getByTitle("Decrease BPM").click();
    await t.lab.getByText(/takes were made in 126/).waitFor(), await t.key("Let them follow").click(), await t.until(async () => !(await t.lab.locator(".tempo").count()) && !(await t.lab.locator(".busy").count()), "they follow");
    await t.key("Another voice").click(), await t.lab.locator(".title", { hasText: "Dub 2" }).waitFor(), assert.deepEqual(await t.takes(), []);
    await t.key("Patch").click(), assert.equal(await t.page.locator('[data-module="dub"]').count(), 2);
    await t.done();
  },
  async rounds() {
    const t = await open({ sound: hum(Array.from({ length: 60 }, (_, i) => [57 + (i % 5) * 2, 4]), { bpm: 126 }) });
    await t.enter();
    await t.lab.getByLabel("Bars to record over").selectOption("4");
    // Four bars are less than eight seconds here, so this is three times round.
    await t.sing(17500);
    assert.deepEqual(await t.takes(), ["Take 1", "Take 2", "Take 3"], "one for each time round");
    await t.key("Throw away").click(), assert.deepEqual(await t.takes(), ["Take 1", "Take 2"]);
    await t.key("Hear all of Take 1").click();
    // Everything is there when the page is opened again, and is heard from the middle of the song.
    await t.wait(1500), await t.page.reload(), await t.page.locator(".lane").first().waitFor(), await t.page.getByRole("button", { name: "Patch", exact: true }).click(), await t.page.locator('[data-module="dub"]').waitFor();
    await t.enter(), assert.deepEqual(await t.takes(), ["Take 1", "Take 2"]);
    await t.done();
  },
  async heard() {
    // A project with nothing else in it than a voice: what is heard is the voice, and it has no holes.
    const t = await open({ sound: hum([[60, 160]], { bpm: 126, sway: 0, drift: 0, tail: 0 }) });
    await t.enter();
    await t.sing(7000);
    await t.key("Patch").click();
    for (const mute of await t.page.locator(".patch [data-module=mixer] button[title^='Mute']").all()) if (!/Dub/.test(await mute.getAttribute("title"))) await mute.click();
    await t.page.locator('.play[title="Play"]').click(), await t.wait(1200);
    let high = -200;
    for (let i = 0; i < 40; i++) { await t.wait(50); high = Math.max(high, await t.level()); }
    assert.ok(high > -40, "the voice is heard: " + high);
    await t.page.getByTitle("Stop", { exact: true }).first().click();
    await t.done();
  },
  async phone() {
    const t = await open({ size: { width: 390, height: 780 }, sound: hum([[60, 30]], { bpm: 126 }) });
    await t.enter(), await t.sing(2500);
    for (const x of ["canvas", "header", "footer"]) { const e = t.lab.locator(x).first(); await e.scrollIntoViewIfNeeded(); const q = await e.boundingBox(); assert.ok(q.x >= 0 && q.x + q.width <= 391 && q.height > 20, x + " fits"); }
    // Nothing in the foot is cut off or lies over something else.
    assert.ok(await t.lab.evaluate((e) => { const f = e.querySelector("footer").getBoundingClientRect(); return [...e.querySelectorAll("footer button, footer select, footer .dial")].every((k) => { const q = k.getBoundingClientRect(); return q.top >= f.top && q.bottom <= f.bottom; }); }), "the whole foot is there");
    assert.ok(await t.lab.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "nothing is wider than the telephone");
    await t.done();
  },
  async files() {
    const t = await open();
    await t.enter();
    await t.lab.evaluate((el, data) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(data), (x) => x.charCodeAt(0))], "Gitarr.wav", { type: "audio/wav" })); el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: d })); }, wav(hum([[60, 16]], { bpm: 126 })).toString("base64"));
    await t.until(async () => (await t.takes())[0] === "Gitarr", "a file is a take too");
    await t.key("Words").click(), await t.lab.getByLabel("Words to sing from").fill("la la la"), await t.key("Close").click(), await t.key("Words").click(), assert.equal(await t.lab.getByLabel("Words to sing from").inputValue(), "la la la");
    await t.lab.getByLabel("How the voice sounds").selectOption("Twice");
    await t.page.locator('.play[title="Play"]').click(), assert.ok((await t.loudest(1500)) > -40), assert.equal(await t.page.locator(".error").count(), 0);
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await b.close();
assert.deepEqual(failures, []);
console.log("Dub works in " + (wk ? "WebKit" : "Chrome"));
