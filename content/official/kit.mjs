// What the works are made with: the studio's own data model, without a browser.
// Everything in here gives the same answer every time, so that building again changes nothing.
import { parts } from "../../library-parts.mjs";
const { graph, cases, panel, portable, projects, worlds, director, voices, lab, build, withPicture } = parts;
export { parts };
export const { dest } = panel,
  { sketch } = lab,
  { source, LFO, VELOCITY } = voices,
  { STRIKE, SHOWN, SHOT } = director,
  _ = null;

/** The day that stands in every package. Chance and the clock stand still while a work is made. */
export const DAY = "2026-12-27";
process.env.TZ = "UTC";
const Clock = Date, noon = Clock.UTC(2026, 11, 27, 12);
class Still extends Clock { constructor(...a) { super(...(a.length ? a : [noon])); } static now() { return noon; } }
export async function steady(name, run) {
  let s = [...name].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; },
    was = [Math.random, crypto.randomUUID],
    hex = (n) => Array.from({ length: n }, () => Math.floor(next() * 16).toString(16)).join("");
  Math.random = next, crypto.randomUUID = () => [hex(8), hex(4), "4" + hex(3), "a" + hex(3), hex(12)].join("-"), globalThis.Date = Still;
  try { return await run(); } finally { [Math.random, crypto.randomUUID] = was, (globalThis.Date = Clock); }
}
const plain = (v) => JSON.parse(JSON.stringify(v));

// --- music ---------------------------------------------------------------------------------
/** Sixteen steps as they are written on paper: "x" is a hit, a number from 1 to 9 a softer one. */
export const row = (text) => [...text.replaceAll(" ", "")].map((c) => (c === "x" ? 1 : /\d/.test(c) ? +c / 10 : 0));
export const kit = (...rows) => Array.from({ length: 5 }, (_, i) => { const r = row(rows[i] ?? ""); return Array.from({ length: 16 }, (_, k) => r[k] ?? 0); });
/** A melody as numbers with "." for a rest: "0 . 4 7". Letters a to c are 10 to 12. */
export const tune = (text) => text.trim().split(/\s+/).map((c) => (c === "." ? null : c in { a: 1, b: 1, c: 1 } ? 10 + "abc".indexOf(c) : +c));
export const steps = (text, more = {}) => { const notes = tune(text); return ["steps", { length: notes.length, notes, ...more }]; };
/** Steps are kept in rows of 64. A shorter row would be put aside when the file is read. */
const LONG = { poly: 0, chance: 1, gate: 1, roll: 1, shift: 0, slide: 0 };
const whole = (nodes) => Object.fromEntries(Object.entries(nodes).map(([k, [type, v = {}, ...rest]]) => [k, [type, type === "steps" ? { ...v, ...Object.fromEntries(Object.entries(LONG).filter(([f]) => v[f]).map(([f, or]) => [f, Array.from({ length: 64 }, (_, i) => v[f][i] ?? or)])) } : v, ...rest]]));
/** A list of sixteen, or more, where only these places are marked. */
export const marked = (at, value = 1, or = 0, long = 16) => Array.from({ length: long }, (_, i) => (at.includes(i) ? value : or));
/** Held on from the step before, from here to there. */
export const held = (...spans) => { const out = Array(16).fill(0); for (const [a, b] of spans) for (let i = a; i <= b; i++) out[i] = 1; return out; };
/** More notes in the same step: { step: [notes] }. */
export const chord = (of, long = 16) => { const out = Array(long).fill(0); for (const [i, l] of Object.entries(of)) out[i] = l.reduce((a, n) => a | (1 << n), 0); return out; };
/** An instrument of its own as a module, with its knobs where the instrument has them. */
export const tone = (v, octave, level = 0.5) => ["tone", { voice: v, octave, level, ...Object.fromEntries(v.macros.map((m) => [m.key, m.value])) }];
/** Modules and cables, and what each of them came to be called. */
export function patch(key, nodes, cables, sections, channels) {
  const p = build(key, whole(nodes), cables, sections, channels), names = Object.keys(nodes), list = p.nodes.filter((n) => n.id !== graph.MIXER);
  return { p, of: (n) => { const i = names.indexOf(n); if (i < 0) throw Error("No module is called " + n); return list[i].id; } };
}
export function voice(name, change) {
  const v = voices.plain(name);
  change(v);
  return plain(voices.cleanedVoice(v));
}
export const drawn = (f) => Array.from({ length: 64 }, (_, i) => +Math.max(-1, Math.min(1, f(i / 64))).toFixed(3));
export const sine = (t) => Math.sin(t * Math.PI * 2);
export const macro = (n, label, value) => ({ key: "m_" + n, label, value });
/** "m_1 > tone 0.4" */
export const routes = (...list) => list.map((t) => { const [, from, to, depth] = /^(\w+) > (\w+) (-?[\d.]+)$/.exec(t); return { id: "", from, to, depth: +depth }; });

