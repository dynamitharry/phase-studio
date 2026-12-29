// The time of the lab. While the song plays, the lab looks at the machine that the song
// plays. When the song is still, the machine runs here by itself, with the trial voices,
// and can be paused, stepped from one event to the next and played again.
import type { Machine, Out, Touch } from "./machine";
import type { Mark, Note } from "./engine";
import { Playing, sounds, type Extra } from "./runtime";
import { Trial } from "./trial";

/** Seconds ahead that notes are given to the trial voices. An edit is heard after this at the latest. */
export const AHEAD = 0.1;
export type Say = { id: string; machine: Machine; extra: Extra; cps: number; /** Where the song is, or below 0. */ song: number; playing: boolean; /** Outputs that something in the patch plays. */ connected: string[] };
export class Bench {
  trial = new Trial();
  /** Runs when the song does not. */
  running = true;
  /** The trial voices are heard. */
  aloud = true;
  /** Outputs that are not heard for now, only in here. */
  quiet = new Set<string>();
  playing: Playing;
  t = 0;
  /** From the song, and not from the clock of the lab. */
  follows = false;
  private said: Say;
  private clock = performance.now() / 1000;
  private sent = 0;
  private timer: ReturnType<typeof setInterval>;
  /** It goes to here and stands still: one event further. */
  private aim: { t: number; from: number; at: number; long: number; notes: Note[] } | undefined;
  constructor(say: Say) {
    this.said = say;
    this.playing = new Playing(say.id, say.machine, say.extra);
    this.timer = setInterval(() => this.tick(), 25);
  }
  /** Called whenever something around it is not what it was. */
  tell(say: Say) {
    const old = this.said;
    this.said = say;
    if (old.machine !== say.machine || JSON.stringify(old.extra.key) !== JSON.stringify(say.extra.key) || JSON.stringify(old.extra.set) !== JSON.stringify(say.extra.set)) {
      const next = new Playing(say.id, say.machine, say.extra), at = Math.max(0, Math.min(this.playing.heard, this.sent));
      if (this.playing.heard > 0) { this.playing.heard = at; next.take(this.playing, at); }
      this.playing.drop();
      this.playing = next;
      this.sent = Math.max(at, this.sent);
    }
    if (old.playing !== say.playing || (say.playing && Math.abs(say.song - old.song) > 0.5)) {
      this.trial.hush();
      this.aim = undefined;
      if (say.playing) this.sent = say.song;
      else {
        // The song has stopped. It stands where the song was, or runs on from the beginning when that is gone.
        this.t = say.song >= 0 ? say.song : 0;
        this.sent = this.t;
        if (say.song < 0) this.over(); else this.running = false;
      }
      this.clock = performance.now() / 1000;
    }
  }
  /** The one to look at: the song's own, when it plays this machine. */
  get shown(): Playing {
    return (this.follows && sounds(this.said.id)) || this.playing;
  }
  private now() { return performance.now() / 1000; }
  /** Where it is now. Asked for every picture, and by the timer. */
  at(): number {
    const now = this.now();
    this.follows = this.said.playing;
    if (this.follows) { this.t = Math.max(0, this.said.song); this.clock = now; return this.t; }
    if (this.aim) {
      const u = Math.min(1, (now - this.aim.at) / this.aim.long);
      this.t = this.aim.from + (this.aim.t - this.aim.from) * u;
      if (u >= 1) {
        const a = this.aim;
        this.aim = undefined;
        this.t = a.t;
        this.sound(a.notes, a.t, now, true);
      }
      this.clock = now;
      return this.t;
    }
    if (this.running) this.t += Math.min(0.5, now - this.clock) * this.said.cps;
    this.clock = now;
    return this.t;
  }
  private sound(notes: Note[], t: number, now: number, together = false) {
    const m = this.said.machine;
    for (const n of notes) {
      const o = m.outs.find((o) => o.id === n.out);
      if (!o || this.quiet.has(o.id) || !this.aloud || (this.follows && this.said.connected.includes(o.id))) continue;
      this.trial.play(o.o.voice, o.id, now + (together ? 0.01 : (n.q - t) / this.said.cps), n.pitch ?? 60, n.force, n.long / this.said.cps, o.o.over === "cut");
    }
  }
  private tick() {
    const t = this.at(), now = this.now();
    if (this.aim || (!this.follows && !this.running)) return;
    const to = t + AHEAD * this.said.cps, p = this.shown;
    if (this.sent < t - 0.25 || this.sent > to + 0.25) this.sent = t;
    if (to <= this.sent) return;
    // Behind the song nobody else tells it what has been heard.
    if (p === this.playing && to > p.heard) p.hear(this.sent, to);
    const list = p.m.outs.flatMap((o: Out) => (o.kind === "level" ? [] : p.notes(o.id, this.sent, to).filter((n) => n.q >= this.sent - 1e-9 && n.q < to - 1e-9)));
    this.sound(list, t, now);
    this.sent = to;
  }
  /** Something happens the next time here. */
  next(from = this.t, most = 8): Mark | undefined {
    const p = this.shown;
    for (let bar = from; bar < from + most; bar += 0.5) {
      if (!p.ready(bar + 0.5)) return;
      const found = p.run(bar).marks.filter((a) => a.rule && a.t > from + 1e-6 && a.t <= bar + 0.5 + 1e-9).sort((a, b) => a.t - b.t)[0];
      if (found) return found;
    }
  }
  /** One event further, and what it plays. */
  step(): Mark | undefined {
    if (this.follows) return;
    this.trial.wake();
    this.running = false;
    this.trial.hush();
    const from = this.aim?.t ?? this.at(), next = this.next(from);
    if (!next) return;
    const t = next.t + 1e-6, p = this.playing, notes = p.m.outs.flatMap((o) => (o.kind === "level" ? [] : p.notes(o.id, next.t - 1e-6, next.t + 1.01).filter((n) => n.r > from + 1e-6 && n.r <= t + 1e-6)));
    this.aim = { t, from, at: this.now(), long: Math.min(0.7, Math.max(0.12, (t - from) / this.said.cps)), notes };
    p.hear(from, Math.max(p.heard, t));
    this.sent = t;
    return next;
  }
  /** Back a little, to hear and see the same thing again. */
  again(bars = 1) {
    if (this.follows) return;
    this.trial.wake();
    this.trial.hush();
    this.aim = undefined;
    this.t = Math.max(0, (this.running ? this.at() : this.t) - bars);
    this.sent = this.t;
    this.clock = this.now();
    this.running = true;
  }
  /** To another place that it has already been in, or could be. */
  seek(t: number) {
    if (this.follows) return;
    this.trial.hush();
    this.aim = undefined;
    this.t = Math.max(0, t);
    this.sent = this.t;
    this.clock = this.now();
  }
  run(on = !this.running) {
    this.trial.wake();
    this.at();
    this.aim = undefined;
    if (on) this.sent = this.t; else this.trial.hush();
    this.running = on;
  }
  /** From the first moment, as it was drawn. */
  over() {
    this.trial.hush();
    this.aim = undefined;
    this.playing.drop();
    this.playing = new Playing(this.said.id, this.said.machine, this.said.extra);
    this.t = this.sent = 0;
    this.clock = this.now();
  }
  /** By hand, while it runs. It is not an edit: starting over takes it back. */
  touch(k: Omit<Touch, "at">): Touch {
    const p = this.shown;
    return p.touch(k, this.follows ? this.t : Math.min(this.t, p.heard < 0 ? 0 : p.heard));
  }
  /** Pause it, or let it go on. Behind the song it is only this machine, and the song goes on. */
  pause() {
    if (!this.follows) return this.run();
    this.shown.hold(undefined, this.t);
    if (this.shown.paused) this.trial.hush();
  }
  panic() {
    this.trial.hush();
    if (!this.follows) this.running = false;
  }
  close() {
    clearInterval(this.timer);
    this.playing.drop();
    this.trial.close();
  }
}
