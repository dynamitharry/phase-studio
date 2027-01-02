// The faces of the modules. Each one draws its own idea of what it does, from
// its settings and the events that really pass, and answers to touch.
import { PIECES, pieceHue } from "../flip/flips";
import { PADS, STEPS, hit, padHex, padName, swungAt, tidyHits, type Kit } from "../sampler/kit";
import { fingers } from "../sampler/hand";
import { LONGEST, hueOf, type Dub } from "../dub/dub";
import { getSampleBuffer, soundMap } from "@strudel/web";
import { midi, modes, pitchName, roots, type Key, type Values } from "./graph";
import { drumRows, instrumentNames, instrumentOf, fraction, hertz, hits as drumHits, modules, takes, tied } from "./modules";
import { canPaint, pictureOf, shownOn } from "$lib/cinema";
import { looks } from "./pictures";
import type { Ev } from "./live";
import { gridded, settledTake, type Struck } from "./world/play";
import { find as thingIn, type World } from "./world/world";

import { cycleOf, envelope as shaped, lets, settledAt, type Voice } from "./sound/voice";
import { stateOf, type Decision, type Rules } from "./logic/rules";
import { motionlab } from "../motionlab/face";
import { role, gathering, conduct } from "../shared/faces";
import { directions, arpRows, arpValues, asCustom, type ArpContext } from "./arp";
export type Pen = {
  id: string;
  /** The drum machine this takes a drum from. */
  kit?: Values;
  arp?: ArpContext;
  c: CanvasRenderingContext2D;
  w: number;
  h: number;
  v: Values;
  key: Key;
  /** Position now, or -1 when nothing plays or this module is not heard. */
  now: number;
  cps: number;
  /** What leaves the module around now, and what reaches it. */
  out: Ev[];
  right?:Ev[];
  in: Ev[];
  /** Events of any single cycle: of the module itself, or of its input. */
  cycle: (n: number, of?: "out" | "in") => Ev[];
  /** A value as it is this moment, moved by whatever is patched into it. */
  at: (param: string) => number;
  level: (cycle: number) => number;
  /** A take on its way, for the module that records one. */
  taking?: { from: number; bars: number; list: Struck[] };
  /** The world that is patched into it. */
  world?: World;
  /** What Logic Lab decided in one bar of the song. */
  told?: (bar: number) => Decision | undefined;
  /** Playing time, also for what is not heard. */
  clock?: number;
  song: number;
  accent: string;
  ink: string;
  dim: string;
  line: string;
};
export type Touch = { x: number; y: number; w: number; h: number; dx: number; dy: number; tap: boolean };
type Change = Values | undefined;
export type Face = {
  draw: (p: Pen) => void;
  /** Begin a gesture. The answer is called for every movement, and at the end. */
  grab?: (v: Values, t: Touch, ctx?: ArpContext) => ((t: Touch) => Change) | undefined;
};

const TAU = Math.PI * 2;
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function text(p: Pen, s: string, x: number, y: number, size = 10, color = p.dim, align: CanvasTextAlign = "left") {
  p.c.font = `${size}px "Spline Sans Mono Variable", ui-monospace, monospace`;
  p.c.textAlign = align;
  p.c.textBaseline = "middle";
  p.c.fillStyle = color;
  p.c.fillText(s, x, y);
}
function stroke(p: Pen, color: string, width = 1, alpha = 1) {
  p.c.globalAlpha = alpha;
  p.c.strokeStyle = color;
  p.c.lineWidth = width;
  p.c.stroke();
  p.c.globalAlpha = 1;
}
function fill(p: Pen, color: string, alpha = 1) {
  p.c.globalAlpha = alpha;
  p.c.fillStyle = color;
  p.c.fill();
  p.c.globalAlpha = 1;
}
function path(p: Pen, points: number[][], close = false) {
  p.c.beginPath();
  points.forEach(([x, y]) => p.c.lineTo(x, y));
  if (close) p.c.closePath();
}
function dot(p: Pen, x: number, y: number, r: number, color: string, alpha = 1) {
  p.c.beginPath();
  p.c.arc(x, y, Math.max(0.1, r), 0, TAU);
  fill(p, color, alpha);
}
function bar(p: Pen, x: number, y: number, w: number, h: number, color: string, alpha = 1) {
  p.c.globalAlpha = alpha;
  p.c.fillStyle = color;
  p.c.fillRect(x, y, w, h);
  p.c.globalAlpha = 1;
}
/** How freshly an event was struck, 1 fading to 0. */
const glow = (p: Pen, e: Ev, seconds = 0.35) =>
  p.now < 0 || e.s > p.now ? 0 : Math.exp(-(p.now - e.s) / p.cps / seconds);
const latest = (p: Pen) => p.out.findLast((e) => p.now >= 0 && e.s <= p.now);
const holds = (p: Pen, e: Ev) => p.now >= e.s && p.now < e.e;
const phase = (p: Pen, length = 1) => (p.now < 0 ? -1 : (((p.song % length) + length) % length) / length);
const degree = (e: Ev) => Number(e.v?.n ?? e.v);

const euclid: Face = {
  draw(p) {
    const { w, h, v } = p,
      x = w / 2,
      y = h / 2,
      r = Math.min(w, h) / 2 - 20;
    const at = (i: number, k = r) => {
      const a = (i / v.steps) * TAU - Math.PI / 2;
      return [x + Math.cos(a) * k, y + Math.sin(a) * k];
    };
    const hits = p.cycle(Math.max(0, Math.floor(p.song))).map((e) => Math.round((e.s % 1) * v.steps));
    p.c.beginPath();
    p.c.arc(x, y, r, 0, TAU);
    stroke(p, p.line);
    if (hits.length > 1) {
      path(p, hits.map((i) => at(i)), true);
      fill(p, p.accent, 0.07);
      path(p, hits.map((i) => at(i)), true);
      stroke(p, p.accent, 1, 0.5);
    }
    const f = phase(p);
    if (f >= 0) {
      const [a, b] = at(f * v.steps, r + 9);
      path(p, [[x, y], [a, b]]);
      stroke(p, p.ink, 1, 0.35);
      dot(p, a, b, 2, p.ink);
    }
    const lit = new Map<number, number>();
    for (const e of p.out) {
      const i = Math.round((((e.s % 1) + 1) % 1) * v.steps) % v.steps;
      lit.set(i, Math.max(lit.get(i) ?? 0, glow(p, e)));
    }
    for (let i = 0; i < v.steps; i++) {
      const [a, b] = at(i);
      if (hits.includes(i)) {
        const g = lit.get(i) ?? 0;
        dot(p, a, b, 9 + 8 * g, p.accent, 0.22 * g);
        dot(p, a, b, 5 + 2 * g, g > 0.4 ? p.ink : p.accent);
      } else dot(p, a, b, 2, p.dim, 0.8);
    }
    text(p, String(Math.min(Math.round(p.at("pulses")), v.steps)), x, y - 5, 26, p.ink, "center");
    text(p, "of " + v.steps, x, y + 16, 10, p.dim, "center");
  },
  grab(v, t) {
    const angle = (q: Touch) => Math.atan2(q.y - q.h / 2, q.x - q.w / 2);
    if (Math.hypot(t.x - t.w / 2, t.y - t.h / 2) < Math.min(t.w, t.h) * 0.24) {
      return (q) => ({ pulses: clamp(Math.round(v.pulses - q.dy / 9), 1, v.steps) });
    }
    let last = angle(t),
      sum = 0;
    return (q) => {
      const a = angle(q);
      sum += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
      // Strudel turns the pattern the other way for a positive count.
      const by = -Math.round((sum / TAU) * v.steps);
      return { turn: (((v.turn + by) % v.steps) + v.steps) % v.steps };
    };
  },
};

const LEFT = 44;
const drums: Face = {
  draw(p) {
    const { w, h, v } = p,
      cw = (w - LEFT - 10) / 16,
      rh = (h - 14) / 5;
    const pace = paceOf("drums", v);
    for (let r = 0; r < 5; r++) {
      const y = 7 + r * rh;
      const len = v.lengths[r],
        offset = v.rotate[r];
      const play = p.now < 0 ? -1 : (((Math.floor(p.song * pace) - offset) % len) + len) % len;
      let struck = 0;
      const now = p.now < 0 ? 0 : p.now;
      for (let i = 0; i < 16; i++) {
        if (i >= len) continue;
        const hit = v.mute[r] || (v.solo.some(Boolean) && !v.solo[r]) ? 0 : v.rows[r][i],
          late = i % 2 ? (v.swing * cw) / 2 : 0,
          x = LEFT + i * cw + late;
        const at = now - ((((p.song * pace - i - offset - late / cw) % len) + len) % len) / pace;
        const g = hit && p.now >= at ? Math.exp(-(p.now - at) / p.cps / 0.16) : 0;
        struck = Math.max(struck, g);
        bar(p, LEFT + i * cw + 1, y + 1, cw - 2, rh - 3, p.ink, i === play ? 0.1 : i % 4 === 0 ? 0.055 : 0.028);
        if (hit) {
          const k = (rh - 3) * (0.25 + 0.75 * hit);
          bar(p, x + 1, y + rh - 2 - k, cw - 2, k, g > 0.45 ? p.ink : p.accent, 0.55 + 0.45 * Math.max(hit, g));
        }
      }
      text(p, v.mute[r] ? "MUTE" : v.solo[r] ? "SOLO" : drumRows[r], 10, y + rh / 2, 10, struck > 0.3 ? p.ink : p.dim);
    }
  },
  grab(v, t) {
    const cell = (q: Touch) => ({
      i: clamp(Math.floor(((q.x - LEFT) / (q.w - LEFT - 10)) * 16), 0, 15),
      r: clamp(Math.floor(((q.y - 7) / (q.h - 14)) * 5), 0, 4),
    });
    if (t.x < LEFT || cell(t).i >= v.lengths[cell(t).r]) return;
    const first = cell(t),
      was = v.rows[first.r][first.i];
    const rows = v.rows.map((row: number[]) => [...row]);
    if (!was) {
      return (q) => {
        const { i } = cell(q);
        if (i < v.lengths[first.r]) rows[first.r][i] ||= 1;
        return { rows: rows.map((row: number[]) => [...row]) };
      };
    }
    return (q) => {
      rows[first.r][first.i] = q.tap ? 0 : clamp(Math.round((was - q.dy / 60) * 20) / 20, 0.1, 1);
      return { rows: rows.map((row: number[]) => [...row]) };
    };
  },
};
const TOP = 12,
  LANE = 32;
const steps: Face = {
  draw(p) {
    const { w, v, key } = p,
      h = p.h - LANE,
      held = tied(v),
      cw = (w - 20) / v.length,
      rh = (h - 24) / TOP,
      size = modes[key.mode].length;
    for (let d = 0; d <= TOP; d += 1) {
      const y = h - 14 - d * rh;
      bar(p, 10, y, w - 20, 1, d % size === 0 ? p.accent : p.line, d % size === 0 ? 0.35 : 0.45);
    }
    const heard = new Map<number, number>();
    for (const e of p.out) {
      const at = Math.round((((p.song + e.s - p.now) / (v.length / paceOf("steps", v))) % 1) * v.length - (v.swing ?? 0) / 2);
      if (p.now >= 0) heard.set(at % v.length, Math.max(heard.get(at % v.length) ?? 0, glow(p, e, 0.4)));
    }
    const line: number[][] = [];
    for (let i = 0; i < v.length; i++) {
      let from = i;
      while (held[from]) from--;
      const d = v.notes[from],
        x = 10 + i * cw;
      if (i % 4 === 0) bar(p, x, 6, 1, h - 16, p.line, 0.6);
      // How hard a step lands, or a line that carries the note before it on.
      const f = v.force[i];
      bar(p, x + 1, h + 2, cw - 2, LANE - 8, p.ink, 0.035);
      if (held[i]) bar(p, x, h + LANE - 8, cw - 2, 2, p.accent);
      else bar(p, x + 1, h + LANE - 6 - (LANE - 8) * f, cw - 2, (LANE - 8) * f, p.accent, d === null ? 0.12 : 0.3 + 0.35 * f);
      for(let k=0;k<=TOP;k++)if(v.poly?.[from]&(1<<k))bar(p,x+1,h-17-k*rh,cw-2,5,p.accent,.65)
      if (held[i]) {
        const y = h - 14 - d * rh,
          g = (heard.get(from) ?? 0) * 0.8;
        bar(p, x - 4, y - 3, cw, 6, g > 0.4 ? p.ink : p.accent);
        continue;
      }
      if (d === null) {
        bar(p, x + cw / 2 - 2, h - 8, 4, 1, p.dim, 0.8);
        continue;
      }
      const y = h - 14 - d * rh,
        g = heard.get(i) ?? 0;
      line.push([x + cw / 2, y]);
      bar(p, x + cw / 2 - 0.5, y, 1, h - 14 - y, p.accent, 0.3 + 0.5 * g);
      bar(p, x + 2, y - 3, cw - 4, 6, g > 0.4 ? p.ink : p.accent);
      if (g > 0.05) bar(p, x + 2, y - 3 - 7 * g, cw - 4, 6 + 14 * g, p.accent, 0.2 * g);
      if (cw > 18) text(p, pitchName(midi(key, 4, d)).slice(0, -1), x + cw / 2, h - 7, 9, g > 0.3 ? p.ink : p.dim, "center");
    }
    path(p, line);
    stroke(p, p.accent, 1, 0.25);
    const f = phase(p, v.length / paceOf("steps", v));
    if (f >= 0) bar(p, 10 + f * (w - 20), 4, 1, p.h - 10, p.ink, 0.6);
  },
  grab(v, t) {
    const at = (q: Touch) => ({
      i: clamp(Math.floor(((q.x - 10) / (q.w - 20)) * v.length), 0, v.length - 1),
      d: clamp(Math.round((q.h - LANE - 14 - q.y) / ((q.h - LANE - 24) / TOP)), 0, TOP),
    });
    if (t.y > t.h - LANE) {
      const { i } = at(t),
        holds = [...v.holds],
        force = [...v.force];
      return (q) => {
        if (q.tap) {
          holds[i] = holds[i] ? 0 : 1;
          return { holds: [...holds] };
        }
        force[at(q).i] = clamp(Math.round(((q.h - 6 - q.y) / (LANE - 8)) * 20) / 20, 0.1, 1);
        return { force: [...force] };
      };
    }
    const notes = [...v.notes],
      holds = [...v.holds],
      first = at(t),
      had = notes[first.i] === first.d;
    return (q) => {
      if (q.tap) {
        notes[first.i] = had ? null : first.d;
      } else {
        const { i, d } = at(q);
        notes[i] = d;
        holds[i] = 0;
      }
      const poly=[...v.poly];for(let i=0;i<notes.length;i++)if(notes[i]!==v.notes[i])poly[i]=0;return { notes: [...notes], holds: [...holds],poly };
    };
  },
};

