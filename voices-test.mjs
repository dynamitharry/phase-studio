// One voice, Master, recorded drums, every instrument and Listen, without a browser.
import { build } from "esbuild";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "@strudel/core";
import * as M from "@strudel/mini";
import * as T from "@strudel/tonal";
import { transpiler } from "@strudel/transpiler";
const result = await build({
  stdin: {
    contents:
      'export {divide,striking} from "./src/lib/patch/ideas";export {build as make} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned,connected,forShow,outlet,painted,MIXER} from "./src/lib/patch/graph";export {follower} from "./src/lib/patch/signals";export {takes,instrumentNames,moreInstruments} from "./src/lib/patch/modules";export {arpContext} from "./src/lib/patch/arp";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { divide, striking, make, compile, cleaned, connected, forShow, outlet, painted, follower, MIXER, takes, instrumentNames, moreInstruments, arpContext } = await import(
  "data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64")
);
const env = { ...C, ...M, ...T, setcpm() {}, samples() {}, slider: (v) => C.pure(v) };
const names = Object.keys(env).filter((k) => /^[a-zA-Z_$][\w$]*$/.test(k) && k !== "default");
function played(patch, bars = 4) {
  const labels = {};
  const { output } = transpiler(compile(patch, "test").code, { wrapAsync: false, addReturn: false });
  C.Pattern.prototype.p = function (id) {
    labels[id] = this.queryArc(0, bars).filter((h) => h.hasOnset()).map((h) => ({ at: +(+h.whole.begin).toFixed(5), ...h.value }));
    return this;
  };
  Function(...names, output)(...names.map((n) => env[n]));
  return labels;
}
const find = (p, type) => p.nodes.find((n) => n.type === type);
const pitch = (v) => (isNaN(v.note) ? C.noteToMidi(v.note) : +v.note);
/** What sounds together, from low to high. */
const chords = (list) => {
  const at = new Map();
  for (const v of list) at.set(v.at, [...(at.get(v.at) ?? []), pitch(v)]);
  return [...at].sort((a, b) => a[0] - b[0]).map(([k, row]) => [k, row.sort((a, b) => a - b)]);
};
const kept = {
  lowest: (r) => r.slice(0, 1),
  highest: (r) => r.slice(-1),
  middle: (r) => (r.length < 3 ? r : r.slice(1, -1)),
  "all but lowest": (r) => r.slice(1),
  "all but highest": (r) => r.slice(0, -1),
};
const song = (values = {}) => make(["D", "minor"], { chords: ["chords", values], synth: ["synth"] }, ["chords > synth > mixer"]);
for (const values of [{}, { leading: 1 }, { add: "7th" }]) {
  const whole = chords(Object.values(played(song(values)))[0]);
  assert.ok(whole.length && whole.every(([, r]) => r.length > 2), "there are chords");
  for (const take of takes) {
    const p = make(["D", "minor"], { chords: ["chords", values], voice: ["voice", { take }], synth: ["synth"] }, ["chords > voice > synth > mixer"]);
    assert.deepEqual(chords(Object.values(played(p))[0]), whole.map(([k, r]) => [k, kept[take](r)]), take);
  }
}
// Taking the bass out leaves every note played once, by somebody.
for (const take of ["lowest", "highest"]) {
  const p = song(),
    made = divide(p, find(p, "chords").id, take).patch,
    all = Object.values(played(made));
  assert.equal(all.length, 2, "two channels");
  const fold = (l) => l.map((v) => v.at + " " + (pitch(v) % 12)).sort();
  assert.deepEqual(fold(all.flat()), fold(Object.values(played(p)).flat()), take);
  assert.equal(compile(cleaned(JSON.parse(JSON.stringify(made)))).code, compile(made).code, "saving changes nothing");
}
// An arpeggio counts the voices that are left.
{
  const p = make(["D", "minor"], { chords: ["chords"], voice: ["voice", { take: "all but lowest" }], arp: ["arp"], synth: ["synth"] }, ["chords > voice > arp > synth > mixer"]);
  const q = make(["D", "minor"], { chords: ["chords"], arp: ["arp"], synth: ["synth"] }, ["chords > arp > synth > mixer"]);
  assert.equal(arpContext(p, find(p, "arp")).voices, arpContext(q, find(q, "arp")).voices - 1);
  assert.ok(Object.values(played(p))[0].length);
}
// Master reaches every channel, can be moved, and is silent when it rests.
{
  const nodes = { kit: ["drums"], chords: ["chords"], synth: ["synth"] },
    cables = ["kit > mixer", "chords > synth > mixer"];
  const plain = make(["D", "minor"], nodes, cables);
  const rest = make(["D", "minor"], { ...nodes, all: ["master"] }, cables);
  const strip = (l) => Object.values(l).map((c) => c.map(({ s, at }) => s + at));
  assert.deepEqual(played(rest), played(plain), "at rest it changes nothing");
  const on = make(["D", "minor"], { ...nodes, all: ["master", { tone: -0.5, chop: 0.5, level: 0.5 }] }, cables);
  const heard = played(on);
  assert.equal(Object.keys(heard).length, 2);
  assert.deepEqual(strip(heard), strip(played(plain)), "the same notes");
  for (const c of Object.values(heard)) assert.ok(c.length && c.every((v) => v.djf === 0.325 && v.tremolodepth === 0.5), "every channel is filtered");
  const before = Object.values(played(plain));
  Object.values(heard).forEach((c, i) => c.forEach((v, k) => assert.ok(Math.abs(v.postgain - before[i][k].postgain * 0.5) < 1e-6, "level")));
  const moved = make(["D", "minor"], { ...nodes, all: ["master"], wave: ["lfo"] }, [...cables, "wave > all.tone"]);
  assert.ok(new Set(Object.values(played(moved)).flat().map((v) => v.djf)).size > 3, "a wave sweeps it");
  assert.equal(compile(cleaned(JSON.parse(JSON.stringify(on)))).code, compile(on).code);
  find(on, "master").off = true;
  assert.deepEqual(played(on), played(plain), "off is off");
}
// A drum may be a recording, and Acoustic any instrument.
{
  const drum = (v) => Object.values(played(make(["D", "minor"], { beat: ["euclid"], drum: ["drum", v] }, ["beat > drum.rhythm > mixer"])))[0];
  const a = drum({}),
    b = drum({ sound: "RolandTR909_bd", tune: 12, length: 0.5 });
  assert.deepEqual(b.map((v) => v.at), a.map((v) => v.at));
  assert.ok(b.every((v) => v.s === "RolandTR909_bd" && v.speed === 2 && v.sustain === 0));
  assert.ok(!drum({ sound: 'x").p("' }).some((v) => v.s?.includes("x")), "only names reach the code");
  const p = make(["D", "minor"], { chords: ["chords"], i: ["sampler", { other: "steinway" }] }, ["chords > i > mixer"]);
  assert.ok(Object.values(played(p))[0].every((v) => v.s === "steinway"));
}
{
  const maps = JSON.parse(readFileSync("src/lib/patch/instruments.json", "utf8"));
  for (const name of [...Object.values(instrumentNames), ...Object.keys(moreInstruments)]) assert.ok(Object.keys(maps[name] ?? {}).length > 3, name + " has a recording for its notes");
}
// Listen moves pictures and nothing else, and one drum can strike a picture.
{
  let p = make(["D", "minor"], { kit: ["drums"], ear: ["listen"], lines: ["vLines"], shown: ["screen"], filter: ["filter"] }, ["kit > filter > mixer", "lines > shown.image", "kit > lines.hit"]);
  const id = (t) => find(p, t).id;
  assert.ok(!connected(p, { from: id("listen"), to: id("filter"), port: "cutoff" }), "not a sound");
  assert.ok(connected(p, { from: id("listen"), to: id("vLines"), port: "width" }), "a picture");
  assert.ok(connected(p, { from: id("listen"), to: id("screen"), port: "hue" }), "the screen");
  const code = compile(p, "x").code;
  const made = striking(p, id("drums"), "snare").patch;
  for (const [to, port] of [[id("vLines"), "hit"], [id("screen"), "flash"]])
    assert.deepEqual(made.cables.filter((c) => c.to === to && c.port === port).map((c) => [c.from, c.rows]), [[id("drums"), ["snare"]]]);
  assert.equal(compile(made, "x").code, code, "it is not heard twice");
  assert.equal(made.nodes.length, p.nodes.length, "and needs no module of its own");
}
// Each drum of a kit reaches a picture on its own, and any sound can move any value of one.
{
  const p = make(
    ["D", "minor"],
    { kit: ["drums", { rows: [[1, ...Array(15).fill(0)], [0, 0, 0, 0, 0.5, ...Array(11).fill(0)], ...Array(3).fill(Array(16).fill(0))] }], other: ["drums"], bass: ["synth"], filter: ["filter"], ear: ["listen"], lines: ["vLines"], bands: ["vBands"], shown: ["screen"] },
    ["kit > mixer", "bass > filter > mixer", "lines > shown.image"],
  );
  const [kit, other] = p.nodes.filter((n) => n.type === "drums").map((n) => n.id);
  const id = (t) => find(p, t).id;
  const wire = (g, c) => connected(g, c);
  const one = wire(p, { from: kit, to: id("vLines"), port: "hit", rows: ["snare"] });
  assert.deepEqual(one.cables.at(-1), { from: kit, to: id("vLines"), port: "hit", rows: ["snare"] });
  const two = wire(one, { from: kit, to: id("vLines"), port: "hit", rows: ["kick"] });
  assert.deepEqual(two.cables.at(-1).rows, ["kick", "snare"], "one more drum joins the cable");
  assert.ok(!wire(two, { from: kit, to: id("vLines"), port: "hit", rows: ["kick"] }), "there already");
  assert.deepEqual(wire(wire(p, { from: kit, to: id("vLines"), port: "hit" }), { from: kit, to: id("vLines"), port: "hit", rows: ["hat"] }).cables.at(-1).rows, ["hat"], "a drum takes over from the whole kit");
  assert.ok(!wire(p, { from: id("synth"), to: id("vLines"), port: "hit", rows: ["kick"] }), "only a kit has drums");
  assert.ok(!wire(p, { from: kit, to: id("filter"), port: "in", rows: ["kick"] }), "and only a picture takes one");
  assert.ok(!wire(p, { from: id("synth"), to: id("filter"), port: "cutoff" }), "a sound does not move a sound");
  const moved = wire(p, { from: id("synth"), to: id("vLines"), port: "width" });
  assert.deepEqual(moved.cables.at(-1), { from: id("synth"), to: id("vLines"), port: "width", how: "strike", depth: 0.5, fall: 0.3 });
  assert.equal(wire(p, { from: id("listen"), to: id("vLines"), port: "width" }).cables.at(-1).how, undefined, "movement is as it was");
  assert.ok(wire(p, { from: kit, to: id("listen"), port: "sound" }) && wire(p, { from: kit, to: id("vBands"), port: "sound" }), "one sound to listen to");
  // What is seen never changes what is heard.
  const code = compile(p, "x").code;
  const all = [
    { from: kit, to: id("vLines"), port: "hit", rows: ["snare"] },
    { from: kit, to: id("vLines"), port: "tone", rows: ["snare"], how: "jump", depth: -0.4, fall: 0.1 },
    { from: id("synth"), to: id("vLines"), port: "width", how: "pitch", depth: 1, fall: 1 },
    { from: kit, to: id("screen"), port: "flash", rows: ["kick"] },
    { from: kit, to: id("listen"), port: "sound" },
    { from: id("listen"), to: id("vLines"), port: "count" },
  ].reduce((g, c) => wire(g, c) ?? assert.fail(JSON.stringify(c)), p);
  assert.equal(compile(all, "x").code, code);
  const again = cleaned(JSON.parse(JSON.stringify(all)));
  assert.deepEqual(new Set(again.cables.map((c) => JSON.stringify([c.from, c.to, c.port, c.rows, c.how, c.how && c.depth, c.fall]))), new Set(all.cables.map((c) => JSON.stringify([c.from, c.to, c.port, c.rows, c.how, c.how && c.depth, c.fall]))), "saved and opened again");
  const odd = JSON.parse(JSON.stringify(all));
  for (const c of odd.cables) Object.assign(c, { rows: ["bell"], how: "explode", fall: -3, depth: 99 });
  for (const c of cleaned(odd).cables) assert.ok(!c.rows && (!c.how || c.how === "strike") && Math.abs(c.depth ?? 1) <= 1 && (c.fall ?? 1) >= 0.05);
  // The drum's own hits, with how hard they were drawn.
  const probe = compile(all, "x").probes[kit + ".snare"];
  const { output } = transpiler(probe, { wrapAsync: false });
  const hits = Function(...names, output)(...names.map((n) => env[n])).queryArc(0, 1).filter((h) => h.hasOnset());
  assert.deepEqual(hits.map((h) => [+h.whole.begin, +h.value.velocity]), [[0.25, 0.5]]);
  assert.equal(compile(all, "x").probes[other + ".snare"], undefined, "only the drums that are asked for");
  assert.equal(outlet(all, id("synth")), id("filter"), "heard on the channel it ends up in");
  assert.equal(outlet(all, other), undefined);
}
// Colours of its own follow the patch, and nothing but colours can come in that way.
{
  const p = make(["C", "major"], { a: ["vShape", { ink: "#FF0000 #00ff00" }], shown: ["screen", { ink: "red; #123456 <b>", paper: "#ffffff #000000" }] }, ["a > shown.image"]);
  const back = cleaned(JSON.parse(JSON.stringify(p)));
  assert.equal(find(back, "vShape").values.ink, "#ff0000 #00ff00");
  assert.equal(find(back, "screen").values.ink, "#123456");
  assert.equal(find(back, "screen").values.paper, "#ffffff");
}
// How a sound becomes a number.
{
  const events = [0.25, 0.5, 0.75, 1].map((s, i) => ({ s, e: s + 0.1, v: { note: 40 + i * 12, velocity: i ? 1 : 0.5 } }));
  const run = (how, more = {}) => {
    const f = follower(), out = [];
    for (let i = 0; i <= 120; i++) out.push(f.read("k", { how, fall: 0.05, now: 1000 + i * 1000 / 60, cycle: i / 100, events: () => events, height: (e) => e.v.note, loud: () => 0.5, ...more }));
    return out;
  };
  const push = run("strike");
  assert.equal(push[24], 0);
  assert.equal(push[25], 0.5, "as hard as it was played");
  assert.equal(push[50], 1);
  assert.ok(push[45] < 0.01, "and back");
  assert.deepEqual([40, 60, 90, 120].map((i) => +run("step")[i].toFixed(2)), [0.33, 0.67, 1, 0]);
  assert.deepEqual([40, 60, 90].map((i) => +run("step", { round: true })[i].toFixed(2)), [0.25, 0.5, 0.75]);
  const jump = [40, 60, 90, 120].map((i) => run("jump")[i]);
  assert.ok(jump.every((v, i) => !i || Math.abs(v - jump[i - 1]) > 0.2), "somewhere new each time");
  const pitch = run("pitch");
  assert.ok(pitch[60] > pitch[40] && pitch.every((v) => v >= 0 && v <= 1));
  assert.ok(Math.abs(run("loud")[100] - 0.5) < 0.01);
}
// A background is a picture too, and only what is made for the eye can be put away.
{
  const p = make(["C", "minor"], { notes: ["steps"], synth: ["synth"], filter: ["filter"], both: ["lfo"], eye: ["lfo"], ear: ["listen"], sky: ["vBack"], shown: ["screen"] },
    ["notes > synth > filter > mixer", "both > filter.cutoff", "both > sky.place", "eye > sky.turn", "ear > sky.light", "sky > shown.back"]);
  const id = (type, i = 0) => p.nodes.filter((n) => n.type === type)[i].id;
  assert.equal(painted(p), id("vBack"));
  assert.deepEqual([...forShow(p)].sort(), [id("lfo", 1), id("listen"), id("vBack"), id("screen")].sort());
  assert.equal(cleaned(JSON.parse(JSON.stringify(p))).cables.length, p.cables.length, "it survives saving");
  assert.ok(!compile(p, "x").code.includes("vBack"));
}
console.log("PASS One voice, Master, recordings, Listen, strikes, single drums, moved values and own colours");
