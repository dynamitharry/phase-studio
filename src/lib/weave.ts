// Paints the pictures that are patched together from modules. Every module is
// one pass on the graphics card, and reads what the modules before it painted.
import { common } from "./scenes";
import { modules } from "./patch/modules";
import { looks } from "./patch/pictures";

export type Thread = {
  id: string;
  type: string;
  off?: boolean;
  /** Which module is patched into each picture socket. */
  from: Record<string, string>;
  values: Record<string, number>;
  /** How hard something has struck since last time. Without a cable it is
   *  undefined, and the module follows the beat of the whole mix. */
  strike?: number;
  /** Pitch, age in seconds, force and a number of its own, for each note. */
  notes?: number[];
  text?: string;
  photo?: ImageBitmap | HTMLVideoElement;
  /** The painted scene to read. */
  scene?: string;
  /** Colours of its own, in linear light. */
  inks?: number[][];
  /** The only track it hears. */
  sound?: string;
};
/** The patch tells what to paint. The engine paints it when it is time. */
export const yours = {
  threads: [] as Thread[],
  /** The module whose picture is shown, if any. */
  out: "",
  /** The faces in sight, which want a small copy of their picture. */
  faces: [] as string[],
};

type GL = WebGL2RenderingContext;
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Program = { id: WebGLProgram; at: Map<string, WebGLUniformLocation | null> };
type Tools = {
  program: (name: string, vertex: string, fragment: string) => Program | undefined;
  use: (p: Program) => void;
  uniform: (name: string) => WebGLUniformLocation | null;
  sampler: (name: string, tex: WebGLTexture, unit: number) => void;
  target: (w: number, h: number, format: number, filter: number) => Target;
  free: (t: Target) => void;
  paint: (t: Target) => void;
  /** Paint a whole scene on the side, or answer with nothing while it is made ready. */
  scene: (name: string, w: number, h: number, dt: number, inks?: number[][]) => WebGLTexture | undefined;
  /** Hear one track alone for the module that is painted now. */
  only: (track: string) => { kick: number; loud: number };
};
const INKS = 6;
const NOTES = 24,
  CELL = { w: 256, h: 150, across: 6 };

const quad = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const head = `#version 300 es
precision highp float; precision highp sampler2D;
`;
function source(type: string) {
  const m = modules[type],
    look = looks[type];
  return `${head}${common}
uniform float hit,push,phase,beat,ratio,many,wired_in,wired_b,wired_by;
uniform vec3 inks[${INKS}]; uniform float inkCount;
uniform vec4 note[${NOTES}]; uniform sampler2D in_,b_,by_,c_,d_,past,sheet;
${m.params.map((a) => `uniform float v_${a.key};`).join("\n")}
out vec4 light;
// Round through all the colours, and back to the first one.
vec3 tone(float t){ int n=int(inkCount+.5); t=fract(t)*float(n); int i=min(int(t),n-1); return mix(inks[i],inks[(i+1)%n],smoothstep(0.,1.,t-float(i))); }
float sq(float x){ return x*x; }
vec2 flat_(vec2 p){ return p/ext()*.5+.5; }
// Outside its edges a picture goes on as in a mirror.
vec2 fold(vec2 u){ return 1.-abs(mod(u,2.)-1.); }
vec4 from(vec2 p){ return wired_in>.5?texture(in_,fold(flat_(p))):vec4(0); }
vec4 above(vec2 p){ return wired_b>.5?texture(b_,fold(flat_(p))):vec4(0); }
vec4 by(vec2 p){ return wired_by>.5?texture(by_,fold(flat_(p))):vec4(0); }
vec4 only(vec2 p){ vec2 u=flat_(p),d=smoothstep(vec2(.5),vec2(.5)-fwidth(u)*1.5,abs(u-.5)); return texture(in_,u)*d.x*d.y*wired_in; }
vec4 before(vec2 p){ return texture(past,flat_(p)); }
${look.paint}
void main(){
  float s=2./min(res.x,res.y); vec2 p=(gl_FragCoord.xy*2.-res)/min(res.x,res.y);
  vec4 c=${look.fine ? "(image(p+vec2(.125,.375)*s)+image(p+vec2(-.375,.125)*s)+image(p+vec2(.375,-.125)*s)+image(p+vec2(-.125,-.375)*s))*.25" : "image(p)"};
  light=clamp(c,vec4(0),vec4(60,60,60,1));
  if(any(isnan(light))||any(isinf(light))) light=vec4(0);
}`;
}
const copying = `${head}uniform sampler2D src; uniform vec2 res; out vec4 o; void main(){ o=texture(src,gl_FragCoord.xy/res); }`;
// Small copies for the faces of the modules, with the film curve of the lens.
const small = `${head}uniform sampler2D src; uniform vec2 at,res,crop; out vec4 o;
void main(){ vec2 u=((gl_FragCoord.xy-at)/res-.5)*crop+.5; vec3 c=max(texture(src,u).rgb-.0015,0.); c=(c*(6.2*c+.5))/(c*(6.2*c+1.7)+.06); o=vec4(c,1); }`;

