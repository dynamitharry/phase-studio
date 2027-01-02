// What somebody writes, heard in their own telephone and nowhere else. The notes and their time
// are those of the song. The sound is made here, out of waves, and says so.
import { heardOf, type Ear, type Struck } from "$lib/together/play";
import type { Source } from "$lib/together/wire";

/** How far ahead notes are handed over, and how often. A page in the background gets no more than that. */
const AHEAD = 0.14, EACH = 40;
export type Listening = ReturnType<typeof listening>;
export function listening(o: { ear: () => Ear | undefined; sources: () => Source[]; data: (id: string) => Record<string, any> | undefined; /** The place in the song, in bars, or nothing when it stands still. */ place: () => number | undefined; cps: () => number }) {
  let ctx: AudioContext | undefined, out: GainNode | undefined, hiss: AudioBuffer | undefined, timer: ReturnType<typeof setInterval> | undefined,
    on = $state(false), why = $state(""),
    /** Until where the notes have been handed over, in bars. */
    done = 0, last = 0,
    /** A time of its own, for when the song stands still. */
    own = { at: 0, from: 0 };
  const now = () => o.place() ?? own.at + (ctx!.currentTime - own.from) * o.cps();
  const voices = new Set<{ end: number; stop: () => void }>();
  function wave(at: number, hz: number, type: OscillatorType, to: AudioNode, end: number, v: { fm?: number; slide?: number }) {
    const w = new OscillatorNode(ctx!, { type, frequency: hz });
    if (v.slide) w.frequency.setValueAtTime(hz * v.slide, at), w.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
    if (v.fm) { const m = new OscillatorNode(ctx!, { frequency: hz }), much = new GainNode(ctx!, { gain: hz * v.fm }); m.connect(much).connect(w.frequency), m.start(at), m.stop(end); }
    w.connect(to), w.start(at), w.stop(end);
    return w;
  }
  function noise(at: number, to: AudioNode, end: number) {
    if (!hiss) { hiss = ctx!.createBuffer(1, ctx!.sampleRate, ctx!.sampleRate); const x = hiss.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const n = new AudioBufferSourceNode(ctx!, { buffer: hiss, loop: true });
    n.connect(to), n.start(at, Math.random() * 0.9), n.stop(end);
    return n;
  }
  function strike(k: Struck, at: number, seconds: number, ear: Ear) {
    if (voices.size > 40) return;
    const env = new GainNode(ctx!, { gain: 0 }), [a, d, s, r] = ear.as === "synth" ? (ear.shape ?? [0.01, 0.15, 0.4, 0.15]) : ([0.001, [0.22, 0.14, 0.12, 0.04, 0.25][k.row ?? 0] ?? 0.12, 0, 0.03] as const),
      top = k.force * (ear.as === "synth" ? (ear.level ?? 0.4) / Math.sqrt(k.notes.length || 1) : 0.5), off = ear.as === "synth" ? Math.max(a + 0.01, seconds) : a + d, end = at + off + r + 0.02;
    env.gain.setValueAtTime(0, at), env.gain.linearRampToValueAtTime(top, at + a), env.gain.setTargetAtTime(top * s, at + a, Math.max(0.005, d / 3)), env.gain.setTargetAtTime(0, at + off, Math.max(0.005, r / 4));
    let to: AudioNode = env, last: AudioScheduledSourceNode | undefined;
    const shaped = (type: BiquadFilterType, hz: number) => { const f = new BiquadFilterNode(ctx!, { type, frequency: hz }); f.connect(env); return f; };
    if (ear.as === "synth") {
      if (ear.cutoff) to = shaped("lowpass", ear.cutoff);
      if (ear.wave === "noise") last = noise(at, to, end);
      else for (const n of k.notes.slice(0, 8)) last = wave(at, 440 * 2 ** ((n - 69) / 12), (ear.wave === "supersaw" ? "sawtooth" : (ear.wave ?? "triangle")) as OscillatorType, to, end, { fm: ear.fm });
    } else if (ear.as === "pads") last = wave(at, 170 * 2 ** ((k.row ?? 0) / 5), "triangle", env, end, { slide: 1.6 });
    else if (k.row === 0) last = wave(at, 52, "sine", env, end, { slide: 3 });
    else last = noise(at, shaped(k.row! > 2 ? "highpass" : "bandpass", [0, 1800, 1300, 8000, 7000][k.row!]), end);
    env.connect(out!);
    const voice = { end, stop: () => { env.gain.cancelScheduledValues(0), env.gain.setTargetAtTime(0, ctx!.currentTime, 0.01); last?.stop(ctx!.currentTime + 0.05); } };
    voices.add(voice);
    if (last) last.onended = () => { voices.delete(voice), env.disconnect(); };
  }
  function look() {
    const ear = o.ear();
    if (!ctx || !ear) return stop();
    if (ctx.state !== "running") return;
    const at = now(), cps = o.cps();
    // The song went somewhere else, or stood still: nothing that has gone by is played after all.
    if (Math.abs(at - last) > 0.3 * Math.max(1, cps) || at < last - 0.05) { for (const v of voices) v.stop(); done = at; }
    last = at;
    const to = at + AHEAD * cps;
    if (to <= done) return;
    const from = Math.max(done, at - 0.02 * cps);
    done = to;
    for (const k of heardOf(o.sources(), o.data, ear, from, to)) strike(k, Math.max(ctx.currentTime, ctx.currentTime + (k.at - at) / cps), k.long / cps, ear);
  }
  function stop() {
    clearInterval(timer), (timer = undefined);
    on = false;
    for (const v of voices) v.stop();
    const c = ctx;
    setTimeout(() => { if (!on && c?.state === "running") void c.suspend(); }, 120);
  }
  return {
    get on() { return on; },
    get why() { return why; },
    /** Has to come from a finger: a telephone makes no sound before that. */
    async start() {
      why = "";
      try {
        if (!ctx) { ctx = new AudioContext({ latencyHint: "interactive" }); out = new GainNode(ctx, { gain: 0.8 }); out.connect(new DynamicsCompressorNode(ctx, { threshold: -12 })).connect(ctx.destination); }
        on = true;
        await ctx.resume();
        if (ctx.state !== "running") throw new Error();
      } catch { on = false; why = "This telephone did not let the page make a sound. Press once more."; return; }
      if (!on) return;
      own = { at: 0, from: ctx.currentTime }, (last = done = now());
      timer ??= setInterval(look, EACH);
    },
    stop,
    /** For a test: how much is heard just now. */
    get voices() { return voices.size; },
  };
}
