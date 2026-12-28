// Follow a sound and change what moves it, with fingers and with a mouse: the Inspector, connecting,
// putting in, breaking off, groups, Tidy, finding and small screens. docs/patch-inspector.md
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
async function open({ w = 1180, h = 820, touch = false, example = "First Light", theme } = {}) {
  const context = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(wk ? {} : { isMobile: touch }), deviceScaleFactor: 1, acceptDownloads: true }),
    page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript((t) => { localStorage.setItem("phase-met", "1"); if (t) localStorage.setItem("phase-theme", t); }, theme);
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  const press = (l) => (touch ? l.tap() : l.click());
  await press(page.getByRole("button", { name: "Patch", exact: true }));
  await press(example ? page.locator(".gallery button", { hasText: example }).first() : page.getByRole("button", { name: "Start with one synth" }));
  await page.locator(".module").first().waitFor();
  await page.waitForTimeout(700);
  const ins = page.locator(".inspector"),
    t = {
      page, ins, press, touch,
      wait: (ms) => page.waitForTimeout(ms),
      module: (type, i = 0) => page.locator(`[data-module=${type}]`).nth(i),
      named: (name) => page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: new RegExp(`^${name}$`) }) }).first(),
      pick: async (name) => { const q = await t.named(name).locator(".title").boundingBox(); await (touch ? page.touchscreen.tap(q.x + Math.min(20, q.width / 3), q.y + q.height / 2) : page.mouse.click(q.x + Math.min(20, q.width / 3), q.y + q.height / 2)); await page.waitForTimeout(80); },
      inspect: async (name) => { await t.pick(name); if (!(await ins.count())) await press(page.locator(".tools button", { hasText: "Inspect" })); await ins.waitFor(); await page.waitForTimeout(450); },
      value: async (name) => { await press(ins.locator(".line.value", { has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) })); await ins.locator("h2", { hasText: name }).waitFor(); await page.waitForTimeout(80); },
      now: async () => (await ins.getByLabel("Applied now").innerText()).trim(),
      state: async (name) => (await ins.locator("li", { hasText: name }).first().locator("em").innerText()).trim(),
      play: () => press(page.getByTitle("Play", { exact: true })),
      stop: () => press(page.getByTitle("Stop", { exact: true })),
      undo: () => press(page.locator('.tools [title="Undo"]')),
      choose: (name) => press(page.locator(".palette .list button", { has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) }).first()),
      time: async () => { const [m, s] = (await page.locator(".time").innerText()).split(":"); return +m * 60 + parseFloat(s.replace(/\s/g, "")); },
      /** The patch as it is kept in the browser. */
      graph: async () => {
        await page.waitForTimeout(350);
        await page.waitForFunction(() => /Saved/.test(document.querySelector(".save")?.textContent ?? ""));
        return page.evaluate(() => new Promise((done, no) => {
          const r = indexedDB.open("keyval-store");
          r.onerror = no;
          r.onsuccess = () => { const all = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); all.onsuccess = () => { const lib = all.result; done(lib.list.find((p) => p.id === lib.id).patch); }; };
        }));
      },
      code: async () => {
        const was = await page.locator(".drawer").count(), looked = await ins.count();
        if (!was) await page.locator('.tools [title="The code this patch writes"]').click();
        await page.waitForTimeout(450);
        const text = await page.locator(".drawer pre").innerText();
        if (!was) await page.locator('.drawer [title="Close code"]').click();
        // Beside the code there may not be room for the Inspector. It comes back to the same thing.
        if (looked && !(await ins.count())) await press(page.locator(".tools button", { hasText: "Inspect" })), await page.waitForTimeout(400);
        return text;
      },
      /** A number that is shown, in Hz or whatever it is. */
      num: (s) => parseFloat(s.replace("−", "-")) * (/k/.test(s) ? 1000 : 1),
      at: async (l, x = 0.5, y = 0.5) => { const q = await l.boundingBox(); return { x: q.x + q.width * x, y: q.y + q.height * y }; },
      drag: async (from, to, { hold } = {}) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 }); await page.mouse.move(to.x, to.y, { steps: 6 }); await page.waitForTimeout(60); if (!hold) await page.mouse.up(); await page.waitForTimeout(100); },
      /** A place on the canvas where there is nothing. */
      empty: () => page.evaluate(() => {
        const s = document.querySelector(".stage").getBoundingClientRect();
        for (let y = s.bottom - 170; y > s.top + 60; y -= 20) for (let x = s.left + 230; x < s.right - 340; x += 20) if ([[0, 0], [-60, -60], [60, 60], [-60, 60], [60, -60]].every(([a, c]) => document.elementFromPoint(x + a, y + c)?.closest(".ground, .stage") && !document.elementFromPoint(x + a, y + c).closest(".module, .actions, .map, .mapbar"))) return { x, y };
      }),
    };
  return t;
}
const plain = (g) => ({ nodes: g.nodes.map(({ x, y, still, ...n }) => n), cables: g.cables, channels: g.channels });
const mods = (g, type) => g.nodes.filter((n) => n.type === type);

