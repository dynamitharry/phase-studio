// On a telephone, and beside the library: every place can be reached with a thumb, and the page is as wide and as high as the glass.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
const walk = async (width, height) => {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), page = await c.newPage(), bad = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => bad.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  /** What is wider than the glass makes the browser show everything smaller. */
  const fits = async (where) => {
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth, innerHeight, document.documentElement.scrollHeight]);
    assert.deepEqual(r, [width, width, height, height], where + " is as large as the glass");
  };
  /** Wholly on the glass, and what a finger would meet there. */
  const met = async (l, what) => {
    assert.ok(await l.evaluate((e) => {
      const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      return q.left >= -1 && q.right <= innerWidth + 1 && q.top >= -1 && q.bottom <= innerHeight + 1 && (t === e || e.contains(t));
    }), what + " can be pressed");
  };
  await page.getByRole("button", { name: "Patch", exact: true }).tap();
  await page.locator(".gallery button", { hasText: "First Light" }).first().tap();
  await page.locator(".module").first().waitFor();
  for (const v of ["Patch", "Desk", "Live", "Panel", "Space", "Code"]) {
    const k = page.locator(".workspaces").getByRole("button", { name: v, exact: true });
    await met(k, v);
    await k.tap();
    await fits(v);
    for (const n of ["Library", "Reference", "Sounds", "Import"]) await met(page.locator("header").getByTitle(n, { exact: true }), `${n} in ${v}`);
    await met(page.locator("header .bordered"), `Export in ${v}`);
    await met(page.locator(".play").first(), `Play in ${v}`);
  }
  for (const n of ["Reference", "Sounds"]) {
    await page.locator("header").getByTitle(n, { exact: true }).tap();
    await fits(n);
    const shut = page.getByRole("button", { name: "Close library" });
    await met(shut, `The way out of ${n}`);
    // A press in it is for what is there, and does not put it away.
    await page.getByRole("button", { name: n === "Reference" ? "Sounds" : "Reference", exact: true }).last().tap();
    await met(shut, `The way out of ${n}, after a press in it`);
    await shut.tap();
    assert.equal(await shut.count(), 0, n + " is put away");
  }
  // What does not fit in the row of the patch is drawn into sight.
  await page.getByRole("button", { name: "Patch", exact: true }).tap();
  const last = page.locator(".tools:visible > button").last();
  await last.scrollIntoViewIfNeeded();
  await met(last, "The last key of the patch");
  // The editors, and the places that are opened with one press more.
  for (const [n, word] of [["Motion Lab", "Motion Lab"], ["Sound Lab", "Sound Lab"], ["Logic Lab", "Logic Lab"], ["Shader Lab", "Shader"], ["World Lab", "World"]]) {
    await page.locator(".tools:visible .add").first().tap();
    await page.getByPlaceholder("Find a module").fill(word);
    await page.locator("button", { hasText: new RegExp("^\\s*" + word, "i") }).first().tap();
    await page.getByRole("button", { name: /^(Open|See|Shape).*(Lab|World|sound|does|inside)/ }).first().tap();
    const back = page.getByRole("button", { name: /^(Back to )?Patch$/ }).last();
    await back.waitFor();
    await fits(n);
    await met(back, `The way out of ${n}`);
    await back.tap();
    await page.waitForTimeout(200);
  }
  await page.getByRole("button", { name: "Space", exact: true }).tap();
  await page.getByRole("button", { name: "Turn the room on" }).tap();
  await fits("Space with a room");
  await page.locator(".totakes").scrollIntoViewIfNeeded();
  await page.locator(".totakes").tap();
  await fits("Takes");
  assert.deepEqual(bad, []);
  await c.close();
};
/** On a large screen as well: looking something up, and finding a sound. */
const lookup = async () => {
  const c = await b.newContext({ viewport: { width: 1280, height: 820 }, serviceWorkers: "block" }), page = await c.newPage();
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  const side = page.getByRole("complementary", { name: "Strudel library" });
  await page.getByTitle("Reference", { exact: true }).click();
  await side.getByPlaceholder(/find/i).click({ timeout: 5000 });
  await page.keyboard.type("juxBy");
  await side.getByText("juxBy", { exact: true }).first().click({ timeout: 5000 });
  assert.equal(await side.count(), 1, "it stays while it is read");
  await page.mouse.click(300, 500);
  assert.equal(await side.count(), 0, "and goes when something else is pressed");
  await c.close();
};
/** The library stands beside the patch, and the row of the patch has to do with what is left. */
const beside = async () => {
  const c = await b.newContext({ viewport: { width: 1440, height: 820 }, serviceWorkers: "block" }), page = await c.newPage();
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: "First Light" }).first().click();
  await page.locator(".module").first().waitFor();
  await page.getByTitle("Library", { exact: true }).click();
  for (const width of [1180, 1240, 1280, 1366, 1440, 1600, 1728, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    await page.waitForTimeout(150);
    const ends = await page.locator(".tools:visible > button").last().evaluate((e) => e.getBoundingClientRect().right);
    assert.ok(ends <= width, `At ${width} the last key ends at ${ends}`);
  }
  // Nothing lies under it in the other places either, and the halves are still divided where one points.
  await page.setViewportSize({ width: 1280, height: 820 });
  const edge = await page.locator("main").evaluate((e) => e.getBoundingClientRect().left);
  for (const v of ["Code", "Live", "Panel", "Space"]) {
    await page.locator(".workspaces").getByRole("button", { name: v, exact: true }).click();
    assert.equal(await page.locator("main").evaluate((e) => e.getBoundingClientRect().left), edge, v + " steps aside as the patch does");
  }
  assert.ok(edge > 400);
  await page.locator(".workspaces").getByRole("button", { name: "Code", exact: true }).click();
  const grip = page.getByRole("button", { name: "Resize editor" }), q = await grip.boundingBox();
  await page.mouse.move(q.x + 4, 500);
  await page.mouse.down();
  await page.mouse.move(850, 500, { steps: 4 });
  await page.mouse.up();
  assert.ok(Math.abs((await grip.boundingBox()).x - 850) < 12, "the divider is where it was let go");
  await c.close();
};
const tests = { lookup, beside, upright: () => walk(390, 844), narrow: () => walk(360, 740), lying: () => walk(844, 390) };
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, e.stack ?? e); }
}
await b.close();
process.exit(bad ? 1 : 0);
