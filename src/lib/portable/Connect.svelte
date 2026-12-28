<script lang="ts">
  // The panel and everything it can move, side by side. Take hold of either end:
  // a line shows what goes together, and the line is what you change.
  import { onMount, untrack } from "svelte";
  import { ArrowLeftRight, Ear, Plus, Search, Unlink, X } from "lucide-svelte";
  import { bent, reached } from "../panel/panel";
  import { lostName, open } from "../panel/reach";
  import { find, title, type Group, type Patch } from "../patch/graph";
  import { moduleOf } from "../patch/modules";
  import Built from "./Built.svelte";
  import { acts, onPage, pictures, type Case, type Part } from "./case";
  import { fitted, type MachineProps } from "./machine";
  import { dialAt, says, turnedTo, valueOf, voiceOf, type Dial } from "./portable";
  import type { Stop } from "./signal";
  import { goalsOf, loosened, lost, missed, nameOf, readings, retuned, sought, standIn, standing, turns, withControl, type Goal } from "./wires";
  let { p, g, machine, change, connect, turn, begin, end, learn, near, take, page = $bindable(""), picked = $bindable([]), tell }: {
    p: Patch;
    g: Group;
    machine: Pick<MachineProps, "hands" | "at" | "time" | "loud">;
    change: (next: Case) => void;
    /** Asks first when something is in the way. */
    connect: (part: string, d: Dial, i?: number) => void;
    turn: (d: Dial, u: number) => void;
    begin: () => void;
    end: () => void;
    learn: (part: string, i?: number) => void;
    /** Modules beside the case that could be taken in. */
    near: Stop[];
    take: (s: Stop) => void;
    page?: string;
    picked?: string[];
    tell: (text: string) => void;
  } = $props();
  let draft = $state.raw<Case>(),
    words = $state(""),
    /** The value that waits for the other end. */
    armed = $state(""),
    /** The connection that is open, by its number on the control. */
    wire = $state(0),
    /** Another thing is looked for in the place of this connection. */
    swap = $state<number>(),
    wide = $state(600),
    tall = $state(400),
    beats = $state(0),
    hovered = $state(""),
    root: HTMLElement,
    sheet = $state<HTMLElement>(),
    list = $state<HTMLElement>();
  const look = $derived(draft ?? g.look!.case!),
    on = $derived(look.pages.some((q) => q.id === page) ? page : look.pages[0].id),
    here = $derived(onPage(look, on)),
    scale = $derived(fitted(look, wide, tall)),
    one = $derived(look.parts.find((k) => k.id === picked[0])),
    goals = $derived(goalsOf(p, g)),
    found = $derived(sought(goals, words)),
    groups = $derived([...new Set(found.map((t) => t.node))].map((id) => ({ id, of: found.find((t) => t.node === id)!.of, kind: moduleOf(find(p, id)!).title, list: found.filter((t) => t.node === id) }))),
    outside = $derived(missed(p, near, words)),
    gone = $derived(lost(p, g, look));
  const at = (d: Dial) => machine.at?.(d) ?? turnedTo(d);
  const heldBy = (to: string) => look.parts.filter((k) => k.dests.some((d) => d.to === to));
  const mine = $derived(one && turns(one) ? one : undefined);
  /** Both ends of what is shown now. */
  const ends = $derived.by(() => {
    if (armed && !mine) return heldBy(armed).map((k) => ({ part: k.id, to: armed, i: k.dests.findIndex((d) => d.to === armed) }));
    return (mine?.dests ?? []).map((d, i) => ({ part: mine!.id, to: d.to, i }));
  });
  function choose(id: string) {
    draft = undefined;
    const k = look.parts.find((q) => q.id === id);
    if (armed && k && turns(k) && !k.dests.some((d) => d.to === armed)) return tie(k.id, armed);
    picked = [id];
    armed = "";
    swap = undefined;
    wire = 0;
  }
  function tie(part: string, to: string) {
    const d = dialAt(p, g, to);
    if (!d) return;
    const i = swap,
      last = look.parts.find((k) => k.id === part)?.dests.length ?? 0;
    armed = "";
    swap = undefined;
    picked = [part];
    connect(part, d, i);
    wire = i ?? last;
  }
  /** Without a control to go to, the value gets one of its own. */
  function create(to: string, spot?: { x: number; y: number }) {
    const d = dialAt(p, g, to),
      made = d && withControl(look, d, on, spot);
    if (!made) return tell("There is no room for more parts on the case.");
    draft = undefined;
    change(made.look);
    picked = [made.id];
    armed = "";
    wire = 0;
    tell(`${nameOf(made.look.parts.at(-1)!)} is on the panel. Undo takes it away.`);
  }
  function press(t: Goal) {
    if (mine) {
      const i = mine.dests.findIndex((d) => d.to === t.to);
      if (i >= 0) return void ((wire = i), (armed = ""));
      if (swap !== undefined) return tie(mine.id, t.to);
    }
    armed = armed === t.to ? "" : t.to;
    if (armed) picked = [];
  }

  // --- dragging a value over to the panel --------------------------------------------------
  let held: { to: string; id: number; x: number; y: number } | undefined,
    ghost = $state.raw<{ to: string; x: number; y: number; part?: string; free: boolean }>(),
    dragged = false;
  function lift(e: PointerEvent, to: string) {
    if (e.button) return;
    dragged = false;
    held = { to, id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  const spot = (e: PointerEvent) => { const b = sheet!.getBoundingClientRect(); return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale }; };
  const under = (q: { x: number; y: number }) => here.findLast((k) => turns(k) && q.x >= k.x && q.x <= k.x + k.w && q.y >= k.y && q.y <= k.y + k.h);
  function carry(e: PointerEvent) {
    if (held?.id !== e.pointerId || !sheet) return;
    if (!ghost && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 9) return;
    dragged = true;
    const q = spot(e);
    ghost = { to: held.to, x: e.clientX, y: e.clientY, part: under(q)?.id, free: q.x > 0 && q.y > 0 && q.x < look.w && q.y < look.h };
  }
  function letGo(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    const was = ghost;
    held = ghost = undefined;
    if (!was || e.type !== "pointerup") return;
    if (was.part) (swap = undefined), tie(was.part, was.to);
    else if (was.free) create(was.to, spot(e));
  }

  // --- the connection that is open ----------------------------------------------------------
  const k_ = $derived(mine),
    d_ = $derived(mine?.dests[wire] ?? mine?.dests[0]),
    i_ = $derived(mine?.dests[wire] ? wire : 0),
    to_ = $derived(d_ && dialAt(p, g, d_.to));
  function redo(more: Partial<Part["dests"][number]>, live = false) {
    const next = retuned(look, k_!.id, i_, more);
    if (live) return void (draft = next);
    draft = undefined;
    change(next);
  }
  let winding = false;
  function wind(u: number) {
    if (!winding) (winding = true), begin();
    for (const r of readings(p, g, k_!, u)) turn(r.dial, reached(r.d, u));
  }
  const rest = () => winding && ((winding = false), end());
  const stood = (k: Part, _beat: number) => standing(p, g, k, at);
  const now = (d: Dial, _beat: number) => says(d, valueOf(d, at(d)));
  const words_ = (k: Part): string => {
    if (gone.some((q) => q.part === k.id)) return "Has lost something";
    if (turns(k)) return k.dests.length ? k.dests.map((d) => dialAt(p, g, d.to)).map((d) => (d ? `${title(d.n)} ${d.label}` : "gone")).join(", ") : "Not connected";
    if (k.act) return acts[k.act] ?? "Turns the page";
    if (k.play) return "Plays " + title(find(p, k.play.node) ?? voiceOf(p, g) ?? ({ type: "synth", values: {} } as any));
    if (k.type === "sequencer") return "Shows the steps";
    if (k.type === "display") return "Shows " + pictures[k.screen!.shows].toLowerCase();
    return k.type === "socket" ? (k.port ? "A way " + k.port.io : "Leads nowhere yet") : "";
  };
  const curve = $derived.by(() => { const d = d_; return d ? "M" + Array.from({ length: 25 }, (_, i) => `${(i / 24) * 96 + 2} ${50 - (d.from + (d.till - d.from) * bent(i / 24, d.curve)) * 48}`).join(" L") : ""; });

  // --- the line ------------------------------------------------------------------------------
  let lines = $state.raw<{ part: string; to: string; i: number; d: string; mid: { x: number; y: number }; at: { x: number; y: number }[] }[]>([]);
  function measure() {
    if (!root || !sheet || !list) return;
    const b = root.getBoundingClientRect(),
      l = list.getBoundingClientRect(),
      made = ends.flatMap((e) => {
        const a = sheet!.querySelector(`[data-end="${e.part}"]`)?.getBoundingClientRect(),
          t = list!.querySelector(`[data-goal="${e.to}"]`)?.getBoundingClientRect();
        if (!a || !t) return [];
        const x = a.x + a.width / 2 - b.x, y = a.y + a.height / 2 - b.y, x2 = t.x - b.x + 3, y2 = Math.max(l.top + 6, Math.min(l.bottom - 6, t.y + t.height / 2)) - b.y, m = Math.max(40, (x2 - x) / 2);
        return [{ ...e, d: `M${x} ${y} C${x + m} ${y} ${x2 - m} ${y2} ${x2} ${y2}`, mid: { x: (x + x2) / 2, y: (y + y2) / 2 }, at: [{ x, y }, { x: x2, y: y2 }] }];
      });
    if (JSON.stringify(made) !== JSON.stringify(lines)) lines = made;
  }
  $effect(() => {
    void [ends, scale, on, found, look, wide, tall];
    const f = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(f);
  });
  // The other end comes into view when a control is chosen.
  $effect(() => {
    const to = d_?.to;
    void picked;
    if (to) untrack(() => requestAnimationFrame(() => list?.querySelector(`[data-goal="${to}"]`)?.scrollIntoView({ block: "nearest" })));
  });
  onMount(() => {
    const t = setInterval(() => (beats++, measure()), 200);
    return () => (clearInterval(t), rest());
  });
  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || (!armed && !picked.length && !ghost && swap === undefined) || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (ghost) held = ghost = undefined;
    else if (armed || swap !== undefined) (armed = ""), (swap = undefined);
    else picked = [];
  }
