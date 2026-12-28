<script lang="ts">
  // What is inside the case: the way the sound goes, every module with everything
  // that can be set on it, and what comes from outside.
  import { Copy, CornerUpRight, Ear, Plus, Power, Trash2, X } from "lucide-svelte";
  import { MIXER, connected, find, inputs, kindOf, same, title, type Cable, type Group, type Patch, type Values } from "../patch/graph";
  import { moduleOf, modules } from "../patch/modules";
  import { declared } from "./check";
  import { dialsIn, players, says, treats, turnedTo, valueOf, type Dial } from "./portable";
  import { exposed, goalsOf, leaning } from "./wires";
  import { fitting, joined, lastOf, layers, neighbours, released, shelves, withModule, withoutModule, type Stop } from "./signal";
  let { p, g, inPatch, edit, turn, at, begin, end, focus = $bindable(""), learning, learned, cancel, reveal, inside, openLab, gone }: {
    p: Patch;
    g: Group;
    /** It stands in a patch, so there is something around it. */
    inPatch: boolean;
    edit: (next: Patch) => void;
    turn: (node: string, more: Values) => void;
    at: (d: Dial) => number;
    begin: () => void;
    end: () => void;
    /** The module that is looked at. */
    focus?: string;
    /** The control that waits to be shown what it moves. */
    learning?: string;
    learned: (d: Dial) => void;
    cancel: () => void;
    /** Show it in Patch, where it can be drawn on and cabled freely. */
    reveal?: (node: string) => void;
    /** All of them in Patch, on their own. */
    inside?: () => void;
    openLab?: (node: string) => void;
    /** A module was taken away, and these controls had it. */
    gone: (name: string, controls: string[]) => void;
  } = $props();
  let beats = $state(0),
    adding = $state(false);
  // Something else may move a value too, so they are read again now and then.
  $effect(() => {
    const t = setInterval(() => beats++, 200);
    return () => clearInterval(t);
  });
  const order = $derived(layers(p, g)),
    mods = $derived(order.map((k) => ({ ...k, n: find(p, k.id)! }))),
    dials = $derived(dialsIn(p, g)),
    near = $derived(inPatch ? neighbours(p, g) : []),
    sounding = $derived(players(p, g).length > 0 || treats(p, g.members).length > 0),
    goals = $derived(goalsOf(p, g));
  const holders = (d: Dial) => (g.look?.case ? g.look.case.parts.filter((k) => k.dests.some((q) => q.to === `node/${d.node}/${d.key}`)).map((k) => k.label || "a control") : g.knobs.some((k) => k.node === d.node && k.key === d.key) ? [d.label] : []);
  const groupOfKind = (id: string) => { const m = moduleOf(find(p, id)!); return m.out === "mod" ? "mod" : m.out === "image" ? "pic" : ["notes", "rhythm"].includes(kindOf(p, id)) ? "notes" : "sound"; };

  // --- the map ---------------------------------------------------------------------------
  const W = 148, H = 46, GX = 44, GY = 12;
  const map = $derived.by(() => {
    const cols = new Map<number, string[]>();
    for (const k of order) cols.set(k.at, [...(cols.get(k.at) ?? []), k.id]);
    const outs = near.filter((s) => p.cables.some((c) => c.to === s.id && g.members.includes(c.from))),
      ins = near.filter((s) => !outs.includes(s)),
      list = [...cols.keys()].sort((a, b) => a - b),
      shift = ins.length ? 1 : 0,
      spots = new Map<string, { x: number; y: number }>(),
      put = (ids: string[], col: number) => ids.forEach((id, i) => spots.set(id, { x: col * (W + GX), y: i * (H + GY) }));
    put(ins.map((s) => s.id), 0);
    list.forEach((k, i) => put(cols.get(k)!, i + shift));
    put(outs.map((s) => s.id), list.length + shift);
    const all = [...spots.values()],
      lines = p.cables.filter((c) => spots.has(c.from) && spots.has(c.to) && (g.members.includes(c.from) || g.members.includes(c.to))).map((c) => {
        const a = spots.get(c.from)!, b = spots.get(c.to)!, x = a.x + W, y = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, m = Math.max(18, (x2 - x) / 2);
        return { c, kind: groupOfKind(c.from), d: `M${x} ${y} C${x + m} ${y} ${x2 - m} ${y2} ${x2} ${y2}` };
      });
    return { spots, lines, outside: [...ins, ...outs], w: Math.max(W, ...all.map((q) => q.x + W)) + 4, h: Math.max(H, ...all.map((q) => q.y + H)) + 4 };
  });
  let list = $state<HTMLElement>();
  function show(id: string) {
    focus = id;
    list?.querySelector(`[data-module-card="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // --- values --------------------------------------------------------------------------------
  let held = false;
  function start() {
    if (held || learning) return;
    held = true;
    begin();
  }
  function rest() {
    if (!held) return;
    held = false;
    end();
  }
  function slid(e: Event & { currentTarget: HTMLInputElement }, d: Dial) {
    if (learning) {
      // It only shows which one. Where it stands is as it was.
      e.currentTarget.value = String(at(d));
      if (e.isTrusted) learned(d);
      return;
    }
    start();
    turn(d.node, { [d.key]: valueOf(d, +e.currentTarget.value) });
  }
  const pick = (d: Dial, v: any) => (learning ? learned(d) : (begin(), turn(d.node, { [d.key]: v }), end()));

  // --- modules ----------------------------------------------------------------------------------
  function add(type: string) {
    const made = withModule(p, g.id, type);
    edit(made.patch);
    adding = false;
    setTimeout(() => show(made.id), 60);
  }
  function remove(id: string) {
    const name = title(find(p, id)!),
      had = leaning(p, g, id);
    let next = withoutModule(p, id);
    // An empty case is still a case.
    if (!next.groups?.some((k) => k.id === g.id)) {
      if (inPatch) return gone(name, ["*"]);
      next = { ...next, groups: [{ ...g, members: [], knobs: [] }] };
    }
    edit(next);
    gone(name, had);
  }
  const take = (s: Stop, fate: "in" | "copy") => (edit(joined(p, g.id, s.id, fate)), setTimeout(() => show(s.id), 60));
  /** What plugs into this socket now, and what could. */
  const plugged = (id: string, port: string) => inputs(p, id, port)[0]?.from ?? "";
  function plug(id: string, port: string, from: string) {
    const cut = { ...p, cables: p.cables.filter((c) => c.to !== id || c.port !== port) };
    const next = from ? connected(cut, { from, to: id, port }) : cut;
    if (next) edit(next);
  }
  function move(from: string, to: string) {
    const [, id, key] = to.split("/"),
      next = connected({ ...p, cables: p.cables.filter((c) => c.to !== id || c.port !== key) }, { from, to: id, port: key });
    if (next) edit(next);
  }
  const moved = (id: string): Cable[] => p.cables.filter((c) => c.from === id && c.to !== MIXER && moduleOf(find(p, c.to)!).params.some((a) => a.key === c.port));
  const unplug = (c: Cable) => edit({ ...p, cables: p.cables.filter((k) => !same(k, c)) });
  /** Cables from outside that end in here, and are not told of on the case. */
  const loose = $derived(p.cables.filter((c) => g.members.includes(c.to) && !g.members.includes(c.from) && !declared(p, g, c.to, c.port)));
</script>

{#snippet value(d: Dial, _beat: number)}
  {const c = $derived(inputs(p, d.node, d.key)[0])}
  {const on = $derived(holders(d))}
  {const name = $derived(d.param.full ?? d.label)}
  <div class={["value", { waits: !!learning }]} data-value={`node/${d.node}/${d.key}`}>
    <span class="name">{name}{#if on.length}<em title="On the panel">{on.join(", ")}</em>{/if}</span>
    <output>{says(d)}</output>
    {#if d.param.options}
      {#if d.param.options.length <= 5}
        <div class="opts" role="group" aria-label={name}>{#each d.param.options as o}<button aria-pressed={d.n.values[d.key] === o} onclick={() => pick(d, o)}>{says(d, o)}</button>{/each}</div>
      {:else}<select aria-label={name + " on " + title(d.n)} value={String(d.n.values[d.key])} onchange={(e) => pick(d, d.param.options!.find((o) => String(o) === e.currentTarget.value))}>{#each d.param.options as o}<option value={String(o)}>{says(d, o)}</option>{/each}</select>{/if}
    {:else}
      <input type="range" min="0" max="1" step="0.001" aria-label={name + " on " + title(d.n)} aria-valuetext={says(d)} value={at(d)} style:--v={at(d) * 100 + "%"} oninput={(e) => slid(e, d)} onchange={rest} onpointerup={rest} onpointercancel={rest} onblur={rest} />
    {/if}
    {#if c && !c.how}<small>{title(find(p, c.from)!)} {c.off ? "is paused and does not move it" : "moves it"}{g.members.includes(c.from) ? "" : ", from outside"}. <button class="link" onclick={() => unplug(c)}>Take the cable away</button></small>{/if}
    {#if learning}<button class="this" onclick={() => learned(d)}>This one</button>{/if}
  </div>
{/snippet}
{#snippet tiles(only: typeof shelves)}
  {#each only as s (s.title)}
    <h4>{s.title}<small>{s.says}</small></h4>
    <div class="tiles">{#each s.types as t (t)}<button title={modules[t].blurb} onclick={() => add(t)}><b>{modules[t].title}</b><span>{modules[t].blurb}</span></button>{/each}</div>
  {/each}
{/snippet}

<div class="build">
  {#if learning}
    <div class="listening" role="status"><Ear /><span><b>{learning} is listening.</b> Move what it should turn. Music and automation are not heard here.</span><button class="bordered" onclick={cancel}>Cancel</button></div>
  {/if}
  {#if mods.length}
    <div class="map" role="group" aria-label="The way through it">
      <div class="paper" style:width={map.w + "px"} style:height={map.h + "px"}>
        <svg width={map.w} height={map.h} aria-hidden="true">{#each map.lines as l}<path class={l.kind} d={l.d} />{/each}</svg>
        {#each map.outside as s (s.id)}
          {const q = $derived(map.spots.get(s.id)!)}
          <span class="node outside" style:left={q.x + "px"} style:top={q.y + "px"} style:width={W + "px"} style:height={H + "px"}><b>{s.name}</b><small>outside</small></span>
        {/each}
        {#each mods as k (k.id)}
          {const q = $derived(map.spots.get(k.id)!)}
          <button class={["node", groupOfKind(k.id), { off: k.n.off }]} aria-pressed={focus === k.id} style:left={q.x + "px"} style:top={q.y + "px"} style:width={W + "px"} style:height={H + "px"} onclick={() => show(k.id)}><b>{title(k.n)}</b><small>{moduleOf(k.n).title}</small></button>
        {/each}
      </div>
      <p class="legend"><span class="sound">sound</span><span class="notes">notes</span><span class="mod">movement</span>{#if inside}<button onclick={inside}><CornerUpRight />Look inside in Patch</button>{/if}</p>
    </div>
  {/if}
  <div class="floor">
    <div class="list" bind:this={list}>
      {#if !sounding}
        <section class="first">
          <h3>{mods.length ? "Nothing in it makes a sound yet" : "Begin with what makes the sound"}</h3>
          <p>Press one, and it is in the case with a panel to play it on. Or choose something that changes a sound, for an effect.</p>
          {@render tiles(shelves.slice(0, 2))}
        </section>
      {:else if !inPatch && mods.length < 2}
        <p class="next">It makes a sound. Try the keys in <b>Play</b>, or add something that changes it.</p>
      {/if}
      <div class="cards">
        {#each mods as k (k.id)}
          {const m = $derived(moduleOf(k.n))}
          {const mine = $derived(dials.filter((d) => d.node === k.id))}
          <article class={[groupOfKind(k.id), { focus: focus === k.id, off: k.n.off }]} data-module-card={k.id} aria-label={title(k.n)}>
            <header>
              <h3>{title(k.n)}{#if m.title !== title(k.n)}<small>{m.title}</small>{/if}</h3>
              {#if !learning}
                {#if m.group === "Effects"}<button aria-pressed={!k.n.off} title={k.n.off ? "Turn it on" : "Let the sound past it"} aria-label={(k.n.off ? "Turn on " : "Turn off ") + title(k.n)} onclick={() => edit({ ...p, nodes: p.nodes.map((n) => (n.id === k.id ? { ...n, off: !n.off } : n)) })}><Power /></button>{/if}
                {#if k.n.type === "vShader" && openLab}<button class="bordered" onclick={() => openLab?.(k.id)}>Shader Lab</button>{/if}
                {#if reveal}<button title="Show it in Patch" aria-label={"Show " + title(k.n) + " in Patch"} onclick={() => reveal?.(k.id)}><CornerUpRight /></button>{/if}
                <button title="Take it away" aria-label={"Take away " + title(k.n)} onclick={() => remove(k.id)}><Trash2 /></button>
              {/if}
            </header>
            {#each mine as d (d.key)}{@render value(d, beats)}{:else}<p>{m.blurb}. Nothing to turn here.</p>{/each}
            {#if ["steps", "drums"].includes(k.n.type)}<p>Its steps are set in <b>Play</b>, on the case.</p>{/if}
            {#if !learning}
              {#each m.inputs.filter((i) => !(i.port === "in" && ["Instruments"].includes(m.group) && k.n.type === "drums")) as i (i.port)}
                {const from = $derived(plugged(k.id, i.port))}
                {const can = $derived(fitting(p, g, k.id, i.port))}
                {#if from || can.length}
                  <label class="wire">{i.label}<select aria-label={i.label + " of " + title(k.n)} value={from} onchange={(e) => plug(k.id, i.port, e.currentTarget.value)}><option value="">Nothing</option>{#if from && !can.some((n) => n.id === from)}<option value={from}>{title(find(p, from)!)}{g.members.includes(from) ? "" : " (outside)"}</option>{/if}{#each can as n (n.id)}<option value={n.id}>{title(n)}</option>{/each}</select></label>
                {/if}
              {/each}
              {#if m.out === "mod"}
                {#each moved(k.id) as c}{const a = $derived(moduleOf(find(p, c.to)!).params.find((q) => q.key === c.port)!)}<p class="goes">Moves {a.full ?? a.label} on {title(find(p, c.to)!)} <button aria-label={"Stop moving " + a.label} onclick={() => unplug(c)}><X /></button></p>{/each}
                <label class="wire">{moved(k.id).length ? "Moves this too" : "Choose what it moves"}<select aria-label={"What " + title(k.n) + " moves"} value="" onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.value = ""; if (v) move(k.id, v); }}><option value="">Choose</option>{#each goals.filter((t) => t.node !== k.id && t.dial.param.mod && !t.dial.param.options) as t (t.to)}<option value={t.to}>{t.name} on {t.of}{t.moved ? " (now " + t.moved + ")" : ""}</option>{/each}</select></label>
              {/if}
            {/if}
          </article>
        {/each}
      </div>
    </div>
    {#if !learning}
      <aside aria-label="Add and take in">
        {#if near.length}
          <h3>Beside the case</h3>
          <p>Cabled to it in the patch, and not in it.</p>
          {#each near as s (s.id)}
            <div class="near" data-near={s.name}>
              <b>{s.name}</b><small>{s.kind}{s.does ? ", " + s.does : ", after it"}. {s.why}</small>
              <div class="acts">
                {#if s.can.includes("in")}<button class="bordered" onclick={() => take(s, "in")}><Plus />Take it in</button>{/if}
                {#if s.can.includes("copy")}<button class="bordered" onclick={() => take(s, "copy")}><Copy />Take a copy</button>{/if}
                {#each loose.filter((c) => c.from === s.id).slice(0, 1) as c}<button class="bordered" title="A way in that everybody can see on the case" onclick={() => edit(exposed(p, g.id, c.to, c.port))}>Give it a socket</button>{/each}
              </div>
            </div>
          {/each}
        {/if}
        {#if sounding}
          <button class="bordered full" aria-expanded={adding} onclick={() => (adding = !adding)}><Plus />Add a module</button>
          {#if adding}{@render tiles(shelves)}{:else if lastOf(p, g)}<p>An effect goes after {title(find(p, lastOf(p, g)!)!)}, last of all.</p>{/if}
        {/if}
        {#if inPatch && mods.length > 1}
          <details><summary>Leave a module outside</summary><p>It goes back to the patch, with its cables. Controls that turn it lose it.</p>{#each mods as k (k.id)}<button class="bordered full" onclick={() => { const had = leaning(p, g, k.id), name = title(k.n); edit(released(p, g.id, k.id)); gone(name, had); }}>{title(k.n)}</button>{/each}</details>
        {/if}
      </aside>
    {/if}
  </div>
</div>

<style>
  .build { flex: 1; display: flex; flex-direction: column; min-height: 0; --mod: var(--good); --note: var(--warn); }
  .listening { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 16px; color: var(--ink); background: var(--on); border-bottom: 2px solid var(--accent); }
  .listening span { flex: 1; line-height: 1.4; }
  .listening button { min-height: 40px; }
  .map { flex: none; max-height: 34%; overflow: auto; padding: 14px 16px 6px; border-bottom: 1px solid var(--line); background: var(--panel); overscroll-behavior: contain; }
  .paper { position: relative; margin: 0 auto; }
  .paper svg { position: absolute; inset: 0; pointer-events: none; }
  path { fill: none; stroke: var(--accent); stroke-width: 2.5; }
  path.mod { stroke: var(--mod); stroke-dasharray: 7 5; }
  path.notes { stroke: var(--note); stroke-dasharray: 2 5; stroke-linecap: round; }
  .node { position: absolute; display: grid; align-content: center; justify-content: start; justify-items: start; gap: 2px; padding: 0 12px; text-align: left; border: 1px solid var(--edge); border-left: 4px solid var(--accent); background: var(--bg); overflow: hidden; }
  .node.mod { border-left: 4px dashed var(--mod); }
  .node.notes { border-left: 4px dotted var(--note); }
  .node.outside { border: 1px dashed var(--sub); background: none; color: var(--sub); }
  .node.off b { text-decoration: line-through; }
  .node b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; font: 700 14px/1.1 var(--display); color: var(--ink); }
  .node small { color: var(--sub); font-size: 11px; }
  .node[aria-pressed="true"] { background: var(--rail); box-shadow: 0 0 0 2px var(--ink); }
  .legend { display: flex; justify-content: center; align-items: center; gap: 18px; margin: 8px 0 2px; font-size: 11px; color: var(--sub); }
  .legend span { padding-bottom: 2px; border-bottom: 2.5px solid var(--accent); }
  .legend button { min-height: 40px; }
  .legend .mod { border-bottom: 2.5px dashed var(--mod); }
  .legend .notes { border-bottom: 2.5px dotted var(--note); }
  .floor { flex: 1; display: flex; min-height: 0; }
  .list { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 16px 40px; }
  .cards { columns: 300px; column-gap: 12px; }
  /* A block that stands in the line: Safari puts the space under a card on top of the next column. */
  article { display: inline-block; width: 100%; vertical-align: top; break-inside: avoid; margin: 0 0 12px; padding: 4px 14px 12px; border: 1px solid var(--line); border-top: 4px solid var(--accent); background: var(--panel); }
  article.mod { border-top: 4px dashed var(--mod); }
  article.notes { border-top: 4px dotted var(--note); }
  article.focus { outline: 2px solid var(--ink); }
  article header { display: flex; gap: 2px; height: auto; min-height: 46px; padding: 0; border: 0; background: none; }
  article header button { min-width: 42px; min-height: 42px; }
  h3 { flex: 1; margin: 0; font: 750 17px/1.15 var(--display); color: var(--ink); }
  h3 small { margin-left: 9px; font: 12px var(--ui); color: var(--sub); }
  h4 { display: grid; gap: 2px; margin: 16px 0 7px; font: 700 14px/1.2 var(--display); color: var(--ink); }
  h4 small { font: 12px var(--ui); color: var(--sub); }
  p { margin: 4px 0 8px; line-height: 1.5; color: var(--soft); }
  .value { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 1px 10px; padding: 5px 0; border-top: 1px solid var(--line); }
  .value.waits { padding-left: 8px; box-shadow: inset 3px 0 0 var(--accent); }
  .value .name { color: var(--ink); }
  .value em { margin-left: 8px; padding: 1px 6px; border: 1px solid var(--edge); font: 11px var(--ui); color: var(--sub); }
  .value output { color: var(--ink); font: 12px var(--mono); }
  .value input, .value select, .opts, .value small, .this { grid-column: 1 / -1; }
  .value input { width: 100%; height: 34px; margin: 0; touch-action: pan-y; }
  .value select, .wire select { min-height: 40px; }
  .value small { color: var(--mod); line-height: 1.4; }
  .link { display: inline; padding: 6px 2px; text-decoration: underline; font-size: 12px; }
  .this { min-height: 38px; border: 1px solid var(--accent); color: var(--ink); }
  .opts { display: flex; margin: 4px 0; border: 1px solid var(--line); }
  .opts button { flex: 1; min-height: 38px; }
  .opts button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .wire { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 10px; padding: 6px 0 2px; border-top: 1px solid var(--line); color: var(--soft); }
  .wire select { min-width: 0; }
  .goes { display: flex; align-items: center; justify-content: space-between; margin: 0; }
  .goes button { min-width: 40px; min-height: 40px; }
  aside { flex: none; width: 286px; overflow: auto; overscroll-behavior: contain; padding: 14px 14px 40px; border-left: 1px solid var(--line); background: var(--panel); }
  .near { display: grid; gap: 4px; margin: 0 0 8px; padding: 10px 12px; border: 1px dashed var(--sub); }
  .near b { font: 700 15px/1.15 var(--display); color: var(--ink); }
  .near small { line-height: 1.4; color: var(--soft); }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
  .bordered { min-height: 42px; border: 1px solid var(--edge); }
  .full { width: 100%; margin: 6px 0; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
  .tiles button { display: grid; justify-items: start; align-content: start; gap: 4px; min-height: 56px; padding: 10px 12px; text-align: left; white-space: normal; border: 1px solid var(--edge); }
  .tiles b { font: 700 14px/1.1 var(--display); color: var(--ink); }
  .tiles span { font-size: 11.5px; line-height: 1.35; color: var(--sub); }
  aside .tiles { grid-template-columns: 1fr; }
  .first { margin: 0 0 18px; }
  .first h3 { font-size: 22px; }
  .next { padding: 10px 14px; border: 1px solid var(--accent); }
  summary { min-height: 40px; padding: 11px 0; cursor: pointer; color: var(--ink); }
  @media (max-width: 900px) { aside { width: 230px; } }
</style>
