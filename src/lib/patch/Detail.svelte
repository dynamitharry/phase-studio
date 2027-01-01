<script lang="ts">
  import { onDestroy } from "svelte";
  import { X } from "lucide-svelte";
  import { soundMap } from "@strudel/web";
  import { audition, played } from "../midi.svelte";
  import { own } from "../own.svelte";
  import { type Node, type Values, type Cable, type Patch, apart, title, find } from "./graph";
  import { chordRows, kinds, paceOf } from "./expansion";
  import { drumName, drumRows, drumSounds, instrumentNames, likeRow, moreInstruments } from "./modules";
  import { audition as listen, instruments } from "../library";
  import { hexes } from "../artPalette";
  import { lengths } from "./world/play";
  import { companions } from "../cinema";
  import Inks from "../Inks.svelte";
  import Steps from "../flip/Steps.svelte";
  let {
    n,
    graph,
    scale,
    root,
    place,
    begin,
    end,
    change,
    close,
    depth,
    separate,
    divide,
    strike,
    accent,
  }: {
    /** The colour that pictures are painted from when they have none of their own. */
    accent: () => string;
    /** Give drums a channel of their own, as they are or played by synths. */
    separate: (rows: string[], how: "sound" | "synth") => void;
    /** Give the lowest or the highest note of every chord a synth of its own. */
    divide: (take: "lowest" | "highest") => void;
    /** Let one drum strike the picture. */
    strike: (row: string) => void;
    n: Node;
    graph: Patch;
    scale: number[];
    root: string;
    /** Where the song is, in bars, or -1 when it stands still. */
    place: () => number;
    /** Around a drag, so that it is undone as one thing. */
    begin: () => void;
    end: () => void;
    change: (d: Values) => void;
    close: () => void;
    depth: (c: Cable, x: number) => void;
  } = $props();
  let v = $derived(n.values),
    t = $derived(n.type);
  let index = $state(0),
    page = $state(0),
    lane = $state("chance"),
    poly = $state(false);
  let row = $derived(Math.min(index, t === "chords" ? v.count - 1 : 4));
  let start = $derived(t === "drums" ? row * 16 : t === "steps" ? Math.min(page, Math.floor((v.length - 1) / 16)) * 16 : 0);
  let size = $derived(t === "steps" ? Math.min(16, v.length - start) : 16);
  const range = (l: number) => Array.from({ length: l }, (_, i) => i);
  function set(k: string, x: number, i = -1) {
    if (i < 0) change({ [k]: x });
    else {
      const a = [...v[k]];
      a[i] = x;
      change({ [k]: a });
    }
  }
  function toggle(k: string, i: number) {
    set(k, +!v[k][i], i);
  }
  function transform(op: string) {
    const update: Values = {};
    const order = range(v.length);
    if (op === "Reverse") order.reverse();
    if (op === "Rotate") order.unshift(order.pop()!);
    if (op === "Shuffle")
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    for (const key of ["notes", "holds", "force", "poly", "roll", "shift", "slide", "chance", "gate"])
      update[key] = [...order.map((i) => v[key][i]), ...v[key].slice(v.length)];
    change(update);
  }
  const bounds: Record<string, number[]> = {
    roll: [1, 8, 1],
    shift: [-0.45, 0.45, 0.01],
    slide: [0, 1, 1],
    gate: [0.05, 1, 0.05],
  };
  // Playing a melody in. While the music goes on, a note lands on the nearest
  // step. Standing still, it takes the next one.
  let armed = $state(false),
    cursor = $state(0);
  const low = $derived("C C# D D# E F F# G G# A A# B".split(" ").indexOf(root));
  function play(d: number, force: number) {
    const at = place(),
      i = at < 0 ? cursor % v.length : Math.round(at * paceOf("steps", v)) % v.length;
    const notes = [...v.notes],
      poly = [...v.poly],
      holds = [...v.holds],
      hard = [...v.force];
    notes[i] = d;
    poly[i] = 0;
    holds[i] = 0;
    hard[i] = +Math.max(0.1, force).toFixed(2);
    change({ notes, poly, holds, force: hard });
    cursor = (i + 1) % v.length;
    page = Math.floor((at < 0 ? cursor : i) / 16);
  }
  /** A key on a keyboard becomes the closest step in the scale. */
  function heard(note: number, force: number) {
    const up = note - 60 - low,
      pc = ((up % 12) + 12) % 12;
    let d = scale.reduce((best, s, i) => (Math.abs(s - pc) < Math.abs(scale[best] - pc) ? i : best), 0) + Math.floor(up / 12) * scale.length;
    while (d < 0) d += scale.length;
    while (d > 12) d -= scale.length;
    play(d, force);
  }
  const codes = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
  function typed(e: KeyboardEvent) {
    if (!armed || t !== "steps" || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.target as HTMLElement).closest("select, textarea, input:not([type=range])")) return;
    const d = codes.indexOf(e.code),
      back = e.code === "Backspace";
    if (d < 0 && !back) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (back) {
      cursor = (cursor + v.length - 1) % v.length;
      page = Math.floor(cursor / 16);
      return change({ notes: v.notes.map((x: number | null, i: number) => (i === cursor ? null : x)), poly: v.poly.map((x: number, i: number) => (i === cursor ? 0 : x)) });
    }
    audition(60 + low + scale[d % scale.length] + 12 * (Math.floor(d / scale.length) + v.register), 0.8);
    play(d, 1);
  }
  $effect(() => {
    if (!armed) return;
    played.add(heard);
    return () => played.delete(heard);
  });
  // A drag may end anywhere, and the panel may close in the middle of one.
  let held = false;
  const press = () => ((held = true), begin());
  const release = () => held && ((held = false), end());
  onDestroy(release);
  let painting = false;
  function paint(e: PointerEvent, k: string, max = 1, min = 0, step = 0.01) {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = Math.min(size - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * size)));
    const x = Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height));
    const value = +(min + Math.round((x * (max - min)) / step) * step).toFixed(3);
    if (v[k][start + i] !== value) set(k, value, start + i);
  }
  // Drums come first. Everything else there is stays out of the way until asked for.
  let wide = $state(false);
  const sounds = $derived(
    wide
      ? Object.keys((soundMap as any).get())
          .filter((x) => /^\w+$/.test(x) && !own.names.includes(x))
          .sort()
      : [],
  );
  const elsewhere = $derived(t === "drums" ? apart(graph, n.id) : []);
  function sample(name: string, key = "sample" + row) {
    if (name === "*") return void (wide = true);
    change({ [key]: name });
    // Standing still there is nothing to hear it in, so it is played once.
    const found = name && place() < 0 && instruments().find((a) => a.name === name);
    if (found) listen(found, 0).catch(() => {});
  }
