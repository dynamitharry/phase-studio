// The desk: where the machines of a patch stand, and from where they are looked at.
// It is kept in the patch, so it goes along wherever the project goes. The machines
// and the cables are those of the patch. Nothing here has a sound of its own.
import { flowing, type Cable, type Group, type Patch, gives } from "../patch/graph";

export type Spot = { x: number; y: number; /** How large it stands there, 1 as it was made. */ s: number };
export type Look = { x: number; y: number; z: number };
export type Desk = {
  at: Record<string, Spot>;
  /** What is seen: the middle of the window, and how near. */
  look?: Look;
  /** Places on the desk to go back to. */
  views?: (Look & { name: string })[];
};
export const NEAR = 1.6,
  FAR = 0.12,
  VIEWS = 8,
  /** Between two machines, and for the strip above each of them. */
  GAP = 140,
  STRIP = 40;
const within = (v: unknown, a: number, b: number, or: number) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v as number)) : or);
const lookIn = (v: any): Look | undefined => (v && [v.x, v.y, v.z].every(Number.isFinite) ? { x: within(v.x, -5e4, 5e4, 0), y: within(v.y, -5e4, 5e4, 0), z: within(v.z, FAR, NEAR, 1) } : undefined);
/** Read from a file: only places for machines that are there. */
export function cleanedDesk(raw: any, groups: { id: string }[]): Desk | undefined {
  if (!raw || typeof raw !== "object") return;
  const at: Record<string, Spot> = {},
    look = lookIn(raw.look),
    views = (Array.isArray(raw.views) ? raw.views : []).slice(0, VIEWS).flatMap((v: any) => { const l = lookIn(v); return l ? [{ ...l, name: String(v.name ?? "").slice(0, 24) || "View" }] : []; });
  for (const g of groups) {
    const v = raw.at && Object.hasOwn(raw.at, g.id) ? raw.at[g.id] : undefined;
    if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) at[g.id] = { x: within(v.x, -5e4, 5e4, 0), y: within(v.y, -5e4, 5e4, 0), s: within(v.s, 0.4, 2, 1) };
  }
  if (!Object.keys(at).length && !look && !views.length) return;
  return { at, ...(look ? { look } : {}), ...(views.length ? { views } : {}) };
}
/** The machines of a patch, in the order they came. */
export const machinesOf = (p: Patch): Group[] => (p.groups ?? []).filter((g) => g.look);
/** How large a machine is as it was made. */
export const sizeOf = (g: Group) => (g.look?.case ? { w: g.look.case.w, h: g.look.case.h } : { w: 780, h: 452 });
export type Box = { x: number; y: number; w: number; h: number };
export const boxOf = (g: Group, at: Spot): Box => { const k = sizeOf(g); return { x: at.x, y: at.y, w: k.w * at.s, h: k.h * at.s }; };
export const around = (list: Box[]): Box => {
  const x = Math.min(...list.map((b) => b.x)), y = Math.min(...list.map((b) => b.y - STRIP));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
};
const meets = (a: Box, b: Box) => a.x < b.x + b.w + GAP && a.x + a.w + GAP > b.x && a.y - STRIP < b.y + b.h + GAP / 2 && a.y + a.h + STRIP + GAP / 2 > b.y;
/** Where each machine stands. One that nobody has placed is put where there is room. */
export function places(p: Patch): Record<string, Spot> {
  const list = machinesOf(p),
    out: Record<string, Spot> = {};
  for (const g of list) if (p.desk?.at[g.id]) out[g.id] = p.desk.at[g.id];
  for (const g of list) {
    if (out[g.id]) continue;
    const taken = list.filter((k) => out[k.id]).map((k) => boxOf(k, out[k.id])),
      { w, h } = sizeOf(g);
    if (!taken.length) {
      out[g.id] = { x: 0, y: 0, s: 1 };
      continue;
    }
    // Beside or under what is there, wherever the whole stays the least and the widest.
    const spots = [{ x: 0, y: 0 }, ...taken.flatMap((b) => [{ x: b.x + b.w + GAP, y: b.y }, { x: b.x, y: b.y + b.h + GAP + STRIP }])].filter((q) => !taken.some((b) => meets({ ...q, w, h }, b)));
    // What a sound comes from stands to the left of it, so that the cable is short.
    const from = list.filter((k) => out[k.id] && p.cables.some((c) => k.members.includes(c.from) && g.members.includes(c.to))).map((k) => boxOf(k, out[k.id]));
    const cost = (q: { x: number; y: number }) => { const a = around([...taken, { ...q, w, h }]); return Math.max(a.w / 1.7, a.h) + (a.w * a.h) / 1e5 + from.reduce((n, b) => n + Math.hypot(q.x - b.x - b.w, q.y + h / 2 - b.y - b.h / 2), 0) * 0.8; };
    const best = spots.reduce((a, q) => (cost(q) < cost(a) ? q : a), spots[0]);
    out[g.id] = { ...best, s: 1 };
  }
  return out;
}
/** Every machine side by side again. */
export const lined = (p: Patch): Patch => ({ ...p, desk: { ...p.desk, at: places({ ...p, desk: undefined }) } });

