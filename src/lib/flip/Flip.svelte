<script lang="ts">
  // A recording goes in, and something else comes out: its beats are found, a loop of it is cut
  // into sixteen pieces, and the pieces are played in another order. The result is a patch.
  import { onMount, tick, untrack } from "svelte";
  import { ArrowLeft, ArrowRight, Check, Circle, Dices, FileAudio, Mic, Minus, Pause, Play, Plus, Sparkles, Undo2, X } from "lucide-svelte";
  import { getSampleBuffer, soundMap, superdough } from "@strudel/web";
  import { askSure } from "../question.svelte";
  import { ctx } from "../engine";
  import { clock, cycleNow } from "../playback.svelte";
  import { forget, keepSound, own } from "../own.svelte";
  import { patched, type Project } from "../projects";
  import type { Session } from "../session.svelte";
  import { surface } from "../patch/canvas";
  import { body, head } from "../takes/wav";
  import { LONGEST, listen, type Ear } from "../hum/ear";
  import Steps from "./Steps.svelte";
  import { LOOK, MOST, beatsIn, bestLoop, cut, one, piecesOf, type Found, type Piece } from "./find";
  import { PIECES, STEPS, flipped, flips, pieceHue, plainOrder, type Flip, type Order } from "./flips";
  import { beats as kits, song } from "./song";
  import { madeUp } from "./record";

  let { music, file, draft, start, keep, drop, close }: {
    music: Session;
    /** What was dropped on the page. */
    file?: File;
    draft?: Project;
    start: (p: Project) => Promise<void>;
    keep: () => void;
    drop: () => Promise<void>;
    close: () => void;
  } = $props();
  let step = $state<"ready" | "listening" | "thinking" | "bench">("ready"),
    trouble = $state(""),
    asking = $state(false),
    busy = $state(false),
    seconds = $state(0),
    called = $state("");
  let sides: Float32Array[] = [],
    rate = 48000;
  let found = $state.raw<Found>(),
    bars = $state(2),
    from = $state(0),
    /** The loop as it is kept, and what is in each piece. */
    loop = $state(""),
    native = 120,
    pieces: Piece[] = [],
    bpm = $state(120),
    flip = $state<Flip | "">("Shuffled"),
    turn = $state(0),
    order = $state.raw<Order>(plainOrder()),
    drums = $state<string>("Dusty"),
    tone = $state(1),
    piece = $state(0),
    how = $state(0),
    taking = $state(false),
    past = $state.raw<Order[]>([]);
  const last = $derived(found ? found.beats.length - 1 - bars * 4 : 0),
    sections = $derived(draft?.patch?.sections ?? []);

  // --- getting hold of a recording ---------------------------------------------------
  let picker: HTMLInputElement,
    ear: Ear | undefined,
    gone = false;
  const breath = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20)));
  const plain = (name: string) => name.replace(/\.[^.]*$/, "").replace(/[_\s]+/g, " ").trim().slice(0, 40) || "Recording";
  async function read(f?: File) {
    if (!f || busy || step === "thinking") return;
    if (picker) picker.value = "";
    trouble = "";
    music.halt();
    step = "thinking";
    await breath();
    try {
      if (f.size > 150e6) throw Error(`${f.name} is larger than 150 MB. Cut out a few minutes of it first.`);
      const b = await ctx.decodeAudioData(await f.arrayBuffer()).catch(() => {
        throw Error(`${f.name} is not a sound this browser can read.`);
      });
      const many = Math.min(b.length, MOST * b.sampleRate);
      await take(Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c).slice(0, many)), b.sampleRate, plain(f.name));
      if (b.length > many) trouble = `Only the first ${MOST / 60} minutes of it are used.`;
    } catch (e) {
      failed(e);
    }
  }
  async function pretend() {
    trouble = "";
    void ctx.resume();
    step = "thinking";
    await breath();
    const r = madeUp(ctx.sampleRate);
    await take(r.sides, r.rate, "Made-up record").catch(failed);
  }
  async function hear() {
    if (asking || busy) return;
    trouble = "";
    asking = true;
    try {
      music.halt();
      const mine = await listen(() => void done());
      if (gone) return void mine.stop();
      (ear = mine), (seconds = 0);
      step = "listening";
      await tick();
      doneButton?.focus({ preventScroll: true });
    } catch (e) {
      trouble = (e as Error).message;
    } finally {
      asking = false;
    }
  }
  async function done() {
    const mine = ear;
    if (!mine) return;
    ear = undefined;
    step = "thinking";
    await take([await mine.stop()], mine.rate, "Recording").catch(failed);
  }
  async function again() {
    const mine = ear;
    ear = undefined;
    await mine?.stop();
    step = draft ? "bench" : "ready";
  }
  function failed(e: unknown) {
    trouble = (e as Error).message;
    step = draft ? "bench" : "ready";
  }
  async function take(x: Float32Array[], hz: number, name: string) {
    const f = beatsIn(one(x), hz);
    if (!f) throw Error("Nothing was heard in that. Choose something a little longer and louder.");
    (sides = x), (rate = hz), (called = name), (found = f);
    bars = f.beats.length > 8 ? 2 : 1;
    from = bestLoop(f, bars);
    (past = []), (turn = 0), (flip = "Shuffled");
    await recut(true);
  }

  // --- what is made of it --------------------------------------------------------------
  const made = new Set<string>();
  let loopData: Float32Array[] = [];
  /** The loop anew, from other bars. The order stays, unless it was the first time. */
  async function recut(anew = false) {
    if (!found) return;
    from = Math.max(0, Math.min(from, found.beats.length - 1 - bars * 4));
    const c = cut(sides, rate, found.beats, from, bars),
      x: [Float32Array, Float32Array] = [c.sound[0], c.sound[1] ?? c.sound[0]],
      data = await new Blob([head(rate, x[0].length, 16), body(x, 16)]).arrayBuffer(),
      before = new Set(own.names),
      name = await keepSound("own_" + (called.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "flip") + "_loop", "audio/wav", data);
    if (!before.has(name)) made.add(name);
    const bank = (soundMap as any).get()[name]?.data?.samples;
    if (bank) await Promise.resolve((getSampleBuffer as any)({ s: name, n: 0, note: 36 }, bank)).catch(() => {});
    if (gone) return;
    const was = native;
    (loop = name), (native = c.bpm), (loopData = c.sound), (pieces = piecesOf(one(c.sound), rate, PIECES));
    // As fast as the recording, or as much faster as somebody has asked for.
    bpm = Math.round(anew ? native : Math.max(50, Math.min(200, (bpm / was) * native)));
    if (flip) order = flipped(flip, pieces, turn);
    await write(anew);
  }
  const named = () => `${called}, flipped`;
  let wish = 0;
  async function write(anew = false) {
    const mine = ++wish,
      next = patched(named(), bpm, song({ ...order, sound: loop, bars, tune: 0, drums, tone }));
    busy = true;
    try {
      if (!draft) {
        await start(next);
        if (gone) return;
        step = "bench";
        await music.toggle();
        return;
      }
      for (let i = 0; i < 400 && (music.waiting || music.busy); i++) {
        await new Promise((r) => setTimeout(r, 25));
        if (mine !== wish || gone) return;
      }
      if (anew) music.halt();
      draft.name = next.name;
      music.tempo(next.bpm);
      for (let i = 0; i < 100 && !(await music.fromPatch(next.patch!)); i++) {
        await new Promise((r) => setTimeout(r, 25));
        if (mine !== wish || gone) return;
      }
      if (gone) return;
      if (anew) {
        step = "bench";
        await music.toggle();
      } else full();
    } catch (e) {
      trouble = (e as Error).message;
    } finally {
      if (mine === wish) busy = false;
    }
  }
  /** It stays where everybody plays for as long as something is being chosen. */
  function full() {
    const part = sections.at(-1),
      at = sections.slice(0, -1).reduce((n, s) => n + s.length, 0);
    if (!part || clock.status !== "Playing" || music.move.loop) return;
    music.travelTo(at, { name: part.name, start: at, length: part.length } as NonNullable<Session["move"]["loop"]>, part.name);
  }
  let later: ReturnType<typeof setTimeout>;
  const soon = (ms = 120) => (clearTimeout(later), (later = setTimeout(() => void write(), ms)));
  const remember = () => (past = [...past.slice(-60), order]);
  function choose(name: Flip) {
    remember();
    // The same one again is another throw of the same dice.
    turn = flip === name ? turn + 1 : 0;
    flip = name;
    order = flipped(name, pieces, turn);
    soon(0);
  }
  function back() {
    const o = past.at(-1);
    if (!o) return;
    (past = past.slice(0, -1)), (order = o), (flip = "");
    soon(0);
  }
  function put(o: Order) {
    (order = o), (flip = "");
    soon();
  }
  function shift(by: number) {
    from = Math.max(0, Math.min(last, from + by));
    clearTimeout(later);
    later = setTimeout(() => void recut().catch(failed), 160);
  }
  function resize(to: number) {
    if (!found || to * 4 > found.beats.length - 1) return;
    bars = to;
    clearTimeout(later);
    later = setTimeout(() => void recut().catch(failed), 60);
  }
  /** It was heard as twice as fast, or half. */
  function retime(faster: boolean) {
    if (!found) return;
    const b = found.beats,
      beats = faster ? b.flatMap((t, i) => (i < b.length - 1 ? [t, (t + b[i + 1]) / 2] : [t])) : b.filter((_, i) => i % 2 === found!.first % 2);
    if (beats.length < 5) return;
    found = { ...found, beats, bpm: found.bpm * (faster ? 2 : 0.5), first: faster ? found.first * 2 : Math.floor(found.first / 2) };
    from = Math.round(faster ? from * 2 : from / 2);
    bpm = native = found.bpm;
    clearTimeout(later);
    later = setTimeout(() => void recut().catch(failed), 60);
  }
  function pace(next: number) {
    bpm = Math.max(50, Math.min(200, Math.round(next)));
    soon(200);
  }
  const semis = $derived(Math.round(12 * Math.log2(bpm / (found ? (void loop, native) : bpm)) * 10) / 10);

  // --- by hand --------------------------------------------------------------------------
  /** Hear one piece at once, and put it where the music is if that is asked for. */
  function strike(i: number) {
    piece = i;
    const speed = bpm / native,
      long = (bars * 240) / bpm / PIECES;
    void ctx.resume();
    if (clock.status === "Playing" && taking) {
      const at = cycleNow(),
        cell = ((music.localCycle(at) * PIECES) / bars) % STEPS,
        // A finger comes late more often than early.
        k = Math.round(cell - 0.15) % STEPS,
        o = { order: [...order.order], turn: [...order.turn] };
      remember();
      (o.order[(k + STEPS) % STEPS] = i), (o.turn[(k + STEPS) % STEPS] = how);
      put(o);
    }
    void (superdough as any)({ s: loop, begin: i / PIECES, end: (i + 1) / PIECES, speed, gain: 0.75, orbit: 0, release: 0.01 }, ctx.currentTime + 0.004, long).catch(() => {});
  }
  const row = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];

  // --- leaving -------------------------------------------------------------------------
  async function sweep(code: string) {
    for (const name of made) if (!new RegExp(`\\b${name}\\b`).test(code)) await forget(name).catch(() => {});
  }
  async function stay() {
    if (!draft || busy) return;
    clearTimeout(later);
    gone = true;
    void sweep(JSON.stringify(draft.patch) + draft.code);
    keep();
  }
  async function leave() {
    if (step === "listening") return void again();
    if (draft && !(await askSure("Throw it away?", "The loop and everything that was made of it is gone then. The file you took it from is not touched.", "Throw away"))) return;
    gone = true;
    clearTimeout(later);
    if (draft) {
      await drop();
      await sweep("");
    } else close();
  }
  function keys(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    const on = e.target as HTMLElement,
      pad = row.indexOf(e.code);
    if (e.key === "Escape") return e.preventDefault(), void leave();
    if (step === "bench" && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.code === "KeyZ") return e.preventDefault(), back();
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || on.closest("select, input:not([type=range])")) return;
    if (step === "bench" && pad >= 0) return e.preventDefault(), strike(pad);
    if (e.code === "Space" && !on.closest("button, input, a")) {
      e.preventDefault();
      if (step === "listening") void done();
      else if (step === "bench") void music.toggle();
    }
  }

  // --- the picture ---------------------------------------------------------------------
  let stage = $state<HTMLCanvasElement>(),
    doneButton = $state<HTMLButtonElement>(),
    firstButton = $state<HTMLButtonElement>(),
    /** How far the window has been drawn, in beats, before it is let go. */
    pulled = $state<number>();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const shownFrom = $derived(Math.max(0, Math.min(last, pulled ?? from)));
  /** Which piece is heard, and how far into it. */
  function sounding(): { step: number; piece: number; u: number } | undefined {
    if (clock.status !== "Playing") return;
    const cell = ((music.localCycle(cycleNow()) * PIECES) / bars) % STEPS,
      i = Math.floor(cell + 1e-6);
    return { step: i, piece: order.order[i] ?? -1, u: cell - i };
  }
  const across = (t: number, w: number) => (t / (found!.tops.length * LOOK)) * w;
  onMount(() => {
    firstButton?.focus({ preventScroll: true });
    if (file) void read(file);
    let frame = 0,
      ink = { bg: "#000", ink: "#fff", sub: "#888", line: "#333", accent: "#a8f" },
      inkFor = "";
    const paint = (t: number) => {
      frame = requestAnimationFrame(paint);
      if (!stage) return;
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      if (inkFor !== step) {
        inkFor = step;
        const s = getComputedStyle(stage.parentElement!);
        ink = Object.fromEntries(Object.keys(ink).map((k) => [k, s.getPropertyValue("--" + k).trim() || (ink as any)[k]])) as typeof ink;
      }
      const c = surface(stage, w, h, Math.min(2, devicePixelRatio));
      c.clearRect(0, 0, w, h);
      if (step === "bench" && found) bench(c, w, h);
      else {
        // A record that nobody has cut yet: bars that go by, in the colours of the pieces.
        const wide = Math.max(7, w / 120),
          many = Math.ceil(w / wide) + 1,
          slow = calm.matches ? 0 : (t / 1000) * (step === "thinking" ? 9 : 1.6);
        if (step === "listening" && ear) {
          const now = ear.seconds;
          if (Math.floor(now * 10) !== Math.floor(seconds * 10)) seconds = now;
          const x = ear.last(Math.round(ear.rate * 4)),
            each = Math.floor((ear.rate * 4) / many);
          for (let i = 0; i < many; i++) {
            let top = 0;
            for (let k = x.length - (many - i) * each; k < x.length - (many - i - 1) * each; k += 4) top = Math.max(top, Math.abs(x[k] ?? 0));
            const tall = Math.max(2, Math.min(1, top * 1.6) * h * 0.7);
            c.fillStyle = pieceHue(Math.floor((i / many) * PIECES));
            c.fillRect(i * wide, h / 2 - tall / 2, wide - 2, tall);
          }
        } else
          for (let i = 0; i < many; i++) {
            const at = i + Math.floor(slow),
              u = Math.abs(Math.sin(at * 12.9898) * 43758.5453) % 1,
              hit = at % 8 === 0 ? 1 : at % 4 === 0 ? 0.7 : 0.25 + u * 0.4,
              tall = h * 0.6 * hit;
            c.globalAlpha = 0.2;
            c.fillStyle = pieceHue(Math.floor(at / 8) % PIECES);
            c.fillRect((i - (slow % 1)) * wide, h / 2 - tall / 2, wide - 2, tall);
          }
        c.globalAlpha = 1;
      }
    };
    /** The whole recording above, and below it the loop, as large as there is room for. */
    function bench(c: CanvasRenderingContext2D, w: number, h: number) {
      const f = found!,
        strip = stripTall(h),
        a = across(f.beats[shownFrom], w),
        b = across(f.beats[shownFrom + bars * 4] ?? f.beats.at(-1)!, w),
        col = f.tops.length / w;
      for (let x = 0; x < w; x += 2) {
        let top = 0;
        for (let k = Math.floor(x * col); k <= (x + 1) * col && k < f.tops.length; k++) top = Math.max(top, f.tops[k]);
        const inside = x >= a && x < b,
          tall = Math.max(1, top * (strip - 14));
        c.fillStyle = inside ? pieceHue(Math.min(15, Math.floor(((x - a) / (b - a)) * PIECES))) : ink.sub;
        c.globalAlpha = inside ? 1 : 0.5;
        c.fillRect(x, strip / 2 - tall / 2, 1.4, tall);
      }
      c.globalAlpha = 1;
      c.strokeStyle = ink.ink;
      c.lineWidth = 2;
      c.strokeRect(Math.max(1, a), 2, Math.max(6, Math.min(w - 1, b) - Math.max(1, a)), strip - 4);
      c.fillStyle = ink.line;
      c.fillRect(0, strip, w, 1);
      const x = loopData[0],
        y0 = strip + 12,
        tall = h - y0 - 8,
        wide = w / PIECES,
        on = sounding();
      if (!x || tall < 20) return;
      for (let i = 0; i < PIECES; i++) {
        const lit = on?.piece === i;
        c.fillStyle = pieceHue(i);
        c.globalAlpha = lit ? 0.3 : 0.07;
        c.fillRect(i * wide, y0, wide - 1, tall);
        c.globalAlpha = lit || !on ? 1 : 0.6;
        const many = Math.max(8, Math.floor(wide / 3)),
          each = x.length / PIECES / many;
        for (let k = 0; k < many; k++) {
          let low = 0,
            high = 0;
          for (let q = Math.floor((i * many + k) * each), e = q + each; q < e; q += 5) (low = Math.min(low, x[q] ?? 0)), (high = Math.max(high, x[q] ?? 0));
          c.fillRect(i * wide + (k * (wide - 3)) / many + 1, y0 + tall / 2 - high * tall * 0.48, Math.max(1, (wide - 3) / many - 1), Math.max(1.5, (high - low) * tall * 0.48));
        }
        c.globalAlpha = 1;
        c.fillStyle = lit ? ink.ink : ink.sub;
        c.font = `700 12px ${getComputedStyle(stage!).fontFamily}`;
        c.textBaseline = "top";
        if (tall > 60) c.fillText(String(i + 1), i * wide + 5, y0 + 5);
      }
      if (on && on.piece >= 0) {
        const turned = order.turn[on.step],
          u = turned === 1 ? 1 - on.u : turned === 2 ? (on.u * 2) % 1 / 2 : turned === 3 ? (on.u * 4) % 1 / 4 : on.u;
        c.fillStyle = ink.ink;
        c.fillRect((on.piece + u) * wide - 1, y0, 2, tall);
      }
    }
    frame = requestAnimationFrame(paint);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(later);
      void ear?.stop();
    };
  });
  const stripTall = (h: number) => Math.round(Math.max(44, Math.min(110, h * 0.32)));
  /** A hand on the recording moves the window, and on the loop it plays a piece. */
  function touch(e: PointerEvent) {
    if (step !== "bench" || !found || e.button) return;
    const box = stage!.getBoundingClientRect(),
      x = e.clientX - box.left,
      w = box.width;
    if (e.clientY - box.top > stripTall(box.height)) return strike(Math.max(0, Math.min(15, Math.floor((x / w) * PIECES))));
    e.preventDefault();
    stage!.setPointerCapture(e.pointerId);
    const f = found,
      nearest = (at: number) => f.beats.reduce((best, b, i) => (Math.abs(across(b, w) - at) < Math.abs(across(f.beats[best], w) - at) ? i : best), 0),
      a = across(f.beats[from], w),
      b = across(f.beats[from + bars * 4], w),
      // Taken where it was held, or brought to the finger.
      hold = x >= a && x <= b ? x - a : (b - a) / 2,
      move = (q: PointerEvent) => (pulled = nearest(q.clientX - box.left - hold)),
      up = (q: PointerEvent) => {
        stage!.removeEventListener("pointermove", move);
        stage!.removeEventListener("pointerup", up);
        stage!.removeEventListener("pointercancel", up);
        const to = q.type === "pointerup" ? Math.max(0, Math.min(last, pulled ?? from)) : from;
        pulled = undefined;
        if (to !== from) (from = to), shift(0);
      };
    if (x < a || x > b) move(e);
    stage!.addEventListener("pointermove", move);
    stage!.addEventListener("pointerup", up);
    stage!.addEventListener("pointercancel", up);
  }
  const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  $effect(() => {
    // Nothing that is put by hand goes on being put when the music has stopped.
    if (clock.status !== "Playing") untrack(() => (taking = false));
  });
