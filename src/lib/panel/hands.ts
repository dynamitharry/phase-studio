// Fingers on instruments. Every pad and key that is held has a note of its own,
// which goes through the instrument and its effects to the channel it has in the
// mixer. Whatever happens to the finger, the note can be let go.
import { getSampleBuffer, soundMap, superdough } from "@strudel/web";
import { atOnce, ctx, inTune, repl, tuned } from "../engine";
import { effects } from "../performance";
import { turned, type Project } from "../projects";
import type { Track } from "../tracks";
import { handed, playable, type Handed } from "../patch/hand";
import { find, type Patch } from "../patch/graph";
import { compile } from "../patch/compile";
import { run } from "../patch/live";
import { BRIEF, ORBIT, byHand, fade, onTime, type Handle } from "../patch/sound/preview";
import { clock } from "../playback.svelte";

/** A note by hand, when it begins to sound and when it is let go. A recording listens to this. */
export type Finger = { id: string; node: string; key: number; row: number; force: number; track?: string; /** What the instrument made of it. */ values: any[]; at: number };
export const fingers = { down: undefined as ((f: Finger) => void) | undefined, up: undefined as ((id: string, at: number) => void) | undefined };
let many = 0;

const LONGEST = 60,
  /** More fingers than anybody has. The oldest note gives way. */
  MOST = 24;
