// Runs every test there is, and says so when one did not run.
//
//   node checks.mjs                      everything that can run on any computer
//   node checks.mjs portable-test        one file, or one part of it: portable-test/play
//   node checks.mjs --list               what there is, without running it
//   node checks.mjs --group=webkit       the same tests in Safari's engine
//   node checks.mjs --software           paint without a graphics card, as GitHub does
//   node checks.mjs --shard=2/6          a sixth of it, always the same one
//   node checks.mjs --gather=folder      were all sixths run, and did all of them pass?
//
// Build first: it serves what is in build/, at BASE_PATH if there is one.
//
// Nobody has to register a test. Every *-test.mjs in this folder is one, and so is any
// other script here that opens a browser. Named parts are read out of the source, in the
// three ways they are written here:
//   part("name", async () => {…})   or   if (part("name")) {…}   whatever the function is called
//   const list = [first, second].filter((f) => !only.length || only.includes(f.name))
//   const tests = { async first() {…}, async second() {…} }   and   for (… of Object.entries(tests))
// Each part is a process of its own. Afterwards Node tells which lines were reached, so a
// part that was skipped, or that stopped half way without a word, counts as a failure.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { cpus } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "acorn";

/** Needs what a computer without a graphics card or a sound card does not have. These run
 *  with --group=machine, on a real computer, and are not part of what stops a release. */
const slow = "Phase stops a picture that paints too slowly, and without a graphics card this one does",
  late = "a world without a graphics card paints a few pictures in a second, too few for what it looks for";
const machine = {
  "shader-test/cell": slow,
  "shader-test/lost": slow,
  "shader-test/gallery": slow,
  "world-test/strikes": late,
  "world-test/title": late,
  "world-test/tower": late,
  "world-test/often": late,
  "world-test/plays": late,
  "world-test/material": late,
  "world-test/copies": late,
  "world-test/director": late,
  "world-test/grows": late,
  "world-test/follows": late,
  "world-test/sea": late,
  "world-test/round": late,
  "world-test/touches": late,
  "world-test/models": late,
  "world-test/saved": late,
  "world-test/corners": late,
  "shader-test/buffer": slow,
  "world-test/touch": late,
  "portable-design-test/many": slow,
  "motionlab-ui-test/sound": "it measures when each hit comes out of the speakers, to the millisecond",
  "library-test/kinds": late,
  "official-test/shaders": slow,
  "official-test/worlds": late,
  "official-test/compositions": late,
  "official-test/offline": late,
  "form-test/chain": "it paints fourteen forms one after another, and without a graphics card six minutes are not enough",
};
/** What a test speaks of when it looks at pictures that a graphics card paints. With --software
 *  these get a painter that works without one, one at a time since it takes the whole computer.
 *  All others get none, and Phase does without the pictures. They are about sound, hands and pages.
 *  A test that is taken for one of those and is not can say "needs pictures" in a comment. */
const PAINTED = /webgl|GL_INVALID|vShader|needs pictures/i;
/** Measures milliseconds, so nothing else runs beside it. */
const alone = ["portable-test/quick"];
/** Minutes that a part may take at the most. */
const LONGEST = 6;

const here = realpathSync(import.meta.dirname),
  /** Another folder with tests in it. checks-test.mjs uses it to see that a bad test is caught. */
  root = realpathSync(process.env.CHECKS_ROOT || here),
  flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => { const [k, ...v] = a.slice(2).split("="); return [k, v.join("=") || true]; })),
  names = process.argv.slice(2).filter((a) => !a.startsWith("--")).map((a) => a.replace(/\.mjs(?=\/|$)/, "")),
  known = ["list", "group", "software", "shard", "gather", "at-once", "keep", "once", "site"];
const stop = (why) => (console.error(why), process.exit(2));
for (const f of Object.keys(flags)) if (!known.includes(f)) stop(`There is no --${f}. There is: ${known.map((k) => "--" + k).join(" ")}`);

