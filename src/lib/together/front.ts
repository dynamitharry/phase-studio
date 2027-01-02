// The front panel of an instrument, for a telephone: where everything sits and what it looks
// like, and for each thing only the number of a knob, of a row or of a note. What they stand for
// stays here.
import { find, type Group, type Node, type Patch } from "../patch/graph";
import { pitch } from "../patch/hand";
import { acts, type Case } from "../portable/case";
import { sourcesOf } from "./source";
import type { Front, FrontPart } from "./wire";

export const caseOf = (p: Patch, id: string): { g: Group; c: Case } | undefined => {
  const g = p.groups?.find((k) => k.look?.case && k.members.includes(id));
  return g ? { g, c: g.look!.case! } : undefined;
};
/** What its knobs turn, each once. */
export const turnsIn = (c: Case) => [...new Set(c.parts.flatMap((k) => k.dests.map((d) => d.to)))].slice(0, 48);
export function frontOf(p: Patch, n: Node, turns: { to: string }[]): Front | undefined {
  const it = caseOf(p, n.id);
  if (!it) return;
  const { c } = it,
    at = new Map(turns.map((t, i) => [t.to, i])),
    near = (v: number) => Math.round(v * 10) / 10,
    mine = new Set(sourcesOf(p, n.id).map((k) => k.id));
  return {
    w: c.w, h: c.h, shell: c.shell, print: c.print, light: c.light, key: c.key, glass: c.glass, ink: c.ink, round: c.round,
    pages: c.pages.map((k) => ({ id: k.id, name: k.name })),
    parts: c.parts.filter((k) => k.type !== "socket").slice(0, 120).map((k): FrontPart => {
      // Only what this instrument plays can be reached from its panel. Without a name it is whatever there is.
      const plays = k.play && (!k.play.node || k.play.node === n.id) ? k.play : undefined,
        dests = k.dests.flatMap((d) => (at.has(d.to) ? [{ knob: at.get(d.to)!, axis: d.axis, from: d.from, till: d.till }] : []));
      return {
        id: k.id, type: k.type, page: k.page, x: near(k.x), y: near(k.y), w: near(k.w), h: near(k.h), label: k.label, at: k.at, size: k.size, style: k.style,
        ...(k.colour ? { colour: k.colour } : {}), ...(k.turned ? { turned: k.turned } : {}), ...(dests.length ? { dests } : {}), ...(k.stays ? { stays: true } : {}), ...(k.home !== undefined ? { home: k.home } : {}), ...(k.stops ? { stops: k.stops } : {}),
        ...(k.act && (k.act.startsWith("page/") || Object.hasOwn(acts, k.act)) ? { act: k.act } : {}),
        ...(plays ? { cols: plays.cols, notes: k.type === "keys" ? Array.from({ length: plays.cols * 12 + 1 }, (_, i) => 12 * ((typeof n.values.octave === "number" ? n.values.octave : 3) + 1 + plays.octave) + i) : Array.from({ length: plays.cols * plays.rows }, (_, i) => (n.type === "drums" ? (plays.row + i) % 5 : pitch(p, n, plays.steps[0] + i, plays.octave))) } : {}),
        ...(k.lanes ? { lanes: k.lanes.filter((l) => mine.has(l.node)).map((l) => ({ source: l.node, row: l.row })), cols: k.cols, form: k.form } : {}),
      };
    }),
  };
}
