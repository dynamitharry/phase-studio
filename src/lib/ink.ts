// Each contour samples the master spectrum at a different depth in time.
const tau = Math.PI * 2;
const { sin, cos } = Math;
let phase = 0,
  previous = -1;
function level(frame: Float32Array, lo: number, hi: number) {
  let sum = 0;
  for (let i = lo; i < hi; i++) sum += frame[i] * frame[i];
  return Math.sqrt(sum / (hi - lo));
}
export function drawInk(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  frames: Float32Array[],
  time: number,
  color: string,
) {
  const energy = level(frames[0], 0, 224);
  const dt = Math.max(0, Math.min(0.1, time - previous));
  phase += dt * energy * 2.6;
  previous = time;
  const size = Math.min(w, h);
  const layers = h > 300 ? 50 : 30;
  const samples = h > 300 ? 224 : 128;
  c.translate(w * 0.5, h * 0.5);
  c.scale(Math.min(1.7, w / h), 1);
  const light = c.createRadialGradient(
    -size * 0.09,
    -size * 0.1,
    0,
    0,
    0,
    size * 0.47,
  );
  light.addColorStop(0, color + "08");
  light.addColorStop(0.52, color + "50");
  light.addColorStop(1, color + "da");
  c.fillStyle = light;
  c.strokeStyle = color;
  c.lineJoin = "round";
  c.lineWidth = h > 300 ? 0.8 : 0.55;
  for (let layer = layers - 1; layer >= 0; layer--) {
    const depth = layer / (layers - 1);
    const frame = frames[Math.round(depth * Math.min(15, frames.length - 1))];
    const bass = level(frame, 0, 56),
      mid = level(frame, 56, 152),
      high = level(frame, 152, 224);
    const drive = bass * 0.46 + mid * 0.39 + high * 0.15;
    if (drive < 0.002) continue;
    const t = phase - depth * 0.85;
    const radius =
      size * (0.145 + 0.165 * bass + 0.055 * mid) * (0.78 + 0.36 * depth);
    c.beginPath();
    for (let i = 0; i < samples; i++) {
      const a = (tau * i) / samples;
      const flow = sin(3 * a + t) * 0.55 + cos(2 * a - t * 0.63) * 0.45;
      const curl = a + flow * (0.36 + mid * 0.46) + depth * 0.55;
      const fold = sin(5 * curl - t * 1.3 + depth * 2.4);
      const ripple = cos(9 * curl + fold * 2 + t);
      const r =
        radius *
        (1 + flow * 0.29 + fold * (0.07 + 0.19 * mid) + high * 0.14 * ripple);
      const x = r * cos(a) + size * 0.045 * mid * sin(4 * curl + t);
      const y = r * sin(a) + size * 0.038 * mid * cos(3 * curl - t);
      c.lineTo(x, y);
    }
    c.closePath();
    c.globalAlpha = Math.min(1, drive * 5);
    const alpha = c.globalAlpha;
    c.globalAlpha = alpha * (0.028 + 0.045 * (1 - depth));
    c.fill();
    c.globalAlpha = alpha * (0.08 + 0.24 * (1 - depth) ** 3 + 0.06 * high);
    c.stroke();
  }
}
