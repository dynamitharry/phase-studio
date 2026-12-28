// What Portable Studio knows without a screen: what goes in the case, what it is
// connected to, what has been lost and whether it stands on its own.
// node portable-model-test.mjs [chain shared later wires templates alone]
import assert from "node:assert/strict";
import { parts } from "./library-parts.mjs";
const { signal, wires, propose, templates: made, drafts, check, portable, graph, examples, compile, shelves, ports, cases } = parts,
  asked = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  part = async (name, run) => (!asked.length || asked.includes(name)) && (await run(), console.log("ok", name));
const first = () => { const e = examples.find((k) => k.name === "First Light" || k.title === "First Light"); return e.make ? e.make() : e.patch ?? e.build(); },
  named = (p, name) => p.nodes.find((n) => graph.title(n) === name)?.id,
  names = (list) => list.map((k) => k.name),
  by = (plan, name) => [...plan.sound, ...plan.around].find((k) => k.name === name),
  still = (p) => JSON.stringify(p),
  code = (p) => compile(p).code;

await part("chain", () => {
  const p = first(), was = still(p), sky = named(p, "Sky");
  const plan = signal.planned(p, [sky]);
  assert.deepEqual(names(plan.sound), ["Sky", "Filter", "Space"], "In the order the sound goes");
  assert.deepEqual(plan.sound.map((k) => k.fate), ["in", "in", "in"]);
  assert.deepEqual(plan.ends, ["the mixer"]);
  assert.ok(!plan.wrong);
  const open = by(plan, "Open");
  assert.equal(open.role, "moves");
  assert.match(open.does, /tone on Filter/);
  assert.equal(by(plan, "Chords").role, "notes");
  // Selected only, and one left out by hand.
  assert.deepEqual(signal.planned(p, [sky], {}, false).sound.map((k) => k.fate), ["in", "out", "out"]);
  const without = signal.planned(p, [sky], { [by(plan, "Space").id]: "out" });
  assert.deepEqual(without.sound.map((k) => k.fate), ["in", "in", "out"]);
  assert.deepEqual(without.ends, ["Space"]);
  // The filter left out takes what comes after it along.
  assert.deepEqual(signal.planned(p, [sky], { [by(plan, "Filter").id]: "out" }).sound.map((k) => k.fate), ["in", "out", "out"]);
  const done = signal.made(p, without, "Sky");
  assert.equal(still(p), was, "Asking changes nothing");
  const g = done.patch.groups.find((k) => k.id === done.id);
  assert.ok(g.members.includes(by(plan, "Filter").id) && !g.members.includes(by(plan, "Space").id));
  assert.equal(done.patch.nodes.length, p.nodes.length);
  assert.deepEqual(done.patch.cables, p.cables, "No cable is changed");
  assert.equal(code(done.patch), code(p), "And it sounds the same");
});
await part("shared", () => {
  let p = first();
  // Ground goes through the same Space as Sky.
  const sky = named(p, "Sky"), space = signal.planned(p, [sky]).sound.at(-1).id, ground = named(p, "Ground");
  p = { ...p, cables: p.cables.filter((c) => c.from !== ground) };
  p = graph.connected(p, { from: ground, to: space, port: "in" });
  const plan = signal.planned(p, [sky]), k = by(plan, "Space");
  assert.equal(k.fate, "out", "What others use is never taken by itself");
  assert.deepEqual(k.can, ["copy", "out"]);
  assert.match(k.why, /Ground goes through it too/);
  const two = signal.planned(p, [sky], { [space]: "copy" }), done = signal.made(p, two, "Sky"), g = done.patch.groups.find((q) => q.id === done.id);
  assert.equal(done.patch.nodes.length, p.nodes.length + 1);
  assert.ok(!g.members.includes(space), "The first one stays with Ground");
  assert.ok(done.patch.cables.some((c) => c.from === ground && c.to === space));
  const own = g.members.find((id) => !p.nodes.some((n) => n.id === id));
  assert.ok(done.patch.cables.some((c) => c.from === own && c.to === graph.MIXER), "The copy is heard");
  assert.ok(!done.patch.cables.some((c) => c.to === space && g.members.includes(c.from)), "And the sound does not go twice");
  assert.deepEqual(done.patch.channels?.[own], graph.channel(p, space));
  // Something that belongs to another instrument stays there as well.
  const taken = graph.grouped(first(), [named(first(), "Sky")], "x");
  assert.ok(taken);
});
await part("later", () => {
  const p = first(), sky = named(p, "Sky"), one = signal.made(p, signal.planned(p, [sky], {}, false), "Sky");
  let g = one.patch.groups.find((k) => k.id === one.id);
  assert.deepEqual(g.members, [sky]);
  const near = signal.neighbours(one.patch, g);
  assert.ok(names(near).includes("Filter"));
  const goals = wires.goalsOf(one.patch, g);
  assert.equal(wires.sought(goals, "cut").length, 0);
  assert.deepEqual(names(wires.missed(one.patch, near, "cut")), ["Filter"], "It says what is missing");
  // A designed case is there already, with something connected.
  const look = propose.proposed(one.patch, g);
  let q = { ...one.patch, groups: one.patch.groups.map((k) => (k.id === g.id ? { ...k, look: { ...k.look, case: look } } : k)) };
  const filter = near.find((k) => k.name === "Filter").id;
  q = signal.joined(q, g.id, filter, "in");
  g = q.groups.find((k) => k.id === g.id);
  assert.ok(g.members.includes(filter));
  assert.deepEqual(g.look.case, look, "What was laid out is as it was");
  assert.equal(code(q), code(p));
  assert.ok(wires.sought(wires.goalsOf(q, g), "cut").some((t) => t.node === filter && t.name === "tone"));
  assert.deepEqual(signal.released(q, g.id, filter).groups.find((k) => k.id === g.id).members, [sky]);
  // One more module lands in the way of the sound, and away again.
  const more = signal.withModule(q, g.id, "drive", filter), mg = more.patch.groups.find((k) => k.id === g.id);
  assert.ok(mg.members.includes(more.id));
  assert.ok(more.patch.cables.some((c) => c.from === filter && c.to === more.id) && !more.patch.cables.some((c) => c.from === filter && c.to !== more.id));
  assert.equal(code(signal.withoutModule(more.patch, more.id)), code(q), "Taken away it sounds as before");
});
await part("wires", () => {
  const it = made.templates[0].make(), p = it.patch, g = portable.groupOf(p), goals = wires.goalsOf(p, g), filter = p.nodes.find((n) => n.type === "filter").id;
  for (const w of ["cut", "cutoff", "frequency", "LPF", "tone"]) assert.ok(wires.sought(goals, w).some((t) => t.to === `node/${filter}/cutoff`), w + " finds it");
  assert.ok(!wires.sought(goals, "HPF").some((t) => t.to === `node/${filter}/cutoff`), "It lets the low through, not the high");
  const dial = (key) => goals.find((t) => t.to === `node/${filter}/${key}`).dial;
  let c = cases.blankCase({ parts: [cases.part("knob", { id: "k" })] });
  assert.equal(wires.idle(c).length, 1);
  c = wires.assigned(c, "k", dial("cutoff"));
  c = wires.assigned(c, "k", dial("bite"));
  c = wires.assigned(c, "k", dial("bite"));
  assert.equal(c.parts[0].dests.length, 2, "The same thing is not connected twice");
  assert.equal(c.parts[0].label, "tone");
  c = wires.retuned(c, "k", 1, { from: 1, till: 0 });
  const at = (u) => wires.readings(p, g, c.parts[0], u).map((r) => r.value);
  assert.deepEqual(at(0), [60, 24]);
  assert.deepEqual(at(1), [12000, 0], "One up and the other down");
  c = wires.retuned(c, "k", 0, { curve: 0.6 });
  assert.ok(at(0.5)[0] < 848, "A late curve is lower in the middle");
  assert.equal(at(0.5)[1], 12);
  // Conflicts are told, and a shape with few choices gets a switch.
  assert.equal(wires.clashes(p, wires.withControl(c, dial("cutoff"), "a").look, "k", dial("cutoff"))[0].kind, "control");
  // A cable that is paused is not in the way.
  const whole = first(), own = named(whole, "Filter"), d = { ...dial("cutoff"), node: own, n: whole.nodes.find((n) => n.id === own) },
    told = (off) => wires.clashes({ ...whole, cables: whole.cables.map((k) => (k.to === own && k.port === "cutoff" ? { ...k, off } : k)) }, { ...c, parts: [] }, "k", d).map((k) => k.kind);
  assert.deepEqual([told(undefined), told(true)], [["moved"], []]);
  assert.equal(wires.controlFor(dial("shape")).type, "switch");
  assert.equal(wires.controlFor(dial("shape")).stops, 3);
  // The module goes away. Everything that had it is named, and can be mended.
  const q = signal.withoutModule({ ...p, groups: [{ ...g, look: { ...g.look, case: c } }] }, filter), qg = portable.groupOf(q), gone = wires.lost(q, qg, c);
  assert.equal(gone.length, 2);
  assert.equal(wires.lost(q, qg, wires.cleared(q, qg, c)).length, 0);
  const again = signal.withModule(q, qg.id, "filter");
  assert.equal(wires.standIn(again.patch, portable.groupOf(again.patch), c.parts[0].dests[0], p).node, again.id, "Another filter can take over");
  // Through a file, a copy in a patch and a new name.
  const file = portable.fromFile(portable.toFile({ ...it, patch: { ...p, groups: [{ ...g, look: { ...g.look, case: c } }] } }));
  assert.deepEqual(portable.groupOf(file.patch).look.case.parts[0].dests.map((d) => [d.from, d.till, d.curve]), [[0, 1, 0.6], [1, 0, 0]]);
  const down = portable.unpacked(graph.blank(), file), dg = down.patch.groups.find((k) => k.id === down.id);
  assert.equal(wires.lost(down.patch, dg, dg.look.case).length, 0);
});
await part("templates", () => {
  for (const t of made.templates) {
    const it = t.make(), g = portable.groupOf(it.patch), c = g.look.case;
    assert.equal(wires.lost(it.patch, g, c).length, 0, t.title);
    assert.equal(wires.idle(c).length, 0, t.title);
    assert.ok(c.parts.filter(wires.turns).length >= 3, t.title + " has something to turn");
    for (const k of c.parts) assert.ok(k.x >= 0 && k.y >= 0 && k.x + k.w <= c.w && k.y + k.h <= c.h, `${t.title}: ${k.type} ${k.label} is on the case`);
    for (const page of c.pages) { const on = cases.onPage(c, page.id).filter((k) => k.type !== "plate"); on.forEach((a, i) => on.slice(i + 1).forEach((b) => assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, `${t.title}: ${a.type} ${a.label} and ${b.type} ${b.label} are apart`))); }
    const down = portable.unpacked(graph.blank(), it);
    // An effect with nothing going through it has nothing to say.
    if (t.id !== "effect") assert.ok(code(down.patch).length > 20, t.title);
  }
  assert.equal(portable.groupOf(made.templates[3].make().patch).look.case.pages.length, 4);
  // From nothing: a voice, and then something after it.
  let e = made.empty(), g = portable.groupOf(e.patch), a = signal.withModule(e.patch, g.id, "synth"), b = signal.withModule(a.patch, g.id, "filter");
  assert.ok(b.patch.cables.some((c) => c.from === a.id && c.to === b.id));
  const s = signal.withModule(b.patch, g.id, "steps");
  assert.ok(s.patch.cables.some((c) => c.from === s.id && c.to === a.id), "Steps play it");
  assert.ok(portable.cleanedPortable({ ...e, patch: s.patch }));
  // A copy of one from Phase is somebody's own.
  const pip = shelves.factory[0].make(), own = made.copied(pip);
  assert.ok(!own.id.startsWith("phase-") && own.name !== pip.name);
  assert.ok(!drafts.alike(own, pip));
  const set = portable.unpacked(graph.blank(), pip);
  assert.ok(drafts.alike(pip, portable.packed(set.patch, set.id)), "A copy in a patch is like the one it was made from");
  drafts.putDraft(own, "connect", "a");
  assert.equal(drafts.draft().it.name, own.name);
  assert.equal(drafts.draft().view, "connect");
  // Another one beside it, and one with nothing in it yet.
  drafts.putDraft(made.empty("Nothing yet"), "build", "");
  assert.deepEqual(drafts.drafts().map((d) => d.it.name), ["Nothing yet", own.name]);
  drafts.dropDraft(drafts.draft().it.id);
  drafts.dropDraft("other"), assert.ok(drafts.draft());
  drafts.dropDraft(own.id), assert.equal(drafts.draft(), undefined);
});
await part("alone", () => {
  // On its own a key goes through all that is in the case, although no mixer is there.
  for (const t of made.templates.filter((k) => ["synth", "groovebox"].includes(k.id))) {
    const it = t.make(), n = it.patch.nodes.find((k) => k.type === "synth"), code = (cutoff) => { const f = it.patch.cables.find((c) => c.from === n.id).to; return parts.handed(({ ...it.patch, nodes: it.patch.nodes.map((k) => (k.id === f ? { ...k, values: { ...k.values, cutoff } } : k)) }), n.id, 0.8).code; };
    assert.match(code(321), /lpf\(321\)/);
    if (t.id === "synth") assert.match(code(321), /delay\([\s\S]*room\(/);
  }
  const none = { missing: [], along: [], requests: [], unsupported: [] }, levels = (r) => r.found.map((f) => f.level);
  for (const t of made.templates) assert.ok(!levels(check.examined(t.make(), none)).includes("wrong"), t.title);
  for (const f of shelves.factory) { const it = f.make(), r = check.examined(it, none); assert.ok(!levels(r).includes("wrong"), it.name + JSON.stringify(r.found)); }
  assert.equal(check.examined(made.empty(), none).found[0].level, "wrong");
  assert.ok(check.examined(made.templates[0].make(), { ...none, missing: ["bell"] }).found.some((f) => f.level === "wrong" && f.text.includes("bell")));
  // An effect has something to work on while it is listened to, and only then.
  const fx = made.templates[2].make(), heard = signal.alone(fx.patch, 0.8, "pluck");
  assert.ok(heard.nodes.some((n) => n.id === signal.TEST) && !JSON.stringify(portable.toFile(fx)).includes(signal.TEST));
  assert.match(parts.handed(heard, signal.TEST, 0.8).code, /delay/);
  assert.ok(!signal.alone(fx.patch, 0.8, "none").nodes.some((n) => n.id === signal.TEST));
  // Something outside moves it: known by name, and as it should be with a socket.
  const p = first(), sky = named(p, "Sky"), plan = signal.planned(p, [sky]), open = by(plan, "Open").id, filter = by(plan, "Filter").id;
  const done = signal.made(p, signal.planned(p, [sky], { [open]: "out" }), "Sky"), g = done.patch.groups.find((k) => k.id === done.id),
    cased = (parts) => { const c = cases.blankCase({ parts }), q = { ...done.patch, groups: done.patch.groups.map((k) => (k.id === g.id ? { ...k, look: { ...k.look, case: c } } : k)) }; return { q, g: q.groups.find((k) => k.id === g.id) }; };
  const a = cased([]), r = check.examined(portable.packed(a.q, g.id), none, { p: a.q, g: a.g });
  assert.ok(r.found.some((f) => f.outside?.node === open && /Open moves/.test(f.text)));
  const b = cased([cases.part("socket", { port: { io: "in", node: filter, key: "cutoff" } })]), s = check.examined(portable.packed(b.q, g.id), none, { p: b.q, g: b.g });
  assert.ok(s.found.some((f) => f.level === "fine" && /through its own socket/.test(f.text)) && !s.found.some((f) => f.outside?.node === open));
  assert.equal(wires.lost(b.q, b.g, b.g.look.case).length, 0);
  assert.ok(ports);
});
