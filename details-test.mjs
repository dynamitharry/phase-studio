// The small things: keys that do what they say, fields that are never left empty, and nothing drawn outside where it belongs.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
const open = async (patch) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" }), page = await c.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  if (patch) {
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator(".gallery button", { hasText: patch }).first().click();
    await page.locator(".module").first().waitFor();
  }
  return { page, done: () => c.close() };
};
const to = (page, name) => page.locator(".workspaces").getByRole("button", { name, exact: true }).click();
/** The space bar after a slider, the divider, and the tempo. */
const keys = async () => {
  const { page, done } = await open(), play = page.locator(".play").first();
  await page.getByLabel("Master volume").click();
  await page.keyboard.press("Space");
  await page.locator('.play[title="Pause"]').waitFor();
  await page.keyboard.press("Space");
  await page.locator('.play[title="Play"]').waitFor();
  assert.match(await play.textContent(), /Play/);
  const split = () => page.locator("main").evaluate((e) => e.style.getPropertyValue("--split")), was = await split();
  await page.locator(".resize").focus();
  for (const k of ["Shift", "a", "ArrowUp"]) await page.keyboard.press(k);
  assert.equal(await split(), was, "only the arrows move the divider");
  await page.keyboard.press("ArrowRight");
  assert.equal(parseFloat(await split()), parseFloat(was) + 1);
  const bpm = page.getByLabel("BPM", { exact: true }).first();
  for (const [typed, shown] of [["97", "97"], ["", "97"], ["9999", "400"], ["9999", "400"], ["-5", "20"]]) {
    await bpm.fill(typed);
    await bpm.press("Enter");
    await bpm.blur();
    assert.equal(await bpm.inputValue(), shown, `"${typed}" is shown as ${shown}`);
  }
  await done();
};
/** A file that is no project says so in words, and leaves everything as it was. */
const files = async () => {
  const { page, done } = await open(), name = await page.locator(".project strong").textContent();
  for (const [file, text] of [["torn.json", "{not json"], ["other.json", "{}"]]) {
    await page.locator("header input[type=file]").setInputFiles({ name: file, mimeType: "application/json", buffer: Buffer.from(text) });
    await page.getByRole("button", { name: "Open", exact: true }).last().click();
    await page.getByText(file + " is not a project from Phase").first().waitFor();
    assert.equal(await page.locator(".project strong").textContent(), name);
  }
  await done();
};
/** Every module fills its frame, whatever it is called. */
const frames = async () => {
  const { page, done } = await open("First Light");
  const loose = await page.evaluate(() => [...document.querySelectorAll(".module")].filter((m) => { const s = getComputedStyle(m); return parseFloat(s.paddingLeft) || parseFloat(s.borderLeftWidth) || parseFloat(s.marginTop); }).map((m) => m.dataset.module));
  assert.deepEqual(loose, []);
  assert.ok(await page.locator('.module[data-module="chance"]').count(), "one of them is a Chance");
  await done();
};
/** What is in a row stays in the row, also where there is half as much room. */
const rows = async () => {
  const { page, done } = await open("First Light");
  await page.getByTitle("Library", { exact: true }).click();
  const shelf = page.getByRole("complementary", { name: "Library", exact: true }), last = await shelf.locator(".tab").last().evaluate((e) => e.getBoundingClientRect().right), next = await shelf.getByRole("button", { name: "Projects", exact: true }).evaluate((e) => e.getBoundingClientRect().left);
  assert.ok(last <= next, `Exchange ends at ${last}, and Projects begins at ${next}`);
  await shelf.getByRole("button", { name: "Close the library" }).click();
  await to(page, "Code");
  await page.getByRole("button", { name: "Arrange", exact: true }).first().click();
  const bar = page.locator(".ar-bar").first();
  await bar.waitFor();
  await page.waitForTimeout(300);
  assert.ok((await bar.boundingBox()).height < 45, "the keys of Arrange are in one row");
  // Whatever is given up when it is narrow, it is not the names.
  for (const width of [1440, 1100, 820]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(250);
    const names = await page.locator(".ar-row button.ar-name").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
    assert.ok(names.length === 3 && names.every((w) => w > 36), `The names can be read at ${width}: ${names}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // A long line that is indented begins on the row of its number.
  const lines = await page.locator(".cm-lead").evaluateAll((all) => all.map((e) => new Set([...e.getClientRects()].map((q) => Math.round(q.top))).size));
  assert.ok(lines.length > 3);
  assert.ok(lines.every((n) => n === 1), "no indent is left alone on a row: " + lines);
  await done();
};
const tests = { keys, files, frames, rows };
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, e.stack ?? e); }
}
await b.close();
process.exit(bad ? 1 : 0);
