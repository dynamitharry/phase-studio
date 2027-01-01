<script lang="ts">
  // The inside of a World. The picture is the workspace: everything in it can be
  // taken hold of, and the camera of the finished picture stays where it was put.
  import { askSure } from "../../question.svelte";
  import { onMount, untrack } from "svelte";
  import { ArrowDown, ArrowLeft, ArrowUp, Camera, Clapperboard, Video, CopyPlus, Eye, EyeOff, FolderOpen, Grid3x3, LayoutGrid, Lightbulb, Move3d, Music, Pause, Play, Plus, Redo2, Rotate3d, RotateCcw, ScanEye, Trash2, Undo2, X, Zap } from "lucide-svelte";
  import { yours } from "$lib/weave";
  import type { Bench } from "$lib/world/engine";
  import { inverse, moved, type Eye as View, type Vec } from "$lib/world/maths";
  import Num from "../lab/Num.svelte";
  import { added, again, AIR, catches, chains, fieldsOf, modded, modFields, modOf, mods, MOST_MODS, unmodded, type Mod, bound, CAMERA, changed, circles, families, find, fresh, finished, isShape, lives, kindOf, kinds, loose, MOST_KNOBS, MOST_LETTERS, qualities, triggers, trouble, twice, valuesOf, without, withoutParam, type Field, type Thing, type World } from "./world";
  import { along, grips, guides, handled, middle, spots, spun, touched, turnable, turnedBy, type Grip } from "./hand";
  import Director from "./Director.svelte";
  import { directed, fieldOf, laneOf, partOf, put as direct, recorded, thinned, withLane, within } from "./director";
  import { materials } from "./materials";
  import { starts } from "./starts";

  let {
    id, world, values, driven, struckBy, fed, models, status, frozen, sections, resting, undoable, redoable,
    set, turn, begin: began, end: ended, undo, redo, close, freeze, restart, strike, sends, sentTo, chooseModel, dropModel,
  }: {
    id: string;
    world: World;
    values: Record<string, any>;
    driven: Record<string, string>;
    struckBy: Record<string, string>;
    fed: string[];
    models: string[];
    status: string;
    frozen: boolean;
    /** The form of the song. Director has rows for each. */
    sections: { name: string; length: number }[];
    resting: boolean;
    undoable: boolean;
    redoable: boolean;
    set: (w: World) => void;
    turn: (more: Record<string, number>) => void;
    begin: () => void;
    end: () => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    freeze: () => void;
    restart: () => void;
    strike: (port: string) => void;
    /** Let the landings of a thing play in Patch, and which modules they reach already. */
    sends: (thing: string) => void;
    sentTo: (thing: string) => string[];
    chooseModel: (done: (name: string) => void) => void;
    dropModel: (name: string) => void;
  } = $props();

  let picked = $state(""),
    adding = $state(false),
    gallery = $state(false),
    lines = $state(true),
    /** The handles of the chosen thing turn it, instead of moving it. */
    turns = $state(false),
    through = $state(false),
    over = $state(""),
    opened = $state(""),
    notice = $state("");
  const thing = $derived(find(world, picked)),
    now = $derived(thing && standing(thing));
  // Someone who opens it looks from a little to the side of the camera, and can walk away from there.
  const lensOf = (v: Record<string, any>): View => ({ orbit: v.orbit, tilt: v.tilt, far: v.far, aim: v.aim, lens: v.lens, flat: v.sees === "without perspective" });
  let eye = $state.raw<View>(untrack(() => lensOf(valuesOf(world.things.find((t) => t.type === CAMERA)!, values))));
  let noticed: ReturnType<typeof setTimeout> | undefined;
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 3600);
  }
  const once = (w: World) => (begin(), set(w), end());

  // --- values ------------------------------------------------------------------------
  // --- Director ----------------------------------------------------------------------
  let director = $state(false),
    recording = $state(false),
    /** Where in the song it is, or the moment that is looked at while the music is still. */
    head = $state.raw({ index: 0, at: 0 }),
    needle = $state<HTMLElement>();
  const playing = $derived(status === "Playing"),
    cues = $derived(director || status !== "Stopped" ? directed(world, head.index, head.at) : undefined);
  /** A value as it stands at this moment, also when Director has put it there. */
  function standing(t: Thing) {
    return valuesOf(t, cues ? { ...values, ...cues.knobs } : values, cues?.values[t.id]);
  }
  /** Rows that this movement of the hand has written in, and where it began. */
  const written = new Map<string, { index: number; thing: string; key: string; from: number; at: number; v: any }>();
  let holding = false;
  function begin() {
    written.clear();
    holding = true;
    began();
  }
  function end() {
    let next = world;
    for (const r of written.values()) {
      const l = laneOf(next, r.index, r.thing, r.key),
        f = fieldOf(find(next, r.thing), r.key);
      if (l && f) next = withLane(next, r.index, r.thing, r.key, thinned(f, l.keys, r.from, r.at));
    }
    if (written.size && next !== world) set(next);
    written.clear();
    holding = false;
    ended();
  }
  /** What Director takes care of. The rest is written in the world as always. */
  function led(t: Thing, more: Record<string, any>): Record<string, any> {
    if (!director || world.director?.off) return more;
    const rest: Record<string, any> = {},
      now = playing ? (bench.where ?? head) : head,
      index = Math.min(now.index, sections.length - 1),
      at = +within(partOf(world, index), now.at).toFixed(4);
    let next = world;
    for (const [key, x] of Object.entries(more)) {
      const f = fieldOf(t, key),
        has = laneOf(world, index, t.id, key);
      if (!f || !(has || recording)) {
        rest[key] = x;
        continue;
      }
      const fit = (v: number) => +Math.max(f.min!, Math.min(f.max!, v)).toFixed(3),
        v = f.type === "num" ? fit(x) : f.type === "vec" ? x.map(fit) : x;
      if (JSON.stringify(v) === JSON.stringify(standing(t)[key])) continue;
      if (!playing) next = direct(next, index, t.id, key, at, v);
      else if (!recording) tell("Director moves this. Press Record to move it yourself while it plays.");
      else {
        const id = index + t.id + key,
          was = written.get(id),
          on = was && was.at <= at ? was : undefined;
        next = recorded(next, index, t.id, key, at, v, on);
        written.set(id, { index, thing: t.id, key, from: on?.from ?? at, at, v });
      }
    }
    if (next !== world) set(next);
    return rest;
  }
  /** A mark for a value, at the time where it is now. */
  function mark(t: Thing, f: Field) {
    const index = Math.min(head.index, sections.length - 1),
      at = Math.round(within(partOf(world, index), head.at) * 16) / 16,
      next = direct(world, index, t.id, f.key, at, standing(t)[f.key]);
    if (next === world) return tell("There is no more room for rows in this section.");
    once(next);
  }

  /** Write values of a thing. What follows a knob turns the knob. */
  function put(t: Thing, some: Record<string, any>) {
    const more = led(t, some);
    const own: Record<string, any> = {},
      knobs: Record<string, number> = {};
    for (const [key, v] of Object.entries(more))
      if (Array.isArray(v)) {
        own[key] = [...(own[key] ?? t.values[key])];
        v.forEach((x, i) => {
          const f = fieldsOf(t).find((a) => a.key === key)!,
            y = +Math.max(f.min!, Math.min(f.max!, x)).toFixed(3),
            k = t.bound[key + "." + i];
          if (k) knobs[k] = y;
          else own[key][i] = y;
        });
      } else if (t.bound[key]) knobs[t.bound[key]] = v;
      else own[key] = v;
    if (Object.keys(own).length) set(changed(world, t.id, own));
    for (const [k, v] of Object.entries(knobs)) {
      const p = world.params.find((a) => a.key === k)!;
      knobs[k] = Math.max(p.min, Math.min(p.max, v));
    }
    if (Object.keys(knobs).length) turn(knobs);
  }
  function expose(t: Thing, key: string) {
    if (t.bound[key]) return once(loose(world, t.id, key, values));
    const next = bound(world, t.id, key);
    if (!next) return tell(`A world has room for ${MOST_KNOBS} knobs.`);
    once(next);
  }
  function add(type: string) {
    adding = false;
    const why = trouble(world, type);
    if (why) return tell(why);
    const t = fresh(type);
    // It lands in the middle of the view, and not on top of the last one.
    // A shot begins where you look from, so finding a place and adding it is all there is to it.
    if (type === "shot") Object.assign(t.values, { orbit: round(eye.orbit), tilt: eye.tilt, far: eye.far, aim: [...eye.aim], lens: eye.lens });
    if (handled(t) && type !== "light") t.values.at = eye.aim.map((v, i) => +(v + (world.things.some((o) => o.type === type) && !i ? 0.6 : 0)).toFixed(2));
    if (type === "passage") tell("It is all around you. Look through the camera to see it as in the finished picture.");
    once(added(world, t));
    picked = t.id;
  }
  function remove() {
    if (!thing || kindOf[thing.type].one) return;
    const port = "hit_" + thing.id;
    if (struckBy[port]) tell(`The cable from ${struckBy[port]} went with it. Undo brings both back.`);
    once(without(world, thing.id));
    picked = "";
  }
  function again_() {
    const next = thing && twice(world, thing.id);
    if (!next) return thing && tell(trouble(world, thing.type) || "There is only one of this.");
    once(next.world);
    picked = next.id;
  }
  async function choose(name: string, make: () => World) {
    if (world.things.length > 3 && !(await askSure(`Begin from ${name}?`, "It takes the place of the world you have, and cables to sockets it does not have go too. Undo brings everything back.", "Begin", false))) return;
    // Its knobs stand as it was made, also those that have the same names as before.
    const next = make();
    begin();
    set(next);
    turn(Object.fromEntries(next.params.map((p) => [p.key, p.value])));
    end();
    gallery = false;
    picked = "";
    eye = lensOf(next.things.find((t) => t.type === CAMERA)!.values);
    restart();
  }

  // --- the picture ---------------------------------------------------------------------
  let large = $state<HTMLCanvasElement>(),
    sheet = $state<HTMLCanvasElement>(),
    room = $state({ w: 800, h: 450 });
  const bench: Bench = { id: untrack(() => id), places: new Map() };
  let report = $state.raw<Bench["report"]>();
  const filming = $derived(report?.shot ?? CAMERA);
  /** The camera that films at this moment: the camera itself, or the shot a cut has gone to. */
  const cam = $derived((through && filming !== CAMERA && find(world, filming)) || world.things.find((t) => t.type === CAMERA)!);
  const struck = new Map<string, number>(),
    counts: Record<string, number> = {};
  onMount(() => {
    const el = large!;
    const watch = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio);
      room = { w: el.clientWidth, h: el.clientHeight };
      for (const c of [el, sheet!]) [c.width, c.height] = [Math.max(2, Math.round(room.w * d)), Math.max(2, Math.round(room.h * d))];
    });
    watch.observe(el);
    let frame = 0,
      last = 0,
      headed = 0;
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (resting) return void (yours.stage = undefined);
      bench.view = el;
      bench.directs = director;
      bench.upto = upto && thing ? { id: thing.id, mod: upto } : undefined;
      bench.peek = director && !playing ? head : undefined;
      // The needle goes with every picture, and the numbers beside it a little calmer.
      const there = playing ? bench.where : undefined;
      if (there && t - headed > (holding ? 60 : 160)) (headed = t), (head = { ...there });
      if (needle) needle.style.left = Math.min(1, (there ?? head).at / (sections[Math.min((there ?? head).index, sections.length - 1)]?.length ?? 1)) * 100 + "%";
      bench.eye = lab && thing ? bench_ : through ? undefined : eye;
      bench.alone = lab && thing ? { id: thing.id, lamp } : undefined;
      yours.stage = bench;
      const c = sheet!.getContext("2d")!,
        d = sheet!.width / room.w;
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, room.w, room.h);
      for (const [port, n] of Object.entries(bench.report?.struck ?? {})) {
        if (n > (counts[port] ?? 0)) struck.set(port.slice(4), t);
        counts[port] = n;
      }
      if (bench.shot && lines && !lab) guides({ c, w: room.w, h: room.h, world, params: values, places: bench.places, shot: bench.shot, picked, over, hit: struck, now: t, eye: through, turning: turns });
      if (t - last > 200 && bench.report) (last = t), (report = { ...bench.report, struck: { ...bench.report.struck } });
    };
    frame = requestAnimationFrame(loop);
    window.addEventListener("keydown", keys);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      clearTimeout(noticed);
      window.removeEventListener("keydown", keys);
      yours.stage = undefined;
    };
  });
  // --- Material Lab ----------------------------------------------------------------------
  /** One thing by itself, under a lamp that follows the hand. Nothing of this view is saved. */
  let lab = $state(false),
    lamp = $state.raw<Vec>([1.4, 1.8, 2]),
    bench_ = $state.raw<View>({ orbit: 20, tilt: 12, far: 3, aim: [0, 0, 0], lens: 36 }),
    turning = $state(false);
  $effect(() => {
    if (lab && !(thing && finished(thing))) lab = false;
  });
  function study() {
    if (lab || !thing) return void (lab = false);
    const at = middle(bench.places.get(thing.id)!),
      wide = Math.max(0.3, now!.size ? now!.size * Math.max(1, ...(now!.stretch ?? [])) * (thing.type === "words" ? 3 : 1) : Math.max(now!.wide, now!.high) / 2);
    bench_ = { orbit: round(eye.orbit), tilt: 12, far: Math.min(30, wide * 4.6), aim: at, lens: 36 };
    lamp = [wide * 1.6, wide * 2, wide * 2.4];
    (lab = true), (adding = gallery = false), (turning = false);
  }
  /** Carry the lamp around the thing: over it when the hand is in the middle, and beside it at the edges. */
  function shine(p: { x: number; y: number }) {
    const s = bench.shot;
    if (!s) return;
    const k = Math.min(room.w, room.h) / 2,
      x = (p.x - room.w / 2) / k,
      y = (room.h / 2 - p.y) / k,
      far = bench_.far * 0.75,
      z = Math.max(-0.7, 1 - Math.hypot(x, y) * 0.95);
    lamp = [0, 1, 2].map((i) => (s.right[i] * x + s.up[i] * y - s.ahead[i] * z) * far) as Vec;
  }

  /** Turn, move or zoom the view: the one for editing, or the real camera when looking through it. */
  function look(more: Partial<View>) {
    if (lab) return void (bench_ = { ...bench_, ...more });
    if (!through) return void (eye = { ...eye, ...more });
    const { flat: _, ...rest } = more;
    put(cam, rest);
  }
  const looking = () => (lab ? bench_ : through ? lensOf(standing(cam)) : eye);
  const round = (a: number) => +((((a + 180) % 360) + 360) % 360 - 180).toFixed(1);
  const zoomed = (e: View, k: number) => ({ far: +Math.max(0.3, Math.min(30, e.far * k)).toFixed(3) });
  function slid(e: View, x: number, y: number): Partial<View> {
    const s = bench.shot;
    if (!s) return {};
    const k = e.far / ((s.proj[5] * room.h) / 2);
    return { aim: e.aim.map((v, i) => +Math.max(-10, Math.min(10, v - s.right[i] * x * k + s.up[i] * y * k)).toFixed(3)) as Vec };
  }

  // --- hands ---------------------------------------------------------------------------
  const touches = new Map<number, { x: number; y: number }>();
  let pinched = false,
    apart = 0,
    drag: ((e: PointerEvent) => void) | undefined,
    done: (() => void) | undefined,
    tapped = { at: 0, id: "" };
  const local = (e: { clientX: number; clientY: number }) => {
    const b = large!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const reach = (e: PointerEvent) => (e.pointerType === "touch" ? 30 : 15);
  function under(e: PointerEvent): { grip?: Grip; id?: string } {
    const s = bench.shot,
      { x, y } = local(e);
    if (!s || !lines || lab) return {};
    const m = thing && !thing.off && bench.places.get(thing.id),
      grip = m && grips(thing!, now!, m, s, room.w, room.h, turns).map((g) => ({ g, d: Math.hypot(g.x - x, g.y - y) })).filter((g) => g.d < reach(e)).sort((a, b) => a.d - b.d)[0]?.g;
    if (grip) return { grip };
    return { id: touched(spots(world, values, bench.places, s, room.w, room.h), world, x, y, reach(e)) };
  }
  function carry(t: Thing, e: PointerEvent, grip?: Grip) {
    const s = bench.shot!,
      m = bench.places.get(t.id)!,
      from = local(e),
      at = middle(m),
      v = standing(t),
      up = v.group && bench.places.get(v.group),
      back = up ? inverse(up) : undefined,
      far = Math.max(0.1, (at[0] - s.eye[0]) * s.ahead[0] + (at[1] - s.eye[1]) * s.ahead[1] + (at[2] - s.eye[2]) * s.ahead[2]),
      k = (v0: number) => v0 / ((s.proj[5] * room.h) / 2) * (cam && (through ? standing(cam).sees : eye.flat ? "without perspective" : "") === "without perspective" ? looking().far : far),
      flat = (p: { x: number; y: number }) => [(p.x / room.w) * 2 - 1, 1 - (p.y / room.h) * 2] as const,
      zero = grip && grip.kind !== "size" && !grip.turns ? along(s, at, grip.way, ...flat(from)) : 0;
    const by = (d: Vec) => {
      const own = back ? moved(back, d, 0) : d;
      put(find(world, t.id)!, { at: v.at.map((x: number, i: number) => x + own[i]) });
    };
    let moving = false;
    drag = (q) => {
      const p = local(q);
      if (!moving && Math.hypot(p.x - from.x, p.y - from.y) < 4) return;
      if (!moving) (moving = true), begin(), (done = end);
      if (grip?.kind === "size") {
        const c = spots(world, values, bench.places, s, room.w, room.h).find((o) => o.id === t.id)!,
          key = t.type === "pull" || t.type === "vortex" || t.type === "burst" ? "reach" : t.type === "skin" ? "wide" : "size",
          f = kindOf[t.type].fields.find((a) => a.key === key);
        if (!f) return;
        const grown = Math.max(0.05, Math.hypot(p.x - c.x, p.y - c.y) / Math.max(8, Math.hypot(from.x - c.x, from.y - c.y))),
          fit = (x: number, a: Field) => +Math.max(a.min!, Math.min(a.max!, x)).toFixed(3);
        put(find(world, t.id)!, { [key]: fit(v[key] * grown, f), ...(key === "wide" ? { high: fit(v.high * grown, f) } : {}) });
      } else if (grip?.turns) {
        const c = spots(world, values, bench.places, s, room.w, room.h).find((o) => o.id === t.id)!,
          a = spun(s, grip.way, c, from, p);
        put(find(world, t.id)!, { turn: turnedBy(v.turn, back ? moved(back, grip.way, 0) : grip.way, q.shiftKey ? Math.round(a / 15) * 15 : a) });
      } else if (grip) by(grip.way.map((x) => x * (along(s, at, grip.way, ...flat(p)) - zero)) as Vec);
      else by([0, 1, 2].map((i) => s.right[i] * k(p.x - from.x) - s.up[i] * k(p.y - from.y)) as Vec);
    };
  }
  function down(e: PointerEvent) {
    if (e.button === 2) e.preventDefault();
    large!.parentElement!.focus({ preventScroll: true });
    adding = false;
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, local(e));
      apart = 0;
      if (touches.size > 1) {
        // Two fingers belong to the view. Whatever one finger held is let go.
        if (!pinched) (done?.(), (done = drag = undefined), through && begin());
        pinched = true;
        return;
      }
      pinched = false;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (lab && !turning && !e.button && !e.shiftKey && !e.altKey) {
      shine(local(e));
      drag = (q) => shine(local(q));
      return;
    }
    const from = local(e),
      hit = e.button || e.altKey ? {} : under(e);
    if (hit.grip) return carry(thing!, e, hit.grip);
    const t = hit.id ? find(world, hit.id) : undefined;
    // The first press chooses. What is chosen, or small, follows the finger at once.
    if (t) {
      const twice_ = tapped.id === t.id && e.timeStamp - tapped.at < 380;
      tapped = { at: e.timeStamp, id: t.id };
      if (twice_) look({ aim: middle(bench.places.get(t.id)!).map((v) => +Math.max(-10, Math.min(10, v)).toFixed(2)) as Vec });
      picked = t.id;
      return carry(t, e);
    }
    const start = looking(),
      slides = e.button || e.shiftKey || e.altKey;
    let moving = false;
    drag = (q) => {
      const p = local(q),
        [x, y] = [p.x - from.x, p.y - from.y];
      if (!moving && Math.hypot(x, y) < 3) return;
      if (!moving && through) (begin(), (done = end));
      moving = true;
      look(slides ? slid(start, x, y) : { orbit: round(start.orbit - x * 0.4), tilt: +Math.max(-89, Math.min(89, start.tilt + y * 0.3)).toFixed(1) });
    };
    done = () => !moving && !lab && (picked = "");
  }
  function moves(e: PointerEvent) {
    if (touches.has(e.pointerId)) {
      const old = [...touches.values()];
      touches.set(e.pointerId, local(e));
      if (touches.size === 2) {
        const [a, b] = [...touches.values()],
          [c, d] = old,
          wide = Math.hypot(a.x - b.x, a.y - b.y),
          v = looking(),
          next = { ...v, ...slid(v, (a.x + b.x - c.x - d.x) / 2, (a.y + b.y - c.y - d.y) / 2) };
        look({ aim: next.aim, ...(apart ? zoomed(v, apart / wide) : {}) });
        apart = wide;
      }
      // A finger that is left after a pinch does nothing, until all have been lifted.
      if (pinched) return;
    }
    if (drag) drag(e);
    else if (e.pointerType === "mouse") over = under(e).id ?? "";
  }
  function lift(e: PointerEvent) {
    touches.delete(e.pointerId);
    apart = 0;
    if (pinched) {
      if (!touches.size) (pinched = false), through && end();
      return;
    }
    done?.();
    done = drag = undefined;
  }
  let wheeling: ReturnType<typeof setTimeout> | undefined;
  function wheel(e: WheelEvent) {
    e.preventDefault();
    if (through && !wheeling) begin();
    clearTimeout(wheeling);
    wheeling = setTimeout(() => ((wheeling = undefined), through && end()), 300);
    const v = looking();
    if (e.shiftKey) look(slid(v, -e.deltaX, -e.deltaY));
    else look(zoomed(v, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0025))));
  }
  function keys(e: KeyboardEvent) {
    if (resting) return;
    const at = e.target as HTMLElement;
    if (at.closest?.("input, textarea, select")) return;
    const mod = e.metaKey || e.ctrlKey,
      key = e.key.toLowerCase(),
      act = () => (e.preventDefault(), e.stopPropagation());
    if (mod && key === "z") (act(), e.shiftKey ? redo() : undo());
    else if (mod && key === "d") (act(), again_());
    else if (mod || e.altKey) return;
    else if (key === "a") (act(), (adding = !adding));
    else if (key === "r") (act(), restart());
    else if (key === "e") (act(), (turns = !turns));
    else if (key === "c") (act(), view());
    else if (key === "m" && thing && finished(thing)) (act(), study());
    else if (key === "t") (act(), (director = !director));
    else if (key === "g") (act(), (lines = !lines));
    else if (e.key === "Delete" || e.key === "Backspace") (act(), remove());
    else if (e.key === "Escape") (act(), adding || gallery ? (adding = gallery = false) : lab ? (lab = false) : picked ? (picked = "") : close());
  }
  function view() {
    through = !through;
    if (!through) eye = lensOf(standing(cam));
  }
  // --- the chain -----------------------------------------------------------------------
  /** The chain is only shown up to this step, here and now. */
  let upto = $state("");
  $effect(() => {
    if (upto && !thing?.chain?.some((m) => m.id === upto)) upto = "";
  });
  const relinked = (t: Thing, chain: Mod[]): World => ({ ...world, things: world.things.map((o) => (o.id === t.id ? { ...o, chain } : o)) });
  function shift(t: Thing, i: number, by: number) {
    const next = [...t.chain!];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    once(relinked(t, next));
  }
  /** What stands under which heading, for the chosen thing. */
  const parts = $derived.by(() => {
    if (!thing || !now) return [];
    const list: { name: string; fields: Field[] }[] = [];
    for (const f of kindOf[thing.type].fields) {
      if (f.when && !f.when(now)) continue;
      const name = f.part ?? "";
      if (list.at(-1)?.name !== name) list.push({ name, fields: [] });
      list.at(-1)!.fields.push(f);
    }
    return list;
  });
  const rises = (t: Thing, v: Record<string, any>) => report?.quality !== 0 && (["skin", "jelly"].includes(t.type) || (["sphere", "box", "torus", "plane"].includes(t.type) && v.copies <= 6));
  /** What a material looks like, more or less, on a button. */
  const swatch = (v: Record<string, any>) => (v.oil > 0.5 ? "conic-gradient(from 40deg, #3b2a6b, #1f7a8c, #b8860b, #a23b72, #3b2a6b)" : v.holo ? "conic-gradient(from 90deg, #ff9ecb, #ffe08a, #9effc9, #8ec5ff, #c79bff, #ff9ecb)" : `radial-gradient(circle at 32% 28%, ${v.material === "matte" ? "#ffffff55" : "#fff"}, ${v.colour} 42%, ${v.rimc ?? "#000000"} 130%)`);
  const fit = (f: Field) => world.things.filter((t) => t !== thing && (f.key === "group" ? t.type === "group" && !circles(world, thing!.id, t.id) : isShape(t)));
  const needs = $derived(thing && Object.values(thing.values).includes("picture") && !fed.includes("in") ? "picture" : thing && Object.values(thing.values).includes("second picture") && !fed.includes("b") ? "second picture" : "");
  const says = $derived(report?.note || (status === "Paused" ? "The music is paused, so the world holds still." : frozen ? "The world is held still." : ""));
