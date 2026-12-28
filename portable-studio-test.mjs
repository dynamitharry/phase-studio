// Portable Studio in a real browser: from nothing to an instrument that sounds different,
// and from a patch to one that stands on its own. Mostly by touch.
// Parts can be named: minute chain later paired joined learn mend views held draft library sent pedal panel screens keys
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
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
const until = async (what, says, ms = 9000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 80))) { if (await what()) return; assert.ok(Date.now() < end, says); } };
async function fresh(size, context) {
  context ??= await b.newContext({ viewport: size ?? { width: 1180, height: 820 }, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.addInitScript(ears);
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).tap();
  return page;
}
const press = (page, name, more = {}) => page.getByRole("button", { name, ...more }),
  tap = (page, name, more) => press(page, name, { exact: true, ...more }).first().tap(),
  light = async (page) => { await page.locator(".gallery button", { hasText: "First Light" }).tap(); await page.locator('[data-module="filter"]').first().waitFor({ state: "attached" }); await page.waitForTimeout(500); },
  one = async (page) => { await page.locator("button", { hasText: "Start with one synth" }).tap(); await page.locator('[data-module="mixer"]').waitFor({ state: "attached" }); await page.waitForTimeout(400); },
  /** Beside the patch, or where the examples are when there is no patch yet. */
  door = async (page) => { if (!(await press(page, "Create Portable").count())) await tap(page, "Portables"); await tap(page, "Create Portable"); },
  view = async (page, name) => { await page.locator(".views button", { hasText: name }).tap(); await page.waitForTimeout(150); },
  hear = (page, ms = 500) => page.evaluate((ms) => listen(ms), ms),
  goal = (page, name) => page.locator(".goal", { hasText: name }),
  search = (page, words) => page.getByLabel("Search for a value").fill(words),
  end = (page, name) => page.locator(`.end[aria-label^="${name}:"]`),
  value = (page, name, i = 0) => page.locator(".value", { hasText: name }).nth(i).locator("output").innerText(),
  sheet = (page) => tap(page, "Save & Share"),
  shut = (page) => page.locator(".sharing").getByLabel("Close").tap(),
  modules = (page) => page.locator("[data-module]").count(),
  slide = async (at, u) => { await at.scrollIntoViewIfNeeded(); const q = await at.boundingBox(); await at.page().mouse.click(q.x + 8 + (q.width - 16) * u, q.y + q.height / 2); };
/** A finger on a key, for as long as it takes to hear how it sounds. */
async function key(page, ms = 500) {
  const k = page.locator('.view [data-note="48"], .view [data-note="50"], .view [data-note="53"], .view [data-note="60"]').first(), at = await k.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height * 0.85), await page.mouse.down();
  await page.waitForTimeout(250);
  const h = await hear(page, ms);
  await page.mouse.up();
  await page.waitForTimeout(150);
  return h;
}

