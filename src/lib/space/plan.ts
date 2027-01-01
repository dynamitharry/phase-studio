// The room as a drawing: from above, from the side, or a little from behind.
import { HIGH, REACH, db, type Space, type Spot } from "./room";
import type { Told } from "./engine";
export type Look = "above" | "side" | "deep";
type C = CanvasRenderingContext2D;
export type View = { w: number; h: number; look: Look };
const alpha = (hue: string, a: number) => `color-mix(in srgb, ${hue} ${Math.round(a * 100)}%, transparent)`;
export const hues = ["#ffb02e", "#57a0ff", "#ff5d8f", "#2fe0b5", "#c9f26b", "#a88cff", "#ff6f47", "#7ee0ff"];

/** Pixels for one metre. */
export const unit = (v: View) => (v.look === "side" ? Math.min((v.w - 30) / (2 * REACH), (v.h - 26) / HIGH) : Math.min(v.w, v.h) / (2 * REACH + 1));
export function onPlan(v: View, s: Spot): [number, number, number] {
  const u = unit(v);
  if (v.look === "side") return [v.w / 2 + s[0] * u, v.h - 13 - s[1] * u, u];
  if (v.look === "above") return [v.w / 2 + s[0] * u, v.h / 2 - s[2] * u, u];
  // From behind and above, so that height and depth are both seen.
  const far = 21 + s[2] * 0.86,
    k = (21 / far) * u * 0.92;
  return [v.w / 2 + s[0] * k, v.h * 0.62 - s[2] * 0.42 * k - s[1] * 0.9 * k, k];
}
/** From a place on the drawing to the floor, or to the wall when seen from the side. */
export function fromPlan(v: View, x: number, y: number, was: Spot): Spot {
  const u = unit(v),
    fit = (n: number) => Math.max(-REACH, Math.min(REACH, n));
  if (v.look === "side") return [fit((x - v.w / 2) / u), Math.max(0, Math.min(HIGH, (v.h - 13 - y) / u)), was[2]];
  return [fit((x - v.w / 2) / u), was[1], fit((v.h / 2 - y) / u)];
}
export type Item = { id: string; name: string; hue: string; loud: number; quiet: boolean };
export function plan(c: C, v: View, space: Space, told: Told, items: Item[], chosen: string, line: [number, number][] | undefined, ink = "#f3f0e9") {
  const { w, h } = v,
    at = (s: Spot) => onPlan(v, s),
    u = unit(v),
    l = told.listener;
  c.lineCap = "round";
  c.lineWidth = 1;
  // --- the floor
  c.strokeStyle = alpha(ink, 0.09);
  if (v.look === "side") {
    for (let y = 0; y <= HIGH; y++) stroke([[-REACH, y, 0], [REACH, y, 0]]);
  } else {
    for (let i = -REACH; i <= REACH; i += 2) {
      stroke([[i, 0, -REACH], [i, 0, REACH]]);
      stroke([[-REACH, 0, i], [REACH, 0, i]]);
    }
    const r = Math.min(REACH, space.room.size / 2);
    c.strokeStyle = alpha(ink, 0.13 + 0.3 * space.room.amount);
    c.lineWidth = 1 + 5 * (1 - space.room.absorb);
    stroke([[-r, 0, -r], [r, 0, -r], [r, 0, r], [-r, 0, r], [-r, 0, -r]]);
    c.lineWidth = 1;
  }
  function stroke(points: Spot[]) {
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(at(p)[0], at(p)[1]) : c.moveTo(at(p)[0], at(p)[1])));
    c.stroke();
  }
  const ring = (s: Spot, r: number) => stroke(Array.from({ length: 41 }, (_, i): Spot => [s[0] + r * Math.cos((i / 40) * 2 * Math.PI), s[1], s[2] + r * Math.sin((i / 40) * 2 * Math.PI)]));
  // --- walls
  for (const k of space.walls) {
    const hit = [...told.sources.values()].some((s) => s.heard.walls.includes(k.id));
    c.strokeStyle = k.id === chosen ? "#fff" : alpha(ink, hit ? 0.9 : 0.55);
    c.lineWidth = v.look === "side" ? 2 : 7 - 3 * k.soft;
    c.setLineDash(k.soft > 0.5 ? [3, 6] : []);
    const a: Spot = [k.a[0], 0, k.a[1]],
      b: Spot = [k.b[0], 0, k.b[1]];
    stroke([a, b]);
    if (v.look !== "above") {
      c.lineWidth = 1;
      stroke([a, [a[0], 2.6, a[2]], [b[0], 2.6, b[2]], b]);
    }
  }
  c.setLineDash([]);
  c.lineWidth = 1;
  // --- paths
  for (const s of space.sources) {
    if (!s.path || s.on || v.look === "side") continue;
    const hue = items.find((i) => i.id === s.id)?.hue ?? ink;
    c.strokeStyle = alpha(hue, 0.5);
    c.setLineDash([2, 5]);
    if (s.path.kind === "circle") ring(s.at, s.path.far);
    else if (s.path.points.length > 1) stroke([...s.path.points, ...(s.path.back ? [] : [s.path.points[0]])].map(([x, z]): Spot => [x, s.at[1], z]));
    c.setLineDash([]);
  }
  if (line && line.length > 1) {
    c.strokeStyle = "#fff";
    stroke(line.map(([x, z]): Spot => [x, 0, z]));
  }
  // --- the sounds
  for (const item of items) {
    const s = told.sources.get(item.id),
      data = space.sources.find((k) => k.id === item.id);
    if (!s || !data) continue;
    const [x, y, k] = at(s.at),
      [lx, ly] = at(l.at),
      hue = item.quiet ? alpha(ink, 0.4) : item.hue;
    // The way to the ear. What stops it is seen where it stops.
    c.strokeStyle = alpha(hue, 0.12 + 0.5 * s.heard.gain);
    c.lineWidth = 0.5 + 3 * s.heard.gain;
    c.setLineDash(s.heard.hidden > 0.1 ? [2, 7] : []);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(lx, ly);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 1;
    if (item.id === chosen && v.look !== "side") {
      // Where it is as loud as it was made, and where half and a tenth of that is left.
      const reach = (gain: number) => (space.falloff > 0.02 ? space.near / gain ** (1 / space.falloff) : Infinity);
      for (const [gain, a] of [[1, 0.5], [0.5, 0.32], [0.1, 0.2]] as const) {
        const r = reach(gain);
        if (r > 2.4 * REACH) continue;
        c.strokeStyle = alpha(hue, a);
        ring(s.at, r);
        const [tx, ty] = at([s.at[0], s.at[1], s.at[2] + r]);
        c.fillStyle = alpha(ink, 0.6);
        c.font = "10px 'Spline Sans Mono Variable', monospace";
        c.textAlign = "center";
        c.fillText(gain === 1 ? "full" : Math.round(db(gain)) + " dB", tx, ty - 3);
      }
    }
    if (data.beam > 0.02 && v.look !== "side") {
      const a = (data.aim * Math.PI) / 180;
      c.fillStyle = alpha(hue, 0.1 + 0.25 * data.beam);
      c.beginPath();
      c.moveTo(x, y);
      for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const q = at([s.at[0] + Math.sin(a + o) * 2.2, s.at[1], s.at[2] + Math.cos(a + o) * 2.2]);
        c.lineTo(q[0], q[1]);
      }
      c.fill();
    }
    if (v.look === "deep") {
      const [fx, fy] = at([s.at[0], 0, s.at[2]]);
      c.strokeStyle = alpha(hue, 0.4);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(fx, fy);
      c.stroke();
    }
    const r = Math.max(8, k * 0.34) * (1 + 0.35 * item.loud);
    if (data.spread > 0.02) {
      c.fillStyle = alpha(hue, 0.13);
      c.beginPath();
      c.arc(x, y, r * (1 + 2.6 * data.spread), 0, 7);
      c.fill();
    }
    c.fillStyle = hue;
    c.beginPath();
    if (data.on) c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else c.arc(x, y, r, 0, 7);
    c.fill();
    if (s.lost || item.id === chosen) {
      c.strokeStyle = s.lost ? "#ffbf78" : "#fff";
      c.lineWidth = 2;
      c.setLineDash(s.lost ? [4, 4] : []);
      c.beginPath();
      c.arc(x, y, r + 5, 0, 7);
      c.stroke();
      c.setLineDash([]);
      c.lineWidth = 1;
    }
    if (v.look !== "side" || item.id === chosen) {
      // Outwards from whoever listens, so that the words are not written over the line between them.
      const left = x > w - 120 || (x > 130 && x < at(l.at)[0] - 4);
      c.textAlign = left ? "right" : "left";
      c.font = "600 12px 'Spline Sans Mono Variable', monospace";
      c.fillStyle = ink;
      c.fillText(item.name, x + (left ? -r - 8 : r + 8), y - 1);
      c.font = "10px 'Spline Sans Mono Variable', monospace";
      c.fillStyle = alpha(ink, 0.6);
      c.fillText(Math.round(db(s.heard.gain)) + " dB · " + s.heard.dist.toFixed(1) + " m", x + (left ? -r - 8 : r + 8), y + 11);
    }
  }
  // --- who listens
  const [x, y, k] = at(l.at),
    r = Math.max(10, k * 0.42);
  if (v.look !== "side") {
    const home = at([space.listener.home[0], 0, space.listener.home[1]]);
    c.strokeStyle = alpha(ink, 0.45);
    c.setLineDash([3, 4]);
    c.beginPath();
    c.arc(home[0], home[1], r + 5, 0, 7);
    c.stroke();
    c.setLineDash([]);
    const a = (l.turn * Math.PI) / 180,
      out = (ang: number, d: number) => at([l.at[0] + Math.sin(a + ang) * d, l.at[1], l.at[2] + Math.cos(a + ang) * d]);
    c.fillStyle = alpha(ink, 0.12);
    c.beginPath();
    c.moveTo(x, y);
    for (const o of [-0.6, -0.3, 0, 0.3, 0.6]) c.lineTo(out(o, 2.6)[0], out(o, 2.6)[1]);
    c.fill();
    // A head with a nose and two ears.
    const nose = out(0, (r * 1.5) / u);
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(nose[0], nose[1], r * 0.28, 0, 7);
    c.fill();
    for (const side of [-1, 1]) {
      const e = out((side * Math.PI) / 2, (r * 1.05) / u);
      c.beginPath();
      c.arc(e[0], e[1], r * 0.26, 0, 7);
      c.fill();
    }
  } else {
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(x, y, r * 0.8, 0, 7);
    c.fill();
  }
  void h;
}
