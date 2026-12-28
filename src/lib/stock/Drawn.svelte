<script lang="ts">
  // A small drawing of what has no picture of its own, made from what it does.
  import type { Drawing } from "./seek";
  let { of, live = false }: { of: Drawing; /** Somebody looks at just this one, so it may move. */ live?: boolean } = $props();
  const line = $derived(of.line?.map((v, i, l) => `${i ? "L" : "M"}${((i / (l.length - 1)) * 60 + 1).toFixed(1)} ${(20 - v * 16).toFixed(1)}`).join("")),
    hue = $derived(Math.floor(of.seed * 360)),
    rnd = (i: number) => (Math.sin((of.seed + 0.017) * (i + 1) * 997) + 1) / 2;
</script>

<svg viewBox="0 0 62 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class={{ live }} style:--hue={hue}>
  <rect class="ground" width="62" height="40" />
  {#if of.solid}{#each of.bars! as [x, w, y]}<rect class="mark" x={x * 58 + 2} y={20 - y * 17} width={w * 80} height={Math.max(1, y * 34)} />{/each}
  {:else if of.bars}
    {#each of.bars as [x, w, y]}<rect class="mark" x={x * 58 + 2} y={33 - y * 29} width={Math.max(1.4, w * 58)} height="3.4" />{/each}
  {:else if line}
    <path class="line" d={line} />
  {:else}
    {#each { length: 5 } as _, i}<circle class="blob" cx={rnd(i) * 62} cy={rnd(i + 9) * 40} r={4 + rnd(i + 20) * 13} />{/each}
  {/if}
  <rect class="head" width="1.2" height="40" />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ground {
    fill: hsl(var(--hue) 30% 13%);
  }
  .mark {
    fill: hsl(var(--hue) 70% 72%);
  }
  .line {
    fill: none;
    stroke: hsl(var(--hue) 70% 72%);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  .blob {
    fill: hsl(var(--hue) 60% 60% / 0.34);
  }
  .head {
    fill: #fff;
    opacity: 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    .live .head,
    :global(.row:hover) .head,
    :global(.row:focus-visible) .head {
      opacity: 0.7;
      animation: pass 2.2s linear infinite;
    }
  }
  @keyframes pass {
    to {
      transform: translateX(62px);
    }
  }
</style>
