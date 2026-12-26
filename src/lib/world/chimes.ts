// What it sounds like when a body lands. Every sound is a few tones that die
// away, as in a struck bar or a skin, so nothing has to be fetched.
export type Landing = { sounds: string; /** Which one it is, so that each has a tone of its own. */ index: number; /** How large it is, in the world. */ size: number; /** 0 to 1. */ force: number; loud: number; beat: boolean; /** Who it was, what it hit, where, and how many seconds ago. */ who?: Who };
export type Who = { id: string; index: number; on?: { id: string; index: number }; at: [number, number, number]; ago: number };
type Tone = { parts: [ratio: number, level: number, seconds: number][]; click: number; octave: number };
const tones: Record<string, Tone> = {
  glass: { parts: [[1, 1, 1.1], [2.76, 0.45, 0.55], [5.4, 0.22, 0.25], [8.93, 0.1, 0.12]], click: 0.12, octave: 5 },
  wood: { parts: [[1, 1, 0.22], [3.93, 0.35, 0.08], [9.2, 0.12, 0.04]], click: 0.35, octave: 4 },
  metal: { parts: [[1, 0.8, 1.8], [1.51, 0.4, 1.3], [2.41, 0.5, 1], [3.74, 0.32, 0.7], [5.12, 0.18, 0.4]], click: 0.2, octave: 4 },
  "a drum": { parts: [[1, 1, 0.3], [1.59, 0.5, 0.18], [2.14, 0.3, 0.12]], click: 0.4, octave: 2 },
};
/** Steps of a scale of seven that sound well in any order. */
export const kind = (scale: number[]) => (scale.length < 7 ? scale : (scale[2] === 3 ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).map((i) => scale[i]));
/** The tone of one body: its own place in the key, deeper when it is large. */
export function toneOf(l: Landing, root: number, scale: number[]): number {
  const steps = kind(scale),
    at = (l.index * 3) % (steps.length * 2),
    deep = Math.max(-1, Math.min(1, Math.round(Math.log2(0.16 / Math.max(0.02, l.size)) * 0.7)));
  return 12 * ((tones[l.sounds]?.octave ?? 4) + 1 + deep + Math.floor(at / steps.length)) + root + steps[at % steps.length];
}
const VOICES = 28;
export function chimes(ctx: AudioContext, to: () => AudioNode) {
  let ends: number[] = [],
    hiss: AudioBuffer | undefined;
  const taken = new Map<string, number>();
  /** `grid` answers when the next sixteenth is, in the time of the audio. */
  function land(l: Landing, root: number, scale: number[], grid: () => number | undefined): boolean {
    const t = tones[l.sounds],
      now = ctx.currentTime;
    if (!t || !l.loud || ctx.state !== "running") return false;
    const at = Math.max(now + 0.004, (l.beat ? grid() : undefined) ?? 0),
      tone = toneOf(l, root, scale),
      slot = tone + "/" + at.toFixed(2);
    for (const [k, end] of taken) if (end < now) taken.delete(k);
    ends = ends.filter((e) => e > now);
    // The same tone twice in the same moment is only louder, and a landslide is not a wall of noise.
    if (taken.has(slot) || ends.length >= VOICES || [...taken.keys()].filter((k) => k.endsWith("/" + at.toFixed(2))).length >= 5) return false;
    taken.set(slot, at + 0.05);
    const level = l.loud * (0.1 + 0.9 * l.force ** 1.5) * 0.16,
      out = new GainNode(ctx, { gain: level }),
      pan = new StereoPannerNode(ctx, { pan: Math.sin(l.index * 2.4) * 0.6 }),
      f = 440 * 2 ** ((tone - 69) / 12);
    out.connect(pan).connect(to());
    let last = 0.1;
    for (const [ratio, amount, seconds] of t.parts) {
      if (f * ratio > 16000) continue;
      const o = new OscillatorNode(ctx, { frequency: f * ratio }),
        g = new GainNode(ctx, { gain: 0 }),
        // Hard hits wake the high parts.
        a = amount * (ratio > 1 ? 0.3 + 0.7 * l.force : 1);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(a, at + 0.003);
      g.gain.setTargetAtTime(0, at + 0.003, seconds / 4);
      if (l.sounds === "a drum") (o.frequency.setValueAtTime(f * ratio * 1.5, at), o.frequency.exponentialRampToValueAtTime(f * ratio, at + 0.06));
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + seconds * 1.6);
      last = Math.max(last, seconds * 1.6);
    }
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    const n = new AudioBufferSourceNode(ctx, { buffer: hiss }),
      shape = new BiquadFilterNode(ctx, { type: "bandpass", frequency: Math.min(9000, f * 5), Q: 0.8 });
    n.connect(shape).connect(new GainNode(ctx, { gain: t.click * l.force })).connect(out);
    n.start(at);
    ends.push(at + last);
    setTimeout(() => pan.disconnect(), (at - now + last + 0.1) * 1000);
    return true;
  }
  return { land };
}
