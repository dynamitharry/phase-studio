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
    font: 11px var(--mono);
    gap: 4px;
    margin-left: -5px;
  }
  .strip {
    flex: 1;
    min-width: 0;
    overflow: auto;
    gap: 3px;
    padding: 5px 0;
  }
  .part {
    position: relative;
    min-width: 54px;
    height: 44px;
    display: block;
    text-align: left;
    padding: 4px 7px;
    border-radius: 4px;
    border-top: 2px solid var(--tone);
    background: color-mix(in srgb, var(--tone) 9%, var(--panel));
    color: var(--tone);
    overflow: hidden;
  }
  .part.current,
  .part:hover {
    background: color-mix(in srgb, var(--tone) 24%, var(--panel));
    color: white;
  }
  span,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font: 12px var(--mono);
  }
  small {
    font-size: 10px;
    opacity: 0.8;
    margin-top: 3px;
  }
  i {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: white;
    pointer-events: none;
  }
</style>
