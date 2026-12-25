import { score } from "./score";
import {
  add, chance, clamp, follow, look, parts, project, quick, slow, smooth,
  type Part, type Patch, type Rig, type V,
} from "./rig";
import { CODE, NOTE, ROWS, SHEET, WORD, lines, listing, set, type Line, type Word } from "./type";
// Monolith: the song's own words as architecture. Track names stand as slabs
// between the viewer and a red sun, and their letters are keys that notes push
// forward. The floor is the code, lit at the very characters that sound.
const ZOOM = 1.35,
  SPACE = 17,
  SLABS = 4,
  KEYS = 12,
  TOKENS = 16,
  BURSTS = 10;
const slab = new Float32Array(SLABS * 4), // x, height of the centre, z, turn
  size = new Float32Array(SLABS * 4), // half width, half height, voice, metres per pixel
  keys = new Float32Array(8 * KEYS), // light in each letter
  since = new Float32Array(8 * 4).fill(99), // per voice: seconds since a note, its strength
  token = new Float32Array(TOKENS * 4), // row, first and last column, light
  shock = new Float32Array(16).fill(99), // x, depth, age, strength
  burst = new Float32Array(BURSTS * 4).fill(99), // x, height, depth, age
  glyph = new Float32Array(BURSTS * 4), // cell, strength
  sky = new Float32Array(4), // cell before, cell now, morph, light
  path = new Float32Array(4), // travel, rows of code
  cam = new Float32Array(12);

// ----------------------------------------------------------------- lettering
const words: (Word & { name: string })[] = [];
const cells = new Map<string, number>();
let patches: Patch[] = [],
  source = "",
  text: Line[] = [];
const melodic = (p: Part) => new Set(p.pitch).size > 1;
const pretty = (label: string) => label.slice(0, 1).toUpperCase() + label.slice(1, 4);
/** Prepares one piece of lettering. False when everything is ready. */
function letter() {
  for (let i = 0; i < parts.length; i++) {
    const name = parts[i].name.toUpperCase().slice(0, KEYS);
    if (words[i]?.name === name) continue;
    const { patch, word } = set(name, 0, i * WORD.h, WORD.w, WORD.h);
    words[i] = { ...word, name };
    patches.push(patch);
    return true;
  }
  if (source !== score.code) {
    source = score.code;
    text = lines(source);
    patches.push(listing(text));
    return true;
  }
  // Sixteen note names fit. A new one takes the place of one no longer needed.
  const wanted = new Set(parts.filter(melodic).flatMap((p) => p.text.map(pretty)));
  const needed = [...wanted].slice(0, 16),
    name = needed.find((n) => !cells.has(n));
  if (name === undefined) return false;
  const taken = new Set(needed.map((n) => cells.get(n)));
  let at = 0;
  while (taken.has(at)) at++;
  for (const [k, v] of cells) if (v === at) cells.delete(k);
  cells.set(name, at);
  patches.push(set(name, NOTE.x + (at % 4) * NOTE.w, (at >> 2) * NOTE.h, NOTE.w, NOTE.h).patch);
  return true;
}

// --------------------------------------------------------------------- score
let travel = 0,
  nextToken = 0,
  nextShock = 0,
  nextBurst = 0,
  steps = 0;
