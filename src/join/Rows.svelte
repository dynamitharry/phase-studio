<script lang="ts">
  // A row for each sound. The first step that is touched says whether the finger puts in or takes away.
  import type { Change } from "$lib/together/score";
  import type { Source } from "$lib/together/wire";
  import { pinned, type Area } from "$lib/together/shape";
  let { source, d, write, now, off, seen, marking = "", area, mark }: { /** What a finger does instead of writing. */ marking?: "" | "area" | "pin"; area?: Area; mark?: (from: number, to: number, row?: number, whole?: boolean) => void; source: Source; d: Record<string, any>; write: (c: Change[]) => void; now: (row: number) => number; off: boolean; seen: number } = $props();
  const kit = $derived(source.type === "pads"),
    long = $derived(kit ? d["kit.bars"] * 16 : 16),
    rows = $derived((source.rows ?? []).map((name, i) => ({ name, i })).filter((r) => r.name)),
    pages = $derived(Math.max(1, Math.ceil(long / seen)));
  let page = $state(0), tool = $state<"hits" | "ghosts" | "chance" | "roll">("hits"),
    paint = $state.raw<{ id: number; to: number; done: Record<string, number> }>(), grid: HTMLElement;
  const p = $derived(Math.min(page, pages - 1)), first = $derived(p * seen), cols = $derived(Math.min(seen, long - first)),
    hits = $derived(kit ? new Map(Object.entries<number[]>(d["kit.hits"]).map(([k, v]) => { const [at, pad] = k.split("|").map(Number); return [pad + "/" + Math.round(at), { key: k, force: v[0], long: v[1] }]; })) : undefined);
  const has = (r: number, s: number) => paint?.done[r + "/" + s] ?? (kit ? (hits!.get(r + "/" + s)?.force ?? 0) : d.rows[r * 16 + s]),
    inside = (r: number, s: number) => kit || s < d.lengths[r],
    extra = (r: number, s: number) => (kit ? 1 : tool === "roll" ? d.roll[r * 16 + s] : d.chance[r * 16 + s]);
  function cell(e: PointerEvent) {
    const el = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<HTMLElement>("[data-cell]");
    return el && grid.contains(el) ? el.dataset.cell!.split("/").map(Number) : undefined;
  }
  function touch(r: number, s: number) {
    if (!inside(r, s)) return;
    if (tool === "chance" || tool === "roll") {
      if (kit || !d.rows[r * 16 + s]) return;
      const k = tool, was = d[k][r * 16 + s], steps = k === "roll" ? [1, 2, 3, 4] : [1, 0.75, 0.5, 0.25];
      return write([[k, r * 16 + s, steps[(steps.findIndex((v) => Math.abs(v - was) < 0.01) + 1) % 4]]]);
    }
    paint = { ...paint!, done: { ...paint!.done, [r + "/" + s]: paint!.to } };
  }
  /** Where a finger began to mark. */
  let marks = $state<{ id: number; from: number; to: number }>();
  function down(e: PointerEvent) {
    const c = cell(e);
    if (off || e.button || paint || marks || !c) return;
    e.preventDefault();
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    if (marking === "pin") return mark?.(c[1], c[1], c[0]);
    if (marking === "area") return void (marks = { id: e.pointerId, from: c[1], to: c[1] });
    const was = has(c[0], c[1]), much = tool === "ghosts" ? 0.35 : 1;
    paint = { id: e.pointerId, to: was > 0 && (tool === "hits" || Math.abs(was - much) < 0.1) ? 0 : much, done: {} };
    navigator.vibrate?.(6);
    touch(c[0], c[1]);
  }
  function go(e: PointerEvent) {
    if (marks?.id === e.pointerId) { const c = cell(e); if (c) marks = { ...marks, to: c[1] }; return; }
    if (!paint || e.pointerId !== paint.id || tool === "chance" || tool === "roll") return;
    const c = cell(e);
    if (c && !(c.join("/") in paint.done)) touch(c[0], c[1]);
  }
  function up(e: PointerEvent) {
    if (marks?.id === e.pointerId) { const m = marks; marks = undefined; if (e.type !== "pointercancel") mark?.(Math.min(m.from, m.to), Math.max(m.from, m.to) + 1); return; }
    const k = paint;
    if (!k || e.pointerId !== k.id) return;
    paint = undefined;
    if (e.type === "pointercancel") return;
    write(Object.entries(k.done).flatMap(([id, v]): Change[] => {
      const [r, s] = id.split("/").map(Number), h = hits?.get(id);
      return kit ? (v ? [["kit.hits", h?.key ?? `${s}|${r}|0`, [v, h?.long ?? 1]]] : h ? [["kit.hits", h.key, null]] : []) : [["rows", r * 16 + s, v]];
    }));
  }
  const key = (e: KeyboardEvent, r: number, s: number) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); if (off) return; if (marking === "pin") return mark?.(s, s, r); if (marking === "area") return; if (tool === "chance" || tool === "roll") return touch(r, s); const h = hits?.get(r + "/" + s), on = has(r, s) > 0, v = tool === "ghosts" ? 0.35 : 1; write(kit ? [["kit.hits", h?.key ?? `${s}|${r}|0`, on ? null : [v, 1]]] : [["rows", r * 16 + s, on ? 0 : v]]); };
