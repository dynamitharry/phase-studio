<script lang="ts">
  // The inside of a sampler: its pads, the sound on each of them, and what they play.
  import { onMount } from "svelte";
  import { ArrowLeft, AudioLines, Circle, Copy, Dices, Eraser, FolderOpen, Grid3x3, Library, Mic, MonitorSpeaker, Octagon, Piano, Redo2, Scissors, Square, Undo2, WandSparkles, X, ZoomIn, ZoomOut, ArrowLeftRight, VolumeX } from "lucide-svelte";
  import { own } from "../own.svelte";
  import { panel } from "../midi.svelte";
  import { far } from "../engine";
  import { drumSounds } from "../patch/modules";
  import { surface } from "../patch/canvas";
  import type { Ev } from "../patch/live";
  import Turn from "../patch/sound/Turn.svelte";
  import type { Dest } from "../patch/sound/voice";
  import { madeUp } from "../flip/record";
  import { listen, type Ear } from "../hum/ear";
  import { capture, type Capture } from "../takes/capture";
  import { pitchOf, seamless, together, type Stereo } from "../takes/wav";
  import { asItWas, awake, barsIn, beatFor, cutsAt, evenly, pitched, portion, raised, sortOf, strikesIn, stretched, type Sort, type Strike } from "./cut";
  import { fingers } from "./hand";
  import { FINE, PADS, STEPS, emptyKit, emptyPad, groups, hit, lasting, nextFree, padHex, padName, spans, straightened, swapped, swungAt, tidyHits, wayNames, ways, withPad, type Hit, type Kit, type Pad } from "./kit";
  import { kits } from "./ready";
  import { fromFile, heardAs, put, ready, shapeOf, type Heard } from "./store";

  let { kit, name, lead, level, tune, driven, status, undoable, redoable, set, turn, begin, end, undo, redo, close, place, time, events, renewed }: {
    kit: Kit;
    name: string;
    /** The pad that cables play, counted from 1. */
    lead: number;
    level: number;
    tune: number;
    driven: Record<string, string>;
    status: string;
    undoable: boolean;
    redoable: boolean;
    set: (k: Kit) => void;
    turn: (key: string, v: number) => void;
    begin: () => void;
    end: () => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    /** Where the song is, in bars, or -1 when it stands still. */
    place: () => number;
    time: () => { cps: number };
    events: () => { now: number; list: Ev[] };
    /** A sound has come under this name. */
    renewed: (name: string) => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let at = $state(Math.max(0, lead - 1)),
    keys = $state(false),
    notice = $state(""),
    busy = $state(""),
    shelf = $state(false),
    noticed: ReturnType<typeof setTimeout>;
  const pad = $derived(kit.pads[at]),
    bpm = () => time().cps * 240;
  const once = (next: Kit) => (begin(), set(next), end());
  const change = (more: Partial<Pad>) => set(withPad(kit, at, more));
  const choose = (more: Partial<Pad>) => once(withPad(kit, at, more));
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 6000);
  }
  /** Something that takes a moment. Only one at a time, and what goes wrong is said. */
  async function work(what: string, f: () => Promise<void>) {
    if (busy) return;
    busy = what;
    await new Promise((r) => setTimeout(r, 20));
    try {
      await f();
    } catch (e) {
      tell(e instanceof Error ? e.message : String(e));
    }
    busy = "";
  }

  // --- the sound on the pad ---------------------------------------------------------
  let heard = $state.raw<Heard>(),
    strikes = $state.raw<Strike[]>([]),
    lost = $state(false),
    view = $state.raw<[number, number]>([0, 1]);
  $effect(() => {
    const s = pad.sound;
    void own.names;
    heard = undefined;
    lost = false;
    strikes = [];
    view = [0, 1];
    if (!s) return;
    let gone = false;
    void heardAs(s).then((h) => {
      if (gone) return;
      heard = h;
      lost = !h;
      if (h) setTimeout(() => !gone && h.secs < 240 && (strikes = strikesIn(h.sides, h.rate)), 30);
    });
    return () => (gone = true);
  });
  $effect(() => ready(kit));
  /** A sound on a pad. Everything that was done to the last one is forgotten. */
  async function lay(sound: string, more: Partial<Pad> = {}, to = at, from = kit): Promise<Kit> {
    const h = await heardAs(sound);
    return { ...from, pads: from.pads.map((p, i) => (i === to ? { ...emptyPad(), level: p.sound ? p.level : 0.8, group: p.group, sound, secs: h ? +h.secs.toFixed(4) : 0, ...more } : p)) };
  }
  const roomFor = (k: Kit, near: number) => (k.pads[near].sound ? nextFree(k, near) : near);
  async function pick(sound: string) {
    if (!sound) return choose(emptyPad());
    once(await lay(sound, { name: drumSounds.map((r) => r[sound]).find(Boolean) ?? "" }));
    press("try", at, 0.9), lift("try");
  }
  async function take(files: Iterable<File>, onto = at) {
    await work("Reading the files…", async () => {
      let next = kit,
        to = onto,
        first = -1;
      const wrong: string[] = [];
      for (const file of files) {
        if (to < 0) {
          wrong.push("There is no empty pad left.");
          break;
        }
        try {
          const sound = await fromFile(file);
          renewed(sound);
          next = await lay(sound, { name: file.name.replace(/\.[^.]*$/, "").slice(0, 24) }, to, next);
          if (first < 0) first = to;
          to = nextFree(next, to);
        } catch (e) {
          wrong.push((e as Error).message);
        }
      }
      if (first >= 0) once(next), (at = first);
      if (wrong.length) tell(wrong.join(" "));
    });
  }
  function browse() {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aif,.aiff";
    input.onchange = () => void take([...(input.files ?? [])]);
    input.click();
  }

  // --- recording --------------------------------------------------------------------
  let ear = $state.raw<Ear>(),
    tape = $state.raw<Capture>(),
    /** It is another tab that is listened to, and not the microphone. */
    afar = $state(false),
    asking = $state(false),
    taken = $state(0);
  const LONGEST = 60;
  async function keepIt(sides: Float32Array[], rate: number, called: string) {
    const [a, b] = awake(sides, rate);
    let loud = 0;
    for (const s of sides) for (const v of s) loud = Math.max(loud, Math.abs(v));
    if (b - a < 0.03 || loud < 0.002) return tell("Nothing was heard. Try again, a little closer.");
    const sound = await put(raised(portion(sides, rate, a, b)), rate, called),
      to = roomFor(kit, at);
    renewed(sound);
    if (to < 0) return tell("It is kept among your own sounds, but there is no empty pad for it.");
    once(await lay(sound, { name: called }, to));
    at = to;
    press("try", to, 0.9), lift("try");
  }
  const called = (what: string) => {
    for (let i = 1; ; i++) if (!kit.pads.some((p) => p.name === `${what} ${i}`)) return `${what} ${i}`;
  };
  const shares = typeof navigator !== "undefined" && !!navigator.mediaDevices && "getDisplayMedia" in navigator.mediaDevices;
  async function record(screen = false) {
    if (ear) {
      const e = ear;
      ear = undefined;
      const x = await e.stop();
      return work("Keeping it…", async () => {
        const right = e.right();
        await keepIt(right ? [x, right] : [x], e.rate, called(afar ? "From a tab" : "Recording"));
      });
    }
    if (asking || tape) return;
    hand.silence();
    asking = true;
    try {
      const e = await listen(() => void record(), screen ? { screen, longest: 120 } : {});
      if (gone) return void e.stop();
      afar = screen;
      ear = e;
      if (screen) tell("Play it in the other tab now. What others have recorded belongs to them, so ask before you publish it.");
    } catch (e) {
      tell((e as Error).message);
    }
    asking = false;
  }
  async function resample() {
    if (tape) {
      const t = tape;
      tape = undefined;
      const r = await t.stop();
      return work("Keeping it…", async () => keepIt(await together([{ tape: r.master, from: 0, to: r.frames }], 0, Math.min(r.frames, LONGEST * r.rate)), r.rate, called("From the music")));
    }
    if (asking || ear) return;
    asking = true;
    try {
      const t = await capture(() => [], false, () => void resample(), () => {});
      if (gone) return void t.stop();
      tape = t;
    } catch (e) {
      tell((e as Error).message);
    }
    asking = false;
  }

  // --- cutting up -------------------------------------------------------------------
  let cutting = $state(false),
    how = $state<"struck" | 4 | 8 | 16>("struck"),
    fine = $state(0.6),
    loopBars = $state(1),
    asWas = $state(true);
  const cuts = $derived.by((): number[] => {
    if (!cutting || !heard) return [];
    const a = pad.from * heard.secs,
      b = pad.to * heard.secs;
    if (how !== "struck") return evenly(a, b, how);
    const inside = strikes.filter((s) => s.at >= a - 0.002 && s.at < b - 0.03);
    if (!inside.length) return [a];
    const all = cutsAt(inside, fine);
    // What is heard from the very beginning is cut there, and not a moment later.
    return all[0] - a < 0.06 ? [a, ...all.slice(1)] : all;
  });
  function openCut() {
    cutting = !cutting;
    if (cutting && heard) loopBars = barsIn((pad.to - pad.from) * heard.secs, bpm());
  }
  function cutUp() {
    if (!heard || !cuts.length) return;
    const a = pad.from * heard.secs,
      b = pad.to * heard.secs,
      base = { ...pad, span: 0, way: "once" as const, back: false, group: "A" as const },
      name = padName(pad, at).slice(0, 18);
    let next: Kit = { ...kit, pads: kit.pads.map((p, i) => (i < cuts.length ? { ...base, name: `${name} ${i + 1}`, from: cuts[i] / heard!.secs, to: (cuts[i + 1] ?? b) / heard!.secs } : p)) };
    if (asWas) next = { ...next, bars: loopBars, swing: 0, hits: asItWas(cuts, a, b, loopBars, cuts.map((_, i) => i)) };
    const many = cuts.length;
    once(next);
    at = 0;
    cutting = false;
    tell(`${many} ${many === 1 ? "piece" : "pieces"} on the pads.${asWas ? " The pattern plays them as they were, and follows the tempo of the song." : ""}`);
  }

  // --- what makes a new sound of it ---------------------------------------------------
  let fitBars = $state(1);
  async function remake(what: string, f: (sides: Float32Array[], h: Heard, cut: number[]) => Float32Array[] | undefined, more: Partial<Pad> = {}) {
    const h = heard;
    if (!h) return;
    await work(what, async () => {
      const a = pad.from * h.secs,
        b = pad.to * h.secs,
        made = f(portion(h.sides, h.rate, a, b), h, strikes.map((s) => s.at - a).filter((s) => s >= 0 && s < b - a));
      if (!made) return;
      const sound = await put(made, h.rate, padName(pad, at));
      renewed(sound);
      once(withPad(kit, at, { sound, name: padName(pad, at).slice(0, 24), secs: +(made[0].length / h.rate).toFixed(4), from: 0, to: 1, ...more }));
      press("try", at, 0.9), lift("try");
    });
  }
  const trim = () => remake("Cutting…", (s, h) => portion(s, h.rate, ...awake(s, h.rate)));
  const loudest = () => remake("Turning it up…", (s) => raised(s));
  const fit = () =>
    remake("Changing its length…", (s, h, cut) => {
      const by = (fitBars / time().cps) * (h.rate / s[0].length);
      if (by < 0.25 || by > 4) return void tell("That is too far from how long it is. Choose another number of bars.");
      return raised(stretched(s, h.rate, by, cut));
    }, { span: 0 });
  const keepLength = () => remake("Changing its pitch…", (s, h, cut) => raised(pitched(s, h.rate, pad.tune, cut)), { tune: 0 });
  const close_ = () =>
    remake("Closing the loop…", (s, h) => {
      const [l, r] = [s[0], s[1] ?? s[0]],
        long = Math.min(0.08, s[0].length / h.rate / 4),
        skip = Math.round(long * h.rate),
        done = seamless([l.slice(), r.slice()] as Stereo, skip, s[0].length, h.rate, long);
      return (s.length > 1 ? [...done] : [done[0]]).map((x) => x.slice(skip));
    }, { way: "round", span: 0 });
  function findNote() {
    if (!heard) return;
    const s = portion(heard.sides, heard.rate, pad.from * heard.secs, pad.to * heard.secs),
      note = pitchOf([s[0], s[1] ?? s[0]] as Stereo, heard.rate);
    if (note === undefined) return tell("It does not sound like one note. Choose the key that plays it as it is by ear instead.");
    choose({ root: +note.toFixed(2) });
    tell(`It sounds like ${noteName(note)}. Keys and notes from cables are in tune with the song now.`);
  }
  const noteName = (n: number) => {
    const k = Math.round(n),
      cents = Math.round((n - k) * 100);
    return ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][((k % 12) + 12) % 12] + (Math.floor(k / 12) - 1) + (Math.abs(cents) > 4 ? ` ${cents > 0 ? "+" : "−"}${Math.abs(cents)}` : "");
  };

  // --- kits ---------------------------------------------------------------------------
  async function load(i: number) {
    shelf = false;
    await work("Making the sounds…", async () => {
      const k = kits[i],
        rate = 44100,
        next = emptyKit(),
        sorts: Sort[] = [];
      for (const [j, m] of k.make(rate).entries()) {
        const sound = await put(m.sides, rate, `${k.name} ${m.name}`);
        renewed(sound);
        next.pads[j] = { ...emptyPad(), sound, name: m.name, secs: +(m.sides[0].length / rate).toFixed(4), ...m.pad };
        sorts.push(sortOf(m.sides, rate));
      }
      once({ ...next, bars: 2, swing: 0.16, hits: beatFor(sorts, 2, i * 7 + 3) });
      at = 0;
      if (status !== "Playing") tell("Press the pads, or Play to hear the beat.");
    });
  }
  async function loop() {
    shelf = false;
    await work("Making four bars…", async () => {
      const { sides, rate } = madeUp(44100),
        long = (16 * 60) / 88,
        sound = await put(raised(portion(sides, rate, 0, long)), rate, "Four bars"),
        to = roomFor(kit, at);
      renewed(sound);
      once(await lay(sound, { name: "Four bars" }, to < 0 ? at : to));
      if (to >= 0) at = to;
      cutting = true;
      loopBars = 4;
    });
  }
  let throws = 0;
  async function newBeat() {
    await work("Thinking of a beat…", async () => {
      const sorts = await Promise.all(kit.pads.map(async (p) => {
        const h = p.sound && !p.mute ? await heardAs(p.sound) : undefined;
        return h && sortOf(h.sides, h.rate, p.from * h.secs, p.to * h.secs);
      }));
      if (!sorts.some(Boolean)) return tell("Put a sound on a pad first.");
      once({ ...kit, hits: beatFor(sorts, kit.bars, (Date.now() + ++throws * 7919) | 0) });
    });
  }

  // --- by hand ------------------------------------------------------------------------
  const hand = fingers(() => level, () => tune);
  let down = $state.raw(new Set<string>()),
    carry = $state<"" | "move" | "copy">(""),
    arm = $state(false),
    timing = $state<"tight" | "loose" | "free">("tight"),
    low = $state(48);
  const flash = new Float32Array(PADS),
    /** What is held, and was pressed while the pattern was recorded. */
    going = new Map<string, { pad: number; up: number; force: number; at: number }>();
  let waiting: { h: Hit; due: number }[] = [],
    shown: { pad: number; at: number; rate: number } | undefined;
  /** Where the ear is in the pattern, counted in steps from the beginning of the song. */
  const stepNow = () => {
    const p = place();
    return p < 0 ? -1 : Math.max(0, p - far() * time().cps) * STEPS;
  };
  function press(id: string, i: number, force = 0.9, up = 0) {
    void hand.press(id, kit.pads[i], i, force, up);
    flash[i] = performance.now();
    shown = { pad: i, at: performance.now(), rate: 2 ** ((kit.pads[i].tune + tune + up) / 12) };
    const t = arm ? stepNow() : -1;
    if (t >= 0 && id !== "try") going.set(id, { pad: i, up, force, at: t });
  }
  function lift(id: string) {
    hand.lift(id);
    const g = going.get(id);
    if (!g) return;
    going.delete(id);
    const t = stepNow(),
      long = Math.max(0.5, t - g.at),
      whole = kit.bars * STEPS,
      how = { tight: 1, loose: 0.5, free: 0 }[timing],
      odd = Math.round(g.at) % 2 ? kit.swing * 0.5 : 0,
      to = straightened(g.at - odd, how);
    // It is put in once its place has gone by. Otherwise what was moved forward would be heard twice.
    waiting.push({ h: hit(((to % whole) + whole) % whole, g.pad, g.force, kit.pads[g.pad].way === "once" ? 1 : how === 1 ? Math.max(1, Math.round(long)) : long, g.up), due: to + 0.6 });
  }
  function settle(all = false) {
    const t = stepNow(),
      now = waiting.filter((w) => all || t < 0 || t >= w.due || t < w.due - 8);
    if (!now.length) return;
    waiting = waiting.filter((w) => !now.includes(w));
    once({ ...kit, hits: tidyHits([...kit.hits, ...now.map((w) => w.h)], kit.bars) });
  }
  const hold = (id: string) => (down = new Set([...down, id])),
    loose = (id: string) => (down = new Set([...down].filter((k) => k !== id)));
  function onPad(e: PointerEvent, i: number) {
    if (e.button) return;
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (carry && i !== at) {
      once(carry === "move" ? swapped(kit, at, i) : withPad(kit, i, { ...kit.pads[at] }));
      carry = "";
      at = i;
      return;
    }
    carry = "";
    at = i;
    const id = "f" + e.pointerId;
    // Nearer the top is harder.
    press(id, i, 0.55 + 0.45 * Math.max(0, Math.min(1, (b.bottom - e.clientY) / b.height / 0.75)));
    hold("p" + i);
  }
  const offPad = (e: PointerEvent, i: number) => (lift("f" + e.pointerId), loose("p" + i));
  const keyUnder = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-key]");
    if (!el) return;
    const b = el.getBoundingClientRect();
    return { n: +el.dataset.key!, force: 0.45 + 0.55 * Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)) };
  };
  const sliding = new Map<number, number>();
  function onKey(e: PointerEvent) {
    const k = keyUnder(e);
    if (!k || e.button) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    sliding.set(e.pointerId, k.n);
    strike("k" + k.n, k.n, k.force);
  }
  function slide(e: PointerEvent) {
    const was = sliding.get(e.pointerId),
      k = was === undefined ? undefined : keyUnder(e);
    if (!k || k.n === was) return;
    unstrike("k" + was, was!);
    sliding.set(e.pointerId, k.n);
    strike("k" + k.n, k.n, k.force);
  }
  function offKey(e: PointerEvent) {
    const was = sliding.get(e.pointerId);
    sliding.delete(e.pointerId);
    if (was !== undefined) unstrike("k" + was, was);
  }
  const strike = (id: string, n: number, force: number) => (press(id, at, force, n - Math.round(pad.root)), hold("n" + n));
  const unstrike = (id: string, n: number) => (lift(id), loose("n" + n));
  const CODES = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyA", "KeyS", "KeyD", "KeyF", "KeyQ", "KeyW", "KeyE", "KeyR", "Digit1", "Digit2", "Digit3", "Digit4"],
    LETTERS = "awsedftgyhujkolp";
  const typing = new Map<string, () => void>();
  function typed(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, textarea, select, dialog") || document.querySelector("dialog[open]")) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === "z") return void (e.preventDefault(), e.shiftKey ? redo() : undo());
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === "escape") {
      if (carry) carry = "";
      else if (shelf) shelf = false;
      else if (cutting) cutting = false;
      else close();
      return e.preventDefault();
    }
    if (keys) {
      const i = k.length === 1 ? LETTERS.indexOf(k) : -1;
      if (i < 0) return;
      e.preventDefault(), e.stopPropagation();
      if (typing.has(e.code)) return;
      const n = low + 12 + i,
        id = "t" + e.code;
      strike(id, n, 0.85);
      typing.set(e.code, () => unstrike(id, n));
      return;
    }
    const i = CODES.indexOf(e.code);
    if (i < 0) return;
    e.preventDefault(), e.stopPropagation();
    if (typing.has(e.code)) return;
    at = i;
    press("t" + i, i, 0.9), hold("p" + i);
    typing.set(e.code, () => (lift("t" + i), loose("p" + i)));
  }
  function untyped(e: KeyboardEvent) {
    typing.get(e.code)?.();
    typing.delete(e.code);
  }
  function silence() {
    hand.silence();
    going.clear();
    typing.clear();
    sliding.clear();
    down = new Set();
  }

  // --- pictures -----------------------------------------------------------------------
  let wave = $state<HTMLCanvasElement>(),
    grid = $state<HTMLCanvasElement>(),
    bank = $state<HTMLElement>(),
    gone = false;
  let shape: { of: Heard; from: number; to: number; many: number; data: Float32Array } | undefined;
  const grip = 12;
  const placed = (u: number, w: number) => ((u - view[0]) / (view[1] - view[0])) * w,
    found = (x: number, w: number) => view[0] + (x / w) * (view[1] - view[0]);
  function zoom(by: number, about = 0.5) {
    const wide = Math.max(0.002, Math.min(1, (view[1] - view[0]) * by)),
      mid = view[0] + (view[1] - view[0]) * about,
      a = Math.max(0, Math.min(1 - wide, mid - wide * about));
    view = [a, a + wide];
  }
  /** Close to the part that is played, or all of it. */
  const near = () => (view = view[1] - view[0] < 0.999 ? [0, 1] : [Math.max(0, pad.from - (pad.to - pad.from) * 0.15), Math.min(1, pad.to + (pad.to - pad.from) * 0.15)]);
  function onWheel(e: WheelEvent) {
    if (!heard) return;
    e.preventDefault();
    const b = wave!.getBoundingClientRect();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const by = Math.max(-view[0], Math.min(1 - view[1], (e.deltaX / b.width) * (view[1] - view[0])));
      view = [view[0] + by, view[1] + by];
    } else zoom(Math.exp(e.deltaY * 0.004), (e.clientX - b.left) / b.width);
  }
  function onWave(e: PointerEvent) {
    if (e.button || !heard || ear || tape) return;
    const el = e.currentTarget as HTMLElement,
      b = el.getBoundingClientRect(),
      x = e.clientX - b.left,
      a = placed(pad.from, b.width),
      z = placed(pad.to, b.width),
      was = { from: pad.from, to: pad.to },
      least = Math.min(1, 0.005 / heard.secs);
    const which = Math.abs(x - a) < grip && Math.abs(x - a) <= Math.abs(x - z) ? "from" : Math.abs(x - z) < grip ? "to" : x > a && x < z ? "both" : x <= a ? "from" : "to";
    let moved = false;
    el.setPointerCapture(e.pointerId);
    begin();
    // A place where something is struck holds on to the handle a little.
    const held = (u: number) => {
      const s = strikes.map((k) => k.at / heard!.secs).reduce((p, k) => (Math.abs(k - u) < Math.abs(p - u) ? k : p), -1);
      return s >= 0 && Math.abs(placed(s, b.width) - placed(u, b.width)) < 6 ? s : u;
    };
    const go = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      if (Math.abs(m.clientX - e.clientX) > 3) moved = true;
      if (!moved) return;
      const u = found(m.clientX - b.left, b.width),
        by = u - found(x, b.width);
      if (which === "both") {
        const by_ = Math.max(-was.from, Math.min(1 - was.to, by));
        change({ from: +(was.from + by_).toFixed(6), to: +(was.to + by_).toFixed(6) });
      } else if (which === "from") change({ from: +Math.max(0, Math.min(pad.to - least, held(u))).toFixed(6) });
      else change({ to: +Math.min(1, Math.max(pad.from + least, held(u))).toFixed(6) });
    };
    const done = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", done);
      el.removeEventListener("pointercancel", done);
      end();
      press("w", at, 0.9), lift("w");
    };
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", done);
    el.addEventListener("pointercancel", done);
  }

  // The pattern. With the keys open it is the notes of one pad, and otherwise a row for each pad.
  const REACH = 12,
    SIDE = 86;
  let spot = $state.raw({ row: 0, step: 0 }),
    focused = $state(false);
  const rows = $derived(keys ? Array.from({ length: REACH * 2 + 1 }, (_, i) => REACH - i) : Array.from({ length: PADS }, (_, i) => i)),
    rowOf = (h: Hit) => (keys ? (h.pad === at ? REACH - h.up : -1) : h.pad),
    steps = $derived(kit.bars * STEPS);
  const madeAt = (row: number, step: number, force = 1, long = 1) => hit(step, keys ? at : row, force, long, keys ? REACH - row : 0);
  function onGrid(e: PointerEvent) {
    if (e.button) return;
    const el = e.currentTarget as HTMLElement,
      b = el.getBoundingClientRect(),
      cw = (b.width - SIDE) / steps,
      rh = b.height / rows.length,
      rowAt = (y: number) => Math.max(0, Math.min(rows.length - 1, Math.floor((y - b.top) / rh))),
      row = rowAt(e.clientY),
      x = e.clientX - b.left - SIDE;
    if (x < 0) {
      if (!keys) at = row;
      const id = "g" + e.pointerId,
        over = () => (lift(id), el.removeEventListener("pointerup", over), el.removeEventListener("pointercancel", over));
      el.setPointerCapture(e.pointerId);
      el.addEventListener("pointerup", over), el.addEventListener("pointercancel", over);
      return press(id, keys ? at : row, 0.9, keys ? REACH - row : 0);
    }
    const t = x / cw,
      was = kit.hits,
      on = was.filter((h) => rowOf(h) === row && t >= swungAt(h.at, kit.swing) - 0.1 && t < swungAt(h.at, kit.swing) + Math.max(1, h.long)).at(-1);
    if (!keys) at = row;
    if (!on && !kit.pads[keys ? at : row].sound) return tell("There is no sound on that pad yet.");
    el.setPointerCapture(e.pointerId);
    begin();
    let list = was,
      way = "",
      mark = Math.floor(t);
    spot = { row, step: mark };
    if (!on) {
      list = [...was, madeAt(row, mark)];
      set({ ...kit, hits: tidyHits(list, kit.bars) });
      if (status !== "Playing") press("g", keys ? at : row, 0.9, keys ? REACH - row : 0), lift("g");
    }
    const go = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      const dx = m.clientX - e.clientX,
        dy = m.clientY - e.clientY;
      if (!way && Math.hypot(dx, dy) > 5) way = on && Math.abs(dy) > Math.abs(dx) ? "force" : on || keys ? "long" : "paint";
      if (way === "force") set({ ...kit, hits: tidyHits(was.map((h) => (h === on ? { ...h, force: on!.force - dy / 90 } : h)), kit.bars) });
      if (way === "long") {
        const long = Math.max(0.5, Math.round((on?.long ?? 1) + dx / cw));
        set({ ...kit, hits: tidyHits(on ? was.map((h) => (h === on ? { ...h, long } : h)) : [...was, madeAt(row, mark, 1, long)], kit.bars) });
      }
      if (way === "paint") {
        const s = Math.max(0, Math.min(steps - 1, Math.floor((m.clientX - b.left - SIDE) / cw)));
        for (let k = Math.min(s, mark); k <= Math.max(s, mark); k++) if (!list.some((h) => rowOf(h) === row && Math.round(h.at) === k)) list = [...list, madeAt(row, k)];
        mark = s;
        set({ ...kit, hits: tidyHits(list, kit.bars) });
      }
    };
    const done = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", done);
      el.removeEventListener("pointercancel", done);
      if (on && !way && m.type === "pointerup") set({ ...kit, hits: was.filter((h) => h !== on) });
      end();
    };
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", done);
    el.addEventListener("pointercancel", done);
  }
  const spotSays = $derived.by(() => {
    const h = kit.hits.find((h) => rowOf(h) === spot.row && Math.round(h.at) === spot.step),
      what = keys ? noteName(Math.round(pad.root) + REACH - spot.row) : padName(kit.pads[spot.row] ?? pad, spot.row);
    return `${what}, bar ${Math.floor(spot.step / STEPS) + 1}, step ${(spot.step % STEPS) + 1}: ${h ? Math.round(h.force * 100) + "%" : "nothing"}`;
  });
  function onGridKey(e: KeyboardEvent) {
    const by = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (by) {
      spot = { row: Math.max(0, Math.min(rows.length - 1, spot.row + by[0])), step: (spot.step + by[1] + steps) % steps };
      if (!keys) at = spot.row;
    } else if (e.key === "Enter" || e.key === "Delete" || e.key === "Backspace") {
      const here = kit.hits.filter((h) => rowOf(h) === spot.row && Math.round(h.at) === spot.step);
      if (here.length) once({ ...kit, hits: kit.hits.filter((h) => !here.includes(h)) });
      else if (e.key === "Enter" && kit.pads[keys ? at : spot.row].sound) once({ ...kit, hits: tidyHits([...kit.hits, madeAt(spot.row, spot.step)], kit.bars) });
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  $effect(() => {
    void keys;
    spot = { row: keys ? REACH : at, step: 0 };
  });

  onMount(() => {
    let frame = 0;
    const style = getComputedStyle(wave!),
      ink = style.getPropertyValue("--ink").trim() || "#f4f2fb",
      dim = style.getPropertyValue("--sub").trim() || "#9a98a8",
      line = style.getPropertyValue("--line").trim() || "#2a2b33";
    const drawWave = (c: CanvasRenderingContext2D, w: number, h: number, now: number) => {
      const hue = padHex[at],
        live = ear ?? tape;
      if (ear || tape) {
        taken = live!.seconds;
        const many = Math.floor(w / 3);
        c.fillStyle = "#ff4b4b";
        if (ear) {
          const x = ear.last(Math.round(ear.rate * 4)),
            each = (ear.rate * 4) / many,
            pad_ = many - Math.ceil(x.length / each);
          for (let i = 0; i < many; i++) {
            let top = 0;
            for (let k = Math.floor((i - pad_) * each); k < (i - pad_ + 1) * each; k += 8) top = Math.max(top, Math.abs(x[k] ?? 0));
            c.fillRect(i * 3, h / 2 - top * (h / 2 - 4) - 0.5, 2, top * (h - 8) + 1);
          }
        } else for (let i = 0; i < many; i++) c.fillRect(i * 3, h / 2 - 1, 2, i / many < ((now / 1500) % 1) ? 3 : 1);
        return;
      }
      if (!heard) {
        c.fillStyle = dim;
        c.font = "13px " + (style.fontFamily || "sans-serif");
        c.textAlign = "center";
        c.fillText(!pad.sound ? "An empty pad. Record something, or drop a sound here." : lost ? "This sound is not in this browser." : "Reading the sound…", w / 2, h / 2);
        return;
      }
      const many = Math.round(w);
      if (!shape || shape.of !== heard || shape.from !== view[0] || shape.to !== view[1] || shape.many !== many) shape = { of: heard, from: view[0], to: view[1], many, data: shapeOf(heard, many, view[0], view[1]) };
      const a = placed(pad.from, w),
        b = placed(pad.to, w);
      c.fillStyle = hue;
      c.globalAlpha = 0.13;
      c.fillRect(a, 0, b - a, h);
      for (let x = 0; x < many; x++) {
        const lo = shape.data[x * 2],
          hi = shape.data[x * 2 + 1];
        c.globalAlpha = x >= a && x <= b ? 1 : 0.28;
        c.fillRect(x, h / 2 - hi * (h / 2 - 12), 1, Math.max(1, (hi - lo) * (h / 2 - 12)));
      }
      c.globalAlpha = 1;
      // The parts that other pads play of the same recording.
      kit.pads.forEach((p, i) => {
        if (i === at || p.sound !== pad.sound || cutting) return;
        c.fillStyle = padHex[i];
        c.fillRect(placed(p.from, w), h - 4, Math.max(2, placed(p.to, w) - placed(p.from, w) - 1), 3);
      });
      if (cutting)
        cuts.forEach((t, i) => {
          const x = placed(t / heard!.secs, w);
          c.fillStyle = padHex[i % PADS];
          c.fillRect(x, 0, 2, h);
          c.fillRect(x, 0, 18, 15);
          c.fillStyle = "#000";
          c.font = "700 10px " + (style.fontFamily || "sans-serif");
          c.textAlign = "center";
          c.fillText(String(i + 1), x + 9, 11);
        });
      c.fillStyle = ink;
      for (const [x, side] of [[a, 1], [b, -1]]) {
        c.fillRect(x - 1, 0, 2, h);
        c.beginPath();
        c.moveTo(x, h / 2 - 9), c.lineTo(x + 9 * side, h / 2), c.lineTo(x, h / 2 + 9);
        c.fill();
      }
      // Where it is heard at this moment, in the pattern or under a finger.
      const long = (pad.to - pad.from) * heard.secs,
        heads: { since: number; rate: number }[] = [];
      if (shown?.pad === at) heads.push({ since: (now - shown.at) / 1000, rate: shown.rate });
      const { now: t, list } = events();
      if (t >= 0) for (const e of list) if (e.v?.color === padHex[at] && e.s <= t) heads.push({ since: (t - e.s) / time().cps, rate: 2 ** ((Number(e.v.note ?? 36) - 36) / 12) });
      for (const k of heads) {
        const rate = pad.span ? (long * time().cps) / pad.span : k.rate;
        let u = (k.since * rate) / long;
        if (pad.way === "round" && down.size) u %= 1;
        if (u < 0 || u > 1) continue;
        c.fillRect(placed(pad.from + (pad.back ? 1 - u : u) * (pad.to - pad.from), w) - 0.5, 0, 1.5, h);
      }
    };
    const drawGrid = (c: CanvasRenderingContext2D, w: number, h: number) => {
      const cw = (w - SIDE) / steps,
        rh = h / rows.length,
        p = place(),
        t = p < 0 ? -1 : (p % kit.bars) * STEPS;
      c.font = "11px " + (style.fontFamily || "sans-serif");
      c.textAlign = "left";
      c.textBaseline = "middle";
      rows.forEach((r, i) => {
        const mine = keys ? r === 0 : i === at,
          black = keys && [1, 3, 6, 8, 10].includes((((Math.round(pad.root) + r) % 12) + 12) % 12);
        c.fillStyle = mine ? "#ffffff14" : i % 2 || black ? "#ffffff05" : "#ffffff0a";
        c.fillRect(0, i * rh, w, rh - 1);
        c.fillStyle = keys ? padHex[at] : padHex[i];
        c.globalAlpha = !keys && !kit.pads[i].sound ? 0.2 : 1;
        c.fillRect(0, i * rh, 3, rh - 1);
        c.fillStyle = mine ? ink : dim;
        c.fillText((keys ? noteName(Math.round(pad.root) + r) : kit.pads[i].sound ? padName(kit.pads[i], i) : "–").slice(0, 12), 9, i * rh + rh / 2);
        c.globalAlpha = 1;
      });
      for (let s = 0; s <= steps; s += steps > 64 ? 4 : 1) {
        c.fillStyle = s % STEPS === 0 ? "#ffffff40" : s % 4 === 0 ? "#ffffff24" : line;
        c.fillRect(SIDE + s * cw, 0, 1, h);
      }
      for (const n of kit.hits) {
        const i = rowOf(n);
        if (i < 0 || i >= rows.length) continue;
        const from = swungAt(n.at, kit.swing),
          on = t >= from && t < from + Math.max(1, n.long),
          long = kit.pads[n.pad].way === "once" && !keys ? Math.min(1, n.long) : n.long,
          tall = (rh - 3) * (0.3 + 0.7 * n.force);
        c.globalAlpha = kit.pads[n.pad].mute || !kit.pads[n.pad].sound ? 0.25 : 1;
        c.fillStyle = on ? "#fff" : padHex[n.pad];
        c.fillRect(SIDE + from * cw + 1, i * rh + rh - 2 - tall, Math.max(2, long * cw - 2), tall);
        c.globalAlpha = 1;
      }
      if (focused) {
        c.strokeStyle = ink;
        c.lineWidth = 2;
        c.strokeRect(SIDE + spot.step * cw + 1, spot.row * rh + 1, Math.max(4, cw - 2), rh - 3);
      }
      if (t >= 0) {
        c.fillStyle = ink;
        c.fillRect(SIDE + t * cw, 0, 1.5, h);
      }
    };
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      if (waiting.length) settle();
      for (const [el, f] of [[wave, drawWave], [grid, drawGrid]] as const) if (el?.clientWidth) f(surface(el, el.clientWidth, el.clientHeight, Math.min(2, devicePixelRatio)), el.clientWidth, el.clientHeight, now);
      if (!bank) return;
      const lit = Array.from(flash, (t) => Math.max(0, 1 - (now - t) / 260)),
        { now: t, list } = events();
      if (t >= 0) for (const e of list) {
        const i = padHex.indexOf(e.v?.color),
          since = (t - e.s) / time().cps;
        if (i >= 0 && since >= 0) lit[i] = Math.max(lit[i], 1 - since / 0.26);
      }
      for (let i = 0; i < PADS; i++) (bank.children[i] as HTMLElement | undefined)?.style.setProperty("--lit", lit[+(bank.children[i] as HTMLElement).dataset.pad!].toFixed(2));
    };
    frame = requestAnimationFrame(paint);
    // A keyboard or a box with pads plays this for as long as it is open.
    const was = panel.note,
      midiOn = new Map<number, () => void>();
    panel.note = (n, force) => {
      midiOn.get(n)?.();
      midiOn.delete(n);
      if (!force) return true;
      const id = "m" + n;
      if (keys) strike(id, n, force), midiOn.set(n, () => unstrike(id, n));
      else {
        const i = (((n - 36) % PADS) + PADS) % PADS;
        at = i;
        press(id, i, force), hold("p" + i);
        midiOn.set(n, () => (lift(id), loose("p" + i)));
      }
      return true;
    };
    const hidden = () => document.hidden && silence();
    addEventListener("blur", silence);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      panel.note = was;
      if (waiting.length) settle(true);
      silence();
      void ear?.stop();
      void tape?.stop();
      removeEventListener("blur", silence);
      document.removeEventListener("visibilitychange", hidden);
    };
  });

  const secs = (v: number) => (v < 1 ? Math.round(v * 1000) + " ms" : +v.toFixed(2) + " s"),
    knob = (label: string, full: string, more: Partial<Dest>): Dest => ({ key: "", label, full, min: 0, max: 1, step: 0.01, group: "", start: 0, show: (v: number) => Math.round(v * 100) + "%", ...more }) as Dest;
  const long = $derived(heard?.secs || pad.secs || 1);
  const dials = $derived<[keyof Pad, Dest][]>([
    ["tune", knob("tune", "tune of the pad", { min: -24, max: 24, step: pad.tune % 1 ? 0.01 : 1, show: (v) => (v > 0 ? "+" : "") + +v.toFixed(2) + " st" })],
    ["level", knob("level", "level of the pad", {})],
    ["pan", knob("place", "place between left and right", { show: (v) => (Math.abs(v - 0.5) < 0.005 ? "middle" : v < 0.5 ? `left ${Math.round((0.5 - v) * 200)}` : `right ${Math.round((v - 0.5) * 200)}`) })],
    ["attack", knob("comes in", "how slowly it comes in", { max: 2, show: (v) => (v ? secs(v) : "at once") })],
    ["fade", knob(pad.way === "once" ? "dies away" : "rings on", pad.way === "once" ? "how fast it dies away" : "how long it rings when it is let go", { max: 4, show: (v) => (v ? secs(v) : pad.way === "once" ? "not before its end" : "not at all") })],
    ["tone", knob("tone", "tone, dark to the left and thin to the right", { min: -1, max: 1, show: (v) => (Math.abs(v) < 0.006 ? "open" : v < 0 ? `dark ${Math.round(-v * 100)}` : `thin ${Math.round(v * 100)}`) })],
    ["bite", knob("bite", "how sharp the tone is", {})],
    ["grit", knob("grit", "grit, as from an old sampler", { show: (v) => (v ? Math.round(v * 100) + "%" : "clean") })],
  ]);
  const white = (n: number) => ![1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
  const board = $derived.by(() => {
    const out: { n: number; x: number; white: boolean }[] = [];
    let x = 0;
    for (let n = low; n <= low + 24; n++) (out.push({ n, x, white: white(n) }), white(n) && x++);
    return { keys: out, many: x };
  });
  const spanName = (v: number) => (v ? (v < 1 ? "1/" + 1 / v + " bar" : v + (v === 1 ? " bar" : " bars")) : "As it is");
  const order = [12, 13, 14, 15, 8, 9, 10, 11, 4, 5, 6, 7, 0, 1, 2, 3];
  const many = $derived(kit.pads.filter((p) => p.sound).length);
</script>

<svelte:window onkeydown={typed} onkeyup={untyped} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="lab"
  data-lab="sampler"
  ondragover={(e) => (e.preventDefault(), e.stopPropagation())}
  ondrop={(e) => {
    e.preventDefault();
    e.stopPropagation();
    const on = (e.target as Element).closest<HTMLElement>("[data-pad]")?.dataset.pad;
    if (e.dataTransfer?.files.length) void take([...e.dataTransfer.files], on === undefined ? roomFor(kit, at) : +on);
  }}
>
  <header>
    <button class="back" onclick={close}><ArrowLeft />Patch</button>
    <b class="title">{name}</b>
    <button class={["rec", { on: !!ear && !afar }]} aria-pressed={!!ear && !afar} disabled={!!tape || (!!ear && afar) || asking || !!busy} title="Record something with the microphone, onto the pad or the next one that is empty" onclick={() => record()}>{#if ear && !afar}<Square />Stop {taken.toFixed(1)} s{:else}<Mic />Record{/if}</button>
    <button class={["rec", { on: !!tape }]} aria-pressed={!!tape} disabled={!!ear || asking || !!busy} title="Record what Phase plays, onto a pad" onclick={resample}>{#if tape}<Square />Stop {taken.toFixed(1)} s{:else}<AudioLines />From the music{/if}</button>
    {#if shares}<button class={["rec", { on: !!ear && afar }]} aria-pressed={!!ear && afar} disabled={!!tape || (!!ear && !afar) || asking || !!busy} title="Record what another tab plays, or the whole computer where the browser allows it. You choose which" onclick={() => record(true)}>{#if ear && afar}<Square />Stop {taken.toFixed(1)} s{:else}<MonitorSpeaker />From a tab{/if}</button>{/if}
    <button title="Sounds from this device, one on each pad. You can also drop them here" disabled={!!busy} onclick={browse}><FolderOpen />Files</button>
    <button aria-expanded={shelf} disabled={!!busy} onclick={() => (shelf = !shelf)}><Library />Kits</button>
    <span class="grow"></span>
    {#if busy}<small class="busy" role="status">{busy}</small>{/if}
    <button aria-label="Undo" title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button aria-label="Redo" title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    <button class="stop" title="Silence everything that is played by hand" onclick={silence}><Octagon />Silence</button>
  </header>
  <div class="body">
    <section class="hands">
      <div class="strip">
        <div class="switch" role="group" aria-label="Play">
          <button aria-pressed={!keys} title="Sixteen sounds" onclick={() => (silence(), (keys = false))}><Grid3x3 />Pads</button>
          <button aria-pressed={keys} title="One sound as a melody" onclick={() => (silence(), (keys = true), (low = Math.max(0, Math.round(pad.root / 12) * 12 - 12)))}><Piano />Keys</button>
        </div>
        {#if keys}
          <button aria-label="Lower" title="An octave down" disabled={low <= 11} onclick={() => (silence(), (low -= 12))}>−</button>
          <button aria-label="Higher" title="An octave up" disabled={low >= 84} onclick={() => (silence(), (low += 12))}>+</button>
        {:else}
          <button aria-pressed={carry === "copy"} disabled={!pad.sound} title="Copy this pad: press this, and then the pad it is to lie on" aria-label="Copy the pad" onclick={() => (carry = carry === "copy" ? "" : "copy")}><Copy /></button>
          <button aria-pressed={carry === "move"} title="Change places: press this, and then the other pad" aria-label="Change places with another pad" onclick={() => (carry = carry === "move" ? "" : "move")}><ArrowLeftRight /></button>
          <button aria-pressed={pad.mute} disabled={!pad.sound} title="Keep the pad silent in the pattern" aria-label="Mute the pad" onclick={() => choose({ mute: !pad.mute })}><VolumeX /></button>
          <button disabled={!pad.sound} title="Take the sound off the pad" aria-label="Empty the pad" onclick={() => choose(emptyPad())}><X /></button>
        {/if}
      </div>
      {#if keys}
        <div class="keys" role="group" aria-label="Keyboard. A to P on a computer keyboard" style:--many={board.many} style:--hue={padHex[at]} onpointerdown={onKey} onpointermove={slide} onpointerup={offKey} onpointercancel={offKey}>
          {#each board.keys as k (k.n)}
            <i class={[k.white ? "white" : "black", { down: down.has("n" + k.n), root: k.n === Math.round(pad.root) }]} data-key={k.n} style:--x={k.x}></i>
          {/each}
        </div>
      {:else}
        <div class={["bank", { carry: !!carry }]} bind:this={bank}>
          {#each order as i (i)}
            {const p = $derived(kit.pads[i])}
            <button
              class={["pad", { on: i === at, full: !!p.sound, mute: p.mute, down: down.has("p" + i) }]}
              data-pad={i}
              aria-label={`Pad ${i + 1}, ${p.sound ? padName(p, i) : "empty"}`}
              aria-pressed={i === at}
              style:--hue={padHex[i]}
              onpointerdown={(e) => onPad(e, i)}
              onpointerup={(e) => offPad(e, i)}
              onpointercancel={(e) => offPad(e, i)}
              onclick={(e) => { if (!e.detail) (at = i), press("try", i, 0.9), lift("try"); }}
            ><span>{p.sound ? padName(p, i) : ""}</span><small>{i + 1}</small></button>
          {/each}
        </div>
      {/if}
      <p class="hint">
        {#if carry}Now press the pad that it is to {carry === "copy" ? "lie on" : "change places with"}.
        {:else if keys}{padName(pad, at)} as a melody. The key with a dot plays it as it is.
        {:else}Z X C V is the lowest row on a computer keyboard, and 1 2 3 4 the highest.{/if}
      </p>
    </section>
    <section class="sound" style:--accent={padHex[at]}>
      <div class="strip">
        <i class="chip"></i>
        <input class="title" aria-label="Name of the pad" maxlength="24" disabled={!pad.sound} value={padName(pad, at)} onchange={(e) => choose({ name: e.currentTarget.value.trim().slice(0, 24) })} />
        <select aria-label="Sound on the pad" value={pad.sound} onchange={(e) => void pick(e.currentTarget.value)}>
          <option value="">No sound</option>
          {#if pad.sound && !own.names.includes(pad.sound) && !drumSounds.some((r) => pad.sound in r)}<option value={pad.sound}>{pad.sound.replace(/^own_/, "").replaceAll("_", " ")}{lost ? " (missing)" : ""}</option>{/if}
          {#if own.names.length}<optgroup label="Your own">{#each own.names as s (s)}<option value={s}>{s.replace(/^own_/, "").replaceAll("_", " ")}</option>{/each}</optgroup>{/if}
          <optgroup label="Drums">{#each [...new Map(drumSounds.flatMap((r) => Object.entries(r)).filter(([k]) => !k.startsWith("syn:")))] as [s, say] (s)}<option value={s}>{say}</option>{/each}</optgroup>
        </select>
        <span class="grow"></span>
        <button aria-label="See more of it" title="See more of it" disabled={!heard} onclick={() => zoom(2)}><ZoomOut /></button>
        <button aria-label="See it closer" title="See it closer. The wheel does it too" disabled={!heard} onclick={() => zoom(0.5)}><ZoomIn /></button>
        <button disabled={!heard} title="Close to the part that is played, or all of it" onclick={near}>{view[1] - view[0] < 0.999 ? "All of it" : "The part"}</button>
        <button aria-pressed={cutting} disabled={!heard} title="Put the pieces of this sound on a pad each" onclick={openCut}><Scissors />Cut up</button>
      </div>
      <canvas class="wave" bind:this={wave} title={heard ? "Drag the handles to choose what is played. They hold on to where something is struck" : ""} onpointerdown={onWave} onwheel={onWheel}></canvas>
      {#if cutting}
        <div class="cut" role="group" aria-label="Cut up">
          <div class="switch" role="group" aria-label="Where to cut">
            <button aria-pressed={how === "struck"} onclick={() => (how = "struck")}>Where it is struck</button>
            {#each [4, 8, 16] as const as n (n)}<button aria-pressed={how === n} onclick={() => (how = n)}>{n} equal</button>{/each}
          </div>
          {#if how === "struck"}<label>fewer<input type="range" min="0" max="1" step="0.01" aria-label="How many pieces" bind:value={fine} />more</label>{/if}
          <label><input type="checkbox" bind:checked={asWas} />Play it as it was, over
            <select aria-label="How many bars it is" disabled={!asWas} bind:value={loopBars}>{#each [1, 2, 4, 8] as n (n)}<option value={n}>{n} {n === 1 ? "bar" : "bars"}</option>{/each}</select>
          </label>
          <button class="do" onclick={cutUp}>Put {cuts.length} on the pads</button>
        </div>
      {/if}
      <div class={["knobs", { idle: !pad.sound }]}>
        {#each dials as [key, d] (key)}
          <Turn {d} value={pad[key] as number} {begin} change={(v) => change({ [key]: v })} {end} />
        {/each}
        <Turn d={knob("starts", "where it starts", { max: +long.toFixed(3), step: 0.001, show: secs })} value={+(pad.from * long).toFixed(4)} {begin} change={(v) => change({ from: Math.max(0, Math.min(pad.to - 0.00001, v / long)) })} {end} />
        <Turn d={knob("ends", "where it ends", { max: +long.toFixed(3), step: 0.001, show: secs })} value={+(pad.to * long).toFixed(4)} {begin} change={(v) => change({ to: Math.min(1, Math.max(pad.from + 0.00001, v / long)) })} {end} />
      </div>
      <div class={["strip", "ways", { idle: !pad.sound }]}>
        <label>plays <select aria-label="How it is played" value={pad.way} onchange={(e) => choose({ way: e.currentTarget.value as Pad["way"] })}>{#each ways as w (w)}<option value={w}>{wayNames[w]}</option>{/each}</select></label>
        <label title="What is silenced when this pad is struck. An open hat is silenced by a shut one in the same group">silences <select aria-label="What it silences" value={pad.group} onchange={(e) => choose({ group: e.currentTarget.value as Pad["group"] })}>{#each groups as g (g)}<option value={g}>{g.length === 1 ? "group " + g : g}</option>{/each}</select></label>
        <label title="As long as this, whatever the tempo is. The pitch goes along">lasts <select aria-label="How long it lasts" value={pad.span} onchange={(e) => choose({ span: +e.currentTarget.value })}>{#each spans as s (s)}<option value={s}>{spanName(s)}</option>{/each}</select></label>
        <button aria-pressed={pad.back} onclick={() => choose({ back: !pad.back })}>Backwards</button>
      </div>
      <details class="make">
        <summary><WandSparkles />Make a new sound of it</summary>
        <div class="strip">
          <button disabled={!heard || !!busy} title="Without the quiet before and after, and without what lies outside the handles" onclick={trim}>Cut away the rest</button>
          <button disabled={!heard || !!busy} title="As loud as it can be" onclick={loudest}>As loud as it can be</button>
          <span class="two"><button disabled={!heard || !!busy} title="Another length, and the same pitch" onclick={fit}>Make it last</button><select aria-label="Bars to last" bind:value={fitBars}>{#each [0.25, 0.5, 1, 2, 4, 8] as n (n)}<option value={n}>{spanName(n)}</option>{/each}</select></span>
          <button disabled={!heard || !!busy || !pad.tune} title="Keeps the tune you have chosen, and gives it back the length it had" onclick={keepLength}>Tune it, keep its length</button>
          <button disabled={!heard || !!busy} title="So that it goes round without a click" onclick={close_}>Close the loop</button>
          <button disabled={!heard || !!busy} title="Listens for which note it is, so that melodies are in tune. It is {noteName(pad.root)} now" onclick={findNote}>Find its note</button>
        </div>
        <p class="hint">The sound you had is still among your own sounds.</p>
      </details>
    </section>
  </div>
  <section class="pattern">
    <div class="strip">
      <button class={["rec", { on: arm }]} aria-pressed={arm} title="What you play on the pads or the keys is put in the pattern" onclick={() => (arm && settle(true), (arm = !arm), arm && status !== "Playing" && tell("Press Play, and play along. What you play stays in the pattern."))}><Circle />Record what I play</button>
      <label>timing <select aria-label="Timing" bind:value={timing}><option value="tight">On the steps</option><option value="loose">Halfway there</option><option value="free">As I play it</option></select></label>
      <label>length <select aria-label="Length of the pattern" value={kit.bars} onchange={(e) => once(lasting(kit, +e.currentTarget.value))}>{#each [1, 2, 4, 8] as n (n)}<option value={n}>{n} {n === 1 ? "bar" : "bars"}</option>{/each}</select></label>
      <div class="swing"><Turn d={knob("swing", "swing", { max: 0.6 })} value={kit.swing} {begin} change={(v) => set({ ...kit, swing: v })} {end} /></div>
      <button disabled={!many || !!busy} title="A beat for the sounds that are here. The darkest becomes the kick" onclick={newBeat}><Dices />New beat</button>
      <button disabled={!kit.hits.length} title={keys ? "Take away what this pad plays" : "Take away all hits"} onclick={() => once({ ...kit, hits: keys ? kit.hits.filter((h) => h.pad !== at) : [] })}><Eraser />Clear</button>
      <span class="grow"></span>
      <label title="Notes and rhythms that you connect in Patch play this pad">cables play <select aria-label="The pad that cables play" value={lead} onchange={(e) => (begin(), turn("lead", +e.currentTarget.value), end())}>{#each kit.pads as p, i (i)}<option value={i + 1}>{i + 1}{p.sound ? " " + padName(p, i) : ""}</option>{/each}</select></label>
      <div class="swing"><Turn d={knob("level", "level of the sampler", {})} value={level} driven={driven.level ?? ""} {begin} change={(v) => turn("level", v)} {end} /></div>
    </div>
    <div class="roll">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_interactive_element_to_noninteractive_role -->
      <canvas bind:this={grid} data-hits={kit.hits.length} tabindex="0" role="application" aria-label="Pattern. Arrows move, Enter puts a hit in or takes it away" aria-describedby="sampler-spot" title="Tap for a hit, and again to take it away. Drag it up or down for how hard, and sideways for how long" onfocus={(e) => (focused = e.currentTarget.matches(":focus-visible"))} onblur={() => (focused = false)} onpointerdown={onGrid} onkeydown={onGridKey}></canvas>
      <span id="sampler-spot" class="unseen" aria-live="polite">{focused ? spotSays : ""}</span>
    </div>
  </section>
  {#if shelf}
    <div class="shelf" role="dialog" aria-label="Kits">
      <div class="top"><h3>Ready to play</h3><button aria-label="Close" onclick={() => (shelf = false)}><X /></button></div>
      {#each kits as k, i (k.name)}<button class="load" onclick={() => load(i)}><b>{k.name}</b><small>{k.says}. All sixteen pads and a beat.</small></button>{/each}
      <button class="load" onclick={loop}><b>Four bars to cut up</b><small>Drums, keys and a horn that nobody has recorded, on a pad of its own.</small></button>
      <button class="load" onclick={() => ((shelf = false), once(emptyKit()))}><b>Empty</b><small>Sixteen empty pads and no pattern.</small></button>
      <p class="hint">Undo brings back what you had.</p>
    </div>
  {/if}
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
  .title { padding: 0 14px; font: 750 16px var(--display); color: var(--ink); }
  .rec :global(svg) { color: #ff4b4b; }
  .rec.on { color: #fff; background: #c81e2c; }
  .rec.on :global(svg) { color: #fff; }
  .grow { flex: 1; }
  .busy { padding: 0 10px; color: var(--sub); }
  .stop { color: var(--bad); }
  .switch { display: flex; border: 1px solid var(--edge); }
  .switch button { height: 26px; padding: 0 10px; white-space: nowrap; }
  .body { flex: 1 1 auto; min-height: 0; display: flex; }
  .strip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 36px; }
  .strip > button, .two > button { height: 28px; padding: 0 9px; border: 1px solid var(--edge); }
  .strip label, .cut label { display: flex; align-items: center; gap: 6px; color: var(--sub); }
  select { height: 28px; min-width: 0; max-width: 180px; padding: 0 20px 0 8px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .hands { display: flex; flex-direction: column; flex: 0 0 auto; width: clamp(250px, 32vw, 400px); padding: 4px 12px 6px; border-right: 1px solid var(--line); background: var(--panel); }
  .bank { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 1fr); gap: 5px; touch-action: none; }
  .pad { position: relative; display: block; min-width: 0; min-height: 0; padding: 6px 7px; text-align: left; overflow: hidden; touch-action: none; background: var(--lift); border: 1px solid var(--line); color: var(--sub); }
  .pad.full { color: var(--ink); border-color: color-mix(in srgb, var(--hue) 55%, transparent); background: color-mix(in srgb, var(--hue) calc(20% + 80% * var(--lit, 0)), var(--panel)); }
  .pad[aria-pressed="true"] { color: var(--ink); background: color-mix(in srgb, var(--hue) calc(20% * var(--full, 1) + 80% * var(--lit, 0)), var(--panel)); }
  .pad:not(.full) { --full: 0; --lit: 0 !important; }
  .pad.on { box-shadow: 0 0 0 2px var(--ink); z-index: 1; }
  .pad.down { transform: scale(0.97); }
  .pad.mute { opacity: 0.45; }
  .pad span { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
  .pad small { position: absolute; right: 6px; bottom: 4px; font: 10px var(--mono); opacity: 0.7; }
  .carry .pad { cursor: copy; }
  .hint { padding: 7px 0 2px; color: var(--sub); line-height: 1.45; }
  .keys { position: relative; flex: 1; min-height: 120px; touch-action: none; cursor: pointer; background: #000; }
  .keys i { position: absolute; top: 0; border-radius: 0; }
  .white { left: calc(var(--x) * 100% / var(--many)); width: calc(100% / var(--many)); height: 100%; background: #d9d7e2; box-shadow: inset 0 0 0 1px #0008; }
  .black { z-index: 1; left: calc(var(--x) * 100% / var(--many)); width: calc(64% / var(--many)); height: 60%; margin-left: calc(-32% / var(--many)); background: #17181f; box-shadow: 0 0 0 1px #000; }
  .root::after { content: ""; position: absolute; left: 50%; bottom: 8px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--hue); box-shadow: 0 0 0 1px #0006; }
  .keys .down { background: var(--hue); }
  .sound { flex: 1; min-width: 0; overflow: auto; padding: 4px 14px 8px; background: var(--panel); }
  .chip { width: 12px; height: 12px; border-radius: 0; background: var(--accent); }
  input.title { width: 150px; margin-left: -6px; padding: 4px 6px; background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  input.title:hover:enabled { border-color: var(--line); }
  input.title:focus { border-color: var(--ink); }
  .wave { display: block; position: static; width: 100%; height: clamp(90px, 17vh, 190px); margin: 2px 0 8px; background: #08080b; touch-action: none; cursor: ew-resize; }
  .cut { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: -2px 0 8px; padding: 8px 10px; background: var(--lift); }
  .cut input[type="range"] { width: 110px; }
  .do { height: 30px; padding: 0 14px; font-weight: 700; color: var(--bg); background: var(--ink); }
  .knobs { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0 18px; }
  .idle { opacity: 0.4; pointer-events: none; }
  .ways { margin-top: 4px; }
  .make { border-top: 1px solid var(--line); margin-top: 6px; }
  summary { display: flex; align-items: center; gap: 6px; padding: 9px 0; cursor: pointer; color: var(--ink); font-weight: 600; }
  summary :global(svg) { width: 14px; height: 14px; }
  .two { display: flex; }
  .pattern { flex: 0 0 auto; display: flex; flex-direction: column; height: clamp(220px, 42%, 420px); padding: 2px 12px 8px; border-top: 1px solid var(--line); background: var(--panel); }
  .swing { width: 150px; }
  .swing :global(.turn span) { width: 38px; }
  .roll { flex: 1; min-height: 0; }
  .roll canvas { display: block; position: static; width: 100%; height: 100%; background: #08080b; touch-action: none; outline: none; cursor: pointer; }
  .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .shelf { position: absolute; z-index: 6; top: 42px; left: 200px; width: 320px; max-height: calc(100% - 60px); overflow: auto; padding: 4px 14px 8px; background: var(--panel); border: 2px solid var(--ink); }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 38px; }
  h3 { font: 750 14px var(--display); }
  .load { display: block; width: 100%; padding: 9px 4px; text-align: left; white-space: normal; border-top: 1px solid var(--line); }
  .load b, .load small { display: block; line-height: 1.45; }
  .load b { color: var(--ink); font-size: 13px; }
  .load small { color: var(--sub); }
  .load:hover { background: var(--lift); }
  .notice { position: absolute; z-index: 9; left: 50%; bottom: 24px; transform: translateX(-50%); max-width: min(460px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.45; }
  @media (pointer: coarse) {
    select, .strip > button, .two > button, .switch button { height: 34px; }
  }
  /* On a telephone everything lies below each other, with the pads first. */
  @media (max-width: 760px) {
    .lab { overflow-y: auto; }
    header { position: sticky; top: 0; z-index: 5; }
    .body { flex: none; flex-direction: column; }
    .hands { width: auto; border-right: 0; }
    .bank { flex: none; aspect-ratio: 1.15; }
    .keys { flex: none; height: 170px; }
    .sound { overflow: visible; border-top: 1px solid var(--line); }
    .pattern { height: 400px; }
    .shelf { left: 8px; right: 8px; width: auto; }
  }
</style>
