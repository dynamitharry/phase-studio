<script lang="ts">
  // What happens in a world, and when. One row for each thing that changes, and
  // one mark for every time it does.
  import { Circle, Clapperboard, Plus, Trash2, X } from "lucide-svelte";
  import Num from "../lab/Num.svelte";
  import { directed, eases, fieldOf, keyed, laneOf, loops, mixed, MOST_KEYS, MOST_LANES, named, partOf, SHOT, SHOWN, sortOf, STRIKE, valueAt, withLane, within, withPart, type Key, type Lane } from "./director";
  import { CAMERA, find, kindOf, type World } from "./world";

  let { world, sections, head, playing, recording, driven, set, begin, end, go, record, tell, close, track = $bindable() }: {
    world: World;
    sections: { name: string; length: number }[];
    /** Where in the song it is: the section, and cycles into it. */
    head: { index: number; at: number };
    playing: boolean;
    recording: boolean;
    driven: Record<string, string>;
    set: (w: World) => void;
    begin: () => void;
    end: () => void;
    go: (index: number, at: number) => void;
    record: () => void;
    tell: (text: string) => void;
    close: () => void;
    /** The line that shows where the music is. It is moved from outside, every picture. */
    track?: HTMLElement;
  } = $props();

  const index = $derived(Math.min(head.index, sections.length - 1)),
    long = $derived(sections[index].length),
    part = $derived(partOf(world, index)),
    lanes = $derived(part.lanes.filter((l) => sortOf(world, l))),
    shots = $derived(world.things.filter((t) => t.id === CAMERA || t.type === "shot"));
  let chosen = $state.raw<{ thing: string; key: string; at: number }>();
  const lane = $derived(chosen && laneOf(world, index, chosen.thing, chosen.key)),
    mark = $derived(lane?.keys.find((k) => k.at === chosen!.at)),
    sort = $derived(lane && sortOf(world, lane));
  const once = (w: World) => (begin(), set(w), end());
  const snap = (at: number, free = false) => +Math.max(0, Math.min(long, free ? at : Math.round(at * 16) / 16)).toFixed(4);
  const x = (at: number) => Math.min(100, (at / long) * 100);
  const time = (at: number) => +(at + 1).toFixed(3);
  const whose = (l: Lane) => named(world, l).join(" ");

  /** What a new mark begins as: what is there already at that time. */
  function fresh(l: { thing: string; key: string }, at: number): any {
    const has = laneOf(world, index, l.thing, l.key),
      s = sortOf(world, l);
    if (s === "strike") return 1;
    if (has) return s === "shown" || s === "shot" ? (s === "shown" ? 1 - has.keys.reduce((v, k) => (k.at <= at ? k.v : v), has.keys[0].v) : (shots[(shots.findIndex((t) => t.id === directed(world, index, at)?.film?.to) + 1) % shots.length]?.id ?? CAMERA)) : valueAt(has, at);
    return s === "shown" ? 1 : CAMERA;
  }
  function add(l: { thing: string; key: string }, at: number) {
    const has = laneOf(world, index, l.thing, l.key);
    if (!has && part.lanes.length >= MOST_LANES) return tell(`A section has room for ${MOST_LANES} rows.`);
    if (has && has.keys.length >= MOST_KEYS) return tell(`A row has room for ${MOST_KEYS} marks.`);
    if (has?.keys.some((k) => k.at === at)) return void (chosen = { thing: l.thing, key: l.key, at });
    const s = sortOf(world, l);
    once(withLane(world, index, l.thing, l.key, keyed(has?.keys ?? [], { at, v: fresh(l, at), ease: s === "shot" ? "jump" : "soft" })));
    chosen = { thing: l.thing, key: l.key, at };
  }
  function change(more: Partial<Key>) {
    if (!lane || !mark) return;
    const next = { ...mark, ...more };
    set(withLane(world, index, lane.thing, lane.key, keyed(lane.keys.filter((k) => k !== mark), next)));
    chosen = { ...chosen!, at: next.at };
  }
  function drop() {
    if (!lane || !mark) return;
    const rest = lane.keys.filter((k) => k !== mark);
    once(withLane(world, index, lane.thing, lane.key, rest.length ? rest : undefined));
    chosen = undefined;
  }
  const at = (e: { clientX: number; currentTarget: EventTarget | null }, el = e.currentTarget as HTMLElement) => {
    const b = el.getBoundingClientRect();
    return ((e.clientX - b.left) / b.width) * long;
  };
  // --- carrying a mark, or the time -----------------------------------------------
  function carry(e: PointerEvent, l: Lane, k: Key) {
    if (e.button) return;
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement,
      row = el.parentElement!,
      others = l.keys.filter((o) => o !== k),
      from = e.clientX;
    let moving = false;
    chosen = { thing: l.thing, key: l.key, at: k.at };
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (q) => {
      if (!moving && Math.abs(q.clientX - from) < 4) return;
      if (!moving) (moving = true), begin();
      const to = snap(at(q, row), q.altKey);
      // It goes past the others, and only takes the place of the one it is left on.
      set(withLane(world, index, l.thing, l.key, keyed(others, { ...k, at: to })));
      chosen = { thing: l.thing, key: l.key, at: to };
    };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      if (moving) end();
    };
  }
  function scrub(e: PointerEvent) {
    if (e.button) return;
    if (playing) return tell("The music decides the time while it plays. Pause or stop to look at another moment.");
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    chosen = undefined;
    const move = (q: PointerEvent) => go(index, snap(at(q, el), q.altKey));
    move(e);
    el.onpointermove = move;
    el.onpointerup = el.onpointercancel = () => (el.onpointermove = el.onpointerup = el.onpointercancel = null);
  }
  function keys(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input, select") || e.metaKey || e.ctrlKey) return;
    if (!mark) return;
    if (e.key === "Delete" || e.key === "Backspace") drop();
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if ((e.target as HTMLElement).getAttribute("role") === "slider") return;
      begin();
      change({ at: snap(mark.at + (e.key === "ArrowLeft" ? -1 : 1) / 16) });
      end();
    } else if (e.key === "Escape") chosen = undefined;
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  // --- how a row looks --------------------------------------------------------------
  /** The way a value goes, drawn as lines. A place has three. */
  function curves(l: Lane): string[] {
    const many = Array.isArray(l.keys[0].v) ? [0, 1, 2] : [-1],
      of = (v: any, i: number) => (i < 0 ? v : v[i]),
      all = l.keys.flatMap((k) => many.map((i) => of(k.v, i))),
      [low, high] = [Math.min(...all), Math.max(...all)],
      y = (v: number) => (high - low < 1e-6 ? 12 : 21 - ((v - low) / (high - low)) * 18);
    return many.map((i) => {
      let d = `M0 ${y(of(l.keys[0].v, i)).toFixed(1)}`;
      l.keys.forEach((k, n) => {
        const was = l.keys[n - 1];
        if (was && k.ease !== "jump") for (let s = 1; s < 12; s++) d += `L${x(was.at + ((k.at - was.at) * s) / 12).toFixed(2)} ${y(of(valueAt(l, was.at + ((k.at - was.at) * s) / 12), i)).toFixed(1)}`;
        else d += `L${x(k.at).toFixed(2)} ${y(of((was ?? k).v, i)).toFixed(1)}`;
        d += `L${x(k.at).toFixed(2)} ${y(of(k.v, i)).toFixed(1)}`;
      });
      return d + `L100 ${y(of(l.keys.at(-1)!.v, i)).toFixed(1)}`;
    });
  }
  const colours = (l: Lane) =>
    `linear-gradient(90deg, ${l.keys.flatMap((k, i) => {
      const was = l.keys[i - 1];
      return was ? (k.ease === "jump" ? [`${was.v} ${x(k.at)}%`] : [0.25, 0.5, 0.75].map((s) => `${mixed(was.v, k.v, s)} ${x(was.at + (k.at - was.at) * s)}%`)).concat(`${k.v} ${x(k.at)}%`) : [`${k.v} ${x(k.at)}%`];
    }).join(", ")}, ${l.keys.at(-1)!.v} 100%)`;
  const nameOf = (id: string) => find(world, id)?.name ?? "Camera";
  const led = (l: Lane) => {
    const t = find(world, l.thing)!;
    return Object.entries(t.bound).filter(([k]) => k.split(".")[0] === l.key && driven[t.bound[k]]).map(([k]) => driven[t.bound[k]])[0];
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="director" aria-label="Director" onkeydown={keys}>
  <div class="bar">
    <h3><Clapperboard />Director</h3>
    {#if sections.length > 1}
      <div class="tabs" role="group" aria-label="Section">
        {#each sections as s, i}<button aria-pressed={i === index} onclick={() => (playing ? tell("The music decides the section while it plays.") : ((chosen = undefined), go(i, 0)))}>{s.name}</button>{/each}
      </div>
    {/if}
    <button class="rec" aria-pressed={recording} title="Everything you turn or drag becomes marks, at the time you do it" onclick={record}><Circle />Record</button>
    <select aria-label="Add a row" value="" onchange={(e) => { const [thing, key] = e.currentTarget.value.split(" "); e.currentTarget.value = ""; if (key) add({ thing, key }, snap(within(part, head.at))); }}>
      <option value="" disabled>Add a row…</option>
      <optgroup label="Camera"><option value="{CAMERA} {SHOT}">Which shot</option></optgroup>
      <optgroup label="Strike">{#each world.things.filter((t) => kindOf[t.type].strikes) as t}<option value="{t.id} {STRIKE}">{t.name}</option>{/each}</optgroup>
      <optgroup label="Show and hide">{#each world.things.filter((t) => !kindOf[t.type].one) as t}<option value="{t.id} {SHOWN}">{t.name}</option>{/each}</optgroup>
    </select>
    <select aria-label="Goes round" value={part.loop} onchange={(e) => once(withPart(world, index, { ...part, loop: +e.currentTarget.value }))}>
      {#each loops as n}<option value={n}>{n ? `again every ${n > 1 ? n + " cycles" : "cycle"}` : "once through"}</option>{/each}
    </select>
    <button aria-pressed={!world.director?.off} title="Let Director lead this world, or leave it to stand as it is" onclick={() => once({ ...world, director: { parts: [], ...world.director, off: !world.director?.off || undefined } })}>{world.director?.off ? "Off" : "On"}</button>
    <span class="grow"></span>
    {#if lane && mark}
      <div class="mark" role="group" aria-label="The chosen mark">
        <span class="n"><Num label="Cycle of the mark" value={time(mark.at)} min={1} max={long + 1} step={0.0625} {begin} {end} change={(v) => change({ at: snap(v - 1, true) })} show={(v) => "cycle " + +v.toFixed(3)} /></span>
        {#if sort === "num"}
          {const f = $derived(fieldOf(find(world, lane.thing), lane.key)!)}
          <span class="n"><Num label="Value of the mark" value={mark.v} min={f.min!} max={f.max!} step={f.step} {begin} {end} change={(v) => change({ v })} show={(v) => +v.toFixed(3) + (f.unit ?? "")} /></span>
        {:else if sort === "vec"}
          {const f = $derived(fieldOf(find(world, lane.thing), lane.key)!)}
          {#each [0, 1, 2] as i}<span class="n small"><Num label={"Mark " + "xyz"[i]} value={mark.v[i]} min={f.min!} max={f.max!} step={f.step} {begin} {end} change={(v) => change({ v: mark!.v.map((o: number, k: number) => (k === i ? v : o)) })} /></span>{/each}
        {:else if sort === "col"}<input type="color" aria-label="Colour of the mark" value={mark.v} onfocus={begin} onblur={end} oninput={(e) => change({ v: e.currentTarget.value })} />
        {:else if sort === "strike"}<span class="n"><Num label="How hard" value={mark.v} min={0} max={2} step={0.05} {begin} {end} change={(v) => change({ v })} show={(v) => Math.round(v * 100) + "% hard"} /></span>
        {:else if sort === "shown"}<select aria-label="Shows" value={mark.v ? "shows" : "hides"} onchange={(e) => (begin(), change({ v: e.currentTarget.value === "shows" ? 1 : 0 }), end())}><option>shows</option><option>hides</option></select>
        {:else}<select aria-label="Films from" value={mark.v} onchange={(e) => (begin(), change({ v: e.currentTarget.value }), end())}>{#each shots as t}<option value={t.id}>{t.name}</option>{/each}</select>{/if}
        {#if sort !== "strike" && sort !== "shown"}
          <select aria-label="How it gets here" title="The way here from the mark before" value={mark.ease} onchange={(e) => (begin(), change({ ease: e.currentTarget.value }), end())}>{#each eases as o}<option value={o}>{sort === "shot" ? (o === "jump" ? "cuts here" : "glides here, " + o) : o === "jump" ? "jumps here" : "gets here " + o}</option>{/each}</select>
        {/if}
        <button title="Remove the mark (⌫)" aria-label="Remove the mark" onclick={drop}><Trash2 /></button>
      </div>
    {/if}
    <button title="Close Director (T). What it does stays" aria-label="Close Director" onclick={close}><X /></button>
  </div>
  <div class="rows" style:--cycles={long}>
    <div class="row ruler">
      <span class="label">cycle</span>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="track" data-ruler onpointerdown={scrub}>
        {#each Array.from({ length: long }, (_, i) => i) as i}{#if long <= 16 || !(i % 4)}<small style:left={x(i) + "%"}>{i + 1}</small>{/if}{/each}
        {#if part.loop && part.loop < long}<b class="loop" style:left={x(part.loop) + "%"}></b>{/if}
      </div>
    </div>
    {#each lanes as l (l.thing + l.key)}
      {const s = $derived(sortOf(world, l)!)}
      <div class="row">
        <span class="label" title={led(l) ? `${led(l)} moves it too, from Patch. A steady cable decides over Director, and a sound moves it from where Director puts it.` : undefined}>
          <em><b>{named(world, l)[0]}</b> {named(world, l)[1]}{#if led(l)}<small> + {led(l)}</small>{/if}</em>
          <button title="A mark where the time is now" aria-label={"Add a mark to " + whose(l)} onclick={() => add(l, snap(within(part, head.at)))}><Plus /></button>
          <button title="Remove the row" aria-label={"Remove the row " + whose(l)} onclick={() => once(withLane(world, index, l.thing, l.key, undefined))}><X /></button>
        </span>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="track" style:background-image={s === "col" ? colours(l) : undefined} ondblclick={(e) => add(l, snap(at(e), e.altKey))}>
          {#if s === "num" || s === "vec"}<svg viewBox="0 0 100 24" preserveAspectRatio="none">{#each curves(l) as d}<path {d} />{/each}</svg>{/if}
          {#each l.keys as k, i (i)}
            {#if s === "shot"}
              <span class="block" style:left={x(k.at) + "%"} style:width={x((l.keys[i + 1]?.at ?? long)) - x(k.at) + "%"}>{nameOf(k.v)}</span>
              {#if i && k.ease !== "jump"}<span class="glide" style:left={x(l.keys[i - 1].at) + "%"} style:width={x(k.at) - x(l.keys[i - 1].at) + "%"}></span>{/if}
            {:else if s === "shown" && k.v}<span class="block" style:left={(i ? x(k.at) : 0) + "%"} style:width={x(l.keys[i + 1]?.at ?? long) - (i ? x(k.at) : 0) + "%"}></span>{/if}
          {/each}
          {#each l.keys as k, i (i)}
            {#if k.at <= long}
              <button class={["key", s, { on: chosen?.thing === l.thing && chosen.key === l.key && chosen.at === k.at, past: part.loop && k.at >= part.loop }]} style:left={x(k.at) + "%"} title={`${whose(l)}, cycle ${time(k.at)}`} aria-label={`${whose(l)}, cycle ${time(k.at)}`} onpointerdown={(e) => carry(e, l, k)} onfocus={() => (chosen = { thing: l.thing, key: l.key, at: k.at })} ondblclick={(e) => e.stopPropagation()}><i></i></button>
            {/if}
          {/each}
        </div>
      </div>
    {:else}
      <p>Nothing is planned in {sections.length > 1 ? "section " + sections[index].name : "this song"} yet. Choose something in the world and press <b>＋ time</b> beside a value, add a row for a strike or a shot, or press <b>Record</b> and move things while it plays.</p>
    {/each}
    <div class="now"><b bind:this={track}></b></div>
  </div>
</section>

<style>
  .director { flex-shrink: 0; display: flex; flex-direction: column; max-height: 44%; background: var(--panel); border-top: 2px solid var(--ink); }
  .bar { display: flex; align-items: center; gap: 4px; min-height: 38px; padding: 0 6px 0 12px; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  .bar > * { flex-shrink: 0; }
  .bar button { font: 12px var(--ui); }
  h3 { display: flex; align-items: center; gap: 7px; margin-right: 8px; font: 750 14px var(--display); }
  h3 :global(svg) { width: 15px; height: 15px; }
  .grow { flex: 1; }
  .tabs { display: flex; margin-right: 6px; border: 1px solid var(--line); }
  .tabs button { padding: 4px 11px; }
  .tabs [aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .rec :global(svg) { fill: currentColor; color: #ff4b4b; width: 11px; height: 11px; }
  .rec[aria-pressed="true"] { color: #fff; background: #c81e2c; }
  .rec[aria-pressed="true"] :global(svg) { color: #fff; }
  select { height: 24px; max-width: 170px; padding: 0 20px 0 6px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .mark { display: flex; align-items: center; gap: 4px; --hue: #57a0ff; }
  .n { width: 104px; display: flex; }
  .n.small { width: 62px; }
  input[type="color"] { width: 44px; height: 21px; padding: 0; border: 1px solid var(--edge); background: none; }
  .rows { position: relative; overflow: auto; padding-bottom: 8px; --label: 214px; }
  .row { display: flex; height: 29px; border-bottom: 1px solid var(--line); }
  .ruler { position: sticky; top: 0; z-index: 4; height: 23px; background: var(--panel); color: var(--sub); }
  .label { width: var(--label); flex-shrink: 0; display: flex; align-items: center; padding-left: 14px; color: var(--sub); }
  .label em { flex: 1; min-width: 0; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .label b { color: var(--ink); font-weight: 600; }
  .label small { color: #2fe0b5; }
  .label button { padding: 4px; color: var(--faint); }
  .label button :global(svg) { width: 13px; height: 13px; }
  .track { position: relative; flex: 1; min-width: 0; margin: 0 18px 0 12px; background-image: repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px calc(100% / var(--cycles))); }
  .ruler .track { cursor: ew-resize; touch-action: none; }
  .ruler small { position: absolute; top: 4px; padding-left: 5px; font: 11px var(--mono); pointer-events: none; }
  .loop { position: absolute; inset: 0 0 0 auto; background: repeating-linear-gradient(135deg, var(--edge) 0 1px, transparent 1px 6px); right: 0; pointer-events: none; }
  svg { position: absolute; inset: 2px 0; width: 100%; height: calc(100% - 4px); pointer-events: none; }
  path { fill: none; stroke: #57a0ff; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
  path:nth-child(2) { stroke: #2fe0b5; }
  path:nth-child(3) { stroke: #ff5d8f; }
  .block { position: absolute; top: 5px; bottom: 5px; padding: 0 0 0 12px; overflow: hidden; font: 11px/18px var(--ui); color: var(--ink); white-space: nowrap; background: var(--lift); border-left: 1px solid var(--edge); pointer-events: none; }
  .glide { position: absolute; bottom: 5px; height: 3px; background: linear-gradient(90deg, transparent, #57a0ff); pointer-events: none; }
  .key { position: absolute; top: 0; bottom: 0; width: 20px; margin-left: -10px; padding: 0; display: grid; place-items: center; background: none; cursor: ew-resize; touch-action: none; }
  .key:hover { background: none; }
  .key i { width: 9px; height: 9px; background: var(--ink); outline: 2px solid var(--panel); transform: rotate(45deg); }
  .key.strike i { background: #ff5d8f; width: 5px; height: 19px; transform: none; }
  .key.on i { background: #ffb02e; box-shadow: 0 0 0 2px var(--panel), 0 0 0 4px #ffb02e; }
  .key.past { opacity: 0.35; }
  .now { position: absolute; top: 0; bottom: 0; left: calc(var(--label) + 12px); right: 18px; z-index: 5; pointer-events: none; }
  .now b { position: absolute; top: 0; bottom: 0; left: 0; width: 2px; margin-left: -1px; background: #ff4b4b; }
  p { max-width: 680px; padding: 14px; color: var(--sub); line-height: 1.55; }
  p b { color: var(--ink); }
  @media (pointer: coarse) {
    .row { height: 38px; }
    .key { width: 34px; margin-left: -17px; }
    .label button { padding: 8px 6px; }
  }
</style>
