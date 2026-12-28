// The first sketch of a case: what the ready-made one has, laid out as parts that
// can be moved. And animations to begin with, which are ordinary shaders.
import { dest } from "../panel/panel";
import { find, uid, type Group, type Patch } from "../patch/graph";
import { sketch, type Lab, type LabParam } from "../patch/lab/shader";
import { coral, ring } from "../patch/lab/starts";
import { worn } from "../patch/lab/module";
import { blankCase, part, type Case, type Lane, type Part } from "./case";
import { bodyOf } from "./look";
import { dialsOf, pedal, stepsOf, voiceOf, type Dial } from "./portable";
import { portsOf } from "./ports";

export const moves = (d: Pick<Dial, "node" | "key">) => dest(`node/${d.node}/${d.key}`, "y", { smooth: 0 });
/** Every row of steps there is in the machine. */
export function lanesIn(p: Patch, g: Group): Lane[] {
  return g.members.flatMap((id): Lane[] => {
    const n = find(p, id);
    return n?.type === "steps" ? [{ node: id, row: 0 }] : n?.type === "drums" ? [0, 1, 2, 3, 4].map((row) => ({ node: id, row })) : [];
  });
}
export function drafted(p: Patch, g: Group): Case {
  const b = bodyOf({ body: g.look?.body ?? "bone", critter: "moth" }),
    voice = voiceOf(p, g),
    steps = voice && stepsOf(p, g, voice),
    dials = dialsOf(p, g),
    colours = { shell: b.shell[0], print: b.print, light: b.lit, key: b.keys, glass: b.glass, ink: b.ink },
    knobs = (x: number, y: number, across: number, size: number) => dials.map((d, i): Part => part("knob", { x: x + (i % across) * (size + 20), y: y + Math.floor(i / across) * (size + 28), w: size, h: size + 20, label: d.label, size: Math.max(7, Math.min(12, Math.floor((size + 16) / (Math.max(1, d.label.length) * 0.95)))), colour: b.marks[i % 4], dests: [moves(d)] }));
  if (pedal(p, g)) {
    const [into, out] = (["in", "out"] as const).map((io) => portsOf(p, g).find((q) => q.io === io && q.kind === "sound"));
    return blankCase({
      ...colours, w: 300, h: 460, round: 22, face: "wide",
      parts: [
        ...knobs(dials.length < 3 ? 60 : 34, 40, Math.min(3, Math.max(1, dials.length)), 64),
        part("label", { x: 30, y: 262, w: 240, h: 50, label: g.name, size: 34 }),
        ...(into ? [part("socket", { x: 226, y: 340, label: "in", port: { io: "in", node: into.node, key: into.key } })] : []),
        ...(out ? [part("socket", { x: 20, y: 340, label: "out", port: { io: "out", node: out.node, key: out.key } })] : []),
      ],
    });
  }
  const drums = voice?.type === "drums",
    act = (act: string, label: string, x: number) => part("button", { act, label, x, y: 246, w: 62, h: 34, size: 11 });
  return blankCase({
    ...colours,
    parts: [
      part("display", { x: 34, y: 34, w: 318, h: 140 }),
      ...knobs(394, 34, 3, 48),
      part("plate", { x: 634, y: 44, w: 108, h: 108, style: "holes" }),
      part("label", { x: 34, y: 186, w: 400, h: 42, label: g.name, size: 32 }),
      ...(steps ? [part("sequencer", { x: 34, y: 236, w: drums ? 580 : 480, h: 58, tools: ["step"], lanes: [{ node: steps.id, row: 0 }] })] : []),
      ...(steps ? [act("write", "write", drums ? 634 : 530)] : []),
      ...(drums ? [] : [act("hold", "hold", 600), act("down", "-", 670), act("up", "+", 706)].map((k, i) => (i ? { ...k, w: 36 } : k))),
      ...(drums ? [part("pads", { x: 34, y: 312, w: 712, h: 116, play: { node: "", steps: [0], row: 0, octave: 0, cols: 5, rows: 1 } })] : voice ? [part("keys", { x: 34, y: 312, w: 712, h: 116 })] : []),
    ],
  });
}
/** Put a painter in the case, for a screen to show. */
export function withPicture(p: Patch, g: Group, lab: Lab): { patch: Patch; id: string } {
  const id = uid(),
    mine = p.nodes.filter((n) => g.members.includes(n.id)),
    x = Math.min(...mine.map((n) => n.x)),
    y = Math.max(...mine.map((n) => n.y)) + 260;
  return {
    id,
    patch: { ...p, nodes: [...p.nodes, { id, type: "vShader", x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0, name: lab.name, values: worn({ lab }) }], groups: p.groups!.map((k) => (k.id === g.id ? { ...k, members: [...k.members, id] } : k)) },
  };
}

