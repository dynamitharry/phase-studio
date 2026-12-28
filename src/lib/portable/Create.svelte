<script lang="ts">
  // The front door. An instrument begins from a template, from what is in the patch
  // or from nothing, and until somebody presses Create the patch is as it was.
  import { onMount, untrack } from "svelte";
  import { History, ArrowLeft, ArrowRight, Blocks, Copy, Hand, Music, Play, Plus, Square, Waves } from "lucide-svelte";
  import type { Patch } from "../patch/graph";
  import { find, title } from "../patch/graph";
  import { playable } from "../patch/hand";
  import { moduleOf } from "../patch/modules";
  import { scope } from "../patch/sound/preview";
  import { audition } from "./audition.svelte";
  import { drafts, type View } from "./drafts";
  import Machine from "./Machine.svelte";
  import Mini from "./Mini.svelte";
  import { dialsOf, groupOf, packed, pedal, says, turnedTo, valueOf, type Portable } from "./portable";
  import { factory } from "./shelf";
  import { made as makeOf, planned, type Fate, type Fates, type Stop, type Test } from "./signal";
  import { copied, empty, templates } from "./templates";
  import { withKnobs } from "./propose";
  let { graph, chosen = [], back: home = "Patch", close, begun, commit }: {
    graph: Patch;
    /** What is chosen in the patch. With something chosen it begins there. */
    chosen?: string[];
    back?: string;
    close: () => void;
    /** A new instrument that is not in the patch. */
    begun: (it: Portable, view: View) => void;
    /** The patch with these in a case. */
    commit: (next: Patch, id: string) => void;
  } = $props();
  const waiting = drafts();
  // svelte-ignore state_referenced_locally
  let step = $state<"start" | "preview" | "inside">(chosen.length ? "inside" : "start"),
    // svelte-ignore state_referenced_locally
    seeds = $state.raw(chosen),
    fates = $state.raw<Fates>({}),
    whole = $state(true),
    name = $state(""),
    named = $state(false),
    looked = $state.raw<Portable>(),
    says_ = $state(""),
    hearing = $state.raw<Portable>(),
    root: HTMLElement;
  const sources = $derived(playable(graph).map((n) => ({ n, plan: planned(graph, [n.id]), group: graph.groups?.find((g) => g.members.includes(n.id)) })));
  const plan = $derived(planned(graph, seeds, fates, whole));
  /** The one that names it: what makes the sound, if there is one. */
  const lead = $derived(find(graph, plan.sound.find((k) => k.role === "source" && k.fate !== "out")?.id ?? seeds[0] ?? ""));
  const called = $derived(name.trim().slice(0, 40) || (lead ? title(lead) : "Instrument"));
  const result = $derived.by(() => {
    if (step !== "inside") return;
    const made = makeOf(graph, plan, called);
    return made && { ...made, patch: withKnobs(made.patch, made.id) };
  });
  const proposal = $derived(result && packed(result.patch, result.id));
  const shown = $derived(step === "inside" ? proposal : step === "preview" ? looked : undefined);
  const ear = scope();
  const listen = audition(() => shown ?? hearing);
  const factoryOnes = factory.map((f) => ({ blurb: f.blurb, it: f.make() }));
  const starts = templates.map((t) => ({ ...t, it: t.make() }));
  onMount(() => {
    ear.on([]);
    root.focus({ preventScroll: true });
    return () => (listen.end(), ear.off());
  });
  // Another screen begins at its top, and without the sound of the one before.
  $effect(() => {
    void step;
    untrack(() => (listen.end(), root?.querySelector(".scroll")?.scrollTo(0, 0)));
  });
  function hear(it: Portable) {
    if (listen.on && hearing === it) return listen.stop();
    listen.stop();
    hearing = it;
    listen.start();
  }
  function look(it: Portable, text: string) {
    looked = it;
    says_ = text;
    name = "";
    step = "preview";
  }
  function from(ids: string[]) {
    seeds = ids;
    fates = {};
    whole = true;
    name = "";
    step = "inside";
  }
  const partOf = (id: string) => { const made = makeOf(graph, planned(graph, [id]), title(find(graph, id)!)); return made && packed(made.patch, made.id); };
  const heardParts = new Map<string, Portable>();
  function hearPart(id: string) {
    const it = heardParts.get(id) ?? partOf(id);
    if (it) (heardParts.set(id, it), hear(it));
  }
  const set = (k: Stop, fate: Fate) => (fates = { ...fates, [k.id]: fate });
  const tick = (k: Stop, on: boolean) => set(k, on ? (k.can.includes("in") ? "in" : "copy") : "out");
  const all = $derived([...plan.sound, ...plan.around]);
  /** What the patch will be like afterwards, in words. */
  const changes = $derived.by(() => {
    const inside = all.filter((k) => k.fate !== "out"),
      copies = all.filter((k) => k.fate === "copy");
    return [
      `${inside.length} ${inside.length === 1 ? "module becomes" : "modules become"} one instrument, ${called}, in the same place in the patch.`,
      ...copies.map((k) => `${k.name} is copied. ${k.shared.length ? k.shared.join(" and ") + (k.shared.length > 1 ? " keep" : " keeps") + " the first one." : "The first one stays where it is."}`),
      plan.ends.length ? `Its sound goes on to ${plan.ends.join(" and ")}, as loud as before.` : "",
      copies.length ? "" : "No cable is changed.",
      "One Undo puts everything back.",
    ].filter(Boolean);
  });
  function create() {
    listen.end();
    if (step === "inside" && result) commit(result.patch, result.id);
    else if (looked) {
      const to = name.trim().slice(0, 40);
      begun(to ? { ...looked, name: to, patch: { ...looked.patch, groups: looked.patch.groups!.map((g, i) => (i ? g : { ...g, name: to, ...(g.look?.case ? { look: { ...g.look, case: { ...g.look.case, parts: g.look.case.parts.map((k) => (k.type === "label" && k.label === looked!.name ? { ...k, label: to } : k)) } } } : {}) })) } } : looked, "play");
    }
  }
  function goBack() {
    if (step === "start") return close();
    step = "start";
  }
  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    goBack();
  }
  const turn = (node: string, more: Record<string, any>) => {
    // A knob on the proposal turns only what is heard here. In the patch nothing moves.
    if (step === "preview" && looked) looked = { ...looked, patch: { ...looked.patch, nodes: looked.patch.nodes.map((n) => (n.id === node ? { ...n, values: { ...n.values, ...more } } : n)) } };
  };
  const tests: [Test, string][] = [["pluck", "Plucks"], ["drums", "Drums"], ["none", "Nothing"]];