function light(p: Part, k: number) {
  // Find the characters this note was written with.
  for (const n of score.notes) {
    if (n.id !== p.id || Math.abs(n.start - p.on[k]) > 1e-4) continue;
    for (const { start, end } of n.locations) {
      const row = text.findLastIndex((l) => l.from <= start);
      if (row < 0) continue;
      const a = start - text[row].from,
        b = Math.min(end - text[row].from, CODE.cols);
      if (a > text[row].text.length || b <= a) continue;
      let at = -1;
      for (let i = 0; i < TOKENS; i++) if (token[i * 4] === row && token[i * 4 + 1] === a) at = i;
      if (at < 0) {
        at = nextToken;
        nextToken = (nextToken + 1) % TOKENS;
      }
      token.set([row, a, b, p.hit], at * 4);
    }
  }
}

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  travel += dt * (score.playing ? 1.15 + 1.1 * swell : 0.25);
  for (let i = 0; i < keys.length; i++) keys[i] *= Math.exp(-dt * 4.6);
  for (let i = 0; i < 8; i++) since[i * 4] += dt;
  for (let i = 0; i < TOKENS; i++) token[i * 4 + 3] *= Math.exp(-dt * 3.2);
  for (let i = 0; i < 4; i++) shock[i * 4 + 2] += dt;
  for (let i = 0; i < BURSTS; i++) burst[i * 4 + 3] += dt;
  sky[2] = Math.min(1, sky[2] + dt * 5);
  sky[3] *= Math.exp(-dt * 1.4);
  const herald = slow && melodic(slow) ? slow : parts.find(melodic);
  follow(dt, (p, k) => {
    const n = parts.indexOf(p),
      word = words[n];
    since.set([0, p.hit], n * 4);
    light(p, k);
    if (word) {
      const low = Math.min(...p.pitch),
        high = Math.max(...p.pitch);
      // Pitch picks the letter. A drum moves the whole word, a busy one runs through it.
      if (high > low) keys[n * KEYS + Math.round(((p.pitch[k] - low) / (high - low)) * (word.count - 1))] = p.hit;
      else if (!n) for (let i = 0; i < word.count; i++) keys[i] = p.hit * 0.85;
      else keys[n * KEYS + (steps++ % word.count)] = p.hit;
    }
    if (!n) {
      let at = 0;
      for (let i = SLABS - 1; i >= 0; i--) if (size[i * 4 + 2] === 0 && size[i * 4] > 0 && slab[i * 4 + 2] < -2) at = i;
      const own = size[at * 4 + 2] === 0;
      shock.set([own ? slab[at * 4] : 0, travel - (own ? slab[at * 4 + 2] : -9), 0, p.hit], nextShock * 4);
      nextShock = (nextShock + 1) % 4;
    }
    const cell = cells.get(pretty(p.text[k]));
    if (cell === undefined || !melodic(p)) return;
    if (p === herald) {
      sky.set([sky[1], cell, 0, p.hit]);
    } else if (p === quick || !quick) {
      const s = steps++;
      burst.set([(s % 2 ? 1 : -1) * (1 + 2.2 * chance(s)), 1.1 + 3.4 * chance(s + 7), travel + 7 + 6 * chance(s + 3), 0], nextBurst * 4);
      glyph.set([cell, p.hit], nextBurst * 4);
      nextBurst = (nextBurst + 1) % BURSTS;
    }
  });
  // One piece a frame while the music runs, as notes are scheduled on this thread.
  while (letter() && !score.playing);

  const count = Math.max(1, Math.min(8, parts.length)),
    first = Math.floor((travel + 3) / SPACE);
  size.fill(0);
  for (let i = 0; i < SLABS; i++) {
    const n = first + i,
      voice = n % count,
      word = words[voice],
      z = travel - (n + 0.7) * SPACE;
    if (!word || z > 1.5) continue;
    const kind = n % 3,
      tall = kind === 2 ? 3.1 : 4.6 + 1.6 * chance(n + 3),
      metre = Math.min(tall / word.cap, 11 / word.half),
      half = word.half * metre,
      side = kind ? -1 : 1,
      turn = kind === 2 ? 0 : side * (0.3 + 0.16 * chance(n));
    slab.set(
      kind === 2
        ? [0, 5.1 + (word.cap * metre) / 2, z, 0]
        : [side * (half * Math.cos(turn) + 2.7), (word.cap * metre) / 2, z, turn],
      i * 4,
    );
    size.set([half, (word.cap * metre) / 2, voice, metre], i * 4);
  }
  path.set([travel, Math.max(1, text.length), 0, 0]);

  // Close to the floor at times, then up to where a wall of light becomes a word.
  const x = 1.1 * Math.sin(flow * 0.061),
    y = 1.9 + 1.35 * Math.sin(flow * 0.047 - 0.6),
    lean = 0.16 * Math.sin(flow * 0.083 + 1);
  const eye: V = [x, y, 0];
  look(cam, eye, add(eye, [lean, 0.13 + 0.09 * Math.sin(flow * 0.053 + 0.5) - 0.02 * y, -1]));
}

