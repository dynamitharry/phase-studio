// Shader Lab in a real browser: from the patch, through graph and code, and back.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
// Projects for the test get the code that their patch really makes.
const made = await build({
  stdin: { contents: 'export {compile} from "./src/lib/patch/compile";export {cleaned} from "./src/lib/patch/graph";', resolveDir: process.cwd() },
  bundle: true,
  format: "esm",
  write: false,
});
const { compile, cleaned } = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64"));
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    }));
const url = process.env.URL || "http://localhost:5173";
// Name one or more parts to run only those.
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const part = (name) => !only.length || only.includes(name);
const failures = [];
async function open(example, { shots, ...context } = {}) {
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...context })).newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => /unavailable|GL_INVALID|INVALID_/.test(m.text()) && failures.push(m.text()));
  await page.addInitScript(() => {
    localStorage.getItem("phase-met") ?? localStorage.setItem("phase-met", "1");
    // The engine paints off the page, so its context is caught on the way.
    const get = HTMLCanvasElement.prototype.getContext;
    window.contexts = [];
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest);
      if (kind === "webgl2" && c && !window.contexts.includes(c)) window.contexts.push(c);
      return c;
    };
  });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  if (example) await page.locator(".gallery button", { hasText: example }).click();
  await page.locator("[data-module=mixer]").waitFor();
  const light = (l) =>
    l.evaluate((c) => {
      const s = document.createElement("canvas");
      s.width = 32;
      s.height = 18;
      const x = s.getContext("2d", { willReadFrequently: true });
      x.drawImage(c, 0, 0, 32, 18);
      const d = [...x.getImageData(0, 0, 32, 18).data].filter((_, i) => i % 4 < 3);
      return { light: d.reduce((a, v) => a + v, 0) / d.length, print: d };
    });
  const t = {
    page,
    light,
    lab: page.locator(".lab"),
    face: (type = "vShader") => light(page.locator(`[data-module=${type}] .face canvas`).first()),
    large: () => light(page.locator(".lab .view canvas")),
    node: (type) => page.locator(`.lab [data-node=${type}]`),
    made: async () => +(await page.locator(".lab [data-compiled]").getAttribute("data-compiled")),
    async enter() {
      await page.locator("[data-module=vShader] .face").first().dblclick();
      await page.locator(".lab").waitFor();
    },
    leave: () => page.locator(".lab .back").click(),
    async until(fits, what, ms = 12000) {
      for (const end = Date.now() + ms; ; await page.waitForTimeout(100)) {
        if (await fits()) return;
        assert.ok(Date.now() < end, what);
      }
    },
    /** Put in the whole text of the editor. */
    async write(text) {
      await page.locator(".lab .cm-content").click();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Delete");
      await page.locator(".lab .cm-content").evaluate((el, text) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }, text);
    },
    async file(project) {
      page.once("dialog", (d) => d.accept());
      await page.locator('input[type="file"]').first().setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
      await page.waitForTimeout(600);
    },
    async add(name) {
      await page.locator(".lab .plane").focus();
      await page.keyboard.press("a");
      await page.getByLabel("Search nodes").fill(name);
      await page.getByLabel("Search nodes").press("Enter");
    },
    async start(name) {
      const yes = (d) => d.accept();
      // Some parts answer for themselves.
      if (!page.listenerCount("dialog")) page.on("dialog", yes);
      await page.getByRole("button", { name: "Gallery", exact: true }).click();
      await page.locator(".shaders .card", { hasText: name }).first().click();
      await page.locator(".shaders").waitFor({ state: "detached" });
      page.off("dialog", yes);
    },
  };
  return t;
}
const apart = (a, b) => a.print.reduce((s, v, i) => s + Math.abs(v - b.print[i]), 0) / a.print.length;
const flat = (body) => `vec4 image(vec2 p) { return vec4(${body}, 1); }`;

