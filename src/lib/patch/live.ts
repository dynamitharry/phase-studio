// What really passes through each module. The same code that sounds is asked
// for its events, so a light on a cable always belongs to a note you can hear.
import { transpiler } from "@strudel/web";
import type { Compiled } from "./compile";
import type { Decision } from "./logic/rules";
import { readAt, type Flow } from "../song/model";
import { unsure, whenChanged } from "../motionlab/runtime";
import { people } from "../shared/crowd";

/** `up` is what a clip adds, in semitones. */
export type Ev = { s: number; e: number; v: any; up?: number };
/** How high something sounds, as a MIDI number. */
export const height = (e: Ev): number => pitched(e) + (e.up ?? 0);
function pitched(e: Ev): number {
  const v = e.v,
    n = v?.note ?? (typeof v === "number" || typeof v === "string" ? v : undefined);
  if (typeof n === "number") return n;
  const m = typeof n === "string" && /^([a-g])([#bs]?)(-?\d)?$/i.exec(n);
  if (m) return 12 * (+(m[3] ?? 3) + 1) + [9, 11, 0, 2, 4, 5, 7]["abcdefg".indexOf(m[1].toLowerCase())] + (m[2] === "b" ? -1 : m[2] ? 1 : 0);
  // Steps of a scale, before an instrument has made pitches of them.
  if (Number.isFinite(+v?.n) && v.n !== undefined) return 50 + (+v.n * 12) / 7;
  // Drums have no pitch. Each sound keeps a place of its own.
  return 40 + ([...String(v?.s ?? "")].reduce((a, k) => (a * 31 + k.charCodeAt(0)) % 41, 7));
}
type Asked = { pattern: any; cycles: Map<number, Ev[]>; curve: Map<number, number | undefined> };

export async function run(code: string): Promise<any> {
  const { output } = (transpiler as any)(code, { wrapAsync: false });
  return Function(`"use strict";return (async()=>{${output}})()`)();
}
/** Run a pattern on its own and hear nothing, to learn whether it works. */
export async function trial(code: string): Promise<string> {
  try {
    const p = await run(code);
    if (!p?.queryArc) return "This is not a pattern yet";
    p.queryArc(0, 1);
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

// Knobs are known by the module they belong to, whichever patch of a song that is in.
const macros = new Map<string, number>();
export function listener() {
  let asked = new Map<string, Asked>(),
    known: Record<string, string> = {},
    turn = 0;
  /** What the patterns here were last asked with. */
  const told = new Map<string, number>();
  /** What a world has played lately, in playing time. No code could have told. */
  const landed = new Map<string, Ev[]>();
  (globalThis as any).phaseMacro = (id: string) => macros.get(id) ?? 0;
  /** What a module reads between two times of the clock, which differs after a jump and in a clip. */
  let route = (_id: string, from: number, to: number): Flow[] => [{ from, to, at: from, rate: 1 }];
  /** Events in one cycle of the clock, for as long as nothing has moved. */
  const met = new Map<string, Ev[]>();

  // A machine that is changed or touched while it runs will not play what it was going to.
  const close = whenChanged((id) => {
    met.clear();
    for (const [other, a] of asked) if (known[other]?.includes(`phaseMotion('${id}'`)) (a.cycles.clear(), a.curve.clear());
  });
  // Hands move all the time. Whatever reads them is asked again, and nothing else is.
  function asks() {
    met.clear();
    for (const [other, a] of asked) if (known[other]?.includes("phaseWho('") || known[other]?.includes("live: true")) (a.cycles.clear(), a.curve.clear());
  }
  const shut = people.whenStirred(asks);
  async function follow(next: Compiled) {
    const mine = ++turn,
      made = new Map<string, Asked>();
    for (const [id, code] of Object.entries(next.probes)) {
      const old = asked.get(id);
      if (old && known[id] === code) {
        made.set(id, old);
        continue;
      }
      try {
        const pattern = await run(code);
        if (pattern?.queryArc) made.set(id, { pattern, cycles: new Map(), curve: new Map() });
      } catch {
        // The studio reports what is wrong with the code. Here it stays dark.
      }
      if (mine !== turn) return;
    }
    asked = made;
    met.clear();
    known = next.probes;
  }
  /** Events that begin in one cycle of the song. */
  function local(id: string, cycle: number): Ev[] {
    const a = asked.get(id);
    if (!a) return [];
    const kept = a.cycles.get(cycle);
    if (kept) return kept;
    let found: Ev[] = [];
    try {
      found = a.pattern
        .queryArc(cycle, cycle + 1)
        .filter((h: any) => h.whole && h.hasOnset())
        .map((h: any) => ({ s: +h.whole.begin, e: +h.whole.end, v: h.value }))
        .sort((x: Ev, y: Ev) => x.s - y.s);
    } catch {}
    if (a.cycles.size > 40) a.cycles.clear();
    a.cycles.set(cycle, found);
    return found;
  }
  /** Events in one cycle of playing time, wherever in the song that is. */
  function during(id: string, cycle: number): Ev[] {
    if (cycle < 0) return [];
    const key = id + " " + cycle;
    let moved = met.get(key);
    if (!moved) {
      moved = route(id.split(".")[0], cycle, cycle + 1).flatMap((f) => {
        const a = f.at,
          b = readAt(f, f.to),
          list: Ev[] = [];
        for (let c = Math.floor(a + 1e-6); c < b - 1e-6; c++)
          for (const n of local(id, c))
            if (n.s >= a - 1e-6 && n.s < b - 1e-6) list.push({ v: n.v, s: f.from + (n.s - a) / f.rate, e: f.from + (n.e - a) / f.rate, ...(f.clip?.up ? { up: f.clip.up } : {}) });
        return list;
      });
      if (met.size > 600) met.clear();
      met.set(key, moved);
    }
    const own = landed.get(id)?.filter((e) => Math.floor(e.s) === cycle);
    return own?.length ? [...moved, ...own].sort((a, b) => a.s - b.s) : moved;
  }
  function around(id: string, now: number): Ev[] {
    const c = Math.floor(Math.max(0, now));
    return [...during(id, c - 1), ...during(id, c), ...during(id, c + 1)];
  }
  /** A modulation's value, 0 to 1. */
  function level(id: string, now: number): number | undefined {
    const f = route(id.split(".")[0], Math.max(0, now), Math.max(0, now) + 1e-4)[0];
    return f && value(id, f.at);
  }
  /** The same, at a place in the song. */
  function value(id: string, t: number): number | undefined {
    const a = asked.get(id);
    if (!a) return;
    // Asking Strudel is slow and a curve is drawn from hundreds of points, so
    // each is asked for once.
    const at = Math.round(t * 512);
    if (a.curve.has(at)) return a.curve.get(at);
    let v: number | undefined;
    try {
      const n = Number(a.pattern.queryArc(at / 512, at / 512)[0]?.value ?? a.pattern.queryArc(at / 512, (at + 1) / 512)[0]?.value);
      if (Number.isFinite(n)) v = n;
    } catch {}
    if (a.curve.size > 40000) a.curve.clear();
    a.curve.set(at, v);
    return v;
  }
  return {
    /** What Logic Lab decided in one bar of the song, and why. */
    told(id: string, bar: number): Decision | undefined {
      try {
        return asked.get(id)?.pattern.trace?.(Math.max(0, bar));
      } catch {}
    },
    /** Something landed, and this module passed it on. */
    add(id: string, e: Ev) {
      const list = (landed.get(id) ?? []).filter((o) => o.s > e.s - 3 && o.s <= e.s + 1);
      landed.set(id, [...list.slice(-63), e]);
    },
    forget: () => landed.clear(),
    follow,
    local,
    during,
    around,
    level,
    value,
    knob(id: string, value: number) {
      macros.set(id, value);
      if (told.get(id) === value) return;
      told.set(id, value);
      met.clear();
      const read = new Set<string>();
      // Only what listens to this macro has to be asked again.
      for (const [other, a] of asked)
        if (known[other]?.includes(`phaseMacro('${id}')`)) {
          a.curve.clear();
          a.cycles.clear();
          for (const [, machine] of known[other].matchAll(/phaseMotion\('([\w-]+)'/g)) read.add(machine);
        }
      read.forEach(unsure);
    },
    routed: (fn: typeof route) => ((route = fn), met.clear()),
    close: () => (close(), shut()),
    /** The clips or the place in the song have changed. */
    moved: () => met.clear(),
  };
}
export type Listener = ReturnType<typeof listener>;