type Held = { id: string; node: string; note: number; gone: boolean; handles: Handle[]; at: number };
export function hands(project: () => Project, tracks: () => Track[]) {
  const mine_ = ++many + ":",
    held = new Map<string, Held>(),
    /** Let go, and still fading. */
    fading = new Set<Handle>();
  type Known = { made?: Handed; pattern?: any; ready: Promise<unknown> };
  let known = new Map<string, Known>(),
    from: Patch | undefined,
    labels: Record<string, string> = {},
    turn = 0;
  const last = new Map<string, { note: number; at: number }>();
  const soft = (force: number) => Math.max(0.1, Math.min(1, Math.round(force * 10) / 10));
  /** The plain patch, as it is now and with its knobs where they stand. What was worked out for an older one is forgotten. */
  function fresh(): Patch | undefined {
    checked = performance.now();
    const { patch: p, code: written, controls } = project();
    seen = p;
    if (!p) return void ((from = undefined), (stamp = ""));
    const code = JSON.stringify([p.nodes.map((n) => [n.id, n.off, n.values]), p.cables, p.key, p.channels, p.played, written, controls?.values]);
    if (code !== stamp) {
      stamp = code;
      from = controls ? turned(p, written, controls) : (JSON.parse(JSON.stringify(p)) as Patch);
      labels = compile(from).labels;
      // Nothing is left open here: a note is as the knobs were when it began.
      from.played = undefined;
      known = new Map();
    }
    return from;
  }
  let stamp = "",
    checked = 0,
    seen: Patch | undefined;
  /** Asked for at every touch, so the patch is only read again when time has passed, or
   *  when it is another one. A key pressed right after a new instrument is chosen belongs
   *  to the new one. */
  const patch = () => (from && project().patch === seen && performance.now() - checked < 200 ? from : fresh());
  function sound(node: string, force: number, row: number): Known | undefined {
    const p = patch();
    if (!p) return;
    const key = [node, soft(force), row].join("/");
    let k = known.get(key);
    if (!k) {
      const made = handed(p, node, soft(force), row);
      // Only Patch knows what a macro is while it plays, and a panel does without it.
      if (made) made.code = made.code.replace(/phaseMacro\('([^']+)'\)/g, (_, id) => String(Number(find(p, id)?.values.value ?? 0)));
      const mine: Known = { made, ready: Promise.resolve() };
      if (made)
        mine.ready = run(made.code)
          .then((pattern) => void (pattern?.queryArc && (mine.pattern = pattern)))
          .catch(() => {});
      known.set(key, (k = mine));
    }
    return k;
  }

  // --- ready before the finger ------------------------------------------------
  /** Recordings that are here. The others are waited for. */
  const here = new Set<string>();
  const nameOf = (v: any) => [v.s, v.bank, v.n ?? 0, v.note].join("/");
  const bankOf = (v: any) => (soundMap as any).get()[v.bank ? `${v.bank}_${v.s}` : v.s]?.data?.samples;
  function fetched(v: any): Promise<unknown> | undefined {
    const bank = bankOf(v),
      name = nameOf(v);
    if (!bank || here.has(name)) return;
    return Promise.resolve((getSampleBuffer as any)({ ...v, n: v.n ?? 0 }, bank)).then(() => here.add(name), () => {});
  }
  const struck = (pattern: any): any[] =>
    pattern.queryArc(0, 1).filter((e: any) => {
      if (!e.whole || !e.hasOnset()) return false;
      e.ensureObjectValue();
      return true;
    });
  const at = (v: any, note: number) => (v.note === undefined ? {} : { note: Number(v.note) + note - 48 });
  type Kept = { node: string; notes: number[]; rows: number[] };
  /** What somebody has in front of them, and may touch at any moment. */
  const kept = new Set<Kept>();
  let looking: ReturnType<typeof setInterval> | undefined,
    todo: (() => unknown)[] = [],
    working: ReturnType<typeof setTimeout> | undefined;
  /** A little at a time, so that nothing else has to wait for it. */
  function work() {
    working = undefined;
    const next = todo.shift();
    if (!next) return;
    try {
      next();
    } catch {
      // A patch with something wrong in it says so where it is made.
    }
    if (todo.length) working = setTimeout(work, 12);
  }
  function prepare() {
    todo = [];
    const list = [...kept];
    // How hard most keys are struck comes first.
    for (const force of [0.8, 0.9, 0.7, 1, 0.6, 0.5, 0.4])
      for (const k of list)
        for (const row of k.rows)
          todo.push(async () => {
            const s = sound(k.node, force, row);
            await s?.ready;
            if (force !== 0.8 || !s?.pattern || !kept.has(k)) return;
            for (const e of struck(s.pattern)) {
              byHand(e.value.s);
              for (const note of k.notes) fetched({ ...e.value, ...at(e.value, note) });
            }
          });
    working ??= setTimeout(work, 0);
  }
  /** Keep an instrument ready for as long as it can be seen. What comes back ends it. */
  function warm(node: string, notes: number[], rows: number[] = [0]): () => void {
    const mine = { node, notes, rows };
    kept.add(mine);
    // Sound may only begin after a touch, and there has been one. A pause is left alone.
    if (ctx.state === "suspended" && clock.status !== "Paused" && (navigator as any).userActivation?.hasBeenActive) ctx.resume().catch(() => {});
    if (patch()) prepare();
    looking ??= setInterval(() => {
      const was = stamp;
      if (fresh() && stamp !== was) prepare();
    }, 150);
    return () => {
      kept.delete(mine);
      if (kept.size) return;
      clearInterval(looking);
      looking = undefined;
      todo = [];
    };
  }
  function close(h: Held, quick = 0) {
    h.gone = true;
    fingers.up?.(mine_ + h.id, ctx.currentTime);
    const n = from && find(from, h.node);
    // A recording is damped and not cut.
    const rest = n?.type === "sampler" ? Math.min(2.5, 0.15 + 0.12 * (n.values.ring ?? 1)) : 0.01;
    for (const one of h.handles) {
      const long = quick || Math.max(rest, Math.min(8, one.release));
      fade(one, long);
      fading.add(one);
      setTimeout(() => fading.delete(one), long * 1000 + 50);
    }
    h.handles = [];
  }
  /** Another note takes its place. If it has not begun yet it never does. */
  function replaced(o: Held) {
    o.at = -Infinity;
    close(o, 0.03);
    held.delete(o.id);
  }
  /** Something had to be waited for. A key that is still down sounds, a quick tap too, and an old one does not. */
  const late = (h: Held) => h.gone && performance.now() - h.at > 250;
  /** Press. It sounds until `lift` is called with the same name. */
  async function press(id: string, node: string, note: number, force = 0.8, row = 0) {
    lift(id);
    const mine = turn,
      p = patch(),
      n = p && find(p, node);
    // A paused piece stands still, and the clock it stands on is the same one.
    if (!n || clock.status === "Paused") return;
    const play = n.type === "tone" ? n.values.voice.play : { mono: false, glide: 0, voices: 0 },
      others = [...held.values()].filter((h) => h.node === node),
      h: Held = { id, node, note, gone: false, handles: [], at: performance.now() };
    if (play.mono) for (const o of others) replaced(o);
    else for (const o of others.slice(0, Math.max(0, others.length + 1 - (play.voices || MOST)))) replaced(o);
    // It is held from now on, whatever has to be waited for. Otherwise a finger that
    // goes up while the sound wakes has nothing to let go, and the note stays.
    held.set(id, h);
    if (ctx.state !== "running") {
      await ctx.resume().catch(() => {});
      // However long the sound took to wake, the tap that woke it is heard. The first sound has
      // more to get ready than others, so on a slow device it is given more time as well.
      if (h.at !== -Infinity) h.at = performance.now() + 6000;
    }
    if (mine !== turn) return;
    const was = last.get(node),
      slide = play.mono && play.glide && was && ctx.currentTime - was.at < 4 ? was.note - note : 0;
    last.set(node, { note, at: ctx.currentTime });
    const s = sound(node, force, row);
    // Only the very first note has anything to wait for.
    if (!inTune) await tuned();
    if (!s?.pattern) await s?.ready;
    if (!s?.pattern || mine !== turn || late(h)) return;
    const track = tracks().find((t) => t.name === labels[s.made!.channel ?? ""]),
      orbit = track?.orbit ?? ORBIT,
      cps = repl?.scheduler?.cps || 0.5;
    const notes = struck(s.pattern);
    fingers.down?.({ id: mine_ + id, node, key: note, row, force, track: track?.name, values: notes.map((e) => ({ ...e.value, ...at(e.value, note) })), at: ctx.currentTime });
    await Promise.all(
      notes.map(async (e: any) => {
        const { duckorbit, duckdepth, duckattack, duckonset, ...value } = e.value,
          plain = {
            ...value,
            ...(track ? effects(project(), track.id) : {}),
            ...(value.note === undefined ? { velocity: value.velocity ?? force } : at(value, note)),
            orbit,
            phaseCatch: h.handles,
            ...(slide ? { penv: slide, pattack: 0.001, pdecay: play.glide, psustain: 0 } : {}),
          },
          coming = fetched(plain);
        if (coming) {
          await coming;
          if (mine !== turn || late(h)) return;
        }
        const now = atOnce(),
          c = repl?.scheduler?.now?.() ?? 0;
        await (superdough as any)({ ...plain, s: byHand(value.s) }, now + +e.whole.begin / cps, LONGEST, cps, c > 0 ? c : now * cps).catch(() => {});
      }),
    );
    // It was let go before it had begun. A quick tap is still heard.
    if (h.gone && mine === turn) await onTime();
    if (h.gone || mine !== turn) close(h, mine === turn ? BRIEF : 0.02);
  }
  function lift(id: string) {
    const h = held.get(id);
    if (!h) return;
    held.delete(id);
    close(h);
  }
  /** Everything by hand is silent now. */
  function panic() {
    turn++;
    for (const h of held.values()) close(h, 0.012);
    for (const one of fading) fade(one, 0.012);
    held.clear();
    last.clear();
  }
  return { press, lift, panic, warm, patch, playable: () => (patch() ? playable(from!) : []), held: () => [...held.values()].map(({ id, node, note }) => ({ id, node, note })) };
}
export type Hands = ReturnType<typeof hands>;
