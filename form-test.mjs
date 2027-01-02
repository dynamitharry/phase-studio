// Forms that the music builds, in a real browser: they grow, they rest, they can be chained, and they begin again.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173", only = process.argv.slice(2).filter((a) => !a.startsWith("--")), part = (name) => !only.length || only.includes(name), failures = [];
async function open(example, size = { width: 1440, height: 900 }, seldom = 0) {
  const page = await (await b.newContext({ viewport: size })).newPage();
  // A computer that paints about once a second, and is as quick as any other with everything else.
  if (seldom) await page.addInitScript((ms) => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.slow ? setTimeout(() => r(f), ms) : r(f)); }, seldom);
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => /Cinema unavailable|unavailable|Shader|shader|GL_INVALID|INVALID_/.test(m.text()) && failures.push(m.text()));
  await page.addInitScript(() => localStorage.getItem("phase-met") ?? localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: example }).click();
  await page.locator("[data-module=mixer]").waitFor();
  const module = (type) => page.locator(`[data-module=${type}]`).first();
  /** How much of a face is lit, and a small print of it to compare. */
  const face = (type) => module(type).locator(".face canvas").first().evaluate((c) => {
    const s = document.createElement("canvas");
    (s.width = 64), (s.height = 36);
    const x = s.getContext("2d", { willReadFrequently: true });
    x.drawImage(c, 0, 0, 64, 36);
    const d = [...x.getImageData(0, 0, 64, 36).data].filter((_, i) => i % 4 < 3);
    return { light: d.reduce((a, v) => a + v, 0) / d.length, print: d };
  });
  const until = async (fits, what, ms = 12000) => { for (const end = Date.now() + ms; ; await page.waitForTimeout(120)) { if (await fits()) return; assert.ok(Date.now() < end, what); } };
  return { page, module, face, until };
}
const apart = (a, b) => a.print.reduce((s, v, i) => s + Math.abs(v - b.print[i]), 0) / a.print.length;

if (part("grow")) {
  const t = await open("Orchard");
  // Before anything has been played it shows what it could become.
  for (const type of ["gPlant", "gCrystal", "gOnTop", "gStudio"]) await t.until(async () => (await t.face(type)).light > 1, type + " is painted before the music");
  const before = await t.face("gPlant");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.page.waitForTimeout(2200);
  const young = await t.face("gPlant");
  assert.ok(apart(before, young) > 2, "a new one begins with the music: " + apart(before, young));
  await t.page.waitForTimeout(5000);
  const older = await t.face("gPlant");
  assert.ok(apart(young, older) > 2, "and it grows: " + apart(young, older));
  for (const type of ["gOnTop", "gStudio", "screen"]) assert.ok((await t.face(type)).light > 1, type + " is painted");
  await t.page.getByTitle("Stop", { exact: true }).first().click();
  // It moves as long as the room still rings, and then it stands.
  let last = await t.face("gPlant");
  await t.until(async () => { await t.page.waitForTimeout(700); const now = await t.face("gPlant"), still = apart(last, now) < 0.4; last = now; return still; }, "it comes to rest when the music has", 20000);
  assert.ok(last.light > 1, "what has grown stays when the music stops");
  await t.page.context().close();
  console.log("ok grow");
}
if (part("seldom")) {
  // The music is gone just as soon from a picture that is painted seldom.
  const t = await open("Orchard", undefined, 700);
  await t.page.getByTitle("Play", { exact: true }).click(), await t.page.waitForTimeout(6000);
  await t.page.evaluate(() => (window.slow = true)), await t.page.getByTitle("Stop", { exact: true }).first().click(), await t.page.waitForTimeout(9000);
  const then = await t.face("gPlant");
  await t.page.waitForTimeout(3500);
  const now = await t.face("gPlant");
  assert.ok(apart(then, now) < 0.4, "nine seconds after the music it stands: " + apart(then, now)), assert.ok(now.light > 1, "and is still there");
  await t.page.context().close();
  console.log("ok seldom");
}
if (part("chain")) {
  const t = await open("Becoming");
  await t.page.getByTitle("Play", { exact: true }).click();
  for (const type of ["gRibbon", "gPlant", "gJoin", "gStudio", "screen"]) await t.until(async () => (await t.face(type)).light > 1, type + " is painted");
  // Bypassed, the last one lets the form through as it was.
  await t.module("gStudio").locator(".title").click();
  await t.page.keyboard.press("b");
  await t.page.waitForTimeout(600);
  await t.until(async () => (await t.face("screen")).light > 1, "a form without a Studio is a picture too");
  await t.page.keyboard.press("b");
  // Every kind of every form is painted, and every material.
  for (const [type, label] of [["gPlant", "form"], ["gRibbon", "form"], ["gStudio", "material"]]) {
    await t.page.getByTitle("See everything").click();
    await t.page.waitForTimeout(450);
    await t.module(type).locator(".title").click();
    await t.page.keyboard.press("f");
    await t.page.waitForTimeout(450);
    const choice = t.module(type).getByLabel(label, { exact: true });
    let last;
    for (let i = 0; i < 5; i++) await choice.press("ArrowLeft");
    for (let i = 0; i < (type === "gStudio" ? 5 : 4); i++) {
      if (i) await choice.press("ArrowRight");
      await t.page.waitForTimeout(500);
      const now = await t.face(type);
      assert.ok(now.light > 0.7, `${type} ${i} is dark: ${now.light}`);
      assert.ok(!last || apart(last, now) > 0.5, `${type} ${i} looks like the one before`);
      last = now;
    }
  }
  await t.page.context().close();
  console.log("ok chain");
}
if (part("add")) {
  // From the palette, with nothing patched in: it follows the beat it hears.
  const t = await open("Undertow");
  await t.page.getByRole("button", { name: "Add", exact: true }).click();
  const box = t.page.locator(".palette input").first();
  await box.fill("city");
  await t.page.locator(".palette button", { hasText: "Towers" }).first().click();
  await t.module("gTowers").waitFor();
  await t.until(async () => (await t.face("gTowers")).light > 1, "a city is painted");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.page.waitForTimeout(1500);
  const a = await t.face("gTowers");
  await t.page.waitForTimeout(4000);
  assert.ok(apart(a, await t.face("gTowers")) > 1, "it grows with the beat");
  await t.page.context().close();
  console.log("ok add");
}
if (part("full")) {
  // The whole window, and a telephone.
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 780 }]) {
    const t = await open("Cathedral of Glass", size);
    await t.page.getByTitle("Play", { exact: true }).first().click();
    await t.page.waitForTimeout(3000);
    const fps = await t.page.evaluate(() => new Promise((r) => { let n = 0; const from = performance.now(), f = () => (n++, performance.now() - from > 1500 ? r(n / 1.5) : requestAnimationFrame(f)); f(); }));
    // Without a graphics card every picture is painted by the processor, and then it is enough that it goes on.
    const slow = await t.page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return /swiftshader|llvmpipe|software/i.test(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""); });
    assert.ok(fps > (slow ? 2 : 8), size.width + " wide: " + fps + " pictures a second");
    await t.page.context().close();
  }
  console.log("ok full");
}
await b.close();
assert.deepEqual(failures, []);
console.log("Forms grow in " + (wk ? "WebKit" : "Chrome"));
