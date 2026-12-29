// Songs as a collection, without a browser: dates, views, sets, versions, the trash, what
// happens when there is no room, and a backup that comes back whole.
// node songs-model-test.mjs [part ...]
import assert from "node:assert/strict";
import { parts as P } from "./library-parts.mjs";
import { songs as seeded } from "./songs-seed.mjs";
const { facts, book: B, find, songs, stock, projects, backup, zip, saving } = P,
  only = process.argv.slice(2),
  kept = globalThis.kept;
let n = 0;
const part = async (name, run) => { if (only.length && !only.includes(name)) return; await run(), n++, console.log("ok " + name); };

// --- a studio with nothing in it but its projects ------------------------------------------
let list = [], open = "", saves = 0, room = true;
const plain = (p) => JSON.parse(JSON.stringify(p));
Object.assign(stock.studio, {
  projects: () => list, current: () => list.find((p) => p.id === open), plain,
  add: (p) => void list.push(p),
  swap: (id, p) => void (list = list.map((x) => (x.id === id ? { ...p, id } : x))),
  drop: (id) => void (list = list.filter((x) => x.id !== id)),
  open: async (id) => { if (!list.some((p) => p.id === id)) { const u = projects.project("Untitled"); list.push(u), (id = u.id); } open = id; },
  save: async () => (saves++, room && !kept.full),
});
saving.keep.trouble = "";
await saving.kept(); // This window is the one that saves.
list = seeded(30), open = "song-0";
await stock.restoreStock(), await songs.restoreSongs();
const row = (id) => songs.rows().find((r) => r.id === id),
  fresh = () => (list = seeded(30), open = "song-0", songs.change(() => ({ ...B.empty() })));

await part("dates", async () => {
  await fresh();
  const p = list[1], mark = facts.musical(p);
  // Looking, naming and turning it up is not work.
  assert.equal(facts.musical({ ...p, name: "Another", volume: 12, zoom: 3 }), mark);
  assert.notEqual(facts.musical({ ...p, code: p.code + "\n" }), mark), assert.notEqual(facts.musical({ ...p, bpm: p.bpm + 1 }), mark);
  const g = list[0]; assert.ok(g.patch), assert.equal(facts.musical({ ...g, patch: { ...g.patch, nodes: g.patch.nodes.map((k) => ({ ...k, x: k.x + 90 })) } }), facts.musical(g), "Where a module lies is not the music");
  songs.arrived(p), songs.noticed(list.map(plain), p.id), await songs.change((b) => b);
  assert.ok(songs.saidOf(p.id).opened), assert.equal(songs.saidOf(p.id).edited, undefined, "Opening is not editing");
  p.code += "\n// more"; songs.noticed(list.map(plain), p.id), songs.written(), await songs.change((b) => b);
  assert.ok(songs.book().songs[p.id].edited);
  // One of its own scenes is launched.
  const s = list.find((k) => k.scenes.length && !k.patch), sc = s.scenes[0]; sc.code = `S: s("hh")`; songs.arrived(s);
  Object.assign(s, { code: sc.code, bpm: sc.bpm, mix: sc.mix, controls: sc.controls }), songs.noticed(list.map(plain), s.id);
  assert.equal(songs.saidOf(s.id).edited, undefined, "Launching a scene is playing");
  // One that arrives gets a day, and older ones are not given one.
  list.push({ ...projects.project("New one"), id: "new-one" }), songs.noticed(list.map(plain), s.id), await songs.change((b) => b);
  assert.ok(songs.saidOf("new-one").created), assert.equal(songs.saidOf("song-7").created, undefined);
});

await part("examples", async () => {
  const b = facts.bundled(), [name, [make]] = [...b][0], one = make();
  assert.ok(facts.example(plain(one)), "As Phase laid it there"), assert.ok(!facts.example({ ...projects.project(name), code: `s("bd")` }), "The name alone says nothing");
  assert.ok(!facts.example({ ...plain(one), code: one.code + "\n// mine" }));
  assert.ok(P.factory.factory().filter((f) => f.kind === "project").length >= b.size - 1, "Each lies under Factory too");
});

