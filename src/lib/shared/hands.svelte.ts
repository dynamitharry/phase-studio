// The hands of the one who leads. They can have several roles at once: one on the world, and more
// beside it for the other hand. In the room they are one person, and take no seat before it is used.
import { SvelteSet } from "svelte/reactivity";
import { people } from "./crowd";
import { cards } from "./show";
import { pretended, type Pretended } from "./pretend.svelte";
import type { Card, Control } from "./card";
import type { Choice, Tool } from "./gesture";

export type Way = Tool & { card: Card; control: Control; name: string; free: number; mine: boolean; paused: boolean; muted: boolean; leads: boolean };
export type Set_ = { name: string; tool: string; pins: string[] };
const HOST = "host", SETS = "phase-hands", MOST_SETS = 6, MOST_PINS = 3;
const keep = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
function kept(key: string): any { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } }

export function handsOf(time: () => { cycle: number; on: boolean }) {
  const seats = new Map<string, Pretended>();
  let ways = $state.raw<Way[]>([]), tool = $state(""), held = $state(""), pins = $state.raw<string[]>([]), sets = $state.raw<Set_[]>([]), have = $state.raw<string[]>([]);
  const choices = $state<Record<string, Choice>>({});
  /** What has been done once needs no telling again, also after another view. */
  const knows = new SvelteSet<string>();
  const where = () => [...people.roles.keys()].sort().join(",");
  const way = (key: string) => ways.find((w) => w.key === key);
  const choice = (key: string): Choice => choices[key] ?? { pick: 0, life: 1, tune: 0 };
  /** What there is to do in this world, whatever it is called and whoever made it. */
  function know() {
    ways = cards().flatMap((card) => {
      const r = people.roles.get(card.id)!, mine = !!people.players.get(HOST + "-" + card.id)?.here;
      return card.controls.map((c): Way => ({
        key: card.id + "/" + c.id, role: card.id, card, control: c, name: card.controls.length > 1 ? c.name : card.name, free: card.seats - card.taken, mine, paused: r.paused || !!people.players.get(HOST + "-" + card.id)?.paused, muted: r.muted || !!people.players.get(HOST + "-" + card.id)?.muted,
        leads: c.kind === "map" && c.does && c.does !== "touch" ? r.machines.length > 0 : !r.used || r.used.includes("all") || r.used.some((k) => k.startsWith(c.id + "_")),
      }));
    });
    for (const w of ways) if (!choices[w.key]) choices[w.key] = { pick: 0, life: 1, tune: 0 };
    have = [...seats.keys()].filter((k) => people.players.get(HOST + "-" + k)?.here);
    pins = pins.filter(way);
    // First what can be done on the world itself, and that there is a place for.
    if (!way(tool)) tool = (ways.find((w) => w.control.kind === "map" && w.control.does !== "touch" && w.leads && (w.free > 0 || w.mine)) ?? ways.find((w) => w.leads && (w.free > 0 || w.mine)) ?? ways[0])?.key ?? "";
  }
  const all = kept(SETS);
  const mineOf = (list: any): Set_[] => (Array.isArray(list) ? list.filter((s) => typeof s?.name === "string" && typeof s.tool === "string" && Array.isArray(s.pins)).slice(0, MOST_SETS).map((s) => ({ name: s.name.slice(0, 24), tool: s.tool, pins: s.pins.filter((k: any) => typeof k === "string").slice(0, MOST_PINS) })) : []);
  know(), (sets = mineOf(all?.[where()]));
  function save(next: Set_[]) { sets = next; const old = kept(SETS), rest = old && typeof old === "object" ? Object.entries(old).filter(([k]) => k !== where()).slice(-40) : []; keep(SETS, Object.fromEntries([...rest, ...(next.length ? [[where(), next]] : [])])); }
  /** Somebody else may want the place. Nothing that is pinned or in use is given up. */
  function spare(busy: (role: string) => boolean = () => false) {
    for (const role of [...seats.keys()]) {
      if (way(tool)?.role === role || way(held)?.role === role || pins.some((k) => way(k)?.role === role) || busy(role)) continue;
      // Where what somebody made goes with them, they stay for as long as there is any of it.
      if (people.roles.get(role)?.role.leaves === "go" && people.pieces.some((k) => k.by === HOST + "-" + role)) continue;
      release(role);
    }
  }
  function release(role: string) { seats.get(role)?.close(); seats.delete(role); }
  return {
    know, way, choice, release, spare, knows,
    /** The seat that is had already, and nothing is taken by asking. */
    had: (role: string) => (have.includes(role) ? seats.get(role) : undefined),
    /** The seat in this role, taken now if there is one. */
    seat(role: string): Pretended | undefined {
      const had = seats.get(role);
      if (had && people.players.get(had.id)?.here) return had;
      if (had) { had.join(); return people.players.get(had.id)?.here ? had : void release(role); }
      if (!people.roles.has(role)) return;
      const p = pretended(() => role, time, { id: HOST + "-" + role, person: HOST, name: "Host" });
      if (p.full) return void p.close();
      seats.set(role, p), know();
      return p;
    },
    look() { for (const k of pins) { const w = way(k); if (w) seats.get(w.role)?.look(); } },
    choose(key: string) { if (way(key)) tool = key; },
    hold(key: string) { held = key; },
    /** Beside the world, for the other hand. It answers what is in the way, if anything is. */
    pin(key: string): string {
      if (pins.includes(key)) { pins = pins.filter((k) => k !== key); return ""; }
      if (pins.length >= MOST_PINS) return `Room for ${MOST_PINS} beside the world. Put one away first.`;
      const w = way(key);
      if (!w || !this.seat(w.role)) return `${w?.card.name ?? "That role"} is full.`;
      pins = [...pins, key];
      // The same thing in both hands is one too many.
      if (tool === key) tool = ways.find((k) => k.key !== key && k.control.kind === "map" && k.free + +k.mine > 0)?.key ?? tool;
      return "";
    },
    remember() { const names = [way(tool)?.card.name, ...pins.map((k) => way(k)?.card.name)].filter(Boolean).join(" + ").slice(0, 24), next = { name: names, tool, pins }; save([...sets.filter((s) => s.name !== names), next].slice(-MOST_SETS)); return names; },
    recall(s: Set_): string { if (way(s.tool)) tool = s.tool; pins = []; let no = ""; for (const k of s.pins) if (way(k)) no = this.pin(k) || no; return no; },
    forget(s: Set_) { save(sets.filter((k) => k !== s)); },
    isMine: (id: string) => id.startsWith(HOST + "-"),
    /** The hands leave the world. What is beside it is kept, and everything else is free for others. */
    stand() { held = ""; for (const role of [...seats.keys()]) if (!pins.some((k) => way(k)?.role === role) && !(people.roles.get(role)?.role.leaves === "go" && people.pieces.some((k) => k.by === HOST + "-" + role))) release(role); },
    close() { for (const k of [...seats.keys()]) release(k); },
    get ways() { return ways; }, get tool() { return tool; }, get held() { return held; }, get now() { return held || tool; }, get pins() { return pins; }, get sets() { return sets; }, get have() { return have; },
  };
}
export type Hands = ReturnType<typeof handsOf>;
