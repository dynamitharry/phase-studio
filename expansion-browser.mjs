// The patch workspace from an empty canvas to exported code, in a real browser.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required"],
    }));

const url = process.env.URL || "http://localhost:5173";
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor();
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => console.error(e.message.slice(0, 200)));
  await page.locator(".gallery button", { hasText: "Glass Circuit" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  await page.waitForTimeout(1400);
  console.log("output", await page.locator(".db").textContent());
  assert.ok(parseFloat(await page.locator(".db").textContent()) > -95);
  await page.getByLabel("Edit Chords", { exact: true }).click();
  const panel = page.getByLabel("Instrument details");
  await panel.getByText("Custom", { exact: true }).click();
  await panel.getByText("+2", { exact: true }).click();
  await panel.screenshot({ path: "/tmp/panel.png" });
  await panel.getByLabel("Close editor").click();
  await page.getByLabel("Edit Drums", { exact: true }).click();
  await panel.getByText("solo", { exact: true }).click();
  await panel.getByLabel("Close editor").click();
  await page.locator(".tools button", { hasText: "Code" }).click();
  await page.waitForTimeout(600);
  const code = await page.locator(".drawer pre").innerText();
  assert.match(code, /timeCat/);
  assert.match(code, /\.FX\(/);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