await part("views", async () => {
  await fresh();
  const now = Date.now(), day = 864e5;
  await songs.change((b) => { let x = B.said(b, ["song-3"], { edited: now - day, status: "Sketch", note: "The good ending" }); x = B.said(x, ["song-4"], { edited: now - 40 * day, status: "Finished" }); return B.said(x, ["song-5"], { archived: now }); });
  await stock.sayAll(["project/song-3", "project/song-6"], () => ({ tags: ["dub"], folder: "Night" })), await stock.say("project/song-6", { fav: true });
  const of = (v, f = {}) => find.sought(songs.rows().filter((r) => find.inView(r, v)), { ...find.anything(), ...f }).map((r) => r.id);
  assert.equal(of("continue")[0], "song-3"), assert.ok(!of("continue").includes("song-4")), assert.ok(of("all").includes("song-4")), assert.deepEqual(of("archive"), ["song-5"]), assert.deepEqual(of("pinned"), ["song-6"]), assert.ok(!of("unfiled").includes("song-3"));
  assert.deepEqual(of("all", { query: "good ending" }), ["song-3"], "Notes are searched");
  assert.deepEqual(of("all", { tag: "dub", status: "open", from: 60, to: 200 }).sort(), ["song-3", "song-6"].filter((id) => !row(id).facts.own).sort());
  // A tempo in the code is not a number here.
  const own = songs.rows().find((r) => r.facts.own); assert.equal(find.dated(own), ""), assert.ok(!of("all", { from: 20, to: 400 }).includes(own.id)), assert.equal(facts.tempoOf(own.facts), "Tempo in code");
  assert.equal(find.stretch(now - day, now), "Yesterday"), assert.equal(find.stretch(0, now), "From before there were dates");
  assert.deepEqual(find.cleanedFilter({ status: "open", from: 110, to: 125, tag: "dub", order: "nonsense" }), { ...find.anything(), status: "open", from: 110, to: 125, tag: "dub" });
});

await part("sets", async () => {
  await fresh();
  const s = B.newSet("Live", [list[1], list[2]]); await songs.change((b) => B.withSet(b, s)), await songs.change((b) => B.added(b, s.id, [list[1]]));
  const at = () => B.setOf(songs.book(), s.id).entries;
  assert.deepEqual(at().map((e) => e.song), ["song-1", "song-2", "song-1"]), assert.notEqual(at()[0].id, at()[2].id);
  await songs.change((b) => B.cued(b, s.id, at()[2].id, "Slower")), assert.deepEqual(at().map((e) => e.cue), ["", "", "Slower"], "The second time has a cue of its own");
  await songs.change((b) => B.placed(b, s.id, at()[2].id, 0)), assert.deepEqual(at().map((e) => e.cue), ["Slower", "", ""]);
  await songs.goTo(s.id, at()[0].id); assert.equal(open, "song-1"), assert.equal(songs.stage().after.song, "song-1");
  await songs.change((b) => B.removed(b, s.id, at()[1].id)); assert.equal(at().length, 2), assert.ok(list.some((p) => p.id === "song-1"), "Taking it out of a set deletes nothing");
  list[2].name = "Called something else"; await songs.trash(["song-2"]); assert.equal(at()[1].song, "song-2"), assert.ok(!songs.stage().after, "One in the trash is passed by"), await songs.untrash(["song-2"]), assert.equal(songs.stage().after.song, "song-2");
  await songs.trash(["song-2"]), await songs.purge(["song-2"]), assert.equal(at()[1].name, "Called something else", "Its place says what lay there");
});

