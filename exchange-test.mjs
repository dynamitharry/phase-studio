// The Exchange. First the service by itself, with keys made here; then two people in
// two browsers: one gives out, the other finds, tries, takes, changes and gives out.
// node exchange-test.mjs [contract] [service] [people] [away] [--webkit]
// contract/ is the same here and in phase-exchange, where the Exchange lives now.
// EXCHANGE=http://localhost:8787 lets the two people meet in one that is running already.
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { place, serve } from "./exchange/local.mjs";
import { parts as made } from "./library-parts.mjs";
const wk = process.argv.includes("--webkit"),
  only = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  { pack, needs, stock, shelves } = made;
const sha = (b) => createHash("sha256").update(b).digest("hex"),
  safe = (b) => Buffer.from(b).toString("base64url"),
  json = (v) => new TextEncoder().encode(JSON.stringify(v));
async function person() {
  const k = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]),
    spki = Buffer.from(await webcrypto.subtle.exportKey("spki", k.publicKey));
  return { id: sha(spki).slice(0, 32), async sign(method, path, body = new Uint8Array(), time = Date.now()) {
    const s = await webcrypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privateKey, new TextEncoder().encode([method, path, time, sha(body)].join("\n")));
    return `Phase key=${safe(spki)}, time=${time}, sign=${safe(s)}`;
  } };
}
const read = { file: async () => ({ type: "audio/wav", data: strToU8("RIFF0000WAVEfmt something") }), recording: async () => undefined, recordings: () => [], notes: () => stock.cleanedNotes({}) };
async function parcel(more = {}, name = "Pip") {
  const data = JSON.parse(JSON.stringify(shelves.factory[0].make())), notes = stock.cleanedNotes({ by: "Mira", licence: "CC BY 4.0", version: "1", ...more });
  return pack.pack([{ kind: "portable", id: "x", name, data: { ...data, name }, notes, shot: "", needs: needs.needsOf("portable", data, name) }], { name, said: notes, left: [], recordings: false }, read);
}
const tests = {
  /** What was agreed with the Exchange, held against what Studio reads. */
  async contract() {
    const at = (f) => new URL("./contract/" + f, import.meta.url), c = JSON.parse(readFileSync(at("contract.json"), "utf8")), s = JSON.parse(readFileSync(at("signatures.json"), "utf8"));
    for (const [f, sum] of Object.entries(c.files)) assert.equal(sha(readFileSync(at(f))), sum, f + " is as it was agreed");
    for (const [f, sum] of Object.entries(c.format)) assert.equal(sha(readFileSync(new URL("./src/lib/stock/" + f, import.meta.url))), sum, `${f} is changed here and in phase-exchange at the same time. Its contract/make.mjs says how`);
    for (const one of c.cases) {
      let got, said = "";
      try { got = await pack.open(new Uint8Array(readFileSync(at(one.file)))); } catch (e) { said = e.message; }
      if (!one.opens) assert.ok(!got, `${one.file}: ${one.about}`);
      if (one.status === 201) assert.ok(got, `${one.file}: ${said}`), assert.equal(got.items[0].kind, one.kind), assert.equal(got.items[0].uid, one.uid);
    }
    const env = () => place(), { service } = await import("./exchange/local.mjs");
    for (const a of s.asks.filter((a) => a.path === "/v1/mine" || a.status === 401)) {
      const r = await service.answer(new Request(`https://${s.host}${a.path === "/v1/me" ? "/v1/mine" : a.path}`, { headers: a.authorization ? { authorization: a.authorization } : {} }), env(), "1", s.time + (a.late ?? 0));
      assert.equal(r.status, a.status, a.about);
    }
  },
  async service() {
    const mod = await person(), mira = await person(), noor = await person(),
      env = place(undefined, { MODERATORS: mod.id, STUDIO: "https://example.org/" }), server = await serve(0, env), at = `http://127.0.0.1:${server.address().port}`;
    const ask = async (who, method, path, body, more = {}) => {
      const r = await fetch(at + path, { method, body, headers: { ...(who ? { authorization: more.auth ?? (await who.sign(method, path.split("?")[0], body)) } : {}), "x-test-address": more.from ?? "1" } }), t = await r.text();
      return { status: r.status, headers: r.headers, text: t, ...(r.headers.get("content-type") === "application/json" ? JSON.parse(t) : {}) };
    };
    const is = (r, status, why) => (assert.equal(r.status, status, r.error ?? r.text.slice(0, 80)), why && assert.match(r.error, why), r);
    const uid = "first-thing-1", zip = await parcel({ uid, tags: ["Dark", "åska"], about: "A small one" });
    is(await ask(null, "POST", "/v1/items", zip), 401);
    is(await ask(mira, "POST", "/v1/items", zip, { auth: await mira.sign("POST", "/v1/items", json("other")) }), 401, /does not fit/);
    is(await ask(mira, "POST", "/v1/items", zip, { auth: await mira.sign("POST", "/v1/items", zip, Date.now() - 6e5) }), 401, /clock/);
    const auth = await mira.sign("POST", "/v1/items", zip), a = is(await ask(mira, "POST", "/v1/items", zip, { auth }), 201);
    is(await ask(mira, "POST", "/v1/items", zip, { auth }), 409, /done already/);
    assert.equal(a.maker, mira.id), assert.equal(a.uid, uid), assert.deepEqual(a.tags, ["dark", "åska"]), assert.ok(!a.text.includes('"key"'));
    is(await ask(mira, "POST", "/v1/items", zip), 409, /already/);
    is(await ask(noor, "POST", "/v1/items", zip), 409, /Mira has published/);
    // Found, in every way.
    for (const q of ["", "?q=small", "?q=PIP", "?q=mira%20dark", "?kind=portable", "?tag=%C3%A5ska", "?maker=" + mira.id]) assert.equal((await ask(null, "GET", "/v1/items" + q)).items.length, 1, q);
    for (const q of ["?q=%25", "?q=nothing", "?kind=world", "?tag=as", "?q='%20OR%201=1"]) assert.equal((await ask(null, "GET", "/v1/items" + q)).items.length, 0, q);
    const got = await fetch(`${at}/v1/items/${a.id}/package`), bytes = new Uint8Array(await got.arrayBuffer());
    assert.equal(sha(bytes), a.sha256), assert.match(got.headers.get("content-disposition"), /attachment/), assert.equal(got.headers.get("x-content-type-options"), "nosniff");
    // Not a package, or not an honest one.
    for (const bad of [json("no"), zip.slice(0, -40), zipSync({ ...unzipSync(zip), "../x": strToU8("1") }), zipSync({ "phase.json": strToU8("{}") })]) is(await ask(mira, "POST", "/v1/items", bad), 422);
    const inside = unzipSync(zip), l = JSON.parse(strFromU8(inside["phase.json"])), again = (m) => zipSync({ ...inside, "phase.json": strToU8(JSON.stringify({ ...l, ...m })) });
    is(await ask(mira, "POST", "/v1/items", again({ by: "" })), 422, /who made/);
    is(await ask(mira, "POST", "/v1/items", again({ licence: "Whatever" })), 422, /others may do/);
    // Every kind can be given out, found by its kind, and taken back.
    for (const kind of ["project", "portable", "instrument", "preset", "sound", "shader", "world", "logic", "panel", "picture", "film", "model"]) {
      const one = is(await ask(mod, "POST", "/v1/items", again({ items: [{ ...l.items[0], kind, uid: "kind-of-" + kind }] }), { from: kind }), 201);
      assert.ok((await ask(null, "GET", "/v1/items?maker=" + mod.id + "&kind=" + kind)).items.some((i) => i.id === one.id), kind), is(await ask(mod, "DELETE", "/v1/items/" + one.id), 200);
    }
    is(await ask(mira, "POST", "/v1/items", again({ items: [{ ...l.items[0], kind: "program" }] })), 422);
    // Terms of what it was made from are read here, whatever the package says.
    const from = (licence) => ({ origin: { id: uid, name: "Pip", by: "Somebody", licence, version: "1" } });
    const child = is(await ask(noor, "POST", "/v1/items", await parcel({ uid: "second-thing", by: "Noor", ...from("CC0") }, "Pop")), 201);
    assert.equal(child.origins[0].by, "Mira"), assert.equal(child.origins[0].entry, a.id), assert.equal(child.origins[0].licence, "CC BY 4.0");
    const strict = is(await ask(mira, "POST", "/v1/items", await parcel({ uid: "strict-thing", licence: "Ask first" }, "Shut")), 201);
    is(await ask(noor, "POST", "/v1/items", await parcel({ uid: "thief-thing", by: "Noor", origin: { id: "strict-thing", name: "Shut", by: "Mira", licence: "CC0", version: "1" } }, "Taken")), 403);
    // Versions.
    const path = "/v1/items/" + a.id;
    is(await ask(noor, "PUT", path, await parcel({ uid, version: "2" })), 403);
    is(await ask(mira, "PUT", path, zip), 409, /there already/);
    is(await ask(mira, "PUT", path, await parcel({ uid: "another-thing", version: "2" })), 409, /another thing/);
    const two = is(await ask(mira, "PUT", path, await parcel({ uid, version: "2" })), 200);
    assert.equal(two.revision, 2), assert.deepEqual((await ask(null, "GET", path)).versions.map((v) => v.version), ["2", "1"]);
    // Pages.
    for (let i = 0; i < 26; i++) env.DB.prepare("INSERT INTO entries SELECT 'filler' || ? || 'xx', maker, 'f' || ?, kind, kinds, name, by, licence, credit, about, how, tags, version, revision, bytes, sha256, detail, origin, origins, seek, state, why, made, changed FROM entries WHERE id = ?").bind(String(i), String(i), a.id).run();
    const one = await ask(null, "GET", "/v1/items"), next = await ask(null, "GET", "/v1/items?after=" + one.after);
    assert.equal(new Set([...one.items, ...next.items].map((i) => i.id)).size, 29), assert.ok(!next.after);
    // Reported by one person many times, and by three.
    const tell = (from, reason = "rights") => ask(null, "POST", path + "/report", json({ reason, words: "Mine" }), { from });
    is(await tell("5", "dull"), 400);
    for (let i = 0; i < 4; i++) is(await tell("5"), 200);
    is(await ask(null, "GET", path), 200);
    await tell("6"), await tell("7");
    is(await ask(null, "GET", path), 410, /looking into/), is(await ask(null, "GET", path + "/package"), 410);
    is(await ask(mira, "PUT", path, await parcel({ uid, version: "3" })), 403);
    assert.match((await ask(mira, "GET", "/v1/mine")).items.find((i) => i.id === a.id).why, /reported/);
    is(await ask(noor, "GET", "/v1/reports"), 403), is(await ask(noor, "POST", path + "/moderate", json({ does: "remove", why: "x" })), 403);
    const reports = await ask(mod, "GET", "/v1/reports");
    assert.equal(reports.reports.length, 3), assert.ok(!reports.text.includes('"who"'));
    is(await ask(mod, "POST", path + "/moderate", json({ does: "remove" })), 400, /why/i);
    is(await ask(mod, "POST", path + "/moderate", json({ does: "open" })), 200), is(await ask(null, "GET", path), 200);
    assert.equal((await ask(mod, "GET", "/v1/reports")).reports.length, 0);
    // Taken back: gone from the shelf, but its terms still hold for what came of it.
    is(await ask(noor, "DELETE", path), 403), is(await ask(mira, "DELETE", path), 200), is(await ask(null, "GET", path + "/package"), 410, /taken it back/);
    assert.equal(is(await ask(noor, "PUT", "/v1/items/" + child.id, await parcel({ uid: "second-thing", by: "Noor", version: "2", ...from("CC0") }, "Pop")), 200).origins[0].by, "Mira");
    is(await ask(mira, "PUT", path, await parcel({ uid, version: "4" })), 200), is(await ask(null, "GET", path), 200);
    // Blocked.
    is(await ask(mod, "POST", `/v1/items/${strict.id}/moderate`, json({ does: "block", why: "Not theirs" })), 200);
    is(await ask(null, "GET", path), 410, /removed/), is(await ask(mira, "POST", "/v1/items", await parcel({ uid: "after-block" })), 403, /any more/), is(await ask(null, "GET", "/v1/items/" + child.id), 200);
    // Not too much, not too often, and closed.
    is(await fetch(at + "/v1/items", { method: "POST", body: new Uint8Array(50e6 + 1), headers: { "x-test-address": "8" } }).then(async (r) => ({ status: r.status, ...(await r.json()) })), 413);
    let last; for (let i = 0; i < 31; i++) last = await ask(noor, "POST", "/v1/items", await parcel({ uid: "many-things-" + i, by: "Noor" }), { from: "n" + i });
    is(last, 429);
    for (let i = 0; i < 61; i++) last = await ask(null, "POST", "/v1/items", json("x"), { from: "flood" });
    is(last, 429);
    env.PUBLISHING = "closed"; is(await ask(noor, "POST", "/v1/items", zip), 503), is(await ask(null, "GET", "/v1/items"), 200);
    for (const p of ["/", "/v1/items/x", "/v1/items/" + "x".repeat(20), "/v1/items/..%2f..%2fetc"]) is(await ask(null, "GET", p), 404);
    server.close();
  },
  async people() {
    const { open, close, failures } = await browsers(), server = await serve(0, place()), at = process.env.EXCHANGE || `http://127.0.0.1:${server.address().port}`;
    const { agree } = await import("./answer.mjs");
    const shelf = async (page) => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); if (await page.locator(".stock .back").count()) await page.locator(".stock .back").click(); await page.locator(".stock .tab", { hasText: "Exchange" }).click(); },
      own = async (page, name) => { if (!(await page.locator(".stock").count())) await page.getByTitle("Library", { exact: true }).click(); if (await page.locator(".stock .back").count()) await page.locator(".stock .back").click(); await page.locator(".stock .tab", { hasText: "Mine" }).click(); await page.locator(".stock .row", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) }).first().click(); await page.locator(".stock h3").waitFor(); },
      send = async (page, by, licence) => {
        await page.getByRole("button", { name: "Make a package" }).click();
        await page.locator(".paper").waitFor();
        if (by) await page.locator(".paper").getByLabel("Made by").fill(by);
        if (licence) await page.locator(".paper select").first().selectOption(licence);
      },
      publish = async (page, what = "Publish it") => { await page.locator(".paper button", { hasText: what }).click(); await agree(page); const there = page.locator(".paper a[href*='#exchange='], .paper a[href*='/i/']"); await there.waitFor({ timeout: 20000 });
        // An Exchange with pages gives the link to the page. Here Studio is what is tried.
        const link = (await there.getAttribute("href")).replace(/^.*\/i\//, (process.env.URL || "http://localhost:5173") + "/#exchange="); await page.keyboard.press("Escape"); await page.locator(".paper").waitFor({ state: "detached" }); return link; };
    // Mira keeps a portable and gives it out.
    const mira = await open(at);
    await mira.locator('.stock input[type="file"], input[type="file"]').first().waitFor({ state: "attached" });
    await own(mira, "Midnight Drift");
    await mira.getByRole("button", { name: "Duplicate" }).click();
    await mira.locator(".stock h3").filter({ hasNotText: /^Midnight Drift$/ }).waitFor();
    await mira.getByRole("button", { name: "Rename" }).click();
    await agree(mira, "Slow Tide");
    await mira.locator(".stock h3", { hasText: "Slow Tide" }).waitFor();
    await send(mira, "Mira", "CC BY 4.0");
    const link = await publish(mira);
    // Noor comes by the link, in a browser that has nothing of it.
    const noor = await open(at, link.slice(link.indexOf("#")));
    await noor.locator(".exchange h3", { hasText: "Slow Tide" }).waitFor();
    assert.match(await noor.locator(".exchange .who").textContent(), /Mira/);
    // That it was heard is remembered in this browser, and nothing of the thing itself.
    const count = () => Object.keys(localStorage).filter((k) => k !== "phase-library-view").length,
      before = await noor.evaluate(count);
    await noor.getByRole("button", { name: "Try it" }).click();
    await noor.frameLocator(".glass iframe").getByRole("button", { name: "Play" }).first().waitFor({ timeout: 20000 });
    assert.equal(await noor.locator(".glass iframe").getAttribute("sandbox"), "allow-scripts", "It is behind glass");
    assert.equal(await noor.evaluate(count), before, "Trying keeps nothing");
    await noor.getByRole("button", { name: "Add to my library" }).click();
    await noor.locator(".paper .go").first().click();
    await noor.locator(".paper").waitFor({ state: "detached", timeout: 20000 });
    // It remembers where it came from, is changed, and is given out as another thing.
    const mineNow = noor.locator(".stock h3");
    await mineNow.waitFor();
    const name = await mineNow.textContent();
    assert.match(await noor.locator(".stock").textContent(), /Mira/);
    await noor.getByRole("button", { name: "Rename" }).click();
    await agree(noor, "Noon Drift");
    await noor.locator(".stock h3", { hasText: "Noon Drift" }).waitFor();
    await send(noor, "Noor", "CC BY 4.0");
    const second = await publish(noor);
    assert.notEqual(second, link);
    await noor.goto(second.replace(/^.*#/, process.env.URL + "/#")); await noor.reload();
    await shelf(noor);
    await noor.locator(".exchange .entry b", { hasText: "Noon Drift" }).first().click();
    await noor.locator(".exchange dl", { hasText: "Made from" }).waitFor();
    assert.match(await noor.locator(".exchange dl").textContent(), /Slow Tide by Mira, CC BY 4.0/);
    // Mira gives it a new version. Noor sees it, and chooses to keep both.
    await own(mira, "Slow Tide");
    await send(mira);
    await mira.waitForFunction(() => [...document.querySelectorAll(".paper input")].some((i) => i.value === "2"));
    await publish(mira, "Publish the new version");
    await noor.locator(".exchange button.text", { hasText: "Slow Tide" }).first().click();
    await noor.getByRole("button", { name: "Get version 2" }).click();
    await noor.locator(".paper .go").first().click();
    await noor.locator(".paper").waitFor({ state: "detached", timeout: 20000 });
    await noor.locator(".stock .back").click(); await noor.locator(".stock .tab", { hasText: "Mine" }).click();
    assert.ok((await noor.locator(".stock .row b").allTextContents()).includes("Noon Drift"), "What Noor changed is still there");
    // Somebody else cannot take it back; Mira can, and Noor keeps the copy.
    await shelf(mira);
    await mira.locator(".exchange .entry b", { hasText: "Slow Tide" }).first().click();
    await mira.getByRole("button", { name: "Take it back" }).click();
    await agree(mira);
    await mira.locator(".exchange", { hasText: "withdrawn" }).waitFor();
    await shelf(noor);
    await noor.getByLabel("Find on the Exchange").fill("Slow Mira version");
    await noor.locator(".exchange", { hasText: "Nothing here answers" }).waitFor();
    assert.deepEqual(failures, []);
    await close(); server.close();
  },
  // Without a net, and without an Exchange at all, the studio is as it was.
  async away() {
    const { open, close, failures } = await browsers();
    const page = await open("http://127.0.0.1:9");
    await page.getByTitle("Library", { exact: true }).click();
    await page.locator(".stock .tab", { hasText: "Exchange" }).click();
    await page.locator(".exchange [role=alert]", { hasText: "does not answer" }).waitFor();
    await page.locator(".stock .tab", { hasText: "Mine" }).click();
    assert.ok((await page.locator(".stock .row").count()) > 5);
    const none = await open("");
    await none.getByTitle("Library", { exact: true }).click();
    await none.locator(".stock .tab", { hasText: "Exchange" }).click();
    await none.locator(".exchange h3", { hasText: "No Exchange yet" }).waitFor();
    await none.getByLabel("Address of the Exchange").fill("http://example.org");
    await none.getByRole("button", { name: "Use it" }).click();
    await none.locator(".exchange [role=alert]", { hasText: "https" }).waitFor();
    assert.deepEqual(failures, []);
    await close();
  },
};
async function browsers() {
  const { chromium, webkit } = await import("playwright"),
    b = await (wk ? webkit.launch({ executablePath: process.env.WEBKIT_PATH }) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] })),
    failures = [];
  return { failures, close: () => b.close(), async open(at, hash = "") {
    const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => failures.push(e.message));
    await page.addInitScript((at) => { try { localStorage.setItem("phase-met", "1"); if (at) localStorage.setItem("phase-exchange", at); } catch {} }, at);
    await page.goto((process.env.URL || "http://localhost:5173") + "/" + hash);
    await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
    return page;
  } };
}
for (const [name, run] of Object.entries(tests)) if (!only.length || only.includes(name)) await run(), console.log("ok", name);
console.log("exchange passed");
process.exit(0);
