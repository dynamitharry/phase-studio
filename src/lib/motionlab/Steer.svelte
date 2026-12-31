<script lang="ts">
  // What a dot steers with the place it is in: two ways it can go, and what each of them is
  // in the sound.
  import { ArrowLeftRight, ArrowUpDown } from "lucide-svelte";
  import { called, isLive, type Machine } from "./machine";
  import { aims, axes, beat, beatOf, beats, holder, moveTo, steer, steers, steps, takeNote, type Aim, type Axis } from "./steer";

  let { m, id, once, tell, add, now }: {
    m: Machine; id: string;
    once: (m: Machine) => void;
    tell: (s: string) => void;
    /** One more output for notes. */
    add: (m: Machine) => { machine: Machine; id: string };
    /** The note it stands on just now. */
    now?: string;
  } = $props();
  const has = $derived(steers(m, id)), out = $derived(has[0]?.out), own = $derived(out && beatOf(m, id, out.id)), notes = $derived(m.outs.filter((o) => o.kind === "notes")), note = $derived(has.find((k) => k.aim === "step"));
  const others = $derived(!!out && m.rules.some((r) => !r.off && r !== own?.rule && r.do.some((a) => a.do === "play" && a.to === out.id)));
  const wide = $derived.by(() => { const v = note?.out.v.step; return isLive(v) && v.into ? Math.round(Math.abs(v.into[1] - v.into[0]) / steps(note!.out)) : 0; });
  const upside = $derived.by(() => { const v = note?.out.v.step; return isLive(v) && !!v.into && v.into[1] < v.into[0]; });
  function aim(axis: Axis, what: Aim | "") {
    if (!out && what === "step" && axis === "y") return once(takeNote(m, id, add));
    if (!out && what) {
      // The first thing it steers. It gets the output, and plays there if nobody does.
      const first = takeNote(m, id, add), to = steers(first, id)[0].out.id;
      return once(steer(steer(first, id, to, "y", ""), id, to, axis, what));
    }
    const next = steer(m, id, out?.id ?? "", axis, what);
    // When it steers nothing any more, it does not go on playing by itself.
    once(out && !steers(next, id).length ? beat(next, id, out.id, 0) : next);
  }
  function go(to: string) {
    const o = m.outs.find((k) => k.id === to)!, who = holder(o, id);
    once(moveTo(m, id, to));
    if (who) tell(`${called(m, who)} steered ${o.name}. What you choose here is yours now.`);
  }
  const uid = $props.id();
</script>

<section class="steer">
  <h3>What its place decides</h3>
  {#each axes as [axis, says] (axis)}
    <div class="row"><label for={uid + axis}>{#if axis === "y"}<ArrowUpDown />{:else}<ArrowLeftRight />{/if}{says}</label>
      <select id={uid + axis} value={has.find((k) => k.axis === axis)?.aim ?? ""} onchange={(e) => aim(axis, e.currentTarget.value as Aim | "")}><option value="">nothing</option>{#each aims as [k, name] (k)}<option value={k}>{name}</option>{/each}</select>
    </div>
  {/each}
  {#if out}
    {#if note}
      <div class="row"><label for={uid + "wide"}>from low to high</label>
        <select id={uid + "wide"} value={wide} onchange={(e) => once(steer(m, id, note!.out.id, note!.axis, "step", +e.currentTarget.value))}>{#each [...new Set([1, 2, 3, 4, wide])].filter((n) => n).sort() as n (n)}<option value={n}>{n} {n === 1 ? "octave" : "octaves"}{n === wide && upside ? ", upside down" : ""}</option>{/each}</select>
      </div>
    {/if}
    <div class="row"><label for={uid + "beat"}>it plays</label>
      <select id={uid + "beat"} value={own?.every ?? 0} onchange={(e) => once(beat(m, id, out!.id, +e.currentTarget.value))}><option value={0}>{others ? "when the rules do" : "not by itself"}</option>{#each own && !beats.some(([k]) => k === own!.every) ? [...beats, [own.every, `every ${own.every || "…"} bars`] as [number, string]] : beats as [k, name] (k)}<option value={k}>{name}</option>{/each}</select>
    </div>
    {#if notes.length > 1}<div class="row"><label for={uid + "out"}>on</label><select id={uid + "out"} value={out.id} onchange={(e) => go(e.currentTarget.value)}>{#each notes as o (o.id)}<option value={o.id}>{o.name}</option>{/each}</select></div>{/if}
    <p>{#if note && now}<b>{now}</b>{/if} {note ? `Drag it ${note.axis === "y" ? "up" : "to the right"} for ${upside ? "lower" : "higher"} notes.` : "Drag it, and listen."}{others ? ` All that plays ${out.name} goes along.` : ""}</p>
  {:else}
    <p>Choose the note, and drag the dot to play.</p>
  {/if}
</section>

<style>
  .steer { margin: 4px 0 10px; padding: 3px 10px 8px; border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--panel)); }
  h3 { padding: 6px 0 4px; font: 750 13px var(--display); }
  .row { display: flex; align-items: center; gap: 6px; min-height: 33px; }
  label { display: flex; align-items: center; gap: 6px; width: 116px; flex-shrink: 0; color: var(--sub); }
  label :global(svg) { width: 13px; height: 13px; }
  select { flex: 1; min-width: 0; height: 28px; padding: 0 20px 0 7px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--lift); }
  p { padding: 5px 0 0; color: var(--sub); line-height: 1.45; }
  b { display: inline-block; min-width: 30px; color: var(--ink); font: 700 13px var(--mono); }
  @media (pointer: coarse) { select { height: 38px; } .row { min-height: 42px; } }
</style>
