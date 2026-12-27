// The small screens of the portables. All of them share one graphics context and
// one clock, so that many on a table cost about as much as a few. The sound never
// waits for them: when there is much to paint they are painted seldom and small.
import { linear } from "../artPalette";
import { press, type Entry, type Wanted } from "../shaders";
import type { Texts } from "../patch/lab/host";
import { textsOf } from "../patch/lab/host";
import { byHand, written, type Lab } from "../patch/lab/shader";

/** What a shader on a case is told, each from 0 to 1. */
export type Facts = { level: number; strike: number; beat: number; bass: number; mid: number; treble: number; bands?: Float32Array; wave?: Float32Array };
export type Sight = {
  lab: Lab;
  params: Record<string, number>;
  facts: Facts;
  /** From light to dark, as they are in the case. */
  colours: string[];
  saver?: boolean;
};
type State = { time: number; sums: Map<string, number>; past?: Target; next?: Target; wells: Map<number, { now: Target; old: Target }>; live?: { e: Entry; from: Wanted; texts: Texts }; painted: number };
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
export type Painter = { el: HTMLCanvasElement; paint?: (now: number) => void; /** A shader, painted here and shown there. */ sight?: () => Sight | undefined; saver?: () => boolean; /** Lamps and knobs. They are cheap, and always keep up. */ brisk?: boolean; /** Not a screen, so it does not count as one. */ plain?: boolean; /** What to show where nothing can be painted on the graphics card. */ blank?: (now: number) => void };

const all = new Set<Painter>(),
  states = new Map<Painter, State>();
/** For the tests, and for whoever wants to know. */
export const pace = { seen: 0, low: false, painted: 0, contexts: 0, waits: "" };
/** This many at once, and each of them is painted more seldom. */
export const MANY = 4;
let frame = 0,
  turn = 0,
  counted = 0;
const calm = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const inSight = (el: HTMLElement) => {
  if (!el.isConnected || !el.offsetParent) return false;
  const b = el.getBoundingClientRect();
  return b.width > 3 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth;
};
let shown: Painter[] = [];
const last = new Map<Painter, number>();
function loop(now: number) {
  frame = requestAnimationFrame(loop);
  // Which of them can be seen is only looked up now and then.
  if (now - counted > 400) {
    counted = now;
    shown = [...all].filter((p) => inSight(p.el));
    pace.seen = shown.filter((p) => !p.plain).length;
    pace.low = pace.seen > MANY;
  }
  // No more than so many in one frame, the one that has waited longest first.
  let left = pace.low ? 2 : 4;
  for (const p of shown) if (p.brisk && all.has(p) && now - (last.get(p) ?? 0) >= 31) (last.set(p, now), p.paint?.(now));
  for (let i = 0; i < shown.length && left; i++) {
    const p = shown[(turn + i) % shown.length],
      wait = pace.low || p.saver?.() || calm?.matches ? 100 : 31;
    if (p.brisk || !all.has(p) || now - (last.get(p) ?? 0) < wait) continue;
    last.set(p, now);
    left--;
    pace.painted++;
    p.paint?.(now);
    const sight = p.sight?.();
    if (sight && !cast(p, sight, now)) p.blank?.(now);
  }
  turn = shown.length ? (turn + 1) % shown.length : 0;
}
/** Paint this for as long as it is there. What comes back ends it. */
export function painted(p: Painter): () => void {
  all.add(p);
  counted = 0;
  if (all.size === 1) frame = requestAnimationFrame(loop);
  return () => {
    all.delete(p);
    last.delete(p);
    shown = shown.filter((k) => k !== p);
    forget(p);
    if (!all.size) cancelAnimationFrame(frame);
  };
}

// --- on the graphics card ---------------------------------------------------------
const corner = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const film = `#version 300 es
precision highp float; uniform sampler2D src; uniform vec2 res; out vec4 o;
void main(){ vec3 c=max(texture(src,gl_FragCoord.xy/res).rgb-.0015,0.); c=(c*(6.2*c+.5))/(c*(6.2*c+1.7)+.06); o=vec4(c,1); }`;
type GL = WebGL2RenderingContext;
type Shop = { gl: GL; el: HTMLCanvasElement; press: ReturnType<typeof press>; lens: WebGLProgram; nothing: Target; spec: WebGLTexture; wave: WebGLTexture; pad: Target; target: (w: number, h: number) => Target; free: (t?: Target) => void };
let shop: Shop | undefined,
  refused = false;
