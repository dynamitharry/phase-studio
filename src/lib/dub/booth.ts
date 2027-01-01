// The microphone beside the song: how late it is, and a count before it begins.
import { ctx, far } from "../engine";
import { cycleDue } from "../playback.svelte";
import { repl } from "../engine";
import { listen } from "../hum/ear";
import { lagIn } from "./dub";
import type { Job } from "./worker";

const KEY = "phase-dub-lag";
/** What was measured, and how far away the browser then thought that the ear was. */
function measured(): { lag: number; far: number } | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && v.lag >= 0 && v.lag < 0.6 && v.far >= 0 ? v : undefined;
  } catch {
    return;
  }
}
export const known = () => !!measured();
/** Seconds from the music leaving Phase to the voice coming back. `own` is what the microphone says of itself. */
export function lag(own = 0.01): number {
  const m = measured();
  if (!m) return far() + own;
  // What the browser says of itself wavers a little, and what was measured does not. Only other headphones move it this far.
  const moved = far() - m.far;
  return Math.abs(moved) > 0.04 ? Math.max(0, m.lag + moved) : m.lag;
}
export function forgetLag() {
  try { localStorage.removeItem(KEY); } catch {}
}
function click(at: number, high: boolean, loud = 0.5) {
  const o = new OscillatorNode(ctx, { frequency: high ? 1760 : 1174 }),
    g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(loud, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
  o.connect(g).connect(ctx.destination);
  o.start(at), o.stop(at + 0.06);
  o.onended = () => g.disconnect();
}
/** Four beats before the song. They lie on the clock of the music, so they are exactly in time with it. */
export function countIn(): void {
  const s = repl.scheduler,
    now = cycleDue();
  for (let i = 0; i < 4; i++) {
    const at = ctx.currentTime + (i / 4 - now) / s.cps;
    if (at > ctx.currentTime - 0.01) click(Math.max(ctx.currentTime, at), i === 0);
  }
}
/** Plays clicks and listens for them. Answers with the seconds it took. */
export async function measure(): Promise<number> {
  const ear = await listen(() => {}, { longest: 8 });
  await new Promise((r) => setTimeout(r, 350));
  const from = ctx.currentTime + 0.1,
    at = [0, 0.5, 0.94, 1.5, 1.97, 2.5].map((t) => from + t),
    away = far();
  for (const t of at) click(t, true, 0.9);
  await new Promise((r) => setTimeout(r, 3200));
  const x = await ear.stop(),
    found = lagIn(x, ear.rate, at.map((t) => t - ear.start));
  if (found === undefined) throw Error("The clicks were not heard. Turn the sound up, and hold the headphones against the microphone.");
  try { localStorage.setItem(KEY, JSON.stringify({ lag: found, far: away })); } catch {}
  return found;
}
/** Beside the page, so that the music goes on meanwhile. */
export function work(job: Job): Promise<Float32Array[] | undefined> {
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  return new Promise<Float32Array[] | undefined>((ok, no) => {
    w.onmessage = ({ data }) => (data.error ? no(Error(data.error)) : ok(data.sides));
    w.onerror = () => no(Error("That could not be worked out in this browser."));
    w.postMessage(job);
  }).finally(() => w.terminate());
}
