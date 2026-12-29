// Somebody who looks at a machine while it plays. It walks beside the run that is heard,
// a copy of its own, so that looking never moves anything.
import { Run } from "./engine";
import { STEPS, about, type Machine, type Part } from "./machine";
import type { Playing } from "./runtime";

export type Sight = { run: Run; t: number; /** Where each dot is between two steps. */ at: (u: number) => [number, number] | undefined };
export class Eye {
  private run?: Run;
  private of?: Run;
  private version = -1;
  private was = new Map<number, [number, number]>();
  /** Everything as it is at this moment. */
  look(p: Playing, t: number): Sight | undefined {
    t = Math.max(0, t);
    if (!p.ready(t + 1 / STEPS)) return;
    const of = p.run(t), k = t * STEPS, end = Math.ceil(k - 1e-6);
    if (!this.run || this.of !== of || this.version !== p.version || end < this.run.s.k || end - this.run.s.k > STEPS) {
      this.run = of.seen(Math.max(of.start, (end - 1) / STEPS));
      this.of = of;
      this.version = p.version;
      this.note();
    }
    if (this.run.s.k < end) {
      this.run.to((end - 1) / STEPS);
      this.note();
      this.run.to(end / STEPS);
    }
    const run = this.run, part = Math.max(0, Math.min(1, 1 - (run.s.k - k)));
    return {
      run, t,
      at: (u) => {
        const b = run.s.bodies.find((b) => b.u === u), a = this.was.get(u);
        // Something that jumped is where it is, and not on the way.
        return b && (!a || Math.abs(a[0] - b.x) + Math.abs(a[1] - b.y) > 1.5 ? [b.x, b.y] : [a[0] + (b.x - a[0]) * part, a[1] + (b.y - a[1]) * part]);
      },
    };
  }
  private note() {
    this.was = new Map(this.run!.s.bodies.map((b) => [b.u, [b.x, b.y]]));
  }
}
/** How much room it takes, as it is drawn: left, bottom, right, top. */
export function roomOf(m: Machine, ids?: string[]): [number, number, number, number] {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity],
    put = (x: number, y: number, r = 0) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); },
    n = (k: Part, key: string) => { const v = k.v[key]; return typeof v === "number" ? v : 0; };
  for (const k of m.parts) {
    if (ids && !ids.includes(k.id)) continue;
    if (k.points) for (let i = 0; i < k.points.length; i += 2) put(k.points[i] + n(k, "x"), k.points[i + 1] + n(k, "y"));
    else if (k.kind === "body" && (k.o.on || m.parts.some((j) => j.kind === "joint" && j.o.a === k.id && j.o.form !== "spring"))) continue;
    else if (k.kind === "joint" && k.o.form === "spring" && k.o.b) continue;
    else if ("x" in about[k.kind].props.reduce((a, q) => ({ ...a, [q.key]: 1 }), {} as Record<string, number>)) {
      const w = "w" in k.v ? n(k, "w") / 2 : k.kind === "joint" ? n(k, "length") : k.kind === "plant" ? 3 : 0.6;
      put(n(k, "x"), n(k, "y"), 0);
      if ("w" in k.v) (put(n(k, "x") - w, n(k, "y") - n(k, "h") / 2), put(n(k, "x") + w, n(k, "y") + n(k, "h") / 2));
      else if (k.kind === "joint") (put(n(k, "x") - w * 0.6, n(k, "y") - w), put(n(k, "x") + w * 0.6, n(k, "y")));
      else if (k.kind === "plant") (put(n(k, "x") - w, n(k, "y")), put(n(k, "x") + w, n(k, "y") + 2.4 * w));
      else put(n(k, "x"), n(k, "y"), w);
    }
  }
  if (box[0] === Infinity) return [-6, -5, 6, 5];
  // A line that turns about its beginning needs room all the way round.
  for (const k of m.parts) if (k.points && k.o.pivot === "start" && (!ids || ids.includes(k.id)) && m.rules.some((r) => r.do.some((a) => a.to === k.id && a.key === "turn"))) {
    const r = Math.max(...k.points.map((v, i) => (i % 2 ? 0 : Math.hypot(v - k.points![0], k.points![i + 1] - k.points![1]))));
    put(k.points[0], k.points[1], r);
  }
  return box;
}
