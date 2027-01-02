<script lang="ts">
  // What can be turned in a part, a field to move two of them at once, and curves that go round.
  import { smoothed } from "$lib/together/score";
  import type { Yours } from "$lib/together/wire";
  let { yours, stands, set, done, curve, cycle, throws, hold }: { yours: Yours; stands: number[]; set: (i: number, v: number) => void; /** The finger is gone. */ done: (i: number) => void; curve: (i: number, points: number[] | null, bars: number) => void; cycle: () => number; /** What it stands at while a finger is on it, and no longer. */ throws: boolean; /** Held by the one who has the song, and let go there as well. */ hold: (what: "throw" | "repeat", at: number, on: boolean) => void } = $props();
  let pair = $state<[number, number]>(), drawn = $state<number>(), bars = $state(1), draft = $state.raw<number[]>(), who = -1,
    /** One goes round and is written down as it is turned. */
    taking = $state.raw<{ i: number; from: number; list: (number | undefined)[] }>();
  const off = (i: number) => !yours.may.sound || !!yours.knobs[i]?.locked || !!yours.knobs[i]?.moved || !!yours.knobs[i]?.curve,
    usable = $derived(yours.knobs.map((_, i) => i).filter((i) => !off(i))),
    points = $derived(draft ?? (drawn !== undefined ? (yours.knobs[drawn]?.curve?.points ?? Array(16).fill(+(stands[drawn] ?? 0.5).toFixed(2))) : []));
  const held = new Set<number>();
  function turn(e: PointerEvent, i: number) {
    const el = e.currentTarget as HTMLElement;
    if (off(i)) return;
    if (e.type === "pointerdown") { try { el.setPointerCapture(e.pointerId); } catch {} held.add(i); }
    else if (!held.has(i)) return;
    const b = el.getBoundingClientRect();
    change(i, Math.max(0, Math.min(1, (e.clientX - b.left - 8) / (b.width - 16))));
  }
  const loose = (i: number) => { if (held.delete(i)) done(i); };
  function change(i: number, v: number) {
    set(i, v);
    const t = taking;
    if (t?.i === i) t.list[step(t.from)] = v;
  }
  const step = (_from: number) => Math.floor((((cycle() / bars) % 1) + 1) % 1 * 16);
  const key = (e: KeyboardEvent, i: number) => { const by = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key]; if (by && !off(i)) e.preventDefault(), change(i, Math.max(0, Math.min(1, (stands[i] ?? 0) + by))), done(i); };
  function xy(e: PointerEvent) {
    if (!pair) return;
    const el = e.currentTarget as HTMLElement;
    if (e.type === "pointerdown") { try { el.setPointerCapture(e.pointerId); } catch {} who = e.pointerId; }
    if (e.pointerId !== who) return;
    const b = el.getBoundingClientRect(), fit = (v: number) => Math.max(0, Math.min(1, v));
    if (!off(pair[0])) change(pair[0], fit((e.clientX - b.left) / b.width));
    if (!off(pair[1])) change(pair[1], fit(1 - (e.clientY - b.top) / b.height));
  }
  const away = (e: PointerEvent) => { if (e.pointerId === who) who = -1, pair?.forEach(done); };
  function draw(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    if (e.type === "pointerdown") { try { el.setPointerCapture(e.pointerId); } catch {} who = e.pointerId; draft = [...points]; }
    if (e.pointerId !== who || !draft) return;
    const b = el.getBoundingClientRect(), i = Math.max(0, Math.min(15, Math.floor(((e.clientX - b.left) / b.width) * 16))), v = +Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height)).toFixed(3);
    draft = draft.map((k, n) => (n === i ? v : k));
  }
  function put(list = draft) { if (drawn === undefined || !list) return; curve(drawn, list, bars); who = -1; draft = list; setTimeout(() => (draft = undefined), 900); }
  /** Listen to the knob for as long as the curve is, and make one of what it did. */
  function take(i: number) {
    const t = { i, from: cycle(), list: Array(16).fill(undefined) as (number | undefined)[] };
    taking = t;
    t.list[step(0)] = stands[i];
    const look = setInterval(() => {
      if (taking !== t) return clearInterval(look);
      t.list[step(0)] = stands[i];
      if (cycle() - t.from < bars) return;
      clearInterval(look);
      taking = undefined;
      let last = t.list.findLast((v) => v !== undefined) ?? 0.5;
      put(t.list.map((v) => +(last = v ?? last).toFixed(3)));
    }, 20);
  }
  const open = (i: number) => { drawn = drawn === i ? undefined : i; draft = undefined; bars = yours.knobs[i]?.curve?.bars ?? 1; };
  // A throw: as far as it goes while the finger is there, and back again.
  const fling = (i: number, on: boolean) => hold("throw", i, on);
