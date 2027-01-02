// What is in a sampler: sixteen pads, and a pattern of hits on them. Plain data,
// and everything it does is written as standard Strudel.

export const PADS = 16,
  /** Steps in a bar, and how finely a hit can lie between two of them. */
  STEPS = 16,
  FINE = 12,
  MOST = 1024;
export const ways = ["once", "held", "round"] as const;
export type Way = (typeof ways)[number];
export const wayNames: Record<Way, string> = { once: "To the end", held: "While held", round: "Round and round" };
/** What a pad silences when it is struck. */
export const groups = ["itself", "nothing", "A", "B", "C", "D"] as const;
export const spans = [0, 1 / 4, 1 / 2, 1, 2, 4, 8];
export type Pad = {
  /** The name of the sound, or nothing. */
  sound: string;
  name: string;
  /** How long the whole sound is, in seconds. Nothing when nobody has measured it. */
  secs: number;
  from: number;
  to: number;
  /** The key that plays it as it was recorded. */
  root: number;
  tune: number;
  level: number;
  pan: number;
  attack: number;
  /** How fast it dies away. Nothing lets all of it be heard. */
  fade: number;
  /** Below the middle only the dark is let through, above it only the bright. */
  tone: number;
  bite: number;
  grit: number;
  back: boolean;
  way: Way;
  group: (typeof groups)[number];
  /** So many bars long, whatever the tempo is. Nothing leaves it as it is. */
  span: number;
  mute: boolean;
};
/** One hit. `at` and `long` are counted in steps, `up` in semitones. */
export type Hit = { at: number; pad: number; force: number; long: number; up: number };
export type Kit = { pads: Pad[]; hits: Hit[]; bars: number; swing: number };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const number = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or);
export const padHue = (i: number) => `hsl(${(262 + i * 22.5) % 360} 82% 68%)`;
export const padHex = Array.from({ length: PADS }, (_, i) => {
  const h = ((262 + i * 22.5) % 360) / 30,
    a = 0.82 * 0.32,
    one = (n: number) => Math.round(255 * (0.68 - a * Math.max(-1, Math.min(((n + h) % 12) - 3, 9 - ((n + h) % 12), 1)))).toString(16).padStart(2, "0");
  return "#" + one(0) + one(8) + one(4);
});
export const emptyPad = (): Pad => ({ sound: "", name: "", secs: 0, from: 0, to: 1, root: 60, tune: 0, level: 0.8, pan: 0.5, attack: 0, fade: 0, tone: 0, bite: 0, grit: 0, back: false, way: "once", group: "itself", span: 0, mute: false });
export const padOf = (sound: string, more: Partial<Pad> = {}): Pad => ({ ...emptyPad(), sound, ...more });
export const emptyKit = (): Kit => ({ pads: Array.from({ length: PADS }, emptyPad), hits: [], bars: 1, swing: 0 });
export const fine = (v: number) => Math.round(v * FINE) / FINE;
export const hit = (at: number, pad: number, force = 1, long = 1, up = 0): Hit => ({ at, pad, force, long, up });
export const padName = (p: Pad, i: number) => p.name || (p.sound ? p.sound.replace(/^(own|vcsl)_/, "").replaceAll("_", " ") : "Pad " + (i + 1));

