// Modules that make a picture. Each one is a small program for the graphics
// card. It reads the pictures patched into it and paints one of its own, so a
// chain can be rewired while it runs without compiling anything again.
import type { Kind, Module, Param } from "./modules";
import type { Values } from "./graph";
import { additions } from "./expansion";

const percent = (v: number) => Math.round(v * 100) + "%";
const times = (v: number) => "×" + +v.toFixed(2);
const degrees = (v: number) => Math.round(v * 360) + "°";
const move = (key: string, label: string, min: number, max: number, step = 0.01, more: Partial<Param> = {}): Param => ({
  key, label, min, max, step, mod: true, ...more,
});
const choose = (key: string, label: string, options: string[]): Param => ({ key, label, options });
const colour = move("tone", "colour", 0, 1, 0.01, { show: percent, round: true });
/** How much a strike goes into the size. The light follows it all the same. */
const pulse = move("pulse", "pulse", 0, 2, 0.01, { show: percent });
const pace = (key = "speed", label = "speed") => move(key, label, -2, 2, 0.05, { show: times });

const strikes = { port: "hit", label: "strikes", kinds: ["rhythm", "sound", "notes"] as Kind[], many: true };
const image = (port = "in", label = "picture") => ({ port, label, kinds: ["image"] as Kind[] });

export type Look = {
  /** GLSL: `vec4 image(vec2 p)`, light and coverage at a point. The short side
   *  of the picture runs from -1 to 1. */
  paint: string;
  /** The two values that a drag across the face moves. */
  drag: [string, string];
  /** Smooths edges by looking four times. For pictures made from pictures. */
  fine?: boolean;
  /** Reads its own last picture. */
  loops?: boolean;
  /** Part of the full resolution, for what is heavy to paint. */
  scale?: number;
};
type Made = Module & { look: Look };

