// Fingers on instruments. Every pad and key that is held has a note of its own,
// which goes through the instrument and its effects to the channel it has in the
// mixer. Whatever happens to the finger, the note can be let go.
import { getSampleBuffer, soundMap, superdough } from "@strudel/web";
import { ctx, repl, tuned } from "../engine";
import { effects } from "../performance";
import { turned, type Project } from "../projects";
import type { Track } from "../tracks";
import { handed, playable, type Handed } from "../patch/hand";
import { find, type Patch } from "../patch/graph";
import { compile } from "../patch/compile";
import { run } from "../patch/live";
import { ORBIT, byHand, fade, type Handle } from "../patch/sound/preview";
import { clock } from "../playback.svelte";

const LONGEST = 60,
  /** More fingers than anybody has. The oldest note gives way. */
  MOST = 24;
type Held = { id: string; node: string; note: number; gone: boolean; handles: Handle[]; at: number };
export function hands(project: () => Project, tracks: () => Track[]) {
  const held = new Map<string, Held>(),
    /** Let go, and still fading. */
    fading = new Set<Handle>();
  let known = new Map<string, { made?: Handed; pattern: Promise<any> }>(),
    from: Patch | undefined,
    labels: Record<string, string> = {},
    turn = 0;
  const last = new Map<string, { note: number; at: number }>();
  const soft = (force: number) => Math.max(0.1, Math.round(force * 10) / 10);
  /** The plain patch, as it is now and with its knobs where they stand. What was worked out for an older one is forgotten. */
  function fresh(): Patch | undefined {
    const { patch: p, code: written, controls } = project();
    if (!p) return;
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
    checked = 0;
  /** Asked for at every touch, so the patch is only read again when time has passed. */
  function patch() {
    const now = performance.now();
    if (from && now - checked < 200) return from;
    checked = now;
    return fresh();
  }
  function sound(node: string, force: number, row: number) {
    const p = patch();
    if (!p) return;
    const key = [node, soft(force), row].join("/");
    let k = known.get(key);
    if (!k) {
      const made = handed(p, node, soft(force), row);
      // Only Patch knows what a macro is while it plays, and a panel does without it.
      if (made) made.code = made.code.replace(/phaseMacro\('([^']+)'\)/g, (_, id) => String(Number(find(p, id)?.values.value ?? 0)));
      known.set(key, (k = { made, pattern: made ? run(made.code).catch(() => undefined) : Promise.resolve(undefined) }));
    }
    return k;
  }
  /** Fetch the recordings an instrument needs before anybody plays it. */
  async function warm(node: string, notes: number[], row = 0) {
    const pattern = await sound(node, 0.8, row)?.pattern;
    if (!pattern?.queryArc) return;
    for (const h of pattern.queryArc(0, 1))
      for (const note of notes) {
        const v = { ...h.value, ...(h.value?.note === undefined ? {} : { note: Number(h.value.note) + note - 48 }) },
          bank = (soundMap as any).get()[v.s]?.data?.samples;
        if (bank) await Promise.resolve((getSampleBuffer as any)({ ...v, n: v.n ?? 0 }, bank)).catch(() => {});
      }
  }
  function close(h: Held, quick = 0) {
    h.gone = true;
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
  /** Press. It sounds until `lift` is called with the same name. */
  async function press(id: string, node: string, note: number, force = 0.8, row = 0) {
    lift(id);
    const mine = turn,
      p = patch(),
      n = p && find(p, node);
    // A paused piece stands still, and the clock it stands on is the same one.
    if (!n || clock.status === "Paused") return;
    if (ctx.state !== "running") await ctx.resume().catch(() => {});
    if (mine !== turn) return;
    const play = n.type === "tone" ? n.values.voice.play : { mono: false, glide: 0, voices: 0 },
      others = [...held.values()].filter((h) => h.node === node),
      h: Held = { id, node, note, gone: false, handles: [], at: performance.now() };
    if (play.mono) for (const o of others) (close(o, 0.03), held.delete(o.id));
    else for (const o of others.slice(0, Math.max(0, others.length + 1 - (play.voices || MOST)))) (close(o, 0.03), held.delete(o.id));
    held.set(id, h);
    const was = last.get(node),
      slide = play.mono && play.glide && was && ctx.currentTime - was.at < 4 ? was.note - note : 0;
    last.set(node, { note, at: ctx.currentTime });
    const s = sound(node, force, row);
    await tuned();
    const pattern = await s?.pattern;
    if (!pattern?.queryArc || mine !== turn || h.gone) return;
    const track = tracks().find((t) => t.name === labels[s!.made!.channel ?? ""]),
      orbit = track?.orbit ?? ORBIT,
      cps = repl?.scheduler?.cps || 0.5,
      now = ctx.currentTime + 0.008;
    await Promise.all(
      pattern
        .queryArc(0, 1)
        .filter((e: any) => e.whole && e.hasOnset())
        .map(async (e: any) => {
          e.ensureObjectValue();
          const { duckorbit, duckdepth, duckattack, duckonset, ...value } = e.value,
            v = {
              ...value,
              ...(track ? effects(project(), track.id) : {}),
              ...(value.note === undefined ? { velocity: value.velocity ?? force } : { note: Number(value.note) + note - 48 }),
              orbit,
              s: byHand(value.s),
              phaseCatch: h.handles,
              ...(slide ? { penv: slide, pattack: 0.001, pdecay: play.glide, psustain: 0 } : {}),
            },
            c = repl?.scheduler?.now?.() ?? 0;
          await (superdough as any)(v, now + +e.whole.begin / cps, LONGEST, cps, c > 0 ? c : now * cps).catch(() => {});
        }),
    );
    // It was let go before it had begun. A quick tap is still heard.
    if (h.gone || mine !== turn) close(h, mine === turn ? 0.12 : 0.02);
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