function open(): Shop | undefined {
  if (shop || refused) return shop;
  const el = document.createElement("canvas"),
    gl = el.getContext("webgl2", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return void (refused = true);
  pace.contexts++;
  const deep = !!gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("OES_texture_float_linear");
  const texture = () => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return tex;
  };
  const target = (w: number, h: number): Target => {
    gl.activeTexture(gl.TEXTURE0);
    const tex = texture(),
      fbo = gl.createFramebuffer()!;
    gl.texStorage2D(gl.TEXTURE_2D, 1, deep ? gl.RGBA16F : gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const strip = (w: number) => {
    const tex = texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, w, 1);
    return tex;
  };
  const lens = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, corner], [gl.FRAGMENT_SHADER, film]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(lens, s);
  }
  gl.linkProgram(lens);
  gl.bindVertexArray(gl.createVertexArray());
  const made: Shop = { gl, el, lens, target, nothing: target(1, 1), pad: target(320, 180), spec: strip(224), wave: strip(512), press: press(gl, corner, { use: (e) => gl.useProgram(e.id) }), free: (t) => t && (gl.deleteTexture(t.tex), gl.deleteFramebuffer(t.fbo)) };
  el.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    made.press.lost();
    states.clear();
    shop = undefined;
    // The card is given a moment to come back, and is not asked for ever.
    refused = true;
    if (pace.contexts < 4) setTimeout(() => (refused = false), 1500);
  });
  return (shop = made);
}
function forget(p: Painter) {
  const s = states.get(p);
  if (!s) return;
  states.delete(p);
  shop?.free(s.past);
  shop?.free(s.next);
  for (const w of s.wells.values()) (shop?.free(w.now), shop?.free(w.old));
}
const ears = ["bass", "mid", "treble"] as const;
/** Says whether there is a picture, or one on its way. */
function cast(p: Painter, sight: Sight, now: number): boolean {
  const k = open();
  if (!k || k.gl.isContextLost()) return false;
  const { gl } = k,
    { lab } = sight,
    w = written(lab);
  // Written by hand, from a file, and nobody has said yes to it: it is not run.
  if ((lab.guest && byHand(lab)) || (lab.mode === "graph" && w.wrong)) return false;
  let s = states.get(p);
  if (!s) states.set(p, (s = { time: 0, sums: new Map(), wells: new Map(), painted: now }));
  const dt = Math.min(0.2, (now - s.painted) / 1000);
  s.painted = now;
  s.time += dt;
  const knobs = lab.mode === "graph" ? w.knobs : [],
    want: Wanted = { texts: textsOf(lab), knobs, params: sight.params, loops: false };
  for (const q of knobs) if (q.rate) s.sums.set(q.name, (s.sums.get(q.name) ?? 0) + dt * (q.param ? (sight.params[q.param] ?? 0) : q.value[0]));
  // Colours of the case, and what is heard.
  const colours = sight.colours.slice(0, 6).map(linear);
  gl.activeTexture(gl.TEXTURE0);
  const { bands, wave } = sight.facts;
  gl.bindTexture(gl.TEXTURE_2D, k.spec);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 224, 1, gl.RED, gl.FLOAT, bands?.length === 224 ? bands : silence);
  gl.bindTexture(gl.TEXTURE_2D, k.wave);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RED, gl.FLOAT, wave?.length === 512 ? wave : flat);
  const bind = (e: Entry, from: Wanted, W: number, H: number, frames: number, pass: number) => {
    gl.useProgram(e.id);
    const at = (name: string) => {
        let u = e.at.get(name);
        if (u === undefined) e.at.set(name, (u = gl.getUniformLocation(e.id, name)));
        return u;
      },
      num = (name: string, v: number) => gl.uniform1f(at(name), v);
    let unit = 0;
    const tex = (name: string, t: WebGLTexture) => {
      const u = at(name);
      if (!u) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u, unit++);
    };
    gl.uniform2f(at("resolution"), W, H);
    num("time", s!.time);
    num("frames", frames);
    gl.uniform3f(at("pointer"), 0, 0, 0);
    for (const name of ears) num(name, sight.facts[name]);
    num("loud", sight.facts.level);
    num("hit", sight.facts.strike);
    num("beat", sight.facts.beat);
    gl.uniform3fv(at("inks"), Array.from({ length: 6 }, (_, i) => colours[i % colours.length]).flat());
    num("inkCount", colours.length);
    tex("spec", k.spec);
    tex("wave_", k.wave);
    tex("past", s!.past?.tex ?? k.nothing.tex);
    // Pictures from the patch do not reach a case, so they are dark.
    for (const q of ["in", "b", "x1", "x2", "x3", "x4"]) (num("wired_" + q, 0), tex(q + "_", k.nothing.tex));
    gl.uniform1i(at("pass_"), pass);
    for (let n = 1; n < 5; n++) {
      const well = s!.wells.get(n);
      tex(`buf${n}_`, (n === pass ? undefined : well?.now.tex) ?? k.nothing.tex);
      tex(`old${n}_`, well?.old.tex ?? k.nothing.tex);
    }
    for (const [name, v] of Object.entries(from.params)) num(name, v);
    for (const q of from.knobs) k.press.set(e, q, q.rate ? [s!.sums.get(q.name) ?? 0] : q.value);
  };
  const onto = (t: Target, W = t.w, H = t.h) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const e = k.press.ask(want.texts.paint);
  k.press.trial(e, (W, H) => {
    for (const q of [...want.texts.passes, { n: 0, times: 1, lines: 0 }]) {
      const [a, b] = q.lines ? [Math.ceil(W / 2), Math.ceil(H / 2)] : [W, H];
      bind(e, want, a, b, 1, q.n);
      for (let i = 0; i < q.times; i++) onto(k.pad, a, b);
    }
  });
  if (e.state === "fine") s.live = { e, from: want, texts: want.texts };
  pace.waits = e.state;
  if (s.live?.e.state === "heavy") s.live = undefined;
  if (pace.painted % 240 === 0) k.press.sweep(new Set([...states.values()].flatMap((q) => (q.live ? [q.live.e] : []))));
  if (!s.live) return e.state !== "heavy" && e.state !== "wrong";
  // As sharp as it is seen, and never larger than a small screen has to be.
  const box = p.el.getBoundingClientRect(),
    most = pace.low || sight.saver ? 180 : 480,
    W = Math.max(8, Math.round(Math.min(most, box.width * Math.min(2, devicePixelRatio)))),
    H = Math.max(8, Math.round((W * p.el.clientHeight) / Math.max(1, p.el.clientWidth)));
  if (s.next?.w !== W || s.next.h !== H) (k.free(s.next), k.free(s.past), (s.next = k.target(W, H)), (s.past = k.target(W, H)));
  gl.disable(gl.BLEND);
  const passes = s.live.texts.passes;
  for (const [n, well] of s.wells) if (!passes.some((q) => q.n === n)) (k.free(well.now), k.free(well.old), s.wells.delete(n));
  for (const { n, times } of passes) {
    // Simulations are kept at the size of the screen here. They are small enough as it is.
    let well = s.wells.get(n);
    if (well?.now.w !== W || well.now.h !== H) (k.free(well?.now), k.free(well?.old), s.wells.set(n, (well = { now: k.target(W, H), old: k.target(W, H) })));
    for (let i = 0; i < times; i++) {
      [well.now, well.old] = [well.old, well.now];
      bind(s.live.e, s.live.from, W, H, Math.max(0.2, dt * 60) / times, n);
      onto(well.now);
    }
  }
  bind(s.live.e, s.live.from, W, H, Math.max(0.2, dt * 60), 0);
  onto(s.next);
  k.press.watch(s.live.e);
  if (k.el.width < W || k.el.height < H) (k.el.width = Math.max(k.el.width, W)), (k.el.height = Math.max(k.el.height, H));
  gl.useProgram(k.lens);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, s.next.tex);
  gl.uniform1i(gl.getUniformLocation(k.lens, "src"), 0);
  gl.uniform2f(gl.getUniformLocation(k.lens, "res"), W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  [s.past, s.next] = [s.next, s.past];
  if (p.el.width !== W || p.el.height !== H) [p.el.width, p.el.height] = [W, H];
  const c = p.el.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "copy";
  c.drawImage(k.el, 0, k.el.height - H, W, H, 0, 0, W, H);
  c.globalCompositeOperation = "source-over";
  return true;
}
const silence = new Float32Array(224),
  flat = new Float32Array(512);
