// A picture of your own, from the first cable to fullscreen, in a real browser.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    }));
const url = process.env.URL || "http://localhost:5173";
// Name a part, example or words, to run only that one.
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const part = (name) => !only.length || only.includes(name);
const failures = [];
async function open(example) {
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => /Cinema unavailable|Shader|shader|GL_INVALID/.test(m.text()) && failures.push(m.text()));
  await page.addInitScript(() => localStorage.getItem("phase-met") ?? localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  if (example) await page.locator(".gallery button", { hasText: example }).click();
  await page.locator("[data-module=mixer]").waitFor();
  const module = (type) => page.locator(`[data-module=${type}]`).first();
  return {
    page,
    module,
    scene: () => page.locator('[aria-label="Visualization"]').first().inputValue(),
    /** How bright the face of a module is, and a small print of it to compare. */
    face: (type) =>
      module(type).locator(".face canvas").first().evaluate((c) => {
        const s = document.createElement("canvas");
        s.width = 32;
        s.height = 18;
        const x = s.getContext("2d", { willReadFrequently: true });
        x.drawImage(c, 0, 0, 32, 18);
        const d = [...x.getImageData(0, 0, 32, 18).data].filter((_, i) => i % 4 < 3);
        return { light: d.reduce((a, v) => a + v, 0) / d.length, print: d };
      }),
    async until(fits, what, ms = 12000) {
      for (const end = Date.now() + ms; ; await page.waitForTimeout(120)) {
        if (await fits()) return;
        assert.ok(Date.now() < end, what);
      }
    },
  };
}
const apart = (a, b) => a.print.reduce((s, v, i) => s + Math.abs(v - b.print[i]), 0) / a.print.length;

