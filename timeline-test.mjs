// Arrange, from the first clip to a whole song, with a mouse, fingers and keys. docs/timeline-arrange.md
import { chromium, webkit } from "playwright";
import { agree } from "./answer.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { unzipSync } from "fflate";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--autoplay-policy=no-user-gesture-required"],
    }));
const url = process.env.URL || "http://localhost:5173";
const failures = [];
async function open(example, size = { width: 1440, height: 900 }) {
  const context = await b.newContext({ viewport: size, acceptDownloads: true }),
    page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  const t = {
    page,
    async example(name) {
      await page.locator(".gallery button", { has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) }).click();
      await page.locator(".module").first().waitFor();
      await page.waitForTimeout(500);
    },
    async drawer() {
      await page.locator(".tools").getByRole("button", { name: "Arrange", exact: true }).click();
      await page.locator(".arranger").waitFor();
      await page.waitForTimeout(250);
    },
    row: (name) => page.locator(".arranger [data-row]").filter({ has: page.getByText(name, { exact: true }) }),
    lane: (name) => t.row(name).locator("[data-lane]"),
    clips: (name) => t.row(name).locator("[data-clip]"),
    says: async (name) => (await t.clips(name).evaluateAll((l) => l.map((e) => e.getAttribute("aria-label").replace(/, chosen$/, "").split(", ").pop()))),
    /** Where a cycle is on the screen, counted from 1. */
    async x(cycle) {
      const q = await page.locator(".ar-tick").evaluateAll((l) => l.map((e) => [+e.textContent, e.getBoundingClientRect().left]));
      return q[0][1] + ((cycle - q[0][0]) * (q[1][1] - q[0][1])) / (q[1][0] - q[0][0]);
    },
    /** The ruler takes its new width a frame after something beside it was opened or put away. */
    async still() {
      const at = () => page.locator(".ar-tick").evaluateAll((l) => l.map((e) => e.textContent + "@" + e.getBoundingClientRect().left).join());
      for (let was = "", same = 0, n = 0; same < 3 && n < 60; n++) {
        const now = await at();
        same = now === was ? same + 1 : 0;
        was = now;
        await page.waitForTimeout(25);
      }
    },
    async pull(name, from, to, where = 0.5) {
      await t.still();
      const box = await t.lane(name).boundingBox(), y = box.y + box.height * where, a = await t.x(from), z = await t.x(to);
      await t.move(a, y, z, y);
    },
    async move(a, y, z, y2 = y) {
      await page.mouse.move(a, y);
      await page.mouse.down();
      await page.mouse.move((a + z) / 2, (y + y2) / 2, { steps: 4 });
      await page.mouse.move(z, y2, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(80);
    },
    /** Take hold of a clip a little inside its left or right edge, or in the middle. */
    async grab(name, i, where, by) {
      const box = await t.clips(name).nth(i).boundingBox(), x = where === "left" ? box.x + 3 : where === "right" ? box.x + box.width - 3 : box.x + box.width / 2, unit = (await t.x(2)) - (await t.x(1));
      await t.move(x, box.y + box.height / 2, x + by * unit);
    },
    async mark(cycle, to) {
      const box = await page.locator("[data-ruler]").boundingBox(), a = await t.x(cycle);
      if (to) return t.move(a, box.y + 8, await t.x(to));
      await page.mouse.click(a, box.y + 8);
      await page.waitForTimeout(60);
    },
    fit: () => page.getByRole("button", { name: "Fit song" }).click(),
    button: (name) => page.locator(".arranger").getByRole("button", { name, exact: true }),
    /** The code as it is now. While it plays a change may wait for the next cycle. */
    async code() {
      await page.waitForTimeout((await page.locator("button", { hasText: /^\s*Pause\s*$/ }).count()) ? 3300 : 500);
      if (!(await page.locator(".drawer pre").count())) await page.locator(".tools").getByRole("button", { name: "Code" }).click();
      return page.locator(".drawer pre").innerText();
    },
    cycle: async () => +(await page.locator(".cycle").first().innerText()).replace(/\D/g, ""),
    async play() {
      await page.locator("button", { hasText: /^\s*Play\s*$/ }).first().click();
      await page.locator("button", { hasText: /^\s*Pause\s*$/ }).first().waitFor();
    },
    shot: (name) => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }),
  };
  await t.example(example);
  return t;
}

