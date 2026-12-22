import { build } from "esbuild";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.document = {
  documentElement: { style: {} },
  dispatchEvent() {},
  addEventListener() {},
  createElement() {
    return { style: {} };
  },
  querySelector() {
    return null;
  },
};
class NodeStub {
  connect() {}
  disconnect() {}
}
globalThis.BaseAudioContext = globalThis.AudioContext = class {
  destination = { maxChannelCount: 2 };
  currentTime = 0;
};
globalThis.GainNode = globalThis.ChannelMergerNode = NodeStub;
globalThis.$state = (x) => x;
const bundle = await build({
  stdin: {
    contents: [
      "engine",
      "beat",
      "slider",
      "arrangement",
      "library",
      "projects",
      "evaluate",
      "performance",
      "midi.svelte",
      "recorder",
      "completion",
    ]
      .map((f) => 'export * from "./src/lib/' + f + '.ts"')
      .join("\n"),
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
  external: ["@strudel/web"],
  logLevel: "silent",
});
const src = bundle.outputFiles[0].text.replaceAll(
  '"@strudel/web"',
  JSON.stringify(
    pathToFileURL(resolve("node_modules/@strudel/web/dist/index.mjs")).href,
  ),
);
const api = await import(
  "data:text/javascript;base64," + Buffer.from(src).toString("base64")
);
await api.init(console.error);
await api.registerLibrary();
const catalogSounds = api.instruments().filter((s) => s.kind === "VCSL");
for (const name of ["bd", "sd", "hh", "oh", "cp", "piano", "cb", "shaker"])
  assert.ok(
    catalogSounds.some((s) => s.name === name),
    name,
  );
const urls = new Set(
  catalogSounds.flatMap((s) => Object.values(s.bank).flat()),
);
assert.equal(urls.size, 4231);
for (const url of urls)
  assert.ok(
    url.startsWith(
      "https://raw.githubusercontent.com/sgossner/VCSL/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/",
    ),
  );
const [p, q] = api.examples();
for (const [i, scene] of api.stackDemo().scenes.entries()) {
  const result = await api.evaluate(api.imported(scene));
  assert.equal(result.tracks.length, 2);
  const haps = result.pattern.queryArc(0, 1);
  for (const sound of ["sbd", "sawtooth", "square"]) {
    const hits = haps.filter((h) => h.value.s === sound);
    assert.ok(hits.length, sound);
    const filtered =
      sound === "sawtooth" ? i > 0 : sound === "square" && i === 1;
    for (const hit of hits)
      assert.equal(hit.value.cutoff, filtered ? 800 : undefined, sound);
  }
}
for (const demo of api.sessions()) {
  assert.equal(demo.scenes.length, 4);
  for (const scene of demo.scenes) {
    const result = await api.evaluate(api.imported(scene));
    const ids = new Set(
      result.pattern.queryArc(0, 8).map((h) => h.context.phaseId),
    );
    for (const track of result.tracks)
      assert.ok(ids.has(track.id), scene.name + " missing " + track.name);
    assert.ok(result.pattern.queryArc(0, 8).length >= 8, scene.name);
  }
}
for (const scene of api.performanceDemo().scenes) {
  const result = await api.evaluate(api.imported(scene));
  assert.ok(result.dials.length >= 3);
  assert.ok(result.pattern.queryArc(0, 4).length > 20);
}
const first = await api.evaluate(p);
assert.equal(first.tracks.length, 5);
assert.equal(first.dials.length, 2);
const bass = () =>
  first.pattern.queryArc(0, 1).find((h) => h.context.phaseId === "track:Bass")
    .value;
assert.equal(bass().cutoff, 650);
const target = first.dials[0].key;
p.controls.values[target] = 2200;
assert.equal(bass().cutoff, 2200);
p.controls.fx["track:Bass"] = { Room: 0.43, Delay: 0.1, Drive: 0.3 };
assert.equal(bass().room, 0.43);
api.midi.learn = target;
api.receive(
  new Uint8Array([176, 21, 127]),
  p,
  api.targets(p, first.tracks, first.dials),
);
assert.equal(bass().cutoff, 4000);
p.scenes.push(api.snapshot(p, "Intro"));
const restored = api.imported(JSON.parse(JSON.stringify(p)));
assert.equal(restored.scenes[0].controls.values[target], 4000);
const next = await api.evaluate(q, 1024);
const transition = api.stage(first.pattern, next.pattern, 2);
const before = transition.queryArc(1, 2),
  after = transition.queryArc(2, 3);
assert.ok(
  before.length &&
    after.length &&
    before.every((h) => h.value.orbit < 1024) &&
    after.every((h) => h.value.orbit > 1024),
);
const file = api.wav([new Int16Array([1, 2, 3, 4]).buffer], 44100);
const view = new DataView(await file.arrayBuffer());
assert.equal(view.getUint32(24, true), 44100);
assert.equal(view.getUint32(40, true), 8);
assert.equal(view.getInt16(50, true), 4);
console.log(
  "PASS sliders, FX, MIDI CC, project snapshots, scene boundary and stereo WAV",
);
const suggestions = api.complete({
  state: { sliceDoc: () => ".fas" },
  pos: 4,
  matchBefore: () => ({ text: "fas", from: 1 }),
});
assert.ok(
  suggestions.options.some(
    (o) => o.label === "fast" && o.info.includes("fast("),
  ),
);
const sounds = api.complete({
  state: { sliceDoc: () => 's("sin' },
  pos: 6,
  matchBefore: () => ({ text: "sin", from: 3 }),
});
assert.ok(sounds.options.some((o) => o.label === "sine"));
const { runInNewContext } = await import("node:vm");
const messages = [];
let worklet;
runInNewContext(api.processor, {
  AudioWorkletProcessor: class {
    port = { postMessage: (b) => messages.push(b) };
  },
  registerProcessor: (name, C) => (worklet = new C()),
});
worklet.process([[new Float32Array([1, 0]), new Float32Array([-0.5, 1])]]);
worklet.port.onmessage();
assert.deepEqual([...new Int16Array(messages[0])], [32767, -16383, 0, 32767]);
assert.equal(messages[1], null);
console.log("PASS autocomplete, stereo capture and flush");
const song = api.arrangeDemo();
const routes = api.destinations(song.code);
assert.equal(routes.length, 12);
const voice = routes.find(
  (t) => t.label.includes("Part 2") && t.label.endsWith("Voice 2"),
);
const insertion = "." + api.params.Pan;
song.code =
  song.code.slice(0, voice.end) + insertion + song.code.slice(voice.end);
const arr = await api.evaluate(song);
assert.equal(arr.dials.length, 2);
song.controls.values[arr.dials[0].key] = 0.75;
for (const cycle of [0, 1, 2, 5, 6, 7, 8, 10]) {
  const hits = arr.pattern.queryArc(cycle, cycle + 1);
  const bass = hits.filter((h) => h.value.s === "sawtooth");
  assert.equal(!!bass.length, [2, 5, 10].includes(cycle));
  for (const h of hits)
    assert.equal(h.value.pan, h.value.s === "sawtooth" ? 0.75 : undefined);
}
console.log("PASS arrangement timing and scoped slider");
const sections = api.arrangement(song.code);
assert.deepEqual(
  sections.map((s) => s.start),
  [0, 2, 6],
);
assert.deepEqual(api.arrangement('a: arrange([foo, s("hh")])'), []);
const loopMove = { at: 3, from: 2, loop: sections[1] };
const looped = api.transportPattern(arr.pattern, loopMove);
const jumped = api.transportPattern(arr.pattern, {
  at: 1,
  from: 6,
  loop: null,
});
assert.equal(api.position(7, loopMove), 2);
const staged = api.stage(arr.pattern, looped, 3);
for (const c of [3, 6, 7, 10, 11]) {
  const hits = staged.queryArc(c, c + 1);
  assert.ok(
    hits.some(
      (h) => h.value.s === "sawtooth" && h.context.phaseId === "track:Journey",
    ),
  );
  assert.ok(hits.every((h) => h.value.s !== "triangle"));
}
assert.ok(jumped.queryArc(1, 2).some((h) => h.value.s === "triangle"));
console.log("PASS arrangement jump, sections and ribbon loop");
const stereoLab = await api.evaluate(api.stereoDemo());
assert.equal(stereoLab.dials.length, 2);
assert.ok(stereoLab.pattern.queryArc(0, 1).some((h) => h.value.pan === 0.92));
const detect = api.bassDetector();
const bassBins = new Float32Array(32).fill(-Infinity);
const strikes = [];
for (let i = 0; i < 120; i++) {
  bassBins[3] = i < 15 ? -Infinity : i < 75 ? -22 : i % 15 === 0 ? -14 : -60;
  bassBins[25] = i % 2 === 0 ? -5 : -75;
  if (detect(bassBins, 23.44, i / 30) > 0) strikes.push(i);
}
assert.deepEqual(strikes, [15, 75, 90, 105]);
console.log("PASS isolated bass hits and sustained tone");
process.exit();
