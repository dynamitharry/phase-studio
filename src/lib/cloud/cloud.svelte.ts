// Going on with a song on another device. It is saved here first, always, and then sent, sealed,
// when there is time. Nothing here stands in the way of the music: without a net, without a library in
// the cloud and without an Exchange everything is as it was.
//
// What waits to be sent is not a list of its own. It is the song itself, held against what was sent
// last (`mark`), so a page that is closed in the middle goes on where it was when it is opened again.
// Pieces that got there are not sent twice.
//
// Two devices can have changed the same song. Then nothing is done until somebody has chosen, and
// whatever they choose the other one is still there: as a version here, or as an older one there.
import { createStore, del, get, set } from "idb-keyval";
import { untrack } from "svelte";
import { keep, holds } from "../keep.svelte";
import { clock } from "../playback.svelte";
import type { Project } from "../projects";
import { jamOf } from "../together/jams.svelte";
import { said } from "../songs/book";
import { book, change, expected, saveVersion, songOf, songs, tell, binned, unputVersion } from "../songs/songs.svelte";
import { rewired, type FileKind } from "../stock/kinds";
import { hex } from "../stock/package";
import { admitted } from "../stock/admit";
import { newId, notesOf, restoreStock, say, studio, whole } from "../stock/stock.svelte";
import { exchange } from "../exchange/client.svelte";
import { differences, fileKey, packed, SONG, summed, unpacked, type Doc, type Filed, type Names } from "./pack";
import { openCloud, Shut, shut, vault, type Code, type Head, type Kept } from "./vault";

/** One song here and the one it goes with there. */
export type Link = {
  song: string;
  project: string;
  /** The Exchange it lies on. */
  at: string;
  /** The version there that this one comes from, and how the song was then. */
  base: number;
  mark: string;
  /** When all of it was there last. */
  saved: number;
  names: Names;
  /** One that was sent and not answered. It is asked for again under the same name, and is there once. */
  op?: { id: string; mark: string; base: number };
  /** Another device has sent something, and here it has been changed as well, or is open. */
  there?: { n: number; changed: number; device: string; /** The song has been changed here too. */ differs: boolean };
  /** It was deleted there. This one is not sent again unless somebody says so. */
  gone?: true;
  /** Why it did not get there, when trying again by itself does not help. */
  wrong?: { code: Code; text: string };
};
type Doing = { what: "sending" | "fetching"; done: number; of: number };
export const cloud = $state({
  /** Somebody has turned it on in this browser. */
  on: false,
  ready: false,
  is: "asking" as "asking" | "ready" | "elsewhere" | Code,
  links: {} as Record<string, Link>,
  doing: {} as Record<string, Doing>,
  /** Changed here, and not there yet. */
  waiting: {} as Record<string, true>,
  /** On their way here, and not songs yet. */
  coming: 0,
});
const KEY = "phase-cloud",
  QUIET = 4000,
  LONGEST = 30000,
  LOOK = 60000;
/** Pieces that have come and are not a song yet. Apart from everything else, so that it can all be thrown away. */
let stage_: ReturnType<typeof createStore> | undefined;
const stage = () => (stage_ ??= createStore("phase-cloud-pieces", "pieces"));
let hosting = () => false,
  began = false;
const device = (() => {
  const u = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : /CrOS/.test(u) ? "Chromebook" : /Linux/.test(u) ? "Linux" : "Another device";
})();

// --- what is known here ---------------------------------------------------------------------------
let writing: Promise<unknown> = Promise.resolve();
const keepLinks = () => (writing = writing.then(() => set(KEY, { version: 1, on: cloud.on, links: $state.snapshot(cloud.links) })).catch(() => {}));
const put = (song: string, more: Partial<Link>) => {
  const l = cloud.links[song];
  if (!l) return;
  cloud.links[song] = { ...l, ...more };
  return keepLinks();
};
const linkOf = (project: string) => Object.values(cloud.links).find((l) => l.project === project);
const here = () => Object.values(cloud.links).filter((l) => l.at === exchange.at && songOf(l.song) && !binned(l.song));
/** Whether its picture can be taken away under somebody: it is open, and is being played or shared. */
export const inUse = (song: string) => studio.current()?.id === song && (clock.status === "Playing" || hosting() || Object.keys(jamOf(song).marks).length + jamOf(song).extra.length + jamOf(song).turned.length > 0);
const ask = <T = any>(does: string, what?: object, hand?: Transferable[]) => vault<T>(exchange.at, does, what, hand);