const numerals = ["I", "II", "III", "IV", "V", "VI", "VII"];
function numeral(key: Key, d: number) {
  const s = modes[key.mode];
  if (s.length !== 7) return pitchName(midi(key, 4, d)).slice(0, -1);
  const semis = (n: number) => midi(key, 4, n) - midi(key, 4, d),
    third = semis(d + 2),
    fifth = semis(d + 4);
  const name = numerals[((d % 7) + 7) % 7];
  return (third < 4 ? name.toLowerCase() : name) + (fifth < 7 ? "°" : fifth > 7 ? "+" : "");
}
const chords: Face = {
  draw(p) {
    const { w, h, v, key } = p,
      cw = (w - 16) / v.count,
      rh = (h - 44) / 15;
    if (advanced(v)) {
      const rows = chordRows(v, modes[key.mode]),
        lo = Math.min(...rows.flat()),
        hi = Math.max(...rows.flat(), lo + 12);
      const span = v.duration.slice(0, v.count).reduce((a: number, b: number) => a + b, 0);
      let x = 8;
      const y = (d: number) => h - 31 - ((d - lo) * (h - 51)) / (hi - lo);
      const head = phase(p, v.bars * span) * (w - 16) + 8;
      rows.forEach((notes, i) => {
        const width = (v.duration[i] * (w - 16)) / span;
        if (head >= x && head < x + width) bar(p, x, 4, width, h - 8, p.accent, 0.1);
        notes.forEach((d, k) => {
          if (i && rows[i - 1][k] != null) {
            path(p, [
              [x - 5, y(rows[i - 1][k])],
              [x + 5, y(d)],
            ]);
            stroke(p, p.accent, 1, 0.7);
          }
          bar(p, x + Math.min(4, width / 5), y(d), Math.max(2, width - Math.min(8, width / 2.5)), 4, k ? p.accent : p.ink);
          if (width > 42) text(p, pitchName(midi(key, 4, 0) + d), x + 6, y(d) - 5, 8, p.dim);
        });
        // Where they are many, only the one that plays has its name.
        if (width >= 17 || (head >= x && head < x + width)) text(p, numeral(key, v.chords[i]), x + width / 2, h - 12, 10, p.ink, "center");
        x += width;
      });
      return;
    }
    const f = phase(p, v.count * v.bars),
      here = f < 0 ? -1 : Math.floor(f * v.count);
    for (let i = 0; i < v.count; i++) {
      const x = 8 + i * cw,
        on = i === here,
        d = v.chords[i];
      if (on) {
        bar(p, x + 1, 4, cw - 2, h - 8, p.accent, 0.08);
        bar(p, x + 1, h - 6, (cw - 2) * (f * v.count - i), 2, p.accent);
      }
      for (let k = 0; k < v.voices; k++) {
        const y = h - 34 - (d + k * 2) * rh;
        bar(p, x + Math.min(4, cw / 5), y - 3, cw - Math.min(8, cw / 2.5), 5, k ? p.accent : on ? p.ink : p.accent, on ? 1 : k ? 0.42 : 0.75);
        if (cw > 46) text(p, pitchName(midi(key, 4, d + k * 2)).slice(0, -1), x + cw - 5, y - 9, 8, on ? p.ink : p.dim, "right");
      }
      if (cw >= 17 || on) text(p, numeral(key, d), x + cw / 2, h - 18, cw > 34 ? 14 : 10, on ? p.ink : p.dim, "center");
    }
  },
  grab(v, t) {
    let i = 0,
      pos = ((t.x - 8) / (t.w - 16)) * v.duration.slice(0, v.count).reduce((a: number, b: number) => a + b, 0);
    while (i < v.count - 1 && pos >= v.duration[i]) pos -= v.duration[i++];
    return (q) => {
      const next = [...v.chords];
      next[i] = clamp(Math.round(v.chords[i] - q.dy / 11), 0, 6);
      return { chords: next };
    };
  },
};
const wander: Face = {
  draw(p) {
    const { w, h, v } = p,
      y = (d: number) => h - 14 - (d / Math.max(1, v.reach - 1)) * (h - 30);
    for (let b = 0; b <= v.loop; b++) bar(p, 10 + (b / v.loop) * (w - 20), 8, 1, h - 16, p.line, 0.7);
    const all: Ev[] = [];
    for (let b = 0; b < v.loop; b++) all.push(...p.cycle(b));
    const x = (t: number) => 10 + (t / v.loop) * (w - 20);
    const f = phase(p, v.loop),
      at = f * v.loop;
    // One smooth walk through every note it chose.
    p.c.beginPath();
    all.forEach((e, i) => {
      const a = x((e.s + e.e) / 2),
        b = y(degree(e)),
        o = all[i - 1];
      if (!o) return p.c.moveTo(a, b);
      const pa = x((o.s + o.e) / 2),
        m = (pa + a) / 2;
      p.c.bezierCurveTo(m, y(degree(o)), m, b, a, b);
    });
    stroke(p, p.accent, 1.2, 0.5);
    for (const e of all) {
      const ago = f < 0 ? -1 : (at - e.s) / p.cps,
        g = ago >= 0 ? Math.exp(-ago / 0.4) : 0;
      const a = x(e.s) + 1,
        wide = x(e.e) - x(e.s) - 2;
      bar(p, a, y(degree(e)) - 2.5, wide, 5, g > 0.4 ? p.ink : p.accent, 0.5 + 0.5 * g);
      if (g > 0.05) dot(p, a + wide / 2, y(degree(e)), 5 + 9 * g, p.accent, 0.25 * g);
    }
    if (f >= 0) bar(p, x(at), 6, 1, h - 12, p.ink, 0.6);
    text(p, "field " + v.seed, w - 12, 12, 9, p.dim, "right");
  },
  grab: (v) => (q) => ({
    seed: (((v.seed + Math.round(q.dx / 14)) % 1000) + 1000) % 1000,
    reach: clamp(Math.round(v.reach - q.dy / 12), 2, 15),
  }),
};

const scale: Face = {
  draw(p) {
    const { w, h, v } = p,
      x = w / 2,
      y = h / 2,
      r = Math.min(w, h) / 2 - 24;
    const notes = modes[v.mode].map((s) => (s + v.root) % 12);
    const at = (pc: number, k = r) => {
      const a = (pc / 12) * TAU - Math.PI / 2;
      return [x + Math.cos(a) * k, y + Math.sin(a) * k];
    };
    path(p, notes.map((n) => at(n)), true);
    fill(p, p.accent, 0.08);
    path(p, notes.map((n) => at(n)), true);
    stroke(p, p.accent, 1, 0.55);
    const key = { root: roots[v.root], mode: v.mode },
      lit = Array(12).fill(0);
    for (const e of p.out) {
      const n = degree(e);
      if (Number.isFinite(n)) {
        const pc = ((midi(key, 4, n) % 12) + 12) % 12;
        lit[pc] = Math.max(lit[pc], glow(p, e, 0.5));
      }
    }
    for (let n = 0; n < 12; n++) {
      const [a, b] = at(n),
        inside = notes.includes(n),
        g = lit[n];
      if (g > 0.03) {
        path(p, [[x, y], [a, b]]);
        stroke(p, p.accent, 1.5, g);
        dot(p, a, b, 8 + 9 * g, p.accent, 0.3 * g);
      }
      dot(p, a, b, inside ? 4 + 2 * g : 2, inside ? (g > 0.4 ? p.ink : p.accent) : p.dim, inside ? 1 : 0.7);
      const [c, d] = at(n, r + 14);
      text(p, roots[n], c, d, n === v.root ? 12 : 10, n === v.root ? p.ink : inside ? p.accent : p.dim, "center");
    }
    text(p, roots[v.root], x, y, 24, p.ink, "center");
  },
  grab: () => (q) => ({
    root: ((Math.round(((Math.atan2(q.y - q.h / 2, q.x - q.w / 2) + Math.PI / 2) / TAU) * 12) % 12) + 12) % 12,
  }),
};

function arpGrid(v: Values, voices: number, w: number, h: number) {
  const start = v.length > 16 && v.page ? 16 : 0;
  const cols = Math.min(16, v.length - start),
    count = voices * v.octaves;
  const bottom = h - 54;
  return { start, cols, count, bottom, cw: (w - 48) / cols, rh: (bottom - 36) / count, tab: (w - 16) / 6 };
}

const arp: Face = {
  draw(p) {
    const { w, h, arp: ctx } = p;
    if (!ctx) return;
    const v = arpValues(p.v),
      { voices, key, octave } = ctx;
    const { start, cols, count, bottom, cw, rh, tab } = arpGrid(v, voices, w, h);
    const rows = arpRows(v, voices);
    const pos = phase(p) * v.rate * v.length;
    let step = Math.floor(pos);
    if (step % 2 === 1 && pos - step < v.swing) step--;
    const here = step < 0 ? -1 : step % v.length;
    [...directions, v.length > 16 ? (start ? `17–${v.length}` : "01–16") : "Custom"].forEach((label, i) => {
      const x = 8 + i * tab,
        active = label === v.direction;
      bar(p, x, 6, tab - 3, 23, active ? p.accent : p.ink, active ? 0.17 : 0.045);
      if (active) bar(p, x, 28, tab - 3, 1, p.accent);
      text(p, label, x + tab / 2 - 1, 18, 10, active ? p.accent : p.ink, "center");
    });
    if (!ctx.degrees.length) {
      text(p, "Connect Chords to start", w / 2, h / 2, 12, p.ink, "center");
      return;
    }
    const live = p.in
      .filter((e) => holds(p, e))
      .map(degree)
      .filter(Number.isFinite);
    const notes = live.length ? live : ctx.degrees;
    const x = (i: number) => 40 + (i + 0.5) * cw,
      y = (k: number) => bottom - (k + 0.5) * rh;
    for (let k = 0; k < count; k++) {
      const root = k % voices === 0;
      const register=octave+Math.floor(k/voices),d=notes[(k%voices)%notes.length]
      const label=pitchName(ctx.chromatic?midi(key,register,0)+d:midi(key,register,d));
      if (rh >= 10 || root)
        text(p, label, 33, y(k), Math.min(11, Math.max(9, rh - 1)), rows[here] === k ? p.ink : root ? p.accent : p.dim, "right");
      bar(p, 40, y(k) - rh / 2 + 1, w - 48, rh - 2, root ? p.accent : p.ink, root ? 0.065 : 0.026);
      for (let i = 0; i < cols; i++) dot(p, x(i), y(k), 1, p.dim, 0.45);
    }
    let prev: number[] | undefined;
    for (let i = 0; i < cols; i++) {
      const j = start + i,
        k = rows[j],
        active = j === here;
      const color = active ? p.ink : p.accent;
      if (active) bar(p, x(i) - cw / 2, 36, cw, h - 42, p.accent, 0.11);
      if (k !== null) {
        const pt = [x(i), y(k)];
        if (prev) {
          path(p, [prev, pt]);
          stroke(p, p.accent, 1.25, 0.56);
        }
        prev = pt;
        const r = Math.min(cw * 0.29, rh * 0.36, 6);
        if (active) dot(p, x(i), y(k), r + 5, p.accent, 0.26);
        dot(p, x(i), y(k), r, color, 0.65 + 0.35 * v.force[j]);
        if (r > 3) dot(p, x(i), y(k), 1.6, p.ink);
      } else prev = undefined;
      const wide = Math.min(32, cw * 0.65);
      bar(p, x(i) - wide / 2, h - 46, wide, 24, p.ink, 0.07);
      bar(p, x(i) - wide / 2, h - 22 - 24 * v.force[j], wide, 24 * v.force[j], color, k === null ? 0.12 : active ? 1 : 0.72);
      text(p, String(j + 1).padStart(2, "0"), x(i), h - 10, 9, active ? p.ink : p.dim, "center");
    }
    text(p, "VEL", 33, h - 33, 10, p.dim, "right");
    text(p, "STEP", 33, h - 10, 9, p.dim, "right");
  },
  grab(raw, t, ctx) {
    if (!ctx) return;
    const v = arpValues(raw),
      { voices } = ctx;
    const { start, cols, count, bottom, cw, rh, tab } = arpGrid(v, voices, t.w, t.h);
    if (t.y < 33) {
      const index = Math.floor((t.x - 8) / tab);
      if (index === 5 && v.length > 16) return () => ({ page: start ? 0 : 1 });
      if (index === 5) return () => ({ direction: "Custom" });
      const direction = directions[index];
      if (!direction) return;
      const length = Math.max(v.length, Math.min(32, direction === "Bounce" ? 2 * count - 2 : count));
      const seed = direction === "Shuffle" ? Math.floor(Math.random() * 1e9) : v.seed;
      return () => ({ direction, length, seed });
    }
    if (t.x < 40 || !ctx.degrees.length) return;
    const rows = arpRows(v, voices),
      force = [...v.force];
    return (q) => {
      const i = start + clamp(Math.floor((q.x - 40) / cw), 0, cols - 1);
      if (t.y >= bottom) {
        force[i] = Math.round(100 * clamp((t.h - 22 - q.y) / 24, 0.05, 1)) / 100;
        return { force: [...force] };
      }
      const k = clamp(Math.floor((bottom - q.y) / rh), 0, count - 1);
      rows[i] = q.tap && rows[i] === k ? null : k;
      return asCustom(rows, voices);
    };
  },
};

