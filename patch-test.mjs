// The patch workspace from an empty canvas to exported code, in a real browser.
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath:
        process.env.CHROMIUM_PATH ??
        (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required"],
    }));
const meta = process.platform === "darwin" ? "Meta" : "Control";
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(size = { width: 1440, height: 900 }) {
  const context = await b.newContext({ viewport: size, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  const api = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    module: (type, i = 0) => page.locator(`[data-module=${type}]`).nth(i),
    count: () => page.locator(".module").count(),
    time: async () => {
      const [m, s] = (await page.locator(".time").innerText()).split(":");
      return +m * 60 + parseFloat(s.replace(/\s/g, ""));
    },
    level: async () => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")),
    // The loudest moment in a while, since single notes come and go.
    async loudest(ms = 1500) {
      let top = -200;
      for (let t = 0; t < ms; t += 100) {
        await page.waitForTimeout(100);
        top = Math.max(top, await api.level());
      }
      return top;
    },
    async code() {
      await page.waitForTimeout(450);
      return page.locator(".drawer pre").innerText();
    },
    async drag(from, to, steps = 8) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps });
      await page.mouse.move(to.x, to.y, { steps });
      await page.waitForTimeout(60);
      await page.mouse.up();
      await page.waitForTimeout(80);
    },
    async at(locator, x = 0.5, y = 0.5) {
      const box = await locator.boundingBox();
      return { x: box.x + box.width * x, y: box.y + box.height * y };
    },
    // It is shown first what would move, and done after that.
    async tidy() {
      await page.getByTitle("Tidy up the layout").click();
      const all = page.locator(".planned button", { hasText: "Whole patch" }), go = page.locator(".planned .strong");
      await all.click();
      await ((await go.isEnabled()) ? go : page.locator(".planned button", { hasText: "Cancel" })).click();
    },
    choose: (name) => page.locator(".palette .list button", { has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) }).click(),
  };
  return api;
}

