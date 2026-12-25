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
export const typed = (): Lab => ({ ...empty(), name: "Written by hand", mode: "code", code: firstCode });
export type Start = { name: string; blurb: string; make: () => Lab };
export const starts: Start[] = [
  { name: "Empty graph", blurb: "Only the output, for building from nothing", make: () => ({ ...empty(), name: "Shader" }) },
  { name: "Organic Cell", blurb: "Noise bends a circle into something alive", make: cell },
  { name: "Liquid Glass", blurb: "Bends and colours the picture you connect", make: liquid },
  { name: "Afterglow", blurb: "A star that leaves its light behind", make: echo },
  { name: "Chrome Ring", blurb: "A body in three dimensions", make: ring },
  { name: "Write GLSL", blurb: "Straight to the code, without a graph", make: typed },
];
