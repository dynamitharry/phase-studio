// A band round a tune: which chords go under it, and who plays what. What comes
// out is an ordinary patch, so that everything in it can be opened and changed.
import { build } from "../patch/examples";
import { copper, slack, presets } from "../patch/sound/presets";
import { plain, type Voice } from "../patch/sound/voice";
import { modes, type Key, type Patch } from "../patch/graph";
import { CHORDS } from "../patch/expansion";
import type { Phrases, Slot } from "../patch/phrases";
import { WEIGHT, pitchOf, type Beat, type Drum, type Tune } from "./listen";

/** What was made of the voice, by the names the sounds have in this browser. */
export type Sounds = { voice?: string; choir?: { sound: string; root: number }; kit?: Partial<Record<Drum, string>> };
/** A note of a part: bars from the beginning, bars long, step of the scale, force. */
type Bar = [at: number, long: number, degree: number, force: number];
export type Ask = { style: string; tune?: Tune; beat?: Beat; bpm: number; key: Key; sounds?: Sounds; /** Which of the ways to put chords to it. */ turn?: number; /** Who has the tune: the one who sang, an instrument, or both. */ lead?: Lead; /** Which instrument. The band has one of its own. */ player?: string; /** Another melody, for the chorus. */ chorus?: { tune: Tune; voice?: string }; /** How the song goes. */ shape?: Shape; /** What the beat is played on, or whether the band drums itself. */ kit?: Kit };
export type Kit = "mouth" | "machine" | "band";
export type Shape = "round" | "song" | "build";
export type Lead = "voice" | "both" | "melody";
/** What everybody plays, for the eye. */
export type Score = { bars: number; lead: Bar[]; chords: number[]; bass: Bar[]; drums: number[][] };

// --- the chords ------------------------------------------------------------------
/** Steps that lead well to one another, in both kinds of key. */
const MOVES: Record<number, Record<number, number>> = {
  0: { 3: 0.5, 4: 0.4, 5: 0.5, 1: 0.1, 2: 0.1, 6: 0.1 },
  1: { 4: 0.7, 3: 0.2, 6: 0.1 },
  2: { 5: 0.5, 3: 0.4, 6: 0.2 },
  3: { 4: 0.5, 0: 0.5, 1: 0.2, 6: 0.1 },
  4: { 0: 0.7, 5: 0.4, 3: 0.2 },
  5: { 3: 0.5, 4: 0.3, 1: 0.3, 2: 0.1, 6: 0.1 },
  6: { 0: 0.5, 2: 0.4, 5: 0.2, 3: 0.2 },
};
const seven = (key: Key) => modes[key.mode].length === 7;
/** One chord for each bar, at least four of them. Another `turn` is another way to hear the same tune. */
export function harmony(t: Tune | undefined, key: Key, turn = 0): number[] {
  const bars = Math.max(4, t?.bars ?? 4);
  if (!t || !seven(key)) return Array.from({ length: bars }, (_, i) => [[0, 5, 2, 6], [0, 3, 5, 4], [0, 2, 5, 3], [5, 3, 0, 4]][turn % 4][i % 4]);
  // The chord that only leads somewhere else, wherever it stands in this scale.
  const dull = [0, 1, 2, 3, 4, 5, 6].find((d) => pitchOf(key, d + 4) - pitchOf(key, d) === 6);
  const weight = Array.from({ length: bars }, (_, bar) => {
    const at = Array(7).fill(0);
    for (let again = 0; again < bars; again += t.bars)
      for (const n of t.notes)
        for (let i = n.at; i < n.at + n.long; i++) if (Math.floor(i / 16) + again === bar) at[((n.degree % 7) + 7) % 7] += (i === n.at ? 1 : 0.5) * (0.35 + WEIGHT[i % 16]);
    return at;
  });
  const used: string[] = [];
  let found: number[] = [];
  for (let round = 0; round <= turn % 4; round++) {
    const score = (bar: number, c: number) => {
      const sum = weight[bar].reduce((a, b) => a + b, 0) || 1,
        inside = (weight[bar][c] * 1.1 + weight[bar][(c + 2) % 7] + weight[bar][(c + 4) % 7] * 0.85) / sum;
      return inside * 2.6 - (c === dull ? 1.2 : 0) + (c === 0 ? 0.12 : 0) + (bar === 0 && c === 0 ? 0.7 : 0) + (bar === bars - 1 && (c === 4 || c === 6 || c === 3) ? 0.35 : 0) - (bar === bars - 1 && c === 0 ? 0.25 : 0) - used.filter((u) => u === bar + "/" + c).length * (bar ? 0.9 : 0.5);
    };
    let best = Array.from({ length: 7 }, (_, c) => ({ total: score(0, c), way: [c] }));
    for (let bar = 1; bar < bars; bar++)
      best = Array.from({ length: 7 }, (_, c) =>
        best.map((b) => ({ total: b.total + score(bar, c) + (b.way.at(-1) === c ? -0.45 : (MOVES[b.way.at(-1)!][c] ?? 0) * 0.7), way: [...b.way, c] })).reduce((a, b) => (b.total > a.total ? b : a)),
      );
    found = best.reduce((a, b) => (b.total > a.total ? b : a)).way;
    found.forEach((c, bar) => used.push(bar + "/" + c));
  }
  return found;
}

