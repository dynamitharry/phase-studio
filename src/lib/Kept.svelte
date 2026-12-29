<script lang="ts">
  // Said when the projects are not being saved, or something was mended. It can be folded away,
  // and the line at the top still says how it is.
  import { keep, takeOver } from "./keep.svelte";
  let { file, room, close }: { /** This project to a file. */ file: () => void; /** Show the library, to take something away. */ room: () => void; close: () => void } = $props();
  const lost = $derived(keep.hurt.filter((h) => !h.found).map((h) => h.name)),
    back = $derived(keep.hurt.filter((h) => h.found).map((h) => h.name));
</script>

<div class="kept" role="alert">
  {#if keep.trouble === "unread"}
    <h2>Your projects could not be read</h2>
    <p>They may well be there. Nothing is saved now, so that nothing is written over them. Close other windows of the browser and try again.</p>
    <div><button class="bordered strong" onclick={() => location.reload()}>Try again</button><button class="bordered" onclick={file}>Save this one to a file</button><button class="bordered" onclick={close}>Close</button></div>
  {:else if keep.trouble === "full"}
    <h2>There is no room left</h2>
    <p>The browser takes no more, so your last changes are not saved. Save this project to a file, then take away films, sounds or old versions you do not need, or empty the trash among your projects. It is tried again with each change.</p>
    <div><button class="bordered strong" onclick={file}>Save this one to a file</button><button class="bordered" onclick={room}>Open the library</button><button class="bordered" onclick={close}>Close</button></div>
  {:else if keep.trouble === "elsewhere"}
    <h2>Phase is open in another window</h2>
    <p>That one saves, and what you change here is not kept. If you go on here instead, you get what was saved there, and the other window stops saving.</p>
    <div><button class="bordered strong" onclick={takeOver}>Go on here</button><button class="bordered" onclick={file}>Save this one to a file</button><button class="bordered" onclick={close}>Close</button></div>
  {:else}
    <h2>Something was damaged</h2>
    {#if back.length}<p>{back.join(", ")}: taken from the copy of the last time you were here. What you did after that is not in it.</p>{/if}
    {#if lost.length}<p>{lost.join(", ")}: could not be opened, and there was no older copy. It is laid aside in this browser and not deleted.</p>{/if}
    <div><button class="bordered strong" onclick={() => ((keep.trouble = ""), close())}>I see</button></div>
  {/if}
</div>

<style>
  .kept {
    position: fixed;
    z-index: 80;
    left: 50%;
    bottom: max(24px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 24px));
    padding: 16px 18px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-top: 3px solid var(--warn);
    box-shadow: 0 18px 60px #000a;
    line-height: 1.55;
    color: var(--soft);
  }
  h2 {
    font: 750 17px/1.2 var(--display);
    color: var(--ink);
  }
  p {
    margin: 8px 0 0;
  }
  div div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
  }
  button {
    min-height: 40px;
    padding: 0 14px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
</style>