export const rig: Rig = {
  live,
  sheet: {
    size: SHEET,
    take: () => {
      const ready = patches;
      patches = [];
      return ready;
    },
  },
  uniforms: () => [
    ["slab", 4, slab],
    ["size", 4, size],
    ["keys", 1, keys],
    ["since", 4, since],
    ["token", 4, token],
    ["shock", 4, shock],
    ["burst", 4, burst],
    ["glyph", 4, glyph],
    ["sky", 4, sky],
    ["path", 4, path],
    ["cam", 3, cam],
  ],
  label: () => {},
};

let clock = 0;
/** Flat lettering in perspective for browsers without WebGL 2. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const dt = clamp(time - clock, 0, 0.07);
  clock = time;
  live(dt, time * 0.8, 0.3, w, h);
  patches = [];
  const at = (p: V) => project(p, cam, ZOOM, w, h) as [number, number];
  const [sx, sy] = at([0, 60, -200]);
  c.globalAlpha = 0.85;
  c.beginPath();
  c.arc(sx, sy, Math.min(w, h) * 0.24, 0, 7);
  c.lineWidth = 2 + 6 * sky[3];
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  for (let i = SLABS - 1; i >= 0; i--) {
    const [half, tall, voice] = size.slice(i * 4, i * 4 + 3);
    if (!half || slab[i * 4 + 2] > -1.5) continue;
    const [x, y, z] = slab.slice(i * 4, i * 4 + 3),
      [px, py] = at([x, y - tall, z]),
      [, top] = at([x, y + tall, z]);
    const hit = Math.max(...keys.slice(voice * KEYS, voice * KEYS + KEYS));
    c.font = `900 ${(py - top) / 0.72}px "Helvetica Neue", Arial, sans-serif`;
    c.lineWidth = 1.5;
    c.globalAlpha = 0.35 + 0.65 * hit;
    c.strokeText(words[voice].name, px, py);
    c.globalAlpha = 0.9 * hit * hit;
    c.fillText(words[voice].name, px, py);
  }
  c.globalAlpha = 0.3;
  c.lineWidth = 1;
  for (let i = 1; i < 26; i++) {
    const z = -(i * 1.6 - (travel % 1.6)),
      [, y] = at([0, 0, z]);
    if (y > h) continue;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  c.globalAlpha = 1;
}

// ------------------------------------------------------------------- shaders
const shared = `
uniform vec4 slab[${SLABS}],size[${SLABS}],since[8],token[${TOKENS}],shock[4],burst[${BURSTS}],glyph[${BURSTS}],sky,path; uniform float keys[${8 * KEYS}]; uniform vec3 cam[4];
const float SHEET=${SHEET}.;
float note(float cell,vec2 q){ // q −1..1 across a cell
  vec2 c=vec2(${NOTE.x}.+mod(cell,4.)*${NOTE.w}.,floor(cell/4.)*${NOTE.h}.)+vec2(.5+.5*q.x,.5-.5*q.y)*vec2(${NOTE.w},${NOTE.h}); return texture(plate,c/SHEET).r; }
`;

export const monolith = `${shared}
const vec3 SUN=vec3(0.,.2873,-.9578); const vec2 DISC=vec2(0.,.3); const float RIM=.4;
float px;
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
vec2 word(int i,vec2 q){ vec4 s=size[i]; return texture(plate,(vec2(${WORD.w / 2}.,(s.z+.5)*${WORD.h}.)+vec2(q.x,-q.y)/s.w)/SHEET).rg; }
vec3 into(int i,vec3 p){ p-=slab[i].xyz; p.xz=rot(slab[i].w)*p.xz; return p; }
float key(int i,float n){ return keys[int(size[i].z)*${KEYS}+int(n+.5)]; }
float block(int i,vec3 q){
  vec2 w=word(i,q.xy); float sd=w.x*size[i].w-.012-.05*heave*bass,push=key(i,w.y); vec2 e=vec2(sd,max(q.z-.55-1.1*push,-q.z-.55))+.025; return min(max(e.x,e.y),0.)+length(max(e,0.))-.025; }
// How much of the sun reaches a point between the letters.
float sun(vec3 p){
  float l=1.; for(int i=0;i<${SLABS};i++){ vec4 s=size[i]; if(s.x<=0.) continue; vec3 o=into(i,p),d=SUN; d.xz=rot(slab[i].w)*d.xz; float t=-o.z/d.z; if(t<=0.) continue; vec2 q=o.xy+d.xy*t; if(abs(q.x)>s.x+.4||abs(q.y)>s.y+.4) continue; float soft=.03+t*.012; l*=smoothstep(-soft,soft,word(i,q).x*s.w); }
  return l; }
vec3 heaven(vec3 d){
  float up=max(d.y,0.); vec3 c=C*.005*exp(-up*3.)+A*.005*exp(-up*6.)*exp(-d.x*d.x*3.); if(d.z>-.05) return c;
  vec2 q=d.xy/-d.z-DISC; float r=length(q),e=RIM*(1.+.02*heave*kick)-r; c+=A*(.011*exp(-max(-e,0.)*5.)+.05*exp(-max(-e,0.)*34.))*(.6+.6*loud);
  if(e>-.01){ vec2 u=q/vec2(.27,.27*.625); float sd=20.,cell=0.; if(abs(u.x)<1.&&abs(u.y)<1.) sd=mix(note(sky.x,u),note(sky.y,u),smoothstep(0.,1.,sky.z)); float w=.27/128.;
    vec3 disc=A*(.2+.3*smoothstep(-RIM,RIM,q.y))*(.8+.35*loud+.4*sky.w); float grain=.94+.12*noise(vec3(q*260.,1.)); disc*=grain; float cut=smoothstep(-.6,.6,sd-sky.w*2.5); disc=mix(vec3(.012,.004,.004),disc,cut); disc+=mix(A,vec3(1),.6)*exp(-pow((sd-sky.w*2.5)*.55,2.))*(.03+.7*sky.w);
    // Older sound leaves as rings.
    disc*=1.-.28*smoothstep(.35,.9,hist(.06,(r/RIM)*34.))*smoothstep(.0,.3,r/RIM); c=mix(c,disc,smoothstep(-.0015,.0015,e)); }
  return c; }
vec3 fogged(vec3 c,vec3 d,float t){ float k=1.-exp(-max(t-6.,0.)*.018); vec3 m=C*.003+A*.009*exp(-pow(length(d.xy/max(-d.z,.1)-vec2(0,.1))*1.5,2.))*(.6+.6*loud); return mix(c,m,k); }
vec3 carpet(vec2 g,float t){ // the code, one line every .82 m, and its living characters
  float line_=g.y/.82,row=path.y-1.-mod(floor(line_),path.y),x=(g.x+${(CODE.cols * 0.44) / 2})/.44; if(x<.05||x>${CODE.cols}.-.05) return vec3(0); vec2 uv=vec2(${CODE.x}.+x/${CODE.cols}.*${CODE.w}.,${CODE.y}.+(row+clamp(1.-fract(line_),.05,.95))*${CODE.row}.)/SHEET;
  float a=texture(plate,uv).r,e=0.,near=0.; for(int i=0;i<${TOKENS};i++){ vec4 k=token[i]; if(abs(k.x-row)<.5){ float s=k.w*k.w; e+=s*step(k.y,x)*step(x,k.z); vec2 m=vec2(max(max(k.y-x,x-k.z),0.)*.44,(fract(line_)-.5)*.5); near+=s*exp(-dot(m,m)*3.5); } }
  float fade=exp(-t*.045); return (mix(B,A,.15)*a*(.04+.03*loud)+mix(A,vec3(1.,.9,.8),min(e,1.)*.75)*a*e*3.4+A*near*.1)*fade; }
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/${ZOOM}; vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${ZOOM}),sum=vec3(0),mul=vec3(1); float gone=0.;
  for(int pass_=0;pass_<2;pass_++){
    float ground=d.y<-.0005?o.y/-d.y:1e3,best=min(ground,140.); int hit=-1; vec3 q=vec3(0);
    for(int i=0;i<${SLABS};i++){ vec4 s=size[i]; if(s.x<=0.) continue; vec3 a=into(i,o),v=d; v.xz=rot(slab[i].w)*v.xz; vec3 m=1./v,n=m*(a-vec3(0,0,.5)),k=abs(m)*vec3(s.x+.15,s.y+.15,1.3),f=-n-k,b=-n+k; float t=max(max(f.x,f.y),max(f.z,.02)),end_=min(min(min(b.x,b.y),b.z),best); if(t>=end_) continue;
      for(int j=0;j<(pass_==0?48:30);j++){ float e=block(i,a+v*t); if(e<.002+px*t*.4){ best=t; hit=i; q=a+v*t; break; } t+=e*.85; if(t>end_) break; } }
    if(pass_==0){ // haze between the letters, lit from behind
      float reach=min(best,46.),dt_=reach/11.,s=0.; for(int i=0;i<11;i++){ vec3 a=o+d*(float(i)+.5+dither(0.))*dt_; s+=sun(a)*exp(-a.y*.09)*(.55+.9*noise(vec3(a.x*.35,a.y*.35-T*.05,(a.z-path.x)*.35))); }
      float face=pow(max(dot(d,SUN),0.),5.); s/=11.; sum+=A*s*s*reach*(.00008+.0024*face)*(.55+.7*loud+.6*kick); }
    vec3 c;
    if(hit>=0){
      float g=.035; vec3 n=normalize(vec3(block(hit,q+vec3(g,0,0))-block(hit,q-vec3(g,0,0)),block(hit,q+vec3(0,g,0))-block(hit,q-vec3(0,g,0)),block(hit,q+vec3(0,0,g))-block(hit,q-vec3(0,0,g)))+1e-6),w=n; w.xz=w.xz*rot(slab[hit].w); vec3 at=o+d*best;
      vec2 l=word(hit,q.xy); float in_=-l.x*size[hit].w,push=key(hit,l.y); int v=int(size[hit].z); vec2 last=since[v].xy; float f=pow(1.-max(dot(w,-d),0.),4.);
      vec3 r=reflect(d,w); r.xz+=dither(3.)*.05; r=normalize(r); float grain=noise(vec3(q.xy*7.,q.z*7.)),pit=noise(vec3(q.xy*46.,q.z*46.));
      c=(C*.022+B*.006)*(.6+.4*w.y)*(.7+.5*grain)*(.8+.4*pit)+heaven(vec3(r.x,abs(r.y),r.z))*(.06+.7*f)+A*max(dot(w,SUN),0.)*sun(at+w*.08)*.5;
      if(n.z>.6){ // the face: struck letters fill with light, and outlines run inwards
        float fill=smoothstep(.22,.85,push); c+=mix(A,vec3(1.,.95,.9),smoothstep(0.,.35,fill))*fill*fill*(.75+.45*smoothstep(0.,.35,in_));
        float run=exp(-pow((in_-last.x*1.3)*30.,2.))*exp(-last.x*2.4)*last.y; float lines_=smoothstep(.82,1.,cos(in_*52.-T*1.4)*.5+.5)*exp(-in_*3.2); c+=mix(A,vec3(1),.3)*(run*.9+exp(-pow((in_-.02)*70.,2.))*(.05+.8*push+.06*loud)); c+=A*lines_*.2*fill;
      } else { // the flanks carry the code upwards
        vec2 u=vec2(abs(n.y)>.6?q.x:q.y,q.z)*vec2(4.4,2.4); float row=mod(floor(u.y)+floor(q.x*1.5)*0.+17.,path.y),x=clamp(mod(u.x-T*2.2+row*9.,34.),.05,33.95); float a=texture(plate,vec2(${CODE.x}.+x/${CODE.cols}.*${CODE.w}.,${CODE.y}.+(row+clamp(fract(u.y),.05,.95))*${CODE.row}.)/SHEET).r; c+=mix(A,B,.25)*a*(.05+.9*push+.3*pow(band(fract(row*.37)),2.))*exp(-best*.03); }
      sum+=mul*fogged(c,d,best); break; }
    if(ground>139.){ sum+=mul*heaven(d); break; }
    vec3 at=o+d*ground; vec2 g=vec2(at.x,path.x-at.z); vec2 slope=vec2(noise(vec3(g*2.1,1.)),noise(vec3(g*2.1,5.)))-.5; slope*=.012; float ring=0.;
    for(int i=0;i<4;i++){ vec4 k=shock[i]; if(k.z>4.) continue; vec2 u=g-k.xy; float l=length(u),x=l-k.z*11.,e=k.w*exp(-x*x*1.6)*exp(-k.z*1.3); slope+=u/max(l,.1)*cos(x*3.)*e*.05; ring+=e; }
    float rough=.5+.5*noise(vec3(g*.6,3.)); slope+=vec2(dither(1.),dither(2.))*.035*rough; vec3 n=normalize(vec3(slope.x,1.,slope.y)); float f=.12+.88*pow(1.-max(-d.y,0.),4.5);
    c=C*.004+A*sun(at+vec3(0,.02,0))*.02*(.7+.5*noise(vec3(g*3.,2.)))+A*ring*.09; if(pass_==0) c+=carpet(g+slope*2.,ground);
    float k=1.-exp(-max(ground-6.,0.)*.018); sum+=mul*fogged(c,d,ground); if(pass_==1) break; mul=vec3(f*.85*(1.-k)); o=at+vec3(0,.004,0); d=reflect(d,n); d.y=abs(d.y)+.001; }
  return sum;
}`;

/** Notes as letters of sparks, the dust a heavy word throws up, and embers. */
export const sparks = `${shared}
void shape(float i){
  vec3 h=h3(i),g=h3(i+8e5),p; aperture=0.; S=1.4; K=vec3(0); P=vec3(0,0,9.);
  if(i<60000.){
    int n=int(mod(i,${BURSTS}.)); vec4 b=burst[n]; float t=b.w; if(t>3.2) return; vec2 q=h.xy*2.-1.; q.x*=.75; float sd=note(glyph[n].x,q); if(sd>.5) return; float free=smoothstep(.12,2.6,t+(h.z-.5)*.5);
    p=vec3(b.x+q.x*1.15,b.y+q.y*.72,-(b.z-path.x)); vec3 way=vec3(noise(vec3(p.xy*1.4,T*.3))-.5,noise(vec3(p.yx*1.4+7.,T*.3))-.3,g.x-.5); p+=way*free*free*3.4+(g-.5)*free*.5; p.z+=(g.y-.5)*.12;
    K=mix(mix(vec3(1.,.95,.9),A,smoothstep(0.,.5,t)),A,.2)*(.10+.5*exp(-t*7.)+.12*smoothstep(-3.,0.,sd))*exp(-t*1.25)*glyph[n].y; S=1.5+1.2*g.z*g.z;
  } else if(i<84000.){
    vec4 k=shock[int(mod(i,4.))]; float t=k.z; if(t>3.) return; float a=h.x*TAU,r=(1.-exp(-t*(1.2+1.8*h.y)))*(3.+7.*h.y); p=vec3(k.x+cos(a)*r+(g.x-.5)*7.*step(.4,h.z),.03+(.15+1.5*g.y*g.y*h.z)*(1.-exp(-t*2.))*exp(-t*.5),path.x-k.y+sin(a)*r*.7); K=mix(A,B,.3)*.055*k.w*exp(-t*1.5)*smoothstep(0.,.06,t); S=1.8+3.*g.z*g.z;
  } else {
    p=(h-vec3(.5,0.,1.))*vec3(20.,8.,34.); p.y=mod(p.y+T*(.08+.22*g.x),8.); p.z=-mod(-p.z-path.x,34.)+1.; p.x+=.5*sin(T*.3+g.y*40.); K=mix(A,vec3(1.,.8,.6),g.z*.4)*(.02+.4*pow(g.x,7.))*(.6+.4*sin(T*2.+g.y*70.))*(.4+1.3*air); S=1.1+2.*pow(g.y,8.); }
  vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.4) return;
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${ZOOM}/z,0.); S*=clamp(8./z,.6,4.); K*=smoothstep(.4,1.5,z)*exp(-z*.025);
}`;
