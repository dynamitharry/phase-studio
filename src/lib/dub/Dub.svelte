<script lang="ts">
  // Sing or play over the song, as many times as you like, and sweep together the best of it.
  import { onMount } from "svelte";
  import { ArrowLeft, Circle, Ear as EarIcon, Headphones, Metronome, Octagon, Play, Redo2, Square, Timer, Trash2, Undo2, UserPlus, X, ZoomIn, ZoomOut } from "lucide-svelte";
  import { own } from "../own.svelte";
  import { ctx, hushed } from "../engine";
  import { cycleDue, cycleNow } from "../playback.svelte";
  import { surface } from "../patch/canvas";
  import type { Key } from "../patch/graph";
  import Turn from "../patch/sound/Turn.svelte";
  import type { Dest } from "../patch/sound/voice";
  import { listen, type Ear } from "../hum/ear";
  import { awake, portion } from "../sampler/cut";
  import { fromFile, heardAs, put, shapeOf, type Heard } from "../sampler/store";
  import { countIn, forgetLag, known, lag, measure, work } from "./booth";
  import { LONGEST, MOST, hueOf, laid, lengths, offTempo, reach, roundsIn, soundsOf, styles, type Dub, type Mark, type Take, type Used } from "./dub";
  import { ways } from "./sing";

  let { dub, name, level, key, parts, driven, status, undoable, redoable, set, turn, begin, end, undo, redo, close, place, cps, lead, play, go, halt, another, renewed }: {
    dub: Dub;
    name: string;
    level: number;
    key: Key;
    /** The sections of the song, in bars. */
    parts: { name: string; start: number; length: number }[];
    driven: Record<string, string>;
    status: string;
    undoable: boolean;
    redoable: boolean;
    set: (d: Dub) => void;
    turn: (key: string, v: number) => void;
    begin: () => void;
    end: () => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    /** Where the song is, in bars, or -1 when it stands still. */
    place: () => number;
    cps: () => number;
    /** The next Play has one bar before this place. */
    lead: (from: number) => boolean;
    play: () => void;
    /** To a place in the song, now or with the next Play. */
    go: (from: number) => void;
    halt: () => void;
    another: () => void;
    renewed: (name: string) => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let chosen = $state(dub.used[0]?.take ?? dub.takes[0]?.id ?? ""),
    cursor = $state(0),
    notice = $state(""),
    busy = $state(""),
    view = $state.raw<[number, number]>([0, 1]),
    reading = $state(false),
    phones = $state(true),
    monitor = $state(false),
    counted = $state(known()),
    noticed: ReturnType<typeof setTimeout>;
  const take = $derived(dub.takes.find((t) => t.id === chosen)),
    now = $derived.by(() => (void status, cps())),
    off = $derived(offTempo(dub, now));
  const once = (next: Dub) => (begin(), set(next), end());
  const alter = (id: string, more: Partial<Take>, from = dub): Dub => ({ ...from, takes: from.takes.map((t) => (t.id === id ? { ...t, ...more } : t)) });
  function tell(text: string, long = 7000) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), long);
  }
  async function busily(what: string, f: () => Promise<void>) {
    if (busy) return;
    busy = what;
    try {
      await f();
    } catch (e) {
      tell(e instanceof Error ? e.message : String(e));
    }
    busy = "";
  }

  // --- the sounds of the takes --------------------------------------------------------
  let heard = $state.raw<Record<string, Heard | "gone">>({});
  const sounds = $derived(soundsOf(dub).join(" "));
  $effect(() => {
    void own.names;
    for (const s of sounds ? sounds.split(" ") : []) void heardAs(s).then((h) => gone || (heard[s] !== (h ?? "gone") && (heard = { ...heard, [s]: h ?? "gone" })));
  });
  const uid = () => Math.random().toString(36).slice(2, 9);
  const called = () => {
    for (let i = 1; ; i++) if (!dub.takes.some((t) => t.name === `Take ${i}`)) return i;
  };

  // --- recording ----------------------------------------------------------------------
  let ear = $state.raw<Ear>(),
    asking = $state(false),
    waiting = $state(false),
    seconds = $state(0),
    loud = $state(0),
    hot = $state(false);
  let marks: Mark[] = [],
    begun = false,
    from = 0,
    drawn: { bar: number; top: number }[] = [],
    gone = false;
  const live = $derived(!!ear || asking);
  async function record() {
    if (ear) return finish();
    if (asking || busy) return;
    if (dub.takes.length >= MOST) return tell(`There is room for ${MOST} takes. Throw one away first.`);
    asking = true;
    marks = [];
    drawn = [];
    hot = false;
    seconds = 0;
    begun = status === "Stopped";
    try {
      const e = await listen(() => void finish(), { longest: LONGEST, echo: !phones });
      if (gone) return void e.stop();
      // Nobody can sing against what they sang before.
      for (const s of soundsOf(dub)) hushed.add(s);
      if (begun) {
        waiting = true;
        if (!lead(cursor)) {
          void e.stop();
          throw Error("The song is on its way to another place. Try again in a moment.");
        }
        play();
        // The clock of the song has to go before something can be laid on it.
        for (const stop = Date.now() + 6000; status !== "Playing" || !Number.isFinite(cycleDue()); await new Promise((r) => setTimeout(r, 10)))
          if (gone || Date.now() > stop) {
            void e.stop();
            throw Error("The song did not begin.");
          }
        countIn();
      } else if (status === "Paused") play();
      if (monitor && phones) e.hear(true);
      from = begun ? cursor : Math.max(0, place()) % dub.bars;
      ear = e;
    } catch (e) {
      hushed.clear();
      waiting = false;
      tell((e as Error).message);
    }
    asking = false;
  }
  /** Seen with every picture: where the song is, and how loud it is at the microphone. */
  function watch() {
    if (!ear) return;
    seconds = ear.seconds;
    const x = ear.last(1200);
    let top = 0;
    for (const v of x) top = Math.max(top, Math.abs(v));
    loud = Math.max(top, loud * 0.9);
    if (top > 0.985) hot = true;
    const bar = place();
    // Before the first sound the place is not true yet, and a take that was laid by it would be too early.
    if (status !== "Playing" || bar < 0 || cycleDue() < 0) return;
    if (waiting && cycleNow() < 1) {
      if (cursor < 1) return;
    } else waiting = false;
    marks.push({ t: ctx.currentTime, bar, cps: cps() });
    const at = bar % dub.bars;
    if (drawn.length && at < drawn.at(-1)!.bar - 0.5) drawn = [];
    drawn.push({ bar: at, top });
  }
  async function finish() {
    const e = ear;
    if (!e) return;
    ear = undefined;
    loud = 0;
    waiting = false;
    const late = lag(e.late),
      x = await e.stop();
    hushed.clear();
    if (begun) halt();
    await busily("Keeping it…", () => keep(x, e.rate, e.start, late));
  }
  async function keep(x: Float32Array, rate: number, start: number, late: number) {
    const rounds = roundsIn(marks, start, rate, x.length, late, dub.bars);
    let next = dub,
      many = 0,
      last = "",
      full = false;
    for (const r of rounds) {
      const piece = x.slice(r.from, r.to),
        [a, b] = awake([piece], rate);
      let top = 0;
      for (const v of piece) top = Math.max(top, Math.abs(v));
      if (b - a < 0.08 || top < 0.003) continue;
      if (next.takes.length >= MOST) {
        full = true;
        break;
      }
      const n = called() + many,
        sound = await put([piece], rate, `${name} take ${n}`);
      renewed(sound);
      const t: Take = { id: uid(), name: `Take ${n}`, sound, raw: sound, secs: piece.length / rate, at: r.at, cps: r.cps, late: 0, level: 1, manner: "" };
      next = { ...next, takes: [...next.takes, t] };
      many++;
      last = t.id;
      // What was before the beginning stays as it was, and so does what nobody sang over.
      const lo = Math.max(0, Math.floor((t.at + a * t.cps) * 4) / 4, begun && r === rounds[0] ? from - (from > 0 ? 0.25 : 0) : 0),
        hi = Math.min(dub.bars, Math.ceil((t.at + b * t.cps) * 4) / 4);
      if (hi > lo) next = { ...next, used: laid(next.used, lo, hi, t.id) };
    }
    if (!many) return tell(full ? "There is no room for more takes. Throw one away first." : "Nothing was heard. Is it the right microphone, and is it turned up?");
    once(next);
    chosen = last;
    tell(many > 1 ? `${many} takes, one for each time round. The last one is heard. Sweep over another to hear that one instead.` : dub.takes.length > 1 ? "The new take is heard. Sweep over another one to hear that instead." : hot ? "It was too loud in places. Move back a little, or turn the microphone down." : "It is in the song. Press Play to hear it.");
  }
  async function gauge() {
    if (ear || asking) return;
    if (status === "Playing") halt();
    await busily("Listening to the clicks…", async () => {
      const s = await measure();
      counted = true;
      tell(`It takes ${Math.round(s * 1000)} thousandths of a second from the music to your voice. New takes are moved by that much.`);
    });
  }
  async function files(list: Iterable<File>) {
    await busily("Reading the files…", async () => {
      let next = dub;
      for (const f of list) {
        if (next.takes.length >= MOST) break;
        const sound = await fromFile(f),
          h = await heardAs(sound);
        renewed(sound);
        if (!h) continue;
        const t: Take = { id: uid(), name: f.name.replace(/\.[^.]*$/, "").slice(0, 32) || "File", sound, raw: sound, secs: h.secs, at: cursor, cps: cps(), late: 0, level: 1, manner: "" };
        next = { ...next, takes: [...next.takes, t], used: laid(next.used, ...reach(t, next.bars), t.id) };
        chosen = t.id;
      }
      if (next !== dub) once(next);
    });
  }

  // --- what can be done to a take -------------------------------------------------------
  async function made(t: Take, raw: string, manner: string): Promise<{ sound: string; secs: number } | undefined> {
    const h = await heardAs(raw);
    if (!h) throw Error(`The sound of ${t.name} is not in this browser.`);
    if (!manner) return { sound: raw, secs: h.secs };
    const sides = await work({ kind: "sing", sides: h.sides.map((s) => s.slice()), rate: h.rate, key: { ...key }, manner });
    if (!sides) return void tell("There is no tune in it that can be followed.");
    const sound = await put(sides, h.rate, `${t.name} ${manner}`);
    renewed(sound);
    return { sound, secs: sides[0].length / h.rate };
  }
  const sing = (t: Take, manner: string) =>
    busily(manner ? "Singing it again…" : "Putting it back…", async () => {
      const m = await made(t, t.raw, manner);
      if (m && dub.takes.some((k) => k.id === t.id)) once(alter(t.id, { ...m, manner }));
    });
  const follow = () =>
    busily("Following the tempo…", async () => {
      const to = cps();
      let next = dub;
      for (const t of off) {
        const h = await heardAs(t.raw),
          by = t.cps / to;
        if (!h) continue;
        if (by < 0.4 || by > 2.5) throw Error(`${t.name} was made in another tempo altogether, and cannot follow this one.`);
        busy = `Following the tempo: ${t.name}…`;
        const sides = await work({ kind: "stretch", sides: h.sides.map((s) => s.slice()), rate: h.rate, by });
        if (!sides) continue;
        const raw = await put(sides, h.rate, `${t.name} ${Math.round(to * 240)}`);
        renewed(raw);
        const m = (await made(t, raw, t.manner)) ?? { sound: raw, secs: sides[0].length / h.rate };
        next = alter(t.id, { ...m, raw, cps: to, late: +(t.late * by).toFixed(4) }, next);
      }
      once(next);
      tell("The takes are as fast as the song again, and not higher or lower.");
    });
  function lose(t: Take) {
    once({ ...dub, takes: dub.takes.filter((k) => k.id !== t.id), used: dub.used.filter((u) => u.take !== t.id) });
    chosen = dub.takes.at(-1)?.id ?? "";
    tell(`${t.name} is out of the song. Undo brings it back, and its sound is still among your own sounds.`);
  }
  const all = (t: Take) => once({ ...dub, used: laid(dub.used, ...reach(t, dub.bars), t.id) });
  const only = (t: Take) => once({ ...dub, used: laid([], ...reach(t, dub.bars), t.id) });

  // --- the picture ------------------------------------------------------------------------
  let board = $state<HTMLCanvasElement>();
  const RULER = 24,
    TOP = 86,
    LANE = 54,
    lanes = $derived(dub.takes.length + (live ? 1 : 0)),
    tall = $derived(RULER + TOP + Math.max(1, lanes) * LANE);
  $effect(() => {
    void dub.bars;
    view = [0, dub.bars];
    if (cursor >= dub.bars) cursor = 0;
  });
  const xOf = (bar: number, w: number) => ((bar - view[0]) / (view[1] - view[0])) * w,
    barOf = (x: number, w: number) => view[0] + (x / w) * (view[1] - view[0]);
  /** What a line can hold on to, at this distance. */
  const step = (w: number) => {
    const one = w / (view[1] - view[0]);
    return one > 190 ? 1 / 16 : one > 34 ? 1 / 4 : 1;
  };
  function zoom(by: number, about = 0.5) {
    const wide = Math.max(1, Math.min(dub.bars, (view[1] - view[0]) * by)),
      mid = view[0] + (view[1] - view[0]) * about,
      a = Math.max(0, Math.min(dub.bars - wide, mid - wide * about));
    view = [a, a + wide];
  }
  function onWheel(e: WheelEvent) {
    const b = board!.getBoundingClientRect();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const by = Math.max(-view[0], Math.min(dub.bars - view[1], (e.deltaX / b.width) * (view[1] - view[0])));
      view = [view[0] + by, view[1] + by];
    } else if (e.ctrlKey || e.metaKey) zoom(Math.exp(e.deltaY * 0.006), (e.clientX - b.left) / b.width);
    else return;
    e.preventDefault();
  }
  let sweep = $state.raw<{ take: string; from: number; to: number }>();
  /** The line between two parts, or the end of one, that is under the finger. */
  function edgeAt(bar: number, near: number): { left?: Used; right?: Used; at: number } | undefined {
    let best: { left?: Used; right?: Used; at: number } | undefined;
    for (const u of dub.used)
      for (const at of [u.from, u.to])
        if (Math.abs(at - bar) < near && (!best || Math.abs(at - bar) < Math.abs(best.at - bar)))
          best = { at, left: dub.used.find((k) => Math.abs(k.to - at) < 1e-6), right: dub.used.find((k) => Math.abs(k.from - at) < 1e-6) };
    return best;
  }
  function down(e: PointerEvent) {
    if (e.button || live || busy) return;
    const el = e.currentTarget as HTMLElement,
      b = el.getBoundingClientRect(),
      bar = (m: PointerEvent) => Math.max(0, Math.min(dub.bars, barOf(m.clientX - b.left, b.width))),
      snap = (v: number, m: PointerEvent) => (m.altKey ? Math.round(v * 192) / 192 : Math.round(v / step(b.width)) * step(b.width)),
      y = e.clientY - b.top,
      first = bar(e),
      was = dub.used;
    let moved = false,
      drag: (m: PointerEvent) => void = () => {},
      drop: () => void = () => {};
    if (y < RULER) {
      const to = Math.floor(first / step(b.width)) * step(b.width);
      cursor = Math.min(dub.bars - 1, Math.floor(to));
      return go(cursor);
    }
    if (y < RULER + TOP) {
      const edge = edgeAt(first, (9 / b.width) * (view[1] - view[0]));
      const under = was.find((u) => first >= u.from && first < u.to);
      if (under) chosen = under.take;
      if (!edge) return;
      const lo = edge.left ? edge.left.from + 1 / 32 : Math.max(0, ...was.filter((u) => u.to <= edge.at - 1e-6).map((u) => u.to)),
        hi = edge.right ? edge.right.to - 1 / 32 : Math.min(dub.bars, ...was.filter((u) => u.from >= edge.at + 1e-6).map((u) => u.from));
      begin();
      drag = (m) => {
        const to = Math.max(lo, Math.min(hi, snap(bar(m), m)));
        set({ ...dub, used: was.map((u) => (u === edge.left ? { ...u, to } : u === edge.right ? { ...u, from: to } : u)).filter((u) => u.to > u.from) });
      };
      drop = end;
    } else {
      const t = dub.takes[Math.floor((y - RULER - TOP) / LANE)];
      if (!t) return;
      chosen = t.id;
      const grid = step(b.width),
        start = e.altKey ? first : Math.floor(first / grid) * grid;
      drag = (m) => {
        const at = bar(m),
          [a, z] = reach(t, dub.bars),
          lo = at < first ? (m.altKey ? at : Math.floor(at / grid) * grid) : start,
          hi = at < first ? start + (m.altKey ? 0 : grid) : m.altKey ? at : Math.ceil(at / grid) * grid;
        sweep = { take: t.id, from: Math.max(a, lo), to: Math.min(z, hi) };
      };
      drop = () => {
        if (sweep && sweep.to > sweep.from) once({ ...dub, used: laid(dub.used, sweep.from, sweep.to, t.id) });
        sweep = undefined;
      };
    }
    el.setPointerCapture(e.pointerId);
    const over = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        if (Math.abs(m.clientX - e.clientX) > 4) moved = true;
        if (moved) drag(m);
      },
      up = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        el.removeEventListener("pointermove", over);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        drop();
      };
    el.addEventListener("pointermove", over);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }
  function twice(e: MouseEvent) {
    const y = e.clientY - board!.getBoundingClientRect().top - RULER - TOP,
      t = dub.takes[Math.floor(y / LANE)];
    if (t && y >= 0 && !live) all(t);
  }
  const shapes = new Map<string, { of: unknown; key: string; data: Float32Array; top: number }>();
  /** The recording between two bars, in as many columns as there are. */
  function shape(t: Take, h: Heard, a: number, b: number, many: number) {
    const key = [a, b, many, t.at, t.late, t.cps].join(),
      was = shapes.get(t.id);
    if (was?.key === key && was.of === h) return was;
    const u = (bar: number) => ((bar - t.at) / t.cps - t.late) / h.secs,
      made = { of: h, key, data: shapeOf(h, many, Math.max(0, u(a)), Math.min(1, u(b))), top: shapes.get(t.id)?.of === h ? was!.top : shapeOf(h, 300).reduce((m, v) => Math.max(m, Math.abs(v)), 0.02) };
    shapes.set(t.id, made);
    return made;
  }
  let seen = "";
  onMount(() => {
    let frame = 0;
    const style = getComputedStyle(board!),
      ink = style.getPropertyValue("--ink").trim() || "#f4f2fb",
      dim = style.getPropertyValue("--sub").trim() || "#9a98a8",
      face = style.fontFamily || "sans-serif";
    const paint = () => {
      frame = requestAnimationFrame(paint);
      watch();
      if (!board?.clientWidth) return;
      const w = board.clientWidth,
        h = board.clientHeight,
        at = place() < 0 ? -1 : place() % dub.bars,
        here = [w, h, view, at, cursor, chosen, live, drawn.length, JSON.stringify(sweep ?? 0), waiting].join();
      if (here === seen && last === dub && lastHeard === heard) return;
      (seen = here), (last = dub), (lastHeard = heard);
      const c = surface(board, w, h, Math.min(2, devicePixelRatio)),
        one = w / (view[1] - view[0]);
      c.textBaseline = "middle";
      c.font = "11px " + face;
      // The song: its sections, its bars and its beats.
      const names: [number, number][] = [];
      parts.forEach((p, i) => {
        const x = xOf(p.start, w),
          z = xOf(Math.min(dub.bars, p.start + p.length), w);
        if (z < 0 || x > w || p.start >= dub.bars) return;
        c.fillStyle = i % 2 ? "#ffffff08" : "#ffffff12";
        c.fillRect(x, 0, z - x, RULER - 2);
        c.fillStyle = dim;
        if (z - x > 60) {
          const right = Math.min(z, w) - 6;
          c.textAlign = "right", c.fillText(p.name, right, RULER / 2);
          names.push([right - c.measureText(p.name).width - 6, right]);
        }
      });
      const every = [1, 2, 4, 8, 16, 32].find((n) => n * one > 34) ?? 64;
      for (let b = Math.ceil(view[0]); b <= view[1]; b++) {
        const x = xOf(b, w);
        c.fillStyle = b % 4 ? "#ffffff12" : "#ffffff2c";
        if (one > 5 || b % 4 === 0) c.fillRect(x, RULER - 4, 1, h);
        if (b % every === 0 && b < dub.bars && !names.some(([a, z]) => x + 4 + c.measureText(String(b + 1)).width > a && x < z)) (c.fillStyle = dim), (c.textAlign = "left"), c.fillText(String(b + 1), x + 4, RULER / 2);
        if (one > 90) for (let k = 1; k < 4; k++) (c.fillStyle = "#ffffff0a"), c.fillRect(x + (k * one) / 4, RULER, 1, h);
      }
      const wave = (t: Take, a: number, b: number, y: number, high: number, strong: number) => {
        const s = heard[t.sound];
        const [lo, hi] = reach(t, dub.bars),
          from = Math.max(a, lo, view[0]),
          to = Math.min(b, hi, view[1]);
        if (to <= from) return;
        c.globalAlpha = strong;
        c.fillStyle = hueOf(dub, t.id);
        if (!s || s === "gone") return void (c.fillRect(xOf(from, w), y + high / 2, xOf(to, w) - xOf(from, w), 1), (c.globalAlpha = 1));
        const A = Math.max(lo, view[0]),
          B = Math.min(hi, view[1]),
          x0 = xOf(A, w),
          many = Math.max(1, Math.round(xOf(B, w) - x0)),
          m = shape(t, s, A, B, many);
        for (let i = Math.max(0, Math.round(xOf(from, w) - x0)); i < many && x0 + i < xOf(to, w); i++) {
          const top = (m.data[i * 2 + 1] / m.top) * (high / 2 - 3),
            low = (m.data[i * 2] / m.top) * (high / 2 - 3);
          c.fillRect(x0 + i, y + high / 2 - top, 1, Math.max(1, top - low));
        }
        c.globalAlpha = 1;
      };
      // What is heard.
      c.fillStyle = "#ffffff07";
      c.fillRect(0, RULER, w, TOP - 6);
      const used = sweep && sweep.to > sweep.from ? laid(dub.used, sweep.from, sweep.to, sweep.take) : dub.used;
      for (const u of used) {
        const t = dub.takes.find((k) => k.id === u.take)!,
          x = xOf(u.from, w),
          z = xOf(u.to, w);
        if (!t || z < 0 || x > w) continue;
        c.fillStyle = hueOf(dub, t.id);
        c.globalAlpha = live ? 0.06 : 0.16;
        c.fillRect(x, RULER, z - x, TOP - 6);
        wave(t, u.from, u.to, RULER, TOP - 6, live ? 0.3 : 1);
        c.fillStyle = ink;
        c.fillRect(x, RULER, 1.5, TOP - 6);
        c.fillRect(z - 1.5, RULER, 1.5, TOP - 6);
      }
      if (!dub.takes.length && !live) {
        c.fillStyle = dim;
        c.textAlign = "center";
        c.font = "13px " + face;
        c.fillText("Put on headphones, press Record and sing. Or drop a sound file here.", w / 2, RULER + TOP / 2 - 3);
      }
      dub.takes.forEach((t, i) => {
        const y = RULER + TOP + i * LANE;
        c.fillStyle = t.id === chosen ? "#ffffff12" : i % 2 ? "#ffffff03" : "#ffffff07";
        c.fillRect(0, y, w, LANE - 2);
        wave(t, 0, dub.bars, y, LANE - 2, 0.3);
        for (const u of used) if (u.take === t.id) wave(t, u.from, u.to, y, LANE - 2, 1);
        if (heard[t.sound] === "gone") (c.fillStyle = dim), (c.textAlign = "center"), (c.font = "11px " + face), c.fillText("This sound is not in this browser", w / 2, y + LANE / 2 - 8);
      });
      if (live) {
        const y = RULER + TOP + dub.takes.length * LANE;
        c.fillStyle = "#ff4b4b1c";
        c.fillRect(0, y, w, LANE - 2);
        c.fillStyle = "#ff4b4b";
        for (const d of drawn) c.fillRect(xOf(d.bar, w), y + LANE / 2 - 1 - d.top * (LANE / 2 - 4), Math.max(1.5, one / 50), Math.max(1, d.top * (LANE - 8)));
      }
      c.fillStyle = "#ff4b4b";
      const k = xOf(cursor, w);
      c.fillRect(k - 0.5, 0, 1.5, h);
      c.beginPath(), c.moveTo(k - 5, 0), c.lineTo(k + 6, 0), c.lineTo(k + 0.5, 8), c.fill();
      if (at >= 0) (c.fillStyle = ink), c.fillRect(xOf(at, w), 0, 1.5, h);
    };
    let last: unknown, lastHeard: unknown;
    frame = requestAnimationFrame(paint);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      hushed.clear();
      void ear?.stop();
      clearTimeout(noticed);
    };
  });
  // The song was stopped somewhere else. Then the take is over as well.
  let played = false;
  $effect(() => {
    if (status === "Playing") played = true;
    else if (ear && played && status === "Stopped") (begun = false), (played = false), void finish();
    else played = false;
  });
  function typed(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, textarea, select, dialog") || document.querySelector("dialog[open]")) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === "z") return void (e.preventDefault(), live || (e.shiftKey ? redo() : undo()));
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === "r") void record();
    else if (k === "escape") ear ? void finish() : reading ? (reading = false) : close();
    else if ((k === "delete" || k === "backspace") && take && !live) lose(take);
    else if ((k === "arrowup" || k === "arrowdown") && dub.takes.length && (e.target === document.body || e.target === board)) chosen = dub.takes[Math.max(0, Math.min(dub.takes.length - 1, dub.takes.findIndex((t) => t.id === chosen) + (k === "arrowup" ? -1 : 1)))].id;
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const knob = (label: string, full: string, more: Partial<Dest>): Dest => ({ key: "", label, full, min: 0, max: 1, step: 0.01, group: "", start: 0, show: (v: number) => Math.round(v * 100) + "%", ...more }) as Dest;
  const beats = $derived(waiting ? Math.max(1, 4 - Math.floor(seconds * now * 4)) : 0);
