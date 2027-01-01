// Instruments to carry about: some modules in a case of their own, with a few
// knobs, a small screen and keys. In a patch it is an ordinary group of modules.
// On the shelf it is plain data that any patch can take a copy of.
import { soundsOf } from "../dub/dub";
import {
  MIXER, blank, box, channel, cleaned, clone, connected, copy, find, grouped, held, inputs, kindOf, knob, modes, outside, pieces, place, placed, roots, title, uid,
  type Group, type Knob, type Node, type Patch, type Values,
} from "../patch/graph";
import { playable } from "../patch/hand";
import { moduleOf, shown, type Param } from "../patch/modules";
import { normalize, paceOf } from "../patch/expansion";
import { byHand } from "../patch/lab/shader";
import { open } from "../panel/reach";
import { dest, type Control, type Surface } from "../panel/panel";
import { bodies, critters, type Look } from "./look";

export { bodies, critters, type Look };
export const KNOBS = 6,
  MOST = 200,
  /** Modules in one of them, at the most. */
  LARGE = 60;
/** One on the shelf, or in a file. The patch in it holds nothing but the instrument. */
export type Portable = { id: string; name: string; patch: Patch; /** How loud it was in the mixer. */ level: number; /** The same for each way out, where there is more than one. */ levels?: Record<string, number> };
export const groupOf = (p: Patch) => p.groups![0];

// --- what one of them is ------------------------------------------------------
/** Everything in it that can be played by hand. */
export const players = (p: Patch, g: Group): Node[] => playable(p).filter((n) => g.members.includes(n.id));
/** The one that the keys play. */
export const voiceOf = (p: Patch, g: Group): Node | undefined => {
  const all = players(p, g);
  return all.find((n) => n.id === g.plays) ?? all[0];
};
/** The modules here that take in a sound from outside and send it on: what makes a pedal of it. */
export const treats = (p: Patch, ids: string[]): Node[] =>
  p.nodes.filter((n) => {
    const m = moduleOf(n);
    return ids.includes(n.id) && !n.off && ["same", "sound"].includes(m.out) && m.inputs.some((i) => i.port === "in" && i.kinds.includes("sound") && !i.only) && !inputs(p, n.id, "in").some((c) => ids.includes(c.from));
  });
/** Whether these modules can be put in a case: something in it sounds, or does something to a sound. */
export const carries = (p: Patch, ids: string[]) => ids.length > 0 && ids.length <= LARGE && (playable(p).some((n) => ids.includes(n.id)) || treats(p, ids).length > 0);
/** One that makes no sound of its own, and is there for the sound of others. */
export const pedal = (p: Patch, g: Group) => !players(p, g).length && treats(p, g.members).length > 0;
/** The modules where its sound comes out, whatever they have been given so far. */
export const exits = (p: Patch, g: Group): string[] => outside(p, g).outs.filter((id) => ["sound", "any"].includes(kindOf(p, id)) && ["sound", "same"].includes(moduleOf(find(p, id)!).out));
/** The module whose steps are on the case: a drum machine itself, or Steps that lead to the instrument. */
export function stepsOf(p: Patch, g: Group, v = voiceOf(p, g)): Node | undefined {
  if (!v) return;
  if (v.type === "drums") return v;
  const seen = new Set<string>();
  const back = (id: string): Node | undefined => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const c of inputs(p, id, "in")) {
      const n = g.members.includes(c.from) ? find(p, c.from) : undefined;
      if (n?.type === "steps") return n;
      const more = n && back(n.id);
      if (more) return more;
    }
  };
  return back(v.id);
}
/** Whether it can be given steps of its own: nothing else feeds it notes. */
export function hollow(p: Patch, g: Group): boolean {
  const v = voiceOf(p, g);
  return !!v && v.type !== "drums" && moduleOf(v).inputs.some((i) => i.port === "in" && i.kinds.includes("notes")) && !inputs(p, v.id, "in").length;
}
export function withSteps(p: Patch, g: Group): Patch {
  const v = voiceOf(p, g);
  if (!v || !hollow(p, g)) return p;
  const n: Node = { id: uid(), type: "steps", x: v.x - 388, y: v.y, values: { ...copy(moduleOf({ type: "steps", values: {} } as Node).defaults), length: 16, notes: Array(16).fill(null) } };
  const next = connected({ ...p, nodes: [...p.nodes, n] }, { from: n.id, to: v.id, port: "in" });
  return next ? { ...next, groups: next.groups!.map((k) => (k.id === g.id ? { ...k, members: [...k.members, n.id] } : k)) } : p;
}