async function flow() {
  const t = await open(),
    { page } = t;
  await page.getByRole("button", { name: "Start with one synth" }).click();
  await t.module("mixer").waitFor();
  assert.equal(await t.count(), 3);
  await page.locator(".tools button", { hasText: "Code" }).click();
  assert.match(await t.code(), /synth: n\("0 ~ 2 4 ~ 7 4 2"\)\n\s+\.scale\("D4:minor"\)/);
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest()) > -50, "the starter patch is heard");
  // From here on, nothing may stop or restart the music.
  let last = await t.time();
  const running = async () => {
    const now = await t.time();
    assert.ok(now > last, `transport went from ${last} to ${now}`);
    last = now;
    assert.equal(await page.getByTitle("Pause", { exact: true }).count(), 1);
  };

  // Drop a cable on nothing, get what fits, get it connected.
  const stage = await page.locator(".stage").boundingBox();
  await t.drag(await t.at(t.module("synth").locator('[data-port="level"]')), { x: stage.x + 420, y: stage.y + stage.height - 60 });
  const offered = await page.locator(".palette .list strong").allInnerTexts();
  assert.deepEqual(offered.sort(), ["Conduct", "Envelope", "Gathering", "Macro", "Motion", "Player", "Random Walk", "Velocity", "Wave", "While"]);
  await t.choose("Wave");
  assert.match(await t.code(), /\.gain\(sine\.range\(0\.2, 0\.8\)\.slow\(4\)\)/);
  await running();

  // An effect between the synth and the mixer keeps the channel where it was.
  await t.drag(await t.at(t.module("synth").locator('[data-port="out"]')), { x: stage.x + 560, y: stage.y + 40 });
  assert.ok(!(await page.locator(".palette .list strong").allInnerTexts()).includes("Euclid"), "a rhythm cannot follow a sound");
  await t.choose("Filter");
  await page.keyboard.press(meta + "+z");
  assert.equal(await t.count(), 4);
  await page.keyboard.press(meta + "+Shift+z");
  assert.equal(await t.count(), 5);
  await t.tidy();
  await t.wait(500);
  await t.drag(await t.at(t.module("filter").locator('[data-port="out"]')), await t.at(t.module("mixer").locator('[data-port="in"]').last()));
  assert.match(await t.code(), /\.lpf\(1200\)\.lpq\(4\)/);
  await running();

  // Turning a face turns the sound, and one gesture is one step back.
  const curve = t.module("filter").locator(".face");
  await t.drag(await t.at(curve, 0.6, 0.6), await t.at(curve, 0.35, 0.4));
  const turned = await t.code();
  const cutoff = +turned.match(/\.lpf\((\d+)\)/)[1];
  assert.ok(cutoff < 700, "the cutoff followed the hand: " + cutoff);
  await page.keyboard.press(meta + "+z");
  assert.match(await t.code(), /\.lpf\(1200\)/);
  await running();

  // Mutate leaves what is locked alone.
  await t.module("steps").locator(".title").click();
  await page.getByTitle("Lock against mutation").click();
  await page.locator(".tools button", { hasText: "Mutate" }).click();
  assert.match(await t.code(), /n\("0 ~ 2 4 ~ 7 4 2"\)/);
  await page.locator(".stage").focus();
  await page.keyboard.press("Escape");
  for (let i = 0; i < 3; i++) await page.locator(".tools button", { hasText: "Mutate" }).click();
  const mutant = await t.code();
  assert.match(mutant, /n\("0 ~ 2 4 ~ 7 4 2"\)/);
  assert.notEqual(mutant, turned);
  await running();

  // Taking a module out heals the chain.
  await t.module("filter").locator(".title").click();
  await page.keyboard.press("Delete");
  assert.equal(await t.count(), 4);
  assert.match(await t.code(), /synth:/);
  assert.doesNotMatch(await t.code(), /lpf|hpf|bpf/);

  // Your own Strudel, checked before it is let in.
  await page.locator(".tools .add").click();
  await page.keyboard.type("custom");
  await page.keyboard.press("Enter");
  const box = t.module("code").locator("textarea");
  await box.fill('note("c3 e3");(');
  await box.press(meta + "+Enter");
  await t.module("code").locator(".wrong").waitFor();
  assert.doesNotMatch(await t.code(), /c3 e3/);
  await box.fill('note("c3 e3").s("triangle").ply("<1 2>")');
  await box.press(meta + "+Enter");
  await t.tidy();
  await t.wait(500);
  await t.drag(await t.at(t.module("code").locator('[data-port="out"]')), await t.at(t.module("mixer").locator('[data-port="in"]').last()));
  assert.match(await t.code(), /code: note\("c3 e3"\)\.s\("triangle"\)\.ply\("<1 2>"\)/);
  await running();

  // The file people take with them.
  const saving = page.waitForEvent("download");
  await page.getByTitle("Save as .strudel").click();
  const file = await saving;
  assert.match(file.suggestedFilename(), /\.strudel$/);
  const saved = readFileSync(await file.path(), "utf8");
  assert.equal(saved.trim(), (await t.code()).trim());
  assert.match(saved, /^setcpm\(/);
  assert.match(await page.getByTitle("Open in strudel.cc").getAttribute("href"), /^https:\/\/strudel\.cc\/#[\w%]+$/);

  // It is all still there after a reload.
  await t.wait(500);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".tools button", { hasText: "Code" }).click();
  assert.equal(await t.count(), 5);
  assert.equal((await t.code()).trim(), saved.trim());

  // Code edited by hand is respected, never overwritten.
  await page.getByRole("button", { name: "Code", exact: true }).first().click();
  await page.locator(".cm-content").click();
  await page.keyboard.press(meta + "+End");
  await page.keyboard.insertText('\n\nmine: s("white*4").gain(.1)');
  await page.keyboard.press(meta + "+Enter");
  await t.wait(400);
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".banner", { hasText: "edited by hand" }).waitFor();
  await t.wait(400);
  assert.match(await t.code(), /mine:/);
  await page.getByRole("button", { name: "Go back to the patch" }).click();
  assert.doesNotMatch(await t.code(), /mine:/);
  assert.equal(await page.locator(".banner").count(), 0);
  await page.context().close();
  return "flow";
}

