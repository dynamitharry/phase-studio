// A piece of a take as a sound of its own: cut, looped, given a key, and played
// by a Sound Lab instrument.
import { getSampleBuffer, soundMap } from "@strudel/web";
import { ctx } from "../engine";
import { adopt } from "../own.svelte";
import { plain as fresh, type Voice } from "../patch/sound/voice";
import { body, head, seamless, sloped, together, topOf, type Part, type Stereo } from "./wav";

/** As long as a sound of one's own can be, with room to spare. */
export const LONGEST = 60;
export type Cut = {
  /** In samples, from the beginning of the take. */
  from: number;
  to: number;
  /** The part that goes round, in samples from the same beginning. */
  loop?: [from: number, to: number];
  /** The key that plays it as it was. */
  root: number;
  /** As loud as it can be. */
  level: boolean;
  name: string;
};
/** What was made, for whoever wants to put it somewhere. */
export type KeptSound = {
  /** The name it has in code, and among one's own sounds. */
  name: string;
  title: string;
  file: File;
  /** The instrument that plays it. */
  voice: Voice;
  root: number;
  seconds: number;
  /** As shares of the whole. */
  loop?: [from: number, to: number];
  /** Where it was cut from. */
  from: { take: string; tracks: string[]; bars: [from: number, to: number] };
};
/** Everybody in here is told of every sound that is kept. A library can put itself here. */
export const onKeep = new Set<(sound: KeptSound) => void>();

/** The piece as it will be heard, with its loop closed. */
export async function cutOut(parts: Part[], rate: number, c: Cut): Promise<Stereo> {
  let s = await together(parts, c.from, Math.max(1, c.to - c.from));
  if (c.level) {
    const top = topOf(s),
      g = top > 1e-4 ? 0.95 / top : 1;
    for (const side of s) for (let i = 0; i < side.length; i++) side[i] *= g;
  }
  s = sloped(s, rate);
  if (c.loop) s = seamless(s, c.loop[0] - c.from, c.loop[1] - c.from, rate);
  return s;
}
/** What the wave looks like from far away, for the small picture in Sound Lab. */
function outline([l, r]: Stereo): number[] {
  const n = 64,
    each = l.length / n,
    tops = Array.from({ length: n }, (_, k) => {
      let top = 0;
      for (let i = Math.floor(k * each); i < (k + 1) * each && i < l.length; i++) {
        const v = (l[i] + r[i]) / 2;
        if (Math.abs(v) > Math.abs(top)) top = v;
      }
      return top;
    }),
    most = Math.max(1e-4, ...tops.map(Math.abs));
  return tops.map((v) => +((v / most) * 0.9).toFixed(3));
}
export function voiceOf(title: string, sound: string, s: Stereo, rate: number, c: Cut): Voice {
  const many = c.to - c.from,
    v = fresh(title.slice(0, 40)),
    loop = c.loop && ([(c.loop[0] - c.from) / many, (c.loop[1] - c.from) / many] as [number, number]);
  v.a = { wave: "recorded", semi: 0, cents: 0, drawn: outline(s), rec: { sound, root: c.root, ...(loop ? { loop } : {}) } };
  v.filter.shape = "off";
  // Without a loop it rings for about as long as it is.
  Object.assign(v.base, { blend: 0, attack: 0.002, decay: 0.05, sustain: 1, release: loop ? 0.15 : Math.max(0.05, Math.min(2, many / rate)), level: 0.8 });
  return v;
}
/** Make the sound, and keep it in this browser under a name of its own. */
export async function keepSound(parts: Part[], rate: number, c: Cut, from: KeptSound["from"]): Promise<KeptSound> {
  if ((c.to - c.from) / rate > LONGEST + 0.01) throw Error("A sound can be a minute long. Choose a shorter piece.");
  const s = await cutOut(parts, rate, c),
    file = new File([head(rate, s[0].length, 16), body(s, 16)], (c.name.trim() || "Sound") + ".wav", { type: "audio/wav" }),
    name = await adopt(file);
  // It is here before the first key, so that the first note is not lost.
  const bank = (soundMap as any).get()[name]?.data?.samples;
  if (bank) await Promise.resolve((getSampleBuffer as any)({ s: name, n: 0, note: 36 }, bank)).catch(() => {});
  const voice = voiceOf(c.name.trim() || "Sound", name, s, rate, c),
    kept: KeptSound = { name, title: voice.name, file, voice, root: c.root, seconds: s[0].length / rate, ...(voice.a.rec!.loop ? { loop: voice.a.rec!.loop } : {}), from };
  for (const tell of onKeep)
    try {
      tell(kept);
    } catch {
      // The sound is kept, whatever somebody else makes of it.
    }
  return kept;
}
/** The sound as a line of code, for a piece that is written by hand. */
export const lineOf = (k: KeptSound) =>
  `${k.name.replace(/^own_/, "").replace(/^(\d)/, "_$1")}: note("<c3 eb3 g3 c4>").s("${k.name}")${k.loop ? `.loop(1).loopBegin(${+k.loop[0].toFixed(6)}).loopEnd(${+k.loop[1].toFixed(6)})` : ""}${k.root === 36 ? "" : `.add(note(${+(36 - k.root).toFixed(2)}))`}\n  .release(${k.loop ? 0.15 : Math.max(0.05, Math.min(2, +k.seconds.toFixed(2)))}).gain(0.7)`;

/** Hear it before it is made. It goes to the speakers and past every recorder, so it is never in a take. */
export function listen(s: Stereo, rate: number, loop: [number, number] | undefined, loud: number, over: () => void) {
  const buffer = new AudioBuffer({ length: Math.max(1, s[0].length), numberOfChannels: 2, sampleRate: rate });
  s.forEach((side, i) => buffer.copyToChannel(side as Float32Array<ArrayBuffer>, i));
  const source = new AudioBufferSourceNode(ctx, { buffer, ...(loop ? { loop: true, loopStart: loop[0] / rate, loopEnd: loop[1] / rate } : {}) }),
    gain = new GainNode(ctx, { gain: loud });
  source.connect(gain).connect(ctx.destination);
  const began = ctx.currentTime;
  source.onended = () => (gain.disconnect(), over());
  source.start();
  return {
    /** Which sample is heard now. */
    get at() {
      const n = (ctx.currentTime - began) * rate;
      return loop && n > loop[1] ? loop[0] + ((n - loop[0]) % (loop[1] - loop[0])) : Math.min(n, s[0].length);
    },
    stop() {
      try {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.005);
        source.stop(ctx.currentTime + 0.03);
      } catch {}
    },
  };
}
