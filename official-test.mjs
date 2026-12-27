// The official collection. First the list and the packages by themselves; then every one of them
// in a browser that has never seen it: brought in, tried, heard or seen, and kept with its maker.
// node official-test.mjs [list] [exchange] [portables] [grooveboxes] [instruments] [shaders] [worlds] [compositions] [studios] [offline]
// ONLY=peat,kiln takes only those of a group.
// The Exchange that it gives things out on is the one in the folder phase-exchange beside this one,
// or in EXCHANGE_HOME. Without it the older one in exchange/ is used. It is always on this computer.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, webcrypto } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { chromium } from "playwright";
import { collection, groups, packed } from "./content/official/build.mjs";
import { parts } from "./content/official/kit.mjs";
import { all } from "./content/official/works.mjs";

const only = process.argv.slice(2).filter((a) => !a.startsWith("--")), some = process.env.ONLY?.split(","),
  url = process.env.URL || "http://localhost:5173", root = import.meta.dirname, here = (p) => join(root, "content/official", p),
  sha = (b) => createHash("sha256").update(b).digest("hex"), catalog = JSON.parse(readFileSync(here("catalog.json"), "utf8")), failures = [];
/** What should never stand in anything that is given out. */
const PRIVATE = /\/Users\/|\/home\/|[A-Z]:\\|file:\/\/|localhost|127\.0\.0\.1|[\w.+-]+@[\w-]+\.[a-z]{2,}|phase-maker-key|BEGIN [A-Z ]*PRIVATE/i;

