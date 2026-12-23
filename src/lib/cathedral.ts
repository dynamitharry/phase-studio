import { score } from "./score";
import { add, chance, clamp, follow, look, parts, project, smooth, type Rig, type V } from "./rig";
// Cathedral: a flooded nave where the music lives. Tracks light their own
// windows pane by pane, the rose remembers the last seconds of sound, and
// notes leave the water as birds. In time the vaults let the stars in.
const ZOOM = 1.45,
  BAY = 6,
  FLOCK = 18;
const choir = new Float32Array(32), // per track: light, pitch, held, seed
  birds = new Float32Array(FLOCK * 4).fill(99), // age, x, z, strength
  voice = new Float32Array(FLOCK), // pitch of each bird
  place = new Float32Array(4), // travel, distance to the rose, open vault, tracks
  wave = new Float32Array(16).fill(99), // ripples: x, z, age, strength
  cam = new Float32Array(12);
let travel = 0,
  since = 0,
  next = 0,
  drop = 0,
  count = 0;

function live(dt: number, flow: number, swell: number, w: number, h: number) {
  travel += dt * (score.playing ? 0.55 + 0.75 * swell : 0.12);
  since += dt;
  for (let i = 0; i < FLOCK; i++) birds[i * 4] += dt;
  for (let i = 0; i < 4; i++) wave[i * 4 + 2] += dt;
  const ripple = (x: number, z: number, power: number) => {
    wave.set([x, z, 0, power], drop * 4);
    drop = (drop + 1) % 4;
  };
  follow(dt, (p, k) => {
    const i = parts.indexOf(p),
      low = Math.min(...p.pitch),
      high = Math.max(...p.pitch);
    const pitch = high > low ? (p.pitch[k] - low) / (high - low) : chance(k + i * 7);
    if (i < 8) choir[i * 4 + 1] = 0.12 + 0.72 * pitch;
    count++;
    if (!i) ripple((chance(count) - 0.5) * 3, travel + 5 + 6 * chance(count + 3), p.hit);
    if (i && since > 0.5) {
      since = 0;
      const x = (chance(count + 1) - 0.5) * 5,
        z = travel + 3.5 + 9 * chance(count + 2);
      birds.set([0, x, z, p.hit], next * 4);
      voice[next] = pitch;
      next = (next + 1) % FLOCK;
      ripple(x, z, p.hit * 0.6);
    }
  });
  parts.slice(0, 8).forEach((p, i) => {
    choir[i * 4] = p.hit;
    choir[i * 4 + 2] += ((p.held ? 1 : 0) - choir[i * 4 + 2]) * (1 - Math.exp(-dt * 7));
  });
  const open = smooth(-0.15, 0.85, Math.sin(flow * 0.036 - 1.1));
  place.set([travel, 25 + 8 * Math.sin(flow * 0.027 + 2.4), open, Math.max(1, Math.min(8, parts.length))]);
  // A boat's view: low over the water, the gaze wandering up into the vault.
  const yaw = 0.3 * Math.sin(flow * 0.051) + 0.12 * Math.sin(flow * 0.117 + 1),
    rise = 0.17 + 0.17 * Math.sin(flow * 0.043 - 0.9) + 0.12 * open;
  const eye: V = [0.9 * Math.sin(flow * 0.039), 2.3 + 0.9 * Math.sin(flow * 0.033 + 0.6) + 0.04 * Math.sin(flow * 0.7), 0];
  look(cam, eye, add(eye, [-Math.sin(yaw), rise, Math.cos(yaw)]));
}

export const rig: Rig = {
  live,
  uniforms: () => [
    ["choir", 4, choir],
    ["birds", 4, birds],
    ["voice", 1, voice],
    ["place", 4, place],
    ["wave", 4, wave],
    ["cam", 3, cam],
  ],
  label: () => {},
};

