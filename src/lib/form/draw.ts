// Paints forms. Every form in a chain is worked out once in a frame, and
// painted only where somebody can see it.
import { Form, KINDS, STRIDE, clamp, type Kind, type Vec } from "./body";
import { growers, Growth, sketch, type Ink, type Note, type Values } from "./grow";
import { bent, copies, joined, topped } from "./shape";

/** What a module in a patch says about the form it grows. */
export type Sown = {
  /** Notes that have been played and not grown yet. The painter empties it. */
  notes: Note[];
  /** Another word, and everything begins again from the ground. Nothing at all before the first time. */
  epoch: string;
  seed: number;
  /** Nothing is patched in, so it follows the beat it hears. */
  alone: boolean;
};
type GL = WebGL2RenderingContext;
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Program = { id: WebGLProgram; at: Map<string, WebGLUniformLocation | null> };
type Tools = {
  program: (name: string, vertex: string, fragment: string) => Program | undefined;
  use: (p: Program) => void;
  uniform: (name: string) => WebGLUniformLocation | null;
  sampler: (name: string, tex: WebGLTexture, unit: number) => void;
};
export type Thing = { id: string; type: string; values: Values; form?: Sown };
export type Light = { inks: number[][]; hit: number; push: number; phase: number; kick: number; /** Seconds of music so far, for what moves by itself. */ drift?: number; mirror?: WebGLTexture };

