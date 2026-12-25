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
      'export {divide,striking} from "./src/lib/patch/ideas";export {build as make} from "./src/lib/patch/examples";export {compile} from "./src/lib/patch/compile";export {cleaned,connected,MIXER} from "./src/lib/patch/graph";export {takes,instrumentNames,moreInstruments} from "./src/lib/patch/modules";export {arpContext} from "./src/lib/patch/arp";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { divide, striking, make, compile, cleaned, connected, MIXER, takes, instrumentNames, moreInstruments, arpContext } = await import(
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
  const made = striking(p, id("drums"), "snare").patch,
    trigger = find(made, "trigger");
  assert.equal(trigger.values.row, "snare");
  for (const [to, port] of [[id("vLines"), "hit"], [id("screen"), "flash"]])
    assert.deepEqual(made.cables.filter((c) => c.to === to && c.port === port).map((c) => c.from), [trigger.id]);
  assert.equal(compile(made, "x").code, code, "it is not heard twice");
  assert.equal(striking(made, id("drums"), "snare").patch.nodes.length, made.nodes.length, "asked twice it does nothing more");
}
console.log("PASS One voice, Master, recordings, Listen and strikes");
