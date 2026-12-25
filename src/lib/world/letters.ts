// Words as solid letters. A letter is drawn once with the fonts of the app, its
// outline is followed, and the outline is given depth and soft edges.
import type { Mesh } from "./meshes";
import { unit, type Vec } from "./maths";

type Point = [number, number];
const CAP = 200,
  ROOM = 60,
  /** Half as deep as this, where a capital letter is two high. */
  DEEP = 0.26;
export const faces: Record<string, string> = {
  wide: `760 expanded PXpx "Anybody Variable", system-ui, sans-serif`,
  mono: `700 PXpx "Spline Sans Mono Variable", ui-monospace, monospace`,
  serif: `700 PXpx Georgia, "Times New Roman", serif`,
};
/** Follow the edge of what is painted. Filled is on the left, so holes go the other way round. */
export function outlines(alpha: (x: number, y: number) => number, w: number, h: number): Point[][] {
  const next = new Map<number, number>(),
    [T, R, B, L] = [0, 1, 2, 3],
    ways: Record<number, number[]> = { 1: [L, T], 2: [T, R], 4: [R, B], 8: [B, L], 3: [L, R], 6: [T, B], 12: [R, L], 9: [B, T], 14: [T, L], 13: [R, T], 11: [B, R], 7: [L, B], 5: [L, T, R, B], 10: [T, R, B, L] };
  const edge = (x: number, y: number, side: number) => (side === T ? (y * w + x) * 2 : side === B ? ((y + 1) * w + x) * 2 : side === L ? (y * w + x) * 2 + 1 : (y * w + x + 1) * 2 + 1);
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const k = (alpha(x, y) > 0.5 ? 1 : 0) | (alpha(x + 1, y) > 0.5 ? 2 : 0) | (alpha(x + 1, y + 1) > 0.5 ? 4 : 0) | (alpha(x, y + 1) > 0.5 ? 8 : 0),
        way = ways[k];
      if (way) for (let i = 0; i < way.length; i += 2) next.set(edge(x, y, way[i]), edge(x, y, way[i + 1]));
    }
  const at = (e: number): Point => {
    const c = e >> 1,
      x = c % w,
      y = Math.floor(c / w),
      a = alpha(x, y),
      b = e & 1 ? alpha(x, y + 1) : alpha(x + 1, y),
      t = Math.abs(b - a) < 1e-6 ? 0.5 : (0.5 - a) / (b - a);
    return e & 1 ? [x, y + t] : [x + t, y];
  };
  const loops: Point[][] = [];
  while (next.size) {
    const first = next.keys().next().value!,
      loop: Point[] = [];
    for (let e: number | undefined = first; e !== undefined && next.has(e); ) {
      loop.push(at(e));
      const to: number = next.get(e)!;
      next.delete(e);
      e = to;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
/** Fewer points, where the line is straight anyway. */
function plainer(loop: Point[], off: number): Point[] {
  // It is opened where it is widest, so that a real corner is kept.
  const far = (a: Point) => loop.reduce((m, p, i) => (Math.hypot(p[0] - a[0], p[1] - a[1]) > Math.hypot(loop[m][0] - a[0], loop[m][1] - a[1]) ? i : m), 0),
    i = far(loop[0]),
    round = [...loop.slice(i), ...loop.slice(0, i)],
    j = round.reduce((m, p, k) => (Math.hypot(p[0] - round[0][0], p[1] - round[0][1]) > Math.hypot(round[m][0] - round[0][0], round[m][1] - round[0][1]) ? k : m), 0);
  const cut = (a: number, b: number): Point[] => {
    const [p, q] = [round[a], round[b % round.length]],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let most = 0,
      at = a;
    for (let k = a + 1; k < b; k++) {
      const d = Math.abs((round[k][0] - p[0]) * (q[1] - p[1]) - (round[k][1] - p[1]) * (q[0] - p[0])) / l;
      if (d > most) (most = d), (at = k);
    }
    return most > off ? [...cut(a, at), ...cut(at, b)] : [p];
  };
  return [...cut(0, j), ...cut(j, round.length)];
}
/** Paint is never quite sharp in a corner. Two long lines are drawn on until they meet. */
function crisp(l: Point[]): Point[] {
  const out: Point[] = [],
    n = l.length,
    far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (n < 5) return l;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [l[(i + n - 1) % n], l[i], l[(i + 1) % n], l[(i + 2) % n]];
    if (far(b, c) < 3 && far(a, b) > 7 && far(c, d) > 7) {
      const [u, v] = [[b[0] - a[0], b[1] - a[1]], [d[0] - c[0], d[1] - c[1]]],
        k = u[0] * v[1] - u[1] * v[0];
      if (Math.abs(k) > 0.4 * far(a, b) * far(c, d)) {
        const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / k;
        out.push([a[0] + u[0] * t, a[1] + u[1] * t]);
        if (i === n - 1) out.shift();
        i++;
        continue;
      }
    }
    out.push(b);
  }
  return out;
}
const area = (l: Point[]) => l.reduce((s, p, i) => s + p[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * p[1], 0) / 2;
const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function within(l: Point[], [x, y]: Point) {
  let odd = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd;
  return odd;
}
/** Triangles that fill an outline with holes in it. */
export function filled(outer: Point[], holes: Point[][]): Point[] {
  let ring = [...outer];
  const cross = (a: Point, b: Point, c: Point, d: Point) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  // Every hole is joined to the outside with a cut that crosses nothing.
  const left = holes.map((h) => ({ h, x: Math.max(...h.map((p) => p[0])) })).sort((a, b) => b.x - a.x);
  for (const { h } of left) {
    const walls = [ring, ...left.map((l) => l.h)];
    let best: { i: number; k: number; d: number } | undefined;
    for (let k = 0; k < h.length; k++)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], h[k]],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (best && d >= best.d) continue;
        // It has to leave the corner on the inside.
        const [p, n] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]],
          inside = side(p, a, n) >= 0 ? side(a, b, p) >= 0 && side(a, n, b) >= 0 : !(side(a, b, n) >= 0 && side(a, p, b) >= 0);
        if (!inside || walls.some((w) => w.some((q, m) => cross(a, b, q, w[(m + 1) % w.length])))) continue;
        best = { i, k, d };
      }
    if (best) ring = [...ring.slice(0, best.i + 1), ...h.slice(best.k), ...h.slice(0, best.k + 1), ...ring.slice(best.i)];
  }
  const out: Point[] = [],
    ids = ring.map((_, i) => i);
  let stuck = 0;
  for (let i = 0; ids.length > 3; ) {
    const n = ids.length,
      [a, b, c] = [ring[ids[(i + n - 1) % n]], ring[ids[i % n]], ring[ids[(i + 1) % n]]],
      s = side(a, b, c);
    const free = s > 1e-9 && !ids.some((k) => {
      const p = ring[k];
      return p !== a && p !== b && p !== c && !(p[0] === a[0] && p[1] === a[1]) && !(p[0] === b[0] && p[1] === b[1]) && !(p[0] === c[0] && p[1] === c[1]) && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0;
    });
    // A corner without any surface is simply left out.
    if (free || Math.abs(s) <= 1e-9 || stuck > n) {
      if (free || stuck > n) out.push(a, b, c);
      ids.splice(i % n, 1);
      stuck = 0;
      i = i % n ? (i % n) - 1 : 0;
    } else (i = (i + 1) % n), stuck++;
  }
  if (ids.length === 3) out.push(ring[ids[0]], ring[ids[1]], ring[ids[2]]);
  return out;
}
export type Glyph = { data: Float32Array; low: Point; high: Point };
/** Give outlines depth. They are in units where up is up, and filled is on the left. */
export function solid(lines: Point[][], soft: number): Glyph {
  // The same point twice would be an edge that faces nowhere.
  const loops = lines.map((l) => l.filter((p, i) => Math.hypot(p[0] - l[(i + 1) % l.length][0], p[1] - l[(i + 1) % l.length][1]) > 1e-5)).filter((l) => l.length > 2);
  const out: number[] = [],
    low: Point = [Infinity, Infinity],
    high: Point = [-Infinity, -Infinity];
  for (const l of loops) for (const p of l) for (const k of [0, 1]) (low[k] = Math.min(low[k], p[k])), (high[k] = Math.max(high[k], p[k]));
  const put = (p: Point, z: number, n: Vec) => out.push(p[0], p[1], z, ...n, p[0], p[1]);
  const shaped = loops.map((l) => {
    const n = l.length,
      ways = l.map((p, i): Point => {
        const q = l[(i + 1) % n],
          d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return [(q[1] - p[1]) / d, -(q[0] - p[0]) / d];
      });
    return l.map((p, i) => {
      const [a, b] = [ways[(i + n - 1) % n], ways[i]],
        k = a[0] * b[0] + a[1] * b[1],
        m = Math.min(1.6, 1 / Math.max(0.2, 1 + k)),
        mid = [(a[0] + b[0]) * m, (a[1] + b[1]) * m];
      const even = unit([a[0] + b[0], a[1] + b[1], 0]);
      return { at: (s: number): Point => [p[0] + mid[0] * s, p[1] + mid[1] * s], before: k > 0.75 ? even : ([a[0], a[1], 0] as Vec), after: k > 0.75 ? even : ([b[0], b[1], 0] as Vec) };
    });
  });
  // From the front, round the edge, straight back and round the other edge.
  const steps = [0, 1, 2, 3].map((i) => (i / 3) * (Math.PI / 2)),
    rows = [...steps.map((a) => ({ s: soft * Math.sin(a), z: DEEP - soft * (1 - Math.cos(a)), out: Math.sin(a), up: Math.cos(a) })), ...steps.map((a) => ({ s: soft * Math.cos(a), z: -DEEP + soft * (1 - Math.sin(a)), out: Math.cos(a), up: -Math.sin(a) }))];
  for (const l of shaped)
    l.forEach((p, i) => {
      const q = l[(i + 1) % l.length];
      for (let r = 0; r < rows.length - 1; r++) {
        const [a, b] = [rows[r], rows[r + 1]],
          way = (n: Vec, w: (typeof rows)[0]): Vec => [n[0] * w.out, n[1] * w.out, w.up];
        put(p.at(a.s), a.z, way(p.after, a)), put(p.at(b.s), b.z, way(p.after, b)), put(q.at(b.s), b.z, way(q.before, b));
        put(p.at(a.s), a.z, way(p.after, a)), put(q.at(b.s), b.z, way(q.before, b)), put(q.at(a.s), a.z, way(q.before, a));
      }
    });
  // The edge is rounded outwards, so that the front is always the outline itself.
  for (const k of [0, 1]) (low[k] -= soft), (high[k] += soft);
  const inner = loops,
    holes = inner.filter((_, i) => area(loops[i]) < 0);
  inner.forEach((l, i) => {
    if (area(loops[i]) <= 0) return;
    const mine = holes.filter((h) => within(l, h[0]) && !inner.some((o, k) => k !== i && area(loops[k]) > 0 && within(l, o[0]) && within(o, h[0]))),
      flat = filled(l, mine);
    for (const p of flat) put(p, DEEP, [0, 0, 1]);
    for (let t = 0; t < flat.length; t += 3) for (const k of [0, 2, 1]) put(flat[t + k], -DEEP, [0, 0, -1]);
  });
  return { data: new Float32Array(out), low, high };
}