const canon: Face = {
  draw(p) {
    const { w, h, v } = p,
      lead = p.cycle(Math.max(0, Math.floor(p.song)), "in"),
      base = Math.max(0, Math.floor(p.song));
    const y = (d: number) => h - 18 - ((d + 7) / 28) * (h - 34),
      x = (t: number) => 10 + t * (w - 20);
    for (let i = 0; i <= 8; i++) bar(p, x(i / 8), 8, 1, h - 16, p.line, i % 4 ? 0.35 : 0.8);
    const f = p.now < 0 ? -1 : p.song - base;
    for (const e of lead) {
      const s = e.s - base,
        d = degree(e),
        wide = Math.min(1 - s, e.e - e.s, 0.2) * (w - 20) - 2;
      if (!Number.isFinite(d)) continue;
      const g = f >= s ? Math.exp(-(f - s) / p.cps / 0.3) : 0,
        t = (s + v.time) % 1,
        k = f >= t ? Math.exp(-(f - t) / p.cps / 0.3) : 0;
      path(p, [[x(s) + 2, y(d)], [x(s + v.time) + 2, y(d + v.interval)]]);
      stroke(p, p.dim, 1, 0.35);
      bar(p, x(s), y(d) - 2.5, wide, 5, g > 0.4 ? p.ink : p.accent, 0.8 + 0.2 * g);
      p.c.globalAlpha = 0.3 + 0.7 * Math.max(k, v.soft * 0.7);
      p.c.strokeStyle = k > 0.4 ? p.ink : p.accent;
      p.c.lineWidth = 1;
      p.c.strokeRect(x(t) + 0.5, y(d + v.interval) - 2.5, Math.max(2, Math.min(wide, x(1) - x(t))), 5);
      p.c.globalAlpha = 1;
    }
    if (f >= 0) bar(p, x(f), 6, 1, h - 12, p.ink, 0.6);
    if (!lead.length) text(p, "waiting for a melody", w / 2, h / 2, 10, p.ink, "center");
  },
  grab(v) {
    const times = modules.canon.params[0].options as number[];
    return (q) => ({
      time: times[clamp(times.indexOf(v.time) + Math.round(q.dx / 22), 0, times.length - 1)],
      interval: clamp(Math.round(v.interval - q.dy / 8), -7, 14),
    });
  },
};

const chance: Face = {
  draw(p) {
    const { w, h, v } = p,
      first = Math.floor(Math.max(0, p.song) / 4) * 4,
      rh = (h - 16) / 4,
      wide = w - 40;
    for (let r = 0; r < 4; r++) {
      const y = 8 + (r + 0.5) * rh;
      bar(p, 10, y, wide, 1, p.line, 0.9);
      const kept = p.cycle(first + r).map((e) => e.s.toFixed(4));
      for (const e of p.cycle(first + r, "in")) {
        const x = 12 + (e.s - first - r) * wide,
          ago = p.now < 0 ? -1 : (p.song - e.s) / p.cps;
        const g = ago >= 0 ? Math.exp(-ago / 0.35) : 0;
        if (kept.includes(e.s.toFixed(4))) {
          if (g > 0.03) dot(p, x, y, 5 + 9 * g, p.accent, 0.35 * g);
          dot(p, x, y, 4, g > 0.4 ? p.ink : p.accent);
        } else {
          p.c.beginPath();
          p.c.arc(x, y + 6 * g, 3, 0, TAU);
          stroke(p, p.dim, 1, 0.8);
        }
      }
      if (p.now >= 0 && Math.floor(p.song) - first === r) bar(p, 12 + (p.song - first - r) * wide, y - rh / 2 + 2, 1, rh - 4, p.ink, 0.6);
    }
    const k = (h - 20) * p.at("keep");
    bar(p, w - 18, 10, 6, h - 20, p.ink, 0.07);
    bar(p, w - 18, h - 10 - k, 6, k, p.accent, 0.9);
  },
  grab: (v) => (q) => ({ keep: clamp(Math.round((v.keep - q.dy / 120) * 100) / 100) }),
};

const twist: Face = {
  draw(p) {
    const { w, h, v } = p,
      x = w / 2,
      y = h / 2,
      r = Math.min(w, h) / 2 - 16;
    const round = Math.floor(Math.max(0, p.song) / v.every) * v.every,
      here = p.now < 0 ? -1 : Math.floor(p.song) - round;
    for (let k = 0; k < v.every; k++) {
      const a = (k / v.every) * TAU - Math.PI / 2 + 0.035,
        b = ((k + 1) / v.every) * TAU - Math.PI / 2 - 0.035,
        last = k === v.every - 1;
      p.c.beginPath();
      p.c.arc(x, y, r, a, b);
      stroke(p, last ? p.accent : p.dim, last ? 4 : 2, k === here ? 1 : last ? 0.75 : 0.5);
      // Every hit of the round. The twisted bar is visibly another shape.
      for (const e of p.cycle(round + k)) {
        const u = ((e.s - round) / v.every) * TAU - Math.PI / 2,
          ago = p.now < 0 ? -1 : (p.song - e.s) / p.cps;
        const g = ago >= 0 ? Math.exp(-ago / 0.3) : 0,
          len = 12 + 9 * g;
        path(p, [[x + Math.cos(u) * (r - 6), y + Math.sin(u) * (r - 6)], [x + Math.cos(u) * (r - 6 - len), y + Math.sin(u) * (r - 6 - len)]]);
        stroke(p, g > 0.35 ? p.ink : last ? p.accent : p.dim, 1.5, 0.75 + 0.25 * g);
      }
    }
    if (p.now >= 0) {
      const a = ((p.song - round) / v.every) * TAU - Math.PI / 2;
      dot(p, x + Math.cos(a) * r, y + Math.sin(a) * r, 4, p.ink);
    }
    text(p, v.twist, x, y - 5, 12, here === v.every - 1 ? p.ink : p.accent, "center");
    text(p, "bar " + v.every, x, y + 11, 10, p.dim, "center");
  },
  grab: (v) => (q) => {
    const list = modules.twist.params[1].options as string[];
    if (q.tap) return { twist: list[(list.indexOf(v.twist) + 1) % list.length] };
    return { every: clamp(Math.round(v.every - q.dy / 16), 2, 8) };
  },
};

const speed: Face = {
  draw(p) {
    const { w, h, v } = p,
      base = Math.max(0, Math.floor(p.song)),
      x = (t: number) => 12 + t * (w - 24),
      f = p.now < 0 ? -1 : p.song - base;
    bar(p, 12, 26, w - 24, 1, p.line);
    bar(p, 12, h - 26, w - 24, 1, p.line);
    const lines = p.cycle(base);
    for (const e of p.cycle(base, "in")) dot(p, x(e.s - base), 26, 3, p.dim);
    for (const e of lines) {
      const s = e.s - base,
        from = (e.s * v.factor) % 1,
        g = f >= s ? Math.exp(-(f - s) / p.cps / 0.3) : 0;
      p.c.beginPath();
      p.c.moveTo(x(from), 30);
      p.c.bezierCurveTo(x(from), h / 2, x(s), h / 2, x(s), h - 30);
      stroke(p, p.accent, 1, 0.25 + 0.75 * g);
      dot(p, x(s), h - 26, 3.5 + 2 * g, g > 0.4 ? p.ink : p.accent);
    }
    if (f >= 0) bar(p, x(f), h - 38, 1, 24, p.ink, 0.7);
    text(p, "×" + fraction(v.factor), w - 12, h / 2, 13, p.ink, "right");
  },
  grab(v) {
    const list = modules.speed.params[0].options as number[];
    return (q) => ({ factor: list[clamp(list.indexOf(v.factor) + Math.round(q.dx / 26), 0, list.length - 1)] });
  },
};

/** The wave as it is synthesised, frequency modulation included. */
function wave(shape: string, t: number, fm: number) {
  const u = (((t + (fm * Math.sin(TAU * t)) / TAU) % 1) + 1) % 1;
  if (shape === "noise") return (Math.sin(Math.floor(t * 60) * 91.7) * 9341.3) % 1;
  if (shape === "sine") return Math.sin(TAU * u);
  if (shape === "triangle") return 1 - 4 * Math.abs(((u + 0.75) % 1) - 0.5);
  if (shape === "square") return u < 0.5 ? 0.8 : -0.8;
  if (shape === "supersaw") {
    let sum = 0;
    for (let i = -2; i <= 2; i++) sum += 2 * (((u * (1 + i * 0.045) + i * 0.17 + 5) % 1) - 0.5);
    return sum / 3.2;
  }
  return 2 * u - 1;
}
/** Time to a place on the envelope and back. Short times get the room. */
const wide = (seconds: number, limit: number) => Math.sqrt(seconds / limit);
const envelope = (v: Values, w: number) => {
  const unit = (w - 24) / 4;
  const a = 12 + wide(v.attack, 2) * unit,
    d = a + wide(v.decay, 2) * unit,
    s = d + unit * 0.7;
  return { unit, a, d, s, r: s + wide(v.release, 4) * unit * 1.3 };
};
const synth: Face = {
  draw(p) {
    const { w, h } = p,
      v = { ...p.v, attack: p.at("attack"), release: p.at("release") } as Values,
      split = 84,
      e = envelope(v, w),
      top = split + 16,
      low = h - 12;
    const last = latest(p);
    let loud = 0,
      place: number[] | undefined;
    const height = (k: number) => low - k * (low - top);
    if (last) {
      const t = (p.now - last.s) / p.cps,
        held = (last.e - last.s) / p.cps;
      const gate = (u: number) =>
        u < v.attack ? u / v.attack : u < v.attack + v.decay ? mix(1, v.sustain, (u - v.attack) / v.decay) : v.sustain;
      const off = t - held;
      loud = off < 0 ? gate(t) : gate(held) * Math.max(0, 1 - off / Math.max(0.01, v.release));
      if (loud > 0.002) {
        const x =
          off >= 0
            ? e.s + wide(Math.min(off, v.release), 4) * e.unit * 1.3
            : t < v.attack
              ? 12 + wide(t, 2) * e.unit
              : t < v.attack + v.decay
                ? e.a + wide(t - v.attack, 2) * e.unit
                : mix(e.d, e.s, clamp((t - v.attack - v.decay) / Math.max(0.05, held - v.attack - v.decay)));
        place = [x, height(loud)];
      }
    }
    const fm = p.at("fm"),
      size = 0.42 + 0.58 * (p.now < 0 ? 1 : loud);
    path(p, Array.from({ length: 140 }, (_, i) => [12 + (i / 139) * (w - 24), 44 - wave(v.wave, (i / 139) * 2.5, fm) * 27 * size]));
    stroke(p, p.accent, 1.4 + loud, 0.55 + 0.45 * loud);
    text(p, v.wave, w - 12, 12, 9, p.dim, "right");
    bar(p, 12, split, w - 24, 1, p.line);
    const shape = [[12, low], [e.a, top], [e.d, height(v.sustain)], [e.s, height(v.sustain)], [e.r, low]];
    path(p, shape);
    fill(p, p.accent, 0.08);
    path(p, shape);
    stroke(p, p.accent, 1.2, 0.8);
    for (const [x, y] of [shape[1], shape[2], shape[4]]) {
      p.c.fillStyle = "#0b0c11";
      p.c.fillRect(x - 3.5, y - 3.5, 7, 7);
      p.c.strokeStyle = p.accent;
      p.c.lineWidth = 1.2;
      p.c.strokeRect(x - 3.5, y - 3.5, 7, 7);
    }
    if (place) {
      dot(p, place[0], place[1], 8, p.accent, 0.3);
      dot(p, place[0], place[1], 3, p.ink);
    }
  },
  grab(v, t) {
    const waves = modules.synth.params[0].options as string[];
    if (t.y < 84) return (q) => (q.tap ? { wave: waves[(waves.indexOf(v.wave) + 1) % waves.length] } : { fm: clamp(Math.round((v.fm - q.dy / 20) * 10) / 10, 0, 8) });
    const e = envelope(v, t.w),
      unit = e.unit;
    const near = [e.a, e.d, e.r].map((x) => Math.abs(x - t.x)),
      k = near.indexOf(Math.min(...near));
    const back = (x: number, limit: number, span = unit) => +(clamp(x / span) ** 2 * limit).toFixed(3);
    const sustain = (q: Touch) => clamp(Math.round((1 - (q.y - 100) / (q.h - 112)) * 100) / 100);
    if (k === 0) return (q) => ({ attack: Math.max(0.001, back(e.a - 12 + q.dx, 2)) });
    if (k === 1) return (q) => ({ decay: Math.max(0.01, back(e.d - e.a + q.dx, 2)), ...(q.tap ? {} : { sustain: sustain(q) }) });
    return (q) => ({ release: Math.max(0.01, back(e.r - e.s + q.dx, 4, unit * 1.3)) });
  },
};

// The recording itself, fetched once per instrument and kept as an outline.
const outlines = new Map<string, { shape: [number, number][]; seconds: number; whole: number } | "waiting" | "missing">();
function outline(name: string, most = 4) {
  const key = most === 4 ? name : name + " whole",
    kept = outlines.get(key);
  if (kept) return kept;
  outlines.set(key, "waiting");
  const bank = (soundMap as any).get()[name]?.data?.samples;
  const value = { s: name, n: 0, note: 60, speed: 1 };
  Promise.resolve()
    .then(() => {
      if (!bank) throw Error("No such instrument");
      return (getSampleBuffer as any)(value, bank);
    })
    .then(({ buffer }: { buffer: AudioBuffer }) => {
      const data = buffer.getChannelData(0),
        end = Math.min(data.length, buffer.sampleRate * most),
        step = Math.max(1, Math.floor(end / 220));
      let top = 0.001;
      const shape = Array.from({ length: 220 }, (_, i): [number, number] => {
        let low = 0,
          high = 0;
        for (let k = i * step; k < (i + 1) * step && k < end; k += 3) {
          low = Math.min(low, data[k]);
          high = Math.max(high, data[k]);
        }
        top = Math.max(top, high, -low);
        return [low, high];
      });
      outlines.set(key, { shape: shape.map(([a, b]) => [a / top, b / top]), seconds: end / buffer.sampleRate, whole: buffer.duration });
    })
    .catch(() => {
      outlines.set(key, "missing");
      setTimeout(() => outlines.delete(key), 15000);
    });
  return "waiting" as const;
}
/** A file has arrived under this name. Look again. */
export const renewed = (name: string) => (outlines.delete(name + " whole"), outlines.delete(name));
/** Fetch what an instrument is about to play, so the first bar is not silent. */
export function warm(v: Values, notes: Ev[]) {
  const s = instrumentOf(v),
    bank = (soundMap as any).get()[s]?.data?.samples;
  if (!bank) return;
  for (const note of new Set(notes.map((e) => e.v?.note)))
    if (note !== undefined || !instrumentNames[v.sound]) Promise.resolve((getSampleBuffer as any)({ s, n: 0, note }, bank)).catch(() => {});
}
const sampler: Face = {
  draw(p) {
    const { w, h, v } = p,
      o = outline(instrumentOf(v)),
      y = h / 2;
    bar(p, 10, y, w - 20, 1, p.line);
    if (typeof o === "string") {
      text(p, o === "waiting" ? "fetching the recording…" : "needs a network connection once", w / 2, y + 15, 10, p.dim, "center");
      return;
    }
    region(p);
    const unit = (w - 20) / o.shape.length;
    const heads = p.out
      .filter((e) => p.now >= e.s)
      .map((e) => ({ t: sampleTime(p,e,o.whole), g: glow(p, e, 0.9) }))
      .filter((a) => a.t < o.seconds && a.g > 0.03);
    const loud = Math.max(0, ...heads.map((a) => a.g));
    o.shape.forEach(([a, b], i) => bar(p, 10 + i * unit, y - b * (h / 2 - 10), Math.max(1, unit - 0.4), Math.max(1, (b - a) * (h / 2 - 10)), p.accent, 0.45 + 0.4 * loud));
    for (const a of heads) bar(p, 10 + (a.t / o.seconds) * (w - 20), 8, 1.5, h - 16, p.ink, a.g);
  },
  grab(v) {
    const list = Object.keys(instrumentNames);
    return (q) => (q.tap ? {} : { sound: list[clamp(list.indexOf(v.sound) + Math.round(q.dx / 24), 0, list.length - 1)], other: "" });
  },
};