await part("versions", async () => {
  await fresh();
  const p = list[0]; p.takes = [{ id: "t1" }], p.fromTheFuture = { a: 1 }; p.patch.nodes[0].values = { ...p.patch.nodes[0].values, later: [1, 2] };
  const was = plain(p), v = await songs.saveVersion(p.id, " The long ending ", "Good one");
  assert.equal(v.label, "The long ending"), assert.deepEqual((await songs.versionData(v.id)).fromTheFuture, { a: 1 }), assert.equal((await songs.versionData(v.id)).takes, undefined);
  list[0].bpm = 33, list[0].name = "New name", list[0].takes = [{ id: "t1" }, { id: "t2" }];
  const before = await songs.goBack(v.id), now = list[0];
  assert.equal(now.id, p.id), assert.equal(now.name, "New name", "It keeps its name"), assert.equal(now.takes.length, 2, "and its takes"), assert.equal(now.bpm, was.bpm), assert.deepEqual(now.patch, was.patch), assert.deepEqual(now.fromTheFuture, { a: 1 });
  await songs.goBack(before.id), assert.equal(list[0].bpm, 33, "And forward again");
  assert.equal((await songs.goBack(v.id)).id, before.id, "The same music is not kept twice");
  const id = await songs.asNew(v.id); assert.notEqual(id, p.id), assert.equal(list.find((q) => q.id === id).bpm, was.bpm);
  // One that somebody else wrote and nobody has read is not run by a detour.
  await stock.say("project/song-1", { guest: true }); const g = await songs.saveVersion("song-1", "Unread"), copy = await songs.asNew(g.id); assert.ok(g.guest && stock.notesOf("project/" + copy).guest), await stock.say("project/song-1", { guest: undefined });
  // The list is lost, and each version still says whose it is.
  assert.equal(kept.map.get("phase-version/" + v.id).song, p.id);
  // A sound that was taken out of the library stays for as long as a version plays it.
  P.own.names.push("own_rain", "own_wind"); await stock.say("sound/own_rain", { hidden: true }), await stock.say("sound/own_wind", { hidden: true }); const code = list[4].code;
  list[4].code = `A: s("own_rain own_wind")`; const w = await songs.saveVersion("song-4", "Rain"); list[4].code = `A: s("own_wind")`; assert.deepEqual([...w.files].sort(), ["sound/own_rain", "sound/own_wind"]);
  assert.deepEqual(stock.usersOf("sound", "own_rain").map((u) => u.older), [true]), assert.deepEqual(songs.lonely([w.id]).map((f) => f.key), ["sound/own_rain"], "Only the one that nothing else plays"), list[4].code = code, P.own.names.length = 0;
  await songs.dropVersions([v.id]), assert.equal(kept.map.has("phase-version/" + v.id), false);
});

await part("room", async () => {
  await fresh();
  const bpm = list[0].bpm, v = await songs.saveVersion("song-0", "One"); list[0].bpm = 44; const b = JSON.stringify(songs.book()), l = JSON.stringify(list), many = kept.map.size;
  kept.full = true;
  for (const run of [() => songs.saveVersion("song-0", "Two"), () => songs.goBack(v.id), () => songs.trash(["song-0"]), () => songs.archive(["song-1"]), () => songs.mark(["song-1"], { note: "x" })]) await assert.rejects(run, /no room/);
  assert.equal(JSON.stringify(songs.book()), b), assert.equal(JSON.stringify(list), l), assert.equal(kept.map.size, many), assert.equal(open, "song-0"), kept.full = false;
  // There was room for the version and not for the song.
  room = false; await assert.rejects(() => songs.goBack(v.id), /no room/); room = true; assert.equal(list[0].bpm, 44, "It is as it was"); void bpm;
});

