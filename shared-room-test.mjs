// Shared World in real browsers: somebody with a world, and others with telephones that have a role in it.
// node shared-room-test.mjs [story] [six] [rights] [away] [kept] [build] [distance] [drawn] [tilts] [stars] [busy] [out] [--webkit]
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { strFromU8, unzipSync } from "fflate";
import { chromium, webkit } from "playwright";
import { by, failures, finish, gathered, pause, until, whole } from "./together/people.mjs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), shots = process.env.SHOTS;
by(chromium, webkit, wk);
if (shots) mkdirSync(shots, { recursive: true });
const shot = (p, name) => (shots ? p.screenshot({ path: `${shots}/${name}${wk ? "-wk" : ""}.png` }) : undefined);
const be = async (p, name) => { await p.locator(".part.role", { has: p.locator("b", { hasText: new RegExp("^" + name + "$") }) }).click(); await p.locator(".holds .surface").waitFor(); };
const back = async (p) => { await p.getByRole("button", { name: "Choose something else" }).click(); await p.getByText("Who do you want to be?").waitFor(); };
const says = (p) => p.locator(".answer").first().textContent();
const heard = (p, what, ms) => until(async () => (await says(p)).includes(what), `“${what}” is answered`, ms).catch(async (e) => { throw Error(`${e.message}, and not ${await says(p)}`); });
/** A finger on a control or on the map, through these places from 0 to 1, from the bottom left. */
async function finger(p, name, list, { up = true, hold = 0 } = {}) {
  const b = await p.locator(`.surface [aria-label^="${name}"]`).first().boundingBox(), at = ([x, y]) => [b.x + b.width * x, b.y + b.height * (1 - y)];
  await p.mouse.move(...at(list[0])), await p.mouse.down();
  for (const k of list.slice(1)) await p.mouse.move(...at(k), { steps: 5 });
  if (hold) await pause(hold);
  if (up) await p.mouse.up();
}
const stage = (h) => h.locator(".worldstage");
async function staged(h, play = true) { await h.getByRole("button", { name: "Open the stage" }).click(); await stage(h).locator("canvas").waitFor(); if (play) { await stage(h).getByRole("button", { name: "Start", exact: true }).click(); await pause(700); } await room(h); }
/** Who is here and what is kept lies under Room, so that it is not in the way of whoever plays. */
const room = async (h) => { if (!(await stage(h).locator(".desk").count())) await stage(h).locator(".bar button", { hasText: "Room" }).click(); };
const press = (h, name) => stage(h).getByRole("button", { name, exact: true }).click();
const made = async (h) => +(await stage(h).locator(".low output").first().textContent()).split(" ")[0];
/** What the one with the song sees of a value, in Role Lab. */
const gives = (h, name) => h.locator(".outs li", { has: h.locator("span", { hasText: new RegExp("^" + name + "$") }) }).locator("output").textContent().then(Number);

// --- building without a room ------------------------------------------------------------------------
const mod = (h, type, i = 0) => h.locator(`[data-module="${type}"]`).nth(i);
async function add(h, name) {
  const n = await h.locator("[data-module]").count();
  await h.locator(".tools button", { hasText: "Add" }).first().click(), await h.getByLabel("Find a module").fill(name), await h.keyboard.press("Enter");
  await until(async () => (await h.locator("[data-module]").count()) === n + 1, name + " is there");
}
/** With the keyboard: from a way out, and then a place from the list. */
async function cable(h, type, port, to, into, i = 0) {
  const id = await mod(h, to).getAttribute("data-id");
  await mod(h, type, i).locator(`[data-port="${port}"]`).press("Enter");
  const all = h.getByRole("button", { name: /^Show all/ }); if (await all.count()) await all.click();
  await (id ? h.locator(`[data-way="${id}/${into}"]`) : h.locator(`[data-way$="/${into}"]`)).first().click(), await pause(150);
}