// --- in a browser -------------------------------------------------------------------------
let b;
/** Listens at the very end, in the page and behind the glass. */
const ears = () => {
  const plain = AudioNode.prototype.connect, by = new Map();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { if (!by.get(this.context)) by.set(this.context, new AnalyserNode(this.context, { fftSize: 4096 })); plain.call(this, by.get(this.context)); }
    return plain.call(this, to, ...rest);
  };
  window.heard = () => Math.max(-200, ...[...by.values()].map((a) => { const d = new Float32Array(4096); a.getFloatTimeDomainData(d); return 10 * Math.log10(d.reduce((s, v) => s + v * v, 0) / 4096 + 1e-20); }));
};
async function open() {
  b ??= await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] });
  const context = await b.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(ears);
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  return page;
}
const shelf = async (page) => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); await page.locator(".stock .row, .stock .none, .stock .card").first().waitFor(); };
/** The file is let in, and says who made it, on what terms and with what. */
async function brought(page, w) {
  const { bytes, entry } = await packed(w);
  await shelf(page);
  await page.locator('.stock input[type="file"]').setInputFiles([{ name: entry.file, mimeType: "application/zip", buffer: Buffer.from(bytes) }]);
  await page.locator(".paper .thing").waitFor({ timeout: 30000 });
  const said = await page.locator(".paper").innerText();
  assert.match(said, /A package by Phase/, w.name + " says who made it"), assert.match(said, /CC BY 4\.0/), assert.match(said, /How to play it/), assert.ok(said.includes(w.purpose), w.name + " says what it is for");
  assert.doesNotMatch(said, /Left out|Not in the package|just like it/, w.name);
  assert.equal(/Versilian Community Sample Library, CC0/.test(said), entry.rights.sources.length > 0, w.name + " names its recordings, if it has any");
  assert.equal(/code that somebody wrote/.test(said), !!entry.asks, w.name + " asks only when it has to");
  return entry;
}
/** Where a finger would press Play behind the glass, which is seen from further away. */
async function pressed(page, w) {
  const f = page.frameLocator(".glass iframe"), play = f.getByRole("button", { name: "Play", exact: true }).first();
  await play.waitFor({ timeout: 20000 });
  await page.locator(".glass").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const g = await page.locator(".glass").boundingBox(), [x, y] = await play.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(g.x + 1 + x / 2, g.y + 1 + y / 2);
  await f.getByRole("button", { name: "Stop", exact: true }).waitFor();
  assert.equal(await f.locator("[role=alert]").count(), 0, w.name + " plays without trouble");
  return page.frames().find((k) => k !== page.mainFrame());
}
const tried = async (page, w) => { await page.locator(".paper").getByRole("button", { name: "Try " + w.name }).click(); return pressed(page, w); };
const level = async (frame, ms = 9000, enough = -50) => { let top = -200; for (const end = Date.now() + ms; Date.now() < end && top < enough; ) { top = Math.max(top, await frame.evaluate(() => window.heard())); await frame.waitForTimeout(80); } return top; };
/** The largest picture there is: how much there is to see in it, and how much of it changes. */
async function seen(page, frame, name) {
  let best = { spread: 0, moved: 0 };
  for (let i = 0; i < 6 && !(best.spread > 4 && best.moved > 0.15); i++) {
    const at = await frame.evaluateHandle(() => [...document.querySelectorAll("canvas:not(.behind, .touch)")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]), shots = [];
    for (let k = 0; k < 2; k++) { shots.push((await at.asElement().screenshot()).toString("base64")); await page.waitForTimeout(700); }
    best = await page.evaluate(async (shots) => {
      const [a, b] = await Promise.all(shots.map(async (s) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))])), c = new OffscreenCanvas(96, 54).getContext("2d"); c.drawImage(i, 0, 0, 96, 54); return c.getImageData(0, 0, 96, 54).data; }));
      const n = a.length * 0.75, mean = a.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0) / n;
      return { spread: Math.sqrt(a.reduce((s, v, i) => s + (i % 4 < 3 ? (v - mean) ** 2 : 0), 0) / n), moved: a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / n };
    }, shots);
  }
  assert.ok(best.spread > 4, `${name} paints something: ${JSON.stringify(best)}`), assert.ok(best.moved > 0.15, `${name} moves: ${JSON.stringify(best)}`);
  return best;
}
/** It is kept with the name of who made it, the terms and the version. */
async function kept(page, w) {
  await page.getByRole("button", { name: "Add to the library" }).click();
  await page.locator(".paper").waitFor({ state: "detached", timeout: 40000 });
  await page.locator(".stock h3", { hasText: w.name }).waitFor();
  assert.equal(await page.getByLabel("Made by").inputValue(), "Phase");
  const card = await page.locator(".card").evaluate((e) => e.innerText + "\n" + [...e.querySelectorAll("textarea, input, select")].map((k) => k.value).join("\n"));
  for (const word of ["CC BY 4.0", "Made by Phase for the official collection", w.version, w.how.slice(0, 60)]) assert.ok(card.includes(word), `${w.name} keeps "${word}"`);
}
/** A whole piece is opened as a project, and played there. */
async function opened(page, w) {
  await page.getByRole("button", { name: "Add it and open the project" }).click();
  await page.locator(".paper").waitFor({ state: "detached", timeout: 40000 });
  assert.equal(await page.locator("dialog[open]").count(), 0, w.name + " is opened without a question");
  if (await page.locator(".stock").count()) await page.getByLabel("Close the library").click();
  await page.locator(".workspaces button", { hasText: "Panel" }).click();
  await page.getByTitle("Play", { exact: true }).click();
}
async function group(g, how) {
  const list = all.filter((w) => w.group === g && (!some || some.some((s) => w.uid.includes(s))));
  for (const w of list) {
    const page = await open();
    await brought(page, w);
    const said = await how(page, w);
    console.log("  ", w.name, said);
    await page.context().close();
  }
  return `${list.length} brought in and played`;
}
const loud = (w, db, where = "") => { assert.ok(db > -50, `${w.name}${where} is heard, ${db.toFixed(1)} dB`); return db.toFixed(1) + " dB"; },
  sounds = async (page, w) => { const said = loud(w, await level(await tried(page, w))); await kept(page, w); return said; },
  paints = async (page, w) => {
    if (!w.written) { const v = await seen(page, await tried(page, w), w.name); await kept(page, w); return `moves ${v.moved.toFixed(1)}`; }
    // Code from a file is dark until somebody has let it run.
    await kept(page, w), await page.getByRole("button", { name: "Start a project with it" }).click();
    await page.getByRole("button", { name: "Open Lab" }).click(), await page.getByRole("button", { name: "Run it", exact: true }).click();
    return `let in, moves ${(await seen(page, page, w.name)).moved.toFixed(1)}`;
  };