/** One struck drum: its body rings on the skin, with the stroke beside it. */
const drum: Face = {
  draw(p) {
    const { w, h, v } = p,
      tune = p.at("tune"),
      long = p.at("length"),
      dry = ["snare", "clap", "hat", "shaker"].includes(v.voice),
      seconds = drumHits[v.voice].length * long;
    const last = latest(p),
      ago = last ? (p.now - last.s) / p.cps : 9,
      g = Math.exp(-ago / Math.max(0.05, seconds * 0.5));
    const r = Math.min(34, h / 2 - 20) * 2 ** (-tune / 40),
      x = 58,
      y = h / 2;
    for (let i = 3; i > 0; i--) {
      p.c.beginPath();
      p.c.arc(x, y, r + (1 - g) * i * 13 + i * 2, 0, TAU);
      stroke(p, p.accent, 1, last ? g * (0.75 - i * 0.18) : 0);
    }
    p.c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * TAU,
        // Noise has a ragged edge. A skin moves in a few even waves.
        k = dry ? ((Math.sin(i * 127.1) * 43758.5) % 1) * 5 * (0.5 + g * 1.6) : Math.sin(a * 4) * 6 * g * Math.cos(ago * 60);
      p.c.lineTo(x + Math.cos(a) * (r + k), y + Math.sin(a) * (r + k));
    }
    p.c.closePath();
    fill(p, g > 0.5 ? p.ink : p.accent, 0.12 + 0.8 * g);
    stroke(p, p.accent, 1.5);
    const left = 116,
      span = w - left - 12;
    bar(p, left, y, span, 1, p.line);
    const pitch = 2 ** (tune / 12);
    path(p, Array.from({ length: 160 }, (_, i) => {
      const t = i / 159,
        e = Math.exp((-t * 1.1) / Math.max(0.02, seconds)),
        s = dry ? (Math.sin(i * 91.7 * pitch) * 9341.3) % 1 : Math.sin(TAU * (t * 9 * pitch + (1 - Math.exp(-t * 14)) * 2.2));
      return [left + t * span, y - s * e * (h / 2 - 16)];
    }));
    stroke(p, p.accent, 1.3, 0.55 + 0.45 * g);
    if (ago < 1.1) bar(p, left + (ago / 1.1) * span, 12, 1, h - 24, p.ink, 0.6);
    if (!p.cycle(Math.max(0, Math.floor(p.song))).length) text(p, "waiting for a rhythm", w - 12, h - 12, 9, p.ink, "right");
  },
  grab(v) {
    const list = Object.keys(drumHits);
    return (q) =>
      q.tap
        ? v.sound
          ? {}
          : { voice: list[(list.indexOf(v.voice) + 1) % list.length] }
        : { tune: clamp(Math.round(v.tune + q.dx / 9), -12, 12), length: +clamp(v.length * 2 ** (-q.dy / 45), 0.2, 4).toFixed(2) };
  },
};

/** A chord as lines on top of each other. Those that go on are lit. */
const voice: Face = {
  draw(p) {
    const { w, h, v } = p,
      row = (h - 16) / takes.length;
    const last = latest(p),
      g = last ? Math.exp(-(p.now - last.s) / p.cps / 0.3) : 0;
    takes.forEach((take, k) => {
      const y = 8 + k * row,
        on = take === v.take;
      if (on) bar(p, 6, y, w - 12, row, p.accent, 0.14);
      text(p, take, 12, y + row / 2, 10, on ? p.ink : p.dim);
      for (let i = 0; i < 4; i++) {
        const kept = take === "lowest" ? i === 0 : take === "highest" ? i === 3 : take === "middle" ? i === 1 || i === 2 : take === "all but lowest" ? i > 0 : i < 3;
        bar(p, 126 + i * ((w - 142) / 4), y + row / 2 - 3, (w - 142) / 4 - 4, 6, on && g > 0.5 && kept ? p.ink : on ? p.accent : p.dim, kept ? (on ? 1 : 0.5) : 0.12);
      }
    });
  },
  grab: () => (t) => ({ take: takes[clamp(Math.floor(((t.y - 8) / (t.h - 16)) * takes.length), 0, takes.length - 1)] }),
};
/** What is let through, from low to high, cut into pieces by the chop. */
const master: Face = {
  draw(p) {
    const { w, h, v } = p,
      tone = p.at("tone"),
      chop = p.at("chop"),
      level = p.at("level"),
      n = v.times,
      f = p.now < 0 ? -1 : (((p.song % 1) + 1) % 1) * n;
    // The same curve as the filter has: closed at either end, open between.
    const edge = Math.abs(tone) < 0.02 ? -1 : across(Math.max(40, Math.min(16000, ((tone < 0 ? 1 + tone * 0.7 : tone * 0.7) * 11) ** 4)));
    for (let i = 0; i < 64; i++) {
      const u = (i + 0.5) / 64,
        open = edge < 0 ? 1 : clamp(tone < 0 ? 1 - (u - edge) * 5 : 1 - (edge - u) * 5),
        cut = Math.floor((u * n * 2) % 2) ? 1 - chop : 1,
        tall = (h - 28) * level * (0.12 + 0.88 * open) * (0.35 + 0.65 * cut);
      bar(p, 12 + ((w - 24) * i) / 64, h - 14 - tall, (w - 24) / 64 - 1, tall, p.accent, 0.3 + 0.6 * open * cut);
    }
    bar(p, w / 2, 8, 1, h - 16, p.line);
    if (f >= 0) bar(p, 12 + ((w - 24) * f) / n, h - 9, (w - 24) / n - 1, 3, p.ink, 0.8);
  },
  grab: (v) => (q) => {
    if (q.tap) return {};
    // It finds the open middle by itself.
    const tone = clamp(Math.round((v.tone + (q.dx / q.w) * 2) * 100) / 100, -1, 1);
    return { tone: Math.abs(tone) < 0.06 ? 0 : tone, chop: clamp(Math.round((v.chop - q.dy / 100) * 100) / 100) };
  },
};
/** The latest moments of what is heard, as it moves the picture. */
const trails = new Map<string, number[]>();
const listen: Face = {
  draw(p) {
    const { w, h } = p,
      many = 72;
    let trail = trails.get(p.id);
    if (!trail) trails.set(p.id, (trail = Array(many).fill(0)));
    if (p.now >= 0) {
      trail.push(p.level(p.now));
      trail.shift();
    }
    trail.forEach((v, i) => bar(p, 12 + (i * (w - 24)) / many, h - 14 - v * (h - 28), (w - 24) / many - 1, Math.max(1, v * (h - 28)), i === many - 1 ? p.ink : p.accent, 0.2 + (0.75 * i) / many));
  },
  grab: (v) => (q) => (q.tap ? {} : { reach: clamp(Math.round(v.reach * 2 ** (-q.dy / 40) * 20) / 20, 0.2, 3) }),
};

/** Live: what has just landed, by height and force. A take: its events, to be moved by hand. */
const landings: Face = {
  draw(p) {
    const { v, w } = p,
      h = p.h - 38,
      tones = v.gives !== "hits",
      x0 = 10,
      wide = w - 20,
      y = (step: number, force: number) => (tones ? h - 10 - (step / Math.max(1, v.steps)) * (h - 22) : h - 10);
    const mark = (x: number, step: number, force: number, g: number, alpha = 1) => {
      if (tones) (bar(p, x, y(step, force) - 2, 5, 4, g > 0.4 ? p.ink : p.accent, alpha * (0.35 + 0.65 * force)), g > 0.05 && dot(p, x + 2, y(step, force), 5 + 8 * g, p.accent, 0.35 * g));
      else (bar(p, x, h - 10 - force * (h - 24), 2.5, force * (h - 24), g > 0.4 ? p.ink : p.accent, alpha), dot(p, x + 1.2, h - 10 - force * (h - 24), 2.6 + 2 * g, g > 0.4 ? p.ink : p.accent, alpha));
    };
    const t = p.taking,
      bars = t?.bars ?? v.bars;
    bar(p, x0, h - 9, wide, 1, p.line);
    if (t || v.from === "take") {
      for (let i = 0; i <= bars * 4; i++) bar(p, x0 + (i / (bars * 4)) * wide, i % 4 ? h - 14 : 8, 1, i % 4 ? 5 : h - 17, p.line, i % 4 ? 0.7 : 1);
      const at = t ? (p.clock ?? -1) - t.from : p.now < 0 ? -1 : ((p.song % bars) + bars) % bars;
      if (t) for (const e of t.list) mark(x0 + (e[0] / bars) * wide, e[1], e[2], Math.exp(-(at - e[0]) * 5));
      else for (const e of settledTake(v)) mark(x0 + (e.at / bars) * wide, e.step, e.force, at >= e.at ? Math.exp(-(at - e.at) * 6) : 0);
      if (at >= 0 && at <= bars) bar(p, x0 + (at / bars) * wide, 6, 1.5, h - 14, t ? "#ff4d4d" : p.ink, 0.85);
      if (t && at < 0) text(p, "begins with the next bar", w / 2, h / 2, 11, p.ink, "center");
      return;
    }
    // The newest is to the right, and two bars fit.
    if (p.now >= 0) for (const e of p.out) if (e.s <= p.now + 0.3 && p.now - e.s < 2) mark(x0 + wide - 8 - ((p.now - Math.min(p.now, e.s)) / 2) * (wide - 8), Number(e.v?.n ?? 0), Number(e.v?.velocity ?? 1), glow(p, e, 0.25), 1 - Math.max(0, p.now - e.s) / 2.2);
    if (!p.world) text(p, "patch a World into it", w / 2, h / 2, 11, p.ink, "center");
    else if (!p.out.some((e) => p.now - e.s < 2)) text(p, p.now < 0 ? "press Play" : "waiting for something to land", w / 2, h / 2, 10, p.dim, "center");
  },
  grab(v, t) {
    if (v.from !== "take") return;
    const h = t.h - 38,
      tones = v.gives !== "hits",
      at = (x: number) => clamp((x - 10) / (t.w - 20), 0, 0.99999) * v.bars,
      step = (y: number) => clamp(Math.round(((h - 10 - y) / (h - 22)) * v.steps), 0, v.steps),
      force = (y: number) => +clamp((h - 10 - y) / (h - 24), 0.05, 1).toFixed(2);
    const take = v.take as Struck[],
      seen = (e: Struck) => (v.grid === "as they fall" ? e[0] : gridded(e[0], v.grid) % v.bars),
      near = take
        .map((e, i) => ({ i, d: Math.hypot(((seen(e) - at(t.x)) / v.bars) * (t.w - 20), tones ? ((e[1] - step(t.y)) / Math.max(1, v.steps)) * (h - 22) : 0) }))
        .filter((a) => a.d < 9)
        .sort((a, b) => a.d - b.d)[0];
    const kept = (list: Struck[]) => ({ take: list.sort((a, b) => a[0] - b[0]) });
    if (near) {
      const old = take[near.i],
        rest = take.filter((_, i) => i !== near.i);
      return (q) => (q.tap ? kept([...rest]) : kept([...rest, [+clamp(old[0] + (q.dx / (t.w - 20)) * v.bars, 0, v.bars - 1e-4).toFixed(5), tones ? clamp(old[1] - Math.round((q.dy / (h - 22)) * v.steps), 0, v.steps) : old[1], tones ? old[2] : +clamp(old[2] - q.dy / (h - 24), 0.05, 1).toFixed(2), old[3]]]));
    }
    return (q) => (q.tap && take.length < 512 ? kept([...take, [+at(t.x).toFixed(5), tones ? step(t.y) : 0, tones ? 0.8 : force(t.y), 0.5]]) : undefined);
  },
};
/** The way something has moved lately, within the range that counts. */
const motion: Face = {
  draw(p) {
    const { v, w } = p,
      h = p.h - 38,
      many = 90;
    let trail = trails.get(p.id);
    if (!trail) trails.set(p.id, (trail = Array(many).fill(0.5)));
    trail.push(p.level(0));
    trail.shift();
    const y = (u: number) => h - 8 - u * (h - 18);
    for (const u of [0, 1]) bar(p, 10, y(u), w - 20, 1, p.line);
    path(p, trail.map((u, i) => [10 + (i / (many - 1)) * (w - 28), y(u)]));
    stroke(p, p.accent, 1.5, 0.9);
    dot(p, w - 18, y(trail[many - 1]), 4, p.ink);
    const t = p.world && thingIn(p.world, v.source);
    if (!t) text(p, p.world ? "choose what to follow" : "patch a World into it", w / 2, h / 2, 11, p.ink, "center");
  },
  grab: (v) => (q) => {
    if (q.tap) return {};
    const mid = (v.low + v.high) / 2 + (q.dx / q.w) * 4,
      half = clamp(((v.high - v.low) / 2) * 2 ** (-q.dy / 60), 0.05, 8);
    return { low: +clamp(mid - half, -10, 10).toFixed(2), high: +clamp(mid + half, -10, 12).toFixed(2) };
  },
};
/** The kit in small, with the drum that is taken out in front. */
const pick: Face = {
  draw(p) {
    const { w, h, v } = p,
      rh = (h - 16) / 5,
      cw = (w - 62) / 16,
      last = latest(p),
      g = last ? Math.exp(-(p.now - last.s) / p.cps / 0.16) : 0;
    drumRows.forEach((name, r) => {
      const y = 8 + r * rh,
        on = name === v.row;
      if (on) bar(p, 6, y, w - 12, rh, p.accent, 0.14 + 0.5 * g);
      text(p, name, 12, y + rh / 2, 10, on ? p.ink : p.dim);
      for (let i = 0; i < 16; i++) {
        const hit = p.kit && i < (p.kit.lengths?.[r] ?? 16) ? p.kit.rows[r][i] : 0,
          tall = hit ? (rh - 8) * (0.3 + 0.7 * hit) : 2;
        bar(p, 52 + i * cw, y + rh - 4 - tall, cw - 2, tall, on ? (g > 0.5 ? p.ink : p.accent) : p.dim, hit ? (on ? 1 : 0.45) : 0.25);
      }
    });
    if (!p.kit) text(p, "connect Drums", w - 12, 14, 9, p.ink, "right");
  },
  grab: () => (t) => ({ row: drumRows[clamp(Math.floor(((t.y - 8) / (t.h - 16)) * 5), 0, 4)] }),
};