// --- what there is ---------------------------------------------------------------
function* walk(node, up = []) {
  if (!node || typeof node.type !== "string") return;
  yield [node, up];
  for (const [k, v] of Object.entries(node))
    if (k !== "type") for (const one of Array.isArray(v) ? v : [v]) if (one && typeof one === "object") yield* walk(one, [...up, node]);
}
const span = (body) => {
  // The first and the last thing it does. Both must be reached.
  const all = body.type === "BlockStatement" ? body.body : [body];
  return { first: all[0]?.start ?? body.start, last: all.at(-1)?.start ?? body.start, from: body.start, to: body.end };
};
export function partsOf(file, text) {
  const tree = parse(text, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true }),
    all = [...walk(tree)],
    found = new Map(),
    wrong = [],
    functions = new Map(),
    /** What holds the words after the file name, those that are not flags. */
    asked = new Set(),
    /** The functions that say whether one name was asked for: part and wants. */
    askers = new Set();
  const add = (name, body, more = {}) => {
    const p = found.get(name) ?? { name, bodies: [], ...more };
    p.bodies.push(span(body)), found.set(name, p);
  };
  const calls = (n, on) => n.type === "CallExpression" && (on ? n.callee.object?.name && n.callee.property?.name === on : n.callee.type === "Identifier");
  let byName = false;
  for (const [n] of all) {
    if (n.type === "FunctionDeclaration") functions.set(n.id?.name, n);
    if (n.type !== "VariableDeclarator" || !n.init) continue;
    if (/Function/.test(n.init.type)) functions.set(n.id.name, n.init);
    const says = text.slice(n.init.start, n.init.end);
    if (/^[\w.]+(\.slice\(\d\))?\.filter\(/.test(says) && /filter\(.*!.*startsWith\("--"\)/.test(says)) asked.add(n.id.name);
  }
  const about = (n) => (calls(n, "includes") && asked.has(n.callee.object.name)) || (calls(n) && askers.has(n.callee.name));
  // One of them may ask another, so this goes on until no more are found.
  for (let many = -1; many !== askers.size; ) {
    many = askers.size;
    for (const [name, f] of functions) {
      const by = f.params[0]?.name;
      if (by && [...walk(f.body)].some(([n]) => about(n) && n.arguments[0]?.name === by)) askers.add(name);
    }
  }
  const inside = [...askers].map((a) => functions.get(a)),
    loose = [];
  for (const [n, up] of all) {
    if (n.type !== "CallExpression") continue;
    const name = n.arguments[0];
    if (about(n) && !up.some((u) => inside.includes(u))) {
      if (name?.type === "MemberExpression" && name.property.name === "name") byName = true;
      if (name?.type !== "Literal") {
        loose.push(n);
        continue;
      }
      const run = n.arguments[1],
        when = up.findLast((u) => u.type === "IfStatement" && u.test.start <= n.start && u.test.end >= n.end),
        body = run ? (/Function/.test(run.type) ? run.body : functions.get(run.name)?.body) : when?.consequent;
      if (body) add(name.value, body, when && /&&\s*!wk\b/.test(text.slice(when.test.start, when.test.end)) ? { chromium: true } : {});
      // Only a question about how to start, like which browser.
      else if (calls(n)) wrong.push(`${file}: what the part ${name.value} does could not be found`);
    }
  }
  const tables = new Set();
  for (const [n] of all) {
    // A table of tests, gone through by name.
    if (asked.size && calls(n, "entries") && n.callee.object.name === "Object" && n.arguments[0]?.type === "Identifier" && !tables.has(n.arguments[0].name)) {
      const table = all.find(([d]) => d.type === "VariableDeclarator" && d.id.name === n.arguments[0].name && d.init?.type === "ObjectExpression")?.[0].init.properties,
        does = table?.map((p) => [p.key?.name ?? p.key?.value, /Function/.test(p.value?.type ?? "") ? p.value : functions.get(p.value?.name)]);
      if (does?.length && does.every(([, f]) => f)) for (const [name, f] of (tables.add(n.arguments[0].name), does)) add(name, f.body);
    }
    // A list of functions, picked by their own names.
    if (byName && n.type === "ArrayExpression" && n.elements.length && n.elements.every((e) => e?.type === "Identifier" && functions.has(e.name)))
      for (const e of n.elements) add(e.name, functions.get(e.name).body), tables.add(e.name);
  }
  // Names in a list that is picked from must be parts as well: ["one", "two"].filter(wants)
  for (const [n] of all)
    if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.property.name === "filter" && n.callee.object.type === "ArrayExpression" && askers.has(n.arguments[0]?.name))
      for (const e of n.callee.object.elements) if (e?.type === "Literal" && !found.has(e.value)) wrong.push(`${file}: there is a part called ${e.value}, and what it does could not be found`);
  if (loose.length && !tables.size) wrong.push(`${file}: a part has a name that is worked out while it runs. Write it out, so that it can be found`);
  if (asked.size && !found.size) wrong.push(`${file}: it takes names of parts, but none could be found in it. See the top of checks.mjs for how they are written`);
  return { parts: [...found.values()], wrong };
}
/** What is painted runs by itself, and the others two at a time. */
const cost = (text, painted) => (painted ? 15 + guess(text) : guess(text) / 2);
/** About how long, from what is written in it. Only used to share the work out evenly. */
const guess = (text) => 4 + text.length / 900 + [...text.matchAll(/waitForTimeout\((\d+)\)/g)].reduce((s, m) => s + m[1] / 1000, 0);
export function discover(dir = root) {
  const jobs = [],
    wrong = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".mjs") && !/^checks(-witness)?\.mjs$/.test(f)).sort()) {
    const text = readFileSync(join(dir, file), "utf8"),
      opens = /(from\s*|import\()"playwright"/.test(text);
    if (!/(^|-)test\.mjs$/.test(file) && !opens) continue;
    const it = partsOf(file, text),
      id = file.slice(0, -4),
      common = { file, browser: opens, webkit: text.includes('"--webkit"') };
    wrong.push(...it.wrong);
    // What stands outside of the parts is for all of them.
    const shared = it.parts.flatMap((p) => p.bodies).sort((a, b) => b.from - a.from).reduce((t, p) => t.slice(0, p.from) + t.slice(p.to), text),
      painted = (t) => opens && (PAINTED.test(shared) || PAINTED.test(t));
    if (it.parts.length) for (const p of it.parts) {
      const own = p.bodies.map((q) => text.slice(q.from, q.to)).join("\n");
      jobs.push({ id: `${id}/${p.name}`, part: p, long: cost(own, painted(own)), painted: painted(own), ...common });
    }
    else jobs.push({ id, long: cost(text, painted("")), painted: painted(""), ...common });
  }
  if (dir === here) for (const name of [...Object.keys(machine), ...alone]) if (!jobs.some((j) => j.id === name)) wrong.push(`checks.mjs names ${name}, and there is no such test`);
  return { jobs, wrong };
}
const { jobs: every, wrong } = discover();
const group = flags.group ?? "all",
  groups = {
    all: (j) => !machine[j.id],
    code: (j) => !j.browser,
    browser: (j) => j.browser && !machine[j.id],
    machine: (j) => !!machine[j.id],
    // Without the few that say themselves, with !wk, that they are for Chromium.
    webkit: (j) => j.webkit && !j.part?.chromium,
  };
