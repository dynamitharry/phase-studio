// What stands between the projects and being lost. They lie in one place in this browser, so:
//
// - what could not be read is never written over,
// - a project that is damaged is laid aside, and taken from the copy of last time if it is there,
// - when there is no room it is said, and tried again with the next change,
// - two windows never write over each other. One of them saves, and the other says that it does not.
import { get, set, createStore } from "idb-keyval";
import type { Library, Project } from "./projects";

const MAIN = "phase-v1",
  /** As it was the last time Phase was opened and all of it could be read. */
  BEFORE = "phase-before",
  /** What could not be used. Nobody has to look here, but it is not thrown away either. */
  HURT = "phase-damaged",
  LOCK = "phase-projects",
  TAKE = "phase-take-over";
export type Trouble = "" | "unread" | "full" | "elsewhere" | "mended";
export const keep = $state({ trouble: "" as Trouble, /** Projects that were damaged, and whether an older copy of each was found. */ hurt: [] as { name: string; found: boolean }[], /** Goes up when it is time to save again. */ turn: 0 });
let may = false,
  mine = false,
  seen = "";
/** Whether this window is the one that saves. */
export const holds = () => may;
/** Others that keep something beside the projects, and whether it still is as this window read it. */
export const others: (() => Promise<boolean>)[] = [];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sound = (p: any): p is Project => !!p && typeof p === "object" && typeof p.id === "string" && typeof p.name === "string" && typeof p.code === "string" && Number.isFinite(p.bpm);
async function read(key: string): Promise<any> {
  for (let i = 1; ; i++)
    try {
      return await get(key);
    } catch (e) {
      // A browser that has just woken sometimes says no the first time.
      if (i === 4) throw e;
      await wait(200 * i);
    }
}

/** One window at a time has the projects. Answers whether it is this one. */
async function alone(): Promise<boolean> {
  if (!navigator.locks) return true;
  let steal = false;
  try {
    steal = !!sessionStorage.getItem(TAKE);
    sessionStorage.removeItem(TAKE);
  } catch {}
  return new Promise((done) => {
    const late = setTimeout(() => done(false), 900);
    navigator.locks
      .request(LOCK, { steal }, () => {
        clearTimeout(late);
        mine = true;
        done(true);
        void freed();
        return new Promise(() => {});
      })
      .catch(() => {
        // Another window has taken them over.
        mine = may = false;
        keep.trouble = "elsewhere";
        done(false);
      });
  });
}
/** The other window has gone. If it left things as they were when this one was opened, this one goes on. */
async function freed() {
  if (keep.trouble !== "elsewhere") return;
  try {
    if (JSON.stringify(await read(MAIN)) !== seen) return;
    for (const same of others) if (!(await same())) return;
  } catch {
    return;
  }
  may = true;
  keep.trouble = "";
  keep.turn++;
}
/** Go on in this window, with what is saved. */
export function takeOver() {
  try {
    sessionStorage.setItem(TAKE, "1");
  } catch {}
  location.reload();
}

/** What is kept here, or nothing if nobody has been here. Throws when it cannot be read, and then nothing is saved. */
export async function kept(): Promise<Library | undefined> {
  const one = await alone();
  let now: any, old: any;
  try {
    now = await read(MAIN);
    if (now === undefined || !Array.isArray(now?.list) || !now.list.length || !now.list.every(sound)) old = await read(BEFORE);
  } catch (e) {
    keep.trouble = "unread";
    throw e;
  }
  may = one;
  if (!one) keep.trouble = "elsewhere";
  seen = JSON.stringify(now);
  if (now === undefined && old === undefined) return;
  const list: any[] = Array.isArray(now?.list) ? now.list : [],
    before: Project[] = (Array.isArray(old?.list) ? old.list : []).filter(sound),
    bad = list.filter((p) => !sound(p));
  if (list.length && !bad.length) {
    if (one) void set(BEFORE, now).catch(() => {});
    return now;
  }
  const found = (p: any) => before.find((b) => b.id === p?.id),
    there = list.flatMap((p) => (sound(p) ? p : (found(p) ?? []))),
    next = there.length ? there : before;
  keep.hurt = bad.length ? bad.map((p) => ({ name: found(p)?.name ?? (typeof p?.name === "string" && p.name ? p.name : "A project without a name"), found: !!found(p) })) : [{ name: "All of them", found: !!before.length }];
  if (one) {
    try {
      await set(HURT, [...((await get(HURT)) ?? []), { when: Date.now(), was: bad.length ? bad : now }].slice(-5));
    } catch {
      // It could not be laid aside, so what is there is left as it is.
      may = false;
      keep.trouble = "unread";
    }
    if (may) keep.trouble = "mended";
  }
  if (!next.length) return;
  const base = now && typeof now === "object" ? now : old;
  return { ...base, list: next, id: next.some((p) => p.id === base.id) ? base.id : next[0].id };
}
let asked = false;
/** The same place as everything else that is kept here. Told to finish at once: when the page is
 *  on its way out there is nobody left to say that the last thing was the last. */
let place: ReturnType<typeof createStore> | undefined;
const write = (data: Library) =>
  (place ??= createStore("keyval-store", "keyval"))("readwrite", (store) => {
    store.put(data, MAIN);
    store.transaction.commit?.();
    return new Promise<void>((done, not) => {
      store.transaction.oncomplete = () => done();
      store.transaction.onabort = store.transaction.onerror = () => not(store.transaction.error);
    });
  });
/** Answers whether it is saved. */
export async function put(data: Library, returning: boolean): Promise<boolean> {
  if (!may) return false;
  try {
    await write(data);
  } catch {
    if (may) keep.trouble = "full";
    return false;
  }
  if (keep.trouble === "full") keep.trouble = "";
  // Whoever comes back wants it to stay. The browser may clear what has not been asked for.
  if (returning && !asked) void navigator.storage?.persist?.().catch(() => {});
  asked = true;
  return true;
}
