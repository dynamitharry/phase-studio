// What a world is made of, how it is saved, and which knobs and strikes it
// brings out to Patch. The engine that moves and paints it is in lib/world/.
import type { LabParam } from "../lab/shader";
import { cleanedLab, nameable, named } from "../lab/shader";
import { cleanedDirector, undirected, type Director } from "./director";
import type { Vec } from "$lib/world/maths";

export type Field = {
  /** It came after people had saved worlds. It is only written down when it is something else than it begins as, so that an old world stays the same. */
  later?: true;
  key: string;
  label: string;
  type: "num" | "vec" | "pick" | "col" | "thing" | "model" | "text";
  value: any;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: string[];
  /** Added up over time, so that turning it never makes anything jump. */
  rate?: boolean;
  /** The heading it stands under. */
  part?: string;
  says?: string;
  /** Only shown when this is so. */
  when?: (v: Record<string, any>) => boolean;
};
export type Kind = {
  type: string;
  title: string;
  family: "Shapes" | "Matter" | "Forces" | "Strikes" | "Stage";
  blurb: string;
  fields: Field[];
  /** It waits for strikes, and gets a socket of its own in Patch. */
  strikes?: string;
  /** There is always exactly one. */
  one?: boolean;
  hue: string;
};
export type Thing = { id: string; type: string; name: string; off?: boolean; values: Record<string, any>; /** Which knob each value follows. */ bound: Record<string, string>; /** What is done to its copies, in order. The values stand among the others, as "id_key". */ chain?: Mod[] };
export type Mod = { id: string; type: string; off?: boolean };
export type World = { name: string; seed: number; again: string; quality: string; things: Thing[]; params: LabParam[]; /** What happens in it and when, section by section. */ director?: Director };

const num = (key: string, label: string, value: number, min: number, max: number, step = 0.01, more: Partial<Field> = {}): Field => ({ key, label, type: "num", value, min, max, step, ...more });
const pick = (key: string, label: string, options: string[], more: Partial<Field> = {}): Field => ({ key, label, type: "pick", value: options[0], options, ...more });
const vec = (key: string, label: string, value: Vec, max = 10, more: Partial<Field> = {}): Field => ({ key, label, type: "vec", value, min: -max, max, step: 0.01, ...more });
const col = (key: string, label: string, value: string, more: Partial<Field> = {}): Field => ({ key, label, type: "col", value, ...more });
const thing = (key: string, label: string, more: Partial<Field> = {}): Field => ({ key, label, type: "thing", value: "", ...more });
const at = (value: Vec = [0, 0, 0]) => vec("at", "place", value);
const turn = vec("turn", "turned", [0, 0, 0], 180, { step: 1, unit: "°" });
const group = thing("group", "moves with", { says: "A Group that carries it along" });

export const skins = ["none", "picture", "second picture", "itself", "living pattern"];
const matter = (material = "metal", colour = "#c9ccda", rough = 0.25): Field[] => [
  pick("material", "material", ["metal", "matte", "glass", "glow", "wire"], { part: "Material", value: material }),
  col("colour", "colour", colour, { part: "Material" }),
  num("rough", "rough", rough, 0.02, 1, 0.01, { part: "Material", when: (v) => ["metal", "matte", "glass"].includes(v.material) }),
  num("glow", "glow", 0, 0, 6, 0.05, { part: "Material" }),
  pick("skin", "skin", skins, { part: "Material", says: "A picture from Patch, such as a Shader, laid over the surface. Itself is what this world showed a moment ago. A living pattern needs a Living pattern in the world." }),
];
export const reliefs = ["smooth", "waves", "ridges", "hammered", "scales", "stone", "woven", "the skin", "soft lumps", "folds", "melting"];
/** Layers over a material, and the shape of its surface. Everything begins at nothing. */
const finish: Field[] = [
  num("clear", "see-through", 0, 0, 1, 0.01, { part: "Finish", when: (v) => v.material !== "glass" && v.material !== "wire", says: "Shows what is solid behind it, but not other see-through things" }),
  num("oil", "oil film", 0, 0, 1, 0.01, { part: "Finish", says: "The colours of oil on water, which change with the angle" }),
  num("holo", "hologram", 0, 0, 1, 0.01, { part: "Finish", says: "A rainbow that moves as you move" }),
  num("brush", "brushed", 0, 0, 1, 0.01, { part: "Finish", says: "Fine lines that draw the light out" }),
  num("wax", "waxy", 0, 0, 1, 0.01, { part: "Finish", says: "Light goes into it and out on the other side. It is an approximation, and does not know how thick the shape is." }),
  num("fuzz", "velvet", 0, 0, 1, 0.01, { part: "Finish", says: "A soft light along the edges, as from fine hairs" }),
  num("rim", "shining rim", 0, 0, 6, 0.05, { part: "Finish" }),
  col("rimc", "rim colour", "#ffffff", { part: "Finish" }),
  pick("relief", "surface", reliefs, { part: "Relief", says: "Hills and valleys in the surface itself, which light and shadow follow. Soft lumps, folds and melting change the whole shape. The skin raises what is light in the picture on it." }),
  num("depth", "how deep", 0.3, 0, 1, 0.01, { part: "Relief", when: (v) => v.relief !== "smooth" }),
  num("fine", "how fine", 1, 0.2, 6, 0.01, { part: "Relief", when: (v) => v.relief !== "smooth" && v.relief !== "the skin" }),
  num("soft", "softened", 0, 0, 1, 0.01, { part: "Relief", when: (v) => ["hammered", "scales", "stone"].includes(v.relief), says: "Rounds off every edge, until what stood by itself melts together" }),
  num("flow", "moves", 0, -3, 3, 0.01, { part: "Relief", rate: true, when: (v) => !["smooth", "the skin", "woven"].includes(v.relief) }),
];
const crowd: Field[] = [
  num("copies", "copies", 1, 1, 400, 1, { part: "Copies" }),
  pick("layout", "in a", ["line", "grid", "ring", "tower", "cloud", "skin", "chain"], { part: "Copies", value: "grid", when: (v) => v.copies > 1, says: "Skin puts them on the surface of another shape. A chain hangs from its first link." }),
  num("gap", "apart", 1.2, 0.1, 6, 0.01, { part: "Copies", when: (v) => v.copies > 1 }),
  thing("on", "on", { part: "Copies", when: (v) => v.copies > 1 && v.layout === "skin" }),
];
const hears = (more: Partial<Field> = {}) => pick("hears", "hears", ["everything", "kick", "bass", "middle", "treble"], more),
  scattered = (more: Partial<Field> = {}) => num("seed", "chance", 1, 1, 999, 1, { says: "Another number, another scattering. The same number is always the same.", ...more });
