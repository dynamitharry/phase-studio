<script lang="ts">
  // The portable itself: case, screen, knobs, steps and keys. It is the same one
  // in Patch, on a panel and in Player. Who owns it says what its knobs turn.
  import { onMount } from "svelte";
  import { Delete, Minus, PenLine, Pin, Plus } from "lucide-svelte";
  import type { Hands } from "../panel/hands";
  import type { Group, Patch, Values } from "../patch/graph";
  import { inScale } from "../patch/hand";
  import { drumRows } from "../patch/modules";
  import { surface } from "../patch/canvas";
  import { bodyOf, critterOf } from "./look";
  import { degreeOf, lamps, pedal, stepAt, stepsOf, turnedTo, voiceOf, written, type Dial } from "./portable";
  import { paintScreen } from "./screen";
  import type { Kept } from "./machine";
  import { pace, painted } from "./screens";
  let {
    p, g, hands, dials, turn, at = (d) => turnedTo(d), says, begin = () => {}, end = () => {}, time, loud, write, addSteps, quiet = false, typing = false, still = false,
  }: {
    p: Patch;
    g: Group;
    hands: Hands;
    dials: Dial[];
    turn: (d: Dial, u: number) => void;
    /** Where a knob really is, whoever moves it. */
    at?: (d: Dial) => number;
    says: (d: Dial, u: number) => string;
    begin?: () => void;
    end?: () => void;
    /** Cycles since the song began, or less than zero while nothing plays. */
    time: () => number;
    /** How strong it is now, 0 to 1. */
    loud: () => number;
    /** Change the steps. Without it they are only shown. */
    write?: (values: Values) => void;
    addSteps?: () => void;
    quiet?: boolean;
    /** The keys of the computer play it. */
    typing?: boolean;
    still?: boolean;
  } = $props();
  const body = $derived(bodyOf(g.look)),
    voice = $derived(voiceOf(p, g)),
    drums = $derived(voice?.type === "drums"),
    steps = $derived(stepsOf(p, g));
  const own = "case" + Math.random().toString(36).slice(2, 7) + ":";
  let wide = $state(760),
    tall = $state(440),
    row = $state(0),
    shift = $state(0),
    latch = $state(false),
    writing = $state(false),
    cursor = $state(0),
    here = $state(-1),
    held = $state.raw<{ note: number; row: number }[]>([]),
    seen = $state.raw<number[]>([]);
  /** Held upright, or in a narrow place, it folds: fewer keys, as large as before. */
  const folds = $derived(wide / tall < 1.15 || wide < 470);
  const size = $derived(folds ? [400, 600] : [780, 452]);
  const scale = $derived(Math.min(wide / size[0], tall / size[1], 1.5));
  const row16 = $derived(steps ? lamps(steps, row) : []);

  const bright = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) > 120;

  // --- fingers ------------------------------------------------------------------
  const down = new Map<string, { note: number; row: number }>();
  let last: { note: number; force: number } | undefined;
  function play(id: string, note: number, force: number, drum = 0) {
    if (!voice) return;
    down.set(id, { note, row: drum });
    last = { note, force };
    if (drums) row = drum;
    hands.press(own + id + "/0", voice.id, drums ? 48 : note, +force.toFixed(2), drum);
    look();
    if (writing && write && steps) {
      // While it plays a note lands on the step that sounds. Otherwise they come one after the other.
      const now = nearest(),
        i = now < 0 ? cursor : now;
      const to = steps,
        step = drums ? 0 : degreeOf(p, voice, note);
      // The note first, and what is written about it after.
      setTimeout(() => write?.(written(stepsOf(p, g) ?? to, i, step, force > 0.85 ? 1 : +force.toFixed(1), drum)));
      if (now < 0) cursor = (i + 1) % row16.length;
    }
  }
  function lift(id: string) {
    if (!down.delete(id)) return;
    hands.lift(own + id + "/0");
    look();
  }
  /** The keys that are down, seen in the same moment. */
  function look() {
    const mine = hands.held().filter((h) => h.id.startsWith(own)).map((h) => ({ note: h.note, row: down.get(h.id.slice(own.length, -2))?.row ?? 0 }));
    if (mine.map((m) => m.note + "." + m.row).join() !== held.map((m) => m.note + "." + m.row).join()) held = mine;
  }
  function release() {
    for (const id of [...down.keys()]) lift(id);
  }
  /** A little late is still the step before, and a little early the next one. */
  function nearest(): number {
    const now = time();
    if (now < 0 || !steps) return -1;
    const long = steps.type === "drums" ? 1 / 16 : steps.values.bars / steps.values.length;
    return stepAt(steps, now + long / 2) % row16.length;
  }
  const black = [1, 3, 6, 8, 10],
    whites = [0, 2, 4, 5, 7, 9, 11];
  const octaves = $derived(folds ? 1 : 2);
  const first = $derived(12 * ((typeof voice?.values.octave === "number" ? voice.values.octave : 3) + 1 + shift));
  const keys = $derived(Array.from({ length: octaves * 12 + 1 }, (_, i) => ({ note: first + i, dark: black.includes(i % 12), x: Math.floor(i / 12) * 7 + (black.includes(i % 12) ? whites.filter((w) => w < i % 12).length : whites.indexOf(i % 12)) })));
  const many = $derived(octaves * 7 + 1);
  const spot = (e: PointerEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      fit = (v: number) => Math.max(0, Math.min(0.9999, v));
    return { x: fit((e.clientX - b.left) / b.width), y: fit((e.clientY - b.top) / b.height) };
  };
  function keyAt(q: { x: number; y: number }) {
    const x = q.x * many;
    const dark = q.y < 0.46 && keys.find((k) => k.dark && Math.abs(x - k.x) < 0.46);
    return (dark || keys.find((k) => !k.dark && k.x === Math.floor(x))!).note;
  }
  const fingers = new Map<number, string>();
  let runs = 0;
  function press(e: PointerEvent) {
    if (quiet || e.button) return;
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    const q = spot(e);
    if (drums) {
      const i = Math.floor(q.x * 5),
        id = "f" + ++runs;
      fingers.set(e.pointerId, id);
      return play(id, i, 0.45 + 0.55 * q.y, i);
    }
    const note = keyAt(q);
    // A key that is held by itself is let go by the same key.
    const sounds = new Set(hands.held().map((h) => h.id)),
      there = latch && [...down].find(([id, d]) => d.note === note && sounds.has(own + id + "/0"));
    if (there) return lift(there[0]);
    const id = "f" + ++runs;
    if (!latch) fingers.set(e.pointerId, id);
    play(id, note, 0.45 + 0.55 * q.y);
  }
  function slide(e: PointerEvent) {
    const id = fingers.get(e.pointerId);
    if (!id || drums) return;
    const q = spot(e),
      note = keyAt(q);
    if (down.get(id)?.note === note) return;
    lift(id);
    const next = "f" + ++runs;
    fingers.set(e.pointerId, next);
    play(next, note, 0.45 + 0.55 * q.y);
  }
  function up(e: PointerEvent) {
    const id = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (id) lift(id);
  }
  /** Keys are held by the pin, and sound without a finger. */
  export const pinned = () => latch && hands.held().some((h) => h.id.startsWith(own));
  let given: Kept | undefined;
  /** Leave what the pin holds to the panel that comes instead. */
  export const leaves = () => (pinned() ? (given = { own, shift, runs, down }) : undefined);
  const move = (by: number) => (release(), (shift = Math.max(-3, Math.min(3, shift + by))));
  function hold() {
    latch = !latch;
    if (!latch) release();
  }
  const LETTERS = "awsedftgyhujkolp";
  function typed(e: KeyboardEvent, on: boolean) {
    if (!typing || quiet) return;
    const k = e.key.toLowerCase(),
      i = LETTERS.indexOf(k);
    if (!on) return void (i >= 0 && k.length === 1 && !latch && lift("k" + k));
    if ((e.target as Element).closest?.("input, textarea, select, dialog") || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey || k.length !== 1) return;
    if (i >= 0) {
      e.preventDefault();
      if (e.repeat) return;
      if (latch && hands.held().some((h) => h.id === own + "k" + k + "/0")) return lift("k" + k);
      if (drums) {
        const pad = "asdfg".indexOf(k);
        if (pad >= 0) play("k" + k, pad, 0.9, pad);
      } else play("k" + k, first + i, 0.8);
    } else if (k === "z" || k === "x") move(k === "z" ? -1 : 1);
  }
  /** From a keyboard on a cable. */
  export function note(n: number, force: number) {
    if (force > 0) play("m" + n, drums ? n % 5 : n, force, drums ? n % 5 : 0);
    else lift("m" + n);
  }

  // --- steps -----------------------------------------------------------------------
  function tapStep(i: number) {
    if (!write || !steps) return;
    if (writing) return void (cursor = i);
    const to = row16[i].on ? null : drums ? 0 : last && voice ? degreeOf(p, voice, last.note) : 0;
    write(written(steps, i, to, 1, row));
  }
  function rest() {
    if (!write || !steps) return;
    write(written(steps, cursor, null, 1, row));
    cursor = (cursor + 1) % row16.length;
  }

  // --- knobs ------------------------------------------------------------------------
  let grip: { id: number; d: Dial; u: number; y: number } | undefined,
    told = $state.raw<{ d: Dial; until: number }>();
  const nameOf = (d: Dial) => d.node + "/" + d.key;
  const tell = (d: Dial) => (told = { d, until: performance.now() + 1100 });
  function grab(e: PointerEvent, d: Dial) {
    if (quiet || e.button || grip) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    grip = { id: e.pointerId, d, u: at(d), y: e.clientY - e.clientX };
    begin();
    tell(d);
  }
  function wind(e: PointerEvent) {
    if (e.pointerId !== grip?.id) return;
    turn(grip.d, Math.max(0, Math.min(1, grip.u + (grip.y - (e.clientY - e.clientX)) / (e.shiftKey ? 700 : 170))));
    tell(grip.d);
  }
  function drop(e: PointerEvent) {
    if (e.pointerId !== grip?.id) return;
    grip = undefined;
    end();
  }
  function nudge(e: KeyboardEvent, d: Dial) {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!by || quiet) return;
    e.preventDefault();
    e.stopPropagation();
    const o = d.param.options;
    begin();
    turn(d, Math.max(0, Math.min(1, at(d) + (by * (o ? 1 / Math.max(1, o.length - 1) : e.shiftKey ? 0.1 : 0.02)))));
    end();
    tell(d);
  }

  // --- what is seen --------------------------------------------------------------------
  let screen: HTMLCanvasElement;
  const NAMES = ["C", "C%", "D", "D%", "E", "F", "F%", "G", "G%", "A", "A%", "B"].map((n) => n.replace("%", "#"));
  onMount(() => {
    let then = 0;
    const past: number[] = Array(40).fill(0),
      calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paint = (now: number) => {
      if (!screen?.clientWidth) return;
      look();
      const t = time(),
        lamp = steps ? stepAt(steps, t) : -1;
      if (lamp !== here) here = lamp;
      const next = dials.map((d) => Math.round(at(d) * 200) / 200);
      if (next.join() !== seen.join()) seen = next;
      past.push(Math.min(1, loud() * 1.8));
      past.shift();
      if (told && now > told.until && !grip) told = undefined;
      const knob = told && dials.find((d) => nameOf(d) === nameOf(told!.d)),
        u = knob ? at(knob) : 0;
      // With many machines in sight the pictures wait. The lamps and the knobs do not.
      if (pace.low && now - then < 95) return;
      then = now;
      const w = screen.clientWidth,
        h = screen.clientHeight;
      paintScreen(surface(screen, w, h, Math.min(3, devicePixelRatio * Math.max(1, scale))), w, h, {
        name: g.name,
        critter: critterOf(g.look).frames,
        lamps: row16,
        at: lamp,
        cursor,
        writing,
        loud: past,
        notes: held.map((m) => (drums ? drumRows[m.row] : NAMES[m.note % 12] + (Math.floor(m.note / 12) - 1))),
        beat: t < 0 ? -1 : t * 4,
        still: still || calm,
        hint: !voice ? (pedal(p, g) ? "SOUND IN\nSOUND OUT" : "NO SOUND\nIN HERE") : writing && t < 0 && !held.length ? "STEP " + (cursor + 1) + "\nPRESS A KEY" : "",
        ...(knob ? { knob: { label: knob.label, text: says(knob, u), u } } : {}),
      }, body.glass, body.ink);
    };
    const stop = painted({ el: screen, paint, brisk: true });
    const hidden = () => document.hidden && gone(),
      gone = () => (given?.taken || release(), fingers.clear());
    addEventListener("blur", gone);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      stop();
      removeEventListener("blur", gone);
      document.removeEventListener("visibilitychange", hidden);
      gone();
      if (grip) end();
    };
  });
  // The recordings are there before the first finger is.
  $effect(() => {
    if (!quiet && voice) return hands.warm(voice.id, drums ? [48] : keys.map((k) => k.note), drums ? drumRows.map((_, i) => i) : [0]);
  });
