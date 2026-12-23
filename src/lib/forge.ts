import type { Rig } from "./rig";
import { chance } from "./rig";
import { darkroom, type Page, type Tools } from "./film";
import { common } from "./scenes";
import { BONE, BONES, HALF, LAMP, SIZE, TAPS, ZOOM } from "./regina";
import { metal, tracks } from "./board";
// The workshop: every part of the queen, her workers and the board they live
// on is one of two simple meshes, bent into shape on the graphics card.
export const NEAR = 0.12,
  FAR = 60;
const SHADE = 2048;
const f = (n: number) => n.toFixed(5);
/** What a part is made of. */
const M = { shell: 0, steel: 1, gold: 2, glow: 3, eye: 4, rubber: 5, wing: 6, board: 7, chip: 8, works: 9, ant: 10, can: 11 };

// ---------------------------------------------------------------- parts list
const plates: number[] = [],
  turned: number[] = [],
  crowd: number[] = [];
type Body = { bone: number; group: number; long: number; wide: number; high: number; skew: number; power: number; bend?: number };
let serial = 0;
/** One armour plate, cut from the skin of a body. */
function plate(b: Body, u0: number, u1: number, v0: number, v1: number, thick: number, material: number, delay = ((u0 + u1) / 2) * 0.8 + 0.2 * chance(serial * 3 + 1), gap = 0.007) {
  const mid = (u0 + u1) / 2,
    r = Math.sin(Math.PI * mid ** b.skew) ** b.power,
    round = Math.PI * (b.wide + b.high) * Math.max(r, 0.15);
  const gu = gap / b.long,
    gv = v1 - v0 > 0.99 ? 0 : gap / round;
  plates.push(0, b.bone, b.group, serial++, u0 + gu, u1 - gu, v0 + gv, v1 - gv, b.long, b.wide, b.high, b.skew, b.power, thick, b.bend ?? 0, material, 0, 0, 0, delay);
}
function armour(b: Body, rows: number[], columns: number, thick: number, material: number, gold = 0.08) {
  for (let i = 0; i < rows.length - 1; i++) {
    const count = Math.max(3, Math.round(columns * (0.75 + 0.4 * chance(i * 5 + b.bone)))),
      shift = (i % 2) * 0.5;
    for (let k = 0; k < count; k++) {
      const v0 = (k + shift) / count - 0.5 / count,
        v1 = v0 + 1 / count,
        pick = chance(serial * 7 + 3),
        m = chance(serial * 5 + 9) < gold ? M.gold : chance(serial * 11) < 0.13 ? M.steel : material;
      const [a, z] = [rows[i], rows[i + 1]];
      if (pick < 0.3) {
        const cut = a + (z - a) * (0.35 + 0.3 * chance(serial));
        plate(b, a, cut, v0, v1, thick, m);
        plate(b, cut, z, v0, v1, thick * 0.8, material);
      } else if (pick < 0.48) {
        plate(b, a, z, v0, (v0 + v1) / 2, thick, material);
        plate(b, a, z, (v0 + v1) / 2, v1, thick, m);
      } else plate(b, a, z, v0, v1, thick, m);
    }
  }
}
/** The dark machinery under the armour. */
function works(b: Body, less: number) {
  const inner = { ...b, wide: b.wide * less, high: b.high * less };
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) plate(inner, 0.02 + i * 0.192, 0.02 + (i + 1) * 0.192, k / 6, (k + 1) / 6, 0.004, M.works, 2, 0);
}
/** A part turned on a lathe, from a to b. Styles: 0 rod, 1 piston, 2 hose, 3 ball, 4 gear, 5 cone, 6 can. */
function rod(bone: number, a: number[], ra: number, b: number[], rb: number, style: number, material: number, spin = 0, delay = 0) {
  turned.push(2, bone, 0, serial++, a[0], a[1], a[2], ra, b[0], b[1], b[2], rb, 0, 0, 0, material, style, spin, chance(serial) * 6, delay);
}
const box = (x: number, y: number, z: number, long: number, high: number, wide: number, material: number, turn = 0) =>
  plates.push(1, -1, 0, serial++, x, y, z, turn, long, high, wide, 0, 0, 0, 0, material, 0, 0, 0, 0);

