import { advanced, chordRows } from "./expansion";
import type { Node, Patch, Values, Key } from "./graph";

/** What One voice leaves of a chord, from low to high. */
export function taken<T>(take: string, row: T[]): T[] {
  if (take === "lowest") return row.slice(0, 1);
  if (take === "highest") return row.slice(-1);
  if (take === "middle") return row.length < 3 ? row : row.slice(1, -1);
  return take === "all but lowest" ? row.slice(1) : row.slice(0, -1);
}

export const directions = ["Up", "Down", "Bounce", "Outside", "Shuffle"];
export const arpDefaults = {
  page: 0,
  length: 4,
  rate: 2,
  octaves: 1,
  gate: 1,
  swing: 0,
  direction: "Custom",
  seed: 0,
  order: Array.from({ length: 32 }, (_, i) => [0, 1, 2, 1, 0, 2, 1, 2][i % 8]),
  shifts: Array(32).fill(0),
  force: Array(32).fill(1),
};

// Existing projects and examples can have just eight voice indices.
export function arpValues(raw: Values): Values {
  const v: Values = { ...arpDefaults, ...raw };
  for (const key of ["order", "shifts", "force"] as const) {
    if (v[key]?.length !== 32) v[key] = arpDefaults[key].map((x, i) => (v[key] && i < v[key].length ? v[key][i] : x));
  }
  return v;
}

const names = "C C# D D# E F F# G G# A A# B".split(" ");
export type ArpContext = { chromatic?: boolean; voices: number; key: Key; octave: number; degrees: number[] };
export function arpContext(p: Patch, node: Node, scales?: Record<string, number[]>): ArpContext {
  let key = p.key,
    octave = 4;
  let harmony: Values | undefined;
  const seen = new Set<string>(),
    takes: string[] = [];
  function source(n: Node): number[] {
    if (seen.has(n.id)) return [];
    seen.add(n.id);
    if (!n.off && n.id !== node.id) {
      if (n.type === "chords" && advanced(n.values)) harmony = n.values;
      if (n.type === "chords") return Array.from({ length: n.values.voices }, (_, i) => n.values.chords[0] + 2 * i);
      if (n.type === "steps") return [n.values.notes.find((d: unknown) => d !== null) ?? 0];
      if (n.type === "quantizer") key = { root: n.values.root, mode: n.values.mode };
      if (n.type === "scale") key = { root: names[n.values.root], mode: n.values.mode };
      if (["arp", "wander", "code"].includes(n.type)) return [0];
    }
    const row = p.cables
      .filter((c) => c.to === n.id && c.port === "in")
      .flatMap((c) => source(p.nodes.find((m) => m.id === c.from)!));
    if (n.type !== "voice" || n.off) return row;
    takes.unshift(n.values.take);
    return taken(n.values.take, row);
  }
  const degrees = source(node);
  // Follow the first instrument branch for the register shown by the face.
  let id = node.id;
  for (let i = 0; i < p.nodes.length; i++) {
    const link = p.cables.find((c) => c.from === id && c.port === "in");
    const n = link && p.nodes.find((m) => m.id === link.to);
    if (!n) break;
    id = n.id;
    if (n.off) continue;
    if (n.type === "quantizer") key = { root: n.values.root, mode: n.values.mode };
    if (n.type === "scale") key = { root: names[n.values.root], mode: n.values.mode };
    if (n.values.octave != null) {
      octave = n.values.octave;
      break;
    }
  }
  if (harmony && scales) {
    const rows = chordRows(harmony, scales[key.mode]).map((row) => takes.reduceRight((r, take) => taken(take, r), row));
    return { voices: Math.max(1, ...rows.map((row) => row.length)), degrees: rows[0], chromatic: true, key, octave };
  }
  return { voices: Math.max(1, degrees.length), key, octave, degrees };
}

// Resolve exactly the same relative steps for drawing, editing and export.
export function arpRows(v: Values, voices: number): (number | null)[] {
  const count = voices * v.octaves;
  let seed = v.seed | 0;
  return Array.from({ length: 32 }, (_, i) => {
    const step = i % count;
    switch (v.direction) {
      case "Up":
        return step;
      case "Down":
        return count - 1 - step;
      case "Bounce":
        return count === 1 ? 0 : count - 1 - Math.abs(count - 1 - (i % (2 * count - 2)));
      case "Outside":
        return step % 2 ? count - 1 - (step >> 1) : step >> 1;
      case "Shuffle":
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return Math.floor((seed / 4294967296) * count);
      default:
        return v.order[i] === null
          ? null
          : (Math.abs(Math.trunc(v.order[i])) % voices) +
              voices * Math.min(v.octaves - 1, Math.max(0, Math.trunc(v.shifts[i])));
    }
  });
}

export function asCustom(rows: (number | null)[], voices: number) {
  return {
    direction: "Custom",
    order: rows.map((r) => (r === null ? null : r % voices)),
    shifts: rows.map((r) => Math.floor((r ?? 0) / voices)),
  };
}

export function arpCalls(raw: Values, voices: number, octaveSize: number, pitched = false) {
  const v = arpValues(raw);
  const rows = arpRows(v, voices).slice(0, v.length);
  const pattern = (xs: (string | number)[]) =>
    '"' + (v.rate === 1 ? xs.join(" ") : "[" + xs.join(" ") + "]*" + v.rate) + '"';
  // Let Strudel wrap custom indices itself, even for opaque Code inputs.
  const indices = rows.map((r, i) =>
    r === null ? "~" : v.direction === "Custom" ? Math.trunc(v.order[i]) : r % voices,
  );
  const offsets = rows.map((r) => Math.floor((r ?? 0) / voices) * octaveSize);
  const force = v.force.slice(0, v.length);
  return [
    ".arp(" + pattern(indices) + ")",
    offsets.some(Boolean) ? ".add(" + (pitched ? "note" : "n") + "(" + pattern(offsets) + "))" : "",
    force.some((f: number) => f !== 1) ? ".velocity(" + pattern(force) + ")" : "",
    v.gate !== 1 ? ".legato(" + v.gate + ")" : "",
    v.swing ? ".swingBy(" + v.swing + ", " + (v.length * v.rate) / 2 + ")" : "",
  ].filter(Boolean);
}
