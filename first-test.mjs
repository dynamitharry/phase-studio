// The first minute, gliding between scenes, and a tablet under the fingers.
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      // The browser's own rule about sound applies: one press has to be enough.
    }));
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(options, met = true) {
  const context = await b.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  if (met) await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  return page;
}
const level = async (page) => parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200"));
async function loudest(page, ms = 1500) {
  let top = -200;
  for (let t = 0; t < ms; t += 100) {
    await page.waitForTimeout(100);
    top = Math.max(top, await level(page));
  }
  return top;
}

async function first() {
  const page = await open({}, false);
  await page.locator(".cue", { hasText: "Press" }).waitFor({ timeout: 30000 });
  await page.locator(".mark").click();
  await page.locator("footer", { hasText: "Playing" }).waitFor();
  assert.equal(await page.locator(".monitor.stage").count(), 1);
  await page.locator(".doors").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Turn the knobs" }).click();
  await page.locator("[data-module=macro]").waitFor();
  assert.ok((await loudest(page)) > -50, "it is heard");
  assert.equal(await page.locator(".banner").count(), 0, "nothing went wrong on the first note");
  await page.waitForTimeout(500);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  assert.equal(await page.locator(".intro").count(), 0, "it is shown once");
  await page.context().close();
  return "first minute";
}

