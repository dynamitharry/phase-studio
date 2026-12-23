import { score, type Voice } from "./score";
// Specimen: an animal played by the tracks. Notes are known in advance, so a
// leg lifts before its note and meets the floor exactly on it. The pose is
// solved here and shared by the shader, the labels and the line drawing.
type V = [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V): V => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// Hip in body space, resting foot on the floor, thigh and shin lengths.
const plan: { hip: V; foot: V; thigh: number; shin: number }[] = [
  [0.5, 0.24, 1.95, 0.8, 1.2, 1.95],
  [0.02, 0.3, 0.42, 1.5, 0.95, 1.6],
  [-0.42, 0.28, -1.75, 1.0, 1.15, 1.85],
].flatMap(([hx, hz, fx, fz, thigh, shin]) =>
  [1, -1].map((side) => ({
    hip: [hx, -0.08, hz * side] as V,
    foot: [fx, 0, fz * side] as V,
    thigh,
    shin,
  })),
);

type Part = Voice & {
  on: number[];
  off: number[];
  loud: number[];
  text: string[];
  hit: number;
  held: boolean;
  last: number;
  now: string;
  at: V;
};
let parts: Part[] = [],
  source: unknown,
  cast = "",
  wing: Part | undefined,
  quick: Part | undefined,
  walkers: Part[] = [];
function read() {
  const key = score.voices.map((v) => v.id).join("/");
  if (source === score.notes && cast === key) return;
  source = score.notes;
  const before = new Map(parts.map((p) => [p.id, p]));
  parts = score.voices.slice(0, 8).map((v) => {
    const old = before.get(v.id);
    const notes = score.notes
      .filter((n) => n.id === v.id && n.end > n.start)
      .sort((a, b) => a.start - b.start);
    const first = notes.filter((n, i) => !i || n.start - notes[i - 1].start > 1e-4);
    return {
      ...v,
      on: first.map((n) => n.start),
      off: first.map((n) => n.end),
      loud: first.map((n) => n.velocity),
      text: first.map((n) => n.label),
      hit: old?.hit ?? 0,
      held: false,
      last: old?.last ?? -1,
      now: old?.now ?? "",
      at: old?.at ?? [0, 1, 0],
    };
  });
  // Keep the casting steady while the same tracks play.
  const find = (id?: string) => parts.find((p) => p.id === id);
  if (cast === key) {
    wing = find(wing?.id);
    quick = find(quick?.id);
  } else {
    const long = (p: Part) =>
      p.on.length ? p.off.reduce((s, v, i) => s + v - p.on[i], 0) / p.on.length : 0;
    const pool = parts.slice(1);
    wing = pool.length ? pool.reduce((a, b) => (long(b) > long(a) ? b : a)) : undefined;
    const rest = pool.filter((p) => p !== wing);
    quick = rest.length > 1 ? rest.reduce((a, b) => (b.on.length > a.on.length ? b : a)) : undefined;
  }
  cast = key;
  walkers = parts.filter((p) => p !== wing && p !== quick);
}

export const pose = {
  bones: new Float32Array(54), // hip, knee, foot for six legs
  feel: new Float32Array(6), // antenna tips
  axes: new Float32Array(12), // body position and orientation
  cam: new Float32Array(12), // eye, right, up, forward
  rings: new Float32Array(32), // x, z, age, strength
  open: 0,
  chew: 0,
  glow: 0,
};
export const ZOOM = 2.6;
const feet = plan.map((l) => [...l.foot] as V);
const landed = plan.map(() => -1);
const spring = { y: 0, vy: 0, tilt: 0, vt: 0, open: 0, vo: 0, chew: 0, whip: 0, vw: 0 };
let ring = 0;