const carries = num("carry", "carries bodies", 0, 0, 1, 0.01, { part: "Meets", says: "How well it holds up what falls on it, and throws it back. At 0 bodies push it aside and fall through." }),
  rides = thing("rides", "rides on", { says: "A shape that takes it along, also when it falls" });
/** The steps that a chain can have. */
export const mods: { type: string; title: string; blurb: string; fields: Field[] }[] = [
  { type: "scatter", title: "Scatter", blurb: "Moves, turns and sizes every copy by chance", fields: [num("far", "how far", 0.2, 0, 5, 0.01), num("turn", "turned", 0, 0, 180, 1, { unit: "°" }), num("size", "sizes", 0, 0, 1, 0.01), scattered()] },
  { type: "drift", title: "Drift", blurb: "Slow waves that carry the copies, neighbours together", fields: [num("far", "how far", 0.25, 0, 3, 0.01), num("fine", "how fine", 1, 0.1, 6, 0.01), num("speed", "speed", 0.1, 0, 3, 0.01, { rate: true }), scattered()] },
  {
    type: "hear", title: "Hear the music", blurb: "Every copy moves with the sound, and may hear it a little later than the one before", fields: [
      hears(), pick("what", "makes it", ["larger", "taller", "outwards", "upwards"]), num("amount", "how much", 1, -1, 6, 0.01), pick("order", "they hear", ["in turn", "from the middle", "by chance", "together"]), num("later", "the last one", 0.6, 0, 3, 0.01, { unit: " s later", when: (v) => v.order !== "together" }), scattered({ when: (v) => v.order === "by chance" }),
    ],
  },
  { type: "twist", title: "Turn by place", blurb: "The further along, the more it is turned", fields: [pick("axis", "around", ["y", "x", "z"]), pick("along", "along", ["y", "x", "z"]), num("amount", "turns", 45, -360, 360, 1, { unit: "°", says: "Degrees for every unit along the way" }), num("speed", "and by itself", 0, -2, 2, 0.01, { rate: true })] },
  { type: "taper", title: "Size by place", blurb: "Grows or shrinks along the row, or out from the middle", fields: [pick("order", "goes", ["in turn", "from the middle"]), num("first", "begins at", 1, 0, 3, 0.01), num("last", "ends at", 0.2, 0, 3, 0.01), num("reach", "reach", 2, 0.1, 10, 0.05, { when: (v) => v.order === "from the middle" })] },
  { type: "repeat", title: "Repeat", blurb: "Every copy becomes many, for the eye only", fields: [num("times", "times", 12, 1, 60, 1), pick("form", "in a", ["ring", "ball", "spiral", "cloud"]), num("far", "how far", 0.4, 0, 5, 0.01), num("size", "size", 0.3, 0.01, 2, 0.01), num("speed", "goes round", 0, -2, 2, 0.01, { rate: true, when: (v) => v.form !== "cloud" }), scattered({ when: (v) => v.form === "cloud" })] },
  { type: "tint", title: "Second colour", blurb: "Some copies have more of another colour", fields: [col("colour", "colour", "#ff7a4d"), pick("order", "goes", ["by chance", "in turn", "by height", "with the music"]), num("amount", "how much", 1, 0, 1, 0.01), hears({ when: (v) => v.order === "with the music" }), num("reach", "reach", 1, 0.1, 10, 0.05, { when: (v) => v.order === "by height" }), scattered({ when: (v) => v.order === "by chance" || v.order === "with the music" })] },
];
export const modOf = Object.fromEntries(mods.map((m) => [m.type, m]));
const heard = (v: Record<string, any>) => v.moves !== "stands still" && v.sounds !== "nothing";
const body: Field[] = [
  pick("moves", "it", ["stands still", "falls", "falls when struck", "floats"], { part: "Body", says: "Falling and floating bodies have weight, and hit each other" }),
  num("spin", "spins", 0, -4, 4, 0.05, { part: "Body", rate: true, when: (v) => v.moves === "stands still" }),
  num("weight", "weight", 1, 0.1, 10, 0.1, { part: "Body", when: (v) => v.moves !== "stands still" }),
  num("bounce", "bounce", 0.2, 0, 1, 0.01, { part: "Body", when: (v) => v.moves !== "stands still" }),
  num("grip", "grip", 0.6, 0, 1.5, 0.01, { part: "Body", when: (v) => v.moves !== "stands still" }),
  pick("falls", "when it is gone", ["stays there", "starts over"], { part: "Body", when: (v) => v.moves.startsWith("falls"), says: "Starting over makes rain that never ends" }),
  num("deep", "after falling", 4, 0.5, 20, 0.1, { part: "Body", when: (v) => v.moves.startsWith("falls") && v.falls === "starts over" }),
  pick("sounds", "lands like", ["nothing", "glass", "wood", "metal", "a drum"], { part: "Sound", when: (v) => v.moves !== "stands still", says: "It is heard when it hits something, in the key of the patch. Large ones are deep, and hard hits are loud." }),
  num("loud", "loudness", 0.5, 0, 1, 0.01, { part: "Sound", when: heard }),
  pick("beat", "heard", ["on the next sixteenth", "at once"], { part: "Sound", when: heard }),
];
const size = (value = 0.5) => num("size", "size", value, 0.02, 6, 0.01);
const stretch = vec("stretch", "stretched", [1, 1, 1], 6, { min: 0.05, value: [1, 1, 1] });
const solid = (type: string, title: string, blurb: string, first: Field[] = [], more: Field[] = []): Kind => ({ type, title, family: "Shapes", blurb, hue: "#57a0ff", fields: [...first, at(), turn, size(), stretch, ...more, group, ...matter(), ...finish, ...crowd, ...body] });
const force = (type: string, title: string, blurb: string, fields: Field[]): Kind => ({ type, title, family: "Forces", blurb, hue: "#2fe0b5", fields });

export const CAMERA = "camera",
  AIR = "air";
