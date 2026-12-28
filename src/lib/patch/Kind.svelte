<script lang="ts">
  // The sign of what a cable carries, so that it can be told without its colour.
  import { wordOf } from "./wiring";
  let { kind, word = false }: { kind: string; word?: boolean } = $props();
</script>

<span class={["kind", kind]} title={wordOf(kind)}>
  <svg viewBox="0 0 16 16" aria-hidden="true">
    {#if kind === "rhythm"}<path d="M2 3v10M6.5 7v6M11 3v10M14.5 9v4" />
    {:else if kind === "notes"}<path d="M6 12V3l7-1v8" /><circle cx="4.3" cy="12" r="1.9" /><circle cx="11.3" cy="10.2" r="1.9" />
    {:else if kind === "mod"}<path d="M1.5 8C3.5 1.5 6 1.5 8 8s4.500 6.500 6.500 0" />
    {:else if kind === "sound"}<path d="M2 6v4h3l4 3V3L5 6zM11.500 5.500q2 2.500 0 5M13.500 3.500q3 4.500 0 9" />
    {:else if kind === "image"}<path d="M2 3h12v10H2zM2 11l4-4 3 3 2-2 3 3" />
    {:else}<circle cx="8" cy="8" r="5" />{/if}
  </svg>
  {#if word}{wordOf(kind)}{:else}<span class="unseen">{wordOf(kind)}</span>{/if}
</span>

<style>
  .kind {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--mark, #8d8f9f);
    font: 600 11px var(--ui);
  }
  .rhythm { --mark: #ffb02e; }
  .notes { --mark: #57a0ff; }
  .mod { --mark: #2fe0b5; }
  .sound { --mark: var(--accent); }
  .image { --mark: #ff5d8f; }
  svg {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
  }
  .unseen {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
