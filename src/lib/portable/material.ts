// What a case is made of, painted once for each case. The seed decides the grain,
// the scratches and how the screws stand, so two of a kind are never quite alike.
import type { Case } from "./case";

/** Room around the case for its edge and its shadow. */
export const BLEED = 22;
type Pen = CanvasRenderingContext2D;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixed = (hex: string, to: string, by: number) => {
  const a = rgb(hex),
    b = rgb(to);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * by)).join(" ")})`;
};
export const bright = (hex: string) => rgb(hex).reduce((n, v, i) => n + v * [0.3, 0.59, 0.11][i], 0) / 255;
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
/** Soft noise in two directions, the same for the same seed. */
function field(seed: number) {
  const roll = dice(seed),
    t = Float32Array.from({ length: 4096 }, roll);
  const at = (x: number, y: number) => t[((x & 63) + (y & 63) * 64) & 4095],
    ease = (v: number) => v * v * (3 - 2 * v);
  return (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = ease(x - i),
      v = ease(y - j),
      a = at(i, j),
      b = at(i, j + 1);
    return a + (at(i + 1, j) - a) * u + (b + (at(i + 1, j + 1) - b) * u - (a + (at(i + 1, j) - a) * u)) * v;
  };
}

type Corner = [x: number, y: number, r: number];
/** The outline as corners, each with how round it is. */
function corners(c: Pick<Case, "w" | "h" | "shape" | "round">, inset: number): Corner[] {
  const { w, h } = c,
    l = inset,
    t = inset,
    r = w - inset,
    b = h - inset,
    most = Math.min(w, h) / 2 - inset,
    k = Math.max(0, Math.min(most, c.round - inset * 0.6)),
    small = Math.min(k, 10);
  if (c.shape === "cut") return [[l + k, t, 3], [r - k, t, 3], [r, t + k, 3], [r, b - k, 3], [r - k, b, 3], [l + k, b, 3], [l, b - k, 3], [l, t + k, 3]];
  if (c.shape === "arch") return [[l, t, Math.min(most, 40 + k * 1.6)], [r, t, Math.min(most, 40 + k * 1.6)], [r, b, small], [l, b, small]];
  if (c.shape === "wedge") return [[l + k * 0.8, t, 12], [r - k * 0.8, t, 12], [r, b, 14], [l, b, 14]];
  if (c.shape === "bite") return [[l, t, small], [r, t, small], [r, b, Math.min(most, 36 + k * 1.8)], [l, b, small]];
  return [[l, t, k], [r, t, k], [r, b, k], [l, b, k]];
}
export function outline(c: Pick<Case, "w" | "h" | "shape" | "round">, inset = 8): Path2D {
  const p = new Path2D(),
    q = corners(c, inset),
    n = q.length,
    mid = (a: Corner, b: Corner) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  p.moveTo(...mid(q[n - 1], q[0]));
  q.forEach((a, i) => p.arcTo(a[0], a[1], ...mid(a, q[(i + 1) % n]), a[2]));
  p.closePath();
  return p;
}

function grain(w: number, h: number, most: number, dot: (x: number, y: number) => [number, number, number]): HTMLCanvasElement {
  const k = Math.min(1, Math.sqrt(most / (w * h))),
    a = Math.max(2, Math.round(w * k)),
    b = Math.max(2, Math.round(h * k)),
    el = document.createElement("canvas");
  [el.width, el.height] = [a, b];
  const c = el.getContext("2d")!,
    d = c.createImageData(a, b);
  for (let y = 0, i = 0; y < b; y++)
    for (let x = 0; x < a; x++, i += 4) {
      const [r, g, u] = dot(x / k, y / k);
      d.data[i] = r;
      d.data[i + 1] = g;
      d.data[i + 2] = u;
      d.data[i + 3] = 255;
    }
  c.putImageData(d, 0, 0);
  return el;
}
/** Wood, with the grain from side to side or upright. */
function wood(w: number, h: number, hex: string, seed: number, upright = false) {
  const n = field(seed),
    [r, g, b] = rgb(hex);
  return grain(w, h, 420000, (px, py) => {
    const [x, y] = upright ? [py, px] : [px, py],
      bend = n(x * 0.0035, y * 0.011) * 5.5 + n(x * 0.012 + 9, y * 0.05) * 0.7,
      ring = Math.abs((((y * 0.016 + bend) % 1) + 1) % 1 - 0.5) * 2,
      fibre = n(x * 0.03, y * 1.1 + 40) * 0.5 + n(x * 0.012 + 20, y * 2.7) * 0.5,
      pore = n(x * 0.055 + 50, y * 1.9 + 7) > 0.86 ? 0.16 : 0,
      k = 0.6 + 0.42 * ring ** 0.7 + (fibre - 0.5) * 0.24 - pore;
    return [r * k * 1.04, g * k, b * k * 0.95];
  });
}
/** Metal that has been brushed from side to side. */
function brushed(w: number, h: number, hex: string, seed: number, upright = false) {
  const n = field(seed),
    [r, g, b] = rgb(hex);
  return grain(w, h, 480000, (px, py) => {
    const [x, y] = upright ? [py, px] : [px, py],
      fine = n(x * 0.012, y * 2.9) - 0.5,
      long = n(x * 0.0028 + 30, y * 0.9 + 11) - 0.5,
      along = upright ? py / h : px / w,
      // Light lies in broad bands, as it does on anything that is brushed.
      shine = 0.1 * Math.cos(along * 9.2 + (seed % 7)) + 0.07 * Math.cos(along * 21 + (seed % 5)) - 0.09 * ((upright ? px / w : py / h) - 0.5),
      k = 1 + fine * 0.2 + long * 0.13 + shine;
    return [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];
  });
}
function plastic(w: number, h: number, hex: string, seed: number) {
  const roll = dice(seed),
    n = field(seed),
    [r, g, b] = rgb(hex);
  return grain(w, h, 640000, (x, y) => {
    const k = 1 + (roll() - 0.5) * 0.055 + (n(x * 0.5, y * 0.5) - 0.5) * 0.03 + 0.05 * (0.5 - y / h) + 0.02 * (0.5 - x / w);
    return [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];
  });
}
/** What can be seen inside a case that lets the light through. */
function board(c: Pen, k: Case) {
  const roll = dice(k.seed + 5),
    { w, h } = k;
  c.lineWidth = 2;
  c.strokeStyle = c.fillStyle = k.ink;
  for (let i = 0; i < 26; i++) {
    c.globalAlpha = 0.1 + roll() * 0.18;
    let x = Math.round((roll() * w) / 14) * 14,
      y = Math.round((roll() * h) / 14) * 14;
    const down = roll() < 0.5 ? -1 : 1;
    c.beginPath();
    c.arc(x, y, 3, 0, 7);
    c.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += 14 * (2 + Math.floor(roll() * 9));
      c.lineTo(x, y);
      const d = 14 * Math.floor(roll() * 4);
      c.lineTo((x += d), (y += d * down));
    }
    c.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const x = 40 + roll() * (w - 160),
      y = 30 + roll() * (h - 110),
      a = 44 + roll() * 70,
      b = 26 + roll() * 40;
    c.globalAlpha = 0.5;
    c.fillStyle = "#07070b";
    c.fillRect(x, y, a, b);
    c.globalAlpha = 0.28;
    c.strokeRect(x, y, a, b);
    for (let j = 6; j < a - 4; j += 9) (c.strokeRect(x + j, y - 5, 2, 4), c.strokeRect(x + j, y + b + 1, 2, 4));
  }
  c.globalAlpha = 1;
}
export function screwAt(c: Pen, x: number, y: number, r: number, kind: Case["screws"], turn: number, hex: string) {
  if (kind === "none") return;
  c.save();
  c.translate(x, y);
  c.fillStyle = "#0008";
  c.beginPath();
  c.arc(0, 0, r + 2, 0, 7);
  c.fill();
  const light = c.createLinearGradient(-r, -r, r, r);
  light.addColorStop(0, mixed(hex, "#ffffff", 0.75));
  light.addColorStop(0.5, mixed(hex, "#8a8a90", 0.6));
  light.addColorStop(1, mixed(hex, "#1a1a20", 0.65));
  c.fillStyle = light;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  c.strokeStyle = "#fff5";
  c.lineWidth = 0.8;
  c.beginPath();
  c.arc(0, 0, r - 0.8, Math.PI, Math.PI * 1.6);
  c.stroke();
  c.rotate(turn);
  c.fillStyle = "#0d0d10d8";
  const s = r * 0.24;
  if (kind === "slot") c.fillRect(-r * 0.86, -s / 1.4, r * 1.72, s * 1.4);
  if (kind === "cross") (c.fillRect(-r * 0.62, -s / 1.6, r * 1.24, s * 1.25), c.fillRect(-s / 1.6, -r * 0.62, s * 1.25, r * 1.24));
  if (kind === "hex") {
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i * Math.PI) / 3) * r * 0.55, Math.sin((i * Math.PI) / 3) * r * 0.55);
    c.fill();
  }
  c.restore();
}
/** How wide the cheeks are at both ends. */
export const CHEEK = 26;
function paint(c: Pen, k: Case) {
  const { w, h } = k,
    shell = outline(k),
    roll = dice(k.seed);
  // The shadow on the table, and the thickness of the case.
  c.save();
  c.shadowColor = "#000b";
  c.shadowBlur = 16;
  c.shadowOffsetY = 9;
  c.fillStyle = mixed(k.shell, "#000000", 0.62);
  c.translate(0, 6);
  c.fill(shell);
  c.restore();
  c.save();
  c.clip(shell);
  if (k.material === "glass") {
    c.fillStyle = mixed(k.shell, "#04040a", 0.8);
    c.fillRect(0, 0, w, h);
    board(c, k);
    c.globalAlpha = 0.42;
    c.fillStyle = k.shell;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    // Something bright in the room is mirrored in it.
    const at = 0.2 + roll() * 0.5;
    c.fillStyle = "#ffffff16";
    for (const [a, b] of [[at, 0.17], [at + 0.22, 0.05]]) {
      c.beginPath();
      c.moveTo(w * a, 0);
      c.lineTo(w * (a + b), 0);
      c.lineTo(w * (a + b) - h * 0.55, h);
      c.lineTo(w * a - h * 0.55, h);
      c.fill();
    }
  } else c.drawImage((k.material === "wood" ? wood : k.material === "metal" ? brushed : plastic)(w, h, k.shell, k.seed), 0, 0, w, h);
  if (k.sides !== "none") {
    const hex = k.sides === "wood" ? "#a8662f" : k.sides === "metal" ? "#b9bcc4" : "#232327";
    for (const right of [false, true]) {
      const x = right ? w - CHEEK - 8 : 0,
        wide = CHEEK + 8;
      c.drawImage((k.sides === "wood" ? wood : k.sides === "metal" ? brushed : plastic)(wide, h, hex, k.seed + (right ? 3 : 1), true), x, 0, wide, h);
      const edge = c.createLinearGradient(right ? x - 9 : wide, 0, right ? x : wide + 9, 0);
      edge.addColorStop(right ? 1 : 0, "#000a");
      edge.addColorStop(right ? 0 : 1, "#0000");
      c.fillStyle = edge;
      c.fillRect(right ? x - 9 : wide, 0, 9, h);
      c.fillStyle = "#ffffff30";
      c.fillRect(right ? x : wide - 1, 0, 1, h);
    }
  }
  // What years on the road do to it.
  const scratches = Math.round(k.wear * 60);
  for (let i = 0; i < scratches; i++) {
    const x = roll() * w,
      y = roll() * h,
      long = 8 + roll() ** 3 * 150,
      way = roll() * 7;
    c.strokeStyle = roll() < 0.6 ? "#ffffff" : "#000000";
    c.globalAlpha = 0.05 + roll() * 0.13;
    c.lineWidth = 0.5 + roll() * 0.7;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(way) * long * 0.5 + roll() * 9, y + Math.sin(way) * long * 0.5, x + Math.cos(way) * long, y + Math.sin(way) * long);
    c.stroke();
  }
  c.globalAlpha = 1;
  // The edge: lit from above, and in shade below. What is worn has a brighter one.
  c.lineJoin = "round";
  for (const [dy, wide, tone] of [[1.6, 3, "#ffffff"], [-2.4, 5, "#000000"]] as const) {
    c.save();
    c.translate(0, dy);
    c.strokeStyle = tone;
    c.globalAlpha = tone === "#ffffff" ? (k.material === "metal" || k.material === "glass" ? 0.62 : 0.4) : 0.3;
    c.lineWidth = wide;
    c.stroke(shell);
    c.restore();
  }
  if (k.wear > 0.05) {
    c.setLineDash(Array.from({ length: 24 }, () => 4 + roll() * 60));
    c.strokeStyle = k.material === "wood" ? "#ffe3b8" : "#ffffff";
    c.globalAlpha = 0.4 * k.wear;
    c.lineWidth = 2.5;
    c.stroke(shell);
    c.setLineDash([]);
    c.globalAlpha = 1;
  }
  c.restore();
  // Screws stand where the case is cut, a little way in.
  const cheek = k.sides === "none" ? 0 : CHEEK + 2,
    r = Math.min(7.5, Math.min(w, h) / 42),
    q = corners(k, 8),
    [cx, cy] = [w / 2, h / 2];
  for (const [x, y, round] of k.shape === "cut" ? q.filter((_, i) => i % 2 === 0) : q) {
    const away = 13 + round * 0.3,
      sx = x + Math.sign(cx - x) * (away + cheek),
      sy = y + Math.sign(cy - y) * away;
    screwAt(c, sx, sy, r, k.screws, roll() * Math.PI, k.material === "wood" ? "#c9a25a" : k.shell);
  }
}
const kept = new Map<string, HTMLCanvasElement>();
/** The case as a picture, `scale` dots for each of its own. */
export function shellOf(k: Case, scale: number): HTMLCanvasElement {
  const { w, h, shape, round, material, sides, screws, shell, ink, seed, wear } = k,
    key = JSON.stringify([w, h, shape, round, material, sides, screws, shell, material === "glass" && ink, seed, wear, scale]);
  let el = kept.get(key);
  if (el) return el;
  el = document.createElement("canvas");
  el.width = Math.round((w + 2 * BLEED) * scale);
  el.height = Math.round((h + 2 * BLEED) * scale);
  const c = el.getContext("2d")!;
  c.scale(scale, scale);
  c.translate(BLEED, BLEED);
  paint(c, k);
  if (kept.size > 11) kept.delete(kept.keys().next().value!);
  kept.set(key, el);
  return el;
}
