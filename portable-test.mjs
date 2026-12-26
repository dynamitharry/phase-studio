// Portables in a real browser: played by hand, kept and handed on, on a panel and in Player.
// Parts can be named, so that they can run beside each other: play shelf panel fold
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
const wk = process.argv.includes("--webkit"),
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  part = async (name, run) => (!asked.length || asked.includes(name)) && (await run(), console.log("ok", name));
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
/** Listens to what goes to the speakers: how strong, and how bright. */
const ears = () => {
  const plain = AudioNode.prototype.connect, by = new Map();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      if (!by.get(this.context)) by.set(this.context, new AnalyserNode(this.context, { fftSize: 4096 }));
      plain.call(this, by.get(this.context));
    }
    return plain.call(this, to, ...rest);
  };
  window.listen = async (ms) => {
    const data = new Float32Array(4096);
    let sum = 0, edge = 0, n = 0;
    for (const end = performance.now() + ms; performance.now() < end; n++) {
      for (const a of by.values()) (a.getFloatTimeDomainData(data), data.forEach((v, i) => ((sum += v * v), i && (edge += (v - data[i - 1]) ** 2))));
      await new Promise((r) => setTimeout(r, 50));
    }
    return { loud: Math.sqrt(sum / n / 4096), bright: Math.sqrt(edge / (sum || 1)) };
  };
};
const until = async (what, says, ms = 7000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } };
async function fresh(size, context) {
  context ??= await b.newContext({ viewport: size ?? { width: 1280, height: 840 }, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.addInitScript(ears);
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  return page;
}
const begin = async (page) => { await page.locator("button", { hasText: "Start with one synth" }).click(); await page.locator('[data-module="mixer"]').waitFor({ state: "attached" }); await page.waitForTimeout(400); },
  shelf = (page) => page.getByRole("button", { name: "Portables", exact: true }).click(),
  item = (page, name) => page.locator("aside .item", { hasText: name }),
  lit = (page) => page.locator(".key.lit, .pad.lit").count(),
  on = (page) => page.locator(".lamp.on").count(),
  hear = (page, ms = 500) => page.evaluate((ms) => listen(ms), ms),
  back = (page) => page.locator(".view .back").click();
async function touch(page, note, id, type) {
  await page.evaluate(([note, id, type]) => {
    const k = document.querySelector(`[data-note="${note}"]`).getBoundingClientRect();
    document.querySelector(".board-keys").dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: k.x + k.width / 2, clientY: k.y + k.height * 0.7, bubbles: true, cancelable: true, buttons: 1 }));
  }, [note, id, type]);
}