// --- its knobs ----------------------------------------------------------------
export type Dial = Knob & { param: Param; n: Node; label: string };
export function dialsOf(p: Patch, g: Group): Dial[] {
  const list = g.knobs.flatMap((k) => {
    const param = knob(p, k),
      n = find(p, k.node);
    return param && n ? [{ ...k, param, n, label: param.label }] : [];
  });
  return list.slice(0, KNOBS).map((d) => (list.filter((o) => o.label === d.label).length > 1 && d.n.type !== "macro" ? { ...d, label: title(d.n) + " " + d.label } : d));
}
/** What an address on the case leads to. Nothing, when the module or its knob is gone. */
export function dialAt(p: Patch, g: Group, to: string): Dial | undefined {
  const [kind, node, key] = to.split("/"),
    n = kind === "node" && g.members.includes(node) ? find(p, node) : undefined,
    param = n && knob(p, { node, key });
  return n && param ? { node, key, param, n, label: param.label } : undefined;
}
/** Every knob in the case that can be connected to something. */
export const dialsIn = (p: Patch, g: Group): Dial[] =>
  g.members.flatMap((id) => {
    const n = find(p, id);
    return (n ? (n.type === "macro" ? ["value"] : moduleOf(n).params.map((a) => a.key)) : []).flatMap((key) => dialAt(p, g, `node/${id}/${key}`) ?? []);
  });
/** Where a knob stands, 0 to 1. One that chooses between things has a place for each. */
export const turnedTo = (d: Dial, v = d.n.values[d.key]): number => (d.param.options ? Math.max(0, d.param.options.indexOf(v)) / Math.max(1, d.param.options.length - 1) : place(d.param, v));
export function valueOf(d: Dial, u: number): any {
  const a = d.param,
    t = Math.max(0, Math.min(1, u));
  if (a.options) return a.options[Math.round(t * (a.options.length - 1))];
  const v = placed(a, t);
  return +Math.max(a.min!, Math.min(a.max!, a.log ? v : a.min! + Math.round((v - a.min!) / a.step!) * a.step!)).toFixed(4);
}
export const says = (d: Dial, v = d.n.values[d.key]) => shown(d.param, v);

// --- steps --------------------------------------------------------------------
export type Lamp = { on: boolean; force: number; held?: boolean };
/** What the sixteen lamps show. A longer row goes on for more pages than are shown. */
export function lamps(s: Node, row = 0): Lamp[] {
  if (s.type === "drums") return (s.values.rows[row] as number[]).map((f) => ({ on: f > 0, force: f }));
  const v = normalize("steps", s.values);
  return Array.from({ length: Math.min(16, v.length) }, (_, i) => ({ on: v.notes[i] !== null, force: v.force[i], held: !!v.holds[i] }));
}
/** The step a note lands on in the scale, inside what Steps can hold. */
export function degreeOf(p: Patch, voice: Node, note: number): number {
  const scale = modes[p.key.mode] ?? modes.minor,
    base = 12 * ((typeof voice.values.octave === "number" ? voice.values.octave : 3) + 1) + roots.indexOf(p.key.root),
    away = note - base,
    octave = Math.floor(away / 12),
    in12 = away - octave * 12;
  let near = 0;
  scale.forEach((s, i) => Math.abs(s - in12) < Math.abs(scale[near] - in12) && (near = i));
  let d = octave * scale.length + near;
  while (d < 0) d += scale.length;
  while (d > 12) d -= scale.length;
  return d;
}
export function written(s: Node, i: number, to: number | null, force = 1, row = 0): Values {
  if (s.type === "drums") return { rows: s.values.rows.map((r: number[], k: number) => (k === row ? r.map((f, j) => (j === i ? (to === null ? 0 : force) : f)) : r)) };
  const v = normalize("steps", s.values),
    put = (list: any[], x: any) => list.map((o, k) => (k === i ? x : o));
  return { notes: put(v.notes, to), holds: put(v.holds, 0), force: put(v.force, force), poly: put(v.poly, 0) };
}
/** Which step sounds at this time in cycles. */
export const stepAt = (s: Node, cycle: number): number => {
  if (cycle < 0) return -1;
  const pace = paceOf(s.type, s.values);
  if (s.type === "drums") return Math.floor(cycle * pace) % 16;
  return Math.floor(cycle * pace + 1e-5) % s.values.length;
};

