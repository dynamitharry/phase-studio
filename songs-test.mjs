// Finding, ordering, keeping and losing songs, in a real browser.
// node songs-test.mjs [part ...] [--webkit]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import { lying, read, shelf, songs } from "./songs-seed.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173";
const b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const failures = [], day = 864e5, mod = process.platform === "darwin" ? "Meta" : "Control";
async function start(c, before) {
  const page = await c.newPage(); page.setDefaultTimeout(12000), page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} }); if (before) await page.addInitScript(before);
  await page.goto(url), await page.locator(".save", { hasText: /Saved locally|Not saved/ }).waitFor({ state: "attached", timeout: 40000 });
  return page;
}
/** A browser with these in it. */
async function opened(things, size = { width: 1440, height: 900 }, more = {}) {
  const c = await b.newContext({ viewport: size, acceptDownloads: true, ...more });
  if (things) await lying(c, url, things);
  return { c, page: await start(c) };
}
const menu = async (page) => { await page.locator(".project").click(), await page.locator(".switcher").waitFor(); },
  all = async (page) => { await menu(page), await page.getByRole("button", { name: "All projects", exact: true }).first().click(), await page.locator(".projects .rows").waitFor(); },
  view = (page, name) => page.locator(".projects nav button", { hasText: name }).first().click(),
  shown = (page) => page.locator(".projects [data-song] b").allTextContents(),
  title = (page) => page.locator(".project strong").textContent(),
  said = async (page, how, why = "") => { for (let i = 0; i < 60; i++) { if (how(await read(page, "phase-songs"), await read(page, "phase-v1"))) return; await page.waitForTimeout(100); } assert.fail(why || "It was never written: " + how); },
  notice = (page, text) => page.locator(".notice", { hasText: text }).waitFor(),
  saved = async (page, press) => { const w = page.waitForEvent("download"); await press(); return readFileSync(await (await w).path()); };