try {
  await part("play", async () => {
    const page = await fresh();
    await begin(page);
    // On the shelf it can be tried before it is in the patch.
    await shelf(page);
    await item(page, "Fog Horn").click();
    assert.ok((await hear(page, 300)).loud < 1e-4, "Silent until somebody plays");
    await page.keyboard.down("d"), await page.keyboard.down("g");
    await until(async () => (await lit(page)) === 2, "Two keys are held");
    await page.waitForTimeout(700);
    assert.ok((await hear(page)).loud > 0.002, "It is heard before it is in the patch");
    await page.keyboard.up("d"), await page.keyboard.up("g");
    await until(async () => (await lit(page)) === 0, "And let go");
    await item(page, "Kettle").click();
    await page.getByRole("button", { name: "Put in this patch" }).click();
    await page.getByRole("button", { name: "To the panel" }).waitFor();
    await page.waitForTimeout(600);
    // Three fingers, let go in another order.
    for (const [i, n] of [50, 53, 57].entries()) await touch(page, n, i + 11, "pointerdown");
    await until(async () => (await lit(page)) === 3, "Three fingers");
    await touch(page, 53, 12, "pointerup");
    await until(async () => (await lit(page)) === 2, "One is let go and two stay");
    await touch(page, 55, 13, "pointermove");
    await until(async () => (await page.locator('[data-note="55"].lit').count()) === 1 && (await lit(page)) === 2, "A finger slides to the next key");
    await touch(page, 50, 11, "pointercancel"), await touch(page, 55, 13, "pointerup");
    await until(async () => (await lit(page)) === 0, "All let go");
    await until(async () => (await hear(page, 250)).loud < 1e-3, "And silent");
    // A knob is heard, by hand and in the code.
    const bite = page.locator(".view .dial[aria-label=bite]"), bright = async () => { await page.keyboard.down("a"); await page.waitForTimeout(120); const h = await hear(page, 500); await page.keyboard.up("a"); await page.waitForTimeout(300); return h.bright; };
    const dull = await bright(), was = +(await bite.getAttribute("aria-valuenow")), box = await bite.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20), await page.mouse.down(), await page.mouse.move(box.x + 20, box.y - 150, { steps: 6 }), await page.mouse.up();
    await until(async () => +(await bite.getAttribute("aria-valuenow")) > was + 40, "The knob is turned");
    await page.waitForTimeout(500);
    const open = await bright();
    assert.ok(open > dull * 1.15, `Bite opens it: ${dull} ${open}`);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await until(async () => +(await bite.getAttribute("aria-valuenow")) === was, "One step back is the whole turn");
    // Hold keeps a key until it is pressed again.
    await page.getByRole("button", { name: "Hold keys" }).click();
    await touch(page, 50, 21, "pointerdown"), await touch(page, 50, 21, "pointerup");
    await until(async () => (await lit(page)) === 1, "It stays down");
    await touch(page, 50, 22, "pointerdown"), await touch(page, 50, 22, "pointerup");
    await until(async () => (await lit(page)) === 0, "Until it is pressed again");
    await touch(page, 50, 23, "pointerdown"), await touch(page, 50, 23, "pointerup");
    await until(async () => (await lit(page)) === 1, "Once more");
    await page.getByRole("button", { name: "Silence" }).click();
    await until(async () => (await lit(page)) === 0, "Silence means all");
    await touch(page, 50, 24, "pointerdown"), await touch(page, 50, 24, "pointerup");
    await until(async () => (await lit(page)) === 1, "And the same key plays again at once");
    await page.getByRole("button", { name: "Hold keys" }).click();
    await until(async () => (await lit(page)) === 0, "Without hold nothing is held");
    // Steps: tap, and write by playing.
    const many = await on(page);
    await page.getByRole("button", { name: "Step 3", exact: true }).click();
    await until(async () => (await on(page)) === many + 1, "A step is added");
    await page.getByRole("button", { name: "Write steps" }).click();
    for (const k of ["a", "d", "g"]) await page.keyboard.press(k);
    await page.getByRole("button", { name: "Leave this step empty" }).click();
    assert.equal(await page.locator(".lamp").nth(3).getAttribute("aria-pressed"), "false", "The fourth is a rest");
    assert.equal(await page.locator(".lamp.next").getAttribute("aria-label"), "Step 5");
    await page.getByRole("button", { name: "Write steps" }).click();
    await page.locator(".transport .play").click();
    await page.locator(".lamp.now").waitFor();
    const first = await page.locator(".lamp.now").getAttribute("aria-label");
    await until(async () => (await page.locator(".lamp.now").getAttribute("aria-label").catch(() => first)) !== first, "The light goes along");
    assert.ok((await hear(page, 900)).loud > 0.003, "The steps are heard");
    await page.keyboard.press("Escape");
    await page.locator(".portable").waitFor();
    // Nothing moves on, and it is a project like any other.
    await page.waitForTimeout(1200), await page.reload();
    await page.locator(".lane").nth(1).waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator(".portable .title").dblclick();
    assert.equal(await page.getByLabel("Name of the portable").inputValue(), "Kettle");
    assert.equal(await page.locator(".lamp").nth(3).getAttribute("aria-pressed"), "false");
    await page.context().close();
  });
  await part("shelf", async () => {
    const page = await fresh();
    await begin(page);
    // Any instrument can be put in a case.
    await page.locator('[data-module="synth"] .title').click();
    await page.getByRole("button", { name: "Portable", exact: true }).click();
    const name = page.getByLabel("Name of the portable");
    await name.fill("Wasp"), await name.press("Enter");
    await page.getByRole("button", { name: "Sand" }).click(), await page.getByRole("button", { name: "Crab" }).click();
    await page.locator(".bench button", { hasText: "Knobs" }).click();
    await page.locator(".choose button", { hasText: "octave" }).click();
    const knobs = await page.locator(".dial").count();
    await page.getByRole("button", { name: "Put on the shelf" }).click();
    await item(page, "Wasp").nth(1).waitFor();
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a file" }).click()]);
    assert.equal(d.suggestedFilename(), "Wasp.portable.json");
    const file = await readFile(await d.path(), "utf8");
    await back(page);
    // Another project in the same browser: it is there, and a copy is a copy.
    await page.getByTitle("Surprise me with a new patch").click();
    await shelf(page), await item(page, "Wasp").click();
    assert.equal(await page.locator(".dial").count(), knobs);
    assert.equal(await page.locator(".is-sand").count(), 1);
    await page.getByRole("button", { name: "Put in this patch" }).click();
    await name.fill("Hornet"), await name.press("Enter");
    assert.equal(await page.locator(".own .item").innerText(), "Wasp", "The shelf is as it was");
    await page.getByRole("button", { name: "Update shelf" }).click();
    await until(async () => (await page.locator(".own .item").innerText()) === "Hornet", "Until somebody says so");
    await page.getByRole("button", { name: "Keep as new" }).click();
    await until(async () => (await page.locator(".own .item").count()) === 2, "Or keeps both");
    await page.locator(".own .gone").first().click();
    await page.getByRole("button", { name: "Take away" }).click();
    await until(async () => (await page.locator(".own .item").count()) === 1, "And one is taken away");
    await page.context().close();
    // Another browser, from the file.
    const far = await fresh();
    await begin(far), await shelf(far);
    const open = async (text) => { const [c] = await Promise.all([far.waitForEvent("filechooser"), far.getByRole("button", { name: "Open a file" }).click()]); await c.setFiles({ name: "x.portable.json", mimeType: "application/json", buffer: Buffer.from(text) }); };
    await open("{}");
    await far.getByText("This is not a portable from Phase").waitFor();
    await open(file);
    await until(async () => (await far.getByLabel("Name of the portable").inputValue()) === "Wasp", "It comes out of the file");
    // Code from somebody else does not run before a yes.
    const sly = JSON.parse(file), v = sly.patch.nodes.find((n) => n.type === "synth"), g = sly.patch.groups[0];
    sly.name = g.name = "Sly", sly.id = "sly";
    sly.patch.nodes.push({ id: "bad", type: "code", x: 0, y: 0, values: { code: 'note((window.ran = 1, "c"))' } }), g.members.push("bad"), sly.patch.cables.push({ from: "bad", to: v.id, port: "in" });
    await open(JSON.stringify(sly));
    await far.getByText("has code of its own").waitFor();
    assert.match(await far.locator("dialog[open]").innerText(), /window\.ran/);
    await far.keyboard.press("Escape");
    await far.waitForTimeout(300);
    assert.equal(await far.getByLabel("Name of the portable").inputValue(), "Wasp");
    assert.equal(await far.evaluate(() => window.ran), undefined);
    await far.context().close();
  });
  await part("panel", async () => {
    const page = await fresh();
    await begin(page), await shelf(page);
    await item(page, "Kettle").click();
    await page.getByRole("button", { name: "Put in this patch" }).click();
    await page.getByRole("button", { name: "To the panel" }).click();
    await page.getByText("is on the panel").waitFor();
    await page.waitForTimeout(500);
    await page.locator(".workspaces button", { hasText: "Panel" }).click();
    await page.getByRole("button", { name: "Perform" }).click();
    const works = async (page, up) => {
      await page.waitForTimeout(500);
      const bite = page.locator(".dial[aria-label=bite]"), sound = async (id) => { await touch(page, 50, id, "pointerdown"); await until(async () => (await lit(page)) === 1, "A key is held"); await page.waitForTimeout(120); const h = await hear(page, 500); await touch(page, 50, id, "pointerup"); await until(async () => (await lit(page)) === 0, "And let go"); await page.waitForTimeout(300); return h; };
      const one = await sound(31), box = await bite.boundingBox();
      assert.ok(one.loud > 0.002, "It is heard");
      await page.mouse.move(box.x + 14, box.y + 14), await page.mouse.down(), await page.mouse.move(box.x + 14, box.y + (up ? -160 : 190), { steps: 6 }), await page.mouse.up();
      await until(async () => { const v = +(await bite.getAttribute("aria-valuenow")); return up ? v > 70 : v < 20; }, "The knob is turned");
      await page.waitForTimeout(500);
      const two = await sound(32);
      assert.ok(up ? two.bright > one.bright * 1.15 : two.bright < one.bright / 1.15, `The knob is heard by hand: ${one.bright} ${two.bright}`);
    };
    await works(page, true);
    assert.equal(await page.locator(".control.broken").count(), 0);
    // Out into a site of its own.
    await page.getByRole("button", { name: "Hold to edit" }).press("Enter");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByText("Player (.zip)").click();
    await page.getByText("Make the file").click();
    const link = page.locator("a.go");
    await link.waitFor();
    const [d] = await Promise.all([page.waitForEvent("download"), link.click()]), files = unzipSync(new Uint8Array(await readFile(await d.path()))), root = Object.keys(files)[0].split("/")[0];
    await page.context().close();
    const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2" };
    const server = createServer((q, a) => {
      const path = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html", f = files[root + "/" + path];
      f ? a.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f)) : a.writeHead(404).end();
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    try {
      const context = await b.newContext({ viewport: { width: 1112, height: 790 }, hasTouch: true }), p = await context.newPage();
      p.setDefaultTimeout(12000), p.on("pageerror", (e) => failures.push("player: " + e.message));
      await p.addInitScript(ears), await p.goto(`http://127.0.0.1:${server.address().port}/`);
      await p.locator(".enter").click();
      await until(async () => (await p.locator("main").getAttribute("data-status")) === "Playing", "It plays", 12000);
      await p.locator(".lamp.now").waitFor();
      await p.getByRole("button", { name: "Stop", exact: true }).click();
      // It went along as it stood, so here it is turned down again.
      await works(p, false);
      await context.close();
    } finally {
      server.close();
    }
  });
  await part("fold", async () => {
    // Small screens: everything is inside, and nothing lies on anything else.
    for (const size of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }, { width: 1024, height: 600 }]) {
      const page = await fresh(size);
      await begin(page), await shelf(page);
      for (const name of ["Dune", "Knock"]) {
        await item(page, name).click();
        await page.waitForTimeout(250);
        const [room, shell] = [await page.locator(".spot").boundingBox(), await page.locator(".shell").boundingBox()];
        assert.ok(shell.x >= room.x && shell.y >= room.y && shell.x + shell.width <= room.x + room.width && shell.y + shell.height <= room.y + room.height, `${name} fits ${size.width}`);
        const key = await page.locator(".key:not(.dark), .pad").first().boundingBox();
        assert.ok(key.width >= 24, `${name} has keys for fingers at ${size.width}: ${key.width}`);
      }
      const tools = await page.locator(".view header").evaluate((h) => h.scrollWidth - h.clientWidth);
      assert.ok(tools <= 1, `The tools fit ${size.width}: ${tools}`);
      await page.context().close();
    }
  });
  assert.deepEqual(failures, []);
  console.log("PASS portables" + (wk ? " in WebKit" : ""));
} finally {
  await b.close();
}