</script>

<svelte:window onpointermove={go} onpointerup={up} onpointercancel={up} />
<div bind:this={grid} class={["rows", { off }]} style:--cols={cols} role="group" aria-label={"Hits of " + source.name} onpointerdown={down} oncontextmenu={(e) => e.preventDefault()}>
  {#each rows as r (r.i)}
    <div class="row">
      {#if kit}<span class="who">{r.name}</span>{:else}<button class={["who", { mute: d.mute[r.i] }]} disabled={off} aria-pressed={!!d.mute[r.i]} title={d.mute[r.i] ? "It is silent. Tap to hear it" : "Tap to silence it"} onclick={() => (marking === "pin" ? mark?.(0, 0, r.i, true) : write([["mute", r.i, d.mute[r.i] ? 0 : 1]]))}>{r.name}</button>{/if}
      {#each Array.from({ length: cols }, (_, i) => first + i) as s (s)}
        {const v = $derived(has(r.i, s))}
        <button class={["cell", { beat: s % 4 === 0, on: v > 0, now: Math.floor(now(r.i)) === s, out: !inside(r.i, s), aside: marks ? s < Math.min(marks.from, marks.to) || s > Math.max(marks.from, marks.to) : area && (s < area.from || s >= area.to), pinned: area && pinned(area.pins, s, r.i) }]} data-cell={r.i + "/" + s} aria-label={`${r.name}, step ${s + 1}`} aria-pressed={v > 0} style:--force={v} onkeydown={(e) => key(e, r.i, s)}>{#if v > 0 && !kit && (tool === "chance" || tool === "roll") && extra(r.i, s) !== 1}{tool === "roll" ? "×" + extra(r.i, s) : Math.round(extra(r.i, s) * 100)}{/if}</button>
      {/each}
    </div>
  {/each}
</div>
<div class="tools">
  {#if pages > 1}{#each Array.from({ length: pages }, (_, i) => i) as i (i)}<button class={{ on: i === p, here: now(0) >= i * seen && now(0) < (i + 1) * seen }} aria-label={`Steps ${i * seen + 1} to ${Math.min(long, (i + 1) * seen)}`} onclick={() => (page = i)}>{i + 1}</button>{/each}{/if}
  {#each [["hits", "Hits"], ["ghosts", "Ghosts"], ...(kit ? [] : [["chance", "Chance"], ["roll", "Ratchet"]])] as [k, t] (k)}<button class={{ on: tool === k }} onclick={() => (tool = k as typeof tool)}>{t}</button>{/each}
</div>