async function song() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Basement" }).click();
  await t.module("mixer").waitFor();
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest(2000)) > -30, "every voice may be heard beside the others");
  await t.module("mixer").getByTitle(/^Go to Full/).click();
  await page.locator(".section.here", { hasText: "Full" }).waitFor();
  const cycle = async () => parseInt((await page.locator(".cycle").innerText()).replace(/\D/g, ""));
  assert.ok((await cycle()) >= 17);
  await page.locator(".tools button", { hasText: "Code" }).click();
  await t.module("mixer").getByLabel("Bass in Floor").click();
  assert.doesNotMatch(await t.code(), /mask\("<0@8 1@8 1@16>"\)/);
  assert.ok((await cycle()) >= 17, "a change keeps its place in the song");
  await t.module("mixer").getByLabel("Mute Drums").click();
  assert.match(await t.code(), /\n_drums:/);
  await page.context().close();
  return "song";
}

async function knobs() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Glass Lead" }).click();
  await page.locator(".tools button", { hasText: "Code" }).click();
  await t.module("macro").waitFor();
  assert.match(await t.code(), /const metal = slider\(0\.2\)/);
  await page.getByTitle("Play", { exact: true }).click();
  const knob = t.module("macro").locator(".face"),
    from = await t.at(knob);
  await t.drag(from, { x: from.x, y: from.y - 40 });
  const value = +(await t.code()).match(/const metal = slider\((.+?)\)/)[1];
  assert.ok(value > 0.35, "the macro moved: " + value);
  // The same knob stands on LIVE, with the same value, and the other way round.
  await page.getByRole("button", { name: "Live", exact: true }).first().click();
  const dial = page.locator(".rack").getByLabel("metal 1", { exact: true });
  assert.equal(+(await dial.inputValue()), value);
  await dial.evaluate((el) => {
    el.value = "0.9";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".drawer pre", { hasText: "const metal = slider(0.9)" }).waitFor({ timeout: 5000 });
  // Versions are kept apart.
  await page.locator(".slots button", { hasText: "B" }).click();
  await page.getByLabel("Root").selectOption("C");
  assert.match(await t.code(), /C4:lydian/);
  await page.locator(".slots button", { hasText: "A" }).click();
  assert.match(await t.code(), /F4:lydian/);
  await page.locator(".slots button", { hasText: "B" }).click();
  assert.match(await t.code(), /C4:lydian/);
  await page.context().close();
  return "knobs";
}

