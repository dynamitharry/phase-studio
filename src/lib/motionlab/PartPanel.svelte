<script lang="ts">
  // Everything about one thing on the surface: what it is called, what it is, every number
  // of it, and the rules it is in.
  import type { Snippet } from "svelte";
  import { ArrowLeft, ChevronDown, Copy, FlipHorizontal2, Trash2 } from "lucide-svelte";
  import { about, called, circle, evenly, groupAt, isLive, spiral, type Machine, type Num, type Part } from "./machine";
  import NumBox from "./NumBox.svelte";

  let { m, k, now, change, set, begin, end, dial, remove, copy, tell, bend, bending, back, does, full, all }: {
    m: Machine; k: Part;
    now?: Record<string, number>;
    /** The part as it will be, as one step that can be undone. */
    change: (k: Part) => void;
    set: (k: Part) => void;
    begin: () => void; end: () => void;
    dial: (key: string) => void;
    remove: () => void; copy: () => void;
    tell: (s: string) => void;
    bend: () => void; bending: boolean;
    /** To the list of everything. */
    back: () => void;
    /** What it does, which stands before how it is made. */
    does: Snippet;
    /** Every number is shown, and not only those that most would want. */
    full: boolean; all: () => void;
  } = $props();
  const a = $derived(about[k.kind]);
  const swings = $derived(k.kind === "body" && m.parts.some((j) => j.kind === "joint" && j.o.form !== "spring" && j.o.a === k.id));
  /** Numbers that do nothing now are not shown. */
  const numbers = $derived(a.props.filter((p) => !(
    (k.kind === "body" && ((k.o.on && ["x", "y", "heading"].includes(p.key)) || (!k.o.on && p.key === "at") || (swings && ["x", "y", "heading", "speed"].includes(p.key)) || (k.o.still === "yes" && !k.o.on && ["speed", "heading"].includes(p.key)))) ||
    (k.kind === "emitter" && !k.o.on && p.key === "at") ||
    (k.kind === "joint" && (k.o.form === "spring" ? ["pull", "start"].includes(p.key) || (!!k.o.b && ["x", "y"].includes(p.key)) : p.key === "stiff")) ||
    (k.kind === "field" && ((k.o.form !== "flow" && p.key === "turn"))) ||
    (k.kind === "path" && p.key === "morph" && !k.o.into) ||
    ((k.kind === "zone" || k.kind === "field") && k.o.follow && ["x", "y"].includes(p.key))
  )));
  const choices = $derived(a.choices.filter((c) => !(k.kind === "path" && c.key === "next" && k.o.end !== "on") && !(k.kind === "path" && c.key === "end" && k.o.wall === "yes") && !(k.kind === "joint" && c.key === "b" && k.o.form !== "spring") && !(k.kind === "body" && c.key === "pace" && !k.o.on) && !(k.kind === "body" && c.key === "still" && (k.o.on || swings))));
  /** What is changed most, for each kind of thing. */
  const first: Record<string, string[]> = { body: ["on", "still", "speed", "size"], emitter: ["on", "speed", "heading", "most"], path: ["wall", "end", "next"], switch: ["on", "to", "open"], joint: ["form", "a", "b", "length", "pull", "stiff"], field: ["form", "strength", "reach"], zone: ["form", "w", "h"], cells: ["edge"], plant: ["reach", "bend", "fork"], clock: ["every"], memory: ["value", "high", "over"], signal: ["way", "value"], note: ["text"] };
  /** Something that follows something else is never out of sight. */
  const shown = (key: string) => full || first[k.kind].includes(key) || isLive(k.v[key]) || (key === "tag" && !!k.o.tag);
  const rest = $derived([...choices, ...numbers].filter((c) => !first[k.kind].includes(c.key)).length);
  const num = (key: string, v: Num) => set({ ...k, v: { ...k.v, [key]: v } });
  const choose = (key: string, v: string) => change({ ...k, o: { ...k.o, [key]: v } });
  const many = (list: number[], n: number) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((x, y) => x - y));
  const middle = () => { const p = k.points!, xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(0.5, Math.max(...xs) - Math.min(...xs)), h: Math.max(0.5, Math.max(...ys) - Math.min(...ys)) }; };
  const near = (v: number) => +v.toFixed(3);
  function shape(what: string) {
    const c = middle(), r = Math.max(c.w, c.h) / 2,
      put = (p: number[]) => p.map((v, i) => near(v + (i % 2 ? c.y : c.x)));
    const poly = (n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = (Math.PI * 2 * (i % n)) / n + Math.PI / 2; return [r * Math.cos(t), r * Math.sin(t)]; }).flat();
    const points = what === "circle" ? circle(r, 48, c.x, c.y) : what === "spiral" ? put(spiral(3, r * 0.12, r, 96)) : what === "square" ? put([-r, -r, r, -r, r, r, -r, r, -r, -r]) : what === "triangle" ? put(poly(3)) : what === "star" ? put(Array.from({ length: 11 }, (_, i) => { const t = (Math.PI * 2 * (i % 10)) / 10 + Math.PI / 2, q = i % 2 ? r * 0.45 : r; return [q * Math.cos(t), q * Math.sin(t)]; }).flat())
      : what === "eight" ? put(Array.from({ length: 49 }, (_, i) => { const t = (Math.PI * 2 * (i % 48)) / 48; return [r * Math.sin(t), r * 0.9 * Math.sin(t) * Math.cos(t)]; }).flat()) : what === "wave" ? put(Array.from({ length: 49 }, (_, i) => [-r + (2 * r * i) / 48, r * 0.3 * Math.sin((i / 48) * Math.PI * 4)]).flat()) : [near(c.x - r), near(c.y), near(c.x + r), near(c.y)];
    if (points) change({ ...k, points });
  }
  function smooth() {
    const p = k.points!, closed = Math.hypot(p[0] - p.at(-2)!, p[1] - p.at(-1)!) < 1e-6, n = Math.min(80, Math.max(24, p.length)), q = evenly(p, n), out = [...q];
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) for (const o of [0, 1]) {
      const a = i ? i - 1 : closed ? n - 2 : -1, b = i < n - 1 ? i + 1 : closed ? 1 : -1;
      if (a >= 0 && b >= 0) out[2 * i + o] = near((out[2 * a + o] + 2 * out[2 * i + o] + out[2 * b + o]) / 4);
    }
    if (closed) ((out[2 * n - 2] = out[0]), (out[2 * n - 1] = out[1]));
    change({ ...k, points: out });
  }
  const turnRound = () => change({ ...k, points: Array.from({ length: k.points!.length / 2 }, (_, i) => k.points!.slice(k.points!.length - 2 * i - 2, k.points!.length - 2 * i)).flat() });
  function size(w: number, h: number) {
    const old = k.live!;
    change({ ...k, live: Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => old[y]?.[x] ?? ".").join("")) });
  }
  const laws: [string, number[], number[], string?][] = [["Life", [3], [2, 3]], ["Seeds", [2], []], ["Maze", [3], [1, 2, 3, 4, 5]], ["Coral", [3], [4, 5, 6, 7, 8]], ["Replicator", [1, 3, 5, 7], [1, 3, 5, 7]], ["Row by row", [1], [], ".......x................."]];
  const kinds = $derived(new Set(m.parts.map((q) => q.o.tag).filter(Boolean)));
  const uid = $props.id();