let clock = 0;
/** Line drawing for browsers without WebGL 2. */
export function outline(c: CanvasRenderingContext2D, w: number, h: number, time: number, bands: Float32Array) {
  const dt = clamp(time - clock, 0, 0.07);
  clock = time;
  live(dt, time * 0.8, 0.3, w, h);
  const path = (points: V[]) => {
    c.beginPath();
    for (const p of points) if (p[2] > 0.6) c.lineTo(...(project(p, cam, ZOOM, w, h) as [number, number]));
    c.stroke();
  };
  for (let i = 9; i >= 0; i--) {
    const z = (i + 1) * BAY - (travel % BAY),
      n = Math.floor(travel / BAY) + i,
      lit = choir[(n % place[3]) * 4] ?? 0;
    for (const flip of [1, -1]) {
      c.globalAlpha = (flip > 0 ? 0.9 : 0.25) * Math.exp(-z * 0.03) * (0.4 + 0.6 * lit);
      c.lineWidth = 1 + 2 * lit;
      const arch: V[] = [];
      for (let k = 0; k <= 40; k++) {
        const x = (k / 20 - 1) * 4;
        arch.push([x, flip * (9 + Math.sqrt(Math.max(0, 36 - (Math.abs(x) + 2) ** 2))), z]);
      }
      path([[-4, 0, z], ...arch, [4, 0, z]]);
    }
  }
  const [x, y] = project([0, 7.8, place[1]], cam, ZOOM, w, h),
    r = (Math.min(w, h) * ZOOM * 1.75) / place[1];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2,
      v = bands[Math.abs(24 - i) * 6] ?? 0;
    c.globalAlpha = 0.3 + 0.7 * v;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25);
    c.lineTo(x + Math.cos(a) * r * (0.35 + 0.65 * v), y + Math.sin(a) * r * (0.35 + 0.65 * v));
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Stone, glass and water. x across the nave, y up, z towards the rose. */
export const cathedral = `
uniform vec4 choir[8],wave[4],place; uniform vec3 cam[4];
float px; int kind=0; const vec3 SUN=vec3(.633,.748,.2);
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
float arch(vec2 p,float w,float spring,float R){ p.x=abs(p.x); return p.y<spring?p.x-w:length(vec2(p.x+R-w,p.y-spring))-R; }
void take(inout float d,float e,int k){ if(e<d){ d=e; kind=k; } }
float ball(vec2 p){ return length(p); }
float nave(vec3 p){
  float d=60.,x=abs(p.x),z=p.z+place.x,b=mod(z,6.)-3.,c=mod(z+3.,6.)-3.,y=p.y; kind=0;
  // Vault: two crossing pointed tunnels, their creases drawn as ribs.
  float v1=arch(vec2(x,y),4.,9.,6.),v2=arch(vec2(b,y),3.,9.,6.84),v=min(v1,v2);
  if(y<=7.) d=min(d,7.12-y); else {
    float web=abs(v)-.05; if(place.z>.01) web=max(web,(place.z*1.25-.12-noise(vec3(p.x*.55,z*.55,y*.3))-.18*noise(vec3(p.x*2.6,z*2.6,y)))*.6); take(d,web*.8,1);
    if(y<=8.7) d=min(d,8.82-y); else { take(d,(length(vec2(v1,c))-.13)*.8,2); take(d,(length(vec2(v,(v1-v2)*.55))-.085)*.7,2); take(d,(length(vec2(v,x))-.07)*.8,2); }
  }
  if(x<=2.8) d=min(d,2.92-x); else {
    float low=arch(vec2(b,y),2.3,3.5,3.7),high=max(arch(vec2(b,y),1.5,10.,2.3),8.75-y),wall=abs(x-4.35)-.3;
    float s=max(wall,-min(low,high)); s=max(s,-max(arch(vec2(mod(z,1.)-.5,y),.33,7.75,.5),max(7.45-y,x-4.35))); s=min(s,length(max(vec2(abs(x-4.05)-.09,min(abs(y-7.3),abs(y-8.55))-.06),0.))-.02);
    float mould=length(vec2(max(abs(x-4.08)-.02,0.),low-.1))-.07; s=min(s,max(mould,.35-y)); take(d,s,1);
    vec2 q=vec2(x-4.15,c); float a=atan(q.y,q.x),r=length(q),flare=.13*smoothstep(.75,.3,y)+.12*smoothstep(.28,.0,abs(y-3.55))+.1*smoothstep(.25,0.,abs(y-8.8));
    float k=mod(a+PI/8.,PI/4.)-PI/8.; float col=min(r-.36-flare,length(vec2(r*cos(k)-.42-flare,r*sin(k)))-.1); take(d,col*.9,1);
    float bars=min(abs(b)-.035,min(abs(length(vec2(b,y-11.05))-.5)-.03,abs(length(vec2(abs(b)-.75,y-10.))-.72)-.03)); take(d,max(max(abs(x-4.3)-.08,high),bars),1);
    take(d,max(abs(x-4.36)-.02,high),3);
    take(d,max(4.6-x,abs(y-7.9)-.3),1); take(d,8.3-x,4); if(x>4.6) take(d,(abs(c)-.22)+.0*x+max(0.,7.6-x),1);
  }
  return d;
}
vec3 jewel(float h){ vec3 c=h<.26?C:h<.36?mix(C,A,.45):h<.76?B:h<.88?A:mix(B,A,.4)*vec3(.5,1.25,.6); return c*c*1.25+c*.12; }
// One lancet of coloured glass: u −1..1, v 0..1. Each track owns every n-th bay.
vec3 glass(vec2 uv,float bay,float soft){
  float t=mod(bay,place.w); vec4 s=choir[int(t)]; vec2 g=vec2(uv.x*2.6,uv.y*8.); vec2 e=vec2(g.x+g.y,g.x-g.y); vec2 cell=floor(e),f=abs(fract(e)-.5); float h=hash(vec3(cell,bay));
  float ring=length(vec2(uv.x,(fract(uv.y*2.6)-.5)*1.6)),in_=step(ring,.62); if(in_>.5){ float a=atan((fract(uv.y*2.6)-.5)*1.6,uv.x); h=hash(vec3(floor(a/TAU*8.),floor(ring*4.),bay+floor(uv.y*2.6)*3.)); }
  float lead=mix(smoothstep(.5,.43,max(f.x,f.y))*mix(1.,smoothstep(.0,.06,abs(ring-.62))*smoothstep(0.,.05,abs(ring-.31)),1.),.85,soft);
  float near=exp(-pow((uv.y-s.y)*3.4,2.)); return mix(jewel(h),jewel(h1(bay*3.+2.)),.22)*lead*(.4+.8*h1(h*91.))*(.3+.25*loud+1.3*s.z*near+2.6*s.x*near+.45*s.x);
}
// Light that reaches a point through the southern clerestory.
vec3 stain(vec3 p,float soft){
  float s=(4.36-p.x)/SUN.x; if(s<0.) return vec3(0); vec3 q=p+SUN*s; float z=q.z+place.x,b=mod(z,6.)-3.; float a=max(arch(vec2(b,q.y),1.5,10.,2.3),8.75-q.y);
  float edge=smoothstep(.12+soft*.1,-.1,a); if(edge<=0.) return vec3(0); return glass(vec2(b/1.5,(q.y-8.75)/3.6),floor(z/6.),soft)*edge; }
// The rose: angle is pitch, radius is time. Sound is born in the middle.
vec3 rose(vec2 p){
  float r=length(p),a=atan(p.x,p.y); if(r>1.) return vec3(0); float u=abs(a)/PI,val=hist(.03+.9*u,r*30.); val*=val;
  float n=r<.56?12.:24.,k=(fract(a/TAU*n)-.5)*TAU/n*r,line_=.012; float t=1e3;
  if(r<.17){ t=abs(r-.1)-.006; } else if(r<.56){ float w=.06+.045*smoothstep(.2,.45,r); t=min(abs(r-.17),w-abs(k)); if(r>.44) t=min(t,w*1.05-length(vec2(k,r-.44))); } else { float c_=length(vec2(k,r-.76)); t=min(abs(r-.58),abs(c_-.093)-.004); if(c_>.1) t=min(t,.5*abs(c_-.1)); if(r>.9) t=min(t,.985-r); }
  float lit=smoothstep(.0,line_,t-.006); vec3 c=r<.17?mix(A,vec3(1),.4):r<.56?mix(B,C,step(.5,fract(a/TAU*6.+.25))*.85):mix(A,B,step(.5,fract(a/TAU*12.)));
  if(r>.3&&r<.36) c=A; c=c*c*1.2+c*.06; return c*lit*(.09+.1*loud+1.9*val*val+.35*kick*exp(-r*5.)); }
vec3 heaven(vec3 d){ vec2 q=d.xz/(abs(d.y)+.35); float n=fbm(vec3(q*1.3,2.+T*.01)),m=fbm(vec3(q*2.7+n,6.)); return mix(C*.3+B*.4,A,n*n)*pow(m*1.5,3.)*.16+B*.012+vec3(.9,.95,1.)*(stars(q,22.)+.7*stars(q+3.,41.)+.5*stars(q+8.,70.))*1.4; }
vec3 endwall(vec3 q){ // apse seen at the far end
  vec2 p=(q.xy-vec2(0,7.9))/3.3; float r=length(p); vec3 c=rose(p); float rim=smoothstep(.05,.0,abs(r-1.05))+.6*smoothstep(.03,0.,abs(r-1.14)); c+=vec3(.03,.027,.024)*(.3+rim)*(1.+4.*exp(-abs(r-1.)*3.)*loud);
  float u=mod(q.x+.0,1.7)-.85,a=arch(vec2(u,q.y),.55,2.5,.95); if(abs(q.x)<2.55&&q.y>.7) c+=glass(vec2(u/.55,(q.y-.7)/2.7),floor(q.x/1.7)+31.,0.)*smoothstep(.02,-.04,a)*.8; float x=abs(q.x),top=3.1+2.6*smoothstep(2.5,3.9,x); if(x>2.6&&x<3.95&&q.y>.9&&q.y<top){ float k=floor((x-2.6)/.15),e=(x-2.6)/.15-k-.5,v=band((k+.5)/9.),fill=smoothstep(.12,-.12,(q.y-.9)/(top-.9)-v); float tube=sqrt(max(1.-e*e*4.6,0.)); c+=(A*.05+mix(A,vec3(1),.15)*fill*(.12+.7*v*v))*tube*step(.03,abs(q.y-1.7)); }
  return c; }
vec3 stone(vec3 p,vec3 d,float t,int k,bool cheap){
  float z=p.z+place.x; vec3 n=vec3(0); for(int i=min(int(time),0);i<4;i++){ vec3 e=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=e*nave(p+e*(.004+t*.0006)); } n=normalize(n);
  float ao=clamp(nave(p+n*.35)/.35,0.,1.)*.55+.45; if(!cheap) ao*=clamp(nave(p+n*1.1)/1.1,0.,1.)*.55+.45;
  float course=smoothstep(.0,.035,abs(fract(p.y*1.35)-.5)*.74-.01)*.25+.75,grain=.75+.35*noise(vec3(p.xy*3.,z*3.))+.12*noise(vec3(p.xy,z)*17.); vec3 base=vec3(.52,.48,.43)*grain*(k==1?course:1.);
  float far=max(place.y-p.z,.5); vec3 glow_=mix(A,B,.35)*(.35+loud+1.3*kick)*2.6/(6.+far*far*.05)*max(dot(n,normalize(vec3(-p.x,7.9-p.y,far)))*.75+.25,0.);
  vec3 c=(B*.05+vec3(.012))*(n.y*.35+.75)*(.7+.6*loud)+glow_*.3+stain(p+n*.03,.15)*max(dot(n,SUN),0.)*1.5;
  c+=A*.2*exp(-p.y*.42)*(.55+.45*noise(vec3(z*.7,T*2.,p.x)))*(.6+.8*air); // candles
  c+=mix(B,vec3(1),.3)*.07*place.z*clamp(n.y+.5,0.,1.); c*=base*ao;
  if(k==2){ float run=smoothstep(.72,1.,hist(.05,max(p.z,0.)*.9)); c+=A*(.01+.3*run)*(.3+.7*max(dot(n,-d),0.))*ao*exp(-p.z*.025); }
  return c;
}
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/${ZOOM}; vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${ZOOM}),w=o,r=d,sum=vec3(0),mul=vec3(1); float first=0.;
  for(int pass_=0;pass_<2;pass_++){
    float t=.05,end_=r.z>.001?(place.y-w.z)/r.z:1e3,water=r.y<0.?w.y/-r.y:1e3,stop=min(min(end_,water),75.); bool hit=false; int k=0;
    for(int i=0;i<(pass_==0?96:54);i++){ float e=nave(w+r*t); if(e<.002+px*t*.5){ hit=true; k=kind; break; } t+=e; if(t>stop) break; }
    vec3 c; bool wet=false; if(!hit) t=min(t,stop); vec3 q=w+r*t; float z=q.z+place.x;
    if(hit){
      float b=mod(z,6.)-3.; if(k==3) c=glass(vec2(b/1.5,(q.y-8.75)/3.6),floor(z/6.)+(q.x<0.?2.:0.),0.)*1.35;
      else if(k==4){ float a=max(arch(vec2(b,q.y),1.35,4.,2.1),1.3-q.y); c=a<0.?glass(vec2(b/1.35,(q.y-1.3)/4.6),floor(z/6.)+(q.x<0.?4.:1.),0.)*1.2*smoothstep(.0,.05,-a)*smoothstep(.03,.06,abs(b)):vec3(.004); }
      else c=stone(q,r,t,k,pass_==1); }
    else if(stop==water) wet=true; else if(stop==end_) c=q.y<14.7&&abs(q.x)<4.2?endwall(q):q.y>9.?heaven(r):vec3(.006); else c=q.y>9.?heaven(r):vec3(0);
    if(pass_==0){ // coloured shafts: sample the sunlit air along the first ray
      first=t; float reach=min(t,34.),dt_=reach/14.; vec3 s=vec3(0); for(int i=0;i<14;i++){ vec3 a=o+d*(float(i)+.5+dither(0.))*dt_; if(abs(a.x)<4.) s+=stain(a,.6)*(.65+.7*noise(vec3(a.xy*.7,a.z*.7+place.x*.7-T*.2))); } sum+=s*dt_*.025*(.7+.6*swell); }
    float haze=1.-exp(-t*.017); vec3 mist=mix(B*.02+C*.006,mix(A,B,.3)*.045*(.4+loud),exp(-length(vec2(r.x-(0.-w.x)/place.y,r.y-(7.9-w.y)/place.y))*3.2));
    if(!wet){ sum+=mul*mix(c,mist,haze*(k==3?.3:1.)*(hit||stop!=end_?1.:.35)); break; }
    if(pass_==1){ break; }
    sum+=mist*haze*.6; vec2 g=vec2(q.x,z),slope=vec2(noise(vec3(g*1.1,T*.3))-.5,noise(vec3(g.yx*1.1+7.,T*.3))-.5)*.022;
    for(int i=0;i<4;i++){ vec4 v=wave[i]; vec2 u=g-v.xy; float l=length(u),x=l-v.z*1.5,e=v.w*exp(-x*x*9.)*exp(-v.z*.8)/(1.+l*.35); slope+=u/max(l,.01)*cos(x*17.)*e*.12; }
    slope*=1./(1.+t*.09); vec3 n=normalize(vec3(-slope.x,1.,-slope.y)); float f=.38+.62*pow(1.-max(dot(n,-d),0.),4.); sum+=stain(q,.3)*.05*(1.-f); mul=vec3(.93,.96,1.)*f*exp(-t*.004); w=q+vec3(0,.01,0); r=reflect(d,n); r.y=abs(r.y); 
  }
  vec3 eye=normalize(vec3(0,7.9,place.y)-o); float e=max(dot(d,eye),0.); sum+=mix(A,B,.35)*(pow(e,90.)*.03+pow(e,14.)*.01)*(.4+loud+1.2*kick);
  return sum;
}`;

