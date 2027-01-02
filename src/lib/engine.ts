import * as S from "@strudel/web";
import { discover, route } from "./tracks";
import "./motionlab/runtime";
// Music, not a ringtone: it sounds on a tablet that is set to silent.
const session = (globalThis.navigator as any)?.audioSession;
if (session) session.type = "playback";
const CALM = "phase-audio-calm";
/** This browser once lost sound with the shortest buffer, and has a longer one since. */
const calm = () => {
  try {
    return localStorage.getItem(CALM) === "1";
  } catch {
    return false;
  }
};
// As short a way to the speakers as the computer can do. A key that is pressed is
// heard a third sooner than with the usual one.
export const ctx: AudioContext = new AudioContext({ latencyHint: calm() ? "interactive" : 0 });
/** Seconds of sound that have been lost, where the browser tells. */
const lost = (): number => (ctx as any).playbackStats?.underrunDuration ?? 0;
let before: number | undefined;
function watch() {
  if (ctx.state !== "running" || document.hidden) return void (before = undefined);
  const now = lost();
  // One slip is a computer that was busy. Many are a buffer that is too short, from the next visit.
  if (before !== undefined && now - before > 0.06 && !calm())
    try {
      localStorage.setItem(CALM, "1");
    } catch {}
  before = now;
}

// --- at once ----------------------------------------------------------------
const clockOf = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "currentTime")?.get;
let still: number | undefined, after: MessageChannel | undefined;
if (clockOf) {
  Object.defineProperty(ctx, "currentTime", { configurable: true, get: () => still ?? clockOf.call(ctx) });
  after = new MessageChannel();
  after.port1.onmessage = () => (still = undefined);
}
/** The nearest time that a sound can begin. Until this turn of the browser is over
 *  the clock stands still, since Strudel throws away a note whose time goes by
 *  while it is being built. */
export function atOnce(): number {
  if (still === undefined && after) {
    still = ctx.currentTime;
    after.port2.postMessage(0);
  }
  return ctx.currentTime + Math.max(0.003, Math.min(0.006, ctx.baseLatency || 0));
}
/** Seconds from the sound to the ear. Headphones without a cable can take a fifth of a second. */
export const far = (): number => Math.max(0, (ctx as any).outputLatency || 0);
// A fixed stereo destination can report zero configurable channels in WebKit.
function ensureStereo() {
  if (ctx.destination.maxChannelCount === 0)
    Object.defineProperties(ctx.destination, {
      maxChannelCount: { value: 2 },
      channelCount: { writable: true, value: 2 },
    });
}
export function reset() {
  ensureStereo();
  output.reset();
}
export let output: any;
export let repl: any;
const faders = new WeakMap<object, GainNode>(),
  exits = new WeakMap<GainNode, GainNode>(),
  drys = new WeakMap<GainNode, GainNode>();
/** Where a recording can listen to the tracks one by one. */
export const ways = {
  /** What a room does with one track, by the fader of the track. */
  strips: new Map<GainNode, GainNode>(),
  /** What comes back from a room that all of them share. */
  room: undefined as GainNode | undefined,
  /** Somebody records, and wants to know of tracks before they sound. */
  look: undefined as ((tracks?: { name: string; orbit: number }[]) => void) | undefined,
  /** The volume of the whole mix, once more, for the tracks by themselves. */
  loud: undefined as AudioParam | undefined,
};
/** Sounds that keep quiet for a moment, whatever the music says. */
export const hushed = new Set<string>();
/** Everything that is played, just before it sounds. */
export const scheduled = new Set<(hap: any, time: number, cps: number, by?: "world") => void>();
/** The volume of one orbit. It has a node of its own, since Strudel moves the
 *  orbit's own gain when something ducks it. */
