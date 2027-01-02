import { art, linearColors, paper as ground } from "./artPalette";
// Light engine for the art scenes. Every scene paints linear HDR light into a
// half-float buffer, then shares one lens: trails, bloom, film curve and grain.
// The finished picture is copied to the ordinary 2D canvas, so the caller can
// fall back to the Canvas renderers whenever WebGL 2 is missing.
import { scenes, common, type Scene } from "./scenes";
import { loom } from "./cloth";
import { forge } from "./forge";
import { scales } from "./scales";
import { weaver, yours } from "./weave";
import { card } from "./shaders";
import { grow as extend, WIDTH, HEIGHT } from "./growth";
import { again } from "./rig";

const BANDS = 224,
  ROWS = 128,
  SIDE = 256;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

type GL = WebGL2RenderingContext;
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Program = {
  id: WebGLProgram;
  at: Map<string, WebGLUniformLocation | null>;
};
/** The light of one scene, and what it remembers from the last picture. */
type View = { trail: Target[]; fresh: boolean; eye: [number, number]; entered: boolean; used: number };
const unseen = (): View => ({ trail: [], fresh: true, eye: [0, 0], entered: true, used: 0 });
type Pending = { id: WebGLProgram; parts: WebGLShader[] };

/** The picture that is patched together in the project itself. */
export const OWN = "Yours";
export const cinematic = (mode: string) => mode in scenes;
/** Scenes that can be read by a picture module. Line drawings need a sheet of their own. */
export const nestable = (mode: string) => mode !== OWN && mode in scenes && !scenes[mode].plate;

/** What a patch asks of the picture. At rest it changes nothing. */
export const direct = {
  /** Strikes come from the patch and not from listening for the bass. */
  led: false,
  strike: 0,
  hue: 0,
  near: 1,
  speed: 1,
  force: 1,
  glow: 1,
  /** How much things grow with the beat. */
  pulse: 1,
};
/** Turned off above the picture, nothing grows with the beat anywhere. */
export const calm = { still: false };
const heave = () => (calm.still ? 0 : direct.pulse);
let canvasSeen: HTMLCanvasElement | undefined;
/** Where the picture is painted, for showing it in a second place. */
export const shownOn = () => canvasSeen;
export const showing = (el: HTMLCanvasElement) => (canvasSeen = el);

// ---------------------------------------------------------------- listening
// Raw FFT levels sit in a narrow range. Track each band's own floor and
// ceiling so that quiet and loud mixes both use the full expressive range.
const listening = () => ({
  spectrum: new Float32Array(BANDS),
  ceiling: new Float32Array(BANDS).fill(0.3),
  ground: new Float32Array(BANDS),
  prior: new Float32Array(BANDS),
  heard: undefined as Float32Array | undefined,
  bass: 0,
  mid: 0,
  air: 0,
  loud: 0,
  swell: 0,
  kick: 0,
  flow: 0,
  hit: 0,
  usual: 0.02,
});
type Ear = ReturnType<typeof listening>;
/** The whole mix. */
const ear = listening(),
  { spectrum } = ear;
/** `dt` is how far the picture moves, which has a limit so that nothing jumps. `gone` is the time that really went by:
 *  what was heard dies away in that, or the music would be seen long after it has ended where pictures are painted seldom. */