if (!groups[group]) stop(`There is no group ${group}. There is: ${Object.keys(groups).join(" ")}`);
let jobs = every.filter((names.length || (flags.list && !flags.shard)) && !flags.group ? () => true : groups[group]);
for (const n of names) if (!every.some((j) => j.id === n || j.file === n + ".mjs")) stop(`There is no test ${n}`);
if (names.length) jobs = jobs.filter((j) => names.includes(j.id) || names.includes(j.file.slice(0, -4)));
if (flags.shard) {
  const [mine, of] = String(flags.shard).split("/").map(Number);
  if (!(mine >= 1 && mine <= of)) stop("A share is written like --shard=2/6");
  // The longest first, each to the share that has least. The same everywhere, since it only depends on the files.
  const shares = Array.from({ length: of }, () => ({ long: 0, ids: new Set() }));
  for (const j of jobs.toSorted((a, b) => b.long - a.long || (a.id < b.id ? -1 : 1))) {
    const to = shares.reduce((a, b) => (b.long < a.long ? b : a));
    to.long += j.long;
    to.ids.add(j.id);
  }
  jobs = jobs.filter((j) => shares[mine - 1].ids.has(j.id));
}
if (wrong.length) stop(wrong.join("\n"));
if (flags.list) {
  for (const j of jobs) console.log(j.id + (j.painted ? "   painted" : "") + (machine[j.id] ? "   needs a real machine: " + machine[j.id] : ""));
  console.log(`${jobs.length} of ${every.length} in ${new Set(every.map((j) => j.file)).size} files`);
  process.exit();
}

