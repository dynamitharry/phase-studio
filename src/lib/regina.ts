import { score } from "./score";
import {
  add, chance, clamp, cross, dot, follow, label, look, parts, project, quick, slow, smooth, unit,
  type Part, type Rig, type V,
} from "./rig";
// Regina: an ant queen built like a machine, walking across a circuit board.
// Her armour is a few hundred plates that open when the song asks for it. This
// file moves the body. `forge.ts` builds the plates and `board.ts` lights them.
export const ZOOM = 2.4,
  LAMP = 1.75,
  TAPS = 8,
  HALF = 15; // the board repeats after twice this distance
/** Rigid parts, each with an origin and three axes. */
export const BONE = { head: 0, thorax: 1, waist: 2, gaster: 3, legs: 4, feelers: 22, jaws: 34, wings: 36 };
export const BONES = 40;
export const SIZE = { head: 0.78, thorax: 1.2, waist: 0.3, gaster: 2.15, thigh: 1.0, shin: 1.12, foot: 0.42, scape: 0.72, bead: 0.17, jaw: 0.5, wing: 2.5 };

export const joints = new Float32Array(BONES * 12),
  gates = new Float32Array(8), // how far each part is open: head, thorax, gaster, legs, wings
  taps = new Float32Array(TAPS * 4).fill(-9), // part, place along it, strength, age
  runs = new Float32Array(TAPS * 4).fill(99), // light along the board: where from, age, strength, lane
  cores = new Float32Array(8), // two glowing hearts
  walk = new Float32Array(4), // distance, march, focus, turn of the gears
  cam = new Float32Array(12),
  lamp = new Float32Array(12);
const soft = { slow: 0, wing: 0, vWing: 0, open: 0, vOpen: 0, drop: 0, vDrop: 0, jaw: 0, nod: 0, vNod: 0, bass: 0, feel: 0, twitch: 0 };
const STRIDE = 0.62; // board covered per beat
let phase = 0,
  heard = 0,
  tap = 0,
  run = 0,
  born = true;
// Two sets of three feet take turns, one set on every beat.
const plan = [0.62, 0.02, -0.62].flatMap((x, row) =>
  [1, -1].map((side) => ({ side, row, hip: [x * 0.62 + 0.06, -0.16, side * 0.2] as V, rest: [x * 1.75 + (row === 0 ? 0.42 : row === 2 ? -0.35 : 0), 0, side * (row === 1 ? 1.32 : 1.05)] as V, set: (row + (side > 0 ? 0 : 1)) % 2 })),
);
export const feet = plan.map(() => new Float32Array(3));

function bone(i: number, o: V, x: V, y: V) {
  const X = unit(x),
    Z = unit(cross(X, y)),
    Y = cross(Z, X);
  joints.set([...X, o[0], ...Y, o[1], ...Z, o[2]], i * 12);
}
const swing = (yaw: number, pitch: number): V => [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];
const from = (i: number, v: V): V => {
  const m = joints.subarray(i * 12, i * 12 + 12);
  return [0, 1, 2].map((c) => m[3 + c * 4] + m[c] * v[0] + m[4 + c] * v[1] + m[8 + c] * v[2]) as V;
};
const spring = (key: "wing" | "open" | "drop" | "nod", to: number, w: number, z: number, s: number) => {
  const v = ("v" + key[0].toUpperCase() + key.slice(1)) as "vWing";
  soft[v] += ((to - soft[key]) * w * w - 2 * z * w * soft[v]) * s;
  soft[key] += soft[v] * s;
};

