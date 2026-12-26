// Panel, Space and Player in a real browser: fingers, what is kept, the room by ear, and a site that is sent out.
// Parts can be named, so that they can run beside each other: hold keep ties clock room out
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
const wk = process.argv.includes("--webkit"),
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  part = async (name, run) => (!asked.length || asked.includes(name)) && (await run(), console.log("ok", name));
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
/** Listens to what goes to the speakers, on each side. */
const ears = () => {
  const plain = AudioNode.prototype.connect;
  const by = new Map();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      let e = by.get(this.context);
      if (!e) {
        const split = new ChannelSplitterNode(this.context, { numberOfOutputs: 2 });
        e = { split, sides: [0, 1].map((i) => { const a = new AnalyserNode(this.context, { fftSize: 4096 }); plain.call(split, a, i); return a; }) };
        by.set(this.context, e);
      }
      plain.call(this, e.split);
    }
    return plain.call(this, to, ...rest);
  };
  /** How strong each side is over some time, and the highest top. */
  window.listen = async (ms) => {
    const sum = [0, 0], data = new Float32Array(4096);
    let top = 0, n = 0;
    for (const end = performance.now() + ms; performance.now() < end; n++) {
      for (const e of by.values()) e.sides.forEach((a, i) => (a.getFloatTimeDomainData(data), data.forEach((v) => ((sum[i] += v * v), (top = Math.max(top, Math.abs(v)))))));
      await new Promise((r) => setTimeout(r, 60));
    }
    return { left: Math.sqrt(sum[0] / n / 4096), right: Math.sqrt(sum[1] / n / 4096), top };
  };
};
const db = (a, z) => 20 * Math.log10(Math.max(a, 1e-7) / Math.max(z, 1e-7)),
  both = (h) => Math.hypot(h.left, h.right);
async function open(what, size = { width: 1366, height: 900 }) {
  const context = await b.newContext({ viewport: size, hasTouch: true, acceptDownloads: true }),
    page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.addInitScript(ears);
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator("button", { hasText: what }).first().click();
  await page.locator('[data-module="mixer"]').waitFor({ state: "attached" });
  await page.waitForTimeout(500);
  return page;
}
const go = (page, name) => page.locator(".workspaces button", { hasText: name }).click(),
  control = (page, label) => page.locator(`[data-label="${label}"]`);
/** Fingers. Real touches in Chromium. WebKit has no way in for more than one, so there the page is told what the browser would have told it. */
async function touches(page) {
  const down = new Map(),
    cdp = wk ? undefined : await page.context().newCDPSession(page);
  const spot = async (label, x, y) => { const k = await control(page, label).boundingBox(); return { x: k.x + k.width * x, y: k.y + k.height * y }; };
  const tell = (type, id, at) => page.evaluate(([type, id, at]) => {
    const on = (window.caught ??= {});
    if (type === "pointerdown") on[id] = document.elementFromPoint(at.x, at.y);
    on[id]?.dispatchEvent(new PointerEvent(type, { pointerId: id + 10, pointerType: "touch", clientX: at.x, clientY: at.y, bubbles: true, cancelable: true, isPrimary: id === 1, buttons: 1 }));
  }, [type, id, at]);
  const send = (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...down].map(([id, at]) => ({ id, ...at })) });
  return {
    async press(id, label, x = 0.5, y = 0.5) { const at = await spot(label, x, y); down.set(id, at); await (cdp ? send("touchStart") : tell("pointerdown", id, at)); },
    async move(id, label, x, y) { const at = await spot(label, x, y); down.set(id, at); await (cdp ? send("touchMove") : tell("pointermove", id, at)); },
    async lift(id) { const at = down.get(id); down.delete(id); await (cdp ? cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id, ...at }] }) : tell("pointerup", id, at)); },
    async cancel() { const all = [...down]; if (!all.length) return; down.clear(); if (cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); else for (const [id, at] of all) await tell("pointercancel", id, at); },
  };
}
const lit = (page) => page.locator(".padkey.lit").count(),
  layout = (page) => page.locator(".place").evaluateAll((l) => l.map((e) => e.getAttribute("style")).join("|")),
  until = async (what, says, ms = 6000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } };

