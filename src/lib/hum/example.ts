// A voice that nobody has, for whoever wants to see what happens before singing.
const TUNE: [key: number | null, long: number][] = [
  [57, 4], [60, 2], [64, 4], [62, 2], [60, 4],
  [62, 3], [60, 3], [57, 2], [55, 6], [null, 2],
  [57, 4], [60, 2], [64, 4], [67, 2], [65, 4],
  [64, 3], [62, 3], [60, 2], [57, 6], [null, 2],
];
/** The rooms in a throat that make an "ah", and how wide they are. */
const AH = [[640, 110, 1], [1100, 140, 0.55], [2500, 220, 0.2]];
export function madeUp(rate: number): { sound: Float32Array; rate: number } {
  const bpm = 92,
    step = 15 / bpm,
    sound = new Float32Array(Math.round((TUNE.reduce((n, [, l]) => n + l, 0) * step + 0.8) * rate));
  let seed = 5,
    at = 0.3,
    phase = 0,
    was: number | undefined;
  const chance = () => (((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % 1e6) / 1e6;
  for (const [key, long] of TUNE) {
    const from = Math.round((at + (chance() - 0.5) * 0.02) * rate),
      many = Math.round(long * step * 0.9 * rate),
      wrong = -0.15 + (chance() - 0.5) * 0.2;
    at += long * step;
    if (key === null) {
      was = undefined;
      continue;
    }
    for (let i = 0; i < many; i++) {
      const t = i / rate,
        pitch = key + wrong + ((was ?? key - 1) - key) * Math.exp(-t / 0.02) + (t > 0.25 ? 0.22 * Math.sin(2 * Math.PI * 5.2 * t) : 0),
        hz = 440 * 2 ** ((pitch - 69) / 12),
        open = Math.min(1, t / 0.07);
      phase += hz / rate;
      let v = 0;
      for (let h = 1; h * hz < 4000; h++) {
        const f = h * hz,
          room = AH.reduce((s, [mid, wide, much]) => s + much / (1 + ((f - mid) / wide) ** 2), 0.03);
        // It begins as an "m", with the mouth shut.
        v += (Math.sin(2 * Math.PI * h * phase) / h ** 0.6) * (room * open + (h < 3 ? 0.4 / h : 0) * (1 - open * 0.7));
      }
      sound[from + i] += v * 0.22 * Math.min(1, t / 0.03) * Math.min(1, (many - i) / rate / 0.05);
    }
    was = key;
  }
  return { sound, rate };
}