// The journey of the eye: where it is, what it looks at. Close, then far, then close.
const shots: [V, V][] = [
  [[3.7, 0.8, 3.6], [0.15, 0.85, 0]],
  [[3.0, 1.35, 1.0], [1.2, 1.0, 0.08]],
  [[2.3, 0.3, 3.7], [0.1, 0.85, 0]],
  [[0.75, 2.05, 1.6], [0.05, 1.15, 0]],
  [[-1.2, 4.3, 3.9], [-0.35, 0.5, 0]],
  [[-3.9, 1.85, 2.9], [-1.0, 0.95, 0]],
  [[-1.3, 0.4, 4.4], [-0.4, 0.85, 0]],
];
const glide = (k: number, u: number, of: 0 | 1): V => {
  const at = (i: number) => shots[((i % shots.length) + shots.length) % shots.length][of];
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u ** 3)) as V;
};

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  const { playing } = score,
    now = score.cycle();
  let gone = (now - heard) * 4;
  heard = now;
  if (!playing || dt <= 0 || gone < 0 || gone > 1.2) gone = 0;
  phase += gone;
  if (playing && dt > 0) {
    // Ease back onto the beat after a jump in the song, without walking backwards.
    const slip = ((((now * 4 - phase) % 2) + 3) % 2) - 1;
    phase += Math.max(slip * (1 - Math.exp(-dt * 4)), -gone * 0.6);
  }
  if (born) {
    phase = ((now * 4) % 2 + 2) % 2;
    born = false;
  }
  for (let i = 0; i < TAPS; i++) {
    taps[i * 4 + 3] += dt;
    runs[i * 4 + 1] += dt;
  }
  soft.jaw *= Math.exp(-dt * 7);
  soft.bass *= Math.exp(-dt * 3.2);
  soft.feel *= Math.exp(-dt * 6);
  follow(dt, (p: Part, k) => {
    const n = parts.indexOf(p),
      low = Math.min(...p.pitch),
      high = Math.max(...p.pitch),
      u = high > low ? (p.pitch[k] - low) / (high - low) : chance(k + n * 7);
    runs.set([n === 0 ? 0 : 1.2 - u * 2.4, 0, p.hit, Math.floor(chance(k * 3 + n * 11) * 30) - 15], run * 4);
    run = (run + 1) % TAPS;
    if (n === 0) {
      soft.vDrop -= 0.9 * p.hit;
      soft.vNod -= 1.1 * p.hit;
      return;
    }
    if (p === quick) soft.feel = Math.min(1, soft.feel + 0.7 * p.hit);
    if (n === 1) soft.bass = Math.min(1.2, soft.bass + 0.8 * p.hit);
    if (n % 3 === 0) soft.jaw = Math.max(soft.jaw, p.hit);
    // Each track lifts plates on its own part of her, low notes in front.
    const part = [2, 2, 1, 0, 3][n % 5];
    taps.set([part, 0.12 + 0.76 * u, p.hit, 0], tap * 4);
    tap = (tap + 1) % TAPS;
  });
  soft.twitch += (soft.feel - soft.twitch) * (1 - Math.exp(-dt * 11));
  // Every eighth cycle she unfolds completely.
  const turn = ((now % 8) + 8) % 8,
    great = playing && turn > 5.9 && turn < 7.7 ? 1 : 0;
  soft.slow += ((slow?.held ? 1 : 0) - soft.slow) * (1 - Math.exp(-dt * 1.6));
  for (let left = dt; left > 1e-5; left -= 1 / 120) {
    const s = Math.min(left, 1 / 120);
    spring("wing", great, 3.4, 0.62, s);
    spring("open", Math.max(great, 0.24 * soft.slow + 0.1 * swell), 4.2, 0.6, s);
    spring("drop", 0, 13, 0.4, s);
    spring("nod", 0, 9, 0.38, s);
  }
  const open = clamp(soft.open, 0, 1.15);
  gates.set([open * 0.85, open, open, open * 0.5, clamp(soft.wing, 0, 1.08)]);

  // ------------------------------------------------------------- the body
  const sway = Math.sin(phase * Math.PI),
    pump = Math.cos(phase * Math.PI * 2);
  const base: V = [0.02 * pump, 1.06 + 0.12 * great * clamp(soft.wing) - 0.022 * pump + 0.2 * soft.drop, 0.035 * sway];
  bone(BONE.thorax, add(base, [-0.6, -0.03, 0]), [1, 0.07 + 0.02 * pump, 0.04 * sway], [0, 1, 0.05 * sway]);
  const neck = from(BONE.thorax, [SIZE.thorax * 0.97, 0.03, 0]);
  const gaze = 0.16 * Math.sin(flow * 0.31) + 0.05 * sway;
  bone(BONE.head, neck, swing(gaze, -0.38 + 0.3 * soft.nod + 0.06 * Math.sin(flow * 0.43)), [0, 1, 0.06 * Math.sin(flow * 0.27)]);
  const hip = from(BONE.thorax, [0.02, -0.02, 0]);
  bone(BONE.waist, hip, [-1, 0.12, 0], [0, 1, 0]);
  const tail = add(hip, [-0.27, 0.05, 0]);
  bone(BONE.gaster, tail, swing(Math.PI + 0.07 * sway + 0.05 * Math.sin(flow * 0.23), 0.16 + 0.035 * pump + 0.12 * soft.wing - 0.1 * soft.drop), [0, 1, -0.05 * sway]);

  plan.forEach((leg, i) => {
    const t = (((phase - leg.set) % 2) + 2) % 2, // lands on its beat, then stands for one
      half = STRIDE * 0.5;
    let x = half - t * STRIDE,
      y = 0;
    if (t > 1.18) {
      const s = (t - 1.18) / 0.82,
        g = s * s * (3 - 2 * s);
      x = half - 1.18 * STRIDE + g * 1.18 * STRIDE;
      y = 0.3 * Math.sin(Math.PI * s ** 0.85) ** 1.2;
    }
    const foot: V = [leg.rest[0] + x + 0.2, y, leg.rest[2]];
    feet[i].set(foot);
    const root = from(BONE.thorax, add([SIZE.thorax * 0.5, 0, 0], leg.hip));
    const ankle = add(foot, add([(foot[0] - root[0]) * -0.16, 0.24, -leg.side * 0.17], [0, 0.1 * y, 0]));
    const line = add(ankle, root, -1),
      far = clamp(Math.hypot(...line), 0.2, SIZE.thigh + SIZE.shin - 0.01),
      along = unit(line);
    const a = (SIZE.thigh ** 2 - SIZE.shin ** 2 + far * far) / (2 * far),
      off = Math.sqrt(Math.max(0, SIZE.thigh ** 2 - a * a));
    const up: V = [0.1 * (1 - leg.row), 1, 0],
      side = unit(add(up, along, -dot(up, along)));
    const knee = add(add(root, along, a), side, off);
    const outward: V = [0, 0.3, leg.side];
    bone(BONE.legs + i * 3, root, add(knee, root, -1), [0, 1, 0]);
    bone(BONE.legs + i * 3 + 1, knee, add(ankle, knee, -1), outward);
    bone(BONE.legs + i * 3 + 2, ankle, add(foot, ankle, -1), outward);
  });

  [1, -1].forEach((side, i) => {
    // Feelers read the air. Quick notes make them twitch.
    const t = flow * 1.1 + i * 2,
      lift = 0.75 + 0.18 * Math.sin(t) + 0.26 * soft.twitch;
    let at = from(BONE.head, [SIZE.head * 0.62, 0.17, side * 0.14]),
      yaw = side * (0.62 + 0.15 * Math.sin(t * 0.7)) + gaze,
      pitch = lift;
    for (let k = 0; k < 6; k++) {
      const d = swing(yaw, pitch);
      bone(BONE.feelers + i * 6 + k, at, d, [0.02, 1, 0.01]);
      at = add(at, d, k ? SIZE.bead : SIZE.scape);
      pitch -= (k ? 0.15 : 0.95) + 0.09 * Math.sin(t * 2.1 - k * 0.7) - 0.09 * soft.twitch;
      yaw -= side * (k ? 0.08 : 0.25) + 0.05 * Math.sin(t * 1.7 - k);
    }
    const gape = 0.3 + 0.5 * soft.jaw + 0.35 * open + 0.05 * Math.sin(flow * 2 + 1);
    const root = from(BONE.head, [SIZE.head * 0.92, -0.05, side * 0.15]);
    const out = from(BONE.head, [SIZE.head * 0.92 + Math.cos(gape), -0.05 - 0.12, side * (0.15 + Math.sin(gape))]);
    bone(BONE.jaws + i, root, add(out, root, -1), [0, 1, 0]);
    // Two pairs of wings, folded along the back until she unfolds.
    for (let k = 0; k < 2; k++) {
      const g = clamp(soft.wing, 0, 1.1),
        beat = Math.sin(phase * Math.PI - k * 0.6) * 0.09 * g;
      const spread = side * (Math.PI - (0.12 + g * (k ? 0.95 : 1.42)));
      const at = from(BONE.thorax, [SIZE.thorax * (k ? 0.3 : 0.52), 0.2, side * 0.17]);
      const d = swing(spread, 0.12 + 0.34 * g + beat);
      bone(BONE.wings + i * 2 + k, at, d, [0.55 * g, 1, 0.35 * g * side]);
    }
  });

  const heart = from(BONE.thorax, [SIZE.thorax * 0.5, 0, 0]),
    belly = from(BONE.gaster, [SIZE.gaster * 0.45, 0, 0]);
  cores.set([...heart, 0.35 + 0.9 * open + 0.5 * swell, ...belly, 0.3 + 0.7 * open + 1.1 * soft.bass]);

  // ---------------------------------------------------------- eye and lamp
  const wide = w / Math.min(w, h),
    trip = flow * 0.062,
    k = Math.floor(trip),
    u = trip - k;
  // Linger on each view, then travel.
  const ease = u + 0.9 * (smooth(0, 1, u) - u);
  let eye = glide(k, ease, 0);
  const aim = glide(k, ease, 1);
  eye = add(aim, add(eye, aim, -1), Math.max(1, 1.45 / wide) * (1 + 0.16 * clamp(soft.wing)));
  look(cam, eye, aim);
  walk.set([phase * STRIDE, phase, Math.hypot(...add(eye, aim, -1)) - 0.12, phase * 0.5]);
  look(lamp, [1.9, 6.2, -3.6], [-0.3, 0.4, 0]);

  const spots: V[] = [belly, heart, from(BONE.head, [0.4, 0.15, 0]), from(BONE.legs + 3, [0.1, 0, 0]), from(BONE.legs + 13, [0, 0, 0])];
  let n = 0;
  parts.forEach((p, i) => {
    p.at = i === 0 ? from(BONE.legs + 1, [0, 0, 0]) : p === quick ? from(BONE.feelers + 1, [0, 0, 0]) : spots[n++ % spots.length];
  });
}