</script>

{#snippet row(t: Thing, f: Field)}
  {const now = $derived(standing(t))}
              <div class={["field", f.type]} title={f.says}>
                <span>{f.label}</span>
                {#if director && fieldOf(t, f.key)}<button class={["time", { on: laneOf(world, head.index, t.id, f.key) }]} title={`Put ${f.label} on the timeline, at the time where it is now`} aria-label={`Put ${t.name} ${f.label} on the timeline`} onclick={() => mark(t, f)}>＋ time</button>{/if}
                {#if f.type === "num"}{@render number(t, f, f.key, f.label, now[f.key])}
                {:else if f.type === "vec"}<div class="three">{#each [0, 1, 2] as i}{@render number(t, f, f.key + "." + i, f.label + " " + "xyz"[i], now[f.key][i])}{/each}</div>
                {:else if f.type === "text"}<input class="words" aria-label={f.label} maxlength={MOST_LETTERS} value={t.values[f.key]} onfocus={begin} onblur={(e) => { if (!e.currentTarget.value.trim()) e.currentTarget.value = t.values[f.key]; end(); }} oninput={(e) => e.currentTarget.value.trim() && set(changed(world, t.id, { [f.key]: e.currentTarget.value }))} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                {:else if f.type === "col"}<input type="color" aria-label={f.label} value={now[f.key]} onfocus={begin} onblur={end} oninput={(e) => put(t, { [f.key]: e.currentTarget.value })} />
                {:else if f.type === "pick"}<select aria-label={f.label} value={t.values[f.key]} onchange={(e) => once(changed(world, t.id, { [f.key]: e.currentTarget.value }))}>{#each f.options! as o}<option>{o}</option>{/each}</select>
                {:else if f.type === "thing"}<select aria-label={f.label} value={t.values[f.key]} onchange={(e) => once(changed(world, t.id, { [f.key]: e.currentTarget.value }))}><option value="">{f.key === "group" ? "nothing" : fit(f).length ? "choose a shape" : "no shapes yet"}</option>{#each fit(f) as o}<option value={o.id}>{o.name}</option>{/each}</select>
                {:else}
                  <select aria-label={f.label} value={t.values[f.key]} onchange={(e) => once(changed(world, t.id, { [f.key]: e.currentTarget.value }))}>
                    <option value="" disabled>{models.length ? "choose a model" : "no models yet"}</option>
                    {#if t.values[f.key] && !models.includes(t.values[f.key])}<option value={t.values[f.key]}>{t.values[f.key]} (missing)</option>{/if}
                    {#each models as m}<option>{m}</option>{/each}
                  </select>
                  <button class="file" title="Choose a .glb file. It stays in this browser" onclick={() => chooseModel((name) => once(changed(world, t.id, { [f.key]: name })))}><FolderOpen />File</button>
                  {#if models.includes(t.values[f.key])}<button class="file" title="Remove this model from the browser" aria-label="Remove the model" onclick={() => dropModel(t.values[f.key])}><Trash2 /></button>{/if}
                {/if}
              </div>
{/snippet}
{#snippet number(t: Thing, f: Field, key: string, label: string, value: number)}
  <span class="cell">
    {#if key.includes(".")}<i class="axis">{"xyz"[+key.split(".")[1]]}</i>{/if}
    <Num {label} {value} min={f.min!} max={f.max!} step={f.step ?? 0.01} {begin} {end} change={(v) => put(t, key.includes(".") ? { [f.key]: now![f.key].map((x: number, i: number) => (i === +key.split(".")[1] ? v : x)) } : { [key]: v })} show={(v) => +v.toFixed(3) + (f.unit ?? "")} />
    <button class={["expose", { on: t.bound[key] }]} title={t.bound[key] ? `Follows ${world.params.find((p) => p.key === t.bound[key])?.label}. Press to let go` : "Bring it out as a knob on the module"} aria-label={(t.bound[key] ? "Let go of " : "Expose ") + label} aria-pressed={!!t.bound[key]} onclick={() => expose(t, key)}>◆</button>
  </span>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="lab inside" aria-label="World" ondblclick={(e) => e.stopPropagation()} data-begun={report?.begun ?? 0} data-landed={report?.landed ?? 0} data-alive={report?.alive ?? 0} data-shot={filming} data-struck={JSON.stringify(report?.struck ?? {})}>
  <header>
    <button class="back" title="Back to the patch" onclick={close}><ArrowLeft />Patch</button>
    <input class="title" aria-label="Name of the world" maxlength="40" value={world.name} onfocus={begin} onblur={end} oninput={(e) => set({ ...world, name: e.currentTarget.value || "World" })} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    <button aria-expanded={adding} onclick={() => (adding = !adding)}><Plus />Add</button>
    <button title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    <span class="grow"></span>
    <button title="Everything back to where it began (R)" onclick={restart}><RotateCcw />Restart</button>
    <button title={frozen ? "Let time pass again" : "Hold everything still"} aria-pressed={frozen} onclick={freeze}>{#if frozen}<Play />Go on{:else}<Pause />Hold{/if}</button>
    <button title="Lines that show places, reach and direction. They are never in the finished picture (G)" aria-label="Guides" aria-pressed={lines} onclick={() => (lines = !lines)}><Grid3x3 /><span class="word">Guides</span></button>
    <button title="Look through the camera of the finished picture, and move it by dragging (C)" aria-pressed={through} onclick={view}><Camera />Camera</button>
    <button title="What happens in the world, and when (T)" aria-pressed={director} onclick={() => (director = !director)}><Clapperboard />Director</button>
    <button title="Ready-made worlds to take apart" aria-expanded={gallery} onclick={() => (gallery = !gallery)}><LayoutGrid />Worlds</button>
  </header>
  <div class="body">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class={["scene", { through, lamp: lab && !turning }]} role="application" aria-label="The world. Drag to look around, drag a thing to move it" tabindex="0" onpointerdown={down} onpointermove={moves} onpointerup={lift} onpointercancel={lift} onwheel={wheel} oncontextmenu={(e) => e.preventDefault()}>
      <canvas bind:this={large} data-large></canvas>
      <canvas class="over" bind:this={sheet}></canvas>
      {#if lab && thing}
        <span class="tag">{thing.name} in Material Lab</span>
        <div class="tools">
          <button aria-pressed={!turning} onclick={() => (turning = false)}><Lightbulb />Move the lamp</button>
          <button aria-pressed={turning} onclick={() => (turning = true)}><Rotate3d />Look around</button>
          <button onclick={() => (lab = false)}><X />Back to the world</button>
        </div>
      {:else if through}<span class="tag">{cam.name}</span>{/if}
      {#if !lab && lines && thing && !thing.off && turnable(thing)}
        <div class="tools hold" role="group" aria-label="What the handles do" onpointerdown={(e) => e.stopPropagation()}>
          <button aria-pressed={!turns} title="The handles move it (E)" onclick={() => (turns = false)}><Move3d />Move</button>
          <button aria-pressed={turns} title="The handles turn it. With Shift, in steps of 15 degrees (E)" onclick={() => (turns = true)}><Rotate3d />Turn</button>
        </div>
      {/if}
      {#if says || notice}<p class="says" role="status">{notice || says}</p>{/if}
    </div>
    {#if adding}
      <div class="picker" role="dialog" aria-label="Add to the world">
        {#each families as f}
          <h4>{f}</h4>
          {#each kinds.filter((k) => k.family === f && !k.one) as k}
            <button style:--hue={k.hue} title={k.blurb} onclick={() => add(k.type)}><i></i><b>{k.title}</b><small>{k.blurb}</small></button>
          {/each}
        {/each}
      </div>
    {/if}
    {#if gallery}
      <div class="picker worlds" role="dialog" aria-label="Worlds">
        <div class="top"><h3>Begin from a world</h3><button title="Close" onclick={() => (gallery = false)}><X /></button></div>
        {#each starts as s}<button onclick={() => choose(s.name, s.make)}><b>{s.name}</b><small>{s.blurb}</small></button>{/each}
      </div>
    {/if}
    <aside>
      <div class="things" role="listbox" aria-label="Things in the world">
        {#each world.things as t (t.id)}
          <div class={["thing", { on: t.id === picked, off: t.off }]} style:--hue={kindOf[t.type].hue}>
            <button role="option" aria-selected={t.id === picked} onclick={() => (picked = picked === t.id ? "" : t.id)} onpointerenter={() => (over = t.id)} onpointerleave={() => (over = "")}><i></i>{t.name}{#if report && world.things.some((o) => o.type === "shot") && t.id === filming}<Video class="films" aria-label="films now" />{/if}</button>
            {#if kindOf[t.type].strikes}<button class="zap" title={"Strike " + t.name + " once"} aria-label={"Strike " + t.name} onclick={() => strike("hit_" + t.id)}><Zap /></button>{/if}
            {#if !kindOf[t.type].one}<button class="eye" title={t.off ? "Bring it back" : "Leave it out"} aria-label={(t.off ? "Show " : "Hide ") + t.name} onclick={() => once({ ...world, things: world.things.map((o) => (o.id === t.id ? { ...o, off: !o.off || undefined } : o)) })}>{#if t.off}<EyeOff />{:else}<Eye />{/if}</button>{/if}
          </div>
        {/each}
      </div>
      <div class="side">
        {#if thing && now}
          {const t = $derived(thing)}
          <div class="top">
            <input class="who" aria-label="Name of the thing" maxlength="32" value={t.name} onfocus={begin} onblur={end} oninput={(e) => set({ ...world, things: world.things.map((o) => (o.id === t.id ? { ...o, name: e.currentTarget.value || kindOf[t.type].title } : o)) })} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            {#if !kindOf[t.type].one}
              <button title="Duplicate (⌘D)" aria-label="Duplicate" onclick={again_}><CopyPlus /></button>
              <button title="Remove (⌫)" aria-label="Remove" onclick={remove}><Trash2 /></button>
            {/if}
          </div>
          <p class="blurb">{kindOf[t.type].blurb}</p>
          {#if kindOf[t.type].strikes}
            <p class="blurb struck">{#if struckBy["hit_" + t.id]}Struck by <b>{struckBy["hit_" + t.id]}</b>, {report?.struck["hit_" + t.id] ?? 0} times so far.{:else}Nothing strikes it yet. In Patch, drag a drum to <b>⚡ {t.name.toLowerCase()}</b> on the left edge of the World module.{/if}</p>
          {/if}
          {#if needs}<p class="blurb"><b>Nothing is connected to {needs} in Patch,</b> so there is nothing to show yet.</p>{/if}
          {#each parts as part}
            {#if part.name}<h4>{part.name}</h4>{/if}
            {#if part.name === "Material" && finished(t)}
              {#if lab}
                <div class="swatches" role="group" aria-label="Materials to begin from">
                  {#each materials as m}<button title={m.blurb} onclick={() => (begin(), put(t, m.values), end())}><i style:background={swatch(m.values)}></i>{m.name}</button>{/each}
                </div>
              {:else}<button class="wide first" title="The shape by itself, under a lamp that you move (M)" onclick={study}><Lightbulb />Open in Material Lab</button>{/if}
            {/if}
            {#if part.name === "Relief" && now.relief !== "smooth"}<p class="blurb">{rises(t, now) ? "The surface itself rises and falls, and its shadow with it." : "Here only the light changes, not the outline. The surface itself moves on balls, blocks, rings, planes and membranes with at most six copies, in medium or high quality."} Bodies still bump into the smooth shape.</p>{/if}
            {#each part.fields as f (f.key)}{@render row(t, f)}{/each}
          {/each}
          {#if chains(t)}
            <h4>Chain</h4>
            {#if !t.chain}<p class="blurb">Send the copies through steps, one after another: scatter them, let each one hear the music, make thousands of them.</p>
            {:else if now.moves !== "stands still"}<p class="blurb">These are bodies. The chain changes how they look, and they still bump into each other as they were.</p>{/if}
            {#each t.chain ?? [] as m, i (m.id)}
              <div class={["step", { off: m.off, after: upto && t.chain!.findIndex((o) => o.id === upto) < i }]}>
                <div class="line">
                  <b title={modOf[m.type].blurb}>{i + 1}. {modOf[m.type].title}</b>
                  <button title="Earlier" aria-label={`Move ${modOf[m.type].title} earlier`} disabled={!i} onclick={() => shift(t, i, -1)}><ArrowUp /></button>
                  <button title="Later" aria-label={`Move ${modOf[m.type].title} later`} disabled={i === t.chain!.length - 1} onclick={() => shift(t, i, 1)}><ArrowDown /></button>
                  <button title="See the chain up to here. Only in this view" aria-label={`See up to ${modOf[m.type].title}`} aria-pressed={upto === m.id} onclick={() => (upto = upto === m.id ? "" : m.id)}><ScanEye /></button>
                  <button title={m.off ? "Put it back in the chain" : "Go past this step"} aria-label={(m.off ? "Use " : "Go past ") + modOf[m.type].title} onclick={() => once(relinked(t, t.chain!.map((o) => (o === m ? { ...o, off: !o.off || undefined } : o))))}>{#if m.off}<EyeOff />{:else}<Eye />{/if}</button>
                  <button title="Remove the step" aria-label={`Remove ${modOf[m.type].title}`} onclick={() => ((upto = ""), once(unmodded(world, t.id, m.id)))}><X /></button>
                </div>
                {#if !m.off}{#each modFields(m) as f (f.key)}{#if !f.when || f.when(now)}{@render row(t, f)}{/if}{/each}{/if}
              </div>
            {/each}
            <select class="wide" aria-label="Add a step" value="" onchange={(e) => { const next = modded(world, t.id, e.currentTarget.value); e.currentTarget.value = ""; if (next) once(next); else tell(`A chain has room for ${MOST_MODS} steps.`); }}>
              <option value="" disabled>Add a step…</option>
              {#each mods as m}<option value={m.type} title={m.blurb}>{m.title}</option>{/each}
            </select>
          {/if}
          {#if isShape(t) || lives(t) || catches(t) || t.type === "tie"}
            {const to = $derived(sentTo(t.id))}
            <h4>To Patch</h4>
            {#if to.length}<p class="blurb">{t.type === "tie" ? "Every one that breaks plays" : catches(t) ? "What lands on it plays" : lives(t) ? "What is born in it plays" : "Its landings play"} <b>{to.join(" and ")}</b> in Patch.</p>{/if}
            <button class="wide" title={t.type === "tie" ? "Every one that breaks is sent" : lives(t) ? "Every new branch or cell is sent" : catches(t) ? "Whatever lands on it is sent" : now.moves === "stands still" ? "Whatever hits it is sent" : "Every time it hits something is sent"} onclick={() => (sends(t.id), tell("There is a Landings for it in Patch now. Connect that to an instrument."))}><Music />Play an instrument with it</button>
          {/if}
          {#if t.type === "mesh" && t.values.model && !models.includes(t.values.model)}<p class="blurb"><b>{t.values.model} is not in this browser.</b> A ball of wire stands in for it. Choose the file again to bring it back.</p>{/if}
          {#if t.type === "tie"}
            {const held = $derived(find(world, now.on))}
            {#if !held}<p class="blurb"><b>It holds nothing yet.</b> Choose a shape that falls or floats.</p>
            {:else if now.on === now.to}<p class="blurb"><b>It cannot tie something to itself.</b> Choose one after another for a row, and no other end.</p>
            {:else if held.values.moves === "stands still"}<p class="blurb"><b>{held.name} stands still,</b> so there is nothing to hold. Let it fall or float.</p>
            {:else if report && report.tied + report.snapped}<p class="blurb">Holding: {report.tied}. Broken: {report.snapped}.{report.snapped ? " Restart or a Rebuild mends them." : ""}</p>{/if}
          {/if}
          {#if ["skin", "jelly", "dust", "threads", "liquid"].includes(t.type) && report && report.solids > 16}<p class="blurb">It meets the first 16 solid shapes in the world, counting copies. The other {report.solids - 16} pass through it.</p>{/if}
          {#if t.type === "passage"}<p class="blurb">Things in front of it hide it, and it hides what is behind. Dust and bodies pass straight through its walls.</p>{/if}
          {#if t.type === "cut" && !world.things.some((o) => o.type === "shot")}<p class="blurb"><b>There is no Shot to go to yet.</b> Add one, and place it where you want to film from.</p>{/if}
          {#if t.type === "shot"}<button class="wide" onclick={() => (eye = { ...lensOf(now), flat: eye.flat })} disabled={through}><Eye />Look from there</button>{/if}
          {#if t.type === "shot"}<button class="wide" onclick={() => (begin(), put(t, { orbit: eye.orbit, tilt: eye.tilt, far: eye.far, aim: eye.aim }), end(), tell(t.name + " films from here now."))} disabled={through}><Camera />Put it where I am looking from</button>{/if}
          {#if t.type === CAMERA}<button class="wide" onclick={() => (begin(), put(cam, { orbit: eye.orbit, tilt: eye.tilt, far: eye.far, aim: eye.aim }), end(), tell("The finished picture is seen from here now."))} disabled={through}><Camera />Put the camera where I am looking from</button>{/if}
        {:else}
          <div class="top"><h3>Knobs on the module</h3></div>
          {#if !world.params.length}<p class="blurb">None yet. Choose something, and press ◆ beside a value to bring it out to Patch.</p>{/if}
          {#each world.params as a (a.key)}
            <div class="param">
              <div class="line">
                <input aria-label={"Name of " + a.label} maxlength="24" value={a.label} onfocus={begin} onblur={end} oninput={(e) => set({ ...world, params: world.params.map((p) => (p.key === a.key ? { ...p, label: e.currentTarget.value || a.key } : p)) })} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                <button title="Range, and what it turns" aria-label={"Settings of " + a.label} aria-expanded={opened === a.key} onclick={() => (opened = opened === a.key ? "" : a.key)}>⋯</button>
              </div>
              <Num label={a.label} value={values[a.key] ?? a.value} min={a.min} max={a.max} step={+((a.max - a.min) / 200).toPrecision(2)} {begin} {end} change={(v) => turn({ [a.key]: v })} show={(v) => +v.toFixed(2) + (a.unit ?? "")} />
              {#if driven[a.key]}<small>moved by {driven[a.key]} in Patch</small>{/if}
              {#if opened === a.key}
                <div class="set">
                  <label>lowest<Num label="Lowest" value={a.min} min={-200} max={200} {begin} {end} change={(min) => min < a.max && set({ ...world, params: world.params.map((p) => (p.key === a.key ? { ...p, min, value: Math.max(min, p.value) } : p)) })} /></label>
                  <label>highest<Num label="Highest" value={a.max} min={-200} max={200} {begin} {end} change={(max) => max > a.min && set({ ...world, params: world.params.map((p) => (p.key === a.key ? { ...p, max, value: Math.min(max, p.value) } : p)) })} /></label>
                  <p>Turns {world.things.flatMap((o) => Object.entries(o.bound).filter(([, k]) => k === a.key).map(([k]) => `${o.name} ${fieldsOf(o).find((f) => f.key === k.split(".")[0])!.label}`)).join(", ") || "nothing"}.</p>
                  <button class="wide" onclick={async () => { if (!driven[a.key] || (await askSure(`Remove ${a.label}?`, `${driven[a.key]} is connected to it in Patch, and that cable goes with it. Undo brings both back.`, "Remove"))) once(withoutParam(world, a.key, values)); }}><Trash2 />Remove the knob</button>
                </div>
              {/if}
            </div>
          {/each}
          <h4>The whole world</h4>
          <div class="field" title="When everything goes back to where it began"><span>restarts</span><select aria-label="Begins again" value={world.again} onchange={(e) => once({ ...world, again: e.currentTarget.value })}>{#each again as o}<option>{o}</option>{/each}</select></div>
          <div class="field" title="Fewer grains and softer light on a slow computer. Auto finds out by itself"><span>quality</span><select aria-label="Quality" value={world.quality} onchange={(e) => once({ ...world, quality: e.currentTarget.value })}>{#each qualities as o}<option>{o}</option>{/each}</select></div>
          <div class="field" title="Another number scatters everything another way"><span>chance</span><span class="cell"><Num label="Chance" value={world.seed} min={1} max={9999} step={1} {begin} {end} change={(seed) => set({ ...world, seed })} /></span></div>
          {#if report}<p class="blurb count">{report.grains ? report.grains.toLocaleString("en") + " grains · " : ""}{report.copies > 1 ? report.copies.toLocaleString("en") + " copies · " : ""}{report.bodies ? `${report.bodies} bodies, ${report.awake} moving · ` : ""}{["low", "medium", "high"][report.quality]} quality</p>{/if}
          <p class="blurb">Drag to look around, pinch or scroll to come closer, and hold shift to slide. Press something to take hold of it. <b>Only the camera decides what the finished picture shows.</b></p>
        {/if}
      </div>
    </aside>
  </div>
  {#if director}
    <Director {world} {sections} {head} {playing} {recording} {driven} {set} {begin} {end} go={(index, at) => (head = { index, at })} record={() => ((recording = !recording), recording && tell(playing ? "What you move now is written down." : "Press Play, and move things. Stopped, every change becomes a mark where the time is."))} {tell} close={() => ((director = false), (recording = false))} bind:track={needle} />
  {/if}
</section>

<style>
  .inside { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  header { height: 42px; flex-shrink: 0; gap: 2px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  header button { gap: 5px; font: 12px var(--ui); }
  header :is([aria-pressed="true"], [aria-expanded="true"]) { color: var(--bg); background: var(--ink); }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover { color: var(--bg); background: var(--ink); }
  .title { width: 170px; margin: 0 8px; padding: 6px 8px; font: 750 16px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; }
  .title:hover { border-color: var(--line); }
  .title:focus { border-color: var(--ink); }
  .grow { flex: 1; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scene { position: relative; flex: 1; min-width: 0; overflow: hidden; background: #000; touch-action: none; outline: none; cursor: grab; }
  .scene:active { cursor: grabbing; }
  .scene.through { box-shadow: inset 0 0 0 2px var(--ink); }
  .scene canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
  .over { pointer-events: none; }
  .tag { position: absolute; left: 12px; top: 10px; padding: 3px 8px; font: 700 12px var(--display); color: var(--bg); background: var(--ink); pointer-events: none; }
  .tools { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); display: flex; background: var(--panel); border: 1px solid var(--edge); }
  .tools button { padding: 8px 13px; font: 12px var(--ui); white-space: nowrap; }
  .tools [aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .lamp { cursor: crosshair; }
  .swatches { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; padding-bottom: 8px; }
  .swatches button { justify-content: flex-start; gap: 8px; padding: 5px 7px; font: 12px var(--ui); border: 1px solid var(--line); }
  .swatches i { width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; }
  .first { margin: 0 0 8px; }
  .says { position: absolute; left: 50%; bottom: 64px; transform: translateX(-50%); max-width: min(480px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.5; pointer-events: none; }
  .picker { position: absolute; left: 10px; top: 10px; z-index: 5; width: 340px; max-height: calc(100% - 20px); overflow: auto; padding: 4px 0 10px; background: var(--panel); border: 2px solid var(--ink); touch-action: pan-y; }
  .worlds { left: auto; right: 10px; padding-top: 0; }
  .picker > button { width: 100%; display: grid; grid-template-columns: 7px 96px 1fr; align-items: baseline; justify-content: start; gap: 9px; padding: 7px 12px; text-align: left; white-space: normal; font: 12.5px var(--ui); color: var(--ink); }
  .worlds > button { grid-template-columns: 1fr; gap: 3px; padding: 10px 14px; }
  .picker > button:hover, .picker > button:focus-visible { background: var(--ink); color: var(--bg); }
  .picker i, .thing i { width: 7px; height: 7px; background: var(--hue); }
  .picker b { font: 700 13px var(--display); }
  .picker small { color: inherit; opacity: 0.65; line-height: 1.4; }
  h4 { padding: 12px 12px 5px; font: 700 12px var(--display); color: var(--sub); }
  aside { width: clamp(280px, 25vw, 340px); flex-shrink: 0; display: flex; flex-direction: column; border-left: 1px solid var(--line); background: var(--panel); }
  .things { max-height: 38%; flex-shrink: 0; overflow: auto; padding: 4px 0; border-bottom: 1px solid var(--line); }
  .thing { display: flex; align-items: center; padding-right: 6px; }
  .thing > button:first-child { flex: 1; min-width: 0; justify-content: flex-start; gap: 9px; padding: 6px 8px 6px 14px; font: 12.5px var(--ui); color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .thing.on { background: var(--ink); }
  .thing.on > button, .thing.on > button:hover { color: var(--bg); background: var(--ink); }
  .thing.off > button:first-child { opacity: 0.4; }
  .zap, .eye { padding: 5px; color: var(--faint); }
  .zap :global(svg), .eye :global(svg) { width: 14px; height: 14px; }
  .zap { color: #ff5d8f; }
  .side { flex: 1; min-height: 0; overflow: auto; padding: 6px 14px 18px; }
  .side h4 { padding: 14px 0 6px; margin-top: 6px; border-top: 1px solid var(--line); }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 38px; }
  .worlds .top { padding: 0 6px 0 14px; }
  h3 { font: 750 14px var(--display); }
  .who { flex: 1; min-width: 0; margin-left: -7px; padding: 5px 6px; font: 750 15px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .who:hover { border-color: var(--line); }
  .who:focus { border-color: var(--ink); }
  .blurb { margin: 0 0 9px; color: var(--sub); line-height: 1.5; }
  .blurb b { color: var(--ink); }
  .field { display: flex; align-items: center; gap: 8px; min-height: 27px; }
  .field > span:first-child { width: 84px; flex-shrink: 0; color: var(--sub); }
  .three { flex: 1; min-width: 0; display: flex; gap: 3px; }
  .field.vec { flex-wrap: wrap; padding: 3px 0; }
  .field.vec .three { flex-basis: 100%; }
  .cell { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; --hue: #57a0ff; }
  .axis { position: absolute; left: 5px; width: auto; height: auto; background: none; z-index: 1; font: 11px/19px var(--mono); color: var(--sub); pointer-events: none; }
  .step { margin: 0 -8px 6px; padding: 4px 8px 6px; border: 1px solid var(--line); }
  .step b { flex: 1; min-width: 0; font: 700 12.5px var(--display); }
  .step .line button { padding: 4px; color: var(--sub); }
  .step .line :global(svg) { width: 14px; height: 14px; }
  .step [aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .step.off, .step.after { opacity: 0.45; }
  .time { flex-shrink: 0; padding: 3px 6px; font: 11px var(--ui); color: var(--sub); border: 1px solid var(--line); }
  .time.on { color: #ffb02e; border-color: #ffb02e; }
  .expose { padding: 4px; font-size: 9px; color: var(--faint); }
  .expose:hover { color: #2fe0b5; }
  .expose.on { color: #2fe0b5; }
  select { flex: 1; min-width: 0; height: 24px; padding: 0 20px 0 6px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .words { flex: 1; min-width: 0; height: 26px; padding: 0 7px; font: 700 13px var(--display); color: var(--ink); background: var(--lift); border: 1px solid var(--edge); outline: none; user-select: text; -webkit-user-select: text; }
  .words:focus { border-color: var(--ink); }
  .thing :global(.films) { width: 13px; height: 13px; flex-shrink: 0; margin-left: 2px; }
  .file { flex-shrink: 0; padding: 4px 7px; font: 12px var(--ui); border: 1px solid var(--edge); }
  input[type="color"] { width: 44px; height: 21px; padding: 0; border: 1px solid var(--edge); background: none; cursor: pointer; }
  input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
  input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 0; }
  .param { padding: 7px 0 9px; border-top: 1px solid var(--line); --hue: #ff5d8f; }
  .param :global(.num) { height: 21px; line-height: 21px; }
  .line { display: flex; align-items: center; }
  .line input { flex: 1; min-width: 0; margin-left: -6px; padding: 4px 6px; font: 13px var(--ui); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .line input:hover { border-color: var(--line); }
  .line input:focus { border-color: var(--ink); }
  .param > small { display: block; margin-top: 4px; font-size: 11px; color: var(--sub); }
  .set { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 14px; padding: 10px 0 2px; }
  .set label { display: flex; align-items: center; gap: 8px; color: var(--sub); }
  .set p, .set .wide { grid-column: 1 / -1; color: var(--sub); line-height: 1.5; }
  .wide { margin-top: 10px; border: 1px solid var(--edge); font: 12px var(--ui); }
  .count { margin-top: 14px; font-size: 11px; }
  @media (max-width: 900px) {
    .title { width: 120px; }
    aside { width: 256px; }
  }
  @media (pointer: coarse) {
    .thing > button:first-child { padding-block: 10px; }
    .zap, .eye { padding: 10px; }
    .expose { padding: 8px 6px; }
    .field { min-height: 34px; }
    .picker > button { padding-block: 11px; }
  }
  .word { display: none; }
  @media (min-width: 1240px) { .word { display: inline; } }
  /* Everything in the row fits on the smallest tablet. */
  @media (max-width: 900px) {
    header .title { width: 72px; margin: 0; padding-inline: 4px; }
    header .back { padding: 0 8px; }
    header button { padding-inline: 6px; }
  }
  /* On a telephone the world is above, with its things and their values below. */
  @media (max-width: 600px) {
    .body { flex-direction: column; }
    .scene { flex: 1 1 50%; min-height: 0; }
    aside { width: auto; height: 50%; border-left: 0; border-top: 1px solid var(--line); }
    .things { max-height: 34%; }
  }
</style>
