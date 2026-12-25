<script lang="ts">
  // Any colours at all: wells to choose in, and a field to paste them into.
  import { onDestroy } from "svelte";
  import { Dices, Plus, X } from "lucide-svelte";
  import { MOST, chanced, hexes, palettes } from "./artPalette";
  import { mine } from "./palettes.svelte";
  let {
    colors,
    paper,
    backed = false,
    change,
    begin = () => {},
    end = () => {},
  }: {
    colors: string[];
    paper?: string;
    /** A background can be chosen as well. */
    backed?: boolean;
    change: (colors: string[], paper?: string) => void;
    /** Around a drag in the colour chooser, so that it is undone as one thing. */
    begin?: () => void;
    end?: () => void;
  } = $props();
  const others = $derived([...mine.list, ...palettes.filter((p) => p.colors.length)]);
  let open = false;
  function live(next: string[], back = paper) {
    if (!open) begin();
    open = true;
    change(next, back);
  }
  function done() {
    if (open) end();
    open = false;
  }
  function once(next: string[], back = paper) {
    live(next, back);
    done();
  }
  onDestroy(done);
  const put = (i: number, c: string) => colors.map((k, j) => (j === i ? c : k));
</script>

<div class="inks">
  <div class="wells">
    {#each colors as c, i (i)}
      <span class="well" style:background={c}>
        <input type="color" aria-label={"Colour " + (i + 1)} title={c} value={c} oninput={(e) => live(put(i, e.currentTarget.value))} onchange={done} onblur={done} />
        {#if colors.length > 1}<button aria-label={"Remove colour " + (i + 1)} title="Remove" onclick={() => once(colors.filter((_, j) => j !== i))}><X /></button>{/if}
      </span>
    {/each}
    {#if colors.length < MOST}<button class="tool" aria-label="One more colour" title="One more colour" onclick={() => once([...colors, chanced(1)[0]])}><Plus /></button>{/if}
    <button class="tool" aria-label="Colours by chance" title="Colours by chance" onclick={() => once(chanced(Math.max(3, colors.length)))}><Dices /></button>
  </div>
  <input
    class="codes"
    aria-label="Colour codes"
    spellcheck="false"
    autocomplete="off"
    title="Paste colours here, as #rrggbb"
    value={colors.join(" ")}
    onkeydown={(e) => (e.stopPropagation(), e.key === "Enter" && e.currentTarget.blur())}
    onchange={(e) => {
      const next = hexes(e.currentTarget.value);
      if (next.length) once(next);
      else e.currentTarget.value = colors.join(" ");
    }}
  />
  {#if backed}
    <div class="wells back">
      <span>Background</span>
      <span class="well" style:background={paper || "#000000"}>
        <input type="color" aria-label="Background" value={paper || "#000000"} oninput={(e) => live(colors, e.currentTarget.value === "#000000" ? undefined : e.currentTarget.value)} onchange={done} onblur={done} />
      </span>
      {#if paper}<button class="text" onclick={() => { live(colors, ""); done(); }}>Back to black</button>{/if}
    </div>
  {/if}
  <div class="ready" role="group" aria-label="Start from a palette">
    {#each others as p (p.name)}
      <button title={p.name} aria-label={"Start from " + p.name} onclick={() => once([...p.colors], backed ? (p.paper ?? "") : paper)}>
        {#each p.colors as c}<i style:background={c}></i>{/each}
      </button>
    {/each}
  </div>
</div>

<style>
  .inks {
    display: grid;
    gap: 8px;
    margin: 6px 0 10px;
    font: 12px var(--ui);
  }
  .wells {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .well {
    position: relative;
    width: 46px;
    height: 46px;
    border: 2px solid var(--ink);
  }
  .well input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    opacity: 0;
    cursor: pointer;
  }
  .well:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .well button {
    position: absolute;
    top: -2px;
    right: -2px;
    width: 17px;
    height: 17px;
    padding: 2px;
    display: grid;
    place-items: center;
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--ink);
    opacity: 0;
  }
  .well:hover button,
  .well button:focus-visible {
    opacity: 1;
  }
  .tool {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border: 1px solid var(--edge);
    color: var(--ink);
    background: none;
  }
  .tool :global(svg) {
    width: 16px;
  }
  .back {
    color: var(--sub);
  }
  .back .well {
    width: 46px;
    height: 28px;
  }
  .text {
    padding: 5px 8px;
    border: 1px solid var(--edge);
    color: var(--ink);
    background: none;
    font: inherit;
  }
  .codes {
    width: 100%;
    min-width: 0;
    padding: 7px 8px;
    color: var(--ink);
    background: none;
    border: 1px solid var(--edge);
    font: 12px var(--mono);
  }
  .ready {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .ready button {
    display: flex;
    width: 46px;
    height: 20px;
    padding: 0;
    border: 1px solid var(--edge);
    background: none;
  }
  .ready button:hover {
    border-color: var(--ink);
  }
  .ready i {
    flex: 1;
    height: 100%;
    margin: 0;
    border-radius: 0;
  }
  @media (pointer: coarse) {
    .well button {
      opacity: 1;
      width: 24px;
      height: 24px;
    }
    .ready button {
      height: 34px;
    }
  }
</style>
