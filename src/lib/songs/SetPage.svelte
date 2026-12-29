<script lang="ts">
  // An album or a setlist: songs in an order. It points at them and never copies them, and the
  // same song can come twice with a different cue.
  import { onMount } from "svelte";
  import { ArrowDown, ArrowLeft, ArrowUp, GripVertical, Pencil, Play, Plus, Repeat, Search, Trash2, X } from "lucide-svelte";
  import { askName, askSure } from "../question.svelte";
  import { added, cued, placed, removed, renamedSet, withoutSet, withSet, type Setlist } from "./book";
  import { lasts, tempoOf } from "./facts";
  import { anything, dated, sought, type Row } from "./find";
  import { book, change, goTo, leaveSet, stage, tell, tried, untrash } from "./songs.svelte";
  let { set, rows, current, back, listen, song, gone }: { set: Setlist; rows: Row[]; current: string; back: () => void; listen: (id: string) => void; song: (id: string) => void; gone: () => void } = $props();
  const by = $derived(new Map(rows.map((r) => [r.id, r]))),
    here = $derived(stage()),
    long = $derived(set.entries.map((e) => by.get(e.song)?.facts.seconds)),
    all = $derived(long.length && long.every(Boolean) ? long.reduce<number>((a, b) => a + b!, 0) : 0);
  let query = $state(""),
    choosing = $state(false),
    list = $state<HTMLElement>()!;
  const found = $derived(choosing ? sought(rows.filter((r) => !r.said.trashed && !r.said.archived && (!r.example || query.trim())), { ...anything(), query }).slice(0, 30) : []);
  // --- a finger on the handle ------------------------------------------------------
  let held = $state<{ id: string; pointer: number; from: number; to: number; y: number; at: number }>();
  function grab(e: PointerEvent, id: string, from: number) {
    if (e.button) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    held = { id, pointer: e.pointerId, from, to: from, y: e.clientY, at: e.clientY };
  }
  function drag(e: PointerEvent) {
    if (held?.pointer !== e.pointerId) return;
    const mids = [...list.children].map((el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; });
    held.at = e.clientY;
    held.to = mids.filter((m, i) => i !== held!.from && m < e.clientY).length;
    const box = list.closest(".rows")?.getBoundingClientRect();
    if (box) list.closest(".rows")!.scrollBy(0, e.clientY < box.top + 40 ? -12 : e.clientY > box.bottom - 40 ? 12 : 0);
  }
  function drop(e: PointerEvent, take = true) {
    if (held?.pointer !== e.pointerId) return;
    const { id, from, to } = held;
    held = undefined;
    if (take && to !== from) void tried(() => change((b) => placed(b, set.id, id, to)));
  }
  async function step(id: string, to: number, what: string) {
    await tried(() => change((b) => placed(b, set.id, id, to)));
    // Safari gives no focus to what is pressed, and the button has moved with its song.
    list.querySelector<HTMLElement>(`[data-entry="${id}"] ${what}:not(:disabled)`)?.focus();
  }
  // --- cues are kept while they are written ---------------------------------------------
  const waiting = new Map<string, { cue: string; timer: ReturnType<typeof setTimeout> }>();
  // svelte-ignore state_referenced_locally
  const of = set.id;
  function cue(id: string, text: string) {
    clearTimeout(waiting.get(id)?.timer);
    waiting.set(id, { cue: text, timer: setTimeout(() => write(id), 600) });
  }
  function write(id: string) {
    const w = waiting.get(id);
    if (!w) return;
    clearTimeout(w.timer);
    waiting.delete(id);
    void tried(() => change((b) => cued(b, of, id, w.cue)));
  }
  onMount(() => () => [...waiting.keys()].forEach(write));
  async function named() {
    const n = await askName("Rename the set", set.name, { yes: "Rename" });
    if (n) await tried(() => change((b) => renamedSet(b, set.id, { name: n })));
  }
  async function away() {
    const was = JSON.parse(JSON.stringify(set)) as Setlist;
    if (!(await askSure(`Take away the set ${set.name}?`, "Only the list goes, with its order and cues. The songs stay where they are.", "Take it away", false))) return;
    if ((await tried(async () => (await change((b) => withoutSet(b, was.id)), true)))) tell(`The set ${was.name} is gone.`, () => change((b) => withSet(b, was))), back();
  }
  async function out(id: string, name: string) {
    const was = book().sets.find((s) => s.id === set.id)!;
    if (await tried(async () => (await change((b) => removed(b, set.id, id)), true))) tell(`${name} is out of the set. The project is still here.`, () => change((b) => ({ ...b, sets: b.sets.map((s) => (s.id === was.id ? was : s)) })));
  }
