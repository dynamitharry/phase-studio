import type { Rig } from "./rig";
import { BONES, LAMP, WAVES, ZOOM } from "./dancer";
import { common } from "./scenes";
import { silk } from "./silk";
// Cloth, cut to measure and moved entirely on the graphics card. The costume is
// three tubes of silk: a veiled gown and two long sleeves. Their points live in
// textures. Each step lets wind and weight move them, then pulls threads back
// to length, coarse ones first, and pushes them out of the body. The result is
// drawn as a mesh from the lamp, for the shadows, and then from the eye.
const AROUND = 192, // threads around the gown; each sleeve has half as many
  GOWN = 166, // threads from the crown to the hem
  SLEEVE = 172, // threads from the shoulder to the end of a sleeve
  HIGH = GOWN + SLEEVE,
  CELL = 0.0135, // metres between them
  HANDS = 0.7, // how far down the sleeve the fingertips are
  NEAR = 1.5,
  FAR = 16;
const SHADE = 1536;
const f = (n: number) => n.toFixed(5);
/** Measurements as distance along the cloth and width around it. */
const measure = (cuts: [number, number][]) =>
  cuts.slice(1).reduceRight((rest, [s, w], i) => {
    const [t, v] = cuts[i];
    return `s<${f(s)}?mix(${f(v)},${f(w)},smoothstep(${f(t)},${f(s)},s)):${rest}`;
  }, f(cuts[cuts.length - 1][1]));
const gown = measure([[0, 0.03], [0.05, 0.34], [0.12, 0.6], [0.2, 0.67], [0.28, 0.54], [0.35, 0.44], [0.4, 0.5], [0.5, 1.12], [0.62, 1.04], [0.78, 0.71], [0.97, 1.12]]);
const sleeve = measure([[0, 0.4], [0.3, 0.33], [0.55, 0.32], [0.7, 0.5], [2.3, 2.3]]);

const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const int AROUND=${AROUND},GOWN=${GOWN},HIGH=${HIGH}; const float CELL=${f(CELL)},HANDS=${f(HANDS)},TAU=6.2831853;
uniform sampler2D now,was,going,facing; uniform float time,h;
// Piece: 0 gown, 1 left sleeve, 2 right sleeve.
int piece(ivec2 i){ return i.y<GOWN?0:i.x<AROUND/2?1:2; }
float along_(ivec2 i){ return float(i.y<GOWN?i.y:i.y-GOWN)*CELL; }
float turn(ivec2 i){ return i.y<GOWN?float(i.x)/float(AROUND):float(i.x%(AROUND/2))/float(AROUND/2); }
float wide(int k,float s){ return k==0?(${gown})+max(s-.97,0.)*5.:(${sleeve}); }
// Neighbours wrap around a tube but never leave it. y is -1 beyond an edge.
ivec2 step_(ivec2 i,ivec2 d){ ivec2 j=i+d; if(i.y<GOWN){ j.x=(j.x+AROUND)%AROUND; if(j.y>=GOWN) j.y=-1; } else { int m=AROUND/2,o=i.x<m?0:m; j.x=(j.x-o+m)%m+o; if(j.y<GOWN||j.y>=HIGH) j.y=-1; } return j; }
ivec2 near_(ivec2 i,ivec2 d){ ivec2 j=step_(i,d); return j.y<0?ivec2(j.x,i.y):j; }
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
             mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z); }