export function fader(orbit: number): GainNode {
  const o = output.getOrbit(orbit, [0, 1]);
  let node = faders.get(o);
  if (!node) {
    node = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
    o.output.disconnect();
    o.output.connect(node);
    const out = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
    node.connect(out);
    output.output.connectToDestination(out, [0, 1]);
    exits.set(node, out);
    // The notes meet here, before the echo, the reverb and the fader of the track.
    const sum = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
    sum.connect(o.summingNode);
    o.connectToOutput = (voice: AudioNode) => voice.connect(sum);
    drys.set(node, sum);
    faders.set(o, node);
  }
  return node;
}
/** Where one orbit leaves for the whole mix. A room can take the sound another way. */
export const exit = (orbit: number): GainNode => exits.get(fader(orbit))!;
/** The notes of one orbit, before anything is done to all of them. */
export const dry = (orbit: number): GainNode => drys.get(fader(orbit))!;
const gates = new WeakMap<GainNode, GainNode>();
/** What one orbit plays from `at` and for so long goes round and round, until it is let go. The song goes on beneath, and is where it would have been. */
export function looped(orbit: number, at: number, long: number): (now?: boolean) => void {
  const sum = dry(orbit), to = output.getOrbit(orbit, [0, 1]).summingNode as AudioNode, two = { channelCount: 2, channelCountMode: "explicit" } as const, FADE = 0.004;
  let through = gates.get(sum);
  if (!through) {
    gates.set(sum, (through = new GainNode(ctx, two)));
    sum.connect(through).connect(to), sum.disconnect(to);
  }
  // A whole number of samples, so that it is as bright the last time as the first.
  const t = Math.round(long * ctx.sampleRate) / ctx.sampleRate, gate = through, take = new GainNode(ctx, { ...two, gain: 0 }), line = new DelayNode(ctx, { maxDelayTime: Math.max(1, t + 0.1), delayTime: t }), wet = new GainNode(ctx, { ...two, gain: 0 });
  const edge = (p: AudioParam, when: number, v: number) => { p.setValueAtTime(1 - v, when), p.linearRampToValueAtTime(v, when + FADE); };
  sum.connect(take).connect(line), line.connect(line), line.connect(wet).connect(to);
  edge(take.gain, at, 1), edge(take.gain, at + t - FADE, 0), edge(gate.gain, at + t - FADE, 0), edge(wet.gain, at + t - FADE, 1);
  let over = false;
  return () => {
    if (over) return;
    over = true;
    const now = ctx.currentTime;
    for (const [p, v] of [[take.gain, 0], [wet.gain, 0], [gate.gain, 1]] as const) { const was = p.value; p.cancelScheduledValues(now), p.setValueAtTime(was, now), p.linearRampToValueAtTime(v, now + 0.012); }
    setTimeout(() => { for (const n of [take, line, wet]) n.disconnect(); try { sum.disconnect(take); } catch {} }, 60);
  };
}
let voices: Promise<unknown> | undefined;
/** Everything is loaded, and nothing has to wait. */
export let inTune = false;
/** Some synths and effects are loaded apart. The first note waits for them. */
export const tuned = () =>
  (voices ??= Promise.race([
    // Not every browser has them, and plain http has none.
    (async () => (S as any).loadWorklets())().catch(() => {}),
    new Promise((done) => setTimeout(done, 4000)),
  ]).then(() => void (inTune = true)));
export async function init(report: (s: string) => void) {
  repl = await S.initStrudel({
    audioContext: ctx,
    beforeEval: discover,
    editPattern: route,
    onSchedule: async (h: any, t: number, cps: number) => {
      if (hushed.size && hushed.has(h.value?.s)) return;
      for (const tell of scheduled) tell(h, t, cps);
      try {
        await S.webaudioOutput(h, t, cps);
      } catch (e) {
        report(String(e));
      }
    },
  });
  ensureStereo();
  output = S.getSuperdoughAudioController();
  tuned();
  if ((ctx as any).playbackStats) setInterval(watch, 5000);
}
