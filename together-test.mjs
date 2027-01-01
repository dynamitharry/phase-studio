// Play together: the rooms by themselves, and then one who has the song and others with telephones.
// node together-test.mjs [rooms] [worker] [words] [play] [knobs] [voice] [away] [--webkit]
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import { hum, standIn } from "./hum-sound.mjs";
import { rooms, serve } from "./together/local.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), url = process.env.URL || "http://localhost:5173", failures = [];
let browser;
const started = async () => (browser ??= await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] })));
const pause = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const until = async (fits, what, ms = 12000) => { for (const end = Date.now() + ms; ; await pause(60)) { if (await fits()) return; assert.ok(Date.now() < end, what); } };
/** A server, somebody with a song, and a way in for others. */
async function gathered({ example = "Undertow" } = {}) {
  const server = await serve(0), at = "http://localhost:" + server.port, b = await started();
  const page = async (size, sound) => {
    const c = await b.newContext({ viewport: size, hasTouch: size.width < 500, serviceWorkers: "block" }), p = await c.newPage();
    p.setDefaultTimeout(15000), p.on("pageerror", (e) => failures.push(e.message));
    if (sound) await standIn(p, sound);
    await p.addInitScript((at) => { localStorage.setItem("phase-met", "1"); localStorage.setItem("phase-together", at); }, at);
    return p;
  };
  const host = await page({ width: 1440, height: 900 });
  await host.addInitScript(() => {
    window.told = [];
    for (const of of [OscillatorNode, AudioBufferSourceNode, ConstantSourceNode]) { const s = of.prototype.start; of.prototype.start = function (t, ...more) { if (this.context instanceof AudioContext) window.told.push([t || this.context.currentTime, this.buffer?.duration ?? 0, this.playbackRate?.value ?? 1, this.context.currentTime]); return s.call(this, t, ...more); }; }
  });
  await host.goto(url), await host.locator(".lane").first().waitFor({ timeout: 30000 });
  await host.getByRole("button", { name: "Patch", exact: true }).click(), await host.locator(".gallery button", { hasText: example }).first().click(), await host.locator('[data-module="mixer"]').waitFor();
  await host.getByTitle("Play together").click(), await host.getByRole("button", { name: "Open a room" }).click();
  const side = host.locator(".together");
  await until(async () => /^[A-Z2-9]{3} [A-Z2-9]{3}$/.test((await side.locator(".code").textContent().catch(() => "")) ?? "") && !(await side.locator(".why").count()), "the room is open");
  const code = (await side.locator(".code").textContent()).replace(" ", "");
  return {
    server, at, host, side, code, page,
    async guest(name, sound, size = { width: 390, height: 780 }) {
      const p = await page(size, sound);
      await p.goto(url.replace(/\/$/, "") + "/join/#" + code), await p.getByLabel("What are you called?").fill(name), await p.getByRole("button", { name: "Come in" }).click(), await p.getByText("What do you want to play?").waitFor();
      return p;
    },
    level: async () => parseFloat((await host.locator(".db").textContent()).replace("−∞", "-200")),
    async loudest(ms = 1000) { let top = -200; for (const end = Date.now() + ms; Date.now() < end; await pause(40)) top = Math.max(top, await this.level()); return top; },
    async done() { await host.context().close(); await server.stop(); },
  };
}
const parts = {
  async rooms() {
    const s = await serve(0), key = "k".repeat(24), say = (w, m) => w.send(JSON.stringify(m));
    const open = (code, hello) => new Promise((ok) => { const w = new WebSocket(`ws://localhost:${s.port}/room/${code}`, { headers: { origin: "http://localhost:1" } }); w.got = []; w.onmessage = (e) => w.got.push(JSON.parse(e.data)); w.onclose = (e) => ((w.code = e.code), ok(w)); w.onopen = () => (say(w, { hello }), setTimeout(() => ok(w), 120)); });
    assert.equal((await open("ABCDEF", { name: "Mira" })).code, 4404, "nobody comes into a room that is not there");
    const h = await open("ABCDEF", { key });
    assert.equal((await open("ABCDEF", { key: "x".repeat(24) })).code, 4409, "and nobody takes one over");
    say(h, { stage: { title: "å" } });
    const g = await open("ABCDEF", { name: "  Mira\u202e " }), id = g.got[0].id;
    assert.deepEqual([g.got[0].in, g.got[0].stage, g.got[0].host], ["guest", { title: "å" }, true]);
    assert.equal(h.got.at(-1).people[0].name, "Mira");
    say(g, { say: 1, from: "host", stage: {}, over: true }), await pause(), assert.deepEqual(h.got.at(-1), { from: id, say: 1 }, "a guest is never taken for the one who plays");
    const n = h.got.length;
    for (let i = 0; i < 400; i++) say(g, { say: i });
    await pause(250), assert.ok(h.got.length - n < 230, "a flood is cut: " + (h.got.length - n)), assert.equal(g.readyState, 1);
    const h2 = await open("ABCDEF", { key });
    await pause(), assert.equal(h.code, 4409), assert.equal(h2.got[0].people.length, 1, "the same person on a new line");
    h2.close(), await pause(), assert.deepEqual(g.got.at(-1), { host: false });
    const h3 = await open("ABCDEF", { key });
    say(h3, { out: id }), await pause(), assert.equal(g.code, 4403);
    const many = await Promise.all(Array.from({ length: 18 }, () => open("ABCDEF", { name: "n" })));
    assert.equal(many.filter((w) => w.code === 4429).length, 2, "sixteen and no more");
    say(h3, { over: true }), await pause(200), assert.equal(s.rooms.size, 0, "nothing is left of it");
    assert.ok(rooms.welcome("https://studio.openphase.app", "https://a.b, https://studio.openphase.app/") && !rooms.welcome("https://studio.openphase.app.evil.example", "https://studio.openphase.app") && !rooms.welcome(null, "x"));
    await s.stop();
    // The room closes when the one who plays has been away for long, and not before.
    let now = 0, woken = 0;
    const kept = new Map(), lines = [], r = rooms.room({ lines: () => lines, get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v), wipe: async () => kept.clear(), wake: async (t) => void (woken = t) }, () => now);
    const line = () => { let w = { as: "new", id: "", name: "" }; const l = { who: () => w, become: (v) => (w = v), send() {}, close(c) { l.code = c; } }; lines.push(l); return l; };
    const a = line(); await r.heard(a, JSON.stringify({ hello: { key } })), lines.pop(), await r.gone(a);
    assert.equal(woken, rooms.RULES.empty), (now = woken), await r.late(), assert.equal(kept.size, 0);
  },
  async worker() {
    // What runs on Cloudflare, with as much of Cloudflare as it asks for.
    const made = await build({ entryPoints: ["together/worker.ts"], bundle: true, write: false, format: "esm", plugins: [{ name: "cloudflare", setup(b) { b.onResolve({ filter: /^cloudflare:/ }, (a) => ({ path: a.path, namespace: "cf" })); b.onLoad({ filter: /.*/, namespace: "cf" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }" })); } }] }),
      { default: w, Room, Monitor } = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64"));
    let asked = "";
    const env = { PAGES: "https://studio.openphase.app", ROOMS: { getByName: (n) => ((asked = n), { fetch: async () => new Response("in") }) } },
      ask = (path, headers = {}) => w.fetch(new Request("https://x.y" + path, { headers }), env);
    assert.deepEqual(await (await ask("/")).json(), { phase: "together", version: 1 });
    // A Request in Node does not carry these two, so the headers are handed over as they are.
    const line = (path, origin) => w.fetch({ url: "https://x.y" + path, headers: new Map([["upgrade", "websocket"], ["origin", origin]]) }, env);
    assert.equal((await ask("/room/abc")).status, 404), assert.equal((await ask("/room/ABCDEF")).status, 426), assert.equal((await line("/room/ABCDEF", "https://evil.example")).status, 403), assert.equal(asked, "");
    assert.equal(await (await line("/room/ABCDEF", "https://studio.openphase.app")).text(), "in"), assert.equal(asked, "ABCDEF");
    const kept = new Map(), lines = [], ctx = { getWebSockets: () => lines, storage: { get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v), deleteAll: async () => kept.clear(), deleteAlarm: async () => kept.delete("alarm"), setAlarm: async (t) => void kept.set("alarm", t) } };
    const socket = () => { let w = null; const s = { readyState: 1, got: [], send: (t) => s.got.push(JSON.parse(t)), close: (c) => ((s.readyState = 2), (s.code ??= c)), serializeAttachment: (v) => (w = structuredClone(v)), deserializeAttachment: () => w }; lines.push(s); return s; };
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    let alarm = null;
    const stats = new Monitor({storage:{
      sql: {exec(sql,...params) { const result=db.prepare(sql).all(...params); return Object.assign(result,{toArray:()=>result}); }},
      transactionSync: f=>f(), getAlarm: async()=>alarm, setAlarm: async t=>{alarm=t;}
    }}, {});
    const pending = [], events = [];
    ctx.waitUntil = p => pending.push(p);
    env.MONITOR = { getByName: () => ({ update(p) { events.push(p); return stats.update(p); } }) };
    const summary = async () => {
      await Promise.all(pending);
      const s = stats.snapshot();
      return [s.rooms,s.playing,s.guests,s.waiting,s.hours.reduce((a,b)=>a+b,0)];
    };
    for (const address of ["https://together.openphase.app/admin","https://together.openphase.app/admin/"]) {
      const denied = await w.fetch(new Request(address),env);
      assert.equal(denied.status,403);
      assert.match(denied.headers.get("cache-control"),/no-store/);
    }
    const host = socket(), guest = socket(), say = (r, s, m) => r.webSocketMessage(s, JSON.stringify(m));
    await say(new Room(ctx, env), host, { hello: { key: "k".repeat(24) } }), await say(new Room(ctx, env), host, { stage: 5 });
    // Every time it wakes it has forgotten everything but this.
    await say(new Room(ctx, env), guest, { hello: { name: "Mira" } }), await say(new Room(ctx, env), guest, { say: 7 });
    assert.deepEqual(await summary(), [1,1,1,0,1]);
    assert.equal(events.length,2, "no updates for stage or music");
    assert.deepEqual(Object.keys(events[1]).sort(), ["expires","guests","hosted","opened","token"]);
    assert.equal(guest.got[0].stage, 5), assert.equal(host.got.at(-1).say, 7), assert.ok(kept.get("alarm") > Date.now());
    host.readyState = 3, await new Room(ctx, env).webSocketClose(host), assert.deepEqual(guest.got.at(-1), { host: false });
    assert.deepEqual(await summary(), [0,0,1,1,1]);
    await new Room(ctx, env).alarm(), assert.equal(guest.code, 4410), assert.equal(kept.size, 0);
    assert.deepEqual(await summary(), [0,0,0,0,1]);
    assert.ok(alarm);
    await stats.update({...events[0],token:"second"});
    await stats.update({...events[0],token:"second"});
    assert.deepEqual(await summary(), [1,0,0,0,2]);
    db.exec("UPDATE live SET expires=0; UPDATE starts SET bucket=0");
    await stats.alarm();
    assert.deepEqual(await summary(), [0,0,0,0,0]);
    const {generateKeyPair,exportJWK,SignJWT} = await import("jose");
    const pair = await generateKeyPair("RS256"), key = await exportJWK(pair.publicKey);
    const originalFetch = globalThis.fetch, issuer = "https://test.cloudflareaccess.com";
    try {
      globalThis.fetch = async () => Response.json({keys:[key]});
      for (const aud of ["wrong","test"]) {
        const jwt = await new SignJWT({}).setProtectedHeader({alg:"RS256"}).setIssuer(issuer)
          .setSubject("test").setAudience(aud).setExpirationTime("2m").sign(pair.privateKey);
        const request = new Request("https://together.openphase.app/admin",{headers:{"Cf-Access-Jwt-Assertion":jwt}});
        const response = await w.fetch(request,{...env, ACCESS_ISSUER:issuer, ACCESS_AUD:"test", MONITOR:{getByName:()=>stats}});
        assert.equal(response.status,aud==="wrong"?403:200);
        assert.match(response.headers.get("cache-control"),/no-store/);
      }
    } finally { globalThis.fetch = originalFetch; }
    db.close();
  },
  async words() {
    const made = await build({ stdin: { contents: 'export * from "./src/lib/together/parts"; export { codeIn, newCode, serverIn } from "./src/lib/together/talk"; export { qr } from "./src/lib/together/qr";', resolveDir: ".", loader: "ts" }, bundle: true, write: false, format: "esm", define: { "import.meta.env": "{}" } });
    const m = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64"));
    for (const bad of [null, 1, "x", [], {}, { down: ["a", -1, 1] }, { down: ["a", 1.5, 1] }, { down: ["a", 1, NaN] }, { turn: ["a", 99, 0.5] }, { voice: [0, 1e9, "x"] }, { voice: [2, 1, "x"] }, { voice: [0, 0, ""] }, { voice: [0, 1, "x".repeat(m.PIECE + 1)] }]) assert.equal(m.understood(bad), undefined, JSON.stringify(bad)?.slice(0, 60));
    assert.deepEqual(m.understood({ down: ["a", 3, 7] }), { is: "down", part: "a", pad: 3, force: 1 });
    assert.deepEqual(m.understood({ voice: [0, 1, "abc"] }), { is: "voice", at: 0, of: 1, data: "abc" });
    assert.equal(m.wait(1.01, 0.5, 16), 0, "a little late is at once"), assert.ok(Math.abs(m.wait(1 + 1.5 / 16, 0.5, 16) - 0.0625) < 1e-9, "and otherwise the next step"), assert.equal(m.wait(1.03, 0.5, 0), 0);
    assert.equal(m.codeIn(" abc-234 x"), "ABC234"), assert.ok(Array.from({ length: 50 }, m.newCode).every(rooms.isCode));
    assert.deepEqual(["https://a.b/c", "a.b", "http://192.168.1.4:8788", "http://a.b", "javascript:alert(1)", "", "-"].map(m.serverIn), ["https://a.b", "https://a.b", "http://192.168.1.4:8788", undefined, undefined, undefined, undefined]);
    for (const n of [10, 41, 120, 210]) { const q = m.qr("x".repeat(n)); assert.equal((q.length - 17) % 4, 0); }
    assert.throws(() => m.qr("x".repeat(300)));
  },
  async play() {
    const t = await gathered(), mira = await t.guest("Mira"), otto = await t.guest("Otto");
    await t.side.getByText("2 are here").waitFor();
    const list = await mira.locator(".part b").allTextContents();
    assert.ok(list.includes("Your voice") && list.includes("The mixer") && list.length > 4, "there is something for everybody: " + list);
    await mira.locator(".part", { hasText: "Hit them" }).first().click(), await t.side.getByText("Is choosing").waitFor();
    await otto.locator(".part", { hasText: "Mira has this one" }).waitFor();
    // Nothing plays, and then what they press is heard at once.
    assert.ok((await t.loudest(300)) < -60);
    const pad = await mira.locator("[data-pad='0']").boundingBox();
    await mira.mouse.move(pad.x + 30, pad.y + 20), await mira.mouse.down();
    assert.ok((await t.loudest(900)) > -45, "the drum is heard where the song is");
    await mira.mouse.up();
    // A note that is held sounds for as long, and no longer.
    await otto.locator(".part", { hasText: "none of them is wrong" }).first().click();
    const key = await otto.locator("[data-pad='0']").boundingBox();
    await otto.mouse.move(key.x + 20, key.y + 20), await otto.mouse.down(), assert.ok((await t.loudest(1200)) > -50, "a note"), await otto.mouse.up();
    await until(async () => (await t.level()) < -60, "it ends when the finger goes");
    // In time with the song: what is pressed at any moment lands on a sixteenth.
    await t.host.locator('.play[title="Play"]').click(), await pause(1500);
    await mira.locator(".beats i.on").waitFor();
    // A telephone that disappears lets go of everything.
    await otto.mouse.down(), await pause(300), await otto.context().close();
    await t.side.getByText("One is here").waitFor();
    await t.side.getByRole("button", { name: "Show Mira out" }).click(), await mira.getByText("closed the door").waitFor(), await t.side.getByText("Nobody is here yet").waitFor();
    await t.done();
  },
  async time() {
    // Without a song of its own there is only what is pressed, and the clock.
    const t = await gathered({ example: "Sixteen Pads" }), mira = await t.guest("Mira");
    await mira.locator(".part", { hasText: "Sixteen sounds" }).click();
    await t.host.locator('.play[title="Play"]').click(), await pause(1200);
    // What the song plays is told well before, and what a hand plays at the last moment.
    const grid = (hand) => t.host.evaluate((hand) => window.told.filter(([at, long, , now]) => long && at - now < 0.06 === hand).map(([at]) => at), hand);
    const first = (await grid(false))[0], step = 60 / 92 / 4, pads = await mira.locator("[data-pad]:not([data-empty])").all(), last = await pads.at(-1).boundingBox();
    await t.host.evaluate(() => (window.told = []));
    for (let i = 0; i < 10; i++) await mira.mouse.move(last.x + 20, last.y + 10), await mira.mouse.down(), await pause(190), await mira.mouse.up(), await pause(90 + i * 23);
    const late = (await grid(true)).map((v) => { const k = (v - first) / step; return (k - Math.round(k)) * step * 1000; });
    console.log("   beside the step: " + late.map((v) => v.toFixed(0)).join(" ") + " ms");
    assert.ok(late.length >= 9, "all of them are heard: " + late.length), assert.ok(late.every((v) => v > -12 && v < 65), "on the steps");
    await t.done();
  },
  async knobs() {
    const t = await gathered(), mira = await t.guest("Mira"), otto = await t.guest("Otto");
    for (const p of [mira, otto]) await p.locator(".part", { hasText: "The mixer" }).click();
    const bar = mira.locator(".track").first(), same = otto.locator(".track").first(), value = async (k) => +(await k.getAttribute("aria-valuenow"));
    await until(async () => (await value(bar)) > 10, "it stands where the song has it");
    const q = await bar.boundingBox();
    await mira.mouse.move(q.x + q.width / 2, q.y + q.height * 0.3), await mira.mouse.down(), await mira.mouse.move(q.x + q.width / 2, q.y + q.height - 4, { steps: 8 }), await mira.mouse.up();
    assert.equal(await value(bar), 0);
    await until(async () => (await value(same)) === 0, "the other one sees it move");
    // And it is so in the song.
    await t.host.locator(".workspaces").getByRole("button", { name: "Code" }).click();
    await until(async () => (await t.host.locator(".lane input[type=range]").evaluateAll((all) => all.some((e) => +e.value === 0))), "it is down in the mixer");
    await t.done();
  },
  async voice() {
    const t = await gathered(), mira = await t.guest("Mira", hum([[60, 24]], { bpm: 120 }));
    await mira.locator(".part", { hasText: "Your voice" }).click();
    const mic = mira.locator(".mic"), q = await mic.boundingBox();
    assert.ok((await mira.locator(".pads.off").count()) === 1, "there is nothing to play yet");
    await mira.mouse.move(q.x + 50, q.y + 30), await mira.mouse.down(), await mira.getByText("I am listening").waitFor(), await pause(1500), await mira.mouse.up();
    await mira.getByText("Hold to sing something else").waitFor();
    assert.deepEqual(await mira.evaluate(() => [window.mic.on, window.mic.held[0].readyState]), [0, "ended"], "the microphone is off again");
    await t.host.evaluate(() => (window.told = []));
    const pad = await mira.locator("[data-pad='7']").boundingBox();
    await mira.mouse.move(pad.x + 20, pad.y + 20), await mira.mouse.down(), assert.ok((await t.loudest(900)) > -45, "the voice is heard"), await mira.mouse.up();
    const [, long, fast] = (await t.host.evaluate(() => window.told)).find(([, d]) => d > 0.8);
    assert.ok(long < 2.2 && fast > 1.4, "higher on a higher pad: " + fast);
    await t.done();
  },
  async away() {
    const t = await gathered(), mira = await t.guest("Mira");
    await mira.locator(".part", { hasText: "Hit them" }).first().click();
    // The page with the song is loaded anew, and opens the same room.
    await t.host.reload(), await t.host.locator(".lane").first().waitFor(), await mira.getByText("away for a moment").waitFor();
    await t.host.getByTitle("Play together").click(), await t.host.getByRole("button", { name: "Open a room" }).click();
    await until(async () => (await t.side.locator(".code").textContent().catch(() => "")).replace(" ", "") === t.code, "the same letters");
    await until(async () => !(await mira.getByText("away for a moment").count()), "and everybody is still there"), await t.side.getByText("One is here").waitFor();
    await t.side.getByRole("button", { name: "Close the room" }).click(), await mira.getByText("Thank you for the music").waitFor();
    // Six letters that lead nowhere.
    await mira.getByLabel("The code").fill("zzzzzz"), await mira.getByRole("button", { name: "Come in" }).click(), await mira.getByText("There is no such room").waitFor();
    assert.ok(await mira.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "it fits on a telephone");
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await browser?.close();
assert.deepEqual(failures, []);
console.log("Play together works in " + (wk ? "WebKit" : "Chrome"));
