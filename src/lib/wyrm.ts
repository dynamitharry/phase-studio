import { score } from "./score";
import { add, chance, clamp, cross, dot, follow, label, look, parts, project, quick, slow, smooth, unit, type Part, type Rig, type V } from "./rig";
// Wyrm: a dragon in a thunderstorm, chasing a burning pearl. Its body is the
// song's memory. Notes light up behind the head and travel towards the tail,
// one row of scales for each track. This file flies the dragon. `scales.ts`
// builds it and `storm.ts` makes the weather.
export const ZOOM = 2.3,
  NODES = 48,
  LONG = 16.5, // length of the body
  ROPE = 12,
  BONE = { head: 0, legs: 1, pearl: 5 };
const MEMORY = 1.5; // cycles that fit along the body

export const spine = new Float32Array(NODES * 4), // where the body is, and how thick
  crest = new Float32Array(NODES * 4), // which way is up, and how far the scales bristle
  memo = new Float32Array(NODES * 4), // light of four tracks along the body
  bones = new Float32Array(6 * 12),
  ropes = new Float32Array(ROPE * 2 * 4),
  flash = new Float32Array(12), // three glows inside the clouds
  bolt = new Float32Array(16 * 4), // lightning on screen: x, y, width, brightness
  way = new Float32Array(4), // distance flown, turn of the coil, focus, roar
  mood = new Float32Array(4), // jaw, mane, pearl, heart
  cam = new Float32Array(12);

const soft = { roar: 0, jaw: 0, blaze: 0, pearl: 0, surge: 0, heart: 0, lead: 0 };
const flashes = [0, 1, 2].map(() => ({ at: [0, 0, -8] as V, want: 0, now: 0 }));
let s = 20,
  heard = 0,
  turnWas = 0,
  strike = 9,
  nextFlash = 0,
  born = true;
const past = new Float32Array(ROPE * 2 * 3),
  hang = new Float32Array(ROPE * 2 * 3);

/** The road through the sky. The whole body follows the head along it. */
const road = (t: number): V => [
  0.66 * t + 0.35 * Math.sin(t * 0.47),
  1.3 * Math.sin(t * 0.8) + 0.45 * Math.sin(t * 0.31 + 1),
  1.55 * Math.cos(t * 0.8) + 0.8 * Math.sin(t * 0.23),
];
export const girth = (u: number) => 0.47 * (0.56 + 0.44 * smooth(0, 0.3, u)) * Math.max(0.05, 1 - smooth(0.3, 1.04, u) ** 0.9);
function bone(i: number, o: V, x: V, y: V) {
  const X = unit(x),
    Z = unit(cross(X, y)),
    Y = cross(Z, X);
  bones.set([...X, o[0], ...Y, o[1], ...Z, o[2]], i * 12);
}
const from = (i: number, v: V): V => {
  const m = bones.subarray(i * 12, i * 12 + 12);
  return [0, 1, 2].map((c) => m[3 + c * 4] + m[c] * v[0] + m[4 + c] * v[1] + m[8 + c] * v[2]) as V;
};
const node = (i: number): V => [spine[i * 4], spine[i * 4 + 1], spine[i * 4 + 2]];

