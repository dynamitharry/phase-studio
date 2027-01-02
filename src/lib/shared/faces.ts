// A player and a gathering in small, on the front of their modules.
import type { Face, Pen } from "../patch/faces";
import { people } from "./crowd";
import { shapes } from "./card";
import type { Conduct } from "./conduct";
import { MOST_SEATS, type Role } from "./role";

const paths = new Map<string, Path2D>();
const mark = (p: Pen, name: string, x: number, y: number, size: number, colour: string, full = true) => {
  let q = paths.get(name);
  if (!q) paths.set(name, (q = new Path2D(shapes[name as keyof typeof shapes])));
  p.c.save(), p.c.translate(x - size / 2, y - size / 2), p.c.scale(size / 24, size / 24);
  if (full) (p.c.fillStyle = colour), p.c.fill(q); else (p.c.strokeStyle = colour), (p.c.lineWidth = 2), p.c.stroke(q);
  p.c.restore();
};
export const role: Face = {
  draw(p) {
    const r: Role = p.v.role, here = people.inRole(p.id), names = 92;
    mark(p, r.mark, 30, 30, 32, r.colour);
    p.c.font = "12px sans-serif", p.c.fillStyle = p.ink;
    p.c.fillText(here.length ? `${here.length} of ${r.seats} here` : `${r.seats} ${r.seats === 1 ? "place" : "places"}, nobody yet`, 54, 34, p.w - 54 - names);
    // Where each of them has their finger this moment.
    const x0 = 14, y0 = 56, w = p.w - names - 14, h = p.h - y0 - 46;
    p.c.strokeStyle = p.line, p.c.lineWidth = 1, p.c.strokeRect(x0 + 0.5, y0 + 0.5, w, h);
    for (const k of here.slice(0, MOST_SEATS)) for (const s of r.senses) {
      const hand = k.hands.get(s.id);
      if (!hand?.used) continue;
      mark(p, r.mark, x0 + 7 + hand.x * (w - 14), y0 + 7 + (1 - (s.kind === "slider" ? 0.5 : hand.y)) * (h - 14), hand.held ? 15 : 10, k.colour, hand.held);
    }
  },
};
export const gathering: Face = {
  draw(p) {
    const seen = people.meetings.get(p.id)?.seen ?? { far: 0, agree: 0, area: 0, here: 0 }, open = !!people.meetings.get(p.id)?.open, w = p.w - 100;
    p.c.font = "11px sans-serif";
    ([["distance", seen.far], ["agreement", seen.agree], ["between", seen.area]] as [string, number][]).forEach(([name, v], i) => {
      const y = 22 + i * 26;
      p.c.fillStyle = p.dim, p.c.fillText(name, 14, y);
      p.c.fillStyle = p.line, p.c.fillRect(14, y + 5, w, 5);
      p.c.fillStyle = p.accent, p.c.fillRect(14, y + 5, w * v, 5);
    });
    p.c.fillStyle = open ? p.accent : p.line, p.c.fillRect(14, 98, w, 22);
    p.c.fillStyle = open ? "#0b0c12" : p.ink, p.c.fillText(open ? "It is open" : "Waiting", 22, 113);
  },
};
/** Each control of the one who leads, where it is now, and a line where its home is. */
export const conduct: Face = {
  draw(p) {
    const w = p.w - 120;
    p.c.font = "11px sans-serif";
    (p.v.conduct as Conduct).steers.forEach((s, i) => {
      const y = 20 + i * 34, v = people.led.get(p.id + "." + s.id)?.v ?? s.home;
      p.c.fillStyle = p.dim, p.c.fillText(s.name, 14, y, w);
      p.c.fillStyle = p.line, p.c.fillRect(14, y + 5, w, 5);
      p.c.fillStyle = p.accent, p.c.fillRect(14, y + 5, w * v, 5);
      p.c.fillStyle = p.ink, p.c.fillRect(13 + w * s.home, y + 3, 2, 9);
    });
  },
};
