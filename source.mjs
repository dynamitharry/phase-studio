import { zipSync } from "fflate";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  statSync,
  copyFileSync,
} from "node:fs";
mkdirSync("static", { recursive: true });
copyFileSync("LICENSE", "static/LICENSE.txt");
copyFileSync("src/lib/fluid-license.txt","static/fluid-license.txt");
// The licence is the same for every typeface; the first lines name their makers.
const fontNotice = (name) =>
  readFileSync(`node_modules/@fontsource-variable/${name}/LICENSE`, "utf8").split("\n")[0];
writeFileSync(
  "static/font-license.txt",
  fontNotice("anybody") + "\n" + readFileSync("node_modules/@fontsource-variable/spline-sans-mono/LICENSE", "utf8"),
);
const files = {};
function collect(path, name = path) {
  // Demo films live in the repository. They are not build inputs and would
  // push the downloadable source archive over the Workers asset limit.
  if (name.startsWith("docs/") && name.endsWith(".mp4")) return;
  if (statSync(path).isDirectory()) {
    for (const f of readdirSync(path))
      if (f !== "node_modules" && f !== "dist")
        collect(path + "/" + f, name + "/" + f);
  } else files[name] = readFileSync(path);
}
for (const f of [
  "src",
  "LICENSE",
  "README.md",
  "GUIDE.md",
  "docs",
  "package.json",
  "package-lock.json",
  "source.mjs",
  "reference.mjs",
  "catalog.mjs",
  "VCSL-LICENSE.txt",
  "svelte.config.js",
  "vite.config.ts",
  "vite.player.config.ts",
  "vite.try.config.ts",
  "vite.join.config.ts",
  "together",
  "together-test.mjs",
  "contract",
  "tsconfig.json",
  "test.mjs",
  "stage-test.mjs",
  "live-test.mjs",
  "patch-test.mjs",
  "expansion-browser.mjs",
  "expansion-test.mjs",
  "arp-test.mjs",
  "pinch-test.mjs",
  "lab-test.mjs",
  "production-test.mjs",
  "shader-test.mjs",
  "world-test.mjs",
  "tablet-scroll-test.mjs",
  "arp-pattern-test.mjs",
  "drift-test.mjs",
  "drums-test.mjs",
  "ideas-test.mjs",
  "logic-lab-test.mjs",
  "logic-test.mjs",
  "panel-test.mjs",
  "portable-test.mjs", "portable-design-test.mjs",
  "pictures-test.mjs",
  "sound-lab-test.mjs",
  "sound-test.mjs",
  "stage-lab-test.mjs",
  "library-parts.mjs",
  "library-test.mjs", "desk-test.mjs", "ecosystem-test.mjs", "exchange-test.mjs", "exchange", "recovery-test.mjs", "paths-test.mjs", "budget-test.mjs", "address-test.mjs", "wrangler.jsonc", "static/_headers",
  "package-test.mjs",
  "content",
  "official-test.mjs",
  "voices-test.mjs",
  "answer.mjs",
  "checks.mjs",
  "checks-witness.mjs",
  "checks-test.mjs",
  ".github",
  "first-test.mjs",
  "arrange-test.mjs",
  "cloud-test.mjs",
  "details-test.mjs",
  "dub-model-test.mjs",
  "dub-test.mjs",
  "flip-model-test.mjs",
  "flip-test.mjs",
  "form-model-test.mjs",
  "form-test.mjs",
  "handoff-test.mjs",
  "hum-model-test.mjs",
  "hum-sound.mjs",
  "hum-test.mjs",
  "inspector-model-test.mjs",
  "motionlab-parts.mjs",
  "motionlab-test.mjs",
  "motionlab-ui-test.mjs",
  "patch-inspector-test.mjs",
  "phone-test.mjs",
  "portable-model-test.mjs",
  "portable-studio-test.mjs",
  "sampler-model-test.mjs",
  "sampler-test.mjs",
  "shared-host-test.mjs",
  "shared-lead-test.mjs",
  "shared-room-test.mjs",
  "shared-world-test.mjs",
  "shelves-test.mjs",
  "songs-model-test.mjs",
  "songs-seed.mjs",
  "songs-test.mjs",
  "start-test.mjs",
  "swap-model-test.mjs",
  "swap-test.mjs",
  "timeline-test.mjs",
  "together-stage-test.mjs",
  "together-write-test.mjs",
  "static/favicon.svg",
  "static/shaders",
])
  collect(f);
for (const dep of ["@strudel", "superdough"])
  collect("node_modules/" + dep, "upstream/" + dep);
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
for (const path of Object.keys(lock.packages)) {
  if (!path || !statSync(path, { throwIfNoEntry: false })) continue;
  for (const file of readdirSync(path))
    if (/^(license|copying|notice)(\.|$)/i.test(file))
      collect(path + "/" + file, "notices/" + path.slice(13) + "/" + file);
}
writeFileSync("static/source.zip", zipSync(files));