// In and out: nothing around it moves, every step has a picture, and knobs compile nothing.
if (part("cell")) {
  const t = await open("Living Cell");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.face()).light > 3, "the cell is painted in Patch");
  const world = () => t.page.locator(".stage > .world").getAttribute("style");
  await t.page.locator("[data-module=vShader] .title").click();
  const before = await world();
  await t.enter();
  await t.until(async () => (await t.large()).light > 3, "the large view is painted");
  for (const type of ["coords", "noise", "displace", "circle", "voronoi", "glow", "gradient", "output"]) await t.until(async () => (await t.light(t.node(type).locator("canvas").first())).light > 2, type + " shows what it makes");
  assert.ok(await t.page.getByTitle("Pause", { exact: true }).isVisible(), "the music goes on");
  const made = await t.made();
  const one = await t.large();
  const knob = t.lab.locator(".param").getByRole("slider", { name: "Growth" });
  const box = await knob.boundingBox();
  await t.page.mouse.move(box.x + 80, box.y + 8);
  await t.page.mouse.down();
  await t.page.mouse.move(box.x + 200, box.y + 8, { steps: 12 });
  await t.page.mouse.up();
  const shape = await t.node("circle").locator(".face").boundingBox();
  await t.page.mouse.move(shape.x + shape.width / 2, shape.y + shape.height / 2);
  await t.page.mouse.down();
  await t.page.mouse.move(shape.x + shape.width / 2 + 20, shape.y + shape.height / 2 - 8, { steps: 8 });
  await t.page.mouse.up();
  await t.page.waitForTimeout(500);
  assert.equal(await t.made(), made, "turning and dragging compile nothing");
  assert.ok(apart(one, await t.large()) > 1, "but they show");
  assert.notEqual(await t.node("circle").getByRole("slider", { name: "centre across" }).getAttribute("aria-valuenow"), "0", "the shape followed the pointer");
  assert.ok(await t.page.getByTitle("Pause", { exact: true }).isVisible(), "and the music has not noticed");
  // One drag is one step to undo, and only what was done in here can be undone here.
  await t.lab.getByTitle("Undo", { exact: true }).click();
  assert.equal(await t.node("circle").getByRole("slider", { name: "centre across" }).getAttribute("aria-valuenow"), "0");
  await t.lab.getByTitle("Undo", { exact: true }).click();
  assert.ok(await t.lab.getByTitle("Undo", { exact: true }).isDisabled(), "undo stops at the door");
  await t.lab.getByTitle("Redo").click();
  // One step in the large view, and nothing is rewired by it.
  await t.node("noise").getByRole("button", { name: /large/ }).click();
  await t.until(async () => (await t.lab.locator(".over").innerText()).includes("Noise only"), "one step is shown large");
  await t.page.keyboard.press("Escape");
  await t.leave();
  assert.equal(await world(), before, "the canvas is where it was");
  assert.ok(await t.page.locator("[data-module=vShader].picked").count(), "and so is the selection");
  await t.until(async () => (await t.face()).light > 3, "and it is still painted");
  await t.page.context().close();
}

// From an empty graph: search, connect, refuse, bring out a knob, save and open again.
if (part("graph")) {
  const t = await open("Living Cell");
  await t.enter();
  t.page.once("dialog", (d) => d.accept());
  await t.start("Empty graph");
  await t.until(async () => (await t.lab.locator(".node").count()) === 1, "only Output is left");
  await t.add("Circle");
  await t.add("Glow");
  await t.lab.getByTitle("See the whole graph").click();
  const nodes = [["circle", -500], ["glow", -220]];
  for (const [type, x] of nodes) {
    const a = await t.node(type).locator(".name").boundingBox(),
      out = await t.node("output").locator(".name").boundingBox();
    await t.page.mouse.move(a.x + 20, a.y + 8);
    await t.page.mouse.down();
    await t.page.mouse.move(out.x + 20 + x, out.y + 8, { steps: 6 });
    await t.page.mouse.up();
  }
  await t.lab.getByTitle("See the whole graph").click();
  const drag = async (from, out, to, port) => {
    const a = await t.node(from).locator(`[data-out="${out}"]`).boundingBox(),
      z = await t.node(to).locator(`[data-in="${port}"]`).boundingBox();
    await t.page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await t.page.mouse.down();
    await t.page.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 });
    const why = await t.lab.locator(".why").allInnerTexts();
    await t.page.mouse.up();
    return why.join("");
  };
  assert.equal(await drag("circle", "out", "glow", "d"), "");
  assert.match(await drag("glow", "out", "circle", "radius"), /circle/, "a circle of cables is refused in words");
  assert.equal(await drag("glow", "out", "output", "in"), "");
  assert.equal(await t.lab.locator(".wire").count(), 2);
  await t.until(async () => (await t.large()).light > 3, "a ring of light");
  await t.node("circle").getByRole("button", { name: "Make radius a knob" }).click();
  assert.equal(await t.lab.locator(".param").count(), 1);
  const name = t.lab.locator(".param input").first();
  await name.fill("Appetite");
  await name.press("Enter");
  await t.lab.getByLabel("Name of the shader").fill("My ring");
  await t.leave();
  const shader = t.page.locator("[data-module=vShader]");
  assert.match(await shader.locator(".title").textContent(), /My ring/i);
  assert.equal(await shader.locator('[data-port="radius"]').count(), 1, "the knob has a socket in Patch");
  await t.page.waitForTimeout(900);
  await t.page.reload();
  await t.page.locator(".lane").nth(3).waitFor({ state: "attached", timeout: 30000 });
  await t.page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  assert.equal(await t.lab.locator(".node").count(), 4);
  assert.equal(await t.lab.locator(".param input").first().inputValue(), "Appetite");
  // Duplicate and delete, with the keys of the Lab and not of the patch.
  await t.node("glow").locator(".name").click();
  await t.page.keyboard.press("ControlOrMeta+d");
  assert.equal(await t.node("glow").count(), 2);
  await t.page.keyboard.press("Delete");
  assert.equal(await t.node("glow").count(), 1);
  await t.leave();
  assert.equal(await shader.count(), 1);
  await t.page.context().close();
}

