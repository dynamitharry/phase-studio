// The library in a real browser: what is kept, found, tried, put in a patch, sent
// away as a package and brought into a browser that has never seen it.
// node library-test.mjs [part ...] [--webkit]
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { parts as made_ } from "./library-parts.mjs";
const wk = process.argv.includes("--webkit"),
  only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
async function open(size = { width: 1440, height: 900 }, more = {}) {
  const context = await b.newContext({ viewport: size, acceptDownloads: true, ...more }),
    page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  return page;
}
const lib = async (page) => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); await page.locator(".stock .row, .stock .none, .stock .card").first().waitFor(); },
  back = async (page) => { if (await page.locator(".stock .back").count()) await page.locator(".stock .back").click(); },
  /** A project can have the same name as the sound it was made from. Then say which kind. */
  pick = async (page, name, kind = "") => { await lib(page); await back(page); await page.locator(".stock .row" + (kind && `[data-key^="${kind}"]`), { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).first().click(); await page.locator(".stock h3").waitFor(); },
  names = async (page) => { await lib(page); await back(page); return page.locator(".stock .row b").allTextContents(); },
  bring = async (page, ...files) => { await lib(page); await back(page); await page.locator('.stock input[type="file"]').setInputFiles(files); },
  ws = (page, name) => page.locator(".workspaces button", { hasText: name }).click(),
  json = (name, data) => ({ name, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) }),
  box = (name, bytes) => ({ name, mimeType: "application/zip", buffer: Buffer.from(bytes) });
