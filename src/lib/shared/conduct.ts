// What the one who leads holds in their hands: a few controls for the whole performance, with names,
// ranges and a place to come home to. Which they are is saved with the song. Where somebody has
// put them while it plays is not, unless they ask for it.
import type { Kind } from "../patch/modules";

/** What a control can reach without a cable. Everything else is reached with one, as in the rest of the patch. */
export const reaches = {
  "": { title: "what its cable leads to", says: "Connect it to a knob in the patch" },
  tempo: { title: "the tempo", says: "How fast everything goes. In the middle it is as it was written" },
  strength: { title: "how strong people are", says: "How hard everything that people do is played" },
} as const;
export type Reach = keyof typeof reaches;
export type Steer = {
  id: string;
  name: string;
  /** What it changes, in plain words. */
  says: string;
  /** How far it goes, of all that there is: 0 to 1. */
  low: number;
  high: number;
  /** Where it is when nobody has touched it, and where it goes home to. Between low and high. */
  home: number;
  /** Seconds to follow a hand. */
  smooth: number;
  reach: Reach;
};
export type Conduct = { version: 1; steers: Steer[] };
export const MOST_STEERS = 8;
/** As slow and as fast as a hand can make the song, of what it was written in. */
export const PACE: [number, number] = [0.6, 1.4];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const steer = (more: Partial<Steer> = {}): Steer => ({ id: "s1", name: "Intensity", says: "More or less of it", low: 0, high: 1, home: 0.5, smooth: 0.4, reach: "", ...more });
export const firstConduct = (): Conduct => ({ version: 1, steers: [steer()] });
export const steerExits = (c: Conduct): { id: string; name: string; kind: Kind }[] => c.steers.map((s) => ({ id: s.id, name: s.name, kind: "mod" }));
export const paceOf = (v: number) => (v < 0.5 ? PACE[0] + (1 - PACE[0]) * v * 2 : 1 + (PACE[1] - 1) * (v - 0.5) * 2);
/** An id that no other control here has. */
export function newSteer(c: Conduct): Steer { let n = 1; while (c.steers.some((s) => s.id === "s" + n)) n++; return steer({ id: "s" + n, name: "Control " + n, says: "" }); }

/** From a file that anybody may have written. */
export function cleanedConduct(raw: any): Conduct {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.steers)) return firstConduct();
  const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or),
    word = (v: any, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, most) : ""), seen = new Set<string>();
  return { version: 1, steers: raw.steers.filter((s: any) => typeof s?.id === "string" && /^[a-z][a-z0-9]{0,11}$/.test(s.id) && !seen.has(s.id) && seen.add(s.id)).slice(0, MOST_STEERS).map((s: any): Steer => {
    const a = num(s.low, 0, 1, 0), b = num(s.high, 0, 1, 1), low = Math.min(a, b), high = Math.max(a, b);
    return { id: s.id, name: word(s.name, 24).trim() || "Control", says: word(s.says, 80), low, high, home: num(s.home, low, high, clamp(0.5, low, high)), smooth: num(s.smooth, 0, 4, 0.4), reach: typeof s.reach === "string" && Object.hasOwn(reaches, s.reach) ? s.reach : "" };
  }) };
}
