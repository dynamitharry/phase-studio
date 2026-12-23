import { score } from "./score";
import {
  add, chance, clamp, dot, follow, label, look, parts, project, quick, slow, smooth, unit,
  type Part, type Rig, type V,
} from "./rig";
// The dancer inside the silk. Nobody ever sees it: it exists only as twenty-two
// tapered bones that the cloth falls over. It moves between poses in time with
// the song, and every joint follows on its own spring, so hips lead and hands
// arrive last.
export const ZOOM = 2.25,
  LAMP = 2.1, // zoom of the lamp's own view, which holds the shadows
  BONES = 22,
  WAVES = 4;

// ------------------------------------------------------------------ channels
// A pose is a list of numbers, so that it can be blended and mirrored.
// Hands are given from the breastbone in the chest's own frame; x is the
// dancer's left, y up and z forward. A leg can leave the floor by `kick`.
type Pose = {
  hip: V;
  spine: V; // forward, sideways, twist
  head: V; // the same, on top of the spine
  left: V;
  right: V;
  stance: V; // width, left foot forward, right foot forward
  leg: V; // where the lifted foot goes, seen from the hip on the left side
  kick: number;
};
const still: Pose = { hip: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], left: [0.5, -0.3, 0.1], right: [-0.5, -0.3, 0.1], stance: [0.13, 0, 0], leg: [0.1, -0.5, 0.2], kick: 0 };
const poses: Partial<Pose>[] = [
  // Open, looking up and away.
  { hip: [0.04, -0.03, 0], spine: [-0.18, 0.1, 0.15], head: [-0.25, 0.15, 0.3], left: [0.62, 0.16, 0.12], right: [-0.6, 0.02, 0.2], stance: [0.16, 0.12, -0.1] },
  // One hand to the ceiling, the whole side open.
  { hip: [-0.1, -0.02, 0], spine: [-0.1, -0.34, 0.1], head: [-0.2, -0.25, 0.25], left: [0.16, 0.68, 0.06], right: [-0.56, -0.12, 0.22], stance: [0.2, 0.05, -0.05] },
  // Both arms overhead, arched.
  { hip: [0, 0.05, 0.05], spine: [-0.34, 0.04, 0], head: [-0.42, 0, 0.1], left: [0.26, 0.66, -0.02], right: [-0.22, 0.68, 0.04], stance: [0.09, 0.1, -0.1] },
  // Contraction: hollow, arms round.
  { hip: [0, -0.2, -0.12], spine: [0.58, 0.06, -0.12], head: [0.4, 0.05, 0], left: [0.3, 0, 0.52], right: [-0.26, 0.1, 0.54], stance: [0.17, 0.16, -0.12] },
  // Arabesque.
  { hip: [-0.06, 0.02, 0.05], spine: [0.36, -0.05, 0.12], head: [-0.4, 0, 0], left: [0.2, 0.36, 0.55], right: [-0.52, 0.16, -0.34], stance: [0.05, 0, 0], leg: [0.12, -0.12, -0.72], kick: 1 },
  // Deep lunge, one long diagonal from hand to hand.
  { hip: [0.26, -0.3, 0], spine: [0.05, -0.3, 0.2], head: [-0.12, -0.2, 0.55], left: [0.5, 0.44, 0.1], right: [-0.56, -0.3, -0.06], stance: [0.42, 0.05, -0.05] },
  // Back bend with the chest offered to the light.
  { hip: [0, -0.1, 0.16], spine: [-0.62, 0.12, 0.05], head: [-0.5, 0.1, 0], left: [0.6, 0.18, -0.2], right: [-0.58, 0.26, -0.16], stance: [0.18, 0.18, -0.14] },
  // Spiral: one arm across, one behind.
  { hip: [0.05, -0.1, 0], spine: [0.08, 0.16, 0.75], head: [-0.05, 0.1, 0.5], left: [-0.2, 0.3, 0.5], right: [-0.36, -0.12, -0.42], stance: [0.16, 0.14, -0.16] },
  // Wings.
  { hip: [0, 0.03, 0.02], spine: [-0.22, 0, 0], head: [-0.3, 0, 0], left: [0.5, 0.5, 0.02], right: [-0.5, 0.5, 0.02], stance: [0.12, 0.08, -0.08] },
  // Low, with one arm asking.
  { hip: [-0.05, -0.42, -0.05], spine: [0.22, 0.12, -0.2], head: [-0.5, 0, 0.1], left: [0.24, 0.56, 0.36], right: [-0.5, -0.24, 0.24], stance: [0.24, 0.24, -0.22] },
  // The knee drawn up high.
  { hip: [-0.08, 0.02, 0], spine: [0.1, 0.1, -0.25], head: [-0.15, 0.1, -0.2], left: [0.58, 0.24, 0.2], right: [-0.3, 0.6, 0.18], stance: [0.05, 0, 0], leg: [0.16, -0.36, 0.42], kick: 1 },
];
const flat = (p: Partial<Pose>) => {
  const q = { ...still, ...p };
  return [...q.hip, ...q.spine, ...q.head, ...q.left, ...q.right, ...q.stance, ...q.leg, q.kick];
};
const mirror = (p: Partial<Pose>): Partial<Pose> => {
  const q = { ...still, ...p },
    x = (v: V): V => [-v[0], v[1], v[2]],
    s = (v: V): V => [v[0], -v[1], -v[2]];
  return { ...q, hip: x(q.hip), spine: s(q.spine), head: s(q.head), left: x(q.right), right: x(q.left), stance: [q.stance[0], q.stance[2], q.stance[1]], leg: q.leg };
};
// Even entries lift the left leg, odd ones the right.
const book = poses.flatMap((p) => [flat(p), flat(mirror(p))]);
const SIZE = book[0].length;
// How eagerly each channel follows, and how much it swings past.
const eager = [...Array(3).fill(1.15), ...Array(3).fill(1), ...Array(3).fill(0.8), ...Array(6).fill(0.86), ...Array(3).fill(1), ...Array(3).fill(1.05), 1.1];
const firm = [...Array(3).fill(0.9), ...Array(3).fill(0.82), ...Array(3).fill(0.75), ...Array(6).fill(0.68), ...Array(3).fill(1), ...Array(3).fill(0.85), 0.95];

