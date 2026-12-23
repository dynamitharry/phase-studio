import type { Patch } from "./rig";
// Lettering for the shader. Words become distance fields, so a letter can be
// extruded, swell and glow along its outline. Everything shares one sheet:
// words on the left, note names top right and the code below them.
export const SHEET = 2048,
  WORD = { w: 1024, h: 224 },
  NOTE = { w: 256, h: 160, x: 1024 },
  CODE = { w: 1024, h: 1408, x: 1024, y: 640, row: 32, cols: 60 };
export const ROWS = CODE.h / CODE.row;
const FACE = '"Helvetica Neue", Inter, "Segoe UI Black", "Arial Black", Arial, sans-serif',
  FAR = 1e10;
let pen: CanvasRenderingContext2D | undefined;
function paper(w: number, h: number) {
  pen ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  pen.canvas.width = w;
  pen.canvas.height = h;
  pen.fillStyle = "#fff";
  return pen;
}

/** Exact squared distances along one line (Felzenszwalb and Huttenlocher). */
function sweep(grid: Float32Array, at: number, step: number, n: number, f: Float32Array, v: Int32Array, z: Float32Array) {
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 0; q < n; q++) f[q] = grid[at + q * step];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    grid[at + q * step] = f[r] + (q - r) * (q - r);
  }
}
/** Signed distance in pixels, negative inside. */
function field(alpha: Uint8ClampedArray, w: number, h: number) {
  const size = w * h,
    outer = new Float32Array(size),
    inner = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const a = alpha[i * 4 + 3] / 255,
      d = 0.5 - a;
    outer[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, d) ** 2;
    inner[i] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, -d) ** 2;
  }
  const n = Math.max(w, h),
    f = new Float32Array(n),
    v = new Int32Array(n),
    z = new Float32Array(n + 1);
  for (const grid of [outer, inner]) {
    for (let x = 0; x < w; x++) sweep(grid, x, w, h, f, v, z);
    for (let y = 0; y < h; y++) sweep(grid, y * w, 1, w, f, v, z);
  }
  for (let i = 0; i < size; i++) outer[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);
  return outer;
}

export type Word = { half: number; cap: number; count: number };
/** Sets tight capitals in the middle of a cell. The second channel numbers the letters. */
export function set(text: string, x: number, y: number, w: number, h: number): { patch: Patch; word: Word } {
  const c = paper(w, h),
    letters = [...text],
    face = (px: number) => `900 ${px}px ${FACE}`;
  c.font = face(200);
  const ink = letters.map((l) => {
    const m = c.measureText(l);
    return l.trim() ? { from: -m.actualBoundingBoxLeft, wide: m.actualBoundingBoxRight + m.actualBoundingBoxLeft } : { from: 0, wide: 46 };
  });
  const cap = c.measureText("H").actualBoundingBoxAscent,
    gap = 13,
    total = ink.reduce((s, l) => s + l.wide + gap, -gap);
  const k = Math.min((w * 0.92) / total, (h * 0.67) / cap);
  c.font = face(200 * k);
  const starts: number[] = [];
  let at = (w - total * k) / 2;
  letters.forEach((l, i) => {
    starts.push(at - (gap * k) / 2);
    c.fillText(l, at - ink[i].from * k, (h + cap * k) / 2);
    at += (ink[i].wide + gap) * k;
  });
  const d = field(c.getImageData(0, 0, w, h).data, w, h),
    data = new Float32Array(w * h * 2);
  for (let px = 0; px < w; px++) {
    let n = 0;
    while (n + 1 < starts.length && starts[n + 1] <= px) n++;
    for (let py = 0; py < h; py++) {
      data[(py * w + px) * 2] = d[py * w + px];
      data[(py * w + px) * 2 + 1] = n;
    }
  }
  return { patch: { x, y, w, h, data }, word: { half: (total * k) / 2, cap: cap * k, count: letters.length } };
}

export type Line = { text: string; from: number };
/** The lines worth showing, with their position in the source. */
export function lines(code: string): Line[] {
  let from = 0;
  const all = code.split("\n").map((text) => {
    const line = { text: text.replace(/\t/g, "  "), from };
    from += text.length + 1;
    return line;
  });
  return all.filter((l) => l.text.trim() && !l.text.trim().startsWith("//")).slice(0, ROWS);
}
/** The code in rows of fixed width: coverage only. */
export function listing(rows: Line[]): Patch {
  const { w, h, row, cols } = CODE,
    c = paper(w, h),
    step = w / cols;
  c.font = `600 ${step / 0.602}px "SFMono-Regular", Consolas, "Liberation Mono", monospace`;
  c.textBaseline = "middle";
  rows.forEach((l, i) => [...l.text.slice(0, cols)].forEach((g, k) => c.fillText(g, k * step, (i + 0.5) * row)));
  const from = c.getImageData(0, 0, w, h).data,
    data = new Float32Array(w * h * 2);
  for (let i = 0; i < w * h; i++) data[i * 2] = from[i * 4 + 3] / 255;
  return { x: CODE.x, y: CODE.y, w, h, data };
}
