// Plays a panel: from fingers, keys and wheels to everything they reach. The
// studio and Player share this, so a panel behaves the same in both.
import { cycleNow } from "../playback.svelte";
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import { find } from "../patch/graph";
import { pitch } from "../patch/hand";
import { eased, pickup, placeOf, reached, type Axis, type Control, type Dest } from "./panel";
import { actual, targetsOf, type Target } from "./reach";
import type { Hands } from "./hands";

type Moving = { d: Dest; t: Target; goal: number; now: number };
export function panelist(project: () => Project, music: Session, hands: Hands) {
  const targets = $derived(new Map(targetsOf(project(), music).map((t) => [t.to, t])));
  /** What is on its way somewhere. */
  const moving = new Map<string, Moving>(),
    /** Where each finger was last. A thumb that is held stands there and nowhere else. */
    held = new Map<string, { x: number; y: number }>(),
    wheels = new Map<string, { last?: number; caught: boolean; set?: number }>();
  let latched = $state<Record<string, boolean>>({}),
    /** A wheel that has been moved and has not met its value yet, by control. */
    waiting = $state<Record<string, number>>({}),
    learning = $state(""),
    timer: ReturnType<typeof setInterval> | undefined,
    then = 0;
  const key = (c: Control, i: number) => c.id + "/" + i;
  /** A finger is here now, 0 to 1 both ways and up is more. */
  function move(c: Control, at: { x?: number; y?: number }) {
    c.dests.forEach((d, i) => {
      const u = at[d.axis],
        t = targets.get(d.to);
      if (u === undefined || !t || t.moved) return;
      const goal = reached(d, u),
        k = key(c, i),
        m = moving.get(k);
      if (d.smooth <= 0.002) return void (moving.delete(k), t.set(goal));
      // Two controls that turn the same thing: the last one that was touched has it.
      for (const [o, other] of moving) if (o !== k && other.d.to === d.to) moving.delete(o);
      if (m && m.t.to === t.to) (m.goal = goal), (m.d = d), (m.t = t);
      else moving.set(k, { d, t, goal, now: t.get() ?? goal });
    });
  }
  function step() {
    const now = performance.now(),
      dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    for (const [k, m] of moving) {
      m.now = eased(m.now, m.goal, m.d.smooth, dt);
      (targets.get(m.d.to) ?? m.t).set(m.now);
      if (m.now === m.goal) moving.delete(k);
    }
  }
  /** Where the thumb stands: under the finger, and otherwise where the first thing it moves really is. */
  function thumb(c: Control): { x: number; y: number } {
    const h = held.get(c.id);
    if (h) return h;
    const of = (axis: Axis) => {
      for (const [i, d] of c.dests.entries()) {
        if (d.axis !== axis) continue;
        const t = targets.get(d.to);
        if (!t) continue;
        const going = moving.get(key(c, i)),
          v = going ? going.goal : (actual(t) ?? t.get());
        if (v !== undefined) return placeOf(d, v);
      }
      return c.home?.[axis === "x" ? 0 : 1] ?? 0.5;
    };
    return { x: of("x"), y: of("y") };
  }
  function grab(c: Control, at: { x: number; y: number }) {
    held.set(c.id, at);
    move(c, c.type === "xy" ? at : { y: at.y });
  }
  function letGo(c: Control) {
    if (!held.delete(c.id)) return;
    if (c.home) move(c, c.type === "xy" ? { x: c.home[0], y: c.home[1] } : { y: c.home[1] });
  }
  /** A button. One that stays is turned over, and any other is on for as long as it is held. */
  function press(c: Control, down: boolean) {
    if (c.stays) {
      if (!down) return;
      latched[c.id] = !on(c);
      move(c, { x: +latched[c.id], y: +latched[c.id] });
    } else {
      latched[c.id] = down;
      move(c, { x: +down, y: +down });
    }
  }
  /** Whether a button is on, by what it moves and not by what was pressed. */
  function on(c: Control): boolean {
    const d = c.dests[0],
      t = d && targets.get(d.to),
      v = t && !moving.size ? t.get() : undefined;
    if (!c.stays || !d || v === undefined || Math.abs(d.from - d.till) < 0.01) return !!latched[c.id];
    return placeOf(d, v) > 0.5;
  }
  /** The notes of one pad, counted from the lower left. */
  function notesOf(c: Control, i: number): number[] {
    const p = hands.patch(),
      n = p && c.play && find(p, c.play.node);
    return n ? c.play!.steps.map((s) => pitch(p, n, s + i, c.play!.octave)) : [];
  }
  const strike = (c: Control, finger: string, i: number, force: number) => {
    const p = hands.patch(),
      n = p && c.play && find(p, c.play.node);
    if (!n) return;
    if (n.type === "drums") hands.press(`${finger}/0`, n.id, 48, force, (c.play!.row + i) % 5);
    else notesOf(c, i).forEach((note, k) => hands.press(`${finger}/${k}`, n.id, note, force));
  };
  const lift = (finger: string) => {
    for (const h of hands.held()) if (h.id.startsWith(finger + "/")) hands.lift(h.id);
  };
  /** Everything goes back to nobody touching it. */
  function release() {
    hands.panic();
    const surface = project().surface;
    for (const c of surface?.controls ?? []) {
      if (held.has(c.id)) letGo(c);
      if (c.type === "button" && !c.stays && latched[c.id]) press(c, false);
    }
    held.clear();
  }
  /** A wheel or a fader on a controller. It takes hold when it passes where the value is. */
  function wheel(id: string, v: number): boolean {
    const p = project();
    if (learning) {
      const c = p.surface?.controls.find((k) => k.id === learning);
      for (const o of p.surface?.controls ?? []) if (o.midi === id) delete o.midi;
      if (c) c.midi = id;
      learning = "";
      wheels.delete(id);
    }
    const c = p.surface?.controls.find((k) => k.midi === id);
    if (!c) return false;
    if (c.type === "button") {
      const was = wheels.get(id)?.last ?? 0;
      wheels.set(id, { last: v, caught: true });
      if (v > 0.5 !== was > 0.5) press(c, v > 0.5);
      return true;
    }
    const s = wheels.get(id) ?? { caught: false },
      value = c.type === "glide" ? music.glideAt : thumb(c).y;
    // Somebody else has moved it since, so it has to be found again.
    if (s.caught && s.set !== undefined && Math.abs(value - s.set) > 0.04) s.caught = false;
    s.caught ||= pickup(s.last, v, value);
    s.last = v;
    if (s.caught) {
      s.set = v;
      delete waiting[c.id];
      if (c.type === "glide") music.nudge(v);
      else move(c, { y: v });
    } else waiting[c.id] = v;
    wheels.set(id, s);
    return true;
  }
  /** A keyboard on a cable plays the pads or the keys that ask for it. */
  function note(n: number, force: number): boolean {
    const c = project().surface?.controls.find((k) => k.play?.midi && k.play.node);
    if (!c) return false;
    if (force > 0) hands.press("midi" + n + "/0", c.play!.node, n + 12 * c.play!.octave, force, n % 5);
    else hands.lift("midi" + n + "/0");
    return true;
  }
  return {
    get targets() { return targets; },
    get waiting() { return waiting; },
    get learning() { return learning; },
    set learning(v) { learning = v; },
    move, thumb, grab, letGo, press, on, strike, lift, release, notesOf, wheel, note,
    holds: (id: string) => held.has(id),
    /** Where one of its destinations really is, for the marks on a control. */
    where(d: Dest) {
      const t = targets.get(d.to);
      return t && actual(t);
    },
    start() {
      then = performance.now();
      timer ??= setInterval(step, 12);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      moving.clear();
      release();
    },
    clock: cycleNow,
  };
}
export type Panelist = ReturnType<typeof panelist>;
