// A song on several devices, from Studio's side. The service it talks to is not here: this stands in for
// it, keeps what it is given as it is, and answers as the frame and the page at the Exchange do.
// node cloud-test.mjs [off] [guest] [spoiled] [older] [--webkit]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { chromium, webkit } from "playwright";
import { by, failures, finish, gathered, pause, started, until, url } from "./together/people.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
by(chromium, webkit, wk);
const sha = (b) => createHash("sha256").update(b).digest("hex"), PROJECT = "p".repeat(32);

/** What Studio can ask for, and what it is told. docs/cloud-sync.md has it in words. */
async function standIn() {
  const k = { versions: [], pieces: new Map(), asked: [], wrong: {} };
  k.song = (n = k.versions.length) => JSON.parse(Buffer.concat(k.versions[n - 1].files.find((f) => f.key === "song").parts.map((p) => k.pieces.get(p))).toString());
  /** Another device has sent this. */
  k.sends = (data, sum = sha(data)) => { k.pieces.set(sum, data), k.versions.push({ n: k.versions.length + 1, made: Date.now(), name: "Sent", device: "iPad", files: [{ key: "song", type: "application/json", bytes: data.length, sha256: sum, parts: [sum] }] }); };
  const no = (code) => ({ wrong: { code, text: "It said " + code + "." } }),
    does = {
      state: () => ({ is: "ready" }),
      heads: () => ({ [PROJECT]: { head: k.versions.length, state: "open", older: false, changed: Date.now(), device: k.versions.at(-1)?.device } }),
      begin: ({ parts }) => ({ missing: parts.filter((p) => !k.pieces.has(p)) }),
      part: ({ sha256 }, data) => (assert.equal(sha(data), sha256), k.pieces.set(sha256, data), { sent: data.length }),
      commit({ base, name, device, files }) { if (base !== k.versions.length) return no("differs"); k.versions.push({ n: base + 1, made: Date.now(), name, device, files }); return { n: base + 1, made: Date.now() }; },
      version: ({ n }) => k.versions[n - 1], have: () => ({}), forget: () => ({}),
      history: () => ({ versions: k.versions.map((v) => ({ ...v, until: 0, bytes: 1 })).reverse() }),
      fetch: ({ sha256 }) => k.pieces.get(sha256),
    },
    page = {
      "/cloud": `<button>Sync it</button><script>const say = (m) => opener.postMessage({ phaseHandoff: 1, request: location.hash.slice(3), ...m }, "*"); onmessage = (e) => (document.title = e.data.song?.name ?? "open"); say({ type: "ready" }); document.querySelector("button").onclick = () => (say({ type: "linked", project: "${PROJECT}" }), close());</script>`,
      "/vault": `<script>onmessage = (e) => { const p = e.ports[0]; p.onmessage = async ({ data: m }) => { const { data, ...w } = m.with, r = await fetch("/do/" + m.does, { method: "POST", headers: { "x-with": encodeURIComponent(JSON.stringify(m.does === "begin" || m.does === "commit" ? {} : w)) }, body: data ?? JSON.stringify(w) }); if (/json/.test(r.headers.get("content-type"))) { const a = await r.json(); p.postMessage({ id: m.id, ...(a.wrong ? a : { got: a }) }); } else p.postMessage({ id: m.id, got: { data: await r.arrayBuffer() } }); }; p.postMessage({ hello: true }); }; parent.postMessage({ phaseVault: 1, ready: true }, "*");</script>`,
    };
  const s = createServer(async (q, r) => {
    const way = q.url.split(/[?#]/)[0], what = /^\/do\/(\w+)$/.exec(way)?.[1];
    k.asked.push(way);
    if (!what) return r.setHeader("content-type", "text/html"), r.end(page[way] ?? "");
    const all = []; for await (const c of q) all.push(c);
    const body = Buffer.concat(all), a = k.wrong[what] ? no(k.wrong[what]) : does[what](what === "begin" || what === "commit" ? JSON.parse(body) : JSON.parse(decodeURIComponent(q.headers["x-with"])), body);
    r.setHeader("content-type", Buffer.isBuffer(a) ? "application/octet-stream" : "application/json"), r.end(Buffer.isBuffer(a) ? a : JSON.stringify(a));
  });
  await new Promise((done) => s.listen(0, "localhost", done));
  return Object.assign(k, { at: "http://localhost:" + s.address().port, stop: () => (s.closeAllConnections(), s.close()) });
}
async function visitor() {
  const c = await (await started()).newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: "block" }), p = await c.newPage();
  p.setDefaultTimeout(15000), p.on("pageerror", (e) => failures.push(e.message)), await p.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await p.goto(url), await p.locator(".project").waitFor({ timeout: 30000 });
  await projects(p), await p.getByRole("button", { name: "New project" }).click(), await pause(700); const q = p.locator("dialog[open]"); if (await q.count()) await q.locator(".yes").click(), await q.waitFor({ state: "detached" }); const shut = p.getByRole("button", { name: "Close the projects" }); if (await shut.count()) await shut.click(); await p.locator(".cm-content").click(), await p.keyboard.insertText('s("sbd*2")'), await until(async () => (await saved(p))?.list.some((s) => s.code.includes("sbd*2")), "There is a project");
  return p;
}
const part = (p) => p.getByRole("region", { name: "On your other devices" }), stands = (p, is) => part(p).locator(`.stands[data-is="${is}"]`).waitFor({ timeout: 20000 }),
  look = (p) => p.evaluate(() => dispatchEvent(new Event("focus"))),
  saved = (p) => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); q.onsuccess = () => ok(q.result); }; }));
