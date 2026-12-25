// A node that people write themselves. Its sockets are read from the last
// function: every argument is one, and so is what it answers with.
import type { In, Kind, Sort } from "./kinds";

export const MOST_NODE_CODE = 12000;
export const starter = `// Every argument becomes a socket. The last function is the one that is used.
vec4 ripples(vec2 p, float count /* 1 to 40, starts at 12 */, float bend /* 0 to 2 */) {
  float d = length(p) + bend * 0.2 * sin(atan(p.y, p.x) * 5.0 + time);
  float ring = pow(0.5 + 0.5 * cos(d * count - time * 3.0), 6.0);
  return vec4(palette(d * 0.4) * ring, ring);
}
`;
export type Parsed = { name: string; names: string[]; ins: In[]; out: Sort; head: string } | { wrong: string; line: number };
const sortOf: Record<string, Sort> = { float: "num", vec2: "vec", vec4: "col", picture: "tex" };
const answers = new Set(["float", "vec2", "vec4"]);
const reserved = new Set(["code", "head", "p_"]);
const known = new Map<string, Parsed>();
/** The same text with every comment as spaces, so that places stay where they are. */
const bare = (code: string) => code.replace(/\/\*[\s\S]*?(\*\/|$)|\/\/[^\n]*/g, (c) => c.replace(/[^\n]/g, " "));
export function parsed(code: string): Parsed {
  let p = known.get(code);
  if (!p) {
    if (known.size > 400) known.clear();
    known.set(code, (p = parse(code)));
  }
  return p;
}
function parse(code: string): Parsed {
  const text = bare(code),
    line = (at: number) => text.slice(0, at).split("\n").length;
  const hash = text.indexOf("#");
  if (hash >= 0) return { wrong: "A node cannot have lines that begin with #. Use const instead of #define.", line: line(hash) };
  // What stands outside every brace.
  let depth = 0,
    outer = "";
  for (const c of text) {
    if (c === "}") depth--;
    if (depth < 0) return { wrong: "There is one } too many.", line: line(outer.length) };
    outer += depth && c !== "\n" ? " " : c;
    if (c === "{") depth++;
  }
  if (depth) return { wrong: "A } is missing at the end.", line: line(text.length) };
  if (/\buniform\b|\bout\s+vec4\s+\w+\s*;/.test(outer)) return { wrong: "A node gets what it needs through its sockets, so leave uniforms out.", line: 1 };
  const functions = [...outer.matchAll(/\b(\w+)\s+(\w+)\s*\(([^()]*)\)\s*\{/g)],
    last = functions.at(-1);
  if (!last) return { wrong: "Write a function, such as float mine(vec2 p) { … }", line: 1 };
  const at = line(last.index),
    out = sortOf[last[1]];
  if (!answers.has(last[1])) return { wrong: `The last function must answer with float, vec2 or vec4, and not ${last[1]}.`, line: at };
  const ins: In[] = [];
  let from = last.index + last[0].indexOf("(") + 1;
  for (const piece of last[3].trim() ? last[3].split(",") : []) {
    // A range may stand in a comment after the name, up to the next argument.
    const raw = code.slice(from, from + piece.length);
    from += piece.length + 1;
    const m = /^\s*(?:in\s+)?(\w+)\s+([a-zA-Z]\w*)\s*$/.exec(piece),
      type = m && sortOf[m[1]];
    if (!m || !type) return { wrong: `“${piece.trim()}” cannot be a socket. Use float, vec2, vec4 or picture, and a name.`, line: at };
    if (reserved.has(m[2]) || ins.some((i) => i.key === m[2])) return { wrong: `Another name than ${m[2]} is needed.`, line: at };
    const range = /(-?\d*\.?\d+)\s*(?:to|\.\.)\s*(-?\d*\.?\d+)(?:\D*?(-?\d*\.?\d+))?/.exec(raw.replace(piece.trim(), "")),
      min = range ? +range[1] : 0,
      max = range && +range[2] > min ? +range[2] : min + 1;
    if (type === "num") ins.push({ key: m[2], label: m[2], type, min, max, step: +((max - min) / 200).toPrecision(1), value: Math.max(min, Math.min(max, range?.[3] !== undefined ? +range[3] : (min + max) / 2)) });
    else if (type === "tex") {
      // A picture is called like a function, wherever it is read.
      const reads = [...text.matchAll(new RegExp(`\\b${m[2]}\\s*\\(`, "g"))].length;
      ins.push({ key: m[2], label: m[2], type, reads: Math.max(1, reads) });
    } else if (type === "col") ins.push({ key: m[2], label: m[2], type, value: "#ffffff" });
    else ins.push(m[2] === "p" ? { key: "p", label: "coordinates", type } : { key: m[2], label: m[2], type, value: [0, 0], min: -2, max: 2, step: 0.01 });
    if (ins.length > 10) return { wrong: "A node has room for ten sockets.", line: at };
  }
  const constants = [...outer.matchAll(/\bconst\s+\w+\s+(\w+)/g)].map((m) => m[1]);
  return { name: last[2], names: [...new Set([...functions.map((m) => m[2]), ...constants])], ins, out, head: code.slice(last.index, last.index + last[0].length) + "}" };
}
const shapes = new Map<string, Kind>();
/** The sockets of the last text that could be read, so that cables stay while someone types. */
export function customKind(base: Kind, head: string): Kind {
  let k = shapes.get(head);
  if (!k) {
    if (shapes.size > 400) shapes.clear();
    const p = parsed(head);
    k = "wrong" in p ? { ...base, outs: [{ key: "out", label: "colour", type: "col" }] } : { ...base, title: p.name, ins: p.ins, outs: [{ key: "out", label: { num: "number", vec: "coordinates", col: "colour" }[p.out as "num"], type: p.out }] };
    shapes.set(head, k);
  }
  return k;
}
/** The text with names of its own, so that two nodes can use the same words. Pictures become what they are called in the program. */
export function dressed(code: string, names: string[], suffix: string, pictures: Record<string, string> = {}) {
  for (const [key, fn] of Object.entries(pictures)) {
    code = code.replace(new RegExp(`\\bpicture\\s+${key}\\s*(,|(?=\\)))`), "").replace(new RegExp(`\\b${key}(\\s*\\()`, "g"), `${fn}$1`);
  }
  code = code.replace(/,(\s*\)\s*\{)/g, "$1");
  return names.reduce((c, n) => c.replace(new RegExp(`(^|[^.\\w])${n}\\b`, "g"), `$1${n}_${suffix}`), code);
}
