// A surface to play on: what lies where, and what each thing reaches. Plain
// data that is saved with the project. Targets are written as addresses, and a
// module keeps its address when it gets another name.
export type Axis = "x" | "y";
/** One thing that a control moves, in a range and a way of its own. */
export type Dest = {
  /** node/<id>/<value> · channel/<id> · track/<name> · dial/<name> · space/<what> · master · glide */
  to: string;
  axis: Axis;
  /** Where in the whole range of the target it begins and ends. The other way round it goes backwards. */
  from: number;
  till: number;
  /** -1 to 1: most of the change late, or early. */
  curve: number;
  /** Seconds until most of a change has arrived. */
  smooth: number;
};
export type Play = {
  /** The instrument that sounds: the id of its module. */
  node: string;
  /** Steps of the scale that one pad plays together, for the first pad. */
  steps: number[];
  /** For a drum machine: which drum the first pad strikes. */
  row: number;
  octave: number;
  cols: number;
  rows: number;
  /** Harder the higher up you touch. Otherwise every note is as hard. */
  touch: boolean;
  /** Notes from a MIDI keyboard are played here. */
  midi?: boolean;
};
export type Shows = "picture" | "scope" | "meter" | "module";
export type Type = "knob" | "fader" | "xy" | "button" | "pads" | "keys" | "scenes" | "glide" | "monitor" | "text" | "portable";
export type Control = {
  id: string;
  type: Type;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  colour: string;
  /** Moved and taken away together. */
  group?: string;
  dests: Dest[];
  /** A button that stays down until it is pressed again. */
  stays?: boolean;
  /** Its thumb goes home when it is let go. */
  home?: [number, number];
  play?: Play;
  show?: Shows;
  /** What a monitor looks at: a track or a picture module. For a portable: which one it is. */
  of?: string;
  /** Which scenes can be launched. None means all. */
  scenes?: string[];
  /** A wheel or a fader on a MIDI controller: channel and number. */
  midi?: string;
};
export type Surface = {
  controls: Control[];
  /** The picture fills the whole surface, behind everything. */
  backdrop: boolean;
  /** Nothing can be moved. */
  locked: boolean;
};
/** Squares across and down. They stretch, so that the surface always fills the screen. */
export const WIDE = 24,
  TALL = 16,
  MOST = 64;
export const kinds: { type: Type; title: string; says: string; w: number; h: number; least: [number, number] }[] = [
  { type: "pads", title: "Pads", says: "Play an instrument in the key of the patch", w: 6, h: 6, least: [2, 2] },
  { type: "keys", title: "Keyboard", says: "Play an instrument on black and white keys", w: 14, h: 5, least: [6, 3] },
  { type: "portable", title: "Portable", says: "A whole little synth from the patch, with its keys and knobs", w: 13, h: 10, least: [6, 6] },
  { type: "xy", title: "XY pad", says: "One finger, two directions, many things", w: 8, h: 8, least: [3, 3] },
  { type: "knob", title: "Knob", says: "Turns one thing or many", w: 3, h: 4, least: [2, 2] },
  { type: "fader", title: "Fader", says: "The same, on a long track", w: 2, h: 7, least: [1, 3] },
  { type: "button", title: "Button", says: "On while you hold it, or until you press again", w: 3, h: 3, least: [2, 2] },
  { type: "scenes", title: "Scenes", says: "Launch a scene with the next bar", w: 8, h: 3, least: [2, 2] },
  { type: "glide", title: "Glide", says: "Slide from one scene into another", w: 10, h: 3, least: [4, 2] },
  { type: "monitor", title: "Monitor", says: "The picture, a wave, a level or one module", w: 7, h: 5, least: [2, 2] },
  { type: "text", title: "Text", says: "A name or a few words", w: 6, h: 2, least: [1, 1] },
];
export const kindOf = (type: Type) => kinds.find((k) => k.type === type)!;
export const colours = ["", "#ffb02e", "#ff6f47", "#ff5d8f", "#a88cff", "#57a0ff", "#2fe0b5", "#c9f26b"];
export const blank = (): Surface => ({ controls: [], backdrop: false, locked: false });
export const uid = () => "c" + Math.random().toString(36).slice(2, 8);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const dest = (to: string, axis: Axis = "y", more: Partial<Dest> = {}): Dest => ({ to, axis, from: 0, till: 1, curve: 0, smooth: 0.03, ...more });
export const play = (node: string, more: Partial<Play> = {}): Play => ({ node, steps: [0], row: 0, octave: 0, cols: 1, rows: 1, touch: true, ...more });