/** How each chord lies, so that the hands hardly move between them: which octave, and how many notes are turned up. */
export function voiced(chords: number[], key: Key): { chords: number[]; inversion: number[] } {
  const size = modes[key.mode].length,
    lies = (d: number, turned: number) => [0, 2, 4, 6].map((k, i) => pitchOf(key, d + k + (i < turned ? size : 0))),
    home = lies(chords[0], 0),
    mid = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  let last = home;
  const way = chords.map((d, i) => {
    if (!i) return { d, turned: 0 };
    let best = { d, turned: 0, far: Infinity, notes: home };
    for (const from of [d, d - size])
      for (let turned = 0; turned < 4; turned++) {
        const notes = lies(from, turned).sort((a, b) => a - b),
          // Near the last one, and never far from where it all began.
          far = notes.reduce((s, n, k) => s + Math.abs(n - last[k]), 0) + Math.abs(mid(notes) - mid(home)) * 2;
        if (far < best.far) best = { d: from, turned, far, notes };
      }
    last = best.notes;
    return best;
  });
  return { chords: way.map((w) => w.d), inversion: way.map((w) => w.turned) };
}

// --- who plays ---------------------------------------------------------------------
/** "x...o..." as the force of each sixteenth. */
const row = (s: string) => [...s].map((c) => ({ x: 1, o: 0.7, "-": 0.45, ",": 0.28 })[c] ?? 0);
const none = row("................");
type Style = {
  name: string;
  blurb: string;
  /** The picture that goes with it. */
  look: string;
  swing?: number;
  /** Kick, snare, clap, hat and bell. */
  drums?: number[][];
  /** What the bass does in a bar: sixteenth, how long, steps above the chord, force. */
  bass: [number, number, number, number][];
  /** Everybody else. They find "tune", "chords" and "low" when they come, and name where they end. */
  play: (s: { lead: number; key: Key }) => { nodes: Parameters<typeof build>[1]; cables: string[]; ends: Record<string, [level: number, rests?: number[]]> };
};
const made = (name: string) => presets.find((v) => v.name === name)!.make();
export const styles: Style[] = [
  {
    name: "Choir of you",
    blurb: "Everybody in it is you",
    look: "Aurora",
    drums: [row("x.........o....."), none, row("....x.......x..."), none, none],
    bass: [[0, 10, 0, 0.9], [10, 6, 0, 0.7]],
    play: () => ({
      nodes: {
        people: ["synth", { wave: "triangle", octave: 3, attack: 0.3, decay: 0.4, sustain: 0.8, release: 0.9, level: 0.3 }, "Choir"],
        warm: ["filter", { cutoff: 3200, bite: 0.5 }],
        church: ["space", { size: 7, amount: 0.42 }],
        deep: ["synth", { wave: "triangle", octave: 2, attack: 0.04, decay: 0.3, sustain: 0.8, release: 0.2, level: 0.6 }, "Low voices"],
        answer: ["canon", { time: 1 / 2, interval: 2, soft: 0.6 }],
        far: ["synth", { wave: "sine", octave: 4, attack: 0.08, decay: 0.3, sustain: 0.6, release: 0.5, level: 0.16 }, "Answer"],
        echo: ["delay", { time: 3 / 8, repeats: 0.4, amount: 0.35 }],
      },
      cables: ["chords > people > warm > church > mixer", "low > deep > mixer", "tune > answer > far > echo > mixer"],
      ends: { church: [0.8], deep: [0.75, [0]], echo: [0.6, [0, 1]] },
    }),
  },
  {
    name: "Floor",
    blurb: "Four to the floor, and a bass in the gaps",
    look: "Singularity",
    drums: [row("x...x...x...x..."), none, row("....x.......x..."), row("..x...x...x...x,"), none],
    bass: [[2, 2, 0, 0.9], [6, 2, 0, 1], [10, 2, 0, 0.9], [13, 1, 4, 0.7], [14, 2, 7, 0.9]],
    play: ({ lead }) => ({
      nodes: {
        stab: ["euclid", { pulses: 3, steps: 8, turn: 1 }, "Stab rhythm"],
        keys: ["synth", { wave: "sawtooth", octave: 3, attack: 0.004, decay: 0.16, sustain: 0.15, release: 0.12, level: 0.85 }, "Stabs"],
        shade: ["filter", { cutoff: 1500, bite: 4 }],
        press: ["pump", { push: 0.8, back: 0.22 }],
        under: ["synth", { wave: "sawtooth", octave: 2, attack: 0.004, decay: 0.18, sustain: 0.4, release: 0.06, level: 0.95 }, "Bass"],
        round: ["filter", { cutoff: 900, bite: 6, snap: 1.2 }],
        pluck: ["tone", { voice: copper(), octave: lead, m_1: 0.35, m_2: 0.3, level: 0.56 }, "Lead"],
        echo: ["delay", { time: 3 / 16, repeats: 0.45, amount: 0.3 }],
      },
      cables: ["chords > keys > shade > press > mixer", "stab > keys.rhythm", "drums > press.key", "low > under > round > mixer", "tune > pluck > echo > mixer"],
      ends: { press: [0.8, [0]], round: [1, [0]], echo: [0.7, [0, 1]] },
    }),
  },
  {
    name: "Neon",
    blurb: "A night drive, with the windows down",
    look: "Night Drive",
    drums: [row("x.......x.o....."), row("....x.......x..."), row("....o.......o..."), row("x.-.x.-.x.-.x.--"), none],
    bass: Array.from({ length: 8 }, (_, i): [number, number, number, number] => [i * 2, 2, i === 7 ? 7 : 0, i % 2 ? 0.7 : 0.95]),
    play: ({ lead }) => ({
      nodes: {
        sky: ["synth", { wave: "supersaw", octave: 3, attack: 0.12, decay: 0.4, sustain: 0.7, release: 0.7, level: 0.38 }, "Sky"],
        wide: ["chorus", { drift: 0.15, rate: 0.4, amount: 0.6 }],
        under: ["synth", { wave: "sawtooth", octave: 2, attack: 0.004, decay: 0.14, sustain: 0.35, release: 0.05, level: 0.95 }, "Bass"],
        round: ["filter", { cutoff: 1000, bite: 5, snap: 1 }],
        run: ["arp", { direction: "Bounce", octaves: 2, length: 16, rate: 1, gate: 0.5 }],
        glass: ["synth", { wave: "square", octave: 4, attack: 0.003, decay: 0.09, sustain: 0, release: 0.08, level: 0.36 }, "Lights"],
        blur: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.35 }],
        sing: ["synth", { wave: "sawtooth", octave: lead, attack: 0.02, decay: 0.3, sustain: 0.6, release: 0.25, level: 0.7 }, "Lead"],
        soft: ["filter", { cutoff: 2600, bite: 2 }],
        echo: ["delay", { time: 3 / 8, repeats: 0.4, amount: 0.3 }],
      },
      cables: ["chords > sky > wide > mixer", "low > under > round > mixer", "chords > run > glass > blur > mixer", "tune > sing > soft > echo > mixer"],
      ends: { wide: [0.75, [0]], round: [1, [0]], blur: [0.65, [0, 1]], echo: [0.7, [0, 1]] },
    }),
  },
  {
    name: "Fog",
    blurb: "No drums, a great deal of air",
    look: "Silk",
    bass: [[0, 16, 0, 0.8]],
    play: ({ lead }) => ({
      nodes: {
        mist: ["tone", { voice: slack(), octave: 3, m_1: 0.25, m_2: 0.6, level: 0.3 }, "Mist"],
        hall: ["space", { size: 9, amount: 0.5 }],
        under: ["synth", { wave: "sine", octave: 2, fm: 0.3, attack: 0.3, decay: 0.5, sustain: 0.7, release: 1, level: 0.9 }, "Ground"],
        follow: ["canon", { time: 3 / 8, interval: 4, soft: 0.45 }],
        bell: ["tone", { voice: made("Thin Ice"), octave: lead, m_1: 0.25, level: 0.4 }, "Bells"],
        echo: ["delay", { time: 3 / 8, repeats: 0.6, amount: 0.45 }],
      },
      cables: ["chords > mist > hall > mixer", "low > under > mixer", "tune > follow > bell > echo > mixer"],
      ends: { hall: [0.85], under: [0.7, [0]], echo: [0.75, [0]] },
    }),
  },
  {
    name: "Back room",
    blurb: "Late, dusty and a little behind",
    look: "Ink",
    swing: 0.24,
    drums: [row("x......o..x....."), row("....x..,.,..x..."), none, row("x.-.x.-.x.-.x.-,"), none],
    bass: [[0, 5, 0, 1], [7, 2, 0, 0.7], [10, 4, 4, 0.85], [14, 2, 2, 0.7]],
    play: ({ lead }) => ({
      nodes: {
        keys: ["synth", { wave: "sine", octave: 3, fm: 1.1, attack: 0.008, decay: 0.7, sustain: 0.25, release: 0.5, level: 0.8 }, "Keys"],
        sway: ["tremolo", {}],
        dust: ["filter", { cutoff: 1900, bite: 1 }],
        under: ["synth", { wave: "triangle", octave: 2, attack: 0.008, decay: 0.3, sustain: 0.5, release: 0.12, level: 1 }, "Bass"],
        reed: ["tone", { voice: made("Paper Reed"), octave: lead, m_1: 0.2, m_2: 0.3, level: 0.48 }, "Reed"],
        echo: ["delay", { time: 1 / 4, repeats: 0.35, amount: 0.25 }],
      },
      cables: ["chords > keys > sway > dust > mixer", "low > under > mixer", "tune > reed > echo > mixer"],
      ends: { dust: [0.8], under: [1, [0]], echo: [0.65, [0, 1]] },
    }),
  },
  {
    name: "Broken",
    blurb: "Two steps forward, one to the side",
    look: "Rhizome",
    swing: 0.12,
    drums: [row("x.....o...x....."), row("....x.......x..,"), row("....o.......o..."), row("..x..-x...x..-x-"), row("...............-")],
    bass: [[0, 3, 0, 1], [3, 3, 0, 0.8], [8, 2, 7, 0.7], [11, 5, 4, 0.9]],
    play: ({ lead }) => ({
      nodes: {
        cut: ["euclid", { pulses: 5, steps: 16, turn: 3 }, "Cuts"],
        keys: ["synth", { wave: "square", octave: 3, fm: 0.4, attack: 0.004, decay: 0.12, sustain: 0.1, release: 0.14, level: 0.55 }, "Chops"],
        shade: ["filter", { cutoff: 2100, bite: 3 }],
        hall: ["space", { size: 4, amount: 0.3 }],
        under: ["tone", { voice: made("Rubber"), octave: 2, m_1: 0.25, level: 0.8 }, "Bass"],
        sing: ["synth", { wave: "sine", octave: lead, fm: 1.6, attack: 0.004, decay: 0.3, sustain: 0.15, release: 0.3, level: 0.85 }, "Lead"],
        echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.35 }],
      },
      cables: ["chords > keys > shade > hall > mixer", "cut > keys.rhythm", "low > under > mixer", "tune > sing > echo > mixer"],
      ends: { hall: [0.75, [0]], under: [0.75, [0]], echo: [0.7, [0, 1]] },
    }),
  },
];
/** Who can play the tune instead of the band's own. */
export const players: { name: string; synth?: Record<string, number | string> }[] = [
  { name: "The band's own" },
  { name: "Music box", synth: { wave: "sine", octave: 1, fm: 3.5, attack: 0.002, decay: 0.55, sustain: 0, release: 0.5, level: 0.8 } },
  { name: "Flute", synth: { wave: "triangle", octave: 1, attack: 0.05, decay: 0.2, sustain: 0.85, release: 0.16, level: 0.7 } },
  { name: "Toy piano", synth: { wave: "triangle", octave: 0, fm: 1.4, attack: 0.002, decay: 0.45, sustain: 0.1, release: 0.3, level: 0.95 } },
  { name: "Old game", synth: { wave: "square", octave: 0, attack: 0.002, decay: 0.12, sustain: 0.55, release: 0.05, level: 0.42 } },
  { name: "Strings", synth: { wave: "supersaw", octave: 0, attack: 0.09, decay: 0.3, sustain: 0.85, release: 0.4, level: 0.5 } },
];
/** The choir as an instrument: a recording that goes round for as long as a key is down. */
export function singers(c: NonNullable<Sounds["choir"]>, name: string, low = false): Voice {
  const v = plain(name);
  v.a = { ...v.a, wave: "recorded", semi: 0, cents: 0, rec: { sound: c.sound, root: c.root, loop: [0, 1] } };
  v.filter.shape = "off";
  Object.assign(v.base, { blend: 0, attack: low ? 0.03 : 0.22, decay: 0.2, sustain: 1, release: low ? 0.12 : 0.7, level: 0.7 });
  return v;
}
/** Half an octave down where that is nearer, so that a bass stays a bass. */
const deep = (chord: number) => (chord > 3 ? chord - 7 : chord);
const leadOf = (t?: Tune): Bar[] => t?.notes.map((n) => [n.at / 16, n.long / 16, n.degree, n.force]) ?? [],
  bassOf = (style: Style, chords: number[]) => chords.flatMap((c, bar) => style.bass.map(([at, long, up, force]): Bar => [bar + at / 16, long / 16, deep(c) + up, force])),
  styleOf = (a: Ask) => styles.find((s) => s.name === a.style) ?? styles[0],
  ownBeat = (a: Ask) => (a.kit === "band" ? undefined : a.beat);
