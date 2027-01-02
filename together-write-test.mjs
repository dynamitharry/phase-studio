// Writing in the song from a telephone: what can be said, what is on trial, and then the whole way with a browser.
// node together-write-test.mjs [model] [phrases] [bass] [slots] [copies] [fills] [history] [shown] [sections] [once] [mapping] [trial] [sides] [doors] [roles] [voice] [panel] [onset] [--webkit]
import assert from "node:assert/strict";
import { build } from "esbuild";
import { hum } from "./hum-sound.mjs";
import { by, failures, finish, gathered, pause, until } from "./together/people.mjs";
import { chromium, webkit } from "playwright";
import { bjorklund } from "@strudel/pattern/euclid.mjs";
const bundle = async (contents) => { const made = await build({ stdin: { contents, resolveDir: ".", loader: "ts" }, bundle: true, write: false, format: "esm", platform: "node", packages: "external", define: { "import.meta.env": "{}" } }); return import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64")); };
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--"));

// --- what is asked of a page ---------------------------------------------------------------
const SONG = "Night Drive Home", PASS = "Pass It On";
/** The song as it is saved, with nothing of what is on trial. */
const saved = (h) => h.evaluate(() => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-v1"); q.onsuccess = () => { const s = q.result; r.result.close(); ok(JSON.parse(JSON.stringify(s.list.find((k) => k.id === s.id).patch))); }; }; }));
/** What is patched, without the code that is made from it. */
const bare = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v !== "string"));
const node = (p, type) => p.nodes.find((n) => n.type === type);
/** Take a part, and go to one of the views it has. */
async function takes(p, name, view) {
  await p.locator(".part", { has: p.locator("b", { hasText: new RegExp("^" + name + "$") }) }).click();
  if (view) await p.getByRole("tab", { name: view }).click();
}
/** The notes on a telephone, from left to right: step and height. */
const notes = (p) => p.locator(".roll .note").evaluateAll((all) => all.filter((e) => e.parentElement).map((e) => { const g = e.parentElement.getBoundingClientRect(), b = e.getBoundingClientRect(), cols = +getComputedStyle(e.parentElement).getPropertyValue("--cols"), rows = +getComputedStyle(e.parentElement).getPropertyValue("--rows"); return [Math.round(((b.x - g.x) / g.width) * cols), rows - 1 - Math.round(((b.y - g.y) / g.height) * rows), Math.round((b.width / g.width) * cols)]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
async function spot(p, at, up, part = 0.3) {
  const g = await p.locator(".roll .grid").boundingBox(), [cols, rows] = await p.locator(".roll .grid").evaluate((e) => ["--cols", "--rows"].map((k) => +getComputedStyle(e).getPropertyValue(k)));
  return [g.x + ((at + part) / cols) * g.width, g.y + ((rows - 1 - up + 0.5) / rows) * g.height];
}
async function drag(p, from, to) { await p.mouse.move(...from), await p.mouse.down(); if (to) await p.mouse.move(...to, { steps: 6 }); await p.mouse.up(); }
const same = async (read, want, what) => { let got; await until(async () => JSON.stringify((got = await read())) === JSON.stringify(want), what, 8000).catch((e) => { throw new Error(`${e.message}\n got ${JSON.stringify(got)}\nwant ${JSON.stringify(want)}`); }); };
/** What the module in the patch has, from its own editor: [step, degree]. */
const inPatch = (h) => h.locator('aside[aria-label="Instrument details"] button.on[aria-label*=" degree "]').evaluateAll((all) => all.map((e) => e.getAttribute("aria-label").match(/\d+/g).map(Number)).map(([a, b]) => [a - 1, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
const editor = async (h, type) => { await h.locator(`[data-module="${type}"] .detail`).first().evaluate((e) => e.click()), await h.getByLabel("Instrument details").waitFor(); };
const play = async (h) => { await h.locator('.play[title="Play"]').click(), await h.locator('.play[title="Pause"]').waitFor(); };
const sayYes = async (h, name) => { await h.getByRole("dialog").getByRole("button", { name, exact: true }).click(); };

/** The line of a telephone, to say something that its page would not. */
const spoken = async (p) => (m) => p.evaluate((m) => window.say(m), m);
const chosenIn = (p) => p.evaluate(() => window.taken);

by(chromium, webkit, wk);
const parts = {
  async model() {
    const m = await bundle('export * from "./src/lib/together/score"; export * from "./src/lib/together/jam"; export * from "./src/lib/together/wire"; export * from "./src/lib/together/vary";');
    // Only what fits is let through, whatever somebody sends.
    for (const bad of [null, [], ["notes", 64, 1], ["notes", -1, 1], ["notes", 0.5, 1], ["notes", 0, "x"], ["notes", 0, NaN], ["__proto__", -1, 1], ["constructor", 0, 1], ["bars", -1, 3], ["length", 0, 8], ["notes", 0, 1, 2]]) assert.equal(m.allowed("steps", bad), undefined, JSON.stringify(bad));
    assert.equal(m.allowed("kept", ["notes", "0.5|x", [1, 1]]), undefined), assert.equal(m.allowed("pads", ["kit.hits", "0|16|0", [1, 1]]), undefined), assert.equal(m.allowed("pads", ["kit.pads.*.sound", 0, "own_x"]), undefined, "nobody chooses a sound by its name"), assert.equal(m.allowed("code", ["code", -1, "alert(1)"]), undefined);
    assert.deepEqual(m.allowed("steps", ["notes", 3, 99]), ["notes", 3, 12]), assert.deepEqual(m.allowed("steps", ["notes", 3, null]), ["notes", 3, null]);
    for (const bad of [{ do: [0, "a", "b", 1, []] }, { do: [1, "a", "b", 1, Array(701).fill(0)] }, { slot: [1, "a", "E", "go"] }, { act: [1, "a", "sell", "", 0.3] }, { curve: [1, "a", 0, [1], 1] }, { note: ["a", "x", 200.5, 1] }, { hi: { v: 2, me: "../../x" } }]) assert.equal(m.wished(bad), undefined, JSON.stringify(bad).slice(0, 50));
    const fill = (n, v) => Array(n).fill(v), steps = { length: 8, bars: 1, beat: 0, swing: 0, register: 0, notes: [0, null, null, 2, 4, null, null, 1], holds: fill(8, 0), force: fill(8, 1), poly: fill(64, 0), chance: fill(64, 1), gate: fill(64, 1), roll: fill(64, 1), shift: fill(64, 0), slide: fill(64, 0) };
    const d = m.told("steps", steps), at = (v) => m.tones("steps", v).map((t) => [t.at, t.up, t.long]);
    assert.deepEqual(at(d), [[0, 0, 1], [3, 2, 1], [4, 4, 1], [7, 1, 1]]);
    const long = m.heard(d, m.laid(d, 1, 5, 2));
    assert.deepEqual(at(long), [[0, 0, 1], [1, 5, 2], [3, 2, 1], [4, 4, 1], [7, 1, 1]]), assert.deepEqual(at(m.heard(long, m.lasts(long, 1, 1)))[1], [1, 5, 1]), assert.deepEqual(at(m.heard(long, m.lifted(long, 1))), at(d));
    // There and back is the same module, and what was not touched is the same object.
    const w = m.written("steps", steps, m.laid(d, 1, 5, 2));
    assert.deepEqual(m.told("steps", w), long), assert.equal(w.gate, steps.gate);
    const kit = { kit: { bars: 1, swing: 0, hits: [{ at: 0, pad: 1, force: 1, long: 1, up: 0 }], pads: Array.from({ length: 16 }, () => ({ sound: "a", from: 0, to: 1, tune: 0, level: 0.8, pan: 0.5, tone: 0, fade: 0 })) } };
    const k2 = m.written("pads", kit, [["kit.hits", "4|2|0", [0.5, 1]], ["kit.pads.*.tune", 3, 5]]);
    assert.equal(k2.kit.hits.length, 2), assert.equal(k2.kit.pads[3].tune, 5), assert.equal(k2.kit.pads[2], kit.kit.pads[2]), assert.equal(kit.kit.pads[3].tune, 0);
    // On trial. The one who has the song changes another step, and then the same one.
    const node = { id: "n", type: "steps", x: 0, y: 0, values: steps }, p = { nodes: [node], cables: [], channels: {} };
    let j = m.marked(m.nothing(), node, "bass", [["notes", 1, 5], ["notes", 0, 3]]), q = m.wrote(p, "n", [["notes", 1, 5], ["notes", 0, 3]]);
    assert.deepEqual(m.clean(q, j).nodes[0].values, steps, "without them it is as it was");
    q = m.wrote(q, "n", [["notes", 5, 9]]), assert.deepEqual(m.clean(q, j).nodes[0].values.notes, [0, null, null, 2, 4, 9, null, 1], "and what its owner did is still there");
    q = m.wrote(q, "n", [["notes", 0, 7]]), assert.equal(m.clean(q, j).nodes[0].values.notes[0], 7, "the owner has the last word");
    j = m.marked(j, q.nodes[0], "drums", [["force", 2, 0.5]]), q = m.wrote(q, "n", [["force", 2, 0.5]]);
    assert.equal(m.clean(q, j, "bass").nodes[0].values.force[2], 0.5, "one part goes back and the other stays"), assert.deepEqual(m.partsIn(m.without(j, "bass")), ["drums"]);
    // One that is written twice in one go has still the same place to go back to.
    const two = m.marked(m.marked(m.nothing(), node, "bass", [["notes", 1, null], ["notes", 1, 4], ["notes", 0, 4]]), m.wrote(p, "n", [["notes", 1, 4], ["notes", 0, 4]]).nodes[0], "bass", [["notes", 0, null], ["notes", 0, 2]]);
    assert.deepEqual(two.marks.n.find((k) => k.key === "notes" && k.at === 0).base, 0);
    const back = m.marked(j, q.nodes[0], "drums", [["force", 2, 1]]);
    assert.ok(!m.partsIn(back).includes("drums"), "as it was is nothing to keep");
    const e = { by: "x", node: { id: "l", type: "lfo", x: 0, y: 0, values: {} }, cables: [{ from: "l", to: "n", port: "gate" }], cut: [] };
    assert.deepEqual(m.unplugged(m.plugged(p, e), e), p);
    for (const [a, b, r] of [[3, 8, 0], [5, 8, 2], [7, 16, 3], [5, 13, 0], [1, 4, 1], [4, 4, 0], [11, 24, 5], [9, 20, 7]]) { const all = bjorklund(a, b).map(Boolean); assert.deepEqual(m.ring(a, b, r), all.map((_, i) => all[(i - r + b) % b]), `${a} in ${b}`); }
    // A little different, and never more than that.
    for (let i = 0; i < 200; i++) { const v = m.heard(d, m.varied("steps", d, 0.3)); assert.ok(v.notes.every((n) => n === null || (n >= 0 && n <= 12))), assert.ok(m.varied("steps", d, 0.3).length < 5); }
    assert.equal(m.tones("steps", m.heard(d, m.emptied("steps", d))).length, 0);
    assert.equal(m.longest("steps", { ...d, length: 12, beat: 16 }), 0.75);
  },
  async phrases() {
    const m = await bundle('export * from "./src/lib/patch/phrases"; export * from "./src/lib/together/jam"; export {compile} from "./src/lib/patch/compile"; export {build} from "./src/lib/patch/examples"; export {cleaned,doubled,reformed} from "./src/lib/patch/graph";');
    const make = () => m.build(["F", "minor"], { k: ["drums", {}], a: ["steps", { length: 4, bars: 1, notes: [0, 2, 4, 6] }], s: ["synth", {}], e: ["euclid", {}], c: ["chords", {}], r: ["arp", {}], w: ["synth", {}], p: ["pads", {}] }, ["k > mixer", "a > s > mixer", "e > s.rhythm", "c > r > w > mixer", "p > mixer"], [{ name: "Verse", length: 4 }, { name: "Chorus", length: 2 }, { name: "Verse", length: 4 }]),
      p = make(), plain = m.compile(p).code, each = (q, f) => ({ ...q, nodes: q.nodes.map((n) => (m.phrasable(n.type) ? f(n) : n)) });
    // One that no section has, or that is the only one there is, writes what was always written.
    assert.equal(m.compile(each(p, (n) => m.writeIn(n, [["@B", -1, m.picked(n.type, n.values)]]))).code, plain);
    const all = each(p, (n) => m.writeIn(n, [["@B", -1, m.picked(n.type, n.values)], ["@of", 1, "B"]])), code = m.compile(all).code;
    assert.equal(all.nodes.filter((n) => n.phrases).length, 6), assert.ok(code.split('mask("<0@4 1@2 0@4>")').length > 6 && !/undefined|\[object/.test(code), code);
    assert.equal(m.compile(m.cleaned(JSON.parse(JSON.stringify(all)))).code, code, "through a file it is the same");
    const steps = (q) => q.nodes.find((n) => n.type === "steps"), id = steps(p).id;
    // Written in a variation, the module is left alone. Without the guest it is gone, and what the owner did stays.
    const list = [["@C", -1, m.picked("steps", steps(p).values)], ["@of", 1, "C"]], fine = [["@C/notes", 0, 7]];
    let j = m.marked(m.nothing(), steps(p), "bass", list), q = m.wrote(p, id, list);
    j = m.marked(j, steps(q), "bass", fine), q = m.wrote(q, id, fine);
    assert.equal(m.valuesIn(steps(q), 1).notes[0], 7), assert.equal(steps(q).values, steps(p).values);
    assert.deepEqual(m.clean(q, j), p, "without them it is the very same"), assert.deepEqual(m.again(m.clean(q, j), j), q, "and all of it once more");
    const owner = m.wrote(q, id, [["notes", 2, 9]]), left = m.clean(owner, j); assert.equal(steps(left).phrases, undefined), assert.equal(steps(left).values.notes[2], 9);
    // The sections move, and what belongs to them goes along.
    const two = m.doubled(q, 1); assert.deepEqual(steps(two).phrases.of, ["", "C", "C"]), assert.deepEqual(two.sections.map((s) => s.name), ["Verse", "Chorus", "Chorus", "Verse"]);
    assert.deepEqual(steps(m.reformed(q, [p.sections[1]], (k) => (k === 1 ? 0 : undefined))).phrases.of, ["C"]);
    for (const bad of [{ is: { B: 3 }, of: ["B"] }, { is: { E: {} }, of: ["E"] }, { is: 1 }, [], { is: {}, of: "B" }]) { const r = m.cleaned(JSON.parse(JSON.stringify({ ...p, nodes: p.nodes.map((n) => ({ ...n, phrases: bad })) }))); assert.ok(r.nodes.every((n) => !n.phrases), JSON.stringify(bad)); }
    const wild = m.cleaned(JSON.parse(JSON.stringify({ ...p, nodes: p.nodes.map((n) => ({ ...n, phrases: { is: { B: { notes: ["x"], code: "alert(1)", bars: 99 } }, of: ["B", "x"] } })) })));
    assert.ok(!JSON.stringify(wild).includes("alert"), "nothing else comes along"), m.compile(wild);
  },
  async bass() {
    const t = await gathered({ example: SONG }), h = t.host;
    await editor(h, "steps");
    const before = await saved(h), mira = await t.guest("Mira");
    await takes(mira, "Bass");
    assert.equal(await mira.getByRole("tab", { name: "Sequence" }).getAttribute("aria-selected"), "true", "what is there comes first");
    const was = [[0, 0, 1], [1, 5, 1], [2, 2, 1], [3, 6, 1]];
    await same(() => notes(mira), was, "the notes of the song");
    // Longer, so that there are rests to write in. It lands in the module that was there.
    await mira.locator("summary", { hasText: "Length" }).click();
    for (let i = 0; i < 4; i++) await mira.getByRole("button", { name: "More steps" }).click();
    await until(async () => (await mira.locator(".roll .col").count()) === 8, "eight steps");
    const now = async () => (await notes(mira)).map(([a, b]) => [a, b]), first = await now();
    await same(() => inPatch(h), first, "the same in the patch");
    // Clear, and then one of each gesture.
    await mira.getByRole("button", { name: "Clear" }).click(), await same(() => notes(mira), [], "nothing is left"), await same(() => inPatch(h), [], "nor in the patch");
    await drag(mira, await spot(mira, 1, 4)), await same(() => notes(mira), [[1, 4, 1]], "a tap writes");
    await drag(mira, await spot(mira, 1, 4), await spot(mira, 1, 7)), await same(() => notes(mira), [[1, 7, 1]], "up is higher");
    await drag(mira, await spot(mira, 1, 7), await spot(mira, 3, 7)), await same(() => notes(mira), [[3, 7, 1]], "and sideways later");
    await drag(mira, await spot(mira, 3, 7, 0.95), await spot(mira, 5, 7, 0.1)), await same(() => notes(mira), [[3, 7, 2]], "its end makes it longer");
    await same(() => inPatch(h), [[3, 7]], "and that is what the patch has");
    for (let i = 0; i < 5; i++) await mira.getByRole("button", { name: "Undo" }).click();
    await same(now, first, "every one of them can be taken back"), await same(() => inPatch(h), first, "in the patch too");
    for (let i = 0; i < 5; i++) await mira.getByRole("button", { name: "Redo" }).click();
    await same(() => notes(mira), [[3, 7, 2]], "and done again");
    await mira.getByRole("button", { name: "Slide" }).click(), await until(async () => (await mira.locator(".note.glides").count()) === 1, "and slides"), await mira.getByRole("button", { name: "Undo" }).click(), await until(async () => !(await mira.locator(".note.glides").count()), "or not");
    // The one who has the song writes, and it is seen at once.
    const t0 = Date.now();
    await h.getByRole("button", { name: "Step 1 degree 2", exact: true }).click(), await same(() => notes(mira), [[0, 2, 1], [3, 7, 2]], "what the other one writes");
    console.log(`   from the patch to the telephone: under ${Date.now() - t0} ms`);
    // Two notes are recorded into the loop, and taken back as one.
    await play(h), await mira.getByRole("tab", { name: "Play" }).click();
    await mira.getByRole("button", { name: "Record on top" }).click(), await mira.getByText("What you press goes into the song").waitFor();
    for (const n of [1, 4]) { const b = await mira.locator(`[data-pad="${n}"]`).boundingBox(); await mira.mouse.move(b.x + 20, b.y + 20), await mira.mouse.down(), await pause(220), await mira.mouse.up(), await pause(2400); }
    await mira.getByRole("button", { name: "Stop", exact: true }).click(), await mira.getByRole("tab", { name: "Sequence" }).click();
    await until(async () => (await notes(mira)).length >= 3, "what was played is written down");
    assert.ok((await mira.locator(".roll .col.now").count()) === 1, "the place in the song is seen");
    await mira.getByRole("button", { name: "Undo" }).click(), await same(() => notes(mira), [[0, 2, 1], [3, 7, 2]], "and is gone with one press");
    assert.ok((await t.loudest(1500)) > -45, "the song is heard");
    // Nothing of it is saved before it is kept, other than what its owner wrote.
    await pause(900);
    const between = await saved(h), steps = node(between, "steps").values, old = node(before, "steps").values;
    assert.equal(steps.length, old.length, "the song is as long as it was"), assert.equal(steps.notes[0], 2, "the owner's own step is saved"), assert.deepEqual(steps.notes.slice(1, 4), old.notes.slice(1, 4)), assert.deepEqual(between.cables, before.cables, "and nothing is connected otherwise");
    await t.done();
  },
  async slots() {
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira");
    await takes(mira, "Bass"), await editor(h, "steps");
    const a = await notes(mira);
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor();
    await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 9));
    const b = [[0, 0, 1], [1, 9, 1], [2, 2, 1], [3, 6, 1]];
    await same(() => notes(mira), b, "B is another one"), await same(() => inPatch(h), a.map(([x, y]) => [x, y]), "and nobody hears it yet");
    await mira.getByRole("button", { name: "Undo" }).click(), await same(() => notes(mira), a, "it has an undo of its own"), await mira.getByRole("button", { name: "Redo" }).click(), await same(() => notes(mira), b, "and back");
    // A phrase of eight bars is long to wait for. Two bars is enough to see it begin where it says.
    await mira.getByRole("button", { name: "Back to A" }).click(), await play(h);
    await h.evaluate(() => (window.told = []));
    const from = Date.now();
    await mira.getByRole("button", { name: "Look at B" }).click(), await mira.getByRole("button", { name: "Play B next time round" }).click();
    const wait = mira.getByText(/B begins in/);
    await mira.getByText(/B begins in \d/).waitFor(), assert.deepEqual(await inPatch(h), a.map(([x, y]) => [x, y]), "A plays until then");
    const said = parseFloat((await wait.textContent()).match(/[\d.]+/)[0]), left = said * (240 / 92);
    console.log(`   B begins in ${said} bars, which is ${left.toFixed(1)} s`);
    assert.ok(said > 0 && said <= 8.3);
    await until(async () => !(await wait.count()), "B begins", left * 1000 + 4000);
    const took = (Date.now() - from) / 1000;
    assert.ok(Math.abs(took - left) < 1.6, `it began when it said: ${took.toFixed(1)} and ${left.toFixed(1)}`);
    await same(() => inPatch(h), b.map(([x, y]) => [x, y]), "B is what plays"), assert.ok(await mira.getByRole("button", { name: "B, plays now" }).count());
    // A fill for a bar, and then it is as it was.
    await mira.getByRole("button", { name: "Fill" }).click(), await mira.getByRole("button", { name: "Filling" }).waitFor();
    await mira.getByRole("button", { name: "Fill", exact: true }).waitFor({ timeout: 9000 }), await same(() => inPatch(h), b.map(([x, y]) => [x, y]), "the fill is over");
    await t.done();
  },
  async copies() {
    // What is looked at is what is copied, also when something else plays.
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira");
    await takes(mira, "Bass"), await editor(h, "steps");
    const a = await notes(mira), flat = a.map(([x, y]) => [x, y]);
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor();
    await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 9));
    const b = [[0, 0, 1], [1, 9, 1], [2, 2, 1], [3, 6, 1]];
    await same(() => notes(mira), b, "B is another one");
    await mira.getByRole("button", { name: "Copy B to C" }).click(), await mira.getByText("This is C").waitFor();
    await same(() => notes(mira), b, "C is what B is"), await same(() => inPatch(h), flat, "and A plays all the while");
    await drag(mira, await spot(mira, 2, 2), await spot(mira, 2, 11)), await same(() => notes(mira), [[0, 0, 1], [1, 9, 1], [2, 11, 1], [3, 6, 1]], "C is changed");
    await mira.getByRole("button", { name: "Look at B" }).click(), await mira.getByText("This is B").waitFor(), await same(() => notes(mira), b, "and B is not");
    await mira.getByRole("button", { name: "Back to A" }).click(), await same(() => notes(mira), a, "nor A"), await same(() => inPatch(h), flat, "nothing was switched");
    // By hand on the line: an older page means the one that plays, and nothing is written over.
    const say = await spoken(mira), part = await chosenIn(mira);
    await say({ slot: [part, "B", "copy"] }), await mira.getByText("There is something in B already").waitFor(), await mira.getByRole("button", { name: "Look at B" }).click(), await same(() => notes(mira), b, "B is as it was");
    await mira.getByRole("button", { name: "Back to A" }).click(), await say({ slot: [part, "D", "copy"] }), await mira.getByText("This is D").waitFor(), await same(() => notes(mira), a, "an older page copies what plays");
    await t.done();
  },
  async fills() {
    // A bar that is different ends after a bar, whatever happens meanwhile.
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira"), otto = await t.guest("Otto"), before = await saved(h);
    await takes(mira, "Bass"), await editor(h, "steps");
    const a = (await inPatch(h)), filled = async () => JSON.stringify(await inPatch(h)) !== JSON.stringify(a);
    const fill = async (p = mira) => { await p.getByRole("button", { name: "Fill", exact: true }).click(), await until(filled, "the fill is heard", 9000); },
      over = (what) => same(() => inPatch(h), a, what);
    await play(h);
    // It is given to somebody else in the middle of it.
    await fill(), await t.side.locator(".lot .name", { hasText: "Bass" }).click(), await takes(otto, "Bass"), await t.side.getByLabel("Who has Bass").selectOption({ label: "Otto" });
    await otto.getByRole("button", { name: "Vary" }).waitFor(), await over("it ends though the part is somebody else's");
    // It is locked, and the song is stopped.
    await fill(otto), await t.side.locator(".lot .may label").nth(1).locator("input").uncheck(), await over("it ends though nobody may write"), await t.side.locator(".lot .may label").nth(1).locator("input").check();
    await fill(otto), await h.locator('.play[title="Pause"]').click(), await pause(900), await play(h), await over("it ends after a pause");
    await fill(otto), await h.getByTitle("Stop", { exact: true }).first().click(), await over("it ends when the song stops"), await play(h);
    // Another variation begins when it ends. What is kept of A has no fill in it.
    await otto.getByRole("button", { name: "Copy A to B" }).click(), await otto.getByText("This is B").waitFor(), await drag(otto, await spot(otto, 1, 5), await spot(otto, 1, 9)), await otto.getByRole("button", { name: "Back to A" }).click();
    await fill(otto), await (await spoken(otto))({ slot: [await chosenIn(otto), "B", "now"] });
    const b = a.map(([x, y]) => [x, x === 1 ? 9 : y]);
    await same(() => inPatch(h), b, "B is what plays, and nothing of the fill is in it"), await otto.getByRole("button", { name: "Look at A" }).click(), await same(async () => (await notes(otto)).map(([x, y]) => [x, y]), a, "nor in A"), await otto.getByRole("button", { name: "Back to B" }).click(), await pause(2800), await same(() => inPatch(h), b, "nor later");
    // Kept in the middle of a fill, and the room is closed in the middle of another.
    const want = JSON.parse(JSON.stringify(before)); node(want, "steps").values.notes[1] = 9;
    await otto.getByRole("button", { name: "Fill", exact: true }).click(), await until(async () => JSON.stringify(await inPatch(h)) !== JSON.stringify(b), "a fill again", 9000);
    await t.side.getByRole("button", { name: "Keep Bass" }).click(), await sayYes(h, "Keep"), await same(() => inPatch(h), b, "what is kept is the phrase"), await pause(900), assert.deepEqual(bare(await saved(h)), bare(want));
    assert.equal(await t.side.locator(".trial").count(), 0, "and nothing is left to decide");
    await otto.getByRole("button", { name: "Fill", exact: true }).click(), await until(async () => JSON.stringify(await inPatch(h)) !== JSON.stringify(b), "and again", 9000), await t.side.getByRole("button", { name: "Close the room" }).click(), await same(() => inPatch(h), b, "it ends with the room");
    h.on("dialog", (d) => d.accept()), await pause(900), await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" }), assert.deepEqual(bare(await saved(h)), bare(want), "the same after a reload");
    await t.done();
  },
  async history() {
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira");
    await takes(mira, "Bass"), await editor(h, "steps");
    const undo = mira.getByRole("button", { name: "Undo" }), redo = mira.getByRole("button", { name: "Redo" }), a = await notes(mira);
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor();
    await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 9)), await until(() => undo.isEnabled(), "there is something to take back"), await undo.click(), await until(() => redo.isEnabled(), "and to do again");
    await mira.getByRole("button", { name: "Clear" }).click(), await same(() => notes(mira), [], "B is empty"), await until(() => redo.isDisabled(), "what was taken back before is gone"), await undo.click(), await same(() => notes(mira), a, "one step back");
    assert.ok(await undo.isDisabled());
    // Nothing that changed nothing, and no more than sixty.
    await mira.getByRole("button", { name: "Original" }).click(), await pause(400), assert.ok(await undo.isDisabled(), "it was the original already");
    const say = await spoken(mira), part = await chosenIn(mira), id = node(await saved(h), "steps").id;
    for (let i = 0; i < 70; i++) await say({ do: [part, id, 1, [["force", 0, 0.2 + (i % 2) * 0.5]], "B"] }), await pause(20);
    await pause(400);
    let many = 0;
    while (await undo.isEnabled()) { await undo.click(), many++, await until(async () => await mira.locator('[role="status"][aria-label="Everything has arrived"]').count(), "it has arrived"); assert.ok(many < 80); }
    assert.equal(many, 60);
    // What has been locked in the patch since is not written in by an undo.
    await mira.getByRole("button", { name: "Back to A" }).click(), await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 8)), await same(async () => (await inPatch(h))[1], [1, 8], "a change");
    await h.keyboard.press("Escape"), await h.locator('[data-module="steps"] .title').first().click(), await h.getByTitle("Lock against mutation").first().click(), await mira.getByText("It is locked in the song").waitFor();
    await undo.click(), await mira.getByText("What that would change is locked now").waitFor(), await same(async () => (await notes(mira))[1], [1, 8, 1], "it stays");
    await t.done();
  },
  async shown() {
    const t = await gathered({ example: SONG }), mira = await t.guest("Mira");
    await takes(mira, "Bass"), await t.side.getByLabel("Somebody new").selectOption("ask");
    // A short while without a net is nothing. To be shown out is something else.
    await mira.evaluate(() => { window.again = true; }), await mira.reload(), await mira.getByRole("button", { name: "Come in" }).click(), await mira.getByText("What do you want to play?").waitFor(), await pause(500), assert.equal(await mira.getByText("You are at the door").count(), 0, "somebody who was here comes right in");
    await takes(mira, "Bass"), await until(async () => (await notes(mira)).length === 4, "and has the part");
    await t.side.getByRole("button", { name: "Show Mira out" }).click(), await mira.getByRole("button", { name: "Come in" }).waitFor();
    await t.side.getByText("Nobody is here yet").waitFor();
    await mira.getByRole("button", { name: "Come in" }).click(), await mira.getByText("You are at the door").waitFor(), await takes(mira, "Bass"), await pause(500), assert.equal(await mira.locator(".roll").count(), 0, "and is told nothing");
    await t.side.getByLabel("Somebody new").selectOption("shut"), await t.side.getByRole("button", { name: "Show Mira out" }).click(), await mira.getByRole("button", { name: "Come in" }).waitFor();
    await mira.getByRole("button", { name: "Come in" }).click(), await pause(2600), assert.equal(await mira.locator(".roll").count(), 0), await mira.getByRole("button", { name: "Come in" }).waitFor();
    await t.done();
  },
  async sections() {
    // What is written in one section is heard there and nowhere else, until somebody says otherwise.
    const t = await gathered({ example: PASS }), h = t.host, before = await saved(h), mira = await t.guest("Mira"), line = async () => node(await saved(h), "steps");
    await takes(mira, "Bass");
    const strip = mira.getByRole("group", { name: "Sections" }), letters = async () => (await strip.locator("small").allTextContents()).join(""), a = await notes(mira), chip = (i) => strip.getByRole("button").nth(i), say = async (want, what) => same(letters, want, what);
    await say("AAAA", "one phrase for the whole song"), await mira.getByText("What you change is heard in Verse 1.").waitFor();
    await chip(1).click(), await mira.getByText("What you change is heard in Chorus 1.").waitFor();
    await drag(mira, await spot(mira, 1, 9)), await say("ABAA", "the chorus has one of its own");
    const b = [...a, [1, 9, 1]].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    await same(() => notes(mira), b, "with the note in it"), await chip(0).click(), await same(() => notes(mira), a, "and the verse has not"), await chip(3).click(), await same(() => notes(mira), a, "nor the other chorus");
    await pause(900), assert.deepEqual(bare(await saved(h)), bare(before), "nothing is saved yet");
    // The first thing that was done and the section's own phrase are one step.
    await chip(1).click(), await mira.getByRole("button", { name: "Undo" }).click(), await say("AAAA", "taken back at once"), await same(() => notes(mira), a, "as it was");
    await mira.getByRole("button", { name: "Look at B" }).click(), await mira.getByText("No section has it").waitFor(), await mira.getByRole("button", { name: "Redo" }).click(), await say("ABAA", "and done again");
    // Every chorus, and then wherever it is.
    await chip(1).click(), await mira.getByRole("button", { name: "Every Chorus" }).click(), await mira.getByText("heard in Chorus 1 and Chorus 2.").waitFor();
    await drag(mira, await spot(mira, 2, 11)), await say("ABAB", "both choruses have it");
    await chip(0).click(), await mira.getByRole("button", { name: "Wherever A is" }).click(), await mira.getByText("heard in Verse 1 and Verse 2.").waitFor(), await drag(mira, await spot(mira, 15, 12)), await chip(2).click(), await same(async () => (await notes(mira)).at(-1), [15, 12, 1], "the other verse has it too"), await chip(1).click(), await same(async () => (await notes(mira)).length, b.length + 1, "the chorus does not");
    // One more section of its own is the last. After that there is no room, and it is said.
    await mira.getByRole("button", { name: "Only here" }).click(), await chip(3).click(), await mira.getByRole("button", { name: "Clear" }).click(), await say("ABAC", "a third"), await same(() => notes(mira), [], "and empty");
    await chip(2).click(), await mira.getByRole("button", { name: "Clear" }).click(), await say("ABDC", "a fourth");
    await chip(3).click(), await mira.getByRole("button", { name: "Original" }).click(), await say("ABDA", "back to what it was");
    // The code that is heard has both, and what is kept is there after a reload.
    await t.side.getByRole("button", { name: "Keep Bass" }).click(), await sayYes(h, "Keep"), await until(async () => !!(await line()).phrases, "it is saved");
    const kept = (await line()).phrases; assert.deepEqual(kept.of, ["", "B", "D"]), assert.deepEqual(Object.keys(kept.is).sort(), ["B", "D"]), assert.equal(kept.is.B.notes[1], 9);
    assert.match((await saved(h)).code, /mask\("<0@4 1@4 0@4 0@4>"\)/), assert.equal((await line()).values.notes[15], 12);
    h.on("dialog", (d) => d.accept()), await pause(700), await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" }), assert.deepEqual((await line()).phrases, kept, "the same after a reload");
    await h.getByTitle("Play together").click(), await h.getByRole("button", { name: "Open a room" }).click().catch(() => {}), await until(async () => (await letters().catch(() => "")) === "ABDA", "and the telephone is told of it", 20000);
    await play(h), assert.ok((await t.loudest(2500)) > -45, "it is heard");
    await t.done();
  },
  async once() {
    // C in the next chorus, and only there. The fill of somebody else is a thing of its own.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), otto = await t.guest("Otto"), bar = 240 / 118;
    await takes(mira, "Bass"), await takes(otto, "Drums", "Sequence");
    const strip = mira.getByRole("group", { name: "Sections" }), letters = async () => (await strip.locator("small").allTextContents()).join("");
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor(), await mira.getByRole("button", { name: "Clear" }).click(), await same(() => notes(mira), [], "B is empty"), await drag(mira, await spot(mira, 0, 12)), await same(() => notes(mira), [[0, 12, 1]], "with one note");
    await play(h), await mira.getByRole("button", { name: "Next Verse only" }).waitFor(), await strip.getByRole("button").nth(1).click(), await mira.getByRole("button", { name: "Look at B" }).click(), await mira.getByRole("button", { name: "Next Chorus only" }).click();
    await mira.getByText(/B in Chorus 1, once, in [\d.]+ (bars|beats)/).waitFor(), assert.equal(await letters(), "AAAA", "it waits");
    await until(async () => (await letters()) === "ABAA", "B has the chorus", bar * 5000), await mira.getByText("this time only").waitFor();
    await otto.getByRole("button", { name: "Fill", exact: true }).click(), await otto.getByRole("button", { name: "Filling" }).waitFor(), await otto.getByRole("button", { name: "Fill", exact: true }).waitFor({ timeout: 9000 });
    // The host keeps nothing of it, and the telephone goes away in the middle. The song goes on, and the verse has its own again.
    await mira.context().setOffline(true).catch(() => {}), await pause(1000), await mira.context().setOffline(false).catch(() => {});
    await until(async () => (await letters()) === "AAAA", "and after it everything is as it was", bar * 6000), await pause(900);
    assert.equal(node(await saved(h), "steps").phrases, undefined);
    await until(async () => !(await t.side.locator(".trial").count()), "and nothing is left to decide");
    await t.done();
  },
  async mapping() {
    // The one with the song arranges: a variation for a section, a copy of its own, and a section once more.
    const t = await gathered({ example: PASS }), h = t.host, mira = await t.guest("Mira"), before = await saved(h);
    await takes(mira, "Drums", "Sequence");
    const letters = async () => (await mira.getByRole("group", { name: "Sections" }).locator("small").allTextContents()).join(""), cell = mira.locator('[data-cell="2/0"]');
    await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor(), await cell.click(), await mira.getByText("No section has it").waitFor(), await until(async () => await mira.getByLabel("Everything has arrived").count(), "it has arrived");
    await t.side.locator(".arranged summary").click();
    await t.side.getByLabel("Drums in Chorus 2").selectOption("B"), await same(letters, "AAAB", "the chorus has what Mira made");
    assert.equal(await t.side.locator(".trial").count(), 0, "and it is no trial, since the one with the song did it");
    await until(async () => node(await saved(h), "drums").phrases?.of[3] === "B", "it is saved"), assert.equal(node(await saved(h), "drums").phrases.is.B.rows[2][0], 1), assert.equal(node(await saved(h), "drums").values.rows[2][0], 0);
    await t.side.getByLabel("Bass in Verse 1").selectOption("new"), await until(async () => node(await saved(h), "steps").phrases?.of[0] === "B", "one that nobody has taken can be arranged as well");
    await h.locator('[data-module="drums"] .own', { hasText: "B in Chorus" }).waitFor({ state: "attached" });
    // Twice the last chorus. Each has the same, and a change in one leaves the other alone.
    await t.side.getByRole("button", { name: "Duplicate Chorus 2" }).click(), await same(letters, "AAABB", "one more");
    await mira.getByRole("group", { name: "Sections" }).getByRole("button").nth(4).click(), await cell.click(), await same(letters, "AAABC", "it goes its own way");
    await mira.getByRole("group", { name: "Sections" }).getByRole("button").nth(3).click(), await until(async () => (await cell.getAttribute("aria-pressed")) === "true", "and the one before it has not");
    await t.side.getByRole("button", { name: "Revert Drums" }).click(), await sayYes(h, "Take it back"), await same(letters, "AAABB", "what was arranged stays");
    // Back to the original, with the undo of the patch and by hand.
    await h.locator('[data-module="drums"] .own').evaluate((e) => e.click()), await sayYes(h, "The same everywhere"), await same(letters, "AAAAA", "the same everywhere");
    await h.getByTitle(/^Undo/).first().click(), await same(letters, "AAABB", "which can be undone"), await h.getByTitle(/^Undo/).first().click(), await same(letters, "AAAB", "and so can the section");
    await t.side.getByLabel("Drums in Chorus 2").selectOption("A"), await same(letters, "AAAA", "by hand"), await t.side.getByLabel("Bass in Verse 1").selectOption("A"), await pause(900);
    assert.deepEqual(bare(await saved(h)), bare(before), "and the song is what it was");
    await t.done();
  },
  async trial() {
    const t = await gathered({ example: SONG }), h = t.host, before = await saved(h), mira = await t.guest("Mira"), otto = await t.guest("Otto");
    await takes(mira, "Bass"), await takes(otto, "Drums", "Sequence");
    await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 8));
    const cell = otto.locator('[data-cell="1/2"]');
    await cell.click(), await until(async () => (await cell.getAttribute("aria-pressed")) === "true", "a hit more");
    await t.side.getByText("On trial").waitFor(), await until(async () => (await t.side.locator(".trial").count()) === 2, "two parts are on trial");
    await pause(900), assert.deepEqual(await saved(h), before, "the saved song is what it was");
    // One goes back and the other stays.
    await t.side.getByRole("button", { name: "Revert Drums" }).click(), await sayYes(h, "Take it back");
    await until(async () => (await cell.getAttribute("aria-pressed")) === "false", "the hit is gone on the telephone");
    await same(async () => (await notes(mira))[1], [1, 8, 1], "and the bass is as Mira wrote it");
    await t.side.getByRole("button", { name: "Keep Bass" }).click(), await sayYes(h, "Keep"), await until(async () => !(await t.side.locator(".trial").count()), "nothing is left to decide");
    await until(async () => node(await saved(h), "steps").values.notes[1] === 8, "it is saved");
    const want = JSON.parse(JSON.stringify(before)); node(want, "steps").values.notes[1] = 8;
    assert.deepEqual(bare(await saved(h)), bare(want), "and that is all that is different");
    // With something on trial the page goes away. What was kept is there, and the rest can be put back.
    await drag(mira, await spot(mira, 2, 2), await spot(mira, 2, 11)), await t.side.locator(".trial").waitFor(), await pause(400);
    h.on("dialog", (d) => d.accept()), await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" });
    assert.deepEqual(bare(await saved(h)), bare(want), "kept after a reload");
    await h.getByTitle("Play together").click(), await h.getByText("From the last time").waitFor(), await h.getByRole("button", { name: "Put it back" }).click(), await h.locator(".trial").waitFor();
    await h.getByRole("button", { name: "Revert Bass" }).click(), await sayYes(h, "Take it back"), await pause(900), assert.deepEqual(bare(await saved(h)), bare(want));
    // What waits is for one song, and another one leaves it alone.
    await h.evaluate(() => localStorage.setItem("phase-together-jam", JSON.stringify({ another: { marks: {}, extra: [], turned: [{ by: "mixer", to: "mix/x", base: 0.5, now: 0.1 }] } })));
    await h.getByRole("button", { name: "Open a room" }).click(), await until(async () => (await t.side.locator(".code").textContent().catch(() => "")).replace(" ", "") === t.code, "the room again");
    await until(async () => (await notes(mira)).length === 4 && !(await mira.getByText("away for a moment").count()), "Mira is back"), await drag(mira, await spot(mira, 2, 2), await spot(mira, 2, 11)), await h.locator(".trial").waitFor(), await pause(700);
    assert.deepEqual(await h.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("phase-together-jam"))).length), 2);
    await h.reload(), await h.locator('[data-module="mixer"]').waitFor({ state: "attached" }), await h.getByTitle("Play together").click(), await h.getByRole("button", { name: "Forget it" }).click(), await until(async () => !(await h.getByText("From the last time").count()), "it is forgotten");
    assert.deepEqual(await h.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("phase-together-jam")))), ["another"]), assert.deepEqual(bare(await saved(h)), bare(want));
    await t.done();
  },
  async sides() {
    // Two at the same time, one who comes late, what is locked, and a telephone that goes away.
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira"), otto = await t.guest("Otto");
    await takes(mira, "Bass"), await editor(h, "steps"), await takes(otto, "Bass");
    await otto.getByText("Mira writes this part").waitFor(), assert.ok(!(await otto.getByRole("button", { name: "Vary" }).count()), "only one writes");
    await drag(otto, await spot(otto, 0, 0), await spot(otto, 0, 6)), await pause(300), assert.deepEqual((await notes(mira))[0], [0, 0, 1]);
    // The line is slow, and the patch changes the same step before what was written arrives.
    await mira.context().setOffline(true).catch(() => {});
    const held = await mira.evaluate(() => { const s = WebSocket.prototype.send; window.queue = []; WebSocket.prototype.send = function (m) { window.queue.push([this, m]); }; window.free = () => { WebSocket.prototype.send = s; for (const [w, m] of window.queue) s.call(w, m), s.call(w, m); }; return true; });
    assert.ok(held), await mira.context().setOffline(false).catch(() => {});
    await drag(mira, await spot(mira, 3, 6), await spot(mira, 3, 9));
    assert.deepEqual((await notes(mira))[3], [3, 9, 1], "it is seen at once"), assert.deepEqual((await inPatch(h))[3], [3, 6]);
    await h.getByRole("button", { name: "Step 4 degree 1", exact: true }).click();
    await mira.evaluate(() => window.free());
    await mira.getByText("Somebody changed the same place just before you").waitFor(), await same(async () => (await notes(mira))[3], [3, 1, 1], "the patch has the last word");
    await same(async () => (await inPatch(h)).filter(([a]) => a === 3), [[3, 1]], "and what was sent twice is done once at the most");
    // Locked, silenced and given to somebody else.
    await t.side.locator(".lot .name", { hasText: "Bass" }).click(), await t.side.getByLabel("Write notes").or(t.side.locator(".lot .may label").nth(1).locator("input")).first().uncheck();
    await until(async () => !(await mira.getByRole("button", { name: "Vary" }).count()), "Mira can only play now");
    await t.side.locator(".lot .may label").nth(1).locator("input").check();
    await t.side.getByLabel("Who has Bass").selectOption({ label: "Otto" }), await otto.getByRole("button", { name: "Vary" }).waitFor(), await mira.getByText("Otto writes this part").waitFor();
    // A note is held when the telephone goes away. By itself it can be heard to end, when nothing else plays.
    const ada = await t.guest("Ada");
    await takes(ada, "Bass", "Play");
    const k = await ada.locator('[data-pad="5"]').boundingBox();
    await ada.mouse.move(k.x + 20, k.y + 20), await ada.mouse.down(), await until(async () => (await t.level()) > -45, "it is heard"), await pause(1500), assert.ok((await t.loudest(300)) > -45, "for as long as it is held");
    await ada.context().close(), await until(async () => (await t.loudest(500)) < -70, "and nothing hangs", 9000);
    // While the song plays the pattern goes on.
    await play(h);
    await otto.getByRole("tab", { name: "Play" }).click();
    const b = await otto.locator('[data-pad="5"]').boundingBox();
    await otto.mouse.move(b.x + 20, b.y + 20), await otto.mouse.down(), await pause(300), await otto.context().close();
    await t.side.getByText("One is here").waitFor(), await pause(1200), assert.ok((await t.loudest(2500)) > -45, "the song goes on");
    await t.side.getByLabel("Who has Bass").selectOption("me"), await mira.getByText("The one who has the song writes this part").waitFor();
    await t.done();
  },
  async doors() {
    const t = await gathered({ example: SONG }), h = t.host;
    await t.side.getByLabel("Somebody new").selectOption("ask");
    const mira = await t.guest("Mira");
    await mira.getByText("You are at the door").waitFor(), await takes(mira, "Bass"), await pause(500), assert.equal(await mira.locator(".roll").count(), 0, "nothing of the song is told at the door");
    await t.side.getByRole("button", { name: "Let in" }).click(), await until(async () => (await notes(mira)).length === 4, "and now it is");
    // What is told to one is not told to another, and an older page is told nothing of it.
    let people = 0;
    const at = (name, old) => new Promise((ok) => { const w = new WebSocket(`${t.at.replace("http", "ws")}/room/${t.code}`, { headers: { origin: "http://localhost:1" } }); w.got = []; w.onmessage = (e) => w.got.push(JSON.parse(e.data)); w.say = (m) => w.send(JSON.stringify({ say: m })); w.onopen = () => { w.send(JSON.stringify({ hello: { name } })); if (!old) w.say({ hi: { v: 2, me: "abcdefghijklmnopqrs" + "abc"[people++] } }); setTimeout(() => ok(w), 300); }; });
    await t.side.getByLabel("Somebody new").selectOption("open");
    const old = await at("Old", true), spy = await at("Spy");
    const stage = spy.got.find((m) => m.stage)?.stage ?? spy.got.findLast((m) => m.stage).stage, bass = stage.parts.find((k) => k.name === "Bass").id, drums = stage.parts.find((k) => k.name === "Drums").id;
    old.say({ take: bass }), spy.say({ take: drums }), await pause(700);
    assert.ok(spy.got.some((m) => m.tell?.yours?.part === drums)), old.got.length = spy.got.length = 0;
    await drag(mira, await spot(mira, 1, 5), await spot(mira, 1, 8)), await pause(700);
    const told = JSON.stringify([...old.got, ...spy.got]);
    assert.ok(!/"more"|"notes"|"sources"/.test(told), "nobody else hears of it: " + told.slice(0, 200));
    // Somebody who writes what is not theirs, or what does not fit, changes nothing.
    const source = await mira.evaluate(() => 0), was = await saved(h);
    assert.equal(source, 0), spy.say({ do: [1, bass, node(was, "steps").id, 1, [["notes", 0, 9]]] }), spy.say({ do: [2, drums, node(was, "drums").id, 1, [["__proto__", -1, 1]]] }), spy.say({ do: [3, drums, node(was, "steps").id, 1, [["notes", 0, 9]]] });
    await pause(500), assert.deepEqual((await notes(mira))[0], [0, 0, 1]);
    old.say({ down: [bass, 3, 0.8] }), await pause(200), old.say({ up: [bass, 3] });
    await t.side.getByLabel("Somebody new").selectOption("shut");
    const late = await at("Late"); await pause(2400),  assert.notEqual(late.readyState, 1, "the door is shut");
    old.close(), spy.close(), await t.done();
  },
  async roles() {
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira");
    // Chords, and what plays them as an arpeggio, are the notes of two instruments.
    await takes(mira, "Pad"), await mira.getByText(/the same notes/).waitFor(), await mira.getByRole("button", { name: "Ask for a copy of your own" }).click();
    await t.side.getByText("wants a copy of").waitFor(), await t.side.getByRole("button", { name: "Yes", exact: true }).click();
    await until(async () => !(await mira.getByText(/the same notes/).count()), "it is Mira's own");
    await mira.locator(".cards button").nth(1).click(), await mira.locator(".degrees button").nth(3).click();
    await until(async () => (await h.locator('[data-module="chords"]').count()) === 2, "a second one in the patch");
    await mira.locator(".back").click();
    // A curve for the filter, and a knob that is locked.
    await takes(mira, "Bass", "Sound");
    const row = mira.locator(".turns", { hasText: "cutoff" }).or(mira.locator(".turns", { hasText: "Filter" })).first();
    await row.getByRole("button", { name: /A curve for/ }).click();
    const d = await mira.locator(".draw").boundingBox();
    await drag(mira, [d.x + 5, d.y + d.height - 8], [d.x + d.width - 5, d.y + 8]);
    await mira.getByText("A curve moves it").waitFor(), assert.ok((await h.locator('[data-module="lfo"]').count()) === 2, "it is a curve in the patch");
    await mira.getByRole("button", { name: "Take it away" }).click(), await until(async () => (await h.locator('[data-module="lfo"]').count()) === 1, "and is gone again");
    await mira.locator(".back").click();
    // Something thrown into the echo, and back.
    await play(h), await takes(mira, "Effects");
    const fling = mira.locator(".throws button").first(), f = await fling.boundingBox(), dial = mira.getByRole("slider", { name: (await fling.textContent()).replace(" → ", ": "), exact: true }), stood = await dial.getAttribute("aria-valuenow");
    await mira.mouse.move(f.x + 20, f.y + 20), await mira.mouse.down(), await until(async () => +(await dial.getAttribute("aria-valuenow")) > 70, "all of it goes there"), await mira.mouse.up(), await until(async () => (await dial.getAttribute("aria-valuenow")) === stood, "and back");
    await mira.locator(".back").click(), await takes(mira, "The picture");
    await until(async () => (await mira.locator(".across").count()) > 0, "the picture has something to turn");
    await t.side.getByText("On trial").waitFor();
    for (const k of await t.side.getByRole("button", { name: /^Revert / }).all()) { await t.side.getByRole("button", { name: /^Revert / }).first().click(), await sayYes(h, "Take it back"), await pause(300); void k; }
    await until(async () => (await h.locator('[data-module="chords"]').count()) === 1, "and the patch is what it was");
    for (const size of [{ width: 780, height: 360 }, { width: 320, height: 568 }]) { await mira.setViewportSize(size), await pause(200), assert.ok(await mira.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "it fits in " + size.width); }
    await t.done();
  },
  async voice() {
    const t = await gathered({ example: SONG }), h = t.host, otto = await t.guest("Otto");
    // Somebody who says no to the microphone is told so, and can still take something else.
    await otto.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
    await takes(otto, "Your voice");
    const no = await otto.locator(".mic").boundingBox();
    await drag(otto, [no.x + 40, no.y + 30]), await otto.getByText(/microphone/i).first().waitFor(), await otto.locator(".back").click(), await takes(otto, "Bass"), await until(async () => (await notes(otto)).length === 4, "the rest works"), await otto.context().close();
    const mira = await t.guest("Mira", hum([[60, 24]], { bpm: 120 }));
    await takes(mira, "Your voice");
    const q = await mira.locator(".mic").boundingBox();
    await mira.mouse.move(q.x + 50, q.y + 30), await mira.mouse.down(), await mira.getByText("I am listening").waitFor(), await pause(1500), await mira.mouse.up();
    await mira.getByText("Hold to sing something else").waitFor(), await until(async () => (await mira.locator(".wave i").count()) > 20, "what it looks like");
    await mira.getByRole("button", { name: "Make a rhythm of it" }).click();
    // It becomes a sampler in the patch, and the telephone goes to it.
    await h.locator('[data-module="pads"]').waitFor({ state: "attached" }), await mira.locator(".rows").waitFor();
    assert.ok(!(await saved(h)).nodes.some((n) => n.type === "pads"), "it is on trial");
    await mira.locator('[data-cell$="/2"]').first().click();
    await play(h), assert.ok((await t.loudest(2500)) > -45);
    await t.side.getByRole("button", { name: /^Keep / }).first().click(), await sayYes(h, "Keep"), await until(async () => (await saved(h)).nodes.some((n) => n.type === "pads"), "and is kept");
    const kit = node(await saved(h), "pads").values.kit, id = kit.pads.find((k) => k.sound).sound;
    await h.reload(), await h.locator('[data-module="pads"]').waitFor({ state: "attached" });
    assert.ok(await h.evaluate((id) => new Promise((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("phase-sounds"); q.onsuccess = () => (ok(!!q.result?.[id]), r.result.close()); }; }), id), "with the recording");
    await t.done();
  },
  async panel() {
    // A whole band in one box, drawn by somebody, with four pages.
    const t = await gathered({ example: SONG }), h = t.host;
    await h.getByRole("button", { name: "Portables", exact: true }).click(), await h.getByRole("button", { name: "Add Caravan", exact: true }).click();
    const mira = await t.guest("Mira");
    await mira.locator(".part", { hasText: "Caravan: " }).nth(2).waitFor();
    await mira.locator(".part", { hasText: "Caravan: " }).filter({ hasText: "Hit them" }).click(), await mira.locator(".case").waitFor();
    const lit = () => mira.locator(".case .seq .on").count(), was = await lit();
    assert.ok(was > 4, "its steps are seen"), await mira.locator(".case .seq button:not(.on)").first().click(), await until(async () => (await lit()) === was + 1, "and written in");
    const dial = mira.locator(".case .dial:not([disabled])").first(), at = () => dial.evaluate((e) => e.style.rotate), stood = await at(), d = await dial.boundingBox();
    await drag(mira, [d.x + d.width / 2, d.y + d.height / 2], [d.x + d.width / 2, d.y - 70]), await until(async () => (await at()) !== stood, "a knob turns");
    const pad = await mira.locator(".case .set button").first().boundingBox();
    await mira.mouse.move(pad.x + 8, pad.y + 8), await mira.mouse.down(), assert.ok((await t.loudest(700)) > -45, "a pad is heard"), await mira.mouse.up();
    await mira.locator(".case .push", { hasText: "mix" }).click(), await pause(200), assert.equal(await mira.locator(".case .seq").count(), 0, "another page");
    await mira.getByRole("button", { name: "Closer" }).click(), assert.ok(await mira.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "only the panel scrolls");
    await mira.locator(".back").click();
    await mira.locator(".part", { hasText: "Caravan: " }).filter({ hasText: "none of them is wrong" }).first().click(), await mira.locator(".case").waitFor();
    await t.done();
  },
  async onset() {
    // What is heard, and not only what is written: from the boundary on it is B, and until then A.
    const t = await gathered({ example: SONG }), h = t.host, mira = await t.guest("Mira"), bar = 240 / 92;
    await takes(mira, "Drums", "Sequence"), await mira.getByRole("button", { name: "Copy A to B" }).click(), await mira.getByText("This is B").waitFor();
    await mira.getByRole("button", { name: "Clear" }).click(), await until(async () => !(await mira.locator(".rows .cell.on").count()), "B is empty"), await mira.locator('[data-cell="2/0"]').click(), await until(async () => (await mira.locator(".rows .cell.on").count()) === 1, "one clap in it");
    const heard = () => h.evaluate(() => window.told.filter(([, long]) => long > 0).map(([at, long]) => [at, long]));
    await h.evaluate(() => (window.told = [])), await play(h), await pause(bar * 2000);
    assert.ok((await heard()).length > 10, "A is heard");
    await mira.getByRole("button", { name: "Play B next time round" }).click(), await mira.getByRole("button", { name: "B, plays now" }).waitFor(), await pause(bar * 2000 + 400);
    // A has hits all the way through the bar, and B has one in each.
    const all = (await heard()).map(([at]) => at).sort((x, y) => x - y), from = all.findIndex((v, i) => i > 4 && all[i + 1] - v > bar * 0.9), claps = all.slice(from), rest = all.slice(0, from);
    assert.ok(claps.length >= 2, "B is heard");
    const late = claps.map((v) => { const k = (v - all[0]) / bar; return (k - Math.round(k)) * bar * 1000; });
    console.log(`   B is heard ${late.map((v) => v.toFixed(1)).join(" ")} ms from the bar, and the last of A ${((claps[0] - rest.at(-1)) * 1000).toFixed(0)} ms before it`);
    assert.ok(late.every((v) => Math.abs(v) < 8), "on the bar, and once in each"), assert.ok(claps[0] - rest.at(-1) > 0.05 && claps[0] - rest.at(-1) < bar / 4, "A goes on until then, and no longer");
    await t.done();
  },
};
for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run(), console.log("ok " + name);
await finish();
assert.deepEqual(failures, []);
console.log("Writing from a telephone works in " + (wk ? "WebKit" : "Chrome"));
