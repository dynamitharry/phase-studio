// What the controls of a panel look like. Drawn from what really is, and never
// from what was last pressed.
import { reached, type Dest } from "./panel";
export type Mark = { d: Dest; /** Where it is now, in the whole range of what it moves. */ at?: number; hue: string };
type C = CanvasRenderingContext2D;
export const marks = ["#ffb02e", "#ff5d8f", "#57a0ff", "#2fe0b5", "#c9f26b", "#a88cff"];
const alpha = (hue: string, a: number) => `color-mix(in srgb, ${hue} ${Math.round(a * 100)}%, transparent)`;

function dot(c: C, x: number, y: number, r: number, hue: string, glow = 0) {
  if (glow) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * glow);
    g.addColorStop(0, alpha(hue, 0.55));
    g.addColorStop(1, alpha(hue, 0));
    c.fillStyle = g;
    c.fillRect(x - r * glow, y - r * glow, 2 * r * glow, 2 * r * glow);
  }
  c.fillStyle = hue;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}
/** A knob. Inside it each thing it moves has an arc of its own, from one end of its range to the other. */
export function knob(c: C, w: number, h: number, u: number, hue: string, list: Mark[], held: boolean) {
  const r = Math.max(8, Math.min(w, h) / 2 - 5),
    x = w / 2,
    y = h / 2 + r * 0.06,
    from = Math.PI * 0.75,
    long = Math.PI * 1.5,
    at = (v: number) => from + long * v;
  c.lineCap = "butt";
  c.lineWidth = Math.max(4, r * 0.15);
  c.strokeStyle = alpha("#ffffff", 0.1);
  c.beginPath();
  c.arc(x, y, r - c.lineWidth / 2, from, from + long);
  c.stroke();
  c.strokeStyle = hue;
  c.beginPath();
  c.arc(x, y, r - c.lineWidth / 2, from, at(u));
  c.stroke();
  const inner = r - c.lineWidth - 4,
    step = Math.max(3, Math.min(6, inner / 9));
  if (list.length > 1 || list.some((m) => m.d.from !== 0 || m.d.till !== 1))
    list.slice(0, 5).forEach((m, i) => {
      const q = inner - i * step,
        [a, b] = [m.d.from, m.d.till].sort((p, n) => p - n);
      if (q < 6) return;
      c.lineWidth = 2;
      c.strokeStyle = alpha(m.hue, 0.45);
      c.beginPath();
      c.arc(x, y, q, at(a), at(Math.max(b, a + 0.01)));
      c.stroke();
      if (m.at !== undefined) dot(c, x + Math.cos(at(m.at)) * q, y + Math.sin(at(m.at)) * q, 2.6, m.hue);
    });
  c.strokeStyle = held ? "#fff" : hue;
  c.lineWidth = 3;
  const a = at(u);
  c.beginPath();
  c.moveTo(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12);
  c.lineTo(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36);
  c.stroke();
}
export function fader(c: C, w: number, h: number, u: number, hue: string, list: Mark[], held: boolean) {
  const pad = 13,
    y = (v: number) => h - pad - v * (h - 2 * pad),
    x = w / 2;
  c.fillStyle = alpha("#ffffff", 0.1);
  c.fillRect(x - 2, pad, 4, h - 2 * pad);
  c.fillStyle = hue;
  c.fillRect(x - 2, y(u), 4, h - pad - y(u));
  list.slice(0, 5).forEach((m, i) => {
    if (list.length < 2 && m.d.from === 0 && m.d.till === 1) return;
    const q = x + 11 + i * 6;
    if (q > w - 2) return;
    c.fillStyle = alpha(m.hue, 0.45);
    const [a, b] = [m.d.from, m.d.till].sort((p, n) => p - n);
    c.fillRect(q, y(b), 2, Math.max(2, y(a) - y(b)));
    if (m.at !== undefined) dot(c, q + 1, y(m.at), 2.8, m.hue);
  });
  const wide = Math.min(w - 8, 44);
  c.fillStyle = held ? "#fff" : "#f3f0e9";
  c.fillRect(x - wide / 2, y(u) - 8, wide, 16);
  c.fillStyle = hue;
  c.fillRect(x - wide / 2, y(u) - 1, wide, 2);
}
export type Trail = { x: number; y: number; at: number }[];
export type Garden = { sources: { x: number; y: number; hue: string; loud: number; name: string }[]; home?: [number, number]; turn?: number };
/** The field of an XY pad: a trail after the finger, lines to where each thing stands, and the room if it walks in one. */
export function field(c: C, w: number, h: number, u: { x: number; y: number }, hue: string, list: Mark[], trail: Trail, now: number, held: boolean, home?: [number, number], garden?: Garden) {
  const X = (v: number) => v * w,
    Y = (v: number) => h - v * h,
    s = Math.min(w, h);
  c.strokeStyle = alpha("#ffffff", 0.055);
  c.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    c.beginPath();
    c.moveTo(X(i / 8), 0);
    c.lineTo(X(i / 8), h);
    c.moveTo(0, Y(i / 8));
    c.lineTo(w, Y(i / 8));
    c.stroke();
  }
  if (garden) {
    for (const g of garden.sources) {
      const x = X(g.x),
        y = Y(g.y);
      for (const k of [1, 1.8, 2.8]) {
        c.strokeStyle = alpha(g.hue, (0.34 / k) * (0.35 + g.loud));
        c.beginPath();
        c.arc(x, y, s * 0.045 * k * (1 + g.loud * 0.35), 0, 7);
        c.stroke();
      }
      dot(c, x, y, 5 + 5 * g.loud, g.hue, 5);
      c.fillStyle = alpha("#ffffff", 0.62);
      c.font = "11px 'Spline Sans Mono Variable', monospace";
      c.textAlign = x > w - 70 ? "right" : "left";
      c.fillText(g.name, x + (x > w - 70 ? -14 : 14), y + 4);
    }
  }
  const at = home ?? garden?.home;
  if (at) {
    c.strokeStyle = alpha("#ffffff", 0.4);
    c.setLineDash([3, 4]);
    c.beginPath();
    c.arc(X(at[0]), Y(at[1]), 13, 0, 7);
    c.stroke();
    c.setLineDash([]);
  }
  for (const m of list) {
    if (m.at === undefined || garden) continue;
    // Each thing it moves has a line where its value is now.
    const k = m.d.from === m.d.till ? 0 : (m.at - m.d.from) / (m.d.till - m.d.from),
      v = Math.max(0, Math.min(1, k));
    c.fillStyle = alpha(m.hue, 0.8);
    if (m.d.axis === "x") c.fillRect(X(v) - 1, h - 12, 2, 12);
    else c.fillRect(0, Y(v) - 1, 12, 2);
  }
  while (trail.length && now - trail[0].at > 1400) trail.shift();
  for (let i = 1; i < trail.length; i++) {
    const old = 1 - (now - trail[i].at) / 1400;
    c.strokeStyle = alpha(hue, old * 0.75);
    c.lineWidth = 1 + 6 * old;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(X(trail[i - 1].x), Y(trail[i - 1].y));
    c.lineTo(X(trail[i].x), Y(trail[i].y));
    c.stroke();
  }
  const x = X(u.x),
    y = Y(u.y);
  c.strokeStyle = alpha(hue, held ? 0.6 : 0.25);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, 0);
  c.lineTo(x, h);
  c.moveTo(0, y);
  c.lineTo(w, y);
  c.stroke();
  if (garden?.turn !== undefined) {
    // Which way the listener looks.
    const a = (garden.turn * Math.PI) / 180,
      r = 30;
    c.fillStyle = alpha("#ffffff", 0.16);
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, a - Math.PI / 2 - 0.55, a - Math.PI / 2 + 0.55);
    c.fill();
  }
  dot(c, x, y, held ? 11 : 8, held ? "#fff" : hue, held ? 5 : 3.4);
}
export function slide(c: C, w: number, h: number, left: number, hue: string, held: boolean) {
  const pad = 18,
    x = pad + left * (w - 2 * pad);
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, alpha(hue, 0.42 * (1 - left) + 0.05));
  g.addColorStop(1, alpha(hue, 0.42 * left + 0.05));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = alpha("#ffffff", 0.25);
  c.fillRect(pad, h / 2 - 1, w - 2 * pad, 2);
  c.fillStyle = held ? "#fff" : "#f3f0e9";
  c.fillRect(x - 7, 6, 14, h - 12);
  c.fillStyle = hue;
  c.fillRect(x - 1, 6, 2, h - 12);
}
export function meter(c: C, w: number, h: number, peak: number, hue: string) {
  const u = Math.max(0, Math.min(1, 1 + (20 * Math.log10(peak || 1e-6)) / 54)),
    many = Math.max(6, Math.floor(h / 7));
  for (let i = 0; i < many; i++) {
    c.fillStyle = i / many < u ? (i / many > 0.9 ? "#ff7b6e" : hue) : alpha("#ffffff", 0.07);
    c.fillRect(6, h - 5 - (i + 1) * ((h - 10) / many), w - 12, (h - 10) / many - 2);
  }
}
export const landing = (d: Dest, u: number) => reached(d, u);
