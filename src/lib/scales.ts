import type { Rig } from "./rig";
import { chance } from "./rig";
import { darkroom, type Page, type Tools } from "./film";
import { common } from "./scenes";
import { carving, type Mesh } from "./sculpt";
import { hide, mistMaker, sky, weather } from "./storm";
import { girth, LONG, NODES, ROPE, ZOOM } from "./wyrm";
// The dragon's body. Each scale, spike and strand of hair is a small mesh that
// finds its own place along the spine on the graphics card.
const SHADE = 2048,
  MIST = 96;
const f = (n: number) => n.toFixed(4);

/** A grid over the unit square: x across from -1 to 1, y along. */
function patch(across: number, along: number): Mesh {
  const points: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) points.push((i / across) * 2 - 1, j / along, 0, 0, 0, 0, 0);
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  return { points, index };
}
type Plan = { scales: number[]; hair: number[]; tubes: number[]; heads: number[]; legs: number[] };
function plan(): Plan {
  const scales: number[] = [],
    hair: number[] = [],
    tubes: number[] = [],
    around = 17;
  let u = 0.004,
    row = 0;
  while (u < 0.985) {
    const r = Math.max(girth(u), 0.09),
      long = (r * 0.62) / LONG;
    const open = Math.PI - 0.5;
    for (let k = 0; k < around; k++) {
      const a = (((k + (row % 2 ? 0.5 : 0)) / (around - 0.5)) * 2 - 1) * open;
      scales.push(0, u, a, chance(row * 31 + k), (open / around) * 1.42, long, 0, row);
    }
    scales.push(0, u, Math.PI, chance(row), 0.66, long * 1.15, 1, row);
    u += long * 0.47;
    row++;
  }
  // Spikes along the back.
  for (let i = 0; i < 74; i++) {
    const v = 0.03 + 0.93 * (i / 74),
      r = girth(v);
    scales.push(1, v, 0, chance(i + 5), r * (0.5 + 0.22 * chance(i)) + 0.05, (r * 0.62 + 0.04) / LONG, 2, i);
  }
  // Mane, crest and the flame at the end of the tail.
  for (let i = 0; i < 2100; i++) {
    const c = chance(i * 3 + 1),
      d = chance(i * 5 + 2) * 2 - 1,
      e = chance(i * 7 + 3);
    const [v, a, long] = i < 1150 ? [0.001 + 0.085 * c * c, d * 1.75, (1.25 - 0.55 * c) * (0.65 + 0.6 * e)] : i < 1550 ? [0.08 + 0.86 * c, d * 0.16, 0.36 + 0.3 * e] : [0.945 + 0.055 * c, d * Math.PI, 0.9 + 0.9 * e];
    hair.push(3, v, a, e, long, i < 1150 ? 0.021 : i < 1550 ? 0.014 : 0.018, chance(i * 11), i < 1150 ? 1 : i < 1550 ? 0.6 : 1.2);
  }
  tubes.push(2, 0, 0, 0, 0, 0, 3, 0);
  for (const i of [0, 1]) tubes.push(5, i, 0, 0, 0, 0, 5, 0);
  const heads = [4, 0, 1, 0, 0, 0, 4, 0],
    legs = [1, 2, 3, 4].flatMap((b) => [4, b, b % 2 ? 1 : -1, b, 0, 0, 4, 0]);
  return { scales, hair, tubes, heads, legs };
}

const shape = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
${common}
layout(location=0) in vec4 v0; layout(location=1) in vec3 v1; layout(location=2) in vec4 i0; layout(location=3) in vec4 i1;
uniform vec4 spine[${NODES}],crest[${NODES}],memo[${NODES}],ropes[${ROPE * 2}],flash[3],way,mood,bones[18]; uniform vec3 cam[4]; uniform float zoom,solid; uniform vec2 shift,span;
out vec3 P,N,Along; out vec4 Q,Fog; flat out vec4 K;
${weather}
struct Place { vec3 c,t,up,side; float r,lift; vec4 glow; };
Place place(float u){
  float x=clamp(u,0.,1.)*${f(NODES - 1)}; int k=int(min(floor(x),${f(NODES - 2)})); float q=x-float(k),q2=q*q,q3=q2*q; ivec4 id=clamp(ivec4(k-1,k,k+1,k+2),0,${NODES - 1});
  vec4 w=vec4(1.-3.*q+3.*q2-q3,4.-6.*q2+3.*q3,1.+3.*q+3.*q2-3.*q3,q3)/6.,d=vec4(-1.+2.*q-q2,-4.*q+3.*q2,1.+2.*q-3.*q2,q2)*.5;
  vec4 a=spine[id.x]*w.x+spine[id.y]*w.y+spine[id.z]*w.z+spine[id.w]*w.w,b=crest[id.x]*w.x+crest[id.y]*w.y+crest[id.z]*w.z+crest[id.w]*w.w;
  Place o; o.t=normalize(spine[id.x].xyz*d.x+spine[id.y].xyz*d.y+spine[id.z].xyz*d.z+spine[id.w].xyz*d.w); o.c=a.xyz+o.t*(max(u-1.,0.)+min(u,0.))*${f(LONG)}; o.r=a.w; o.up=normalize(b.xyz-o.t*dot(b.xyz,o.t)); o.side=cross(o.t,o.up); o.lift=b.w;
  o.glow=mix(memo[id.y],memo[id.z],q); return o; }
