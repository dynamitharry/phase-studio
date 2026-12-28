<script lang="ts">
  // Steps on a case: in rows, in rings or in a square. Every row has a length and a
  // pace of its own, and what is set here stands in the module it belongs to.
  import { onMount } from "svelte";
  import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-svelte";
  import type { Patch, Values } from "../patch/graph";
  import { midi, pitchName } from "../patch/graph";
  import { tools, type Case, type Part, type Tool } from "./case";
  import { calls, changed, lengthened, paced, paces, rowOf, stepNow, swayed, type Cell, type Row } from "./lanes";
  import { mixed } from "./material";
  import { painted } from "./screens";
  let { k, look, p, time, write, begin, end, quiet = false, next }: {
    k: Part; look: Case; p: Patch; time: () => number;
    write?: (values: Values, node: string) => void;
    begin: () => void;
    end: () => void;
    quiet?: boolean;
    /** The step that is written next, and the module it is in. */
    next?: { node: string; at: number };
  } = $props();
  let tool = $state<Tool>("step"),
    chosen = $state(0),
    view = $state(0),
    here = $state.raw<number[]>([]),
    root: HTMLElement;
  const rows = $derived((k.lanes ?? []).map((l) => rowOf(p, l))),
    lit = $derived(k.colour ?? look.light),
    form = $derived(k.form ?? "rows"),
    cols = $derived(k.cols ?? 16),
    alone = $derived(form === "grid"),
    lane = $derived(rows[Math.min(chosen, rows.length - 1)]),
    seenRows = $derived(alone ? (lane ? [lane] : []) : rows),
    longest = $derived(Math.max(1, ...seenRows.map((r) => r?.long ?? 0))),
    /** How many steps are seen at once. The rest is on the next leaf. */
    span = $derived(form === "ring" ? 64 : alone ? Math.max(cols, 16) : cols),
    leaves = $derived(form === "ring" ? 1 : Math.max(1, Math.ceil(longest / span))),
    from = $derived(Math.min(view, leaves - 1) * span),
    has = $derived((["step", ...(k.tools ?? []).filter((t) => t !== "step" && (t !== "note" || rows.some((r) => r && !r.drums)))] as Tool[]).filter((t, i, a) => a.indexOf(t) === i));
  const noteName = (c: Cell) => pitchName(midi(p.key, 4, c.note)).replace(/-?\d+$/, "");
  /** How much of a step is filled, for the tool that is held. */
  const amount = (c: Cell) => (tool === "chance" ? c.chance : tool === "ratchet" ? c.roll / 8 : tool === "note" ? 0.12 + (0.88 * c.note) / 12 : c.force);
  const reads = (r: Row, i: number) => {
    const c = r.cells[i];
    return !c.on ? "off" : tool === "chance" ? Math.round(c.chance * 100) + "%" : tool === "ratchet" ? c.roll + " times" : tool === "note" ? noteName(c) : "force " + Math.round(c.force * 100) + "%";
  };
  const say = (r: Row, i: number) => `${calls(r)}, step ${i + 1}, ${reads(r, i)}`;

  // --- fingers -------------------------------------------------------------------------
  type Grip = { row: number; i: number; y: number; was: Cell; paint?: boolean; done: Set<string> };
  const grips = new Map<number, Grip>();
  function put(row: number, i: number, more: Partial<Cell>) {
    const r = seenRows[row];
    if (r) write?.(changed(r, i, more), r.n.id);
  }
  /** One press of a step, with the tool that is held. */
  function tap(row: number, i: number) {
    const r = seenRows[row];
    if (!r || i >= r.most) return;
    if (tool === "length") return write?.(lengthened(r, i + 1), r.n.id);
    if (i >= r.long) return;
    if (tool === "step") put(row, i, { on: !r.cells[i].on });
    else if (!r.cells[i].on) put(row, i, { on: true });
  }
  function found(e: PointerEvent) {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-step]");
    return el && root.contains(el) ? { row: Number(el.dataset.lane), i: Number(el.dataset.step) } : undefined;
  }
  function press(e: PointerEvent) {
    if (quiet || e.button || !write) return;
    const q = found(e),
      r = q && seenRows[q.row];
    if (!q || !r) return;
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    if (!alone) chosen = q.row;
    if (!grips.size) begin();
    const was = r.cells[q.i];
    grips.set(e.pointerId, { ...q, y: e.clientY, was, paint: tool === "step" ? !was.on : undefined, done: new Set([q.row + "/" + q.i]) });
    tap(q.row, q.i);
  }
  function slide(e: PointerEvent) {
    const h = grips.get(e.pointerId);
    if (!h) return;
    const r = seenRows[h.row];
    if (!r) return;
    if (tool === "step" || tool === "length") {
      const q = found(e);
      if (!q || q.row !== h.row || h.done.has(q.row + "/" + q.i)) return;
      h.done.add(q.row + "/" + q.i);
      if (tool === "length") (h.done.clear(), tap(q.row, q.i));
      else if (q.i < r.long && r.cells[q.i].on !== h.paint) put(q.row, q.i, { on: h.paint });
      return;
    }
    const by = (h.y - e.clientY) / 90,
      c = h.was;
    if (h.i >= r.long || Math.abs(by) < 0.03) return;
    put(h.row, h.i, tool === "force" ? { force: c.force + by } : tool === "chance" ? { chance: c.chance + by } : tool === "ratchet" ? { roll: c.roll + by * 7 } : { note: c.note + by * 12, on: true });
  }
  function up(e: PointerEvent) {
    if (grips.delete(e.pointerId) && !grips.size) end();
  }
  function typed(e: KeyboardEvent, row: number, i: number) {
    const r = seenRows[row],
      by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (quiet || !write || !r) return;
    if (e.key === "Enter" || e.key === " ") tap(row, i);
    else if (by && r.cells[i].on) {
      const c = r.cells[i];
      put(row, i, tool === "chance" ? { chance: c.chance + by * 0.1 } : tool === "ratchet" ? { roll: c.roll + by } : tool === "note" ? { note: c.note + by } : { force: c.force + by * 0.1 });
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  // Where the rows are now. Each has a pace of its own.
  onMount(() => {
    const stop = painted({ el: root as HTMLCanvasElement, brisk: true, plain: true, paint: () => {
      const t = time(),
        now = seenRows.map((r) => (r ? stepNow(r, t) : -1));
      if (now.join() !== here.join()) here = now;
    } });
    return () => {
      stop();
      if (grips.size) end();
    };
  });
  // --- rings ------------------------------------------------------------------------------
  const wedge = (a: number, b: number, r1: number, r2: number) => {
    const at = (t: number, r: number) => `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`,
      big = b - a > Math.PI ? 1 : 0;
    return `M${at(a, r2)}A${r2} ${r2} 0 ${big} 1 ${at(b, r2)}L${at(b, r1)}A${r1} ${r1} 0 ${big} 0 ${at(a, r1)}Z`;
  };
  const thick = $derived(Math.min(20, 68 / Math.max(1, seenRows.length)));
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={root} class={["sequence", "is-" + k.style]} style:--c={lit} style:--off={mixed(look.shell, "#000000", 0.72)} style:--print={look.print} role="group" aria-label={k.label || "Steps"}>
  {#if has.length > 1 || leaves > 1 || alone}
    <div class="choices">
      {#each has as t}{#if has.length > 1}<button aria-pressed={tool === t} disabled={quiet} onclick={() => (tool = t)}>{tools[t]}</button>{/if}{/each}
      <span class="grow"></span>
      {#if alone && rows.length > 1}
        {#each rows as r, i}<button aria-pressed={chosen === i} disabled={quiet} onclick={() => ((chosen = i), (view = 0))}>{r ? calls(r) : "Gone"}</button>{/each}
      {/if}
      {#if leaves > 1}
        <button aria-label="Steps before" disabled={quiet || from === 0} onclick={() => (view = Math.max(0, Math.min(view, leaves - 1) - 1))}><ChevronLeft /></button>
        <span class="leaf">{from + 1} to {Math.min(longest, from + span)}</span>
        <button aria-label="Steps after" disabled={quiet || from + span >= longest} onclick={() => (view = Math.min(leaves - 1, view + 1))}><ChevronRight /></button>
      {/if}
    </div>
  {/if}
  {#if !rows.length}<p class="none">Choose which steps to show</p>
  {:else if tool === "time"}
    <div class="times">
      {#each seenRows as r, row}
        {#if r && !(r.drums && seenRows.findIndex((o) => o?.n.id === r.n.id) !== row)}
          {const i = $derived(paces.findIndex((v) => v >= r.pace))}
          <div class="time">
            <b>{r.drums ? r.n.name || "Drums" : calls(r)}</b>
            <span>Steps in a bar</span>
            <button aria-label="Fewer steps in a bar" disabled={quiet || !write || r.pace <= paces[0]} onclick={() => write?.(paced(paces[Math.max(0, i - 1)]), r.n.id)}><Minus /></button>
            <output>{+r.pace.toFixed(2)}</output>
            <button aria-label="More steps in a bar" disabled={quiet || !write || r.pace >= paces.at(-1)!} onclick={() => write?.(paced(paces[Math.min(paces.length - 1, paces[i] > r.pace ? i : i + 1)]), r.n.id)}><Plus /></button>
            <span>Swing</span>
            <input type="range" min="0" max="0.6" step="0.02" aria-label={"Swing of " + calls(r)} disabled={quiet || !write} value={r.swing} onpointerdown={begin} onchange={end} oninput={(e) => write?.(swayed(+e.currentTarget.value), r.n.id)} />
          </div>
        {/if}
      {/each}
    </div>
  {:else if form === "ring"}
    <svg viewBox="-100 -100 200 200" onpointerdown={press} onpointermove={slide} onpointerup={up} onpointercancel={up} onlostpointercapture={up}>
      {#each seenRows as r, row}
        {#if r}
          {const shown = $derived(tool === "length" ? r.most : r.long)}
          {const r2 = $derived(97 - row * (thick + 2))}
          {#each { length: shown } as _, i (i)}
            {const c = $derived(r.cells[i])}
            <path class={["step", { on: c.on, now: here[row] === i, beyond: i >= r.long, next: next?.node === r.n.id && next.at === i }]} d={wedge(((i + 0.06) / shown) * Math.PI * 2, ((i + 0.94) / shown) * Math.PI * 2, r2 - thick, r2)} style:--u={c.on ? 0.3 + 0.7 * amount(c) : 0} data-step={i} data-lane={row} role="button" tabindex={quiet ? -1 : 0} aria-pressed={c.on} aria-label={say(r, i)} onkeydown={(e) => typed(e, row, i)} />
          {/each}
        {/if}
      {/each}
      <text y="-3">{lane ? calls(lane) : ""}</text><text class="less" y="10">{lane ? lane.long + " steps" : ""}</text>
    </svg>
  {:else}
    <div class="rows" onpointerdown={press} onpointermove={slide} onpointerup={up} onpointercancel={up} onlostpointercapture={up}>
      {#each seenRows as r, row}
        <div class="rowof">
          {#if !alone && (rows.length > 1 || k.at !== "none")}<span class="name">{r ? calls(r) : "Gone"}</span>{/if}
          <div class="cells" style:grid-template-columns={`repeat(${cols}, minmax(0, 1fr))`}>
            {#if !r}<p class="none">These steps are gone</p>
            {:else}
              {#each { length: Math.min(span, r.most - from) } as _, j (from + j)}
                {const i = $derived(from + j)}
                {const c = $derived(r.cells[i])}
                <span class={["step", { on: c.on, now: here[row] === i, beat: i % 4 === 0, beyond: i >= r.long, next: next?.node === r.n.id && next.at === i }]} style:--u={c.on ? amount(c) : 0} data-step={i} data-lane={row} role="button" tabindex={quiet ? -1 : 0} aria-pressed={c.on} aria-disabled={!write} aria-label={say(r, i)} onkeydown={(e) => typed(e, row, i)}>
                  {#if c.on && c.roll > 1}<small>{c.roll}</small>{:else if c.on && tool === "note" && !r.drums}<small>{noteName(c)}</small>{:else if c.on && c.chance < 1}<small>?</small>{/if}
                </span>
              {/each}
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .sequence {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
    height: 100%;
    color: var(--print);
    font: 650 11px var(--mono);
  }
  .choices {
    display: flex;
    flex: none;
    align-items: center;
    gap: 3px;
    height: 26px;
    overflow: hidden;
  }
  .choices button,
  .time button {
    flex: none;
    /* The buttons of a panel are square, and these carry words. */
    width: auto;
    height: 26px;
    padding: 0 7px;
    border-radius: 5px;
    font: inherit;
    color: var(--print);
  }
  /* A finger needs more room than the word does. There is some above it. */
  .choices button {
    position: relative;
  }
  .choices button::after {
    content: "";
    position: absolute;
    inset: -14px -3px -3px;
  }
  .choices button[aria-pressed="true"] {
    color: var(--c);
    background: var(--off);
  }
  .choices button:hover:hover:not(:disabled),
  .time button:hover:hover:not(:disabled) {
    background: color-mix(in srgb, var(--print) 22%, transparent);
  }
  .choices button[aria-pressed="true"]:hover:hover {
    background: var(--off);
  }
  .grow {
    flex: 1;
  }
  .leaf {
    white-space: nowrap;
  }
  .rows {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 5px;
    min-height: 0;
    touch-action: none;
  }
  .rowof {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 8px;
    min-height: 0;
  }
  .name {
    display: flex;
    flex: none;
    align-items: center;
    width: 46px;
    overflow: hidden;
    white-space: nowrap;
  }
  .cells {
    display: grid;
    flex: 1;
    grid-auto-rows: minmax(0, 1fr);
    gap: 4px;
    min-width: 0;
  }
  span.step {
    position: relative;
    display: block;
    min-width: 0;
    overflow: hidden;
    border-radius: 6px;
    background: var(--off);
    box-shadow: inset 0 1px 0 #ffffff24, 0 2px 0 #00000055;
    cursor: pointer;
  }
  span.step.beat {
    background: color-mix(in srgb, var(--off) 84%, white);
  }
  span.step::before {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: calc(var(--u) * 100%);
    background: var(--c);
  }
  span.step.on {
    background: color-mix(in srgb, var(--c) 34%, var(--off));
  }
  .is-lamp span.step {
    border-radius: 50%;
    aspect-ratio: 1;
    max-height: 100%;
    max-width: 100%;
    margin: auto;
    width: 100%;
  }
  .is-lamp span.step.on {
    box-shadow: 0 0 9px var(--c);
  }
  .is-flat span.step {
    border-radius: 0;
    box-shadow: none;
  }
  span.step.now {
    outline: 2px solid color-mix(in srgb, var(--c) 35%, white);
    outline-offset: -2px;
  }
  span.step.now.on::before {
    background: color-mix(in srgb, var(--c) 30%, white);
  }
  .step.beyond {
    opacity: 0.25;
  }
  span.step.next {
    outline: 2px dashed var(--print);
    outline-offset: 1px;
  }
  .step:focus-visible {
    outline: 2px solid var(--print);
    outline-offset: 1px;
  }
  .step small {
    position: absolute;
    inset: 2px 0 auto;
    text-align: center;
    font: 700 10px/1.1 var(--mono);
    color: #fff;
    text-shadow: 0 0 2px #000, 0 0 2px #000;
  }
  svg {
    display: block;
    flex: 1;
    width: 100%;
    height: 100%;
    min-height: 0;
    touch-action: none;
  }
  path.step {
    fill: color-mix(in srgb, var(--c) calc(var(--u) * 100%), var(--off));
    stroke: #0004;
    stroke-width: 0.6;
    cursor: pointer;
  }
  path.step.now {
    stroke: color-mix(in srgb, var(--c) 30%, white);
    stroke-width: 2;
  }
  path.step.next {
    stroke: var(--print);
    stroke-width: 2;
  }
  text {
    fill: var(--print);
    font: 750 11px var(--display);
    text-anchor: middle;
    pointer-events: none;
  }
  text.less {
    font: 600 7px var(--mono);
  }
  .times {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-height: 0;
    overflow: auto;
  }
  .time {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
  }
  .time b {
    min-width: 60px;
  }
  .time output {
    min-width: 22px;
    text-align: center;
  }
  .time input {
    flex: 1;
    min-width: 60px;
    max-width: 170px;
    accent-color: var(--c);
  }
  .none {
    display: grid;
    place-content: center;
    width: 100%;
    height: 100%;
    grid-column: 1 / -1;
    border: 1px dashed currentColor;
  }
</style>