// --- machines ------------------------------------------------------------------------------
/** A machine in a case of its own. `dress` is given a way to say what a control turns, and answers with the case. */
export function machine({ id, name, key = ["D", "minor"], nodes, cables, knobs, plays, level = 0.8, levels, picture, critter = "moth", dress }) {
  const { p, of: find } = patch(key, nodes, cables), ids = Object.keys(nodes).map(find);
  let made = graph.grouped({ ...p, cables: p.cables.filter((c) => c.to !== graph.MIXER), channels: {} }, ids, name), g = made.groups.at(-1), sight = "";
  if (picture) { const w = withPicture(made, g, picture); made = w.patch, sight = w.id, (g = made.groups.at(-1)); }
  const of = (n) => (n === "screen" ? sight : find(n)),
    to = (at, from = 0, till = 1, more = {}) => dest(`node/${of(at.split(".")[0])}/${at.split(".")[1]}`, "y", { from, till, smooth: 0, ...more });
  const look = cases.blankCase(dress(to, of));
  look.parts = look.parts.flat(3).map((k, i) => ({ ...k, id: k.name ?? "p" + (i + 1), name: undefined }));
  const group = { ...g, name, look: { body: "bone", critter, case: look }, ...(plays ? { plays: of(plays) } : {}), knobs: (knobs ?? []).map((k) => ({ node: of(k.split(".")[0]), key: k.split(".")[1] })) },
    raw = plain({ id: "px-" + id, name, level, ...(levels ? { levels: Object.fromEntries(Object.entries(levels).map(([n, v]) => [of(n), v])) } : {}), patch: { ...made, groups: [group] } }),
    out = portable.cleanedPortable(raw);
  if (!out) throw Error(name + " cannot be put in a case");
  checked(name, raw, out);
  return plain(out);
}
/** A value of a module that is not there any more, or is another one, when it has been read. */
const kept = (was, is) => (Array.isArray(was) ? Array.isArray(is) && was.every((v, i) => kept(v, is[i])) : was && typeof was === "object" ? !!is && Object.entries(was).every(([k, v]) => kept(v, is[k])) : was === is || (typeof was === "number" && Math.abs(was - is) < 1e-6));
const changed = (before, after) => before.nodes.flatMap((n) => { const q = after.nodes.find((k) => k.id === n.id); return q ? Object.entries(n.values).filter(([k, v]) => v !== undefined && !kept(v, q.values[k])).map(([k, v]) => `${n.name ?? n.type}.${k}: ${JSON.stringify(v)?.slice(0, 80)} becomes ${JSON.stringify(q.values[k])?.slice(0, 80)}`) : [n.type + " is lost"]; });
/** Whatever would be moved, cut or lost when it is read is a mistake in the drawing. */
function checked(name, raw, out) {
  const a = raw.patch.groups[0].look.case, b = out.patch.groups[0].look.case, g = out.patch.groups[0], wrong = changed(raw.patch, out.patch);
  for (const k of a.parts) {
    const q = b.parts.find((o) => o.id === k.id);
    if (!q) { wrong.push(`${k.type} ${k.label} is lost`); continue; }
    for (const f of ["x", "y", "w", "h", "style", "page", "act"]) if ((q[f] ?? "") !== (k[f] ?? "")) wrong.push(`${k.type} "${k.label}" ${f}: ${k[f]} becomes ${q[f]}`);
    for (const d of k.dests) { const dial = portable.dialAt(out.patch, g, d.to); if (!dial || !graph.turnable(dial.param)) wrong.push(`${k.type} "${k.label}" cannot turn ${dial ? dial.n.type + "." + dial.key : d.to}`); }
    const n = k.play?.node && out.patch.nodes.find((n) => n.id === k.play.node);
    if (k.play?.node && !n) wrong.push(`${k.type} plays nothing`);
  }
  const solid = b.parts.filter((k) => k.type !== "plate" && !(k.type === "label"));
  for (const [i, k] of solid.entries()) for (const q of solid.slice(i + 1)) if ((!k.page || !q.page || k.page === q.page) && k.x < q.x + q.w - 1 && k.x + k.w - 1 > q.x && k.y < q.y + q.h - 1 && k.y + k.h - 1 > q.y) wrong.push(`${k.type} "${k.label}" (${k.x},${k.y}) lies on ${q.type} "${q.label}" (${q.x},${q.y})`);
  if (wrong.length) throw Error(name + ":\n  " + wrong.join("\n  "));
}
/** One part: what it is, where it is, and the rest. */
export const at = (type, x, y, w, h, more = {}) => cases.part(type, { x, y, w, h, ...more });
/** The same kind of part many times over, side by side. */
export const across = (type, x, y, w, h, step, list, more = {}) => list.map((k, i) => at(type, x + i * step, y, w, h, { ...more, ...k }));
export const down = (type, x, y, w, h, step, list, more = {}) => list.map((k, i) => at(type, x, y + i * step, w, h, { ...more, ...k }));
export const on = (page, ...list) => list.flat(3).map((k) => ({ ...k, page }));
export const plays = (node, cols, rows = 1, more = {}) => ({ node, steps: [0], row: 0, octave: 0, cols, rows, ...more });
export const lanes = (id) => [0, 1, 2, 3, 4].map((r) => ({ node: id, row: r }));
export const lane = (id) => [{ node: id, row: 0 }];