type State = { phase: number; hit: number; env: number; sheet?: WebGLTexture; ratio: number; shown?: string | ImageBitmap | HTMLVideoElement; at?: number };

/** Everything before a module, in the order it has to be painted. */
export function order(threads: Thread[], out?: string): Thread[] {
  const known = new Map(threads.map((t) => [t.id, t])),
    done = new Set<string>(),
    list: Thread[] = [];
  const visit = (id: string) => {
    const t = known.get(id);
    if (!t || done.has(id)) return;
    done.add(id);
    Object.values(t.from).forEach(visit);
    list.push(t);
  };
  if (out) visit(out);
  else threads.forEach((t) => visit(t.id));
  return list;
}

export function weaver(gl: GL, tools: Tools, canvas: HTMLCanvasElement) {
  const { program, use, uniform, sampler, target, free, paint, scene, only } = tools;
  const num = (name: string, v: number) => gl.uniform1f(uniform(name), v);
  const states = new Map<string, State>();
  let spare: Target[] = [];
  let held = new Map<string, Target>(),
    memory = new Map<string, Target>(),
    pictures = new Map<string, Target>();
  const nothing = target(1, 1, gl.RGBA16F, gl.LINEAR);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const atlas = document.createElement("canvas"),
    slots = new Map<string, number>(),
    drawn = new Set<string>();
  let turn = 0;

  const programFor = (type: string) => program("yours/" + type, quad, source(type));
  function borrow(w: number, h: number) {
    const i = spare.findIndex((t) => t.w === w && t.h === h);
    return i < 0 ? target(w, h, gl.RGBA16F, gl.LINEAR) : spare.splice(i, 1)[0];
  }
  function state(id: string) {
    let s = states.get(id);
    if (!s) states.set(id, (s = { phase: 0, hit: 0, env: 0, ratio: 1 }));
    return s;
  }
  let fonts = 0;
  document.fonts?.load('850 200px "Bricolage Grotesque Variable"').catch(() => {});
  document.fonts?.addEventListener?.("loadingdone", () => fonts++);
  /** A film is sent to the graphics card once for every picture in it. */
  function film(from: HTMLVideoElement, s: State) {
    if (from.readyState < 2 || !from.videoWidth) return;
    const fresh = s.shown !== from || !s.sheet;
    if (!fresh && s.at === from.currentTime) return;
    if (fresh) {
      if (s.sheet) gl.deleteTexture(s.sheet);
      s.sheet = gl.createTexture()!;
      s.shown = from;
    }
    s.at = from.currentTime;
    s.ratio = from.videoWidth / from.videoHeight;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.sheet!);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (!fresh) return;
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  /** Words and photographs become textures when they change. */
  function dress(t: Thread, s: State) {
    if (t.photo instanceof HTMLVideoElement) return film(t.photo, s);
    if (t.type === "vCamera") s.ratio = 0;
    if (t.type !== "vLetters" && t.type !== "vPhoto") return;
    const wanted = t.type === "vLetters" ? `${fonts}/${t.text ?? ""}` : t.photo;
    if (s.shown === wanted && s.sheet) return;
    let from: TexImageSource | undefined = t.photo;
    if (t.type === "vLetters") {
      const c = document.createElement("canvas"),
        pen = c.getContext("2d")!,
        font = `850 200px ${getComputedStyle(document.documentElement).getPropertyValue("--display") || "sans-serif"}`;
      pen.font = font;
      const words = (t.text ?? "").trim() || " ";
      const size = pen.measureText(words),
        tall = 190,
        room = 44,
        fit = Math.min(1, 4000 / (size.width + room));
      c.width = Math.max(8, Math.ceil((size.width + room) * fit));
      c.height = Math.ceil(tall * fit);
      pen.scale(fit, fit);
      pen.font = font;
      pen.fillStyle = "#fff";
      pen.textBaseline = "alphabetic";
      const box = pen.measureText(/[gjpqyåäöÅÄÖ]/.test(words) ? words : "H");
      const high = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
      const squeeze = Math.min(1, (tall - 16) / high);
      pen.translate(room / 2, tall / 2);
      pen.scale(1, squeeze);
      pen.fillText(words, 0, high / 2 - box.actualBoundingBoxDescent);
      from = c;
    }
    if (s.sheet) gl.deleteTexture(s.sheet);
    s.sheet = undefined;
    s.shown = wanted;
    if (!from) return;
    s.sheet = gl.createTexture()!;
    s.ratio = (from as { width: number }).width / (from as { height: number }).height;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.sheet);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Follow the module that really paints, past any that are bypassed. */
  function real(id: string | undefined, known: Map<string, Thread>): string | undefined {
    for (let k = 0; id && k < 200; k++) {
      const t = known.get(id);
      if (!t) return;
      if (!t.off) return id;
      id = t.from.in;
    }
  }
  function ready() {
    let all = true;
    for (const t of yours.threads) if (!t.off && !programFor(t.type)) all = false;
    return all && !!program("yours/small", quad, small) && !!program("yours/copy", quad, copying);
  }

  /** Paint every module once. Answers with the picture to show. */
  function weave(w: number, h: number, dt: number, ear: { kick: number; loud: number; mid: number; heave: number }, colors: number[][], listen: (w: number, h: number) => void) {
    const known = new Map(yours.threads.map((t) => [t.id, t])),
      out = real(yours.out, known),
      previews = yours.faces.length > 0;
    // For the faces every picture is kept. In fullscreen only what is shown is
    // painted, and each buffer is used again as soon as it has been read.
    const list = order(yours.threads, previews ? undefined : out).filter((t) => !t.off);
    if (!ready()) return pictures.get(out ?? "")?.tex;
    for (const t of held.values()) spare.push(t);
    held = new Map();
    pictures = new Map();
    spare = spare.filter((t) => (t.w <= w && t.h <= h && t.w * 2 > w) || (free(t), false));
    const reads = new Map<string, number>();
    const sources = new Map(list.map((t) => [t.id, Object.entries(t.from).map(([port, id]) => [port, real(id, known)] as const).filter((e): e is readonly [string, string] => !!e[1])]));
    for (const l of sources.values()) for (const [, id] of l) reads.set(id, (reads.get(id) ?? 0) + 1);
    gl.disable(gl.BLEND);
    for (const t of list) {
      const s = state(t.id),
        look = looks[t.type];
      const awake = Math.min(1, ear.loud * 5);
      // How much of a strike goes into the size. The light has all of it.
      const push = ear.heave * (t.values.pulse ?? 1);
      s.phase += dt * (t.values.speed ?? 0) * awake * (0.85 + 0.5 * ear.loud + 0.7 * s.hit * push);
      const strike = t.strike;
      if (strike === undefined) s.hit = ear.kick * 0.6;
      else {
        s.env = Math.max(s.env, strike);
        t.strike = 0;
        s.env *= Math.exp(-dt * 5.5);
        s.hit += (s.env - s.hit) * (dt ? 1 - Math.exp(-dt * 45) : 0);
      }
      dress(t, s);
      // A scene is a picture in itself, painted here before it is read.
      const stage = t.scene ? scene(t.scene, w, h, dt, t.inks) : undefined;
      if (t.type === "vScene") s.ratio = stage ? 1 : 0;
      const k = look.scale ?? 1,
        a = Math.max(2, Math.round(w * k)),
        b = Math.max(2, Math.round(h * k));
      const to = borrow(a, b);
      if (look.loops) {
        // What it remembers follows along when the picture changes size.
        const old = memory.get(t.id);
        if (!old || old.w !== a || old.h !== b) {
          const next = target(a, b, gl.RGBA16F, gl.LINEAR);
          use(program("yours/copy", quad, copying)!);
          gl.uniform2f(uniform("res"), a, b);
          sampler("src", (old ?? nothing).tex, 0);
          paint(next);
          if (old) free(old);
          memory.set(t.id, next);
        }
      }
      gl.disable(gl.BLEND);
      use(programFor(t.type)!);
      listen(a, b);
      const alone = t.sound === undefined ? undefined : only(t.sound);
      if (alone && strike === undefined) s.hit = alone.kick * 0.6;
      const inks = t.inks ?? colors;
      gl.uniform3fv(uniform("inks"), Array.from({ length: INKS }, (_, i) => inks[i % inks.length]).flat());
      num("inkCount", Math.min(INKS, inks.length));
      if (t.inks) for (let i = 0; i < 3; i++) gl.uniform3fv(uniform("ABC"[i]), inks[i % inks.length]);
      num("hit", s.hit);
      num("push", s.hit * push);
      num("phase", s.phase);
      num("beat", dt * 60);
      num("ratio", s.ratio);
      for (const [key, v] of Object.entries(t.values)) num("v_" + key, v);
      const wired = new Map(sources.get(t.id));
      let unit = 3;
      for (const port of ["in", "b", "by", "c", "d"]) {
        const id = wired.get(port);
        const tex = id ? pictures.get(id)?.tex : undefined;
        num("wired_" + port, tex ? 1 : 0);
        sampler(port + "_", tex ?? nothing.tex, unit++);
      }
      sampler("past", memory.get(t.id)?.tex ?? nothing.tex, unit++);
      sampler("sheet", stage ?? s.sheet ?? nothing.tex, unit++);
      if (t.notes) {
        const data = new Float32Array(NOTES * 4);
        data.set(t.notes.slice(0, NOTES * 4));
        gl.uniform4fv(uniform("note"), data);
        num("many", Math.min(NOTES, t.notes.length / 4));
      }
      paint(to);
      pictures.set(t.id, to);
      if (look.loops && dt > 0) {
        // The new picture is remembered, and the old memory becomes a buffer.
        const old = memory.get(t.id)!;
        memory.set(t.id, to);
        spare.push(old);
      } else held.set(t.id, to);
      if (!previews)
        for (const [, id] of sources.get(t.id)!) {
          const left = reads.get(id)! - 1;
          reads.set(id, left);
          const done = held.get(id);
          if (!left && done && id !== out) {
            held.delete(id);
            spare.push(done);
          }
        }
    }
    // Modules that are gone leave nothing behind.
    for (const [id, s] of states)
      if (!known.has(id)) {
        if (s.sheet) gl.deleteTexture(s.sheet);
        states.delete(id);
        slots.delete(id);
        drawn.delete(id);
      }
    for (const [id, t] of memory)
      if (!known.has(id)) {
        free(t);
        memory.delete(id);
      }
    return (out ? pictures.get(out) : undefined)?.tex ?? nothing.tex;
  }
  /** Copy a few faces at a time to an ordinary canvas. They take turns. */
  function faces(rounds = 3) {
    const wanted = yours.faces.filter((id) => pictures.has(id)),
      view = program("yours/small", quad, small);
    if (!wanted.length || !view) return;
    if (canvas.width < CELL.w || canvas.height < CELL.h) [canvas.width, canvas.height] = [CELL.w * 2, CELL.h * 2];
    const across = Math.floor(canvas.width / CELL.w),
      down = Math.floor(canvas.height / CELL.h);
    for (const id of wanted)
      if (!slots.has(id)) {
        const used = new Set(slots.values());
        let i = 0;
        while (used.has(i)) i++;
        slots.set(id, i);
      }
    const rows = Math.ceil((Math.max(...slots.values()) + 1) / CELL.across);
    if (atlas.width !== CELL.w * CELL.across || atlas.height < rows * CELL.h) {
      atlas.width = CELL.w * CELL.across;
      atlas.height = rows * CELL.h;
      drawn.clear();
    }
    const c = atlas.getContext("2d")!;
    c.globalCompositeOperation = "copy";
    let left = Math.min(wanted.length, across * down * rounds);
    for (let round = 0; round < rounds && left > 0; round++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      use(view);
      const batch: [string, number, number][] = [];
      for (let i = 0; i < across * down && left > 0; i++, left--) {
        const id = wanted[turn++ % wanted.length],
          t = pictures.get(id)!,
          x = (i % across) * CELL.w,
          y = Math.floor(i / across) * CELL.h;
        gl.viewport(x, y, CELL.w, CELL.h);
        sampler("src", t.tex, 0);
        gl.uniform2f(uniform("at"), x, y);
        gl.uniform2f(uniform("res"), CELL.w, CELL.h);
        const wide = t.w / t.h,
          cell = CELL.w / CELL.h;
        gl.uniform2f(uniform("crop"), wide > cell ? cell / wide : 1, wide > cell ? 1 : wide / cell);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        batch.push([id, x, canvas.height - y - CELL.h]);
      }
      for (const [id, x, y] of batch) {
        const at = slots.get(id)!,
          X = (at % CELL.across) * CELL.w,
          Y = Math.floor(at / CELL.across) * CELL.h;
        c.save();
        c.beginPath();
        c.rect(X, Y, CELL.w, CELL.h);
        c.clip();
        c.drawImage(canvas, x, y, CELL.w, CELL.h, X, Y, CELL.w, CELL.h);
        c.restore();
        drawn.add(id);
      }
    }
  }
  function face(id: string) {
    const at = slots.get(id);
    if (at === undefined || !drawn.has(id)) return;
    return { from: atlas, x: (at % CELL.across) * CELL.w, y: Math.floor(at / CELL.across) * CELL.h, w: CELL.w, h: CELL.h };
  }
  return { weave, faces, face, ready };
}
