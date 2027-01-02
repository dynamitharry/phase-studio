// Fingers on the world itself. Every finger is followed from where it lands until it is gone, and
// belongs all that time to what it began as. Nothing in here knows of screens, rooms or seats.
import { inPlane, type Plane } from "./role";
import type { Act, Move } from "./crowd";
import type { Control } from "./card";

export type Tool = { key: string; role: string; control: Control };
export type Finger = { id: number; x: number; y: number; x0: number; y0: number; began: number; trail: [x: number, y: number, t: number][] };
export type Grip = { tool: Tool; fingers: Finger[]; x: number; y: number; wide: number; turn: number; force: number; points: number[]; /** Two fingers: from the middle of them to where the hand is counted, so that nothing jumps when one of them goes. */ off: [number, number] };
export type Choice = { pick: number; life: number; tune: number };
export const TUNES = [0, 2, 4, 5, 7], LIVES = [0.25, 0.6, 1];
const WIDE = 16 / 9, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), round = (v: number) => Math.round(v * 1000) / 1000;
/** From the whole stage to the part of it that a map reaches. Outside of that there is nothing. */
export function ontoPlane(p: Plane | undefined, x: number, y: number): [number, number] | undefined {
  const [u, v] = p === "left" ? [x * 2, y] : p === "right" ? [x * 2 - 1, y] : p === "top" ? [x, y * 2 - 1] : p === "bottom" ? [x, y * 2] : [x, y];
  return u < 0 || u > 1 || v < 0 || v > 1 ? undefined : [u, v];
}
export const fromPlane = inPlane;
/** How strong a wave is after so long, in milliseconds. */
export const charged = (ms: number) => clamp(0.2 + ms / 1100, 0.2, 1);
/** How fast a finger goes right now, in heights of the stage a second, as a launch counts it. */
export function thrown(f: Finger, now: number): [number, number] {
  const from = f.trail.find((k) => now - k[2] < 110) ?? f.trail.at(-1)!, dt = Math.max(0.016, (now - from[2]) / 1000);
  return [round(clamp(((f.x - from[0]) / dt) * WIDE * 0.55, -3, 3)), round(clamp(((f.y - from[1]) / dt) * 0.55, -3, 3))];
}
/** Two fingers as one hand: how far apart they are, and how they are turned. */
export function spread(a: { x: number; y: number }, b: { x: number; y: number }): { wide: number; turn: number } {
  let t = Math.atan2(b.y - a.y, b.x - a.x);
  t = t > Math.PI / 2 ? t - Math.PI : t < -Math.PI / 2 ? t + Math.PI : t;
  return { wide: clamp(Math.hypot(b.x - a.x, b.y - a.y) / 1.1), turn: clamp(0.5 + t / Math.PI) };
}

