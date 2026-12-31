// How a machine looks: on the surface in the lab, on the face of its module, and on a wall.
// It draws what the engine says, and adds nothing that is not there.
import type { Run, Mark, Body } from "./engine";
import { called, groupAt, partOf, type Kind, type Machine, type Part } from "./machine";
import type { Sight } from "./eye";

let family = "";
/** The letters that everything else here is written in. */
export const letters = () => (family ||= (typeof document === "undefined" ? "" : getComputedStyle(document.body).fontFamily) || "sans-serif");
export type View = { x: number; y: number; z: number; w: number; h: number };
export type Ink = { ground: string; ink: string; dim: string; line: string; accent: string; light?: boolean };
export const hue: Record<Kind, string> = { body: "#ffd166", emitter: "#ff9f5a", path: "#c9ccdf", switch: "#7fe0c3", joint: "#a7b4ff", field: "#6fb7ff", zone: "#c79bff", cells: "#8ce99a", plant: "#7bdc8f", clock: "#ffb3c7", memory: "#ffd8a8", signal: "#8fe3ff", note: "#a4a6b8" };
const dark: Record<Kind, string> = { body: "#a86a00", emitter: "#b4500b", path: "#4b4e63", switch: "#0c7a5b", joint: "#3f4fc4", field: "#1667b8", zone: "#7a3fc4", cells: "#1f7f33", plant: "#1b7a34", clock: "#b0305a", memory: "#8f5a10", signal: "#0a6f8f", note: "#5c5e70" };
export const tone = (ink: Ink, k: Kind) => (ink.light ? dark : hue)[k];
export const toScreen = (v: View, x: number, y: number): [number, number] => [v.w / 2 + (x - v.x) * v.z, v.h / 2 - (y - v.y) * v.z];
export const toWorld = (v: View, x: number, y: number): [number, number] => [v.x + (x - v.w / 2) / v.z, v.y - (y - v.h / 2) / v.z];
export function fitted(room: [number, number, number, number], w: number, h: number, edge = 24, most = 90): View {
  const [a, b, c, d] = room, z = Math.min(most, (w - 2 * edge) / Math.max(1, c - a), (h - 2 * edge) / Math.max(1, d - b));
  return { x: (a + c) / 2, y: (b + d) / 2, z: Math.max(4, z), w, h };
}
export type Show = {
  /** What is chosen, and what the pointer is over. */
  picked?: string[]; over?: string;
  /** Names, handles, and things that only somebody who builds needs. */
  build?: boolean;
  /** Everything says what it is called, and not only what is chosen. */
  names?: boolean;
  marks?: Mark[]; soon?: Mark[]; trails?: Map<number, number[]>;
  /** What a note in the history was made of. */
  lit?: string[];
  small?: boolean;
  quiet?: boolean;
  /** Everything but these is drawn weaker. */
  only?: string[];
};
export function grid(c: CanvasRenderingContext2D, v: View, ink: Ink) {
  let step = 1;
  while (step * v.z < 22) step *= 2;
  while (step * v.z > 70) step /= 2;
  const [x0, y1] = toWorld(v, 0, 0), [x1, y0] = toWorld(v, v.w, v.h);
  c.fillStyle = ink.dim;
  for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step)
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
      const [a, b] = toScreen(v, x, y), big = Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6;
      c.globalAlpha = big ? 0.9 : 0.3;
      c.fillRect(Math.round(a) - (big ? 3 : 0.5), Math.round(b) - 0.5, big ? 7 : 1.5, 1.5);
      if (big) c.fillRect(Math.round(a) - 0.5, Math.round(b) - 3, 1.5, 7);
    }
  c.globalAlpha = 1;
}
const strengthOf = (m: Machine, id: string, s: Show) => (s.only && !s.only.includes(id) ? 0.18 : groupAt(m, id)?.off || partOf(m, id)?.off ? 0.22 : 1);
export function paint(c: CanvasRenderingContext2D, v: View, m: Machine, sight: Sight | undefined, ink: Ink, show: Show = {}) {
  const run = sight?.run, t = sight?.t ?? 0, k = show.small ? 0.7 : 1;
  c.lineCap = c.lineJoin = "round";
  const lit = new Map<string, number>();
  for (const a of show.marks ?? []) { const g = Math.exp(-(t - a.t) * 14); for (const id of [a.of, a.by]) if (id && g > (lit.get(id) ?? 0.03)) lit.set(id, g); }
  for (const id of show.lit ?? []) lit.set(id, 1);
  const order: Kind[] = ["field", "zone", "cells", "path", "switch", "plant", "joint", "emitter", "note"];
  for (const kind of order) for (const p of m.parts) if (p.kind === kind) {
    c.save();
    c.globalAlpha = strengthOf(m, p.id, show);
    drawPart(c, v, m, p, run, ink, show, lit.get(p.id) ?? 0, k);
    c.restore();
  }
  // Trails, then the dots themselves, so that nothing hides where they are.
  if (show.trails) for (const [u, line] of show.trails) {
    const b = run?.s.bodies.find((b) => b.u === u);
    if (!b || line.length < 4) continue;
    // In a few pieces that meet end to end, each fading into the next. Laid over each other they would show as stripes.
    const n = line.length / 2, many = Math.min(5, n - 1), power = strengthOf(m, b.p, show), color = tone(ink, "body"), at = (i: number) => toScreen(v, line[2 * i], line[2 * i + 1]), fade = (u: number) => color + Math.round(150 * u * u).toString(16).padStart(2, "0");
    c.globalAlpha = power;
    c.lineCap = "butt";
    c.lineWidth = Math.max(1, b.r * v.z * 1.1);
    for (let q = 0; q < many; q++) {
      const from = Math.floor((q * (n - 1)) / many), to = Math.floor(((q + 1) * (n - 1)) / many), first = at(from), end = at(to), run = c.createLinearGradient(...first, ...end);
      run.addColorStop(0, fade(q / many));
      run.addColorStop(1, fade((q + 1) / many));
      c.strokeStyle = run;
      c.beginPath();
      // A hair of the piece before, or the seam between them can be seen.
      const near = at(from + 1), d = Math.hypot(near[0] - first[0], near[1] - first[1]) || 1;
      c.moveTo(first[0] - ((near[0] - first[0]) / d) * 0.2, first[1] - ((near[1] - first[1]) / d) * 0.2);
      let last = first;
      for (let i = from + 1; i <= to; i++) {
        const p = at(i);
        // Something that jumped has not been on the way.
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 2.5 * v.z) c.moveTo(...p); else c.lineTo(...p);
        last = p;
      }
      c.stroke();
    }
    c.lineCap = "round";
  }
  c.globalAlpha = 1;
  const bodies: { b: Partial<Body> & { p: string; r: number; kept?: number; u?: number }; at: [number, number] }[] = run ? run.s.bodies.map((b) => ({ b, at: sight!.at(b.u) ?? [b.x, b.y] })) : [];
  for (const { b, at } of bodies) {
    const p = partOf(m, b.p);
    if (!p) continue;
    const [x, y] = toScreen(v, ...at), r = Math.max(show.small ? 2 : 3.5, b.r * v.z), on = Math.max(lit.get(b.p) ?? 0, 0),
      near = (show.marks ?? []).some((a) => a.u === b.u && t - a.t < 0.12);
    c.globalAlpha = strengthOf(m, b.p, show);
    if (near && !show.quiet) { c.fillStyle = tone(ink, "body"); c.globalAlpha *= 0.28; c.beginPath(); c.arc(x, y, r * 2.6, 0, 7); c.fill(); c.globalAlpha = strengthOf(m, b.p, show); }
    c.fillStyle = near && on ? ink.ink : tone(ink, p.kind === "emitter" ? "emitter" : "body");
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    if (show.picked?.includes(b.p) || show.over === b.p || show.lit?.includes(b.p)) { c.strokeStyle = show.picked?.includes(b.p) ? ink.accent : ink.ink; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
    if (show.build && !show.small && (show.names || show.picked?.includes(b.p) || show.over === b.p)) {
      c.font = "500 12px " + letters();
      const text = called(m, b.p), left = x + r + 9;
      c.globalAlpha = 0.86; c.fillStyle = ink.ground; c.fillRect(left - 4, y - 8, c.measureText(text).width + 8, 16);
      c.globalAlpha = 1; c.fillStyle = show.picked?.includes(b.p) ? ink.accent : ink.dim; c.fillText(text, left, y + 4);
    }
  }
  c.globalAlpha = 1;
  if (show.quiet) return;
  // What has just happened spreads out from where it did. What is about to, closes in.
  // A clock, a memory and a signal are nowhere, so nothing is drawn for them.
  const nowhere = (a: Mark) => a.on === "start" || ["clock", "memory", "signal"].includes(partOf(m, a.of)?.kind ?? "");
  for (const a of show.marks ?? []) {
    const age = t - a.t;
    if (age < 0 || age > 0.35 || nowhere(a) || !a.rule || !Number.isFinite(a.x)) continue;
    const [x, y] = toScreen(v, a.x, a.y);
    c.strokeStyle = ink.accent;
    c.globalAlpha = 1 - age / 0.35;
    c.lineWidth = 2 * k;
    c.beginPath(); c.arc(x, y, (5 + age * 70) * k, 0, 7); c.stroke();
  }
  for (const a of show.soon ?? []) {
    const left = a.t - t;
    if (left < 0 || nowhere(a) || !Number.isFinite(a.x)) continue;
    const [x, y] = toScreen(v, a.x, a.y), g = Math.max(0, 1 - left);
    c.globalAlpha = 0.25 + 0.55 * g;
    c.strokeStyle = ink.ink;
    c.lineWidth = 1.2;
    c.setLineDash([3, 4]);
    c.beginPath(); c.arc(x, y, 7 + Math.min(1, left) * 22, 0, 7); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke();
  }
  c.globalAlpha = 1;
}
/** A line through every point, soft where it bends a little and sharp at a corner. */
function curve(c: CanvasRenderingContext2D, v: View, line: ArrayLike<number>) {
  const n = line.length / 2, round = n > 3 && Math.hypot(line[0] - line[2 * n - 2], line[1] - line[2 * n - 1]) < 1e-6;
  c.beginPath();
  c.moveTo(...toScreen(v, line[0], line[1]));
  /** Which way the line goes in a point, as a third of the step. Nothing where it turns sharply. */
  const lean = (i: number): [number, number] => {
    const a = i ? i - 1 : round ? n - 2 : -1, b = i < n - 1 ? i + 1 : round ? 1 : -1;
    if (a < 0 || b < 0) return [0, 0];
    const ux = line[2 * i] - line[2 * a], uy = line[2 * i + 1] - line[2 * a + 1], wx = line[2 * b] - line[2 * i], wy = line[2 * b + 1] - line[2 * i + 1], p = Math.hypot(ux, uy), q = Math.hypot(wx, wy);
    if (!p || !q || (ux * wx + uy * wy) / (p * q) < 0.8) return [0, 0];
    const l = Math.hypot(ux / p + wx / q, uy / p + wy / q);
    return [(ux / p + wx / q) / l, (uy / p + wy / q) / l];
  };
  let from = n > 2 ? lean(0) : [0, 0];
  for (let i = 1; i < n; i++) {
    const to = n > 2 ? lean(i) : [0, 0], ax = line[2 * i - 2], ay = line[2 * i - 1], bx = line[2 * i], by = line[2 * i + 1], long = Math.hypot(bx - ax, by - ay) / 3;
    if (!from[0] && !from[1] && !to[0] && !to[1]) c.lineTo(...toScreen(v, bx, by));
    else c.bezierCurveTo(...toScreen(v, ax + from[0] * long, ay + from[1] * long), ...toScreen(v, bx - to[0] * long, by - to[1] * long), ...toScreen(v, bx, by));
    from = to;
  }
}
function drawPart(c: CanvasRenderingContext2D, v: View, m: Machine, p: Part, run: Run | undefined, ink: Ink, show: Show, on: number, k: number) {
  const w = (run?.s.v[p.id] ?? p.v) as Record<string, number>, o = run?.s.o[p.id] ?? p.o, picked = !!show.picked?.includes(p.id), over = show.over === p.id, color = tone(ink, p.kind),
    n = (key: string) => (typeof w[key] === "number" ? w[key] : 0),
    edge = picked ? ink.accent : over ? ink.ink : color,
    follow = o.follow ? run?.s.bodies.find((b) => b.p === o.follow) : undefined,
    [x, y] = toScreen(v, follow?.x ?? n("x"), follow?.y ?? n("y")),
    glow = Math.max(on, show.lit?.includes(p.id) ? 1 : 0);
  const name = (ax: number, ay: number, always = false) => {
    if (!show.build || show.small || !(always || picked || over || show.names)) return;
    c.font = "500 12px " + letters();
    const text = called(m, p.id), wide = c.measureText(text).width;
    c.save(); c.globalAlpha = 0.86; c.fillStyle = ink.ground; c.fillRect(ax - 4, ay - 11, wide + 8, 16); c.restore();
    c.fillStyle = picked ? ink.accent : ink.dim;
    c.fillText(text, ax, ay + 1);
  };
  if (run?.s.off[p.id]) c.globalAlpha *= 0.2;
  if (p.kind === "path") {
    const line = run?.s.v[p.id] ? run.line(p.id).line : Float64Array.from(p.points!), wall = o.wall === "yes", gate = o.gate === "yes";
    const trace = () => curve(c, v, line);
    trace();
    if (glow > 0.03) { c.strokeStyle = ink.accent; c.save(); c.globalAlpha *= 0.55 * glow; c.lineWidth = (wall ? 12 : 9) * k; c.stroke(); c.restore(); }
    if (picked || over) { c.save(); c.globalAlpha *= 0.3; c.strokeStyle = edge; c.lineWidth = 10; c.stroke(); c.restore(); }
    c.strokeStyle = glow > 0.4 ? ink.ink : picked ? ink.accent : color;
    c.lineWidth = (wall ? 4 : gate ? 2 : 1.4) * k;
    if (!wall && !gate) { c.globalAlpha *= 0.75; if (!run?.s.bodies.some((b) => b.on === p.id)) c.setLineDash([5, 5]); }
    c.stroke();
    c.setLineDash([]);
    if (show.build && !show.small && !wall) {
      // Which way a line goes, for whoever asks which way it was crossed.
      const i = Math.max(1, Math.floor(line.length / 4)), [ax, ay] = toScreen(v, line[2 * i - 2], line[2 * i - 1]), [bx, by] = toScreen(v, line[2 * i], line[2 * i + 1]), d = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / d, dy = (by - ay) / d;
      c.beginPath(); c.moveTo(bx - dx * 7 + dy * 4, by - dy * 7 - dx * 4); c.lineTo(bx, by); c.lineTo(bx - dx * 7 - dy * 4, by - dy * 7 + dx * 4); c.stroke();
    }
    const [a, b] = toScreen(v, line[0], line[1]);
    name(a + 10, b - 10);
  } else if (p.kind === "zone") {
    const a = (n("w") / 2) * v.z, b = (n("h") / 2) * v.z;
    c.beginPath();
    if (o.form === "box") c.roundRect(x - a, y - b, 2 * a, 2 * b, 4); else c.ellipse(x, y, a, b, 0, 0, 7);
    c.fillStyle = color; c.save(); c.globalAlpha *= 0.09 + 0.24 * glow; c.fill(); c.restore();
    c.strokeStyle = edge; c.lineWidth = picked ? 2 : 1.3; c.stroke();
    name(x - a + 8, y - b + 16, true);
  } else if (p.kind === "field") {
    const r = n("reach") * v.z;
    c.strokeStyle = edge; c.fillStyle = color; c.lineWidth = 1.2;
    if (r) { c.save(); c.globalAlpha *= 0.06; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); c.setLineDash([2, 5]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); }
    const s = (show.small ? 8 : 13);
    if (o.form === "flow") {
      const a = (n("turn") * Math.PI) / 180, dx = Math.cos(a) * (n("strength") < 0 ? -1 : 1), dy = -Math.sin(a) * (n("strength") < 0 ? -1 : 1);
      for (const q of [-1, 0, 1]) { const ax = x - dy * q * s * 0.8, ay = y + dx * q * s * 0.8; c.beginPath(); c.moveTo(ax - dx * s, ay - dy * s); c.lineTo(ax + dx * s, ay + dy * s); c.lineTo(ax + dx * s * 0.5 - dy * 4, ay + dy * s * 0.5 + dx * 4); c.stroke(); }
    } else {
      for (const q of [1, 0.66, 0.33]) { c.beginPath(); c.arc(x, y, s * q + 2, o.form === "swirl" ? q * 4 : 0, o.form === "swirl" ? q * 4 + 4.4 : 7); c.stroke(); }
      if (n("strength") < 0) { c.beginPath(); c.moveTo(x - s - 6, y); c.lineTo(x + s + 6, y); c.stroke(); }
    }
    name(x + s + 8, y - 6);
  } else if (p.kind === "cells") {
    const g = run?.s.cells[p.id], cols = g?.w ?? p.live![0].length, rows = g?.h ?? p.live!.length, cw = (n("w") * v.z) / cols, ch = (n("h") * v.z) / rows, left = x - (n("w") * v.z) / 2, top = y - (n("h") * v.z) / 2;
    c.strokeStyle = picked || over ? edge : ink.line; c.lineWidth = 1;
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const age = g ? g.age[r * cols + q] : p.live![r][q] === "x" ? 1 : 0;
      if (age) { c.save(); c.fillStyle = color; c.globalAlpha *= age === 1 ? 1 : Math.max(0.45, 0.85 - age * 0.05); c.fillRect(left + q * cw + 1, top + r * ch + 1, cw - 2, ch - 2); c.restore(); }
      else if (!show.small) c.strokeRect(left + q * cw + 0.5, top + r * ch + 0.5, cw - 1, ch - 1);
    }
    c.strokeStyle = edge; c.lineWidth = picked ? 2 : 1; c.strokeRect(left - 2, top - 2, cols * cw + 4, rows * ch + 4);
    name(left, top - 8);
  } else if (p.kind === "plant") {
    const list = run?.s.plants[p.id] ?? [], by = new Map(list.map((a) => [a.i, a]));
    c.strokeStyle = color;
    for (const a of list) {
      const b = by.get(a.from);
      if (!b) continue;
      const [ax, ay] = toScreen(v, b.x, b.y), [bx, by_] = toScreen(v, a.x, a.y);
      c.lineWidth = Math.max(1, (4.6 - a.deep * 0.22) * k * Math.min(1.4, v.z / 40)); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by_); c.stroke();
    }
    c.fillStyle = tone(ink, "body");
    for (const a of list) if (a.tip) { const [ax, ay] = toScreen(v, a.x, a.y), age = run!.now - a.born; c.beginPath(); c.arc(ax, ay, (2.2 + 4 * Math.exp(-age * 8)) * k, 0, 7); c.fill(); }
    c.strokeStyle = edge; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 6 * k, 0, 7); c.stroke();
    if (!list.length || (list.length < 2 && show.build)) { const a = (n("heading") * Math.PI) / 180; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 40 * k, y - Math.sin(a) * 40 * k); c.stroke(); c.setLineDash([]); }
    name(x + 12, y + 4);
  } else if (p.kind === "joint") {
    const place = (id: string): [number, number] | undefined => { const b = run?.s.bodies.find((b) => b.p === id); return b && toScreen(v, b.x, b.y); },
      a = place(o.a), b = o.b && o.form === "spring" ? place(o.b) : ([x, y] as [number, number]);
    c.strokeStyle = edge; c.lineWidth = picked ? 2.4 : 1.4;
    if (a && b) {
      c.beginPath();
      if (o.form === "spring") {
        const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1, many = 9;
        c.moveTo(b[0], b[1]);
        for (let i = 1; i < many; i++) { const u = i / many, s = (i % 2 ? 1 : -1) * 5 * k; c.lineTo(b[0] + dx * u - (dy / d) * s, b[1] + dy * u + (dx / d) * s); }
        c.lineTo(a[0], a[1]);
      } else (c.moveTo(b[0], b[1]), c.lineTo(a[0], a[1]));
      c.stroke();
    }
    if (!(o.b && o.form === "spring")) { c.fillStyle = edge; c.beginPath(); c.arc(x, y, 4 * k, 0, 7); c.fill(); }
    name(x + 10, y - 8);
  } else if (p.kind === "emitter") {
    const a = (n("heading") * Math.PI) / 180, r = 9 * k, q = (n("spread") * Math.PI) / 360;
    c.strokeStyle = edge; c.lineWidth = 1.6;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    if (glow > 0.05) { c.fillStyle = color; c.save(); c.globalAlpha *= glow; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
    for (const d of [a - q, a + q]) { c.beginPath(); c.moveTo(x + Math.cos(d) * r, y - Math.sin(d) * r); c.lineTo(x + Math.cos(d) * r * 2.4, y - Math.sin(d) * r * 2.4); c.stroke(); }
    name(x + 14, y + 18);
  } else if (p.kind === "switch") {
    const track = partOf(m, o.on) && run ? run.at(o.on, n("at")) : undefined;
    if (!track) { if (show.build) { c.strokeStyle = edge; c.strokeRect(x - 7, y - 7, 14, 14); } return; }
    const [ax, ay] = toScreen(v, track[0], track[1]), open = n("open") > 0.5, s = 8 * k;
    c.save(); c.translate(ax, ay); c.rotate(Math.PI / 4 + -Math.atan2(track[3], track[2]));
    c.fillStyle = open ? color : ink.ground; c.strokeStyle = edge; c.lineWidth = 2;
    c.beginPath(); c.rect(-s / 1.4, -s / 1.4, s * 1.43, s * 1.43); c.fill(); c.stroke();
    c.restore();
    name(ax + 14, ay - 8, !show.small);
  } else if (p.kind === "note" && !show.small) {
    c.fillStyle = picked ? ink.accent : ink.dim; c.font = "13px " + letters();
    c.fillText(o.text || "Words", x, y);
  }
}
/** What is under a finger. The smallest thing wins, and what is chosen already is easier to take again. */
export function under(m: Machine, run: Run | undefined, v: View, px: number, py: number, coarse: boolean, picked: string[] = []): string | undefined {
  const reach = coarse ? 24 : 11;
  let best: string | undefined, score = Infinity;
  const say = (id: string, d: number, cost: number) => { if (d > reach) return; const s = d + cost - (picked.includes(id) ? 6 : 0); if (s < score) ((best = id), (score = s)); };
  const at = (x: number, y: number) => { const [a, b] = toScreen(v, x, y); return Math.hypot(a - px, b - py); };
  for (const b of run?.s.bodies ?? []) say(b.p, Math.max(0, at(b.x, b.y) - Math.max(3.5, b.r * v.z)), 0);
  for (const p of m.parts) {
    const w = (run?.s.v[p.id] ?? p.v) as Record<string, number>, o = run?.s.o[p.id] ?? p.o, follow = o.follow ? run?.s.bodies.find((b) => b.p === o.follow) : undefined, x = follow?.x ?? w.x, y = follow?.y ?? w.y;
    if (p.kind === "path") {
      const line = run?.s.v[p.id] ? run.line(p.id).line : p.points!;
      let d = Infinity;
      for (let i = 2; i < line.length; i += 2) {
        const [ax, ay] = toScreen(v, line[i - 2], line[i - 1]), [bx, by] = toScreen(v, line[i], line[i + 1]), dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, u = q ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / q)) : 0;
        d = Math.min(d, Math.hypot(ax + dx * u - px, ay + dy * u - py));
      }
      say(p.id, d, 5);
    } else if (p.kind === "switch") { if (run && partOf(m, o.on)) { const q = run.at(o.on, w.at); say(p.id, Math.max(0, at(q[0], q[1]) - 9), 0); } }
    else if (p.kind === "joint") { if (!(o.form === "spring" && o.b)) say(p.id, Math.max(0, at(x, y) - 5), 2);
      else { const a = run?.s.bodies.find((b) => b.p === o.a), b = run?.s.bodies.find((b) => b.p === o.b); if (a && b) say(p.id, at((a.x + b.x) / 2, (a.y + b.y) / 2), 4); } }
    else if (p.kind === "zone" || p.kind === "cells") { const dx = Math.abs(px - toScreen(v, x, y)[0]) - (w.w / 2) * v.z, dy = Math.abs(py - toScreen(v, x, y)[1]) - (w.h / 2) * v.z; say(p.id, Math.max(0, dx, dy), 20 + Math.min(40, w.w * w.h * 0.2)); }
    else if (p.kind === "plant") { let d = at(x, y); for (const a of run?.s.plants[p.id] ?? []) d = Math.min(d, at(a.x, a.y)); say(p.id, d, 6); }
    else if (p.kind === "note") { const [a, b] = toScreen(v, x, y); say(p.id, px > a - 6 && px < a + 8 * (o.text || "Words").length && Math.abs(py - b + 5) < 14 ? 0 : 99, 8); }
    else if (["emitter", "field"].includes(p.kind)) say(p.id, Math.max(0, at(x, y) - 14), 3);
  }
  return best;
}
