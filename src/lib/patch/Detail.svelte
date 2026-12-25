<script lang="ts">
  import { soundMap } from "@strudel/web";
  import { own } from "../own.svelte";
  import { type Node, type Values, type Cable, type Patch, title, find } from "./graph";
  import { chordRows, kinds } from "./expansion";
  import { drumRows } from "./modules";
  let {
    n,
    graph,
    scale,
    change,
    close,
    depth,
  }: {
    n: Node;
    graph: Patch;
    scale: number[];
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
  let painting = false;
  function paint(e: PointerEvent, k: string, max = 1, min = 0, step = 0.01) {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = Math.min(size - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * size)));
    const x = Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height));
    const value = +(min + Math.round((x * (max - min)) / step) * step).toFixed(3);
    if (v[k][start + i] !== value) set(k, value, start + i);
  }
  const sounds = $derived([
    ...new Set([
      ...own.names,
      ...Object.keys((soundMap as any).get())
        .filter((x) => /^\w+$/.test(x))
        .sort(),
    ]),
  ]);
</script>

{#snippet slider(k: string, name: string, min: number, max: number, step: number, i = -1)}
  {const value = $derived(i < 0 ? v[k] : v[k][i])}
  <label>
    {name}<input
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
<aside
  aria-label="Instrument details"
  style:--tone={t === "lfo" ? "#65dba0" : ["steps", "chords", "chance"].includes(t) ? "#6faaff" : "var(--accent)"}
>
  <header><span>PATCH / {title(n)}</span><button aria-label="Close editor" onclick={close}>✕</button></header>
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
  {:else if t === "steps" || t === "drums"}
    {#if t === "drums"}
      <div>
        {#each drumRows as name, i}<button class={{ on: row === i }} onclick={() => (index = i)}>{name}</button>{/each}
      </div>
      <select
        aria-label="Row sample"
        value={v["sample" + row]}
        onchange={(e) => change({ ["sample" + row]: e.currentTarget.value })}
      >
        <option value="">Kit default</option>{#each sounds as name}<option>{name}</option>{/each}
      </select>
      <div>
        {#each ["mute", "solo"] as k}<button class={{ on: v[k][row] }} onclick={() => toggle(k, row)}>{k}</button>{/each}
      </div>
      {@render slider("volume", "Level", 0, 1, 0.01, row)}
      {@render slider("pan", "Pan", 0, 1, 0.01, row)}
      {@render slider("pitch", "Pitch", -24, 24, 1, row)}
      {@render slider("lengths", "Length", 1, 16, 1, row)}
      {@render slider("rotate", "Rotate", 0, 15, 1, row)}
    {:else}
      {@render slider("length", "Steps", 2, 64, 1)}
      {@render slider("register", "Octave", -3, 3, 1)}
      <div>
        {#each ["Rotate", "Reverse", "Shuffle"] as op}<button onclick={() => transform(op)}>{op}</button>{/each}
        <button class={{ on: poly }} onclick={() => (poly = !poly)}>Poly</button>
      </div>
      <div>
        {#each range(Math.ceil(v.length / 16)) as j}<button class={{ on: start === j * 16 }} onclick={() => (page = j)}>
            {1 + j * 16}–{Math.min(v.length, (j + 1) * 16)}
          </button>{/each}
      </div>
      <section style:grid-template-columns={"repeat(" + size + ",1fr)"}>
        {#each range(13).reverse() as d}
          {#each range(size) as j}
            {const i = $derived(start + j)}
            <button
              aria-label={"Step " + (i + 1) + " degree " + d}
              class={{ on: v.notes[i] === d || !!(v.poly[i] & (1 << d)), root: d % scale.length === 0 }}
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
        {title(find(graph, c.to)!)} · {c.port}<input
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
  {:else}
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
    position: absolute;
    right: 14px;
    top: 56px;
    z-index: 60;
    width: min(410px, 94%);
    max-height: calc(100% - 78px);
    overflow: auto;
    background: #111217;
    color: #dedee7;
    border: 1px solid #393b46;
    border-top: 2px solid var(--tone);
    box-shadow: 0 12px 40px #0008;
    padding: 16px;
    font: 12px var(--mono, monospace);
    border-radius: 8px;
    overscroll-behavior: contain;
  }
  header,
  aside > div,
  label {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  header {
    justify-content: space-between;
    font-weight: 700;
    color: var(--tone);
    letter-spacing: 1px;
  }
  button,
  select {
    background: #20222c;
    border: 1px solid #343744;
    color: inherit;
    padding: 7px 9px;
    border-radius: 4px;
    cursor: pointer;
    font: inherit;
  }
  select {
    width: 100%;
    margin-bottom: 10px;
  }
  button:hover {
    border-color: var(--tone);
  }
  button.on {
    color: #090910;
    background: var(--tone);
  }
  label input {
    --accent: var(--tone);
    --rail: #373a48;
    flex: 1;
    accent-color: var(--tone);
    min-width: 60px;
  }
  b {
    color: var(--tone);
    width: 45px;
    text-align: right;
  }
  h4 {
    color: #a7a9b8;
    margin: 14px 0 8px;
  }
  .bars {
    height: 110px;
    touch-action: none;
    gap: 3px;
    cursor: crosshair;
    margin: 10px 0 22px;
  }
  .bars div {
    position: relative;
    background: #20212a;
    flex: 1;
    height: 100%;
  }
  i {
    background: var(--tone);
    width: 100%;
    position: absolute;
    bottom: 0;
  }
  small {
    position: absolute;
    top: 103%;
    width: 100%;
    text-align: center;
    font-size: 9px;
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
    border-radius: 2px;
  }
  .root:not(.on) {
    background: #323846;
  }
</style>
