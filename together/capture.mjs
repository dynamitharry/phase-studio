// A film of a room: the one with the song and two telephones, at the same time and with the sound
// of the song. Each picture is put where it belongs by the clock, and so is the sound.
// node together/capture.mjs docs/play-together-3.mp4, or docs/shared-world.mp4 --world (with a preview of the build at URL, or at :4173)
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "./local.mjs";
const url = process.env.URL || "http://localhost:4173", to = process.argv[2] ?? "together.mp4", world = process.argv.includes("--world"), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--autoplay-policy=no-user-gesture-required"] }), server = await serve(0), line = "http://localhost:" + server.port;
const page = async (width, height) => {
  const p = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(20000);
  await p.addInitScript((line) => {
    localStorage.setItem("phase-met", "1"), localStorage.setItem("phase-together", line);
    // Everything that goes to the loudspeakers goes to the film as well.
    const connect = AudioNode.prototype.connect, outs = new Map();
    AudioNode.prototype.connect = function (to, ...more) { if (to === this.context.destination && this.context instanceof AudioContext) { const c = this.context, out = outs.get(c) ?? c.createMediaStreamDestination(); outs.set(c, out), connect.call(this, out), (window.sound = out.stream); } return connect.call(this, to, ...more); };
    // Where a finger is.
    addEventListener("pointerdown", (e) => { const d = document.createElement("i"); d.style.cssText = `position:fixed;z-index:9999;pointer-events:none;left:${e.clientX - 18}px;top:${e.clientY - 18}px;width:36px;height:36px;border-radius:50%;background:#fff9;transition:opacity .5s,transform .5s`; document.documentElement.append(d); setTimeout(() => ((d.style.opacity = 0), (d.style.transform = "scale(1.8)")), 60), setTimeout(() => d.remove(), 700); }, true);
  }, line);
  return p;
};
const film = async (p) => { const c = await p.context().newCDPSession(p), all = []; c.on("Page.screencastFrame", (f) => { all.push([f.metadata.timestamp * 1000, f.data]), c.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); }); await c.send("Page.startScreencast", { format: "jpeg", quality: 82, everyNthFrame: 2 }); return all; };

