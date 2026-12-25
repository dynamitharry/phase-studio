<script lang="ts">
  // What one cable does: which drums it listens to, and how a sound moves a value.
  import { X } from "lucide-svelte";
  import { FALL, accepts, find, kindOf, outlet, title, type Cable, type Patch } from "./graph";
  import { drumRows, modules } from "./modules";
  import { ways } from "./signals";
  let {
    graph,
    c,
    set,
    begin,
    end,
    close,
  }: {
    graph: Patch;
    c: Cable;
    set: (change: Partial<Cable>) => void;
    begin: () => void;
    end: () => void;
    close: () => void;
  } = $props();
  const from = $derived(find(graph, c.from)!),
    to = $derived(find(graph, c.to)!),
    kit = $derived(from.type === "drums" && accepts(to.type, c.port).includes("rhythm")),
    port = $derived(modules[to.type].inputs.find((i) => i.port === c.port)?.label ?? modules[to.type].params.find((a) => a.key === c.port)!.label),
    way = $derived(ways.find((w) => w.how === c.how)),
    moving = $derived(!!c.how || kindOf(graph, c.from) === "mod"),
    rows = $derived(c.rows ?? (c.how === "loud" ? [] : c.port === "notes" ? drumRows : ["kick"])),
    offered = $derived(ways.filter((w) => (w.how !== "pitch" || !kit) && (w.how !== "loud" || outlet(graph, c.from)))),
    far = $derived(c.depth ?? 1),
    fall = $derived(c.fall ?? FALL);
  function once(change: Partial<Cable>) {
    begin();
    set(change);
    end();
  }
  function toggle(row: string) {
    const next = rows.includes(row) ? rows.filter((r) => r !== row) : drumRows.filter((r) => r === row || rows.includes(r));
    // The loudness is that of the whole kit. One drum can only be heard as hits.
    if (next.length) once({ rows: next, ...(c.how === "loud" ? { how: "strike" } : {}) });
  }
  const LONG = Math.log(4 / 0.05);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="wire" role="group" aria-label="Cable" onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
  <header><strong>{title(from)} → {title(to)}</strong><small>{port}</small><button title="Done" aria-label="Close cable" onclick={close}><X /></button></header>
  {#if kit}
    <div class="row" role="group" aria-label="Drums in this cable">
      {#each drumRows as row}<button aria-pressed={rows.includes(row)} onclick={() => toggle(row)}>{row}</button>{/each}
    </div>
  {/if}
  {#if way}
    <div class="row" role="group" aria-label="What the sound does">
      {#each offered as w}<button aria-pressed={c.how === w.how} title={w.blurb} onclick={() => once({ how: w.how, ...(w.how === "loud" ? { rows: undefined } : {}) })}>{w.label}</button>{/each}
    </div>
    <p>{way.blurb}</p>
  {/if}
  {#if moving}
    <label>
      <span>how far</span>
      <input type="range" aria-label="How far" min={way ? -1 : 0} max="1" step="0.01" style:--v={(way ? (far + 1) / 2 : far) * 100 + "%"} value={far} onpointerdown={begin} onchange={end} oninput={(e) => set({ depth: +e.currentTarget.value })} />
      <b>{(way && far > 0 ? "+" : "") + Math.round(far * 100)}%</b>
    </label>
  {/if}
  {#if way}
    <label>
      <span>{way.fall}</span>
      <input type="range" aria-label="How long" min="0" max="1" step="0.01" style:--v={(Math.log(fall / 0.05) / LONG) * 100 + "%"} value={Math.log(fall / 0.05) / LONG} onpointerdown={begin} onchange={end} oninput={(e) => set({ fall: +(0.05 * Math.exp(+e.currentTarget.value * LONG)).toFixed(3) })} />
      <b>{fall.toFixed(2)}s</b>
    </label>
  {:else if kit && c.port !== "notes"}
    <p>Lights it up and makes it grow. Turn down <em>pulse</em> on the module to keep its size.</p>
  {/if}
</div>

<style>
  .wire {
    background: var(--panel);
    border: 2px solid var(--ink);
    padding: 0 12px 10px;
    font: 12px var(--ui);
    cursor: default;
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    height: auto;
    margin: 0 -12px 10px;
    padding: 6px 6px 6px 12px;
    border-bottom: 1px solid var(--line);
  }
  strong {
    font: 750 15px var(--display);
  }
  small {
    flex: 1;
    color: var(--sub);
  }
  .row {
    display: flex;
    margin-bottom: 8px;
  }
  .row button {
    flex: 1;
    padding: 6px 4px;
    margin-left: -1px;
    border: 1px solid var(--edge);
    color: var(--ink);
    font: 12px var(--ui);
  }
  .row button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  p {
    margin: 0 0 8px;
    color: var(--sub);
    line-height: 1.45;
  }
  em {
    font-style: normal;
    color: var(--ink);
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 3px 0;
    color: var(--sub);
  }
  label span {
    width: 100px;
    white-space: nowrap;
  }
  label input {
    flex: 1;
    min-width: 60px;
  }
  b {
    width: 48px;
    text-align: right;
    font: 12px var(--mono);
    color: var(--ink);
  }
  @media (pointer: coarse) {
    .row button {
      padding: 11px 4px;
    }
  }
</style>