// I1, I2, T2, V1: draw, trim, hear alone, find the source, change it, undo.
async function minute() {
  const t = await open("Garden"),
    { page } = t;
  const before = await t.code(),
    view = await page.locator(".world").getAttribute("style");
  await t.play();
  await t.drawer();
  assert.equal(await page.locator(".world").getAttribute("style"), view, "the patch stays where it was");
  await t.pull("handchimes", 5.05, 8.95);
  assert.deepEqual(await t.says("handchimes"), ["cycles 5–8"]);
  let code = await t.code();
  assert.match(code, /during\(\[4, 8\]\)/);
  assert.equal(code.split("\nground:")[1].trim(), before.split("\nground:")[1].trim(), "the ground plays as before");
  await t.grab("handchimes", 0, "right", 4);
  assert.deepEqual(await t.says("handchimes"), ["cycles 5–12"]);
  assert.match(await t.code(), /during\(\[4, 12\]\)/);
  await t.shot("minute");
  // Alone, and everything again.
  await t.clips("handchimes").click();
  await t.button("Hear alone").click();
  await page.waitForFunction(() => [...document.querySelectorAll(".lane .controls button.on")].length === 1);
  await page.waitForFunction(() => document.querySelector(".ar-loop"), undefined, { timeout: 12000 });
  await t.button("Hear all").click();
  assert.equal(await page.locator(".lane .controls button.on").count(), 0);
  // To its module, and a change there reaches the clip.
  await t.button("Source").click();
  assert.ok(await page.locator(".module.picked").count(), "its module is chosen");
  await page.locator(".arranger [data-row] select[aria-label='When handchimes plays']").selectOption("off");
  assert.match(await t.code(), /handchimes: silence/);
  await t.button("Undo arrangement").click();
  assert.deepEqual(await t.says("handchimes"), ["cycles 5–12"]);
  const lies = await t.clips("handchimes").boundingBox();
  assert.ok(Math.abs(lies.x - (await t.x(5))) < 2, "a clip lies under its cycle, also when it is wider than the view");
  // The last clip goes, and the bells do not come back by themselves.
  await t.clips("handchimes").click();
  await page.keyboard.press("Delete");
  assert.match(await t.lane("handchimes").innerText(), /Silent/);
  assert.match(await t.code(), /handchimes: silence/);
  await page.locator(".arranger [data-row] select[aria-label='When handchimes plays']").selectOption("always");
  assert.equal(await t.code(), before, "Always is what it was to begin with");
}

// I2, C1, C2, C3: many clips from one source, each with something of its own, in both editors.
async function edits() {
  const t = await open("Garden"),
    { page } = t;
  await t.drawer();
  await t.pull("ground", 1.05, 2.95);
  await t.clips("ground").click();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ControlOrMeta+d");
  assert.deepEqual(await t.says("ground"), ["cycles 1–2", "cycles 3–4", "cycles 5–6", "cycles 7–8"]);
  const set = async (i, label, value) => {
    await t.clips("ground").nth(i).click();
    if (!(await page.locator(".arranger aside").count())) await t.button("Values").click();
    const field = page.locator(".arranger aside").getByLabel(label, { exact: true });
    await field.fill(String(value));
    await field.press("Tab");
  };
  await set(1, "Transpose", 12);
  await set(2, "Rate", 2);
  await set(3, "Clip gain", 50);
  let code = await t.code();
  assert.match(code, /\.add\(note\(12\)\)/);
  assert.match(code, /\.fast\(2\)/);
  assert.match(code, /\.mul\(postgain\(0\.5\)\)/);
  assert.equal(code.match(/const ground = /g).length, 1, "one source, written once");
  // An exact end, a split where the mark is, and a copy somewhere else.
  await set(3, "Clip end", 13);
  assert.equal((await t.says("ground")).at(-1), "cycles 7–12");
  await t.fit();
  await t.mark(9);
  await page.keyboard.press("s");
  assert.deepEqual((await t.says("ground")).slice(-2), ["cycles 7–8", "cycles 9–12"]);
  await page.keyboard.press("ControlOrMeta+c");
  await t.fit();
  await t.mark(13);
  await page.keyboard.press("ControlOrMeta+v");
  assert.equal((await t.says("ground")).at(-1), "cycles 13–16");
  await page.keyboard.press("ArrowRight");
  assert.equal((await t.says("ground")).at(-1), "cycles 14–17");
  // What would be covered is said before the hand lets go, and Escape calls it off.
  await t.fit();
  const box = await t.clips("ground").last().boundingBox(), unit = (await t.x(2)) - (await t.x(1)), kept = await t.says("ground");
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 3 * unit, box.y + 10, { steps: 5 });
  assert.match(await page.locator(".arranger .said").innerText(), /cycles 11–14.*trims 1 clip/);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.deepEqual(await t.says("ground"), kept);
  // The whole Timeline shows the same clips, and the same choice.
  const chosen = await page.locator(".arranger [data-clip][aria-pressed=true]").getAttribute("data-clip");
  await page.getByRole("button", { name: "Code", exact: true }).first().click();
  await page.locator(".switch").getByRole("button", { name: "Arrange" }).click();
  await t.fit();
  assert.deepEqual(await t.says("ground"), kept);
  assert.equal(await page.locator(".arranger [data-clip][aria-pressed=true]").getAttribute("data-clip"), chosen);
  await t.shot("full");
  await page.locator(".switch").getByRole("button", { name: "Events" }).click();
  assert.ok(await page.locator(".lane").first().isVisible());
  // After a reload everything is there.
  await page.waitForTimeout(900);
  await page.reload();
  await page.locator(".lane").first().waitFor({ timeout: 30000 });
  await page.locator(".switch").getByRole("button", { name: "Arrange" }).click();
  await page.locator(".arranger [data-clip]").first().waitFor();
  await t.fit();
  assert.deepEqual(await t.says("ground"), kept);
}