`;
const quad = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

/** The costume lying on the floor, waiting. */
const lay = `${head}out vec4 o;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); int k=piece(i); float s=along_(i),a=turn(i)*TAU; vec3 p;
  if(k==0){ float r=.1*sqrt(s)+s*.62; r*=1.+.12*sin(a*9.+s*5.)*s; p=vec3(sin(a)*r,.02+.05*noise(vec3(sin(a)*r*7.,cos(a)*r*7.,2.))+.02*sin(a*17.)*s,cos(a)*r); }
  else { float side=k==1?1.:-1.,w=wide(1,s)*.25; p=vec3(side*(.15+s*.78),.06+.03*cos(a)+.04*noise(vec3(s*9.,a,3.)),.25*sin(s*3.)*side+w*sin(a)); }
  o=vec4(p,0); }`;

/** Wind, weight and the pulse of the music. */
const drive = `${head}
uniform vec4 wind,touch,waves[${WAVES}],bones[${BONES * 2}]; uniform vec3 heart; out vec4 o;
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy); int own=piece(i); float s=along_(i); vec3 x=texelFetch(now,i,0).xyz,v=texelFetch(going,i,0).xyz,n=texelFetch(facing,i,0).xyz;
  vec3 q=x*.9-vec3(wind.x,0,wind.z)*time*.35; vec3 gust=vec3(noise(q+vec3(0,time*.4,0)),noise(q+vec3(17.,time*.3,3.)),noise(q+vec3(5.,9.,time*.4)))-.5;
  vec3 q2=x*3.1-vec3(wind.x,0,wind.z)*time*.8; gust+=.45*(vec3(noise(q2),noise(q2+31.),noise(q2+67.))-.5);
  float power=length(wind.xz); vec2 away=x.xz-heart.xz; float r=length(away);
  // When the body lets go, the air turns around where it stood.
  float free=1.-touch.w; vec3 air_=vec3(wind.x,wind.w*smoothstep(2.6,.6,x.y)*(.35+.65*smoothstep(.1,1.,r)),wind.z)+gust*vec3(1.6,.9,1.6)*(.35+power*.9+free*2.);
  air_.xz+=vec2(-away.y,away.x)/(r+.4)*free*1.5; air_.xz+=away/(r+.25)*free*1.7*smoothstep(2.,.8,x.y);
  vec3 rel=air_-v; float lee=.35+.65*smoothstep(0.,.3,x.y),loose=own==0?smoothstep(.85,1.4,s):smoothstep(.5,.9,s);
  vec3 a=vec3(0,-9.4-(own==0?5.*smoothstep(1.7,2.2,s)*(1.-free):0.),0)+n*dot(rel,n)*5.6*lee+rel*.35;
  float far=own==0?max(s-.9,0.):s;
  for(int k=0;k<${WAVES};k++){ float e=far-waves[k].y*3.2; a+=vec3(away.x,.15,away.y)/(r+.15)*waves[k].z*loose*52.*exp(-e*e*55.)*exp(-waves[k].y*1.5)*smoothstep(.02,.3,x.y); }
  a+=n*(noise(vec3(turn(i)*wide(own,s)*7.,s*8.,time*7.))-.5)*touch.x*46.*loose*smoothstep(.1,.5,x.y);
  // Close to the body it clings a little.
  int from=own==0?0:own==1?12:15,to_=own==0?12:from+3; float near=1.; vec3 to=vec3(0); for(int k=from;k<to_;k++){ vec4 A=bones[k*2],B=bones[k*2+1]; vec3 e=B.xyz-A.xyz; float t=clamp(dot(x-A.xyz,e)/max(dot(e,e),1e-6),0.,1.); vec3 g=A.xyz+e*t-x; float l=length(g),d=l-mix(A.w,B.w,t); if(d<near){ near=d; to=g/max(l,1e-4); } }
  a+=to*(own==0?9.:26.)*(1.-loose)*touch.w*smoothstep(.2,.05,near)*smoothstep(.005,.03,near);
  v+=a*h; float l=length(v); v*=min(1.,9./max(l,.001));
  o=vec4(x+v*h,0); }`;

/** Threads back to length, then out of the body. */
const pull = `${head}
uniform vec3 sides[2]; uniform vec4 bones[${BONES * 2}],anchors[6],touch,frame; uniform vec3 moves[${BONES * 2}]; uniform float stride,late,rub; out vec4 o;
void hold(inout vec3 q,vec4 a,float most,float firm){ if(a.w<.01) return; vec3 e=q-a.xyz; float l=length(e); most+=(1.-a.w)*2.5; if(l>most) q=mix(q,a.xyz+e/l*most,min(1.,a.w*1.2)*firm); }
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy); int own=piece(i),z=int(stride); float s=along_(i),a_=turn(i)*TAU; vec3 q=texelFetch(now,i,0).xyz,p0=texelFetch(was,i,0).xyz,c=vec3(0); float n=0.,columns=own==0?float(AROUND):float(AROUND/2);
  float soft_=own==0?smoothstep(.9,1.2,s):smoothstep(.6,.9,s); // folds are wide where the cloth hangs free
  float train=own==0?1.+.55*smoothstep(1.05,1.6,s)*smoothstep(.2,-1.,cos(a_)):1.;
  for(int k=0;k<8;k++){
    ivec2 d=k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):k==3?ivec2(0,-1):k==4?ivec2(1,1):k==5?ivec2(-1,-1):k==6?ivec2(1,-1):ivec2(-1,1); ivec2 j=step_(i,d*z);
    if(j.y<0) continue; if(d.x!=0&&z>16) continue;
    float round_=wide(own,(s+along_(j))*.5)/columns*stride; if(d.x!=0) round_=round_*columns/(stride*3.14159265)*sin(3.14159265*stride/columns)/max(sin(3.14159265/columns)*columns/3.14159265,.01);
    vec3 e=texelFetch(now,j,0).xyz-q; float l=max(length(e),1e-5),rest_=length(vec2(d.x!=0?round_:0.,d.y!=0?stride*CELL*train:0.)),x=l-rest_;
    // Long threads only resist being stretched. The next shortest resist folding a little.
    if(d.x!=0&&z>2){ rest_=length(vec2(wide(own,(s+along_(j))*.5)/columns*stride,d.y!=0?stride*CELL*train:0.)); x=l-rest_; if(x<0.) x*=z>8?0.:.035*soft_; } else if(z>8) x=max(x,0.); else if(z>1&&x<0.) x*=(z>2?.03:.1)*soft_;
    float w=k<4?1.:.4; c+=e/l*x*w*.5; n+=w; }
  if(n>0.) q+=c/n*1.55;
  if(own==0){ hold(q,anchors[0],s*1.02+.015,1.); if(s>.75) hold(q,anchors[1],(s-.75)*train+.2,1.);
    // Crown and waist remember which way is forward.
    float at=1.-smoothstep(0.,.05,abs(s-.79)); if(s<.03) at=1.; if(at>0.&&anchors[0].w>.3){ float b=a_+frame.w,r=s<.03?s:.115; vec3 c_=s<.03?anchors[0].xyz:frame.xyz; q=mix(q,c_+vec3(sin(b)*r,0,cos(b)*r),at*(s<.03?.6:.06)*anchors[0].w*touch.w); } }
  else { hold(q,anchors[own+1],s+.07,1.); hold(q,anchors[own+3],abs(s-HANDS)*1.02+.02+.5*wide(1,s)*abs(sin(a_*.5)),1.); }
  // A tube always goes around what it was cut for, whichever way it was put on.
  if(anchors[0].w>.05&&(own==0?s<.97:s<HANDS)){
    vec3 A,B,dir; float t,r;
    if(own==0){ A=anchors[0].xyz; B=bones[6].xyz; t=s/.36; r=.05; if(s>.36){ A=B; B=bones[19].xyz; t=(s-.36)/.4; r=.075; } if(s>.76){ A=B; B=bones[21].xyz; t=(s-.76)/.21; r=.08; } float b=a_+frame.w; dir=vec3(sin(b),0,cos(b)); }
    else { int k=own==1?24:30; A=bones[k].xyz; B=bones[k+1].xyz; t=s/.285; if(s>.285){ A=B; B=bones[k+3].xyz; t=(s-.285)/.265; } if(s>.55){ A=B; B=bones[k+5].xyz; t=(s-.55)/.15; } r=.026; vec3 l=normalize(B-A),e=normalize(sides[own-1]-l*dot(sides[own-1],l)); dir=e*cos(a_)+cross(l,e)*sin(a_); }
    float m=dot(q-mix(A,B,t),dir); if(m<r) q+=dir*(r-m)*.6*anchors[0].w*touch.w; }
  vec3 along=vec3(0),up=vec3(0); float held=0.;
  for(int k=0;k<${BONES};k++){
    // Each piece is cut to let some limbs through.
    if(own==0&&k>11&&k<18) continue; if(own==1&&(k>14&&k<18||s<.62&&(k<12||k>14))) continue; if(own==2&&(k>11&&k<15||s<.62&&(k<15||k>17))) continue;
    vec4 A=bones[k*2],B=bones[k*2+1]; if(A.w<.004) continue; vec3 a=A.xyz-moves[k*2]*late,b=B.xyz-moves[k*2+1]*late,e=b-a; float t=clamp(dot(q-a,e)/max(dot(e,e),1e-6),0.,1.); vec3 g=q-a-e*t; float l=max(length(g),1e-5),r=mix(A.w,B.w,t)+.011;
    if(l<r){ g/=l; q+=g*(r-l); up=g; along=mix(moves[k*2],moves[k*2+1],t); held=1.; } }
  float ground=.006+.012*noise(vec3(a_*3.,s*9.,1.)); if(q.y<ground){ q.y=ground; if(held<.5){ up=vec3(0,1,0); along=vec3(0); held=1.4; } }
  if(rub>0.&&held>0.){ vec3 slip=q-p0-along*h; slip-=up*dot(slip,up); q-=slip*min(.9,rub*held*(own==0&&s<1.?1.7:1.)); }
  o=vec4(q,0); }`;

/** Speed of every point, with a little friction between neighbours. */
const settle = `${head}out vec4 o;
vec3 go(ivec2 i){ return texelFetch(now,i,0).xyz-texelFetch(was,i,0).xyz; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec3 v=go(i),m=(go(near_(i,ivec2(1,0)))+go(near_(i,ivec2(-1,0)))+go(near_(i,ivec2(0,1)))+go(near_(i,ivec2(0,-1))))*.25;
  v=mix(v,m,.3)/h; o=vec4(v*exp(-h*.35),0); }`;

/** Which way the cloth faces, and how deep in a fold it lies. */
const face = `${head}out vec4 o;
ivec2 me; vec3 at(ivec2 d){ return texelFetch(now,near_(me,d),0).xyz; }
void main(){ me=ivec2(gl_FragCoord.xy); const ivec2 x=ivec2(1,0),y=ivec2(0,1);
  vec3 a=(at(x)-at(-x))*2.+at(x+y)-at(y-x)+at(x-y)-at(-x-y),b=(at(y)-at(-y))*2.+at(y+x)-at(x-y)+at(y-x)-at(-y-x);
  vec3 n=cross(b,a); n/=max(length(n),1e-9); vec3 p=at(ivec2(0)); float fold=0.;
  for(int k=2;k<=8;k*=2) fold+=dot(at(x*k)+at(-x*k)-2.*p,n)/max(distance(at(x*k),p)+distance(at(-x*k),p),.004)+dot(at(y*k)+at(-y*k)-2.*p,n)/(2.*float(k)*CELL);
  o=vec4(n,fold); }`;

const mesh = `${head}
uniform vec3 cam[4]; uniform float zoom,flip; uniform vec2 shift,span; out vec3 P,warp; out vec2 uv; out vec4 N;
void main(){ ivec2 i=ivec2(gl_VertexID%AROUND,gl_VertexID/AROUND); P=texelFetch(now,i,0).xyz; N=texelFetch(facing,i,0); warp=texelFetch(now,near_(i,ivec2(0,1)),0).xyz-texelFetch(now,near_(i,ivec2(0,-1)),0).xyz; uv=vec2(abs(turn(i)*2.-1.),along_(i));
  vec3 v=vec3(P.x,P.y*flip,P.z)-cam[0]; float z=dot(v,cam[3]); vec2 p=vec2(dot(v,cam[1]),dot(v,cam[2]))*zoom/span;
  gl_Position=vec4(p+shift*z,z*${f((FAR + NEAR) / (FAR - NEAR))}-${f((2 * FAR * NEAR) / (FAR - NEAR))},z); }`;
const nothing = `#version 300 es
precision mediump float; void main(){}`;

const sources: Record<string, [string, string]> = {
  "silk/lay": [quad, lay],
  "silk/drive": [quad, drive],
  "silk/pull": [quad, pull],
  "silk/settle": [quad, settle],
  "silk/face": [quad, face],
  "silk/shade": [mesh, nothing],
  "silk/light": [mesh, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
${common}${silk}`],
};

