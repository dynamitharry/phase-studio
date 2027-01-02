// From patch to Strudel. One statement per mixer channel, a constant for each
// macro and for anything that is used in more than one place.
import {
  MIXER,
  apart,
  modes,
  channel,
  find,
  heard,
  inputs,
  place,
  placed,
  title,
  turnsOf,
  reaches,
  type Node,
  type Patch, branched, exitKind, exitsOf
} from "./graph";
import { heardOnly } from "../desk/desk";
import { quoted } from "../motionlab/quoted";
import { kindOut, outAt, waysIn } from "../motionlab/module";
import { named as numbered } from "../motionlab/maths";
import type { Machine } from "../motionlab/machine";
import { arranged, begins, endOf, laneOf, moves, patchOf, whole as wholeOf, type Arrange, type Clip, type Curve } from "../song/model";
import { arpContext } from "./arp";
import { shares } from "./phrases";
import { merged } from "./expansion";
import type { Live } from "./world/play";
import { drumRows, moduleOf, modules, num, type As, type Line, type Param, type Sweep, type Writer } from "./modules";

export type Compiled = {
  code: string;
  /** Each module's own pattern as code, for showing what really passes it. */
  probes: Record<string, string>;
  /** Track label for each module that feeds the mixer. */
  labels: Record<string, string>;
  macros: Record<string, string>;
  /** The constants of values that are played by hand, by "module/value". */
  open: Record<string, string>;
  /** What the mixer does to each channel, as code. */
  tails: Record<string, string>;
  heard: Set<string>;
  /** The channels that something in a world plays, each as code that can ask what it does. */
  lives: Live[];
  /** Every channel there is, also those of the other patches in a song. */
  tracks: { source?: string; channel: string; label: string }[];
};
const reserved = new Set(
  "phaseMotion n s x note sound stack silence slider sine cosine saw isaw tri square perlin rand irand signal cat seq velocity pan gain m mini if in do let var new for case class const break catch default delete else enum export extends false finally function import instanceof null return super switch this throw true try typeof void while with yield await async static setcpm setcps all each eval arguments hush samples arrange pure run".split(" "),
);
function words(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[A-Za-z0-9]+/g) ?? [];
}
// Always a small first letter: Strudel takes a track name with a capital S as
// a wish to hear that track alone.
function naming() {
  const used = new Set<string>();
  return (text: string) => {
    let name = words(text)
      .map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w[0].toLowerCase() + w.slice(1)))
      .join("");
    if (!name || /^\d/.test(name)) name = "voice" + name;
    if (reserved.has(name)) name += "Part";
    let unique = name;
    for (let i = 2; used.has(unique); i++) unique = name + i;
    used.add(unique);
    return unique;
  };
}
const indent = (text: string) => text.replaceAll("\n", "\n  ");
export function print(line: Line) {
  const tail = line.calls.map((c) => "\n  " + indent(c)).join("");
  return line.head + tail;
}

/** A value that follows the sections: the two ends of each, as code. */
function ends(p: Patch, n: Node, a: Param, { to = (v) => v }: As = {}) {
  const at = (off: number) => {
    const v = to(placed(a, place(a, n.values[a.key]) + off));
    return num(Math.abs(v) >= 100 ? Math.round(v) : v);
  };
  return turnsOf(p, n, a.key)?.map((t) => t.map(at));
}
const still = (list: string[][]) => list.every((e) => e.every((v) => v === list[0][0]));
function form(p: Patch, list: string[][], log?: boolean) {
  const long = p.sections.map((s) => s.length);
  if (list.every(([a, b]) => a === b)) return `"<${list.map(([a], i) => a + (long[i] > 1 ? "@" + long[i] : "")).join(" ")}>"`;
  return `arrange(${list
    .map(([a, b], i) => `[${long[i]}, ${a === b ? `"${a}"` : `saw.${log ? "rangex" : "range"}(${a}, ${b})${long[i] > 1 ? `.slow(${long[i]})` : ""}`}]`)
    .join(", ")})`;
}

/** The module that makes the sound, for naming a channel after it. */
export function origin(p: Patch, id: string): Node {
  const n = find(p, id)!;
  if (n.name || modules[n.type].group === "Instruments") return n;
  const first = inputs(p, id, "in")[0];
  return first ? origin(p, first.from) : n;
}

