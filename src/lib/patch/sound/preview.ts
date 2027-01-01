// Plays an instrument by hand, beside the music. Its notes go through the same
// code and the same sounds as in the patch, on a channel of their own.
import { soundMap, superdough } from "@strudel/web";
import { atOnce, ctx, fader, repl, tuned } from "../../engine";
import { run } from "../live";
import { voiceCode, type Voice } from "./voice";
import type { Values } from "../graph";

/** Far from the channels of any mixer. */
export const ORBIT = 61,
  LONGEST = 60,
  PREFIX = "phase_hand_";
export type Handle = { gate: GainNode; stop: (t: number) => void; release: number };
/** Everything by hand that can still be heard, also what has been let go and fades. */
const ringing = new Set<Handle>();
/** Close one gate over some seconds, from wherever it is now. */
export function fade({ gate, stop }: Handle, long: number) {
  const now = ctx.currentTime;
  gate.gain.cancelScheduledValues(now);
  gate.gain.setValueAtTime(gate.gain.value, now);
  gate.gain.linearRampToValueAtTime(0, now + long);
  try {
    stop(now + long + 0.01);
  } catch {}
}
/** The same sound, with a gate of its own behind it, so that a key can be let go at any time. */
export function byHand(s: string): string {
  const name = PREFIX + s,
    all = soundMap as any;
  if (!all.get()[name] && all.get()[s])
    all.setKey(name, {
      onTrigger: async (t: number, value: any, ended: () => void, cps: number) => {
        const list = value.phaseCatch as Handle[] | undefined;
        let mine: Handle | undefined;
        const over = () => (mine && ringing.delete(mine), ended());
        const handle = await all.get()[s].onTrigger(t, { ...value, s }, over, cps);
        if (!handle) return handle;
        const gate = new GainNode(ctx, { gain: 1 });
        handle.node.connect(gate);
        mine = { gate, stop: handle.stop, release: value.release ?? 0.05 };
        ringing.add(mine);
        list?.push(mine);
        return { ...handle, node: gate };
      },
      data: { type: "synth", hidden: true },
    });
  return name;
}
type Held = { id: string; note: number; gone: boolean; handles: Handle[]; ready: Promise<unknown>; at: number };

/** Seconds that a tap rings when it was over before its sound had begun. A slow instrument is barely heard in less. */
export const BRIEF = 0.35;
/** The clock of the sound stands still while the page is busy. On a slow computer the first note
 *  takes longer to build than a tap rings, and counted from the old time it would be over before
 *  anybody heard it. After this the clock is right. */
