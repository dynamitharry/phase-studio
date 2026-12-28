<script lang="ts">
  // The shelf beside the patch. Press a portable, or drag it in, and it is there.
  import { KeyboardMusic, Plus, X } from "lucide-svelte";
  import Mini from "./Mini.svelte";
  import { drafts, type Draft } from "./drafts";
  import { groupOf, type Portable } from "./portable";
  import { factory, shelf } from "./shelf";
  let {
    add, over, drop, attempt, close, create, resume, chosen = "",
  }: {
    /** Put it where there is room. */
    add: (it: Portable) => void;
    /** A finger holds one over this place on the screen. Says whether it can be let go there. */
    over: (e: PointerEvent | undefined) => boolean;
    drop: (it: Portable, e: PointerEvent) => void;
    /** Open it large, with its keys, before it is in the patch. */
    attempt: (it: Portable) => void;
    close: () => void;
    /** Make a new one: from a template, from the patch or from nothing. */
    create: () => void;
    /** Go on with one that was not finished. */
    resume: (d: Draft) => void;
    /** What is chosen in the patch and could be put in a case, by name. */
    chosen?: string;
  } = $props();
  const kept = shelf().map((it) => ({ it, blurb: "From your shelf" })),
    ready = factory.map((f) => ({ it: f.make(), blurb: f.blurb }));
  const waiting = drafts();
  let held: { it: Portable; id: number; x: number; y: number } | undefined,
    ghost = $state.raw<{ it: Portable; x: number; y: number; fits: boolean }>(),
    dragged = false;
  function grab(e: PointerEvent, it: Portable) {
    if (e.button) return;
    dragged = false;
    held = { it, id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    if (!ghost && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    dragged = true;
    ghost = { it: held.it, x: e.clientX, y: e.clientY, fits: over(e) };
  }
  function letGo(e: PointerEvent, take = true) {
    if (held?.id !== e.pointerId) return;
    const it = held.it,
      here = take && ghost?.fits;
    held = ghost = undefined;
    over(undefined);
    if (here) drop(it, e);
  }
</script>

{#snippet row({ it, blurb }: { it: Portable; blurb: string })}
  <li>
    <button class="one" title="Press to add it, or drag it to where you want it" aria-label={`Add ${it.name}`} onpointerdown={(e) => grab(e, it)} onpointermove={move} onpointerup={(e) => letGo(e)} onpointercancel={(e) => letGo(e, false)} onclick={() => (dragged ? (dragged = false) : add(it))}>
      <Mini look={groupOf(it.patch).look} />
      <span class="words"><b>{it.name}</b><small>{blurb}</small></span>
      <span class="plus"><Plus /></span>
    </button>
    <button class="try" title={`Try ${it.name} on its keys first`} aria-label={`Try ${it.name}`} onclick={() => attempt(it)}><KeyboardMusic />Try</button>
  </li>
{/snippet}

<svelte:window onkeydown={(e) => e.key === "Escape" && ghost && (e.preventDefault(), (held = ghost = undefined), over(undefined))} />
<aside aria-label="Portables to add">
  <header><strong>Portables</strong><button title="Close" aria-label="Close the shelf" onclick={close}><X /></button></header>
  <button class="make" onclick={create}><Plus />Create Portable</button>
  <p>{chosen ? `Begins with ${chosen}, which is chosen in the patch.` : "From a template, from the patch or from nothing."} Press one below to add it, or drag it into the patch.</p>
  <div class="rows">
    {#if waiting.length}<h3>Drafts</h3><ul>{#each waiting as d (d.it.id)}<li><button class="one" onclick={() => resume(d)}><Mini look={groupOf(d.it.patch).look} /><span class="words"><b>{d.it.name}</b><small>Not saved yet. Go on with it</small></span></button></li>{/each}</ul>{/if}
    {#if kept.length}<h3>Your shelf</h3><ul>{#each kept as k (k.it.id)}{@render row(k)}{/each}</ul>{/if}
    {#if kept.length || waiting.length}<h3>From Phase</h3>{/if}
    <ul>{#each ready as k (k.it.id)}{@render row(k)}{/each}</ul>
  </div>
</aside>
{#if ghost}<div class={["ghost", { fits: ghost.fits }]} style:left={ghost.x + "px"} style:top={ghost.y + "px"}><Mini look={groupOf(ghost.it.patch).look} /></div>{/if}

<style>
  aside {
    flex: none;
    display: flex;
    flex-direction: column;
    width: 286px;
    border-right: 1px solid var(--line);
    background: var(--panel);
    font: 12px var(--ui);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: auto;
    padding: 9px 6px 0 14px;
    border: 0;
  }
  header strong {
    font: 750 17px/1.1 var(--display);
  }
  header button {
    padding: 8px;
  }
  p {
    padding: 2px 14px 10px;
    line-height: 1.45;
    color: var(--soft);
  }
  .rows {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0 8px 12px;
  }
  h3 {
    margin: 10px 6px 5px;
    font: 750 13px/1.1 var(--display);
    color: var(--ink);
  }
  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    border: 1px solid var(--line);
  }
  .one {
    display: flex;
    align-items: center;
    justify-content: start;
    gap: 11px;
    flex: 1;
    min-width: 0;
    padding: 9px 8px;
    text-align: left;
    white-space: normal;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    /* Up and down is the list, and to the side is a drag. */
    touch-action: pan-y;
  }
  .words {
    flex: 1;
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .words b {
    font: 700 14px/1.15 var(--display);
    color: var(--ink);
  }
  .words small {
    font: 11px/1.35 var(--ui);
    color: var(--sub);
  }
  .plus {
    display: grid;
    place-items: center;
    flex: none;
    width: 26px;
    height: 26px;
    border: 1px solid var(--edge);
    color: var(--ink);
  }
  .one:hover .plus,
  .one:focus-visible .plus {
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }
  .try {
    flex: none;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    width: 46px;
    padding: 6px 0;
    border-left: 1px solid var(--line);
    font: 11px var(--ui);
    color: var(--sub);
  }
  .make,
  .make:hover:hover {
    flex: none;
    min-height: 46px;
    margin: 10px 14px 6px;
    font: 650 14px var(--ui);
    color: var(--bg);
    background: var(--accent);
  }
  .ghost {
    --mini: 118px;
    position: fixed;
    z-index: 90;
    width: 118px;
    translate: -50% -50%;
    pointer-events: none;
    opacity: 0.55;
  }
  .ghost.fits {
    opacity: 1;
    filter: drop-shadow(0 10px 14px #000a);
  }
  @media (max-width: 700px) {
    aside {
      position: absolute;
      inset: 0 auto 0 0;
      z-index: 22;
    }
  }
  @media (pointer: coarse) {
    .try,
    header button {
      padding-block: 11px;
    }
  }
</style>
