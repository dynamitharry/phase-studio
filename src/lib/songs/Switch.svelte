<script lang="ts">
  // Under the name of the project: the ones at hand, one field that finds all the others,
  // and what can be done with the one that is open. It never grows with the library.
  import { onMount, tick } from "svelte";
  import { Check, ChevronDown, ChevronRight, Copy, Download, FileMusic, History, Info, LayoutGrid, LibraryBig, Pencil, Pin, Plus, Save, Search, Trash2, Workflow, X } from "lucide-svelte";
  import type { Project } from "../projects";
  import { restoreStock, say } from "../stock/stock.svelte";
  import { plain } from "./still.svelte";
  import { factsOf, tempoOf } from "./facts";
  import { anything, dated, inView, lastOf, ordered, sought, type Row } from "./find";
  import { versionsOf } from "./book";
  import { book, doors, rows, trash, tried } from "./songs.svelte";
  let { p, mac, close, open, create, rename, duplicate, examples, pack }: {
    p: Project; mac: boolean; close: () => void; open: (id: string) => void;
    create: () => void; rename: () => void; duplicate: () => void; pack: () => void;
    /** The pictures of the patches that Phase comes with. */
    examples: () => void;
  } = $props();
  let query = $state(""),
    field = $state<HTMLInputElement>()!,
    box = $state<HTMLElement>()!,
    more = $state(false);
  const MOST = 40;
  onMount(() => {
    void restoreStock();
    // A finger that wants to press a name should not get a keyboard over it.
    if (!matchMedia("(pointer: coarse)").matches) field.focus();
    else box.focus();
  });
  const all = $derived(rows()),
    here = $derived(all.find((r) => r.id === p.id)),
    mine = $derived(all.filter((r) => inView(r, "all"))),
    pinned = $derived(ordered(all.filter((r) => inView(r, "pinned")), "edited").slice(0, 6)),
    recent = $derived(mine.filter((r) => !r.pinned).sort((a, b) => Math.max(b.said.opened ?? 0, lastOf(b)) - Math.max(a.said.opened ?? 0, lastOf(a)) || b.place - a.place).slice(0, 6)),
    demos = $derived(all.filter((r) => inView(r, "examples"))),
    // Somebody who has just begun is shown what there is.
    few = $derived(mine.length < 4),
    showing = $derived(more || few),
    found = $derived(query.trim() ? sought(all.filter((r) => !r.said.trashed), { ...anything(), query }) : []),
    versions = $derived(versionsOf(book(), p.id).length);
  const names = $derived.by(() => { const n = new Map<string, number>(); for (const r of all) n.set(r.name, (n.get(r.name) ?? 0) + 1); return n; });
  /** Enough to tell two with the same name apart. */
  const about = (r: Row) =>
    [r.example ? "Example" : dated(r), r.facts.patch ? "Patch" : "Code", tempoOf(r.facts), r.folder, r.said.archived ? "in the archive" : "", names.get(r.name)! > 1 || (!r.said.edited && !r.said.created && !r.example) ? r.facts.tracks.slice(0, 4).join(", ") : ""].filter(Boolean).join(" · ");
  function keys(e: KeyboardEvent) {
    // Escape has closed it already.
    if (!box) return;
    const list = [...box.querySelectorAll<HTMLElement>("[data-song]")],
      at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Enter" && e.target === field) {
      e.preventDefault();
      if (query.trim() && found[0]) open(found[0].id);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      list[Math.min(list.length - 1, at + 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (at <= 0) field.focus();
      else list[at - 1].focus();
    } else if ((e.key === "Home" || e.key === "End") && at >= 0) {
      e.preventDefault();
      list.at(e.key === "Home" ? 0 : -1)?.focus();
    }
  }
</script>

{#snippet row(r: Row)}
  <div class="line">
    <button class="song" data-song={r.id} aria-current={r.id === p.id ? "true" : undefined} onclick={() => open(r.id)}>
      <span class="mark" style:background={r.said.colour ?? "transparent"}></span>{#if r.facts.patch}<Workflow />{:else}<FileMusic />{/if}<span class="said"><b>{r.name}</b><small>{about(r)}</small></span>{#if r.id === p.id}<Check />{/if}
    </button>
    <button class="side" title={r.pinned ? "Unpin it" : "Pin it"} aria-label={`Pin, ${r.name}`} aria-pressed={r.pinned} onclick={() => tried(() => say("project/" + r.id, { fav: !r.pinned }))}><Pin /></button>
    <button class="side" title="Versions, notes and sets" aria-label={`More about ${r.name}`} onclick={() => doors.collect("song:" + r.id)}><Info /></button>
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="menu switcher" role="dialog" aria-label="Projects" tabindex="-1" bind:this={box} onkeydown={keys}>
  <div class="find"><Search /><input type="search" placeholder="Find a project" aria-label="Find a project" autocomplete="off" spellcheck="false" bind:this={field} bind:value={query} /><kbd aria-hidden="true">{mac ? "⌘" : "Ctrl"} K</kbd>
    <button aria-label="Close" title="Close" onclick={close}><X /></button></div>
  <div class="first"><button onclick={create}><Plus />New project</button><button onclick={() => doors.collect()}><LibraryBig />All projects</button></div>
  {#if query.trim()}
    <div class="list" aria-label="What was found" role="group">
      {#each found.slice(0, MOST) as r (r.id)}{@render row(r)}{/each}
      {#if found.length > MOST}<button class="wide" onclick={() => doors.collect("find:" + query)}>Show all {found.length} in All projects</button>{/if}
      {#if !found.length}<p role="status">No project answers to that. <button class="link" onclick={() => ((query = ""), field.focus())}>Show the last ones</button></p>{/if}
    </div>
  {:else}
    <div class="here">
      <p><small>Open now</small><b>{p.name}</b><small>{[factsOf(plain(p)).patch ? "Patch" : "Code", tempoOf(factsOf(plain(p))), here && !here.example ? dated(here) : ""].filter(Boolean).join(" · ")}</small></p>
      <div class="acts">
        <button onclick={rename}><Pencil />Rename</button>
        <button title="A project of its own, that goes its own way" onclick={duplicate}><Copy />Duplicate</button>
        <button title="A place to come back to in this same project" onclick={() => doors.sheet({ is: "version", song: p.id })}><Save />Save version</button>
        <button disabled={!versions} onclick={() => doors.collect("song:" + p.id)}><History />Versions{versions ? ` (${versions})` : ""}</button>
        <button title="A package with everything it needs" onclick={pack}><Download />Export</button>
        <button title="It can be brought back" onclick={() => { const id = p.id; close(); void tried(() => trash([id])); }}><Trash2 />Move to trash</button>
      </div>
    </div>
    <div class="list">
      {#if pinned.length}<h3>Pinned</h3>{#each pinned as r (r.id)}{@render row(r)}{/each}{/if}
      {#if recent.length}<h3>Last ones</h3>{#each recent as r (r.id)}{@render row(r)}{/each}{/if}
      {#if demos.length}
        <button class="wide" aria-expanded={showing} disabled={few} onclick={async () => { more = !more; await tick(); if (more) box.querySelector(".demos")?.scrollIntoView({ block: "nearest" }); }}>{#if showing}<ChevronDown />{:else}<ChevronRight />{/if}Examples <small>{demos.length}, from Phase</small></button>
        {#if showing}<div class="demos">{#each demos as r (r.id)}{@render row(r)}{/each}</div>{/if}
      {/if}
      <button class="wide" onclick={examples}><LayoutGrid />Patch examples</button>
    </div>
  {/if}
</div>

<style>
  .switcher {
    display: flex;
    flex-direction: column;
    left: 0;
    width: min(440px, calc(100vw - 24px));
    max-height: min(720px, calc(100dvh - 62px));
    overflow: hidden;
    outline: none;
  }
  .find {
    display: flex;
    align-items: center;
    flex: none;
    gap: 9px;
    padding-left: 12px;
    border-bottom: 1px solid var(--line);
    color: var(--sub);
  }
  .find input {
    flex: 1;
    min-width: 0;
    height: 46px;
    color: var(--ink);
    background: none;
    border: 0;
    outline: none;
    /* Smaller, and an iPad zooms in on it. */
    font: 16px var(--ui);
  }
  .find:focus-within {
    box-shadow: inset 0 -2px var(--accent);
  }
  .find input::-webkit-search-cancel-button {
    display: none;
  }
  .find button {
    width: 44px;
    height: 46px;
    justify-content: center;
    padding: 0;
  }
  kbd {
    font: 11px var(--ui);
    color: var(--faint);
  }
  .first {
    display: grid;
    grid-template-columns: 1fr 1fr;
    flex: none;
    border-bottom: 1px solid var(--line);
  }
  .first button {
    min-height: 44px;
    color: var(--ink);
    font-weight: 600;
  }
  .first button + button {
    border-left: 1px solid var(--line);
  }
  .here {
    flex: none;
    border-bottom: 1px solid var(--line);
  }
  .here p {
    display: grid;
    padding: 9px 12px 5px;
  }
  .here b,
  .said b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .here b {
    font: 750 17px/1.25 var(--display);
  }
  .switcher small {
    display: inline;
    padding: 0;
    font-size: 11px;
    line-height: 1.4;
    color: var(--sub);
  }
  .acts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    padding: 0 4px 5px;
  }
  .acts button {
    min-height: 40px;
    padding: 6px 8px;
    gap: 7px;
    font-size: 12px;
  }
  .list {
    flex: 1;
    min-height: 0;
    padding: 4px 0 8px;
    overflow: auto;
    overscroll-behavior: contain;
  }
  h3 {
    padding: 8px 12px 3px;
    font: 600 11px var(--ui);
    color: var(--sub);
  }
  .line {
    display: flex;
  }
  .song {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 4px 10px 4px 0 !important;
    text-align: left;
  }
  .mark {
    flex: none;
    width: 4px;
    height: 34px;
    margin-right: 1px;
  }
  .said {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .said b {
    font-weight: 600;
    font-size: 13.5px;
    color: inherit;
  }
  .said small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .switcher button:hover small,
  .switcher button:focus-visible small {
    color: inherit;
  }
  .switcher button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .side {
    flex: none;
    width: 40px !important;
    justify-content: center !important;
    padding: 0 !important;
    color: var(--faint);
  }
  .side[aria-pressed="true"] {
    color: var(--accent);
  }
  .side[aria-pressed="true"] :global(svg) {
    fill: currentColor;
  }
  .wide {
    min-height: 42px;
  }
  .list p {
    padding: 14px 12px;
    color: var(--sub);
  }
  .link {
    display: inline;
    width: auto !important;
    padding: 0 !important;
    color: var(--ink);
    text-decoration: underline;
  }
</style>
