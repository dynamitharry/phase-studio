// Portables with a case of their own: designed, played, kept and handed on.
// Parts can be named: data design play targets screens steps pedal midi player many. The first needs no browser.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { unzipSync } from "fflate";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const wk = process.argv.includes("--webkit"),
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  wants = (name) => !asked.length || asked.includes(name),
  here = (p) => fileURLToPath(new URL(p, import.meta.url));

// --- without a browser ---------------------------------------------------------------
async function studio() {
  const out = await build({
    stdin: {
      contents: `
        export * as cases from "$lib/portable/case";
        export * as looks from "$lib/portable/look";
        export * as arrange from "$lib/portable/arrange";
        export * as lanes from "$lib/portable/lanes";
        export * as ports from "$lib/portable/ports";
        export * as draft from "$lib/portable/draft";
        export * as machine from "$lib/portable/machine";
        export * as portable from "$lib/portable/portable";
        export * as shelves from "$lib/portable/shelf";
        export * as panel from "$lib/panel/panel";
        export * as graph from "$lib/patch/graph";
        export { compile } from "$lib/patch/compile";
        export { textsOf } from "$lib/patch/lab/host";
      `,
      resolveDir: here("."), loader: "ts",
    },
    bundle: true, write: false, format: "esm", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"],
    alias: { $lib: here("./src/lib") }, external: ["@strudel/web", "idb-keyval", "$app/paths", "$app/environment"], define: { "import.meta.env.DEV": "false" },
    banner: { js: "const $state = Object.assign((v) => v, { raw: (v) => v, snapshot: (v) => v }), $derived = Object.assign((v) => v, { by: (f) => f() }), $effect = () => {};" },
    plugins: [{ name: "no-studio", setup(b) {
      b.onResolve({ filter: /^(@strudel\/web|idb-keyval)$/ }, (a) => ({ path: a.path, namespace: "none" }));
      b.onResolve({ filter: /(^|\/)engine$/ }, (a) => ((a.path.startsWith("$lib/") ? here("./src/lib/" + a.path.slice(5)) : resolve(a.resolveDir, a.path)) === here("./src/lib/engine") ? { path: "engine", namespace: "none" } : undefined));
      b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "const f = () => {}; module.exports = new Proxy(f, { get: (_, k) => (k === '__esModule' ? true : k === 'then' ? undefined : f) });", loader: "js" }));
    } }],
  });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
}
if (wants("data")) {
  const { cases, looks, arrange, lanes, ports, draft, machine, portable, shelves, panel, graph, compile, textsOf } = await studio();
  const plain = (v) => JSON.parse(JSON.stringify(v)),
    code = (p) => compile(p).code.replace(/^.*\n/, ""),
    called = (name) => shelves.factory.map((f) => f.make()).find((k) => k.name === name),
    designed = ["Tin Shed", "Glass Eel", "Rust", "Caravan"].map(called);

  // Whatever comes in, a case comes out that can be drawn, or none.
  for (const bad of [null, 5, "x", [], {}, { parts: 5 }, { parts: [], version: 0 }]) assert.equal(cases.cleanedCase(bad), undefined);
  const odd = cases.cleanedCase({ w: 1e9, h: -4, shape: "constructor", material: "gold", shell: "red", seed: "x", pages: [{ id: "a" }, { id: "a" }, 5, { id: "<b>" }], parts: [
    { type: "knob", id: "k", x: -50, y: 9999, w: 1e9, dests: [{ to: "node/a/b", from: 9 }, { to: "master" }, {}], style: "toString", colour: "url(x)", page: "gone" },
    { type: "bomb", id: "z" }, { type: "knob", id: "k" }, { type: "label", id: "l", label: "y".repeat(999), size: NaN },
    { type: "display", id: "d", screen: { shows: "movie", feeds: { ok: "strike", bad: "javascript", "a b": "note", part: "part/k" } } },
    { type: "sequencer", id: "s", lanes: [{ node: "n", row: 99 }, {}, 4], form: "spiral", cols: 0, tools: ["force", "burn"] },
    { type: "button", id: "b", act: "page/nowhere" }, { type: "button", id: "b2", act: "page/a" }, { type: "socket", id: "o", port: { io: "side", node: "n", key: "in" } } ] });
  assert.deepEqual([odd.w, odd.h, odd.shape, odd.material, odd.pages.length, odd.parts.map((k) => k.id).join()], [1400, 120, "box", "plastic", 1, "k,l,d,s,b,b2,o"]);
  const [k, l, d, s, b, b2, o] = odd.parts;
  assert.ok(k.x === 0 && k.w <= odd.w && k.y + k.h <= odd.h && k.style === "cap" && !k.colour && k.page === "");
  assert.deepEqual([k.dests.length, k.dests[0].from], [1, 1]);
  assert.ok(l.label.length === 60 && l.size > 0);
  assert.deepEqual(d.screen, { shows: "little", feeds: { ok: "strike", part: "part/k" } });
  assert.deepEqual([s.lanes, s.form, s.cols, s.tools], [[{ node: "n", row: 4 }], "rows", 2, ["step", "force"]]);
  assert.deepEqual([b.act, b2.act, o.port.io], [undefined, "page/a", "in"]);
  assert.deepEqual(cases.cleanedCase(plain(odd)), odd, "Cleaned twice is cleaned once");
  assert.equal(cases.cleanedCase({ parts: Array.from({ length: 999 }, (_, i) => ({ type: "knob", id: "q" + i })) }).parts.length, cases.MOST_PARTS);
  // A case from before has nothing new in it.
  assert.deepEqual(looks.cleanedLook({ body: "lime", critter: "moth" }), { body: "lime", critter: "moth" });
  assert.deepEqual(looks.cleanedLook({ body: "lime", critter: "moth", case: { parts: 1 } }), { body: "lime", critter: "moth" });

  // The four that come with Phase, through a file, a project and a copy.
  for (const it of designed) {
    const base = graph.blank(), one = portable.unpacked(base, it), two = portable.unpacked(one.patch, it), g = two.patch.groups[1], look = g.look.case;
    assert.deepEqual(cases.cleanedCase(plain(look)), look, it.name + " is as clean as anybody's");
    assert.deepEqual(graph.cleaned(plain(two.patch)).groups, two.patch.groups, it.name + " is kept in a project");
    const back = portable.fromFile(portable.toFile(portable.packed(two.patch, two.id))), again = portable.unpacked(base, back);
    assert.equal(code(again.patch), code(one.patch), it.name + " sounds the same from a file");
    assert.ok(portable.toFile(it).length < 90000, it.name + " is a small file: " + portable.toFile(it).length);
    // Every address leads to a module of its own, also in the second copy.
    for (const { patch, id } of [one, two, again]) {
      const mine = patch.groups.find((q) => q.id === id), at = portsOf(patch, mine);
      for (const q of mine.look.case.parts) {
        for (const t of q.dests) assert.ok(portable.dialAt(patch, mine, t.to), `${it.name}: ${q.label} leads to ${t.to}`);
        for (const t of q.lanes ?? []) assert.ok(mine.members.includes(t.node) && lanes.rowOf(patch, t), it.name + " has its steps");
        if (q.play?.node) assert.ok(portable.players(patch, mine).some((n) => n.id === q.play.node));
        if (q.screen?.of) assert.ok(mine.members.includes(q.screen.of));
        if (q.port) assert.ok(at.includes(ports.portName(q.port)), it.name + " has its sockets");
        if (q.act?.startsWith("page/")) assert.ok(mine.look.case.pages.some((x) => "page/" + x.id === q.act));
      }
    }
    // The case that comes with Phase is still there underneath.
    assert.ok(portable.dialsOf(one.patch, one.patch.groups[0]).length === 4);
    const drawn = draft.drafted(one.patch, one.patch.groups[0]);
    assert.deepEqual(cases.cleanedCase(plain(drawn)), drawn, "A first sketch is a case as good as any");
  }
  function portsOf(p, g) { return ports.portsOf(p, g).map(ports.portName); }
  // Opened, changed inside and closed again. Nothing on the case is lost, and what is gone is still known.
  {
    const { patch, id } = portable.unpacked(graph.blank(), called("Glass Eel")), g = patch.groups[0],
      loose = graph.opened(patch, id), shut = graph.closed({ ...loose, nodes: loose.nodes.map((n) => (n.type === "filter" ? { ...n, values: { ...n.values, cutoff: 500 } } : n)) }, id);
    assert.deepEqual(shut.groups.find((q) => q.id === id).look, g.look);
    const cut = graph.kept({ ...patch, nodes: patch.nodes.filter((n) => n.type !== "filter"), cables: patch.cables.filter((c) => graph.find(patch, c.from).type !== "filter" && graph.find(patch, c.to).type !== "filter") }),
      after = cut.groups[0], open = after.look.case.parts.find((q) => q.label === "open");
    assert.equal(open.dests.length, 3, "What it was connected to is remembered");
    assert.equal(open.dests.filter((q) => !portable.dialAt(cut, after, q.to)).length, 2, "And seen to be gone");
  }
  // Laying out.
  {
    let c = cases.blankCase({ w: 400, h: 300 });
    for (const [id, x, y, w, h] of [["a", 20, 20, 60, 60], ["b", 111, 45, 40, 80], ["c", 300, 90, 50, 50]]) c.parts.push(cases.part("knob", { id, x, y, w, h }));
    const at = (q, id) => { const n = q.parts.find((k) => k.id === id); return [n.x, n.y, n.w, n.h]; };
    assert.deepEqual(["a", "b", "c"].map((i) => at(arrange.aligned(c, ["a", "b", "c"], "top"), i)[1]), [20, 20, 20]);
    assert.deepEqual(["a", "b", "c"].map((i) => at(arrange.aligned(c, ["a", "b", "c"], "right"), i)[0]), [290, 310, 300]);
    const even = arrange.spread(c, ["a", "b", "c"], "x");
    assert.equal(at(even, "b")[0] - 80, at(even, "c")[0] - at(even, "b")[0] - 40);
    assert.deepEqual(at(arrange.shifted(c, ["a", "c"], 900, 0), "a"), [70, 20, 60, 60], "Together, and never over the edge");
    const near = arrange.snapped({ x: 111, y: 45, w: 40, h: 80 }, -29, -23, arrange.linesOf(c, [c.parts[0]]), 6);
    assert.deepEqual([111 + near.dx, 45 + near.dy, near.guides.length], [80, 20, 2], "It stops at its neighbour");
    assert.deepEqual([arrange.snapped({ x: 0, y: 0, w: 9, h: 9 }, 5.3, 7.1, { x: [], y: [] }, 0).dx], [5.3], "Unless it is told not to");
    assert.equal(arrange.layered(c, ["a"], "up").parts.map((k) => k.id).join(""), "bac");
    assert.equal(arrange.layered(c, ["a", "b"], "up").parts.map((k) => k.id).join(""), "cab");
    assert.equal(arrange.layered(c, ["c"], "back").parts.map((k) => k.id).join(""), "cab");
    const from = arrange.around(c.parts), big = arrange.stretched(c, ["a", "b", "c"], from, { ...from, w: from.w / 2, h: from.h });
    assert.ok(big.parts.every((k) => k.x >= from.x && k.x + k.w <= from.x + from.w && k.w >= 28));
    assert.equal(arrange.doubled(c, ["a", "b"]).look.parts.length, 5);
    for (const q of arrange.resized(c, 200, 200).parts) assert.ok(q.x + q.w <= 200 && q.y + q.h <= 200);
    const shown = { ...c, parts: [...c.parts, cases.part("display", { id: "d", screen: { shows: "shader", feeds: { x: "part/a", y: "note" } } })] };
    assert.deepEqual(arrange.removed(shown, ["a"]).parts.at(-1).screen.feeds, { y: "note" }, "A screen forgets a control that is gone");
    for (const t of cases.types) { const q = arrange.placedIn(c, "", cases.part(t.type)).parts.at(-1); assert.ok(q.x >= 0 && q.x + q.w <= c.w && q.y + q.h <= c.h, t.title + " fits"); }
  }
  // Several things on one control, each in a way of its own.
  {
    const e = panel.dest("node/a/b", "y", { from: 0.8, till: 0.2, curve: 0.5 });
    for (const u of [0, 0.25, 0.7, 1]) assert.ok(Math.abs(panel.placeOf(e, panel.reached(e, u)) - u) < 1e-9);
  }
  // Steps: a length for each row, a pace, a swing. What was made before says the same as before.
  {
    const lead = called("Pip"), was = code(portable.unpacked(graph.blank(), lead).patch);
    assert.ok(!/swingBy|\.slow\(16\/|undefined|NaN/.test(was), was);
    const old = plain(lead); for (const n of old.patch.nodes) if (n.type === "steps") delete n.values.beat, delete n.values.swing;
    assert.equal(code(portable.unpacked(graph.blank(), portable.cleanedPortable(old)).patch), was, "Old steps are heard as they were");
    const knock = called("Knock"), drums = code(portable.unpacked(graph.blank(), knock).patch), before = plain(knock);
    for (const n of before.patch.nodes) if (n.type === "drums") delete n.values.beat;
    assert.equal(code(portable.unpacked(graph.blank(), portable.cleanedPortable(before)).patch), drums, "And old drums");
    assert.match(drums, /swingBy\(0\.12, 8\)/);
    const p = lead.patch, n = p.nodes.find((q) => q.type === "steps"), row = () => lanes.rowOf(q, { node: n.id, row: 0 });
    let q = p; const put = (more) => (q = { ...q, nodes: q.nodes.map((k) => (k.id === n.id ? { ...k, values: { ...k.values, ...more } } : k)) });
    assert.equal(row().pace, 16);
    put(lanes.lengthened(row(), 12));
    assert.deepEqual([row().long, row().pace], [12, 16], "A shorter row is not a faster one");
    assert.match(code(portable.unpacked(graph.blank(), { ...lead, patch: q }).patch), /\.slow\(12\/16\)/);
    assert.deepEqual([0, 0.5, 0.75, 1].map((t) => lanes.stepNow(row(), t)), [0, 8, 0, 4], "It comes round after twelve");
    put(lanes.paced(8)), put(lanes.swayed(0.3));
    assert.match(code(portable.unpacked(graph.blank(), { ...lead, patch: q }).patch), /\.slow\(12\/8\)\.swingBy\(0?\.3, 4\)/);
    put(lanes.changed(row(), 3, { on: true, note: 5, force: 0.4, chance: 0.5, roll: 3 }));
    assert.deepEqual(row().cells[3], { on: true, force: 0.4, chance: 0.5, roll: 3, note: 5 });
    assert.ok(/undefined|NaN/.test(code(portable.unpacked(graph.blank(), { ...lead, patch: q }).patch)) === false);
    put(lanes.changed(row(), 3, { on: false }));
    assert.equal(row().cells[3].on, false);
    const kit = knock.patch.nodes.find((k) => k.type === "drums"), hats = { ...lanes.rowOf(knock.patch, { node: kit.id, row: 3 }) };
    const next = { ...knock.patch, nodes: knock.patch.nodes.map((k) => (k.id === kit.id ? { ...k, values: { ...k.values, ...lanes.changed(hats, 1, { on: true, roll: 2 }), ...lanes.lengthened(hats, 7), ...lanes.paced(12) } } : k)) };
    assert.deepEqual([lanes.rowOf(next, { node: kit.id, row: 3 }).long, lanes.rowOf(next, { node: kit.id, row: 0 }).long, lanes.rowOf(next, { node: kit.id, row: 0 }).pace], [7, 16, 12]);
    assert.match(code(portable.unpacked(graph.blank(), { ...knock, patch: next }).patch), /7\/12/);
  }
  // A pedal takes in the sound of another machine, and it is heard through it and not beside it.
  {
    const pip = portable.unpacked(graph.blank(), called("Pip")), both = portable.unpacked(pip.patch, called("Rust")), g = (id) => both.patch.groups.find((q) => q.id === id), rust = g(both.id);
    assert.ok(portable.pedal(both.patch, rust) && !portable.pedal(both.patch, g(pip.id)));
    assert.equal(portable.voiceOf(both.patch, rust), undefined);
    const ways = ports.portsOf(both.patch, rust), into = ways.find((q) => q.io === "in" && q.kind === "sound"), out = ports.portsOf(both.patch, g(pip.id)).find((q) => q.io === "out" && q.kind === "sound");
    assert.ok(into && ways.some((q) => q.io === "out" && q.kind === "sound") && ways.some((q) => q.kind === "control"));
    const next = ports.plugged(both.patch, out, into);
    assert.ok(next.cables.some((c) => c.from === out.node && c.to === into.node) && !next.cables.some((c) => c.from === out.node && c.to === "mixer"));
    assert.equal(next.cables.filter((c) => c.to === "mixer").length, 1);
    assert.match(code(next), /shape|distort|drive/i, code(next));
    assert.equal(ports.plugged(next, ports.portsOf(next, rust).find((q) => q.io === "out" && q.kind === "sound"), into), undefined, "Never round in a circle");
    const loose = ports.unplugged(next, next.cables.find((c) => c.to === into.node));
    assert.ok(loose.cables.some((c) => c.from === out.node && c.to === "mixer"), "Pulled out, it is in the mixer again");
    assert.equal(portable.carries(both.patch, rust.members), true);
    const fx = graph.starting("delay"), alone = { ...graph.blank(), nodes: [...graph.blank().nodes, { id: "e", type: "delay", x: 0, y: 0, values: fx }] };
    assert.ok(portable.carries(alone, ["e"]) && portable.encased(alone, ["e"], "Echo"), "One effect is enough");
  }
  // Code in an animation is not run before somebody has said yes.
  {
    const pip = called("Pip"), g = portable.groupOf(pip.patch), made = draft.withPicture(pip.patch, g, draft.animations.find((a) => a.name === "Blocks").make()),
      it = portable.fromFile(portable.toFile({ ...pip, patch: made.patch })), lab = (q) => q.patch.nodes.find((n) => n.type === "vShader").values.lab;
    assert.equal(lab(it).guest, true);
    assert.match(portable.handwritten(it)[0].values.code, /vec4 image/);
    assert.equal(lab(portable.allowed(it)).guest, undefined);
    for (const a of draft.animations) { const w = a.make(); assert.ok(textsOf(w).paint.length > 500); for (const key of Object.keys(a.feeds)) assert.ok(w.params.some((q) => q.key === key), a.name + " has " + key); }
  }
  assert.deepEqual([machine.noteOf({ note: 60 }), machine.noteOf({ note: "c4" }), machine.noteOf("Bb3"), machine.noteOf({})], [60, 60, 58, undefined]);
  console.log("ok data");
}

// --- in a browser ------------------------------------------------------------------------
const parts = ["design", "play", "targets", "screens", "steps", "pedal", "midi", "player", "many"].filter(wants);
if (parts.length) {
  const b = await (wk
    ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
    : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required", ...(asked.includes("many") ? [] : ["--mute-audio"])] }));
  const url = process.env.URL || "http://localhost:5173",
    failures = [],
    part = async (name, run) => wants(name) && (await run(), console.log("ok", name));
  /** Listens to what goes to the speakers, and counts what is asked of the graphics card. */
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
    const get = HTMLCanvasElement.prototype.getContext, seen = new Set();
    window.cards = 0;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      if (kind === "webgl2" && !seen.has(this)) seen.add(this), window.cards++;
      return get.call(this, kind, ...rest);
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.casts = new Map();
    CanvasRenderingContext2D.prototype.drawImage = function (...a) {
      if (this.canvas.dataset.shows === "shader") casts.set(this.canvas, (casts.get(this.canvas) ?? 0) + 1);
      return draw.apply(this, a);
    };
  };
  const until = async (what, says, ms = 9000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } };
  async function fresh(size, context) {
    context ??= await b.newContext({ viewport: size ?? { width: 1280, height: 820 }, hasTouch: true, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => failures.push(e.message));
    await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
    await page.addInitScript(ears);
    await page.goto(url);
    await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator("button", { hasText: "Start with one synth" }).click();
    await page.locator('[data-module="mixer"]').waitFor({ state: "attached" });
    await page.waitForTimeout(400);
    return page;
  }
  const shelf = async (page) => { if (!(await page.getByRole("button", { name: "Try Pip" }).count())) await page.getByRole("button", { name: "Portables", exact: true }).click(); await page.getByRole("button", { name: "Try Pip" }).click(); },
    item = (page, name) => page.locator("aside .item", { hasText: name }),
    /** Put it in the patch and open it large. */
    own = async (page, name) => { await shelf(page), await item(page, name).last().click(), await page.getByRole("button", { name: "Add to patch" }).click(), await page.locator(".portable.picked").waitFor(), await page.locator(".portable .title", { hasText: name }).last().dblclick(), await page.getByRole("button", { name: "Save & Share" }).waitFor(), await page.waitForTimeout(300); },
    sheet = (page) => page.getByRole("button", { name: "Save & Share" }).click(),
    design = (page) => page.locator(".views button", { hasText: "Design" }).click(),
    playing = (page) => page.locator(".views button", { hasText: "Play" }).click(),
    control = (page, name) => page.locator(".case").getByRole("slider", { name, exact: true }),
    at = async (page, name) => +(await control(page, name).getAttribute("aria-valuenow")),
    lit = (page) => page.locator(".key.lit, .pad.lit").count(),
    place = (page, sel) => page.locator(sel).evaluate((el) => ["left", "top", "width", "height"].map((k) => Math.round(parseFloat(el.style[k])))),
    code = async (page) => (await page.evaluate(() => new Promise((done, no) => { const q = indexedDB.open("keyval-store"); q.onerror = no; q.onsuccess = () => { const s = q.result.transaction("keyval").objectStore("keyval").getAll(); s.onsuccess = () => done(JSON.stringify(s.result)); }; }))),
    drag = async (page, box, dx, dy, steps = 6) => { const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]; await page.mouse.move(x, y), await page.mouse.down(), await page.mouse.move(x + dx, y + dy, { steps }), await page.mouse.up(); };
  const finger = (page, sel, id, type, fx = 0.5, fy = 0.8) => page.evaluate(([sel, id, type, fx, fy]) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.x + r.width * fx, y = r.y + r.height * fy;
    (el.closest(".touch, button, .turner, .rows") ?? el).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: 1 }));
  }, [sel, id, type, fx, fy]);
  void code;

  try {
    await part("design", async () => {
      const page = await fresh();
      await own(page, "Pip");
      await design(page);
      const all = page.locator(".sheet .over"), side = page.getByRole("complementary", { name: "Settings" });
      const many = await all.count();
      assert.ok(many >= 10, "The ready-made case has become parts: " + many);
      // One knob, dragged. It stops at a line, and one step back is the whole of it.
      const first = page.locator('.over[title="tone"]'), sel = '.over[title="tone"]', from = await place(page, sel);
      await drag(page, await first.boundingBox(), 37, 61);
      const to = await place(page, sel);
      assert.ok(to[0] > from[0] + 20 && to[1] > from[1] + 40, `It is moved: ${from} ${to}`);
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await until(async () => (await place(page, sel)).join() === from.join(), "One step back");
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      await until(async () => (await place(page, sel)).join() === to.join(), "And forward");
      // A finger that is taken away by the system leaves everything as it was.
      await first.evaluate((el) => { const r = el.getBoundingClientRect(), say = (type, dx) => (type === "pointerdown" ? el : document.querySelector(".sheet")).dispatchEvent(new PointerEvent(type, { pointerId: 9, clientX: r.x + 9 + dx, clientY: r.y + 9, bubbles: true, cancelable: true })); say("pointerdown", 0), say("pointermove", 90), say("pointercancel", 90); });
      await page.waitForTimeout(150);
      assert.deepEqual(await place(page, sel), to);
      // Several at once: lined up, spread, made larger, laid on top.
      await first.click(), await page.locator('.over[title="bite"]').click({ modifiers: ["Shift"] }), await page.locator('.over[title="metal"]').click({ modifiers: ["Shift"] });
      await side.getByText("3 parts").waitFor();
      await side.getByRole("button", { name: "Line up at the top" }).click();
      await until(async () => new Set(await Promise.all(["tone", "bite", "metal"].map(async (t) => (await place(page, `.over[title="${t}"]`))[1]))).size === 1, "Lined up at the top");
      await side.getByRole("button", { name: "Spread sideways" }).click();
      const w = (await place(page, sel))[2];
      await drag(page, await page.locator('.pull[data-edge="se"]').boundingBox(), 50, 40);
      await until(async () => (await place(page, sel))[2] > w, "They grow together");
      await side.getByRole("button", { name: "To the front" }).click();
      await until(async () => (await all.last().getAttribute("title")) !== "Keys" && ["tone", "bite", "metal"].includes(await all.last().getAttribute("title")), "On top");
      await page.keyboard.press("Escape");
      // A square drawn on the case takes what it touches.
      const stage = await page.locator(".designer .stage").boundingBox();
      await page.mouse.move(stage.x + 4, stage.y + 4), await page.mouse.down(), await page.mouse.move(stage.x + stage.width - 4, stage.y + stage.height - 4, { steps: 5 }), await page.mouse.up();
      await side.getByText(`${many} parts`).waitFor();
      await page.keyboard.press("Escape");
      // Something new, and what it moves.
      await page.getByRole("toolbar", { name: "Parts to add" }).getByText("Knob").click();
      await until(async () => (await all.count()) === many + 1, "A knob more");
      await side.getByText("It moves nothing yet").waitFor();
      await side.getByRole("button", { name: "Choose what it moves" }).click();
      await page.getByLabel("Search for a value").fill("amount"), await page.keyboard.press("Enter");
      await side.locator(".dest").waitFor();
      assert.equal(await page.locator('.over.on').getAttribute("title"), "snap", "It is called what it moves");
      // From the list onto the case.
      const chip = await page.getByRole("toolbar", { name: "Parts to add" }).getByText("Label").boundingBox(), mid = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 };
      await page.mouse.move(chip.x + 20, chip.y + 10), await page.mouse.down(), await page.mouse.move(mid.x, mid.y, { steps: 6 }), await page.mouse.up();
      await until(async () => (await all.count()) === many + 2, "Let go on the case");
      await side.getByLabel("Words").fill("MY OWN BOX"), await side.getByLabel("Words").press("Tab");
      // The case itself.
      await page.keyboard.press("Escape"), await page.locator(".designer .stage").click({ position: { x: 3, y: 3 } });
      const shot = () => page.locator(".case > .shell").evaluate((c) => { const d = c.getContext("2d").getImageData(c.width >> 1, 60, 60, 60).data; return d.reduce((n, v, i) => (n * 31 + v * (i % 7)) % 1e9, 7); });
      const looks = new Set([await shot()]);
      for (const m of ["metal", "wood", "glass", "plastic"]) { await side.getByLabel("Made of").selectOption(m), await page.waitForTimeout(150), looks.add(await shot()); }
      assert.ok(looks.size >= 4, "Each is made of something else");
      await side.getByLabel("Made of").selectOption("wood"), await page.waitForTimeout(150);
      const grain = await shot();
      await side.getByRole("button", { name: "Another piece of the same" }).click(), await page.waitForTimeout(200);
      assert.notEqual(await shot(), grain, "No two pieces are alike");
      await side.getByLabel("Shape").selectOption("cut");
      // Pages.
      await page.getByRole("button", { name: "New page" }).click();
      await page.getByRole("toolbar", { name: "Parts to add" }).getByText("Fader").click();
      await until(async () => (await all.count()) === many + 3, "On the new page is what is on all of them, and the new one");
      await page.locator(".pages").getByRole("button", { name: "1", exact: true }).click();
      await until(async () => (await all.count()) === many + 2, "And not on the first");
      // Played, nothing can be moved.
      await playing(page);
      assert.equal(await page.locator(".sheet .over, .pull").count(), 0);
      await page.locator(".case .words", { hasText: "MY OWN BOX" }).waitFor();
      await page.keyboard.down("a"), await until(async () => (await lit(page)) === 1, "Its keys play"), await page.keyboard.up("a");
      // Out in a file, in by another browser, and still there after a reload.
      await sheet(page);
      const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a file" }).click()]), file = await readFile(await d.path());
      await page.waitForTimeout(1300), await page.reload();
      await page.locator(".lane").nth(0).waitFor({ timeout: 30000 });
      await page.getByRole("button", { name: "Patch", exact: true }).click();
      await page.locator(".portable .title").dblclick();
      await page.locator(".case .words", { hasText: "MY OWN BOX" }).waitFor();
      await page.context().close();
      const far = await fresh();
      await shelf(far);
      const [c] = await Promise.all([far.waitForEvent("filechooser"), far.getByRole("button", { name: "Open a file" }).click()]);
      await c.setFiles({ name: "x.portable.json", mimeType: "application/json", buffer: file });
      await far.locator(".case .words", { hasText: "MY OWN BOX" }).waitFor();
      // One that is not in a patch yet can be designed too, with a way back.
      await design(far), await far.locator('.over[title="bite"]').click(), await far.keyboard.press("Delete");
      await until(async () => (await far.locator('.over[title="bite"]').count()) === 0, "Taken away");
      await far.getByRole("button", { name: "Undo", exact: true }).click();
      await until(async () => (await far.locator('.over[title="bite"]').count()) === 1, "And back");
      await far.context().close();
    });

    await part("play", async () => {
      const page = await fresh();
      await own(page, "Glass Eel");
      for (const [i, n] of [50, 53, 57].entries()) await finger(page, `[data-note="${n}"]`, 11 + i, "pointerdown");
      await until(async () => (await lit(page)) === 3, "Three fingers");
      await page.waitForTimeout(250);
      assert.ok((await page.evaluate(() => listen(400))).loud > 0.002, "They are heard");
      await finger(page, '[data-note="53"]', 12, "pointercancel");
      await until(async () => (await lit(page)) === 2, "One is taken away by the system");
      await finger(page, '[data-note="55"]', 13, "pointermove");
      await until(async () => (await page.locator('[data-note="55"].lit').count()) === 1 && (await lit(page)) === 2, "One slides on");
      await page.evaluate(() => dispatchEvent(new Event("blur")));
      await until(async () => (await lit(page)) === 0, "Another window lets go of everything");
      await page.locator(".case").getByRole("button", { name: "hold" }).click();
      await finger(page, '[data-note="50"]', 21, "pointerdown"), await finger(page, '[data-note="50"]', 21, "pointerup");
      await until(async () => (await lit(page)) === 1, "Held by itself");
      await page.locator(".case").getByRole("button", { name: "hold" }).click();
      await until(async () => (await lit(page)) === 0, "And let go");
      const c = await page.locator(".key").first().getAttribute("data-note");
      await page.keyboard.press("x");
      await until(async () => +(await page.locator(".key").first().getAttribute("data-note")) === +c + 12, "An octave up");
      // Pages. What is held on one is let go when another is turned to.
      await page.locator(".view .back").click();
      await own(page, "Caravan");
      await page.locator(".case").getByRole("button", { name: "bass", exact: true }).click();
      await page.locator('.case[data-page="bass"]').waitFor();
      const key = `[data-note="${await page.locator(".key").nth(4).getAttribute("data-note")}"]`;
      await finger(page, key, 31, "pointerdown");
      await until(async () => (await lit(page)) === 1, "A key on the second page");
      await page.locator(".case").getByRole("button", { name: "lead", exact: true }).click();
      await page.locator('.case[data-page="lead"]').waitFor();
      await page.waitForTimeout(1400);
      assert.ok((await page.evaluate(() => listen(400))).loud < 1e-3, "It is silent on the next page");
      await finger(page, '[data-pad="0"]', 32, "pointerdown");
      await until(async () => (await lit(page)) >= 1, "A chord on one pad");
      await finger(page, '[data-pad="0"]', 32, "pointerup");
      await until(async () => (await lit(page)) === 0, "Let go");
      await page.context().close();
    });

    await part("targets", async () => {
      const page = await fresh();
      await own(page, "Tin Shed");
      // A button that is held moves two things at once, each its own way, and lets go of both.
      const choke = page.locator(".case").getByRole("button", { name: "choke" }), [tone, edge] = [await at(page, "tone"), await at(page, "edge")];
      const box = await choke.boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20), await page.mouse.down();
      await until(async () => (await at(page, "tone")) < 15 && (await at(page, "edge")) > 70, "One goes down and the other up");
      await page.locator(".told").waitFor();
      assert.match(await page.locator(".told").innerText(), /tone[\s\S]*bite/i, "It says what it does to both");
      await page.mouse.up();
      await until(async () => (await at(page, "tone")) > 90 && (await at(page, "edge")) < 20, "And both come back");
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await until(async () => (await at(page, "tone")) === tone && (await at(page, "edge")) === edge, "One step back is all of it");
      // Another knob for one more thing, turned around, while the value is shown.
      await design(page);
      await page.locator('.over[title="dirt"]').click();
      const side = page.getByRole("complementary", { name: "Settings" });
      await side.getByRole("button", { name: "Connect one more thing" }).click();
      await page.getByLabel("Search for a value").fill("tone"), await page.keyboard.press("Enter");
      await side.locator(".dest").nth(1).waitFor();
      await side.locator(".dest").nth(1).getByRole("button", { name: "Turn around" }).click();
      assert.match(await side.locator("[data-live]").nth(1).innerText(), /now, the control at \d+%/);
      await side.locator(".dest").nth(1).getByRole("slider", { name: "Curve" }).fill("0.5");
      await playing(page);
      const dirt = await control(page, "dirt").boundingBox();
      await drag(page, dirt, 0, 260);
      await until(async () => (await at(page, "dirt")) === 0 && (await at(page, "tone")) > 95, "Down with one is up with the other");
      await drag(page, dirt, 0, -260);
      await until(async () => (await at(page, "dirt")) === 100 && (await at(page, "tone")) === 0, "And the other way");
      // The module it moved goes away in the patch. It is seen, and mended where it is.
      await sheet(page), await page.getByRole("button", { name: "Look inside" }).click();
      await page.locator('[data-module="filter"] .title').last().click();
      await page.waitForTimeout(200), await page.keyboard.press("Delete");
      await page.getByRole("button", { name: "Close Tin Shed" }).or(page.locator("button", { hasText: "Close Tin Shed" })).first().click().catch(async () => { await page.locator('[data-module="drums"] .title').last().click(); await page.locator("button", { hasText: "Close Tin Shed" }).first().click(); });
      await page.locator(".portable .title", { hasText: "Tin Shed" }).dblclick();
      await design(page);
      await until(async () => (await page.locator(".over.lost").count()) === 4, "Four have lost something: " + (await page.locator(".over.lost").count()));
      await page.locator('.over[title="tone"]').click();
      await side.locator(".dest.gone").waitFor();
      await side.getByRole("button", { name: "Change connection 1" }).click();
      await page.getByLabel("Search for a value").fill("swing"), await page.keyboard.press("Enter");
      await until(async () => (await side.locator(".dest.gone").count()) === 0 && (await page.locator(".over.lost").count()) === 3, "It is mended");
      await page.context().close();
    });

    await part("screens", async () => {
      const page = await fresh();
      const cards = await page.evaluate(() => window.cards);
      await own(page, "Glass Eel");
      const screen = page.locator('canvas[data-shows="shader"]').first(),
        look = () => screen.evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2]; return sum / (d.length / 4); });
      await until(async () => (await look()) > 3, "The animation is painted", 15000);
      await page.waitForTimeout(700);
      const calm = await look();
      let most = 0;
      for (let i = 0; i < 6; i++) { await page.keyboard.press("d"); for (let j = 0; j < 4; j++) { await page.waitForTimeout(35); most = Math.max(most, Math.abs((await look()) - calm)); } }
      assert.ok(most > calm * 0.04, `Every note is seen: ${calm} ${most}`);
      // It is an ordinary shader. It is changed in Shader Lab, and one comes back to the case.
      await design(page), await page.locator('.over[title="Display"]').click();
      const side = page.getByRole("complementary", { name: "Settings" });
      assert.equal(await side.getByLabel("Strike", { exact: false }).first().inputValue(), "strike");
      await side.getByRole("button", { name: "Change it in Shader Lab" }).click();
      await page.getByTitle("Back to the patch").click();
      await page.locator(".designer").waitFor();
      // Another one, written by hand.
      await page.locator('.over[title="Display"]').click();
      await side.getByRole("button", { name: "Blocks", exact: true }).click();
      await until(async () => (await side.getByLabel("Painted by").locator("option").count()) === 2, "It is one of the modules in the case");
      await playing(page);
      await until(async () => (await look()) > 3, "And it is painted", 15000);
      // Other screens need no shader.
      await item(page, "Tin Shed").click();
      await page.locator('canvas[data-shows="level"]').waitFor();
      assert.ok((await page.evaluate(() => window.cards)) - cards <= 2, "All of them share one graphics context");
      await page.context().close();
      // Somebody else's code waits for a yes.
      const far = await fresh();
      await shelf(far), await item(far, "Glass Eel").click();
      await sheet(far);
      const [d] = await Promise.all([far.waitForEvent("download"), far.getByRole("button", { name: "Save a file" }).click()]), it = JSON.parse(await readFile(await d.path(), "utf8")), n = it.patch.nodes.find((k) => k.type === "vShader");
      await far.locator(".sharing").getByLabel("Close").click();
      Object.assign(n.values.lab, { mode: "code", code: "vec4 image(vec2 p) { return vec4(0.9, 0.1, 0.2, 1); }" }), (it.id = "red"), (it.name = it.patch.groups[0].name = "Red");
      const send = async () => { const [c] = await Promise.all([far.waitForEvent("filechooser"), far.getByRole("button", { name: "Open a file" }).click()]); await c.setFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(it)) }); await far.getByText("has code of its own").waitFor(); };
      await send();
      assert.match(await far.locator("dialog[open]").innerText(), /vec4 image/);
      await far.keyboard.press("Escape"), await far.waitForTimeout(200);
      assert.equal(await far.getByLabel("Name of the portable").inputValue(), "Glass Eel");
      await send(), await far.locator("dialog[open]").getByRole("button", { name: "Open it" }).click();
      await until(async () => far.locator('canvas[data-shows="shader"]').evaluate((c) => { if (!c.width) return false; const q = c.getContext("2d").getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return q[0] > 150 && q[1] < 130; }), "Then it is painted", 15000);
      await far.context().close();
    });

    await part("steps", async () => {
      const page = await fresh();
      await own(page, "Tin Shed");
      const step = (row, i) => page.locator(`[data-lane="${row}"][data-step="${i}"]`), tool = (name) => page.locator(".choices").getByRole("button", { name, exact: true }).click(), on = (row, i) => step(row, i).getAttribute("aria-pressed");
      assert.equal(await on(2, 0), "false");
      // A finger that is drawn along sets every step on the way, as one change.
      const [a, z] = [await step(2, 0).boundingBox(), await step(2, 5).boundingBox()];
      await page.mouse.move(a.x + 9, a.y + 9), await page.mouse.down(), await page.mouse.move(z.x + 9, z.y + 9, { steps: 14 }), await page.mouse.up();
      await until(async () => (await Promise.all([0, 1, 2, 3, 4, 5].map((i) => on(2, i)))).every((v) => v === "true"), "Six claps");
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await until(async () => (await on(2, 3)) === "false", "One step back is all six");
      await tool("Ratchet");
      await drag(page, await step(0, 0).boundingBox(), 0, -45);
      await until(async () => /step 1, [3-7] times/.test(await step(0, 0).getAttribute("aria-label")), "It strikes several times");
      await tool("Chance");
      await drag(page, await step(0, 8).boundingBox(), 0, 45);
      await until(async () => /step 9, [3-6]\d%/.test(await step(0, 8).getAttribute("aria-label")), "It comes now and then: " + (await step(0, 8).getAttribute("aria-label")));
      await tool("Length"), await step(1, 9).click();
      await until(async () => (await step(1, 10).getAttribute("class")).includes("beyond") && !(await step(0, 10).getAttribute("class")).includes("beyond"), "One row is shorter than the others");
      await tool("Time");
      await page.getByRole("button", { name: "Fewer steps in a bar" }).click();
      await until(async () => (await page.locator(".time output").innerText()) === "12", "Twelve in a bar");
      await tool("On");
      // It goes along, each row at its own length.
      await page.locator(".transport .play").click();
      await page.locator(".step.now").first().waitFor();
      await until(async () => { const v = await page.evaluate(() => [0, 1].map((r) => +(document.querySelector(`[data-lane="${r}"].now`)?.dataset.step ?? -1))); return v[0] !== v[1]; }, "The rows part from each other", 12000);
      assert.ok((await page.evaluate(() => listen(700))).loud > 0.003, "It is heard");
      await page.locator(".transport").getByRole("button", { name: "Stop" }).click();
      // Written by playing, one after the other.
      const write = page.locator(".case").getByRole("button", { name: "write" });
      await write.click();
      for (const k of ["s", "s", "d"]) await page.keyboard.press(k), await page.waitForTimeout(80);
      await until(async () => (await on(1, 0)) === "true" && (await on(1, 1)) === "true" && (await on(2, 2)) === "true", "What is played lands in the steps");
      await write.click();
      // The code that plays says the same.
      await page.locator(".workspaces button", { hasText: "Code" }).click();
      await until(async () => /\/12/.test(await page.locator(".cm-content").first().innerText()), "The code has the new pace");
      await page.getByRole("button", { name: "Patch", exact: true }).click();
      if (await page.locator(".view .back").count()) await page.locator(".view .back").click();
      // Melody, in a ring and in a square.
      await own(page, "Glass Eel");
      assert.equal(await page.locator("path.step").count(), 12);
      await tool("Length"), await finger(page, 'path[data-step="7"]', 5, "pointerdown", 0.5, 0.5), await finger(page, 'path[data-step="7"]', 5, "pointerup", 0.5, 0.5);
      await tool("On");
      await until(async () => (await page.locator("path.step").count()) === 8, "Eight around the ring");
      await page.locator('path[data-step="1"]').press("Enter");
      await until(async () => (await on(0, 1)) === "true", "By the keyboard too");
      await page.context().close();
    });

    await part("pedal", async () => {
      const page = await fresh();
      await own(page, "Pip"), await page.locator(".view .back").click();
      await own(page, "Rust");
      // It asks for no voice, and shows where sound goes in.
      assert.equal(await page.getByText("NO SOUND").count(), 0);
      const hole = page.locator('[data-port^="in/"]');
      assert.match(await page.locator('.case [data-port^="out/"]').getAttribute("title"), /to the mixer/);
      await hole.click();
      const list = page.getByRole("dialog", { name: "sound in" });
      await list.getByRole("button", { name: /Pip/ }).click();
      await page.locator('[data-port^="in/"].plugged').waitFor();
      await list.getByRole("button", { name: "Close" }).click();
      await page.locator(".transport .play").click();
      await page.waitForTimeout(2600);
      const hear = () => page.evaluate(() => listen(2200)), clean = control(page, "tone");
      const before = await hear();
      assert.ok(before.loud > 0.002, "The other machine is heard through it");
      await drag(page, await clean.boundingBox(), 0, 220);
      await until(async () => (await at(page, "tone")) === 0, "Turned down");
      await page.waitForTimeout(1500);
      const after = await hear();
      assert.ok(after.bright < before.bright * 0.8, `And its tone is changed by it: ${before.bright} ${after.bright}`);
      // The foot switch stays, and moves two things.
      const foot = page.locator(".case").getByRole("button", { name: /and/ });
      const was = await foot.getAttribute("aria-pressed");
      await foot.click();
      await until(async () => (await foot.getAttribute("aria-pressed")) !== was, "It stays where it is put");
      // Inside, changed, and closed again: the case is as it was.
      await sheet(page), await page.getByRole("button", { name: "Look inside" }).click();
      await page.locator('[data-module="delay"] .title').last().click();
      await page.locator("button", { hasText: "Close Rust" }).first().click();
      await page.locator(".portable .title", { hasText: "Rust" }).dblclick();
      await page.locator('[data-port^="in/"].plugged').waitFor();
      assert.equal(await at(page, "tone"), 0);
      await design(page);
      assert.equal(await page.locator(".over.lost").count(), 0, "Nothing is lost");
      await playing(page);
      await page.locator('[data-port^="in/"]').click();
      await list.getByRole("button", { name: /Pip/ }).click();
      await until(async () => (await page.locator('[data-port^="in/"].plugged').count()) === 0, "Pulled out");
      assert.match(await page.evaluate(() => "" + document.querySelector('[data-port^="in/"]').title), /nothing in it/);
      await page.context().close();
      // Any effect can get a case, by itself.
      const solo = await fresh();
      await solo.locator("button.add").click(), await solo.getByLabel("Find a module").fill("delay"), await solo.keyboard.press("Enter");
      await solo.locator('[data-module="delay"] .title').first().click();
      await solo.getByRole("button", { name: "Portable", exact: true }).click(), await solo.getByRole("button", { name: "Create", exact: true }).click();
      await solo.getByLabel("Name of the portable").waitFor();
      await design(solo);
      assert.ok((await solo.locator(".sheet .over").count()) >= 3);
      await solo.context().close();
    });

    await part("midi", async () => {
      // A keyboard with a cable, as the browser tells of it, plays the machine that is open.
      const context = await b.newContext({ viewport: { width: 1280, height: 820 }, hasTouch: true });
      await context.addInitScript(() => {
        const input = { state: "connected", name: "Little Keys", onmidimessage: null };
        navigator.requestMIDIAccess = async () => ({ inputs: new Map([["a", input]]), onstatechange: null });
        window.wire = (...data) => input.onmidimessage({ data: new Uint8Array(data) });
      });
      const page = await fresh(undefined, context);
      await page.locator(".workspaces button", { hasText: "Code" }).click();
      await page.locator(".tabs button", { hasText: "MIDI" }).click();
      await page.getByRole("button", { name: "Connect MIDI" }).click();
      await page.getByText("Little Keys").first().waitFor();
      await page.locator(".workspaces button", { hasText: "Patch" }).click();
      await own(page, "Glass Eel");
      const key = +(await page.locator(".key").nth(4).getAttribute("data-note"));
      await page.evaluate((n) => wire(144, n, 100), key);
      await until(async () => (await lit(page)) === 1, "The key goes down on the case");
      assert.ok((await page.evaluate(() => listen(500))).loud > 0.002, "And it is heard");
      await page.evaluate((n) => wire(128, n, 0), key);
      await until(async () => (await lit(page)) === 0, "And up");
      await page.waitForTimeout(2500);
      assert.ok((await page.evaluate(() => listen(400))).loud < 0.002, "Nothing is left on");
      await context.close();
    });

    await part("player", async () => {
      // On a panel, and out in a site of its own: the same case, pages, keys and animation.
      const page = await fresh({ width: 1180, height: 820 });
      await own(page, "Caravan"), await sheet(page), await page.getByRole("button", { name: "To the panel" }).click(), await page.getByText("is on the panel").waitFor(), await page.waitForTimeout(500);
      await page.locator(".workspaces button", { hasText: "Panel" }).click();
      const works = async (page) => {
        await page.locator('.case[data-page="drums"]').waitFor();
        assert.equal(await page.locator(".control.broken").count(), 0);
        await page.locator(".case").getByRole("button", { name: "bass", exact: true }).click();
        const key = `[data-note="${await page.locator(".key").nth(2).getAttribute("data-note")}"]`;
        await finger(page, key, 41, "pointerdown");
        await until(async () => (await lit(page)) === 1, "A key is held");
        await page.waitForTimeout(150);
        assert.ok((await page.evaluate(() => listen(400))).loud > 0.002, "It is heard");
        await page.locator(".case").getByRole("button", { name: "mix", exact: true }).click();
        await page.locator('.case[data-page="mix"]').waitFor();
        const box = await control(page, "drums").boundingBox();
        await drag(page, box, 0, 260);
        await until(async () => (await at(page, "drums")) < 5, "A fader is turned down: " + (await at(page, "drums")));
        await until(async () => page.locator('canvas[data-shows="shader"]').evaluate((c) => c.width > 8 && c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 < 3 && v > 40)), "The animation is painted", 15000);
      };
      await page.getByRole("button", { name: "Perform" }).click();
      await works(page);
      await page.getByRole("button", { name: "Hold to edit" }).press("Enter");
      await page.getByRole("button", { name: "Export" }).click(), await page.getByText("Player (.zip)").click(), await page.getByText("Make the file").click();
      const link = page.locator("a.go");
      await link.waitFor();
      const [d] = await Promise.all([page.waitForEvent("download"), link.click()]), files = unzipSync(new Uint8Array(await readFile(await d.path()))), root = Object.keys(files)[0].split("/")[0];
      await page.context().close();
      const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2" },
        server = createServer((q, a) => { const path = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html", f = files[root + "/" + path]; f ? a.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f)) : a.writeHead(404).end(); });
      await new Promise((r) => server.listen(0, "127.0.0.1", r));
      try {
        const context = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true }), p = await context.newPage();
        p.setDefaultTimeout(12000), p.on("pageerror", (e) => failures.push("player: " + e.message));
        await p.addInitScript(ears), await p.goto(`http://127.0.0.1:${server.address().port}/`);
        await p.locator(".enter").click();
        await until(async () => (await p.locator("main").getAttribute("data-status")) === "Playing", "It plays", 12000);
        await p.locator(".step.now").first().waitFor();
        await p.getByRole("button", { name: "Stop", exact: true }).click();
        await works(p);
        await context.close();
      } finally {
        server.close();
      }
    });

    await part("many", async () => {
      // Six machines on one panel, all of them playing. The screens slow down, and the sound does not.
      const page = await fresh({ width: 1440, height: 900 });
      for (const name of ["Glass Eel", "Glass Eel", "Glass Eel", "Glass Eel", "Glass Eel", "Tin Shed"]) {
        await own(page, name), await sheet(page), await page.getByRole("button", { name: "To the panel" }).click(), await page.getByText(/is on the panel/).first().waitFor(), await page.locator(".view .back").click(), await page.waitForTimeout(200);
      }
      await page.locator(".workspaces button", { hasText: "Panel" }).click();
      await until(async () => (await page.locator(".control .case").count()) === 6, "Six machines on the panel");
      await page.evaluate(() => {
        // Nobody asks for this on a panel: they lie in rows, so that all of them are seen at once.
        [...document.querySelectorAll(".control[data-control=portable]")].forEach((el, i) => Object.assign(el.style, { position: "fixed", left: (i % 3) * 460 + "px", top: 180 + Math.floor(i / 3) * 330 + "px", width: "450px", height: "320px", zIndex: 9 }));
      });
      await page.locator(".transport .play").click();
      await page.waitForTimeout(5000);
      const rate = await page.evaluate(async () => {
        const live = () => [...document.querySelectorAll('canvas[data-shows="shader"]')].map((c) => casts.get(c) ?? 0), a = live(), stats = [...heardBy.keys()][0].playbackStats, was = stats && [stats.underrunEvents ?? stats.fallbackFramesEvents, stats.underrunDuration ?? stats.fallbackFramesDuration];
        await new Promise((r) => setTimeout(r, 8000));
        return { per: live().map((v, i) => (v - a[i]) / 8), lost: stats && [(stats.underrunEvents ?? stats.fallbackFramesEvents) - was[0], (stats.underrunDuration ?? stats.fallbackFramesDuration) - was[1]] };
      });
      console.log("   pictures a second", rate.per.map((v) => v.toFixed(1)).join(" "), "sound lost", rate.lost?.join(" ") ?? "not told by this browser");
      assert.ok(rate.per.length === 5 && rate.per.every((v) => v > 0.8 && v < 13), "They are painted seldom when there are many");
      if (rate.lost) assert.equal(rate.lost[0], 0, "And no sound is lost");
      assert.ok((await page.evaluate(() => listen(500))).loud > 0.003);
      await page.context().close();
    });
    assert.deepEqual(failures, []);
  } finally {
    await b.close();
  }
}
console.log("PASS portables by design");
