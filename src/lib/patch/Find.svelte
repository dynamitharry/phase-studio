<script lang="ts">
  // Find a module, a value or a group in a patch that has grown.
  import { Search, X } from "lucide-svelte";
  import type { Patch } from "./graph";
  import { find, kindOf } from "./graph";
  import { search, type Found } from "./explain";
  import Kind from "./Kind.svelte";
  let { graph, go, close }: { graph: Patch; go: (k: Found) => void; close: () => void } = $props();
  let text = $state(""),
    at = $state(0);
  const list = $derived(search(graph, text).slice(0, 40));
  const key = (k: Found) => k.kind + k.id + (k.key ?? "");
  let box = $state<HTMLElement>();
  function keys(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "Escape") return close();
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") return void (list[at] && go(list[at]));
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    at = Math.max(0, Math.min(list.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
    requestAnimationFrame(() => box?.querySelector(".at")?.scrollIntoView({ block: "nearest" }));
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="find" role="dialog" aria-label="Find in the patch" tabindex="-1" onkeydown={keys} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
  <label>
    <Search />
    <!-- svelte-ignore a11y_autofocus -->
    <input autofocus type="text" role="combobox" aria-expanded={list.length > 0} aria-controls="find-list" aria-activedescendant={list[at] ? "find-" + key(list[at]) : undefined} aria-label="Find a module, a value or a group" placeholder="Find a module, value or group" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={text} oninput={() => (at = 0)} />
    <button title="Close" aria-label="Close" onclick={close}><X /></button>
  </label>
  <div class="list" id="find-list" role="listbox" aria-label="Found" bind:this={box}>
    {#each list as k, i (key(k))}
      <button role="option" tabindex="-1" id={"find-" + key(k)} aria-selected={i === at} class={{ at: i === at }} onclick={() => go(k)}>
        <Kind kind={k.kind === "module" && find(graph, k.id) ? kindOf(graph, k.id) : k.kind === "value" ? "mod" : "group"} /><strong>{k.name}</strong><span>{k.kind === "value" ? "on " : ""}{k.of}</span>
      </button>
    {/each}
    {#if text.trim() && !list.length}<p role="status">Nothing in this patch is called that. What is not here yet is found under Add.</p>{/if}
  </div>
</div>

<style>
  .find {
    position: absolute;
    z-index: 8;
    top: 12px;
    right: 12px;
    width: min(340px, calc(100% - 24px));
    background: var(--panel);
    border: 2px solid var(--ink);
    font: 12px var(--ui);
    cursor: default;
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 4px 0 12px;
  }
  label :global(svg) {
    width: 14px;
    flex-shrink: 0;
    color: var(--sub);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 44px;
    background: none;
    color: var(--ink);
    outline: none;
    font: 16px var(--ui);
  }
  label button {
    padding: 13px;
  }
  .list {
    max-height: min(320px, 46vh);
    overflow: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }
  .list button {
    display: flex;
    align-items: center;
    justify-content: start;
    gap: 8px;
    width: 100%;
    min-height: 42px;
    padding: 6px 12px;
    text-align: left;
    border-radius: 0;
    border-top: 1px solid var(--line);
    font: 12px var(--ui);
  }
  .list button.at {
    background: var(--rail);
    box-shadow: inset 3px 0 0 var(--ink);
  }
  .list strong {
    color: var(--ink);
  }
  .list span {
    color: var(--sub);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .list > button > span:last-child {
    margin-left: auto;
  }
  p {
    padding: 10px 12px;
    color: var(--sub);
    line-height: 1.5;
  }
</style>