async function glide() {
  const page = await open();
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.locator(".project").click();
  await page.locator(".menu button", { hasText: "Night Signals" }).click();
  await page.locator(".workspaces button", { hasText: "Live" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  await page.locator("footer", { hasText: "Playing" }).waitFor();
  const field = page.locator(".field"),
    names = () => page.locator(".lane .track b").allTextContents(),
    at = async () => +(await field.getAttribute("aria-valuenow"));
  const drag = async (from, to) => {
    const q = await field.boundingBox(),
      w = q.width - 40,
      y = q.y + 40;
    await page.mouse.move(q.x + 20 + w * from, y);
    await page.mouse.down();
    await page.mouse.move(q.x + 20 + w * to, y, { steps: 15 });
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForTimeout(150);
  };
  await page.getByLabel("Glide to").selectOption("Chorus");
  await drag(0, 0.5);
  assert.ok(Math.abs((await at()) - 50) < 4, "it stays where it is let go");
  assert.ok((await loudest(page)) > -40, "both are heard");
  assert.equal((await names()).length, 4);
  await drag(0.5, 0);
  assert.equal(await at(), 0);
  assert.equal((await names()).length, 4, "going back changes nothing");
  await drag(0, 1);
  assert.deepEqual(await names(), ["Keys", "Lead", "Kick", "Bass", "Hats"]);
  assert.ok((await loudest(page)) > -40);
  // The way back is still open.
  await drag(1, 0);
  assert.equal((await names()).length, 4);

  // The same music with another cutoff: the knob itself travels, in ratios.
  const cutoff = page.locator(".rack .dial input").nth(3);
  const turn = (v) =>
    cutoff.evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);
  await turn("100");
  await page.getByRole("button", { name: "Snapshot" }).click();
  await agree(page, "Dark");
  await turn("3000");
  await page.getByLabel("Glide to").selectOption("Dark");
  await drag(0, 0.5);
  const half = +(await cutoff.inputValue());
  assert.ok(half > 480 && half < 640, "halfway by ear: " + half);
  await page.getByLabel("Glide length").selectOption("2");
  await page.getByRole("button", { name: "Glide", exact: true }).click();
  await page.waitForFunction(() => +document.querySelector(".field").getAttribute("aria-valuenow") === 100, null, { timeout: 12000 });
  await page.waitForTimeout(300);
  assert.equal(+(await cutoff.inputValue()), 100);
  assert.ok((await loudest(page)) > -45);
  assert.equal(await page.locator(".error").count(), 0);
  await page.context().close();
  return "glide";
}

async function tablet() {
  const page = await open({ viewport: { width: 744, height: 1133 }, hasTouch: true, isMobile: true });
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  const fits = async (where) => {
    // Not innerWidth: Chromium lets that grow along with a page that is too wide.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth), room = page.viewportSize().width;
    assert.ok(wide <= room, where + " is " + wide + " wide in " + room);
  };
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await fits("Code");
  // Check both sides of the header breakpoints with the actual UI fonts.
  for (const width of [1251, 1320, 1321, 1401, 1460, 1461]) {
    await page.setViewportSize({ width, height: 900 });
    await fits("Studio header");
  }
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.locator(".workspaces button", { hasText: "Patch" }).tap();
  await page.locator(".gallery button", { hasText: "First Light" }).tap();
  await page.locator("[data-module=chords]").waitFor();
  await page.waitForTimeout(500);
  await fits("Patch");
  await page.getByTitle("Select by dragging").tap();
  for (const type of ["chords", "synth"]) {
    await page.locator(`[data-module=${type}] .title`).first().tap({ position: { x: 20, y: 6 } });
    await page.waitForTimeout(200);
  }
  await page.getByTitle("Make one instrument of these").tap();
  await agree(page, "Dust");
  await page.locator(".instrument").waitFor();
  assert.equal(await page.locator(".module.off").count(), 0, "tools that appear are not pressed");
  await page.locator(".workspaces button", { hasText: "Live" }).tap();
  await fits("Live");
  await page.context().close();
  return "tablet";
}

/** Naming and deleting are asked about in the page itself, and the music goes on meanwhile. */
async function asks() {
  const page = await open({ viewport: { width: 1440, height: 900 } });
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  page.on("dialog", (d) => (failures.push("the browser asked: " + d.message()), d.dismiss()));
  const ask = page.locator("dialog[open]"),
    yes = ask.locator(".yes"),
    scenes = page.locator(".launch"),
    snapshot = page.getByRole("button", { name: "Snapshot" }),
    time = async () => {
      const [m, s] = (await page.locator(".time").innerText()).split(":");
      return +m * 60 + parseFloat(s.replace(/\s/g, ""));
    };
  await page.locator(".workspaces button", { hasText: "Live" }).click();
  await page.getByTitle("Play", { exact: true }).click();
  await page.waitForTimeout(800);
  await snapshot.click();
  const from = await time();
  assert.ok((await loudest(page)) > -50, "it plays while it asks");
  assert.ok((await time()) > from + 0.5, "and the time goes on");
  assert.equal(await ask.locator("input").inputValue(), "Intro");
  // The name can be typed at once. Space and Escape belong to the question.
  await page.keyboard.type("My part");
  await page.keyboard.press("Enter");
  assert.deepEqual(await scenes.locator("visible=true").evaluateAll((all) => all.map((e) => e.lastChild.textContent.trim())), ["My part"]);
  await snapshot.click();
  await ask.locator("input").fill("My part");
  assert.equal(await yes.innerText(), "Replace My part");
  await ask.locator("input").fill("  ");
  assert.ok(await yes.isDisabled(), "a scene needs a name");
  await page.keyboard.press("Escape");
  assert.equal(await ask.count(), 0);
  assert.equal(await scenes.count(), 1);
  // Two scenes cannot share a name, and deleting can be called off.
  await snapshot.click();
  await agree(page, "Other");
  await page.locator(".workspaces button", { hasText: "Code" }).click();
  await page.getByRole("button", { name: "Scenes", exact: true }).click();
  await page.getByTitle("Rename scene").nth(1).click();
  await ask.locator("input").fill("My part");
  assert.ok(await yes.isDisabled());
  assert.match(await ask.innerText(), /Another scene has that name/);
  await ask.getByRole("button", { name: "Cancel" }).click();
  await page.getByTitle("Delete scene").first().click();
  await ask.getByRole("button", { name: "Cancel" }).click();
  assert.equal(await scenes.count(), 2);
  await page.getByTitle("Delete scene").first().click();
  await agree(page);
  assert.deepEqual(await scenes.evaluateAll((all) => all.map((e) => e.lastChild.textContent.trim())), ["Other"]);
  // Projects.
  const project = page.locator(".project");
  await project.click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await agree(page, "Renamed");
  assert.equal(await project.innerText(), "Renamed");
  await page.context().close();
  return "questions in the page";
}

/** On a tablet every button is inside the screen, in every row and every view. */
async function reach() {
  for (const [width, height] of [[744, 1133], [820, 1180], [1180, 820]]) {
    const page = await open({ viewport: { width, height }, hasTouch: true, isMobile: true });
    await page.locator(".lane").first().waitFor({ state: "attached", timeout: 30000 });
    const look = async (where) => {
      await page.waitForTimeout(300);
      const lost = await page.evaluate(() =>
        [...document.querySelectorAll("header button, header select, .transport button, .bar button, .analyzer-head button, .tools button, .actions button")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => r.width && r.right > innerWidth + 1)
          .map(([e]) => e.title || e.textContent.trim()),
      );
      assert.deepEqual(lost, [], `outside the screen in ${where}, ${width} wide`);
    };
    await look("Code");
    const tempo = await page.getByTitle("Increase BPM").boundingBox();
    assert.ok(tempo.width >= 36 && tempo.height >= 34, "the tempo can be hit with a finger");
    await page.locator(".workspaces button", { hasText: "Live" }).tap();
    await look("Live");
    await page.locator(".workspaces button", { hasText: "Patch" }).tap();
    await page.locator(".gallery button", { hasText: "Eclipse" }).tap();
    const world = page.locator("[data-module=vWorld]");
    await world.waitFor();
    await page.waitForTimeout(700);
    await look("Patch");
    // From far away a tap says what the sockets are, and shows the way in.
    await world.locator(".title").tap({ force: true });
    assert.ok((await world.locator(".port-label:visible").count()) > 0, "names of the sockets");
    await look("the actions");
    await page.locator(".actions").getByText("Open World").tap();
    await page.locator(".lab.inside").waitFor();
    await look("World");
    await page.context().close();
  }
  return "everything within reach";
}

try {
  for (const name of await Promise.all([first(), glide(), tablet(), asks(), reach()])) console.log("ok", name);
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
