// What a Shared World costs with one telephone, with three and with a full room, and how long it is
// from a finger to what it does. Every telephone holds something and moves it all the time.
// node together/measure-world.mjs [1,3,16] [--slow] [--late=150] [--sound] [--host]
// --host: the one who leads plays as well, with two hands on the stage.
// --sound: only how long it is from a finger to a sound. --slow: telephones with a processor six times slower. --late: the line takes this many ms more.
import { chromium } from "playwright";
import { finish, by, gathered, pause } from "./people.mjs";
const arg = (n) => process.argv.find((a) => a.startsWith("--" + n + "="))?.split("=")[1], slow = process.argv.includes("--slow"), late = +(arg("late") ?? 0), leads = process.argv.includes("--host");
const sizes = (process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "1,3,16").split(",").map(Number), SECONDS = 10;
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))], ms = (list) => (list.length ? [0.5, 0.95, 1].map((q) => at(list, q)?.toFixed(0)).join(" / ") : "none");
by(chromium);
const roles = ["Gravity", "Architect", "Life", "Gardener", "Pulse", "Atmosphere"], room = { Gravity: 3, Architect: 3, Life: 4, Gardener: 3, Pulse: 3, Atmosphere: 2 }, rows = {};
const watch = () => {
  const now = () => performance.timeOrigin + performance.now(), send = WebSocket.prototype.send;
  window.over = { sent: 0, out: 0, came: 0, in: 0 }, (window.sounds = []), (window.acks = []);
  WebSocket.prototype.send = function (m) { if (!this.heard) (this.heard = true), this.addEventListener("message", (e) => (window.over.came++, (window.over.in += e.data.length))); window.over.sent++, (window.over.out += m.length); return (window.late ? setTimeout(() => this.readyState === 1 && send.call(this, m), window.late) : send.call(this, m)), undefined; };
  for (const of of [OscillatorNode, AudioBufferSourceNode]) { const s = of.prototype.start; of.prototype.start = function (t, ...more) { if (this.context instanceof AudioContext) window.sounds.push(now() + Math.max(0, (t || 0) - this.context.currentTime) * 1000); return s.call(this, t, ...more); }; }
};
/** From a finger to a sound: a role whose pad plays a synth, and nothing else in the song. */
if (process.argv.includes("--sound")) {
  const t = await gathered({ example: "", init: watch }), h = t.host, mod = (type) => h.locator(`[data-module="${type}"]`).first();
  await h.getByRole("button", { name: "Put away" }).click().catch(() => {});
  await h.locator(".tools button", { hasText: "Add" }).first().click(), await h.getByLabel("Find a module").fill("Player"), await h.keyboard.press("Enter"), await mod("role").waitFor();
  await mod("role").locator('[data-port="out.pad_note"]').press("Enter"); const all = h.getByRole("button", { name: /^Show all/ }); if (await all.count()) await all.click();
  const id = await mod("synth").getAttribute("data-id"); await h.locator(id ? `[data-way="${id}/in"]` : '[data-way$="/in"]').first().click(), await pause(300);
  const p = await t.guest("Ada"); await p.evaluate((l) => (window.late = l), late), await p.locator(".part.role").first().click(), await p.locator(".holds .surface").waitFor();
  await p.evaluate(() => { window.taps = []; addEventListener("pointerdown", () => window.taps.push(performance.timeOrigin + performance.now()), true); });
  await h.locator('.play[title="Play"]').click(), await pause(1200);
  const b = await p.locator(".surface .control").first().boundingBox(), waits = []; let quiet = 0;
  for (let i = 0; i < 24; i++) { await h.evaluate(() => (window.sounds.length = 0)), await p.evaluate(() => (window.taps.length = 0)), await p.mouse.move(b.x + b.width * (0.2 + (i % 7) * 0.1), b.y + b.height * (0.2 + (i % 5) * 0.14)), await p.mouse.down(), await pause(200), await p.mouse.up(), await pause(420 + (i % 4) * 37); const tap = (await p.evaluate(() => window.taps))[0], s = (await h.evaluate(() => window.sounds)).filter((k) => k > tap); s.length ? waits.push(Math.min(...s) - tap) : quiet++; }
  console.log(`finger to sound, ms: ${ms(waits)} (median / 95 % / longest of ${waits.length}), and ${quiet} without a sound` + (late ? `, ${late} ms later on the line` : ""));
  await t.done(), await finish(), process.exit(0);
}
for (const n of sizes) {
  const t = await gathered({ example: "Gravity Garden", init: watch }), h = t.host, people = [], left = { ...room };
  for (let i = 0; i < n; i += 4) people.push(...(await Promise.all(Array.from({ length: Math.min(4, n - i) }, (_, k) => t.guest("P" + (i + k))))));
  let r = 0; const parts = people.map(() => { while (!left[roles[r % 6]]) r++; const k = roles[r++ % 6]; left[k]--; return k; });
  await Promise.all(people.map(async (p, i) => {
    if (slow) await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
    await p.evaluate((l) => (window.late = l), late);
    await p.locator(".part.role", { has: p.locator("b", { hasText: new RegExp("^" + parts[i] + "$") }) }).click(), await p.locator(".holds .surface").waitFor();
  }));
  await h.getByRole("button", { name: "Open the stage" }).click(), await h.locator(".worldstage").getByRole("button", { name: "Start", exact: true }).click(), await pause(1500);
  // From the finger to the light in the control itself, and to the answer from the one with the song.
  const own = [], answer = [], first = people[0], box = await first.locator(".surface .control, .surface svg.stage").first().boundingBox();
  await first.evaluate(() => {
    window.own = [], window.answer = []; let down = 0, seen = true, told = true, fresh = false;
    addEventListener("pointerdown", () => ((down = performance.now()), (seen = told = fresh = false)), true);
    const look = () => { if (!seen && document.querySelector(".control.held, .stage.held")) (seen = true), window.own.push(performance.now() - down); const heard = !!document.querySelector(".answer.heard"); if (!heard) fresh = true; if (!told && fresh && heard) (told = true), window.answer.push(performance.now() - down); requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  for (let i = 0; i < 8; i++) { await first.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5), await first.mouse.down(), await pause(350), await first.mouse.up(), await pause(650); }
  own.push(...(await first.evaluate(() => window.own))), answer.push(...(await first.evaluate(() => window.answer)));
  await h.evaluate(() => { window.frames = [], (window.long = 0), (window.sounds.length = 0); new PerformanceObserver((l) => (window.long += l.getEntries().reduce((a, e) => a + e.duration, 0))).observe({ entryTypes: ["longtask"] }); let was = performance.now(); const go = (t) => { window.frames.push(t - was), (was = t), requestAnimationFrame(go); }; requestAnimationFrame(go); });
  for (const p of [h, ...people]) await p.evaluate(() => Object.keys(window.over).forEach((k) => (window.over[k] = 0)));
  // All of them at once: each draws circles, and lets go now and then.
  const end = Date.now() + SECONDS * 1000;
  const both = leads && h.evaluate(async (ms) => {
    // One hand draws walls, and the other leads something else, as fast as a tablet tells of it.
    const el = document.querySelector("svg.world"), b = el.getBoundingClientRect(), free = [...document.querySelectorAll(".worldstage .tool:not(.no) .take")].slice(0, 2), end = performance.now() + ms; window.felt = [];
    const at = (id, what, x, y) => { const t = performance.now(); el.dispatchEvent(new PointerEvent("pointer" + what, { bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", clientX: b.x + b.width * x, clientY: b.y + b.height * y, pressure: 0.5 })); window.felt.push(performance.now() - t); };
    for (let k = 0; performance.now() < end; k++) { for (const [i, tool] of free.entries()) { if (k % 60 === 0) { const q = { bubbles: true, pointerId: 1, button: 0 }; tool.setPointerCapture = () => {}; tool.dispatchEvent(new PointerEvent("pointerdown", q)), tool.dispatchEvent(new PointerEvent("pointerup", q)), at(21 + i, "down", 0.3 + i * 0.4, 0.5); } at(21 + i, "move", 0.3 + i * 0.4 + 0.15 * Math.sin(k / 9), 0.5 + 0.2 * Math.cos(k / 9)); if (k % 60 === 50) at(21 + i, "up", 0.3 + i * 0.4, 0.5); } await new Promise(requestAnimationFrame); }
    return window.felt;
  }, SECONDS * 1000);
  await Promise.all(people.map(async (p, i) => { const b = await p.locator(".surface .control, .surface svg.stage").last().boundingBox(); for (let k = 0; Date.now() < end; k++) { await p.mouse.move(b.x + b.width * (0.5 + 0.3 * Math.sin(k * 0.5 + i)), b.y + b.height * (0.5 + 0.3 * Math.cos(k * 0.5 + i))); if (k % 24 === 0) await p.mouse.down(); if (k % 24 === 20) await p.mouse.up(); await pause(30); } await p.mouse.up(); }));
  const { frames, long, over, sounds } = await h.evaluate(() => ({ frames: window.frames.slice(1), long: window.long, over: window.over, sounds: window.sounds.length })), phone = await people.at(-1).evaluate(() => window.over), felt = (await both) || [];
  await h.locator(".worldstage .bar button", { hasText: "Room" }).click(); const made = await h.locator(".worldstage .low output").first().textContent();
  rows[n + (n > 1 ? " telephones" : " telephone")] = {
    "finger to its own light, ms": ms(own), "finger to the host's answer, ms": ms(answer), "frames of the host, ms": [0.5, 0.95, 1].map((q) => at(frames, q).toFixed(1)).join(" / "), "long tasks, ms per s": (long / SECONDS).toFixed(0),
    "host sends, a second": `${(over.sent / SECONDS).toFixed(0)} · ${(over.out / SECONDS / 1024).toFixed(1)} kB`, "host is sent, a second": `${(over.came / SECONDS).toFixed(0)} · ${(over.in / SECONDS / 1024).toFixed(1)} kB`, "a telephone sends, a second": `${(phone.sent / SECONDS).toFixed(0)} · ${(phone.out / SECONDS / 1024).toFixed(2)} kB`, "sounds begun": sounds, ...(leads ? { "a touch of the host is taken care of in, ms": [0.5, 0.95, 1].map((q) => at(felt, q).toFixed(1)).join(" / ") } : {}), "in the world": made,
  };
  await t.done();
}
console.table(Object.fromEntries(Object.keys(Object.values(rows)[0]).map((k) => [k, Object.fromEntries(Object.entries(rows).map(([u, v]) => [u, v[k]]))])));
console.log("median / 95 % / longest" + (slow ? ", telephones six times slower" : "") + (late ? `, ${late} ms later on the line` : ""));
await finish();
