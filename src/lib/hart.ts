import { score } from "./score";
import {
  add, chance, clamp, follow, label, look, parts, project, slow, smooth, unit,
  type Part, type Rig, type V,
} from "./rig";
// Hart: a white stag that carries a wood in its crown. It walks one stride a
// cycle, so each hoof meets the water on a quarter. Every track owns branches
// of the antlers, and its notes open blossom there.
const ZOOM = 2.1,
  STRIDE = 1.2,
  DUTY = 0.62;

// ------------------------------------------------------------------- antlers
// One side, in head space: x forward, y up, z out. The other side is mirrored.
type Twig = { a: V; b: V; ra: number; rb: number; bow: V };
const beam: V[] = [[-0.03, 0.07, 0.045], [-0.13, 0.27, 0.2], [-0.23, 0.52, 0.41], [-0.2, 0.8, 0.55], [-0.05, 1.03, 0.58], [0.1, 1.2, 0.5]];
const beams: Twig[] = beam.slice(1).map((b, i) => ({ a: beam[i], b, ra: 0.036 - i * 0.005, rb: 0.031 - i * 0.005, bow: [-0.012, 0, 0.012] }));
const tine = (a: V, b: V, r: number, bow: V = [0.05, -0.05, 0.02]): Twig => ({ a, b, ra: r, rb: 0.006, bow });
const tines: Twig[] = [
  tine([-0.07, 0.15, 0.1], [0.27, 0.34, 0.15], 0.022, [0.03, -0.07, 0.02]),
  tine([-0.15, 0.32, 0.24], [0.22, 0.56, 0.36], 0.021, [0.04, -0.07, 0.03]),
  tine([-0.23, 0.55, 0.43], [0.13, 0.83, 0.46], 0.02),
  tine([-0.22, 0.6, 0.45], [-0.56, 0.86, 0.6], 0.019, [-0.05, -0.05, 0.02]),
  tine([-0.18, 0.84, 0.56], [-0.42, 1.18, 0.68], 0.017, [-0.05, -0.03, 0.03]),
  tine([-0.05, 1.03, 0.58], [-0.12, 1.4, 0.66], 0.015, [-0.03, 0, 0.03]),
  tine([0.03, 1.12, 0.54], [0.33, 1.32, 0.6], 0.014),
];
const shoots: Twig[] = tines.flatMap((t, i) => {
  const at = add(add(t.a, add(t.b, t.a, -1), 0.55), t.bow, 0.9);
  const out: V = [(chance(i + 2) - 0.5) * 0.24, 0.16 + 0.1 * chance(i + 9), i % 2 ? 0.14 : -0.1];
  return [tine(at, add(at, out), 0.011, [0.02, 0, 0.02])];
});
// Blossom grows on everything except the main beams.
const sites = [...tines, ...shoots];
const SITES = sites.length;
const wood = [...beams, ...sites];

// ---------------------------------------------------------------------- body
const joints = new Float32Array(60), // hip, joint, joint, fetlock, hoof for four legs
  bloom = new Float32Array(SITES),
  rings = new Float32Array(32).fill(99), // x along the path, z, age, strength
  head = new Float32Array(4), // position and pitch
  mood = new Float32Array(4), // yaw, ears, glow, bob
  moon = new Float32Array(3),
  path = new Float32Array(1),
  cam = new Float32Array(12);
export const pose = { joints, path };
// Lateral walk: left hind, left fore, right hind, right fore.
const legs = [
  { fore: false, side: -1, x: -0.5, at: 0 },
  { fore: true, side: -1, x: 0.42, at: 0.25 },
  { fore: false, side: 1, x: -0.5, at: 0.5 },
  { fore: true, side: 1, x: 0.42, at: 0.75 },
];
const spring = { raise: 0, vr: 0, nod: 0, vn: 0, ear: 0, turn: 0 };
let phase = 0.1,
  heard = 0,
  ring = 0;

