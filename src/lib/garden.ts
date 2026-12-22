// Fixed recursion depth and strand counts keep work independent of session length.
type Pen = CanvasRenderingContext2D;
let last = -1,
  growth = 0;
const energy = new Float32Array(24);
export function garden(
  mode: "Coral" | "Medusa",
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
  if (mode === "Coral") {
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
      const bend = 0.09 * Math.sin(seed + growth * 2) + 0.36 + 0.17 * v;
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
        c.lineWidth = 0.8;
        c.beginPath();
        for (let k = 0; k <= 36; k++) {
          const t = k / 36;
          c.lineTo(
            x +
              radius *
                (u * (1 - 0.45 * t) +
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