// --- one thing at a time ----------------------------------------------------------------------------
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T>(run: () => Promise<T>): Promise<T> => {
  const r = queue.then(run);
  queue = r.catch(() => {});
  return r;
};
let timer: ReturnType<typeof setTimeout> | undefined,
  due = 0,
  since = 0,
  tries = 0;
/** Go over all of it, in a while. */
function soon(ms: number) {
  const at = Date.now() + ms;
  if (timer && due <= at && ms > 0) return;
  clearTimeout(timer);
  due = at;
  timer = setTimeout(() => ((timer = undefined), void round()), ms);
}
/** Somebody has worked on a linked song. It is sent when the hands have been still for a moment, or now and then while they are not. */
function touched() {
  since ||= Date.now();
  const at = Math.min(Date.now() + QUIET, since + LONGEST);
  clearTimeout(timer);
  due = at;
  timer = setTimeout(() => ((timer = undefined), void round()), Math.max(0, at - Date.now()));
}
const general = (c: Code) => ["out", "denied", "none", "locked", "offline", "other"].includes(c);

/** Look at what is there, send what is new here, and take in what is new there where that hurts nobody. */
export const round = () => inTurn(async () => {
  since = 0;
  if (!cloud.on || !exchange.at) return;
  if (!holds()) return void (cloud.is = "elsewhere");
  const list = here();
  if (!list.length) return;
  for (const l of list) {
    const p = await packed(l.song, l.names);
    if (p && p.doc.mark !== l.mark) cloud.waiting[l.song] = true;
    else delete cloud.waiting[l.song];
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) return void ((cloud.is = "offline"), soon(LOOK));
  try {
    const s = await ask<{ is: Code | "ready"; grants?: Record<string, unknown> }>("state");
    cloud.is = s.is;
    if (s.is !== "ready") return s.is === "offline" ? later() : soon(LOOK * 5);
    const heads = await ask<Record<string, Head>>("heads");
    for (const l of list) {
      // Somebody else can have signed in, or the library been locked since. Then it is nobody's to send.
      if (!heads[l.project]) {
        await put(l.song, { wrong: { code: "unlinked", text: "This browser is not let in to it in the cloud now. Open your cloud, and get it on this device" } });
        continue;
      }
      try {
        await one(l.song, heads[l.project]);
      } catch (e) {
        const x = e instanceof Shut ? e : new Shut("refused", (e as Error).message);
        if (general(x.code)) throw x;
        if (x.code === "deleted") await put(l.song, { gone: true, wrong: undefined });
        else if (["differs", "again", "missing"].includes(x.code)) soon(1500);
        else await put(l.song, { wrong: { code: x.code, text: x.message } });
      }
      delete cloud.doing[l.song];
    }
    tries = 0;
    soon(LOOK);
  } catch (e) {
    cloud.doing = {};
    const code = e instanceof Shut ? e.code : "offline";
    cloud.is = code === "other" ? "asking" : general(code) ? code : "offline";
    cloud.is === "offline" || code === "other" ? later() : soon(LOOK * 5);
  }
});
/** Not at once, and less often the longer it has been gone. */
function later() {
  soon(Math.min(5 * LOOK, 3000 * 2 ** Math.min(tries++, 7)) * (0.8 + Math.random() * 0.4));
}