// --------------------------------------------------------------------- state
export const bones = new Float32Array(BONES * 8), // both ends of each bone, with radius
  moves = new Float32Array(BONES * 6), // how fast those ends travel
  anchors = new Float32Array(24), // crown, waist, shoulders and fingertips, with how firmly they hold
  frame = new Float32Array(4), // waist, and which way it faces
  sides = new Float32Array([0, 1, 0, 0, 1, 0]), // the upper side of each arm, carried along as it turns
  wind = new Float32Array(4), // steady wind, and lift
  waves = new Float32Array(WAVES * 4).fill(99), // where, age, strength
  touch = new Float32Array(4), // ripple, glitter, warmth, how much body there is
  cam = new Float32Array(12),
  lamp = new Float32Array(12),
  heart = new Float32Array(3);
const at = Float32Array.from(book[0]),
  speed = new Float32Array(SIZE);
const soft = { rise: 0, vRise: 0, solid: 1, yaw: 0, vYaw: 0, drop: 0, vDrop: 0, left: 0, vLeft: 0, right: 0, vRight: 0, breath: 0, x: 0, z: 0 };
const aims = { left: 0, right: 0 };
let turns = 0, // whole turns danced so far
  spun = -1,
  quiet = 9,
  wave = 0,
  beat = 0,
  heard = 0,
  born = true,
  leg = 0; // which leg the pose lifts: 1 left, -1 right
const feet = [0, 1].map((i) => ({ from: [i ? -0.13 : 0.13, 0, 0] as V, now: [i ? -0.13 : 0.13, 0, 0] as V, step: -1 }));
export const pose = { feet, soft, beat: () => beat };

/** The silk starts on the floor every time the scene is entered. */
export function rest() {
  Object.assign(soft, { rise: 0, vRise: 0, solid: 1 });
  born = true;
  quiet = 9;
}

