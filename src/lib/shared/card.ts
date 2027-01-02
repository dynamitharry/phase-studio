// What a telephone is told about the role it has, and what it says back. It knows nothing of the
// patch: only what it looks like, which controls there are, and where things are on the stage.
import type { Case } from "../portable/case";
import type { Act, Move } from "./crowd";
import type { Mark, Sense } from "./role";

export type Control = Pick<Sense, "id" | "kind" | "name" | "says" | "home" | "mid" | "does" | "plane" | "force"> & { picks?: { id: string; name: string; weight?: number }[]; steps: number; rest: number };
export type Card = { id: string; name: string; says: string; colour: string; mark: Mark; seats: number; taken: number; paused: boolean; look: Case; controls: Control[]; /** Which machine the map shows. */ world?: string };
/** The stage, in thousandths of its width and height. */
export type Scene = { world: string; parts: { k: "wall" | "line" | "zone" | "field" | "plant"; c: string; p: number[]; /** Somebody made it while it played. */ by?: 1 }[] };
/** What moves on it: across, up, size and colour of each dot, and the branches as short lines. */
export type Sky = { b: number[]; g?: number[]; /** Waves: across, up, how far out. */ w?: number[] };
export const hues = ["#ffd166", "#ff9f5a", "#9be7ff", "#d7b6ff", "#8ce99a", "#ff8fb3", "#ffffff"];
/** A shape for each role and each player, for whoever cannot tell the colours apart. In a square of 24. */
export const shapes: Record<Mark, string> = {
  circle: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20Z", triangle: "M12 2 23 21H1Z", square: "M3 3h18v18H3Z", diamond: "M12 1 23 12 12 23 1 12Z",
  star: "M12 1l3.2 7.3 7.9.7-6 5.2 1.8 7.8L12 17.9 5.1 22l1.8-7.8-6-5.2 7.9-.7Z", wave: "M1 9c4-7 7-7 11 0s7 7 11 0v7c-4 7-7 7-11 0s-7-7-11 0Z",
};
export const WIDE = 16 / 9;

// --- on the line ------------------------------------------------------------------------------
/** From a telephone. `t` is its own clock, so that what comes very late can be told from what comes at once. */
export type RoleSaid = { take?: string; move?: Move[]; act?: [n: number, act: Act]; t?: number };
const kinds = ["down", "up", "shake", "draw", "plant", "launch", "push", "undo"],
  unit = (v: unknown, or?: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : or),
  num = (v: unknown, a: number, b: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined),
  id = (v: unknown) => typeof v === "string" && /^[a-z][a-z0-9]{0,11}$/.test(v);
/** What somebody said about their role, or nothing when it is not quite right. Anybody can write anything on a line. */
export function roleSaid(m: any): RoleSaid | undefined {
  const r = m?.role;
  if (!r || typeof r !== "object") return;
  const out: RoleSaid = { ...(typeof r.t === "number" && Number.isFinite(r.t) ? { t: r.t } : {}) };
  if (typeof r.take === "string" && r.take.length <= 80) return { ...out, take: r.take };
  if (Array.isArray(r.move)) {
    out.move = r.move.slice(0, 8).flatMap((k: any): Move[] => {
      if (!Array.isArray(k) || !id(k[0])) return [];
      const x = unit(k[1]), y = unit(k[2]);
      return x === undefined || y === undefined ? [] : [{ sense: k[0], x, y, held: k[3] === 1, ...(unit(k[4]) === undefined ? {} : { force: unit(k[4]) }), ...(unit(k[5]) === undefined ? {} : { wide: unit(k[5]) }), ...(unit(k[6]) === undefined ? {} : { turn: unit(k[6]) }) }];
    });
    return out;
  }
  if (Array.isArray(r.act)) {
    const [n, a] = r.act;
    if (!Number.isSafeInteger(n) || n < 1 || !a || typeof a !== "object" || !kinds.includes(a.do) || (!id(a.sense) && a.do !== "undo")) return;
    const points = Array.isArray(a.points) ? a.points.slice(0, 400).map((v: unknown) => unit(v)) : undefined;
    if (points?.some((v: any) => v === undefined)) return;
    const more = { x: unit(a.x), y: unit(a.y), force: unit(a.force), vx: num(a.vx, -3, 3), vy: num(a.vy, -3, 3), life: unit(a.life), kept: num(a.kept, -24, 24), pick: Number.isInteger(a.pick) ? num(a.pick, 0, 4) : undefined };
    return { ...out, act: [n, { sense: a.sense ?? "", do: a.do, ...(points ? { points } : {}), ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) } as Act] };
  }
}
export const moved = (m: Move) => { const n = (v: number) => Math.round(v * 1000) / 1000, list: (string | number)[] = [m.sense, n(m.x), n(m.y), m.held ? 1 : 0]; if (m.force !== undefined || m.wide !== undefined) list.push(n(m.force ?? 0.8)); if (m.wide !== undefined) list.push(n(m.wide), n(m.turn ?? 0.5)); return list; };
/** From the one with the song. */
export type Told = { seat?: { role: string; seat: number; colour: string; paused: boolean; muted: boolean; full?: boolean }; ack?: [n: number, ok: 0 | 1, says: string]; lit?: [force: number, says: string]; scene?: Scene; sky?: Sky; shown?: number };