function build() {
  const gaster: Body = { bone: BONE.gaster, group: 2, long: SIZE.gaster, wide: 0.62, high: 0.58, skew: 0.82, power: 0.62, bend: 0.32 },
    thorax: Body = { bone: BONE.thorax, group: 1, long: SIZE.thorax, wide: 0.33, high: 0.39, skew: 1.25, power: 0.55, bend: -0.2 },
    head: Body = { bone: BONE.head, group: 0, long: SIZE.head, wide: 0.4, high: 0.27, skew: 0.8, power: 0.5, bend: 0.25 };
  armour(gaster, [0.015, 0.11, 0.25, 0.4, 0.55, 0.69, 0.82, 0.92, 0.99], 11, 0.03, M.shell);
  armour(thorax, [0.03, 0.17, 0.33, 0.5, 0.66, 0.82, 0.97], 9, 0.026, M.shell);
  armour(head, [0.03, 0.2, 0.42, 0.64, 0.83, 0.97], 9, 0.02, M.shell, 0.05);
  works(gaster, 0.9);
  works(thorax, 0.88);
  works(head, 0.9);
  // Gears and pistons inside, seen when the plates lift.
  for (let i = 0; i < 9; i++) {
    const u = 0.14 + i * 0.09,
      r = 0.6 * Math.sin(Math.PI * u ** 0.82) ** 0.62 * 0.985,
      x = u * SIZE.gaster,
      y = -0.32 * u * u * SIZE.gaster * 0.5;
    rod(BONE.gaster, [x - 0.014, y, 0], r, [x + 0.014, y, 0], r, 4, i % 3 ? M.steel : M.gold, i % 2 ? 1 : -1);
  }
  for (let i = 0; i < 5; i++) {
    const u = 0.2 + i * 0.15,
      r = 0.36 * Math.sin(Math.PI * u ** 1.25) ** 0.55;
    rod(BONE.thorax, [u * SIZE.thorax - 0.012, 0.02, 0], r, [u * SIZE.thorax + 0.012, 0.02, 0], r, 4, i % 2 ? M.gold : M.steel, i % 2 ? -1.5 : 1.5);
  }
  rod(BONE.gaster, [0.1, -0.02, 0], 0.3, [1.9, -0.3, 0], 0.3, 3, M.glow);
  rod(BONE.thorax, [0.12, 0, 0], 0.2, [1.08, 0.03, 0], 0.2, 3, M.glow);
  // Waist: a ball between two rings, and hoses along it.
  rod(BONE.waist, [-0.03, 0, 0], 0.09, [0.32, 0, 0], 0.09, 2, M.rubber);
  rod(BONE.waist, [0.06, 0.02, 0], 0.15, [0.22, 0.04, 0], 0.15, 3, M.gold);
  for (const z of [-0.09, 0.09]) rod(BONE.waist, [-0.12, 0.1, z], 0.02, [0.42, 0.13, z], 0.02, 1, M.steel);
  // Neck, eyes and the three small eyes on top.
  rod(BONE.head, [-0.1, 0, 0], 0.12, [0.12, 0, 0], 0.12, 2, M.rubber);
  for (const side of [1, -1]) {
    rod(BONE.head, [0.26, 0.055, side * 0.33], 0.125, [0.53, 0.0, side * 0.3], 0.125, 3, M.eye);
    rod(BONE.head, [0.385, 0.028, side * 0.26], 0.15, [0.388, 0.032, side * 0.335], 0.142, 0, M.gold);
    rod(BONE.head, [SIZE.head * 0.62, 0.12, side * 0.14], 0.05, [SIZE.head * 0.62, 0.2, side * 0.145], 0.04, 0, M.gold);
  }
  for (const [x, z] of [[0.24, 0], [0.18, 0.06], [0.18, -0.06]]) rod(BONE.head, [x, 0.2, z], 0.024, [x, 0.285, z], 0.024, 3, M.glow);
  for (let i = 0; i < 6; i++) {
    const [thigh, shin, foot] = [0, 1, 2].map((k) => BONE.legs + i * 3 + k);
    rod(thigh, [-0.11, 0, 0], 0.13, [0.11, 0, 0], 0.13, 3, M.steel);
    rod(thigh, [0, 0, 0], 0.032, [SIZE.thigh, 0, 0], 0.028, 0, M.steel);
    rod(thigh, [0.12, -0.05, 0], 0.024, [SIZE.thigh * 0.94, -0.045, 0], 0.02, 1, M.gold);
    armour({ bone: thigh, group: 3, long: SIZE.thigh, wide: 0.088, high: 0.098, skew: 0.7, power: 0.5 }, [0.1, 0.34, 0.66, 0.93], 4, 0.014, M.shell, 0.04);
    rod(thigh, [SIZE.thigh, 0, -0.06], 0.075, [SIZE.thigh, 0, 0.06], 0.075, 4, M.gold, 0.4);
    rod(thigh, [SIZE.thigh, 0, -0.085], 0.04, [SIZE.thigh, 0, 0.085], 0.04, 0, M.steel);
    rod(shin, [0, 0, 0], 0.024, [SIZE.shin, 0, 0], 0.016, 0, M.steel);
    rod(shin, [0.08, -0.045, 0], 0.017, [SIZE.shin * 0.7, -0.025, 0], 0.014, 1, M.steel);
    armour({ bone: shin, group: 3, long: SIZE.shin, wide: 0.055, high: 0.062, skew: 0.62, power: 0.45 }, [0.08, 0.4, 0.74, 0.97], 3, 0.011, M.shell, 0.1);
    rod(shin, [SIZE.shin - 0.035, 0, 0], 0.036, [SIZE.shin + 0.035, 0, 0], 0.036, 3, M.gold);
    for (let k = 0; k < 4; k++) rod(foot, [k * 0.075, 0, 0], 0.026 - k * 0.004, [k * 0.075 + 0.068, 0, 0], 0.019 - k * 0.003, 5, k % 2 ? M.steel : M.shell);
    for (const z of [1, -1]) rod(foot, [0.29, 0, 0], 0.012, [0.33, 0.03, z * 0.075], 0.003, 5, M.steel);
  }
  for (let i = 0; i < 12; i++) {
    const b = BONE.feelers + i,
      long = i % 6 ? SIZE.bead : SIZE.scape;
    rod(b, [0, 0, 0], i % 6 ? 0.027 : 0.026, [long * 0.94, 0, 0], i % 6 ? 0.031 - (i % 6) * 0.002 : 0.034, i % 6 ? 5 : 0, M.shell);
    rod(b, [long - 0.028, 0, 0], 0.028, [long + 0.02, 0, 0], 0.028, 3, i % 6 === 5 ? M.glow : M.gold);
  }
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1,
      b = BONE.jaws + i;
    rod(b, [-0.05, 0, 0], 0.075, [0.05, 0, 0], 0.075, 3, M.gold);
    // Each jaw is a curve of overlapping blades with teeth along the inside.
    for (let k = 0; k < 6; k++) {
      const x = (t: number) => t * SIZE.jaw,
        z = (t: number) => side * (0.13 * Math.sin(t * 2.4) - 0.24 * t * t);
      const [p, q] = [k / 6, (k + 1.35) / 6];
      rod(b, [x(p), 0, z(p)], 0.068 - k * 0.009, [x(q), 0, z(q)], 0.05 - k * 0.008, 5, k % 3 === 1 ? M.steel : M.shell);
      if (k > 1) rod(b, [x(p), 0, z(p) - side * 0.02], 0.022, [x(p) + 0.03, 0, z(p) - side * 0.11], 0.003, 5, M.steel);
    }
    for (let k = 0; k < 2; k++) {
      const w = BONE.wings + i * 2 + k,
        long = SIZE.wing * (k ? 0.72 : 1);
      const vane: Body = { bone: w, group: 4, long, wide: k ? 0.34 : 0.42, high: 0.006, skew: 0.62, power: 0.72 };
      const rows = [0.04, 0.16, 0.3, 0.45, 0.6, 0.76, 0.97];
      for (let r = 0; r < rows.length - 1; r++) for (const [v0, v1] of [[0.015, 0.13], [0.13, 0.25], [0.25, 0.37], [0.37, 0.485]]) plate(vane, rows[r], rows[r + 1], v0, v1, 0.003, M.wing, 0.62 * rows[r], 0.006);
      for (const [z, t] of [[0.02, 1], [0.6, 0.86], [-0.6, 0.86]]) rod(w, [0, 0, 0], 0.017, [long * t, 0, z * vane.wide], 0.004, 7, M.gold);
      rod(w, [-0.05, 0, 0], 0.05, [0.05, 0, 0], 0.05, 3, M.steel);
    }
  }

  // The city she walks through: chips, capacitors and resistors, away from her path.
  const taken: [number, number, number][] = [];
  for (let i = 0; i < 90; i++) {
    const kind = chance(i * 3 + 400),
      size = kind < 0.34 ? 1.25 : kind < 0.6 ? 0.62 : 0.34;
    let spot: [number, number, number] | undefined;
    for (let t = 0; t < 14 && !spot; t++) {
      const x = (chance(i * 31 + t * 7 + 1) * 2 - 1) * HALF,
        // The eye travels on the near side, so nothing tall stands there.
        close = chance(i * 13 + t + 5) < 0.3,
        far = (close ? 5.6 : 2.3) + size * 0.7 + 9 * chance(i * 17 + t * 5 + 2) ** 1.5,
        z = close ? far : -far;
      if (taken.every(([a, b, r]) => Math.abs(a - x) > r + size || Math.abs(b - z) > r + size)) spot = [x, z, size];
    }
    if (!spot) continue;
    taken.push(spot);
    const [x, z] = spot;
    if (kind < 0.34) {
      const long = 0.8 + 0.7 * chance(i + 50),
        wide = 0.5 + 0.35 * chance(i + 60),
        high = 0.2 + 0.18 * chance(i + 70);
      box(x, 0.07, z, long, high, wide, M.chip);
      const pins = Math.round(long / 0.13);
      for (let k = 0; k < pins; k++)
        for (const s of [1, -1]) {
          const px = x + ((k + 0.5) / pins - 0.5) * long * 0.94;
          box(px, 0.0, z + s * (wide / 2 + 0.07), 0.05, 0.13, 0.035, M.steel);
          box(px, 0.1, z + s * (wide / 2 + 0.03), 0.05, 0.03, 0.1, M.steel);
        }
    } else if (kind < 0.6) {
      const r = 0.2 + 0.2 * chance(i + 80),
        high = 0.55 + 1.0 * chance(i + 90);
      rod(-1, [x, 0.03, z], r, [x, high, z], r, 6, M.can);
      rod(-1, [x, 0, z], r * 1.12, [x, 0.07, z], r * 1.12, 0, M.rubber);
    } else {
      const long = 0.32,
        flip = chance(i + 100) < 0.5;
      box(x, 0.01, z, flip ? 0.16 : long, 0.11, flip ? long : 0.16, chance(i) < 0.5 ? M.chip : M.gold);
      for (const s of [1, -1]) box(x + (flip ? 0 : s * 0.17), 0, z + (flip ? s * 0.17 : 0), flip ? 0.17 : 0.07, 0.125, flip ? 0.07 : 0.17, M.steel);
    }
  }
  for (let i = 0; i < 520; i++) {
    // Workers keep to the lanes. Near her they hurry past on both sides.
    const r = chance(i * 3 + 7),
      lane = Math.round((0.35 + 7.5 * r ** 1.7) / 0.44) * (chance(i * 5) < 0.5 ? 1 : -1);
    crowd.push(3, -1, 0, i, lane * 0.44 + 0.055, (chance(i * 7 + 1) * 2 - 1) * HALF, (lane % 2 ? 1 : -1) * (0.75 + 0.5 * chance(lane + 40)), 0.8 + 0.35 * chance(i + 9), 0, 0, 0, 0, 0, 0, 0, M.ant, 0, 0, 0, chance(i * 13) < 0.3 ? 1 : 0);
  }
}