// A1, A2, I5: a curve, a section with everything in it, and what a hand takes over.
async function moves() {
  const t = await open("Transit"),
    { page } = t;
  await t.drawer();
  await t.button("Curves of engine").click();
  const pick = page.locator(".arranger").getByLabel("Add a curve to engine"),
    to = await pick.locator("optgroup option", { hasText: "tone" }).first().getAttribute("value");
  await pick.selectOption(to);
  const curve = page.locator(".arranger [data-curve]");
  assert.equal(await curve.locator("circle").count(), 2);
  const box = await curve.boundingBox(), at = await t.x(5), line = await curve.locator("circle").first().boundingBox();
  await t.move(at, line.y + line.height / 2, at, box.y + 8);
  assert.equal(await curve.locator("circle").count(), 3, "pressing the line gives it a point");
  assert.match(await t.code(), /ramp\(\[0, [\d.]+\], \[4, 0\.\d+\], \[/);
  await page.locator(".arranger").getByLabel("Point value in percent").fill("80");
  await page.locator(".arranger").getByLabel("Point value in percent").press("Tab");
  await page.locator(".arranger").getByLabel("How it goes on from here").selectOption("step");
  assert.match(await t.code(), /\[4, 0\.8, 'step'\]/);
  await page.locator(".arranger button[aria-label^='Bypass']").click();
  assert.doesNotMatch(await t.code(), /ramp\(/);
  await page.locator(".arranger button[aria-label^='Bypass']").click();
  // The hand takes the value while it plays, and gives it back.
  await t.play();
  await page.waitForTimeout(500);
  const filter = page.locator("[data-module=filter]").filter({ has: page.locator(".values") }).first(),
    dial = filter.locator(".values").getByText("tone").first();
  const d = await dial.boundingBox();
  await t.move(d.x + 10, d.y + 6, d.x + 40, d.y - 20);
  const back = page.locator(".arranger .held");
  await back.waitFor();
  assert.doesNotMatch(await t.code(), /ramp\(/, "the curve waits for the hand");
  await back.click();
  assert.match(await t.code(), /ramp\(/);
  // Two sections. The second goes first, with what is in it.
  await t.pull("wheels", 5.05, 8.95);
  await t.mark(1, 5);
  await t.button("Section").click();
  await agree(page, "In");
  await t.mark(5, 9);
  await t.button("Section").click();
  await agree(page, "Out");
  await page.locator(".arranger").getByRole("button", { name: /^Section Out/ }).click();
  await t.button("Section earlier").click();
  assert.deepEqual(await t.says("wheels"), ["cycles 1–4"]);
  await t.button("Duplicate").click();
  assert.deepEqual(await t.says("wheels"), ["cycles 1–4", "cycles 5–8"]);
  await t.shot("moves");
}

// S1, S2, S4, A3, V1, V2: Night Crossing once more, only with what is on the screen.
async function song() {
  const t = await open("Garden"),
    { page } = t;
  await t.drawer();
  await t.button("Make a song").click();
  assert.deepEqual(await t.says("Garden"), ["cycles 1–8"]);
  const bring = async (name) => {
    await t.button("Patch").click();
    await page.locator(".arranger [role=menuitem]").filter({ hasText: new RegExp(`^${name}\\d+ bpm$`) }).click();
    await t.fit();
  };
  await bring("Transit");
  await bring("Afterglow");
  await page.locator(".arranger").getByLabel("Snap").selectOption({ label: "cycle" });
  const exact = async (name, i, start, length, more = {}) => {
    await t.fit();
    await t.clips(name).nth(i).click();
    if (!(await page.locator(".arranger aside").count())) await t.button("Values").click();
    for (const [label, value] of Object.entries({ "Clip start": start, "Clip length": length, ...more })) {
      const field = page.locator(".arranger aside").getByLabel(label, { exact: true });
      await field.fill(String(value));
      await field.press("Tab");
    }
  };
  await exact("Afterglow", 0, 25, 8);
  await exact("Transit", 0, 7, 10, { "Fade in": 2 });
  await exact("Garden", 0, 1, 8, { "Fade out": 2 });
  await t.mark(17);
  await t.clips("Garden").first().click();
  await page.keyboard.press("ControlOrMeta+c");
  await t.mark(17);
  await page.keyboard.press("ControlOrMeta+v");
  await exact("Garden", 1, 17, 8, { "Fade out": 0 });
  assert.deepEqual([await t.says("Garden"), await t.says("Transit"), await t.says("Afterglow")], [["cycles 1–8", "cycles 17–24"], ["cycles 7–16"], ["cycles 25–32"]]);
  // Bells in each time that the garden plays.
  await t.clips("Garden").nth(0).click();
  await t.button("Open").click();
  await t.pull("handchimes", 5.05, 8.95);
  await t.button("Song").click();
  await t.fit();
  await t.clips("Garden").nth(1).click();
  await t.button("Open").click();
  await t.pull("handchimes", 7.05, 8.95);
  await t.shot("inside");
  await t.button("Song").click();
  // One wave on the first beat of cycle 25.
  await t.fit();
  await t.mark(25);
  await t.button("Add a cue").click();
  await page.locator(".arranger [role=menuitem]").filter({ hasText: /shockwave/i }).first().click();
  assert.match(await page.locator(".arranger [data-cue]").getAttribute("aria-label"), /cycle 25$/);
  const code = await t.code();
  assert.match(code, /Garden 1–8 · Transit 7–16 · Garden 17–24 · Afterglow 25–32/);
  const bells = code.split("\nhandchimes: ")[1].split("\n\n")[0];
  assert.match(bells, /during\(\[4, 8\]\)/);
  assert.match(bells, /during\(\[6, 8\]\)/);
  await t.shot("song");
  // Only the second time is moved.
  await t.clips("Garden").nth(1).click();
  await t.button("Open").click();
  await t.grab("handchimes", 0, "left", 1);
  assert.deepEqual(await t.says("handchimes"), ["cycle 8"]);
  await t.button("Song").click();
  const later = (await t.code()).split("\nhandchimes: ")[1].split("\n\n")[0];
  assert.match(later, /during\(\[4, 8\]\)/, "the first is as it was");
  assert.match(later, /during\(\[7, 8\]\)/);
}

// I5, R1, S1: the song that is shipped goes round a stretch, jumps, and stops at its end.
async function crossing() {
  const t = await open("Night Crossing"),
    { page } = t;
  await t.drawer();
  assert.equal(await page.locator(".arranger [data-row]").count(), 3);
  assert.deepEqual(await page.locator(".arranger .ar-part").allInnerTexts(), ["Garden", "Crossing", "Transit", "Return", "Afterglow"]);
  // The tempo is raised so the test is short. The song is counted in cycles.
  await page.locator(".tempo input").fill("400");
  await page.locator(".tempo input").press("Enter");
  await t.play();
  await t.mark(23, 27);
  await t.button("Loop").click();
  await page.locator(".ar-loop").waitFor();
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    seen.add(Math.floor(await t.cycle()));
    await page.waitForTimeout(100);
  }
  const inside = [...seen].filter((c) => c >= 23 && c <= 26);
  assert.ok(inside.length >= 3, "goes round 23 to 26: " + [...seen]);
  await t.shot("crossing");
  await t.button("Loop").click();
  await t.fit();
  await t.mark(31);
  // It plays once, and stops by itself after the last cycle.
  await page.locator("button", { hasText: /^\s*Play\s*$/ }).first().waitFor({ timeout: 20000 });
}

// R2: two fingers move the view, whichever is lifted first, and change nothing.
async function fingers() {
  const t = await open("Garden", { width: 1180, height: 820 }),
    { page } = t;
  await t.drawer();
  await t.pull("ground", 2.05, 4.95);
  const kept = await t.says("ground"),
    clip = () => t.clips("ground").first().evaluate((e) => [e.style.left, e.style.width].join());
  for (const first of [1, 2])
    for (const end of ["pointerup", "pointercancel"]) {
      const was = await clip();
      await t.clips("ground").first().evaluate((el, { first, end }) => {
        const b = el.getBoundingClientRect(), y = b.top + 10,
          send = (type, id, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true }));
        send("pointerdown", 1, b.left + 60);
        send("pointermove", 1, b.left + 90);
        send("pointerdown", 2, b.left + 200);
        send("pointermove", 1, b.left + 50);
        send("pointermove", 2, b.left + 240);
        send(end, first, b.left + 50);
        send("pointermove", 3 - first, b.left + 500);
        send("pointerup", 3 - first, b.left + 500);
      }, { first, end });
      await page.waitForTimeout(60);
      assert.deepEqual(await t.says("ground"), kept, "no clip is changed");
      assert.notEqual(await clip(), was, "the view is");
      await t.fit();
    }
  // A finger that is taken away by the system leaves everything as it was, and the next one works.
  await t.clips("ground").first().evaluate((el) => {
    const b = el.getBoundingClientRect(), send = (type, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: 5, pointerType: "touch", clientX: x, clientY: b.top + 10, bubbles: true, cancelable: true }));
    send("pointerdown", b.left + 60);
    send("pointermove", b.left + 260);
    window.dispatchEvent(new Event("blur"));
    send("pointerup", b.left + 260);
  });
  assert.deepEqual(await t.says("ground"), kept);
  await t.fit();
  await t.grab("ground", 0, "middle", 1);
  assert.deepEqual(await t.says("ground"), ["cycles 3–5"]);
  await t.shot("tablet");
}

