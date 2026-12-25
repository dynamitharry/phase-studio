// A shader that is patched together or written by hand. This file holds what
// can be saved, and turns the graph into readable GLSL. The same graph always
// gives the same text.
import { hexes, linear } from "../../artPalette";
import { BUFFER, CUSTOM, OUTPUT, PARAM, RENDER, helpers, kindFor, kindOf, sorts, type In, type Kind, type Sort } from "./kinds";
import { MOST_NODE_CODE, dressed, parsed, starter } from "./custom";

export type Stop = [place: number, color: string];
export type LabNode = { id: string; type: string; x: number; y: number; values: Record<string, any> };
export type LabCable = { from: string; out: string; to: string; port: string };
/** A knob on the outside. `key` is its name in GLSL and in every cable, and stays when the label changes. */
export type LabParam = { key: string; label: string; min: number; max: number; value: number; unit?: string };
export type Lab = {
  version: 1;
  name: string;
  /** Which of the two is playing. */
  mode: "graph" | "code";
  nodes: LabNode[];
  cables: LabCable[];
  params: LabParam[];
  /** Written by hand. It lives on beside the graph. */
  code?: string;
  /** The last text that worked, shown while the new one does not. */
  good?: string;
  /** What was there before starting over from the graph. */
  shelf?: string;
  /** Came from a file. Its code is not run until someone says so. */
  guest?: boolean;
};
export const MOST_NODES = 120,
  MOST_PARAMS = 12,
  MOST_CODE = 60000,
  MOST_IMAGES = 4,
  MOST_BUFFERS = 4;
/** About as much as an ordinary graphics card paints at full rate. */
export const LIMIT = 3200;

const uid = () => Math.random().toString(36).slice(2, 9);
export const node = (lab: Lab, id: string) => lab.nodes.find((n) => n.id === id);
export const into = (lab: Lab, id: string, port?: string) => lab.cables.filter((c) => c.to === id && (port === undefined || c.port === port));
const samePort = (a: LabCable, b: LabCable) => a.to === b.to && a.port === b.port;

/** The settings of a new node. */
export function settings(type: string, given: Record<string, any> = {}): Record<string, any> {
  const head = type === CUSTOM ? headOf(given.code ?? starter, given.head) : undefined,
    k = kindFor({ type, values: { head } })!,
    v: Record<string, any> = head === undefined ? {} : { code: starter, head };
  for (const i of k.ins) if (i.value !== undefined) v[i.key] = Array.isArray(i.value) ? [...i.value] : i.value;
  for (const o of k.opts ?? []) v[o.key] = o.options[0];
  if (type === "gradient") v.stops = [[0, "#070312"], [0.35, "#5b2bd6"], [0.7, "#ff5d8f"], [1, "#ffe9b8"]];
  if (type === "image") v.image = "";
  if (type === PARAM) v.param = "";
  return { ...v, ...given, ...(head === undefined ? {} : { head }) };
}
/** The first lines of a function that can be read, or those that could be read before. */
const headOf = (code: string, old = ""): string => {
  const p = parsed(code);
  return "wrong" in p ? old : p.head;
};
/** Another text in a node. Sockets that are still there keep their cables and values. */
export function recoded(lab: Lab, id: string, code: string): Lab {
  const n = node(lab, id)!,
    values = settings(CUSTOM, { ...n.values, code: code.slice(0, MOST_NODE_CODE) }),
    k = kindFor({ type: CUSTOM, values })!;
  for (const i of k.ins) if (typeof values[i.key] === "number") values[i.key] = Math.max(i.min!, Math.min(i.max!, values[i.key]));
  const next = { ...lab, nodes: lab.nodes.map((m) => (m === n ? { ...n, values } : m)) };
  return { ...next, cables: lab.cables.filter((c) => (c.to !== id && c.from !== id) || (outSort(next, c.from, c.out) && inSort(next, c.to, c.port) && fitting(outSort(next, c.from, c.out)!, inSort(next, c.to, c.port)!))) };
}
export const fresh = (type: string, x: number, y: number, values?: Record<string, any>): LabNode => ({ id: uid(), type, x, y, values: settings(type, values) });

export function empty(): Lab {
  return { version: 1, name: "Shader", mode: "graph", nodes: [fresh(OUTPUT, 0, 0)], cables: [], params: [] };
}

