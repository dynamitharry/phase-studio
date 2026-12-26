// Logic Lab in a real browser: seen, changed, pinned and kept while it plays.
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

const names = (lab) => lab.locator(".bar b").allInnerTexts();
async function deciding() {
  const t = await open("Answering Machine"),
    { page } = t;
  const lab = page.locator('[data-lab="logic"]');
  await page.getByTitle("Play", { exact: true }).click();
  await t.enter("rules");
  await lab.waitFor();
  await lab.locator(".bar.now").waitFor();
  const before = await names(lab);
  assert.ok(before.includes("Root") && before.includes("Fill") && before.includes("Answer"), before.join());
  // A bar tells why.
  await lab.locator(".bar", { hasText: "Root" }).first().click();
  assert.match(await lab.locator(".why").innerText(), /\d kicks last bar[\s\S]*Root/);
  // Another threshold, while it plays: by the count in the rule.
  for (let i = 0; i < 4; i++) await lab.getByRole("button", { name: "More: hits heard" }).click();
  await t.wait(700);
  assert.ok(!(await names(lab)).includes("Root"), "eight kicks are never heard");
  await page.keyboard.press("ControlOrMeta+z");
  await t.wait(500);
  // Only one, to hear it. And back.
  await lab.getByRole("button", { name: "Only this" }).first().click();
  await t.wait(500);
  assert.deepEqual([...new Set(await names(lab))], ["Root"]);
  await lab.getByRole("button", { name: "Let the rules decide" }).click();
  // Another throw of the dice changes nothing where nothing is left to them.
  await t.wait(500);
  const again = await names(lab);
  // Pin a fill.
  await lab.locator(".bar", { hasText: "Fill" }).first().click();
  await lab.getByRole("button", { name: "Pin this answer" }).click();
  await t.wait(500);
  assert.equal(await lab.getByText(/\d+ pinned notes/).count(), 1);
  assert.deepEqual(await names(lab), again, "the choices are the same");
  // Stop, and the history is still there.
  await page.keyboard.press("Escape");
  await page.getByTitle(/^Stop/).first().click();
  await t.wait(400);
  assert.deepEqual(await names(lab), again);
  // Eight bars as notes.
  await lab.getByRole("button", { name: "Keep 8 bars" }).click();
  await lab.waitFor({ state: "detached" });
  assert.equal(await page.locator('[data-module="kept"]').count(), 1);
  await t.wait(900);
  await page.reload();
  await page.locator(".lane, .module").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator('[data-module="rules"]').waitFor();
  await t.wait(600);
  await t.enter("rules");
  await lab.waitFor();
  await t.wait(600);
  assert.deepEqual(await names(lab), again, "the same choices after a reload");
  await t.close();
  return "seen, changed, pinned and kept";
}
async function editing() {
  const t = await open("Copper Wire"),
    { page } = t;
  // Into the instrument, so that the notes are in the code.
  await page.locator('[data-module="tone"] [data-port="in"]').press("Enter");
  await page.locator(".palette input").fill("Kept phrase");
  await page.keyboard.press("Enter");
  const face = page.locator('[data-module="kept"] .face');
  await face.waitFor();
  await page.locator('[data-module="kept"] .title').click();
  await page.locator(".stage").focus();
  await page.keyboard.press("f");
  await t.wait(700);
  /** The one note there is: which bar, how far in, and its step. */
  const note = async () => {
    const bars = /n\("<([^"]*)>"\)\.velocity\(0\.8\)/.exec(await t.code())?.[1].match(/\[[^\]]*\]/g);
    const bar = bars?.findIndex((x) => /\d/.test(x.replace(/@\d+/g, "")));
    return bars && { bar, text: bars[bar], step: +/(?:^|[\[ ])(-?\d+)(?:[@ \]]|$)/.exec(bars[bar])[1] };
  };
  const spot = await t.at(face, 0.33, 0.5),
    other = await t.at(face, 0.58, 0.3);
  await page.mouse.click(spot.x, spot.y);
  const one = await note();
  assert.equal(one?.bar, 2, "a tap adds a note");
  await t.drag(spot, other);
  const moved = await note();
  assert.equal(moved?.bar, 4, "a drag moves it");
  assert.ok(moved.step > one.step, "and up is higher");
  await page.mouse.click(other.x, other.y);
  assert.equal(await note(), undefined, "a tap takes it away");
  await t.close();
  return "notes edited by hand";
}
async function building() {
  const t = await open("Answering Machine", { touch: true }),
    { page } = t;
  const lab = page.locator('[data-lab="logic"]');
  await t.enter("rules");
  await lab.waitFor();
  await lab.getByRole("button", { name: "Rules to begin from" }).tap();
  await lab.locator(".load", { hasText: "Coin Toss" }).tap();
  await t.wait(500);
  const first = await names(lab);
  await lab.getByRole("button", { name: "More: dice" }).tap();
  await t.wait(500);
  assert.notDeepEqual(await names(lab), first, "another seed");
  await lab.getByRole("button", { name: "Less: dice" }).tap();
  await t.wait(500);
  assert.deepEqual(await names(lab), first, "and the first one again");
  await lab.getByRole("button", { name: "New answer" }).tap();
  await lab.getByRole("button", { name: "New rule" }).tap();
  assert.equal(await lab.locator(".rule").count(), 4);
  await lab.locator(".rule").nth(2).getByRole("button", { name: "Make it a knob on the module" }).tap();
  await lab.locator(".rule").nth(2).getByRole("button", { name: "Earlier" }).tap();
  await lab.locator(".rule").nth(1).getByRole("button", { name: "Remove this rule" }).tap();
  assert.equal(await lab.locator(".rule").count(), 3);
  await page.keyboard.press("ControlOrMeta+z");
  assert.equal(await lab.locator(".rule").count(), 4);
  for (const el of await lab.locator("h3, .rule, .state").all()) {
    const q = await el.boundingBox();
    assert.ok(q.x >= 0 && q.x + q.width <= 1181, "nothing hangs outside");
  }
  await lab.getByRole("button", { name: "Patch", exact: true }).tap();
  assert.equal(await page.locator('[data-module="rules"] .values').textContent().then((s) => /busy from/i.test(s)), true);
  await t.close();
  return "built by touch";
}

try {
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const list = [deciding, building, editing].filter((f) => !only.length || only.includes(f.name));
  for (let i = 0; i < list.length; i += 2) for (const name of await Promise.all(list.slice(i, i + 2).map((f) => f()))) console.log("ok", name);
  assert.deepEqual(failures, []);
} finally {
  await b.close();
}