// -------------------------------------------------------------------- meshes
/** A flat grid whose two outer rings fold down into an edge. */
function sheet() {
  const line = (n: number) => [[0, 0], [0, 1], ...Array.from({ length: n + 1 }, (_, i) => [0.03 + (0.94 * i) / n, 2]), [1, 1], [1, 0]];
  const [a, b] = [line(6), line(5)],
    points: number[] = [],
    index: number[] = [];
  a.forEach(([s, p]) => b.forEach(([t, q]) => points.push(s, t, Math.min(p, q), 0, 0, 0, 0)));
  for (let i = 0; i < a.length - 1; i++)
    for (let j = 0; j < b.length - 1; j++) {
      const k = i * b.length + j;
      index.push(k, k + 1, k + b.length, k + 1, k + b.length + 1, k + b.length);
    }
  return { points, index };
}
function tube() {
  const rows = [[0, 0], [0, 0.9], [0.03, 1], ...Array.from({ length: 11 }, (_, i) => [0.1 + i * 0.08, 1]), [0.97, 1], [1, 0.9], [1, 0]],
    around = 32,
    points: number[] = [],
    index: number[] = [];
  rows.forEach(([z, r]) => {
    for (let k = 0; k <= around; k++) points.push(k / around, z, r, 0, 0, 0, 0);
  });
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < around; k++) {
      const a = i * (around + 1) + k;
      index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  return { points, index };
}
/** A small six-legged machine, about a third of a unit long. */
function worker() {
  const points: number[] = [],
    index: number[] = [];
  const ball = (x: number, y: number, rx: number, ry: number, rz: number, part: number) => {
    const first = points.length / 7;
    for (let i = 0; i <= 6; i++)
      for (let k = 0; k <= 8; k++) {
        const [t, a] = [(i / 6) * Math.PI, (k / 8) * Math.PI * 2],
          n = [Math.cos(t), Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a)];
        points.push(x + n[0] * rx, y + n[1] * ry, n[2] * rz, part, n[0] / rx / 20, n[1] / ry / 20, n[2] / rz / 20);
      }
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 8; k++) {
        const a = first + i * 9 + k;
        index.push(a, a + 1, a + 9, a + 1, a + 10, a + 9);
      }
  };
  const stick = (a: number[], b: number[], r: number, part: number) => {
    const first = points.length / 7;
    for (const p of [a, b])
      for (let k = 0; k < 3; k++) {
        const t = (k / 3) * Math.PI * 2,
          n = [Math.cos(t), Math.sin(t) * 0.7, Math.sin(t) * 0.7];
        points.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, part, ...n);
      }
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      index.push(first + k, first + n, first + 3 + k, first + n, first + 3 + n, first + 3 + k);
    }
  };
  ball(-0.1, 0.085, 0.07, 0.043, 0.045, 0);
  ball(0.0, 0.08, 0.045, 0.026, 0.024, 0);
  ball(0.08, 0.088, 0.036, 0.028, 0.034, 0);
  ball(0.15, 0.115, 0.03, 0.03, 0.03, 7);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1,
      row = (i >> 1) - 1,
      knee = [-row * 0.05, 0.125, s * 0.065];
    stick([-row * 0.02, 0.08, s * 0.015], knee, 0.006, i + 1);
    stick(knee, [-row * 0.095, 0, s * 0.11], 0.005, i + 1);
  }
  for (const s of [1, -1]) stick([0.1, 0.1, s * 0.015], [0.17, 0.15, s * 0.05], 0.004, 0);
  return { points, index };
}
const slab = { points: [-1, -1, 1, -1, 1, 1, -1, 1].flatMap((_, i, a) => (i % 2 ? [] : [a[i] * 45, 0, a[i + 1] * 45, 0, 0, 1, 0])), index: [0, 1, 2, 0, 2, 3] };

