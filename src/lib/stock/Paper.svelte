<script lang="ts">
  // A sheet in front of the studio, for what comes in and what goes out.
  import { onMount, type Snippet } from "svelte";
  import { X } from "lucide-svelte";
  let { title, close, children }: { title: string; close: () => void; children: Snippet } = $props();
  let box = $state<HTMLElement>()!;
  onMount(() => box.focus());
  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    e.stopPropagation();
    e.preventDefault();
    close();
  }
</script>

<svelte:window onkeydowncapture={keys} />
<div class="shade" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && close()}>
  <div class="paper" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={box}>
    <div class="top"><h2>{title}</h2><button aria-label="Close" onclick={close}><X /></button></div>
    <div class="body">{@render children()}</div>
  </div>
</div>

<style>
  .shade {
    position: fixed;
    inset: 0;
    z-index: 34;
    display: grid;
    place-items: center;
    padding: 14px;
    background: #000000b0;
  }
  .paper {
    display: flex;
    flex-direction: column;
    width: min(640px, 100%);
    /* However much goes along, the button at the end can be reached. */
    max-height: calc(100dvh - 28px);
    background: var(--panel);
    border: 2px solid var(--ink);
    outline: none;
    font: 12px var(--ui);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
    padding: 12px 10px 8px 20px;
  }
  h2 {
    font: 850 25px/1.1 var(--display);
  }
  .body {
    display: grid;
    gap: 11px;
    min-height: 0;
    padding: 0 20px 20px;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .paper :global {
    p, small, li {
      color: var(--sub);
      font-size: 12px;
      line-height: 1.55;
    }
    h3 {
      margin-top: 6px;
      font: 750 17px/1.2 var(--display);
    }
    ul:not(.plain) {
      display: grid;
      gap: 3px;
      margin: 0;
      padding-left: 17px;
      list-style: square;
    }
    li {
      color: var(--warn);
    }
    .warn {
      color: var(--warn);
    }
    .form {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
    }
    .form label {
      display: grid;
      gap: 4px;
      min-width: 0;
      font-size: 11.5px;
      color: var(--sub);
    }
    .broad {
      grid-column: 1 / -1;
    }
    .form :is(input, textarea, select) {
      width: 100%;
      min-width: 0;
      padding: 9px;
      color: var(--ink);
      background-color: var(--bg);
      border: 1px solid var(--line);
      font: 13px var(--ui);
      resize: vertical;
    }
    .form select {
      padding-right: 26px;
    }
    .asset {
      display: grid;
      gap: 5px;
      padding: 10px 12px;
      border: 1px solid var(--line);
      overflow-wrap: anywhere;
    }
    .asset.bad {
      border: 1px dashed var(--warn);
    }
    .asset > button {
      justify-self: start;
      padding-left: 0;
    }
    .tick {
      display: flex;
      align-items: center;
      gap: 9px;
      min-height: 28px;
      color: var(--soft);
    }
    .go {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 46px;
      padding: 13px;
      color: #050506;
      background: var(--accent);
      font-weight: 650;
    }
    .go:disabled {
      opacity: 0.45;
    }
    pre {
      max-height: 180px;
      padding: 10px;
      overflow: auto;
      font: 11px/1.5 var(--mono);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      background: var(--bg);
      color: var(--soft);
      user-select: text;
      -webkit-user-select: text;
    }
  }
</style>
