// The first minute, gliding between scenes, and a tablet under the fingers.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      // The browser's own rule about sound applies: one press has to be enough.
    }));
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(options, met = true) {
  const context = await b.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  if (met) await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  return page;
}
const level = async (page) => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200"));
async function loudest(page, ms = 1500) {
  let top = -200;
  for (let t = 0; t < ms; t += 100) {
    await page.waitForTimeout(100);
    top = Math.max(top, await level(page));
  }
  return top;
}

async function first() {
  const page = await open({}, false);
  await page.locator(".cue", { hasText: "Press" }).waitFor({ timeout: 30000 });
  await page.locator(".mark").click();
  await page.locator("footer", { hasText: "Playing" }).waitFor();
  assert.equal(await page.locator(".monitor.stage").count(), 1);
  await page.locator(".doors").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Turn the knobs" }).click();
  await page.locator("[data-module=macro]").waitFor();
  assert.ok((await loudest(page)) > -50, "it is heard");
  assert.equal(await page.locator(".banner").count(), 0, "nothing went wrong on the first note");
  await page.waitForTimeout(500);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  assert.equal(await page.locator(".intro").count(), 0, "it is shown once");
  await page.context().close();
  return "first minute";
}

async function glide() {
  const page = await open();
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.locator(".project").click();
  await page.locator(".menu button", { hasText: "Night Signals" }).click();
  await page.locator(".workspaces button", { hasText: "Live" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  await page.locator("footer", { hasText: "Playing" }).waitFor();
  const field = page.locator(".field"),
    names = () => page.locator(".lane .track b").allTextContents(),
    at = async () => +(await field.getAttribute("aria-valuenow"));
  const drag = async (from, to) => {
    const q = await field.boundingBox(),
      w = q.width - 40,
      y = q.y + 40;
    await page.mouse.move(q.x + 20 + w * from, y);
    await page.mouse.down();
    await page.mouse.move(q.x + 20 + w * to, y, { steps: 15 });
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForTimeout(150);
  };
  await page.getByLabel("Glide to").selectOption("Chorus");
  await drag(0, 0.5);
  assert.ok(Math.abs((await at()) - 50) < 4, "it stays where it is let go");
  assert.ok((await loudest(page)) > -40, "both are heard");
  assert.equal((await names()).length, 4);
  await drag(0.5, 0);
  assert.equal(await at(), 0);
  assert.equal((await names()).length, 4, "going back changes nothing");
  await drag(0, 1);
  assert.deepEqual(await names(), ["Keys", "Lead", "Kick", "Bass", "Hats"]);
  assert.ok((await loudest(page)) > -40);
  // The way back is still open.
  await drag(1, 0);
  assert.equal((await names()).length, 4);

  // The same music with another cutoff: the knob itself travels, in ratios.
  const cutoff = page.locator(".rack .dial input").nth(3);
  const turn = (v) =>
    cutoff.evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);
  let name = "Dark";
  page.on("dialog", (d) => d.accept(name));
  await turn("100");
  await page.getByRole("button", { name: "Snapshot" }).click();
  await turn("3000");
  await page.getByLabel("Glide to").selectOption("Dark");
  await drag(0, 0.5);
  const half = +(await cutoff.inputValue());
  assert.ok(half > 480 && half < 640, "halfway by ear: " + half);
  await page.getByLabel("Glide length").selectOption("2");
  await page.getByRole("button", { name: "Glide", exact: true }).click();
  await page.waitForFunction(() => +document.querySelector(".field").getAttribute("aria-valuenow") === 100, null, { timeout: 12000 });
  await page.waitForTimeout(300);
  assert.equal(+(await cutoff.inputValue()), 100);
  assert.ok((await loudest(page)) > -45);
  assert.equal(await page.locator(".error").count(), 0);
  await page.context().close();
  return "glide";
}

async function tablet() {
  const page = await open({ viewport: { width: 744, height: 1133 }, hasTouch: true, isMobile: true });
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  page.on("dialog", (d) => d.accept("Dust"));
  const fits = async (where) => {
    const [wide, room] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(wide <= room, where + " is " + wide + " wide in " + room);
  };
  await fits("Code");
  await page.locator(".workspaces button", { hasText: "Patch" }).tap();
  await page.locator(".gallery button", { hasText: "First Light" }).tap();
  await page.locator("[data-module=chords]").waitFor();
  await page.waitForTimeout(500);
  await fits("Patch");
  await page.getByTitle("Select by dragging").tap();
  for (const type of ["chords", "synth"]) {
    await page.locator(`[data-module=${type}] .title`).first().tap({ position: { x: 20, y: 6 } });
    await page.waitForTimeout(200);
  }
  await page.getByTitle("Make one instrument of these").tap();
  await page.locator(".instrument").waitFor();
  assert.equal(await page.locator(".module.off").count(), 0, "tools that appear are not pressed");
  await page.locator(".workspaces button", { hasText: "Live" }).tap();
  await fits("Live");
  await page.context().close();
  return "tablet";
}

try {
  for (const name of await Promise.all([first(), glide(), tablet()])) console.log("ok", name);
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