/** From a finger to a value: bent, and laid between its two ends. */
export const bent = (u: number, curve: number) => (curve ? clamp(u) ** (2 ** (curve * 2.5)) : clamp(u));
export const reached = (d: Dest, u: number) => d.from + (d.till - d.from) * bent(u, d.curve);
/** The other way: where the finger would be for this value. */
export function placeOf(d: Dest, v: number): number {
  if (d.from === d.till) return 0;
  const u = clamp((v - d.from) / (d.till - d.from));
  return d.curve ? u ** (1 / 2 ** (d.curve * 2.5)) : u;
}
/** One step of the way there, however long it was since the last one. */
export const eased = (now: number, goal: number, smooth: number, dt: number) => {
  if (smooth <= 0.002) return goal;
  const next = now + (goal - now) * (1 - Math.exp((-dt * 3) / smooth));
  return Math.abs(goal - next) < 0.0005 ? goal : next;
};
/** A real fader takes over when it passes the value, so that nothing jumps. */
export function pickup(before: number | undefined, now: number, value: number): boolean {
  if (Math.abs(now - value) < 0.02) return true;
  return before !== undefined && (before - value) * (now - value) <= 0;
}

/** The modules' values that are played by hand here, so that the code can leave them open. */
export const played = (s: Surface | undefined): string[] => [...new Set((s?.controls ?? []).flatMap((c) => c.dests.map((d) => d.to)).filter((to) => to.startsWith("node/")).map((to) => to.slice(5)))].sort();

