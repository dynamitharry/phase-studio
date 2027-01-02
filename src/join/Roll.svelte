<script lang="ts">
  // A melody: time from left to right, and the higher the higher. A finger on nothing makes a
  // note, on a note it moves it, and on the end of one it makes it longer. All of it can also be
  // done with the buttons below, one step at a time.
  import { held, laid, lasts, lifted, tones, type Change, type Tone } from "$lib/together/score";
  import type { Source } from "$lib/together/wire";
  import { pinned, type Area } from "$lib/together/shape";
  let { source, d, write, now, off, seen, marking = "", area, mark }: { /** What a finger does instead of writing. */ marking?: "" | "area" | "pin"; area?: Area; mark?: (from: number, to: number, row?: number, whole?: boolean) => void; source: Source; d: Record<string, any>; write: (c: Change[]) => void; /** The step that sounds, or less than zero. */ now: number; off: boolean; /** How many steps are seen at once. */ seen: number } = $props();
  const free = $derived(source.type === "kept"),
    long = $derived(free ? d.bars * 16 : d.length),
    /** Steps of the grid for each bar. */
    bar = $derived(free ? 16 : d.beat || d.length / d.bars),
    all = $derived(tones(source.type, d)),
    pages = $derived(Math.max(1, Math.ceil(long / seen)));
  let page = $state(0), low = $state<number>(), chosen = $state<{ at: number; up: number }>(), lane = $state<"force" | "chance" | "gate">("force"),
    drag = $state<{ is: "move" | "end" | "paint"; id: number; was?: Tone; at: number; up: number; long: number; moved: boolean; done: Set<number>; list: Change[] }>();
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
    size = $derived(source.tune.scale.length),
    rows = 13,
    /** The lowest row. Steps have thirteen heights, and a phrase as many as there are keys. */
    base = $derived(free ? (low ?? Math.min(...(all.length ? all.map((t) => t.up) : [source.tune.unit === "pitch" ? source.tune.base : 0])) - 2) : 0);
  const midiOf = (up: number) => (source.tune.unit === "pitch" ? up : source.tune.unit === "half" ? source.tune.base + up : source.tune.base + 12 * (Math.floor(up / size) + (free ? 0 : d.register)) + source.tune.scale[((up % size) + size) % size]),
    nameOf = (up: number) => { const m = midiOf(up); return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); },
    root = (up: number) => (((midiOf(up) - source.tune.root) % 12) + 12) % 12 === 0;
  const p = $derived(Math.min(page, pages - 1)), first = $derived(p * seen), cols = $derived(Math.min(seen, long - first));
  const drawn = $derived(all.map((t) => (drag?.was && t.at === drag.was.at && t.up === drag.was.up ? { ...t, at: drag.at, up: drag.up, long: drag.long } : t)).filter((t) => t.at < first + cols && t.at + t.long > first));
  const is = (t: { at: number; up: number }) => chosen?.at === t.at && chosen.up === t.up,
    mine = $derived(all.find(is));
  let grid: HTMLElement;
  function spot(e: PointerEvent) {
    const b = grid.getBoundingClientRect();
    return { at: first + Math.max(0, Math.min(cols - 1, Math.floor(((e.clientX - b.left) / b.width) * cols))), up: base + rows - 1 - Math.max(0, Math.min(rows - 1, Math.floor(((e.clientY - b.top) / b.height) * rows))), x: first + ((e.clientX - b.left) / b.width) * cols };
  }
  const key = (at: number, up: number) => `${+(at / 16).toFixed(4)}|${up}`;
  const added = (v: Record<string, any>, at: number, up: number, long = 1, force = 0.9): Change[] => (free ? [["notes", key(at, up), [long / 16, force]]] : laid(v, at, up, long, force));
  const gone = (v: Record<string, any>, t: Tone): Change[] => (free ? [["notes", key(t.at, t.up), null]] : lifted(v, t.at, t.up));
  const after = (v: Record<string, any>, list: Change[]) => { const n = { ...v }; for (const [k, a, to] of list) if (Array.isArray(n[k])) (n[k] = [...n[k]]), (n[k][a as number] = to); return n; };
  function moved(t: Tone, at: number, up: number, l: number): Change[] {
    if (free) return [["notes", key(t.at, t.up), null], ["notes", key(at, up), [l / 16, t.force]]];
    if (at === t.at && up === t.up) return lasts(d, at, l);
    const poly = d.poly[t.at] > 0, away = gone(d, t), v = after(d, away);
    // One of several at the same time stays with the others, or leaves them.
    return at === t.at && poly ? [...away, ...laid(v, at, up, l, t.force, true)] : [...away, ...laid(v, at, up, l, t.force, v.notes[at] !== null && !held(v)[at]), ...(d.slide[t.at] && at !== t.at ? ([["slide", at, 1]] as Change[]) : [])];
  }
  /** Where a finger began to mark. */
  let marks = $state<{ id: number; from: number; to: number }>();
  function down(e: PointerEvent) {
    if (off || e.button || drag || marks) return;
    e.preventDefault();
    try { grid.setPointerCapture(e.pointerId); } catch {}
    if (marking === "pin") return mark?.(spot(e).at, spot(e).at);
    if (marking === "area") { const at = spot(e).at; return void (marks = { id: e.pointerId, from: at, to: at }); }
    const q = spot(e), t = all.find((k) => k.up === q.up && q.at >= Math.floor(k.at) && q.at < k.at + k.long);
    if (t) {
      const end = q.x > t.at + t.long - Math.min(0.45, t.long * 0.35);
      drag = { is: end ? "end" : "move", id: e.pointerId, was: t, at: t.at, up: t.up, long: t.long, moved: false, done: new Set([q.at]), list: [] };
    } else {
      drag = { is: "paint", id: e.pointerId, at: q.at, up: q.up, long: 1, moved: false, done: new Set([q.at]), list: added(d, q.at, q.up) };
      chosen = { at: q.at, up: q.up };
      navigator.vibrate?.(6);
    }
  }
  function go(e: PointerEvent) {
    if (marks?.id === e.pointerId) return void (marks = { ...marks, to: spot(e).at });
    if (!drag || e.pointerId !== drag.id) return;
    const q = spot(e);
    if (drag.is === "paint") {
      if (drag.done.has(q.at)) return;
      drag.done.add(q.at);
      drag.list = [...drag.list, ...added(after(d, drag.list), q.at, q.up)];
      chosen = { at: q.at, up: q.up };
    } else if (drag.is === "end") {
      const l = Math.max(1, Math.round(q.x - drag.was!.at));
      if (l !== drag.long) drag = { ...drag, long: Math.min(l, long - drag.at), moved: true };
    } else {
      const from = [...drag.done][0], at = Math.max(0, Math.min(long - 1, drag.was!.at + q.at - from));
      if (at !== drag.at || q.up !== drag.up) drag = { ...drag, at, up: q.up, moved: true };
    }
  }
  function up(e: PointerEvent) {
    if (marks?.id === e.pointerId) { const m = marks; marks = undefined; if (e.type !== "pointercancel") mark?.(Math.min(m.from, m.to), Math.max(m.from, m.to) + 1); return; }
    const k = drag;
    if (!k || e.pointerId !== k.id) return;
    drag = undefined;
    if (e.type === "pointercancel") return;
    if (k.is === "paint") return write(k.list);
    if (k.moved) return (write(moved(k.was!, k.at, k.up, k.long)), void (chosen = { at: k.at, up: k.up }));
    // Once to choose it, and once more to take it away.
    if (is(k.was!)) return (write(gone(d, k.was!)), void (chosen = undefined));
    chosen = { at: k.was!.at, up: k.was!.up };
  }
  function nudge(by: number, high: number, more = 0) {
    if (!mine) return;
    const at = Math.max(0, Math.min(long - 1, mine.at + by)), to = free ? mine.up + high : Math.max(0, Math.min(12, mine.up + high));
    write(moved(mine, at, to, Math.max(1, mine.long + more)));
    chosen = { at, up: to };
    if (at < first || at >= first + cols) page = Math.floor(at / seen);
    if (free && (to < base || to >= base + rows)) low = base + high;
  }
  // --- how hard, how likely, how long -----------------------------------------------------
  let painting = $state.raw<Record<number, number>>({}), who = -1, strip: HTMLElement;
  const most = $derived(lane === "gate" ? 2 : 1);
  function paint(e: PointerEvent) {
    if (e.type === "pointerdown") { if (off || who >= 0) return; who = e.pointerId; try { strip.setPointerCapture(who); } catch {} }
    if (e.pointerId !== who) return;
    const b = strip.getBoundingClientRect(), at = first + Math.max(0, Math.min(cols - 1, Math.floor(((e.clientX - b.left) / b.width) * cols)));
    if (all.some((t) => t.at === at)) painting = { ...painting, [at]: +(Math.max(0.05, Math.min(1, 1 - (e.clientY - b.top) / b.height)) * most).toFixed(2) };
  }
  function painted(e: PointerEvent) {
    if (e.pointerId !== who) return;
    who = -1;
    const list = Object.entries(painting).flatMap(([at, v]): Change[] => (free ? all.filter((t) => t.at === +at).map((t): Change => ["notes", key(t.at, t.up), [t.long / 16, v]]) : [[lane, +at, v]]));
    painting = {};
    if (e.type !== "pointercancel") write(list);
  }
  const levelOf = (at: number) => painting[at] ?? (free ? (all.find((t) => t.at === at)?.force ?? 0) : d[lane][at]);
