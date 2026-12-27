<script lang="ts">
  // A piece of a take as an instrument: where it begins and ends, what goes
  // round, and which key it is.
  import { Play, Square, Wand2 } from "lucide-svelte";
  import { surface } from "../patch/canvas";
  import type { Recorded } from "./capture";
  import { barAt, secondAt, type Take } from "./log";
  import { noteName } from "./midi";
  import { LONGEST, cutOut, keepSound, lineOf, listen, type Cut, type KeptSound } from "./resample";
  import { pitchOf, together, topOf, type Part, type Stereo } from "./wav";

  let { take, sound, span = $bindable(), loud, blocked, work, put, code, say }: {
    take: Take;
    sound: Recorded;
    span?: [number, number];
    /** The volume of the whole mix, 0 to 1. */
    loud: number;
    /** Something is being recorded, so nothing else may sound. */
    blocked: boolean;
    work: <T>(what: string, f: () => Promise<T>) => Promise<T | undefined>;
    /** Into the patch that is open. Nothing when the piece is written by hand. */
    put?: (k: KeptSound) => boolean;
    code: (line: string) => void;
    say: (text: string) => void;
  } = $props();
  let from = $state<string[]>([]),
    kind = $state<"wet" | "dry">("wet"),
    unit = $state<"bars" | "seconds">("bars"),
    looped = $state(false),
    loop = $state<[number, number]>([0, 0]),
    root = $state(60),
    level = $state(true),
    name = $state(""),
    preview = $state.raw<ReturnType<typeof listen>>(),
    piece = $state.raw<Stereo>(),
    guess = $state(""),
    kept = $state.raw<KeptSound>(),
    head = $state(0);
  // Without a mark it is the first bars.
  $effect(() => {
    if (!span) span = [Math.max(0, barAt(take, 0)), Math.min(barAt(take, take.seconds), Math.ceil(barAt(take, 0)) + 2)];
  });
  const rate = $derived(sound.rate),
    frame = (b: number) => Math.max(0, Math.min(sound.frames, Math.round(secondAt(take, b) * rate))),
    a = $derived(span ? frame(span[0]) : 0),
    b = $derived(span ? frame(span[1]) : 0),
    long = $derived((b - a) / rate),
    all = $derived(from.length === 0),
    parts = $derived.by((): Part[] => (all ? [{ tape: sound.master, from: 0, to: sound.frames }] : sound.tracks.filter((t) => from.includes(t.name)).map((t) => ({ tape: t[kind], from: 0, to: sound.frames })))),
    says = $derived(all ? take.name : from.join(" and ")),
    fits = $derived(b - a > rate * 0.01 && long <= LONGEST);
  $effect(() => {
    // The loop stays inside the piece.
    const [x, y] = loop;
    if (x < a || y > b || y - x < 64) loop = [a, b];
  });
  $effect(() => {
    const [p, x, y] = [parts, a, b];
    kept = undefined;
    let gone = false;
    const t = setTimeout(async () => {
      if (y <= x || y - x > rate * LONGEST) return void (piece = undefined);
      const got = await together(p, x, y - x);
      if (!gone) piece = got;
    }, 120);
    return () => ((gone = true), clearTimeout(t));
  });
  $effect(() => {
    if (blocked) preview?.stop();
  });
  $effect(() => () => preview?.stop());
  const cut = (): Cut => ({ from: a, to: b, ...(looped && loop[1] - loop[0] >= 64 ? { loop: [Math.round(loop[0]), Math.round(loop[1])] as [number, number] } : {}), root, level, name: name.trim() || `${says}, bar ${+(span![0] + 1).toFixed(2)}`.slice(0, 40) });
  async function hear() {
    if (preview) return preview.stop();
    if (blocked) return;
    const c = cut(),
      s = await cutOut(parts, rate, c);
    if (blocked) return;
    preview = listen(s, rate, c.loop && [c.loop[0] - a, c.loop[1] - a], loud, () => (preview = undefined));
    const mine = preview,
      tick = () => {
        if (preview !== mine) return void (head = 0);
        head = mine.at;
        requestAnimationFrame(tick);
      };
    tick();
  }
  function find() {
    const n = piece && pitchOf(piece, rate);
    if (n === undefined) return void (guess = "No clear note in it. Choose the key yourself.");
    root = Math.max(0, Math.min(127, Math.round(n * 100) / 100));
    guess = `It sounds like ${noteName(n)}${Math.abs(n - Math.round(n)) > 0.05 ? `, ${Math.round((n - Math.round(n)) * 100)} cents off, and is tuned for that` : ""}.`;
  }
  const make = () => {
    preview?.stop();
    return work("Making the sound", () => keepSound(parts, rate, cut(), { take: take.name, tracks: all ? ["Master"] : [...from], bars: [span![0], span![1]] }));
  };
  async function play() {
    const k = await make();
    if (!k) return;
    kept = k;
    if (!put?.(k)) say(`${k.title} is among your own sounds as ${k.name}.`);
  }
  async function keep() {
    const k = await make();
    if (k) kept = k;
  }
  const shown = (f: number) => +(unit === "bars" ? barAt(take, f / rate) + 1 : f / rate).toFixed(3),
    read = (v: number) => (unit === "bars" ? frame(v - 1) : Math.max(0, Math.min(sound.frames, Math.round(v * rate))));
  function edge(which: 0 | 1, f: number) {
    const bar = barAt(take, f / rate);
    if (which ? f > a : f < b) span = which ? [span![0], bar] : [bar, span![1]];
  }
  let wide = $state(600);
  const TALL = 96;
  const picture = (el: HTMLCanvasElement) => {
    const c = surface(el, wide, TALL, devicePixelRatio),
      css = getComputedStyle(el),
      accent = css.getPropertyValue("--accent").trim(),
      x = (f: number) => ((f - a) / Math.max(1, b - a)) * wide;
    if (looped) {
      c.fillStyle = accent;
      c.globalAlpha = 0.2;
      c.fillRect(x(loop[0]), 0, x(loop[1]) - x(loop[0]), TALL);
      c.globalAlpha = 1;
      for (const f of loop) c.fillRect(Math.min(wide - 3, Math.max(0, x(f) - 1.5)), 0, 3, TALL);
    }
    c.fillStyle = css.color;
    if (piece) {
      const each = piece[0].length / wide,
        tall = level ? 0.95 / Math.max(1e-4, topOf(piece)) : 1;
      for (let i = 0; i < wide; i++) {
        let top = 0;
        for (let k = Math.floor(i * each); k < (i + 1) * each; k += Math.max(1, Math.floor(each / 60))) top = Math.max(top, Math.abs(piece[0][k] ?? 0), Math.abs(piece[1][k] ?? 0));
        top *= tall;
        c.fillRect(i, TALL / 2 - Math.min(1, top) * (TALL / 2 - 3), 1, Math.max(1, Math.min(1, top) * (TALL - 6)));
      }
    }
    if (preview) {
      c.fillStyle = accent;
      c.fillRect((head / Math.max(1, b - a)) * wide, 0, 2, TALL);
    }
  };
  function pull(e: PointerEvent) {
    if (!looped || e.button || !e.isPrimary) return;
    const el = e.currentTarget as HTMLElement,
      at = (m: PointerEvent) => a + ((m.clientX - el.getBoundingClientRect().left) / el.clientWidth) * (b - a),
      which = Math.abs(at(e) - loop[0]) < Math.abs(at(e) - loop[1]) ? 0 : 1;
    el.setPointerCapture(e.pointerId);
    const go = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        const f = Math.round(Math.max(a, Math.min(b, at(m))));
        loop = which ? [loop[0], Math.max(loop[0] + 64, f)] : [Math.min(loop[1] - 64, f), loop[1]];
      },
      end = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        el.removeEventListener("pointermove", go);
        el.removeEventListener("pointerup", end);
        el.removeEventListener("pointercancel", end);
      };
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    go(e);
  }