/** Small functions that an arrangement needs. They are ordinary Strudel, and stand first in the code. */
const helpers = {
  during: `(...spans) => (t) => spans.some(([from, to]) => t >= from - 1e-6 && t < to - 1e-6)`,
  ramp: `(...points) => signal((t) => {
  const i = points.findLastIndex((p) => p[0] <= t + 1e-9), a = points[Math.max(0, i)], b = points[i + 1];
  if (i < 0 || !b || a[2] === 'step') return a[1];
  const k = (t - a[0]) / (b[0] - a[0]);
  return a[1] + (b[1] - a[1]) * (a[2] === 'soft' ? k * k * (3 - 2 * k) : k);
})`,
  fade: `(start, full, falling, end) => signal((t) => {
  const part = (k) => Math.sin(Math.max(0, Math.min(1, k)) * Math.PI / 2);
  return (full > start ? part((t - start) / (full - start)) : 1) * (end > falling ? part((end - t) / (end - falling)) : 1);
})`,
  // A note that goes over the edge ends there, also when it is a recording.
  endAt: `(end) => (hap) => !hap.whole || hap.whole.end <= end ? hap
  : hap.withSpan((s) => new TimeSpan(s.begin, s.end.min(end))).withValue((v) => ({ ...v, clip: v.clip ?? 1, release: Math.min(v.release ?? 0.02, 0.02) }))`,
};
type Context = { constant: (text: string) => string; label: (text: string) => string; statements: string[]; first: string[]; helper: (name: keyof typeof helpers) => string; orbit: number; played?: string[] };
function context(played?: string[]): Context {
  const constant = naming(),
    names: Partial<Record<keyof typeof helpers, string>> = {},
    first: string[] = [];
  return {
    constant, label: naming(), statements: [], first, orbit: 0, played,
    helper: (name) => (names[name] ??= (() => {
      const own = constant(name);
      first.push(`const ${own} = ${helpers[name]}`);
      return own;
    })()),
  };
}
/** What is different in one clip: values, and curves in the time of the pattern. */
type Alter = { over: Record<string, any>; bend: Record<string, string> };
/** The groups that a channel belongs to. */
export const groupsOf = (p: Patch, id: string) => (p.groups ?? []).filter((g) => g.members.includes(id) || g.members.includes(origin(p, id).id));
const exact = (v: number) => String(+v.toPrecision(15));
const chain = (base: string, calls: string[]) => base + calls.map((c) => "\n  " + c).join("");
/** A clip as code: which part of a pattern, how fast, when, and how it differs. `level` and `pan` are its own curves. */
function clipped(base: string, c: Clip, ctx: Context): string {
  const calls: string[] = [],
    shift = c.start - begins(c) / c.rate,
    end = endOf(c);
  if (Math.abs(c.rate - 1) > 1e-9) calls.push(c.rate > 1 ? `.fast(${exact(c.rate)})` : `.slow(${exact(1 / c.rate)})`);
  if (Math.abs(shift) > 1e-9) calls.push(shift > 0 ? `.late(${exact(shift)})` : `.early(${exact(-shift)})`);
  calls.push(`.filterWhen(${ctx.helper("during")}([${exact(c.start)}, ${exact(end)}]))`);
  if (c.up) calls.push(`.add(note(${num(c.up)}))`);
  if (c.gain !== undefined && c.gain !== 1) calls.push(`.mul(postgain(${num(c.gain)}))`);
  if (c.in || c.out) calls.push(`.mul(postgain(${ctx.helper("fade")}(${[c.start, c.start + (c.in ?? 0), end - (c.out ?? 0), end].map(exact).join(", ")})))`);
  if (c.pan !== undefined) calls.push(`.pan(${num(c.pan)})`);
  for (const k of c.curves ?? []) if (moves(k) && (k.to === "level" || k.to === "pan")) calls.push(moving(k, ctx, (t) => t + c.start));
  if (c.cut) calls.push(`.withHap(${ctx.helper("endAt")}(${exact(end)}))`);
  return chain(base, calls);
}
const ramp = (c: Curve, ctx: Context, to: (t: number) => number) => `${ctx.helper("ramp")}(${c.points.map((k) => `[${exact(+to(k.at).toFixed(9))}, ${num(k.v)}${k.ease && k.ease !== "line" ? `, '${k.ease}'` : ""}]`).join(", ")})`;
const moving = (c: Curve, ctx: Context, to: (t: number) => number) => (c.to.startsWith("level") ? `.mul(postgain(${ramp(c, ctx, to)}))` : `.pan(${ramp(c, ctx, to)})`);
const together = (list: string[]) => (!list.length ? "silence" : list.length === 1 ? list[0] : `stack(\n  ${list.map(indent).join(",\n  ")}\n)`);
/** An arrangement with an end stops there, or begins again. */
const ended = (a: Arrange | undefined, ctx: Context): string[] => (!a || wholeOf(a) === Infinity ? [] : a.end === "repeat" ? [`.ribbon(0, ${wholeOf(a)})`] : [`.filterWhen(${ctx.helper("during")}([0, ${wholeOf(a)}]))`]);

