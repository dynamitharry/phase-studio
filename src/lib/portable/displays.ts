// The screens on a case that are not painted by a shader: how loud it has been,
// how strong each pitch is, and the notes that have been played.
type Pen = CanvasRenderingContext2D;
export type Heard = { loud: number[]; bands?: Float32Array; trail: { at: number; note: number; force: number }[]; now: number };
export function paintLoud(c: Pen, w: number, h: number, q: Heard) {
  const n = q.loud.length,
    mid = h / 2;
  c.beginPath();
  for (let i = 0; i < n; i++) c.lineTo((i * w) / (n - 1), mid - Math.max(0.6, q.loud[i] * mid * 0.86));
  for (let i = n - 1; i >= 0; i--) c.lineTo((i * w) / (n - 1), mid + Math.max(0.6, q.loud[i] * mid * 0.86));
  c.fill();
}
export function paintBands(c: Pen, w: number, h: number, q: Heard) {
  const many = Math.max(6, Math.min(32, Math.round(w / 9))),
    wide = (w - 12) / many,
    rows = Math.max(4, Math.round((h - 12) / 6)),
    tall = (h - 12) / rows;
  for (let i = 0; i < many; i++) {
    let v = 0;
    if (q.bands) for (let k = Math.floor((i * q.bands.length) / many); k < ((i + 1) * q.bands.length) / many; k++) v = Math.max(v, q.bands[k]);
    else v = (q.loud.at(-1) ?? 0) * (0.55 + 0.45 * Math.sin(i * 1.7 + q.now / 90));
    const lit = Math.round(v * rows);
    for (let r = 0; r < rows; r++) {
      c.globalAlpha = r < lit ? 1 : 0.1;
      c.fillRect(6 + i * wide, h - 6 - (r + 1) * tall, wide - 1.6, tall - 1.6);
    }
  }
  c.globalAlpha = 1;
}
/** How long a note takes from the right edge to the left. */
const LONG = 4200;
export function paintNotes(c: Pen, w: number, h: number, q: Heard) {
  c.globalAlpha = 0.12;
  for (let i = 1; i < 6; i++) c.fillRect(0, (i * h) / 6, w, 1);
  for (const n of q.trail) {
    const age = (q.now - n.at) / LONG;
    if (age > 1) continue;
    const x = w * (1 - age) - 9,
      y = h - 8 - ((Math.max(24, Math.min(96, n.note)) - 24) / 72) * (h - 16),
      size = 3 + 5 * n.force * (1 + 1.6 * Math.exp(-age * 26));
    c.globalAlpha = 0.25 + 0.75 * (1 - age);
    c.fillRect(x, y - size / 2, size + 5, size);
  }
  c.globalAlpha = 1;
}
