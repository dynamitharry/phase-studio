// What can be said of a song by looking at it, without playing it. Nothing here runs
// what is in a project, so a list of hundreds costs next to nothing.
import { arranged, lengthOf, topOf } from "../song/model";
import type { Patch } from "../patch/graph";
import { arrangeDemo, examples as firstOnes, patched, performanceDemo, stackDemo, stereoDemo, type Project, type Scene } from "../projects";
import { sessions } from "../sessions";
import { examples as patches } from "../patch/examples";

export type Facts = {
  patch: boolean;
  bpm: number;
  /** The code sets the tempo itself, so the number of the project says nothing. */
  own: boolean;
  /** Seconds, for a song that has an end. Most go round for as long as somebody listens. */
  seconds?: number;
  tracks: string[];
  scenes: number;
  /** Nothing to hear in it yet. */
  empty: boolean;
};
const known = new WeakMap<object, Facts>();
/** Give it a plain copy that does not change, and it is only looked at once. */
export function factsOf(p: Project): Facts {
  let f = known.get(p);
  if (!f) known.set(p, (f = looked(p)));
  return f;
}
const bare = (code: string) => code.replace(/\/\*[^]*?\*\/|(^|\s)\/\/[^\n]*/g, "$1");
function looked(p: Project): Facts {
  const code = bare(p.code),
    own = !p.patch && /\bset(cps|cpm)\s*\(/i.test(code),
    whole = p.patch && p.patch.code === p.code ? topOf(p.patch) : undefined,
    bars = whole && arranged(whole) && whole.end !== "on" ? lengthOf(whole) : 0;
  return {
    patch: !!p.patch && p.patch.code === p.code,
    bpm: p.bpm,
    own,
    ...(bars && p.bpm ? { seconds: (bars * 240) / p.bpm } : {}),
    tracks: [...new Set([...code.matchAll(/^\s*([A-Za-z_][\w ]{0,30}?)\s*:(?!:)/gm)].map((m) => m[1]))].slice(0, 12),
    scenes: p.scenes?.length ?? 0,
    empty: !code.trim() || code.trim() === "silence",
  };
}
export const tempoOf = (f: Facts) => (f.own ? "Tempo in code" : `${Math.round(f.bpm)} BPM`);
export const lasts = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

// --- has it changed -------------------------------------------------------------------------
const patchSaid = (g: Patch | undefined) => {
  if (!g) return;
  // Where a module lies, and what it writes, is not the music.
  const { code: _c, nodes, ...rest } = g as any;
  return { ...rest, nodes: (nodes ?? []).map(({ x: _x, y: _y, still: _s, fold: _f, lock: _l, box: _b, pins: _p, ...n }: any) => n) };
};
const partSaid = (s: Scene | Project) => ({
  code: s.patch && s.patch.code === s.code ? "" : s.code,
  bpm: s.bpm,
  mix: Object.entries(s.mix ?? {}).filter(([, m]) => m.volume !== 80 || m.mute || m.solo).map(([k, m]) => [k, m.volume, !!m.mute, !!m.solo]).sort(),
  // A slider that has only been read lies where the code has put it.
  controls: s.controls && { ...s.controls, values: Object.fromEntries(Object.entries(s.controls.values ?? {}).filter(([k, v]) => k.slice(k.indexOf(":") + 1) !== String(v))) },
  patch: patchSaid(s.patch),
  space: s.space && { ...s.space, sources: s.space.sources?.map((o: any) => (o.on ? { ...o, on: { ...o.on, last: 0 } } : o)) },
});
const steady = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, v[k]])) : v);
/** The part that plays now. Launching a scene changes this and nothing else. */
export const playing = (p: Project | Scene) => JSON.stringify(partSaid(p), steady);
/** Everything a musician would call the song. Two of these differ when somebody has worked on it, and not
 *  when it was opened, looked at, named, filed, or turned up. */
export const musical = (p: Project) =>
  playing(p) + JSON.stringify({
    scenes: (p.scenes ?? []).map((s) => [s.name, partSaid(s)]),
    surface: p.surface && { ...p.surface, locked: 0 },
    takes: (p.takes ?? []).map((t) => t.id),
  }, steady);

// --- what Phase came with -------------------------------------------------------------------
let made: Map<string, (() => Project)[]> | undefined;
/** Everything that Phase has laid among the projects by itself. */
export function bundled(): Map<string, (() => Project)[]> {
  if (made) return made;
  made = new Map();
  const add = (name: string, make: () => Project) => made!.set(name, [...(made!.get(name) ?? []), make]);
  for (const p of [...firstOnes(), performanceDemo(), ...sessions(), stackDemo(), arrangeDemo(), stereoDemo()]) add(p.name, () => p);
  for (const e of patches) add(e.name, () => patched(e.name, e.bpm, e.make(), e.finish));
  return made;
}
const marks = new Map<string, string[]>();
const untouched = new WeakMap<object, boolean>();
/** One that came with Phase and that nobody has changed. The name only says where to look: what is in it decides. */
export function example(p: Project): boolean {
  let yes = untouched.get(p);
  if (yes === undefined) {
    const like = bundled().get(p.name);
    if (!like) yes = false;
    else {
      if (!marks.has(p.name)) marks.set(p.name, like.map((make) => musical(make())));
      yes = marks.get(p.name)!.includes(musical(p));
    }
    untouched.set(p, yes);
  }
  return yes;
}
