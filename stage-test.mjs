import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const wk = process.argv.includes("--webkit");
{
  const b = await (wk
    ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
    : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) }));
  try {
    const p = await b.newPage({
      hasTouch: true,
      viewport: { width: 1280, height: 855 },
    });
    p.setDefaultTimeout(16000);
    await p.addInitScript(() => localStorage.setItem("phase-met", "1"));
    await p.goto(process.env.URL || "http://localhost:5173/");
    await p.locator(".lane").nth(4).waitFor();
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    const select = p.getByLabel("Visualization");
    assert.equal(await select.inputValue(), "ASCII");
    const palette = p.getByLabel("Visual palette");
    assert.equal(await palette.inputValue(), "Theme");
    const theme = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent"));
    const before = await theme();
    await palette.selectOption("Neon");
    assert.equal(await theme(), before);
    await p.getByTitle("Play", { exact: true }).click();
    await p.getByTitle("Fullscreen visuals").tap();
    const canvas = p.locator(".trace canvas").first();
    const pixels = () =>
      canvas.evaluate((el) =>
        el
          .getContext("2d")
          .getImageData(0, 0, el.width, el.height)
          .data.reduce((s, n, i) => s + n, 0),
      );
    for (const mode of ["Blob", "Particles", "Flock", "Silk", "Wyrm", "Regina", "Hart", "Leviathan", "Specimen", "Ecdysis", "Arc", "Atomic", "Monolith", "Cathedral", "Night Drive", "Neon District", "Medusa", "Aurora", "Galaxy", "Singularity", "Rhizome"]) {
      await select.selectOption(mode);
      await p.waitForTimeout(1400);
      const a = await pixels();
      await p.waitForTimeout(330);
      assert.ok(a > 0 && a !== (await pixels()));
      await p.getByTitle("Pause visuals playback").click();
      // A picture that was already being painted may still come, on a slow computer much later.
      let frozen = await pixels();
      for (let i = 0; i < 20; i++) {
        await p.waitForTimeout(350);
        const next = await pixels();
        if (next === frozen) break;
        frozen = next;
      }
      await p.waitForTimeout(350);
      assert.equal(await pixels(), frozen);
      await p.getByTitle("Start visuals playback").click();
      console.log(wk, mode, "PASS");
    }
    await p.getByTitle("Toggle code overlay").click();
    const editor = p.locator(".projection .cm-content");
    await editor.tap();
    assert.equal(await p.evaluate(() => !!document.fullscreenElement), false);
    await p.evaluate(() => document.dispatchEvent(new Event("fullscreenchange")));
    await p.setViewportSize({width:1280,height:410});
    await p.waitForFunction(()=>document.querySelector(".stage")?.clientHeight<=410);
    assert.ok(await editor.isVisible());
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.insertText('Bass: note("a2 c3 e3 g3").s("sine")');
    await p.getByTitle("Apply code").tap();
    await p.setViewportSize({width:1280,height:855});
    await p.waitForTimeout(300);
    assert.equal(await p.locator(".lane").count(), 1);
    assert.ok(await p.getByTitle("Pause visuals playback").isVisible());
    await editor.click();
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.insertText("Bass: note(");
    await p.keyboard.press("Control+Enter");
    await p.locator(".projection .error").waitFor();
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.insertText('Bass: note("a2 c3 e3 g3").s("sine")');
    await p.keyboard.press("Control+Enter");
    await p.locator(".projection .error").waitFor({ state: "detached" });
    await p.getByTitle("Toggle code overlay").click();
    await p.getByTitle("Toggle code overlay").click();
    await editor.waitFor();
    await p.getByTitle("Exit fullscreen").click();
    await p.locator(".code .cm-content").waitFor();
    assert.match(
      await p.locator(".code .cm-content").innerText(),
      /a2 c3 e3 g3/,
    );
    console.log("EDITOR PASS");
    await p.reload();
    await p.locator(".lane").first().waitFor();
    assert.equal(await select.inputValue(), "Rhizome");
    assert.equal(await palette.inputValue(), "Neon");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
