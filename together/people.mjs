// Somebody with a song, a server for the room, and others with telephones. For the tests of Play together.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { standIn } from "../hum-sound.mjs";
import { build } from "esbuild";
import { serve } from "./local.mjs";
/** Each test says which browser it wants, so that checks.mjs can see it. */
let kind, wk = false;
export const by = (one, other, isWebKit) => ((wk = isWebKit), (kind = wk ? other : one));
export const url = process.env.URL || "http://localhost:5173", failures = [];
let browser;
export const started = async () => (browser ??= await (wk ? kind.launch({ executablePath: process.env.WEBKIT_PATH }) : kind.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] })));
export const pause = (ms = 80) => new Promise((r) => setTimeout(r, ms));
export const until = async (fits, what, ms = 12000) => { for (const end = Date.now() + ms; ; await pause(60)) { if (await fits()) return; assert.ok(Date.now() < end, what); } };
/** A server, somebody with a song, and a way in for others. */
export async function gathered({ example = "Undertow", init } = {}) {
  const server = await serve(0), at = "http://localhost:" + server.port, b = await started();
  const page = async (size, sound) => {
    const c = await b.newContext({ viewport: size, hasTouch: size.width < 500, serviceWorkers: "block" }), p = await c.newPage();
    p.setDefaultTimeout(15000), p.on("pageerror", (e) => failures.push(e.message));
    if (sound) await standIn(p, sound);
    await p.addInitScript((at) => { localStorage.setItem("phase-met", "1"); localStorage.setItem("phase-together", at); }, at);
    // What goes over the line, and the line itself. The page counts what it asks for, and a test may ask in between.
    await p.addInitScript(() => {
      window.lines = [], (window.sent = []), (window.count = 0);
      const s = WebSocket.prototype.send, on = Object.getOwnPropertyDescriptor(WebSocket.prototype, "onmessage");
      WebSocket.prototype.send = function (m) {
        if (!window.lines.includes(this)) window.lines.push(this);
        const t = JSON.parse(m), list = t.say && ["do", "slot", "act", "curve"].map((k) => t.say[k]).find(Array.isArray);
        if (list) (list[0] *= 1000), (window.count = list[0]), (m = JSON.stringify(t));
        if (t.say?.take) window.taken = t.say.take;
        return window.sent.push(m.length), s.call(this, m);
      };
      Object.defineProperty(WebSocket.prototype, "onmessage", { ...on, set(f) { on.set.call(this, (e) => { const t = JSON.parse(e.data), k = t.tell?.did; if (k?.[0]) k[0] = k[0] % 1000 ? 0 : k[0] / 1000; f.call(this, k ? { data: JSON.stringify(t) } : e); }); } });
      /** Something that the page itself would not say. */
      window.say = (m) => { const key = Object.keys(m)[0]; if (Array.isArray(m[key]) && ["do", "slot", "act", "curve"].includes(key)) m[key] = [++window.count, ...m[key]]; s.call(window.lines.at(-1), JSON.stringify({ say: m })); };
    });
    if (init) await p.addInitScript(init);
    return p;
  };
  const host = await page({ width: 1440, height: 900 });
  await host.addInitScript(() => {
    window.told = [];
    for (const of of [OscillatorNode, AudioBufferSourceNode, ConstantSourceNode]) { const s = of.prototype.start; of.prototype.start = function (t, ...more) { if (this.context instanceof AudioContext) window.told.push([t || this.context.currentTime, this.buffer?.duration ?? 0, this.playbackRate?.value ?? 1, this.context.currentTime]); return s.call(this, t, ...more); }; }
  });
  await host.goto(url), await host.locator(".lane").first().waitFor({ timeout: 30000 });
  await host.getByRole("button", { name: "Patch", exact: true }).click(), await host.locator(example ? ".gallery button" : ".begin", { hasText: example || "Start with one synth" }).first().click(), await host.locator('[data-module="mixer"]').waitFor();
  await host.getByTitle("Play together").click(), await host.getByRole("button", { name: "Open a room" }).click();
  const side = host.locator(".together");
  await until(async () => /^[A-Z2-9]{3} [A-Z2-9]{3}$/.test((await side.locator(".code").textContent().catch(() => "")) ?? "") && !(await side.locator(".why").count()), "the room is open");
  const code = (await side.locator(".code").textContent()).replace(" ", "");
  return {
    server, at, host, side, code, page,
    async guest(name, sound, size = { width: 390, height: 780 }) {
      const p = await page(size, sound);
      await p.goto(url.replace(/\/$/, "") + "/join/#" + code), await p.getByLabel("What are you called?").fill(name), await p.getByRole("button", { name: "Come in" }).click(), await p.getByText(/What do you want to play|Who do you want to be/).first().waitFor();
      return p;
    },
    level: async () => parseFloat((await host.locator(".db").textContent()).replace("−∞", "-200")),
    async loudest(ms = 1000) { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await pause(40)) top = Math.max(top, await this.level()); return top; },
    async done() { await host.context().close(); await server.stop(); },
  };
}
export const finish = () => browser?.close();