// --- pictures --------------------------------------------------------------------------------
export const knob = (key, label, value, min = 0, max = 1, unit) => ({ key, label, min, max, value, ...(unit ? { unit } : {}) });
/** A shader drawn as sums: every call is a node, and what is handed to it becomes a cable.
    The knobs are there under their own names, and `v.x` is another way out of the node v. */
const NODE = Symbol("node");
export function drawing(name, params, draw) {
  const nodes = {}, cables = [], count = {};
  const wire = (id, out) => new Proxy({}, { get: (_t, k) => (k === NODE ? id + (out ? "." + out : "") : typeof k === "string" ? wire(id, k) : undefined) });
  const add = (type) => (values = {}) => {
    const id = type + (count[type] = (count[type] ?? 0) + 1), own = {};
    for (const [k, v] of Object.entries(values)) if (v?.[NODE]) cables.push(`${v[NODE]} > ${id}.${k}`); else own[k] = v;
    nodes[id] = [type, own];
    return wire(id);
  };
  const math = (op) => (a, b) => add("math")({ op, a, b }), curve = (op) => (a, times = 1) => add("shape")({ op, a, times });
  const more = { plus: math("add"), less: math("subtract"), by: math("multiply"), over: math("divide"), most: math("largest"), least: math("smallest"), power: math("power"), rest: math("remainder"), sin: curve("sine"), cos: curve("cosine"), abs: curve("absolute"), part: curve("fraction"), whole: curve("round down"), flip: curve("invert"),
    mixed: (a, b, t) => add("mix")({ a, b, t }), soft: (a, from, to) => add("smooth")({ a, from, to }), xy: (x, y) => add("combine")({ x, y }), light: (colour, by) => add("lit")({ in: colour?.[NODE] ? colour : add("colour")({ value: colour }), by }), sum: (...list) => list.reduce((a, b) => add("layer")({ way: "add", a, b })), over2: (a, b, amount = 1) => add("layer")({ way: "over", a, b, amount }), strip: (t, ...stops) => add("gradient")({ t, stops }) };
  const q = new Proxy({}, { get: (_t, k) => more[k] ?? (params.some((p) => p.key === k) ? wire(k) : add(k)) });
  cables.push(draw(q)[NODE] + " > output.in");
  return shader(sketch(name, params, nodes, cables));
}
/** A world: a camera, the air, things as [id, kind, name, values, chain], and knobs as [label, thing, value, from, to]. */
export function world(name, camera, air, things, knobs = [], more = {}) {
  let w = { ...worlds.empty(), name, ...more, things: [worlds.fresh(worlds.CAMERA, camera, undefined, worlds.CAMERA), worlds.fresh(worlds.AIR, air, undefined, worlds.AIR), ...things.map(([id, type, title, values]) => worlds.fresh(type, values, title, id))] };
  for (const [id, , , , chain] of things) for (const [type, values] of chain ?? []) {
    w = worlds.modded(w, id, type);
    const t = worlds.find(w, id), mod = t.chain.at(-1).id;
    for (const [k, v] of Object.entries(values)) { if (!(mod + "_" + k in t.values)) throw Error(`${name}: ${type} has no ${k}`); t.values[mod + "_" + k] = v; }
  }
  for (const [label, thing, key, min, max] of knobs) {
    const same = w.params.find((p) => p.label === label);
    w = worlds.bound(w, thing, key, same?.key);
    if (same) continue;
    const p = w.params.at(-1), k = label.toLowerCase().replace(/[^a-z]/g, "");
    w = { ...w, params: [...w.params.slice(0, -1), { ...p, key: k, label, min: min ?? p.min, max: max ?? p.max }], things: w.things.map((t) => (t.id === thing ? { ...t, bound: { ...t.bound, [key]: k } } : t)) };
  }
  const out = plain(worlds.cleanedWorld(w)), wrong = [];
  for (const t of w.things) {
    const q = worlds.find(out, t.id);
    if (!q) { wrong.push(t.id + " is lost"); continue; }
    for (const [k, v] of Object.entries(t.values)) if (JSON.stringify(q.values[k]) !== JSON.stringify(v)) wrong.push(`${t.id}.${k}: ${JSON.stringify(v)} becomes ${JSON.stringify(q.values[k])}`);
    if (Object.keys(t.bound).length !== Object.keys(q.bound).length) wrong.push(t.id + " loses a knob");
  }
  if (w.director) for (const [i, p] of w.director.parts.entries()) for (const l of p?.lanes ?? []) if (out.director?.parts[i]?.lanes.find((o) => o.thing === l.thing && o.key === l.key)?.keys.length !== l.keys.length) wrong.push(`part ${i}: ${l.thing}.${l.key} is lost`);
  if (wrong.length) throw Error(name + ":\n  " + wrong.join("\n  "));
  return out;
}
/** What happens when, section by section: lanes as [thing, value, [when, what, how], …]. */
export const directed = (...list) => ({ parts: list.map((p) => p && ({ loop: p.loop ?? 0, lanes: p.lanes.map(([thing, key, ...keys]) => ({ thing, key, keys: keys.map(([at, v, ease = "soft"]) => ({ at, v, ease })) })) })) });
/** A shader as it is read. A cable or a value that does not fit is a mistake. */
export function shader(l) {
  const out = plain(lab.cleanedLab(plain(l))), w = lab.written(out);
  if (out.cables.length !== l.cables.length || out.nodes.length !== l.nodes.length) throw Error(l.name + " loses something when it is read");
  if (w.wrong) throw Error(`${l.name}: ${w.wrong.text}`);
  return out;
}