/** In order, and only one hit in each place. */
export function tidyHits(list: Hit[], bars: number): Hit[] {
  const end = bars * STEPS,
    seen = new Map<string, Hit>();
  for (const h of list) {
    let at = fine(h.at);
    // What is played just before the first beat belongs to the next time round.
    at = +(((at % end) + end) % end).toFixed(4);
    if (at >= end) at = 0;
    const next = { at, pad: h.pad, force: +clamp(h.force, 0.05, 1).toFixed(2), long: +Math.max(1 / FINE, Math.min(end - at, fine(h.long) || 1 / FINE)).toFixed(4), up: Math.round(clamp(h.up, -36, 36)) };
    seen.set(`${at} ${h.pad} ${next.up}`, next);
  }
  return [...seen.values()].sort((a, b) => a.at - b.at || a.pad - b.pad || a.up - b.up).slice(0, MOST);
}
function cleanedPad(raw: any): Pad {
  const p = emptyPad();
  // The name becomes code, so nothing but a plain name is let through.
  if (typeof raw?.sound === "string" && /^\w{1,60}$/.test(raw.sound)) p.sound = raw.sound;
  if (typeof raw?.name === "string") p.name = raw.name.trim().slice(0, 24);
  p.secs = number(raw?.secs, 0, 600, 0);
  p.from = number(raw?.from, 0, 1, 0);
  p.to = number(raw?.to, 0, 1, 1);
  if (p.to - p.from < 1e-5) (p.from = 0), (p.to = 1);
  p.root = number(raw?.root, 0, 127, 60);
  p.tune = number(raw?.tune, -36, 36, 0);
  for (const k of ["level", "pan", "bite", "grit"] as const) p[k] = number(raw?.[k], 0, 1, p[k]);
  p.attack = number(raw?.attack, 0, 2, 0);
  p.fade = number(raw?.fade, 0, 4, 0);
  p.tone = number(raw?.tone, -1, 1, 0);
  p.back = raw?.back === true;
  p.mute = raw?.mute === true;
  if (ways.includes(raw?.way)) p.way = raw.way;
  if (groups.includes(raw?.group)) p.group = raw.group;
  if (spans.includes(raw?.span)) p.span = raw.span;
  return p;
}
/** A kit from a file. What is not understood is left empty. */
export function cleanedKit(raw: any): Kit {
  const bars = [1, 2, 4, 8].includes(raw?.bars) ? raw.bars : 1,
    list = Array.isArray(raw?.hits) ? raw.hits.slice(0, MOST) : [];
  return {
    pads: Array.from({ length: PADS }, (_, i) => cleanedPad(raw?.pads?.[i])),
    bars,
    swing: number(raw?.swing, 0, 0.6, 0),
    hits: tidyHits(
      list
        .filter((h: any) => [h?.at, h?.pad].every(Number.isFinite) && h.at >= 0 && h.at < bars * STEPS && h.pad >= 0 && h.pad < PADS)
        .map((h: any) => hit(h.at, Math.floor(h.pad), number(h.force, 0.05, 1, 1), number(h.long, 1 / FINE, 128, 1), number(h.up, -36, 36, 0))),
      bars,
    ),
  };
}
/** The first pad from here that has nothing on it. */
export const nextFree = (k: Kit, from = 0) => {
  for (let i = 0; i < PADS; i++) if (!k.pads[(from + i) % PADS].sound) return (from + i) % PADS;
  return -1;
};
export const withPad = (k: Kit, i: number, more: Partial<Pad>): Kit => ({ ...k, pads: k.pads.map((p, j) => (j === i ? { ...p, ...more } : p)) });
/** Two pads change places, and what is played on them goes along. */
export function swapped(k: Kit, a: number, b: number): Kit {
  const other = (i: number) => (i === a ? b : i === b ? a : i);
  return { ...k, pads: k.pads.map((_, i) => k.pads[other(i)]), hits: tidyHits(k.hits.map((h) => ({ ...h, pad: other(h.pad) })), k.bars) };
}
/** More bars say the same thing again, and fewer keep the beginning. */
export function lasting(k: Kit, bars: number): Kit {
  const was = k.bars * STEPS,
    hits = bars > k.bars ? Array.from({ length: bars / k.bars }, (_, i) => k.hits.map((h) => ({ ...h, at: h.at + i * was }))).flat() : k.hits.filter((h) => h.at < bars * STEPS);
  return { ...k, bars, hits: tidyHits(hits, bars) };
}
/** Nearer the steps: 1 puts every hit on one, 0 leaves them where they were played. */
export const straightened = (at: number, how: number) => at + (Math.round(at) - at) * how;

