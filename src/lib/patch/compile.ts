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
  type Node,
  type Patch,
} from "./graph";
import { heardOnly } from "../desk/desk";
import { arpContext } from "./arp";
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
};
const reserved = new Set(
  "n s x note sound stack silence slider sine cosine saw isaw tri square perlin rand irand signal cat seq velocity pan gain m mini if in do let var new for case class const break catch default delete else enum export extends false finally function import instanceof null return super switch this throw true try typeof void while with yield await async static setcpm setcps all each eval arguments hush samples arrange pure run".split(" "),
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

export function compile(p: Patch, heading = ""): Compiled {
  p = heardOnly(p);
  const constant = naming(),
    label = naming();
  const macros: Record<string, string> = {},
    labels: Record<string, string> = {},
    probes: Record<string, string> = {},
    open: Record<string, string> = {},
    tails: Record<string, string> = {};
  const shared = new Map<string, { name: string; line: Line }>();
  const statements: string[] = [];
  for (const n of p.nodes)
    if (n.type === "macro") {
      macros[n.id] = constant(title(n));
      statements.push(`const ${macros[n.id]} = slider(${num(n.values.value)})`);
    } else if (n.type === "motion" && !n.off && p.cables.some((c) => c.from === n.id && !["image", "none"].includes(modules[find(p, c.to)!.type].out))) {
      macros[n.id] = constant(title(n));
      statements.push(`const ${macros[n.id]} = slider(0.5)`);
    }
  const sweep = (id: string, probe: boolean): Sweep | undefined => {
    const n = find(p, id)!;
    if (n.off) return;
    const trigger = ["envelope", "velocity", "while"].includes(n.type) ? inputs(p, id, "in")[0] : undefined;
    const l = trigger && line(trigger.from, probe, whole(trigger.from));
    const struck = l && n.type === "velocity" && l.force?.of === l.head && !l.calls.length ? `(${print(l)}).velocity(${l.force.code})` : undefined;
    const make = modules[n.type].sweep!(n.values, struck ?? (l ? print(l) : undefined));
    if (n.type !== "macro" && n.type !== "motion") return make;
    const source = probe || !macros[id] ? `signal(() => phaseMacro('${id}'))` : macros[id];
    return (...range) => source + make(...range);
  };
  const every = drumRows.map((_, i) => i);
  /** Those that only follow a drum machine follow all of it, also what plays elsewhere. */
  const whole = (id: string) => (find(p, id)!.type === "drums" && apart(p, id).length ? every : undefined);
  const named = (l: Line, name: string): Line => ({ ...l, head: name, calls: [], ...(l.force ? { force: { ...l.force, of: name } } : {}) });
  /** What one cable carries, where a drum machine gives more than one thing. */
  const carried = (n: Node, c: { from: string; port: string }, probe: boolean) => {
    const from = find(p, c.from)!;
    if (n.type === "pick" || n.type === "trigger") return line(c.from, probe, [drumRows.indexOf(n.values.row)], n.type === "trigger");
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
      if (!p.played?.includes(id) || !a?.mod || a.options) return;
      if (!probe && !open[id]) {
        open[id] = constant(title(n) + " " + (a.full ?? a.label));
        statements.push(`const ${open[id]} = slider(${num(place(a, n.values[key]))})`);
      }
      const from = probe ? `signal(() => phaseMacro('${id}'))` : open[id];
      return (low, high, log) => `${from}.${log ? "rangex" : "range"}(${num(low)}, ${num(high)})`;
    };
    const cable = (key: string) => {
      const c = inputs(p, n.id, key)[0];
      const move = c ? sweep(c.from, probe) : hand(key);
      if (!move || !c || c.depth === undefined || c.depth === 1) return move;
      const depth = c.depth;
      return (lo: number, hi: number, log?: boolean) => move(lo, log ? lo * (hi / lo) ** depth : lo + (hi - lo) * depth, log);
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
  // Probes stand alone, so they never lean on constants.
  function line(id: string, probe: boolean, rows?: number[], beat = false): Line | undefined {
    const n = find(p, id)!;
    const known = !probe && !rows && shared.get(id);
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
    const { patched, value } = reading(n, probe);
    const arp = ["arp", "steps", "chords", "chance", "rules"].includes(n.type) ? arpContext(p, n, modes) : undefined;
    const result = m.write?.({
      scale: modes[arp?.key.mode ?? p.key.mode],
      arp: arp && { voices: arp.voices, size: modes[arp.key.mode].length },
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
    if (result && !result.parts && !probe && !rows && p.cables.filter((c) => c.from === id && !["pick", "trigger", "listen"].includes(find(p, c.to)!.type) && !["image", "none"].includes(c.to === MIXER ? "" : modules[find(p, c.to)!.type].out)).length > 1) {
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
  channels.forEach((c, i) => {
    const name = label(title(origin(p, c.from)));
    labels[c.from] = name;
    const out = line(c.from, false);
    if (!out) return;
    const m = channel(p, c.from),
      rests = p.sections.map((_, k) => m.rests.includes(k));
    const rest =
      total > 1 && rests.some(Boolean)
        ? `.mask("<${p.sections.map((s, k) => (rests[k] ? 0 : 1) + (s.length > 1 ? "@" + s.length : "")).join(" ")}>")`
        : "";
    // Each channel keeps its own echo and room, here and anywhere else.
    const end = `.postgain(${num(m.level)}).orbit(${i + 1})${all}`;
    tails[c.from] = `.postgain(${num(m.level)})` + masters.flatMap((n) => ruled(n, true)).join("");
    const quiet = m.mute || (solo && !m.solo);
    // A pump presses on the whole channel, with hits that make no sound.
    const pressed = (l: Line): Line => l.pumps?.length
      ? { ...l, head: "stack(\n  " + [print(l), ...l.pumps.map((k) => `${k}.duckorbit(${i + 1})`)].map(indent).join(",\n  ") + "\n)", calls: [] }
      : l;
    const whole = pressed(out);
    tracks.push(
      (quiet ? "_" : "") + name + ": " + print({ ...whole, calls: [...whole.calls, rest, end].filter(Boolean) }),
    );
    const from = quiet ? [] : wild(c.from),
      own = from.length ? line(c.from, true) : undefined;
    if (own) {
      const l = pressed(own),
        tail = `.postgain(${num(m.level)}).orbit(${i + 1})` + masters.flatMap((n) => ruled(n, true)).join("");
      lives.push({ channel: c.from, label: name, from, code: print({ ...l, calls: [...l.calls, rest, tail].filter(Boolean) }) });
    }
  });
  for (const n of p.nodes) {
    if (n.type === MIXER || n.type === "master") continue;
    if (modules[n.type].sweep) {
      const code = sweep(n.id, true)?.(0, 1);
      if (code) probes[n.id] = code;
    } else {
      const out = line(n.id, true, whole(n.id));
      if (out) probes[n.id] = print(out);
    }
  }
  // A cable from one drum carries the hits of that drum, however it sounds.
  for (const c of p.cables)
    for (const row of c.rows ?? [])
      if (!probes[c.from + "." + row]) {
        const out = line(c.from, true, [drumRows.indexOf(row)], true);
        if (out) probes[c.from + "." + row] = out.force ? `(${print(out)}).velocity(${out.force.code})` : print(out);
      }
  const plan =
    total > 1 ? "// " + p.sections.map((s) => `${s.name} ${s.length}`).join(" · ") + " bars" : "";
  return {
    code: [
      [heading && "// " + heading.replace(/[\r\n]+/g, " "), plan].filter(Boolean).join("\n"),
      statements.filter((s) => s.includes("= slider(")).join("\n"),
      ...statements.filter((s) => !s.includes("= slider(")),
      ...(tracks.length ? tracks : ["silence"]),
    ]
      .filter(Boolean)
      .join("\n\n"),
    probes,
    labels,
    macros,
    open,
    tails,
    heard: heard(p),
    lives,
  };
}