// --- how it went ------------------------------------------------------------------
const actions = !!process.env.GITHUB_ACTIONS,
  oneLine = (s) => s.replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A");
function tell(results, missing, head) {
  const bad = results.filter((r) => r.state === "failed"),
    shaky = results.filter((r) => r.state === "unsteady");
  if (actions) {
    for (const r of bad) console.log(`::error title=${r.id} failed::${oneLine(r.why)}`);
    for (const r of shaky) console.log(`::warning title=${r.id} is unsteady::${oneLine("It passed on the second try. First: " + r.why)}`);
    for (const id of missing) console.log(`::error title=${id} never ran::No report says that it was run`);
  }
  const lines = [
    `${head}: ${results.length - bad.length - shaky.length} passed, ${shaky.length} unsteady, ${bad.length} failed, ${missing.length} never ran.`,
    ...bad.map((r) => `- FAILED ${r.id}: ${r.why.split("\n")[0]}`),
    ...shaky.map((r) => `- UNSTEADY ${r.id}, passed on the second try. First: ${r.why.split("\n")[0]}`),
    ...missing.map((id) => `- NEVER RAN ${id}`),
  ];
  console.log("\n" + lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n\n");
  return bad.length || missing.length ? 1 : 0;
}
if (flags.gather) {
  const reports = existsSync(flags.gather) ? readdirSync(flags.gather, { recursive: true }).filter((f) => f.endsWith("report.json")).map((f) => JSON.parse(readFileSync(join(flags.gather, f), "utf8"))) : [];
  const results = reports.flatMap((r) => r.results),
    ran = new Set(results.map((r) => r.id));
  process.exit(tell(results, jobs.filter((j) => !ran.has(j.id)).map((j) => j.id), `All together, from ${reports.length} reports`));
}
if (!jobs.length) stop("There is nothing to run");

// --- the site -----------------------------------------------------------------------
const site = resolve(root, flags.site === true || !flags.site ? "build" : flags.site),
  base = (process.env.BASE_PATH || "").replace(/\/$/, "") + "/",
  types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".txt": "text/plain", ".zip": "application/zip" };