// --- laying out ---------------------------------------------------------------
export const overlaps = (a: Control, b: Control) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const within = (c: Control): Control => {
  const [w0, h0] = kindOf(c.type).least,
    w = Math.round(clamp(c.w, w0, WIDE)),
    h = Math.round(clamp(c.h, h0, TALL));
  return { ...c, w, h, x: Math.round(clamp(c.x, 0, WIDE - w)), y: Math.round(clamp(c.y, 0, TALL - h)) };
};
/** The first empty place that is large enough. Without one it goes in the corner. */
export function roomFor(s: Surface, w: number, h: number): { x: number; y: number } {
  for (let y = 0; y <= TALL - h; y++)
    for (let x = 0; x <= WIDE - w; x++) if (!s.controls.some((c) => x < c.x + c.w && x + w > c.x && y < c.y + c.h && y + h > c.y)) return { x, y };
  return { x: 0, y: 0 };
}
export function added(s: Surface, type: Type, more: Partial<Control> = {}): { surface: Surface; id: string } {
  const k = kindOf(type),
    c = within({ id: uid(), type, label: "", colour: "", w: k.w, h: k.h, dests: [], ...roomFor(s, more.w ?? k.w, more.h ?? k.h), ...(type === "pads" || type === "keys" || type === "portable" ? { play: play("") } : {}), ...(type === "monitor" ? { show: "picture" as Shows } : {}), ...more });
  return { surface: { ...s, controls: [...s.controls, c] }, id: c.id };
}
/** Everything that goes with these: the rest of their groups. */
export const together = (s: Surface, ids: string[]) => {
  const groups = new Set(s.controls.filter((c) => ids.includes(c.id) && c.group).map((c) => c.group));
  return s.controls.filter((c) => ids.includes(c.id) || (c.group && groups.has(c.group))).map((c) => c.id);
};
export function moved(s: Surface, ids: string[], dx: number, dy: number): Surface {
  const mine = s.controls.filter((c) => ids.includes(c.id));
  if (!mine.length) return s;
  // All of them stop where the first one meets the edge.
  dx = clamp(dx, -Math.min(...mine.map((c) => c.x)), WIDE - Math.max(...mine.map((c) => c.x + c.w)));
  dy = clamp(dy, -Math.min(...mine.map((c) => c.y)), TALL - Math.max(...mine.map((c) => c.y + c.h)));
  return { ...s, controls: s.controls.map((c) => (ids.includes(c.id) ? { ...c, x: c.x + Math.round(dx), y: c.y + Math.round(dy) } : c)) };
}
export const sized = (s: Surface, id: string, w: number, h: number): Surface => ({
  ...s,
  controls: s.controls.map((c) => {
    if (c.id !== id) return c;
    const [a, b] = kindOf(c.type).least;
    return { ...c, w: Math.round(clamp(w, a, WIDE - c.x)), h: Math.round(clamp(h, b, TALL - c.y)) };
  }),
});
export type Edge = "left" | "centre" | "right" | "top" | "middle" | "bottom";
export function aligned(s: Surface, ids: string[], to: Edge): Surface {
  const mine = s.controls.filter((c) => ids.includes(c.id));
  if (mine.length < 2) return s;
  const x = Math.min(...mine.map((c) => c.x)),
    r = Math.max(...mine.map((c) => c.x + c.w)),
    y = Math.min(...mine.map((c) => c.y)),
    b = Math.max(...mine.map((c) => c.y + c.h));
  const at = (c: Control): Partial<Control> =>
    ({ left: { x }, centre: { x: Math.round((x + r - c.w) / 2) }, right: { x: r - c.w }, top: { y }, middle: { y: Math.round((y + b - c.h) / 2) }, bottom: { y: b - c.h } })[to];
  return { ...s, controls: s.controls.map((c) => (ids.includes(c.id) ? { ...c, ...at(c) } : c)) };
}
export function doubled(s: Surface, ids: string[]): { surface: Surface; ids: string[] } {
  const groups = new Map<string, string>(),
    made: string[] = [];
  let next = s;
  for (const c of s.controls.filter((c) => ids.includes(c.id)).slice(0, MOST - s.controls.length)) {
    if (c.group && !groups.has(c.group)) groups.set(c.group, uid());
    const id = uid();
    // A copy of something with a wheel on a controller would fight with it.
    const { midi: _, ...rest } = JSON.parse(JSON.stringify(c)) as Control;
    next = { ...next, controls: [...next.controls, within({ ...rest, id, ...roomFor(next, c.w, c.h), ...(c.group ? { group: groups.get(c.group) } : {}) })] };
    made.push(id);
  }
  return { surface: next, ids: made };
}
/** On a tall screen: the same things, one row after the other, as wide as they need to be under a thumb. */
export function upright(s: Surface): { controls: Control[]; wide: number; tall: number } {
  const wide = 12,
    size = (c: Control) => (c.w >= 8 || c.type === "keys" ? wide : clamp(Math.round(c.w * 0.8), c.type === "text" ? 4 : 3, wide)),
    left = [...s.controls].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2) || a.x - b.x),
    lines: { c: Control; w: number }[][] = [];
  while (left.length) {
    const line = [left.shift()!].map((c) => ({ c, w: size(c) }));
    // Things of one kind keep together, and then whatever comes next that there is room for.
    for (const same of [true, false])
      for (let i = 0; i < left.length; i++) {
        const c = left[i],
          w = size(c);
        if ((same && c.type !== line[0].c.type) || line.reduce((n, o) => n + o.w, 0) + w > wide) continue;
        line.push({ c, w });
        left.splice(i--, 1);
      }
    lines.push(line);
  }
  let y = 0;
  const controls = lines.flatMap((line) => {
    const h = Math.max(...line.map(({ c }) => Math.min(c.type === "xy" ? 11 : c.type === "portable" ? 16 : 8, c.type === "portable" ? 16 : c.h))),
      used = line.reduce((n, o) => n + o.w, 0);
    line.sort((a, b) => a.c.x - b.c.x || a.c.y - b.c.y);
    let x = 0;
    const row = line.map(({ c, w: own }, i) => {
      // What is left over is shared, so that no line ends in the middle.
      const w = i === line.length - 1 ? wide - x : Math.round((own * wide) / used),
        put = { ...c, x, y, w, h };
      x += w;
      return put;
    });
    y += h;
    return row;
  });
  return { controls, wide, tall: Math.max(1, y) };
}