// ------------------------------------------------------------------- shaders
const shape = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 v0; layout(location=1) in vec3 v1; layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3; layout(location=6) in vec4 i4;
uniform vec4 joints[${BONES * 3}],taps[${TAPS}],walk; uniform vec3 cam[4]; uniform float gates[8],zoom,solid; uniform vec2 shift,span;
out vec3 P,N,Along; out vec4 Q; flat out vec4 K;
const float PI=3.14159265,TAU=6.2831853,HALF=${f(HALF)};
float hs(float n){ return fract(sin(n*12.9898+4.1)*43758.5453); }
${tracks}
vec3 spin(vec3 p,vec3 a,float t){ return p*cos(t)+cross(a,p)*sin(t)+a*dot(a,p)*(1.-cos(t)); }
vec3 skin(float u,float v,float up){
  float r=pow(max(sin(PI*pow(clamp(u,.001,.999),i2.w)),.0005),i3.x),a=v*TAU,y=(i2.z*r+up)*cos(a),z=(i2.y*r+up)*sin(a),b=i3.z,L=i2.x;
  if(abs(b)<.001) return vec3(L*u,y,z); float t=b*u; return vec3(L*sin(t)/b+y*sin(t),-L*(1.-cos(t))/b+y*cos(t),z); }
float lathe(float z,float a,float style){
  if(style<.5) return 1.; if(style<1.5) return z<.55?1.:.55; if(style<2.5) return 1.+.13*sin(z*TAU*7.); if(style<3.5) return sqrt(max(1.-pow(2.*z-1.,2.),0.));
  if(style<4.5) return 1.+.075*smoothstep(-.35,.35,sin(a*8.)); if(style<5.5) return 1.; if(style<6.5) return 1.-.09*exp(-pow((z-.87)*22.,2.)); return 1.; }