</script>

<svelte:window onkeydown={keys} />
<div class={["flip", step]} role="dialog" aria-modal="true" aria-label="Flip" tabindex="-1" ondragover={(e) => e.preventDefault()} ondrop={(e) => (e.preventDefault(), void read(e.dataTransfer?.files[0]))}>
  <div class="top">
    <strong>Flip</strong>
    {#if step === "bench" && found}<span class="facts">{called} · {found.loose ? "no beat was found in it" : `${Math.round(found.bpm)} BPM`}</span>{/if}
    <div class="grow"></div>
    <button onclick={leave} aria-label={step === "listening" ? "Stop listening" : draft ? "Throw it away" : "Close"} title={step === "listening" ? "Stop listening" : draft ? "Throw it away" : "Close"}><X /></button>
  </div>
  <div class="stage">
    <canvas bind:this={stage} aria-hidden="true" onpointerdown={touch}></canvas>
    {#if step === "ready"}
      <div class="middle">
        <h1>Cut it up.<br />Flip it.</h1>
        <p>Drop a song, a voice memo or any other sound here. Phase finds the beat, cuts a loop out of it and puts the pieces together in another way.</p>
        <div class="ways">
          <button class="big first" bind:this={firstButton} disabled={asking} onclick={() => picker.click()}><FileAudio />Choose a file</button>
          <button class="big" disabled={asking} onclick={hear}><Mic />{asking ? "Waiting for the microphone" : "Record something"}</button>
        </div>
        <div class="others"><button onclick={pretend} disabled={asking}><Sparkles />Try it with a made-up record</button></div>
        <small>It stays in this browser. What others have recorded is theirs, so ask before you publish it.</small>
      </div>
    {:else if step === "thinking"}
      <div class="middle"><h1 class="soft">Finding the beat</h1></div>
    {/if}
  </div>
  {#if trouble}<p class="trouble" role="alert">{trouble}<button aria-label="Close" onclick={() => (trouble = "")}><X /></button></p>{/if}
  {#if step === "listening"}
    <div class="foot listening">
      <span class="lamp" aria-hidden="true"></span><span class="count">{clockOf(seconds)}</span><small>of {clockOf(LONGEST)}</small>
      <div class="grow"></div>
      <button class="big" onclick={again}>Cancel</button>
      <button class="big first" bind:this={doneButton} onclick={done}><Check />Done</button>
    </div>
  {:else if step === "bench" && found}
    <div class="foot work">
      <div class="scroll">
      <div class="tools">
        <div class="set" role="group" aria-label="Where the loop begins"><button title="A beat earlier" aria-label="A beat earlier" disabled={from <= 0} onclick={() => shift(-1)}><ArrowLeft /></button><span class="bpm">{clockOf(found.beats[shownFrom])}</span><button title="A beat later" aria-label="A beat later" disabled={from >= last} onclick={() => shift(1)}><ArrowRight /></button></div>
        <div class="set bars" role="group" aria-label="How long the loop is">{#each [1, 2, 4] as n}<button aria-pressed={bars === n} disabled={n * 4 > found.beats.length - 1} onclick={() => resize(n)}>{n} {n === 1 ? "bar" : "bars"}</button>{/each}</div>
        <div class="set" role="group" aria-label="If the beat was heard wrong"><button title="The beat is twice as fast as this" disabled={found.bpm > 110} onclick={() => retime(true)}>×2</button><button title="The beat is half as fast as this" disabled={found.bpm < 100} onclick={() => retime(false)}>÷2</button></div>
        <div class="grow"></div>
        <label class="tone">Tone<input type="range" min="0" max="1" step="0.01" style:--v={tone * 100 + "%"} bind:value={tone} oninput={() => soon(80)} /></label>
        <label class="set">Drums<select bind:value={drums} onchange={() => soon(0)}>{#each kits as k}<option>{k.name}</option>{/each}</select></label>
      </div>
      <div class="flips" role="group" aria-label="Ways to flip it">
        {#each flips as f}<button aria-pressed={flip === f.name} title={f.blurb + (flip === f.name ? ". Press again for another one" : "")} onclick={() => choose(f.name)}><b>{f.name}{#if flip === f.name && f.name !== "As it was"}<Dices />{/if}</b><small>{f.blurb}</small></button>{/each}
      </div>
      <div class="hands">
        <Steps order={order.order} turn={order.turn} length={STEPS} bind:piece bind:how at={() => sounding()?.step ?? -1} change={put} begin={remember} press={strike} />
      </div>
      </div>
      <div class="tools last">
        <button class="boxed" title={clock.status === "Playing" ? "Pause" : "Play"} aria-label={clock.status === "Playing" ? "Pause" : "Play"} onclick={() => music.toggle()}>{#if clock.status === "Playing"}<Pause fill="currentColor" />{:else}<Play fill="currentColor" />{/if}</button>
        <button class="bordered" aria-pressed={taking} disabled={clock.status !== "Playing"} title="What you play on the pieces is put where the music is. Keys 1 to 4, Q to R, A to F and Z to V play them too" onclick={() => (taking = !taking)}><Circle fill={taking ? "currentColor" : "none"} />Play it in</button>
        <div class="set" role="group" aria-label="Tempo"><button aria-label="Slower" title="Slower" onclick={() => pace(bpm - 2)}><Minus /></button><span class="bpm" title={semis ? `${semis > 0 ? "+" : ""}${semis} semitones: it is a record, so faster is higher` : "As fast as the recording"}><b>{Math.round(bpm)}</b> BPM</span><button aria-label="Faster" title="Faster" onclick={() => pace(bpm + 2)}><Plus /></button></div>
        <button class="bordered" disabled={!past.length} onclick={back}><Undo2 />Undo</button>
        <div class="grow"></div>
        <button class="bordered" disabled={busy} title="Another file" aria-label="Another file" onclick={() => picker.click()}><FileAudio /><span>Another file</span></button>
        <button class="big first" disabled={busy} onclick={stay}><Check />Keep it</button>
      </div>
    </div>
  {/if}
  <input hidden type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.flac,.aif,.aiff" bind:this={picker} onchange={(e) => read(e.currentTarget.files?.[0])} />
</div>

<style>
  .flip {
    position: fixed;
    inset: 0;
    z-index: 42;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--ink);
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    animation: come 0.35s both;
  }
  .ways,
  .others {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .others {
    margin-top: 14px;
  }
  .grow {
    flex: 1;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 16px;
    height: 46px;
    padding: 0 6px 0 16px;
    flex: none;
  }
  .top strong {
    font: 800 21px/1 var(--display);
    font-stretch: 130%;
  }
  .top button {
    min-width: 40px;
    min-height: 40px;
  }
  .facts {
    color: var(--sub);
    font-size: 13px;
  }
  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .middle {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: safe center;
    overflow: auto;
    text-align: center;
    padding: 16px 20px 46px;
  }
  h1 {
    font: 850 clamp(34px, min(8vw, 11vh), 96px) / 1 var(--display);
    font-stretch: 135%;
    text-wrap: balance;
  }
  h1.soft {
    font-size: clamp(24px, 4.5vw, 52px);
  }
  .middle p {
    max-width: 52ch;
    margin: 22px 0 28px;
    font-size: 15px;
    line-height: 1.55;
    color: var(--soft);
  }
  .middle small {
    margin-top: 22px;
    color: var(--sub);
    font-size: 12.5px;
  }
  .others button {
    min-height: 40px;
    color: var(--sub);
  }
  .big {
    min-height: 48px;
    padding: 0 22px;
    font-size: 14.5px;
    border: 1px solid var(--edge);
    background: var(--bg);
  }
  .big.first {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }
  .big.first:not(:disabled):hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on);
  }
  .trouble {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 6px 12px;
    color: var(--warn);
    font-size: 13.5px;
    line-height: 1.45;
    flex: none;
  }
  .foot {
    flex: none;
    border-top: 1px solid var(--line);
    background: var(--panel);
    height: auto;
    padding: 12px 14px;
  }
  .lamp {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--bad);
    animation: lamp 1.2s infinite alternate;
  }
  .count {
    font-size: 20px;
    font-variant-numeric: tabular-nums;
  }
  .foot small {
    color: var(--sub);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .tools .boxed {
    width: 48px;
  }
  .tools [aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--accent);
  }
  .set {
    display: flex;
    align-items: center;
    border: 1px solid var(--edge);
    height: 40px;
  }
  .set button {
    min-width: 38px;
    height: 100%;
  }
  .bpm {
    min-width: 78px;
    text-align: center;
    color: var(--sub);
    font-size: 12.5px;
  }
  .bpm b {
    color: var(--ink);
    font-size: 15px;
  }
  .bench canvas {
    touch-action: none;
    cursor: pointer;
  }
  .bench .stage {
    min-height: 130px;
  }
  .listening.foot {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .work,
  .scroll {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    min-height: 0;
  }
  .work {
    flex: 0 1 auto;
    overflow: hidden;
  }
  .scroll {
    margin: 0 -14px;
    padding: 0 14px;
    overflow: hidden auto;
    scrollbar-width: thin;
  }
  .scroll > * {
    flex: none;
  }
  .last {
    flex: none;
  }
  @media (min-width: 900px) {
    .hands {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 5fr);
      grid-template-rows: auto 1fr;
      column-gap: 16px;
    }
    .hands > :global(.pads) {
      grid-row: span 2;
    }
    .hands > :global(.how) {
      margin-top: 0;
    }
  }
  .tools > button,
  .tools select {
    min-height: 40px;
  }
  .set button {
    padding: 0 10px;
    font-size: 13px;
  }
  label.set {
    padding-left: 12px;
    font-size: 13px;
    color: var(--sub);
  }
  .set select {
    height: 100%;
    min-height: 0;
    padding: 0 10px;
    border: 0;
    background: none;
    color: var(--ink);
    font-size: 13px;
  }
  .set option {
    background: var(--panel);
  }
  .tone {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13px;
    color: var(--sub);
  }
  .tone input {
    width: 130px;
  }
  .flips {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 8px;
  }
  .flips button {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    min-height: 54px;
    padding: 8px 12px;
    border: 1px solid var(--edge);
    white-space: normal;
    text-align: left;
  }
  .flips b {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 800 16px/1.1 var(--display);
    font-stretch: 115%;
  }
  .flips small {
    font-size: 12px;
  }
  .flips [aria-pressed="true"] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on);
  }
  .flips [aria-pressed="true"] small {
    color: inherit;
  }
  @media (max-width: 1000px) {
    .flips {
      flex: none;
      grid-auto-flow: column;
      grid-template-columns: none;
      grid-auto-columns: minmax(138px, 1fr);
      overflow: auto hidden;
      margin: 0 -14px;
      padding: 0 14px;
      scrollbar-width: none;
    }
  }
  @media (max-width: 600px) {
    .ways {
      flex-direction: column;
      width: min(320px, 100%);
    }
    .tools > .grow {
      display: none;
    }
    .tools > .bordered,
    .tools > .set,
    .tone {
      flex: 1 1 auto;
    }
    .tone input {
      flex: 1;
      width: 60px;
    }
    .last > .bordered span {
      display: none;
    }
    .last > .bordered[aria-label] {
      flex: 0 0 44px;
      padding: 0;
    }
    .tools .big.first {
      flex: 2 1 130px;
    }
    .flips small {
      display: none;
    }
    .flips button {
      min-height: 42px;
    }
  }
  @media (max-height: 760px) {
    .flips small {
      display: none;
    }
    .flips button {
      min-height: 40px;
    }
  }
  @media (max-height: 560px) {
    .middle p {
      margin: 10px 0 14px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .flip,
    .lamp {
      animation: none;
    }
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  @keyframes lamp {
    to {
      opacity: 0.35;
    }
  }
</style>