// An example shows its own picture, moves with the music and rests with it.
if (part("example")) {
  const t = await open("Rose Window");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.scene()) === "Yours", "the picture is shown");
  for (const type of ["vNoise", "vKaleido", "vColour", "screen"]) await t.until(async () => (await t.face(type)).light > 4, type + " is painted");
  const one = await t.face("vKaleido");
  await t.page.waitForTimeout(1500);
  assert.ok(apart(one, await t.face("vKaleido")) > 1, "it moves");
  await t.page.getByTitle("Fullscreen visuals").click();
  await t.page.waitForTimeout(900);
  assert.equal(await t.scene(), "Yours", "it fills the screen");
  await t.page.mouse.move(500, 400);
  await t.page.getByTitle("Exit fullscreen").click();
  // Without its last cable the painted scenes come back, and Undo returns it.
  await t.module("vColour").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.page.waitForTimeout(500);
  assert.equal(await t.scene(), "Yours", "the chain joins around what is removed");
  await t.module("vKaleido").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.module("vNoise").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.until(async () => (await t.scene()) !== "Yours", "the saved scene comes back");
  await t.page.getByTitle("Undo", { exact: true }).click();
  await t.until(async () => (await t.scene()) === "Yours", "undo brings the picture back");
  await t.page.getByTitle("Stop", { exact: true }).first().click();
  // The picture follows the echo out, and then it rests.
  let still = await t.face("vNoise");
  await t.until(async () => {
    await t.page.waitForTimeout(600);
    const now = await t.face("vNoise"), calm = apart(still, now) < 0.3;
    still = now;
    return calm;
  }, "it rests when the music does", 20000);
  // It is still there after a reload.
  await t.page.waitForTimeout(900);
  await t.page.reload();
  await t.page.locator(".lane").first().waitFor({ timeout: 30000 });
  await t.page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.page.locator("[data-module=vNoise]").waitFor();
  await t.until(async () => (await t.scene()) === "Yours", "a reload keeps it");
  await t.page.context().close();
  console.log("ok example");
}
// Ready to see, words and images.
if (part("words")) {
  const t = await open("First Light");
  const add = async (name) => {
    await t.page.locator(".tools .add").click();
    await t.page.locator(".parts button", { hasText: name }).click();
  };
  await add("Loud letters");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.scene()) === "Yours", "a ready picture is shown");
  await t.until(async () => (await t.face("vLetters")).light > 4, "words are painted");
  await t.page.getByTitle("See everything").click();
  await t.module("vLetters").locator(".title").click();
  await t.page.keyboard.press("f");
  const before = await t.face("vLetters");
  await t.module("vLetters").getByLabel("Words").fill("HELLO");
  await t.until(async () => apart(before, await t.face("vLetters")) > 3, "words can be changed");
  // An image dropped on the canvas becomes a module of its own.
  const drop = (color, X, Y) =>
  t.page.evaluate(async ([color, X, Y]) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = color;
    x.fillRect(0, 0, 64, 64);
    const blob = await new Promise((r) => c.toBlob(r));
    const data = new DataTransfer();
    data.items.add(new File([blob], color.slice(1) + ".png", { type: "image/png" }));
    const at = { bubbles: true, cancelable: true, clientX: X, clientY: Y, dataTransfer: data };
    const on = document.elementFromPoint(X, Y);
    on.dispatchEvent(new DragEvent("dragover", at));
    on.dispatchEvent(new DragEvent("drop", at));
  }, [color, X, Y]);
  // Where it lands is decided now, so a view that still glides would carry it away.
  let stood;
  await t.until(async () => {
    const was = stood;
    stood = JSON.stringify(await t.module("vLetters").boundingBox());
    return was === stood;
  }, "the view stands still");
  await drop("#ff2200", 700, 300);
  await t.module("vPhoto").waitFor();
  const shows = (channel, other) => async () => {
    const { print } = await t.face("vPhoto");
    const mid = (9 * 32 + 16) * 3;
    return print[mid + channel] > 60 && print[mid + channel] > 2 * print[mid + other];
  };
  await t.until(shows(0, 2), "the image is red");
  // Dropped on the module, a new image takes the place of the old one.
  // The view may still be gliding on a busy computer, so wait until it stands.
  let box;
  await t.until(async () => {
    const was = box;
    box = await t.module("vPhoto").locator(".title").boundingBox();
    const seen = await t.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[data-module]")?.dataset.module, [box.x + 12, box.y + box.height / 2]);
    return seen === "vPhoto" && was?.x === box.x && was.y === box.y;
  }, "the module stands still");
  await drop("#0022ff", box.x + 12, box.y + box.height / 2);
  await t.until(shows(2, 0), "the image is blue");
  assert.equal(await t.page.locator("[data-module=vPhoto]").count(), 1, "still one Image");
  // A second picture takes over the one Picture there is.
  await add("Mercury");
  await t.until(async () => (await t.face("vSolid")).light > 1, "a solid is painted");
  assert.equal(await t.page.locator("[data-module=screen]").count(), 1);
  await t.page.context().close();
  console.log("ok words and images");
}
// Scenes, cuts, films, the camera and what is heard are material as well.
const add = async (t, words) => {
  await t.page.locator(".tools .add").click();
  await t.page.keyboard.type(words);
  await t.page.waitForTimeout(250);
  await t.page.keyboard.press("Enter");
};
const near = async (t, type) => {
  // The choices of a module are only there when it is close enough to read.
  await t.module(type).locator(".title").click();
  for (let i = 0; i < 12 && !(await t.module(type).locator(".choice").isVisible()); i++) {
    const box = await t.module(type).boundingBox();
    await t.page.mouse.move(box.x + box.width / 2, box.y + 5);
    await t.page.keyboard.down("Control");
    await t.page.mouse.wheel(0, -120);
    await t.page.keyboard.up("Control");
    await t.page.waitForTimeout(80);
  }
};
if (part("scene")) {
  const t = await open("Rose Window");
  await t.page.getByTitle("Play", { exact: true }).click();
  await add(t, "Galaxy window");
  await t.until(async () => (await t.face("vScene")).light > 4, "the scene is painted", 25000);
  await t.until(async () => (await t.face("listen")).light > 2, "it hears the mix");
  await near(t, "vScene");
  const before = await t.face("vScene");
  await t.module("vScene").locator("select").selectOption("Aurora");
  await t.until(async () => apart(before, await t.face("vScene")) > 3, "another scene", 25000);
  await add(t, "Quick cuts");
  await t.module("vCut").waitFor();
  const seen = [];
  await t.until(async () => {
    const now = await t.face("vCut");
    if (now.light > 2 && seen.every((s) => apart(s, now) > 8)) seen.push(now);
    return seen.length > 1;
  }, "it changes between its pictures", 20000);
  await t.page.context().close();
}
if (part("pulse")) {
  const t = await open("Rose Window");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.page.locator(".tools .add").click();
  await t.page.locator(".palette .list button", { has: t.page.locator("strong", { hasText: /^Shape$/ }) }).click();
  await t.module("vShape").waitFor();
  await t.until(async () => (await t.face("vShape")).light > 1, "a shape is painted");
  // A circle looks the same however it is turned, so only the beat can change it.
  await t.module("vShape").locator(".title").click();
  await t.page.keyboard.press("f");
  const form = t.module("vShape").getByLabel("form", { exact: true });
  await form.waitFor();
  await t.until(async () => {
    if (/circle/.test(await form.innerText())) return true;
    await form.press("ArrowLeft");
  }, "a circle");
  /** How much its bright part changes in size while the beat goes on. */
  const swing = () =>
    t.module("vShape").locator(".face canvas").first().evaluate(async (c) => {
      const s = document.createElement("canvas");
      s.width = 192;
      s.height = 108;
      const x = s.getContext("2d", { willReadFrequently: true }),
        seen = [];
      for (const end = performance.now() + 5000; performance.now() < end; await new Promise((r) => setTimeout(r, 40))) {
        x.clearRect(0, 0, 192, 108);
        x.drawImage(c, 0, 0, 192, 108);
        const d = x.getImageData(0, 0, 192, 108).data;
        // Half as bright as the brightest, so a flash is not taken for growth.
        let top = 0;
        for (let i = 0; i < d.length; i++) if (i % 4 < 3) top = Math.max(top, d[i]);
        let far = 0;
        for (let i = 0; i < d.length; i += 4)
          if (Math.max(d[i], d[i + 1], d[i + 2]) > top / 2) far = Math.max(far, Math.hypot(((i / 4) % 192) - 95.5, Math.floor(i / 768) - 53.5));
        if (far) seen.push(far);
      }
      seen.sort((a, b) => a - b);
      return seen[Math.floor(seen.length * 0.98)] - seen[Math.floor(seen.length * 0.02)];
    });
  const button = t.page.getByLabel("Pulse", { exact: true });
  assert.equal(await button.getAttribute("aria-pressed"), "true");
  const grows = await swing();
  await button.click();
  await t.page.waitForTimeout(600);
  const still = await swing();
  console.log("grows", grows.toFixed(1), "still", still.toFixed(1));
  assert.ok(grows > 4 && still < grows * 0.4, "it keeps its size when asked to");
  await t.page.reload();
  await button.waitFor({ timeout: 30000 });
  assert.equal(await button.getAttribute("aria-pressed"), "false", "the choice is remembered");
  await t.page.context().close();
}
if (part("camera")) {
  const t = await open("Rose Window");
  await add(t, "Camera");
  await near(t, "vCamera");
  const button = t.module("vCamera").locator(".choice button");
  assert.equal(await button.innerText(), "Turn on the camera", "it waits to be asked");
  await button.click();
  if (wk) await t.page.locator(".banner[role=status]").waitFor();
  else {
    await t.until(async () => (await button.innerText()) === "Turn off the camera", "it is on");
    await t.page.getByTitle("Play", { exact: true }).click();
    await t.until(async () => (await t.face("vCamera")).light > 4, "it is seen");
    await button.click();
    await t.until(async () => (await t.face("vCamera")).light < 4, "and goes away");
  }
  await t.page.context().close();
}
if (part("film")) {
  const t = await open("Rose Window");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.face("vKaleido")).light > 4, "the picture plays");
  const button = t.page.locator("button.film");
  if (!(await button.count())) console.log("no film recording in this browser");
  else {
    await button.click();
    await t.page.waitForTimeout(4000);
    await button.click();
    const link = t.page.locator(".analyzer-head a.wav");
    await link.waitFor();
    const got = await link.evaluate(async (a) => {
      const v = document.createElement("video");
      v.muted = true;
      v.src = a.href;
      await new Promise((done, fail) => ((v.onloadeddata = done), (v.onerror = () => fail(Error("the film does not open")))));
      await v.play();
      await new Promise((r) => setTimeout(r, 1200));
      const s = document.createElement("canvas");
      s.width = 32;
      s.height = 18;
      const x = s.getContext("2d");
      x.drawImage(v, 0, 0, 32, 18);
      const light = x.getImageData(0, 0, 32, 18).data.reduce((n, k, i) => n + (i % 4 < 3 ? k : 0), 0) / (32 * 18 * 3);
      const heard = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await (await fetch(a.href)).arrayBuffer()).then((b) => [b.duration, b.getChannelData(0).reduce((m, k) => Math.max(m, Math.abs(k)), 0)], () => undefined);
      return { size: [v.videoWidth, v.videoHeight], light, at: v.currentTime, heard };
    });
    console.log(JSON.stringify(got));
    assert.deepEqual(got.size, [1280, 720]);
    assert.ok(got.light > 4 && got.at > 0.3, "there is a moving picture");
    assert.ok(!got.heard || (got.heard[0] > 2 && got.heard[1] > 0.01), "and sound");
    // A film can be put into the picture again.
    const [saved] = await Promise.all([t.page.waitForEvent("download"), link.click()]);
    const name = saved.suggestedFilename(),
      bytes = readFileSync(await saved.path());
    await add(t, "Image");
    await near(t, "vPhoto");
    const [chooser] = await Promise.all([t.page.waitForEvent("filechooser"), t.module("vPhoto").getByTitle("Choose an image or a film").click()]);
    await chooser.setFiles({ name: "take." + name.split(".").at(-1), mimeType: name.endsWith("mp4") ? "video/mp4" : "video/webm", buffer: bytes });
    await t.until(async () => (await t.face("vPhoto")).light > 4, "the film is seen in the patch", 20000);
    const one = await t.face("vPhoto");
    await t.until(async () => apart(one, await t.face("vPhoto")) > 0.5, "and it moves");
    await t.page.waitForTimeout(1200);
    await t.page.reload();
    await t.page.locator(".lane").first().waitFor({ timeout: 30000 });
    await t.page.getByRole("button", { name: "Patch", exact: true }).click();
    await t.page.locator("[data-module=vPhoto]").waitFor();
    await t.page.getByTitle("Play", { exact: true }).click();
    await t.until(async () => (await t.face("vPhoto")).light > 4, "it is still there after a reload", 20000);
  }
  await t.page.context().close();
}

