// Two people, two browsers and all of it: one makes, records and gives out, and the other
// gets it from a link, plays it without a net, changes it and sends a whole desk back.
// It begins with a desk that is put together here, and from there everything is pressed on.
// node ecosystem-test.mjs [--webkit]. Needs a build on URL.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { unzipSync } from "fflate";
import { place, serve } from "./exchange/local.mjs";
import { parts as made } from "./library-parts.mjs";
import { agree } from "./answer.mjs";
const wk = process.argv.includes("--webkit"),
  url = process.env.URL || "http://localhost:5173",
  { desk, graph, portable, shelves, ports, projects } = made,
  say = (t) => console.log("  " + t);

// A knock that is nobody else's.
const rate = 22050, n = rate / 5, wav = Buffer.alloc(44 + n * 2);
wav.write("RIFF", 0), wav.writeUInt32LE(36 + n * 2, 4), wav.write("WAVEfmt ", 8), wav.writeUInt32LE(16, 16), wav.writeUInt16LE(1, 20), wav.writeUInt16LE(1, 22), wav.writeUInt32LE(rate, 24), wav.writeUInt32LE(rate * 2, 28), wav.writeUInt16LE(2, 32), wav.writeUInt16LE(16, 34), wav.write("data", 36), wav.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.sin((i / rate) * 330 * 6.283) * 24000 * Math.exp(-i / 900), 44 + i * 2);

/** A groovebox with her sample and a screen of her own, and a synth whose rules listen to its drums, through a pedal. */
function begun() {
  const by = (name) => shelves.factory.map((f) => f.make()).find((it) => it.name === name);
  let p = graph.blank();
  const ids = [];
  for (const name of ["Caravan", "Glass Eel", "Rust"]) { const m = portable.unpacked(p, by(name)); (p = m.patch), ids.push(m.id); }
  const [box, eel, rust] = ids, at = (id) => p.groups.find((g) => g.id === id), of = (id, type) => p.nodes.find((k) => at(id).members.includes(k.id) && k.type === type),
    way = (id, io) => ports.portsOf(p, at(id)).find((q) => q.io === io && q.kind === "sound");
  p = ports.plugged(p, way(eel, "out"), way(rust, "in"));
  of(box, "drums").values.sample0 = "own_knock";
  at(box).name = "Slow Wagon";
  for (const k of at(box).look.case.parts) if (k.type === "label" && k.label === "Caravan") k.label = "Slow Wagon";
  for (const k of at(box).look.case.parts) if (k.type === "display") k.screen = { ...k.screen, saver: true };
  // Rules sit between the steps of the synth and its voice, and listen to the drums of the box.
  const line = of(eel, "steps"), voice = of(eel, "tone"), mind = { id: "mind", type: "rules", x: line.x + 340, y: line.y - 260, values: graph.starting("rules", { rules: made.answering(), seed: 7 }) };
  p = { ...p, nodes: [...p.nodes, mind], cables: [...p.cables.map((c) => (c.from === line.id && c.to === voice.id ? { ...c, from: "mind" } : c)), { from: line.id, to: "mind", port: "in" }, { from: of(box, "drums").id, to: "mind", port: "heard" }] };
  at(eel).members.push("mind");
  p = graph.cleaned(JSON.parse(JSON.stringify(p)));
  const song = projects.patched("Night Bus", 108, p);
  assert.match(song.code, /own_knock/);
  return song;
}
const failures = [],
  b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] })),
  exchange = await serve(0, place()), at = `http://127.0.0.1:${exchange.address().port}`;
async function visit(hash = "") {
  const context = await b.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true, acceptDownloads: true }), page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript((at) => { try { localStorage.setItem("phase-met", "1"), localStorage.setItem("phase-exchange", at); } catch {} }, at);
  await page.goto(url + "/" + hash);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  return page;
}
const until = async (what, says, ms = 12000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } },
  ws = (page, name) => page.locator(".workspaces button", { hasText: name }).click(),
  machine = (page, name) => page.locator(`[data-machine="${name}"]`),
  db = async (page, ms = 1500) => { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(80)) top = Math.max(top, parseFloat((await page.locator(".db").first().textContent()).replace("−∞", "-200")) || -200); return top; },
  saved = async (page, press) => { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), press()]); return { name: d.suggestedFilename(), data: readFileSync(await d.path()) }; },
  library = async (page, tab = "Library") => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); if (await page.locator(".stock .back").count()) await page.locator(".stock .back").click(); await page.locator(".stock .tab", { hasText: tab }).click(); },
  row = async (page, name) => { await library(page); await page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).first().click(); await page.locator(".stock h3").waitFor(); },
  shut = async (page) => { while (await page.locator(".stock").count()) await page.getByTitle("Library", { exact: true }).click(), await page.waitForTimeout(150); },
  stored = (page) => page.evaluate(() => new Promise((done, no) => { const q = indexedDB.open("keyval-store"); q.onerror = no; q.onsuccess = () => { const s = q.result.transaction("keyval").objectStore("keyval").get("phase-v1"); s.onsuccess = () => (q.result.close(), done(JSON.parse(JSON.stringify(s.result.list.find((k) => k.id === s.result.id))))); }; }));