/** A name in a comment stays in it. JavaScript knows four ways to end a line. */
const flat = (name: string) => name.replace(/[\r\n\u2028\u2029]+/g, " ");
export function compile(p: Patch, heading = ""): Compiled {
  const top = heading && "// " + flat(heading),
    song = p.song && !p.song.off ? p.song : undefined,
    ctx = context(p.played);
  const finished = (tracks: string[], plan: string) =>
    [
      [top, plan].filter(Boolean).join("\n"),
      ctx.statements.filter((s) => s.includes("= slider(")).join("\n"),
      ...ctx.first,
      ...ctx.statements.filter((s) => !s.includes("= slider(")),
      ...(tracks.length ? tracks : ["silence"]),
    ]
      .filter(Boolean)
      .join("\n\n");
  if (!song) {
    const { tracks, all, ...made } = written(p, ctx);
    return { ...made, tracks: all, code: finished(tracks, p.sections.length > 1 ? "// " + p.sections.map((s) => `${flat(s.name)} ${s.length}`).join(" · ") + " bars" : "") };
  }
  const tracks: string[] = [],
    all: Compiled["tracks"] = [];
  let made: Omit<Compiled, "code" | "tracks"> | undefined;
  for (const s of song.sources) {
    const patch = patchOf(p, s.id);
    if (!patch) continue;
    const { tracks: list, all: mine, ...rest } = written({ ...patch, played: p.played }, ctx, { song, source: s.id, prefix: s.prefix });
    if (list.length) tracks.push(`// ${flat(s.name)}\n` + list.join("\n\n"));
    all.push(...mine);
    if (s.id === song.open) made = rest;
  }
  const plan = song.lanes.flatMap((l) => (l.mode === "clips" ? l.clips.map((c) => ({ at: c.start, text: `${flat(song.sources.find((s) => s.id === l.of)?.name ?? "")} ${num(c.start + 1)}–${num(endOf(c))}` })) : [])).sort((a, b) => a.at - b.at).slice(0, 40);
  return { ...made!, tracks: all, code: finished(tracks, plan.length ? "// " + plan.map((k) => k.text).join(" · ") : "") };
}
/** One patch. In a song it plays wherever the song has it. */
function written(p: Patch, ctx: Context, at?: { song: Arrange; source: string; prefix?: string }) {
  p = heardOnly(p);
  const { constant, label, statements } = ctx;
  const macros: Record<string, string> = {},
    labels: Record<string, string> = {},
    probes: Record<string, string> = {},
    open: Record<string, string> = {},
    tails: Record<string, string> = {};
  const shared = new Map<string, { name: string; line: Line }>();
  let alter: Alter | undefined,
    touched = new Set<string>();
  /** A module as it is in the clip that is being written. */
  const node = (id: string): Node => {
    const n = find(p, id)!;
    if (!alter) return n;
    const mine = Object.entries(alter.over).filter(([k]) => k.startsWith(id + "/"));
    return mine.length ? { ...n, values: { ...n.values, ...Object.fromEntries(mine.map(([k, v]) => [k.slice(id.length + 1), v])) } } : n;
  };
  for (const n of p.nodes)
    if (n.type === "macro") {
      macros[n.id] = constant(title(n));
      statements.push(`const ${macros[n.id]} = slider(${num(n.values.value)})`);
    } else if (n.type === "motion" && !n.off && p.cables.some((c) => c.from === n.id && !["image", "none"].includes(modules[find(p, c.to)!.type].out))) {
      macros[n.id] = constant(title(n));
      statements.push(`const ${macros[n.id]} = slider(0.5)`);
    }
  const engines = new Map<string, string>();
  /** A machine: what is drawn in it, what goes into it, and how its knobs stand. */
  const machine = (id: string, probe: boolean): string => {
    const own = !!alter && touched.has(id),
      name = !probe && !own ? engines.get(id) : undefined;
    if (name) return name;
    const n = node(id), m: Machine = n.values.machine,
      words = (probe: boolean) => {
        const { value } = reading(n, probe),
          ins = waysIn(m).flatMap((k) => { const list = inputs(p, id, k.id).map((c) => carried(n, c, probe)).filter((a) => !!a); return list.length ? [`'${k.id}': ${together(list.map(print))}`] : []; }),
          sets = moduleOf(n).params.map((a) => [a.key, value(a.key)]),
          levels = m.parts.filter((k) => k.kind === "signal" && k.o.way === "level").map((k) => k.id);
        return {
          in: [...ins, ...sets.filter(([k]) => levels.includes(k)).map(([k, v]) => `'${k}': ${v}`)].join(", "),
          set: sets.filter(([k]) => !levels.includes(k)).map(([k, v]) => `'${k}': ${v}`).join(", "),
        };
      };
    // The same numbers in what is heard and in what is looked at, so that both mean the same run.
    const seen = words(true), mine = probe ? seen : words(false),
      extra = [/phaseWho\(/.test(mine.in + mine.set) || inputs(p, id, "people").length ? "live: true" : "", mine.in && `in: { ${mine.in} }`, mine.set && `set: { ${mine.set} }`, `key: ['${p.key.root}', '${p.key.mode}']`, m.again === -1 ? `sections: [${p.sections.map((s) => s.length).join(", ")}]` : "", `ways: '${numbered(JSON.stringify([seen, p.key, m.again === -1 ? p.sections.map((s) => s.length) : 0])).toString(36)}'`].filter(Boolean).join(", "),
      code = `phaseMotion('${id}', ${quoted(m)}, { ${extra} }${probe ? ", true" : ""})`;
    if (probe || own) return code;
    const made = constant(title(n));
    statements.push(`// ${flat(title(n))} is built in Motion Lab. It moves in Phase only.\nconst ${made} = ${code}`);
    engines.set(id, made);
    return made;
  };
  /** What comes out of a machine on one cable. */
  const emitted = (id: string, rows: string[] | undefined, probe: boolean): Line | undefined => {
    const n = node(id);
    if (n.type !== "motionlab") {
      const kind = rows?.[0] && !n.off ? exitKind(n, rows[0]) : undefined, list = rows?.map((r) => `'${r}'`).join(", ");
      if (kind === "rhythm") return { head: `phaseWho('${id}').hits(${list})`, calls: [], kind, force: { of: `phaseWho('${id}').hits(${list})`, code: `phaseWho('${id}').force(${list})` } };
      return kind === "notes" ? { head: `phaseWho('${id}').notes(${list})`, calls: [], kind } : undefined;
    }
    const m: Machine = n.values.machine, first = outAt(m, rows?.[0]);
    if (n.off || !first || first.kind === "level") return;
    const list = (rows?.length ? rows : [first.id]).map((r) => `'${r}'`).join(", "), head = `${machine(id, probe)}.out(${list})`;
    return kindOut(first) === "rhythm" ? { head, calls: [], kind: "rhythm", force: { of: head, code: `${machine(id, probe)}.force(${list})` } } : { head, calls: [], kind: "notes", pitched: true };
  };
  const sweep = (id: string, probe: boolean, rows?: string[]): Sweep | undefined => {
    const n = node(id);
    if (n.off) return;
    if (n.type === "role" || n.type === "gathering" || n.type === "conduct") { const row = rows?.[0]; return row && exitKind(n, row) === "mod" && row !== "all" ? (low, high, log) => `phaseWho('${id}').value('${row}').${log ? "rangex" : "range"}(${num(low)}, ${num(high)})` : undefined; }
    if (n.type === "motionlab") {
      const o = outAt(n.values.machine, rows?.[0]);
      return o?.kind === "level" ? (low, high, log) => `${machine(id, probe)}.level('${o.id}').${log ? "rangex" : "range"}(${num(low)}, ${num(high)})` : undefined;
    }
    const trigger = ["envelope", "velocity", "while"].includes(n.type) ? inputs(p, id, "in")[0] : undefined;
    const l = trigger && (branched(find(p, trigger.from)!.type) ? emitted(trigger.from, trigger.rows, probe) : line(trigger.from, probe, whole(trigger.from)));
    const struck = l && n.type === "velocity" && l.force?.of === l.head && !l.calls.length ? `(${print(l)}).velocity(${l.force.code})` : undefined;
    const make = modules[n.type].sweep!(n.values, struck ?? (l ? print(l) : undefined));
    if (n.type !== "macro" && n.type !== "motion") return make;
    const own = id + "/value",
      other = alter && n.type === "macro" ? (alter.bend[own] ?? (own in alter.over ? `pure(${num(alter.over[own])})` : undefined)) : undefined;
    const source = other ?? (probe || !macros[id] ? `signal(() => phaseMacro('${id}'))` : macros[id]);
    return (...range) => source + make(...range);
  };
  const every = drumRows.map((_, i) => i);
  /** Those that only follow a drum machine follow all of it, also what plays elsewhere. */
  const whole = (id: string) => (find(p, id)!.type === "drums" && apart(p, id).length ? every : undefined);
  const named = (l: Line, name: string): Line => ({ ...l, head: name, calls: [], ...(l.force ? { force: { ...l.force, of: name } } : {}) });
  /** What one cable carries, where a drum machine gives more than one thing. */
  const carried = (n: Node, c: { from: string; port: string; rows?: string[] }, probe: boolean) => {
    const from = find(p, c.from)!;
    if (branched(from.type)) return emitted(c.from, c.rows, probe);
    if (n.type === "pick" || n.type === "trigger") return line(c.from, probe, [drumRows.indexOf(n.values.row)], n.type === "trigger");
    // Some of the drums set something off in a machine, or all of them.
    if (n.type === "motionlab" && from.type === "drums") return line(c.from, probe, c.rows?.length ? c.rows.map((r) => drumRows.indexOf(r)) : [0], true);
    // Logic Lab counts one drum, in the kit or wherever else it plays.
    if (n.type === "rules" && c.port === "heard" && from.type === "drums") return line(c.from, probe, n.values.drum === "every drum" ? every : [drumRows.indexOf(n.values.drum)], n.values.drum !== "every drum");
    // A kick with another sound, or one that plays elsewhere, still pushes the pump.
    if (c.port === "key" && from.type === "drums" && (from.values.sample0 || whole(c.from))) return line(c.from, probe, [0]);
    return line(c.from, probe);
  };
  /** The values of a module as code: a number, or whatever moves it. */
  function reading(n: Node, probe: boolean): Pick<Writer, "patched" | "value"> {
    const { params } = moduleOf(n),
      param = (key: string) => params.find((b) => b.key === key)!;
    /** Turned on a panel: a slider in the code, over the whole range of the value. */
    const hand = (key: string): Sweep | undefined => {
      const a = param(key),
        id = n.id + "/" + key;
      const bend = alter?.bend[id];
      if (bend && a?.mod && !a.options) return (low, high, log) => `${bend}.${log ? "rangex" : "range"}(${num(low)}, ${num(high)})`;
      if (alter && id in alter.over) return;
      if (!ctx.played?.includes(id) || !a?.mod || a.options) return;
      if (!probe && !open[id]) {
        open[id] = constant(title(n) + " " + (a.full ?? a.label));
        statements.push(`const ${open[id]} = slider(${num(place(a, n.values[key]))})`);
      }
      const from = probe ? `signal(() => phaseMacro('${id}'))` : open[id];
      return (low, high, log) => `${from}.${log ? "rangex" : "range"}(${num(low)}, ${num(high)})`;
    };
    const cable = (key: string) => {
      const c = inputs(p, n.id, key)[0];
      const move = c ? sweep(c.from, probe, c.rows) : hand(key);
      if (!move || !c || ((c.depth ?? 1) === 1 && !c.least)) return move;
      const { depth = 1, least = 0 } = c;
      return (lo: number, hi: number, log?: boolean) => {
        const at = (u: number) => (log ? lo * (hi / lo) ** u : lo + (hi - lo) * u);
        return move(least ? at(least) : lo, at(depth), log);
      };
    };
    return {
      patched: (key) => {
        const list = !cable(key) && ends(p, n, param(key));
        return !!cable(key) || (!!list && !still(list));
      },
      value: (key, as = {}) => {
        const a = param(key),
          to = as.to ?? ((v: number) => v),
          log = as.log ?? a.log;
        const moved = cable(key)?.(to(a.min ?? (a.options![0] as number)), to(a.max ?? (a.options!.at(-1) as number)), log);
        if (moved) return moved;
        const list = ends(p, n, a, as);
        return list && !still(list) ? form(p, list, log) : num(to(n.values[key]));
      },
    };
  }
  /** One phrase in some of the sections, and another in the others. */
  function bySection(list: { line?: Line; sections: number[] }[]): Line | undefined {
    const all = list.filter((k): k is { line: Line; sections: number[] } => !!k.line);
    if (!all.length) return;
    const mask = (sections: number[]) => `.mask("<${p.sections.map((s, i) => (sections.includes(i) ? 1 : 0) + (s.length > 1 ? "@" + s.length : "")).join(" ")}>")`,
      out = merged(all.map((k) => ({ ...k.line, calls: [...k.line.calls, mask(k.sections)] })), (a) => indent(print(a))),
      struck = all.every((k) => k.line.force?.of === k.line.head && !k.line.calls.length),
      each = (of: (l: Line) => string) => together(all.map((k) => `(${of(k.line)})${mask(k.sections)}`));
    return struck ? { ...out, force: { of: out.head, code: each((l) => l.force!.code), ...(all.every((k) => k.line.force!.pan) ? { pan: each((l) => l.force!.pan!) } : {}) } } : out;
  }
  // Probes stand alone, so they never lean on constants.
  function line(id: string, probe: boolean, rows?: number[], beat = false): Line | undefined {
    const n = node(id),
      own = !!alter && touched.has(id);
    const known = !probe && !rows && !own && shared.get(id);
    if (known) return named(known.line, known.name);
    const m = modules[n.type];
    const input = (port: string): Line | undefined => {
      const parts = inputs(p, id, port)
        .map((c) => carried(n, c, probe))
        .filter((a) => !!a);
      if (parts.length < 2) return parts[0];
      return merged(parts, (a) => indent(print(a)));
    };
    if (n.off) return n.type === "pick" || n.type === "trigger" ? undefined : input("in");
    const gone = n.type === "drums" && !rows ? apart(p, id) : [];
    const write = (n: Node): Line | undefined => {
      const { patched, value } = reading(n, probe);
      const arp = ["arp", "steps", "chords", "chance", "rules"].includes(n.type) ? arpContext(p, n, modes) : undefined;
      return m.write?.({
        scale: modes[arp?.key.mode ?? p.key.mode],
        arp: arp && { voices: arp.voices, size: modes[arp.key.mode].length },
        id: id.split(".")[0],
        v: n.values,
        key: p.key,
        rows: rows ?? (gone.length ? every.filter((i) => !gone.includes(i)) : undefined),
        beat,
        sections: p.sections.map((s) => s.length),
        live: probe ? id : undefined,
        input,
        patched,
        value,
      });
    };
    const ways = shares(p, n), result = ways ? bySection(ways.map((w) => ({ line: write({ ...n, values: w.values }), sections: w.sections }))) : write(n);
    if (result && !result.parts && !probe && !rows && !own && p.cables.filter((c) => c.from === id && !["pick", "trigger", "listen"].includes(find(p, c.to)!.type) && !["image", "none"].includes(c.to === MIXER ? "" : modules[find(p, c.to)!.type].out)).length > 1) {
      const name = constant(title(n));
      statements.push(`const ${name} = ${print(result)}`);
      shared.set(id, { name, line: result });
      return named(result, name);
    }
    return result;
  }
  const channels = inputs(p, MIXER),
    total = p.sections.length;
  // What is done to everything is written once, and every channel goes through it.
  const masters = p.nodes.filter((n) => n.type === "master" && !n.off && channels.length),
    ruled = (n: Node, probe: boolean) => modules.master.write!({ v: n.values, key: p.key, scale: modes[p.key.mode], input: () => undefined, ...reading(n, probe) })!.calls;
  const all = masters
    .flatMap((n) => {
      const calls = ruled(n, false);
      if (!calls.length) return [];
      const name = constant(title(n));
      statements.push(`const ${name} = (x) => x${calls.map((c) => "\n  " + c).join("")}`);
      return [`.apply(${name})`];
    })
    .join("");
  const solo = channels.some((c) => p.channels[c.from]?.solo);
  const tracks: string[] = [],
    lives: Live[] = [];
  /** The live sources that end up here. */
  const wild = (id: string, seen = new Set<string>()): string[] => {
    const n = find(p, id)!;
    if (seen.has(id)) return [];
    seen.add(id);
    if (n.type === "landings") return n.off || n.values.from === "take" ? [] : [id];
    return inputs(p, id).filter((c) => (!n.off || c.port === "in") && c.port !== "world" && modules[find(p, c.from)!.type].out !== "mod").flatMap((c) => wild(c.from, seen));
  };
  // A pump presses on the whole channel, with hits that make no sound.
  const pressed = (l: Line, orbit: number): Line => l.pumps?.length
    ? { ...l, head: "stack(\n  " + [print(l), ...l.pumps.map((k) => `${k}.duckorbit(${orbit})`)].map(indent).join(",\n  ") + "\n)", calls: [] }
    : l;
  /** The line of a channel with some values changed, or as it is. */
  const altered = (id: string, orbit: number, probe: boolean, over: Record<string, any>, bend: Record<string, string>): string => {
    const from = [...Object.keys(over), ...Object.keys(bend)].map((k) => k.split("/")[0]);
    if (from.length) {
      alter = { over, bend };
      touched = new Set(p.nodes.filter((n) => from.some((k) => k === n.id || (find(p, k) && reaches(p, k, n.id)))).map((n) => n.id));
    }
    try {
      const l = line(id, probe);
      return l ? print(pressed(l, orbit)) : "silence";
    } finally {
      alter = undefined;
    }
  };
  /** What a channel plays before its clips, counted first and then written: a passage that comes back has a name. */
  let count: Map<string, number> | undefined,
    known = new Map<string, string>();
  const core = (body: string) => {
    if (count) count.set(body, (count.get(body) ?? 0) + 1);
    return known.get(body) ?? body;
  };
  /** A channel in the time of the patch: its clips, those of its groups, and what moves. */
  const arrangedLine = (id: string, orbit: number, rest: string, probe: boolean, a: Arrange | undefined, above: Record<string, any>): string => {
    if (!a || !arranged(a)) return chain(core(altered(id, orbit, probe, above, {})), rest ? [rest] : []);
    const l = laneOf(a, id),
      /** Curves beside the song, and answers that Logic Lab was told to give, as the pattern of a clip sees them. */
      beside = (to: (t: number) => number) => ({
        bend: Object.fromEntries(a.curves.filter((c) => moves(c) && find(p, c.to.split("/")[0])).map((c) => [c.to, ramp(c, ctx, to)])),
        told: Object.fromEntries([...new Set(a.cues.filter((c) => c.kind === "state").map((c) => c.node))].map((n) => [n + "/forced", a.cues.filter((c) => c.node === n && c.kind === "state").map((c) => [Math.round(to(c.at)), Math.max(Math.round(to(c.at)) + 1, Math.round(to(c.at + (c.length ?? 1)))), c.state])])),
      }),
      mine = (over: Record<string, any>, bend: Record<string, string>) => {
        // Only what this channel is made of can change it.
        const near = (k: string) => { const n = k.split("/")[0]; return n === id || (!!find(p, n) && reaches(p, n, id)); };
        return altered(id, orbit, probe, Object.fromEntries(Object.entries(over).filter(([k]) => near(k))), Object.fromEntries(Object.entries(bend).filter(([k]) => near(k))));
      };
    let out: string;
    if (l.mode === "always") {
      const { bend, told } = beside((t) => t);
      out = core(mine({ ...told, ...above }, bend));
    } else if (l.mode === "off" || !l.clips.length) return "silence";
    else {
      const bodies = l.clips.map((c) => {
          const to = (t: number) => begins(c) + (t - c.start) * c.rate,
            { bend, told } = beside(to);
          for (const k of Object.keys(c.over ?? {})) delete bend[k];
          for (const k of c.curves ?? []) if (moves(k) && k.to.includes("/")) bend[k.to] = ramp(k, ctx, (t) => to(t + c.start));
          return core(mine({ ...told, ...above, ...c.over }, bend));
        }),
        names = new Map<string, string>();
      // What more than one clip plays is written once.
      if (!probe && !count) for (const body of new Set(bodies)) if (body !== "silence" && bodies.filter((b) => b === body).length > 1 && !/^\w+$/.test(body)) {
        const name = constant(title(origin(p, id)));
        statements.push(`const ${name} = ${body}`);
        names.set(body, name);
      }
      out = together(l.clips.map((c, i) => clipped(names.get(bodies[i]) ?? bodies[i], c, ctx)));
    }
    const calls = rest ? [rest] : [];
    for (const c of a.curves) if (moves(c) && (c.to === "level/" + id || c.to === "pan/" + id)) calls.push(moving(c, ctx, (t) => t));
    for (const g of groupsOf(p, id)) {
      const k = laneOf(a, g.id);
      if (k.mode === "always") continue;
      if (k.mode === "off" || !k.clips.length) return "silence";
      calls.push(`.filterWhen(${ctx.helper("during")}(${k.clips.map((c) => `[${exact(c.start)}, ${exact(endOf(c))}]`).join(", ")}))`);
      const level = groupLevel(k.clips);
      if (level) calls.push(moving(level, ctx, (t) => t));
    }
    return chain(out, [...calls, ...ended(a, ctx)]);
  };
  /** A channel wherever it plays. */
  const placed_ = (id: string, orbit: number, rest: string, probe: boolean): string => {
    if (!at) return arrangedLine(id, orbit, rest, probe, p.arrange, {});
    const l = laneOf(at.song, at.source);
    if (l.mode === "off" || (l.mode === "clips" && !l.clips.length)) return "silence";
    const clips = l.mode === "always" ? [undefined] : l.clips;
    known = new Map();
    if (!probe && clips.length > 1) {
      count = new Map();
      for (const c of clips) arrangedLine(id, orbit, rest, probe, c?.own ?? p.arrange, c?.over ?? {});
      const again = [...count].filter(([body, n]) => n > 1 && body !== "silence" && !/^\w+$/.test(body));
      count = undefined;
      for (const [body] of again) {
        const name = constant((at.prefix ? at.prefix + " " : "") + title(origin(p, id)));
        statements.push(`const ${name} = ${body}`);
        known.set(body, name);
      }
    }
    const bodies = clips.map((c) => arrangedLine(id, orbit, rest, probe, c?.own ?? p.arrange, c?.over ?? {})),
      names = new Map<string, string>();
    if (!probe) for (const body of new Set(bodies)) if (body !== "silence" && bodies.filter((b) => b === body).length > 1 && !/^\w+$/.test(body)) {
      const name = constant((at.prefix ? at.prefix + " " : "") + title(origin(p, id)));
      statements.push(`const ${name} = ${body}`);
      names.set(body, name);
    }
    const out = together(clips.flatMap((c, i) => (bodies[i] === "silence" ? [] : [c ? clipped(names.get(bodies[i]) ?? bodies[i], c, ctx) : bodies[i]]))),
      calls = at.song.curves.filter((c) => moves(c) && (c.to === "level/" + at.source || c.to === "pan/" + at.source)).map((c) => moving(c, ctx, (t) => t));
    return out === "silence" ? out : chain(out, [...calls, ...ended(at.song, ctx)]);
  };
  const all_: Compiled["tracks"] = [];
  channels.forEach((c) => {
    const name = label((at?.prefix ? at.prefix + " " : "") + title(origin(p, c.from))),
      orbit = ++ctx.orbit;
    labels[c.from] = name;
    all_.push({ ...(at ? { source: at.source } : {}), channel: c.from, label: name });
    const out = line(c.from, false);
    if (!out) return;
    const m = channel(p, c.from),
      rests = p.sections.map((_, k) => m.rests.includes(k));
    const rest =
      total > 1 && rests.some(Boolean)
        ? `.mask("<${p.sections.map((s, k) => (rests[k] ? 0 : 1) + (s.length > 1 ? "@" + s.length : "")).join(" ")}>")`
        : "";
    // Each channel keeps its own echo and room, here and anywhere else.
    const end = `.postgain(${num(m.level)}).orbit(${orbit})${all}`;
    tails[c.from] = `.postgain(${num(m.level)})` + masters.flatMap((n) => ruled(n, true)).join("");
    const quiet = m.mute || (solo && !m.solo);
    const whole = pressed(out, orbit),
      timed = !!at || arranged(p.arrange),
      /** The level of the channel, on top of what a clip or a curve has given each note. */
      levelled = (body: string, end: string) => chain(body, [body.includes("postgain(") ? end.replace(/^\.postgain\(([^)]*)\)/, ".mul(postgain($1))") : end]);
    tracks.push((quiet ? "_" : "") + name + ": " + (timed ? levelled(placed_(c.from, orbit, rest, false), end) : print({ ...whole, calls: [...whole.calls, rest, end].filter(Boolean) })));
    const from = quiet ? [] : wild(c.from),
      own = from.length ? line(c.from, true) : undefined;
    if (own) {
      const l = pressed(own, orbit),
        tail = `.postgain(${num(m.level)}).orbit(${orbit})` + masters.flatMap((n) => ruled(n, true)).join("");
      lives.push({ channel: c.from, label: name, from, code: timed ? levelled(placed_(c.from, orbit, rest, true), tail) : print({ ...l, calls: [...l.calls, rest, tail].filter(Boolean) }) });
    }
  });
  for (const n of p.nodes) {
    if (n.type === MIXER || n.type === "master") continue;
    if (n.type === "role" || n.type === "gathering" || n.type === "conduct") {
      if (n.off) continue;
      for (const o of exitsOf(n)) {
        if (o.id === "all") continue;
        const code = exitKind(n, o.id) === "mod" ? sweep(n.id, true, [o.id])?.(0, 1) : emitted(n.id, [o.id], true)?.head;
        if (code) probes[n.id + "." + o.id] = code;
      }
      continue;
    }
    if (n.type === "motionlab") {
      if (n.off) continue;
      for (const o of (n.values.machine as Machine).outs) {
        const code = o.kind === "level" ? sweep(n.id, true, [o.id])?.(0, 1) : emitted(n.id, [o.id], true)?.head;
        if (code) probes[n.id + "." + o.id] = code;
      }
      const main = (n.values.machine as Machine).outs[0];
      if (main) probes[n.id] = probes[n.id + "." + main.id];
      continue;
    }
    if (modules[n.type].sweep) {
      const code = sweep(n.id, true)?.(0, 1);
      if (code) probes[n.id] = code;
    } else {
      const out = line(n.id, true, whole(n.id));
      if (out) probes[n.id] = print(out);
    }
  }
  // A cable from one drum carries the hits of that drum, however it sounds.
  // One that moves a picture has them all, so that it can be seen what is let through and what is not.
  for (const c of p.cables)
    for (const row of branched(find(p, c.from)!.type) ? [] : c.how && find(p, c.from)!.type === "drums" ? drumRows : (c.rows ?? []))
      if (!probes[c.from + "." + row]) {
        const out = line(c.from, true, [drumRows.indexOf(row)], true);
        if (out) probes[c.from + "." + row] = out.force ? `(${print(out)}).velocity(${out.force.code})` : print(out);
      }
  return { tracks, all: all_, probes, labels, macros, open, tails, heard: heard(p), lives };
}
/** The fades and levels of the clips of a group, as one curve for everything in it. */
function groupLevel(clips: Clip[]): Curve | undefined {
  if (!clips.some((c) => c.in || c.out || (c.gain !== undefined && c.gain !== 1))) return;
  const points = clips.flatMap((c) => {
    const g = c.gain ?? 1,
      up = c.in ?? 0,
      down = c.out ?? 0,
      eased = (k: number) => +(g * Math.sin((k * Math.PI) / 2)).toFixed(4);
    return [
      ...(up ? [0, 0.25, 0.5, 0.75].map((k) => ({ at: c.start + up * k, v: eased(k) })) : []),
      { at: c.start + up, v: g },
      ...(down ? [{ at: endOf(c) - down, v: g }, ...[0.75, 0.5, 0.25].map((k) => ({ at: endOf(c) - down * k, v: eased(k) })), { at: endOf(c) - 1e-6, v: 0, ease: "step" as const }] : [{ at: endOf(c) - 1e-6, v: g, ease: "step" as const }]),
    ];
  });
  return { id: "", to: "level", points };
}