async function one(song: string, h: Head) {
  let l = cloud.links[song];
  if (!l) return;
  if (h.state === "deleted") return void (await put(song, { gone: true, there: undefined, wrong: undefined }));
  if (l.gone) await put(song, { gone: undefined }), (l = cloud.links[song]);
  const p = await packed(song, l.names);
  if (!p) return;
  const changed = p.doc.mark !== l.mark;
  if (h.head < l.base) {
    // Less than there was. Somebody has put the cloud back to an older day, and it is not taken for news.
    return void (await put(song, { wrong: { code: "gone", text: "The cloud has an older version than this device has sent. Nothing here has changed. Send this one to put it right." } }));
  }
  if (h.head > l.base) {
    const v = await ask<Version_>("version", { project: l.project, n: h.head }),
      d = await docOf(l.project, v);
    // It is the one from here, and the answer was lost. Or both have done the same.
    if (d.mark === p.doc.mark || (l.op && l.op.base === h.head - 1 && l.op.mark === d.mark)) {
      await put(song, { base: h.head, mark: d.mark, saved: v.made, op: undefined, there: undefined, wrong: undefined, names: p.names });
      void ask("have", { project: l.project, n: h.head }).catch(() => {});
      if (d.mark === p.doc.mark) return void delete cloud.waiting[song];
      return one(song, { ...h, head: h.head });
    }
    await put(song, { there: { n: h.head, changed: h.changed, device: h.device || "another device", differs: changed }, wrong: undefined });
    // Taken in by itself only when nobody has it in front of them and nothing would be lost.
    if (!changed && studio.current()?.id !== song && !notesOf("project/" + song).guest) await take(song, h.head);
    return;
  }
  if (l.there) await put(song, { there: undefined });
  if (!changed) return void (delete cloud.waiting[song], l.wrong && (await put(song, { wrong: undefined })));
  await send(song, l.base);
}

// --- sending -------------------------------------------------------------------------------------------
async function send(song: string, base: number) {
  const l = cloud.links[song],
    p = (await packed(song, l.names))!,
    all = [...new Set(p.files.flatMap((f) => f.parts))];
  const { missing } = await ask<{ missing: string[] }>("begin", { project: l.project, parts: all });
  let at = 0;
  cloud.doing[song] = { what: "sending", done: 0, of: missing.length };
  for (const sha256 of missing) {
    const data = (await p.read(sha256)).buffer;
    await ask("part", { project: l.project, sha256, data }, [data]);
    cloud.doing[song] = { what: "sending", done: ++at, of: missing.length };
  }
  const op = l.op?.mark === p.doc.mark && l.op.base === base ? l.op : { id: newId().replaceAll("-", ""), mark: p.doc.mark, base };
  // Written down before it is asked for, so that an answer that never came is not a riddle afterwards.
  await put(song, { op });
  const got = await ask<{ n: number; made: number }>("commit", { project: l.project, base, op: op.id, name: p.doc.song.name, device, soft: base > 0 && Date.now() - l.saved < 6e5, files: p.files });
  await put(song, { base: got.n, mark: p.doc.mark, saved: got.made, names: p.names, op: undefined, there: undefined, wrong: undefined });
  delete cloud.doing[song];
  const now = await packed(song, p.names);
  // It went on while it was sent.
  if (now && now.doc.mark !== p.doc.mark) touched();
  else delete cloud.waiting[song];
}

// --- fetching -------------------------------------------------------------------------------------------
type Version_ = { n: number; made: number; name: string; device: string; files: Filed[] };
/** One file of it, whole and looked at. What has come already is not fetched again. */
async function fileOf(project: string, f: Filed, step: () => void = () => {}): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Uint8Array(f.bytes);
  let at = 0;
  for (const sha256 of f.parts) {
    let piece = await get<Uint8Array>(sha256, stage()).catch(() => undefined);
    if (!piece) {
      piece = new Uint8Array((await ask<{ data: ArrayBuffer }>("fetch", { project, sha256 })).data);
      if (f.key !== SONG) await set(sha256, piece, stage()).catch(() => {});
    }
    if (at + piece.length > out.length) throw new Shut("sealed", "A file from the cloud is not what it should be. Nothing here has changed.");
    out.set(piece, at), (at += piece.length);
    step();
  }
  if (at !== f.bytes || (await hex(out)) !== f.sha256) throw new Shut("sealed", "A file from the cloud is not what it should be. Nothing here has changed.");
  return out;
}
async function docOf(project: string, v: Version_): Promise<Doc> {
  const f = v.files.find((k) => k.key === SONG);
  if (!f || f.bytes > 1e8) throw new Shut("sealed", "There is no song in what the cloud sent.");
  return unpacked(await fileOf(project, f));
}
const swept = () => stage()("readwrite", (s) => void s.clear()).catch(() => {});

