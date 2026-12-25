// The building blocks of Shader Lab. Each one is a line or two of GLSL with
// typed sockets. shader.ts puts them together into one program.
import { customKind } from "./custom";

/** What runs through a cable: a number, coordinates, a colour with coverage, a whole picture, or a body in three dimensions. */
export type Sort = "num" | "vec" | "col" | "tex" | "body";
export const sorts: Record<Sort, { label: string; hue: string; glsl: string }> = {
  num: { label: "number", hue: "#2fe0b5", glsl: "float" },
  vec: { label: "coordinates", hue: "#57a0ff", glsl: "vec2" },
  col: { label: "colour", hue: "#ff5d8f", glsl: "vec4" },
  tex: { label: "picture", hue: "#c792ff", glsl: "vec4" },
  body: { label: "body", hue: "#ffb02e", glsl: "float" },
};
export type In = {
  key: string;
  label: string;
  type: Sort;
  /** What it is with nothing connected. Without one, coordinates are those of the point itself. */
  value?: number | [number, number] | string;
  min?: number;
  max?: number;
  step?: number;
  /** A speed. The studio adds it up over time, so that turning it never makes the picture jump. */
  rate?: boolean;
  /** How many times a picture is read for every point. */
  reads?: number;
};
export type Out = { key: string; label: string; type: Sort };
export type Opt = { key: string; label: string; options: string[] };
export type Look = "field" | Sort;
export type Kind = {
  type: string;
  title: string;
  family: string;
  blurb: string;
  ins: In[];
  outs: Out[];
  opts?: Opt[];
  /** How its own face shows what it makes. A field is drawn as contours. */
  look?: Look;
  needs?: string[] | ((o: Record<string, string>) => string[]);
  /** Roughly what it costs, counted in simple steps. */
  cost?: number | ((o: Record<string, string>) => number);
  /** Every output as an expression. For a picture, the name of a function. For a body, how far away `q` is. */
  gl: (x: Record<string, string>, o: Record<string, string>) => Record<string, string>;
  /** What a drag on the face does: moves a centre and a size, or two values. */
  centre?: string;
  size?: string;
  drag?: [string, string];
};

const num = (key: string, label: string, value: number, min: number, max: number, step = 0.01, more: Partial<In> = {}): In => ({ key, label, type: "num", value, min, max, step, ...more });
const here: In = { key: "p", label: "coordinates", type: "vec" };
const spot = (key: string, label: string, value: [number, number] = [0, 0]): In => ({ key, label, type: "vec", value, min: -2, max: 2, step: 0.01 });
const rate = (value: number, label = "speed"): In => num("speed", label, value, -4, 4, 0.05, { rate: true });
const picture = (reads = 1): In => ({ key: "in", label: "picture", type: "tex", reads });
const colour = (key = "in", label = "colour", value = "#000000"): In => ({ key, label, type: "col", value });
const number = (label = "number"): Out[] => [{ key: "out", label, type: "num" }];
const place: Out[] = [{ key: "out", label: "coordinates", type: "vec" }];
const light: Out[] = [{ key: "out", label: "colour", type: "col" }];
const choose = (key: string, label: string, options: string[]): Opt => ({ key, label, options });

