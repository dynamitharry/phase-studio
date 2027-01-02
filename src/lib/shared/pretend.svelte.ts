// A telephone that is only pretended, for whoever builds a role and has nobody else at hand. What
// it says goes the same way as what comes over the net, and it is a player like all the others.
import { people, type Act, type Move } from "./crowd";
import { sceneOf, skyOf } from "./show";
import { shownOf } from "./room";
import type { Scene, Sky } from "./card";

let turn = 0;
/** `as` is somebody who is known, and has this seat as one of several: whoever leads, with both hands. */
export function pretended(role: () => string, time: () => { cycle: number; on: boolean }, as?: { id: string; person: string; name: string }) {
  const id = as?.id ?? "sim" + ++turn;
  let seat = $state(0), colour = $state("#ffffff"), paused = $state(false), muted = $state(false), full = $state(false), ack = $state.raw<{ n: number; ok: boolean; says: string }>(), lit = $state.raw<{ at: number; force: number; says: string }>(), scene = $state.raw<Scene>(), sky = $state.raw<Sky>(), shown = $state<number>();
  let n = 0, seen = -1, then = 0;
  function know() { const p = people.players.get(id), r = people.roles.get(role()); seat = p?.here ? p.seat : 0; colour = p?.colour ?? "#ffffff"; paused = !!(p?.paused || r?.paused); muted = !!(p?.muted || r?.muted); }
  const join = () => { full = !people.join(id, role(), as?.name ?? "Pretended", true, as?.person); know(); };
  const shut = [people.whenTold(know), people.whenLit((who, what) => { if (who === id) lit = { at: performance.now(), ...what }; })];
  join();
  return {
    id, join,
    move: (list: Move[]) => { for (const m of list) people.move(id, m); },
    act: (a: Act) => { const k = ++n, r = people.act(id, a); queueMicrotask(() => (ack = { n: k, ok: r.ok, says: r.says })); return k; },
    /** Called for every picture, and it looks about as often as a telephone is told. */
    look() {
      const now = performance.now(), r = people.roles.get(role());
      if (now - then < 90 || !r) return;
      then = now;
      shown = r.role.shows ? shownOf(r.id) : undefined;
      const world = r.role.senses.some((s) => s.kind === "map") ? r.machines[0] : undefined;
      if (!world) return void ((scene = undefined), (sky = undefined));
      const { cycle, on } = time();
      if (seen !== people.version) (seen = people.version), (scene = sceneOf(world, (k) => people.pieces.find((p) => p.id === k)?.colour));
      sky = skyOf(world, cycle, on);
    },
    leave: () => (people.leave(id, true), know()),
    close: () => (shut.forEach((f) => f()), people.leave(id, !as)),
    get seat() { return seat; }, get colour() { return colour; }, get paused() { return paused; }, get muted() { return muted; }, get full() { return full; }, get ack() { return ack; }, get lit() { return lit; }, get scene() { return scene; }, get sky() { return sky; }, get shown() { return shown; },
  };
}
export type Pretended = ReturnType<typeof pretended>;