// --- connecting -------------------------------------------------------------
/** How one kind of signal becomes another. What is not here does not fit. */
const turned: Partial<Record<`${Sort}>${Sort}`, { gl: (x: string) => string; says: string }>> = {
  "num>vec": { gl: (x) => `vec2(${x})`, says: "The number goes in both directions." },
  "num>col": { gl: (x) => `grey(${x})`, says: "The number becomes a grey, black at 0 and white at 1." },
  "col>num": { gl: (x) => `bright(${x})`, says: "How bright the colour is." },
  "tex>col": { gl: (x) => x, says: "The picture where the point is." },
  "tex>num": { gl: (x) => `bright(${x})`, says: "How bright the picture is where the point is." },
  "col>tex": { gl: (x) => x, says: "Painted again at every place it is read." },
  "num>tex": { gl: (x) => x, says: "As a grey picture, painted again at every place it is read." },
};
export const conversion = (from: Sort, to: Sort) => (from === to ? "" : turned[`${from}>${to}`]?.says);
const fitting = (a: Sort, b: Sort) => a === b || !!turned[`${a}>${b}`];
export const outSort = (lab: Lab, id: string, out: string) => kindFor(node(lab, id))?.outs.find((o) => o.key === out)?.type;
export const inSort = (lab: Lab, id: string, port: string) => kindFor(node(lab, id))?.ins.find((i) => i.key === port)?.type;
/** What a Buffer showed before is no way round: it was painted the last time. */
const delayed = (lab: Lab, c: LabCable) => c.out === "old" && node(lab, c.from)?.type === BUFFER;
function reaches(lab: Lab, from: string, to: string, seen = new Set<string>()): boolean {
  if (from === to) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  return lab.cables.some((c) => c.from === from && !delayed(lab, c) && reaches(lab, c.to, to, seen));
}
/** Why a cable cannot go here, in plain words, or nothing when it can. */
export function trouble(lab: Lab, c: LabCable): string {
  const a = outSort(lab, c.from, c.out),
    b = inSort(lab, c.to, c.port);
  if (!a || !b) return "There is no such socket.";
  if (!fitting(a, b)) {
    if (a === "body") return "A body has to be painted first. Put Render 3D in between.";
    if (b === "body") return "Only a body fits here, such as Ball, Block or Fuse bodies.";
    if (a === "vec") return `Coordinates are two numbers, and ${sorts[b].label === "number" ? "one number is" : "a " + sorts[b].label + " is"} wanted here. Put Split in between.`;
    return `A ${sorts[a].label} does not say where. Put Combine or Read picture in between.`;
  }
  if (!delayed(lab, c) && reaches(lab, c.to, c.from)) return "That would go round in a circle. Go through before on a Buffer to look back in time.";
  return "";
}
export function joined(lab: Lab, c: LabCable): Lab | undefined {
  if (trouble(lab, c)) return;
  return { ...lab, cables: [...lab.cables.filter((k) => !samePort(k, c)), { from: c.from, out: c.out, to: c.to, port: c.port }] };
}
export const without = (lab: Lab, ids: string[]): Lab => {
  const gone = ids.filter((id) => node(lab, id)?.type !== OUTPUT);
  let next: Lab = { ...lab, nodes: lab.nodes.filter((n) => !gone.includes(n.id)), cables: lab.cables.filter((c) => !gone.includes(c.from) && !gone.includes(c.to)) };
  // Taken out of the middle of a chain, what was before it goes on to what came after.
  if (gone.length === 1) {
    const first = kindFor(node(lab, gone[0]))!.ins.map((i) => into(lab, gone[0], i.key)[0]).find(Boolean);
    if (first) for (const c of lab.cables.filter((k) => k.from === gone[0])) if (outSort(lab, first.from, first.out) === outSort(lab, c.from, c.out)) next = joined(next, { ...first, to: c.to, port: c.port }) ?? next;
  }
  return next;
};
export function copies(lab: Lab, ids: string[], dx = 36, dy = 36): { lab: Lab; ids: string[] } {
  const from = lab.nodes.filter((n) => ids.includes(n.id) && n.type !== OUTPUT).slice(0, MOST_NODES - lab.nodes.length),
    names = new Map(from.map((n) => [n.id, uid()]));
  return {
    lab: {
      ...lab,
      nodes: [...lab.nodes, ...from.map((n) => ({ ...n, id: names.get(n.id)!, x: n.x + dx, y: n.y + dy, values: JSON.parse(JSON.stringify(n.values)) }))],
      // What feeds them from outside goes on feeding the copies as well.
      cables: [...lab.cables, ...lab.cables.filter((c) => names.has(c.to)).map((c) => ({ ...c, from: names.get(c.from) ?? c.from, to: names.get(c.to)! }))],
    },
    ids: [...names.values()],
  };
}