const out = (v: V): V => {
  // Head space to world.
  const [c, s] = [Math.cos(head[3]), Math.sin(head[3])],
    [k, l] = [Math.cos(mood[0]), Math.sin(mood[0])];
  const x = c * v[0] - s * v[1],
    y = s * v[0] + c * v[1];
  return [head[0] + k * x - l * v[2], head[1] + y, head[2] + l * x + k * v[2]];
};
/** Two bones between a and b, bending along x in the given direction. */
function between(a: V, b: V, one: number, two: number, way: number): V {
  const line = add(b, a, -1),
    far = clamp(Math.hypot(...line), Math.abs(one - two) + 0.01, one + two - 0.002),
    along = unit(line);
  const x = (one * one - two * two + far * far) / (2 * far),
    off = Math.sqrt(Math.max(0, one * one - x * x));
  const side = unit([-along[1] * way, along[0] * way, 0]);
  return add(add(a, along, x), side, off);
}

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  const { playing } = score,
    now = score.cycle();
  // The walk is read from the playhead, never from a clock of its own.
  let gone = now - heard;
  heard = now;
  if (!playing || dt <= 0 || gone < 0 || gone > 0.3) gone = 0;
  const before = phase;
  phase += gone;
  if (playing && dt > 0) {
    // Ease back onto the bar after a jump in the song, without ever walking backwards.
    const slip = ((((now - phase) % 1) + 1.5) % 1) - 0.5;
    phase += Math.max(slip * (1 - Math.exp(-dt * 3)), -gone * 0.6);
  }
  path[0] = phase * STRIDE;
  for (let i = 0; i < 8; i++) rings[i * 4 + 2] += dt;
  for (let i = 0; i < SITES; i++) bloom[i] *= Math.exp(-dt * (bloom[i] > 0.75 ? 1.6 : 0.24));
  const count = Math.max(1, parts.length);
  follow(dt, (p: Part, k) => {
    const n = parts.indexOf(p),
      mine = sites.map((_, i) => i).filter((i) => i % count === n % count);
    const low = Math.min(...p.pitch),
      high = Math.max(...p.pitch);
    const u = high > low ? (p.pitch[k] - low) / (high - low) : chance(k + n * 5);
    const site = mine[Math.min(mine.length - 1, Math.floor(u * mine.length))] ?? 0;
    bloom[site] = Math.min(1.25, Math.max(bloom[site], 0.55) + 0.5 * p.hit);
    p.at = out(sites[site].b);
    if (n === 0) spring.vn -= 0.35 * p.hit;
    if (n && p !== slow) spring.ear = Math.max(spring.ear, p.hit * 0.8);
  });
  for (let left = dt; left > 1e-5; left -= 1 / 120) {
    const s = Math.min(left, 1 / 120);
    spring.vr += ((slow?.held ? 1 : 0.15) - spring.raise) * 7 * s - spring.vr * 4.6 * s;
    spring.raise += spring.vr * s;
    spring.vn += -spring.nod * 60 * s - spring.vn * 8 * s;
    spring.nod += spring.vn * s;
  }
  spring.ear *= Math.exp(-dt * 5);
  const bob = 0.014 * Math.cos(phase * Math.PI * 4 + 0.6),
    sway = Math.sin(phase * Math.PI * 4);
  mood.set([0.1 * Math.sin(flow * 0.17) + 0.34 * spring.raise * Math.sin(flow * 0.071 + 0.9), spring.ear, 0.25 * swell + 0.35 * clamp(spring.raise), bob]);
  head.set([
    0.98 - 0.05 * spring.raise + 0.012 * sway,
    1.74 + 0.1 * spring.raise + bob + 0.5 * spring.nod - 0.012 * sway,
    0.05 * mood[0],
    -0.12 + 0.13 * spring.raise + 0.9 * spring.nod + 0.02 * sway,
  ]);

  legs.forEach((leg, i) => {
    const u = (((phase - leg.at) % 1) + 1) % 1,
      half = (STRIDE * DUTY) / 2;
    let x = half - u * STRIDE,
      y = 0,
      curl = 0;
    if (u > DUTY) {
      const s = (u - DUTY) / (1 - DUTY);
      x = -half + STRIDE * DUTY * (s * s * (3 - 2 * s)) - 0.05 * Math.sin(s * Math.PI);
      y = 0.17 * Math.sin(Math.PI * s ** 0.8) ** 1.3;
      curl = Math.sin(Math.PI * Math.min(1, s * 1.15)) * (1 - 0.35 * s);
    }
    const hoof: V = [leg.x + x + (leg.fore ? 0 : -0.06), y, leg.side * (leg.fore ? 0.115 : 0.125)];
    const fetlock = add(hoof, [-0.045 - 0.05 * curl + 0.03 * smooth(0.3, DUTY, u), 0.115 + 0.02 * curl, 0]);
    let top: V, mid: V, low: V;
    if (leg.fore) {
      top = [0.46 + 0.06 * x, 1.08 + bob, leg.side * 0.13];
      mid = [0.36 + 0.3 * x + 0.05 * curl, 0.83 + bob + 0.05 * curl, leg.side * 0.13];
      low = between(mid, fetlock, 0.41, 0.36, 1);
    } else {
      top = [-0.5 + 0.03 * x, 1.14 + bob, leg.side * 0.11];
      mid = [-0.38 + 0.36 * x + 0.07 * curl, 0.84 + bob + 0.05 * curl, leg.side * 0.15];
      low = between(mid, fetlock, 0.43, 0.42, -1);
    }
    joints.set([...top, ...mid, ...low, ...fetlock, ...hoof], i * 15);
    // A hoof has come down since the last frame.
    if (Math.floor(phase - leg.at) > Math.floor(before - leg.at)) {
      rings.set([path[0] + hoof[0], hoof[2], 0, leg.fore ? 1 : 0.75], ring * 4);
      ring = (ring + 1) % 8;
    }
  });

  // The eye circles slowly, and the moon keeps close to the crown.
  const wide = w / Math.min(w, h),
    turn = 0.1 + 0.62 * Math.sin(flow * 0.041 + 0.5) + 0.1 * Math.sin(flow * 0.097),
    high = 0.75 + 0.55 * Math.sin(flow * 0.033 + 4.2),
    away = Math.max(4.75, 6.6 / wide) + 0.45 * Math.sin(flow * 0.029 + 1.2);
  const aim: V = [wide > 1.3 ? 0.42 : 0.2, 1.56, 0];
  const eye: V = [aim[0] + Math.sin(turn) * away, 0.45 + high, Math.cos(turn) * away];
  look(cam, eye, aim);
  const yaw = turn * 0.82 + 0.1;
  moon.set(unit([-Math.sin(yaw), 0.2 + 0.02 * Math.sin(flow * 0.03), -Math.cos(yaw)]));
}

