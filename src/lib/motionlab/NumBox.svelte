<script lang="ts">
  // One number: written down, or read from something while the machine runs. The same box
  // is used for every number in the lab, so whatever can be set can also be moved.
  import { Activity, ArrowLeftRight, ChevronDown, Plus, SlidersVertical, X } from "lucide-svelte";
  import { called, isLive, type Live, type Machine, type Num, type Op, type When } from "./machine";
  import { burst } from "./burst";
  import { nameOf, readsOf, saysNum, sources, spanOf } from "./words";
  import NumBox from "./NumBox.svelte";

  let { m, label, value, set, begin, end, min = 0, max = 1, step = 0.01, unit = "", log = false, says = "", when, each, now, dial, or, deep = 0, still = false }: {
    m: Machine;
    label: string;
    value: Num;
    set: (v: Num) => void;
    begin: () => void;
    end: () => void;
    min?: number; max?: number; step?: number; unit?: string; log?: boolean; says?: string;
    /** In a rule: what it waits for. The number is then read at that moment, and not all the time. */
    when?: When;
    each?: string;
    /** What it is just now. */
    now?: number;
    /** Make it a knob of the machine. */
    dial?: () => void;
    /** What it is before anybody has changed it. */
    or?: number;
    deep?: number;
    /** Only a number that is written down. */
    still?: boolean;
  } = $props();

  let open = $state(false);
  const id = $props.id();
  const live = $derived(isLive(value) ? value : undefined);
  const show = (v: number) => String(+v.toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : step < 0.01 ? 3 : 2));
  // A slider over a wide span moves in small steps near the middle and in long ones far from it.
  const wide = $derived(!log && max - min > 60 && step < 1 ? 3 : !log && max - min >= 400 ? 3 : 1);
  const toSlide = (v: number) => {
    if (log) { const a = Math.max(min, step), u = Math.log(Math.max(a, v) / a) / Math.log(max / a); return v < a ? 0 : u; }
    if (wide === 1) return (v - min) / (max - min || 1);
    if (min < 0) { const u = Math.sign(v) * Math.abs(v / (v < 0 ? min : max)) ** (1 / wide); return (u + 1) / 2; }
    return ((v - min) / (max - min)) ** (1 / wide);
  };
  const fromSlide = (u: number) => {
    let v: number;
    if (log) { const a = Math.max(min, step); v = u <= 0 ? min : a * (max / a) ** u; }
    else if (wide === 1) v = min + (max - min) * u;
    else if (min < 0) { const s = u * 2 - 1; v = s < 0 ? -(Math.abs(s) ** wide) * -min : s ** wide * max; }
    else v = min + (max - min) * u ** wide;
    return neat(v);
  };
  const neat = (v: number) => +Math.max(min, Math.min(max, Math.round(v / step) * step)).toFixed(5);
  const once = (v: Num) => (begin(), set(v), end());
  /** With the arrow keys: many taps are one step to undo. */
  const nudge = (by: number) => burst(id, begin, () => set(neat((value as number) + by * step)), end);
  const change = (more: Partial<Live>) => once({ ...live!, ...more });
  const who = $derived(sources(m, when, each));
  function follow() {
    const first = who.find(([k]) => k) ?? ["", ""], of = first[0], reads = readsOf(m, of, when, each), what = of ? (reads[0] ?? "value") : "chance",
      l: Live = { read: what, ...(of ? { of } : {}) }, small = max - min <= 60 ? [min, max] : [Math.max(min, -10), Math.min(max, 10)];
    once({ ...l, range: spanOf(m, l), into: small as [number, number] });
    open = true;
  }
  function from(of: string) {
    const list = of ? readsOf(m, of, when, each) : ["chance", "bar"], what = list.includes(live!.read) ? live!.read : (list[0] ?? "value"), l: Live = { ...live!, read: what };
    if (of) l.of = of; else delete l.of;
    if (what !== "distance") delete l.to;
    once({ ...l, ...(live!.range ? { range: spanOf(m, l) } : {}) });
  }
  function reading(what: string) {
    const l: Live = { ...live!, read: what };
    if (what === "distance") l.to = l.to ?? m.parts.find((k) => k.id !== l.of && k.kind !== "note" && !["clock", "memory", "signal"].includes(k.kind))?.id;
    else delete l.to;
    once({ ...l, ...(live!.range ? { range: spanOf(m, l) } : {}) });
  }
  /** What somebody wrote, with a comma or a point. */
  const typed = (s: string) => parseFloat(s.replace(",", ".").replace("−", "-"));
  const pair = (key: "range" | "into", i: 0 | 1, v: number) => { if (!Number.isFinite(v)) return; const p = [...live![key]!] as [number, number]; p[i] = v; change({ [key]: p }); };
  const curve = $derived.by(() => {
    const k = (live?.curve ?? 0) * 6, up = !live?.into || live.into[1] >= live.into[0];
    return Array.from({ length: 13 }, (_, i) => { const u = i / 12, y = k ? (1 - Math.exp(-k * u)) / (1 - Math.exp(-k)) : u; return `${2 + u * 40},${26 - (up ? y : 1 - y) * 24}`; }).join(" ");
  });
  const op = (i: number, more: Partial<Op>) => change({ then: live!.then!.map((k, n) => (n === i ? { ...k, ...more } : k)) });
