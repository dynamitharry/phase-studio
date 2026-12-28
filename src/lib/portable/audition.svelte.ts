// A short listen, by itself and round and round, whatever is on the screen. It goes
// by hand, note for note, so the song and its place are left alone.
import { hands } from "../panel/hands";
import { find, type Patch } from "../patch/graph";
import { pitch } from "../patch/hand";
import { normalize } from "../patch/expansion";
import type { Project } from "../projects";
import { groupOf, pedal, players, stepsOf, type Portable } from "./portable";
import { TEST, alone, tests, type Test } from "./signal";

export type Note = { node: string; at: number; note: number; row: number; force: number; long: number };
export const STEPS = 16,
  /** Milliseconds for one step, as fast as a new piece goes. */
  PACE = 125;
const beat = [[0, 0, 1], [4, 1, 0.9], [8, 0, 1], [12, 1, 0.9], [2, 3, 0.5], [6, 3, 0.5], [10, 3, 0.5], [14, 3, 0.5]];
/** What to play on it: its own steps where it has some, otherwise a small figure up the scale. */
export function phrase(p: Patch, test: Test = "pluck"): Note[] {
  const g = groupOf(p),
    own = players(p, g).slice(0, 4),
    line = (node: string, steps: (number | null)[], octave = 0): Note[] => { const n = find(p, node)!; return steps.flatMap((s, at) => (s === null ? [] : [{ node, at, note: pitch(p, n, s, octave), row: 0, force: at % 4 ? 0.7 : 0.9, long: 0.9 }])); },
    drums = (node: string, rows: number[][]) => rows.flatMap((r, row) => r.slice(0, STEPS).flatMap((force, at): Note[] => (force ? [{ node, at, note: 48, row, force, long: 0.9 }] : []))),
    figure = [0, null, 2, null, 4, null, 7, null, 4, null, 2, null, 7, null, 4, null];
  if (pedal(p, g)) {
    if (test === "none" || !find(p, TEST)) return [];
    return test === "drums" ? beat.map(([at, row, force]) => ({ node: TEST, at, note: 48, row, force, long: 0.9 })) : line(TEST, figure);
  }
  const made = own.flatMap((n): Note[] => {
    if (n.type === "drums") return drums(n.id, normalize("drums", n.values).rows);
    const s = stepsOf(p, g, n);
    if (s) return line(n.id, normalize("steps", s.values).notes.slice(0, STEPS));
    return [];
  });
  if (made.length || !own.length) return made;
  return own[0].type === "drums" ? beat.map(([at, row, force]) => ({ node: own[0].id, at, note: 48, row, force, long: 0.9 })) : line(own[0].id, figure);
}
export function audition(what: () => Portable | undefined) {
  let on = $state(false),
    test = $state<Test>("pluck");
  let timer: ReturnType<typeof setInterval> | undefined,
    step = 0,
    from: Portable | undefined,
    by = "",
    patch: Patch | undefined;
  /** The instrument with nothing around it. Made again when it has changed. */
  const heard = () => {
    const it = what();
    if (it !== from || by !== test) (from = it), (by = test), (patch = it && groupOf(it.patch) ? alone(it.patch, it.level, test, it.levels) : undefined);
    return patch;
  };
  const own = hands(() => ({ patch: heard() }) as Project, () => []);
  const lifts = new Set<ReturnType<typeof setTimeout>>();
  function next() {
    const p = heard();
    if (!p) return;
    const at = step++ % STEPS;
    for (const [i, n] of phrase(p, test).entries()) {
      if (n.at !== at) continue;
      const id = "listen/" + step + "/" + i;
      void own.press(id, n.node, n.note, n.force, n.row);
      const t = setTimeout(() => (own.lift(id), lifts.delete(t)), PACE * n.long);
      lifts.add(t);
    }
  }
  function stop() {
    clearInterval(timer);
    timer = undefined;
    for (const t of lifts) clearTimeout(t);
    lifts.clear();
    for (const h of own.held()) own.lift(h.id);
    on = false;
  }
  return {
    get on() { return on; },
    get test() { return test; },
    set test(t: Test) { test = t; },
    /** From the beginning, until it is stopped. */
    start() {
      if (on) return;
      on = true;
      step = 0;
      next();
      timer = setInterval(next, PACE);
    },
    stop,
    toggle() { if (on) stop(); else this.start(); },
    /** Nothing left of it, at once. */
    end() { stop(); own.panic(); },
    choices: tests,
    /** To play it by hand as well, as it is heard here. */
    hands: own,
  };
}
export type Audition = ReturnType<typeof audition>;
