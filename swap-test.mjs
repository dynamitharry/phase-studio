// Something else in the place of a module, while the music plays: a voice, one drum,
// an effect, a pattern and a shader. Heard, compared, put back, kept and undone.
// docs/library-2.md
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit"),
  only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));
const url = process.env.URL || "http://localhost:5173",
  failures = [];
async function open({ w = 1180, h = 820, touch = false, example = "First Light", play = true } = {}) {
  const context = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch }),
    page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: example }).first().click();
  await page.locator(".module").first().waitFor();
  await page.waitForTimeout(600);
  const t = {
    page,
    bar: page.locator(".swap"),
    press: (l) => (touch ? l.tap() : l.click()),
    time: async () => { const [m, s] = (await page.locator(".time").innerText()).split(":"); return +m * 60 + parseFloat(s.replace(/\s/g, "")); },
    named: (name) => page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: new RegExp(`^${name}$`) }) }).first(),
    names: () => page.locator(".module .title [role=heading]").allTextContents(),
    /** The project as it is kept in this browser. */
    kept: async () => {
      await page.waitForTimeout(400);
      await page.waitForFunction(() => /Saved/.test(document.querySelector(".save")?.textContent ?? ""));
      return page.evaluate(() => new Promise((done, no) => {
        const r = indexedDB.open("keyval-store");
        r.onerror = no;
        r.onsuccess = () => { const all = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); all.onsuccess = () => { const lib = all.result; done(JSON.parse(JSON.stringify(lib.list.find((p) => p.id === lib.id)))); }; };
      }));
    },
    /** Only what somebody has made of it. */
    patch: async () => { const { nodes, cables, sections, groups, arrange } = (await t.kept()).patch; return { nodes, cables, sections, groups: groups ?? [], arrange }; },
    pick: async (name) => { const q = await t.named(name).locator(".title").boundingBox(); await (touch ? page.touchscreen.tap(q.x + 16, q.y + q.height / 2) : page.mouse.click(q.x + 16, q.y + q.height / 2)); },
    swap: async (name) => { await t.pick(name); await t.press(page.locator(".actions button", { hasText: "Swap" })); await t.bar.waitFor(); await page.locator(".stock .row").first().waitFor(); },
    find: async (q) => { await page.getByLabel("Find in the library").fill(q); await page.waitForTimeout(80); },
    offer: async (name) => { await t.find(name); await t.press(page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${name}$`, "i") }) }).first()); },
    state: (s) => t.bar.locator(`[role=status][data-state=${s}]`).waitFor(),
    status: () => t.bar.locator("[role=status]").innerText(),
    button: (name) => t.press(t.bar.getByRole("button", { name, exact: true })),
    undo: () => t.press(page.locator('.tools [title="Undo"]')),
    redo: () => t.press(page.locator('.tools [title="Redo"]')),
    canUndo: () => page.locator('.tools [title="Undo"]').isEnabled(),
    loud: async (ms = 1500) => { let top = -200; for (let i = 0; i < ms; i += 60) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200").replace("−", "-")) || -200); await page.waitForTimeout(60); } return top; },
  };
  if (play) {
    await t.press(page.getByTitle("Play", { exact: true }));
    await page.waitForFunction(() => parseFloat(document.querySelector(".time").textContent.split(":")[1]) > 0.5);
  }
  // The clock is looked at all the time. It may never go back.
  await page.evaluate(() => {
    const el = document.querySelector(".time"),
      read = () => { const [m, s] = el.textContent.split(":"); return +m * 60 + parseFloat(s.replace(/\s/g, "")); };
    let last = read();
    window.jumps = [];
    window.watch = setInterval(() => { const now = read(); if (now < last - 0.02 || now > last + 1.5) window.jumps.push([last, now]); last = now; }, 40);
  });
  t.steady = async () => assert.deepEqual(await page.evaluate(() => window.jumps), [], "The clock goes on as before");
  return t;
}
/** Tried, compared, called off, kept, undone and done again. Nothing is written before Apply. */
async function journey(t, module, first, second, { after = second, check } = {}) {
  const { page } = t,
    was = await t.patch(),
    code = (await t.kept()).code,
    undo = await t.canUndo();
  await t.swap(module);
  assert.equal(await t.bar.getByRole("button", { name: "Apply" }).isDisabled(), true, "There is nothing to apply yet");
  await t.offer(first);
  await t.state("in");
  await t.offer(second);
  await t.state("in");
  assert.ok((await t.names()).includes(module), "The patch still shows its own");
  assert.deepEqual(await t.patch(), was, "Trying writes nothing");
  assert.equal((await t.kept()).code, code);
  assert.equal(await t.canUndo(), undo, "Trying is nothing to undo");
  await t.button("Compare");
  await page.waitForFunction(() => /as it was/.test(document.querySelector(".swap [role=status]").textContent));
  await t.button("Compare");
  await t.state("in");
  await t.button("Cancel");
  await t.bar.waitFor({ state: "detached" });
  assert.deepEqual(await t.patch(), was, "Cancel leaves all of it");
  await t.swap(module);
  await t.offer(second);
  await t.state("in");
  await t.button("Apply");
  await t.bar.waitFor({ state: "detached" });
  const next = await t.patch();
  assert.notDeepEqual(next, was);
  await check?.(next, was);
  await t.undo();
  const back = await t.patch();
  assert.deepEqual(back, was, "One Undo brings all of it back");
  await t.redo();
  assert.deepEqual(await t.patch(), next, "And Redo puts it in again");
  await t.steady();
  void after;
  return next;
}
const into = (p, id) => p.cables.filter((c) => c.to === id),
  from = (p, id) => p.cables.filter((c) => c.from === id),
  called = (p, name) => p.nodes.find((n) => (n.name ?? "") === name);
const parts = {
  // H1: the sky of First Light, while it plays.
  async voice() {
    const t = await open();
    await journey(t, "Sky", "Pip", "Copper", { check: (now, was) => {
      const old = called(was, "Sky"),
        fresh = now.nodes.filter((n) => !was.nodes.some((o) => o.id === n.id && o.type === n.type));
      assert.ok(fresh.length, "There is a new voice");
      assert.ok(now.cables.some((c) => c.to === from(was, old.id)[0].to && c.port === "in"), "It goes into the filter");
      assert.equal(now.cables.length, was.cables.length, "Every cable is there");
    } }).catch((e) => { throw e; });
    assert.ok((await t.loud()) > -50, "It is heard");
    await t.press(t.page.getByTitle("Stop", { exact: true }));
    await t.page.waitForTimeout(1500);
    assert.ok((await t.loud(600)) < -60, "Nothing hangs after Stop");
    return "a voice in the place of the sky";
  },
  // H2: one drum, and the kit around it stays.
  async drum() {
    const t = await open({ example: "Living Cell" }),
      { page } = t;
    const was = await t.patch(),
      kit = was.nodes.find((n) => n.type === "drums");
    await page.locator("[data-module=drums] .title").click();
    await page.locator(".tools button", { hasText: "Inspect" }).click();
    await page.getByRole("group", { name: "Swap one drum" }).getByRole("button", { name: "snare" }).click();
    await t.bar.waitFor();
    assert.match(await t.bar.innerText(), /snare/i);
    for (let i = 0; i < 3; i++) { await t.button("Next one"); await t.state("in"); }
    assert.deepEqual(await t.patch(), was);
    await t.button("Apply");
    await t.bar.waitFor({ state: "detached" });
    const now = (await t.patch()).nodes.find((n) => n.id === kit.id);
    assert.notEqual(now.values.sample1, kit.values.sample1);
    assert.deepEqual({ ...now.values, sample1: 0 }, { ...kit.values, sample1: 0 }, "Only the snare is another one");
    await t.undo();
    assert.deepEqual(await t.patch(), was);
    await t.steady();
    return "another snare in the same kit";
  },
  // H3: an effect in the chain. What turns the old one has to go somewhere, or be let go.
  async effect() {
    const t = await open(),
      was = await t.patch();
    await t.swap("Filter");
    await t.offer("Dusk");
    await t.state("in");
    assert.equal(await t.bar.locator(".losses").count(), 0, "Another filter has a tone to turn");
    await t.offer("Dub echo");
    await t.state("in");
    assert.match(await t.bar.locator(".losses").innerText(), /Open/);
    assert.ok(await t.bar.getByRole("button", { name: "Apply" }).isDisabled(), "It is not let go without a word");
    await t.bar.locator(".losses select").selectOption({ index: 1 });
    await t.state("in");
    await t.page.waitForFunction(() => !document.querySelector(".swap .go").disabled);
    await t.button("Apply");
    await t.bar.waitFor({ state: "detached" });
    const now = await t.patch(),
      echo = now.nodes.find((n) => n.type === "delay" && !was.nodes.some((o) => o.id === n.id && o.type === "delay")),
      knob = now.nodes.find((n) => n.type === "macro");
    assert.ok(from(now, knob.id).some((c) => c.to === echo.id), "The knob turns something in the echo now");
    assert.ok(into(now, echo.id).some((c) => c.port === "in") && from(now, echo.id).length === 1);
    await t.undo();
    assert.deepEqual(await t.patch(), was);
    await t.steady();
    return "an echo for a filter, and its knob goes along";
  },
  // H4: notes come in at the bar, and it is said that they wait.
  async pattern() {
    const t = await open(),
      was = await t.patch();
    await t.swap("Chords");
    await t.offer("Descent");
    await t.page.waitForFunction(() => /next bar/.test(document.querySelector(".swap [role=status]").textContent), null, { polling: 20 });
    await t.state("in");
    const at = await t.page.locator(".time").innerText();
    void at;
    await t.button("Apply");
    await t.bar.waitFor({ state: "detached" });
    const now = await t.patch(),
      sky = called(now, "Sky"),
      notes = now.nodes.find((n) => n.id === into(now, sky.id).find((c) => c.port === "in").from);
    assert.equal(notes.values.count, 8, "The sky plays the other chords");
    await t.undo();
    assert.deepEqual(await t.patch(), was);
    await t.steady();
    return "other chords from the next bar";
  },
  // H5: a shader in a chain of pictures, and never a black picture between them.
  async shader() {
    const t = await open({ example: "Living Cell" }),
      { page } = t,
      was = await t.patch(),
      lab = was.nodes.find((n) => n.type === "vShader"),
      box = page.locator(`[data-id="${lab.id}"]`);
    void box;
    await page.waitForTimeout(1500);
    await page.locator("[data-module=vShader] .title").first().click();
    await page.evaluate(() => {
      const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
      c.width = c.height = 16;
      window.frames_ = 0; window.seen = [];
      const look = () => {
        window.painting = requestAnimationFrame(look);
        const from = [...document.querySelectorAll("[data-module=vShader] canvas, [data-module=screen] canvas")].find((k) => k.width > 20);
        if (!from) return;
        g.clearRect(0, 0, 16, 16);
        g.drawImage(from, 0, 0, 16, 16);
        const d = g.getImageData(0, 0, 16, 16).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        window.frames_++;
        window.seen.push([document.querySelector(".swap .pair span:last-of-type b")?.textContent ?? "", !!sum]);
      };
      look();
    });
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => window.frames_);
    await t.press(page.locator(".actions button", { hasText: "Swap" }));
    await t.bar.waitFor();
    const shaders = page.locator(".stock .sorts button", { hasText: "Shaders" });
    await shaders.click();
    for (const name of ["Chrome Ring", "Liquid Metal", "Hollow Sphere"]) { await t.offer(name); await t.state("in"); await page.waitForTimeout(700); }
    const [frames, seen] = await page.evaluate(() => [window.frames_, window.seen]);
    assert.ok(frames > before + 5, "The picture goes on");
    // One that is black by itself is black to the end. One that is not is never black on its way in.
    for (const name of new Set(seen.map(([n]) => n))) { const own = seen.filter(([n]) => n === name).map(([, lit]) => lit); if (own.at(-1)) assert.ok(!own.includes(false), `${name} had empty pictures before it was seen`); }
    assert.deepEqual(await t.patch(), was);
    // What fed the old one is asked about where the new one has no such thing.
    for (let i = 0; i < 12; i++) {
      const s = t.bar.locator(".losses .open select, .losses .open input").first();
      if (!(await s.count())) break;
      if ((await s.evaluate((e) => e.tagName)) === "SELECT") await s.selectOption("");
      else await s.check();
      await t.state("in");
    }
    await t.button("Apply");
    await t.bar.waitFor({ state: "detached" });
    const now = await t.patch();
    assert.ok(now.nodes.some((n) => n.type === "vShader" && !was.nodes.some((o) => JSON.stringify(o.values.lab) === JSON.stringify(n.values.lab))));
    await t.undo();
    assert.deepEqual(await t.patch(), was);
    await t.steady();
    return "another shader, and no empty picture";
  },
  // Things that arrive in another order than they were asked for, and one that never does.
  async late() {
    const t = await open(),
      { page } = t,
      held = [],
      was = await t.patch();
    await page.context().route(/\.(wav|mp3|ogg|flac)(\?|$)/i, async (r) => { held.push(r); });
    await t.swap("Sky");
    await page.locator(".stock .sorts button", { hasText: "Instruments" }).click();
    await t.find("recorded");
    const rows = page.locator(".stock .row");
    const slow = await rows.nth(2).locator("b").innerText();
    await rows.nth(2).click();
    await page.waitForTimeout(700);
    assert.match(await t.status(), /Fetching it/, "It says that it waits for " + slow);
    await t.offer("Pip");
    await t.state("in");
    // The first one comes at last, and nobody wants it any more.
    await page.context().unroute(/\.(wav|mp3|ogg|flac)(\?|$)/i);
    await Promise.all(held.splice(0).map((r) => r.continue().catch(() => {})));
    await page.waitForTimeout(1500);
    assert.match(await t.status(), /This is Pip/, "The last one that was chosen is the one");
    // No net: it says so, and what was there is heard.
    await page.context().route(/\.(wav|mp3|ogg|flac)(\?|$)/i, (r) => r.abort());
    await t.find("recorded");
    await rows.nth(6).click();
    await t.state("wrong");
    assert.match(await t.status(), /could not|net|fetch/i);
    assert.ok(await t.bar.getByRole("button", { name: "Apply" }).isDisabled());
    assert.ok((await t.loud(1200)) > -60, "The original goes on");
    assert.deepEqual(await t.patch(), was);
    await t.steady();
    return "only the last one counts";
  },
  // The library, the project and the module itself can all go away in the middle of it.
  async leaving() {
    const t = await open(),
      { page } = t,
      was = await t.patch();
    // Closed while something is on its way in.
    await t.swap("Chords");
    await t.offer("Descent");
    await t.press(page.getByLabel("Close the library"));
    await page.waitForTimeout(2500);
    assert.deepEqual(await t.patch(), was);
    // Escape.
    await t.swap("Sky");
    await t.offer("Pip");
    await t.state("in");
    await page.keyboard.press("Escape");
    await t.bar.waitFor({ state: "detached" });
    assert.deepEqual(await t.patch(), was);
    // Something else is changed meanwhile: both are there.
    await t.swap("Sky");
    await t.offer("Pip");
    await t.state("in");
    await t.pick("Echo");
    await page.locator('.actions [title="Bypass"]').click();
    await t.bar.getByText("changed meanwhile").waitFor();
    await t.state("in");
    await t.button("Apply");
    await t.bar.waitFor({ state: "detached" });
    let now = await t.patch();
    assert.ok(now.nodes.find((n) => n.type === "delay").off && now.nodes.length > was.nodes.length);
    await t.undo();
    now = await t.patch();
    assert.ok(now.nodes.find((n) => n.type === "delay").off && now.nodes.length === was.nodes.length, "Undo takes back the swap, and not the other change");
    // The module goes.
    await t.swap("Sky");
    await t.offer("Pip");
    await t.state("in");
    await t.pick("Sky");
    await page.locator('.actions [title="Delete"]').click();
    await t.bar.waitFor({ state: "detached" });
    // What was on its way back to the original has come in before the patch is handed over.
    await page.waitForTimeout(1200);
    assert.ok(!called(await t.patch(), "Sky"));
    await t.undo();
    await t.named("Sky").waitFor();
    await page.getByText("is not in the patch any more").waitFor({ state: "detached" });
    // Another place in the studio.
    await t.swap("Sky");
    await t.offer("Pip");
    await t.state("in");
    const before = await t.kept();
    await page.getByRole("navigation", { name: "Workspace" }).getByRole("button", { name: "Code" }).click();
    await page.waitForTimeout(600);
    assert.deepEqual((await t.kept()).patch.nodes, before.patch.nodes);
    await t.steady();
    return "nothing is left behind";
  },
  // With a finger on an iPad held sideways, and with the keys only.
  async hands() {
    const t = await open({ w: 1024, h: 768, touch: true }),
      { page } = t;
    await t.swap("Sky");
    await t.button("Next one");
    await t.state("in");
    const one = await t.bar.locator(".pair b").nth(1).innerText();
    await t.button("Next one");
    await t.state("in");
    await t.button("Previous one");
    await t.state("in");
    assert.equal(await t.bar.locator(".pair b").nth(1).innerText(), one);
    for (const name of ["Compare", "Cancel", "Apply", "Next one"]) { const q = await t.bar.getByRole("button", { name, exact: true }).boundingBox(); assert.ok(q.height >= 40 && q.y + q.height <= 768, name + " can be reached"); }
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    // With a keyboard on the screen there is less room.
    await page.setViewportSize({ width: 1024, height: 420 });
    const q = await t.bar.getByRole("button", { name: "Apply" }).boundingBox();
    assert.ok(q.y + q.height <= 420, "Apply is in sight above a keyboard");
    await page.setViewportSize({ width: 1024, height: 768 });
    await t.bar.getByRole("button", { name: "Next one" }).focus();
    await page.keyboard.press("Enter");
    await t.state("in");
    await page.waitForFunction(() => !document.querySelector(".swap .go").disabled);
    await t.bar.getByRole("button", { name: "Apply" }).focus();
    await page.keyboard.press("Enter");
    await t.bar.waitFor({ state: "detached" });
    assert.ok(await page.evaluate(() => document.activeElement?.classList.contains("stage")), "The patch has the focus again");
    return "by finger and by key";
  },
};
for (const [name, run] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  console.log("ok", name, "·", await run());
}
await b.close();
assert.deepEqual(failures, []);
console.log("swap passed");
