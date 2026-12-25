// Shaders to begin with. Each one is an ordinary graph that can be taken apart.
import { empty, firstCode, sketch, type Lab, type LabParam } from "./shader";

const knob = (key: string, label: string, value: number, min = 0, max = 1, unit?: string): LabParam => ({ key, label, min, max, value, ...(unit ? { unit } : {}) });
export const cell = (): Lab =>
  sketch(
    "Organic Cell",
    [knob("growth", "Growth", 0.55, 0.15, 1.1), knob("distortion", "Distortion", 0.22), knob("hue", "Color", 0.1), knob("pulse", "Pulse", 0)],
    {
      place: ["coords"],
      drift: ["noise", { kind: "Simplex", scale: 1.9, speed: 0.35 }],
      bend: ["displace"],
      wall: ["circle", { radius: 0.55 }],
      body: ["smooth", { from: 0.02, to: -0.5 }],
      skin: ["glow", { width: 0.035, strength: 1 }],
      organs: ["voronoi", { scale: 4.5, speed: 0.5 }],
      veins: ["smooth", { from: 0.16, to: 0.01 }],
      inner: ["math", { op: "multiply" }],
      flesh: ["math", { op: "add" }],
      push: ["mix", { a: 0.75, b: 2.6 }],
      force: ["math", { op: "multiply" }],
      tint: ["math", { op: "add" }],
      ramp: ["gradient", { stops: [[0, "#12063a"], [0.2, "#3b1fb8"], [0.45, "#e0357f"], [0.7, "#ff8a4c"], [0.88, "#ffe7a8"], [1, "#7dfcff"]] }],
      shine: ["lit"],
    },
    [
      "place > bend.p", "drift.drift > bend.by", "distortion > bend.amount",
      "bend > wall.p", "growth > wall.radius",
      "wall > body.a", "wall > skin.d",
      "bend > organs.p", "organs.border > veins.a",
      "veins > inner.a", "body > inner.b",
      "skin > flesh.a", "inner > flesh.b",
      "pulse > push.t", "flesh > force.a", "push > force.b",
      "body > tint.a", "hue > tint.b", "tint > ramp.t",
      "ramp > shine.in", "force > shine.by", "shine > output.in",
    ],
  );
export const liquid = (): Lab =>
  sketch(
    "Liquid Glass",
    [knob("melting", "Melt", 0.18), knob("detail", "Detail", 1.6, 0.3, 6), knob("split", "Split", 0.03, 0, 0.3), knob("heat", "Heat", 0)],
    {
      source: ["picture"],
      swirl: ["noise", { kind: "fractal", scale: 1.6, speed: 0.25 }],
      bend: ["displace"],
      apart: ["rgbsplit", { amount: 0.03, angle: 0.1 }],
      tone: ["adjust", { saturation: 1.35, contrast: 1.1, brightness: 1.15 }],
      ridge: ["noise", { kind: "fractal", scale: 1.6, speed: 0.25 }],
      edge: ["smooth", { from: 0.62, to: 0.82 }],
      gloss: ["math", { op: "multiply" }],
      surface: ["layer", { way: "add", amount: 0.5 }],
    },
    [
      "detail > swirl.scale", "swirl.drift > bend.by", "melting > bend.amount",
      "source > apart.in", "bend > apart.p", "split > apart.amount",
      "apart > tone.in", "heat > tone.hue",
      "detail > ridge.scale", "ridge > edge.a", "edge > gloss.a",
      "tone > gloss.b", "tone > surface.a", "gloss > surface.b", "surface > output.in",
    ],
  );
export const echo = (): Lab =>
  sketch(
    "Afterglow",
    [knob("size", "Size", 0.32, 0.05, 1), knob("tail", "Tail", 0.86), knob("fall", "Fall", 0.35, -1, 1), knob("spin", "Spin", 0.25, -1, 1)],
    {
      clock: ["time", { speed: 0.5 }],
      way: ["shape", { op: "sine", times: 1.3 }],
      up: ["shape", { op: "cosine", times: 2.1 }],
      wide: ["math", { op: "multiply", b: 0.9 }],
      tall: ["math", { op: "multiply", b: 0.45 }],
      spot: ["combine"],
      star: ["star", { points: 5, inner: 0.5 }],
      line: ["glow", { width: 0.02, strength: 1.1 }],
      ink: ["palette"],
      slow: ["math", { op: "multiply", b: 0.2 }],
      bright: ["lit"],
      trail: ["trails", { keep: 0.86 }],
    },
    [
      "clock > way.a", "clock > up.a", "way > wide.a", "up > tall.a", "wide > spot.x", "tall > spot.y",
      "spot > star.centre", "size > star.radius", "star > line.d",
      "clock > slow.a", "slow > ink.t", "ink > bright.in", "line > bright.by",
      "bright > trail.in", "tail > trail.keep", "fall > trail.zoom", "spin > trail.turn", "trail > output.in",
    ],
  );
