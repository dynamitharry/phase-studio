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
  // From far off the button shows once the module is pointed at.
  const edit = async (type) => {
    await page.locator(`[data-module=${type}]`).first().hover();
    await page.locator(`[data-module=${type}] .detail`).first().click();
  };
  await edit("chords");
  const panel = page.getByLabel("Instrument details");
  await panel.getByText("Custom", { exact: true }).click();
  await panel.getByText("+2", { exact: true }).click();
  await panel.getByLabel("Close editor").click();
  await edit("drums");
  await panel.getByText("solo", { exact: true }).click();
  await panel.getByLabel("Close editor").click();
  await page.locator(".tools button", { hasText: "Code" }).click();
  await page.waitForTimeout(600);
  const code = await page.locator(".drawer pre").innerText();
  assert.match(code, /timeCat/);
  assert.match(code, /\.FX\(/);
  // One drag in the panel is one step back.
  await edit("chords");
  const slider = await panel.getByLabel("Spread").boundingBox();
  await page.waitForTimeout(500);
  const before = await page.locator(".drawer pre").innerText();
  await page.mouse.move(slider.x + 4, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(slider.x + slider.width - 4, slider.y + slider.height / 2, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  assert.notEqual(await page.locator(".drawer pre").innerText(), before);
  await page.getByTitle("Undo", { exact: true }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator(".drawer pre").innerText(), before);
  await panel.getByLabel("Close editor").click();
  // A melody is played in, and stands still between the notes.
  await page.getByTitle("Stop", { exact: true }).click();
  await page.locator(".tools button", { hasText: "Add" }).click();
  await page.locator(".palette .list button", { has: page.locator("strong", { hasText: /^Steps$/ }) }).click();
  await edit("steps");
  const stage = await page.locator(".stage").boundingBox(),
    box = await panel.boundingBox();
  assert.ok(box.y >= stage.y && box.x + box.width <= stage.x + stage.width, "the panel stays on the canvas");
  await panel.getByText("Play in", { exact: true }).click();
  const modules = await page.locator(".module").count();
  for (const key of ["a", "d", "g", "k"]) await page.keyboard.press(key);
  for (const [i, d] of [0, 2, 4, 7].entries())
    assert.match(await panel.getByLabel(`Step ${i + 1} degree ${d}`, { exact: true }).getAttribute("class"), /\bon\b/);
  await page.keyboard.press("Backspace");
  assert.doesNotMatch(await panel.getByLabel("Step 4 degree 7", { exact: true }).getAttribute("class"), /\bon\b/);
  assert.equal(await page.locator(".module").count(), modules, "the keys play and do nothing else");
  console.log("ok edit panel, undo and playing in");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