vec3 rope(int k,float u){ float x=clamp(u,0.,1.)*${f(ROPE - 1)}; int i=int(min(floor(x),${f(ROPE - 2)})); float q=x-float(i); ivec4 id=clamp(ivec4(i-1,i,i+1,i+2),0,${ROPE - 1})+k*${ROPE}; vec3 a=ropes[id.x].xyz,b=ropes[id.y].xyz,c=ropes[id.z].xyz,d=ropes[id.w].xyz; return .5*(2.*b+(c-a)*q+(2.*a-5.*b+4.*c-d)*q*q+(3.*b-a-3.*c+d)*q*q*q); }
// Each track owns one row on either side, from the back to the belly.
float lane(vec4 g,float a){ vec4 d=(abs(vec4(abs(a)))-vec4(.45,1.05,1.65,2.25))/.33; vec4 w=exp(-d*d); return dot(g,w); }
void main(){
  int kind=int(i0.x+.5); vec3 p=vec3(0),n=vec3(0,1,0),t=vec3(1,0,0); float mat_=i1.z,seed=i0.w,glow=0.; Q=vec4(v0.xy,0.,0.); K=vec4(mat_,seed,0.,0.);
  if(kind==0){
    float y=v0.y,x=v0.x,belly=i1.z,prof=belly>.5?1.-.12*y*y:sqrt(max(1.-pow(max(y-.32,0.)/.68,2.4),0.))*mix(.82,1.,smoothstep(0.,.3,y)); float u=i0.y+y*i1.y,a=i0.z+x*i1.x*prof; Place o=place(i0.y+i1.y*.4); glow=belly>.5?dot(o.glow,vec4(.12)):lane(o.glow,i0.z);
    float flare=o.lift*(.75+.5*seed)*(belly>.5?.25:1.),ridge=belly>.5?0.:.05*exp(-x*x*14.)*sin(PI*min(y*1.1,1.)),tip=(.05+.13*y+flare*y*y*.62)*(1.-.22*x*x),h=o.r*(.96+tip+ridge),e=.03;
    Place v=place(u); vec3 out_=v.up*cos(a)+v.side*sin(a),ar=cross(v.t,out_); p=v.c+out_*(h/max(o.r,.001)*v.r);
    float dy=(.13+flare*y*1.24)*o.r/(i1.y*${f(LONG)}),dx=(-.05*28.*x*exp(-x*x*14.)*(1.-belly)-(.05+.13*y)*.44*x)/i1.x; n=normalize(out_-v.t*dy-ar*dx); t=v.t; Q=vec4(x*prof,y,x,a); K=vec4(mat_,seed,glow,flare);
  } else if(kind==1){
    float y=v0.y,x=v0.x,k=(x+1.)*.5; Place o=place(i0.y+i1.y*(k-.3)); float hh=i1.x*(1.+.35*o.lift); vec3 back=o.t; float w=1.-y; p=o.c+o.up*(o.r*.93+hh*y*(1.-.12*y))+back*((x*.5*w*w+y*y*.95)*i1.y*${f(LONG)}); n=normalize(o.side*(v0.x>0.?1.:1.)+o.up*.15); t=o.up; Q=vec4(x,y,0,0); glow=max(max(o.glow.x,o.glow.y),max(o.glow.z,o.glow.w))*.6; K=vec4(2.,seed,glow,o.lift);
  } else if(kind==2){
    float a=v0.x*PI; Place o=place(v0.y*1.001); vec3 out_=o.up*cos(a)+o.side*sin(a); p=o.c+out_*o.r*.93*smoothstep(1.003,.97,v0.y); n=out_; t=o.t; glow=lane(o.glow,a); Q=vec4(v0.xy,0,a); K=vec4(3.,0.,1.,o.lift); Q.z=glow;
  } else if(kind==3){
    float y=v0.y,long_=i1.x*(1.+.25*mood.y),ph=T*3.1+seed*TAU+i1.w*3.; vec3 q[2]; for(int j=0;j<2;j++){ float s=y+float(j)*.04,u=i0.y+s*long_*.95/${f(LONG)}; Place o=place(u); float a=i0.z+(i0.y>.94?.3:1.)*(.16*sin(ph-s*3.6)+.06*sin(ph*1.7-s*7.+seed*30.))*s; vec3 out_=o.up*cos(a)+o.side*sin(a);
      float up_=(i0.y<.09?.3:i0.y>.94?.13:.34)*long_*(1.-exp(-s*3.2))*(.55+.5*seed)+.09*long_*s*sin(ph*1.3-s*6.); q[j]=o.c+out_*(o.r*.92*max(0.,1.-max(u-1.,0.)*8.)+up_*(1.+.35*mood.y)); if(j==0){ glow=max(max(o.glow.x,o.glow.y),max(o.glow.z,o.glow.w)); n=out_; } }
    p=q[0]; t=normalize(q[1]-q[0]); vec3 eye=solid>.5?vec3(.35,.85,.42):normalize(cam[0]-p); vec3 sd=normalize(cross(t,eye)); p+=sd*v0.x*i1.y*pow(max(1.-y,0.),.6)*(.35+.65*smoothstep(0.,.12,y)); n=normalize(n*.6+sd*v0.x*.8+eye*.5); Q=vec4(v0.xy,i1.z,0.); K=vec4(6.,seed,glow,i1.w);
  } else if(kind==4){
    int b=int(i0.y+.5); vec3 q=v0.xyz; n=v1; float part=v0.w; if(b==0&&(abs(part-1.)<.1||abs(part-4.)<.1||abs(part-7.)<.1)){ float a=-mood.x*.5,cs=cos(a),sn=sin(a); vec2 o=vec2(.14,-.1); q.xy-=o; q.xy=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y); n.xy=vec2(cs*n.x-sn*n.y,sn*n.x+cs*n.y); q.xy+=o; }
    if(b==5) q*=.15+.02*mood.z; q.z*=i0.z; n.z*=i0.z; Q=vec4(v0.xyz,part); vec4 X=bones[b*3],Y=bones[b*3+1],Z=bones[b*3+2]; p=vec3(X.w,Y.w,Z.w)+X.xyz*q.x+Y.xyz*q.y+Z.xyz*q.z; n=X.xyz*n.x+Y.xyz*n.y+Z.xyz*n.z; t=X.xyz; K=vec4(b==5?9.:4.,float(b),0.,0.);
  } else { int k=int(i0.y+.5); float a=v0.x*PI; vec3 c=rope(k,v0.y),d=normalize(rope(k,v0.y+.02)-rope(k,v0.y-.02)+vec3(1e-5)),s=normalize(cross(d,vec3(.1,1,.2))),r=cross(s,d); n=s*cos(a)+r*sin(a); p=c+n*mix(.017,.003,v0.y); t=d; Q=vec4(v0.xy,0,0); K=vec4(5.,0,0,0); }
  P=p; N=n; Along=t; vec3 v=p-cam[0]; float z=dot(v,cam[3]); 
  if(solid>.5){ vec3 q=vec3(dot(p,lampX),dot(p,lampY),dot(p,lampZ)); gl_Position=vec4(q.xy/7.5,-q.z/12.,1.); Fog=vec4(0); if(kind==4&&int(i0.y+.5)==5) gl_Position=vec4(9,9,9,1); return; }
  Fog=veil(cam[0],p); vec2 o=vec2(dot(v,cam[1]),dot(v,cam[2]))*zoom/span; gl_Position=vec4(o+shift*z,z*1.00401-.24048,z);
}`;
const nothing = `#version 300 es
precision mediump float; void main(){}`;
const screenful = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`;
const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
${common}`;

export function scales<P>(gl: WebGL2RenderingContext, tools: Tools<P>) {
  const { program, use, uniform, sampler } = tools;
  const { page, screen, films } = darkroom(gl);
  const num = (name: string, v: number) => gl.uniform1f(uniform(name) ?? null, v);
  const usual = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
  type Batch = { vao: WebGLVertexArrayObject; length: number; count: number };
  const skull: Mesh = { points: [], index: [] },
    leg: Mesh = { points: [], index: [] };
  let work: Generator<undefined, void> | undefined,
    carved = false;
  let kit: { batches: Batch[]; shade: Page; mist: WebGLTexture } | undefined;
  let clouds: (Page & { w: number; h: number }) | undefined;

  function batch(mesh: Mesh, parts: number[]): Batch {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const load = (kind: number, data: BufferSource) => {
      gl.bindBuffer(kind, gl.createBuffer());
      gl.bufferData(kind, data, gl.STATIC_DRAW);
    };
    load(gl.ARRAY_BUFFER, new Float32Array(mesh.points));
    [[0, 4, 0], [1, 3, 16]].forEach(([at, size, offset]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset);
    });
    load(gl.ARRAY_BUFFER, new Float32Array(parts));
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(2 + i);
      gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(2 + i, 1);
    }
    load(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.index));
    gl.bindVertexArray(usual);
    return { vao, length: mesh.index.length, count: parts.length / 8 };
  }
  function programs() {
    const list = [
      program("wyrm/mist", screenful, head + mistMaker),
      program("wyrm/shade", shape, nothing),
      program("wyrm/light", shape, head + hide),
      program("wyrm/clouds", screenful, head + sky),
      program("wyrm/hang", screenful, `#version 300 es\nprecision highp float; uniform sampler2D dome; uniform vec2 res; out vec4 o; void main(){ vec2 u=gl_FragCoord.xy/res,e=2./res; vec3 c=texture(dome,u).rgb*4.; for(int i=0;i<4;i++){ vec2 a=vec2(i&1,i>>1)*2.-1.; c+=texture(dome,u+a*e).rgb*2.+(texture(dome,u+vec2(a.x,0)*e*1.5).rgb+texture(dome,u+vec2(0,a.y)*e*1.5).rgb)*.5; } o=vec4(c/16.,60.); }`),
    ];
    return list.every(Boolean) ? (list as P[]) : undefined;
  }
  function prepare() {
    const ready = programs();
    if (!carved) {
      work ??= carving(skull, leg);
      const until = performance.now() + 9;
      while (performance.now() < until) if (work.next().done) {
        carved = true;
        break;
      }
    }
    return !!ready && carved;
  }
  const full = () => {
    gl.bindVertexArray(usual);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  function open(mistProgram: P) {
    const p = plan(),
      globe = patch(28, 16);
    for (let i = 0; i < globe.points.length; i += 7) {
      const a = globe.points[i] * Math.PI,
        b = globe.points[i + 1] * Math.PI,
        n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      globe.points.splice(i, 7, ...n, 0, ...n);
    }
    // Clouds are carved out of a small block of noise.
    const mist = gl.createTexture()!,
      fbo = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_3D, mist);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, MIST, MIST, MIST);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    gl.disable(gl.BLEND);
    use(mistProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, MIST, MIST);
    for (let i = 0; i < MIST; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, mist, 0, i);
      num("slice", (i + 0.5) / MIST);
      full();
    }
    gl.deleteFramebuffer(fbo);
    return {
      batches: [batch(patch(6, 7), p.scales), batch(patch(2, 11), p.hair), batch(patch(18, 170), p.tubes), batch(skull, p.heads), batch(leg, p.legs), batch(globe, [4, 5, 1, 0, 0, 0, 4, 0])],
      shade: page(SHADE, SHADE, gl.DEPTH_COMPONENT24, gl.NEAREST, true),
      mist,
    };
  }
  function show(w: number, h: number, jitter: [number, number], rig: Rig, inputs: () => void) {
    const [mistP, shadeP, lightP, cloudP, hangP] = programs()!,
      k = (kit ??= open(mistP));
    const values = rig.uniforms(),
      least = Math.min(w, h);
    const ready = (p: P) => {
      use(p);
      inputs();
      for (const [name, size, data] of values) {
        const at = uniform(name);
        if (at) gl[`uniform${size}fv`](at, data);
      }
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_3D, k.mist);
      gl.uniform1i(uniform("mist") ?? null, 7);
      num("zoom", ZOOM);
      gl.uniform2f(uniform("span") ?? null, w / least, h / least);
      gl.uniform2f(uniform("shift") ?? null, (-2 * jitter[0]) / w, (-2 * jitter[1]) / h);
    };
    const draw = () => {
      for (const b of k.batches) {
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.length, gl.UNSIGNED_INT, 0, b.count);
      }
      gl.bindVertexArray(usual);
    };
    gl.disable(gl.BLEND);
    // The weather is soft, so half the sharpness is enough.
    const [cw, ch] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    if (clouds?.w !== cw || clouds.h !== ch) {
      if (clouds) {
        gl.deleteTexture(clouds.tex);
        gl.deleteFramebuffer(clouds.fbo);
      }
      clouds = { ...page(cw, ch, gl.RGBA16F, gl.LINEAR), w: cw, h: ch };
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, clouds.fbo);
    gl.viewport(0, 0, cw, ch);
    ready(cloudP);
    gl.uniform2f(uniform("res") ?? null, cw, ch);
    full();

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, k.shade.fbo);
    gl.viewport(0, 0, SHADE, SHADE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    ready(shadeP);
    num("solid", 1);
    draw();

    const film = screen(0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    use(hangP);
    gl.uniform2f(uniform("res") ?? null, w, h);
    sampler("dome", clouds.tex, 5);
    full();
    gl.enable(gl.DEPTH_TEST);
    ready(lightP);
    num("solid", 0);
    sampler("dark", k.shade.tex, 6);
    draw();
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.one.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  return { prepare, weave: () => {}, show, hang: () => sampler("shot", films[0]!.one.tex, 5) };
}