// Several modules become one, and nothing about the music changes.
async function instrument() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "First Light" }).click();
  await page.locator(".tools button", { hasText: "Code" }).click();
  await t.module("chords").waitFor();
  await t.wait(500);
  const before = await t.code(),
    count = await t.count();
  await page.getByTitle("Select by dragging").click();
  for (const type of ["chords", "synth", "filter"]) await t.module(type).locator(".title").click({ position: { x: 20, y: 6 } });
  assert.equal(await page.locator(".module.picked").count(), 3);
  await page.getByTitle("Make one instrument of these").click();
  await agree(page, "Dust");
  assert.equal(await t.count(), count - 2);
  assert.equal(await t.code(), before, "the code is the same");
  const panel = page.locator(".knobs");
  while (await panel.locator("p button[aria-pressed=true]").count()) await panel.locator("p button[aria-pressed=true]").first().click();
  await panel.getByRole("button", { name: "octave", exact: true }).click();
  await panel.getByTitle("Done").click();
  // The knob outside turns the module inside. A value moved by a cable stays.
  const face = t.module("instrument");
  assert.deepEqual(await face.locator(".readout small").allTextContents(), ["octave", "tone"]);
  // Values are only there up close.
  await page.getByTitle("Actual size").click();
  await face.locator(".readout").first().focus();
  await page.keyboard.press("ArrowUp");
  assert.notEqual(await t.code(), before);
  await page.keyboard.press("ArrowDown");
  assert.equal(await t.code(), before);
  // Out and in again, by hand and by undo, and tidied on the way.
  await t.tidy();
  await t.wait(450);
  await face.locator(".title").dblclick();
  assert.equal(await t.count(), count);
  await page.locator(".frame button").click();
  assert.equal(await t.count(), count - 2);
  // It is kept as a building block, and comes back whole.
  await page.getByTitle("Keep it in the library").click();
  await page.locator(".paper").getByLabel("Name", { exact: true }).fill("Dust");
  await page.locator(".paper").getByRole("button", { name: "Keep", exact: true }).click();
  await page.locator(".paper").waitFor({ state: "detached" });
  await page.locator(".tools .add").click();
  await page.locator(".own button", { hasText: "Dust" }).first().click();
  assert.equal(await page.locator(".instrument").count(), 2);
  await page.getByTitle("Undo").click();
  assert.equal(await page.locator(".instrument").count(), 1);
  await t.wait(900);
  await page.reload();
  await page.locator(".workspaces button", { hasText: "Patch" }).click();
  await face.waitFor();
  assert.deepEqual(await face.locator(".readout small").allTextContents(), ["octave", "tone"]);
  await page.context().close();
  return "instrument";
}
// Drums any rhythm can play, sections that move values, and Mutate held back.
async function moving() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Undertow" }).click();
  await t.module("mixer").waitFor();
  await page.locator(".tools button", { hasText: "Code" }).click();
  const first = await t.code();
  assert.match(first, /\.struct\("x\(4,16\)"\)/);
  assert.match(first, /"0 _ ~ 0 0/, "steps can be held");
  assert.match(first, /\.velocity\("1 1 1 0\.5/, "and struck with different force");
  assert.match(first, /\.lpf\(arrange\(\[8, "\d+"\], \[8, saw\.rangex\(/);
  assert.match(first, /\.duckorbit\(2\)/);
  assert.doesNotMatch(first, /flash|Aurora/, "the picture is no part of the sound");
  await page.getByTitle("See everything").click();
  await t.wait(400);
  // The sheet: hold one value, and take one section somewhere else.
  await t.module("filter").locator(".title").click();
  await page.getByTitle("Each value, section by section").click();
  const sheet = page.locator(".values-sheet");
  await sheet.getByLabel("Keep bite when mutating").click();
  const part = sheet.getByLabel("tone in Under");
  const from = await t.at(part);
  await t.drag(from, { x: from.x, y: from.y - 12 });
  const second = await t.code();
  assert.notEqual(second, first);
  await part.press("Backspace");
  assert.match(await t.code(), /\[16, "420"\]/, "a section goes back to the value itself");
  await sheet.getByTitle("Done").click();
  for (let i = 0; i < 3; i++) await page.getByTitle("Mutate", { exact: true }).click();
  assert.match(await t.code(), /\.lpq\(9\)/, "a held value stays");
  // It is all still there after a reload.
  const kept = await t.code();
  await t.wait(1200);
  await page.reload();
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  if (!(await page.locator(".drawer pre").count())) await page.locator(".tools button", { hasText: "Code" }).click();
  assert.equal(await t.code(), kept);
  await page.context().close();
  return "moving";
}

// A pump presses the channel down and leaves its volume alone.
async function pump() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Undertow" }).click();
  await t.module("mixer").waitFor();
  await page.getByTitle("Play", { exact: true }).click();
  await t.module("mixer").getByTitle(/^Go to Under/).click();
  // Only the chords, which hold on: what moves the level now is the kick.
  await t.module("mixer").getByLabel("Solo Water").click();
  // A chord that began before the change is not begun again, so wait for the next.
  await t.wait(6000);
  const measure = async () => {
    const list = [];
    for (let i = 0; i < 60; i++) {
      list.push(await t.level());
      await t.wait(40);
    }
    list.sort((a, b) => a - b);
    return { low: list[6], high: list[54] };
  };
  const pressed = await measure();
  console.log("   pumped", pressed.low, "to", pressed.high, "dB");
  assert.ok(pressed.high > -45, "the chords are heard: " + pressed.high);
  assert.ok(pressed.high - pressed.low > 5, "and pushed down");
  await page.context().close();
  return "pump";
}

// The picture follows the patch, and a file can be played.
async function pictures() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Undertow" }).click();
  await t.module("screen").waitFor();
  await page.getByTitle("Play", { exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Visualization"]').value === "Aurora");
  await t.module("mixer").getByTitle(/^Go to Under/).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Visualization"]').value === "Rhizome");
  await page.getByTitle("Stop", { exact: true }).click();
  // Half a second of a tone, dropped on the stage.
  const rate = 22050,
    n = rate / 2,
    wav = Buffer.alloc(44 + n * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + n * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.sin((i / rate) * 440 * 6.283) * 20000, 44 + i * 2);
  await page.evaluate(
    ([data]) => {
      const file = new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], "Min Röst 1.wav", { type: "audio/wav" }),
        dt = new DataTransfer();
      dt.items.add(file);
      const stage = document.querySelector("[data-module]").closest(".stage"),
        r = stage.getBoundingClientRect();
      stage.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 80, clientY: r.top + 80 }));
    },
    [wav.toString("base64")],
  );
  await t.module("own").waitFor();
  await page.locator(".tools button", { hasText: "Code" }).click();
  assert.match(await t.code(), /s\("own_min_rost_1"\)/);
  await t.module("mixer").getByLabel("Solo min rost 1").click();
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest(4000)) > -40, "the file is heard");
  // The file is still in the browser after a reload.
  await t.wait(1200);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await t.module("own").waitFor();
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest(4000)) > -40, "and heard again after a reload");
  await page.context().close();
  return "pictures";
}