export const grains = ["4 000", "16 000", "36 000", "64 000", "120 000"];
export const threads = ["500", "1 500", "4 000"];
export const heavens = ["a studio", "sunset", "clouds", "stars", "northern lights"];
export const kinds: Kind[] = [
  solid("sphere", "Sphere", "A ball"),
  solid("box", "Box", "A block with soft edges", [], [num("round", "rounded", 0, 0, 1, 0.01, { says: "At 1 there is no block left, only a ball" })]),
  solid("torus", "Ring", "A ring, thick as a doughnut"),
  solid("plane", "Plane", "A flat sheet, for walls and screens"),
  {
    type: "words", title: "Words", family: "Shapes", blurb: "Your own words in solid letters. Each letter is a body, so they can fall.", hue: "#57a0ff",
    fields: [{ key: "text", label: "says", type: "text", value: "PHASE" }, pick("font", "set in", ["wide", "mono", "serif"]), num("apart", "letters apart", 0.06, -0.2, 1.5, 0.01), at(), turn, size(), stretch, group, ...matter("metal", "#d8dae6", 0.16), ...finish, ...body],
  },
  solid("mesh", "Model", "A shape of your own from a .glb file", [{ key: "model", label: "file", type: "model", value: "" }]),
  {
    type: "dust", title: "Dust", family: "Matter", blurb: "A cloud of grains with weight. Forces and strikes move every one of them.", hue: "#ffb02e",
    fields: [
      at(), size(1.4), group,
      pick("amount", "grains", grains, { value: "36 000" }),
      pick("form", "starts as a", ["ball", "shell", "ring", "sheet", "cube", "skin"], { says: "Skin spreads the grains over another shape" }),
      thing("on", "of", { when: (v) => v.form === "skin" }),
      num("grain", "grain size", 0.012, 0.002, 0.08, 0.001, { part: "Grains" }),
      col("colour", "colour", "#c9ccda", { part: "Grains" }),
      col("colour2", "and", "#8f86ff", { part: "Grains" }),
      num("rough", "rough", 0.35, 0.02, 1, 0.01, { part: "Grains" }),
      num("spark", "lights up", 1, 0, 6, 0.05, { part: "Grains", says: "How much a grain glows when it is struck" }),
      num("hold", "holds its form", 0.15, 0, 1, 0.01, { part: "Movement" }),
      num("drag", "settles", 0.5, 0, 4, 0.01, { part: "Movement", says: "How soon it comes to rest" }),
    ],
  },
  {
    type: "skin", title: "Membrane", family: "Matter", blurb: "A sheet of springs, like a drumhead. Strike it and the ripples travel.", hue: "#ffb02e", strikes: "strike",
    fields: [
      at(), turn, num("wide", "width", 3, 0.3, 8), num("high", "height", 2, 0.3, 8), group,
      pick("held", "held by", ["its edges", "its corners", "its top", "nothing"]),
      num("tight", "tight", 0.5, 0.02, 1, 0.01, { part: "Springs" }),
      num("drag", "settles", 0.5, 0, 4, 0.01, { part: "Springs", says: "How soon the ripples die away" }),
      num("weight", "weight", 1, 0.2, 5, 0.1, { part: "Springs" }),
      num("hitx", "struck at", 0, -1, 1, 0.01, { part: "Strike" }),
      num("hity", "and up", 0, -1, 1, 0.01, { part: "Strike" }),
      num("force", "force", 5, 0, 20, 0.1, { part: "Strike" }),
      num("spread", "spread", 0.25, 0.05, 1.5, 0.01, { part: "Strike" }),
      carries,
      ...matter("metal", "#d8b98a", 0.22), ...finish,
    ],
  },
  {
    type: "jelly", title: "Elastic ball", family: "Matter", blurb: "A ball full of air that dents, wobbles and springs back", hue: "#ffb02e", strikes: "strike",
    fields: [
      at(), size(0.8), group,
      num("tight", "firm", 0.4, 0.02, 1, 0.01, { part: "Springs" }),
      num("air", "air inside", 0.5, 0, 1, 0.01, { part: "Springs" }),
      num("drag", "settles", 0.5, 0, 4, 0.01, { part: "Springs" }),
      num("weight", "weight", 1, 0.2, 5, 0.1, { part: "Springs" }),
      pick("held", "it", ["stays in place", "is free"], { part: "Springs" }),
      num("force", "force", 5, 0, 20, 0.1, { part: "Strike" }),
      num("spread", "spread", 0.5, 0.05, 1.5, 0.01, { part: "Strike" }),
      carries,
      ...matter("glass", "#ff9ec4", 0.08), ...finish,
    ],
  },
  {
    type: "tie", title: "Tie", family: "Matter", blurb: "Ropes, springs or rods that hold bodies. Every strike cuts the one that pulls hardest.", hue: "#ffb02e", strikes: "cut",
    fields: [
      thing("on", "holds", { says: "A shape that falls or floats. Every copy, and every letter, gets a tie of its own." }),
      thing("to", "from", { says: "Another shape, which is pulled at as well. Without one it hangs from a hook." }),
      vec("at", "hook", [0, 1.6, 0], 10, { when: (v) => !v.to || v.how === "one after another" }),
      pick("how", "tied", ["each by itself", "one after another"], { says: "One after another makes a row: from the hook, through every copy, and to the other shape if there is one" }),
      pick("as", "with", ["a rope", "a spring", "a rod"]),
      num("long", "length", 0, 0, 10, 0.01, { says: "At 0 it is as long as the way was when it all began. A row shares it." }),
      num("tight", "firm", 0.4, 0, 1, 0.01, { when: (v) => v.as === "a spring" }),
      num("breaks", "breaks at", 0, 0, 200, 0.5, { says: "At 0 never. A ball of weight 1 that hangs still pulls with about 5." }),
      num("fine", "thickness", 0.012, 0.002, 0.1, 0.001, { part: "Material" }),
      pick("material", "material", ["metal", "matte", "glow"], { part: "Material" }), col("colour", "colour", "#cfc7bb", { part: "Material" }),
      num("rough", "rough", 0.35, 0.02, 1, 0.01, { part: "Material", when: (v) => v.material !== "glow" }), num("glow", "glow", 0, 0, 6, 0.05, { part: "Material" }),
    ],
  },
  {
    type: "liquid", title: "Liquid", family: "Matter", blurb: "Heavy drops that melt together when they meet. A shockwave tears them apart.", hue: "#ffb02e",
    fields: [
      at(), size(1), group,
      num("drops", "drops", 12, 2, 20, 1), num("melt", "melts together", 0.45, 0, 1),
      num("hold", "gathers", 0.4, 0, 1, 0.01, { part: "Movement", says: "How hard the drops are drawn back to each other" }),
      num("drag", "settles", 0.6, 0, 4, 0.01, { part: "Movement", says: "How soon it comes to rest" }),
      pick("material", "material", ["metal", "matte", "glow"], { part: "Material" }),
      col("colour", "colour", "#d5d8e4", { part: "Material" }),
      num("rough", "rough", 0.04, 0.02, 1, 0.01, { part: "Material", when: (v) => v.material !== "glow" }),
      num("oil", "oil film", 0, 0, 1, 0.01, { part: "Material", says: "The colours of oil on water, which change with the angle" }),
      num("glow", "glow", 0, 0, 6, 0.05, { part: "Material" }),
    ],
  },
  {
    type: "water", title: "Water", family: "Matter", blurb: "A sea that carries what falls in it. Things float, sink and leave rings, and every strike makes a ring of its own.", hue: "#ffb02e", strikes: "strike",
    fields: [
      at([0, -0.6, 0]), num("size", "ripples reach", 4, 1.5, 8, 0.05, { says: "How far from its middle there are rings. Beyond that there is only swell." }),
      num("swell", "swell", 0.25, 0, 1, 0.01, { part: "Movement", says: "Long, slow waves" }), num("pace", "swell moves", 1, 0, 4, 0.01, { part: "Movement", rate: true }),
      num("ruffle", "breeze", 0.3, 0, 1, 0.01, { part: "Movement", says: "Fine ripples from the wind. They are seen, and move nothing." }),
      num("run", "rings run", 1.8, 0.3, 5, 0.01, { part: "Movement" }), num("drag", "settles", 0.5, 0, 4, 0.01, { part: "Movement", says: "How soon the rings die away" }),
      num("hitx", "struck at", 0, -1, 1, 0.01, { part: "Strike" }), num("hitz", "and further in", 0, -1, 1, 0.01, { part: "Strike" }),
      num("force", "force", 5, 0, 20, 0.1, { part: "Strike" }), num("spread", "spread", 0.25, 0.05, 1.5, 0.01, { part: "Strike" }),
      num("carry", "carries bodies", 1, 0, 2, 0.01, { part: "Meets", says: "At 1 a body of weight 1 floats half out of the water, and one of weight 2 or more sinks. At 0 everything sinks." }),
      col("colour", "colour", "#0d4a55", { part: "Material", says: "The colour it has where it is deep" }), num("clear", "clear", 0.6, 0, 1, 0.01, { part: "Material", says: "How far down you see" }),
      num("rough", "rough", 0.04, 0.02, 1, 0.01, { part: "Material" }), num("glow", "ripples shine", 0, 0, 6, 0.05, { part: "Material", says: "Light where the water is stirred, as in a warm sea at night" }), col("colour2", "shines", "#5fe8ff", { part: "Material", when: (v) => v.glow > 0 }),
    ],
  },
  {
    type: "threads", title: "Threads", family: "Matter", blurb: "Fine threads drawn through the air by grains that fly, like light in a long exposure", hue: "#ffb02e",
    fields: [
      at(), size(1.3), group,
      pick("many", "threads", threads, { value: "1 500" }),
      pick("form", "start as a", ["ball", "shell", "ring", "sheet", "cube", "skin"], { says: "Skin lets them grow from another shape" }),
      thing("on", "of", { when: (v) => v.form === "skin" }),
      num("long", "length", 1.2, 0.3, 6, 0.05, { unit: "s", part: "Threads", says: "How long ago the other end was drawn" }),
      num("fine", "thickness", 0.006, 0.001, 0.05, 0.001, { part: "Threads" }),
      col("colour", "colour", "#ffd9b8", { part: "Threads" }),
      col("colour2", "and", "#7f6bff", { part: "Threads" }),
      num("rough", "rough", 0.3, 0.02, 1, 0.01, { part: "Threads" }),
      num("glow", "glow", 0.3, 0, 6, 0.05, { part: "Threads" }),
      num("spark", "lights up", 1, 0, 6, 0.05, { part: "Threads", says: "How much a thread glows when it is struck" }),
      num("hold", "holds its form", 0.15, 0, 1, 0.01, { part: "Movement" }),
      num("drag", "settles", 0.8, 0, 4, 0.01, { part: "Movement", says: "How soon it comes to rest" }),
    ],
  },
  {
    type: "growth", title: "Mycelium", family: "Matter", blurb: "Threads that grow, branch and wither. A Pull draws them, and every strike starts a new branch.", hue: "#ffb02e", strikes: "sprout",
    fields: [
      at(), num("size", "reach", 1.6, 0.2, 6, 0.05, { says: "How far from its middle it grows" }), group,
      thing("to", "grows towards", { says: "A shape. Every Pull and Whirl in the world bends it as well." }), num("want", "how eagerly", 0.5, 0, 1, 0.01, { when: (v) => !!v.to }),
      num("speed", "speed", 0.45, 0, 3, 0.01, { part: "Growth" }), num("stems", "stems", 6, 1, 20, 1, { part: "Growth" }), num("branch", "branches", 1.6, 0, 6, 0.05, { part: "Growth" }), num("wander", "wanders", 0.4, 0, 2, 0.01, { part: "Growth" }), num("flat", "keeps flat", 0, 0, 1, 0.01, { part: "Growth" }),
      num("lives", "withers after", 14, 0, 60, 0.5, { unit: "s", part: "Growth", says: "At 0 it lives until there is no more room" }),
      num("thick", "thickness", 0.02, 0.004, 0.12, 0.001, { part: "Threads" }), num("knotty", "uneven", 0.35, 0, 1, 0.01, { part: "Threads" }),
      pick("material", "material", ["matte", "metal", "glow"], { part: "Material" }), col("colour", "old", "#e9dcc6", { part: "Material" }), col("colour2", "new", "#ff9a5c", { part: "Material" }),
      num("rough", "rough", 0.4, 0.02, 1, 0.01, { part: "Material", when: (v) => v.material !== "glow" }), num("spark", "new ones shine", 1, 0, 6, 0.05, { part: "Material" }), num("glow", "glow", 0, 0, 6, 0.05, { part: "Material" }),
    ],
  },
  {
    type: "cells", title: "Cells", family: "Matter", blurb: "One cell that becomes many. Every strike divides the largest, and when it is full two melt together.", hue: "#ffb02e", strikes: "divide",
    fields: [
      at(), size(1), group,
      num("most", "at most", 60, 2, 120, 1), num("speed", "grows by itself", 0.35, 0, 3, 0.01, { says: "At 0 it only divides when it is struck" }), num("lives", "lives for", 0, 0, 60, 0.5, { unit: "s", says: "At 0 for ever" }),
      num("hold", "gathers", 0.4, 0, 1, 0.01, { part: "Movement" }), num("stick", "sticks together", 0.4, 0, 1, 0.01, { part: "Movement" }),
      pick("material", "material", ["glass", "matte", "metal", "glow"], { part: "Material" }), col("colour", "colour", "#ff8fb0", { part: "Material" }), col("colour2", "and", "#8f86ff", { part: "Material" }),
      num("rough", "rough", 0.08, 0.02, 1, 0.01, { part: "Material", when: (v) => v.material !== "glow" }), num("spark", "lights up", 1, 0, 6, 0.05, { part: "Material", says: "How much a cell shines when it divides" }), num("glow", "glow", 0.1, 0, 6, 0.05, { part: "Material" }),
    ],
  },
  {
    type: "pattern", title: "Living pattern", family: "Matter", blurb: "Spots and stripes that spread like the coat of an animal. Choose it as the skin of any shape. Every strike sets a new seed.", hue: "#ffb02e", strikes: "seed",
    fields: [pick("form", "becomes", ["spots", "coral", "a maze", "worms", "restless"]), num("speed", "speed", 1, 0, 3, 0.01), col("colour", "ground", "#120d1c"), col("colour2", "and", "#ffb489")],
  },
  force("pull", "Pull", "Draws everything towards a point. Below zero it pushes away.", [at(), num("strength", "strength", 4, -20, 20, 0.1), num("reach", "reach", 2, 0.1, 10, 0.05), group, rides]),
  force("vortex", "Vortex", "Carries everything around an axis", [at(), vec("axis", "axis", [0, 1, 0], 1), num("strength", "strength", 4, -20, 20, 0.1), num("reach", "reach", 2, 0.1, 10, 0.05), group, rides]),
  force("wind", "Wind", "Blows the same way everywhere, in gusts if you like", [vec("way", "towards", [1, 0, 0], 1), num("strength", "strength", 2, 0, 20, 0.1), num("gusts", "gusts", 0.3, 0, 1)]),
  force("swirl", "Turbulence", "Restless air that curls everything it carries", [num("strength", "strength", 1, 0, 10, 0.05), num("detail", "detail", 1.2, 0.1, 6, 0.05), num("speed", "speed", 0.4, 0, 4, 0.05, { rate: true })]),
  force("gravity", "Gravity", "Down. Below zero everything rises.", [num("strength", "strength", 9.8, -20, 20, 0.1), num("across", "leans across", 0, -1, 1, 0.01, { later: true }), num("away", "leans away", 0, -1, 1, 0.01, { later: true })]),
  {
    type: "burst", title: "Shockwave", family: "Strikes", blurb: "Every strike sends one wave outwards through everything", hue: "#ff5d8f", strikes: "strike",
    fields: [at(), num("force", "force", 5, -20, 20, 0.1), num("speed", "speed", 7, 0.5, 20, 0.1), num("reach", "reach", 2.5, 0.2, 10, 0.05), num("wide", "thickness", 0.25, 0.05, 1.5), group, rides],
  },
  {
    type: "sparks", title: "Sparks", family: "Strikes", blurb: "Every strike throws a handful of glowing splinters", hue: "#ff5d8f", strikes: "strike",
    fields: [
      at(), num("size", "from a ball of", 0.6, 0, 5), num("amount", "sparks", 160, 5, 600, 5), num("force", "force", 4, 0, 20, 0.1), num("life", "burn for", 0.9, 0.1, 5, 0.05, { unit: "s" }),
      num("fine", "thickness", 0.012, 0.002, 0.08, 0.001), num("fall", "fall", 2, -10, 10, 0.1), col("colour", "colour", "#ffd9a0"), num("glow", "glow", 8, 0, 30, 0.5), thing("on", "from the skin of", { says: "Another shape to throw them from" }), group,
    ],
  },
  {
    type: "spores", title: "Spores", family: "Strikes", blurb: "Every strike shakes spores out of all mycelium. Where they come to rest, something new may grow.", hue: "#ff5d8f", strikes: "strike",
    fields: [num("amount", "spores", 16, 1, 60, 1), num("force", "force", 1.6, 0, 8, 0.05), num("life", "fly for", 2, 0.3, 8, 0.05, { unit: "s" })],
  },
  {
    type: "flash", title: "Flash", family: "Strikes", blurb: "Every strike lights a shape up for a moment: its rim, all of it, or the surface that rises", hue: "#ff5d8f", strikes: "strike",
    fields: [thing("on", "on", { says: "One shape. Without one, all of them flash." }), pick("what", "with", ["a shining rim", "a glow", "its surface"]), num("force", "force", 2, 0, 8, 0.05), num("time", "fades in", 0.35, 0.03, 4, 0.01, { unit: "s" })],
  },
  { type: "rebuild", title: "Rebuild", family: "Strikes", blurb: "Every strike lifts falling and floating bodies back to where they began", hue: "#ff5d8f", strikes: "strike", fields: [num("time", "takes", 0.8, 0.1, 4, 0.05, { unit: "s" }), pick("also", "and", ["only when struck", "with every section"])] },
  {
    type: "cut", title: "Next shot", family: "Strikes", blurb: "Every strike goes on to the next Shot, and after the last one back to the camera", hue: "#ff5d8f", strikes: "strike",
    fields: [num("time", "glides for", 0, 0, 8, 0.05, { unit: "s", says: "At 0 it cuts" }), pick("also", "and", ["only when struck", "with every section"])],
  },
  {
    type: "light", title: "Light", family: "Stage", blurb: "A lamp. The first one casts shadows.", hue: "#d9dbe6",
    fields: [at([3, 4, 3]), col("colour", "colour", "#ffffff"), num("strength", "strength", 2.5, 0, 12, 0.05), pick("through", "shines through", ["nothing", "blinds", "a window", "leaves"], { says: "What the light passes on its way. For the first lamp only, since it is the one with shadows." }), group, rides],
  },
  { type: "group", title: "Group", family: "Stage", blurb: "Something to hang other things on, so that they move as one", hue: "#d9dbe6", fields: [at(), turn, num("size", "size", 1, 0.05, 6), num("spin", "spins", 0, -4, 4, 0.05, { rate: true }), group] },
  {
    type: "passage", title: "Passage", family: "Stage", blurb: "Endless architecture to travel through. It hides what is behind it, but nothing bumps into it.", hue: "#d9dbe6",
    fields: [
      pick("form", "form", ["tunnel", "ribs", "columns", "cave"]), num("size", "width", 2.2, 0.5, 6, 0.05), num("bend", "bends", 0.3, -1.5, 1.5), num("bendy", "and up", 0, -1.5, 1.5), num("twist", "twists", 0, -2, 2),
      num("travel", "travelled", 0, 0, 1, 0.001, { says: "From one segment to the next. 1 looks like 0, so a rising Wave goes on for ever." }), num("speed", "travels by itself", 0, -4, 4, 0.05, { rate: true }),
      col("colour", "colour", "#aeb4cc", { part: "Material" }), num("rough", "rough", 0.12, 0.02, 1, 0.01, { part: "Material" }), col("lamp", "lamps", "#ffd2a6", { part: "Material" }), num("glow", "brightness", 1, 0, 6, 0.05, { part: "Material" }), pick("skin", "skin", skins, { part: "Material" }),
    ],
  },
  {
    type: CAMERA, title: "Camera", family: "Stage", blurb: "What the finished picture sees. It stands still until you move it.", hue: "#d9dbe6", one: true,
    fields: [
      num("orbit", "around", 20, -180, 180, 0.5, { unit: "°" }), num("tilt", "up", 12, -89, 89, 0.5, { unit: "°" }), num("far", "away", 5.5, 0.3, 30, 0.05), vec("aim", "looks at", [0, 0, 0]), num("lens", "lens", 40, 10, 120, 1, { unit: "°" }),
      pick("sees", "sees", ["in perspective", "without perspective"]), num("spin", "travels around", 0, -2, 2, 0.01, { rate: true, part: "Opt in" }), num("shake", "shakes with waves", 0, 0, 1, 0.01, { part: "Opt in" }), num("blur", "blurs the distance", 0, 0, 1, 0.01, { part: "Opt in" }),
    ],
  },
  {
    type: "shot", title: "Shot", family: "Stage", blurb: "Another place to film from. A Next shot goes there.", hue: "#d9dbe6",
    fields: [num("orbit", "around", -40, -180, 180, 0.5, { unit: "°" }), num("tilt", "up", 5, -89, 89, 0.5, { unit: "°" }), num("far", "away", 3, 0.3, 30, 0.05), vec("aim", "looks at", [0, 0, 0]), num("lens", "lens", 40, 10, 120, 1, { unit: "°" }), num("spin", "travels around", 0, -2, 2, 0.01, { rate: true, part: "Opt in" })],
  },
  {
    type: AIR, title: "Air", family: "Stage", blurb: "The sky that everything reflects, the fog and the floor", hue: "#d9dbe6", one: true,
    fields: [
      pick("sky", "sky", heavens, { says: "What everything reflects. In all but the studio the sun, or the moon, stands where the first lamp is. Choose the sky behind to see it." }), col("above", "light above", "#8fa4ff"), col("below", "light below", "#1a0f24"), num("strength", "strength", 0.8, 0, 4, 0.01), pick("back", "behind", ["nothing", "the sky"], { says: "With nothing behind, another picture can show through" }), num("fog", "fog", 0, 0, 1), num("beams", "beams", 0, 0, 1, 0.01, { says: "Haze that shows the light of the first lamp on its way, and the shadows in it" }), pick("mirror", "reflects", ["the sky", ...skins.slice(1, 3)], { says: "What shiny things show. A picture from Patch can take the place of the sky." }),
      num("contact", "soft shadows", 0, 0, 1, 0.01, { says: "Darkens corners, and where things meet" }),
      pick("floor", "floor", ["none", "soft", "polished"], { part: "Floor" }), num("level", "level", -1, -5, 3, 0.01, { part: "Floor", when: (v) => v.floor !== "none" }), col("ground", "colour", "#1b1c24", { part: "Floor", when: (v) => v.floor !== "none" }),
    ],
  },
];
export const kindOf: Record<string, Kind> = Object.fromEntries(kinds.map((k) => [k.type, k]));
const linked = new WeakMap<Mod[], Field[]>();
/** The fields of one step, with the names they have in the thing. */
export function modFields(m: Mod): Field[] {
  const own = (v: Record<string, any>) => Object.fromEntries(modOf[m.type].fields.map((f) => [f.key, v[m.id + "_" + f.key]]));
  return modOf[m.type].fields.map((f) => ({ ...f, key: m.id + "_" + f.key, ...(f.when ? { when: (v: Record<string, any>) => f.when!(own(v)) } : {}) }));
}
/** Everything about a thing that can be changed: what its kind has, and what its chain has. */
export function fieldsOf(t: { type: string; chain?: Mod[] }): Field[] {
  if (!t.chain?.length) return kindOf[t.type]?.fields ?? [];
  let list = linked.get(t.chain);
  if (!list) linked.set(t.chain, (list = [...kindOf[t.type].fields, ...t.chain.flatMap(modFields)]));
  return list;
}
export const MOST_MODS = 8;
/** Whether its copies can go through a chain. */
export const chains = (t: { type: string }) => isShape(t);
export function modded(w: World, id: string, type: string): World | undefined {
  const t = find(w, id)!;
  if ((t.chain?.length ?? 0) >= MOST_MODS) return;
  let n = 1;
  while (t.chain?.some((m) => m.id === "m" + n)) n++;
  const m = { id: "m" + n, type };
  return { ...w, things: w.things.map((o) => (o === t ? { ...t, chain: [...(t.chain ?? []), m], values: { ...t.values, ...Object.fromEntries(modFields(m).map((f) => [f.key, copy(f.value)])) } } : o)) };
}
/** Without one step. Its knobs stay on the module, as when any value lets go of one. */
export function unmodded(w: World, id: string, mod: string): World {
  const own = (key: string) => key.startsWith(mod + "_"),
    left = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([k]) => !own(k)));
  return {
    ...w,
    things: w.things.map((t) => {
      if (t.id !== id) return t;
      const { chain, ...rest } = t,
        next = chain!.filter((m) => m.id !== mod);
      return { ...rest, values: left(t.values), bound: left(t.bound), ...(next.length ? { chain: next } : {}) };
    }),
    ...(w.director ? { director: { ...w.director, parts: w.director.parts.map((p) => p && { ...p, lanes: p.lanes.filter((l) => l.thing !== id || !own(l.key)) }) } } : {}),
  };
}
export const families = ["Shapes", "Matter", "Forces", "Strikes", "Stage"] as const;
export const isShape = (t: { type: string }) => kindOf[t.type]?.family === "Shapes";
/** Whether it has the layers of Material Lab. */
export const finished = (t: { type: string }) => !!kindOf[t.type]?.fields.some((f) => f.key === "relief");
/** Whether something can land on it, although it is soft. */
export const catches = (t: { type: string; values: Record<string, any>; bound: Record<string, string> }) => (t.type === "skin" || t.type === "jelly" || t.type === "water") && (t.values.carry > 0 || !!t.bound.carry);
/** Births in these can be played, as landings can. */
export const lives = (t: { type: string }) => t.type === "growth" || t.type === "cells";
export const MOST_THINGS = 40,
  MOST_KNOBS = 12,
  MOST_STRIKES = 8,
  MOST_LETTERS = 24;
