<script lang="ts">
  // A few large controls for the whole performance. Each has a safe way to go and a home, and a
  // finger of its own, so that two can be moved at once. What people have made is not theirs to take.
  import { House, Save } from "lucide-svelte";
  import { onMount } from "svelte";
  import { people } from "./crowd";
  import { paceOf, type Steer } from "./conduct";
  let { bpm, keep, tell, edit }: { bpm: number; /** Where they are now becomes their home, and is saved with the song. Not there when the song has no Conduct of its own. */ keep?: () => number; tell: (text: string) => void; /** Choose them in Patch. */ edit: () => void } = $props();
  type Row = { key: string; node: string; s: Steer; to: number; v: number; moved: boolean; among: string[] };
  let rows = $state.raw<Row[]>([]);
  const held = new Map<number, string>();
  const know = () => (rows = [...people.led].filter(([, l]) => l.used).map(([key, l]) => ({ key, node: l.node, s: l.steer, to: l.to, v: l.v, moved: l.moved, among: l.among })));
  const part = (s: Steer, v: number) => (s.high > s.low ? (v - s.low) / (s.high - s.low) : 0);
  const says = (r: Row) => (r.s.reach === "tempo" ? `${Math.round((bpm * paceOf(r.v)) / paceOf(r.s.home))} bpm` : `${Math.round(part(r.s, r.v) * 100)} %`);
  function to(r: Row, e: PointerEvent) { const b = (e.currentTarget as Element).getBoundingClientRect(); let u = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); const home = part(r.s, r.s.home); if (Math.abs(u - home) < 0.025) u = home; people.lead(r.node, r.s.id, r.s.low + u * (r.s.high - r.s.low)), know(); }
  function down(r: Row, e: PointerEvent) { if (e.button || [...held.values()].includes(r.key)) return; e.preventDefault(), (e.currentTarget as HTMLElement).focus({ preventScroll: true }), (e.currentTarget as Element).setPointerCapture(e.pointerId), held.set(e.pointerId, r.key), to(r, e); }
  function key(r: Row, e: KeyboardEvent) { const by = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05 }[e.key]; if (by) e.preventDefault(), people.lead(r.node, r.s.id, r.to + by * (r.s.high - r.s.low)), know(); else if (e.key === "Home" || e.key === "Escape") e.preventDefault(), e.stopPropagation(), people.homeward(r.node, r.s.id), know(); }
  onMount(() => { know(); const shut = people.whenTold(know), t = setInterval(know, 60); return () => (shut(), clearInterval(t)); });
</script>

<div class="conduct" aria-label="Conduct">
  <ul>
    {#each rows as r (r.key)}
      <li class={{ moved: r.moved }}>
        <div class="top"><b id={"led-" + r.key}>{r.s.name}</b><output>{says(r)}</output><button disabled={!r.moved} aria-label={`${r.s.name} home`} title="Back to where it began" onclick={() => (people.homeward(r.node, r.s.id), know())}><House /></button></div>
        <div class="way" role="slider" tabindex="0" aria-labelledby={"led-" + r.key} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(part(r.s, r.to) * 100)} aria-valuetext={says(r)}
          onpointerdown={(e) => down(r, e)} onpointermove={(e) => held.get(e.pointerId) === r.key && to(r, e)} onpointerup={(e) => held.delete(e.pointerId)} onpointercancel={(e) => held.delete(e.pointerId)} onlostpointercapture={(e) => held.delete(e.pointerId)} ondblclick={() => (people.homeward(r.node, r.s.id), know())} onkeydown={(e) => key(r, e)}>
          <i class="full" style:width={part(r.s, r.v) * 100 + "%"}></i><i class="home" style:left={part(r.s, r.s.home) * 100 + "%"}></i><i class="to" style:left={part(r.s, r.to) * 100 + "%"}></i>
        </div>
        <p>{r.s.says}{#if r.among.length}<small>Together with {r.among.join(" and ")}. What they do goes on.</small>{/if}</p>
      </li>
    {:else}<li class="none"><b>Nothing to conduct here yet</b><p>A control shows up when its cable leads somewhere.</p></li>{/each}
  </ul>
  <div class="foot">
    <button disabled={!rows.some((r) => r.moved)} onclick={() => (people.homeward(), know(), tell("On the way back to where they began. What people made stays."))}><House />All of them home</button>
    {#if keep}<button disabled={!rows.some((r) => r.moved)} title="Saved with the song. Undo in Patch takes it back" onclick={() => { const n = keep(); know(); tell(`${n} ${n === 1 ? "control begins" : "controls begin"} here from now on.`); }}><Save />Begin here from now on</button>{/if}
    <button onclick={edit}>Choose controls in Patch</button>
    <span>Nothing here is saved unless you say so.</span>
  </div>
</div>

<style>
  .conduct { padding: 12px 14px; background: #12141d; display: flex; flex-direction: column; gap: 10px; max-height: 46vh; overflow-y: auto; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 10px 18px; }
  li { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .top { display: flex; align-items: center; gap: 8px; }
  .top b { flex: 1; min-width: 0; font: 750 18px var(--display); }
  output { font: 13px var(--mono); color: #c5c8da; }
  .way { position: relative; height: 62px; background: #1d2030; touch-action: none; cursor: ew-resize; overflow: hidden; user-select: none; -webkit-user-select: none; }
  .way:focus-visible { outline: 3px solid #fff; }
  .way i { position: absolute; top: 0; bottom: 0; height: auto; border-radius: 0; pointer-events: none; }
  .full { left: 0; background: #7d5a1e; }
  .moved .full { background: #ffb02e; }
  .way .home { width: 2px; margin-left: -1px; background: #eef0fa; opacity: 0.55; }
  .way .to { width: 6px; margin-left: -3px; background: #eef0fa; }
  p { margin: 0; color: #c5c8da; }
  small { display: block; color: #9a9eb5; font-size: 12px; }
  .foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .foot span { color: #9a9eb5; }
  button { min-height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 0 12px; color: inherit; background: #1d2030; border: 0; border-radius: 0; font: 13px var(--ui); }
  .top button { width: 40px; padding: 0; justify-content: center; background: none; }
  button:disabled { opacity: 0.35; }
  .conduct :global(svg.lucide) { width: 16px; height: 16px; }
</style>
