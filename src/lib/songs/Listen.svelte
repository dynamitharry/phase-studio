<script lang="ts">
  // A song heard by itself, behind glass, while the one that is open stays as it is.
  import { Square, Volume2 } from "lucide-svelte";
  import type { Project } from "../projects";
  import Try from "../stock/Try.svelte";
  import { atHand } from "../library";
  import { needsOf } from "../stock/needs";
  import { setLevel, view } from "../stock/shelfview.svelte";
  import { bytesOf } from "../stock/stock.svelte";
  import { parcelOf } from "../stock/tryout";
  import { factsOf } from "./facts";
  let { name, data, guest = false, stop, open, shot }: { name: string; data: Project; /** Somebody else wrote code in it. */ guest?: boolean; stop: () => void; open?: () => void; shot?: (d: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  const needs = needsOf("project", data, name),
    lost = needs.files.filter((f) => f.missing).map((f) => f.name.replace(/^own_/, "")),
    // svelte-ignore state_referenced_locally
    empty = factsOf(data).empty;
</script>

<div class="listen" role="group" aria-label={"Preview of " + name}>
  {#if !empty}<div class="small"><Try {name} level={view.level} {shot} load={() => parcelOf("project", data, name, needs, bytesOf, {}, atHand)} /></div>{/if}
  <div class="what"><small>Press Play in the picture. Your open project is as you left it</small><b>{name}</b>
    {#if empty}<small class="warn">There is nothing to hear in it yet.</small>{/if}
    {#if lost.length}<small class="warn">{lost.join(", ")} {lost.length === 1 ? "is" : "are"} not in this browser, so {lost.length === 1 ? "it is" : "they are"} silent or empty here.</small>{/if}
    {#if guest}<small class="warn">Somebody else wrote code in it. Here it reaches nothing of yours. You are asked before you open it.</small>{/if}
    <div class="does"><button class="bordered strong" onclick={stop}><Square />Stop and close</button>{#if open}<button class="bordered" onclick={open}>Open it</button>{/if}
      <label title="How loud the preview is"><Volume2 /><input type="range" aria-label="How loud the preview is" min="0" max="1" step="0.01" style:--v={view.level * 100 + "%"} value={view.level} oninput={(e) => setLevel(+e.currentTarget.value)} /></label></div></div>
</div>

<style>
  .listen {
    display: flex;
    flex: none;
    gap: 14px;
    padding: 10px 14px;
    border-top: 2px solid var(--accent);
    background: var(--panel);
  }
  .small {
    flex: none;
    width: 176px;
  }
  .what {
    display: grid;
    flex: 1;
    align-content: start;
    gap: 3px;
    min-width: 0;
  }
  b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 750 17px/1.2 var(--display);
  }
  small {
    color: var(--sub);
  }
  .warn {
    color: var(--warn);
  }
  .does {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 5px;
  }
  button {
    min-height: 40px;
    padding: 0 14px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
  }
  .strong :global(svg) {
    color: inherit;
  }
  label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  input {
    width: 100px;
    accent-color: var(--accent);
  }
</style>