// --- in and out of a patch ------------------------------------------------------
const dressed = (name: string, look?: Look): Look => look ?? { body: Object.keys(bodies)[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % Object.keys(bodies).length], critter: Object.keys(critters)[[...name].reduce((a, c) => a + c.charCodeAt(0) * 3, 0) % Object.keys(critters).length] };
/** Put modules in a case, or an instrument that is there already. */
export function encased(p: Patch, ids: string[], name: string): { patch: Patch; id: string } | undefined {
  if (!carries(p, ids)) return;
  const there = p.groups?.find((g) => g.members.length === ids.length && g.members.every((id) => ids.includes(id))),
    next = there ? p : grouped(p, ids, name),
    g = there ?? next.groups!.at(-1)!;
  return { patch: { ...next, groups: next.groups!.map((k) => (k.id === g.id ? { ...k, open: false, look: dressed(k.name, k.look) } : k)) }, id: g.id };
}
/** A copy of it with nothing else around it. */
export function packed(p: Patch, id: string): Portable | undefined {
  const g = p.groups?.find((k) => k.id === id);
  if (!g) return;
  const nodes = p.nodes.filter((n) => g.members.includes(n.id)),
    { from, ...own } = g,
    outs = outside(p, g).outs.filter((n) => p.cables.some((c) => c.from === n && c.to === MIXER)),
    out = outs[0];
  return {
    id: from ?? uid(),
    name: g.name,
    level: out ? channel(p, out).level : 0.8,
    ...(outs.length > 1 ? { levels: Object.fromEntries(outs.map((n) => [n, channel(p, n).level])) } : {}),
    patch: copy({ ...blank(), key: p.key, nodes: [...blank().nodes, ...nodes], cables: p.cables.filter((c) => g.members.includes(c.from) && g.members.includes(c.to)), groups: [{ ...own, open: false }] }),
  };
}
/** Set it down in a patch, below what is there, and on in the mixer. It takes the key of the patch. */
export function unpacked(p: Patch, it: Portable, at?: { x: number; y: number }): { patch: Patch; id: string; ids: string[] } {
  const g = groupOf(it.patch),
    all = pieces(p).filter((k) => !k.ids.includes(MIXER)),
    area = all.length ? box(all) : { x: 0, y: 0, h: -60 },
    to = at ?? { x: area.x, y: area.y + area.h + 60 },
    own = it.patch.nodes.filter((n) => n.id !== MIXER),
    made = clone(own, it.patch.cables, to.x - g.x, to.y - g.y, [g]),
    mine = { ...made.groups[0], from: it.id, name: it.name };
  let next: Patch = { ...p, nodes: [...p.nodes, ...made.nodes], cables: [...p.cables, ...made.cables], groups: [...(p.groups ?? []), mine] };
  for (const id of exits(next, mine)) {
    // What makes notes and not sound has nothing to do in the mixer.
    if (kindOf(next, id) !== "sound" && !pedal(next, mine)) continue;
    const level = it.levels?.[own[made.nodes.findIndex((n) => n.id === id)]?.id] ?? it.level;
    next = connected(next, { from: id, to: MIXER, port: "in" }) ?? next;
    next = { ...next, channels: { ...next.channels, [id]: { ...channel(next, id), level } } };
  }
  return { patch: next, id: mine.id, ids: mine.members };
}
/** What somebody ought to know before it is let in or sent out. */
export const handwritten = (it: Portable): Node[] => [
  ...it.patch.nodes.filter((n) => n.type === "code" && String(n.values.code ?? "").trim()),
  // An animation written by hand runs on the graphics card, and is shown in the same way.
  ...it.patch.nodes.filter((n) => n.type === "vShader" && byHand(n.values.lab)).map((n) => ({ ...n, values: { code: n.values.lab.code ?? n.values.lab.nodes.map((k: any) => k.values.code ?? "").filter(Boolean).join("\n\n") } })),
];
/** Somebody has read the code in it and said yes. */
export const allowed = (it: Portable): Portable => ({ ...it, patch: { ...it.patch, nodes: it.patch.nodes.map((n) => (n.type === "vShader" && n.values.lab.guest ? { ...n, values: { ...n.values, lab: { ...n.values.lab, guest: undefined } } } : n)) } });
export const lacking = (it: Portable) => [...new Set(it.patch.nodes.flatMap((n) => (n.type === "own" || n.type === "chop" ? [n.values.sound] : n.type === "vPhoto" ? [n.values.image] : n.type === "tone" ? [n.values.voice?.a?.rec?.sound, n.values.voice?.b?.rec?.sound] : n.type === "dub" ? soundsOf(n.values.dub) : n.type === "pads" ? n.values.kit.pads.map((p: { sound: string }) => p.sound).filter((k: string) => /^own_/.test(k)) : n.type === "drums" ? [0, 1, 2, 3, 4].map((i) => n.values["sample" + i]).filter((k) => /^own_/.test(k)) : [])).filter(Boolean))] as string[];

