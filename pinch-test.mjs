// Exercise the real Patch pointer handlers with staggered touch releases.
import { chromium, webkit } from "playwright";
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
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor();
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: "Prism Steps" }).click();
  const stage = page.locator(".stage");
  await stage.locator(".world").waitFor({ state: "attached" });
  await page.waitForTimeout(500);
  for (const first of [1, 2]) {
    for (const end of ["pointerup", "pointercancel"]) {
      const result = await stage.evaluate(
        async (el, { first, end }) => {
          const view = () => el.querySelector(".world").style.transform;
          const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(view())));
          const send = (type, pointerId, clientX) =>
            el.dispatchEvent(
              new PointerEvent(type, {
                pointerId,
                pointerType: "touch",
                clientX,
                clientY: 210,
                bubbles: true,
                cancelable: true,
              }),
            );
          const start = view();
          send("pointerdown", 1, 100);
          send("pointerdown", 2, 400);
          send("pointermove", 1, 90);
          send("pointermove", 2, 470);
          const zoom = await frame();
          send(end, first, first === 1 ? 90 : 470);
          const x = first === 1 ? 480 : 80;
          send("pointermove", 3 - first, x);
          const drift = await frame();
          send("pointerup", 3 - first, x);
          const released = await frame();
          send("pointerdown", 3, 100);
          send("pointermove", 3, 120);
          send("pointerup", 3, 120);
          return { start, zoom, drift, released, pan: await frame() };
        },
        { first, end },
      );
      assert.notEqual(result.start, result.zoom);
      assert.equal(result.drift, result.zoom);
      assert.equal(result.released, result.zoom);
      assert.notEqual(result.pan, result.zoom);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