/** GLSL functions that blocks lean on. Only what is used is written out. */
export const helpers: Record<string, { needs?: string[]; code: string }> = {
  hash3: {
    code: `vec3 hash3(vec3 cell) {
  uvec3 v = uvec3(ivec3(floor(cell))) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}`,
  },
  turn: { code: `mat2 turn(float angle) { float c = cos(angle), s = sin(angle); return mat2(c, s, -s, c); }` },
  perlin: {
    needs: ["hash3"],
    code: `// Smooth noise, from -1 to 1.
float perlin(vec3 q) {
  vec3 cell = floor(q), f = q - cell, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float layer[2];
  for (int z = 0; z < 2; z++) {
    vec4 c;
    for (int i = 0; i < 4; i++) {
      vec3 corner = vec3(i & 1, i >> 1, z);
      c[i] = dot(hash3(cell + corner) * 2.0 - 1.0, f - corner);
    }
    layer[z] = mix(mix(c.x, c.y, u.x), mix(c.z, c.w, u.x), u.y);
  }
  return clamp(mix(layer[0], layer[1], u.z) * 1.5, -1.0, 1.0);
}`,
  },
  simplex: {
    needs: ["hash3"],
    code: `// Noise on tetrahedra, without the grid of Perlin noise. From -1 to 1.
float simplex(vec3 q) {
  vec3 cell = floor(q + dot(q, vec3(1.0 / 3.0))), a = q - cell + dot(cell, vec3(1.0 / 6.0));
  vec3 g = step(a.yzx, a.xyz), l = 1.0 - g, i1 = min(g, l.zxy), i2 = max(g, l.zxy);
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 corner = i == 0 ? vec3(0) : i == 1 ? i1 : i == 2 ? i2 : vec3(1);
    vec3 d = a - corner + float(i) / 6.0;
    float w = max(0.6 - dot(d, d), 0.0);
    sum += w * w * w * w * dot(hash3(cell + corner) * 2.0 - 1.0, d);
  }
  return clamp(sum * 42.0, -1.0, 1.0);
}`,
  },
  fractal: {
    needs: ["perlin"],
    code: `// Five sizes of noise on top of each other. From -1 to 1.
float fractal(vec3 q) {
  float sum = 0.0, size = 0.55;
  for (int i = 0; i < 5; i++) { sum += size * perlin(q); q = q * 2.03 + 17.3; size *= 0.5; }
  return clamp(sum * 1.3, -1.0, 1.0);
}`,
  },
  cells: {
    needs: ["hash3"],
    code: `// Distance to the nearest point, to the border between cells, and a number for each cell.
vec3 cells(vec2 q, float t) {
  vec2 cell = floor(q), f = q - cell, near = vec2(0), at = vec2(0);
  float d = 9.0, border = 9.0, id = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(i % 3, i / 3) - 1.0;
    vec3 h = hash3(vec3(cell + o, 7.0));
    vec2 r = o + 0.5 + 0.4 * sin(t * (0.6 + h.z) + 6.2831853 * h.xy) - f;
    if (dot(r, r) < d) { d = dot(r, r); near = r; at = o; id = h.z; }
  }
  for (int i = 0; i < 25; i++) {
    vec2 o = at + vec2(i % 5, i / 5) - 2.0;
    vec3 h = hash3(vec3(cell + o, 7.0));
    vec2 r = o + 0.5 + 0.4 * sin(t * (0.6 + h.z) + 6.2831853 * h.xy) - f;
    if (dot(r - near, r - near) > 1e-5) border = min(border, dot(0.5 * (near + r), normalize(r - near)));
  }
  return vec3(sqrt(d), border, id);
}`,
  },
  polygon: {
    code: `float polygon(vec2 q, float radius, float sides) {
  float n = max(3.0, floor(sides + 0.5)), k = 6.2831853 / n, a = atan(q.x, q.y);
  return cos(floor(0.5 + a / k) * k - a) * length(q) - radius * cos(k * 0.5);
}`,
  },
  star: {
    code: `float star(vec2 q, float radius, float points, float inner) {
  float n = max(3.0, floor(points + 0.5)), k = 6.2831853 / n, a = atan(q.x, q.y);
  float h = abs(mod(a + k * 0.5, k) - k * 0.5), r = length(q);
  vec2 s = r * vec2(cos(h), sin(h)), tip = vec2(radius, 0), dent = radius * inner * vec2(cos(k * 0.5), sin(k * 0.5));
  vec2 e = dent - tip, w = s - tip;
  vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
  return length(b) * sign(w.x * -e.y + w.y * e.x) * -1.0;
}`,
  },
  gradient: {
    code: `// Up to six colours, each with its place from 0 to 1 in the last number.
vec4 gradient(vec4 stops[6], float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = stops[0].rgb;
  for (int i = 1; i < 6; i++) c = mix(c, stops[i].rgb, smoothstep(stops[i - 1].a, max(stops[i].a, stops[i - 1].a + 1e-4), t));
  return vec4(c, 1);
}`,
  },
  adjust: {
    code: `vec4 adjust(vec4 c, float hue, float saturation, float contrast, float brightness) {
  vec3 k = vec3(0.57735), v = c.rgb;
  float a = hue * 6.2831853;
  v = v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
  v = mix(vec3(dot(v, vec3(0.25, 0.6, 0.15))), v, saturation);
  v = pow(max(v, 0.0) / 0.4, vec3(contrast)) * 0.4 * brightness;
  return vec4(v, c.a);
}`,
  },
  march: {
    needs: ["turn"],
    code: `float body(vec3 q, int form, float size) {
  if (form == 0) return length(q) - size;
  if (form == 1) return length(vec2(length(q.xy) - size * 0.75, q.z)) - size * 0.28;
  vec3 d = abs(q) - size * 0.62;
  return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - size * 0.08;
}
float bodyAt(vec3 q, int form, float size, float ripple, float phase) {
  float wave = ripple == 0.0 ? 0.0 : ripple * 0.12 * sin(q.x * 9.0 + phase) * sin(q.y * 9.0 - phase * 0.7) * sin(q.z * 9.0 + phase * 0.4);
  return body(q, form, size) + wave;
}
// A body lit from above. Light, rim and mask. It never takes more than 56 steps.
vec3 march(vec2 p, int form, float size, float ripple, vec2 angle, float phase) {
  vec3 eye = vec3(0, 0, 3.2), ray = normalize(vec3(p, -2.6));
  mat2 a = turn(-angle.x), b = turn(-angle.y);
  eye.yz = b * eye.yz; ray.yz = b * ray.yz; eye.xz = a * eye.xz; ray.xz = a * ray.xz;
  float t = 1.2, d = 1.0, near = 9.0;
  for (int i = 0; i < 56; i++) {
    d = bodyAt(eye + ray * t, form, size, ripple, phase) * 0.75;
    near = min(near, d);
    t += d;
    if (d < 0.001 || t > 6.0) break;
  }
  if (t > 6.0 || d > 0.02) return vec3(0, exp(-near * 9.0) * 0.35, 0);
  vec3 q = eye + ray * t, n = vec3(0);
  for (int i = 0; i < 4; i++) {
    vec3 e = 0.5773 * (2.0 * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.0);
    n += e * bodyAt(q + e * 0.002, form, size, ripple, phase);
  }
  n = normalize(n);
  vec3 sun = normalize(vec3(0.5, 0.8, 0.6));
  sun.yz = b * sun.yz; sun.xz = a * sun.xz;
  float shine = pow(max(dot(reflect(ray, n), sun), 0.0), 40.0);
  return vec3(0.08 + 0.75 * max(dot(n, sun), 0.0) + 1.2 * shine, pow(1.0 - max(dot(n, -ray), 0.0), 3.0), 1);
}`,
  },
};

const op = (name: string, gl: string) => [name, gl] as const;
const two = Object.fromEntries([
  op("add", "a + b"), op("subtract", "a - b"), op("multiply", "a * b"), op("divide", "a / (abs(b) < 1e-4 ? 1e-4 : b)"),
  op("power", "pow(max(a, 0.0), b)"), op("smallest", "min(a, b)"), op("largest", "max(a, b)"), op("remainder", "mod(a, abs(b) < 1e-4 ? 1e-4 : b)"),
]);
const one = Object.fromEntries([
  op("sine", "sin(a)"), op("cosine", "cos(a)"), op("absolute", "abs(a)"), op("fraction", "fract(a)"), op("round down", "floor(a)"),
  op("square root", "sqrt(max(a, 0.0))"), op("invert", "1.0 - a"), op("negate", "-a"),
]);
const put = (code: string, x: Record<string, string>) => code.replace(/\b([ab])\b/g, (_, k) => x[k]);

