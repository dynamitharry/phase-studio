// Puts each track in the room. It takes the sound after the fader of the track,
// so mute, solo and volume work as before, and gives it back to the same whole
// mix. Nothing is touched before somebody has turned the room on.
import { ctx, exit, fader, output, ways } from "../engine";
import { cycleNow } from "../playback.svelte";
import { compile } from "../patch/compile";
import { link } from "../panel/link";
import { EYE } from "../world/engine";
import type { Track } from "../tracks";
import type { Patch } from "../patch/graph";
import { EAR, HIGH, REACH, bent, delayOf, hear, listening, panned, placeOf, type Heard, type Hung, type Room, type Source, type Space, type Spot } from "./room";
import { early, impulse, near } from "./reverb";

const TICK = 25,
  /** Seconds until most of a move is heard. */
  EASE = 0.035;
/** A small device gets fewer sounds in full, and the rest in a simpler way. */
export const small = () => typeof navigator !== "undefined" && (navigator.maxTouchPoints > 1 || (navigator.hardwareConcurrency || 8) <= 4);
export const budget = () => (small() ? 8 : 16);

type Bus = { merger: unknown; sum: GainNode; into: GainNode; taps: { delay: DelayNode; loud: GainNode; pan: StereoPannerNode }[]; tail: GainNode; now?: { node: ConvolverNode; loud: GainNode }; room?: Room; made: number };
type Strip = {
  id: string;
  track: string;
  /** The fader of the track, where mute and solo are. */
  from: GainNode;
  out: GainNode;
  full: boolean;
  /** All of it, but for what comes back from the room. */
  way: GainNode;
  first: BiquadFilterNode;
  delay: DelayNode;
  point: GainNode;
  wide: GainNode;
  send: GainNode;
  dry: GainNode;
  gate: GainNode;
  hrtf?: PannerNode;
  pan?: StereoPannerNode;
  late: number;
  fresh: boolean;
};
export type Shown = { at: Spot; heard: Heard; /** It hangs on something that is gone. */ lost: boolean; /** Placed in the simple way, since there is no room for more. */ simple: boolean };
export type Told = { sources: Map<string, Shown>; listener: { at: Spot; turn: number }; following: boolean; lost: boolean };

