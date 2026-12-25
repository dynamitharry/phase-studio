// What surrounds a shader: everything it can use, and the program that calls
// it. The same text is run here, listed in the editor and written to a file.
import { f, written, type Lab, type LabParam } from "./shader";

export type Offered = { name: string; says: string; call?: string };
/** Everything there is to use in GLSL, for the list and for completion. */
export const offered: Offered[] = [
  { name: "time", says: "float · seconds that pass while the music plays" },
  { name: "resolution", says: "vec2 · the size of the picture in pixels" },
  { name: "pointer", says: "vec3 · where the pointer is, and 1 in z while it is pressed" },
  { name: "bass", says: "float · how strong the low end is, 0 to 1" },
  { name: "mid", says: "float · how strong the middle is, 0 to 1" },
  { name: "treble", says: "float · how strong the high end is, 0 to 1" },
  { name: "loud", says: "float · how loud everything is, 0 to 1" },
  { name: "beat", says: "float · 1 when the bass drum in the mix hits, then falls" },
  { name: "hit", says: "float · the same for what is connected to strikes" },
  { name: "spectrum", call: "spectrum(x)", says: "float · one pitch, from bass at 0 to treble at 1" },
  { name: "waveform", call: "waveform(x)", says: "float · the sound wave, -1 to 1, for x from 0 to 1" },
  { name: "palette", call: "palette(x)", says: "vec3 · the colours of the song, round and round" },
  { name: "picture", call: "picture(p)", says: "vec4 · what is connected to picture in Patch" },
  { name: "picture2", call: "picture2(p)", says: "vec4 · what is connected to second picture" },
  { name: "photo1", call: "photo1(p)", says: "vec4 · the first Image or Camera in the graph, up to photo4" },
  { name: "previous", call: "previous(p)", says: "vec4 · what this shader showed a moment ago" },
  { name: "frames", says: "float · sixtieths of a second since the last picture, for what fades" },
];