function wav(hz = 330, s = 0.3) {
  const n = Math.floor(22050 * s), v = Buffer.alloc(44 + n * 2);
  v.write("RIFF", 0); v.writeUInt32LE(36 + n * 2, 4); v.write("WAVEfmt ", 8); v.writeUInt32LE(16, 16); v.writeUInt16LE(1, 20); v.writeUInt16LE(1, 22); v.writeUInt32LE(22050, 24); v.writeUInt32LE(44100, 28); v.writeUInt16LE(2, 32); v.writeUInt16LE(16, 34); v.write("data", 36); v.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) v.writeInt16LE(Math.round(Math.sin((i / 22050) * hz * 2 * Math.PI) * 14000), 44 + i * 2);
  return v;
}
const loud = async (page, ms = 4000) => { let top = -200; for (let t = 0; t < ms && top < -60; t += 100) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")) || -200); await page.waitForTimeout(100); } return top; };
/** Bring sounds of one's own in through the library. */
async function bring(page, ...files) {
  await page.getByTitle("Library", { exact: true }).click(), await page.locator(".stock .row, .stock .none").first().waitFor(), await page.locator('.stock input[type="file"]').setInputFiles(files);
  await page.locator(".stock h3", { hasText: files.at(-1).name.replace(".wav", "") }).waitFor();
  await page.locator(".stock").getByRole("button", { name: "Close the library" }).click();
}
const sound = (name, hz) => ({ name: name + ".wav", mimeType: "audio/wav", buffer: wav(hz) });

const tests = {
  /** 300 of them, and the one from yesterday is a few keys away. */
  async finding() {
    const l = songs(300), now = Date.now(), book = { version: 1, stamp: "a", songs: {}, sets: [], versions: [] };
    l.forEach((p, i) => i < 280 && (book.songs[p.id] = { edited: now - (300 - i) * day }));
    book.songs["song-137"] = { edited: now - day, status: "Sketch", note: "Whale at the end" };
    const { c, page } = await opened({ "phase-v1": shelf(l), "phase-songs": book }), name = l[137].name;
    // From the code, where the same keys write.
    await page.locator(".cm-content").click(), await page.keyboard.press(mod + "+k"), await page.locator(".switcher").waitFor();
    assert.ok(await page.getByRole("button", { name: "New project" }).isVisible()), assert.ok((await page.locator(".switcher [data-song]").count()) <= 13, "It does not grow with the library");
    assert.equal(await page.locator(".switcher [data-song]").first().getAttribute("data-song"), "song-0", "The open one"), assert.equal(await page.locator('.switcher [aria-current="true"]').count(), 1);
    assert.equal(await page.locator(".switcher [data-song]").nth(1).getAttribute("data-song"), "song-137", "Then the last one that was worked on"), assert.match(await page.locator('.switcher [data-song="song-137"] small').textContent(), /yesterday/);
    await page.keyboard.type("whale"), await page.waitForTimeout(100); assert.deepEqual(await page.locator(".switcher [data-song] b").allTextContents(), [name], "A note finds it");
    await page.keyboard.press("ArrowDown"), assert.equal(await page.evaluate(() => document.activeElement.dataset.song), "song-137"), assert.equal(await title(page), l[0].name, "Looking opens nothing");
    await page.keyboard.press("ArrowUp"), await page.locator(".switcher input").fill("untitled"); const about = await page.locator(".switcher [data-song] small").allTextContents(); assert.equal(new Set(about).size, about.length, "Those with the same name can be told apart: " + about.slice(0, 3).join(" / "));
    await page.locator(".switcher input").fill("nothing like it"), await page.getByRole("button", { name: "Show the last ones" }).click(), assert.equal(await page.locator(".switcher input").inputValue(), "");
    await page.keyboard.press("Escape"), assert.equal(await page.locator(".switcher").count(), 0), assert.ok(await page.evaluate(() => document.activeElement.classList.contains("project")), "The focus comes back");
    await page.keyboard.press(mod + "+k"), await page.keyboard.type("whale"), await page.keyboard.press("Enter"), await page.waitForFunction((n) => document.querySelector(".project strong").textContent === n, name);
    await said(page, (s, v) => v.id === "song-137" && s.songs["song-137"].opened > now, "Opened"); await page.waitForTimeout(400); assert.equal((await read(page, "phase-songs")).songs["song-137"].edited, now - day, "Opening it is not working on it");
    assert.equal((await read(page, "phase-v1")).list.length, 300), await c.close();
  },
  /** What Phase laid there itself is not somebody's work, however often it is looked at. */
  async examples() {
    const { c, page } = await opened(); await all(page); assert.equal(await page.locator(".projects nav button", { hasText: "All projects" }).locator("small").textContent(), "0");
    await view(page, "Examples"); const ids = await page.locator(".projects [data-song]").evaluateAll((l) => l.map((e) => e.dataset.song)); assert.ok(ids.length > 5), await page.getByRole("button", { name: "Close the projects" }).click();
    for (const id of ids) { await menu(page), await page.locator(`.switcher [data-song="${id}"]`).click(), await said(page, (_, v) => v.id === id), await page.waitForTimeout(250); }
    for (const w of ["Patch", "Desk", "Live", "Panel", "Space", "Code"]) await page.locator(".workspaces button", { hasText: w }).click(), await page.waitForTimeout(250);
    await page.waitForTimeout(1800); const s = await read(page, "phase-songs"); assert.deepEqual(Object.entries(s.songs).filter(([, v]) => v.edited).map(([k]) => k), [], "None of them was worked on");
    // A word in one of them, and it is mine.
    await page.locator(".cm-content").click(), await page.keyboard.press(mod + "+End"), await page.keyboard.type("\n// mine"); await said(page, (k) => Object.values(k.songs).some((v) => v.edited)), await all(page), assert.equal(await page.locator(".projects nav button", { hasText: "All projects" }).locator("small").textContent(), "1"), await c.close();
  },
  /** Put in order, saved as a view, and there again the next time, here and in the library. */
  async order() {
    const l = songs(40), { c, page } = await opened({ "phase-v1": shelf(l) }); const first = await title(page), id = "song-4", name = l[4].name;
    await all(page), await page.locator(".projects input[type=search]").fill(name), await page.locator(`.projects [data-song="${id}"]`).click();
    await page.getByRole("button", { name: "Pin", exact: true }).click(), await page.getByRole("button", { name: "Sketch", exact: true }).click(), await page.getByLabel("Tags").fill("dub, slow"), await page.getByLabel("Tags").press("Tab"), await page.getByLabel(/Notes, for you/).fill("Needs a bridge");
    const f = page.getByLabel("Folder", { exact: true }); await f.selectOption("+"), await agree(page, "Night work"), await page.getByRole("button", { name: "Back to the list" }).click();
    assert.equal(await page.locator(".projects input[type=search]").inputValue(), name, "The search is as it was"), assert.equal(await page.evaluate(() => document.activeElement?.dataset?.song), id, "and so is the place");
    await page.locator(".projects input[type=search]").fill(""), await page.getByLabel("Status").selectOption("open"), await page.getByLabel("Tag", { exact: true }).selectOption("dub"), await page.getByLabel("From BPM").fill("60"), await page.getByLabel("To BPM").fill("180"), await page.getByLabel("To BPM").press("Tab");
    assert.deepEqual(await shown(page), [name]), await page.getByRole("button", { name: "Save this view" }).click(), await agree(page, "Unfinished dub"), await view(page, "All projects"), assert.ok((await shown(page)).length > 20);
    // Dropped on a folder with the mouse, and taken back.
    await page.locator('.projects li', { has: page.locator('[data-song="song-7"]') }).dragTo(page.locator(".projects nav button", { hasText: "Night work" })), await notice(page, "lies in Night work"), await page.locator(".notice").getByRole("button", { name: "Undo" }).click();
    for (let i = 0; i < 40 && (await read(page, "phase-library")).notes["project/song-7"].folder; i++) await page.waitForTimeout(50); assert.equal((await read(page, "phase-library")).notes["project/song-7"].folder, "");
    // Heard by itself. The open one is not touched.
    const before = JSON.stringify((await read(page, "phase-v1")).list), when = JSON.stringify((await read(page, "phase-songs")).songs[id].edited);
    await page.locator(".projects li", { has: page.locator(`[data-song="${id}"]`) }).getByRole("button", { name: /^Preview/ }).click(), await page.locator(".listen iframe").waitFor(), assert.equal(await title(page), first);
    await page.keyboard.press("Escape"), assert.equal(await page.locator(".listen").count(), 0, "Escape stops it"), assert.ok(await page.locator(".projects").count(), "and nothing more"); await page.waitForTimeout(500);
    assert.equal(JSON.stringify((await read(page, "phase-v1")).list), before), assert.equal(JSON.stringify((await read(page, "phase-songs")).songs[id].edited), when);
    await page.locator(".projects").getByRole("button", { name: "Library", exact: true }).click(), await page.locator(".stock").waitFor(), await page.locator(".stock input[type=search]").first().fill("bridge"), await page.waitForTimeout(200); assert.equal(await page.locator(".stock .row", { hasText: name }).count(), 0, "A private note is not looked in from the rest of the library");
    await page.locator(".stock input[type=search]").first().fill(name), await page.locator(".stock .row", { hasText: name }).first().waitFor(), assert.equal(await page.locator(".stock").getByRole("button", { name: "Favourite, " + name }).first().getAttribute("aria-pressed"), "true", "The star is the pin");
    // The next day, without a net.
    await page.close(), await c.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort())); const again = await start(c);
    await menu(again), assert.equal(await again.locator(".switcher .list [data-song]").first().getAttribute("data-song"), id, "Pinned is first"), await again.keyboard.press("Escape"), await all(again), await again.locator(".projects nav button", { hasText: "Unfinished dub" }).click(), assert.deepEqual(await shown(again), [name]);
    assert.equal(await again.locator(`.projects [data-song="${id}"] .note`).textContent(), "Needs a bridge"), await c.close();
  },
  /** An EP and a live set with a song in common, played twice in one of them. */
  async sets() {
    const l = songs(12), { c, page } = await opened({ "phase-v1": shelf(l) }), [a, d, e] = [l[1].name, l[2].name, l[4].name]; await all(page);
    const make = async (name, ...list) => { await page.getByRole("button", { name: "New set or album" }).click(), await agree(page, name), await page.locator(".set h2", { hasText: name }).waitFor(), await page.getByRole("button", { name: "Add songs" }).click(); for (const n of list) await page.getByLabel("Find a song to add").fill(n), await page.locator(".found button", { has: page.locator("b", { hasText: new RegExp(`^${n}$`) }) }).click(); await page.getByRole("button", { name: "Done" }).click(), assert.equal(await page.locator(".set li").count(), list.length); },
      order = () => page.locator(".set li b").allTextContents();
    await make("Winter EP", a, d), await make("Live", a, d, e), await page.locator(".set li").first().getByRole("button", { name: /once more/ }).click(), await page.locator(".set li").nth(3).waitFor(), assert.deepEqual(await order(), [a, d, e, a]);
    await page.getByLabel(/Cue for number 4/).fill("Only the voices"), await said(page, (s) => s.sets[1].entries[3].cue === "Only the voices"), assert.equal(await page.getByLabel(/Cue for number 1/).inputValue(), "");
    // By hand, and with the buttons.
    const grip = await page.locator(".set .grip").nth(2).boundingBox(), to = await page.locator(".set li").first().boundingBox(); await page.mouse.move(grip.x + 9, grip.y + 20), await page.mouse.down(), await page.mouse.move(to.x + 9, to.y + 60, { steps: 4 }), await page.mouse.move(to.x + 9, to.y + 4, { steps: 4 }), await page.mouse.up();
    await said(page, (s) => s.sets[1].entries[0].song === "song-4"), assert.deepEqual(await order(), [e, a, d, a]), await page.getByRole("button", { name: "Move number 1 down" }).click(), await said(page, (s) => s.sets[1].entries[1].song === "song-4"), assert.deepEqual(await order(), [a, e, d, a]);
    assert.match(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""), /Move number 2/, "The focus follows the song");
    // Through it from the front.
    await page.locator(".set li").first().getByRole("button", { name: "Open", exact: true }).click(), await page.locator(".steps", { hasText: "1 of 4" }).waitFor(), assert.equal(await title(page), a);
    await page.locator(".play").click(), await page.locator(".play", { hasText: "Pause" }).waitFor({ timeout: 30000 }), await page.getByRole("button", { name: "The next song" }).click(), await page.locator(".steps", { hasText: "2 of 4" }).waitFor(), assert.equal(await title(page), e), await page.locator(".play", { hasText: "Play" }).waitFor();
    for (const n of [3, 4]) await page.getByRole("button", { name: "The next song" }).click(), await page.locator(".steps", { hasText: n + " of 4" }).waitFor(); assert.equal(await title(page), a), assert.ok(await page.getByRole("button", { name: "The next song" }).isDisabled());
    // Named anew, thrown away and brought back: the places stay the same.
    await menu(page), await page.locator(".switcher").getByRole("button", { name: "Rename" }).click(), await agree(page, "The common one"), await menu(page), await page.locator(".switcher").getByRole("button", { name: "Move to trash" }).click(), await notice(page, "The common one is in the trash"), assert.notEqual(await title(page), "The common one"), assert.match(await page.locator(".play").textContent(), /Play/);
    await all(page), await page.locator(".projects nav button", { hasText: "Live" }).click(), assert.equal(await page.locator(".set li.off").count(), 2), assert.match(await page.locator(".set li").first().textContent(), /In the trash/), await page.locator(".set li").first().getByRole("button", { name: "Bring it back" }).click(), await page.waitForFunction(() => !document.querySelector(".set li.off")), assert.deepEqual(await order(), ["The common one", e, d, "The common one"]);
    await page.locator(".set li").nth(3).getByRole("button", { name: /Take number 4 out/ }).click(), await notice(page, "The project is still here"), assert.equal(await page.locator(".set li").count(), 3), await page.locator(".notice").getByRole("button", { name: "Undo" }).click(), await page.locator(".set li").nth(3).waitFor(), assert.equal(await page.getByLabel(/Cue for number 4/).inputValue(), "Only the voices");
    assert.equal((await read(page, "phase-v1")).list.length, 12, "Not one copy was made"), await c.close();
  },
  /** Another ending, back and forward, and all of it in a browser that has never seen it. */
  async versions() {
    const { c, page } = await opened(); await bring(page, sound("bell", 440));
    await menu(page), await page.getByRole("button", { name: "New project" }).click(), await agree(page, "Two endings"); const write = async (text) => { await page.locator(".cm-content").click(), await page.keyboard.press(mod + "+a"), await page.keyboard.insertText(text), await said(page, (_, v) => v.list.find((p) => p.id === v.id).code === text); };
    await write('Bell: s("own_bell*4").gain(.9)'); const id = (await read(page, "phase-v1")).id;
    await menu(page), await page.getByRole("button", { name: "Save version" }).click(), await page.getByLabel(/What is it called/).fill("With the bell"), await page.getByLabel(/A note/).fill("The good one"), await page.locator(".paper .go").click(), await notice(page, "The version is saved");
    await write('Bell: s("sbd*2")'), await menu(page), await page.getByRole("button", { name: "Versions (1)" }).click(), await page.locator(".page li", { has: page.locator("b", { hasText: /^With the bell$/ }) }).getByRole("button", { name: "Go back to it" }).click(), await agree(page), await notice(page, "is back at");
    await said(page, (_, v) => v.list.find((p) => p.id === id).code.includes("own_bell")), assert.equal(await page.locator(".page li").count(), 2, "What it was is a version too"); const two = await read(page, "phase-songs"); await page.locator(".notice").getByRole("button", { name: "Undo" }).click(), await said(page, (_, v) => v.list.find((p) => p.id === id).code.includes("sbd"));
    assert.equal((await read(page, "phase-songs")).versions.length, two.versions.length, "Undoing it makes no more of them");
    // The sound is played by nothing but the older version, and is not thrown away under it.
    const s = await read(page, "phase-songs"); assert.ok(s.versions.find((v) => v.label === "With the bell").files.some((f) => /^sound\/own_bell/.test(f)));
    await page.getByRole("button", { name: "Back up" }).first().click(), await page.locator(".paper .go").click(), await page.locator(".paper a.go").waitFor({ timeout: 40000 }); const file = await saved(page, () => page.locator(".paper a.go").click()); await c.close();
    const other = await b.newContext({ viewport: { width: 1180, height: 820 } }), there = await start(other); await all(there), await there.locator(".projects input[type=file]").setInputFiles({ name: "renamed.zip.phase", mimeType: "application/zip", buffer: file });
    await there.locator(".paper .go", { hasText: "Bring it back" }).click({ timeout: 30000 }), await there.locator(".paper", { hasText: "It is back" }).waitFor({ timeout: 30000 }), await there.locator(".paper .go").click(), await said(there, (k, v) => k.versions.length === s.versions.length && v.list.some((p) => p.id === id));
    await view(there, "Continue"), await there.locator(`.projects [data-song="${id}"]`).click(), await there.locator(".page li", { has: there.locator("b", { hasText: /^With the bell$/ }) }).getByRole("button", { name: "Go back to it" }).click(), await agree(there), await notice(there, "is back at"), await there.getByRole("button", { name: "Open", exact: true }).click();
    await there.waitForFunction(() => document.querySelector(".cm-content").textContent.includes("own_bell")), await there.locator(".play").click(), assert.ok((await loud(there, 15000)) > -60, "The sound of one's own is heard there"), await other.close();
  },
  /** Every way in, the way back, and for good. */
  async trash() {
    const l = songs(6), { c, page } = await opened({ "phase-v1": shelf(l) }); await bring(page, sound("shared", 300), sound("lonely", 500));
    const away = async (name) => { await page.getByTitle("Library", { exact: true }).click(), await page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).first().click(), await page.locator(".stock").getByRole("button", { name: "Move to trash" }).click(), await notice(page, name + " is in the trash"), await page.locator(".stock").getByRole("button", { name: "Close the library" }).click(); };
    await away(l[1].name), await page.locator(".notice").getByRole("button", { name: "Undo" }).click(), await said(page, (s) => !s.songs["song-1"].trashed);
    await away(l[1].name), await all(page), await page.getByRole("button", { name: "Choose several" }).click(), await page.locator('.projects [data-song="song-2"]').click(), await page.locator('.projects [data-song="song-4"]').click(), assert.match(await page.locator(".several").textContent(), /2 chosen/);
    await page.getByLabel("Say how far they have come").selectOption("Ready"), await said(page, (s) => s.songs["song-2"].status === "Ready" && s.songs["song-4"].status === "Ready"), await page.locator(".several").getByRole("button", { name: "Trash" }).click(), await notice(page, "2 projects are in the trash");
    await view(page, "Trash"), assert.equal((await shown(page)).length, 3), assert.equal((await read(page, "phase-v1")).list.length, 6, "Nothing is gone yet");
    // One of them is the only one with a sound that has been taken out of the library. It says so before it goes.
    await page.getByRole("button", { name: "Close the projects" }).click();
    await menu(page), await page.locator('.switcher [data-song="song-5"]').click(), await said(page, (_, k) => k.id === "song-5"); const write = async (text) => { await page.locator(".cm-content").click(), await page.keyboard.press(mod + "+a"), await page.keyboard.insertText(text), await said(page, (_, k) => k.list.find((p) => p.id === k.id).code === text); };
    await write('A: s("own_shared own_lonely")'), await menu(page), await page.locator('.switcher [data-song="song-1"], .switcher [data-song="song-3"]').first().click(), await said(page, (_, k) => k.id !== "song-5"), await write('A: s("own_shared")');
    await page.getByTitle("Library", { exact: true }).click(); for (const n of ["shared", "lonely"]) { await page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${n}$`) }) }).first().click(), await page.locator(".stock").getByRole("button", { name: /^Delete|Remove/ }).last().click(); const q = page.locator("dialog[open]"); await q.waitFor(), await q.locator("button").filter({ hasText: /library|Take it out|Hide|Remove|away/i }).first().click(), await page.waitForTimeout(300); }
    await page.locator(".stock").getByRole("button", { name: "Close the library" }).click(), await all(page), await view(page, "All projects"), await page.locator('.projects [data-song="song-5"]').click(), await page.getByRole("button", { name: "Move to trash" }).last().click(), await notice(page, "is in the trash"), await view(page, "Trash"), await page.locator('.projects [data-song="song-5"]').click(), await page.getByRole("button", { name: "Delete for good" }).click();
    const q = page.locator("dialog[open]"); await q.waitFor(); const text = await q.textContent(); assert.match(text, /cannot be undone/), assert.match(text, /lonely/), assert.ok(!/plays it: [^.]*shared/.test(text), text), await agree(page), await said(page, (_, k) => !k.list.some((p) => p.id === "song-5"));
    // The last ones, and there is still something to play on.
    await view(page, "All projects"), await page.getByRole("button", { name: "Choose several" }).click(), await page.getByRole("button", { name: /^All \d+ here/ }).click(), await page.locator(".several").getByRole("button", { name: "Trash" }).click(), await said(page, (s, k) => k.list.filter((p) => !s.songs[p.id]?.trashed).length === 1); assert.equal(await title(page), "Untitled"), assert.match(await page.locator(".play").textContent(), /Play/);
    await page.locator(".notice").getByRole("button", { name: "Undo" }).click(), await said(page, (s, k) => k.id !== "song-5" && !s.songs[k.id]?.trashed && k.list.filter((p) => !s.songs[p.id]?.trashed).length > 1);
    await view(page, "Trash"), await page.getByRole("button", { name: "Empty the trash" }).click(), await agree(page), await said(page, (s) => !Object.values(s.songs).some((k) => k.trashed)), await c.close();
  },
  /** No room, a list that was broken, a version whose list is gone, and two windows. */
  async trouble() {
    const l = songs(5), v = { id: "v1", song: "song-1", name: l[1].name, at: Date.now() - day, label: "Found again", note: "", bytes: 9, sum: "x", files: [] };
    let { c, page } = await opened({ "phase-v1": shelf(l), "phase-songs": "nonsense", "phase-version/v1": { ...v, data: { ...l[1], bpm: 77 } } });
    assert.equal((await read(page, "phase-songs-damaged")).was, "nonsense", "What could not be read is laid aside"), await all(page), await page.locator('.projects [data-song="song-1"]').click(), await page.locator(".page li", { hasText: "Found again" }).waitFor(), await c.close();
    ({ c, page } = await opened({ "phase-v1": shelf(l) }));
    await page.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (window.full) throw new DOMException("full", "QuotaExceededError"); return put.call(this, v, k); }; window.full = true; });
    await menu(page), await page.getByRole("button", { name: "Move to trash" }).click(), await notice(page, "no room left"), assert.equal(await title(page), l[0].name, "It is still open"), await menu(page), await page.getByRole("button", { name: "Save version" }).click(), await page.locator(".paper .go").click(), await page.locator(".paper .warn", { hasText: "no room left" }).waitFor(), await page.evaluate(() => (window.full = false)), await page.locator(".paper .go").click(), await notice(page, "The version is saved");
    const two = await start(c); await two.locator(".kept", { hasText: "another window" }).waitFor(), await two.locator(".kept").getByRole("button", { name: "Close" }).click(), await menu(two), await two.getByRole("button", { name: "Move to trash" }).click(), await notice(two, "does not save"), assert.ok(!(await read(two, "phase-songs")).songs["song-0"].trashed);
    // The first one goes on, says something, and the second one does not write over it when it is alone.
    await all(page), await page.locator('.projects [data-song="song-3"]').click(), await page.getByRole("button", { name: "Finished", exact: true }).click(), await said(page, (s) => s.songs["song-3"].status === "Finished"), await page.close(), await two.waitForTimeout(800), await menu(two), await two.getByRole("button", { name: "Move to trash" }).click(), await two.waitForTimeout(500); assert.equal((await read(two, "phase-songs")).songs["song-3"].status, "Finished"), await c.close();
  },
  /** With fingers, at the sizes of the two iPads. */
  async tablet() {
    for (const [w, h] of [[1024, 768], [1180, 820]]) {
      const l = songs(60), { c, page } = await opened({ "phase-v1": shelf(l) }, { width: w, height: h }, { hasTouch: true, reducedMotion: "reduce" }), fits = async (where) => { const bad = await page.evaluate((where) => [...document.querySelectorAll(where + " :is(button, input, select)")].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || e.type === "file") return false; const out = r.left < -1 || r.right > innerWidth + 1; return out || (r.height < 34 && e.type !== "range" && !e.classList.contains("link")); }).map((e) => (e.ariaLabel || e.textContent).trim().slice(0, 30) + " " + Math.round(e.getBoundingClientRect().height)), where); assert.deepEqual(bad, [], where + " at " + w); };
      assert.equal(await page.evaluate(() => document.querySelector("header").scrollWidth), w, "Everything at the top is inside"); assert.ok(await page.locator(".project strong").evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "The name can be read");
      await page.locator(".project").tap(), await page.locator(".switcher").waitFor(), assert.ok(!(await page.evaluate(() => document.activeElement?.matches("input"))) || !(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)), "No keyboard before somebody asks for it"), await fits(".switcher"); const box = await page.locator(".switcher").boundingBox(); assert.ok(box.y + box.height <= h);
      await page.getByRole("button", { name: "All projects" }).first().tap(), await page.locator(".projects .rows li").first().waitFor(), await fits(".projects"), await page.getByRole("button", { name: "Choose several" }).tap(), await page.locator(".projects [data-song]").nth(1).tap(), await page.locator(".projects [data-song]").nth(2).tap(), await fits(".several"), await page.getByLabel("Put in a set").selectOption("+"), await agree(page, "Two"), await page.locator(".set li").nth(1).waitFor(), await fits(".set");
      // The keyboard of the iPad comes up over the page.
      await page.getByLabel(/Cue for number 2/).tap(), await page.evaluate(() => { const v = visualViewport; Object.defineProperty(v, "height", { value: 380, configurable: true }), v.dispatchEvent(new Event("resize")); }), await page.waitForTimeout(200); const p = await page.locator(".projects").boundingBox(), cue = await page.getByLabel(/Cue for number 2/).boundingBox(); assert.ok(p.y + p.height <= 382, "It ends above the keyboard"), assert.ok(cue.y + cue.height <= 382 && cue.y > 100, "What is written can be seen");
      await page.evaluate(() => { delete visualViewport.height, document.activeElement.blur(), visualViewport.dispatchEvent(new Event("resize")); }), await page.getByRole("button", { name: "Move number 2 up" }).tap(), await said(page, (s) => s.sets[0].entries[0].song === "song-57"), await c.close();
    }
  },
  /** What leaves the browser says nothing about how somebody works. */
  async private() {
    const l = songs(3), { c, page } = await opened({ "phase-v1": shelf(l, "song-1"), "phase-songs": { version: 1, stamp: "a", songs: { "song-1": { note: "Do not tell", status: "Sketch" } }, sets: [], versions: [] }, "phase-library": { version: 1, notes: { "project/song-1": { uid: "abcdefgh1", tags: ["secret tag"], folder: "For a client" } }, made: { world: {}, logic: {}, panel: {} }, folders: ["For a client"] } });
    const { unzipSync, strFromU8 } = await import("fflate"), inside = async () => { await page.locator(".paper .go", { hasText: "Make the file" }).click(), await page.locator(".paper a.go").waitFor(); return Object.values(unzipSync(await saved(page, () => page.locator(".paper a.go").click()))).map((v) => strFromU8(v)).join("\n"); };
    await menu(page), await page.locator(".switcher").getByRole("button", { name: "Export" }).click(), await page.locator(".paper .go", { hasText: "Make the file" }).waitFor(); let text = await inside(); for (const w of ["Do not tell", "secret tag", "For a client", "Sketch"]) assert.ok(!text.includes(w), w + " stays at home");
    await page.getByLabel(/Take your tags along/).check(), text = await inside(), assert.ok(text.includes("secret tag") && !text.includes("For a client")), await c.close();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
assert.deepEqual(failures, []), await b.close(), console.log("songs passed");
