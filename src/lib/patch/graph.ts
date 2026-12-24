// The patch itself: modules, cables, a song form and a key. Plain data, so it
// can be saved, undone, shared and compiled without anything else running.
import { modules, type Kind } from "./modules";

export type Key = { root: string; mode: string };
export type Values = Record<string, any>;
export type Node = {
  id: string;
  type: string;
  x: number;
  y: number;
  name?: string;
  values: Values;
  off?: boolean;
  lock?: boolean;
  fold?: boolean;
};
export type Cable = { from: string; to: string; port: string };
export type Section = { name: string; length: number };
export type Channel = {
  level: number;
  mute?: boolean;
  solo?: boolean;
  /** Sections in which the channel rests. */
  rests: number[];
};
export type Patch = {
  version: 1;
  key: Key;
  nodes: Node[];
  cables: Cable[];
  sections: Section[];
  channels: Record<string, Channel>;
  /** The code this patch last wrote. If the project differs, someone edited it. */
  code: string;
};

export const MIXER = "mixer";
export const HEAD = 28,
  FOOT = 42,
  ROW = 40,
  STRIP = 34;
export const uid = () => Math.random().toString(36).slice(2, 9);
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export function blank(): Patch {
  return {
    version: 1,
    key: { root: "D", mode: "minor" },
    nodes: [{ id: MIXER, type: "mixer", x: 0, y: 0, values: {} }],
    cables: [],
    sections: [{ name: "A", length: 4 }],
    channels: {},
    code: "",
  };
}
export const channel = (p: Patch, id: string): Channel =>
  p.channels[id] ?? { level: 0.8, rests: [] };
export const find = (p: Patch, id: string) => p.nodes.find((n) => n.id === id);
export const title = (n: Node) => n.name || modules[n.type].called?.(n.values) || modules[n.type].title;
export const inputs = (p: Patch, id: string, port?: string) =>
  p.cables.filter((c) => c.to === id && (port === undefined || c.port === port));

/** What leaves a module. Transformations hand on whatever they were given. */
export function kindOf(p: Patch, id: string, seen: string[] = []): Kind | "any" {
  const n = find(p, id);
  if (!n || seen.includes(id)) return "any";
  const out = modules[n.type].out;
  if (out !== "same") return out as Kind;
  const own = modules[n.type].produces?.(n.values);
  if (own) return own;
  const first = inputs(p, id, "in")[0];
  return first ? kindOf(p, first.from, [...seen, id]) : "any";
}
export function accepts(type: string, port: string): Kind[] {
  const m = modules[type];
  return (
    m.inputs.find((i) => i.port === port)?.kinds ??
    (m.params.some((a) => a.key === port && a.mod) ? ["mod"] : [])
  );
}
function reaches(p: Patch, from: string, to: string): boolean {
  return (
    from === to ||
    p.cables.some((c) => c.from === from && reaches(p, c.to, to))
  );
}
const sound = (p: Patch) =>
  p.cables.every((c) => {
    const kind = kindOf(p, c.from),
      n = find(p, c.to);
    if (!n) return false;
    const takes = accepts(n.type, c.port);
    // Not known yet, but it will be notes, a rhythm or a sound. Never movement.
    return kind === "any" ? takes.some((k) => k !== "mod") : takes.includes(kind);
  });
/** The patch with the cable in place, or nothing when the two do not fit. */
export function connected(p: Patch, cable: Cable): Patch | undefined {
  const to = find(p, cable.to),
    from = find(p, cable.from);
  if (!to || !from || from.id === MIXER || reaches(p, cable.to, cable.from))
    return;
  if (!accepts(to.type, cable.port).length) return;
  if (p.cables.some((c) => same(c, cable))) return;
  const many = modules[to.type].inputs.find((i) => i.port === cable.port)?.many;
  const next = {
    ...p,
    cables: [
      ...p.cables.filter(
        (c) => many || c.to !== cable.to || c.port !== cable.port,
      ),
      cable,
    ],
  };
  return sound(next) ? next : undefined;
}
export const same = (a: Cable, b: Cable) =>
  a.from === b.from && a.to === b.to && a.port === b.port;

/** Every module whose signal ends up in the speakers, in one section or any. */
export function heard(p: Patch, section?: number): Set<string> {
  const found = new Set<string>();
  const solo = Object.entries(p.channels).some(
    ([id, c]) => c.solo && inputs(p, MIXER).some((a) => a.from === id),
  );
  const visit = (id: string) => {
    if (found.has(id)) return;
    found.add(id);
    const n = find(p, id);
    for (const c of inputs(p, id)) if (!n?.off || c.port === "in") visit(c.from);
  };
  for (const c of inputs(p, MIXER)) {
    const m = channel(p, c.from);
    if (!m.mute && (!solo || m.solo) && !(section !== undefined && p.sections.length > 1 && m.rests.includes(section)))
      visit(c.from);
  }
  return found;
}

