// The stage as it is thrown on a wall: always as wide as a screen, always from the same place. It
// never shakes, turns or comes closer. What people made has their colour and their mark.
import { paint, fitted, toScreen, toWorld, letters, type View } from "../motionlab/paint";
import { WAVE } from "../motionlab/engine";
import { current } from "../motionlab/runtime";
import { people, WIDE } from "./crowd";
import { inPlane } from "./role";
import { shapes } from "./card";
import { sightOf } from "./show";
import { shownOn } from "../cinema";
import type { Machine } from "../motionlab/machine";

/** What only somebody who builds needs to see is not on the wall: what pulls, and where things are sent from. */
const bare = new WeakMap<Machine, Machine>();
const seenOf = (m: Machine) => { let k = bare.get(m); if (!k) bare.set(m, (k = { ...m, parts: m.parts.filter((p) => p.kind !== "emitter" && p.kind !== "signal" && p.kind !== "clock" && p.kind !== "memory" && !(p.kind === "field" && ["flow", "drag", "swirl"].includes(p.o.form))) })); return k; };

export type Look = { t: number; on: boolean; calm: boolean; names: boolean; trails: Map<number, number[]>; /** The picture of the patch lies behind. */ behind?: boolean };
/** The picture inside the window, with black beside it or above it. */
export function boxed(w: number, h: number): [x: number, y: number, w: number, h: number] {
  const bw = Math.min(w, h * WIDE), bh = bw / WIDE;
  return [(w - bw) / 2, (h - bh) / 2, bw, bh];
}
export const viewOf = (room: [number, number, number, number], w: number, h: number): View => ({ ...fitted(room, w, h, 0, 1e4), z: w / (room[2] - room[0]) });
const marks = new Map<string, Path2D>();
function mark(c: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, colour: string, full: boolean) {
  let q = marks.get(name);
  if (!q) marks.set(name, (q = new Path2D(shapes[name as keyof typeof shapes])));
  c.save(), c.translate(x - size / 2, y - size / 2), c.scale(size / 24, size / 24);
  if (full) (c.fillStyle = colour), c.fill(q);
  (c.strokeStyle = full ? "#06070b" : colour), (c.lineWidth = full ? 1.5 : 2.5), c.stroke(q);
  c.restore();
}
/** Draws one machine in a picture of this size. Answers with how long it took, in milliseconds. */
export function draw(c: CanvasRenderingContext2D, id: string, w: number, h: number, k: Look): number {
  const began = performance.now(), room = people.room(id);
  c.fillStyle = "#06070b", c.fillRect(0, 0, w, h);
  if (!room) return 0;
  const v = viewOf(room, w, h), it = sightOf(id, k.t, k.on), sight = it?.sight, unit = w / 1600;
  if (!it) return 0;
  const back = k.behind ? shownOn() : undefined;
  if (back?.width) { const a = back.width / back.height, bw = a > WIDE ? back.height * WIDE : back.width, bh = bw / WIDE; c.globalAlpha = 0.42; c.drawImage(back, (back.width - bw) / 2, (back.height - bh) / 2, bw, bh, 0, 0, w, h); c.globalAlpha = 1; }
  if (sight) {
    const there = new Set<number>();
    for (const b of sight.run.s.bodies) {
      const [x, y] = sight.at(b.u) ?? [b.x, b.y], line = k.trails.get(b.u) ?? k.trails.set(b.u, []).get(b.u)!;
      there.add(b.u);
      const lx = line.at(-2), ly = line.at(-1);
      if (k.calm) line.length = 0;
      else if (lx === undefined || Math.hypot(x - lx, y - ly!) > 0.06) { if (lx !== undefined && Math.hypot(x - lx, y - ly!) > 2) line.length = 0; line.push(x, y); if (line.length > 44) line.splice(0, 2); }
    }
    for (const u of [...k.trails.keys()]) if (!there.has(u)) k.trails.delete(u);
    for (const q of sight.run.s.waves) {
      const r = Math.max(0, k.t - q.t) * WAVE, [x, y] = toScreen(v, q.x, q.y), left = 1 - r / q.reach;
      if (left <= 0) continue;
      const by = q.by ? people.players.get(q.by)?.colour : undefined;
      c.globalAlpha = left * (k.calm ? 0.35 : 0.8), c.strokeStyle = by ?? "#ffffff", c.lineWidth = Math.max(1.5, 7 * unit * left);
      c.beginPath(), c.arc(x, y, r * v.z, 0, 7), c.stroke(), (c.globalAlpha = 1);
    }
  }
  const live = k.on ? current(id) : undefined;
  paint(c, v, seenOf(it.m), sight, { ground: "#06070b", ink: "#eef0fa", dim: "#8d8f9f", line: "#31344a", accent: "#ffb02e" }, { quiet: true, trails: k.trails, marks: live ? live.run(k.t).marks.filter((a) => a.t <= k.t && a.t > k.t - 0.3) : [] });
  // Whose is whose: lines and seeds by what they were made by, and what flies by a ring around it.
  for (const q of people.pieces) {
    if (q.machine !== id) continue;
    const p = q.part, maker = people.roles.get(q.role)?.role.mark ?? "circle", at = (i: number): [number, number] => toScreen(v, p.points![i] + (p.v.x as number), p.points![i + 1] + (p.v.y as number));
    c.globalAlpha = k.names ? 1 : 0.8;
    if (p.points) { c.strokeStyle = q.colour, c.lineWidth = Math.max(2, 4 * unit), c.lineJoin = c.lineCap = "round", c.setLineDash(p.o.wall === "yes" ? [] : p.o.end === "fall" ? [2, 10 * unit + 4] : [14 * unit, 7 * unit]); c.beginPath(); for (let i = 0; i < p.points.length; i += 2) c.lineTo(...at(i)); c.stroke(), c.setLineDash([]); mark(c, maker, ...at(0), 20 * unit + 6, q.colour, true); }
    else mark(c, maker, ...toScreen(v, p.v.x as number, p.v.y as number), 20 * unit + 6, q.colour, true);
  }
  if (sight) for (const b of sight.run.s.bodies) {
    const by = b.by ? people.players.get(b.by) : undefined;
    if (!by) continue;
    const [x, y] = toScreen(v, ...(sight.at(b.u) ?? [b.x, b.y] as [number, number]));
    c.globalAlpha = 1, c.strokeStyle = by.colour, c.lineWidth = Math.max(2, 3 * unit), c.beginPath(), c.arc(x, y, b.r * v.z + 5 * unit + 2, 0, 7), c.stroke();
  }
  c.globalAlpha = 1;
  // Where hands are on the map this moment.
  for (const p of people.players.values()) {
    const r = p.here && people.roles.get(p.role);
    if (!r || !r.machines.includes(id)) continue;
    for (const s of r.role.senses) {
      const hand = p.hands.get(s.id);
      if (s.kind !== "map" || !hand?.used || !hand.held) continue;
      const [x, y] = inPlane(s.plane, hand.x, hand.y);
      mark(c, r.role.mark, x * w, (1 - y) * h, 34 * unit + 8, p.colour, false);
      if (k.names) { c.font = `700 ${Math.max(12, 20 * unit)}px ${letters()}`, c.fillStyle = p.colour, c.fillText(`${r.role.name} ${p.seat}`, x * w + 24 * unit + 8, (1 - y) * h + 6); }
    }
  }
  return performance.now() - began;
}
/** What is under a place in the picture, for whoever asks why it rang. */
export const pointed = (id: string, w: number, h: number, x: number, y: number) => { const room = people.room(id); return room && toWorld(viewOf(room, w, h), x, y); };
