// Portables in a real browser: played by hand, kept and handed on, on a panel and in Player.
// Parts can be named, so that they can run beside each other: play cold shelf add quick panel fold
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
const wk = process.argv.includes("--webkit"),
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  part = async (name, run) => (!asked.length || asked.includes(name)) && (await run(), console.log("ok", name));
const launch = (...args) => (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args }));
const b = await launch("--autoplay-policy=no-user-gesture-required");
const url = process.env.URL || "http://localhost:5173",
  failures = [];
/** Listens to what goes to the speakers: how strong, and how bright. */
const ears = () => {
  const plain = AudioNode.prototype.connect, by = (window.heardBy = new Map());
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
async function fresh(size, context, loaded) {
  context ??= await b.newContext({ viewport: size ?? { width: 1280, height: 840 }, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.addInitScript(ears);
  await page.goto(url);
  await loaded?.();
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  return page;
}
const begin = async (page) => { await page.locator("button", { hasText: "Start with one synth" }).click(); await page.locator('[data-module="mixer"]').waitFor({ state: "attached" }); await page.waitForTimeout(400); },
  tray = (page) => page.getByRole("button", { name: "Portables", exact: true }).click(),
  /** The large view, with every portable at the side. */
  shelf = async (page) => { if (!(await page.getByRole("button", { name: "Try Pip" }).count())) await tray(page); await page.getByRole("button", { name: "Try Pip" }).click(); },
  /** What was just added, large and on its keys. */
  large = (page, name) => page.locator(`.portable .title`, { hasText: name }).last().dblclick(),
  item = (page, name) => page.locator("aside .item", { hasText: name }),
  lit = (page) => page.locator(".key.lit, .pad.lit").count(),
  on = (page) => page.locator(".lamp.on").count(),
  hear = (page, ms = 500) => page.evaluate((ms) => listen(ms), ms),
  /** Everything that takes it somewhere is in one place. */
  sheet = (page) => page.getByRole("button", { name: "Save & Share" }).click(),
  shut = (page) => page.locator(".sharing").getByLabel("Close").click(),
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
    await page.getByRole("button", { name: "Add to patch" }).click();
    await page.locator(".portable.picked").waitFor(), await large(page, "Kettle");
    await page.getByRole("button", { name: "Save & Share" }).waitFor();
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
  await part("cold", async () => {
    // The very first sound, each time in a browser that has just been started and may not make
    // a sound before it is touched. docs/first-sound.md tells what went wrong here once.
    const start = async (name, slow = 1) => {
      const own = await launch(), context = await own.newContext({ viewport: { width: 1280, height: 840 }, hasTouch: true });
      // Whatever Playwright asks a page counts as a touch, and Chrome lets the sound go. So nothing is asked until the sound is there.
      let state;
      await context.exposeBinding("began", (_, s) => (state ??= s));
      await context.addInitScript(() => {
        const Plain = AudioContext;
        window.made = [];
        window.AudioContext = class extends Plain {
          constructor(...o) { super(...o), made.push(this), began(this.state); }
          // How long this computer takes to wake its sound.
          async resume() { await super.resume(), window.sleepy && (await new Promise((r) => setTimeout(r, sleepy))); }
        };
        addEventListener("keydown", () => (window.pressed = performance.now()), true);
        addEventListener("keyup", () => (window.lifted = performance.now()), true);
        /** Milliseconds from the key to the first sound, or null when it never came. */
        window.first = async () => {
          const data = new Float32Array(2048);
          for (const end = performance.now() + 8000; performance.now() < end; await new Promise((r) => setTimeout(r, 10)))
            for (const a of heardBy.values()) if ((a.getFloatTimeDomainData(data), data.some((v) => Math.abs(v) > 2e-3))) return Math.round(performance.now() - pressed);
          return null;
        };
      });
      const page = await fresh(undefined, context, () => until(() => state, "There is a sound to wake", 20000));
      if (!wk) {
        assert.equal(state, "suspended", "The browser holds the sound back at first");
        await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
      }
      await begin(page), await shelf(page), await item(page, name).click();
      return { page, close: () => own.close() };
    };
    const heard = async (page, what) => { const ms = await page.evaluate(() => first()); assert.notEqual(ms, null, what + ": it never came, and not only late"); console.log("  ", what, ms, "ms"); },
      silent = async (page, what) => { await until(async () => (await lit(page)) === 0, what + ": the keys are up"); await until(async () => (await hear(page, 200)).loud < 1e-3, what + ": it stays on"); };
    // Pressed in the same moment as the instrument is chosen, and held. The slow ones are an old tablet.
    for (const [name, slow] of [["Fog Horn", 1], ["Fog Horn", 1], ["Fog Horn", 4], ["Kettle", 1]]) {
      const { page, close } = await start(name, slow), what = `${name}, ${slow} times slower`;
      await page.keyboard.down("d"), await page.keyboard.down("g");
      await heard(page, what);
      assert.equal(await lit(page), 2, what);
      await page.keyboard.up("d"), await page.keyboard.up("g");
      await silent(page, what);
      await close();
    }
    // A tablet puts the sound to sleep when it likes. A tap that is over before it is awake
    // is heard, and does not stay on.
    // The slow one is a tablet or a borrowed computer, where the first sound takes longest to get ready.
    for (const slow of wk ? [1] : [1, 6]) {
      const { page, close } = await start("Fog Horn", slow);
      await page.waitForTimeout(600);
      await page.evaluate(() => (made[0].suspend(), (window.sleepy = 600)));
      await until(() => page.evaluate(() => made[0].state === "suspended"), "It sleeps");
      await page.keyboard.press("d");
      await heard(page, "A tap that wakes it");
      await silent(page, "A tap that wakes it");
      await close();
    }
  });
  await part("shelf", async () => {
    const page = await fresh();
    await begin(page);
    // Any instrument can be put in a case.
    await page.locator('[data-module="synth"] .title').click();
    await page.getByRole("button", { name: "Portable", exact: true }).click();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    const name = page.getByLabel("Name of the portable");
    await name.fill("Wasp"), await name.press("Enter");
    await page.getByRole("button", { name: "Sand" }).click(), await page.getByRole("button", { name: "Crab" }).click();
    await page.locator(".bench button", { hasText: "Knobs" }).click();
    await page.locator(".choose button", { hasText: "octave" }).click();
    const knobs = await page.locator(".dial").count();
    await sheet(page), await page.getByRole("button", { name: "Save to library" }).click();
    await item(page, "Wasp").nth(1).waitFor();
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a file" }).click()]);
    assert.equal(d.suggestedFilename(), "Wasp.portable.json");
    const file = await readFile(await d.path(), "utf8");
    await shut(page), await back(page);
    // Another project in the same browser: it is there, and a copy is a copy.
    await page.getByTitle("Surprise me with a new patch").click();
    await shelf(page), await item(page, "Wasp").click();
    assert.equal(await page.locator(".dial").count(), knobs);
    assert.equal(await page.locator(".is-sand").count(), 1);
    await page.getByRole("button", { name: "Add to patch" }).click();
    await page.locator(".portable.picked").waitFor(), await large(page, "Wasp");
    await name.fill("Hornet"), await name.press("Enter");
    assert.equal(await page.locator(".own .item").innerText(), "Wasp", "The shelf is as it was");
    await sheet(page), await page.getByRole("button", { name: "Update the library" }).click();
    await until(async () => (await page.locator(".own .item").innerText()) === "Hornet", "Until somebody says so");
    await page.getByRole("button", { name: "Save as new" }).click();
    await until(async () => (await page.locator(".own .item").count()) === 2, "Or keeps both");
    await shut(page);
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
  await part("add", async () => {
    // From the shelf beside the patch: pressed, dragged, found by name, or as a file.
    const page = await fresh();
    await begin(page), await tray(page);
    const there = () => page.locator(".portable").count(), channels = () => page.locator('[data-module="mixer"]').innerText();
    await page.getByRole("button", { name: "Add Kettle" }).click();
    await page.locator(".portable.picked", { hasText: "Kettle" }).waitFor();
    assert.match(await channels(), /Kettle/, "It is in the mixer at once");
    await page.getByText("Kettle is in the patch").waitFor();
    // The view glides to what was added. What is let go while it moves lands right, and is measured wrong.
    let stood = "";
    await until(async () => { const was = stood, k = await page.locator(".portable", { hasText: "Kettle" }).boundingBox(); await page.waitForTimeout(120); return (stood = JSON.stringify(k)) === was; }, "The view comes to rest");
    const one = await page.getByRole("button", { name: "Add Dune" }).boundingBox(), stage = await page.locator(".stage").boundingBox(), to = { x: stage.x + 420, y: stage.y + stage.height - 150 };
    await page.mouse.move(one.x + 40, one.y + 20), await page.mouse.down(), await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.locator(".ghost.fits").waitFor();
    await page.mouse.up();
    await until(async () => (await there()) === 2, "It is let go in the patch, once");
    await page.locator(".landed").waitFor({ state: "detached" });
    const dune = await page.locator(".portable", { hasText: "Dune" }).boundingBox();
    assert.ok(Math.abs(dune.x + dune.width / 2 - to.x) < 14 && Math.abs(dune.y + dune.height / 2 - to.y) < 14, `Where the finger was: ${JSON.stringify([dune, to])}`);
    // Back over the shelf it is not wanted after all.
    await page.mouse.move(one.x + 40, one.y + 20), await page.mouse.down(), await page.mouse.move(to.x, to.y, { steps: 4 }), await page.mouse.move(one.x + 60, one.y + 60, { steps: 4 }), await page.mouse.up();
    await page.waitForTimeout(200);
    assert.equal(await there(), 2);
    await page.locator("button.add").click();
    await page.getByLabel("Find a module").fill("knock"), await page.keyboard.press("Enter");
    await until(async () => (await there()) === 3, "Add knows them too");
    assert.match(await channels(), /Knock/);
    await page.getByTitle("Undo").first().click();
    await until(async () => (await there()) === 2, "One step back");
    // What is chosen can become one from here.
    await page.locator('[data-module="synth"] .title').click();
    await page.getByRole("button", { name: "Create Portable" }).click(), await page.getByRole("button", { name: "Create", exact: true }).click();
    await page.getByLabel("Name of the portable").waitFor();
    await page.context().close();
  });
  await part("quick", async () => {
    // From the key to the first sound, on the way out to the speakers. Nothing may be lost, the first strike least of all.
    const page = await fresh();
    await begin(page), await shelf(page);
    await page.evaluate(async () => {
      const code = `registerProcessor("first",class extends AudioWorkletProcessor{constructor(){super();this.port.onmessage=()=>(this.on=1)}process(i){const c=i[0][0];if(this.on&&c)for(let k=0;k<c.length;k++)if(Math.abs(c[k])>4e-4){this.port.postMessage(currentTime+k/sampleRate);this.on=0;break}return true}})`;
      for (const [context, a] of heardBy) {
        await context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
        const tap = new AudioWorkletNode(context, "first");
        a.connect(tap);
        window.quick = () => new Promise((done) => {
          let at, late;
          addEventListener("keydown", (e) => { (at = context.currentTime), (late = performance.now() - e.timeStamp), tap.port.postMessage(0); }, { capture: true, once: true });
          tap.port.onmessage = (e) => done((e.data - at) * 1000 + late);
          setTimeout(() => done(null), 1500);
        });
      }
    });
    for (const [name, keys] of [["Pip", "adgah"], ["Knock", "asdfg"], ["Glass Eel", "adgah"], ["Tin Shed", "asdfg"]]) {
      await item(page, name).click(), await page.waitForTimeout(1500);
      const got = [];
      for (const k of keys) { /* It goes through its echo and its room here as well, so the last one has to ring out. */ await until(async () => (await hear(page, 600)).loud < 6e-5, `${name} rings out`, 15000); const w = page.evaluate(() => quick()); await page.waitForTimeout(40), await page.keyboard.down(k), got.push(await w), await page.waitForTimeout(50), await page.keyboard.up(k), await page.waitForTimeout(250); }
      assert.ok(!got.includes(null), `${name}: every key is heard: ${got}`);
      const mid = got.toSorted((x, y) => x - y)[got.length >> 1];
      assert.ok(mid < 25, `${name}: at once, and not after ${mid} ms`);
      console.log("  ", name, mid.toFixed(1), "ms");
    }
    await page.context().close();
  });
  await part("panel", async () => {
    const page = await fresh();
    await begin(page), await shelf(page);
    await item(page, "Kettle").click();
    await page.getByRole("button", { name: "Add to patch" }).click();
    await page.locator(".portable.picked").waitFor(), await large(page, "Kettle");
    await sheet(page), await page.getByRole("button", { name: "To the panel" }).click();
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
