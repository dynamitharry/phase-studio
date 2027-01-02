<script lang="ts">
  // Where in the song somebody is, which variation each section has, and what a change is for.
  import { SLOTS, type To } from "$lib/together/wire";
  import type { Pen } from "./pen.svelte";
  let { pen, left, playing }: { pen: Pen; /** Bars until a time of the clock. */ left: (at: number) => number | undefined; playing: boolean } = $props();
  const yours = $derived(pen.yours!), form = $derived(yours.form), on = $derived(yours.on), letter = $derived(pen.letter), sec = $derived(pen.sec),
    name = $derived(form?.[sec].name ?? ""), many = $derived(form?.filter((f) => f.name === name).length ?? 0),
    /** The first of two with the same name is the first. */
    called = (i: number) => { const all = form!.flatMap((f, k) => (f.name === form![i].name ? [k] : [])); return form![i].name + (all.length > 1 ? " " + (all.indexOf(i) + 1) : ""); },
    list = (all: number[]) => { const n = all.map(called); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n.at(-1) : (n[0] ?? ""); },
    hits = $derived(pen.hits), heardIn = $derived(form ? form.flatMap((_, i) => (pen.letterAt(i) === letter ? [i] : [])) : []);
  const wait = (at: number) => { const v = left(at); return v === undefined ? "a moment" : v < 1 ? (v * 4 < 1 ? "less than a beat" : Math.ceil(v * 4) + " beats") : v.toFixed(1) + " bars"; };
  const to = (how: To[1]): To => [sec, how, name];
  function tap(s: (typeof SLOTS)[number]) {
    if (!yours.slots.includes(s)) pen.slot(s, "copy");
    else if (!form && s === on) pen.awake();
    else pen.look(s);
  }
</script>

{#if form}
  <div class="form" role="group" aria-label="Sections">
    {#each form as f, i (i)}<button class={{ on: !pen.asleep && sec === i, plays: playing && yours.at === i, hit: hits.includes(i), waits: yours.once?.section === i }} style:flex-grow={f.bars} aria-pressed={!pen.asleep && sec === i} aria-label={`${called(i)} has ${pen.letterAt(i)}${playing && yours.at === i ? ", plays now" : ""}`} onclick={() => pen.section(i)}><b>{f.name}</b><small>{pen.letterAt(i)}</small></button>{/each}
  </div>
  {#if !pen.asleep}
    <div class="tools reach" role="group" aria-label="What a change is for">
      <button class={{ on: pen.reach === "here" }} aria-pressed={pen.reach === "here"} onclick={() => (pen.reach = "here")}>Only here</button>{#if many > 1}<button class={{ on: pen.reach === "every" }} aria-pressed={pen.reach === "every"} onclick={() => (pen.reach = "every")}>Every {name}</button>{/if}<button class={{ on: pen.reach === "all" }} aria-pressed={pen.reach === "all"} onclick={() => (pen.reach = "all")}>Wherever {letter} is</button>{#if pen.pinned !== undefined}<button class="follow" onclick={() => pen.section()}>Follow</button>{/if}
    </div>
    <p class="where" role="status">What you change is heard in {list(hits)}.</p>
  {/if}
{/if}
{#if pen.asleep}<p class="aside">This is {letter}. {!form ? "It does not play now, and nobody hears what you do." : heardIn.length ? `It is heard in ${list(heardIn)}.` : "No section has it, and nobody hears what you do."} <button onclick={() => (form ? pen.section(pen.pinned) : pen.awake())}>Back to {form ? name : on}</button></p>{/if}
<div class="tools slots" role="group" aria-label="Variations">
  {#each SLOTS as s (s)}
    {const has = $derived(yours.slots.includes(s)), plays = $derived(pen.letterAt(yours.at ?? 0) === s)}
    <button class={{ on: letter === s, plays, next: yours.next?.slot === s || yours.once?.slot === s, none: !has }} aria-label={has ? (plays ? `${s}, plays now` : `Look at ${s}`) : `Copy ${letter} to ${s}`} onclick={() => tap(s)}>{has ? s : "+" + s}</button>
  {/each}
  {#if yours.once}<button class="wide on" onclick={() => pen.slot(on, "go")}>{yours.once.begun ? `${yours.once.slot} plays in ${called(yours.once.section)}, this time only` : `${yours.once.slot} in ${called(yours.once.section)}, once, in ${wait(yours.once.at)}`}. Stop it</button>
  {:else if yours.next}<button class="wide on" onclick={() => pen.slot(on, "go")}>{yours.next.slot} begins in {wait(yours.next.at)}. Stop it</button>
  {:else if pen.asleep && !form}<button class="wide go" onclick={() => pen.slot(letter, "go")}>Play {letter} next time round</button>{/if}
</div>
{#if pen.asleep && form && !yours.once && !yours.next}
  <div class="tools launch" role="group" aria-label={"Play " + letter}>
    <button class="go" disabled={!playing || pen.letterAt(sec) === letter} onclick={() => pen.slot(letter, "once", to(many > 1 ? "every" : "here"))}>Next {name} only</button>
    <button disabled={pen.letterAt(sec) === letter} onclick={() => pen.slot(letter, "place", to("here"))}>Give it to {called(sec)}</button>
    {#if letter !== on}<button onclick={() => pen.slot(letter, "go")}>Everywhere else too</button>{/if}
  </div>
{/if}
