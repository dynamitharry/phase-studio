// The roles of a world, for those who are in the room. Somebody is known here by what their
// telephone calls itself, so that they get their own place back after a while without a net.
import { people } from "./crowd";
import { roleSaid, type Card, type Told } from "./card";
import { cards, sceneOf, skyOf } from "./show";

/** A gesture that has been on the way for longer than this is thrown away. */
export const STALE = 1200;
type Guest = { id: string; name: string; me?: string; busy: number; role?: string };
export function roleDesk(tell: (to: string, m: Told) => void, guests: () => Guest[], time: () => { cycle: number; on: boolean }) {
  /** How much slower than the quickest message this one was. */
  const quickest = new Map<string, number>(), told = new Map<string, string>(), scenes = new Map<string, number>(), lit = new Map<string, number>();
  let last = 0;
  const who = (g: Guest) => "g" + (g.me ?? g.id), by = (id: string) => guests().find((g) => who(g) === id);
  const clash = (g: Guest) => guests().some((k) => k !== g && k.role && who(k) === who(g));
  function seat(g: Guest, full = false) {
    const p = people.players.get(who(g)), r = p && people.roles.get(p.role), m: Told = { seat: p?.here && r ? { role: p.role, seat: p.seat, colour: p.colour, paused: p.paused || r.paused, muted: p.muted || r.muted } : { role: "", seat: 0, colour: "", paused: false, muted: false, ...(full ? { full } : {}) } }, text = JSON.stringify(m);
    if (!full && told.get(g.id) === text) return;
    told.set(g.id, text);
    if (g.role !== m.seat!.role) scenes.delete(g.id);
    g.role = p?.here ? p.role : undefined;
    tell(g.id, m);
  }
  people.whenTold(() => { for (const g of guests()) if (g.role !== undefined || told.has(g.id)) seat(g); });
  people.whenLit((id, what) => { const g = by(id), now = performance.now(); if (!g || now - (lit.get(g.id) ?? 0) < 90) return; lit.set(g.id, now); tell(g.id, { lit: [Math.round(what.force * 100) / 100, what.says.slice(0, 40)] }); });
  return {
    cards: (): Card[] => cards().map((c) => ({ ...c, taken: 0, paused: false })),
    /** What somebody said, when it was about a role. */
    heard(g: Guest, said: unknown): boolean {
      const m = roleSaid(said);
      if (!m) return !!(said as any)?.role;
      const id = who(g), now = performance.now();
      if (m.t !== undefined) {
        const way = now - m.t, best = Math.min(quickest.get(g.id) ?? Infinity, way);
        quickest.set(g.id, best);
        // A finger that is where it was a second ago has to let go all the same.
        if (way - best > STALE) { if (m.act) tell(g.id, { ack: [m.act[0], 0, "Too late on the way"] }); m.move = m.move?.filter((k) => !k.held); m.act = undefined; }
      }
      if (m.take !== undefined) {
        told.delete(g.id);
        if (!m.take) people.leave(id), seat(g);
        else if (clash(g)) seat(g, true);
        else { const p = people.join(id, m.take, g.name); scenes.delete(g.id); seat(g, !p); }
      }
      if (m.move) { g.busy++; for (const k of m.move) people.move(id, k); }
      if (m.act) { g.busy++; const r = people.act(id, m.act[1]); tell(g.id, { ack: [m.act[0], r.ok ? 1 : 0, r.says.slice(0, 60)] }); }
      return true;
    },
    gone: (g: Guest) => { if (!clash(g)) people.leave(who(g)); told.delete(g.id), scenes.delete(g.id), quickest.delete(g.id), lit.delete(g.id); },
    /** Those who have the stage on their telephone see it move, a few times a second. */
    look() {
      const now = performance.now(), mine = guests().filter((g) => g.role), { cycle, on } = time();
      if (now - last < 180) return;
      last = now;
      const skies = new Map<string, Told["sky"]>();
      for (const g of mine) {
        const r = people.roles.get(g.role!), world = r?.role.senses.some((s) => s.kind === "map") ? r.machines[0] : undefined, out: Told = {};
        if (r?.role.shows) out.shown = Math.round(shown(r.id) * 100) / 100;
        if (world) {
          if (!skies.has(world)) skies.set(world, skyOf(world, cycle, on));
          if (scenes.get(g.id) !== people.version) { scenes.set(g.id, people.version); out.scene = sceneOf(world, (k) => people.pieces.find((q) => q.id === k)?.colour); }
          out.sky = skies.get(world);
        }
        if (Object.keys(out).length) tell(g.id, out);
      }
    },
    /** They take an instrument instead. */
    stand(g: Guest) { people.leave(who(g)); seat(g); told.delete(g.id); g.role = undefined; },
    /** The room is closed. What they made stays until somebody keeps it or takes it away. */
    rest() { for (const g of guests()) people.leave(who(g), true); for (const m of [quickest, told, scenes, lit]) m.clear(); },
  };
}
/** The value that a role shows, from whoever knows the patch. */
let shown: (role: string) => number = () => 0;
export const showing = (f: typeof shown) => void (shown = f);
export const shownOf = (role: string) => shown(role);
