// Membranes and elastic balls: points joined by springs. There are few enough
// of them to move here, which also lets every strike land exactly once.
import { moved, type Mat, type Vec } from "./maths";
import { pushAt, type Force, type Wave } from "./forces";
import { outside, type Wall } from "./walls";
import type { Mesh } from "./meshes";

export type Net = {
  many: number;
  /** Where every point rests, in the space of the thing. */
  home: Float32Array;
  pos: Float32Array;
  vel: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  near: Int32Array;
  ways: number;
  corners: Uint32Array;
  /** Pairs that keep their distance, for cloth that hangs. */
  pairs: Uint32Array;
  rest: Float32Array;
  held: Uint8Array;
  mesh: Mesh;
  gap: number;
  mid: Vec;
  volume: number;
  ball: boolean;
};
export type Settings = { tight: number; drag: number; weight: number; air?: number; free?: boolean };
function net(home: number[], uv: number[], near: number[], ways: number, corners: number[], ball: boolean, gap: number, held: (i: number) => boolean, pairs: number[] = []): Net {
  const many = home.length / 3;
  return {
    many, home: new Float32Array(home), pos: new Float32Array(home), vel: new Float32Array(many * 3), normal: new Float32Array(many * 3), uv: new Float32Array(uv), near: new Int32Array(near), ways, corners: new Uint32Array(corners),
    pairs: new Uint32Array(pairs), rest: new Float32Array(pairs.length / 2).map((_, k) => Math.hypot(...[0, 1, 2].map((c) => home[pairs[k * 2] * 3 + c] - home[pairs[k * 2 + 1] * 3 + c]))),
    held: new Uint8Array(many).map((_, i) => +held(i)), mesh: { data: new Float32Array(corners.length * 8), count: corners.length }, gap, mid: [0, 0, 0], volume: 1, ball,
  };
}
export function sheetNet(wide: number, high: number, by: string, fine: number): Net {
  const across = Math.max(8, Math.round(44 * fine * Math.min(1, Math.sqrt(wide / high)))),
    up = Math.max(8, Math.min(48, Math.round((across * high) / wide))),
    home: number[] = [],
    uv: number[] = [],
    near: number[] = [],
    corners: number[] = [],
    pairs: number[] = [];
  const at = (i: number, j: number) => (i < 0 || j < 0 || i > across || j > up ? -1 : j * (across + 1) + i);
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      home.push((i / across - 0.5) * wide, (j / up - 0.5) * high, 0);
      uv.push(i / across, j / up);
      near.push(at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1));
      if (i < across) pairs.push(at(i, j), at(i + 1, j));
      if (j < up) pairs.push(at(i, j), at(i, j + 1));
      if (i < across && j < up) {
        corners.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
        pairs.push(at(i, j), at(i + 1, j + 1), at(i + 1, j), at(i, j + 1));
      }
    }
  const held = (n: number) => {
    const i = n % (across + 1),
      j = Math.floor(n / (across + 1)),
      [x, y] = [i === 0 || i === across, j === 0 || j === up];
    return by === "its edges" ? x || y : by === "its corners" ? x && y : by === "its top" ? j === up : false;
  };
  return net(home, uv, near, 4, corners, false, Math.min(wide / across, high / up), held, by === "its edges" ? [] : pairs);
}
export function ballNet(size: number, fine: number): Net {
  const g = (1 + Math.sqrt(5)) / 2,
    points: Vec[] = ([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]] as Vec[]).map((p) => p.map((v) => v / Math.hypot(1, g)) as Vec);
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let k = 0; k < (fine < 0.8 ? 2 : 3); k++) {
    const mids = new Map<string, number>(),
      next: number[] = [];
    const mid = (a: number, b: number) => {
      const key = Math.min(a, b) + "," + Math.max(a, b);
      if (!mids.has(key)) {
        const p = points[a].map((v, i) => v + points[b][i]),
          l = Math.hypot(...p);
        mids.set(key, points.push(p.map((v) => v / l) as Vec) - 1);
      }
      return mids.get(key)!;
    };
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]],
        [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)];
      next.push(a, x, z, b, y, x, c, z, y, x, y, z);
    }
    faces = next;
  }
  const around = points.map(() => new Set<number>());
  for (let i = 0; i < faces.length; i++) around[faces[i]].add(faces[i - (i % 3) + ((i + 1) % 3)]).add(faces[i - (i % 3) + ((i + 2) % 3)]);
  const n = net(points.flatMap((p) => p.map((v) => v * size)), points.flatMap((p) => [Math.atan2(p[0], p[2]) / Math.PI / 2 + 0.5, Math.asin(p[1]) / Math.PI + 0.5]), around.flatMap((a) => [...a, -1].slice(0, 6)), 6, faces, true, (size * 2.2) / Math.sqrt(points.length / 3), () => false);
  n.volume = volumeOf(n);
  return n;
}
function volumeOf(n: Net) {
  let v = 0;
  const p = n.pos,
    c = n.corners,
    m = n.mid;
  for (let i = 0; i < c.length; i += 3) {
    const [a, b, d] = [c[i] * 3, c[i + 1] * 3, c[i + 2] * 3],
      [ax, ay, az, bx, by, bz, dx, dy, dz] = [p[a] - m[0], p[a + 1] - m[1], p[a + 2] - m[2], p[b] - m[0], p[b + 1] - m[1], p[b + 2] - m[2], p[d] - m[0], p[d + 1] - m[1], p[d + 2] - m[2]];
    v += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
  }
  return v / 6;
}
export function restart(n: Net, m: Mat) {
  for (let i = 0; i < n.many; i++) {
    const p = moved(m, [n.home[i * 3], n.home[i * 3 + 1], n.home[i * 3 + 2]]);
    n.pos.set(p, i * 3);
  }
  n.vel.fill(0);
  n.mid = [m[12], m[13], m[14]];
  if (n.ball) n.volume = volumeOf(n);
}
/** One strike: a push that is strongest where it lands. */
export function strike(n: Net, at: Vec, way: Vec, force: number, spread: number) {
  for (let i = 0; i < n.many; i++) {
    if (n.held[i]) continue;
    const d = (n.pos[i * 3] - at[0]) ** 2 + (n.pos[i * 3 + 1] - at[1]) ** 2 + (n.pos[i * 3 + 2] - at[2]) ** 2,
      k = force * Math.exp(-d / (spread * spread));
    for (let c = 0; c < 3; c++) n.vel[i * 3 + c] += way[c] * k;
  }
}
export function step(n: Net, m: Mat, dt: number, s: Settings, forces: Force[], waves: Wave[], walls: Wall[], ground: number) {
  const { pos, vel, home, near, ways, many } = n,
    hangs = n.pairs.length > 0,
    speed = Math.min(0.55 * n.gap / dt, 0.4 + 5 * s.tight),
    c = (speed / n.gap) ** 2,
    calm = Math.exp(-dt * s.drag * 1.4),
    // The quickest ripples die first, or the surface would shimmer.
    thick = 0.006 + 0.03 * Math.min(1, s.drag),
    goal = new Float32Array(many * 3);
  if (n.ball) {
    const mid: Vec = [0, 0, 0];
    for (let i = 0; i < many * 3; i++) mid[i % 3] += pos[i] / many;
    n.mid = mid;
  }
  for (let i = 0; i < many; i++) {
    const p = moved(m, [home[i * 3], home[i * 3 + 1], home[i * 3 + 2]]);
    for (let k = 0; k < 3; k++) goal[i * 3 + k] = s.free ? p[k] - m[12 + k] + n.mid[k] : p[k];
  }
  const press = n.ball ? Math.max(-3, Math.min(3, Math.abs(n.volume) / Math.max(1e-4, Math.abs(volumeOf(n))) - 1)) * 60 * (s.air ?? 0) : 0,
    back = n.ball ? 12 + 260 * s.tight ** 2 : 0,
    push = new Float32Array(many * 3);
  for (let i = 0; i < many; i++) {
    if (n.held[i]) continue;
    const a = pushAt(forces, waves, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
    for (let k = 0; k < 3; k++) {
      const x = i * 3 + k,
        off = pos[x] - goal[x];
      let lap = 0,
        slow = 0,
        count = 0;
      if (!hangs || n.ball)
        for (let w = 0; w < ways; w++) {
          const o = near[i * ways + w];
          if (o < 0) continue;
          lap += pos[o * 3 + k] - goal[o * 3 + k] - off;
          slow += vel[o * 3 + k] - vel[x];
          count++;
        }
      push[x] = a[k] / s.weight + lap * c * (n.ball ? 0.5 : 1) - off * back + press * n.normal[x] + (count ? (slow / count) * thick / dt : 0);
    }
  }
  const was = hangs ? pos.slice() : undefined;
  for (let i = 0; i < many; i++)
    for (let k = 0; k < 3; k++) {
      const x = i * 3 + k;
      if (n.held[i]) {
        vel[x] = (goal[x] - pos[x]) / dt;
        pos[x] = goal[x];
        continue;
      }
      vel[x] = Math.max(-40, Math.min(40, (vel[x] + push[x] * dt) * calm));
      pos[x] += vel[x] * dt;
    }
  if (was) {
    const give = 0.25 + 0.25 * s.tight;
    for (let round = 0; round < 9; round++)
      for (let q = 0; q < n.rest.length; q++) {
        const a = n.pairs[q * 2] * 3,
          b = n.pairs[q * 2 + 1] * 3,
          [x, y, z] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]],
          l = Math.hypot(x, y, z) || 1e-6,
          [ha, hb] = [n.held[a / 3], n.held[b / 3]];
        if (ha && hb) continue;
        const e = ((l - n.rest[q]) / l) * give * (l < n.rest[q] ? 0.4 : 1),
          ka = ha ? 0 : hb ? 2 * e : e,
          kb = hb ? 0 : ha ? 2 * e : e;
        pos[a] += x * ka; pos[a + 1] += y * ka; pos[a + 2] += z * ka;
        pos[b] -= x * kb; pos[b + 1] -= y * kb; pos[b + 2] -= z * kb;
      }
    for (let x = 0; x < many * 3; x++) if (!n.held[(x / 3) | 0]) vel[x] = Math.max(-40, Math.min(40, (pos[x] - was[x]) / dt));
  }
  const skin = 0.02;
  for (let i = 0; i < many; i++) {
    if (n.held[i]) continue;
    const x = i * 3;
    if (pos[x + 1] < ground + skin) {
      pos[x + 1] = ground + skin;
      if (vel[x + 1] < 0) vel[x + 1] *= -0.2;
      vel[x] *= 0.9;
      vel[x + 2] *= 0.9;
    }
    for (const w of walls) {
      const { d, n: out } = outside(w, [pos[x], pos[x + 1], pos[x + 2]]);
      if (d >= skin) continue;
      const v = vel[x] * out[0] + vel[x + 1] * out[1] + vel[x + 2] * out[2];
      for (let k = 0; k < 3; k++) {
        pos[x + k] += out[k] * (skin - d);
        vel[x + k] = (vel[x + k] - out[k] * Math.min(0, v) * 1.1) * 0.97;
      }
    }
    if (!(Math.abs(pos[x]) + Math.abs(pos[x + 1]) + Math.abs(pos[x + 2]) < 200)) return restart(n, m);
  }
  if (n.ball) facing(n);
}
function facing(n: Net) {
  const { pos: p, normal: o, corners: c } = n;
  o.fill(0);
  for (let i = 0; i < c.length; i += 3) {
    const [a, b, d] = [c[i] * 3, c[i + 1] * 3, c[i + 2] * 3],
      [ux, uy, uz, vx, vy, vz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[d] - p[a], p[d + 1] - p[a + 1], p[d + 2] - p[a + 2]],
      [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, d]) (o[k] += x), (o[k + 1] += y), (o[k + 2] += z);
  }
  for (let i = 0; i < o.length; i += 3) {
    const l = Math.hypot(o[i], o[i + 1], o[i + 2]) || 1;
    (o[i] /= l), (o[i + 1] /= l), (o[i + 2] /= l);
  }
}
/** Every corner of every triangle, ready for the graphics card. */
export function spread(n: Net): Mesh {
  facing(n);
  const d = n.mesh.data;
  for (let k = 0, o = 0; k < n.corners.length; k++, o += 8) {
    const i = n.corners[k];
    for (let c = 0; c < 3; c++) (d[o + c] = n.pos[i * 3 + c]), (d[o + 3 + c] = n.normal[i * 3 + c]);
    (d[o + 6] = n.uv[i * 2]), (d[o + 7] = n.uv[i * 2 + 1]);
  }
  return n.mesh;
}