/** Have a version here. Into the song it belongs to, which is kept as a version first, or as a song of its own.
 *  All of it or nothing, and nothing in it is run. Answers with the song, or nothing if somebody said no. */
async function bring(project: string, n: number, into?: string): Promise<{ id: string; doc: Doc; names: Names; made: number; missing: string[] } | undefined> {
  await restoreStock();
  const v = await ask<Version_>("version", { project, n }),
    doc = await docOf(project, v),
    files = v.files.filter((f) => f.key !== SONG),
    link = into ? cloud.links[into] : undefined,
    have = new Map<string, string>(),
    mark = into ?? project;
  if (!files.every((f) => fileKey(f.key))) throw new Shut("sealed", "There is something in it that is not a file Phase knows.");
  const wanted: Filed[] = [];
  // What is here already is not fetched.
  for (const f of files) {
    const kind = f.key.slice(0, f.key.indexOf("/") + 1),
      mine = [Object.entries(link?.names ?? {}).find(([k, name]) => k.startsWith(kind) && kind + name === f.key)?.[0], f.key].find((k) => k) as string;
    (await summed(mine))?.sha256 === f.sha256 ? have.set(f.key, mine.slice(kind.length)) : wanted.push(f);
  }
  let done = 0;
  const of = wanted.reduce((a, f) => a + f.parts.length, 0);
  cloud.doing[mark] = { what: "fetching", done, of };
  for (const f of wanted) await fileOf(project, f, () => (cloud.doing[mark] = { what: "fetching", done: ++done, of }));
  if (!holds()) throw Error("This window does not save. Phase is open in another one.");
  const laid: string[] = [],
    was = book();
  try {
    return await whole(async (add) => {
      for (const f of wanted) {
        const cut = f.key.indexOf("/");
        have.set(f.key, await add.file(f.key.slice(0, cut) as FileKind, f.key.slice(cut + 1), f.type, await fileOf(project, f)));
      }
      const names: Names = {},
        back: Record<string, string> = {};
      for (const [key, name] of have) {
        const kind = key.slice(0, key.indexOf("/") + 1);
        back[key] = name;
        if (kind + name !== key) names[kind + name] = key.slice(kind.length);
      }
      const song = Object.keys(names).length ? rewired(doc.song, back) : doc.song,
        id = into ?? newId(),
        key = "project/" + id;
      if (into) {
        if (inUse(into)) throw new Shut("refused", "It is being played. Stop it first, and then take the other one in.");
        let next = { ...song, id } as Project;
        if (studio.current()?.id === into) {
          // Going on in it can make it run, so what somebody else wrote is shown first, as it is everywhere.
          const ok = await admitted({ key, kind: "project", name: song.name, notes: { ...notesOf(key), guest: doc.notes.guest } }, next);
          if (!ok) return undefined;
          next = ok;
        }
        const before = await saveVersion(into, "Before the one from the cloud", "", true);
        if (!was.versions.some((k) => k.id === before.id)) laid.push(before.id);
        if (inUse(into)) throw new Shut("refused", "It is being played. Stop it first, and then take the other one in.");
        studio.swap(into, next);
      } else expected(id), studio.add({ ...song, id } as Project);
      const { folder: _f, fav: _v, ...notes } = { ...doc.notes };
      await say(key, { ...notes, guest: doc.notes.guest, shot: doc.notes.shot, origin: doc.notes.origin });
      await change((b) => said(b, [id], { status: doc.said.status, note: doc.said.note, colour: doc.said.colour, edited: v.made, ...(into ? {} : { created: Date.now() }) }));
      if (!(await studio.save())) throw Error("There is no room for it in this browser. Everything is as it was.");
      return { id, doc, names, made: v.made, missing: doc.missing };
    });
  } catch (e) {
    for (const v of laid) await change((b) => ({ ...b, versions: b.versions.filter((k) => k.id !== v) })).catch(() => {}), await unputVersion(v);
    throw e;
  } finally {
    delete cloud.doing[mark];
  }
}
/** The newest one there, in the place of the one here. */
async function take(song: string, n: number): Promise<boolean> {
  const l = cloud.links[song],
    got = await bring(l.project, n, song);
  if (!got) return false;
  const p = await packed(song, got.names);
  await put(song, { base: n, mark: p!.doc.mark, saved: got.made, names: p!.names, there: undefined, wrong: undefined, op: undefined });
  delete cloud.waiting[song];
  void ask("have", { project: l.project, n }).catch(() => {});
  await swept();
  return true;
}
const many = (n: number) => `${n} ${n === 1 ? "file" : "files"}`,
  lacking = (m: string[]) => (m.length ? ` ${many(m.length)} that it plays ${m.length === 1 ? "was" : "were"} missing when it was sent.` : "");