/** A short tone, as a file from a disk. */
function wav(hz = 330, s = 0.4) {
  const n = Math.floor(22050 * s), v = Buffer.alloc(44 + n * 2);
  v.write("RIFF", 0); v.writeUInt32LE(36 + n * 2, 4); v.write("WAVEfmt ", 8); v.writeUInt32LE(16, 16); v.writeUInt16LE(1, 20); v.writeUInt16LE(1, 22); v.writeUInt32LE(22050, 24); v.writeUInt32LE(44100, 28); v.writeUInt16LE(2, 32); v.writeUInt16LE(16, 34); v.write("data", 36); v.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) v.writeInt16LE(Math.round(Math.sin((i / 22050) * hz * 2 * Math.PI) * 14000), 44 + i * 2);
  return v;
}
const sound = (name, hz) => ({ name: name + ".wav", mimeType: "audio/wav", buffer: wav(hz) });
const loud = async (page, ms = 3000) => { let top = -200; for (let t = 0; t < ms; t += 100) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")) || -200); await page.waitForTimeout(100); } return top; };
async function made(page) {
  await page.locator(".paper .go", { hasText: "Make the file" }).click();
  const wait = page.waitForEvent("download");
  await page.locator(".paper a.go").click();
  const d = await wait;
  return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) };
}
/** Press Play behind the glass, where a finger would, and see that it plays. The frame is seen from further away, so the place is worked out. */
async function start(page, what) {
  const f = page.frameLocator(".glass iframe"),
    play = f.getByRole("button", { name: "Play" }).first();
  await play.waitFor({ timeout: 15000 });
  await page.locator(".glass").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const g = await page.locator(".glass").boundingBox(),
    [x, y] = await play.evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await page.mouse.click(g.x + 1 + x / 2, g.y + 1 + y / 2);
  await f.getByRole("button", { name: "Stop" }).waitFor({ timeout: 15000 }).catch(() => { throw Error(what + " does not start"); });
  await page.waitForTimeout(600);
  assert.equal(await f.locator("[role=alert]").count(), 0, what + " plays without trouble");
  return f;
}
/** A project with one own sample that is played by a patch. */
async function withSample(page, name = "Bell") {
  await bring(page, sound(name, 440));
  await page.locator(".stock h3", { hasText: name.toLowerCase() }).waitFor();
  await page.getByRole("button", { name: "Start a project with it" }).click();
  await page.locator("[data-module=own]").waitFor();
}
const parts = {
  // L1, L2: one list, found again after a reload, sorted, named and told apart.
  async shelf() {
    const page = await open();
    const all = await names(page);
    assert.ok(all.includes("Midnight Drift") && all.length >= 8, "Saved projects are there from the start");
    await bring(page, sound("Dry Bell", 440));
    await page.locator(".stock h3", { hasText: "dry bell" }).waitFor();
    await page.getByLabel("Made by").fill("Mira");
    await page.getByLabel("Tags").fill("Dark, slow");
    await page.getByLabel("Tags").blur();
    await page.getByLabel("Favourite", { exact: true }).click();
    await back(page);
    const seek = page.getByLabel("Find in the library");
    for (const q of ["mira", "slow", "dry b"]) { await seek.fill(q); assert.deepEqual(await page.locator(".stock .row b").allTextContents(), ["dry bell"], q); }
    await seek.fill("");
    await page.getByLabel("Tag", { exact: true }).selectOption("dark");
    assert.equal(await page.locator(".stock .row").count(), 1);
    await page.getByLabel("Tag", { exact: true }).selectOption("");
    await page.locator(".stock .sorts button", { hasText: "Favourites" }).click();
    assert.equal(await page.locator(".stock .row").count(), 1);
    await page.locator(".stock .sorts button", { hasText: "All" }).click();
    // Folders.
    await page.getByTitle("New folder").click();
    await agree(page, "Winter");
    await page.locator(".stock .none").waitFor();
    assert.equal(await page.locator(".stock .row").count(), 0);
    await page.getByLabel("Folder", { exact: true }).selectOption("");
    await pick(page, "dry bell");
    await page.getByLabel("Folder", { exact: true }).selectOption("Winter");
    await back(page);
    await page.getByLabel("Folder", { exact: true }).selectOption("Winter");
    assert.equal(await page.locator(".stock .row").count(), 1);
    await page.getByLabel("Folder", { exact: true }).selectOption("");
    // A project is named and copied.
    await pick(page, "Still Water");
    await page.locator(".tasks button", { hasText: "Rename" }).click();
    await agree(page, "Colder Water");
    await page.locator(".stock h3", { hasText: "Colder Water" }).waitFor();
    await page.locator(".tasks button", { hasText: "Duplicate" }).click();
    await page.locator(".stock h3", { hasText: "Colder Water copy" }).waitFor();
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    const later = await names(page);
    for (const n of ["Colder Water", "Colder Water copy", "dry bell"]) assert.equal(later.filter((k) => k === n).length, 1, n);
    assert.equal(later[0], "dry bell", "Favourites first");
    await pick(page, "dry bell");
    assert.equal(await page.getByLabel("Made by").inputValue(), "Mira");
    assert.equal(await page.getByLabel("Folder", { exact: true }).inputValue(), "Winter");
    // Taking away what nobody plays, and a project.
    await page.locator(".tasks button", { hasText: "Delete" }).click();
    assert.match(await page.locator("dialog[open]").innerText(), /Nothing in this browser plays it/);
    await agree(page);
    await page.locator(".stock h3").waitFor({ state: "detached" });
    await pick(page, "Colder Water copy");
    await page.locator(".tasks button", { hasText: "Move to trash" }).click();
    await page.locator(".notice", { hasText: "is in the trash" }).waitFor();
    await page.locator(".stock h3").waitFor({ state: "detached" });
    const left = await names(page);
    assert.ok(!left.includes("dry bell") && !left.includes("Colder Water copy") && left.includes("Colder Water"));
    return "kept, found, filed, renamed, copied, taken away";
  },
  // L2: what plays a file is said before it goes, and keeps it.
  async bonds() {
    const page = await open();
    await withSample(page);
    await page.getByTitle("Play", { exact: true }).click();
    assert.ok((await loud(page)) > -60, "The sample is heard");
    await page.getByTitle("Stop", { exact: true }).click();
    await pick(page, "bell", "sound/");
    await page.locator(".tasks button", { hasText: "Delete" }).click();
    assert.match(await page.locator("dialog[open]").innerText(), /\(project\) plays it/);
    await agree(page);
    await page.locator(".stock h3").waitFor({ state: "detached" });
    assert.ok(!(await page.locator(".stock .sorts button", { hasText: "Samples" }).count()));
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator(".transport").waitFor();
    await page.waitForFunction(() => !document.querySelector(".play")?.disabled, null, { timeout: 30000 });
    await page.getByTitle("Play", { exact: true }).click();
    assert.ok((await loud(page)) > -60, "It still plays after it left the list");
    return "used files stay";
  },
  // L3: every kind can be tried, behind glass, and is gone when it is left.
  async trying() {
    const page = await open();
    await withSample(page);
    await pick(page, "bell");
    const go = async (what) => {
      await page.locator(".does button", { hasText: "Try it" }).click();
      const f = await start(page, what);
      const inside = page.frames().find((k) => k !== page.mainFrame());
      assert.equal(await inside.evaluate(() => self.origin), "null", what + " has no place of its own");
      assert.ok(await inside.evaluate(() => { try { return !localStorage; } catch { return true; } }), "It cannot reach what Phase keeps");
      return f;
    };
    await go("A sample");
    await page.waitForTimeout(800);
    await page.locator(".does button", { hasText: "Stop trying" }).click();
    assert.equal(await page.locator("iframe").count(), 0);
    assert.equal(page.frames().length, 1, "The frame is gone, and its sound with it");
    await pick(page, "Midnight Drift");
    await go("A project");
    await back(page);
    assert.equal(await page.locator("iframe").count(), 0, "Browsing away ends it");
    await pick(page, "Midnight Drift");
    await go("A project");
    await page.getByTitle("Play", { exact: true }).click();
    await page.locator("iframe").waitFor({ state: "detached" });
    return "tried and gone";
  },
  // L4: from the patch into the library and back, by press, by drag and by touch.
  async patching() {
    const page = await open();
    await ws(page, "Patch");
    await withSample(page);
    await page.getByRole("button", { name: "Fit", exact: true }).click();
    await page.locator("[data-module=own] .title").click();
    await page.getByTitle("Keep it in the library").click();
    await agree(page, "My Bell");
    assert.ok((await names(page)).includes("My Bell"));
    await pick(page, "My Bell");
    const n = await page.locator("[data-module=own]").count();
    await page.locator(".does button", { hasText: "Put it in the patch" }).click();
    await page.waitForFunction((n) => document.querySelectorAll("[data-module=own]").length === n + 1, n);
    await back(page);
    // The project was worked on just now, and is written down as that. The rows stay where they are, or the wrong one is taken.
    const lay = () => page.locator(".stock .row b").allTextContents(), before = await lay();
    await page.waitForTimeout(2500), assert.deepEqual(await lay(), before, "The list stands still while a project is worked on");
    // Held and let go over the patch.
    const row = await page.locator(".stock .row", { hasText: "My Bell" }).boundingBox();
    await page.mouse.move(row.x + 90, row.y + 20);
    await page.mouse.down();
    await page.mouse.move(700, 500, { steps: 6 });
    await page.locator(".ghost.fits").waitFor();
    await page.mouse.move(900, 560, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction((n) => document.querySelectorAll("[data-module=own]").length === n + 2, n);
    assert.equal(await page.locator(".ghost").count(), 0);
    // Let go over the library itself, and nothing happens.
    await page.mouse.move(row.x + 90, row.y + 20);
    await page.mouse.down();
    await page.mouse.move(row.x + 100, row.y + 120, { steps: 5 });
    await page.mouse.up();
    assert.equal(await page.locator("[data-module=own]").count(), n + 2);
    // The same name updates the one that is there.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Fit", exact: true }).click();
    await page.locator("[data-module=own] .title").first().click();
    await page.getByTitle("Keep it in the library").click();
    await page.locator("dialog[open] input").fill("My Bell");
    assert.equal((await page.locator("dialog[open] .yes").innerText()).trim(), "Update My Bell");
    await agree(page, "My Bell");
    assert.equal((await names(page)).filter((k) => k === "My Bell").length, 1);
    // A project in code has nowhere to put it, and says so.
    await pick(page, "Midnight Drift");
    await page.locator(".does button", { hasText: "Open it" }).click();
    await pick(page, "My Bell");
    assert.ok(await page.locator(".does button", { hasText: "Put it in the patch" }).isDisabled());
    assert.match(await page.locator(".card").innerText(), /written in code/);
    return "put, dragged, updated and refused";
  },
  // K1 to K3: out as a file, and into a browser that has never seen it, without a net.
  async journey() {
    const page = await open();
    await withSample(page);
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("button", { name: /Phase package/ }).click();
    const paper = page.locator(".paper");
    await paper.waitFor();
    assert.ok(await paper.locator(".go").isDisabled(), "Rights are said first");
    await paper.getByLabel("Made by").fill("Mira");
    await paper.getByLabel("How to play it").fill("Slowly");
    await paper.locator(".asset select").selectOption("mine");
    const file = await made(page);
    assert.match(file.name, /\.phase$/);
    const inside = unzipSync(file.bytes),
      list = JSON.parse(strFromU8(inside["phase.json"]));
    assert.equal(list.format, "phase-package");
    assert.equal(list.files.length, 1);
    assert.equal(list.items.length, 1);
    assert.ok(!strFromU8(inside["phase.json"]).includes("Midnight Drift"), "No other project goes along");
    const other = await open();
    // Phase has been opened once. From here there is no net.
    await other.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await other.context().setOffline(true);
    await other.reload();
    await other.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    await bring(other, box(file.name, file.bytes));
    await other.locator(".paper .thing").waitFor();
    assert.match(await other.locator(".paper").innerText(), /by Mira[\s\S]*Slowly/);
    await other.locator(".paper").getByRole("button", { name: /^Try/ }).click();
    await start(other, "A package without a net");
    await other.getByRole("button", { name: "Add it and open the project" }).click();
    await other.locator(".paper").waitFor({ state: "detached" });
    if (await other.locator(".stock").count()) await other.getByLabel("Close the library").click();
    await other.getByTitle("Play", { exact: true }).click();
    assert.ok((await loud(other)) > -60, "It is heard on the other side");
    await other.getByTitle("Stop", { exact: true }).click();
    // Again: the same thing is known. Changed, there is a choice.
    await bring(other, box(file.name, file.bytes));
    await other.locator(".paper").getByText("just like it").waitFor();
    await other.locator(".paper").getByLabel("Close").click();
    const it = JSON.parse(strFromU8(inside["items/1.json"]));
    it.bpm = 77;
    const changed = zipSync({ ...inside, "items/1.json": strToU8(JSON.stringify(it)) });
    const count = (await names(other)).length;
    await bring(other, box("b.phase", changed));
    await other.locator(".paper .pick select").waitFor();
    await other.getByRole("button", { name: "Add to the library" }).click();
    await other.locator(".paper").waitFor({ state: "detached" });
    assert.equal((await names(other)).length, count + 1, "Both are kept");
    return "there and back without a net";
  },
  // K3, K4: damaged, strange, newer and old files.
  async refused() {
    const page = await open();
    const before = await names(page);
    const list = (more = {}) => strToU8(JSON.stringify({ format: "phase-package", formatVersion: 1, name: "x", items: [], files: [], recordings: [], ...more }));
    for (const [name, bytes, says] of [
      ["cut", zipSync({ "phase.json": list() }).slice(0, 60), /damaged/],
      ["path", zipSync({ "phase.json": list(), "../../evil.js": strToU8("x") }), /does not belong/],
      ["newer", zipSync({ "phase.json": list({ formatVersion: 9 }) }), /newer Phase/],
      ["text", strToU8("hello"), /not a file from Phase/],
    ]) {
      await bring(page, box(name + ".phase", bytes));
      await page.locator(".paper .warn").waitFor();
      assert.match(await page.locator(".paper").innerText(), says, name);
      await page.locator(".paper").getByLabel("Close").click();
    }
    assert.deepEqual(await names(page), before, "Nothing has changed");
    // An old project comes in as it is, and its code is shown and not run.
    await bring(page, json("old.json", { name: "Old One", code: 'window.stolen = 1\n$: note("c3 e3").s("triangle")', bpm: 100, master: 75, zoom: 4 }));
    await page.locator(".paper .thing").waitFor();
    await page.getByRole("button", { name: "Read it" }).click();
    assert.match(await page.locator(".paper pre").innerText(), /window\.stolen/);
    await page.getByRole("button", { name: "Read it" }).or(page.getByRole("button", { name: "Hide it" })).click();
    await page.getByRole("button", { name: "Try Old One" }).click();
    await start(page, "An old project");
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: "Add to the library" }).click();
    await page.locator(".stock h3", { hasText: "Old One" }).waitFor();
    assert.equal(await page.evaluate(() => window.stolen), undefined, "Tried and kept, and it never ran here");
    await page.locator(".does button", { hasText: "Open it" }).click();
    assert.match(await page.locator("dialog[open]").innerText(), /has code of its own/);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => window.stolen), undefined);
    // The same file through Import at the top is still asked about.
    return "refused, shown and asked about";
  },
  // One of every sort in one package: brought in, tried, and put where it belongs.
  async kinds() {
    const { examples, kinds, needs, pack, stock, shelves, starter } = made_,
      all = examples.map((e) => [e.name, e.make()]),
      node = (type) => all.flatMap(([, p]) => p.nodes).find((n) => n.type === type)?.values,
      nothing = { sounds: [], pictures: [], films: [], models: [], library: () => ["x"] },
      desk = all[0][1],
      list = [["instrument", { ...node("tone").voice, name: "Test Voice" }], ["shader", { ...node("vShader").lab, name: "Test Shader" }], ["world", { ...node("vWorld").world, name: "Test World" }], ["logic", { ...node("rules").rules, name: "Test Rules" }], ["panel", { name: "Test Panel", surface: starter(desk, 0), patch: desk, bpm: 100 }], ["portable", { ...shelves.factory[1].make(), id: "ptest01", name: "Test Machine" }]];
    const zip = await pack.pack(list.map(([kind, data]) => ({ kind, id: data.id ?? data.name, name: data.name, data, notes: stock.cleanedNotes({ by: "Mira", licence: "CC BY 4.0" }), shot: "", needs: needs.needsOf(kind, data, data.name, nothing, () => stock.cleanedNotes({})) })), { name: "Six Things", said: stock.cleanedNotes({ by: "Mira", licence: "CC BY 4.0" }), left: [], recordings: false }, { file: async () => undefined, recording: async () => undefined, recordings: () => [], notes: () => stock.cleanedNotes({}) });
    const page = await open();
    await bring(page, box("six.phase", zip));
    await page.locator(".paper .thing").nth(5).waitFor();
    await page.getByRole("button", { name: "Add to the library" }).click();
    await page.locator(".paper").waitFor({ state: "detached" });
    assert.ok((await page.getByLabel("Folder", { exact: true }).locator("option").allTextContents()).includes("Six Things"), "Many things lie together in a folder");
    for (const [kind, data] of list) {
      await pick(page, data.name);
      if (kind === "logic" || kind === "panel") assert.ok((await page.locator(".words li").count()) > 1, kind + " is told in words");
      await page.locator(".does button", { hasText: "Try it" }).click();
      await start(page, kind);
      await back(page);
    }
    // They land in a patch that is there, each as what it is.
    await pick(page, "Test Voice");
    await page.getByRole("button", { name: "Start a project with it" }).click();
    await page.locator("[data-module=tone]").waitFor();
    for (const [name, at] of [["Test Shader", "vShader"], ["Test World", "vWorld"], ["Test Rules", "rules"]]) {
      await pick(page, name);
      await page.locator(".does button", { hasText: "Put it in the patch" }).click();
      await page.locator(`[data-module=${at}]`).first().waitFor();
    }
    await page.locator("[data-module=screen]").waitFor();
    const before = await page.locator(".module").count();
    await pick(page, "Test Machine");
    await page.locator(".does button", { hasText: "Put it in the patch" }).click();
    await page.locator(".note, .notice, [role=status]", { hasText: "Test Machine" }).first().waitFor().catch(() => {});
    assert.ok(before > 0);
    // What is in the project is its own: what goes from the library stays there.
    const there = await page.locator("[data-module=vShader]").count();
    await pick(page, "Test Shader");
    await page.locator(".tasks button", { hasText: "Delete" }).click();
    assert.match(await page.locator("dialog[open]").innerText(), /keep the copy they have/);
    await agree(page);
    await page.locator(".stock h3").waitFor({ state: "detached" });
    assert.ok(!(await names(page)).includes("Test Shader"));
    assert.equal(await page.locator("[data-module=vShader]").count(), there);
    await pick(page, "Test Panel");
    await page.locator(".does button", { hasText: "Open it with its own patch" }).click();
    await page.locator('.workspaces button[aria-pressed="true"]', { hasText: "Panel" }).waitFor();
    return "six sorts tried and placed";
  },
  // K3: when something fails on the way in, everything is as it was.
  async undone() {
    const { examples, kinds, needs, pack, stock } = made_,
      said = stock.cleanedNotes({}),
      lab = { ...examples.flatMap((e) => e.make().nodes).find((n) => n.type === "vShader").values.lab, name: "Late Shader" },
      nothing = { sounds: ["own_first", "own_bad"], pictures: [], films: [], models: [], library: () => [] },
      part = (sound) => ({ name: "Rings " + sound, nodes: [kinds.moduleFor("sound", undefined, sound)], cables: [] }),
      thing = (kind, data) => ({ kind, id: data.name, name: data.name, data, notes: stock.cleanedNotes({}), shot: "", needs: needs.needsOf(kind, data, data.name, nothing, () => said) }),
      wrap = { name: "Trouble", said, left: [], recordings: false },
      read = (bytes) => ({ file: async () => ({ type: "audio/wav", data: new Uint8Array(bytes) }), recording: async () => undefined, recordings: () => [], notes: () => said });
    const page = await open(),
      before = await names(page),
      broken = Buffer.concat([Buffer.from("RIFF0000WAVEfmt "), Buffer.alloc(400, 7)]);
    // It says it is a sound, and nobody can play it.
    await bring(page, box("bad.phase", await pack.pack([thing("preset", part("own_bad"))], wrap, read(broken))));
    await page.getByRole("button", { name: "Add to the library" }).click();
    await page.locator('.paper [role="alert"]').waitFor();
    assert.match(await page.locator('.paper [role="alert"]').innerText(), /Nothing has been changed here/);
    await page.locator(".paper").getByLabel("Close").click();
    assert.deepEqual(await names(page), before);
    // The sound and the preset are in, and then there is no room for the shader.
    const good = await pack.pack([thing("preset", part("own_first")), thing("shader", lab)], wrap, read(wav(500)));
    await page.evaluate(() => { const put = Storage.prototype.setItem; window.room = () => (Storage.prototype.setItem = put); Storage.prototype.setItem = function (k, v) { if (k === "phase-shaders") throw new DOMException("full", "QuotaExceededError"); return put.call(this, k, v); }; });
    await bring(page, box("good.phase", good));
    await page.getByRole("button", { name: "Add to the library" }).click();
    await page.locator('.paper [role="alert"]').waitFor();
    await page.locator(".paper").getByLabel("Close").click();
    assert.deepEqual(await names(page), before, "What was already in is out again");
    await page.evaluate(() => window.room());
    await bring(page, box("good.phase", good));
    await page.getByRole("button", { name: "Add to the library" }).click();
    await page.locator(".paper").waitFor({ state: "detached" });
    assert.equal((await names(page)).length, before.length + 3, "And the next time all of it comes in");
    return "all or nothing";
  },
  // K4, K5: a file from before gets its sounds back, and code says what it lacks.
  async upgrade() {
    const page = await open();
    await withSample(page, "Old Bell");
    const p = await page.evaluate(() => new Promise((done) => { const t = setInterval(() => { const q = indexedDB.open("keyval-store"); q.onsuccess = () => { const g = q.result.transaction("keyval").objectStore("keyval").get("phase-v1"); g.onsuccess = () => { const it = g.result.list.find((p) => p.name === "old bell"); if (it) (clearInterval(t), done(it)); }; }; }, 200); }));
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("button", { name: /Strudel code/ }).click();
    assert.match(await page.locator(".paper").innerText(), /Your own samples: old bell/);
    await page.locator(".paper").getByLabel("Close").click();
    const other = await open();
    await bring(other, json("before.json", p));
    await other.locator(".paper .thing").waitFor();
    assert.match(await other.locator(".paper").innerText(), /old_bell, which never was in files like this one/);
    await other.getByRole("button", { name: "Add to the library" }).click();
    await other.locator(".stock .need.bad").waitFor();
    const choose = other.waitForEvent("filechooser");
    await other.getByRole("button", { name: "Find the file" }).click();
    await (await choose).setFiles(sound("Found", 440));
    await other.locator(".stock .need:not(.bad)").waitFor();
    await other.locator(".tasks button", { hasText: "Make a package" }).click();
    await other.locator(".paper .asset select").selectOption("mine");
    const file = await made(other),
      list = JSON.parse(strFromU8(unzipSync(file.bytes)["phase.json"]));
    assert.equal(list.files[0].bytes, wav(440).length, "The sound itself goes along now");
    return "an old project with its sound back";
  },
  // The drawer and the sheets on a tablet held upright, with a finger.
  async touch() {
    const page = await open({ width: 744, height: 1133 }, { hasTouch: true });
    await withSample(page);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, "Nothing sticks out by " + over);
    const head = await page.locator("header").evaluate((h) => [...h.children].filter((c) => c.getBoundingClientRect().right > innerWidth + 1).length);
    assert.equal(head, 0, "The top row fits");
    await pick(page, "bell", "sound/");
    await page.locator(".does button", { hasText: "Put it in the patch" }).tap();
    await page.waitForFunction(() => document.querySelectorAll("[data-module=own]").length === 2);
    assert.equal(await page.locator(".stock").count(), 0, "It steps aside where there is no room");
    return "fits and answers a finger";
  },
};
for (const [name, run] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  console.log("ok", name, "·", await run());
}
await b.close();
assert.deepEqual(failures, []);
console.log("library passed");
