// Plays the pads by hand, beside the music. A pad goes through the same code as
// in the patch, so it sounds the same under a finger as in the pattern.
import { superdough } from "@strudel/web";
import { atOnce, ctx, repl, tuned } from "../engine";
import { run } from "../patch/live";
import { BRIEF, LONGEST, byHand, fade, onTime, type Handle } from "../patch/sound/preview";
import { padCode, type Pad } from "./kit";
import { heardAs } from "./store";

/** Beside the one that Sound Lab uses. */
export const ORBIT = 62;
type Held = { pad: number; p: Pad; gone: boolean; at: number; handles: Handle[] };
export function fingers(loud: () => number = () => 1, moved: () => number = () => 0) {
  const known = new Map<string, Promise<any>>(),
    held = new Map<string, Held>(),
    /** What was struck last in each group, and may still ring. */
    last = new Map<string, Held>();
  let turn = 0;
  const written = (p: Pad, i: number) => {
    const code = "note(36)" + padCode({ ...p, group: "nothing" }, i, "hand");
    let made = known.get(code);
    if (!made) {
      if (known.size > 64) known.clear();
      known.set(code, (made = run(code)));
    }
    return made;
  };
  const shut = (h: Held, long: number) => {
    for (const one of h.handles) fade(one, long);
    h.handles = [];
  };
  async function press(id: string, p: Pad, pad: number, force = 0.9, up = 0) {
    lift(id);
    if (!p.sound) return;
    const mine = turn,
      h: Held = { pad, p, gone: false, at: performance.now(), handles: [] },
      group = p.group === "nothing" ? "" : p.group === "itself" ? "p" + pad : p.group,
      before = last.get(group);
    held.set(id, h);
    if (group) {
      last.set(group, h);
      // Keys on one pad are chords for as long as they are held together.
      if (before && !(before.pad === pad && [...held.values()].includes(before))) shut(before, 0.012), (before.at = -Infinity);
    }
    if (ctx.state !== "running") {
      await ctx.resume().catch(() => {});
      if (h.at !== -Infinity) h.at = performance.now() + 6000;
    }
    await tuned();
    const [made] = await Promise.all([written(p, pad).catch(() => undefined), heardAs(p.sound)]);
    if (!made?.queryArc || mine !== turn || h.at === -Infinity || (h.gone && performance.now() - h.at > 250)) return;
    const cps = repl?.scheduler?.cps || 0.5,
      at = atOnce(),
      // A held one sounds until it is let go, or until its part of the recording is over.
      long = p.way === "once" ? 1 : p.way === "held" && p.to - p.from < 1 ? Math.min(LONGEST, p.span ? p.span / cps : p.secs ? ((p.to - p.from) * p.secs) / 2 ** ((p.tune + up + moved()) / 12) : LONGEST) : LONGEST;
    await Promise.all(
      made.queryArc(0, 1, { _cps: cps }).filter((e: any) => e.hasOnset()).map((e: any) => {
        const { clip: _, color: __, ...v } = e.value,
          c = repl?.scheduler?.now?.() ?? 0;
        return (superdough as any)({ ...v, ...(p.way === "once" ? {} : { clip: 1 }), note: 36 + p.tune + up + moved(), gain: v.gain * loud(), velocity: force, orbit: ORBIT, s: byHand(p.sound), phaseCatch: h.handles }, at, long, cps, c > 0 ? c : at * cps).catch(() => {});
      }),
    );
    if (h.at === -Infinity || mine !== turn) return shut(h, 0.012);
    if (h.gone && p.way !== "once") await onTime(), shut(h, Math.max(BRIEF / 3, p.fade));
  }
  function lift(id: string) {
    const h = held.get(id);
    if (!h) return;
    held.delete(id);
    h.gone = true;
    // One that plays to its end does so, whatever the finger does.
    if (h.p.way !== "once") shut(h, Math.max(0.012, h.p.fade));
  }
  function silence() {
    turn++;
    for (const h of new Set([...held.values(), ...last.values()])) (h.gone = true), (h.at = -Infinity), shut(h, 0.012);
    held.clear();
    last.clear();
  }
  return { press, lift, silence };
}
export type Fingers = ReturnType<typeof fingers>;
