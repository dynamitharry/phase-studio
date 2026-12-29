// One recording, heard once through a level of its own. It does not go through the
// mixer and it starts nothing: a studio that stands still goes on standing still.
import { getAudioContext } from "@strudel/web";
import { recording, recordings } from "../library";
import { outline } from "./seek";
import { bytesOf } from "./stock.svelte";
const kept = new Map<string, Promise<AudioBuffer>>(),
  lines = new Map<string, number[]>();
let voice: { from: AudioBufferSourceNode; gain: GainNode } | undefined,
  turn = 0;
/** The recording, decoded. A few are remembered, so that trying many does not fill the memory. */
export function wave(id: string, mine: boolean): Promise<AudioBuffer> {
  const key = (mine ? "mine/" : "") + id,
    old = kept.get(key);
  if (old) return kept.delete(key), kept.set(key, old), old;
  const made = (async () => {
    const data = mine ? (await bytesOf("sound", id))?.data : recordings(id)[0] ? await recording(recordings(id)[0]) : undefined;
    if (!data) throw Error("There is no recording of it here.");
    const b = await getAudioContext().decodeAudioData(data.slice().buffer);
    lines.set(key, outline(b.getChannelData(0)));
    return b;
  })();
  kept.set(key, made);
  made.catch(() => kept.delete(key));
  if (kept.size > 8) kept.delete(kept.keys().next().value!);
  return made;
}
/** Its shape, if it has been looked at before. */
export const lineOf = (id: string, mine: boolean) => lines.get((mine ? "mine/" : "") + id);
export async function hit(id: string, mine: boolean, level: number, done: () => void) {
  hush();
  const now = ++turn,
    ctx = getAudioContext();
  await ctx.resume();
  const b = await wave(id, mine);
  if (now !== turn) return;
  const from = new AudioBufferSourceNode(ctx, { buffer: b }),
    gain = new GainNode(ctx, { gain: level });
  from.connect(gain).connect(ctx.destination);
  from.onended = () => { gain.disconnect(); if (voice?.from === from) (voice = undefined), done(); };
  from.start();
  voice = { from, gain };
}
export const loudness = (v: number) => void voice?.gain.gain.setTargetAtTime(v, getAudioContext().currentTime, 0.02);
/** Let go softly, so that nothing clicks. */
export function hush() {
  turn++;
  if (!voice) return;
  const { from, gain } = voice,
    at = getAudioContext().currentTime;
  voice = undefined;
  gain.gain.setTargetAtTime(0, at, 0.015);
  from.stop(at + 0.08);
}
