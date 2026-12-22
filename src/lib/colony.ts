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

// Fixed offsets within a flowing spine. Two populations curl around the
// same spine and separate in waves, without pairwise neighbour searches.
const swarm = Array.from({ length: 1536 }, (_, i) => {
  const phase = i * 2.39996323;
  const radius = Math.pow((i * 0.754877666) % 1, 1.3);
  return {
    along: (i * 0.618033989) % 1,
    side: i % 2 ? 1 : -1,
    lateral: Math.cos(phase) * radius,
    depth: Math.sin(phase) * radius,
    band: i % 24,
  };
});

export function flock(
  c: Pen,
  w: number,
  h: number,
  e: Float32Array,
  t: number,
) {
  const bass = (e[1] + e[3] + e[5]) / 3;
  const air = (e[14] + e[17] + e[20]) / 3;
  const size = Math.min(w, h);
  const scale = Math.min(2.6, Math.max(0.7, Math.sqrt(size / 240)));
  const split = (0.5 + 0.5 * Math.sin(t * 1.7)) * (0.13 + 0.13 * bass);
  const cx = w * (0.5 + 0.08 * Math.sin(t * 0.92));
  const cy = h * (0.5 + 0.05 * Math.cos(t * 1.25));
  c.globalCompositeOperation = "lighter";
  // Batch by brightness so density builds where the streams overlap.
  for (let layer = 0; layer < 8; layer++) {
    c.beginPath();
    c.globalAlpha = 0.18 + layer * 0.071;
    for (let i = layer * 192; i < (layer + 1) * 192; i++) {
      const p = swarm[i],
        v = e[p.band];
      const u = p.along - 0.5;
      const bend = 6.4 * u - 2.1 * t;
      const twist = 8 * u + t * 1.36 + p.depth * 0.9;
      const envelope = 0.24 + 0.76 * Math.cos(u * Math.PI);
      const width =
        envelope * (0.088 + 0.079 * v + 0.046 * Math.cos(bend * 1.8));
      const orbit = twist + p.side * Math.PI * 0.5;
      const cross = envelope * split;
      const x =
        cx +
        w * (u * (0.65 + 0.08 * Math.cos(t)) + 0.064 * Math.sin(bend + 1.4)) +
        size * (cross * 0.44 * Math.cos(orbit) + width * p.depth);
      const y =
        cy +
        h * 0.14 * Math.sin(bend) +
        size *
          (cross * Math.sin(orbit) +
            width * (p.lateral * Math.cos(twist) + p.depth * Math.sin(twist)) +
            0.013 * Math.sin(i + 5 * t));
      const r = scale * (0.47 + layer * 0.072 + v * 0.49 + air * 0.15);
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, tau);
    }
    c.fill();
  }
}