export const rig: Rig = {
  live,
  uniforms: () => [
    ["joints", 3, joints],
    ["bloom", 1, bloom],
    ["rings", 4, rings],
    ["head", 4, head],
    ["mood", 4, mood],
    ["moon", 3, moon],
    ["path", 1, path],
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
  const line = (points: V[], thick: number, alpha = 0.9) => {
    c.lineWidth = thick;
    c.globalAlpha = alpha;
    c.beginPath();
    for (const p of points) c.lineTo(...(project(p, cam, ZOOM, w, h) as [number, number]));
    c.stroke();
  };
  c.lineCap = c.lineJoin = "round";
  const b = mood[3];
  for (let i = 0; i < 4; i++)
    line([0, 1, 2, 3, 4].map((j) => [...joints.slice(i * 15 + j * 3, i * 15 + j * 3 + 3)] as V), 3, i < 2 ? 0.45 : 0.95);
  line([out([0.32, -0.16, 0]), out([0.08, 0.06, 0]), out([-0.06, 0.02, 0]), [0.55, 1.42 + b, 0], [0.3, 1.41 + b, 0], [-0.2, 1.34 + b, 0], [-0.62, 1.38 + b, 0], [-0.78, 1.15 + b, 0]], 3);
  line([out([0.32, -0.2, 0]), out([-0.02, -0.13, 0]), [0.7, 1.12 + b, 0], [0.45, 0.86 + b, 0], [-0.15, 0.92 + b, 0], [-0.4, 0.98 + b, 0]], 2.5);
  for (const side of [1, -1]) {
    const flip = (v: V): V => out([v[0], v[1], v[2] * side]);
    for (const t of wood) line([flip(t.a), flip(add(add(t.a, add(t.b, t.a, -1), 0.5), t.bow)), flip(t.b)], 1 + t.ra * 60, 0.8);
    sites.forEach((t, i) => {
      const [x, y] = project(flip(t.b), cam, ZOOM, w, h);
      c.globalAlpha = 0.3 + 0.7 * clamp(bloom[i]);
      c.beginPath();
      c.arc(x, y, 2 + 6 * bloom[i], 0, 7);
      c.fill();
    });
  }
  for (let i = 0; i < 8; i++) {
    const [x, z, age, power] = rings.slice(i * 4, i * 4 + 4);
    if (age > 3) continue;
    line(Array.from({ length: 33 }, (_, k) => [x - path[0] + Math.cos((k / 16) * Math.PI) * age * 0.5, 0, z + Math.sin((k / 16) * Math.PI) * age * 0.5] as V), 1.5, power * (1 - age / 3) * 0.7);
  }
  c.globalAlpha = 1;
  rig.label(c, w, h, bands);
}

// ------------------------------------------------------------------- shaders
const f = (n: number) => n.toFixed(4);
const v3 = (v: V) => `vec3(${v.map(f).join(",")})`;
const shared = `
uniform float bloom[${SITES}],path; uniform vec4 rings[8],head,mood; uniform vec3 cam[4],moon;
`;

/** The stag, the water it walks on and the wood behind it. */
export const hart = `${shared}
uniform vec3 joints[20]; float px; int kind=0;
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float egg(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float bone(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(ra,rb,t); }
float limb(vec3 p,vec3 a,vec3 b,vec3 bow,float ra,float rb){ vec3 d=b-a; bow-=d*dot(bow,d)/dot(d,d); float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t-bow*4.*t*(1.-t))-mix(ra,rb,t); }
void take(inout float d,float e,int k){ if(e<d){ d=e; kind=k; } }
vec3 facing(vec3 p){ p-=head.xyz; p.xz=rot(mood.x)*p.xz; p.xy=rot(head.w)*p.xy; return p; }
// Kinds: 1 coat, 2 hoof, 3 antler, 4 eye, 5 nose.
float hide(vec3 p){
  vec3 q=p-vec3(0,mood.w,0); float d=1e3; kind=1;
  float far=length((q-vec3(.1,1.2,0))*vec3(.62,1.,1.))-.72; if(far>.3) d=far; else {
    d=egg(q-vec3(.27,1.13,0),vec3(.42,.285,.195)); d=smin(d,egg(q-vec3(-.14,1.145,0),vec3(.46,.225,.18)),.16); d=smin(d,egg(q-vec3(-.52,1.175,0),vec3(.27,.225,.175)),.16);
    d=smin(d,egg(q-vec3(.34,1.33,0),vec3(.24,.1,.075)),.13); d=smin(d,egg(q-vec3(.53,1.05,0),vec3(.19,.2,.13)),.14);
    vec3 z=vec3(q.xy,abs(q.z)); d=smin(d,egg(z-vec3(.4,1.17,.125),vec3(.13,.2,.07)),.05); d=smax(d,-egg(z-vec3(-.2,1.06,.235),vec3(.17,.13,.07)),.1);
    d=smin(d,bone(q,vec3(-.74,1.24,0),vec3(-.84,1.08,0),.045,.03),.05); }
  { // neck with its winter ruff, then the head
    vec3 a=vec3(.47,1.2+mood.w,0),b=head.xyz+vec3(-.075,-.02,0),e=p; e.z*=1.18; float n=limb(e,a,b,vec3(.05,-.045,0),.2,.088); if(n<.4){
      float ruff=limb(e,a+vec3(.12,-.06,0),b+vec3(.02,-.09,0),vec3(.075,-.05,0),.125,.05); float tuft=noise(vec3(p.x*26.+p.y*9.,p.y*7.-p.x*4.,p.z*26.)); ruff-=.028*tuft; n=smin(n,ruff,.07); d=smin(d,n,.13); } else d=min(d,n);
    vec3 v=facing(p); float r=length(v-vec3(.09,0.,0))-.34; if(r>.15) d=min(d,r); else {
      vec3 m=vec3(v.xy,abs(v.z)); float s=egg(v-vec3(.0,.005,0),vec3(.125,.095,.078)); s=smin(s,bone(v,vec3(.04,-.01,0),vec3(.29,-.135,0),.07,.041),.05); s=smin(s,egg(v-vec3(.31,-.143,0),vec3(.045,.038,.034)),.03); s=smin(s,bone(v,vec3(.02,-.075,0),vec3(.27,-.172,0),.042,.018),.03);
      d=smin(d,s,.05); take(d,egg(m-vec3(.085,.004,.062),vec3(.029,.023,.018)),4); take(d,egg(v-vec3(.343,-.135,0),vec3(.018,.022,.025)),5);
      // Ears turn outwards and flick.
      vec3 g=m-vec3(-.075,.04,.06); float open=1.15-.5*mood.y; g.yz=rot(open)*g.yz; g.xy=rot(.45)*g.xy; g.xz=rot(-.5)*g.xz; float u=clamp(g.y/.21,0.,1.),wide=.05*sin(PI*pow(u*.86+.1,.7)); float ear=length(vec3(max(abs(g.x)-wide,0.),g.y-clamp(g.y,0.,.21),g.z+.016-5.*g.x*g.x))-.007; d=smin(d,ear*.8,.012); } }
  for(int i=0;i<4;i++){
    vec3 a=joints[i*5],b=joints[i*5+1],c=joints[i*5+2],e=joints[i*5+3],g=joints[i*5+4]; float bound=bone(p,a,g,.32,.24); if(bound>.12){ d=min(d,bound); continue; }
    bool fore=(i&1)==1; vec3 t=p; float top=fore?limb(t,a,b,vec3(.02,0,0),.125,.066):limb(t,a+vec3(-.02,0,0),b,vec3(-.03,0,0),.165,.09);
    if(!fore) top=smin(top,limb(t,a+vec3(-.13,-.05,0),mix(b,c,.45),vec3(-.02,0,0),.1,.045),.08); float l=limb(t,b,c,fore?vec3(.008,0,0):vec3(-.02,0,0),fore?.056:.07,fore?.032:.03); l=smin(l,length(t-c)-(fore?.034:.033),.025); l=smin(l,bone(t,c,e,.026,.021),.02); l=smin(l,length(t-e)-.026,.02); l=smin(l,bone(t,e,mix(e,g,.6),.021,.024),.015); top=smin(top,l,.06); d=smin(d,top,.075);
    vec3 k=normalize(g-e); float s=dot(t-g,-k); vec3 r=t-g+k*s; float hoof=smax(length(r*vec3(.82,1.,1.15))-mix(.04,.026,clamp(s/.06,0.,1.)),max(-t.y-.002+g.y,s-.062),.008); take(d,hoof,2); }
  return d;
}
float antlers(vec3 p){
  vec3 v=facing(p); v.z=abs(v.z); float far=length((v-vec3(-.1,.72,.36))*vec3(1.,.9,1.))-.72; if(far>.12) return far;
  float d=1e3; vec3 w=v; ${wood.map((t, i) => `d=${i ? "smin(d," : ""}limb(w,${v3(t.a)},${v3(t.b)},${v3(t.bow)},${f(t.ra)},${f(t.rb)})${i ? ",.018)" : ""};`).join(" ")}
  return d-.0022*sin(v.y*70.+noise(v*24.)*5.);
}
float map(vec3 p){ float d=hide(p); take(d,antlers(p),3); return d; }
vec3 air_(vec3 d){ float up=max(d.y,0.),m=max(dot(d,moon),0.); return mix(B*.026+C*.03,C*.011+B*.002,smoothstep(0.,.5,up))+mix(B,vec3(1),.3)*(pow(m,9.)*.04+pow(m,70.)*.09)*(.8+.35*swell); }
// The wood, in four planes that slide past at their own pace. Light and what it lets through.
vec4 wood(vec3 o,vec3 d,float limit){
  vec4 c=vec4(0,0,0,1); if(d.z>-.02) return c;
  for(int i=0;i<4;i++){ float k=float(i),z=-(5.4+3.1*k+1.4*k*k),t=(z-o.z)/d.z; if(t>limit) break; vec3 p=o+d*t; float x=p.x+path,y=p.y,mask=0.; if(y<0.||y>13.) continue;
    for(int j=0;j<2;j++){ float size=1.9+.5*k+float(j)*.9,n=floor(x/size),e=h1(n*7.+k*31.+float(j)*57.+900.); vec2 u=vec2(x-(n+.25+.5*e)*size,y); u.x+=.12*sin(y*.5+e*20.)+(e-.5)*.16*y; float wd=(.04+.1*fract(e*17.))*(1.-.035*y); mask=max(mask,smoothstep(.004*t,-.004*t,abs(u.x)-wd));
      for(int b=0;b<3;b++){ float at=1.7+float(b)*.85+e*1.3,sd=fract(e*(9.+float(b)*4.))<.5?-1.:1.,a=u.x*sd,q=at+a*.75+.16*sin(a*5.+e*9.); mask=max(mask,step(0.,a)*smoothstep(1.5,1.2,a)*smoothstep(.003*t,0.,abs(y-q)-.022*(1.3-a))); } }
    vec3 lq=vec3(x*.8+y*.6,y*.8-x*.6,k*5.+.4*x); lq.xy+=.8*vec2(noise(lq*1.3),noise(lq*1.3+9.)); float leaf=fbm(lq*1.25)+.28*(noise(lq.yzx*6.3+x)-.5)+.2*(noise(lq.zxy*13.+y*3.)-.5); mask=max(mask,.8*smoothstep(.5,.72,leaf+.05*(y-4.8))*smoothstep(2.6,5.4,y)); mask*=smoothstep(13.,8.,y);
    mask*=.97-.1*k; vec3 bark=air_(normalize(vec3(d.x,max(d.y,0.),d.z)))*(1.-exp(-t*.06)*.97); c.rgb+=c.a*mask*bark; c.a*=1.-mask;
    c.rgb+=c.a*(B*.016+C*.012)*exp(-y*1.1)*smoothstep(0.,.7,y)*(.4+.8*noise(vec3(x*.35,y*.8,T*.12+k)))*(.7+.6*loud); }
  return c; }
vec3 sky(vec3 o,vec3 d){
  vec3 c=air_(d); vec2 q=d.xz/(abs(d.y)+.5); c+=stars(q,26.)*.8*smoothstep(.1,.5,d.y);
  float m=acos(clamp(dot(d,moon),-1.,1.)),r=m/.21; if(r<1.06){ vec3 s=normalize(cross(vec3(0,1,0),moon)),t=cross(moon,s); vec2 u=vec2(dot(d,s),dot(d,t))/.21; float seas=fbm(vec3(u*1.7+3.,1.)),pits=noise(vec3(u*9.,4.)); float ball=sqrt(max(1.-r*r,0.)); vec3 face=mix(B,vec3(1.,.95,.86),.75)*(.2+.62*smoothstep(.25,.68,seas)+.1*pits)*(.6+.4*ball); c=mix(c,face*(.75+.25*loud),smoothstep(1.,.985,r)); }
  vec4 w=wood(o,d,1e3); return w.rgb+w.a*c;
}
vec3 fur(vec3 p,vec3 d,float t,int k){
  vec3 n=vec3(0); for(int i=min(int(time),0);i<4;i++){ vec3 e=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=e*map(p+e*(.0018+t*.0002)); } n=normalize(n);
  float ao=clamp(map(p+n*.05)/.045,0.,1.)*.45+.55; ao*=clamp(map(p+n*.18)/.17,0.,1.)*.5+.5;
  if(k==1){ vec3 g=vec3(p.x*15.+p.y*10.,p.y*30.-p.x*12.,p.z*34.); vec3 w=vec3(noise(g),noise(g+31.),noise(g+67.))-.5; vec3 g2=g*2.7; vec3 w2=vec3(noise(g2),noise(g2+31.),noise(g2+67.))-.5; n=normalize(n+w*.2+w2*.3); }
  float rim=pow(1.-max(dot(n,-d),0.),3.),back=max(dot(n,moon)*.6+.4,0.); vec3 key=normalize(cam[1]*-.55+vec3(0,.85,0)-cam[3]*.55); float l=max(dot(n,key)*.8+.2,0.);
  vec3 pale=mix(vec3(1.,.97,.92),B,.12),c;
  vec3 light_=mix(B,vec3(1),.62)*l*l*.72+B*(.022+.03*n.y)+mix(B,vec3(1),.6)*rim*back*1.3; vec3 crown=vec3(head.x-.1,head.y+.75,0)-p; float open=0.; for(int i=0;i<${SITES};i++) open+=bloom[i]; light_+=A*open/${SITES}.*.42*max(dot(n,normalize(crown))*.6+.4,0.)/(.35+dot(crown,crown));
  if(k==1){ float shade_=.84+.12*noise(p*vec3(3.,4.,3.))+.16*noise(vec3(p.x*38.+p.y*22.,p.y*52.-p.x*24.,p.z*70.)); shade_*=1.-.45*smoothstep(.55,.15,p.y)*.6; c=pale*light_*shade_*ao*.92; vec3 v=facing(p); c*=mix(1.,.45,smoothstep(.2,.33,v.x)*step(length(v),.6)); c+=A*mood.z*.05*rim; }
  else if(k==2) c=vec3(.03,.028,.03)*(1.+light_*3.)+rim*back*B*.3;
  else if(k==4) c=vec3(.006)+vec3(1)*pow(max(dot(reflect(d,n),normalize(key+vec3(0,.3,0))),0.),40.)*.9+A*.03;
  else if(k==5) c=vec3(.018)+light_*.06+pow(max(dot(reflect(d,n),key),0.),20.)*.12;
  else { float far=length(facing(p)); float sap=smoothstep(.6,1.,hist(.05,far*13.)); c=mix(vec3(.62,.5,.38),pale,smoothstep(.2,1.,far))*light_*ao*(.8+.35*noise(p*vec3(40.,12.,40.)))+mix(A,vec3(1.,.75,.4),.4)*(.03+.42*sap)*(.45+.55*max(dot(n,-d),0.)); }
  return c;
}
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/${f(ZOOM)}; vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${f(ZOOM)}),sum=vec3(0),mul=vec3(1);
  for(int pass_=0;pass_<2;pass_++){
    float water=d.y<-.0005?o.y/-d.y:1e3; vec3 m=1./d,n_=m*(o-vec3(.24,1.66,0)),k_=abs(m)*vec3(1.24,1.74,.98),a_=-n_-k_,b_=-n_+k_; float t=max(max(a_.x,a_.y),max(a_.z,0.)),stop=min(min(min(b_.x,b_.y),b_.z),water); bool hit=false; int k=0; float near=1.;
    if(t<stop){ t+=dither(float(pass_))*.004; for(int i=0;i<(pass_==0?90:56);i++){ float e=map(o+d*t); near=min(near,e/max(t,.1)); if(e<.0008+px*t*.35){ hit=true; k=kind; break; } t+=e*.88; if(t>stop) break; } }
    if(hit){ sum+=mul*fur(o+d*t,d,t,k); break; }
    if(water>900.){ sum+=mul*sky(o,d); break; }
    if(pass_==0){ vec4 w=wood(o,d,water); sum+=w.rgb; mul*=w.a; } vec3 q=o+d*water; if(pass_==1||water>90.){ sum+=mul*air_(normalize(vec3(d.x,.002,d.z))); break; }
    vec2 g=vec2(q.x+path,q.z),slope=(vec2(noise(vec3(g*vec2(2.,4.),T*.35)),noise(vec3(g.yx*vec2(4.,2.)+9.,T*.35)))-.5)*.022; float foam=0.;
    for(int i=0;i<8;i++){ vec4 r=rings[i]; if(r.z>7.) continue; vec2 u=g-r.xy; float l=length(u),x=l-r.z*.62,e=r.w*exp(-x*x*34.)*exp(-r.z*.75)/(1.+l); slope+=u/max(l,.01)*cos(x*34.)*e*.34; foam+=exp(-pow((l-r.z*.62)*26.,2.))*r.w*exp(-r.z*1.1); }
    slope/=1.+water*.07; vec3 n=normalize(vec3(-slope.x,1.,-slope.y)); float fr=.5+.5*pow(1.-max(dot(n,-d),0.),3.); vec3 mist=air_(normalize(vec3(d.x,.03,d.z))); float haze=1.-exp(-max(water-4.,0.)*.055);
    sum+=mul*(mist*haze*.75+C*.004+mix(A,vec3(1),.3)*foam*.13); mul*=vec3(.9,.95,1.)*fr*(1.-haze*.75); o=q+vec3(0,.002,0); d=reflect(d,n); d.y=abs(d.y)+.001;
  }
  return sum;
}`;

/** Blossom in the crown, flowers where the hooves fall, and petals in the wind. */
export const petals = `${shared}
const vec3 from[${SITES}]=vec3[${SITES}](${sites.map((t) => v3(t.a)).join(",")});
const vec3 to[${SITES}]=vec3[${SITES}](${sites.map((t) => v3(t.b)).join(",")});
const vec3 arc[${SITES}]=vec3[${SITES}](${sites.map((t) => v3(t.bow)).join(",")});
vec3 world(vec3 v){ v.xy=v.xy*rot(head.w); v.xz=v.xz*rot(mood.x); return v+head.xyz; }
vec3 branch(int s,float t){ return from[s]+(to[s]-from[s])*t+arc[s]*4.*t*(1.-t); }
// One point of a five-petalled flower, facing n.
vec3 flower(vec3 g,vec3 n,float open,out float heart){
  heart=step(.86,g.z); vec3 s=normalize(cross(n,vec3(.31,.2,.93))),t=cross(n,s); float r=sqrt(g.x),k=floor(g.y*5.),a=(k+.5+(fract(g.y*5.)-.5)*(.5+.5*sin(PI*min(r*1.1,1.))))*TAU/5.; if(heart>.5){ r*=.2; a=g.y*TAU; }
  float cup=mix(1.35,.28,open)*r; return (s*cos(a)+t*sin(a))*sin(min(r*1.5,1.6)-cup*.35)*r+n*(cup*r*.7+heart*.12); }
void shape(float i){
  vec3 g=h3(i),p; aperture=0.; S=1.5; K=vec3(0); P=vec3(0,0,9.); float mirror=1.,heart=0.;
  if(i<54000.){ // crown
    if(mod(i,4.)==3.) mirror=-1.; float id=mod(floor(i/4.),${SITES * 2 * 7}.),s_=mod(id,${SITES}.); int s=int(s_); vec3 h=h3(id+3e5),k=h3(id+7e5); float side=mod(floor(id/${SITES}.),2.)<.5?-1.:1.,open=clamp(bloom[s]*1.15-h.x*.35+.2+.12*swell,.12,1.); float t=mix(.3,1.03,sqrt(h.y));
    vec3 c=branch(s,min(t,1.)),n=normalize(k-.5+vec3(0,.35,.12)); c+=n*.016; float size=(.024+.078*open)*(.7+.6*h.z); c+=flower(g,n,open,heart)*size; c.z*=side; p=world(c); p+=.006*sin(T*1.3+h*30.);
    float lit=.22+.55*open+1.1*max(bloom[s]-.75,0.); K=mix(mix(A,vec3(1.,.78,.82),.1+.35*h.z),vec3(1.,.62,.16)*1.2,heart)*lit*.085*(.35+.9*g.x); S=2.6; if(mirror<0.) K*=.5;
  } else if(i<72000.){ // each hoof leaves a small garden
    float n=mod(i,8.),id=floor(mod(i,144.)/8.)+n*18.; vec4 r=rings[int(n)]; if(r.z>8.) return; vec3 h=h3(id+floor(r.x*50.)*3.); float late=h.x*.7,grow=smoothstep(late,late+1.1,r.z)*smoothstep(8.,5.5,r.z); if(grow<=0.) return; float a=h.y*TAU,far=.05+.42*sqrt(h.z); vec3 c=vec3(r.x-path+cos(a)*far,0,r.y+sin(a)*far*.8); float tall=(.05+.15*fract(h.x*7.))*grow;
    vec3 nn=normalize(vec3(cos(a)*.4,1.,sin(a)*.4+.3)); if(g.z<.14){ p=c+vec3(.012*sin(g.x*3.+h.y*9.),tall*g.x,0); K=mix(B,vec3(.4,1.,.6),.4)*.05*grow; } else { p=c+vec3(0,tall,0)+flower(vec3(g.x,g.y,(g.z-.14)/.86),nn,grow,heart)*(.02+.035*grow)*(.7+.6*h.x); K=mix(mix(B,vec3(1),.3),vec3(1.,.65,.2)*1.4,heart)*.085*grow*(.6+1.6*exp(-r.z*1.2)); }
    if(mod(floor(i/144.),4.)<1.){ p.y=-p.y; K*=.5; } S=1.7;
  } else if(i<80000.){ // petals let go and drift behind
    float id=floor((i-72000.)/16.); vec3 h=h3(id+11.),k=h3(id+91.); int s=int(h.x*${SITES}.); float life=9.+5.*h.y,q=T*.75/life+h.z,age=fract(q)*life+g.z*.035; vec3 c=branch(s,.6+.4*k.x); c.z*=k.y<.5?-1.:1.; p=world(c)+vec3(-(.32+.3*k.z)*age-.012*age*age,-.035*age*age*(.5+k.x)-.05*age,(k.y-.5)*.22*age)+.09*sin(vec3(1.7,1.3,1.1)*age+h*20.)*min(age,1.); float rest_=step(p.y,.008); p.y=max(p.y,.008);
    float a=age*2.3+h.x*40.; vec3 u=vec3(cos(a),sin(a)*(1.-rest_),0),v=vec3(-sin(a)*.4*(1.-rest_),.3*cos(a)*(1.-rest_),1.); vec2 l=(g.xy-.5)*vec2(1.,.62); p+=(u*l.x+v*l.y)*.045; K=mix(A,vec3(1.,.9,.88),.45)*.2*smoothstep(0.,.5,age)*smoothstep(life,life-2.,age)*(.35+bloom[s]); S=2.;
  } else { // motes of light over the water
    vec3 h=h3(i+5.); p=(h-vec3(.5,0,.62))*vec3(12.,2.6,9.); p.x=mod(p.x-path*1.+T*.05+6.,12.)-6.; p+=.12*sin(T*.4+g*40.); K=mix(A,vec3(1.,.8,.4),.5)*(.04+.5*pow(g.x,6.))*(.35+.65*sin(T*1.2+g.y*60.))*(.5+1.2*air); K=max(K,0.); S=1.2+2.2*pow(g.z,8.); }
  p.y*=mirror; vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.4) return;
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${f(ZOOM)}/z,0.); S*=clamp(4.4/z,.5,3.5); K*=smoothstep(.4,1.2,z);
}`;