const tests = {
  // D8: the list, the packages and the rights, without a browser.
  async list() {
    const { files, text } = await collection();
    assert.equal(text, readFileSync(here("catalog.json"), "utf8"), "catalog.json is what the sources make. If not, run node content/official/build.mjs");
    for (const k of ["uid", "name", "sha256", "file"]) assert.equal(new Set(catalog.items.map((i) => i[k])).size, 51, "51 of them, each with its own " + k);
    for (const [g, { least }] of Object.entries(groups)) { const n = catalog.items.filter((i) => i.group === g).length; assert.ok(n >= least, `${least} in ${g}`), assert.equal(catalog.counts[g].count, n); }
    const kinds = { D1: "portable", D2: "portable", D3: "instrument", D4: "shader", D5: "world", D6: "project", D7: "project" };
    assert.doesNotMatch(text, PRIVATE, "Nothing private in the list");
    for (const i of catalog.items) {
      const bytes = files.get(i.file), w = all.find((k) => k.uid === i.uid);
      for (const k of ["uid", "group", "kind", "name", "version", "by", "licence", "purpose", "file", "sha256", "preview", "source"]) assert.ok(typeof i[k] === "string" && i[k], `${i.uid} has ${k}`);
      assert.match(i.uid, /^[\w-]{8,64}$/), assert.equal(i.kind, kinds[i.group]), assert.ok(["CC BY 4.0", "CC0"].includes(i.licence)), assert.ok(i.controls.length >= 2 && i.tags.length >= 2, i.name + " has controls and tags");
      assert.equal(sha(bytes), i.sha256), assert.equal(bytes.length, i.bytes);
      const shot = readFileSync(here(i.preview));
      assert.ok(shot.length < 60e3 && shot.length > 5e3, i.name + " has a picture of a modest size"), assert.ok(readFileSync(join(root, i.source), "utf8").includes(`"${i.name}"`), i.name + " has its source where the list says");
      // Through the same door as any other file.
      const got = await parts.pack.open(bytes), [it] = got.items;
      assert.deepEqual(got.skipped, [], i.name), assert.equal(got.items.length, 1), assert.equal(got.files.length, 0);
      for (const k of ["uid", "kind", "name", "by", "licence", "version", "tags"]) assert.deepEqual(it[k], i[k], `${i.name} has its ${k}`);
      assert.ok(it.about.startsWith(w.purpose) && it.how.startsWith(w.how) && it.credit.length > 20, i.name + " has its words"), assert.ok(it.shot.startsWith("data:image/jpeg"), i.name + " has its picture");
      assert.equal(it.written.length > 0, !!i.asks, i.name + " has only settings in it, or says that it has more"), assert.ok(it.written.every((k) => k.glsl), i.name + " has no program that reaches anything");
      // What it plays from others is named with its terms, and lies in it.
      assert.ok(i.rights.made && Array.isArray(i.rights.sources)), assert.deepEqual(i.rights.sources.map((s) => s.used), it.library), assert.deepEqual(i.dependencies.library, it.library);
      for (const s of i.rights.sources) assert.ok(s.name && s.by && s.licence === "CC0 1.0" && s.url.startsWith("https://") && s.included), assert.ok(it.credit.includes(s.name) && it.credit.includes(s.licence));
      const paths = [...new Set(it.library.flatMap((l) => parts.library.recordings(l)))];
      assert.ok(paths.every((p) => got.recordings[p]), i.name + " has its recordings with it"), assert.equal(Object.keys(got.recordings).length, paths.length);
      for (const d of i.dependencies.works) assert.ok(catalog.items.some((k) => k.uid === d), d + " is in the collection");
      for (const [path, data] of Object.entries(unzipSync(bytes))) if (path.endsWith(".json")) assert.doesNotMatch(strFromU8(data), PRIVATE, `Nothing private in ${i.name}, ${path}`);
      // What each group is asked for.
      const p = it.data.patch, look = p?.groups?.[0]?.look?.case, has = (...types) => p.nodes.some((n) => types.includes(n.type)), part = (...types) => look.parts.some((k) => types.includes(k.type));
      if (["D1", "D2"].includes(i.group)) assert.ok(part("display") && part("pads", "keys", "sequencer") && look.parts.some((k) => k.dests.length), i.name + " can be seen, turned and played");
      if (i.group === "D2") {
        // Rows of steps on the case, or knobs for how many strikes there are in a round.
        const rounds = p.nodes.filter((n) => n.type === "euclid" && look.parts.some((k) => k.dests.some((d) => d.to === `node/${n.id}/pulses`)));
        assert.ok((part("sequencer") || rounds.length >= 3) && has("drums", "euclid") && has("steps"), i.name + " has drums, a line and a way to write them");
      }
      if (i.group === "D3") assert.ok(w.technique && it.data.macros.length >= 1, i.name + " has a technique and something to turn");
      if (i.group === "D4") assert.ok(w.maps && it.data.params.length >= 2, i.name + " is moved by something");
      if (i.group === "D5") assert.ok(w.finds && it.data.params.length >= 3 && /low/.test(it.how), i.name + " has something to find and a cheaper way");
      if (i.group === "D6") {
        assert.ok(p.sections.length >= 4 && Object.values(p.channels).some((c) => c.rests.length) && it.data.surface?.controls.length > 4, i.name + " has parts and a panel");
        assert.ok(p.nodes.some((n) => n.values.world?.director?.parts.length >= 4 || n.type === "vCut" || (n.turns && n.values.lab)), i.name + " has a picture that follows its parts");
      }
      if (i.group === "D7") {
        const of = (id) => p.groups.find((g) => g.members.includes(id)), between = p.cables.filter((c) => of(c.from) && of(c.to) && of(c.from) !== of(c.to));
        assert.ok(p.groups.length >= 4 && between.length >= 4 && Object.keys(p.desk.at).length === p.groups.length && p.desk.views.length > 2, i.name + " has machines that are cabled into each other");
        assert.ok(it.data.scenes.length === 3 && it.data.surface.controls.some((c) => c.type === "portable" && p.groups.some((g) => g.id === c.of)), i.name + " has scenes and a panel");
      }
    }
    const cases = catalog.items.filter((i) => i.kind === "portable").map((i) => { const k = JSON.parse(strFromU8(unzipSync(files.get(i.file))["items/1.json"])).patch.groups[0].look.case; return `${k.w}x${k.h} ${k.shell}`; });
    assert.equal(new Set(cases).size, cases.length, "Every case is another one");
    return "51, all there and all whole";
  },
  // Given out on an Exchange that is only here, with a key that is made here.
  async exchange() {
    const dir = mkdtempSync(join(tmpdir(), "official-")), home = [process.env.EXCHANGE_HOME, join(root, "../phase-exchange"), join(root, "../../../../phase-exchange"), join(root, "exchange")].find((p) => p && existsSync(join(p, "local.mjs"))),
      port = await new Promise((done) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => done(port)); }); }), at = `http://localhost:${port}`,
      service = spawn(process.execPath, [join(home, "local.mjs"), String(port), join(dir, "shelf")], { cwd: home, stdio: ["ignore", "pipe", "inherit"] });
    try {
      await new Promise((yes, no) => { service.stdout.once("data", yes), service.once("exit", () => no(Error("The Exchange did not start"))); });
      const key = join(dir, "key.json"), pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      writeFileSync(key, JSON.stringify({ kind: "phase-maker-key", version: 1, about: "For a test", secret: await webcrypto.subtle.exportKey("jwk", pair.privateKey) }));
      // The script in a folder of its own, so that nothing in dist is touched.
      const box = join(dir, "official"), { files } = await collection(), wrote = (list) => writeFileSync(join(box, "catalog.json"), JSON.stringify(list));
      mkdirSync(join(box, "dist"), { recursive: true }), copyFileSync(here("publish.mjs"), join(box, "publish.mjs")), wrote(catalog);
      for (const [f, bytes] of files) writeFileSync(join(box, "dist", f), bytes);
      const run = (args = [], more = {}) => new Promise((done) => { let out = ""; const p = spawn(process.execPath, [join(box, "publish.mjs"), ...args], { env: { ...process.env, EXCHANGE: at, ...more } }); p.stdout.on("data", (d) => (out += d)), p.stderr.on("data", (d) => (out += d)), p.on("close", (code) => done({ code, out })); });
      const ends = (r, code, says) => (assert.equal(r.code, code, r.out), assert.match(r.out, says));
      ends(await run([key], { EXCHANGE: "" }), 1, /Say where/), ends(await run([key], { EXCHANGE: "http://example.org" }), 1, /https/), ends(await run([here("catalog.json")]), 1, /not a key/);
      ends(await run([key, "--look"]), 0, /51 new, 0 changed, 0 the same\. Nothing was sent/);
      // It takes a number a day. The rest is given out a day later.
      ends(await run([key]), 3, /30 new, 0 changed, 0 the same, 21 left for another day/);
      const db = new DatabaseSync(join(dir, "shelf/exchange.db"));
      db.exec("UPDATE acts SET made = made - 90000000"), db.close();
      ends(await run([key]), 0, /21 new, 0 changed, 30 the same/), ends(await run([key]), 0, /0 new, 0 changed, 51 the same/);
      const items = [];
      for (let after = "", more = true; more; ) { const r = await (await fetch(`${at}/v1/items${after && "?after=" + after}`)).json(); items.push(...r.items), (more = !!(after = r.after)); }
      assert.equal(items.length, 51);
      for (const i of catalog.items) { const o = items.find((k) => k.name === i.name); assert.ok(o && o.by === "Phase" && o.licence === i.licence && o.version === i.version && o.kind === i.kind && o.preview, i.name + " is there, with its maker, its terms and its picture"); assert.equal(sha(new Uint8Array(await (await fetch(`${at}/v1/items/${o.id}/package`)).arrayBuffer())), i.sha256, i.name + " comes back as it was sent"); }
      // Changed without another number it is stopped here already. With one it takes the place of the old.
      const list = structuredClone(catalog), n = list.items.findIndex((i) => i.uid === "official-peat"), next = await packed({ ...all.find((k) => k.uid === "official-peat"), version: "1.1" });
      writeFileSync(join(box, "dist", next.entry.file), next.bytes), (list.items[n] = { ...next.entry, version: "1.0" }), wrote(list);
      ends(await run([key]), 1, /Peat has changed and is still version 1\.0/);
      (list.items[n] = next.entry), wrote(list);
      ends(await run([key]), 0, /0 new, 1 changed, 50 the same/);
    } finally {
      service.kill(), rmSync(dir, { recursive: true, force: true });
    }
    return "51 given out in two days, and one of them again";
  },
  async portables() { return group("D1", sounds); },
  async grooveboxes() { return group("D2", sounds); },
  async instruments() { return group("D3", sounds); },
  async shaders() { return group("D4", paints); },
  async worlds() { return group("D5", paints); },
  async compositions() {
    return group("D6", async (page, w) => {
      await opened(page, w);
      const said = loud(w, await level(page, 12000)), v = await seen(page, page, w.name);
      return `${said}, moves ${v.moved.toFixed(1)}`;
    });
  },
  async studios() {
    const scenes = { blastfurnace: ["Coal", "Glow", "Slag"], slackwater: ["Low water", "Slack", "High water"], backkitchen: ["Service", "Rush", "Washing Up"] };
    return group("D7", async (page, w) => {
      await opened(page, w);
      const said = loud(w, await level(page, 12000)), id = w.uid.slice(9);
      assert.equal(await page.locator(".controls .case").count(), 1, "A machine lies on the panel");
      for (const s of scenes[id]) {
        await page.locator(".controls").getByRole("button", { name: s }).first().click(), await page.waitForTimeout(4500);
        loud(w, await level(page), ", " + s), assert.equal(await page.locator(".error, .oops").count(), 0, s);
      }
      await page.locator(".workspaces button", { hasText: "Desk" }).click();
      assert.equal(await page.locator(".bench .strip").count(), { blastfurnace: 4, slackwater: 6, backkitchen: 5 }[id], "Every machine stands on the desk"), assert.ok((await page.locator(".cords .line").count()) >= 4, "The cables are there");
      return said + ", three scenes";
    });
  },
  // Brought in with a net, and played again without one after the page has been loaded anew.
  async offline() {
    for (const [id, picture] of [["slowtape"], ["loworbit"], ["lumen"], ["loom", true], ["bellbuoy", true], ["lastferry", true], ["slackwater"]]) {
      const w = all.find((k) => k.uid === "official-" + id), page = await open();
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await brought(page, w), await kept(page, w), await page.waitForTimeout(800);
      await page.context().setOffline(true), await page.reload();
      await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
      await shelf(page), await page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${w.name}$`) }) }).first().click();
      await page.locator(".does button", { hasText: "Try it" }).click();
      const inside = await pressed(page, w), said = loud(w, await level(inside, 12000), " without a net");
      if (picture) await seen(page, inside, w.name + " without a net");
      console.log("  ", w.name, said, "without a net");
      await page.context().close();
    }
    return "one of every group";
  },
};
for (const [name, run] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  console.log("ok", name, "·", await run());
  assert.deepEqual(failures, [], "No errors on the page");
}
await b?.close();
