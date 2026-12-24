import { add, cross, unit, type V } from "./rig";
// A small sculptor's bench. Shapes are described by their distance to the
// surface, melted together, and then wrapped in triangles.
type Field = (x: number, y: number, z: number) => number;
/** Seven numbers for each point: position, part and normal. */
export type Mesh = { points: number[]; index: number[] };

const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const carve = (a: number, b: number, k: number) => -melt(-a, b, k);
const ball = (x: number, y: number, z: number, c: number[], r: number[]) => {
  const p = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]),
    q = Math.hypot((x - c[0]) / r[0] ** 2, (y - c[1]) / r[1] ** 2, (z - c[2]) / r[2] ** 2);
  return q ? (p * (p - 1)) / q : -r[0];
};
const bone = (x: number, y: number, z: number, a: number[], b: number[], ra: number, rb: number) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t;
};

/** Upper half of the head. The nose points along x and z is mirrored. */
const skull: Field = (x, y, s) => {
  const z = Math.abs(s);
  let d = ball(x, y, z, [0.34, 0.1, 0], [0.46, 0.27, 0.27]);
  d = melt(d, bone(x, y, z * 0.92, [0.5, 0.08, 0], [1.24, 0.05, 0], 0.2, 0.125), 0.16);
  d = melt(d, ball(x, y, z, [1.28, 0.11, 0.05], [0.15, 0.105, 0.115]), 0.08); // nose
  d = melt(d, bone(x, y, z, [0.24, 0.29, 0.19], [0.62, 0.32, 0.185], 0.055, 0.07), 0.07); // brow
  d = melt(d, bone(x, y, z, [0.62, 0.32, 0.185], [0.86, 0.2, 0.13], 0.07, 0.03), 0.07);
  d = melt(d, ball(x, y, z, [0.24, -0.02, 0.22], [0.24, 0.15, 0.1]), 0.1); // cheek
  d = melt(d, bone(x, y, z, [0.42, -0.07, 0.2], [0.9, -0.045, 0.165], 0.045, 0.04), 0.06); // lip
  d = melt(d, bone(x, y, z, [0.9, -0.045, 0.165], [1.32, -0.02, 0.09], 0.04, 0.045), 0.06);
  for (let i = 0; i < 5; i++) d = melt(d, ball(x, y, z, [0.78 + i * 0.105, 0.225 - i * 0.017, 0], [0.05, 0.05 - i * 0.004, 0.075]), 0.05); // ridge
  d = carve(d, ball(x, y, z, [0.62, 0.195, 0.235], [0.125, 0.075, 0.085]), 0.05); // eye socket
  d = carve(d, ball(x, y, z, [1.36, 0.145, 0.125], [0.06, 0.032, 0.045]), 0.035); // nostril
  d = carve(d, bone(x, y, z, [0.5, -0.03, 0.29], [1.05, 0.055, 0.21], 0.03, 0.012), 0.05); // crease
  const roof = Math.max(-0.09 - y, x - 9);
  return Math.max(-melt(-d, -roof, 0.03), -0.0 + d);
};
const jaw: Field = (x, y, s) => {
  const z = Math.abs(s);
  let d = bone(x, y, z * 0.8, [0.2, -0.16, 0], [0.7, -0.2, 0], 0.17, 0.13);
  d = melt(d, bone(x, y, z * 0.85, [0.7, -0.2, 0], [1.2, -0.17, 0], 0.12, 0.085), 0.08);
  d = melt(d, ball(x, y, z, [1.2, -0.21, 0], [0.12, 0.09, 0.09]), 0.06);
  d = melt(d, bone(x, y, z, [0.4, -0.14, 0.18], [1.18, -0.13, 0.085], 0.04, 0.035), 0.05);
  d = carve(d, bone(x, y, z, [0.45, -0.07, 0], [1.14, -0.075, 0], 0.095, 0.05), 0.04);
  return Math.max(d, y + 0.1);
};
const claw: Field = (x, y, z) => {
  let d = ball(x, y, z, [0, 0, 0], [0.24, 0.24, 0.15]);
  d = melt(d, bone(x, y, z, [0, 0, 0.02], [-0.32, -0.42, 0.12], 0.17, 0.1), 0.12);
  d = melt(d, bone(x, y, z, [-0.32, -0.42, 0.12], [0.08, -0.78, 0.15], 0.1, 0.062), 0.05);
  d = melt(d, ball(x, y, z, [-0.36, -0.44, 0.12], [0.1, 0.07, 0.06]), 0.05);
  d = melt(d, ball(x, y, z, [0.14, -0.83, 0.15], [0.11, 0.07, 0.1]), 0.07);
  for (const [a, b] of toes) d = melt(melt(d, bone(x, y, z, [0.14, -0.84, 0.15], a, 0.05, 0.042), 0.04), bone(x, y, z, a, b, 0.042, 0.03), 0.025);
  return d;
};
const toes: [V, V][] = [
  [[0.36, -0.8, 0.0], [0.47, -0.93, -0.04]],
  [[0.41, -0.78, 0.12], [0.54, -0.92, 0.12]],
  [[0.38, -0.8, 0.25], [0.5, -0.93, 0.29]],
  [[-0.04, -0.93, 0.14], [-0.13, -1.0, 0.13]],
];

