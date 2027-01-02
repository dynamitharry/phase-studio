<script lang="ts">
  // A phrase bent by hand, seen and listened to here before it goes anywhere. What is marked is
  // what changes, and what is pinned never does.
  import { bends, bent, isStraight, longOf, moved, moves, roleOf, straight, type Area, type Bend } from "$lib/together/shape";
  import type { Change } from "$lib/together/score";
  import type { Source } from "$lib/together/wire";
  let { source, d, area, off, marking = $bindable(), draft = $bindable(), clear, write, shut }: { source: Source; /** As the song has it. */ d: Record<string, any>; area: Area; off: boolean; marking: "" | "area" | "pin"; /** What it would be. Nothing is sent. */ draft: Change[] | undefined; clear: () => void; write: (c: Change[]) => void; shut: () => void } = $props();
  let b = $state<Bend>(straight(1 + Math.floor(Math.random() * 1e6))), move = $state("");
  const can = $derived(bends[source.type] ?? []), long = $derived(longOf(source.type, d)), some = $derived(area.from > 0 || area.to < long), role = $derived(roleOf(source.type, source.tune)), steps = $derived(source.type === "steps" || source.type === "kept" || source.type === "drums" || source.type === "pads");
  // It follows what is marked and what the song has, for as long as it is not used.
  $effect(() => { draft = move ? moved(source.type, d, move, area, source.tune) : isStraight(b) ? undefined : bent(source.type, d, $state.snapshot(b), area, source.tune); });
  const turn = (k: keyof Bend, v: number) => { move = "", (b = { ...b, [k]: v }); };
  const again = () => (b = { ...straight(1 + Math.floor(Math.random() * 1e6)) });
  function use() { if (draft?.length) write(draft); move = "", again(), shut(); }
  const says: Record<string, [name: string, min: number, max: number, step: number, show: (v: number) => string]> = {
    density: ["Notes", -1, 1, 0.05, (v) => (v ? (v < 0 ? "fewer" : "more") : "as it is")], register: ["Height", -7, 7, 1, (v) => (v ? (v > 0 ? "+" : "") + v : "as it is")],
    rhythm: ["Time", 0, 1, 0.05, (v) => (v ? Math.round(v * 100) + "%" : "as it is")], notes: ["Melody", 0, 1, 0.05, (v) => (v ? Math.round(v * 100) + "%" : "as it is")], chance: ["Chance", 0.1, 1, 0.05, (v) => (v < 1 ? Math.round(v * 100) + "%" : "always")],
  };
</script>

<section class="shape" aria-label="Shape the phrase">
  {#if steps || source.type === "chords"}
    <div class="tools" role="group" aria-label="What it is for">
      {#if steps}<button class={{ on: marking === "area" }} aria-pressed={marking === "area"} onclick={() => (marking = marking === "area" ? "" : "area")}>Mark steps</button>{/if}<button class={{ on: marking === "pin" }} aria-pressed={marking === "pin"} onclick={() => (marking = marking === "pin" ? "" : "pin")}>Pin</button><button disabled={!some && !area.pins.size} onclick={clear}>Everything</button>
    </div>
    <p class="where" role="status">{marking === "area" ? "Drag across the steps that may change." : marking === "pin" ? "Tap what has to stay as it is." : `${some ? `Steps ${area.from + 1} to ${area.to} change` : "All of it may change"}${area.pins.size ? `, and ${area.pins.size} pinned ${area.pins.size > 1 ? "places stay" : "place stays"}` : ""}.`}</p>
  {/if}
  <div class="tools wrap" role="group" aria-label="Moves">{#each moves[role] as [id, name, text] (id)}{#if steps || source.type === "chords"}<button class={{ on: move === id }} title={text} aria-pressed={move === id} disabled={off} onclick={() => { again(); move = move === id ? "" : id; }}>{name}</button>{/if}{/each}</div>
  {#each can as k (k)}{const [name, min, max, step, show] = says[k]}
    <label class="set"><span>{name}<b>{show(b[k])}</b></span><input type="range" {min} {max} {step} value={b[k]} disabled={off} aria-label={name} oninput={(e) => turn(k, +e.currentTarget.value)} /></label>{/each}
  <div class="tools ends">
    <button class="go" disabled={off || !draft?.length} onclick={use}>Use it</button>
    <button disabled={off || (!b.density && !b.rhythm && !b.notes)} onclick={() => (b = { ...b, seed: b.seed + 1 })}>Another</button>
    <button onclick={() => { move = "", again(), shut(); }}>{draft?.length ? "Leave it" : "Close"}</button>
  </div>
  {#if draft?.length}<p class="tip" role="status">Nobody hears this yet. Listen to it here, or use it, and take it back with one Undo.</p>{/if}
</section>