await part("trash", async () => {
  await fresh();
  await songs.mark(["song-9"], { opened: Date.now() });
  await songs.trash(["song-0"]); assert.equal(open, "song-9", "The one that was opened last waits"), assert.equal(list.length, 30, "Nothing is gone"), assert.ok(!stock.stock.items.some((i) => i.key === "project/song-0"));
  await songs.songs.notice.undo(); assert.equal(open, "song-0"), assert.ok(stock.stock.items.some((i) => i.key === "project/song-0"));
  // All of them, and there is a new one to stand in.
  await songs.trash(list.map((p) => p.id)); assert.equal(list.length, 31), assert.ok(!songs.binned(open));
  const loss = songs.lossOf(["song-0"]); assert.deepEqual(loss.songs, [list[0].name]);
  await songs.purge(["song-0", open]); assert.equal(list.length, 30, "Only what lies in the trash can go for good"), assert.ok(list.some((p) => p.id === open));
  // The browser cannot write down that it is gone. Then it may come back, and what it needs has to be there.
  await fresh(); const v = await songs.saveVersion("song-3", "Last"); await songs.trash(["song-3"]), (room = false);
  await assert.rejects(() => songs.purge(["song-3"]), /could not write/), (room = true);
  assert.ok(kept.map.has("phase-version/" + v.id)), assert.ok(songs.binned("song-3")), assert.ok(songs.book().versions.some((k) => k.id === v.id));
});

await part("damaged", async () => {
  const b = B.cleanedBook({ version: 9, extra: 1, songs: { a: { status: "Nonsense", note: 5, later: "kept", edited: "x" }, b: null }, sets: [{ id: "s", entries: [{ id: "e", song: "a", later: 2 }, 7] }, "no"], versions: [{ id: 5 }, { id: "v", song: "a" }], at: 3 });
  assert.equal(b.extra, 1), assert.deepEqual(b.songs, { a: { later: "kept" }, b: {} }), assert.equal(b.sets.length, 1), assert.equal(b.sets[0].entries[0].later, 2), assert.equal(b.versions.length, 1), assert.equal(b.at, undefined);
  for (const raw of [undefined, null, 7, "x", []]) assert.deepEqual(B.cleanedBook(raw), B.empty());
});

const nothing = async () => { list = [{ ...projects.project("Untitled"), id: "blank" }], open = "blank"; for (const k of [...kept.map.keys()]) if (k.startsWith("phase-version/")) kept.map.delete(k); await songs.change(() => B.empty()), await stock.unsay(Object.keys(kept.map.get("phase-library")?.notes ?? {})); };
await part("backup", async () => {
  await fresh();
  list[0].fromTheFuture = [1]; const twins = list.filter((p) => p.name === "Untitled"); assert.ok(twins.length > 1);
  await songs.saveVersion("song-0", "The other ending", "Slow"), list[0].bpm = 61;
  await songs.change((b) => B.withSet(b, B.newSet("EP", [list[0], list[1], list[0]]))), await songs.mark(["song-0"], { note: "Private", status: "Ready", edited: 1.7e12, colour: "#a88cff" });
  await stock.say("project/song-0", { tags: ["dub"], folder: "Night", fav: true }), await songs.trash(["song-2"]);
  const was = plain(list), b = plain(songs.book()), made = await backup.backUp();
  assert.equal(made.projects, 30), assert.equal(made.versions, 1), assert.ok(await backup.isBackup(made.file)), assert.ok(!(await backup.isBackup(new Blob(["PK nothing"]))));
  // A browser that has never seen any of it.
  await nothing();
  const r = await backup.readBackup(made.file); assert.ok(r.projects.every((p) => p.meets === "new"));
  await backup.bringBack(r, "both"); const now = songs.book();
  for (const p of was) assert.deepEqual(plain(list.find((q) => q.id === p.id)), p);
  assert.deepEqual(plain(now.sets), b.sets), assert.deepEqual(now.songs["song-0"], b.songs["song-0"]), assert.ok(songs.binned("song-2")), assert.equal(now.versions[0].label, "The other ending");
  assert.deepEqual((({ tags, folder, fav }) => ({ tags, folder, fav }))(stock.notesOf("project/song-0")), { tags: ["dub"], folder: "Night", fav: true });
  assert.notEqual((await songs.versionData(now.versions[0].id)).bpm, 61);
  // Once more changes nothing.
  const again = await backup.bringBack(await backup.readBackup(made.file), "both"); assert.equal(again.added, 0), assert.equal(again.sets, 0), assert.equal(list.length, 31);
  // Changed since then: both, with the set and the version going to the right one.
  list.find((p) => p.id === "song-0").bpm = 99; const two = await backup.readBackup(made.file); assert.equal(two.projects.filter((p) => p.meets === "differs").length, 1);
  await backup.bringBack(two, "both"); assert.equal(list.find((p) => p.id === "song-0").bpm, 99), assert.equal(list.find((p) => p.name.endsWith("(backup)")).bpm, 61);
  // Or in its place, and then what was there is a version.
  await backup.bringBack(await backup.readBackup(made.file), "replace"); assert.equal(list.find((p) => p.id === "song-0").bpm, 61); const auto = songs.book().versions.find((v) => v.auto && v.song === "song-0"); assert.equal((await songs.versionData(auto.id)).bpm, 99);
});

