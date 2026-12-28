// What somebody was making when the page went away. It is not the library: nothing
// there changes until they say so, and this is gone when they have kept it.
import { cleanedPortable, groupOf, type Portable } from "./portable";
import { empty } from "./templates";

const KEY = "phase-portable-draft";
export type View = "build" | "design" | "connect" | "play";
export const views: View[] = ["build", "design", "connect", "play"];
export type Draft = { it: Portable; view: View; page: string; at: number };
const MOST = 8;
function read(raw: any): Draft[] {
  if (!raw?.it) return [];
  const it = cleanedPortable(raw.it) ?? (raw.it.patch?.groups?.[0]?.members?.length === 0 ? { ...empty(String(raw.it.name ?? "New instrument").slice(0, 40)), ...(typeof raw.it.id === "string" ? { id: raw.it.id.slice(0, 24) } : {}) } : undefined);
  return it ? [{ it, view: views.includes(raw.view) ? raw.view : "play", page: String(raw.page ?? "").slice(0, 24), at: Number(raw.at) || 0 }] : [];
}
/** The newest first. */
export function drafts(): Draft[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.slice(0, MOST).flatMap(read) : [];
  } catch {
    return [];
  }
}
export const draft = (): Draft | undefined => drafts()[0];
/** Each instrument has one of its own, so a new one never takes the place of another. Says so if there is no room. */
export function putDraft(it: Portable, view: View, page: string): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify([{ it, view, page, at: Date.now() }, ...drafts().filter((d) => d.it.id !== it.id)].slice(0, MOST)));
    return true;
  } catch {
    return false;
  }
}
export const dropDraft = (id: string) => {
  try {
    const rest = drafts().filter((d) => d.it.id !== id);
    if (rest.length) localStorage.setItem(KEY, JSON.stringify(rest));
    else localStorage.removeItem(KEY);
  } catch {}
};
/** The same in everything that is heard and seen. Where the modules lie does not count. */
export function alike(a: Portable, b: Portable): boolean {
  const said = (one: Portable) => {
    // As it is read back from the shelf, so that what is only written another way is no change.
    const it = cleanedPortable(JSON.parse(JSON.stringify(one))) ?? one,
      g = groupOf(it.patch),
      as = new Map(g.members.map((id, i) => [id, "m" + i])),
      /** An address is told by the place the module has, since a copy has names of its own. */
      plain = (v: any): any =>
        typeof v === "string" ? v.split("/").map((k) => as.get(k) ?? k).join("/")
        : Array.isArray(v) ? v.map(plain)
        : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, plain(x)]))
        : v,
      nodes = g.members.flatMap((id) => { const n = it.patch.nodes.find((k) => k.id === id); return n ? [plain([n.type, n.name, n.off, n.values])] : []; }),
      cables = it.patch.cables.map((c) => JSON.stringify(plain(c))).sort();
    return JSON.stringify([g.name, plain(g.look), plain(g.knobs), plain(g.plays), nodes, cables]);
  };
  return said(a) === said(b);
}