// --- whole pieces ------------------------------------------------------------------------------
/** A panel: rows of [kind, x, y, w, h, the rest]. */
export function surface(list, more = {}) {
  let s = panel.blank();
  for (const [type, x, y, w, h, rest = {}] of list) {
    s = panel.added(s, type, { x, y, w, h, ...rest }).surface;
    const c = s.controls.at(-1);
    c.id = "c" + s.controls.length;
    if (c.x !== x || c.y !== y || c.w !== w || c.h !== h) throw Error(`${type} "${rest.label ?? ""}" does not fit on the panel`);
    const hit = s.controls.slice(0, -1).find((o) => panel.overlaps(o, c));
    if (hit) throw Error(`${type} "${rest.label ?? ""}" lies on ${hit.type} "${hit.label}"`);
  }
  return { ...s, locked: true, ...more };
}
export function piece(name, bpm, p, finish) {
  const made = projects.patched(name, bpm, p, finish);
  // As it is read from a file, so that what is packed is what comes out.
  const out = plain(projects.imported(plain(made)));
  out.id = made.id;
  for (const [a, b] of [[made, out], ...made.scenes.map((s, i) => [s, out.scenes[i]])]) { const wrong = changed(plain(a.patch), b.patch); if (wrong.length) throw Error(`${name}:\n  ${wrong.join("\n  ")}`); }
  return out;
}
export { plain };
