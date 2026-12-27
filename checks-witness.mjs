// Sits beside one test while checks.mjs runs it. It keeps pictures of the pages and
// what they said, for when the test fails, and gives the browser what this computer
// needs. The test knows nothing about it.
import { appendFileSync, mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
const dir = process.env.CHECKS_KEEP,
  more = JSON.parse(process.env.CHECKS_ARGS || "[]"),
  patience = +process.env.CHECKS_PATIENCE || 1,
  browsers = new Set(),
  pages = new Set();
mkdirSync(dir, { recursive: true });
const note = (text) => appendFileSync(dir + "/pages.log", new Date().toISOString().slice(11, 23) + " " + text + "\n");
let shot = 0;
const within = (work, ms) => Promise.race([work, new Promise((done) => setTimeout(done, ms))]).catch(() => {});
/** A picture of every page that is still open. */
async function shots() {
  await Promise.all(
    [...pages].filter((p) => !p.isClosed()).map((p) => {
      const path = `${dir}/page-${++shot}.png`;
      note(`${path.split("/").pop()} is ${p.url()}`);
      return within(p.screenshot({ path, timeout: 4000 }), 5000);
    }),
  );
}
function follow(page) {
  if (pages.has(page)) return;
  pages.add(page);
  // Waiting longer for a slow computer changes nothing about what is right.
  const wait = page.setDefaultTimeout.bind(page);
  page.setDefaultTimeout = (ms) => wait(ms * patience);
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && note(`${m.type()}: ${m.text().slice(0, 600)}`));
  page.on("pageerror", (e) => note("page error: " + (e.stack ?? e.message)));
  page.on("crash", () => note("the page crashed"));
  page.on("requestfailed", (r) => note(`not loaded: ${r.url().slice(0, 200)} ${r.failure()?.errorText ?? ""}`));
}
for (const [kind, own] of [[chromium, process.env.CHROMIUM_PATH], [webkit, process.env.WEBKIT_PATH]]) {
  const launch = kind.launch.bind(kind);
  kind.launch = async (options = {}) => {
    // Without a path of its own it is the browser that belongs to this Playwright, and
    // never one that happens to be installed.
    const b = await launch({ ...options, executablePath: own || undefined, handleSIGTERM: false, args: [...(options.args ?? []), ...(kind === chromium ? more : [])] });
    browsers.add(b);
    note(kind.name() + " " + b.version());
    b.on("context", (c) => c.on("page", follow));
    for (const name of ["newContext", "newPage"]) {
      const make = b[name].bind(b);
      b[name] = async (...rest) => {
        const made = await make(...rest);
        if (name === "newPage") follow(made);
        else made.on("page", follow);
        return made;
      };
    }
    // A test that fails closes the browser on its way out, so the pictures are taken before that.
    const close = b.close.bind(b);
    b.close = async (...rest) => (await shots(), browsers.delete(b), close(...rest));
    return b;
  };
}
async function leave(code) {
  await shots();
  for (const b of browsers) await within(b.close(), 4000);
  process.exit(code);
}
let leaving = false;
process.on("uncaughtException", (e) => {
  console.error(e);
  if (!leaving) (leaving = true), leave(1);
});
process.on("SIGTERM", () => {
  console.error("It took too long and was stopped");
  if (!leaving) (leaving = true), leave(124);
});