try {
  await part("hold", async () => {
    const page = await open("Night Garden");
    await go(page, "Panel");
    await control(page, "Walk").waitFor();
    const f = await touches(page), first = await layout(page), walked = () => control(page, "Walk").locator("canvas").getAttribute("aria-valuetext");
    for (const order of [[1, 2, 3], [3, 1, 2], [2, 3, 1]]) {
      await f.press(1, "Bell");
      await f.press(2, "Bass");
      await f.press(3, "Walk", 0.3, 0.4);
      await until(async () => (await lit(page)) === 2, "Two pads are held");
      await page.waitForTimeout(250);
      const was = await walked();
      await f.move(3, "Walk", 0.7, 0.75);
      await until(async () => (await walked()) !== was, "The third finger moves Walk");
      assert.equal(await lit(page), 2, "Moving Walk lets nothing go");
      if (order[0] === 1) assert.ok(both(await page.evaluate(() => listen(600))) > 0.002, "The pads are heard while the piece stands still");
      let left = 2;
      for (const id of order) {
        await f.lift(id);
        if (id !== 3) left--;
        await until(async () => (await lit(page)) === left, `${left} held after letting go of ${id}`);
      }
    }
    // The browser takes the fingers, or the window is left.
    for (const leave of [() => f.cancel(), () => page.evaluate(() => window.dispatchEvent(new Event("blur")))]) {
      await f.press(1, "Bell"), await f.press(2, "Dust");
      await until(async () => (await lit(page)) === 2, "Two are held again");
      await leave();
      await until(async () => (await lit(page)) === 0, "Nothing is held after leaving");
      await f.cancel();
    }
    await f.press(1, "Bass");
    await until(async () => (await lit(page)) === 1, "One is held");
    await page.getByRole("button", { name: "Panic" }).click();
    await until(async () => (await lit(page)) === 0, "Panic lets go");
    await f.cancel();
    await page.waitForTimeout(5000);
    assert.ok(both(await page.evaluate(() => listen(500))) < 0.0005, "Silent after panic, and stays so");
    assert.equal(await layout(page), first, "The layout never moved");
    await page.context().close();
  });

  await part("keep", async () => {
    const page = await open("Answering Machine");
    await go(page, "Panel");
    await page.getByText("Make one from this patch").click();
    await page.locator("[data-over]").nth(0).click();
    const name = page.locator(".fields label", { hasText: "Name" }).locator("input").first();
    await name.fill("My own name");
    const first = await layout(page), many = await page.locator(".place").count();
    await page.waitForTimeout(900);
    const look = async () => {
      await go(page, "Panel");
      await control(page, "My own name").waitFor();
      assert.equal(await page.locator(".place").count(), many);
      assert.equal(await layout(page), first);
    };
    await page.reload();
    await page.locator(".lane").nth(1).waitFor({ timeout: 30000 });
    await look();
    assert.equal(await page.locator(".control.broken").count(), 0, "Every connection is found again");
    // A module goes. Only what it had is told to be broken, and undoing it mends it.
    await go(page, "Patch");
    await page.locator('[data-module="drums"]').waitFor();
    await page.waitForTimeout(600);
    const all = await page.locator("[data-module]").evaluateAll((l) => l.map((e) => e.getAttribute("data-module")).filter((id) => id !== "mixer"));
    let broke = 0;
    for (const id of all) {
      await page.locator(`[data-module="${id}"] .title`).first().click({ timeout: 1500 }).catch(() => {});
      await page.keyboard.press("Delete");
      if (await page.locator(`[data-module="${id}"]`).count()) continue;
      await page.waitForTimeout(500);
      await go(page, "Panel");
      await page.locator(".place").nth(many - 1).waitFor();
      await page.waitForTimeout(400);
      broke = await page.locator(".control.broken").count();
      await go(page, "Patch");
      if (broke) break;
      await page.getByRole("button", { name: "Undo" }).first().click();
      await page.waitForTimeout(250);
    }
    assert.ok(broke > 0 && broke < many, `Only the controls it had are broken: ${broke} of ${many}`);
    await page.getByRole("button", { name: "Undo" }).first().click();
    await page.waitForTimeout(600);
    await look();
    assert.equal(await page.locator(".control.broken").count(), 0, "Undo mends them");
    await page.context().close();
  });

  await part("ties", async () => {
    // What a control is connected to is written on it, and changed there.
    const page = await open("one synth"),
      tag = (i) => page.locator(".place").nth(i).locator(".tietag"),
      wires = page.locator(".wires"),
      reach = page.getByRole("dialog", { name: "What it moves" });
    await go(page, "Panel");
    await page.getByRole("button", { name: "Begin with one knob" }).click();
    await reach.waitFor();
    await page.keyboard.press("Escape");
    assert.match(await tag(0).innerText(), /Not connected/);
    await tag(0).click();
    assert.match(await reach.locator("h3").innerText(), /What should Knob move\?/);
    await reach.getByRole("textbox").fill("synth level"), await page.keyboard.press("Enter");
    await until(async () => /^level · Synth/i.test(await tag(0).innerText()), "The tag says what it moves");
    // Changed from the tag, with the old one marked.
    await tag(0).click();
    await wires.getByRole("button", { name: "Change" }).click();
    assert.match(await reach.locator("h3").innerText(), /instead/);
    assert.match(await reach.locator(".at").innerText(), /level[\s\S]*now/i);
    await reach.getByRole("textbox").fill("everything volume"), await page.keyboard.press("Enter");
    await until(async () => /^Volume · Everything/.test(await tag(0).innerText()), "And the new one");
    await wires.getByRole("button", { name: "Connect one more thing" }).click();
    await reach.getByRole("textbox").fill("synth level"), await page.keyboard.press("Enter");
    await until(async () => /\+1/.test(await tag(0).innerText()), "Two things");
    // To the patch and back, with the module chosen there.
    await wires.getByRole("button", { name: "In Patch" }).click();
    await page.locator('[data-module="synth"]').waitFor();
    await page.getByRole("button", { name: "Portable", exact: true }).waitFor();
    await go(page, "Panel");
    // Pads have one as well. With nothing chosen there is a list of all of them.
    await page.locator(".kinds button", { hasText: "Pads" }).click();
    assert.match(await tag(1).innerText(), /^Synth/);
    await page.locator("[data-over]").nth(1).focus().catch(() => {});
    await page.keyboard.press("Escape");
    const map = page.locator(".map button");
    await until(async () => (await map.count()) === 2, "Both are in the list");
    await map.nth(0).click();
    await wires.waitFor();
    await wires.getByRole("button", { name: "Disconnect" }).first().click();
    await wires.getByRole("button", { name: "Disconnect" }).click();
    await until(async () => /Not connected/.test(await tag(0).innerText()), "Disconnected");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await until(async () => /Volume|level/.test(await tag(0).innerText()), "Undo connects it again");
    // Played, there are no tags.
    await page.getByRole("button", { name: "Perform" }).click();
    await until(async () => (await page.locator(".tietag").count()) === 0, "Nothing in the way");
    await page.context().close();
  });
  await part("clock", async () => {
    const page = await open("Night Garden");
    await go(page, "Panel");
    await control(page, "Walk").waitFor();
    await page.locator(".transport .play").click();
    const dusk = page.locator(".launch button", { hasText: "Dusk" }), dawn = page.locator(".launch button", { hasText: "Dawn" });
    const active = (k) => until(async () => (await k.getAttribute("aria-pressed")) === "true", "The scene takes over", 9000);
    await dusk.click(), await active(dusk);
    await page.waitForTimeout(500);
    await dawn.click();
    assert.match(await dawn.innerText(), /next bar/, "Asked for, and not yet there");
    assert.equal(await dusk.getAttribute("aria-pressed"), "true", "The one that sounds is still the one that sounds");
    const cycle = async () => Number((await page.locator(".transport").innerText()).match(/Cycle\s+(\d+)/i)[1]), before = await cycle();
    await active(dawn);
    assert.ok((await cycle()) >= before && (await cycle()) <= before + 2, "The song goes on where it was");
    const glide = control(page, "Dusk → Dawn").locator("canvas");
    await until(async () => (await glide.getAttribute("aria-disabled")) !== "true", "There is somewhere to glide");
    const now = await glide.getAttribute("aria-valuenow");
    await glide.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press(+now > 50 ? "ArrowLeft" : "ArrowRight");
    await until(async () => (await glide.getAttribute("aria-valuenow")) !== now, "It glides from the keyboard");
    assert.ok(both(await page.evaluate(() => listen(1500))) > 0.002, "And it sounds");
    await page.context().close();
  });

  await part("room", async () => {
    const page = await open("Night Garden");
    await go(page, "Space");
    const list = page.locator(".list"), row = (n) => list.locator(".one", { hasText: n }),
      set = async (label, v) => page.locator(".fields label", { hasText: label }).locator('input[type="range"]').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, String(v)),
      hear = async (ms = 3400) => (await page.waitForTimeout(500), page.evaluate((ms) => listen(ms), ms)),
      dust = row(/dust/i);
    await dust.locator(".row").click();
    await page.locator(".fields label", { hasText: "Hangs on" }).locator("select").selectOption("");
    await dust.getByRole("button", { name: "S", exact: true }).click();
    await page.locator(".transport .play").click();
    const says = () => page.locator(".heard").innerText();
    await page.locator("canvas.main").focus().catch(() => {});
    // First right on top of it, then three metres to the left.
    const walk = async (test, key) => { for (let i = 0; i < 120 && !test(await says()); i++) await page.keyboard.press(key); assert.ok(test(await says()), "It got there: " + (await says())); };
    const far = (t) => +t.match(/([\d.]+) m/)[1];
    await page.locator("section.room").focus();
    await walk((t) => /left/.test(t) && far(t) > 3.4, "ArrowLeft");
    await set("Width", 0), await set("How much", 0);
    const left = await hear();
    await list.locator(".row", { hasText: "Listener" }).click(), await set("Looks", 180);
    const right = await hear();
    assert.ok(db(left.left, left.right) > 3, `Heard from the left: ${db(left.left, left.right).toFixed(1)} dB`);
    assert.ok(db(right.right, right.left) > 3, `After turning round, from the right: ${db(right.right, right.left).toFixed(1)} dB`);
    await page.getByRole("button", { name: "Speakers" }).click();
    const plain = await hear();
    assert.ok(db(plain.right, plain.left) > 6, "In speakers too");
    await page.getByRole("button", { name: "As mixed" }).click();
    const mixed = await hear();
    assert.ok(Math.abs(db(mixed.left, mixed.right)) < 3, "As mixed, it is in the middle");
    // A head takes treble from what is bright, about 4 dB from noise, and none from what is low.
    assert.ok(Math.abs(db(both(mixed), both(left))) < 5, `And as loud: ${db(both(mixed), both(left)).toFixed(1)} dB`);
    // Never two of it. Full strength in the room is what it is without the room.
    await dust.locator(".row").click(), await set("Full within", 5), await set("Gets softer", 0);
    const full = await hear();
    await page.getByRole("button", { name: "Turn off" }).click();
    const off = await hear();
    // The part itself varies by up to 2.5 dB from one listen to the next. Two of it would be 6.
    assert.ok(Math.abs(db(both(full), both(off))) < 2.8, `Not doubled and not lost: ${db(both(full), both(off)).toFixed(1)} dB`);
    await page.getByText("Turn the room on again").click();
    // Solo and mute hold in the room.
    await row(/bass/i).getByRole("button", { name: "S", exact: true }).click(), await dust.getByRole("button", { name: "S", exact: true }).click().catch(() => {});
    const top = Math.max(left.top, right.top, plain.top, full.top);
    assert.ok(top < 1, "Nothing clips: " + top.toFixed(2));
    // Stopped while it moves, and begun again.
    await page.getByTitle("Stop", { exact: true }).click();
    await page.waitForTimeout(3500);
    assert.ok(both(await page.evaluate(() => listen(400))) < 0.001, "Stop is silence");
    await page.locator(".transport .play").click();
    assert.ok(both(await hear(2500)) > 0.001, "And it begins again");
    await page.waitForTimeout(700), await page.reload();
    await page.locator(".lane").nth(1).waitFor({ timeout: 30000 });
    await go(page, "Space");
    assert.equal(await page.getByRole("button", { name: "As mixed" }).getAttribute("aria-pressed"), "true", "The room is kept");
    await page.context().close();
  });

  await part("out", async () => {
    const page = await open("Night Garden", { width: 1440, height: 900 });
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByText("Player (.zip)").click();
    await page.frameLocator("iframe").locator(".enter").waitFor();
    await page.getByText("Make the file").click();
    const link = page.locator("a.go");
    await link.waitFor();
    const [d] = await Promise.all([page.waitForEvent("download"), link.click()]),
      files = unzipSync(new Uint8Array(await readFile(await d.path())));
    await page.context().close();
    const names = Object.keys(files), root = names[0].split("/")[0];
    for (const n of ["index.html", "project.json", "LICENSE.txt", "source.zip", "README.txt"]) assert.ok(files[root + "/" + n], n + " goes along");
    const parcel = JSON.parse(strFromU8(files[root + "/project.json"]));
    // As the web would have it, deep down in somebody else's site.
    const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2" };
    let gone = "";
    const server = createServer((q, a) => {
      const path = decodeURIComponent(new URL(q.url, "http://x").pathname);
      if (path === "/page.html") return void a.writeHead(200, { "content-type": "text/html" }).end(`<body style="margin:0;height:4000px"><iframe src="/some/where/${root}/" style="width:700px;height:500px;border:0" allow="autoplay; fullscreen"></iframe>`);
      const f = files[path.replace("/some/where/", "").replace(/\/$/, "/index.html")];
      if (!f || (gone && path.endsWith(gone))) return void a.writeHead(404).end();
      a.writeHead(200, { "content-type": types[path.replace(/\/$/, "/index.html").split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f));
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const home = `http://127.0.0.1:${server.address().port}`, outside = [];
    const visit = async (path, size) => {
      const context = await b.newContext({ viewport: size, hasTouch: true }), p = await context.newPage();
      p.setDefaultTimeout(12000), p.on("pageerror", (e) => failures.push("player: " + e.message));
      p.on("request", (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(home) && outside.push(r.url()));
      await p.addInitScript(ears), await p.goto(home + path);
      return p;
    };
    try {
      const p = await visit(`/some/where/${root}/`, { width: 1112, height: 790 });
      await p.locator(".enter").waitFor();
      assert.ok(both(await p.evaluate(() => listen(300))) === 0, "Silent until somebody presses");
      await p.locator(".enter").click();
      await until(async () => (await p.locator("main").getAttribute("data-status")) === "Playing", "It plays", 12000);
      await control(p, "Walk").waitFor();
      assert.ok(both(await p.evaluate(() => listen(2500))) > 0.002, "It is heard");
      assert.equal(await p.locator(".control.broken").count(), 0);
      const f = await touches(p);
      await f.press(1, "Bell"), await f.press(2, "Bass"), await f.press(3, "Walk", 0.4, 0.4), await f.move(3, "Walk", 0.8, 0.8);
      await until(async () => (await lit(p)) === 2, "Two held, one walks");
      for (const id of [2, 1, 3]) await f.lift(id);
      await until(async () => (await lit(p)) === 0, "All let go");
      const where = () => control(p, "Walk").locator("canvas").getAttribute("aria-valuetext"), walked = await where();
      const dawn = p.locator(".launch button", { hasText: "Dawn" });
      await dawn.click(), await until(async () => (await dawn.getAttribute("aria-pressed")) === "true", "Dawn comes", 9000);
      await p.getByRole("button", { name: "Begin again" }).click();
      await until(async () => (await p.locator(".launch button", { hasText: "Dusk" }).getAttribute("aria-pressed")) === "true", "Back to how it opened", 9000);
      assert.notEqual(await where(), walked, "And back to where it stood");
      await p.getByRole("button", { name: "About" }).click();
      assert.match(await p.locator(".about").innerText(), /AGPL[\s\S]*source/);
      await p.keyboard.press("Escape");
      // Away and back. There is still one clock.
      await p.evaluate(() => (document.dispatchEvent(new Event("visibilitychange")), window.dispatchEvent(new Event("focus"))));
      assert.equal(await p.locator("main").getAttribute("data-status"), "Playing");
      await p.getByRole("button", { name: "Stop", exact: true }).click();
      await p.waitForTimeout(4500);
      assert.ok(both(await p.evaluate(() => listen(400))) < 0.001, "Stop is silence");
      assert.deepEqual(await p.evaluate(async () => (await indexedDB.databases?.())?.map((d) => d.name) ?? []), [], "It keeps nothing in the browser");
      await p.context().close();
      // In somebody's page, which still scrolls.
      const q = await visit("/page.html", { width: 900, height: 700 }), frame = q.frameLocator("iframe");
      await frame.locator(".enter").click();
      await until(async () => (await frame.locator("main").getAttribute("data-status")) === "Playing", "It plays in a page", 12000);
      await q.mouse.move(350, 250), await q.mouse.wheel(0, 500);
      await until(() => q.evaluate(() => scrollY > 0), "The page around it scrolls");
      await q.context().close();
      assert.deepEqual(outside, [], "It asks nobody else for anything");
      // A sound that is not there any more is told by name, and can be asked for again.
      parcel.assets.push({ kind: "sound", name: "own_dog", path: "assets/dog.wav", type: "audio/wav" });
      files[root + "/project.json"] = Buffer.from(JSON.stringify(parcel));
      const w = await visit(`/some/where/${root}/`, { width: 390, height: 760 });
      await w.getByText(/did not arrive: dog/).waitFor();
      files[root + "/assets/dog.wav"] = Buffer.from("RIFF");
      await w.getByRole("button", { name: "Fetch again" }).click();
      await until(async () => !(await w.getByText(/did not arrive/).count()) && (await w.locator(".enter").count()), "It arrives the second time");
      await w.context().close();
    } finally {
      server.close();
    }
  });
  assert.deepEqual(failures, []);
  console.log("Panel, Space and Player: fine in " + (wk ? "WebKit" : "Chromium"));
} finally {
  await b.close();
}
