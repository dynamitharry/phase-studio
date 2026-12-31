// The start: something to see before the program is here, in the colours that were chosen last,
// and editors that come afterwards without anybody having to wait for them.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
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
    // Everything that is asked for after the start is an editor or a sheet. There is no net for them yet: a server in between hangs up.
    const between = createServer(async (q, a) => {
      if (started && broken && q.url.includes("/_app/immutable/")) return late.add(q.url), q.socket.destroy();
      const r = await fetch(new URL(q.url, url));
      a.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/octet-stream" }).end(Buffer.from(await r.arrayBuffer()));
    });
    await new Promise((ok) => between.listen(0, "127.0.0.1", ok));
    // Nothing is fetched ahead, so that it is the click that asks.
    await page.addInitScript(() => { window.requestIdleCallback = () => 0; });
    await page.goto(`http://127.0.0.1:${between.address().port}/`);
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    started = true;
    await lab(page);
    await page.getByRole("button", { name: /Open Lab/ }).first().click();
    const wait = page.locator(".fetching");
    await wait.getByText("could not be fetched").waitFor();
    assert.ok(late.size, "it was asked for after the start");
    // The patch is still there.
    await wait.getByRole("button", { name: "Back to the patch" }).click();
    await wait.waitFor({ state: "detached" });
    const many = await page.locator(".module").count();
    assert.ok(many);
    // The second time there is only the page itself to ask for again, and nothing is lost by it.
    await page.getByRole("button", { name: /Open Lab/ }).first().click();
    broken = false;
    await Promise.all([page.waitForEvent("load"), wait.getByRole("button", { name: "Load Phase again" }).click()]);
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    if (!(await page.locator(".module").first().isVisible())) await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator(".module").first().waitFor();
    await page.waitForFunction((n) => document.querySelectorAll(".module").length === n, many);
    // Safari goes on remembering that a file was not there, also after this. The patch is whole all the same.
    if (!wk) {
      await page.locator(".module .title", { hasText: "Motion Lab" }).click();
      await page.getByRole("button", { name: /Open Lab/ }).first().click();
      await page.locator("[data-lab=motion]").waitFor();
      assert.equal(await wait.count(), 0);
    }
    await close();
    between.closeAllConnections(), between.close();
  },
  async leaving() {
    // What was done in the last moment is there when somebody comes back.
    const { page, close } = await open();
    await page.goto(url);
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    await lab(page);
    await page.waitForFunction(() => document.querySelectorAll(".module").length > 1);
    const many = await page.locator(".module").count();
    // Safari does not let a page that goes away write to the end, so there it is given the half second that a save takes.
    if (wk) await page.waitForTimeout(600);
    await page.reload();
    await page.locator(".lane").first().waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.waitForFunction((n) => document.querySelectorAll(".module").length === n, many);
    assert.equal(await page.locator(".module .title", { hasText: "Motion Lab" }).count(), 1, "the module that was added last");
    // The code is whole as well, and plays.
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    await page.getByText("Playing").first().waitFor();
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
