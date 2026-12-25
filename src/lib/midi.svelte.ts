import { ctx } from "./engine";
import { superdough } from "@strudel/web";
import type { Project } from "./projects";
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
/** Who wants to know which notes are played, such as a melody being recorded. */
export const played = new Set<(note: number, velocity: number) => void>();
export function audition(note: number, velocity: number) {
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
    }
    const target = available.find((t) => t.key === p.controls.bindings[id]);
    target?.set(b / 127);
    midi.status = "CC " + a + " · " + b + (target ? " → " + target.label : "");
  }
  if (kind === 144 && b > 0) {
    for (const tell of played) tell(a, b / 127);
    if (ctx.state !== "running") {
      midi.status = "Resume audio to play notes";
      return;
    }
    midi.status = "Note " + a + " · velocity " + b;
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