</script>

<svelte:window onkeydown={(e) => typed(e, true)} onkeyup={(e) => typed(e, false)} />
<div class="room" bind:clientWidth={wide} bind:clientHeight={tall}>
  <div class={["case", "is-" + (g.look?.body ?? "bone"), { folds, quiet }]} data-portable={g.name} role="group" aria-label={g.name + ", portable"}
    style:width={size[0] + "px"} style:height={size[1] + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`}
    style:--light={body.shell[0]} style:--shade={body.shell[1]} style:--print={body.print} style:--key={body.keys} style:--dark={body.dark} style:--glass={body.glass} style:--dot={body.ink} style:--lit={body.lit}>
    {#if wide - size[0] * scale > 44}<div class="strap" aria-hidden="true"><i></i></div>{/if}
    <div class="shell" aria-hidden="true">
      {#if g.look?.body === "clear"}
        <!-- The case can be seen through, so there is something to see. -->
        <svg class="board" viewBox="0 0 780 452" preserveAspectRatio="none"><g fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 60H90L120 90V250L150 280H360M20 74H84L108 98V262L140 294H380M700 40V120L670 150H520L490 180V300M716 40V126L678 164H526L504 186V300M40 420V330L70 300H120M360 20V160L330 190H200M374 20V168L340 202H200M740 420V260L700 220H600M560 430V360L590 330H700" />
          <rect x="150" y="196" width="120" height="70" rx="3" /><rect x="560" y="190" width="70" height="70" rx="3" /><circle cx="440" cy="330" r="34" /><circle cx="440" cy="330" r="22" /><rect x="60" y="340" width="90" height="46" rx="8" />
        </g></svg>
      {/if}
      <i class="screw a"></i><i class="screw b"></i><i class="screw c"></i><i class="screw d"></i>
    </div>
    <div class="top">
      <div class="glass"><canvas bind:this={screen} aria-hidden="true"></canvas></div>
      <div class="dials">
        {#each dials as d, i (nameOf(d))}
          {const u = $derived(seen[i] ?? 0)}
          <div class="dial" role="slider" tabindex={quiet ? -1 : 0} aria-label={d.param.full ?? d.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(u * 100)} aria-valuetext={says(d, u)} title={(d.param.full ?? d.label) + " · drag up or down"}
            onpointerdown={(e) => grab(e, d)} onpointermove={wind} onpointerup={drop} onpointercancel={drop} onlostpointercapture={drop} onkeydown={(e) => nudge(e, d)}>
            <span class="cap" style:--mark={body.marks[i % 4]} style:--hand={bright(body.marks[i % 4]) ? "#111014" : "#ffffff"} style:transform={`rotate(${-140 + u * 280}deg)`}><i></i></span>
            <span class="tag">{d.label}</span>
          </div>
        {/each}
      </div>
      <div class="grille" aria-hidden="true"></div>
    </div>
    <div class="print"><b>{g.name}</b><span>phase portable</span></div>
    <div class="line">
      <div class="lamps" role="group" aria-label={drums ? "Steps of " + drumRows[row] : "Steps"}>
        {#if steps}
          {#each row16 as l, i (i)}
            <button class={["lamp", { on: l.on, now: i === here, next: writing && i === cursor, beat: i % 4 === 0 }]} style:--force={l.on ? 0.35 + 0.65 * l.force : 0} aria-pressed={l.on} aria-label={"Step " + (i + 1)} disabled={!write || quiet} onclick={() => tapStep(i)}></button>
          {/each}
        {:else if addSteps}<button class="give" disabled={quiet} onclick={addSteps}><Plus />Give it sixteen steps</button>
        {:else}<span class="bare" aria-hidden="true"></span>{/if}
      </div>
      <div class="small">
        {#if write && steps}
          <button aria-pressed={writing} disabled={quiet} title="Write: what you play lands in the steps" aria-label="Write steps" onclick={() => ((writing = !writing), (cursor = 0))}><PenLine /></button>
          {#if writing}<button disabled={quiet} title="Leave this step empty" aria-label="Leave this step empty" onclick={rest}><Delete /></button>{/if}
        {/if}
        {#if voice && !drums}
          <button aria-pressed={latch} disabled={quiet} title="Hold: a key sounds until you press it again" aria-label="Hold keys" onclick={hold}><Pin /></button>
          <button disabled={quiet || shift <= -3} title="An octave down (Z)" aria-label="An octave down" onclick={() => move(-1)}><Minus /></button>
          <button disabled={quiet || shift >= 3} title="An octave up (X)" aria-label="An octave up" onclick={() => move(1)}><Plus /></button>
        {/if}
      </div>
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class={["board-keys", { drums }]} role="group" aria-label={drums ? "Pads" : "Keys"} onpointerdown={press} onpointermove={slide} onpointerup={up} onpointercancel={up} onlostpointercapture={up} oncontextmenu={(e) => e.preventDefault()}>
      {#if drums}
        {#each drumRows as name, i}<span class={["pad", { lit: held.some((h) => h.row === i), chosen: row === i }]} data-pad={name} style:--mark={body.marks[i % 4]}><b>{name}</b></span>{/each}
      {:else}
        {#if !voice}<span class="through">{pedal(p, g) ? "Cable a sound into it in the patch" : "Nothing in here can be played"}</span>{/if}
        {#each voice ? keys : [] as k (k.note)}
          <span class={["key", { dark: k.dark, away: !inScale(p, k.note), lit: held.some((h) => h.note === k.note) }]} data-note={k.note} style:left={((k.dark ? k.x - 0.42 : k.x) / many) * 100 + "%"} style:width={((k.dark ? 0.84 : 1) / many) * 100 + "%"}><i>{#if k.note % 12 === 0}<small>C{Math.floor(k.note / 12) - 1}</small>{/if}</i></span>
        {/each}
      {/if}
    </div>
  </div>
</div>

<style>
  .room {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .case {
    position: absolute;
    left: 50%;
    top: 50%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 30px 34px 28px;
    color: var(--print);
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .shell {
    position: absolute;
    inset: 10px;
    border-radius: 30px 30px 44px 30px;
    background: linear-gradient(165deg, var(--light), var(--shade));
    box-shadow:
      inset 0 2px 1px #ffffffa0,
      inset 0 -5px 7px #00000038,
      inset 3px 0 4px #ffffff30,
      0 1px 0 2px color-mix(in srgb, var(--shade) 62%, black),
      0 7px 0 2px color-mix(in srgb, var(--shade) 48%, black);
  }
  .is-clear .shell {
    background: linear-gradient(165deg, color-mix(in srgb, var(--light) 62%, transparent), color-mix(in srgb, var(--shade) 72%, transparent)), #1d1446;
  }
  .board {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    color: #64f5c8;
    opacity: 0.34;
  }
  .screw {
    position: absolute;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: linear-gradient(40deg, transparent 42%, #0009 42% 58%, transparent 58%), color-mix(in srgb, var(--shade) 80%, black);
  }
  .a { left: 13px; top: 13px; }
  .b { right: 13px; top: 13px; rotate: 50deg; }
  .c { left: 13px; bottom: 13px; rotate: 100deg; }
  .d { right: 18px; bottom: 18px; rotate: 20deg; }
  /* Something to carry it by. */
  .strap {
    position: absolute;
    left: -7px;
    top: 56px;
    width: 30px;
    height: 104px;
    border: 7px solid color-mix(in srgb, var(--lit) 82%, black);
    border-right: 0;
    border-radius: 18px 0 0 18px;
  }
  .strap i {
    position: absolute;
    left: -9px;
    top: 34px;
    width: 11px;
    height: 24px;
    background: var(--light);
  }
  .top,
  .print,
  .line,
  .board-keys {
    position: relative;
  }
  .top {
    display: flex;
    gap: 20px;
    height: 142px;
  }
  .glass {
    flex: none;
    width: 318px;
    padding: 9px 11px;
    border-radius: 12px 12px 20px 12px;
    background: #08080a;
    box-shadow: inset 0 0 0 2px #000, 0 1px 0 #ffffff66;
  }
  .glass canvas {
    position: static;
    display: block;
    width: 100%;
    height: 100%;
    background: var(--glass);
    border-radius: 3px;
  }
  .dials {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    align-content: space-evenly;
    gap: 6px 4px;
    min-width: 0;
  }
  .dials:has(> :nth-child(4):last-child) {
    grid-template-columns: repeat(2, 1fr);
  }
  .dial {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 0;
    cursor: ns-resize;
    touch-action: none;
    outline-offset: 2px;
    border-radius: 8px;
  }
  .dial:focus-visible {
    outline: 2px solid var(--print);
  }
  .cap {
    position: relative;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--mark);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--shade) 60%, black), inset 0 0 0 5px #ffffff26;
  }
  .cap i {
    position: absolute;
    left: 20px;
    top: 3px;
    width: 4px;
    height: 17px;
    border-radius: 2px;
    background: var(--hand);
  }
  .tag {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 650 12px/1.15 var(--mono);
  }
  .grille {
    flex: none;
    align-self: center;
    width: 118px;
    height: 118px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--shade) 25%, black) 0 2.7px, transparent 3.2px) 50% 50% / 11.8px 11.8px;
  }
  .print {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    height: 34px;
    white-space: nowrap;
  }
  .print b {
    overflow: hidden;
    text-overflow: ellipsis;
    font: 850 32px/1.1 var(--display);
    font-stretch: 130%;
  }
  .print span {
    font: 650 12px var(--mono);
  }
  .line {
    display: flex;
    gap: 14px;
    height: 34px;
  }
  .lamps {
    flex: 1;
    display: flex;
    gap: 5px;
    min-width: 0;
  }
  .lamp {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border-radius: 7px;
    background: color-mix(in srgb, var(--dark) 88%, transparent);
    box-shadow: inset 0 -3px 0 #0006;
    opacity: 1;
  }
  .lamp.beat {
    box-shadow: inset 0 -3px 0 #0006, 0 5px 0 -3px var(--print);
  }
  .lamp:hover:hover {
    background: color-mix(in srgb, var(--dark) 70%, white);
  }
  .lamp.on.on {
    background: color-mix(in srgb, var(--lit) calc(var(--force) * 100%), var(--dark));
  }
  .lamp.now.now {
    background: #fff;
  }
  .lamp.next {
    outline: 3px solid var(--print);
    outline-offset: 1px;
  }
  .give {
    width: 100%;
    height: 100%;
    border: 2px dashed color-mix(in srgb, var(--print) 60%, transparent);
    border-radius: 9px;
    font: 650 13px var(--mono);
    color: var(--print);
  }
  .bare {
    flex: 1;
    align-self: center;
    height: 2px;
    background: color-mix(in srgb, var(--print) 50%, transparent);
  }
  .small {
    display: flex;
    gap: 5px;
  }
  .small button,
  .give:hover:hover {
    color: var(--print);
    background: color-mix(in srgb, var(--light) 60%, transparent);
  }
  .small button {
    width: 36px;
    height: 34px;
    padding: 0;
    border-radius: 9px;
    box-shadow: 0 2px 0 color-mix(in srgb, var(--shade) 55%, black);
  }
  .small button[aria-pressed="true"] {
    color: var(--light);
    background: var(--print);
  }
  .board-keys {
    flex: 1;
    min-height: 0;
    margin: 0 -3px;
    touch-action: none;
    cursor: pointer;
  }
  .key {
    position: absolute;
    bottom: 0;
    display: block;
    height: 54%;
    padding: 0 3px;
    pointer-events: none;
  }
  .key.dark {
    top: 0;
    height: 42%;
  }
  .key i {
    width: auto;
    display: flex;
    align-items: end;
    justify-content: center;
    height: calc(100% - 4px);
    padding-bottom: 6px;
    border-radius: 11px;
    font-style: normal;
    color: #2a2824;
    background: var(--key);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--key) 50%, black), inset 0 1px 0 #ffffffb0;
  }
  .key.dark i {
    border-radius: 20px;
    background: var(--dark);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--dark) 40%, black), inset 0 1px 0 #ffffff30;
  }
  /* Keys that are not in the scale of the patch stand back a little. */
  .key.away i {
    background: color-mix(in srgb, var(--key) 72%, var(--shade));
  }
  .key.dark.away i {
    background: color-mix(in srgb, var(--dark) 78%, var(--shade));
  }
  .key small {
    color: inherit;
    font: 650 11px/1 var(--mono);
  }
  .key.lit.lit i,
  .pad.lit.lit {
    translate: 0 3px;
    color: #16110d;
    background: var(--lit);
    box-shadow: 0 1px 0 color-mix(in srgb, var(--lit) 40%, black);
  }
  .through {
    display: grid;
    place-content: center;
    height: 100%;
    border: 2px dashed color-mix(in srgb, var(--print) 45%, transparent);
    border-radius: 16px;
    font: 650 14px var(--mono);
    pointer-events: none;
  }
  .drums {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 10px;
    margin: 0;
  }
  .pad {
    display: flex;
    align-items: end;
    margin-bottom: 5px;
    padding: 10px 12px;
    border-radius: 16px;
    color: #2a2824;
    background: var(--key);
    box-shadow: 0 5px 0 color-mix(in srgb, var(--key) 50%, black), inset 0 1px 0 #ffffffb0;
    pointer-events: none;
  }
  .pad.chosen {
    outline: 3px solid var(--print);
    outline-offset: -7px;
  }
  .pad b {
    font: 800 18px/1 var(--display);
  }
  /* Upright: the screen above the knobs, and one octave of keys. */
  .folds {
    padding: 28px 30px;
  }
  .folds .top {
    flex-wrap: wrap;
    gap: 12px;
    height: 276px;
  }
  .folds .glass {
    width: 100%;
    height: 150px;
  }
  .folds .grille {
    display: none;
  }
  .folds .dials,
  .folds .dials:has(> :nth-child(4):last-child) {
    height: 114px;
    grid-template-columns: repeat(auto-fit, minmax(50px, 1fr));
  }
  .folds .line {
    flex-direction: column;
    gap: 9px;
    height: 74px;
  }
  .folds .lamps {
    flex: none;
    height: 30px;
    gap: 3px;
  }
  .folds .lamp {
    border-radius: 5px;
  }
  .folds .small {
    justify-content: end;
  }
  .folds .drums {
    gap: 6px;
  }
  .folds .pad {
    padding: 8px;
  }
  .folds .pad b {
    font-size: 14px;
  }
  @media (pointer: coarse) {
    .dial {
      padding: 2px 6px;
    }
  }
</style>