function listen(e: Ear, frame: Float32Array, dt: number, led = false, gone = dt) {
  const { spectrum, ceiling, ground, prior } = e;
  if (dt <= 0) return;
  const ease = (rate: number) => 1 - Math.exp(-gone * rate);
  const up = ease(20),
    down = ease(4.5),
    slow = ease(0.12),
    lift = ease(0.3);
  let bass = 0,
    mid = 0,
    air = 0,
    level = 0;
  for (let i = 0; i < BANDS; i++) {
    const v = frame[i];
    level += v / BANDS;
    ceiling[i] = Math.max(v, 0.2, ceiling[i] + (v - ceiling[i]) * slow);
    ground[i] = Math.min(v, ground[i] + (v - ground[i]) * lift);
    const floor = ground[i] * 0.7;
    const n = clamp(((v - floor) / (ceiling[i] - floor + 0.06)) * direct.force);
    spectrum[i] += (n - spectrum[i]) * (n > spectrum[i] ? up : down);
    if (i < 56) bass += spectrum[i] / 56;
    else if (i < 152) mid += spectrum[i] / 96;
    else air += spectrum[i] / 72;
  }
  e.bass = bass;
  e.mid = mid;
  e.air = air;
  e.loud += (clamp(level * 2.6 * direct.force) - e.loud) * ease(level > 0.02 ? 2.4 : 0.9);
  e.swell += (e.loud * (0.5 + 0.5 * mid + 0.4 * bass) - e.swell) * ease(0.3);
  // Onsets are judged against the recent average, so busy passages stay calm.
  if (frame !== e.heard) {
    let flux = 0;
    for (let i = 0; i < 56; i++) flux += Math.max(0, frame[i] - prior[i]) / 56;
    if (!led && flux > e.usual * 1.7 && flux > 0.012)
      e.hit = Math.max(e.hit, clamp(0.45 + flux * 5));
    e.usual += (flux - e.usual) * 0.08;
    prior.set(frame);
    e.heard = frame;
  }
  if (led) {
    e.hit = Math.max(e.hit, direct.strike);
    direct.strike = 0;
  }
  e.hit *= Math.exp(-gone * 3.4);
  e.kick += (e.hit - e.kick) * ease(24);
  // Silence brings the motion to rest instead of cutting it.
  const awake = clamp(e.loud * 5);
  e.flow += dt * direct.speed * awake * (0.42 + 0.5 * e.loud + 0.35 * mid + 0.5 * e.kick * heave());
}
export const restless = () => ear.loud > 0.004 || (yours.lively && !!yours.out);
/** A world is being worked on, and wants to be painted as often as the screen can. */
export const pressing = () => !!yours.stage;
/** What is heard at this moment, 0 to 1: in the whole mix, or in one track. */
export const hearing = (part: string, track?: string) => {
  const e = track === undefined ? ear : side(track);
  return clamp(part === "bass" ? e.bass : part === "middle" ? e.mid : part === "treble" ? e.air : part === "kick" ? e.kick : e.loud);
};
/** An ear for each track that a picture listens to on its own. */
type Side = Ear & { asked: number; fresh?: boolean };
const sides = new Map<string, Side>();
function side(track: string): Side {
  let e = sides.get(track);
  if (!e) sides.set(track, (e = { ...listening(), asked: 0 }));
  e.asked = performance.now();
  return e;
}
/** The studio answers with the sound of one track, as bands from low to high. */
export const tracksHeard = { ask: (_track: string): Float32Array | undefined => undefined };
const silence = new Float32Array(BANDS);

// ------------------------------------------------------------------- colour
// Companion hues are found in OKLCH, keeping equal visual weight per theme.
function rgb(L: number, C: number, H: number) {
  const a = C * Math.cos(H),
    b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, v));
}
function palette(accent: string, [second, third]: [number, number]) {
  if (linearColors.length) return linearColors;
  const [r, g, b] = [1, 3, 5].map(
    (i) => (parseInt(accent.trim().slice(i, i + 2), 16) / 255 || 0) ** 2.2,
  );
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = Math.atan2(y, x),
    chroma = clamp(Math.hypot(x, y) * 1.15, 0.035, 0.17);
  // Terminal palettes are meant to stay close to a single phosphor.
  const spread = document.documentElement.dataset.terminal ? 0.22 : 1;
  const turn = (Math.PI / 180) * spread;
  return [
    rgb(0.74, chroma, hue),
    rgb(0.8, chroma * 0.92, hue + second * turn),
    rgb(0.56, chroma * 1.05, hue + third * turn),
  ];
}

/** The colours a picture has when it goes by one accent, for a start on making your own. */
export const companions = (accent: string) =>
  palette(accent, scenes[OWN].hues).map(
    (c) => "#" + c.map((v) => Math.round(clamp(v) ** (1 / 2.2) * 255).toString(16).padStart(2, "0")).join(""),
  );
/** Scenes are painted with three. Fewer go round, and more are left to own pictures. */
const trio = (c: number[][]) => [0, 1, 2].map((i) => c[i] ?? c[i - c.length] ?? c[0]);

