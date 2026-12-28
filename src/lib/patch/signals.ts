// How a sound moves a value in a picture: hits, steps, notes or loudness made
// into one number from 0 to 1. It remembers a little, so each cable has its own.
import type { How } from "./graph";
import type { Ev } from "./live";

export const ways: { how: How; label: string; blurb: string; fall: string }[] = [
  { how: "strike", label: "push", blurb: "Every hit pushes it away, and then it falls back.", fall: "falls back in" },
  { how: "step", label: "step", blurb: "Every hit moves it one step on. After four it begins again.", fall: "gets there in" },
  { how: "jump", label: "jump", blurb: "Every hit throws it to a new place.", fall: "gets there in" },
  { how: "pitch", label: "pitch", blurb: "High notes move it far and low notes hardly at all.", fall: "gets there in" },
  { how: "loud", label: "loudness", blurb: "It follows how loud the sound is in the mixer.", fall: "calms down in" },
];

type State = { /** On its way up to a strike. */ up?: boolean; at: number; cycle: number; v: number; goal: number; count: number; low: number; high: number };
export type Ask = {
  how: How;
  /** Seconds until most of it is over. */
  fall: number;
  /** Seconds on the way up. Without it a strike is there at once. */
  rise?: number;
  /** The value goes round, so the last step is not the same as the first. */
  round?: boolean;
  now: number;
  cycle: number;
  events: () => Ev[];
  height: (e: Ev) => number;
  /** How loud it is, 0 to 1. */
  loud: () => number;
};
export function follower() {
  const known = new Map<string, State>();
  function read(key: string, q: Ask): number {
    let s = known.get(key);
    if (!s) known.set(key, (s = { at: q.now, cycle: q.cycle, v: 0, goal: 0, count: 0, low: Infinity, high: -Infinity }));
    const dt = (q.now - s.at) / 1000;
    // Asked many times in a frame, it answers the same.
    if (dt < 0.004) return s.v;
    const since = s.cycle;
    s.at = q.now;
    s.cycle = q.cycle;
    const fresh = q.how !== "loud" && q.cycle > since && q.cycle - since < 0.5 ? q.events().filter((e) => e.s > since && e.s <= q.cycle) : [];
    const ease = (seconds: number) => 1 - Math.exp((-dt * 3) / seconds);
    if (q.how === "strike") {
      const hard = Math.max(0, ...fresh.map((e) => Math.min(1, Number(e.v?.velocity ?? 1))));
      if (q.rise) {
        if (hard > (s.up ? s.goal : s.v)) (s.goal = hard), (s.up = true);
        // It aims a little past the top, or it would never arrive.
        if (s.up && (s.v += (s.goal * 1.05 - s.v) * ease(q.rise)) >= s.goal) (s.v = s.goal), (s.up = false);
        else if (!s.up) s.v *= 1 - ease(q.fall);
        return s.v;
      }
      return (s.v = Math.max(s.v * (1 - ease(q.fall)), hard));
    }
    if (q.how === "loud") {
      s.goal = Math.max(0, Math.min(1, q.loud()));
      return (s.v += (s.goal - s.v) * ease(s.goal > s.v ? q.rise || 0.05 : q.fall));
    }
    if (fresh.length) {
      s.count++;
      if (q.how === "step") s.goal = (s.count % 4) / (q.round ? 4 : 3);
      // Each place is far from the last few, which pure chance would not promise.
      else if (q.how === "jump") s.goal = (s.count * 0.618034) % 1;
      else {
        const top = Math.max(...fresh.map(q.height));
        s.low = Math.min(s.low, top - 1);
        s.high = Math.max(s.high, top + 1, s.low + 12);
        s.goal = (top - s.low) / (s.high - s.low);
      }
    }
    return (s.v += (s.goal - s.v) * ease(q.fall));
  }
  return {
    read,
    /** Cables that are gone are forgotten. */
    keep: (keys: Set<string>) => {
      for (const k of known.keys()) if (!keys.has(k)) known.delete(k);
    },
  };
}