// Eye and aim. The last numbers say how much each of them follows the head.
const shots: [V, V, number, number][] = [
  [[1.0, 0.7, 9.6], [0.1, 0, 0], 0, 0.12],
  [[1.9, 0.35, 2.7], [0.35, 0.1, 0], 1, 1],
  [[2.4, -2.5, 6.6], [0.5, 0.5, 0], 0.1, 0.3],
  [[-0.6, 0.9, 4.5], [-0.6, 0, 0], 0, 0],
  [[4.3, 0.5, 1.7], [0.2, 0.1, 0], 1, 1],
  [[-1.6, 4.6, 8.2], [-0.2, -0.2, 0], 0, 0.1],
  [[-4.6, 2.4, 7.8], [-0.2, 0, 0], 0, 0.2],
];
const glide = (k: number, u: number, head: V, of: 0 | 1): V => {
  const at = (i: number) => {
    const q = shots[((i % shots.length) + shots.length) % shots.length];
    return add(q[of], head, q[of + 2] as number);
  };
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u ** 3)) as V;
};

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  const { playing } = score,
    now = score.cycle();
  let gone = now - heard;
  heard = now;
  if (!playing || dt <= 0 || gone < 0 || gone > 0.3) gone = 0;
  // One turn of the coil takes two cycles.
  s += gone * 3.93 + (playing ? 0 : dt * 0.35);
  for (const k of ["jaw", "pearl", "surge", "heart"] as const) soft[k] *= Math.exp(-dt * { jaw: 4, pearl: 5, surge: 3.5, heart: 3 }[k]);
  strike += dt;
  follow(dt, (p: Part, k) => {
    const n = parts.indexOf(p);
    if (n === 0) {
      soft.surge = Math.min(1, soft.surge + 0.7 * p.hit);
      const f = flashes[nextFlash++ % 3],
        r = Math.floor(now * 4) + k;
      f.at = [chance(r) * 20 - 10, chance(r + 9) * 5 - 3.4, -4 - 9 * chance(r + 5)];
      f.want = 0.75 * p.hit;
    } else if (n === 1) soft.heart = Math.min(1.2, soft.heart + 0.8 * p.hit);
    if (p === quick || parts.length < 3) soft.pearl = Math.min(1.2, soft.pearl + 0.6 * p.hit);
    if (n && n % 3 === 0) soft.jaw = Math.max(soft.jaw, 0.7 * p.hit);
  });
  // Every eighth cycle it roars, and lightning answers.
  const turn = ((now % 8) + 8) % 8,
    great = playing && turn > 5.95 && turn < 7.75 ? 1 : 0;
  for (const at of [6, 6.75, 7.25]) {
    if (playing && dt > 0 && turnWas < at && turn >= at && turn - turnWas < 0.3) {
      strike = 0;
      const r = Math.floor(now * 4);
      const side = chance(r) < 0.5 ? -1 : 1;
      flashes[0].at = [side * (3 + 3 * chance(r + 3)), 1.5, -7];
      flashes[0].want = 2.4;
      let x = side * (0.35 + 0.8 * chance(r + 1)),
        y = 1.25;
      for (let i = 0; i < 16; i++) {
        const branch = i > 10;
        if (i === 11) [x, y] = [bolt[16], bolt[17]];
        bolt.set([x, y, branch ? 0.45 : 1, 0], i * 4);
        x += (chance(r * 3 + i * 7) - 0.5) * 0.24 - (branch ? side * 0.1 : 0);
        y -= branch ? 0.1 : 0.12 + 0.1 * chance(r + i * 5);
      }
    }
  }
  turnWas = turn;
  const light = Math.exp(-strike * 3.2) * (0.75 + 0.25 * Math.cos(strike * 26)) * smooth(0, 0.05, strike);
  for (let i = 0; i < 16; i++) bolt[i * 4 + 3] = light;
  flashes.forEach((f, i) => {
    f.now += (f.want - f.now) * (1 - Math.exp(-dt * 22));
    f.want *= Math.exp(-dt * 3.6);
    flash.set([...f.at, f.now], i * 4);
  });
  const ease = (key: "roar" | "blaze" | "lead", to: number, v: number) => (soft[key] += (to - soft[key]) * (1 - Math.exp(-dt * v)));
  ease("roar", great, 3.2);
  ease("blaze", slow?.held ? 1 : 0, 1.8);
  ease("lead", 0.5 + 0.5 * Math.sin(flow * 0.5), 2);

  // ------------------------------------------------------------- the body
  const middle = road(s - 5.6)[0];
  const at = (t: number): V => add(road(t), [-middle, 0, 0]);
  const lanes = parts.slice(0, 8).map((p) => {
    let first = 0;
    while (first < p.on.length && p.off[first] < now - MEMORY - 0.1) first++;
    return { p, first };
  });
  let t = s,
    here = at(t),
    run = 0;
  const step = LONG / (NODES - 1);
  for (let i = 0; i < NODES; i++) {
    const u = i / (NODES - 1);
    while (run < i * step) {
      const next = at(t - 0.04),
        d = Math.hypot(...add(next, here, -1));
      t -= 0.04;
      run += d;
      here = next;
    }
    const along = unit(add(at(t - 0.02), at(t + 0.02), -1)),
      roll = 0.35 * Math.sin(t * 0.8 + 0.6);
    const flat = unit(add([0, 1, 0], along, -along[1])),
      side = cross(along, flat),
      up = add(add([0, 0, 0], flat, Math.cos(roll)), side, Math.sin(roll));
    // The heartbeat of the first track runs through it as a swelling.
    const wave = soft.surge * Math.exp(-(((u - (1 - soft.surge) * 0.9) * 7) ** 2));
    spine.set([...here, girth(u) * (1 + 0.1 * wave)], i * 4);
    const time = now - u * MEMORY,
      glow = [0, 0, 0, 0];
    lanes.forEach(({ p, first }, n) => {
      for (let k = first; k < p.on.length && p.on[k] <= time + 0.02; k++) {
        const since = time - p.on[k];
        if (since > 0.6 && time > p.off[k]) continue;
        const strong = 0.5 + 0.5 * p.loud[k];
        const body = smooth(-0.02, 0.012, since) * (Math.exp(-Math.max(since, 0) * 19) + (time < p.off[k] ? 0.1 : 0));
        glow[n % 4] = Math.max(glow[n % 4], strong * body);
      }
    });
    const fade = 1 - 0.45 * u;
    memo.set(glow.map((g) => g * fade), i * 4);
    crest.set([...up, clamp(Math.max(...glow) ** 2 * 0.5 * fade + 0.8 * wave + soft.roar * (0.6 + 0.4 * Math.sin(u * 40 - flow * 9)), 0, 1.3)], i * 4);
  }

  // --------------------------------------------------------- head and claws
  const lure = add(at(s + 2.2 + 0.3 * soft.lead), [0.5, 0.25 + 0.22 * Math.sin(flow * 0.9), 0.25 * Math.sin(flow * 0.7)]);
  bone(BONE.pearl, lure, [Math.cos(flow), 0, Math.sin(flow)], [0, 1, 0]);
  const ahead = unit(add(node(0), node(2), -1)),
    seek = unit(add(lure, node(0), -1)),
    face = unit(add(add(ahead, seek, 0.55), [0, 1, 0], 0.1 + 0.22 * soft.roar + 0.05 * Math.sin(flow * 0.8)));
  const top: V = [crest[0], crest[1], crest[2]];
  bone(BONE.head, add(node(0), ahead, -0.06), face, top);
  for (let i = 0; i < 4; i++) {
    const k = i < 2 ? 10 : 27,
      side = i % 2 ? -1 : 1,
      j = k * 4,
      up: V = [crest[j], crest[j + 1], crest[j + 2]],
      fore = unit(add(node(k - 1), node(k + 1), -1)),
      out = cross(fore, up),
      r = spine[j + 3];
    const swim = Math.sin(s * 1.6 + i * 1.9) * 0.35 - 0.4 * soft.surge * (i % 3 ? 0.4 : 1);
    const x = add(add([0, 0, 0], fore, Math.cos(swim)), up, Math.sin(swim));
    const y = add(add([0, 0, 0], up, Math.cos(swim)), fore, -Math.sin(swim));
    bone(BONE.legs + i, add(add(node(k), out, side * r * 0.62), up, -r * 0.42), x, y);
  }
  way.set([middle, s, 0, soft.roar]);
  mood.set([clamp(0.1 + 0.5 * soft.jaw + 0.75 * soft.roar + 0.05 * Math.sin(flow * 1.3)), clamp(0.25 + 0.6 * soft.blaze + 0.8 * soft.roar + 0.3 * swell, 0, 1.6), 0.55 + 0.9 * soft.pearl + 0.6 * soft.roar, 0.25 + 0.8 * soft.heart + 0.8 * soft.roar]);

  // --------------------------------------------------- whiskers in the wind
  const steps = born ? 40 : Math.ceil(dt * 90),
    d = born ? 1 / 60 : steps ? dt / steps : 0,
    link = 0.235;
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1,
      root = from(BONE.head, [1.5, 0.07, side * 0.17]),
      out = from(BONE.head, [1.44, 0.16, side * 0.42]);
    const get = (a: Float32Array, k: number): V => [a[(i * ROPE + k) * 3], a[(i * ROPE + k) * 3 + 1], a[(i * ROPE + k) * 3 + 2]];
    if (born) for (let k = 0; k < ROPE; k++) for (const a of [hang, past]) a.set(add(add(root, out, k * 0.02), [-link * k, 0, 0]), (i * ROPE + k) * 3);
    for (let n = 0; n < steps && d; n++) {
      for (let k = 2; k < ROPE; k++) {
        const p = get(hang, k),
          v = add(p, get(past, k), -1),
          e = flow * 2.6 - k * 0.55 + i * 1.7;
        past.set(p, (i * ROPE + k) * 3);
        const push: V = [-5, 2.2 * Math.sin(e) + 0.5, 2.2 * Math.cos(e * 0.8) + side * 0.8];
        hang.set(add(add(p, v, Math.exp(-d * 3.2)), push, d * d), (i * ROPE + k) * 3);
      }
      hang.set(root, i * ROPE * 3);
      hang.set(add(root, unit(add(out, root, -1)), link), (i * ROPE + 1) * 3);
      for (let round = 0; round < 5; round++)
        for (let k = 1; k < ROPE - 1; k++) {
          const a = get(hang, k),
            b = get(hang, k + 1),
            l = add(b, a, -1),
            m = Math.hypot(...l) || 1,
            fix = (m - link) / m;
          if (k > 1) hang.set(add(a, l, fix * 0.5), (i * ROPE + k) * 3);
          hang.set(add(b, l, k > 1 ? -fix * 0.5 : -fix), (i * ROPE + k + 1) * 3);
        }
    }
    for (let k = 0; k < ROPE; k++) ropes.set([...get(hang, k), 0.034 * (1 - k / ROPE) + 0.004], (i * ROPE + k) * 4);
  }
  born = false;

  // ------------------------------------------------------------------- eye
  const wide = w / Math.min(w, h),
    trip = flow * 0.056,
    k = Math.floor(trip),
    u = trip - k,
    go = u + 0.88 * (smooth(0, 1, u) - u),
    head = from(BONE.head, [0.7, 0, 0]);
  const aim = glide(k, go, head, 1);
  let eye = glide(k, go, head, 0);
  eye = add(aim, add(eye, aim, -1), Math.max(1, 1.75 / wide));
  // Keep clear of the coils.
  let push: V = [0, 0, 0];
  for (let i = 0; i < NODES; i++) {
    const l = add(eye, node(i), -1),
      m = Math.hypot(...l) || 1;
    push = add(push, l, (Math.exp(-((m / 1.25) ** 2)) * 0.8) / m);
  }
  const pearl = add(eye, lure, -1),
    off = Math.hypot(...pearl) || 1;
  push = add(push, pearl, (Math.exp(-((off / 2) ** 2)) * 1.6) / off);
  eye = add(eye, push, 1 / Math.max(1, Math.hypot(...push) / 1.5));
  look(cam, eye, aim);
  way[2] = Math.hypot(...add(eye, aim, -1));

  // Labels point at the newest light of each track.
  parts.forEach((p, i) => {
    const j = 3 + i * 5,
      up: V = [crest[j * 4], crest[j * 4 + 1], crest[j * 4 + 2]];
    p.at = p === quick ? lure : i === 0 ? head : add(node(Math.min(j, NODES - 1)), up, spine[j * 4 + 3] * 0.8);
  });
}