// --- parameters -------------------------------------------------------------
const taken = new Set(
  ("in b c d by hit ink buffer1 buffer2 buffer3 buffer4 before1 before2 before3 before4 pass1 pass2 pass3 pass4 frames lab paper p picture picture2 previous blank photo1 photo2 photo3 photo4 spectrum waveform palette grey bright image main light time frames resolution pointer bass mid treble beat loud PI TAU constructor prototype " +
    Object.keys(helpers).join(" ") + " kaleido body bodyAt melt segment " +
    "attribute const uniform varying layout centroid flat smooth break continue do for while switch case default if else in out inout float int uint void bool true false invariant discard return struct precision highp mediump lowp sampler2D samplerCube sampler3D " +
    "mat2 mat3 mat4 vec2 vec3 vec4 ivec2 ivec3 ivec4 uvec2 uvec3 uvec4 bvec2 bvec3 bvec4 active asm cast class common double enum extern external fixed filter goto half hvec2 inline input interface long namespace noinline noperspective output partition patch public resource sample short sizeof static subroutine superp template this typedef union unsigned using volatile " +
    "sin cos tan asin acos atan sinh cosh tanh pow exp log exp2 log2 sqrt inversesqrt abs sign floor trunc round ceil fract mod modf min max clamp mix step smoothstep isnan isinf length distance dot cross normalize faceforward reflect refract transpose inverse determinant texture textureLod texelFetch textureSize dFdx dFdy fwidth radians degrees not any all equal").split(" "),
);
export const nameable = (key: string) => /^[a-z][a-zA-Z0-9]{0,23}$/.test(key) && !taken.has(key);
/** A name for GLSL out of any label, that no other parameter has. */
export function named(label: string, used: string[]): string {
  const words = label.normalize("NFD").replace(/[^a-zA-Z0-9 ]/g, "").trim().split(/\s+/).filter(Boolean);
  let base = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join("").replace(/^[^a-z]+/, "").slice(0, 18) || "knob";
  if (!nameable(base)) base += "Amount";
  let key = base;
  for (let i = 2; used.includes(key) || !nameable(key); i++) key = base + i;
  return key;
}
export function withParam(lab: Lab, p: Omit<LabParam, "key">): { lab: Lab; key: string } {
  const key = named(p.label, lab.params.map((a) => a.key));
  return { lab: { ...lab, params: [...lab.params, { ...p, key }] }, key };
}
/** Bring one value of a node out as a knob: a Parameter with the same range, already connected. */
export function exposed(lab: Lab, id: string, port: string): Lab {
  const n = node(lab, id)!,
    i = kindFor(n)!.ins.find((a) => a.key === port)!;
  if (i.type !== "num" || lab.params.length >= MOST_PARAMS) return lab;
  const label = i.label[0].toUpperCase() + i.label.slice(1);
  const made = withParam(lab, { label, min: i.min!, max: i.max!, value: Math.max(i.min!, Math.min(i.max!, n.values[port])) });
  const at = fresh(PARAM, n.x - 240, n.y + 40 * kindFor(n)!.ins.indexOf(i), { param: made.key });
  return joined({ ...made.lab, nodes: [...lab.nodes, at] }, { from: at.id, out: "out", to: id, port }) ?? lab;
}
export function withoutParam(lab: Lab, key: string): Lab {
  const gone = lab.nodes.filter((n) => n.type === PARAM && n.values.param === key).map((n) => n.id);
  return { ...lab, params: lab.params.filter((a) => a.key !== key), nodes: lab.nodes.filter((n) => !gone.includes(n.id)), cables: lab.cables.filter((c) => !gone.includes(c.from)) };
}
/** Whether the text by hand mentions a name. */
export const mentions = (code: string | undefined, key: string) => !!code && new RegExp(`\\b${key}\\b`).test(code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""));

// --- writing GLSL -----------------------------------------------------------
/** A value that is sent to the graphics card, so that turning it compiles nothing. */
export type Knob = { name: string; size: 1 | 2 | 3 | 24; value: number[]; rate?: boolean; /** Follows this parameter instead of a value of its own. */ param?: string };
export type Written = {
  /** The text to read: every value stands in it. */
  text: string;
  /** The text to run: values come from outside. */
  run: string;
  /** Every step on its own, chosen by `stage`. For the small pictures in the Lab. */
  probe: string;
  knobs: Knob[];
  /** The nodes that `probe` can show, in the order of their numbers. */
  stages: string[];
  /** The image and camera nodes, in the order of photo1 to photo4. */
  images: string[];
  /** The nodes with code of their own, in the order of their lines. */
  customs: string[];
  loops: boolean;
  cost: number;
  /** What is wrong with the graph, and where. */
  wrong?: { node: string; text: string; line?: number };
};
/** Where the lines of the first node with its own code begin. */
export const CUSTOM_LINES = 200000;
export const f = (v: number) => {
  const s = String(+v.toFixed(5));
  return /[.e]/.test(s) ? s : s + ".0";
};
const indent = (lines: string[]) => lines.map((l) => (l ? "  " + l : l)).join("\n");
const list = (values: number[]) => values.map(f).join(", ");
/** The strip of a gradient as six colours in linear light. */
export function strip(stops: Stop[]): number[] {
  const s = [...stops].sort((a, b) => a[0] - b[0]);
  while (s.length < 6) s.push([1, s.at(-1)![1]]);
  return s.slice(0, 6).flatMap(([at, c]) => [...linear(c), at]);
}

