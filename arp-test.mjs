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
  await page.locator(".gallery button", { hasText: "Prism Steps" }).click();
  const arp = page.locator("[data-module=arp]");
  await arp.waitFor();
  await page.waitForTimeout(800);
  await arp.screenshot({ path: wk ? "/tmp/arpwk.png" : "/tmp/arp.png" });
  await page.getByTitle("Play", { exact: true }).click();
  await page.waitForTimeout(1800);
  assert.ok(parseFloat(await page.locator(".db").textContent()) > -95, "Arp produces audio");
  const box = await arp.locator(".face").boundingBox();
  const tap = async (x, y) => {
    await page.mouse.click(box.x + (x * box.width) / 400, box.y + (y * box.height) / 284);
    await page.waitForTimeout(350);
  };
  await tap(96, 17);
  await tap(57, 214);
  await tap(57, 250);
  await page.locator(".tools button", { hasText: "Code" }).click();
  await page.waitForTimeout(550);
  const code = await page.locator(".drawer pre").innerText();
  assert.ok(code.includes('.arp("0 1 0 2 1 0 2 1 0 2")'));
  assert.ok(code.includes('.add(n("0 7 7 0 0 0 7 7 7 0"))'));
  assert.match(code, /\.velocity\("0\.5\d? 0\.5 /);
  assert.ok(code.includes(".legato(0.65)"));
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
