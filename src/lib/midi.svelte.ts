import { ctx } from "./engine";
import { superdough } from "@strudel/web";
import type { Project } from "./projects";
import { pickup } from "./panel/panel";
import type { targets } from "./performance";
export const midi = $state({
  enabled: false,
  devices: [] as string[],
  learn: "",
  voice: "triangle",
  status: "Connect a keyboard or controller.",
});
let access: MIDIAccess | undefined;
export function disconnect() {
  if (access) {
    access.onstatechange = null;
    access.inputs.forEach((i) => (i.onmidimessage = null));
  }
  access = undefined;
  midi.devices = [];
  midi.enabled = false;
  midi.learn = "";
  midi.status = "Disconnected";
}
/** A panel comes first: its wheels, and its own instruments for a keyboard. It says whether it took it. */
export const panel = { wheel: (_id: string, _v: number) => false, note: (_n: number, _force: number) => false };
/** Wheels that have found the value they turn. Until then they do nothing, so that nothing jumps. */
const found = new Map<string, { last?: number; caught: boolean; set?: number }>();
/** Who wants to know which notes are played, such as a melody being recorded. */
export const played = new Set<(note: number, velocity: number) => void>();
/** A recording listens to what is played on no instrument of the piece. */
export const auditioned = { ask: undefined as ((note: number, velocity: number) => void) | undefined };
export function audition(note: number, velocity: number) {
  auditioned.ask?.(note, velocity);
  ctx.resume();
  return superdough(
    { s: midi.voice, note, gain: 0.45, velocity, orbit: 0, release: 0.18 },
    ctx.currentTime + 0.01,
    0.4,
  ).catch((e: Error) => (midi.status = e.message));
}
export function receive(
  data: Uint8Array,
  p: Project,
  available: ReturnType<typeof targets>,
) {
  const [status, a, b] = data;
  const kind = status & 240;
  if (kind === 176) {
    const id = (status & 15) + ":" + a;
    if (midi.learn) {
      p.controls.bindings[id] = midi.learn;
      midi.learn = "";
      // It has just been turned to say which one it is, so it already has hold of it.
      found.set(id, { caught: true });
    } else if (panel.wheel(id, b / 127)) return void (midi.status = "CC " + a + " · " + b + " → panel");
    const target = available.find((t) => t.key === p.controls.bindings[id]);
    const s = found.get(id) ?? { caught: false },
      value = target?.get();
    if (value === undefined) s.caught = true;
    else {
      if (s.caught && s.set !== undefined && Math.abs(value - s.set) > 0.04) s.caught = false;
      s.caught ||= pickup(s.last, b / 127, value);
    }
    s.last = b / 127;
    if (s.caught) {
      target?.set(b / 127);
      s.set = target?.get();
    }
    found.set(id, s);
    midi.status = "CC " + a + " · " + b + (target ? (s.caught ? " → " : " · turn it past the value of ") + target.label : "");
  }
  if (kind === 128 || (kind === 144 && !b)) return void panel.note(a, 0);
  if (kind === 144 && b > 0) {
    for (const tell of played) tell(a, b / 127);
    if (ctx.state !== "running") {
      midi.status = "Resume audio to play notes";
      return;
    }
    midi.status = "Note " + a + " · velocity " + b;
    if (panel.note(a, b / 127)) return;
    audition(a, b / 127);
  }
}
export async function enable(
  project: () => Project,
  available: () => ReturnType<typeof targets>,
) {
  if (!navigator.requestMIDIAccess) {
    midi.status = "Web MIDI unavailable. Try Chromium on desktop.";
    return;
  }
  try {
    await ctx.resume();
    access = await navigator.requestMIDIAccess();
    const wire = () => {
      if (!access) return;
      midi.devices = [];
      access.inputs.forEach((input) => {
        if (input.state === "connected") {
          midi.devices.push(input.name || "MIDI input");
          input.onmidimessage = (e) => {
            if (e.data) receive(e.data, project(), available());
          };
        }
      });
      midi.enabled = true;
      midi.status = midi.devices.join(", ") || "Waiting for MIDI input…";
    };
    access.onstatechange = wire;
    wire();
  } catch (e) {
    midi.status = String(e);
  }
}