const host = await page(1280, 800);
await host.goto(url), await host.locator(".lane").first().waitFor({ timeout: 30000 }), await host.getByRole("button", { name: "Patch", exact: true }).click(), await host.locator(".gallery button", { hasText: world ? "Gravity Garden" : "Pass It On" }).first().click(), await host.locator('[data-module="mixer"]').waitFor();
await host.getByTitle("Play together").click(), await host.getByRole("button", { name: "Open a room" }).click();
const side = host.locator(".together"); let word = ""; while (!/^[A-Z2-9]{6}$/.test(word)) await pause(100), (word = ((await side.locator(".code").textContent().catch(() => "")) ?? "").replace(" ", ""));
const start = async (people) => {
  const films = []; for (const p of [host, ...people]) films.push(await film(p));
  await host.evaluate(() => { window.bits = [], (window.tape = new MediaRecorder(window.sound, { audioBitsPerSecond: 160000 })), (window.tape.ondataavailable = (e) => window.bits.push(e.data)), (window.tape.onstart = () => (window.began = performance.timeOrigin + performance.now())), window.tape.start(); });
  return films;
};
let guests, films;
/** Notes, variations and what is kept: the third version. */
async function write() {
  const guest = async (name, part) => { const p = await page(390, 780); await p.goto(url + "/join/#" + word), await p.getByLabel("What are you called?").fill(name), await p.getByRole("button", { name: "Come in" }).click(), await p.locator(".part", { has: p.locator("b", { hasText: new RegExp("^" + part + "$") }) }).click(), await p.getByRole("tab", { name: "Sequence" }).click(); return p; };
  const mira = await guest("Mira", "Bass"), otto = await guest("Otto", "Drums"), press = (p, name, exact = false) => p.getByRole("button", { name, exact }).first().click();
  (guests = [mira, otto]), (films = await start(guests));
  await pause(600), await host.locator('.play[title="Play"]').click(), await pause(2600);
  // Mira makes B out of A, and it has less to do. C is B with a pickup in the end.
  await press(mira, "Copy A to B"), await pause(700), await press(mira, "Shape"), await pause(500);
  const fewer = mira.getByRole("slider", { name: "Notes", exact: true }); for (const v of ["-0.2", "-0.35", "-0.5"]) await fewer.fill(v), await pause(350);
  await press(mira, "Use it"), await pause(900), await press(mira, "Copy B to C"), await pause(700), await press(mira, "Shape"), await pause(400), await press(mira, "Pickup"), await pause(900), await press(mira, "Use it"), await pause(500);
  await press(mira, /^Listen to C here/), await pause(2600), await press(mira, "Stop listening here"), await pause(300);
  // It is asked for in the next chorus only, and Otto answers with a fill.
  await mira.getByRole("group", { name: "Sections" }).getByRole("button").nth(1).click(), await press(mira, "Look at C"), await pause(300), await press(mira, "Next Chorus only");
  await mira.getByText(/C plays in Chorus \d, this time only/).waitFor({ timeout: 40000 }), await pause(1800), await press(otto, "Fill", true), await pause(4200);
  // It was good, so the chorus gets it. The one with the song looks at it, listens to how it was, and keeps it.
  await press(mira, /^Give it to Chorus/), await pause(900), await side.locator(".trial").first().evaluate((e) => e.scrollIntoView({ block: "start", behavior: "smooth" })), await side.getByRole("button", { name: "What is different in Bass" }).click(), await pause(1600);
  const as = side.getByRole("button", { name: /^Hear it without Variation C/ }); await as.click(), await pause(2000), await as.click(), await pause(1300), await side.getByRole("button", { name: /^Keep only Variation C/ }).click(), await pause(2400);
}
/** A world that three people play together. */
async function play() {
  const guest = async (name, role) => { const p = await page(390, 780); await p.goto(url + "/join/#" + word), await p.getByLabel("What are you called?").fill(name), await p.getByRole("button", { name: "Come in" }).click(), await p.locator(".part.role", { has: p.locator("b", { hasText: new RegExp("^" + role + "$") }) }).click(), await p.locator(".holds .surface").waitFor(); return p; };
  const ada = await guest("Ada", "Architect"), bo = await guest("Bo", "Gravity"), cy = await guest("Cy", "Life"), stage = host.locator(".worldstage"), press = (name) => stage.getByRole("button", { name, exact: true }).click();
  const finger = async (p, name, list, slow = 90) => { const b = await p.locator(`.surface [aria-label^="${name}"]`).first().boundingBox(), at = ([x, y]) => [b.x + b.width * x, b.y + b.height * (1 - y)]; await p.mouse.move(...at(list[0])), await p.mouse.down(); for (const k of list.slice(1)) await p.mouse.move(...at(k), { steps: 6 }), await pause(slow); await p.mouse.up(); };
  const back = async (p, role) => { await p.getByRole("button", { name: "Choose something else" }).click(), await p.locator(".part.role", { has: p.locator("b", { hasText: new RegExp("^" + role + "$") }) }).click(), await p.locator(".holds .surface").waitFor(); };
  await host.getByRole("button", { name: "Open the stage" }).click(), await stage.locator("canvas").waitFor(), (guests = [ada, bo, cy]), (films = await start(guests));
  await pause(500), await press("Start"), await pause(3500);
  await finger(cy, "Launch", [[0.2, 0.5], [0.6, 0.62]]), await pause(2200);
  await ada.getByRole("button", { name: "String" }).click(), await finger(ada, "Stage", [[0.45, 0.08], [0.47, 0.3], [0.52, 0.6], [0.55, 0.92]]), await pause(3200);
  await finger(bo, "Gravity", [[0.5, 0.5], [0.75, 0.5], [0.95, 0.55], [0.95, 0.3], [0.6, 0.1], [0.2, 0.2], [0.1, 0.5], [0.3, 0.8]], 420), await pause(600);
  await back(cy, "Gardener"), await finger(cy, "Garden", [[0.25, 0.25], [0.25, 0.26], [0.25, 0.27]], 1100), await pause(1200);
  await back(bo, "Pulse"), await finger(bo, "Wave", [[0.5, 0.5], [0.5, 0.52]], 700), await pause(2600);
  await back(cy, "Atmosphere"), await finger(cy, "Air", [[0.5, 0.3], [0.6, 0.6], [0.5, 0.95], [0.3, 0.7]], 700), await pause(600);
  // Why did it ring? And then four bars of it become notes in the patch.
  await stage.locator(".bar button", { hasText: "Room" }).click(), await press("Explain"), await pause(2600), await press("Freeze"), await pause(3000), await press("Go on"), await pause(1200);
  await press("Keep four bars"), await pause(2200), await press("Keep what they made"), await pause(2200), await press("Stage"), await finger(bo, "Wave", [[0.3, 0.6], [0.3, 0.62]], 700), await pause(4200);
}
await (world ? play() : write());
const sound = await host.evaluate(() => new Promise((ok) => { window.tape.onstop = async () => { const b = new Uint8Array(await new Blob(window.bits).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); ok([window.began, btoa(s)]); }; window.tape.stop(); }));
for (const p of [host, ...guests]) await p.context().close();
await server.stop();