const head = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;
const bindings = (params: LabParam[]) => `// --- from the host -------------------------------------------------
uniform vec2 resolution;   // size of the picture in pixels
uniform float time;        // seconds that pass while the music plays
uniform float frames;      // sixtieths of a second since the last picture
uniform vec3 pointer;      // x and y as p, and 1 in z while it is pressed
uniform float bass, mid, treble, loud;   // what is heard, 0 to 1
uniform float beat, hit;   // 1 on a strike, then falling to 0
uniform vec3 inks[6]; uniform float inkCount;   // the palette, in linear light
uniform sampler2D spec;    // 224 x 1, red: the spectrum from low to high
uniform sampler2D wave_;   // 512 x 1, red: the sound wave
uniform sampler2D in_, b_, x1_, x2_, x3_, x4_;   // pictures, in linear light
uniform float wired_in, wired_b, wired_x1, wired_x2, wired_x3, wired_x4;   // 1 when connected
uniform sampler2D past;    // the last picture this shader made
${params.map((a) => `uniform float ${a.key};   // ${a.label.replace(/[^\x20-\x7e]/g, "?")}, ${f(a.min)} to ${f(a.max)}, starts at ${f(a.value)}`).join("\n")}
const float PI = 3.14159265, TAU = 6.2831853;
vec2 toUv(vec2 p) { return p * min(resolution.x, resolution.y) / resolution * 0.5 + 0.5; }
vec2 mirrored(vec2 u) { return 1.0 - abs(mod(u, 2.0) - 1.0); }
vec4 blank(vec2 p) { return vec4(0); }
vec4 picture(vec2 p) { return texture(in_, mirrored(toUv(p))) * wired_in; }
vec4 picture2(vec2 p) { return texture(b_, mirrored(toUv(p))) * wired_b; }
vec4 photo1(vec2 p) { return texture(x1_, mirrored(toUv(p))) * wired_x1; }
vec4 photo2(vec2 p) { return texture(x2_, mirrored(toUv(p))) * wired_x2; }
vec4 photo3(vec2 p) { return texture(x3_, mirrored(toUv(p))) * wired_x3; }
vec4 photo4(vec2 p) { return texture(x4_, mirrored(toUv(p))) * wired_x4; }
vec4 previous(vec2 p) { return texture(past, toUv(p)); }
float spectrum(float x) { return texture(spec, vec2(clamp(x, 0.004, 0.996), 0.5)).r; }
float waveform(float x) { return texture(wave_, vec2(clamp(x, 0.0, 1.0), 0.5)).r; }
vec3 palette(float x) {
  int n = max(1, int(inkCount + 0.5)); x = fract(x) * float(n); int i = min(int(x), n - 1);
  return mix(inks[i], inks[(i + 1) % n], smoothstep(0.0, 1.0, x - float(i)));
}
float bright(vec4 c) { return dot(c.rgb, vec3(0.25, 0.6, 0.15)); }
vec4 grey(float x) { return vec4(vec3(x), clamp(x, 0.0, 1.0)); }
// --- the shader ----------------------------------------------------
`;
/** Stands in for a picture from Patch in the Lab, while nothing is connected. */
const card = `
vec4 card_(vec2 p) {
  float d = length(p), ring = step(0.5, fract(d * 4.0)) * step(d, 0.78);
  vec2 c = floor(p * 5.0); float board = mod(c.x + c.y, 2.0);
  vec3 ink = palette(atan(p.y, p.x) / TAU + 0.5);
  return vec4(mix(vec3(0.02 + 0.05 * board), ink * (0.25 + 0.75 * ring), smoothstep(0.8, 0.79, d)), 1);
}
`;
/** The same program as it is shown in the Lab. */
const onBench = (start: string) =>
  start
    .replace("vec4 picture(vec2 p) {", "vec4 card_(vec2 p);\nvec4 picture(vec2 p) { if (wired_in < 0.5) return card_(p);")
    .replace("vec4 picture2(vec2 p) {", "vec4 picture2(vec2 p) { if (wired_b < 0.5) return card_(p * 1.7);") + card;
const point = `(gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y)`;
const main = `out vec4 light;
void main() {
  vec4 c = image(${point});
  light = any(isnan(c)) || any(isinf(c)) ? vec4(0) : clamp(c, vec4(0), vec4(60, 60, 60, 1));
}
`;
// The film curve of the studio, for what is shown in the Lab.
const film = `vec3 film_(vec3 c) { c = max(c - 0.0015, 0.0); return (c * (6.2 * c + 0.5)) / (c * (6.2 * c + 1.7) + 0.06); }
`;
const shown = `uniform vec2 corner_;
out vec4 light;
void main() {
  vec4 c = image(((gl_FragCoord.xy - corner_) * 2.0 - resolution) / min(resolution.x, resolution.y));
  light = vec4(any(isnan(c)) || any(isinf(c)) ? vec3(0) : film_(clamp(c.rgb, 0.0, 60.0)), 1);
}
`;
// Numbers, distances and coordinates are not colours, so each is drawn its own way.
const showing = `uniform int stage; uniform vec2 corner_;
vec3 showCol(vec4 c) {
  ivec2 q = ivec2(floor((gl_FragCoord.xy - corner_) / 6.0));
  return film_(clamp(c.rgb, 0.0, 60.0)) + float((q.x + q.y) & 1) * 0.045 * (1.0 - clamp(c.a, 0.0, 1.0));
}
vec3 showNum(float x) { return x < 0.0 ? mix(vec3(0.02, 0.02, 0.03), vec3(0.1, 0.28, 0.75), clamp(-x, 0.0, 1.0)) : mix(vec3(0.02, 0.02, 0.03), vec3(0.93), pow(clamp(x, 0.0, 1.0), 0.8)); }
vec3 showField(float d) {
  float w = fwidth(d) + 1e-5, rings = abs(fract(d * 6.0 - 0.5) - 0.5) / 6.0;
  vec3 c = d < 0.0 ? vec3(0.95, 0.42, 0.3) * (0.35 + 0.65 * exp(d * 3.0)) : vec3(0.16, 0.36, 0.6) * exp(-d * 1.1);
  c *= 0.72 + 0.28 * smoothstep(0.0, w * 1.5, rings);
  return mix(vec3(1), c, smoothstep(0.0, w * 2.0, abs(d)));
}
vec3 showVec(vec2 q) {
  vec2 w = fwidth(q) + 1e-5, g = abs(fract(q * 4.0 - 0.5) - 0.5) / 4.0 / w, o = abs(q) / w;
  vec3 c = vec3(0.5 + 0.5 * clamp(q, -1.0, 1.0), 0.45) * 0.42;
  c = mix(c + 0.2, c, clamp(min(g.x, g.y), 0.0, 1.0));
  return mix(vec3(0.95), c, clamp(min(o.x, o.y) - 0.3, 0.0, 1.0));
}
`;
const peeking = `out vec4 light;
void main() {
  vec3 c = peek(((gl_FragCoord.xy - corner_) * 2.0 - resolution) / min(resolution.x, resolution.y));
  light = vec4(any(isnan(c)) || any(isinf(c)) ? vec3(0) : c, 1);
}
`;
/** In a running graph `passed` is already added up by the studio. */
const given = `float passed(float x) { return x; }\n`;
export type Texts = {
  /** Painted into the picture. */
  paint: string;
  /** The same, as it looks on the screen, for the large view in the Lab. */
  view: string;
  /** One step of the graph at a time. */
  probe: string;
};
const line = "#line 1\n",
  after = "\n#line 100000\n";
export function graphTexts(lab: Lab): Texts {
  const w = written(lab),
    start = head + bindings(lab.params);
  return {
    paint: start + given + w.run + main,
    view: onBench(start) + given + film + w.run + shown,
    probe: onBench(start) + given + film + showing + w.probe + peeking,
  };
}
export function codeTexts(code: string, params: LabParam[]): Texts {
  const start = head + bindings(params);
  return { paint: start + line + code + after + main, view: onBench(start) + film + line + code + after + shown, probe: "" };
}
const kept = new WeakMap<Lab, Texts>();
/** What is playing, as programs. */
export function textsOf(lab: Lab): Texts {
  let t = kept.get(lab);
  if (!t) kept.set(lab, (t = lab.mode === "code" ? codeTexts(lab.code ?? "", lab.params) : graphTexts(lab)));
  return t;
}
/** A whole fragment shader, with everything it needs written in it. */
export function exportedGlsl(lab: Lab): string {
  const [version, ...rest] = (head + bindings(lab.params)).split("\n");
  return [
    version,
    `// ${lab.name.replace(/[^\x20-\x7e]/g, "?")} · made in Shader Lab, Phase Studio`.replace("·", "-"),
    `// A fragment shader for WebGL 2. Draw one triangle that covers the screen, and set`,
    `// the uniforms under "from the host". Colours are linear light: brighten them with`,
    `// pow(c, 1.0 / 2.2) if nothing else does.`,
    ...rest,
  ].join("\n") + (lab.mode === "code" ? (lab.code ?? "") : written(lab).text) + "\n// --- the program ---------------------------------------------------\n" + main;
}
export type Fault = { line: number; text: string };
/** The driver's report as lines of what was written, in words that say something. */
export function faults(log: string): Fault[] {
  const found: Fault[] = [];
  for (const row of log.replace(/\0/g, "").split("\n")) {
    const m = /^(?:ERROR|error):\s*\d+:(\d+):\s*(.*)$/i.exec(row.trim());
    if (!m) continue;
    const at = +m[1],
      said = m[2].replace(/^'' : /, "");
    if (/no matching overloaded function|function not defined|missing/i.test(said) && at >= 100000 && /image/.test(said)) {
      found.push({ line: 1, text: "There must be a function called image: vec4 image(vec2 p) { … }" });
    } else found.push({ line: at >= 100000 ? 0 : at, text: said });
  }
  return found.length ? found : log.trim() ? [{ line: 0, text: log.trim().split("\n")[0].slice(0, 300) }] : [];
}
