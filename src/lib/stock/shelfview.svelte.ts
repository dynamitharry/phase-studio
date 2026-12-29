// How somebody looks at the library: what they looked for last, what they have
// heard, their own searches and the stars on things that are not theirs. All of it
// stays in this browser, and none of it is needed for the library to work.
import { cleanedSearch, everything, type Search, type Source } from "./seek";

export type Heard_ = { key: string; name: string; kind: string; source: Source; at: number };
export type Saved = { name: string; source: Source; search: Search };
const KEY = "phase-library-view",
  MOST = 60;
type Kept = { heard: Heard_[]; saved: Saved[]; stars: string[]; gallery: boolean; level: number };
const word = (v: any) => (typeof v === "string" ? v.slice(0, 160) : "");
function read(): Kept {
  let raw: any;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {}
  const source = (s: any): Source => (["mine", "factory", "exchange"].includes(s) ? s : "mine"),
    list = (v: any) => (Array.isArray(v) ? v : []);
  return {
    heard: list(raw?.heard).filter((h) => word(h?.key) && Number.isFinite(h?.at)).slice(0, MOST).map((h) => ({ key: word(h.key), name: word(h.name), kind: word(h.kind), source: source(h.source), at: h.at })),
    saved: list(raw?.saved).filter((s) => word(s?.name)).slice(0, 40).map((s) => ({ name: word(s.name), source: source(s.source), search: cleanedSearch(s.search) })),
    stars: list(raw?.stars).map(word).filter(Boolean).slice(0, 2000),
    gallery: !!raw?.gallery,
    level: Number.isFinite(raw?.level) ? Math.max(0, Math.min(1, raw.level)) : 0.8,
  };
}
const first = read();
export const view = $state({
  ...first,
  source: "mine" as Source,
  /** One for each source, so that going there and back changes nothing. */
  searches: { mine: everything(), factory: everything(), exchange: everything() } as Record<Source, Search>,
  /** Where each list was scrolled to, and what had the focus in it. */
  at: {} as Record<string, { top: number; key: string }>,
  /** What went wrong the last time something was to be remembered. */
  full: false,
});
function write() {
  const { heard, saved, stars, gallery, level } = $state.snapshot(view);
  try {
    localStorage.setItem(KEY, JSON.stringify({ heard, saved, stars, gallery, level }));
    view.full = false;
  } catch {
    // It goes on working for as long as the page is open.
    view.full = true;
  }
}
/** Somebody listened to it. That changes nothing in the library or in a project. */
export function listened(h: Omit<Heard_, "at">) {
  view.heard = [{ ...h, at: Date.now() }, ...view.heard.filter((k) => k.key !== h.key)].slice(0, MOST);
  write();
}
export function forgetHeard() {
  view.heard = [];
  write();
}
export function star(key: string) {
  view.stars = view.stars.includes(key) ? view.stars.filter((k) => k !== key) : [...view.stars, key];
  write();
}
export function saveSearch(name: string) {
  const source = view.source;
  view.saved = [...view.saved.filter((s) => s.name !== name), { name, source, search: { ...view.searches[source] } }].slice(-40);
  write();
}
export function dropSearch(name: string) {
  view.saved = view.saved.filter((s) => s.name !== name);
  write();
}
export function setGallery(on: boolean) {
  view.gallery = on;
  write();
}
export function setLevel(v: number) {
  view.level = v;
  write();
}