</script>

{#snippet slider(k: string, name: string, min: number, max: number, step: number, i = -1)}
  {const value = $derived(i < 0 ? v[k] : v[k][i])}
  <label>
    <span>{name}</span><input
      type="range"
      style:--v={((value - min) / Math.max(max - min, 0.001)) * 100 + "%"}
      {min}
      {max}
      {step}
      {value}
      oninput={(e) => set(k, +e.currentTarget.value, i)}
    /><b>{value}</b>
  </label>
{/snippet}
{#snippet bars(k: string, max = 1, min = 0, step = 0.01)}
  <div
    class="bars"
    role="group"
    aria-label={k}
    onpointerdown={(e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      painting = true;
      paint(e, k, max, min, step);
    }}
    onpointermove={(e) => {
      if (painting && e.buttons) paint(e, k, max, min, step);
    }}
    onlostpointercapture={() => (painting = false)}
  >
    {#each range(size) as j}
      {const val = $derived(v[k][start + j])}
      <div>
        <i style:height={((val - min) / (max - min)) * 95 + 2 + "%"}></i><small>
          {step === 1 ? val : Math.round(val * 100)}
        </small>
      </div>
    {/each}
  </div>
{/snippet}
<!-- Drums that suit the row come first. Without a kit only recordings are offered. -->
{#snippet drumList(key: string, row: number, none: string, label: string)}
  {const chosen = $derived(v[key])}
  <select aria-label={label} value={chosen} onchange={(e) => (sample(e.currentTarget.value, key), wide && (e.currentTarget.value = v[key]))}>
    <option value="">{none}</option>
    {#if chosen && !drumSounds[row][chosen] && !own.names.includes(chosen) && !wide}<option value={chosen}>{drumName(chosen)}</option>{/if}
    <optgroup label={"For the " + (t === "drum" ? v.voice : drumRows[row])}>
      {#each Object.entries(drumSounds[row]).filter(([name]) => t === "drums" || !name.startsWith("syn:")) as [name, label]}<option value={name}>{label}</option>{/each}
    </optgroup>
    {#if own.names.length}
      <optgroup label="Your own">
        {#each own.names as name}<option value={name}>{name.replace(/^own_/, "").replaceAll("_", " ")}</option>{/each}
      </optgroup>
    {/if}
    {#if wide}
      <optgroup label="Every sound">
        {#each sounds as name}<option value={name}>{name}</option>{/each}
      </optgroup>
    {:else}<option value="*">Show every sound…</option>{/if}
  </select>
{/snippet}
<svelte:window onkeydowncapture={typed} onpointerup={release} onpointercancel={release} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside aria-label="Instrument details" onpointerdowncapture={press} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
  <header><strong>{title(n)}</strong><button aria-label="Close editor" title="Done" onclick={close}><X /></button></header>
  {#if t === "chords"}
    {const notes = $derived(chordRows(v, scale))}
    <h4>Voicing · choose a chord</h4>
    <div>
      {#each notes as _, i}<button class={{ on: row === i }} onclick={() => (index = i)}>{i + 1}</button>{/each}
    </div>
    <div>
      {#each kinds as name, i}<button class={{ on: v.quality[row] === i }} onclick={() => set("quality", i, row)}>
          {name}
        </button>{/each}
    </div>
    {#if kinds[v.quality[row]] === "Custom"}
      <h4>Intervals above root</h4>
      <div>
        {#each range(12) as i}<button
            class={{ on: !!(v.mask[row] & (1 << i)) }}
            onclick={() => set("mask", v.mask[row] ^ (1 << i) || 1, row)}
          >
            +{i}
          </button>{/each}
      </div>
    {/if}
    {@render slider("inversion", "Inversion", 0, notes[row].length - 1, 1, row)}
    {@render slider("spread", "Spread", 0, 2, 1, row)}
    {@render slider("duration", "Length ×", 0.5, 4, 0.5, row)}
    <button class={{ on: v.leading }} onclick={() => set("leading", +!v.leading)}>Voice leading</button>
    <h4>Take the chords apart</h4>
    <div>
      <button title="The lowest note leaves the chords and is played by a bass" onclick={() => divide("lowest")}>Bass on its own</button>
      <button title="The highest note leaves the chords and is played by another synth" onclick={() => divide("highest")}>Top on its own</button>
    </div>
  {:else if t === "steps" || t === "drums"}
    {#if t === "drums"}
      <div>
        {#each drumRows as name, i}<button class={{ on: row === i }} onclick={() => (index = i)}>{name}</button>{/each}
      </div>
      {@render drumList("sample" + row, row, "Kit default", "Row sample")}
      {#if elsewhere.includes(row)}
        <p>The {drumRows[row]} plays through a module of its own. Bypass or delete that module to put it back in the kit. When a synth plays it, sound, pan and pitch are set in the synth.</p>
      {:else}
        <div>
          <button title="Only this drum strikes the picture. To choose where it goes, drag from its row in the module" onclick={() => strike(drumRows[row])}>Strike the picture</button>
          <button title="Take it out of the kit, so that effects reach only this drum" onclick={() => separate([drumRows[row]], "sound")}>Own channel</button>
          <button title="Let a synth play these steps instead" onclick={() => separate([drumRows[row]], "synth")}>Play on a synth</button>
          <button title="A synth for each drum that has any steps" onclick={() => separate(drumRows.filter((_, i) => v.rows[i].some(Boolean)), "synth")}>Whole kit on synths</button>
        </div>
      {/if}
      <div>
        {#each ["mute", "solo"] as k}<button class={{ on: v[k][row] }} onclick={() => toggle(k, row)}>{k}</button>{/each}
      </div>
      {@render slider("volume", "Level", 0, 1, 0.01, row)}
      {@render slider("pan", "Pan", 0, 1, 0.01, row)}
      {@render slider("pitch", "Pitch", -24, 24, 1, row)}
      {@render slider("lengths", "Length", 1, 16, 1, row)}
      {@render slider("beat", "Steps in a bar, all drums", 4, 32, 1)}
      {@render slider("rotate", "Rotate", 0, 15, 1, row)}
    {:else}
      {@render slider("length", "Steps", 2, 64, 1)}
      {@render slider("register", "Octave", -3, 3, 1)}
      {@render slider("beat", "Steps in a bar, 0 follows bars", 0, 32, 1)}
      {@render slider("swing", "Swing", 0, 0.6, 0.02)}
      <div>
        {#each ["Rotate", "Reverse", "Shuffle"] as op}<button onclick={() => transform(op)}>{op}</button>{/each}
        <button class={{ on: poly }} onclick={() => (poly = !poly)}>Poly</button>
        <button class={{ on: armed }} aria-pressed={armed} onclick={() => ((armed = !armed), (cursor = 0))}>Play in</button>
      </div>
      <div>
        {#each range(Math.ceil(v.length / 16)) as j}<button class={{ on: start === j * 16 }} onclick={() => (page = j)}>
            {1 + j * 16}–{Math.min(v.length, (j + 1) * 16)}
          </button>{/each}
      </div>
      {#if armed}
        <p>Play on a MIDI keyboard connected under MIDI in Code, or on the keys A to L. Notes land where the music is. Standing still, they take the marked step. Backspace takes the last one back.</p>
      {/if}
      <section style:grid-template-columns={"repeat(" + size + ",1fr)"}>
        {#each range(13).reverse() as d}
          {#each range(size) as j}
            {const i = $derived(start + j)}
            <button
              aria-label={"Step " + (i + 1) + " degree " + d}
              class={{ on: v.notes[i] === d || !!(v.poly[i] & (1 << d)), root: d % scale.length === 0, next: armed && i === cursor }}
              onclick={() => {
                let mask = poly ? v.poly[i] | (v.notes[i] == null ? 0 : 1 << v.notes[i]) : 0;
                mask = poly ? mask ^ (1 << d) : v.notes[i] === d ? 0 : 1 << d;
                const notes = [...v.notes],
                  p = [...v.poly],
                  holds = [...v.holds];
                notes[i] = range(13).find((k) => mask & (1 << k)) ?? null;
                p[i] = mask & ~(1 << notes[i]);
                holds[i] = 0;
                change({ notes, poly: p, holds });
              }}
            ></button>
          {/each}
        {/each}
      </section>
    {/if}
    <div>
      {#each t === "steps" ? ["force", "chance", "gate", "roll", "shift", "slide"] : ["chance", "roll"] as k}<button
          class={{ on: lane === k }}
          onclick={() => (lane = k)}
        >
          {({ force: "velocity", roll: "ratchet", shift: "timing" } as Record<string, string>)[k] ?? k}
        </button>{/each}
    </div>
    {@render bars(lane, bounds[lane]?.[1], bounds[lane]?.[0], bounds[lane]?.[2])}
  {:else if t === "chance"}
    <h4>Action · Keep sets overall probability</h4>
    <div>
      {#each ["Keep", "Repeat", "Octave", "Soften", "Delay", "Reverse"] as name, i}<button
          class={{ on: v.action === i }}
          onclick={() => set("action", i)}
        >
          {name}
        </button>{/each}
    </div>
    {@render slider("span", "Bars", 1, 8, 1)}
    {@render bars("field")}
  {:else if t === "lfo"}
    {@render slider("phase", "Phase", 0, 1, 0.01)}
    <div>
      {#each ["draw", "hold", "perlin", "sine"] as shape}<button
          class={{ on: v.shape === shape }}
          onclick={() => change({ shape })}
        >
          {shape}
        </button>{/each}
    </div>
    {#if v.shape === "draw"}{@render bars("points")}{/if}
    <h4>Depth by destination</h4>
    {#each graph.cables.filter((c) => c.from === n.id) as c}
      <label>
        <span>{title(find(graph, c.to)!)} · {c.port}</span><input
          type="range"
          style:--v={(c.depth ?? 1) * 100 + "%"}
          min="0"
          max="1"
          step=".01"
          value={c.depth ?? 1}
          oninput={(e) => depth(c, +e.currentTarget.value)}
        /><b>{Math.round((c.depth ?? 1) * 100)}%</b>
      </label>
    {:else}<p>Connect Wave to a parameter to set its depth.</p>{/each}
  {:else if "ink" in v}
    {const own = $derived(hexes(v.ink))}
    {const put = (ink: string, paper?: string) => change({ ink, ...(t === "screen" ? { paper: paper ?? "" } : {}), ...(t === "vColour" && ink ? { palette: "theme" } : {}) })}
    <div>
      <button class={{ on: !own.length }} onclick={() => put("", v.paper)}>{t === "screen" ? "As chosen above the picture" : "Colours of the picture"}</button>
      <button class={{ on: !!own.length }} onclick={() => own.length || put(companions(accent()).join(" "), v.paper)}>{t === "screen" ? "Colours of this song" : "Its own colours"}</button>
    </div>
    {#if own.length || t === "screen"}
      <Inks colors={own.length ? own : companions(accent())} paper={v.paper || undefined} backed={t === "screen"} {begin} {end} change={(colors, paper) => put(!own.length && colors.join() === companions(accent()).join() ? "" : colors.join(" "), paper)} />
    {/if}
    <p>
      {#if t === "screen"}These follow the song wherever it is opened. Own pictures blend through all the colours, and the scenes are painted with the first three.
      {:else if t === "vScene"}The scene is painted with the first three.
      {:else if t === "vColour"}The picture is coloured from these, from dark to light. Another palette on the module puts them away.
      {:else}<em>Colour</em> on the module moves through them, and a sound or a movement can do it too. With only one, it never changes.{/if}
    </p>
  {:else if t === "landings"}
    <h4>Record</h4>
    <div>
      {#each lengths as bars}<button class={{ on: v.bars === bars }} onclick={() => change({ bars, take: v.take.filter((e: number[]) => e[0] < bars) })}>{bars} {bars > 1 ? "bars" : "bar"}</button>{/each}
    </div>
    {#if v.gives !== "hits"}
      <h4>Tones</h4>
      {@render slider("steps", "Steps", 1, 28, 1)}
      {#if v.gives !== "which one"}
        {@render slider("low", "Lowest at", -10, 10, 0.05)}
        {@render slider("high", "Highest at", -10, 10, 0.05)}
      {/if}
    {/if}
    {#if v.take.length}
      <h4>The take · {v.take.length} landings</h4>
      <div>
        <button onclick={() => change({ take: v.take.map(([at, step, force, pan]: number[]) => [(at + v.bars - 1 / 16) % v.bars, step, force, pan]).sort((a: number[], b: number[]) => a[0] - b[0]) })}>Earlier</button>
        <button onclick={() => change({ take: v.take.map(([at, step, force, pan]: number[]) => [(at + 1 / 16) % v.bars, step, force, pan]).sort((a: number[], b: number[]) => a[0] - b[0]) })}>Later</button>
        <button onclick={() => change({ take: v.take.filter((e: number[]) => e[2] > Math.min(...v.take.map((o: number[]) => o[2]))) })}>Without the softest</button>
        <button onclick={() => change({ take: [], from: "live" })}>Throw it away</button>
      </div>
      <p>The take keeps when everything really fell. <em>In time</em> on the module moves it to a grid, and back again. It plays without the world, here and in the Strudel export.</p>
    {:else}<p>Record waits for the next bar, listens for as long as you have chosen, and then plays what it heard. Until then nothing of this is in the Strudel export, since nobody knows beforehand when something will fall.</p>{/if}
  {:else if t === "motion"}
    <h4>The range that counts</h4>
    {@render slider("low", "From", -10, 10, 0.05)}
    {@render slider("high", "To", -10, 12, 0.05)}
    <p>{v.what === "speed" ? "Metres a second, more or less." : v.what === "turning" ? "One time round goes from 0 to 1." : "Places in the world, as they are written beside each thing in World."} In the Strudel export it is a slider that stands still, for you to turn by hand.</p>
  {:else if t === "chop"}
    <Steps order={v.order} turn={v.turn} length={v.length} at={() => (place() < 0 ? -1 : Math.floor(((place() * 16) / v.bars) % v.length + 1e-6))} change={(d) => change(d)} {begin} {end} />
  {:else if t === "drum"}
    <h4>Made or recorded</h4>
    {@render drumList("sound", likeRow[v.voice], "Made here, as a " + v.voice, "Drum sound")}
    <p>{v.sound ? "A recording. Tune changes how fast it plays, and length cuts it short." : "Tap the module for another drum, or choose a recording."}</p>
  {:else}
    {#if t === "sampler"}
      <select aria-label="Instrument" value={v.other || v.sound} onchange={(e) => {
        const name = e.currentTarget.value;
        if (instrumentNames[name]) change({ sound: name, other: "" });
        else change({ other: name });
      }}>
        <optgroup label="Chosen for Phase">
          {#each Object.keys(instrumentNames) as name}<option value={name}>{name}</option>{/each}
        </optgroup>
        <optgroup label="More instruments">
          {#each Object.entries(moreInstruments) as [name, label]}<option value={name}>{label}</option>{/each}
        </optgroup>
      </select>
    {/if}
    <div>
      {#each ["reverse", "looping"] as k}<button class={{ on: v[k] }} onclick={() => set(k, +!v[k])}>{k}</button>{/each}
    </div>
    {@render slider("pitch", "Pitch", -24, 24, 1)}
    {@render slider("speed", "Speed", 0.25, 4, 0.05)}
    {@render slider("attack", "Attack", 0, 1, 0.01)}
    {@render slider("release", "Release", 0, 3, 0.01)}
    <h4>Slices · 16 triggers</h4>
    <div>
      {#each [0, 4, 8, 16, 32] as count}<button
          class={{ on: v.slices === count }}
          onclick={() => change({ slices: count, sequence: v.sequence.map((s: number) => s % (count || 16)) })}
        >
          {count || "Region"}
        </button>{/each}
    </div>
    {#if v.slices}{@render bars("sequence", v.slices - 1, 0, 1)}
    {:else}
      {@render slider("start", "Start", 0, Math.min(0.95, v.end - 0.01), 0.01)}
      {@render slider("end", "End", v.start + 0.01, 1, 0.01)}
    {/if}
  {/if}
</aside>

<style>
  aside {
    --accent: var(--hue);
    flex: 1;
    min-width: 0;
    overflow: auto;
    padding: 0 12px 12px;
    background: var(--panel);
    color: var(--ink);
    border: 2px solid var(--ink);
    font: 12px var(--ui);
    cursor: default;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: auto;
    margin: 0 -12px 12px;
    padding: 6px 6px 6px 12px;
    background: var(--panel);
    border-bottom: 1px solid var(--line);
  }
  header strong {
    font: 750 15px var(--display);
  }
  header button {
    border: 0;
  }
  aside > div,
  label {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  button,
  select {
    font: 12px var(--ui);
    padding: 6px 8px;
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--edge);
  }
  button::first-letter {
    text-transform: uppercase;
  }
  select {
    width: 100%;
    margin-bottom: 10px;
  }
  button:hover {
    background: var(--lift);
  }
  button.on {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  label {
    flex-wrap: nowrap;
    gap: 10px;
    color: var(--sub);
  }
  label span {
    width: 84px;
    flex-shrink: 0;
  }
  label input {
    flex: 1;
    min-width: 60px;
  }
  b {
    width: 45px;
    font: 12px var(--mono);
    color: var(--ink);
    text-align: right;
  }
  h4,
  p {
    margin: 12px 0 6px;
    font: 12px/1.5 var(--ui);
    color: var(--sub);
  }
  aside > .bars {
    height: 110px;
    flex-wrap: nowrap;
    gap: 2px;
    margin: 10px 0 22px;
    cursor: crosshair;
    touch-action: none;
  }
  .bars div {
    position: relative;
    flex: 1;
    height: 100%;
    background: color-mix(in srgb, var(--line) 55%, transparent);
  }
  .bars i {
    position: absolute;
    bottom: 0;
    width: 100%;
    margin: 0;
    border-radius: 0;
    background: var(--hue);
  }
  small {
    position: absolute;
    top: 103%;
    width: 100%;
    text-align: center;
    font-size: 9px;
    color: var(--sub);
  }
  section {
    display: grid;
    gap: 2px;
    margin-bottom: 12px;
  }
  section button {
    height: 16px;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--line) 55%, transparent);
  }
  section button.root {
    background: var(--line);
  }
  section button.next {
    box-shadow: inset 0 0 0 1px var(--ink);
  }
  section button.on {
    background: var(--hue);
  }
  @media (pointer: coarse) {
    button {
      padding: 10px 11px;
    }
    section button {
      height: 22px;
    }
  }
</style>
