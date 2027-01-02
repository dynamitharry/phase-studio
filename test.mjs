import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({
      executablePath:
        process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    }));
try {
  const page = await b.newPage({
    viewport: wk ? { width: 1024, height: 768 } : { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(9000);
  const failures = [];
  page.on("pageerror", (e) => {
    failures.push(e.message);
    console.error(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log(m.text().slice(0, 250));
  });
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(process.env.URL || "http://localhost:5173");
  await page.locator(".lane").nth(4).waitFor();
  await page.waitForTimeout(280);
  const shot = async (n) =>
    page.screenshot({ path: "/tmp/" + n + (wk ? "wk" : "") + ".png" });
  const click = (title) => page.getByTitle(title, { exact: true }).click();
  await shot("start");

  await click("Play");
  await page.waitForTimeout(1500);
  console.log(await page.locator(".db").innerText());
  await shot("play");
  const wait = (ms) => page.waitForTimeout(ms);
  const level = () => page.locator(".db").innerText();
  const time = () => page.locator(".time").innerText();
  const setVolume = async (name, n) =>
    page.getByLabel(name, { exact: true }).evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(n));
  assert.notEqual(await level(), "−∞ dB");
  const phase = await page.evaluate(() => ({
    fraction:
      parseFloat(
        document.querySelector(".lanes").style.getPropertyValue("--pos"),
      ) / 100,
    time: Number(document.querySelector(".time").innerText.split(":")[1]),
  }));
  assert.ok(Math.abs(phase.fraction * 4 - (phase.time * 112) / 240) < 0.05);
  await click("Solo Chords");
  // A chord can already be in release. Observe the next attack before measuring.
  await page.waitForFunction(() => parseFloat(document.querySelector(".db")?.textContent) > -25, undefined, {timeout:3500});
  await wait(350);
  const before = parseFloat(await level());
  await setVolume("Chords volume", 10);
  await wait(300);
  const after = parseFloat(await level());
  console.log("volume", before, after);
  assert.ok(after < before - 7);
  await click("Mute Chords");
  await wait(300);
  assert.equal(await level(), "−∞ dB");
  await click("Solo Chords");
  await wait(350);
  assert.notEqual(await level(), "−∞ dB");
  await click("Pause");
  await wait(200);
  const paused = await time();
  await wait(300);
  assert.equal(await time(), paused);
  await click("Play");
  await wait(300);
  assert.notEqual(await time(), paused);
  const edit = async (code) => {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
    await page.getByText("Update", { exact: true }).click();
    await wait(300);
  };
  await edit(
    'Lead: note("c4 e4 g4 a4").every(2,x=>x.rev()).fast(2)\n$: s("sbd*2")',
  );
  assert.equal(await page.locator(".lane").count(), 2);
  assert.ok((await time()) > paused);
  // A live edit can fall between scheduled onsets. Wait for a new signal.
  await page.waitForFunction(() => {
    const db = document.querySelector(".db")?.textContent;
    return db && Number.isFinite(parseFloat(db));
  }, undefined, { timeout: 1200 });
  assert.notEqual(await level(), "−∞ dB");
  console.log("live", await time(), await level());
  await edit("Lead: note(");
  console.log("invalid", await page.getByRole("alert").innerText());
  assert.equal(await page.locator(".lane").count(), 2);
  await click("Stop");
  // Patch solo prefixes the other labels with _. Their held voices must
  // disappear, while the selected voice keeps sounding without a retrigger.
  const held = 'longnote: note("a3").s("sine").slow(8).gain(0.5)';
  const silent = 'other: note("c5*4").s("sine").gain(0)';
  for (const [first, second, quiet] of [[held, silent, true], [silent, held, false]]) {
    await edit(first + "\n" + second);
    await click("Play");
    await wait(900);
    assert.ok(parseFloat(await level()) > -50);
    await edit("_" + first + "\n" + second);
    await wait(350);
    assert.equal(await page.locator(".lane").count(), 1);
    if (quiet) assert.equal(await level(), "−∞ dB");
    else assert.ok(parseFloat(await level()) > -50);
    await click("Stop");
  }
  await edit('Line: note("c4 d4").s("sine")');
  await wait(500);
  await page.reload();
  await page.getByRole("button", { name: "Line", exact: true }).waitFor();
  await click("Play");
  await wait(750);
  assert.notEqual(await level(), "−∞ dB");
  console.log("reload passed");
  await click("Stop");
  await edit('Line: note("c4 e4 g4 a4").every(2,x=>x.rev())');
  const pitches = await page.locator(".lane canvas").evaluate((el) => {
    const c = el.getContext("2d");
    return [0, 1, 2, 3].map((i) => {
      const data = c.getImageData(
        Math.round((el.width * (i + 0.1)) / 4),
        0,
        1,
        el.height,
      ).data;
      return data.findIndex((v, j) => j % 4 === 3 && v > 0);
    });
  });
  assert.ok(
    pitches[0] >= 0 &&
      pitches[0] !== pitches[1] &&
      pitches[0] === pitches[2] &&
      pitches[1] === pitches[3],
  );
  await click("Play");
  await wait(500);
  await page.locator(".mode").click();
  await page.locator(".menu").getByText("Waveform").click();
  await wait(300);
  const hasWave = await page.locator(".lane canvas").evaluate((el) => {
    const data = el
      .getContext("2d")
      .getImageData(0, 0, el.width, el.height).data;
    return data.some(
      (v, i) =>
        i % 4 === 3 &&
        v > 0 &&
        Math.abs(Math.floor(i / 4 / el.width) - el.height / 2) > 3,
    );
  });
  assert.ok(hasWave);
  await click("Stop");
  await page.locator(".project").click();
  await page.locator(".menu").getByText("Glass Garden").click();
  await page.locator(".track").nth(2).waitFor();
  await page.locator(".project").click();
  await page.locator(".menu").getByText("Duplicate").click();
  await page.getByText("Glass Garden copy", { exact: true }).waitFor();
  await page.locator(".project").click();
  await page.locator(".menu").getByText("Move to trash").click();
  // The one that was open before it waits, without a sound.
  await page.locator(".project").getByText("Glass Garden", { exact: true }).waitFor();
  assert.deepEqual(failures, []);
  console.log("timeline, waveform and project checks passed");
} finally {
  await b.close();
}
