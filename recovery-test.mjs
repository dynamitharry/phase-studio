// What becomes of the projects when something goes wrong: they are never written over with nothing.
// node recovery-test.mjs [unread] [damaged] [full] [windows] [everything] [--webkit]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) }));
const base = (kind, what) => `new Promise((ok, no) => { const q = indexedDB.open("keyval-store"); q.onsuccess = () => { const s = q.result.transaction("keyval", "${kind}").objectStore("keyval"); (${what})(s, (v) => { q.result.close(); ok(v); }); }; q.onerror = no; })`;
const kept = (page, key = "phase-v1") => page.evaluate(base("readonly", `(s, done) => { const g = s.get(${JSON.stringify(key)}); g.onsuccess = () => done(g.result); }`));
const change = (page, how) => page.evaluate(base("readwrite", `(s, done) => { const g = s.get("phase-v1"); g.onsuccess = () => { let v = g.result; v = (${how})(v) ?? v; s.put(v, "phase-v1").onsuccess = () => done(1);
  // Phase saves when its page goes, and would mend it.
  IDBObjectStore.prototype.put = function () { throw Error("no more"); }; }; }`));
async function start(c, before) {
  const page = await c.newPage(); page.setDefaultTimeout(15000);
  await page.addInitScript(() => localStorage.setItem("phase-met", "1")); if (before) await page.addInitScript(before);
  await page.goto(url), await page.locator(".project").waitFor(), await page.locator(".save", { hasText: /Saved locally|Not saved/ }).waitFor({ state: "attached", timeout: 40000 });
  return page;
}
const called = async (page, name) => { await page.locator(".project").click(), await page.locator(".menu button", { hasText: "Rename" }).click(), await agree(page, name), await page.waitForTimeout(500); };
const names = async (page) => (await kept(page)).list.map((p) => p.name);
const tests = {
  async unread() {
    const c = await b.newContext(), first = await start(c); await called(first, "Precious"), assert.ok((await names(first)).includes("Precious")); await first.close();
    // The browser says no to every reading of them.
    const page = await start(c, () => { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function (k) { if (k === "phase-v1" && !window.well) throw new DOMException("no", "UnknownError"); return g.call(this, k); }; });
    await page.locator(".kept", { hasText: "could not be read" }).waitFor(), await called(page, "Made meanwhile"), await page.evaluate(() => (window.well = true));
    assert.ok((await names(page)).includes("Precious"), "What was there is still there"), assert.ok(!(await names(page)).includes("Made meanwhile"));
    const saved = page.waitForEvent("download"); await page.getByRole("button", { name: "Save this one to a file" }).click(); assert.equal(JSON.parse(readFileSync(await (await saved).path(), "utf8")).name, "Made meanwhile");
    await page.close();
    // Once is not enough to give up.
    const again = await start(c, () => { let n = 0; const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function (k) { if (k === "phase-v1" && !n++) throw new DOMException("no", "UnknownError"); return g.call(this, k); }; });
    assert.equal(await again.locator(".kept").count(), 0), assert.ok((await names(again)).includes("Precious")), await c.close();
  },
  async damaged() {
    const c = await b.newContext(), first = await start(c); await called(first, "Precious"); const id = (await kept(first)).list.find((p) => p.name === "Precious").id; await first.close();
    const second = await start(c), many = (await names(second)).length; await change(second, `(v) => { v.list.find((p) => p.name === "Precious").code = 7; v.list.push({ name: "Half" }); }`), await second.close();
    const page = await start(c), card = page.locator(".kept"); await card.waitFor();
    assert.match(await card.textContent(), /Precious: taken from the copy/), assert.match(await card.textContent(), /Half: could not be opened/);
    assert.equal((await names(page)).length, many), assert.equal(typeof (await kept(page)).list.find((p) => p.id === id).code, "string"), assert.equal((await kept(page, "phase-damaged")).at(-1).was.length, 2);
    await page.getByRole("button", { name: "I see" }).click(), assert.equal(await card.count(), 0); await page.close();
    // All of it, and then there is the copy of last time.
    const third = await start(c); await change(third, `() => ({ list: "gone" })`), await third.close();
    const last = await start(c); await last.locator(".kept").waitFor(), assert.ok((await names(last)).includes("Precious")), await c.close();
  },
  async full() {
    const c = await b.newContext({ viewport: { width: 1024, height: 768 } }), page = await start(c);
    await page.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (window.full) throw new DOMException("full", "QuotaExceededError"); return put.call(this, v, k); }; window.full = true; });
    await called(page, "Too much"), await page.locator(".kept", { hasText: "no room" }).waitFor(), assert.ok(await page.locator(".save.unsaved").isVisible(), "It is seen on a tablet too");
    await page.locator(".kept").getByRole("button", { name: "Close" }).click(), await page.locator(".save.unsaved").click(), await page.locator(".kept").waitFor();
    await page.evaluate(() => (window.full = false)), await called(page, "Room again"), await page.locator(".kept").waitFor({ state: "detached" }), assert.ok((await names(page)).includes("Room again")), await c.close();
  },
  async windows() {
    const c = await b.newContext(), one = await start(c); await called(one, "From the first");
    const two = await start(c); await two.locator(".kept", { hasText: "another window" }).waitFor(), await called(two, "Not kept"), await called(one, "Still the first");
    assert.ok((await names(one)).includes("Still the first")), assert.ok(!(await names(one)).includes("Not kept"));
    await two.getByRole("button", { name: "Go on here" }).click(), await one.locator(".kept", { hasText: "another window" }).waitFor();
    await two.locator(".save", { hasText: "Saved locally" }).waitFor({ state: "attached" }), await called(two, "Now the second"), await called(one, "Too late"), assert.ok((await names(two)).includes("Now the second")), assert.ok(!(await names(two)).includes("Too late"));
    // Closing the one that saves lets another go on, if nothing has changed since it was opened.
    const three = await start(c); await three.locator(".kept").waitFor(), await one.close(), await two.close(), await three.locator(".kept").waitFor({ state: "detached" }), await called(three, "The third"), assert.ok((await names(three)).includes("The third")), await c.close();
  },
  async everything() {
    const c = await b.newContext(), page = await start(c); await called(page, "Precious"); const had = (await names(page)).sort();
    await page.getByTitle("Library", { exact: true }).click(), await page.getByRole("button", { name: "Save a copy of everything" }).click(), await page.locator(".paper .go").click();
    const link = page.locator(".paper a.go"); await link.waitFor({ timeout: 40000 }); const saved = page.waitForEvent("download"); await link.click(); const file = readFileSync(await (await saved).path()); await c.close();
    const other = await b.newContext(), there = await start(other); await there.getByTitle("Library", { exact: true }).click(), await there.locator(".stock input[type=file]").first().setInputFiles({ name: "all.phase", mimeType: "application/zip", buffer: file });
    await there.locator(".paper .go", { hasText: "Bring it back" }).click({ timeout: 30000 }), await there.locator(".paper .go", { hasText: "Close" }).click({ timeout: 30000 }), await there.waitForTimeout(600);
    const now = await names(there); for (const n of had) assert.ok(now.some((k) => k === n || k.startsWith(n)), n + " came back"); await other.close();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await b.close(), console.log("recovery passed");