// ------------------------------------------------------------------ shaders
const quad = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const head = `#version 300 es
precision highp float; precision highp sampler2D;
`;
const field = (scene: Scene) => `${head}${common}
uniform sampler2D past; uniform float keep, zoom; uniform vec2 jitter,pan;
out vec4 light;
${scene.field ?? "vec3 shade(vec2 p){ return backdrop(p); }"}
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  vec3 old=keep>0.?texture(past,(uv-.5)*(1.-zoom)+.5+pan).rgb:vec3(0);
  if(keep>=1.){ light=texelFetch(past,ivec2(gl_FragCoord.xy),0); return; }
  vec2 p=((gl_FragCoord.xy+jitter)*2.-res)/min(res.x,res.y);
  light=vec4(min(old,60.)*keep+clamp(shade(p),0.,60.)*(1.-keep),1);
}`;
// Points are soft discs through a thin lens: energy is conserved as they blur.
const dots = (scene: Scene) => `${head}${common}
uniform float gain; uniform sampler2D swarm;
out vec3 ink; out float blur;
vec3 P=vec3(0), K=vec3(1); float S=1.5, focus=0., aperture=9.;
const float D=3.2;
${scene.points}
void main(){
  shape(float(gl_VertexID));
  float away=D-P.z, scale=D/max(away,.05), unit=min(res.x,res.y)/1080.;
  float base=S*unit*scale, coc=abs(P.z-focus)*aperture*unit*scale;
  float s=clamp(sqrt(base*base+coc*coc),.95,46.*unit+1.);
  gl_Position=away<.25?vec4(9,9,9,1):vec4(P.xy*scale*min(res.x,res.y)/res,0,1);
  gl_PointSize=s*3.2; blur=smoothstep(4.,14.,s);
  ink=K*gain*base*base/(s*s);
}`;
const disc = `${head}in vec3 ink; in float blur; out vec4 light;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard;
  float soft=exp(-r*5.)*(1.-r), lens=(1.-smoothstep(.5,.72,r))*(.32+.2*r);
  light=vec4(ink*mix(soft,lens,blur),1); }`;
const shrink = `${head}uniform sampler2D src; uniform vec2 res; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/res,d=.5/res;
  o=vec4((texture(src,u).rgb*4.+texture(src,u+d).rgb+texture(src,u-d).rgb
   +texture(src,u+vec2(d.x,-d.y)).rgb+texture(src,u+vec2(-d.x,d.y)).rgb)/8.,1); }`;
const grow = `${head}uniform sampler2D src; uniform vec2 res; uniform float gain; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/res,d=1./res;
  vec3 c=texture(src,u+vec2(d.x*2.,0)).rgb+texture(src,u-vec2(d.x*2.,0)).rgb
   +texture(src,u+vec2(0,d.y*2.)).rgb+texture(src,u-vec2(0,d.y*2.)).rgb
   +2.*(texture(src,u+d).rgb+texture(src,u-d).rgb
   +texture(src,u+vec2(d.x,-d.y)).rgb+texture(src,u+vec2(-d.x,d.y)).rgb);
  o=vec4(c/12.*gain,1); }`;
const lens = `${head}uniform sampler2D src,halo; uniform vec2 res; uniform float glow,expose,seed,hue,near; uniform vec3 paper;
out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 u=gl_FragCoord.xy/res,q=u-.5; float r=dot(q,q); u=.5+q/near;
  vec2 ca=q*r*.007;
  vec3 c=vec3(texture(src,u-ca).r,texture(src,u).g,texture(src,u+ca).b);
  c+=texture(halo,u).rgb*glow;
  if(hue!=0.){ float s=sin(hue),k=cos(hue); vec3 n=vec3(.57735);
    c=max(c*k+cross(n,c)*s+n*dot(n,c)*(1.-k),0.); }
  c*=expose*(1.-.95*r*(.6+r));
  // Let intense light lean towards white, as film does.
  float l=dot(c,vec3(.25,.6,.15)); c=mix(c,vec3(l),smoothstep(1.2,9.,l)*.55);
  c=max(c-.0015,0.);
  c=(c*(6.2*c+.5))/(c*(6.2*c+1.7)+.06);
  // On a background of another colour, light lies as ink: as much of it as it is strong.
  if(paper.r+paper.g+paper.b>0.){ float a=max(c.r,max(c.g,c.b)); c=mix(paper,c/max(a,1e-4),clamp(a*1.08,0.,1.)); }
  c+=(h(gl_FragCoord.xy+seed)+h(gl_FragCoord.yx+seed+71.)-1.)*(.011+.014*(1.-c));
  o=vec4(c,1); }`;
const drift = `${head}${common}
uniform sampler2D past; uniform float dt,first; out vec4 o;
${scenes.Particles.sim}
void main(){ ivec2 at=ivec2(gl_FragCoord.xy);
  o=step_(texelFetch(past,at,0),float(at.x+at.y*${SIDE})); }`;