/** By the link that the page at the Exchange has. */
const turnOn = async (p, k, yes = "Turn it on") => { await p.evaluate((at) => (location.hash = "cloud&at=" + encodeURIComponent(at)), k.at), await p.getByRole("dialog").getByRole("button", { name: yes, exact: true }).click(), await p.getByRole("dialog").waitFor({ state: "detached" }); };
async function projects(p) { if (!(await p.locator(".projects").count())) await p.locator(".project").click(), await p.getByRole("button", { name: "All projects", exact: true }).first().click(); await p.locator(".projects .rows").waitFor(); await p.locator(".projects nav button", { hasText: "All" }).first().click(); }
async function visit(p) { await projects(p), await p.locator(".projects .rows .song", { hasText: "open now" }).click(), await p.getByRole("button", { name: "Back to the list" }).waitFor(); }
async function link(p) {
  await visit(p), await part(p).getByRole("button", { name: "Sync this project…" }).click();
  const [w] = await Promise.all([p.context().waitForEvent("page"), part(p).getByRole("button", { name: /Go on at/ }).click()]);
  await w.getByRole("button", { name: "Sync it" }).click(), await stands(p, "synced");
}

const tests = {
  async off() {
    // Whoever has not turned it on sees nothing of it, and nothing is asked for.
    const k = await standIn(), p = await visitor(), others = []; p.context().on("request", (r) => new URL(r.url()).origin !== new URL(url).origin && /^http/.test(r.url()) && others.push(r.url()));
    await visit(p), assert.equal(await part(p).count(), 0), assert.equal(await p.getByRole("button", { name: "Your cloud" }).count(), 0);
    // Somebody is sent here by a link, and says no.
    await turnOn(p, k, "Cancel"), await pause(500), assert.equal(await p.getByRole("button", { name: "Your cloud" }).count(), 0);
    await p.reload(), await visit(p), assert.equal(await part(p).count(), 0), assert.deepEqual(others, []), assert.deepEqual(k.asked, []);
    // And yes. It is only buttons until a project is chosen.
    await turnOn(p, k), await p.getByText("Your cloud is on").waitFor(), await visit(p), await part(p).waitFor(), await pause(1500), assert.deepEqual(k.asked, []), assert.deepEqual(others, []);
    await link(p), assert.equal(k.versions.length, 1);
    // Stopped, and no more is sent.
    await part(p).getByRole("button", { name: "Stop syncing" }).click(), await p.locator("dialog[open] .yes").click(), await part(p).getByText("It is on this device only").waitFor();
    await p.context().close(), k.stop();
  },
  async guest() {
    // What somebody in the room tries stays here until it is kept.
    const k = await standIn(), t = await gathered({ example: "Night Drive Home" }), h = t.host, steps = (s) => s.song.patch.nodes.find((n) => n.type === "steps").values.notes;
    await turnOn(h, k), await link(h); const first = k.song(1), was = steps(first)[1]; const mira = await t.guest("Mira");
    await mira.locator(".part", { has: mira.locator("b", { hasText: /^Bass$/ }) }).click();
    const spot = async (at, up) => { const g = await mira.locator(".roll .grid").boundingBox(), [cols, rows] = await mira.locator(".roll .grid").evaluate((e) => ["--cols", "--rows"].map((v) => +getComputedStyle(e).getPropertyValue(v))); return [g.x + ((at + 0.3) / cols) * g.width, g.y + ((rows - 0.5 - up) / rows) * g.height]; };
    await mira.mouse.move(...(await spot(1, 5))), await mira.mouse.down(), await mira.mouse.move(...(await spot(1, 8)), { steps: 6 }), await mira.mouse.up();
    await t.side.locator(".trial").waitFor(), await pause(5500), await look(h), await pause(1500), await stands(h, "synced");
    assert.equal(k.versions.length, 1, "Nothing was sent of what is on trial"), assert.ok(![...k.pieces.values()].some((b) => b.includes("phase-together") || b.includes(t.code)), "nor anything about the room");
    await t.side.getByRole("button", { name: "Keep Bass" }).click(), await h.getByRole("dialog").getByRole("button", { name: "Keep", exact: true }).click();
    await until(() => k.versions.length === 2, "It is sent when it is kept", 15000), assert.equal(was, 5), assert.equal(steps(k.song(2))[1], 8);
    await t.done(), k.stop();
  },
  async spoiled() {
    // What comes is looked at first. If it is not a whole song that this Phase can read, the one here stays as it is.
    const k = await standIn(), p = await visitor(); await turnOn(p, k), await link(p); const good = k.song(1), before = (await saved(p)).list, versions = () => k.versions.length;
    for (const [data, sum] of [[Buffer.from("not a song")], [Buffer.from(JSON.stringify({ ...good, formatVersion: 99 }))], [Buffer.from(JSON.stringify({ ...good, song: { name: "x" } }))], [Buffer.from(JSON.stringify({ ...good, mark: "another" })), sha(Buffer.from("another"))]]) {
      k.sends(data, sum), await look(p), await stands(p, "wrong"), await pause(300), assert.deepEqual((await saved(p)).list, before), k.versions.pop(), await part(p).getByRole("button", { name: "Try again" }).click(), await stands(p, "synced");
    }
    assert.equal(versions(), 1);
    // A good one is not put in the place of what is open, and does not play when it is taken in.
    k.sends(Buffer.from(JSON.stringify({ ...good, mark: "another", song: { ...good.song, code: 's("sbd*8")' } }))), await look(p), await stands(p, "update"), assert.deepEqual((await saved(p)).list, before);
    await part(p).getByRole("button", { name: "Take it in" }).click(); const yes = p.getByRole("button", { name: /^(Open it|Go on|Use it|I trust)/ }); await pause(600); if (await yes.count()) await yes.first().click();
    await until(async () => (await saved(p)).list.some((s) => s.code === 's("sbd*8")'), "It is here"), assert.equal(await p.locator('.play[title="Pause"]').count(), 0, "and it is quiet");
    await p.context().close(), k.stop();
  },
  async older() {
    // The cloud has less than it had, and then says no. Nothing goes back in time by itself, and it is said in words.
    const k = await standIn(), p = await visitor(); await turnOn(p, k), await link(p); const before = (await saved(p)).list;
    k.versions.length = 0, await look(p), await part(p).getByText("The cloud has an older version than this device has sent").waitFor(), assert.deepEqual((await saved(p)).list, before), assert.equal(k.versions.length, 0);
    await part(p).getByRole("button", { name: "Send this one" }).click(), await p.locator("dialog[open] .yes").click(), await until(() => k.versions.length === 1, "It is sent when somebody says so"), await stands(p, "synced");
    await p.context().close(), k.stop();
  },
};
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), assert.deepEqual(failures, [], name), console.log("ok cloud/" + name);
await finish();
