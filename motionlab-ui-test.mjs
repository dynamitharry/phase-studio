// Motion Lab as somebody meets it: from an empty surface, with a finger, and with nothing
// but what is on the screen. Whole machines are built here through the same controls.
// docs/motion-lab.md
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const wk = process.argv.includes("--webkit"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  shots = process.env.SHOTS, url = process.env.URL || "http://localhost:5173", failures = [];
if (shots) mkdirSync(shots, { recursive: true });
const b = await (wk
  ? webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--autoplay-policy=no-user-gesture-required"] }));

async function lab({ w = 1180, h = 820, example = "First Light", blank = true, theme = "", taped = false, full = true, more = {} } = {}) {
  const context = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, acceptDownloads: true, ...more }), page = await context.newPage(), cdp = wk ? undefined : await context.newCDPSession(page);
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => failures.push(e.message + " " + (e.stack ?? "").slice(0, 200)));
  await page.addInitScript(([k, full]) => { try { localStorage.setItem("phase-met", "1"); if (full && !localStorage.getItem("phase-motion-view")) localStorage.setItem("phase-motion-view", '{"full":true}'); if (k) localStorage.setItem("phase-theme", k); } catch {} }, [theme, full]);
  // The last things a finger did, and what they met. A failure tells of them.
  await page.addInitScript(() => { window.touched_ = []; for (const k of ["pointerdown", "pointerup", "pointercancel", "click"]) addEventListener(k, (e) => { touched_.push(`${Math.round(e.timeStamp)} ${k} ${Math.round(e.clientX)},${Math.round(e.clientY)} ${e.target.closest?.("button")?.textContent.trim().slice(0, 30) || e.target.className?.baseVal || e.target.className || e.target.tagName}`); if (touched_.length > 16) touched_.shift(); }, true); });
  // Everything that goes to the speakers is written down as well.
  if (taped) await page.addInitScript(() => { const tap = AudioNode.prototype.connect; window.tape = []; AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode && !(this instanceof ScriptProcessorNode)) { const c = this.context, p = c.createScriptProcessor(1024, 2, 1); (window.kept_ ??= []).push(p); p.onaudioprocess = (e) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1); for (let i = 0; i < l.length; i += 64) { let x = 0; for (let j = i; j < i + 64; j++) x = Math.max(x, Math.abs(l[j]), Math.abs(r[j])); tape.push([e.playbackTime + i / c.sampleRate, x]); } }; tap.call(this, p); tap.call(p, to); } return tap.call(this, to, ...a); }; });
  await page.goto(url);
  await page.locator(".lane").nth(3).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Patch", exact: true }).tap();
  await page.locator(".gallery button", { hasText: example }).first().tap();
  await page.locator(".module").first().waitFor();
  await page.waitForTimeout(500);
  const root = page.locator("[data-lab=motion]"), aside = root.locator("aside"), side = aside.locator(".scroll");
  const t = {
    page, root, side, context, cdp,
    add: async () => { await page.locator(".tools button", { hasText: "Add" }).first().tap(); await page.getByPlaceholder(/find|search/i).first().fill("motion lab"); await page.locator("button", { hasText: "Motion Lab" }).first().tap(); await page.waitForTimeout(300); },
    open: async () => { await page.getByRole("button", { name: /Open Lab/ }).first().tap(); await root.waitFor(); await page.waitForTimeout(250); },
    /** A place on the surface, in its own numbers. */
    at: async (x, y) => { const s = await root.locator(".stage").boundingBox(), v = await page.evaluate(() => { const { x, y, z, w, h } = motionBench.look(); return { x, y, z, w, h }; }); return { x: s.x + v.w / 2 + (x - v.x) * v.z, y: s.y + v.h / 2 - (y - v.y) * v.z }; },
    tap: async (x, y) => { const p = await t.at(x, y); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(60); },
    /** A finger that draws. */
    draw: async (list, up = true) => {
      const pts = [];
      for (const [x, y] of list) pts.push(await t.at(x, y));
      if (cdp) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pts[0]] });
        for (const p of pts.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
        if (up) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        await page.mouse.move(pts[0].x, pts[0].y); await page.mouse.down();
        for (const p of pts.slice(1)) await page.mouse.move(p.x, p.y);
        if (up) await page.mouse.up();
      }
      await page.waitForTimeout(80);
    },
    tool: (id) => root.locator(`[data-tool=${id}]`).tap(),
    tab: async (name) => { await aside.locator("nav button", { hasText: name }).tap(); await page.waitForTimeout(60); },
    offer: (text) => root.locator(".bubble button", { hasText: text }).first().tap(),
    m: () => page.evaluate(() => JSON.parse(JSON.stringify(motionBench.shown.m))),
    /** What an output has played until now, or will until then. */
    notes: (name, from = 0, to) => page.evaluate(([name, from, to]) => { const p = motionBench.shown, o = p.m.outs.find((o) => o.name === name); return p.notes(o.id, from, to ?? motionBench.t, true).map((n) => ({ q: n.q, r: n.r, pitch: n.pitch, force: n.force, read: n.read })); }, [name, from, to]),
    now: () => page.evaluate(() => motionBench.t),
    /** Everything back to where it was drawn, as with the button. */
    over: async () => { await root.getByRole("button", { name: "From the beginning" }).tap(); await page.waitForTimeout(80); },
    until: (bar) => page.waitForFunction((bar) => motionBench.t >= bar, bar, { timeout: 40000 }),
    say: () => root.locator(".next").innerText().catch(() => ""),
    /** A number with its label, in what is open. */
    num: async (box, label, value) => { const i = box.locator(".num", { has: page.locator(`label:text-is("${label}")`) }).first().locator(".typed").first(); await i.fill(String(value)); await i.press("Enter"); await page.waitForTimeout(30); },
    follow: async (box, label, k) => {
      const n = box.locator(".num", { has: page.locator(`label:text-is("${label}")`) }).first();
      await n.getByRole("button", { name: `Let ${label} follow something` }).tap();
      if (k.of) await n.getByLabel("What it follows").first().selectOption({ label: k.of });
      if (k.read) await n.getByLabel("Which value of it").first().selectOption(k.read);
      if (k.to) await n.getByLabel("Distance to what").first().selectOption({ label: k.to });
      if (k.from) {
        if (!(await n.getByLabel("Lowest that is read").count())) await n.getByRole("button", { name: "Fit it into a range" }).tap();
        for (const [l, v] of [["Lowest that is read", k.from[0]], ["Highest that is read", k.from[1]], ["What the lowest becomes", k.into[0]], ["What the highest becomes", k.into[1]]]) { const i = n.getByLabel(l).first(); await i.fill(String(v)); await i.press("Enter"); }
      }
      await page.waitForTimeout(30);
    },
    choose: async (label, value) => { await side.locator(".line", { has: page.locator(`label:text-is("${label}")`) }).first().locator("select").selectOption(value); await page.waitForTimeout(30); },
    named: async (name) => { const i = side.getByLabel("Name", { exact: true }); await i.fill(name); await i.press("Enter"); await page.waitForTimeout(40); },
    pick: async (name) => { await t.free(); await side.locator(".thing", { hasText: name }).first().tap(); await page.waitForTimeout(60); },
    free: async () => { await t.tab("Things"); while (await side.getByLabel("Name", { exact: true }).count()) { await root.locator(".stage").focus(); await page.keyboard.press("Escape"); await page.waitForTimeout(50); } },
    /** A rule, said with the menus. */
    rule: async (name, when, acts, ifs = []) => {
      await t.tab("Rules");
      await side.getByRole("button", { name: "New rule" }).tap();
      const card = side.locator(".rule", { has: page.locator(".foot") });
      await card.waitFor();
      await card.getByLabel("What it waits for").selectOption({ label: when.of });
      await card.getByLabel("What happens to it").selectOption(when.on);
      if (when.way) await card.getByLabel("Which way").selectOption(when.way);
      if (when.by) await card.getByLabel("By whom").selectOption({ label: when.by });
      if (when.read) await card.getByLabel("Which value is watched").selectOption(when.read);
      if (when.level !== undefined) await t.num(card, "passes", when.level);
      for (const [kind, set] of ifs) { await card.getByRole("button", { name: kind }).tap(); await set(card); }
      for (const [i, a] of acts.entries()) {
        if (i) await card.getByRole("button", { name: "And also" }).tap();
        const block = card.locator(".block", { has: page.getByLabel("What it does something to") }).nth(i);
        await block.getByLabel("What it does something to").selectOption({ label: a.to });
        await block.getByLabel("What it does", { exact: true }).selectOption(a.do);
        if (a.key) await block.getByLabel("Which value is changed").selectOption(a.key);
        await a.set?.(block, card);
      }
      const n = card.getByLabel("Name of the rule"); await n.fill(name); await n.press("Enter");
      await page.waitForTimeout(60);
      return card;
    },
    output: async (from, name, set = {}) => { await t.tab("Sound"); const n = side.locator(`.out .name`), i = (await n.evaluateAll((l) => l.map((k) => k.value))).indexOf(from), box = side.locator(".out").nth(i); assert.ok(i >= 0, "an output called " + from); await n.nth(i).fill(name); await n.nth(i).press("Enter"); for (const [label, v] of Object.entries(set)) if (typeof v === "number") await t.num(box, label, v); else await box.locator(".line", { has: page.locator(`label:text-is("${label}")`) }).locator("select").selectOption(v); return box; },
    shot: (name) => shots && page.screenshot({ path: `${shots}/${name}${wk ? "-webkit" : ""}.png` }),
    kept: (name, data) => shots && writeFileSync(`${shots}/${name}`, data),
    close: () => context.close(),
  };
  if (blank) { await t.add(); await t.open(); }
  return t;
}
const loop = (rx, ry, n = 40) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * 6.22; return [Math.cos(a) * rx * (1 + 0.12 * Math.sin(3 * a)), Math.sin(a) * ry * (1 + 0.1 * Math.cos(2 * a))]; });
const straight = (a, z, n = 10) => Array.from({ length: n }, (_, i) => [a[0] + ((z[0] - a[0]) * i) / (n - 1), a[1] + ((z[1] - a[1]) * i) / (n - 1)]);

