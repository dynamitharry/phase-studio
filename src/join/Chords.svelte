<script lang="ts">
  // Chords one after the other, and how somebody runs up and down in them.
  import { ring, type Change } from "$lib/together/score";
  import { pinned, type Area } from "$lib/together/shape";
  import type { Source } from "$lib/together/wire";
  let { source, d, write, now, off, marking = "", area, mark }: { marking?: "" | "area" | "pin"; area?: Area; mark?: (from: number, to: number) => void; source: Source; d: Record<string, any>; write: (c: Change[]) => void; now: number; off: boolean } = $props();
  /** In the order that the song counts them in. */
  const kinds = ["Auto", "7", "Major", "Minor", "Sus 2", "Sus 4", "Dim", "Aug", "Maj 7", "Min 7", "Add 9", "Custom"],
    roman = ["I", "II", "III", "IV", "V", "VI", "VII"],
    size = $derived(source.tune.scale.length);
  let at = $state(0);
  const i = $derived(source.type === "chords" ? Math.min(at, d.count - 1) : 0),
    starts = $derived.by(() => { let t = 0; return source.type === "chords" ? d.duration.slice(0, d.count).map((v: number) => (t += v) - v) : []; });
  const name = (v: number) => roman[((v % size) + size) % size] + (v >= size ? "↑" : v < 0 ? "↓" : "");
  const set = (key: string, v: number) => write([[key, i, v]]);
  function take() {
    const list: Change[] = [["count", -1, d.count - 1]];
    for (const k of ["chords", "quality", "inversion", "spread", "duration", "mask"]) for (let n = i; n < d.count - 1; n++) list.push([k, n, d[k][n + 1]]);
    write(list);
  }
  function more() { write([["count", -1, d.count + 1], ...["chords", "quality", "inversion", "spread", "duration", "mask"].map((k): Change => [k, d.count, d[k][i]])]); at = d.count; }
  const struck = $derived(source.type === "euclid" ? ring(d.pulses, d.steps, d.turn) : []);
  const steps = $derived(source.type === "arp" ? Array.from({ length: d.length }, (_, k) => k) : []);
</script>

{#snippet slide(label: string, key: string, min: number, max: number, step: number, say: (v: number) => string)}<label class="set"><span>{label}<b>{say(d[key])}</b></span><input type="range" {min} {max} {step} value={d[key]} disabled={off} onchange={(e) => write([[key, -1, +e.currentTarget.value]])} /></label>{/snippet}
<div class="scroll">
  {#if source.type === "chords"}
    <div class="cards" role="group" aria-label="Chords">{#each d.chords.slice(0, d.count) as c, k (k)}<button class={{ on: k === i, pinned: area && pinned(area.pins, k), now: now >= starts[k] && now < starts[k] + d.duration[k] }} style:flex-grow={d.duration[k]} onclick={() => (marking === "pin" ? mark?.(k, k) : (at = k))}><b>{name(c)}</b><small>{source.says?.[k] ?? ""}</small></button>{/each}</div>
    <div class="tools"><button disabled={off || d.count > 31} onclick={more}>Add one like it</button><button disabled={off || d.count < 2} onclick={take}>Take it away</button></div>
    <div class="degrees" role="group" aria-label="Which chord">{#each Array.from({ length: size }, (_, k) => k) as k (k)}<button class={{ on: ((d.chords[i] % size) + size) % size === k }} disabled={off} onclick={() => set("chords", k)}>{roman[k]}</button>{/each}</div>
    <label class="set"><span>Kind</span><select disabled={off} value={d.quality[i]} onchange={(e) => set("quality", +e.currentTarget.value)}>{#each kinds as k, n (k)}<option value={n}>{k}</option>{/each}</select></label>
    <div class="tools"><span>Turned</span>{#each [0, 1, 2, 3] as v (v)}<button class={{ on: d.inversion[i] === v }} disabled={off} onclick={() => set("inversion", v)}>{v ? v + "×" : "Not"}</button>{/each}</div>
    <div class="tools"><span>Spread</span>{#each ["Close", "Open", "Wide"] as t, v (v)}<button class={{ on: d.spread[i] === v }} disabled={off} onclick={() => set("spread", v)}>{t}</button>{/each}</div>
    <div class="tools"><span>Lasts</span>{#each [0.5, 1, 2, 4] as v (v)}<button class={{ on: d.duration[i] === v }} disabled={off} onclick={() => set("duration", v)}>{v === 0.5 ? "½" : v}</button>{/each}</div>
    {@render slide("Notes in each", "voices", 2, 5, 1, String)}
  {:else if source.type === "arp"}
    <div class="tools wrap">{#each ["Up", "Down", "Bounce", "Outside", "Shuffle", "Custom"] as t (t)}<button class={{ on: d.direction === t }} disabled={off} onclick={() => write([["direction", -1, t]])}>{t}</button>{/each}</div>
    {#if d.direction === "Custom"}<div class="rows arp" style:--cols={d.length} role="group" aria-label="Which note on each step">{#each [7, 6, 5, 4, 3, 2, 1, 0] as r (r)}<div class="row">{#each steps as s (s)}<button class={["cell", { on: d.order[s] === r, beat: s % 4 === 0, now: Math.floor(now) === s }]} disabled={off} aria-label={`Note ${r + 1}, step ${s + 1}`} aria-pressed={d.order[s] === r} style:--force={d.force[s]} onclick={() => write([["order", s, d.order[s] === r ? null : r]])}></button>{/each}</div>{/each}</div>{/if}
    <div class="tools"><span>Octaves</span>{#each [1, 2, 3, 4] as v (v)}<button class={{ on: d.octaves === v }} disabled={off} onclick={() => write([["octaves", -1, v]])}>{v}</button>{/each}</div>
    <div class="tools"><span>Speed</span>{#each [1, 2, 3, 4] as v (v)}<button class={{ on: d.rate === v }} disabled={off} onclick={() => write([["rate", -1, v]])}>×{v}</button>{/each}</div>
    {@render slide("Steps", "length", 1, 32, 1, String)}{@render slide("Rings", "gate", 0.1, 1, 0.05, (v) => Math.round(v * 100) + "%")}{@render slide("Swing", "swing", 0, 0.5, 0.01, (v) => Math.round(v * 100) + "%")}
  {:else}
    <svg class="ring" viewBox="-50 -50 100 100" role="img" aria-label={`${d.pulses} hits in ${d.steps} steps`}>{#each Array.from({ length: d.steps }, (_, k) => k) as k (k)}{const a = $derived((k / d.steps) * Math.PI * 2)}<circle cx={Math.sin(a) * 40} cy={-Math.cos(a) * 40} r={Math.floor(now) === k ? 5 : 3.6} class={{ on: struck[k], now: Math.floor(now) === k }} />{/each}</svg>
    {@render slide("Hits", "pulses", 1, 24, 1, String)}{@render slide("Steps", "steps", 2, 24, 1, String)}{@render slide("Turned", "turn", 0, 23, 1, String)}
  {/if}
</div>