/** Roll, then bend forward, then turn. */
function turned(v: V, yaw: number, pitch: number, roll: number): V {
  let [x, y, z] = v;
  let c = Math.cos(roll),
    s = Math.sin(roll);
  [x, y] = [c * x - s * y, s * x + c * y];
  c = Math.cos(pitch);
  s = Math.sin(pitch);
  [y, z] = [c * y - s * z, s * y + c * z];
  c = Math.cos(yaw);
  s = Math.sin(yaw);
  return [c * x + s * z, y, c * z - s * x];
}
/** The joint between two bones that reach from a towards b, bent towards `pole`. */
function bend(a: V, b: V, one: number, two: number, pole: V): [V, V] {
  const line = add(b, a, -1),
    far = clamp(Math.hypot(...line), 0.12, (one + two) * 0.995),
    along = unit(line);
  const x = (one * one - two * two + far * far) / (2 * far),
    off = Math.sqrt(Math.max(0, one * one - x * x));
  const side = unit(add(pole, along, -dot(pole, along)));
  return [add(add(a, along, x), side, off), add(a, along, far)];
}
const push = (key: "rise" | "drop" | "left" | "right" | "yaw", to: number, w: number, z: number, s: number) => {
  const v = ("v" + key[0].toUpperCase() + key.slice(1)) as "vRise";
  soft[v] += ((to - soft[key]) * w * w - 2 * z * w * soft[v]) * s;
  soft[key] += soft[v] * s;
};
/** Which pose belongs to a half cycle. The same song always gets the same dance. */
function choose(n: number) {
  const pick = (k: number) => Math.floor(chance(k * 3 + 5) * poses.length);
  let a = pick(n);
  if (a === pick(n - 1)) a = (a + 1 + Math.floor(chance(n) * 3)) % poses.length;
  return a * 2 + (chance(n * 7 + 2) < 0.5 ? 0 : 1);
}

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  const { playing, cps } = score,
    now = score.cycle();
  const jumped = Math.abs(now - heard) > 0.3;
  heard = now;
  beat = now * 4;
  for (let i = 0; i < WAVES; i++) waves[i * 4 + 1] += dt;
  touch[0] *= Math.exp(-dt * 5);
  touch[1] *= Math.exp(-dt * 3.2);
  let any = false;
  follow(dt, (p: Part, k) => {
    const low = Math.min(...p.pitch),
      high = Math.max(...p.pitch),
      u = high > low ? (p.pitch[k] - low) / (high - low) : 0.5;
    const n = parts.indexOf(p);
    any = true;
    if (n === 0) {
      // The weight lands, and a wave runs out through the cloth.
      soft.vDrop -= 0.75 * p.hit;
      waves.set([0, 0, p.hit, 0], wave * 4);
      wave = (wave + 1) % WAVES;
    } else if (p === quick) {
      touch[0] = Math.min(1, touch[0] + 0.5 * p.hit);
      touch[1] = Math.min(1, touch[1] + 0.55 * p.hit);
    } else if (p !== slow) {
      if (n % 2) aims.left = u - 0.4;
      else aims.right = u - 0.4;
      if (parts.length < 6) aims[n % 2 ? "right" : "left"] *= 0.6;
    }
  });
  if (any || parts.some((p) => p.held)) quiet = 0;
  else quiet += dt;

  // One pose every half cycle, set in motion early enough to arrive on the beat.
  const early = Math.min(0.2, 0.36 * cps),
    n = Math.floor((now + early) * 2),
    long = 0.5 / cps;
  const index = choose(n),
    goal = book[index];
  // Whole turns: one in every fourth cycle, alternately left and right.
  const bar = Math.floor(now + early);
  if (playing && dt > 0 && bar !== spun) {
    if (((bar % 4) + 4) % 4 === 3 && !jumped && soft.rise > 0.8) turns += Math.floor(bar / 4) % 2 ? -1 : 1;
    spun = bar;
  }
  const spinning = Math.abs(turns * Math.PI * 2 - soft.yaw) > 0.9;
  // Now and then the body lets go, and for a cycle and a half there is only wind.
  const part = ((now % 16) + 16) % 16,
    gone = playing && part > 14.4 && part < 15.7;
  soft.solid += ((gone ? 0 : 1) - soft.solid) * (1 - Math.exp(-dt * (gone ? 3.5 : 2.2)));
  const facing = turns * Math.PI * 2 + 0.55 * Math.sin(now * 0.9) + 0.35 * Math.sin(now * 0.37 + 1);
  const rate = clamp((Math.PI * 1.75) / long, 3.2, 9);
  for (let left = dt; left > 1e-5; left -= 1 / 120) {
    const s = Math.min(left, 1 / 120);
    for (let i = 0; i < SIZE; i++) {
      const f = rate * eager[i];
      let to = goal[i];
      if (spinning && i === 10) to = 0.24;
      if (spinning && i === 13) to = 0.3;
      if (spinning && i === SIZE - 1) to = 0;
      speed[i] += ((to - at[i]) * f * f - 2 * firm[i] * f * speed[i]) * s;
      at[i] += speed[i] * s;
    }
    push("rise", quiet < Math.max(1.2, 1 / cps) ? 1 : 0, 2.1, 0.92, s);
    push("drop", 0, 11, 0.42, s);
    push("left", aims.left, 5.5, 0.7, s);
    push("right", aims.right, 5.5, 0.7, s);
    push("yaw", facing, clamp(rate * 0.36, 1.5, 2.6), 0.95, s);
  }
  soft.breath += ((slow?.held ? 1 : 0.1) - soft.breath) * (1 - Math.exp(-dt * 1.5));
  soft.x = 0.34 * Math.sin(now * 0.61) + 0.12 * Math.sin(now * 1.7);
  soft.z = 0.24 * Math.sin(now * 0.43 + 2);
  leg = goal[SIZE - 1] ? (index % 2 ? -1 : 1) : leg;

  // ------------------------------------------------------------- the body
  const yaw = soft.yaw,
    sway = Math.sin(beat * Math.PI * 0.5),
    pulse = Math.cos(beat * Math.PI * 2);
  const sink = (1 - soft.rise) * -2;
  const [pitch, roll, twist] = [at[3], at[4] + 0.05 * sway, at[5]];
  const floor: V = [soft.x, sink, soft.z];
  const put = (v: V, y = yaw): V => add(floor, turned(v, y, 0, 0));
  const pelvis = put([at[0] + 0.045 * sway, 0.93 + at[1] + 0.3 * soft.drop - 0.018 * pulse, at[2]]);
  const seat = (v: V) => add(pelvis, turned(v, yaw + twist * 0.15, pitch * 0.25, -roll * 0.35));
  const waist = add(pelvis, turned([0, 0.2, 0], yaw + twist * 0.4, pitch * 0.45, roll * 0.5));
  const chestTurn: [number, number, number] = [yaw + twist, pitch + 0.02 * pulse, roll];
  const chest = add(waist, turned([0, 0.13, 0.01], yaw + twist * 0.7, pitch * 0.8, roll * 0.8));
  const torso = (v: V) => add(chest, turned(v, ...chestTurn));
  const breast = torso([0, 0.15, 0.02]);
  const neck = torso([0, 0.2, 0]);
  const headTurn: [number, number, number] = [yaw + twist + at[8], pitch * 0.75 + at[6] - 0.25 * soft.drop, roll * 0.8 + at[7]];
  const face = (v: V) => add(neck, turned(add([0, 0.12, 0.02], v), ...headTurn));

  const arm = (side: number, i: number, lift: number) => {
    const shoulder = torso([side * 0.165, 0.15 + 0.05 * clamp(at[i + 1] * 1.4), 0]);
    const t = now * 1.7 + side;
    const to: V = [at[i] + 0.04 * Math.sin(t * 2.3), at[i + 1] + 0.42 * lift + 0.05 * Math.sin(t * 1.9 + 2), at[i + 2] + 0.05 * Math.sin(t * 1.3)];
    const target = add(breast, turned(to, ...chestTurn));
    // Elbows stay below and behind the hand, except when it is raised.
    const pole = turned([side * 0.6, to[1] > 0.4 ? 0.1 : -0.7, -0.45], ...chestTurn);
    const [elbow, wrist] = bend(shoulder, target, 0.285, 0.265, pole);
    const along = unit(add(wrist, elbow, -1));
    const finger = add(wrist, unit(add(along, [0, -0.35 + 0.5 * lift, 0])), 0.15);
    return { shoulder, elbow, wrist, finger };
  };
  const left = arm(1, 9, soft.left),
    right = arm(-1, 12, soft.right);

  [left, right].forEach((a, i) => {
    const l = unit(add(a.wrist, a.shoulder, -1)),
      was: V = [sides[i * 3], sides[i * 3 + 1] + 0.6 * dt, sides[i * 3 + 2]];
    sides.set(unit(add(was, l, -dot(was, l))), i * 3);
  });

  // The feet take turns. Each one lands on its beat and stays there until its next step.
  const limbs = feet.map((foot, i) => {
    const side = i ? -1 : 1;
    const home = add(put([side * at[15], 0, at[i ? 17 : 16]]), [0, -sink, 0]);
    const count = Math.floor((beat - i) / 2),
      t = (((beat - i) % 2) + 2) % 2;
    if (born || jumped) {
      foot.now = home;
      foot.from = home;
      foot.step = count;
    } else if (count !== foot.step) {
      foot.step = count;
      foot.from = foot.now = [foot.now[0], 0, foot.now[2]];
    }
    const go = smooth(1.15, 2, t);
    if (go > 0 && dt > 0) {
      const p = add(foot.from, add(home, foot.from, -1), go);
      const far = Math.hypot(home[0] - foot.from[0], home[2] - foot.from[2]);
      foot.now = [p[0], Math.sin(go * Math.PI) * Math.min(0.14, 0.03 + far * 0.3), p[2]];
    }
    const hip = seat([side * 0.095, -0.05, 0]);
    const up = leg === side ? clamp(at[SIZE - 1]) : 0;
    const high = add(hip, turned([side * at[18], at[19], at[20]], yaw, 0, 0));
    const planted = add(foot.now, [0, sink + 0.09, 0]);
    const ankle = add(planted, add(high, planted, -1), up);
    const knees = turned([side * 0.28, 0.1, 1], yaw + twist * 0.1, 0, 0);
    const [knee, end] = bend(hip, ankle, 0.45, 0.44, knees);
    const toe = add(end, turned([side * 0.05, -0.05 - 0.1 * up, 0.15 - 0.22 * up * (at[20] < 0 ? 1 : 0)], yaw, 0, 0));
    return { hip, knee, end, toe };
  });
  const [l, r] = limbs;

  const old = born ? undefined : bones.slice();
  let k = 0;
  const bone = (a: V, b: V, ra: number, rb = ra) => {
    const m = soft.solid;
    bones.set([...a, ra * m, ...b, rb * m], k++ * 8);
  };
  bone(face([0, 0.07, -0.035]), face([0, 0.05, 0.015]), 0.092, 0.088);
  bone(face([0, 0.03, 0.04]), face([0, -0.055, 0.055]), 0.062, 0.036);
  bone(face([0, 0.035, 0.095]), face([0, 0, 0.115]), 0.012, 0.017);
  bone(neck, face([0, -0.02, -0.02]), 0.056, 0.052);
  bone(left.shoulder, neck, 0.052, 0.06);
  bone(right.shoulder, neck, 0.052, 0.06);
  bone(torso([0.055, 0.1, 0.02]), torso([0.045, -0.06, 0.015]), 0.105, 0.092);
  bone(torso([-0.055, 0.1, 0.02]), torso([-0.045, -0.06, 0.015]), 0.105, 0.092);
  bone(torso([0.07, 0.06, 0.075]), torso([-0.07, 0.06, 0.075]), 0.06);
  bone(chest, waist, 0.108, 0.096);
  bone(waist, seat([0, 0.03, 0]), 0.098, 0.122);
  bone(seat([0.07, -0.01, -0.02]), seat([-0.07, -0.01, -0.02]), 0.118);
  for (const a of [left, right]) {
    bone(a.shoulder, a.elbow, 0.05, 0.038);
    bone(a.elbow, a.wrist, 0.038, 0.026);
    bone(a.wrist, a.finger, 0.028, 0.018);
  }
  for (const a of [l, r]) {
    bone(a.hip, a.knee, 0.088, 0.054);
    bone(a.knee, a.end, 0.054, 0.034);
  }
  if (dt > 0)
    for (let i = 0; i < BONES; i++)
      for (let e = 0; e < 2; e++)
        for (let c = 0; c < 3; c++) {
          const v = old ? (bones[i * 8 + e * 4 + c] - old[i * 8 + e * 4 + c]) / dt : 0;
          moves[i * 6 + e * 3 + c] = clamp(v, -7, 7);
        }
  born = false;

  const crown = face([0, 0.17, -0.02]);
  const grip = smooth(0.35, 0.8, soft.rise);
  const own = grip * smooth(0.5, 0.95, soft.solid);
  anchors.set([...crown, grip, ...waist, own, ...left.shoulder, grip, ...right.shoulder, grip, ...left.finger, own, ...right.finger, own]);
  frame.set([...waist, yaw + twist * 0.4]);
  heart.set(pelvis);

  // ---------------------------------------------------- eye, lamp and wind
  const wide = w / Math.min(w, h),
    round = 0.55 * Math.sin(flow * 0.043 + 0.2) + 0.16 * Math.sin(flow * 0.101),
    away = Math.max(3.25, 5.4 / wide) + 0.45 * Math.sin(flow * 0.031 + 1.4);
  const aim: V = [soft.x * 0.55 + (wide > 1.3 ? 0.18 : 0), 1.0, soft.z * 0.4];
  look(cam, [aim[0] + Math.sin(round) * away, 0.95 + 0.55 * Math.sin(flow * 0.037 + 0.4), aim[2] + Math.cos(round) * away], aim);
  // One hard lamp, high on the left and a little behind.
  const from = round * 0.7 - 1.72 + 0.12 * Math.sin(flow * 0.05);
  look(lamp, [Math.sin(from) * 5.6, 4.1, Math.cos(from) * 5.6], [0, 1.0, 0]);
  const gust = 0.75 + 0.4 * Math.sin(now * 1.1) + 0.3 * Math.sin(now * 2.7 + 1),
    blow = round + 2.6 + 0.5 * Math.sin(now * 0.5);
  const force = (1.25 + 0.9 * swell) * gust * clamp(soft.rise) * (0.4 + 0.6 * soft.solid);
  wind.set([Math.sin(blow) * force, 0, Math.cos(blow) * force, 0.65 * soft.breath * clamp(soft.rise) + 1.7 * (1 - soft.solid)]);
  touch[2] = soft.breath;
  touch[3] = soft.solid;

  const spots: V[] = [left.finger, right.finger, left.elbow, r.knee, right.elbow, l.knee];
  let s = 0;
  parts.forEach((p, i) => {
    p.at = i === 0 ? pelvis : p === slow ? crown : p === quick ? l.knee : spots[s++ % spots.length];
    // With nobody there, the names gather where the cloth still hangs.
    p.at = add(p.at, add(add(crown, [0, -0.12 - 0.2 * i, 0]), p.at, -1), 1 - soft.solid);
    if (p.at[1] < 0) p.at = [p.at[0], 0, p.at[2]];
  });
}

