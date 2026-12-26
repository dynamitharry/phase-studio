// Plays what lands in a world, at once, through the channel it is patched into.
import { Fraction, Hap, Pattern, TimeSpan, getSampleBuffer, soundMap } from "@strudel/web";
import type { Live, Struck } from "./play";

/** The one event that is asked about right now. At all other times a live source is silent. */
let current: { id: string; begin: any; end: any; x: string; n: number; velocity: number; pan: number } | undefined;
(globalThis as any).phaseLanding = (id: string, key: "x" | "n" | "velocity" | "pan") =>
  new (Pattern as any)((state: any) => {
    if (current?.id !== id) return [];
    const whole = new (TimeSpan as any)(current.begin, current.end),
      part = whole.intersection(state.span);
    return part ? [new (Hap as any)(whole, part, current[key])] : [];
  });
const FAR = 2;
/** Plays landings through the channels that they are patched into. */
export function performer(run: (code: string) => Promise<any>) {
  let known = new Map<string, Live & { pattern: any }>(),
    turn = 0;
  const fine = (cycle: number) => (Fraction as any)(Math.round(cycle * 7680)).div(7680);
  const signed = (h: any) => `${+h.whole.begin}/${+h.whole.end}/${JSON.stringify(h.value)}`;
  function ask(l: Live & { pattern: any }, cycle: number) {
    const list = l.pattern.queryArc(fine(Math.max(0, cycle - 0.25)), fine(cycle + FAR));
    return list.filter((h: any) => h.whole && h.hasOnset());
  }
  /** Everything that one landing amounts to in one channel, echoes too, and nothing that plays there anyway. */
  function heard(l: Live & { pattern: any }, id: string, e: Struck, cycle: number, long: number): any[] {
    const was = ask(l, cycle).map(signed);
    current = { id, begin: fine(cycle), end: fine(cycle + long), x: "x", n: e[1], velocity: e[2], pan: e[3] };
    try {
      return ask(l, cycle).filter((h: any) => {
        const i = was.indexOf(signed(h));
        if (i < 0) return true;
        was.splice(i, 1);
        return false;
      });
    } finally {
      current = undefined;
    }
  }
  return {
    async follow(lives: Live[], span: (id: string) => number) {
      const mine = ++turn,
        next = new Map<string, Live & { pattern: any }>();
      for (const l of lives) {
        const old = known.get(l.channel);
        if (old?.code === l.code) next.set(l.channel, { ...l, pattern: old.pattern });
        else
          try {
            const pattern = await run(l.code);
            if (pattern?.queryArc) next.set(l.channel, { ...l, pattern });
          } catch {
            // The studio reports what is wrong with the code. Here it stays silent.
          }
        if (mine !== turn) return;
      }
      known = next;
      // Recordings are fetched before the first landing needs them.
      const wanted = new Map<string, any>();
      for (const l of known.values())
        for (const id of l.from)
          for (let n = 0; n <= span(id); n++)
            try {
              for (const { value: v } of heard(l, id, [0, n, 1, 0.5], 1, 1 / 16)) if (v?.s) wanted.set(v.s + "/" + v.note, { s: v.s, n: v.n ?? 0, note: v.note });
            } catch {}
      for (const v of wanted.values()) {
        const bank = (soundMap as any).get()[v.s]?.data?.samples;
        if (bank) Promise.resolve((getSampleBuffer as any)(v, bank)).catch(() => {});
      }
    },
    /** The channels that this source is heard in. */
    channels: (id: string) => [...known.values()].filter((l) => l.from.includes(id)),
    /** Play one landing. `at` is a cycle of the song, and `out` is told how far from there each event is, in cycles. */
    ring(id: string, e: Struck, cycle: number, long: number, out: (l: Live, hap: any, after: number) => void): number {
      let many = 0;
      const from = +fine(cycle);
      for (const l of known.values()) {
        if (!l.from.includes(id)) continue;
        for (const h of heard(l, id, e, cycle, long)) (out(l, h, +h.whole.begin - from), many++);
      }
      return many;
    },
  };
}