// Drawing must not ask Strudel the same thing over and over.
async function smooth() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "First Light" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  await t.wait(2500);
  const slow = await page.evaluate(
    () =>
      new Promise((done) => {
        const gaps = [];
        let last = performance.now();
        const step = (now) => {
          gaps.push(now - last);
          last = now;
          gaps.length < 90 ? requestAnimationFrame(step) : done(gaps.sort((a, b) => a - b)[45]);
        };
        requestAnimationFrame(step);
      }),
  );
  console.log("   median frame", slow.toFixed(1), "ms");
  assert.ok(slow < 34, "the patch keeps moving: " + slow);
  await page.context().close();
  return "smooth";
}

/** One drum gets a sound, a channel and effects of its own, and a synth to play it. */
async function drums() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Loose Change" }).click();
  await t.module("mixer").waitFor();
  const edit = async () => {
    await t.module("drums").locator(".title").click({ position: { x: 20, y: 6 } });
    await page.keyboard.press("f");
    await t.module("drums").getByRole("button", { name: "Edit" }).click();
    return page.getByLabel("Instrument details");
  };
  let panel = await edit();
  const list = panel.getByLabel("Row sample");
  assert.ok((await list.locator("option").count()) < 20, "only drums that suit the kick");
  await list.selectOption("*");
  assert.ok((await list.locator("option").count()) > 100, "every sound on request");
  await list.selectOption("vcsl_cajon");
  assert.equal(await list.inputValue(), "vcsl_cajon");
  await list.selectOption("");
  const before = await t.count();
  await panel.getByRole("button", { name: "Own channel" }).click();
  assert.equal(await t.count(), before + 1);
  await page.locator(".tools button", { hasText: "Code" }).click();
  assert.match(await t.code(), /\nkick:/);
  await page.getByTitle("Undo", { exact: true }).click();
  assert.equal(await t.count(), before, "undo puts it back");
  panel = await edit();
  await panel.getByRole("button", { name: "Whole kit on synths" }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator("[data-module=trigger]").count(), 2);
  assert.match(await t.code(), /synthKick:[\s\S]*synthSnare:/);
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest(2500)) > -50, "the synths are heard");
  assert.equal(await page.locator("footer", { hasText: "Playing" }).count(), 1);
  await page.context().close();
  return "drums";
}

