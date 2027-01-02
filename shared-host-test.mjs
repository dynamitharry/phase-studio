// Play from the stage, in real browsers: somebody who leads with their own fingers, two with telephones,
// and the three views while it all goes on. docs/play-from-the-stage.md
// node shared-host-test.mjs [first] [scene] [views] [full] [stars] [kept] [custom] [conduct] [cut] [alone] [small] [--webkit]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { by, failures, finish, gathered, pause, started, until, url, whole } from "./together/people.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), shots = process.env.SHOTS;
by(chromium, webkit, wk);
if (shots) mkdirSync(shots, { recursive: true });
const shot = (p, name) => (shots ? p.screenshot({ path: `${shots}/host-${name}${wk ? "-wk" : ""}.png` }) : undefined);
const stage = (h) => h.locator(".worldstage"), press = (h, name) => stage(h).getByRole("button", { name, exact: true }).first().click();
const open = async (h) => { await h.getByRole("button", { name: "Open the stage" }).click(); await stage(h).locator("svg.world").waitFor(); await pause(300); };
const view = (h, name) => stage(h).locator(".views").getByRole("button", { name }).click();
const tool = (h, name) => stage(h).locator(".tool", { has: h.locator("b", { hasText: new RegExp("^" + name + "$") }) });
const choose = (h, name) => tool(h, name).locator(".take").click();
const be = async (p, name) => { await p.locator(".part.role", { has: p.locator("b", { hasText: new RegExp("^" + name + "$") }) }).click(); await p.locator(".holds .surface").waitFor(); };
/** Fingers on the world, several at once: [which, "down" | "move" | "up" | "cancel", across, up]. The page gets what a tablet would send. */
const fingers = (h, list, type = "touch") => h.evaluate(async ([list, type]) => {
  const el = document.querySelector("svg.world"), b = el.getBoundingClientRect();
  for (const [id, what, x = 0, y = 0, wait = 16] of list) { el.dispatchEvent(new PointerEvent("pointer" + what, { bubbles: true, cancelable: true, pointerId: id, pointerType: type, isPrimary: id === 11, clientX: b.x + b.width * x, clientY: b.y + b.height * (1 - y), pressure: what === "up" ? 0 : 0.5, button: what === "move" ? -1 : 0 })); await new Promise((r) => setTimeout(r, wait)); }
}, [list, type]);
const stroke = (id, from, to, n = 6) => [[id, "down", ...from], ...Array.from({ length: n }, (_, i) => [id, "move", from[0] + ((to[0] - from[0]) * (i + 1)) / n, from[1] + ((to[1] - from[1]) * (i + 1)) / n]), [id, "up", ...to]];
const finger = async (p, name, list, hold = 0) => { const b = await p.locator(`.surface [aria-label^="${name}"]`).first().boundingBox(), at = ([x, y]) => [b.x + b.width * x, b.y + b.height * (1 - y)]; await p.mouse.move(...at(list[0])), await p.mouse.down(); for (const k of list.slice(1)) await p.mouse.move(...at(k), { steps: 5 }); if (hold) await pause(hold); await p.mouse.up(); };
const made = (h) => stage(h).getByRole("button", { name: "Undo", exact: true }).isEnabled();
const signs = (h) => stage(h).locator(".signs li").allTextContents().then((l) => l.map((t) => t.trim()).sort());
const beat = (h) => h.evaluate(() => window.told.length);