export const rig: Rig = {
  live,
  enter: () => void (born = true),
  uniforms: () => [
    ["spine", 4, spine],
    ["crest", 4, crest],
    ["memo", 4, memo],
    ["bones", 4, bones],
    ["ropes", 4, ropes],
    ["flash", 4, flash],
    ["bolt", 4, bolt],
    ["way", 4, way],
    ["mood", 4, mood],
    ["cam", 3, cam],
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
  const ring = (i: number, lift: number, a: number): V => {
    const up: V = [crest[i * 4], crest[i * 4 + 1], crest[i * 4 + 2]],
      along = unit(add(node(Math.min(i + 1, NODES - 1)), node(Math.max(i - 1, 0)), -1)),
      side = cross(along, up),
      r = spine[i * 4 + 3] * lift;
    return add(add(node(i), up, Math.cos(a) * r), side, Math.sin(a) * r);
  };
  for (let i = 0; i < NODES; i++) {
    line(Array.from({ length: 17 }, (_, k) => ring(i, 1, (k / 16) * Math.PI * 2)), 1.4, 0.3 + 0.7 * Math.min(1, Math.max(...memo.subarray(i * 4, i * 4 + 4))));
    if (i % 2) line([ring(i, 1, 0), add(ring(i, 1.7, 0), [-0.12, 0, 0])], 1.6, 0.7);
  }
  for (const a of [0, 1.6, 3.14, 4.7]) line(Array.from({ length: NODES }, (_, i) => ring(i, 1, a)), 1.8, 0.7);
  const jaw = mood[0] * 0.5;
  for (const z of [0.2, -0.2]) {
    line(([[0, 0.25, z], [0.7, 0.36, z], [1.1, 0.2, z * 0.8], [1.6, 0.18, z * 0.6], [1.66, 0, z * 0.5], [0.4, -0.1, z]] as V[]).map((p) => from(0, p)), 2.6, 0.95);
    line(([[0.3, -0.15, z], [1.4, -0.2 - jaw, z * 0.5], [0.4, -0.3, z]] as V[]).map((p) => from(0, p)), 2.6, 0.95);
    line(([[0.3, 0.35, z], [-0.2, 0.75, z * 1.8], [-0.8, 0.9, z * 2.6]] as V[]).map((p) => from(0, p)), 2.6, 0.95);
  }
  for (let i = 0; i < 2; i++) line(Array.from({ length: ROPE }, (_, k) => [...ropes.subarray((i * ROPE + k) * 4, (i * ROPE + k) * 4 + 3)] as V), 1.6, 0.8);
  for (let i = 1; i < 5; i++) line(([[0, 0, 0], [-0.32, -0.45, 0.1], [0.14, -0.85, 0.15], [0.42, -0.95, 0.15]] as V[]).map((p) => from(i, [p[0], p[1], p[2] * (i % 2 ? 1 : -1)])), 2.4, 0.9);
  const [x, y] = project(from(BONE.pearl, [0, 0, 0]), cam, ZOOM, w, h);
  c.globalAlpha = 0.95;
  c.beginPath();
  c.arc(x, y, 6 + 6 * mood[2], 0, 7);
  c.fill();
  c.globalAlpha = 1;
  label(c, w, h, bands, cam, ZOOM);
}