// --- put together, as fast as it is played ---------------------------------------------------
const cut = await (await browser.newContext()).newPage(); await cut.goto("about:blank");
await cut.evaluate(([began, sound]) => { const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); Object.assign(window, { bytes, began, sound: bytes(sound).buffer, films: [] }); }, sound);
for (const [i, all] of films.entries()) for (let k = 0; k < all.length; k += 60) await cut.evaluate(([i, list]) => void (window.films[i] ??= []).push(...list), [i, all.slice(k, k + 60)]);
const made = await cut.evaluate(async () => {
  const c = document.createElement("canvas"), g = c.getContext("2d"), places = [[0, 922], ...window.films.slice(1).map((_, i) => [922 + i * 288, 288])]; (c.width = 922 + 288 * (places.length - 1)), (c.height = 576);
  const ctx = new AudioContext(), buffer = await ctx.decodeAudioData(window.sound), out = ctx.createMediaStreamDestination(), source = ctx.createBufferSource(); (source.buffer = buffer), source.connect(out), (g.imageSmoothingQuality = "high");
  const stream = new MediaStream([...c.captureStream(30).getTracks(), ...out.stream.getTracks()]), type = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/webm;codecs=vp9,opus"].find((t) => MediaRecorder.isTypeSupported(t)), tape = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 420000, audioBitsPerSecond: 112000 }), bits = [];
  tape.ondataavailable = (e) => bits.push(e.data);
  const at = places.map(() => -1), shown = [], busy = [];
  g.fillStyle = "#000", g.fillRect(0, 0, c.width, c.height), await ctx.resume(), tape.start(); const start = ctx.currentTime + 0.1; source.start(start);
  await new Promise((done) => { source.onended = done; const draw = () => { const now = window.began + (ctx.currentTime - start) * 1000; window.films.forEach((all, i) => { let k = at[i]; while (k + 1 < all.length && all[k + 1][0] <= now) k++; if (k !== at[i] && !busy[i]) { (at[i] = k), (busy[i] = true), createImageBitmap(new Blob([window.bytes(all[k][1])], { type: "image/jpeg" })).then((b) => ((shown[i] = b), (busy[i] = false))); } if (shown[i]) g.drawImage(shown[i], places[i][0], 0, places[i][1], 576); }); requestAnimationFrame(draw); }; draw(); });
  await new Promise((ok) => ((tape.onstop = ok), tape.stop()));
  const b = new Uint8Array(await new Blob(bits).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return { type, secs: buffer.duration, data: btoa(s) };
});
writeFileSync(to, Buffer.from(made.data, "base64")), console.log(made.type, made.secs.toFixed(1) + " s", (made.data.length * 0.75 / 1e6).toFixed(1) + " MB", films.map((f) => f.length).join("/") + " pictures");
await browser.close();