export function size(p: Patch, n: Node) {
  const m = modules[n.type];
  if (n.type === MIXER)
    return {
      w: m.w,
      h: HEAD + STRIP + (inputs(p, MIXER).length + 1) * ROW,
    };
  if (n.fold) return { w: Math.min(m.w, 190), h: HEAD + 6 };
  return { w: m.w, h: HEAD + m.h + (m.params.length ? FOOT : 0) };
}
/** Where a socket sits, relative to its module, and which way it faces. */
export function socket(p: Patch, n: Node, port: string, from?: string) {
  const { w, h } = size(p, n),
    m = modules[n.type];
  if (port === "out")
    return m.out === "mod"
      ? { x: w / 2, y: 0, dx: 0, dy: -1 }
      : { x: w, y: n.fold ? HEAD / 2 : HEAD + 24, dx: 1, dy: 0 };
  if (n.type === MIXER) {
    const rows = inputs(p, MIXER),
      i = from ? rows.findIndex((c) => c.from === from) : rows.length;
    return {
      x: 0,
      y: HEAD + STRIP + ((i < 0 ? rows.length : i) + 0.5) * ROW,
      dx: -1,
      dy: 0,
    };
  }
  const i = m.inputs.findIndex((a) => a.port === port);
  if (i >= 0)
    return { x: 0, y: n.fold ? HEAD / 2 : HEAD + 24 + i * 34, dx: -1, dy: 0 };
  const k = m.params.findIndex((a) => a.key === port);
  return {
    x: n.fold ? w / 2 : ((k + 0.5) * w) / m.params.length,
    y: h,
    dx: 0,
    dy: 1,
  };
}

/** Lay chains out left to right into the mixer, modulation beneath its target. */
export function tidy(p: Patch): Patch {
  const next = copy(p),
    done = new Set<string>(),
    depth = new Map<string, number>();
  const isMod = (n: Node) => modules[n.type].out === "mod";
  const measure = (id: string, d: number) => {
    if ((depth.get(id) ?? -1) >= d) return;
    depth.set(id, d);
    for (const c of inputs(next, id)) {
      const n = find(next, c.from);
      if (n && !isMod(n)) measure(c.from, d + 1);
    }
  };
  const roots = [
    MIXER,
    ...next.nodes
      .filter((n) => n.id !== MIXER && !isMod(n) && !next.cables.some((c) => c.from === n.id))
      .map((n) => n.id),
  ];
  roots.forEach((id) => measure(id, id === MIXER ? 0 : 1));
  const deepest = Math.max(0, ...depth.values()),
    left: number[] = [0];
  for (let d = 1; d <= deepest; d++) {
    const width = Math.max(
      0,
      ...next.nodes.filter((n) => depth.get(n.id) === d).map((n) => size(next, n).w),
    );
    left[d] = left[d - 1] - width - 52;
  }
  const signals = (id: string) =>
    inputs(next, id)
      .map((c) => find(next, c.from)!)
      .filter((n) => n && !isMod(n) && !done.has(n.id));
  // How far down each column is taken. A chain sits as high as it can.
  const taken: number[] = Array(deepest + 2).fill(0);
  const place = (id: string, from: number) => {
    const chain: Node[] = [];
    for (let n = find(next, id); n && !done.has(n.id); n = signals(n.id)[0]) {
      chain.push(n);
      done.add(n.id);
    }
    const column = (n: Node) => depth.get(n.id) ?? 0;
    const y = Math.max(from, ...chain.map((n) => taken[column(n)]));
    // A cable that passes over a column needs that column free as well.
    for (const n of chain) {
      n.x = left[column(n)];
      n.y = y;
      const under = inputs(next, n.id)
        .map((c) => find(next, c.from)!)
        .filter((m) => m && isMod(m) && !done.has(m.id));
      let low = y + size(next, n).h,
        shift = 0;
      const top = low + 44;
      for (const m of under) {
        done.add(m.id);
        m.x = n.x + shift;
        m.y = top;
        shift += size(next, m).w + 20;
        low = Math.max(low, m.y + size(next, m).h);
      }
      const wide = left[column(n) - 1] ?? Infinity;
      taken[column(n)] = low + 36;
      if (n.x + shift - 20 > wide)
        taken[column(n) - 1] = Math.max(taken[column(n) - 1], low + 36);
    }
    for (const n of chain)
      for (const more of signals(n.id)) if (!done.has(more.id)) place(more.id, n.y);
  };
  for (const id of roots) place(id, 0);
  let y = Math.max(...taken);
  for (const n of next.nodes)
    if (!done.has(n.id)) {
      n.x = left[deepest];
      n.y = y;
      y += size(next, n).h + 44;
    }
  return next;
}