export function live(dt: number, flow: number, swell: number, w: number, h: number) {
  read();
  const now = score.cycle(),
    { cps, start, length, playing } = score;
  const ease = (rate: number) => 1 - Math.exp(-dt * rate);
  for (const p of parts) {
    p.hit *= Math.exp(-dt * 5.5);
    let k = -1;
    while (k + 1 < p.on.length && p.on[k + 1] <= now) k++;
    p.held = playing && k >= 0 && now < p.off[k];
    if (dt > 0 && playing && k >= 0 && Math.abs(p.on[k] - p.last) > 1e-4) {
      p.last = p.on[k];
      if (now - p.on[k] < 0.25) {
        p.hit = 0.55 + 0.45 * p.loud[k];
        p.now = p.text[k];
        if (p === walkers[0]) {
          spring.vy -= 1.5 * p.hit;
          spring.vt += 0.5 * p.hit;
        } else if (p !== quick) spring.vt -= 0.28 * p.hit;
        if (p !== wing) spring.vw += (p === quick ? 1.6 : 2.6) * p.hit;
      }
    }
  }
  // Small steps keep the springs stable when a frame arrives late.
  for (let left = dt; left > 1e-5; left -= 1 / 120) {
    const s = Math.min(left, 1 / 120);
    spring.vy += (-150 * spring.y - 13 * spring.vy) * s;
    spring.y += spring.vy * s;
    spring.vt += (-90 * spring.tilt - 9 * spring.vt) * s;
    spring.tilt += spring.vt * s;
    const want = wing?.held ? 0.5 + 0.45 * wing.hit + 0.25 * swell : 0.05 + 0.1 * swell;
    spring.vo += (46 * (want - spring.open) - 10 * spring.vo) * s;
    spring.open += spring.vo * s;
    spring.vw += (-120 * spring.whip - 7 * spring.vw) * s;
    spring.whip += spring.vw * s;
  }
  spring.chew += ((quick?.hit ?? 0) - spring.chew) * ease(30);
  pose.open = clamp(spring.open, 0, 1.3);
  pose.chew = spring.chew;
  pose.glow += ((wing?.held ? 0.5 + 0.5 * wing.hit : 0) - pose.glow) * ease(6);

  // Body frame: x towards the head, y up, z towards the viewer.
  const yaw = 0.1 * Math.sin(flow * 0.31),
    tilt = 0.07 + 0.05 * Math.sin(flow * 0.43) + spring.tilt * 0.9,
    roll = 0.05 * Math.sin(flow * 0.37 + 1);
  const X: V = unit([Math.cos(tilt) * Math.cos(yaw), Math.sin(tilt), Math.sin(yaw)]);
  const Z: V = unit(cross(X, unit([0, 1, roll])));
  const Y = cross(Z, X);
  const body: V = [
    0.09 * Math.sin(flow * 0.29),
    1.02 + 0.05 * Math.sin(flow * 0.8) + 0.1 * swell + clamp(spring.y, -0.32, 0.3),
    0.07 * Math.sin(flow * 0.23 + 2),
  ];
  pose.axes.set([...body, ...X, ...Y, ...Z]);
  const world = (q: V) => add(add(add(body, X, q[0]), Y, q[1]), Z, q[2]);

  for (let i = 0; i < 8; i++) pose.rings[i * 4 + 2] += dt;
  plan.forEach((leg, i) => {
    const p = walkers.length ? walkers[i % walkers.length] : undefined;
    let goal: V = [...leg.foot];
    if (p?.on.length && playing) {
      // Two legs on one track take turns.
      const slot = Math.floor(i / walkers.length),
        turns = Math.min(2, Math.ceil((6 - (i % walkers.length)) / walkers.length));
      const mine = p.on.map((_, k) => k).filter((k) => p.on.length === 1 || k % turns === slot % turns);
      const past = mine.filter((k) => p.on[k] <= now).at(-1);
      const coming = mine.find((k) => p.on[k] > now);
      const a = past === undefined ? p.on[mine.at(-1)!] - length : p.on[past];
      const b = coming === undefined ? p.on[mine[0]] + length : p.on[coming];
      const place = (t: number): V => {
        const n = Math.round((t % 8) * 96) + i * 13;
        return [
          leg.foot[0] + (chance(n) - 0.5) * 0.5,
          0,
          leg.foot[2] + (chance(n + 5) - 0.5) * 0.34,
        ];
      };
      const reach = Math.min(0.36, ((b - a) / cps) * 0.85),
        v = clamp(1 - (b - now) / cps / reach);
      const from = place(a),
        to = place(b),
        slide = smooth(0.1, 0.85, v);
      goal = add(from, add(to, from, -1), slide);
      goal[1] =
        (i < 2 ? 0.95 : 0.6) * clamp(reach / 0.3, 0.25, 1) *
        smooth(0, 0.62, v) * (1 - smooth(0.7, 1, v) ** 1.6);
      if (dt > 0 && past !== undefined && Math.abs(p.on[past] - landed[i]) > 1e-4) {
        landed[i] = p.on[past];
        if (now - landed[i] < 0.2) {
          pose.rings.set([from[0], from[2], 0, p.loud[past] * (i < 2 ? 1 : 0.7)], ring * 4);
          ring = (ring + 1) % 8;
        }
      }
    }
    const follow = ease(playing ? 48 : 5);
    feet[i] = add(feet[i], add(goal, feet[i], -1), follow);
    // Two-bone reach with the knee held high and slightly outwards.
    const hip = world(leg.hip),
      foot = feet[i];
    const line = add(foot, hip, -1),
      far = Math.hypot(...line),
      span = clamp(far, Math.abs(leg.thigh - leg.shin) + 0.05, leg.thigh + leg.shin - 0.02),
      along = unit(line);
    const out: V = unit([leg.foot[0] * 0.12, 1, Math.sign(leg.foot[2]) * 0.42]);
    const lift = unit(add(out, along, -dot(out, along)));
    const x = (leg.thigh ** 2 - leg.shin ** 2 + span ** 2) / (2 * span);
    const knee = add(add(hip, along, x), lift, Math.sqrt(Math.max(0, leg.thigh ** 2 - x * x)));
    pose.bones.set([...hip, ...knee, ...foot], i * 9);
    if (p && i < walkers.length) p.at = add(foot, knee, 0) as V;
  });
  [1, -1].forEach((side, i) => {
    const sway = Math.sin(flow * 0.9 + i * 1.7);
    pose.feel.set(
      world([
        2.05 + 0.1 * sway - 0.35 * Math.abs(spring.whip),
        0.95 + 0.16 * Math.sin(flow * 0.63 + i) + spring.whip * 1.1,
        side * (0.62 + 0.13 * sway),
      ]),
      i * 3,
    );
  });
  if (wing) wing.at = world([-1.2, 0.5 + 0.75 * pose.open, 0.3 + 0.3 * pose.open]);
  if (quick) quick.at = world([1.2, -0.26, 0.05]);

  // A slow macro camera that always keeps the whole animal in frame.
  const wide = w / Math.min(w, h);
  const turn = 0.12 + 0.55 * Math.sin(flow * 0.047 + 0.4) + 0.14 * Math.sin(flow * 0.11),
    high = 0.85 + 0.6 * Math.sin(flow * 0.039 + 0.3),
    away = Math.max(4.9, 7.6 / wide) + 0.35 * Math.sin(flow * 0.031);
  const aim: V = [0.12, 0.84, 0];
  const eye: V = [aim[0] + Math.sin(turn) * away, aim[1] + high * 0.8, Math.cos(turn) * away];
  const F = unit(add(aim, eye, -1)),
    R = unit(cross(F, [0, 1, 0])),
    U = cross(R, F);
  pose.cam.set([...eye, ...R, ...U, ...F]);
}

