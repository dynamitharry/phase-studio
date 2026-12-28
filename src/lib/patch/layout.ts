// Where things stand. Nothing here is heard: a patch that has been tidied writes
// the same code as before. What somebody pinned stays where it was put.
import { MIXER, box, card, find, inputs, outside, pieces, shell, shifted, size, under, same, type Area, type Cable, type Node, type Patch, type Piece } from "./graph";
import { moduleOf } from "./modules";

/** The frame of an open group, around its modules. */
export const EDGE = { x: 16, top: 52, bottom: 16 };
export const noteTall = (a: Area) => (a.note ? 20 * Math.min(4, Math.ceil(a.note.length / 44) + (a.note.match(/\n/g)?.length ?? 0)) : 0);
export function frameOf(p: Patch, a: Area) {
  if (a.shut) return card(p, a);
  const b = box(pieces({ ...p, areas: undefined }).filter((k) => k.ids.some((id) => a.members.includes(id)))),
    top = EDGE.top + noteTall(a);
  return { x: b.x - EDGE.x, y: b.y - top, w: Math.max(200, b.w + 2 * EDGE.x), h: b.h + top + EDGE.bottom };
}
const isStill = (p: Patch, k: { ids: string[] }) => k.ids.some((id) => find(p, id)?.still);
type Box = { x: number; y: number; w: number; h: number };
const hits = (a: Box, b: Box, gap = 20) => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
/** Straight down from there, until nothing is in the way. */
export function freeSpot(taken: Box[], b: Box): number {
  let y = b.y;
  for (let i = 0; i < 400; i++) {
    const hit = taken.filter((t) => hits(t, { ...b, y }));
    if (!hit.length) return y;
    y = Math.max(...hit.map((t) => t.y + t.h)) + 21;
  }
  return y;
}
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** Lay chains out left to right into the mixer, modulation beneath its target. With some
 *  modules named, only they move, and they stay in the corner of the patch where they were. */