// --- as Strudel -----------------------------------------------------------------
const n3 = (v: number) => String(+(+v).toFixed(3)),
  n6 = (v: number) => String(+(+v).toFixed(6));
/** The two halves of the tone knob, in Hz. */
export const lowOf = (tone: number) => Math.round(18000 * (110 / 18000) ** clamp(-tone)),
  highOf = (tone: number) => Math.round(20 * (7000 / 20) ** clamp(tone));
const rateOf = "2 ** (((isNaN(v.note) ? noteToMidi(v.note) : +v.note) - 36) / 12)";
/** Everything about a pad but its notes, as calls. `by` tells this sampler from others. */
export function padCode(p: Pad, i: number, by: string): string {
  // Played backwards, a place is found from the other end.
  const from = p.back ? 1 - p.to : p.from,
    to = p.back ? 1 - p.from : p.to,
    part = to - from < 1,
    out = [`.s("${p.sound}")`];
  if (part) out.push(`.begin(${n6(from)}).end(${n6(to)})`);
  if (p.span) out.push(`.withHaps((all, now) => all.map(h => h.withValue(v => ({ ...v, unit: 'c', speed: ${n6((p.back ? -1 : 1) * (to - from) / p.span)} * (now.controls._cps || 0.5) }))))`);
  else if (p.back) out.push(".speed(-1)");
  if (p.way === "round") out.push(`.loop(1).loopBegin(${n6(from)}).loopEnd(${n6(to)}).clip(1)`);
  if (p.way === "held") {
    // Strudel lets a held sound go on past its end, into what comes next in the recording.
    if (part && p.secs && !p.span) out.push(`.withHaps((all, now) => all.map(h => h.withValue(v => ({ ...v, clip: Math.min(1, ${n6((to - from) * p.secs)} / ${rateOf} * (now.controls._cps || 0.5) / h.whole.duration) }))))`);
    else if (part && p.span) out.push(`.withHaps(all => all.map(h => h.withValue(v => ({ ...v, clip: Math.min(1, ${n6(p.span)} / h.whole.duration) }))))`);
    else out.push(".clip(1)");
  }
  if (p.attack) out.push(`.attack(${n3(p.attack)})`);
  if (p.way !== "once") out.push(`.release(${n3(Math.max(0.008, p.fade))})`);
  else if (p.fade) out.push(`.decay(${n3(Math.max(0.005, p.fade))}).sustain(0)`);
  if (p.tone < -0.005) out.push(`.lpf(${lowOf(p.tone)})` + (p.bite ? `.lpq(${n3(p.bite * 18)})` : ""));
  if (p.tone > 0.005) out.push(`.hpf(${highOf(p.tone)})` + (p.bite ? `.hpq(${n3(p.bite * 18)})` : ""));
  if (p.grit) out.push(`.coarse(${n3(1 + Math.round(p.grit * 11))}).crush(${n3(14 - p.grit * 9)})`);
  if (p.pan !== 0.5) out.push(`.pan(${n3(p.pan)})`);
  // What sounds at the same time never silences each other.
  if (p.group !== "nothing") out.push(`.scut("${by}_${p.group === "itself" ? "p" + (i + 1) : p.group}")`);
  out.push(`.color("${padHex[i]}").gain(${n3(p.level)})`);
  return out.join("");
}
/** Times and lengths in whole twelfths of a step, as one mini-notation. */
export function written(list: { at: number; long: number; say: string }[], bars: number): string {
  const whole = bars * STEPS * FINE,
    at = (v: number) => Math.round(v * FINE),
    parts: [string, number][] = [];
  let now = 0;
  for (let i = 0; i < list.length; ) {
    const from = at(list[i].at),
      same = list.filter((h) => at(h.at) === from);
    i += same.length;
    const next = i < list.length ? at(list[i].at) : whole,
      // One after the other. A sound that plays to its end does so anyway.
      end = Math.min(next, from + Math.max(1, ...same.map((h) => at(h.long))));
    if (from > now) parts.push(["~", from - now]);
    const said = [...new Set(same.map((h) => h.say))];
    parts.push([said.length > 1 ? `[${said.join(",")}]` : said[0], end - from]);
    now = end;
  }
  if (now < whole) parts.push(["~", whole - now]);
  const common = (a: number, b: number): number => (b ? common(b, a % b) : a),
    unit = parts.reduce((n, [, long]) => common(n, long), 0) || 1;
  const text = parts.map(([say, long]) => say + (long === unit ? "" : "@" + long / unit)).join(" ");
  return bars === 1 ? text : `[${text}]/${bars}`;
}
/** Where a hit is heard once the swing has moved it. */
export const swungAt = (at: number, swing: number) => (Math.abs(Math.round(at)) % 2 ? at + swing * 0.5 : at);
/** What one pad plays: its notes with its sound, or nothing. */
export function partCode(k: Kit, i: number, by: string): string {
  const p = k.pads[i];
  if (!p.sound || p.mute) return "";
  const hits = k.hits.filter((h) => h.pad === i).map((h) => ({ ...h, at: fine(swungAt(h.at, k.swing)) })).filter((h) => h.at < k.bars * STEPS);
  if (!hits.length) return "";
  // A pattern that only says one bar over and over is written as that bar.
  let bars = k.bars,
    list = hits;
  while (bars > 1) {
    const half = (bars / 2) * STEPS,
      key = (h: Hit) => `${+(h.at % half).toFixed(4)} ${h.force} ${h.long} ${h.up}`,
      a = list.filter((h) => h.at < half).map(key),
      b = list.filter((h) => h.at >= half).map(key);
    if (a.join() !== b.join()) break;
    bars /= 2;
    list = list.filter((h) => h.at < half);
  }
  const even = list.every((h) => h.force === list[0].force),
    write = (say: (h: Hit) => string) => written(list.map((h) => ({ at: h.at, long: h.long, say: say(h) })), bars);
  // Chords have one force, since they are struck by one hand.
  const force = even ? (list[0].force === 1 ? "" : `.velocity(${n3(list[0].force)})`) : `.velocity("${write((h) => n3(Math.max(...list.filter((o) => o.at === h.at).map((o) => o.force))))}")`;
  return `note("${write((h) => n3(36 + p.tune + h.up))}")${force}${padCode(p, i, by)}`;
}
/** Every pad that has something to play. */
export const kitCode = (k: Kit, by: string): string[] => k.pads.map((_, i) => partCode(k, i, by)).filter(Boolean);
export const soundsIn = (k: Kit) => [...new Set(k.pads.map((p) => p.sound).filter(Boolean))];

/** What a new one has on it, so that it is heard at once. */
export function firstKit(): Kit {
  const k = emptyKit();
  const on: [string, string, Partial<Pad>?][] = [
    ["bd", "Kick"], ["sd", "Snare"], ["hh", "Hat", { group: "A", level: 0.5 }], ["oh", "Open hat", { group: "A", level: 0.45 }],
    ["cp", "Clap", { level: 0.6 }], ["cb", "Cowbell", { level: 0.4 }], ["shaker", "Shaker", { level: 0.5 }], ["bd", "Deep", { tune: -7, tone: -0.4 }],
  ];
  on.forEach(([sound, name, more], i) => (k.pads[i] = padOf(sound, { name, ...more })));
  const row = (pad: number, at: number[], force = 1) => at.forEach((t, i) => k.hits.push(hit(t, pad, i % 2 ? force * 0.8 : force)));
  row(0, [0, 7, 10]), row(1, [4, 12]), row(2, [0, 2, 4, 6, 8, 10, 12], 0.9), row(3, [14], 0.8), row(4, [12], 0.7);
  k.hits = tidyHits(k.hits, 1);
  k.swing = 0.2;
  return k;
}
