<script lang="ts">
  // A portable as small as a stamp, to know it by.
  import { onPage } from "./case";
  import { bodyOf, critterOf, type Look } from "./look";
  let { look }: { look: Look | undefined } = $props();
  const b = $derived(bodyOf(look)),
    own = $derived(look?.case);
</script>

{#if own}
  {const r = $derived(Math.min(own.w, own.h) * 0.06 + own.round * 0.5)}
  <svg viewBox={`0 0 ${own.w} ${own.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect width={own.w} height={own.h} rx={r} fill={b.shell[1]} /><rect width={own.w} height={own.h * 0.95} rx={r} fill={own.shell} />
    {#each onPage(own, own.pages[0].id) as k (k.id)}
      {const hue = $derived(k.colour ?? (["display", "sequencer"].includes(k.type) ? own.glass : ["label"].includes(k.type) ? own.print : ["socket", "switch"].includes(k.type) ? "#8a8c94" : own.key))}
      {#if k.type === "knob" || k.type === "socket" || k.style === "foot" || k.style === "round" && k.type !== "keys"}<circle cx={k.x + k.w / 2} cy={k.y + Math.min(k.w, k.h) / 2} r={Math.min(k.w, k.h) * 0.42} fill={hue} />
      {:else if k.type === "keys" || k.type === "pads"}{#each { length: k.type === "keys" ? 8 : k.play!.cols } as _, i}<rect x={k.x + ((i + 0.08) * k.w) / (k.type === "keys" ? 8 : k.play!.cols)} y={k.y} width={(k.w * 0.84) / (k.type === "keys" ? 8 : k.play!.cols)} height={k.h} rx="10" fill={hue} />{/each}
      {:else if k.type === "sequencer"}{#each { length: 8 } as _, i}<rect x={k.x + ((i + 0.08) * k.w) / 8} y={k.y} width={(k.w * 0.84) / 8} height={k.h} rx="10" fill={i % 3 ? own.glass : own.light} />{/each}
      {:else}<rect x={k.x} y={k.y} width={k.w} height={k.h} rx="8" fill={hue} opacity={k.type === "plate" ? 0.35 : k.type === "label" ? 0.8 : 1} />{/if}
    {/each}
  </svg>
{:else}
  <svg viewBox="0 0 64 40" aria-hidden="true">
    <rect x="1" y="1" width="62" height="38" rx="6" fill={b.shell[0]} /><rect x="1" y="30" width="62" height="9" rx="6" fill={b.shell[1]} /><rect x="1" y="26" width="62" height="8" fill={b.shell[0]} />
    <rect x="6" y="6" width="26" height="13" rx="2" fill={b.glass} />
    <g fill={b.ink} transform="translate(12.5 7.6) scale(.95)">{#each critterOf(look).frames[0] as line, y}{#each [...line] as dot, x}{#if dot === "#"}<rect {x} {y} width="1.05" height="1.05" />{/if}{/each}{/each}</g>
    {#each [0, 1, 2] as i}<circle cx={39 + i * 8.5} cy="12" r="3.2" fill={b.marks[i]} />{/each}
    {#each Array(8) as _, i}<rect x={6 + i * 6.6} y="24" width="5.4" height="10" rx="1.8" fill={b.keys} />{/each}
  </svg>
{/if}

<style>
  svg {
    display: block;
    flex: none;
    width: var(--mini, 62px);
    max-height: calc(var(--mini, 62px) * 0.66);
    pointer-events: none;
  }
</style>