/** So many of each kind that the sums stay the same size on every computer. */
export const limits: Record<string, number> = { dust: 3, light: 4, passage: 1, skin: 4, jelly: 4, sparks: 4, words: 3, liquid: 1, water: 1, threads: 2, growth: 2, cells: 2, tie: 4, pattern: 1, shot: 6, cut: 2 };

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
let count = 0;
export const newId = (type: string) => type + Date.now().toString(36).slice(-5) + (count++).toString(36);
export function fresh(type: string, values: Record<string, any> = {}, name?: string, id = newId(type)): Thing {
  const k = kindOf[type];
  return { id, type, name: name ?? k.title, values: { ...Object.fromEntries(k.fields.filter((f) => !f.later).map((f) => [f.key, copy(f.value)])), ...copy(values) }, bound: {} };
}
export const empty = (): World => ({ name: "World", seed: 1, again: "when you press Play", quality: "auto", things: [fresh(CAMERA, {}, undefined, CAMERA), fresh(AIR, { contact: 0.5 }, undefined, AIR), fresh("light", {}, undefined, "lamp")], params: [] });
export const again = ["when you press Play", "with every section"],
  qualities = ["auto", "low", "medium", "high"];
export const find = (w: World, id: string) => w.things.find((t) => t.id === id);

// --- the way to Patch ---------------------------------------------------------
/** The sockets for strikes, each with a name that never changes. */
export const triggers = (w: World) => w.things.filter((t) => kindOf[t.type].strikes).map((t) => ({ port: "hit_" + t.id, label: t.name.toLowerCase(), thing: t.id }));
/** A value of a thing right now, moved by its knob if it has one. "at.1" is the second part of a place. */
export function valuesOf(t: Thing, params: Record<string, any>, led?: Record<string, any>): Record<string, any> {
  const keys = Object.keys(t.bound),
    later = kindOf[t.type]?.fields.filter((f) => f.later && t.values[f.key] === undefined) ?? [],
    own = later.length ? { ...Object.fromEntries(later.map((f) => [f.key, f.value])), ...t.values } : t.values,
    stands = led ? { ...own, ...led } : own;
  if (!keys.length) return stands;
  const v = { ...stands };
  for (const key of keys) {
    const x = params[t.bound[key]],
      [k, part] = key.split("."),
      f = fieldsOf(t).find((a) => a.key === k);
    if (typeof x !== "number" || !f) continue;
    const y = Math.max(f.min!, Math.min(f.max!, f.step === 1 ? Math.round(x) : x));
    if (part === undefined) v[k] = y;
    else (v[k] = v[k] === stands[k] ? [...v[k]] : v[k])[+part] = y;
  }
  return v;
}

