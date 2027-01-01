// Four bars that nobody has recorded, for whoever wants to cut something up at once.
import { dice } from "./flips";
export function madeUp(rate: number): { sides: Float32Array[]; rate: number } {
  const bpm = 88,
    beat = 60 / bpm,
    many = Math.round((16 * beat + 0.2) * rate),
    sides = [new Float32Array(many), new Float32Array(many)];
  const throwing = dice(9),
    noise = () => throwing() * 2 - 1,
    put = (at: number, long: number, pan: number, f: (t: number) => number) => {
      const a = Math.round(at * beat * rate),
        end = Math.min(many, a + Math.round(long * rate));
      for (let i = Math.max(0, a); i < end; i++) {
        const t = (i - a) / rate,
          v = f(t) * Math.min(1, (end - i) / rate / 0.01);
        (sides[0][i] += v * (1 - pan)), (sides[1][i] += v * pan);
      }
    },
    hz = (k: number) => 440 * 2 ** ((k - 69) / 12),
    sin = (x: number) => Math.sin(2 * Math.PI * x);
  const keys = (at: number, notes: number[], long: number, loud: number) =>
    notes.forEach((k, i) => put(at + i * 0.012, long * beat, 0.35 + i * 0.1, (t) => {
      const f = hz(k);
      return loud * Math.exp(-t * 1.9) * sin(f * t + 0.35 * Math.exp(-t * 7) * sin(f * 14 * t) + 0.5 * Math.exp(-t * 2.5) * sin(f * t)) * Math.min(1, t / 0.004) * (1 + 0.18 * sin(4.6 * t));
    }));
  const bass = (at: number, k: number, long: number) => put(at, long * beat, 0.5, (t) => 0.3 * Math.min(1, t / 0.006) * (sin(hz(k) * t) + 0.3 * sin(hz(k) * 2 * t) * Math.exp(-t * 6)) * Math.exp(-t * 1.2)),
    kick = (at: number) => put(at, 0.3, 0.5, (t) => 0.75 * Math.exp(-t * 13) * sin(50 * t + 3.2 * (1 - Math.exp(-t * 34)))),
    snare = (at: number, loud = 1) => put(at, 0.22, 0.52, (t) => loud * (0.34 * noise() * Math.exp(-t * 19) + 0.3 * sin(188 * t) * Math.exp(-t * 26)));
  let was = 0;
  const hat = (at: number, loud: number) => put(at, 0.06, 0.64, (t) => {
    const n = noise(),
      v = n - was;
    was = n;
    return loud * 0.11 * v * Math.exp(-t * 62);
  });
  const chords = [[57, 60, 64, 67, 71], [55, 59, 62, 65, 69], [53, 57, 60, 64, 67], [52, 56, 59, 62, 67]],
    low = [45, 43, 41, 40];
  for (let bar = 0; bar < 4; bar++) {
    const b = bar * 4;
    keys(b, chords[bar], 2.4, 0.13), keys(b + 2.5, chords[bar].slice(1), 1.3, 0.09);
    bass(b, low[bar], 1.3), bass(b + 1.5, low[bar] + 12, 0.4), bass(b + 2.5, low[bar], 0.8), bass(b + 3.5, low[bar] + 7, 0.45);
    kick(b), kick(b + 1.75), kick(b + 2.5);
    snare(b + 1), snare(b + 3), snare(b + 3.75, bar % 2 ? 0.4 : 0.15);
    for (let i = 0; i < 8; i++) hat(b + i / 2 + (i % 2 ? 0.06 : 0), i % 2 ? 0.7 : 1);
  }
  // A horn answers, and the needle lies in the groove.
  for (const [at, k, long] of [[3, 76, 0.5], [3.5, 79, 1.4], [7.5, 78, 0.5], [8, 76, 1.5], [11, 74, 0.5], [11.5, 72, 1.3], [14.5, 71, 1.4]])
    put(at, long * beat, 0.42, (t) => {
      let v = 0;
      for (let h = 1; h < 7; h++) v += (sin(h * (hz(k) * t + 0.006 * sin(5.4 * t) * hz(k) * 0.16)) / h) * Math.min(1, t / (0.02 + h * 0.012));
      return 0.085 * v * Math.exp(-t * 0.8);
    });
  for (const s of sides) for (let i = 0; i < many; i++) s[i] = s[i] * 0.8 + noise() * 0.0016 + (noise() > 0.99996 ? 0.05 * noise() : 0);
  return { sides, rate };
}
