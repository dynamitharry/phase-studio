<script lang="ts">
  import { Repeat2 } from "lucide-svelte";
  import type { Part } from "./arrangement";
  import { colors } from "./tracks";
  let {
    parts,
    cycle,
    loop,
    locked,
    jump,
    toggle,
  }: {
    parts: Part[];
    cycle: number;
    loop: Part | null;
    locked: boolean;
    jump: (part: Part) => void;
    toggle: (part: Part) => void;
  } = $props();
  let total = $derived(parts.reduce((n, p) => n + p.length, 0));
  let phase = $derived(cycle % total);
  let current = $derived(
    parts.find((p) => phase >= p.start && phase < p.start + p.length) ??
      parts[0],
  );
</script>

<div class="arrange">
  <div class="head">
    <strong>Arrange</strong>
    <button
      class={{ selected: !!loop }}
      aria-pressed={!!loop}
      title={loop ? "Release loop" : "Loop current section"}
      disabled={locked}
      onclick={() => toggle(current)}
    >
      <Repeat2 />Loop
    </button>
  </div>
  <div class="strip">
    {#each parts as part, i}
      <button
        class={["part", { current: current === part }]}
        aria-current={current === part ? "true" : undefined}
        style:--tone={colors[i % colors.length]}
        style:flex={part.length + " 0 0%"}
        disabled={locked}
        title={"Jump to " +
          part.name +
          " · cycles " +
          (part.start + 1) +
          "–" +
          (part.start + part.length)}
        onclick={() => jump(part)}
      >
        <span>{part.name}</span><small>{part.length} cyc</small>
        {#if current === part}<i
            style:left={(100 * (phase - part.start)) / part.length + "%"}
          ></i>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .arrange,
  .strip {
    display: flex;
    align-items: stretch;
  }
  .arrange {
    border-bottom: 1px solid var(--line);
    flex: none;
  }
  .head {
    gap: 1px;
    align-items: flex-start;
    font-size: 12px;
  }
  .head button {
    padding: 3px 6px;
    font: 11px var(--ui);
    gap: 4px;
    margin-left: -5px;
  }
  .strip {
    flex: 1;
    min-width: 0;
    overflow: auto;
    gap: 2px;
  }
  .part {
    position: relative;
    min-width: 54px;
    height: 44px;
    display: block;
    text-align: left;
    padding: 6px 8px;
    background: color-mix(in srgb, var(--tone) 16%, var(--panel));
    color: var(--tone);
    overflow: hidden;
  }
  .part:hover:hover {
    background: color-mix(in srgb, var(--tone) 30%, var(--panel));
    color: var(--tone);
  }
  .part.current.current {
    background: var(--tone);
    color: #08080a;
  }
  span,
  small {
    display: block;
    color: inherit;
    overflow: hidden;
    text-overflow: ellipsis;
    font: 750 14px var(--display);
  }
  small {
    font: 10px var(--mono);
    margin-top: 2px;
  }
  i {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    height: auto;
    border-radius: 0;
    background: #08080a;
    pointer-events: none;
  }
</style>