const own: Face = {
  draw(p) {
    const { w, h, v } = p,
      low = h - 34,
      y = low / 2 + 4;
    bar(p, 10, y, w - 20, 1, p.line);
    const o = v.sound ? outline(v.sound) : "missing";
    if (typeof o === "string") {
      text(p, o === "waiting" ? "reading the file…" : v.sound ? "this sound is not on this device" : "no sound yet", w / 2, y + 15, 10, p.dim, "center");
      return;
    }
    region(p);
    const unit = (w - 20) / o.shape.length,
      start = p.at("start");
    const heads = p.out
      .filter((e) => p.now >= e.s)
      .map((e) => ({ t: sampleTime(p,e,o.whole), g: Math.exp(-(p.now - e.s) / p.cps / 3) }))
      .filter((a) => a.t < o.seconds);
    o.shape.forEach(([a, b], i) => bar(p, 10 + i * unit, y - b * (low / 2 - 6), Math.max(1, unit - 0.4), Math.max(1, (b - a) * (low / 2 - 6)), p.accent, (i / o.shape.length) * o.seconds < start * o.whole ? 0.18 : 0.75));
    bar(p, 10 + Math.min(1, (start * o.whole) / o.seconds) * (w - 20), 4, 2, low, p.ink);
    for (const a of heads) bar(p, 10 + (a.t / o.seconds) * (w - 20), 6, 1.5, low - 4, p.ink, 0.3 + 0.7 * a.g);
  },
  grab: (v) => (q) => (q.tap ? {} : { start: clamp(Math.round((v.start + q.dx / (q.w - 20)) * 100) / 100, 0, 0.95) }),
};

/** Where the pads and the grid lie. The first pad is the lowest to the left, as on a machine with pads. */
function padGrid(w: number, h: number, bars: number) {
  const side = Math.min(h - 12, w * 0.46),
    x0 = 10 + side + 12,
    many = bars * STEPS;
  return { side, one: side / 4, x0, cw: (w - 10 - x0) / many, rh: side / PADS, many };
}
/** Sounds under a finger on the module itself. */
const hand_ = fingers();
const padsFace: Face = {
  draw(p) {
    const { w, v } = p,
      kit = v.kit as Kit,
      g = padGrid(w, p.h - 30, kit.bars),
      lit = new Float32Array(PADS);
    for (const e of p.out) {
      const i = padHex.indexOf(e.v?.color),
        gone = p.now - e.s;
      if (i >= 0 && p.now >= 0 && gone >= 0) lit[i] = Math.max(lit[i], 1 - gone / p.cps / 0.35);
    }
    kit.pads.forEach((pad, i) => {
      const x = 10 + (i % 4) * g.one,
        y = 6 + (3 - Math.floor(i / 4)) * g.one,
        on = lit[i];
      bar(p, x, y, g.one - 3, g.one - 3, pad.sound ? padHex[i] : p.line, pad.sound ? (pad.mute ? 0.12 : 0.28 + 0.72 * on) : 0.4);
      if (pad.sound && i === v.lead - 1) bar(p, x, y + g.one - 5, g.one - 3, 2, padHex[i]);
      if (pad.sound) text(p, padName(pad, i).slice(0, Math.floor((g.one - 8) / 5)), x + 4, y + 9, 8, on > 0.5 ? "#000" : p.ink);
    });
    const at = p.now < 0 ? -1 : (p.song % kit.bars) * STEPS;
    for (let t = 0; t < g.many; t += 4) bar(p, g.x0 + t * g.cw, 6, 1, g.side - 3, p.line, t % STEPS ? 0.5 : 1);
    for (const n of kit.hits) {
      const from = swungAt(n.at, kit.swing),
        on = at >= from && at < from + Math.max(1, n.long);
      bar(p, g.x0 + from * g.cw + 1, 6 + n.pad * g.rh + 1, Math.max(2, Math.min(n.long, 1e3) * g.cw - 2), Math.max(2, g.rh - 2), on ? p.ink : padHex[n.pad], on ? 1 : kit.pads[n.pad].mute || !kit.pads[n.pad].sound ? 0.2 : 0.35 + 0.65 * n.force);
    }
    if (at >= 0) bar(p, g.x0 + at * g.cw, 4, 1.5, g.side + 1, p.ink);
  },
  grab: (v, t) => {
    const kit = v.kit as Kit,
      g = padGrid(t.w, t.h - 30, kit.bars);
    if (t.y < 6 || t.y > 6 + g.side) return;
    if (t.x < g.x0 - 6) {
      const col = Math.floor((t.x - 10) / g.one),
        row = 3 - Math.floor((t.y - 6) / g.one),
        i = row * 4 + col;
      if (col < 0 || col > 3 || row < 0 || row > 3) return;
      const id = "face" + i;
      void hand_.press(id, kit.pads[i], i, 0.9);
      addEventListener("pointerup", () => hand_.lift(id), { once: true });
      addEventListener("pointercancel", () => hand_.lift(id), { once: true });
      return () => undefined;
    }
    const pad = clamp(Math.floor((t.y - 6) / g.rh), 0, PADS - 1),
      at = clamp(Math.floor((t.x - g.x0) / g.cw), 0, g.many - 1);
    return (q) => {
      if (!q.tap || !kit.pads[pad].sound) return;
      const here = kit.hits.filter((n) => n.pad === pad && Math.round(n.at) === at);
      return { kit: { ...kit, hits: here.length ? kit.hits.filter((n) => !here.includes(n)) : tidyHits([...kit.hits, hit(at, pad)], kit.bars) } };
    };
  },
};

/** What is heard of each take, over the whole song. */
const dubFace: Face = {
  draw(p) {
    const { w, v } = p,
      d = v.dub as Dub,
      h = p.h - 30,
      x0 = 10,
      one = (w - 20) / d.bars,
      mid = 6 + (h - 10) / 2;
    for (let b = 0; b <= d.bars; b += d.bars > 32 ? 8 : 4) bar(p, x0 + b * one, 6, 1, h - 10, p.line);
    if (!d.used.length) text(p, d.takes.length ? "no take is chosen" : "sing something over the song", w / 2, mid, 11, p.dim, "center");
    for (const u of d.used) {
      const t = d.takes.find((k) => k.id === u.take)!,
        o = outline(t.sound, LONGEST),
        hue = hueOf(d, t.id);
      bar(p, x0 + u.from * one, 6, Math.max(1, (u.to - u.from) * one - 1), h - 10, hue, 0.14);
      if (typeof o === "string") continue;
      for (let x = Math.ceil(u.from * one); x < u.to * one; x += 2) {
        const at = ((x / one - t.at) / t.cps - t.late) / o.whole,
          s = at >= 0 && at < 1 ? o.shape[Math.floor(at * o.shape.length)] : undefined,
          tall = s ? Math.max(1, ((s[1] - s[0]) / 2) * (h - 14)) : 1;
        bar(p, x0 + x, mid - tall / 2, 1.4, tall, hue);
      }
    }
    if (p.now >= 0) bar(p, x0 + (p.song % d.bars) * one, 4, 1.5, h - 6, p.ink);
  },
};

/** A loop in its pieces, each in its colour, and under it the order they are played in. */
const chop: Face = {
  draw(p) {
    const { w, v } = p,
      h = p.h - 30,
      top = Math.round((h - 8) * 0.36),
      wide = (w - 20) / PIECES,
      o = v.sound ? outline(v.sound, 40) : "missing",
      last = latest(p),
      on = last && p.now < last.e ? last : undefined,
      back = on && (on.v?.speed ?? 1) < 0;
    for (let i = 0; i < PIECES; i++) bar(p, 10 + i * wide, 6, wide - 1, top, pieceHue(i), 0.13);
    if (typeof o === "string") text(p, o === "waiting" ? "reading the file…" : v.sound ? "this sound is not on this device" : "no sound yet", w / 2, 6 + top / 2, 10, p.ink, "center");
    else {
      const unit = (w - 20) / o.shape.length;
      o.shape.forEach(([a, b], i) => bar(p, 10 + i * unit, 6 + top / 2 - b * (top / 2 - 2), Math.max(1, unit - 0.3), Math.max(1, (b - a) * (top / 2 - 2)), pieceHue(Math.floor((i / o.shape.length) * PIECES)), 0.9));
    }
    if (on) {
      const u = clamp((p.now - on.s) / (on.e - on.s), 0, 1),
        a = on.v.begin + (on.v.end - on.v.begin) * u;
      bar(p, 10 + (back ? 1 - a : a) * (w - 20) - 1, 4, 2, top + 4, p.ink);
    }
    const { cols, rows, x0, y0, cw, rh } = chopGrid(v, w, h),
      at = p.now < 0 ? -1 : Math.floor((((p.song * PIECES) / v.bars) % v.length) + 1e-6);
    for (let i = 0; i < v.length; i++) {
      const x = x0 + (i % cols) * cw,
        y = y0 + Math.floor(i / cols) * rh,
        what = v.order[i];
      bar(p, x, y, cw - 1.5, rh - 2, what < 0 ? p.line : pieceHue(what), what < 0 ? 0.5 : i === at ? 1 : 0.55);
      if (what >= 0) text(p, String(what + 1), x + (cw - 1.5) / 2, y + (rh - 2) / 2, rows > 1 ? 8 : 10, i === at ? "#000" : p.ink, "center");
      const how = v.turn[i];
      if (what >= 0 && how) bar(p, x + 2, y + rh - 5, how === 1 ? (cw - 5) / 2 : cw - 5, 1.5, p.ink);
      if (i === at) bar(p, x, y - 2, cw - 1.5, 1.5, p.ink);
    }
  },
  grab: (v, t) => {
    const { cols, rows, x0, y0, cw, rh } = chopGrid(v, t.w, t.h - 30),
      row = Math.floor((t.y - y0) / rh),
      i = clamp(Math.floor((t.x - x0) / cw), 0, cols - 1) + clamp(row, 0, rows - 1) * cols;
    if (row < 0 || i >= v.length) return () => ({});
    return (q) => {
      const order = [...v.order];
      order[i] = q.tap ? (order[i] < 0 ? i % PIECES : -1) : clamp(Math.max(0, v.order[i]) - Math.round(q.dy / 7), 0, PIECES - 1);
      return { order };
    };
  },
};
function chopGrid(v: Values, w: number, h: number) {
  const rows = v.length / 16,
    y0 = Math.round((h - 8) * 0.36) + 13;
  return { cols: 16, rows, x0: 10, y0, cw: (w - 20) / 16, rh: (h - y0 - 5) / rows };
}

/** The level of the channel under the last hits, as the pump really bends it. */
const pump: Face = {
  draw(p) {
    const { w, h } = p,
      push = p.at("push"),
      back = p.at("back"),
      top = 14,
      low = h - 14,
      span = 2;
    // The hits come from what is patched in, or from four in a bar without it.
    const keyed = p.in.length ? p.in.map((e) => e.s) : p.now < 0 ? [] : Array.from({ length: 12 }, (_, i) => Math.floor(p.now * 4) / 4 + 1 - i / 4);
    const floor = Math.max(0.01, 1 - Math.sqrt(push));
    const level = (t: number) => {
      if (p.now < 0) {
        const u = (((t % 0.5) + 0.5) % 0.5) / back;
        return u >= 1 ? 1 : floor ** (1 - u);
      }
      const at = p.now + t * p.cps,
        s = Math.max(-1e9, ...keyed.filter((k) => k <= at)),
        u = (at - s) / p.cps / back;
      return u >= 1 ? 1 : floor ** (1 - u);
    };
    const line = Array.from({ length: 241 }, (_, i) => [10 + (i / 240) * (w - 20), low - level(((i / 240) * 2 - 1) * (span / 2)) * (low - top)]);
    path(p, [[10, low], ...line, [w - 10, low]], true);
    fill(p, p.accent, 0.16);
    path(p, line);
    stroke(p, p.accent, 1.6);
    const now = low - level(0) * (low - top);
    bar(p, w / 2, 8, 1, h - 16, p.ink, 0.25);
    // The press itself: a plate resting on the sound.
    bar(p, w / 2 - 26, now - 4, 52, 4, p.ink);
    if (p.now < 0) return;
    for (const s of keyed) {
      const x = w / 2 + ((s - p.now) / p.cps / (span / 2)) * (w / 2 - 10);
      if (x > 10 && x < w - 10) bar(p, x, low + 4, 2, 6, s <= p.now ? p.ink : p.dim);
    }
  },
  grab: (v) => (q) => ({
    push: clamp(Math.round((v.push - q.dy / 120) * 100) / 100),
    back: +clamp(v.back * 2 ** (q.dx / 45), 0.03, 1.5).toFixed(2),
  }),
};

const seconds = (p: Pen) => (p.now < 0 ? 0 : p.now / p.cps);
const chorus: Face = {
  draw(p) {
    const { w, h } = p,
      y = h / 2,
      t = seconds(p),
      last = latest(p),
      g = last ? 0.35 + 0.65 * glow(p, last, 0.6) : p.now < 0 ? 0.8 : 0.35,
      rate = p.at("rate"),
      second = p.at("amount");
    const line = (off: (u: number) => number) => Array.from({ length: 150 }, (_, i) => [12 + (i / 149) * (w - 24), y - Math.sin((i / 149) * TAU * 3 + off(i / 149)) * (h / 2 - 20) * g]);
    const drift = (u: number) => Math.sin(TAU * rate * (t + u * 0.4)) * Math.sqrt(p.at("drift")) * 2.6;
    // Everything between the two players, as threads.
    const a = line(() => 0),
      b = line(drift);
    for (let i = 0; i < 150; i += 5) {
      path(p, [a[i], b[i]]);
      stroke(p, p.accent, 1, 0.28 * second);
    }
    path(p, b);
    stroke(p, p.accent, 1.5, 0.2 + 0.8 * second);
    path(p, a);
    stroke(p, p.ink, 1.3, 0.85);
  },
  grab: (v) => (q) => ({
    drift: clamp(Math.round((v.drift - q.dy / 160) * 100) / 100, 0.02, 1),
    rate: +clamp(v.rate * 2 ** (q.dx / 40), 0.1, 8).toFixed(1),
  }),
};

