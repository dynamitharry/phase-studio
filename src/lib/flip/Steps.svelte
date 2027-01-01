<script lang="ts">
  // The order of the pieces: choose a piece and how it is played, and put it where it should be.
  import { onMount } from "svelte";
  import { PIECES, REST, pieceHue, turns, type Order } from "./flips";
  let { order, turn, length, at, change, begin = () => {}, end = () => {}, piece = $bindable(0), how = $bindable(0), press, pads = true }: {
    order: number[];
    turn: number[];
    length: number;
    /** Which step is heard now, or -1. */
    at: () => number;
    change: (d: Order) => void;
    /** Around one stroke, so that it is undone as one thing. */
    begin?: () => void;
    end?: () => void;
    /** What is put where a step is pressed. */
    piece?: number;
    how?: number;
    /** A pad was pressed. */
    press?: (i: number) => void;
    pads?: boolean;
  } = $props();
  let here = $state(-1),
    painting = false;
  onMount(() => {
    let frame = requestAnimationFrame(function look() {
      here = at();
      frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  });
  function put(i: number, rest = false) {
    if (i < 0 || i >= length) return;
    const o = [...order],
      t = [...turn];
    (o[i] = rest ? REST : piece), (t[i] = rest || piece < 0 ? 0 : how);
    if (o[i] !== order[i] || t[i] !== turn[i]) change({ order: o, turn: t });
  }
  /** Whether this stroke puts something, or takes it away: a press on what is already there makes it a rest. */
  let away = false;
  function down(e: PointerEvent, i: number) {
    if (e.button) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    painting = true;
    away = piece >= 0 && order[i] === piece && turn[i] === how;
    begin();
    put(i, away);
  }
  function over(e: PointerEvent) {
    if (!painting) return;
    const to = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-step]");
    if (to) put(+to.dataset.step!, away);
  }
  function up() {
    if (!painting) return;
    painting = false;
    end();
  }
  const named = (i: number) => `Step ${i + 1}: ${order[i] < 0 ? "rest" : `piece ${order[i] + 1}${turn[i] ? ", " + turns[turn[i]] : ""}`}`;
</script>

<svelte:window onpointermove={over} onpointerup={up} onpointercancel={up} />
{#if pads}
  <div class="pads" role="group" aria-label="Pieces">
    {#each Array(PIECES) as _, i}<button style:--hue={pieceHue(i)} aria-pressed={piece === i} aria-label={`Piece ${i + 1}`} onpointerdown={() => press?.(i)} onclick={() => (piece = i)}>{i + 1}</button>{/each}
  </div>
{/if}
<div class="how" role="group" aria-label="How it is played">
  {#each turns as name, i}<button aria-pressed={piece >= 0 && how === i} onclick={() => ((how = i), piece < 0 && (piece = 0))}>{name}</button>{/each}
  <button aria-pressed={piece < 0} onclick={() => (piece = piece < 0 ? 0 : REST)}>rest</button>
</div>
<div class="steps" role="group" aria-label="Order of the pieces">
  {#each Array(length) as _, i}
    <button
      data-step={i}
      class={{ here: i === here, rest: order[i] < 0, beat: i % 4 === 0 }}
      style:--hue={order[i] < 0 ? "var(--line)" : pieceHue(order[i])}
      aria-label={named(i)}
      onpointerdown={(e) => down(e, i)}
      onclick={(e) => e.detail === 0 && (begin(), put(i, piece >= 0 && order[i] === piece && turn[i] === how), end())}
    >{order[i] < 0 ? "" : order[i] + 1}{#if turn[i] && order[i] >= 0}<i>{["", "←", "×2", "×4"][turn[i]]}</i>{/if}</button>
  {/each}
</div>

<style>
  div {
    display: grid;
    gap: 4px;
  }
  .pads {
    grid-template-columns: repeat(8, minmax(0, 1fr));
  }
  .pads button {
    min-height: 40px;
    border-bottom: 3px solid var(--hue);
    background: color-mix(in srgb, var(--hue) 14%, var(--bg));
    color: var(--ink);
  }
  .pads [aria-pressed="true"] {
    background: var(--hue);
    color: #000;
  }
  .how {
    display: flex;
    flex-wrap: wrap;
    margin: 8px 0;
  }
  .how button {
    min-height: 36px;
    padding: 0 12px;
    border: 1px solid var(--edge);
    font-size: 13px;
  }
  .how [aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--accent);
  }
  .steps {
    grid-template-columns: repeat(16, minmax(0, 1fr));
    touch-action: none;
  }
  .steps button {
    position: relative;
    min-width: 0;
    min-height: 40px;
    padding: 0;
    font-size: 13px;
    font-weight: 700;
    color: #000;
    background: var(--hue);
    opacity: 0.72;
  }
  .steps button.beat {
    opacity: 0.88;
  }
  .steps .rest {
    opacity: 0.55;
  }
  .steps button.here {
    opacity: 1;
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  i {
    position: absolute;
    right: 2px;
    bottom: 1px;
    font: 700 9px/1 var(--mono);
  }
  @media (max-width: 700px) {
    .steps {
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 3px;
    }
    .steps button {
      min-height: 34px;
    }
  }
</style>
