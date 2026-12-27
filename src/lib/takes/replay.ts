// Plays a take again: the same music from the same place, with the same
// movements at the same time. What the music does by itself it does again, and
// only what somebody did to it comes from the take.
import { ctx, repl } from "../engine";
import { clock, cycleNow } from "../playback.svelte";
import { audition } from "../midi.svelte";
import { link, type Rung } from "../panel/link";
import type { Hands } from "../panel/hands";
import type { Target } from "../panel/reach";
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import { endOf, valueAt, type Mark, type Take } from "./log";
import { switches } from "./reached";

const TICK = 10,
  /** Seconds ahead that a note is given a timer of its own. */
  AHEAD = 0.05;
export type Replay = ReturnType<typeof replay>;
export function replay(take: Take, o: { project: () => Project; music: Session; targets: () => Map<string, Target>; hands: Hands; /** It is over. True when the take came to its end, and was not stopped. */ over: (ended: boolean) => void }) {
  const { music, hands } = o,
    end = endOf(take),
    playAt = take.from.playing ? 0 : take.marks.find((m) => m.kind === "play")?.b,
    marks = take.marks.filter((m) => m.kind !== "play" && !(m.kind === "scene" && m.glide)),
    notes = take.notes.filter((n) => n.by === "hand" && (n.node || n.node === undefined)),
    lost = new Set<string>(),
    timers = new Set<ReturnType<typeof setTimeout>>(),
    last = new Map<string, number>();
  let mark = 0,
    note = 0,
    fall = 0,
    pace = 0,
    turn = 0,
    timer: ReturnType<typeof setInterval> | undefined,
    freeFrom = 0,
    starting = false,
    began = false,
    done = false,
    was: Map<string, Target> | undefined,
    switched: Target[] = [];
  const cpsAt = () => repl.scheduler.cps || take.tempo[0].cps;
  /** Where it is, in bars of the take. */
  function now(): number {
    if (began) return cycleNow() + playAt!;
    const b = (ctx.currentTime - freeFrom) * take.tempo[0].cps;
    // It waits at the bar line until the music has got going.
    return playAt === undefined ? b : Math.min(b, playAt);
  }
  const later = (f: () => void, seconds: number) => {
    const t = setTimeout(() => (timers.delete(t), !done && f()), Math.max(0, seconds * 1000));
    timers.add(t);
  };
  function bring(m: Mark) {
    if (m.kind === "away") return void music.choose(m.name);
    if (m.kind === "part") {
      const part = music.parts.find((k) => k.start === m.start && k.length === m.length);
      if (part) music.navigate(part, !!m.loop !== !!music.move.loop);
      else if (m.start !== undefined && m.length && music.long()) music.travelTo(m.start, m.loop ? { name: m.name, start: m.start, length: m.length } : null, m.name);
      else lost.add("the part " + m.name);
      return;
    }
    const scene = o.project().scenes.find((s) => s.name === m.name) ?? (take.start?.name === m.name ? take.start : undefined);
    if (scene) music.launch(scene);
    else lost.add("the scene " + m.name);
  }
  /** One control, to where it was at this place. */
  function set(to: string, name: string, v: number) {
    if (Math.abs((last.get(to) ?? NaN) - v) < 5e-4) return;
    if (to === "glide") {
      last.set(to, v);
      return music.nudge(swapped ? 1 - v : v);
    }
    const t = was!.get(to) ?? switched.find((k) => k.to === to);
    if (!t) return void lost.add(name);
    last.set(to, v);
    if (to.startsWith("node/") && !t.key?.()) {
      const [, id, key] = to.split("/");
      if (!link.turn(id, key, v)) lost.add(name);
    } else t.set(v);
  }
  /** The two ends of the glide lie the other way round than they did then. Every arrival turns both. */
  const swapped = music.home !== take.from.home;
  function step() {
    if (done || clock.status === "Paused") return;
    if (began && clock.status === "Stopped") return stop();
    const b = now(),
      cps = cpsAt();
    if (!began && playAt !== undefined && b >= playAt && !starting) {
      starting = true;
      music.toggle().then(() => (began = clock.status === "Playing") || stop(), () => stop());
    }
    // Scenes and jumps come in with the next bar, so they are asked for a little before it.
    while (mark < marks.length) {
      const m = marks[mark],
        early = m.kind === "away" || !began ? 0 : 0.7;
      if (b < m.b - early || music.waiting || music.busy) break;
      mark++;
      bring(m);
    }
    if (began)
      while (take.tempo[pace + 1] && take.tempo[pace + 1].b <= b + 0.02) {
        const { cps: next } = take.tempo[++pace];
        if (Math.abs(next - repl.scheduler.cps) > 1e-6) music.tempo(+(next * 240).toFixed(4));
      }
    while (note < notes.length && notes[note].b <= b + AHEAD * cps) {
      const n = notes[note++],
        id = "take/" + turn++,
        wait = (n.b - b) / cps;
      if (n.b < b - 0.25) continue;
      if (n.node === undefined) later(() => audition(n.note, n.force), wait);
      else {
        later(() => hands.press(id, n.node!, n.key ?? n.note, n.force, n.row ?? 0), wait);
        later(() => hands.lift(id), wait + n.long / cps);
      }
    }
    while (fall < take.falls.length && take.falls[fall].b <= b + AHEAD * cps) {
      const { b: at, ...f } = take.falls[fall++];
      if (at >= b - 0.25) later(() => link.ring(f as Rung) || lost.add("node" in f ? "something that landed" : "a chime"), (at - b) / cps);
    }
    const targets = o.targets();
    if (targets !== was) {
      was = targets;
      switched = switches(o.project(), music);
    }
    for (const l of take.lanes) if (l.points.length && b >= l.points[0][0]) set(l.to, l.name + (l.of ? " of " + l.of : ""), valueAt(l, b));
    if (b >= end) stop(true);
  }
  function stop(ended = false) {
    if (done) return;
    done = true;
    clearInterval(timer);
    for (const t of timers) clearTimeout(t);
    for (let i = 0; i < turn; i++) hands.lift("take/" + i);
    link.led = false;
    o.over(ended);
  }
  return {
    /** Everything has to be as it was before this. */
    async start() {
      await ctx.resume();
      const { from } = take;
      if (from.playing || playAt !== undefined) music.seek(Math.floor(from.song), from.loop && music.parts.length ? (music.parts.find((k) => k.start === from.loop!.start && k.length === from.loop!.length) ?? (music.long() ? from.loop : null)) : (music.long() && from.loop) || null, from.past);
      const away = marks.find((m) => m.kind === "away");
      if (away) music.choose(away.name);
      music.tempo(+(take.tempo[0].cps * 240).toFixed(4));
      // What lands comes from the take, and not once more by itself.
      link.led = take.falls.length > 0;
      freeFrom = ctx.currentTime;
      timer = setInterval(step, TICK);
      step();
    },
    stop: () => stop(),
    get at() { return now(); },
    get done() { return done; },
    /** What the take turned that is not here any more. */
    lost,
  };
}
