// Shapes made of triangles, places on their skin, and models from files.
import { chances, cross, moved, sub, times, unit, type Mat, type Vec } from "./maths";

/** Place, direction and place in a picture for every corner, three corners for each triangle. */
export type Mesh = { data: Float32Array; count: number; tint?: Float32Array; /** Half its width, height and depth, when it is best thought of as a block. */ half?: Vec };
const STRIDE = 8;
function grid(across: number, up: number, at: (u: number, v: number) => [Vec, Vec]): Mesh {
  const out: number[] = [];
  const put = (i: number, j: number) => {
    const [u, v] = [i / across, j / up],
      [p, n] = at(u, v);
    out.push(...p, ...n, u, v);
  };
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      put(i, j), put(i + 1, j), put(i + 1, j + 1);
      put(i, j), put(i + 1, j + 1), put(i, j + 1);
    }
  return { data: new Float32Array(out), count: out.length / STRIDE };
}
const TAU = Math.PI * 2;
const ball = (across = 48) =>
  grid(across, across / 2, (u, v) => {
    // The middle of a picture is in front, and its edges meet at the back.
    const a = (u - 0.5) * TAU,
      b = (v - 0.5) * Math.PI,
      n: Vec = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    return [n, n];
  });
const ring = (across = 64) =>
  grid(across, (across * 3) / 8, (u, v) => {
    const [a, b] = [u * TAU, v * TAU],
      n: Vec = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
    return [[Math.cos(a) * 0.74 + n[0] * 0.26, Math.sin(a) * 0.74 + n[1] * 0.26, n[2] * 0.26], n];
  });
/** A pipe with round ends. Both ends are placed by the graphics card, so the numbers are where it is around, along and out. */
export function pipe(sides: number, caps: number, along: number): Mesh {
  const rows: [t: number, off: number, wide: number][] = [];
  for (let i = 0; i <= caps; i++) rows.push([0, -Math.cos((i / caps) * Math.PI / 2), Math.sin((i / caps) * Math.PI / 2)]);
  for (let i = 1; i <= along; i++) rows.push([i / along, 0, 1]);
  for (let i = 1; i <= caps; i++) rows.push([1, Math.sin((i / caps) * Math.PI / 2), Math.cos((i / caps) * Math.PI / 2)]);
  const m = grid(sides, rows.length - 1, (u, v) => {
    const [t, off, wide] = rows[Math.round(v * (rows.length - 1))],
      a = u * TAU;
    return [[Math.cos(a), Math.sin(a), t], [off, wide, 0]];
  });
  return m;
}
export const twig = pipe(7, 1, 1),
  capsule = pipe(22, 6, 8);
const sheet = (across = 1) => grid(across, across, (u, v) => [[u * 2 - 1, v * 2 - 1, 0], [0, 0, 1]]);
/** A cube with soft edges that catch the light. */
function box(more = 0, rows = [0, 0.12, 0.45, 1], r = 0.06): Mesh {
  const faces: Mesh[] = [],
    last = rows.length - 1,
    n = 2 * last + 2 + more;
  // Most of the lines are kept for the edges.
  const line = (t: number) => {
    const i = Math.round(t * n);
    return i <= last ? -1 + r * rows[i] : i >= n - last ? 1 - r * rows[n - i] : more ? -1 + r + ((i - last) / (n - 2 * last)) * 2 * (1 - r) : 0;
  };
  for (const [a, b, c] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]]] as Vec[][])
    faces.push(grid(n, n, (u, v) => {
      const [x, y] = [line(u), line(v)],
        q = [0, 1, 2].map((i) => a[i] * x + b[i] * y + c[i]) as Vec,
        core = q.map((k) => Math.max(-1 + r, Math.min(1 - r, k))) as Vec,
        w = unit(sub(q, core));
      return [core.map((k, i) => k + w[i] * r) as Vec, w];
    }));
  const data = new Float32Array(faces.reduce((k, f) => k + f.data.length, 0));
  let at = 0;
  for (const f of faces) data.set(f.data, at), (at += f.data.length);
  return { data, count: data.length / STRIDE };
}
/** Rows that lie evenly around an edge, for corners that can be made as large as you like. */
const evenly = (many: number) => Array.from({ length: many + 1 }, (_, i) => 1 - Math.tan(((many - i) / many) * (Math.PI / 4)));
const made: Record<string, Mesh> = {};
const makers: Record<string, () => Mesh> = { sphere: ball, torus: ring, plane: sheet, box, round: () => box(0, evenly(8)) };
export const meshOf = (type: string): Mesh | undefined => made[type] ?? (makers[type] && (made[type] = makers[type]()));