// Code of your own: mistakes keep the last picture, and both versions are kept.
if (part("code")) {
  const t = await open("Living Cell");
  await t.enter();
  await t.page.getByRole("tab", { name: "GLSL" }).click();
  const read = () => t.lab.locator(".cm-content").innerText();
  await t.lab.locator(".cm-content").waitFor();
  assert.match(await read(), /noise_1_scale/, "the graph is there to read");
  await t.lab.getByRole("button", { name: "Edit as GLSL" }).click();
  await t.write(flat("0.9, 0.0, 0.0"));
  const red = async (v) => v.print[0] > 120 && v.print[1] < 60;
  await t.until(async () => red(await t.large()), "what is written is shown");
  await t.write("vec4 image(vec2 p) {\n  float a = missing;\n  return vec4(0, 1, 0, 1);\n}");
  const fault = t.lab.locator(".faults button").first();
  await fault.waitFor();
  assert.match(await fault.innerText(), /line 2[\s\S]*missing/);
  assert.ok(await t.lab.locator(".cm-lintRange-error").count(), "and the word is marked");
  assert.ok(await red(await t.large()), "the picture before is still there");
  // Space is a space, and the keys of the player and the patch are far away.
  await t.lab.locator(".cm-content").click();
  await t.page.keyboard.press("Space");
  await t.page.keyboard.press("Backspace");
  assert.ok(await t.page.getByTitle("Play", { exact: true }).isVisible(), "typing does not start the music");
  await t.write(flat("growth, 0.0, 0.8"));
  await t.lab.locator(".faults").waitFor({ state: "detached" });
  await t.until(async () => (await t.large()).print[2] > 120, "it works again, with a knob of its own");
  await t.lab.getByRole("button", { name: "Play the graph" }).click();
  await t.until(async () => (await t.node("circle").count()) === 1, "the graph is as it was");
  await t.page.waitForTimeout(900);
  await t.page.reload();
  await t.page.locator(".lane").nth(3).waitFor({ state: "attached", timeout: 30000 });
  await t.page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  assert.equal(await t.lab.locator(".node").count(), 20);
  await t.page.getByRole("tab", { name: "GLSL" }).click();
  await t.lab.getByRole("button", { name: "Play my GLSL" }).click();
  assert.match(await read(), /growth, 0\.0, 0\.8/, "both are kept");
  // Starting over puts the text aside, and it can be brought back.
  await t.lab.getByRole("button", { name: "Start over" }).click();
  await t.until(async () => /noise_1_scale/.test(await read()), "the text of the graph again");
  await t.lab.getByRole("button", { name: "Bring back" }).click();
  await t.until(async () => /growth, 0\.0, 0\.8/.test(await read()), "and the old one back");
  const [saved] = await Promise.all([t.page.waitForEvent("download"), t.lab.getByTitle("Save as a GLSL file").click()]);
  assert.match(saved.suggestedFilename(), /\.frag$/);
  await t.page.context().close();
}

