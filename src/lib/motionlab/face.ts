// The machine in small, on the front of its module, as it is this moment.
import type { Face } from "../patch/faces";
import { Eye, roomOf } from "./eye";
import type { Machine } from "./machine";
import { fitted, letters, paint } from "./paint";
import { Playing, current } from "./runtime";

const eyes = new Map<string, Eye>(),
  still = new WeakMap<Machine, Playing>();
/** A machine that nobody plays, as it stands before it begins. */
export function resting(m: Machine): Playing {
  let p = still.get(m);
  if (!p) still.set(m, (p = new Playing("", m, {})));
  return p;
}
export const motionlab: Face = {
  draw(p) {
    const m: Machine = p.v.machine;
    if (!m.parts.length) {
      p.c.fillStyle = p.dim;
      p.c.font = "13px " + letters();
      p.c.textAlign = "center";
      p.c.fillText("Nothing in it yet. Open Lab to draw.", p.w / 2, p.h / 2 - 12);
      p.c.textAlign = "left";
      return;
    }
    let eye = eyes.get(p.id);
    if (!eye) eyes.set(p.id, (eye = new Eye()));
    if (eyes.size > 60) eyes.delete(eyes.keys().next().value!);
    const live = p.now >= 0 ? current(p.id) : undefined, playing = live ?? resting(m),
      t = live ? Math.max(0, p.song) : 0, sight = eye.look(playing, t);
    const ways = p.v.machine.parts.some((k: any) => k.kind === "signal" && k.o.way === "in") ? 70 : 8,
      names = 74, v = fitted(roomOf(m), p.w - ways - names, p.h - 44, 6, 40);
    p.c.save();
    p.c.translate(ways, 4);
    paint(p.c, v, playing.m, sight, { ground: "#0c0d12", ink: p.ink, dim: p.dim, line: p.line, accent: p.accent }, { small: true, marks: live ? live.run(t).marks.filter((a) => a.t <= t && a.t > t - 0.4) : [] });
    p.c.restore();
  },
};
