import { street } from "./worlds";
import { specimen, rig as insect } from "./specimen";
import { leviathan, ghost, rig as whale } from "./leviathan";
import { cathedral, flock, rig as nave } from "./cathedral";
import { hart, petals, rig as stag } from "./hart";
import { monolith, sparks, rig as slabs } from "./monolith";
import { rig as dancer } from "./dancer";
import { room, dust } from "./silk";
import { rig as regent } from "./regina";
import { macro, sparks as arcs } from "./board";
import { rig as dragon } from "./wyrm";
import { air, embers } from "./storm";
import type { Rig } from "./rig";
// The art scenes, written as light. `field` colours every pixel and `points`
// places luminous grains in space; both listen to the same few signals:
//   T flow time (runs faster with the music, rests in silence) · time seconds
//   bass mid air 0–1 per range · loud, swell slow loudness · kick soft onset
//   heave how much a beat may move or enlarge things, 0 when it only lights them
//   band(u) live spectrum · hist(u, age) the same spectrum `age` rows ago
// A is the theme accent. B and C are companions, given as hue offsets.
export type Scene = {
  hues: [number, number];
  trail: number; // light kept per 1/60 s
  zoom?: number;
  glow?: number;
  expose?: number;
  scale?: number;
  field?: string;
  points?: string;
  count?: number;
  sim?: string;
  plate?: boolean;
  grows?: boolean;
  rig?: Rig; // posed from the tracks
  solid?: "cloth" | "machine" | "beast"; // drawn as a mesh first
  tones?: number[][]; // own colours, unless a visual palette is chosen
};

export const common = `
uniform vec2 res,tip; uniform float T,time,bass,mid,air,loud,swell,kick,heave,rows;
uniform vec3 A,B,C; uniform sampler2D spec,history,plate;
const float PI=3.14159265, TAU=6.2831853;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
uint mixer(uint v){ v=v*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return (v>>22u)^v; }
float h1(float i){ return float(mixer(uint(i)))/4294967295.; }
vec3 h3(float i){ uint a=mixer(uint(i)),b=mixer(a),c=mixer(b); return vec3(a,b,c)/4294967295.; }
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
             mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p.xy=rot(.6)*p.xy*2.03; p.z*=1.4; p+=7.1; a*=.5; } return s; }
// For what sets a size: its usual strength while the picture is told to stand still.
float ride(float x){ return .4+heave*(x-.4); }
float band(float u){ return texture(spec,vec2(clamp(u,.004,.996),.5)).r; }
float hist(float u,float age){ return texture(history,vec2(clamp(u,.004,.996),(floor(rows)-age+.5)/128.)).r; }
vec3 pal(float x){ x=clamp(x,0.,1.); return x<.5?mix(C,A,x*2.):mix(A,B,x*2.-1.); }
vec2 ext(){ return res/min(res.x,res.y); }
vec3 backdrop(vec2 p){
  float d=length(p/ext()*vec2(.8,1.)-vec2(0,-.1));
  return (C*.75+A*.25)*exp(-d*d*2.2)*(.008+.012*swell+.004*kick);
}
float stars(vec2 p,float size){ vec2 g=p*size,i=floor(g); vec3 r=vec3(hash(vec3(i,1)),hash(vec3(i,2)),hash(vec3(i,3)));
  float d=length(g-i-.2-.6*r.xy); return pow(r.z,18.)*exp(-d*d*420.)*1.6*(.7+.3*sin(time*(1.+3.*r.x)+r.y*40.)); }
`;

const orbit = `
void turn(float yaw,float pitch){ P.xz=rot(yaw)*P.xz; P.yz=rot(pitch)*P.yz; }
`;