await part("refused", async () => {
  await fresh(); await songs.saveVersion("song-0", "One"); const made = await backup.backUp(), bytes = new Uint8Array(await made.file.arrayBuffer());
  const hurt = bytes.slice(); hurt[(bytes.length / 2) | 0] ^= 255;
  for (const [file, why] of [[new Blob([hurt]), /damaged/], [new Blob([bytes.slice(0, bytes.length - 300)]), /damaged/], [new Blob(["hello"]), /damaged/]]) await assert.rejects(() => backup.readBackup(file), why);
  const other = zip.zipper(); other.add("phase-backup.json", new TextEncoder().encode(JSON.stringify({ format: "phase-backup", formatVersion: 99 }))); await assert.rejects(async () => backup.readBackup(other.end()), /newer Phase/);
  // Called off half way, and no room: everything is as it was.
  await nothing(); const r = await backup.readBackup(made.file), had = () => JSON.stringify([list, songs.book().songs, songs.book().versions, songs.book().sets, [...kept.map.keys()].sort()]), was = had();
  let asked = 0; await assert.rejects(() => backup.bringBack(r, "both", () => {}, () => ++asked > 12), /Called off/); assert.equal(had(), was);
  room = false; await assert.rejects(() => backup.bringBack(r, "both"), /no room/); room = true; assert.equal(had(), was);
  await assert.rejects(() => backup.backUp(undefined, () => {}, () => true).then((x) => { if (!x.files) throw new backup.Called("Called off."); }), /Called off/);
  assert.equal((await backup.bringBack(r, "both")).added, 30);
});

await part("package", async () => {
  await fresh(); await songs.mark(["song-1"], { note: "Do not tell anybody", status: "Sketch" }), await songs.saveVersion("song-1", "Secret ending");
  const p = list[1], zipped = await P.pack.pack([{ kind: "project", id: p.id, name: p.name, data: plain(p), notes: stock.notesOf("project/song-1"), shot: "", needs: P.needs.needsOf("project", plain(p), p.name) }], { name: "One", said: { by: "", version: "1", licence: "", credit: "", about: "", how: "", tags: [] }, left: [], recordings: false }, { file: async () => undefined, recording: async () => undefined, recordings: () => [], notes: (k) => stock.notesOf(k) });
  const { unzipSync, strFromU8 } = await import("fflate"); const text = Object.values(unzipSync(zipped)).map((v) => strFromU8(v)).join("\n");
  for (const w of ["Do not tell", "Secret ending", "Sketch"]) assert.ok(!text.includes(w), w + " stays at home");
});
console.log(`songs model passed, ${n} parts`);
