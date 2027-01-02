// What a room costs the one who has the song: how long each frame takes, how long it is from a
// finger to the sound, and how much goes over the line. Two guests do the same things in the same
// order, so that two versions can be told apart: start each on a port of its own, and give both.
// node together/measure.mjs http://localhost:5198 http://localhost:5199
import { chromium } from "playwright";
import { serve } from "./local.mjs";
const pause = (ms) => new Promise((r) => setTimeout(r, ms)), at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))], SECONDS = 12;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--autoplay-policy=no-user-gesture-required"] });
async function one(url) {
  const server = await serve(0), line = "http://localhost:" + server.port;
  const page = async (size) => {
    const p = await (await browser.newContext({ viewport: size, hasTouch: size.width < 500, serviceWorkers: "block" })).newPage();
    await p.addInitScript((line) => {
      localStorage.setItem("phase-met", "1"), localStorage.setItem("phase-together", line);
      window.over = { sent: 0, sentBytes: 0, came: 0, cameBytes: 0 }, (window.sounds = []), (window.taps = []);
      const now = () => performance.timeOrigin + performance.now(), send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (m) { if (!this.heard) (this.heard = true), this.addEventListener("message", (e) => (window.over.came++, (window.over.cameBytes += e.data.length))); window.over.sent++, (window.over.sentBytes += m.length); return send.call(this, m); };
      for (const of of [OscillatorNode, AudioBufferSourceNode]) { const s = of.prototype.start; of.prototype.start = function (t, ...more) { if (this.context instanceof AudioContext) window.sounds.push(now() + Math.max(0, (t || 0) - this.context.currentTime) * 1000); return s.call(this, t, ...more); }; }
      addEventListener("pointerdown", () => window.taps.push(now()), true);
    }, line);
    return p;
  };
  const host = await page({ width: 1440, height: 900 });
  await host.goto(url), await host.locator(".lane").first().waitFor({ timeout: 30000 });
  await host.getByRole("button", { name: "Patch", exact: true }).click(), await host.locator(".gallery button", { hasText: "Night Drive Home" }).first().click(), await host.locator('[data-module="mixer"]').waitFor();
  await host.getByTitle("Play together").click(), await host.getByRole("button", { name: "Open a room" }).click();
  const code = host.locator(".together .code"); while (!/^[A-Z2-9]{3} [A-Z2-9]{3}$/.test((await code.textContent().catch(() => "")) ?? "")) await pause(100);
  const word = (await code.textContent()).replace(" ", ""), guest = async (name, part) => { const p = await page({ width: 390, height: 780 }); await p.goto(url + "/join/#" + word), await p.getByLabel("What are you called?").fill(name), await p.getByRole("button", { name: "Come in" }).click(), await p.locator(".part", { has: p.locator("b", { hasText: new RegExp("^" + part + "$") }) }).click(); return p; };
  const mira = await guest("Mira", "Bass"), otto = await guest("Otto", "Drums");
  // Nothing plays, so that every sound is from a finger.
  await mira.getByRole("tab", { name: "Play" }).click(); const pad = await mira.locator('[data-pad="4"]').boundingBox(), waits = [];
  for (let i = 0; i < 14; i++) { await host.evaluate(() => (window.sounds.length = 0)), await mira.evaluate(() => (window.taps.length = 0)), await mira.mouse.move(pad.x + 20, pad.y + 20), await mira.mouse.down(), await pause(140), await mira.mouse.up(), await pause(180); const [tap] = await mira.evaluate(() => window.taps), first = await host.evaluate(() => Math.min(...window.sounds)); if (i > 1 && Number.isFinite(first)) waits.push(first - tap); }
  // And now everything at once, for as long in both.
  await mira.getByRole("tab", { name: "Sequence" }).click(), await otto.getByRole("tab", { name: "Sequence" }).click(), await host.locator('.play[title="Play"]').click(), await pause(1500);
  await host.evaluate(() => { window.frames = [], (window.long = 0); new PerformanceObserver((l) => (window.long += l.getEntries().reduce((a, e) => a + e.duration, 0))).observe({ entryTypes: ["longtask"] }); let was = performance.now(); const go = (t) => { window.frames.push(t - was), (was = t), requestAnimationFrame(go); }; requestAnimationFrame(go); });
  for (const p of [host, mira, otto]) await p.evaluate(() => Object.keys(window.over).forEach((k) => (window.over[k] = 0)));
  const g = await mira.locator(".roll .grid").boundingBox(), end = Date.now() + SECONDS * 1000; let did = 0;
  for (let i = 0; Date.now() < end; i++) { const x = g.x + ((i % 6) + 1.3) * (g.width / 8), y = g.y + g.height * (0.2 + (i % 5) * 0.12); await mira.mouse.move(x, y), await mira.mouse.down(), await mira.mouse.move(x, y + 30, { steps: 3 }), await mira.mouse.up(), await otto.locator(`[data-cell="2/${i % 16}"]`).click(), did++; const next = end - (SECONDS * 1000) + did * 300; if (next > Date.now()) await pause(next - Date.now()); }
  const { frames, long, over } = await host.evaluate(() => ({ frames: window.frames.slice(1), long: window.long, over: window.over })), phone = await mira.evaluate(() => window.over);
  const out = { "gestures": did * 2, "frame ms (median, 95 %, longest)": [0.5, 0.95, 1].map((q) => at(frames, q).toFixed(1)).join(" / "), "main thread busy in long tasks, ms per s": (long / SECONDS).toFixed(0), "finger to sound ms (median, longest)": [0.5, 1].map((q) => at(waits, q).toFixed(0)).join(" / "), "host sends, messages/s and kB/s": (over.sent / SECONDS).toFixed(1) + " / " + (over.sentBytes / SECONDS / 1000).toFixed(2), "one guest sends, messages/s and kB/s": (phone.sent / SECONDS).toFixed(1) + " / " + (phone.sentBytes / SECONDS / 1000).toFixed(2) };
  for (const p of [host, mira, otto]) await p.context().close();
  await server.stop();
  return out;
}
const all = {}; for (const url of process.argv.slice(2)) all[url] = await one(url.replace(/\/$/, ""));
console.table(Object.fromEntries(Object.keys(Object.values(all)[0]).map((k) => [k, Object.fromEntries(Object.entries(all).map(([u, v]) => [new URL(u).port, v[k]]))])));
await browser.close();