export const scenes: Record<string, Scene> = {
  // Patched together from modules. Painted in weave.ts, and shown through here.
  Yours: {
    hues: [-62, 74],
    trail: 0,
    glow: 0.1,
    expose: 1,
    scale: 0.85,
    field: "vec3 shade(vec2 p){ return texture(plate,gl_FragCoord.xy/res).rgb; }",
  },
  Silk: {
    hues: [0, 0],
    tones: [[0.55, 0.008, 0.016], [1, 0.74, 0.46], [0.2, 0.3, 0.55]],
    trail: 0.4,
    glow: 0.09,
    expose: 1.25,
    rig: dancer,
    solid: "cloth",
    count: 3000,
    field: room,
    points: dust,
  },
  Monolith: {
    hues: [0, 0],
    tones: [[1, 0.035, 0.012], [0.92, 0.88, 0.82], [0.2, 0.22, 0.3]],
    trail: 0.55,
    glow: 0.1,
    expose: 1.35,
    scale: 0.8,
    rig: slabs,
    count: 96000,
    field: monolith,
    points: sparks,
  },
  Cathedral: {
    hues: [0, 0],
    tones: [[1, 0.52, 0.14], [0.14, 0.42, 1], [0.9, 0.05, 0.16]],
    trail: 0.55,
    glow: 0.13,
    expose: 1.3,
    scale: 0.66,
    rig: nave,
    count: 76000,
    field: cathedral,
    points: flock,
  },
  Wyrm: {
    hues: [0, 0],
    tones: [[1, 0.5, 0.12], [0.74, 0.86, 1], [0.1, 0.17, 0.4]],
    trail: 0.45,
    glow: 0.13,
    expose: 1.25,
    rig: dragon,
    solid: "beast",
    count: 7400,
    field: air,
    points: embers,
  },
  Regina: {
    hues: [0, 0],
    tones: [[1, 0.36, 0.05], [1, 0.9, 0.78], [0.12, 0.62, 0.72]],
    trail: 0.45,
    glow: 0.12,
    expose: 1.25,
    rig: regent,
    solid: "machine",
    count: 9000,
    field: macro,
    points: arcs,
  },
  Hart: {
    hues: [0, 0],
    tones: [[1, 0.4, 0.42], [0.36, 0.58, 0.95], [0.1, 0.14, 0.42]],
    trail: 0.55,
    glow: 0.12,
    expose: 1.3,
    scale: 0.75,
    rig: stag,
    count: 84000,
    field: hart,
    points: petals,
  },
  Leviathan: {
    hues: [0, 0],
    tones: [[1, 0.56, 0.16], [0.3, 0.62, 0.9], [0.1, 0.16, 0.5]],
    trail: 0.62,
    glow: 0.12,
    expose: 1.3,
    scale: 0.8,
    rig: whale,
    count: 130000,
    field: leviathan,
    points: ghost,
  },
  Specimen: {
    hues: [0, 0],
    tones: [[0.72, 0.22, 0.045], [0.42, 0.66, 0.76], [0.36, 0.04, 0.02]],
    trail: 0.52,
    glow: 0.08,
    expose: 1.35,
    scale: 0.62,
    rig: insect,
    field: specimen,
  },
  "Night Drive": { hues: [-57, 61], trail: 0.6, glow: 0.13, expose: 1.35, scale: 0.72, field: street(false) },
  "Neon District": { hues: [-58, 64], trail: 0.58, glow: 0.13, expose: 1.35, scale: 0.72, field: street(true) },
  // A spiral galaxy. Every low note leaves the core as a ring of light and
  // rolls out through the arms. Now and then a star gives out.
  Galaxy: {
    hues: [68, -48],
    trail: 0.66,
    glow: 0.12,
    expose: 1.3,
    count: 320000,
    field: `
vec3 shade(vec2 p){
  vec2 q=p+vec2(T*.012,-T*.005); float n=fbm(vec3(q*.9,T*.015)),m=fbm(vec3(q*2.1+n*2.,3.));
  vec3 c=mix(C,A,n)*pow(n*m*2.,3.)*.02*(.5+swell);
  return c+vec3(.85,.92,1.)*(stars(q,16.)+.55*stars(q+4.,31.)+.3*stars(q+9.,52.))*.75;
}`,
    points: `${orbit}
void place(){
  float dive=.5-.5*cos(T*.05+.9);
  turn(T*.03,mix(-1.12,-.3,.5+.5*sin(T*.037+1.9))); P.xy=rot(.32+.12*sin(T*.021))*P.xy;
  P*=mix(1.,ext().x,.28); P+=vec3(.25*sin(T*.031)*dive,-.1*dive,mix(-.55,1.15,dive)); aperture=6.; focus=mix(0.,.6,dive);
}
void shape(float i){
  vec3 h=h3(i),g=h3(i+11e6); float gauss=(g.x+g.y+g.z-1.5)*1.3;
  if(i<3600.){ // supernovae: a flash, then a shell that thins as it opens
    float slot=floor(i/600.),when=T*.17+slot/6.,turnover=floor(when),life=fract(when); vec3 w=h3(slot*31.+turnover*7.+1.);
    float r=.35+1.2*w.x,a=log(r)*3.1+floor(w.y*2.)*PI-T*.045+.15,z=h.x*2.-1.,b=h.y*TAU;
    vec3 d=vec3(sqrt(1.-z*z)*vec2(cos(b),sin(b)),z); float grown=.15*(1.-exp(-life*3.5))*(.75+.5*h1(i+4.));
    P=vec3(cos(a)*r,0,sin(a)*r)+d*grown*(h.z<.5?1.:h.z)*(1.+.18*sin(b*5.+z*7.)); place();
    K=mix(vec3(1),mix(B,A,h.z*.6),smoothstep(0.,.12,life))*(.13+.45*exp(-life*30.))*pow(1.-life,2.2)*(.4+loud); S=1.35; return;
  }
  float kind=h.x,r,a,y,v,spin=-T*.045; vec3 tone; float shine; S=1.15;
  if(kind<.17){ // bulge
    r=min(.03/(1.02-pow(h.y,.55))-.028,.95); a=h.z*TAU; float z=g.x*2.-1.,flat_=sqrt(1.-z*z);
    P=vec3(cos(a+spin)*r*1.2*flat_,r*z*.62,sin(a+spin)*r*flat_); v=hist(.06,r*16.);
    tone=mix(mix(B,vec3(1.,.8,.55),.6),vec3(1),.5*exp(-r*6.)); shine=(.055+.13*v+.07*kick)*smoothstep(.95,.3,r);
  } else {
    r=.16+1.75*pow(h.y,.78); bool arm=kind<.8; float which=floor(h.z*4.),minor=mod(which,2.);
    a=log(r)*3.1+which*PI*.5+.35*minor; float width=(arm?.26:1.5)*(.55+.4*r)*(1.+.5*minor);
    float off=arm?(gauss*.62+gauss*gauss*gauss*.5)*width:(g.x*2.-1.)*PI; a+=off/max(r,.25)*(arm?1.:max(r,.25));
    vec2 flat_=vec2(cos(a),sin(a))*r; float clump=fbm(vec3(flat_*4.2,1.)),lane=smoothstep(.36,.6,fbm(vec3(flat_*7.+3.,5.)));
    a+=spin; y=(h1(i+21.)+h1(i+22.)+h1(i+23.)-1.5)*.085*(1.+r*.5)+.035*sin(a*2.+r*3.)*r; P=vec3(cos(a)*r,y,sin(a)*r);
    float ring=hist(.05+.05*g.z,r*24.),own=hist(.2+.75*h1(i+5.),r*24.); v=ring*ring;
    tone=mix(mix(mix(B,vec3(1),.35),A,smoothstep(.15,.75,r)),C,smoothstep(.7,1.75,r)*.85);
    shine=(arm?.07:.016)*(.12+2.2*clump*lane)+(arm?.3:.05)*v*(.12+1.3*clump*lane)+.07*own*own;
    shine*=smoothstep(1.95,1.35,r);
    if(arm&&g.z>.955&&clump>.4){ // nurseries: broad, soft and coloured
      S=11.+16.*h1(i+3.); shine=.0022*(.2+1.2*lane)*(1.+2.5*v); tone=mix(B,A,h1(i+8.)); }
    else if(h1(i+2.)>.992){ shine*=9.; tone=mix(tone,vec3(1),.55); S=1.5; }
  }
  place(); K=tone*shine*(.45+.8*loud);
}`,
  },

  // A black hole. Each ray is bent step by step by the Schwarzschild geodesic,
  // so the far side of the disc really does appear above and below the shadow.
  Singularity: {
    hues: [48, -62],
    trail: 0.62,
    glow: 0.07,
    expose: 0.95,
    scale: 0.7,
    field: `
float swirl(float r,float a,float t){
  // Inner gas orbits faster. Two staggered phases hide the endless winding.
  float w=2.6/pow(r,1.5),s=0.;
  for(int i=0;i<2;i++){ float ph=fract(t*.045+float(i)*.5),b=a+w*(ph-.5)*22.+t*.05; vec2 d=vec2(cos(b),sin(b));
    float n=noise(vec3(d*2.6,r*2.1+float(i)*9.))*.6+noise(vec3(d*6.5,r*6.+float(i)*5.))*.4; n=mix(n,noise(vec3(d*3.,r*17.)),.38);
    s+=n*(1.-abs(ph*2.-1.)); }
  return s;
}
vec3 heavens(vec3 d){
  vec3 c=vec3(0); float n=fbm(d*2.4+vec3(0,T*.01,0)),m=fbm(d*4.8+n*2.);
  c+=mix(C,A,n)*pow(n*m*2.2,3.)*.075*(.5+swell);
  for(int i=0;i<2;i++){ float k=i==0?34.:71.; vec3 g=d*k,q=floor(g); float r=hash(q+float(i)*17.);
    if(r>.975){ vec3 o=vec3(hash(q+1.),hash(q+2.),hash(q+3.))*.6+.2; float e=length(g-q-o); c+=mix(vec3(1),mix(A,C,o.x),.4)*exp(-e*e*60.)*(r-.975)*40.*(i==0?1.2:.6); } }
  return c;
}
vec3 shade(vec2 p){
  float yaw=T*.022,lift=.16+.13*sin(T*.045),far=14.5-2.*sin(T*.033)-.5*swell; p=rot(-.2+.1*sin(T*.029))*p;
  vec3 x=vec3(0,sin(lift),-cos(lift))*far,f=-normalize(x),r_=normalize(cross(vec3(0,1,0),f)),u=cross(f,r_);
  vec3 d=normalize(f*1.62+r_*p.x+u*p.y),light=vec3(0); float pass_=1.,near=99.; bool lost=false;
  vec3 am=cross(x,d); float h2=dot(am,am);
  for(int i=0;i<150;i++){
    float r2=dot(x,x),r=sqrt(r2); near=min(near,r); if(r<1.02){ lost=true; break; } if(r>17.&&dot(x,d)>0.) break;
    float ds=clamp((r-.9)*.13,.03,1.1); d-=1.5*h2*x/(r2*r2*r)*ds; vec3 n=x+d*ds;
    if(n.y*x.y<0.){
      vec3 q=mix(x,n,x.y/(x.y-n.y)); float R=length(q.xz);
      if(R>2.5&&R<13.){
        float a=atan(q.z,q.x),g=swirl(R,a+yaw,T),e=(R-2.6)/10.4;
        float beat_=hist(.05,e*30.),tone=hist(clamp(.12+e*.8,0.,1.),e*14.);
        float body=smoothstep(2.5,3.1,R)*smoothstep(13.,6.,R)*pow(3./R,2.1);
        // Gas moving towards us is brighter. The effect is softened for beauty.
        vec3 way=normalize(vec3(-q.z,0,q.x)); float dop=pow(1.+.52*dot(way,-normalize(d))/sqrt(R*.45),3.);
        float heat=body*(.04+3.*g*g*g*g)*(.45+.9*loud+1.7*beat_*beat_+.9*tone*tone+.5*kick*exp(-e*6.))*dop;
        vec3 hue=mix(mix(vec3(1.,.93,.84),mix(B,vec3(1),.15),smoothstep(0.,.13,e)),mix(A,C,smoothstep(.25,.75,e)),smoothstep(.08,.4,e));
        light+=pass_*hue*heat*2.7; pass_*=1.-.72*smoothstep(0.,.5,body*g*1.6);
      }
    }
    x=n;
  }
  if(!lost) light+=pass_*heavens(normalize(vec3(rot(yaw)*d.xz,d.y).xzy));
  light+=mix(B,vec3(1),.4)*exp(-pow((near-1.52)*9.,2.))*.12*(.4+loud+kick)*(lost?0.:1.);
  return light;
}`,
  },

  // Stylised orbital density. Morph the nodal planes, keeping the
  // particles coherent as the cloud changes from two lobes to four.
  Atomic: {
    hues: [-103, 53],
    trail: .87,
    glow: .105,
    expose: 1.14,
    count: 132000,
    points: `${orbit}
void shape(float i){
  vec3 h=h3(i),g=h3(i+170001.);
  float t=T*.43, a=h.x*TAU,z=2.*h.y-1.;
  vec3 n=vec3(sqrt(max(0.,1.-z*z))*vec2(cos(a),sin(a)),z);
  float unit=mix(1.,min(ext().x,2.4),.15);
  if(i<11000.){
    float cell=floor(g.x*15.);
    float y=(cell-7.)/7.;
    float phi=cell*2.39996;
    vec3 centre=vec3(sqrt(1.-y*y)*vec2(cos(phi),sin(phi)),y);
    P=(.074*centre+n*.043)*(.9+heave*(.13*bass+.09*kick));
    K=mix(C,A,step(.5,g.y))*(.15+.45*h.z+.8*kick);
    S=1.6;
  }else if(i<106000.){
    float morph=.5+.5*sin(t*.91+.75*swell);
    float field=mix(n.x,2.*n.x*n.y,morph);
    float density=abs(field);
    float r=.13+(.53+.11*ride(mid))*density;
    float shell=pow(g.x,.33);
    r*=shell+.026*sin(14.*a+t*4.)+.06*(g.z-.5);
    P=n*r;
    P.xz=rot(.34*sin(t+r*6.))*P.xz;
    float edge=pow(shell,15.);
    K=mix(B,A,smoothstep(-.2,.2,field))*(.016+.16*edge+.08*air*g.y)
      *(.08+1.5*density)*(.25+.75*h.z);
    S=1.6+h.z*.8;
  }else if(i<130000.){
    float id=floor(h.x*3.);
    float lag=g.y*g.y;
    float theta=t*(2.5+.47*id)+id*2.1-TAU*lag;
    float r=.84+.012*(g.x-.5)+.024*sin(theta*2.+t);
    P=vec3(r*cos(theta),.83*r*sin(theta),.005*z);
    P.yz=rot(1.12+.16*sin(t+id))*P.yz;
    P.xy=rot(id*PI/3.+t*.32)*P.xy;
    K=pal(id*.5)*(.065+.15*air+1.7*exp(-lag*25.));
    S=1.12+2.6*exp(-lag*235.);
  }else{
    P=n*ext().xyx*(.58+g.z);
    K=pal(g.x)*(.014+.24*air)*h.z;
    S=1.1;
  }
  turn(.38*sin(t*.77),.28*cos(t*.42));
  P.x*=unit;
  aperture=4.4;
}`,
  },

  // Suspended induction coils. Each fork samples the trunk at its own
  // attachment point so the discharge can writhe without breaking apart.
  Arc: {
    hues: [-64, 65],
    trail: .83,
    glow: .155,
    expose: 1.15,
    count: 92000,
    points: `
float rough(float u,float seed){
  float k=floor(u);
  return mix(h1(seed+k),h1(seed+k+1.),fract(u))-.5;
}
vec2 bolt(float u,float seed){
  float y=0., amp=.43;
  for(int n=0;n<6;n++){
    y+=amp*rough(u*6.+T*1.35,seed+float(n)*757.);
    amp*=.59; u*=2.14;
  }
  return vec2(y,.13*sin(u*.12+T+seed)) ;
}
vec2 spine(float u,float id){
  float envelope=sin(PI*u);
  return envelope*(bolt(u,100.+id*1927.)+vec2(.18*sin(6.*u+T*1.7),0.));
}
void shape(float i){
  vec3 h=h3(i),g=h3(i+97001.);
  float side=h.y<.5?-1.:1., gap=.68*ext().x;
  float hit=smoothstep(.08,.58,kick+.22*bass);
  vec3 tint=side<0.?B:C;
  if(i<37000.){
    float a=TAU*h.x, r=.24, ring=floor(g.x*3.);
    if(ring<1.)r=.184;
    if(ring>1.)r=.295;
    float b=TAU*g.y;
    float wire=.008+.006*ring;
    vec3 p=vec3(wire*cos(b),(r+wire*sin(b))*vec2(cos(a),sin(a)));
    p.yz=rot(.36*T*side)*p.yz;
    p.xy=rot(.21*sin(T*.71+ring)+.12*side)*p.xy;
    p.xz=rot(.39*side+.24*sin(T*.6+ring*1.7))*p.xz;
    P=p+vec3(side*gap,0,0);
    float hot=pow(.5+.5*cos(3.*a+side*T*2.+ring),8.);
    K=mix(A,tint,.68)*(.048+.35*hot+.06*hit)*(.25+.75*h.z);
    S=1.5; aperture=5.;
    return;
  }
  float id=floor(g.x*5.);
  float reach=.22+.14*ride(mid)+.055*sin(T*3.+id*7.)+.31*heave*hit;
  float u=h.x;
  if(i<58000.){
    if(i<47000.)id=0.;
    float d=min(u,1.-u);
    float gate=1.-smoothstep(reach-.06,reach,d);
    P=vec3((2.*u-1.)*gap,spine(u,id));
    P.yz+=(g.yz-.5)*(.005+.022*pow(h.z,6.));
    K=pal(.98-.96*u)*gate*(id<.5?.24+.67*hit:.065+.07*air);
    S=1.26+heave*hit*.34;
  }else if(i<80500.){
    float branch=floor(g.y*54.);
    vec3 q=h3(branch+812.);
    float at=q.x;
    float dir=q.y<.5?-1.:1.;
    float len=(.09+.36*q.z)*(.65+.55*air);
    vec2 off=bolt(u,branch*997.+307.);
    P=vec3((2.*at-1.)*gap,spine(at,0.));
    P+=vec3((.5-at)*.53*u+off.x*u,dir*len*u+off.y*u*.47,off.y*u);
    float gate=1.-smoothstep(reach-.06,reach,min(at,1.-at));
    K=pal(1.-at)*gate*(1.-u)*(.09+.56*air)*(.45+.44*sin(T*6.+branch));
    S=1.18;
  }else{
    float life=fract(h.x+T*(.22+.42*g.x));
    float a=h.z*TAU;
    P=vec3(side*gap,0,0)+vec3(-side*life*life*.46,cos(a)*life,sin(a)*life)*g.z;
    K=tint*(1.-life)*(.045+.36*hit+.12*air);
    S=1.+1.8*pow(g.y,9.);
  }
}`,
  },

  // A glass animal. The ribs stay attached while the old mantle opens
  // along its seam, curls back and comes apart into drifting filaments.
  Ecdysis: {
    hues: [-92, 83],
    trail: .79,
    glow: .115,
    expose: 1.28,
    count: 156000,
    points: `
void shape(float i){
  vec3 h=h3(i), g=h3(i+160001.);
  float t=T*.66, u=h.x, a=h.y*TAU;
  bool rib=g.x<.18, nerve=g.x>.91, shed=g.x>.55&&!nerve;
  if(rib)u=(floor(u*46.)+.5)/46.;
  if(g.x>.29 && !nerve)a=TAU*(floor(h.y*84.)+.06*g.z)/84.;
  float phase=fract(.127*t-.39*u);
  float peel=shed?smoothstep(.04,.81,phase):0.;
  float fray=peel*peel*(.45+.55*g.y);
  float fade=shed?smoothstep(0.,.16,phase)*(1.-smoothstep(.69,1.,phase)):1.;
  float wave=sin(8.*u-1.42*t);
  float theta=a+2.7*u+.52*wave;
  float pulse=hist(.09,42.*u);
  float env=pow(max(0.,sin(PI*u)),.63);
  float flute=sin(7.*a+9.*u-2.*t);
  float r=env*(.19+.105*cos(4.7*u-.4)+.04*flute+.061*pulse);
  r*=1.+.13*sin(21.*u-3.*t)+.09*sin(3.*a+6.*u+t);
  if(nerve)r*=.07+.06*sin(18.*u);
  r+=peel*(.26+.14*cos(a*3.+t)+.15*env);
  vec2 shell=vec2(cos(theta),sin(theta))*r;
  float x=2.*u-1.+.052*env*sin(2.*theta+6.*u)-.27*peel;
  float y=.235*wave+.085*cos(12.*u+t*.7);
  P=vec3(x*.85,y+shell.x,shell.y+.17*cos(6.*u-t));
  P+=fray*vec3(-.25,.25*sin(a*5.+t),.23*cos(a*4.-t));
  P+=fray*(g-.5)*(.08+.45*air);
  P.xy=rot(-.14+.09*sin(.31*t))*P.xy;
  P.x*=mix(1.,ext().x,.78);
  P.y*=mix(1.,ext().y,.67);
  float edge=pow(abs(cos(theta)),5.);
  float power=.06+.24*edge+.08*flute*flute;
  if(rib)power=.23+.48*pulse;
  if(nerve)power=.21+1.3*pulse*pulse;
  if(shed)power=.17+.32*air+.23*edge;
  K=pal(nerve?.98:clamp(.17+.52*u+.17*wave+.35*peel,0.,1.))
    *power*fade*(.2+.8*env)*(.38+1.1*h.z*h.z);
  S=1.35+.6*h.z;
  if(h.z>.987){ S=2.8; K*=2.+air*3.; }
  focus=.085; aperture=7.;
}`,
  },
  // A murmuration: one soft body folded through itself by slow waves.
  Flock: {
    hues: [55, -40],
    trail: 0.8,
    glow: 0.09,
    expose: 1.25,
    count: 150000,
    points: `${orbit}
void shape(float i){
  vec3 h=h3(i); float a=h.x*TAU,z=h.y*2.-1.,t=T*.34;
  vec3 p=vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*mix(.93,1.,h.z)*(h.x<.3?.55:1.);
  p*=vec3(1.15,.5,.75); float f=1.15;
  for(int n=0;n<5;n++){
    p+=(.44+.1*swell)/f*sin(f*p.yzx*1.7+t*vec3(1.,.83,1.21)+vec3(0,2.1,4.2)+float(n)*1.3);
    f*=1.62;
  }
  p.y+=.16*sin(p.x*1.6-t*1.4)*(1.+heave*bass);
  P=p*.74*vec3(mix(1.,ext().x,.42),mix(1.,ext().y,.3),1.); turn(.35*sin(t*.4),.2*sin(t*.31));
  float v=band(fract(h.z*7.));
  K=pal(.5+.5*sin(p.x*1.5+p.z*1.8+t))*(.05+.3*v*v+.07*kick)*(.25+1.3*pow(fract(h.y*91.),3.));
  K+=B*.9*step(.994,h.y)*(.2+air);
  S=1.2+.5*v; aperture=5.;
}`,
  },

  // Long-exposure light painting. The current is divergence free, so strands
  // stretch and braid without ever clumping. Onsets push from the centre.
  Particles: {
    hues: [70, -55],
    trail: 0.955,
    zoom: 0.02,
    glow: 0.1,
    expose: 1.35,
    count: 256 * 256,
    sim: `
vec3 flow(vec3 p,float t){
  vec3 q=p*2.1+vec3(t*.21,-t*.17,t*.13);
  vec3 v=vec3(sin(q.z)+.8*cos(q.y),1.1*sin(q.x)+cos(q.z),.8*sin(q.y)+1.1*cos(q.x));
  q=q.zxy*2.3+t*.4;
  return v+.42*vec3(sin(q.z)+cos(q.y),sin(q.x)+cos(q.z),sin(q.y)+cos(q.x));
}
vec4 step_(vec4 s,float i){
  vec3 h=h3(i+floor(time*9.)*65536.);
  if(first>.5||s.w<=0.||length(s.xyz)>3.){
    float a=h.x*TAU,z=h.y*2.-1.;
    vec3 d=vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);
    return vec4(d*mix(.3,1.45,sqrt(h.z)),.3+1.*h3(i+9.).x);
  }
  vec3 v=flow(s.xyz,T)*(.1+.26*loud+.16*mid);
  float r=length(s.xyz)+.001;
  v+=s.xyz/r*(heave*kick*1.5*exp(-r*1.5)+.05);
  v+=vec3(-s.y,s.x,0)*(.2+.35*bass);
  return vec4(s.xyz+v*dt*min(1.,loud*6.),s.w-dt*.16*(.5+loud));
}`,
    points: `${orbit}
void shape(float i){
  vec4 s=texelFetch(swarm,ivec2(int(i)%256,int(i)/256),0); vec3 h=h3(i);
  P=s.xyz*vec3(mix(1.,ext().x,.5),mix(1.,ext().y,.4),1.)*.8; turn(T*.07,.25*sin(T*.09));
  float v=band(h.x),life=smoothstep(0.,.25,s.w)*smoothstep(1.35,1.,s.w);
  K=pal(.5+.5*sin(s.x*1.7+s.z*2.3+h.x*1.2+T*.2))*life*(.12+.9*v*v+.25*kick);
  K*=h.y>.96?13.:.4; S=1.15+.4*v; aperture=4.;
}`,
  },

  // Bells contract from crown to rim and the filaments answer a moment later.
  Medusa: {
    hues: [75, -35],
    trail: 0.72,
    glow: 0.13,
    expose: 1.35,
    count: 170000,
    field: `
vec3 shade(vec2 p){
  vec2 q=p/ext(); float shaft=0.;
  for(int i=0;i<3;i++){ float k=float(i);
    shaft+=noise(vec3((p.x+(1.4-p.y)*(.25-.2*k))*(2.2+k*1.7),T*.16+k*9.,k)); }
  shaft=pow(shaft/3.,4.)*smoothstep(-1.2,1.1,q.y);
  vec3 deep=mix(C*.012,mix(C,A,.35)*.035,smoothstep(-1.,1.3,q.y));
  return deep*(.6+.7*swell)+mix(A,B,.3)*shaft*(.12+.16*swell);
}`,
    points: `${orbit}
void shape(float i){
  vec3 h=h3(i),g=h3(i+7e6);
  if(i<900.){ // marine snow
    P=vec3((h.x*2.-1.)*2.4,mod(h.y*2.8-T*(.02+.05*g.x),2.8)-1.4,h.z*3.6-2.);
    P.x+=.08*sin(T*.3+h.z*30.); K=A*.35*g.y; S=1.6; aperture=11.; return;
  }
  float j=floor(h.x*5.); vec3 w=h3(j+40.); float u=fract(h.x*5.);
  float big=j<1.?1.:mix(.42,.72,w.x), ph=T*1.5+j*2.1;
  vec3 at=j<1.?vec3(0,.34,.05):vec3((mod(j,2.)*2.-1.)*(.55+.25*floor(j/3.))*ext().x*.8,.55*w.y-.02,-.5-1.1*w.z);
  if(j==4.) at=vec3(ext().x*.62,-.18,.75);
  at+=vec3(.09*sin(T*.23+j*2.),.07*sin(T*.31+j)+.03*sin(ph-1.2),0);
  float th,s,squeeze,r; vec3 p; float v;
  if(u<.52){ // bell: ribs, rim and a translucent skin
    s=sqrt(g.x); th=g.y*TAU;
    if(u<.2) th=(floor(g.y*32.)+.5+(g.z-.5)*.12)/32.*TAU;
    if(u>.43) s=.97+.035*g.x;
    squeeze=.5+.5*sin(ph-s*1.3); squeeze*=.7+.5*bass;
    r=.5*sin(s*1.95)*(1.-.24*squeeze*s*s)*(1.+.01*sin(th*8.)*s*s*s);
    p=vec3(r*cos(th),.43*cos(s*1.72)*(1.+.16*squeeze),r*sin(th)); v=band(fract(th/TAU*2.));
    K=mix(C,A,s)*(.05+.13*v)*(u<.2?1.5:.5);
    if(u>.43) K=mix(A,B,.6)*(.2+.6*v+.3*kick);
    // Four luminous horseshoes inside the crown.
    if(u>.38&&u<.43){ float q=floor(g.y*4.); th=(q+.5)/4.*TAU+T*.05; float a=g.x*4.6-2.3;
      vec2 o=vec2(.17,0)+.075*vec2(-cos(a),sin(a)); o=rot(-th)*o; p=vec3(o.x,.2+.03*g.z,o.y); K=B*(.35+.7*mid); }
  } else {
    bool arm=u>.8; float n=arm?6.:30.; float c=floor(g.y*n); s=g.x; th=(c+.5)/n*TAU+j;
    squeeze=.5+.5*sin(ph-1.3-s*3.2); squeeze*=.7+.5*bass;
    float len=arm?1.05:1.75*(.55+.45*h1(c+j*50.));
    r=(arm?.12:.465)*(1.-.24*squeeze)*(1.-.45*s);
    p=vec3(r*cos(th),-.06-len*s*(1.-.1*squeeze),r*sin(th));
    float lag=ph-s*4.2;
    p.x+=s*(.15*sin(lag*.8+c)+.12*sin(s*5.-T*.7+j)); p.z+=s*.15*cos(lag*.7+c*1.7);
    if(arm){ float ruffle=(g.z-.5)*.13*(1.-s*.7)*sin(s*3.+.4); p.x+=ruffle*cos(s*38.+c+T); p.z+=ruffle*sin(s*31.-T); }
    v=band(c/n); float bead=exp(-pow((fract(s*1.5-T*.45+h1(c))-.5)*9.,2.));
    K=mix(A,C,s)*(arm?.12:.09)*(1.-s*.75)*(.4+1.4*v)+B*bead*.32*v*(1.-s);
  }
  p.yz=rot(-.42)*p.yz; p.xy=rot(.2*sin(T*.21+j*1.7))*p.xy; P=at+p*big; K*=mix(.45,1.,smoothstep(-1.6,.1,P.z));
  S=1.35; aperture=8.; focus=.1;
}`,
  },

  // A lotus that opens with the long arc of the music, not with each beat.
  Bloom: {
    hues: [60, -45],
    trail: 0.75,
    glow: 0.12,
    expose: 1.3,
    count: 190000,
    points: `${orbit}
void shape(float i){
  vec3 h=h3(i),g=h3(i+5e6);
  if(i<1400.){ // pollen, lifted by treble
    float a=h.x*TAU+T*.12*(h.y+.3),life=fract(h.z+T*.045*(1.+g.x));
    P=vec3(cos(a),0,sin(a))*(.1+life*1.3*h.y); P.y=-.3+life*1.5;
    turn(0.,-.75); K=B*sin(life*PI)*(.15+1.3*air)*g.y; S=1.7; aperture=11.; return;
  }
  float n=58.,k=floor(h.x*n),q=(k+.5)/n,u=pow(g.x,.75),v=g.y*2.-1.;
  if(h.y<.3) v=(floor(g.y*9.)+.5)/4.5-1.; else if(h.y<.46) v=sign(v)*(1.-.02*g.z);
  float beat=band(q*.8), open=clamp(.3+.55*swell+.13*sin(T*.25)+.06*heave*kick,0.,1.);
  float lean=mix(.02,1.38,pow(q,.75))*mix(.55,1.12,open), curl=mix(-.25,.75,q)*mix(.4,1.2,open)+.001;
  float L=mix(.34,1.,pow(q,.6))*(1.+.07*beat);
  float a1=lean+curl*u*u, out_=L*(cos(lean)-cos(lean+curl*u))/curl, up=L*(sin(lean+curl*u)-sin(lean))/curl;
  float w=L*.3*pow(sin(PI*pow(u,.62)*.998),.8)*(1.-.12*u);
  float cup=v*v*w*.55; vec2 nrm=vec2(-cos(a1),sin(a1));
  vec3 p=vec3(out_+.03+cup*nrm.x,up+cup*nrm.y,v*w);
  p.y+=.012*sin(v*7.+u*9.+T*.8+k)*u;
  p.xz=rot(k*2.39996+T*.07)*p.xz; P=p*.92-vec3(0,.3,0); turn(0.,-.8+.12*sin(T*.13)); P.y+=.12;
  bool edge=h.y>=.3&&h.y<.46,vein=h.y<.3;
  K=mix(C,pal(.35+.65*(1.-q)),smoothstep(0.,.8,u))*(.035+.17*beat)*(edge?2.6:vein?1.6:.75);
  K+=B*pow(u,7.)*.12*(.3+beat);
  float wave=exp(-pow((u*.6+q*.7-fract(T*.16)*1.8)*6.,2.)); K+=A*wave*.12*(.3+mid);
  if(h.z<.045){ // stamens
    float a=g.x*TAU,r=.17*sqrt(g.y),t=g.z; p=vec3(cos(a)*r*(.5+t),.1+.26*t,sin(a)*r*(.5+t));
    p.xz=rot(T*.07)*p.xz; P=p*.92-vec3(0,.3,0); turn(0.,-.8+.12*sin(T*.13)); P.y+=.12;
    K=mix(B,vec3(1.,.72,.38),.6)*(t>.86?1.7:.18)*(.4+.9*bass); }
  S=1.25; aperture=7.; focus=.15;
}`,
  },

  // Chambers in true logarithmic proportion. Light travels from the oldest out.
  Nautilus: {
    hues: [65, -50],
    trail: 0.74,
    glow: 0.12,
    expose: 1.35,
    count: 180000,
    points: `${orbit}
void shape(float i){
  vec3 h=h3(i),g=h3(i+3e6); const float turns=3.4,grow_=.1748;
  float m=turns*TAU,a=m+log(mix(.03,1.,g.x))/grow_,b=g.y*TAU,fill=1.; int kind=0;
  float per=TAU/17.;
  if(h.x<.34){ kind=1; a=(floor(a/per)+.5)*per; fill=sqrt(g.z); }        // septa
  else if(h.x<.52){ kind=2; b=(floor(g.y*16.)+.5)/16.*TAU; }              // growth lines
  else if(h.x<.64){ kind=3; b=(g.z-.5)*.05; }                             // outer keel
  if(a<0.) a=m*g.x;
  float along=a/m,R=exp(grow_*(a-m));
  float bend=0.; if(kind==1) bend=-.34*(1.-fill*fill)-.1*sin(b);
  float ang=a+bend; vec2 d=vec2(cos(ang),sin(ang)); float v=band(along*.9);
  float tube=R*.336*(1.+.018*sin(a*17.)*float(kind!=1)); 
  vec2 c=d*(R*.664+tube*cos(b)*fill); P=vec3(c,tube*sin(b)*fill*.85)*1.3;
  float runner=exp(-pow((fract(along-T*.13)-.5)*8.,2.));
  K=pal(.15+.75*along)*(.055+.36*v*v+.4*runner*(.35+loud));
  K*=kind==1?1.15:kind==3?1.8:kind==2?.95:.5;
  if(kind==1) K+=B*.22*smoothstep(.93,1.,fill)*v;
  K*=mix(.5,1.,smoothstep(0.,.3,R));
  P.xy=rot(T*.075)*P.xy; P.xy+=.1*vec2(cos(T*.075+.6),-sin(T*.075+.6));
  turn(.42*sin(T*.11),.3*sin(T*.083)+.18); S=1.25; aperture=9.;
}`,
  },

  // Dandelion seeds adrift through a shallow plane of focus.
  Spores: {
    hues: [48, -30],
    trail: 0.7,
    glow: 0.13,
    expose: 1.4,
    count: 120000,
    field: `
vec3 shade(vec2 p){
  vec2 m=vec2(.5*ext().x,.42*ext().y); float d=length(p-m);
  return backdrop(p)+mix(A,B,.6)*(.07*exp(-d*2.4)+.014*exp(-d*.8))*(.35+.8*swell+.2*kick)
    +C*.007*smoothstep(1.,-1.2,p.y);
}`,
    points: `
void shape(float i){
  vec3 g=h3(i+4e6);
  if(i<1100.){ vec3 h=h3(i); P=vec3((h.x*2.-1.)*2.6,mod(h.y*3.+T*.05*(g.x+.2),3.)-1.5,h.z*4.4-2.6);
    P.x+=.12*sin(T*.4+h.y*40.); K=mix(A,B,g.y)*(.1+.9*band(h.z))*.55; S=1.9; aperture=15.; return; }
  float n=54.,k=floor(g.x*n); vec3 w=h3(k+90.),o=h3(k+300.);
  float gust=.5+.5*sin(T*.3+w.x*2.),z=mix(-2.6,1.35,pow(w.z,.8));
  float span=(1.5+(-z+1.5)*.55)*ext().x*.95;
  vec3 at=vec3(mod(w.x*2.*span+T*(.05+.05*o.x)*(1.+.5*gust),2.*span)-span,0,z);
  at.y=(mod(w.y*3.6+T*(.018+.03*o.y),3.6)-1.8)*(1.-z*.16)+.09*sin(T*.45+k);
  float lean=.35*sin(T*.5+k*1.9)-.22*gust,v=band(w.y),part=fract(g.x*n),s=g.y; vec3 p;
  float shine;
  if(part<.8){ // pappus: fine silk, each strand with its own arc
    float f=floor(g.z*46.),a=f*2.39996,c=.2+1.15*sqrt((f+.5)/46.); c*=1.+.12*sin(T*.9+k+f)*mid;
    float r=s*(.9+.14*h1(f+k*60.)); vec3 d=vec3(sin(c+s*.22)*cos(a),cos(c+s*.22),sin(c+s*.22)*sin(a));
    p=d*r*.24+vec3(0,.02,0); shine=.075+.5*pow(s,7.); 
  } else if(part<.93){ p=vec3(.01*sin(s*3.),-.3*s,0); shine=.022; }
  else { float a=g.z*TAU; p=vec3(.009*sin(s*PI)*cos(a),-.3-.075*s,.009*sin(s*PI)*sin(a)); shine=.13; }
  p.xy=rot(lean)*p.xy; p.xz=rot(T*.2+k)*p.xz; P=at+p*1.18;
  K=mix(A,mix(B,vec3(1),.35),shine)*shine*(.8+3.2*v+.6*kick); S=1.25; aperture=9.; focus=.1;
}`,
  },

  // Fiddleheads uncurl from the forest floor. Curvature is integrated in place.
  Fern: {
    hues: [42, -48],
    trail: 0.74,
    glow: 0.1,
    expose: 1.35,
    count: 210000,
    field: `
vec3 shade(vec2 p){
  vec2 q=p/ext(); float mist=fbm(vec3(p*1.3+vec2(T*.06,0),T*.05));
  return mix(C,A,.35)*mist*mist*.07*smoothstep(.9,-1.1,q.y)*(.4+swell)
    +B*.022*exp(-length(p-vec2(.2*ext().x,.75))*1.6)*(.4+swell);
}`,
    points: `
void shape(float i){
  vec3 h=h3(i),g=h3(i+6e6);
  if(i<700.){ P=vec3((h.x*2.-1.)*2.2,h.y*2.4-1.2+.1*sin(T*.5+h.z*20.),h.z*3.2-1.8); P.x+=.2*sin(T*.21+h.y*30.);
    K=B*pow(.5+.5*sin(T*1.1+h.z*70.),4.)*(.3+1.4*air); S=2.2; aperture=10.; return; }
  float n=11.,k=floor(h.x*n); vec3 w=h3(k+11.);
  float x0=((k+.5+(w.x-.5)*.7)/n*2.-1.)*ext().x*1.12,z0=mix(-1.25,.65,w.y),v0=band(w.z*.7);
  float open=clamp(.52+.38*sin(T*.19+k*2.3)+.5*swell+.06*heave*bass,0.,1.);
  const float M=27.; float node=pow(g.x,.86),stem=step(h.y,.1); if(stem<.5) node=(floor(node*M)+.5)/M;
  // Walk up the stalk, tightening into a spiral near the tip.
  float side0=x0>0.?-1.:1.; if(w.z>.7) side0=-side0;
  float ang=side0*(-.12+.1*sin(T*.35+k)),ds=node/22.,len=(1.25+.75*w.z)*(.85+.22*open); vec2 p=vec2(0);
  for(int s=0;s<22;s++){ float t=(float(s)+.5)*ds; p+=vec2(sin(ang),cos(ang))*ds*len;
    ang+=side0*ds*(.75+.15*sin(T*.5+k)+15.*(1.-open)*smoothstep(.3,1.,t)*(.35+t*t)); }
  vec2 fw=vec2(sin(ang),cos(ang)),rt=vec2(fw.y,-fw.x); float z=0.,s=0.;
  vec3 q; float shine;
  if(stem>.5){ q=vec3(p+rt*(g.y-.5)*.012*(1.2-node),0); shine=.2; }
  else {
    float side=g.y<.5?-1.:1.,lp=.36*len*.7*pow(sin(PI*pow(node*.93+.05,.72)),1.1)*mix(.25,1.,smoothstep(-.2,.5,open+.5-node));
    s=g.z; const float Q=11.; float m=(floor(s*Q)+.5)/Q; vec2 d=normalize(rt*side+fw*(.45+.25*node));
    float r1=h.z,sd=fract(h.y*77.)<.5?-1.:1.,leaf=lp*.115*sin(PI*min(1.,m*.85+.16)); 
    vec2 dl=normalize(vec2(-d.y,d.x)*sd+d*.7),dn=vec2(-dl.y,dl.x);
    float wob=(fract(h.y*913.)-.5)*sin(PI*r1)*leaf*.3;
    q=vec3(p+d*lp*m+dl*leaf*r1+dn*wob,-.16*s*s*side*lp*3.); 
    if(fract(h.y*31.)<.16) q=vec3(p+d*lp*s,-.16*s*s*side*lp*3.);
    q.y-=.1*lp*s*s; shine=.085+.1*r1*s;
  }
  float v=band(fract(node*.8+k*.13));
  P=vec3(x0,-1.16*ext().y,z0)+q*mix(1.,ext().y,.35); K=pal(.2+.6*node+.25*s)*shine*(.35+1.5*v*v+.8*v0*node);
  float run=exp(-pow((node-fract(T*.22+w.x)*1.5)*7.,2.)); K+=B*run*.09*(.4+loud);
  K*=mix(.4,1.,smoothstep(-1.3,.2,z0)); S=1.25; aperture=8.; focus=.05;
}`,
  },

  // Gorgonian fans in a current. Each grain walks its own path up the tree.
  Coral: {
    hues: [-38, 52],
    trail: 0.74,
    glow: 0.11,
    expose: 1.35,
    count: 200000,
    field: `
vec3 shade(vec2 p){
  vec2 q=p/ext(); float c=0.; vec2 w=p*3.+vec2(0,T*.1);
  for(int i=0;i<3;i++) w+=vec2(sin(w.y*1.3+T*.3),cos(w.x*1.2-T*.23))*.7;
  c=pow(.5+.5*sin(w.x)*sin(w.y),6.);
  return mix(C*.35,B*.3,.6)*mix(.004,.045,smoothstep(-1.,1.3,q.y))*(.6+swell)+mix(A,B,.7)*c*.03*smoothstep(-.6,1.2,q.y)*(.3+swell);
}`,
    points: `
void shape(float i){
  vec3 h=h3(i),g=h3(i+8e6);
  if(i<900.){ P=vec3((h.x*2.-1.)*2.4,mod(h.y*2.8+T*.05*(1.+g.x),2.8)-1.4,h.z*3.4-1.9);
    K=mix(A,B,g.y)*(.08+.6*air); S=1.7; aperture=11.; return; }
  float n=6.,k=floor(h.x*n); vec3 w=h3(k+21.);
  vec3 p=vec3(((k+.5+(w.x-.5)*.5)/n*2.-1.)*ext().x*.98,-1.14,mix(-1.1,.55,w.y));
  float size=mix(.36,.52,w.z)*(1.+.05*heave*bass),dir=(w.x-.5)*.35-p.x*.08,yaw=w.z*3.;
  // More grains live on the outer generations, where there is more length.
  float gen=floor(log(1.+g.x*(pow(1.5,9.)-1.))/log(1.5)),u=g.y,path=1.; uint bits=mixer(uint(i)+99u);
  vec2 fw=vec2(0,1); float L=size;
  for(int s=0;s<9;s++){
    float t=float(s)<gen?1.:u; fw=vec2(sin(dir),cos(dir)); float bow=.09*sin(path*7.3)*t*(1.-t);
    p.xy+=(fw*t+vec2(fw.y,-fw.x)*bow)*L; p.z+=L*t*.4*sin(path*3.7+yaw);
    if(float(s)>=gen) break;
    float sd=((bits>>uint(s))&1u)==0u?-1.:1.; path=path*2.+(sd>0.?1.:0.);
    dir+=sd*(.3+.13*sin(path*5.1+k))+.045*sin(T*.7+p.y*2.+k)*(1.+float(s)*.3); L*=.745+.06*sin(path*11.);
  }
  float v=band(fract(path*.0713+k*.17)),tip=gen/8.,rad=.017*pow(.72,gen)+.0015,a=g.z*TAU;
  p.xy+=vec2(fw.y,-fw.x)*cos(a)*rad; p.z+=sin(a)*rad;
  K=mix(C,pal(.4+.6*tip),.25+.75*tip)*(.09+.2*v)*(1.+.7*abs(cos(a)));
  if(gen>4.&&h.z<.16){ // polyps open into the current
    float o=.012+.02*v,b=h.y*TAU; p+=vec3(cos(b),sin(b)*.8+.4,sin(b*3.))*o*sqrt(fract(h.z*50.)); K=mix(B,vec3(1),.25)*(.06+.9*v*v+.25*kick); }
  P=p; P.y+=1.14-1.14*ext().y; K*=mix(.35,1.,smoothstep(-1.1,.1,p.z)); S=1.3; aperture=8.; focus=0.;
}`,
  },

  // A mycelial network seen from within, with signals passing between knots.
  Hyphae: {
    hues: [62, -42],
    trail: 0.82,
    glow: 0.12,
    expose: 1.35,
    count: 170000,
    points: `${orbit}
const float N=130.;
vec3 knot(float n){ vec3 h=h3(n+500.); vec3 p=(h*2.-1.)*vec3(1.75,1.35,1.7);
  return p+.09*sin(T*.21*(.5+h.yzx)+h.zxy*20.); }
void shape(float i){
  vec3 h=h3(i),g=h3(i+2e6); float n=floor(h.x*N); vec3 a=knot(n);
  if(h.y<.1){ // knots
    float v=band(h1(n)),r=pow(g.z,3.)*(.028+.05*v+.03*kick),z=g.x*2.-1.,t=g.y*TAU;
    P=a+vec3(sqrt(1.-z*z)*vec2(cos(t),sin(t)),z)*r; K=mix(A,B,.6)*(.12+.7*v*v); S=1.4;
  } else {
    float link=floor(h.z*4.),best=9.,to=0.;
    for(int c=0;c<11;c++){ float m=floor(h1(n*61.+link*977.+float(c)*13.+3.)*N); float d=distance(a,knot(m));
      if(d>.05&&d<best){ best=d; to=m; } }
    vec3 b=knot(to),d=b-a; float u=g.x,id=n*7.+link,strand=floor(g.y*4.),taper=sin(PI*u);
    vec3 side=normalize(cross(d,vec3(.3,1,.2))),top=normalize(cross(d,side));
    float w=.11*best,s=strand*1.7+id;
    P=a+d*u+side*taper*w*(sin(u*7.+s+T*.15)+.35*sin(u*23.+s*2.)+.14*sin(u*61.+s))
      +top*taper*w*(cos(u*6.+s*1.3)+.35*cos(u*19.-s)+.14*sin(u*53.-s));
    float v=band(h1(id)),run=fract(T*(.22+.2*h1(id+5.))+h1(id+9.))*1.5-.25,pulse=exp(-pow((u-run)*13.,2.));
    K=pal(h1(id+2.))*(.07+.2*v*v)*(strand<1.?2.2:.8)+mix(B,vec3(1),.25)*pulse*(.08+.85*v*v+.4*kick); S=1.2;
  }
  turn(T*.045,.16*sin(T*.07)); P.xy*=vec2(mix(1.,ext().x,.5),mix(1.,ext().y,.5));
  K*=smoothstep(-2.6,-.2,P.z)*smoothstep(1.7,.9,P.z); aperture=8.5; focus=.35;
}`,
  },

  // Silk under tension. Folds gather light the way cloth does.
  Loom: {
    hues: [58, -52],
    trail: 0.7,
    glow: 0.09,
    expose: 1.3,
    count: 230000,
    points: `
void shape(float i){
  vec3 h=h3(i),g=h3(i+1e6); float sheet=floor(h.z*2.),n=120.,v=(floor(h.x*n)+.5)/n-.5;
  float x=(h.y*2.-1.)*1.25,t=T*.42+sheet*2.6,e=hist(abs(x)*.75,abs(v)*14.+sheet*5.);
  float turnv=x*1.5+t*.5+sheet*1.4+.8*sin(x*1.1-t*.6),wide=.62+.22*sin(x*2.+t)+.2*heave*bass;
  float y=.34*sin(x*2.1+t)+.15*sin(x*4.3-t*1.2+v*1.6)+v*wide*cos(turnv);
  float z=v*wide*sin(turnv)*1.2+.3*cos(x*1.7-t*.8)-.25*sheet;
  y+=e*(.06+.17*mid)*sin(x*13.+v*9.-t*3.)*smoothstep(1.3,.2,abs(x));
  P=vec3(x*ext().x*1.12,y*mix(1.,ext().y,.4),z);
  float sheen=pow(abs(sin(turnv+v*2.2)),5.);
  K=pal(.5+.5*sin(turnv*.8+v*1.5+sheet*2.))*(.03+.13*e+.07*sheen)+B*sheen*.07*(.3+loud);
  K*=g.x>.985?4.:1.; K*=smoothstep(.5,.46,abs(v))*.6+.4; S=1.15; aperture=7.5; focus=.1;
}`,
  },

  // Total eclipse. The corona is the spectrum, mirrored around the limb.
  Radial: {
    hues: [40, -45],
    trail: 0.55,
    glow: 0.11,
    expose: 0.9,
    scale: 0.8,
    field: `
vec3 shade(vec2 p){
  float r=length(p),R=.43+.012*heave*bass; vec2 d=p/max(r,1e-4); float a=abs(atan(p.x,-p.y))/PI,out_=max(r-R,0.);
  vec2 e=rot(.05*T+.16*sin(r*2.4-T*.2))*d;
  float v=band(a*.92),old=hist(a*.92,min(out_*34.,60.));
  float broad=noise(vec3(e*2.3,T*.12)),fine=noise(vec3(e*9.,r*1.1-T*.22)),hair=noise(vec3(e*42.,r*2.-T*.3));
  float reach=.05+.13*broad+.3*old*(.35+fine)+.05*heave*kick;
  float corona=exp(-out_/reach)*(.35+.65*fine)*(.55+.75*hair*hair);
  float wisps=exp(-out_*1.5)*pow(fine,3.)*pow(hair,1.5)*(.3+old);
  vec3 c=mix(mix(B,vec3(1),.45),mix(A,C,smoothstep(.1,.9,out_)),smoothstep(0.,.2,out_))*(corona*(.5+.9*v)+wisps*1.2)*(.35+.9*loud);
  float limb=exp(-pow((r-R)*(120.),2.)); c+=mix(A,vec3(1),.5)*limb*(.5+1.6*v);
  float flame=exp(-out_*30.)*smoothstep(.55,.85,noise(vec3(e*5.,T*.3)))*(.4+1.5*bass); c+=mix(A,B,.7)*flame;
  vec2 g=vec2(cos(.9+T*.05),sin(.9+T*.05))*R; float s=length(p-g);
  c+=mix(B,vec3(1),.7)*(.0011/(s*s+.0012))*(.12+kick*1.6);
  float moon=smoothstep(R+.002,R-.004,r);
  vec3 face=C*.004*(.4+fbm(vec3(p*5.,2.)))*(.5+swell);
  c=mix(c,face,moon); c+=(1.-moon)*vec3(.85,.9,1.)*(stars(p+9.,13.)+.6*stars(p+3.,23.))*.8*smoothstep(.45,1.1,r);
  return c+backdrop(p);
}`,
  },

  // Cut glass: folded beams, split slightly by wavelength at every fold.
  Prism: {
    hues: [72, -72],
    trail: 0.6,
    glow: 0.1,
    expose: 1.15,
    scale: 0.85,
    field: `
float beams(vec2 p,float shift,out float tone){
  float r=length(p),a=atan(p.y,p.x)+T*.035,seg=TAU/12.; a=abs(mod(a,seg)-seg*.5);
  vec2 q=vec2(cos(a),sin(a))*r*(1.+shift); float s=0.; tone=0.;
  for(int i=0;i<6;i++){ float k=float(i);
    q=abs(q)-vec2(.33+.07*sin(T*.17+k),.13+.05*cos(T*.13+k*2.)); q*=rot(.62+.22*sin(T*.071+k*.9)+shift*.9); q*=1.17;
    float v=hist(fract(k*.17+.04),r*20.); float d=min(abs(q.x),abs(q.y)*1.6);
    float l=(.0045+.004*v)/(d+.0035)*(.12+1.1*v*v)*exp(-k*.12); s+=l*l*.32+l*.045; tone+=l*k; }
  tone/=6.; return s*smoothstep(1.55,.1,r);
}
vec3 shade(vec2 p){
  float r=length(p); p*=.92-.05*swell-.02*heave*kick; float t; vec3 c=vec3(0);
  float s0=beams(p,-.014,t),s1=beams(p,0.,t),s2=beams(p,.014,t);
  c=C*s0*1.5+A*s1+B*s2; c+=vec3(1)*min(s0,min(s1,s2))*.4;
  c*=.3+1.1*loud; c+=mix(A,B,.5)*.02/(r*r*5.+.05)*(.2+1.*kick+.5*bass);
  return c+backdrop(p);
}`,
  },

  // Curtains over a still lake. Folds brighten where the sheet turns edge-on.
  Aurora: {
    hues: [-95, 45],
    trail: 0.6,
    glow: 0.1,
    expose: 1.2,
    scale: 0.8,
    field: `
float ridge(float x){ return .1*fbm(vec3(x*1.6,3.,1.))+.2*pow(noise(vec3(x*.9+5.,1.,2.)),2.)+.012*noise(vec3(x*30.,1.,4.)); }
vec3 sky(vec2 p){
  vec3 c=mix(mix(C,A,.6)*.02,C*.004,smoothstep(0.,1.1,p.y));
  c+=vec3(.8,.9,1.)*(stars(p,15.)+.5*stars(p+5.,29.))*smoothstep(.0,.5,p.y);
  for(int i=0;i<5;i++){ float k=float(i),z=1.+k*.42,x=p.x*z*.62+k*3.7;
    float w=x+.34*sin(x*1.35+T*.17+k*2.)+.17*sin(x*3.1-T*.23+k)+.35*(noise(vec3(x*1.4,T*.09,k))-.5);
    float fold=1./(.35+abs(1.+.46*cos(x*1.35+T*.17+k*2.)+.53*cos(x*3.1-T*.23+k)));
    float v=band(clamp(.5+.42*sin(w*1.1+k*1.3),0.,1.)),old=hist(fract(w*.21+k*.2),4.+k*5.);
    float foot=.24+.085*k+.2*sin(w*1.7+T*.13+k*2.2)+.09*sin(w*4.3-T*.19); float y=p.y-foot;
    float rays=.35+.9*pow(noise(vec3(w*17.,T*.3+k*5.,y*.5)),2.)+.5*noise(vec3(w*52.,T*.5,k));
    float tall=.09+.2*v+.16*old+.06*heave*kick,l=smoothstep(-.1,.07,y+.05*rays-.04)*exp(-max(y,0.)/tall)*rays*fold;
    vec3 hue=mix(B,A,smoothstep(.04,.42,y)); hue=mix(hue,C,smoothstep(.35,.85,y));
    l*=.25+1.1*smoothstep(.3,.7,noise(vec3(w*1.9+k*7.,T*.07,k)));
    c+=hue*l*(.05+.36*v*v+.14*old)*(.35+.9*loud)*exp(-k*.22);
  }
  return c;
}
vec3 shade(vec2 p){
  float shore=-.48*ext().y; float y=p.y-shore; vec2 q=vec2(p.x,abs(y)); float wet=step(y,0.);
  if(wet>.5){ float n=noise(vec3(p.x*3.,y*60./(1.+3.*q.y),T*.7))-.5; q.x+=n*.05*(.3+q.y*2.); q.y*=1.05+.3*n; }
  float m=ridge(p.x+3.); float land=smoothstep(m+.004,m-.004,q.y);
  vec3 c=sky(vec2(q.x,q.y-.05)); c=mix(c,C*.004+A*.0035*smoothstep(.0,.2,q.y),land);
  c+=mix(A,B,.6)*exp(-q.y*13.)*.035*(.3+swell);
  if(wet>.5) c*=mix(.62,.18,smoothstep(0.,.55,-y));
  return c;
}`,
  },

  // Liquid metal in a dark studio with three coloured softboxes.
  Blob: {
    hues: [78, -58],
    trail: 0.45,
    glow: 0.08,
    expose: 1.1,
    scale: 0.75,
    field: `
vec3 mass[5];
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float body(vec3 p){
  float d=length(p)-(.36+heave*(.07*bass+.03*kick));
  for(int i=0;i<5;i++) d=smin(d,length(p-mass[i])-(.15+.035*sin(float(i)*2.+T*.4)+.03*ride(mid)),.42);
  vec3 q=p*4.+T*.5; d+=.02*(.4+mid)*sin(q.x+sin(q.y*1.3))*sin(q.y+q.z)+.006*air*sin(p.x*21.+T*2.)*sin(p.y*19.-T)*sin(p.z*20.);
  return d;
}
vec3 studio(vec3 d){
  vec3 c=mix(C*.01,A*.05,smoothstep(-1.,1.,d.y));
  float key=smoothstep(.55,.95,dot(d,normalize(vec3(-.6,.75,.5)))),strip=smoothstep(.16,.02,abs(d.x-.72+.15*d.y))*smoothstep(-.6,.3,d.y);
  float low=smoothstep(.3,1.,dot(d,normalize(vec3(.5,-.8,.15)))),back=pow(max(0.,-d.z),3.);
  return c+mix(A,vec3(1),.45)*key*2.4+B*strip*2.2+C*low*1.5*(.6+bass)+mix(A,B,.5)*back*.25;
}
vec3 shade(vec2 p){
  for(int i=0;i<5;i++){ float k=float(i),a=T*(.3+.05*k)+k*2.4,b=T*.23+k*1.7;
    mass[i]=vec3(cos(a)*cos(b),sin(b)*1.05,sin(a)*cos(b))*(.4+.17*sin(T*.37+k*2.)+.16*ride(band(.1+k*.17))); }
  vec3 ro=vec3(0,0,3.2),rd=normalize(vec3(p,-3.2)); float t=1.9,d=1.; 
  vec3 c=backdrop(p)*1.6+mix(A,C,.5)*.028*exp(-dot(p,p)*1.4)*(.5+swell+kick*.5);
  float near=1.;
  for(int i=0;i<64;i++){ d=body(ro+rd*t); near=min(near,d); if(d<.0012||t>4.7) break; t+=d*.82; }
  if(d<.004){
    vec3 x=ro+rd*t; vec2 e=vec2(.004,-.004);
    vec3 n=normalize(e.xyy*body(x+e.xyy)+e.yyx*body(x+e.yyx)+e.yxy*body(x+e.yxy)+e.xxx*body(x+e.xxx));
    float f=1.-max(0.,dot(n,-rd)),fres=pow(f,3.); vec3 l=reflect(rd,n);
    float ao=clamp(body(x+n*.16)/.16,0.,1.),film=.5+.5*sin(f*7.+n.y*2.2+x.x*2.+T*.3);
    vec3 tint=mix(pal(film),vec3(1),.18);
    c=studio(l)*mix(tint*.75,vec3(1),fres)*mix(.35,1.,ao)+tint*(.02+.05*fres)*(1.+loud)
      +pal(1.-film)*pow(f,4.)*.55*(.4+loud);
  } else c+=A*exp(-near*26.)*.06*(.4+kick);
  return c;
}`,
  },

  // Pigment turning in dark water, with a gilded thread along each front.
  Ink: {
    hues: [62, -66],
    trail: 0.6,
    glow: 0.07,
    expose: 1.15,
    scale: 0.7,
    field: `
vec2 q_,r_;
float soft(vec3 p){ return .57*noise(p)+.28*noise(p*2.1+4.)+.1*noise(p*4.3+9.); }
float flow(vec2 p){
  float t=T*.05; p*=.72; vec3 a=vec3(p*.95,t);
  q_=vec2(soft(a),soft(a+vec3(5.2,1.3,2.)))-.5;
  a=vec3(p*1.05+q_*2.7+vec2(t*.5,0),t*1.3);
  r_=vec2(soft(a+vec3(1.7,9.2,0)),soft(a+vec3(8.3,2.8,4.)))-.5;
  return soft(vec3(p*.9+r_*2.3,t*.8));
}
vec3 shade(vec2 p){
  float f=flow(p); vec2 q=q_,r=r_; const float e=.02;
  vec3 n=normalize(vec3((f-flow(p+vec2(e,0)))/e,(f-flow(p+vec2(0,e)))/e,2.1));
  float v=band(clamp(.5+q.x*1.6,0.,1.)),dens=smoothstep(.22,.55,f+.25*length(q));
  vec3 c=mix(C*.03,C*.42,dens); c=mix(c,A*.6,smoothstep(.05,.34,length(r))*dens);
  c=mix(c,B*.75,smoothstep(.02,.26,r.y)*smoothstep(.4,.56,f)*.85);
  c*=.25+.75*pow(max(0.,dot(n,normalize(vec3(-.5,.6,.75)))),1.6)+.0; c*=.14+.8*loud+.22*v*dens; c*=mix(.2,1.25,smoothstep(.24,.5,f));
  float spec_=pow(max(0.,dot(n,normalize(vec3(-.42,.5,.8)))),34.); c+=mix(A,vec3(1),.55)*spec_*.32*dens*(.3+loud+kick);
  float line=abs(fract(f*9.-T*.05)-.5)/max(length(n.xy/n.z)*9.*.0045,.012); 
  c+=mix(B,vec3(1.,.78,.5),.5)*exp(-line*line*.35)*(.09+.2*v*v+.08*kick)*smoothstep(.3,.6,f);
  vec2 m=p/ext(); return c*(1.-.55*dot(m,m)*.6)+backdrop(p);
}`,
  },

  // A night flight up a valley made of the last few seconds of sound.
  Terrain: {
    hues: [52, -40],
    trail: 0.4,
    glow: 0.13,
    expose: 1.2,
    field: `
vec3 shade(vec2 p){
  float hz=.12*ext().y,y=p.y-hz; vec2 s=vec2(.0,.36); float R=.27+.01*heave*bass,d=length(p-vec2(0,hz)-s);
  vec3 c=mix(mix(A,C,.55)*.075,C*.01,smoothstep(0.,.95,y))*(.55+.8*swell);
  c+=vec3(.9,.95,1.)*(stars(p,14.)+.5*stars(p+7.,26.))*smoothstep(.1,.7,y);
  float disc=smoothstep(R+.003,R-.003,d),tex=fbm(vec3((p-s)*6.,1.));
  c=mix(c,mix(A,B,.35+.8*(y-s.y)/R)*(.3+.7*tex)*(.36+.3*loud+.25*kick),disc);
  c+=mix(A,B,.6)*exp(-max(d-R,0.)*5.)*.07*(.4+swell+kick*.6);
  c+=mix(A,B,.4)*exp(-abs(y)*9.)*.09*(.4+swell);
  // Walk from the nearest ridge outwards; the first one that covers us wins.
  float slide=fract(rows); vec3 add=vec3(0);
  for(int i=0;i<76;i++){
    float k=float(i)+slide,z=.62+k*.075; if(k<.02) continue;
    float x=p.x*z*.62,side=abs(x),u=.03+side*.33;
    float v=hist(u,float(i)+0.)*.65+.175*(hist(u+.012,float(i))+hist(u-.012,float(i)));
    float rock=noise(vec3(x*7.,floor(rows)-float(i),3.))*.5+noise(vec3(x*17.,floor(rows)-float(i),5.))*.25;
    float high=(v*v*.95+.05)*(.35+1.1*rock)*smoothstep(.1,.85,side)*.95;
    float line=(-.62+high)/z*1.05,far=float(i)/76.,gap=p.y-hz-line; float fade=exp(-far*1.7)*smoothstep(0.,.05,k*.05);
    float px=1.6/min(res.x,res.y);
    vec3 ink=mix(mix(A,B,clamp(high*2.2,0.,1.)),C,far*.75);
    add+=ink*exp(-pow(gap/(px*.8),2.))*(.16+1.5*v)*fade*.8*mix(.12,1.,smoothstep(.12,.7,side));
    if(gap<0.){ vec3 fill=mix(C*.004,mix(A,C,.5)*.05*(.4+swell),far*far)+ink*.05*v*exp(gap*z*7.)*fade; return fill+add; }
  }
  return c+add;
}`,
  },

  // The remaining line drawings keep their own geometry and gain the lens.
  Mycelium: {
    hues: [60, -45],
    trail: 0.965,
    glow: 0.15,
    expose: 1.35,
    plate: true,
    field: `
vec3 shade(vec2 p){ vec2 uv=(p*min(res.x,res.y)/res+1.)*.5; vec4 t=texture(plate,uv);
  float a=smoothstep(.12,1.,dot(t.rgb,vec3(.34))*t.a*1.6),n=fbm(vec3(p*1.4,T*.08)),v=band(clamp(n*1.3-.15,0.,1.));
  return backdrop(p)+pal(n*1.9-.45)*a*(.8+1.9*v*v+.4*kick)+mix(B,vec3(1),.3)*a*a*a*.8*v; }`,
  },
  // Bundled fibres grown by growth.ts. New wood glows, then cools and thickens.
  Rhizome: {
    hues: [58, -45],
    trail: 0.62,
    glow: 0.13,
    expose: 1.3,
    count: 245760,
    grows: true,
    field: `
vec3 shade(vec2 p){
  float d=length(p-tip); vec3 warm=mix(B,vec3(1),.3);
  return backdrop(p-tip*.5)*1.3+mix(A,B,.5)*exp(-d*4.6)*(.006+.013*loud+.03*kick)
    +warm*(.00016+.0005*kick)/(d*d+.0006)*(.25+loud);
}`,
    points: `
vec4 cell(int n,int k){ int a=n*3+k; return texelFetch(swarm,ivec2(a%1024,a/1024),0); }
void shape(float i){
  int n=int(i)%3072; vec4 a=cell(n,0),b=cell(n,1),c=cell(n,2);
  if(c.w<0.){ P=vec3(0,0,9); return; }
  vec3 h=h3(i),g=h3(i+9e6); float gen=floor(c.w),fade=smoothstep(.98,.72,fract(c.w)),id=float(n),age=c.z;
  // Hermite curve through both ends, matching the heading at each.
  float u=h.x,u2=u*u,u3=u2*u,L=distance(a.xy,a.zw);
  vec2 da=vec2(cos(b.x),sin(b.x))*L,db=vec2(cos(b.y),sin(b.y))*L;
  vec2 p=(2.*u3-3.*u2+1.)*a.xy+(u3-2.*u2+u)*da+(3.*u2-2.*u3)*a.zw+(u3-u2)*db;
  vec2 fw=normalize(mix(da,db,u)+1e-6),rt=vec2(-fw.y,fw.x); float z=mix(c.x,c.y,u);
  float ripe=1.-exp(-age*1.6),r=mix(b.z,b.w,u)*(.16+.84*ripe)*(1.+.12*heave*bass*step(gen,.5));
  float fresh=exp(-age*1.5),v=band(h1(id+3.)); vec3 wood=mix(mix(A,B,fresh*.7),C,(1.-exp(-age*.16))*.75);
  if(h.y<.74){ // fibres twist around a common core
    float k=floor(g.x*(gen<1.?11.:5.)),twist=k*2.4+k*k+(g.y-.5)*.34;
    float w=sin(twist); p+=rt*r*w; z+=r*cos(twist);
    float rim=.35+.65*abs(w); K=wood*rim*(gen<1.?.42:.24/(1.+.35*gen))*(.55+.7*v+2.2*fresh+.5*kick*fresh);
    K+=mix(B,vec3(1),.35)*fresh*fresh*(gen<1.?.8:.2)*(.4+loud); S=1.3;
  } else if(h.y<.9){ // root hairs, finer and longer once the wood is ripe
    float k=floor(h.z*3.),s=g.x; vec3 e=h3(id*5.+k); if(e.z>.62){ P=vec3(0,0,9); return; }
    float sd=e.x<.5?-1.:1.,len=(gen<1.?.13:.055)*(.3+e.y)*(1.-exp(-age*.9)); u=e.y;
    p=mix(a.xy,a.zw,u); vec2 d=normalize(rt*sd+fw*(.9*e.z-.1)); 
    p+=d*s*len+vec2(-d.y,d.x)*len*(.25*sin(s*3.+e.y*20.)*s+.03*sin(T*1.3+e.x*30.)*s*s); z+=(e.y-.5)*len*s;
    K=mix(wood,B,.25)*(1.-s*.75)*(.3+.6*v*v+.4*fresh); S=1.1;
  } else { // soil: grains fixed to the place where the root passed
    float a_=g.x*TAU,q=.02+.2*g.y*g.y; p+=vec2(cos(a_),sin(a_))*q; z+=(g.z-.5)*.5;
    float lit=pow(h1(i+77.),5.); K=mix(A,mix(B,C,g.z),g.y)*lit*(.7+2.2*band(g.z)*v+1.*fresh)*(1.-exp(-age*3.))*(gen<2.?1.:.3); S=1.35;
  }
  P=vec3(p,z); K*=fade; aperture=7.;
}`,
  },
  Sonar: {
    hues: [40, -30],
    trail: 0.88,
    glow: 0.12,
    expose: 1.15,
    plate: true,
    field: `
vec3 shade(vec2 p){ vec2 uv=(p*min(res.x,res.y)/res+1.)*.5; float a=texture(plate,uv).a,r=length(p);
  return backdrop(p)+mix(mix(B,vec3(1),.3),mix(A,C,.3),smoothstep(0.,.85,r))*a*a*smoothstep(-.1,.5,r)*(.5+.7*kick)+A*a*.1; }`,
  },
};