// The snare, and only the snare, reaches a knob that the snare is connected to.
const kit = (snare) => {
  const o = 0,
    row = (...on) => Array.from({ length: 16 }, (_, i) => (on.includes(i) ? 1 : o));
  const project = {
    name: "Struck",
    bpm: 120,
    patch: {
      version: 1,
      key: { root: "C", mode: "minor" },
      sections: [{ name: "A", length: 4 }],
      channels: {},
      nodes: [
        { id: "mixer", type: "mixer", x: 900, y: 0, values: {} },
        { id: "k", type: "drums", x: 0, y: 0, values: { rows: [row(0, 4, 8, 12), snare ? row(4, 12) : row(), row(), row(0, 2, 4, 6, 8, 10, 12, 14), row()] } },
        { id: "s", type: "vShader", x: 0, y: 400, values: { lab: { version: 1, name: "Lamp", mode: "graph", params: [{ key: "lamp", label: "Lamp", min: 0, max: 1, value: 0 }], nodes: [{ id: "a", type: "param", x: 0, y: 0, values: { param: "lamp" } }, { id: "z", type: "output", x: 300, y: 0, values: {} }], cables: [{ from: "a", out: "out", to: "z", port: "in" }] } } },
        { id: "p", type: "screen", x: 500, y: 400, values: {} },
      ],
      cables: [
        { from: "k", to: "mixer", port: "in" },
        { from: "k", to: "s", port: "lamp", rows: ["snare"], how: "strike", depth: 1, fall: 0.2 },
        { from: "s", to: "p", port: "image" },
      ],
    },
  };
  const { code } = compile(cleaned(project.patch), project.name);
  return { ...project, code, patch: { ...project.patch, code } };
};
if (part("snare")) {
  const t = await open("Living Cell");
  for (const snare of [false, true]) {
    await t.file(kit(snare));
    await t.page.locator("[data-module=vShader]").waitFor();
    const play = t.page.getByTitle("Play", { exact: true });
    if (await play.isVisible()) await play.click();
    await t.page.waitForTimeout(1200);
    let most = 0;
    for (let i = 0; i < 36; i++) {
      most = Math.max(most, (await t.face()).light);
      await t.page.waitForTimeout(60);
    }
    if (snare) assert.ok(most > 60, "the snare lights the lamp: " + most);
    else assert.ok(most < 12, "kick and hats leave it dark: " + most);
  }
  await t.page.context().close();
}

// Code out of a file waits for a yes. What is too heavy is stopped, and the picture goes on.
if (part("untrusted")) {
  const t = await open("Living Cell");
  const p = kit(false);
  Object.assign(p.patch.nodes[2].values.lab, { mode: "code", code: flat("0.9, 0.0, 0.0") });
  await t.file(p);
  await t.page.locator("[data-module=vShader]").waitFor();
  await t.page.waitForTimeout(1500);
  assert.ok((await t.face()).light < 12, "it has not run");
  await t.enter();
  await t.page.getByRole("tab", { name: "GLSL" }).click();
  await t.lab.getByRole("button", { name: "Run it" }).click();
  await t.until(async () => (await t.large()).print[0] > 120, "it runs once someone says so");
  await t.write("vec4 image(vec2 p) {\n  float x = p.x;\n  for (int i = 0; i < 60000 + int(time * 0.0001); i++) x = sin(x * 1.7 + p.y) + cos(x);\n  return vec4(x, 0, 1, 1);\n}");
  await t.until(async () => /too heavy|last version/i.test((await t.lab.locator(".state").allInnerTexts()).join("")), "it is stopped", 25000);
  // Nor does it start by itself when the page is opened again.
  await t.page.waitForTimeout(900);
  await t.page.reload();
  await t.page.locator(".lane").first().waitFor({ state: "attached", timeout: 30000 });
  await t.page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.enter();
  await t.page.getByRole("tab", { name: "GLSL" }).click();
  await t.until(async () => /too heavy|last version/i.test((await t.lab.locator(".state").allInnerTexts()).join("")), "it is still stopped");
  await t.write(flat("0.0, 0.9, 0.0"));
  await t.until(async () => (await t.large()).print[1] > 120, "and the next one plays", 15000);
  await t.page.context().close();
}

