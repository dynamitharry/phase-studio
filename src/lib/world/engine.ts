// Moves and paints the worlds in a patch. Every module has one world of its own,
// with its own bodies and its own clock, however many places it is shown in.
import type { Cues } from "../patch/world/director";
import { valuesOf, fieldsOf, heavens, kindOf, reliefs, isShape as isKind, triggers, AIR, CAMERA, grains, skins, threads as strands, type Thing, type World } from "../patch/world/world";
import { add, chances, inverse, lightOf, look, moved, mul, ortho, placed, shot, times, unit, NEAR, type Eye, type Mat, type Shot, type Vec } from "./maths";
import { MOST as MOST_FORCES, type Force, type Wave } from "./forces";
import { chained, ears, hear, times as repeats, type Ears, type Step as Link } from "./chain";
import { capsule, coarseOf, fineOf, meshOf, roundOf, skinOf, twig, type Mesh } from "./meshes";
import { cut, haul, MOST_TIES, PIECES, strung, type Ends, type Snap, type Tie } from "./ties";
import { WALLS, wallOf, type Wall } from "./walls";
import { layout } from "./layout";
import { ballNet, restart, sheetNet, spread, step as spring, strike as beat, type Net } from "./springs";
import { flow, pour, sized, type Drops } from "./drops";
import { dropsOf, fill, fly, lift as buoy, pageOf, press, SPAN, splash, upright, wash, type Bulk, type Water } from "./water";
import { bodiesOf, branches, bud, culture, divide, grow, live, MOST_CELLS, MOST_PARTS, MOST_TIPS, release, seedling, sporesOf, type Birth, type Cells, type Growth, type Habit, type Life } from "./alive";
import { wordOf } from "./letters";
import { bodies, bodiesReady, failed, matOf, MOST_BODIES, quatOf, type Bodies, type Hit, type Quat, type Shape } from "./bodies";
import type { Landing } from "./chimes";
import { darkroom } from "../film";
import * as gls from "./glsl";

/** A strike that has been noticed, and has not been used yet. */
export type Stroke = { port: string; force: number; at: number };
export type Play = {
  world: World;
  /** The knobs in Patch, as they stand this moment. */
  params: Record<string, number>;
  /** Taken out one by one. What is here has never been used. */
  strokes: Stroke[];
  /** When this changes everything begins again. */
  epoch: string;
  /** When this changes a new section has begun. */
  place: string;
  /** Whether time passes. */
  going: boolean;
  models: (name: string) => Mesh | undefined;
  /** Told when a body that makes a sound lands. */
  land?: (l: Landing) => void;
  /** Its music goes somewhere, so everything that lands is told of, and time passes also when nobody looks. */
  plays?: boolean;
  /** Where these things are is written here, once for every picture. */
  watch?: { ids: string[]; seen: Map<string, Pose> };
  /** What Director says about this moment. */
  cues?: Cues;
  /** What is heard now. */
  ear?: { loud: number; kick: number; bass: number; mid: number; air: number };
};
/** Stands for the camera among the things that are followed. */
export const EYE = "@eye";
export type Pose = { at: Vec; /** How far it has turned, 0 to 1. */ turn: number; speed: number };
export type Report = {
  /** How many strikes each socket has had since the world began. */
  struck: Record<string, number>;
  /** The number of times it has begun again. */
  begun: number;
  grains: number;
  /** Copies of shapes that are painted. */
  copies: number;
  /** Solid shapes that soft things could meet, also those there is no room for. */
  solids: number;
  /** Ties that hold, and those that are broken. */
  tied: number;
  snapped: number;
  bodies: number;
  awake: number;
  quality: number;
  /** Milliseconds this computer needs to work out one picture. */
  cost: number;
  note: string;
  /** Which camera the picture is filmed from: the camera itself, or a shot. */
  shot: string;
  /** How many landings have been heard. */
  landed: number;
  /** Pieces of what grows, and cells. */
  alive: number;
};
export type Bench = {
  id: string;
  view?: HTMLCanvasElement;
  /** Where to look from while editing. Without it the camera of the world is used. */
  eye?: Eye;
  /** Filled in here, so that the editor knows where things are. */
  places: Map<string, Mat>;
  shot?: Shot;
  report?: Report;
  /** Only this thing is shown, under one lamp that can be moved. */
  alone?: { id: string; lamp: Vec };
  /** The chain of this thing is shown up to and with this step. */
  upto?: { id: string; mod: string };
  /** A moment to look at while the music is still: a section, and cycles into it. */
  peek?: { index: number; at: number };
  /** Director is open. */
  directs?: boolean;
  /** Where the music is. Filled in by Patch. */
  where?: { index: number; at: number };
};
/** What goes into painting that is not part of the world. */
export type Around = { skins: (WebGLTexture | undefined)[] };

type GL = WebGL2RenderingContext;
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Program = { id: WebGLProgram };
type Tools = {
  program: (name: string, vertex: string, fragment: string) => any;
  use: (p: any) => void;
  uniform: (name: string) => WebGLUniformLocation | null;
  sampler: (name: string, tex: WebGLTexture, unit: number) => void;
};
const STEP = 1 / 120,
  SIDE = 8;
type Drawn = { vao: WebGLVertexArrayObject; put: WebGLBuffer; mesh: Mesh; own?: WebGLBuffer; mats: Float32Array; count: number; room: number; alive: boolean };
type Dust = { side: number; now: Page2; old: Page2; home: WebGLTexture; key: string; fresh: boolean; rows: number };
type Page2 = { fbo: WebGLFramebuffer; tex: [WebGLTexture, WebGLTexture] };
/** The path of every thread, with the newest moment in row `first`. */
type Trail = { tex: WebGLTexture; fbo: WebGLFramebuffer; wide: number; first: number; since: number; fresh: boolean };
/** A skin that changes by itself. */
type Pattern = { pages: Target[]; show: Target; now: number; due: number; fresh: boolean; seeds: [number, number][]; next: () => number; start: number };
type Burst = { thing: string; age: number; seed: number; put: Mat; force: number };
type State = {
  epoch: string;
  place: string;
  wall: number;
  left: number;
  clock: number;
  sums: Map<string, number>;
  waves: Wave[];
  bursts: Burst[];
  dust: Map<string, Dust>;
  nets: Map<string, { net: Net; key: string }>;
  trails: Map<string, Trail>;
  drops: Map<string, { d: Drops; key: string }>;
  /** There is one sea at most. */
  sea?: { id: string; w: Water; tex: WebGLTexture };
  upto?: Bench["upto"];
  ears: Ears;
  /** Sixtieths of a second that have not been heard yet. */
  listened: number;
  ties: Map<string, { key: string; list: Tie[] }>;
  /** When a body last lay on something soft. */
  soft: Map<string, number>;
  /** How much of a flash is left, for one shape or for all. */
  flashes: Map<string, { rim: number; glow: number; deep: number }>;
  growths: Map<string, Growth>;
  cells: Map<string, Cells>;
  pattern?: Pattern;
  /** Which shot is on, and the one it comes from. */
  film: { at: number; was?: Eye; since: number; takes: number };
  drawn: Map<string, Drawn>;
  sparks: Map<string, { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; key: string; count: number }>;
  bodies?: Bodies;
  shapes: string;
  jolt: number;
  pace: number;
  strain: number;
  quality: number;
  report: Report;
  now?: Map<string, Now>;
  /** What is left out is still a form that others can take. */
  forms: Map<string, Now>;
  lights?: { at: Vec[]; ink: number[]; through: string };
};
type Now = { t: Thing; v: Record<string, any>; m: Mat };
const tiers = [
  { dust: 0.3, shade: 1024, mirror: false, steps: 44, cloth: 0.6 },
  { dust: 0.6, shade: 1024, mirror: true, steps: 64, cloth: 0.85 },
  { dust: 1, shade: 2048, mirror: true, steps: 90, cloth: 1 },
];

const ROWS = 64,
  WAITS = "falls when struck",
  CUTOUTS = ["nothing", "blinds", "a window", "leaves"];
/** A letter in a word is a shape of its own, made for the moment. */
const isShape = (t: { type: string }) => t.type === "letter" || (t.type !== "words" && isKind(t));
const turns = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
/** From one place to look from to another, the short way round. */
function between(a: Eye, b: Eye, k: number): Eye {
  const e = k * k * (3 - 2 * k),
    m = (x: number, y: number) => x + (y - x) * e;
  return { orbit: a.orbit + turns(b.orbit - a.orbit) * e, tilt: m(a.tilt, b.tilt), far: a.far * (b.far / a.far) ** e, lens: m(a.lens, b.lens), aim: [0, 1, 2].map((i) => m(a.aim[i], b.aim[i])) as Vec, flat: b.flat };
}