export const ring = (): Lab =>
  sketch(
    "Chrome Ring",
    [knob("scale", "Scale", 0.95, 0.2, 1.5), knob("ripple", "Ripple", 0.25, 0, 2), knob("tilt", "Tilt", 0.34, -0.5, 0.5), knob("glare", "Glare", 1, 0, 4)],
    {
      form: ["solid", { form: "torus", speed: 0.5 }],
      metal: ["gradient", { stops: [[0, "#05060c"], [0.35, "#273a74"], [0.65, "#9fb8ff"], [1, "#ffffff"]] }],
      halo: ["palette", { t: 0.4 }],
      rim: ["math", { op: "multiply" }],
      light: ["lit"],
      cut: ["lit"],
      both: ["layer", { way: "add" }],
    },
    ["scale > form.size", "ripple > form.ripple", "tilt > form.up", "form > metal.t", "metal > cut.in", "form.mask > cut.by", "form.rim > rim.a", "glare > rim.b", "halo > light.in", "rim > light.by", "cut > both.a", "light > both.b", "both > output.in"],
  );
const growth = `// Two dyes that feed on each other. Red is how much of the first one is gone,
// and green is the second one.
vec4 grow(vec2 p, picture before, float seed, float feed /* 0.02 to 0.07, starts at 0.037 */, float kill /* 0.05 to 0.07, starts at 0.0605 */) {
  float e = 2.0 / min(resolution.x, resolution.y);
  vec2 old = before(p).rg, sum = -old;
  for (int i = 0; i < 4; i++) {
    vec2 side = i < 2 ? vec2(i * 2 - 1, 0) : vec2(0, i * 2 - 5);
    sum += before(p + side * e).rg * 0.2 + before(p + (side + side.yx * vec2(1, -1)) * e).rg * 0.05;
  }
  float a = 1.0 - old.x, b = old.y, r = a * b * b;
  a += -sum.x - r + feed * (1.0 - a);
  b += sum.y * 0.5 + r - (feed + kill) * b;
  b = mix(b, 0.6, clamp(seed, 0.0, 1.0) * 0.5);
  return vec4(clamp(1.0 - a, 0.0, 1.0), clamp(b, 0.0, 1.0), 0, 1);
}
`,
  relief = `// Light that falls on the dye from the side, as if it were raised.
vec4 relief(vec2 p, picture dye, float tone, float glow /* 0 to 3, starts at 1 */) {
  float e = 3.0 / min(resolution.x, resolution.y), h = dye(p).g;
  vec2 slope = vec2(dye(p + vec2(e, 0)).g - dye(p - vec2(e, 0)).g, dye(p + vec2(0, e)).g - dye(p - vec2(0, e)).g);
  vec3 n = normalize(vec3(-slope * 4.0, 1));
  float lit = max(dot(n, normalize(vec3(-0.6, 0.7, 0.5))), 0.0), body = smoothstep(0.08, 0.3, h);
  vec3 ink = palette(tone + h * 1.1 + length(p) * 0.12);
  return vec4(ink * body * (0.12 + lit * 0.9) + ink * pow(1.0 - n.z, 1.5) * glow * 1.6 + vec3(pow(lit, 18.0)) * body * 0.35, 1);
}
`;
export const coral = (): Lab =>
  sketch(
    "Coral",
    [knob("plant", "Plant", 0.25, 0, 1), knob("feed", "Feed", 0.037, 0.02, 0.06), knob("colour", "Colour", 0.1), knob("shine", "Shine", 1, 0, 3)],
    {
      clock: ["time", { speed: 0.35 }],
      left: ["shape", { op: "sine", times: 1.7 }],
      high: ["shape", { op: "cosine", times: 2.3 }],
      wide: ["math", { op: "multiply", b: 1.1 }],
      tall: ["math", { op: "multiply", b: 0.65 }],
      spot: ["combine"],
      seed: ["circle", { radius: 0.05 }],
      drop: ["smooth", { from: 0.02, to: -0.01 }],
      sown: ["math", { op: "multiply" }],
      rule: ["glsl", { code: growth }],
      dish: ["buffer", { times: "16", size: "medium" }],
      paint: ["glsl", { code: relief }],
    },
    [
      "clock > left.a", "clock > high.a", "left > wide.a", "high > tall.a", "wide > spot.x", "tall > spot.y",
      "spot > seed.centre", "seed > drop.a", "drop > sown.a", "plant > sown.b",
      "sown > rule.seed", "feed > rule.feed", "dish.old > rule.before", "rule > dish.in",
      "dish > paint.dye", "colour > paint.tone", "shine > paint.glow", "paint > output.in",
    ],
  );