/** The buffers that something comes into, each after those that it reads. */
function buffered(lab: Lab): LabNode[] {
  const list: LabNode[] = [],
    seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const c of into(lab, id)) if (!delayed(lab, c)) visit(c.from);
    const n = node(lab, id)!;
    if (n.type === BUFFER && into(lab, id).length) list.push(n);
  };
  for (const n of lab.nodes) visit(n.id);
  return list.slice(0, MOST_BUFFERS);
}
const known = new WeakMap<Lab, Written>();
export function written(lab: Lab): Written {
  let w = known.get(lab);
  if (!w) known.set(lab, (w = write(lab)));
  return w;
}
function write(lab: Lab): Written {
  const count: Record<string, number> = {},
    names = new Map<string, string>(),
    images = lab.nodes.filter((n) => n.type === "image" || n.type === "camera").map((n) => n.id).slice(0, MOST_IMAGES);
  for (const n of lab.nodes) {
    const word = kindOf[n.type].title.toLowerCase().replace(/ (.)/g, (_, c) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, "").replace(/^3/, "");
    names.set(n.id, `${word}_${(count[word] = (count[word] ?? 0) + 1)}`);
  }
  const knobs: Knob[] = [],
    constants: string[] = [],
    uniforms: string[] = [],
    used = new Set<string>();
  const lifted = new Map<string, string>();
  /** A value that is not connected: a constant to read, or a uniform to run. */
  function value(n: LabNode, i: In): string {
    const name = `${names.get(n.id)}_${i.key}`;
    if (lifted.has(name)) return lifted.get(name)!;
    const v = n.values[i.key];
    let said: string;
    if (i.type === "col") {
      const c = linear(v);
      constants.push(`const vec3 ${name} = vec3(${list(c)}); // ${v}`);
      uniforms.push(`uniform vec3 ${name};`);
      knobs.push({ name, size: 3, value: c });
      said = `vec4(${name}, 1.0)`;
    } else if (i.type === "vec") {
      constants.push(`const vec2 ${name} = vec2(${list(v)});`);
      uniforms.push(`uniform vec2 ${name};`);
      knobs.push({ name, size: 2, value: v });
      said = name;
    } else {
      constants.push(`const float ${name} = ${f(v)};`);
      uniforms.push(`uniform float ${name};`);
      knobs.push({ name, size: 1, value: [v], ...(i.rate ? { rate: true } : {}) });
      said = i.rate ? `passed(${name})` : name;
    }
    lifted.set(name, said);
    return said;
  }
  const buffers = buffered(lab);
  const customs = lab.nodes.filter((n) => n.type === CUSTOM);
  const functions: string[] = [],
    painted = new Map<string, { name: string; cost: number }>();
  let wrong: Written["wrong"];
  const optionsOf = (k: Kind, n: LabNode) => Object.fromEntries((k.opts ?? []).map((o) => [o.key, n.values[o.key]]));
  /** One pass through the graph at one point: the statements, and what they came to. */
  function scope() {
    const lines: string[] = [],
      made = new Map<string, string>();
    let cost = 0;
    const input = (n: LabNode, i: In): string => {
      const c = into(lab, n.id, i.key)[0];
      if (i.type === "body") {
        if (!c) return used.add("noBody"), "noBody";
        const fn = solid(c.from);
        cost += fn.cost * (i.reads ?? 1);
        return fn.name;
      }
      if (!c) return i.type === "tex" ? "blank" : i.value === undefined ? "p" : value(n, i);
      const from = outSort(lab, c.from, c.out)!;
      if (i.type === "tex") {
        if (from === "tex") return visit(c.from, c.out);
        const fn = again(c.from, c.out);
        cost += fn.cost * (i.reads ?? 1);
        return fn.name;
      }
      const source = node(lab, c.from)!;
      if (i.rate && source.type === PARAM && source.values.param) {
        // Added up by the studio as well, so a knob for speed is smooth to turn.
        const name = source.values.param + "_speed";
        if (!lifted.has(name)) {
          lifted.set(name, name);
          uniforms.push(`uniform float ${name};`);
          knobs.push({ name, size: 1, value: [0], rate: true, param: source.values.param });
        }
        return `passed(${name})`;
      }
      let x = visit(c.from, c.out);
      if (i.rate) return `(time * ${from === "num" ? x : `bright(${from === "tex" ? x + "(p)" : x})`})`;
      if (from === "tex") (x = `${x}(p)`), (cost += 2);
      return from === i.type ? x : turned[`${from}>${i.type}`]!.gl(x);
    };
    const ready = new Map<string, Record<string, string>>();
    const visit = (id: string, out: string): string => {
      const key = id + "." + out;
      if (made.has(key)) return made.get(key)!;
      const n = node(lab, id)!,
        k = kindFor(n)!,
        name = names.get(id)! + (out === "out" ? "" : "_" + out),
        sort = k.outs.find((o) => o.key === out)!.type;
      if (n.type === PARAM) {
        const p = lab.params.find((a) => a.key === n.values.param);
        made.set(key, p ? p.key : "0.0");
        return made.get(key)!;
      }
      if (images.includes(id)) {
        made.set(key, "photo" + (images.indexOf(id) + 1));
        return made.get(key)!;
      }
      if (n.type === BUFFER) {
        const i = buffers.indexOf(n) + 1;
        made.set(key, i ? (out === "old" ? "before" : "buffer") + i : "blank");
        return made.get(key)!;
      }
      const o = optionsOf(k, n);
      let x = ready.get(id);
      if (!x) {
        x = Object.fromEntries(k.ins.map((i) => [i.key, input(n, i)]));
        if (n.type === "gradient") {
          const strips = `${name}_stops`;
          if (!lifted.has(strips)) {
            lifted.set(strips, strips);
            const v = strip(n.values.stops);
            constants.push(`const vec4 ${strips}[6] = vec4[6](${Array.from({ length: 6 }, (_, i) => `vec4(${list(v.slice(i * 4, i * 4 + 4))})`).join(", ")});`);
            uniforms.push(`uniform vec4 ${strips}[6];`);
            knobs.push({ name: strips, size: 24, value: v });
          }
          x.stops = strips;
        }
        ready.set(id, x);
        cost += typeof k.cost === "function" ? k.cost(o) : (k.cost ?? 1);
        for (const h of typeof k.needs === "function" ? k.needs(o) : (k.needs ?? [])) used.add(h);
      }
      if (n.type === "blur") {
        lines.push(
          `vec4 ${name} = vec4(0);`,
          `for (int i = 0; i < 16; i++) {`,
          `  float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0) * ${x.radius};`,
          `  ${name} += ${x.in}(${x.p} + r * vec2(cos(a), sin(a))) / 16.0;`,
          `}`,
        );
      } else if (n.type === "rgbsplit") {
        lines.push(
          `vec2 ${name}_by = ${x.amount} * vec2(cos(${x.angle} * TAU), sin(${x.angle} * TAU));`,
          `vec4 ${name} = ${x.in}(${x.p});`,
          `${name}.r = ${x.in}(${x.p} + ${name}_by).r;`,
          `${name}.b = ${x.in}(${x.p} - ${name}_by).b;`,
        );
      } else if (n.type === RENDER) {
        const base = names.get(id)!,
          has = (port: string) => into(lab, id, port).length > 0;
        painter(base, x.in, has("skin") ? x.skin : "", has("sky") ? x.sky : "");
        lines.push(`vec4 ${base}_more;`, `vec4 ${base} = ${base}_paint(${x.p}, ${x.colour}.rgb, ${x.shine}, vec2(${x.across} * TAU + ${x.speed}, ${x.up} * TAU), ${x.zoom}, ${base}_more);`);
        for (const [port, at] of [["out", ""], ["light", "_more.x"], ["rim", "_more.y"], ["mask", "_more.z"]]) made.set(id + "." + port, base + at);
        return made.get(key)!;
      } else {
        const said = n.type === CUSTOM ? own(n, x) : k.gl(x, o)[out];
        // Coordinates and names of pictures need no line of their own.
        if (sort === "tex" || said === "p") {
          made.set(key, said);
          return said;
        }
        lines.push(`${sorts[sort].glsl} ${name} = ${said};`);
      }
      made.set(key, name);
      return name;
    };
    return { lines, visit, input, cost: () => cost };
  }
  /** Something that is read at many places is a function of where. */
  function again(id: string, out: string) {
    const key = id + "." + out,
      old = painted.get(key);
    if (old) return old;
    const s = scope(),
      x = s.visit(id, out),
      sort = outSort(lab, id, out)!,
      name = `${names.get(id)}${out === "out" ? "" : "_" + out}_at`;
    const made = { name, cost: s.cost() };
    functions.push(`vec4 ${name}(vec2 p) {\n${indent([...s.lines, `return ${sort === "num" ? `grey(${x})` : x};`])}\n}`);
    painted.set(key, made);
    return made;
  }

  const solids = new Map<string, { name: string; cost: number }>();
  /** A body is a function of a place in space. What is flat in it is read straight from the front. */
  function solid(id: string) {
    const old = solids.get(id);
    if (old) return old;
    const n = node(lab, id)!,
      k = kindFor(n)!,
      s = scope(),
      x = Object.fromEntries(k.ins.map((i) => [i.key, s.input(n, i)])),
      o = optionsOf(k, n),
      name = `${names.get(id)}_body`;
    for (const h of typeof k.needs === "function" ? k.needs(o) : (k.needs ?? [])) used.add(h);
    const inside = [...s.lines, `return ${k.gl(x, o).out};`];
    if (/\bp\b/.test(inside.join("\n"))) inside.unshift("vec2 p = q_.xy;");
    functions.push(`float ${name}(vec3 q_) {\n${indent(inside)}\n}`);
    const made = { name, cost: s.cost() + ((k.cost as number) ?? 1) };
    solids.set(id, made);
    return made;
  }
  const drawn = new Set<string>();
  /** Light and a camera for one body. Colour, and then light, rim and mask in the last argument. */
  function painter(name: string, body: string, skin: string, sky: string) {
    if (drawn.has(name)) return;
    drawn.add(name);
    functions.push(`// Walks along the line of sight until it meets the body, at most 64 steps.
vec4 ${name}_paint(vec2 p, vec3 colour, float shine, vec2 angle, float zoom, out vec4 more) {
  vec3 eye = vec3(0, 0, 3.4), ray = normalize(vec3(p, -2.6 * max(zoom, 0.05))), n = vec3(0);
  float t = 0.4, d = 1.0, near = 9.0;
  for (int i = 0; i < 64; i++) {
    d = ${body}(spinBody(eye + ray * t, angle)) * 0.85;
    near = min(near, d);
    t += d;
    if (d < 0.001 || t > 9.0) break;
  }
  more = vec4(0, exp(-max(near, 0.0) * 9.0) * 0.35, 0, 0);
  if (t > 9.0 || d > 0.02) return vec4(0);
  vec3 at = eye + ray * t;
  for (int i = 0; i < 4; i++) {
    vec3 e = 0.5773 * (2.0 * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.0);
    n += e * ${body}(spinBody(at + e * 0.002, angle));
  }
  n = normalize(n + 1e-6);
  vec3 sun = normalize(vec3(0.5, 0.8, 0.6)), r = reflect(ray, n);
  float open = clamp(0.35 + 0.65 * ${body}(spinBody(at + n * 0.2, angle)) / 0.2, 0.0, 1.0);
  float rim = pow(1.0 - max(dot(n, -ray), 0.0), 3.0), spark = pow(max(dot(r, sun), 0.0), 50.0);
  float lit = (0.1 + 0.8 * max(dot(n, sun), 0.0)) * open;
  more = vec4(lit + spark, rim, 1, t);
${skin ? `  vec3 skin = spinBody(at, angle), side = abs(spinBody(n, angle));
  vec4 print = ${skin}(side.z > max(side.x, side.y) ? skin.xy : side.x > side.y ? skin.zy : skin.xz);
  colour = mix(colour, print.rgb, clamp(print.a, 0.0, 1.0));
` : ""}  vec3 sky = ${sky ? `${sky}(r.xy * 0.95).rgb` : "studioLamp(r)"};
  return vec4(colour * lit + (sky * mix(0.25, 1.0, rim) + spark) * shine * open, 1);
}`);
  }
  const written = new Set<string>();
  /** The text of a node that someone wrote, with lines that can be found again when it is wrong. */
  function own(n: LabNode, x: Record<string, string>): string {
    const p = parsed(n.values.code),
      name = names.get(n.id)!;
    if ("wrong" in p) {
      wrong ??= { node: n.id, text: p.wrong, line: p.line };
      return { num: "0.0", vec: "p", col: "vec4(0)", tex: "blank", body: "9.0" }[kindFor(n)!.outs[0].type];
    }
    if (!written.has(name)) {
      written.add(name);
      functions.push(`#line ${CUSTOM_LINES + customs.indexOf(n) * 1000 + 1}\n${dressed(n.values.code.trimEnd(), p.names, name, Object.fromEntries(p.ins.filter((i) => i.type === "tex").map((i) => [i.key, x[i.key]])))}\n#line 100000`);
    }
    return `${p.name}_${name}(${p.ins.filter((i) => i.type !== "tex").map((i) => x[i.key]).join(", ")})`;
  }

  const end = lab.nodes.find((n) => n.type === OUTPUT)!;
  let dear = 0;
  const whole = scope(),
    last = whole.input(end, kindOf[OUTPUT].ins[0]);
  const body = `vec4 image(vec2 p) {\n${indent([...whole.lines, `return ${last};`])}\n}`,
    passes = buffers.map((b, i) => {
      const s = scope(),
        x = s.input(b, kindOf[BUFFER].ins[0]),
        note = [b.values.times !== "1" ? `${b.values.times} times` : "", b.values.size !== "full" ? `${b.values.size} size` : ""].filter(Boolean).join(", ");
      dear += s.cost() * +b.values.times * { full: 1, medium: 0.25, small: 0.0625 }[b.values.size as "full"];
      return `// Painted before the picture, and read with buffer${i + 1}(p). before${i + 1}(p) is how it was the last time.${note ? `\n// pass${i + 1}: ${note}` : ""}\nvec4 pass${i + 1}(vec2 p) {\n${indent([...s.lines, `return ${x};`])}\n}`;
    }),
    cost = whole.cost() + dear;
  const mark = { helpers: new Set(used), functions: functions.length, constants: constants.length, uniforms: uniforms.length };
  if (cost > LIMIT && !wrong) {
    // The one to blame is the picture that is read most, and dearest to paint.
    const heavy = lab.nodes.filter((n) => into(lab, n.id, "in").length && (n.type === "blur" || n.type === "rgbsplit")).at(-1) ?? lab.nodes.find((n) => n.type === RENDER || n.type === "solid") ?? end;
    wrong = { node: heavy.id, text: `This is more than most computers can paint. ${kindOf[heavy.type].title} ${heavy.type === "solid" || heavy.type === RENDER ? "looks at the body many times for every point, so make it simpler." : "paints everything before it several times. Put a Buffer in front of it, and it is painted once."}` };
  }
  // The small pictures: the whole graph once, stopping where it is asked to.
  const stages: string[] = [],
    all = scope(),
    steps: string[] = [];
  const show = (n: LabNode) => {
    const k = kindFor(n)!,
      out = k.outs[0],
      from = n.type === OUTPUT ? undefined : out?.type;
    const before = all.lines.length;
    let x: string;
    if (!from) x = `showCol(${all.input(n, k.ins[0])})`;
    else if (from === "body") {
      const name = names.get(n.id)! + "_face";
      painter(name, solid(n.id).name, "", "");
      for (const h of ["spinBody", "studioLamp"]) used.add(h);
      steps.push(`if (stage == ${stages.length}) { vec4 more; return showCol(${name}_paint(p, vec3(1.0, 0.45, 0.08), 0.3, vec2(0.5, 0.45), 1.0, more)); }`);
      return void stages.push(n.id);
    } else {
      const v = all.visit(n.id, out.key);
      x = from === "tex" ? `showCol(${v}(p))` : k.look === "field" ? `showField(${v})` : from === "vec" ? `showVec(${v})` : from === "col" ? `showCol(${v})` : `showNum(${v})`;
    }
    steps.push(...all.lines.slice(before), `if (stage == ${stages.length}) return ${x};`);
    stages.push(n.id);
  };
  const done = new Set<string>();
  const walk = (id: string) => {
    if (done.has(id)) return;
    done.add(id);
    for (const c of into(lab, id)) walk(c.from);
    show(node(lab, id)!);
  };
  for (const n of lab.nodes) walk(n.id);

  /** Only what is used, in an order that works. */
  const library = (from: Set<string>) => {
    const out: string[] = [],
      seen = new Set<string>();
    const add = (h: string) => {
      if (seen.has(h)) return;
      seen.add(h);
      helpers[h].needs?.forEach(add);
      out.push(helpers[h].code);
    };
    [...from].sort().forEach(add);
    return out;
  };
  const put = (parts: string[]) => parts.filter(Boolean).join("\n\n") + "\n";
  const mine = functions.slice(0, mark.functions);
  /** To read, a speed is simply multiplied by the time. */
  const plain = (code: string) => code.replace(/^#line .*\n?/gm, "").replace(/passed\((\w+)_speed\)/g, (all, name) => (lab.params.some((a) => a.key === name) ? `(time * ${name})` : all)).replace(/passed\((\w+)\)/g, "(time * $1)");
  return {
    text: put([constants.slice(0, mark.constants).join("\n"), ...library(mark.helpers), ...mine.map(plain), ...passes.map(plain), plain(body)]),
    run: put([uniforms.slice(0, mark.uniforms).join("\n"), ...library(mark.helpers), ...mine, ...passes, body]),
    probe: put([uniforms.join("\n"), ...library(used), ...functions, `vec3 peek(vec2 p) {\n${indent([...steps, "return vec3(0);"])}\n}`]),
    knobs,
    stages,
    images,
    customs: customs.map((n) => n.id),
    loops: /\bprevious\b/.test(body + passes.join("") + mine.join("") + library(mark.helpers).join("").replace(/\/\/.*/g, "")),
    cost,
    wrong,
  };
}
/** Whether someone wrote any of what plays. */
export const byHand = (lab: Lab) => (lab.mode === "code" ? lab.code !== undefined : lab.nodes.some((n) => n.type === CUSTOM));
/** What plays: the graph or the text by hand. */
export const loopsOf = (lab: Lab) => (lab.mode === "code" ? mentions(lab.code, "previous") : written(lab).loops);

/** The start for someone who writes everything by hand. */
export const firstCode = `// Called once for every point of the picture. The middle is 0,
// and the short side goes from -1 to 1. Answer with light and coverage.
vec4 image(vec2 p) {
  float d = length(p) - 0.5 - 0.25 * bass;
  float ring = 0.02 / (abs(d + 0.08 * sin(atan(p.y, p.x) * 6.0 + time)) + 0.02);
  return vec4(palette(length(p) * 0.3 + time * 0.02) * ring, 1);
}
`;

// --- reading ----------------------------------------------------------------
const number = (v: any, fallback: number, low = -1e4, high = 1e4) => (typeof v === "number" && Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : fallback);
const text = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : "");
/** Read a shader from a file. What does not fit is left out, and never guessed. */
export function cleanedLab(raw: any): Lab {
  const lab = empty();
  if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.nodes)) return lab;
  lab.name = text(raw.name, 40).trim() || "Shader";
  for (const a of (Array.isArray(raw.params) ? raw.params : []).slice(0, MOST_PARAMS)) {
    if (typeof a?.key !== "string" || !nameable(a.key) || lab.params.some((b) => b.key === a.key)) continue;
    const min = number(a.min, 0),
      max = number(a.max, 1);
    if (!(max > min)) continue;
    lab.params.push({ key: a.key, label: text(a.label, 24).trim() || a.key, min, max, value: number(a.value, min, min, max), ...(text(a.unit, 8).trim() ? { unit: text(a.unit, 8).trim() } : {}) });
  }
  const ids = new Set<string>();
  let nodes: LabNode[] = [];
  for (const n of raw.nodes.slice(0, MOST_NODES)) {
    if (typeof n?.id !== "string" || !n.id || ids.has(n.id) || typeof n.type !== "string" || !Object.hasOwn(kindOf, n.type)) continue;
    if (n.type === OUTPUT && nodes.some((k) => k.type === OUTPUT)) continue;
    ids.add(n.id);
    nodes.push({ id: n.id, type: n.type, x: number(n.x, 0, -1e5, 1e5), y: number(n.y, 0, -1e5, 1e5), values: checked(n.type, n.values, lab) });
  }
  if (!nodes.some((n) => n.type === OUTPUT)) nodes = [...nodes, lab.nodes[0]];
  lab.nodes = nodes;
  let next: Lab = lab;
  for (const c of (Array.isArray(raw.cables) ? raw.cables : []).slice(0, 1000)) next = joined(next, { from: String(c?.from), out: String(c?.out), to: String(c?.to), port: String(c?.port) }) ?? next;
  const code = text(raw.code, MOST_CODE);
  if (typeof raw.code === "string") next.code = code;
  if (typeof raw.good === "string") next.good = text(raw.good, MOST_CODE);
  if (typeof raw.shelf === "string") next.shelf = text(raw.shelf, MOST_CODE);
  if (raw.mode === "code" && next.code !== undefined) next.mode = "code";
  if (raw.guest) next.guest = true;
  return next;
}
function checked(type: string, raw: any, lab: Lab): Record<string, any> {
  const written = type === CUSTOM ? { code: text(raw?.code, MOST_NODE_CODE), head: headOf(text(raw?.head, 2000)) } : {},
    v = settings(type, written),
    k = kindFor({ type, values: v })!;
  for (const i of k.ins) {
    const given = raw?.[i.key];
    if (i.value === undefined || given === undefined) continue;
    if (i.type === "col") v[i.key] = hexes(given)[0] ?? v[i.key];
    else if (i.type === "vec") v[i.key] = [0, 1].map((x) => number(given?.[x], v[i.key][x], -100, 100));
    else v[i.key] = number(given, v[i.key], -1000, 1000);
  }
  for (const o of k.opts ?? []) if (o.options.includes(raw?.[o.key])) v[o.key] = raw[o.key];
  if (type === "gradient" && Array.isArray(raw?.stops)) {
    const stops = raw.stops.slice(0, 6).flatMap((s: any): Stop[] => (hexes(s?.[1])[0] ? [[number(s[0], 0, 0, 1), hexes(s[1])[0]]] : []));
    if (stops.length > 1) v.stops = stops;
  }
  if (type === "image") v.image = text(raw?.image, 200);
  if (type === PARAM) v.param = lab.params.some((a) => a.key === raw?.param) ? raw.param : "";
  return v;
}