export type Word = { whole: Mesh; letters: { mesh: Mesh; at: Vec }[]; half: Vec };
const glyphs = new Map<string, Glyph & { wide: number }>(),
  words = new Map<string, Word>();
let pen: CanvasRenderingContext2D | undefined,
  turn = 0;
if (typeof document !== "undefined") {
  for (const f of Object.values(faces)) document.fonts?.load(f.replace("PX", "20"), "A").catch(() => {});
  // A letter drawn before its font has come is drawn again.
  document.fonts?.addEventListener?.("loadingdone", () => (turn++, glyphs.clear(), words.clear()));
}
export const fontTurn = () => turn;
function glyph(letter: string, font: string) {
  const key = font + letter,
    had = glyphs.get(key);
  if (had) return had;
  pen ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const px = CAP * 1.4,
    face = faces[font].replace("PX", String(px));
  pen.font = face;
  const cap = pen.measureText("H").actualBoundingBoxAscent || CAP,
    m = pen.measureText(letter),
    w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + ROOM * 2,
    h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + ROOM * 2,
    [x0, y0] = [ROOM + Math.ceil(m.actualBoundingBoxLeft), ROOM + Math.ceil(m.actualBoundingBoxAscent)];
  [pen.canvas.width, pen.canvas.height] = [w, h];
  pen.font = face;
  pen.fillStyle = "#fff";
  pen.fillText(letter, x0, y0);
  const { data } = pen.getImageData(0, 0, w, h),
    k = 2 / cap,
    loops = outlines((x, y) => data[(y * w + x) * 4 + 3] / 255, w, h)
      .map((l) => crisp(plainer(l, 0.3)))
      .filter((l) => l.length > 2)
      .map((l) => l.map(([x, y]): Point => [(x - x0) * k, (y0 - y) * k - 1]));
  const made = { ...solid(loops, font === "serif" ? 0.03 : 0.05), wide: m.width * k };
  if (glyphs.size > 300) glyphs.clear();
  glyphs.set(key, made);
  return made;
}
/** A word that is two units high, with its middle in the middle. */
export function wordOf(text: string, font: string, apart: number): Word {
  const key = [turn, font, apart.toFixed(2), text].join("|"),
    had = words.get(key);
  if (had) return had;
  const list: { g: Glyph; x: number }[] = [];
  let x = 0;
  for (const c of text) {
    const g = glyph(c, font);
    if (g.data.length) list.push({ g, x });
    x += g.wide + apart * 2;
  }
  const from = list.length ? list[0].x + list[0].g.low[0] : 0,
    end = list.length ? list.at(-1)!.x + list.at(-1)!.g.high[0] : 1,
    mid = (from + end) / 2,
    wide = Math.max(0.1, end - from);
  const letters = list.map(({ g, x }) => {
    const c: Vec = [(g.low[0] + g.high[0]) / 2, (g.low[1] + g.high[1]) / 2, 0],
      data = g.data.slice();
    for (let i = 0; i < data.length; i += 8) {
      // A picture goes across the whole word, and not once for every letter.
      data[i + 6] = (data[i] + x - from) / wide;
      data[i + 7] = (data[i + 1] + 1) / 2;
      data[i] -= c[0];
      data[i + 1] -= c[1];
    }
    return { at: [c[0] + x - mid, c[1], 0] as Vec, mesh: { data, count: data.length / 8, half: [(g.high[0] - g.low[0]) / 2, (g.high[1] - g.low[1]) / 2, DEEP] as Vec } };
  });
  const all = new Float32Array(letters.reduce((s, l) => s + l.mesh.data.length, 0));
  let o = 0;
  for (const l of letters) {
    all.set(l.mesh.data, o);
    for (let i = o; i < o + l.mesh.data.length; i += 8) for (let k = 0; k < 3; k++) all[i + k] += l.at[k];
    o += l.mesh.data.length;
  }
  const word: Word = { whole: { data: all, count: all.length / 8 }, letters, half: [wide / 2, 1, DEEP] };
  if (words.size > 24) words.delete(words.keys().next().value!);
  words.set(key, word);
  return word;
}