process.on("uncaughtException", async (e) => { console.error(e); if (process.env.SHOT) for (const [i, c] of b.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `${process.env.SHOT}/eco${i}.png` }).catch(() => {}); process.exit(1); });
/** Phase asks about every recording before it lets it out. */
const mayGo = async (page, says) => { const ask = page.getByLabel(/^May .* be handed on\?$/); await ask.first().waitFor(); for (const one of await ask.all()) await one.selectOption(says); };
// --- Mira makes it ------------------------------------------------------------------
const mira = await visit();
await library(mira);
await mira.locator('.stock input[type="file"]').setInputFiles({ name: "Knock.wav", mimeType: "audio/wav", buffer: wav });
await mira.locator(".stock h3", { hasText: "knock" }).waitFor();
await shut(mira);
await mira.locator('input[type="file"][accept*=".strudel"]').setInputFiles({ name: "bus.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(begun())) });
await mira.getByRole("button", { name: "Open", exact: true }).click();
await mira.locator("button.project", { hasText: "Night Bus" }).waitFor();
await ws(mira, "Desk");
await machine(mira, "Slow Wagon").waitFor();
const cords = await mira.locator(".cord").count();
assert.ok(cords >= 2, "The pedal and the rules are cabled: " + cords);
// Moved, and there after a reload.
const lamp = await machine(mira, "Rust").locator(".lamp").boundingBox();
await mira.mouse.move(lamp.x + 4, lamp.y + 4), await mira.mouse.down(), await mira.mouse.move(lamp.x + 40, lamp.y + 90, { steps: 5 }), await mira.mouse.up();
await mira.waitForTimeout(1500);
const spot = (await stored(mira)).patch.desk.at;
await mira.reload(), await machine(mira, "Slow Wagon").waitFor({ timeout: 30000 });
assert.deepEqual((await stored(mira)).patch.desk.at, spot);
say("the desk is kept");
// On the panel, two scenes, and a take.
for (const name of ["Slow Wagon", "Glass Eel"]) await mira.getByLabel("More about " + name).click(), await mira.getByRole("button", { name: "Put it on the panel" }).click(), await mira.locator(".notice", { hasText: "is on the panel" }).waitFor(), await mira.waitForTimeout(300);
const scene = async (name) => { await ws(mira, "Live"); await mira.locator("button", { hasText: "Snapshot" }).first().click(); await agree(mira, name); await mira.locator(".pads .pad", { hasText: name }).waitFor(); };
await scene("Open");
await ws(mira, "Panel"), await mira.getByRole("button", { name: "Perform" }).click();
const knob = (page, name = "open") => page.locator('[data-portable="Glass Eel"]').getByRole("slider", { name, exact: true }).first(), turned = async (page) => +(await knob(page).getAttribute("aria-valuenow"));
await knob(mira).focus(); for (let i = 0; i < 8; i++) await mira.keyboard.press("ArrowDown");
await mira.waitForTimeout(400);
await scene("Shut");
await mira.locator(".transport .play").click();
await until(async () => (await db(mira, 500)) > -45, "It plays");
await mira.locator("button.rec").click(), await mira.locator("button.rec.recording").waitFor();
await mira.locator(".pads .pad", { hasText: "Open" }).locator("button").first().click();
await mira.waitForTimeout(3500);
await ws(mira, "Panel"), await knob(mira).focus(); for (let i = 0; i < 5; i++) await mira.keyboard.press("ArrowDown"), await mira.waitForTimeout(60);
await mira.waitForTimeout(2500);
await mira.locator("button.rec").click(), await mira.locator('a.wav[title="Download last take"]').waitFor();
await mira.locator('button[title="Stop"]').click();
say("a performance is recorded");
await mira.locator("button.totakes").click();
const out = (name) => mira.locator(".outs button", { hasText: name }).click();
await out("Stems"), await mira.locator(".stems button").first().waitFor();
const stems = unzipSync(new Uint8Array((await saved(mira, () => mira.getByRole("button", { name: "Save all as a zip" }).click())).data));
assert.ok(Object.keys(stems).filter((k) => k.endsWith(".wav")).length >= 4, Object.keys(stems).join());
await out("MIDI");
const notes = await saved(mira, () => mira.getByRole("button", { name: "Save MIDI" }).click());
assert.equal(notes.data.subarray(0, 4).toString(), "MThd");
say("stems and notes are out");
// Played once more by itself, and filmed.
await out("Film"), await mira.getByRole("button", { name: "Replay and film it" }).click();
await mira.locator(".panel_ video, .panel_ .line a, .panel_ .line button").first().waitFor({ timeout: 60000 });
await mira.getByRole("button", { name: "Stop replay" }).waitFor({ state: "detached", timeout: 60000 });
const seen = await mira.locator(".panel_ video").first().evaluate(async (v) => { if (!(v.duration > 0)) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true })); const sound = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await (await fetch(v.src)).arrayBuffer()); return { width: v.videoWidth, seconds: sound.duration, loud: sound.getChannelData(0).reduce((m, k) => Math.max(m, Math.abs(k)), 0) }; });
assert.ok(seen.width >= 1280 && seen.seconds > 4 && seen.loud > 0.01, JSON.stringify(seen));
say("a film with its sound");
// One bar becomes a sound, and is the snare of the box.
await out("New sound"), await mira.locator(".cut").getByLabel("Name").fill("Bar");
await mira.getByRole("button", { name: "Play it in Patch" }).click(), await mira.getByLabel("Name of the instrument").waitFor();
await mira.locator('button[title*="Patch"], .view .back, button', { hasText: "Patch" }).last().click().catch(() => {});
await mira.keyboard.press("Escape");
await ws(mira, "Desk"), await mira.getByLabel("More about Slow Wagon").click(), await mira.getByRole("button", { name: "See its modules in Patch" }).click();
await mira.locator(`[data-module="drums"]`).hover({ position: { x: 20, y: 8 } }), await mira.getByLabel("Edit Drums").first().click();
await mira.locator('aside[aria-label="Instrument details"]').getByRole("button", { name: /snare/i }).first().click();
await mira.getByLabel("Row sample").selectOption("own_bar");
await until(async () => /own_bar/.test((await stored(mira)).patch.nodes.find((k) => k.type === "drums")?.values.sample1 ?? ""), "The bar is in the box");
await mira.locator(".patch .tools button", { hasText: "Desk" }).click();
say("a bar of the take is in the groovebox");
// As a site of its own.
await mira.locator("button", { hasText: "Export" }).first().click(), await mira.getByText("Player (.zip)").click();
await mayGo(mira, "mine");
await mira.getByText("Make the file").click();
await mira.locator("a.go").waitFor();
const site = unzipSync(new Uint8Array((await saved(mira, () => mira.locator("a.go").click())).data)), root = Object.keys(site)[0].split("/")[0], types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2", wav: "audio/wav" };
assert.ok(!/"takes"/.test(Buffer.from(site[root + "/project.json"]).toString()), "What was played stays at home");
const stand = createServer((q, a) => { const path = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html", f = site[root + "/" + path]; f ? a.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f)) : a.writeHead(404).end(); });
await new Promise((r) => stand.listen(0, "127.0.0.1", r));
const guest = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
guest.on("pageerror", (e) => failures.push("player: " + e.message));
await guest.goto(`http://127.0.0.1:${stand.address().port}/`), await guest.locator(".enter").click();
await until(async () => (await guest.locator("main").getAttribute("data-status")) === "Playing", "The Player plays");
await guest.locator('[data-portable="Slow Wagon"]').first().waitFor();
await guest.context().close(), stand.close();
await mira.keyboard.press("Escape");
say("a Player plays it");
// The box is put on the shelf, and given out.
await mira.getByLabel("More about Slow Wagon").click(), await mira.getByRole("button", { name: "Open it large, or design it" }).click();
await mira.getByRole("button", { name: "Save & Share" }).click(), await mira.getByRole("button", { name: "Save to library" }).click();
await mira.getByRole("button", { name: "Update the library" }).waitFor(), await mira.getByRole("dialog", { name: "Save and share" }).getByLabel("Close").click();
await row(mira, "Slow Wagon");
await mira.getByRole("button", { name: "Make a package" }).click();
await mira.locator(".paper").getByLabel("Made by").fill("Mira"), await mira.locator(".paper select").first().selectOption("CC BY 4.0");
await mayGo(mira, "mine");
await mira.locator(".paper button", { hasText: "Publish it" }).click(), await agree(mira);
const shared = mira.locator(".paper a[href*='#exchange=']");
await shared.waitFor({ timeout: 20000 });
const link = await shared.getAttribute("href");
await mira.keyboard.press("Escape"), await shut(mira);
const hers = JSON.stringify((await stored(mira)).patch.nodes);
say("the groovebox is on the Exchange");

// --- Noor gets it ------------------------------------------------------------------
const noor = await visit(link.slice(link.indexOf("#")));
await noor.locator(".exchange h3", { hasText: "Slow Wagon" }).waitFor();
await noor.getByRole("button", { name: "Try it" }).click();
await noor.frameLocator(".glass iframe").getByRole("button", { name: "Play" }).first().waitFor({ timeout: 20000 });
await noor.getByRole("button", { name: "Add to my library" }).click();
await noor.locator(".paper .go").first().click(), await noor.locator(".paper").waitFor({ state: "detached", timeout: 20000 });
say("tried and taken home");
// No net at all from here on.
await noor.goto(url + "/"), await noor.locator(".lane").nth(3).waitFor();
await noor.evaluate(() => navigator.serviceWorker?.ready.then(() => 1)).catch(() => {});
await noor.waitForTimeout(1500);
await noor.context().setOffline(true);
await ws(noor, "Desk"), await noor.locator("button", { hasText: "An empty desk" }).click();
await noor.locator("button", { hasText: "Put a machine on it" }).click(), await noor.getByRole("button", { name: "Add Slow Wagon" }).click(), await machine(noor, "Slow Wagon").waitFor();
await noor.locator(".transport .play").click();
await until(async () => (await db(noor, 500)) > -45, "It plays without a net");
await noor.locator('button[title="Stop"]').click();
const his = (await stored(noor)).patch, kit = his.nodes.find((k) => k.type === "drums").values, mine = JSON.parse(hers).find((k) => k.type === "drums").values;
assert.deepEqual([kit.rows, kit.sample0, kit.sample1], [mine.rows, "own_knock", "own_bar"], "Her steps and her sounds");
assert.ok(his.groups[0].look.case.parts.some((k) => k.type === "display" && k.screen.saver), "Her screen");
say("it plays without a net");
// Looked inside, changed, and kept as another thing.
await noor.getByLabel("More about Slow Wagon").click(), await noor.getByRole("button", { name: "See its modules in Patch" }).click();
await noor.locator('[data-module="drums"]').first().waitFor(), await noor.locator(".patch .tools button", { hasText: "Desk" }).click();
const step = machine(noor, "Slow Wagon").locator(".step").nth(2), was = await step.getAttribute("aria-pressed");
await step.focus(), await noor.keyboard.press("Enter");
await until(async () => (await step.getAttribute("aria-pressed")) !== was, "A step is changed");
await noor.locator("button", { hasText: "Machine" }).first().click(), await noor.getByRole("button", { name: "Add Rust" }).click(), await machine(noor, "Rust").waitFor();
await noor.waitForTimeout(1500);
// All of it in one file, and into a third browser that has nothing.
await noor.locator("button", { hasText: "Export" }).first().click(), await noor.locator(".menu button", { hasText: "Phase package" }).click();
await noor.locator(".paper .go", { hasText: "Make the file" }).waitFor();
if (await noor.locator(".paper .go", { hasText: "Make the file" }).isDisabled()) await mayGo(noor, "allowed");
await noor.locator(".paper .go", { hasText: "Make the file" }).click();
const parcel = await saved(noor, () => noor.locator(".paper a.go").click()), there = (await stored(noor)).patch;
const third = await visit();
await library(third), await third.locator('.stock input[type="file"]').setInputFiles({ name: "x.phase", mimeType: "application/zip", buffer: parcel.data });
await third.locator(".paper .go").last().click(), await third.locator(".paper").waitFor({ state: "detached", timeout: 20000 });
await third.locator(".stock").getByRole("button", { name: "Open it" }).click().catch(() => {});
if (await third.locator("dialog[open]").count()) await agree(third);
await ws(third, "Desk"), await machine(third, "Rust").waitFor();
// Read as a patch is read, so that a value that is left out and one that is said are the same.
const read = (p) => { const { nodes, cables, groups, desk } = JSON.parse(JSON.stringify(graph.cleaned(p))); return { nodes, cables, groups, desk }; }, got = (await stored(third)).patch;
assert.deepEqual(read(got), read(there)), assert.equal(got.code, there.code, "Nothing is lost on the way");
await third.locator(".transport .play").click(), await until(async () => (await db(third, 500)) > -45, "And it is heard");
say("a whole desk in one file");
// What is Mira's is as it was, here and on the shelf.
assert.equal(JSON.stringify((await stored(mira)).patch.nodes), hers);
const again = await visit(link.slice(link.indexOf("#")));
await again.locator(".exchange h3", { hasText: "Slow Wagon" }).waitFor();
say("hers is unchanged");
assert.deepEqual(failures, []);
console.log("ecosystem passed");
process.exit(0);
