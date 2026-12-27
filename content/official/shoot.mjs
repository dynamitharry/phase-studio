// The previews, taken of the works themselves while they play, and told how loud they were.
//   npm run build && npx vite preview --port 5330
//   node content/official/shoot.mjs [D3, or part of a name, ...]
// ARC=1 looks at the end of every part of a piece instead, and tells how loud each part was.
// URL is where the studio is served, OUT where the pictures go. Look at them before they are kept.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { all, made } from "./works.mjs";
import { parts } from "./kit.mjs";
import { poster } from "./posters.mjs";
const only = process.argv.slice(2), url = process.env.URL || "http://localhost:5330", out = process.env.OUT || new URL("./previews", import.meta.url).pathname, MOST = 58_000;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] });
/** Listens at the very end, and keeps pieces of the wave and the spectrum as they go by. */
const ears = () => {
  const plain = AudioNode.prototype.connect, by = new Map();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { if (!by.get(this.context)) by.set(this.context, new AnalyserNode(this.context, { fftSize: 4096, smoothingTimeConstant: 0.3, minDecibels: -85, maxDecibels: -22 })); plain.call(this, by.get(this.context)); }
    return plain.call(this, to, ...rest);
  };
  window.listen = async (ms) => {
    const data = new Float32Array(4096), bins = new Uint8Array(2048), rms = [], waves = [], bands = [];
    let peak = 0;
    for (const end = performance.now() + ms; performance.now() < end; ) {
      for (const a of by.values()) {
        a.getFloatTimeDomainData(data);
        let sum = 0, top = 0;
        for (const v of data) (sum += v * v), (top = Math.max(top, Math.abs(v)));
        if (!sum) continue;
        peak = Math.max(peak, top), rms.push(Math.sqrt(sum / 4096)), a.getByteFrequencyData(bins);
        waves.push(Array.from({ length: 256 }, (_, i) => +(data[i * 3] / (top || 1)).toFixed(3)));
        bands.push(Array.from({ length: 48 }, (_, i) => +(Math.max(...bins.slice(Math.floor(2 ** (1 + (i / 48) * 9.6)), Math.ceil(2 ** (1 + ((i + 1) / 48) * 9.6)) + 1)) / 255).toFixed(3)));
      }
      await new Promise((r) => setTimeout(r, 90));
    }
    const mid = rms.reduce((s, v) => s + v * v, 0) / (rms.length || 1);
    return { db: +(10 * Math.log10(mid || 1e-9)).toFixed(1), peak: +peak.toFixed(2), waves, bands };
  };
};
/** A studio with only this project in it. */
async function studio(project, size) {
  const context = await b.newContext({ viewport: size, deviceScaleFactor: 1 }), page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => console.log("  page:", e.message.slice(0, 200)));
  await page.addInitScript(ears);
  await page.addInitScript(() => { try { localStorage.setItem("phase-met", "1"); } catch {} });
  await page.goto(url + "/favicon.svg");
  await page.evaluate((p) => new Promise((yes, no) => {
    const r = indexedDB.open("keyval-store");
    r.onupgradeneeded = () => r.result.createObjectStore("keyval");
    r.onerror = no;
    r.onsuccess = () => { const t = r.result.transaction("keyval", "readwrite"); t.objectStore("keyval").put({ list: [p], id: p.id, sessionsV1: true, stackLab: true, arrangeLab: true, stereoLab: true, liveDemo: true }, "phase-v1"); t.oncomplete = () => (r.result.close(), yes()); };
  }), project);
  await page.goto(url);
  await page.locator(".workspaces button", { hasText: "Panel" }).waitFor();
  await page.waitForFunction(() => !document.querySelector(".play")?.disabled, null, { timeout: 40000 });
  return page;
}
/** The best picture that is still small enough. */
async function small(page, clip) {
  for (let quality = 88; ; quality -= 8) { const data = await page.screenshot({ type: "jpeg", quality, clip }); if (data.length < MOST || quality < 30) return data; }
}
for (const w of all.filter((w) => !only.length || only.some((o) => w.uid.includes(o) || w.group === o))) {
  const { data } = await made(w), shot = w.shot ?? {}, look = data.patch?.groups?.[0]?.look?.case, machine = w.kind === "portable" && look, p = parts.playable(w.kind, data, w.name);
  p.id ??= "official";
  if (["shader", "world"].includes(w.kind)) p.surface.controls = p.surface.controls.filter((k) => k.type === "monitor").map((k) => ({ ...k, x: 0, y: 0, w: 24, h: 16 }));
  if (shot.surface) p.surface = shot.surface(data);
  const page = await studio(p, machine ? { width: 1200, height: 900 } : { width: 1000, height: 780 });
  await page.locator(".workspaces button", { hasText: process.env.VIEW ?? shot.view ?? "Panel" }).click();
  await page.waitForTimeout(600);
  await page.getByTitle("Play", { exact: true }).click();
  if (process.env.ARC) {
    for (const [i, part] of p.patch.sections.entries()) {
      const h = await page.evaluate((ms) => listen(ms), (part.length * 0.8 * 240000) / p.bpm);
      console.log(w.uid.padEnd(26), part.name.padEnd(14), "db", h.db, "peak", h.peak);
      await page.screenshot({ path: `${out}/${w.uid}-${i}.png` });
      await page.waitForTimeout((part.length * 0.2 * 240000) / p.bpm - 300);
    }
    await page.context().close();
    continue;
  }
  const heard = await page.evaluate((ms) => listen(ms), (shot.after ?? 5) * 1000), text = await page.locator(".error, .oops").allTextContents().catch(() => []);
  console.log(w.uid.padEnd(26), "db", heard.db, "peak", heard.peak, text.join(" ").slice(0, 200));
  if (process.env.WHOLE) await page.screenshot({ path: `${out}/${w.uid}-whole.png` });
  let picture;
  if (w.poster) {
    await page.evaluate(() => document.fonts.ready);
    for (let quality = 0.85; !picture || (picture.length > MOST && quality > 0.2); quality -= 0.08) picture = Buffer.from((await poster(page, w.poster.scheme, w.poster.colours, heard, quality)).split(",")[1], "base64");
  } else {
    const box = await page.evaluate((what) => { const r = document.querySelector(what).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, machine ? ".case" : process.env.VIEW ? "body" : shot.view === "Desk" ? ".floor" : w.kind === "project" ? ".controls canvas" : ".controls");
    picture = await small(page, shot.clip ?? (machine ? { x: box.x - 18, y: box.y - 14, width: box.width + 36, height: box.height + 34 } : box));
  }
  if (!process.env.LISTEN) writeFileSync(`${out}/${w.uid}.jpg`, picture);
  await page.context().close();
}
await b.close();
