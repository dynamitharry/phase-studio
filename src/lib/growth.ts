// The living part of Rhizome. Tips move continuously along smooth curves and
// leave short curved segments behind. The GPU turns each segment into fibres.
export const SEGMENTS = 3072,
  WIDTH = 1024,
  HEIGHT = 9;
type Signals = {
  bass: number;
  mid: number;
  air: number;
  loud: number;
  kick: number;
};
type Tip = {
  x: number;
  y: number;
  z: number;
  angle: number;
  goal: number;
  bend: number; // decaying curvature left over from a fork
  rise: number;
  radius: number;
  depth: number;
  left: number; // distance still to grow
  reach: number;
  seed: number;
  slot: number;
  fork: number; // distance to the next side shoot
  turned: number; // side of the last shoot
  run: number; // length of the open segment
};
// ax ay bx by | angle a, angle b, radius a, radius b | z a, z b, born, depth
const store = new Float64Array(SEGMENTS * 12);
const upload = new Float32Array(SEGMENTS * 12);
const order = new Float64Array(SEGMENTS).fill(-1);
const { sin, cos, exp, min, max, random, PI } = Math;
let tips: Tip[] = [],
  count = 0,
  clock = 0,
  speed = 0,
  travelled = 0,
  nextFork = 0.2,
  side = 1,
  beat = 0,
  eyeX = 0,
  eyeY = 0,
  driftX = 0,
  driftY = 0;