// ------------------------------------------------------------------- engine
function engine() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  }) as GL;
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  gl.bindVertexArray(gl.createVertexArray());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.disable(gl.DITHER);

  const built = new Map<string, Program | Pending>();
  // Compilation runs off the main thread where possible. Strudel schedules
  // notes on this thread, so a scene change must never stall the music.
  function program(name: string, vertex: string, fragment: string) {
    let item = built.get(name);
    if (!item) {
      const id = gl.createProgram()!;
      const parts = [
        [gl.VERTEX_SHADER, vertex] as const,
        [gl.FRAGMENT_SHADER, fragment] as const,
      ].map(([type, source]) => {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(id, shader);
        return shader;
      });
      gl.linkProgram(id);
      item = { id, parts };
      built.set(name, item);
      if (parallel) return;
    }
    if ("at" in item) return item;
    if (
      parallel &&
      !gl.getProgramParameter(item.id, parallel.COMPLETION_STATUS_KHR)
    )
      return;
    if (!gl.getProgramParameter(item.id, gl.LINK_STATUS))
      throw new Error(
        name +
          ": " +
          (item.parts.map((s) => gl.getShaderInfoLog(s)).join("\n") ||
            gl.getProgramInfoLog(item.id)),
      );
    for (const shader of item.parts) gl.deleteShader(shader);
    const ready: Program = { id: item.id, at: new Map() };
    built.set(name, ready);
    return ready;
  }
  let using: Program;
  function use(p: Program) {
    using = p;
    gl.useProgram(p.id);
  }
  function uniform(name: string) {
    let at = using.at.get(name);
    if (at === undefined)
      using.at.set(name, (at = gl.getUniformLocation(using.id, name)));
    return at;
  }
  const num = (name: string, v: number) => gl.uniform1f(uniform(name), v);
  const pair = (name: string, x: number, y: number) =>
    gl.uniform2f(uniform(name), x, y);
  function sampler(name: string, tex: WebGLTexture, unit: number) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uniform(name), unit);
  }
  function texture(filter: number, wrap: number = gl.CLAMP_TO_EDGE) {
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  }
  function target(w: number, h: number, format: number, filter: number): Target {
    const tex = texture(filter);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0,
    );
    return { tex, fbo, w, h };
  }
  function free(t: Target) {
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fbo);
  }
  function paint(t: Target | null, w = canvas.width, h = canvas.height) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : w, t ? t.h : h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const spec = texture(gl.LINEAR);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, BANDS, 1);
  const past = texture(gl.LINEAR, gl.REPEAT);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, BANDS, ROWS);
  const plate = texture(gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(4),
  );
  let sheet: WebGLTexture | undefined;
  const tools = { program, use, uniform, sampler };
  const solids = { cloth: loom(gl, tools), machine: forge(gl, tools), beast: scales(gl, tools) };
  const patchwork = weaver(gl, { ...tools, target, free, paint, scene: aside, only: hearOnly }, canvas);
  const paper = document.createElement("canvas");
  const pen = paper.getContext("2d")!;

  let segments: WebGLTexture | undefined;
  const main = unseen(),
    others = new Map<string, View>();
  let chain: Target[] = [],
    swarm: Target[] = [];
  let mode = "",
    rows = 0,
    rowClock = 0,
    lastWall = 0,
    lastAudio = -1,
    moved = -1e9,
    seconds = 0,
    ticks = 0,
    posed = -1;
  // Trade resolution for fluid motion when a machine cannot keep up.
  let pace = 16,
    strain = 0,
    cuts = 0,
    slowest = 0,
    rested = 0;
  const quality = new Map<string, number>();

  function audioInputs(colors: number[][], w: number, h: number, name = mode) {
    pair("res", w, h);
    num("T", ear.flow);
    num("time", seconds);
    num("bass", ear.bass);
    num("mid", ear.mid);
    num("air", ear.air);
    num("loud", ear.loud);
    num("swell", ear.swell);
    num("kick", ear.kick);
    num("heave", heave());
    num("rows", rows + rowClock);
    trio(colors).forEach((c, i) => gl.uniform3fv(uniform("ABC"[i]), c));
    sampler("spec", spec, 0);
    sampler("history", past, 1);
    sampler("plate", sheet && scenes[name].rig?.sheet ? sheet : plate, 2);
  }

  function programs(name: string) {
    const scene = scenes[name];
    return {
      base: program(name, quad, field(scene)),
      cloud: scene.points
        ? program(name + "/points", dots(scene), disc)
        : undefined,
      mover: scene.sim ? program("drift", quad, drift) : undefined,
    };
  }
  /** Compiles ahead of time. True once the scene can appear without a wait. */
  function prepare(name: string) {
    const scene = scenes[name],
      { base, cloud, mover } = programs(name);
    if (name === OWN && !patchwork.ready()) return false;
    const dressed = !scene.solid || solids[scene.solid].prepare();
    return !!base && (!scene.points || !!cloud) && (!scene.sim || !!mover) && dressed;
  }

  function pose(scene: Scene) {
    for (const [name, size, data] of scene.rig?.uniforms() ?? [])
      gl[`uniform${size}fv`](uniform(name), data);
  }

  /** What one track sounds like now and a while ago, for pictures that follow only that. */
  const sheets = new Map<string, { spec: WebGLTexture; past: WebGLTexture }>();
  function hearOnly(track: string) {
    const e = side(track);
    let t = sheets.get(track);
    if (!t) {
      t = { spec: texture(gl.LINEAR), past: texture(gl.LINEAR, gl.REPEAT) };
      for (const [tex, high] of [[t.spec, 1], [t.past, ROWS]] as const) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, BANDS, high);
      }
      sheets.set(track, t);
    }
    num("bass", e.bass);
    num("mid", e.mid);
    num("air", e.air);
    num("loud", e.loud);
    num("kick", e.kick);
    sampler("spec", t.spec, 0);
    sampler("history", t.past, 1);
    return e;
  }
  /** Take in the sound of this moment, for whatever is painted next. */
  function hear(frame: Float32Array, dt: number, gone: number) {
    seconds += dt * direct.speed;
    ticks++;
    listen(ear, frame, dt, direct.led, gone);
    const now = performance.now();
    for (const [track, e] of sides) {
      if (now - e.asked > 4000) {
        sides.delete(track);
        const t = sheets.get(track);
        if (t) gl.deleteTexture(t.spec), gl.deleteTexture(t.past), sheets.delete(track);
      } else listen(e, tracksHeard.ask(track) ?? silence, dt, false, gone);
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, spec);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BANDS, 1, gl.RED, gl.FLOAT, spectrum);
    for (const [track, t] of sheets) {
      const e = sides.get(track)!;
      gl.bindTexture(gl.TEXTURE_2D, t.spec);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BANDS, 1, gl.RED, gl.FLOAT, e.spectrum);
    }
    rowClock += dt * 18;
    while (rowClock >= 1) {
      rowClock--;
      for (const [track, t] of sheets) {
        gl.bindTexture(gl.TEXTURE_2D, t.past);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, (rows + 1) % ROWS, BANDS, 1, gl.RED, gl.FLOAT, sides.get(track)!.spectrum);
      }
      rows = (rows + 1) % (ROWS * 1000);
      gl.bindTexture(gl.TEXTURE_2D, past);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        rows % ROWS,
        BANDS,
        1,
        gl.RED,
        gl.FLOAT,
        spectrum,
      );
    }
  }

  let previousPalette = art,
    faced = 0;
  /** Room for the light of a scene. True when it had to be made anew. */
  function sized(view: View, w: number, h: number) {
    if (view.trail[0]?.w === w && view.trail[0].h === h) return false;
    view.trail.forEach(free);
    view.trail = [0, 1].map(() => target(w, h, gl.RGBA16F, gl.LINEAR));
    return (view.fresh = true);
  }
  const colorsOf = (name: string, accent: string) => {
    const { tones, hues } = scenes[name];
    return tones && !linearColors.length ? tones : palette(accent, hues);
  };
  /** Paint a scene into its own light. The lens comes after, and only once. */
  function expose(name: string, view: View, tw: number, th: number, dt: number, colors: number[][], own?: WebGLTexture, across = tw, down = th) {
    const scene = scenes[name],
      { base, cloud, mover } = programs(name);
    if (!base) return;
    if (view.entered) scene.rig?.enter?.();
    let root: ReturnType<typeof extend> | undefined,
      panX = 0,
      panY = 0;
    if (scene.grows) {
      root = extend(dt, ear);
      if (!segments) {
        segments = texture(gl.NEAREST);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDTH, HEIGHT);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, segments);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDTH, HEIGHT, gl.RGBA, gl.FLOAT, root.data);
      // Move old light with the camera, so trails stay put in the world.
      const unit = Math.min(tw, th) / 2;
      panX = ((root.eyeX - view.eye[0]) * unit) / tw;
      panY = ((root.eyeY - view.eye[1]) * unit) / th;
      view.eye = [root.eyeX, root.eyeY];
    }
    if (scene.rig && (dt > 0 || view.fresh)) {
      const live = () => scene.rig!.live(dt, ear.flow, ear.swell, across, down);
      // Several creatures may share a moment. The first one listens for them all.
      if (posed === ticks) again(live);
      else live();
      posed = ticks;
    }
    const lettering = scene.rig?.sheet;
    if (lettering) {
      if (!sheet) {
        sheet = texture(gl.LINEAR);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, lettering.size, lettering.size);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      for (const p of lettering.take())
        gl.texSubImage2D(gl.TEXTURE_2D, 0, p.x, p.y, p.w, p.h, gl.RG, gl.FLOAT, p.data);
    }
    gl.disable(gl.BLEND);
    if (mover) {
      const born = !swarm.length;
      if (born)
        swarm = [0, 1].map(() => target(SIDE, SIDE, gl.RGBA32F, gl.NEAREST));
      if (born || dt > 0) {
        use(mover);
        audioInputs(colors, tw, th, name);
        sampler("past", swarm[0].tex, 3);
        num("dt", dt);
        num("first", born ? 1 : 0);
        paint(swarm[1]);
        swarm.reverse();
      }
    }
    const jitter: [number, number] = [
      ((ticks * 0.7548776662) % 1) - 0.5,
      ((ticks * 0.5698402909) % 1) - 0.5,
    ];
    const solid = scene.solid && solids[scene.solid];
    if (solid && (dt > 0 || view.fresh)) {
      solid.weave(dt, scene.rig!, seconds, view.entered);
      solid.show(tw, th, jitter, scene.rig!, () => {
        audioInputs(colors, tw, th, name);
        pose(scene);
      });
    }
    // dt = 0 keeps all old light and adds none, which freezes a paused scene.
    const keep = view.fresh || own ? 0 : scene.trail ** (dt * 60);
    use(base);
    audioInputs(colors, tw, th, name);
    if (own) sampler("plate", own, 2);
    sampler("past", view.trail[0].tex, 3);
    num("keep", keep);
    pose(scene);
    pair("pan", panX, panY);
    pair("tip", root?.tipX ?? 0, root?.tipY ?? 0);
    num("zoom", (scene.zoom ?? 0) * dt * (1 + 2 * ear.kick * heave()));
    pair("jitter", ...jitter);
    solid?.hang();
    paint(view.trail[1]);
    view.trail.reverse();
    if (cloud && keep < 1) {
      use(cloud);
      audioInputs(colors, tw, th, name);
      if (scene.sim) sampler("swarm", swarm[0].tex, 3);
      if (root) sampler("swarm", segments!, 3);
      pose(scene);
      num("gain", 1 - keep);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, scene.count!);
      gl.disable(gl.BLEND);
    }
    view.fresh = view.entered = false;
  }
  /** Shader Lab borrows the canvas between two pictures, and may need a larger one. */
  let least = { w: 0, h: 0 };
  function room(w: number, h: number) {
    least = { w: Math.max(least.w, w), h: Math.max(least.h, h) };
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
  }
  let ink = "";
  /** A scene beside the one on the screen, for a picture module to read. */
  function aside(name: string, w: number, h: number, dt: number, inks?: number[][]): WebGLTexture | undefined {
    if (!nestable(name)) return;
    // The same scene is not painted twice in one moment.
    if (!inks && mode === name && performance.now() - lastWall < 200) return main.trail[0]?.tex;
    // In colours of its own it is another picture.
    const key = inks ? name + "/" + inks : name;
    let view = others.get(key);
    if (view?.used === ticks) return view.trail[0].tex;
    if (!prepare(name)) return;
    if (!view) others.set(key, (view = unseen()));
    view.used = ticks;
    const k = scenes[name].scale ?? 1;
    sized(view, Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    expose(name, view, view.trail[0].w, view.trail[0].h, dt, inks ?? colorsOf(name, ink));
    return view.trail[0].tex;
  }
  /** Scenes that nobody has read for a while give back their memory. */
  function forgetOthers() {
    for (const [name, view] of others)
      if (ticks - view.used > 240) {
        view.trail.forEach(free);
        others.delete(name);
      }
  }
  /** Paint the faces of the modules. The picture itself need not be showing. */
  function faces(frame: Float32Array | undefined, running: boolean, accent: string) {
    if (gl.isContextLost()) return;
    const wall = performance.now(),
      gone = running ? Math.min(2, (wall - faced) / 1000) : 0,
      dt = Math.min(0.07, gone);
    faced = wall;
    if (mode !== OWN || wall - lastWall > 200) {
      // Another picture is on the screen, and it does the listening.
      if (frame && wall - lastWall > 200) hear(frame, dt, gone);
      if (!patchwork.ready()) return;
      const colors = palette(accent, scenes[OWN].hues);
      ink = accent;
      patchwork.weave(640, 360, dt * direct.speed, { ...ear, heave: heave(), gone }, colors, (w, h) => audioInputs(colors, w, h, OWN));
      forgetOthers();
    }
    if (yours.bench) patchwork.bench(room);
    else if (yours.stage) patchwork.stage(room);
    else {
      least = { w: 0, h: 0 };
      patchwork.faces();
    }
  }
  function draw(
    name: string,
    w: number,
    h: number,
    frame: Float32Array,
    audioTime: number,
    accent: string,
    sketch: (pen: CanvasRenderingContext2D, w: number, h: number) => void,
  ) {
    if (gl.isContextLost()) return;
    const scene = scenes[name];
    const { base, cloud, mover } = programs(name);
    const down = program("shrink", quad, shrink),
      up = program("grow", quad, grow),
      finish = program("lens", quad, lens);
    if (
      !base ||
      !down ||
      !up ||
      !finish ||
      (scene.points && !cloud) ||
      (scene.sim && !mover) ||
      (scene.solid && !solids[scene.solid].prepare())
    )
      return;

    // The audio clock can hold still for a few callbacks on large buffers.
    // Use it only to know whether sound is running, and wall time for motion.
    const wall = performance.now();
    if (audioTime !== lastAudio) {
      if (lastAudio >= 0) moved = wall;
      lastAudio = audioTime;
    }
    const gap = wall - lastWall;
    lastWall = wall;
    const gone = wall - moved < 90 ? Math.min(2, gap / 1000) : 0,
      dt = Math.min(0.07, gone);
    const entered = mode !== name;
    if (entered || previousPalette !== art) {
      previousPalette = art;
      mode = name;
      main.fresh = main.entered = true;
      pace = 16;
      strain = cuts = 0;
    } else if (dt > 0 && gap < 70) {
      pace += (gap - pace) * 0.06;
      strain = pace > 23 ? strain + 1 : 0;
      if (strain > 45) {
        // A browser saving power caps the rate itself. If three steps down do
        // not help, resolution is not the cause, so give the sharpness back.
        if (!cuts) slowest = pace;
        if (cuts === 3 && pace > slowest * 0.9) {
          quality.delete(name);
          rested = wall + 60000;
          cuts = 0;
        } else if (wall > rested) {
          quality.set(name, Math.max(0.45, (quality.get(name) ?? 1) * 0.8));
          cuts++;
        }
        strain = 0;
        pace = 16;
      }
    }
    hear(frame, dt, gone);

    const fit = Math.min(1, Math.sqrt(2.6e6 / (w * h)));
    const width = Math.max(2, Math.round(w * fit)),
      height = Math.max(2, Math.round(h * fit));
    const wide = Math.max(width, least.w),
      high = Math.max(height, least.h);
    if (canvas.width !== wide || canvas.height !== high) {
      canvas.width = wide;
      canvas.height = high;
    }
    const detail = (scene.scale ?? 1) * (quality.get(name) ?? 1);
    const tw = Math.max(2, Math.round(width * detail)),
      th = Math.max(2, Math.round(height * detail));
    if (sized(main, tw, th)) {
      chain.forEach(free);
      chain = [];
      for (let i = 1; i < 8; i++) {
        const cw = tw >> i,
          ch = th >> i;
        if (cw < 4 || ch < 4) break;
        chain.push(target(cw, ch, gl.RGBA16F, gl.LINEAR));
      }
    }
    if (scene.plate) {
      if (paper.width !== tw || paper.height !== th) {
        paper.width = tw;
        paper.height = th;
      }
      const s = tw / w;
      pen.setTransform(s, 0, 0, s, 0, 0);
      pen.clearRect(0, 0, w, h);
      sketch(pen, w, h);
      gl.bindTexture(gl.TEXTURE_2D, plate);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    const colors = colorsOf(name, accent);
    let own: WebGLTexture | undefined;
    if (name === OWN) {
      ink = accent;
      own = patchwork.weave(tw, th, dt * direct.speed, { ...ear, heave: heave(), gone }, colors, (w, h) => audioInputs(colors, w, h));
      if (!own) return;
      forgetOthers();
    }
    expose(name, main, tw, th, dt, colors, own, w, h);
    const { trail } = main;

    use(down);
    let source = trail[0];
    for (const level of chain) {
      pair("res", level.w, level.h);
      sampler("src", source.tex, 0);
      paint(level);
      source = level;
    }
    use(up);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = chain.length - 1; i > 0; i--) {
      pair("res", chain[i - 1].w, chain[i - 1].h);
      num("gain", 0.82);
      sampler("src", chain[i].tex, 0);
      paint(chain[i - 1]);
    }
    gl.disable(gl.BLEND);
    use(finish);
    pair("res", width, height);
    sampler("src", trail[0].tex, 0);
    sampler("halo", (chain[0] ?? trail[0]).tex, 1);
    num("glow", (scene.glow ?? 0.1) * (1 + 0.5 * ear.kick * heave()) * direct.glow);
    num("expose", (scene.expose ?? 1) * direct.glow ** 0.7);
    num("hue", direct.hue * Math.PI * 2);
    num("near", direct.near);
    gl.uniform3fv(uniform("paper"), ground);
    num("seed", Math.floor(seconds * 24) % 97);
    paint(null, width, height);
    return { from: canvas, w: width, h: height };
  }
  /** The graphics card gave up. Everything is made again on a new canvas. */
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    patchwork.lost();
    if (studio?.canvas !== canvas) return;
    studio = undefined;
    card.lost = true;
    if (lives-- > 0) setTimeout(() => (tried = false), 600);
  });
  return { draw, prepare, faces, face: patchwork.face, canvas };
}

