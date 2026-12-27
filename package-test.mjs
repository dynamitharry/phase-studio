// The .phase format without a browser: what goes in comes out, and what should not be
// in one is refused. docs/phase-package.md says what is checked here.
import assert from "node:assert/strict";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { parts } from "./library-parts.mjs";
const { pack, kinds, needs, rights, stock, place, shelves, projects, portable, examples, starter } = parts;
const ok = (name) => console.log("ok", name),
  copy = (v) => JSON.parse(JSON.stringify(v));
const wav = strToU8("RIFF0000WAVEfmt something that is heard"),
  notes = (more = {}) => stock.cleanedNotes(more),
  read = { file: async (kind, name) => (name === "own_gone" ? undefined : { type: "audio/wav", data: wav }), recording: async (path) => strToU8("RIFF0000WAVE" + path), recordings: () => ["bd/one.wav", "bd/two.wav"], notes: () => notes({ by: "Mira", licence: "CC BY 4.0", title: "Bell" }) },
  has = { sounds: ["own_bell"], pictures: [], films: [], models: [], library: () => ["bd/one.wav", "bd/two.wav"] },
  going = (kind, id, name, data, more = {}) => ({ kind, id, name, data, notes: notes(more), shot: "", needs: needs.needsOf(kind, data, name, has, () => notes()) }),
  wrap = (more = {}) => ({ name: "Things", said: notes(), left: [], recordings: false, ...more });
const refused = (bytes, why, what) => assert.rejects(pack.open(bytes), (e) => { assert.match(e.message, why, what); assert.match(e.message, /Nothing has been changed here/); return true; });

