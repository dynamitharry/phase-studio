import { noteToMidi } from "@strudel/web";
export type EventNote = {
  id: string;
  start: number;
  end: number;
  pitch: number;
  velocity: number;
  label: string;
  locations: { start: number; end: number }[];
};
export function events(
  pattern: any,
  start: number,
  end: number,
  cps: number,
): EventNote[] {
  return pattern
    .queryArc(start, end, { _cps: cps, propagateExceptions: true })
    // The hits that only make a pump press down are not notes.
    .filter((h: any) => !(h.value?.duckorbit != null && h.value.gain === 0))
    .map((h: any) => {
      const span = h.whole ?? h.part,
        v = h.value;
      let pitch = 60;
      try {
        pitch =
          typeof v.note === "number"
            ? v.note
            : v.freq
              ? 69 + 12 * Math.log2(v.freq / 440)
              : Number(noteToMidi(v.note));
      } catch {}
      return {
        id: h.context.phaseId,
        start: +span.begin,
        end: +span.end,
        pitch,
        label: String(v.note ?? v.s ?? ""),
        velocity: Math.min(1, Number(v.velocity ?? 1) * Number(v.gain ?? 1)),
        locations: h.context.locations ?? [],
      };
    });
}