</script>

<div class="scroll">
  {#if throws}<div class="throws" role="group" aria-label="Throws">{#each yours.knobs as k, i (i)}{#if /Delay|Room/.test(k.name)}<button disabled={off(i)} oncontextmenu={(e) => e.preventDefault()} onpointerdown={(e) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch {} fling(i, true); }} onpointerup={() => fling(i, false)} onpointercancel={() => fling(i, false)}>{k.name.replace(": ", " → ")}</button>{/if}{/each}</div><p class="tip">Hold one to throw the sound into it, and let go to have it back.</p>{/if}
  {#if usable.length > 1}
    {#if pair}
      <div class="xy" role="group" aria-label="Two at once" onpointerdown={xy} onpointermove={xy} onpointerup={away} onpointercancel={away}><i style:left={`${(stands[pair[0]] ?? 0) * 100}%`} style:bottom={`${(stands[pair[1]] ?? 0) * 100}%`}></i></div>
      <div class="tools">{#each [0, 1] as a (a)}<select aria-label={a ? "Up and down" : "Sideways"} value={pair[a]} onchange={(e) => { const v = +e.currentTarget.value; pair = a ? [pair![0], v] : [v, pair![1]]; }}>{#each usable as i (i)}<option value={i}>{a ? "↕ " : "↔ "}{yours.knobs[i].name}</option>{/each}</select>{/each}<button onclick={() => (pair = undefined)}>Away</button></div>
    {:else}<div class="tools"><button onclick={() => (pair = [usable[0], usable[1]])}>Two at once</button></div>{/if}
  {/if}
  {#each yours.knobs as k, i (i)}
    {const v = $derived(stands[i] ?? 0)}
    <div class="turns">
      <div class={["across", { off: off(i) }]} role="slider" tabindex="0" aria-label={k.name} aria-disabled={off(i)} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(v * 100)} onpointerdown={(e) => turn(e, i)} onpointermove={(e) => turn(e, i)} onpointerup={() => loose(i)} onpointercancel={() => loose(i)} onkeydown={(e) => key(e, i)}><i style:width={`${v * 100}%`}></i><span>{k.name}{#if k.locked}<small>Locked</small>{:else if k.curve}<small>A curve moves it</small>{:else if k.moved}<small>{k.moved}</small>{/if}</span></div>
      {#if k.draws || k.curve}<button class={{ on: drawn === i }} aria-label={"A curve for " + k.name} aria-expanded={drawn === i} disabled={!yours.may.sound || k.locked} onclick={() => open(i)}>∿</button>{/if}
    </div>
    {#if drawn === i}
      <div class="draw" role="group" aria-label={"Draw how " + k.name + " moves"} onpointerdown={draw} onpointermove={draw} onpointerup={() => put()} onpointercancel={() => (draft = undefined)}>{#each points as v, n (n)}<i style:height={`${Math.max(2, v * 100)}%`}></i>{/each}</div>
      <div class="tools">{#each [0.5, 1, 2, 4] as b (b)}<button class={{ on: bars === b }} onclick={() => { bars = b; if (k.curve) put([...points]); }}>{b === 0.5 ? "½" : b} {b > 1 ? "bars" : "bar"}</button>{/each}</div>
      <div class="tools"><button onclick={() => put(smoothed(points))}>Smoother</button>{#if !k.curve}<button class={{ rec: taking }} onclick={() => take(i)}>{taking ? "Move it now…" : "Write what I turn"}</button>{/if}<button disabled={!k.curve} onclick={() => { curve(i, null, bars); drawn = undefined; }}>Take it away</button></div>
    {/if}
  {/each}
  {#if !yours.knobs.length}<p class="tip">There is nothing to turn in this one.</p>{/if}
</div>