// --- building by hand -------------------------------------------------------
/** "noise.drift > bend.by" from one socket to another. The first of each is meant when none is named. */
export function sketch(name: string, params: LabParam[], nodes: Record<string, [type: string, values?: Record<string, any>]>, cables: string[]): Lab {
  let lab: Lab = { ...empty(), name, params };
  lab.nodes = [...Object.entries(nodes).map(([id, [type, values]]) => ({ id, type, x: 0, y: 0, values: settings(type, values) })), { id: OUTPUT, type: OUTPUT, x: 0, y: 0, values: settings(OUTPUT) }];
  for (const a of params) if (!nameable(a.key)) throw Error(`${name}: ${a.key} is taken in GLSL`);
  for (const a of params) if (!nodes[a.key]) lab.nodes.unshift({ id: a.key, type: PARAM, x: 0, y: 0, values: { param: a.key } });
  for (const chain of cables) {
    const stops = chain.split(" > ");
    for (let i = 1; i < stops.length; i++) {
      const [from, out = "out"] = (i === 1 ? stops[0] : stops[i - 1].split(".")[0]).split("."),
        [to, port] = stops[i].split(".");
      const k = kindFor(node(lab, to));
      const c = { from, out, to, port: port ?? k?.ins[0].key },
        next = joined(lab, c);
      if (!next) throw Error(`${name}: ${chain}: ${trouble(lab, c)}`);
      lab = next;
    }
  }
  return tidied(lab);
}
export const WIDE = 188,
  TOP = 26,
  FACE = 104,
  OPT = 28,
  ROW = 25;
