// Publishing at an Exchange with passkeys, as Studio sees it: what it tells the page there, whom it
// listens to, and that it never makes a key or keeps anything about who is signed in. The Exchange is
// a stand-in. phase-exchange tries the two real ones together in its test/site.mjs.
//   URL=http://localhost:5173 node handoff-test.mjs [talks] [key] [without]
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { webcrypto as wc } from "node:crypto";
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173",
  b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) }));
/** What the page there does is written in each test. It keeps what it hears. */
const PAGE = `<!doctype html><title>There</title><script>self.got = []; self.request = location.hash.slice(3); addEventListener("message", (e) => got.push({ origin: e.origin, ...e.data })); self.tell = (type, more = {}, request = self.request) => opener.postMessage({ phaseHandoff: 1, request, type, ...more }, "*");</script>`;
async function there(can) {
  const asked = [], server = createServer((q, r) => {
    asked.push({ way: q.url, method: q.method, signed: !!q.headers.authorization, cookie: q.headers.cookie });
    r.setHeader("access-control-allow-origin", "*"), r.setHeader("access-control-allow-headers", "authorization, content-type");
    if (/^\/(publish|you)/.test(q.url)) return r.setHeader("content-type", "text/html"), r.end(PAGE);
    r.setHeader("content-type", "application/json"), q.resume(), r.end(JSON.stringify(q.method === "OPTIONS" ? {} : q.url === "/v1/status" ? { can } : q.method === "POST" ? { id: "by-the-key-1" } : { items: [] }));
  });
  await new Promise((d) => server.listen(0, "127.0.0.1", d));
  return { asked, at: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
async function studio(at) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), page = await c.newPage(); page.setDefaultTimeout(9000), page.wrong = [], page.on("pageerror", (e) => page.wrong.push(e.message));
  await page.addInitScript((at) => { try { localStorage.setItem("phase-met", "1"), localStorage.setItem("phase-exchange", at); } catch {} }, at);
  await page.goto(url + "/"), await page.locator(".lane").nth(3).waitFor({ timeout: 30000 }), await page.getByTitle("Library", { exact: true }).click();
  return page;
}
const wrap = async (page) => { await page.locator(".stock .row", { has: page.locator("b", { hasText: /^Midnight Drift$/ }) }).first().click(), await page.getByRole("button", { name: "Make a package" }).click(); const p = page.locator(".paper"); await p.getByLabel("Made by").fill("Tove"), await p.locator("select").first().selectOption("CC BY 4.0"); return p; },
  opened = async (page, button) => { const [w] = await Promise.all([page.context().waitForEvent("page", { timeout: 9000 }), button.click()]); await w.waitForFunction(() => self.tell); return w; },
  heard = (w, type) => w.waitForFunction((t) => self.got.find((m) => m.type === t), type).then((h) => h.evaluate((m) => ({ ...m, bytes: m.bytes?.byteLength }))),
  hasKey = (page) => page.evaluate(() => new Promise((ok) => { const q = indexedDB.open("keyval-store"); q.onerror = () => ok(false); q.onsuccess = () => { try { const g = q.result.transaction("keyval").objectStore("keyval").getAllKeys(); g.onsuccess = () => (q.result.close(), ok(g.result.includes("phase-maker"))); } catch { ok(false); } }; }));
