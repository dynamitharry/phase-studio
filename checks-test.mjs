// Does checks.mjs catch what it should? It is given tests that are wrong on purpose.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "phase-checks-"));
const { NODE_V8_COVERAGE, GITHUB_ACTIONS, GITHUB_STEP_SUMMARY, ...env } = process.env;
const checks = (...args) => {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, "checks.mjs"), "--keep=" + join(dir, "out"), ...args], { env: { ...env, CHECKS_ROOT: dir }, encoding: "utf8" });
  return { code: r.status, says: r.stdout + r.stderr };
};
const states = () => Object.fromEntries(JSON.parse(readFileSync(join(dir, "out/report.json"), "utf8")).results.map((r) => [r.id, r.state]));
const head = `import assert from "node:assert/strict";
import { existsSync, writeFileSync } from "node:fs";
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const nap = () => new Promise((r) => setTimeout(r, 5));
`,
  asks = "const part = (name) => !only.length || only.includes(name);\n",
  runs = "const part = async (name, run) => (!only.length || only.includes(name)) && (await run());\n";
try {
  // Good ones, in every way that parts are written.
  writeFileSync(join(dir, "asks-test.mjs"), head + asks + `if (part("one")) {\n  await nap();\n  assert.ok(1);\n}\nif (part("two")) assert.ok(1);\n`);
  writeFileSync(join(dir, "runs-test.mjs"), head + runs + `await part("three", async () => {\n  await nap();\n  assert.ok(1);\n});\n`);
  writeFileSync(join(dir, "names-test.mjs"), head + `async function four() {\n  await nap();\n  return "4";\n}\nconst five = async () => {\n  await nap();\n  return "5";\n};\nfor (const f of [four, five].filter((f) => !only.length || only.includes(f.name))) await f();\n`);
  writeFileSync(join(dir, "wants-test.mjs"), `import assert from "node:assert/strict";\nconst args = process.argv.slice(2),\n  asked = args.filter((a) => !a.startsWith("--")),\n  wants = (name) => !asked.length || asked.includes(name),\n  part = async (name, run) => wants(name) && (await run());\nconst loud = asked.includes("nine");\nif (wants("eight")) {\n  const other = { part: (what) => what };\n  assert.equal(other.part("x"), "x");\n}\nawait part("nine", async () => {\n  assert.ok(loud);\n});\n`);
  writeFileSync(join(dir, "table-test.mjs"), head + `const part = 1;\nconst six = async () => {\n  await nap();\n};\nconst tests = {\n  six,\n  async seven() {\n    await nap();\n    assert.ok(part);\n  },\n};\nfor (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run();\n`);
  writeFileSync(join(dir, "plain-test.mjs"), `import assert from "node:assert/strict";\nassert.ok(1);\n`);
  writeFileSync(join(dir, "helper.mjs"), `throw Error("this is not a test");\n`);
  let r = checks();
  assert.equal(r.code, 0, r.says);
  assert.deepEqual(Object.keys(states()).sort(), ["asks-test/one", "asks-test/two", "names-test/five", "names-test/four", "plain-test", "runs-test/three", "table-test/seven", "table-test/six", "wants-test/eight", "wants-test/nine"], "all are found, and nothing else");

  // A name that is picked from a list, and that nobody can find, is not passed over.
  writeFileSync(join(dir, "lost-test.mjs"), `const asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),\n  wants = (n) => !asked.length || asked.includes(n);\nif (wants("seen")) console.log(1);\nfor (const n of ["hidden"].filter(wants)) console.log(n);\n`);
  r = checks("--list");
  assert.ok(r.code !== 0 || /hidden/.test(r.says), "It is said"), assert.match(r.says, /called hidden/);
  rmSync(join(dir, "lost-test.mjs"));

  // Shares together are the whole, and one that is not there is missed.
  const all = join(dir, "all");
  for (const n of [1, 2, 3]) assert.equal(checks(`--shard=${n}/3`, `--keep=${all}/${n}`).code, 0);
  assert.equal(checks("--gather=" + all).code, 0);
  rmSync(all + "/2", { recursive: true });
  r = checks("--gather=" + all);
  assert.equal(r.code, 1);
  assert.match(r.says, /NEVER RAN/);

  // Bad ones. Each says that all is well, or only sometimes that it is not.
  mkdirSync(join(dir, "once"));
  writeFileSync(
    join(dir, "runs-test.mjs"),
    head + runs + `await part("half", async () => {
  await nap();
  if (only.length) process.exitCode = 0;
  if (only.length) return;
  assert.ok(1);
});
await part("wrong", async () => {
  await nap();
  assert.equal(1, 2, "one is not two");
});
await part("shaky", async () => {
  const first = !existsSync(${JSON.stringify(join(dir, "once/x"))});
  writeFileSync(${JSON.stringify(join(dir, "once/x"))}, "");
  assert.ok(!first, "not the first time");
});
if (only[0] === "loose") setTimeout(() => process.exit(0), 1);
await part("loose", async () => {
  await new Promise((r) => setTimeout(r, 500));
  assert.ok(1);
});
`,
  );
  writeFileSync(join(dir, "asks-test.mjs"), head + asks + `if (part("skipped") && process.argv.includes("--never")) {\n  assert.ok(1);\n}\n`);
  r = checks();
  assert.equal(r.code, 1, "a failure is a failure");
  const { "asks-test/skipped": skipped, "runs-test/half": half, "runs-test/loose": loose, "runs-test/wrong": bad, "runs-test/shaky": shaky } = states();
  assert.deepEqual({ skipped, half, loose, bad, shaky }, { skipped: "failed", half: "failed", loose: "failed", bad: "failed", shaky: "unsteady" });
  assert.match(r.says, /UNSTEADY runs-test\/shaky, passed on the second try\. First: .*not the first time/);
  assert.match(r.says, /FAILED asks-test\/skipped: It was never run/);
  assert.match(r.says, /FAILED runs-test\/half: It stopped half way/);
  assert.ok(existsSync(join(dir, "out/runs-test.shaky/try-1/output.log")), "what went wrong the first time is kept");

  // Parts that cannot be found are said to be so, before anything runs.
  for (const [text, says] of [
    [`for (const w of ["a", "b"]) if (part(w)) assert.ok(1);`, /name that is worked out/],
    [`if (process.argv.length > 3 && only[0] === "a") assert.ok(1);`, /none could be found/],
    [`const yes = part("a");\nif (yes) assert.ok(1);`, /what the part a does could not be found/],
  ]) {
    writeFileSync(join(dir, "asks-test.mjs"), head + (text.includes("part(") ? asks : "") + text + "\n");
    r = checks();
    assert.equal(r.code, 2);
    assert.match(r.says, says);
  }
  assert.equal(checks("no-such-test").code, 2);
  console.log("PASS the checks catch what is skipped, cut short, unsteady or not listed");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
