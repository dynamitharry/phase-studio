<script lang="ts">
  // Several modules on their way into the library. What goes along, what it was
  // connected to and what it needs is said before anything is kept.
  import { onMount } from "svelte";
  import { same, title, type Patch } from "../patch/graph";
  import { looked, packedUp, type Feed } from "../patch/settle";
  import { moduleOf } from "../patch/modules";
  import Paper from "./Paper.svelte";
  import { kindOf } from "./kinds";
  import { needsOf } from "./needs";
  import { freeName, keep, restoreStock, stock } from "./stock.svelte";
  let { patch, ids, name: first, done }: { patch: Patch; ids: string[]; name: string; done: (name?: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(first.slice(0, 40)),
    along = $state<Record<number, boolean>>({}),
    called = $state<Record<number, string>>({}),
    wrong = $state(""),
    busy = $state(false);
  const taken = $derived(looked(patch, ids)),
    at = (f: Feed) => taken.feeds.findIndex((k) => same(k.cable, f.cable)),
    block = $derived(packedUp(patch, ids, (f) => !!along[at(f)], (f) => called[at(f)] ?? f.label)),
    more = $derived(block.nodes.filter((n) => !ids.includes(n.id))),
    needs = $derived(needsOf("preset", { name: "", ...block }, name)),
    typed = $derived(name.trim()),
    there = $derived(stock.items.find((i) => i.kind === "preset" && i.name === typed));
  onMount(() => void restoreStock());
  const input = (el: HTMLInputElement) => el.select();
  async function save(to: string) {
    if (!to || busy) return;
    busy = true;
    wrong = "";
    try {
      await keep("preset", { name: to, ...$state.snapshot(block) } as any);
      done(to);
    } catch (e) {
      wrong = e instanceof Error ? e.message : String(e);
      busy = false;
    }
  }
</script>

<Paper title="Keep these together" close={() => done()}>
  <form class="keepsheet" onsubmit={(e) => (e.preventDefault(), void save(typed))}>
    <label>Name<input maxlength="40" autocomplete="off" spellcheck="false" bind:value={name} {@attach input} /></label>
    <section aria-label="What goes along">
      <h4>What goes along</h4>
      <ul class="along">{#each [...taken.nodes, ...more] as n (n.id)}<li class={{ extra: more.includes(n) }}><b>{title(n)}</b><small>{[title(n) !== moduleOf(n).title && moduleOf(n).title, more.includes(n) && "taken along"].filter(Boolean).join(", ")}</small></li>{/each}</ul>
      <p>{block.cables.length} {block.cables.length === 1 ? "cable" : "cables"} between them, with every value, mapping, name, group and note.{taken.leads.length ? ` It leads to ${taken.leads.join(" and ")} here. That does not come along.` : ""}</p>
    </section>
    {#if taken.feeds.length}
      <section aria-label="What it is fed by">
        <h4>What it is fed by</h4>
        <p>These come from modules that you did not choose. Take the source along, or keep the input open under a name of its own.</p>
        {#each taken.feeds as f, i}
          <fieldset>
            <legend>{f.from} into {f.into}</legend>
            <label class="pick"><input type="radio" name={"feed" + i} checked={!along[i]} onchange={() => (along[i] = false)} />Keep it open, called</label>
            <input class="as" aria-label={"What to call the input from " + f.from} maxlength="40" disabled={!!along[i]} value={called[i] ?? f.label} oninput={(e) => (called[i] = e.currentTarget.value)} />
            <label class="pick"><input type="radio" name={"feed" + i} checked={!!along[i]} onchange={() => (along[i] = true)} />Take {f.from} along{f.needs.length > 1 ? `, and the ${f.needs.length - 1} before it` : ""}</label>
            {#if f.shared.length}<small>{f.from} also goes to {f.shared.join(", ")}. What is taken along is a copy, and theirs stays as it is.</small>{/if}
          </fieldset>
        {/each}
      </section>
    {/if}
    {#if needs.files.length || needs.library.length}
      <section aria-label="What it needs">
        <h4>What it needs</h4>
        <ul>{#each needs.files as f (f.key)}<li class={{ warn: f.missing }}>{f.notes.title || f.name.replace(/^own_/, "")}, {kindOf(f.kind).title.toLowerCase()}{f.missing ? ". It is not in this browser" : ""}{f.bound ? ". Its maker has not said that it may be handed on" : ""}</li>{/each}{#each needs.library as l}<li>{l.name}, from the free sound library</li>{/each}</ul>
      </section>
    {/if}
    {#if there}<p role="status">There is a {typed} already. Update it, and what is in your projects keeps its own copy. Or save this one beside it.</p>{/if}
    {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
    <div class="ends">
      <button type="button" onclick={() => done()}>Cancel</button>
      {#if there}<button type="button" disabled={busy} onclick={() => save(freeName("preset", typed))}>Save as copy</button>{/if}
      <button class="go" disabled={!typed || busy}>{there ? `Update ${typed}` : "Keep"}</button>
    </div>
  </form>
</Paper>

<style>
  .keepsheet,
  section {
    display: grid;
    gap: 9px;
    line-height: 1.55;
    color: var(--soft);
  }
  .keepsheet {
    gap: 18px;
  }
  label {
    display: grid;
    gap: 5px;
    color: var(--sub);
  }
  h4 {
    font: 750 15px/1.2 var(--display);
    color: var(--ink);
  }
  input:not([type="radio"]) {
    width: 100%;
    min-height: 42px;
    padding: 0 11px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--edge);
    font: 16px var(--ui);
  }
  input:disabled {
    opacity: 0.4;
  }
  ul {
    display: grid;
    gap: 3px;
    margin: 0;
    padding: 0 0 0 16px;
    list-style: square;
  }
  .keepsheet section ul.along {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 0;
    list-style: none;
  }
  .along li {
    display: grid;
    padding: 7px 11px;
    border: 1px solid var(--ink);
  }
  .along .extra {
    border-style: dashed;
  }
  .along b {
    color: var(--ink);
  }
  small {
    color: var(--sub);
  }
  fieldset {
    display: grid;
    gap: 7px;
    margin: 0;
    padding: 10px 12px 12px;
    border: 1px solid var(--line);
  }
  legend {
    padding: 0 6px;
    font-weight: 650;
    color: var(--ink);
  }
  .pick {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 30px;
    color: var(--ink);
  }
  .pick input {
    accent-color: var(--accent);
    width: 18px;
    height: 18px;
  }
  .ends {
    position: sticky;
    bottom: -20px;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 0;
    background: var(--panel);
  }
  .ends button {
    min-height: 42px;
    padding: 0 16px;
    border: 1px solid var(--edge);
    font: 600 13px var(--ui);
  }
  .ends .go {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  .warn {
    color: var(--warn);
  }
</style>