// --- the pieces themselves ----------------------------------------------------------
type Point = [x: number, y: number, z: number, nx: number, ny: number, nz: number, cap: number];
const TAU = Math.PI * 2;
function net(across: number, up: number, at: (u: number, v: number) => Point): number[] {
  const out: number[] = [];
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++)
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.push(...at((i + a) / across, (j + b) / up));
  return out;
}
const shapes: Record<Kind, () => number[]> = {
  pipe: () => {
    const rows: [y: number, wide: number, cap: number, n: number][] = [[-1, 0, -0.9, -1], [-1, 0.75, -0.6, -0.66], [-1, 1, 0, 0], [1, 1, 0, 0], [1, 0.75, 0.6, 0.66], [1, 0, 0.9, 1]];
    return net(9, rows.length - 1, (u, v) => {
      const [y, wide, cap, n] = rows[Math.round(v * (rows.length - 1))],
        a = u * TAU,
        m = Math.sqrt(1 - n * n);
      return [Math.cos(a) * wide, y, Math.sin(a) * wide, Math.cos(a) * m, n, Math.sin(a) * m, cap];
    });
  },
  ball: () =>
    net(16, 10, (u, v) => {
      const a = u * TAU,
        b = (v - 0.5) * Math.PI,
        n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      return [n[0], n[1], n[2], n[0], n[1], n[2], 0];
    }),
  box: () => {
    const out: number[] = [];
    for (let a = 0; a < 3; a++)
      for (const s of [-1, 1]) {
        const n = [0, 0, 0];
        n[a] = s;
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 0, 0];
          (p[a] = s), (p[(a + 1) % 3] = x), (p[(a + 2) % 3] = y);
          out.push(...p, ...n, 0);
        }
      }
    return out;
  },
  shard: () => {
    const out: number[] = [],
      ring = (i: number, r: number, y: number) => [Math.cos((i / 6) * TAU) * r, y, Math.sin((i / 6) * TAU) * r];
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU,
        [p, q, r, s] = [ring(i, 0.72, -1), ring(i + 1, 0.72, -1), ring(i + 1, 1, 0.5), ring(i, 1, 0.5)],
        side = [Math.cos(a), 0, Math.sin(a)],
        top = [Math.cos(a) * 0.55, 0.83, Math.sin(a) * 0.55];
      for (const k of [p, q, r, p, r, s]) out.push(...k, ...side, 0);
      for (const k of [s, r, [0, 1, 0]]) out.push(...k, ...top, 0);
    }
    return out;
  },
  petal: () =>
    net(4, 6, (u, v) => {
      const x = u * 2 - 1,
        wide = Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.06)) ** 0.75;
      // A little hollow, as if it could hold rain.
      const n = [-x * 0.55, 0.25 * (v - 0.4), 1],
        l = Math.hypot(...n);
      return [x * wide, v * 2 - 1, (x * x * wide * 0.3 + (v - 0.3) ** 2 * 0.35) * 0.8, n[0] / l, n[1] / l, n[2] / l, 0];
    }),
};

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_at; layout(location=1) in vec4 a_n;
layout(location=2) in vec4 i_at; layout(location=3) in vec4 i_q; layout(location=4) in vec4 i_size; layout(location=5) in vec4 i_hue;
uniform mat4 both; uniform float mirrored,ground;
out vec3 at,n; out vec4 hue; out float lit,high;
vec3 spin(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  float r=mix(1.,i_at.w,a_at.y*.5+.5); vec3 s=i_size.xyz;
  vec3 p=vec3(a_at.x*s.x*r,a_at.y*s.y+a_n.w*s.x*r,a_at.z*s.z*r);
  vec3 m=a_n.xyz/max(vec3(s.x,a_n.w!=0.?s.x:s.y,s.z),1e-5);
  at=i_at.xyz+spin(i_q,p); n=spin(i_q,normalize(m)); hue=i_hue; lit=i_size.w; high=a_at.y;
  if(mirrored>.5){ at.y=2.*ground-at.y; n.y=-n.y; }
  gl_Position=both*vec4(at,1);
}`;
const head = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
`;
const nothing = `${head}void main(){}`;
const sun = `
uniform mat4 shade; uniform sampler2DShadow dark; uniform float shaded;
// How much of the light gets here, with soft edges.
float sunlit(vec3 p,vec3 n){ if(shaded<.5) return 1.; vec4 q=shade*vec4(p+n*.012,1); vec3 u=q.xyz/q.w*.5+.5; if(any(greaterThan(abs(u-.5),vec3(.499)))) return 1.;
  float s=0.; vec2 e=1.6/vec2(textureSize(dark,0)); for(int i=0;i<9;i++){ vec2 o=vec2(i%3-1,i/3-1)*e; s+=texture(dark,vec3(u.xy+o,u.z-.0012)); } return s/9.; }
`;
const fragment = `${head}${sun}
in vec3 at,n; in vec4 hue; in float lit,high; out vec4 light;
uniform vec3 eye,key,mid,inkA,inkB; uniform float R,look,mood,mist,hit,mirrored,ground,wired,low; uniform sampler2D mirror;
// A studio around it: a large lamp above, a strip to the side, and a dark room with a little colour in it.
vec3 room(vec3 d,float soft){
  float up=d.y*.5+.5; vec3 c=mix(vec3(.018,.02,.028),vec3(.16,.18,.22),smoothstep(.1,1.,up));
  float a=mix(.05,.5,soft); vec3 side=normalize(cross(vec3(0,1,0),key));
  c+=vec3(2.6,2.5,2.35)*smoothstep(.9-a,.9+a*.25,dot(d,key))*(1.-soft*.72);
  c+=mix(vec3(1.1,1.2,1.5),inkB*1.6,.45)*smoothstep(.12+a,.02,abs(dot(d,side)+.72))*smoothstep(-.55,.1,d.y)*(1.-soft*.5);
  c+=inkA*.35*smoothstep(.3,-.9,d.y);
  if(wired>.5) c=mix(c,textureLod(mirror,clamp(vec2(dot(d,side),d.y)*.46+.5,.01,.99),soft*4.).rgb*1.5,.78);
  return c; }
void main(){
  if(mirrored>.5&&at.y>ground) discard;
  vec3 N=normalize(n),V=normalize(eye-at); if(dot(N,V)<0.) N=-N;
  vec3 base=hue.rgb*(.82+.26*hue.a),L=key; base=max(mix(vec3(dot(base,vec3(.25,.6,.15))),base,1.14),0.)*.8; float nv=clamp(dot(N,V),0.,1.),nl=dot(N,L),f=pow(1.-nv,4.);
  // What is deep inside, or close to the ground, gets less of the light from the room.
  float deep=mix(.34,1.,smoothstep(.05,.85,length(at-mid)/R))*mix(.6,1.,smoothstep(0.,.35,(at.y-low)/R)),s=sunlit(at,N);
  vec3 H=normalize(L+V),r=reflect(-V,N),c; float a=1.,shine=max(dot(N,H),0.);
  vec3 lamp=mood<.5?vec3(1.,.95,.88)*2.5:mood<1.5?vec3(.9,.95,1.)*2.3:mood<2.5?vec3(1.,.9,.8)*1.1:inkA*2.6+.35;
  vec3 sky=mix(room(vec3(0,-1,0),1.),room(vec3(0,1,0),1.)+.12,N.y*.5+.5);
  vec3 back=mood<2.5?vec3(.75,.85,1.1):inkB*1.9+.1; float rim=pow(1.-nv,2.6)*smoothstep(-.5,.7,dot(N,-L*vec3(1,-.4,1)))*(mood>1.5?2.6:.8);
  if(look<.5){ float w=max(0.,(nl+.25)/1.25); c=base*(lamp*w*w*mix(.12,1.,s)+sky*1.1*deep)+lamp*pow(shine,24.)*.05*s+base*f*.35*deep; }
  else if(look<1.5){ vec3 t=mix(base,vec3(1),.16+.7*f); c=t*room(r,.12)*1.35*deep+t*lamp*pow(shine,90.)*1.6*s+base*max(nl,0.)*lamp*.16*s; }
  else if(look<2.5){ vec3 q=refract(-V,N,.72); c=room(q,.1)*base*1.25*deep+room(r,.03)*(.11+.85*f)+base*.3*pow(1.-nv,1.5)*deep+lamp*pow(shine,220.)*2.*s; a=clamp(.42+.58*f+dot(c,vec3(.2)),0.,1.); }
  else if(look<3.5){ c=base*(.28+.75*nv*nv)*(.7+.5*deep)+base*f*.8; }
  else { vec3 film=.5+.5*cos(TAU_*(nv*1.15+hue.a*.18+vec3(0,.33,.67))); float w=max(0.,nl*.7+.3); c=mix(base,film,.5)*(lamp*w*.55*mix(.2,1.,s)+sky*deep)+mix(vec3(1),film,.6)*room(r,.35)*(.14+.7*f)*deep; }
  c+=back*rim*mix(base,vec3(1),.3)*deep;
  // A note is seen as light from inside.
  c+=(base*1.5+.12)*lit*(look>2.5&&look<3.5?2.2:1.25)*(.55+.45*nv);
  float far=mist*smoothstep(-.7,1.5,dot(at-mid,normalize(mid-eye))/R); c*=1.-far*.9; a*=1.-far*.75;
  if(mirrored>.5){ float d=clamp((ground-at.y)/R,0.,1.); c*=.42*exp(-d*1.6); a*=.9; }
  c=min(max(c,0.),vec3(30)); if(any(isnan(c))) c=vec3(0);
  light=vec4(c,a);
}`.replace("TAU_", "6.2831853");
const plane = `#version 300 es
precision highp float; uniform mat4 both; uniform vec3 mid; uniform float R,ground; out vec3 at;
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; at=vec3(mid.x+p.x*R*4.,ground,mid.z+p.y*R*4.); gl_Position=both*vec4(at,1); }`;
const floor = `${head}${sun}
in vec3 at; out vec4 light; uniform vec3 mid,inkA,inkB; uniform float R,glossy,hit;
void main(){ float d=length(at.xz-mid.xz)/R,fade=smoothstep(3.4,.5,d),s=sunlit(at,vec3(0,1,0)),near=exp(-d*d*1.1);
  vec3 c=mix(vec3(.008),inkA*.05+inkB*.02+.012,near)*(.3+.7*s)*(1.+hit*.4); float a=glossy>.5?mix(.5,.72,1.-s):clamp(.25+.65*(1.-s),0.,1.);
  light=vec4(c*fade*(glossy>.5?.75:1.),a*fade); }`;