export const OUTPUT = "output";
export const PARAM = "param";
export const BUFFER = "buffer";
export const CUSTOM = "glsl";
export const RENDER = "render";
const body = (key = "in", label = "body", reads = 1): In => ({ key, label, type: "body", reads });
const form: Out[] = [{ key: "out", label: "body", type: "body" }];
const middle = [spot("centre", "centre"), num("deep", "nearer", 0, -2, 2)];
const from = (x: Record<string, string>) => `q_ - vec3(${x.centre}, ${x.deep})`;
export const kinds: Kind[] = [
  // ------------------------------------------------------------- sources
  { type: "coords", title: "Coordinates", family: "Sources", blurb: "Where each point is. The middle is 0, and the short side goes from -1 to 1.", ins: [], outs: place, gl: () => ({ out: "p" }) },
  { type: "time", title: "Time", family: "Sources", blurb: "Seconds that pass while the music plays", ins: [rate(1)], outs: number("seconds"), gl: (x) => ({ out: x.speed }) },
  { type: "size", title: "Resolution", family: "Sources", blurb: "How far the picture reaches from the middle, and its width in pixels", ins: [], outs: [{ key: "out", label: "reach", type: "vec" }, { key: "wide", label: "pixels", type: "num" }], gl: () => ({ out: "(resolution / min(resolution.x, resolution.y))", wide: "resolution.x" }) },
  { type: "pointer", title: "Pointer", family: "Sources", blurb: "Where the mouse or a finger is over the picture", ins: [], outs: [...place, { key: "down", label: "pressed", type: "num" }], gl: () => ({ out: "pointer.xy", down: "pointer.z" }) },
  { type: "number", title: "Constant", family: "Sources", blurb: "One number, for as many places as you like", ins: [num("value", "value", 0.5, -4, 4)], outs: number(), drag: ["value", "value"], gl: (x) => ({ out: x.value }) },
  { type: PARAM, title: "Parameter", family: "Sources", blurb: "A knob on the outside of the module, with a socket in Patch", ins: [], outs: number(), gl: () => ({ out: "0.0" }) },
  { type: "colour", title: "Colour", family: "Sources", blurb: "One colour", ins: [colour("value", "colour", "#ff5d8f")], outs: light, gl: (x) => ({ out: x.value }) },
  { type: "picture", title: "Patch picture", family: "Sources", blurb: "What is connected to the module in Patch", ins: [], outs: [{ key: "out", label: "picture", type: "tex" }], opts: [choose("which", "socket", ["first", "second"])], gl: (_, o) => ({ out: o.which === "second" ? "picture2" : "picture" }) },
  { type: "image", title: "Image", family: "Sources", blurb: "A photograph or a film from this browser", ins: [], outs: [{ key: "out", label: "picture", type: "tex" }], gl: () => ({ out: "blank" }) },
  { type: "camera", title: "Camera", family: "Sources", blurb: "What the camera sees, once you have turned it on", ins: [], outs: [{ key: "out", label: "picture", type: "tex" }], gl: () => ({ out: "blank" }) },
  // --------------------------------------------------------------- audio
  { type: "sound", title: "Sound", family: "Audio", blurb: "How strong the bass, the middle, the treble or the beat is right now", ins: [num("amount", "amount", 1, 0, 4)], outs: number(), opts: [choose("what", "hears", ["bass", "mid", "treble", "loudness", "beat", "strikes"])], gl: (x, o) => ({ out: `${{ loudness: "loud", strikes: "hit" }[o.what] ?? o.what} * ${x.amount}` }) },
  { type: "fft", title: "Spectrum", family: "Audio", blurb: "How strong each pitch is, from bass at 0 to treble at 1", ins: [num("at", "pitch", 0.2, 0, 1)], outs: number(), cost: 2, gl: (x) => ({ out: `spectrum(${x.at})` }) },
  { type: "wave", title: "Waveform", family: "Audio", blurb: "The sound wave itself, from -1 to 1", ins: [num("at", "place", 0.5, 0, 1)], outs: number(), cost: 2, gl: (x) => ({ out: `waveform(${x.at})` }) },
  // -------------------------------------------------------------- fields
  { type: "circle", title: "Circle", family: "Fields", blurb: "Distance to a circle: below zero inside it, above zero outside", look: "field", ins: [here, spot("centre", "centre"), num("radius", "radius", 0.5, 0, 2)], outs: number("distance"), centre: "centre", size: "radius", gl: (x) => ({ out: `length(${x.p} - ${x.centre}) - ${x.radius}` }) },
  { type: "box", title: "Box", family: "Fields", blurb: "Distance to a rectangle with round or sharp corners", look: "field", ins: [here, spot("centre", "centre"), num("width", "width", 0.5, 0, 2), num("height", "height", 0.4, 0, 2), num("round", "round", 0.05, 0, 1)], outs: number("distance"), centre: "centre", size: "width", needs: ["box"], gl: (x) => ({ out: `box(${x.p} - ${x.centre}, vec2(${x.width}, ${x.height}), ${x.round})` }) },
  { type: "polygon", title: "Polygon", family: "Fields", blurb: "Distance to a shape with as many sides as you like", look: "field", ins: [here, spot("centre", "centre"), num("radius", "radius", 0.6, 0, 2), num("sides", "sides", 6, 3, 12, 1)], outs: number("distance"), centre: "centre", size: "radius", needs: ["polygon"], cost: 3, gl: (x) => ({ out: `polygon(${x.p} - ${x.centre}, ${x.radius}, ${x.sides})` }) },
  { type: "star", title: "Star", family: "Fields", blurb: "Distance to a star", look: "field", ins: [here, spot("centre", "centre"), num("radius", "radius", 0.7, 0, 2), num("points", "points", 5, 3, 16, 1), num("inner", "inner", 0.45, 0.05, 1)], outs: number("distance"), centre: "centre", size: "radius", needs: ["star"], cost: 4, gl: (x) => ({ out: `star(${x.p} - ${x.centre}, max(${x.radius}, 0.001), ${x.points}, ${x.inner})` }) },
  { type: "line", title: "Line", family: "Fields", blurb: "Distance to a line between two points", look: "field", ins: [here, spot("a", "from", [-0.7, -0.3]), spot("b", "to", [0.7, 0.3]), num("width", "width", 0.05, 0, 1)], outs: number("distance"), centre: "a", needs: ["segment"], gl: (x) => ({ out: `segment(${x.p}, ${x.a}, ${x.b}) - ${x.width}` }) },
  { type: "join", title: "Join fields", family: "Fields", blurb: "Melts two shapes together, cuts one out of the other or keeps what they share", look: "field", ins: [num("a", "first", 1, -2, 2), num("b", "second", 1, -2, 2), num("soft", "soft", 0.2, 0, 1)], outs: number("distance"), opts: [choose("way", "way", ["together", "cut out", "shared"])], needs: ["melt"], cost: 2,
    gl: (x, o) => ({ out: o.way === "cut out" ? `-melt(-(${x.a}), ${x.b}, ${x.soft})` : o.way === "shared" ? `-melt(-(${x.a}), -(${x.b}), ${x.soft})` : `melt(${x.a}, ${x.b}, ${x.soft})` }) },
  { type: "noise", title: "Noise", family: "Fields", blurb: "Clouds that never repeat, as a number and as a direction to push things in", ins: [here, num("scale", "detail", 2, 0.1, 20, 0.1), rate(0.3)], outs: [{ key: "out", label: "number", type: "num" }, { key: "drift", label: "direction", type: "vec" }], opts: [choose("kind", "kind", ["Perlin", "Simplex", "fractal", "cellular"])], drag: ["speed", "scale"],
    needs: (o) => [{ Perlin: "perlin", Simplex: "simplex", fractal: "fractal", cellular: "cells" }[o.kind]!], cost: (o) => ({ Perlin: 8, Simplex: 6, fractal: 36, cellular: 28 })[o.kind]!,
    gl: (x, o) => {
      if (o.kind === "cellular") return { out: `clamp(1.0 - cells(${x.p} * ${x.scale}, ${x.speed} * 3.0).x, 0.0, 1.0)`, drift: `cells(${x.p} * ${x.scale}, ${x.speed} * 3.0).xy * 2.0 - 1.0` };
      const f = o.kind.toLowerCase(), q = `vec3(${x.p} * ${x.scale}, ${x.speed})`;
      return { out: `0.5 + 0.5 * ${f}(${q})`, drift: `vec2(${f}(${q}), ${f}(${q} + 31.7))` };
    } },
  { type: "voronoi", title: "Voronoi", family: "Fields", blurb: "Living cells: how near the middle, how near the border, and a number for each", ins: [here, num("scale", "detail", 3, 0.2, 20, 0.1), rate(0.6)], outs: [{ key: "out", label: "distance", type: "num" }, { key: "border", label: "border", type: "num" }, { key: "id", label: "which cell", type: "num" }], needs: ["cells"], cost: 28, drag: ["speed", "scale"],
    gl: (x) => { const c = `cells(${x.p} * ${x.scale}, ${x.speed})`; return { out: c + ".x", border: c + ".y", id: c + ".z" }; } },
  // ---------------------------------------------------------------- math
  { type: "math", title: "Math", family: "Math", blurb: "Two numbers become one", ins: [num("a", "first", 0, -4, 4), num("b", "second", 1, -4, 4)], outs: number(), opts: [choose("op", "does", Object.keys(two))], gl: (x, o) => ({ out: put(two[o.op], x) }) },
  { type: "shape", title: "Function", family: "Math", blurb: "Sine, cosine, absolute value and other curves", ins: [num("a", "number", 0, -4, 4), num("times", "times", 1, -20, 20, 0.1)], outs: number(), opts: [choose("op", "does", Object.keys(one))], gl: (x, o) => ({ out: put(one[o.op], { a: `(${x.a} * ${x.times})` }) }) },
  { type: "mix", title: "Mix", family: "Math", blurb: "From one number to another", ins: [num("a", "from", 0, -4, 4), num("b", "to", 1, -4, 4), num("t", "how far", 0.5, 0, 1)], outs: number(), gl: (x) => ({ out: `mix(${x.a}, ${x.b}, ${x.t})` }) },
  { type: "clamp", title: "Clamp", family: "Math", blurb: "Never below the lowest or above the highest", ins: [num("a", "number", 0.5, -4, 4), num("low", "lowest", 0, -4, 4), num("high", "highest", 1, -4, 4)], outs: number(), gl: (x) => ({ out: `clamp(${x.a}, ${x.low}, max(${x.high}, ${x.low}))` }) },
  { type: "smooth", title: "Smoothstep", family: "Math", blurb: "A soft edge: 0 on one side, 1 on the other. Turn the two around to flip it.", ins: [num("a", "number", 0, -4, 4), num("from", "0 at", 0.02, -2, 2), num("to", "1 at", -0.02, -2, 2)], outs: number(), needs: ["edge"], drag: ["from", "to"], gl: (x) => ({ out: `edge(${x.from}, ${x.to}, ${x.a})` }) },
  { type: "split", title: "Split", family: "Math", blurb: "Coordinates as two numbers", ins: [here], outs: [{ key: "out", label: "across", type: "num" }, { key: "y", label: "up", type: "num" }], gl: (x) => ({ out: `${x.p}.x`, y: `${x.p}.y` }) },
  { type: "combine", title: "Combine", family: "Math", blurb: "Two numbers as coordinates", ins: [num("x", "across", 0, -2, 2), num("y", "up", 0, -2, 2)], outs: place, gl: (x) => ({ out: `vec2(${x.x}, ${x.y})` }) },
  // --------------------------------------------------------- coordinates
  { type: "move", title: "Move", family: "Coordinates", blurb: "Moves whatever reads these coordinates", ins: [here, spot("by", "by")], outs: place, centre: "by", gl: (x) => ({ out: `${x.p} - ${x.by}` }) },
  { type: "rotate", title: "Rotate", family: "Coordinates", blurb: "Turns the coordinates, and goes on turning if you like", ins: [here, num("angle", "angle", 0.1, -1, 1), rate(0)], outs: place, needs: ["turn"], drag: ["angle", "speed"], gl: (x) => ({ out: `turn(-(${x.angle} + ${x.speed} * 0.1) * TAU) * ${x.p}` }) },
  { type: "scale", title: "Scale", family: "Coordinates", blurb: "Larger or smaller", ins: [here, num("by", "size", 1.5, 0.05, 8, 0.05)], outs: place, drag: ["by", "by"], gl: (x) => ({ out: `${x.p} / max(${x.by}, 0.01)` }) },
  { type: "twist", title: "Twist", family: "Coordinates", blurb: "Turns more the further out it goes", ins: [here, num("amount", "amount", 0.6, -4, 4, 0.05)], outs: place, needs: ["turn"], drag: ["amount", "amount"], gl: (x) => ({ out: `turn(length(${x.p}) * ${x.amount}) * ${x.p}` }) },
  { type: "repeat", title: "Repeat", family: "Coordinates", blurb: "The same again and again, in tiles", ins: [here, num("every", "every", 0.8, 0.05, 4)], outs: [...place, { key: "id", label: "which tile", type: "num" }], needs: ["hash3"], drag: ["every", "every"], gl: (x) => { const e = `max(${x.every}, 0.02)`; return { out: `mod(${x.p} + ${e} * 0.5, ${e}) - ${e} * 0.5`, id: `hash3(vec3((${x.p} + ${e} * 0.5) / ${e}, 3.0)).x` }; } },
  { type: "mirror", title: "Mirror", family: "Coordinates", blurb: "One half is the other half reflected", ins: [here], outs: place, opts: [choose("way", "across", ["both", "sideways", "up and down"])], gl: (x, o) => ({ out: o.way === "both" ? `abs(${x.p})` : o.way === "sideways" ? `vec2(abs(${x.p}.x), ${x.p}.y)` : `vec2(${x.p}.x, abs(${x.p}.y))` }) },
  { type: "polar", title: "Polar", family: "Coordinates", blurb: "How far from the middle, and in which direction from 0 to 1", ins: [here], outs: [...place, { key: "r", label: "far", type: "num" }, { key: "a", label: "direction", type: "num" }], gl: (x) => ({ out: `vec2(length(${x.p}), atan(${x.p}.y, ${x.p}.x) / TAU + 0.5)`, r: `length(${x.p})`, a: `atan(${x.p}.y, ${x.p}.x) / TAU + 0.5` }) },
  { type: "kaleido", title: "Kaleidoscope", family: "Coordinates", blurb: "Folds the picture into mirrored slices", ins: [here, num("slices", "slices", 6, 1, 24, 1), num("angle", "angle", 0, -1, 1)], outs: place, needs: ["fold"], drag: ["angle", "slices"], gl: (x) => ({ out: `kaleido(${x.p}, ${x.slices}, ${x.angle})` }) },
  { type: "displace", title: "Displace", family: "Coordinates", blurb: "Pushes the coordinates by something else, such as noise", ins: [here, { key: "by", label: "by", type: "vec", value: [0, 0], min: -2, max: 2, step: 0.01 }, num("amount", "amount", 0.2, -2, 2)], outs: place, drag: ["amount", "amount"], gl: (x) => ({ out: `${x.p} + ${x.by} * ${x.amount}` }) },
  // -------------------------------------------------------------- colour
  { type: "gradient", title: "Gradient", family: "Colour", blurb: "A number becomes a colour on a strip of your own", ins: [num("t", "place", 0.5, 0, 1)], outs: light, needs: ["gradient"], cost: 3, gl: (x) => ({ out: `gradient(${x.stops}, ${x.t})` }) },
  { type: "palette", title: "Palette", family: "Colour", blurb: "The colours of the song, round and round", ins: [num("t", "place", 0.2, 0, 1)], outs: light, drag: ["t", "t"], gl: (x) => ({ out: `vec4(palette(${x.t}), 1.0)` }) },
  { type: "adjust", title: "Adjust", family: "Colour", blurb: "Hue, saturation, contrast and brightness", ins: [colour(), num("hue", "hue", 0, 0, 1), num("saturation", "saturation", 1, 0, 3), num("contrast", "contrast", 1, 0.2, 3), num("brightness", "brightness", 1, 0, 4)], outs: light, needs: ["adjust"], cost: 3, drag: ["hue", "saturation"], gl: (x) => ({ out: `adjust(${x.in}, ${x.hue}, ${x.saturation}, ${x.contrast}, ${x.brightness})` }) },
  { type: "lit", title: "Light up", family: "Colour", blurb: "A colour as strong as a number says, and nothing where that is 0", ins: [colour("in", "colour", "#ffffff"), num("by", "strength", 1, 0, 4)], outs: light, gl: (x) => ({ out: `${x.in} * max(${x.by}, 0.0)` }) },
  { type: "layer", title: "Layer", family: "Colour", blurb: "One colour on top of another", ins: [colour("a", "below"), { key: "b", label: "on top", type: "col", value: "#000000" }, num("amount", "amount", 1, 0, 1)], outs: light, opts: [choose("way", "way", ["over", "add", "multiply", "screen", "mix"])], needs: ["layer"],
    gl: (x, o) => ({ out: `layer(${x.a}, ${x.b}, ${x.amount}, ${["over", "add", "multiply", "screen", "mix"].indexOf(o.way)})` }) },
  { type: "parts", title: "Split colour", family: "Colour", blurb: "Red, green, blue and how much it covers", ins: [colour()], outs: [{ key: "out", label: "red", type: "num" }, { key: "g", label: "green", type: "num" }, { key: "b", label: "blue", type: "num" }, { key: "a", label: "covers", type: "num" }], gl: (x) => ({ out: `${x.in}.r`, g: `${x.in}.g`, b: `${x.in}.b`, a: `${x.in}.a` }) },
  { type: "rgb", title: "Combine colour", family: "Colour", blurb: "Red, green, blue and how much it covers, as a colour", ins: [num("r", "red", 1, 0, 4), num("g", "green", 0.4, 0, 4), num("b", "blue", 0.6, 0, 4), num("a", "covers", 1, 0, 1)], outs: light, gl: (x) => ({ out: `vec4(${x.r}, ${x.g}, ${x.b}, ${x.a})` }) },
  // ------------------------------------------------------------- effects
  { type: "glow", title: "Glow", family: "Effects", blurb: "Light around the edge of a shape", ins: [num("d", "distance", 0.2, -2, 2), num("width", "width", 0.1, 0.005, 1, 0.005), num("strength", "strength", 1, 0, 4)], outs: number(), needs: ["glow"], drag: ["width", "strength"], gl: (x) => ({ out: `glow(${x.d}, ${x.width}) * ${x.strength}` }) },
  { type: "sample", title: "Read picture", family: "Effects", blurb: "A picture seen through other coordinates: bent, turned or repeated", ins: [picture(), here], outs: light, gl: (x) => ({ out: `${x.in}(${x.p})` }) },
  { type: "blur", title: "Blur", family: "Effects", blurb: "Out of focus. Whatever comes before it is painted 16 times.", ins: [picture(16), here, num("radius", "radius", 0.06, 0, 0.5, 0.005)], outs: light, drag: ["radius", "radius"], gl: () => ({ out: "" }) },
  { type: "rgbsplit", title: "RGB Split", family: "Effects", blurb: "Red and blue slide apart", ins: [picture(3), here, num("amount", "amount", 0.03, 0, 0.5, 0.005), num("angle", "angle", 0, 0, 1)], outs: light, drag: ["angle", "amount"], gl: () => ({ out: "" }) },
  { type: "pixelate", title: "Pixelate", family: "Effects", blurb: "Coordinates in large squares", ins: [here, num("size", "size", 0.08, 0.005, 1, 0.005)], outs: place, drag: ["size", "size"], gl: (x) => ({ out: `(floor(${x.p} / max(${x.size}, 0.002)) + 0.5) * max(${x.size}, 0.002)` }) },
  { type: "dither", title: "Dither", family: "Effects", blurb: "Few levels, with the steps in between scattered as dots", ins: [colour(), num("levels", "levels", 3, 1, 16, 1), num("dots", "dots", 2, 1, 12, 1)], outs: light, needs: ["dither"], cost: 3, gl: (x) => ({ out: `dither(${x.in}, ${x.levels}, ${x.dots})` }) },
  // ------------------------------------------------------------ temporal
  { type: "previous", title: "Previous frame", family: "Temporal", blurb: "What this shader showed a moment ago. This is how it looks back without going in a circle.", ins: [], outs: [{ key: "out", label: "picture", type: "tex" }], gl: () => ({ out: "previous" }) },
  { type: "trails", title: "Trails", family: "Temporal", blurb: "What was there before fades away slowly, and can drift, turn and fall inwards", ins: [colour(), num("keep", "keeps", 0.8, 0, 1), num("zoom", "falls", 0.1, -1, 1), num("turn", "turn", 0, -1, 1), num("clear", "clear", 0, 0, 1)], outs: light, needs: ["trails"], drag: ["turn", "zoom"], cost: 3, gl: (x) => ({ out: `trails(${x.in}, p, ${x.keep}, ${x.zoom}, ${x.turn}, ${x.clear})` }) },
  { type: "accumulate", title: "Accumulate", family: "Temporal", blurb: "Light that builds up for as long as it shines, as on film", ins: [colour(), num("amount", "adds", 0.1, 0, 1), num("fade", "fades", 0.05, 0, 1), num("clear", "clear", 0, 0, 1)], outs: light, needs: ["accumulate"], drag: ["amount", "fade"], cost: 2, gl: (x) => ({ out: `accumulate(${x.in}, p, ${x.amount}, ${x.fade}, ${x.clear})` }) },
  { type: BUFFER, title: "Buffer", family: "Temporal", blurb: "Paints what comes in as a picture of its own first. Effects after it are cheap, and its last picture can go round and come back in.", ins: [colour()], outs: [{ key: "out", label: "picture", type: "tex" }, { key: "old", label: "before", type: "tex" }], opts: [choose("times", "times", ["1", "2", "4", "8", "16"]), choose("size", "size", ["full", "medium", "small"])], gl: () => ({ out: "blank", old: "blank" }) },
  // ---------------------------------------------------------------- code
  { type: CUSTOM, title: "GLSL", family: "Code", blurb: "A node of your own. Write a function, and its arguments become sockets.", ins: [], outs: light, cost: 12, gl: () => ({ out: "vec4(0)" }) },
  // ------------------------------------------------------------------ 3D
  { type: "ball", title: "Ball", family: "3D", blurb: "A body like a ball. Bodies need Render 3D to become a picture.", ins: [...middle, num("radius", "radius", 0.6, 0.02, 2)], outs: form, centre: "centre", size: "radius", gl: (x) => ({ out: `length(${from(x)}) - ${x.radius}` }) },
  { type: "block", title: "Block", family: "3D", blurb: "A body with six sides and round or sharp corners", ins: [...middle, num("width", "width", 0.45, 0.01, 2), num("height", "height", 0.45, 0.01, 2), num("depth", "depth", 0.45, 0.01, 2), num("round", "round", 0.08, 0, 1)], outs: form, centre: "centre", size: "width", needs: ["roundBlock"], cost: 2, gl: (x) => ({ out: `roundBlock(${from(x)}, vec3(${x.width}, ${x.height}, ${x.depth}), ${x.round})` }) },
  { type: "ring", title: "Ring", family: "3D", blurb: "A body like a doughnut, thick or thin", ins: [...middle, num("radius", "radius", 0.65, 0.02, 2), num("thick", "thick", 0.16, 0.005, 1)], outs: form, centre: "centre", size: "radius", gl: (x) => ({ out: `length(vec2(length((${from(x)}).xy) - ${x.radius}, q_.z - ${x.deep})) - ${x.thick}` }) },
  { type: "gyroid", title: "Gyroid", family: "3D", blurb: "An endless web of thin walls. Keep what it shares with a Ball or a Block.", ins: [num("scale", "detail", 6, 1, 20, 0.1), num("thick", "thick", 0.12, 0.005, 0.8), rate(0.4)], outs: form, needs: ["gyroidWall"], cost: 3, drag: ["thick", "scale"], gl: (x) => ({ out: `gyroidWall(q_, ${x.scale}, ${x.thick}, ${x.speed})` }) },
  { type: "fuse", title: "Fuse bodies", family: "3D", blurb: "Melts two bodies together, cuts one out of the other or keeps what they share", ins: [body("a", "first"), body("b", "second"), num("soft", "soft", 0.3, 0, 1.5)], outs: form, opts: [choose("way", "way", ["together", "cut out", "shared"])], needs: ["melt"], cost: 2, drag: ["soft", "soft"],
    gl: (x, o) => ({ out: o.way === "cut out" ? `-melt(-${x.a}(q_), ${x.b}(q_), ${x.soft})` : o.way === "shared" ? `-melt(-${x.a}(q_), -${x.b}(q_), ${x.soft})` : `melt(${x.a}(q_), ${x.b}(q_), ${x.soft})` }) },
  { type: "spin", title: "Turn body", family: "3D", blurb: "Turns a body, and goes on turning if you like", ins: [body(), num("across", "turn", 0, -1, 1), num("up", "tilt", 0.1, -1, 1), rate(0.5)], outs: form, needs: ["spinBody"], cost: 3, drag: ["across", "up"], gl: (x) => ({ out: `${x.in}(spinBody(q_, vec2(${x.across} * TAU + ${x.speed}, ${x.up} * TAU)))` }) },
  { type: "wring", title: "Twist body", family: "3D", blurb: "Wrings a body around its middle, as a wet cloth", ins: [body(), num("amount", "amount", 1.2, -5, 5, 0.05)], outs: form, needs: ["turn"], cost: 3, drag: ["amount", "amount"], gl: (x) => ({ out: `${x.in}(vec3(turn(q_.y * ${x.amount}) * q_.xz, q_.y).xzy) * 0.7` }) },
  { type: "many", title: "Repeat body", family: "3D", blurb: "The same body again and again, as far as you can see", ins: [body(), num("every", "every", 1.2, 0.2, 4, 0.05), num("reach", "how many", 2, 0, 6, 1)], outs: form, needs: ["manyBodies"], cost: 2, drag: ["reach", "every"], gl: (x) => ({ out: `${x.in}(manyBodies(q_, ${x.every}, ${x.reach}))` }) },
  { type: "swell", title: "Swell", family: "3D", blurb: "Makes the skin of a body swell by a number, such as noise or the bass", ins: [body(), num("by", "by", 1, -4, 4), num("amount", "amount", 0.1, -1, 1)], outs: form, drag: ["amount", "amount"], gl: (x) => ({ out: `(${x.in}(q_) - ${x.by} * ${x.amount}) * 0.75` }) },
  { type: "rough", title: "Rough skin", family: "3D", blurb: "Living bumps all over a body", ins: [body(), num("amount", "amount", 0.18, 0, 1), num("scale", "detail", 2.2, 0.2, 12, 0.1), rate(0.4)], outs: form, needs: ["simplex"], cost: 7, drag: ["amount", "scale"], gl: (x) => ({ out: `(${x.in}(q_) + simplex(q_ * ${x.scale} + vec3(0, 0, ${x.speed})) * ${x.amount}) * 0.75` }) },
  { type: RENDER, title: "Render 3D", family: "3D", blurb: "Light and a camera for a body. A picture can lie on its skin, and another one can be reflected in it.", ins: [body("in", "body", 74), here, colour("colour", "colour", "#8f86ff"), { key: "skin", label: "skin", type: "tex", reads: 1 }, { key: "sky", label: "reflects", type: "tex", reads: 1 }, num("shine", "shine", 0.6, 0, 2), num("across", "turn", 0.05, -1, 1), num("up", "tilt", 0.05, -1, 1), rate(0.3), num("zoom", "closer", 1, 0.3, 3)], outs: [{ key: "out", label: "colour", type: "col" }, { key: "light", label: "light", type: "num" }, { key: "rim", label: "rim", type: "num" }, { key: "mask", label: "mask", type: "num" }], needs: ["spinBody", "studioLamp"], cost: 30, drag: ["across", "up"], gl: () => ({ out: "" }) },
  { type: "solid", title: "Solid", family: "3D", blurb: "A sphere, a torus or a cube with light on it", ins: [here, num("size", "size", 0.8, 0.05, 1.5), num("ripple", "ripple", 0, 0, 2), num("across", "turn", 0.08, -1, 1), num("up", "tilt", 0.08, -1, 1), rate(0.4)], outs: [{ key: "out", label: "light", type: "num" }, { key: "rim", label: "rim", type: "num" }, { key: "mask", label: "mask", type: "num" }], opts: [choose("form", "form", ["sphere", "torus", "cube"])], needs: ["march"], cost: 190, drag: ["across", "up"],
    gl: (x, o) => { const m = `march(${x.p}, ${["sphere", "torus", "cube"].indexOf(o.form)}, ${x.size}, ${x.ripple}, vec2(${x.across} * TAU + ${x.speed}, ${x.up} * TAU), ${x.speed} * 3.0)`; return { out: m + ".x", rim: m + ".y", mask: m + ".z" }; } },
  { type: OUTPUT, title: "Output", family: "", blurb: "What the module shows in Patch", ins: [colour("in", "colour")], outs: [], look: "col", gl: () => ({}) },
];

