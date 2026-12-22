type Pen = CanvasRenderingContext2D;

// A delayed channel turns a mono sine into a loop. Retain geometry,
// not full-resolution canvas copies, for the phosphor decay.
const traces: Path2D[] = [];
const ages: number[] = [];
export function vector(
  c: Pen,
  w: number,
  h: number,
  l: Float32Array,
  r: Float32Array,
  rate: number,
  t: number,
) {
  const lag = Math.min(900, Math.round(rate * 0.003));
  if (t !== ages[0]) {
    const path = new Path2D();
    for (let i = 1024; i < 2048; i += 2)
      path.lineTo(Math.tanh(l[i] * 3), -Math.tanh(r[i - lag] * 3));
    traces.unshift(path);
    ages.unshift(t);
    if (traces.length > 7) {
      traces.pop();
      ages.pop();
    }
  }
  const size = Math.min(w, h) * 0.47;
  c.translate(w / 2, h / 2);
  c.scale(size, size);
  c.lineJoin = "round";
  for (let i = traces.length - 1; i >= 0; i--) {
    const age = t - ages[i];
    if (age < 0 || age > 0.35) continue;
    c.globalAlpha = 0.85 * Math.exp(-age * 12);
    c.lineWidth = 1.2 / size;
    c.stroke(traces[i]);
  }
  c.lineWidth = 5 / size;
  c.globalAlpha = 0.14;
  c.stroke(traces[0]);
}

export function lights(
  mode: string,
  c: Pen,
  w: number,
  h: number,
  frames: Float32Array[],
) {
  const f = frames[0];
  if (mode === "Prism") {
    // Mirror a slice of the spectrum into twelve facets.
    const radius = Math.min(w, h) * 0.47;
    c.translate(w / 2, h / 2);
    for (let j = 0; j < Math.min(16, frames.length); j += 3) {
      c.beginPath();
      c.globalAlpha = 0.92 - j * 0.05;
      for (let k = 0; k < 12; k++)
        for (let i = 0; i < 32; i++) {
          const a = ((k + i / 32) * Math.PI) / 6;
          const v = frames[j][Math.round(((k % 2 ? 32 - i : i) * 223) / 32)];
          const d = radius * (0.12 + v * 0.88) * (1 - j * 0.035);
          c.lineTo(d * Math.cos(a), d * Math.sin(a));
        }
      c.closePath();
      c.stroke();
    }
  } else if (mode === "Loom") {
    for (let j = 0; j < Math.min(24, frames.length); j += 2) {
      c.globalAlpha = 0.88 - j * 0.032;
      c.beginPath();
      for (let i = 0; i < f.length; i++) {
        const u = i / (f.length - 1);
        c.lineTo(
          w * u,
          h * (0.5 + 0.46 * frames[j][i] * Math.sin(u * 10 + j * 0.24)),
        );
      }
      c.stroke();
    }
  } else {
    // Segmented peak-hold display, grouped by log frequency.
    const n = Math.min(56, Math.max(1, Math.floor(w / 9))),
      dx = w / n,
      dy = h / 24;
    for (let i = 0; i < n; i++) {
      let level = 0,
        peak = 0;
      for (
        let k = Math.floor((i * f.length) / n);
        k < Math.floor(((i + 1) * f.length) / n);
        k++
      ) {
        level = Math.max(level, f[k]);
        for (let j = 0; j < Math.min(10, frames.length); j++)
          peak = Math.max(peak, frames[j][k] - j * 0.025);
      }
      for (let y = 0; y < Math.round(level * 23); y++) {
        c.globalAlpha = 0.26 + 0.03 * y;
        c.fillRect(i * dx, h - (y + 1) * dy, dx * 0.78, dy * 0.74);
      }
      c.globalAlpha = 1;
      if (peak > 0)
        c.fillRect(
          i * dx,
          h - (1 + Math.round(peak * 23)) * dy,
          dx * 0.78,
          dy * 0.55,
        );
    }
  }
}