// --- what is asked of a page ---------------------------------------------------------------
/** Some of the source, to be read without a browser. */
export const bundle = async (contents) => { const made = await build({ stdin: { contents, resolveDir: ".", loader: "ts" }, bundle: true, write: false, format: "esm", platform: "node", packages: "external", define: { "import.meta.env": "{}" } }); return import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")); };
/** The song as it is saved, with nothing of what is on trial. */
export const saved = (h) => h.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); q.onsuccess = () => { const s = q.result; r.result.close(); ok(JSON.parse(JSON.stringify(s.list.find((k) => k.id === s.id).patch))); }; }; }));
/** All of the song as it is saved. */
export const whole = (h) => h.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); q.onsuccess = () => { const s = q.result; r.result.close(); ok(JSON.parse(JSON.stringify(s.list.find((k) => k.id === s.id)))); }; }; }));
/** What is patched, without the code that is made from it. */
export const bare = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v !== "string"));
export const node = (p, type) => p.nodes.find((n) => n.type === type);
/** Take a part, and go to one of the views it has. */
export async function takes(p, name, view) {
  await p.locator(".part", { has: p.locator("b", { hasText: new RegExp("^" + name + "$") }) }).click();
  if (view) await p.getByRole("tab", { name: view }).click();
}
/** The notes on a telephone, from left to right: step and height. */
export const notes = (p) => p.locator(".roll .note").evaluateAll((all) => all.filter((e) => e.parentElement).map((e) => { const g = e.parentElement.getBoundingClientRect(), b = e.getBoundingClientRect(), cols = +getComputedStyle(e.parentElement).getPropertyValue("--cols"), rows = +getComputedStyle(e.parentElement).getPropertyValue("--rows"); return [Math.round(((b.x - g.x) / g.width) * cols), rows - 1 - Math.round(((b.y - g.y) / g.height) * rows), Math.round((b.width / g.width) * cols)]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
export async function spot(p, at, up, part = 0.3) {
  const g = await p.locator(".roll .grid").boundingBox(), [cols, rows] = await p.locator(".roll .grid").evaluate((e) => ["--cols", "--rows"].map((k) => +getComputedStyle(e).getPropertyValue(k)));
  return [g.x + ((at + part) / cols) * g.width, g.y + ((rows - 1 - up + 0.5) / rows) * g.height];
}
export async function drag(p, from, to) { await p.mouse.move(...from), await p.mouse.down(); if (to) await p.mouse.move(...to, { steps: 6 }); await p.mouse.up(); }
export const same = async (read, want, what) => { let got; await until(async () => JSON.stringify((got = await read())) === JSON.stringify(want), what, 8000).catch((e) => { throw new Error(`${e.message}\n got ${JSON.stringify(got)}\nwant ${JSON.stringify(want)}`); }); };
/** What the module in the patch has, from its own editor: [step, degree]. */
export const inPatch = (h) => h.locator('aside[aria-label="Instrument details"] button.on[aria-label*=" degree "]').evaluateAll((all) => all.map((e) => e.getAttribute("aria-label").match(/\d+/g).map(Number)).map(([a, b]) => [a - 1, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
export const editor = async (h, type) => { await h.locator(`[data-module="${type}"] .detail`).first().evaluate((e) => e.click()), await h.getByLabel("Instrument details").waitFor(); };
export const play = async (h) => { await h.locator('.play[title="Play"]').click(), await h.locator('.play[title="Pause"]').waitFor(); };
export const sayYes = async (h, name) => { await h.getByRole("dialog").getByRole("button", { name, exact: true }).click(); };