</script>

<div class="roll">
  <div class="names" aria-hidden="true">{#each Array.from({ length: rows }, (_, i) => base + rows - 1 - i) as u (u)}<span class={{ root: root(u) }}>{nameOf(u)}</span>{/each}</div>
  <div bind:this={grid} class={["grid", { off }]} style:--cols={cols} style:--rows={rows} role="group" aria-label={"Notes of " + source.name} onpointerdown={down} onpointermove={go} onpointerup={up} onpointercancel={up} oncontextmenu={(e) => e.preventDefault()}>
    {#each Array.from({ length: cols }, (_, i) => first + i) as i (i)}<i class={["col", { beat: i % (bar / 4) === 0, bar: i % bar === 0, now: Math.floor(now) === i, aside: marks ? i < Math.min(marks.from, marks.to) || i > Math.max(marks.from, marks.to) : area && (i < area.from || i >= area.to), pinned: area && pinned(area.pins, i) }]} style:left={`${((i - first) / cols) * 100}%`}></i>{/each}
    {#each Array.from({ length: rows }, (_, i) => i) as i (i)}<i class={["line", { root: root(base + rows - 1 - i) }]} style:top={`${(i / rows) * 100}%`}></i>{/each}
    {#each drawn as t (t.at + "|" + t.up)}
      <b class={["note", { on: is(t), lit: now >= t.at && now < t.at + t.long, glides: !free && d.slide[t.at] }]} data-at={t.at} data-up={t.up} style:left={`${((t.at - first) / cols) * 100}%`} style:width={`${(t.long / cols) * 100}%`} style:top={`${((base + rows - 1 - t.up) / rows) * 100}%`} style:--force={t.force}><em></em></b>
    {/each}
    {#if drag?.is === "paint"}{#each drag.list.filter((c) => c[0] === "notes" && c[2] !== null) as c (c[1])}{const at = $derived(free ? +String(c[1]).split("|")[0] * 16 : +c[1])}<b class="note on" style:left={`${((at - first) / cols) * 100}%`} style:width={`${100 / cols}%`} style:top={`${((base + rows - 1 - (free ? +String(c[1]).split("|")[1] : +c[2]!)) / rows) * 100}%`}><em></em></b>{/each}{/if}
  </div>
  <span></span>
  <div bind:this={strip} class="strip" role="group" aria-label={{ force: "How hard", chance: "How likely", gate: "How long it rings" }[lane]} onpointerdown={paint} onpointermove={paint} onpointerup={painted} onpointercancel={painted}>
    {#each Array.from({ length: cols }, (_, i) => first + i) as i (i)}<i style:height={all.some((t) => t.at === i) ? `${Math.max(6, (levelOf(i) / most) * 100)}%` : "0"}></i>{/each}
  </div>
</div>
<div class="tools">
  {#if pages > 1}{#each Array.from({ length: pages }, (_, i) => i) as i (i)}<button class={{ on: i === p, here: now >= i * seen && now < (i + 1) * seen }} aria-label={`Steps ${i * seen + 1} to ${Math.min(long, (i + 1) * seen)}`} onclick={() => (page = i)}>{i + 1}</button>{/each}{/if}
  {#if free}<button aria-label="See lower notes" onclick={() => (low = base - 7)}>Lower</button><button aria-label="See higher notes" onclick={() => (low = base + 7)}>Higher</button>
  {:else}{#each [["force", "Hard"], ["chance", "Chance"], ["gate", "Ring"]] as [k, t] (k)}<button class={{ on: lane === k }} onclick={() => (lane = k as typeof lane)}>{t}</button>{/each}{/if}
</div>
{#if mine}
  <div class="tools one" role="group" aria-label="The chosen note">
    <button aria-label="Earlier" onclick={() => nudge(-1, 0)}>←</button><button aria-label="Later" onclick={() => nudge(1, 0)}>→</button><button aria-label="Higher" onclick={() => nudge(0, 1)}>↑</button><button aria-label="Lower" onclick={() => nudge(0, -1)}>↓</button>
    <button aria-label="Shorter" disabled={mine.long <= 1} onclick={() => nudge(0, 0, -1)}>−</button><button aria-label="Longer" onclick={() => nudge(0, 0, 1)}>+</button>
    {#if !free}<button class={{ on: d.slide[mine.at] }} onclick={() => write([["slide", mine!.at, d.slide[mine!.at] ? 0 : 1]])}>Slide</button><button class={{ on: mine.force > 0.95 }} onclick={() => write([["force", mine!.at, mine!.force > 0.95 ? 0.7 : 1]])}>Accent</button>{/if}
    <button aria-label="Take the note away" onclick={() => { write(gone(d, mine!)); chosen = undefined; }}>✕</button>
  </div>
{:else if !off && !area}<p class="tip">Tap to put a note in. Drag one to move it, or its end to make it longer.</p>{/if}