type Tools<P> = {
  program: (name: string, vertex: string, fragment: string) => P | undefined;
  use: (p: P) => void;
  uniform: (name: string) => WebGLUniformLocation | null | undefined;
  sampler: (name: string, tex: WebGLTexture, unit: number) => void;
};
/** Coarse to fine: long threads carry the news of a pull across the sheet at once. */
const order = [32, 16, 8, 4, 2, 1, 8, 4, 2, 1, 2, 1, 1];

export function loom<P>(gl: WebGL2RenderingContext, tools: Tools<P>) {
  const { program, use, uniform, sampler } = tools;
  const num = (name: string, v: number) => gl.uniform1f(uniform(name) ?? null, v);
  type Page = { tex: WebGLTexture; fbo: WebGLFramebuffer };
  let state:
    | { now: Page; next: Page; was: Page; going: Page; facing: Page; shade: Page; fresh: boolean; count: number }
    | undefined;
  type Film = { w: number; h: number; many: WebGLFramebuffer; parts: WebGLRenderbuffer[]; one: Page };
  // What the eye sees, and what the polished floor sees.
  const films: (Film | undefined)[] = [];

  function page(w: number, h: number, format: number, filter: number, depth = false): Page {
    const tex = gl.createTexture()!,
      fbo = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depth) {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }
    return { tex, fbo };
  }
  function begin() {
    const grid = () => page(AROUND, HIGH, gl.RGBA32F, gl.NEAREST);
    const cells: number[] = [];
    const tube = (x0: number, y0: number, wide: number, high: number) => {
      for (let y = 0; y < high - 1; y++)
        for (let x = 0; x < wide; x++) {
          const [a, b] = [x, (x + 1) % wide].map((v) => (y0 + y) * AROUND + x0 + v),
            [c, d] = [a + AROUND, b + AROUND];
          // Alternate the diagonal, so folds have no grain.
          cells.push(...((x + y) % 2 ? [a, b, c, b, d, c] : [a, b, d, a, d, c]));
        }
    };
    tube(0, 0, AROUND, GOWN);
    tube(0, GOWN, AROUND / 2, SLEEVE);
    tube(AROUND / 2, GOWN, AROUND / 2, SLEEVE);
    const index = new Uint32Array(cells);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    return {
      now: grid(), next: grid(), was: grid(), going: grid(),
      facing: page(AROUND, HIGH, gl.RGBA16F, gl.NEAREST),
      shade: page(SHADE, SHADE, gl.DEPTH_COMPONENT24, gl.NEAREST, true),
      fresh: true,
      count: index.length,
    };
  }
  function programs() {
    const all = Object.entries(sources).map(([name, [v, s]]) => [name.slice(5), program(name, v, s)] as const);
    return all.every(([, p]) => p) ? (Object.fromEntries(all) as Record<string, P>) : undefined;
  }
  function run(p: P, into: Page) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo);
    gl.viewport(0, 0, AROUND, HIGH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Moves the cloth on by dt. */
  function weave(dt: number, rig: Rig, time: number, restart: boolean) {
    const p = programs()!;
    state ??= begin();
    const s = state;
    const values = rig.uniforms();
    const ready = (prog: P) => {
      use(prog);
      for (const [name, size, data] of values) {
        const at = uniform(name);
        if (at) gl[`uniform${size}fv`](at, data);
      }
      num("time", time);
    };
    const flip = () => ([s.now, s.next] = [s.next, s.now]);
    const normals = () => {
      use(p.face);
      sampler("now", s.now.tex, 0);
      run(p.face, s.facing);
    };
    gl.disable(gl.BLEND);
    if (restart || s.fresh) {
      s.fresh = false;
      use(p.lay);
      run(p.lay, s.now);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.going.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      normals();
    }
    if (dt <= 0) return;
    const steps = Math.max(1, Math.ceil(dt / 0.0095 - 0.05)),
      h = dt / steps;
    ready(p.pull);
    num("h", h);
    for (let i = 0; i < steps; i++) {
      ready(p.drive);
      num("h", h);
      num("time", time - (steps - 1 - i) * h);
      sampler("now", s.now.tex, 0);
      sampler("going", s.going.tex, 1);
      sampler("facing", s.facing.tex, 2);
      run(p.drive, s.next);
      // What was "now" is kept as the place each point came from.
      [s.was, s.now, s.next] = [s.now, s.next, s.was];
      use(p.pull);
      num("late", (steps - 1 - i) * h);
      sampler("was", s.was.tex, 1);
      order.forEach((stride, k) => {
        num("stride", stride);
        num("rub", k === order.length - 1 ? 0.42 : 0);
        sampler("now", s.now.tex, 0);
        run(p.pull, s.next);
        flip();
      });
      use(p.settle);
      num("h", h);
      sampler("now", s.now.tex, 0);
      sampler("was", s.was.tex, 1);
      run(p.settle, s.going);
      normals();
    }
  }

  function screen(k: number, w: number, h: number) {
    const film = films[k];
    if (film?.w === w && film.h === h) return film;
    if (film) {
      gl.deleteFramebuffer(film.many);
      gl.deleteFramebuffer(film.one.fbo);
      gl.deleteTexture(film.one.tex);
      film.parts.forEach((r) => gl.deleteRenderbuffer(r));
    }
    const samples = k ? 0 : Math.min(4, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array).slice(0, 1));
    const many = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    const parts = [
      [gl.RGBA16F, gl.COLOR_ATTACHMENT0] as const,
      [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT] as const,
    ].map(([format, to]) => {
      const r = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, r);
      return r;
    });
    return (films[k] = { w, h, many, parts, one: page(w, h, gl.RGBA16F, k ? gl.LINEAR : gl.NEAREST) });
  }

  /** Draws the lamp's view and then the eye's. `inputs` sets what every scene shares. */
  function show(w: number, h: number, jitter: [number, number], rig: Rig, inputs: () => void) {
    const p = programs()!,
      s = state!;
    const values = new Map(rig.uniforms().map(([name, , data]) => [name, data]));
    const draw = () => gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.shade.fbo);
    gl.viewport(0, 0, SHADE, SHADE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    use(p.shade);
    sampler("now", s.now.tex, 0);
    sampler("facing", s.facing.tex, 1);
    gl.uniform3fv(uniform("cam") ?? null, values.get("lamp")!);
    num("zoom", LAMP);
    num("flip", 1);
    gl.uniform2f(uniform("span") ?? null, 1, 1);
    gl.uniform2f(uniform("shift") ?? null, 0, 0);
    draw();

    const least = Math.min(w, h);
    [1, -1].forEach((flip, k) => {
      const fw = Math.max(2, w >> k),
        fh = Math.max(2, h >> k),
        film = screen(k, fw, fh);
      const view = () => {
        gl.uniform3fv(uniform("cam") ?? null, values.get("cam")!);
        num("zoom", ZOOM);
        num("flip", flip);
        gl.uniform2f(uniform("span") ?? null, w / least, h / least);
        gl.uniform2f(uniform("shift") ?? null, (-2 * jitter[0]) / w, (-2 * jitter[1]) / h);
        sampler("now", s.now.tex, 4);
        sampler("facing", s.facing.tex, 5);
      };
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
      gl.viewport(0, 0, fw, fh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // Depth first, so that each pixel of cloth is lit only once.
      gl.colorMask(false, false, false, false);
      use(p.shade);
      view();
      draw();
      gl.colorMask(true, true, true, true);
      use(p.light);
      inputs();
      view();
      sampler("dark", s.shade.tex, 6);
      draw();
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.many);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.one.fbo);
      gl.blitFramebuffer(0, 0, fw, fh, 0, 0, fw, fh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    });
  }
  /** Hands the drawn cloth and its shadow to the room. */
  function hang() {
    sampler("cloth", films[0]!.one.tex, 5);
    sampler("mirrored", films[1]!.one.tex, 7);
    sampler("dark", state!.shade.tex, 6);
  }
  return { prepare: () => !!programs(), weave, show, hang };
}