// --- what somebody presses -------------------------------------------------------------------------------
/** A song that is there and not here. */
async function arrive(project: string, n: number) {
  const old = linkOf(project);
  if (old && songOf(old.song)) return void (await put(old.song, { wrong: undefined }), soon(0));
  cloud.coming++;
  try {
    await inTurn(async () => {
      if (!n) n = (await ask<Record<string, Head>>("heads"))[project]?.head ?? 0;
      if (!n) throw Error("Nothing has come to the cloud yet. Look again in a while.");
      const got = (await bring(project, n))!;
      if (old) delete cloud.links[old.song];
      const p = await packed(got.id, got.names);
      cloud.links[got.id] = { song: got.id, project, at: exchange.at, base: n, mark: p!.doc.mark, saved: got.made, names: p!.names };
      await keepLinks();
      void ask("have", { project, n }).catch(() => {});
      await swept();
      tell(`${got.doc.song.name} is here now. Open it when you like.${lacking(got.missing)}`);
    });
  } finally {
    cloud.coming--;
  }
  soon(0);
}
/** What would be sent, before anything is. */
export async function weighed(song: string) {
  await restoreStock();
  const p = await packed(song);
  return p && { name: p.doc.song.name, bytes: p.bytes, files: p.files.length - 1, missing: p.doc.missing.map((k) => k.slice(k.indexOf("/") + 1).replace(/^own_/, "")), outside: p.doc.outside };
}
export type Weighed = NonNullable<Awaited<ReturnType<typeof weighed>>>;
/** Open the page there, for a song that is to be synced or to choose what to have here. Right as a button is pressed. */
export function visit(song?: string, w?: Weighed): boolean {
  const ok = openCloud(exchange.at, song && w ? { op: "sync", song: { id: song, ...w, missing: [...w.missing], outside: [...w.outside] } } : { op: "open" }, (type, m) => {
    if (type === "changed") return shut(), soon(300);
    if (type === "fetch") return void arrive(m.project, m.n).catch((e) => tell(e.message, undefined, true));
    if (!song || !songOf(song)) return;
    cloud.links[song] = { song, project: m.project, at: exchange.at, base: 0, mark: "", saved: 0, names: {} };
    cloud.waiting[song] = true;
    void keepLinks();
    soon(0);
  }, () => soon(0));
  if (!ok) tell("The browser did not open the window. Let this page open windows, and press again.", undefined, true);
  return ok;
}
export const again = (song?: string) => {
  if (song) void put(song, { wrong: undefined });
  tries = 0;
  soon(0);
};
/** This one is the newest from now on. The other is an older version there. */
export const useMine = (song: string) => inTurn(async () => {
  const l = cloud.links[song],
    h = (await ask<Record<string, Head>>("heads"))[l.project];
  if (!h) throw Error("This browser does not reach it in the cloud now.");
  await put(song, { base: h.head, op: undefined, there: undefined, wrong: undefined });
  await send(song, h.head);
});
/** The other one, in the place of this. This one is kept as a version. */
export const useTheirs = (song: string) => inTurn(async () => {
  const l = cloud.links[song];
  if (l.there && (await take(song, l.there.n))) tell(`${songOf(song)?.name} is as it is in the cloud. How it was here is kept as a version.`);
});
/** Both. The song here stays where it is, open or not, and is a song of its own from now on. The other comes beside it. */
export const keepBoth = (song: string) => inTurn(async () => {
  const l = cloud.links[song],
    n = l.there?.n;
  if (!n) return;
  const got = (await bring(l.project, n))!,
    p = await packed(got.id, got.names);
  const { [song]: _, ...rest } = $state.snapshot(cloud.links) as Record<string, Link>;
  cloud.links = { ...rest, [got.id]: { ...l, song: got.id, base: n, mark: p!.doc.mark, saved: got.made, names: p!.names, there: undefined, wrong: undefined, op: undefined } };
  delete cloud.waiting[song];
  await keepLinks();
  void ask("have", { project: l.project, n }).catch(() => {});
  await swept();
  const mine = songOf(song)!,
    name = mine.name;
  // So that one can be told from the other in a list.
  if (got.doc.song.name === name) mine.name = `${name} (this ${device})`.slice(0, 60);
  tell(`You have both. ${got.doc.song.name} goes on syncing, and ${mine.name} is on this device only.`);
});
/** What is different, in words. */
export async function compared(song: string): Promise<{ list: string[]; here: number; there: number }> {
  const l = cloud.links[song],
    v = await ask<Version_>("version", { project: l.project, n: l.there!.n }),
    p = (await packed(song, l.names))!;
  return { list: differences(p, { doc: await docOf(l.project, v), files: v.files }), here: book().songs[song]?.edited ?? 0, there: v.made };
}
export const history = async (song: string) => (await ask<{ versions: Kept[] }>("history", { project: cloud.links[song].project })).versions;
/** An older one, as a song of its own that is not synced. */
export const asCopy = (song: string, n: number, when: string) => inTurn(async () => {
  const got = (await bring(cloud.links[song].project, n))!;
  const p = songOf(got.id);
  if (p) p.name = `${p.name}, ${when}`.slice(0, 60);
  await swept();
  tell(`${p?.name} is a project of its own, on this device only.${lacking(got.missing)}`);
  return got.id;
});
/** Back to an older one. How it is now is a version here, and the older one is sent as the newest. */
export const goBackTo = (song: string, n: number) => inTurn(async () => {
  const got = await bring(cloud.links[song].project, n, song);
  if (!got) return;
  await put(song, { names: got.names });
  cloud.waiting[song] = true;
  await swept();
  soon(0);
  tell(`${songOf(song)?.name} is as it was then. How it was a moment ago is kept as a version.`);
});
/** No more of it from here. The cloud has what it has, and so does this device. */
export const unlink = (song: string) => inTurn(async () => {
  const l = cloud.links[song];
  if (!l) return;
  delete cloud.links[song];
  delete cloud.waiting[song];
  await keepLinks();
  await ask("forget", { project: l.project }).catch(() => {});
});

