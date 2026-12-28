// The desk: machines side by side, moved, cabled, muted, played and found again.
// node desk-test.mjs [plain table cables play places shut] [--webkit]. The first needs no browser.
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parts as made } from "./library-parts.mjs";
const wk = process.argv.includes("--webkit"),
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  wants = (n) => !asked.length || asked.includes(n),
  url = process.env.URL || "http://localhost:5173";

if (wants("plain")) {
  const { desk, graph, portable, shelves, ports, compile, pack, stock, projects, needs } = made,
    by = (name) => shelves.factory.map((f) => f.make()).find((it) => it.name === name),
    plain = (v) => JSON.parse(JSON.stringify(v)),
    table = (...names) => names.reduce((a, n) => { const m = portable.unpacked(a.p, by(n)); return { p: m.patch, ids: [...a.ids, m.id] }; }, { p: graph.blank(), ids: [] }),
    at = (p, id) => p.groups.find((g) => g.id === id),
    way = (p, id, io) => ports.portsOf(p, at(p, id)).find((q) => q.io === io && q.kind === "sound"),
    into = (p, a, b) => ports.plugged(p, way(p, a, "out"), way(p, b, "in")),
    lines = (p) => compile(p).code.split("\n").filter((l) => /^_?[a-z_]\w*: /i.test(l)),
    playing = (p) => lines(p).filter((l) => !l.startsWith("_")).length;
  let { p, ids } = table("Tin Shed", "Glass Eel", "Pip", "Rust", "Caravan", "Knock");
  const [tin, eel, pip, rust] = ids;
  // Nobody stands on anybody else.
  const spots = desk.places(p), boxes = desk.machinesOf(p).map((g) => desk.boxOf(g, spots[g.id]));
  assert.equal(boxes.length, 6);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h + 30 || b.y >= a.y + a.h + 30, "They have room");
  // Kept in the patch, read again, and only for machines that are there.
  const kept = { ...p, desk: { at: { [tin]: { x: 40, y: 9e9, s: 7 }, gone: { x: 1, y: 1, s: 1 }, [pip]: { x: "a" } }, look: { x: 1, y: 2, z: 0.5 }, views: [{ name: "Left", x: 0, y: 0, z: 1 }, 5] } };
  assert.deepEqual(plain(graph.cleaned(plain(kept)).desk), { at: { [tin]: { x: 40, y: 5e4, s: 2 } }, look: { x: 1, y: 2, z: 0.5 }, views: [{ name: "Left", x: 0, y: 0, z: 1 }] });
  for (const bad of [null, 5, [], {}, { at: 4, look: "x", views: {} }]) assert.equal(graph.cleaned({ ...plain(p), desk: bad }).desk, undefined);
  assert.equal(compile(kept).code, compile(p).code, "Where they stand is not heard");
  // Mute and solo, for one with a channel of its own and for one that goes into a pedal.
  ({ p, ids } = table("Tin Shed", "Glass Eel", "Pip", "Rust"));
  const [t, e, q, r] = ids;
  p = into(into(p, e, r), q, r);
  assert.equal(playing(p), 2, "Two of them are heard through the pedal");
  const quiet = desk.mute(p, at(p, t), true);
  assert.ok(desk.isMuted(quiet, at(quiet, t)) && playing(quiet) === 1);
  assert.equal(compile(desk.mute(quiet, at(quiet, t), false)).code, compile(p).code);
  const less = desk.mute(p, at(p, e), true);
  assert.ok(desk.isMuted(less, at(less, e)) && !desk.isMuted(less, at(less, q)));
  assert.ok(playing(less) === 2 && !compile(less).code.includes("vib(") && compile(p).code.includes("vib("), "It is not in the code, and the other one still is");
  assert.ok(![...graph.heard(less)].includes(at(less, e).plays ?? portable.voiceOf(less, at(less, e)).id), "Its lamps are out as well");
  assert.equal(compile(desk.mute(less, at(less, e), false)).code, compile(p).code);
  const only = desk.solo(p, at(p, e), true);
  assert.ok(desk.isSolo(only, at(only, e)) && !desk.isSolo(only, at(only, t)) && playing(only) === 1);
  assert.ok(![...graph.heard(only)].includes(portable.voiceOf(only, at(only, q)).id), "What shares its pedal is not heard");
  assert.equal(compile(desk.solo(only, at(only, e), false)).code, compile(p).code);
  assert.deepEqual([graph.cleaned(plain(less)).groups.map((g) => g.mute), graph.cleaned(plain(only)).groups.map((g) => g.solo)], [[undefined, true, undefined, undefined], [undefined, true, undefined, undefined]], "And is kept");
  // Never in a circle.
  const pedals = table("Rust", "Rust"), one = into(pedals.p, ...pedals.ids);
  assert.ok(one && !into(one, pedals.ids[1], pedals.ids[0]), "A pedal cannot be fed with what comes out of it");
  // The whole desk through a package.
  const played = { id: "t", name: "Secret", when: 1, seconds: 1, bars: 1, data: "{}" },
    song = projects.patched("Table", 100, { ...only, desk: { at: desk.places(only), views: [{ name: "Left", x: 0, y: 0, z: 1 }] } }), said = stock.cleanedNotes({}),
    zip = await pack.pack([{ kind: "project", id: "x", name: "Table", data: { ...song, takes: [played] }, notes: said, shot: "", needs: needs.needsOf("project", song, "Table") }], { name: "Table", said, left: [], recordings: false }, { file: async () => undefined, recording: async () => undefined, recordings: () => [], notes: () => said }),
    back = (await pack.open(zip)).items[0].data;
  assert.equal(back.takes, undefined, "What was played stays at home");
  assert.deepEqual(plain(back.patch.desk), plain(song.patch.desk)), assert.equal(back.patch.code, song.patch.code);
  console.log("ok plain");
}
const parts = ["table", "cables", "play", "places", "shut"].filter(wants);
if (parts.length) {
  const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] })),
    failures = [];
  async function visit(size = { width: 1440, height: 900 }, context) {
    context ??= await b.newContext({ viewport: size, hasTouch: true, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => failures.push(e.message));
    await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
    await page.goto(url);
    await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    return page;
  }
  const ws = (page, name) => page.locator(".workspaces button", { hasText: name }).click(),
    machine = (page, name) => page.locator(`[data-machine="${name}"]`),
    jack = (page, name) => page.locator(`[data-jack="${name}"]`).first(),
    box = async (l) => { const r = await l.boundingBox(); return { ...r, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; },
    until = async (what, says, ms = 9000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } },
    pulled = async (page, a, b) => { const p = await box(a); await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(p.cx + 20, p.cy + 20, { steps: 3 }); const q = await box(b); await page.mouse.move(q.cx, q.cy, { steps: 6 }); await page.mouse.up(); },
    db = async (page, ms = 1800) => { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(80)) top = Math.max(top, parseFloat((await page.locator(".db").first().textContent()).replace("−∞", "-200")) || -200); return top; },
    steady = async (page) => { let was = "", same_ = 0; await until(async () => { const now = JSON.stringify(await page.locator(".machine").evaluateAll((l) => l.map((e) => e.style.cssText))); same_ = now === was ? same_ + 1 : 0; was = now; return same_ >= 4; }, "It comes to rest"); };
  async function three(size, context) {
    const page = await visit(size, context);
    await ws(page, "Desk");
    await page.locator("button", { hasText: "Start with three machines" }).click();
    await machine(page, "Rust").waitFor();
    await steady(page);
    return page;
  }
  const tests = {
    async table() {
      const page = await three();
      const bench = await box(page.locator(".table"));
      for (const n of ["Tin Shed", "Glass Eel", "Rust"]) { const r = await box(machine(page, n)); assert.ok(r.x > bench.x && r.x + r.width < bench.x + bench.width && r.y > bench.y && r.y + r.height < bench.y + bench.height, n + " is in sight"); }
      // Moved, made larger, undone.
      const from = await box(machine(page, "Rust")), strip = machine(page, "Rust").locator(".lamp"), s = await box(strip);
      await page.mouse.move(s.cx, s.cy), await page.mouse.down(), await page.mouse.move(s.cx + 40, s.cy + 60, { steps: 5 }), await page.mouse.up();
      await until(async () => Math.abs((await box(machine(page, "Rust"))).y - from.y - 60) < 9, "It is moved");
      const c = await box(page.getByLabel("Size of Rust"));
      await page.mouse.move(c.cx, c.cy), await page.mouse.down(), await page.mouse.move(c.cx + 40, c.cy + 40, { steps: 5 }), await page.mouse.up();
      await until(async () => (await box(machine(page, "Rust"))).width > from.width + 20, "And larger");
      await page.getByRole("button", { name: "Undo" }).click(), await page.getByRole("button", { name: "Undo" }).click();
      await until(async () => Math.abs((await box(machine(page, "Rust"))).y - from.y) < 3, "Undone");
      // Closer and back, a view that is kept, wheel and two fingers.
      const wide = (await box(machine(page, "Glass Eel"))).width;
      await page.getByLabel("Closer to Glass Eel").click(), await until(async () => (await box(machine(page, "Glass Eel"))).width > wide * 1.4, "It comes close"), await steady(page);
      await page.locator("button", { hasText: "Keep this view" }).click();
      await page.keyboard.press("Escape"), await steady(page);
      await until(async () => Math.abs((await box(machine(page, "Glass Eel"))).width - wide) < 4, "Back where it was"), await steady(page);
      await page.keyboard.press("1"), await until(async () => (await box(machine(page, "Glass Eel"))).width > wide * 1.3, "Back to the view"), await steady(page);
      await page.keyboard.press("0"), await until(async () => Math.abs((await box(machine(page, "Glass Eel"))).width - wide) < 4, "All of it"), await steady(page);
      await page.mouse.move(bench.x + 20, bench.cy), await page.mouse.wheel(0, 100), await steady(page);
      await page.evaluate(() => { const t = document.querySelector(".table"), b = t.getBoundingClientRect(), f = (id, x, y, type) => t.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: b.x + x, clientY: b.y + y, bubbles: true, cancelable: true })); t.setPointerCapture = () => {}; f(51, 20, 300, "pointerdown"), f(52, 40, 300, "pointerdown"), f(52, 80, 300, "pointermove"), f(51, 20, 300, "pointerup"), f(52, 80, 300, "pointerup"); });
      await until(async () => (await box(machine(page, "Glass Eel"))).width > wide * 1.3, "Two fingers bring it nearer");
      // Found again after a reload, as it was.
      const see = async () => { await steady(page); return page.locator(".machine").evaluateAll((l) => l.map((e) => [e.dataset.machine, ...["left", "top", "width"].map((k) => Math.round(parseFloat(e.style[k]) / 4))].join())); };
      const was = await see();
      await page.waitForTimeout(1500), await page.reload();
      await page.locator(".machine").nth(2).waitFor({ timeout: 30000 });
      assert.deepEqual(await see(), was, "Phase opens at the desk, as it was left");
      assert.equal(await page.locator(".view").count(), 1);
      await page.context().close();
    },
    async cables() {
      const page = await three();
      assert.equal(await page.locator(".cord").count(), 1);
      assert.ok(await jack(page, "Glass Eel/out/sound").evaluate((e) => e.classList.contains("full")), "A socket in use can be seen");
      // The other one into the pedal as well.
      await pulled(page, jack(page, "Tin Shed/out/sound"), jack(page, "Rust/in/sound"));
      await until(async () => (await page.locator(".cord").count()) === 2, "Two cables");
      // A second pedal, and no circle.
      await page.getByRole("button", { name: "Machine", exact: true }).click();
      await page.getByRole("button", { name: "Add Rust" }).click();
      await page.locator(".machine").nth(3).waitFor();
      await page.getByRole("button", { name: "Machine", exact: true }).click(), await page.keyboard.press("0"), await steady(page);
      const rusts = machine(page, "Rust"), out = page.locator('[data-jack="Rust/out/sound"]'), into = page.locator('[data-jack="Rust/in/sound"]');
      assert.equal(await rusts.count(), 2);
      await pulled(page, out.nth(0), into.nth(1));
      await until(async () => (await page.locator(".cord").count()) === 3, "Through both");
      const code = () => page.locator(".notice").textContent();
      await pulled(page, out.nth(1), rusts.nth(0));
      await page.locator(".notice", { hasText: "round in a circle" }).waitFor();
      assert.equal(await page.locator(".cord").count(), 3), void code;
      // Pressed: the list. Notes from one to the other, and pulled out by the cable.
      await jack(page, "Glass Eel/out/sound").click();
      await page.getByRole("dialog", { name: "sound out" }).waitFor(), await page.keyboard.press("Escape");
      await page.getByLabel("Sockets of Glass Eel").click();
      await jack(page, "Glass Eel/out/notes").waitFor();
      assert.ok((await page.locator('.jack[data-jack^="Glass Eel/in/control"]').count()) >= 1, "Its knobs can be moved from outside");
      await page.keyboard.press("Escape");
      const before = await page.locator(".cord").count();
      await page.getByRole("button", { name: /^Cable from Tin Shed to Rust/ }).focus(), await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Pull it out" }).click();
      await until(async () => (await page.locator(".cord").count()) === before - 1, "Pulled out");
      assert.ok(await jack(page, "Tin Shed/out/sound").evaluate((e) => e.classList.contains("mixed")), "And it is in the mixer again");
      // One that others go through is taken away, and they are still heard.
      await page.getByLabel("More about Rust").first().click(), await page.getByRole("button", { name: "Take it off the desk" }).click();
      await until(async () => (await rusts.count()) === 1, "Gone");
      assert.ok(await jack(page, "Glass Eel/out/sound").evaluate((e) => e.classList.contains("mixed")));
      await page.context().close();
    },
    async play() {
      const page = await three();
      await page.locator(".transport .play").click();
      await until(async () => (await db(page, 600)) > -50, "They play");
      await until(async () => (await machine(page, "Tin Shed").locator(".step.now").count()) > 0 && (await machine(page, "Glass Eel").locator(".step.now").count()) > 0, "Both in the same song");
      await page.locator(".bench").getByLabel("Mute Tin Shed").click(), await page.locator(".bench").getByLabel("Mute Glass Eel").click();
      await page.waitForTimeout(2500);
      assert.ok((await db(page)) < -50, "Both are muted, also the one that goes through the pedal");
      await page.locator(".bench").getByLabel("Solo Glass Eel").click(), await page.locator(".bench").getByLabel("Mute Glass Eel").click(), await page.locator(".bench").getByLabel("Mute Tin Shed").click();
      await until(async () => (await db(page, 600)) > -50, "Only one, and it is heard");
      assert.equal(await page.locator(".bench").getByLabel("Solo Glass Eel").getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "Panic" }).click();
      await page.waitForTimeout(1200);
      assert.ok((await db(page, 900)) < -50, "Silent");
      // The keys of the computer, and of a second machine at the same time.
      const eel = machine(page, "Glass Eel"), key = await eel.locator(".key").nth(2).getAttribute("data-note");
      await eel.locator(".lamp").click();
      await page.keyboard.down("a");
      await until(async () => (await eel.locator(".key.lit").count()) === 1, "The chosen one is played");
      await page.evaluate(() => { const el = document.querySelector('[data-machine="Tin Shed"] .pad'), r = el.getBoundingClientRect(); el.closest(".touch").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 77, pointerType: "touch", clientX: r.x + 9, clientY: r.y + 9, bubbles: true, cancelable: true, buttons: 1 })); });
      await until(async () => (await machine(page, "Tin Shed").locator(".pad.lit").count()) === 1 && (await eel.locator(".key.lit").count()) === 1, "Two at once");
      await page.keyboard.up("a"), await page.getByRole("button", { name: "Panic" }).click(), void key;
      await until(async () => (await page.locator(".key.lit, .pad.lit").count()) === 0, "Let go");
      await page.context().close();
    },
    async places() {
      const page = await three();
      const knob = (p) => p.locator('[data-portable="Glass Eel"]').getByRole("slider", { name: "open", exact: true }).first(), at = async (p) => +(await knob(p).getAttribute("aria-valuenow"));
      // Turned on the desk, the same on the panel.
      await knob(page).focus(); for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
      const low = await at(page);
      await page.getByLabel("More about Glass Eel").click(), await page.getByRole("button", { name: "Put it on the panel" }).click();
      await page.locator(".notice", { hasText: "is on the panel" }).waitFor();
      await ws(page, "Panel"), await page.getByRole("button", { name: "Perform" }).click(); await until(async () => Math.abs((await at(page)) - low) < 2, "The panel shows the same");
      // Turned on the panel, the same on the desk.
      await knob(page).focus(); for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
      await until(async () => (await at(page)) > low, "It turns on the panel"); await page.waitForTimeout(300); const up = await at(page);
      await ws(page, "Desk"); await until(async () => Math.abs((await at(page)) - up) < 2, "And the desk what the panel did");
      // What is opened over the desk, or over a machine, can be reached.
      const above = (sel) => page.locator(sel).last().evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === t || e.contains(t); });
      const over = async () => { await page.locator("button", { hasText: "Export" }).first().click(), await page.locator(".exports button").last().waitFor(), assert.ok(await above(".exports button"), "The menu is on top"), await page.locator(".backdrop").click({ position: { x: 700, y: 600 } }); await page.getByTitle("Library", { exact: true }).click(), await page.locator(".stock .tab").last().waitFor(), await page.waitForTimeout(300), assert.ok(await above(".stock .tab"), "So is the library"), await page.getByTitle("Library", { exact: true }).click(), await page.locator(".stock").waitFor({ state: "detached" }); };
      await over();
      await page.getByLabel("More about Glass Eel").click(), await page.getByRole("button", { name: "Open it large, or design it" }).click(), await page.getByRole("button", { name: "Save & Share" }).waitFor();
      await over(), await page.locator(".view .back", { hasText: "Desk" }).click();
      // Large and back, and its modules and back.
      const seen = () => page.locator(".machine").evaluateAll((l) => l.map((e) => e.style.cssText).join());
      await steady(page); const was = await seen();
      await page.getByLabel("More about Glass Eel").click(), await page.getByRole("button", { name: "Open it large, or design it" }).click();
      await page.getByRole("button", { name: "Save & Share" }).waitFor(), await page.locator(".view .back", { hasText: "Desk" }).click();
      await steady(page); assert.equal(await seen(), was);
      await page.getByLabel("More about Glass Eel").click(), await page.getByRole("button", { name: "See its modules in Patch" }).click();
      await page.locator('[data-module="steps"]').first().waitFor();
      await page.locator(".patch .tools button", { hasText: "Desk" }).click();
      await steady(page); assert.equal(await seen(), was, "The same desk");
      // A step, and all of it into an empty browser.
      const step = machine(page, "Tin Shed").locator(".step").nth(3), on = await step.getAttribute("aria-pressed");
      await step.focus(), await page.keyboard.press("Enter");
      await until(async () => (await step.getAttribute("aria-pressed")) !== on, "A step is changed");
      await page.waitForTimeout(600);
      await page.locator("button", { hasText: "Export" }).click(), await page.locator(".menu button", { hasText: "Phase package" }).click();
      await page.locator(".paper .go", { hasText: "Make the file" }).click();
      const wait = page.waitForEvent("download"); await page.locator(".paper a.go").click(); const file = readFileSync(await (await wait).path());
      const far = await visit();
      await far.getByTitle("Library", { exact: true }).click(), await far.locator('.stock input[type="file"]').setInputFiles({ name: "x.phase", mimeType: "application/zip", buffer: file });
      await far.locator(".paper .go").last().click(); await far.locator(".paper").waitFor({ state: "detached" });
      if (await far.locator(".stock").count()) await far.locator(".stock").getByRole("button", { name: "Open it" }).click().catch(() => {});
      if (await far.locator("dialog[open]").count()) await agree(far);
      await ws(far, "Desk"); await far.locator(".machine").nth(2).waitFor(); await steady(far);
      assert.equal(await far.locator(".cord").count(), 1);
      assert.ok(Math.abs((await at(far)) - up) < 2), assert.notEqual(await machine(far, "Tin Shed").locator(".step").nth(3).getAttribute("aria-pressed"), on);
      await page.context().close(), await far.context().close();
    },
    async shut() {
      // Without a patch, with an empty one, on a small tablet, and with a loose synth.
      const page = await visit({ width: 744, height: 1133 });
      await ws(page, "Desk");
      await page.locator("button", { hasText: "An empty desk" }).click();
      await page.locator(".bench h2", { hasText: "An empty desk" }).waitFor();
      await page.locator("button", { hasText: "Put a machine on it" }).click();
      await page.getByRole("button", { name: "Add Pip" }).click(), await machine(page, "Pip").waitFor();
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("header button, .bench .tools button")].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.title || e.textContent)), [], "The rows fit");
      for (const sel of [".bench .strip > button", ".jack"]) for (const r of await page.locator(sel).evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) assert.ok(r >= 32, sel);
      await ws(page, "Patch"), await page.locator("button.add").first().click(), await page.getByLabel("Find a module").fill("synth"), await page.keyboard.press("Enter");
      await ws(page, "Desk");
      const bare = page.locator(".bare button").first();
      await bare.click(), await until(async () => (await page.locator(".machine").count()) === 2, "It got a case");
      await page.context().close();
    },
  };
  for (const [n, run] of Object.entries(tests)) if (wants(n)) await run(), console.log("ok", n);
  assert.deepEqual(failures, []);
  await b.close();
}
console.log("desk passed");
process.exit(0);