const phaser: Face = {
  draw(p) {
    const { w, h, v } = p,
      centre = p.at("centre"),
      depth = p.at("depth");
    for (const hz of [100, 1000, 10000]) bar(p, 10 + across(hz) * (w - 20), 8, 1, h - 16, p.line, 0.8);
    // The notch starts over with each note, and travels 2000 cents each way.
    // More depth does not cut deeper, it takes a wider bite.
    const last = latest(p),
      t = last ? (p.now - last.s) / p.cps : 0,
      bite = 2 - Math.min(depth * 2, 1.9);
    const swept = (u: number) => {
      const f = (((p.at("rate") * u) % 1) + 1) % 1;
      return (centre + 282) * 2 ** ((2000 / 1200) * (1 - 4 * Math.abs(f - 0.5)));
    };
    const at = (hz: number) =>
      Array.from({ length: 160 }, (_, i) => {
        const r = (LOW * (HIGH / LOW) ** (i / 159)) / hz,
          gain = Math.abs(1 - r * r) / Math.hypot(1 - r * r, r / bite);
        return [10 + (i / 159) * (w - 20), 24 + (h - 40) * (1 - gain)];
      });
    for (let i = 5; i > 0; i--) {
      path(p, at(swept(Math.max(0, t - i * 0.05))));
      stroke(p, p.accent, 1, 0.25 * (1 - i / 6));
    }
    const now = at(swept(t));
    path(p, [[10, h - 8], ...now, [w - 10, h - 8]], true);
    fill(p, p.accent, 0.12);
    path(p, now);
    stroke(p, p.accent, 1.6);
    dot(p, 10 + clamp(across(swept(t))) * (w - 20), h - 16, 4, p.ink);
    text(p, hertz(v.centre), w - 12, 12, 10, p.dim, "right");
  },
  grab: (v) => (q) => ({
    centre: Math.round(clamp(v.centre * (HIGH / LOW) ** (q.dx / (q.w - 20)), 200, 6000)),
    depth: clamp(Math.round((v.depth + q.dy / 100) * 100) / 100),
  }),
};

const tremolo: Face = {
  draw(p) {
    const { w, h, v } = p,
      depth = p.at("depth"),
      base = Math.max(0, Math.floor(p.song)),
      f = p.now < 0 ? -1 : p.song - base;
    const shape = (u: number) => {
      const t = ((u % 1) + 1) % 1;
      if (v.shape === "square") return t < 0.5 ? 1 : 0;
      if (v.shape === "saw") return 1 - t;
      if (v.shape === "ramp") return t;
      if (v.shape === "tri") return 1 - Math.abs(2 * t - 1);
      return 0.5 + 0.5 * Math.sin(TAU * t);
    };
    // A shutter: each slit is as tall as the sound that gets through.
    const n = 96,
      cw = (w - 20) / n;
    for (let i = 0; i < n; i++) {
      const k = 1 - depth * (1 - shape((i / n) * v.times)),
        tall = Math.max(1, (h - 24) * k),
        on = f >= 0 && Math.abs(i / n - f) < 0.012;
      bar(p, 10 + i * cw, (h - tall) / 2, Math.max(1, cw - 1), tall, on ? p.ink : p.accent, on ? 1 : f >= 0 && i / n < f ? 0.75 : 0.4);
    }
  },
  grab(v) {
    const list = modules.tremolo.params[2].options as string[];
    return (q) =>
      q.tap
        ? { shape: list[(list.indexOf(v.shape) + 1) % list.length] }
        : { times: clamp(Math.round(v.times + q.dx / 10), 1, 32), depth: clamp(Math.round((v.depth - q.dy / 110) * 100) / 100) };
  },
};

const bend: Face = {
  draw(p) {
    const { w, h } = p,
      from = p.at("from"),
      time = p.at("time"),
      wobble = p.at("wobble"),
      rate = p.at("rate"),
      y = (st: number) => h / 2 - (st / 13) * (h / 2 - 12),
      span = 1.2,
      x = (t: number) => 14 + (t / span) * (w - 28);
    for (const st of [-12, 0, 12]) bar(p, 14, y(st), w - 28, 1, st ? p.line : p.dim, st ? 0.9 : 0.5);
    const at = (t: number) => from * Math.max(0, 1 - t / time) + Math.sin(TAU * rate * t) * wobble;
    path(p, Array.from({ length: 200 }, (_, i) => [x((i / 199) * span), y(at((i / 199) * span))]));
    stroke(p, p.accent, 1.8);
    dot(p, x(0), y(from), 4, p.accent);
    for (const e of p.out) {
      const t = p.now < 0 ? -1 : (p.now - e.s) / p.cps;
      if (t < 0 || t > span) continue;
      dot(p, x(t), y(at(t)), 9, p.accent, 0.3 * (1 - t / span));
      dot(p, x(t), y(at(t)), 3.5, p.ink, 1 - t / span);
    }
  },
  grab: (v) => (q) => ({
    from: clamp(Math.round((v.from - q.dy / 5) * 2) / 2, -12, 12),
    time: +clamp(v.time * 2 ** (q.dx / 40), 0.01, 1).toFixed(2),
  }),
};

/** The real picture, as it is painted at this moment. */
const screen: Face = {
  draw(p) {
    const { w } = p,
      h = p.h - 32,
      from = shownOn();
    if (from?.width && from.height) {
      const k = Math.max(w / from.width, h / from.height),
        a = w / k,
        b = h / k;
      p.c.drawImage(from, (from.width - a) / 2, (from.height - b) / 2, a, b, 0, 0, w, h);
    } else text(p, "press play to see it", w / 2, h / 2, 10, p.dim, "center");
    for (const e of p.in) {
      const g = glow(p, e, 0.12);
      if (g > 0.05) {
        p.c.beginPath();
        p.c.rect(1.5, 1.5, w - 3, h - 3);
        stroke(p, p.ink, 3, g);
      }
    }
  },
  grab: (v) => (q) => (q.tap ? {} : {
    hue: (((Math.round((v.hue + q.dx / 260) * 100) / 100) % 1) + 1) % 1,
    near: clamp(Math.round((v.near - q.dy / 90) * 100) / 100, 1, 3),
  }),
};

/** What a picture module paints at this moment. */
const painting = (type: string): Face => ({
  draw(p) {
    const { w, h } = p,
      got = pictureOf(p.id);
    if (!got) return text(p, canPaint() ? "getting ready" : "this browser cannot paint it", w / 2, h / 2, 10, p.dim, "center");
    const k = Math.max(w / got.w, h / got.h),
      a = w / k,
      b = h / k;
    p.c.drawImage(got.from, got.x + (got.w - a) / 2, got.y + (got.h - b) / 2, a, b, 0, 0, w, h);
    for (const e of p.in) {
      const g = glow(p, e, 0.12);
      if (g > 0.05) {
        p.c.beginPath();
        p.c.rect(1.5, 1.5, w - 3, h - 3);
        stroke(p, p.ink, 2, g * 0.8);
      }
    }
  },
  grab: (v) => (q) => {
    if (q.tap) return {};
    const next: Values = {},
      [x, y] = looks[type].drag;
    for (const [key, by] of [[x, q.dx / q.w], [y, -q.dy / q.h]] as const) {
      const a = modules[type].params.find((b) => b.key === key)!;
      if (key === x && x === y && by === q.dx / q.w) continue;
      const u = a.log ? Math.log(v[key] / a.min!) / Math.log(a.max! / a.min!) : (v[key] - a.min!) / (a.max! - a.min!);
      // Colours go round. Everything else stops at its ends.
      const to = a.round ? (((u + by) % 1) + 1) % 1 : clamp(u + by);
      const n = a.log ? a.min! * (a.max! / a.min!) ** to : a.min! + to * (a.max! - a.min!);
      next[key] = +(Math.round(n / a.step!) * a.step!).toFixed(3);
    }
    return next;
  },
});

const LOW = 40,
  HIGH = 16000;
const across = (hz: number) => Math.log(hz / LOW) / Math.log(HIGH / LOW);
const filter: Face = {
  draw(p) {
    const { w, h, v } = p;
    for (const hz of [100, 1000, 10000]) {
      const x = 10 + across(hz) * (w - 20);
      bar(p, x, 8, 1, h - 16, p.line, 0.8);
      text(p, hz >= 1000 ? hz / 1000 + "k" : "100", x + 4, h - 10, 8);
    }
    // The second order response the sound engine's filter really has.
    const curve = (cutoff: number, bite: number) =>
      Array.from({ length: 120 }, (_, i) => {
        const hz = LOW * (HIGH / LOW) ** (i / 119),
          r = hz / cutoff,
          q = v.shape === "band" ? Math.max(0.3, bite) : 10 ** (bite / 20);
        const under = Math.hypot(1 - r * r, r / q);
        const gain = (v.shape === "low" ? 1 : v.shape === "high" ? r * r : r / q) / under;
        const db = 20 * Math.log10(gain + 1e-6);
        return [10 + (i / 119) * (w - 20), clamp(52 - db * 1.7, 6, h - 6)];
      });
    const last = latest(p);
    const base = p.at("cutoff"),
      bend = p.at("snap"),
      snap = last && bend ? 2 ** (bend * Math.max(0, 1 - (p.now - last.s) / p.cps / 0.16)) : 1;
    const live = clamp(base * snap, LOW, HIGH),
      now = curve(live, p.at("bite")),
      g = last ? glow(p, last, 0.25) : 0;
    path(p, [[10, h - 6], ...now, [w - 10, h - 6]], true);
    fill(p, p.accent, 0.1 + 0.16 * g);
    path(p, now);
    stroke(p, p.accent, 1.6);
    if (Math.abs(live - v.cutoff) > 1) {
      path(p, curve(v.cutoff, v.bite));
      stroke(p, p.dim, 1, 0.5);
    }
    const x = 10 + across(live) * (w - 20);
    dot(p, x, now[Math.round(clamp(across(live)) * 119)][1], 4, p.ink);
    text(p, hertz(live), w - 12, 14, 11, p.ink, "right");
  },
  grab: (v) => (q) => ({
    cutoff: Math.round(clamp(v.cutoff * (HIGH / LOW) ** (q.dx / (q.w - 20)), 60, 12000)),
    bite: clamp(Math.round((v.bite - q.dy / 6) * 2) / 2, 0, 24),
  }),
};

const SPAN = 1.6;
const delay: Face = {
  draw(p) {
    const { w, h } = p,
      v = { time: p.at("time"), repeats: p.at("repeats") },
      wet = p.at("amount"),
      x = (t: number) => 14 + (t / SPAN) * (w - 28),
      low = h - 16;
    for (let b = 0; b <= SPAN * 4; b++) bar(p, x(b / 4), b % 4 ? low - 3 : 10, 1, b % 4 ? 6 : low - 7, p.line);
    bar(p, 14, low, w - 28, 1, p.line);
    const strikes = p.out.filter((e) => p.now >= e.s);
    for (let k = 0; k * v.time <= SPAN; k++) {
      const size = k ? wet * v.repeats ** (k - 1) : 1;
      if (size < 0.01) break;
      let g = 0;
      for (const e of strikes) {
        const ago = (p.now - e.s - k * v.time) / p.cps;
        if (ago >= 0) g = Math.max(g, Math.exp(-ago / 0.14));
      }
      const t = (low - 14) * size;
      if (g > 0.05) bar(p, x(k * v.time) - 5, low - t, 10, t, p.accent, 0.28 * g);
      bar(p, x(k * v.time) - 1.5, low - t, 3, t, g > 0.35 ? p.ink : p.accent, k ? 0.6 + 0.4 * g : 1);
      if (k) {
        p.c.beginPath();
        const a = x((k - 1) * v.time),
          b = x(k * v.time);
        p.c.ellipse((a + b) / 2, low, (b - a) / 2, 9, 0, 0, Math.PI);
        stroke(p, p.dim, 1, 0.5 * size + 0.1);
      }
    }
  },
  grab(v) {
    const list = modules.delay.params[0].options as number[];
    return (q) => ({
      time: list[clamp(list.indexOf(v.time) + Math.round(q.dx / 24), 0, list.length - 1)],
      repeats: clamp(Math.round((v.repeats - q.dy / 130) * 100) / 100, 0.05, 0.9),
    });
  },
};

const space: Face = {
  draw(p) {
    const { w, h, v } = p,
      wet = p.at("amount"),
      far = 0.62 - 0.52 * Math.sqrt(v.size / 12),
      cx = w / 2,
      cy = h / 2 + 6;
    const box = (z: number) => {
      const k = mix(1, far, z);
      return [cx - (w / 2 - 12) * k, cy - (h / 2 - 12) * k, (w - 24) * k, (h - 24) * k];
    };
    const [ax, ay, aw, ah] = box(0),
      [bx, by, bw, bh] = box(1);
    for (const [a, b, c, d] of [[ax, ay, bx, by], [ax + aw, ay, bx + bw, by], [ax, ay + ah, bx, by + bh], [ax + aw, ay + ah, bx + bw, by + bh]]) {
      path(p, [[a, b], [c, d]]);
      stroke(p, p.accent, 1, 0.35);
    }
    for (let i = 0; i <= 6; i++) {
      const [x, y, a, b] = box(1 - (1 - i / 6) ** 1.6);
      p.c.beginPath();
      p.c.rect(x, y, a, b);
      stroke(p, i % 6 ? p.line : p.accent, 1, i % 6 ? 0.9 : 0.6);
    }
    // Every note walks to the far wall and fades over the room's own time.
    for (const e of p.out) {
      const t = p.now < 0 ? -1 : (p.now - e.s) / p.cps;
      if (t < 0 || t > v.size) continue;
      const z = t / (0.25 + v.size * 0.06),
        there = z % 2 < 1 ? z % 1 : 1 - (z % 1);
      const [x, y, a, b] = box(there);
      p.c.beginPath();
      p.c.rect(x, y, a, b);
      stroke(p, p.accent, 1.5, wet * Math.exp((-5 * t) / v.size) * 0.9);
    }
    const last = latest(p),
      g = last ? glow(p, last, 0.2) : 0;
    dot(p, cx, cy, 3 + 4 * g, p.ink, 0.6 + 0.4 * g);
    text(p, `${v.size} s`, w - 14, 14, 10, p.ink, "right");
  },
  grab: (v) => (q) => ({
    size: clamp(Math.round((v.size + q.dx / 14) * 2) / 2, 0.5, 12),
    amount: clamp(Math.round((v.amount - q.dy / 120) * 100) / 100),
  }),
};

