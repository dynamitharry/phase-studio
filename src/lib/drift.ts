import { modes } from "./visuals";

// Drift: the display wanders between the scenes you have picked.
export const intervals = [
  { label: "30 s", seconds: 30 },
  { label: "1 min", seconds: 60 },
  { label: "2 min", seconds: 120 },
  { label: "5 min", seconds: 300 },
];
/** Suggested first selection: the scenes made to be left running. */
export const suggested = [
  "Silk",
  "Monolith",
  "Cathedral",
  "Night Drive",
  "Neon District",
  "Galaxy",
  "Singularity",
  "Wyrm",
  "Regina",
  "Hart",
  "Leviathan",
  "Specimen",
  "Rhizome",
  "Medusa",
  "Aurora",
  "Flock",
];
export type Drift = { on: boolean; seconds: number; picks: string[] };

export function loadDrift(): Drift {
  try {
    const v = JSON.parse(localStorage.getItem("phase-drift") || "{}");
    return {
      on: v.on === true,
      seconds: intervals.some((i) => i.seconds === v.seconds) ? v.seconds : 60,
      picks: Array.isArray(v.picks)
        ? modes.filter((m) => v.picks.includes(m))
        : [...suggested],
    };
  } catch {
    return { on: false, seconds: 60, picks: [...suggested] };
  }
}
export function saveDrift(value: Drift) {
  try {
    localStorage.setItem("phase-drift", JSON.stringify(value));
  } catch {}
}

/** Deals scenes from a shuffled pile, so each is seen once before any returns. */
export function dealer() {
  let pile: string[] = [];
  return (picks: string[], current: string) => {
    const open = picks.filter((m) => m !== current);
    pile = pile.filter((m) => open.includes(m));
    if (!pile.length) {
      pile = [...open];
      for (let i = pile.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
    }
    return pile.pop();
  };
}