export const high = (n: LabNode) => {
  const k = kindFor(n)!;
  return TOP + FACE + (k.opts?.length ?? 0) * OPT + (n.type === "gradient" ? 34 : 0) + (["image", "camera", PARAM, CUSTOM].includes(n.type) ? OPT : 0) + k.ins.length * ROW + 6;
};
/** Left to right, each as close to what it feeds as it can be. */
export function tidied(lab: Lab): Lab {
  const depth = new Map<string, number>();
  const measure = (id: string, d: number) => {
    if ((depth.get(id) ?? -1) >= d) return;
    depth.set(id, d);
    for (const c of into(lab, id)) if (!delayed(lab, c)) measure(c.from, d + 1);
  };
  const ends = lab.nodes.filter((n) => !lab.cables.some((c) => c.from === n.id && !delayed(lab, c)));
  for (const n of ends) measure(n.id, n.type === OUTPUT ? 0 : 1);
  const columns: LabNode[][] = [];
  for (const n of lab.nodes) (columns[depth.get(n.id) ?? 0] ??= []).push(n);
  const at = new Map<string, { x: number; y: number }>();
  columns.forEach((column, d) => {
    if (!column) return;
    // Beside the sockets they go to, and never on top of each other.
    const wish = (n: LabNode) => {
      const next = lab.cables.filter((c) => c.from === n.id && at.has(c.to));
      return next.length ? next.reduce((s, c) => s + at.get(c.to)!.y + kindFor(node(lab, c.to))!.ins.findIndex((i) => i.key === c.port) * 60, 0) / next.length : 0;
    };
    const row = column.map((n) => ({ n, y: wish(n) })).sort((a, b) => a.y - b.y);
    let y = -Infinity;
    for (const r of row) {
      r.y = Math.max(r.y, y);
      y = r.y + high(r.n) + 28;
    }
    const over = Math.max(0, (y - 28 - Math.max(...row.map((r) => wish(r.n) + high(r.n)))) / 2);
    for (const r of row) at.set(r.n.id, { x: -d * (WIDE + 50), y: Math.round(r.y - over) });
  });
  return { ...lab, nodes: lab.nodes.map((n) => ({ ...n, ...at.get(n.id)! })) };
}

