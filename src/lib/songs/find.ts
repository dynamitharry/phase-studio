// Finding a song among hundreds: what it answers to, which view it belongs in, the order,
// and how long ago something was, in words.
import { wordsOf, answers } from "../stock/seek";
import { factsOf, tempoOf, type Facts } from "./facts";
import { statuses, type Said, type Status } from "./book";
import type { Project } from "../projects";

/** One line in the list. */
export type Row = {
  id: string;
  name: string;
  facts: Facts;
  said: Said;
  folder: string;
  tags: string[];
  pinned: boolean;
  shot: string;
  /** Came with Phase, and nobody has touched it. */
  example: boolean;
  /** When somebody listened to it last without opening it. */
  heard?: number;
  /** How late it lies among the projects. What stands in for a date when there is none. */
  place: number;
  text: string;
};
export type Order = "edited" | "opened" | "created" | "heard" | "name" | "bpm";
export const orders: Record<Order, string> = { edited: "Worked on last", opened: "Opened last", created: "Newest first", heard: "Previewed last", name: "By name", bpm: "By tempo" };
export type Filter = { query: string; status: "" | "open" | "none" | Status; tag: string; folder: string; type: "" | "patch" | "code"; from: number; to: number; order: Order };
export const anything = (): Filter => ({ query: "", status: "", tag: "", folder: "", type: "", from: 0, to: 0, order: "edited" });
export const narrowed = (f: Filter) => (Object.keys(anything()) as (keyof Filter)[]).some((k) => k !== "order" && f[k] !== anything()[k]);
export function cleanedFilter(raw: any): Filter {
  const word = (v: any) => (typeof v === "string" ? v.slice(0, 80) : ""),
    bpm = (v: any) => (Number.isFinite(v) ? Math.max(0, Math.min(400, v)) : 0);
  return {
    query: word(raw?.query), tag: word(raw?.tag), folder: word(raw?.folder), from: bpm(raw?.from), to: bpm(raw?.to),
    status: ["open", "none", ...statuses].includes(raw?.status) ? raw.status : "",
    type: raw?.type === "patch" || raw?.type === "code" ? raw.type : "",
    order: Object.hasOwn(orders, raw?.order) ? raw.order : "edited",
  };
}
export const textOf = (p: Project, said: Said, folder: string, tags: string[], about = "") =>
  [p.name, said.note, said.status, folder, ...tags, about, p.patch ? "patch" : "code", ...factsOf(p).tracks, tempoOf(factsOf(p))].filter(Boolean).join(" ").toLowerCase();

export type View = "continue" | "pinned" | "all" | "unfiled" | "examples" | "archive" | "trash";
export const views: { view: View; name: string; says: string }[] = [
  { view: "continue", name: "Continue", says: "What you have not finished, the last one you worked on first" },
  { view: "pinned", name: "Pinned", says: "The ones you keep at hand. A pin here is a star in the rest of the library" },
  { view: "all", name: "All projects", says: "Everything of yours, except what is archived or in the trash" },
  { view: "unfiled", name: "Unfiled", says: "Lies in no folder" },
  { view: "examples", name: "Examples", says: "Came with Phase. Change one, and it is yours and lies among the others" },
  { view: "archive", name: "Archive", says: "Put away. Sets still have them, and searching in the archive finds them" },
  { view: "trash", name: "Trash", says: "Stays until you delete it for good" },
];
export function inView(r: Row, v: View): boolean {
  if (r.said.trashed) return v === "trash";
  if (v === "trash") return false;
  if (r.said.archived) return v === "archive";
  if (v === "archive") return false;
  if (r.example) return v === "examples" || (v === "pinned" && r.pinned);
  return v === "all" || (v === "pinned" && r.pinned) || (v === "unfiled" && !r.folder) || (v === "continue" && r.said.status !== "Finished");
}
const matches = (r: Row, f: Filter, words: string[][]) =>
  (!f.status || (f.status === "open" ? r.said.status !== "Finished" : f.status === "none" ? !r.said.status : r.said.status === f.status)) &&
  (!f.tag || r.tags.includes(f.tag)) && (!f.folder || r.folder === f.folder) && (!f.type || (f.type === "patch") === r.facts.patch) &&
  // A song that sets its tempo in code has no number to hold against this.
  ((!f.from && !f.to) || (!r.facts.own && r.facts.bpm >= f.from && r.facts.bpm <= (f.to || 400))) &&
  answers(r.text, words);
/** When it was worked on, or else when it came here. A song from before there were dates has none, and is not given one. */
export const lastOf = (r: Row) => r.said.edited ?? r.said.created ?? 0;
const by: Record<Order, (r: Row) => number> = { edited: lastOf, opened: (r) => r.said.opened ?? 0, created: (r) => r.said.created ?? 0, heard: (r) => r.heard ?? 0, name: () => 0, bpm: (r) => (r.facts.own ? -1e9 : -r.facts.bpm) };
export function ordered(rows: Row[], order: Order): Row[] {
  const when = by[order],
    name = (a: Row, b: Row) => a.name.localeCompare(b.name, undefined, { numeric: true });
  return rows.slice().sort((a, b) => when(b) - when(a) || (order === "name" || order === "bpm" ? name(a, b) : 0) || b.place - a.place);
}
/** What answers, with those that are called so before those that only mention it. */
export function sought(rows: Row[], f: Filter): Row[] {
  const words = wordsOf(f.query),
    said = f.query.trim().toLowerCase(),
    near = (r: Row) => { if (!said) return 0; const n = r.name.toLowerCase(); return n === said ? 3 : n.startsWith(said) ? 2 : n.includes(said) ? 1 : 0; };
  const found = ordered(rows.filter((r) => matches(r, f, words)), f.order);
  return said ? found.map((r, i) => ({ r, i, n: near(r) })).sort((a, b) => b.n - a.n || a.i - b.i).map((o) => o.r) : found;
}

const day = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const daysAgo = (t: number, now: number) => Math.round((day(now) - day(t)) / 864e5);
const clock = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export function ago(t: number, now = Date.now()): string {
  const s = (now - t) / 1000,
    d = daysAgo(t, now);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (d <= 0) return `today ${clock(t)}`;
  if (d === 1) return `yesterday ${clock(t)}`;
  if (d < 7) return `${new Date(t).toLocaleDateString("en-GB", { weekday: "long" })} ${clock(t)}`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(new Date(t).getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}
/** A word over a stretch of the list. */
export function stretch(t: number, now = Date.now()): string {
  if (!t) return "From before there were dates";
  const d = daysAgo(t, now);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : d < 7 ? "This week" : d < 31 ? "This month" : "Earlier";
}
/** Which date a row speaks of. */
export const dated = (r: Row, now = Date.now()) => (r.said.edited ? `edited ${ago(r.said.edited, now)}` : r.said.created ? `added ${ago(r.said.created, now)}` : "");
export const size = (bytes: number) => (bytes < 1e3 ? `${bytes} B` : bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} kB`  : bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(1)} GB`);