// R4, V3: the song goes to somebody else, as a package to change and as a Player to listen to.
async function sent() {
  const t = await open("Night Crossing"),
    { page } = t;
  await page.locator(".tempo input").fill("400");
  await page.locator(".tempo input").press("Enter");
  await page.waitForTimeout(900);
  const stored = (page) => page.evaluate(() => new Promise((done, no) => { const q = indexedDB.open("keyval-store"); q.onerror = no; q.onsuccess = () => { const s = q.result.transaction("keyval").objectStore("keyval").get("phase-v1"); s.onsuccess = () => done(JSON.parse(JSON.stringify(s.result))); }; })),
    menu = () => page.locator("button", { hasText: "Export" }).first().click(),
    file = async () => {
      const go = page.locator("a.go").first();
      await go.waitFor({ timeout: 40000 });
      const [d] = await Promise.all([page.waitForEvent("download"), go.click()]);
      return readFileSync(await d.path());
    };
  const kept = await stored(page),
    mine = kept.list.find((q) => q.id === kept.id);
  await menu();
  await page.getByText("Phase package (.phase)").click();
  await page.getByRole("button", { name: /^Make the (file|package)/ }).click();
  const box = await file();
  await page.keyboard.press("Escape");
  // Another browser, with nothing in it.
  const other = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  other.on("pageerror", (e) => failures.push("there: " + e.message));
  await other.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await other.goto(url);
  await other.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await other.getByTitle("Library", { exact: true }).click();
  await other.locator('.stock input[type="file"]').setInputFiles({ name: "crossing.phase", mimeType: "application/octet-stream", buffer: box });
  await other.getByRole("button", { name: "Add it and open the project" }).click();
  await other.locator("button.project", { hasText: "Night Crossing" }).waitFor();
  await other.waitForTimeout(900);
  const theirs = JSON.stringify(await other.evaluate(() => new Promise((done) => { const q = indexedDB.open("keyval-store"); q.onsuccess = () => { const s = q.result.transaction("keyval").objectStore("keyval").getAll(); s.onsuccess = () => done(JSON.parse(JSON.stringify(s.result))); }; })));
  for (const l of mine.patch.song.lanes) for (const c of l.clips) assert.ok(theirs.includes(c.id), "every clip is there");
  assert.ok(theirs.includes(mine.patch.song.cues[0].thing), "and the wave");
  // A Player is a site of its own.
  await menu();
  await page.getByText("Player (.zip)").click();
  await page.getByText("Make the file").click();
  const site = unzipSync(new Uint8Array(await file())),
    root = Object.keys(site)[0].split("/")[0],
    types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2" },
    stand = createServer((q, a) => { const path = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html", f = site[root + "/" + path]; f ? a.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f)) : a.writeHead(404).end(); });
  await new Promise((r) => stand.listen(0, "127.0.0.1", r));
  await t.page.context().close();
  const guest = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  guest.on("pageerror", (e) => failures.push("player: " + e.message));
  await guest.goto(`http://127.0.0.1:${stand.address().port}/`);
  await guest.locator(".enter").click();
  await guest.waitForFunction(() => document.querySelector("main")?.dataset.status === "Playing", undefined, { timeout: 20000 });
  await guest.waitForTimeout(16500);
  if (process.env.SHOTS) await guest.screenshot({ path: process.env.SHOTS + "/player.png" });
  await guest.waitForFunction(() => document.querySelector("main")?.dataset.status !== "Playing", undefined, { timeout: 25000 });
  stand.close();
}

// R1, A4: pause, tempo and a recording leave the arrangement as it is, and the recording has it.
async function recorded() {
  const t = await open("Garden"),
    { page } = t;
  await t.drawer();
  await t.pull("handchimes", 2.05, 2.95);
  const kept = await t.says("handchimes"), code = await t.code();
  await page.locator(".tempo input").fill("240");
  await page.locator(".tempo input").press("Enter");
  await t.play();
  await page.locator("button.rec").click();
  await page.locator("button.rec.recording").waitFor();
  await page.waitForTimeout(1500);
  await page.locator("button", { hasText: /^\s*Pause\s*$/ }).first().click();
  const at = await t.cycle();
  await page.waitForTimeout(1200);
  assert.equal(await t.cycle(), at, "a pause stands still");
  await page.locator("button", { hasText: /^\s*Play\s*$/ }).first().click();
  await page.waitForTimeout(2500);
  assert.ok((await t.cycle()) > at && (await t.cycle()) < at + 5, "and goes on from there");
  await page.locator("button.rec").click();
  await page.locator('a.wav[title="Download last take"]').waitFor({ timeout: 20000 });
  const [d] = await Promise.all([page.waitForEvent("download"), page.locator('a.wav[title="Download last take"]').click()]),
    wav = readFileSync(await d.path());
  assert.ok(wav.subarray(44).some((v) => v !== 0 && v !== 255), "there is sound in it");
  await page.locator('button[title="Stop"]').click();
  assert.deepEqual(await t.says("handchimes"), kept);
  assert.equal((await t.code()).replace(/setcpm.*/, ""), code.replace(/setcpm.*/, ""), "a recording writes nothing in the arrangement");
}

// C1, S2: a patch of its own for one time, with undo, and the Arrange button of a channel.
async function independent() {
  const t = await open("Night Crossing"),
    { page } = t;
  await page.locator("[data-module=mixer]").getByRole("button", { name: /ground/ }).first().click();
  await page.locator(".arranger").waitFor();
  assert.equal(await page.locator(".arranger .ar-row.focus").count(), 1, "the row of the channel is found");
  if (await t.button("Song").count()) await t.button("Song").click();
  await t.fit();
  const before = await t.code(), ids = () => page.locator(".arranger [data-clip]").evaluateAll((l) => l.map((e) => e.dataset.clip).sort()), had = await ids();
  await t.clips("Garden").nth(1).click();
  await t.button("Open").click();
  await t.button("Make independent").click();
  await t.button("Song").click();
  await t.fit();
  assert.equal(await page.locator(".arranger [data-row]").count(), 4, "a fourth patch");
  assert.deepEqual(await ids(), had, "the same clips, by the same names");
  const after = await t.code();
  assert.notEqual(after, before);
  assert.match(after, /Garden 1–8 · Transit 7–16 · Garden[^·]* 17–24 · Afterglow 25–32/);
  await t.button("Undo arrangement").click();
  assert.equal(await t.code(), before, "undo takes back all of it at once");
  assert.deepEqual(await ids(), had);
}

const parts = { minute, edits, moves, song, crossing, fingers, sent, recorded, independent },
  only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
try {
  for (const [name, run] of Object.entries(parts)) {
    if (only.length && !only.includes(name)) continue;
    try {
      await run();
      assert.deepEqual(failures, []);
      console.log("ok " + name);
    } catch (e) {
      console.error("FAILED in " + name);
      throw e;
    }
  }
} finally {
  await b.close();
}