type Mat = Float32Array;
function times(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function seen(eye: Vec, aim: Vec): Mat {
  const z = [eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]],
    l = Math.hypot(...z) || 1;
  for (let i = 0; i < 3; i++) z[i] /= l;
  const k = Math.hypot(z[0], z[2]) || 1,
    x = [z[2] / k, 0, -z[0] / k],
    y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]],
    d = (a: number[]) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
}
const lens = (f: number, wide: number, a: number, b: number): Mat => new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, 0, 0, (b + a) / (a - b), -1, 0, 0, (2 * a * b) / (a - b), 0]);
const flat = (r: number, a: number, b: number): Mat => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (b - a), 0, 0, 0, -(b + a) / (b - a), 1]);

const SHADE = 1536;
/** How a form is seen when there is no Studio after it. */
const plainly: Values = { look: 0, light: 0, floor: 0, high: 16, near: 1, speed: 0.3, mist: 0.12 };
const WITHER = 0.9;
type State = { now: Growth; old?: Growth; left: number; epoch: string; form: number; seed: number; out: Form; mid?: Vec; r: number; tall: number; wide: number; low: number; at: number; kicked: number; quiet: boolean };

export function forms(gl: GL, tools: Tools) {
  const { program, use, uniform, sampler } = tools,
    num = (k: string, v: number) => gl.uniform1f(uniform(k), v),
    vec = (k: string, v: ArrayLike<number>) => gl.uniform3f(uniform(k), v[0], v[1], v[2]),
    mat = (k: string, m: Mat) => gl.uniformMatrix4fv(uniform(k), false, m);
  const states = new Map<string, State>(),
    known = new Map<string, Form>();
  // A telephone has room for fewer pieces.
  const most = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 7000 : 20000;
  let things: Record<Kind, { vao: WebGLVertexArrayObject; pieces: WebGLBuffer; count: number }> | undefined,
    shade: { fbo: WebGLFramebuffer; tex: WebGLTexture } | undefined,
    film: { fbo: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; w: number; h: number } | undefined;
  function ready() {
    // Every one is asked for, so that they are made ready side by side.
    return [program("form/body", vertex, fragment), program("form/shade", vertex, nothing), program("form/floor", plane, floor)].every(Boolean);
  }
  function made() {
    if (things) return things;
    const usual = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    things = Object.fromEntries(
      KINDS.map((k) => {
        const data = new Float32Array(shapes[k]()),
          vao = gl.createVertexArray()!,
          corners = gl.createBuffer()!,
          pieces = gl.createBuffer()!;
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0), gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
        gl.enableVertexAttribArray(1), gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
        gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
        for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(2 + i), gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16), gl.vertexAttribDivisor(2 + i, 1);
        return [k, { vao, pieces, count: data.length / 7 }];
      }),
    ) as NonNullable<typeof things>;
    gl.bindVertexArray(usual);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return things;
  }
  function shadow() {
    if (shade) return shade;
    const tex = gl.createTexture()!,
      fbo = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    return (shade = { fbo, tex });
  }
  function screen(w: number, h: number) {
    if (film?.w === w && film.h === h) return film;
    if (film) gl.deleteRenderbuffer(film.c), gl.deleteRenderbuffer(film.d), gl.deleteFramebuffer(film.fbo);
    const c = gl.createRenderbuffer()!,
      d = gl.createRenderbuffer()!,
      fbo = gl.createFramebuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, c);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return (film = { fbo, c, d, w, h });
  }

  const planted = (t: Thing, form: number, epoch: string, seed: number) => {
    const g = new Growth(seed, !!growers[t.type].rolling, form);
    if (!epoch) sketch(g);
    return g;
  };
  /** Everything a module makes of what came before it. Later modules read it. */
  function grow(t: Thing, from: { in?: string; b?: string }, l: Light): Form {
    const now = performance.now() / 1000,
      epoch = t.form?.epoch ?? "",
      form = t.values.form ?? 0,
      seed = t.form?.seed ?? 1;
    let s = states.get(t.id);
    if (!s) states.set(t.id, (s = { now: undefined as never, left: 0, epoch, form, seed, out: new Form(most), r: 0, tall: 0, wide: 0, low: 0, at: now, kicked: 0, quiet: true }));
    const out = s.out.clear();
    known.set(t.id, out);
    const maker = growers[t.type];
    if (!maker) {
      const [a, b] = [known.get(from.in ?? ""), known.get(from.b ?? "")],
        none = new Form(0);
      if (t.type === "gCopies" && a) copies(out, a, t.values, l.push);
      if (t.type === "gBend" && a) bent(out, a, t.values, l.phase, l.push);
      if (t.type === "gOnTop" && a) topped(out, a, b ?? none, t.values, l.push);
      if (t.type === "gJoin") joined(out, a ?? none, b ?? none, t.values);
      if (t.type === "gStudio" && a) known.set(t.id, a);
      return known.get(t.id)!;
    }
    if (!s.now) s.now = planted(t, form, epoch, seed);
    if (s.epoch !== epoch) {
      // What stood here sinks back while the new comes up.
      Object.assign(s, { old: s.now, left: now, epoch, now: planted(t, form, epoch, seed) });
    } else if (s.form !== form || s.seed !== seed) {
      // The same tune, grown as something else.
      const g = new Growth(seed, s.now.rolling, form);
      for (const n of s.now.notes) g.hear(n);
      s.now = g;
    }
    (s.form = form), (s.seed = seed);
    if (t.form) {
      for (const n of t.form.notes.splice(0)) s.now.hear(n);
      if (t.form.alone && epoch) {
        if (l.kick > 0.42 && s.quiet && now - s.kicked > 0.14) (s.kicked = now), (s.quiet = false), s.now.hear({ at: now, pitch: -1, force: clamp(l.kick) });
        else if (l.kick < 0.3) s.quiet = true;
      }
    }
    const inks = l.inks.length ? l.inks : [[1, 1, 1]],
      ink: Ink = (x) => {
        const u = (x - Math.floor(x)) * inks.length,
          i = Math.min(Math.floor(u), inks.length - 1),
          f = u - i,
          k = f * f * (3 - 2 * f),
          [a, b] = [inks[i], inks[(i + 1) % inks.length]];
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      };
    const values = { ...t.values, drift: l.drift ?? 0 };
    if (s.old) {
      const gone = (now - s.left) / WITHER;
      if (gone >= 1) s.old = undefined;
      else {
        maker.grow(s.old, values, now, ink, out);
        // Every piece becomes thin and sinks, the furthest out first.
        for (const k of KINDS) {
          const { data: d, n } = out.parts[k];
          for (let i = 0; i < n * STRIDE; i += STRIDE) {
            const left = clamp(1.6 - gone * 1.6 - d[i + 15] * 0.6 * gone);
            (d[i + 8] *= left), (d[i + 9] *= left), (d[i + 10] *= left), (d[i + 1] -= gone * gone * 0.5), (d[i + 16] = 0);
          }
        }
      }
    }
    maker.grow(s.now, values, now, ink, out);
    return out;
  }
  function pieces(f: Form) {
    for (const k of KINDS) if (f.parts[k].n) (gl.bindVertexArray(things![k].vao), gl.drawArraysInstanced(gl.TRIANGLES, 0, things![k].count, f.parts[k].n));
  }
  /** Paint a form that has been worked out. `small` is for somebody who only needs to recognise it. */
  function paint(t: Thing, to: Target, l: Light, small: boolean) {
    const s = states.get(t.id)!,
      f = known.get(t.id)!,
      v = t.type === "gStudio" ? t.values : plainly,
      now = performance.now() / 1000,
      // Where the camera is going is reached at the same time however seldom it is painted. A limit here
      // would make it slower the slower the computer is, and the picture would go on long after the music.
      dt = Math.max(0, now - s.at);
    s.at = now;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!f?.n || !ready()) return;
    const all = made(),
      usual = gl.getParameter(gl.VERTEX_ARRAY_BINDING),
      b = f.bounds();
    // The camera follows as it grows, and is never in a hurry.
    if (!s.mid) Object.assign(s, { mid: b.mid, r: b.r, low: b.low, tall: b.tall, wide: b.wide });
    const k = 1 - Math.exp(-dt * 2.2),
      out = b.r > s.r ? 1 - Math.exp(-dt * 4) : k;
    for (let i = 0; i < 3; i++) s.mid![i] += (b.mid[i] - s.mid![i]) * k;
    s.r += (Math.max(0.25, b.r) - s.r) * out;
    s.tall += (b.tall - s.tall) * out;
    s.wide += (b.wide - s.wide) * out;
    s.low += (b.low - s.low) * (1 - Math.exp(-dt * 6));
    const mid = s.mid!,
      R = Math.max(0.25, s.r),
      wide = to.w / to.h,
      yaw = l.phase * 0.5 + 0.5,
      tilt = (v.high * Math.PI) / 180,
      F = 2.9,
      // Far enough away for all of it, whether it is tall or wide.
      far = (Math.max(0.2, (s.tall * Math.cos(tilt) + s.wide * 0.8 * Math.sin(tilt)) * F, (s.wide * 0.8 * F) / wide) * 1.06 + s.wide * 0.45) / v.near,
      eye: Vec = [mid[0] + Math.sin(yaw) * Math.cos(tilt) * far, mid[1] + Math.sin(tilt) * far, mid[2] + Math.cos(yaw) * Math.cos(tilt) * far],
      both = times(lens(F, wide, Math.max(0.01, far - R * 4.5), far + R * 5), seen(eye, mid)),
      // The lamps belong to the camera, so that it is always well lit.
      [side, up, front] = v.light === 1 ? [0.12, 1, 0.25] : v.light === 2 ? [-0.55, 0.5, -0.85] : [-0.62, 0.72, 0.5],
      key_: Vec = [Math.cos(yaw) * side + Math.sin(yaw) * front, up, -Math.sin(yaw) * side + Math.cos(yaw) * front],
      n = Math.hypot(...key_),
      key = key_.map((x) => x / n) as Vec;
    for (const kind of KINDS) {
      const p = f.parts[kind];
      if (!p.n) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, all[kind].pieces);
      gl.bufferData(gl.ARRAY_BUFFER, p.data.subarray(0, p.n * STRIDE), gl.STREAM_DRAW);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    const shaded = !small && v.look !== 3,
      sh = shadow(),
      sunny = times(flat(R * 1.08, 0.01, R * 4.4), seen([mid[0] + key[0] * R * 2.2, mid[1] + key[1] * R * 2.2, mid[2] + key[2] * R * 2.2], mid));
    if (shaded) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sh.fbo);
      gl.viewport(0, 0, SHADE, SHADE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      use(program("form/shade", vertex, nothing)!);
      mat("both", sunny);
      num("mirrored", 0);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      pieces(f);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    const inks = l.inks.length ? l.inks : [[1, 1, 1]],
      many = screen(to.w, to.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, many.fbo);
    gl.viewport(0, 0, to.w, to.h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const dress = (mirrored: boolean) => {
      use(program("form/body", vertex, fragment)!);
      mat("both", both), mat("shade", sunny);
      vec("eye", eye), vec("key", key), vec("mid", mid), vec("inkA", inks[0]), vec("inkB", inks[1 % inks.length]);
      num("R", R), num("look", v.look), num("mood", v.light), num("mist", v.mist), num("hit", l.hit), num("mirrored", mirrored ? 1 : 0), num("ground", s.low), num("low", s.low), num("shaded", shaded ? 1 : 0), num("wired", l.mirror ? 1 : 0);
      sampler("dark", sh.tex, 1);
      sampler("mirror", l.mirror ?? to.tex, 2);
      // A picture cannot be read while it is painted on.
      if (!l.mirror) gl.bindTexture(gl.TEXTURE_2D, null);
    };
    if (v.floor) {
      if (v.floor === 2) {
        dress(true);
        pieces(f);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      gl.bindVertexArray(usual);
      use(program("form/floor", plane, floor)!);
      mat("both", both), mat("shade", sunny);
      vec("mid", mid), vec("inkA", inks[0]), vec("inkB", inks[1 % inks.length]);
      num("R", R), num("ground", s.low), num("glossy", v.floor === 2 ? 1 : 0), num("hit", l.hit), num("shaded", shaded ? 1 : 0);
      sampler("dark", sh.tex, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }
    dress(false);
    pieces(f);
    gl.bindVertexArray(usual);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fbo);
    gl.blitFramebuffer(0, 0, to.w, to.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  return {
    grow,
    paint,
    ready,
    begin: () => known.clear(),
    /** How many pieces a form has now. */
    size: (id: string) => known.get(id)?.n ?? 0,
    sweep: (ids: { has: (id: string) => boolean }) => {
      for (const id of states.keys()) if (!ids.has(id)) states.delete(id);
    },
  };
}
