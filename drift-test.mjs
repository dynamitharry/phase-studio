// Drift: choosing scenes, saving the choice and changing on its own. ~45 s.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(16000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await p.goto(process.env.URL || "http://localhost:5173/");
  await p.locator(".lane").nth(4).waitFor();
  const select = p.getByLabel("Visualization");
  const button = p.getByTitle("Drift between visuals");
  const menu = p.getByRole("dialog", { name: "Drift" });
  const shot = (name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.jpg`, type: "jpeg" });
  await button.click();
  await shot("menu-panel");
  await menu.getByRole("button", { name: "None" }).click();
  assert.ok(await menu.getByText("Pick at least two").isVisible());
  for (const name of ["Galaxy", "Night Drive"]) await menu.getByLabel(name).check();
  await menu.getByLabel("Change every").selectOption("30");
  await menu.getByLabel("Change visuals automatically").check();
  await p.keyboard.press("Escape");
  assert.equal(await menu.count(), 0);
  await select.selectOption("Galaxy");
  await p.reload();
  await p.locator(".lane").nth(4).waitFor();
  assert.equal(await button.getAttribute("aria-pressed"), "true");
  await p.getByTitle("Play", { exact: true }).click();
  const began = Date.now();
  await p.getByTitle("Fullscreen visuals").click();
  await button.click();
  await p.waitForTimeout(700);
  assert.equal(await menu.getByRole("checkbox", { checked: true }).count(), 3);
  await shot("menu-stage");
  await p.locator(".drift-shade").click({ position: { x: 20, y: 400 } });
  await p.waitForTimeout(24000);
  assert.equal(await select.inputValue(), "Galaxy");
  await p.waitForFunction(() => document.querySelector('[aria-label="Visualization"]').value === "Night Drive", null, { polling: 50 });
  const took = (Date.now() - began) / 1000;
  assert.ok(took >= 29, "changed after " + took);
  const veil = () => p.locator(".veil").evaluate((el) => +getComputedStyle(el).opacity);
  await p.waitForTimeout(500);
  assert.ok((await veil()) > 0.2);
  await shot("fade-1");
  await p.waitForTimeout(500);
  await shot("fade-2");
  await p.waitForTimeout(2200);
  assert.equal(await veil(), 0);
  await shot("fade-3");
  await select.selectOption("Aurora");
  assert.equal(await select.inputValue(), "Aurora");
  assert.deepEqual(errors, []);
  console.log("drift changed after", took.toFixed(1), "s PASS");
} finally {
  await b.close();
}