function project(p: V, w: number, h: number) {
  const c = pose.cam,
    at = (i: number) => [c[i], c[i + 1], c[i + 2]] as V,
    d = add(p, at(0), -1);
  const z = Math.max(0.1, dot(d, at(9))),
    s = (Math.min(w, h) / 2) * (ZOOM / z);
  return [w / 2 + dot(d, at(3)) * s, h / 2 - dot(d, at(6)) * s];
}

/** Names each track beside the part of the animal it moves. */
export function label(c: CanvasRenderingContext2D, w: number, h: number, bands: Float32Array) {
  if (w < 460 || h < 300) return;
  const size = clamp(h / 62, 10, 15),
    row = size * 2.1,
    right = w - size * 3,
    top = Math.max(84, h * 0.13);
  c.save();
  c.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = size * 0.16 + "px";
  c.textBaseline = "middle";
  c.fillStyle = c.strokeStyle = "#fff";
  c.lineWidth = 1;
  // Fixed order from back to feet, so names never trade places.
  const rank = (p: Part) => (p === wing ? 0 : p === quick ? 1 : 2);
  const list = [...parts]
    .sort((a, b) => rank(a) - rank(b))
    .map((p) => ({ p, to: project(p.at, w, h) }));
  const step = Math.max(row * 1.5, (h * 0.62) / Math.max(1, list.length));
  list.forEach(({ p, to }, i) => {
    const y = top + i * step,
      name = p.name.toUpperCase().slice(0, 14),
      wide = c.measureText(name).width,
      left = right - wide;
    c.globalAlpha = 0.5 + 0.5 * p.hit;
    c.fillText(name, left, y);
    c.globalAlpha = 0.32 + 0.4 * p.hit;
    const note = p.now.slice(0, 10).toUpperCase();
    c.fillText(note, right - c.measureText(note).width, y + size * 1.35);
    // Leader: level from the label, then one diagonal down to the limb.
    const from = left - size,
      drop = to[1] - y,
      bend = to[0] + Math.sign(from - to[0]) * Math.min(Math.abs(drop), Math.abs(from - to[0]) * 0.8);
    c.globalAlpha = 0.16 + 0.6 * p.hit;
    c.beginPath();
    c.moveTo(from, y);
    c.lineTo(bend, y);
    c.lineTo(to[0], to[1]);
    c.stroke();
    c.globalAlpha = 0.5 + 0.5 * p.hit;
    c.beginPath();
    c.arc(to[0], to[1], 2 + 3.2 * p.hit, 0, 7);
    c.fill();
    if (p.held) {
      c.beginPath();
      c.arc(from + size * 0.1, y, size * 0.2, 0, 7);
      c.fill();
    }
  });
  // Ten octaves as a stepped meter.
  const x = size * 3,
    base = h - size * 4.4,
    tick = size * 0.44;
  c.font = `400 ${size * 0.68}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = "0px";
  ["31", "63", "125", "250", "500", "1K", "2K", "4K", "8K"].forEach((text, i) => {
    let v = 0;
    for (let k = i * 24; k < i * 24 + 24; k++) v = Math.max(v, bands[k] ?? 0);
    const n = Math.round(v * 14),
      at = x + i * size * 2.3;
    for (let j = 0; j < n; j++) {
      c.globalAlpha = j === n - 1 ? 0.95 : 0.24;
      c.fillRect(at, base - j * tick, size * 1.5, 1.3);
    }
    c.globalAlpha = 0.42;
    c.fillText(text, at, base + size * 1.2);
  });
  c.globalAlpha = 0.6;
  c.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
  c.letterSpacing = size * 0.16 + "px";
  const count = "CYCLE " + String(Math.floor(score.cycle()) + 1).padStart(3, "0");
  c.fillText(count, right - c.measureText(count).width, h - size * 3.3);
  c.restore();
}

let clock = 0;
/** Line drawing for browsers without WebGL 2. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number, bands: Float32Array) {
  const dt = clamp(time - clock, 0, 0.07);
  clock = time;
  live(dt, time * 0.8, 0.3, w, h);
  const point = (a: Float32Array, i: number) => project([a[i], a[i + 1], a[i + 2]], w, h);
  c.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    c.globalAlpha = i % 2 ? 0.4 : 0.95;
    c.beginPath();
    for (let j = 0; j < 3; j++) c.lineTo(...(point(pose.bones, i * 9 + j * 3) as [number, number]));
    c.lineWidth = 3;
    c.stroke();
  }
  const a = pose.axes,
    at = (x: number, y: number): V => [
      a[0] + a[3] * x + a[6] * y,
      a[1] + a[4] * x + a[7] * y,
      a[2] + a[5] * x + a[8] * y,
    ];
  c.lineWidth = 1.5;
  for (let j = 0; j < 9; j++) {
    c.globalAlpha = 0.9 - j * 0.08;
    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const u = (k / 40) * Math.PI,
        lift = (0.5 - j * 0.1) * (1 + 0.8 * pose.open);
      c.lineTo(...(project(at(-0.35 - 1.2 * Math.cos(u), lift * Math.sin(u)), w, h) as [number, number]));
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  label(c, w, h, bands);
}

/** The same animal as a distance field, standing on a still sheet of water. */
export const specimen = `
uniform vec3 bone[18],feel[2],axes[4],cam[4]; uniform vec4 ring[8]; uniform float open,chew,glow;
int part=0; float px; bool fine=true,mirror=false; int mask=255; // parts the current ray can reach
float miss(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 u=b-a,w=a-o; u-=d*dot(u,d); w-=d*dot(w,d); return length(w+u*clamp(-dot(w,u)/max(dot(u,u),1e-5),0.,1.)); }
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float egg(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
// Tapered limb with a bow. Returns distance; t is the position along it.
float limb(vec3 p,vec3 a,vec3 b,vec3 bow,float ra,float rb,out float t,out vec3 off){
  vec3 d=b-a; bow-=d*dot(bow,d)/dot(d,d); t=clamp(dot(p-a,d)/dot(d,d),0.,1.); off=p-a-d*t-bow*4.*t*(1.-t); return length(off)-mix(ra,rb,t); }
float spines(float t,vec3 off,vec3 up,vec3 dir,float len,float n,float size){
  float h=dot(off,up),u=(fract(t*n)-.5)/n*len; vec3 s=off-up*h-dir*dot(off,dir); if(t<.06||t>.86) return 1.;
  return (length(vec2(u+h*.45,length(s)))-.011*(1.-clamp(h/size,0.,1.)))*.7+max(0.,h-size)+max(0.,-h); }
void take(inout float d,float e,int id){ if(e<d){ d=e; part=id; } }
vec3 inner(vec3 p){ p-=axes[0]; return vec3(dot(p,axes[1]),dot(p,axes[2]),dot(p,axes[3])); }
void sight(vec3 o,vec3 d){
  mask=0; vec3 q=inner(o)*vec3(.62,1.,1.)-vec3(-.1,.1,0),v=normalize(vec3(dot(d,axes[1])*.62,dot(d,axes[2]),dot(d,axes[3]))); if(length(q-v*dot(q,v))<1.2) mask=64;
  for(int i=0;i<6;i++) if(min(miss(o,d,bone[i*3],bone[i*3+1])-.2,miss(o,d,bone[i*3+1],bone[i*3+2])-.3)<0.) mask|=1<<i;
  if(min(miss(o,d,axes[0]+axes[1],feel[0]),miss(o,d,axes[0]+axes[1],feel[1]))<.5) mask|=128;
}
float wingcase(vec3 q,float s){ // one half of the back, hinged at the shoulder
  q-=vec3(.22,.2,.03*s); q.xy=rot(-open*.6)*q.xy; q.xz=rot(s*open*.42)*q.xz; q.yz=rot(-s*open*.3)*q.yz; q+=vec3(.22,.2,.03*s);
  vec3 r=vec3(1.18,.56,.62); vec3 c=q-vec3(-.62,-.04,0); float shell=egg(c,r); if(shell>.2) return (shell-.05)*.75; float d=abs(shell)-.016; float rib=.007*smoothstep(.2,1.,abs(sin(atan(c.z,c.y+.25)*13.)));
  d+=rib*.6; float rim=length(vec2(shell,c.y-.02))-.028; d=min(max(d,.02-c.y),rim); return max(max(d,.006-s*c.z),c.x-.86)*.75; }
float beast(vec3 p){
  float d=1e3; part=0; vec3 q=inner(p);
  float b=length(q*vec3(.62,1.,1.)-vec3(-.1,.1,0))-1.2;
  if((mask&64)==0) d=1e3; else if(b>.35) d=b; else {
    float ring_=sin((q.x+.1)*24.),ab=egg(q-vec3(-.68,-.04-.1*q.x*q.x,0),vec3(.92,.33,.42))+.012*ring_*smoothstep(.1,-.2,q.x);
    float th=egg(q-vec3(.28,-.01,0),vec3(.44,.31,.37)),he=egg(q-vec3(.82,-.08,0),vec3(.27,.2,.25));
    take(d,smin(smin(ab,th,.12),he,.07),1);
    vec3 c=q-vec3(.34,-.02,0); float sh=abs(egg(c,vec3(.56,.47,.56)))-.018; if(fine&&sh<.02) sh+=.004*noise(q*40.); take(d,max(sh,.06-c.y+.12*c.x*c.x)*.8,2);
    take(d,wingcase(q,1.),2); take(d,wingcase(q,-1.),2);
    vec3 m=vec3(q.xy,abs(q.z)); take(d,length(m-vec3(.93,.02,.165))-.088,4);
    float t,jaws=length(m-vec3(1.02,-.34,.12))-.5; vec3 o; if(jaws>.15) d=min(d,jaws); else { float gape=.05+.17*chew;
    take(d,limb(m,vec3(.98,-.16,.09),vec3(1.3,-.3,.03+gape*.4),vec3(.05,.02,gape),.05,.008,t,o),3);
    for(int i=0;i<3;i++){ float f=float(i),w=sin(T*5.+f*2.1+sign(q.z))*.03; take(d,limb(m,vec3(.86-.1*f,-.2,.08+.04*f),vec3(1.12-.17*f+w,-.5-.05*f-.1*chew*(1.-f*.3),.1+.07*f+w),vec3(.1,-.03,.03),.024,.007,t,o),3); } }
  }
  if((mask&128)!=0) for(int i=0;i<2;i++){ vec3 a=axes[0]+axes[1]*.98+axes[2]*.08+axes[3]*(float(i)*-.2+.1); float t; vec3 o; float e=limb(p,a,feel[i],vec3(-.1,.34,0),.022,.005,t,o); e+=.003*sin(t*150.); take(d,e*.8,3); }
  for(int i=0;i<6;i++){ if((mask&(1<<i))==0) continue;
    vec3 h=bone[i*3],k=bone[i*3+1],f=bone[i*3+2]; vec3 mid_=(h+k+f)/3.; float rad=max(length(h-mid_),max(length(k-mid_),length(f-mid_)))+.2,far=length(p-mid_)-rad;
    if(far>d||far>.5){ d=min(d,max(far,.3)); continue; }
    vec3 along=normalize(k-h),fall=normalize(f-k),up=normalize(along-fall); float t,s; vec3 o,z;
    float size=i<2?.13:.09,thigh=limb(p,h,k,up*.05,.085,.046,t,o); thigh-=.026*sin(PI*t);
    float shin=limb(p,k,f,up*.17,.056,.006,s,z); shin-=.012*exp(-s*9.);
    float e=smin(thigh,shin,.05); e=min(e,length(p-k)-.07);
    if(fine&&e<.16){ e=min(e,spines(t,o,normalize(up-along*dot(up,along)),along,length(k-h),13.,size)); e=min(e,spines(s,z,normalize(up-fall*dot(up,fall)),fall,length(f-k),17.,size*.75*(1.-s))); }
    take(d,e*.85,5+i);
  }
  return d;
}
vec2 room(vec3 o,vec3 d){ vec3 c=o-vec3(.1,1.35,0),m=1./d,n=m*c,k=abs(m)*vec3(2.75,1.36,2.05),a=-n-k,b=-n+k; return vec2(max(max(a.x,a.y),max(a.z,0.)),min(min(b.x,b.y),b.z)); }
float hunt(vec3 o,vec3 d,int steps){
  vec2 r=room(o,d); if(r.x>r.y) return -1.; sight(o,d); if(mask==0) return -1.; float t=r.x;
  for(int i=0;i<steps;i++){ float e=beast(o+d*t); if(e<.0008+px*t*.35) return t; t+=e*.9; if(t>r.y) break; } return -1.; }
// A loop keeps one copy of the animal in the compiled shader instead of four.
vec3 facing(vec3 p){ vec3 n=vec3(0); for(int i=min(int(time),0);i<4;i++){ vec3 e=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=e*beast(p+e*.0022); } return normalize(n); }
// The studio: a dim room, one long softbox above and a cool one behind.
vec3 studio(vec3 d){
  vec3 c=mix(vec3(.006,.007,.008),B*.05,exp(-abs(d.y-.02)*5.)*.9)+B*.012*smoothstep(1.,-.4,d.y);
  float key=smoothstep(.34,.16,abs(d.x*.6+.24))*smoothstep(.22,.06,abs(d.z-.25))*smoothstep(.55,.8,d.y),strip=smoothstep(.07,.02,abs(d.y-.34-.1*d.x))*smoothstep(.95,.3,abs(d.x))*step(d.z,-.05);
  return c+vec3(1.,.95,.88)*key*(1.5+.8*kick)+mix(B,vec3(1),.4)*strip*(.8+.6*mid); }
const vec3 KEY=vec3(-.36,.87,.33);
vec3 skin(vec3 p,vec3 d,int id){
  vec3 n=facing(p); fine=false; sight(p,n); vec3 r=reflect(d,n),q=inner(p); float f=pow(1.-max(dot(n,-d),0.),5.),lit=max(dot(n,KEY),0.),ao=clamp(beast(p+n*.12)/.12,0.,1.); if(!mirror) ao=ao*.65+.35*clamp(beast(p+n*.3)/.3,0.,1.);
  float shade_=1.; sight(p,KEY); if(!mirror&&lit>0.){ float t=.04; for(int i=0;i<9;i++){ float e=beast(p+KEY*t); shade_=min(shade_,9.*e/t); t+=clamp(e,.03,.2); if(e<.002) break; } shade_=clamp(shade_,0.,1.); }
  float thin=clamp(beast(p-n*.0+KEY*.16)/.16,0.,1.)*.5+.5*pow(clamp(dot(d,KEY)*.5+.5,0.,1.),2.); vec3 env=studio(r)*mix(.35,1.,ao),c;
  if(id==4) return vec3(.002)+env*(.12+.88*f)*1.3;
  if(id==2){ // lacquered back
    float grain=fbm(q*vec3(5.,9.,9.)),pits=noise(q*vec3(60.,90.,90.)); vec3 base=mix(C*.09,A*.06,smoothstep(.35,.8,grain));
    c=base*(.12+1.5*lit*shade_)*ao+A*.05*pow(1.-abs(dot(n,d)),2.)+env*(.09+.9*f)*(.88+.24*pits); float under=smoothstep(.1,-.3,dot(n,axes[2])),vein=smoothstep(.05,.0,abs(fract(q.x*5.+sin(q.z*9.)*.35)-.5)-.03); c=mix(c,mix(C*.05,A*.1,vein)*(1.+4.*glow)+env*.12,under); return c; }
  if(id==1){ // soft body, lit from inside while a long note is held
    float seg=.5+.5*sin((q.x+.1)*24.),v=hist(.35,max(0.,-q.x+.3)*14.); c=mix(C*.12,A*.16,seg)*(.15+lit*shade_)*ao+env*(.05+.5*f);
    c+=mix(A,B,.35)*glow*(.12+1.5*v*v)*pow(seg,3.)*smoothstep(.25,-.05,q.x)*(.3+.7*max(dot(n,-d),0.)); return c; }
  // Legs: amber that glows where it is thin.
  float tip=0.,knee=0.,hit=0.; if(id>4){ int i=id-5; vec3 k=bone[i*3+1],e=bone[i*3+2]; tip=clamp(dot(p-k,e-k)/dot(e-k,e-k),0.,1.); knee=exp(-pow(length(p-k)*6.,2.)); if(length(p-k)>length(p-bone[i*3])&&tip<.01) tip=0.; }
  float stain=fbm(p*vec3(9.)-vec3(0,axes[0].y*9.,0)); vec3 amber=mix(mix(C*.8,A,smoothstep(.3,.75,stain)*.75),mix(A,vec3(1.,.78,.45),.45),smoothstep(.2,1.,tip)); amber=mix(amber,C*.7,knee*.75);
  c=amber*(.05+.75*lit*shade_)*ao*.8+amber*amber*thin*(.25+.6*tip)*mix(.4,1.,ao)+env*(.1+.8*f)*(.5+.9*stain);
  return c;
}
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/${ZOOM.toFixed(1)}; vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${ZOOM.toFixed(1)});
  // A real aperture: eyes and near legs stay sharp, the far side softens.
  float a=dither(1.)*TAU,l=sqrt(dither(2.)+.5)*.026,plane=(length(cam[0])-.55)/dot(d,cam[3]); vec3 focus_=o+d*plane; o+=(cam[1]*cos(a)+cam[2]*sin(a))*l; d=normalize(focus_-o);
  // First the animal, then its image in the water: the same code runs twice.
  vec3 far=mix(vec3(.007,.008,.009),B*.055,exp(-max(d.y+.05,0.)*8.)*.75)*(1.+.35*swell),n=vec3(0,1,0),w=o,r=d; float g=0.,f=0.,crest=0.;
  for(int pass_=0;pass_<2;pass_++){
    float t=hunt(w,r,pass_==0?72:32); vec3 m; bool hit=t>0.;
    if(hit){ vec3 q=w+r*t; beast(q); int id=part; m=skin(q,r,id); if(pass_==0) return m; }
    if(pass_==0){
      if(d.y>-.004) return far;
      g=o.y/-d.y; w=o+d*g; vec2 slope=vec2(noise(vec3(w.xz*1.7,T*.25))-.5,noise(vec3(w.zx*1.7+9.,T*.25))-.5)*.012;
      for(int i=0;i<8;i++){ vec4 k=ring[i]; if(k.z>3.) continue; vec2 v=w.xz-k.xy; float l_=length(v),x=l_-k.z*1.25,e=k.w*exp(-x*x*26.)*exp(-k.z*1.5)*smoothstep(0.,.06,k.z)/(1.+l_*.8),s=cos(x*34.); slope+=v/max(l_,.01)*s*e*.13; crest+=e*max(s,0.); }
      n=normalize(vec3(-slope.x,1.,-slope.y)); f=.04+.96*pow(1.-max(dot(n,-d),0.),5.); r=reflect(d,n); r.y=abs(r.y); r=normalize(r+vec3(dither(3.),0,dither(4.))*.012); w.y+=.004; fine=false; mirror=true; continue;
    }
    if(!hit) m=studio(r)*.6+far*.6;
    float dark=1.; sight(w,KEY); if(mask!=0&&dot(w.xz,w.xz)<12.){ float s=.03; for(int i=0;i<8;i++){ float e=beast(w+KEY*s); dark=min(dark,5.*e/s); s+=clamp(e,.05,.4); } dark=clamp(dark,0.,1.); }
    vec3 c=mix(B,vec3(1),.25)*.05*exp(-dot(w.xz,w.xz)*.05)*(.35+.65*dark)*(1.+.3*swell);
    c+=m*mix(f,1.,.24)*.75+mix(B,vec3(1),.5)*crest*.14; return mix(far,c,exp(-max(g-4.,0.)*.09));
  }
  return far;
}
`;