Object.assign(helpers, {
  box: { code: `float box(vec2 q, vec2 size, float round) {
  round = min(round, min(size.x, size.y));
  vec2 d = abs(q) - size + round;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - round;
}` },
  segment: { code: `float segment(vec2 q, vec2 a, vec2 b) {
  vec2 e = b - a, w = q - a;
  return length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0));
}` },
  melt: { code: `float melt(float a, float b, float soft) {
  float k = max(soft, 1e-4), h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}` },
  edge: { code: `// smoothstep that also works backwards.
float edge(float zero, float one, float x) {
  float t = clamp((x - zero) / (abs(one - zero) < 1e-5 ? 1e-5 : one - zero), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}` },
  glow: { code: `float glow(float d, float width) { float x = abs(d) / max(width, 1e-4); return exp(-x * 1.6) + 0.25 / (1.0 + x * x); }` },
  fold: { code: `vec2 kaleido(vec2 q, float slices, float angle) {
  float k = TAU / max(1.0, floor(slices + 0.5)), a = atan(q.y, q.x) - angle * TAU;
  a = abs(mod(a, k) - k * 0.5) + angle * TAU;
  return length(q) * vec2(cos(a), sin(a));
}` },
  layer: { code: `vec4 layer(vec4 below, vec4 top, float amount, int way) {
  if (way == 1) return vec4(below.rgb + top.rgb * amount, max(below.a, top.a * amount));
  if (way == 2) return vec4(below.rgb * mix(vec3(1), top.rgb, amount), below.a);
  if (way == 3) { vec4 a = clamp(below, 0.0, 1.0), b = clamp(top * amount, 0.0, 1.0); return a + b - a * b; }
  if (way == 4) return mix(below, top, amount);
  return below * (1.0 - clamp(top.a * amount, 0.0, 1.0)) + top * amount;
}` },
  dither: { code: `vec4 dither(vec4 c, float levels, float dots) {
  ivec2 q = ivec2(gl_FragCoord.xy / max(1.0, floor(dots + 0.5))) & 3;
  int e = q.x ^ q.y, m = (e & 1) * 8 + (q.y & 1) * 4 + (e >> 1) * 2 + (q.y >> 1);
  float t = (float(m) + 0.5) / 16.0, n = max(1.0, floor(levels + 0.5));
  return vec4(floor(sqrt(clamp(c.rgb, 0.0, 1.0)) * n + t) / n, c.a);
}` },
  trails: { needs: ["turn"], code: `vec4 trails(vec4 now, vec2 p, float keep, float zoom, float angle, float clear) {
  vec2 q = turn(angle * 0.05 * frames) * p;
  vec4 old = previous(q * (1.0 - zoom * 0.04 * frames)) * pow(clamp(keep, 0.0, 1.0) * 0.19 + 0.8, frames) * step(0.001, keep);
  return max(now, clear > 0.5 ? vec4(0) : max(old - 0.0012, 0.0));
}` },
  accumulate: { code: `vec4 accumulate(vec4 now, vec2 p, float amount, float fade, float clear) {
  vec4 old = previous(p);
  return min((clear > 0.5 ? vec4(0) : old * pow(1.0 - clamp(fade, 0.0, 1.0) * 0.5, frames)) + now * amount * frames, vec4(20, 20, 20, 1));
}` },
});