/** The file that Save my key makes, with a key made here. */
async function keyFile() { const k = await wc.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]); return { pub: k.publicKey, file: { name: "key.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ kind: "phase-maker-key", version: 1, secret: await wc.subtle.exportKey("jwk", k.privateKey) })) } }; }
const tests = {
  async talks() {
    const x = await there(["pages", "passkeys"]), page = await studio(x.at), p = await wrap(page), press = p.locator("button", { hasText: /^Publish it$/ });
    let w = await opened(page, press); await p.getByText("Go on in the window that opened").waitFor(), assert.match(w.url(), /\/publish#r=[0-9a-f]{32}$/);
    // Another word, and another window with the right word, get nothing.
    const word = await w.evaluate(() => self.request); await w.evaluate(() => self.tell("ready", {}, "0".repeat(32)));
    await page.evaluate((r) => postMessage({ phaseHandoff: 1, request: r, type: "published", id: "not-a-real-one" }, "*"), word), await w.waitForTimeout(400), assert.deepEqual(await w.evaluate(() => self.got), []), assert.equal(await p.locator("a[href*='not-a-real-one']").count(), 0);
    await w.evaluate(() => self.tell("ready")); const offer = await heard(w, "offer"), sent = await heard(w, "package"); assert.equal(offer.op, "new"), assert.equal(offer.key, undefined), assert.ok(sent.bytes > 300), assert.equal(sent.origin, new URL(url).origin);
    // Closed there. The draft is as it was, and nothing was sent by Studio itself.
    await w.close(), await press.and(page.locator(":enabled")).waitFor(), assert.equal(await p.getByLabel("Made by").inputValue(), "Tove"), assert.ok(!x.asked.some((a) => a.method === "POST" || a.signed || a.cookie));
    // A window that never says anything: the way with a file is told.
    w = await opened(page, press), await w.close(), await p.getByText("could not be reached from here").waitFor();
    w = await opened(page, press), await w.evaluate(() => self.tell("ready")), await heard(w, "package"), await w.evaluate(() => (self.tell("published", { id: "<b>no</b>" }), self.tell("published", { id: "abcdefgh1234" }))), await p.locator("a[href$='/i/abcdefgh1234']").waitFor();
    assert.equal(await hasKey(page), false, "No key was made"), assert.deepEqual(page.wrong, []), x.close();
  },
  async key() {
    const x = await there(["pages", "passkeys"]), page = await studio(x.at), k = await keyFile();
    await page.locator(".stock .tab", { hasText: "Exchange" }).click(), await page.getByRole("button", { name: "Yours", exact: true }).click(), await page.getByText("Nothing here needs you to sign in").waitFor(), assert.ok(!x.asked.some((a) => a.signed)), assert.equal(await hasKey(page), false);
    await page.locator(".exchange input[type=file]").setInputFiles(k.file), await page.getByRole("button", { name: "Save my key" }).waitFor();
    const w = await opened(page, page.getByRole("button", { name: "Open your page" })); await w.evaluate(() => self.tell("ready")); const { key } = await heard(w, "offer"); assert.match(key, /^[0-9a-f]{32}$/), assert.ok(!JSON.stringify(await w.evaluate(() => self.got)).includes('"d"'), "The secret is not told");
    // The key signs once somebody has said yes, for this place, and for what was asked.
    const no = page.getByRole("button", { name: /Cancel|Never mind|Keep/ }), challenge = "a".repeat(43); await w.evaluate((c) => self.tell("prove", { challenge: c }), challenge), await page.getByText("Let your passkey use this key?").waitFor(), assert.equal(await w.evaluate(() => self.got.some((m) => m.type === "proof")), false);
    await no.first().click(), assert.equal((await heard(w, "proof")).sign, undefined), await w.evaluate((c) => (self.got.length = 0, self.tell("prove", { challenge: c })), challenge), await agree(page); const proof = await heard(w, "proof");
    assert.ok(await wc.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k.pub, Buffer.from(proof.sign, "base64url"), new TextEncoder().encode(["phase-exchange-link", "1", x.at, key, challenge].join("\n")))), await w.close();
    assert.deepEqual(page.wrong, []), x.close();
  },
  /** An Exchange without passkeys goes on as before, and nothing at all is asked of one that is not there. */
  async without() {
    const x = await there(["pages"]), page = await studio(x.at), p = await wrap(page); await p.locator("button", { hasText: /^Publish it$/ }).click(), await agree(page), await p.locator("a[href$='/i/by-the-key-1']").waitFor(), assert.ok(x.asked.some((a) => a.method === "POST" && a.signed)), assert.equal(page.context().pages().length, 1);
    const alone = await studio("http://127.0.0.1:9"), q = await wrap(alone); await q.getByRole("button", { name: "Make the file" }).click(), await q.getByRole("link", { name: /^Save/ }).waitFor(), assert.equal(await hasKey(alone), false), assert.deepEqual([...page.wrong, ...alone.wrong], []), x.close();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok", name);
await b.close();
console.log("handoff passed");
process.exit(0);