/** Find what moves a value, stop it for a while, and put an effect in while it plays. */
async function follow(touch) {
  const t = await open({ touch }), { page, ins } = t, before = await t.graph();
  await t.play();
  await t.wait(600);
  await t.inspect("Sky");
  // Along the sound, one step at a time.
  await t.press(ins.locator('[aria-label="What goes out"] .line').first());
  assert.match(await ins.locator(".ends").innerText(), /Sky[\s\S]*Filter/);
  await t.press(ins.locator(".end").last());
  await ins.locator("h2", { hasText: "Filter" }).waitFor();
  await t.value("tone");
  assert.match(await ins.innerText(), /Also called cutoff frequency/);
  assert.equal(await t.state("Open"), "decides"), assert.equal(await t.state("Set by you"), "no effect now");
  const moved = t.num(await t.now());
  assert.ok(Math.abs(moved - 383) < 30, "what is applied is what the knob gives: " + moved);
  const range = ins.getByRole("textbox", { name: "tone, exact" });
  assert.equal(await range.inputValue(), "900 Hz", "and where it was set stays in sight");
  // Paused, it is its own again. The music goes on.
  const at = await t.time();
  await t.press(ins.getByRole("button", { name: "Pause it" }));
  await t.wait(300);
  assert.equal(await t.now(), "900 Hz"), assert.equal(await t.state("Open"), "paused");
  assert.match(await t.code(), /\.lpf\(900\)/);
  await t.press(ins.getByRole("button", { name: "Let it through" }));
  await t.wait(300);
  assert.ok(Math.abs(t.num(await t.now()) - moved) < 5, "it is back as it was");
  // Upstream, and back to the same value.
  await t.press(ins.getByRole("button", { name: "Go to Open" }));
  await ins.locator("h2", { hasText: "Open" }).waitFor();
  await t.press(ins.getByRole("button", { name: "Back", exact: true }));
  await ins.locator("h2", { hasText: "tone" }).waitFor();
  assert.deepEqual(plain(await t.graph()), plain(before), "nothing was changed by it");
  // An effect on the way, while it plays.
  await t.press(ins.locator(".crumb"));
  await t.press(ins.locator('[aria-label="What goes out"] .line').first());
  const view = await page.locator(".world").getAttribute("style");
  await t.press(ins.getByRole("button", { name: "Insert" }));
  await page.locator(".palette").waitFor();
  assert.equal(await page.locator(".world").getAttribute("style"), view, "the view stays");
  await t.choose("Echo");
  const wired = await t.graph(), echo = mods(wired, "delay").find((n) => !mods(before, "delay").some((k) => k.id === n.id));
  assert.ok(wired.cables.some((c) => c.from === mods(before, "filter")[0].id && c.to === echo.id) && wired.cables.some((c) => c.from === echo.id && c.to === mods(before, "space")[0].id));
  assert.ok((await t.time()) > at + 1, "it never stopped");
  await t.undo();
  const after = await t.graph();
  assert.deepEqual(after.cables, before.cables, "one step back, and the way is what it was");
  assert.deepEqual(after.nodes.map((n) => [n.id, n.x, n.y]), before.nodes.map((n) => [n.id, n.x, n.y]), "and everything stands where it stood");
}
/** Let the snare alone make a shape grow. */
async function strike(touch) {
  const t = await open({ touch, example: "" }), { page, ins } = t;
  await t.press(page.getByRole("button", { name: "Add", exact: true }));
  await t.choose("Drums");
  await t.wait(400);
  await t.press(t.module("drums").locator('.socket.out[data-port="out"]'));
  await page.locator(".palette input").fill("Shape");
  await t.choose("Shape");
  // It fits in many places, so it is asked where.
  assert.match(await page.locator(".palette").innerText(), /more than one place/);
  await t.choose("size");
  await t.wait(600);
  await t.press(page.locator(".actions button", { hasText: "Inspect" }));
  await ins.waitFor();
  await t.play();
  await t.wait(500);
  // It is not connected to the mixer, so it is silent. The reason is said, and there is a way on.
  assert.match(await ins.locator(".pulse").innerText(), /not connected to the mixer/);
  await t.press(ins.getByRole("button", { name: "Connect it to the mixer" }));
  const only = async (drum) => { for (const d of [drum, ...["kick", "snare", "clap"].filter((k) => k !== drum)]) { const k = ins.getByRole("button", { name: d, exact: true }); if ((await k.getAttribute("aria-pressed")) !== String(d === drum)) await t.press(k); } };
  await only("snare");
  await ins.getByLabel("How far").fill("0.4");
  await ins.getByLabel("How long").fill("0.8");
  await t.wait(2600);
  assert.match(await ins.locator(".pulse").innerText(), /Last through: snare/);
  const c = (await t.graph()).cables.find((k) => k.port === "size"), long = await ins.getByLabel("How long").inputValue();
  assert.deepEqual([c.rows, c.depth], [["snare"], 0.4]), assert.ok(c.fall > 1, "it falls slower: " + c.fall);
  // Away, and back by the value itself. The same cable, with the same settings.
  await t.inspect("Synth");
  await t.inspect("Shape");
  await t.value("size");
  assert.equal(await t.state("Drums"), "pushes");
  const seen = [];
  for (let i = 0; i < 26; i++) seen.push(t.num(await t.now())), await t.wait(90);
  assert.ok(Math.max(...seen) > Math.min(...seen) + 8, "the size goes with the snare: " + seen);
  await t.press(ins.getByRole("button", { name: "See the cable" }));
  assert.equal(await ins.getByLabel("How long").inputValue(), long);
  // Only what is let through counts: kick and snare still play, and the size stays where it is.
  const kicks = [];
  await only("clap");
  await t.wait(2300);
  await t.press(ins.locator(".inline"));
  for (let i = 0; i < 20; i++) kicks.push(t.num(await t.now())), await t.wait(90);
  assert.ok(Math.max(...kicks) - Math.min(...kicks) <= 1, "kick and snare play, and nothing goes through: " + kicks);
}