</script>

<div class="set">
  <button class="back" onclick={back}><ArrowLeft />Back to the list</button>
  <div class="line"><h2>{set.name}</h2><span class="grow"></span><button onclick={named}><Pencil />Rename</button><button onclick={away}><Trash2 />Take away</button></div>
  <p>{set.entries.length} {set.entries.length === 1 ? "song" : "songs"}{all ? ` · ${lasts(all)} in all` : ""}. Opening one stops the music, and nothing starts before you press Play. In front of the studio, beside the name of the project, are the ways to the one before and the next.</p>
  {#if here?.set.id === set.id}<p class="now">You are at number {here.at + 1}.{here.after ? ` Next is ${by.get(here.after.song)?.name ?? here.after.name}.` : " It is the last one."} <button class="link" onclick={() => tried(leaveSet)}>Leave the set</button></p>{/if}
  <ol bind:this={list}>
    {#each set.entries as e, i (e.id)}
      {const r = $derived(by.get(e.song))}
      {const off = $derived(!r || !!r.said.trashed)}
      <li data-entry={e.id} class={{ off, held: held?.id === e.id, over: held && held.id !== e.id && (held.to > held.from ? i === held.to : i === held.to), under: held && held.to > held.from, on: here?.entry.id === e.id }} style:transform={held?.id === e.id ? `translateY(${held.at - held.y}px)` : undefined}>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <span class="grip" title="Drag it to another place" onpointerdown={(v) => grab(v, e.id, i)} onpointermove={drag} onpointerup={(v) => drop(v)} onpointercancel={(v) => drop(v, false)}><GripVertical /></span>
        <span class="nr">{i + 1}</span>
        <div class="said">
          <button class="title" disabled={!r} onclick={() => song(e.song)}><b>{r?.name ?? (e.name || "A song")}</b><small>{!r ? "Deleted. Its place is kept" : r.said.trashed ? "In the trash" : [tempoOf(r.facts), r.facts.seconds ? lasts(r.facts.seconds) : "", r.said.status, e.song === current ? "open now" : ""].filter(Boolean).join(" · ")}</small></button>
          <input value={e.cue} maxlength="1000" placeholder="Cue: how it begins, what to remember" aria-label={`Cue for number ${i + 1}, ${r?.name ?? e.name}`} oninput={(v) => cue(e.id, v.currentTarget.value)} onchange={() => write(e.id)} />
        </div>
        <div class="acts">
          {#if r?.said.trashed}<button class="bordered" onclick={() => tried(() => untrash([r!.id]))}>Bring it back</button>
          {:else if r}<button class="bordered" onclick={async () => { await tried(() => goTo(set.id, e.id)); if (stage()?.entry.id === e.id) gone(); }}>Open</button><button aria-label={`Preview ${r.name}`} title="Preview" onclick={() => listen(r!.id)}><Play /></button>{/if}
          <button class="up" aria-label={`Move number ${i + 1} up`} title="Up" disabled={!i} onclick={() => step(e.id, i - 1, ".up")}><ArrowUp /></button>
          <button class="down" aria-label={`Move number ${i + 1} down`} title="Down" disabled={i === set.entries.length - 1} onclick={() => step(e.id, i + 1, ".down")}><ArrowDown /></button>
          {#if r && !off}<button aria-label={`Play ${r.name} once more later in the set`} title="Once more, last in the set, with a cue of its own" onclick={() => tried(() => change((b) => added(b, set.id, [r!])))}><Repeat /></button>{/if}
          <button aria-label={`Take number ${i + 1} out of the set`} title="Take it out of the set" onclick={() => out(e.id, r?.name ?? e.name)}><X /></button>
        </div>
      </li>
    {/each}
  </ol>
  {#if choosing}
    <div class="choose">
      <!-- svelte-ignore a11y_autofocus -->
      <label><Search /><input type="search" placeholder="Find a song to add" aria-label="Find a song to add" bind:value={query} autofocus={!matchMedia("(pointer: coarse)").matches} /></label>
      <div class="found">{#each found as r (r.id)}<button onclick={() => tried(() => change((b) => added(b, set.id, [r])))}><Plus /><span><b>{r.name}</b><small>{[dated(r), tempoOf(r.facts), r.folder].filter(Boolean).join(" · ")}</small></span></button>{/each}{#if !found.length}<p>No project answers to that.</p>{/if}</div>
      <button class="bordered" onclick={() => ((choosing = false), (query = ""))}>Done</button>
    </div>
  {:else}<button class="bordered more" onclick={() => (choosing = true)}><Plus />Add songs</button>{/if}
</div>

<style>
  .set {
    display: grid;
    gap: 12px;
    max-width: 820px;
  }
  .back {
    justify-self: start;
    min-height: 40px;
    margin-left: -8px;
  }
  .line button {
    min-height: 42px;
  }
  .line {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  h2 {
    font: 850 28px/1.1 var(--display);
    overflow-wrap: anywhere;
  }
  .grow {
    flex: 1;
  }
  p,
  small {
    color: var(--sub);
    line-height: 1.5;
  }
  .now {
    color: var(--ink);
  }
  ol {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 0;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  li.on {
    box-shadow: inset 4px 0 var(--accent);
  }
  li.held {
    position: relative;
    z-index: 2;
    outline: 2px solid var(--ink);
  }
  li.over {
    box-shadow: 0 -3px var(--accent);
  }
  li.over.under {
    box-shadow: 0 3px var(--accent);
  }
  li.off .title {
    opacity: 0.6;
  }
  .grip {
    display: grid;
    place-items: center;
    flex: none;
    width: 40px;
    height: 48px;
    color: var(--faint);
    cursor: grab;
    touch-action: none;
  }
  .nr {
    flex: none;
    width: 26px;
    font: 750 16px/1 var(--display);
  }
  .said {
    display: grid;
    flex: 1;
    gap: 3px;
    min-width: 0;
  }
  .title {
    display: grid;
    justify-content: start;
    justify-items: start;
    justify-self: start;
    gap: 0;
    padding: 2px 6px;
    text-align: left;
    white-space: normal;
  }
  b {
    font-weight: 650;
    font-size: 13.5px;
    overflow-wrap: anywhere;
  }
  .said input {
    min-width: 0;
    height: 34px;
    padding: 0 6px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 16px var(--ui);
  }
  @media (pointer: fine) {
    .said input {
      font-size: 12.5px;
    }
  }
  .acts {
    display: flex;
    flex: none;
  }
  .acts button {
    min-width: 40px;
    min-height: 44px;
  }
  .more {
    justify-self: start;
    min-height: 44px;
  }
  .choose {
    display: grid;
    gap: 8px;
    padding: 10px;
    border: 1px solid var(--edge);
  }
  .choose label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    background: var(--lift);
  }
  .choose input {
    flex: 1;
    min-width: 0;
    height: 42px;
    color: var(--ink);
    background: none;
    border: 0;
    outline: none;
    font: 16px var(--ui);
  }
  .found {
    max-height: 260px;
    overflow: auto;
  }
  .found button {
    width: 100%;
    min-height: 46px;
    justify-content: start;
    text-align: left;
  }
  .found span {
    display: grid;
    min-width: 0;
  }
  .link {
    display: inline;
    padding: 0;
    color: var(--ink);
    text-decoration: underline;
  }
  @media (max-width: 760px) {
    li {
      flex-wrap: wrap;
    }
    .acts {
      margin-left: 66px;
    }
  }
</style>
