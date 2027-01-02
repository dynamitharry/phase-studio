// Movements of the faders and effects in the mixer. Plain data, kept with the rest of a song.
/** A movement that goes round: sixteen values for so many bars. */
export type Curve = { points: number[]; bars: number };
export const drawable = ["Volume", "Cutoff", "Room", "Delay", "Drive"] as const;
export type Curves = Record<string, Partial<Record<(typeof drawable)[number], Curve>>>;
/** What it stands at, at a place in the song. Between two points it is on its way from one to the other. */
export function curveAt(c: Curve, place: number): number {
  const at = ((((place / c.bars) % 1) + 1) % 1) * c.points.length, i = Math.floor(at) % c.points.length;
  return c.points[i] + (c.points[(i + 1) % c.points.length] - c.points[i]) * (at - Math.floor(at));
}
export const sameCurve = (a?: Curve, b?: Curve) => a === b || (!!a && !!b && a.bars === b.bars && a.points.length === b.points.length && a.points.every((v, i) => Math.abs(v - b.points[i]) < 1e-4));