const drive: Face = {
  draw(p) {
    const { w, h, v } = p,
      amount = p.at("amount"),
      bits = Math.round(p.at("bits")),
      k = Math.expm1(amount),
      half = Math.min(h - 24, 118) / 2,
      cx = 12 + half,
      cy = h / 2;
    const bend = (x: number) => {
      const y = bits < 16 ? Math.round(x * 2 ** (bits - 1)) / 2 ** (bits - 1) : x;
      return ((1 + k) * y) / (1 + k * Math.abs(y));
    };
    p.c.beginPath();
    p.c.rect(cx - half, cy - half, half * 2, half * 2);
    stroke(p, p.line);
    bar(p, cx - half, cy, half * 2, 1, p.line);
    bar(p, cx, cy - half, 1, half * 2, p.line);
    path(p, Array.from({ length: 121 }, (_, i) => [cx + (i / 60 - 1) * half, cy - bend(i / 60 - 1) * half]));
    stroke(p, p.accent, 1.5);
    const last = latest(p),
      g = p.now < 0 ? 1 : last ? 0.25 + 0.75 * glow(p, last, 0.4) : 0.25;
    const left = cx + half + 14,
      span = w - left - 10;
    path(p, Array.from({ length: 90 }, (_, i) => [left + (i / 89) * span, cy - Math.sin((i / 89) * TAU * 1.5) * half * 0.8 * g]));
    stroke(p, p.dim, 1, 0.5);
    path(p, Array.from({ length: 160 }, (_, i) => [left + (i / 159) * span, cy - bend(Math.sin((i / 159) * TAU * 1.5) * g) * half * 0.8]));
    stroke(p, p.accent, 1.4);
    const s = Math.sin((p.now < 0 ? 0.6 : p.now / p.cps) * 5) * g;
    dot(p, cx + s * half, cy - bend(s) * half, 3.5, p.ink);
  },
  grab: (v) => (q) => ({
    amount: clamp(Math.round((v.amount - q.dy / 35) * 20) / 20, 0, 4),
    bits: clamp(Math.round(v.bits + q.dx / 14), 2, 16),
  }),
};

const stereo: Face = {
  draw(p) {
    const { w, h, v } = p,
      x = w / 2,
      y = h - 20,
      r = Math.min(w / 2 - 16, h - 36);
    for (const k of [1, 0.66]) {
      p.c.beginPath();
      p.c.arc(x, y, r * k, Math.PI, TAU);
      stroke(p, p.line);
    }
    const spot = (pan: number, k = 1) => {
      const a = Math.PI * (1 + clamp(pan));
      return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k];
    };
    const places = v.twin === "none" ? [p.at("place")] : [clamp(p.at("place") - v.width / 2), clamp(p.at("place") + v.width / 2)];
    for (const pan of places) {
      const [a, b] = spot(pan);
      path(p, [[x, y], [a, b]]);
      stroke(p, p.accent, 1, 0.35);
      dot(p, a, b, 5, p.accent);
    }
    for (const e of p.out) {
      const g = glow(p, e, 0.5);
      if (g < 0.03) continue;
      const [a, b] = spot(Number(e.v?.pan ?? 0.5));
      dot(p, a, b, 6 + 12 * (1 - g), p.accent, 0.4 * g);
      dot(p, a, b, 4, p.ink, g);
    }
    dot(p, x, y, 3, p.ink);
    text(p, "L", 12, y, 10);
    text(p, "R", w - 12, y, 10, p.dim, "right");
  },
  grab: (v) => (q) =>
    v.twin === "none"
      ? { place: clamp(Math.round((v.place + q.dx / (q.w - 32)) * 100) / 100) }
      : { width: clamp(Math.round((v.width + q.dx / (q.w - 32)) * 100) / 100) },
};

const lfo: Face = {
  draw(p) {
    const { w, h, v } = p,
      y = (u: number) => h - 12 - u * (h - 24),
      rounds = 2,
      span = v.bars * rounds;
    const base = Math.floor(Math.max(0, p.song) / span) * span;
    for (let i = 0; i <= rounds * 4; i++) bar(p, 12 + (i / rounds / 4) * (w - 24), 10, 1, h - 20, p.line, i % 4 ? 0.35 : 0.9);
    bar(p, 12, y(v.high), w - 24, 1, p.accent, 0.5);
    bar(p, 12, y(v.low), w - 24, 1, p.accent, 0.5);
    bar(p, w - 12, y(v.high) - 5, 4, 10, p.accent);
    bar(p, w - 12, y(v.low) - 5, 4, 10, p.accent);
    const count = 96;
    path(p, Array.from({ length: count + 1 }, (_, i) => [12 + (i / count) * (w - 24), y(p.level(base + Math.min(0.9999, i / count) * span))]));
    stroke(p, p.accent, 1.5);
    const at = p.now < 0 ? 0 : p.song - base,
      now = p.level(Math.max(0, p.song)),
      x = 12 + (at / span) * (w - 24);
    path(p, [[x, y(now)], [w - 12, y(now)]]);
    stroke(p, p.ink, 1, 0.3);
    dot(p, x, y(now), 9, p.accent, 0.25);
    dot(p, x, y(now), 4, p.ink);
  },
  grab(v, t) {
    const at = (q: Touch) => clamp(Math.round((1 - (q.y - 12) / (q.h - 24)) * 100) / 100);
    const high = Math.abs(at(t) - v.high) <= Math.abs(at(t) - v.low);
    return (q) => (q.tap ? {} : high ? { high: Math.max(v.low + 0.02, at(q)) } : { low: Math.min(v.high - 0.02, at(q)) });
  },
};

const macro: Face = {
  draw(p) {
    const { w, h, v } = p,
      x = w / 2,
      y = h / 2 + 4,
      r = Math.min(w, h) / 2 - 18,
      from = Math.PI * 0.75,
      turn = Math.PI * 1.5;
    for (let i = 0; i <= 40; i++) {
      const a = from + (i / 40) * turn,
        on = i / 40 <= v.value + 0.001,
        out = r + (i % 10 ? 7 : 11);
      path(p, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * out, y + Math.sin(a) * out]]);
      stroke(p, on ? p.accent : p.dim, on ? 2 : 1, on ? 1 : 0.5);
    }
    p.c.beginPath();
    p.c.arc(x, y, r - 7, 0, TAU);
    fill(p, p.accent, 0.05 + 0.16 * v.value);
    p.c.beginPath();
    p.c.arc(x, y, r - 7, 0, TAU);
    stroke(p, p.accent, 1, 0.5);
    const a = from + v.value * turn;
    path(p, [[x + Math.cos(a) * (r - 24), y + Math.sin(a) * (r - 24)], [x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9)]]);
    stroke(p, p.ink, 2.5);
    text(p, String(Math.round(v.value * 100)), x, y, 22, p.ink, "center");
  },
  grab: (v) => (q) => ({ value: clamp(Math.round((v.value - q.dy / 150 + q.dx / 400) * 100) / 100) }),
};

/** Below the text: every event the code gives this bar. */
const code: Face = {
  draw(p) {
    const { w, h } = p,
      base = Math.max(0, Math.floor(p.song)),
      list = p.cycle(base),
      f = p.now < 0 ? -1 : p.song - base;
    bar(p, 10, h - 14, w - 20, 1, p.line);
    list.forEach((e) => {
      const s = e.s - base,
        g = f >= s ? Math.exp(-(f - s) / p.cps / 0.3) : 0;
      bar(p, 10 + s * (w - 20), h - 20 - 4 * g, Math.max(3, (e.e - e.s) * (w - 20) - 2), 6 + 4 * g, g > 0.4 ? p.ink : p.accent, 0.55 + 0.45 * g);
    });
    if (f >= 0) bar(p, 10 + f * (w - 20), h - 26, 1, 20, p.ink, 0.7);
  },
};

