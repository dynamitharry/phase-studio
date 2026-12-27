<script lang="ts">
  // A portable as small as a stamp, to know it by.
  import { bodyOf, critterOf, type Look } from "./look";
  let { look }: { look: Look | undefined } = $props();
  const b = $derived(bodyOf(look));
</script>

<svg viewBox="0 0 64 40" aria-hidden="true">
  <rect x="1" y="1" width="62" height="38" rx="6" fill={b.shell[0]} /><rect x="1" y="30" width="62" height="9" rx="6" fill={b.shell[1]} /><rect x="1" y="26" width="62" height="8" fill={b.shell[0]} />
  <rect x="6" y="6" width="26" height="13" rx="2" fill={b.glass} />
  <g fill={b.ink} transform="translate(12.5 7.6) scale(.95)">{#each critterOf(look).frames[0] as line, y}{#each [...line] as dot, x}{#if dot === "#"}<rect {x} {y} width="1.05" height="1.05" />{/if}{/each}{/each}</g>
  {#each [0, 1, 2] as i}<circle cx={39 + i * 8.5} cy="12" r="3.2" fill={b.marks[i]} />{/each}
  {#each Array(8) as _, i}<rect x={6 + i * 6.6} y="24" width="5.4" height="10" rx="1.8" fill={b.keys} />{/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    width: var(--mini, 62px);
    pointer-events: none;
  }
</style>