// The graphics card goes away and comes back, and the camera starts only when it is asked to.
if (part("lost")) {
  const t = await open("Living Cell");
  await t.enter();
  await t.until(async () => (await t.large()).light > 3, "painted");
  await t.page.waitForTimeout(6500);
  const many = await t.page.evaluate(() => window.contexts.length);
  await t.page.evaluate(() => window.contexts.forEach((c) => c.getExtension("WEBGL_lose_context")?.loseContext()));
  await t.until(() => t.page.evaluate((n) => window.contexts.length > n, many), "a new one is made");
  await t.page.locator(".lab .view canvas").evaluate((c) => c.getContext("2d").clearRect(0, 0, c.width, c.height));
  await t.until(async () => (await t.large()).light > 3, "and the picture is back");
  await t.page.context().close();
}
if (part("camera") && !wk) {
  const t = await open("Living Cell");
  await t.enter();
  await t.add("Camera");
  const cam = t.node("camera");
  await cam.waitFor();
  await t.page.waitForTimeout(800);
  assert.match(await cam.innerText(), /Turn on the camera/, "it waits to be asked");
  await cam.getByRole("button", { name: "Turn on the camera" }).click();
  await t.until(async () => (await t.light(cam.locator("canvas"))).light > 10, "what it sees is in the node");
  await cam.locator(".name").click();
  await t.page.keyboard.press("Delete");
  await t.page.waitForTimeout(400);
  await t.page.keyboard.press("ControlOrMeta+z");
  await cam.waitFor();
  assert.match(await cam.innerText(), /Turn on the camera/, "it went off with its node");
  await t.page.context().close();
}

// Two fingers zoom, and the one that is left does nothing until it is lifted.
if (part("touch")) {
  const t = await open("Living Cell", { viewport: { width: 1180, height: 820 }, hasTouch: true });
  await t.enter();
  await t.page.waitForTimeout(600);
  const r = await t.lab.locator(".plane").evaluate(async (el) => {
    const view = () => el.querySelector(".world").style.transform,
      frame = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => f(view())))),
      node = el.querySelector("[data-node=circle]"),
      at = () => node.style.left,
      b = el.getBoundingClientRect();
    const send = (type, pointerId, x, y, to = el) => to.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: "touch", clientX: b.left + x, clientY: b.top + y, bubbles: true, cancelable: true }));
    const n = node.getBoundingClientRect(),
      nx = n.left - b.left + 20,
      ny = n.top - b.top + 6,
      start = await frame(),
      place = at();
    // The first finger lands on a node, which must not be carried along.
    send("pointerdown", 1, nx, ny, node);
    send("pointerdown", 2, nx + 200, ny);
    send("pointermove", 2, nx + 300, ny);
    send("pointermove", 1, nx - 60, ny);
    const zoom = await frame();
    send("pointerup", 2, nx + 300, ny);
    send("pointermove", 1, nx + 80, ny + 90);
    const drift = await frame();
    send("pointerup", 1, nx + 80, ny + 90);
    const still = await frame();
    return { start, zoom, drift, still, place, after: at() };
  });
  assert.notEqual(r.zoom, r.start, "it zooms");
  assert.equal(r.drift, r.zoom, "the last finger does not pan");
  assert.equal(r.still, r.zoom);
  assert.equal(r.after, r.place, "and nothing was dragged");
  await t.page.context().close();
}

// What a buffer remembers grows, looks the same large and small, and can be forgotten.
if (part("buffer")) {
  const t = await open("Coral Garden");
  await t.page.getByTitle("Play", { exact: true }).click();
  await t.until(async () => (await t.face()).light > 4, "it grows in Patch");
  await t.enter();
  await t.until(async () => (await t.large()).light > 8, "it goes on growing in the Lab");
  await t.until(async () => (await t.light(t.node("buffer").locator("canvas"))).light > 4, "the buffer shows what it holds");
  const made = await t.made(),
    grown = (await t.large()).light;
  await t.page.getByTitle("Forget everything it remembers").click();
  await t.page.waitForTimeout(250);
  assert.ok((await t.large()).light < grown * 0.6, "it can begin again");
  assert.equal(await t.made(), made, "and nothing was compiled");
  await t.page.context().close();
}