export const rig: Rig = {
  live,
  enter: rest,
  uniforms: () => [
    ["bones", 4, bones],
    ["moves", 3, moves],
    ["anchors", 4, anchors],
    ["frame", 4, frame],
    ["sides", 3, sides],
    ["wind", 4, wind],
    ["waves", 4, waves],
    ["touch", 4, touch],
    ["cam", 3, cam],
    ["lamp", 3, lamp],
    ["heart", 3, heart],
  ],
  label: (c, w, h, bands) => label(c, w, h, bands, cam, ZOOM),
};

let clock = 0;
/** Line drawing for browsers without WebGL 2: threads that hang from the dancer. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number, bands: Float32Array) {
  const dt = clamp(time - clock, 0, 0.07);
  clock = time;
  live(dt, time * 0.8, 0.3, w, h);
  c.lineCap = c.lineJoin = "round";
  const tip = (i: number): V => [anchors[i * 4], anchors[i * 4 + 1], anchors[i * 4 + 2]];
  const [crown, left, right] = [tip(0), tip(4), tip(5)];
  const thread = (points: V[], alpha: number, thick: number) => {
    c.globalAlpha = alpha;
    c.lineWidth = thick;
    c.beginPath();
    for (const p of points) c.lineTo(...(project(p, cam, ZOOM, w, h) as [number, number]));
    c.stroke();
  };
  // Threads leave a line from hand to crown to hand and fall to the floor.
  const count = 64;
  for (let i = 0; i <= count; i++) {
    const u = (i / count) * 2 - 1,
      hand = u < 0 ? left : right,
      t = Math.abs(u);
    const start = add(add(crown, add(hand, crown, -1), t), [0, -0.5 * t * (1 - t), 0]);
    const out = unit([start[0] - heart[0] + 0.02 * u, 0, start[2] - heart[2] + 0.1 * Math.cos(i * 2.4)]);
    const line = Array.from({ length: 15 }, (_, j) => {
      const s = j / 14,
        wavy = 0.05 * s * Math.sin(s * 9 - time * 3 + i * 0.9) * (1 + 2 * touch[0]);
      const p = add(add(start, out, 0.55 * s * s + wavy), [wind[0], 0, wind[2]], 0.22 * s * s);
      return [p[0], Math.max(0, start[1] * (1 - s ** 1.25)), p[2]] as V;
    });
    thread(line, 0.25 + 0.4 * chance(i), 1.2);
  }
  thread([left, crown, right], 0.9, 2.5);
  c.globalAlpha = 1;
  rig.label(c, w, h, bands);
}