const centre = async (l) => {
  const r = await l.boundingBox();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
const drag = async (t, from, to) => {
  const [a, c] = [await centre(from), await centre(to)];
  await t.page.mouse.move(...a);
  await t.page.mouse.down();
  await t.page.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 });
  await t.page.mouse.move(...c, { steps: 4 });
  await t.page.mouse.up();
};
// Every drum strikes what it is patched into, and any sound can move any value.
if (part("strikes")) {
  const t = await open("Drum Faces");
  const circle = t.module("vShape"),
    socket = (m, port) => m.locator(`[data-port="${port}"]`);
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.face("vShape")).light > 3, "the circle is painted");
  /** How much the outer edge of the circle moves in about two bars, as a part of the face. */
  const travel = () =>
    circle.locator(".face canvas").first().evaluate(async (c) => {
      const s = document.createElement("canvas");
      s.width = 300;
      s.height = 1;
      const x = s.getContext("2d", { willReadFrequently: true });
      let low = 1, high = 0;
      for (const end = performance.now() + 4400; performance.now() < end; await new Promise(requestAnimationFrame)) {
        x.drawImage(c, 0, c.height / 2, c.width, 1, 0, 0, 300, 1);
        // Inside the frame that lights up around a face.
        const red = [...x.getImageData(8, 0, 284, 1).data].filter((_, i) => i % 4 === 0),
          top = Math.max(...red),
          edge = red.findLastIndex((v) => v > top / 2) / 300;
        if (top > 20) (low = Math.min(low, edge)), (high = Math.max(high, edge));
      }
      return high - low;
    });
  const kick = await travel();
  assert.ok(kick > 0.04, "it grows with the kick: " + kick);
  // Pull the cable loose from the circle, so that nothing is left to strike it but silence.
  await drag(t, socket(t.module("drums"), "out.clap"), socket(circle, "hit"));
  const cable = t.page.getByRole("group", { name: "Cable" }),
    drum = (name) => cable.getByRole("group", { name: "Drums in this cable" }).getByRole("button", { name, exact: true });
  assert.equal(await drum("kick").getAttribute("aria-pressed"), "true");
  assert.equal(await drum("clap").getAttribute("aria-pressed"), "true", "one more drum joins the cable");
  await drum("kick").click();
  await t.page.waitForTimeout(1500);
  const none = await travel();
  assert.ok(none < kick / 3, `no clap, so it stands still: ${none} and ${kick}`);
  await drum("snare").click();
  assert.ok((await travel()) > kick / 2, "the snare strikes it");
  await drum("snare").click();
  // The snare moves the size itself.
  await drag(t, socket(t.module("drums"), "out.snare"), socket(circle, "size"));
  assert.equal(await cable.getByRole("button", { name: "push" }).getAttribute("aria-pressed"), "true");
  assert.ok((await travel()) > 0.04, "and moves any value");
  await cable.getByLabel("How far").fill("0");
  await t.page.waitForTimeout(800);
  assert.ok((await travel()) < kick / 3, "as far as it is told");
  await t.page.keyboard.press("Escape");
  // A Spectrum of one instrument is quiet when that instrument is.
  await add(t, "Spectrum");
  await t.page.keyboard.press("Escape");
  await t.page.getByTitle("See everything").click();
  await t.page.waitForTimeout(500);
  await drag(t, socket(t.module("filter"), "out"), socket(t.module("vBands"), "sound"));
  await t.until(async () => (await t.face("vBands")).light > 4, "the bass is seen");
  // One reading can fall just as the new cable is taken in.
  let loud = 0;
  for (let i = 0; i < 10; i++, await t.page.waitForTimeout(120)) loud = Math.max(loud, (await t.face("vBands")).light);
  await t.module("mixer").getByRole("button", { name: /^Mute Bass/ }).click();
  await t.until(async () => (await t.face("vBands")).light < loud / 2, "and only the bass");
  await t.page.context().close();
  console.log("ok strikes");
}
// Any colours: for one module, for a song, and for everything.
if (part("colours")) {
  const t = await open("Drum Faces");
  await t.page.getByTitle("Play", { exact: true }).click();
  const tint = (l) =>
    l.evaluate((c) => {
      const s = document.createElement("canvas");
      s.width = 24;
      s.height = 24;
      const x = s.getContext("2d", { willReadFrequently: true });
      x.drawImage(c, 0, 0, 24, 24);
      const d = [...x.getImageData(0, 0, 24, 24).data];
      return { all: [0, 1, 2].map((k) => d.filter((_, i) => i % 4 === k).reduce((a, v) => a + v, 0) / 576), corner: d.slice(0, 3) };
    });
  const face = () => tint(t.module("vShape").locator(".face canvas").first());
  await t.until(async () => (await face()).all[0] > 10, "it is red to begin with");
  const edit = async (type) => {
    await t.module(type).locator(".title").click();
    await t.module(type).locator(".detail").click();
  };
  const codes = t.page.getByLabel("Colour codes");
  await edit("vShape");
  await codes.fill("#00ff40");
  await codes.press("Enter");
  await t.until(async () => { const [r, g] = (await face()).all; return g > 10 && g > r * 3; }, "it is green now, and nothing else");
  await t.page.getByTitle("Undo", { exact: true }).click();
  await t.until(async () => { const [r, g] = (await face()).all; return r > g * 2; }, "undo works");
  await edit("screen");
  await t.page.getByLabel("Background", { exact: true }).fill("#ffffff");
  const shown = () => tint(t.page.locator(".monitor .trace canvas:not(.veil)").first());
  await t.until(async () => (await shown()).all.every((v) => v > 90), "the picture lies on white");
  // The studio has palettes too, for whatever has no colours of its own.
  await t.page.getByRole("button", { name: "Code", exact: true }).first().click();
  await t.page.getByLabel("Visualization").first().selectOption("Aurora");
  await t.page.getByRole("button", { name: "Choose your own colours" }).click();
  const menu = t.page.getByRole("dialog", { name: "Colours" });
  await menu.getByLabel("Colour codes").fill("#ff0000");
  await menu.getByLabel("Colour codes").press("Enter");
  await menu.getByLabel("Palette name").fill("Stage red");
  await menu.getByLabel("Palette name").press("Enter");
  await menu.getByLabel("Background", { exact: true }).fill("#0000ff");
  await menu.getByRole("button", { name: "Done" }).click();
  const palette = t.page.getByLabel("Visual palette");
  assert.equal(await palette.inputValue(), "Stage red");
  await t.page.waitForTimeout(1200);
  await t.page.reload();
  await t.page.locator(".lane").first().waitFor({ timeout: 30000 });
  assert.equal(await palette.inputValue(), "Stage red", "it is kept");
  const kept = await t.page.evaluate(() => JSON.parse(localStorage.getItem("phase-palettes")));
  assert.deepEqual(kept, [{ name: "Stage red", colors: ["#ff0000"], paper: "#0000ff" }]);
  await t.page.getByRole("button", { name: "Choose your own colours" }).click();
  await menu.getByRole("button", { name: "Delete" }).click();
  assert.equal(await palette.inputValue(), "Theme");
  await t.page.context().close();
  console.log("ok colours");
}