function open(t: Tip) {
  t.slot = count % SEGMENTS;
  order[t.slot] = count++;
  t.run = 0;
  const o = t.slot * 12;
  store[o] = store[o + 2] = t.x;
  store[o + 1] = store[o + 3] = t.y;
  store[o + 4] = store[o + 5] = t.angle;
  store[o + 6] = store[o + 7] = t.radius;
  store[o + 8] = store[o + 9] = t.z;
  store[o + 10] = clock;
  store[o + 11] = t.depth;
}
function sprout(parent: Tip, turn: number, reach: number) {
  const t: Tip = {
    ...parent,
    goal: parent.angle + turn * 1.25,
    bend: turn * 7,
    rise: (random() - 0.5) * 1.1,
    radius: parent.radius * 0.62,
    depth: parent.depth + 1,
    left: reach,
    reach,
    seed: random() * 100,
    fork: 0.09 + 0.1 * random(),
    turned: turn > 0 ? 1 : -1,
  };
  open(t);
  tips.push(t);
}
function step(dt: number, s: Signals) {
  clock += dt;
  const root = tips[0];
  for (let i = tips.length - 1; i >= 0; i--) {
    const t = tips[i],
      main = i === 0;
    // Side shoots slow down as they run out of reserves, then stop.
    const vigour = main ? 1 : 0.75 * min(1, 0.12 + (t.left / t.reach) * 1.6);
    const d = speed * vigour * dt;
    const q = main ? travelled : t.seed + t.left;
    const wander = main
      ? 1.5 * sin(q * 1.9) + 1.3 * sin(q * 4.3 + 1.7) + 0.9 * sin(q * 9.1)
      : 2.4 * sin(q * 5.1) + 1.8 * sin(q * 11.7 + t.seed);
    t.angle += d * (wander + t.bend + 2.1 * sin(t.goal - t.angle));
    t.bend *= exp(-d * 9);
    t.x += cos(t.angle) * d;
    t.y += sin(t.angle) * d;
    t.z += (main ? 0.12 * sin(q * 0.8) : t.rise) * d;
    // Loudness is baked into the wood, so older sections keep their dynamics.
    const wide = main
      ? 0.012 + 0.017 * s.bass + 0.012 * s.kick
      : 0.0085 *
        0.66 ** (t.depth - 1) *
        (0.35 + 0.65 * min(1, (t.left / t.reach) * 1.5));
    t.radius += (wide - t.radius) * (1 - exp(-d * 14));
    t.run += d;
    const o = t.slot * 12;
    store[o + 2] = t.x;
    store[o + 3] = t.y;
    store[o + 5] = t.angle;
    store[o + 7] = t.radius;
    store[o + 9] = t.z;
    if (main) {
      travelled += d;
      nextFork -= d;
    } else if (((t.fork -= d), (t.left -= d) <= 0.004)) {
      tips.splice(i, 1);
      continue;
    } else if (t.depth < 3 && tips.length < 34 && t.fork <= 0) {
      // Alternate sides and keep a distance, so shoots spread into a fan.
      t.turned = -t.turned;
      t.fork = 0.1 + 0.12 * random();
      sprout(
        t,
        t.turned * (0.55 + 0.35 * random()),
        t.left * (0.35 + 0.4 * random()),
      );
    }
    if (t.run >= (main ? 0.022 : 0.028)) open(t);
  }
  // Prefer to fork on an onset. In sustained music, fork by distance instead.
  const struck = s.kick > beat + 0.04 && s.kick > 0.3;
  beat = s.kick;
  if ((struck && nextFork < 0.12) || nextFork < -0.12) {
    side = random() < 0.72 ? -side : side;
    const turn = side * (0.55 + 0.4 * random());
    sprout(root, turn, 0.55 + 0.75 * random());
    root.bend -= turn * 1.7;
    root.goal += (random() - 0.5) * 0.9 - turn * 0.16;
    nextFork = 0.16 + 0.16 * random();
  }
}
export function grow(dt: number, s: Signals) {
  if (!tips.length) {
    const angle = -PI / 2 + 0.5;
    tips = [
      {
        x: 0,
        y: 0,
        z: 0,
        angle,
        goal: angle,
        bend: 0,
        rise: 0,
        radius: 0.014,
        depth: 0,
        left: 1,
        reach: 1,
        seed: 0,
        slot: 0,
        fork: 1,
        turned: 1,
        run: 0,
      },
    ];
    open(tips[0]);
    // Begin with some history, so the first note already has a landscape.
    speed = 0.3;
    for (let i = 0; i < 900; i++)
      step(1 / 90, {
        bass: 0.3 + 0.2 * sin(i * 0.05),
        mid: 0.3,
        air: 0.2,
        loud: 0.5,
        kick: i % 70 ? 0 : 0.5,
      });
    eyeX = tips[0].x;
    eyeY = tips[0].y;
  }
  const root = tips[0];
  if (dt > 0) {
    const awake = min(1, s.loud * 5);
    const pace = awake * (0.13 + 0.17 * s.loud + 0.1 * s.mid + 0.34 * s.kick);
    speed += (pace - speed) * (1 - exp(-dt * 7));
    // Small, even substeps keep the curve identical at any frame rate.
    const parts = max(1, Math.ceil(dt * 120));
    for (let i = 0; i < parts; i++) step(dt / parts, s);
    // A critically damped camera looks slightly ahead and never turns.
    const w = 2.1,
      f = 1 / (1 + w * dt) ** 2;
    const aimX = root.x + cos(root.goal) * 0.2,
      aimY = root.y + sin(root.goal) * 0.2;
    driftX = (driftX + w * w * dt * (aimX - eyeX)) * f;
    driftY = (driftY + w * w * dt * (aimY - eyeY)) * f;
    eyeX += driftX * dt;
    eyeY += driftY * dt;
  }
  for (let i = 0; i < SEGMENTS; i++) {
    const o = i * 12;
    upload[o] = store[o] - eyeX;
    upload[o + 1] = store[o + 1] - eyeY;
    upload[o + 2] = store[o + 2] - eyeX;
    upload[o + 3] = store[o + 3] - eyeY;
    for (let k = 4; k < 10; k++) upload[o + k] = store[o + k];
    upload[o + 10] = clock - store[o + 10];
    // Whole part: generation. Fraction: how close the slot is to reuse.
    const rank = (count - order[i]) / SEGMENTS;
    upload[o + 11] = order[i] < 0 ? -1 : store[o + 11] + min(0.98, rank * 0.98);
  }
  return { data: upload, eyeX, eyeY, tipX: root.x - eyeX, tipY: root.y - eyeY };
}