Object.assign(helpers, {
  roundBlock: { code: `float roundBlock(vec3 q, vec3 size, float round) {
  round = min(round, min(size.x, min(size.y, size.z)));
  vec3 d = abs(q) - size + round;
  return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - round;
}` },
  gyroidWall: { code: `float gyroidWall(vec3 q, float detail, float thick, float phase) {
  q = q * detail + vec3(0, 0, phase);
  return (abs(dot(sin(q), cos(q.zxy))) - thick * 2.0) / detail * 0.6;
}` },
  spinBody: { needs: ["turn"], code: `vec3 spinBody(vec3 q, vec2 angle) { q.yz = turn(angle.y) * q.yz; q.xz = turn(angle.x) * q.xz; return q; }` },
  manyBodies: { code: `vec3 manyBodies(vec3 q, float every, float reach) { return q - every * clamp(round(q / every), -vec3(floor(reach)), vec3(floor(reach))); }` },
  noBody: { code: `float noBody(vec3 q) { return 9.0; }` },
  studioLamp: { code: `// A room with one large lamp, for bodies that have nothing else to reflect.
vec3 studioLamp(vec3 r) { return palette(r.x * 0.22 + r.y * 0.12 + 0.35) * smoothstep(-0.7, 0.8, r.y) + 1.6 * smoothstep(0.62, 0.7, r.y) * smoothstep(0.75, 0.6, abs(r.x)); }` },
});