// A project with everything a patch can have, a machine, a panel and a set of rules.
const song = projects.patched("Bell Song", 90, examples[0].make());
song.id = "secret-browser-id";
song.surface = starter(song.patch, 0);
song.show = { title: "Bell Song", rights: { "sound/own_bell": "mine" }, left: ["x"], read: "yesterday" };
const pip = shelves.factory[0].make(),
  desk = { name: "Desk", surface: starter(song.patch, 0), patch: song.patch, bpm: 90 },
  bell = kinds.moduleFor("sound", undefined, "own_bell"),
  part = { name: "Ringing", nodes: [bell], cables: [] };
{
  const things = [going("project", "a", "Bell Song", song, { by: "Mira", licence: "CC0", how: "Softly", tags: ["Slow"], folder: "Winter" }), going("portable", "b", "Pip", pip), going("panel", "c", "Desk", desk), going("preset", "d", "Ringing", part), going("sound", "own_bell", "Bell")];
  const zip = await pack.pack(things, wrap({ said: { ...notes({ by: "Mira" }), credit: "Thanks" } }), read),
    got = await pack.open(zip);
  assert.deepEqual(got.items.map((i) => i.kind), ["project", "portable", "panel", "preset", "sound"]);
  for (const [i, t] of things.entries()) if (t.data) assert.ok(kinds.alike(t.kind, got.items[i].data, t.data), t.kind + " comes back the same");
  assert.equal(got.by, "Mira"), assert.equal(got.credit, "Thanks"), assert.equal(got.items[0].how, "Softly"), assert.deepEqual(got.items[0].tags, ["slow"]), assert.equal(got.items[0].folder, "Winter");
  assert.ok(new Set(things.map((t) => t.notes.uid)).size === things.length && things.every((t) => typeof t.notes.uid === "string"), "Each thing has a mark of its own");
  assert.equal(got.items[0].uid, things[0].notes.uid, "It is known by the same mark everywhere");
  assert.equal(got.files.length, 1, "A file that two things play is there once");
  assert.deepEqual([...got.files[0].data], [...wav]);
  assert.deepEqual(got.items[3].needs, ["sound/own_bell"]);
  // Nothing about this browser goes along.
  const text = Object.entries(unzipSync(zip)).filter(([n]) => n.endsWith("json")).map(([, d]) => strFromU8(d)).join();
  for (const no of ["secret-browser-id", "yesterday"]) assert.ok(!text.includes(no), no);
  ok("many things, there and back");
}
{
  // Every machine that comes with Phase, with its case, its pages and its steps.
  for (const f of shelves.factory) {
    const it = f.make(), got = await pack.open(await pack.pack([going("portable", it.id, it.name, it)], wrap(), read));
    assert.ok(kinds.alike("portable", got.items[0].data, it), it.name + " comes back the same");
    const look = portable.groupOf(it.patch).look;
    if (look.case) assert.deepEqual(copy(portable.groupOf(got.items[0].data.patch).look.case), copy(look.case), it.name + " has its case");
  }
  ok("machines and their cases");
}
{
  const zip = await pack.pack([going("preset", "d", "Ringing", part)], wrap({ left: ["sound/own_bell"] }), read),
    got = await pack.open(zip);
  assert.ok(got.files[0].left && !got.files[0].data && got.files[0].sha256, "Left out, and known again");
  assert.ok(!Object.keys(unzipSync(zip)).some((n) => n.startsWith("files/")));
  const beat = projects.project("Beat", '$: s("bd")', 100),
    full = await pack.open(await pack.pack([going("project", "p", "Beat", beat)], wrap({ recordings: true }), read));
  assert.deepEqual(Object.keys(full.recordings).sort(), ["bd/one.wav", "bd/two.wav"], "Recordings go along for a place without a net");
  ok("left out and taken along");
}
{
  const good = unzipSync(await pack.pack([going("preset", "d", "Ringing", part)], wrap(), read)),
    list = JSON.parse(strFromU8(good["phase.json"])),
    with_ = (more, l = {}) => zipSync({ ...good, "phase.json": strToU8(JSON.stringify({ ...list, ...l })), ...more });
  await refused(zipSync(good).slice(0, -30), /damaged/, "cut short");
  await refused(with_({ "../x.json": strToU8("1") }), /does not belong/);
  await refused(with_({ "/etc/hosts": strToU8("1") }), /does not belong/);
  await refused(with_({ "files/..\\x.wav": strToU8("1") }), /does not belong/);
  await refused(with_({ "run.js": strToU8("1") }), /does not belong/);
  await refused(with_({}, { formatVersion: 2 }), /newer Phase/);
  await refused(with_({}, { formatVersion: "1" }), /which version/);
  await refused(with_({}, { format: "zip" }), /not from Phase/);
  await refused(with_({ "files/1.wav": strToU8("RIFF0000WAVE another sound") }), /damaged on the way/);
  await refused(with_({}, { items: [] }), /nothing in it/i);
  const { "files/1.wav": _, ...without } = good;
  await refused(zipSync(without), /is not there/);
  await refused(zipSync({ "a.txt": wav }), /does not belong|no list/);
  const html = strToU8("<script>alert(1)</script>"),
    hash = await pack.hex(html);
  await refused(with_({ "files/1.wav": html }, { files: [{ ...list.files[0], bytes: html.length, sha256: hash }] }), /is not a sound/);
  // Files that say they are enormous: one that nobody would believe, and one that could be true.
  const says = (bytes, size) => { const z = Buffer.from(zipSync({ ...good, "files/2.wav": [bytes, { level: 1 }] })), at = z.lastIndexOf("files/2.wav") - 46; z.writeUInt32LE(size, at + 24); return new Uint8Array(z); };
  await refused(says(new Uint8Array(100), 900e6), /damaged|too much room/);
  await refused(says(new Uint8Array(1e6).map((_, i) => (i * 7919 * (i % 251)) >> 5), 650e6), /too much room/);
  const some = await pack.open(with_({}, { items: [...list.items, { kind: "hologram", name: "Later" }, { kind: "shader", name: "Hollow", path: "items/9.json" }] }));
  assert.equal(some.items.length, 1), assert.equal(some.skipped.length, 2, "What is not known is said, and the rest comes in");
  ok("damaged, strange and too large");
}
{
  // Files from before.
  const old = await pack.open(strToU8(JSON.stringify({ kind: "phase-portable", version: 1, ...pip })));
  assert.equal(old.from, "portable"), assert.equal(old.items[0].name, pip.name), assert.ok(kinds.alike("portable", old.items[0].data, pip));
  assert.equal((await pack.open(strToU8(JSON.stringify(song)))).from, "project");
  await refused(strToU8("{}"), /not a file from Phase/), await refused(strToU8(JSON.stringify({ kind: "phase-portable", version: 7, ...pip })), /newer Phase/);
  ok("portables and projects from before");
}
{
  // Code is found, also where it says that a patch wrote it.
  assert.equal(kinds.writtenIn("project", song, "x").length, 0);
  const lie = copy(song);
  lie.code = lie.patch.code = "fetch('//elsewhere')\n" + lie.code;
  assert.match(kinds.writtenIn("project", lie, "x")[0].text, /elsewhere/);
  const scene = copy(song);
  scene.scenes = [{ ...copy(lie), name: "B" }];
  assert.equal(kinds.writtenIn("project", scene, "x").length, 1);
  const glsl = (await pack.open(strToU8(JSON.stringify({ ...song, patch: { ...song.patch, nodes: [...song.patch.nodes, { id: "s", type: "vShader", x: 0, y: 0, values: { lab: { version: 1, name: "Mine", nodes: [], cables: [], params: [], code: "void main(){}" } } }] } })))).items[0];
  assert.ok(glsl.written.some((w) => w.glsl) && glsl.data.patch.nodes.at(-1).values.lab.guest, "GLSL waits for a yes");
  ok("code is found");
}
{
  const p = kinds.rewired({ code: 's("own_bell own_bell_2")', image: "a.png", model: "a.png", name: "a.png" }, { "sound/own_bell": "own_bell_3", "picture/a.png": "b.png" });
  assert.deepEqual(p, { code: 's("own_bell_3 own_bell_2")', image: "b.png", model: "a.png", name: "a.png" });
  assert.ok(stock.uses({ x: 'own_bell"' }, "sound", "own_bell") && !stock.uses({ x: "own_bells" }, "sound", "own_bell"));
  ok("files change names without mixing them up");
}
{
  const from = (licence) => [{ name: "A", licence, by: "Mira" }];
  assert.equal(rights.forbids(from("CC0"), "CC BY 4.0", true), undefined);
  assert.ok(rights.forbids(from("CC BY-SA 4.0"), "CC0", true)), assert.equal(rights.forbids(from("CC BY-SA 4.0"), "CC BY-SA 4.0", true), undefined);
  assert.ok(rights.forbids(from("CC BY-ND 4.0"), "CC BY 4.0", true)), assert.ok(rights.forbids(from("CC BY-NC 4.0"), "CC BY 4.0", true));
  ok("terms are followed");
}
{
  const { surface, lost } = stock.fittedPanel(desk.surface, desk.patch, desk.patch);
  assert.equal(lost, 0), assert.deepEqual(surface.controls.map((c) => c.dests), desk.surface.controls.map((c) => c.dests));
  assert.ok(stock.fittedPanel(desk.surface, desk.patch, { ...desk.patch, nodes: desk.patch.nodes.slice(0, 1) }).lost > 0);
  assert.ok(place.lostInCode({ ...song, space: { on: true } }, ["own_bell"]).length >= 4);
  assert.match(place.ways("sound", projects.project("C", 's("bd")'))[0].not, /written in code/);
  ok("panels find their modules, and places say no in words");
}
console.log("package passed");
