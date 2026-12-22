// Fixed-size curtains. Each column follows one band of the master spectrum.
// Earlier frames form the trailing layers, without another FFT or pixel loop.
export function aurora(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  frames: Float32Array[],
  time: number,
  ink: string,
) {
  const count = 112;
  c.globalCompositeOperation = "lighter";
  const colors = [ink, "#48cbb7", "#6478e8"];
  for (let j = 2; j >= 0; j--) {
    const frame = frames[Math.min(j * 4, frames.length - 1)];
    const color = colors[j];
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, color + "00");
    gradient.addColorStop(0.58, color + "94");
    gradient.addColorStop(1, color + "12");
    c.fillStyle = gradient;
    c.strokeStyle = color;
    const step = w / count;
    c.beginPath();
    let peak = 0;
    for (let i = 0; i <= count; i++) {
      const x = i / count;
      const a = frame[Math.min(2 * i, 223)],
        b = frame[Math.min(2 * i + 1, 223)];
      const v = (a + b) * 0.5;
      peak = Math.max(peak, v);
      const phase = time * 0.63 + j * 1.35;
      const y =
        h *
        (0.68 -
          0.09 * j +
          0.115 * Math.sin(6 * x + phase) +
          0.055 * Math.cos(13 * x - phase) -
          0.16 * v);
      const height = h * (0.12 + 0.55 * v);
      c.globalAlpha = v * 0.45;
      c.fillRect(i * step - step / 2, y - height, step + 0.35, height);
      c.globalAlpha = v * 0.8;
      c.fillRect(
        i * step,
        y - height * 0.63,
        Math.max(1, step * 0.09),
        height * 0.63,
      );
      c.lineTo(i * step, y);
    }
    c.globalAlpha = peak * 0.7;
    c.lineWidth = 1;
    c.stroke();
  }
}