export const rig: Rig = {
  live,
  enter: () => {
    born = true;
    Object.assign(soft, { open: 0, vOpen: 0, wing: 0, vWing: 0 });
  },
  uniforms: () => [
    ["joints", 4, joints],
    ["gates", 1, gates],
    ["taps", 4, taps],
    ["runs", 4, runs],
    ["cores", 4, cores],
    ["walk", 4, walk],
    ["cam", 3, cam],
    ["lamp", 3, lamp],
  ],
  label: (c, w, h, bands) => label(c, w, h, bands, cam, ZOOM),
};

let clock = 0;
/** Line drawing for browsers without WebGL 2. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number, bands: Float32Array) {
  const dt = clamp(time - clock, 0, 0.07);
  clock = time;
  live(dt, time * 0.8, 0.3, w, h);
  c.lineCap = c.lineJoin = "round";
  const line = (points: V[], thick: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.lineWidth = thick;
    c.beginPath();
    for (const p of points) c.lineTo(...(project(p, cam, ZOOM, w, h) as [number, number]));
    c.stroke();
  };
  const rings = (i: number, long: number, wide: number, high: number, count: number, gate: number) => {
    for (let k = 1; k < count; k++) {
      const u = k / count,
        r = Math.sin(Math.PI * u) ** 0.6 * (1 + 0.25 * gate);
      line(Array.from({ length: 29 }, (_, j) => from(i, [u * long * (1 + 0.12 * gate), Math.cos((j / 14) * Math.PI) * high * r, Math.sin((j / 14) * Math.PI) * wide * r])), 1.6, 0.35 + 0.5 * chance(k + i));
    }
  };
  rings(BONE.gaster, SIZE.gaster, 0.62, 0.58, 13, gates[2]);
  rings(BONE.thorax, SIZE.thorax, 0.34, 0.4, 8, gates[1]);
  rings(BONE.head, SIZE.head, 0.4, 0.28, 7, gates[0]);
  const root = (i: number): V => from(i, [0, 0, 0]);
  for (let i = 0; i < 6; i++) line([root(4 + i * 3), root(5 + i * 3), root(6 + i * 3), [feet[i][0], feet[i][1], feet[i][2]]], 3.5, 0.95);
  for (let i = 0; i < 2; i++) {
    line(Array.from({ length: 6 }, (_, k) => root(BONE.feelers + i * 6 + k)), 2, 0.9);
    line([root(BONE.jaws + i), from(BONE.jaws + i, [SIZE.jaw, 0, 0])], 3, 0.9);
    for (let k = 0; k < 2; k++)
      for (const z of [-0.3, 0, 0.3]) line([root(BONE.wings + i * 2 + k), from(BONE.wings + i * 2 + k, [SIZE.wing * gates[4], 0, z * gates[4]])], 1.3, 0.6 * gates[4]);
  }
  c.globalAlpha = 1;
  rig.label(c, w, h, bands);
}
