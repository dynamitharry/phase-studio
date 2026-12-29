<script lang="ts">
  // What just happened to a project, and the way back.
  import { X } from "lucide-svelte";
  import { songs, tried } from "./songs.svelte";
  let held = $state(false);
  const n = $derived(songs.notice);
  $effect(() => {
    const it = n;
    if (!it || held) return;
    const timer = setTimeout(() => songs.notice === it && (songs.notice = undefined), it.undo ? 12000 : 8000);
    return () => clearTimeout(timer);
  });
  async function back() {
    const undo = n!.undo!;
    songs.notice = undefined;
    held = false;
    await tried(undo);
  }
</script>

<div class="room" role="status" aria-live="polite">
  {#if n}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class={["notice", { wrong: n.wrong }]} onpointerenter={() => (held = true)} onpointerleave={() => (held = false)} onfocusin={() => (held = true)} onfocusout={() => (held = false)}>
      <span>{n.text}</span>
      {#if n.undo}<button class="undo" onclick={back}>Undo</button>{/if}
      <button aria-label="Close the message" onclick={() => ((songs.notice = undefined), (held = false))}><X /></button>
    </div>
  {/if}
</div>

<style>
  .room {
    position: fixed;
    z-index: 70;
    left: 50%;
    bottom: max(34px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
  }
  .notice {
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: min(620px, calc(100vw - 24px));
    padding: 4px 4px 4px 16px;
    color: var(--ink);
    background: var(--panel);
    border: 2px solid var(--ink);
    box-shadow: 0 14px 50px #000a;
    font: 13px/1.45 var(--ui);
  }
  .wrong {
    border-color: var(--warn);
  }
  button {
    min-width: 44px;
    min-height: 44px;
  }
  .undo {
    padding: 0 16px;
    color: var(--bg);
    background: var(--ink);
    font-weight: 650;
  }
</style>