</script>

<svelte:window onkeydown={keys} />

{#snippet hearable(on: boolean, press: () => void, what: string)}
  <button class={["hear", { on }]} aria-pressed={on} aria-label={(on ? "Stop " : "Listen to ") + what} onclick={press}>{#if on}<Square />Stop{:else}<Play />Listen{/if}</button>
{/snippet}
{#snippet stop(k: Stop)}
  <li class={["stop", k.fate]} data-stop={k.name}>
    <label>
      <input type="checkbox" checked={k.fate !== "out"} disabled={k.can.length === 1} onchange={(e) => tick(k, e.currentTarget.checked)} />
      <span class="what"><b>{k.name}</b><small>{k.kind === k.name ? "" : k.kind}{k.does ? (k.kind === k.name ? "" : ", ") + k.does : ""}</small></span>
    </label>
    {#if k.fate === "copy"}<span class="badge">a copy</span>{:else if k.fate === "out"}<span class="badge off">outside</span>{/if}
    {#if k.why}<p>{k.why}</p>{/if}
    {#if k.can.includes("copy")}
      <div class="ways" role="group" aria-label={"What to do with " + k.name}>
        {#if k.can.includes("in")}<button aria-pressed={k.fate === "in"} onclick={() => set(k, "in")}>Take it in</button>{/if}
        <button aria-pressed={k.fate === "copy"} onclick={() => set(k, "copy")}>Take a copy</button>
        <button aria-pressed={k.fate === "out"} onclick={() => set(k, "out")}>{k.role === "moves" || k.role === "notes" ? "Leave it outside, cabled" : "Leave it outside"}</button>
      </div>
    {/if}
  </li>
{/snippet}

<section class="create" aria-label="Create a portable" bind:this={root} tabindex="-1">
  <header>
    <button class="back" onclick={goBack}><ArrowLeft />{step === "start" ? home : "Back"}</button>
    <h2>{step === "start" ? "Create a portable" : step === "inside" ? "What goes in the case" : (looked?.name ?? "")}</h2>
    <span class="grow"></span>
    {#if step !== "start"}
      {#if shown && pedal(shown.patch, groupOf(shown.patch))}
        <div class="seg" role="group" aria-label="Test sound">{#each tests as [k, says] (k)}<button aria-pressed={listen.test === k} onclick={() => (listen.test = k)}>{says}</button>{/each}</div>
      {/if}
      {@render hearable(listen.on, () => listen.toggle(), "it")}
      <button onclick={close}>Cancel</button>
      <button class="strong" disabled={step === "inside" && !result} onclick={create}>Create</button>
    {:else}<button onclick={close}>Cancel</button>{/if}
  </header>
  {#if step === "start"}
    <div class="scroll start">
      {#if waiting.length}
        <section aria-labelledby="create-d">
          <h3 id="create-d"><History />Go on with a draft</h3>
          <div class="chips">{#each waiting as d (d.it.id)}<button class="bordered" aria-label={"Go on with " + d.it.name} onclick={() => (listen.end(), begun(d.it, d.view))}><Mini look={groupOf(d.it.patch).look} />{d.it.name}</button>{/each}</div>
        </section>
      {/if}
      <section aria-labelledby="create-a">
        <h3 id="create-a"><Blocks />From a template</h3>
        <p>Ready to play, and yours to change.</p>
        <div class="cards">
          {#each starts as t (t.id)}
            <div class="card">
              <button class="open" aria-label={t.title} onclick={() => look(t.it, t.says)}><Mini look={groupOf(t.it.patch).look} /><b>{t.title}</b><span>{t.says}</span><small>{t.has}</small></button>
              {@render hearable(listen.on && hearing === t.it, () => hear(t.it), t.title)}
            </div>
          {/each}
        </div>
      </section>
      <div class="two">
        <section aria-labelledby="create-b">
          <h3 id="create-b"><Waves />From Patch</h3>
          <p>{sources.length ? "Choose what makes the sound. You see everything it goes through before anything is made." : "There is nothing in the patch that makes a sound yet."}</p>
          <ul class="sources">
            {#each sources as s (s.n.id)}
              <li>
                <button class="open" aria-label={"Use " + title(s.n)} onclick={() => ((named = true), from([s.n.id]))}><b>{title(s.n)}</b><span>{moduleOf(s.n).title}{s.plan.sound.length > 1 ? " through " + s.plan.sound.slice(1).map((k) => k.name).join(", ") : ""}{s.group ? ", in " + s.group.name : ""}</span></button>
                {@render hearable(listen.on && hearing === heardParts.get(s.n.id), () => hearPart(s.n.id), title(s.n))}
              </li>
            {/each}
          </ul>
        </section>
        <section aria-labelledby="create-c">
          <h3 id="create-c"><Plus />Blank</h3>
          <p>An empty case. You put in one module at a time, and are told what is still missing.</p>
          <button class="bordered wide" onclick={() => (listen.end(), begun(empty(), "build"))}><Plus />Begin with an empty case</button>
          <h3><Copy />A copy of one from Phase</h3>
          <p>Take it apart and change it. The one on the shelf stays as it is.</p>
          <div class="chips">{#each factoryOnes as f (f.it.id)}<button class="bordered" title={f.blurb} aria-label={"Copy " + f.it.name} onclick={() => look(copied(f.it), f.blurb)}><Mini look={groupOf(f.it.patch).look} />{f.it.name}</button>{/each}</div>
        </section>
      </div>
    </div>
  {:else}
    <div class={["split", { alone: step === "preview" }]}>
      {#if step === "inside"}
        <div class="scroll plan" role="group" aria-label="Modules">
          <div class="seg" role="group" aria-label="How much">
            <button aria-pressed={whole && !Object.keys(fates).length} onclick={() => ((whole = true), (fates = {}))}>Select signal chain</button>
            <button aria-pressed={!whole && !Object.keys(fates).length} onclick={() => ((whole = false), (fates = {}))}>Selected only</button>
          </div>
          <h3><Waves />The sound<small>in the order it goes</small></h3>
          <ol class="sound">{#each plan.sound as k (k.id)}{@render stop(k)}{/each}</ol>
          {#if plan.ends.length}<p class="ends"><ArrowRight />Then on to {plan.ends.join(" and ")}</p>{/if}
          {#if plan.around.some((k) => k.role === "moves")}<h3 class="mod"><Hand />Movement</h3><ul class="mods">{#each plan.around.filter((k) => k.role === "moves") as k (k.id)}{@render stop(k)}{/each}</ul>{/if}
          {#if plan.around.some((k) => k.role !== "moves")}<h3 class="ext"><Music />Notes and sound from outside</h3><ul class="exts">{#each plan.around.filter((k) => k.role !== "moves") as k (k.id)}{@render stop(k)}{/each}</ul>{/if}
          {#if plan.stays.length}<h3>Stays in the patch</h3>{#each plan.stays as s}<p>{s}</p>{/each}{/if}
          <h3>What changes in the patch</h3>
          {#if plan.wrong}<p class="wrong" role="alert">{plan.wrong}</p>{:else}<ul class="changes">{#each changes as c}<li>{c}</li>{/each}</ul>{/if}
        </div>
      {/if}
      <div class="table">
        <div class="spot">
          {#if shown}
            {const g = $derived(groupOf(shown.patch))}
            <Machine p={shown.patch} {g} dials={dialsOf(shown.patch, g)} hands={listen.hands} at={(d) => turnedTo(d)} says={(d, u) => says(d, valueOf(d, u))} turn={(d, u) => turn(d.node, { [d.key]: valueOf(d, u) })} time={() => -1} loud={() => ear.read().loud * 2.5} typing />
          {:else}<p class="none">{plan.wrong}</p>{/if}
        </div>
        <div class="foot">
          <label>Name<input maxlength="40" bind:value={name} placeholder={step === "inside" ? called : looked?.name} aria-label="Name" /></label>
          <small>{step === "preview" ? says_ : "It sounds like this with nothing around it. Play the keys, or press Listen."} The name can wait.</small>
        </div>
      </div>
    </div>
  {/if}
</section>

<style>
  header button { flex: none; min-width: 44px; }
  .create { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; background: var(--bg); font: 13px var(--ui); outline: none; }
  header { flex: none; gap: 6px; height: 50px; padding: 0 8px 0 0; }
  header button { flex: none; min-height: 40px; padding: 8px 12px; }
  header .back { height: 100%; padding: 0 16px; border-right: 1px solid var(--line); }
  h2 { flex: 0 1 auto; min-width: 0; margin: 0 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 750 19px/1.1 var(--display); color: var(--ink); }
  .grow { flex: 1; }
  .strong, .strong:hover:hover { color: var(--bg); background: var(--accent); font-weight: 650; }
  .scroll { overflow: auto; overscroll-behavior: contain; }
  .start { flex: 1; display: grid; align-content: start; gap: 26px; padding: 22px clamp(14px, 3vw, 40px) 40px; }
  h3 { display: flex; align-items: center; gap: 9px; margin: 0; font: 750 17px/1.2 var(--display); color: var(--ink); }
  h3 small { font: 12px var(--ui); color: var(--sub); }
  p { margin: 5px 0 12px; line-height: 1.5; color: var(--soft); }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
  .card { display: flex; flex-direction: column; border: 1px solid var(--line); background: var(--panel); }
  .card .open { flex: 1; display: grid; justify-items: start; align-content: start; gap: 8px; padding: 16px; text-align: left; white-space: normal; --mini: 120px; }
  .card b { font: 750 18px/1.1 var(--display); color: var(--ink); }
  .card span, .sources span { line-height: 1.45; color: var(--soft); }
  .card small { line-height: 1.4; color: var(--sub); }
  .hear { min-height: 44px; gap: 8px; }
  .hear.on, .hear.on:hover:hover { color: var(--bg); background: var(--accent); }
  .card .hear { border-top: 1px solid var(--line); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
  .sources { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .sources li { display: flex; border: 1px solid var(--line); background: var(--panel); }
  .sources .open { flex: 1; display: grid; justify-content: start; justify-items: start; gap: 3px; min-width: 0; min-height: 52px; padding: 9px 14px; text-align: left; white-space: normal; }
  .sources b { font: 700 15px/1.15 var(--display); color: var(--ink); }
  .sources .hear { flex: none; width: 96px; border-left: 1px solid var(--line); }
  .bordered { min-height: 44px; border: 1px solid var(--edge); }
  .wide { width: 100%; margin-bottom: 24px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; --mini: 40px; }
  .split { flex: 1; display: flex; min-height: 0; }
  .plan { flex: none; width: min(46%, 470px); padding: 16px 18px 40px; border-right: 1px solid var(--line); background: var(--panel); }
  .plan h3 { margin: 20px 0 8px; font-size: 15px; }
  .seg { display: flex; border: 1px solid var(--edge); }
  .seg button { flex: 1; min-height: 40px; }
  .seg button[aria-pressed="true"], .ways button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  ol, .plan ul { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
  .stop { position: relative; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 10px; padding: 4px 10px; border: 1px solid var(--line); border-bottom-width: 0; border-left: 4px solid var(--accent); background: var(--bg); }
  .stop:last-child { border-bottom-width: 1px; }
  .mods .stop { border-left: 4px dashed var(--good); }
  .exts .stop { border-left: 4px dotted var(--warn); }
  .stop.out { background: none; }
  .stop.out b { color: var(--sub); }
  .stop label { display: flex; align-items: center; gap: 13px; min-height: 46px; cursor: pointer; }
  .stop input { flex: none; width: 21px; height: 21px; accent-color: var(--accent); }
  .what { display: grid; gap: 2px; }
  .what b { font: 700 15px/1.15 var(--display); color: var(--ink); }
  .what small { color: var(--sub); line-height: 1.35; }
  .badge { padding: 3px 8px; border: 1px solid var(--good); font: 11px var(--ui); color: var(--good); }
  .badge.off { border-color: var(--edge); color: var(--sub); }
  .stop p { grid-column: 1 / -1; margin: 0 0 8px 34px; font-size: 12px; }
  .ways { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 9px 34px; }
  .ways button { min-height: 38px; border: 1px solid var(--line); }
  .ends { display: flex; align-items: center; gap: 8px; margin: 8px 0 0 12px; }
  .changes li { padding: 3px 0 3px 14px; line-height: 1.45; color: var(--soft); text-indent: -10px; }
  .changes li::before { content: "·"; margin-right: 7px; color: var(--accent); }
  .wrong { color: var(--warn); }
  .table { flex: 1; display: flex; flex-direction: column; min-width: 0; background: radial-gradient(ellipse 60% 55% at 50% 45%, color-mix(in srgb, var(--accent) 17%, var(--bg)), var(--bg)); }
  .spot { position: relative; flex: 1; min-height: 0; padding: 14px; }
  .none { padding: 40px; text-align: center; }
  .foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; height: auto; padding: 10px 16px 14px; border-top: 1px solid var(--line); background: var(--panel); }
  .foot label { display: flex; align-items: center; gap: 10px; }
  .foot input { width: 210px; min-height: 40px; padding: 6px 10px; font: 650 16px var(--ui); color: var(--ink); background: var(--bg); border: 1px solid var(--edge); }
  .foot small { flex: 1; min-width: 200px; line-height: 1.45; color: var(--soft); }
  @media (max-width: 760px) { .two { grid-template-columns: 1fr; } }
</style>