let server;
if (!process.env.URL && jobs.some((j) => j.browser)) {
  if (!existsSync(join(site, "index.html"))) stop("There is no build to test. Run npm run build first");
  // As GitHub Pages does it: only what is in the folder, and only below the base.
  server = createServer((q, a) => {
    const path = decodeURIComponent(new URL(q.url, "http://x").pathname),
      file = path.startsWith(base) && resolve(site, path.slice(base.length).replace(/(^|\/)$/, "$1index.html"));
    if (path + "/" === base) return void a.writeHead(301, { location: base }).end();
    if (!file || !(file + sep).startsWith(site + sep) || !extname(file) || !existsSync(file)) return void a.writeHead(404).end();
    a.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((r, no) => server.once("error", no).listen(+process.env.PORT || 0, "127.0.0.1", r));
}
const url = process.env.URL || (server && `http://localhost:${server.address().port}${base.slice(0, -1)}`);

// --- running ------------------------------------------------------------------------
const keep = resolve(flags.keep || join(root, "checks-out"));
rmSync(keep, { recursive: true, force: true });
mkdirSync(keep, { recursive: true });
// Without a sound card the browser still works out every sample, in time with the clock. The
// tests listen where the sound leaves for the speakers, so nothing about them is pretended.
const args = (painted) => (flags.software ? ["--disable-audio-output", ...(painted ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-gpu", "--disable-software-rasterizer"])] : ["--mute-audio"]);
const running = new Set();
/** How often one place in the test was reached, as Node counted it. */
function reached(folder, file, at) {
  let best;
  for (const f of existsSync(folder) ? readdirSync(folder) : [])
    for (const script of JSON.parse(readFileSync(join(folder, f), "utf8")).result)
      if (script.url === pathToFileURL(join(root, file)).href)
        for (const fn of script.functions)
          for (const r of fn.ranges) if (r.startOffset <= at && at < r.endOffset && (!best || r.endOffset - r.startOffset <= best.endOffset - best.startOffset)) best = r;
  return best?.count ?? 0;
}
async function once(job, attempt) {
  const dir = join(keep, job.id.replace("/", "."), "try-" + attempt),
    count = join(dir, "count");
  mkdirSync(count, { recursive: true });
  const began = Date.now(),
    out = [];
  const child = spawn(process.execPath, [...(job.browser ? ["--import", pathToFileURL(join(here, "checks-witness.mjs")).href] : []), job.file, ...(job.part ? [job.part.name] : []), ...(group === "webkit" ? ["--webkit"] : [])], {
    cwd: root,
    // A group of its own, so that no browser is left behind.
    detached: true,
    env: { ...process.env, URL: url, CHECKS_KEEP: dir, CHECKS_PATIENCE: flags.software ? "3" : "1", CHECKS_ARGS: JSON.stringify(args(job.painted)), NODE_V8_COVERAGE: count },
  });
  running.add(child);
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => out.push(d));
  const kill = (how) => { try { process.kill(-child.pid, how); } catch {} };
  let slow = false;
  const first = setTimeout(() => ((slow = true), child.kill("SIGTERM")), LONGEST * 60000),
    last = setTimeout(() => kill("SIGKILL"), LONGEST * 60000 + 20000);
  const [code, signal] = await new Promise((done) => { child.on("exit", (c, s) => done([c, s])); child.on("error", (e) => (out.push(String(e)), done([1]))); });
  clearTimeout(first), clearTimeout(last), kill("SIGKILL"), running.delete(child);
  const text = Buffer.concat(out.map((o) => Buffer.from(o))).toString();
  writeFileSync(join(dir, "output.log"), text);
  let why = "";
  if (slow) why = `It was not done after ${LONGEST} minutes`;
  else if (code !== 0) why = (text.match(/^(?:\w+\.\w+: |\w*(?:Error|Exception)\b).*$(?:\n(?!\s+at ).*){0,6}/m)?.[0] ?? text.slice(-400)).trim() || `It ended with ${signal ?? code} and said nothing`;
  else if (job.part && !job.part.bodies.every((b) => reached(count, job.file, b.first))) why = "It was never run, although the test says that all is well";
  else if (job.part && !job.part.bodies.every((b) => reached(count, job.file, b.last))) why = "It stopped half way, although the test says that all is well";
  rmSync(count, { recursive: true, force: true });
  // Two folders up when nothing went wrong in either try.
  if (!why && attempt === 1) rmSync(join(dir, ".."), { recursive: true, force: true });
  return { why, text, ms: Date.now() - began };
}
/** What this computer has. A browser without a clock for its sound would fail every test in its own way, so that is told first. */
async function hello() {
  const { chromium, webkit } = await import("playwright"),
    kind = group === "webkit" ? webkit : chromium,
    b = await kind.launch({ executablePath: (group === "webkit" ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH) || undefined, args: group === "webkit" ? [] : ["--autoplay-policy=no-user-gesture-required", ...args(jobs.some((j) => j.painted))] });
  try {
    const page = await b.newPage();
    await page.goto(url);
    const has = await page.evaluate(async () => {
      const c = new AudioContext(), o = new OscillatorNode(c), a = new AnalyserNode(c), data = new Float32Array(2048);
      o.connect(a).connect(c.destination), o.start();
      await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 3000))]);
      const from = c.currentTime;
      await new Promise((r) => setTimeout(r, 1500));
      a.getFloatTimeDomainData(data);
      const gl = document.createElement("canvas").getContext("webgl2"), more = gl?.getExtension("WEBGL_debug_renderer_info");
      return { sound: Math.max(...data) > 0.5 && c.currentTime - from > 0.5, rate: c.sampleRate, paints: gl ? gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "nothing" };
    });
    console.log(`${kind.name()} ${b.version()}, sound ${has.sound ? `at ${has.rate} Hz` : "DOES NOT RUN"}, painted by ${has.paints}`);
    if (!has.sound) stop("The sound of this browser stands still, so there is nothing to listen to. No test was run");
  } finally {
    await b.close();
  }
}
const results = [],
  again = [];
