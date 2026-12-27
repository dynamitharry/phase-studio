// Moving things about on a case: where they snap, how they line up and which of
// them lies on top. Only numbers, so that it can be tried without a screen.
import { MOST_PARTS, newId, typeOf, type Case, type Part } from "./case";

export type Box = { x: number; y: number; w: number; h: number };
export type Edge = "" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v));
export function around(list: Box[]): Box {
  const x = Math.min(...list.map((k) => k.x)),
    y = Math.min(...list.map((k) => k.y));
  return { x, y, w: Math.max(...list.map((k) => k.x + k.w)) - x, h: Math.max(...list.map((k) => k.y + k.h)) - y };
}
export const touching = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Room that is kept to the edge of the case, where nothing else says otherwise. */
export const MARGIN = 28;
export type Line = { way: "x" | "y"; at: number };
/** Lines to stop at: the edges and the middle of everything else, and of the case. */
export function linesOf(c: Case, others: Box[]): { x: number[]; y: number[] } {
  return {
    x: [MARGIN, c.w / 2, c.w - MARGIN, ...others.flatMap((k) => [k.x, k.x + k.w / 2, k.x + k.w])],
    y: [MARGIN, c.h / 2, c.h - MARGIN, ...others.flatMap((k) => [k.y, k.y + k.h / 2, k.y + k.h])],
  };
}
const nearest = (points: number[], lines: number[], reach: number) => {
  let best: { by: number; at: number } | undefined;
  for (const p of points) for (const at of lines) if (Math.abs(at - p) <= reach && (!best || Math.abs(at - p) < Math.abs(best.by))) best = { by: at - p, at };
  return best;
};
const GRID = 4;
/** Move a box, and let it stop at a line that is near. Away from the lines it goes in small steps. */
export function snapped(b: Box, dx: number, dy: number, lines: { x: number[]; y: number[] }, reach: number): { dx: number; dy: number; guides: Line[] } {
  if (!reach) return { dx, dy, guides: [] };
  const x = nearest([b.x + dx, b.x + dx + b.w / 2, b.x + dx + b.w], lines.x, reach),
    y = nearest([b.y + dy, b.y + dy + b.h / 2, b.y + dy + b.h], lines.y, reach),
    step = (v: number, from: number) => Math.round((from + v) / GRID) * GRID - from;
  return { dx: x ? dx + x.by : step(dx, b.x), dy: y ? dy + y.by : step(dy, b.y), guides: [...(x ? [{ way: "x" as const, at: x.at }] : []), ...(y ? [{ way: "y" as const, at: y.at }] : [])] };
}
const change = (c: Case, ids: string[], how: (k: Part) => Part): Case => ({ ...c, parts: c.parts.map((k) => (ids.includes(k.id) ? how(k) : k)) });
/** Move these together. None of them leaves the case. */
export function shifted(c: Case, ids: string[], dx: number, dy: number): Case {
  const list = c.parts.filter((k) => ids.includes(k.id));
  if (!list.length) return c;
  const b = around(list),
    x = clamp(dx, -b.x, c.w - b.x - b.w),
    y = clamp(dy, -b.y, c.h - b.y - b.h);
  return change(c, ids, (k) => ({ ...k, x: Math.round(k.x + x), y: Math.round(k.y + y) }));
}
/** The box after its edge has been pulled. With `keep` it stays in proportion. */
export function pulled(b: Box, edge: Edge, dx: number, dy: number, c: Case, keep = false, lines?: { x: number[]; y: number[] }, reach = 0): { box: Box; guides: Line[] } {
  let l = b.x,
    t = b.y,
    r = b.x + b.w,
    d = b.y + b.h;
  const guides: Line[] = [],
    to = (v: number, way: "x" | "y") => {
      const hit = lines && reach ? nearest([v], lines[way], reach) : undefined;
      if (hit) guides.push({ way, at: hit.at });
      return hit ? hit.at : reach ? Math.round(v / GRID) * GRID : v;
    };
  if (edge.includes("w")) l = clamp(to(l + dx, "x"), 0, r - 4);
  if (edge.includes("e")) r = clamp(to(r + dx, "x"), l + 4, c.w);
  if (edge.includes("n")) t = clamp(to(t + dy, "y"), 0, d - 4);
  if (edge.includes("s")) d = clamp(to(d + dy, "y"), t + 4, c.h);
  let box = { x: l, y: t, w: r - l, h: d - t };
  if (keep && edge.length === 2) {
    const k = Math.min(Math.max(box.w / b.w, box.h / b.h), (edge.includes("w") ? b.x + b.w : c.w - b.x) / b.w, (edge.includes("n") ? b.y + b.h : c.h - b.y) / b.h),
      w = b.w * k,
      h = b.h * k;
    box = { x: edge.includes("w") ? b.x + b.w - w : b.x, y: edge.includes("n") ? b.y + b.h - h : b.y, w, h };
  }
  return { box, guides };
}
/** These parts laid out in another box, as they were in the first one. */
export function stretched(c: Case, ids: string[], from: Box, to: Box): Case {
  const a = to.w / from.w,
    b = to.h / from.h;
  return change(c, ids, (k) => {
    const [lw, lh] = typeOf(k.type).least,
      w = clamp(Math.round(k.w * a), lw, c.w),
      h = clamp(Math.round(k.h * b), lh, c.h),
      // One that cannot be smaller stays at the edge that was not pulled.
      x = to.x !== from.x ? to.x + to.w - (from.x + from.w - k.x - k.w) * a - w : to.x + (k.x - from.x) * a,
      y = to.y !== from.y ? to.y + to.h - (from.y + from.h - k.y - k.h) * b - h : to.y + (k.y - from.y) * b;
    return { ...k, w, h, x: Math.round(clamp(x, 0, c.w - w)), y: Math.round(clamp(y, 0, c.h - h)) };
  });
}
export type Way = "left" | "middle" | "right" | "top" | "centre" | "bottom";
/** Along one edge of them all. One by itself lines up with the case. */
export function aligned(c: Case, ids: string[], way: Way): Case {
  const list = c.parts.filter((k) => ids.includes(k.id));
  if (!list.length) return c;
  const b = list.length > 1 ? around(list) : { x: MARGIN, y: MARGIN, w: c.w - 2 * MARGIN, h: c.h - 2 * MARGIN };
  return change(c, ids, (k) => {
    const x = way === "left" ? b.x : way === "middle" ? b.x + (b.w - k.w) / 2 : way === "right" ? b.x + b.w - k.w : k.x,
      y = way === "top" ? b.y : way === "centre" ? b.y + (b.h - k.h) / 2 : way === "bottom" ? b.y + b.h - k.h : k.y;
    return { ...k, x: Math.round(clamp(x, 0, c.w - k.w)), y: Math.round(clamp(y, 0, c.h - k.h)) };
  });
}
/** The same room between each of them. */
export function spread(c: Case, ids: string[], way: "x" | "y"): Case {
  const long = way === "x" ? "w" : "h",
    list = c.parts.filter((k) => ids.includes(k.id)).sort((a, b) => a[way] + a[long] / 2 - b[way] - b[long] / 2);
  if (list.length < 3) return c;
  const b = around(list),
    gap = (b[long] - list.reduce((n, k) => n + k[long], 0)) / (list.length - 1),
    at = new Map<string, number>();
  let from = b[way];
  for (const k of list) (at.set(k.id, Math.round(from)), (from += k[long] + gap));
  return change(c, ids, (k) => ({ ...k, [way]: at.get(k.id)! }));
}
/** On top of everything, under everything, or one step. */
export function layered(c: Case, ids: string[], where: "front" | "back" | "up" | "down"): Case {
  const mine = c.parts.filter((k) => ids.includes(k.id)),
    rest = c.parts.filter((k) => !ids.includes(k.id));
  if (where === "front") return { ...c, parts: [...rest, ...mine] };
  if (where === "back") return { ...c, parts: [...mine, ...rest] };
  const parts = [...c.parts],
    order = where === "up" ? [...parts.keys()].reverse() : [...parts.keys()],
    by = where === "up" ? 1 : -1;
  for (const i of order) {
    const j = i + by;
    if (ids.includes(parts[i].id) && parts[j] && !ids.includes(parts[j].id)) [parts[i], parts[j]] = [parts[j], parts[i]];
  }
  return { ...c, parts };
}
export function doubled(c: Case, ids: string[], by = 16): { look: Case; ids: string[] } {
  const made = c.parts.filter((k) => ids.includes(k.id)).slice(0, MOST_PARTS - c.parts.length).map((k): Part => ({ ...JSON.parse(JSON.stringify(k)), id: newId(), x: clamp(k.x + by, 0, c.w - k.w), y: clamp(k.y + by, 0, c.h - k.h) }));
  return { look: { ...c, parts: [...c.parts, ...made] }, ids: made.map((k) => k.id) };
}
/** Take these away, and what followed them on a screen. */
export function removed(c: Case, ids: string[]): Case {
  return {
    ...c,
    parts: c.parts.filter((k) => !ids.includes(k.id)).map((k) => {
      const feeds = k.screen?.feeds;
      if (!feeds || !Object.values(feeds).some((v) => ids.includes(v.replace("part/", "")))) return k;
      return { ...k, screen: { ...k.screen!, feeds: Object.fromEntries(Object.entries(feeds).filter(([, v]) => !ids.includes(v.replace("part/", "")))) } };
    }),
  };
}
/** A new part where there is room for it on this page. */
export function placedIn(c: Case, page: string, k: Part, at?: { x: number; y: number }): Case {
  const w = Math.min(k.w, c.w),
    h = Math.min(k.h, c.h),
    there = c.parts.filter((q) => (!q.page || !page || q.page === page) && q.type !== "plate"),
    fit = (x: number, y: number) => ({ ...k, w, h, x: Math.round(clamp(x, 0, c.w - w)), y: Math.round(clamp(y, 0, c.h - h)) });
  let made = at ? fit(at.x - w / 2, at.y - h / 2) : undefined;
  for (let y = MARGIN; !made && y <= c.h - h - 8; y += 12) for (let x = MARGIN; !made && x <= c.w - w - 8; x += 12) if (!there.some((q) => touching({ x: x - 6, y: y - 6, w: w + 12, h: h + 12 }, q))) made = fit(x, y);
  return { ...c, parts: [...c.parts, made ?? fit((c.w - w) / 2, (c.h - h) / 2)] };
}
/** Another size for the case. What would hang outside comes in. */
export function resized(c: Case, w: number, h: number): Case {
  const next = { ...c, w: Math.round(clamp(w, 160, 1400)), h: Math.round(clamp(h, 120, 1200)) };
  return { ...next, parts: c.parts.map((k) => { const a = Math.min(k.w, next.w), b = Math.min(k.h, next.h); return { ...k, w: a, h: b, x: clamp(k.x, 0, next.w - a), y: clamp(k.y, 0, next.h - b) }; }) };
}