const near = (a: Param, v: number, by: number) => {
  const low = a.min!, high = a.max!;
  const n = v + (Math.random() * 2 - 1) * by * 0.5 * (high - low);
  return +(Math.round(Math.max(low, Math.min(high, n)) / a.step!) * a.step!).toFixed(3);
};
const made = (given: Omit<Made, "w" | "h" | "out" | "mutate">): Made => {
  // What grows when it is struck can also be told to stand still.
  const m = { ...given, params: [...given.params], defaults: { ...given.defaults } };
  if (/\bpush\b/.test(given.look.paint)) (m.params.push(pulse), (m.defaults.pulse = 1));
  // What is painted from the palette can have colours of its own.
  if (given.type === "vScene" || /\btone\(/.test(given.look.paint)) {
    additions[given.type] = { ink: "" };
    m.defaults.ink = "";
  }
  return {
  ...m,
  w: Math.max(m.title.length > 10 ? 312 : 256, m.params.length * 46),
  h: 150,
  out: "image",
  mutate: (v: Values, amount: number) => {
    const next = { ...v };
    for (const a of m.params)
      // Whether it stands still is a choice, and chance leaves it alone.
      if (a === pulse) continue;
      else if (a.options) {
        if (Math.random() < amount * 0.35) next[a.key] = a.options[Math.floor(Math.random() * a.options.length)];
      } else if (Math.random() < 0.35 + amount * 0.5) next[a.key] = near(a, v[a.key], amount);
    return next;
  },
  };
};

const draw = "Pictures",
  change = "Picture effects";
export const pictures: Made[] = [
  made({
    type: "vShape",
    title: "Shape",
    group: draw,
    blurb: "A circle, a star or a polygon that jumps with the beat",
    hint: "Drag sideways for colour, up for size.",
    inputs: [strikes],
    params: [
      choose("form", "form", ["circle", "polygon", "star", "flower", "cross"]),
      move("sides", "sides", 3, 12, 1),
      move("size", "size", 0.05, 1.6, 0.01, { show: percent }),
      move("line", "line", 0, 1, 0.01, { show: (v) => (v ? percent(v) : "filled") }),
      move("soft", "soft", 0, 1, 0.01, { show: percent }),
      move("rest", "at rest", 0, 1, 0.01, { show: percent }),
      pace("speed", "spin"),
      colour,
    ],
    defaults: { form: "polygon", sides: 6, size: 0.55, line: 0.6, soft: 0.15, rest: 0.5, speed: 0.25, tone: 0.05 },
    look: {
      drag: ["tone", "size"],
      paint: `
float sd(vec2 p){ float r=length(p),a=atan(p.x,p.y),n=floor(v_sides+.5),k=TAU/n;
  if(v_form<.5) return r-1.;
  if(v_form<1.5) return cos(floor(.5+a/k)*k-a)*r-cos(PI/n);
  if(v_form<2.5){ float h=abs(mod(a+k*.5,k)-k*.5); vec2 q=r*vec2(cos(h),sin(h)),i=.45*vec2(cos(k*.5),sin(k*.5))-vec2(1,0);
    return dot(q-vec2(1,0),normalize(vec2(i.y,-i.x))); }
  if(v_form<3.5) return (r-(.7+.3*cos(a*n)))*.55;
  vec2 q=abs(p); q=q.y>q.x?q.yx:q; q-=vec2(1.,.3); return length(max(q,0.))+min(max(q.x,q.y),0.); }
vec4 image(vec2 p){
  p=rot(phase*1.2)*p; float s=max(v_size*(1.+.4*push),.01),d=sd(p/s)*s,px=1.6/min(res.x,res.y);
  float inside=d; if(v_line>.005) d=abs(d)-mix(.16,.004,sqrt(v_line))*(1.+1.5*push);
  float body=1.-smoothstep(-px,px+v_soft*.45,d),halo=exp(-max(d,0.)*mix(16.,4.,v_soft))*(.1+.5*v_soft)*(.35+1.3*push);
  vec3 c=tone(v_tone+.16*inside/s);
  float on=v_rest*.85+(1.9-.4*v_rest)*hit*hit; return vec4(c*(body+halo)*on,clamp((body+halo)*min(1.,on*2.),0.,1.)); }`,
    },
  }),
  made({
    type: "vNoise",
    title: "Clouds",
    group: draw,
    blurb: "Clouds, marble, cells or smoke that never repeat",
    hint: "Drag sideways for colour, up for a closer look.",
    inputs: [strikes],
    params: [
      choose("kind", "kind", ["clouds", "marble", "cells", "smoke"]),
      move("scale", "detail", 0.4, 8, 0.05, { log: true, show: times }),
      move("contrast", "contrast", 0, 1, 0.01, { show: percent }),
      pace(),
      colour,
    ],
    defaults: { kind: "clouds", scale: 1.6, contrast: 0.5, speed: 0.5, tone: 0.1 },
    look: {
      drag: ["tone", "scale"],
      scale: 0.75,
      paint: `
vec4 image(vec2 p){
  vec3 q=vec3(p*v_scale,phase*.45); float f,g=0.;
  if(v_kind<.5){ vec2 w=vec2(fbm(q),fbm(q+4.7)); g=w.x; f=fbm(q+vec3(w*2.4,0.)); f=(f-.22)*1.75; }
  else if(v_kind<1.5){ g=fbm(q); f=.5+.5*sin((q.x+q.y*.6)*2.4+g*11.+phase*.6); }
  else if(v_kind<2.5){ vec2 i=floor(q.xy*1.6),r=q.xy*1.6-i; float a=9.,b=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec3 h=vec3(hash(vec3(i+o,1.)),hash(vec3(i+o,2.)),hash(vec3(i+o,3.)));
      float d=length(o+.5+.42*sin(phase*(.6+h.z)+TAU*h.xy)-r); if(d<a){ b=a;a=d;g=h.z; }else b=min(b,d); }
    f=mix(1.-a,smoothstep(.0,.35,b-a),.65); }
  else { float s=0.,a=.55; vec3 k=q; for(int i=0;i<5;i++){ s+=a*pow(1.-abs(2.*noise(k)-1.),3.); k.xy=rot(.7)*k.xy*2.; k.z*=1.3; k+=s*.6; a*=.52; } f=s*1.05; g=s; }
  float w=mix(.5,.05,v_contrast),v=smoothstep(.5-w,.5+w,f); v*=1.+.7*hit;
  return vec4(tone(v_tone+.42*f+.18*g)*v*v*(.25+.75*f)*.62,clamp(v,0.,1.)); }`,
    },
  }),
  made({
    type: "vLines",
    title: "Lines",
    group: draw,
    blurb: "Stripes, grids, rings and rays, as thin or wide as you like",
    hint: "Drag sideways for how many, up for how wide.",
    inputs: [strikes],
    params: [
      choose("form", "form", ["stripes", "grid", "rings", "rays", "waves", "moiré"]),
      move("count", "count", 2, 80, 1, { log: true }),
      move("width", "width", 0.02, 0.98, 0.01, { show: percent }),
      move("angle", "angle", 0, 1, 0.01, { show: degrees }),
      pace(),
      colour,
    ],
    defaults: { form: "rings", count: 12, width: 0.3, angle: 0, speed: 0.4, tone: 0.3 },
    look: {
      drag: ["count", "width"],
      paint: `
float ink(float u){ float t=abs(fract(u)-.5)*2.,w=clamp(v_width+.35*push,.0,1.),a=fwidth(t)+1e-4; return 1.-smoothstep(w-a,w+a,t); }
vec4 image(vec2 p){
  p=rot(v_angle*TAU)*p; float n=v_count*.5,u,v;
  if(v_form<.5){ u=p.x*n+phase; v=ink(u); }
  else if(v_form<1.5){ u=p.x*n+phase; v=max(ink(u),ink(p.y*n+phase*.5)); }
  else if(v_form<2.5){ u=length(p)*n-phase; v=ink(u); }
  else if(v_form<3.5){ u=atan(p.y,p.x)/TAU*floor(v_count+.5)+phase; v=ink(u)*smoothstep(0.,.12,length(p)); }
  else if(v_form<4.5){ u=p.y*n+sin(p.x*2.6+phase)*n*.16+sin(p.x*5.3-phase*1.4)*n*.05; v=ink(u); }
  else { vec2 o=.22*vec2(cos(phase*.7),sin(phase*.9)); u=length(p-o)*n; v=abs(ink(u)-ink(length(p+o)*n)); }
  return vec4(tone(v_tone+.3*fract(floor(u)*.381966))*v*(.45+.9*hit),v); }`,
    },
  }),
  made({
    type: "vBands",
    title: "Spectrum",
    group: draw,
    blurb: "What you hear, from bass to treble, as a form",
    hint: "Drag sideways for colour, up for height. Patch a sound into it to show only that.",
    inputs: [strikes, { port: "sound", label: "only this sound", kinds: ["sound"] }],
    params: [
      choose("form", "form", ["bars", "ring", "ridges", "tunnel"]),
      move("count", "count", 8, 96, 1, { log: true }),
      move("height", "height", 0.1, 2, 0.01, { show: percent }),
      move("width", "width", 0.05, 1, 0.01, { show: percent }),
      colour,
    ],
    defaults: { form: "ring", count: 48, height: 0.9, width: 0.55, tone: 0.1 },
    look: {
      drag: ["tone", "height"],
      paint: `
vec4 image(vec2 p){
  vec2 e=ext(); float n=floor(v_count+.5),px=1.6/min(res.x,res.y);
  if(v_form<.5){ float u=(p.x/e.x*.94+1.)*.5; if(u<0.||u>1.)return vec4(0); float i=floor(u*n),x=abs(fract(u*n)-.5)*2.;
    float h=.012+band((i+.5)/n)*v_height*.85,a=fwidth(u*n)*2.,v=(1.-smoothstep(v_width-a,v_width+a,x))*(1.-smoothstep(h-px,h+px,abs(p.y)));
    return vec4(tone(v_tone+.35*i/n)*v*(.35+1.1*abs(p.y)/max(h,.02)+hit),v); }
  if(v_form<1.5){ float r=length(p),a=abs(atan(p.x,p.y))/PI,i=floor(a*n),x=abs(fract(a*n)-.5)*2.,b=band((i+.5)/n),r0=.34+.05*push;
    float h=.015+b*v_height*.55,w=fwidth(a*n)*2.,v=(1.-smoothstep(v_width-w,v_width+w,x))*smoothstep(r0-px,r0+px,r)*(1.-smoothstep(r0+h-px,r0+h+px,r));
    float g=exp(-abs(r-r0)*26.)*(.12+.4*hit); return vec4(tone(v_tone+.35*a)*(v*(.5+1.4*(r-r0)/max(h,.02))+g),clamp(v+g,0.,1.)); }
  if(v_form<2.5){ float u=(p.x/e.x+1.)*.5,win=pow(max(0.,sin(PI*clamp(u,0.,1.))),1.6);
    for(int i=0;i<26;i++){ float k=float(i),y0=-.86*e.y+k*.062*e.y,m=sqrt((u*2.-1.)*(u*2.-1.)+.004),b=hist(.08+.84*fract(m*.7+.02*sin(k*2.)),k*2.5);
      float h=y0+(b*b*.42+.03*noise(vec3(u*30.,k,0.)))*win*v_height,d=p.y-h;
      if(d<px*1.4){ float v=smoothstep(-.02*v_width-px*2.,-.006*v_width,d)*(1.-smoothstep(-px,px*1.4,d)); return vec4(tone(v_tone+.014*k)*v*(1.6-.045*k)*(1.+hit),1.); } }
    return vec4(0); }
  float r=length(p)+.02,a=abs(atan(p.x,p.y))/PI,d=.42/r,i=floor(a*n),b=hist((i+.5)/n,clamp(d*9.,0.,110.)),x=abs(fract(a*n)-.5)*2.;
  float v=b*b*v_height*1.5*(1.-smoothstep(v_width,v_width+.12,x))*smoothstep(0.,.35,r)*smoothstep(.2,.45,.5+.5*sin(d*9.*2.));
  return vec4(tone(v_tone+.12*d+.2*a)*v*(1.+hit),clamp(v,0.,1.)); }`,
    },
  }),
  made({
    type: "vNotes",
    title: "Notes",
    group: draw,
    blurb: "Paints every note where it belongs, low to the left and high to the right",
    hint: "Patch a melody or an instrument into it. Drag sideways for colour, up for size.",
    inputs: [{ port: "notes", label: "notes", kinds: ["notes", "sound", "rhythm"], many: true }],
    params: [
      choose("form", "form", ["rings", "beams", "petals", "sparks"]),
      move("size", "size", 0.05, 1.5, 0.01, { show: percent }),
      move("stay", "stays", 0.1, 6, 0.05, { log: true, show: (v) => +v.toFixed(1) + "s" }),
      move("spread", "spread", 0, 1, 0.01, { show: percent }),
      colour,
    ],
    defaults: { form: "rings", size: 0.45, stay: 1.2, spread: 0.5, tone: 0 },
    look: {
      drag: ["tone", "size"],
      paint: `
vec4 image(vec2 p){
  vec2 e=ext(); vec3 c=vec3(0); float all=0.;
  for(int i=0;i<24;i++){ if(float(i)>=many) break; vec4 n=note[i]; float age=n.y,fade=exp(-age/v_stay*2.2)*min(1.,age*60.)*(.35+.75*n.z),v=0.;
    if(fade<.004) continue;
    vec2 at=vec2(mix(-.82,.82,n.x)*e.x,(fract(n.w*7.13)-.5)*1.7*e.y*v_spread);
    if(v_form<.5){ float d=length(p-at),r=v_size*(.06+.94*(1.-exp(-age*2.4/v_stay))),w=.006+.03*exp(-age*5.); v=exp(-sq((d-r)/w))+.5*exp(-d*d/(.004+.02*v_size*v_size))*exp(-age*6.)+.05*smoothstep(r,0.,d); }
    else if(v_form<1.5){ float w=.012+.09*v_size*exp(-age*1.4),x=(p.x-at.x)/w; v=exp(-x*x)*(.55+.45*smoothstep(e.y,-e.y*(1.-v_spread),abs(p.y)))+.12*exp(-abs(x)*.25); }
    else if(v_form<2.5){ vec2 q=rot(age*.35+n.w*TAU)*(p-at); float k=4.+floor(n.w*4.),a=atan(q.y,q.x),l=length(q),r=v_size*(.1+.5*(1.-exp(-age*3.2)));
      float d=l/(r*(.3+.7*sqrt(abs(cos(a*k*.5)))+1e-3)); v=exp(-sq((d-1.)*9.))*.9+exp(-d*d*1.6)*.6*(.7+.3*cos(d*14.-age*5.))+exp(-l*l/(.0006+.004*v_size*v_size))*1.3; }
    else for(int k=0;k<9;k++){ vec3 h=h3(floor(n.w*9973.)+float(k)*17.+3.); float a=h.x*TAU,far=v_size*(.25+h.y)*(1.-exp(-age*(1.6+2.*h.z))); vec2 q=p-at-vec2(cos(a),sin(a))*far+vec2(0,.12*age*age*v_spread); v+=1.4e-4/(dot(q,q)+5e-5)*(.5+h.z); }
    v*=fade; all+=v; c+=tone(v_tone+.75*n.x)*v*1.7; }
  return vec4(c,clamp(all,0.,1.)); }`,
    },
  }),
  made({
    type: "vLetters",
    title: "Text",
    group: draw,
    blurb: "Your own words, large, in rows or on the move",
    hint: "Write in the field. Drag sideways for colour, up for size.",
    inputs: [strikes],
    params: [
      move("size", "size", 0.1, 2.4, 0.01, { show: percent }),
      move("rows", "rows", 1, 12, 1),
      pace("speed", "slide"),
      move("wave", "wave", 0, 1, 0.01, { show: percent }),
      move("line", "line", 0, 1, 0.01, { show: (v) => (v ? percent(v) : "filled") }),
      colour,
    ],
    defaults: { text: "PHASE", size: 0.8, rows: 1, speed: 0, wave: 0, line: 0, tone: 0.05 },
    look: {
      drag: ["tone", "size"],
      paint: `
vec4 image(vec2 p){
  float rows=floor(v_rows+.5),h=v_size*.62*(1.+.16*push); p.x+=v_wave*.22*sin(p.y*3.4+time*1.3); p.y+=v_wave*.12*sin(p.x*2.6-time*1.1);
  float y=p.y/h+rows*.5,i=floor(y); if(i<0.||i>=rows) return vec4(0);
  float x=p.x/(h*ratio)+.5; bool runs=rows>1.5||abs(v_speed)>.01;
  if(runs) x+=phase*.35*(mod(i,2.)<.5?1.:-1.)+i*.37; else if(x<0.||x>1.) return vec4(0);
  vec2 u=vec2(x,fract(y)); vec2 dx=dFdx(p)/(h*vec2(ratio,1.)),dy=dFdy(p)/(h*vec2(ratio,1.));
  float a=textureGrad(sheet,vec2(fract(u.x),u.y),dx,dy).a;
  if(v_line>.005){ float o=1.,w=mix(.05,.012,v_line); for(int k=0;k<8;k++){ float t=float(k)*TAU/8.; o=min(o,textureGrad(sheet,vec2(fract(u.x+cos(t)*w/ratio),u.y+sin(t)*w),dx,dy).a); } a=clamp(a-o,0.,1.); }
  return vec4(tone(v_tone+.09*i+.08*p.x)*a*(.62+1.1*hit),a); }`,
    },
  }),
  made({
    type: "vPhoto",
    title: "Image",
    group: draw,
    blurb: "A picture or a film of your own, from a file on this device",
    hint: "Choose a file, or drop one on the patch. Drag sideways for colour, up to come closer.",
    inputs: [strikes],
    params: [
      choose("fit", "fit", ["fill", "whole"]),
      move("size", "closer", 0.25, 4, 0.01, { log: true, show: times }),
      move("light", "light", 0, 2, 0.01, { show: percent }),
      move("tint", "tint", 0, 1, 0.01, { show: percent }),
      colour,
    ],
    defaults: { image: "", fit: "fill", size: 1, light: 1, tint: 0, tone: 0 },
    look: {
      drag: ["tone", "size"],
      paint: `
vec4 image(vec2 p){
  vec2 e=ext(); float wide=e.x/e.y,k=(v_fit<.5)==(ratio>wide)?e.y:e.x/ratio;
  vec2 q=p/(k*vec2(ratio,1.))/(v_size*(1.+.08*push)); vec2 u=q*.5+.5; vec2 d=smoothstep(vec2(.5),vec2(.5)-fwidth(u)*1.5,abs(u-.5));
  vec4 t=texture(sheet,u); float a=t.a*d.x*d.y; vec3 c=pow(t.rgb,vec3(2.2)); float l=dot(c,vec3(.25,.6,.15));
  c=mix(c,tone(v_tone+.35*sqrt(l))*l*1.8,v_tint); return vec4(c*a*v_light*(1.+.9*hit),a); }`,
    },
  }),
  made({
    type: "vCamera",
    title: "Camera",
    group: draw,
    blurb: "What the camera sees at this moment, for a picture with you in it",
    hint: "Turn it on in the module. What it sees stays on this device. Drag sideways for colour, up to come closer.",
    inputs: [strikes],
    params: [
      choose("way", "shown", ["mirrored", "as it is"]),
      choose("fit", "fit", ["fill", "whole"]),
      move("size", "closer", 0.25, 4, 0.01, { log: true, show: times }),
      move("light", "light", 0, 2, 0.01, { show: percent }),
      move("tint", "tint", 0, 1, 0.01, { show: percent }),
      colour,
    ],
    defaults: { way: "mirrored", fit: "fill", size: 1, light: 1, tint: 0, tone: 0 },
    look: {
      drag: ["tone", "size"],
      paint: `
vec4 image(vec2 p){
  if(ratio<.01) return vec4(0); if(v_way<.5) p.x=-p.x;
  vec2 e=ext(); float wide=e.x/e.y,k=(v_fit<.5)==(ratio>wide)?e.y:e.x/ratio;
  vec2 u=p/(k*vec2(ratio,1.))/(v_size*(1.+.08*push))*.5+.5; vec2 d=smoothstep(vec2(.5),vec2(.5)-fwidth(u)*1.5,abs(u-.5));
  vec3 c=pow(texture(sheet,u).rgb,vec3(2.2)); float a=d.x*d.y,l=dot(c,vec3(.25,.6,.15));
  c=mix(c,tone(v_tone+.35*sqrt(l))*l*1.8,v_tint); return vec4(c*a*v_light*(1.+.9*hit),a); }`,
    },
  }),
  made({
    type: "vScene",
    title: "Scene",
    group: draw,
    blurb: "One of the painted scenes, to bend, mirror and mix like any other picture",
    hint: "Choose a scene in the module. Drag sideways to turn its colours, up to come closer.",
    inputs: [strikes],
    params: [
      move("hue", "colour", 0, 1, 0.01, { show: degrees }),
      move("size", "closer", 0.5, 4, 0.01, { log: true, show: times }),
      move("light", "light", 0, 2, 0.01, { show: percent }),
    ],
    defaults: { scene: "Galaxy", hue: 0, size: 1, light: 1 },
    look: {
      drag: ["hue", "size"],
      paint: `
vec4 image(vec2 p){
  if(ratio<.01) return vec4(0); vec3 c=texture(sheet,fold(flat_(p/(v_size*(1.+.06*push))))).rgb*1.2;
  float s=sin(v_hue*TAU),k=cos(v_hue*TAU); vec3 n=vec3(.57735); c=max(c*k+cross(n,c)*s+n*dot(n,c)*(1.-k),0.);
  // What is dark lets a picture below it through.
  return vec4(c*v_light*(1.+.6*hit),smoothstep(0.,.06,dot(c,vec3(.25,.6,.15)))); }`,
    },
  }),
  made({
    type: "vSolid",
    title: "Solid",
    group: draw,
    blurb: "Bodies in space that turn, multiply and melt together",
    hint: "Drag sideways to melt, up for size. A picture patched into it is mirrored in the surface.",
    inputs: [image("in", "mirrors"), strikes],
    params: [
      choose("form", "form", ["sphere", "cube", "torus", "crystal", "knot", "coral"]),
      move("count", "count", 1, 9, 1),
      move("size", "size", 0.2, 1.8, 0.01, { show: percent }),
      move("melt", "melt", 0, 1, 0.01, { show: percent }),
      move("twist", "twist", 0, 1, 0.01, { show: percent }),
      move("shine", "shine", 0, 1, 0.01, { show: percent }),
      pace("speed", "spin"),
      colour,
    ],
    defaults: { form: "torus", count: 1, size: 1, melt: 0.35, twist: 0, shine: 0.7, speed: 0.5, tone: 0.05 },
    look: {
      drag: ["melt", "size"],
      scale: 0.8,
      paint: `
mat3 pose; float S;
float body(vec3 q){
  if(v_form<.5) return length(q)-.52;
  if(v_form<1.5){ q=abs(q)-.36; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.06; }
  if(v_form<2.5) return length(vec2(length(q.xy)-.44,q.z))-.17;
  if(v_form<3.5){ q=abs(q); return max((q.x+q.y+q.z-.72)*.577,max(q.x,max(q.y,q.z))-.58); }
  if(v_form<4.5){ float a=atan(q.y,q.x); vec2 c=rot(a*1.5)*vec2(length(q.xy)-.42,q.z); c.x=abs(c.x)-.16; return (length(c)-.09)*.62; }
  return max(length(q)-.58,(abs(dot(sin(q*8.),cos(q.zxy*8.)))-.42)/11.); }
float melt(float a,float b,float k){ k=max(k,1e-3); float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*h*k/6.; }
float map(vec3 q){
  q=pose*q/S; q.xz=rot(q.y*v_twist*2.6)*q.xz; float n=floor(v_count+.5),fix=1.-.45*v_twist;
  if(n<1.5) return body(q)*S*fix;
  float k=TAU/n,a=atan(q.y,q.x),i=floor(a/k+.5),s=clamp(1.5/sqrt(n),.45,.8),R=.78,d=9.;
  for(int j=0;j<2;j++){ float m=i+(j==0?0.:(a>k*i?1.:-1.)); vec3 o=q; o.xy=rot(k*m)*o.xy; o.x-=R; o.xz=rot(phase*.9+m)*o.xz; o.yz=rot(phase*.6)*o.yz; float b=body(o/s)*s; d=j==0?b:melt(d,b,v_melt*.9); }
  if(v_melt>.01) d=melt(d,length(q)-.36*v_melt,v_melt*.9);
  return d*S*fix; }
vec3 normal(vec3 q){ vec2 e=vec2(1,-1)*.0012; return normalize(e.xyy*map(q+e.xyy)+e.yyx*map(q+e.yyx)+e.yxy*map(q+e.yxy)+e.xxx*map(q+e.xxx)); }
vec3 room_(vec3 r){ // a dark studio with two long lamps and a coloured floor
  float up=smoothstep(.35,.95,r.y),strip=smoothstep(.9,.99,cos((r.x+.35)*4.2))*smoothstep(-.2,.5,r.y),low=smoothstep(.1,-.9,r.y);
  return vec3(1.,.97,.93)*(up*.55+strip*1.6)+tone(v_tone+.4)*low*.55+tone(v_tone+.7)*pow(max(0.,-r.x),3.)*.9; }
vec4 image(vec2 p){
  float t=phase*.7; S=v_size*1.3*(1.+.16*push);
  mat3 X=mat3(1,0,0,0,cos(t*.6+.5),-sin(t*.6+.5),0,sin(t*.6+.5),cos(t*.6+.5)),Y=mat3(cos(t),0,sin(t),0,1,0,-sin(t),0,cos(t)); pose=X*Y;
  vec3 o=vec3(0,0,4.2),d=normalize(vec3(p,-2.6)); float px=1.4/min(res.x,res.y)/2.6,b=dot(o,d),rad=1.75*S,h=b*b-dot(o,o)+rad*rad;
  if(h<0.) return vec4(0); float z=max(0.,-b-sqrt(h)),end=-b+sqrt(h),close=9.,best=z,cover=0.;
  for(int i=0;i<88;i++){ float m=map(o+d*z),c=m/z; if(c<close){ close=c; best=z; } if(c<px*.35){ cover=1.; break; } z+=m*.9; if(z>end) break; }
  if(cover<.5){ cover=1.-smoothstep(px*.35,px*1.8,close); z=best; if(cover<=0.) return vec4(0); }
  vec3 q=o+d*z,n=normal(q),r=reflect(d,n); float f=pow(clamp(1.+dot(d,n),0.,1.),4.),ao=clamp(map(q+n*.16)/.16,0.,1.)*.7+.3;
  vec3 l=normalize(vec3(.6,.8,.55)); float key=max(dot(n,l),0.),soft=.5+.5*dot(n,normalize(vec3(-.5,-.2,.6)));
  vec3 base=tone(v_tone+.1*n.y),c=base*(key*.75+soft*.12)*mix(1.,.25,v_shine)*ao;
  vec3 mirror=wired_in>.5?from(r.xy*.85+q.xy*.12).rgb*1.7+room_(r)*.45:room_(r);
  c+=mirror*mix(vec3(.06),mix(base,vec3(1),.35),v_shine)*mix(.35+.65*f,1.,v_shine*.6)*ao;
  c+=tone(v_tone+.62)*f*(.7+1.6*hit)+pow(max(dot(r,l),0.),mix(12.,90.,v_shine))*(.4+1.2*v_shine);
  return vec4(c*cover*(.9+.5*hit),cover); }`,
    },
  }),
  made({
    type: "vKaleido",
    title: "Kaleidoscope",
    group: change,
    blurb: "Folds a picture into a flower of mirrors",
    hint: "Drag sideways to look elsewhere in the picture, up to come closer.",
    inputs: [image(), strikes],
    params: [
      move("slices", "mirrors", 2, 24, 1),
      move("zoom", "closer", 0.3, 4, 0.01, { log: true, show: times }),
      move("look", "look", -1, 1, 0.01),
      pace("speed", "spin"),
    ],
    defaults: { slices: 6, zoom: 1.2, look: 0.25, speed: 0.3 },
    look: {
      drag: ["look", "zoom"],
      fine: true,
      paint: `
vec4 image(vec2 p){ float k=TAU/floor(v_slices+.5),r=length(p),a=atan(p.y,p.x)+phase*.25; a=abs(mod(a,k)-k*.5);
  vec2 q=r*vec2(cos(a),sin(a))/(v_zoom*(1.+.18*push)); q=rot(phase*.4)*(q-vec2(.35,0.))+vec2(v_look,.2*v_look); return from(q); }`,
    },
  }),
  made({
    type: "vWarp",
    title: "Warp",
    group: change,
    blurb: "Bends a picture like water, glass or a whirlpool",
    hint: "Drag sideways for scale, up for force. With a second picture it bends along that instead.",
    inputs: [image(), image("by", "bent by"), strikes],
    params: [
      choose("form", "form", ["liquid", "swirl", "bulge", "ripple"]),
      move("amount", "force", 0, 1, 0.01, { show: percent }),
      move("scale", "scale", 0.3, 6, 0.05, { log: true, show: times }),
      pace(),
    ],
    defaults: { form: "liquid", amount: 0.35, scale: 1.4, speed: 0.6 },
    look: {
      drag: ["scale", "amount"],
      fine: true,
      paint: `
float lum(vec2 p){ vec3 c=by(p).rgb; float l=dot(c,vec3(.25,.6,.15)); return l/(1.+l); }
vec4 image(vec2 p){ float m=v_amount*(1.+.8*push),r=length(p); vec2 q=p;
  if(wired_by>.5){ vec2 e=vec2(.025,0); q+=m*1.6*vec2(lum(p+e)-lum(p-e),lum(p+e.yx)-lum(p-e.yx)); }
  else if(v_form<.5){ vec3 k=vec3(p*v_scale,phase*.5); vec2 w=vec2(noise(k),noise(k+9.3))-.5; k.xy+=w*2.; q+=m*1.5*(vec2(noise(k+3.1),noise(k+17.))-.5)+m*.4*w; }
  else if(v_form<1.5) q=rot(m*7.*exp(-r*r*v_scale*.9)*(1.+.25*sin(phase)))*p;
  else if(v_form<2.5) q=p*(1.-m*.9*exp(-r*r*v_scale*1.4)*(.85+.15*sin(phase)));
  else q+=p/max(r,.05)*sin(r*v_scale*9.-phase*4.)*m*.16*smoothstep(0.,.2,r);
  return from(q); }`,
    },
  }),
  made({
    type: "vRepeat",
    title: "Repeat",
    group: change,
    blurb: "The same picture many times over, like tiles or wallpaper",
    hint: "Drag sideways for how many, up to slide the rows apart.",
    inputs: [image(), strikes],
    params: [
      move("count", "across", 1, 12, 1),
      move("shift", "shift", 0, 1, 0.01, { show: percent, round: true }),
      choose("turned", "turned", ["none", "mirrored", "rotated"]),
      move("gap", "gap", 0, 0.6, 0.01, { show: percent }),
      pace("speed", "slide"),
    ],
    defaults: { count: 3, shift: 0, turned: "mirrored", gap: 0, speed: 0 },
    look: {
      drag: ["count", "shift"],
      fine: true,
      paint: `
vec4 image(vec2 p){ float n=floor(v_count+.5); vec2 e=ext(),u=p/e*n*.5+.5*mod(n,2.); float row=floor(u.y); u.x+=v_shift*mod(row,2.)+phase*.3*(mod(row,2.)<.5?1.:-1.);
  vec2 i=floor(u),q=(u-i)*2.-1.; float g=v_gap*(1.-.5*push); vec2 a=smoothstep(vec2(1.-g+.01),vec2(1.-g-.01),abs(q)); if(g<.005) a=vec2(1);
  q/=1.-g; if(v_turned>.5&&v_turned<1.5) q*=1.-2.*mod(abs(i),2.); else if(v_turned>1.5&&mod(i.x+i.y,2.)>.5) q=-q; return from(q*e)*a.x*a.y; }`,
    },
  }),
  made({
    type: "vMove",
    title: "Move",
    group: change,
    blurb: "Shifts, turns and scales a picture",
    hint: "Drag the picture where you want it.",
    inputs: [image(), strikes],
    params: [
      move("x", "sideways", -1.5, 1.5, 0.01),
      move("y", "up", -1, 1, 0.01),
      move("zoom", "size", 0.1, 5, 0.01, { log: true, show: times }),
      move("turn", "turn", -0.5, 0.5, 0.005, { show: degrees }),
      pace("speed", "spin"),
      choose("edge", "around it", ["nothing", "mirrors"]),
    ],
    defaults: { x: 0, y: 0, zoom: 1, turn: 0, speed: 0, edge: "nothing" },
    look: {
      drag: ["x", "y"],
      fine: true,
      paint: `
vec4 image(vec2 p){ vec2 q=rot(v_turn*TAU+phase)*(p-vec2(v_x,v_y))/(v_zoom*(1.+.2*push)); return v_edge<.5?only(q):from(q); }`,
    },
  }),
  made({
    type: "vPixels",
    title: "Pixels",
    group: change,
    blurb: "Rebuilds a picture from blocks, dots, lines or signs",
    hint: "Drag sideways for how many.",
    inputs: [image(), strikes],
    params: [
      choose("form", "form", ["blocks", "dots", "lines", "signs"]),
      move("count", "count", 6, 160, 1, { log: true }),
      move("amount", "amount", 0, 1, 0.01, { show: percent }),
    ],
    defaults: { form: "dots", count: 48, amount: 1 },
    look: {
      drag: ["count", "amount"],
      paint: `
vec4 image(vec2 p){ float n=v_count*.5/(1.+.35*push); vec2 g=p*n,i=floor(g)+.5,f=g-i; vec4 c=from(i/n),old=from(p); float l=dot(c.rgb,vec3(.25,.6,.15)),v=l/(l+.35),px=fwidth(g.x),k=1.; vec3 full=c.rgb/max(v,.12);
  if(v_form<.5){ k=1.; full=c.rgb; }
  else if(v_form<1.5) k=1.-smoothstep(-px,px,length(f)-.56*sqrt(v));
  else if(v_form<2.5){ c=from(vec2(p.x,i.y/n)); l=dot(c.rgb,vec3(.25,.6,.15)); v=l/(l+.35); full=c.rgb/max(v,.12); k=1.-smoothstep(-px,px,abs(f.y)-.48*v); }
  else { float s=floor(v*5.99); vec2 q=abs(f)*2.2; float d=s<1.?9.:s<2.?length(f)*2.2-.22:s<3.?max(q.y-.16,q.x-.8):s<4.?min(max(q.y-.16,q.x-.8),max(q.x-.16,q.y-.8)):s<5.?max(abs(q.x-q.y)*.7-.16,max(q.x,q.y)-.85):max(q.x,q.y)-.85; k=1.-smoothstep(-px*2.,px*2.,d); }
  return mix(old,vec4(full*k,k*c.a),v_amount); }`,
    },
  }),
  made({
    type: "vColour",
    title: "Colour",
    group: change,
    blurb: "Gives a picture a palette of its own, from dark to light",
    hint: "Drag sideways to move through the palette, up for contrast.",
    inputs: [image(), strikes],
    params: [
      choose("palette", "palette", ["theme", "ember", "ice", "acid", "candy", "gold", "mono"]),
      move("shift", "shift", 0, 1, 0.01, { show: percent, round: true }),
      move("reach", "reach", 0, 3, 0.01, { show: times }),
      move("contrast", "contrast", 0.3, 3, 0.01, { log: true, show: times }),
      pace("speed", "cycle"),
      move("amount", "amount", 0, 1, 0.01, { show: percent }),
    ],
    defaults: { palette: "ember", shift: 0, reach: 0.8, contrast: 1.2, speed: 0, amount: 1 },
    look: {
      drag: ["shift", "contrast"],
      paint: `
vec3 ring(vec3 a,vec3 b,vec3 c,float t){ t=fract(t)*3.; float f=smoothstep(0.,1.,fract(t)); return t<1.?mix(a,b,f):t<2.?mix(b,c,f):mix(c,a,f); }
vec4 image(vec2 p){ vec4 s=from(p); float l=dot(s.rgb,vec3(.25,.6,.15)),v=pow(l/(l+.4)*1.3,v_contrast),t=v_shift+v*v_reach*.6+phase*.2; vec3 c;
  if(v_palette<.5) c=tone(t);
  else if(v_palette<1.5) c=ring(vec3(.75,.03,.02),vec3(1.,.3,.03),vec3(1.,.72,.25),t);
  else if(v_palette<2.5) c=ring(vec3(.03,.16,.75),vec3(.1,.7,.95),vec3(.75,.95,1.),t);
  else if(v_palette<3.5) c=ring(vec3(.1,.85,.12),vec3(.8,1.,.05),vec3(.02,.5,.55),t);
  else if(v_palette<4.5) c=ring(vec3(1.,.08,.4),vec3(.3,.12,1.),vec3(.1,.85,.9),t);
  else if(v_palette<5.5) c=ring(vec3(.35,.13,.03),vec3(1.,.58,.16),vec3(1.,.88,.62),t);
  else c=vec3(1.,.97,.93)*.8;
  return vec4(mix(s.rgb,c*v*(.3+.7*v)*(1.35+1.*hit),v_amount),s.a); }`,
    },
  }),
  made({
    type: "vBlend",
    title: "Blend",
    group: change,
    blurb: "Lays one picture over another",
    hint: "Drag up for more of the second picture.",
    inputs: [image("in", "below"), image("b", "above")],
    params: [
      choose("way", "way", ["over", "add", "screen", "multiply", "difference"]),
      move("amount", "amount", 0, 1, 0.01, { show: percent }),
    ],
    defaults: { way: "add", amount: 1 },
    look: {
      drag: ["amount", "amount"],
      paint: `
vec4 image(vec2 p){ vec4 a=from(p),b=above(p); float k=v_amount; if(wired_in<.5) return b*k; if(wired_b<.5) return a; vec3 c;
  if(v_way<.5) return vec4(mix(a.rgb,b.rgb,0.)*(1.-b.a*k)+b.rgb*k,max(a.a,b.a*k));
  if(v_way<1.5) c=a.rgb+b.rgb; else if(v_way<2.5){ vec3 x=a.rgb/(1.+a.rgb),y=b.rgb/(1.+b.rgb); x=1.-(1.-x)*(1.-y); c=x/max(1.-x,.04); }
  else if(v_way<3.5) c=a.rgb*b.rgb*2.2; else c=abs(a.rgb-b.rgb);
  return vec4(mix(a.rgb,c,k),max(a.a,b.a*k)); }`,
    },
  }),
  made({
    type: "vCut",
    title: "Cut",
    group: change,
    blurb: "Changes between up to four pictures, in time with the music",
    hint: "Connect pictures to it. Drag sideways for how often, up for how softly it changes.",
    inputs: [image("in", "first"), image("b", "second"), image("c", "third"), image("d", "fourth"), strikes],
    params: [
      choose("when", "changes", ["with the bars", "on every strike", "with the sections", "by hand"]),
      move("bars", "bars", 0.25, 16, 0.25, { log: true, mod: false }),
      move("which", "which", 1, 4, 1),
      move("fade", "fade", 0, 4, 0.05, { mod: false, show: (v) => (v ? +v.toFixed(2) + "s" : "cut") }),
    ],
    defaults: { when: "with the bars", bars: 2, which: 1, fade: 0 },
    look: {
      drag: ["bars", "fade"],
      paint: `
uniform float v_was,v_now,v_mixed;
vec4 one(float i,vec2 p){ vec2 u=fold(flat_(p)); return i<.5?texture(in_,u):i<1.5?texture(b_,u):i<2.5?texture(c_,u):texture(d_,u); }
vec4 image(vec2 p){ return v_mixed>=1.?one(v_now,p):mix(one(v_was,p),one(v_now,p),smoothstep(0.,1.,v_mixed)); }`,
    },
  }),
  made({
    type: "vMask",
    title: "Mask",
    group: change,
    blurb: "Lets a picture through only where another one is lit",
    hint: "Drag sideways for where the edge goes, up for how soft it is.",
    inputs: [image(), image("by", "through")],
    params: [
      choose("side", "shows", ["inside", "outside"]),
      move("edge", "edge", 0.01, 1, 0.01, { show: percent }),
      move("soft", "soft", 0, 1, 0.01, { show: percent }),
    ],
    defaults: { side: "inside", edge: 0.2, soft: 0.2 },
    look: {
      drag: ["edge", "soft"],
      fine: true,
      paint: `
vec4 image(vec2 p){ vec4 a=from(p); if(wired_by<.5) return a; vec4 b=by(p); float l=dot(b.rgb,vec3(.25,.6,.15)),v=l/(l+.25),w=.02+.5*v_soft,k=smoothstep(v_edge-w,v_edge+w,v); if(v_side>.5) k=1.-k; return a*k; }`,
    },
  }),
  made({
    type: "vFeedback",
    title: "Feedback",
    group: change,
    blurb: "Remembers what it showed and paints on top: trails, tunnels and smoke",
    hint: "Drag sideways to turn the memory, up to fall into it.",
    inputs: [image(), strikes],
    params: [
      move("keep", "keeps", 0, 1, 0.01, { show: percent }),
      move("zoom", "falls", -1, 1, 0.01),
      move("turn", "turn", -1, 1, 0.01),
      move("rise", "rises", -1, 1, 0.01),
      move("hue", "colours", 0, 1, 0.01, { show: percent }),
      move("smear", "smears", 0, 1, 0.01, { show: percent }),
    ],
    defaults: { keep: 0.8, zoom: 0.3, turn: 0.1, rise: 0, hue: 0.15, smear: 0.2 },
    look: {
      drag: ["turn", "zoom"],
      loops: true,
      paint: `
vec4 image(vec2 p){
  vec4 now=from(p); vec2 q=rot(v_turn*.05*beat)*p*(1.-v_zoom*(.03+.05*push)*beat); q.y-=v_rise*.014*beat;
  if(v_smear>.005){ vec3 k=vec3(p*2.6,time*.3); q+=(vec2(noise(k),noise(k+8.))-.5)*v_smear*.022*beat; }
  vec4 o=before(q); float s=v_smear*.7; if(s>.0){ vec2 e=vec2(2./min(res.x,res.y),0); o=mix(o,(before(q+e)+before(q-e)+before(q+e.yx)+before(q-e.yx))*.25,s*.6); }
  float a=v_hue*.09*beat,c=cos(a),n=sin(a); vec3 g=vec3(.57735),x=max(o.rgb*c+cross(g,o.rgb)*n+g*dot(g,o.rgb)*(1.-c),0.);
  float keep=v_keep<=0.?0.:pow(mix(.72,.988,pow(v_keep,.7)),beat); return min(vec4(max(now.rgb,x*keep-.0012),max(now.a,o.a*keep)),40.); }`,
    },
  }),
];
export const looks: Record<string, Look> = Object.fromEntries(pictures.map((m) => [m.type, m.look]));
