<script lang="ts">
  // Shaders to begin with, and the ones that are kept in this browser.
  import { base } from "$app/paths";
  import { Trash2, X } from "lucide-svelte";
  import type { Lab } from "./shader";
  import { starts } from "./starts";
  import { askSure, question } from "../../question.svelte";
  import { drop, shelf } from "./shelf";
  let { close, choose }: { close: () => void; choose: (name: string, lab: Lab) => void } = $props();
  let mine = $state.raw(shelf());
  const shot = (name: string) => `${base}/shaders/${name.toLowerCase().replace(/ /g, "-")}.jpg`;
  async function remove(name: string) {
    if (!(await askSure(`Remove ${name} from the gallery?`, "Projects that use it keep theirs.", "Remove"))) return;
    drop(name);
    mine = shelf();
  }
</script>

<svelte:window onkeydowncapture={(e) => e.key === "Escape" && !question() && (e.stopPropagation(), close())} />
<section class="shaders" aria-label="Shader gallery">
  <div class="top"><h3>Begin from a shader</h3><button title="Close the gallery" onclick={close}><X /></button></div>
  <div class="cards">
    {#each starts as s}
      <button class="card" onclick={() => choose(s.name, s.make())}>
        {#if s.plain}<span class="blank">{s.plain}</span>{:else}<img src={shot(s.name)} alt="" loading="lazy" />{/if}
        <strong>{s.name}</strong><small>{s.blurb}</small>
      </button>
    {/each}
  </div>
  <h3>Yours</h3>
  {#if mine.length}
    <div class="cards">
      {#each mine as k (k.name)}
        <div class="own">
          <button class="card" onclick={() => choose(k.name, k.lab)}>
            {#if k.shot}<img src={k.shot} alt="" />{:else}<span class="blank">{"{ }"}</span>{/if}
            <strong>{k.name}</strong>
          </button>
          <button class="drop" title={"Remove " + k.name} aria-label={"Remove " + k.name} onclick={() => remove(k.name)}><Trash2 /></button>
        </div>
      {/each}
    </div>
  {:else}<p>Press the bookmark in the header to keep the shader you are working on. It is then here in all your projects.</p>{/if}
</section>

<style>
  .shaders { position: absolute; inset: 42px 0 0; z-index: 12; overflow: auto; padding: 8px 20px 32px; background: var(--bg); }
  .top { display: flex; align-items: center; justify-content: space-between; height: 44px; }
  h3 { font: 750 16px var(--display); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 16px; margin: 6px 0 28px; }
  .card { display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 0; width: 100%; padding: 0 0 10px; text-align: left; white-space: normal; color: var(--ink); background: var(--panel); box-shadow: 0 0 0 1px var(--line); }
  .card:hover, .card:focus-visible { color: var(--ink); background: var(--panel); box-shadow: 0 0 0 2px var(--ink); }
  img, .blank { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #000; }
  .blank { font: 700 30px var(--mono); color: #fff; }
  strong { padding: 10px 12px 3px; font: 700 14px var(--display); }
  small { padding: 0 12px; font: 12px/1.45 var(--ui); color: var(--sub); }
  .own { position: relative; }
  .drop { position: absolute; right: 6px; top: 6px; color: #fff; background: #000a; }
  p { margin-top: 6px; color: var(--sub); line-height: 1.5; }
</style>
