// Sound Lab in a real browser: from a synth to an instrument with one knob, while the music plays.
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required"],
    }));
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(what, { width = 1180, height = 820, touch = false } = {}) {
  const context = await b.newContext({ viewport: { width, height }, hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator("button", { hasText: what }).first().click();
  await page.locator('[data-module="mixer"]').waitFor();
  const t = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    level: async () => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200")),
    async loudest(ms = 1500) {
      let top = -200;
      for (let i = 0; i < ms; i += 60) (await page.waitForTimeout(60), (top = Math.max(top, await t.level())));
      return top;
    },
    /** The code that plays, read where it is shown. */
    async code() {
      await page.waitForTimeout(500);
      const shut = !(await page.locator(".drawer").count());
      if (shut) await page.locator(".tools button", { hasText: "Code" }).click();
      const code = await page.locator(".drawer pre").innerText();
      if (shut) await page.getByTitle("Close code").click();
      return code;
    },
    async drag(from, to) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
      await page.mouse.move(to.x, to.y, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(80);
    },
    async at(locator, x = 0.5, y = 0.5) {
      const q = await locator.boundingBox();
      return { x: q.x + q.width * x, y: q.y + q.height * y };
    },
    time: async () => {
      const [m, s] = (await page.locator(".time").innerText()).split(":");
      return +m * 60 + parseFloat(s.replace(/\s/g, ""));
    },
    enter: (type, i = 0) => page.locator(`[data-module="${type}"] .face`).nth(i).dblclick(),
    close: () => context.close(),
  };
  return t;
}

const slider = (page, name) => page.locator('[data-lab="sound"]').getByRole("slider", { name, exact: true });
async function session() {
  const t = await open("Start with one synth"),
    { page } = t;
  const lab = page.locator('[data-lab="sound"]');
  await page.getByTitle("Play", { exact: true }).click();
  assert.ok((await t.loudest()) > -50);
  const before = await t.code(),
    began = await t.time();
  // From the voice itself, and it sounds as it did.
  await page.locator('[data-module="synth"] .title').click();
  await page.getByTitle(/Turn it into an instrument/).click();
  await lab.waitFor();
  await page.keyboard.press("Escape");
  await lab.waitFor({ state: "detached" });
  const as = (code) => ["s", "attack", "decay", "sustain", "release", "gain", "scale"].map((k) => new RegExp(`\\.${k}\\(([^)]*)\\)`).exec(code)?.[1]);
  assert.deepEqual(as(await t.code()), as(before), "the same sound");
  await t.enter("tone");
  await lab.waitFor();
  // A second wave an octave below.
  await lab.getByRole("combobox", { name: "Wave of source B" }).selectOption("square");
  await slider(page, "blend between A and B").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowRight");
  // A filter, and its envelope dragged to a pluck.
  await lab.getByRole("combobox", { name: "Kind of filter" }).selectOption("low");
  const plate = lab.locator("canvas.bend").first(),
    was = await slider(page, "filter decay").innerText();
  await t.drag(await t.at(plate, 0.26, 0.9), await t.at(plate, 0.12, 0.9));
  assert.notEqual(await slider(page, "filter decay").innerText(), was, "the corner was dragged");
  // An exact value, typed.
  await slider(page, "tone (cutoff)").click();
  await lab.getByRole("textbox", { name: "tone (cutoff)" }).fill("0.4 k");
  await page.keyboard.press("Enter");
  assert.equal(await slider(page, "tone (cutoff)").getAttribute("aria-valuenow"), "400");
  await slider(page, "how far the envelope opens the filter").click();
  await lab.getByRole("textbox", { name: "how far the envelope opens the filter" }).fill("2.5");
  await page.keyboard.press("Enter");
  // One knob, onto two values: by tapping, and by dragging.
  await lab.getByRole("button", { name: "New knob" }).click();
  assert.equal(await lab.locator('.fits[data-dest="tone"]').count(), 1);
  await slider(page, "tone (cutoff)").click();
  assert.equal(await lab.locator(".route").count(), 1);
  await t.drag(await t.at(lab.getByRole("button", { name: "Connect Bite" })), await t.at(slider(page, "filter decay")));
  await lab.getByRole("button", { name: "Show all" }).click();
  assert.equal(await lab.locator(".route").count(), 2);
  const depth = slider(page, "How far Bite moves decay");
  await depth.click();
  await lab.getByRole("textbox", { name: "How far Bite moves decay" }).fill("-40%");
  await page.keyboard.press("Enter");
  assert.equal(await depth.getAttribute("aria-valuenow"), "-0.4");
  // The wave cannot reach what is only read when a note begins.
  await lab.getByRole("button", { name: "Connect Wave" }).click();
  assert.equal(await lab.locator('.dull[data-dest="attack"]').count(), 1);
  await page.keyboard.press("Escape");
  // Undo stays inside, and takes one thing at a time.
  await page.keyboard.press("ControlOrMeta+z");
  assert.notEqual(await depth.getAttribute("aria-valuenow"), "-0.4");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  assert.equal(await depth.getAttribute("aria-valuenow"), "-0.4");
  // As it was, equally loud, and back.
  await lab.getByRole("button", { name: "As it was" }).click();
  await t.wait(600);
  assert.equal(await lab.getByRole("button", { name: "As it was" }).getAttribute("aria-pressed"), "true");
  await lab.getByRole("button", { name: "Now", exact: true }).click();
  // A name, and the library.
  await lab.getByRole("textbox", { name: "Name of the instrument" }).fill("Copper Test");
  await page.keyboard.press("Enter");
  await lab.getByRole("button", { name: "Keep", exact: true }).click();
  await agree(page, "Copper Test");
  await lab.getByRole("button", { name: "Patch", exact: true }).click();
  assert.equal(await page.locator('[data-module="tone"] .title').innerText().then((s) => s.includes("Copper Test")), true);
  const code = await t.code();
  assert.match(code, /\.lpf\(400\)/);
  assert.match(code, /\.layer\(/);
  assert.ok((await t.loudest()) > -50, "it is still heard");
  assert.ok((await t.time()) > began + 3, "the music never stopped");
  assert.equal(await page.getByTitle("Pause", { exact: true }).count(), 1);
  await t.close();
  return "from a synth to one knob";
}
async function hands() {
  const t = await open("Slack Water"),
    { page } = t;
  await t.enter("tone");
  const lab = page.locator('[data-lab="sound"]');
  await lab.waitFor();
  const key = (n) => lab.locator(`[data-key="${n}"]`);
  // A slow pad that is held, and silence at once. The music is not playing.
  assert.ok((await t.loudest(300)) < -70);
  const a = await t.at(key(60), 0.5, 0.9);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  assert.ok((await t.loudest(1500)) > -50, "a held note");
  await lab.getByRole("button", { name: "Silence" }).evaluate((el) => el.click());
  await t.wait(700);
  assert.ok((await t.loudest(300)) < -60, "is silent at once");
  await page.mouse.up();
  // Letting go in the ordinary way, with Hold and chords.
  await lab.getByRole("button", { name: "Chord" }).click();
  await lab.getByRole("button", { name: "Hold" }).click();
  await key(60).click({ position: { x: 5, y: 95 } });
  assert.equal(await lab.locator(".keys .down").count(), 1);
  assert.ok((await t.loudest(1300)) > -50);
  await lab.getByRole("button", { name: "Hold" }).click();
  assert.equal(await lab.locator(".keys .down").count(), 0);
  // It fades by its own release, which is long here, and does not get stuck.
  await t.wait(4200);
  assert.ok((await t.loudest(300)) < -60, "nothing is stuck");
  // Many quick ones from the computer's keyboard leave nothing behind.
  for (const k of "asdfghjasdfgh") await page.keyboard.press(k);
  // A phrase that goes round, stopped by closing the lab.
  await lab.getByRole("button", { name: "Phrase" }).click();
  assert.ok((await t.loudest(1500)) > -55);
  await lab.getByRole("button", { name: "Patch", exact: true }).click();
  await t.wait(700);
  assert.ok((await t.loudest(300)) < -60, "closing the lab stops what was played by hand");
  await t.close();
  return "held, let go and silenced";
}
async function library() {
  const t = await open("Copper Wire"),
    { page } = t;
  const lab = page.locator('[data-lab="sound"]');
  await t.enter("tone");
  await lab.waitFor();
  await page.getByTitle("Play", { exact: true }).click();
  // Another instrument while it plays, and the cable into its first knob stays.
  await lab.getByRole("button", { name: "Library" }).click();
  await lab.locator(".load", { hasText: "Paper Reed" }).click();
  assert.equal(await lab.getByRole("textbox", { name: "Name of the instrument" }).inputValue(), "Paper Reed");
  assert.equal(await lab.getByText("moved by Velocity").count(), 1);
  assert.ok((await t.loudest(1500)) > -50, "a wave drawn by hand is heard");
  // Draw on it.
  const plate = lab.locator("canvas.pen").first(),
    before = await t.at(plate, 0.2, 0.8);
  await t.drag(before, await t.at(plate, 0.8, 0.2));
  await lab.getByRole("button", { name: "Keep", exact: true }).click();
  await agree(page, "Mine");
  await lab.getByRole("button", { name: "Library" }).click();
  await lab.getByRole("button", { name: "Duplicate Mine" }).click();
  await lab.getByRole("button", { name: "Rename Mine 2" }).click();
  await agree(page, "Other");
  assert.deepEqual(await lab.locator(".item b").allInnerTexts().then((l) => l.slice(5).sort()), ["Mine", "Other"]);
  await lab.getByRole("button", { name: "Close the library" }).click();
  // What is changed here is not changed there.
  await slider(page, "level").click();
  await lab.getByRole("textbox", { name: "level" }).fill("11%");
  await page.keyboard.press("Enter");
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("phase-sounds")).find((v) => v.name === "Mine")?.base.level);
  assert.notEqual(await kept(), 0.11);
  await lab.getByRole("button", { name: "Update" }).click();
  await agree(page);
  assert.equal(await kept(), 0.11, "only when it is asked for");
  // The library can go. The patch has its own.
  await t.wait(900);
  await page.evaluate(() => localStorage.removeItem("phase-sounds"));
  const code = (await lab.getByRole("button", { name: "Patch", exact: true }).click(), await t.code());
  await t.wait(1200);
  await page.reload();
  await page.locator(".lane, .module").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  assert.equal(await t.code(), code, "the same after a reload");
  await t.close();
  return "a library, and patches that do without it";
}
async function tablet() {
  const t = await open("Copper Wire", { touch: true }),
    { page } = t;
  const lab = page.locator('[data-lab="sound"]');
  await t.enter("tone");
  await lab.waitFor();
  // By touch alone: the source first, and then what it is to turn.
  await lab.getByRole("button", { name: "Connect Velocity" }).tap();
  await slider(page, "blend between A and B").tap();
  assert.equal(await lab.locator(".route").count(), 2, "what moves the blend is shown");
  await lab.getByRole("button", { name: /^Remove Velocity from blend/ }).tap();
  const body = await lab.locator(".body").boundingBox();
  for (const el of await lab.locator("h3").all()) {
    const q = await el.boundingBox();
    assert.ok(q.x >= 0 && q.x + q.width <= 1181, "nothing hangs outside");
  }
  assert.ok(body.y + body.height <= 821);
  await lab.locator('[data-key="60"]').tap();
  assert.equal(await lab.locator(".keys .down").count(), 0);
  await t.close();
  return "by touch";
}

try {
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const list = [session, hands, library, tablet].filter((f) => !only.length || only.includes(f.name));
  for (let i = 0; i < list.length; i += 2) for (const name of await Promise.all(list.slice(i, i + 2).map((f) => f()))) console.log("ok", name);
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
