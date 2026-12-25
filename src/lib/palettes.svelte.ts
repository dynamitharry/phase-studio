// Palettes made by whoever plays, kept in this browser.
import { hexes, palettes, type Palette } from "./artPalette";
const KEY = "phase-palettes";
function read(): Palette[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return (Array.isArray(list) ? list : [])
      .map((p: any) => ({ name: String(p?.name ?? "").slice(0, 24), colors: hexes(p?.colors), ...(hexes(p?.paper)[0] ? { paper: hexes(p.paper)[0] } : {}) }))
      .filter((p) => p.name && p.colors.length && !palettes.some((k) => k.name === p.name))
      .slice(0, 40);
  } catch {
    return [];
  }
}
export const mine = $state({ list: [] as Palette[] });
export const restorePalettes = () => (mine.list = read());
function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(mine.list));
  } catch {}
}
export const named = (name: string) => mine.list.find((p) => p.name === name) ?? palettes.find((p) => p.name === name);
/** A name that nothing else has. */
export function unused(name: string, but = "") {
  const base = name.trim().slice(0, 20) || "Mine";
  for (let i = 1; ; i++) {
    const next = i > 1 ? `${base} ${i}` : base;
    if (next === but || !named(next)) return next;
  }
}
/** Put a palette in the list, in the place of the one called `old` if there is one. */
export function keepPalette(p: Palette, old = p.name) {
  const i = mine.list.findIndex((k) => k.name === old);
  mine.list = i < 0 ? [...mine.list, p] : mine.list.map((k, j) => (j === i ? p : k));
  store();
}
export function dropPalette(name: string) {
  mine.list = mine.list.filter((p) => p.name !== name);
  store();
}