/** Parts that already play, and a whole patch by surprise. */
async function ideas() {
  const t = await open(),
    { page } = t;
  await page.getByRole("button", { name: "Surprise me" }).click();
  await t.module("mixer").waitFor();
  assert.ok((await t.count()) > 10);
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest(4000)) > -50, "a surprise is heard");
  await page.locator(".tools button", { hasText: "Code" }).click();
  const one = await t.code();
  await page.getByTitle("Surprise me with a new patch").click();
  await page.waitForTimeout(500);
  assert.notEqual(await t.code(), one);
  await page.getByTitle("Undo", { exact: true }).click();
  await page.waitForTimeout(500);
  assert.equal(await t.code(), one, "undo brings the last patch back");
  const before = await t.count();
  await page.locator(".tools .add").click();
  await page.locator(".palette input").fill("acid");
  assert.equal(await page.locator(".parts button").count(), 1);
  await page.keyboard.press("Enter");
  assert.equal(await t.count(), before + 5);
  assert.match(await t.code(), /acid/i);
  // A new Quantizer starts in the key of the patch.
  await page.getByLabel("Root").selectOption("F#");
  await page.getByLabel("Scale", { exact: true }).selectOption("dorian");
  await page.locator(".tools .add").click();
  await t.choose("Quantizer");
  assert.match(await t.module("quantizer").textContent(), /F#[\s\S]*dorian/);
  assert.equal(await page.locator("footer", { hasText: "Playing" }).count(), 1);
  await page.context().close();
  return "ideas";
}

