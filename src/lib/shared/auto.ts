// Hands that play a role by themselves, slowly, for whoever is alone with a world. They are players
// like the others: they have a seat, they can be paused, and what they do is stopped by the same limits.
import { people } from "./crowd";

const hands = new Map<string, ReturnType<typeof setInterval>>();
const idOf = (role: string) => "auto-" + role;
export const auto = {
  on: (role: string) => hands.has(role),
  start(role: string) {
    if (hands.has(role) || !people.join(idOf(role), role, "By itself", true)) return false;
    const began = performance.now(), seed = [...role].reduce((a, k) => a + k.charCodeAt(0), 0);
    let acted = 0, n = 0;
    const play = () => {
      const r = people.roles.get(role), id = idOf(role);
      if (!r || !people.players.get(id)?.here) return auto.stop(role);
      const t = (performance.now() - began) / 1000, slow = (a: number, b = 0) => 0.5 + 0.34 * Math.sin(t / a + seed + b) * Math.cos(t / (a * 2.7) + b);
      for (const s of r.role.senses) {
        if (s.kind === "button" || s.kind === "map") continue;
        people.move(id, { sense: s.id, x: slow(3.1), y: slow(4.3, 2), held: s.kind === "tilt" || Math.sin(t / 2.2) > -0.3, ...(s.kind === "duo" ? { wide: slow(5.3, 1), turn: slow(7.1, 4) } : {}) });
      }
      // It leaves most of the time to silence.
      if (t - acted < 5 + 3 * Math.abs(Math.sin(n * 7 + seed))) return;
      acted = t, n++;
      const throwing = (k: number) => { const v = Math.sin(seed * 12.9 + n * 78.2 + k * 37.7) * 43758.5; return v - Math.floor(v); };
      const s = r.role.senses.filter((k) => k.kind === "map" || k.kind === "button")[n % Math.max(1, r.role.senses.filter((k) => k.kind === "map" || k.kind === "button").length)];
      if (!s) return;
      const x = 0.12 + 0.76 * throwing(1), y = 0.15 + 0.7 * throwing(2);
      if (s.kind === "button") people.act(id, { sense: s.id, do: "down", force: 0.7 }), setTimeout(() => people.act(id, { sense: s.id, do: "up" }), 160);
      else if (s.does === "draw") { const a = throwing(3) * 6.28, l = 0.07 + 0.08 * throwing(4); people.act(id, { sense: s.id, do: "draw", points: Array.from({ length: 7 }, (_, i) => [x + (i / 3 - 1) * l * Math.cos(a), y + (i / 3 - 1) * l * Math.sin(a) + 0.02 * Math.sin(i)]).flat(), pick: n % 3 }); }
      else if (s.does === "launch") people.act(id, { sense: s.id, do: "launch", x, y, vx: (throwing(5) - 0.5) * 1.2, vy: (throwing(6) - 0.5) * 1.2, life: 0.7, kept: [0, 2, 4, 7][n % 4], pick: n % 3 });
      else if (s.does) people.act(id, { sense: s.id, do: s.does === "touch" ? "down" : s.does, x, y, force: 0.4 + 0.3 * throwing(7), pick: 0 }), s.does === "touch" && setTimeout(() => people.act(id, { sense: s.id, do: "up" }), 300);
    };
    hands.set(role, setInterval(play, 50));
    return true;
  },
  stop(role: string) { clearInterval(hands.get(role)), hands.delete(role), people.leave(idOf(role), true); },
  stopAll() { for (const k of [...hands.keys()]) auto.stop(k); },
};
