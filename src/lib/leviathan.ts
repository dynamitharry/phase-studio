import { score } from "./score";
import {
  clamp, follow, label, look, parts, project, quick, rest, slow,
  type Part, type Rig, type V,
} from "./rig";
// Leviathan: the skeleton of a whale in mended porcelain, swimming in time.
// Notes play the ribs from low to high like a keyboard. The first track is the
// heart, long notes lift the flippers, and the body it once had is only light.
export const RIBS = 14,
  ZOOM = 2;
const RIB_START = -0.95,
  RIB_STEP = 0.15;
const ribs = new Float32Array(RIBS),
  pulses = new Float32Array(8), // age and strength of light running down the spine
  swim = new Float32Array(4), // phase, stroke, roll, jaw
  soul = new Float32Array(4), // heart, flipper lift, flipper spread, glow
  cam = new Float32Array(12);
const spring = { stroke: 0.55, vs: 0, jaw: 0, vj: 0, lift: 0, vl: 0, heart: 0 };
let next = 0,
  phase = 0,
  tail: Part | undefined;

// The same curve bends the bones in the shader.
const bend = (x: number, flow: number) => {
  const far = clamp((0.9 - x) / 3.9) ** 1.6;
  return [
    (0.05 + 0.4 * far) * swim[1] * Math.sin(phase + x * 1.15),
    (0.03 + 0.2 * far) * Math.sin(flow * 0.21 + x * 0.55),
  ];
};
const body = (x: number, y: number, z: number, flow: number): V => {
  const [by, bz] = bend(x, flow),
    c = Math.cos(swim[2]),
    s = Math.sin(swim[2]);
  return [x, c * (y + by) - s * (z + bz), s * (y + by) + c * (z + bz)];
};

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  const { cps, playing } = score;
  for (let i = 0; i < RIBS; i++) ribs[i] *= Math.exp(-dt * 3.2);
  for (let i = 0; i < 4; i++) pulses[i * 2] += dt;
  const melodic = (p: Part) => new Set(p.pitch).size > 1;
  follow(dt, (p, k) => {
    if (p === parts[0]) {
      spring.heart = p.hit;
      spring.vj += 0.5 * p.hit;
    }
    if (p !== parts[0] && melodic(p)) {
      // Lowest note at the last rib, highest at the first, for each track.
      const low = Math.min(...p.pitch),
        high = Math.max(...p.pitch);
      const at = ((p.pitch[k] - low) / (high - low)) * (RIBS - 1);
      for (let i = 0; i < RIBS; i++)
        ribs[i] = Math.max(ribs[i], p.hit * Math.exp(-((i - at) ** 2) * (p === quick ? 3 : 0.9)));
    }
    if (p !== parts[0] && (!melodic(p) || p === tail)) {
      pulses.set([0, p.hit * (p === tail ? 1 : 0.5)], next * 2);
      next = (next + 1) % 4;
    }
    if (p === tail) spring.vs += 0.9 * p.hit;
  });
  // The deepest remaining track beats the tail.
  const mean = (p: Part) => p.pitch.reduce((a, b) => a + b, 0) / (p.pitch.length || 1);
  const pool = rest.filter((p) => p !== parts[0]);
  tail = pool.length ? pool.reduce((a, b) => (mean(b) < mean(a) ? b : a)) : undefined;
  for (let left = dt; left > 1e-5; left -= 1 / 120) {
    const s = Math.min(left, 1 / 120);
    spring.vs += ((playing ? 0.62 + 0.3 * swell : 0.3) - spring.stroke) * 22 * s - spring.vs * 5 * s;
    spring.stroke += spring.vs * s;
    spring.vj += (0.05 + 0.1 * swell - spring.jaw) * 60 * s - spring.vj * 9 * s;
    spring.jaw += spring.vj * s;
    const want = slow?.held ? 0.55 + 0.4 * slow.hit : -0.15;
    spring.vl += (want - spring.lift) * 9 * s - spring.vl * 4.2 * s;
    spring.lift += spring.vl * s;
  }
  spring.heart *= Math.exp(-dt * 4.2);
  // One full stroke of the tail every two cycles.
  phase += dt * (playing ? cps * Math.PI : 0.35);
  swim.set([phase % (Math.PI * 200), clamp(spring.stroke, 0.2, 1.5), 0.16 * Math.sin(flow * 0.13) + 0.05 * Math.sin(flow * 0.31), clamp(spring.jaw, 0, 0.5)]);
  soul.set([spring.heart, spring.lift, clamp(0.4 + 0.6 * spring.lift), swell]);

  if (parts[0]) parts[0].at = body(0.5, -0.5, 0, flow);
  const raise = 0.85 * spring.lift - 0.35;
  if (slow) slow.at = body(0.3, -0.32 + 1.25 * Math.sin(raise), 0.4 + 1.25 * Math.cos(raise), flow);
  let best = 0;
  ribs.forEach((v, i) => v > ribs[best] && (best = i));
  if (quick) quick.at = body(RIB_START + best * RIB_STEP - 0.12, -0.5, 0.42, flow);
  for (const p of pool)
    p.at = p === tail ? body(-2.9, 0, 0, flow) : body(-1.55, 0.28, 0, flow);

  // Drift past the whale: broadside, ahead of it and from below.
  const wide = w / Math.min(w, h),
    turn = 0.12 + 0.8 * Math.sin(flow * 0.043 + 0.5),
    high = 0.2 + 1.15 * Math.sin(flow * 0.037 + 0.9),
    away = Math.max(4.75, 8.2 / wide) + 0.4 * Math.sin(flow * 0.029 + 1);
  const aim: V = [(wide > 1.3 ? 0.3 : 0) - 0.1 * Math.sin(turn), -0.12, 0];
  look(cam, [aim[0] + Math.sin(turn) * away, aim[1] + high * 1.5, Math.cos(turn) * away], aim);
}

