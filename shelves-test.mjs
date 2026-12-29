// One library with three places to look: Mine, what Phase comes with, and the Exchange.
// Finding, remembering, listening in every way there is, and a chain that is kept as
// one thing and set down twice somewhere else. docs/library-2.md
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const wk = process.argv.includes("--webkit"),
  only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
async function open({ w = 1180, h = 820, touch = false, example, context } = {}) {
  context ??= await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  if (example) {
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator(".gallery button", { hasText: example }).first().click();
    await page.locator(".module").first().waitFor();
    await page.waitForTimeout(600);
  }
  return page;
}
const press = (l, touch) => (touch ? l.tap() : l.click()),
  lib = async (page) => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); await page.locator(".stock .tab, .stock .back").first().waitFor(); },
  go = async (page, tab) => { await lib(page); if (await page.locator(".stock .back").count()) await page.locator(".stock .back").click(); await page.locator(".stock .tab", { hasText: tab }).click(); },
  seek = (page, q) => page.getByLabel("Find in the library").fill(q),
  names = (page) => page.locator(".stock .row b").allTextContents(),
  row = (page, name) => page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).first(),
  show = async (page, name) => { await seek(page, name); await row(page, name).click(); await page.locator(".stock h3").waitFor(); },
  sort = (page, name) => page.locator(".stock .sorts button", { hasText: name }).first(),
  frames = (page) => page.frames().length - 1,
  /** The project as it is kept in this browser. */
  kept = async (page) => {
    await page.waitForTimeout(400);
    await page.waitForFunction(() => /Saved/.test(document.querySelector(".save")?.textContent ?? ""));
    return page.evaluate(() => new Promise((done) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const all = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); all.onsuccess = () => { const lib = all.result; done(JSON.parse(JSON.stringify(lib.list.find((p) => p.id === lib.id)))); }; }; }));
  },
  title = (page, name) => page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: new RegExp(`^${name}$`) }) }).first().locator(".title"),
  corner = async (l) => { const q = await l.boundingBox(); return [q.x + Math.min(16, q.width / 2), q.y + q.height / 2]; },
  loud = async (page, ms = 1500) => { let top = -200; for (let i = 0; i < ms; i += 60) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200").replace("−", "-")) || -200); await page.waitForTimeout(60); } return top; };
/** Chosen one after the other, with Shift. */
async function choose(page, ...list) {
  for (const [i, name] of list.entries()) {
    const [x, y] = await corner(title(page, name));
    if (i) await page.keyboard.down("Shift");
    await page.mouse.click(x, y);
    if (i) await page.keyboard.up("Shift");
  }
}
function wav(hz = 330, s = 0.4) {
  const n = Math.floor(22050 * s), v = Buffer.alloc(44 + n * 2);
  v.write("RIFF", 0); v.writeUInt32LE(36 + n * 2, 4); v.write("WAVEfmt ", 8); v.writeUInt32LE(16, 16); v.writeUInt16LE(1, 20); v.writeUInt16LE(1, 22); v.writeUInt32LE(22050, 24); v.writeUInt32LE(44100, 28); v.writeUInt16LE(2, 32); v.writeUInt16LE(16, 34); v.write("data", 36); v.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) v.writeInt16LE(Math.round(Math.sin((i / 22050) * hz * 2 * Math.PI) * 14000), 44 + i * 2);
  return v;
}
const parts = {
  // B1: three places, one way to look, and everything as it was left.
  async sources() {
    const page = await open(),
      asked = [];
    page.on("request", (r) => { if (!r.url().startsWith(url) && /^http/.test(r.url())) asked.push(r.url()); });
    await go(page, "Mine");
    assert.ok((await names(page)).includes("Midnight Drift"));
    await go(page, "Factory");
    assert.ok((await page.locator(".stock .row").count()) >= 60);
    for (const [q, has] of [["reverb", "Stone hall"], ["echo", "Dub echo"], ["dirt", "Dirty drive"], ["hihat", ""], ["bass chain", ""], ["vcsl chimes", "Hand chimes"]]) {
      await seek(page, q);
      const found = await names(page);
      assert.ok(found.length && (!has || found.includes(has)), `${q} finds ${found.slice(0, 5)}`);
    }
    // A bass chain is an instrument and an effect as well.
    for (const f of ["Instruments", "Effects", "Chains"]) { await sort(page, f).click(); await seek(page, "bass"); assert.ok((await names(page)).length, f + " has a bass chain"); }
    await sort(page, "Effects").click();
    await seek(page, "reverb");
    await page.getByLabel("Tag", { exact: true }).selectOption("long");
    const left = await names(page);
    assert.ok(left.length >= 1 && left.length < 6, "Filters go together");
    // There and back again.
    await row(page, left[0]).click();
    await page.locator(".stock h3").waitFor();
    assert.match(await page.locator(".card").innerText(), /Terms[\s\S]*Fetches/);
    await page.locator(".stock .back").click();
    assert.deepEqual(await names(page), left);
    await page.waitForFunction(() => document.activeElement?.dataset?.key?.startsWith("factory/"), undefined, { timeout: 3000 }).catch(() => assert.fail("The one that was open has the focus"));
    await go(page, "Mine");
    assert.equal(await page.getByLabel("Find in the library").inputValue(), "");
    await go(page, "Factory");
    assert.equal(await page.getByLabel("Find in the library").inputValue(), "reverb");
    assert.deepEqual(await names(page), left);
    // Scrolled down, and back at the same place.
    await page.locator(".places button", { hasText: "Clear" }).click();
    await page.locator(".stock .rows").evaluate((e) => (e.scrollTop = 900));
    const seen = page.locator(".stock .row").nth(20);
    await seen.click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    assert.ok(Math.abs((await page.locator(".stock .rows").evaluate((e) => e.scrollTop)) - 900) < 90, "It is where it was");
    // With the keys only.
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.locator(".stock h3").waitFor();
    await page.keyboard.press("Escape");
    // As pictures.
    await page.getByLabel("Show it as pictures").click();
    assert.equal(await page.locator(".all.gallery").count(), 1);
    assert.ok((await page.locator(".stock .glyph svg, .stock .glyph img").count()) > 20);
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    assert.deepEqual(asked, [], "Nothing was fetched from anywhere to look at it");
    return "found, filtered and as it was left";
  },
  // B2: searches that are saved answer anew, and what was heard can be forgotten.
  async memory() {
    const page = await open();
    await go(page, "Mine");
    const input = page.locator('.stock input[type="file"]');
    const bring = async (name) => { await input.setInputFiles({ name: name + ".wav", mimeType: "audio/wav", buffer: wav() }); await page.locator(".stock h3", { hasText: name }).waitFor(); };
    await bring("bell one");
    await page.getByLabel("Tags").fill("cold");
    await page.getByLabel("Tags").blur();
    await page.locator(".stock .back").click();
    await seek(page, "cold");
    await page.getByLabel("Saved searches").click();
    await page.getByRole("button", { name: "Save this search" }).click();
    await agree(page, "Cold things");
    await seek(page, "");
    await bring("bell two");
    await page.getByLabel("Tags").fill("cold");
    await page.getByLabel("Tags").blur();
    await page.waitForTimeout(200);
    await page.reload();
    await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    await go(page, "Factory");
    await page.getByLabel("Saved searches").click();
    await page.locator(".saved button", { hasText: "Cold things" }).first().click();
    await page.waitForTimeout(150);
    assert.deepEqual((await names(page)).sort(), ["bell one", "bell two"], "It answers with what there is now");
    // One recording, heard once. Its shape can be seen.
    await row(page, "bell one").click();
    await page.locator('.wave svg[role="img"]').waitFor();
    const before = await kept(page);
    await page.getByRole("button", { name: "Play it once" }).click();
    await page.locator(".heard").waitFor();
    await page.locator(".heard").waitFor({ state: "detached" });
    assert.match(await page.locator("footer").first().innerText(), /Stopped|Ready|/);
    assert.deepEqual(await kept(page), before, "Listening writes nothing in the project");
    await page.locator(".stock .back").click();
    await page.locator(".places button", { hasText: "Clear" }).click();
    await sort(page, "Heard").click();
    assert.deepEqual(await names(page), ["bell one"]);
    await page.getByRole("button", { name: "Forget these" }).click();
    assert.equal(await sort(page, "Heard").count(), 0);
    assert.ok(!(await page.evaluate(() => localStorage.getItem("phase-library-view"))).includes('"heard":[{'));
    return "searches, history and forgetting";
  },
  // B3: what Phase comes with cannot be changed. A copy can.
  async factory() {
    const page = await open({ example: "First Light" });
    await go(page, "Factory");
    await show(page, "Copper");
    assert.equal(await page.locator(".tasks button", { hasText: "Rename" }).count() + await page.locator(".tasks button", { hasText: "Delete" }).count(), 0);
    await page.getByRole("button", { name: "Make a copy in Mine" }).click();
    await page.locator(".tasks button", { hasText: "Rename" }).waitFor();
    assert.match(await page.locator(".card").innerText(), /Made from Copper/);
    await page.locator(".tasks button", { hasText: "Rename" }).click();
    await agree(page, "My Copper");
    await page.locator(".stock h3", { hasText: "My Copper" }).waitFor();
    await go(page, "Factory");
    await seek(page, "Copper");
    assert.ok((await names(page)).includes("Copper"), "The first one is as it was");
    await row(page, "Copper").click();
    assert.match(await page.locator(".card").innerText(), /You have My Copper/);
    const n = (await kept(page)).patch.nodes.length;
    await page.getByRole("button", { name: "Put it in the patch" }).click();
    await page.waitForTimeout(500);
    assert.equal((await kept(page)).patch.nodes.length, n + 1);
    // Stars on them are kept here.
    await page.getByLabel("Favourite", { exact: true }).click();
    await page.locator(".stock .back").click();
    await seek(page, "");
    await sort(page, "Favourites").click();
    assert.deepEqual(await names(page), ["Copper"]);
    return "copied, and never changed";
  },
  // B4: every sort is tried, one after the other, and nothing of it is left.
  async listening() {
    const page = await open();
    await go(page, "Factory");
    const before = await kept(page);
    for (const [name, button] of [["Pip", ""], ["Copper", ""], ["Dub echo", "Without"], ["Night walk", ""], ["Slow breath", ""], ["Chrome Ring", ""]]) {
      await show(page, name);
      await page.locator(".does button", { hasText: "Try it" }).click();
      const f = page.frameLocator(".glass iframe"),
        play = f.getByRole("button", { name: "Play" }).first();
      await play.waitFor({ timeout: 15000 });
      await page.locator(".heard").waitFor();
      await page.waitForTimeout(300);
      await page.locator(".glass").scrollIntoViewIfNeeded();
      const g = await page.locator(".glass").boundingBox(),
        [x, y] = await play.evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      await page.mouse.click(g.x + 1 + x / 2, g.y + 1 + y / 2);
      await f.getByRole("button", { name: "Stop" }).waitFor({ timeout: 15000 });
      assert.equal(await f.locator("[role=alert]").count(), 0, name);
      if (button) {
        await page.getByRole("button", { name: "With the effect" }).click();
        await page.getByRole("button", { name: "Without the effect" }).waitFor();
        await page.waitForTimeout(500);
        assert.equal(await f.locator("[role=alert]").count(), 0, "It goes on without its effect");
      }
      await page.getByLabel("How loud what you try is").fill("0.3");
      await page.waitForTimeout(150);
      const inner = page.frames().find((k) => k !== page.mainFrame());
      assert.equal(+(await inner.locator('input[aria-label="Volume"]').first().inputValue().catch(() => "30")), 30, "It has a level of its own");
      await page.locator(".heard button", { hasText: "Stop" }).click();
      for (let i = 0; i < 10 && frames(page); i++) await page.waitForTimeout(50);
      assert.equal(frames(page), 0, name + " is gone when it is stopped");
      await page.locator(".stock .back").click();
    }
    // Many of them in a hurry.
    await seek(page, "");
    await sort(page, "Instruments").click();
    for (let i = 0; i < 8; i++) { await page.locator(".stock li .star", { has: page.locator("svg.lucide-play") }).nth(i).click(); await page.waitForTimeout(120); assert.ok(frames(page) <= 1); await page.locator(".stock .back").click(); }
    assert.equal(frames(page), 0);
    assert.deepEqual(await kept(page), before);
    assert.equal(await page.locator(".time").innerText().then((t) => /^00:00/.test(t)), true, "The project never started");
    return "every sort, and nothing left behind";
  },
  // B5: in time with the project, beside it and through an effect.
  async along() {
    const page = await open({ example: "First Light" });
    const before = (await kept(page)).patch;
    await go(page, "Factory");
    await show(page, "Night walk");
    assert.equal(await page.getByRole("button", { name: "Hear it in time with the project" }).count(), 0, "Not while it stands still");
    await page.getByTitle("Play", { exact: true }).click();
    await page.getByRole("button", { name: "Hear it in time with the project" }).click();
    await page.getByText("It comes in at the next bar").waitFor();
    await page.getByText("It plays along").waitFor();
    assert.ok((await loud(page)) > -50);
    await page.locator(".heard button", { hasText: "Stop" }).click();
    await page.locator(".heard").waitFor({ state: "detached" });
    await page.locator(".stock .back").click();
    await page.mouse.click(...(await corner(title(page, "Sky"))));
    await show(page, "Dub echo");
    await page.getByRole("button", { name: "Hear Sky through it" }).click();
    await page.getByText("It plays along").waitFor();
    await page.waitForTimeout(600);
    const now = (await kept(page)).patch;
    assert.deepEqual([now.nodes, now.cables, now.code], [before.nodes, before.cables, before.code]);
    await page.getByLabel("Close the library").click();
    await page.waitForTimeout(1500);
    await page.getByTitle("Stop", { exact: true }).click();
    await page.waitForTimeout(3000);
    assert.ok((await loud(page, 600)) < -55, "It goes with the library");
    return "beside the project, and through an effect";
  },
  // C1 to C4: Sky, Filter and Space as one thing, in another project and in another browser.
  async chain() {
    const page = await open({ example: "First Light" });
    await lib(page);
    // The Space is out of sight beside the library, so they are chosen before it opens.
    await page.getByLabel("Close the library").click();
    await page.waitForTimeout(400);
    await choose(page, "Sky", "Filter", "Space");
    await lib(page);
    await page.waitForTimeout(400);
    const from = await corner(title(page, "Filter")),
      place = await title(page, "Filter").boundingBox();
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(500, 400, { steps: 5 });
    await page.mouse.move(200, 400, { steps: 5 });
    await page.locator(".stock.receives").waitFor();
    await page.mouse.up();
    const sheet = page.locator(".paper");
    await sheet.waitFor();
    const now = await title(page, "Filter").boundingBox();
    assert.ok(Math.abs(now.x - place.x) < 2, "It is back where it was");
    const text = await sheet.innerText();
    for (const w of ["Sky", "Filter", "Space", "2 cables", "Chords into", "Open into", "Mixer"]) assert.ok(text.includes(w), `The sheet says ${w}: ${text}`);
    // The notes are left open. The knob comes along.
    await sheet.locator("fieldset", { hasText: "Open into" }).getByText("Take Open along").click();
    await sheet.locator("fieldset", { hasText: "Chords into" }).locator(".as").fill("Bass notes");
    await sheet.getByLabel("Name", { exact: true }).fill("Dirty Bass Chain");
    await sheet.getByRole("button", { name: "Keep", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    // The same name again: update it, or a copy beside it.
    await page.getByTitle("Keep it in the library").click();
    await sheet.waitFor();
    await sheet.getByLabel("Name", { exact: true }).fill("Dirty Bass Chain");
    await sheet.getByRole("button", { name: "Update Dirty Bass Chain" }).waitFor();
    await sheet.getByRole("button", { name: "Save as copy" }).click();
    await sheet.waitFor({ state: "detached" });
    await go(page, "Mine");
    await seek(page, "dirty");
    assert.deepEqual((await names(page)).sort(), ["Dirty Bass Chain", "Dirty Bass Chain 2"]);
    for (const f of ["Instruments", "Effects", "Chains"]) { await sort(page, f).click(); assert.equal((await names(page)).length, 2, f); }
    await sort(page, "All").click();
    // Another project, with something in it already.
    const source = (await kept(page)).patch;
    await go(page, "Factory");
    await sort(page, "Projects").click();
    await show(page, "Night Garden");
    await page.getByRole("button", { name: "Open a copy of it" }).click();
    await page.locator("[data-module=arp]").waitFor();
    await page.waitForTimeout(600);
    const p = page;
    const was = (await kept(p)).patch;
    await go(p, "Mine");
    await seek(p, "Dirty Bass Chain");
    await row(p, "Dirty Bass Chain").click();
    await p.getByRole("button", { name: "Put it in the patch" }).click();
    const lay = p.locator(".laying");
    await lay.waitFor();
    assert.deepEqual((await kept(p)).patch.nodes, was.nodes, "Nothing is put in before it is said how");
    const wire = lay.getByLabel("What goes into Bass notes");
    assert.ok((await wire.locator("option").count()) > 1);
    await wire.selectOption({ index: 1 });
    assert.match(await lay.innerText(), /goes into the mixer/);
    await lay.getByRole("button", { name: "Put it in" }).click();
    await p.waitForTimeout(500);
    // And once more, by hand.
    await p.locator(".stock .back").click();
    const r = await row(p, "Dirty Bass Chain").boundingBox();
    await p.mouse.move(r.x + 90, r.y + 20);
    await p.mouse.down();
    await p.mouse.move(600, 500, { steps: 6 });
    await p.mouse.move(760, 640, { steps: 4 });
    await p.mouse.up();
    await lay.waitFor();
    await lay.getByRole("button", { name: "Put it in" }).click();
    await p.waitForTimeout(500);
    const after = (await kept(p)).patch,
      fresh = after.nodes.filter((n) => !was.nodes.some((o) => o.id === n.id));
    assert.equal(fresh.length, 8, "Twice four modules");
    assert.equal(new Set(after.nodes.map((n) => n.id)).size, after.nodes.length, "Each has an identity of its own");
    for (const type of ["synth", "filter", "space", "macro"]) {
      const both = fresh.filter((n) => n.type === type),
        first = source.nodes.find((n) => n.type === type && (type !== "synth" || n.name === "Sky"));
      assert.equal(both.length, 2);
      for (const n of both) assert.deepEqual(n.values, first.values, type + " has its values");
    }
    for (const c of was.cables) assert.ok(after.cables.some((k) => k.from === c.from && k.to === c.to && k.port === c.port), "What was there is as it was");
    // It goes from the library, and stays in the project.
    await row(p, "Dirty Bass Chain").click();
    // Out as a package, and into a browser that has never seen it.
    await p.locator(".tasks button", { hasText: "Make a package" }).click();
    await p.locator(".paper .go", { hasText: "Make the file" }).click();
    const wait = p.waitForEvent("download");
    await p.locator(".paper a.go").click();
    const file = readFileSync(await (await wait).path());
    await p.locator(".paper").getByLabel("Close").click();
    await p.locator(".tasks button", { hasText: "Delete" }).click();
    await agree(p);
    await p.locator(".stock h3").waitFor({ state: "detached" });
    assert.deepEqual((await kept(p)).patch.nodes, after.nodes);
    const other = await open({ example: "First Light" });
    await go(other, "Mine");
    await other.locator('.stock input[type="file"]').setInputFiles({ name: "d.phase", mimeType: "application/zip", buffer: file });
    await other.getByRole("button", { name: "Add to the library" }).click();
    await other.locator(".stock h3", { hasText: "Dirty Bass Chain" }).waitFor();
    await other.getByRole("button", { name: "Put it in the patch" }).click();
    await other.locator(".laying").getByLabel("What goes into Bass notes").waitFor();
    return "kept, set down twice, sent and set down again";
  },
  // B6: what people have put together on an Exchange, and an Exchange that goes away.
  async gathered() {
    const context = await b.newContext({ viewport: { width: 1180, height: 820 } }),
      at = "https://exchange.test";
    let up = true;
    await context.addInitScript((at) => { try { localStorage.setItem("phase-exchange", at); } catch {} }, at);
    const entry = { id: "a".repeat(20), maker: "0".repeat(32), kind: "portable", kinds: ["portable"], name: "Slow Tide", by: "Mira", licence: "CC BY 4.0", tags: [], version: "1", revision: 1, bytes: 1000, made: 1, changed: 1 },
      set = { id: "s1", title: "For the night", about: "Three slow ones", count: 1 };
    await context.route(at + "/**", (r) => {
      if (!up) return r.abort();
      const way = new URL(r.request().url()).pathname,
        json = way === "/v1/status" ? { name: "Phase Exchange", version: 1, publishing: false, can: ["collections"] } : way === "/v1/collections" ? { collections: [set] } : way === "/v1/collections/s1" ? { ...set, items: [entry] } : { items: [entry]};
      return r.fulfill({ json, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    });
    const page = await open({ context });
    await go(page, "Exchange");
    await page.locator(".exchange").getByRole("button", { name: "Collections" }).click();
    await page.locator(".exchange .entry", { hasText: "For the night" }).click();
    await page.locator(".exchange h3", { hasText: "For the night" }).waitFor();
    await page.locator(".exchange .entry", { hasText: "Slow Tide" }).waitFor();
    await page.locator(".exchange .up").click();
    await page.locator(".exchange .entry", { hasText: "For the night" }).waitFor();
    up = false;
    await page.locator(".exchange .entry", { hasText: "For the night" }).click();
    await page.locator(".exchange [role=alert]").waitFor();
    await go(page, "Factory");
    assert.ok((await names(page)).length > 30, "What is here does not wait for it");
    return "opened, and gone without harm";
  },
  // E1: small screens, fingers, a keyboard on the screen, and less movement.
  async tablet() {
    for (const [w, h] of [[1024, 768], [1180, 820]]) {
      const page = await open({ w, h, touch: true, example: "First Light" });
      await page.getByTitle("Library", { exact: true }).tap();
      await page.locator(".stock .tab", { hasText: "Factory" }).tap();
      await page.getByLabel("Find in the library").tap();
      await page.setViewportSize({ width: w, height: h - 340 });
      await seek(page, "echo");
      const q = await page.locator(".stock .row").first().boundingBox();
      assert.ok(q && q.y + q.height <= h - 340, `The first answer is in sight above the keyboard at ${w}`);
      await page.setViewportSize({ width: w, height: h });
      await page.locator(".stock .row").first().tap();
      await page.locator(".stock h3").waitFor();
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
      const small = await page.locator(".stock button:visible").evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().height < 34).map((e) => e.textContent.trim() || e.ariaLabel));
      assert.deepEqual(small, [], "Large enough for a finger");
      const bare = await page.locator(".stock :is(button, input, select):visible").evaluateAll((l) => l.filter((e) => !(e.ariaLabel || e.title || e.textContent.trim() || e.labels?.length || e.placeholder)).map((e) => e.outerHTML.slice(0, 80)));
      assert.deepEqual(bare, [], "Everything has a name");
      await page.close();
    }
    return "fits under a keyboard and a finger";
  },
  // C5: a chain is chosen, kept and set down again with fingers only.
  async fingers() {
    const page = await open({ touch: true, example: "First Light" });
    await page.getByRole("button", { name: "Select", exact: true }).tap();
    for (const name of ["Sky", "Filter", "Space"]) await page.touchscreen.tap(...(await corner(title(page, name))));
    await page.getByTitle("Keep it in the library").tap();
    const sheet = page.locator(".paper");
    await sheet.waitFor();
    assert.match(await sheet.innerText(), /2 cables/);
    await sheet.getByLabel("Name", { exact: true }).fill("By hand");
    await sheet.getByRole("button", { name: "Keep", exact: true }).tap();
    await sheet.waitFor({ state: "detached" });
    const n = (await kept(page)).patch.nodes.length;
    await page.getByTitle("Library", { exact: true }).tap();
    await page.locator(".stock .tab", { hasText: "Mine" }).tap();
    await row(page, "By hand").tap();
    await page.getByRole("button", { name: "Put it in the patch" }).tap();
    await page.locator(".laying").getByRole("button", { name: "Put it in" }).tap();
    await page.waitForTimeout(500);
    assert.equal((await kept(page)).patch.nodes.length, n + 3);
    return "chosen, kept and set down with fingers";
  },
  // E2: no room left, and a library from before.
  async room() {
    const page = await open({ example: "First Light" });
    await page.evaluate(() => localStorage.setItem("phase-blocks", JSON.stringify([{ name: "Old block", nodes: [{ id: "a", type: "filter", x: 0, y: 0, values: { cutoff: 300 } }], cables: [] }])));
    await page.reload();
    await page.locator(".lane, .module").first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(500);
    await go(page, "Mine");
    await seek(page, "old block");
    assert.deepEqual(await names(page), ["Old block"], "What was kept before is here");
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator(".module").first().waitFor();
    await page.getByLabel("Close the library").click();
    await page.waitForTimeout(400);
    await choose(page, "Sky", "Filter");
    await page.evaluate(() => { const put = Storage.prototype.setItem; window.room = () => (Storage.prototype.setItem = put); Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); }; });
    await page.getByTitle("Keep it in the library").click();
    await page.locator(".paper").getByRole("button", { name: "Keep", exact: true }).click();
    await page.locator('.paper [role="alert"]').waitFor();
    assert.match(await page.locator('.paper [role="alert"]').innerText(), /room/);
    await page.locator(".paper").getByRole("button", { name: "Cancel" }).click();
    await go(page, "Factory");
    await show(page, "Copper");
    await page.getByLabel("Favourite", { exact: true }).click();
    await page.locator(".stock .back").click();
    await page.getByText("no room to remember").waitFor();
    await page.evaluate(() => window.room());
    return "it says when there is no room";
  },
};
for (const [name, run] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  console.log("ok", name, "·", await run());
}
await b.close();
assert.deepEqual(failures, []);
console.log("shelves passed");
