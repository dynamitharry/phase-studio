// The start: something to see before the program is here, in the colours that were chosen last,
// and editors that come afterwards without anybody having to wait for them.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
const open = async (keep = {}) => {
  // Without the worker that answers when there is no net, so that a file can be held back here.
  const c = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }), page = await c.newPage();
  await page.addInitScript((keep) => { for (const [k, v] of Object.entries({ "phase-met": "1", ...keep })) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, keep);
  return { page, close: () => c.close() };
};
/** Which file it is that brings an editor: the one that is first asked for when the rest is here. */
const lab = async (page) => {
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: "First Light" }).first().click();
  await page.locator(".module").first().waitFor();
  await page.locator(".tools button", { hasText: "Add" }).first().click();
  await page.getByPlaceholder(/find|search/i).first().fill("motion lab");
  await page.locator("button", { hasText: "Motion Lab" }).first().click();
};
const tests = {
  async picture() {
    const { page, close } = await open({ "phase-theme": "Lagoon", "phase-first": "#041416 #54e2c2" });
    let go;
    const held = new Promise((r) => (go = r));
    await page.route("**/*.js", async (r) => { await held; await r.continue(); });
    await page.goto(url, { waitUntil: "commit" });
    await page.locator("#begins").waitFor();
    assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector("#begins")).fill]), ["rgb(4, 20, 22)", "rgb(84, 226, 194)"], "the colours that were chosen");
    go();
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    assert.equal(await page.locator("#begins").count(), 0, "it is gone when the program is here");
    // Another theme is what the next start looks like.
    await page.getByRole("button", { name: "Themes" }).click();
    await page.locator(".menu button", { hasText: "Ember" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("phase-first")), "#180f0d #ffb175");
    await close();
  },
  async editors() {
    const { page, close } = await open(), late = new Set();
    let started = false, broken = true;
    // Everything that is asked for after the start is an editor or a sheet. There is no net for them yet.
    await page.route("**/_app/immutable/**", (r) => { if (started && broken) { late.add(r.request().url()); return r.abort(); } return r.continue(); });
    await page.addInitScript(() => { const idle = window.requestIdleCallback; window.hold = []; window.requestIdleCallback = (f, o) => (window.hold ? (hold.push(f), 0) : idle ? idle.call(window, f, o) : setTimeout(f, 1)); });
    await page.goto(url);
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    started = true;
    await lab(page);
    await page.getByRole("button", { name: /Open Lab/ }).first().click();
    const wait = page.locator(".fetching");
    await wait.getByText("could not be fetched").waitFor();
    assert.ok(late.size, "it was asked for after the start");
    // The patch is still there, and it can be tried again.
    await wait.getByRole("button", { name: "Back to the patch" }).click();
    await wait.waitFor({ state: "detached" });
    assert.ok(await page.locator(".module").count());
    await page.getByRole("button", { name: /Open Lab/ }).first().click();
    await wait.getByRole("button", { name: "Try again" }).waitFor();
    broken = false;
    await wait.getByRole("button", { name: "Try again" }).click();
    await page.locator("[data-lab=motion]").waitFor();
    assert.equal(await wait.count(), 0);
    await close();
  },
};
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { await test(); console.log("ok", name); } catch (e) { bad++; console.log("NOT OK", name, e.stack ?? e); }
}
await b.close();
process.exit(bad ? 1 : 0);