async function run(job) {
  const r = await once(job, 1);
  console.log(`${r.why ? "FAIL" : "ok  "} ${(r.ms / 1000).toFixed(1).padStart(6)} s  ${job.id}`);
  if (!r.why) return void results.push({ id: job.id, state: "passed", ms: r.ms });
  console.log(r.text.split("\n").slice(-40).join("\n").replace(/^/gm, "       | "));
  console.log("       " + r.why.split("\n")[0]);
  if (flags.software && job.browser && !job.painted) console.log('       It ran without a painter. If it looks at pictures, write "needs pictures" in a comment in it');
  if (flags.once) results.push({ id: job.id, state: "failed", ms: r.ms, why: r.why });
  else again.push([job, r]);
}
const bye = () => { for (const c of running) try { process.kill(-c.pid, "SIGKILL"); } catch {} process.exit(130); };
process.on("SIGINT", bye), process.on("SIGTERM", bye);
const began = Date.now(),
  many = +flags["at-once"] || Math.max(1, Math.min(3, cpus().length >> 1)),
  apart = (j) => alone.includes(j.id) || (flags.software && j.painted);
const queue = jobs.filter((j) => !apart(j)).sort((a, b) => b.long - a.long);
console.log(`${jobs.length} tests, ${many} at once${url ? ", at " + url : ""}`);
if (jobs.some((j) => j.browser)) await hello();
await Promise.all(Array.from({ length: many }, async () => { for (let j; (j = queue.shift()); ) await run(j); }));
for (const j of jobs.filter(apart)) await run(j);
// Once more, by itself. That it passes then is told and not hidden: it is unsteady, and what
// went wrong the first time stays in the folder.
for (const [job, was] of again) {
  const r = await once(job, 2);
  console.log(`${r.why ? "FAIL AGAIN" : "UNSTEADY  "} ${(r.ms / 1000).toFixed(1)} s  ${job.id}`);
  results.push({ id: job.id, state: r.why ? "failed" : "unsteady", ms: was.ms + r.ms, why: r.why || was.why });
}
server?.close();
const done = new Set(results.map((r) => r.id)),
  code = tell(results, jobs.filter((j) => !done.has(j.id)).map((j) => j.id), `${group}${flags.shard ? " " + flags.shard : ""}, ${((Date.now() - began) / 1000).toFixed(0)} s`);
writeFileSync(join(keep, "report.json"), JSON.stringify({ group, shard: flags.shard ?? null, seconds: (Date.now() - began) / 1000, results }, null, 1));
process.exit(code);