</script>

<div class="cols">
  <fieldset>
    <legend>From</legend>
    <label class="tick"><input type="checkbox" checked={all} onchange={() => (from = [])} />Master</label>
    {#each sound.tracks as t (t.name)}<label class="tick"><input type="checkbox" checked={from.includes(t.name)} onchange={(e) => (from = e.currentTarget.checked ? [...from, t.name] : from.filter((n) => n !== t.name))} />{t.name}</label>{/each}
    {#if !all}<select aria-label="Before or after effects" bind:value={kind}><option value="wet">With effects</option><option value="dry">Before effects</option></select>{/if}
  </fieldset>
  <div class="cut">
    <div class="line">
      <label>From <input type="number" step={unit === "bars" ? 0.25 : 0.01} value={shown(a)} onchange={(e) => edge(0, read(+e.currentTarget.value))} /></label>
      <label>to <input type="number" step={unit === "bars" ? 0.25 : 0.01} value={shown(b)} onchange={(e) => edge(1, read(+e.currentTarget.value))} /></label>
      <select aria-label="Count in" bind:value={unit}><option value="bars">bars</option><option value="seconds">seconds</option></select>
      <span class={{ bad: !fits }}>{long > LONGEST ? `${Math.round(long)} s. A sound can be a minute long.` : long.toFixed(2) + " s"}</span>
    </div>
    <div class="wave" bind:clientWidth={wide}><canvas class={{ looped }} style:width={wide + "px"} style:height={TALL + "px"} aria-label="The piece that becomes a sound" onpointerdown={pull} {@attach picture}></canvas></div>
    <div class="line">
      <label class="tick"><input type="checkbox" bind:checked={looped} />Loop while a key is held</label>
      {#if looped}
        <label>from <input type="number" step={unit === "bars" ? 0.25 : 0.01} value={shown(loop[0])} onchange={(e) => (loop = [Math.max(a, Math.min(loop[1] - 64, read(+e.currentTarget.value))), loop[1]])} /></label>
        <label>to <input type="number" step={unit === "bars" ? 0.25 : 0.01} value={shown(loop[1])} onchange={(e) => (loop = [loop[0], Math.min(b, Math.max(loop[0] + 64, read(+e.currentTarget.value)))])} /></label>
      {/if}
    </div>
    <div class="line">
      <label>Key <select aria-label="Key that plays it as it is" value={String(Math.round(root))} onchange={(e) => ((root = +e.currentTarget.value), (guess = ""))}>{#each { length: 97 } as _, i}<option value={String(i + 12)}>{noteName(i + 12)}</option>{/each}</select></label>
      <button class="bordered" disabled={!piece} onclick={find}><Wand2 />Find the key</button>
      <label class="tick"><input type="checkbox" bind:checked={level} />As loud as it can be</label>
      {#if guess}<span>{guess}</span>{/if}
    </div>
    <div class="line">
      <label class="wide">Name <input type="text" maxlength="28" placeholder={span ? `${says}, bar ${+(span[0] + 1).toFixed(2)}`.slice(0, 28) : ""} bind:value={name} /></label>
      <button class="bordered" disabled={!fits || (blocked && !preview)} title={blocked ? "Nothing is played here while something is recorded" : "Straight to the speakers, and never into a recording"} onclick={hear}>{#if preview}<Square />Stop{:else}<Play />Listen{/if}</button>
      <button class="bordered" disabled={!fits} onclick={keep}>Keep it</button>
      <button class="main" disabled={!fits} onclick={play}>{put ? "Play it in Patch" : "Make it"}</button>
    </div>
    {#if kept}<p role="status">{kept.title} is among your own sounds as <b>{kept.name}</b>. <button class="bordered" onclick={() => code(lineOf(kept!))}>Put it in the code</button></p>{/if}
  </div>
</div>

<style>
  .cols {
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr);
    gap: 18px;
  }
  fieldset {
    display: flex;
    flex-direction: column;
    align-content: start;
    gap: 2px;
    max-height: 250px;
    overflow: auto;
  }
  legend {
    color: var(--sub);
    font-size: 12px;
    padding-bottom: 4px;
  }
  .cut {
    display: grid;
    gap: 10px;
    align-content: start;
    min-width: 0;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    font-size: 12px;
    color: var(--sub);
  }
  .line label,
  .tick {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--soft);
    font-size: 12px;
    min-height: 26px;
  }
  .wide input {
    width: 190px;
  }
  .line input:is([type="number"], [type="text"]) {
    padding: 6px 8px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink);
    font: inherit;
  }
  .line input[type="number"] {
    width: 84px;
  }
  .wave {
    min-width: 0;
    height: 98px;
    overflow: hidden;
    border: 1px solid var(--line);
    background: var(--bg);
  }
  canvas {
    position: static;
    display: block;
    color: var(--ink);
  }
  .looped {
    cursor: ew-resize;
    touch-action: none;
  }
  .bad {
    color: var(--bad);
  }
  .main {
    background: var(--ink);
    color: var(--bg);
    font-weight: 650;
  }
  .main:hover:not(:disabled) {
    background: var(--accent);
    color: var(--bg);
  }
  p {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--sub);
  }
  p b {
    color: var(--ink);
  }
  @media (pointer: coarse) {
    .tick,
    .line :is(button, select, input:not([type="checkbox"])) {
      min-height: 38px;
    }
  }
</style>