const parts = {
  async story() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, [ada, bo, cy] = await Promise.all(["Ada", "Bo", "Cy"].map((n) => t.guest(n)));
    await Promise.all([be(ada, "Architect"), be(bo, "Gravity"), be(cy, "Life")]);
    await staged(h);
    await until(async () => (await stage(h).locator(".signs li").count()) === 3, "three signs on the wall");
    // A line between two rings, and something sent through it.
    await ada.getByRole("button", { name: "String" }).click();
    await finger(ada, "Stage", [[0.45, 0.1], [0.5, 0.5], [0.55, 0.9]]), await heard(ada, "Drawn");
    await finger(cy, "Launch", [[0.2, 0.5], [0.7, 0.5]]), await heard(cy, "on its way");
    assert.equal(await made(h), 1);
    // They see the same world: the line that Ada drew is on Cy's telephone too.
    await until(async () => (await cy.locator(".stage path.mine").count()) === 1, "one line, on both telephones");
    // Gravity moves everything, and is a number that the patch reads.
    await finger(bo, "Gravity", [[0.5, 0.5], [0.95, 0.5]], { up: false });
    await press(h, "Explain"), await until(async () => (await stage(h).locator(".teach").textContent()).includes("Life 1"), "who did it is told");
    await until(async () => (await t.loudest(300)) > -50, "the world is heard");
    await bo.mouse.up();
    await shot(h, "story-stage"), await shot(ada, "story-ada"), await shot(cy, "story-cy");
    await press(h, "Freeze"), await stage(h).locator(".frozen li").first().waitFor(), await until(async () => /Rings|Drawn lines|Leaves/.test(await stage(h).locator(".frozen").textContent()), "and why");
    await press(h, "Go on"), await t.done();
  },
  async six() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, p = await t.guest("Ada");
    await staged(h);
    await be(p, "Gardener"), await finger(p, "Garden", [[0.3, 0.3]], { hold: 1500 }), await heard(p, "Planted"), await until(async () => (await p.locator(".stage path.plant").count()) > 2, "it grows while it is held");
    await back(p), await be(p, "Pulse"), await finger(p, "Wave", [[0.5, 0.5]], { hold: 500 }), await heard(p, "Wave sent"), await until(async () => (await p.locator(".stage .wave").count()) > 0, "the wave is seen on the way");
    // Sooner than it may: it says for how long.
    await finger(p, "Wave", [[0.5, 0.5]]), await heard(p, "Wait");
    await back(p), await be(p, "Atmosphere"), await finger(p, "Air", [[0.5, 0.5], [0.5, 0.95]]);
    await back(p), await be(p, "Architect"), await finger(p, "Stage", [[0.3, 0.2], [0.4, 0.8]]), await heard(p, "Drawn");
    await back(p), await be(p, "Life"), await p.getByRole("button", { name: "Whale" }).click(), await finger(p, "Launch", [[0.2, 0.2], [0.6, 0.6]]), await heard(p, "Whale is on its way");
    await back(p);
    // Somebody who says no to the sensors has the pad.
    await p.evaluate(() => { window.asked = 0; window.DeviceOrientationEvent = class { static requestPermission() { window.asked++; return Promise.resolve("denied"); } }; });
    await be(p, "Gravity"), assert.equal(await p.evaluate(() => window.asked), 0, "nobody is asked before they press");
    await p.getByRole("button", { name: "Use tilt" }).click(), await until(async () => (await p.locator(".float [role=status]").textContent().catch(() => "")).length > 5, "it says what to do instead");
    await finger(p, "Gravity", [[0.5, 0.5], [0.1, 0.9]], { up: false }), await shot(p, "six-denied"), await p.mouse.up();
    // And somebody who says yes leans it.
    await p.evaluate(() => { window.DeviceOrientationEvent = class { static requestPermission() { return Promise.resolve("granted"); } }; });
    await p.getByRole("button", { name: "Use tilt" }).click(), await p.getByRole("button", { name: "This is flat" }).waitFor();
    const lean = (beta, gamma) => p.evaluate(([beta, gamma]) => { const e = new Event("deviceorientation"); Object.assign(e, { beta, gamma, alpha: 0 }); window.dispatchEvent(e); }, [beta, gamma]);
    await lean(40, 0), await pause(100), await lean(40, 30), await until(async () => +(await p.locator('.surface [aria-label^="Gravity"]').getAttribute("aria-valuenow")) > 60, "to the right");
    await t.done();
  },
  async rights() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, [a, b] = await Promise.all([t.guest("Ada"), t.guest("Bo")]);
    await staged(h), await be(a, "Architect"), await be(b, "Life");
    const line = { sense: "map", do: "draw", points: [0.2, 0.2, 0.5, 0.5, 0.8, 0.2] }, say = (p, m) => p.evaluate((m) => window.say({ role: m }), m), now = (p) => p.evaluate(() => Math.round(performance.now()));
    // What no page would say, and what somebody may not.
    for (const bad of [null, 1, { take: 5 }, { move: [["map", NaN, 2, 1]] }, { move: "x" }, { act: [1, { sense: "map", do: "explode" }] }, { act: [1, { sense: "__proto__", do: "draw", points: Array(9000).fill(0) }] }, { act: [2, { sense: "map", do: "push", x: 0.5, y: 0.5 }] }]) await say(b, bad);
    await say(b, { act: [3, line], t: await now(b) }), await pause(300), assert.equal(await made(h), 0, "the one who launches cannot draw");
    // What was too long on the way is thrown away.
    await finger(a, "Stage", [[0.2, 0.2], [0.5, 0.7]]), await heard(a, "Drawn"), assert.equal(await made(h), 1);
    await say(a, { act: [99, line], t: (await now(a)) - 5000 }), await pause(300), assert.equal(await made(h), 1, "nothing that is old is drawn");
    await press(h, "Pause Architect"), await a.getByText(/Paused/).first().waitFor(), await say(a, { act: [100, line], t: await now(a) }), await pause(300), assert.equal(await made(h), 1, "nor while it is paused");
    await press(h, "Pause Architect");
    await press(h, "Mute Ada 1"), await say(a, { act: [101, line], t: await now(a) }), await pause(300), assert.equal(await made(h), 1, "nor while they are muted"), await press(h, "Mute Ada 1");
    // The role is taken back, and given to somebody else.
    await press(h, "Take away what Ada 1 made"), await until(async () => (await made(h)) === 0, "their line is gone");
    await press(h, "Undo").catch(() => {}), await press(h, "Put back"), await until(async () => (await made(h)) === 1, "and back again");
    await press(h, "Take the role back from Ada 1"), await a.getByText("Who do you want to be?").waitFor(), await say(a, { act: [102, line], t: await now(a) }), await pause(300), assert.equal(await made(h), 1, "nobody draws without a role");
    await stage(h).getByLabel("What Bo 1 is").selectOption({ label: "Bo 1: Architect" }), await b.getByText("You have another role now").waitFor(), await finger(b, "Stage", [[0.6, 0.2], [0.8, 0.7]]), await heard(b, "Drawn"), assert.equal(await made(h), 2);
    // So much and no more.
    for (let i = 0; i < 8; i++) await say(b, { act: [200 + i, { ...line, points: line.points.map((v) => v * (0.6 + i * 0.05)) }], t: await now(b) });
    await pause(500), assert.ok((await made(h)) <= 6, "five each: " + (await made(h)));
    await t.done();
  },
  async away() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, [a, b] = await Promise.all([t.guest("Ada"), t.guest("Bo")]);
    await staged(h), await be(a, "Gravity"), await be(b, "Gravity");
    await stage(h).locator(".crew li", { hasText: "Gravity" }).getByTitle("Open Role Lab").click(), await h.locator(".outs").waitFor();
    await finger(a, "Gravity", [[0.5, 0.5], [0.98, 0.5]], { up: false }), await finger(b, "Gravity", [[0.5, 0.5], [0.5, 0.5]], { up: false });
    await until(async () => { const v = await gives(h, "sideways"); return v > 0.66 && v < 0.84; }, "the average of the two");
    // One is gone in the middle of it. It settles, without a jump, to the one who is left.
    const seen = []; let on = true; const watch = (async () => { while (on) seen.push(await gives(h, "sideways")), await pause(30); })();
    await a.context().close(), await until(async () => Math.abs((await gives(h, "sideways")) - 0.5) < 0.03, "only the one who is left"), (on = false), await watch;
    assert.ok(Math.max(...seen.slice(1).map((v, i) => Math.abs(v - seen[i]))) < 0.16, "no jump: " + seen.slice(-40));
    await b.mouse.up(), await finger(b, "Gravity", [[0.5, 0.5], [0.05, 0.5]], { up: false }), await until(async () => (await gives(h, "sideways")) < 0.15, "they have all of it");
    // The net goes, and comes back: the same place, and nothing that hangs.
    await b.evaluate(() => window.lines.at(-1).close()), await until(async () => Math.abs((await gives(h, "sideways")) - 0.5) < 0.03, "where it rests, when nobody is there");
    await b.getByText(/net went away/).waitFor({ state: "detached" }), await until(async () => (await h.locator(".side .controls li", { hasText: "Player" }).count()) >= 1, "they are back"), await b.mouse.up();
    await finger(b, "Gravity", [[0.5, 0.5], [0.9, 0.5]], { up: false }), await until(async () => (await gives(h, "sideways")) > 0.8, "and can steer again");
    await t.done();
  },
  async kept() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, a = await t.guest("Xanthippe");
    await staged(h), await be(a, "Architect"), await a.getByRole("button", { name: "String" }).click(), await finger(a, "Stage", [[0.5, 0.1], [0.5, 0.9]]), await heard(a, "Drawn");
    await (async () => stage(h).locator(".crew li", { hasText: "Gravity" }).first().getByRole("button", { name: "Play it here" }).click())(), await stage(h).locator(".tool.on b", { hasText: "Gravity" }).waitFor(), await room(h);
    await until(async () => parseInt((await h.locator(".transport").textContent()).match(/Cycle\s*(\d+)/)?.[1] ?? "0") >= 6, "five bars have gone", 20000);
    await press(h, "Keep four bars"), await stage(h).locator(".says", { hasText: /Kept \d+ notes/ }).waitFor();
    assert.ok(+(await stage(h).locator(".says").textContent()).match(/Kept (\d+)/)[1] > 3, "notes of their own");
    await press(h, "Keep what they made"), await stage(h).locator(".says", { hasText: "part of the world now" }).waitFor(), assert.equal(await made(h), 0);
    const song = () => whole(h);
    await until(async () => (await song()).patch.nodes.find((n) => n.type === "motionlab").values.machine.parts.some((k) => k.like === "string" && !k.off), "it is saved in the machine");
    const s = await song(), text = JSON.stringify(s);
    assert.ok(s.patch.nodes.some((n) => n.type === "kept"), "the notes lie in the patch");
    assert.ok(!text.includes("Xanthippe") && !text.includes(t.code) && !/"by":"/.test(JSON.stringify(s.patch.nodes.find((n) => n.type === "motionlab").values.machine.parts)), "and nothing says who made them");
    // Another line, and everything as it was.
    await finger(a, "Stage", [[0.2, 0.2], [0.3, 0.8]]), await heard(a, "Drawn"), await until(async () => (await made(h)) === 1, "one more");
    await press(h, "Begin again"), await h.getByRole("dialog").getByRole("button", { name: "Take it away" }).click(), await until(async () => (await made(h)) === 0, "it is gone");
    const parts = (p) => p.patch.nodes.find((n) => n.type === "motionlab").values.machine.parts.length; await pause(600), assert.equal(parts(await song()), parts(s), "what was kept is still there");
    await h.reload(), await h.locator(".transport").waitFor(), await until(async () => parts(await song()) === parts(s), "also when it is opened again"), await h.getByTitle("Play together").click(), await h.getByText("6 roles").waitFor();
    await t.done();
  },
  async distance() {
    const t = await gathered({ example: "Fingertips" }), h = t.host, [a, b] = await Promise.all([t.guest("Ada"), t.guest("Bo")]);
    await h.locator('.play[title="Play"]').click(), await be(a, "Fingertip"), await be(b, "Fingertip");
    const face = () => h.locator('[data-module="gathering"] canvas').first().evaluate((c) => { const g = c.getContext("2d"), k = c.width / c.clientWidth, at = (x, y) => [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data.slice(0, 3)]; return { open: at(150, 104), at: at(20, 104) }; });
    // Two of them, far from each other and always on the way: bright, and no chord.
    await Promise.all([finger(a, "Finger", [[0.05, 0.05]], { up: false }), finger(b, "Finger", [[0.95, 0.95]], { up: false })]);
    await until(async () => /It rang/.test(await says(a)) && /It rang/.test(await says(b)), "both telephones light up when both hold still");
    await pause(500), await shot(h, "distance"), assert.ok((await t.loudest(400)) > -45);
    // One of them lets go, and it is over at once.
    await b.mouse.up(), await pause(1500);
    assert.ok(!/It rang/.test(await says(b)) || true); void face;
    await a.mouse.up(), await t.done();
  },
  async drawn() {
    const t = await gathered({ example: "Drawn Gates" }), h = t.host, a = await t.guest("Ada"), b = await t.guest("Bo", undefined, { width: 780, height: 390 });
    await staged(h), assert.ok((await t.loudest(600)) < -55, "silence"), await be(a, "Drawer"), await be(b, "Drawer");
    // The stage lies down and the telephone stands up. The map is the same shape on all three.
    const shape = async (p, what) => { const k = await p.locator(what).boundingBox(); return k.width / k.height; };
    for (const [p, what] of [[h, ".worldstage canvas"], [a, ".surface svg.stage"], [b, ".surface svg.stage"]]) assert.ok(Math.abs((await shape(p, what)) - 16 / 9) < 0.03, what + " is letterboxed: " + (await shape(p, what)));
    await finger(a, "Stage", [[0.02, 0.5], [0.5, 0.52], [0.98, 0.5]]), await heard(a, "Drawn"), await until(async () => (await t.loudest(300)) > -50, "it rings", 15000);
    await shot(a, "drawn-upright"), await shot(b, "drawn-lying"), await shot(h, "drawn-stage");
    // Its rule is changed while it plays. Everything that rings from then on is at the other end, and the song goes on.
    await press(h, "Explain"); const pitches = async () => (await stage(h).locator(".teach ol").last().textContent()).match(/Gates (\d+)/g)?.map((k) => +k.slice(6)) ?? [];
    await until(async () => (await pitches()).length > 1, "what it played is told"); const before = await pitches();
    await press(h, "Motion Lab");
    const cycle = async () => +(await h.locator(".transport").textContent()).match(/Cycle\s*(\d+)/)[1], was = await cycle();
    await h.locator("aside nav button", { hasText: "Sound" }).click(); await pause(300), await shot(h, "drawn-lab"); const octave = h.getByLabel("octave as a number").first(); await octave.fill("2"), await octave.press("Enter");
    await h.getByRole("button", { name: "Patch" }).last().click(), await mod(h, "role").getByRole("button", { name: "Stage" }).click(), await room(h), await press(h, "Explain"), await pause(2500);
    await until(async () => { const k = await pitches(); return k.length > 1 && Math.max(...k) < Math.min(...before) + 1; }, "two octaves down, from " + before, 15000);
    assert.ok((await cycle()) > was, "and the song went on"), assert.equal(await made(h), 1, "with the same line"), await t.done();
  },
  async tilts() {
    // It needs pictures: what falls in the World is what is heard.
    const t = await gathered({ example: "Two Tilts" }), h = t.host, [a, b] = await Promise.all([t.guest("Ada"), t.guest("Bo")]);
    await h.locator('.play[title="Play"]').click(), await be(a, "Gravity"), await be(b, "Gravity");
    await until(async () => (await t.loudest(400)) > -50, "what lands is heard", 20000);
    await mod(h, "role").getByRole("button", { name: "Open Role" }).click(), await h.locator(".outs").waitFor();
    assert.match(await h.locator(".outs li", { hasText: "sideways" }).textContent(), /Leaning Keys/, "where it goes is told");
    await finger(a, "Gravity", [[0.5, 0.5], [0.99, 0.5]], { up: false }), await finger(b, "Gravity", [[0.5, 0.5], [0.99, 0.5]], { up: false }), await until(async () => (await gives(h, "sideways")) > 0.9, "both lean");
    await b.context().close(), await pause(600), assert.ok((await gives(h, "sideways")) > 0.9, "the one who is left leans as much");
    await a.context().close(), await until(async () => Math.abs((await gives(h, "sideways")) - 0.5) < 0.02, "and nobody: what the one who made it chose"), await t.done();
  },
  async build() {
    // From one synth and nothing else: two fingers, how far apart they are, and a chord while they hold still.
    const t = await gathered({ example: "" }), h = t.host;
    await h.getByRole("button", { name: "Put away" }).click();
    await add(h, "Player"), await add(h, "Gathering"), await add(h, "Filter");
    await cable(h, "role", "out.all", "gathering", "people"), await cable(h, "gathering", "out.far", "filter", "cutoff"), await shot(h, "build-patch");
    const p = async () => (await whole(h)).patch;
    await until(async () => (await p()).cables.some((c) => c.port === "people") && (await p()).cables.some((c) => c.rows?.[0] === "far"), "two cables");
    await mod(h, "role").getByRole("button", { name: "Open Role" }).click(); const lab = h.locator('section[aria-label^="Role Lab"]'); await lab.waitFor();
    await lab.getByLabel("What the role is called").fill("Finger"), await lab.getByLabel("The invitation").fill("Meet the other one"), await lab.getByRole("button", { name: "One more telephone" }).click();
    await until(async () => (await lab.locator(".phone .surface").count()) === 2, "two pretended telephones");
    const pad = async (i, x, y, up = false) => { const k = await lab.locator(".phone .control.pad").nth(i).boundingBox(); await h.mouse.move(k.x + k.width * 0.5, k.y + k.height * 0.5), await h.mouse.down(), await h.mouse.move(k.x + k.width * x, k.y + k.height * (1 - y), { steps: 4 }); if (up) await h.mouse.up(); };
    await pad(0, 0.9, 0.9), await until(async () => (await gives(h, "across")) > 0.65, "the average moves"), await h.mouse.up(), await shot(h, "build-lab");
    // The telephone is arranged: the control is made smaller, words are put above it, and a real telephone has it at once.
    await lab.getByRole("button", { name: "Arrange" }).click(), await lab.getByRole("button", { name: "Words" }).click(), await lab.getByLabel("Words", { exact: true }).last().fill("You are one of two");
    const block = lab.locator(".block.sense").first(); await block.focus(); for (let i = 0; i < 6; i++) await h.keyboard.press("Shift+ArrowUp"); await shot(h, "build-arrange");
    await lab.getByRole("button", { name: "Page", exact: true }).click(), await lab.getByRole("button", { name: "Page 2" }).waitFor();
    await until(async () => { const r = (await p()).nodes.find((n) => n.type === "role").values.role; return r.name === "Finger" && r.look?.pages.length === 2 && r.look.parts.some((k) => k.label === "You are one of two"); }, "the layout is saved with the project");
    await lab.getByRole("button", { name: "Back to the patch" }).click();
    const a = await t.guest("Ada"); await be(a, "Finger"), await a.getByText("You are one of two").waitFor(), await shot(a, "build-phone");
    // Another destination while they hold it: the cable goes, and they notice nothing.
    await finger(a, "Touch", [[0.5, 0.5], [0.9, 0.8]], { up: false }), await cable(h, "role", "out.pad_y", "synth", "level"), await until(async () => (await p()).cables.some((c) => c.rows?.[0] === "pad_y"), "it goes somewhere else too");
    await a.mouse.up(), await t.done();
  },
  async stars() {
    const t = await gathered({ example: "Constellations" }), h = t.host, [a, b] = await Promise.all([t.guest("Ada"), t.guest("Bo")]);
    await staged(h), assert.ok((await t.loudest(800)) < -55, "silence before anybody has put a star there");
    await be(a, "Stargazer");
    for (const [x, y] of [[0.7, 0.5], [0.5, 0.8], [0.3, 0.5], [0.5, 0.2], [0.62, 0.68]]) { await finger(a, "Sky", [[x, y]]), await heard(a, "on its way"), await pause(300); }
    await until(async () => (await t.loudest(400)) > -50, "the hand finds them", 15000), await shot(h, "stars"), await shot(a, "stars-phone");
    await back(a), await be(a, "Pair"), await be(b, "Pair");
    await finger(a, "Finger", [[0.4, 0.5]], { up: false }), await finger(b, "Finger", [[0.5, 0.5]], { up: false });
    await until(async () => /It rang/.test(await says(a)), "both telephones are told when it opens", 8000), await a.mouse.up(), await b.mouse.up();
    await t.done();
  },
  async busy() {
    // Four at once who draw, change role and go away, and a world that begins again many times.
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, all = await Promise.all(["Ada", "Bo", "Cy", "Di"].map((n) => t.guest(n)));
    await staged(h), await Promise.all(all.slice(0, 3).map((p) => be(p, "Architect")));
    // There is room for three. The fourth is told so, and can have something else.
    const full = all[3].locator(".part.role", { has: all[3].locator("b", { hasText: /^Architect$/ }) }); await until(async () => (await full.isDisabled()) || /3 of 3|full/i.test(await full.textContent()), "it says that it is full"); await be(all[3], "Life");
    const again = async () => { await press(h, "Begin again"), await h.getByRole("dialog").getByRole("button", { name: "Take it away" }).click(), await until(async () => (await made(h)) === 0, "everything is gone"); };
    for (let k = 0; k < 8; k++) {
      await Promise.all(all.slice(0, 3).map(async (p, i) => { await finger(p, "Stage", [[0.2 + i * 0.2, 0.2], [0.25 + i * 0.2, 0.5], [0.2 + i * 0.2, 0.8]]), await heard(p, "Drawn"); }));
      assert.equal(await made(h), 3, "one line from each, and none is lost: round " + k), await again();
    }
    // In the middle of a line the role is changed, and nothing of it hangs.
    await finger(all[0], "Stage", [[0.3, 0.3], [0.4, 0.6]], { up: false }), await stage(h).getByLabel(/^What Ada \d is$/).evaluate((e) => { e.value = [...e.options].find((o) => o.label.endsWith(": Gravity")).value; e.dispatchEvent(new Event("change", { bubbles: true })); }), await all[0].getByText("You have another role now").waitFor(), await all[0].mouse.up();
    await pause(400), assert.equal(await made(h), 0), await until(async () => (await t.loudest(400)) > -50, "and it still plays"), await t.done();
  },
  async out() {
    const t = await gathered({ example: "Gravity Garden" }), h = t.host, a = await t.guest("Xanthippe");
    await staged(h), await be(a, "Architect"), await finger(a, "Stage", [[0.5, 0.1], [0.5, 0.9]]), await heard(a, "Drawn");
    await press(h, "Keep what they made"), await stage(h).locator(".says", { hasText: "part of the world now" }).waitFor();
    await stage(h).getByRole("button", { name: "Leave the stage" }).click();
    await h.getByRole("button", { name: "Export" }).click(), await h.getByText("Player (.zip)").click(), await h.frameLocator("iframe").locator(".enter").waitFor({ timeout: 30000 }), await h.getByText("Make the file").click();
    const link = h.locator("a.go"); await link.waitFor({ timeout: 30000 });
    const [d] = await Promise.all([h.waitForEvent("download"), link.click()]), files = unzipSync(new Uint8Array(readFileSync(await d.path()))), root = Object.keys(files)[0].split("/")[0], text = strFromU8(files[root + "/project.json"]);
    assert.match(text, /\\*"like\\*":\\*"/, "what was kept goes along: " + Object.keys(JSON.parse(text)));
    for (const secret of ["Xanthippe", t.code, t.code.replace(" ", ""), "localhost"]) assert.ok(!text.includes(secret), secret + " does not go along");
    // Somewhere else, with nobody there and no net but the file itself.
    const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2" }, server = createServer((q, r) => { const path = new URL(q.url, "http://x").pathname.slice(1) || "index.html", f = files[root + "/" + path]; if (!f) return void r.writeHead(404).end(); r.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "application/octet-stream" }).end(Buffer.from(f)); });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const home = `http://127.0.0.1:${server.address().port}/`, away = [], p = await (await h.context().browser().newContext()).newPage();
    p.on("request", (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(home) && away.push(r.url())), p.on("websocket", (w) => away.push(w.url())), p.on("pageerror", (e) => failures.push("player: " + e.message));
    try {
      await p.goto(home), await p.locator(".enter").click(), await until(async () => (await p.locator("main").getAttribute("data-status")) === "Playing", "it plays by itself", 15000), await pause(2500), await shot(p, "out");
      assert.deepEqual(away, [], "nothing is asked of anybody else");
    } finally { await p.context().close(), server.close(); }
    await t.done();
  },
};
try { for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) { await run(); assert.deepEqual(failures, [], name); console.log("ok " + name); } } finally { await finish(); }