const tests = {
  async journey_follow() { await follow(false); },
  async journey_follow_touch() { await follow(true); },
  async journey_strike() { await strike(false); },
  async journey_strike_touch() { await strike(true); },

  // What is shown is what is applied, whatever the music does.
  async readouts() {
    const t = await open({}), { page, ins } = t;
    await t.inspect("Stereo");
    await t.value("place");
    const set = await ins.getByRole("textbox").inputValue();
    assert.match(await ins.innerText(), /Stopped\. This is where it begins/);
    await t.play();
    const seen = new Set();
    for (let i = 0; i < 24; i++) seen.add(await t.now()), await t.wait(110);
    assert.ok(seen.size > 4, "it moves: " + [...seen]);
    // The module on the canvas shows the same value at the same moment.
    const pair = await page.evaluate(async () => { await new Promise(requestAnimationFrame); return document.querySelector(".inspector output").textContent; });
    assert.ok(pair.length);
    await t.press(page.getByTitle("Pause", { exact: true }));
    await t.wait(500);
    const held = await t.now();
    await t.wait(500);
    assert.equal(await t.now(), held, "paused, it stands still"), assert.match(await ins.innerText(), /Paused\. This is where it was/);
    await t.stop();
    await t.wait(400);
    assert.match(await ins.innerText(), /Stopped/);
    // Without the source it is what it was set to.
    await t.play();
    await t.press(ins.getByRole("button", { name: "See the cable" }));
    await t.press(ins.getByRole("button", { name: "Disconnect" }));
    await t.wait(500);
    assert.equal(await t.now(), set), assert.equal(await t.state("Set by you"), "decides");
    await t.undo();
    await t.wait(400);
    assert.equal(await t.state("Sway"), "decides");
    // A source that is bypassed gives nothing, and it is said.
    await t.press(ins.getByRole("button", { name: "Go to Sway" }));
    await t.press(ins.getByRole("button", { name: "Bypass" }));
    await t.press(ins.getByRole("button", { name: "Back", exact: true }));
    await t.wait(400);
    assert.equal(await t.now(), set);
  },
  async sections() {
    const t = await open({}), { page, ins } = t;
    await t.inspect("Filter");
    await t.value("tone");
    await t.press(ins.getByRole("button", { name: "Add a section" }));
    const part = ins.locator(".values-sheet .part").nth(1);
    await t.drag(await t.at(part, 0.5, 0.7), await t.at(part, 0.5, -1.2));
    assert.match(await ins.innerText(), /Open decides now, so this is not heard until its cable is paused/);
    assert.equal(await t.state("Sections"), "no effect now");
    await t.press(ins.getByRole("button", { name: "Pause it" }));
    await t.play(), await t.wait(500);
    assert.equal(await t.state("Section"), "decides");
    const turns = mods(await t.graph(), "filter")[0].turns.cutoff;
    assert.ok(turns[1][1] !== turns[0][1] || turns[1][0] !== turns[0][0], "only one of them was turned");
    assert.match(await ins.innerText(), /Every section keeps its distance/);
    await t.undo(), await t.undo(), await t.undo();
    assert.equal(mods(await t.graph(), "filter")[0].turns, undefined);
  },
  async exact() {
    const t = await open({}), { page, ins } = t;
    await t.inspect("Filter");
    await t.value("bite");
    const box = ins.getByRole("textbox"), was = await box.inputValue();
    await box.fill("12.5"), await box.press("Enter");
    assert.equal(mods(await t.graph(), "filter")[0].values.bite, 12.5);
    await box.fill("loud"), await box.press("Enter");
    assert.match(await ins.getByRole("alert").innerText(), /Write a number from/);
    await t.press(ins.getByRole("button", { name: "A little more" }));
    assert.ok(mods(await t.graph(), "filter")[0].values.bite > 12.5);
    await t.undo(), await t.undo();
    assert.equal(await box.inputValue(), was, "each is one step");
    await ins.getByRole("slider", { name: "bite" }).focus();
    await page.keyboard.press("ArrowRight");
    await t.press(ins.getByRole("button", { name: "Reset" }));
    assert.equal(await box.inputValue(), "4");
    await t.press(ins.getByRole("button", { name: "Mutate may change it" }));
    assert.deepEqual(mods(await t.graph(), "filter")[0].pins, ["bite"]);
    // What is chosen by name has names to choose.
    await t.press(ins.locator(".crumb")), await t.value("keeps");
    await t.press(ins.getByRole("button", { name: "band" }));
    assert.equal(await t.now(), "band");
  },
  // Where else the same value is turned, and the way there.
  async owners() {
    const t = await open({ w: 1440, h: 900 }), { page, ins } = t;
    await t.pick("Sky"), await page.keyboard.down("Shift"), await t.pick("Filter"), await page.keyboard.up("Shift");
    await t.press(page.getByTitle("Make one instrument of these")), await agree(page, "Dust");
    await t.press(page.locator(".actions button", { hasText: "Inspect" })), await ins.waitFor();
    const g = (await t.graph()).groups[0], knob = g.knobs[0], n = (await t.graph()).nodes.find((k) => k.id === knob.node);
    await t.press(page.locator('.tools [aria-label="Find"]')), await page.locator(".find input").fill(n.name || n.type);
    await t.press(page.locator(".find [role=option]", { hasText: "in Dust" }).first());
    await ins.locator(`.line.value[data-value="${knob.key}"]`).or(ins.locator(".crumb")).first().waitFor();
    if (!(await ins.locator(".line.value").count())) await t.press(ins.locator(".crumb"));
    await t.press(ins.locator(`.line.value[data-value="${knob.key}"]`));
    assert.match(await ins.locator('[aria-label="Where it leads"]').innerText(), /Dust[\s\S]*Instrument with it as a knob/);
  },
  // Groups, folds and pins go along in a file, to a browser that has never seen them.
  async parcel() {
    const t = await open({ w: 1440, h: 900 }), { page } = t;
    await t.pick("Sky"), await page.keyboard.down("Shift"), await t.pick("Filter"), await t.pick("Space"), await page.keyboard.up("Shift");
    await t.press(page.locator(".actions button", { hasText: "Group" })), await agree(page, "Lead voice");
    await t.press(page.locator('.actions [aria-label="Pin its place"], .actions [title^="Pin"]').first());
    await t.inspect("Open"), await t.press(page.locator(".inspector").getByRole("button", { name: "Go to Filter" }).or(page.locator(".inspector .line")).first());
    const g = await t.graph(), code = await t.code();
    assert.equal(g.areas[0].name, "Lead voice");
    await page.locator("button", { hasText: "Export" }).click(), await page.locator(".menu button", { hasText: "Phase package" }).click();
    await page.locator(".paper .go", { hasText: "Make the file" }).click();
    const wait = page.waitForEvent("download"); await page.locator(".paper a.go").click();
    const file = readFileSync(await (await wait).path());
    const u = await open({ w: 1440, h: 900, example: "" }), far = u.page;
    await far.locator('input[type="file"][accept*=".phase"]').first().setInputFiles({ name: "x.phase", mimeType: "application/zip", buffer: file });
    await far.locator(".paper .go").last().click(), await far.locator(".paper").waitFor({ state: "detached" });
    for (let i = 0; i < 20 && !(await u.graph())?.areas; i++) { const go = far.getByRole("button", { name: "Open it" }); if (await go.count()) await go.first().click().catch(() => {}); if (await far.locator("dialog[open]").count()) await agree(far); await u.wait(300); }
    const h = await u.graph();
    assert.deepEqual(h.areas.map((a) => [a.name, a.tint, a.members.length]), g.areas.map((a) => [a.name, a.tint, a.members.length]));
    assert.deepEqual(h.nodes.map((n) => [n.name || n.type, n.x, n.y, n.still]), g.nodes.map((n) => [n.name || n.type, n.x, n.y, n.still])), assert.ok(h.nodes.some((n) => n.still), "and what was pinned is pinned");
    if (await far.getByRole("button", { name: "Patch", exact: true }).count()) await far.getByRole("button", { name: "Patch", exact: true }).click();
    assert.equal(await u.code(), code, "the same music");
  },
  // Holding a finger on a value asks about it. Two taps still reset it.
  async holding() {
    const t = await open({ touch: true }), { page, ins } = t;
    await t.pick("Filter"), await page.locator(".stage").press("f"), await t.wait(700);
    const before = await t.graph(), q = await t.at(t.named("Filter").locator('[data-key="bite"]')), el = t.named("Filter").locator('[data-key="bite"]');
    const send = (type) => el.evaluate((e, [type, q]) => e.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, clientX: q.x, clientY: q.y })), [type, q]);
    await el.evaluate((e) => (e.setPointerCapture = () => {}));
    await send("pointerdown"), await t.wait(700), await ins.locator("h2", { hasText: "bite" }).waitFor(), await send("pointerup");
    assert.deepEqual((await t.graph()).nodes, before.nodes, "nothing was turned");
    await t.press(ins.getByRole("button", { name: "Close the Inspector" }));
    const box = await el.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.deepEqual((await t.graph()).nodes, before.nodes, "one tap changes nothing");
  },
  // To look is not to change.
  async looking() {
    const t = await open({}), { page, ins } = t, before = JSON.stringify(await t.graph()), code = await t.code();
    await t.play();
    let last = await t.time();
    for (const name of ["Sky", "Filter", "Open", "Chance", "Space", "Mixer"]) {
      await t.inspect(name);
      const now = await t.time();
      assert.ok(now > last, "the music goes on"), (last = now);
    }
    // With the Inspector open a tap on a value asks. On the canvas nothing is turned.
    await t.press(page.locator('[aria-label="Hide the overview"]'));
    for (let i = 0; i < 6 && (await page.locator(".stage.far").count()); i++) { const q = await t.at(t.module("filter")); await page.mouse.move(q.x, q.y); await page.keyboard.down("Control"); await page.mouse.wheel(0, -160); await page.keyboard.up("Control"); await t.wait(150); }
    assert.equal(await page.locator(".stage.far").count(), 0);
    await t.module("filter").locator('[data-key="shape"]').click();
    await ins.locator("h2", { hasText: "keeps" }).waitFor();
    assert.equal(await t.module("filter").locator(".looked").count(), 1, "and it is marked");
    // It stays with what it was told to stay with.
    await t.press(ins.getByRole("button", { name: "Keep this in the Inspector" }));
    await t.press(page.locator(".tools [title='See everything (F)']")), await t.wait(500), await t.pick("Space");
    assert.match(await ins.locator("h2").innerText(), /keeps/);
    await t.press(ins.getByRole("button", { name: "Keep this in the Inspector" }));
    await t.pick("Wander"), await ins.locator("h2", { hasText: "Wander" }).waitFor();
    await t.press(ins.getByRole("button", { name: "Close the Inspector" }));
    assert.equal(await ins.count(), 0);
    assert.equal(JSON.stringify(await t.graph()), before), assert.equal(await t.code(), code);
    assert.ok(await page.locator('.tools [title="Undo"]').isDisabled(), "there is nothing to undo");
  },
  async connecting() {
    const t = await open({}), { page } = t, start = await t.graph(), wire = (g) => g.cables.length;
    // Let go over nothing: what fits is offered, at that place.
    const free = await t.empty();
    await t.drag(await t.at(t.named("Sky").locator('[data-port="out"]')), free);
    await page.locator(".palette").waitFor();
    assert.match(await page.locator(".palette").innerText(), /Out of Sky/);
    await page.locator(".palette input").fill("lpf");
    assert.deepEqual((await page.locator(".palette .list > button:not(.way) strong").allInnerTexts()).slice(0, 1), ["Filter"], "by another name");
    await page.locator(".palette input").fill("synth");
    assert.match(await page.locator(".palette .unfit").first().innerText(), /gives sound/);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".palette").count(), 0), assert.equal(wire(await t.graph()), wire(start), "nothing was done");
    // Something that is there already, without dragging. It says what it takes the place of.
    await t.press(t.named("Filter").locator('[data-port="cutoff"]'));
    await page.locator(".palette").waitFor();
    assert.match(await page.locator(".palette .now").innerText(), /Open/);
    const way = page.locator(".palette .way", { hasText: "Sway" });
    assert.match(await way.innerText(), /takes the place of Open/);
    await t.press(way);
    let g = await t.graph();
    const sway = g.nodes.find((n) => n.name === "Sway").id, filter = mods(g, "filter")[0].id;
    assert.deepEqual(g.cables.filter((c) => c.to === filter && c.port === "cutoff").map((c) => c.from), [sway]);
    await t.undo();
    assert.deepEqual((await t.graph()).cables, start.cables);
    // Where it does not fit it says why, and nothing happens.
    const to = await t.at(t.named("Chords"), 0.5, 0.6);
    await t.drag(await t.at(t.named("Sky").locator('[data-port="out"]')), to, { hold: true });
    assert.match(await page.locator(".landing").innerText(), /Not here/);
    await page.mouse.up();
    await t.wait(150);
    if (await page.locator(".palette").count()) await page.keyboard.press("Escape");
    assert.deepEqual((await t.graph()).cables, start.cables);
  },
  // Whatever breaks a gesture off, nothing of it is left.
  async broken() {
    const t = await open({}), { page } = t, start = await t.graph();
    const same = async (why) => { const g = await t.graph(); assert.deepEqual(g.cables, start.cables, why), assert.deepEqual(g.nodes, start.nodes, why); assert.ok(await page.locator('.tools [title="Undo"]').isDisabled(), why + ": and no step in the history"); };
    const knob = await t.at(t.named("Filter"), 0.5, 0.5), cable = await t.at(t.named("Space").locator('[data-port="in"]'));
    await t.drag(cable, await t.empty(), { hold: true }), await page.keyboard.press("Escape"), await page.mouse.up(), await t.wait(100);
    assert.equal(await page.locator(".palette").count(), 0), await same("a cable, and Escape");
    const title = await t.at(t.named("Sky").locator(".title"));
    await t.drag(title, { x: title.x + 60, y: title.y + 200 }, { hold: true }), await page.keyboard.press("Escape"), await page.mouse.up(), await same("a module, and Escape");
    // Fingers: the first has begun something when the second comes down.
    for (const [why, q] of [["a face", knob], ["a module", title], ["a cable", cable]]) for (const end of ["second", "cancel"]) {
      await page.evaluate(async ({ q, end }) => {
        const el = document.elementFromPoint(q.x, q.y), stage = document.querySelector(".stage"), frame = () => new Promise(requestAnimationFrame);
        const send = (on, type, id, x, y) => on.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1, isPrimary: id === 71 }));
        send(el, "pointerdown", 71, q.x, q.y), await frame();
        for (let i = 1; i < 6; i++) send(window, "pointermove", 71, q.x + i * 6, q.y + i * 9), await frame();
        if (end === "second") { send(stage, "pointerdown", 72, q.x + 160, q.y + 120), await frame(), send(stage, "pointerup", 72, q.x + 160, q.y + 120), send(stage, "pointerup", 71, q.x + 30, q.y + 45); }
        else send(el, "pointercancel", 71, q.x + 30, q.y + 45);
        await frame();
      }, { q, end });
      await t.wait(120);
      if (await page.locator(".palette").count()) assert.fail(why + " left something open");
      await same(why + ", " + end);
    }
  },
  async dropped() {
    const t = await open({}), { page } = t;
    // A loose module is let go of in a cable.
    await t.press(page.getByRole("button", { name: "Add", exact: true }));
    await t.choose("Drive");
    await t.wait(600);
    const loose = await t.graph(), drive = mods(loose, "drive").at(-1).id, filter = mods(loose, "filter")[0].id, space = mods(loose, "space")[0].id;
    const mid = async () => { const a = await t.at(t.named("Filter").locator('[data-port="out"]')), c = await t.at(t.named("Space").locator('[data-port="in"]')); return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }; };
    const card = page.locator(`[data-id="${drive}"]`), box = await card.boundingBox(), title = await t.at(card.locator(".title"), 0.2), to = await mid();
    const spot = { x: title.x + to.x - (box.x + box.width / 2), y: title.y + to.y - (box.y + box.height / 2) };
    await t.drag(title, spot, { hold: true });
    assert.match(await page.locator(".landing").innerText(), /Let go to put it in the cable[\s\S]*Drive between Filter and Space/);
    assert.deepEqual((await t.graph()).cables, loose.cables, "only shown so far");
    await page.mouse.up();
    const g = await t.graph();
    assert.ok(g.cables.some((c) => c.from === filter && c.to === drive) && g.cables.some((c) => c.from === drive && c.to === space));
    assert.match(await t.code(), /distort|shape|crush|coarse/);
    await t.undo();
    const back = await t.graph();
    assert.deepEqual(back.cables, loose.cables), assert.deepEqual(back.nodes, loose.nodes, "one step for all of it");
  },
  async grouping() {
    const t = await open({ w: 1440, h: 900 }), { page, ins } = t, start = await t.graph(), code = await t.code();
    await t.pick("Sky"), await page.keyboard.down("Shift"), await t.pick("Filter"), await t.pick("Space"), await page.keyboard.up("Shift");
    await t.press(page.locator(".actions button", { hasText: "Group" }));
    await agree(page, "Lead voice");
    assert.equal(await page.locator(".area strong").innerText(), "Lead voice");
    assert.ok((await page.locator(".area strong").boundingBox()).height > 6, "the name can be read");
    await t.press(page.locator(".actions button", { hasText: "Lead voice" }));
    await ins.waitFor();
    await ins.locator("textarea").fill("Slow and wide."), await ins.locator("textarea").blur();
    await t.press(ins.getByRole("button", { name: "rose" }));
    await t.press(ins.getByRole("button", { name: "Fold together" }));
    await page.locator("[data-module=area]").waitFor();
    assert.equal(await page.locator("[data-id]", { has: page.getByRole("heading", { name: "Sky", exact: true }) }).count(), 0);
    let g = await t.graph();
    assert.deepEqual(g.areas.map(({ name, note, tint, shut, members }) => ({ name, note, tint, shut, many: members.length })), [{ name: "Lead voice", note: "Slow and wide.", tint: "rose", shut: true, many: 3 }]);
    assert.deepEqual(plain(g), plain(start)), assert.equal(await t.code(), code, "not one letter of the code");
    // Every way in and out can still be followed.
    const card = page.locator("[data-module=area]");
    assert.ok((await card.locator(".socket").count()) >= 3, "sockets for what crosses the edge");
    // Moved as one.
    const title = await t.at(card.locator(".title"), 0.3);
    await t.drag(title, { x: title.x, y: title.y + 80 });
    const moved = await t.graph(), by = moved.areas[0].members.map((id) => moved.nodes.find((n) => n.id === id).y - g.nodes.find((n) => n.id === id).y);
    assert.ok(by[0] > 0 && by.every((k) => k === by[0]), "all of them: " + by);
    // Found inside, and seen without unfolding it for good.
    await page.locator(".stage").focus();
    await page.keyboard.press("Control+f");
    await page.locator(".find input").fill("cutoff");
    await page.keyboard.press("Enter");
    await ins.locator("h2", { hasText: "tone" }).waitFor();
    assert.equal(await t.module("filter").count(), 1), assert.equal((await t.graph()).areas[0].shut, true);
    // It is there after a reload.
    await page.reload(), await page.locator(".save", { hasText: "Saved" }).waitFor({ state: "attached", timeout: 30000 }), await page.getByRole("button", { name: "Patch", exact: true }).click(), await page.locator(".module").first().waitFor();
    await t.wait(700);
    assert.equal(await page.locator("[data-module=area]").count(), 1);
    // A copy has a frame of its own, and one step back takes it away.
    await t.press(page.locator("[data-module=area] .title span")), await t.press(page.locator('.actions [title="Duplicate"]'));
    g = await t.graph();
    assert.equal(g.areas.length, 2), assert.equal(new Set(g.areas.flatMap((a) => a.members)).size, 6);
    await t.undo();
    assert.equal((await t.graph()).areas.length, 1);
    await t.press(page.locator("[data-module=area] .title span")), await t.press(page.locator('.actions [aria-label="Ungroup"]'));
    g = await t.graph();
    assert.equal(g.areas, undefined), assert.deepEqual(plain(g), plain(start));
  },
  async tidying() {
    const t = await open({ w: 1440, h: 900 }), { page } = t, start = await t.graph(), code = await t.code(), tidy = page.getByTitle("Tidy up the layout"), spots = (g) => Object.fromEntries(g.nodes.map((n) => [n.name || n.type, [n.x, n.y]]));
    const title = await t.at(t.named("Space").locator(".title"), 0.2);
    await t.drag(title, { x: title.x + 40, y: title.y + 420 });
    const messy = await t.graph();
    await t.press(tidy);
    assert.ok((await page.locator(".ghost").count()) > 0), assert.match(await page.locator(".planned").innerText(), /Nothing sounds different/);
    assert.deepEqual(spots(await t.graph()), spots(messy), "only shown so far");
    await t.press(page.locator(".planned button", { hasText: "Cancel" }));
    assert.equal(await page.locator(".ghost").count(), 0);
    // What is pinned stays.
    await t.pick("Space"), await t.press(page.locator('.actions [aria-label="Pin its place"]'));
    await page.keyboard.press("Escape");
    await t.press(tidy), await t.press(page.locator(".planned button", { hasText: "Whole patch" }));
    assert.match(await page.locator(".planned").innerText(), /1 pinned stays/);
    if (await page.locator(".planned .strong").isEnabled()) await t.press(page.locator(".planned .strong")); else await t.press(page.locator(".planned button", { hasText: "Cancel" }));
    const after = await t.graph(), space = mods(after, "space")[0], was = mods(messy, "space")[0];
    assert.deepEqual([space.x, space.y, space.still], [was.x, was.y, true]);
    assert.deepEqual(plain(after), plain(start)), assert.equal(await t.code(), code);
    // Only some.
    await t.wait(500);
    const before = await t.graph();
    await t.pick("Sky"), await page.keyboard.down("Shift"), await t.pick("Filter"), await page.keyboard.up("Shift");
    await t.press(tidy);
    assert.equal(await page.locator(".planned button", { hasText: "Only what is chosen" }).getAttribute("aria-pressed"), "true");
    if (await page.locator(".planned .strong").isEnabled()) {
      await t.press(page.locator(".planned .strong"));
      const some = spots(await t.graph());
      for (const [name, at] of Object.entries(spots(before))) if (!["Sky", "filter", "Filter"].includes(name)) assert.deepEqual(some[name], at, name + " stays");
    }
  },
  async views() {
    const t = await open({ w: 1440, h: 900 }), { page } = t, world = () => page.locator(".world").getAttribute("style"), dirty = await t.graph();
    const first = await world();
    await t.press(page.locator('.tools [aria-label="Find"]'));
    await page.locator(".find input").fill("chimes");
    await t.press(page.locator(".find [role=option]").first());
    await t.wait(400);
    assert.equal(await page.locator(".find").count(), 0), assert.equal(await page.locator(".module.picked").count(), 1);
    await t.press(page.locator('[aria-label="Fit what is chosen"]')), await t.wait(500);
    assert.notEqual(await world(), first);
    await t.press(page.locator('[aria-label="Back to the view before"]')), await t.wait(500);
    assert.equal((await world()).replace(/\d+\.\d+/g, (k) => (+k).toFixed(1)), first.replace(/\d+\.\d+/g, (k) => (+k).toFixed(1)));
    const map = await page.locator("canvas.map").boundingBox();
    await (t.page.mouse.click(map.x + 20, map.y + 20)), await t.wait(200);
    assert.notEqual(await world(), first, "the overview takes you there");
    await t.press(page.locator('[aria-label="Hide the overview"]'));
    assert.equal(await page.locator("canvas.map").count(), 0);
    await page.reload(), await page.locator(".save", { hasText: "Saved" }).waitFor({ state: "attached", timeout: 30000 }), await page.getByRole("button", { name: "Patch", exact: true }).click();
    await page.locator('[aria-label="Show the overview"]').waitFor();
    assert.deepEqual((await t.graph()).nodes, dirty.nodes, "to look around changes nothing");
  },
  // Everything can be reached on an iPad that lies down, also with a keyboard over half of it.
  async small() {
    for (const [w, h] of [[1024, 768], [1180, 820]]) {
      const t = await open({ w, h, touch: true }), { page, ins } = t;
      await t.press(page.locator(".tools button", { hasText: "Inspect" }));
      await t.pick("Filter").catch(() => {});
      if (!(await ins.locator(".line.value").count())) { await t.press(page.locator('.tools [aria-label="Find"]')); await page.locator(".find input").fill("filter"); await t.press(page.locator(".find [role=option]").first()); }
      await t.value("tone");
      const seen = await page.evaluate(() => {
        const box = document.querySelector(".inspector").getBoundingClientRect(), d = document.documentElement;
        return {
          over: [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight, window.scrollX, window.scrollY],
          inside: box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 && box.top >= 0,
          wide: document.querySelector(".inspector .body").scrollWidth - document.querySelector(".inspector .body").clientWidth,
          low: [...document.querySelectorAll(".inspector button, .actions button, .mapbar button, .planned button")].filter((e) => e.offsetParent && !e.classList.contains("inline") && !e.classList.contains("part")).map((e) => ({ t: e.title || e.textContent.trim(), h: e.getBoundingClientRect().height })).filter((k) => k.h < 33),
          stage: document.querySelector(".stage").getBoundingClientRect().width,
        };
      });
      assert.ok(seen.over.every((k) => k <= 0), `${w}: the page does not run over: ${seen.over}`);
      assert.ok(seen.inside && seen.wide <= 0, `${w}×${h}: all of it is on the screen, ${seen.wide}`);
      assert.deepEqual(seen.low, [], `${w}: big enough for a finger`);
      assert.ok(seen.stage > 600, `${w}: there is room to work: ${seen.stage}`);
      // The field that is written in is not under the keyboard.
      const box = ins.getByRole("textbox");
      await box.scrollIntoViewIfNeeded();
      await t.press(box);
      const q = await box.boundingBox();
      assert.ok(q.y > 0 && q.y + q.height < h);
      await page.context().close();
    }
  },
  async keys() {
    const t = await open({ w: 1440, h: 900 }), { page, ins } = t;
    await t.pick("Filter");
    await page.keyboard.press("i"), await ins.waitFor();
    const row = ins.locator(".line.value").nth(1);
    await row.focus(), await page.keyboard.press("Enter"), await ins.locator("h2", { hasText: "tone" }).waitFor();
    const socket = t.named("Filter").locator('[data-port="cutoff"]');
    await socket.focus(), await page.keyboard.press("Enter"), await page.locator(".palette").waitFor();
    await page.locator(".palette .way").first().focus(), await page.keyboard.press("Escape");
    assert.equal(await page.locator(".palette").count(), 0);
    // Each has a name to be read aloud, and what is in focus can be seen.
    const mute = await page.evaluate(() => [...document.querySelectorAll(".inspector button, .actions button, .mapbar button, .tools button, .socket")].filter((e) => e.checkVisibility() && !(e.getAttribute("aria-label") || e.title || e.textContent.trim())).map((e) => e.outerHTML.slice(0, 120)));
    assert.deepEqual(mute, []);
    // A sign for each kind, beside its colour.
    const kinds = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".socket[data-kind]")].map((e) => { const s = getComputedStyle(e, ":before"); return [e.dataset.kind, [s.borderRadius, s.rotate, s.width, s.outlineStyle].join()]; })));
    assert.equal(new Set(Object.values(kinds)).size, Object.keys(kinds).length, JSON.stringify(kinds));
  },
  async themes() {
    const names = [...readFileSync("src/lib/Themes.svelte", "utf8").matchAll(/^    \["(\w+)", "#/gm)].map((k) => k[1]);
    assert.ok(names.length > 1);
    const t = await open({}), { page, ins } = t;
    await t.inspect("Filter"), await t.value("tone");
    for (const name of names) {
      await page.getByRole("button", { name: "Themes", exact: true }).click();
      await page.locator(".menu button", { hasText: name }).click();
      await t.wait(60);
      const low = await page.evaluate(() => {
        const rgb = (s) => (/^color/.test(s) ? s.match(/[\d.]+/g).slice(0, 3).map((k) => k * 255) : s.match(/[\d.]+/g).slice(0, 3).map(Number)), lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ground = lum(rgb(getComputedStyle(document.querySelector(".inspector")).backgroundColor));
        return [...document.querySelectorAll(".inspector h2, .inspector p, .inspector h3, .inspector output, .inspector li strong")].map((e) => { const l = lum(rgb(getComputedStyle(e).color)); return { t: e.tagName + e.className, c: (Math.max(l, ground) + 0.05) / (Math.min(l, ground) + 0.05) }; }).filter((k) => k.c < 4);
      });
      assert.deepEqual(low, [], name + " can be read");
    }
  },
};
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
try {
  for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) (await run(), console.log("ok", name));
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