void main(){
  int kind=int(i0.x),bone=int(i0.y); vec3 p,n,t=vec3(1,0,0); float open=0.,m=i3.w; Q=vec4(v0.xyz,0.);
  if(kind==0){
    int g=int(i0.z); float seed=i0.w,mid=(i1.x+i1.y)*.5,mv=(i1.z+i1.w)*.5,wait=i4.w; open=wait>1.5?0.:smoothstep(wait*.62,wait*.62+.38,gates[g]);
    float shock=0.; for(int k=0;k<${TAPS};k++) if(int(taps[k].x+.5)==g&&taps[k].w<3.) shock+=taps[k].z*exp(-pow((mid-taps[k].y)*8.,2.))*exp(-taps[k].w*3.4)*smoothstep(0.,.05,taps[k].w)*(.4+.6*hs(seed+7.)); if(wait>1.5||g==4) shock=0.;
    float s=mix(i1.x,i1.y,v0.x),w=mix(i1.z,i1.w,v0.y),ring=v0.z,lap=g==2?.028*v0.x:0.,up=i3.y*(ring<.5?-1.4:ring<1.5?.45:1.)+(m>8.5?0.:lap);
    vec3 c=skin(mid,mv,0.),q=skin(s,w,up),e=skin(s+.004,w,up)-skin(s-.004,w,up),h=skin(s,w+.004,up)-skin(s,w-.004,up); t=normalize(e); vec3 b=normalize(h); n=normalize(cross(h,e)); vec3 cn=normalize(cross(skin(mid,mv+.004,0.)-skin(mid,mv-.004,0.),skin(mid+.004,mv,0.)-skin(mid-.004,mv,0.)));
    vec3 side=vec3(0); if(ring<1.5) side=t*(v0.x<.001?-1.:v0.x>.999?1.:0.)+b*(v0.y<.001?-1.:v0.y>.999?1.:0.); n=normalize(n+side*(ring<.5?4.:.9));
    vec3 ct=normalize(skin(mid+.004,mv,0.)-skin(mid-.004,mv,0.)),cb=cross(ct,cn); float size=min(i2.y,i2.z),way=hs(seed+3.)*(size<.12?.6:1.);
    if(g==4){ // wings slide out of one another
      float o=smoothstep(wait,wait+.35,gates[4]); q=mix(vec3(i2.x*.03,0,0),q,o)*vec3(1,1,1); q.y+=(1.-o)*.002*seed; if(o<.01) q=vec3(0); }
    else { float o=open+.22*shock; vec3 r=q-c; float turn;
      if(way<.84){ vec3 hinge=ct*distance(skin(i1.x,mv,0.),c); turn=o*(.62+.5*mid+.16*hs(seed+5.)); r=spin(r+hinge,cb,-turn)-hinge; }
      else if(way<.92){ vec3 hinge=cb*distance(skin(mid,i1.z,0.),c); turn=o*(.7+.6*hs(seed+5.)); float sg=dot(cb,skin(mid,i1.w,0.)-c)>0.?1.:-1.; r=spin(r+hinge*sg,ct,turn*sg*(dot(cross(ct,cb),cn)>0.?1.:-1.))-hinge*sg; n=spin(n,ct,turn*sg*(dot(cross(ct,cb),cn)>0.?1.:-1.)); turn=0.; }
      else { turn=0.; float half_=o*PI; r=spin(r,ct,half_); n=spin(n,ct,half_); }
      if(way<.84){ n=spin(n,cb,-turn); t=spin(t,cb,-turn); }
      q=c+r+cn*size*(o*(.1+.1*hs(seed+9.))+(way>=.92?.42*sin(min(o,1.)*PI):0.))+ct*o*size*(hs(seed+11.)-.3)*.1; open=max(open,shock*.6); }
    p=q; Q.w=distance(skin(i1.x,mv,0.),skin(i1.y,mv,0.)); K=vec4(m,seed,open,distance(skin(mid,i1.z,0.),skin(mid,i1.w,0.)));
  } else if(kind==1){
    float ring=v0.z,edge=min(.018,min(i2.x,i2.z)*.12); vec2 q=v0.xy-.5; p=vec3(q.x*i2.x,ring<.5?0.:ring<1.5?i2.y-edge:i2.y,q.y*i2.z); if(ring>1.5) p.xz-=sign(q)*edge*smoothstep(.4,.47,abs(q))*0.;
    vec2 s=vec2(v0.x<.001?-1.:v0.x>.999?1.:0.,v0.y<.001?-1.:v0.y>.999?1.:0.); n=ring>1.5?vec3(0,1,0):normalize(vec3(s.x,ring<.5?0.:.5,s.y)); p+=i1.xyz; Q.w=i2.x; K=vec4(m,i0.w,0.,i2.z);
  } else if(kind==2){
    vec3 a=i1.xyz,b=i2.xyz,x=normalize(b-a),r=normalize(cross(x,abs(x.y)<.9?vec3(0,1,0):vec3(1,0,0))),s=cross(x,r); float ang=v0.x*TAU,th=ang+i4.y*walk.w*TAU*.5,style=i4.x,z=v0.y;
    float grow_=1.; if(style>6.5) grow_=smoothstep(0.,.9,gates[4]); b=mix(a,b,grow_);
    float rad=mix(i1.w,i2.w,z)*lathe(z,ang,style)*(style>2.5&&style<3.5?1.:v0.z),d=(lathe(min(z+.02,1.),ang,style)*mix(i1.w,i2.w,min(z+.02,1.))-lathe(max(z-.02,0.),ang,style)*mix(i1.w,i2.w,max(z-.02,0.)))/(min(z+.02,1.)-max(z-.02,0.))/max(distance(a,b),.001);
    vec3 dir=r*cos(th)+s*sin(th); p=mix(a,b,z)+dir*rad; n=normalize(dir-x*clamp(d,-30.,30.)); if(v0.z<.95&&style!=3.){ n=x*(z<.5?-1.:1.); if(v0.z>.5) n=normalize(n+dir); }
    if(style>3.5&&style<4.5&&v0.z>.95) n=normalize(n+cross(x,dir)*-.9*cos(ang*8.)*step(.0,.5-abs(sin(ang*8.))*.5)); t=x; Q=vec4(z,v0.x,v0.z,distance(a,b)); K=vec4(m,i0.w,gates[1],max(i1.w,i2.w)*TAU);
  } else if(kind==3){
    float way=sign(i1.z),x=mod(i1.y+i1.z*walk.y*.62-walk.x+HALF,2.*HALF)-HALF,gx=x+walk.x,z=i1.x+jog(gx),sl=(jog(gx+.03)-jog(gx-.03))/.06; int leg=int(v0.w+.5); vec3 q=v0.xyz; float step_=walk.y*PI*2.+i0.w*1.7;
    if(leg>0&&leg<7){ float ph=step_+(((leg+(leg-1)/2)&1)==0?PI:0.),low=1.-smoothstep(0.,.125,q.y); q.x+=sin(ph)*.035*low; q.y+=max(cos(ph),0.)*.03*low; } if(leg==7&&i4.w<.5) q=vec3(.08,.088,0); q.y+=.004*sin(step_*2.);
    q*=i1.w; vec2 d=normalize(vec2(1.,sl))*way; p=vec3(x+d.x*q.x-d.y*q.z,q.y,z+d.y*q.x+d.x*q.z); n=normalize(vec3(d.x*v1.x-d.y*v1.z,v1.y,d.y*v1.x+d.x*v1.z)); K=vec4(leg==7?3.:m,i0.w,1.,0.); if(leg==7) K.z=.6;
    p*=mix(1.,.0,step(HALF-.1,abs(x)));
  } else { p=v0.xyz; n=vec3(0,1,0); K=vec4(m,0,0,0); }
  if(bone>=0){ vec4 X=joints[bone*3],Y=joints[bone*3+1],Z=joints[bone*3+2]; p=vec3(X.w,Y.w,Z.w)+X.xyz*p.x+Y.xyz*p.y+Z.xyz*p.z; n=X.xyz*n.x+Y.xyz*n.y+Z.xyz*n.z; t=X.xyz*t.x+Y.xyz*t.y+Z.xyz*t.z; }
  else if(kind==1||kind==2) { float at=kind==1?i1.x:i1.x; p.x+=mod(at-walk.x+HALF,2.*HALF)-HALF-at; }
  P=p; N=n; Along=t; vec3 v=p-cam[0]; float z=dot(v,cam[3]); vec2 o=vec2(dot(v,cam[1]),dot(v,cam[2]))*zoom/span;
  gl_Position=vec4(o+shift*z,z*${f((FAR + NEAR) / (FAR - NEAR))}-${f((2 * FAR * NEAR) / (FAR - NEAR))},z);
  if(solid>.5&&(m>5.5&&m<6.5)) gl_Position=vec4(9,9,9,1);
}`;
const nothing = `#version 300 es
precision mediump float; void main(){}`;

export function forge<P>(gl: WebGL2RenderingContext, tools: Tools<P>) {
  const { program, use, uniform, sampler } = tools;
  const { page, screen, films } = darkroom(gl);
  const num = (name: string, v: number) => gl.uniform1f(uniform(name) ?? null, v);
  const common_ = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
  type Batch = { vao: WebGLVertexArrayObject; length: number; count: number };
  let kit: { batches: Batch[]; shade: Page } | undefined;

  function batch(mesh: { points: number[]; index: number[] }, parts: number[]): Batch {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const load = (kind: number, data: BufferSource) => {
      gl.bindBuffer(kind, gl.createBuffer());
      gl.bufferData(kind, data, gl.STATIC_DRAW);
    };
    load(gl.ARRAY_BUFFER, new Float32Array(mesh.points));
    [[0, 4, 0], [1, 3, 16]].forEach(([at, size, offset]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset);
    });
    load(gl.ARRAY_BUFFER, new Float32Array(parts));
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(2 + i);
      gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.vertexAttribDivisor(2 + i, 1);
    }
    load(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.index));
    gl.bindVertexArray(common_);
    return { vao, length: mesh.index.length, count: parts.length / 20 };
  }
  function programs() {
    const shade = program("machine/shade", shape, nothing),
      light = program("machine/light", shape, `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n${common}${metal}`);
    return shade && light ? { shade, light } : undefined;
  }
  function open() {
    if (!plates.length) build();
    return {
      batches: [batch(sheet(), plates), batch(tube(), turned), batch(worker(), crowd), batch(slab, [4, -1, 0, 0, ...Array(11).fill(0), M.board, 0, 0, 0, 0])],
      shade: page(SHADE, SHADE, gl.DEPTH_COMPONENT24, gl.NEAREST, true),
    };
  }
  function show(w: number, h: number, jitter: [number, number], rig: Rig, inputs: () => void) {
    const p = programs()!,
      k = (kit ??= open());
    const values = rig.uniforms();
    const pose = () => {
      for (const [name, size, data] of values) {
        const at = uniform(name);
        if (at) gl[`uniform${size}fv`](at, data);
      }
    };
    const draw = () => {
      for (const b of k.batches) {
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.length, gl.UNSIGNED_SHORT, 0, b.count);
      }
      gl.bindVertexArray(common_);
    };
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, k.shade.fbo);
    gl.viewport(0, 0, SHADE, SHADE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    use(p.shade);
    pose();
    gl.uniform3fv(uniform("cam") ?? null, values.find(([name]) => name === "lamp")![2]);
    num("zoom", LAMP);
    num("solid", 1);
    gl.uniform2f(uniform("span") ?? null, 1, 1);
    gl.uniform2f(uniform("shift") ?? null, 0, 0);
    draw();

    const film = screen(0, w, h),
      least = Math.min(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, FAR);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(p.light);
    inputs();
    num("zoom", ZOOM);
    num("solid", 0);
    gl.uniform2f(uniform("span") ?? null, w / least, h / least);
    gl.uniform2f(uniform("shift") ?? null, (-2 * jitter[0]) / w, (-2 * jitter[1]) / h);
    sampler("dark", k.shade.tex, 6);
    draw();
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.one.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  return { prepare: () => !!programs(), weave: () => {}, show, hang: () => sampler("shot", films[0]!.one.tex, 5) };
}
