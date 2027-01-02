// Motion Lab without the studio around it, for the tests.
import { build } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const bundle = async (contents, more = {}) =>
  (await build({ stdin: { contents, resolveDir: here("."), loader: "ts" }, bundle: true, write: false, format: "esm", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"], logLevel: "error", ...more })).outputFiles[0].text;
const folder = mkdtempSync(join(tmpdir(), "motionlab-"));
process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
/** From a file, so that an error says where it is. */
const load = async (text) => { const file = join(folder, "parts.mjs"); writeFileSync(file, text); return import(pathToFileURL(file)); };
const core = `
  export * as machine from "$lib/motionlab/machine"; export * as engine from "$lib/motionlab/engine"; export * as maths from "$lib/motionlab/maths";
  export * as studies from "$lib/motionlab/studies"; export * as words from "$lib/motionlab/words"; export * as eye from "$lib/motionlab/eye"; export * as gestures from "$lib/motionlab/gestures"; export * as capture from "$lib/motionlab/capture";`;
/** The engine alone, as text, so that a browser can run the very same. */
export const bundled = () => bundle(core, { alias: { $lib: here("./src/lib") } });
globalThis.strudelCore = C;
/** One Strudel for everything, so that a pattern from here is a pattern there. */
const alone = { name: "alone", setup(b) {
  b.onResolve({ filter: /@strudel\/web$/ }, (a) => ({ path: a.path, namespace: "core" }));
  b.onLoad({ filter: /.*/, namespace: "core" }, () => ({ contents: "module.exports = globalThis.strudelCore", loader: "js" }));
  b.onResolve({ filter: /^\$app|\.svelte$/ }, (a) => ({ path: a.path, namespace: "none" }));
  // The speakers are not here.
  b.onResolve({ filter: /(^|\/)engine$/ }, (a) => (join(a.resolveDir, a.path) === here("./src/lib/engine") || a.path === "$lib/engine" ? { path: a.path, namespace: "none" } : undefined));
  b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => () => {} })", loader: "js" }));
} };
export const parts = await load(await bundle(core + `
  export * as song from "$lib/song/model";
  export * as runtime from "$lib/motionlab/runtime"; export * as roles from "$lib/shared/role"; export * as crowds from "$lib/shared/crowd"; export * as gatherings from "$lib/shared/gathering"; export * as conducts from "$lib/shared/conduct"; export * as paces from "$lib/shared/pace"; export * as gestures2 from "$lib/shared/gesture"; export * as casts from "$lib/shared/cast"; export * as worlds from "$lib/shared/worlds"; export * as module from "$lib/motionlab/module";
  export { compile } from "$lib/patch/compile"; export * as G from "$lib/patch/graph"; export * as W from "$lib/patch/wiring"; export { build as patch, examples } from "$lib/patch/examples"; export * as kinds from "$lib/stock/kinds"; export * as portables from "$lib/portable/portable"; export * as band from "$lib/motionlab/band"; export { fresh } from "$lib/patch/wiring"; export * as pack from "$lib/stock/package"; export { chrome } from "$lib/patch/world/starts"; export { triggers } from "$lib/patch/world/world"; export { liquid } from "$lib/patch/lab/starts";`,
  { alias: { $lib: here("./src/lib") }, plugins: [alone] }));
const params = Object.fromEntries("postgain orbit lpf lpq clip release duckorbit velocity pan gain".split(" ").filter((k) => !C[k]).map((k) => [k, C.registerControl(k)]));
/** Code as Phase runs it. Every track by its name. */
export function run(code, more = {}) {
  const tracks = {}, env = { ...C, ...M, ...T, ...params, setcpm() {}, samples() {}, slider: (v) => C.pure(v), sliderWithID: (_, v) => C.pure(v), phaseMacro: () => 0.5, phaseMotion: globalThis.phaseMotion, phaseWho: globalThis.phaseWho, ...more };
  C.Pattern.prototype.p = function (id) { tracks[id] = this; return this; };
  const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
  Function(...names, transpiler(code, { wrapAsync: false, addReturn: false }).output)(...names.map((n) => env[n]));
  return tracks;
}
export const onsets = (p, from, to) => p.queryArc(from, to).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), long: +(+h.whole.end - +h.whole.begin).toFixed(5), ...(typeof h.value === "object" ? h.value : { v: h.value }) })).sort((a, b) => a.at - b.at);
/** Ask as the clock of the studio asks, so that it counts as heard. */
export const heard = (p, from, to, cps = 0.5) => p.query(new C.State(new C.TimeSpan(from, to), { _cps: cps, cyclist: "cyclist" }));
export { C };
