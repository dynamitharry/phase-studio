// How long it takes, how much it holds, and whether the sound breaks. docs/budgets.md has the
// numbers and what was measured on what. Run it on a computer that does nothing else.
// node budget-test.mjs [start] [previews] [steady] [--webkit]     SECONDS=600 for a longer steady
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, webkit } from "playwright";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
/** GitHub's computers are slow and have no graphics card. There it is only looked for that nothing has gone badly wrong. */
const room = process.env.CI ? 6 : 1;
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--enable-precise-memory-info"] }));
async function open(met = true) {
  const context = await b.newContext({ viewport: { width: 1360, height: 860 } }), page = await context.newPage(); page.setDefaultTimeout(40000);
  await page.addInitScript(() => { const A = window.AudioContext; window.made = []; window.AudioContext = class extends A { constructor(...a) { super(...a); window.made.push(this); } };
    // An ear beside the way out, since the meter is not drawn in full screen.
    const plain = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...more) { if (to instanceof AudioDestinationNode) { const c = this.context, ear = (c.ear ??= c.createAnalyser()); ear.fftSize = 2048; plain.call(this, ear); } return plain.call(this, to, ...more); };
    window.loud = () => Math.max(0, ...window.made.map((c) => { if (!c.ear) return 0; const d = new Float32Array(2048); c.ear.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); })); });
  if (met) await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  return page;
}
const ready = (page) => page.locator(".save", { hasText: "Saved" }).waitFor({ state: "attached" });
const held = async (page) => { if (wk) return 0; const c = await page.context().newCDPSession(page); await c.send("HeapProfiler.collectGarbage"); await page.waitForTimeout(300); await c.send("HeapProfiler.collectGarbage"); return (await c.send("Runtime.getHeapUsage")).usedSize / 1e6; };
const within = (name, got, most, unit) => { console.log(`   ${name}: ${got.toFixed(got < 10 ? 1 : 0)} ${unit}, at most ${most}`); assert.ok(got <= most, `${name}: ${got} ${unit} is more than ${most}`); };
const tests = {
  async start() {
    const page = await open(false); const coming = []; page.on("response", (r) => coming.push(r.body().then((d) => d.length, () => Number(r.headers()["content-length"]) || 0)));
    let t = Date.now(); await page.goto(url), await page.locator(".cue", { hasText: "Press" }).waitFor(); within("Opened for the first time, until it can be pressed", (Date.now() - t) / 1000, 4 * room, "s");
    t = Date.now(), await page.locator(".mark").click(), await page.waitForFunction(() => window.loud() > 0.001, undefined, { polling: 30 }); within("From the press to the first sound", (Date.now() - t) / 1000, 1.5 * room, "s");
    within("Fetched, before it is packed for the way", (await Promise.all(coming)).reduce((n, v) => n + v, 0) / 1e6, 16, "MB");
    await page.evaluate(() => localStorage.setItem("phase-met", "1")), t = Date.now(), await page.reload(), await ready(page), within("Opened again", (Date.now() - t) / 1000, 3 * room, "s"); await page.context().close();
  },
  async previews() {
    const page = await open(); await page.goto(url), await ready(page), await page.getByTitle("Library", { exact: true }).click(), await page.locator(".stock .row").first().click();
    const button = page.locator(".stock .card .does button").first(), once = async () => { await button.click(), await page.frameLocator(".glass iframe").getByRole("button", { name: "Play" }).first().waitFor(), await button.click(), await page.locator(".glass iframe").waitFor({ state: "detached" }); };
    for (let i = 0; i < 3; i++) await once(); const before = await held(page); for (let i = 0; i < 12; i++) await once(); const after = await held(page);
    assert.equal(page.frames().length, 1, "Nothing of the previews is left"); if (!wk) within("More held after 12 previews", Math.max(0, after - before), 15, "MB"), within("Held in all", after, 250, "MB"); await page.context().close();
  },
  async steady() {
    const seconds = Number(process.env.SECONDS) || 40, page = await open(); await page.goto(url), await ready(page);
    await page.locator(".project").click(), await page.locator(".menu button", { hasText: "Relay Club" }).click(), await ready(page), await page.getByTitle("Play", { exact: true }).click(), await page.locator("footer", { hasText: "Playing" }).waitFor(), await page.waitForTimeout(4000);
    const stats = () => page.evaluate(() => { const c = window.made.find((c) => c.state === "running"), s = c?.playbackStats; return s ? { events: s.underrunEvents ?? s.fallbackFramesEvents, lost: s.underrunDuration ?? s.fallbackFramesDuration, all: s.totalDuration ?? s.totalFramesDuration } : null; });
    const first = await stats(), held0 = await held(page), views = ["Patch", "Desk", "Live", "Panel", "Code"], painted = page.evaluate((s) => new Promise((r) => { let n = 0, last = performance.now(), worst = 0; const from = last; const f = (t) => { n++, worst = Math.max(worst, t - last), last = t; t - from < s * 1000 ? requestAnimationFrame(f) : r({ rate: (n * 1000) / (t - from), worst }); }; requestAnimationFrame(f); }), seconds);
    for (let i = 0; i < views.length; i++) await page.waitForTimeout((seconds * 1000) / views.length - 300), await page.locator(".workspaces button", { hasText: views[i] }).click({ timeout: 4000 }).catch(() => {});
    const p = await painted, last = await stats(); console.log(`   ${p.rate.toFixed(0)} pictures a second, the longest wait ${p.worst.toFixed(0)} ms, while going from place to place`);
    if (first && last && first.events !== undefined) console.log(`   the sound broke ${last.events - first.events} times, ${((last.lost - first.lost) * 1000).toFixed(0)} ms in ${seconds} s`), within("Sound lost, of a thousand", (1000 * (last.lost - first.lost)) / seconds, 5 * room, "");
    else console.log("   this browser does not tell whether the sound broke");
    if (!process.env.CI) assert.ok(p.rate > 30, "It paints more than 30 pictures a second");
    if (!wk) within("More held after playing", Math.max(0, (await held(page)) - held0), 40, "MB"); await page.context().close();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await b.close(), console.log("budget passed");