export type Ends = { move: (tool: Tool, m: Move) => void; act: (tool: Tool, a: Act, at: [number, number]) => void; choice: (tool: Tool) => Choice };
export function touches(ends: Ends) {
  const grips = new Map<string, Grip>(), owner = new Map<number, Grip | undefined>(), waits = new Map<string, number>();
  const say = (g: Grip, held: boolean, now: number) => {
    const c = g.tool.control, [x, y] = !held && c.home ? c.mid : [g.x, g.y];
    waits.set(g.tool.key, now);
    ends.move(g.tool, { sense: c.id, x: round(x), y: round(y), held, force: g.force, ...(c.kind === "duo" ? { wide: round(g.wide), turn: round(g.turn) } : {}) });
  };
  /** The place on the whole stage, for what is shown there. */
  const at = (g: Grip): [number, number] => (g.tool.control.kind === "map" ? inPlane(g.tool.control.plane, g.x, g.y) : [g.x, g.y]);
  const act = (g: Grip, a: Omit<Act, "sense">) => ends.act(g.tool, { sense: g.tool.control.id, ...a }, at(g));
  function follow(g: Grip) {
    const [a, b] = g.fingers, mx = b ? (a.x + b.x) / 2 : a.x, my = b ? (a.y + b.y) / 2 : a.y;
    (g.x = clamp(mx + g.off[0])), (g.y = clamp(my + g.off[1]));
    if (b) Object.assign(g, spread(a, b));
  }
  /** One finger more or less: the hand stays where it was, and goes on from there. */
  function rest(g: Grip) { const [a, b] = g.fingers; g.off = [g.x - (b ? (a.x + b.x) / 2 : a.x), g.y - (b ? (a.y + b.y) / 2 : a.y)]; }
  return {
    grips: () => [...grips.values()],
    at,
    /** A finger lands. It answers whether anything came of it: a second finger on something that wants one is only in the way. */
    down(id: number, tool: Tool, x: number, y: number, now: number, press = 0.6): boolean {
      if (owner.has(id)) return false;
      const c = tool.control, p = c.kind === "map" ? ontoPlane(c.plane, x, y) : ([x, y] as [number, number]), had = grips.get(tool.key);
      if (!p || (had && (c.kind !== "duo" || had.fingers.length > 1))) return owner.set(id, undefined), false;
      const f: Finger = { id, x: p[0], y: p[1], x0: p[0], y0: p[1], began: now, trail: [[p[0], p[1], now]] };
      if (had) { had.fingers.push(f), rest(had), follow(had), owner.set(id, had), say(had, true, now); return true; }
      const g: Grip = { tool, fingers: [f], x: f.x, y: f.y, wide: 0.5, turn: 0.5, force: c.kind === "button" ? 0.4 + 0.6 * f.y : 0.5 + 0.5 * press, points: [round(f.x), round(f.y)], off: [0, 0] };
      grips.set(tool.key, g), owner.set(id, g);
      if (c.kind !== "map") act(g, { do: "down", x: g.x, y: g.y, force: g.force });
      else if (c.does === "plant") act(g, { do: "plant", x: g.x, y: g.y, pick: ends.choice(tool).pick });
      else if (c.does === "touch" || !c.does) act(g, { do: "down", x: g.x, y: g.y, force: g.force });
      say(g, true, now);
      return true;
    },
    move(id: number, x: number, y: number, now: number) {
      const g = owner.get(id), f = g?.fingers.find((k) => k.id === id);
      if (!g || !f) return;
      const c = g.tool.control;
      // Over the edge of what it reaches the finger stays at the edge.
      if (c.kind === "map") { const q = c.plane, u = q === "left" ? x * 2 : q === "right" ? x * 2 - 1 : x, v = q === "top" ? y * 2 - 1 : q === "bottom" ? y * 2 : y; (x = clamp(u)), (y = clamp(v)); }
      (f.x = clamp(x)), (f.y = clamp(y)), f.trail.push([f.x, f.y, now]);
      if (f.trail.length > 24) f.trail.shift();
      if (c.kind === "button") return;
      follow(g);
      if (c.does === "draw" && g.points.length < 400 && Math.hypot(g.x - g.points.at(-2)!, g.y - g.points.at(-1)!) > 0.006) g.points.push(round(g.x), round(g.y));
      // Thirty times a second is enough, and the last one is always sent when the finger goes.
      if (now - (waits.get(g.tool.key) ?? -99) >= 33) say(g, true, now);
    },
    /** A finger goes. When it was taken away by something else, nothing is made of it. */
    up(id: number, now: number, cut = false) {
      const g = owner.get(id);
      owner.delete(id);
      const f = g?.fingers.find((k) => k.id === id);
      if (!g || !f) return;
      const c = g.tool.control, k = ends.choice(g.tool);
      if (g.fingers.length > 1) { g.fingers = g.fingers.filter((q) => q !== f), rest(g), say(g, true, now); return; }
      grips.delete(g.tool.key);
      say(g, false, now), waits.delete(g.tool.key);
      if (c.kind !== "map" || c.does === "touch" || !c.does) return act(g, { do: "up" });
      if (cut) return;
      if (c.does === "draw") act(g, { do: "draw", points: g.points, pick: k.pick });
      else if (c.does === "push") act(g, { do: "push", x: g.x, y: g.y, force: charged(now - f.began) });
      else if (c.does === "launch") { const [vx, vy] = thrown(f, now); act(g, { do: "launch", x: f.x0, y: f.y0, vx, vy, life: LIVES[k.life], kept: TUNES[k.tune], pick: k.pick }); }
    },
    /** Everything is let go, and nothing is made of what was not finished. */
    letGo(now: number, which: (t: Tool) => boolean = () => true) {
      for (const [id, g] of [...owner]) if (!g || which(g.tool)) this.up(id, now, true);
    },
  };
}
export type Touches = ReturnType<typeof touches>;
