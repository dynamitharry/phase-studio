// What the library is made of, without the studio around it, for the tests.
import { build } from "esbuild";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = await build({
  stdin: {
    contents: `
      export * as pack from "$lib/stock/package";
      export * as kinds from "$lib/stock/kinds";
      export * as needs from "$lib/stock/needs";
      export * as rights from "$lib/stock/licences";
      export * as stock from "$lib/stock/stock.svelte";
      export * as place from "$lib/stock/place";
      export * as shelves from "$lib/portable/shelf";
      export * as portable from "$lib/portable/portable";
      export * as projects from "$lib/projects";
      export { examples, build } from "$lib/patch/examples";
      export { starter } from "$lib/panel/starter";
      export { blank } from "$lib/patch/graph";
      export * as graph from "$lib/patch/graph";
      export * as desk from "$lib/desk/desk";
      export * as ports from "$lib/portable/ports";
      export * as signal from "$lib/portable/signal";
      export * as wires from "$lib/portable/wires";
      export * as propose from "$lib/portable/propose";
      export * as templates from "$lib/portable/templates";
      export * as drafts from "$lib/portable/drafts";
      export * as check from "$lib/portable/check";
      export { handed } from "$lib/patch/hand";
      export { answering } from "$lib/patch/logic/rules";
      export { compile } from "$lib/patch/compile";
      export * as modules from "$lib/patch/modules";
      export * as lab from "$lib/patch/lab/shader";
      export * as worlds from "$lib/patch/world/world";
      export * as director from "$lib/patch/world/director";
      export * as voices from "$lib/patch/sound/voice";
      export * as cases from "$lib/portable/case";
      export { withPicture } from "$lib/portable/draft";
      export * as panel from "$lib/panel/panel";
      export { playable } from "$lib/stock/tryout";
      export * as library from "$lib/library";
      export * as swap from "$lib/patch/swap";
      export * as settle from "$lib/patch/settle";
      export * as part from "$lib/stock/part";
      export * as factory from "$lib/stock/factory";
      export * as seek from "$lib/stock/seek";
    `,
    resolveDir: here("."), loader: "ts",
  },
  bundle: true, write: false, format: "esm", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"],
  alias: { $lib: here("./src/lib") }, define: { "import.meta.env.DEV": "false" },
  banner: { js: "const $state = Object.assign((v) => v, { raw: (v) => v, snapshot: (v) => v }), $derived = Object.assign((v) => v, { by: (f) => f() }), $effect = () => {}; globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } };" },
  plugins: [{ name: "no-studio", setup(b) {
    b.onResolve({ filter: /^(@strudel\/web|idb-keyval|\$app\/.*)$/ }, (a) => ({ path: a.path, namespace: "none" }));
    b.onResolve({ filter: /(^|\/)engine$/ }, (a) => {
      const full = a.path.startsWith("$lib/") ? here("./src/lib/" + a.path.slice(5)) : resolve(a.resolveDir, a.path);
      return full === here("./src/lib/engine") ? { path: "engine", namespace: "none" } : undefined;
    });
    b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "const f = () => {}; module.exports = new Proxy(f, { get: (_, k) => (k === '__esModule' ? true : k === 'then' ? undefined : f) });", loader: "js" }));
  } }],
});
export const parts = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
