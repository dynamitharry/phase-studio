<script lang="ts">
  import { MIXER, ROW, STRIP, channel, inputs, title, type Channel, type Patch, type Section } from "./graph";
  import { origin } from "./compile";
  import type { Part } from "$lib/arrangement";
  import { Repeat2, Plus, X } from "lucide-svelte";
  let {
    graph,
    here,
    loop,
    locked,
    begin,
    end,
    set,
    form,
    jump,
    repeat,
  }: {
    graph: Patch;
    /** The section playing now, or -1. */
    here: number;
    loop: Part | null;
    locked: boolean;
    begin: () => void;
    end: () => void;
    set: (id: string, change: Partial<Channel>) => void;
    form: (sections: Section[], moved?: (index: number) => number | undefined) => void;
    jump: (index: number) => void;
    repeat: (index: number) => void;
  } = $props();
  const rows = $derived(inputs(graph, MIXER));
  let editing = $state(false);
  const letters = "ABCDEFGHIJKLMNOP";
  function change(i: number, next: Partial<Section>) {
    begin();
    form(graph.sections.map((s, k) => (k === i ? { ...s, ...next } : s)));
    end();
  }
</script>

<div class="strip" style:height={STRIP + "px"}>
  <button class="edit" aria-expanded={editing} onclick={() => (editing = !editing)}>
    {graph.sections.length === 1 ? "One section" : graph.sections.length + " sections"}
  </button>
  <div class="bars">
    {#each graph.sections as s, i}
      <button
        class={["section", { here: i === here, looped: loop?.name === s.name && loop?.start === graph.sections.slice(0, i).reduce((n, a) => n + a.length, 0) }]}
        style:flex-grow={s.length}
        disabled={locked || graph.sections.length === 1}
        title={"Go to " + s.name + " · " + s.length + " bars"}
        onclick={() => jump(i)}>{s.name}</button
      >
    {/each}
  </div>
</div>
{#each rows as c, r (c.from)}
  {const m = $derived(channel(graph, c.from))}
  {const name = $derived(graph.groups?.find((g) => g.members.includes(c.from))?.name ?? title(origin(graph, c.from)))}
  <div class={["row", { mute: m.mute }]} style:height={ROW + "px"}>
    <span class="name" title={name}>{name}</span>
    <button aria-label={"Mute " + name} aria-pressed={!!m.mute} class={{ on: m.mute }} onclick={() => (begin(), set(c.from, { mute: !m.mute }), end())}>M</button>
    <button aria-label={"Solo " + name} aria-pressed={!!m.solo} class={{ on: m.solo }} onclick={() => (begin(), set(c.from, { solo: !m.solo }), end())}>S</button>
    <input
      type="range"
      min="0"
      max="1.2"
      step="0.01"
      aria-label={name + " level"}
      value={m.level}
      style:--v={(m.level / 1.2) * 100 + "%"}
      onpointerdown={(e) => (e.stopPropagation(), begin())}
      oninput={(e) => set(c.from, { level: +e.currentTarget.value })}
      onchange={end}
    />
    <div class="bars">
      {#each graph.sections as s, i}
        <button
          class={["cell", { rest: m.rests.includes(i), here: i === here }]}
          style:flex-grow={s.length}
          aria-label={name + " in " + s.name}
          aria-pressed={!m.rests.includes(i)}
          onclick={() => {
            begin();
            set(c.from, { rests: m.rests.includes(i) ? m.rests.filter((n) => n !== i) : [...m.rests, i] });
            end();
          }}
        ></button>
      {/each}
    </div>
  </div>
{/each}
<div class="row free" style:height={ROW + "px"}>patch a sound in here</div>
{#if editing}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="form" onpointerdown={(e) => e.stopPropagation()}>
    {#each graph.sections as s, i}
      <div>
        <input aria-label={"Name of section " + (i + 1)} value={s.name} maxlength="16" onchange={(e) => change(i, { name: e.currentTarget.value.trim() || s.name })} />
        <button aria-label={"Fewer bars in " + s.name} onclick={() => change(i, { length: Math.max(1, s.length - (s.length > 4 ? 4 : 1)) })}>−</button>
        <span>{s.length} {s.length === 1 ? "bar" : "bars"}</span>
        <button aria-label={"More bars in " + s.name} onclick={() => change(i, { length: Math.min(64, s.length + (s.length >= 4 ? 4 : 1)) })}>+</button>
        <button title={"Loop " + s.name} disabled={locked || graph.sections.length === 1} onclick={() => repeat(i)}><Repeat2 /></button>
        <button
          title={"Remove " + s.name}
          disabled={graph.sections.length === 1}
          onclick={() => {
            begin();
            form(graph.sections.filter((_, k) => k !== i), (k) => (k === i ? undefined : k > i ? k - 1 : k));
            end();
          }}><X /></button
        >
      </div>
    {/each}
    <button
      disabled={graph.sections.length >= 16}
      onclick={() => {
        begin();
        form([...graph.sections, { name: letters[graph.sections.length], length: graph.sections.at(-1)!.length }]);
        end();
      }}><Plus />Add a section</button
    >
  </div>
{/if}

<style>
  .strip,
  .row {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 12px 0 16px;
    border-bottom: 1px solid var(--line);
    font: 11px var(--ui);
  }
  .bars {
    display: flex;
    gap: 2px;
    width: 236px;
    height: 100%;
    margin-left: auto;
    align-items: center;
  }
  button {
    font: 10px var(--ui);
    padding: 0;
    border-radius: calc(var(--nook) - 2px);
    transition: none;
  }
  .edit {
    color: var(--sub);
    padding: 4px 6px;
    margin-left: -6px;
  }
  .section {
    flex: 1 1 0;
    min-width: 0;
    height: 22px;
    overflow: hidden;
    justify-content: start;
    padding-left: 5px;
    color: var(--sub);
    border-left: 1px solid var(--edge);
  }
  .section:disabled {
    opacity: 0.8;
  }
  .section.here {
    color: #fff;
    border-color: var(--accent);
  }
  .section.looped {
    background: var(--tint);
    color: var(--accent);
  }
  .name {
    width: 82px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ink);
  }
  .row > button {
    width: 22px;
    height: 22px;
    border: 1px solid var(--line);
    color: var(--sub);
  }
  .row > button.on {
    background: var(--accent);
    color: var(--on);
  }
  .row input {
    width: 76px;
    margin-left: 14px;
  }
  .cell {
    flex: 1 1 0;
    min-width: 0;
    height: 24px;
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }
  .cell.here {
    background: color-mix(in srgb, var(--accent) 40%, transparent);
  }
  .cell.rest,
  .cell.rest:hover {
    background: color-mix(in srgb, var(--line) 50%, transparent);
  }
  .cell:hover {
    background: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  .mute .name,
  .mute .bars {
    opacity: 0.35;
  }
  .free {
    color: var(--faint);
    border-bottom: 0;
  }
  .form {
    position: absolute;
    z-index: 3;
    left: 10px;
    top: 66px;
    padding: 8px;
    background: var(--raised);
    border: 1px solid var(--edge);
    display: grid;
    gap: 4px;
    font: 11px var(--ui);
    box-shadow: 0 14px 40px #000a;
  }
  .form div {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .form input {
    width: 96px;
    padding: 5px;
    background: var(--panel);
    border: 1px solid var(--line);
  }
  .form span {
    width: 58px;
    text-align: center;
  }
  .form button {
    min-width: 26px;
    height: 26px;
    padding: 0 6px;
  }
  .form :global(svg) {
    width: 13px;
  }
</style>
