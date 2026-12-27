// Gives the packages in dist out on an Exchange. What is there already and the same is left alone,
// what has changed gets a new version, and what is new is put there.
//   EXCHANGE=http://localhost:8787 node content/official/publish.mjs maker-key.json [--look]
// The key is the file that Library > Exchange saves ("phase-maker-key"). Keep it out of the repo.
// --look only tells what would be done. An Exchange takes a number of packages a day from each
// maker: when that is reached this stops, and going on the next day begins where it stopped.
import { createHash, webcrypto } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
const here = (p) => new URL(p, import.meta.url), sha = (b) => createHash("sha256").update(b).digest("hex"), how = { name: "ECDSA", namedCurve: "P-256" };
const stop = (why) => { console.error(why); process.exit(1); };

const [file, ...more] = process.argv.slice(2).filter((a) => !a.startsWith("--")), look = process.argv.includes("--look"), base = process.env.EXCHANGE?.replace(/\/+$/, "");
if (!base) stop("Say where: EXCHANGE=<address>");
if (!/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) stop("The address has to begin with https, unless it is on this computer.");
if (!file || more.length) stop("Say who: the file with the maker key");
const raw = (() => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { stop("The key cannot be read."); } })();
if (raw.kind !== "phase-maker-key" || raw.version !== 1) stop("This is not a key from Phase.");
const { kty, crv, x, y } = raw.secret, secret = await webcrypto.subtle.importKey("jwk", raw.secret, how, false, ["sign"]).catch(() => stop("This is not a key from Phase.")),
  spki = Buffer.from(await webcrypto.subtle.exportKey("spki", await webcrypto.subtle.importKey("jwk", { kty, crv, x, y }, how, true, ["verify"])));

/** Signed for this Exchange only, as docs/api.md in phase-exchange says. */
const host = new URL(base).host;
async function ask(method, path, body = new Uint8Array()) {
  const time = Date.now(), sign = await webcrypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, secret, new TextEncoder().encode([method, path, time, sha(body), host].join("\n")));
  const res = await fetch(base + path, { method, ...(method === "GET" ? {} : { body }), headers: { authorization: `Phase key=${spki.toString("base64url")}, time=${time}, at=${host}, sign=${Buffer.from(sign).toString("base64url")}` } }), said = await res.json().catch(() => ({}));
  return { status: res.status, ...said };
}
const list = JSON.parse(readFileSync(here("./catalog.json"), "utf8"));
// Everything is held against the list before anything is sent.
for (const i of list.items) {
  const at = here("./dist/" + i.file);
  if (!existsSync(at)) stop(`${i.file} is not built. Run node content/official/build.mjs`);
  if (sha(readFileSync(at)) !== i.sha256) stop(`${i.file} is not the one in catalog.json. Run node content/official/build.mjs`);
}
const mine = await ask("GET", "/v1/mine");
if (mine.status !== 200) stop(`The Exchange answered ${mine.status}: ${mine.error ?? ""}`);
const there = new Map(mine.items.map((i) => [i.uid, i])), done = { new: 0, changed: 0, same: 0 }, wrong = [];
let left = 0;
for (const [n, i] of list.items.entries()) {
  const old = there.get(i.uid);
  if (old?.sha256 === i.sha256) { done.same++; continue; }
  if (old && old.version === i.version) { wrong.push(`${i.name} has changed and is still version ${i.version}. Give it another number and build again.`); continue; }
  const what = old ? "changed" : "new";
  if (look) { done[what]++, console.log(what.padEnd(8), i.name, i.version); continue; }
  const got = await ask(old ? "PUT" : "POST", old ? "/v1/items/" + old.id : "/v1/items", readFileSync(here("./dist/" + i.file)));
  if (got.status === 429) { left = list.items.slice(n).filter((k) => there.get(k.uid)?.sha256 !== k.sha256).length, console.log(`The Exchange takes no more today: ${got.error}`); break; }
  if (got.status !== 200 && got.status !== 201) { wrong.push(`${i.name}: ${got.status} ${got.error ?? ""}`); continue; }
  if (got.sha256 !== i.sha256) { wrong.push(`${i.name} is another one there than here`); continue; }
  done[what]++, console.log(what.padEnd(8), i.name, i.version, got.id);
}
console.log(`${done.new} new, ${done.changed} changed, ${done.same} the same${left ? `, ${left} left for another day` : ""}${look ? ". Nothing was sent" : ""}`);
for (const w of wrong) console.error(w);
process.exitCode = wrong.length ? 1 : left ? 3 : 0;