const parts = {
  async alone() {
    // Somebody by themselves in each of the small worlds: what they touch is heard before they have let go of the thought.
    for (const example of ["Fingertips", "Drawn Gates", "Constellations"]) {
      const t = await gathered({ example }), h = t.host; await open(h); const began = Date.now(); let top = -200;
      const played = fingers(h, [...stroke(11, [0.3, 0.6], [0.4, 0.5]), [11, "down", 0.6, 0.4, 500], [11, "up", 0.6, 0.4]]);
      await until(async () => (top = Math.max(top, await t.level())) > -50, example + " is heard", 2000).catch((e) => { throw Error(`${e.message}, ${top} dB`); }); console.log(`   ${example}: ${Date.now() - began} ms`); await played; await t.done();
    }
  },
  async small() {
    // The one who leads has only a telephone. Everything is within reach, and what has been done once is not told again.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host; await h.setViewportSize({ width: 390, height: 780 }), await open(h);
    const outside = () => stage(h).locator(".bar button, .rail button, .what button").evaluateAll((all) => all.filter((e) => e.offsetWidth).map((e) => [e.getAttribute("aria-label") || e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1 || r.height < 43).map(([n, r]) => `${n} ${Math.round(r.left)}-${Math.round(r.right)} ${Math.round(r.top)}-${Math.round(r.bottom)}`));
    assert.deepEqual(await outside(), [], "nothing lies outside"); await shot(h, "small");
    const hint = () => stage(h).locator(".first").count(); assert.equal(await hint(), 1); await fingers(h, stroke(11, [0.4, 0.2], [0.5, 0.8])), await until(() => made(h), "a wall"), assert.equal(await hint(), 0);
    await view(h, "Conduct"), await view(h, "Play"), await pause(200), assert.equal(await hint(), 0, "it has been done once, also after another view"); await choose(h, "Pulse"), await until(async () => (await hint()) === 1, "a new tool tells what it does");
    for (const [w, tall] of [[820, 1180], [390, 780]]) await h.setViewportSize({ width: w, height: tall }), await pause(200), assert.deepEqual(await outside(), [], w + " wide");
    await press(h, "Undo"), await until(async () => !(await made(h)), "Undo is there to be pressed"); await stage(h).locator(".bar button", { hasText: "Room" }).click(), await stage(h).getByRole("button", { name: "Close Room" }).click(), await press(h, "Leave the stage"), await stage(h).waitFor({ state: "detached" }); await t.done();
  },
  async first() {
    // Nobody else is here, and nobody has read anything: one touch, and there is music.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host; await open(h);
    assert.equal(await stage(h).getByRole("button", { name: "Play", exact: true }).first().isVisible(), true);
    await until(async () => (await stage(h).locator(".first").textContent()).includes("starts the music"), "it says what to do"), await shot(h, "first");
    const b = await stage(h).locator("svg.world").boundingBox(); assert.ok(Math.abs(b.width / b.height - 16 / 9) < 0.01, "as wide as a screen");
    const began = Date.now(); await h.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.2), await h.mouse.down(), await h.mouse.move(b.x + b.width * 0.42, b.y + b.height * 0.8, { steps: 8 }), await h.mouse.up();
    await until(() => made(h), "a wall is there"), await until(async () => (await t.loudest(200)) > -50, "and it is heard"); console.log(`   ${Date.now() - began} ms from the first touch to a sound`);
    await shot(h, "first-wall"); assert.deepEqual(await signs(h), ["Architect 1"], "one seat and no more"); await t.done();
  },
  async scene() {
    // The one who leads draws with one hand and sends waves with the other. Two friends have telephones.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, [ada, bo] = await Promise.all([t.guest("Ada"), t.guest("Bo")]); await Promise.all([be(ada, "Life"), be(bo, "Gravity")]); await open(h);
    await fingers(h, stroke(11, [0.5, 0.15], [0.5, 0.85])), await until(() => made(h), "a wall"), await until(async () => (await ada.locator(".stage path.mine").count()) === 1, "on Ada's telephone too");
    await finger(ada, "Launch", [[0.2, 0.5], [0.75, 0.5]]), await finger(bo, "Gravity", [[0.5, 0.5], [0.95, 0.5]]);
    // Architect is still under one finger when the other begins with Pulse. They go in both orders.
    for (const first of [11, 12]) {
      await choose(h, "Architect"), await fingers(h, [[11, "down", 0.2, 0.2], [11, "move", 0.25, 0.4]]), await choose(h, "Pulse"), await fingers(h, [[12, "down", 0.7, 0.6, 400], [11, "move", 0.3, 0.7]]);
      assert.equal(await stage(h).locator(".world .tip").count(), 2, "two hands, two things"); await shot(h, "two-hands");
      await fingers(h, [[first, "up", first === 11 ? 0.3 : 0.7, 0.65], [first === 11 ? 12 : 11, "up", 0.5, 0.65]]); await pause(700); assert.equal(await stage(h).locator(".world .tip").count(), 0);
    }
    await until(async () => (await ada.locator(".stage path.mine").count()) === 3, "three lines, and the waves drew none"); await until(async () => (await stage(h).locator(".signs li").count()) === 3, "Architect was given back"); assert.deepEqual(await signs(h), ["Gravity 1", "Life 1", "Pulse 1"]);
    await t.done();
  },
  async views() {
    // From one view to another in the middle of it: the song, the guests and the world go on.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, ada = await t.guest("Ada"); await be(ada, "Architect"), await open(h), await fingers(h, stroke(11, [0.3, 0.2], [0.3, 0.8])), await until(() => made(h), "a wall");
    const code = t.code, lines = await ada.evaluate(() => window.lines.length);
    await choose(h, "Gravity"), await fingers(h, [[11, "down", 0.8, 0.5]]);
    for (const v of ["Conduct", "Stage", "Play", "Stage", "Conduct", "Play"]) { const n = await beat(h); if (v !== "Stage" && !(await stage(h).locator(".bar").count())) await h.keyboard.press("h"), await view(h, v); else await view(h, v); await pause(500); await until(async () => (await beat(h)) > n, `it plays on in ${v}`); assert.equal(await stage(h).locator(".world .tip").count(), 0, "nothing is held"); await shot(h, "view-" + v.toLowerCase()); }
    await finger(ada, "Stage", [[0.6, 0.2], [0.6, 0.8]]), await until(async () => (await ada.locator(".stage path.mine").count()) === 2, "Ada plays as before"); assert.equal(await ada.evaluate(() => window.lines.length), lines, "on the same line"); assert.equal(t.code, code);
    // On the stage nobody plays by accident, and the controls come back by touch.
    await view(h, "Stage"), await until(async () => !(await stage(h).locator(".bar").count()), "the controls go by themselves", 9000), await shot(h, "stage-clean"); const box = await stage(h).boundingBox(); await h.mouse.click(box.x + box.width / 2, box.y + box.height / 2), await stage(h).locator(".bar").waitFor(); assert.equal(await ada.locator(".stage path.mine").count(), 2);
    await t.done();
  },
  async full() {
    // A role that is full says so and offers another, nobody is put out, and a pause outlives the net.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, all = await Promise.all(["Ada", "Bo", "Cy"].map((n) => t.guest(n))); await Promise.all(all.map((p) => be(p, "Architect"))), await open(h);
    await until(async () => (await tool(h, "Architect").textContent()).includes("full"), "it is full"); await choose(h, "Architect"), await fingers(h, stroke(11, [0.3, 0.2], [0.3, 0.8])); await until(async () => /Architect is full\. Try \w+/.test(await stage(h).locator(".says").textContent()), "and what else there is"); assert.equal(await made(h), false); assert.equal((await signs(h)).filter((s) => s.startsWith("Architect")).length, 3);
    await stage(h).locator(".bar button", { hasText: "Room" }).click(); await stage(h).getByRole("button", { name: /^Pause Ada/ }).click(), await all[0].getByText(/Paused/).first().waitFor(), await shot(h, "room");
    await all[0].reload(), await all[0].getByLabel("What are you called?").fill("Ada"), await all[0].getByRole("button", { name: "Come in" }).click(), await all[0].getByText(/Paused|Who do you want to be/).first().waitFor(); if (await all[0].getByText("Who do you want to be?").count()) await be(all[0], "Architect"); await all[0].getByText(/Paused/).first().waitFor(); await t.done();
  },
  async stars() {
    const t = await gathered({ example: "Constellations" }), h = t.host, ada = await t.guest("Ada"); await be(ada, "Liner"), await open(h); const names = await stage(h).locator(".tool b").allTextContents(); assert.ok(names.length >= 4, names.join());
    for (const [x, y] of [[0.3, 0.5], [0.6, 0.7], [0.7, 0.35]]) await fingers(h, [[11, "down", x, y, 60], [11, "up", x, y, 250]]); await until(async () => (await t.loudest(200)) > -50, "stars are heard"); await finger(ada, "Sky", [[0.2, 0.3], [0.8, 0.7]]), await until(async () => (await ada.locator(".stage path.mine").count()) === 1, "a line"); await shot(h, "stars"); await view(h, "Conduct"), await until(async () => (await stage(h).locator(".conduct li b").allTextContents()).join() === "Space,Intensity,Tempo", "its own controls"); await t.done();
  },
  async conduct() {
    // Gravity from a guest, and how hard from the one who leads. Home again, saved only when asked.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, bo = await t.guest("Bo"); await be(bo, "Gravity"), await open(h), await fingers(h, stroke(11, [0.3, 0.2], [0.3, 0.8])), await view(h, "Conduct");
    const way = (name) => stage(h).getByRole("slider", { name }), now = (name) => way(name).getAttribute("aria-valuetext"), to = async (name, u) => { const b = await way(name).boundingBox(); await h.mouse.move(b.x + b.width / 2, b.y + 20), await h.mouse.down(), await h.mouse.move(b.x + b.width * u, b.y + 20, { steps: 6 }), await h.mouse.up(); };
    assert.ok((await stage(h).locator(".conduct").textContent()).includes("Together with Gravity")); const bpm = await now("Tempo");
    await to("Gravity", 0.99), await to("Tempo", 0.99), await until(async () => parseInt(await now("Tempo")) > parseInt(bpm) * 1.2, "faster"), await until(async () => parseInt(await now("Gravity")) > 95, "harder"), await shot(h, "conduct");
    const sure = (await whole(h)).bpm; await press(h, "All of them home"), await until(async () => (await now("Tempo")) === bpm && (await now("Gravity")) === "50 %", "home"); assert.equal((await whole(h)).bpm, sure, "the song keeps its tempo"); assert.equal(await stage(h).locator(".signs li").count() >= 1, true);
    await to("Density", 0.4), await press(h, "Begin here from now on"), await until(async () => { const c = (await whole(h)).patch.nodes.find((n) => n.type === "conduct").values.conduct.steers.find((s) => s.id === "density"); return c.home < 0.6; }, "saved when asked"); await t.done();
  },
  async kept() {
    // What the one who leads makes is undone, kept and written down like everybody else's.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host; await open(h); await fingers(h, stroke(11, [0.5, 0.1], [0.5, 0.9])), await until(() => made(h), "a wall"); await press(h, "Undo"), await until(async () => !(await made(h)), "and it is gone");
    await choose(h, "Pulse"); for (let i = 0; i < 9; i++) await fingers(h, [[11, "down", 0.3 + (i % 3) * 0.2, 0.5, 300], [11, "up", 0.3 + (i % 3) * 0.2, 0.5, 900]]);
    await choose(h, "Architect"), await fingers(h, stroke(11, [0.3, 0.1], [0.3, 0.9])), await until(() => made(h), "another wall"), await stage(h).locator(".bar button", { hasText: "Room" }).click(), await press(h, "Keep four bars"), await stage(h).locator(".says", { hasText: /Kept \d+ notes/ }).waitFor(); await press(h, "Keep what they made"), await stage(h).locator(".says", { hasText: "part of the world now" }).waitFor();
    await until(async () => (await whole(h)).patch.nodes.some((n) => n.type === "kept"), "it is in the patch"); assert.ok(!JSON.stringify(await whole(h)).includes("host-"), "and nothing says who made it");
    await stage(h).getByRole("button", { name: "Room", exact: false }).first().click(); await h.setViewportSize({ width: 390, height: 780 }), await pause(400), await shot(h, "narrow"); for (const v of ["Conduct", "Play"]) await view(h, v), await pause(300), await shot(h, "narrow-" + v.toLowerCase()); assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing is wider than the telephone"); await t.done();
  },
  async custom() {
    // A world from nothing, with names of its own, a control that nobody has thought of, and a song that is opened again.
    const t = await gathered({ example: "Drawn Gates" }), h = t.host, n = await h.locator("[data-module]").count(), song = async () => (await whole(h)).patch, id = await h.locator('[data-module="space"]').getAttribute("data-id");
    await h.locator('[data-module="role"]').getByRole("button", { name: "Open Role" }).click(), await h.getByLabel("What the role is called").fill("Zephyr"), await h.evaluate(() => document.activeElement.blur()), await h.keyboard.press("Escape"), await h.locator("section.lab").waitFor({ state: "detached" });
    await h.locator(".tools button", { hasText: "Add" }).first().click(), await h.getByLabel("Find a module").fill("Conduct"), await h.keyboard.press("Enter"), await until(async () => (await h.locator("[data-module]").count()) === n + 1, "Conduct is there");
    await h.locator('[data-module="conduct"]').getByRole("button", { name: "Controls" }).click(), await h.getByLabel("What it is called").fill("Echoes"), await h.keyboard.press("Tab"), await shot(h, "lab"), await h.getByLabel("Conduct: choose controls").getByRole("button", { name: "Close" }).click();
    await h.locator('[data-module="conduct"] [data-port="out.s1"]').press("Enter"); const all = h.getByRole("button", { name: /^Show all/ }); if (await all.count()) await all.click(); await h.locator(`[data-way="${id}/amount"]`).first().click();
    await until(async () => { const p = await song(), c = p.nodes.find((k) => k.type === "conduct"); return p.nodes.some((k) => k.values?.role?.name === "Zephyr") && c?.values.conduct.steers[0].name === "Echoes" && p.cables.some((k) => k.from === c.id && k.port === "amount"); }, "all of it is saved");
    await h.reload(), await h.locator(".transport").waitFor({ timeout: 30000 }), await h.getByRole("button", { name: "Patch", exact: true }).first().click(), await h.locator('[data-module="role"]').getByRole("button", { name: "Stage" }).click(), await stage(h).locator("svg.world").waitFor(); assert.deepEqual(await stage(h).locator(".tool b").allTextContents(), ["Zephyr"]);
    await fingers(h, stroke(11, [0.02, 0.5], [0.98, 0.52], 10)), await until(async () => (await t.loudest(300)) > -50, "the line rings", 15000), await view(h, "Conduct"), assert.deepEqual(await stage(h).locator(".conduct li b").allTextContents(), ["Echoes"]); await shot(h, "custom"); await t.done();
  },
  async cut() {
    // What takes a finger away leaves nothing behind: a cancel, a window that is left, a device that is turned.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host; await open(h);
    for (const end of ["cancel", "blur", "orientationchange"]) { await choose(h, "Architect"), await fingers(h, [[11, "down", 0.2, 0.2], [11, "move", 0.5, 0.6]]); if (end === "cancel") await fingers(h, [[11, "cancel", 0.5, 0.6]]); else await h.evaluate((e) => window.dispatchEvent(new Event(e)), end); await fingers(h, [[11, "move", 0.9, 0.9], [11, "up", 0.9, 0.9]]), await pause(120); assert.equal(await stage(h).locator(".world .tip").count(), 0, end); assert.equal(await made(h), false, end + " draws nothing"); }
    // Beside the picture there is nothing to touch, and a finger that lands there is nobody's.
    await h.setViewportSize({ width: 1440, height: 560 }), await pause(300); const b = await stage(h).locator("svg.world").boundingBox(); assert.ok(b.x > 40 && Math.abs(b.width / b.height - 16 / 9) < 0.02); await h.mouse.move(b.x / 2, b.y + 100), await h.mouse.down(), await h.mouse.move(b.x / 2 + 20, b.y + 200), await h.mouse.up(), assert.equal(await made(h), false);
    await h.setViewportSize({ width: 1180, height: 820 }), await pause(300); await fingers(h, stroke(11, [0.1, 0.1], [0.9, 0.9])), await until(() => made(h), "it draws again"), await shot(h, "ipad"); assert.deepEqual(await h.evaluate(() => [scrollX, scrollY, visualViewport.scale]), [0, 0, 1]);
    // And what is beside the world, for the other hand.
    await choose(h, "Gravity"), await stage(h).getByRole("button", { name: "Gravity beside the world" }).click(), await stage(h).locator(".pins .surface").waitFor(), await shot(h, "ipad-pins"), await press(h, "Keep hands"), await until(async () => (await stage(h).locator(".sets").textContent()).includes("Gravity"), "the hands are kept"); await t.done();
  },
};
for (const [name, go] of Object.entries(parts)) if (!only.length || only.includes(name)) { const t = Date.now(); try { await go(); console.log(`ok ${name} ${((Date.now() - t) / 1000).toFixed(1)} s`); } catch (e) { failures.push(`${name}: ${e.message}\n${e.stack?.split("\n").filter((l) => l.includes("host-test")).slice(0, 3).join("\n")}`); } }
await finish();
if (failures.length) console.log("FAILED", failures.join("\n")), process.exit(1);