export const kindOf: Record<string, Kind> = Object.fromEntries(kinds.map((k) => [k.type, k]));
/** What a node is. One that people write themselves has its sockets from its code. */
export const kindFor = (n: { type: string; values?: Record<string, any> } | undefined): Kind | undefined => (n?.type === CUSTOM ? customKind(kindOf[CUSTOM], n.values?.head ?? "") : kindOf[n?.type ?? ""]);
export const families = ["Sources", "Audio", "Fields", "Math", "Coordinates", "Colour", "Effects", "Temporal", "3D", "Code"];
/** What can be added. Choices worth looking for by name have a place of their own. */
export type Offer = { title: string; blurb: string; family: string; type: string; values?: Record<string, string> };
const each = (type: string, key: string, names?: Record<string, string>): Offer[] => {
  const k = kindOf[type];
  return k.opts!.find((o) => o.key === key)!.options.map((v) => ({ title: names?.[v] ?? v[0].toUpperCase() + v.slice(1), blurb: k.blurb, family: k.family, type, values: { [key]: v } }));
};
export const offers: Offer[] = kinds
  .filter((k) => k.type !== OUTPUT)
  .flatMap((k): Offer[] =>
    k.type === "math" ? each("math", "op")
    : k.type === "shape" ? each("shape", "op")
    : k.type === "sound" ? each("sound", "what", { mid: "Middle" })
    : k.type === "noise" ? each("noise", "kind", { Perlin: "Perlin noise", Simplex: "Simplex noise", fractal: "Fractal noise", cellular: "Cellular noise" })
    : k.type === "solid" ? each("solid", "form")
    : [{ title: k.title, blurb: k.blurb, family: k.family, type: k.type }],
  );
