// The three short ways in, gone through by somebody who has never been here.
// node paths-test.mjs [play] [build] [share] [--webkit]
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173", shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) }));
async function start(met = true, size = { width: 1360, height: 860 }) {
  const page = await (await b.newContext({ viewport: size })).newPage(); page.wrong = []; page.setDefaultTimeout(20000), page.on("pageerror", (e) => page.wrong.push(e.message));
  if (met) await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url), await (met ? page.locator(".save", { hasText: "Saved" }) : page.locator(".cue")).waitFor({ state: "attached", timeout: 40000 }); return page;
}
const says = (page, text) => page.locator(".path b", { hasText: text }).waitFor();
/** Press in the middle of what the ring is around, as somebody would who only looks at that. */
async function ringed(page) {
  await page.locator(".here-ring").waitFor(); let last = ""; for (let i = 0; i < 30; i++) { const r = JSON.stringify(await page.locator(".here-ring").boundingBox()); if (r === last) break; last = r; await page.waitForTimeout(200); }
  const r = await page.locator(".here-ring").boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2];
}
const press = async (page) => page.mouse.click(...(await ringed(page)));
const lead = async (page, name) => { await page.getByRole("button", { name: "Keyboard shortcuts" }).click(), await page.locator(".help .ways button", { hasText: name }).click(); };
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const tests = {
  async play() {
    const page = await start(false); await page.locator(".cue", { hasText: "Press" }).waitFor({ timeout: 30000 }), await page.locator(".mark").click(), await page.getByRole("button", { name: "Play a machine" }).click({ timeout: 25000 });
    await says(page, "Play a few keys"), await shot(page, "path-play"), await press(page);
    await says(page, "Press Play"), await press(page), await page.locator("footer", { hasText: "Playing" }).waitFor(), await says(page, "Press REC"), await press(page), await page.waitForTimeout(1500), await says(page, "Press it again"), await press(page), await says(page, "Done");
    await page.getByRole("button", { name: "Close the guide" }).click(), await page.getByTitle("Takes", { exact: true }).click(), await page.locator("main").getByText(/Take 1|take/i).first().waitFor();
    assert.deepEqual(page.wrong, []), await page.context().close();
  },
  async build() {
    const page = await start(); await lead(page, "Build"), await says(page, "Press Play"), await press(page), await says(page, "Turn something");
    const knob = page.locator(".module.synth [role=slider], .module.synth input[type=range]").first(), k = await knob.boundingBox(); await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2), await page.mouse.down(), await page.mouse.move(k.x + k.width / 2 + 12, k.y - 30, { steps: 5 }), await page.mouse.up();
    await says(page, "Add a module"), await shot(page, "path-build"), await page.keyboard.press("a"), await page.locator(".palette input").fill("echo"), await page.keyboard.press("Enter");
    await says(page, "Pull a cable"); const from = page.locator("[data-port^=out]").first(), f = await from.boundingBox(); await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2), await page.mouse.down(), await page.mouse.move(f.x + 90, f.y + 60, { steps: 5 }), await page.mouse.up();
    await says(page, "Done"), assert.deepEqual(page.wrong, []), await page.context().close();
  },
  async share() {
    const page = await start(true, { width: 1024, height: 768 }); await lead(page, "Share"), await says(page, "Open the library"), await press(page), await says(page, "Choose what"), await press(page), await says(page, "Press Make a package"), await shot(page, "path-share"), await page.locator(".stock .card button", { hasText: "Make a package" }).click();
    await says(page, "Say who made it"), await page.locator(".paper").getByLabel("Made by").fill("Mira"), await page.locator(".paper button.go").click(); const link = page.locator(".paper a.go"); await link.waitFor({ timeout: 40000 }); const saved = page.waitForEvent("download"); await link.click(), assert.match((await saved).suggestedFilename(), /\.phase$/);
    await says(page, "Done"), assert.deepEqual(page.wrong, []), await page.context().close();
  },
  /** Reached with the keys alone, seen without movement, and never in the way of the page. */
  async quiet() {
    const page = await start(); await page.emulateMedia({ reducedMotion: "reduce" }), await lead(page, "Play"), await page.locator(".here-ring").waitFor();
    assert.equal(await page.locator(".here-ring").evaluate((e) => getComputedStyle(e).animationName), "none"), assert.equal(await page.locator(".here-ring").evaluate((e) => getComputedStyle(e).pointerEvents), "none");
    await page.setViewportSize({ width: 390, height: 780 }); const box = await page.locator(".path").boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 390, "It fits on a phone"); await page.setViewportSize({ width: 1360, height: 860 });
    for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Skip this" }).press("Enter"); await says(page, "Done"), await page.getByRole("button", { name: "Close the guide" }).press("Enter"), assert.equal(await page.locator(".path, .here-ring").count(), 0);
    assert.deepEqual(page.wrong, []), await page.context().close();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await b.close(), console.log("paths passed");