export function tidy(p: Patch, ids?: string[]): Patch {
  return ids ? some(p, ids) : all(p);
}
/** What would move, and what stays because it is pinned. */
export function planned(p: Patch, ids?: string[]): { next: Patch; moves: Piece[]; stays: number } {
  const next = tidy(p, ids),
    was = new Map(pieces(p).map((k) => [k.id, k])),
    mine = pieces(next).filter((k) => !ids || k.ids.some((id) => ids.includes(id)));
  return { next, moves: mine.filter((k) => { const o = was.get(k.id); return !o || Math.abs(o.x - k.x) > 0.5 || Math.abs(o.y - k.y) > 0.5; }), stays: mine.filter((k) => isStill(p, k)).length };
}
/** Only some of them: the same way, in the same corner. */
function some(p: Patch, ids: string[]): Patch {
  const mine = pieces(p).filter((k) => k.ids.some((id) => ids.includes(id)) && !k.ids.includes(MIXER)),
    own = mine.flatMap((k) => k.ids);
  if (mine.length < 2) return p;
  const has = (id: string) => own.includes(id),
    part: Patch = { ...p, nodes: p.nodes.filter((n) => has(n.id)), cables: p.cables.filter((c) => has(c.from) && has(c.to)), groups: p.groups?.filter((g) => g.members.every(has)), areas: p.areas?.filter((a) => a.members.every(has)) },
    laid = all(part),
    was = box(mine),
    now = box(pieces(laid)),
    still = mine.some((k) => isStill(p, k)),
    others = pieces(p).filter((k) => !k.ids.some(has));
  const dx = still ? 0 : was.x - now.x,
    y = still ? now.y : freeSpot(others, { ...now, x: was.x, y: was.y });
  return placed(p, shifted(laid, own, dx, y - now.y));
}
/** The patch with everything where it stands in the other one. */
function placed(p: Patch, at: Patch): Patch {
  const spots = new Map(at.nodes.map((n) => [n.id, n])),
    groups = new Map((at.groups ?? []).map((g) => [g.id, g]));
  return {
    ...p,
    nodes: p.nodes.map((n) => { const k = spots.get(n.id); return k && (k.x !== n.x || k.y !== n.y) ? { ...n, x: k.x, y: k.y } : n; }),
    ...(p.groups ? { groups: p.groups.map((g) => { const k = groups.get(g.id); return k && (k.x !== g.x || k.y !== g.y) ? { ...g, x: k.x, y: k.y } : g; }) } : {}),
  };
}
function all(p: Patch): Patch {
  let next = p;
  const open = (p.areas ?? []).filter((a) => !a.shut);
  // First what is inside each frame, then the frames among the rest.
  for (const a of open) next = some({ ...next, areas: next.areas!.filter((k) => k !== a) }, a.members);
  next = p.areas ? { ...next, areas: p.areas } : next;
  const areaOf = (id: string) => next.areas?.find((a) => a.members.includes(id));
  type Block = Piece & { frame: Box };
  const blocks: Block[] = [
    ...pieces({ ...next, areas: undefined }).filter((k) => !areaOf(k.ids[0])).map((k) => ({ ...k, frame: k })),
    ...(next.areas ?? []).map((a) => { const b = frameOf(next, a); return { id: a.id, ...b, ids: a.members, area: a, frame: b }; }),
  ];
  const plain = blocks.every((b) => b.node && !b.node.still);
  if (plain) return placed(p, spread(next));
  // Each of them takes part as one module of its own size.
  const own = (id: string) => areaOf(id)?.id ?? shell(next, id)?.id ?? id,
    cables: Cable[] = [];
  for (const c of next.cables) {
    const k = { from: own(c.from), to: own(c.to), port: c.port };
    if (k.from !== k.to && !cables.some((a) => same(a, k))) cables.push(k);
  }
  const likeOf = (b: Block): Node => {
    if (b.node) return b.node;
    const out = (id: string) => next.cables.some((c) => c.from === id && !b.ids.includes(c.to)),
      outs = b.group ? outside(next, b.group).outs : b.ids.filter(out),
      sounds = outs.find((id) => moduleOf(find(next, id)!).out !== "mod");
    return find(next, (b.group ? outs[0] : sounds) ?? b.ids.find((id) => moduleOf(find(next, id)!).out !== "mod") ?? b.ids[0])!;
  };
  const laid = spread({ ...next, groups: undefined, areas: undefined, cables, nodes: blocks.map((b) => (b.node ? b.node : { ...likeOf(b), id: b.id, x: b.frame.x, y: b.frame.y, box: { w: b.frame.w, h: b.frame.h } })) });
  const goal = new Map(laid.nodes.map((n) => [n.id, { x: n.x, y: n.y }])),
    fast = blocks.filter((b) => isStill(next, b));
  if (fast.length) {
    // Everything else gathers around what stays, and nothing lies on top of it.
    const dx = middle(fast.map((b) => b.frame.x - goal.get(b.id)!.x)),
      dy = middle(fast.map((b) => b.frame.y - goal.get(b.id)!.y)),
      taken: Box[] = fast.map((b) => b.frame);
    for (const b of blocks.filter((b) => !fast.includes(b)).sort((a, b) => goal.get(a.id)!.y - goal.get(b.id)!.y)) {
      const g = goal.get(b.id)!,
        put = { x: g.x + dx, y: g.y + dy, w: b.frame.w, h: b.frame.h };
      put.y = freeSpot(taken, put);
      taken.push(put);
      goal.set(b.id, put);
    }
    for (const b of fast) goal.set(b.id, b.frame);
  }
  for (const b of blocks) {
    const g = goal.get(b.id)!;
    next = shifted(next, b.ids, g.x - b.frame.x, g.y - b.frame.y);
  }
  return placed(p, next);
}
/** Room for a new module before another one: what comes earlier moves to the left. */
export function roomBefore(p: Patch, target: string, wide: number, keep: string[]): Patch {
  const list = pieces(p),
    t = list.find((k) => k.ids.includes(target));
  if (!t) return p;
  const ids = list.filter((k) => k !== t && !keep.some((id) => k.ids.includes(id)) && !isStill(p, k) && !k.ids.includes(MIXER) && k.x + k.w / 2 < t.x).flatMap((k) => k.ids);
  // A frame goes along whole, or not at all.
  const whole = ids.filter((id) => { const a = p.areas?.find((a) => a.members.includes(id)); return !a || a.members.every((k) => ids.includes(k)); });
  return shifted(p, whole, -wide, 0);
}
/** Whether a module can be seen by itself, and not only as a part of something closed. */
export const loose = (p: Patch, id: string) => !shell(p, id) && !under(p, id);
function spread(p: Patch): Patch {
  const next = { ...p, nodes: p.nodes.map((n) => ({ ...n })) },
    done = new Set<string>(),
    depth = new Map<string, number>();
  const isMod = (n: Node) => moduleOf(n).out === "mod";
  const measure = (id: string, d: number) => {
    // Seen from outside, two instruments may feed each other.
    if ((depth.get(id) ?? -1) >= d || d > next.nodes.length) return;
    depth.set(id, d);
    for (const c of inputs(next, id)) {
      const n = find(next, c.from);
      if (n && !isMod(n)) measure(c.from, d + 1);
    }
  };
  const roots = [
    MIXER,
    ...next.nodes
      .filter((n) => n.id !== MIXER && !isMod(n) && !next.cables.some((c) => c.from === n.id))
      .map((n) => n.id),
  ];
  roots.forEach((id) => measure(id, id === MIXER ? 0 : 1));
  const deepest = Math.max(0, ...depth.values()),
    left: number[] = [0];
  for (let d = 1; d <= deepest; d++) {
    const width = Math.max(
      0,
      ...next.nodes.filter((n) => depth.get(n.id) === d).map((n) => size(next, n).w),
    );
    left[d] = left[d - 1] - width - 52;
  }
  const signals = (id: string) =>
    inputs(next, id)
      .map((c) => find(next, c.from)!)
      .filter((n) => n && !isMod(n) && !done.has(n.id));
  // How far down each column is taken. A chain sits as high as it can.
  const taken: number[] = Array(deepest + 2).fill(0);
  const place = (id: string, from: number) => {
    const chain: Node[] = [];
    for (let n = find(next, id); n && !done.has(n.id); n = signals(n.id)[0]) {
      chain.push(n);
      done.add(n.id);
    }
    const column = (n: Node) => depth.get(n.id) ?? 0;
    const y = Math.max(from, ...chain.map((n) => taken[column(n)]));
    // A cable that passes over a column needs that column free as well.
    for (const n of chain) {
      n.x = left[column(n)];
      n.y = y;
      const under = inputs(next, n.id)
        .map((c) => find(next, c.from)!)
        .filter((m) => m && isMod(m) && !done.has(m.id));
      let low = y + size(next, n).h,
        shift = 0;
      const top = low + 44;
      for (const m of under) {
        done.add(m.id);
        m.x = n.x + shift;
        m.y = top;
        shift += size(next, m).w + 20;
        low = Math.max(low, m.y + size(next, m).h);
      }
      const wide = left[column(n) - 1] ?? Infinity;
      taken[column(n)] = low + 36;
      if (n.x + shift - 20 > wide)
        taken[column(n) - 1] = Math.max(taken[column(n) - 1], low + 36);
    }
    for (const n of chain)
      for (const more of signals(n.id)) if (!done.has(more.id)) place(more.id, n.y);
  };
  for (const id of roots) place(id, 0);
  let y = Math.max(...taken);
  for (const n of next.nodes)
    if (!done.has(n.id)) {
      n.x = left[deepest];
      n.y = y;
      y += size(next, n).h + 44;
    }
  return next;
}

