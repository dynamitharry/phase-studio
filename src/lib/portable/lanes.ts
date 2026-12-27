// Rows of steps on a case. A row is a Steps module, or one drum of a kit, so
// what is set here is what stands in the module and what the code says.
import { find, type Node, type Patch, type Values } from "../patch/graph";
import { drumRows } from "../patch/modules";
import { normalize, paceOf } from "../patch/expansion";
import type { Lane } from "./case";

export type Cell = { on: boolean; force: number; chance: number; roll: number; note: number };
export type Row = { n: Node; row: number; drums: boolean; long: number; most: number; pace: number; swing: number; back: number; cells: Cell[] };
export const paces = [4, 6, 8, 12, 16, 24, 32];
export function rowOf(p: Patch, l: Lane): Row | undefined {
  const n = find(p, l.node);
  if (n?.type !== "steps" && n?.type !== "drums") return;
  const v = normalize(n.type, n.values),
    drums = n.type === "drums",
    from = drums ? l.row * 16 : 0,
    most = drums ? 16 : 64;
  return {
    n, drums, most, row: drums ? l.row : 0,
    long: drums ? v.lengths[l.row] : v.length,
    pace: paceOf(n.type, v), swing: v.swing, back: drums ? v.rotate[l.row] : 0,
    cells: Array.from({ length: most }, (_, i) => ({
      on: drums ? v.rows[l.row][i] > 0 : v.notes[i] !== null,
      force: drums ? v.rows[l.row][i] || 1 : v.force[i],
      chance: v.chance[from + i], roll: v.roll[from + i], note: drums ? 0 : (v.notes[i] ?? 0),
    })),
  };
}
const put = (list: any[], i: number, x: any) => list.map((o, k) => (k === i ? x : o));
/** What the module becomes when one step is changed. */
export function changed(r: Row, i: number, more: Partial<Cell>): Values {
  const c = { ...r.cells[i], ...more },
    v = normalize(r.n.type, r.n.values),
    at = (r.drums ? r.row * 16 : 0) + i,
    force = Math.max(0.05, Math.min(1, +c.force.toFixed(2)));
  return {
    ...(r.drums ? { rows: v.rows.map((row: number[], k: number) => (k === r.row ? put(row, i, c.on ? force : 0) : row)) } : { notes: put(v.notes, i, c.on ? Math.max(0, Math.min(12, Math.round(c.note))) : null), force: put(v.force, i, force), ...(more.on === undefined ? {} : { holds: put(v.holds, i, 0), poly: put(v.poly, i, 0) }) }),
    chance: put(v.chance, at, Math.max(0, Math.min(1, +c.chance.toFixed(2)))),
    roll: put(v.roll, at, Math.max(1, Math.min(8, Math.round(c.roll)))),
  };
}
export const lengthened = (r: Row, long: number): Values => {
  const to = Math.max(r.drums ? 1 : 2, Math.min(r.most, Math.round(long)));
  // The steps stay as fast as they were, and the row comes round sooner or later.
  return r.drums ? { lengths: put(normalize("drums", r.n.values).lengths, r.row, to) } : { length: to, beat: Number.isInteger(r.pace) ? r.pace : (r.n.values.beat ?? 0) };
};
/** Every row of a kit goes at the same pace, since they share one module. */
export const paced = (pace: number): Values => ({ beat: pace });
export const swayed = (swing: number): Values => ({ swing: Math.max(0, Math.min(0.6, +swing.toFixed(2))) });
/** Which step the row is on, at a time in cycles. */
export function stepNow(r: Row, cycle: number): number {
  if (cycle < 0) return -1;
  const at = Math.floor(cycle * r.pace + 1e-5) - r.back;
  return ((at % r.long) + r.long) % r.long;
}
/** What to call a row that has no name of its own. */
export const calls = (r: Row) => (r.drums ? drumRows[r.row] : r.n.name || "Steps");