export function scoreOf(a: Ask): Score {
  const style = styleOf(a),
    chords = harmony(a.tune, a.key, a.turn),
    beat = ownBeat(a);
  return {
    bars: chords.length,
    lead: leadOf(a.tune),
    chords,
    bass: bassOf(style, chords),
    drums: beat ? [beat.rows.kick, beat.rows.snare, none, beat.rows.hat, none] : (style.drums ?? [none, none, none, none, none]),
  };
}
/** The other ways the drums go in a song: only what carries it, and what leads up to something. */
export function drumsFor(how: "light" | "rise", full: number[][]): number[][] {
  if (!full.some((r) => r.some(Boolean))) return full;
  if (how === "rise") return [none, Array.from({ length: 16 }, (_, i) => (i % 2 && i < 12 ? 0 : +(0.3 + i * 0.045).toFixed(2))), none, full[3].map((f) => +(f * 0.6).toFixed(2)), none];
  const light = [full[0], none, none, full[3].map((f, i) => (i % 2 ? 0 : +(f * 0.7).toFixed(2))), none];
  return light.some((r) => r.some(Boolean)) ? light : full;
}

// --- how the song goes ---------------------------------------------------------------
/** One part of the song, and who is in it. */
export type Part = {
  name: string;
  length: number;
  lead: boolean;
  /** 0 is nobody but the one who sings, 1 the band, and 2 everybody there is. */
  crowd: 0 | 1 | 2;
  bass: boolean;
  drums: "" | "light" | "rise" | "full";
  /** It has the other melody, if there is one. */
  chorus?: boolean;
  /** Other chords under the same tune, or the way home. */
  chords?: "lift" | "home";
};
export const shapes: { name: Shape; title: string; blurb: string }[] = [
  { name: "round", title: "Round", blurb: "Everybody comes in, and then it goes round" },
  { name: "song", title: "Song", blurb: "Intro, verse, lift, chorus and an end" },
  { name: "build", title: "Slow build", blurb: "One more at a time, and then only you" },
];
/** Whatever goes round is counted from the very beginning, so every part begins where the longest melody does. */
export function formOf(a: Ask): Part[] {
  const own = !!ownBeat(a),
    bars = Math.max(4, a.tune?.bars ?? 4, a.chorus?.tune.bars ?? 0),
    part = Math.max(bars, 8),
    p = (name: string, length: number, crowd: 0 | 1 | 2, drums: Part["drums"], more: Partial<Part> = {}): Part => ({ name, length, lead: !!a.tune, crowd, bass: crowd > 0, drums, ...more });
  if (!a.tune) return [p("Everybody", 8, 2, "full")];
  if (a.shape === "song" && bars > 8) return [p("Verse", bars, 1, own ? "full" : "light"), p("Chorus", bars, 2, "full", { chorus: true }), p("Break", bars, 0, ""), p("Last chorus", bars, 2, "full", { chorus: true })];
  if (a.shape === "song")
    return [
      p("Intro", bars, 1, own ? "full" : "", { lead: false, bass: false }),
      p("Verse", part, 1, "light"),
      p("Lift", bars, 1, "rise", { bass: false, chords: "lift" }),
      p("Chorus", part, 2, "full", { chorus: true }),
      p("Verse 2", part, 1, "full"),
      p("Chorus 2", part, 2, "full", { chorus: true }),
      p("Break", bars, 0, ""),
      p("Last chorus", part, 2, "full", { chorus: true }),
      p("End", bars, 1, "", { bass: false, chords: "home" }),
    ];
  if (a.shape === "build")
    return [p("You", bars, 0, ""), p("Chords", bars, 1, "", { bass: false }), p("Bass", bars, 1, ""), p("A pulse", bars, 1, "light"), p("Everybody", part, 2, "full", { chorus: true }), p("Only you", bars, 0, "")];
  // A beat that somebody made with their mouth is there from the first bar. It is theirs, and they want to hear it.
  const drums = own ? "full" : "",
    long = a.tune.bars,
    // A long song is sung once on the way, so that everybody begins it together.
    before = [p("Alone", 4, 0, drums), p("Together", 4, 1, drums), ...(long > 8 ? [p("With drums", long - 8, 2, "full")] : [])],
    gone = before.reduce((n, s) => n + s.length, 0);
  let all = Math.max(8, long);
  while (a.chorus && (gone + all) % bars) all += 4;
  return [...before, p("Everybody", all, 2, "full"), ...(a.chorus ? [p("Chorus", part, 2, "full", { chorus: true })] : [])];
}
const chordsFor = (how: "lift" | "home", a: Ask) => (how === "lift" ? harmony(a.tune, a.key, (a.turn ?? 0) + 1) : harmony(a.tune, a.key, a.turn).map((c, i, l) => (i === l.length - 1 ? 0 : c)));
/** What is played in one part of the song. */
export function scoreIn(a: Ask, p?: Part): Score {
  const whole = scoreOf(p?.chorus && a.chorus ? { ...a, tune: a.chorus.tune } : a),
    chords = p?.chords ? chordsFor(p.chords, a) : whole.chords;
  return { ...whole, chords, bass: bassOf(styleOf(a), chords), drums: p?.drums === "light" || p?.drums === "rise" ? drumsFor(p.drums, whole.drums) : whole.drums };
}
export function band(a: Ask): Patch {
  const style = styleOf(a),
    score = scoreOf(a),
    form = formOf(a),
    beat = ownBeat(a),
    { tune, sounds = {} } = a,
    /** The parts where this is not so. */
    not = (is: (p: Part) => boolean) => form.flatMap((p, i) => (is(p) ? [] : [i])),
    /** Who rests before the others have come says it as in a round: not when one is alone, or not before everybody. */
    absent = (rests: number[] = []) => not((p) => p.crowd >= (rests.includes(1) ? 2 : rests.includes(0) ? 1 : 0)),
    /** Something else in some of the parts. The first of them is what stands in the module. */
    varied = (ways: [Slot, (p: Part) => boolean, () => Record<string, any>][]): { phrases?: Phrases } => {
      const used = ways.filter(([, is]) => form.some(is));
      return used.length ? { phrases: { is: Object.fromEntries(used.map(([s, , v]) => [s, v()])), of: form.map((p) => used.find(([, is]) => is(p))?.[0] ?? "") } } : {};
    },
    other = (p: Part) => !!(p.chorus && a.chorus),
    // Where the lead sits best, whoever sang it.
    mid = tune ? [...tune.notes].sort((x, y) => x.degree - y.degree)[tune.notes.length >> 1].degree : 0,
    lead = Math.max(3, Math.min(6, 4 - Math.round((mid - 4) / 7))),
    drums = score.drums.some((r) => r.some(Boolean)),
    plays = style.play({ lead, key: a.key }),
    nodes: Parameters<typeof build>[1] = {},
    channels: Parameters<typeof build>[4] = {};
  if (tune) nodes.tune = ["kept", { bars: tune.bars, grid: "1/16", steps: "scale", notes: score.lead }, "Your tune", varied([["B", other, () => ({ bars: a.chorus!.tune.bars, notes: leadOf(a.chorus!.tune) })]])];
  const all = (l: number[]) => [...l, ...Array(CHORDS).fill(0)].slice(0, CHORDS),
    hands = (s: Score) => { const lie = voiced(s.chords, a.key); return { chords: all(lie.chords), inversion: all(lie.inversion), count: s.chords.length }; },
    feet = (s: Score) => ({ bars: s.bars, notes: s.bass }),
    ways = (made: (s: Score) => Record<string, any>) => varied(([["B", other], ["C", (p) => p.chords === "lift"], ["D", (p) => p.chords === "home"]] as [Slot, (p: Part) => boolean][]).map(([slot, is]) => [slot, is, () => made(scoreIn(a, form.find(is)))]));
  nodes.chords = ["chords", { ...hands(score), voices: 4, bars: 1 }, "Chords", ways(hands)];
  nodes.low = ["kept", { grid: "1/16", steps: "scale", ...feet(score) }, "Bass line", ways(feet)];
  const kit: Record<string, string> = beat && a.kit !== "machine" && sounds.kit ? { ...(sounds.kit.kick ? { sample0: sounds.kit.kick } : {}), ...(sounds.kit.snare ? { sample1: sounds.kit.snare } : {}), ...(sounds.kit.hat ? { sample3: sounds.kit.hat } : {}) } : {};
  if (drums) nodes.drums = ["drums", { rows: score.drums, swing: beat ? 0 : (style.swing ?? 0), level: 0.8, ...kit }, beat ? "Your beat" : "Drums", {
    ...varied([["B", (p) => p.drums === "light", () => ({ rows: drumsFor("light", score.drums) })], ["C", (p) => p.drums === "rise", () => ({ rows: drumsFor("rise", score.drums) })]]),
    // What leads up to something begins far away.
    ...(form.some((p) => p.drums === "rise") ? { turns: { level: form.map((p): [number, number] => (p.drums === "rise" ? [-0.5, 0] : [0, 0])) } } : {}),
  }];
  Object.assign(nodes, plays.nodes);
  const mine = style.name === styles[0].name,
    who = a.lead ?? "both",
    sings = !!(tune && sounds.voice && who !== "melody"),
    // Only the choir of you is still made of you when nobody sings.
    crowd = sounds.choir && (mine || sings) ? sounds.choir : undefined;
  // The singers take over from the synths that stand in for them.
  if (crowd && mine) {
    nodes.people = ["tone", { voice: singers(crowd, "Choir of you"), octave: 3, level: 0.5 }, "Choir"];
    nodes.deep = ["tone", { voice: singers(crowd, "Low you", true), octave: 2, level: 0.9 }, "Low voices"];
    nodes.far = ["tone", { voice: singers(crowd, "You, far away"), octave: lead, level: 0.34 }, "Answer"];
  } else if (crowd) {
    nodes.people = ["tone", { voice: singers(crowd, "Choir of you"), octave: 3, level: 0.2 }, "Choir"];
    nodes.church = ["space", { size: 7, amount: 0.5 }];
  }
  // A kick out of a mouth is a recording, and a pump only hears the drum machine's own. It keeps the time by itself then.
  const cables = plays.cables.filter((c) => (tune && (mine || who !== "voice" || !sings) || !c.startsWith("tune")) && ((drums && !kit.sample0) || !c.startsWith("drums")));
  if (crowd && !mine) cables.push("chords > people > church > mixer");
  if (drums) cables.push("drums > mixer");
  for (const [name, [level, rests]] of Object.entries(plays.ends)) channels[name] = { level, rests: absent(rests) };
  if (crowd && !mine) channels.church = { level: 0.55, rests: absent([0, 1]) };
  if (drums) channels.drums = { level: 0.85, rests: not((p) => !!p.drums) };
  const low = plays.cables.find((c) => c.startsWith("low"))!.split(" > ").at(-2)!;
  if (channels[low]) channels[low].rests = [...new Set([...(channels[low].rests ?? []), ...not((p) => p.bass)])].sort((x, y) => x - y);
  const way = plays.cables.find((c) => c.startsWith("tune"))!.split(" > "),
    end = way.at(-2)!,
    player = players.find((p) => p.name === a.player)?.synth;
  if (tune && (who !== "voice" || !sings)) {
    if (player) {
      nodes.melody = ["synth", { ...player, octave: Math.min(6, lead + (player.octave as number)) }, a.player];
      // It takes the place of the band's own. In the choir the answer stays, for that is not the tune.
      const own = cables.findIndex((c) => c.startsWith("tune"));
      if (!mine && own >= 0) cables.splice(own, 1, `tune > melody > ${end} > mixer`);
      else cables.push(`tune > melody > ${end}`);
    } else if (mine && !sings) {
      nodes.front = crowd ? ["tone", { voice: singers(crowd, "You, in front", true), octave: lead, level: 0.6 }, "In front"] : ["synth", { wave: "triangle", octave: lead, attack: 0.03, decay: 0.3, sustain: 0.8, release: 0.25, level: 0.5 }, "In front"];
      cables.push(`tune > front > ${end}`);
    }
  }
  if (sings) {
    nodes.you = ["own", { sound: sounds.voice, bars: tune!.bars, level: who === "voice" ? 0.8 : 0.6 }, "Your voice"];
    nodes.air = ["space", { size: 4, amount: 0.2 }];
    cables.push("you > air > mixer");
    // In the chorus they sing something else, if they have sung it.
    const again = a.chorus?.voice;
    channels.air = { level: 0.9, rests: not((p) => p.lead && !(again && p.chorus)) };
    if (again && form.some((p) => p.chorus)) {
      nodes.you2 = ["own", { sound: again, bars: a.chorus!.tune.bars, level: who === "voice" ? 0.8 : 0.6 }, "Your chorus"];
      nodes.air2 = ["space", { size: 4, amount: 0.2 }];
      cables.push("you2 > air2 > mixer");
      channels.air2 = { level: 0.9, rests: not((p) => !!p.chorus) };
    }
  }
  // Where nobody sings the lead begins by itself. Where there is no melody, it rests too.
  if (tune) channels[end] = { ...channels[end], rests: not((p) => p.lead && (!sings || !absent(plays.ends[end]?.[1]).includes(form.indexOf(p)))) };
  nodes.picture = ["screen", { scene: style.look }];
  if (drums) cables.push("drums > picture.flash");
  else if (tune) cables.push("tune > picture.flash");
  // A part that has nobody to play is not put on the table.
  const wired = new Set(cables.flatMap((c) => c.split(" > ").map((s) => s.split(/[.:]/)[0])));
  for (const name of Object.keys(nodes)) if (name !== "picture" && !wired.has(name)) delete nodes[name];
  for (const name of Object.keys(channels)) if (!nodes[name]) delete channels[name];
  return build([a.key.root, a.key.mode], nodes, cables, form.map(({ name, length }) => ({ name, length })), channels);
}
