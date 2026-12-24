<script lang="ts">
  // One circle cut in two, the halves half a phase apart: a wave, and the name.
  // While music plays they breathe, once every eight cycles.
  let { cycle = 0 }: { cycle?: number } = $props();
  const shift = $derived((3.2 + 0.8 * Math.cos((cycle * Math.PI) / 4)).toFixed(2));
</script>

<svg viewBox="0 0 28 20" width="34" height="24" aria-hidden="true" style:--shift={shift + "px"}>
  <path class="over" d="M5 9.6a9 9 0 0 1 18 0z" />
  <path class="under" d="M5 10.4a9 9 0 0 0 18 0z" />
</svg>

<style>
  svg {
    flex-shrink: 0;
    overflow: visible;
  }
  path {
    fill: var(--accent);
  }
  .over {
    transform: translateX(calc(-1 * var(--shift)));
  }
  .under {
    transform: translateX(var(--shift));
  }
  @media (prefers-reduced-motion: reduce) {
    svg {
      --shift: 4px !important;
    }
  }
</style>