const finer: Record<string, () => Mesh> = { sphere: () => ball(192), torus: () => ring(160), plane: () => sheet(100), box: () => box(26, evenly(14)) };
/** The same shape in smaller pieces, for a surface that really rises and falls. */
export const fineOf = (type: string): Mesh | undefined => made[type + "+"] ?? (finer[type] && (made[type + "+"] = finer[type]()));
const coarser: Record<string, () => Mesh> = { sphere: () => ball(16), torus: () => ring(24), box: () => box(-4) };
/** The same shape in fewer pieces, for when there are hundreds of it. */
export const coarseOf = (type: string): Mesh | undefined => made[type + "-"] ?? (coarser[type] && (made[type + "-"] = coarser[type]()));
const rounded = new Map<number, Mesh>();
/** A block with corners this round, as it is seen. For places on its skin: the graphics card rounds the picture by itself. */
export function roundOf(by: number): Mesh {
  const key = Math.round(by * 50) / 50;
  if (!rounded.has(key)) {
    if (rounded.size > 12) rounded.clear();
    rounded.set(key, box(0, evenly(8), Math.min(0.999, 0.06 + key * 0.94)));
  }
  return rounded.get(key)!;
}
export type Spot = { at: Vec; way: Vec };
/** Places spread evenly over the skin of a mesh. */
export function skinOf(mesh: Mesh, many: number, seed: number, m?: Mat): Spot[] {
  const next = chances(seed),
    d = mesh.data,
    areas = new Float32Array(mesh.count / 3);
  let sum = 0;
  const corner = (i: number): Vec => {
    const p: Vec = [d[i * STRIDE], d[i * STRIDE + 1], d[i * STRIDE + 2]];
    return m ? moved(m, p) : p;
  };
  for (let t = 0; t < areas.length; t++) {
    const a = corner(t * 3);
    areas[t] = sum += Math.hypot(...cross(sub(corner(t * 3 + 1), a), sub(corner(t * 3 + 2), a)));
  }
  return Array.from({ length: many }, () => {
    const want = next() * sum;
    let lo = 0,
      hi = areas.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (areas[mid] < want) lo = mid + 1;
      else hi = mid;
    }
    const [a, b, c] = [corner(lo * 3), corner(lo * 3 + 1), corner(lo * 3 + 2)];
    let [u, v] = [next(), next()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    return { at: a.map((k, i) => k + (b[i] - k) * u + (c[i] - k) * v) as Vec, way: unit(cross(sub(b, a), sub(c, a))) };
  });
}