</script>

<svelte:window onkeydown={typed} />
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="lab"
  data-lab="dub"
  ondragover={(e) => (e.preventDefault(), e.stopPropagation())}
  ondrop={(e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer?.files.length && !live) void files([...e.dataTransfer.files]);
  }}
>
  <header>
    <button class="back" disabled={live} onclick={close}><ArrowLeft />Patch</button>
    <b class="title">{name}</b>
    <button class={["rec", { on: live }]} aria-pressed={live} disabled={!!busy || asking} title="Record over the song (R). There is a bar before it begins. If the song plays already, it begins at once" onclick={record}>{#if live}<Square />{waiting || !ear ? "In a moment…" : `Done ${seconds.toFixed(0)} s`}{:else}<Circle fill="currentColor" />Record{/if}</button>
    <span class={["ear", { hot }]} role="img" aria-label={hot ? "Too loud" : "How loud it is"} title={hot ? "It has been too loud. Move back a little" : "How loud it is at the microphone"}><i style:width={Math.min(100, loud * 100) + "%"}></i></span>
    <button aria-pressed={phones} disabled={live} title={phones ? "You wear headphones, so the microphone only hears you" : "The song comes out of a loudspeaker. The browser takes it out of the recording as well as it can, and that is heard"} onclick={() => (phones = !phones)}><Headphones />Headphones</button>
    <button aria-pressed={monitor && phones} disabled={!phones} title="Hear your own voice in the headphones while you sing" onclick={() => ((monitor = !monitor), ear?.hear(monitor))}><EarIcon />Hear myself</button>
    <button disabled={live || !!busy} title={counted ? "Measured. Do it again if you change headphones" : "Measures how late your headphones and your microphone are, so that every take is in time"} onclick={gauge}><Timer />{counted ? "In time" : "Measure the delay"}</button>
    {#if counted}<button class="small" aria-label="Forget what was measured" title="Forget what was measured" disabled={live} onclick={() => (forgetLag(), (counted = false))}><X /></button>{/if}
    <span class="grow"></span>
    {#if busy}<small class="busy" role="status">{busy}</small>{/if}
    <button aria-label="Undo" title="Undo" disabled={!undoable || live} onclick={undo}><Undo2 /></button>
    <button aria-label="Redo" title="Redo" disabled={!redoable || live} onclick={redo}><Redo2 /></button>
  </header>
  {#if off.length && !live}
    <div class="tempo" role="status"><Metronome /><span>The song is in {Math.round(now * 240)} BPM, and {off.length === 1 ? off[0].name + " was" : off.length + " takes were"} made in {Math.round(off[0].cps * 240)}.</span><button disabled={!!busy} onclick={follow}>Let {off.length === 1 ? "it" : "them"} follow</button></div>
  {/if}
  <div class="middle">
    <div class="takes" style:height={tall + "px"}>
      <div class="heads">
        <div class="ruler"><button aria-label="See more of it" title="See more of it" onclick={() => zoom(2)}><ZoomOut /></button><button aria-label="See it closer" title="See it closer" onclick={() => zoom(0.5)}><ZoomIn /></button><small>{view[1] - view[0] < dub.bars ? "" : dub.bars + " bars"}</small></div>
        <div class="sum"><b>What is heard</b><small>{dub.used.length ? "Pull the lines to move them" : "Nothing yet"}</small></div>
        {#each dub.takes as t (t.id)}
          <div class={["row", { on: t.id === chosen }]} style:--hue={hueOf(dub, t.id)}>
            <button class="pick" aria-pressed={t.id === chosen} onclick={() => (chosen = t.id)}><i></i><span>{t.name}</span>{#if t.manner}<small>{t.manner}</small>{/if}</button>
            <button class="use" aria-label={`Hear all of ${t.name}`} title="Hear all of this one" disabled={live} onclick={() => all(t)}><Play /></button>
          </div>
        {/each}
        {#if live}<div class="row new"><b>{!ear ? "…" : waiting ? beats : "●"}</b><span>{waiting || !ear ? "Get ready" : "Recording"}</span></div>{/if}
      </div>
      <canvas bind:this={board} title="Sweep over a take to hear that one there. Double-click for all of it. Press the numbers at the top to choose where to begin" onpointerdown={down} ondblclick={twice} onwheel={onWheel}></canvas>
    </div>
    {#if reading}
      <aside>
        <div class="top"><h3>Words</h3><button aria-label="Close" onclick={() => (reading = false)}><X /></button></div>
        <textarea aria-label="Words to sing from" placeholder="Write or paste what you are going to sing." maxlength="6000" value={dub.words} onchange={(e) => once({ ...dub, words: e.currentTarget.value })}></textarea>
      </aside>
    {/if}
  </div>
  <footer>
    {#if take}
      <div class="strip" style:--hue={hueOf(dub, take.id)}>
        <i class="chip"></i>
        <input class="name" aria-label="Name of the take" maxlength="32" value={take.name} onchange={(e) => once(alter(take.id, { name: e.currentTarget.value.trim().slice(0, 32) || take.name }))} />
        <div class="dial"><Turn d={knob("level", "level of the take", { max: 1.5 })} value={take.level} {begin} change={(v) => set(alter(take.id, { level: v }))} {end} /></div>
        <div class="dial wide"><Turn d={knob("shift", "move the take earlier or later", { min: -0.25, max: 0.25, step: 0.001, show: (v) => (v ? (v > 0 ? "+" : "−") + Math.round(Math.abs(v) * 1000) + " ms" : "as sung") })} value={take.late} {begin} change={(v) => set(alter(take.id, { late: v }))} {end} /></div>
        <label title="The voice is sung again from the recording, which is kept">sings <select aria-label="What is made of the voice" value={take.manner} disabled={!!busy || live} onchange={(e) => void sing(take, e.currentTarget.value)}><option value="">As it was sung</option>{#each ways as m (m.name)}<option value={m.name}>{m.name}</option>{/each}</select></label>
        <button disabled={live} title="Hear this one from beginning to end, and no other" onclick={() => only(take)}>Only this one</button>
        <button disabled={live} title="Take it out of the song (Delete)" onclick={() => lose(take)}><Trash2 />Throw away</button>
      </div>
    {/if}
    <div class="strip">
      <label>sounds <select aria-label="How the voice sounds" title={styles[dub.style]?.says} value={dub.style} onchange={(e) => once({ ...dub, style: e.currentTarget.value })}>{#each Object.keys(styles) as s (s)}<option value={s} title={styles[s].says}>{s}</option>{/each}</select></label>
      <div class="dial"><Turn d={knob("level", "level of all of it", {})} value={level} driven={driven.level ?? ""} {begin} change={(v) => turn("level", v)} {end} /></div>
      <label title="When the song has gone this far, it begins again with a new take">length <select aria-label="Bars to record over" disabled={live} value={dub.bars} onchange={(e) => { const bars = +e.currentTarget.value; once({ ...dub, bars, used: dub.used.flatMap((u) => (u.from < bars ? [{ ...u, to: Math.min(bars, u.to) }] : [])) }); }}>{#each lengths as n (n)}<option value={n}>{n} bars</option>{/each}</select></label>
      <button aria-pressed={reading} title="The words, beside the takes" onclick={() => (reading = !reading)}>Words</button>
      <span class="grow"></span>
      <button disabled={live} title="Another voice beside this one, with takes of its own. For harmonies, a guitar or a friend" onclick={another}><UserPlus />Another voice</button>
      <button class="stop" disabled={status === "Stopped"} onclick={halt}><Octagon />Stop</button>
    </div>
  </footer>
  {#if notice}<p class="notice" role="status">{notice}</p>{/if}
</div>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  button { font: 12px var(--ui); gap: 5px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  header { height: 42px; flex-shrink: 0; display: flex; align-items: center; gap: 4px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  header > button:not(.back, .rec) { height: 30px; padding: 0 9px; }
  .small { margin-left: -6px; }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover:enabled { color: var(--bg); background: var(--ink); }
  .title { padding: 0 14px; font: 750 16px var(--display); color: var(--ink); }
  .rec { height: 100%; min-width: 104px; padding: 0 14px; font-weight: 700; }
  .rec :global(svg) { color: #ff4b4b; }
  .rec.on { color: #fff; background: #c81e2c; }
  .rec.on :global(svg) { color: #fff; }
  .ear { width: 76px; height: 8px; margin: 0 8px; background: var(--lift); overflow: hidden; }
  .ear i { display: block; height: 100%; background: #3ddc84; }
  .ear.hot i { background: #ff4b4b; }
  .grow { flex: 1; }
  .busy { padding: 0 10px; color: var(--sub); }
  .stop { color: var(--bad); }
  .tempo { flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 6px 14px; background: var(--lift); color: var(--ink); line-height: 1.4; }
  .tempo :global(svg) { width: 15px; height: 15px; flex-shrink: 0; }
  .tempo button { height: 28px; padding: 0 12px; font-weight: 700; color: var(--bg); background: var(--ink); white-space: nowrap; }
  .middle { flex: 1; min-height: 0; display: flex; overflow: auto; }
  .takes { flex: 1; min-width: 0; display: flex; }
  .heads { width: 176px; flex-shrink: 0; background: var(--panel); border-right: 1px solid var(--line); }
  .ruler { height: 24px; display: flex; align-items: center; padding: 0 6px; color: var(--sub); }
  .ruler button { width: 28px; height: 22px; padding: 0; }
  .ruler small { margin-left: auto; }
  .sum { height: 86px; display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 0 12px 6px; }
  .sum b { font-size: 13px; color: var(--ink); }
  .sum small { color: var(--sub); }
  .row { height: 54px; display: flex; align-items: stretch; border-top: 1px solid var(--line); }
  .row.on { background: var(--lift); }
  .row button, .row button[aria-pressed="true"] { background: none; color: var(--ink); }
  .pick { flex: 1; min-width: 0; display: grid; grid-template-columns: 10px 1fr; align-content: center; justify-content: start; gap: 2px 8px; padding: 0 0 0 12px; text-align: left; }
  .pick i { width: 10px; height: 10px; align-self: center; border-radius: 0; background: var(--hue); }
  .pick span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pick small { grid-column: 2; color: var(--sub); }
  .use { width: 40px; padding: 0; }
  .new { align-items: center; gap: 10px; padding-left: 12px; color: #ff6b6b; }
  .new b { width: 16px; font: 800 20px var(--display); }
  canvas { flex: 1; min-width: 0; display: block; position: static; height: 100%; background: #08080b; touch-action: pan-y; cursor: crosshair; }
  aside { position: sticky; top: 0; width: 280px; flex-shrink: 0; display: flex; flex-direction: column; padding: 4px 12px 12px; background: var(--panel); border-left: 1px solid var(--line); }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 36px; }
  h3 { font: 750 14px var(--display); }
  textarea { flex: 1; min-height: 160px; resize: none; padding: 10px; font: 17px/1.6 var(--ui); color: var(--ink); background: var(--lift); border: 1px solid var(--line); outline: none; user-select: text; -webkit-user-select: text; }
  textarea:focus { border-color: var(--ink); }
  footer { display: block; height: auto; flex-shrink: 0; padding: 4px 14px 8px; background: var(--panel); border-top: 1px solid var(--line); }
  .strip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; min-height: 38px; }
  .strip > button { height: 28px; padding: 0 9px; border: 1px solid var(--edge); }
  .strip label { display: flex; align-items: center; gap: 6px; color: var(--sub); }
  .chip { width: 12px; height: 12px; border-radius: 0; background: var(--hue); }
  .name { width: 130px; margin-left: -8px; padding: 4px 6px; font: 750 14px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .name:hover { border-color: var(--line); }
  .name:focus { border-color: var(--ink); }
  .dial { width: 170px; }
  .dial.wide { width: 250px; }
  .dial.wide :global(.turn span) { width: 84px; }
  select { height: 28px; min-width: 0; max-width: 180px; padding: 0 20px 0 8px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .notice { position: absolute; z-index: 9; left: 50%; bottom: 110px; transform: translateX(-50%); width: max-content; max-width: min(480px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.45; pointer-events: none; }
  @media (pointer: coarse) { select, .strip > button { height: 34px; } }
  @media (max-width: 760px) {
    .lab { overflow-y: auto; }
    header { position: sticky; top: 0; z-index: 5; }
    .title { display: none; }
    .middle { flex: none; flex-direction: column; overflow: visible; }
    .takes { flex: none; }
    .heads { width: 96px; }
    .sum small, .use, .ruler small { display: none; }
    .sum, .pick { padding-left: 8px; }
    aside { width: auto; position: static; }
    .notice { position: fixed; bottom: 60px; }
  }
</style>
