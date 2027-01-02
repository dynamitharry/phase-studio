import { curveAt } from "./curves";
import { lens } from "./shoot";
import {art} from "./artPalette";
import { render, stereo } from "./visuals";
import { cinema, cinematic, showing, tracksHeard } from "./cinema";
import { waveHeard } from "./weave";
import { output, ctx, fader, ways } from "./engine";
import type { Project } from "./projects";
import type { Track } from "./tracks";
function tap(node: GainNode) {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  node.connect(analyser);
  return {
    node,
    analyser,
    time: new Float32Array(2048),
    bins: new Uint8Array(1024),
  };
}
type Tap = ReturnType<typeof tap>;
let master: Tap;
const bassBins = new Float32Array(32);
export function lowSpectrum() {
  master.analyser.getFloatFrequencyData(bassBins);
  return { bins: bassBins, hzPerBin: ctx.sampleRate / master.analyser.fftSize };
}
const channels = new Map<string, Tap>();
export function connect(tracks: Track[], ringing = false) {
  if (!master || master.node !== output.output.destinationGain) {
    history.length = 0;
    last = -1;
    master = tap(output.output.destinationGain);
    stereo(master.node);
    master.analyser.smoothingTimeConstant = 0.48;
  }
  for (const t of channels.values()) {
    t.node.disconnect(t.analyser);
    // After a glide the last notes ring out. Everything else is cut at once.
    if (ringing) t.node.gain.setTargetAtTime(0, ctx.currentTime + 3, 1);
    else t.node.gain.value = 0;
  }
  channels.clear();
  for (const t of tracks)
    channels.set(t.id, tap(fader(t.orbit)));
  ways.look?.();
}
/** Listen to these tracks where they sound now. Nothing that is heard is touched. */
export function follow(tracks: Track[]) {
  for (const t of tracks) {
    const old = channels.get(t.id),
      node = fader(t.orbit);
    if (old?.node === node) continue;
    old?.node.disconnect(old.analyser);
    channels.set(t.id, tap(node));
  }
  ways.look?.();
}
let volume = -1;
/** The volume of everything. While tracks are recorded one by one they are turned at the very same moment. */
function whole(v: number) {
  const { gain } = master.node;
  if (!ways.loud) return void ((gain.value = v), (volume = -1));
  if (v === volume) return;
  volume = v;
  for (const a of [gain, ways.loud]) a.setValueAtTime(v, ctx.currentTime + 0.02);
}
/** Set the level of tracks that are not in the mixer, or not only there. */
export function levels(tracks: Track[], at: (t: Track) => number) {
  for (const t of tracks) {
    const { gain } = fader(t.orbit);
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setTargetAtTime(at(t), ctx.currentTime, 0.015);
  }
}
let given = false;
/** While a glide has the faders, the mixer leaves them alone. */
export const lend = (on: boolean) => (given = on);
/** Faders that follow a curve: what has been asked of each, as times and values. */
const ridden = new Map<string, [number, number][]>();
const RIDE = 1.6;
/** The next moments of every fader that has a curve. They are handed over well ahead, since a page in the background is seldom asked. */
export function ride(p: Project, tracks: Track[], on: boolean, cps: number, place: (seconds: number) => number) {
  if (given) return void ridden.clear();
  const now = ctx.currentTime, solo = tracks.some((t) => p.mix[t.id]?.solo);
  for (const id of ridden.keys()) if (!tracks.some((t) => t.id === id)) ridden.delete(id);
  for (const t of tracks) {
    const c = on ? p.controls.curves?.[t.id]?.Volume : undefined, was = ridden.get(t.id), gain = channels.get(t.id)?.node.gain, m = p.mix[t.id];
    if (!gain || !m || (!c && !was)) continue;
    let from = gain.value;
    if (was) { const i = was.findIndex(([at]) => at > now), a = was[i - 1], b = was[i]; from = a && b ? a[1] + ((b[1] - a[1]) * (now - a[0])) / (b[0] - a[0]) : (b ?? was.at(-1)!)[1]; }
    const quiet = m.mute || (solo && !m.solo);
    gain.cancelScheduledValues(now), gain.setValueAtTime(from, now);
    if (!c) { ridden.delete(t.id), gain.linearRampToValueAtTime(quiet ? 0 : m.volume / 100, now + 0.35); continue; }
    const step = Math.max(0.03, c.bars / c.points.length / cps / 2), list: [number, number][] = [[now, from]];
    for (let s = 0.05; s < RIDE; s += step) list.push([now + s, quiet ? 0 : curveAt(c, place(s))]);
    for (const [at, v] of list.slice(1)) gain.linearRampToValueAtTime(v, at);
    ridden.set(t.id, list);
  }
}
export function mix(p: Project, tracks: Track[]) {
  if (given) {
    whole(p.master / 100);
    return;
  }
  const solo = tracks.some((t) => p.mix[t.id].solo);
  for (const t of tracks) {
    // Its curve has it, and goes by what is muted as well.
    if (ridden.has(t.id)) continue;
    const m = p.mix[t.id],
      { gain } = channels.get(t.id)!.node;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.value =
      m.mute || (solo && !m.solo) ? 0 : m.volume / 100;
  }
  whole(p.master / 100);
}
export function canvas(el: HTMLCanvasElement, persistence = false) {
  const w = el.clientWidth,
    h = el.clientHeight,
    d = devicePixelRatio;
  if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
    el.width = Math.round(w * d);
    el.height = Math.round(h * d);
  }
  const c = el.getContext("2d")!;
  c.setTransform(d, 0, 0, d, 0, 0);
  if (persistence && document.documentElement.hasAttribute("data-crt")) {
    c.save();
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "rgba(0,0,0,.78)";
    c.fillRect(0, 0, w, h);
    c.restore();
  } else c.clearRect(0, 0, w, h);
  return { w, h, c };
}
export function wave(el: HTMLCanvasElement | null, color: string, id?: string) {
  const a = id ? channels.get(id) : master;
  if (!a) return 0;
  a.analyser.getFloatTimeDomainData(a.time);
  if (!el) {
    let max = 0;
    for (let i = 0; i < a.time.length; i++)
      max = Math.max(max, Math.abs(a.time[i]));
    return max;
  }
  const { w, h, c } = canvas(el, !id);
  let peak = 0;
  c.strokeStyle = color;
  c.lineWidth = 1.3;
  c.beginPath();
  a.time.forEach((v, i) => {
    peak = Math.max(peak, Math.abs(v));
    c.lineTo((w * i) / a.time.length, h * (0.5 - v * 0.55));
  });
  c.stroke();
  return peak;
}
/** What a tap hears at this moment, in bands from low to high. */
function bands({ analyser, bins }: Tap, frame: Float32Array) {
  analyser.getByteFrequencyData(bins);
  const bin = (i: number) =>
    (30 * 2 ** ((9 * i) / frame.length) * analyser.fftSize) / ctx.sampleRate;
  for (let i = 0; i < frame.length; i++) {
    const b = bin(i),
      k = Math.floor(b);
    let v = (bins[k] || 0) * (1 - b + k) + (bins[k + 1] || 0) * (b - k);
    for (let j = k + 1; j < bin(i + 1); j++) v = Math.max(v, bins[j] || 0);
    frame[i] = v / 255;
  }
  return frame;
}
// A new frame is a new array now and then, since a strike is found by comparing two.
const singles = new Map<string, { at: number; frames: [Float32Array, Float32Array] }>();
tracksHeard.ask = (id) => {
  const tap = channels.get(id);
  if (!tap) return;
  let s = singles.get(id);
  if (!s) singles.set(id, (s = { at: -1, frames: [new Float32Array(224), new Float32Array(224)] }));
  if (s.at < 0 || ctx.currentTime - s.at >= 0.042 || ctx.currentTime < s.at) {
    s.at = ctx.currentTime;
    s.frames.reverse();
    tap.analyser.smoothingTimeConstant = 0.48;
    bands(tap, s.frames[0]);
  }
  return s.frames[0];
};
const trace = new Float32Array(512);
waveHeard.ask = () => {
  if (!master) return;
  master.analyser.getFloatTimeDomainData(master.time);
  // Begin where the wave rises through zero, so that it stands still.
  let from = 0;
  for (let i = 1; i < 1024; i++) if (master.time[i - 1] < 0 && master.time[i] >= 0) { from = i; break; }
  for (let i = 0; i < 512; i++) trace[i] = Math.max(-1, Math.min(1, master.time[from + i * 2] ?? 0));
  return trace;
};
// Each ridge is a past FFT frame, oldest at the back. Log-spaced bands.
const history: Float32Array[] = [];
export const spectrumFrame = () => history[0];
let last = -1;
export function waterfall(el: HTMLCanvasElement, mode: string, accent: string) {
  showing(el);
  if (!master || mode === "Waveform") return;
  const keep =
    el.dataset.mode === mode &&
    el.dataset.ink === accent &&
    ["Radial", "Terrain", "ASCII", "Waterfall"].includes(mode);
  if (el.dataset.mode !== mode || el.dataset.ink !== accent) {
    el.dataset.mode = mode;
    el.dataset.ink = accent;
  }
    if (
    mode !== "Vector" &&
    mode !== "XY Scope" &&
    (last < 0 || ctx.currentTime - last >= 0.042)
  ) {
    history.unshift(bands(master, history.length === 36 ? history.pop()! : new Float32Array(224)));

    last = ctx.currentTime;
  }
  if (mode === "Fluid") return;
  if (cinematic(mode)) {
    // A film needs a larger picture than the corner of the studio does.
    const d =
      devicePixelRatio *
      (lens.on ? Math.max(1, 720 / (Math.max(1, Math.min(el.clientWidth, el.clientHeight)) * devicePixelRatio)) : 1);
    const width = Math.round(el.clientWidth * d),
      height = Math.round(el.clientHeight * d);
    if (!width || !height) return;
    if (el.width !== width || el.height !== height) {
      el.width = width;
      el.height = height;
    }
    const time = ctx.currentTime;
    const sketch = (pen: CanvasRenderingContext2D, w: number, h: number) => {
      // The plate is in device pixels. Keep strokes at their CSS weight.
      pen.scale(d, d);
      render(mode, pen, w / d, h / d, history, last, time, accent);
    };
    if (cinema(el.getContext("2d")!, mode, history[0], time, accent, sketch))
      return;
  }
  const { w, h, c } = canvas(el, keep);
  if (!w || !h) return;
  // Keep the entire spectrum visible. Depth shifts the middle bands
  // while both ends stay anchored to the edges of the canvas.
  const point = (u: number, z: number) => {
    const x = u + 0.84 * z * u * (1 - u);
    return [w * x, h * (0.56 + 0.32 * x - (0.27 + 0.17 * x) * z)];
  };
  if (mode !== "Waterfall") {
    render(mode, c, w, h, history, last, ctx.currentTime, accent);
    return;
  }
  c.save();
  c.strokeStyle = art.colors.length || document.documentElement.dataset.terminal
    ? accent
    : "#e9e9f1";
  c.lineJoin = "round";
  for (let j = history.length - 1; j >= 0; j--) {
    const frame = history[j],
      z = j / 35;
    c.beginPath();
    frame.forEach((v, i) => {
      const [x, y] = point(i / (frame.length - 1), z);
      c.lineTo(x, y - v * h * 0.28);
    });
    c.globalAlpha = 0.09 + 0.88 * (1 - z) ** 1.65;
    c.lineWidth = (0.48 + 0.34 * (1 - z)) * (h < 170 ? 0.9 : 1);
    c.stroke();
  }
  c.restore();
  c.font = "11px monospace";
  c.textAlign = "center";
  for (const [hz, label] of [
    [63, "63"],
    [250, "250"],
    [1000, "1K"],
    [4000, "4K"],
  ] as const) {
    const [x, y] = point(Math.log2(hz / 30) / 9, 0);
    c.fillStyle = "#95949f";
    c.fillRect(x, y + 5, 1, 5);
    c.fillText(label, x, y + Math.min(22, h * 0.16));
  }
}
