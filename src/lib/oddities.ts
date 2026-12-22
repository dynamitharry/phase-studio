type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
function mean(f: Float32Array, a: number, b: number) {
  let sum = 0;
  for (let i = a; i < b; i++) sum += f[i];
  return sum / (b - a);
}

export function receipt(c: Pen, w: number, h: number, frames: Float32Array[]) {
  // Each line is a saved spectrum, newest at the printer slot.
  const scale = Math.min(w / 280, Math.max(1, h / 240));
  c.translate(w / 2, 0);
  c.scale(scale, scale);
  const height = h / scale;
  c.fillStyle = "#ede9d9";
  c.fillRect(-119, 0, 238, height);
  c.fillStyle = "#2a2824";
  c.font = "bold 10px monospace";
  c.fillText("PHASE  /  AUDIO RECEIPT", -105, 16);
  c.fillText("L  M  H", -105, 33);
  c.fillText("30 Hz        15 kHz", -10, 33);
  c.fillRect(-105, 21, 210, 1);
  c.font = "10px monospace";
  for (let j = 0; j < frames.length; j++) {
    const y = 40 + 12 * j;
    if (y >= height - 7) break;
    const f = frames[j];
    const pct = (a: number, b: number) =>
      String(Math.round(mean(f, a, b) * 99)).padStart(2, "0");
    c.fillText(
      pct(0, 48) + " " + pct(48, 136) + " " + pct(136, 224),
      -105,
      y + 8,
    );
    for (let i = 0; i < 56; i++) {
      const n = Math.round(mean(f, i * 4, i * 4 + 4) * 9);
      if (n) c.fillRect(-10 + i * 2, y + 9 - n, 1.6, n);
    }
    for (const x of [-113, 113]) c.fillRect(x - 1, y + 3, 3, 3);
  }
  c.fillStyle = "#09090b";
  c.fillRect(-129, height - 7, 258, 7);
}

export function watch(
  c: Pen,
  w: number,
  h: number,
  f: Float32Array,
  ink: string,
) {
  const r = Math.min(w / 7, h * 0.21);
  const gaze = mean(f, 115, 205) - mean(f, 5, 50);
  for (let i = 0; i < 7; i++) {
    const v = mean(f, i * 32, i * 32 + 32);
    const size = r * (i % 2 ? 0.66 : 1);
    const open = 0.07 + 0.85 * v;
    c.save();
    c.translate(w / 2 + (i - 3) * r * 0.98, h * (i % 2 ? 0.25 : 0.63));
    c.beginPath();
    c.moveTo(-size, 0);
    for (const k of [1, -1])
      c.bezierCurveTo(
        -k * size * 0.4,
        -k * size * open,
        k * size * 0.4,
        -k * size * open,
        k * size,
        0,
      );
    c.fillStyle = "#eeeae1";
    c.fill();
    c.clip();
    const x = gaze * size * 0.57,
      y = (0.4 - v) * size * 0.3;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, y, size * 0.49, 0, tau);
    c.fill();
    c.fillStyle = "#09090b";
    c.beginPath();
    c.arc(x, y, size * (0.18 + 0.18 * v), 0, tau);
    c.fill();
    c.fillStyle = "white";
    c.beginPath();
    c.arc(x - size * 0.13, y - size * 0.13, size * 0.08, 0, tau);
    c.fill();
    c.restore();
  }
}

export function sonar(
  c: Pen,
  w: number,
  h: number,
  frames: Float32Array[],
  time: number,
) {
  const r = Math.min(w, h) * 0.46;
  c.translate(w / 2, h / 2);
  c.globalAlpha = 0.35;
  c.beginPath();
  for (let i = 1; i <= 5; i++) {
    c.moveTo((i * r) / 5, 0);
    c.arc(0, 0, (i * r) / 5, 0, tau);
  }
  for (let i = 0; i < 12; i++) {
    c.moveTo(0, 0);
    c.lineTo(r * Math.cos((i * tau) / 12), r * Math.sin((i * tau) / 12));
  }
  c.stroke();
  c.rotate(time * 2);
  c.globalAlpha = 1;
  c.fillRect(0, -0.7, r, 1.4);
  for (let j = 0; j < frames.length; j++) {
    const f = frames[j];
    c.globalAlpha = 0.9 * (1 - j / 36) ** 2;
    c.beginPath();
    for (let i = 0; i < 28; i++) {
      const v = mean(f, i * 8, i * 8 + 8);
      if (v < 0.25) continue;
      const x = (r * (i + 1)) / 29,
        d = 0.4 + v * v * r * 0.04;
      c.moveTo(x + d, 0);
      c.arc(x, 0, d, 0, tau);
    }
    c.fill();
    c.rotate(-tau / 36);
  }
}