export async function onTime() {
  const was = ctx.currentTime;
  for (let i = 0; i < 40 && ctx.currentTime === was && ctx.state === "running"; i++) await new Promise((done) => setTimeout(done, 5));
}
export function player() {
  let voice: Voice,
    values: Values = {},
    known = new Map<string, Promise<any>>(),
    soon: ReturnType<typeof setTimeout> | undefined;
  const held = new Map<string, Held>();
  let last: { note: number; at: number } | undefined,
    turn = 0;
  const cps = () => repl?.scheduler?.cps || 0.5;
  /** The same instrument as in the patch, with its knobs where they are now. */
  function use(v: Voice, now: Values) {
    voice = v;
    values = now;
    // Written out before the next key is pressed, and not when it is.
    clearTimeout(soon);
    soon = setTimeout(() => void notes(0.8).catch(() => {}), 40);
  }
  function notes(force: number): Promise<any> {
    const loose = { ...voice, play: { mono: false, glide: 0, voices: 0 } };
    const code = `note(48).velocity(${force})` + voiceCode(loose, { patched: () => false, value: (k) => String(values[k] ?? 0), v: values }).join("");
    let made = known.get(code);
    if (!made) {
      if (known.size > 24) known.clear();
      known.set(code, (made = run(code)));
    }
    return made;
  }
  function close(h: Held, quick = 0) {
    h.gone = true;
    for (const one of h.handles) fade(one, quick || Math.max(0.01, one.release));
    h.handles = [];
  }
  /** Another note takes its place. If it has not begun yet it never does. */
  function replaced(o: Held) {
    o.at = -Infinity;
    close(o, 0.03);
    held.delete(o.id);
  }
  /** Press a key. A note without a length sounds until it is let go. */
  async function press(id: string, note: number, force = 0.8, long?: number) {
    lift(id);
    const mine = turn,
      play = voice.play;
    const h: Held = { id, note, gone: false, handles: [], ready: Promise.resolve(), at: performance.now() };
    const before = [...held.values()];
    if (play.mono) for (const o of before) replaced(o);
    else if (play.voices) for (const o of before.slice(0, Math.max(0, before.length + 1 - play.voices))) replaced(o);
    // Held before anything is waited for, so that it can be let go in the meantime.
    held.set(id, h);
    if (ctx.state !== "running") {
      await ctx.resume().catch(() => {});
      // However long the sound took to wake, the tap that woke it is heard. The first sound has
      // more to get ready than others, so on a slow device it is given more time as well.
      if (h.at !== -Infinity) h.at = performance.now() + 6000;
    }
    const from = play.mono && play.glide && last && ctx.currentTime - last.at < 4 ? last.note - note : 0;
    last = { note, at: ctx.currentTime };
    await tuned();
    const p = await notes(force).catch(() => undefined);
    // A quick tap that had to wait is still heard, and an old one is not.
    if (!p?.queryArc || mine !== turn || (h.gone && performance.now() - h.at > 250)) return;
    const at = atOnce();
    h.ready = Promise.all(
      p.queryArc(0, 1).filter((e: any) => e.hasOnset()).map(async (e: any) => {
        const v = { ...e.value, note: Number(e.value.note) + note - 48, orbit: ORBIT, s: byHand(e.value.s), phaseCatch: h.handles, ...(from ? { penv: from, pattack: 0.001, pdecay: play.glide, psustain: 0 } : {}) };
        const c = repl?.scheduler?.now?.() ?? 0;
        await (superdough as any)(v, at, long ?? LONGEST, cps(), c > 0 ? c : at * cps()).catch(() => {});
      }),
    );
    await h.ready;
    // It was let go before it had begun.
    if (h.gone && mine === turn) await onTime();
    if (h.gone || mine !== turn) close(h, mine === turn ? BRIEF : 0.02);
    else if (long !== undefined) setTimeout(() => held.get(id) === h && held.delete(id), long * 1000);
  }
  function lift(id: string) {
    const h = held.get(id);
    if (!h) return;
    held.delete(id);
    close(h);
  }
  /** Everything that is held stops now. */
  function panic() {
    turn++;
    for (const h of held.values()) h.gone = true;
    for (const one of ringing) fade(one, 0.012);
    held.clear();
    last = undefined;
  }
  return { use, press, release: lift, panic, held: () => [...held.values()].map((h) => h.note) };
}
export type Player = ReturnType<typeof player>;

/** What an instrument really sounds like at this moment, in the patch and by hand. */
export function scope(size = 2048) {
  const analyser = new AnalyserNode(ctx, { fftSize: size, smoothingTimeConstant: 0.6 }),
    wave = new Float32Array(size),
    tones = new Uint8Array(size / 2);
  let from: GainNode[] = [];
  return {
    rate: ctx.sampleRate,
    size,
    /** Listen to these channels of the mixer, and to what is played by hand. */
    on(orbits: number[]) {
      try {
        const next = [...orbits, ORBIT].map(fader);
        if (next.length === from.length && next.every((f, i) => f === from[i])) return;
        this.off();
        from = next;
        for (const f of from) f.connect(analyser);
      } catch {
        from = [];
      }
    },
    off() {
      for (const f of from)
        try {
          f.disconnect(analyser);
        } catch {}
      from = [];
    },
    read() {
      analyser.getFloatTimeDomainData(wave);
      analyser.getByteFrequencyData(tones);
      let sum = 0;
      for (const v of wave) sum += v * v;
      return { wave, tones, loud: Math.sqrt(sum / wave.length) };
    },
  };
}
