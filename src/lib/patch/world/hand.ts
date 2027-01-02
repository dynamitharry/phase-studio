// Lines on top of the picture while a world is edited: where things are, how
// far forces reach and which way they push. And which thing is under a finger.
import { add, cross, dot, moved, mul, placed, RAD, ray, seen, shot as shotOf, sub, unit, type Eye, type Mat, type Shot, type Vec } from "$lib/world/maths";
import { wordOf } from "$lib/world/letters";
import { AIR, CAMERA, isShape, kindOf, valuesOf, type Thing, type World } from "./world";

export type Spot = { id: string; x: number; y: number; r: number; far: number };
export const middle = (m: Mat): Vec => [m[12], m[13], m[14]];
/** How large a thing is around its middle. */
export function reachOf(t: Thing, v: Record<string, any>): number {
  if (t.type === "words") return Math.max(wordOf(v.text, v.font, v.apart).half[0] * v.stretch[0], v.stretch[1]) * v.size;
  if (isShape(t)) return v.size * Math.max(...v.stretch) * (t.type === "box" ? 1.3 : 1);
  if (["dust", "jelly", "liquid", "threads", "growth", "cells"].includes(t.type)) return v.size;
  if (t.type === "skin") return Math.min(v.wide, v.high) / 2;
  return 0;
}
export const handled = (t: Thing) => Array.isArray(t.values.at);
/** Where everything is in the picture, in points. The nearest come last. */
export function spots(w: World, params: Record<string, any>, places: Map<string, Mat>, shot: Shot, wide: number, high: number): Spot[] {
  const list: Spot[] = [];
  for (const t of w.things) {
    const m = places.get(t.id);
    if (!m || !handled(t)) continue;
    const at = middle(m),
      p = seen(shot, at);
    if (!p) continue;
    const q = seen(shot, add(at, mul(shot.up, reachOf(t, valuesOf(t, params)))));
    list.push({ id: t.id, x: ((p[0] + 1) / 2) * wide, y: ((1 - p[1]) / 2) * high, r: q ? (Math.hypot(q[1] - p[1], (q[0] - p[0]) * (wide / high)) / 2) * high : 0, far: p[2] });
  }
  return list.sort((a, b) => b.far - a.far);
}
/** What is under a finger. Small things win over large ones, since they are harder to hit. */
export function touched(list: Spot[], w: World, x: number, y: number, room: number): string | undefined {
  let best: { id: string; by: number } | undefined;
  for (const s of list) {
    const d = Math.hypot(s.x - x, s.y - y),
      t = w.things.find((k) => k.id === s.id)!,
      most = isShape(t) || t.type === "jelly" || t.type === "skin" ? Math.max(room, s.r) : ["dust", "liquid", "threads", "growth", "cells"].includes(t.type) ? Math.max(room, s.r * 0.95) : room;
    if (d > most) continue;
    // A small mark in front of a large cloud is what someone aims for.
    const by = (d <= room && !isShape(t) ? 0 : 1000) + most;
    if (!best || by < best.by) best = { id: s.id, by };
  }
  return best?.id;
}
export type Grip = { kind: "x" | "y" | "z" | "size"; x: number; y: number; way: Vec; /** It turns the thing around this way, and does not move it. */ turns?: boolean };
export const turnable = (t: Thing) => handled(t) && Array.isArray(t.values.turn);
const ways: [Grip["kind"], Vec, string][] = [["x", [1, 0, 0], "#ff5d6c"], ["y", [0, 1, 0], "#5fe08a"], ["z", [0, 0, 1], "#5b9dff"]];
/** The handles of the chosen thing: one for each direction, and one for its size. */
export function grips(t: Thing, v: Record<string, any>, m: Mat, shot: Shot, wide: number, high: number, turning = false): Grip[] {
  if (!handled(t)) return [];
  const at = middle(m),
    p = seen(shot, at);
  if (!p) return [];
  const point = (q: Vec) => {
    const s = seen(shot, q);
    return s && { x: ((s[0] + 1) / 2) * wide, y: ((1 - s[1]) / 2) * high };
  };
  const long = (p[2] * 74) / ((shot.proj[5] * high) / 2),
    out: Grip[] = [];
  if (turning && turnable(t)) {
    // A ring around each direction, held where it is easiest to see and apart from the others.
    ways.forEach(([kind, way], i) => {
      const s = point(add(at, mul(holdOf(shot, way, i), long * 1.25)));
      if (s) out.push({ kind, ...s, way, turns: true });
    });
    return out;
  }
  for (const [kind, way] of ways) {
    const s = point(add(at, mul(way, long)));
    if (s) out.push({ kind, ...s, way });
  }
  if (typeof v.size === "number" || v.reach) {
    const r = Math.max(reachOf(t, v) || (v.reach ?? v.size), long * 0.35),
      s = point(add(at, mul(unit(sub(shot.right, shot.up)), r)));
    if (s) out.push({ kind: "size", ...s, way: shot.right });
  }
  return out;
}
/** Where on its ring a handle sits: on the side of the viewer, a third of the way round from the next. */
function holdOf(shot: Shot, way: Vec, i: number): Vec {
  const lean = add(mul(shot.right, [0.15, 1, -0.9][i]), add(mul(shot.up, [1, -0.25, 0.65][i]), mul(shot.ahead, -0.8)));
  return unit(sub(lean, mul(way, dot(lean, way))));
}
/** How far a finger has turned a ring, in degrees, from where it took hold to where it is. All in points. */
export function spun(shot: Shot, way: Vec, mid: { x: number; y: number }, from: { x: number; y: number }, to: { x: number; y: number }): number {
  const faces = -dot(way, shot.ahead);
  if (Math.abs(faces) > 0.35) {
    const a = Math.atan2(to.y - mid.y, to.x - mid.x) - Math.atan2(from.y - mid.y, from.x - mid.x);
    // On the screen down is more, so a turn to the left counts backwards.
    return ((-Math.atan2(Math.sin(a), Math.cos(a)) * Math.sign(faces)) / RAD);
  }
  // Seen from the side a ring is a line. The front of it goes with the finger.
  const go = cross(way, mul(shot.ahead, -1)),
    [x, y] = [dot(go, shot.right), -dot(go, shot.up)],
    l = Math.hypot(x, y) || 1;
  return (((to.x - from.x) * x + (to.y - from.y) * y) / l / Math.max(30, Math.hypot(from.x - mid.x, from.y - mid.y))) / RAD;
}
/** The three angles of a thing that has been turned a little more, around a direction of its surroundings. */
export function turnedBy(turn: Vec, way: Vec, by: number): Vec {
  const m = placed([0, 0, 0], turn, [1, 1, 1]),
    n = unit(way),
    [c, s] = [Math.cos(by * RAD), Math.sin(by * RAD)],
    about = (v: Vec): Vec => add(add(mul(v, c), mul(cross(n, v), s)), mul(n, dot(n, v) * (1 - c))),
    [a, b, d] = [about([m[0], m[1], m[2]]), about([m[4], m[5], m[6]]), about([m[8], m[9], m[10]])],
    x = Math.asin(Math.max(-1, Math.min(1, -d[1])));
  // Straight up or down two of the angles do the same thing, and one of them is enough.
  const flat = Math.abs(d[1]) > 0.9999,
    y = flat ? Math.atan2(-a[2], a[0]) : Math.atan2(d[0], d[2]),
    z = flat ? 0 : Math.atan2(a[1], b[1]);
  return [x, y, z].map((v) => +(v / RAD).toFixed(1)) as Vec;
}
/** How far along a direction a finger has come. */
export function along(shot: Shot, at: Vec, way: Vec, x: number, y: number): number {
  const r = ray(shot, x, y),
    e = sub(at, r.from),
    b = way[0] * r.way[0] + way[1] * r.way[1] + way[2] * r.way[2],
    d = way[0] * e[0] + way[1] * e[1] + way[2] * e[2],
    f = r.way[0] * e[0] + r.way[1] * e[1] + r.way[2] * e[2],
    k = 1 - b * b;
  return Math.abs(k) < 0.02 ? 0 : (b * f - d) / k;
}
export type Drawing = { c: CanvasRenderingContext2D; w: number; h: number; world: World; params: Record<string, any>; places: Map<string, Mat>; shot: Shot; picked: string; over?: string; hit: Map<string, number>; now: number; eye: boolean; /** The handles turn instead of moving. */ turning?: boolean };
export function guides(d: Drawing) {
  const { c, w, h, world, params, places, shot, picked } = d;
  c.lineCap = c.lineJoin = "round";
  const to = (p: Vec): [number, number] | undefined => {
    const s = seen(shot, p);
    return s && s[2] > 0.08 ? [((s[0] + 1) / 2) * w, ((1 - s[1]) / 2) * h] : undefined;
  };
  const line = (points: Vec[], colour: string, wide = 1.5, shut = false) => {
    c.beginPath();
    let open = false;
    for (const p of shut ? [...points, points[0]] : points) {
      const q = to(p);
      if (!q) (open = false);
      else if (open) c.lineTo(...q);
      else c.moveTo(...q), (open = true);
    }
    c.strokeStyle = colour;
    c.lineWidth = wide;
    c.stroke();
  };
  const circle = (at: Vec, r: number, a: Vec, b: Vec, colour: string, wide = 1.5, part = 1) => line(Array.from({ length: 49 }, (_, i) => add(at, add(mul(a, Math.cos((i / 48) * Math.PI * 2 * part) * r), mul(b, Math.sin((i / 48) * Math.PI * 2 * part) * r)))), colour, wide);
  const arrow = (from: Vec, by: Vec, colour: string, wide = 2) => {
    const end = add(from, by),
      [p, q] = [to(from), to(end)];
    if (!p || !q) return;
    line([from, end], colour, wide);
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]),
      s = Math.min(9, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.6);
    c.beginPath();
    c.moveTo(q[0] - Math.cos(a - 0.5) * s, q[1] - Math.sin(a - 0.5) * s);
    c.lineTo(...q);
    c.lineTo(q[0] - Math.cos(a + 0.5) * s, q[1] - Math.sin(a + 0.5) * s);
    c.stroke();
  };
  // A floor of squares, one unit each, to judge size and depth by.
  if (!d.eye) {
    const sky = world.things.find((t) => t.type === AIR)!,
      y = sky.values.floor === "none" ? 0 : sky.values.level + 0.002;
    for (let i = -6; i <= 6; i++) {
      const pale = i ? "#ffffff16" : "#ffffff3a";
      const cut = (a: Vec, b: Vec) => Array.from({ length: 13 }, (_, k) => add(a, mul(sub(b, a), k / 12)));
      line(cut([i, y, -6], [i, y, 6]), pale, 1);
      line(cut([-6, y, i], [6, y, i]), pale, 1);
    }
  }
  const { right, up } = shot;
  for (const t of world.things) {
    const m = places.get(t.id),
      on = t.id === picked;
    if (!m || t.off) continue;
    const v = valuesOf(t, params),
      at = middle(m),
      p = to(at),
      hue = kindOf[t.type].hue,
      soft = on ? hue : hue + "88",
      flash = Math.max(0, 1 - (d.now - (d.hit.get(t.id) ?? -1e9)) / 350);
    if (t.type === CAMERA || t.type === "shot") {
      // What it sees, as a frame in the air with lines to where it stands.
      if (d.eye || !(on || t.id === d.over)) continue;
      const e: Eye = { orbit: v.orbit, tilt: v.tilt, far: v.far, aim: v.aim, lens: v.lens },
        s = shotOf(e, 16 / 9),
        deep = Math.min(0.8, v.far * 0.3),
        corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(s.eye, add(mul(s.ahead, deep), add(mul(s.right, (x * deep) / s.proj[0]), mul(s.up, (y * deep) / s.proj[5]))))) as Vec[];
      line(corners, on ? "#fff" : "#ffffff77", 1.5, true);
      for (const q of corners) line([s.eye, q], on ? "#ffffffaa" : "#ffffff55", 1);
      line([s.eye, v.aim], "#ffffff44", 1);
      continue;
    }
    if (!p || !handled(t)) continue;
    if (t.type === "words") {
      const [x, y] = wordOf(v.text, v.font, v.apart).half.map((h, i) => h * v.size * v.stretch[i] * 1.03);
      if (on || t.id === d.over) line(([[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]] as Vec[]).map((q) => moved(m, q)), on ? "#fff" : "#ffffff77", on ? 1.5 : 1, true);
    } else if (isShape(t) || ["jelly", "dust", "liquid", "threads", "growth", "cells"].includes(t.type)) {
      if (on || t.id === d.over) circle(at, reachOf(t, v) * 1.04, right, up, on ? "#fff" : "#ffffff77", on ? 1.5 : 1);
    } else if (t.type === "skin") {
      const e = (x: number, y: number) => moved(m, [(x * v.wide) / 2, (y * v.high) / 2, 0]);
      if (on || t.id === d.over) line([e(-1, -1), e(1, -1), e(1, 1), e(-1, 1)], on ? "#fff" : "#ffffff77", 1.5, true);
      const s = e(v.hitx, v.hity);
      if (on || flash) circle(s, v.spread, unit(moved(m, [1, 0, 0], 0)), unit(moved(m, [0, 1, 0], 0)), "#ff5d8f", 1.5 + flash * 4);
    } else if (t.type === "water") {
      const s = v.size;
      if (on || t.id === d.over) line([add(at, [-s, 0, -s]), add(at, [s, 0, -s]), add(at, [s, 0, s]), add(at, [-s, 0, s])], on ? "#fff" : "#ffffff77", 1.5, true);
      if (on || flash) circle(add(at, [v.hitx * s * 0.8, 0, -v.hitz * s * 0.8]), v.spread, [1, 0, 0], [0, 0, 1], "#ff5d8f", 1.5 + flash * 4);
    } else {
      // Forces and lamps have no body, so they get a mark of their own.
      c.beginPath();
      c.arc(p[0], p[1], on ? 7 : 5.5, 0, 7);
      c.fillStyle = soft;
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#000a";
      c.stroke();
      if (t.type === "light") for (let i = 0; i < 8; i++) (c.beginPath(), c.moveTo(p[0] + Math.cos((i * Math.PI) / 4) * 10, p[1] + Math.sin((i * Math.PI) / 4) * 10), c.lineTo(p[0] + Math.cos((i * Math.PI) / 4) * 14, p[1] + Math.sin((i * Math.PI) / 4) * 14), (c.strokeStyle = v.colour), (c.lineWidth = 2), c.stroke());
      if (flash) (c.beginPath(), c.arc(p[0], p[1], 8 + (1 - flash) * 34, 0, 7), (c.strokeStyle = hue), (c.globalAlpha = flash), (c.lineWidth = 3), c.stroke(), (c.globalAlpha = 1));
      if (on || t.id === d.over) {
        if (t.type === "pull") {
          circle(at, v.reach, right, up, soft);
          const inwards = v.strength >= 0,
            long = Math.min(0.75, 0.15 + Math.abs(v.strength) * 0.04) * v.reach;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4,
              way = add(mul(right, Math.cos(a)), mul(up, Math.sin(a)));
            arrow(add(at, mul(way, inwards ? v.reach : v.reach - long)), mul(way, inwards ? -long : long), soft);
          }
        } else if (t.type === "vortex") {
          const n = unit(moved(m, v.axis, 0)),
            a = unit(Math.abs(n[1]) > 0.9 ? [n[1], -n[0], 0] : [n[2], 0, -n[0]]),
            b: Vec = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
          circle(at, v.reach, a, b, soft);
          line([add(at, mul(n, -v.reach * 0.6)), add(at, mul(n, v.reach * 0.6))], soft, 1);
          for (let i = 0; i < 4; i++) {
            const s = (i * Math.PI) / 2,
              way = add(mul(a, -Math.sin(s)), mul(b, Math.cos(s)));
            arrow(add(at, mul(add(mul(a, Math.cos(s)), mul(b, Math.sin(s))), v.reach)), mul(way, 0.05 * v.strength * v.reach), soft);
          }
        } else if (t.type === "burst") {
          circle(at, v.reach, right, up, soft);
          circle(at, ((d.now / 1400) % 1) * v.reach, right, up, hue + "66", 1 + v.wide * 6);
        } else if (t.type === "sparks") circle(at, Math.max(0.05, v.size), right, up, soft);
        else if (t.type === "group") for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]) line([add(at, mul(moved(m, w, 0), -0.4)), add(at, mul(moved(m, w, 0), 0.4))], soft, 1.5);
      }
    }
    if (on || t.id === d.over) {
      const words = t.name + (on ? `  ${p && seen(shot, at)![2].toFixed(1)} away` : "");
      c.font = '600 12px "Spline Sans Mono Variable", ui-monospace, monospace';
      const x = Math.min(w - c.measureText(words).width - 14, p[0] + 16),
        y = Math.max(18, p[1] - 16);
      c.fillStyle = "#000b";
      c.fillRect(x - 6, y - 14, c.measureText(words).width + 12, 20);
      c.fillStyle = "#fff";
      c.fillText(words, x, y);
    }
  }
  // Forces that are the same everywhere have no place. The chosen one shows its way in the middle.
  const t = world.things.find((k) => k.id === picked);
  if (t && !t.off && ["wind", "gravity", "swirl"].includes(t.type)) {
    const v = valuesOf(t, params),
      way: Vec = t.type === "gravity" ? (v.across || v.away ? unit([v.across ?? 0, -1, -(v.away ?? 0)]) : [0, -1, 0]) : t.type === "wind" ? unit(v.way) : [0, 1, 0];
    for (let i = -1; i <= 1; i++)
      for (let k = -1; k <= 1; k++) {
        const from = add(mul(right, i * 0.9), mul(up, k * 0.7)),
          s = Math.min(0.9, Math.abs(v.strength) * 0.07 + 0.08) * Math.sign(v.strength || 1);
        if (t.type === "swirl") circle(from, 0.16 + 0.02 * v.strength, right, up, kindOf[t.type].hue + "aa", 1.5, 0.8);
        else arrow(from, mul(way, s), kindOf[t.type].hue);
      }
  }
  const m = t && places.get(t.id);
  if (t && m && !t.off)
    for (const g of grips(t, valuesOf(t, params), m, shot, w, h, d.turning)) {
      const p = to(middle(m))!,
        colour = ways.find(([k]) => k === g.kind)?.[2] ?? "#fff";
      if (g.turns) {
        const long = (seen(shot, middle(m))![2] * 74 * 1.25) / ((shot.proj[5] * h) / 2),
          a = holdOf(shot, g.way, ways.findIndex(([k]) => k === g.kind));
        circle(middle(m), long, a, cross(g.way, a), colour, 2);
      } else if (g.kind !== "size") (c.beginPath(), c.moveTo(...p), c.lineTo(g.x, g.y), (c.strokeStyle = colour), (c.lineWidth = 2.5), c.stroke());
      c.beginPath();
      if (g.kind === "size") c.rect(g.x - 6, g.y - 6, 12, 12);
      else c.arc(g.x, g.y, 7, 0, 7);
      c.fillStyle = colour;
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#000a";
      c.stroke();
    }
}
