// The voices of the lab: simple ones, so that a machine is heard before anything is
// connected to it. They have a sound card of their own, which goes on when the song is
// paused, and are gone when the lab closes. Nothing of this comes along in a recording.
export const MOST_VOICES = 48;
type Voice = { node: GainNode; ends: number; stops: (AudioScheduledSourceNode | undefined)[]; out: string };
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export class Trial {
  ctx?: AudioContext;
  private all: GainNode | undefined;
  private noise: AudioBuffer | undefined;
  private voices: Voice[] = [];
  /** Audio seconds minus the seconds of the page. */
  private off = -Infinity;
  loud = 0.5;
  /** Called from a finger or a key, as Safari wants it. */
  wake() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      const limit = new DynamicsCompressorNode(this.ctx, { threshold: -9, ratio: 12, attack: 0.002, release: 0.12, knee: 4 });
      this.all = new GainNode(this.ctx, { gain: this.loud });
      this.all.connect(limit).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate / 2, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0, x = 1; i < d.length; i++) ((x = (Math.imul(x, 1103515245) + 12345) | 0), (d[i] = (x >> 16) / 32768));
    }
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
  }
  get on() { return this.ctx?.state === "running"; }
  /** Between a note that is asked for now and the speakers, in milliseconds. */
  get late() { return this.ctx ? (this.ctx.baseLatency + ((this.ctx as any).outputLatency || 0)) * 1000 : 0; }
  volume(v: number) {
    this.loud = v;
    if (this.ctx) this.all!.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
  }
  /** A moment of the page as a moment of the sound card. The card tells its time in steps, so the latest it has said is the truest. */
  private when(page: number) {
    const now = this.ctx!.currentTime - performance.now() / 1000;
    if (now > this.off || this.off - now > 0.1) this.off = now;
    return Math.max(this.ctx!.currentTime, page + this.off);
  }
  /** `page` is in seconds of `performance.now`. */
  play(kind: string, out: string, page: number, note: number, force: number, long: number, cut = false) {
    if (!this.ctx || !this.all || !this.on || force <= 0) return;
    const c = this.ctx, t = this.when(page), end = t + Math.max(0.03, long);
    this.voices = this.voices.filter((v) => v.ends > c.currentTime);
    if (cut) for (const v of this.voices) if (v.out === out) this.end(v, t, 0.012);
    if (this.voices.length >= MOST_VOICES) this.end(this.voices.shift()!, c.currentTime, 0.02);
    const amp = new GainNode(c, { gain: 0 }), g = amp.gain, stops: Voice["stops"] = [], f = hz(Math.max(0, Math.min(127, note)));
    amp.connect(this.all);
    let ends = end + 0.2;
    const osc = (type: OscillatorType, freq: number, to: AudioNode | AudioParam = amp, much = 1) => {
      const o = new OscillatorNode(c, { type, frequency: freq }), m = new GainNode(c, { gain: much });
      o.connect(m).connect(to as AudioNode);
      stops.push(o);
      return { o, m };
    }, hiss = (type: BiquadFilterType, freq: number, much: number, q = 0.7) => {
      const n = new AudioBufferSourceNode(c, { buffer: this.noise!, loop: true });
      n.connect(new BiquadFilterNode(c, { type, frequency: freq, Q: q })).connect(new GainNode(c, { gain: much })).connect(amp);
      stops.push(n);
    }, dies = (fast: number, peak: number) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak * force, t + 0.002); g.setTargetAtTime(0, t + 0.003, fast); ends = t + fast * 7; },
      holds = (rise: number, peak: number, hold: number, fall: number) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak * force, t + rise); g.setTargetAtTime(peak * force * hold, t + rise, 0.15); g.setTargetAtTime(0, Math.max(end, t + rise), fall); ends = Math.max(end, t + rise) + fall * 6; };
    if (kind === "kick") { const { o } = osc("sine", 50); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09); dies(0.09, 0.95); }
    else if (kind === "snare") { osc("triangle", 190, amp, 0.45); hiss("highpass", 1500, 0.6); dies(0.055, 0.6); }
    else if (kind === "hat") { hiss("highpass", 7500, 0.8); dies(0.02, 0.5); }
    else if (kind === "wood") { const { o } = osc("sine", 820); o.frequency.exponentialRampToValueAtTime(760, t + 0.03); osc("triangle", 1410, amp, 0.3); dies(0.028, 0.6); }
    else if (kind === "bass") {
      const low = new BiquadFilterNode(c, { type: "lowpass", frequency: 260 + 900 * force, Q: 2 });
      low.connect(amp);
      low.frequency.setTargetAtTime(220, t, 0.12);
      osc("sawtooth", f, low, 0.6); osc("sine", f, low, 0.7); holds(0.004, 0.6, 0.6, 0.05);
    } else if (kind === "soft") { osc("triangle", f, amp, 0.7); osc("sine", f * 1.003, amp, 0.6); holds(0.06, 0.32, 0.8, 0.14); }
    else if (kind === "pluck") {
      const low = new BiquadFilterNode(c, { type: "lowpass", frequency: Math.min(9000, f * (3 + 7 * force)), Q: 1 });
      low.connect(amp);
      low.frequency.setTargetAtTime(f * 1.2, t, 0.06);
      osc("sawtooth", f, low, 0.8); dies(Math.min(0.5, 0.09 + long * 0.35), 0.5);
    } else {
      // Glass and bell: one tone that shakes another.
      const bell = kind === "bell", { o } = osc("sine", f), { m } = osc("sine", f * (bell ? 3.53 : 2), o.frequency, f * (bell ? 2.2 : 1.1) * force);
      m.gain.setTargetAtTime(0, t, bell ? 0.18 : 0.05);
      if (bell) dies(0.32, 0.36); else holds(0.003, 0.42, 0.35, 0.11);
    }
    for (const s of stops) (s!.start(t), s!.stop(ends));
    stops[0]!.onended = () => amp.disconnect();
    this.voices.push({ node: amp, ends, stops, out });
  }
  private end(v: Voice, t: number, long: number) {
    try {
      const at = Math.max(t, this.ctx!.currentTime);
      if ((v.node.gain as any).cancelAndHoldAtTime) (v.node.gain as any).cancelAndHoldAtTime(at); else v.node.gain.cancelScheduledValues(at);
      v.node.gain.setTargetAtTime(0, at, long / 3);
      for (const s of v.stops) s?.stop(at + long * 2);
    } catch {}
    v.ends = Math.min(v.ends, t + long * 2);
  }
  /** Silence, also for what is on its way. */
  hush(out?: string) {
    if (!this.ctx) return;
    for (const v of this.voices) if (!out || v.out === out) this.end(v, this.ctx.currentTime, 0.015);
    this.voices = this.voices.filter((v) => v.ends > this.ctx!.currentTime);
  }
  close() {
    this.hush();
    const c = this.ctx;
    this.ctx = this.all = undefined;
    if (c) setTimeout(() => void c.close().catch(() => {}), 60);
  }
}