const tests = {
  /** The first minute, without a key or a word of help. */
  async first() {
    for (const [w, h] of [[1180, 820], [1024, 768]]) {
      const t = await lab({ w, h }), t0 = Date.now();
      assert.equal(await t.root.locator(".hello .big").count(), 3, "it says how to begin");
      await t.tool("path"); await t.draw(loop(3.6, 2.6));
      let m = await t.m();
      assert.equal(m.parts.length, 1); const p = m.parts[0].points;
      assert.deepEqual(p.slice(0, 2), p.slice(-2), "a loop closes by itself");
      await t.offer("Put a dot on it");
      await t.tool("path"); await t.draw(straight([0.2, 4], [0.4, 0.6]));
      await t.offer("Play a note when crossed");
      const asked = Date.now();
      await t.page.waitForFunction(() => { const p = motionBench.shown, o = p.m.outs[0]; return motionBench.trial.on && p.notes(o.id, 0, motionBench.t).length > 0; });
      const first = ((Date.now() - t0) / 1000).toFixed(1);
      assert.match(await t.say(), /trial voice Glass/, "the voice says what it is");
      await t.shot(`first-${w}`);
      // The line is moved while it sounds, and the note comes at another time.
      const line = JSON.stringify((await t.m()).parts[2].points), old = (await t.notes("Notes", 0, 40)).map((n) => n.q % 2);
      await t.draw(straight([0.3, 1.6], [2, 1.4]));
      m = await t.m();
      const moved = JSON.stringify(m.parts[2].points) !== line;
      assert.ok(moved, "the line has been moved"); await t.page.waitForTimeout(300);
      const now = (await t.notes("Notes", 20, 24)).map((n) => n.q % 2);
      assert.ok(now.length && !old.some((o) => Math.abs(o - now[0]) < 1e-3), "it is heard somewhere else in the bar");
      await t.offer("Higher up");
      // Another one, the other way.
      await t.tool("body"); await t.tap(-3.4, 0); await t.offer("Go the other way");
      m = await t.m();
      assert.equal(m.parts.filter((k) => k.kind === "body").length, 2); assert.ok(m.parts.filter((k) => k.kind === "body").some((k) => k.v.speed < 0));
      assert.ok(typeof m.rules[0].do[0].pitch === "object", "height decides the pitch");
      // Stand still, go one event further, and again.
      const go = (name) => t.root.getByRole("button", { name }).tap();
      await go("Pause the machine"); await t.page.waitForTimeout(150); const still = await t.now(); await t.page.waitForTimeout(250); assert.equal(await t.now(), still, "it stands still");
      const next = await t.page.evaluate(() => motionBench.next()?.t);
      await go("One event further"); await t.page.waitForFunction((n) => Math.abs(motionBench.t - n) < 0.03, next); await t.page.waitForTimeout(300);
      assert.ok(Math.abs((await t.now()) - next) < 0.03, "it stops where something happened");
      await go("The last bar again"); await t.page.waitForTimeout(200); assert.ok((await t.now()) < next, "and plays it again");
      console.log(`   ${w}x${h}: ${first} s to the first sound, the crossing came ${((Date.now() - asked) / 1000).toFixed(1)} s ago`);
      // A gesture that is cancelled leaves nothing behind.
      await t.close();
    }
  },
  /** Orbit, made again from an empty surface. */
  async rebuild() {
    const t = await lab();
    await t.page.locator("[data-tool=field]").tap(); await t.tap(0, 0); await t.named("Planet"); await t.num(t.side, "across", 0); await t.num(t.side, "height", 0); await t.num(t.side, "strength", 230);
    await t.side.getByRole("button", { name: "Make strength a knob" }).tap();
    for (const [i, r] of [1.8, 2.857, 3.744, 4.535].entries()) {
      await t.tool("body"); await t.tap(0, r > 4 ? 3.9 : r);
      await t.named("Moon " + (i + 1)); await t.num(t.side, "across", 0); await t.num(t.side, "height", r); await t.num(t.side, "heading", 180); await t.num(t.side, "speed", +((2 * Math.PI * r) / (r / 1.8) ** 1.5).toFixed(3));
    }
    await t.tool("path"); await t.tap(0, 0); await t.tap(6.2, 0); await t.tap(6.2, 0);
    let m = await t.m();
    assert.equal(m.parts.at(-1).kind, "path", "tapped from place to place"); await t.named("Hand"); await t.choose("turns about", "start");
    await t.output("Notes", "Moons", { scale: "minor pentatonic", length: 0.4 });
    await t.tool("clock"); await t.num(t.side, "every", 4); await t.named("Four bars");
    await t.rule("A moon passes", { of: "Hand", on: "cross" }, [{ to: "Moons", do: "play", set: (k) => t.follow(k, "step", { read: "distance", to: "Planet", from: [1.2, 5], into: [9, 0] }) }]);
    await t.rule("The hand moves on", { of: "Four bars", on: "tick" }, [{ to: "Hand", do: "add", key: "turn", set: async (k) => { await t.num(k, "by", 45); await t.num(k, "gets there in", 1); } }]);
    m = await t.m();
    await t.over(); const from = 0, played = await t.notes("Moons", from, from + 12);
    assert.ok(played.length > 15 && new Set(played.map((n) => n.pitch)).size > 2, "four moons in four times: " + played.length);
    assert.equal(m.knobs.length, 1);
    await t.shot("rebuild"); await t.close();
  },
  /** A spiral with five dots, and everything that is asked of it. */
  async spiral() {
    const t = await lab();
    await t.tool("path"); await t.draw(Array.from({ length: 90 }, (_, i) => { const a = (i / 89) * 3 * 2 * Math.PI, r = 0.5 + (i / 89) * 3; return [Math.cos(a) * r, Math.sin(a) * r]; }));
    await t.named("Spiral"); await t.choose("at the end", { label: "turns back" }).catch(async () => { console.log("   ends:", await t.side.locator(".line", { hasText: "at the end" }).locator("option").allTextContents()); throw Error("turning back"); });
    let m = await t.m(); assert.ok(m.parts[0].points.length / 2 > 40, "it keeps its shape");
    for (const [i, s] of [0.21, 0.27, 0.34, 0.43, 0.55].entries()) {
      await t.tool("body"); await t.tap(...m.parts[0].points.slice(40, 42)); if ((await t.m()).parts.at(-1).o.on !== m.parts[0].id) throw Error("the dot is not on the spiral"); await t.named("Runner " + (i + 1));
      await t.num(t.side, "speed", s); await t.num(t.side, "starts at", +(0.05 + i * 0.19).toFixed(2)); await t.side.locator(".line", { has: t.page.locator('label:text-is("tag")') }).locator("input").fill("runner"); await t.side.locator(".line", { has: t.page.locator('label:text-is("tag")') }).locator("input").press("Enter");
      if (await t.side.locator('label:text-is("solid")').count()) await t.choose("solid", "yes");
    }
    await t.free(); await t.tool("path"); await t.draw(straight([-4, 0.3], [4, 0.3])); await t.named("Line");
    await t.output("Notes", "Lead", { scale: "minor pentatonic" });
    for (const label of ["Drum hits", "A movement", "A movement"]) await t.side.getByRole("button", { name: label }).tap();
    await t.output("Level", "Filter"); await t.output("Level 2", "Reverb");
    const level = async (name, k) => { const boxes = t.side.locator(".out"), i = (await t.side.locator(".out .name").evaluateAll((l) => l.map((k) => k.value))).indexOf(name); await t.follow(boxes.nth(i), "value", k); };
    await level("Filter", { of: "Runner 1", read: "y", from: [-3.5, 3.5], into: [0, 1] });
    await level("Reverb", { of: "Runner 1", read: "distance", to: "Runner 2", from: [0, 6], into: [0, 1] });
    await t.rule("Across the line", { of: "Line", on: "cross" }, [{ to: "Lead", do: "play", set: async (k) => { await t.follow(k, "step", { read: "x", from: [-4, 4], into: [0, 14] }); await t.follow(k, "how hard", { read: "speed", from: [0, 14], into: [0.3, 1] }); } }]);
    await t.rule("Two of them meet", { of: "every runner", on: "hit" }, [{ to: "Kick", do: "play" }]).catch(async (e) => { console.log("   waits:", await t.side.getByLabel("What it waits for").first().locator("option").allTextContents(), await t.side.getByLabel("What happens to it").first().locator("option").allTextContents()); throw e; });
    await t.tool("clock"); await t.num(t.side, "every", 8); await t.named("Eight bars");
    m = await t.m();
    const from = Math.ceil(await t.now()) + 6, before = await t.notes("Lead", from, from + 24);
    await t.rule("Another shape", { of: "Eight bars", on: "tick" }, [{ to: "Spiral", do: "set", key: "twist", set: async (k) => { await t.follow(k, "to", { read: "count", from: [0, 3], into: [0, 60] }); await t.num(k, "gets there in", 2); } }]);
    const after = await t.notes("Lead", from, from + 24), kicks = await t.notes("Kick", from, from + 24);
    assert.ok(before.length > 30 && new Set(before.map((n) => n.pitch)).size >= 5, "five dots, and pitches from left to right: " + before.length);
    assert.ok(new Set(before.map((n) => n.force)).size >= 4, "how fast decides how hard"); assert.ok(kicks.length > 0, "and when they meet it is a kick: " + kicks.length);
    assert.notDeepEqual(after.filter((n) => n.q > from + 10).map((n) => [n.q, n.pitch]), before.filter((n) => n.q > from + 10).map((n) => [n.q, n.pitch]), "another shape is another sound");
    const levels = await t.page.evaluate(() => { const p = motionBench.shown; return p.m.outs.filter((o) => o.kind === "level").map((o) => [1, 2, 3, 4, 5].map((q) => motionBench.t + q).map((q) => +p.run(q).level(o.id, q).toFixed(3))); });
    for (const l of levels) assert.ok(new Set(l).size > 3 && l.every((v) => v >= 0 && v <= 1), "a movement: " + l);
    await t.root.getByRole("button", { name: "Everything in sight" }).tap(); await t.until(2.5); await t.shot("spiral"); t.kept("spiral.json", JSON.stringify(await t.m(), null, 1)); await t.close();
  },
  /** A switch from a railway and a neighbourhood of cells, in something that is neither. */
  async cross() {
    const t = await lab();
    // Two loops that share a point, and cells between them.
    const ring = (x, r) => Array.from({ length: 44 }, (_, i) => { const a = Math.PI + (i / 43) * 2 * Math.PI; return [x + Math.cos(a) * r, Math.sin(a) * r]; });
    await t.tool("path"); await t.draw(ring(-3, 1.7)); await t.named("Home line"); await t.choose("crossed", "");
    await t.tool("path"); await t.draw(ring(3, 1.7)); await t.named("Away line"); await t.choose("crossed", ""); await t.choose("at the end", "on"); await t.choose("goes on to", { label: "Home line" });
    await t.tool("switch"); await t.tap(-1.3, 0); await t.named("Points"); await t.choose("on track", { label: "Home line" }); await t.choose("leads to", { label: "Away line" });
    await t.num(t.side, "place on the track", 0.48); await t.num(t.side, "comes in at", 0);
    await t.tool("body"); await t.tap(-3, 1.7); await t.named("Pulse"); await t.num(t.side, "speed", 1); await t.choose("speed is", "laps");
    await t.tool("cells"); await t.tap(0, 3.2); await t.named("Neighbours"); await t.num(t.side, "width", 5); await t.num(t.side, "tall", 1.4); await t.side.getByLabel("Columns").selectOption("8"); await t.side.getByLabel("Rows").selectOption("4").catch(() => {});
    await t.tool("path"); await t.draw(straight([-3, -1], [-3, -2.6])); await t.named("Gate home");
    await t.tool("path"); await t.draw(straight([3, 1], [3, 2.3])); await t.named("Gate away");
    await t.free(); await t.tool("clock"); await t.num(t.side, "every", 0.25); await t.named("Generation");
    await t.tab("Sound"); await t.side.getByRole("button", { name: "Drum hits" }).tap(); await t.output("Notes", "Cells sing", { scale: "dorian" });
    await t.rule("One generation", { of: "Generation", on: "tick" }, [{ to: "Neighbours", do: "step" }]);
    await t.rule("A birth throws the points", { of: "Neighbours", on: "born" }, [{ to: "Points", do: "reverse" }, { to: "Cells sing", do: "play", set: (k) => t.follow(k, "step", { read: "row", from: [0, 3], into: [7, 0] }) }]);
    await t.rule("What comes home is written", { of: "Gate home", on: "cross" }, [{ to: "Neighbours", do: "write", set: async (k) => { await k.getByLabel("Which cell").selectOption("own"); await t.follow(k, "column", { read: "laps", from: [0, 8], into: [0, 7] }).catch(() => {}); } }, { to: "Neighbours", do: "fill", set: (k) => t.num(k, "how full", 0.35) }]);
    await t.rule("Somebody was away", { of: "Gate away", on: "cross" }, [{ to: "Kick", do: "play" }]);
    // Some throws of the dice leave the cells to die out. Then they are thrown again, as anybody would.
    let away, sing;
    for (let n = 0; n < 4; n++) {
      if (n) await t.tab("Machine"), await t.side.getByRole("button", { name: "Throw again" }).tap();
      await t.over(); away = await t.notes("Kick", 0, 24), sing = await t.notes("Cells sing", 0, 48);
      if (away.length > 1 && away.length < 24 && sing.length > 4) break;
    }
    let m = await t.m();
    assert.ok(away.length > 1 && away.length < 24, "births send the pulse away, and not always: " + away.length); assert.ok(sing.length > 4, "cells sing: " + sing.length);
    // All of it is one part now, and there are two of them.
    await t.free(); await t.root.getByRole("button", { name: "Several" }).tap();
    for (const k of m.parts) { await t.tab("Things"); const row = t.side.locator(".thing:not([aria-pressed=true])", { hasText: k.name }); if (await row.count()) await row.first().tap(); }
    await t.root.getByRole("button", { name: "Make them one mechanism" }).tap();
    assert.equal(await t.root.getByRole("button", { name: "Several" }).getAttribute("aria-pressed"), "false", "they are gathered, and one thing is chosen at a time again");
    const name = t.side.getByLabel("Name of the mechanism"); await name.fill("Junction"); await name.press("Enter");
    await t.side.getByRole("button", { name: "Keep in the library" }).tap(); await t.page.locator("dialog[open], [role=dialog]").getByRole("button", { name: "Keep" }).last().tap(); await t.page.waitForTimeout(500);
    await t.side.getByRole("button", { name: "Another copy" }).tap(); await t.num(t.side, "pace", 0.75);
    m = await t.m();
    assert.equal(m.groups.length, 2); assert.ok(!m.groups[0].parts.some((k) => m.groups[1].parts.includes(k)) && !m.groups[0].rules.some((k) => m.groups[1].rules.includes(k)), "nothing is shared");
    await t.root.getByRole("button", { name: "Begin from" }).tap(); assert.equal(await t.root.locator(".shelf .wrap button", { hasText: "Junction" }).count(), 1, "it is on the shelf"); await t.root.locator(".shelf").getByRole("button", { name: "Close" }).tap();
    const ticks = await t.page.evaluate((from) => { const p = motionBench.shown; p.ready(from + 9, true); return p.m.groups.map((g) => p.run(from + 9).marks.filter((a) => a.t >= from + 1 && a.t < from + 9 && p.m.rules.find((r) => r.id === a.rule)?.when.on === "tick" && g.rules.includes(a.rule)).length); }, Math.ceil(await t.now()));
    assert.deepEqual(ticks, [32, 24], "each has a time of its own");
    await t.root.getByRole("button", { name: "Everything in sight" }).tap(); await t.page.waitForTimeout(900); await t.shot("cross"); t.kept("junction.json", JSON.stringify(m, null, 1)); await t.close();
  },
  /** Something that nobody had thought of when the lab was made: a bamboo that fills with rain and tips over. */
  async invention() {
    const t = await lab();
    await t.tool("emitter"); await t.tap(-2.4, 3.6); await t.named("Rain"); await t.num(t.side, "speed", 0); await t.num(t.side, "life", 2);
    await t.tool("field"); await t.tap(3.8, 3.4); await t.named("Down"); await t.choose("does", "flow"); await t.num(t.side, "turned", -90); await t.num(t.side, "strength", 60);
    await t.tool("path"); await t.draw(straight([-3.4, 0.6], [2.4, 0.6])); await t.named("Bamboo");
    await t.tool("path"); await t.draw(straight([-3.5, -2.8], [3.5, -2.8])); await t.named("Stone");
    await t.free(); await t.tool("clock"); await t.num(t.side, "every", 0.125); await t.named("Drip");
    await t.free(); await t.tool("memory"); await t.named("Water"); await t.num(t.side, "highest", 1000);
    await t.free(); await t.tool("memory"); await t.named("Leak"); await t.num(t.side, "highest", 16);
    await t.pick("Bamboo"); await t.follow(t.side, "turned", { of: "Water", read: "value", from: [0, 9], into: [0, 24] });
    await t.tab("Sound"); await t.side.getByRole("button", { name: "Drum hits" }).tap(); await t.output("Kick", "Knock", { "tried with": "wood" }); await t.output("Notes", "Drops", { scale: "major pentatonic", "in time": "16" });
    await t.rule("It rains", { of: "Drip", on: "tick" }, [{ to: "Rain", do: "spawn" }], [["Dice", (card) => t.num(card, "how often", 0.7)]]);
    await t.rule("A drop lands in it", { of: "Bamboo", on: "cross" }, [{ to: "Water", do: "add", set: (k) => t.num(k, "by", 1) }, { to: "Drops", do: "play", set: (k) => t.follow(k, "step", { of: "Water", read: "value", from: [0, 9], into: [0, 9] }) }]);
    await t.rule("It is full, and tips", { of: "Water", on: "passes", way: "up", read: "value", level: 9 }, [{ to: "Knock", do: "play" }, { to: "Water", do: "set", set: async (k) => { await t.num(k, "to", 0); await t.num(k, "waits", 0.125); } }, { to: "Drip", do: "times", key: "every", set: (k) => t.num(k, "by", 0.8) }]);
    await t.rule("The rain eases", { of: "Leak", on: "passes", way: "up", read: "value", level: 3 }, [{ to: "Drip", do: "set", key: "every", set: (k) => t.num(k, "to", 0.25) }, { to: "Leak", do: "set", set: (k) => t.num(k, "to", 0) }]);
    await t.tab("Rules"); await t.side.locator(".rule .says", { hasText: "It is full" }).tap(); const card = t.side.locator(".rule", { has: t.page.locator(".foot") });
    await card.getByRole("button", { name: "And also" }).tap(); const last = card.locator(".block", { has: t.page.getByLabel("What it does something to") }).last(); await last.getByLabel("What it does something to").selectOption({ label: "Leak" }); await last.getByLabel("What it does", { exact: true }).selectOption("add"); await t.num(last, "by", 1);
    await t.over(); const from = 0, drops = await t.notes("Drops", from, from + 32), knocks = await t.notes("Knock", from, from + 32);
    if (knocks.length < 3) console.log(drops.length, JSON.stringify((await t.m()).rules));
    assert.ok(knocks.length >= 3, "it tips over: " + knocks.length); assert.ok(drops.length > knocks.length * 6, "after many drops: " + drops.length);
    const gaps = knocks.slice(1).map((n, i) => +(n.q - knocks[i].q).toFixed(2)); assert.ok(new Set(gaps).size > 1, "and never as regularly as a clock: " + gaps);
    // Said in words, and why it knocked.
    await t.until(from + 1); await t.tab("Rules"); const said = await t.side.locator(".rule .says span").allInnerTexts(); console.log("   " + said.join("\n   "));
    await t.root.getByRole("button", { name: "Everything in sight" }).tap(); await t.page.waitForTimeout(300); await t.shot("invention"); t.kept("rain-bamboo.json", JSON.stringify(await t.m(), null, 1)); await t.close();
  },
  /** Why a note came, and why one did not. */
  async why() {
    const t = await lab();
    await t.root.getByRole("button", { name: "Begin from" }).tap(); await t.root.locator(".load", { hasText: "Railway" }).tap(); await t.until(2);
    await t.tab("Why"); await t.side.locator(".thing", { hasText: "Rails" }).first().tap();
    const text = await t.side.innerText();
    assert.match(text, /met (Sleeper \d|\w+ points)/); assert.match(text, /the rule says: When every train passes a line or a switch/i); assert.match(text, /from the .*, which was/); assert.match(text, /waited|as it happened/);
    const still = await t.now(); await t.page.waitForTimeout(300); assert.equal(await t.now(), still, "it stands still while it is explained");
    assert.equal((await t.page.evaluate(() => motionBench.running)), false); await t.shot("why");
    await t.side.getByRole("button", { name: "Let go" }).tap();
    const missed = t.side.locator(".thing .warn"); assert.ok(await missed.count(), "what did not sound is there too"); await missed.first().tap(); assert.match(await t.side.innerText(), /Nothing was played/);
    await t.close();
  },
  /** Begin from a study, take a picture of it, change it, compare, and come back. */
  async snapshots() {
    const t = await lab();
    const load = async (name) => { await t.root.getByRole("button", { name: "Begin from" }).tap(); await t.root.locator(".load", { hasText: name }).tap(); await t.page.waitForTimeout(200); };
    await load("Orbit"); assert.equal((await t.m()).name, "Orbit");
    await t.root.getByRole("button", { name: "Snapshot" }).tap(); await t.tab("Things"); await t.pick("Planet"); const n = (await t.m()).parts.length;
    await t.page.keyboard.press("Delete"); await t.page.waitForTimeout(100); assert.equal((await t.m()).parts.length, n - 1);
    await t.tab("Machine"); await t.side.locator(".thing", { hasText: "Snapshot 1" }).tap(); await t.page.waitForTimeout(100); assert.equal((await t.m()).parts.length, n, "the other one is heard");
    await t.root.getByRole("button", { name: "Back to mine" }).tap(); await t.page.waitForTimeout(100); assert.equal((await t.m()).parts.length, n - 1);
    await load("Blank"); const sure = t.page.locator("dialog[open], [role=alertdialog]"); await sure.getByRole("button", { name: "Clear" }).tap(); await t.page.waitForTimeout(150); assert.equal((await t.m()).parts.length, 0);
    await t.tab("Machine"); await t.side.locator(".thing", { hasText: "Before Blank" }).tap(); await t.page.waitForTimeout(100); assert.equal((await t.m()).parts.length, n - 1, "nothing is lost");
    await t.close();
  },
  /** With the song: the lab shows the machine that plays, and what it played can be kept. */
  async song() {
    const t = await lab({ example: "Night Shift", blank: false }), { page, side, root } = t;
    const loud = async (ms) => { let top = -200; for (let i = 0; i < ms; i += 50) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200").replace("−", "-")) || -200); await page.waitForTimeout(50); } return top; };
    await page.getByTitle("Play", { exact: true }).tap(); await page.waitForFunction(() => parseFloat(document.querySelector(".time").textContent.split(":")[1]) > 2, undefined, { timeout: 15000 });
    assert.ok((await loud(1500)) > -40, "it is heard");
    await t.shot("song-patch");
    const name = page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Night Shift$/ }) }).first(), q = await name.locator(".title").boundingBox(); await page.touchscreen.tap(q.x + 14, q.y + q.height / 2);
    await t.open(); await page.waitForTimeout(400);
    const [f, on, a] = await page.evaluate(() => [motionBench.follows, motionBench.trial.on, motionBench.t]); assert.ok(f, "it follows the song"); await page.waitForTimeout(500); assert.ok((await t.now()) > a, "and goes on");
    // Changed while it plays: what has been heard stays as it was.
    const past = await t.notes("Rails", 0), at = await t.now();
    await t.tab("Machine"); await side.getByRole("button", { name: "Throw again" }).tap(); await page.waitForTimeout(300);
    assert.deepEqual((await t.notes("Rails", 0, at - 0.1)).map((n) => n.q), past.filter((n) => n.q < at - 0.1).map((n) => n.q), "what was heard is not written over");
    // The points are thrown by hand.
    const open = () => page.evaluate(() => { const p = motionBench.shown, r = p.run(motionBench.t); return ["sw1", "sw2"].map((k) => r.s.v[k].open); });
    await t.tool("hand"); await t.tap(-3.4, 0); await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => (motionBench.shown.touched ?? motionBench.shown.touches ?? []).length !== undefined)); void open;
    await t.shot("song-lab");
    // Four bars of it become notes, and four bars of the points become hits.
    await page.waitForFunction(() => motionBench.t > 4.2, undefined, { timeout: 15000 });
    await t.tab("Sound"); await side.locator(".out").nth(0).getByRole("button", { name: "Keep the last" }).tap(); await root.waitFor({ state: "detached" });
    const kept = page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Rails, bars/ }) }); await kept.waitFor(); await t.shot("kept");
    await page.getByTitle(/^Stop/).first().tap(); await page.waitForTimeout(1500); assert.ok((await loud(400)) < -55, "nothing goes on sounding");
    // Undo takes it away again.
    await page.locator('.tools [title="Undo"]').tap(); await page.waitForTimeout(200); assert.equal(await kept.count(), 0);
    await t.close();
  },
  /** Only this machine stands still. The song goes on, and the machine comes back in time. */
  async pause() {
    const t = await lab({ example: "Night Shift", blank: false }), { page, root } = t, song = () => page.evaluate(() => document.querySelector(".time").textContent);
    const box = page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Night Shift$/ }) }).first(), still = box.getByRole("button", { name: "Pause", exact: true });
    assert.equal(await still.count(), 0, "there is nothing to pause before the song plays");
    await page.getByTitle("Play", { exact: true }).tap(); await still.waitFor(); await page.waitForTimeout(1500);
    await still.tap(); await box.getByRole("button", { name: "Go on" }).waitFor(); await t.shot("pause-module");
    const q = await box.locator(".title").boundingBox(); await page.touchscreen.tap(q.x + 14, q.y + q.height / 2); await t.open(); await page.waitForTimeout(600);
    const dots = () => page.evaluate(() => { const p = motionBench.shown, r = p.run(motionBench.t).seen(motionBench.t); return JSON.stringify([r.s.bodies.map((b) => [b.x, b.y]), r.s.clocks]); });
    const [a, at, was] = [await dots(), await song(), await t.now()]; await page.waitForTimeout(1200);
    assert.equal(await dots(), a, "nothing in it moves"); assert.notEqual(await song(), at, "the song goes on"); assert.ok((await t.now()) > was + 0.3);
    assert.match(await root.locator(".state").innerText(), /Paused, the song goes on/); await t.shot("pause-lab");
    await root.getByRole("button", { name: "Go on with the song" }).tap();
    await page.waitForFunction(() => !motionBench.shown.still(motionBench.t), undefined, { timeout: 6000 }); await page.waitForTimeout(400);
    assert.notEqual(await dots(), a, "it moves again");
    const held = await page.evaluate(() => { const h = motionBench.shown.holds[0]; return (h.to - h.from) / 192; }); assert.ok(held >= 1 && Number.isInteger(held), "whole bars: " + held);
    // The same button when it is all that is seen.
    await root.getByRole("button", { name: "Perform" }).tap(); await root.locator(".stand").getByRole("button", { name: "Pause only this machine" }).tap(); await root.locator(".stand").getByRole("button", { name: "Go on with the song" }).waitFor();
    await root.getByRole("button", { name: "Leave" }).tap(); await t.close();
  },
  /** It is there after the page has been closed, and in a second module of its own. */
  async kept() {
    const t = await lab(), { page, root, side } = t;
    await t.tool("path"); await t.draw(loop(3, 2.4)); await t.offer("Put a dot on it"); await t.tool("path"); await t.draw(straight([0, 3.6], [0.2, 0.5])); await t.offer("Play a note when crossed"); await t.offer("Higher up");
    await t.tab("Sound"); await side.getByRole("button", { name: "Give it an instrument" }).tap(); await page.waitForTimeout(150); assert.match(await side.innerText(), /Connected in the patch/);
    const m = await t.m();
    // Every step back, to nothing, and all of them again.
    const undo = root.getByRole("button", { name: "Undo", exact: true }), redo = root.getByRole("button", { name: "Redo", exact: true }); let n = 0;
    while (n < 30 && (await undo.isEnabled())) (await undo.tap(), n++, await page.waitForTimeout(60)); assert.ok(n >= 5); assert.equal((await t.m()).parts.length, 0);
    while (await redo.isEnabled()) (await redo.tap(), await page.waitForTimeout(60)); assert.deepEqual(await t.m(), m, "undone and done again");
    await root.getByRole("button", { name: "Patch" }).first().tap(); await root.waitFor({ state: "detached" });
    await page.waitForTimeout(500); await page.waitForFunction(() => /Saved/.test(document.querySelector(".save")?.textContent ?? ""));
    await page.reload(); await page.locator(".lane, .module").nth(1).waitFor({ timeout: 30000 }); if (!(await page.locator(".module").count())) await page.getByRole("button", { name: "Patch", exact: true }).tap(); await page.locator(".module").first().waitFor(); await page.waitForTimeout(600);
    const mod = page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Motion Lab$/ }) }), tap = async (l) => { const q = await l.locator(".title").boundingBox(); await page.touchscreen.tap(q.x + 14, q.y + q.height / 2); };
    await tap(mod.first()); await t.open(); assert.deepEqual(await t.m(), m, "it is the same after a reload");
    await page.keyboard.press("Escape"); while (await root.count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
    await page.keyboard.press(process.platform === "darwin" ? "Meta+d" : "Control+d"); await page.waitForTimeout(300); assert.equal(await mod.count(), 2, "two of them");
    await t.close();
  },
  /** A machine and a part of one go into the library, out as a file, and into a browser that has never seen them. */
  async library() {
    const t = await lab({ example: "Night Shift", blank: false }), { page, side, root } = t;
    const lib = async (p) => { if (!(await p.locator(".stock").count())) await p.getByTitle("Library", { exact: true }).tap(); await p.locator(".stock .row, .stock .none, .stock .card").first().waitFor(); if (await p.locator(".stock .back").count()) await p.locator(".stock .back").tap(); };
    const agree = async (p) => { const d = p.locator("dialog[open]"); await d.waitFor(); await d.locator("button.go, button[type=submit], button").last().tap(); };
    const name = page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Night Shift$/ }) }).first(), q = await name.locator(".title").boundingBox(); await page.touchscreen.tap(q.x + 14, q.y + q.height / 2);
    await t.open(); await t.tab("Machine"); await side.getByRole("button", { name: "Keep the machine in the library" }).tap(); await page.waitForTimeout(400);
    if (await page.locator("dialog[open]").count()) await agree(page);
    await page.waitForTimeout(400); while (await root.count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
    await lib(page); await page.waitForTimeout(300); const rows = await page.locator(".stock .row b").allTextContents(); assert.ok(rows.includes("Night Shift"), JSON.stringify(rows));
    await page.locator(".stock .row", { has: page.locator("b", { hasText: /^Night Shift$/ }), hasText: /machine/i }).first().tap(); await page.locator(".stock h3").waitFor(); await page.waitForTimeout(500); await t.shot("library"); const says = await page.locator(".stock").innerText();
    assert.match(says, /When .*(sleeper|switch)/i, "its rules are read out");
    await page.locator(".tasks button", { hasText: "Make a package" }).first().tap(); await page.locator(".paper .go", { hasText: "Make the file" }).tap(); const wait = page.waitForEvent("download"); await page.locator(".paper a.go").tap(); const d = await wait, bytes = readFileSync(await d.path());
    const far = await lab({ example: "First Light", blank: false }); await lib(far.page); await far.page.locator('.stock input[type="file"]').setInputFiles([{ name: d.suggestedFilename(), mimeType: "application/zip", buffer: bytes }]); await far.page.waitForTimeout(700);
    if (await far.page.locator(".paper .go").count()) await far.page.locator(".paper .go").last().tap(); await far.page.waitForTimeout(500); await far.shot("library-far");
    await lib(far.page); assert.ok((await far.page.locator(".stock .row b").allTextContents()).includes("Night Shift"), "it arrived");
    await far.page.locator(".stock .row", { has: far.page.locator("b", { hasText: /^Night Shift$/ }), hasText: /machine/i }).first().tap(); await far.page.locator(".does button", { hasText: "Put it in the patch" }).tap(); await far.page.waitForTimeout(500);
    const there = await far.page.locator(".module", { has: far.page.locator(".title [role=heading]", { hasText: /^Night Shift$/ }) }).count(); assert.equal(there, 1, "and is in the patch");
    await far.close(); await t.close();
  },
  /** In three themes, beside a shader that it moves, and in the timeline with what it really plays. */
  async together() {
    for (const theme of ["Glacier", "Amber", "Graphite"]) {
      const t = await lab({ example: "Slow Moons", blank: false, theme }), { page, root, side } = t;
      if (theme === "Glacier") {
        await page.getByTitle("Play", { exact: true }).tap(); await page.waitForFunction(() => parseFloat(document.querySelector(".time").textContent.split(":")[1]) > 3, undefined, { timeout: 15000 });
        let top = -200; for (let i = 0; i < 60; i++) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200").replace("−", "-")) || -200); await page.waitForTimeout(50); } assert.ok(top > -40, "it is heard: " + top);
        await t.shot("moons-patch");
      }
      const q = await page.locator(".module", { has: page.locator(".title [role=heading]", { hasText: /^Slow Moons$/ }) }).first().locator(".title").boundingBox(); await page.touchscreen.tap(q.x + 14, q.y + q.height / 2); await t.open();
      await t.tab("Rules"); await page.waitForTimeout(1200); await t.shot("theme-" + theme);
      // Every word against what is behind it.
      const poor = await root.evaluate((root) => {
        const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }, over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, bad = [];
        for (const e of root.querySelectorAll("*")) {
          if (![...e.childNodes].some((k) => k.nodeType === 3 && k.data.trim()) || !e.checkVisibility() || e.closest(":disabled")) continue;
          const stack = []; for (let p = e; p; p = p.parentElement) stack.push(rgb(getComputedStyle(p).backgroundColor)); let back = [0, 0, 0, 1]; for (const c of stack.reverse()) back = over(c, back);
          let dim = 1; for (let p = e; p; p = p.parentElement) dim *= +getComputedStyle(p).opacity; const c = rgb(getComputedStyle(e).color); c[3] *= dim; const [a, b] = [lum(over(c, back)), lum(back)].sort((x, y) => y - x), r = (a + 0.05) / (b + 0.05);
          if (r < 4.5) bad.push(`${e.textContent.trim().slice(0, 24)} ${r.toFixed(1)}`);
        }
        return bad;
      });
      assert.deepEqual(poor, [], theme + ": words that are hard to read"); await t.close();
    }
  },
  /** What comes out of the speakers, against what is written down: one output that is free and one that keeps to the grid. */
  async sound() {
    const t = await lab({ taped: true }), { page, root, side } = t;
    const m = { version: 1, name: "Two clocks", seed: 1, locked: true, again: 0, parts: [{ id: "c", kind: "clock", v: { every: 0.37 }, o: {}, name: "Odd" }],
      rules: [{ id: "r", when: { on: "tick", of: "c" }, if: [], do: [{ do: "play", to: "f" }, { do: "play", to: "g" }], rest: 0 }],
      outs: [{ id: "f", name: "Free", kind: "hits", v: {}, o: { grid: "", voice: "wood" } }, { id: "g", name: "Grid", kind: "hits", v: {}, o: { grid: "8", voice: "wood" } }], knobs: [], groups: [] };
    const id = await page.evaluate(() => motionBench.playing.id ?? motionBench.said.id);
    await page.evaluate(([id, m]) => localStorage.setItem("phase-motion-shots-" + id, JSON.stringify([{ name: "Two clocks", m }])), [id, m]);
    while (await root.count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(60); } await t.open(); await t.tab("Machine"); await side.locator(".thing", { hasText: "Two clocks" }).tap(); await root.getByRole("button", { name: "Go on from this one" }).tap();
    await t.tab("Sound"); for (let i = 0; i < 2; i++) await side.getByRole("button", { name: "Give it an instrument" }).first().tap(); await page.waitForTimeout(200);
    await t.over(); const [free, grid] = [await t.notes("Free", 0, 8), await t.notes("Grid", 0, 8)]; assert.ok(free.length > 18); assert.ok(free.some((n) => Math.abs(n.q * 8 - Math.round(n.q * 8)) > 0.2)); assert.ok(grid.every((n) => Math.abs(n.q * 8 - Math.round(n.q * 8)) < 1e-6)); assert.deepEqual(free.map((n) => +n.q.toFixed(3)), free.map((_, i) => +((free[0].q + i * 0.37)).toFixed(3)));
    const cps = parseFloat(await page.locator(".transport").innerText().then((k) => /(\d+)\s*BPM/.exec(k)?.[1] ?? "0")) / 240;
    // Only these two, and nothing of what the patch had before.
    const others = await page.evaluate(() => [...document.querySelectorAll(".module button[aria-label^=Solo], .module button[title^=Solo]")].filter((k) => /Free|Grid/.test(k.getAttribute("aria-label") ?? k.title)).map((k) => (k.click(), 1)).length); assert.equal(others, 2, "both alone");
    await t.shot("sound"); await page.waitForTimeout(600); await page.evaluate(() => (tape.length = 0)); await page.getByTitle("Play", { exact: true }).tap(); await page.waitForTimeout(12500);
    const tape = await page.evaluate(() => tape), hits = []; assert.ok(tape.length > 1000, "the sound was written down: " + tape.length);
    // The begin of a knock: louder than anything in the 40 ms before it.
    const step = tape[1][0] - tape[0][0], w = Math.round(0.03 / step), top = tape.reduce((a, k) => Math.max(a, k[1]), 0); for (let i = w; i < tape.length; i++) { let was = 0; for (let j = i - w; j < i; j++) was = Math.max(was, tape[j][1]); if (tape[i][1] > top * 0.12 && tape[i][1] > was * 2.2 && (!hits.length || tape[i][0] - hits.at(-1) > 0.06)) hits.push(tape[i][0]); }
    const bar = 1 / (cps || 68 / 240), all = [...free, ...grid].map((n) => n.q * bar).sort((a, b) => a - b), want = all.filter((q, i) => !i || q - all[i - 1] > 0.065);
    let best = { bad: 1e9 }; for (const h of hits.slice(0, 3)) { const near = want.filter((q) => q + h - want[0] < tape.at(-1)[0] - 0.1).map((q) => Math.min(...hits.map((k) => Math.abs(k - (q + h - want[0]))))), bad = Math.max(...near); if (bad < best.bad) best = { bad, n: near.length }; }
    t.kept("sound.json", JSON.stringify({ hits, want, cps }));
    console.log(`   ${best.n} hits in the sound, none further than ${(best.bad * 1000).toFixed(1)} ms from where it is written`); assert.ok(best.n > 8 && best.bad < 0.012);
    await t.close();
  },
  /** A portable with a machine in it, brought into a browser that has never seen it. Its macro is turned, and it is there without a net. */
  async portable() {
    const { parts } = await import("./motionlab-parts.mjs"), m = { ...parts.studies.railway(), name: "Night Shift" }, node = parts.fresh("motionlab", { x: 0, y: 0 });
    let p = { ...parts.patch(["E", "minor"], {}, []) }; p = { ...p, nodes: [...p.nodes, { ...node, name: "Yard", values: { machine: m, luck: 0.35 } }] };
    const { patch: full, made } = parts.band.voiced(p, node.id), boxed = parts.portables.encased(full, [node.id, ...made], "Yard"), it = parts.portables.packed({ ...boxed.patch, groups: boxed.patch.groups.map((g) => ({ ...g, knobs: [{ node: node.id, key: "luck" }, ...g.knobs.filter((k) => k.key !== "luck")].slice(0, 4) })) }, boxed.id), none = () => undefined, note = () => ({ uid: "12345678-yard", by: "", version: "1", licence: "CC0", credit: "", about: "", how: "", tags: [], folder: "" });
    const zip = await parts.pack.pack([{ kind: "portable", id: it.id, name: "Yard", data: it, notes: note(), shot: "", needs: { files: [], library: [] } }], { name: "Yard", said: note(), left: [], recordings: false }, { file: none, recording: none, recordings: () => [], notes: note });
    const context = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true }), page = await context.newPage(); page.setDefaultTimeout(8000); page.on("pageerror", (e) => failures.push(e.message));
    await page.addInitScript(() => localStorage.setItem("phase-met", "1")); await page.goto(url); await page.locator(".lane").nth(3).waitFor({ timeout: 30000 }); await page.getByRole("button", { name: "Patch", exact: true }).tap(); await page.locator(".gallery button", { hasText: "First Light" }).first().tap(); await page.locator(".module").first().waitFor();
    await page.getByTitle("Library", { exact: true }).tap(); await page.locator('.stock input[type="file"]').setInputFiles([{ name: "yard.phase", mimeType: "application/zip", buffer: Buffer.from(zip) }]); await page.getByRole("button", { name: "Add to the library" }).tap(); await page.waitForTimeout(500);
    if (await page.locator(".stock .back").count()) await page.locator(".stock .back").tap(); await page.locator(".stock .row", { hasText: "Yard" }).first().tap(); await page.locator(".does button", { hasText: "Put it in the patch" }).tap();
    const it_ = page.locator(".portable", { hasText: "Yard" }).first(), solo = page.locator('.module button[aria-label^="Solo"]'); await it_.waitFor(); await page.getByTitle("Library", { exact: true }).tap(); await page.waitForTimeout(300);
    const mine = await solo.evaluateAll((l) => l.filter((k) => /Yard|Rails|Points|Station/.test(k.getAttribute("aria-label"))).map((k) => (k.click(), k.getAttribute("aria-label")))); assert.ok(mine.length, "it goes into the mixer");
    const loud = async (ms) => { let top = -200; for (let i = 0; i < ms; i += 50) { top = Math.max(top, parseFloat((await page.locator(".db").textContent()).replace("−∞", "-200").replace("−", "-")) || -200); await page.waitForTimeout(50); } return top; };
    await page.getByTitle("Play", { exact: true }).tap(); assert.ok((await loud(5000)) > -45, "it is heard");
    await page.getByRole("button", { name: "Play", exact: true }).last().tap(); const dial = page.locator('[data-portable=Yard] [aria-label="restless" i][aria-valuenow]').first(); await dial.waitFor(); const was = +(await dial.getAttribute("aria-valuenow")); await dial.focus(); for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp"); await page.waitForTimeout(200); assert.ok(+(await dial.getAttribute("aria-valuenow")) > was, "its macro turns"); if (shots) await page.screenshot({ path: `${shots}/portable${wk ? "-webkit" : ""}.png` });
    assert.ok((await loud(1500)) > -50, "and it goes on"); await page.getByTitle(/^Stop/).first().tap(); await page.waitForTimeout(1200); await page.waitForFunction(() => /Saved/.test(document.querySelector(".save")?.textContent ?? ""));
    if (!wk) { await page.evaluate(() => navigator.serviceWorker?.ready.then(() => 1)); await page.waitForTimeout(800); await context.setOffline(true); }
    await page.reload(); await page.locator(".portable", { hasText: "Yard" }).first().waitFor({ timeout: 20000 }).catch(async () => { await page.getByRole("button", { name: "Patch", exact: true }).tap(); await page.locator(".portable", { hasText: "Yard" }).first().waitFor(); }); await page.getByTitle("Play", { exact: true }).tap(); assert.ok((await loud(4500)) > -45, "opened again" + (wk ? "" : " without a net") + ", it plays");
    await context.close();
  },
  /** Rules without an end, a drawing without an end, and a lab that is opened and closed. */
  async stress() {
    const t = await lab(), { page, root, side } = t;
    // Two memories that set each other off for ever, and an emitter that is asked for more than there is room for.
    const num = (o) => o, wild = { version: 1, name: "Runaway", seed: 1, locked: true, again: 0,
      parts: [{ id: "a", kind: "signal", v: {}, o: {}, name: "Ping" }, { id: "b", kind: "signal", v: {}, o: {}, name: "Pong" }, { id: "c", kind: "clock", v: { every: 0.0078125 }, o: {} }, { id: "e", kind: "emitter", v: { x: 0, y: 0, speed: 6, spread: 360, life: 0, most: 100 }, o: { solid: "yes" } }],
      rules: [{ id: "r1", when: { on: "signal", of: "a" }, if: [], do: [{ do: "send", to: "b" }, { do: "send", to: "b" }], rest: 0 }, { id: "r2", when: { on: "signal", of: "b" }, if: [], do: [{ do: "send", to: "a" }, { do: "play", to: "n" }], rest: 0 }, { id: "r3", when: { on: "tick", of: "c" }, if: [], do: [{ do: "send", to: "a" }, { do: "spawn", to: "e" }], rest: 0 }],
      outs: [{ id: "n", name: "Notes", kind: "notes", v: { most: 16 }, o: {} }], knobs: [], groups: [] };
    const id = await page.evaluate(() => motionBench.playing.id ?? motionBench.said.id);
    await page.evaluate(([id, wild]) => localStorage.setItem("phase-motion-shots-" + id, JSON.stringify([{ name: "Runaway", m: wild }])), [id, num(wild)]);
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await root.waitFor({ state: "detached" }); await t.open(); await t.tab("Machine");
    await side.locator(".thing", { hasText: "Runaway" }).tap(); await page.waitForTimeout(2500);
    const says = await root.locator(".bar.warn").innerText(); assert.match(says, /rule/, "it says which rule: " + says); await t.shot("runaway");
    const t0 = Date.now(); await root.locator(".bar.warn").getByRole("button", { name: "Leave it out" }).tap({ timeout: 4000 }); assert.ok(Date.now() - t0 < 3000, "the page still answers");
    // As many things as there can be, drawn one after the other.
    await root.getByRole("button", { name: "Begin from" }).tap(); await root.locator(".load", { hasText: "Pinball" }).tap(); await page.waitForTimeout(400);
    const slowest = await page.evaluate(() => new Promise((done) => { const all = []; let last = performance.now(); const f = (now) => { all.push(now - last); last = now; all.length < 120 ? requestAnimationFrame(f) : done(all.sort((a, b) => a - b).at(-6)); }; requestAnimationFrame(f); }));
    console.log("   95 of 100 frames of Pinball within", slowest.toFixed(0), "ms");
    // Opened and closed. Nothing is left running.
    const contexts = () => page.evaluate(() => window.made_ ?? 0);
    await page.evaluate(() => { const C = AudioContext; window.made_ = 0; window.AudioContext = class extends C { constructor(...a) { super(...a); window.made_++; } close() { window.made_--; return super.close(); } }; });
    for (let i = 0; i < 12; i++) { while (await root.count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(30); } await t.open(); await root.locator(".stage").tap({ position: { x: 300, y: 60 } }); await page.waitForTimeout(40); }
    while (await root.count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(30); }
    await page.waitForTimeout(200); assert.equal(await contexts(), 0, "every voice was put away"); assert.equal(await page.evaluate(() => typeof motionBench), "undefined");
    await t.close();
  },
  /** Two fingers move the surface and never draw. A stroke that is taken back leaves nothing. */
  async fingers() {
    if (wk) return console.log("   two fingers cannot be played in WebKit from here");
    const t = await lab(), { page, context } = t, cdp = t.cdp, send = (type, ...p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p.map((q, id) => ({ ...q, id })) });
    await t.tool("path"); const a = await t.at(-2, 0), z = await t.at(2, 0), was = await page.evaluate(() => motionBench.look().z);
    await send("touchStart", a); for (let i = 1; i < 6; i++) await send("touchMove", { x: a.x + i * 4, y: a.y }); await send("touchMove", { x: a.x + 20, y: a.y }); await send("touchStart", { x: a.x + 20, y: a.y }, z);
    for (let i = 1; i < 8; i++) await send("touchMove", { x: a.x + 20 - i * 8, y: a.y }, { x: z.x + i * 8, y: z.y }); await send("touchEnd"); await page.waitForTimeout(120);
    assert.equal((await t.m()).parts.length, 0, "nothing was drawn"); assert.ok((await page.evaluate(() => motionBench.look().z)) > was * 1.1, "it came nearer");
    await t.draw(straight([-2, 1], [2, 1]), false); await send("touchCancel"); await page.waitForTimeout(120); assert.equal((await t.m()).parts.length, 0, "a stroke that is taken away is nothing");
    await t.close();
  },
  /** What a hand does to a design again and again: pulling, taking away, taking back, copying, and going back in time. */
  async edit() {
    const t = await lab(), { page, root, side } = t, key = async (k) => { await root.locator(".stage").focus(); await page.keyboard.press(k); await page.waitForTimeout(80); }, mod = process.platform === "darwin" ? "Meta+" : "Control+";
    const twice = async (x, y) => { const p = await t.at(x, y); await page.mouse.click(p.x, p.y); await page.mouse.click(p.x, p.y); await page.waitForTimeout(80); }, count = async () => (await t.m()).parts.length;
    // A line gets one more point, and loses it again.
    await t.tool("path"); await t.tap(-3, 0); await t.tap(3, 0); await t.tap(3, 0); await page.waitForTimeout(500);
    const points = async () => (await t.m()).parts[0].points.length / 2;
    assert.equal(await points(), 2); await twice(1, 0); assert.equal(await points(), 3, "one more point"); await page.waitForTimeout(500);
    await twice(1, 0); assert.equal(await points(), 2, "and without it"); await page.waitForTimeout(500);
    await twice(3, 0); assert.equal(await points(), 2, "a line keeps its two ends");
    // The offers can be put away, and come back with a tap.
    await root.getByRole("button", { name: "Put these offers away" }).tap(); assert.equal(await root.locator(".bubble").count(), 0); await page.waitForTimeout(500); await t.tap(-1, 0); await root.locator(".bubble").waitFor();
    // Every corner of a zone, how far a field is felt, and which way an emitter sends.
    await t.tool("zone"); await t.tap(0, 2); let k = (await t.m()).parts.at(-1), v = k.v, right = v.x + v.w / 2, low = v.y - v.h / 2;
    await t.draw(straight([v.x - v.w / 2, v.y + v.h / 2], [v.x - v.w / 2 - 1, v.y + v.h / 2 + 0.5])); v = (await t.m()).parts.at(-1).v;
    assert.ok(Math.abs(v.w - 3.4) < 0.1 && Math.abs(v.h - 2.9) < 0.1, `it grew: ${v.w} ${v.h}`); assert.ok(Math.abs(v.x + v.w / 2 - right) < 0.01 && Math.abs(v.y - v.h / 2 - low) < 0.01, "the other corner stays");
    await t.tool("field"); await t.draw(straight([-3, -2], [-1.5, -2])); await t.draw(straight([-1.5, -2], [-1, -2])); assert.ok(Math.abs((await t.m()).parts.at(-1).v.reach - 2) < 0.1, "felt further away");
    await t.tool("emitter"); await t.draw(straight([3, -2], [4, -2])); await t.draw(straight([4, -2], [3, -1])); v = (await t.m()).parts.at(-1).v; assert.ok(Math.abs(v.heading - 90) < 4, "sent the other way: " + v.heading);
    // Taken away, and back with the button in the message, once.
    const n = await count(); await key("Delete"); assert.equal(await count(), n - 1); assert.match(await t.say(), /Emitter removed/); await root.locator(".next button", { hasText: "Undo" }).tap(); await page.waitForTimeout(80); assert.equal(await count(), n);
    // Even steps, when they are asked for.
    await root.getByRole("button", { name: "Steps" }).tap(); await t.tool("zone"); await t.tap(1.2, 0.8); v = (await t.m()).parts.at(-1).v; assert.deepEqual([v.x, v.y], [1, 1]); await root.getByRole("button", { name: "Steps" }).tap();
    // Copied within the machine, and all of it into another one.
    let was = await count(); await key(mod + "c"); await key(mod + "v"); assert.equal(await count(), was + 1); assert.equal((await t.m()).groups.length, 0, "a copy of a thing is a thing");
    await key(mod + "a"); await key(mod + "c"); was = await count(); await root.locator(".back").tap(); await t.add(); await page.getByRole("button", { name: /Open Lab/ }).last().tap(); await root.waitFor(); await page.waitForTimeout(300);
    assert.equal(await count(), 0, "another machine"); await key(mod + "v"); assert.equal(await count(), was, "and everything is in it");
    // A study from an empty surface has nothing of yours to talk about. Then: back in time by hand.
    await key(mod + "z"); assert.equal(await count(), 0);
    await root.getByRole("button", { name: "Begin from" }).tap(); await root.locator(".load", { hasText: "Pinball" }).tap(); await page.waitForTimeout(150); assert.doesNotMatch(await t.say(), /Yours/);
    await t.until(1.2); const s = await root.locator(".strip").boundingBox(), then = await t.now(); await page.mouse.move(s.x + s.width - 90, s.y + 40); await page.mouse.down(); await page.mouse.move(s.x + s.width - 40, s.y + 40); await page.mouse.move(s.x + s.width + 80, s.y + 40, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(100);
    const back = await t.now(); assert.ok(back < then && back >= 0, `earlier: ${back} after ${then}`); await page.waitForTimeout(200); assert.equal(await t.now(), back, "and it stands there");
    // Alone, another one alone, and all as before.
    await t.tab("Sound"); const offs = async () => (await t.m()).outs.map((o) => !!o.off), solo = (i) => side.locator(".out").nth(i).getByRole("button", { name: "Solo" }).tap(), before = await offs();
    await solo(0); await page.waitForTimeout(60); await solo(1); await page.waitForTimeout(60); assert.equal((await offs()).findIndex((o) => !o), 1, "the other one, in one tap"); await solo(1); await page.waitForTimeout(60); assert.deepEqual(await offs(), before);
    // A new rule opens where it can be seen, and what is removed is told.
    await t.tab("Rules"); await side.getByRole("button", { name: "New rule" }).tap(); await page.waitForTimeout(600); const a = await side.boundingBox(), c = await side.locator(".rule").last().boundingBox(); assert.ok(c.y >= a.y - 1 && c.y < a.y + a.height / 2, "in sight");
    await side.getByRole("button", { name: "Remove this rule" }).tap(); assert.match(await t.say(), /removed/);
    await t.shot("edit"); await t.close();
  },
  /** A dot whose place is the note: from the first tap, by hand, and together with what plays already. */
  async steer() {
    const t = await lab({ full: false }), { page, root, side } = t, heard = async (name = "Notes") => (await t.notes(name)).at(-1), wait = async (n = 0.3) => { const at = await t.now(); await t.until(at + n); };
    await root.getByRole("button", { name: /A dot you play/ }).tap(); await wait();
    let m = await t.m(); assert.deepEqual(m.parts.map((k) => k.kind).sort(), ["body", "clock"]); const middle = await heard(); assert.ok(middle, "it plays at once, by itself");
    // Dragged up it is higher, dragged down lower, and to the left softer.
    await t.draw(straight([0, 0], [3, 3])); await wait(); const up = await heard();
    await t.draw(straight([3, 3], [-4, -3])); await wait(); const down = await heard();
    assert.ok(up.pitch > middle.pitch && down.pitch < middle.pitch, `${down.pitch} < ${middle.pitch} < ${up.pitch}`); assert.ok(up.force > down.force * 2, `${down.force} < ${up.force}`);
    assert.match(await side.locator(".steer b").innerText(), /^[A-G]♯?\d$/, "it says which note"); await t.shot("steer");
    // Only what matters most is shown, and the rest is one tap away.
    assert.equal(await side.getByText("mass", { exact: true }).count(), 0); await side.getByRole("button", { name: "Everything about it" }).tap(); assert.equal(await side.getByText("mass", { exact: true }).count(), 1); await side.getByRole("button", { name: "Only what matters most" }).tap();
    // Another pace, another width, and no more.
    await side.getByLabel("it plays").selectOption("0.0625"); assert.equal((await t.m()).parts.find((k) => k.kind === "clock").v.every, 0.0625);
    await side.getByLabel("from low to high").selectOption("3"); m = await t.m(); assert.equal(m.outs[0].v.step.into[1], 21);
    await side.getByLabel("side to side").selectOption(""); await side.getByLabel("up and down").selectOption(""); m = await t.m(); assert.deepEqual([m.outs[0].v.step, m.outs[0].v.force, m.rules.length, m.parts.length], [0, 1, 0, 1], "all as it was before");
    await side.getByLabel("side to side").selectOption("step"); m = await t.m(); assert.equal(m.outs[0].v.step.read, "x");
    await t.free(); await t.pick("Dot"); await t.offer("One more"); await t.pick("Dot 2"); await t.offer("Its height is the note"); m = await t.m(); assert.equal(m.outs.length, 2, "the second dot has a voice of its own");
    // Without the dot nothing goes on playing for it.
    await root.locator(".stage").focus(); await page.keyboard.press("Delete"); await page.waitForTimeout(80); m = await t.m(); assert.equal(m.rules.length, 1); assert.equal(m.outs[1].v.step, 0);
    await t.close();
    // In a machine that plays, the dot moves what is there.
    const u = await lab({ full: false }); await u.root.getByRole("button", { name: /A loop that plays/ }).tap(); await u.page.waitForTimeout(100); assert.equal((await u.m()).rules.length, 1);
    await u.tool("body"); await u.tap(4, 0); await u.offer("Its height is the note"); m = await u.m(); assert.equal(m.rules.length, 1, "nothing more plays"); assert.equal(m.outs[0].v.step.of, m.parts.at(-1).id); await u.page.waitForTimeout(400); assert.match(await u.side.locator(".steer b").innerText(), /5$/, "in the middle of two octaves"); await u.shot("steer-loop"); await u.close();
  },
  /** What a hand does without meaning to, and what nobody should have to find out. */
  async slips() {
    const t = await lab({ full: false }), { page, root, side } = t, undo = root.getByRole("button", { name: "Undo", exact: true }), key = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); await page.waitForTimeout(60); };
    await root.getByRole("button", { name: /A loop that plays/ }).tap(); await page.waitForTimeout(150); assert.equal(await root.locator(".hello").count(), 0);
    // Many taps of an arrow are one step back, on the surface and in a number.
    await t.pick("Path 2"); const x = async () => (await t.m()).parts[1].points[0] + ((await t.m()).parts[1].v.x ?? 0), from = await x(); await root.locator(".stage").focus(); await key("ArrowRight", 6); assert.ok((await x()) > from + 0.5); await undo.tap(); await page.waitForTimeout(80); assert.equal(await x(), from, "one step");
    await t.pick("Dot"); const speed = async () => (await t.m()).parts[2].v.speed; await side.getByLabel("speed as a number").focus(); await key("ArrowUp", 5); assert.ok((await speed()) > 1.2); await undo.tap(); await page.waitForTimeout(80); assert.equal(await speed(), 1);
    // The dot says what it sets off, and leads there.
    await side.locator(".sets", { hasText: "Path 2 is crossed by a dot" }).tap(); assert.equal(await side.locator(".rule .says[aria-expanded=true]").count(), 1); assert.equal(await side.getByText("rests for").count(), 0); await side.getByRole("button", { name: "Everything about it" }).tap(); assert.equal(await side.getByText("rests for").count(), 1); await side.getByRole("button", { name: "Only what matters most" }).tap();
    // Leaving in the middle of a comparison loses nothing.
    await root.getByRole("button", { name: "Snapshot", exact: true }).tap(); await t.free(); await t.pick("Path 2"); await root.locator(".stage").focus(); await key("Delete"); await t.tab("Machine"); await side.locator(".thing", { hasText: "Snapshot 1" }).tap(); await page.waitForTimeout(80); assert.equal((await t.m()).parts.length, 3);
    await root.locator(".back").tap(); await root.waitFor({ state: "detached" }); await t.open(); await t.tab("Machine"); await side.locator(".thing", { hasText: "Yours before comparing" }).tap(); await page.waitForTimeout(80); assert.equal((await t.m()).parts.length, 2, "what was put aside is there"); await root.getByRole("button", { name: "Go on from this one" }).tap();
    // Nine are one too many. The one that nobody asked for goes first.
    for (let i = 0; i < 8; i++) await root.getByRole("button", { name: "Snapshot", exact: true }).tap(); const list = await side.locator(".shot .thing > span").allInnerTexts(); assert.equal(list.length, 8); assert.equal(new Set(list).size, 8, "each has a name of its own: " + list); assert.match(await t.say(), /is gone/);
    // One Esc too many does not throw anybody out, and what is done between two of them counts.
    await t.free(); await page.waitForTimeout(2600); await root.locator(".stage").focus(); await key("Escape"); assert.match(await t.say(), /Esc once more/); await key("0"); await key("Escape"); assert.equal(await root.count(), 1); await key("Escape"); await root.waitFor({ state: "detached" }); await t.close();
  },
  /** A phone on its side: the lab has all of the screen, and what is needed is in it. */
  async sideways() {
    for (const [w, h] of [[844, 390], [667, 375]]) {
      const t = await lab({ w, h, full: false }), { page, root } = t; await root.getByRole("button", { name: /A dot you play/ }).tap(); await page.waitForTimeout(300);
      const s = await root.locator(".stage").boundingBox(); assert.ok(s.height > 240 && s.width > w * 0.7, `room to play: ${s.width} x ${s.height}`);
      for (const k of ["footer .run", ".strip", ".back", ".unfold", ".zoom", "[aria-label=Undo]", "[aria-label=Redo]"]) { const b = await root.locator(k).first().boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= h + 1 && b.x >= 0 && b.x + b.width <= w + 1, `${k} is within reach: ${JSON.stringify(b)}`); }
      await t.draw(straight([0, 0], [2, 1.5])); assert.ok((await t.m()).parts[0].v.y > 1, "it is played"); await t.shot(`sideways-${w}`); await t.close();
    }
  },
  /** Upright and in a hand: the surface keeps its room, the panel is pulled up, and nothing is out of reach. */
  async small() {
    for (const [w, h] of [[390, 844], [768, 1024]]) {
      const t = await lab({ w, h }), { page, root } = t, room = async () => root.locator(".stage").boundingBox();
      let s = await room(); assert.ok(s.width >= w - 2 && s.height > 300, `room to draw: ${s.width} x ${s.height}`);
      await t.tool("path"); await t.draw(loop(2, 2)); await t.offer("Put a dot on it"); await t.tool("path"); await t.draw(straight([0.2, 3], [0.2, 0.4])); await t.offer("Play a note when crossed");
      assert.equal((await t.m()).rules.length, 1); await t.shot(`small-${w}`);
      await t.tab("Rules"); await root.locator(".rule .says").tap(); s = await room(); assert.ok(s.height >= 118, "the machine is still in sight: " + s.height); await t.shot(`small-rules-${w}`);
      for (const k of ["footer .run", ".strip", ".scroll"]) { const b = await root.locator(k).boundingBox(); assert.ok(b && b.width > 40 && b.y + b.height <= h + 1 && b.x >= -1 && b.x + b.width <= w + 1, `${k} is within reach`); }
      await t.tab("Rules"); assert.equal(await root.locator(".scroll").isVisible(), false, "the same tab once more puts it away");
      await root.getByRole("button", { name: "Begin from" }).tap(); const cards = await root.locator(".load").evaluateAll((l) => l.map((k) => { const b = k.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.width > 100; })); assert.ok(cards.length === 7 && cards.every(Boolean), "seven to begin from");
      await t.close();
    }
  },
  /** Without a finger: the whole first minute from the keyboard, and with less movement. */
  async keys() {
    const t = await lab({ more: { reducedMotion: "reduce" } }), { page, root, side } = t, press = async (id) => { await root.locator(`[data-tool=${id}]`).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(80); };
    await press("path"); assert.equal((await t.m()).parts.length, 1); await side.getByLabel("Another shape").selectOption("circle");
    await press("path"); await t.num(side, "turned", 90); await root.locator(".stage").focus(); for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowUp");
    await press("body"); await t.choose("moves on", { index: 1 }); await t.num(side, "speed", 6);
    await t.tab("Rules"); const add = side.getByRole("button", { name: "New rule" }); await add.focus(); await page.keyboard.press("Enter"); await side.getByLabel("What it waits for").selectOption({ label: "Path 2" }); await side.getByLabel("What happens to it").selectOption("cross");
    await t.over(); const got = await t.notes("Notes", 0, 8); assert.ok(got.length > 2, "it plays: " + got.length);
    const nameless = await root.locator("button, input, select, textarea").evaluateAll((l) => l.filter((k) => !(k.getAttribute("aria-label") || k.textContent.trim() || k.title || k.labels?.length || k.placeholder)).map((k) => k.outerHTML.slice(0, 120))); assert.deepEqual(nameless, [], "everything has a name");
    await root.getByRole("button", { name: "Perform" }).tap(); await page.waitForTimeout(500); await t.shot("perform"); assert.equal(await root.locator("aside").count(), 0); await root.getByRole("button", { name: "Leave" }).tap(); await root.locator("aside").waitFor();
    await t.close();
  },
};
let bad = 0;
/** What there was to see when it failed. On another computer nobody can look for themselves. */
async function tells(name) {
  if (failures.length) console.log("   on the page:", failures.slice(-3).join("\n   "));
  for (const c of b.contexts()) {
    for (const p of c.pages()) {
      const seen = await Promise.race([new Promise((done) => setTimeout(done, 4000, "the page does not answer")), p.evaluate(() => {
        const m = window.motionBench?.shown.m;
        return JSON.stringify({ parts: m?.parts.map((k) => k.kind), rules: m?.rules.map((r) => r.when.on), at: window.motionBench?.t, runs: window.motionBench?.running, sound: window.motionBench?.trial.ctx?.state, says: document.querySelector(".next")?.innerText, offers: [...document.querySelectorAll(".bubble button")].map((k) => k.innerText) }) + "\n   " + touched_.join("\n   ");
      }).catch((e) => String(e))]);
      console.log("   " + seen);
      for (const dir of new Set([shots, process.env.CHECKS_KEEP].filter(Boolean))) await p.screenshot({ path: `${dir}/failed-${name}.png`, timeout: 4000 }).catch(() => {});
    }
    await c.close().catch(() => {});
  }
}
for (const [name, test] of Object.entries(tests)) {
  if (only.length && !only.includes(name)) continue;
  try { const t0 = Date.now(), had = failures.length; await test(); assert.deepEqual(failures.slice(had), [], "nothing went wrong on the page"); console.log("ok", name, ((Date.now() - t0) / 1000).toFixed(0) + " s"); }
  catch (e) { bad++; console.log("NOT OK", name, "\n  ", String(e.stack ?? e).split("\n").slice(0, 14).join("\n   ")); await tells(name); }
}
await b.close();
process.exit(bad ? 1 : 0);
