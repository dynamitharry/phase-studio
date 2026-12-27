// Standard MIDI files, written and read here. Type 1: a track with the tempo,
// and one for every track of the piece.
export type MidiNote = { tick: number; long: number; note: number; force: number; channel: number };
export type MidiTrack = { name: string; notes: MidiNote[]; /** How loud the whole track is, 0 to 127. */ volume?: number };
export type Song = { ppq: number; name: string; /** Where the tempo changes, and to how many beats a minute. */ tempo: { tick: number; bpm: number }[]; tracks: MidiTrack[] };
/** Notes in a beat. It can be halved many times, and divided by three and five. */
export const PPQ = 960;
export const DRUMS = 9;

/** One key can only be down once. What comes at the same time twice is one note, and a new one ends the old. */
export function tidied(notes: MidiNote[]): MidiNote[] {
  const out: MidiNote[] = [],
    last = new Map<string, MidiNote>();
  for (const n of [...notes].sort((a, b) => a.tick - b.tick || a.channel - b.channel || a.note - b.note || b.force - a.force)) {
    const key = n.channel + "/" + n.note,
      was = last.get(key);
    if (was && was.tick === n.tick) {
      was.long = Math.max(was.long, n.long);
      continue;
    }
    if (was && was.tick + was.long > n.tick) was.long = n.tick - was.tick;
    const mine = { ...n, long: Math.max(1, n.long) };
    last.set(key, mine);
    out.push(mine);
  }
  return out;
}
const number = (v: number) => {
  const out = [v & 127];
  while ((v = Math.floor(v / 128)) > 0) out.unshift((v & 127) | 128);
  return out;
};
const bytes = (s: string) => [...new TextEncoder().encode(s)];
const wide = (v: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255);
type Event = { tick: number; /** Of what happens at once, this comes first. */ order: number; data: number[] };
function chunk(events: Event[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const e of events.sort((a, b) => a.tick - b.tick || a.order - b.order)) {
    out.push(...number(e.tick - at));
    for (const b of e.data) out.push(b);
    at = e.tick;
  }
  out.push(0, 255, 47, 0);
  return [...bytes("MTrk"), ...wide(out.length, 4)].concat(out);
}
const meta = (kind: number, data: number[]) => [255, kind, ...number(data.length), ...data];
export function writeMidi(song: Song): Uint8Array<ArrayBuffer> {
  const first: Event[] = [
    { tick: 0, order: 0, data: meta(3, bytes(song.name)) },
    { tick: 0, order: 1, data: meta(88, [4, 2, 24, 8]) },
    ...song.tempo.map((t) => ({ tick: t.tick, order: 2, data: meta(81, wide(Math.max(1, Math.min(0xffffff, Math.round(6e7 / t.bpm))), 3)) })),
  ];
  const parts = [chunk(first)];
  for (const t of song.tracks) {
    const channels = [...new Set(t.notes.map((n) => n.channel))];
    parts.push(
      chunk([
        { tick: 0, order: 0, data: meta(3, bytes(t.name)) },
        ...(t.volume === undefined ? [] : channels.map((c) => ({ tick: 0, order: 1, data: [0xb0 | c, 7, t.volume!] }))),
        ...tidied(t.notes).flatMap((n): Event[] => [
          // A key goes up before the same key can go down again.
          { tick: n.tick + n.long, order: 2, data: [0x80 | n.channel, n.note, 64] },
          { tick: n.tick, order: 3, data: [0x90 | n.channel, n.note, n.force] },
        ]),
      ]),
    );
  }
  const out = [...bytes("MThd"), ...wide(6, 4), ...wide(1, 2), ...wide(parts.length, 2), ...wide(song.ppq, 2)];
  const size = out.length + parts.reduce((n, p) => n + p.length, 0),
    file = new Uint8Array(size);
  file.set(out);
  let at = out.length;
  for (const p of parts) (file.set(p, at), (at += p.length));
  return file;
}
/** Read a file, also one from another program: type 0 or 1, with running status and what is not known left out. */
export function readMidi(file: Uint8Array): Song {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength),
    name = (at: number) => String.fromCharCode(...file.subarray(at, at + 4));
  if (file.length < 14 || name(0) !== "MThd") throw Error("This is not a MIDI file.");
  const kind = v.getUint16(8),
    division = v.getUint16(12);
  if (kind > 1) throw Error("A MIDI file with several pieces in it cannot be read here.");
  if (division & 0x8000 || !division) throw Error("This MIDI file counts in film frames and not in beats.");
  const song: Song = { ppq: division, name: "", tempo: [], tracks: [] };
  let first = true;
  for (let at = 8 + v.getUint32(4); at + 8 <= file.length; ) {
    const size = v.getUint32(at + 4),
      end = Math.min(file.length, at + 8 + size);
    if (name(at) !== "MTrk") {
      at = end;
      continue;
    }
    let i = at + 8,
      tick = 0,
      status = 0;
    const track: MidiTrack = { name: "", notes: [] },
      down = new Map<string, MidiNote[]>();
    const long = () => {
      let n = 0;
      while (i < end) {
        const b = file[i++];
        n = n * 128 + (b & 127);
        if (b < 128) break;
      }
      return n;
    };
    while (i < end) {
      tick += long();
      if (file[i] >= 128) status = file[i++];
      if (status === 255) {
        const what = file[i++],
          n = long(),
          data = file.subarray(i, Math.min(end, i + n));
        i += n;
        if (what === 47) break;
        if (what === 3 && !track.name) track.name = new TextDecoder().decode(data);
        if (what === 81 && data.length === 3) song.tempo.push({ tick, bpm: 6e7 / ((data[0] << 16) | (data[1] << 8) | data[2] || 1) });
      } else if (status === 240 || status === 247) i += long();
      else if (status < 128) throw Error("This MIDI file is damaged.");
      else {
        const what = status & 240,
          channel = status & 15,
          a = file[i++],
          b = what === 192 || what === 208 ? 0 : file[i++],
          key = channel + "/" + a;
        if (what === 144 && b) {
          const n = { tick, long: 0, note: a, force: b, channel };
          track.notes.push(n);
          down.set(key, [...(down.get(key) ?? []), n]);
        } else if (what === 128 || what === 144) {
          const n = down.get(key)?.shift();
          if (n) n.long = tick - n.tick;
        } else if (what === 176 && a === 7) track.volume = b;
      }
    }
    // What was never let go sounds to the end.
    for (const list of down.values()) for (const n of list) n.long = Math.max(1, tick - n.tick);
    if (first && kind === 1 && !track.notes.length) song.name = track.name;
    else song.tracks.push(track);
    first = false;
    at = end;
  }
  song.tempo.sort((a, b) => a.tick - b.tick);
  return song;
}
export type Compared = { same: number; missing: number; extra: number; /** What differs, in a few words. */ says: string[] };
/** Whether two songs hold the same notes, also when they count in other parts of a beat. */
export function compared(a: Song, b: Song): Compared {
  const out: Compared = { same: 0, missing: 0, extra: 0, says: [] },
    k = a.ppq / b.ppq,
    left = b.tracks.map((t) => ({ name: t.name, notes: tidied(t.notes) }));
  const sign = (n: MidiNote, scale = 1) => [Math.round(n.tick * scale), Math.round(n.long * scale), n.note, n.force, n.channel].join("/");
  for (const t of a.tracks) {
    const at = left.findIndex((o) => o.name === t.name),
      other = at < 0 ? undefined : left.splice(at, 1)[0],
      mine = tidied(t.notes);
    if (!other) {
      if (mine.length) out.says.push(`${t.name} is not there`);
      out.missing += mine.length;
      continue;
    }
    const have = new Map<string, number>();
    for (const n of other.notes) have.set(sign(n, k), (have.get(sign(n, k)) ?? 0) + 1);
    let gone = 0;
    for (const n of mine) {
      const s = sign(n),
        many = have.get(s) ?? 0;
      if (many) (have.set(s, many - 1), out.same++);
      else gone++;
    }
    const more = other.notes.length - (mine.length - gone);
    out.missing += gone;
    out.extra += more;
    if (gone || more) out.says.push(`${t.name}: ${gone} missing, ${more} other`);
  }
  for (const t of left) if (t.notes.length) (out.extra += t.notes.length, out.says.push(`${t.name} is new`));
  const speeds = (s: Song, scale: number) => s.tempo.map((t) => Math.round(t.tick * scale) + "/" + t.bpm.toFixed(2)).join(" ");
  if (speeds(a, 1) !== speeds(b, k)) out.says.push("The tempo is another");
  return out;
}