// A background behind the picture, and every form of the modules that came with it.
if (part("backdrop")) {
  const t = await open("Night Drive Home");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.scene()) === "Yours", "the picture is shown");
  for (const type of ["vBack", "vLand", "vDust", "vLayers", "vGlitch", "screen"]) await t.until(async () => (await t.face(type)).light > 1.5, type + " is painted");
  const top = async (type) => (await t.face(type)).print.slice(32 * 3 * 2, 32 * 3 * 5).reduce((a, v) => a + v, 0) / 288;
  const behind = await top("screen");
  assert.ok(behind > 12, "the sky is seen above the hills: " + behind);
  const sky = t.module("vBack").locator(".title");
  await sky.click();
  await t.page.keyboard.press("b");
  await t.until(async () => (await top("screen")) < behind / 2, "and is gone when it is bypassed");
  await t.page.keyboard.press("b");
  // Alone, the background is the picture.
  await t.module("vGlitch").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.module("vLayers").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.until(async () => (await t.module("screen").locator('[data-port="image"].full').count()) === 1, "the chain joins");
  for (const type of ["vLand"]) {
    await t.module(type).locator(".title").click();
    await t.page.keyboard.press("Delete");
  }
  await t.until(async () => (await top("screen")) > 12 && (await t.scene()) === "Yours", "a background can be all there is");
  await t.page.context().close();
  console.log("ok backdrop");
}
if (part("effects")) {
  const t = await open("Night Drive Home");
  await t.page.getByTitle("Play", { exact: true }).click();
  const ways = { vBack: 6, vDust: 5, vLand: 3 };
  for (const [type, count] of Object.entries(ways)) {
    await t.page.getByTitle("See everything").click();
    await t.page.waitForTimeout(450);
    await t.module(type).locator(".title").click();
    await t.page.keyboard.press("f");
    await t.page.waitForTimeout(450);
    const form = t.module(type).getByLabel("form", { exact: true });
    for (let i = 0; i < 6; i++) await form.press("ArrowLeft");
    for (let i = 0; i < count; i++) {
      await t.until(async () => (await t.face(type)).light > 0.8, type + " form " + i + " is painted");
      await form.press("ArrowRight");
    }
  }
  for (const [name, types] of [["Neon sign", ["vEdges", "vLight", "vGlitch"]]]) {
    await t.page.locator(".tools .add").click();
    await t.page.locator(".parts button", { hasText: name }).click();
    for (const type of types) await t.until(async () => (await t.page.locator(`[data-module=${type}]`).last().count()) && (await t.face(type)).light > 1, type + " is painted");
  }
  await t.page.context().close();
  console.log("ok effects");
}
// Only the music is left on the canvas, and the picture goes on.
if (part("hide")) {
  const t = await open("Night Drive Home"),
    all = () => t.page.locator(".stage .module").count(),
    eye = t.page.getByRole("button", { name: "Hide the picture modules" });
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.scene()) === "Yours", "the picture is shown");
  const before = await all();
  await eye.click();
  assert.equal(await all(), before - 6);
  assert.equal(await t.page.locator("[data-module=lfo]").count(), 1, "what moves a sound stays");
  assert.equal(await t.scene(), "Yours", "the picture goes on");
  // What cannot be seen cannot be changed by mistake.
  await t.page.locator(".stage").focus();
  await t.page.keyboard.press("ControlOrMeta+a");
  await t.page.keyboard.press("Delete");
  await t.until(async () => (await all()) === 1, "only the mixer is left");
  await eye.click();
  assert.equal(await all(), 7, "the pictures were left alone");
  await t.page.getByTitle("Undo", { exact: true }).click();
  assert.equal(await all(), before);
  await t.page.locator(".stage").focus();
  await t.page.keyboard.press("h");
  assert.equal(await all(), before - 6, "H does the same");
  await add(t, "Kaleidoscope");
  assert.equal(await all(), before + 1, "a new picture brings them back");
  // Movement comes first for a value, and a background behind the picture.
  const first = t.page.locator(".palette .list button strong").first();
  await t.page.getByTitle("See everything").click();
  await t.page.waitForTimeout(500);
  await t.module("vLand").locator("[data-port=height]").click();
  assert.equal(await first.innerText(), "Tide", "the wave that is in the patch already");
  await t.page.locator(".palette input").fill("Wave");
  assert.equal(await first.innerText(), "Wave");
  await t.page.keyboard.press("Enter");
  await t.until(async () => (await t.page.locator("[data-module=lfo]").count()) === 2, "and Enter takes it");
  await t.page.getByTitle("Undo", { exact: true }).click();
  await t.module("vBack").locator(".title").click();
  await t.page.keyboard.press("Delete");
  await t.page.getByTitle("See everything").click();
  await t.page.waitForTimeout(500);
  await t.module("screen").locator("[data-port=back]").click();
  // Of what is new, that is. What is in the patch already is offered before it.
  assert.equal(await t.page.locator(".palette .fresh ~ button strong").first().innerText(), "Background");
  await t.page.context().close();
  console.log("ok hide");
}

await b.close();
assert.deepEqual(failures, []);
console.log("Your own pictures work in " + (wk ? "WebKit" : "Chrome"));