</script>

<div class="part">
  <button class="all" onclick={back}><ArrowLeft />All things</button>
  <div class="top">
    <input class="name" aria-label="Name" maxlength="40" placeholder={called(m, k.id)} value={k.name ?? ""} onchange={(e) => change({ ...k, name: e.currentTarget.value.trim() || undefined })} />
    <button class={["small", { out: k.off }]} aria-pressed={!k.off} title={k.off ? "Use it again" : "Leave it out for now"} onclick={() => change({ ...k, off: k.off ? undefined : true })}>{k.off ? "Off" : "On"}</button>
    <button class="small" aria-label="Another one like it" title="Another one like it" onclick={copy}><Copy /></button>
    <button class="small" aria-label={`Remove ${called(m, k.id)}`} title="Remove it" onclick={remove}><Trash2 /></button>
  </div>
  <p class="hint">{a.says}{groupAt(m, k.id) ? `. Part of ${groupAt(m, k.id)!.name}` : ""}.</p>

  {@render does()}

  <h3>What it is like</h3>
  {#if k.kind === "path"}
    <div class="wrap">
      <button aria-pressed={bending} title="Pull at the line to change it" onclick={bend}>Bend it</button>
      <button onclick={smooth}>Smoother</button>
      <button title="The other way, for what moves on it and for what crosses it" onclick={turnRound}><FlipHorizontal2 />Turn round</button>
      <select aria-label="Another shape" value="" onchange={(e) => { shape(e.currentTarget.value); e.currentTarget.value = ""; }}><option value="" disabled>Another shape</option>{#each [["line", "Straight line"], ["circle", "Circle"], ["spiral", "Spiral"], ["eight", "Figure of eight"], ["wave", "Wave"], ["square", "Square"], ["triangle", "Triangle"], ["star", "Star"]] as [v, name] (v)}<option value={v}>{name}</option>{/each}</select>
    </div>
  {:else if k.kind === "cells"}
    <div class="line"><span>law</span><select aria-label="A known law" value="" onchange={(e) => { const l = laws.find((l) => l[0] === e.currentTarget.value); if (l) change({ ...k, born: l[1], stay: l[2], near: l[3] ?? "......xxx..x.x..xxx......" }); e.currentTarget.value = ""; }}><option value="" disabled>Begin from a known one</option>{#each laws as [name] (name)}<option>{name}</option>{/each}</select></div>
    {#each [["born", "born with"], ["stay", "stays with"]] as [key, says] (key)}
      <div class="line"><span>{says}</span><div class="counts" role="group" aria-label={`${says} so many neighbours`}>{#each Array.from({ length: Math.max(8, [...k.near!].filter((c) => c === "x").length) + 1 }, (_, i) => i) as n (n)}<button aria-pressed={(key === "born" ? k.born! : k.stay!).includes(n)} aria-label={`${n} neighbours`} onclick={() => change({ ...k, [key]: many(key === "born" ? k.born! : k.stay!, n) })}>{n}</button>{/each}</div></div>
    {/each}
    <div class="line"><span>neighbours</span>
      <div class="near" role="group" aria-label="Which cells count as neighbours">{#each [...k.near!] as c, i (i)}{#if i === 12}<i></i>{:else}<button aria-pressed={c === "x"} aria-label={`${Math.abs((i % 5) - 2)} ${i % 5 < 2 ? "left" : "right"}, ${Math.abs(Math.floor(i / 5) - 2)} ${i < 10 ? "up" : "down"}`} onclick={() => change({ ...k, near: k.near!.slice(0, i) + (c === "x" ? "." : "x") + k.near!.slice(i + 1) })}></button>{/if}{/each}</div>
      <p class="hint side">The one in the middle is the cell. Those that are lit count.</p>
    </div>
    <div class="line"><span>size</span><select aria-label="Columns" value={k.live![0].length} onchange={(e) => size(+e.currentTarget.value, k.live!.length)}>{#each [...new Set([4, 6, 8, 12, 16, 24, 32, k.live![0].length])].sort((x, y) => x - y) as n (n)}<option value={n}>{n} across</option>{/each}</select><select aria-label="Rows" value={k.live!.length} onchange={(e) => size(k.live![0].length, +e.currentTarget.value)}>{#each [...new Set([2, 3, 4, 6, 8, 12, 16, 24, 32, k.live!.length])].sort((x, y) => x - y) as n (n)}<option value={n}>{n} high</option>{/each}</select></div>
    <div class="wrap"><button onclick={() => change({ ...k, live: k.live!.map((r) => ".".repeat(r.length)) })}>Empty</button><button onclick={() => change({ ...k, live: k.live!.map((r) => [...r].map(() => (Math.random() < 0.28 ? "x" : ".")).join("")) })}>Throw some</button></div>
    <p class="hint">Tap or draw in it to write cells while it is chosen.</p>
  {:else if k.kind === "note"}
    <textarea aria-label="Words" rows="3" maxlength="280" value={k.o.text} onchange={(e) => choose("text", e.currentTarget.value)}></textarea>
  {/if}

  {#each choices.filter((c) => shown(c.key)) as c (c.key)}
    {#if !(k.kind === "note" && c.key === "text")}
      <div class="line"><label for={uid + c.key} title={c.says}>{c.label}</label>
        {#if c.free}
          <input id={uid + c.key} list={uid + "tags"} maxlength="24" placeholder="none" value={k.o[c.key] ?? ""} onchange={(e) => choose(c.key, e.currentTarget.value.trim())} /><datalist id={uid + "tags"}>{#each kinds as t (t)}<option value={t}></option>{/each}</datalist>
        {:else if c.part}
          <select id={uid + c.key} value={k.o[c.key] ?? ""} onchange={(e) => choose(c.key, e.currentTarget.value)}><option value="">nothing</option>{#each m.parts.filter((q) => q.kind === c.part && q.id !== k.id) as q (q.id)}<option value={q.id}>{called(m, q.id)}</option>{/each}</select>
        {:else}
          <select id={uid + c.key} value={k.o[c.key] ?? c.value} onchange={(e) => choose(c.key, e.currentTarget.value)}>{#each c.options as [v, name] (v)}<option value={v}>{name}</option>{/each}</select>
        {/if}
      </div>
    {/if}
  {/each}
  {#each numbers.filter((p) => shown(p.key)) as p (p.key)}
    <NumBox {m} label={p.label} value={k.v[p.key]} set={(v) => num(p.key, v)} {begin} {end} min={p.min} max={p.max} step={p.step} unit={k.kind === "body" && p.key === "speed" && k.o.pace === "laps" ? "laps" : p.unit} log={p.log} says={p.says} now={now?.[p.key]} or={p.value} dial={() => dial(p.key)} />
  {/each}
  {#if rest}<button class="rest" aria-expanded={full} onclick={all}><ChevronDown />{full ? "Only what matters most" : "Everything about it"}</button>{/if}
</div>

<style>
  h3 { padding: 12px 0 5px; font: 750 13px var(--display); }
  .rest { width: 100%; margin-top: 6px; padding: 8px 0; justify-content: flex-start; color: var(--sub); border-top: 1px solid var(--line); border-radius: 0; }
  .rest:hover { color: var(--ink); background: transparent; }
  .rest[aria-expanded="true"] :global(svg) { transform: rotate(180deg); }
  .top { display: flex; align-items: center; }
  .all { padding: 4px 8px 4px 0; color: var(--sub); }
  .all:hover { color: var(--ink); background: transparent; }
  .small.out { color: var(--warn); }
  .name { flex: 1; min-width: 0; padding: 6px 6px 6px 0; font: 750 15px var(--display); color: var(--ink); background: transparent; border: 0; border-bottom: 1px solid transparent; outline: none; }
  .name:hover, .name:focus { border-bottom-color: var(--edge); }
  .name::placeholder { color: var(--ink); }
  .hint { padding: 0 0 7px; color: var(--sub); line-height: 1.45; }
  .side { flex: 1; padding: 0 0 0 6px; }
  .line { display: flex; align-items: center; gap: 6px; min-height: 33px; }
  .line > label, .line > span { width: 84px; flex-shrink: 0; color: var(--sub); }
  .line input { flex: 1; min-width: 0; height: 28px; padding: 0 7px; font: 12px var(--ui); color: var(--ink); background: var(--lift); border: 1px solid transparent; outline: none; }
  .line input:focus, textarea:focus { border-color: var(--ink); }
  textarea { width: 100%; padding: 7px; font: 13px/1.45 var(--ui); color: var(--ink); background: var(--lift); border: 1px solid transparent; outline: none; resize: vertical; }
  input, textarea { user-select: text; -webkit-user-select: text; }
  select { flex: 1; min-width: 0; height: 28px; padding: 0 20px 0 7px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--lift); }
  button { font: 12px var(--ui); gap: 4px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .small { padding: 7px 6px; color: var(--sub); }
  .small[aria-pressed="true"] { color: var(--ink); background: transparent; }
  .small:hover { color: var(--ink); }
  .wrap { display: flex; flex-wrap: wrap; gap: 5px; padding-bottom: 7px; }
  .wrap button { padding: 5px 9px; border: 1px solid var(--edge); }
  .wrap select { flex: 0 1 130px; }
  .counts { display: flex; flex-wrap: wrap; gap: 2px; }
  .counts button { width: 19px; height: 25px; padding: 0; justify-content: center; border: 1px solid var(--edge); font: 11px var(--mono); }
  .near { display: grid; grid-template-columns: repeat(5, 17px); gap: 2px; padding: 4px 0; }
  .near button { width: 17px; height: 17px; padding: 0; border: 1px solid var(--edge); }
  .near button[aria-pressed="true"] { background: var(--good); border-color: var(--good); }
  .near i { width: 17px; height: 17px; background: var(--ink); }
  @media (pointer: coarse) {
    .all, .rest { min-height: 40px; }
    select, .line input { height: 38px; }
    .small { padding: 11px 9px; }
    .wrap button { padding: 10px; }
    .counts button { width: 30px; height: 36px; }
    .near { grid-template-columns: repeat(5, 28px); }
    .near button, .near i { width: 28px; height: 28px; }
  }
</style>