// --- from a file ----------------------------------------------------------------
export function cleanedPortable(raw: any): Portable | undefined {
  const patch = cleaned(raw?.patch);
  if (!patch?.groups?.length) return;
  const g = patch.groups[0],
    nodes = patch.nodes.filter((n) => n.id === MIXER || g.members.includes(n.id));
  const p: Patch = { ...blank(), key: patch.key, nodes, cables: patch.cables.filter((c) => g.members.includes(c.from) && g.members.includes(c.to)), groups: [{ ...g, open: false, look: dressed(g.name, g.look) }] };
  if (!carries(p, g.members)) return;
  const id = typeof raw.id === "string" && /^[\w-]{1,24}$/.test(raw.id) ? raw.id : uid(),
    level = (v: any) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1.2, v)) : 0.8),
    levels = Object.entries(raw.levels && typeof raw.levels === "object" ? raw.levels : {}).filter(([n]) => g.members.includes(n));
  return { id, name: g.name, patch: p, level: level(raw.level), ...(levels.length ? { levels: Object.fromEntries(levels.map(([n, v]) => [n, level(v)])) } : {}) };
}
export const FILE = "phase-portable";
export const toFile = (it: Portable) => JSON.stringify({ kind: FILE, version: 1, ...it }, null, 1);
export function fromFile(text: string): Portable {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {}
  const it = raw?.kind === FILE && raw.version === 1 ? cleanedPortable(raw) : undefined;
  if (!it) throw Error("This is not a portable from Phase");
  // A shader written by hand waits until somebody has said yes to it.
  held(it.patch);
  return it;
}

// --- on a panel -------------------------------------------------------------------
/** What the control on a panel reaches: the knobs a hand can move while it plays. */
export const reaches = (p: Patch, g: Group) => {
  const own = g.look?.case,
    dials = own ? [...new Set(own.parts.flatMap((k) => k.dests.map((d) => d.to)))].flatMap((to) => dialAt(p, g, to) ?? []) : dialsOf(p, g);
  return dials.filter((d) => d.n.type === "macro" || open(d.n.type, moduleOf(d.n).out === "image", d.param)).map((d) => dest(`node/${d.node}/${d.key}`, "y", { smooth: 0 }));
};
/** The controls that are portables, brought in line with what the patch has made of them. */
export function followed(s: Surface, p: Patch): Surface | undefined {
  let changed = false;
  const controls = s.controls.map((c): Control => {
    const g = c.type === "portable" ? p.groups?.find((k) => k.id === c.of) : undefined;
    if (!g || !c.play) return c;
    const dests = reaches(p, g),
      node = voiceOf(p, g)?.id ?? "";
    if (node === c.play.node && dests.map((d) => d.to).join() === c.dests.map((d) => d.to).join()) return c;
    changed = true;
    return { ...c, dests, play: { ...c.play, node } };
  });
  return changed ? { ...s, controls } : undefined;
}
