<script lang="ts">
  // Every value of one module: what Mutate may touch, and how it moves from
  // section to section.
  import { find, inputs, place, title, turnable, type Node, type Patch, type Turn } from "./graph";
  import { moduleOf, shown, type Param } from "./modules";
  import Readout from "./Readout.svelte";
  import { Lock, LockOpen, Plus, X } from "lucide-svelte";
  let {
    graph,
    node,
    here,
    looks,
    begin,
    end,
    set,
    change,
    reset,
    grow,
    close,
    cancel = end,
    ask,
    only,
  }: {
    graph: Patch;
    node: Node;
    /** The section playing now, or -1. */
    here: number;
    /** The pictures there are to choose from. */
    looks: string[];
    begin: () => void;
    end: () => void;
    set: (change: Partial<Node>) => void;
    /** Another value, from here as well as from the module. */
    change: (key: string, v: any) => void;
    reset: (key: string) => void;
    /** Add a section to the song. */
    grow: () => void;
    close: () => void;
    cancel?: () => void;
    /** Somebody wants to know what moves a value. */
    ask?: (key: string) => void;
    /** Just this value, inside something else. */
    only?: string;
  } = $props();
  const m = $derived(moduleOf(node));
  const drawn = $derived(!!m.mutate && Object.keys(m.defaults).some((k) => k !== "scene" && k !== "sound" && k !== "ink" && k !== "paper" && k !== "lab" && k !== "world" && !m.params.some((a) => a.key === k)));
  const pinned = (key: string) => !!node.pins?.includes(key);
  const pin = (key: string) => {
    begin();
    const pins = pinned(key) ? node.pins!.filter((k) => k !== key) : [...(node.pins ?? []), key];
    set({ pins: pins.length ? pins : undefined });
    end();
  };
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const at = (a: Param): Turn[] => graph.sections.map((_, i) => node.turns?.[a.key]?.[i] ?? [0, 0]);
  const base = (a: Param) => place(a, node.values[a.key]);
  /** Both ends of a section, 0 to 1. */
  const ends = (a: Param, i: number) => at(a)[i].map((off) => clamp(base(a) + off));
  function put(a: Param, i: number, to: number[]) {
    const list = at(a);
    list[i] = to.map((u) => +(clamp(u) - base(a)).toFixed(4)) as Turn;
    const { [a.key]: _, ...rest } = node.turns ?? {};
    const turns = list.some((t) => t.some((v) => Math.abs(v) > 0.0005)) ? { ...rest, [a.key]: list } : rest;
    set({ turns: Object.keys(turns).length ? turns : undefined });
  }
  const HIGH = 44;
  let last = { key: "", time: 0 };
  function grab(e: PointerEvent, a: Param, i: number) {
    if (e.button) return;
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement,
      box = el.getBoundingClientRect(),
      u = (e.clientX - box.left) / box.width,
      from = ends(a, i),
      y = e.clientY,
      id = e.pointerId,
      key = a.key + i;
    // The outer thirds hold one end each. The middle holds the whole line.
    const side = u < 0.33 ? 0 : u > 0.67 ? 1 : -1;
    let went = false;
    el.setPointerCapture(id);
    begin();
    const go = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      const d = (y - m.clientY) / HIGH;
      if (!went && Math.abs(d) * HIGH < 3) return;
      went = true;
      const next = from.map((v, k) => (side < 0 || side === k ? clamp(v + d) : v));
      // Ends find each other, so that a journey can go on without a jump.
      const before = i ? ends(a, i - 1)[1] : undefined,
        after = i < graph.sections.length - 1 ? ends(a, i + 1)[0] : undefined;
      if (side !== 1 && before !== undefined && Math.abs(next[0] - before) < 0.05) next[0] = before;
      if (side !== 0 && after !== undefined && Math.abs(next[1] - after) < 0.05) next[1] = after;
      put(a, i, next);
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", stop);
      el.removeEventListener("pointercancel", stop);
      window.removeEventListener("phase-pinch", broken);
      if (m.type === "pointercancel") return cancel();
      const now = performance.now();
      if (!went && last.key === key && now - last.time < 380) put(a, i, [base(a), base(a)]);
      last = { key, time: now };
      end();
    };
    const broken = () => stop({ type: "pointercancel", pointerId: id } as PointerEvent);
    window.addEventListener("phase-pinch", broken);
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  }
  function keys(e: KeyboardEvent, a: Param, i: number) {
    const by = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
    if (!by && e.key !== "Backspace" && e.key !== "Delete") return;
    e.preventDefault();
    e.stopPropagation();
    begin();
    const [s, t] = ends(a, i);
    put(a, i, by ? [e.shiftKey ? s : s + by, t + by] : [base(a), base(a)]);
    end();
  }
  const read = (a: Param, u: number) => shown(a, a.log ? a.min! * (a.max! / a.min!) ** u : a.min! + u * (a.max! - a.min!));
  function look(i: number, name: string) {
    begin();
    const list = graph.sections.map((_, k) => (k === i ? name : (node.looks?.[k] ?? "")));
    set({ looks: list.some(Boolean) ? list : undefined });
    end();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class={["values-sheet", { only }]} role="group" aria-label={"Values of " + title(node)} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
  {#if !only}<header><strong>{title(node)}</strong><button title="Done" onclick={close}><X /></button></header>{/if}
  <div class="scroll">
    {#if graph.sections.length > 1}
      <div class="line plan">
        <span></span>
        <div class="strip names">
          {#each graph.sections as s, i}<small class={{ here: i === here }} style:flex-grow={s.length}>{s.name}</small>{/each}
        </div>
      </div>
    {:else if !only}<p class="about">{m.blurb}.</p>{/if}
    {#if node.type === "screen" && graph.sections.length > 1 && !only}
      <div class="line">
        <span class="label">picture</span>
        <div class="strip names">
          {#each graph.sections as s, i}
            <select aria-label={"Picture in " + s.name} style:flex-grow={s.length} value={node.looks?.[i] ?? ""} onchange={(e) => look(i, e.currentTarget.value)}>
              <option value="">same</option>
              {#each looks as name}<option>{name}</option>{/each}
            </select>
          {/each}
        </div>
      </div>
    {/if}
    {#each m.params.filter((a) => !only || a.key === only) as a (a.key)}
      {const mover = $derived(inputs(graph, node.id, a.key).find((c) => !c.how && !c.off))}
      {const cabled = $derived(!!mover && !only)}
      <div class="line">
        <span class="label">
          {#if m.mutate}
            <button aria-pressed={pinned(a.key)} aria-label={"Keep " + a.label + " when mutating"} title={pinned(a.key) ? "Mutate leaves this alone" : "Keep this when mutating"} onclick={() => pin(a.key)}>
              {#if pinned(a.key)}<Lock />{:else}<LockOpen />{/if}
            </button>
          {/if}
          <span>{a.full ?? a.label}{#if graph.sections.length > 1 && turnable(a) && !cabled}<b>{shown(a, node.values[a.key])}</b>{/if}</span>
        </span>
        {#if cabled}{#if ask}<button class="why" title={"See what moves " + (a.full ?? a.label)} onclick={() => ask(a.key)}>moved by {title(find(graph, mover!.from)!)}</button>{:else}<small class="why">moved by {title(find(graph, mover!.from)!)}</small>{/if}
        {:else if turnable(a) && graph.sections.length > 1}
          <div class="strip" style:height={HIGH + "px"}>
            {#each graph.sections as s, i}
              {const [from, to] = $derived(ends(a, i))}
              <div
                class={["part", { here: i === here, moved: at(a)[i].some((v) => v !== 0) }]}
                role="slider"
                tabindex="0"
                aria-label={a.label + " in " + s.name}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={Math.round(to * 100)}
                aria-valuetext={from === to ? read(a, from) : read(a, from) + " to " + read(a, to)}
                title={s.name + " · " + (from === to ? read(a, from) : read(a, from) + " → " + read(a, to))}
                style:flex-grow={s.length}
                onpointerdown={(e) => grab(e, a, i)}
                onkeydown={(e) => keys(e, a, i)}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <polygon points={`0,100 0,${97 - from * 92} 100,${97 - to * 92} 100,100`} />
                  <line x1="0" y1={97 - from * 92} x2="100" y2={97 - to * 92} />
                </svg>
              </div>
            {/each}
          </div>
        {:else}<div class="strip"><Readout bare param={a} value={node.values[a.key]} moved={false} {begin} {end} {cancel} change={(v) => change(a.key, v)} reset={() => reset(a.key)} /></div>{/if}
      </div>
    {/each}
    {#if drawn && !only}
      <div class="line">
        <span class="label">
          <button aria-pressed={pinned("*")} aria-label="Keep the drawing when mutating" title={pinned("*") ? "Mutate leaves this alone" : "Keep this when mutating"} onclick={() => pin("*")}>
            {#if pinned("*")}<Lock />{:else}<LockOpen />{/if}
          </button>
          <span>drawing</span>
        </span>
        <small class="why">what is drawn on the module</small>
      </div>
    {/if}
    {#if graph.sections.length > 1 && m.params.some(turnable)}
      <p>Drag the middle to move a section, or one end to let it rise or fall. Double-click to put it back.</p>
    {:else if m.params.some(turnable) && !only}
      <p>With more than one section, each value can go its own way through the song. <button class="grow" onclick={grow}><Plus />Add a section</button></p>
    {/if}
  </div>
</div>

<style>
  .values-sheet {
    width: 100%;
    background: var(--panel);
    border: 2px solid var(--ink);
    font: 12px var(--ui);
    cursor: default;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: auto;
    padding: 6px 6px 6px 12px;
    border-bottom: 1px solid var(--line);
  }
  header strong {
    font: 750 15px var(--display);
  }
  .scroll {
    max-height: 330px;
    overflow: auto;
    padding: 6px 12px 10px;
    touch-action: pan-y;
  }
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    margin-bottom: 4px;
  }
  .plan {
    min-height: 18px;
  }
  .line > span {
    width: 104px;
    flex-shrink: 0;
  }
  .label {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--sub);
  }
  .label button {
    padding: 5px;
    margin-left: -5px;
  }
  .label button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  .label :global(svg) {
    width: 12px;
    height: 12px;
  }
  b {
    display: block;
    font: 12px var(--mono);
    color: var(--ink);
  }
  .strip {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 2px;
  }
  .names small,
  .names select {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .names small {
    padding-left: 4px;
    border-left: 1px solid var(--edge);
    color: var(--sub);
  }
  .names small.here {
    color: var(--ink);
    border-color: var(--ink);
  }
  .names select {
    padding: 6px 4px;
    font: 11px var(--ui);
    background: var(--lift);
  }
  .part {
    flex: 1 1 0;
    min-width: 0;
    background: color-mix(in srgb, var(--line) 55%, transparent);
    cursor: ns-resize;
    touch-action: none;
    outline: none;
  }
  .part:hover,
  .part:focus-visible {
    background: var(--line);
  }
  .part:focus-visible {
    box-shadow: 0 0 0 1px var(--ink);
  }
  .part svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  polygon {
    fill: var(--hue);
    opacity: 0.18;
  }
  line {
    stroke: var(--hue);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
    opacity: 0.6;
  }
  .moved polygon {
    opacity: 0.4;
  }
  .moved line {
    opacity: 1;
  }
  .here line {
    stroke: var(--ink);
    opacity: 1;
  }
  .why,
  p {
    color: var(--sub);
    line-height: 1.5;
  }
  p {
    margin: 6px 0;
  }
  .grow {
    display: inline-flex;
    margin-top: 6px;
    border: 1px solid var(--edge);
    font: 12px var(--ui);
    color: var(--ink);
  }
  @media (pointer: coarse) {
    .label button {
      padding: 11px 9px;
    }
    header button,
    .grow {
      padding: 12px;
    }
  }
  .only {
    border: 0;
    background: none;
  }
  .only .scroll {
    padding: 0;
    max-height: none;
    overflow: visible;
  }
  .only .label {
    display: none;
  }
  .only .line > span:empty {
    display: none;
  }
  button.why {
    justify-content: start;
    color: #2fe0b5;
    font: 12px var(--ui);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
