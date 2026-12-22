import { hyphae, nautilus, flock } from "./colony";
// Fixed recursion depth and strand counts keep work independent of session length.
type Pen = CanvasRenderingContext2D;
let last = -1,
  growth = 0;
const energy = new Float32Array(24);
export function garden(
  mode:
    | "Coral"
    | "Medusa"
    | "Fern"
    | "Bloom"
    | "Spores"
    | "Hyphae"
    | "Nautilus"
    | "Flock",
  c: Pen,
  w: number,
  h: number,
  f: Float32Array,
  time: number,
) {
  const dt = Math.max(0, Math.min(0.12, time - last));
  last = time;
  let level = 0;
  for (let i = 0; i < 24; i++) {
    let sum = 0;
    for (let k = 0; k < 9; k++) sum += f[i * 9 + k];
    energy[i] += (sum / 9 - energy[i]) * (1 - Math.exp(-dt * 7));
    level += energy[i] / 24;
  }
  growth += dt * level;
  c.lineCap = "round";
  if (mode === "Hyphae") return hyphae(c, w, h, energy, growth);
  if (mode === "Nautilus") return nautilus(c, w, h, energy, growth);
  if (mode === "Flock") return flock(c, w, h, energy, growth);
  if (mode === "Fern") {
    // Each frond unfurls from base to tip along a bending stem.
    const count = Math.min(9, Math.ceil((w / h) * 2));
    for (let i = 0; i < count; i++) {
      const phase = growth * 1.6 + i * 2.4;
      const length = h * (0.55 + 0.21 * Math.sin(phase) + 0.17 * energy[i]);
      const bend = Math.sin(phase * 0.7) * 0.32;
      c.save();
      c.translate((w * (i + 0.5)) / count, h);
      c.globalAlpha = 0.75;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(0, -length * 0.5, length * bend, -length);
      c.stroke();
      for (let j = 1; j < 25; j++) {
        const u = j / 25;
        const v = energy[(j + i) % 24];
        const reach =
          Math.sin(u * Math.PI) *
          length *
          (0.09 + 0.13 * v) *
          (0.88 + 0.21 * Math.sin(j * 73 + i * 32));
        const x = length * bend * u * u,
          y = -length * u;
        for (const side of [-1, 1]) {
          c.globalAlpha = 0.23 + 0.7 * v;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(
            x + side * reach * 0.7,
            y,
            x + side * reach,
            y - reach * 0.65,
          );
          c.quadraticCurveTo(x + side * reach * 0.5, y - reach * 0.27, x, y);
          c.stroke();
        }
      }
      c.restore();
    }
  } else if (mode === "Bloom") {
    c.translate(w / 2, h / 2);
    const size = Math.min(w, h) * 0.47;
    // Golden-angle spacing, with younger petals opening at the core.
    for (let i = 88; i >= 0; i--) {
      const v = energy[i % 24],
        u = (i + 1) / 89;
      const len =
        size *
        Math.sqrt(u) *
        (0.58 + 0.32 * v + 0.1 * Math.sin(growth * 3 + u * 5));
      const width = len * (0.12 + 0.18 * v + 0.055 * Math.sin(i * 19));
      c.save();
      c.rotate(
        i * 2.399963 +
          0.095 * Math.sin(i * 37) +
          growth * 0.36 +
          u * 0.36 * Math.sin(growth),
      );
      c.globalAlpha = 0.16 + 0.55 * v;
      c.beginPath();
      c.moveTo(0, len * 0.26);
      c.bezierCurveTo(-width, len * 0.6, -width, len * 0.76, 0, len);
      c.bezierCurveTo(width, len * 0.88, width, len * 0.63, 0, len * 0.26);
      c.stroke();
      c.beginPath();
      c.arc(0, len, 1 + v, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  } else if (mode === "Spores") {
    // Recycle a fixed set of seeds. Each silk trail follows its seed's path.
    for (let i = 0; i < 78; i++) {
      const v = energy[i % 24];
      const age = (i * 0.618034 + growth * (0.19 + 0.03 * (i % 5))) % 1;
      const x = w * ((i * 0.75487766) % 1);
      const drift = (t: number) =>
        x + h * (0.095 + 0.035 * Math.sin(i * 7)) * Math.sin(t * 7 + i);
      const y = h * (1 - age);
      c.globalAlpha = Math.sin(age * Math.PI) * (0.28 + 0.7 * v);
      c.beginPath();
      c.moveTo(drift(age), y);
      for (let k = 1; k <= 10; k++) {
        const t = age - k * (0.005 + 0.012 * v);
        c.lineTo(drift(t), h * (1 - t));
      }
      c.stroke();
      c.beginPath();
      c.arc(drift(age), y, 1 + v * 3, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha *= 0.15;
      c.beginPath();
      c.arc(drift(age), y, 3 + v * 7, 0, Math.PI * 2);
      c.fill();
    }
  } else if (mode === "Coral") {
    function twig(
      x: number,
      y: number,
      a: number,
      length: number,
      depth: number,
      seed: number,
      age: number,
    ) {
      const v = energy[seed % 24];
      const size = length * Math.min(1, age);
      const endX = x + size * Math.sin(a),
        endY = y - size * Math.cos(a);
      c.globalAlpha = 0.35 + 0.6 * v;
      c.lineWidth = 0.65 + depth * 0.23;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(
        x + size * Math.sin(a - 0.21) * 0.5,
        y - size * Math.cos(a - 0.21) * 0.5,
        endX,
        endY,
      );
      c.stroke();
      if (depth === 0 || age <= 1) {
        c.beginPath();
        c.arc(endX, endY, 0.7 + v * 2.1, 0, Math.PI * 2);
        c.fill();
        return;
      }
      const bend =
        0.14 * Math.sin(seed * 17) +
        0.09 * Math.sin(seed + growth * 2) +
        0.36 +
        0.17 * v;
      twig(endX, endY, a - bend, length * 0.8, depth - 1, seed * 2, age - 1);
      twig(
        endX,
        endY,
        a + bend,
        length * 0.76,
        depth - 1,
        seed * 2 + 1,
        age - 1,
      );
    }
    const count = Math.min(7, Math.max(3, Math.round((w / h) * 1.6)));
    for (let i = 0; i < count; i++) {
      const age = 2 + 5 * (0.5 + 0.5 * Math.sin(growth * 1.4 + i * 4));
      twig(
        (w * (i + 0.5)) / count,
        h,
        -0.14 + 0.26 * energy[i],
        h * (0.18 + 0.08 * energy[i]),
        5,
        i + 1,
        age,
      );
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const x = w * (0.5 + (j - 1) * 0.29 + 0.045 * Math.sin(growth + j));
      const y = h * (0.34 + 0.1 * Math.sin(growth * 1.7 + j * 3));
      const radius =
        Math.min(w * 0.12, h * (j === 1 ? 0.2 : 0.13)) *
        (0.8 + 0.28 * energy[j]);
      for (let i = 0; i < 17; i++) {
        const u = (i - 8) / 8,
          v = energy[(i + j * 3) % 24];
        c.globalAlpha = 0.16 + 0.64 * v;
        c.lineWidth = 0.85 + 0.39 * Math.sin(i * 17 + j);
        c.beginPath();
        for (let k = 0; k <= 36; k++) {
          const t = k / 36;
          c.lineTo(
            x +
              radius *
                (u * (1 - 0.45 * t) +
                  t * 0.034 * Math.sin(i * 23 + k * 1.7) +
                  t * 0.5 * Math.sin(7 * t - growth * 4 + u * 2)),
            y + radius * t * (2 + v + Math.sin(i * 7) * 0.7),
          );
        }
        c.stroke();
        c.beginPath();
        c.ellipse(
          x,
          y,
          radius * (0.1 + 0.9 * Math.abs(u)),
          radius * (0.75 + 0.17 * v),
          0,
          Math.PI,
          2 * Math.PI,
        );
        c.stroke();
      }
    }
  }
}