/** How far a picked size reaches for models: all of them fit in a ball of this size. */
export const MOST_CORNERS = 600000;
/** The shapes in a .glb file, joined into one that fits in a ball of radius 1. */
export function readGlb(file: ArrayBuffer): Mesh {
  const wrong = (text: string): never => {
    throw Error(text);
  };
  if (file.byteLength < 20) wrong("This is not a GLB file.");
  const v = new DataView(file);
  if (v.getUint32(0, true) !== 0x46546c67) wrong("This is not a GLB file. Export the model as binary glTF, .glb.");
  let json: any,
    bin: { at: number; size: number } | undefined;
  for (let at = 12; at + 8 <= file.byteLength; ) {
    const size = v.getUint32(at, true),
      kind = v.getUint32(at + 4, true);
    if (at + 8 + size > file.byteLength) wrong("The file is cut short.");
    if (kind === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(file, at + 8, size)));
    else if (kind === 0x004e4942) bin ??= { at: at + 8, size };
    at += 8 + size + ((4 - (size % 4)) % 4);
  }
  if (!json || !bin) wrong("There is no shape in this file.");
  const packed = (json.extensionsRequired ?? []).filter((e: string) => /draco|meshopt|quantiz/i.test(e));
  if (packed.length) wrong("This model is compressed. Export it again without compression.");
  const read = (index: number): { of: (i: number, k: number) => number; count: number; size: number } => {
    const a = json.accessors?.[index] ?? wrong("The file is damaged."),
      b = json.bufferViews?.[a.bufferView] ?? wrong("The file is damaged."),
      size = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type] ?? wrong("The file is damaged."),
      wide = ({ 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 } as Record<number, number>)[a.componentType] ?? wrong("The file is damaged."),
      step = b.byteStride ?? size * wide,
      from = bin!.at + (b.byteOffset ?? 0) + (a.byteOffset ?? 0);
    if (b.buffer || (a.count && from + step * (a.count - 1) + size * wide > file.byteLength)) wrong("The file is damaged.");
    const get = ({ 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" } as const)[a.componentType as 5126],
      most = a.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 } as Record<number, number>)[a.componentType] ?? 1 : 1;
    return { count: a.count, size, of: (i, k) => v[get](from + i * step + k * wide, true) / most };
  };
  const out: number[] = [],
    tint: number[] = [];
  const local = (n: any): Mat => {
    if (n.matrix) return new Float32Array(n.matrix);
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1],
      s = n.scale ?? [1, 1, 1],
      t = n.translation ?? [0, 0, 0];
    return new Float32Array([
      (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
      2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
      2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ]);
  };
  const been = new Set<number>();
  const visit = (index: number, parent: Mat | undefined, deep: number) => {
    const n = json.nodes?.[index];
    if (!n) return;
    // Every part has one place. A file that goes in circles would never end.
    if (been.has(index) || deep > 60) wrong("The file is damaged.");
    been.add(index);
    const m = parent ? times(parent, local(n)) : local(n);
    for (const part of json.meshes?.[n.mesh]?.primitives ?? []) {
      if ((part.mode ?? 4) !== 4 || part.attributes?.POSITION === undefined) continue;
      const p = read(part.attributes.POSITION),
        normal = part.attributes.NORMAL === undefined ? undefined : read(part.attributes.NORMAL),
        uv = part.attributes.TEXCOORD_0 === undefined ? undefined : read(part.attributes.TEXCOORD_0),
        index = part.indices === undefined ? undefined : read(part.indices),
        many = Math.floor((index?.count ?? p.count) / 3) * 3,
        colour = json.materials?.[part.material]?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
      if (out.length / STRIDE + many > MOST_CORNERS) wrong("This model has more than 200 000 triangles. Make it simpler first.");
      for (let t = 0; t < many; t += 3) {
        const ids = [0, 1, 2].map((k) => (index ? index.of(t + k, 0) : t + k));
        if (ids.some((i) => i >= p.count)) wrong("The file is damaged.");
        const at = ids.map((i) => moved(m, [p.of(i, 0), p.of(i, 1), p.of(i, 2)])),
          flat = unit(cross(sub(at[1], at[0]), sub(at[2], at[0])));
        ids.forEach((i, k) => {
          const way = normal ? unit(moved(m, [normal.of(i, 0), normal.of(i, 1), normal.of(i, 2)], 0)) : flat;
          out.push(...at[k], ...way, uv ? uv.of(i, 0) : 0, uv ? 1 - uv.of(i, 1) : 0);
          tint.push(colour[0], colour[1], colour[2]);
        });
      }
    }
    for (const c of n.children ?? []) visit(c, m, deep + 1);
  };
  for (const n of json.scenes?.[json.scene ?? 0]?.nodes ?? (json.nodes ?? []).map((_: any, i: number) => i).filter((i: number) => !json.nodes.some((n: any) => n.children?.includes(i)))) visit(n, undefined, 0);
  if (!out.length) wrong("There are no triangles in this file.");
  const data = new Float32Array(out),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += STRIDE) for (let k = 0; k < 3; k++) (low[k] = Math.min(low[k], data[i + k])), (high[k] = Math.max(high[k], data[i + k]));
  const mid = low.map((l, k) => (l + high[k]) / 2);
  let far = 0;
  for (let i = 0; i < data.length; i += STRIDE) far = Math.max(far, Math.hypot(data[i] - mid[0], data[i + 1] - mid[1], data[i + 2] - mid[2]));
  if (!Number.isFinite(far) || !far) wrong("The file is damaged.");
  for (let i = 0; i < data.length; i += STRIDE) for (let k = 0; k < 3; k++) data[i + k] = (data[i + k] - mid[k]) / far;
  return { data, count: data.length / STRIDE, tint: new Float32Array(tint) };
}