export const rig: Rig = {
  live,
  uniforms: () => [
    ["ribs", 1, ribs],
    ["pulses", 1, pulses],
    ["swim", 4, swim],
    ["soul", 4, soul],
    ["cam", 3, cam],
  ],
  label: (c, w, h, bands) => label(c, w, h, bands, cam, ZOOM),
};

let clock = 0;
/** Line drawing for browsers without WebGL 2. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number, bands: Float32Array) {
  const dt = clamp(time - clock, 0, 0.07),
    flow = time * 0.8;
  clock = time;
  live(dt, flow, 0.3, w, h);
  const line = (n: number, at: (u: number) => V) => {
    c.beginPath();
    for (let i = 0; i <= n; i++) c.lineTo(...(project(at(i / n), cam, ZOOM, w, h) as [number, number]));
    c.stroke();
  };
  c.lineWidth = 3;
  line(60, (u) => body(-2.9 + 4.2 * u, 0, 0, flow));
  for (let i = 0; i < RIBS; i++) {
    c.globalAlpha = 0.35 + 0.65 * ribs[i];
    c.lineWidth = 1.2 + 2.5 * ribs[i];
    const x = RIB_START + i * RIB_STEP,
      size = Math.sin((Math.PI * (i + 1.6)) / 16.5) ** 0.6;
    for (const side of [1, -1])
      line(14, (u) => body(x - 0.35 * u, -0.6 * size * (1 - Math.cos(u * 2.6)), side * 0.5 * size * Math.sin(u * 2.6), flow));
  }
  c.globalAlpha = 0.9;
  c.lineWidth = 2;
  for (const side of [1, -1]) {
    line(12, (u) => body(1.2 + 1.8 * u, 0.12 - 0.35 * u * u, side * 0.3 * (1 - u), flow));
    line(12, (u) => body(1.25 + 1.7 * u, -0.25 - (0.2 + 1.2 * swim[3]) * u, side * 0.45 * Math.sqrt(1 - u), flow));
    line(8, (u) => body(0.95 - 0.8 * u, -0.4 + (0.75 * spring.lift - 0.3) * u, side * (0.4 + 0.9 * u), flow));
  }
  c.globalAlpha = 1;
  rig.label(c, w, h, bands);
}

const shared = `
uniform float ribs[${RIBS}],pulses[8]; uniform vec4 swim,soul; uniform vec3 cam[4];
vec2 bend(float x){ float f=pow(clamp((.9-x)/3.9,0.,1.),1.6); return vec2((.05+.4*f)*swim.y*sin(swim.x+x*1.15),(.03+.2*f)*sin(T*.21+x*.55)); }
float girth(float i){ return pow(max(sin(PI*(i+1.6)/16.5),0.),.6); }
float spark(float x){ float s=0.; for(int i=0;i<4;i++){ float k=x-(1.3-pulses[i*2]*3.4); s+=pulses[i*2+1]*exp(-k*k*14.)*exp(-pulses[i*2]*.5); } return s; }
`;

/** Bones as a distance field, straightened along the spine before measuring. */
export const leviathan = `${shared}
float px; float id=0.,key=-1.; // part: 1 spine, 2 rib, 3 skull, 4 flipper
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float egg(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float slab(vec3 p,vec3 b,float r){ vec3 e=abs(p)-b; return length(max(e,0.))+min(max(e.x,max(e.y,e.z)),0.)-r; }
float limb(vec3 p,vec3 a,vec3 b,vec3 bow,float ra,float rb,out float t){ vec3 d=b-a; bow-=d*dot(bow,d)/dot(d,d); t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t-bow*4.*t*(1.-t))-mix(ra,rb,t); }
void take(inout float d,float e,float i){ if(e<d){ d=e; id=i; } }
vec3 straight(vec3 p){ p.yz=rot(swim.z)*p.yz; p.yz-=bend(p.x); return p; }
float bones(vec3 q){
  float d=1e3,t; vec3 m=vec3(q.xy,abs(q.z));
  { // spine: drums, blades above and wings to the sides
    float i=clamp(floor(q.x/.17+.5),-17.,7.),x0=i*.17,size=smoothstep(-3.2,-.2,x0)*(1.-.35*smoothstep(.4,1.2,x0)),r=mix(.022,.1,size); vec3 c=vec3(q.x-x0,q.y,q.z);
    vec2 e=vec2(length(c.yz)-r*(.86+.5*smoothstep(.02,.07,abs(c.x))),abs(c.x)-.058); take(d,length(max(e,0.))+min(max(e.x,e.y),0.)-.01,1.);
    float lean=q.x+.32*max(q.y,0.),j=clamp(floor(lean/.17+.5),-15.,7.),s2=smoothstep(-3.1,-.6,j*.17)*(1.-.5*smoothstep(.3,1.3,j*.17)),tall=.04+.3*s2;
    take(d,slab(vec3(lean-j*.17,q.y-.06-tall*.5,q.z),vec3(.028+.02*smoothstep(.1,.35,q.y),tall*.5,.004),.009),1.);
    float side=.05+.2*s2*smoothstep(-.6,-1.1,j*.17)+.05*s2; take(d,slab(vec3(c.x,q.y+.01,m.z-side*.5),vec3(.03,.003,side*.5),.009),1.); }
  if(q.x>-1.7&&q.x<1.5){ // ribs, swept back as they fall
    float low=min(q.y,0.),x=q.x-.36*low-.12*low*low,i=clamp(floor((x-(${RIB_START}))/${RIB_STEP}+.5),0.,${RIBS - 1}.),g=girth(i),ry=.62*g,rz=.5*g; vec2 r=vec2(rz,ry),v=vec2(q.z,q.y+ry*.97);
    float a=length(v/r),b=length(v/(r*r)),ring=a*(a-1.)/max(b,1e-3); float thick=.017+.012*smoothstep(-.9,0.,q.y); vec2 e=vec2(ring*1.25,(x-(${RIB_START})-i*${RIB_STEP})*.8);
    float s=smax(length(e)-thick,-(v.y+ry*.72+.05*sin(i*2.3)),.02); if(s<d){ d=s; id=2.; key=i; } }
  float head=length(q-vec3(2.05,-.12,0))-1.15; if(head>.25) d=min(d,head); else { // skull
    vec3 c=q-vec3(1.45,.02,0); float s=egg(c,vec3(.34,.23,.36)); float arch=.2*smoothstep(1.4,3.1,q.x)*(q.x-1.4);
    vec3 k=vec3(q.x-2.2,q.y-.06+arch,m.z); float taper=smoothstep(3.12,1.35,q.x); s=smin(s,slab(k,vec3(.84,.012+.05*taper,.02+.22*taper*taper),.022)*.75,.12);
    s=smax(s,-(slab(vec3(k.x,k.y,m.z-.045-.05*taper),vec3(.62,.2,.012+.012*taper),.008)),.02); s=smax(s,-egg(m-vec3(1.62,.0,.35),vec3(.15,.1,.13)),.04); s=smin(s,limb(m,vec3(1.3,.06,.3),vec3(1.8,-.02,.3),vec3(0,.05,.09),.04,.03,t),.05); take(d,s,3.);
    vec3 j=m-vec3(1.33,-.17,0); j.xy=rot(-swim.w)*j.xy; take(d,limb(j,vec3(0,0,.35),vec3(1.72,-.03,.035),vec3(0,-.05,.2),.055,.026,t),3.); }
  { // flippers: one arm, five fingers with knuckles
    vec3 s=vec3(.98,-.32,.4),f=m-s; float up=.35-soul.y*.85; f.yz=rot(up)*f.yz; float far=length(f-vec3(-.35,0,.55))-1.05; if(far>.25) d=min(d,far); else {
      take(d,slab(vec3(f.x*.9+.1*f.y,f.y-.12,f.z+.02),vec3(.13,.2,.008),.012),4.);
      float a=limb(f,vec3(0),vec3(-.12,0,.3),vec3(0),.05,.04,t); a=smin(a,limb(f,vec3(-.09,0,.3),vec3(-.2,0,.58),vec3(0),.032,.03,t),.03); a=smin(a,limb(f,vec3(-.17,0,.3),vec3(-.3,0,.56),vec3(0),.028,.028,t),.03);
      for(int i=0;i<5;i++){ float k=float(i),w=k-1.6,open=.1+.13*soul.z; vec3 g=vec3(-.2-.035*k,0,.6-.012*k),v=vec3(-sin(.42+w*open),-.05*k*soul.z,cos(.42+w*open))*(.92-.16*abs(k-1.)); float e=limb(f,g,g+v,vec3(-.06,0,0),.024,.008,t); e-=.008*pow(abs(cos(t*PI*5.)),6.)*(1.-t); a=min(a,e); }
      take(d,a,4.); } }
  return d;
}
float map(vec3 p){ return bones(straight(p))*.78; }
vec2 room(vec3 o,vec3 d){ vec3 m=1./d,n=m*(o-vec3(.05,-.1,0)),k=abs(m)*vec3(3.2,1.25,1.75),a=-n-k,b=-n+k; return vec2(max(max(a.x,a.y),max(a.z,0.)),min(min(b.x,b.y),b.z)); }
vec3 water(vec3 d){ float up=d.y*.5+.5; vec3 c=mix(C*.018,B*.036,pow(up,3.)); float a=atan(dot(d,cam[1]),1.5-d.y)*9.,ray=noise(vec3(a+T*.06,T*.05,1.))*noise(vec3(a*2.3-T*.05,T*.08,5.))*(.6+.8*noise(vec3(a*7.,T*.12,9.))); return c+B*pow(ray,2.2)*smoothstep(-.1,1.,d.y+.25)*(.2+.35*swell); }
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/${ZOOM}.; vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${ZOOM}.),sea=water(d),c=sea; vec2 r=room(o,d); float t=r.x+dither(0.)*.01,hit=-1.;
  if(r.x<r.y) for(int i=0;i<84;i++){ float e=map(o+d*t); if(e<.0007+px*t*.4){ hit=t; break; } t+=e; if(t>r.y) break; }
  vec3 heart=vec3(.5,-.5,0); heart.yz+=bend(.5); heart.yz=heart.yz*rot(swim.z); float beat=soul.x;
  if(hit>0.){
    vec3 w=o+d*hit,q=straight(w); bones(q); float part=id,note=key; vec3 n=vec3(0); for(int i=min(int(time),0);i<4;i++){ vec3 e=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=e*map(w+e*.0025); } n=normalize(n);
    float ao=clamp(map(w+n*.07)/.055,0.,1.)*.6+.4*clamp(map(w+n*.22)/.17,0.,1.),f=pow(1.-max(dot(n,-d),0.),4.),up=n.y*.5+.5;
    // Light through waves, wandering over the bones.
    vec2 s=w.xz*1.7+vec2(T*.1,0); float net=1.-abs(noise(vec3(s*1.6,T*.35))-.5)*2.,net2=1.-abs(noise(vec3(s*2.3+4.,T*.3+7.))-.5)*2.; float rays=pow(net*net2,7.)*1.8;
    vec3 bone=mix(vec3(.86,.84,.8),B,.16)*(.9+.1*noise(q*22.));
    vec3 lamp=normalize(vec3(.25,.9,0.)+cam[2]*.2-cam[3]*.45); c=bone*(B*.07*up+C*.03+vec3(.95,1.,1.)*pow(max(dot(n,lamp),0.),1.25)*(.36+1.*rays))*ao;
    c+=mix(B,vec3(1),.5)*f*.22*ao+vec3(1)*pow(max(dot(reflect(d,n),normalize(vec3(.2,.95,.3))),0.),50.)*.55*ao;
    // The heart lights the ribcage from within.
    vec3 l=heart-w; float k=dot(l,l); c+=bone*A*max(dot(n,l)/sqrt(k)*.7+.3,0.)*(.018+.4*beat)/(.12+k*2.6)*ao;
    // Mended cracks: seams of gold that carry the notes.
    vec3 wq=q*3.5+noise(q*8.)*.8; float seam=min(abs(noise(wq+3.)-.5),abs(noise(wq*1.3+17.)-.47)),gold=smoothstep(.017,.005,seam),run=spark(q.x),lit=part==2.?ribs[int(note)]:0.; if(part==4.) lit=max(0.,soul.y)*.35;
    vec3 metal=A*(.1+1.3*pow(max(dot(reflect(d,n),normalize(vec3(.3,.8,.5))),0.),5.)); c=mix(c,metal*ao,gold*.95); c+=A*gold*(run*3.2+lit*3.5+.15+.3*swell);
    c+=mix(A,vec3(1.,.85,.6),.25)*lit*lit*(part==2.?2.4:.0)*(.4+.6*max(dot(n,-d),0.)); if(part==1.) c+=A*run*.55;
    c=mix(c,sea,1.-exp(-max(hit-3.2,0.)*.13));
  }
  { float h=dot(heart-o,d); vec3 g=o+d*h-heart; float e=dot(g,g); if(hit<0.||hit>h) c+=A*(exp(-e*170.)*(.7+3.*beat)+exp(-e*16.)*(.05+.34*beat)); else c+=A*exp(-e*16.)*.12*beat; }
  return c;
}`;