export function worlds(gl: GL, tools: Tools) {
  const { program, use, uniform, sampler } = tools;
  const states = new Map<string, State>(),
    rooms = [darkroom(gl), darkroom(gl)],
    solid = new Map<Mesh, { buffer: WebGLBuffer; tint?: WebGLBuffer; used: number }>();
  let tick = 0;
  const num = (name: string, v: number) => gl.uniform1f(uniform(name), v),
    int = (name: string, v: number) => gl.uniform1i(uniform(name), v),
    vec3 = (name: string, v: ArrayLike<number>) => gl.uniform3fv(uniform(name), v as number[]),
    mat = (name: string, m: Mat) => gl.uniformMatrix4fv(uniform(name), false, m);
  const plain = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, plain);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const usual = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject;
  const shades = new Map<number, { tex: WebGLTexture; fbo: WebGLFramebuffer }>();
  function shadeOf(size: number) {
    let s = shades.get(size);
    if (!s) {
      s = rooms[0].page(size, size, gl.DEPTH_COMPONENT24, gl.LINEAR, true);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      shades.set(size, s);
    }
    return s;
  }
  let plainShade: WebGLTexture | undefined;
  const depths = new Map<string, { tex: WebGLTexture; fbo: WebGLFramebuffer }>();

  const list = {
    body: () => program("world/body", gls.bodyVertex, gls.bodyPaint),
    bodyShade: () => program("world/body/shade", gls.bodyVertex, gls.bodyShade),
    move: () => program("world/dust/move", gls.quad, gls.dustStep),
    dust: () => program("world/dust", gls.dustVertex, gls.dustPaint),
    dustShade: () => program("world/dust/shade", gls.dustShade, gls.dustShadePaint),
    keep: () => program("world/threads/keep", gls.quad, gls.threadKeep),
    threads: () => program("world/threads", gls.threadVertex, gls.threadPaint),
    threadShade: () => program("world/threads/shade", gls.threadShade, gls.threadShadePaint),
    liquid: () => program("world/liquid", gls.quad, gls.liquidPaint),
    water: () => program("world/water", gls.waterVertex, gls.waterPaint),
    pipes: () => program("world/pipes", gls.pipeVertex, gls.bodyPaint),
    pipeShade: () => program("world/pipes/shade", gls.pipeVertex, gls.bodyShade),
    pattern: () => program("world/pattern", gls.quad, gls.patternStep),
    patternShow: () => program("world/pattern/show", gls.quad, gls.patternPaint),
    beams: () => program("world/beams", gls.quad, gls.beamPaint),
    sparks: () => program("world/sparks", gls.sparkVertex, gls.sparkPaint),
    passage: () => program("world/passage", gls.quad, gls.passagePaint),
    sky: () => program("world/sky", gls.quad, gls.skyPaint),
    floor: () => program("world/floor", gls.floorVertex, gls.floorPaint),
    contact: () => program("world/contact", gls.quad, gls.contactPaint),
    finish: () => program("world/finish", gls.quad, gls.finish),
  };
  /** Only what this world has in it is compiled. */
  function ready(w: World): boolean {
    // What Director may show later is made ready now, so that nothing stops when it comes.
    const led = (id: string, key: string) => !!w.director && !w.director.off && w.director.parts.some((q) => q?.lanes.some((l) => l.thing === id && l.key === key)),
      has = (type: string) => w.things.some((t) => t.type === type && (!t.off || led(t.id, "shown!"))),
      want: (keyof typeof list)[] = ["finish", "body", "bodyShade", "sky", "floor"];
    if (has("dust")) want.push("move", "dust", "dustShade");
    if (has("threads")) want.push("move", "keep", "threads", "threadShade");
    if (has("liquid")) want.push("liquid");
    if (has("water")) want.push("water");
    if (has("growth") || has("cells") || has("tie") || has("water")) want.push("pipes", "pipeShade");
    if (has("pattern")) want.push("pattern", "patternShow");
    const sky = w.things.find((t) => t.type === AIR)!;
    if (sky.values.beams > 0 || sky.bound.beams || led(AIR, "beams")) want.push("beams");
    if (sky.values.contact > 0 || sky.bound.contact || led(AIR, "contact")) want.push("contact");
    if (has("sparks")) want.push("sparks");
    if (has("passage")) want.push("passage");
    return want.map((k) => list[k]()).every((p) => !!p);
  }

  // ------------------------------------------------------------ memory
  function forget(id: string) {
    const s = states.get(id);
    if (!s) return;
    for (const d of s.dust.values()) dropDust(d);
    for (const t of s.trails.values()) dropTrail(t);
    for (const d of s.drawn.values()) dropDrawn(d);
    for (const p of s.sparks.values()) (gl.deleteVertexArray(p.vao), gl.deleteBuffer(p.buffer));
    s.bodies?.free();
    dropPattern(s);
    dropSea(s);
    states.delete(id);
  }
  const dropDust = (d: Dust) => {
    for (const p of [d.now, d.old]) (gl.deleteFramebuffer(p.fbo), p.tex.forEach((t) => gl.deleteTexture(t)));
    gl.deleteTexture(d.home);
  };
  const dropPattern = (s: State) => {
    for (const t of s.pattern ? [...s.pattern.pages, s.pattern.show] : []) (gl.deleteFramebuffer(t.fbo), gl.deleteTexture(t.tex));
    s.pattern = undefined;
  };
  const dropSea = (s: State) => (s.sea && gl.deleteTexture(s.sea.tex), (s.sea = undefined));
  const dropTrail = (t: Trail) => (gl.deleteFramebuffer(t.fbo), gl.deleteTexture(t.tex));
  const dropDrawn = (d: Drawn) => {
    gl.deleteVertexArray(d.vao);
    gl.deleteBuffer(d.put);
    if (d.own) gl.deleteBuffer(d.own);
  };
  /** Shapes that nothing has used for a while give back their memory. */
  function sweep(alive: { has(id: string): boolean }) {
    for (const id of states.keys()) if (!alive.has(id)) forget(id);
    if (++tick % 300) return;
    for (const [m, b] of solid) if (tick - b.used > 600) (gl.deleteBuffer(b.buffer), b.tint && gl.deleteBuffer(b.tint), solid.delete(m));
  }
  const fresh = (): State => ({
    epoch: "", place: "", wall: 0, left: 0, clock: 0, sums: new Map(), waves: [], bursts: [], dust: new Map(), nets: new Map(), trails: new Map(), drops: new Map(), ears: ears(), listened: 0, ties: new Map(), soft: new Map(), flashes: new Map(), growths: new Map(), cells: new Map(), film: { at: 0, since: 0, takes: 0 }, drawn: new Map(), sparks: new Map(), shapes: "", forms: new Map(), jolt: 0, pace: 16, strain: 0,
    quality: typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 1 : 2,
    report: { struck: {}, begun: 0, copies: 0, solids: 0, tied: 0, snapped: 0, grains: 0, bodies: 0, awake: 0, quality: 2, cost: 0, note: "", shot: CAMERA, landed: 0, alive: 0 },
  });
  function begin(s: State, p: Play) {
    s.clock = s.left = s.jolt = 0;
    s.sums.clear();
    s.waves = [];
    s.bursts = [];
    s.nets.clear();
    s.drops.clear();
    if (s.sea) s.sea.w = fill(p.world.seed);
    s.flashes.clear();
    s.ties.clear();
    s.soft.clear();
    s.growths.clear();
    s.cells.clear();
    if (s.pattern) Object.assign(s.pattern, { fresh: true, due: 0, seeds: [], next: chances(p.world.seed + 71), start: p.world.seed % 997 });
    s.film = { at: 0, since: 0, takes: 0 };
    s.bodies?.free();
    s.bodies = undefined;
    s.shapes = "";
    for (const d of s.dust.values()) d.fresh = true;
    for (const t of s.trails.values()) t.fresh = true;
    s.report.struck = Object.fromEntries(triggers(p.world).map((t) => [t.port, 0]));
    s.report.begun++;
  }

  // ------------------------------------------------------------ where things are
  function arrange(s: State, p: Play): Map<string, Now> {
    const now = new Map<string, Now>(),
      byId = new Map(p.world.things.map((t) => [t.id, t])),
      gone = (t: Thing) => !(p.cues?.shown[t.id] ?? !t.off);
    const visit = (t: Thing, deep = 0): Now => {
      const had = now.get(t.id);
      if (had) return had;
      const v = valuesOf(t, p.params, p.cues?.values[t.id]),
        spin = (s.sums.get(t.id + ".spin") ?? 0) * 60,
        size = t.type === "group" ? v.size : 1,
        own = v.at ? placed(v.at, v.turn ? [v.turn[0], v.turn[1] + (isShape(t) || t.type === "group" ? spin : 0), v.turn[2]] : [0, 0, 0], [size, size, size]) : placed([0, 0, 0], [0, 0, 0], [1, 1, 1]),
        up = deep < 12 && v.group ? byId.get(v.group) : undefined,
        one = { t, v, m: up && !gone(up) ? times(visit(up, deep + 1).m, own) : own };
      now.set(t.id, one);
      return one;
    };
    for (const t of p.world.things) visit(t);
    // What rides on a body goes where the body went.
    for (const n of now.values()) {
      const on = n.v.rides && now.get(n.v.rides);
      if (!on) continue;
      const at = (s.bodies?.pose(on.t.id) ?? s.bodies?.pose(on.t.id + "/0"))?.at ?? ([on.m[12], on.m[13], on.m[14]] as Vec);
      // Its own place is how far beside it rides.
      now.set(n.t.id, { ...n, m: placed(add(at, n.v.at), [0, 0, 0], [1, 1, 1]) });
    }
    s.forms = new Map(now);
    for (const t of p.world.things) if (gone(t)) now.delete(t.id);
    // Words are taken apart into letters, and each one lives on its own from here.
    for (const n of [...now.values()]) {
      if (n.t.type !== "words") continue;
      const size = sizeOf(n.v);
      wordOf(n.v.text, n.v.font, n.v.apart).letters.forEach((l, i) =>
        now.set(n.t.id + "/" + i, { t: { ...n.t, id: n.t.id + "/" + i, type: "letter", bound: {} }, v: { ...n.v, copies: 1, layout: "grid", gap: 1, nth: i }, m: times(n.m, placed([l.at[0] * size[0], l.at[1] * size[1], 0], [0, 0, 0], [1, 1, 1])) }),
      );
    }
    return now;
  }
  const meshFor = (n: Now, p: Play): Mesh | undefined => (n.t.type === "mesh" ? p.models(n.v.model) : n.t.type === "words" ? wordOf(n.v.text, n.v.font, n.v.apart).whole : n.t.type === "letter" ? wordOf(n.v.text, n.v.font, n.v.apart).letters[n.v.nth]?.mesh : n.v.round > 0 ? roundOf(n.v.round) : meshOf(n.t.type));
  const sizeOf = (v: Record<string, any>): Vec => [v.size * v.stretch[0], v.size * v.stretch[1], v.size * v.stretch[2]];
  /** Copies of one shape, each as a place and a direction in the world. */
  function copies(s: State, n: Now, p: Play): { at: Vec; turn: Quat }[] {
    const { v } = n,
      size = sizeOf(v),
      on = v.layout === "skin" && v.copies > 1 ? s.forms.get(v.on) : undefined,
      mesh = on && (meshFor(on, p) ?? meshOf("sphere")),
      skin = on && mesh ? skinOf(mesh, v.copies, p.world.seed, times(on.m, placed([0, 0, 0], [0, 0, 0], sizeOf(on.v)))) : undefined;
    return layout(v.copies, v.layout, v.gap, [size[0] * 2, (n.t.type === "plane" ? 0.06 : size[1] * 2) || 0.1, (n.t.type === "torus" ? size[2] * 0.52 : n.t.type === "plane" ? 0.06 : size[2] * 2) || 0.1], p.world.seed, skin).map((c) => {
      if (c.way) {
        // On a skin they stand straight out from it.
        const up = c.way,
          side = unit(Math.abs(up[1]) > 0.95 ? [1, 0, 0] : [up[2], 0, -up[0]]),
          deep: Vec = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]];
        return { at: add(c.at, mul(up, size[1] * 0.8)), turn: quatOf(new Float32Array([...side, 0, ...up, 0, ...deep, 0, 0, 0, 0, 1])) };
      }
      const m = times(n.m, placed(c.at, c.turn, [1, 1, 1]));
      return { at: [m[12], m[13], m[14]], turn: quatOf(m) };
    });
  }
  /** The steps of its chain that are on, with their values as they stand. */
  function linksOf(s: State, n: Now): Link[] {
    if (!n.t.chain) return [];
    const id = n.t.id.split("/")[0],
      list: Link[] = [];
    for (const m of n.t.chain) {
      const own = m.id + "_",
        v: Record<string, any> = {};
      if (!m.off) {
        for (const key in n.v) if (key.startsWith(own)) v[key.slice(own.length)] = n.v[key];
        list.push({ type: m.type, v, turned: s.sums.get(id + "." + own + "speed") ?? 0 });
      }
      if (s.upto?.id === id && s.upto.mod === m.id) break;
    }
    return list;
  }
  function drawnFor(s: State, id: string, mesh: Mesh, changing: boolean): Drawn {
    let d = s.drawn.get(id);
    if (d && d.mesh !== mesh) (dropDrawn(d), (d = undefined));
    if (d) return ((d.alive = true), d);
    const vao = gl.createVertexArray()!,
      put = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    let buffer: WebGLBuffer, tint: WebGLBuffer | undefined, own: WebGLBuffer | undefined;
    if (changing) {
      buffer = own = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data.byteLength, gl.DYNAMIC_DRAW);
    } else {
      let had = solid.get(mesh);
      if (!had) {
        solid.set(mesh, (had = { buffer: gl.createBuffer()!, used: tick }));
        gl.bindBuffer(gl.ARRAY_BUFFER, had.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
        if (mesh.tint) {
          had.tint = gl.createBuffer()!;
          gl.bindBuffer(gl.ARRAY_BUFFER, had.tint);
          gl.bufferData(gl.ARRAY_BUFFER, mesh.tint, gl.STATIC_DRAW);
        }
      }
      ({ buffer, tint } = had);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [3, 3, 2].forEach((n, i) => (gl.enableVertexAttribArray(i), gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIDE * 4, [0, 12, 24][i])));
    if (tint) {
      gl.bindBuffer(gl.ARRAY_BUFFER, tint);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, put);
    for (let i = 0; i < 4; i++) (gl.enableVertexAttribArray(4 + i), gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16), gl.vertexAttribDivisor(4 + i, 1));
    gl.bindVertexArray(usual);
    d = { vao, put, mesh, own, mats: new Float32Array(16), count: 1, room: 0, alive: true };
    s.drawn.set(id, d);
    return d;
  }
  function upload(d: Drawn, mats: Float32Array, count: number) {
    d.count = count;
    d.mats = mats;
    if (!count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, d.put);
    if (d.room < count) (gl.bufferData(gl.ARRAY_BUFFER, count * 64, gl.DYNAMIC_DRAW), (d.room = count));
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mats, 0, count * 16);
  }

  // ------------------------------------------------------------ dust
  function dustFor(s: State, n: Now, p: Play): Dust | undefined {
    const { v, t } = n,
      many = +(t.type === "threads" ? strands[Math.max(0, strands.indexOf(v.many))] : grains[Math.max(0, grains.indexOf(v.amount))]).replace(" ", ""),
      side = Math.ceil(Math.sqrt(many)),
      on = v.form === "skin" ? s.forms.get(v.on) : undefined,
      mesh = on && meshFor(on, p),
      key = [side, v.form, p.world.seed, mesh ? on!.t.id + on!.v.model + on!.v.text + on!.v.font + on!.v.apart + mesh.count + sizeOf(on!.v) : ""].join();
    let d = s.dust.get(t.id);
    if (d?.key === key) return d;
    // Another form keeps what flies already, and only gives it a new home.
    const next = chances(p.world.seed * 31 + 7),
      home = new Float32Array(side * side * 4),
      spots = mesh ? skinOf(mesh, side * side, p.world.seed, placed([0, 0, 0], [0, 0, 0], sizeOf(on!.v))) : undefined;
    for (let i = 0; i < side * side; i++) {
      let q: Vec;
      if (spots) q = add(spots[i].at, mul(spots[i].way, next() * 0.015));
      else {
        const y = next() * 2 - 1,
          a = next() * Math.PI * 2,
          r = Math.sqrt(1 - y * y),
          b = next() * Math.PI * 2;
        const ball: Vec = [r * Math.cos(a), y, r * Math.sin(a)];
        q =
          v.form === "shell" ? mul(ball, 0.97 + next() * 0.03)
          : v.form === "ring" ? [Math.cos(a) * (0.82 + 0.16 * Math.sqrt(next()) * Math.cos(b)), 0.16 * Math.sqrt(next()) * Math.sin(b), Math.sin(a) * (0.82 + 0.16 * Math.sqrt(next()) * Math.cos(b))]
          : v.form === "sheet" ? [next() * 2 - 1, 0, next() * 2 - 1]
          : v.form === "cube" ? [next() * 2 - 1, next() * 2 - 1, next() * 2 - 1]
          : mul(ball, Math.cbrt(next()));
      }
      home.set([...q, next()], i * 4);
    }
    const page = (data?: Float32Array) => {
      const tex = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, side, side);
      if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RGBA, gl.FLOAT, data);
      return tex;
    };
    const pair = (): Page2 => {
      const tex: [WebGLTexture, WebGLTexture] = [page(), page()],
        fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      tex.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return { fbo, tex };
    };
    if (d && d.side === side) {
      gl.deleteTexture(d.home);
      Object.assign(d, { home: page(home), key });
      return d;
    }
    if (d) dropDust(d);
    s.dust.set(t.id, (d = { side, now: pair(), old: pair(), home: page(home), key, fresh: true, rows: side }));
    return d;
  }
  const pack = (n: number, of: (i: number) => number[], size: number) => {
    const out = new Float32Array(n * size);
    for (let i = 0; i < n; i++) out.set(of(i), i * size);
    return out;
  };
  function moveDust(s: State, n: Now, d: Dust, dt: number, forces: Force[], waves: Wave[], walls: Wall[], ground: number, share: number) {
    use(list.move()!);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    d.rows = Math.max(1, Math.ceil(d.side * share));
    const on = n.v.form === "skin" ? s.forms.get(n.v.on) : undefined;
    int("forces", forces.length);
    if (forces.length) {
      gl.uniform4fv(uniform("fa"), pack(forces.length, (i) => [...forces[i].at, forces[i].kind], 4));
      gl.uniform4fv(uniform("fb"), pack(forces.length, (i) => [...forces[i].way, forces[i].strength], 4));
      gl.uniform4fv(uniform("fc"), pack(forces.length, (i) => [forces[i].reach, forces[i].detail, forces[i].phase, 0], 4));
    }
    int("waves", waves.length);
    if (waves.length) {
      gl.uniform4fv(uniform("wa"), pack(waves.length, (i) => [...waves[i].at, waves[i].r], 4));
      gl.uniform4fv(uniform("wb"), pack(waves.length, (i) => [waves[i].force, waves[i].speed, waves[i].wide, waves[i].reach], 4));
    }
    int("walls", walls.length);
    if (walls.length) {
      gl.uniform4fv(uniform("wat"), pack(walls.length, (i) => [...walls[i].at, walls[i].kind], 4));
      gl.uniform4fv(uniform("whalf"), pack(walls.length, (i) => [...walls[i].half, walls[i].round], 4));
      ["wx", "wy", "wz"].forEach((k, a) => gl.uniform3fv(uniform(k), pack(walls.length, (i) => walls[i].axes[a], 3)));
    }
    num("ground", ground);
    num("hold", n.v.hold);
    num("drag", n.v.drag);
    num("size", on ? 1 : n.v.size);
    mat("body", on ? on.m : n.m);
    num("dt", dt);
    num("fresh", d.fresh ? 1 : 0);
    sampler("home_", d.home, 5);
    [d.now, d.old] = [d.old, d.now];
    sampler("pos_", d.old.tex[0], 3);
    sampler("vel_", d.old.tex[1], 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, d.now.fbo);
    // When there is less to move, the rest waits where it began.
    gl.viewport(0, 0, d.side, d.fresh ? d.side : d.rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    d.fresh = false;
  }

  /** Remember where the threads are. Older moments stay where they were written. */
  function draw(s: State, n: Now, d: Dust, passed: number) {
    const wide = d.side * d.side;
    let t = s.trails.get(n.t.id);
    if (t && t.wide !== wide) (dropTrail(t), (t = undefined));
    if (!t) {
      const tex = gl.createTexture()!,
        fbo = gl.createFramebuffer()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, wide, ROWS);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      s.trails.set(n.t.id, (t = { tex, fbo, wide, first: 0, since: 0, fresh: true }));
    }
    const { every } = lengthOf(n.v.long);
    t.since += passed;
    let rows = 1;
    while (t.since >= every) (t.since -= every), (t.first = (t.first + 1) % ROWS), rows++;
    use(list.keep()!);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    int("wide", d.side);
    sampler("pos_", d.now.tex[0], 3);
    sampler("vel_", d.now.tex[1], 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    if (t.fresh) (gl.viewport(0, 0, wide, ROWS), gl.drawArrays(gl.TRIANGLES, 0, 3));
    else
      for (let i = 0; i < Math.min(rows, ROWS); i++) {
        gl.viewport(0, (t.first - i + ROWS) % ROWS, wide, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    t.fresh = false;
  }
  /** Short threads have fewer moments in them, since no more are painted than there are pictures. */
  const lengthOf = (long: number) => {
    const rows = Math.max(12, Math.min(ROWS, Math.round(long * 60)));
    return { rows, every: long / (rows - 2) };
  };

  // ------------------------------------------------------------ what lives
  const habit = (s: State, v: Record<string, any>): Habit => {
    const to = v.to ? s.forms.get(v.to) : undefined,
      body = to && s.bodies?.pose(to.t.id);
    return { speed: v.speed, branch: v.branch, wander: v.wander, thick: v.thick, rough: v.knotty, lives: v.lives, stems: v.stems, size: v.size, flat: v.flat, want: v.want, aim: to && (body?.at ?? [to.m[12], to.m[13], to.m[14]]) };
  };
  function solidly(s: State, id: string, mesh: Mesh, mats: Float32Array, many: number) {
    const d = drawnFor(s, id, mesh, false);
    solid.get(mesh)!.used = tick;
    upload(d, mats, many);
    s.report.alive += many;
  }
  function patternFor(seed: number): Pattern {
    const page = (kind: number): Target => {
      const t = rooms[0].page(256, 256, kind, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) (gl.bindTexture(gl.TEXTURE_2D, t.tex), gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT));
      return { ...t, w: 256, h: 256 };
    };
    return { pages: [page(gl.RGBA16F), page(gl.RGBA16F)], show: page(gl.RGBA16F), now: 0, due: 0, fresh: true, seeds: [], next: chances(seed + 71), start: seed % 997 };
  }
  const feeds: Record<string, [number, number]> = { spots: [0.035, 0.065], coral: [0.0545, 0.062], "a maze": [0.029, 0.057], worms: [0.058, 0.065], restless: [0.018, 0.051] };
  function spreadPattern(s: State, v: Record<string, any>, steps: number) {
    const p = s.pattern!;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, 256, 256);
    use(list.pattern()!);
    gl.uniform2fv(uniform("feed"), feeds[v.form]);
    p.due = Math.min(40, p.due + steps * v.speed * 4);
    const first = p.fresh;
    // It has already lived for a while when it is first seen.
    for (let left = first ? 600 : Math.floor(p.due); left > 0; left--) {
      const seed = p.fresh ? undefined : p.seeds.shift();
      num("fresh", p.fresh ? 1 : 0);
      vec3("seed_", [seed?.[0] ?? -1, seed?.[1] ?? 0, p.start]);
      sampler("was_", p.pages[p.now].tex, 3);
      p.now = 1 - p.now;
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.pages[p.now].fbo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      p.fresh = false;
      if (!first) p.due--;
    }
    use(list.patternShow()!);
    vec3("inkA", lightOf(v.colour));
    vec3("inkB", lightOf(v.colour2));
    sampler("was_", p.pages[p.now].tex, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.show.fbo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const skinTex = (s: State, skin: string, around: Around) => (skin === "living pattern" ? s.pattern?.show.tex : around.skins[skins.indexOf(skin) - 1]);

  // ------------------------------------------------------------ time
  /** Let a moment pass. Answers with the time that did. */
  function advance(s: State, p: Play) {
    const wall = performance.now(),
      gap = wall - s.wall;
    s.wall = wall;
    if (s.epoch !== p.epoch) (begin(s, p), (s.epoch = p.epoch), (s.place = p.place));
    const turned = s.place !== p.place;
    s.place = p.place;
    // After a rest in the background it goes on from where it was, without a jump.
    const dt = p.going && gap < 400 ? Math.min(0.05, gap / 1000) : 0;
    if (gap < 200 && dt) s.pace += (gap - s.pace) * 0.05;
    s.now = arrange(s, p);
    const now = s.now,
      tier = tiers[s.quality],
      things = [...now.values()];
    for (const n of things) for (const f of kindOf[n.t.type] ? fieldsOf(n.t) : []) if (f.rate) s.sums.set(n.t.id + "." + f.key, (s.sums.get(n.t.id + "." + f.key) ?? 0) + dt * n.v[f.key]);

    s.listened += dt * 60;
    if (p.ear && s.listened >= 1) hear(s.ears, p.ear, Math.floor(s.listened)), (s.listened %= 1);

    // Everything that is solid, and the bodies that are given back to the physics.
    const sky = now.get(AIR)?.v ?? {},
      ground = sky.floor && sky.floor !== "none" ? sky.level : -1e3;
    const shapes = things.filter((n) => isShape(n.t)),
      heavy = shapes.some((n) => n.v.moves !== "stands still");
    s.report.note = "";
    if (heavy && !bodiesReady()) s.report.note = failed || "Getting the physics ready…";
    const placedNow = new Map<string, { at: Vec; turn: Quat }[]>();
    if (heavy && bodiesReady()) {
      const key = JSON.stringify([ground, p.world.seed, shapes.map((n) => [n.t.id, n.t.type, n.v.model, n.v.text, n.v.font, n.v.apart, n.v.size, n.v.stretch, n.v.round, n.v.copies, n.v.layout, n.v.gap, n.v.on, n.v.moves, n.v.weight, n.v.bounce, n.v.grip, n.v.sounds === "nothing", n.v.falls, n.v.deep, n.v.moves === "stands still" ? 0 : [...n.m].map((x) => +x.toFixed(3)), !!meshFor(n, p)])]);
      if (key !== s.shapes) {
        s.bodies?.free();
        let left = MOST_BODIES;
        s.bodies = bodies(
          shapes.map((n): Shape => {
            const moves = n.v.moves !== "stands still",
              all = copies(s, n, p).slice(0, moves ? left : 200);
            if (moves) left -= all.length;
            return { id: n.t.id, type: n.t.type, size: sizeOf(n.v), round: n.v.round, places: all, mode: n.v.moves === WAITS ? "falls" : n.v.moves, weight: n.v.weight, bounce: n.v.bounce, grip: n.v.grip, chain: n.v.layout === "chain" && n.v.copies > 1, still: n.v.moves === WAITS || (n.v.layout === "tower" && n.v.copies > 1), heard: !!n.v.sounds && n.v.sounds !== "nothing", fall: n.v.falls === "starts over" ? n.v.deep : 0, mesh: meshFor(n, p) };
          }),
          ground > -900 ? ground : undefined,
        );
        s.shapes = key;
        if (left <= 0) s.report.note = `Only ${MOST_BODIES} bodies can move at once.`;
      }
      for (const n of shapes) if (n.v.moves === "stands still") (placedNow.set(n.t.id, copies(s, n, p)), (n.t.chain && repeats(linksOf(s, n)) === 1) || s.bodies!.lead(n.t.id, placedNow.get(n.t.id)!));
    } else if (!heavy && s.bodies) (s.bodies.free(), (s.bodies = undefined), (s.shapes = ""));

    const walls: Wall[] = [];
    let shown = 0;
    for (const n of shapes) {
      const links = linksOf(s, n),
        each = links.length ? repeats(links) : 1,
        crowd = n.v.copies * each,
        mesh = (n.v.relief !== "smooth" && crowd <= 6 && s.quality ? fineOf(n.t.type) : crowd > 500 && !n.v.round ? coarseOf(n.t.type) : undefined) ?? (n.v.round > 0 ? meshOf("round") : meshFor(n, p)) ?? meshOf("sphere")!,
        d = drawnFor(s, n.t.id, mesh, false),
        flying = s.bodies && n.v.moves !== "stands still";
      solid.get(mesh)!.used = tick;
      // As many as the computer can paint: fewer of a heavy model than of a ball.
      const most = links.length ? Math.max(1, Math.min([1500, 3000, 6000][s.quality], Math.floor([1.2e6, 2.4e6, 4.8e6][s.quality] / mesh.count))) : 400;
      let mats: Float32Array, count: number;
      if (flying) (mats = new Float32Array(Math.max(400, Math.min(most, crowd)) * 16)), (count = s.bodies!.write(n.t.id, mats));
      else {
        const all = placedNow.get(n.t.id) ?? copies(s, n, p),
          size = sizeOf(n.v),
          grown = Math.hypot(n.m[0], n.m[1], n.m[2]);
        mats = new Float32Array(Math.max(all.length, Math.min(most, crowd)) * 16);
        count = all.length;
        all.forEach((c, i) => matOf(c.at, c.turn, mul(size, grown), mats, i * 16));
      }
      if (links.length) {
        if (crowd > most && !s.report.note) s.report.note = `${n.t.name}: ${(count * Math.max(1, Math.floor(most / count))).toLocaleString("en")} of ${crowd.toLocaleString("en")} copies are shown, so that it keeps moving smoothly.`;
        // A letter knows which one it is, and the middle is that of the whole word.
        const whole = n.t.type === "letter" ? now.get(n.t.id.split("/")[0]) : undefined;
        count = chained(mats, count, Math.max(count, most), links, s.ears, whole?.m ?? n.m, whole ? n.v.nth : 0, whole ? wordOf(n.v.text, n.v.font, n.v.apart).letters.length : count);
        // Bodies that stand still are met where they are seen, unless each has become many.
        const still = each === 1 && placedNow.get(n.t.id);
        if (still) s.bodies!.lead(n.t.id, still.map((_, i) => ({ at: [mats[i * 16 + 12], mats[i * 16 + 13], mats[i * 16 + 14]] as Vec, turn: quatOf(mats.subarray(i * 16, i * 16 + 16)) })));
      }
      shown += count;
      upload(d, mats, count);
      for (let i = 0; i < count && walls.length < WALLS; i++) {
        const w = wallOf(n.t.type, mats.subarray(i * 16, i * 16 + 16), mesh.half, n.v.round)!;
        if (flying && each === 1) w.body = { id: n.t.id, index: i, vel: [0, 0, 0], mass: 0, felt: [0, 0, 0], met: 0 };
        walls.push(w);
      }
    }

    // Forces, as they stand right now.
    const forces: Force[] = [];
    let falls = 0,
      heft = false;
    for (const { t, v, m } of things) {
      const f = (kind: Force["kind"], more: Partial<Force>) => forces.length < MOST_FORCES && forces.push({ kind, at: [m[12], m[13], m[14]], way: [0, 1, 0], strength: v.strength, reach: v.reach ?? 1, detail: 1, phase: 0, ...more });
      if (t.type === "pull") f(0, {});
      else if (t.type === "vortex") f(1, { way: unit(moved(m, v.axis, 0)) });
      else if (t.type === "wind") f(2, { way: unit(v.way), strength: v.strength * (1 + v.gusts * (Math.sin(s.clock * 1.7) * 0.6 + Math.sin(s.clock * 4.3 + 1) * 0.4)) });
      else if (t.type === "swirl") f(3, { detail: v.detail, phase: s.sums.get(t.id + ".speed") ?? 0 });
      else if (t.type === "gravity") f(2, { way: v.across || v.away ? unit([v.across ?? 0, -1, -(v.away ?? 0)]) : [0, -1, 0] }), (falls = 0), (heft = true);
    }
    if (!heft) falls = 9.8;

    // Springs keep their own shape, so they are made before anything strikes them.
    for (const { t, v, m } of things) {
      if (t.type !== "skin" && t.type !== "jelly") continue;
      const key = t.type === "skin" ? [v.wide, v.high, v.held, tier.cloth].join() : [v.size, tier.cloth].join();
      if (s.nets.get(t.id)?.key === key) continue;
      const net = t.type === "skin" ? sheetNet(v.wide, v.high, v.held, tier.cloth) : ballNet(v.size, tier.cloth);
      restart(net, m);
      s.nets.set(t.id, { net, key });
    }

    for (const { t, v, m } of things) {
      if (t.type !== "liquid") continue;
      const key = [v.drops, p.world.seed].join(),
        had = s.drops.get(t.id);
      if (had?.key !== key) s.drops.set(t.id, { key, d: pour(v.drops, v.size, p.world.seed, m) });
      else sized(had.d, v.size);
    }

    const sea = things.find((n) => n.t.type === "water");
    if (s.sea && s.sea.id !== sea?.t.id) dropSea(s);
    if (sea && !s.sea) {
      const tex = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, SPAN, SPAN);
      s.sea = { id: sea.t.id, tex, w: fill(p.world.seed) };
    }

    for (const { t } of things) {
      if (t.type === "growth" && !s.growths.has(t.id)) s.growths.set(t.id, seedling(p.world.seed));
      if (t.type === "cells" && !s.cells.has(t.id)) s.cells.set(t.id, culture(p.world.seed));
      if (t.type === "pattern" && !s.pattern) s.pattern = patternFor(p.world.seed);
    }
    if (s.pattern && !things.some((n) => n.t.type === "pattern")) dropPattern(s);

    // Strikes. Each one is taken out of the queue, so it can never land twice.
    const strokes = p.strokes.splice(0).filter((k) => p.going && wall - k.at < 500);
    const shots = things.filter((n) => n.t.type === "shot").length + 1,
      next = (takes: number) => (s.film = { was: takes ? eyeOf(s, now, p) : undefined, at: (s.film.at + 1) % shots, since: s.clock, takes });
    if (s.film.at >= shots) s.film.at = 0;
    const landed = (h: Hit) => {
      const n = now.get(h.id);
      if (!n) return;
      s.report.landed++;
      const size = sizeOf(n.v);
      p.land?.({ sounds: n.v.sounds, index: h.index + (n.v.nth ?? 0), size: Math.cbrt(size[0] * size[1] * size[2]), force: Math.min(1, (h.force - 0.3) / 5), loud: n.v.loud, beat: n.v.beat !== "at once", who: { id: h.id, index: h.index, on: h.on, at: h.at, ago: s.left } });
    };
    /** What is born is told of as if it had landed. It has no sound of its own. */
    const born = (id: string, list: Birth[]) => {
      for (const b of list.splice(0)) p.land?.({ sounds: "nothing", index: b.index, size: 0.1, force: b.force, loud: 0, beat: false, who: { id, index: b.index, at: b.at, ago: s.left } });
    };
    const lift = (time: number) => {
      s.bodies?.lift(time);
      for (const { list } of s.ties.values()) for (const t of list) t.broken = false;
    };
    // Ropes, springs and rods. The last of the ends is the hook.
    const snapped = (id: string, list: Snap[]) => born(id, list);
    const hooks = (m: Mat): Ends => ({ of: (k) => (k < 0 ? { at: [m[12], m[13], m[14]], vel: [0, 0, 0], mass: 0 } : s.bodies!.end(k)), push: (k, by) => k >= 0 && s.bodies!.push(k, by) });
    const sever = (id: string) => {
      const list = s.ties.get(id)?.list ?? [];
      let most: Tie | undefined;
      for (const t of list) if (!t.broken && (!most || t.pull > most.pull)) most = t;
      if (most && s.bodies) snapped(id, [cut(most, list.indexOf(most), hooks(now.get(id)!.m))]);
    };
    let room = MOST_TIES;
    for (const { t, v, m } of things) {
      if (t.type !== "tie") continue;
      const key = JSON.stringify([s.shapes, v.on, v.to, v.how, v.long, room]);
      if (!s.bodies) s.ties.delete(t.id);
      else if (s.ties.get(t.id)?.key !== key) {
        const held = v.on && v.on !== v.to ? s.bodies.keys(v.on) : [],
          to = v.to ? s.bodies.keys(v.to) : [],
          home = (k: number): Vec => (k < 0 ? [m[12], m[13], m[14]] : s.bodies!.home(k)),
          pairs = v.how === "one after another" ? [-1, ...held, ...(to.length ? [to[0]] : [])].slice(held.length ? 0 : 9).map((k, i, a) => [k, a[i + 1]]).slice(0, -1) : held.map((k, i) => [to.length ? to[i % to.length] : -1, k]),
          list = pairs.slice(0, room).map(([a, b]): Tie => ({ a, b, long: v.long ? v.long / (v.how === "one after another" ? pairs.length : 1) : Math.hypot(...([0, 1, 2].map((i) => home(a)[i] - home(b)[i]) as Vec)), broken: false, pull: 0 }));
        s.ties.set(t.id, { key, list });
      }
      room -= s.ties.get(t.id)?.list.length ?? 0;
    }
    for (const id of s.ties.keys()) if (!now.has(id)) s.ties.delete(id);
    for (const k of strokes) {
      const n = now.get(k.port.slice(4));
      if (!n) continue;
      s.report.struck[k.port] = (s.report.struck[k.port] ?? 0) + 1;
      const { t, v, m } = n;
      if (t.type === "burst") {
        s.waves.push({ at: [m[12], m[13], m[14]], r: -v.wide * 0.6, force: v.force * k.force, speed: v.speed, reach: v.reach, wide: v.wide });
        if (s.waves.length > 8) s.waves.shift();
        s.jolt = Math.min(1.5, s.jolt + 0.12 * Math.abs(v.force) * k.force);
      } else if (t.type === "sparks") {
        s.bursts.push({ thing: t.id, age: 0, seed: s.report.struck[k.port] + p.world.seed, put: m, force: k.force });
        if (s.bursts.length > 16) s.bursts.shift();
      } else if (t.type === "tie") sever(t.id);
      else if (t.type === "rebuild") lift(v.time);
      else if (t.type === "cut") next(v.time);
      else if (t.type === "flash") {
        const f = s.flashes.get(t.id) ?? { rim: 0, glow: 0, deep: 0 },
          key = v.what === "a glow" ? "glow" : v.what === "its surface" ? "deep" : "rim";
        f[key] = Math.max(f[key], v.force * k.force);
        s.flashes.set(t.id, f);
      } else if (t.type === "growth") bud(s.growths.get(t.id)!, habit(s, v), m, k.force);
      else if (t.type === "cells") divide(s.cells.get(t.id)!, v as Life, k.force);
      else if (t.type === "spores") for (const g of s.growths.values()) release(g, Math.max(1, Math.round(v.amount * k.force)), v.force * (0.5 + 0.5 * k.force), v.life);
      else if (t.type === "water") press(s.sea!.w, v.size, v.hitx * v.size * 0.8, -v.hitz * v.size * 0.8, v.force * k.force * 0.35, v.spread);
      else if (t.type === "pattern") s.pattern!.seeds.push([s.pattern!.next(), s.pattern!.next()]);
      else {
        const net = s.nets.get(t.id)?.net;
        if (!net) continue;
        const at = t.type === "skin" ? moved(m, [(v.hitx * v.wide) / 2, (v.hity * v.high) / 2, 0]) : add([...net.mid] as Vec, [0.25 * v.size, 0.55 * v.size, 0.8 * v.size]),
          way = t.type === "skin" ? unit(moved(m, [0, 0, -1], 0)) : unit([-0.25, -0.55, -0.8]);
        beat(net, at, way, v.force * k.force, v.spread * (t.type === "jelly" ? v.size : 1));
      }
    }
    if (turned) for (const n of things) if (n.t.type === "cut" && n.v.also === "with every section") next(n.v.time);
    if (turned) for (const n of things) if (n.t.type === "rebuild" && n.v.also === "with every section") lift(n.v.time);

    // Short steps of the same length on every computer. If it falls behind, time goes slower.
    s.left += dt;
    let steps = 0;
    while (s.left >= STEP && steps < 6) {
      s.left -= STEP;
      steps++;
      s.clock += STEP;
      for (const w of s.waves) w.r += w.speed * STEP;
      s.waves = s.waves.filter((w) => w.r < w.reach * 3.5 + w.wide * 3);
      const soft = s.bodies && things.some((n) => s.nets.has(n.t.id) && n.v.carry > 0);
      // Those that soft things can carry are followed step by step.
      if (soft)
        for (const w of walls) {
          if (!w.body) continue;
          const k = s.bodies!.find(w.body.id, w.body.index);
          if (k < 0) continue;
          const e = s.bodies!.end(k);
          (w.at = e.at), Object.assign(w.body, { vel: e.vel, mass: e.mass, met: 0 });
        }
      for (const { t, v, m } of things) {
        const net = s.nets.get(t.id)?.net;
        if (net) spring(net, m, STEP, { tight: v.tight, drag: v.drag, weight: v.weight, air: v.air, free: v.held === "is free", carry: v.carry }, forces, s.waves, walls, ground);
        if (!net || !soft || !v.carry) continue;
        for (const w of walls) {
          if (!w.body || (!w.body.met && !w.body.felt.some((x) => x))) continue;
          const k = s.bodies!.find(w.body.id, w.body.index),
            who = t.id + " " + k,
            last = s.soft.get(who) ?? -1,
            hard = Math.hypot(...w.body.vel);
          s.bodies!.push(k, w.body.felt);
          s.soft.set(who, s.clock);
          // It lands when it comes, and not all the while it lies there.
          if (s.clock - last > 0.15 && hard > 0.45 && w.body.mass) landed({ id: w.body.id, index: w.body.index, force: hard, at: w.at, on: { id: t.id, index: 0 } });
          (w.body.felt = [0, 0, 0]), (w.body.met = 0);
        }
      }
      for (const { t, v, m } of things) {
        const own = s.drops.get(t.id);
        if (own) flow(own.d, m, STEP, { hold: v.hold, drag: v.drag }, forces, s.waves, walls, ground);
      }
      if (sea && s.sea) {
        const { v, m } = sea,
          { w } = s.sea,
          at: Vec = [m[12], m[13], m[14]],
          t = s.sums.get(sea.t.id + ".pace") ?? 0,
          of = { size: v.size, swell: v.swell, run: v.run, drag: v.drag },
          // What stands still is in the way as well.
          bulk: Bulk[] = walls.filter((o) => !o.body).map((o) => ({ at: o.at, half: upright(o.axes, o.half), round: o.kind !== 1 })),
          pulled = forces.reduce((n, f) => n - (f.kind === 2 ? f.way[1] * f.strength : 0), 0);
        for (let k = 0; k < (s.bodies?.size ?? 0); k++) {
          const b = s.bodies!.stance(k);
          if (!b.mass) continue;
          const turned = matOf([0, 0, 0], b.turn, [1, 1, 1], new Float32Array(16)),
            axes = [0, 4, 8].map((i) => [turned[i], turned[i + 1], turned[i + 2]] as Vec),
            half = b.shape.size.map((x, i) => x * (b.shape.mesh?.half?.[i] ?? (b.shape.type === "torus" && i === 2 ? 0.26 : 1))) as Vec,
            round = !["box", "plane", "letter", "mesh", "torus"].includes(b.shape.type);
          bulk.push({ at: b.at, half: upright(axes, half), round: b.shape.type !== "box" && b.shape.type !== "plane" && b.shape.type !== "letter" });
          const { under, pulls, top } = buoy(w, of, STEP, at, t, { at: b.at, axes, half, round, vel: b.vel, mass: b.mass, weight: b.shape.weight }, Math.max(0, pulled + (b.shape.mode === "falls" ? falls : 0)), v.carry);
          if (!under) continue;
          s.bodies!.float(k, pulls, 1 - Math.min(0.5, 2.2 * under * STEP));
          const last = w.wet.get(k) ?? -1,
            hard = -b.vel[1];
          w.wet.set(k, s.clock);
          // It lands when it comes, and not all the while it floats.
          if (s.clock - last < 0.2 || hard < 0.45) continue;
          if (hard > 1) splash(w, [b.at[0], top, b.at[2]], Math.min(half[0], half[2]), hard);
          if (now.has(b.id)) landed({ id: b.id, index: b.index, force: hard, at: b.at, on: { id: sea.t.id, index: 0 } });
        }
        wash(w, of, STEP, at, bulk);
        fly(w, of, STEP, at, t, pulled || 9.8);
      }
      const space = { forces, waves: s.waves, walls, ground };
      for (const { t, v, m } of things) {
        const g = s.growths.get(t.id),
          c = s.cells.get(t.id);
        if (g) (grow(g, m, STEP, habit(s, v), space), born(t.id, g.births));
        if (c) (live(c, m, STEP, v as Life, space), born(t.id, c.births));
      }
      const pull = () => {
        for (const { t, v, m } of things) {
          const own = s.ties.get(t.id);
          if (own?.list.length) snapped(t.id, haul(own.list, hooks(m), STEP, { as: v.as, tight: v.tight, breaks: v.breaks }));
        }
      };
      for (const h of s.bodies?.step(STEP, forces, s.waves, falls, p.plays, s.ties.size ? pull : undefined) ?? []) landed(h);
    }
    (s.report.tied = 0), (s.report.snapped = 0);
    for (const { t, v, m } of things) {
      const own = s.ties.get(t.id);
      if (!own || !s.bodies) continue;
      const ends = hooks(m),
        mats = new Float32Array(16 * PIECES * own.list.length);
      let many = 0;
      for (const o of own.list) {
        if (o.broken) {
          s.report.snapped++;
          continue;
        }
        s.report.tied++;
        many = strung(ends.of(o.a).at, ends.of(o.b).at, o.long, v.as, v.fine, mats, many);
      }
      const d = drawnFor(s, t.id, twig, false);
      solid.get(twig)!.used = tick;
      upload(d, mats, many);
    }
    for (const id of s.drops.keys()) if (!now.has(id)) s.drops.delete(id);
    for (const [id, { d: drops }] of s.drops) {
      // For the shadow alone they are ordinary balls. The picture has one skin over all of them.
      const d = drawnFor(s, id + "~", meshOf("sphere")!, false),
        mats = new Float32Array(drops.many * 16);
      solid.get(d.mesh)!.used = tick;
      for (let i = 0; i < drops.many; i++) matOf([drops.pos[i * 3], drops.pos[i * 3 + 1], drops.pos[i * 3 + 2]], [0, 0, 0, 1], [drops.r[i] * 1.06, drops.r[i] * 1.06, drops.r[i] * 1.06], mats, i * 16);
      upload(d, mats, drops.many);
    }
    for (const id of s.growths.keys()) if (!now.has(id)) s.growths.delete(id);
    for (const id of s.cells.keys()) if (!now.has(id)) s.cells.delete(id);
    s.report.alive = 0;
    for (const [id, g] of s.growths) {
      const mats = new Float32Array(16 * Math.min(MOST_PARTS + MOST_TIPS + 4, g.parts.length + g.tips.length)),
        many = branches(g, habit(s, now.get(id)!.v), mats);
      solidly(s, id, twig, mats, many);
      const loose = new Float32Array(16 * Math.max(1, g.spores.length));
      solidly(s, id + "~", capsule, loose, sporesOf(g, habit(s, now.get(id)!.v), loose));
    }
    for (const [id, c] of s.cells) {
      const mats = new Float32Array(16 * Math.min(MOST_CELLS + 4, c.list.length));
      solidly(s, id, capsule, mats, bodiesOf(c, mats));
    }
    if (sea && s.sea) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, s.sea.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SPAN, SPAN, gl.RG, gl.FLOAT, pageOf(s.sea.w));
      const mats = new Float32Array(16 * Math.max(1, s.sea.w.drops.length)),
        d = drawnFor(s, sea.t.id + "~", capsule, false);
      solid.get(capsule)!.used = tick;
      upload(d, mats, dropsOf(s.sea.w, mats));
    }
    if (s.pattern) spreadPattern(s, things.find((n) => n.t.type === "pattern")!.v, steps);
    if (steps === 6) s.left = 0;
    const passed = steps * STEP;
    s.jolt *= Math.exp(-passed * 7);
    for (const [id, f] of s.flashes) {
      const n = now.get(id),
        k = n ? Math.exp((-passed * 3) / n.v.time) : 0;
      (f.rim *= k), (f.glow *= k), (f.deep *= k);
    }
    for (const b of s.bursts) b.age += passed;
    s.bursts = s.bursts.filter((b) => b.age < (now.get(b.thing)?.v.life ?? 0));
    let count = 0;
    for (const n of things)
      if (n.t.type === "dust" || n.t.type === "threads") {
        const d = dustFor(s, n, p)!,
          at = s.waves.map((w) => ({ ...w }));
        const goes = d.fresh ? Math.max(1, steps) : steps;
        // Dust takes two short steps at a time, which looks the same and costs half.
        for (let i = 0; i < goes; i += 2) {
          const own = Math.min(2, goes - i);
          moveDust(s, n, d, steps ? own * STEP : 0, forces, at.map((w) => ({ ...w, r: w.r - w.speed * STEP * Math.max(0, goes - i - own / 2) })), walls, ground, tier.dust);
        }
        if (n.t.type === "threads") draw(s, n, d, passed);
        count += d.side * d.rows;
      }
    for (const [id, d] of s.dust) if (!now.has(id)) (dropDust(d), s.dust.delete(id));
    for (const [id, t] of s.trails) if (!now.has(id)) (dropTrail(t), s.trails.delete(id));
    for (const { t, m } of things) {
      const net = s.nets.get(t.id)?.net;
      if (!net) continue;
      const mesh = spread(net),
        d = drawnFor(s, t.id, mesh, true);
      gl.bindBuffer(gl.ARRAY_BUFFER, d.own!);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.data);
      upload(d, placed([0, 0, 0], [0, 0, 0], [1, 1, 1]), 1);
    }
    for (const id of s.nets.keys()) if (!now.has(id)) s.nets.delete(id);
    for (const [id, d] of s.drawn) if (!now.has(id.replace("~", ""))) (dropDrawn(d), s.drawn.delete(id));
    Object.assign(s.report, { copies: shown, solids: shown, grains: count, bodies: s.bodies?.count ?? 0, awake: s.bodies?.awake() ?? 0, quality: s.quality, cost: performance.now() - wall });
    return passed;
  }
  /** Tell where the things that somebody follows are. */
  function look_(s: State, p: Play, passed: number) {
    for (const id of p.watch?.ids ?? []) {
      if (id === EYE) {
        // Where it is filmed from, and which way that looks, for somebody who listens from there.
        const e = eyeOf(s, s.now!, p),
          o = (e.orbit * Math.PI) / 180,
          t = (e.tilt * Math.PI) / 180;
        p.watch!.seen.set(EYE, { at: [e.aim[0] + e.far * Math.sin(o) * Math.cos(t), e.aim[1] + e.far * Math.sin(t), e.aim[2] + e.far * Math.cos(o) * Math.cos(t)], turn: (((e.orbit / 360) % 1) + 1) % 1, speed: 0 });
        continue;
      }
      const n = s.now!.get(id) ?? s.now!.get(id + "/0"),
        had = p.watch!.seen.get(id);
      if (!n) continue;
      const net = s.nets.get(id)?.net,
        body = s.bodies?.pose(n.t.id),
        at: Vec = body?.at ?? (net ? ([...net.mid] as Vec) : [n.m[12], n.m[13], n.m[14]]),
        [x, y, z, w] = body?.turn ?? quatOf(n.m),
        far = had ? Math.hypot(...(at.map((v, i) => v - had.at[i]) as Vec)) : 0;
      // The way round the axis that points at the viewer, or up, whichever it has turned more around.
      const roll = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)),
        yaw = Math.atan2(2 * (w * y + x * z), 1 - 2 * (y * y + x * x)),
        a = Math.abs(roll) > Math.abs(yaw) ? roll : yaw;
      p.watch!.seen.set(id, { at, turn: (((a / (Math.PI * 2)) % 1) + 1) % 1, speed: body?.speed ?? (passed ? far / passed : (had?.speed ?? 0)) });
    }
  }
  /** Time passes, and nothing is painted. */
  function run(id: string, p: Play) {
    let s = states.get(id);
    if (!s) {
      if (!ready(p.world)) return;
      states.set(id, (s = fresh()));
    }
    look_(s, p, advance(s, p));
    gl.bindVertexArray(usual);
  }
  /** Fewer grains before fewer pictures. It never goes up by itself, so that nothing flickers. */
  function settle(s: State, p: Play, wide: boolean) {
    const chosen = ["low", "medium", "high"].indexOf(p.world.quality);
    if (chosen >= 0) return void (s.quality = chosen);
    s.strain = s.pace > (wide ? 24 : 48) ? s.strain + 1 : 0;
    if (s.strain > 50 && s.quality) (s.quality--, (s.strain = 0), (s.pace = 16));
  }

  // ------------------------------------------------------------ painting
  function eyeOf(s: State, now: Map<string, Now>, p: Play): Eye {
    const v = now.get(CAMERA)!.v,
      shots = [CAMERA, ...[...now.values()].filter((n) => n.t.type === "shot").map((n) => n.t.id)],
      j = v.shake * s.jolt * 0.09,
      t = s.clock * 34;
    const from = (id: string): Eye => {
      const at = now.get(id)!.v;
      return { orbit: at.orbit + (s.sums.get(id + ".spin") ?? 0) * 60, tilt: at.tilt, far: at.far, lens: at.lens, flat: v.sees === "without perspective", aim: add(at.aim, [Math.sin(t) * j, Math.sin(t * 1.31 + 1) * j, Math.sin(t * 0.83 + 2) * j]) };
    };
    // A row for the camera in Director decides over every Next shot.
    const film = p.cues?.film;
    if (film) {
      const [a, b] = [film.from, film.to].map((id) => (now.has(id) ? id : CAMERA));
      s.report.shot = film.k < 0.5 ? a : b;
      return film.k <= 0 || a === b ? from(a) : film.k >= 1 ? from(b) : between(from(a), from(b), film.k);
    }
    const id = shots[s.film.at] ?? CAMERA,
      to = from(id),
      { was, since, takes } = s.film,
      k = was && takes ? (s.clock - since) / takes : 1;
    s.report.shot = id;
    return k < 1 ? between(was!, to, Math.max(0, k)) : to;
  }
  type View = { shot: Shot; both: Mat; eye: Vec; clip: number; /** Glass above this is left for later. */ top?: number; w: number; h: number; lens: number; flat: boolean };
  /** Painted last, over a picture of all that is behind. */
  const late = (n: Now) => n.v.material === "glass" || n.v.clear > 0;
  const materials = ["metal", "matte", "glass", "glow", "wire"];
  function lightUp(s: State, view: View, shade: WebGLTexture | undefined, shadeM: Mat, size: number, around: Around) {
    const now = s.now!,
      sky = now.get(AIR)!.v,
      l = s.lights!;
    int("through", CUTOUTS.indexOf(s.lights!.through));
    num("sway", s.clock);
    int("scape", heavens.indexOf(sky.sky));
    vec3("eye", view.eye);
    vec3("above", lightOf(sky.above));
    vec3("below", lightOf(sky.below));
    num("skyK", sky.strength);
    num("fog", sky.fog * sky.fog);
    num("solid", sky.back === "the sky" ? 1 : 0);
    num("level", sky.floor === "none" ? -99 : sky.level);
    int("lamps", l.at.length);
    if (l.at.length) (gl.uniform3fv(uniform("lampAt"), l.at.flat()), gl.uniform3fv(uniform("lampInk"), l.ink));
    gl.uniform2f(uniform("res"), view.w, view.h);
    mat("both", view.both);
    num("clip", view.clip);
    num("top", view.top ?? 1e4);
    sampler("shade_", shade ?? (plainShade ??= shadeOf(16).tex), 6);
    num("shadeOn", shade ? 1 : 0);
    mat("shadeM", shadeM);
    num("texel", 1 / size);
    const m = around.skins[["picture", "second picture"].indexOf(sky.mirror)];
    num("mirrored", m ? 1 : 0);
    sampler("mirror_", m ?? plain, 7);
  }
  const drawShape = (d: Drawn) => {
    gl.bindVertexArray(d.vao);
    if (!d.mesh.tint) gl.vertexAttrib3f(3, 1, 1, 1);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, d.mesh.count, d.count);
    gl.bindVertexArray(usual);
  };
  /** The layers of Material Lab. Without a thing they are all taken off. */
  function finishOf(s: State, n: Now | undefined, d: Drawn, skin: WebGLTexture | undefined) {
    const v = n?.v,
      id = n?.t.id.split("/")[0],
      flash = { rim: 0, glow: 0, deep: 0 };
    if (id)
      for (const [f, a] of s.flashes) {
        const on = s.now!.get(f)?.v.on;
        if (s.now!.has(f) && (!on || on === id)) (flash.rim += a.rim), (flash.glow += a.glow), (flash.deep += a.deep);
      }
    const size = v ? (Array.isArray(v.stretch) ? Math.min(...sizeOf(v)) : (v.size ?? Math.min(v.wide, v.high) / 2)) : 1,
      kind = v?.relief ? reliefs.indexOf(v.relief) : 0,
      // Those that change the whole shape, and not only its skin.
      large = kind > 7,
      tint = n?.t.chain?.findLast((m) => m.type === "tint" && !m.off),
      // How far it rises, in the world. Depth never turns a shape inside out.
      deep = kind > 0 && !(kind === 7 && !skin) ? Math.min(large ? 1 : 0.45, v!.depth * (large ? 0.6 : 0.24) * (1 + flash.deep)) * size * (large && n!.t.type === "torus" ? 0.45 : 1) : 0;
    int("relief", deep ? kind : 0);
    num("fine", (v?.fine ?? 1) / Math.max(0.2, size) ** 0.5);
    num("flow", n ? (s.sums.get(id + ".flow") ?? 0) : 0);
    num("lift", deep && (d.mesh === fineOf(n!.t.type) || (d.own && s.quality)) ? deep : 0);
    num("soft", v?.soft ?? 0);
    // A block has corners that would fold if they were pulled in, so there the hills only go outwards.
    num("mid", large && n!.t.type === "box" ? 0 : 0.5);
    num("round", v?.round ? 0.06 + v.round * 0.94 : 0);
    int("net", !d.own ? 0 : n?.t.type === "jelly" ? 2 : 1);
    num("bend", n?.t.type === "sphere" && v!.stretch.every((x: number) => x === v!.stretch[0]) ? 1 / Math.max(1e-3, size * Math.hypot(n.m[0], n.m[1], n.m[2])) : 0);
    num("ball", n?.t.type === "jelly" ? v!.size : 1);
    vec3("tone", tint ? lightOf(v![tint.id + "_colour"]) : [1, 1, 1]);
    sampler("tall_", skin ?? plain, 9);
    return { deep, flash };
  }
  function surfaces(s: State, view: View, glass: boolean, p: Play, dress: () => void, around: Around, behind?: WebGLTexture) {
    use(list.body()!);
    dress();
    vec3("right", view.shot.right);
    vec3("up", view.shot.up);
    sampler("behind_", behind ?? plain, 8);
    for (const [id, d] of s.drawn) {
      const n = s.now!.get(id);
      if (!n || !d.count || d.mesh === twig || d.mesh === capsule || late(n) !== glass) continue;
      const missing = n.t.type === "mesh" && !p.models(n.v.model),
        skin = skinTex(s, n.v.skin, around);
      int("kind", missing ? 4 : materials.indexOf(n.v.material));
      vec3("colour", lightOf(n.v.colour));
      num("rough", n.v.rough);
      num("skinned", skin ? 1 : 0);
      sampler("skin_", skin ?? plain, 9);
      const { deep, flash } = finishOf(s, n, d, skin);
      num("glow", n.v.glow + flash.glow);
      num("bump", deep);
      for (const k of ["clear", "oil", "holo", "brush", "wax", "fuzz"]) num(k, n.v[k] ?? 0);
      num("rim", (n.v.rim ?? 0) + flash.rim);
      vec3("rimc", lightOf(n.v.rimc ?? "#ffffff"));
      drawShape(d);
    }
    for (const [id, d] of s.drawn) {
      const n = s.now!.get(id.replace("~", ""));
      if (!n || !d.count || (d.mesh !== twig && d.mesh !== capsule) || (n.v.material === "glass") !== glass) continue;
      const wet = n.t.type === "water";
      use(list.pipes()!);
      dress();
      vec3("right", view.shot.right);
      vec3("up", view.shot.up);
      sampler("behind_", behind ?? plain, 8);
      sampler("skin_", plain, 9);
      int("kind", wet ? 0 : materials.indexOf(n.v.material));
      int("cells", d.mesh === capsule ? 1 : 0);
      vec3("colour", [1, 1, 1]);
      vec3("inkA", wet ? [1.5, 1.6, 1.7] : lightOf(n.v.colour));
      vec3("inkB", wet ? [1.5, 1.6, 1.7] : lightOf(n.v.colour2 ?? n.v.colour));
      num("spark", n.v.spark ?? 0);
      num("rough", n.v.rough);
      num("glow", n.v.glow);
      num("skinned", 0);
      int("relief", 0);
      for (const k of ["clear", "oil", "holo", "brush", "wax", "fuzz", "rim", "bump", "lift"]) num(k, 0);
      drawShape(d);
    }
  }
  function grainsOf(s: State, n: Now, d: Dust, lens: number, least: number) {
    int("wide", d.side);
    // Fewer grains are a little larger, so the cloud weighs as much.
    num("grain", n.v.grain * Math.sqrt(d.side / d.rows));
    num("lens", lens);
    num("least", least);
    sampler("pos_", d.now.tex[0], 3);
    sampler("vel_", d.now.tex[1], 4);
    gl.drawArrays(gl.POINTS, 0, d.side * d.rows);
  }
  function strandsOf(s: State, n: Now, t: Trail, lens: number, least: number, flat: boolean) {
    const d = s.dust.get(n.t.id)!,
      { rows, every } = lengthOf(n.v.long);
    int("rows", rows);
    int("first", t.first);
    num("since", t.since / every);
    num("fine", n.v.fine);
    num("lens", lens);
    num("least", least);
    num("flat_", flat ? 1 : 0);
    sampler("past_", t.tex, 3);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, rows * 2, d.side * d.rows);
  }
  function opaque(s: State, view: View, p: Play, dress: () => void, around: Around, tier: (typeof tiers)[0]) {
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    surfaces(s, view, false, p, dress, around);
    for (const n of s.now!.values()) {
      if (n.t.type !== "passage") continue;
      const { v } = n,
        skin = skinTex(s, v.skin, around);
      use(list.passage()!);
      dress();
      mat("back", inverse(view.both));
      vec3("colour", lightOf(v.colour));
      vec3("ink", lightOf(v.lamp));
      num("wide", v.size);
      num("travel", (v.travel + (s.sums.get(n.t.id + ".speed") ?? 0)) % 1);
      num("twist", v.twist);
      num("rough", v.rough);
      num("glow", v.glow);
      num("skinned", skin ? 1 : 0);
      gl.uniform2f(uniform("bend"), v.bend, v.bendy);
      int("form", ["tunnel", "ribs", "columns", "cave"].indexOf(v.form));
      int("steps", tier.steps);
      sampler("skin_", skin ?? plain, 9);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    for (const [id, { d }] of s.drops) {
      if (!s.now!.has(id)) continue;
      const { v } = s.now!.get(id)!;
      use(list.liquid()!);
      dress();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      mat("back", inverse(view.both));
      gl.uniform4fv(uniform("drop"), pack(d.many, (i) => [d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2], d.r[i]], 4));
      int("drops", d.many);
      int("kind", materials.indexOf(v.material));
      int("steps", tier.steps);
      vec3("colour", lightOf(v.colour));
      num("melt", v.size * (0.012 + 0.17 * v.melt));
      gl.uniform2f(uniform("pixel"), view.flat ? 1 / view.lens : 0, view.flat ? 0 : 1 / view.lens);
      num("rough", v.rough);
      num("glow", v.glow);
      num("oil", v.oil);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }
    for (const [id, t] of s.trails) {
      if (!s.now!.has(id)) continue;
      const n = s.now!.get(id)!,
        { v } = n;
      use(list.threads()!);
      dress();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      vec3("colour", lightOf(v.colour));
      vec3("colour2", lightOf(v.colour2));
      num("rough", v.rough);
      num("glow", v.glow);
      num("spark", v.spark);
      strandsOf(s, n, t, view.lens, Math.max(1.1, view.h / 800), view.flat);
      gl.disable(gl.BLEND);
    }
    for (const n of s.now!.values()) {
      const d = n.t.type === "dust" ? s.dust.get(n.t.id) : undefined;
      if (!d) continue;
      use(list.dust()!);
      dress();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      vec3("colour", lightOf(n.v.colour));
      vec3("colour2", lightOf(n.v.colour2));
      num("rough", n.v.rough);
      num("spark", n.v.spark);
      num("flat_", view.flat ? 1 : 0);
      vec3("right", view.shot.right);
      vec3("up", view.shot.up);
      vec3("ahead", view.shot.ahead);
      grainsOf(s, n, d, view.lens, Math.max(1.3, view.h / 620));
      gl.disable(gl.BLEND);
    }
  }
  function sparkle(s: State, view: View) {
    if (!s.bursts.length) return;
    use(list.sparks()!);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    mat("both", view.both);
    vec3("eye", view.eye);
    num("clip", view.clip);
    for (const b of s.bursts) {
      const n = s.now!.get(b.thing),
        d = s.sparks.get(b.thing);
      if (!n || !d) continue;
      const { v } = n;
      mat("put", v.on && s.forms.has(v.on) ? s.forms.get(v.on)!.m : b.put);
      num("age", b.age);
      num("life", v.life);
      num("force", v.force * (0.5 + 0.5 * b.force));
      num("fall", v.fall);
      num("fine", Math.max(v.fine, (0.6 / view.lens) * 5));
      num("seed", b.seed);
      vec3("colour", lightOf(v.colour));
      num("glow", v.glow);
      gl.bindVertexArray(d.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(d.count, Math.round(v.amount * (0.4 + 0.6 * b.force))));
      gl.bindVertexArray(usual);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  /** Where sparks come from. Made once, and thrown from there again and again. */
  function kindle(s: State, p: Play) {
    for (const n of s.now!.values()) {
      if (n.t.type !== "sparks") continue;
      const on = n.v.on ? s.forms.get(n.v.on) : undefined,
        mesh = on ? (meshFor(on, p) ?? meshOf("sphere")!) : meshOf("sphere")!,
        size: Vec = on ? sizeOf(on.v) : [n.v.size, n.v.size, n.v.size],
        key = [on?.t.id, on?.v.model, mesh.count, ...size.map((x) => x.toFixed(2)), p.world.seed].join(),
        had = s.sparks.get(n.t.id);
      if (had?.key === key) continue;
      const next = chances(p.world.seed + 5),
        spots = skinOf(mesh, 600, p.world.seed + 3, placed([0, 0, 0], [0, 0, 0], size.map((x) => Math.max(1e-3, x)) as Vec)),
        vao = had?.vao ?? gl.createVertexArray()!,
        buffer = had?.buffer ?? gl.createBuffer()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, pack(600, (i) => [...spots[i].at, ...spots[i].way, next(), next(), next(), next()], 10), gl.STATIC_DRAW);
      [3, 3, 4].forEach((k, i) => (gl.enableVertexAttribArray(i), gl.vertexAttribPointer(i, k, gl.FLOAT, false, 40, [0, 12, 24][i]), gl.vertexAttribDivisor(i, 1)));
      gl.bindVertexArray(usual);
      s.sparks.set(n.t.id, { vao, buffer, key, count: 600 });
    }
    for (const [id, d] of s.sparks) if (!s.now!.has(id)) (gl.deleteVertexArray(d.vao), gl.deleteBuffer(d.buffer), s.sparks.delete(id));
  }
  /** What the first lamp sees. Shared by every view of the same moment. */
  function shadows(s: State, tier: (typeof tiers)[0], aim: Vec, around: Around): { tex?: WebGLTexture; m: Mat; size: number } {
    const lamps = [...s.now!.values()].filter((n) => n.t.type === "light").slice(0, 4);
    s.lights = { at: lamps.map((n) => [n.m[12], n.m[13], n.m[14]] as Vec), ink: lamps.flatMap((n) => mul(lightOf(n.v.colour), n.v.strength)), through: lamps[0]?.v.through ?? "nothing" };
    const none = { m: placed([0, 0, 0], [0, 0, 0], [1, 1, 1]), size: 16 };
    if (!lamps.length || !(s.drawn.size || s.dust.size || s.lights.through !== "nothing")) return none;
    const from = s.lights.at[0],
      wide = 5.5,
      way = unit(from.map((v, i) => v - aim[i]) as Vec),
      m = times(ortho(wide, wide, 0, 40), look(add(aim, mul(way, 20)), aim).view),
      page = shadeOf(tier.shade);
    gl.bindFramebuffer(gl.FRAMEBUFFER, page.fbo);
    gl.viewport(0, 0, tier.shade, tier.shade);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    use(list.bodyShade()!);
    mat("both", m);
    for (const [id, d] of s.drawn) {
      const n = s.now!.get(id.replace("~", ""));
      if (!n || !d.count || ["glass", "glow"].includes(n.v.material)) continue;
      const piped = d.mesh === twig || d.mesh === capsule;
      use(list[piped ? "pipeShade" : "bodyShade"]()!);
      mat("both", m);
      if (piped) int("cells", d.mesh === capsule ? 1 : 0);
      int("kind", materials.indexOf(n.v.material));
      if (!piped) finishOf(s, isShape(n.t) || d.own ? n : undefined, d, skinTex(s, n.v.skin, around));
      drawShape(d);
    }
    for (const n of s.now!.values()) {
      const d = n.t.type === "dust" ? s.dust.get(n.t.id) : undefined;
      if (!d) continue;
      use(list.dustShade()!);
      mat("both", m);
      grainsOf(s, n, d, tier.shade / 2 / wide, 1);
    }
    for (const [id, t] of s.trails) {
      if (!s.now!.has(id)) continue;
      use(list.threadShade()!);
      mat("both", m);
      vec3("ahead", mul(way, -1));
      strandsOf(s, s.now!.get(id)!, t, tier.shade / 2 / wide, 1, true);
    }
    return { tex: page.tex, m, size: tier.shade };
  }
  /** How far away everything is that has been painted so far. */
  function depthOf(room: number, from: WebGLFramebuffer, w: number, h: number): WebGLTexture {
    const key = `${room}/${w}/${h}`;
    let d = depths.get(key);
    if (!d) {
      for (const [k, v] of depths) if (k.startsWith(room + "/")) (gl.deleteTexture(v.tex), gl.deleteFramebuffer(v.fbo), depths.delete(k));
      depths.set(key, (d = rooms[room].page(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST, true)));
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    return d.tex;
  }
  function picture(s: State, p: Play, e: Eye, to: Target, room: number, around: Around, shade: ReturnType<typeof shadows>, tier: (typeof tiers)[0]) {
    const now = s.now!,
      sky = now.get(AIR)!.v,
      one = shot(e, to.w / to.h),
      { screen } = rooms[room];
    const lens = (one.proj[5] * to.h) / 2,
      view: View = { shot: one, both: one.both, eye: one.eye, clip: -1e4, w: to.w, h: to.h, lens, flat: !!e.flat };
    let under: WebGLTexture | undefined;
    // Water is a mirror too, and there is only one at a time.
    const sea = s.sea && now.get(s.sea.id),
      level = sea ? sea.m[13] : sky.level;
    if ((sea || sky.floor === "polished") && tier.mirror && one.eye[1] > level) {
      // The world once more, upside down, for the floor to show.
      const w = Math.max(2, to.w >> 1),
        h = Math.max(2, to.h >> 1),
        film = screen(1, w, h),
        flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * level, 0, 1]);
      const low: View = { ...view, both: times(one.both, flip), eye: [one.eye[0], 2 * level - one.eye[1], one.eye[2]], clip: level, w, h, lens: lens / 2 };
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const dress = () => lightUp(s, low, shade.tex, shade.m, shade.size, around);
      opaque(s, low, p, dress, around, tier);
      surfaces(s, low, true, p, dress, around);
      sparkle(s, low);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.many);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.one.fbo);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      under = film.one.tex;
    }
    const film = screen(0, to.w, to.h),
      dress = () => lightUp(s, view, shade.tex, shade.m, shade.size, around);
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
    gl.viewport(0, 0, to.w, to.h);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    if (sky.back === "the sky") {
      gl.disable(gl.DEPTH_TEST);
      use(list.sky()!);
      dress();
      mat("back", one.back);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (sky.floor !== "none") {
      gl.enable(gl.DEPTH_TEST);
      use(list.floor()!);
      dress();
      vec3("mid", e.aim);
      vec3("colour", lightOf(sky.ground));
      num("shiny", under && !sea ? 1 : 0);
      sampler("under_", (!sea && under) || plain, 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }
    opaque(s, view, p, dress, around, tier);
    const develop = () => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.many);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.one.fbo);
      gl.blitFramebuffer(0, 0, to.w, to.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    };
    const seeThrough = (v: View) => {
      if (![...s.drawn.keys()].some((id) => now.has(id) && late(now.get(id)!))) return;
      develop();
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
      gl.enable(gl.DEPTH_TEST);
      surfaces(s, v, true, p, () => lightUp(s, v, shade.tex, shade.m, shade.size, around), around, film.one.tex);
    };
    // Glass in water is painted twice: first what is under the surface, and the rest when the water is there to be seen through it.
    seeThrough(sea ? { ...view, top: sea.m[13] + 0.12 } : view);
    if (sea) {
      develop();
      const deep = depthOf(room, film.many, to.w, to.h),
        { v, m } = sea;
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.many);
      gl.viewport(0, 0, to.w, to.h);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use(list.water()!);
      dress();
      mat("back", one.back);
      vec3("mid", [m[12], m[13], m[14]]);
      vec3("right", one.right);
      vec3("up", one.up);
      vec3("ahead", one.ahead);
      vec3("colour", lightOf(v.colour));
      vec3("colour2", lightOf(v.colour2));
      gl.uniform2f(uniform("near"), NEAR, e.flat ? 1 : 0);
      num("size", v.size);
      num("swell", v.swell);
      num("pace", s.sums.get(sea.t.id + ".pace") ?? 0);
      num("ruffle", v.ruffle);
      num("clear", v.clear);
      num("rough", v.rough);
      num("glow", v.glow);
      num("shiny", under ? 1 : 0);
      int("squares", [96, 144, 200][s.quality]);
      sampler("waves_", s.sea!.tex, 3);
      sampler("depth_", deep, 4);
      sampler("under_", under ?? plain, 5);
      sampler("behind_", film.one.tex, 8);
      gl.drawArrays(gl.TRIANGLES, 0, [96, 144, 200][s.quality] ** 2 * 6);
      gl.disable(gl.BLEND);
      seeThrough({ ...view, clip: m[13] });
    }
    gl.enable(gl.DEPTH_TEST);
    sparkle(s, view);
    develop();
    const blur = now.get(CAMERA)!.v.blur;
    const beams = s.lights!.at.length && sky.beams > 0 ? sky.beams : 0;
    let depth: WebGLTexture = plain,
      haze: WebGLTexture | undefined,
      corners: WebGLTexture | undefined;
    const contact = s.quality ? sky.contact : 0;
    if (blur > 0 || beams || contact > 0) {
      depth = depthOf(room, film.many, to.w, to.h);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    if (contact > 0) {
      const [w, h] = [Math.max(2, to.w >> 1), Math.max(2, to.h >> 1)],
        { one: small } = screen(3, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fbo);
      gl.viewport(0, 0, w, h);
      use(list.contact()!);
      mat("back", one.back);
      vec3("eye", one.eye);
      gl.uniform2f(uniform("res"), w, h);
      gl.uniform2f(uniform("near"), NEAR, e.flat ? 1 : 0);
      num("lens", one.proj[5] / 2);
      sampler("depth_", depth, 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      corners = small.tex;
    }
    if (beams) {
      const w = Math.max(2, to.w >> 1),
        h = Math.max(2, to.h >> 1),
        { one: small } = screen(2, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fbo);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      use(list.beams()!);
      lightUp(s, { ...view, w, h }, shade.tex, shade.m, shade.size, around);
      mat("back", one.back);
      vec3("mid", e.aim);
      num("beams", beams);
      sampler("depth_", depth, 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      haze = small.tex;
    }
    use(list.finish()!);
    num("beamed", haze ? 1 : 0);
    sampler("beams_", haze ?? plain, 5);
    num("contact", corners ? contact : 0);
    sampler("contact_", corners ?? plain, 6);
    sampler("src", film.one.tex, 3);
    sampler("depth", depth, 4);
    gl.uniform2f(uniform("res"), to.w, to.h);
    gl.uniform2f(uniform("near"), NEAR, e.flat ? 1 : 0);
    num("blur", blur);
    num("focus", e.far);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
    gl.viewport(0, 0, to.w, to.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return one;
  }
  /** One moment of a world, painted for the patch and, while it is edited, for the editor. */
  function paint(id: string, p: Play, to: Target, around: Around, bench?: Bench, benchTo?: (w: number, h: number) => Target | undefined): boolean {
    if (!ready(p.world)) return false;
    let s = states.get(id);
    if (!s) states.set(id, (s = fresh()));
    gl.disable(gl.CULL_FACE);
    look_(s, p, advance(s, p));
    s.upto = bench?.upto;
    settle(s, p, to.w > 700 || !!bench);
    kindle(s, p);
    const tier = tiers[s.quality],
      e = eyeOf(s, s.now!, p),
      shade = shadows(s, tier, e.aim, around);
    let own = picture(s, p, e, to, 0, around, shade, tier);
    if (bench?.view?.width && benchTo) {
      const at = benchTo(bench.view.width, bench.view.height);
      if (at && bench.alone && s.now!.has(bench.alone.id)) {
        // On the bench in Material Lab there is one thing, and one lamp that can be carried around it.
        const all = s.now!,
          { id: only, lamp } = bench.alone,
          air = all.get(AIR)!,
          sky = { ...air, v: { ...air.v, floor: "none", fog: 0, beams: 0, back: "nothing", strength: Math.max(0.35, air.v.strength * 0.7) } },
          mid = bench.eye?.aim ?? e.aim,
          bulb = { t: { id: "bulb", type: "light" } as Thing, v: { colour: "#fff4e6", strength: 5, through: "nothing" }, m: placed(add(mid, lamp), [0, 0, 0], [1, 1, 1]) };
        s.now = new Map([[CAMERA, all.get(CAMERA)!], [AIR, sky], ...[...all].filter(([k]) => k === only || k.startsWith(only + "/") || s.flashes.has(k)), ["bulb", bulb]] as [string, Now][]);
        own = picture(s, p, bench.eye ?? e, at, 1, around, shadows(s, tier, mid, around), tier);
        s.now = all;
      } else if (at) own = picture(s, p, bench.eye ?? e, at, 1, around, shade, tier);
      bench.shot = own;
      bench.places = new Map([...s.now!].map(([k, n]) => [k, n.m]));
      bench.report = s.report;
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(usual);
    return true;
  }
  return { paint, run, sweep, forget, report: (id: string) => states.get(id)?.report };
}