/** How many times a lost graphics card is started again. */
let lives = 20;
let studio: { canvas: HTMLCanvasElement } & NonNullable<ReturnType<typeof engine>> | undefined,
  tried = false;
function light() {
  if (tried) return;
  tried = true;
  studio = engine();
  if (studio) card.lost = false;
  // A browser may say no for a while after a page has stalled the graphics card.
  else if (card.lost && lives-- > 0) setTimeout(() => (tried = false), 10000);
}
/** Readies a scene in the background. Always true for the Canvas displays. */
export function prepared(mode: string) {
  if (!cinematic(mode)) return true;
  try {
    light();
    return studio ? studio.prepare(mode) : true;
  } catch {
    return true;
  }
}
/** Paints the faces of the picture modules in sight. */
export function paintFaces(frame: Float32Array | undefined, running: boolean, accent: string) {
  if (!yours.faces.length && !yours.bench && !yours.stage && !yours.playing) return;
  try {
    light();
    studio?.faces(frame, running, accent);
  } catch (e) {
    console.warn("Picture modules unavailable", e);
    studio = undefined;
  }
}
/** The latest small picture of a module, and where in its canvas it is. */
export const pictureOf = (id: string) => studio?.face(id);
/** Without WebGL 2 there is nothing to paint with. */
export const canPaint = () => !tried || !!studio;
/** Paints a scene, or returns false when the Canvas renderer should do it. */
export function cinema(
  c: CanvasRenderingContext2D,
  mode: string,
  frame: Float32Array,
  audioTime: number,
  accent: string,
  sketch: (pen: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  if (!cinematic(mode)) return false;
  try {
    light();
    if (!studio) return false;
    const { width, height } = c.canvas;
    const picture = studio.draw(mode, width, height, frame, audioTime, accent, sketch);
    // While a scene compiles, leave the previous picture on screen.
    if (picture) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "copy";
      c.drawImage(picture.from, 0, picture.from.height - picture.h, picture.w, picture.h, 0, 0, width, height);
      if (scenes[mode].rig) {
        const d = devicePixelRatio;
        c.globalCompositeOperation = "source-over";
        c.scale(d, d);
        scenes[mode].rig!.label(c, width / d, height / d, spectrum);
      }
      c.restore();
    }
    return true;
  } catch (e) {
    console.warn("Cinema unavailable, using Canvas", e);
    studio = undefined;
    return false;
  }
}