import { extra, advanced, chordRows, paceOf } from "./expansion";
const machines: Record<string, Face> = {};
for (const m of extra) {
  machines[m.type] = {
    draw(p) {
      const { w, h, v } = p;
      const steps = v.steps ?? 16;
      const left = 12,
        span = w - 24;
      const f = phase(p);
      if (m.out === "mod") {
        const points = Array.from({ length: 97 }, (_, i) => [
          left + (i * span) / 96,
          h - 16 - (h - 32) * (m.type === "walk" ? p.level((i * v.bars) / 96) : v.points[Math.round((i * 15) / 96)]),
        ]);
        for (const [x, y] of points) bar(p, x, y, 1, h - 12 - y, p.accent, 0.13);
        path(p, points);
        stroke(p, p.accent, 1.8);
        const pos =
          m.type === "walk"
            ? phase(p, v.bars)
            : p.in.filter((e) => e.s <= p.now).reduce((a, e) => Math.min(a, (p.now - e.s) / v.span), 2);
        if (pos >= 0 && pos <= 1) dot(p, left + span * pos, h - 16 - (h - 32) * p.level(p.song), 4, p.ink);
        return;
      }
      const events = p.cycle(Math.max(0, Math.floor(p.song)));
      if (m.type === "freeze") {
        const slot = span / v.bars;
        const frame = Math.floor(phase(p, v.bars) * v.bars);
        for (let i = 0; i < v.bars; i++) {
          bar(p, left + slot * i, 12, slot - 2, h - 24, p.accent, i === frame ? 0.2 : 0.045);
          for (const e of events)
            bar(
              p,
              left + slot * (i + (e.s % 1)),
              h / 2 - (degree(e) || 0) * 2,
              Math.max(1, (e.e - e.s) * slot),
              4,
              i === frame ? p.ink : p.accent,
            );
        }
        text(p, "HOLD  × " + v.bars, left + 4, h - 23, 10, p.ink);
        return;
      }
      if (m.type === "quantizer") {
        const pitches = modes[v.mode];
        for (let i = 0; i < 12; i++) {
          const x = left + (i * span) / 12;
          bar(p, x, 15, span / 12 - 2, h - 30, p.accent, pitches.includes(i) ? 0.3 : 0.05);
          if (pitches.includes(i)) text(p, roots[(roots.indexOf(v.root) + i) % 12], x + span / 24, h - 25, 9, p.ink, "center");
        }
        for (const e of events) {
          const d = degree(e);
          if (Number.isFinite(d))
            dot(
              p,
              left + ((pitches[((d % pitches.length) + pitches.length) % pitches.length] + 0.5) * span) / 12,
              24 + (e.s % 1) * (h - 62),
              3,
              p.accent,
            );
        }
        return;
      }
      const input = p.cycle(Math.max(0, Math.floor(p.song)), "in");
      if (m.type === "logic") {
        const right = p.right ?? [];
        for (const [i, row] of [input, right, events].entries()) {
          const top = 18 + i * 34;
          text(p, ["A", "B", "="][i], 8, top + 9, 10, p.dim);
          for (let k = 0; k < steps; k++) {
            const hit = row.some((e) => Math.floor((e.s % 1) * steps + 1e-7) === k);
            bar(p, 22 + (k * (w - 32)) / steps, top, (w - 32) / steps - 2, 20, i === 2 ? p.accent : p.ink, hit ? 0.85 : 0.06);
          }
        }
        return;
      }
      for (let i = 0; i < steps; i++) bar(p, left + (i * span) / steps, 14, 1, h - 28, p.line, i % 4 ? 0.5 : 1);
      if (m.type === "morph" || m.type === "switch") {
        for (let i = 0; i < 64; i++) {
          const a = m.type === "switch" ? +(i >= 32) : v.by === "itself" ? 1 - Math.abs(i / 32 - 1) : p.at("blend");
          bar(p, left + (span * i) / 64, 10, span / 64 - 1, 18 * a, p.accent, 0.55);
          bar(p, left + (span * i) / 64, h - 28 + 18 * a, span / 64 - 1, 18 * (1 - a), p.ink, 0.4);
        }
      }
      const y = (e: Ev) => (Number.isFinite(degree(e)) ? clamp(degree(e) * 2, -20, 20) : 0);
      for (const e of input) {
        const x = left + (e.s % 1) * span;
        bar(p, x, 36 - y(e), Math.max(3, span * (e.e - e.s) - 2), 4, p.dim, 0.7);
      }
      for (const e of events) {
        const x = left + (e.s % 1) * span,
          b = h - 39 - y(e);
        const a = input.find((i) => Math.abs(i.s - e.s) < 0.04);
        if (m.type === "ratchet") dot(p, x + 2, b - 9, 2, p.accent);
        if (m.type === "humanize" && a) {
          const offset = (e.s - a.s) * span * 5;
          bar(p, x, 57, Math.max(1, offset), 2, p.accent, 0.7);
        }
        if (a) {
          path(p, [
            [left + (a.s % 1) * span, 38 - y(a)],
            [x, b],
          ]);
          stroke(p, p.accent, 1, 0.35);
        }
        bar(p, x, b, Math.max(2, Math.min(w - left - x, span * (e.e - e.s) - 2)), 6, p.accent, 0.9);
      }
      if (!events.length && !input.length)
        text(p, "Connect " + m.inputs.map((i) => i.label).join(" + "), w / 2, h / 2, 11, p.dim, "center");
      if (f >= 0) bar(p, left + span * f, 9, 1, h - 18, p.ink, 0.9);
    },
    grab(v, t) {
      if (m.type === "envelope") {
        const points = [...v.points];
        return (q) => {
          points[clamp(Math.round(((q.x - 12) * 15) / (t.w - 24)), 0, 15)] = +clamp(1 - (q.y - 16) / (t.h - 32)).toFixed(2);
          return { points: [...points] };
        };
      }
      return (q) => {
        const delta: Values = {};
        m.params.slice(0, 2).forEach((a, i) => {
          if (a.options || a.min == null || a.max == null) return;
          const d = (i === 1 || m.type === "transpose" ? -q.dy : q.dx) / 150;
          delta[a.key] = +clamp(Math.round((v[a.key] + d * (a.max - a.min)) / a.step!) * a.step!, a.min, a.max).toFixed(4);
        });
        return delta;
      };
    },
  };
}
function sampleTime(p: Pen, e: Ev, duration: number) {
  const start = e.v?.begin ?? 0,
    end = e.v?.end ?? 1;
  const speed = e.v?.speed ?? 1;
  const elapsed = ((p.now - e.s) / p.cps) * Math.abs(speed) * (e.v?.unit === "c" ? duration : 1);
  const distance = e.v?.loop ? elapsed % Math.max(0.001, (end - start) * duration) : elapsed;
  if (distance > (end - start) * duration) return Infinity;
  return speed < 0 ? end * duration - distance : start * duration + distance;
}
function region(p: Pen) {
  const { v, w, h } = p;
  const last = p.out.findLast((e) => e.s <= p.now);
  if (v.slices) {
    const width = (w - 20) / v.slices;
    for (let i = 0; i < v.slices; i++) {
      bar(p, 10 + i * width, 6, 1, h - 12, p.ink, 0.36);
      if (last && Math.round(last.v?.begin * v.slices) === i) bar(p, 10 + i * width, 6, width, h - 12, p.ink, 0.2);
    }
  } else {
    for (const x of [v.start, v.end]) bar(p, 10 + x * (w - 20), 6, 1, h - 12, p.ink, 0.7);
  }
}
/** Colours of the answers in Logic Lab, in the order they stand. */
export const answers = ["#5cc8ff", "#7ce38b", "#ffb454", "#ff5d8f", "#d6a2ff", "#ffe66d", "#5ee6d0", "#ff8f6b"];
const tone: Face = {
  draw(p) {
    const { w, h } = p,
      v: Voice = p.v.voice,
      knobs: Record<string, number> = { level: p.at("level") };
    for (const m of v.macros) knobs[m.key] = p.at(m.key);
    const last = latest(p),
      t = last ? (p.now - last.s) / p.cps : -1,
      held = last ? (last.e - last.s) / p.cps : 0,
      s = settledAt(v, knobs, Number(last?.v?.velocity ?? 1)),
      loud = last ? shaped(s.attack, s.decay, s.sustain, s.release, t, held) : 0,
      open = last ? shaped(s.fattack, s.fdecay, s.fsustain, s.frelease, t, held) : 0;
    // The blend of its two waves, as tall as it sounds.
    const A = cycleOf(v.a, 128),
      B = cycleOf(v.b, 128),
      ga = Math.cos((s.blend * Math.PI) / 2),
      gb = Math.sin((s.blend * Math.PI) / 2),
      step = 2 ** ((v.b.semi - v.a.semi) / 12),
      mid = 46,
      tall = 28 * (p.now < 0 ? 1 : 0.35 + 0.65 * loud);
    path(p, Array.from({ length: 180 }, (_, i) => {
      const x = (i / 179) * 256;
      return [14 + (i / 179) * (w - 28), mid - ((A[Math.floor(x) % 128] * ga + B[Math.floor(x * step) % 128] * gb) / (ga + gb)) * tall];
    }));
    stroke(p, p.accent, 1.5 + loud, 0.55 + 0.45 * loud);
    if (v.filter.shape === "off") return;
    const top = 92,
      low = h - 40,
      cut = Math.min(18000, s.tone * 2 ** (s.sweep < 0 ? -s.sweep * (1 - open) : s.sweep * open));
    const curve = (c: number) => Array.from({ length: 90 }, (_, i) => {
      const f = 40 * 450 ** (i / 89);
      return [14 + (i / 89) * (w - 28), Math.max(top - 8, Math.min(low, top + 14 - 20 * Math.log10(Math.max(1e-4, lets(v.filter.shape, v.filter.steep, c, s.peak, f))) * 0.8))];
    });
    path(p, curve(s.tone));
    stroke(p, p.ink, 1.2, 0.35);
    if (last && open > 0.01) (path(p, curve(cut)), stroke(p, p.accent, 1.6, 0.9));
  },
  grab: (v) => {
    const voice: Voice = v.voice,
      from = { blend: voice.base.blend, tone: voice.base.tone };
    return (q) => (q.tap ? undefined : { voice: { ...voice, base: { ...voice.base, blend: clamp(+(from.blend + q.dx / 220).toFixed(2)), tone: Math.round(clamp(from.tone * 2 ** (-q.dy / 34), 60, 14000)) } } });
  },
};
const rulesFace: Face = {
  draw(p) {
    const { w, h } = p,
      r: Rules = p.v.rules,
      many = 8,
      first = p.now < 0 ? 0 : Math.max(0, Math.floor(p.song) - 5),
      // Room for the names of its three ways in.
      left = 88,
      cw = (w - left - 12) / many,
      hue = (id: string) => answers[Math.max(0, r.states.findIndex((s) => s.id === id)) % answers.length];
    for (let i = 0; i < many; i++) {
      const b = first + i,
        d = p.told?.(b),
        x = left + i * cw,
        now = p.now >= 0 && Math.floor(p.song) === b;
      bar(p, x + 1, 12, cw - 2, h - 62, now ? p.ink : p.line, now ? 0.12 : 0.35);
      if (!d) continue;
      const color = hue(d.to);
      // What was heard, what was chosen, and what is played.
      for (const at of d.hits) bar(p, x + 2 + at * (cw - 4), 16, 2, 9, p.ink, 0.75);
      bar(p, x + 1, 30, cw - 2, 3, color);
      text(p, stateOf(r, d.to)?.name.slice(0, Math.floor(cw / 6.4)) ?? "", x + 4, 42, 9.5, color);
      const low = Math.min(...d.notes.map((n) => n[2])),
        span = Math.max(6, Math.max(...d.notes.map((n) => n[2])) - low);
      for (const [at, long, step, force] of d.notes) {
        const y = h - 58 - ((step - low) / span) * (h - 118),
          on = now && p.song - b >= at && p.song - b < at + long;
        bar(p, x + 2 + at * (cw - 4), y, Math.max(2, long * (cw - 4) - 1), 3.5, on ? p.ink : color, 0.35 + 0.6 * Math.min(1, force));
      }
      if (now) bar(p, x + 1 + (p.song - b) * (cw - 2), 12, 1, h - 62, p.ink, 0.8);
    }
  },
};
const kept: Face = {
  draw(p) {
    const { w, h, v } = p,
      { low, high } = keptRange(v),
      cols = v.bars,
      rh = (h - 20) / (high - low + 1),
      X = (at: number) => 10 + (at / cols) * (w - 20);
    for (let d = low; d <= high; d++) if (v.steps === "scale" ? d % 7 === 0 : d % 12 === 0) bar(p, 10, h - 10 - (d - low + 1) * rh, w - 20, rh, p.accent, 0.09);
    for (let i = 0; i <= cols; i++) bar(p, X(i), 8, 1, h - 16, p.line, 0.9);
    const at = p.now < 0 ? -1 : p.song % cols;
    for (const [s, long, step, force] of v.notes as number[][]) {
      if (s >= cols) continue;
      const on = at >= s && at < s + long;
      bar(p, X(s) + 0.5, h - 10 - (step - low + 1) * rh + 0.5, Math.max(3, X(s + long) - X(s) - 1), Math.max(3, rh - 1), on ? p.ink : p.accent, on ? 1 : 0.35 + 0.6 * Math.min(1, force));
    }
    if (at >= 0) bar(p, X(at), 8, 1, h - 16, p.ink, 0.8);
    if (!v.notes.length) text(p, "tap to add a note", w / 2, h / 2, 11, p.dim, "center");
  },
  grab: (v, t) => {
    const { low, high } = keptRange(v),
      cell = 1 / +String(v.grid).split("/")[1],
      wide = (t.w - 20) / v.bars,
      rh = (t.h - 20) / (high - low + 1),
      at = (t.x - 10) / wide,
      step = low + Math.floor((t.h - 10 - t.y) / rh),
      notes = v.notes as [number, number, number, number][];
    // Short notes are easier to hit than they are to see: the closest one within a finger's reach.
    const away = ([s, long, d]: number[]) => {
      const x = Math.max(0, s - at, at - s - Math.max(long, 9 / wide)) * wide,
        y = Math.abs(t.h - 10 - (d - low + 0.5) * rh - t.y);
      return x <= 5 && y <= Math.max(rh / 2, 9) ? Math.hypot(x, y) : Infinity;
    };
    const i = notes.reduce((best, n, k) => (away(n) < (best < 0 ? Infinity : away(notes[best])) ? k : best), -1);
    if (i < 0)
      return (q) => {
        if (!q.tap || at < 0 || at >= v.bars) return;
        return { notes: [...notes, [Math.floor(at / cell + 1e-6) * cell, cell, Math.max(low, Math.min(high, step)), 0.8]].sort((a, b) => a[0] - b[0] || a[2] - b[2]) };
      };
    const [s, long, d, force] = notes[i],
      end = at > s + long - Math.min(long / 3, 9 / wide) && long * wide > 14;
    return (q) => {
      if (q.tap) return { notes: notes.filter((_, k) => k !== i) };
      const by = Math.round(q.dx / wide / cell) * cell,
        next: [number, number, number, number] = end ? [s, Math.max(cell / 2, Math.min(v.bars - s, long + by)), d, force] : [Math.max(0, Math.min(v.bars - cell, s + by)), long, d - Math.round(q.dy / Math.max(6, rh)), force];
      return { notes: notes.map((n, k) => (k === i ? next : n)) };
    };
  },
};
function keptRange(v: Values) {
  // It only ever grows, so that a note stays under the finger that put it there.
  const steps = (v.notes as number[][]).map((n) => n[2]),
    [low, high] = v.steps === "pitch" ? [45, 58] : [-2, 11];
  return { low: Math.min(low, ...steps.map((d) => d - 1)), high: Math.max(high, ...steps.map((d) => d + 1)) };
}
/** Two lines that a value goes between, and where it has been. */
const between = (rises: boolean, foot = 14): Face => ({
  draw(p) {
    const { w, h, v } = p,
      Y = (u: number) => h - foot - u * (h - foot - 26);
    for (const [k, u] of [["high", v.high], ["low", v.low]] as [string, number][]) {
      bar(p, 12, Y(u), w - 24, 1, k === "high" ? p.accent : p.ink, 0.45);
    }
    if (p.now >= 0) {
      path(p, Array.from({ length: 90 }, (_, i) => [12 + (i / 89) * (w - 24), Y(p.level(Math.max(0, p.song - (1 - i / 89) * (rises ? 2 : 4))))]));
      stroke(p, p.accent, 2);
      dot(p, w - 12, Y(p.level(p.song)), 4, p.ink);
    }
  },
  grab: (v, t) => {
    const Y = (u: number) => t.h - foot - u * (t.h - foot - 26),
      key = Math.abs(t.y - Y(v.high)) <= Math.abs(t.y - Y(v.low)) ? "high" : "low";
    return (q) => ({ [key]: clamp(Math.round((v[key] - q.dy / (t.h - foot - 26)) * 100) / 100) });
  },
});
const cue: Face = {
  draw(p) {
    const { w, h } = p,
      from = p.now < 0 ? 0 : Math.max(0, Math.floor(p.song) - 4);
    for (let i = 0; i < 8; i++) {
      const x = 12 + i * ((w - 24) / 8),
        hit = p.cycle(from + i).length > 0,
        now = p.now >= 0 && Math.floor(p.song) === from + i;
      bar(p, x + 1, h - 50, (w - 24) / 8 - 2, 34, hit ? p.accent : p.line, hit ? (now ? 1 : 0.6) : now ? 0.9 : 0.4);
    }
  },
};
export const faces: Record<string, Face> = {
  ...machines,
  tone, rules: rulesFace, motionlab, role, gathering, conduct, kept, while: between(false, 50), velocity: between(true), cue,
  euclid, drums, steps, chords, wander, scale, arp, canon, chance, twist, speed,
  landings, motion, voice, master, listen, synth, sampler, drum, pick, trigger: pick, own, chop, pads: padsFace, dub: dubFace, filter, delay, space, drive, stereo, pump, chorus, phaser, tremolo, bend, lfo, macro, screen, code,
  ...Object.fromEntries(Object.keys(looks).map((type) => [type, painting(type)])),
};

/** The face of an instrument: what is about to sound comes in from the left,
 *  lights up in the middle and leaves to the right. */
export function passage(c: CanvasRenderingContext2D, w: number, h: number, now: number, events: Ev[], color: string, line: string) {
  const mid = w / 2;
  c.fillStyle = line;
  for (let i = 1; i < 8; i++) if (i !== 4) c.fillRect((i / 8) * w, 12, 1, h - 24);
  c.globalAlpha = 0.5;
  c.fillStyle = color;
  c.fillRect(mid, 10, 1, h - 20);
  c.globalAlpha = 1;
  if (now < 0) return;
  const heights = events.map((e) => {
    const n = e.v?.note ?? e.v?.n ?? e.v;
    if (typeof n === "number") return n;
    const m = typeof n === "string" && /^([a-g])([#bs]?)(-?\d)?$/i.exec(n);
    if (m) return 12 * (+(m[3] ?? 3) + 1) + [9, 11, 0, 2, 4, 5, 7]["abcdefg".indexOf(m[1].toLowerCase())] + (m[2] === "b" ? -1 : m[2] ? 1 : 0);
    // Drums have no pitch. Each sound keeps a height of its own.
    return [...String(e.v?.s ?? "")].reduce((a, k) => (a * 31 + k.charCodeAt(0)) % 24, 7);
  });
  const low = Math.min(...heights),
    span = Math.max(12, Math.max(...heights) - low);
  events.slice(0, 160).forEach((e, i) => {
    const x = mid + (now - e.s) * mid,
      long = Math.max(3, (e.e - e.s) * mid - 2),
      y = h - 18 - ((heights[i] - low) / span) * (h - 36);
    if (x < 0 || x - long > w) return;
    const on = now >= e.s && now < e.e,
      past = Math.max(0, now - e.e);
    c.globalAlpha = on ? 1 : now < e.s ? 0.3 + 0.3 * Math.max(0, 1 - (e.s - now)) : Math.max(0, 0.6 - past * 0.7);
    c.fillStyle = on ? "#fff" : color;
    c.fillRect(x - long, y - 1.5, long, on ? 4 : 3);
  });
  c.globalAlpha = 1;
}
