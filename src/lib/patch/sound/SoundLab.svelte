<script lang="ts">
  // Sound Lab: the inside of an instrument, open beside the music that plays.
  import { onMount } from "svelte";
  import { ArrowLeft, BookmarkPlus, CopyPlus, Hand, Library, Octagon, Pencil, Plus, Redo2, RefreshCw, Repeat, Trash2, Undo2, X } from "lucide-svelte";
  import { askName, askSure } from "../../question.svelte";
  import { surface } from "../canvas";
  import { modes, roots, type Key } from "../graph";
  import type { Ev } from "../live";
  import { height } from "../live";
  import Turn from "./Turn.svelte";
  import { drop, keep, presets, shelf } from "./presets";
  import { player, scope } from "./preview";
  import {
    LFO, MOST_MACROS, POINTS, VELOCITY, cleanedVoice, cycleOf, dest, dests, envelope, fits, lets, lfoShapes, loudness, placeOf, rangeOf, rounds, routed, settledAt, swayOf, unrouted, valueAt, waves, withMacro, withoutMacro,
    type Dest, type Source, type Voice,
  } from "./voice";

  let { voice, values, key, driven, status, undoable, redoable, compared, set, put, turn, begin, end, undo, redo, close, compare, at, events, orbits, time }: {
    voice: Voice;
    values: Record<string, any>;
    key: Key;
    /** What moves each knob from Patch, by name. */
    driven: Record<string, string>;
    status: string;
    undoable: boolean;
    redoable: boolean;
    compared: boolean;
    set: (v: Voice) => void;
    /** A whole instrument with its knobs. */
    put: (v: Voice) => void;
    turn: (key: string, v: number) => void;
    begin: () => void;
    end: () => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    /** Hear another version in the patch, or this one again. */
    compare: (values: Record<string, any> | undefined) => void;
    /** Where a knob is at this moment, moved by whatever is patched into it. */
    at: (key: string) => number;
    /** The notes that this instrument plays around now, and where now is. */
    events: () => { now: number; list: Ev[] };
    /** The channels of the mixer that it is heard in. */
    orbits: () => number[];
    /** Playing time in cycles, and how fast it goes. */
    time: () => { cycle: number; cps: number };
  } = $props();

  // --- changes ------------------------------------------------------------------
  // svelte-ignore state_referenced_locally
  const origin = $state.raw({ voice, values });
  const once = (next: Voice) => (begin(), set(next), end());
  const base = (k: string, v: number) => set({ ...voice, base: { ...voice.base, [k]: v } });
  const src = (which: "a" | "b", more: Partial<Source>) => set({ ...voice, [which]: { ...voice[which], ...more } });
  /** The knobs where they stand, without what moves them. */
  const knobs = $derived(Object.fromEntries([...voice.macros.map((m) => m.key), "level"].map((k) => [k, values[k]])));
  const baseOf = (d: Dest) => (d.key === "level" ? values.level : voice.base[d.key]);
  const move = (d: Dest, v: number) => (d.key === "level" ? turn("level", v) : base(d.key, v));
  let notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 5000);
  }

  // --- what turns what ------------------------------------------------------------
  const HUES = ["#ffb454", "#ff5d8f", "#7ce38b", "#5cc8ff", "#d6a2ff", "#ffe66d"];
  const hueOf = (from: string) => (from === LFO ? "#5ee6d0" : from === VELOCITY ? "#f4f2fb" : HUES[voice.macros.findIndex((m) => m.key === from) % HUES.length]);
  const nameOf = (from: string) => (from === LFO ? "Wave" : from === VELOCITY ? "Velocity" : (voice.macros.find((m) => m.key === from)?.label ?? ""));
  let armed = $state(""),
    over = $state(""),
    only = $state(""),
    pull = $state.raw<{ x: number; y: number }>();
  const stateOf = (k: string) => (!armed ? "" : !fits(armed, k) ? "dull" : over === k ? "over" : "fits");
  function connect(from: string, to: string) {
    if (!fits(from, to)) return tell(from === LFO ? "The wave can only move what sounds on and on: tone, pitch and level. A knob can move everything." : "That does not fit here.");
    if (!voice.routes.some((r) => r.from === from && r.to === to)) once(routed(voice, from, to, 0.3));
    only = to;
  }
  const under = (e: PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-dest]") as HTMLElement | null)?.dataset.dest ?? "";
  /** Drag it onto what it is to turn, or tap it first and then the other. */
  function grip(e: PointerEvent, from: string) {
    if (e.button) return;
    e.preventDefault();
    const x = e.clientX,
      y = e.clientY,
      was = armed;
    let far = false;
    armed = from;
    const go = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      if (Math.hypot(m.clientX - x, m.clientY - y) > 6) far = true;
      if (!far) return;
      const box = screen_!.getBoundingClientRect();
      pull = { x: m.clientX - box.left, y: m.clientY - box.top };
      over = under(m);
    };
    const done = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", go);
      removeEventListener("pointerup", done);
      removeEventListener("pointercancel", done);
      pull = undefined;
      const to = far && m.type === "pointerup" ? under(m) : "";
      over = "";
      if (far || was === from) armed = "";
      if (to) connect(from, to);
    };
    addEventListener("pointermove", go);
    addEventListener("pointerup", done);
    addEventListener("pointercancel", done);
  }
  function landed(e: MouseEvent) {
    if (!armed || pull) return;
    const to = (e.target as Element).closest<HTMLElement>("[data-dest]")?.dataset.dest;
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    connect(armed, to);
    armed = "";
  }
  const ends = (to: string, depth: number) => {
    const d = dest(to),
      u = placeOf(d, baseOf(d)),
      say = d.show ?? String;
    return `${say(valueAt(d, u))} → ${say(valueAt(d, u + depth))}`;
  };
  const shownRoutes = $derived(only ? voice.routes.filter((r) => r.to === only) : voice.routes);
  $effect(() => {
    if (only && !voice.routes.some((r) => r.to === only)) only = "";
  });
  function addKnob() {
    const next = withMacro(voice, voice.macros.some((m) => m.label === "Bite") ? "" : "Bite");
    once(next);
    armed = next.macros.at(-1)!.key;
    tell("Now tap what the knob is to turn, or drag the knob there.");
  }
  const relabel = (k: string, label: string) => once({ ...voice, macros: voice.macros.map((m) => (m.key === k ? { ...m, label: label.trim().slice(0, 16) || m.label } : m)) });

  // --- by hand ---------------------------------------------------------------------
  const hand = player();
  let low = $state(36),
    down = $state.raw(new Set<number>()),
    latch = $state(false),
    chord = $state(false),
    phrase = $state(false);
  const degrees = $derived(modes[key.mode] ?? modes.minor),
    root = $derived(roots.indexOf(key.root));
  const inKey = (n: number) => degrees.includes((((n - root) % 12) + 12) % 12);
  /** Three notes of the key from this one. Outside the key it is a plain minor. */
  function together(n: number): number[] {
    if (!chord) return [n];
    const i = degrees.indexOf((((n - root) % 12) + 12) % 12);
    if (i < 0) return [n, n + 3, n + 7];
    const up = (k: number) => 12 * Math.floor((i + k) / degrees.length) + degrees[(i + k) % degrees.length] - degrees[i];
    return [n, n + up(2), n + up(4)];
  }
  const heardAs = $derived.by((): { voice: Voice; values: Record<string, any> } => {
    if (!compared) return { voice, values };
    return { voice: origin.voice, values: matched };
  });
  $effect(() => hand.use(heardAs.voice, Object.fromEntries([...heardAs.voice.macros.map((m) => m.key), "level"].map((k) => [k, k in heardAs.values ? heardAs.values[k] : 0]))));
  function press(n: number, force: number) {
    for (const m of together(n)) hand.press("k" + m, m, +force.toFixed(1));
    down = new Set([...down, n]);
  }
  function lift(n: number) {
    for (const m of together(n)) hand.release("k" + m);
    down = new Set([...down].filter((k) => k !== n));
  }
  const fingers = new Map<number, number>();
  const keyUnder = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-key]");
    if (!el) return;
    const b = el.getBoundingClientRect();
    return { n: +el.dataset.key!, force: 0.4 + 0.6 * Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)) };
  };
  function touch(e: PointerEvent) {
    const k = keyUnder(e);
    if (!k || e.button) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (latch && down.has(k.n)) return lift(k.n);
    fingers.set(e.pointerId, k.n);
    press(k.n, k.force);
  }
  function slide(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    if (was === undefined || latch) return;
    const k = keyUnder(e);
    if (!k || k.n === was) return;
    lift(was);
    fingers.set(e.pointerId, k.n);
    press(k.n, k.force);
  }
  function off(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (was !== undefined && !latch) lift(was);
  }
  function silence() {
    hand.panic();
    fingers.clear();
    typedKeys.clear();
    down = new Set();
    phrase = false;
  }
  function turnLatch() {
    latch = !latch;
    if (!latch) for (const n of down) lift(n);
  }
  function turnChord() {
    for (const n of down) lift(n);
    chord = !chord;
  }
  // A phrase that goes round while you work. It ends within a step of being stopped.
  const PHRASE = [0, undefined, 2, 0, 4, undefined, 3, 1, 0, undefined, 0, 4, 6, 4, 2, undefined];
  $effect(() => {
    if (!phrase) return;
    let i = 0,
      timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const long = 1 / 16 / time().cps,
        d = PHRASE[i++ % PHRASE.length];
      if (d !== undefined) {
        const n = 36 + root + 12 * Math.floor(d / degrees.length) + degrees[d % degrees.length] + (root > 7 ? 0 : 12);
        const all = chord ? [n, n + 12] : [n];
        for (const m of all) hand.press("p" + m, m, i % 4 === 1 ? 1 : 0.7, long * 1.6);
      }
      timer = setTimeout(step, long * 1000);
    };
    step();
    return () => clearTimeout(timer);
  });
  const KEYS = "awsedftgyhujkolp";
  const typedKeys = new Set<string>();
  function typed(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, textarea, select, dialog") || document.querySelector("dialog[open]")) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === "z") return void (e.preventDefault(), e.shiftKey ? redo() : undo());
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === "escape") {
      if (armed) armed = "";
      else if (shelfOpen) shelfOpen = false;
      else if (down.size || phrase) silence();
      else close();
      return e.preventDefault();
    }
    const i = KEYS.indexOf(k);
    if (i < 0 || k.length !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    if (typedKeys.has(k)) return;
    typedKeys.add(k);
    press(low + 12 + i, 0.8);
  }
  function untyped(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (!typedKeys.delete(k)) return;
    lift(low + 12 + KEYS.indexOf(k));
  }

  // --- the other version ---------------------------------------------------------------
  const level = (v: Voice, k: Record<string, any>) => loudness(v, k);
  /** The version from when the lab was opened, as loud as the one that is here now. */
  const matched = $derived.by(() => {
    const mine = level(voice, values),
      old = level(origin.voice, origin.values);
    return { ...origin.values, level: +Math.max(0, Math.min(1, origin.values.level * (old > 1e-6 ? mine / old : 1))).toFixed(3) };
  });
  const changed = $derived(origin.voice !== voice || origin.values !== values);
  function hear(old: boolean) {
    compare(old ? { ...matched, voice: origin.voice } : undefined);
  }

  // --- the library --------------------------------------------------------------------
  let shelfOpen = $state(false),
    list = $state.raw<Voice[]>([]);
  const refresh = () => (list = shelf());
  /** The instrument with its knobs where they are, to be kept as it sounds. */
  const whole = (): Voice => ({ ...voice, base: { ...voice.base, level: values.level }, macros: voice.macros.map((m) => ({ ...m, value: values[m.key] })) });
  const kept = $derived(list.some((v) => v.name === voice.name));
  async function saveNew() {
    let name = voice.name;
    const taken = (n: string) => list.some((v) => v.name === n);
    if (taken(name) || presets.some((v) => v.name === name)) for (let i = 2; ; i++) if (!taken((name = voice.name.replace(/ \d+$/, "") + " " + i))) break;
    const given = (await askName("Keep this instrument", name, { yes: "Keep it" }))?.trim().slice(0, 40);
    if (!given) return;
    if (taken(given) && !(await askSure(`Replace ${given}?`, "Patches that already use it keep the sound they have.", "Replace"))) return;
    const wrong = keep({ ...whole(), name: given });
    if (wrong) return tell(wrong);
    if (given !== voice.name) once({ ...voice, name: given });
    refresh();
    tell(`${given} is in your library, in this browser. The patch has its own copy.`);
  }
  async function update() {
    if (!(await askSure(`Update ${voice.name} in your library?`, "New patches get this sound. Patches that already use it stay as they are.", "Update"))) return;
    const wrong = keep(whole());
    refresh();
    tell(wrong ?? `${voice.name} is updated.`);
  }
  async function rename(v: Voice) {
    const name = (await askName("Name", v.name, { yes: "Rename" }))?.trim().slice(0, 40);
    if (!name || name === v.name) return;
    if (list.some((k) => k.name === name)) return tell("There is one with that name already.");
    const wrong = keep({ ...v, name });
    if (wrong) return tell(wrong);
    drop(v.name);
    refresh();
  }
  function duplicate(v: Voice) {
    let i = 2;
    while (list.some((k) => k.name === `${v.name} ${i}`)) i++;
    const wrong = keep({ ...v, name: `${v.name} ${i}` });
    if (wrong) tell(wrong);
    refresh();
  }
  async function discard(v: Voice) {
    if (!(await askSure(`Remove ${v.name} from your library?`, "Patches that use it keep their own copy and go on playing.", "Remove"))) return;
    drop(v.name);
    refresh();
  }
  function load(v: Voice) {
    begin();
    put(cleanedVoice(v));
    end();
    shelfOpen = false;
  }

  // --- drawing ---------------------------------------------------------------------------
  let screen_ = $state<HTMLElement>();
  const plates = new Map<string, HTMLCanvasElement>();
  const plate = (name: string) => (el: HTMLCanvasElement) => {
    plates.set(name, el);
    return () => plates.delete(name);
  };
  let moving = $state.raw<Record<string, number>>({}),
    turning = $state.raw<Record<string, number>>({});
  /** An envelope gives each part of itself its own width, so that short and long can both be held. */
  const PART = 0.3;
  const wide = (d: Dest, v: number) => 0.02 + (PART - 0.02) * Math.max(0, placeOf(d, v));
  type Env = { a: Dest; d: Dest; s: Dest; r: Dest };
  const volume: Env = { a: dest("attack"), d: dest("decay"), s: dest("sustain"), r: dest("release") },
    filter: Env = { a: dest("fattack"), d: dest("fdecay"), s: dest("fsustain"), r: dest("frelease") };
  const corners = (e: Env, v: Record<string, number>) => {
    const a = wide(e.a, v[e.a.key]),
      d = a + wide(e.d, v[e.d.key]);
    return { a, d, hold: d + 0.08, r: d + 0.08 + wide(e.r, v[e.r.key]), s: v[e.s.key] };
  };
  function drawEnvelope(c: CanvasRenderingContext2D, w: number, h: number, e: Env, v: Record<string, number>, sounding: { since: number; held: number }[], hue: string) {
    const k = corners(e, v),
      top = 10,
      y = (u: number) => h - 8 - u * (h - 8 - top),
      pts = [[0, 0], [k.a, 1], [k.d, k.s], [k.hold, k.s], [k.r, 0]].map(([x, u]) => [x * w, y(u)]);
    c.beginPath();
    pts.forEach(([x, u]) => c.lineTo(x, u));
    c.strokeStyle = hue;
    c.lineWidth = 2;
    c.stroke();
    c.lineTo(0, y(0));
    c.globalAlpha = 0.13;
    c.fillStyle = hue;
    c.fill();
    c.globalAlpha = 1;
    // Where each note that sounds is on its way through.
    for (const n of sounding) {
      const a = v[e.a.key],
        d = v[e.d.key],
        r = v[e.r.key],
        t = n.since;
      if (t < 0 || t > n.held + r) continue;
      const x = t > n.held ? k.hold + ((t - n.held) / r) * (k.r - k.hold) : t < a ? (t / a) * k.a : t < a + d ? k.a + ((t - a) / d) * (k.d - k.a) : k.d + ((t - a - d) / Math.max(0.01, n.held - a - d)) * (k.hold - k.d);
      const u = envelope(a, d, v[e.s.key], r, t, n.held);
      c.globalAlpha = 0.25;
      c.fillStyle = "#fff";
      c.fillRect(x * w - 0.5, y(u), 1, y(0) - y(u));
      c.globalAlpha = 1;
      c.beginPath();
      c.arc(x * w, y(u), 4.5, 0, 7);
      c.fill();
    }
    for (const [x, u] of [pts[1], pts[2], pts[4]]) {
      c.fillStyle = "#101116";
      c.strokeStyle = hue;
      c.lineWidth = 1.6;
      c.beginPath();
      c.rect(x - 4, u - 4, 8, 8);
      c.fill();
      c.stroke();
    }
  }
  function bend(ev: PointerEvent, e: Env) {
    if (ev.button || armed) return;
    const el = ev.currentTarget as HTMLElement,
      box = el.getBoundingClientRect(),
      k = corners(e, voice.base);
    const x = (ev.clientX - box.left) / box.width,
      y = (ev.clientY - box.top) / box.height,
      spots: [string, number, number][] = [["a", k.a, 0.1], ["d", k.d, 1 - k.s], ["r", k.r, 1]];
    const [which] = spots.reduce((a, b) => (Math.hypot((b[1] - x) * 2, b[2] - y) < Math.hypot((a[1] - x) * 2, a[2] - y) ? b : a));
    const d = e[which as "a" | "d" | "r"],
      from = placeOf(d, voice.base[d.key]),
      sus = voice.base[e.s.key];
    drag(ev, (dx, dy) => {
      const next = { ...voice.base, [d.key]: +valueAt(d, from + dx / box.width / PART).toPrecision(3) };
      if (which === "d") next[e.s.key] = +Math.max(0, Math.min(1, sus - dy / (box.height - 18))).toFixed(2);
      set({ ...voice, base: next });
    });
  }
  function drag(e: PointerEvent, moved: (dx: number, dy: number, m: PointerEvent) => void) {
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    begin();
    const go = (m: PointerEvent) => m.pointerId === e.pointerId && moved(m.clientX - e.clientX, m.clientY - e.clientY, m);
    const done = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", done);
      el.removeEventListener("pointercancel", done);
      end();
    };
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", done);
    el.addEventListener("pointercancel", done);
  }
  function sweepFilter(e: PointerEvent) {
    if (e.button || armed) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      t = dest("tone"),
      q = dest("peak"),
      x = placeOf(t, voice.base.tone),
      y = placeOf(q, voice.base.peak);
    // The picture goes from LOW to HIGH, which is wider than the knob.
    const span = Math.log(HIGH / LOW) / Math.log(t.max / t.min);
    drag(e, (dx, dy) => set({ ...voice, base: { ...voice.base, tone: +valueAt(t, x + (dx / box.width) * span).toPrecision(3), peak: Math.round(valueAt(q, y - dy / box.height) * 2) / 2 } }));
  }
  /** Draw one cycle by hand. Any wave can be the one to begin from. */
  function draw(e: PointerEvent, which: "a" | "b") {
    if (e.button || armed || voice[which].wave !== "drawn") return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      drawn = [...voice[which].drawn];
    const place = (m: PointerEvent) => ({ i: Math.max(0, Math.min(POINTS - 1, Math.floor(((m.clientX - box.left) / box.width) * POINTS))), v: Math.max(-1, Math.min(1, 1 - (2 * (m.clientY - box.top - 8)) / (box.height - 16))) });
    let was = place(e);
    const ink = (m: PointerEvent) => {
      const now = place(m),
        many = Math.abs(now.i - was.i);
      for (let k = 0; k <= many; k++) drawn[was.i + Math.sign(now.i - was.i) * k] = +(was.v + ((now.v - was.v) * k) / (many || 1)).toFixed(3);
      was = now;
      src(which, { drawn: [...drawn] });
    };
    drag(e, (_x, _y, m) => ink(m));
    ink(e);
  }
  const choose = (which: "a" | "b", wave: Source["wave"]) => {
    const s = voice[which];
    begin();
    src(which, { wave, ...(wave === "drawn" && s.wave !== "noise" ? { drawn: cycleOf(s).map((v) => +(v * 0.85).toFixed(3)) } : {}) });
    end();
  };
  const LOW = 40,
    HIGH = 18000,
    LOUD = 24,
    DEEP = -42;
  const swayAt = (phase: number, shape: string) => {
    const t = ((phase % 1) + 1) % 1;
    return shape === "sine" ? Math.sin(t * Math.PI * 2) : shape === "tri" ? (t < 0.5 ? 4 * t - 1 : 3 - 4 * t) : shape === "saw" ? 1 - 2 * t : shape === "ramp" ? 2 * t - 1 : t < 0.5 ? 1 : -1;
  };
  onMount(() => {
    refresh();
    const ear = scope();
    let frame = 0,
      told = 0,
      hush = 0;
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      const { cycle, cps } = time(),
        v = voice,
        k: Record<string, number> = {};
      for (const m of v.macros) k[m.key] = at(m.key);
      k.level = at("level");
      const { now: t, list: notes } = events(),
        sounding = t < 0 ? [] : notes.filter((e) => e.s <= t).map((e) => ({ since: (t - e.s) / cps, held: (e.e - e.s) / cps, force: Number(e.v?.velocity ?? 1), high: height(e) }));
      const lead = sounding.at(-1),
        s = settledAt(v, k, lead?.force ?? 1),
        phase = v.lfo.sync ? Math.max(0, cycle) / v.lfo.every : (Math.max(0, cycle) / cps) * v.lfo.rate,
        swing = swayAt(phase, v.lfo.shape);
      const open = lead ? envelope(s.fattack, s.fdecay, s.fsustain, s.frelease, lead.since, lead.held) : 0;
      if (now - told > 60) {
        told = now;
        const next: Record<string, number> = {};
        for (const d of dests) if (v.routes.some((r) => r.to === d.key)) next[d.key] = Math.max(0, Math.min(1, placeOf(d, s[d.key]) + (swayOf(v, d.key, s.sway) * swing) / 2));
        moving = next;
        turning = k;
      }
      const on = (name: string, f: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
        const el = plates.get(name);
        if (el?.clientWidth) f(surface(el, el.clientWidth, el.clientHeight, Math.min(2, devicePixelRatio)), el.clientWidth, el.clientHeight);
      };
      const A = cycleOf(v.a, 128),
        B = cycleOf(v.b, 128);
      const trace = (c: CanvasRenderingContext2D, w: number, h: number, f: (x: number) => number, hue: string, width = 2) => {
        c.beginPath();
        for (let x = 0; x <= w; x += 1.5) c.lineTo(x, h / 2 - f(x / w) * (h / 2 - 8));
        c.strokeStyle = hue;
        c.lineWidth = width;
        c.lineJoin = "round";
        c.stroke();
      };
      const middle = (c: CanvasRenderingContext2D, w: number, h: number) => ((c.fillStyle = "#ffffff14"), c.fillRect(0, h / 2, w, 1));
      on("a", (c, w, h) => (middle(c, w, h), trace(c, w, h, (x) => A[Math.min(127, Math.floor(x * 128))], "#ffb454")));
      on("b", (c, w, h) => (middle(c, w, h), trace(c, w, h, (x) => B[Math.min(127, Math.floor(x * 128))], "#5cc8ff")));
      on("blend", (c, w, h) => {
        const ga = Math.cos((s.blend * Math.PI) / 2),
          gb = Math.sin((s.blend * Math.PI) / 2),
          step = 2 ** ((v.b.semi - v.a.semi) / 12);
        middle(c, w, h);
        trace(c, w, h, (x) => (A[Math.floor(x * 256) % 128] * ga + B[Math.floor(x * 256 * step) % 128] * gb) / (ga + gb), "#f4f2fb");
      });
      const px = (f: number, w: number) => (Math.log(f / LOW) / Math.log(HIGH / LOW)) * w,
        py = (m: number, h: number) => ((LOUD - 20 * Math.log10(Math.max(1e-5, m))) / (LOUD - DEEP)) * h;
      ear.on(orbits());
      const { wave, tones, loud } = ear.read();
      hush = Math.max(loud, hush * 0.94);
      on("filter", (c, w, h) => {
        c.fillStyle = "#ffffff12";
        for (const f of [100, 1000, 10000]) c.fillRect(px(f, w), 0, 1, h);
        c.fillRect(0, py(1, h), w, 1);
        // What is measured lies behind, in grey.
        c.beginPath();
        c.moveTo(0, h);
        for (let x = 0; x <= w; x += 2) {
          const f = LOW * (HIGH / LOW) ** (x / w),
            i = (f * ear.size) / ear.rate,
            a = Math.floor(i);
          c.lineTo(x, h - ((tones[a] ?? 0) * (1 - i + a) + (tones[a + 1] ?? 0) * (i - a)) / 255 * h * 0.92);
        }
        c.lineTo(w, h);
        c.fillStyle = "#ffffff1f";
        c.fill();
        if (v.filter.shape === "off") return;
        const curve = (cut: number, hue: string, width: number, alpha: number) => {
          c.beginPath();
          for (let x = 0; x <= w; x += 2) c.lineTo(x, py(lets(v.filter.shape, v.filter.steep, cut, s.peak, LOW * (HIGH / LOW) ** (x / w)), h));
          c.globalAlpha = alpha;
          c.strokeStyle = hue;
          c.lineWidth = width;
          c.stroke();
          c.globalAlpha = 1;
        };
        const still = s.tone,
          swept = Math.max(20, Math.min(20000, still * 2 ** (s.sweep < 0 ? -s.sweep * (1 - open) : s.sweep * open) * (1 + swayOf(v, "tone", s.sway) * swing)));
        if (lead && Math.abs(Math.log2(swept / still)) > 0.02) curve(still, "#ff8f6b", 1.5, 0.45);
        curve(lead ? swept : still, "#ff8f6b", 2.2, 1);
        c.beginPath();
        c.arc(px(still, w), py(lets(v.filter.shape, v.filter.steep, still, s.peak, still), h), 6, 0, 7);
        c.fillStyle = "#101116";
        c.fill();
        c.strokeStyle = "#ff8f6b";
        c.lineWidth = 2;
        c.stroke();
      });
      on("volume", (c, w, h) => drawEnvelope(c, w, h, volume, s, sounding, "#7ce38b"));
      on("sweep", (c, w, h) => drawEnvelope(c, w, h, filter, s, sounding, "#ff8f6b"));
      on("lfo", (c, w, h) => {
        middle(c, w, h);
        trace(c, w, h, (x) => swayAt(x * 2, v.lfo.shape) * s.sway, "#5ee6d0");
        const x = ((((phase % 1) + 1) % 1) / 2) * w;
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(x, h / 2 - swing * s.sway * (h / 2 - 8), 4.5, 0, 7);
        if (cycle > 0) c.fill();
      });
      on("scope", (c, w, h) => {
        middle(c, w, h);
        let from = 0;
        for (let i = 1; i < ear.size / 2; i++) if (wave[i - 1] < 0 && wave[i] >= 0) { from = i; break; }
        const gain = hush > 0.0005 ? Math.min(12, 0.28 / hush) : 0;
        trace(c, w, h, (x) => Math.max(-1, Math.min(1, (wave[from + Math.floor(x * (ear.size / 2 - 1))] ?? 0) * gain)), hush > 0.0005 ? "#f4f2fb" : "#ffffff30", 1.4);
      });
    };
    frame = requestAnimationFrame(paint);
    const gone = () => document.hidden && silence();
    addEventListener("blur", silence);
    document.addEventListener("visibilitychange", gone);
    return () => {
      cancelAnimationFrame(frame);
      ear.off();
      silence();
      hear(false);
      removeEventListener("blur", silence);
      document.removeEventListener("visibilitychange", gone);
    };
  });
  const white = (n: number) => ![1, 3, 6, 8, 10].includes(n % 12);
  const board = $derived.by(() => {
    const out: { n: number; x: number; white: boolean }[] = [];
    let x = 0;
    for (let n = low; n <= low + 36; n++) (out.push({ n, x, white: white(n) }), white(n) && x++);
    return { keys: out, many: x };
  });
  const waveNames: Record<string, string> = { sine: "Sine", triangle: "Triangle", square: "Square", sawtooth: "Saw", supersaw: "Many saws", noise: "Noise", drawn: "Drawn", recorded: "Recorded" };
  const roundName = (v: number) => (v >= 1 ? v + (v === 1 ? " bar" : " bars") : v === 3 / 16 ? "3/16" : "1/" + 1 / v);
