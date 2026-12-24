import { canvas, wave } from "./audio";
import type { EventNote } from "./events";
import type { Track } from "./tracks";
export function draw(
  el: HTMLCanvasElement,
  t: Track,
  notes: EventNote[],
  start: number,
  zoom: number,
  cycle: number,
  mode: string,
  expanded: boolean,
) {
  if (mode === "Waveform") {
    wave(el, t.color, t.id);
    return;
  }
  const { w, h, c } = canvas(el);
  const low = Math.min(...notes.map((n) => n.pitch)),
    high = Math.max(...notes.map((n) => n.pitch));
  const unit = w / zoom;
  for (const n of notes) {
    const x = (n.start - start) * unit,
      active = cycle >= n.start && cycle < n.end;
    const step = mode === "Steps",
      flat = low === high;
    const height = step
      ? (h - 20) * Math.max(0.09, n.velocity)
      : flat
        ? 9
        : Math.max(3, Math.min(7, (h - 20) / (high - low + 1)));
    const y = step
      ? h - 9 - height
      : flat
        ? h / 2 - height / 2
        : 10 + ((high - n.pitch) / (high - low)) * (h - 20 - height);
    const width = step
      ? Math.min(10, unit / 20)
      : Math.max(2, unit * (n.end - n.start) - 2.5);
    c.fillStyle = active ? "#fff" : t.color;
    c.globalAlpha = active ? 1 : 0.72 + 0.28 * n.velocity;
    c.beginPath();
    c.roundRect(x + 1, y, width, height, Math.min(1.7, height / 2));
    c.fill();
    if (expanded && !step && n.label && width > 22) {
      c.font = '10px "Spline Sans Mono Variable", monospace';
      c.fillText(n.label, x + 2, y - 2, width - 3);
    }
    if (flat && !step) {
      c.globalAlpha = 0.16;
      c.fillRect(x + 1, y - 7, width, height + 14);
      c.globalAlpha = 0.88;
      c.fillRect(x + 1, y - 7, 2, height + 14);
    }
  }
}