/** The living body, drawn only where it turns away from the eye, and the snow. */
export const ghost = `${shared}
void shape(float i){
  vec3 h=h3(i),g=h3(i+7e5),p,n; float shine=1.,a=h.y*TAU; aperture=0.; S=1.05; K=vec3(0);
  if(i<5000.){ // marine snow
    p=(h-.5)*vec3(11.,6.,8.); p.x=mod(p.x-T*.16*(.5+g.x)+5.5,11.)-5.5; p.y+=.12*sin(T*.3+g.y*40.); p.z+=.1*sin(T*.2+g.z*40.);
    K=mix(B,vec3(1),.4)*(.04+.4*pow(g.x,8.))*(1.+1.5*air); S=1.1+2.6*pow(g.y,10.);
  } else {
    float x,w; bool fin=i<26000.,arm=!fin&&i<42000.;
    if(fin){ // flukes
      float s=h.x*2.-1.,u=abs(s),chord=(.05+.5*pow(1.-u,.7))*(1.-.35*exp(-u*u*60.)); w=g.x; float edge=pow(abs(w*2.-1.),6.); x=-3.02-.55*u*u-.18*u-chord*(w-.35); p=vec3(x,.0,s*1.12); n=vec3(0,1,0); shine=.12+1.1*edge+.5*pow(u,8.); p.y+=(g.y-.5)*.03; p.yz+=bend(max(x,-3.5));
    } else if(arm){ // flippers follow their bones
      float s=g.z<.5?-1.:1.,u=pow(h.x,.8),side=h.y*2.-1.; float width=.03+.27*sin(PI*pow(u,.75)*.86+.35)*(.75+.4*soul.z); vec3 f=vec3(-.03-.62*u-.12*u*u+side*width,(g.x-.5)*.05,1.42*u); float up=.35-soul.y*.85; f.yz=f.yz*rot(up); p=vec3(.98,-.32,.4)+f; p.z*=s; shine=.1+1.2*pow(abs(side),8.)+.6*pow(u,14.); p.yz+=bend(p.x);
    } else { // trunk
      x=3.2-6.3*pow(h.x,.92); float u=(3.2-x)/6.3; float r=.72*pow(sin(PI*pow(u,.58)*.985),.7)*(1.-.3*u)+.025; float ry=r*(1.+.1*sin(PI*u)),rz=r*.92; vec2 e=vec2(cos(a),sin(a)); p=vec3(x,e.y*ry-.3*sin(PI*pow(u,.7)),e.x*rz);
      n=normalize(vec3(.25*(u<.25?1.:-1.),e.y/ry*r,e.x/rz*r)); p+=n*(.015+.05*pow(g.x,6.)*(1.+2.*heave*kick)); p.yz+=bend(p.x);
      n.yz=n.yz*rot(swim.z); vec3 v=normalize(cam[0]-vec3(p.x,p.yz*rot(swim.z))); shine=pow(1.-min(abs(dot(n,v)),1.),2.6)*1.25+.03;
      shine*=.55+1.3*hist(.1+.7*u,u*20.); }
    p.yz=p.yz*rot(swim.z); K=mix(B,mix(A,vec3(1),.3),clamp(spark(x)*.8,0.,.8))*shine*.17*(.4+.5*soul.w+.5*max(soul.y,0.)+.7*spark(x))*(.4+g.y);
  }
  vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.4){ P=vec3(0,0,9.); return; }
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${ZOOM}./z,0.); S*=clamp(4.7/z,.5,4.); K*=smoothstep(.4,1.4,z)*exp(-max(z-4.,0.)*.12);
}`;