// --- heard, or not ---------------------------------------------------------------------
const MIXER = "mixer";
/** The mixer channels that a sound from these modules ends up in. */
export function channelsOf(p: Patch, ids: string[]): string[] {
  const seen = new Set<string>(ids),
    out = new Set<string>(),
    todo = [...ids];
  while (todo.length) {
    const id = todo.pop()!;
    for (const c of p.cables)
      if (c.from === id) {
        if (c.to === MIXER) out.add(id);
        else if (c.port === "in" && !seen.has(c.to)) (seen.add(c.to), todo.push(c.to));
      }
  }
  return [...out];
}
/** The channels of its own, when it goes straight to the mixer and nowhere else. */
const direct = (p: Patch, g: Group) => {
  const all = channelsOf(p, g.members);
  return all.length && all.every((id) => g.members.includes(id)) ? all : undefined;
};
const channelled = (p: Patch, ids: string[], more: { mute?: boolean; solo?: boolean }): Patch => ({ ...p, channels: { ...p.channels, ...Object.fromEntries(ids.map((id) => [id, { ...(p.channels[id] ?? { level: 0.8, rests: [] }), ...more }])) } });
const marked = (p: Patch, id: string, more: Partial<Group>): Patch => ({ ...p, groups: p.groups!.map((g) => (g.id === id ? { ...g, ...more } : g)) });
export const isMuted = (p: Patch, g: Group) => !!g.mute || !!direct(p, g)?.every((id) => p.channels[id]?.mute);
export function mute(p: Patch, g: Group, on: boolean): Patch {
  const own = direct(p, g);
  // Into a pedal it has no channel of its own, so the machine remembers it.
  return own ? channelled(marked(p, g.id, { mute: undefined }), own, { mute: on }) : marked(p, g.id, { mute: on || undefined });
}
export const isSolo = (p: Patch, g: Group) => {
  const all = channelsOf(p, g.members);
  return all.length > 0 && all.every((id) => p.channels[id]?.solo) && (!!g.solo || !!direct(p, g));
};
export function solo(p: Patch, g: Group, on: boolean): Patch {
  const all = channelsOf(p, g.members),
    own = direct(p, g),
    next = marked(p, g.id, { solo: (!own && on) || undefined }),
    // Another machine may still need the same channel.
    others = new Set(on ? [] : machinesOf(next).filter((k) => k.id !== g.id && k.solo).flatMap((k) => channelsOf(p, k.members)));
  return channelled(next, all.filter((id) => !others.has(id)), { solo: on });
}
/** The patch as it is heard: without paused cables and those out of machines that are muted, and
 *  without what goes into the same pedal as one that is to be heard alone. */
export function heardOnly(p: Patch): Patch {
  p = flowing(p);
  const quiet = (p.groups ?? []).filter((g) => g.mute),
    alone = (p.groups ?? []).filter((g) => g.solo && channelsOf(p, g.members).some((id) => p.channels[id]?.solo));
  if (!quiet.length && !alone.length) return p;
  const cut = new Set<Cable>();
  for (const g of quiet) for (const c of p.cables) if (g.members.includes(c.from) && !g.members.includes(c.to) && c.port === "in" && carriesSound(p, c)) cut.add(c);
  if (alone.length) {
    const mine = new Set(alone.flatMap((g) => g.members)),
      walk = (from: Set<string>, up: boolean) => {
        const seen = new Set(from), todo = [...from];
        while (todo.length) { const id = todo.pop()!; for (const c of p.cables) { const [a, b] = up ? [c.to, c.from] : [c.from, c.to]; if (a === id && b !== MIXER && !seen.has(b) && (up || c.port === "in")) (seen.add(b), todo.push(b)); } }
        return seen;
      },
      down = walk(mine, false),
      up = walk(mine, true);
    for (const c of p.cables) if (c.port === "in" && down.has(c.to) && !mine.has(c.to) && !down.has(c.from) && !up.has(c.from) && carriesSound(p, c)) cut.add(c);
  }
  return cut.size ? { ...p, cables: p.cables.filter((c) => !cut.has(c)) } : p;
}
let kindOf: (p: Patch, id: string) => string = () => "sound";
/** The patch knows what its modules give. It says so here, so that neither has to load the other first. */
export const asks = (f: typeof kindOf) => (kindOf = f);
const carriesSound = (p: Patch, c: Cable) => gives(p, c) === "sound";