// A node with code of its own: sockets follow the text, and mistakes have a line.
if (part("node")) {
  const t = await open("Molten Letters");
  await t.enter();
  await t.start("Empty graph");
  await t.add("GLSL");
  const own = t.node("glsl"),
    drawer = t.lab.locator(".drawer");
  await drawer.locator(".cm-content").waitFor();
  assert.deepEqual(await own.locator("[data-in]").evaluateAll((l) => l.map((e) => e.dataset.in)), ["p", "count", "bend"]);
  await t.write("vec4 mine(vec2 p, float red, vec4 other) {\n  return vec4(red, 0, 0, 1);\n}");
  await t.until(async () => (await own.locator("[data-in]").count()) === 3 && (await own.locator("[data-in=other]").count()) === 1, "the sockets follow the text");
  const from = await own.locator("[data-out]").boundingBox(),
    to = await t.node("output").locator("[data-in]").boundingBox();
  await t.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await t.page.mouse.down();
  await t.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await t.page.mouse.up();
  await t.until(async () => (await t.large()).light > 20, "it is painted");
  const good = await t.large();
  await t.write("vec4 mine(vec2 p, float red, vec4 other) {\n  return vec4(red, 0, 0, 1) * nothing;\n}");
  await drawer.locator(".faults", { hasText: "line 2" }).waitFor();
  assert.ok(apart(await t.large(), good) < 4, "the last one that worked is still there");
  await t.write("vec4 mine(vec2 p, float red");
  await drawer.locator(".faults").waitFor();
  assert.equal(await own.locator("[data-in]").count(), 3, "the sockets stay while it is written");
  await t.page.context().close();
}

// Shaders are kept for other projects, and one can be varied and brought back.
if (part("gallery")) {
  const t = await open("Mercury");
  await t.enter();
  await t.until(async () => (await t.large()).light > 3, "the body is painted");
  const values = () => t.lab.locator(".node").allInnerTexts(),
    first = await values();
  await t.page.getByRole("button", { name: "Vary" }).click();
  await t.page.waitForTimeout(300);
  assert.notDeepEqual(await values(), first);
  await t.lab.getByTitle("Undo", { exact: true }).click();
  await t.page.waitForTimeout(300);
  assert.deepEqual(await values(), first, "undo brings the values back");
  await t.page.getByLabel("Name of the shader").fill("My metal");
  await t.page.getByLabel("Name of the shader").press("Enter");
  await t.page.getByTitle("Keep this shader in the gallery").click();
  await t.page.locator(".notice", { hasText: "My metal is in the gallery" }).waitFor();
  await t.start("Empty graph");
  await t.until(async () => (await t.lab.locator(".node").count()) === 1, "empty");
  await t.start("My metal");
  await t.until(async () => (await t.node("render").count()) === 1, "it came back");
  await t.page.getByRole("button", { name: "Gallery", exact: true }).click();
  for (const img of await t.page.locator(".shaders img").all()) await t.until(() => img.evaluate((i) => i.complete && i.naturalWidth > 0), "every card has its picture");
  t.page.once("dialog", (d) => d.accept());
  await t.page.getByLabel("Remove My metal").click();
  assert.equal(await t.page.locator(".shaders .own").count(), 0);
  await t.page.context().close();
}

// Code from elsewhere, with names that are taken here.
if (part("toy")) {
  const t = await open("Molten Letters");
  await t.enter();
  await t.start("Write GLSL");
  await t.write(`#define PI 3.14159
const float TAU = 6.2831;
float beat(float t) { return 0.5 + 0.5 * sin(t); }
vec3 palette(float t) { return vec3(1.0, beat(t * PI), 0.0); }
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  float time = iTime * 0.5;
  fragColor = vec4(uv.x > 0.5 ? palette(time) : texture(iChannel0, uv).rgb * 0.0, 1.0);
}`);
  // Red to the right and nothing to the left: the corner is where it is over there.
  const red = async (x) => (await t.large()).print[(9 * 32 + x) * 3];
  await t.until(async () => (await red(28)) > 150 && (await red(4)) < 20, "it is painted the right way round");
  assert.equal(await t.lab.locator(".faults").count(), 0);
  await t.write("void mainImage(out vec4 c, in vec2 f) {\n  c = vec4(wrong);\n}");
  await t.lab.locator(".faults", { hasText: "line 2" }).waitFor();
  await t.page.context().close();
}

await b.close();
assert.deepEqual(failures, []);
console.log("PASS Shader Lab" + (only.length ? ": " + only.join(", ") : "") + (wk ? " in WebKit" : ""));
