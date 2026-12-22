type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const nodes = Array.from({ length: 42 }, () => ({ x: 0, y: 0 }));

export function hyphae(
  c: Pen,
  w: number,
  h: number,
  e: Float32Array,
  t: number,
) {
  // Seven staggered columns, with local links only.
  for (let i = 0; i < nodes.length; i++) {
    const p = nodes[i],
      v = e[i % 24];
    p.x = w * (((i % 7) + 0.5 + 0.32 * Math.sin(i * 9 + t)) / 7);
    p.y =
      h * ((Math.floor(i / 7) + 0.5 + 0.43 * Math.cos(t * 1.3 + i * 5)) / 6);
    c.globalAlpha = 0.35 + 0.6 * v;
    c.beginPath();
    c.arc(p.x, p.y, 1 + v * 2, 0, tau);
    c.fill();
    for (const offset of [1, 6, 7, 8]) {
      const j = i - offset;
      if (j < 0 || Math.abs((i % 7) - (j % 7)) > 1) continue;
      const q = nodes[j];
      const reach = Math.min(
        1,
        0.46 + 0.36 * Math.sin(i * 3 + j + t * 2) + v * 0.65,
      );
      c.globalAlpha = 0.2 + 0.6 * v;
      for (const side of [0, 1]) {
        c.beginPath();
        for (let k = 0; k <= 14; k++) {
          const u = side + ((1 - 2 * side) * reach * k) / 28;
          const twist =
            Math.sin(u * Math.PI) *
            (Math.sin(8 * u + i + t) + 0.22 * Math.sin(52 * u + j)) *
            h *
            0.04;
          c.lineTo(
            p.x + (q.x - p.x) * u + twist,
            p.y + (q.y - p.y) * u - twist,
          );
        }
        c.stroke();
      }
    }
  }
}

export function nautilus(
  c: Pen,
  w: number,
  h: number,
  e: Float32Array,
  t: number,
) {
  const size = Math.min(w, h) * 0.47;
  c.translate(w / 2, h / 2);
  c.rotate(t * 0.33);
  // Batch chambers sharing the same band into one stroke.
  for (let band = 0; band < 24; band++) {
    const v = e[band],
      bend = 0.15 + 0.22 * v;
    c.globalAlpha = 0.28 + 0.64 * v;
    c.beginPath();
    for (let i = band; i < 120; i += 24) {
      const a = (-i * tau) / 44,
        r = size * Math.exp(a * 0.17) * (1 + 0.036 * Math.sin(i * 25));
      if (r < 4) break;
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      c.moveTo(x, y);
      c.bezierCurveTo(
        0.92 * x + bend * y,
        0.92 * y - bend * x,
        0.47 * x + 0.22 * y,
        0.47 * y - 0.22 * x,
        0.344 * x,
        0.344 * y,
      );
      if (i < 44) {
        c.moveTo(x + 1, y);
        c.arc(x, y, 0.7 + v, 0, tau);
      }
    }
    c.stroke();
  }
}

export function flock(
  c: Pen,
  w: number,
  h: number,
  e: Float32Array,
  t: number,
) {
  // Sample a travelling bend with a different phase lag for each bird.
  const scale = Math.min(w, h) / 165;
  for (let i = 0; i < 168; i++) {
    const u = (i * 0.618034) % 1,
      v = e[i % 24],
      a = t * 2.1 - u * 6;
    const spread = Math.sin(i * 27) * Math.sin(Math.PI * u);
    const x =
      w *
      (0.5 + 0.14 * Math.sin(t) + 0.61 * (u - 0.5) + 0.055 * Math.cos(a + i));
    const y =
      h *
      (0.5 +
        0.19 * Math.sin(a) +
        spread * (0.1 + 0.13 * v) +
        0.05 * Math.cos(i));
    const wing = scale * (2 + v * 3),
      flap = wing * Math.sin(t * 16 + i);
    c.globalAlpha = 0.32 + 0.67 * v;
    c.lineWidth = scale * 0.36 + 0.6 + 0.32 * Math.sin(i * 31);
    c.beginPath();
    c.moveTo(x - wing, y - flap);
    c.quadraticCurveTo(x - wing * 0.3, y - flap, x, y);
    c.quadraticCurveTo(x + wing * 0.3, y - flap, x + wing, y - flap);
    c.stroke();
  }
}