</script>

<svelte:window onkeydowncapture={keys} onpointermove={carry} onpointerup={letGo} onpointercancel={letGo} />

{#snippet slide(name: string, value: number, low: number, high: number, step: number, text: string, put: (v: number, live: boolean) => void)}
  <label class="slide"><span>{name}</span><output>{text}</output><input type="range" aria-label={name} aria-valuetext={text} min={low} max={high} {step} {value} style:--v={((value - low) / (high - low)) * 100 + "%"} oninput={(e) => put(+e.currentTarget.value, true)} onchange={(e) => put(+e.currentTarget.value, false)} /></label>
{/snippet}

<div class="connect" bind:this={root}>
  <div class="left">
    {#if look.pages.length > 1}<div class="pages" role="group" aria-label="Pages">{#each look.pages as q (q.id)}<button aria-pressed={q.id === on} onclick={() => ((page = q.id), (picked = []))}>{q.name}</button>{/each}</div>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="stage" bind:clientWidth={wide} bind:clientHeight={tall} onclick={(e) => { if (e.target === e.currentTarget) (picked = []), (armed = ""); }}>
      <Built {p} {g} {look} page={on} hands={machine.hands} at={machine.at} time={machine.time} loud={machine.loud} turn={() => {}} says={(d, u) => says(d, valueOf(d, u))} quiet still />
      <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
      <div class={["sheet", { armed: !!armed || !!ghost }]} data-sheet bind:this={sheet} style:width={look.w + "px"} style:height={look.h + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`} style:--s={1 / scale} onclick={(e) => { if (e.target !== e.currentTarget) return; const b = e.currentTarget.getBoundingClientRect(); if (armed) create(armed, { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale }); else picked = []; }}>
        {#each here.filter((k) => words_(k)) as k (k.id)}
          {const lostHere = $derived(gone.some((q) => q.part === k.id))}
          <button class={["end", { on: picked.includes(k.id) || ends.some((e) => e.part === k.id), able: turns(k), idle: turns(k) && !k.dests.length, lost: lostHere, over: ghost?.part === k.id, hot: hovered && k.dests.some((d) => d.to === hovered) }]} data-end={k.id} aria-pressed={picked.includes(k.id)} aria-label={`${nameOf(k)}: ${words_(k)}`} style:left={k.x + "px"} style:top={k.y + "px"} style:width={k.w + "px"} style:height={k.h + "px"} onclick={() => choose(k.id)}>
            {#if lostHere}<span class="tag">Lost</span>{:else if turns(k) && !k.dests.length}<span class="tag none">Not connected</span>{/if}
          </button>
        {/each}
      </div>
    </div>
    <div class="editor" aria-label="Connection" role="group">
      {#if armed}
        {const d = $derived(dialAt(p, g, armed))}
        <div class="row"><p><b>{d ? (d.param.full ?? d.label) + " on " + title(d.n) : ""}</b> Now tap a control, or an empty place on the panel.</p><button class="bordered" onclick={() => create(armed)}><Plus />New control</button><button class="bordered" onclick={() => (armed = "")}>Cancel</button></div>
      {:else if swap !== undefined && mine}
        <div class="row"><p><b>{nameOf(mine)}</b> Choose what it should move instead, in the list.</p><button class="bordered" onclick={() => (swap = undefined)}>Cancel</button></div>
      {:else if mine}
        <div class="row topmost">
          <h3>{nameOf(mine)}</h3>
          {#if mine.dests.length}<label class="wind"><span>Turn it</span><input type="range" min="0" max="1" step="0.005" aria-label={"Turn " + nameOf(mine)} value={stood(mine, beats)} style:--v={stood(mine, beats) * 100 + "%"} oninput={(e) => wind(+e.currentTarget.value)} onchange={rest} onpointerup={rest} onpointercancel={rest} /></label>{/if}
          <button class="bordered" onclick={() => learn(mine!.id)}><Ear />Learn</button>
          <button aria-label="Choose nothing" onclick={() => (picked = [])}><X /></button>
        </div>
        {#if !mine.dests.length}<p>It moves nothing yet. Press <b>Connect</b> beside a value in the list, or press <b>Learn</b> and move it.</p>{/if}
        <div class="wires" role="group" aria-label="What it moves">
          {#each mine.dests as d, i}
            {const t = $derived(dialAt(p, g, d.to))}
            <button class={{ gone: !t }} aria-pressed={i === i_} data-wire={i} onclick={() => (wire = i)}><b>{t ? (t.param.full ?? t.label) : "Gone"}</b><span>{t ? title(t.n) : lostName(d.to)}</span>{#if t}<output data-now={i}>{now(t, beats)}</output>{/if}</button>
          {/each}
        </div>
        {#if d_ && !to_}
          {const stand = $derived(standIn(p, g, d_))}
          <div class="row"><p>What this moved is gone. Connect it to something else, or take the connection away.</p>
            {#if stand}<button class="strong" onclick={() => connect(mine!.id, stand, i_)}>Use {stand.param.full ?? stand.label} on {title(stand.n)}</button>{/if}
            <button class="bordered" onclick={() => (swap = i_)}>Choose another</button><button class="bordered" onclick={() => change(loosened(look, mine!.id, i_))}><Unlink />Disconnect</button></div>
        {:else if d_ && to_}
          <div class="shape">
            <svg viewBox="0 0 100 52" role="img" aria-label="How it answers"><path class="base" d="M2 50 H98 M2 50 V2" /><path d={curve} /><circle cx={2 + stood(mine, beats) * 96} cy={50 - reached(d_, stood(mine, beats)) * 48} r="3" /></svg>
            <div class="slides">
              {@render slide("At the bottom", d_.from, 0, 1, 0.01, says(to_, valueOf(to_, d_.from)), (from, live) => redo({ from }, live))}
              {@render slide("At the top", d_.till, 0, 1, 0.01, says(to_, valueOf(to_, d_.till)), (till, live) => redo({ till }, live))}
              {@render slide("Curve", d_.curve, -1, 1, 0.05, d_.curve > 0.02 ? "late" : d_.curve < -0.02 ? "early" : "even", (curve, live) => redo({ curve }, live))}
              {@render slide("Glides for", d_.smooth, 0, 2, 0.05, d_.smooth <= 0.05 ? "no time" : d_.smooth.toFixed(2) + " s", (smooth, live) => redo({ smooth }, live))}
            </div>
          </div>
          <div class="row">
            <button class="bordered" onclick={() => redo({ from: d_!.till, till: d_!.from })}><ArrowLeftRight />Turn around</button>
            <button class="bordered" onclick={() => (swap = i_)}>Move something else</button>
            <button class="bordered" onclick={() => (change(loosened(look, mine!.id, i_)), (wire = 0))}><Unlink />Disconnect</button>
            {#if heldBy(d_.to).length > 1}<small>{heldBy(d_.to).filter((k) => k.id !== mine!.id).map(nameOf).join(" and ")} turns this too.</small>{/if}
            {#if goals.find((t) => t.to === d_!.to)?.moved}<small class="warn">{goals.find((t) => t.to === d_!.to)!.moved} moves it through a cable, and wins.</small>{/if}
            {#if to_.n.type !== "macro" && !open(to_.n.type, moduleOf(to_.n).out === "image", to_.param)}<small>It cannot move while a note sounds. The next note has it.</small>{/if}
          </div>
        {/if}
      {:else if one}<div class="row"><p><b>{nameOf(one)}</b> {words_(one)}. Change it in Design.</p></div>
      {:else}<p>Tap a control to see what it moves, or tap a value to choose where it goes. A value can also be dragged onto the panel.</p>{/if}
    </div>
  </div>
  <aside aria-label="What can be moved">
    <div class="find"><Search /><input bind:value={words} placeholder="cutoff, reverb, volume…" aria-label="Search for a value" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" {@attach (el) => el.setAttribute("autocorrect", "off")} onkeydown={(e) => { if (e.key !== "Enter" || e.isComposing) return; /* The first one is taken, and the keyboard on the screen goes away. */ const t = words.trim() ? found[0] : undefined; e.currentTarget.blur(); if (t && armed !== t.to) press(t); }} />{#if words}<button aria-label="Clear the search" onclick={() => (words = "")}><X /></button>{/if}</div>
    <div class="list" bind:this={list} onscroll={measure}>
      {#each groups as s (s.id)}
        <h4>{s.of}{#if s.kind !== s.of}<small>{s.kind}</small>{/if}</h4>
        {#each s.list as t (t.to)}
          {const has = $derived(!!mine?.dests.some((d) => d.to === t.to))}
          {const by = $derived(heldBy(t.to))}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class={["goal", { on: has || armed === t.to, chosen: has && d_?.to === t.to }]} data-goal={t.to} onpointerenter={() => (hovered = t.to)} onpointerleave={() => (hovered = "")}>
            <button class="main" aria-pressed={has || armed === t.to} aria-label={`${t.name} on ${t.of}, ${now(t.dial, 0)}`} onpointerdown={(e) => lift(e, t.to)} onclick={() => (dragged ? (dragged = false) : press(t))}>
              <b>{t.name}</b><output>{now(t.dial, beats)}</output>
              <small>{by.length ? "On " + by.map(nameOf).join(", ") : "Not on the panel"}{t.moved ? ". " + t.moved + " moves it" : ""}</small>
            </button>
            {#if mine && !has}<button class="tie" aria-label={`Connect ${nameOf(mine)} to ${t.name} on ${t.of}`} onclick={() => tie(mine!.id, t.to)}>Connect</button>{/if}
          </div>
        {/each}
      {:else}<p>Nothing in the case is called that.</p>{/each}
      {#if outside.length && (words || !found.length)}
        <h4>Not in the case</h4>
        {#each outside as s (s.id)}<div class="miss" data-miss={s.name}><p><b>{s.name}</b> is beside it in the patch. {s.why}</p>{#if s.can.length > 1}<button class="bordered" onclick={() => take(s)}><Plus />{s.can.includes("in") ? "Take it in" : "Take a copy"}</button>{/if}</div>{/each}
      {:else if !found.length}<p>Add the module in Build, and it is here.</p>{/if}
    </div>
  </aside>
  <svg class="lines" aria-hidden="true">
    {#each lines as l (l.part + l.to)}
      {const live = $derived(!mine || l.i === i_)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <path class="grab" d={l.d} onclick={() => ((picked = [l.part]), (armed = ""), (wire = l.i))} /><path class={["line", { live }]} data-line={l.to} d={l.d} />{#each l.at as q}<circle class={{ live }} cx={q.x} cy={q.y} r="6" />{/each}
    {/each}
  </svg>
</div>
{#if ghost}{const d = $derived(dialAt(p, g, ghost.to))}<div class={["ghost", { fits: ghost.part || ghost.free }]} style:left={ghost.x + "px"} style:top={ghost.y + "px"}>{d?.param.full ?? d?.label}<small>{ghost.part ? "onto " + nameOf(look.parts.find((k) => k.id === ghost!.part)!) : ghost.free ? "a new control" : ""}</small></div>{/if}

<style>
  .connect { position: relative; flex: 1; display: flex; min-height: 0; }
  .left { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .pages { flex: none; display: flex; gap: 2px; padding: 4px 10px; overflow-x: auto; border-bottom: 1px solid var(--line); background: var(--panel); }
  .pages button { flex: none; min-height: 40px; padding: 8px 14px; }
  .pages button[aria-pressed="true"] { color: var(--ink); background: var(--rail); box-shadow: inset 0 -2px 0 var(--accent); }
  .stage { position: relative; flex: 1; min-height: 120px; overflow: hidden; }
  .sheet { position: absolute; left: 50%; top: 50%; }
  .sheet.armed { outline: calc(2px * var(--s)) dashed var(--accent); outline-offset: calc(6px * var(--s)); cursor: copy; }
  .end { position: absolute; padding: 0; background: none; border-radius: 4px; }
  .end:hover:hover { background: none; outline: calc(1px * var(--s)) solid #fff9; }
  .end.able { outline: calc(1px * var(--s)) dashed #fff6; }
  .end.idle { outline: calc(1.5px * var(--s)) dashed var(--ink); }
  .end.hot, .end.over { outline: calc(2px * var(--s)) solid var(--ink); }
  .end.on, .end.on:hover:hover { outline: calc(3px * var(--s)) solid var(--accent); }
  .end.lost { outline: calc(2.5px * var(--s)) solid #ffbf78; }
  .end:focus-visible { outline: calc(3px * var(--s)) solid var(--ink); }
  .tag { position: absolute; left: 50%; top: 100%; padding: 3px 7px; font: 600 11px/1.2 var(--ui); white-space: nowrap; color: #1a1208; background: #ffbf78; transform: translateX(-50%) scale(var(--s)); transform-origin: 50% 0; pointer-events: none; }
  .tag.none { color: var(--ink); background: #000c; }
  .editor { position: relative; z-index: 4; flex: none; max-height: 52%; overflow: auto; overscroll-behavior: contain; padding: 10px 16px 14px; border-top: 1px solid var(--line); background: var(--panel); }
  h3 { flex: none; max-width: 30%; margin: 0; overflow: hidden; text-overflow: ellipsis; font: 750 18px/1.2 var(--display); color: var(--ink); }
  p { margin: 4px 0; line-height: 1.45; color: var(--soft); }
  p b { color: var(--ink); }
  .topmost { flex-wrap: nowrap; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .row > p { flex: 1; min-width: 200px; }
  .row small { color: var(--soft); line-height: 1.4; }
  .row .warn { color: var(--warn); }
  .bordered { min-height: 42px; border: 1px solid var(--edge); }
  .topmost > button { min-width: 42px; min-height: 42px; }
  .strong, .strong:hover:hover { min-height: 42px; color: var(--bg); background: var(--accent); font-weight: 650; }
  .wind { flex: 1; display: flex; align-items: center; gap: 12px; min-width: 150px; color: var(--soft); white-space: nowrap; }
  .wind input { flex: 1; min-width: 0; height: 40px; }
  .wires { display: flex; gap: 6px; margin: 8px 0; overflow-x: auto; }
  .wires button { flex: none; display: grid; justify-items: start; gap: 1px; min-height: 50px; padding: 7px 13px; text-align: left; border: 1px solid var(--line); }
  .wires b { color: var(--ink); }
  .wires span { font-size: 11px; color: var(--sub); }
  .wires output { font: 12px var(--mono); color: var(--ink); }
  .wires button[aria-pressed="true"] { background: var(--rail); box-shadow: inset 0 3px 0 var(--accent); }
  .wires .gone, .wires .gone b { border-color: #ffbf78; color: #ffbf78; }
  .shape { display: flex; align-items: center; gap: 16px; }
  .shape svg { flex: none; width: 132px; border: 1px solid var(--line); background: var(--bg); }
  .shape path { fill: none; stroke: var(--accent); stroke-width: 2; }
  .shape .base { stroke: var(--line); stroke-width: 1; }
  .shape circle { fill: var(--ink); }
  .slides { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; min-width: 0; }
  .slide { display: grid; grid-template-columns: 1fr auto; color: var(--soft); }
  .slide output { color: var(--ink); font: 12px var(--mono); }
  .slide input { grid-column: 1 / -1; width: 100%; height: 34px; margin: 0; }
  aside { flex: none; display: flex; flex-direction: column; width: 330px; border-left: 1px solid var(--line); background: var(--panel); }
  .find { flex: none; display: flex; align-items: center; gap: 10px; padding: 4px 6px 4px 14px; border-bottom: 1px solid var(--line); color: var(--sub); }
  .find input { flex: 1; min-width: 0; height: 44px; background: none; border: 0; font: 16px var(--ui); color: var(--ink); }
  .find button { min-width: 42px; min-height: 42px; }
  .list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 2px 10px 30px; }
  h4 { display: flex; align-items: baseline; gap: 8px; margin: 14px 4px 5px; font: 700 14px/1.2 var(--display); color: var(--ink); }
  h4 small { font: 11px var(--ui); color: var(--sub); }
  .list > p { padding: 8px 4px; }
  .goal { display: flex; margin: 0 0 4px; border: 1px solid var(--line); background: var(--bg); }
  .goal.on { border-color: var(--accent); }
  .goal.chosen { box-shadow: inset 4px 0 0 var(--accent); }
  .main { flex: 1; display: grid; grid-template-columns: 1fr auto; justify-items: start; gap: 2px 8px; min-width: 0; min-height: 50px; padding: 7px 12px; text-align: left; white-space: normal; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; /* Up and down is the list, and to the side is a drag. */ touch-action: pan-y; }
  .main b { color: var(--ink); }
  .main output { font: 12px var(--mono); color: var(--soft); }
  .main small { grid-column: 1 / -1; font-size: 11px; line-height: 1.3; color: var(--sub); }
  .tie { flex: none; min-width: 74px; border-left: 1px solid var(--line); color: var(--ink); }
  .miss { display: grid; gap: 6px; padding: 10px 12px; border: 1px dashed var(--sub); margin-bottom: 6px; }
  .lines { position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
  .lines path { fill: none; }
  .line { stroke: var(--sub); stroke-width: 2; }
  .line.live { stroke: var(--accent); stroke-width: 3.5; }
  .grab { stroke: transparent; stroke-width: 26; pointer-events: stroke; cursor: pointer; }
  .lines circle { fill: var(--sub); }
  .lines circle.live { fill: var(--accent); stroke: var(--bg); stroke-width: 2; }
  .ghost { position: fixed; z-index: 90; display: grid; justify-items: center; gap: 2px; padding: 10px 16px; font: 650 13px var(--ui); color: var(--ink); background: #000c; border: 2px dashed var(--sub); transform: translate(-50%, -130%); pointer-events: none; }
  .ghost.fits { border: 2px solid var(--accent); }
  .ghost small { font-size: 11px; color: var(--soft); }
  @media (max-width: 900px) { aside { width: 270px; } .slides { grid-template-columns: 1fr; } .shape svg { width: 96px; } }
</style>