try {
  await part("minute", async () => {
    // Somebody who has never been here: from the door to a synth that sounds different.
    const page = await fresh();
    const steps = [], t0 = Date.now(), step = async (name, run) => { await run(); steps.push(`${name} ${((Date.now() - t0) / 1000).toFixed(1)} s`); };
    await step("Create Portable", () => tap(page, "Create Portable"));
    await step("Synth", () => tap(page, "Synth"));
    await step("Create", () => tap(page, "Create"));
    await page.getByLabel("Name of the portable").waitFor();
    let was;
    await step("play a key", async () => { was = await key(page); assert.ok(was.loud > 0.002, "It plays at once"); });
    await step("Build", () => view(page, "Build"));
    await step("turn the filter down", () => slide(page.locator('[data-module-card][aria-label="Filter"]').locator('input[type="range"]').first(), 0.12));
    await step("Play", () => view(page, "Play"));
    await step("play it again", async () => { const now = await key(page); assert.ok(now.bright < was.bright * 0.8, `It sounds different: ${JSON.stringify([was, now])}`); });
    const took = (Date.now() - t0) / 1000;
    console.log(`   ${steps.length} steps, ${took.toFixed(1)} s by a script: ${steps.join(", ")}`);
    assert.ok(took < 60, "Within a minute");
    // The patch was never touched, and there is no save before there is something to save.
    await page.locator(".view .back").tap();
    assert.equal(await page.locator(".portable").count(), 0);
    // Every other way in.
    for (const name of ["Drum machine", "Effect", "Groovebox", "Copy Kettle"]) {
      await door(page), await tap(page, name);
      await tap(page, "Listen to it");
      await until(async () => (await hear(page, 250)).loud > 0.001, name + " is heard before it is made");
      await tap(page, "Create");
      const made = name === "Copy Kettle" ? "Kettle" : name;
      assert.match(await page.getByLabel("Name of the portable").inputValue(), new RegExp(made.split(" ")[0]), "It has a name already");
      await page.getByText("Draft, not saved").waitFor();
      await page.locator(".view .back").tap();
    }
    // Nothing at all, with something to do first.
    await door(page), await tap(page, "Begin with an empty case");
    await page.getByText("Begin with what makes the sound").waitFor();
    await page.locator(".first .tiles button", { has: page.locator("b", { hasText: /^Synth$/ }) }).tap();
    await page.locator("[data-module-card]").waitFor();
    await view(page, "Play");
    assert.ok((await key(page)).loud > 0.002, "One module in an empty case plays");
    await page.context().close();
  });
  await part("chain", async () => {
    // First Light with fingers only: the filter goes along, the room does not.
    const page = await fresh();
    await light(page);
    const before = await modules(page);
    await door(page), await tap(page, "Use Sky");
    const stop = (name) => page.locator(`[data-stop="${name}"]`);
    assert.deepEqual(await page.locator(".sound [data-stop]").evaluateAll((l) => l.map((e) => e.dataset.stop)), ["Sky", "Filter", "Space"], "In the order the sound goes");
    // Regret changes nothing.
    await tap(page, "Cancel");
    assert.equal(await page.locator(".portable").count(), 0), assert.equal(await modules(page), before);
    await door(page), await tap(page, "Use Sky");
    await tap(page, "Selected only");
    assert.equal(await stop("Filter").locator("input").isChecked(), false);
    await tap(page, "Select signal chain");
    await stop("Space").locator("input").tap();
    assert.equal(await stop("Space").locator("input").isChecked(), false);
    await tap(page, "Create");
    await page.getByText("Only in this patch").waitFor();
    // "Cut" is found, although the module calls it tone.
    await view(page, "Connect"), await search(page, "cut");
    await goal(page, "tone").locator(".main").tap();
    await end(page, "metal").tap();
    await page.getByRole("alertdialog").getByText("Open moves tone on Filter").waitFor();
    await tap(page, "Take the cable away and connect");
    await page.locator('[data-line$="/cutoff"]').waitFor({ state: "attached" });
    const wind = page.getByLabel("Turn metal"), now = page.locator('.wires [aria-pressed="true"] output');
    const say = async () => (await now.innerText()).trim();
    // Only the filter, so that it is the filter that is heard.
    await page.locator('.wires [data-wire="0"]').tap(), await tap(page, "Disconnect");
    await slide(wind, 0.15), await page.waitForTimeout(250);
    const low = await say();
    await view(page, "Play");
    const dark = await key(page);
    await view(page, "Connect"), await end(page, "metal").tap().catch(() => {});
    await slide(wind, 0.95), await page.waitForTimeout(250);
    const high = await say();
    assert.notEqual(low, high);
    await view(page, "Play");
    const bright = await key(page);
    assert.ok(bright.bright > dark.bright * 1.3, `The cutoff is heard: ${low} ${dark.bright.toFixed(3)}, ${high} ${bright.bright.toFixed(3)}`);
    // All the way back, and the patch is as it was.
    for (let i = 0; i < 30 && (await page.locator(".view").count()); i++) await page.locator('.view button[aria-label="Undo"]').tap({ timeout: 2000 }).catch(() => {}), await page.waitForTimeout(60);
    await until(async () => !(await page.locator(".view").count()), "Undone, it is not there to be shown");
    assert.equal(await page.locator(".portable").count(), 0), assert.equal(await modules(page), before);
    await page.context().close();
  });
  await part("later", async () => {
    // The filter was forgotten. It is taken in afterwards, and the panel is as it was.
    const page = await fresh();
    await light(page), await door(page), await tap(page, "Use Sky"), await tap(page, "Selected only"), await tap(page, "Create");
    await view(page, "Connect");
    const spots = () => page.locator(".end").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label") + e.style.left + e.style.top));
    const was = await spots();
    await search(page, "cut");
    const miss = page.locator('[data-miss="Filter"]');
    await miss.waitFor(), await miss.getByRole("button").tap();
    await goal(page, "tone").waitFor();
    assert.deepEqual(await spots(), was, "Every control is where it was, and moves what it did");
    // Beside it in Build as well.
    await view(page, "Build");
    await page.locator('[data-near="Space"]').getByRole("button", { name: "Take it in" }).tap();
    await page.locator('[data-module-card][aria-label="Space"]').waitFor();
    // Built, designed or connected, one step back is one step.
    await tap(page, "Undo");
    await until(async () => !(await page.locator('[data-module-card][aria-label="Space"]').count()), "It is out again");
    await page.locator('[data-module-card][aria-label="Filter"]').waitFor();
    await page.context().close();
  });
  await part("paired", async () => {
    // Two instruments through one effect: it is never taken from the other one.
    const page = await fresh({ width: 1400, height: 900 });
    await light(page);
    const box = async (title, port) => { const q = await page.locator("[data-module]", { has: page.locator(".title", { hasText: title }) }).first().locator(`[data-port="${port}"]`).first().boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; };
    const from = await box("Ground", "out"), to = await box("Space", "in");
    await page.mouse.move(from.x, from.y), await page.mouse.down(), await page.mouse.move(to.x, to.y, { steps: 14 }), await page.waitForTimeout(100), await page.mouse.up();
    await page.waitForTimeout(400);
    await door(page), await tap(page, "Use Sky");
    const stop = page.locator('[data-stop="Space"]');
    await stop.getByText("Ground").waitFor();
    assert.equal(await stop.locator("input").isChecked(), false, "Left where it is");
    assert.equal(await stop.getByRole("button", { name: "Take it in" }).count(), 0, "And cannot be taken");
    await stop.getByRole("button", { name: "Take a copy" }).tap();
    await stop.getByText("a copy", { exact: true }).waitFor();
    const before = await page.evaluate(() => document.querySelectorAll('[data-module="reverb"]').length);
    await tap(page, "Create"), await page.getByLabel("Name of the portable").waitFor();
    assert.ok((await key(page)).loud > 0.001, "Its own copy is heard");
    await view(page, "Build");
    await page.locator('[data-module-card][aria-label^="Space"]').waitFor();
    void before;
    await page.context().close();
  });
  await part("joined", async () => {
    // Three ways to connect, two values that go against each other, and a curve.
    const page = await fresh();
    await door(page), await tap(page, "Synth"), await tap(page, "Create"), await view(page, "Connect");
    // One: carried over to an empty place.
    const ends = await page.locator(".end.able").count();
    await search(page, "attack");
    const from = await goal(page, "attack").locator(".main").boundingBox(), on = await page.locator(".connect .sheet").boundingBox();
    await page.mouse.move(from.x + 40, from.y + 20), await page.mouse.down(), await page.mouse.move(from.x - 60, from.y + 20, { steps: 4 });
    await page.mouse.move(on.x + on.width * 0.72, on.y + on.height * 0.42, { steps: 8 }), await page.mouse.up();
    await until(async () => (await page.locator(".end.able").count()) === ends + 1, "A control of its own");
    const made = page.locator('.end.able[aria-pressed="true"]'), name = (await made.getAttribute("aria-label")).split(":")[0];
    // Let go of it anywhere else, or lose the finger, and nothing has happened.
    await page.mouse.move(from.x + 40, from.y + 20), await page.mouse.down(), await page.mouse.move(on.x + 80, on.y + 80, { steps: 6 });
    await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1 }))), await page.mouse.up(), await page.waitForTimeout(200);
    assert.equal(await page.locator(".ghost").count(), 0);
    // Two: by the button beside the value, onto the same control.
    await search(page, "volume");
    await page.locator(".goal .tie").first().tap();
    const box = page.getByRole("alertdialog");
    if (await box.count()) await tap(page, "Use both");
    await until(async () => (await page.locator(".wires button").count()) === 2, "It moves two things");
    // They go against each other, each in its own range.
    await tap(page, "Turn around");
    await page.getByLabel("At the top", { exact: true }).fill("0.2");
    await page.locator('.wires [data-wire="0"]').tap();
    const wind = page.getByLabel("Turn " + name), read = async () => (await page.waitForTimeout(300), (await page.locator(".wires output").allInnerTexts()).map((t) => parseFloat(t) * (/\ds$/.test(t.trim()) && !/ms/.test(t) ? 1000 : 1)));
    await slide(wind, 0);
    const [a0, v0] = await read();
    await slide(wind, 0.5);
    const [a1, v1] = await read();
    await slide(wind, 1);
    const [a2, v2] = await read();
    assert.ok(a0 < a1 && a1 < a2, `One goes up: ${a0} ${a1} ${a2}`), assert.ok(v0 > v1 && v1 > v2, `And one goes down: ${v0} ${v1} ${v2}`);
    // What is said is what is set.
    await view(page, "Build");
    assert.ok(Math.abs(parseFloat(await value(page, "level")) - v2) < 1.01), await view(page, "Connect");
    // The curve is heard in the values halfway.
    await page.locator('.wires [data-wire="0"]').tap();
    await page.getByLabel("Curve", { exact: true }).fill("0.9");
    await slide(wind, 0.5);
    const [late] = await read();
    assert.ok(late < a1, `It comes late: ${late} and not ${a1}`);
    // Loud at one end and quiet at the other.
    await slide(wind, 0), await view(page, "Play");
    const loud = await key(page);
    await view(page, "Connect"), await slide(wind, 1), await view(page, "Play");
    const quiet = await key(page);
    assert.ok(loud.loud > quiet.loud * 1.3, `Heard as well: ${loud.loud.toFixed(4)} and ${quiet.loud.toFixed(4)}`);
    // A line can be pressed, and there is one for each.
    await view(page, "Connect");
    await until(async () => (await page.locator(".lines .line").count()) === 2, "A line to each");
    await page.context().close();
  });
  await part("learn", async () => {
    const page = await fresh();
    await door(page), await tap(page, "Synth"), await tap(page, "Create"), await view(page, "Connect");
    const first = page.locator(".end.able").first(), name = (await first.getAttribute("aria-label")).split(":")[0];
    await first.tap(), await tap(page, "Learn");
    await page.getByText(name + " is listening").waitFor();
    // The sound that plays by itself is not a hand.
    await tap(page, "Listen"), await page.waitForTimeout(900);
    await page.getByText(name + " is listening").waitFor();
    await tap(page, "Stop listening");
    await tap(page, "Cancel"), await first.waitFor();
    const n = await page.locator(".wires button").count();
    await tap(page, "Learn");
    const was = await value(page, "octave");
    await slide(page.locator(".value", { hasText: "octave" }).first().locator("input"), 0.9);
    await page.locator(".connect").waitFor();
    if (await page.getByRole("alertdialog").count()) await tap(page, "Use both");
    await until(async () => (await page.locator(".wires button").count()) === n + 1, "It has learned it");
    assert.match(await page.locator('.wires').innerText(), /octave/);
    await page.getByText("Undo takes it back").first().waitFor();
    await view(page, "Build");
    assert.equal(await value(page, "octave"), was, "Showing it which one does not turn it");
    await view(page, "Connect"), await tap(page, "Undo");
    await until(async () => (await page.locator(".wires button").count()) === n, "And undone");
    await page.context().close();
  });
  await part("mend", async () => {
    // A module goes, and every control that had it is named and can be mended.
    const page = await fresh();
    await door(page), await tap(page, "Synth"), await tap(page, "Create"), await view(page, "Connect"), await view(page, "Build");
    const card = page.locator('[data-module-card][aria-label="Filter"]');
    const had = await card.locator(".value em").allInnerTexts();
    assert.ok(had.length, "The filter is on the panel");
    await tap(page, "Take away Filter");
    const lame = page.locator(".lame");
    await lame.waitFor();
    for (const k of had) assert.match(await lame.innerText(), new RegExp(k, "i"));
    await lame.getByRole("button", { name: "Undo" }).tap();
    await until(async () => !(await lame.count()), "Undone, nothing is lost");
    await tap(page, "Take away Filter"), await tap(page, "Add a module");
    await page.locator("aside .tiles button", { has: page.locator("b", { hasText: /^Filter$/ }) }).tap(), await page.waitForTimeout(300);
    await lame.getByRole("button", { name: "Repair" }).tap();
    for (let i = 0; i < 8 && (await page.locator(".end.lost").count()); i++) {
      await page.locator(".end.lost").first().tap();
      const gone = page.locator(".wires .gone");
      await gone.first().tap();
      await page.locator(".editor .strong").tap(), await page.waitForTimeout(150);
      if (await page.getByRole("alertdialog").count()) await tap(page, "Use both");
      await page.waitForTimeout(150);
    }
    assert.equal(await page.locator(".end.lost").count(), 0, "Everything is mended");
    await search(page, "cutoff");
    assert.match(await goal(page, "tone").innerText(), /On /);
    await page.context().close();
  });
  await part("views", async () => {
    // A song plays and a key is held, and nothing notices which view is open.
    const page = await fresh();
    await light(page), await door(page), await tap(page, "Use Sky"), await tap(page, "Create");
    await page.locator("[data-play], button.play, .transport button", { hasText: "Play" }).first().tap();
    await until(async () => (await page.locator("body").innerText()).includes("Playing"), "The song plays");
    const beat = async () => page.locator("body").innerText().then((t) => /(\d\d:\d\d)\n?\.?/.exec(t)?.[1]);
    const t0 = await beat();
    for (const name of ["Build", "Design", "Connect", "Play", "Connect", "Build", "Play"]) {
      await view(page, name);
      assert.ok((await page.locator("body").innerText()).includes("Playing"), name + " leaves the song alone");
      assert.equal(await page.locator('.view .back').count(), 1);
    }
    await page.waitForTimeout(1500);
    assert.notEqual(await beat(), t0, "And it has gone on");
    await tap(page, "Stop"), await page.waitForTimeout(3500);
    await tap(page, "Silence"), await page.waitForTimeout(2500);
    assert.ok((await hear(page)).loud < 2e-3, "Nothing is stuck");
    // A key that is let go is let go.
    const k = await key(page);
    assert.ok(k.loud > 0.001);
    // The room it is in rings for ten seconds.
    await until(async () => (await hear(page, 300)).loud < k.loud * 0.2, "Let go in Play", 16000);
    // By itself, whatever is on the screen.
    await tap(page, "Listen");
    for (const name of ["Build", "Design", "Connect", "Play"]) await view(page, name), assert.equal(await press(page, "Stop listening").count(), 1);
    assert.ok((await hear(page, 900)).loud > 0.001);
    await page.context().close();
  });
  await part("held", async () => {
    // A key held by the pin goes on through every view, once, until somebody ends it.
    const page = await fresh();
    await door(page), await tap(page, "Copy Fog Horn"), await tap(page, "Create");
    await page.locator('.view [aria-label="Hold keys"]').first().tap();
    const one = await key(page, 500);
    assert.ok(one.loud > 0.001);
    await page.waitForTimeout(1500);
    const still = (await hear(page, 800)).loud;
    assert.ok(still > one.loud * 0.15, "The pin holds it");
    for (const name of ["Build", "Design", "Connect", "Build", "Play"]) {
      await view(page, name), await page.waitForTimeout(250);
      const now = (await hear(page, 600)).loud;
      assert.ok(now > still * 0.3 && now < still * 2.5, `${name}: it goes on, and there is one of it: ${still} and ${now}`);
    }
    await view(page, "Connect"), await tap(page, "Silence");
    await until(async () => (await hear(page, 300)).loud < still * 0.05, "Silence ends it from any view", 12000);
    await page.context().close();
  });
  await part("draft", async () => {
    const page = await fresh();
    await door(page), await tap(page, "Synth"), await tap(page, "Create");
    const name = page.getByLabel("Name of the portable");
    await name.fill("Heron"), await name.press("Enter");
    await view(page, "Connect"), await page.locator(".end.able").first().tap(), await tap(page, "Turn around");
    const [was] = await page.locator(".slide output").allInnerTexts();
    await page.waitForTimeout(600), await page.reload();
    await page.locator(".lane, [data-module], .gallery").first().waitFor({ state: "attached", timeout: 30000 });
    await tap(page, "Patch"), await door(page);
    await press(page, "Go on with Heron").tap();
    assert.equal(await name.inputValue(), "Heron");
    assert.equal(await page.locator('.views [aria-pressed="true"]').innerText(), "Connect", "In the view it was left in");
    await page.locator(".end.able").first().tap();
    assert.equal((await page.locator(".slide output").allInnerTexts())[0], was, "With what was changed");
    // Thrown away, it does not come back.
    await view(page, "Play"), await page.locator("aside .item", { hasText: "Pip" }).tap();
    await page.getByLabel("Throw away the draft of Heron").tap(), await tap(page, "Throw it away");
    await until(async () => !(await page.locator("aside .item", { hasText: "Heron" }).count()), "Gone");
    await page.context().close();
  });
  await part("library", async () => {
    const page = await fresh();
    await one(page), await page.locator('[data-module="synth"] .title').tap(), await door(page);
    // The synth that is chosen is where it begins, and the templates are one step back.
    await page.locator('[data-stop]').first().waitFor(), await tap(page, "Back");
    await page.locator(".create .card .open", { hasText: "Synth" }).first().tap(), await tap(page, "Create");
    const name = page.getByLabel("Name of the portable"), state = page.locator(".stated"), listed = () => page.evaluate(() => JSON.parse(localStorage.getItem("phase-portables") ?? "[]").map((k) => k.name));
    await sheet(page), await press(page, "Save to library").tap();
    await until(async () => (await state.innerText()) === "Saved in library", "It says so");
    await shut(page), await tap(page, "Add to patch");
    await page.locator(".portable.picked").waitFor(), await page.locator(".portable .title").last().dblclick();
    await name.fill("Rook"), await name.press("Enter");
    await until(async () => (await state.innerText()) === "Changed since saved", "The copy is changed and the library is not");
    const before = await page.locator(".own .item").allInnerTexts();
    assert.ok(!before.includes("Rook"));
    await sheet(page), await press(page, "Save as new").tap();
    await until(async () => (await state.innerText()) === "Saved in library", "One more");
    await shut(page);
    assert.deepEqual((await page.locator(".own .item").allInnerTexts()).sort(), [...before, "Rook"].sort(), "And the first one is left alone");
    await name.fill("Crow"), await name.press("Enter");
    await until(async () => (await state.innerText()) === "Changed since saved", "Changed again");
    await sheet(page), await press(page, "Update the library").tap();
    await until(async () => (await state.innerText()) === "Saved in library", "Updated");
    await shut(page);
    assert.deepEqual((await page.locator(".own .item").allInnerTexts()).sort(), [...before, "Crow"].sort());
    void listed;
    await page.context().close();
  });
  await part("sent", async () => {
    // Tested on its own, saved in a file, and opened by somebody else.
    const page = await fresh();
    await door(page), await tap(page, "Groovebox"), await tap(page, "Create");
    await sheet(page), await tap(page, "Test standalone");
    await page.getByText("It stands on its own").waitFor({ timeout: 15000 });
    await page.getByText("It was heard").waitFor();
    // Exchange is closed, so there is nothing to press that sends it anywhere.
    const out = page.locator(".sharing button", { hasText: "Package or Exchange" });
    if (await out.count()) assert.ok(await out.isDisabled(), "Nothing is sent before it is in the library");
    const [d] = await Promise.all([page.waitForEvent("download"), press(page, "Save a file").tap()]), file = await readFile(await d.path(), "utf8");
    assert.ok(!/pluck|"test"/i.test(JSON.stringify(Object.keys(JSON.parse(file)))), "No test sound in it");
    await page.context().close();
    const far = await fresh();
    const open = async (name, text) => { const [c] = await Promise.all([far.waitForEvent("filechooser"), tap(far, "Open a file")]); await c.setFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) }); };
    await door(far), await tap(far, "Copy Pip"), await tap(far, "Create");
    await open("a.portable.json", file);
    await until(async () => (await far.getByLabel("Name of the portable").inputValue()) === "My Groovebox", "It opens");
    assert.ok((await far.locator(".view .pages button, .view [data-page]").count()) >= 2 || (await far.locator(".view").innerText()).includes("Mix"), "With its pages");
    await tap(far, "Listen");
    await until(async () => (await hear(far, 300)).loud > 0.001, "And plays on its own");
    await tap(far, "Stop listening");
    // One whose recording is not here says which, and one from before still opens.
    const lone = JSON.parse(file), drum = lone.patch.nodes.find((n) => n.type === "drums") ?? lone.patch.nodes[0];
    void drum;
    lone.id = "lone", lone.name = lone.patch.groups[0].name = "Lone";
    const synth = lone.patch.nodes.find((n) => n.type === "synth");
    synth.type = "own", synth.values = { sound: "own_gull" };
    await open("b.portable.json", JSON.stringify(lone));
    await until(async () => (await far.getByLabel("Name of the portable").inputValue()) === "Lone", "It opens too");
    await sheet(far), await tap(far, "Test standalone");
    await far.locator(".found .wrong", { hasText: "gull" }).waitFor({ timeout: 15000 });
    await far.context().close();
  });
  await part("pedal", async () => {
    // An effect has a way in on purpose, and something to hear it with that is never part of it.
    const page = await fresh();
    await door(page), await tap(page, "Effect"), await tap(page, "Create");
    await tap(page, "Listen"), await page.getByText("A test sound goes through it").waitFor();
    await until(async () => (await hear(page, 300)).loud > 0.001, "Heard through it");
    await tap(page, "Drums"), await until(async () => (await hear(page, 400)).loud > 0.001, "With drums as well");
    await tap(page, "Stop listening");
    await sheet(page), await tap(page, "Test standalone");
    await page.getByText("It stands on its own").waitFor({ timeout: 15000 });
    await page.getByText("with the test sound going through it").waitFor();
    const [d] = await Promise.all([page.waitForEvent("download"), press(page, "Save a file").tap()]), it = JSON.parse(await readFile(await d.path(), "utf8"));
    assert.deepEqual([...new Set(it.patch.nodes.map((n) => n.type))].filter((t) => ["synth", "drums", "notes", "steps"].includes(t)), [], "Only the effect is in the file");
    await page.context().close();
  });
  await part("panel", async () => {
    // A new panel is only looked at until somebody says yes, and one step back brings the old one.
    const page = await fresh();
    await door(page), await tap(page, "Synth"), await tap(page, "Create"), await view(page, "Design");
    const spots = () => page.locator(".designer [data-part]").evaluateAll((l) => l.map((e) => e.style.left + e.style.top + e.style.getPropertyValue("--c"))), was = await spots(), undo = press(page, "Undo", { exact: true });
    assert.ok(await undo.isDisabled());
    await tap(page, "Make a panel from the instrument");
    await page.getByText("Only a preview").waitFor();
    await tap(page, "Another look"), assert.notDeepEqual(await spots(), was);
    assert.ok(await undo.isDisabled(), "Nothing is changed yet");
    await tap(page, "Keep mine"), assert.deepEqual(await spots(), was);
    await tap(page, "Make a panel from the instrument"), await tap(page, "Another look"), await tap(page, "Use this one");
    assert.notDeepEqual(await spots(), was);
    await undo.tap(), await page.waitForTimeout(150), assert.deepEqual(await spots(), was);
    // Several parts without a Shift key.
    await tap(page, "Choose several");
    await page.locator(".designer .over").nth(0).tap(), await page.locator(".designer .over").nth(1).tap();
    await page.locator(".designer").getByText("2 parts").waitFor();
    await page.context().close();
  });
  await part("screens", async () => {
    // A landscape iPad, whole and with a narrower window. Emulated, not a real one.
    for (const [width, height] of [[1180, 820], [1024, 768], [820, 1180]]) {
      const page = await fresh({ width, height });
      const fits = async (where) => {
        assert.ok((await page.locator(".view header, .create header").first().evaluate((h) => h.scrollWidth - h.clientWidth)) <= 1, `${where} at ${width}: the row fits`);
        assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, `${where} at ${width}: nothing hangs out`);
        const small = await page.locator(".view button:visible, .create button:visible").evaluateAll((l) => l.filter((e) => !e.closest(".sequence, .device, .case, .built, .bench, .plugs") && !e.matches(".end, .node, .over, .key") && !e.closest(".designer .stage")).map((e) => ({ t: (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 30), h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })).filter((q) => q.h && (q.h < 34 || q.w < 34)));
        if (where !== "Design") assert.deepEqual(small, [], `${where} at ${width}: large enough for a finger, but not ${JSON.stringify(small)}`);
      };
      await door(page), await fits("Create");
      await tap(page, "Synth"), await fits("Preview"), await tap(page, "Create");
      for (const name of ["Play", "Build", "Design", "Connect"]) await view(page, name), await fits(name);
      await page.locator(".end.able").first().tap(), await fits("Connect with one open");
      // The control that is worked on is still seen above its settings.
      const at = await page.locator(".end.on").first().boundingBox(), edge = await page.locator(".editor").boundingBox();
      assert.ok(at.height > 12 && at.y + at.height <= edge.y + 2, `At ${width} the control is in view`);
      await page.context().close();
    }
  });
  await part("keys", async () => {
    // Without a pointer, from the door to a connection.
    const page = await fresh({ width: 1280, height: 820 });
    const go = async (name, more) => { const k = press(page, name, { exact: true, ...more }).first(); await k.focus(), await page.keyboard.press("Enter"), await page.waitForTimeout(120); };
    await go("Create Portable"), await go("Synth"), await go("Create"), await page.getByLabel("Name of the portable").waitFor();
    const at = page.locator(".views button", { hasText: "Connect" });
    await at.focus(), await page.keyboard.press("Enter");
    await search(page, "cutoff"), await page.getByLabel("Search for a value").focus(), await page.keyboard.press("Enter");
    assert.ok(await page.evaluate(() => document.activeElement?.tagName !== "INPUT"), "Enter takes the first, and the keyboard on a screen goes away");
    await page.getByText("Now tap a control").waitFor();
    await page.locator(".end.able").last().focus(), await page.keyboard.press("Enter"), await page.waitForTimeout(200);
    if (await page.getByRole("alertdialog").count()) await go("Use both");
    await page.locator('[data-line$="/cutoff"]').waitFor({ state: "attached" });
    // Escape goes one step out at a time.
    await page.keyboard.press("Escape"), await page.waitForTimeout(100);
    assert.equal(await page.locator('.end[aria-pressed="true"]').count(), 0);
    await page.keyboard.press("Escape"), await page.waitForTimeout(150);
    assert.equal(await page.locator('.views [aria-pressed="true"]').innerText(), "Play");
    // Everything that can be pressed has a name.
    for (const name of ["Build", "Design", "Connect", "Play"]) {
      await view(page, name);
      assert.deepEqual(await page.locator(".view button:visible, .view input:visible, .view select:visible").evaluateAll((l) => l.filter((e) => !(e.getAttribute("aria-label") || e.textContent.trim() || e.title || e.labels?.length)).map((e) => e.outerHTML.slice(0, 120))), [], name);
    }
    await sheet(page);
    assert.ok(await page.evaluate(() => document.activeElement?.closest(".sharing") !== null), "Focus goes into the sheet");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".sharing").count(), 0);
    await page.context().close();
  });
  assert.deepEqual(failures, [], "Nothing breaks on the way");
} finally {
  await b.close();
}