</script>

<svelte:window onkeydown={typed} onkeyup={untyped} />

{#snippet one(k: string)}
  {const d = $derived(dest(k))}
  {const mine = $derived(voice.routes.filter((r) => r.to === k))}
  <Turn
    {d}
    value={baseOf(d)}
    range={rangeOf(voice, knobs, k)}
    now={moving[k]}
    many={mine.length}
    hue={mine.length ? hueOf(mine[0].from) : "var(--accent)"}
    mark={stateOf(k)}
    driven={mine.map((r) => nameOf(r.from)).join(" and ") || (k === "level" ? driven.level : "")}
    {begin}
    change={(v) => move(d, v)}
    {end}
    onpick={() => (only = only === k ? "" : k)}
  />
{/snippet}
{#snippet source(which: "a" | "b")}
  {const s = $derived(voice[which])}
  <section class="card" style:--own={which === "a" ? "#ffb454" : "#5cc8ff"}>
    <h3><i></i>{which === "a" ? "Source A" : "Source B"}
      <select aria-label={"Wave of source " + which.toUpperCase()} value={s.wave} onchange={(e) => choose(which, e.currentTarget.value as Source["wave"])}>
        {#each waves.filter((w) => w !== "recorded" || s.rec) as w}<option value={w}>{waveNames[w]}</option>{/each}
      </select>
    </h3>
    <canvas class={["plate", { pen: s.wave === "drawn" }]} title={s.wave === "drawn" ? "Draw one cycle" : s.wave === "recorded" ? `Your own recording ${s.rec?.sound.replace(/^own_/, "")}, seen from far away` : "One cycle. Choose Drawn to draw your own"} onpointerdown={(e) => draw(e, which)} {@attach plate(which)}></canvas>
    <Turn d={{ ...dest("pitch"), key: "", label: "semitones", full: `semitones of source ${which.toUpperCase()}`, min: -36, max: 36, step: 1 }} value={s.semi} {begin} change={(v) => src(which, { semi: Math.round(v) })} {end} mark={armed ? "dull" : ""} />
    <Turn d={{ ...dest("pitch"), key: "", label: "cents", full: `cents of source ${which.toUpperCase()}`, min: -100, max: 100, step: 1, show: (v) => (v > 0 ? "+" : "") + Math.round(v) }} value={s.cents} {begin} change={(v) => src(which, { cents: Math.round(v) })} {end} mark={armed ? "dull" : ""} />
  </section>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class={["lab", { armed: !!armed }]} data-lab="sound" bind:this={screen_} onclickcapture={landed}>
  <header>
    <button class="back" onclick={close}><ArrowLeft />Patch</button>
    <input class="title" aria-label="Name of the instrument" maxlength="40" value={voice.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) once({ ...voice, name }); else e.currentTarget.value = voice.name; }} />
    <button aria-expanded={shelfOpen} onclick={() => (refresh(), (shelfOpen = !shelfOpen))}><Library />Library</button>
    <button title="Keep this instrument in this browser, for other patches" onclick={saveNew}><BookmarkPlus />Keep</button>
    {#if kept}<button title="Put this version in the library, in place of the old one" onclick={update}><RefreshCw />Update</button>{/if}
    <span class="grow"></span>
    <div class="switch" role="group" aria-label="Compare">
      <button aria-pressed={compared} disabled={!changed} title="Hear how it was when the lab was opened, equally loud" onclick={() => hear(true)}>As it was</button>
      <button aria-pressed={!compared} onclick={() => hear(false)}>Now</button>
    </div>
    <button aria-label="Undo" title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button aria-label="Redo" title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    <button class="stop" title="Silence everything that is played by hand" onclick={silence}><Octagon />Silence</button>
  </header>
  <div class="body">
    <div class="work">
      <div class="grid">
        {@render source("a")}
        <section class="card">
          <h3>Blend<small>calculated</small></h3>
          <canvas class="plate" data-dest="blend" {@attach plate("blend")}></canvas>
          {@render one("blend")}
          {@render one("pitch")}
          {@render one("metal")}
        </section>
        {@render source("b")}
        <section class="card">
          <h3>Filter
            <select aria-label="Kind of filter" value={voice.filter.shape} onchange={(e) => once({ ...voice, filter: { ...voice.filter, shape: e.currentTarget.value as Voice["filter"]["shape"] } })}>
              <option value="low">Low through</option><option value="band">Middle through</option><option value="high">High through</option><option value="off">No filter</option>
            </select>
          </h3>
          <canvas class="plate tall" data-dest="tone" title="Drag sideways for the tone, up for the peak. The line is calculated, the grey behind it is measured" onpointerdown={sweepFilter} {@attach plate("filter")}></canvas>
          {@render one("tone")}{@render one("peak")}
          <button class="steep" aria-pressed={voice.filter.steep} disabled={voice.filter.shape === "off"} title="Cuts twice as hard" onclick={() => once({ ...voice, filter: { ...voice.filter, steep: !voice.filter.steep } })}>Steep, cuts twice as hard</button>
        </section>
        <section class={["card", { idle: voice.filter.shape === "off" }]}>
          <h3>Filter envelope</h3>
          <canvas class="plate bend" title="Drag the corners" onpointerdown={(e) => bend(e, filter)} {@attach plate("sweep")}></canvas>
          {@render one("sweep")}
          <div class="pair">{@render one("fattack")}{@render one("fdecay")}{@render one("fsustain")}{@render one("frelease")}</div>
        </section>
        <section class="card">
          <h3>Volume envelope</h3>
          <canvas class="plate bend" title="Drag the corners" onpointerdown={(e) => bend(e, volume)} {@attach plate("volume")}></canvas>
          <div class="pair">{@render one("attack")}{@render one("decay")}{@render one("sustain")}{@render one("release")}</div>
        </section>
        <section class="card">
          <h3>Wave
            <select aria-label="Shape of the wave" value={voice.lfo.shape} onchange={(e) => once({ ...voice, lfo: { ...voice.lfo, shape: e.currentTarget.value } })}>
              {#each lfoShapes as s}<option value={s}>{{ sine: "Sine", tri: "Triangle", saw: "Falling", ramp: "Rising", square: "On and off" }[s]}</option>{/each}
            </select>
          </h3>
          <canvas class="plate" {@attach plate("lfo")}></canvas>
          <div class="line">
            <button aria-pressed={voice.lfo.sync} title="Follow the tempo" onclick={() => once({ ...voice, lfo: { ...voice.lfo, sync: !voice.lfo.sync } })}>In time</button>
            {#if voice.lfo.sync}
              <select aria-label="Once every" value={voice.lfo.every} onchange={(e) => once({ ...voice, lfo: { ...voice.lfo, every: +e.currentTarget.value } })}>{#each rounds as r}<option value={r}>{roundName(r)}</option>{/each}</select>
            {:else}
              <Turn d={{ ...dest("pitch"), key: "", label: "", full: "rate of the wave", min: 0.05, max: 30, step: 0.01, log: true, show: (v) => +v.toFixed(2) + " Hz" }} value={voice.lfo.rate} {begin} change={(v) => set({ ...voice, lfo: { ...voice.lfo, rate: v } })} {end} />
            {/if}
          </div>
          {@render one("sway")}
        </section>
        <section class="card">
          <h3>Out<small>measured</small></h3>
          <canvas class="plate" title="What is heard from this instrument right now, turned up so that it can be seen" {@attach plate("scope")}></canvas>
          {@render one("level")}
          <div class="line">
            <select aria-label="How many notes at once" value={voice.play.mono ? "one" : String(voice.play.voices)} onchange={(e) => { const v = e.currentTarget.value; once({ ...voice, play: { ...voice.play, mono: v === "one", voices: v === "one" ? 0 : +v } }); }}>
              <option value="0">As many notes as come</option>{#each [2, 3, 4, 6, 8] as n}<option value={String(n)}>{n} notes at most</option>{/each}<option value="one">One note at a time</option>
            </select>
          </div>
          {#if voice.play.mono}<Turn d={{ ...dest("release"), key: "", label: "glide", full: "glide between notes", min: 0, max: 1, step: 0.01, log: false }} value={voice.play.glide} {begin} change={(v) => set({ ...voice, play: { ...voice.play, glide: +v.toFixed(3) } })} {end} mark={armed ? "dull" : ""} />{/if}
        </section>
      </div>
      <div class="hands">
        <div class="buttons">
          <button aria-pressed={phrase} title="A short phrase that goes round" onclick={() => (phrase ? silence() : (phrase = true))}><Repeat />Phrase</button>
          <button aria-pressed={chord} title="Every key plays a chord in the key of the patch" onclick={turnChord}>Chord</button>
          <button aria-pressed={latch} title="Keys stay down until they are tapped again" onclick={turnLatch}><Hand />Hold</button>
          <button aria-label="Lower" title="An octave down" disabled={low <= 12} onclick={() => (silence(), (low -= 12))}>−</button>
          <button aria-label="Higher" title="An octave up" disabled={low >= 72} onclick={() => (silence(), (low += 12))}>+</button>
        </div>
        <div class="keys" role="group" aria-label="Keyboard. A to P on a computer keyboard" style:--many={board.many} onpointerdown={touch} onpointermove={slide} onpointerup={off} onpointercancel={off}>
          {#each board.keys as k (k.n)}
            <i class={[k.white ? "white" : "black", { down: down.has(k.n), in: inKey(k.n), root: (k.n - root) % 12 === 0 }]} data-key={k.n} style:--x={k.x}></i>
          {/each}
        </div>
      </div>
    </div>
    <aside>
      <div class="top"><h3>Knobs</h3><button disabled={voice.macros.length >= MOST_MACROS} onclick={addKnob}><Plus />New knob</button></div>
      <p class="hint">{armed ? `Tap what ${nameOf(armed)} is to turn.` : "Drag a round handle onto a value to connect them. Knobs show up on the module in Patch."}</p>
      {#each voice.macros as m (m.key)}
        <div class="knob" style:--hue={hueOf(m.key)}>
          <button class={["grip", { on: armed === m.key }]} aria-label={`Connect ${m.label}`} title="Drag onto a value, or tap and then tap the value" onpointerdown={(e) => grip(e, m.key)} onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), (armed = armed === m.key ? "" : m.key))}></button>
          <input aria-label="Name of the knob" maxlength="16" value={m.label} onchange={(e) => relabel(m.key, e.currentTarget.value)} />
          <button class="x" aria-label={`Remove ${m.label}`} title="Remove the knob and what it turns" onclick={() => once(withoutMacro(voice, m.key))}><X /></button>
          <div class="full"><Turn d={{ ...dest("level"), key: "", label: "", full: m.label }} value={values[m.key]} range={driven[m.key] ? [0, 1] : undefined} now={turning[m.key]} hue={hueOf(m.key)} {begin} change={(v) => turn(m.key, v)} {end} /></div>
          {#if driven[m.key]}<small>moved by {driven[m.key]}</small>{/if}
        </div>
      {/each}
      {#each [[VELOCITY, "How hard each note is played"], [LFO, "Sways tone, pitch or level"]] as [k, what] (k)}
        <div class="knob given" style:--hue={hueOf(k)}>
          <button class={["grip", { on: armed === k }]} aria-label={`Connect ${nameOf(k)}`} title="Drag onto a value, or tap and then tap the value" onpointerdown={(e) => grip(e, k)} onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), (armed = armed === k ? "" : k))}></button>
          <b>{nameOf(k)}</b><small>{what}</small>
        </div>
      {/each}
      <div class="top"><h3>{only ? "What moves " + (dest(only).full ?? dest(only).label) : "Connections"}</h3>{#if only}<button onclick={() => (only = "")}>Show all</button>{/if}</div>
      {#each shownRoutes as r (r.id || r.from + r.to)}
        {const span = $derived({ ...dest("level"), key: "", label: "", full: `How far ${nameOf(r.from)} moves ${dest(r.to).label}`, min: -1, max: 1, start: 0, show: (v: number) => (v > 0 ? "+" : "") + Math.round(v * 100) + "%" })}
        <div class="route" style:--hue={hueOf(r.from)}>
          <span><i></i>{nameOf(r.from)} → {dest(r.to).full ?? dest(r.to).label}</span>
          <button class="x" aria-label={`Remove ${nameOf(r.from)} from ${dest(r.to).label}`} title="Take it away" onclick={() => once(unrouted(voice, r.id))}><X /></button>
          <div class="full"><Turn d={span} value={r.depth} range={[Math.min(0.5, 0.5 + r.depth / 2), Math.max(0.5, 0.5 + r.depth / 2)]} hue={hueOf(r.from)} {begin} change={(v) => set(routed(voice, r.from, r.to, +v.toFixed(2)))} {end} /></div>
          <small>{r.from === LFO ? "to both sides" : ends(r.to, r.depth)}</small>
        </div>
      {:else}<p class="hint">Nothing is connected yet.</p>{/each}
      {#if voice.a.wave === "supersaw" || voice.b.wave === "supersaw"}<p class="hint">Many saws needs a browser with audio worklets. In strudel.cc it sounds the same.</p>{/if}
    </aside>
  </div>
  {#if shelfOpen}
    <div class="shelf" role="dialog" aria-label="Library">
      <div class="top"><h3>Library</h3><button aria-label="Close the library" onclick={() => (shelfOpen = false)}><X /></button></div>
      {#each presets as p (p.name)}
        <div class="item"><button class="load" onclick={() => load(p.make())}><b>{p.name}</b><small>{p.blurb}</small></button></div>
      {/each}
      <h4>Yours, in this browser</h4>
      {#each list as v (v.name)}
        <div class="item">
          <button class="load" onclick={() => load(v)}><b>{v.name}</b><small>{waveNames[v.a.wave]} and {waveNames[v.b.wave].toLowerCase()}{v.macros.length ? " · " + v.macros.map((m) => m.label).join(", ") : ""}</small></button>
          <button aria-label={`Rename ${v.name}`} title="Rename" onclick={() => rename(v)}><Pencil /></button>
          <button aria-label={`Duplicate ${v.name}`} title="Duplicate" onclick={() => duplicate(v)}><CopyPlus /></button>
          <button aria-label={`Remove ${v.name}`} title="Remove" onclick={() => discard(v)}><Trash2 /></button>
        </div>
      {:else}<p class="hint">Press Keep to put this instrument here.</p>{/each}
      <p class="hint">Choosing one replaces the instrument in this patch. What you change afterwards stays in the patch, until you press Update.</p>
    </div>
  {/if}
  {#if pull}<i class="pull" style:left={pull.x + "px"} style:top={pull.y + "px"} style:--hue={hueOf(armed)}>{nameOf(armed)}</i>{/if}
  {#if notice}<p class="notice" role="status">{notice}</p>{/if}
</div>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  button { font: 12px var(--ui); gap: 5px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  header { height: 42px; flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover { color: var(--bg); background: var(--ink); }
  .title { width: 170px; margin: 0 8px; padding: 6px 8px; font: 750 16px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; }
  .title:hover { border-color: var(--line); }
  .title:focus { border-color: var(--ink); }
  .grow { flex: 1; }
  .switch { display: flex; border: 1px solid var(--edge); margin-right: 8px; }
  .switch button { padding: 5px 12px; }
  .stop { color: var(--bad); }
  .body { flex: 1; min-height: 0; display: flex; }
  .work { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .grid { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start; gap: 1px; }
  .card { min-width: 0; box-shadow: 0 0 0 1px var(--line); padding: 8px 14px 10px; background: var(--panel); }
  .idle { opacity: 0.4; }
  h3 { display: flex; align-items: center; gap: 8px; min-height: 30px; font: 750 14px var(--display); }
  h3 i { width: 9px; height: 9px; border-radius: 0; background: var(--own); }
  h3 select { margin-left: auto; }
  h3 small { margin-left: auto; font: 11px var(--ui); color: var(--sub); }
  select { height: 26px; min-width: 0; max-width: 100%; padding: 0 20px 0 8px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .steep, .line button { height: 26px; padding: 0 9px; border: 1px solid var(--edge); }
  .plate { position: static; display: block; width: 100%; height: 80px; margin: 3px 0 5px; background: #08080b; touch-action: none; }
  .plate.tall { cursor: move; }
  .plate.pen { cursor: crosshair; }
  .plate.bend { cursor: grab; }
  .armed .plate[data-dest] { cursor: copy; box-shadow: 0 0 0 1px var(--edge); }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
  .pair :global(.turn) { gap: 5px; }
  .pair :global(.turn span) { width: 51px; font-size: 11.5px; }
  .steep { margin-top: 3px; }
  .line { display: flex; align-items: center; gap: 6px; min-height: 32px; }
  .line select { flex: 1; }
  .line :global(.turn) { flex: 1; }
  .line :global(.turn span), .full :global(.turn span) { display: none; }
  .hands { display: flex; flex-shrink: 0; height: 104px; border-top: 1px solid var(--line); background: var(--panel); }
  .buttons { width: 154px; flex-shrink: 0; display: flex; flex-wrap: wrap; align-content: center; gap: 5px; padding: 8px; }
  .buttons button { height: 27px; padding: 0 8px; border: 1px solid var(--edge); }
  .keys { position: relative; flex: 1; touch-action: none; cursor: pointer; background: #000; }
  .keys i { position: absolute; top: 0; border-radius: 0; }
  .white { left: calc(var(--x) * 100% / var(--many)); width: calc(100% / var(--many)); height: 100%; background: #d9d7e2; box-shadow: inset 0 0 0 1px #0008; }
  .white:not(.in) { background: #a3a2ae; }
  .black { z-index: 1; left: calc(var(--x) * 100% / var(--many)); width: calc(64% / var(--many)); height: 60%; margin-left: calc(-32% / var(--many)); background: #17181f; box-shadow: 0 0 0 1px #000; }
  .black.in { background: #2d2f3b; }
  .root::after { content: ""; position: absolute; left: 50%; bottom: 7px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--accent); }
  .keys .down { background: var(--accent); }
  aside { width: clamp(236px, 25vw, 310px); flex-shrink: 0; overflow: auto; padding: 4px 14px 16px; border-left: 1px solid var(--line); background: var(--panel); }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 38px; }
  .top button { padding: 5px 9px; border: 1px solid var(--edge); }
  .hint { padding: 0 0 8px; color: var(--sub); line-height: 1.5; }
  .knob, .route { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; padding: 6px 0; border-top: 1px solid var(--line); }
  .knob input { flex: 1; min-width: 0; padding: 4px 6px; margin-left: -4px; font: 600 13px var(--ui); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .knob input:hover { border-color: var(--line); }
  .knob input:focus { border-color: var(--ink); }
  .knob b { font-weight: 600; font-size: 13px; }
  .knob small, .route small { color: var(--sub); font-size: 11px; line-height: 1.5; }
  .given small { flex: 1; text-align: right; }
  .grip { width: 24px; height: 24px; padding: 0; border: 2px solid var(--hue); border-radius: 50%; cursor: grab; touch-action: none; flex-shrink: 0; }
  .grip::after { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--hue); }
  .grip.on { background: var(--hue); box-shadow: 0 0 0 4px color-mix(in srgb, var(--hue) 30%, transparent); }
  .full { flex-basis: 100%; }
  .x { padding: 4px; color: var(--faint); }
  .x:hover { color: var(--ink); }
  .route span { flex: 1; min-width: 0; }
  .route span i { display: inline-block; width: 8px; height: 8px; margin-right: 7px; border-radius: 50%; background: var(--hue); }
  .shelf { position: absolute; z-index: 6; top: 42px; left: 96px; width: 340px; max-height: calc(100% - 60px); overflow: auto; padding: 4px 14px 8px; background: var(--panel); border: 2px solid var(--ink); }
  .shelf h4 { padding: 12px 0 4px; font: 700 12px var(--display); color: var(--sub); }
  .item { display: flex; align-items: center; border-top: 1px solid var(--line); }
  .load { flex: 1; min-width: 0; display: block; padding: 8px 4px; text-align: left; white-space: normal; }
  .load b, .load small { display: block; line-height: 1.45; }
  .load b { color: var(--ink); font-size: 13px; }
  .load small { color: var(--sub); }
  .load:hover { background: var(--lift); }
  .pull { position: absolute; z-index: 9; transform: translate(-50%, -150%); padding: 5px 10px; font-style: normal; color: #111; background: var(--hue); pointer-events: none; }
  .notice { position: absolute; z-index: 9; left: 50%; bottom: 118px; transform: translateX(-50%); max-width: min(460px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.45; }
  @media (max-width: 1000px) {
    .title { width: 120px; }
    .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (pointer: coarse) {
    select, .steep, .line button, .buttons button { height: 32px; }
    .grip { width: 34px; height: 34px; }
    .x { padding: 9px; }
    .hands { height: 128px; }
  }
  /* On a telephone: the voice, the keys, and below them what moves it. */
  @media (max-width: 600px) {
    .body { flex-direction: column; }
    .work { min-height: 0; }
    .grid { grid-template-columns: minmax(0, 1fr); }
    aside { width: auto; height: 34%; border-left: 0; border-top: 1px solid var(--line); }
    .shelf { left: 8px; right: 8px; width: auto; }
  }
</style>
