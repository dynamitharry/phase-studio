<script lang="ts">
  import { catalog, groups, modules, type Module } from "./modules";
  import { parts, sights, type Part, type Sight } from "./ideas";
  import type { Portable } from "../portable/portable";
  import { asked, because, wordsOf } from "./explain";
  import type { Way } from "./wiring";
  import Kind from "./Kind.svelte";
  import { ArrowLeft, Search, X } from "lucide-svelte";
  type Case = { name: string; blurb: string; it: Portable };
  type Block = { name: string; nodes: any[]; cables: any[] };
  let {
    x,
    y,
    offer,
    lead,
    heading,
    blocks,
    hues,
    choose,
    ready,
    see,
    cases = [],
    carry,
    insert,
    forget,
    close,
    says = "",
    ways = [],
    there = [],
    take,
    look,
    loosen,
    why,
    step,
    into,
    undo,
  }: {
    x: number;
    y: number;
    /** Which modules make sense here. */
    offer: (type: string) => boolean;
    /** What is most likely wanted here, and so comes first. */
    lead?: (m: Module) => boolean;
    heading: string;
    blocks: Block[];
    hues: Record<string, string>;
    choose: (type: string) => void;
    ready: (p: Part) => void;
    see: (p: Sight) => void;
    /** Portables, from the shelf and from Phase. */
    cases?: Case[];
    carry?: (it: Portable) => void;
    insert: (b: Block) => void;
    forget: (b: Block) => void;
    close: () => void;
    /** What the socket is, in a sentence. */
    says?: string;
    /** Sockets that are in the patch already and fit. */
    ways?: Way[];
    /** What is in the socket now. */
    there?: Way[];
    take?: (w: Way) => void;
    look?: (w: Way) => void;
    loosen?: (w: Way) => void;
    /** Why a module cannot go here, and what can. */
    why?: (type: string) => { why: string; try?: string } | undefined;
    /** Several sockets fit, so somebody has to say which one. */
    step?: { title: string; list: { port: string; name: string; says: string; kind: string; lost: string }[] };
    into?: (port: string) => void;
    undo?: () => void;
  } = $props();
  let query = $state(""),
    index = $state(0);
  const found = $derived.by(() => {
    const words = asked(query);
    const match = (m: Module) => {
      const all = wordsOf(m);
      return words.every((w) => all.includes(w));
    };
    // Under each heading, what has the word in its name goes before what only mentions it.
    const called = (m: Module) => +(words.length > 0 && words.every((w) => m.title.toLowerCase().includes(w)));
    const all = groups.flatMap((g) => catalog.filter((m) => m.group === g && match(m) && offer(m.type)).sort((a, b) => called(b) - called(a)));
    return lead ? [...all.filter(lead), ...all.filter((m) => !lead(m))] : all;
  });
  const words = $derived(asked(query));
  /** What is in the patch already comes first, the nearest of it. The rest when somebody asks. */
  let every = $state(false);
  const near = $derived(ways.filter((w) => words.every((k) => (w.name + " " + w.socket).toLowerCase().includes(k))));
  const close_ = $derived(every || words.length ? near : near.slice(0, 4));
  /** What was looked for by name and does not fit. It is said why. */
  const unfit = $derived(
    !why || !words.length ? [] : catalog.filter((m) => !offer(m.type) && !["mixer"].includes(m.type) && words.every((w) => m.title.toLowerCase().includes(w) || wordsOf(m).split(/\s+/).some((k) => k.startsWith(w)))).slice(0, 3).flatMap((m) => { const y = why(m.type); return y ? [{ m, ...y }] : []; }),
  );
  const kept = $derived(blocks.filter((b) => b.name.toLowerCase().includes(query.toLowerCase())));
  const has = (p: { name: string; blurb: string }) => query.toLowerCase().split(/\s+/).every((w) => (p.name + " " + p.blurb).toLowerCase().includes(w));
  const playing = $derived(parts.filter(has));
  const seeing = $derived(sights.filter(has));
  const carried = $derived(cases.filter((c) => has({ ...c, blurb: c.blurb + " portable" })));
  /** What is searched for by its own name goes before modules that only mention the word. */
  let moved = $state(false);
  const named = $derived.by(() => {
    const word = query.trim().toLowerCase(),
      called = (a: { name: string }) => a.name.toLowerCase().includes(word);
    if (!word || heading || moved || found.some((m) => m.title.toLowerCase().includes(word))) return;
    return carried.find(called) ?? playing.find(called) ?? seeing.find(called);
  });
  const add = (p: Part | Sight | Case) => ("it" in p ? carry?.(p.it) : seeing.includes(p as Sight) ? see(p as Sight) : ready(p as Part));
  /** The headings there are, to go straight to one. */
  const heads = $derived([...new Set(found.map((m) => m.group))]);
  /** What the ready-made part under the pointer is. */
  let about = $state("");
  const go = (name: string) => {
    const el = list.querySelector<HTMLElement>(`[data-head="${name}"]`);
    if (el) list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top;
  };
  let list = $state<HTMLElement>()!;
  // On a touch screen the list comes first, not the keyboard.
  const focus = (el: HTMLInputElement) => {
    if (!matchMedia("(pointer: coarse)").matches) el.focus({ preventScroll: true });
  };
  function keys(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "Escape") return step ? undo?.() : close();
    // A button that has the keyboard answers for itself.
    if (step || (e.key === "Enter" && (e.target as HTMLElement).tagName !== "INPUT")) return;
    if (e.key === "Enter") {
      if (named) add(named);
      else if (found[index]) choose(found[index].type);
      else if (carried[0]) carry?.(carried[0].it);
      else if (!heading && playing[0]) ready(playing[0]);
      else if (!heading && seeing[0]) see(seeing[0]);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (named) moved = true;
      else index = Math.max(0, Math.min(found.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)));
      requestAnimationFrame(() => list.querySelector(".at")?.scrollIntoView({ block: "nearest" }));
    }
  }
  /** Somebody who writes a whole name means that module, wherever it is in the list. */
  function searched(e: Event & { currentTarget: HTMLInputElement }) {
    query = e.currentTarget.value;
    moved = false;
    index = Math.max(0, found.findIndex((m) => m.title.toLowerCase() === query.trim().toLowerCase()));
  }
  const hue = (m: Module) => hues[m.out] ?? "#8d8f9f";
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="shade" onpointerdown={close}></div>
<div class="palette" role="dialog" aria-label="Add a module" tabindex="-1" style:left={x + "px"} style:top={y + "px"} onkeydown={keys}>
  {#if heading}<header><strong>{heading}</strong><button aria-label="Cancel" title="Leave everything as it is" onclick={close}><X /></button></header>{/if}
  {#if step}
    <div class="list steps">
      <p>{step.title} can take it in more than one place. Where should it go?</p>
      {#each step.list as s, i (s.port)}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="way" autofocus={!i} onclick={() => into?.(s.port)}><Kind kind={s.kind} /><strong>{s.name}</strong><span>{s.says}{#if s.lost}<em>{s.lost}</em>{/if}</span></button>
      {/each}
      <button class="more" onclick={undo}><ArrowLeft />Choose something else</button>
    </div>
  {:else}
  <label>
    <Search />
    <input {@attach focus} placeholder="Find a module" aria-label="Find a module" bind:value={query} oninput={searched} />
  </label>
  {#if !query && heads.length > 3}
    <nav aria-label="Go to">
      {#each heads as g}<button onclick={() => go(g)}>{g}</button>{/each}
    </nav>
  {/if}
  <div class="list" bind:this={list}>
    {#if says}<p>{says}</p>{/if}
    {#if there.length && !words.length}
      <small>Connected now</small>
      {#each there as w (w.c.from + w.c.to + w.c.port)}
        <div class="own now"><button class="way" onclick={() => look?.(w)}><Kind kind={w.kind} /><strong>{w.name}</strong><span>{w.socket}{w.c.off ? " · paused" : ""}</span></button><button class="forget word" onclick={() => loosen?.(w)}>Disconnect</button></div>
      {/each}
    {/if}
    {#if close_.length}
      <small>In the patch already</small>
      {#each close_ as w (w.c.from + w.c.to + w.c.port + (w.c.rows ?? ""))}
        <button class="way" data-way={w.id + "/" + w.c.port} onclick={() => take?.(w)}><Kind kind={w.kind} /><strong>{w.name}</strong><span>{w.socket}{#if w.instead.length}<em>takes the place of {w.instead.join(" and ")}</em>{:else if w.beside} · beside {w.beside} that {w.beside > 1 ? "are" : "is"} there{/if}</span></button>
      {/each}
      {#if near.length > close_.length}<button class="more" onclick={() => (every = true)}>Show all {near.length}</button>{/if}
    {/if}
    {#if heading && found.length && (close_.length || there.length)}<small class="fresh">Something new</small>{/if}
    {#if carried.length}
      <small>Portables</small>
      <div class="parts">
        {#each carried as c (c.it.id)}<button class={{ at: c === named }} title={c.blurb} onpointerenter={() => (about = c.blurb)} onfocus={() => (about = c.blurb)} onclick={() => carry?.(c.it)}>{c.name}</button>{/each}
      </div>
    {/if}
    {#if !heading && playing.length}
      <small>Ready to play</small>
      <div class="parts">
        {#each playing as p}<button class={{ at: p === named }} title={p.blurb} onpointerenter={() => (about = p.blurb)} onfocus={() => (about = p.blurb)} onclick={() => ready(p)}>{p.name}</button>{/each}
      </div>
    {/if}
    {#if !heading && seeing.length}
      <small>Ready to see</small>
      <div class="parts">
        {#each seeing as p}<button class={{ at: p === named }} title={p.blurb} onpointerenter={() => (about = p.blurb)} onfocus={() => (about = p.blurb)} onclick={() => see(p)}>{p.name}</button>{/each}
      </div>
    {/if}
    {#each found as m, i (m.type)}
      {#if i === 0 || found[i - 1].group !== m.group}<small data-head={m.group}>{m.group}</small>{/if}
      <button class={{ at: !named && i === index }} onclick={() => choose(m.type)} onpointermove={() => ((index = i), (moved = true), (about = m.hint))}>
        <i style:background={hue(m)}></i>
        <strong>{m.title}</strong>
        <span>{m.blurb}{#if words.length && because(m, words)}<em>{because(m, words)}</em>{/if}</span>
      </button>
    {/each}
    {#if !heading && kept.length}
      <small>Yours</small>
      {#each kept as b}
        <div class="own">
          <button onclick={() => insert(b)}>
            <i style:background="#e9e8f0"></i>
            <strong>{b.name}</strong>
            <span>{b.nodes.map((n) => modules[n.type]?.title).join(" · ")}</span>
          </button>
          <button class="forget" title={"Forget " + b.name} onclick={() => forget(b)}>×</button>
        </div>
      {/each}
    {/if}
    {#if unfit.length}
      <small>Does not fit here</small>
      {#each unfit as k (k.m.type)}
        <div class="unfit"><strong>{k.m.title}</strong><p>{k.why}</p>{#if k.try && offer(k.try)}<button class="more" onclick={() => choose(k.try!)}>Add {modules[k.try].title} instead</button>{/if}</div>
      {/each}
    {/if}
    {#if !found.length && !close_.length && !unfit.length && !((kept.length || carried.length || playing.length || seeing.length) && !heading)}<p>Nothing here by that name.</p>{/if}
  </div>
  {#if !heading && (playing.length || seeing.length)}<div class="about">{named?.blurb || about || "Point at something to read more. What is ready-made comes with its cables."}</div>{/if}
  {/if}
</div>

<style>
  .shade {
    position: absolute;
    inset: 0;
    z-index: 20;
  }
  .palette {
    position: absolute;
    z-index: 21;
    width: 336px;
    max-height: min(520px, calc(100% - 24px));
    display: flex;
    flex-direction: column;
    background: var(--panel);
    border: 2px solid var(--ink);
    font: 12px var(--ui);
    outline: none;
  }
  label {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 11px 12px;
    border-bottom: 1px solid var(--line);
    color: var(--sub);
  }
  input {
    flex: 1;
    background: none;
    outline: none;
    font: 13px var(--ui);
    color: var(--ink);
  }
  .list {
    overflow: auto;
    padding: 5px;
    overscroll-behavior: contain;
  }
  small {
    display: block;
    padding: 11px 8px 5px;
  }
  p {
    padding: 8px;
    color: var(--sub);
    line-height: 1.5;
  }
  button {
    width: 100%;
    display: grid;
    grid-template-columns: 7px auto;
    gap: 3px 10px;
    justify-content: start;
    justify-items: start;
    padding: 8px;
    white-space: normal;
    text-align: left;
    transition: none;
  }
  button.at {
    background: var(--rail);
  }
  strong {
    font: 750 15px var(--display);
  }
  span {
    grid-column: 2;
    font: 12px/1.4 var(--ui);
    color: var(--sub);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line);
  }
  nav button {
    width: auto;
    display: block;
    padding: 5px 8px;
    border: 1px solid var(--line);
    font: 12px var(--ui);
    color: var(--sub);
  }
  .about {
    padding: 9px 12px;
    min-height: 52px;
    flex-shrink: 0;
    border-top: 1px solid var(--line);
    line-height: 1.4;
    color: var(--sub);
  }
  @media (pointer: coarse) {
    nav button {
      padding: 10px;
    }
  }
  .parts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
    padding: 0 8px 6px;
  }
  .parts button {
    display: block;
    padding: 9px 10px;
    border: 1px solid var(--line);
    font: 600 12px var(--ui);
  }
  .parts button.at,
  .parts button:hover:hover,
  .parts button:focus-visible {
    background: var(--ink);
    color: var(--bg);
  }
  header {
    display: flex;
    align-items: center;
    height: auto;
    padding: 4px 4px 4px 12px;
    border-bottom: 1px solid var(--line);
  }
  header strong {
    flex: 1;
  }
  header button {
    width: auto;
    display: block;
    padding: 9px;
  }
  button.way {
    grid-template-columns: 16px auto;
  }
  .way > span:last-child {
    grid-column: 2;
  }
  .way:hover:hover,
  .way:focus-visible {
    background: var(--rail);
  }
  em {
    display: block;
    font-style: normal;
    color: var(--warn);
  }
  .more {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    width: auto;
    margin: 4px 8px;
    padding: 8px 10px;
    border: 1px solid var(--edge);
    font: 12px var(--ui);
  }
  .now .forget.word {
    width: auto;
    padding: 0 10px;
    font: 12px var(--ui);
    color: var(--sub);
  }
  .unfit {
    padding: 4px 8px 8px;
  }
  .unfit p {
    padding: 2px 0;
  }
  .unfit .more {
    margin: 4px 0;
  }
  @media (pointer: coarse) {
    .way,
    .more {
      min-height: 44px;
    }
    header button {
      padding: 13px;
    }
  }
  .own {
    display: flex;
  }
  .own .forget {
    width: 30px;
    display: block;
    text-align: center;
    font-size: 15px;
  }
</style>