// --- from a file --------------------------------------------------------------
const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or),
  word = (v: any, most = 60) => (typeof v === "string" ? v.slice(0, most) : "");
/** What a control moves. A whole portable has the knobs of its case, and so more than a hand could want. */
export const cleanedDests = (raw: any, most = 12): Dest[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((d: any) => word(d?.to, 120))
    .slice(0, most)
    .map((d: any): Dest => ({ to: word(d.to, 120), axis: d.axis === "x" ? "x" : "y", from: num(d.from, 0, 1, 0), till: num(d.till, 0, 1, 1), curve: num(d.curve, -1, 1, 0), smooth: num(d.smooth, 0, 4, 0.03) }));
export function cleanedSurface(raw: any): Surface | undefined {
  if (!raw || !Array.isArray(raw.controls)) return;
  const seen = new Set<string>();
  return {
    backdrop: !!raw.backdrop,
    locked: !!raw.locked,
    controls: raw.controls
      .filter((c: any) => kinds.some((k) => k.type === c?.type) && /^[\w-]{1,24}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id))
      .slice(0, MOST)
      .map((c: any): Control => {
        const k = kindOf(c.type),
          p = c.play ?? {};
        return within({
          id: c.id,
          type: c.type,
          x: num(c.x, 0, WIDE, 0),
          y: num(c.y, 0, TALL, 0),
          w: num(c.w, 1, WIDE, k.w),
          h: num(c.h, 1, TALL, k.h),
          label: word(c.label, 40),
          colour: /^#[0-9a-f]{6}$/i.test(c.colour) ? c.colour : "",
          ...(word(c.group, 24) ? { group: word(c.group, 24) } : {}),
          dests: cleanedDests(c.dests, c.type === "portable" ? 200 : 12),
          ...(c.stays ? { stays: true } : {}),
          ...(Array.isArray(c.home) ? { home: [num(c.home[0], 0, 1, 0.5), num(c.home[1], 0, 1, 0.5)] as [number, number] } : {}),
          ...(c.type === "pads" || c.type === "keys" || c.type === "portable"
            ? {
                play: {
                  node: word(p.node),
                  steps: (Array.isArray(p.steps) ? p.steps : [0]).filter(Number.isFinite).slice(0, 6).map((v: number) => Math.round(clamp(v, -28, 28))),
                  row: Math.round(num(p.row, 0, 4, 0)),
                  octave: Math.round(num(p.octave, -3, 3, 0)),
                  cols: Math.round(num(p.cols, 1, 8, 1)),
                  rows: Math.round(num(p.rows, 1, 8, 1)),
                  touch: p.touch !== false,
                  ...(p.midi ? { midi: true } : {}),
                },
              }
            : {}),
          ...(c.type === "monitor" ? { show: (["picture", "scope", "meter", "module"].includes(c.show) ? c.show : "picture") as Shows, ...(word(c.of) ? { of: word(c.of) } : {}) } : {}),
          ...(c.type === "portable" && word(c.of) ? { of: word(c.of, 24) } : {}),
          ...(c.type === "scenes" && Array.isArray(c.scenes) ? { scenes: c.scenes.filter((n: any) => typeof n === "string").slice(0, 32) } : {}),
          ...(/^\d+:\d+$/.test(c.midi) ? { midi: c.midi } : {}),
        });
      }),
  };
}
