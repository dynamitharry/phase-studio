// The takes of a project: recording them, playing them again, and handing out
// what can be made of them.
import { ctx } from "../engine";
import type { Hands } from "../panel/hands";
import type { Target } from "../panel/reach";
import { snapshot, type Project, type Scene } from "../projects";
import type { Session } from "../session.svelte";
import { film, filmWays, ways, type Film, type Reel, type Way } from "../shoot";
import { capture, type Capture, type Recorded } from "./capture";
import { plain as still } from "../songs/still.svelte";
import { keep, MOST_TAKES, opened, type KeptTake, type Take } from "./log";
import { replay, type Replay } from "./replay";
import { scribe, type Scribe } from "./scribe";
import { masterWav, plain } from "./stems";
import { Stopped } from "./wav";

const KEY = "phase-takes",
  /** So much sound is kept in the browser, all takes together. The oldest gives way. */
  MOST = 3e9;
type Settings = { apart: boolean; picture: boolean; way: Way | "" };
type Running = { project: Project; start: Scene; when: number; capture: Capture; scribe: Scribe; film?: Film };
export type Made = { url: string; name: string; blob: Blob };
export const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
export type Studio = ReturnType<typeof studio>;
export function studio(o: {
  project: () => Project;
  music: Session;
  targets: () => Map<string, Target>;
  hands: Hands;
  /** The picture that is seen now. */
  picture: () => HTMLCanvasElement | undefined;
  /** Everything a take may need is about to be played. */
  ready: () => void;
  /** No more preview of other sounds. */
  quiet: () => void;
  say: (e: unknown) => void;
}) {
  const { music } = o;
  let running = $state.raw<Running>(),
    waiting = $state(false),
    seconds = $state(0),
    /** The take that is looked at. */
    chosen = $state(""),
    note = $state(""),
    wav = $state.raw<Made>(),
    playing = $state.raw<{ id: string; replay: Replay }>(),
    before = $state.raw<{ project: string; scene: Scene }>(),
    job = $state.raw<{ what: string; u: number }>(),
    lost = $state.raw<string[]>([]),
    able = $state.raw<Way[]>([]),
    settings = $state<Settings>({ apart: true, picture: false, way: "" });
  let sounds = $state.raw(new Map<string, Recorded>()),
    films = $state.raw(new Map<string, Reel & Made>()),
    off = false;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    settings = { apart: raw.apart !== false, picture: !!raw.picture, way: raw.way in ways ? raw.way : "" };
  } catch {}
  function set(change: Partial<Settings>) {
    settings = { ...settings, ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {}
  }
  filmWays().then((w) => (able = w), () => {});
  const stamp = () => new Date().toISOString().replaceAll(":", "-");

  // --- recording --------------------------------------------------------------
  async function begin(picture = settings.picture) {
    if (running || waiting) return;
    const p = o.project();
    waiting = true;
    note = "";
    seconds = 0;
    o.quiet();
    const start = snapshot(still(p), music.activeScene || "Beginning"),
      write = scribe(o.project, music, o.targets);
    try {
      const sound = await capture(() => music.sounding().flatMap((s) => s.tracks), settings.apart, finished, write.seen);
      running = { project: p, start, when: Date.now(), capture: sound, scribe: write };
      if (picture) await shooting();
    } catch (e) {
      if (!running) write.stop();
      o.say(e);
    } finally {
      waiting = false;
    }
  }
  /** The picture joins a take that is under way. */
  async function shooting() {
    const now = running,
      first = o.picture();
    if (!now || now.film) return;
    if (!first) return void (note = "There is no picture to film. The sound is recorded.");
    const start = await now.capture.began,
      reel = await film(first, { tape: now.capture.master, rate: ctx.sampleRate, start }, settings.way || undefined, finished);
    if (running === now) running = { ...now, film: reel };
    else reel.drop();
    if (settings.way && reel.way !== settings.way) note = `${ways[settings.way].name} does not work here, so this is ${ways[reel.way].name}.`;
  }
  const finished = (why: string) => {
    note = why;
    end();
  };
  let ending: Promise<void> | undefined,
    /** A film that is being put together after the take is over. */
    finishing: Film | undefined;
  /** The take is over. The sound is there at once, and a film a moment later. */
  function end(): Promise<void> {
    const now = running;
    if (!now) return ending ?? Promise.resolve();
    running = undefined;
    waiting = true;
    now.scribe.stop();
    finishing = now.film;
    const reel = now.film?.stop((u) => (job = { what: "Finishing the film", u }));
    reel?.catch(() => {});
    return (ending = finish(now, reel).catch(o.say).finally(() => ((waiting = false), (finishing = undefined))));
  }
  async function finish(now: Running, reel?: Promise<Reel>) {
    const p = now.project,
      sound = await now.capture.stop(),
      zero = await now.capture.began,
      id = Math.random().toString(36).slice(2, 11),
      many = 1 + Math.max(0, ...(p.takes ?? []).map((t) => +(t.name.match(/^Take (\d+)$/)?.[1] ?? 0))),
      take: Take = { id, name: "Take " + many, when: now.when, start: now.start, ...now.scribe.done(zero, sound.frames / sound.rate) };
    if (!sound.frames) throw Error("Nothing was recorded.");
    const list = [...(p.takes ?? []), keep(take)],
      gone = list.splice(0, Math.max(0, list.length - MOST_TAKES));
    p.takes = list;
    if (gone.length) (note ||= `A project keeps ${MOST_TAKES} takes. ${gone.map((t) => t.name).join(", ")} gave way.`, forget(gone.map((t) => t.id)));
    sounds = new Map([...sounds, [id, sound]]);
    trim(id);
    chosen = id;
    const blob = await masterWav(sound);
    if (wav) URL.revokeObjectURL(wav.url);
    wav = { url: URL.createObjectURL(blob), name: p.name + "-" + stamp() + ".wav", blob };
    if (!reel) return;
    try {
      const made = await reel;
      films = new Map([...films, [id, { ...made, url: URL.createObjectURL(made.blob), name: `${plain(p.name)} - ${take.name}.${made.ending}` }]]);
      if (made.cut) note = made.cut;
    } catch (e) {
      if (!(e instanceof Stopped)) note = `${e instanceof Error ? e.message : e} The sound of the take is here.`;
    } finally {
      job = undefined;
      filmWays().then((w) => (able = w), () => {});
    }
  }
  const weight = (r: Recorded) => [r.master, r.room, ...r.tracks.flatMap((t) => [t.wet, t.dry])].reduce((n, t) => n + (t?.bytes ?? 0), 0);
  function trim(mine: string) {
    let all = [...sounds].reduce((n, [, r]) => n + weight(r), 0);
    for (const [id, r] of sounds) {
      if (all <= MOST || id === mine) break;
      all -= weight(r);
      sounds.delete(id);
      note = "There was no room for the sound of the oldest take. What was played in it is still there.";
    }
    sounds = new Map(sounds);
  }
  function forget(ids: string[]) {
    for (const id of ids) {
      sounds.delete(id);
      const f = films.get(id);
      if (f) URL.revokeObjectURL(f.url);
      films.delete(id);
    }
    sounds = new Map(sounds);
    films = new Map(films);
  }

  // --- playing it again -------------------------------------------------------
  async function again(take: Take, record = false) {
    if (running || waiting) return;
    playing?.replay.stop();
    const p = o.project();
    waiting = true;
    lost = [];
    note = "";
    try {
      music.halt();
      if (before?.project !== p.id) before = { project: p.id, scene: snapshot(p, music.activeScene || "Before") };
      o.ready();
      if (take.start) {
        await music.launch(take.start);
        if (music.dirty || music.error) return;
      }
      // The patch has to have seen the new scene before anything in it is turned.
      await new Promise((r) => setTimeout(r, 60));
      const mine = replay(take, {
        project: o.project, music, targets: o.targets, hands: o.hands,
        over: (ended) => {
          lost = [...mine.lost];
          if (playing?.replay === mine) playing = undefined;
          if (ended) end().then(() => music.halt());
        },
      });
      playing = { id: take.id, replay: mine };
    } finally {
      waiting = false;
    }
    if (record) await begin();
    await playing?.replay.start();
  }
  /** Everything as it was before the first replay. */
  async function back() {
    if (!before || before.project !== o.project().id || running) return;
    const { scene } = before;
    music.halt();
    await music.launch(scene);
    before = undefined;
  }

  // --- the list ---------------------------------------------------------------
  const list = $derived([...(o.project().takes ?? [])].reverse());
  const current = $derived(list.find((t) => t.id === chosen) ?? list[0]);
  const take = $derived(current && opened(current));
  function change(next: Take) {
    const p = o.project();
    p.takes = (p.takes ?? []).map((k) => (k.id === next.id ? keep(next) : k));
  }
  function remove(id: string) {
    const p = o.project();
    if (playing?.id === id) playing.replay.stop();
    p.takes = (p.takes ?? []).filter((k) => k.id !== id);
    forget([id]);
  }
  /** Something that takes a while, with how far it is. Only one at a time. */
  async function work<T>(what: string, f: (step: (u: number) => void, off: () => boolean) => Promise<T>): Promise<T | undefined> {
    if (job) return;
    off = false;
    job = { what, u: 0 };
    try {
      return await f((u) => (job = { what, u }), () => off);
    } catch (e) {
      if (!(e instanceof Stopped)) note = e instanceof Error ? e.message : String(e);
    } finally {
      job = undefined;
    }
  }
  return {
    get running() { return running; },
    /** Beginning or ending. */
    get waiting() { return waiting; },
    get seconds() { return seconds; },
    get filming() { return running?.film; },
    get settings() { return settings; },
    get able() { return able; },
    get wav() { return wav; },
    /** The film that was made last. */
    get film() { return [...films.values()].at(-1); },
    get note() { return note; },
    set note(v) { note = v; },
    get lost() { return lost; },
    get job() { return job; },
    get list(): KeptTake[] { return list; },
    get take(): Take | undefined { return take; },
    get playing() { return playing; },
    get changed() { return before?.project === o.project().id; },
    sound: (id: string) => sounds.get(id),
    reel: (id: string) => films.get(id),
    choose: (id: string) => ((chosen = id), (lost = [])),
    set, begin, end, again, back, change, remove, work, shooting,
    /** REC: one press begins, and the next one ends. */
    press: () => (running ? end() : begin()),
    /** The film button: a take with its picture. */
    shoot: () => (running?.film ? end() : running ? shooting().catch(o.say) : begin(true)),
    /** Nobody wants what is being recorded or made. */
    drop() {
      off = true;
      finishing?.drop();
      const now = running;
      if (!now) return;
      running = undefined;
      now.scribe.stop();
      now.film?.drop();
      now.capture.stop();
    },
    /** Everything stops now. */
    halt() {
      playing?.replay.stop();
      end();
    },
    arrived: (name: string, glide: boolean, at?: number) => running?.scribe.arrived(name, glide, at),
    /** Called for every picture. */
    tick(shown: () => [HTMLCanvasElement | undefined, HTMLCanvasElement | undefined, number]) {
      running?.film?.shoot(...shown());
    },
    pass() {
      if (running) seconds = running.capture.seconds;
    },
    close() {
      playing?.replay.stop();
      if (wav) URL.revokeObjectURL(wav.url);
      for (const f of films.values()) URL.revokeObjectURL(f.url);
    },
  };
}