// --- changes --------------------------------------------------------------------
export const changed = (w: World, id: string, more: Record<string, any>): World => ({ ...w, things: w.things.map((t) => (t.id === id ? { ...t, values: { ...t.values, ...more } } : t)) });
export function trouble(w: World, type: string): string {
  if (w.things.length >= MOST_THINGS) return `A world has room for ${MOST_THINGS} things.`;
  if (kindOf[type].strikes && triggers(w).length >= MOST_STRIKES) return `A world has room for ${MOST_STRIKES} things that are struck.`;
  const most = limits[type];
  return most && w.things.filter((t) => t.type === type).length >= most ? `A world has room for ${most} ${most > 1 ? "of these" : "of this"}: ${kindOf[type].title}.` : "";
}
export function added(w: World, t: Thing): World {
  let name = t.name;
  for (let i = 2; w.things.some((o) => o.name === name); i++) name = `${t.name.replace(/ \d+$/, "")} ${i}`;
  return { ...w, things: [...w.things, { ...t, name }] };
}
/** The same thing once more, a little to the side. It follows the same knobs. */
export function twice(w: World, id: string): { world: World; id: string } | undefined {
  const t = find(w, id);
  if (!t || kindOf[t.type].one || trouble(w, t.type)) return;
  const next = { ...copy(t), id: newId(t.type) };
  if (Array.isArray(next.values.at) && !next.bound["at.0"]) next.values.at[0] = +(next.values.at[0] + (next.values.size ?? 0.5) * 1.5).toFixed(2);
  return { world: added(w, next), id: next.id };
}
export function without(w: World, id: string): World {
  const t = find(w, id);
  if (!t || kindOf[t.type].one) return w;
  return {
    ...w,
    ...(w.director ? { director: undirected(w.director, id) } : {}),
    things: w.things.filter((o) => o !== t).map((o) => {
      const lost = kindOf[o.type].fields.filter((f) => f.type === "thing" && o.values[f.key] === id);
      return lost.length ? { ...o, values: { ...o.values, ...Object.fromEntries(lost.map((f) => [f.key, ""])) } } : o;
    }),
  };
}
/** Whether hanging one thing on another would go round in a circle. */
export function circles(w: World, id: string, on: string): boolean {
  for (let at: string | undefined = on, i = 0; at && i <= MOST_THINGS; i++) {
    if (at === id) return true;
    at = find(w, at)?.values.group;
  }
  return false;
}
/** Bring a value out as a knob, or let it follow one that is there. */
export function bound(w: World, id: string, key: string, to?: string): World | undefined {
  const t = find(w, id)!,
    [k, part] = key.split("."),
    f = fieldsOf(t).find((a) => a.key === k)!;
  let params = w.params,
    knob = to;
  if (!knob) {
    if (params.length >= MOST_KNOBS) return;
    const plain = f.label.length < 4 || f.type === "vec" || w.params.some((p) => p.label.toLowerCase() === f.label) ? `${t.name} ${f.label}${part ? " " + "xyz"[+part] : ""}` : f.label,
      label = (plain[0].toUpperCase() + plain.slice(1)).slice(0, 24);
    knob = named(label, params.map((p) => p.key));
    const value = part ? t.values[k][+part] : (t.values[k] ?? f.value);
    params = [...params, { key: knob, label, min: f.min!, max: f.max!, value, ...(f.unit ? { unit: f.unit } : {}) }];
  }
  return { ...w, params, things: w.things.map((o) => (o === t ? { ...o, bound: { ...o.bound, [key]: knob! } } : o)) };
}
/** Let go of a knob. What it moved stays where it is. */
export function loose(w: World, id: string, key: string, now: Record<string, any>): World {
  return { ...w, things: w.things.map((t) => (t.id !== id ? t : { ...t, values: settled(t, [key], now), bound: Object.fromEntries(Object.entries(t.bound).filter(([k]) => k !== key)) })) };
}
export function withoutParam(w: World, key: string, now: Record<string, any>): World {
  return {
    ...w,
    params: w.params.filter((p) => p.key !== key),
    things: w.things.map((t) => {
      const mine = Object.keys(t.bound).filter((k) => t.bound[k] === key);
      return mine.length ? { ...t, values: settled(t, mine, now), bound: Object.fromEntries(Object.entries(t.bound).filter(([, k]) => k !== key)) } : t;
    }),
  };
}
const settled = (t: Thing, keys: string[], now: Record<string, any>) => ({ ...t.values, ...valuesOf({ ...t, bound: Object.fromEntries(keys.map((k) => [k, t.bound[k]])) }, now) });