</script>

<div class={["num", { live: !!live, deep: deep > 0 }]}>
  <div class="row main">
    <label for={id} title={says}>{label}</label>
    {#if live}
      <button class="chip" id={id} aria-expanded={open} title={when ? "Read at the moment the rule fires" : "Followed all the time"} onclick={() => (open = !open)}><Activity /><span>{saysNum(m, live, when, each)}</span>{#if now !== undefined}<b>{show(now)}</b>{/if}<ChevronDown /></button>
      <button class="small" aria-label={`${label}: a number that stays the same`} title="A number that stays the same" onclick={() => once(neat(now ?? live!.into?.[0] ?? min))}><X /></button>
    {:else}
      <input id={id} class="slide" type="range" min="0" max="1" step="0.001" value={toSlide(value as number)} style:--v={toSlide(value as number) * 100 + "%"} aria-valuetext={`${show(value as number)} ${unit}`} title={or === undefined ? says : `${says ? says + ". " : ""}Double-click for ${show(or)}`} ondblclick={() => or !== undefined && once(or)} onpointerdown={begin} onpointerup={end} onpointercancel={end} onkeydown={(e) => {
        const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
        if (by) (e.preventDefault(), nudge(by * (e.shiftKey ? 10 : 1)));
      }} oninput={(e) => set(fromSlide(+e.currentTarget.value))} />
      <input class="typed" inputmode="decimal" aria-label={`${label} as a number`} value={show(value as number)} onfocus={(e) => e.currentTarget.select()} onkeydown={(e) => { const by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (by) (e.preventDefault(), nudge(by * (e.shiftKey ? 10 : 1))); }} onchange={(e) => { const v = typed(e.currentTarget.value); if (Number.isFinite(v)) once(+Math.max(min, Math.min(max, v)).toFixed(5)); e.currentTarget.value = show(value as number); }} />
      {#if unit}<small>{unit}</small>{/if}
      {#if !still}<button class="small" aria-label={`Let ${label} follow something`} title="Let it follow something" onclick={follow}><Activity /></button>{/if}
      {#if dial}<button class="small" aria-label={`Make ${label} a knob`} title="Make it a knob of the machine" onclick={dial}><SlidersVertical /></button>{/if}
    {/if}
  </div>
  {#if live && open}
    <div class="inside">
      <div class="row"><span>follows</span>
        <select aria-label="What it follows" value={live.of ?? ""} onchange={(e) => from(e.currentTarget.value)}>
          {#if live.of && !who.some(([k]) => k === live.of)}<option value={live.of}>{called(m, live.of)}</option>{/if}
          {#each who as [k, name] (k)}<option value={k}>{name}</option>{/each}
        </select>
      </div>
      <div class="row"><span>its</span>
        <select aria-label="Which value of it" value={live.read} onchange={(e) => reading(e.currentTarget.value)}>
          {#each live.of ? readsOf(m, live.of, when, each) : ["chance", "bar"] as k (k)}<option value={k}>{nameOf(k)}</option>{/each}
        </select>
      </div>
      {#if live.read === "distance"}
        <div class="row"><span>to</span>
          <select aria-label="Distance to what" value={live.to ?? "other"} onchange={(e) => change({ to: e.currentTarget.value })}>
            {#if when}<option value="other">what it met</option>{/if}
            {#each m.parts.filter((k) => !["note", "clock", "memory", "signal"].includes(k.kind)) as k (k.id)}<option value={k.id}>{called(m, k.id)}</option>{/each}
          </select>
        </div>
      {/if}
      {#if live.range && live.into}
        <div class="map">
          <span>from</span><input inputmode="decimal" aria-label="Lowest that is read" value={show(live.range[0])} onchange={(e) => pair("range", 0, typed(e.currentTarget.value))} /><input inputmode="decimal" aria-label="Highest that is read" value={show(live.range[1])} onchange={(e) => pair("range", 1, typed(e.currentTarget.value))} />
          <svg viewBox="0 0 44 28" aria-hidden="true"><polyline points={curve} /></svg>
          <span>into</span><input inputmode="decimal" aria-label="What the lowest becomes" value={show(live.into[0])} onchange={(e) => pair("into", 0, typed(e.currentTarget.value))} /><input inputmode="decimal" aria-label="What the highest becomes" value={show(live.into[1])} onchange={(e) => pair("into", 1, typed(e.currentTarget.value))} />
          <button class="small" title="The other way round" aria-label="The other way round" onclick={() => change({ into: [live!.into![1], live!.into![0]] })}><ArrowLeftRight /></button>
        </div>
        <div class="row"><span>bend</span><input class="slide" type="range" min="-1" max="1" step="0.05" aria-label="Bend of the curve" value={live.curve ?? 0} style:--v={((live.curve ?? 0) + 1) * 50 + "%"} onpointerdown={begin} onpointerup={end} onpointercancel={end} oninput={(e) => set({ ...live!, curve: +e.currentTarget.value })} /></div>
        <div class="row wrap">
          <button aria-pressed={!live.loose} title="Never outside the two numbers" onclick={() => change({ loose: !live!.loose })}>Stays inside</button>
          <button onclick={() => { const { range: _r, into: _i, curve: _c, loose: _l, ...rest } = live!; once(rest); }}>As it is</button>
        </div>
      {:else}
        <div class="row wrap"><button onclick={() => change({ range: spanOf(m, live!), into: max - min <= 60 ? [min, max] : [0, 10] })}>Fit it into a range</button></div>
      {/if}
      {#if !when}<div class="row"><span>smooth</span><input class="slide" type="range" min="0" max="2" step="0.02" aria-label="How slowly it follows" value={live.smooth ?? 0} style:--v={(live.smooth ?? 0) * 50 + "%"} onpointerdown={begin} onpointerup={end} onpointercancel={end} oninput={(e) => set({ ...live!, smooth: +e.currentTarget.value })} /><small>{show(live.smooth ?? 0)} bars</small></div>{/if}
      {#each live.then ?? [] as k, i (i)}
        <div class="then">
          <select aria-label="What is done with it" value={k.op} onchange={(e) => op(i, { op: e.currentTarget.value as Op["op"] })}><option value="+">plus</option><option value="-">minus</option><option value="*">times</option><option value="/">divided by</option><option value="%">what is left over by</option></select>
          {#if deep < 2}<NumBox {m} label="" value={k.by} set={(v) => set({ ...live!, then: live!.then!.map((q, n) => (n === i ? { ...q, by: v } : q)) })} {begin} {end} min={-100} max={100} step={0.01} {when} {each} deep={deep + 1} />{/if}
          <button class="small" aria-label="Without this" title="Without this" onclick={() => change({ then: live!.then!.filter((_, n) => n !== i) })}><X /></button>
        </div>
      {/each}
      {#if deep < 2 && (live.then?.length ?? 0) < 6}<button class="more" onclick={() => change({ then: [...(live!.then ?? []), { op: "+", by: 0 }] })}><Plus />Count with it</button>{/if}
    </div>
  {/if}
</div>

<style>
  .num { min-width: 0; }
  .row { display: flex; align-items: center; gap: 6px; min-height: 32px; }
  .row > label, .row > span { width: 84px; flex-shrink: 0; color: var(--sub); line-height: 1.25; }
  .deep .row > label { display: none; }
  .deep { flex: 1; }
  .slide { flex: 1; min-width: 30px; width: 40px; height: 28px; }
  .typed { width: 50px; padding: 5px; text-align: right; }
  input:not(.slide) { font: 12px var(--mono); color: var(--ink); background: var(--lift); border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  input:not(.slide):focus { border-color: var(--ink); }
  small { color: var(--sub); font-size: 10.5px; }
  button { font: 12px var(--ui); gap: 4px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .small { padding: 5px 3px; color: var(--sub); flex-shrink: 0; }
  .small:hover { color: var(--ink); }
  .chip { flex: 1; min-width: 0; min-height: 28px; padding: 3px 7px; justify-content: flex-start; color: var(--ink); background: color-mix(in srgb, var(--accent) 18%, var(--panel)); border: 1px solid color-mix(in srgb, var(--accent) 50%, var(--line)); }
  .chip span { flex: 1; text-align: left; white-space: normal; line-height: 1.3; }
  .chip b { font: 12px var(--mono); }
  .inside { margin: 2px 0 8px; padding: 4px 8px 8px; border-left: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 5%, var(--panel)); }
  .inside .row > span { width: 54px; }
  select { flex: 1; min-width: 0; height: 28px; padding: 0 20px 0 7px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--lift); }
  .map { display: grid; grid-template-columns: 32px 1fr 1fr 44px; align-items: center; gap: 4px; padding: 3px 0; color: var(--sub); }
  .map input { min-width: 0; width: 100%; padding: 5px; text-align: right; }
  .map svg { grid-row: 1; grid-column: 4; width: 44px; height: 28px; background: var(--lift); }
  .map polyline { fill: none; stroke: var(--accent); stroke-width: 1.6; }
  .wrap { flex-wrap: wrap; }
  .wrap button, .more { padding: 5px 8px; border: 1px solid var(--edge); }
  .more { border-style: dashed; color: var(--sub); }
  .then { display: flex; align-items: center; gap: 4px; }
  .then select { flex: 0 0 74px; }
  /* Signs that every number has are shown for the one that is looked at. */
  @media (hover: hover) and (pointer: fine) {
    .num:not(.live) > .main > .small { opacity: 0; }
    .num:not(.live):is(:hover, :focus-within) > .main > .small { opacity: 1; }
  }
  @media (pointer: coarse) {
    .row { min-height: 40px; }
    .chip, select { min-height: 38px; }
    .small { padding: 10px 7px; }
    .typed, .map input { padding: 9px 5px; }
    .slide { height: 36px; }
    /* A finger needs the whole width to be exact: the name and the number above, the slider below. */
    .num:not(.live, .deep) > .main { flex-wrap: wrap; gap: 0 6px; padding: 3px 0 5px; }
    .num:not(.live, .deep) > .main > label { flex: 1; width: auto; }
    .num:not(.live, .deep) > .main > .slide { order: 1; flex: 1 0 100%; }
  }
</style>