/** The same shader with other values. How it is connected stays, and so do the knobs. */
export function varied(lab: Lab, amount = 0.35): Lab {
  const near = (v: number, low: number, high: number, step = 0.01) => {
    const x = v + (Math.random() + Math.random() - 1) * amount * Math.min(high - low, Math.max(Math.abs(v) * 2.5, (high - low) * 0.12));
    return +Math.max(low, Math.min(high, Math.round(x / step) * step)).toFixed(4);
  };
  const shift = (Math.random() - 0.5) * amount * 2;
  return {
    ...lab,
    nodes: lab.nodes.map((n) => {
      const values = { ...n.values };
      for (const i of kindFor(n)!.ins)
        if (!into(lab, n.id, i.key).length && typeof values[i.key] === "number" && i.key !== "clear" && Math.random() < 0.6) values[i.key] = near(values[i.key], i.min!, i.max!, i.step);
        else if (i.type === "col" && typeof values[i.key] === "string") values[i.key] = turnedHue(values[i.key], shift);
      if (n.type === "gradient") values.stops = values.stops.map(([at, c]: Stop) => [at, turnedHue(c, shift)]);
      return { ...n, values };
    }),
  };
}
/** A colour some way round the wheel, as light as before. */
function turnedHue(hex: string, by: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
    c = Math.cos(by * 2 * Math.PI),
    s = Math.sin(by * 2 * Math.PI) / Math.sqrt(3),
    m = ((r + g + b) / 3) * (1 - c);
  return "#" + [m + r * c + (b - g) * s, m + g * c + (r - b) * s, m + b * c + (g - r) * s].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}