// --- files ----------------------------------------------------------------------
/** A world from a file or an older version, with only what is known and within its limits. */
export function cleanedWorld(raw: any): World {
  const base = empty();
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.things)) return base;
  const params = cleanedLab({ version: 1, nodes: [], cables: [], params: raw.params }).params.filter((p) => nameable(p.key)),
    ids = new Set<string>(),
    room: Record<string, number> = {};
  const things: Thing[] = [];
  for (const r of raw.things.slice(0, 200)) {
    const k = Object.hasOwn(kindOf, String(r?.type)) ? kindOf[r.type] : undefined,
      id = String(r?.id ?? "");
    if (!k || !/^[a-z][\w]{0,31}$/i.test(id) || ids.has(id) || things.length >= MOST_THINGS || (limits[k.type] && (room[k.type] = (room[k.type] ?? 0) + 1) > limits[k.type]) || (k.strikes && things.filter((t) => kindOf[t.type].strikes).length >= MOST_STRIKES)) continue;
    if (k.one && things.some((t) => t.type === k.type)) continue;
    ids.add(id);
    const values: Record<string, any> = {};
    const chain: Mod[] = [];
    if (chains(k))
      for (const m of Array.isArray(r.chain) ? r.chain.slice(0, 50) : []) if (Object.hasOwn(modOf, String(m?.type)) && /^m\d{1,3}$/.test(m.id) && !chain.some((o) => o.id === m.id) && chain.length < MOST_MODS) chain.push({ id: m.id, type: m.type, ...(m.off ? { off: true } : {}) });
    const fields = fieldsOf({ type: k.type, chain });
    for (const f of fields) {
      const v = r.values?.[f.key];
      if (f.later && (typeof v !== "number" || v === f.value)) continue;
      const fit = (x: any, or: number) => (typeof x === "number" && Number.isFinite(x) ? Math.max(f.min!, Math.min(f.max!, x)) : or);
      values[f.key] =
        f.type === "num" ? fit(v, f.value)
        : f.type === "vec" ? [0, 1, 2].map((i) => fit(v?.[i], f.value[i]))
        : f.type === "pick" ? (f.options!.includes(v) ? v : f.value)
        : f.type === "col" ? (/^#[0-9a-f]{6}$/i.test(v) ? v : f.value)
        : f.type === "text" ? (typeof v === "string" && v.trim() ? [...v.replace(/\s+/g, " ")].slice(0, MOST_LETTERS).join("") : f.value)
        : typeof v === "string" ? v.slice(0, 200) : "";
    }
    const bound: Record<string, string> = {};
    for (const [key, knob] of Object.entries(r.bound ?? {})) {
      const [name, part] = key.split("."),
        f = fields.find((a) => a.key === name);
      if (f && (f.type === "num" ? part === undefined : f.type === "vec" && /^[012]$/.test(part ?? "")) && params.some((p) => p.key === knob)) bound[key] = knob as string;
    }
    things.push({ id, type: k.type, name: String(r.name ?? k.title).slice(0, 32) || k.title, ...(r.off && !k.one ? { off: true } : {}), values, bound, ...(chain.length ? { chain } : {}) });
  }
  for (const t of base.things) if (kindOf[t.type].one && !things.some((o) => o.type === t.type)) things.unshift(t);
  const world: World = {
    name: String(raw.name ?? "World").slice(0, 40) || "World",
    seed: Number.isFinite(raw.seed) ? Math.max(1, Math.min(9999, Math.round(raw.seed))) : 1,
    again: again.includes(raw.again) ? raw.again : again[0],
    quality: qualities.includes(raw.quality) ? raw.quality : "auto",
    things,
    params,
  };
  for (const t of things)
    for (const f of kindOf[t.type].fields)
      if (f.type === "thing" && t.values[f.key]) {
        const o = find(world, t.values[f.key]);
        if (!o || o === t || (f.key === "group" ? o.type !== "group" || circles(world, t.id, o.id) : !isShape(o))) t.values[f.key] = "";
      }
  const director = cleanedDirector(raw.director, world);
  return director ? { ...world, director } : world;
}