// --- drums ----------------------------------------------------------------------
/** Where the usual drum kit has them. The first that fits decides. */
const kit: [RegExp, number][] = [
  [/(^|_)(sbd|bd|kick)|bass_drum|cajon/, 36],
  [/(^|_)(rim|rs)($|_)|claves|slapstick/, 37],
  [/(^|_)(cp|claps?)($|_)/, 39],
  [/(^|_)(sd|snare)|snare/, 38],
  [/(^|_)(oh|open)($|_)|open_hi/, 46],
  [/(^|_)(hh|hat|ch)($|_)|hi_hat|cabasa/, 42],
  [/crash|clash/, 49],
  [/ride/, 51],
  [/suspended|cymbal/, 55],
  [/(^|_)(lt|tom)|(^|_)tom/, 45],
  [/(^|_)mt($|_)/, 47],
  [/(^|_)ht($|_)|frame_drum/, 50],
  [/(^|_)cb($|_)|cowbell/, 56],
  [/shaker|maraca/, 70],
  [/tambourine|sleigh/, 54],
  [/triangle(s|_)/, 81],
  [/woodblock/, 76],
  [/bongo/, 61],
  [/conga|(^|_)perc/, 63],
];
/** The key of a drum by the name of its sound, or nothing if it is no drum. */
export const drumOf = (s: string): number | undefined => (/^(sine|triangle|square|sawtooth|supersaw|user)$/.test(s) ? undefined : kit.find(([k]) => k.test(s.toLowerCase()))?.[1]);
/** The drums that are made of noise have no name of their own. How long and how bright they are tells them apart. */
export function noiseOf(v: { decay?: number; hcutoff?: number; bandf?: number }): number {
  if (v.bandf) return 39;
  if ((v.hcutoff ?? 0) > 5000) return (v.decay ?? 0) > 0.12 ? 46 : 42;
  return (v.decay ?? 0.1) < 0.06 ? 42 : 38;
}
export const drumNames: Record<number, string> = { 36: "Kick", 37: "Rim", 38: "Snare", 39: "Clap", 42: "Hat", 45: "Tom", 46: "Open hat", 47: "Tom", 49: "Crash", 50: "High tom", 51: "Ride", 54: "Tambourine", 55: "Cymbal", 56: "Cowbell", 61: "Bongo", 63: "Conga", 70: "Shaker", 76: "Woodblock", 81: "Triangle" };
export const DRUM_ROWS = [36, 38, 39, 42, 46];
const letters = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** 60 is C4 here, as in the rest of Phase. */
export const noteName = (n: number) => letters[((Math.round(n) % 12) + 12) % 12] + (Math.floor(Math.round(n) / 12) - 1);