/** Birds with their reflections, floating candles and dust in the light. */
export const flock = `
uniform vec4 birds[${FLOCK}],place; uniform float voice[${FLOCK}]; uniform vec3 cam[4];
vec3 path(vec4 b,float s,float t){ float up=1.-exp(-t*.3); return vec3(clamp(b.y*(1.-.5*up)+sin(t*.8+s*TAU)*1.5*up,-3.1,3.1),.05+(7.2+4.*s)*up*up*(1.+.0*t)+.25*sin(t*1.7+s*9.)*up,b.z-place.x+t*(.9+.6*s)+cos(t*.8+s*TAU)*1.1*up); }
void shape(float i){
  vec3 h=h3(i),g=h3(i+9e5),p; aperture=0.; S=1.; K=vec3(0); P=vec3(0,0,9.); float mirror=1.;
  if(i<36000.){
    if(i>=26000.) mirror=-1.; float n=mod(i,${FLOCK}.); int k=int(n); vec4 b=birds[k]; float t=b.x; if(t>9.) return; t=max(t-g.z*.024,0.); float s=h1(floor(b.y*977.)+n*7.),life=smoothstep(0.,.5,t)*smoothstep(9.,6.,t); vec3 tone=mix(mix(A,vec3(1.,.85,.6),.35),mix(B,vec3(1),.45),voice[k]*.8);
    if(h.x<.8){
      vec3 at=path(b,s,t),fwd=normalize(path(b,s,t+.08)-at),side=normalize(cross(vec3(0,1,0),fwd)+vec3(1e-4,0,0)),up=cross(fwd,side); float size=.6+.28*s,beat=t*(4.6-1.4*s)+s*20.,glide=.55+.45*sin(t*.9+s*5.);
      float u,back,lift,l; if(h.y<.8){ u=(h.z*2.-1.); float m=abs(u); l=sign(u)*pow(m,.85); float flap=sin(beat-m*1.1)*glide; back=-.07*m-.34*m*m+(g.x-.75)*.36*(1.-m*.8); lift=m*(.12+.62*flap)+.05*m*m; K=tone*(.4+1.2*pow(m,3.)+.6*step(.9,g.x)); }
      else { u=h.z; l=(g.x-.5)*.1*(1.-u)+(g.x-.5)*.3*smoothstep(.72,1.,u); back=.3-u*.75; lift=(g.y-.5)*.07; K=tone*.8; }
      p=at+(side*l+fwd*back+up*lift)*size; K*=.12*life*(.6+.6*b.w); S=2.1;
    } else { float lag=g.x*g.x*2.6; if(t<lag) return; p=path(b,s,t-lag)+(g-.5)*.22*(1.+lag)-vec3(0,lag*lag*.28,0); if(p.y<0.) return; K=tone*.12*life*exp(-lag*1.3)*(.4+.6*sin(time*9.+i)); S=1.15; }
    p.y*=mirror; if(mirror<0.) K*=.4;
  } else if(i<46000.){ // candles adrift beside the columns
    float n=floor((i-36000.)/50.),z=mod(h1(n+5.)*66.-place.x+.0*n,66.)-2.; vec3 q=h3(n+77.); bool under=mod(i,50.)>=30.; float x=(q.x<.5?-1.:1.)*(2.3+1.25*q.y)+.08*sin(T*.4+n),y=.12+.07*q.z,f=.75+.25*sin(time*(7.+5.*q.z)+n*3.)*noise(vec3(time*3.,n,1.)); float u=h.x; p=vec3(x+(h.y-.5)*.035*(1.-u),y+u*.13*f,z+(h.z-.5)*.035*(1.-u)+g.z*.02); if(under) p.y=-p.y;
    K=mix(vec3(1.,.42,.1),vec3(1.,.85,.5),1.-u)*(under?.12:.3)*f*(.5+.8*air+.5*kick); S=2.3;
  } else if(i<64000.){ // Leviathan, passing over the open vault
    if(place.z<.02) return; float s=T*.036-1.1,cross_=sin(s*.5+.4),k=i-46000.; float x,shine; vec3 q; float a=h.y*TAU;
    if(k<11500.){ float u=pow(h.x,.92); x=3.2-6.3*u; float r=.72*pow(sin(PI*pow(u,.58)*.985),.7)*(1.-.3*u)+.025; q=vec3(x,sin(a)*r*1.05-.3*sin(PI*pow(u,.7)),cos(a)*r); shine=.35+.9*pow(abs(cos(a)),6.)+1.4*hist(.1+.7*u,u*20.); }
    else if(k<15000.){ float v=h.x*2.-1.,u=abs(v),chord=(.05+.5*pow(1.-u,.7)); x=-3.02-.55*u*u-.18*u-chord*(g.x-.35); q=vec3(x,(g.y-.5)*.03,v*1.12); shine=.5+1.2*pow(abs(g.x*2.-1.),5.); }
    else { float e=g.z<.5?-1.:1.,u=pow(h.x,.8); x=.95-.62*u-.12*u*u+(h.y*2.-1.)*(.03+.24*sin(PI*pow(u,.75)*.86+.35)); q=vec3(x,-.32-(.25+.2*sin(T*.35))*u*1.42,e*(.4+1.35*u)); shine=.5+pow(abs(h.y*2.-1.),6.); }
    float tail=pow(clamp((.9-x)/3.9,0.,1.),1.6); q.y+=(.05+.45*tail)*sin(T*.9+x*1.15); q*=1.35;
    float yaw=.45+.3*sin(T*.05); q.xz=rot(yaw)*q.xz; p=q+vec3(4.*cross_,17.+.6*sin(T*.21),14.+2.*sin(T*.043)); float over=cam[0].x+(p.x-cam[0].x)*(12.-cam[0].y)/(p.y-cam[0].y); K=mix(B,vec3(1),.45)*shine*.2*smoothstep(3.9,3.1,abs(over))*place.z*place.z*(.6+.6*swell); S=1.25;
  } else { p=vec3((h.x-.5)*7.6,h.y*11.,mod(h.z*30.-place.x*1.+T*.05,30.)); p.xy+=.25*sin(T*.2+g.xy*30.); float s=(4.36-p.x)/${(0.633).toFixed(3)},y=p.y+.748*s,z=mod(p.z+.2*s+place.x,6.)-3.; float in_=smoothstep(1.6,1.2,abs(z))*smoothstep(8.6,9.,y)*smoothstep(12.6,11.6,y); K=mix(A,vec3(1),.5)*(.006+.13*in_)*pow(g.x,3.)*(.5+swell); S=1.05+1.4*pow(g.y,8.); }
  vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.5) return;
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${ZOOM}/z,0.); S*=clamp(5./z,.55,3.6); K*=smoothstep(.5,1.6,z)*exp(-z*(i>=46000.&&i<64000.?.0:.03));
}`;
