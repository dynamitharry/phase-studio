// The picture in Hum: the line of a voice while it is sung, the same line as it
// becomes notes, and then everybody who came along to play.
import { HOP, pitchOf, type Drum, type Hit, type Look, type Sung, type Tune } from "./listen";
import type { Lead, Score } from "./band";
import { pitchName } from "../patch/graph";

export type Ink = { accent: string; ink: string; sub: string; line: string; good: string; warm: string; bg: string; font: string; wide: string };
export const inkOf = (el: Element): Ink => {
  const s = getComputedStyle(el),
    v = (n: string) => s.getPropertyValue(n).trim();
  // Colours that are mixed have to be worked out by the browser before a canvas can use them.
  const probe = document.createElement("i");
  el.append(probe);
  const real = (n: string) => ((probe.style.color = `var(${n})`), getComputedStyle(probe).color),
    out = { accent: real("--accent"), ink: real("--ink"), sub: real("--sub"), line: real("--line"), good: real("--good"), warm: real("--warn"), bg: real("--bg"), font: v("--mono"), wide: v("--display") };
  probe.remove();
  return out;
};
type C = CanvasRenderingContext2D;
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 4);
/** A voice as a band of light, thick where it is loud. */
function line(c: C, points: { x: number; y: number; w: number }[], colour: string, alpha: number) {
  if (points.length < 2) return;
  c.strokeStyle = colour;
  c.lineCap = c.lineJoin = "round";
  for (const [wide, a] of [[7, 0.07], [3.2, 0.16], [1, 1]] as const) {
    c.globalAlpha = a * alpha;
    for (let i = 1; i < points.length; i++) {
      c.lineWidth = Math.max(1, points[i].w * wide);
      c.beginPath();
      c.moveTo(points[i - 1].x, points[i - 1].y);
      c.lineTo(points[i].x, points[i].y);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}
/** The lines of a piano behind a voice, with a name on each of the white ones. */
function rows(c: C, w: number, low: number, high: number, y: (k: number) => number, ink: Ink, alpha = 1) {
  c.font = `11px ${ink.font}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  const near = y(0) - y(1) > 9;
  for (let k = Math.ceil(low); k <= high; k++) {
    const white = [0, 2, 4, 5, 7, 9, 11].includes(((k % 12) + 12) % 12);
    c.globalAlpha = (k % 12 ? (white ? 0.5 : 0.2) : 1) * alpha;
    c.fillStyle = ink.line;
    c.fillRect(0, Math.round(y(k)), w, 1);
    if (white && (near || k % 12 === 0)) {
      c.globalAlpha = 0.75 * alpha;
      c.fillStyle = ink.sub;
      c.fillText(pitchName(k), 14, y(k) - 8);
    }
  }
  c.globalAlpha = 1;
}
/** How high and low the eye has to look. It is where the voice is from the first note, and moves slowly after it. */
export function sight() {
  let low = 52,
    high = 70,
    begun = false;
  return (keys: number[]) => {
    if (keys.length) {
      const least = Math.min(...keys),
        most = Math.max(...keys),
        mid = (least + most) / 2,
        half = Math.max(7, (most - least) / 2 + 2.5),
        by = begun ? 0.09 : 1;
      low += (mid - half - low) * by;
      high += (mid + half - high) * by;
      begun = true;
    }
    return [low, high] as const;
  };
}
const LANES = { hat: 0.24, snare: 0.5, kick: 0.76 } as const;
/** What a mouth says for each of them. */
export const SAYS: Record<Drum, string> = { hat: "ts", snare: "k", kick: "b" };
const colourOf = (ink: Ink): Record<Drum, string> => ({ hat: ink.warm, snare: ink.good, kick: ink.accent });
/** While somebody sings. Every note stays where it was sung, with its name on it, and the newest grows for as long as it is held. */
export function singing(c: C, w: number, h: number, line_: Look[], notes: Sung[], off: number, hits: Hit[], seconds: number, [low, high]: readonly [number, number], ink: Ink) {
  const floor = hits.length ? h * 0.8 : h * 0.94,
    y = (k: number) => floor - ((k - low) / (high - low)) * (floor - h * 0.07),
    head = w * 0.68,
    speed = Math.max(70, w / 9),
    x = (at: number) => head - (seconds - at) * speed,
    thick = Math.max(12, Math.min(38, (floor / (high - low)) * 0.86)),
    since = seconds - head / speed - 0.3;
  rows(c, w, low, high, y, ink);
  c.textBaseline = "middle";
  c.textAlign = "left";
  for (const n of notes) {
    if (n.at + n.long < since) continue;
    const growing = seconds - n.at - n.long < 0.14,
      gx = x(n.at),
      // It is heard a moment after it was sung. The one that is held reaches all the way.
      gw = Math.max(8, (growing ? head : x(n.at + n.long)) - gx - 2),
      gy = y(n.key + off),
      name = pitchName(n.key);
    c.globalAlpha = growing ? 0.62 : 0.34;
    c.fillStyle = ink.accent;
    c.fillRect(gx, gy - thick / 2, gw, thick);
    c.globalAlpha = 1;
    c.fillStyle = ink.ink;
    c.font = `700 ${Math.max(12, Math.min(16, thick * 0.6))}px ${ink.font}`;
    // Above it, where the line of the voice does not cross it.
    c.fillText(name, gx, gy - thick / 2 - 11);
  }
  let part: { x: number; y: number; w: number }[] = [],
    before: number | undefined;
  const flush = () => (line(c, part, ink.ink, 0.8), (part = []));
  for (let i = Math.max(0, Math.round(since / HOP)); i < line_.length; i += 2) {
    const l = line_[i];
    if (l.key === undefined || (before !== undefined && Math.abs(before - l.key) > 5)) flush();
    if (l.key !== undefined) part.push({ x: x(l.at), y: y(l.key), w: 0.8 + l.loud * 1.6 });
    before = l.key;
  }
  flush();
  c.fillStyle = ink.line;
  c.fillRect(Math.round(head), 0, 1, h);
  const last = line_.at(-1);
  if (last?.key !== undefined) {
    c.fillStyle = ink.accent;
    c.globalAlpha = 0.2;
    c.beginPath(), c.arc(head, y(last.key), 12 + last.loud * 14, 0, 7), c.fill();
    c.globalAlpha = 1;
    c.beginPath(), c.arc(head, y(last.key), 6, 0, 7), c.fill();
  }
  // Somebody who beats in between gets the drums below the tune.
  const colours = colourOf(ink);
  for (const hit of hits) {
    if (x(hit.at) < -20) continue;
    c.fillStyle = colours[hit.drum];
    c.beginPath(), c.arc(x(hit.at), h * (0.97 - 0.045 * ["kick", "snare", "hat"].indexOf(hit.drum)), 4 + hit.loud * 4, 0, 7), c.fill();
  }
}
/** While somebody beats. Three drums, each on a line of its own, and the strength of the breath between them. When the
 *  tempo is known already its beats come by as well, for whoever wants to follow them. */
export function beating(c: C, w: number, h: number, hits: Hit[], tops: number[], every: number, seconds: number, ink: Ink, pulse?: { bpm: number; from: number }) {
  const head = w * 0.68,
    speed = Math.max(90, w / 7),
    x = (at: number) => head - (seconds - at) * speed,
    colours = colourOf(ink),
    lanes = Object.entries(LANES) as [Drum, number][];
  c.textBaseline = "middle";
  c.textAlign = "left";
  if (pulse) {
    const long = 60 / pulse.bpm;
    for (let k = Math.ceil((seconds - head / speed - pulse.from) / long); ; k++) {
      const at = pulse.from + k * long;
      if (x(at) > w) break;
      const one = ((k % 4) + 4) % 4,
        near = Math.exp(-Math.abs(at - seconds) * 9);
      c.globalAlpha = (one ? 0.35 : 0.8) + near * 0.2;
      c.fillStyle = one ? ink.line : ink.sub;
      c.fillRect(Math.round(x(at)), 0, one ? 1 : 2, h);
      c.fillStyle = at > seconds - 0.08 && at < seconds + 0.12 ? ink.ink : ink.sub;
      c.font = `700 ${14 + near * 12}px ${ink.font}`;
      if (x(at) > 130) c.fillText(String(one + 1), x(at) + 6, 18);
    }
    c.globalAlpha = 1;
  }
  for (const [, at] of lanes) (c.fillStyle = ink.line), c.fillRect(0, Math.round(h * at), w, 1);
  c.fillStyle = ink.ink;
  c.globalAlpha = 0.16;
  for (let i = Math.max(0, tops.length - Math.ceil(head / speed / every)); i < tops.length; i++) {
    const t = Math.min(1, tops[i] * 2.4) * h * 0.42;
    c.fillRect(x(i * every), h / 2 - t, Math.max(1, every * speed - 1), t * 2);
  }
  c.globalAlpha = 1;
  for (const hit of hits) {
    const at = LANES[hit.drum],
      age = seconds - hit.at,
      r = (9 + hit.loud * 17) * (1 + 0.9 * Math.exp(-age * 9));
    if (x(hit.at) < -40) continue;
    c.fillStyle = colours[hit.drum];
    c.globalAlpha = 0.2;
    c.beginPath(), c.arc(x(hit.at), h * at, r * 1.7, 0, 7), c.fill();
    c.globalAlpha = 1;
    c.beginPath(), c.arc(x(hit.at), h * at, r, 0, 7), c.fill();
  }
  c.fillStyle = ink.line;
  c.fillRect(Math.round(head), 0, 1, h);
  // What has gone by fades out behind the names.
  const past = c.createLinearGradient(0, 0, 150, 0);
  past.addColorStop(0.55, ink.bg), past.addColorStop(1, "transparent");
  c.fillStyle = past;
  c.fillRect(0, 0, 150, h);
  for (const [name, at] of lanes) {
    const lit = Math.exp(-Math.max(0, seconds - (hits.findLast((x) => x.drum === name)?.at ?? -9)) * 5);
    c.fillStyle = colours[name];
    c.globalAlpha = 0.25 + 0.75 * lit;
    c.fillRect(0, h * at - 26, 4 + lit * 5, 52);
    c.globalAlpha = 1;
    c.fillStyle = ink.ink;
    c.font = `700 16px ${ink.font}`;
    c.fillText(name, 18, h * at - 9);
    c.fillStyle = ink.sub;
    c.font = `13px ${ink.font}`;
    c.fillText(`say “${SAYS[name]}”`, 18, h * at + 11);
  }
}
/** Nobody has sung yet: a few slow lines that could be anybody's. */
export function waiting(c: C, w: number, h: number, t: number, ink: Ink) {
  for (let k = 0; k < 5; k++) {
    const points = Array.from({ length: 90 }, (_, i) => {
      const u = i / 89;
      return { x: u * w, y: h * (0.5 + 0.2 * Math.sin(u * 5 + t * 0.35 + k * 1.3) * Math.sin(u * 2.1 - t * 0.21 + k) + (k - 2) * 0.05), w: 0.6 + 1.6 * Math.max(0, Math.sin(u * 9 - t * 0.9 + k * 2)) };
    });
    line(c, points, k % 2 ? ink.sub : ink.accent, 0.12 + 0.06 * (k === 2 ? 4 : 1));
  }
}
export const chordName = (t: { key: { root: string; mode: string } }, degree: number) => {
  const root = pitchName(pitchOf(t.key, degree)).replace(/-?\d+$/, ""),
    third = pitchOf(t.key, degree + 2) - pitchOf(t.key, degree),
    fifth = pitchOf(t.key, degree + 4) - pitchOf(t.key, degree);
  return root + (fifth === 6 ? "dim" : third === 3 ? "m" : third === 4 ? "" : "sus");
};
export type Play = {
  score: Score;
  key: { root: string; mode: string };
  tune?: Tune;
  looks?: Look[];
  /** Bars from the beginning of the song, or nothing when it is quiet. */
  cycle?: number;
  /** What is heard in this part of it. */
  /** The line is the voice, and the blocks are the instrument. */
  lead: Lead;
  on: { lead: boolean; chords: boolean; bass: boolean; drums: boolean };
  /** How far the voice has come on its way to becoming notes, 0 to 1. */
  settled: number;
  /** The drums are somebody's own. */
  own?: boolean;
};
/** Everybody at once. The tune is on top, as it was sung and as it is played. */
export function playing(c: C, w: number, h: number, p: Play, ink: Ink) {
  const { score, tune } = p,
    left = 14,
    wide = w - left * 2,
    u = ease(p.settled),
    at = p.cycle === undefined ? undefined : ((p.cycle % score.bars) + score.bars) % score.bars,
    // A long song is seen whole first, and then a few bars at a time.
    page = Math.min(score.bars, w < 600 ? 4 : 8),
    bars = score.bars > 8 ? score.bars + (page - score.bars) * u : score.bars,
    turn = at === undefined ? 0 : Math.floor(at / page),
    from0 = score.bars > 8 ? Math.min(score.bars - page, (turn - 1 + (turn ? ease(Math.min(1, (at! - turn * page) * 5)) : 1)) * page) * u : 0,
    x = (bar: number) => left + ((bar - from0) / bars) * wide,
    drums = score.drums.map((r, i) => [r, i] as const).filter(([r]) => r.some(Boolean)),
    small = h < 320,
    tall = { drums: drums.length ? drums.length * (small ? 11 : 17) + 10 : 0, bass: small ? 30 : 58, names: 26 },
    top = tall.names,
    end = h - tall.drums - tall.bass,
    struck = (from: number, long = 0.2) => (at === undefined ? 0 : at >= from && at < from + Math.max(long, 0.06) ? 1 : Math.exp(-(((at - from + score.bars) % score.bars) - long) * 9) * (((at - from + score.bars) % score.bars) < score.bars / 2 ? 1 : 0));
  // The chords stand behind, one for each bar.
  const seen = (from: number, long = 1) => x(from + long) > -20 && x(from) < w + 20;
  score.chords.forEach((d, bar) => {
    if (!seen(bar)) return;
    const here = at !== undefined && Math.floor(at) === bar;
    c.globalAlpha = u * (p.on.chords ? (here ? 0.22 : 0.07) : 0.03);
    c.fillStyle = ink.accent;
    c.fillRect(x(bar) + 1, top, wide / bars - 2, end - top);
    c.globalAlpha = u * (here && p.on.chords ? 1 : 0.6);
    c.fillStyle = here && p.on.chords ? ink.ink : ink.sub;
    c.font = `600 ${small ? 11 : 14}px ${ink.font}`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    if (wide / bars > 40) c.fillText(chordName(p, d), x(bar) + 8, top / 2);
    c.globalAlpha = u;
    c.fillStyle = ink.line;
    c.fillRect(Math.round(x(bar)), top, 1, h - top);
    for (const q of [1, 2, 3]) (c.globalAlpha = u * 0.4), c.fillRect(Math.round(x(bar + q / 4)), top, 1, h - top);
  });
  c.globalAlpha = 1;
  if (tune) {
    const keys = [...tune.sung.map((n) => n.key + tune.off), ...tune.notes.map((n) => pitchOf(tune.key, n.degree))],
      low = Math.min(...keys) - 2,
      high = Math.max(...keys) + 2,
      y = (k: number) => end - 8 - ((k - low) / (high - low || 1)) * (end - top - 16),
      thick = Math.max(5, Math.min(22, ((end - top - 16) / (high - low)) * 0.82));
    // The note grows out of the line that was sung, and the line goes with it.
    for (let again = 0; again < score.bars; again += tune.bars)
      for (const n of tune.notes) {
        const s = tune.sung[n.of],
          pitch = pitchOf(tune.key, n.degree),
          from = again + n.at / 16,
          hit = p.on.lead ? struck(from, n.long / 16) : 0,
          calm = again ? 0.45 : 1,
          gx = x(from),
          gw = Math.max(4, (n.long / 16 / bars) * wide - 3),
          gy = y(pitch);
        if (!seen(from, n.long / 16) && u >= 1) continue;
        if (u > 0.02) {
          c.globalAlpha = u * calm * (!p.on.lead ? 0.16 : p.lead === "voice" ? 0.14 + 0.2 * hit : 0.3 + 0.55 * hit);
          c.fillStyle = ink.accent;
          const grow = hit * 3;
          c.fillRect(gx - grow, gy - thick / 2 - grow, gw * u + grow * 2, thick + grow * 2);
        }
        if (!p.looks || (again && u < 1)) continue;
        const a = Math.round(s.at / HOP),
          b = Math.round((s.at + s.long) / HOP),
          first = tune.sung[0].at,
          whole = Math.max(0.1, tune.sung.at(-1)!.at + tune.sung.at(-1)!.long - first),
          points: { x: number; y: number; w: number }[] = [];
        for (let i = a; i < b; i += 2) {
          const l = p.looks[i];
          if (l?.key === undefined || Math.abs(l.key - s.key - tune.off) > 2.5) continue;
          const v = (i - a) / Math.max(1, b - a),
            sx = left + ((l.at - first) / whole) * wide,
            // At home it still moves a little, as it did.
            hx = gx + v * gw,
            hy = gy - (l.key - s.key - tune.off) * thick * 0.5;
          points.push({ x: sx + (hx - sx) * u, y: y(l.key) + (hy - y(l.key)) * u, w: (1 + l.loud * 3.5) * (1 - u * 0.45) });
        }
        // Nobody sings any more, so the line goes where the note is.
        line(c, points, hit > 0.3 ? ink.ink : ink.accent, (p.lead === "melody" ? 1 - u : 1) * calm * (p.on.lead ? 0.65 + 0.35 * hit : 0.3) + (1 - u) * 0.3);
      }
  }
  // The bass, on a few lines of its own.
  const steps = score.bass.map((n) => n[2]),
    [bl, bh] = [Math.min(...steps), Math.max(...steps)];
  for (const [from, long, degree, force] of score.bass) {
    if (!seen(from, long)) continue;
    const hit = p.on.bass ? struck(from, long) : 0,
      yy = h - tall.drums - 9 - ((degree - bl) / (bh - bl || 1)) * (tall.bass - 20);
    c.globalAlpha = u * (p.on.bass ? 0.4 + 0.6 * hit : 0.14) * (0.5 + force / 2);
    c.fillStyle = ink.good;
    c.fillRect(x(from), yy - 3 - hit, Math.max(3, (long / bars) * wide - 3) * u, 6 + hit * 2);
  }
  // The drums come back every bar.
  drums.forEach(([row, which], i) => {
    const yy = h - tall.drums + 12 + i * (small ? 11 : 17),
      colour = p.own ? (colourOf(ink)[["kick", "snare", "", "hat"][which] as Drum] ?? ink.warm) : ink.warm;
    for (let bar = 0; bar < score.bars; bar++)
      if (seen(bar))
        row.forEach((f, k) => {
        if (!f) return;
        const from = bar + k / 16,
          hit = p.on.drums ? struck(from, 0.01) : 0,
          r = (small ? 1.6 : 2.6) * (0.6 + f * 0.6) + hit * 4.5;
        c.globalAlpha = u * (p.on.drums ? 0.45 + 0.55 * hit : 0.14);
        c.fillStyle = colour;
        c.beginPath(), c.arc(x(from) + 4, yy, r * u, 0, 7), c.fill();
      });
  });
  c.globalAlpha = 1;
  if (at !== undefined && p.cycle! >= 0) {
    const px = x(at);
    c.fillStyle = ink.ink;
    c.fillRect(Math.round(px), top - 4, 2, h - top + 4);
  }
}