export const metal = (): Lab =>
  sketch(
    "Liquid Metal",
    [knob("swell", "Swell", 0, 0, 1), knob("wobble", "Wobble", 0.1, 0, 0.6), knob("shine", "Shine", 1.1, 0, 2), knob("tilt", "Tilt", 0.12, -0.5, 0.5)],
    {
      heart: ["ball", { radius: 0.5 }],
      halo: ["ring", { radius: 0.86, thick: 0.1 }],
      swing: ["spin", { up: 0.2, speed: 1.1 }],
      one: ["fuse", { soft: 0.42 }],
      skin: ["rough", { scale: 1.9, speed: 0.6 }],
      bulge: ["swell", { amount: 0.22 }],
      lit: ["render", { colour: "#1a1430", speed: 0.25 }],
    },
    ["halo > swing.in", "heart > one.a", "swing > one.b", "one > skin.in", "wobble > skin.amount", "skin > bulge.in", "swell > bulge.by", "bulge > lit.in", "shine > lit.shine", "tilt > lit.up", "lit > output.in"],
  );
export const web = (): Lab =>
  sketch(
    "Hollow Sphere",
    [knob("open", "Open", 0.1, 0.02, 0.5), knob("web", "Web", 6.5, 2, 14), knob("lamp", "Light inside", 0.6, 0, 3), knob("speed", "Speed", 0.5, 0, 3)],
    {
      shell: ["ball", { radius: 0.92 }],
      walls: ["gyroid"],
      cut: ["fuse", { way: "shared", soft: 0.05 }],
      core: ["ball", { radius: 0.3 }],
      both: ["fuse", { soft: 0.1 }],
      shade: ["render", { colour: "#ff6a3d", shine: 0.45, speed: 0.35 }],
      deep: ["circle", { radius: 0.02 }],
      warm: ["glow", { width: 0.3 }],
      tint: ["palette", { t: 0.55 }],
      ray: ["lit"],
      sum: ["layer", { way: "add" }],
    },
    ["shell > cut.a", "walls > cut.b", "open > walls.thick", "web > walls.scale", "speed > walls.speed", "cut > both.a", "core > both.b", "both > shade.in", "deep > warm.d", "lamp > warm.strength", "tint > ray.in", "warm > ray.by", "shade > sum.a", "ray > sum.b", "sum > output.in"],
  );
export const smoke = (): Lab =>
  sketch(
    "Ink Smoke",
    [knob("puff", "Puff", 0.8, 0, 3), knob("curl", "Curl", 0.012, 0, 0.05), knob("keeps", "Keeps", 0.985, 0.9, 1), knob("colour", "Colour", 0.05)],
    {
      flow: ["noise", { kind: "Simplex", scale: 1.7, speed: 0.35 }],
      rise: ["move", { by: [0, 0.004] }],
      swirl: ["displace"],
      last: ["sample"],
      fade: ["lit"],
      clock: ["time", { speed: 0.6 }],
      sway: ["shape", { op: "sine", times: 1.1 }],
      reach: ["math", { op: "multiply", b: 0.7 }],
      place: ["combine", { y: -0.55 }],
      source: ["circle", { radius: 0.09 }],
      soft: ["smooth", { from: 0.06, to: -0.08 }],
      force: ["math", { op: "multiply" }],
      slow: ["math", { op: "multiply", b: 0.13 }],
      shift: ["math", { op: "add" }],
      ink: ["palette"],
      jet: ["lit"],
      join: ["layer", { way: "add", amount: 0.35 }],
      air: ["buffer", { size: "medium" }],
      tone: ["adjust", { contrast: 1.15, brightness: 1.1 }],
    },
    [
      "rise > swirl.p", "flow.drift > swirl.by", "curl > swirl.amount", "swirl > last.p", "air.old > last.in", "last > fade.in", "keeps > fade.by",
      "clock > sway.a", "sway > reach.a", "reach > place.x", "place > source.centre", "source > soft.a", "soft > force.a", "puff > force.b",
      "clock > slow.a", "slow > shift.a", "colour > shift.b", "shift > ink.t", "ink > jet.in", "force > jet.by",
      "fade > join.a", "jet > join.b", "join > air.in", "air > tone.in", "tone > output.in",
    ],
  );
export const typed = (): Lab => ({ ...empty(), name: "Written by hand", mode: "code", code: firstCode });
/** One without a picture of its own shows a few letters instead. */
export type Start = { name: string; blurb: string; make: () => Lab; plain?: string };
export const starts: Start[] = [
  { name: "Empty graph", blurb: "Only the output, for building from nothing", plain: "+", make: () => ({ ...empty(), name: "Shader" }) },
  { name: "Organic Cell", blurb: "Noise bends a circle into something alive", make: cell },
  { name: "Liquid Glass", blurb: "Bends and colours the picture you connect", make: liquid },
  { name: "Afterglow", blurb: "A star that leaves its light behind", make: echo },
  { name: "Chrome Ring", blurb: "A body in three dimensions", make: ring },
  { name: "Coral", blurb: "Two dyes that grow into each other. Plant some where the music hits", make: coral },
  { name: "Ink Smoke", blurb: "Colour that rises, curls and lingers", make: smoke },
  { name: "Liquid Metal", blurb: "A ball and a ring that melt together", make: metal },
  { name: "Hollow Sphere", blurb: "A web in three dimensions with light inside", make: web },
  { name: "Write GLSL", blurb: "Straight to the code, without a graph. Code from Shadertoy fits too", plain: "{ }", make: typed },
];