// --- how it stands, in words -------------------------------------------------------------------------------
export type Standing = { is: "only" | "waiting" | "sending" | "fetching" | "synced" | "offline" | "update" | "conflict" | "deleted" | "wrong"; text: string; /** What can be pressed for it. */ way?: "cloud" | "again" | "send" };
export function standing(song: string): Standing {
  const l = cloud.links[song],
    d = cloud.doing[song];
  if (!l) return { is: "only", text: "On this device only" };
  if (l.at !== exchange.at) return { is: "wrong", text: "It is synced with another Exchange than the one you use now" };
  if (l.gone) return { is: "deleted", text: "Deleted in the cloud from another device. This copy is still here" };
  if (l.there?.differs) return { is: "conflict", text: `Changed here, and on another device (${l.there.device})` };
  if (d) return { is: d.what, text: d.what === "sending" ? (d.of ? `Sending, ${d.done} of ${d.of}` : "Sending") : `Fetching, ${d.done} of ${d.of}` };
  if (cloud.is === "elsewhere") return { is: "wrong", text: "Phase is open in another window, and that one syncs" };
  if (cloud.is === "out") return { is: "wrong", text: "Saved here. Sign in again to sync", way: "cloud" };
  if (cloud.is === "locked" || cloud.is === "none") return { is: "wrong", text: "Saved here. Your cloud library is locked in this browser", way: "cloud" };
  if (cloud.is === "denied") return { is: "wrong", text: "Saved here. Sync is not open for the identity that is signed in", way: "cloud" };
  if (l.wrong) return { is: "wrong", text: l.wrong.text.replace(/\.$/, ""), way: l.wrong.code === "gone" ? "send" : ["full", "projects", "unlinked"].includes(l.wrong.code) ? "cloud" : "again" };
  if (l.there) return { is: "update", text: `A newer one from another device (${l.there.device}) is ready` };
  if (cloud.is === "offline") return { is: "offline", text: cloud.waiting[song] ? "Saved here. It is sent when there is a connection" : "No connection. All of it was sent before", way: "again" };
  if (cloud.waiting[song] || !l.saved) return { is: "waiting", text: "Saved here, and waiting to be sent" };
  return { is: "synced", text: "Saved here and in the cloud" };
}

