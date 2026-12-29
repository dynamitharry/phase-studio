// A large collection of invented songs, for the tests: repeated names, code and patch
// side by side, finished and unfinished ones, old ones that nobody dated.
import { parts as P } from "./library-parts.mjs";
const { project, patched, snapshot } = P.projects;
const first = ["Slow", "Glass", "Night", "Copper", "Low", "Paper", "North", "Soft", "Iron", "Late"],
  second = ["Harbour", "Garden", "Engine", "Letter", "River", "Signal", "Window", "Orchard", "Tunnel"];
const codes = [
  `Kick: s("sbd*4").gain(.6)\n\nBass: note("d2 ~ f2 a1").s("sawtooth").lpf(500).gain(.3)`,
  `Pad: note("<[c3,e3,g3] [a2,c3,e3]>").s("triangle").gain(.25)`,
  `setcpm(70/4)\n\nEcho: note("e4 ~ b4 g4").s("sine").delay(.5).gain(.3)`,
];
/** @param {number} many */
export function songs(many = 300) {
  const made = P.examples.slice(0, 6);
  return Array.from({ length: many }, (_, i) => {
    const name = i % 25 === 3 ? "Untitled" : `${first[i % 10]} ${second[i % 9]}${i >= 90 ? " " + (1 + ((i / 90) | 0)) : ""}`,
      bpm = 70 + ((i * 7) % 90);
    if (i % 3 === 0) {
      const e = made[(i / 3) % made.length], p = patched(name, bpm, e.make());
      p.id = "song-" + i;
      return JSON.parse(JSON.stringify(p));
    }
    const p = project(name, `// ${i}\n` + codes[i % 3], bpm);
    p.id = "song-" + i;
    if (i % 5 === 0) p.scenes.push(snapshot(p, "Verse"));
    return JSON.parse(JSON.stringify(p));
  });
}
const done = { liveDemo: true, sessionsV1: true, stackLab: true, arrangeLab: true, stereoLab: true };
/** As it lies in the browser. */
export const shelf = (list, id = list[0].id) => ({ list, id, ...done });
/** Put these under their keys before Phase opens. Run on a page of the same address. */
export const lay = (page, things) =>
  page.evaluate((things) => new Promise((ok, no) => {
    const q = indexedDB.open("keyval-store");
    q.onupgradeneeded = () => q.result.createObjectStore("keyval");
    q.onerror = no;
    q.onsuccess = () => {
      const t = q.result.transaction("keyval", "readwrite"), s = t.objectStore("keyval");
      for (const [k, v] of Object.entries(things)) s.put(v, k);
      t.oncomplete = () => (q.result.close(), ok());
      t.onerror = no;
    };
  }), things);
export const read = (page, key) =>
  page.evaluate((key) => new Promise((ok, no) => {
    const q = indexedDB.open("keyval-store");
    q.onerror = no;
    q.onsuccess = () => {
      const g = q.result.transaction("keyval").objectStore("keyval").get(key);
      g.onsuccess = () => (q.result.close(), ok(g.result));
    };
  }), key);
/** The same from a page with nothing on it, since Phase saves what it has when it goes. */
export async function lying(context, url, things) {
  const page = await context.newPage(), at = new URL("empty-page", url.endsWith("/") ? url : url + "/").href;
  await page.route(at, (r) => r.fulfill({ contentType: "text/html", body: "<p>Nothing" }));
  await page.goto(at);
  await lay(page, things);
  await page.close();
}