const toward = new WeakMap<AudioParam, number>();
/** Move there softly. Asked for the same place again, nothing is done. */
function glide(a: AudioParam, v: number, ease = EASE) {
  if (Math.abs((toward.get(a) ?? NaN) - v) < 1e-5 * Math.max(1, Math.abs(v))) return;
  toward.set(a, v);
  a.setTargetAtTime(v, ctx.currentTime, ease);
}
/** Which source each track is, by the name it has in the mixer. */
const known = new WeakMap<object, { code: string; labels: Record<string, string> }>();
export function sourceIds(patch: Patch | undefined): Record<string, string> {
  if (!patch) return {};
  const k = known.get(patch);
  if (k && k.code === patch.code) return k.labels;
  const labels = Object.fromEntries(Object.entries(compile(JSON.parse(JSON.stringify(patch))).labels).map(([id, name]) => [name, id]));
  known.set(patch, { code: patch.code, labels });
  return labels;
}
export function spatial(o: {
  space: () => Space | undefined;
  /** The tracks that sound, and the patch they come from if there is one. */
  sounding: () => { tracks: Track[]; patch?: Patch }[];
  /** A cycle of playing time as a place in the song. */
  song: (cycle: number) => number;
  /** Something is gone: keep this place, so that it can be found again. */
  keep: (id: string, at: Spot) => void;
}) {
  const strips = new Map<GainNode, Strip>(),
    seen = new Map<string, Spot>(),
    kept = new Set<string>();
  let bus: Bus | undefined,
    timer: ReturnType<typeof setInterval> | undefined,
    was = 0,
    walked: { at: Spot; turn: number } | undefined;
  const told: Told = { sources: new Map(), listener: { at: [0, EAR, 0], turn: 0 }, following: false, lost: false };

  function shared(): Bus {
    const merger = output.output.channelMerger;
    if (bus && bus.merger === merger) return bus;
    const stereo = (gain = 1) => new GainNode(ctx, { gain, channelCount: 2, channelCountMode: "explicit" }),
      sum = stereo(),
      into = stereo(),
      tail = stereo(1),
      back = stereo();
    output.output.connectToDestination(sum, [0, 1]);
    back.connect(sum);
    tail.connect(back);
    ways.room = back;
    const taps = [0, 1, 2, 3].map(() => {
      const delay = new DelayNode(ctx, { maxDelayTime: 0.2, delayTime: 0.02 }),
        loud = stereo(0),
        pan = new StereoPannerNode(ctx);
      into.connect(delay).connect(loud).connect(pan).connect(back);
      return { delay, loud, pan };
    });
    const made: Bus = { merger, sum, into, taps, tail, made: -9 };
    return (bus = made);
  }
  /** A new room comes in while the old one rings out, so that there is no click between them. */
  function furnish(b: Bus, room: Room) {
    if (near(b.room, room) || ctx.currentTime - b.made < 0.4) return;
    const [left, right] = impulse(room, ctx.sampleRate),
      buffer = new AudioBuffer({ length: left.length, numberOfChannels: 2, sampleRate: ctx.sampleRate });
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const node = new ConvolverNode(ctx, { buffer, disableNormalization: true }),
      loud = new GainNode(ctx, { gain: b.now ? 0 : 1 }),
      old = b.now;
    b.into.connect(node).connect(loud).connect(b.tail);
    glide(loud.gain, 1, 0.12);
    if (old) {
      glide(old.loud.gain, 0, 0.12);
      setTimeout(() => (b.into.disconnect(old.node), old.node.disconnect(), old.loud.disconnect()), 900);
    }
    Object.assign(b, { now: { node, loud }, room: { ...room }, made: ctx.currentTime });
  }
  function strip(id: string, track: Track, full: boolean, b: Bus): Strip {
    const from = fader(track.orbit),
      stereo = (gain: number) => new GainNode(ctx, { gain, channelCount: 2, channelCountMode: "explicit" });
    const s: Strip = {
      id,
      track: track.name,
      from,
      out: exit(track.orbit),
      full,
      gate: stereo(0),
      way: stereo(1),
      first: new BiquadFilterNode(ctx, { type: "lowpass", frequency: 20000, Q: -3 }),
      delay: new DelayNode(ctx, { maxDelayTime: 0.3 }),
      point: stereo(0),
      wide: stereo(0),
      send: stereo(0),
      dry: stereo(0),
      late: 0,
      fresh: true,
    };
    from.connect(s.gate);
    s.gate.connect(s.first).connect(s.delay);
    s.gate.connect(s.send).connect(b.into);
    s.way.connect(b.sum);
    s.gate.connect(s.dry).connect(s.way);
    s.delay.connect(s.wide).connect(s.way);
    s.delay.connect(s.point);
    if (full) s.point.connect((s.hrtf = new PannerNode(ctx, { panningModel: "HRTF", distanceModel: "linear", rolloffFactor: 0, positionZ: -1 }))).connect(s.way);
    else s.point.connect((s.pan = new StereoPannerNode(ctx))).connect(s.way);
    // From one way out to the other, without a click and without hearing both.
    glide(s.gate.gain, 1, 0.012);
    s.out.gain.cancelScheduledValues(ctx.currentTime);
    glide(s.out.gain, 0, 0.012);
    ways.strips.set(from, s.way);
    ways.look?.();
    return s;
  }
  function drop(s: Strip, back = true) {
    if (ways.strips.get(s.from) === s.way) ways.strips.delete(s.from);
    glide(s.gate.gain, 0, 0.012);
    if (back) {
      s.out.gain.cancelScheduledValues(ctx.currentTime);
      glide(s.out.gain, 1, 0.012);
    }
    const all = [s.gate, s.first, s.delay, s.point, s.wide, s.send, s.dry, s.hrtf, s.pan, s.way];
    setTimeout(() => all.forEach((n) => n?.disconnect()), 200);
  }
  /** Where a thing in a World is, in metres in this room. */
  const inRoom = (at: ArrayLike<number>, scale: number): Spot => [Math.max(-REACH, Math.min(REACH, at[0] * scale)), Math.max(0, Math.min(HIGH, EAR + at[1] * scale)), Math.max(-REACH, Math.min(REACH, -at[2] * scale))];

  function tick() {
    const space = o.space(),
      now = performance.now(),
      dt = Math.min(0.2, (now - was) / 1000 || TICK / 1000);
    was = now;
    if (!output) return;
    link.things = space?.on ? [...space.sources.flatMap((s) => (s.on ? [{ world: s.on.world, thing: s.on.thing }] : [])), ...(space.listener.follow ? [{ world: space.listener.follow, thing: EYE }] : [])] : [];
    if (!space?.on) {
      for (const s of strips.values()) drop(s);
      strips.clear();
      if (bus && !strips.size) {
        const old = bus;
        bus = undefined;
        ways.room = undefined;
        setTimeout(() => (old.sum.disconnect(), old.into.disconnect(), old.tail.disconnect()), 400);
      }
      told.sources.clear();
      return;
    }
    const b = shared(),
      cycle = o.song(cycleNow()),
      eye = space.listener.follow ? link.pose(space.listener.follow, EYE) : undefined;
    // --- who listens
    if (eye && !space.listener.still) {
      walked = { at: inRoom(eye.at, space.listener.scale), turn: -eye.turn * 360 };
      told.listener = walked;
    } else told.listener = (space.listener.follow && !space.listener.still && walked) || listening(space.listener);
    if (!space.listener.follow) walked = undefined;
    told.following = !!eye && !space.listener.still;
    told.lost = !!space.listener.follow && !eye;
    // --- where everything is
    const heard = new Map<string, Shown>(),
      carried = (id: string) => (on: Hung) => {
        const pose = link.pose(on.world, on.thing);
        if (pose) seen.set(id, inRoom(pose.at, on.scale));
        return seen.get(id);
      };
    for (const s of space.sources) {
      if (!s.on) seen.delete(s.id), kept.delete(s.id);
      const at = placeOf(s, cycle, carried(s.id)),
        lost = !!s.on && !link.pose(s.on.world, s.on.thing);
      if (lost && seen.has(s.id) && !kept.has(s.id)) (kept.add(s.id), o.keep(s.id, at));
      if (!lost) kept.delete(s.id);
      heard.set(s.id, { at, heard: hear(s, at, told.listener, space), lost, simple: false });
    }
    // --- what is played
    const wanted = new Map<GainNode, { id: string; track: Track; full: boolean }>();
    let many = 0;
    for (const { tracks, patch } of o.sounding()) {
      const ids = sourceIds(patch);
      for (const t of tracks) {
        const id = patch ? ids[t.name] : t.name;
        if (!id || !heard.has(id) || space.sources.findIndex((s) => s.id === id) >= 64) continue;
        const full = space.mode !== "speakers" && many < budget();
        many++;
        if (!full && space.mode !== "speakers") heard.get(id)!.simple = true;
        wanted.set(exit(t.orbit), { id, track: t, full });
      }
    }
    for (const [out, s] of strips) {
      const w = wanted.get(out);
      if (w && w.id === s.id && w.full === s.full) continue;
      drop(s, !w);
      strips.delete(out);
    }
    for (const [out, w] of wanted) if (!strips.has(out)) strips.set(out, strip(w.id, w.track, w.full, b));
    // --- the room
    furnish(b, space.room);
    const bypass = space.mode === "bypass",
      amount = bypass ? 0 : space.room.amount;
    early(space.room, told.listener).forEach((e, i) => {
      glide(b.taps[i].delay.delayTime, e.late, 0.25);
      glide(b.taps[i].loud.gain, e.loud);
      glide(b.taps[i].pan.pan, e.pan);
    });
    glide(b.tail.gain, 1);
    // As loud all in all as what it is compared with, so that louder does not pass for better.
    // Only what sounds counts: a track that is mute, or not the one that is solo, says nothing about how loud it is.
    const open = [...strips.values()].filter((s) => s.from.gain.value > 0.001),
      alike = open.length ? Math.sqrt(open.reduce((n, s) => n + heard.get(s.id)!.heard.gain ** 2, 0) / open.length) : 1;
    for (const s of strips.values()) {
      const { heard: h, at } = heard.get(s.id)!,
        side = panned(h),
        ease = s.fresh ? 0.001 : EASE;
      s.fresh = false;
      void at;
      glide(s.first.frequency, Math.min(ctx.sampleRate / 2.1, s.full ? h.dull : side.dull), ease);
      glide(s.point.gain, bypass ? 0 : h.gain * Math.sqrt(h.point), ease);
      glide(s.wide.gain, bypass ? 0 : h.gain * Math.sqrt(1 - h.point), ease);
      glide(s.dry.gain, bypass ? alike : 0, ease);
      glide(s.send.gain, amount * h.gain ** 0.4, ease);
      if (s.hrtf) {
        // Right on top of it every direction is the same, and it is not heard from there anyway.
        glide(s.hrtf.positionX, h.way[0], ease);
        glide(s.hrtf.positionY, h.way[1], ease);
        glide(s.hrtf.positionZ, -h.way[2], ease);
      }
      if (s.pan) glide(s.pan.pan, side.pan, ease);
      const goal = delayOf(h.dist, bypass ? 0 : space.doppler);
      if (s.late || goal) {
        s.late = bent(s.late, goal, dt, space.doppler);
        s.delay.delayTime.linearRampToValueAtTime(s.late, ctx.currentTime + dt);
      }
    }
    told.sources = heard;
  }
  return {
    /** Everything as it is right now. The view is drawn from this. */
    told,
    tick,
    start() {
      timer ??= setInterval(tick, TICK);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      for (const s of strips.values()) drop(s);
      strips.clear();
      link.things = [];
    },
    /** The places of everything that hangs on something, for when the project is put away. */
    places: () => [...seen],
    forget() {
      seen.clear();
      kept.clear();
      walked = undefined;
    },
    count: () => ({ all: strips.size, full: [...strips.values()].filter((s) => s.full).length }),
  };
}
export type Spatial = ReturnType<typeof spatial>;
export type { Source };
