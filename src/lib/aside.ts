// What a thing that is tried in the music needs before it can be heard in its place:
// its recordings, and the notes that are being held when it comes in.
import { getLoadedBuffer, getSampleBuffer, getSampleInfo, soundMap } from "@strudel/web";
import { ctx, exit, fader, output } from "./engine";
import type { Track } from "./tracks";

const wanted = getSampleBuffer as any,
  info = getSampleInfo as any,
  loaded = getLoadedBuffer as any;
/** Fetch and decode every recording that these notes play. What cannot be reached is said, and can be asked for again. */
export async function fetched(haps: any[]): Promise<void> {
  const all = new Map<string, { value: any; bank: any; name: string }>();
  for (const { value: v } of haps) {
    if (!v?.s) continue;
    const name = String(v.s),
      bank = (soundMap as any).get()[(v.bank ? `${v.bank}_${name}` : name).toLowerCase()]?.data?.samples;
    if (!bank) continue;
    try {
      const { url } = info(v, bank);
      if (!loaded(url.replace("#", "%23"))) all.set(url, { value: v, bank, name });
    } catch {
      throw Error(`${name} is not among the sounds here.`);
    }
  }
  await Promise.all(
    [...all].map(async ([url, { value, bank, name }]) => {
      // Strudel remembers a recording that failed, and would never ask again. So it is asked for here first.
      const patience = new AbortController(),
        timer = setTimeout(() => patience.abort(), 15000);
      try {
        const r = await fetch(url.replace("#", "%23"), { signal: patience.signal });
        if (!r.ok) throw Error();
        await r.arrayBuffer();
      } catch {
        throw Error(`${name.replace(/^vcsl_/, "").replaceAll("_", " ")} could not be fetched. ${navigator.onLine ? "Try again in a moment." : "You are offline, and it is not on this device yet."}`);
      } finally {
        clearTimeout(timer);
      }
      await wanted(value, bank);
    }),
  );
}
/** The same music, but a note of these tracks that is being held at that moment begins then. */
export function takenUp(next: any, at: number, of: (id: string) => boolean): any {
  const Pattern = next.constructor;
  let held: any[] | undefined;
  return new Pattern((state: any) => {
    const haps = next.query(state);
    if (!(+state.span.begin <= at && +state.span.end > at)) return haps;
    held ??= next
      .queryArc(at, at + 1e-3)
      .filter((h: any) => h.whole && +h.whole.begin < at - 1e-6 && +h.whole.end > at + 0.02 && of(h.context.phaseId))
      .map((h: any) => {
        const Span = h.whole.constructor,
          span = new Span(at, h.whole.end);
        return new h.constructor(span, new Span(at, Math.min(+h.whole.end, +state.span.end)), h.value, h.context);
      });
    return [...haps, ...held!];
  });
}
/** The track is silent and will not be used again, so nothing of it stays in the graph of sound. */
export function retire(orbit: number) {
  const o = output.nodes[orbit];
  if (!o) return;
  const out = exit(orbit);
  fader(orbit).disconnect();
  out.disconnect();
  o.disconnect();
  delete output.nodes[orbit];
}
/** Down from a time on, short enough to be a cut and long enough not to click. */
export function fade(orbit: number, at: number) {
  const { gain } = fader(orbit);
  gain.setTargetAtTime(0, Math.max(ctx.currentTime, at), 0.008);
}
/** The first orbit of those that something else is tried on. Scenes use the ones below. */
export const FIRST = 2048;
export type Seat = Pick<Track, "id" | "orbit">;