/** Copies of some modules and the cables between them, with new identities. */
export function clone(nodes: Node[], cables: Cable[], dx: number, dy: number) {
  const ids = new Map(nodes.map((n) => [n.id, uid()]));
  return {
    nodes: copy(nodes).map((n) => ({
      ...n,
      id: ids.get(n.id)!,
      x: n.x + dx,
      y: n.y + dy,
    })),
    cables: cables
      .filter((c) => ids.has(c.from) && ids.has(c.to))
      .map((c) => ({ ...c, from: ids.get(c.from)!, to: ids.get(c.to)! })),
  };
}

/** Read a patch from a file. Anything unknown is refused rather than guessed. */
export function cleaned(raw: any): Patch | undefined {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.nodes)) return;
  const p = blank();
  const number = (v: any, fallback: number) => (Number.isFinite(v) ? v : fallback);
  if (typeof raw.key?.root === "string" && /^[A-G]#?$/.test(raw.key.root) && raw.key.mode in modes)
    p.key = { root: raw.key.root, mode: raw.key.mode };
  p.nodes = raw.nodes
    .filter((n: any) => typeof n?.id === "string" && Object.hasOwn(modules, n.type))
    .map((n: any) => ({
      id: n.id,
      type: n.type,
      x: number(n.x, 0),
      y: number(n.y, 0),
      ...(typeof n.name === "string" ? { name: n.name.slice(0, 40) } : {}),
      values: restored(n.type, n.values),
      ...(n.off ? { off: true } : {}),
      ...(n.lock ? { lock: true } : {}),
      ...(n.fold ? { fold: true } : {}),
    }));
  p.nodes = p.nodes.filter(
    (n, i) =>
      (n.type === MIXER) === (n.id === MIXER) &&
      p.nodes.findIndex((m) => m.id === n.id) === i,
  );
  if (!find(p, MIXER)) p.nodes.push(blank().nodes[0]);
  let next = p;
  for (const c of Array.isArray(raw.cables) ? raw.cables : [])
    next = connected(next, { from: String(c?.from), to: String(c?.to), port: String(c?.port) }) ?? next;
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .slice(0, 16)
    .map((s: any) => ({
      name: String(s?.name ?? "").slice(0, 16) || "Part",
      length: Math.max(1, Math.min(64, Math.round(number(s?.length, 4)))),
    }));
  if (sections.length) next.sections = sections;
  for (const [id, c] of Object.entries<any>(raw.channels ?? {}))
    if (find(next, id))
      next.channels[id] = {
        level: Math.max(0, Math.min(1.2, number(c?.level, 0.8))),
        mute: !!c?.mute,
        solo: !!c?.solo,
        rests: Array.isArray(c?.rests) ? c.rests.filter(Number.isInteger) : [],
      };
  next.code = typeof raw.code === "string" ? raw.code : "";
  return next;
}
function restored(type: string, raw: any): Values {
  const base = copy(modules[type].defaults),
    params = modules[type].params;
  for (const key of Object.keys(base)) {
    const v = raw?.[key],
      a = params.find((b) => b.key === key);
    if (v === undefined || typeof v !== typeof base[key]) continue;
    if (Array.isArray(base[key]) !== Array.isArray(v)) continue;
    if (a?.options && !a.options.includes(v)) continue;
    if (typeof v === "number" && !Number.isFinite(v)) continue;
    if (Array.isArray(v) && !fits(base[key], v)) continue;
    base[key] = a && !a.options && typeof v === "number" ? Math.max(a.min!, Math.min(a.max!, v)) : copy(v);
  }
  return base;
}
// Lists hold numbers and rests, or rows of numbers. Never text: it becomes code.
function fits(base: any[], v: any[]): boolean {
  return (
    v.length === base.length &&
    v.every((a, i) =>
      Array.isArray(base[i])
        ? Array.isArray(a) && fits(base[i], a)
        : a === null || Number.isFinite(a),
    )
  );
}

export const roots = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const modes: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11],
  "minor pentatonic": [0, 3, 5, 7, 10],
  "major pentatonic": [0, 2, 4, 7, 9],
};
export function midi(key: Key, octave: number, degree: number) {
  const scale = modes[key.mode],
    d = Math.round(degree),
    turn = Math.floor(d / scale.length);
  return 12 * (octave + 1 + turn) + roots.indexOf(key.root) + scale[d - turn * scale.length];
}
export const pitchName = (m: number) =>
  roots[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

/** Which section a cycle of the song falls in, and how far into the song. */
export function placeIn(sections: Section[], cycle: number) {
  const total = sections.reduce((n, s) => n + s.length, 0),
    at = ((cycle % total) + total) % total;
  let start = 0;
  for (let i = 0; i < sections.length; i++) {
    if (at < start + sections[i].length) return { index: i, start, at, total };
    start += sections[i].length;
  }
  return { index: 0, start: 0, at: 0, total };
}
