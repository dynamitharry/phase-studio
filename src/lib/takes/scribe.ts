// Writes down what happens while it is recorded: notes, movements, scenes.
// Whoever moves something, it is the thing itself that is looked at, so a panel,
// a portable, a wheel and a mouse are all the same here.
import { ctx, repl, scheduled } from "../engine";
import { clock } from "../playback.svelte";
import { auditioned } from "../midi.svelte";
import { fingers, type Finger } from "../panel/hands";
import { link, type Rung } from "../panel/link";
import type { Target } from "../panel/reach";
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import type { Track } from "../tracks";
import { position } from "../arrangement";
import { switches, type Reached } from "./reached";
import { simplified, type Fall, type Lane, type Mark, type Note, type Pace, type Point, type Take } from "./log";
import { drumOf, noiseOf } from "./midi";

const TICK = 25,
  NOTES = 40000,
  names = ["c", "d", "e", "f", "g", "a", "b"],
  steps = [0, 2, 4, 5, 7, 9, 11];
/** A pitch as code writes it, as a number. */
function midiOf(v: any): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return;
  if (v.trim() && Number.isFinite(+v)) return +v;
  const m = v.toLowerCase().match(/^([a-g])([#bsf]*)(-?\d)?$/);
  if (!m) return;
  return 12 * (+(m[3] ?? 3) + 1) + steps[names.indexOf(m[1])] + [...m[2]].reduce((n, c) => n + ("#s".includes(c) ? 1 : -1), 0);
}
/** Which key a sound is, and whether it is a drum. */
export function keyOf(v: any): { note: number; drum?: boolean } {
  const s = String(v.bank ? v.bank + "_" + v.s : (v.s ?? "triangle")),
    noise = /^(white|pink|brown|crackle)$/.test(s),
    drum = drumOf(s);
  if (drum) return { note: drum, drum: true };
  const note = midiOf(v.note) ?? (v.freq > 0 ? 69 + 12 * Math.log2(v.freq / 440) : undefined);
  if (noise && note === undefined) return { note: noiseOf(v), drum: true };
  // Without a pitch it plays as it was recorded.
  return { note: Math.max(0, Math.min(127, note ?? 60)) };
}
const forceOf = (v: any) => Math.max(0.01, Math.min(1, (v.gain ?? 0.8) * (v.velocity ?? 1)));

type When = { /** In the time of the audio. */ t: number } | { /** In cycles, exactly. */ c: number };
export type Scribe = ReturnType<typeof scribe>;
export function scribe(project: () => Project, music: Session, targets: () => Map<string, Target>) {
  const notes: (Omit<Note, "b" | "long"> & { at: When; long: number; /** Seconds, and not cycles. */ secs?: boolean })[] = [],
    falls: { t: number; fall: Rung }[] = [],
    marks: (Omit<Mark, "b"> & { at: When })[] = [],
    /** When the speed was another, in cycles and in the time of the audio. */
    paces: { c: number; t: number; cps: number }[] = [],
    lanes = new Map<string, { of: Reached; points: { t: number; v: number }[] }>(),
    was = new Map<string, { v: number; t: number }>(),
    down = new Map<string, number[]>(),
    names: string[] = [],
    /** The track of an orbit. It is kept after a scene has gone, since its notes may still be on their way. */
    byOrbit = new Map<number, string>();
  let play: { c: number; t: number } | undefined,
    move = music.move,
    away = music.away?.name,
    switched: Reached[] = [],
    known: { tracks?: Track[]; patch?: unknown } = {},
    stopped = false;
  const began = {
    t: ctx.currentTime,
    playing: clock.status === "Playing",
    c: clock.cycle,
    song: position(clock.cycle, move),
    past: music.ahead,
    cps: repl.scheduler.cps || 0.5,
    home: music.home,
    loop: move.loop ? { name: move.loop.name, start: move.loop.start, length: move.loop.length } : undefined,
  };
  if (away) marks.push({ at: { t: began.t }, kind: "away", name: away });
  const trackOf = (name: string) => {
    const i = names.indexOf(name);
    return i < 0 ? names.push(name) - 1 : i;
  };
  function orbits(tracks: { orbit: number; name: string }[] = music.sounding().flatMap((s) => s.tracks)) {
    for (const t of tracks) byOrbit.set(t.orbit, t.name);
  }
  /** Whether a track can be heard. What nobody hears was not played. */
  function open(orbit: number): boolean {
    const p = project(),
      t = music.tracks.find((k) => k.orbit === orbit);
    if (!t) return true;
    const m = p.mix[t.id];
    return !!m && !m.mute && m.volume > 0 && (!music.tracks.some((k) => p.mix[k.id]?.solo) || m.solo);
  }
  function hap(h: any, time: number, cps: number, by?: "world") {
    if (notes.length >= NOTES || !h.whole) return;
    try {
      h.ensureObjectValue();
    } catch {
      return;
    }
    const v = h.value,
      orbit = v.orbit ?? 1;
    if (!byOrbit.has(orbit)) orbits();
    if (!open(orbit) || v.s === "~" || v.s === "-" || v.s === "_") return;
    const legato = v.clip ?? v.legato,
      long = Number(h.whole.end.sub(h.whole.begin)) * (legato > 0 ? legato : 1);
    notes.push({ at: by ? { t: time } : { c: Number(h.whole.begin) }, long: v.duration > 0 ? v.duration * cps : long, ...keyOf(v), force: forceOf(v), track: trackOf(byOrbit.get(orbit) ?? "Other"), by: by ?? "code" });
  }
  function press(f: Finger) {
    if (notes.length >= NOTES) return;
    const track = trackOf(f.track ?? "By hand"),
      list = f.values.length ? f.values : [{ note: f.key }],
      seen = new Set<number>(),
      mine: number[] = [];
    for (const v of list) {
      const k = keyOf(v),
        note = f.values.length ? k.note : f.key;
      if (seen.has(note)) continue;
      seen.add(note);
      const first = !mine.length;
      mine.push(notes.length);
      notes.push({ at: { t: f.at }, long: -1, secs: true, note, ...(k.drum ? { drum: true } : {}), force: f.force, track, by: "hand", node: first ? f.node : "", key: f.key, row: f.row });
    }
    down.set(f.id, mine);
  }
  function lift(id: string, t: number) {
    for (const i of down.get(id) ?? []) {
      const n = notes[i];
      n.long = Math.max(0.01, t - (n.at as { t: number }).t);
    }
    down.delete(id);
  }
  function alone(note: number, force: number) {
    notes.push({ at: { t: ctx.currentTime + 0.01 }, long: 0.4, secs: true, note, force, track: trackOf("MIDI"), by: "hand" });
  }
  function fell(fall: Rung, after: number) {
    if (falls.length >= NOTES) return;
    falls.push({ t: ctx.currentTime + after, fall });
    if ("chime" in fall) notes.push({ at: { t: ctx.currentTime + after }, long: 0.25, secs: true, note: Math.round(fall.chime.tone), force: Math.max(0.05, fall.chime.force), track: trackOf("Things that land"), by: "world" });
  }
  const everything = (): Reached[] => {
    const p = project();
    if (known.tracks !== music.tracks || known.patch !== p.patch) {
      known = { tracks: music.tracks, patch: p.patch };
      switched = switches(p, music);
    }
    return [...targets().values(), ...switched];
  };
  /** Where everything stands now counts as where it was. */
  function look(say = false) {
    const t = ctx.currentTime;
    for (const o of everything()) {
      const v = o.get();
      if (v === undefined || !Number.isFinite(v)) continue;
      // The glide has turned it on the way, which is not written, so the line jumps to where it is now.
      const l = say && lanes.get(o.to),
        old = l && l.points.at(-1);
      if (l && old && Math.abs(old.v - v) > 1e-4) l.points.push({ t, v: old.v }, { t, v });
      was.set(o.to, { v, t });
    }
  }
  function tick() {
    const t = ctx.currentTime,
      s = repl.scheduler;
    if (clock.status === "Playing" && s.num_ticks_since_checkpoint > 0) {
      const { cycles, seconds } = s.checkpoint,
        last = paces.at(-1);
      if (!last || last.c !== cycles || last.cps !== s.cps) paces.push({ c: cycles, t: seconds + s.latency, cps: s.cps });
      if (!play && !began.playing) {
        play = { c: cycles, t: seconds + s.latency };
        const { loop } = music.move;
        Object.assign(began, { song: position(0, music.move), past: music.ahead, loop: loop ? { name: loop.name, start: loop.start, length: loop.length } : undefined });
        marks.push({ at: { t: play.t }, kind: "play", name: "Play" });
      }
    }
    if (music.move !== move) {
      const next = music.move;
      // A new scene begins from the beginning, and says so itself.
      if (clock.status === "Playing" && next.at > move.at) {
        const part = next.loop ?? music.parts.find((k) => k.start === next.from) ?? move.loop;
        if (part) marks.push({ at: { c: next.at }, kind: "part", name: part.name, start: next.loop ? next.loop.start : next.from, length: next.loop ? next.loop.length : part.length, loop: !!next.loop });
      }
      move = next;
    }
    if (music.away?.name !== away) {
      away = music.away?.name;
      if (away) marks.push({ at: { t }, kind: "away", name: away });
    }
    const gliding = music.travelling;
    for (const o of everything()) {
      if (o.moved) continue;
      const v = o.get();
      if (v === undefined || !Number.isFinite(v)) continue;
      const old = was.get(o.to);
      if (old && Math.abs(old.v - v) < 1e-4) {
        old.t = t;
        continue;
      }
      was.set(o.to, { v, t });
      // On the way between two scenes only the handle and what a hand holds have moved.
      if (gliding && o.to !== "glide" && o.to !== "master" && !/^(mute|solo)\//.test(o.to)) {
        const key = o.key?.();
        if (!key || !music.holds(key)) continue;
      }
      let l = lanes.get(o.to);
      if (!l) lanes.set(o.to, (l = { of: o, points: [] }));
      const last = l.points.at(-1);
      // It stood still until now.
      if (old && (!last || last.t < old.t - 1e-3)) l.points.push({ t: old.t, v: old.v });
      if (o.step && old) l.points.push({ t, v: old.v });
      l.points.push({ t, v });
    }
  }
  look();
  orbits();
  scheduled.add(hap);
  fingers.down = press;
  fingers.up = lift;
  auditioned.ask = alone;
  link.fell = fell;
  const timer = setInterval(tick, TICK);
  function stop() {
    if (stopped) return;
    tick();
    stopped = true;
    clearInterval(timer);
    for (const id of [...down.keys()]) lift(id, ctx.currentTime);
    scheduled.delete(hap);
    fingers.down = fingers.up = undefined;
    auditioned.ask = undefined;
    link.fell = undefined;
  }
  return {
    /** Tracks that sound, or soon will. */
    seen: orbits,
    /** A scene has come in. What it brought with it is not a movement. */
    arrived(name: string, glide: boolean, at?: number) {
      if (stopped) return;
      orbits();
      marks.push({ at: at === undefined ? { t: ctx.currentTime } : { c: at }, kind: "scene", name, ...(glide ? { glide: true } : {}) });
      move = music.move;
      known = {};
      look(true);
    },
    stop,
    /** All of it, on the timeline of the music. The first sample was at `zero`. */
    done(zero: number, seconds: number): Pick<Take, "tempo" | "tracks" | "notes" | "lanes" | "marks" | "falls" | "from" | "seconds"> {
      stop();
      // Bars are whole numbers. How far into a bar the recording began is left at the beginning.
      const tempo: Pace[] = [];
      let shift = 0;
      if (began.playing) {
        // The bars of the song and those of the clock begin together.
        shift = -Math.floor(cycleAt(zero));
        paces.forEach((p, i) => {
          const last = i === 0 || paces[i + 1]?.t <= zero;
          if (last) tempo.length = 0;
          const s = Math.max(0, p.t - zero);
          tempo.push({ s, b: Math.max(0, p.c + shift + (zero + s - p.t) * p.cps), cps: p.cps });
        });
      } else {
        const free = play ? (play.t - zero) * began.cps : 0,
          k = Math.max(0, Math.ceil(free - 1e-6));
        tempo.push({ s: 0, b: k - Math.max(0, free), cps: began.cps });
        shift = play ? k - play.c : 0;
        for (const p of paces) {
          const s = Math.max(0, p.t - zero);
          if (s <= 0) tempo.length = 0;
          tempo.push({ s, b: Math.max(0, p.c + shift + (zero + s - p.t) * p.cps), cps: p.cps });
        }
      }
      if (!tempo.length) tempo.push({ s: 0, b: 0, cps: began.cps });
      // The clock was set anew and goes on as before.
      for (let i = tempo.length - 1; i > 0; i--) {
        const [p, q] = [tempo[i - 1], tempo[i]];
        if (p.cps === q.cps && Math.abs(p.b + (q.s - p.s) * p.cps - q.b) < 1e-3) tempo.splice(i, 1);
      }
      const out = { tempo, seconds },
        inBars = (t: number) => {
          const s = t - zero;
          let p = tempo[0];
          for (const k of tempo) if (k.s <= s) p = k;
          return p.b + (s - p.s) * p.cps;
        },
        place = (w: When) => ("c" in w ? w.c + shift : inBars(w.t)),
        first = inBars(zero),
        end = inBars(zero + seconds);
      function cycleAt(t: number) {
        let p = paces[0] ?? { c: began.c, t: began.t, cps: began.cps };
        for (const k of paces) if (k.t <= t) p = k;
        return p.c + (t - p.t) * p.cps;
      }
      const list: Note[] = [];
      for (const { at, long, secs, ...n } of notes) {
        const b = place(at);
        // Notes are asked for a little ahead, so the last ones were never heard.
        if (b < first - 1e-3 || b >= end) continue;
        const wide = secs && "t" in at ? inBars(at.t + Math.max(0.01, long)) - b : long;
        const { node, ...rest } = n;
        // More keys that came of the same press are there to be read, and only the first is pressed again.
        list.push({ ...rest, ...(node === undefined ? {} : { node }), b, long: Math.min(wide, end - b) });
      }
      const keep = (t: number) => Math.max(first, Math.min(end, inBars(t)));
      return {
        ...out,
        tracks: [...names],
        notes: list.sort((a, b) => a.b - b.b),
        lanes: [...lanes.values()].map(({ of, points }): Lane => {
          const line = points.map((p): Point => [keep(p.t), p.v]);
          return { to: of.to, name: of.name, of: of.of, ...(of.step ? { step: true, points: line.filter((p, i) => i === 0 || p[1] !== line[i - 1][1]) } : { points: simplified(line) }) };
        }),
        marks: marks.map(({ at, ...m }): Mark => ({ ...m, b: Math.max(m.kind === "away" ? 0 : first, place(at)) })).filter((m) => m.b < end).sort((a, b) => a.b - b.b),
        falls: falls.map(({ t, fall }): Fall => ({ b: keep(t), ...fall })),
        from: { song: began.song, past: began.past + (began.playing ? -shift : 0), ...(began.loop ? { loop: began.loop } : {}), playing: began.playing, home: began.home },
      };
    },
  };
}
