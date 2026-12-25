// Where the copies of a shape stand.
import { chances, type Vec } from "./maths";
import type { Spot } from "./meshes";

export type Place = { at: Vec; turn: Vec; way?: Vec };
/** `wide` is how much room one copy takes, sideways, upwards and in depth. */
export function layout(many: number, form: string, gap: number, wide: Vec, seed: number, spots?: Spot[]): Place[] {
  const next = chances(seed + 71),
    n = Math.max(1, Math.round(many)),
    list: Place[] = [],
    step = Math.max(wide[0], wide[2]) * gap;
  for (let i = 0; i < n; i++) {
    const free: Vec = [0, 0, 0];
    if (n === 1) list.push({ at: free, turn: [0, 0, 0] });
    else if (form === "line") list.push({ at: [(i - (n - 1) / 2) * wide[0] * gap, 0, 0], turn: [0, 0, 0] });
    else if (form === "ring") {
      const a = (i / n) * Math.PI * 2,
        r = Math.max(step * 0.6, (step * n) / (Math.PI * 2));
      list.push({ at: [Math.sin(a) * r, 0, Math.cos(a) * r], turn: [0, (a * 180) / Math.PI, 0] });
    } else if (form === "tower") {
      // Bricks in rings, each ring turned by half a brick. A few of them make a stack.
      const round = n <= 12 ? 1 : n <= 48 ? 6 : n <= 140 ? 9 : 14,
        level = Math.floor(i / round),
        a = ((i % round) + (level % 2) / 2) * ((Math.PI * 2) / round),
        r = round === 1 ? 0 : (Math.max(1.02, gap) * wide[0] * 0.5) / Math.tan(Math.PI / round) + wide[2] * 0.5;
      list.push({ at: [Math.sin(a) * r, (level + 0.5) * wide[1], Math.cos(a) * r], turn: [0, round === 1 ? 0 : (a * 180) / Math.PI, 0] });
    } else if (form === "cloud") {
      const r = step * 0.62 * Math.cbrt(n) * Math.cbrt(next()),
        y = next() * 2 - 1,
        a = next() * Math.PI * 2,
        q = Math.sqrt(1 - y * y);
      list.push({ at: [r * q * Math.cos(a), r * y, r * q * Math.sin(a)], turn: [next() * 360 - 180, next() * 360 - 180, next() * 360 - 180] });
    } else if (form === "chain") list.push({ at: [0, -i * wide[1] * gap, 0], turn: [0, i % 2 ? 90 : 0, 0] });
    else if (form === "skin" && spots?.length) list.push({ at: spots[i % spots.length].at, turn: [0, 0, 0], way: spots[i % spots.length].way });
    else {
      const across = Math.ceil(Math.sqrt(n)),
        deep = Math.ceil(n / across);
      list.push({ at: [((i % across) - (across - 1) / 2) * wide[0] * gap, 0, (Math.floor(i / across) - (deep - 1) / 2) * wide[2] * gap], turn: [0, 0, 0] });
    }
  }
  return list;
}
