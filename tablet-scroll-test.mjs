// Verify tablet viewport containment without blocking internal scrolling.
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
  const page = await b.newPage({ viewport: { width: 1024, height: 680 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("phase-met", "1"));
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor();
  const issues = [];
  async function check(name) {
    await page.waitForTimeout(300);
    const result = await page.evaluate(() => {
      const root = document.scrollingElement;
      const bar = document.querySelector(".lab header");
      return [
        root.scrollWidth - root.clientWidth,
        root.scrollHeight - root.clientHeight,
        bar ? bar.scrollHeight - bar.clientHeight : 0,
      ];
    });
    if (result.some((n) => n > 0)) issues.push([name, page.viewportSize(), result]);
  }
  await check("Code");
  // Stand in for Safari's safe-area env values, absent in desktop browser runners.
  await page.evaluate(() => (document.body.style.padding = "0 8px 20px"));
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await check("Live");
  await page.locator(".workspaces").getByRole("button", { name: "Code", exact: true }).click();
  for (const width of [768, 834, 980, 1001, 1024, 1112, 1180, 1366, 1024]) {
    await page.setViewportSize({ width, height: width < 900 ? 1024 : 680 });
    await check("Code");
  }
  await page.getByRole("button", { name: "Patch", exact: true }).click();
  await page.locator(".gallery button", { hasText: "Living Cell" }).click();
  const face = page.locator("[data-module=vShader] .face").first();
  await face.waitFor();
  await check("Patch");
  await face.dblclick();
  await page.locator(".lab").waitFor();
  await check("Graph");
  await page.getByRole("tab", { name: "GLSL" }).click();
  await page.getByRole("button", { name: "Edit as GLSL" }).click();
  await page.locator(".lab .cm-content").focus();
  await check("GLSL");
  await page.setViewportSize({ width: 1180, height: 752 });
  await check("Resized");
  const scroll = await page.locator(".lab .cm-scroller").evaluate((el) => {
    el.scrollTop = 100;
    el.scrollLeft = 100;
    return [el.scrollTop, el.scrollLeft];
  });
  assert.ok(
    scroll.every((n) => n > 0),
    "long shader code scrolls inside CodeMirror",
  );
  assert.deepEqual(issues, [], "overflow in pixels [page x, page y, shader toolbar y]");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
