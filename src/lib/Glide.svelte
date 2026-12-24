<script lang="ts">
  import { Play, Square } from "lucide-svelte";
  import type { Scene } from "./projects";
  type Travel = { home: number; at: number; here: string; away: Scene; scenes: Scene[]; auto: boolean };
  let {
    travel,
    locked,
    note,
    choose,
    move,
    grab,
    settle,
    ride,
  }: {
    travel: Travel;
    locked: boolean;
    /** Why it cannot be used just now. */
    note: string;
    choose: (name: string) => void;
    /** Where the handle is, 0 at the left end and 1 at the right. */
    move: (at: number) => void;
    grab: () => void;
    settle: () => void;
    /** Travel to the other end by itself. No length stops it. */
    ride: (cycles?: number) => void;
  } = $props();
  let from = 0,
    origin = 0,
    wide = 1,
    held = $state(false),
    cycles = $state(8);
  const left = $derived(travel.home ? 1 - travel.at : travel.at);
  function nudge(e: KeyboardEvent) {
    const by = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[e.key];
    if (e.key === "Home" || e.key === "End") move(e.key === "End" ? 1 : 0);
    else if (by) move(Math.max(0, Math.min(1, travel.at + by * (e.shiftKey ? 5 : 1))));
    else return;
    e.preventDefault();
    e.stopPropagation();
    settle();
  }
</script>

{#snippet end(side: number)}
  <div class={["end", { right: side === 1, home: travel.home === side }]} style:opacity={0.45 + 0.55 * (side ? travel.at : 1 - travel.at)}>
    {#if travel.home === side}<strong>{travel.here || "What you hear"}</strong>{#if travel.here}<small>now</small>{/if}
    {:else}
      <select aria-label="Glide to" value={travel.away.name} disabled={locked || travel.at !== travel.home} onpointerdown={(e) => e.stopPropagation()} onchange={(e) => choose(e.currentTarget.value)}>
        {#each travel.scenes as s}<option value={s.name}>{s.name}</option>{/each}
      </select>
    {/if}
  </div>
{/snippet}

<div class={["glide", { held, away: left > 0 && left < 1 }]} style:--at={travel.at}>
  <div
    class="field"
    role="slider"
    tabindex="0"
    aria-label="Glide"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(travel.at * 100)}
    aria-disabled={locked}
    onkeydown={(e) => !locked && nudge(e)}
    onpointerdown={(e) => {
      if (locked || e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.focus();
      grab();
      held = true;
      origin = e.clientX;
      from = travel.at;
      wide = Math.max(80, e.currentTarget.clientWidth - 56);
    }}
    onpointermove={(e) => held && move(Math.max(0, Math.min(1, from + (e.clientX - origin) / wide)))}
    onpointerup={() => {
      if (!held) return;
      held = false;
      settle();
    }}
    onpointercancel={() => {
      if (!held) return;
      held = false;
      settle();
    }}
  >
    <i class="a"></i><i class="b"></i><b></b>
  </div>
  <div class="ends">{@render end(0)}{@render end(1)}</div>
  <div class="ride">
    <span>{note || (left > 0 && left < 1 ? `${Math.round(left * 100)}% of the way to ${travel.away.name}` : "Drag from one scene into the other")}</span>
    <select aria-label="Glide length" bind:value={cycles}>
      {#each [2, 4, 8, 16, 32] as n}<option value={n}>{n} cycles</option>{/each}
    </select>
    <button disabled={locked} onclick={() => ride(travel.auto ? undefined : cycles)}>
      {#if travel.auto}<Square />Hold{:else}<Play />Glide{/if}
    </button>
  </div>
</div>

<style>
  .field {
    position: relative;
    height: 92px;
    border: 1px solid var(--line);
    border-radius: var(--nook);
    background: color-mix(in srgb, var(--bg) 70%, black);
    overflow: hidden;
    cursor: ew-resize;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    outline-offset: 2px;
  }
  .field[aria-disabled="true"] {
    opacity: 0.45;
    cursor: default;
  }
  /* The two halves of the mark, one fading into the other. */
  .field i {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    border-radius: 0;
    background: var(--accent);
  }
  .a {
    clip-path: polygon(0 0, 100% 0, 0 100%);
    opacity: calc(0.08 + 0.42 * (1 - var(--at)));
  }
  .b {
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
    opacity: calc(0.08 + 0.42 * var(--at));
  }
  .field b {
    position: absolute;
    top: 8px;
    bottom: 8px;
    left: calc(8px + (100% - 56px) * var(--at));
    width: 40px;
    border-radius: var(--nook);
    background: var(--ink);
    box-shadow: 0 4px 18px #0009;
    transition: transform 0.12s;
  }
  .held .field b {
    transform: scaleY(1.06);
  }
  .field b:after {
    content: "";
    position: absolute;
    inset: 24px 19px;
    background: #0007;
  }
  .ends {
    display: flex;
    justify-content: space-between;
    align-items: center;
    height: 44px;
    gap: 12px;
  }
  .end {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    font: 14px var(--ui);
  }
  .end strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .end small {
    color: var(--accent);
    font: 11px var(--ui);
  }
  select {
    max-width: 180px;
    background-color: var(--raised);
    color: var(--ink);
    border-radius: var(--nook);
    padding: 8px 26px 8px 10px;
    font: 13px var(--ui);
  }
  .ride {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 14px;
    color: var(--sub);
    font: 13px/1.4 var(--ui);
  }
  .ride span {
    flex: 1;
  }
  .ride button {
    border: 1px solid var(--line);
    padding: 8px 12px;
    font: 13px var(--ui);
  }
</style>
