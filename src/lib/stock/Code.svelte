<script lang="ts">
  // What Strudel code says of a project, and what it does not.
  import Paper from "./Paper.svelte";
  let { lost, save, link, close }: { lost: string[]; save: (ending: string) => void; link: string; close: () => void } = $props();
</script>

<Paper title="Strudel code" {close}>
  <p>The music as text, for strudel.cc and other programs that play Strudel.</p>
  {#if lost.length}<p>These things are not in the code:</p><ul>{#each lost as l}<li>{l}</li>{/each}</ul><p>To keep all of it, make a package. To let others play it as it is, make a Player.</p>{:else}<p>Everything in this project is in the code.</p>{/if}
  <button class="bordered go" onclick={() => save(".js")}>Save as .js</button>
  <button class="bordered" onclick={() => save(".strudel")}>Save as .strudel</button>
  <a class="bordered" href={link} target="_blank" rel="noreferrer">Open in strudel.cc. The code goes along in the address</a>
</Paper>

<style>
  a,
  button:not(.go) {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    padding: 9px;
    color: var(--ink);
    font: 500 12.5px var(--ui);
    text-align: center;
  }
</style>
