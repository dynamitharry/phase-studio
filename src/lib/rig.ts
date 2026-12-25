import { score, type Voice } from "./score";
// What the creatures have in common: who plays which part, and the labels.
/** Part of a texture sheet: two values for each pixel. */
export type Patch = { x: number; y: number; w: number; h: number; data: Float32Array };
/** A creature solved on the processor and drawn by the shader. */
export type Rig = {
  live: (dt: number, flow: number, swell: number, w: number, h: number) => void;
  /** Uniform name, components per item and values. */
  uniforms: () => [string, 1 | 3 | 4, Float32Array][];
  label: (c: CanvasRenderingContext2D, w: number, h: number, bands: Float32Array) => void;
  /** Lettering, read as `plate`. New pieces are handed over once. */
  sheet?: { size: number; take: () => Patch[] };
  /** Called when the scene is entered. */
  enter?: () => void;
};
export type V = [number, number, number];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V): V => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Camera from an eye and a target, packed as eye, right, up and forward. */
export function look(cam: Float32Array, eye: V, aim: V) {
  const F = unit(add(aim, eye, -1)),
    R = unit(cross(F, [0, 1, 0]));
  cam.set([...eye, ...R, ...cross(R, F), ...F]);
}

export type Part = Voice & {
  on: number[];
  off: number[];
  loud: number[];
  pitch: number[];
  text: string[];
  hit: number;
  held: boolean;
  last: number;
  now: string;
  at: V;
};
/** The audible tracks and their roles, chosen from how each one is played. */
export let parts: Part[] = [],
  slow: Part | undefined, // longest notes
  quick: Part | undefined, // most notes
  rest: Part[] = []; // everything else, in track order
let source: unknown,
  cast = "";
function read() {
  const key = score.voices.map((v) => v.id).join("/");
  if (source === score.notes && cast === key) return;
  source = score.notes;
  const before = new Map(parts.map((p) => [p.id, p]));
  parts = score.voices.slice(0, 8).map((v) => {
    const old = before.get(v.id);
    const notes = score.notes
      .filter((n) => n.id === v.id && n.end > n.start)
      .sort((a, b) => a.start - b.start);
    const first = notes.filter((n, i) => !i || n.start - notes[i - 1].start > 1e-4);
    return {
      ...v,
      on: first.map((n) => n.start),
      off: first.map((n) => n.end),
      loud: first.map((n) => n.velocity),
      pitch: first.map((n) => n.pitch),
      text: first.map((n) => n.label),
      hit: old?.hit ?? 0,
      held: false,
      last: old?.last ?? -1,
      now: old?.now ?? "",
      at: old?.at ?? [0, 1, 0],
    };
  });
  // Keep the casting steady while the same tracks play.
  const find = (id?: string) => parts.find((p) => p.id === id);
  if (cast === key) {
    slow = find(slow?.id);
    quick = find(quick?.id);
  } else {
    const long = (p: Part) =>
      p.on.length ? p.off.reduce((s, v, i) => s + v - p.on[i], 0) / p.on.length : 0;
    const pool = parts.slice(1);
    slow = pool.length ? pool.reduce((a, b) => (long(b) > long(a) ? b : a)) : undefined;
    const others = pool.filter((p) => p !== slow);
    quick = others.length > 1 ? others.reduce((a, b) => (b.on.length > a.on.length ? b : a)) : undefined;
  }
  cast = key;
  rest = parts.filter((p) => p !== slow && p !== quick);
}

let replay = false;
const struckNow: [Part, number][] = [];
/** A second creature in the same moment. It sees the same strikes, and nothing
 *  fades twice. */
export function again(live: () => void) {
  replay = true;
  try {
    live();
  } finally {
    replay = false;
  }
}
/** Follows the playhead. Calls back once for every note that begins. */
export function follow(dt: number, struck: (p: Part, note: number) => void) {
  if (replay) {
    for (const [p, k] of struckNow) struck(p, k);
    return;
  }
  struckNow.length = 0;
  read();
  const now = score.cycle(),
    { playing } = score;
  for (const p of parts) {
    p.hit *= Math.exp(-dt * 5.5);
    let k = -1;
    while (k + 1 < p.on.length && p.on[k + 1] <= now) k++;
    p.held = playing && k >= 0 && now < p.off[k];
    if (dt > 0 && playing && k >= 0 && Math.abs(p.on[k] - p.last) > 1e-4) {
      p.last = p.on[k];
      if (now - p.on[k] < 0.25) {
        p.hit = 0.55 + 0.45 * p.loud[k];
        p.now = p.text[k];
        struckNow.push([p, k]);
        struck(p, k);
      }
    }
  }
}

