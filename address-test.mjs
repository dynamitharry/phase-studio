// What is in build/ can be served by Cloudflare, and the Exchange can still play from there.
// node address-test.mjs     Build first. It asks nothing of the net.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
assert.ok(existsSync("build/index.html"), "Build first");
const all = [], walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : all.push(p); } };
walk("build");
// What Cloudflare takes: 25 MiB for a file, and 20 000 files.
for (const f of all) assert.ok(statSync(f).size < 25 * 1024 * 1024, f + " is too large for Cloudflare");
assert.ok(all.length < 20000, "Too many files for Cloudflare");
const rules = {}; let at = "";
for (const line of readFileSync("build/_headers", "utf8").split("\n")) { if (!line.trim() || line.startsWith("#")) continue; if (/^\S/.test(line)) rules[(at = line.trim())] = {}; else { const [, k, v] = line.match(/^\s+([^:]+):\s*(.+)$/); rules[at][k.toLowerCase()] = v; } }
// A frame with no origin gets none of its scripts without this.
assert.equal(rules["/*"]["access-control-allow-origin"], "*");
assert.match(rules["/_app/immutable/*"]["cache-control"], /immutable/);
assert.ok(existsSync("build/_app/immutable"), "What is kept for a year is where the rule says");
assert.ok(!rules["/*"]["cache-control"], "What can change is asked for each time");
// It is not handed out, so what works without a net must not ask for it.
assert.ok(!readFileSync("build/service-worker.js", "utf8").includes("_headers"), "What is kept for when there is no net has _headers in it");
const conf = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1"));
assert.equal(conf.assets.directory, "./build"), assert.notEqual(conf.env.staging.name, conf.name), assert.ok(!conf.account_id && !conf.main);
console.log(`address passed, ${all.length} files`);
