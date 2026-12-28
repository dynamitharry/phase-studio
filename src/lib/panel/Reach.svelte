<script lang="ts">
  // Find what a control should move: by its name, or by turning it where it is.
  import { onMount, type Snippet } from "svelte";
  import { Check, MousePointerClick, X } from "lucide-svelte";
  import type { Target } from "./reach";
  import { asked, meets } from "./words";
  let { targets, choose, close, point, who, now, used = [], empty }: {
    targets: Target[];
    choose: (to: string) => void;
    close: () => void;
    point?: () => void;
    /** The control that is being connected. */
    who: string;
    /** What the connection goes to until something else is chosen. */
    now?: string;
    /** What the control moves already. */
    used?: string[];
    /** What to say, and to do about it, when nothing is found. */
    empty?: Snippet<[string]>;
  } = $props();
  let words = $state(""),
    box: HTMLInputElement,
    at = $state(0);
  const found = $derived.by(() => {
    const w = asked(words);
    return targets.filter((t) => meets(w, [t.of, t.name, t.group, t.words ?? ""].join(" ")));
  });
  const groups = $derived([...new Set(found.map((t) => t.group))].map((g) => ({ g, list: found.filter((t) => t.group === g) })));
  const flat = $derived(groups.flatMap((g) => g.list));
  onMount(() => {
    const was = document.activeElement as HTMLElement | null;
    box.focus();
    at = Math.max(0, flat.findIndex((t) => t.to === now));
    return () => was?.focus?.({ preventScroll: true });
  });
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") at = Math.min(flat.length - 1, at + 1);
    else if (e.key === "ArrowUp") at = Math.max(0, at - 1);
    else if (e.key === "Enter" && flat[at] && e.target === box) choose(flat[at].to);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const near = (el: HTMLElement) => {
    $effect(() => {
      if (el.dataset.at === String(at)) el.scrollIntoView({ block: "nearest" });
    });
  };
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="shade" onclick={close}></div>
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="reach" role="dialog" aria-label="What it moves" onkeydown={keys}>
  <div class="top"><h3>{now ? `What should ${who} move instead?` : `What should ${who} move?`}</h3><button aria-label="Close" onclick={close}><X /></button></div>
  {#if point}<button class="bordered point" onclick={point}><MousePointerClick />Go to the patch and turn it there</button>{/if}
  <input bind:this={box} bind:value={words} oninput={() => (at = 0)} placeholder="Or search here: cutoff, light, bell…" aria-label="Search for a value" />
  <div class="list">
    {#each groups as { g, list }}
      <small>{g}</small>
      {#each list as t (t.to)}
        <button class={{ at: flat[at] === t }} data-at={flat.indexOf(t)} {@attach near} onclick={() => choose(t.to)}><b>{t.name}{#if t.to === now}<em><Check />now</em>{:else if used.includes(t.to)}<em><Check />connected</em>{/if}</b><span>{t.of}{t.moved ? " · " + t.moved : ""}</span></button>
      {/each}
    {:else}<p>Nothing is called that.</p>{/each}
    {#if empty}{@render empty(words)}{/if}
  </div>
</div>

<style>
  .shade {
    position: absolute;
    inset: 0;
    z-index: 5;
    background: #0008;
  }
  .reach {
    position: absolute;
    z-index: 6;
    left: 50%;
    top: 8%;
    transform: translateX(-50%);
    width: min(460px, 92%);
    max-height: 84%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    background: var(--raised);
    border: 1px solid var(--edge);
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  h3 {
    font: 750 19px/1.1 var(--display);
  }
  .point {
    justify-content: center;
  }
  input {
    padding: 10px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: inherit;
  }
  .list {
    overflow-y: auto;
    display: flex;
    flex-direction: column;
  }
  .list small {
    padding: 10px 6px 4px;
    color: var(--sub);
  }
  .list button {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 6px;
    text-align: left;
  }
  .list span {
    color: var(--sub);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .list em {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: 8px;
    color: var(--accent);
    font: 500 11px/1 var(--mono, inherit);
  }
  .list em :global(svg) {
    width: 12px;
    height: 12px;
  }
  .list .at {
    background: var(--tint);
  }
</style>
