// Instruments that come with Sound Lab, and the ones people keep in this browser.
import { FREE, LFO, POINTS, VELOCITY, cleanedVoice, plain, source, type Voice } from "./voice";

const drawn = (f: (t: number) => number) => Array.from({ length: POINTS }, (_, i) => +Math.max(-1, Math.min(1, f(i / POINTS))).toFixed(3));
const wave = (t: number) => Math.sin(t * Math.PI * 2);
function make(name: string, change: (v: Voice) => void): Voice {
  const v = plain(name);
  change(v);
  return cleanedVoice(v);
}
export const copper = () =>
  make("Copper", (v) => {
    v.a = source("sawtooth", 0, 4);
    v.b = source("square", -12, -3);
    Object.assign(v.base, { blend: 0.42, tone: 340, peak: 7, sweep: 2.4, fattack: 0.002, fdecay: 0.34, fsustain: 0.12, frelease: 0.15, attack: 0.003, decay: 0.42, sustain: 0.32, release: 0.14, level: 0.55 });
    v.macros = [{ key: "m_1", label: "Bite", value: 0.2 }, { key: "m_2", label: "Weight", value: 0.5 }];
    v.routes = [
      { id: "", from: "m_1", to: "tone", depth: 0.34 },
      { id: "", from: "m_1", to: "fdecay", depth: -0.3 },
      { id: "", from: "m_1", to: "peak", depth: 0.25 },
      { id: "", from: "m_2", to: "blend", depth: 0.3 },
      { id: "", from: VELOCITY, to: "sweep", depth: 0.08 },
    ];
  });
export const slack = () =>
  make("Slack Water", (v) => {
    v.a = source("supersaw", 0, 0);
    v.b = source("drawn", 12, 5, drawn((t) => 0.7 * wave(t) + 0.25 * wave(3 * t) + 0.1 * wave(5 * t + 0.2)));
    v.filter = { shape: "low", steep: true };
    v.lfo = { shape: "sine", sync: true, every: 4, rate: 0.2 };
    Object.assign(v.base, { blend: 0.35, tone: 620, peak: 1, sweep: 0.9, fattack: 1.4, fdecay: 1.6, fsustain: 0.5, frelease: 2, attack: 0.9, decay: 1.2, sustain: 0.75, release: 2.4, level: 0.4 });
    v.macros = [{ key: "m_1", label: "Open", value: 0.25 }, { key: "m_2", label: "Drift", value: 0.6 }];
    v.routes = [
      { id: "", from: "m_1", to: "tone", depth: 0.42 },
      { id: "", from: "m_1", to: "blend", depth: 0.2 },
      { id: "", from: LFO, to: "tone", depth: 0.5 },
      { id: "", from: "m_2", to: "sway", depth: 1 },
    ];
    v.base.sway = 0;
  });
export type Ready = { name: string; blurb: string; make: () => Voice };
export const presets: Ready[] = [
  { name: "Copper", blurb: "A short, warm pluck. Bite opens it and makes it shorter", make: copper },
  { name: "Slack Water", blurb: "A slow pad that opens and closes over four bars", make: slack },
  {
    name: "Rubber",
    blurb: "One note at a time, sliding into the next",
    make: () =>
      make("Rubber", (v) => {
        v.a = source("square", 0, 0);
        v.b = source("sine", -12, 0);
        v.play = { mono: true, glide: 0.09, voices: FREE };
        Object.assign(v.base, { blend: 0.55, tone: 260, peak: 9, sweep: 1.6, fdecay: 0.26, fsustain: 0.2, attack: 0.004, decay: 0.3, sustain: 0.7, release: 0.1, level: 0.6 });
        v.macros = [{ key: "m_1", label: "Growl", value: 0.2 }];
        v.routes = [{ id: "", from: "m_1", to: "tone", depth: 0.4 }, { id: "", from: "m_1", to: "metal", depth: 0.25 }];
      }),
  },
  {
    name: "Thin Ice",
    blurb: "A bell that is harder the harder it is struck",
    make: () =>
      make("Thin Ice", (v) => {
        v.a = source("sine", 0, 0);
        v.b = source("triangle", 19, 3);
        v.filter.shape = "off";
        Object.assign(v.base, { blend: 0.3, metal: 0.4, attack: 0.002, decay: 1.4, sustain: 0, release: 0.9, level: 0.5 });
        v.macros = [{ key: "m_1", label: "Frost", value: 0.2 }];
        v.routes = [{ id: "", from: VELOCITY, to: "metal", depth: 0.18 }, { id: "", from: "m_1", to: "metal", depth: 0.4 }, { id: "", from: "m_1", to: "blend", depth: 0.35 }];
      }),
  },
  {
    name: "Paper Reed",
    blurb: "Two waves drawn by hand. Breath goes from one to the other",
    make: () =>
      make("Paper Reed", (v) => {
        v.a = source("drawn", 0, 0, drawn((t) => 0.85 * wave(t) + 0.12 * wave(2 * t)));
        v.b = source("drawn", 0, 0, drawn((t) => 0.45 * wave(t) + 0.4 * wave(3 * t) + 0.3 * wave(6 * t) + 0.2 * wave(9 * t)));
        v.lfo = { shape: "sine", sync: false, every: 1 / 2, rate: 5.2 };
        Object.assign(v.base, { blend: 0.15, tone: 5200, peak: 0, attack: 0.05, decay: 0.3, sustain: 0.8, release: 0.2, level: 0.5, sway: 0 });
        v.macros = [{ key: "m_1", label: "Breath", value: 0.3 }, { key: "m_2", label: "Vibrato", value: 0.3 }];
        v.routes = [{ id: "", from: "m_1", to: "blend", depth: 0.7 }, { id: "", from: LFO, to: "pitch", depth: 0.22 }, { id: "", from: "m_2", to: "sway", depth: 1 }];
      }),
  },
];

const KEY = "phase-sounds",
  MOST = 200;
/** What is kept in this browser. A patch has its own copy of everything it plays. */
export function shelf(): Voice[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.slice(0, MOST).map(cleanedVoice) : [];
  } catch {
    return [];
  }
}
function put(list: Voice[]): string | undefined {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return "This browser has no room left for it.";
  }
}
/** Keep one, in place of the one with the same name. Says what went wrong, if anything did. */
export function keep(v: Voice): string | undefined {
  const list = shelf().filter((k) => k.name !== v.name);
  if (list.length >= MOST) return `There is room for ${MOST} instruments. Remove one first.`;
  return put([v, ...list]);
}
export const drop = (name: string) => put(shelf().filter((k) => k.name !== name));