/** Wraps a field in quads, a few rows at a time so the music never waits. */
function* wrap(f: Field, from: V, to: V, cell: number, part: number, out: Mesh, scale: number, mirror: boolean) {
  const n = [0, 1, 2].map((i) => Math.ceil((to[i] - from[i]) / cell) + 1),
    at = (i: number, j: number, k: number) => (i * n[1] + j) * n[2] + k;
  if (mirror) n[2] |= 1; // the middle row lies in the mirror
  const mid = (n[2] - 1) / 2,
    g = new Float32Array(n[0] * n[1] * n[2]),
    id = new Int32Array(g.length).fill(-1);
  for (let i = 0; i < n[0]; i++) {
    for (let j = 0; j < n[1]; j++)
      for (let k = 0; k < n[2]; k++) {
        const z = mirror ? (k - mid) * cell : from[2] + k * cell;
        g[at(i, j, k)] = mirror && k > mid ? g[at(i, j, n[2] - 1 - k)] : f(from[0] + i * cell, from[1] + j * cell, z);
      }
    yield;
  }
  const edge = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let i = 0; i < n[0] - 1; i++) {
    for (let j = 0; j < n[1] - 1; j++)
      for (let k = 0; k < n[2] - 1; k++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) if ((v[c] = g[at(i + (c >> 2), j + ((c >> 1) & 1), k + (c & 1))]) < 0) inside++;
        if (!inside || inside === 8) continue;
        const p = [0, 0, 0];
        let m = 0;
        for (const [a, b] of edge)
          if (v[a] < 0 !== v[b] < 0) {
            const t = v[a] / (v[a] - v[b]);
            for (let q = 0; q < 3; q++) p[q] += ((a >> (2 - q)) & 1) * (1 - t) + ((b >> (2 - q)) & 1) * t;
            m++;
          }
        const slope = [0, 1, 2].map((q) => {
          let sum = 0;
          for (let c = 0; c < 8; c++) sum += (c >> (2 - q)) & 1 ? v[c] : -v[c];
          return sum;
        }) as V;
        id[at(i, j, k)] = out.points.length / 7;
        const z0 = mirror ? -mid * cell : from[2];
        out.points.push((from[0] + (i + p[0] / m) * cell) * scale, (from[1] + (j + p[1] / m) * cell) * scale, (z0 + (k + p[2] / m) * cell) * scale, part, ...unit(slope));
      }
    yield;
  }
  for (let i = 1; i < n[0] - 1; i++) {
    for (let j = 1; j < n[1] - 1; j++)
      for (let k = 1; k < n[2] - 1; k++) {
        const here = g[at(i, j, k)] < 0;
        const quad = (a: number, b: number, c: number, d: number) => out.index.push(id[a], id[b], id[c], id[a], id[c], id[d]);
        if (here !== g[at(i + 1, j, k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
        if (here !== g[at(i, j + 1, k)] < 0) quad(at(i - 1, j, k - 1), at(i, j, k - 1), at(i, j, k), at(i - 1, j, k));
        if (here !== g[at(i, j, k + 1)] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
      }
    yield;
  }
}
/** A tapering tube through a few points, for horns, teeth and claws. */
function sweep(path: V[], thick: number[], part: number, out: Mesh, scale: number, ridges = 0, detail = 6) {
  const rows = (path.length - 1) * detail,
    first = out.points.length / 7,
    around = 10;
  const at = (t: number): V => {
    const k = Math.min(path.length - 2, Math.floor(t)),
      u = t - k,
      p = (i: number) => path[Math.max(0, Math.min(path.length - 1, i))];
    const [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)];
    return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u ** 3)) as V;
  };
  for (let i = 0; i <= rows; i++) {
    const t = i / detail,
      k = Math.min(path.length - 2, Math.floor(t)),
      x = unit(add(at(Math.min(t + 0.02, path.length - 1)), at(Math.max(0, t - 0.02)), -1)),
      s = unit(cross(x, Math.abs(x[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
      y = cross(s, x),
      r = (thick[k] + (thick[k + 1] - thick[k]) * (t - k)) * (1 + (ridges ? 0.09 * Math.cos((i / rows) * ridges * 6.283) : 0));
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2,
        n = add(add([0, 0, 0], s, Math.cos(a)), y, Math.sin(a));
      out.points.push(...(add(at(t), n, r).map((v) => v * scale) as V), part, ...n);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const a = first + i * (around + 1) + j;
      out.index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
}

/** Parts: 0 hide, 1 jaw, 2 horn, 3 upper teeth, 4 lower teeth, 5 eye, 6 claw, 7 tongue. */
export function* carving(head: Mesh, leg: Mesh) {
  const S = 1.16;
  yield* wrap(skull, [-0.2, -0.24, -0.4], [1.5, 0.48, 0.4], 0.0165, 0, head, S, true);
  yield* wrap(jaw, [-0.02, -0.4, -0.32], [1.4, -0.04, 0.32], 0.0175, 1, head, S, true);
  for (const s of [1, -1]) {
    const m = (p: V): V => [p[0], p[1], p[2] * s];
    const tube = (path: V[], thick: number[], part: number, ridges = 0, detail = 6) => sweep(path.map(m), thick, part, head, S, ridges, detail);
    // Antlers, swept back.
    tube([[0.26, 0.28, 0.13], [0.02, 0.5, 0.21], [-0.32, 0.66, 0.33], [-0.68, 0.7, 0.4], [-1.0, 0.86, 0.38]], [0.062, 0.052, 0.042, 0.028, 0.004], 2, 26, 10);
    tube([[-0.22, 0.63, 0.3], [-0.3, 0.82, 0.35], [-0.5, 1.0, 0.36]], [0.036, 0.024, 0.003], 2, 9, 8);
    tube([[-0.6, 0.695, 0.39], [-0.8, 0.66, 0.5], [-1.02, 0.7, 0.56]], [0.028, 0.018, 0.003], 2, 7, 8);
    // Brow, cheek and jaw spikes.
    for (const [a, b, c, r] of [
      [[0.3, 0.3, 0.2], [0.14, 0.4, 0.29], [-0.06, 0.43, 0.36], 0.038],
      [[0.1, 0.12, 0.25], [-0.12, 0.17, 0.4], [-0.38, 0.16, 0.48], 0.05],
      [[0.08, -0.02, 0.27], [-0.14, -0.04, 0.4], [-0.38, -0.1, 0.46], 0.044],
      [[0.12, -0.12, 0.24], [-0.06, -0.2, 0.34], [-0.26, -0.3, 0.37], 0.036],
    ] as [V, V, V, number][])
      tube([a, b, c], [r, r * 0.65, 0.003], 2, 0, 5);
    // Teeth, longest near the front.
    for (let i = 0; i < 11; i++) {
      const u = i / 10,
        x = 0.52 + u * 0.78,
        z = 0.168 - 0.085 * u * u,
        fang = i === 8 ? 2.5 : i === 4 ? 1.5 : 1;
      tube([[x, -0.075, z], [x + 0.008, -0.1 - 0.028 * fang, z + 0.004], [x - 0.012, -0.11 - 0.056 * fang, z]], [0.017 * fang ** 0.4, 0.013 * fang ** 0.4, 0.001], 3, 0, 3);
      if (i < 10) tube([[x + 0.03, -0.125, z * 0.82], [x + 0.036, -0.09, z * 0.84], [x + 0.022, -0.066 + (i === 9 ? 0.06 : 0), z * 0.82]], [0.015, 0.011, 0.001], 4, 0, 3);
    }
    const first = head.points.length / 7;
    for (let i = 0; i <= 10; i++)
      for (let j = 0; j <= 14; j++) {
        const [a, b] = [(i / 10) * Math.PI, (j / 14) * Math.PI * 2],
          n: V = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
        head.points.push((0.62 + n[0] * 0.075) * S, (0.2 + n[1] * 0.066) * S, s * (0.158 + n[2] * 0.066) * S, 5, n[0], n[1], n[2] * s);
      }
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 14; j++) {
        const a = first + i * 15 + j;
        head.index.push(a, a + 1, a + 15, a + 1, a + 16, a + 15);
      }
  }
  sweep([[0.35, -0.16, 0], [0.7, -0.14, 0], [1.0, -0.1, 0], [1.2, -0.09, 0]], [0.06, 0.06, 0.045, 0.008], 7, head, S, 0, 5);
  yield;
  yield* wrap(claw, [-0.52, -1.08, -0.2], [0.6, 0.28, 0.36], 0.0225, 0, leg, 1.05, false);
  for (const [a, b] of toes) {
    const d = unit(add(b, a, -1));
    sweep([b, add(add(b, d, 0.09), [0.02, 0, 0]), add(add(b, d, 0.17), [-0.045, -0.02, 0])], [0.034, 0.024, 0.002], 6, leg, 1.05, 0, 5);
  }
  sweep([[-0.38, -0.44, 0.12], [-0.52, -0.42, 0.13], [-0.68, -0.32, 0.13]], [0.05, 0.03, 0.002], 6, leg, 1.05, 0, 5);
}