// --- animations -----------------------------------------------------------------------------
const knob = (key: string, label: string, value: number, min = 0, max = 1): LabParam => ({ key, label, min, max, value });
/** A ring that is struck by every note and carries the step around it. */
const orbit = (): Lab =>
  sketch("Orbit", [knob("strike", "Strike", 0, 0, 0.4), knob("place", "Place", 0), knob("size", "Size", 0.5, 0.2, 0.8), knob("glowing", "Glow", 0.4, 0, 2)], {
    around: ["rotate", { angle: 0 }],
    wide: ["math", { op: "add" }],
    circle: ["circle", { radius: 0.5 }],
    edge: ["math", { op: "add" }],
    halo: ["glow", { width: 0.05, strength: 1 }],
    dot: ["circle", { centre: [0, 0.62], radius: 0.07 }],
    shine: ["glow", { width: 0.05, strength: 1.4 }],
    both: ["math", { op: "add" }],
    ink: ["palette", { t: 0 }],
    light: ["math", { op: "add", b: 0.5 }],
    paint: ["lit"],
    tail: ["trails", { keep: 0.86, zoom: 0.12 }],
    most: ["math", { op: "multiply" }],
  }, ["place > around.angle", "size > wide.a", "strike > wide.b", "wide > circle.radius", "circle > halo.d", "around > dot.p", "dot > shine.d", "halo > both.a", "shine > both.b", "glowing > light.a", "both > most.a", "light > most.b", "ink > paint.in", "most > paint.by", "paint > tail.in", "tail > output.in"]);
/** Cells that swell with the sound. */
const pond = (): Lab =>
  sketch("Pond", [knob("swell", "Swell", 0.2, 0, 1), knob("detail", "Detail", 3, 1, 9), knob("hue", "Colour", 0, 0, 1), knob("push", "Push", 0.1, 0, 0.8)], {
    drift: ["noise", { kind: "fractal", scale: 1.4, speed: 0.3 }],
    bend: ["displace"],
    cells: ["voronoi", { scale: 3, speed: 0.6 }],
    width: ["mix", { a: 0.09, b: 0.45 }],
    wall: ["smooth", { from: 0.2, to: 0 }],
    ink: ["palette"],
    paint: ["lit"],
  }, ["drift.drift > bend.by", "push > bend.amount", "bend > cells.p", "detail > cells.scale", "swell > width.t", "width > wall.from", "cells.border > wall.a", "hue > ink.t", "ink > paint.in", "wall > paint.by", "paint > output.in"]);
/** The step that sounds, as a bright field that wanders over the screen. */
const byHand = `// A row of blocks. The one that sounds is lit, and each note shakes them all.
vec4 image(vec2 p) {
  float reach = resolution.x / min(resolution.x, resolution.y);
  float x = (p.x / reach * 0.5 + 0.5) * 16.0, i = floor(x);
  float lit = exp(-abs(i - step_ * 15.0) * 1.4);
  float tall = 0.25 + 0.55 * spectrum(i / 16.0) + 0.3 * strike * sin(i * 1.7 + time * 9.0);
  float body = step(abs(p.y), tall) * step(0.12, fract(x)) * step(fract(x), 0.88);
  return vec4(palette(i / 40.0 + strike * 0.3) * body * (0.25 + 1.6 * lit), 1);
}`.replace(/step_/g, "place");
const blocks = (): Lab => ({ ...sketch("Blocks", [knob("place", "Place", 0), knob("strike", "Strike", 0)], { ink: ["palette"] }, ["ink > output.in"]), mode: "code", code: byHand });
export const animations: { name: string; says: string; make: () => Lab; feeds: Record<string, string> }[] = [
  { name: "Orbit", says: "A ring that every note widens, with the step going around it", make: orbit, feeds: { strike: "strike", place: "step", glowing: "level" } },
  { name: "Pond", says: "Cells that swell with the sound", make: pond, feeds: { swell: "level", hue: "note", push: "strike" } },
  { name: "Chrome", says: "A solid ring that tips with the notes", make: ring, feeds: { ripple: "strike", tilt: "note", glare: "level" } },
  { name: "Coral", says: "Grows while you play", make: coral, feeds: { plant: "strike", colour: "bar" } },
  { name: "Blocks", says: "Written by hand in GLSL, to take apart", make: blocks, feeds: { place: "step", strike: "strike" } },
];