export function project(p: V, cam: Float32Array, zoom: number, w: number, h: number) {
  const c = cam,
    at = (i: number) => [c[i], c[i + 1], c[i + 2]] as V,
    d = add(p, at(0), -1);
  const z = Math.max(0.1, dot(d, at(9))),
    s = (Math.min(w, h) / 2) * (zoom / z);
  return [w / 2 + dot(d, at(3)) * s, h / 2 - dot(d, at(6)) * s];
}

/** Names each track beside the part of the animal it moves. */
export function label(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  bands: Float32Array,
  cam: Float32Array,
  zoom: number,
) {
  if (w < 460 || h < 300) return;
  const size = clamp(h / 62, 10, 15),
    row = size * 2.1,
    right = w - size * 3,
    top = Math.max(84, h * 0.13);
  c.save();
  c.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = size * 0.16 + "px";
  c.textBaseline = "middle";
  c.fillStyle = c.strokeStyle = "#fff";
  c.lineWidth = 1;
  // Fixed order from back to feet, so names never trade places.
  const rank = (p: Part) => (p === slow ? 0 : p === quick ? 1 : 2);
  const list = [...parts]
    .sort((a, b) => rank(a) - rank(b))
    .map((p) => ({ p, to: project(p.at, cam, zoom, w, h) }));
  const step = Math.max(row * 1.5, (h * 0.62) / Math.max(1, list.length));
  list.forEach(({ p, to }, i) => {
    const y = top + i * step,
      name = p.name.toUpperCase().slice(0, 14),
      wide = c.measureText(name).width,
      left = right - wide;
    c.globalAlpha = 0.5 + 0.5 * p.hit;
    c.fillText(name, left, y);
    c.globalAlpha = 0.32 + 0.4 * p.hit;
    const note = p.now.slice(0, 10).toUpperCase();
    c.fillText(note, right - c.measureText(note).width, y + size * 1.35);
    // Leader: level from the label, then one diagonal down to the limb.
    const from = left - size,
      drop = to[1] - y,
      bend = to[0] + Math.sign(from - to[0]) * Math.min(Math.abs(drop), Math.abs(from - to[0]) * 0.8);
    c.globalAlpha = 0.16 + 0.6 * p.hit;
    c.beginPath();
    c.moveTo(from, y);
    c.lineTo(bend, y);
    c.lineTo(to[0], to[1]);
    c.stroke();
    c.globalAlpha = 0.5 + 0.5 * p.hit;
    c.beginPath();
    c.arc(to[0], to[1], 2 + 3.2 * p.hit, 0, 7);
    c.fill();
    if (p.held) {
      c.beginPath();
      c.arc(from + size * 0.1, y, size * 0.2, 0, 7);
      c.fill();
    }
  });
  // Ten octaves as a stepped meter.
  const x = size * 3,
    base = h - size * 4.4,
    tick = size * 0.44;
  c.font = `400 ${size * 0.68}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = "0px";
  ["31", "63", "125", "250", "500", "1K", "2K", "4K", "8K"].forEach((text, i) => {
    let v = 0;
    for (let k = i * 24; k < i * 24 + 24; k++) v = Math.max(v, bands[k] ?? 0);
    const n = Math.round(v * 14),
      at = x + i * size * 2.3;
    for (let j = 0; j < n; j++) {
      c.globalAlpha = j === n - 1 ? 0.95 : 0.24;
      c.fillRect(at, base - j * tick, size * 1.5, 1.3);
    }
    c.globalAlpha = 0.42;
    c.fillText(text, at, base + size * 1.2);
  });
  c.globalAlpha = 0.6;
  c.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = size * 0.16 + "px";
  const count = "CYCLE " + String(Math.floor(score.cycle()) + 1).padStart(3, "0");
  c.fillText(count, right - c.measureText(count).width, h - size * 3.3);
  c.restore();
}
