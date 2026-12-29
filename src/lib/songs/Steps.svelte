<script lang="ts">
  // Where in a set the open song is, and the way to the next one.
  import { ChevronLeft, ChevronRight } from "lucide-svelte";
  import { studio } from "../stock/stock.svelte";
  import { doors, goTo, songOf, stage, tried } from "./songs.svelte";
  let { locked }: { locked: boolean } = $props();
  const s = $derived(stage()),
    on = $derived(!!s && studio.current()?.id === s.entry.song);
  const name = (song?: string, was = "") => (song && songOf(song)?.name) || was;
</script>

{#if s && on}
  <div class="steps" role="group" aria-label={"The set " + s.set.name}>
    <button disabled={locked || !s.before} title={s.before ? `Open ${name(s.before.song, s.before.name)}. The music stops` : "This is the first one"} aria-label="The song before" onclick={() => tried(() => goTo(s!.set.id, s!.before!.id))}><ChevronLeft /></button>
    <button class="where" title={`${s.set.name}. ${s.entry.cue ? "Cue: " + s.entry.cue + ". " : ""}${s.after ? "Next: " + name(s.after.song, s.after.name) : "This is the last one"}`} onclick={() => doors.collect("set:" + s!.set.id)}>{s.at + 1} of {s.set.entries.length}{#if s.after}<span>Next: {name(s.after.song, s.after.name)}</span>{/if}</button>
    <button disabled={locked || !s.after} title={s.after ? `Open ${name(s.after.song, s.after.name)}. The music stops` : "This is the last one"} aria-label="The next song" onclick={() => tried(() => goTo(s!.set.id, s!.after!.id))}><ChevronRight /></button>
  </div>
{/if}

<style>
  .steps {
    display: flex;
    align-items: center;
    flex: none;
    border-left: 1px solid var(--line);
  }
  button {
    height: 44px;
    padding: 0 7px;
  }
  .where {
    font-size: 12px;
  }
  span {
    display: none;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--sub);
  }
  @media (max-width: 900px) {
    button {
      padding: 0 5px;
    }
    .where {
      padding: 0 2px;
    }
  }
  @media (max-width: 800px) {
    .where {
      display: none;
    }
  }
  @media (min-width: 1700px) {
    span {
      display: inline;
    }
  }
</style>