async function voices() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Rose Window" }).click();
  await t.module("mixer").waitFor();
  await page.locator(".tools button", { hasText: "Code" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  const edit = async (type, i = 0) => {
    await page.keyboard.press("Escape");
    await t.module(type, i).locator(".title").click();
    await t.module(type, i).locator(".detail").click();
  };
  const add = async (name) => {
    await page.keyboard.press("Escape");
    await page.locator(".tools .add").click();
    await t.choose(name);
    await t.wait(300);
  };
  // The bass of the chords gets a synth and a channel of its own.
  const channels = async () => (await t.code()).match(/\.orbit\(/g).length;
  const before = await channels();
  await edit("chords");
  await page.getByRole("button", { name: "Bass on its own" }).click();
  assert.equal(await channels(), before + 1);
  assert.equal(await page.locator("[data-module=voice]").count(), 2);
  assert.ok((await t.loudest()) > -60, "it is heard");
  // A drum can be a recording, and Acoustic another instrument.
  await edit("drum");
  await page.getByLabel("Drum sound").selectOption("bd");
  assert.match(await t.code(), /s\("bd"\)/);
  await edit("sampler");
  await page.getByLabel("Instrument", { exact: true }).selectOption("steinway");
  assert.match(await t.code(), /steinway/);
  // One drum strikes the picture, and still plays in the kit.
  await add("Drums");
  await edit("drums");
  await page.getByRole("button", { name: "Strike the picture" }).click();
  assert.ok(await page.locator('[data-module=drums] [data-port="out.kick"].full').count(), "a cable from that drum");
  assert.equal(await page.locator("[data-module=trigger]").count(), 0);
  // A Master needs no cable. Turned down, everything is quiet.
  await add("Master");
  await page.keyboard.press("Escape");
  // The overview may lie over its left side.
  const lid = await t.module("master").locator(".face").boundingBox(),
    box = { x: lid.x + lid.width - 6, y: lid.y + lid.height / 2 };
  await t.drag(box, { x: box.x - 40, y: box.y });
  const code = await t.code();
  assert.match(code, /const master = \(?x\)? =>[\s\S]*\.djf\(/);
  assert.equal(code.match(/\.apply\(master\)/g).length, code.match(/\.orbit\(/g).length, "every channel goes through it");
  assert.ok((await t.loudest()) > -70, "and it still plays");
  await page.locator(".tools .add").click();
  assert.equal(await page.locator(".palette .list strong", { hasText: /^Master$/ }).count(), 0, "one is enough");
  await page.context().close();
  return "voices, recordings and Master";
}

/** What everything is called, where a cable lands, and the way back to the examples. */
async function clear() {
  const t = await open(),
    { page } = t;
  await page.locator(".gallery button", { hasText: "Mercury" }).click();
  await t.module("mixer").waitFor();
  await t.wait(500);
  const names = (type) => t.module(type).locator(".port-label:visible").allInnerTexts();
  assert.deepEqual(await names("vLight"), ["picture", "strikes"]);
  assert.deepEqual(await names("screen"), ["strikes", "picture", "background"]);
  assert.deepEqual(await names("synth"), ["notes", "rhythm"]);
  assert.deepEqual(await names("filter"), [], "one way in is clear by itself");
  const hit = t.module("vLight").locator('[data-port="hit"]');
  assert.equal(await hit.getAttribute("title"), "strikes · takes rhythm, sound or notes · drag a cable here, or press to choose");
  assert.match(await t.module("filter").locator('[data-port="in"]').getAttribute("title"), /^sound · takes sound · from Bass$/);
  // While a cable is held it says where it would land, and it lands there.
  const from = await t.at(t.module("drums").locator('[data-port="out.snare"]')),
    to = await t.at(hit),
    note = page.locator(".landing");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 90, { steps: 4 });
  assert.match(await note.innerText(), /^Not here\. Nothing goes into Bass line/, "it is said why something does not fit");
  await page.mouse.move(from.x + 60, from.y + 4, { steps: 2 });
  await page.mouse.move(to.x + 4, to.y, { steps: 6 });
  assert.equal(await note.innerText(), "strikes on Light");
  await page.mouse.up();
  assert.equal(await note.count(), 0);
  assert.match(await hit.getAttribute("title"), /from Drums \(snare\)$/);
  await page.keyboard.press("Escape");
  // Values can be changed where they are listed, in one step to undo.
  await t.module("filter").locator(".title").click();
  await page.getByTitle("Each value, section by section").click();
  const bite = page.locator(".values-sheet").getByRole("slider", { name: "bite" }),
    was = await bite.getAttribute("aria-valuenow"),
    at = await t.at(bite);
  await t.drag(at, { x: at.x + 40, y: at.y });
  assert.notEqual(await bite.getAttribute("aria-valuenow"), was);
  assert.equal(await t.module("filter").locator(".values").getByRole("slider", { name: "bite" }).getAttribute("aria-valuenow"), await bite.getAttribute("aria-valuenow"));
  await page.getByTitle("Undo", { exact: true }).click();
  assert.equal(await bite.getAttribute("aria-valuenow"), was);
  // Escape closes the panel first, and it stays closed.
  await page.locator(".stage").focus();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".values-sheet").count(), 0);
  // Straight to a kind of module.
  await page.keyboard.press("a");
  await page.getByRole("navigation", { name: "Go to" }).getByRole("button", { name: "Movement" }).click();
  const list = await page.locator(".palette .list").boundingBox(),
    head = await page.locator('.palette [data-head="Movement"]').boundingBox();
  assert.ok(Math.abs(head.y - list.y) < 12, "the heading is at the top");
  await page.keyboard.press("Escape");
  // The examples can be reached from a patch, and nothing is lost by looking.
  const count = await t.count(),
    look = async () => (await page.locator(".project").click(), page.getByRole("button", { name: "Patch examples" }).click());
  await look();
  const all = await page.locator(".gallery button").count();
  await page.getByRole("button", { name: /^Shader Lab \d/ }).click();
  assert.ok((await page.locator(".gallery button").count()) < all);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".gallery").count(), 0);
  assert.equal(await t.count(), count);
  await look();
  await page.getByRole("button", { name: /^All \d/ }).click();
  await page.locator(".gallery button", { hasText: "Undertow" }).click();
  await page.locator(".gallery").waitFor({ state: "detached" });
  assert.equal(await page.locator(".project").innerText(), "Undertow");
  await page.locator(".project").click();
  assert.equal(await page.locator(".menu button", { hasText: "Mercury" }).count(), 1, "the one before is kept");
  await page.context().close();
  return "names, landings and the examples";
}

try {
  // Name one or more to run only those.
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const run = async (list) => {
    for (const name of await Promise.all(list.filter((f) => !only.length || only.includes(f.name)).map((f) => f()))) console.log("ok", name);
  };
  await run([flow, song, knobs, instrument]);
  await run([moving, pump, pictures, ideas]);
  await run([drums, voices, clear]);
  await run([smooth]);
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