// --- beginning ------------------------------------------------------------------------------------------------
/** Called once, when the projects are here. `turnOn` is when somebody came by the link on the Exchange's page. */
export async function begin(more: { hosting: () => boolean }, turnOn = false) {
  hosting = more.hosting;
  if (!began) {
    began = true;
    const k = await get<{ on?: boolean; links?: Record<string, Link> }>(KEY).catch(() => undefined);
    cloud.on = !!k?.on;
    cloud.links = k?.links && typeof k.links === "object" ? k.links : {};
    for (const l of Object.values(cloud.links)) if (!l || typeof l.project !== "string" || typeof l.song !== "string") delete cloud.links[l?.song];
    await restoreStock();
    // What has been thrown away for good is not ours to speak of any more. Not when something could not be read.
    if (songs.ready && !keep.trouble && !keep.hurt.length) for (const l of Object.values(cloud.links)) if (!songOf(l.song)) delete cloud.links[l.song];
    cloud.ready = true;
    watch();
  }
  if (turnOn && !cloud.on) cloud.on = true;
  if (turnOn) await keepLinks();
  soon(1500);
}
export async function turnOff() {
  cloud.on = false;
  await del(KEY).catch(() => {});
  cloud.links = {};
  cloud.waiting = {};
  await swept();
  shut();
}
function watch() {
  let seen = new Map<string, unknown>();
  $effect.root(() => {
    $effect(() => {
      // Each song is read as a plain copy that is the same one until something in it has changed.
      const now = new Map<string, unknown>();
      for (const id of Object.keys(cloud.links)) {
        const p = songOf(id);
        if (p) now.set(id, studio.plain(p)), now.set(id + "/notes", JSON.stringify([notesOf("project/" + id), book().songs[id]?.status, book().songs[id]?.note, book().songs[id]?.colour]));
      }
      const fresh = [...now].some(([k, v]) => seen.has(k) && seen.get(k) !== v);
      seen = now;
      if (fresh) untrack(touched);
    });
    // What waited for the music to stop, or for the song to be left.
    $effect(() => {
      void clock.status, void studio.current()?.id;
      if (untrack(() => Object.values(cloud.links).some((l) => l.there && !l.there.differs))) untrack(() => soon(1000));
    });
  });
  const look = () => { if (document.visibilityState === "visible" && Object.keys(cloud.links).length) soon(800); };
  addEventListener("online", () => ((tries = 0), soon(300)));
  addEventListener("offline", () => void (cloud.is = "offline"));
  addEventListener("focus", look);
  document.addEventListener("visibilitychange", look);
}
