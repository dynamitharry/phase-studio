<script lang="ts">
  // Where a panel is put together: what lies where, and what each thing moves.
  import { tick } from "svelte";
  import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, Cable, Copy, CornerUpRight, Crosshair, Fullscreen, Group, Lock, LockOpen, OctagonX, Redo2, Trash2, Undo2, Ungroup, X } from "lucide-svelte";
  import type { Project } from "$lib/projects";
  import type { Session } from "$lib/session.svelte";
  import type { Spatial } from "$lib/space/engine";
  import { find, title } from "$lib/patch/graph";
  import { moduleOf } from "$lib/patch/modules";
  import { playable } from "$lib/patch/hand";
  import Panel from "./Panel.svelte";
  import Reach from "./Reach.svelte";
  import { actual, lostName, tieOf } from "./reach";
  import { marks } from "./paint";
  import { starter } from "./starter";
  import { followed, reaches, voiceOf } from "$lib/portable/portable";
  import type { Hands } from "./hands";
  import type { Panelist } from "./runtime.svelte";
  import { MOST, TALL, WIDE, added, aligned, blank, colours, dest, doubled, kindOf, kinds, moved, sized, together, uid, type Control, type Dest, type Edge, type Surface, type Type } from "./panel";
  let {
    p,
    music,
    desk,
    hands,
    room,
    screen,
    point,
    visit,
    publish,
  }: {
    p: Project;
    music: Session;
    desk: Panelist;
    hands: Hands;
    room: Spatial;
    screen: (el: HTMLCanvasElement | undefined) => void;
    /** Go to the patch and wait there until a value is turned. */
    point: (found: (to: string) => void) => void;
    /** Show a module where it is, in the patch. */
    visit: (node: string) => void;
    publish: () => void;
  } = $props();
  const surface = $derived(p.surface ?? blank());
  const locked = $derived(surface.locked);
  let chosen = $state.raw<string[]>([]),
    device = $state("Fill"),
    adding = $state<{ id: string; at?: number } | undefined>(),
    root = $state<HTMLElement>()!,
    room_ = $state({ w: 800, h: 500 });
  const devices: Record<string, [number, number] | undefined> = { Fill: undefined, Phone: [390, 760], "Phone on its side": [780, 360], Tablet: [1112, 790], Desktop: [1440, 860] };
  const picked = $derived(surface.controls.filter((c) => chosen.includes(c.id)));
  const one = $derived(picked.length === 1 ? picked[0] : undefined);
  const size = $derived(devices[device] ?? [room_.w, room_.h]);
  const scale = $derived(Math.min(1, room_.w / size[0], room_.h / size[1]));
  const folds = $derived(size[0] < 620 && size[0] < size[1]);

  // --- history ---------------------------------------------------------------
  let past = $state.raw<string[]>([]),
    ahead = $state.raw<string[]>([]),
    of = "",
    lastKind = "",
    lastAt = 0;
  $effect(() => {
    // Another project has a history of its own.
    if (of !== p.id) ((of = p.id), (past = []), (ahead = []), (chosen = []));
  });
  const plain = () => $state.snapshot(surface) as Surface;
  /** Keep what it was. Many small changes of one kind are one step back. */
  function commit(next: Surface, kind = "") {
    const now = performance.now();
    if (!kind || kind !== lastKind || now - lastAt > 700) past = [...past.slice(-79), JSON.stringify(plain())];
    lastKind = kind;
    lastAt = now;
    ahead = [];
    p.surface = next;
  }
  function step(back: boolean) {
    const from = back ? past : ahead,
      was = from.at(-1);
    if (!was || locked) return;
    const now = JSON.stringify(plain());
    if (back) ((past = past.slice(0, -1)), (ahead = [...ahead, now]));
    else ((ahead = ahead.slice(0, -1)), (past = [...past, now]));
    lastKind = "";
    p.surface = JSON.parse(was);
    chosen = chosen.filter((id) => p.surface!.controls.some((c) => c.id === id));
  }
  const change = (id: string, more: Partial<Control>, kind = "") => {
    const s = plain();
    commit({ ...s, controls: s.controls.map((c) => (c.id === id ? { ...c, ...more } : c)) }, kind && kind + id);
  };
  const redest = (c: Control, i: number, more: Partial<Dest>, kind = "") => change(c.id, { dests: ($state.snapshot(c.dests) as Dest[]).map((d, k) => (k === i ? { ...d, ...more } : d)) }, kind + i);
  /** The portables in the patch, and what a control has to know to be one of them. */
  const cases = $derived((p.patch?.groups ?? []).filter((g) => g.look));
  const being = (g?: (typeof cases)[number]): Partial<Control> => {
    const patch = $state.snapshot(p.patch) as any;
    return g ? { of: g.id, dests: reaches(patch, $state.snapshot(g) as any), play: { node: voiceOf(patch, g)?.id ?? "", steps: [0], row: 0, octave: 0, cols: 1, rows: 1, touch: true } } : {};
  };
  // It may have got other knobs in the patch since it was put here.
  $effect(() => {
    if (!p.surface || !p.patch) return;
    const next = followed($state.snapshot(p.surface) as Surface, $state.snapshot(p.patch) as any);
    if (next) p.surface = next;
  });
  function add(type: Type) {
    if (surface.controls.length >= MOST) return;
    const more: Partial<Control> = {};
    if (type === "monitor" && surface.controls.some((c) => c.type === "monitor" && c.show === "picture")) more.show = "scope";
    if ((type === "pads" || type === "keys") && p.patch) {
      const all = playable($state.snapshot(p.patch) as any),
        used = surface.controls.map((c) => c.play?.node),
        n = all.find((n) => !used.includes(n.id)) ?? all[0];
      more.play = { node: n?.id ?? "", steps: [0], row: 0, octave: 0, cols: type === "keys" ? 1 : n?.type === "drums" ? 5 : 4, rows: type === "keys" || n?.type === "drums" ? 1 : 2, touch: true };
    }
    if (type === "portable") {
      const used = surface.controls.map((c) => c.of);
      Object.assign(more, being(cases.find((g) => !used.includes(g.id)) ?? cases[0]));
    }
    const made = added(plain(), type, more);
    commit(made.surface);
    chosen = [made.id];
    if (["knob", "fader", "xy", "button"].includes(type)) adding = { id: made.id };
  }
  function remove() {
    const s = plain();
    commit({ ...s, controls: s.controls.filter((c) => !chosen.includes(c.id)) });
    chosen = [];
  }
  function copy() {
    const made = doubled(plain(), chosen);
    commit(made.surface);
    chosen = made.ids;
  }
  function group(on: boolean) {
    const s = plain(),
      id = uid();
    commit({ ...s, controls: s.controls.map((c) => (chosen.includes(c.id) ? { ...c, group: on ? id : undefined } : c)) });
  }
  function lock(on: boolean) {
    hands.panic();
    adding = undefined;
    p.surface = { ...plain(), locked: on };
    if (on) chosen = [];
  }
  /** It takes a moment to open, so that no finger does it by mistake. */
  let holding = $state(false),
    timer: ReturnType<typeof setTimeout>;
  function hold(on: boolean) {
    clearTimeout(timer);
    holding = on;
    if (on) timer = setTimeout(() => ((holding = false), lock(false)), 650);
  }
  const reach = (to: string) => {
    const a = adding,
      c = a && surface.controls.find((c) => c.id === a.id);
    adding = undefined;
    if (!a || !c) return;
    if (a.at !== undefined) return redest(c, a.at, { to });
    if (c.dests.length >= 12) return;
    // On a pad with two directions the second one goes the other way.
    const axis = c.type === "xy" && !c.dests.some((d) => d.axis === "x") ? "x" : "y";
    change(c.id, { dests: [...($state.snapshot(c.dests) as Dest[]), dest(to, axis)] });
  };
  function pointed() {
    const a = $state.snapshot(adding) as typeof adding;
    point((to) => {
      adding = a;
      reach(to);
    });
  }

  // --- moving about ------------------------------------------------------------
  let drag: { id: string; how: "move" | "size"; x: number; y: number; from: Surface; ids: string[]; far: boolean } | undefined;
  function down(e: PointerEvent, id: string, how: "move" | "size") {
    if (e.button || locked) return;
    e.stopPropagation();
    root.focus({ preventScroll: true });
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const all = together(surface, [id]);
      chosen = chosen.includes(id) ? chosen.filter((c) => !all.includes(c)) : [...new Set([...chosen, ...all])];
      return;
    }
    // One of a group that is chosen already: this one alone.
    if (!chosen.includes(id)) chosen = together(surface, [id]);
    if (folds) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { id, how, x: e.clientX, y: e.clientY, from: plain(), ids: how === "size" ? [id] : chosen, far: false };
  }
  function pull(e: PointerEvent) {
    if (!drag) return;
    const dx = Math.round(((e.clientX - drag.x) / scale / size[0]) * WIDE),
      dy = Math.round(((e.clientY - drag.y) / scale / size[1]) * TALL);
    if (!drag.far && !dx && !dy) return;
    if (!drag.far) {
      past = [...past.slice(-79), JSON.stringify(drag.from)];
      ahead = [];
      lastKind = "";
      drag.far = true;
    }
    const c = drag.from.controls.find((c) => c.id === drag!.id)!;
    p.surface = drag.how === "move" ? moved(drag.from, drag.ids, dx, dy) : sized(drag.from, drag.id, c.w + dx, c.h + dy);
  }
  function keys(e: KeyboardEvent) {
    if (locked || adding || (e.target as HTMLElement).closest("input, select, textarea")) return;
    const meta = e.metaKey || e.ctrlKey,
      by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (meta && e.key.toLowerCase() === "z") step(!e.shiftKey);
    else if (meta && e.key.toLowerCase() === "a") chosen = surface.controls.map((c) => c.id);
    else if (!chosen.length) return;
    else if (meta && e.key.toLowerCase() === "d") copy();
    else if (["Delete", "Backspace"].includes(e.key)) remove();
    else if (e.key === "Escape") chosen = [];
    else if (by && e.shiftKey && one) commit(sized(plain(), one.id, one.w + by[0], one.h + by[1]), "size");
    else if (by) commit(moved(plain(), chosen, by[0], by[1]), "move");
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const edges: [Edge, any, string][] = [
    ["left", AlignStartVertical, "Left edges in line"],
    ["centre", AlignCenterVertical, "Centres above each other"],
    ["right", AlignEndVertical, "Right edges in line"],
    ["top", AlignStartHorizontal, "Tops in line"],
    ["middle", AlignCenterHorizontal, "Middles beside each other"],
    ["bottom", AlignEndHorizontal, "Bottoms in line"],
  ];
  const stepsOf = (text: string) => text.split(/[\s,]+/).filter((v) => v && Number.isFinite(+v)).slice(0, 6).map((v) => Math.round(+v) - 1);
  const players = $derived(p.patch ? playable(p.patch) : []);
  const pictures = $derived(p.patch?.nodes.filter((n) => moduleOf(n).out === "image" && !n.off) ?? []);
  const broken = $derived(surface.controls.filter((c) => c.dests.some((d) => !desk.targets.has(d.to)) || (c.play && !(c.type === "portable" && !c.play.node && cases.some((g) => g.id === c.of)) && !players.some((n) => n.id === c.play!.node))));
  // The numbers beside each thing it moves follow the music.
  let beat = $state(0);
  $effect(() => {
    if (!one?.dests.length) return;
    const t = setInterval(() => beat++, 90);
    return () => clearInterval(t);
  });
  const standing = (d: Dest) => {
    void beat;
    const t = desk.targets.get(d.to),
      v = t && actual(t);
    return v === undefined ? "not set" : t!.show(v);
  };
  // --- what is connected to what -------------------------------------------------
  const movers: Type[] = ["knob", "fader", "xy", "button"];
  const ties = $derived(new Map(surface.controls.map((c) => [c.id, tieOf(c, p, desk.targets)])));
  const called = (c: Control) => c.label || kindOf(c.type).title;
  const said = (id: string) => {
    const t = ties.get(id);
    return t ? [t.verb, t.name, t.of && "· " + t.of, t.more && "+" + t.more].filter(Boolean).join(" ") : "";
  };
  /** The same without the verb, for where there is little room. */
  const brief = (id: string) => said(id).slice(ties.get(id)?.verb ? ties.get(id)!.verb.length + 1 : 0);
  let wires = $state<HTMLElement>(),
    lit = $state(0);
  /** To where the connection is changed. One that has none goes straight to choosing. */
  function connect(id: string) {
    const c = surface.controls.find((c) => c.id === id);
    if (!c || locked) return;
    drag = undefined;
    chosen = [id];
    if (movers.includes(c.type) && !c.dests.length) return void (adding = { id });
    tick().then(() => {
      lit++;
      wires?.scrollIntoView({ block: "nearest" });
      wires?.querySelector<HTMLElement>("button, select, input")?.focus({ preventScroll: true });
    });
  }
  const nodeOf = (to: string) => (to.startsWith("node/") ? to.split("/")[1] : undefined);
  $effect(() => () => clearTimeout(timer));
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section class={["lab", { locked }]} aria-label="Performance Lab" bind:this={root} tabindex="-1" onkeydown={keys}>
  <div class="tools">
    {#if locked}
      <strong>{p.name}</strong>
      <div class="gap"></div>
      <button class={["bordered", "open", { holding }]} onpointerdown={() => hold(true)} onpointerup={() => hold(false)} onpointerleave={() => hold(false)} onpointercancel={() => hold(false)} onkeydown={(e) => e.key === "Enter" && !e.repeat && lock(false)} title="Hold to unlock the layout"><LockOpen />Hold to edit</button>
    {:else}
      <div class="kinds" role="group" aria-label="Add to the panel">
        {#each kinds as k}<button title={k.says} onclick={() => add(k.type)}>{k.title}</button>{/each}
      </div>
      <div class="gap"></div>
      <button title="Undo" aria-label="Undo" disabled={!past.length} onclick={() => step(true)}><Undo2 /></button>
      <button title="Redo" aria-label="Redo" disabled={!ahead.length} onclick={() => step(false)}><Redo2 /></button>
      <button class="bordered" onclick={publish}>Player…</button>
      <button class="bordered play-it" disabled={!surface.controls.length} onclick={() => lock(true)} title="Lock the layout, so that every touch plays"><Lock />Perform</button>
    {/if}
    <select aria-label="Screen to see it on" bind:value={device}>{#each Object.keys(devices) as d}<option>{d}</option>{/each}</select>
    <button title="Panel in fullscreen" aria-label="Panel in fullscreen" onclick={() => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {}))}><Fullscreen /></button>
    <button class="bordered panic" title="Silence every note that is held" onclick={() => (desk.release(), hands.panic())}><OctagonX />Panic</button>
  </div>
  <div class="work">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="desk" bind:clientWidth={room_.w} bind:clientHeight={room_.h} onpointerdown={() => !locked && ((chosen = []), root.focus({ preventScroll: true }))}>
      <div class={["screen", { framed: device !== "Fill" }]} style:width={size[0] + "px"} style:height={size[1] + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`}>
        {#if surface.controls.length}
          <Panel {p} {surface} {music} {desk} {hands} {room} {screen} playing={locked} fold={device === "Phone"}>
            {#snippet over(id)}
              {#if !locked}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div class={["over", { chosen: chosen.includes(id) }]} data-over={id} onpointerdown={(e) => down(e, id, "move")} onpointermove={pull} onpointerup={() => (drag = undefined)} onpointercancel={() => (drag = undefined)} ondblclick={() => connect(id)}>
                  {#if ties.get(id)}<button class={["tietag", ties.get(id)!.state]} title={said(id) + ". Press to change the connection"} aria-label={"Connection: " + said(id)} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()} onclick={() => connect(id)}><Cable /><span>{brief(id)}</span></button>{/if}
                  {#if one?.id === id && !folds}<span class="grow" title="Drag to change the size" onpointerdown={(e) => down(e, id, "size")} onpointermove={pull} onpointerup={() => (drag = undefined)} onpointercancel={() => (drag = undefined)}></span>{/if}
                </div>
              {/if}
            {/snippet}
          </Panel>
        {:else}
          <div class="empty">
            <h2>An instrument of your own</h2>
            <p>Put pads, knobs and pictures on an empty panel, and choose what each of them moves. Then lock it and play.</p>
            {#if p.patch}<button class="bordered play-it" onclick={() => commit(starter($state.snapshot(p.patch) as any, p.scenes.length))}>Make one from this patch</button>{/if}
            <button class="bordered" onclick={() => add("knob")}>Begin with one knob</button>
          </div>
        {/if}
      </div>
    </div>
    {#if !locked}
      <aside class="fields" aria-label="What is chosen">
        {#if broken.length}
          <div class="lost" role="status"><b>{broken.length === 1 ? "One control has lost" : broken.length + " controls have lost"} what it moves.</b>
            {#each broken as c}<button onclick={() => connect(c.id)}>{called(c)}</button>{/each}
          </div>
        {/if}
        {#if picked.length > 1}
          <h3>{picked.length} chosen</h3>
          <div class="line">{#each edges as [to, Icon, says]}<button title={says} aria-label={says} onclick={() => commit(aligned(plain(), chosen, to))}><Icon /></button>{/each}</div>
          <div class="line">
            {#if picked.every((c) => c.group && c.group === picked[0].group)}<button onclick={() => group(false)}><Ungroup />Ungroup</button>{:else}<button onclick={() => group(true)}><Group />Group</button>{/if}
            <button onclick={copy}><Copy />Copy</button><button onclick={remove}><Trash2 />Remove</button>
          </div>
        {:else if one}
          {const c = $derived(one)}
          <div class="line top"><h3>{kindOf(c.type).title}</h3><button title="Duplicate" aria-label="Duplicate" onclick={copy}><Copy /></button><button title="Remove" aria-label="Remove" onclick={remove}><Trash2 /></button></div>
          {#if c.type !== "text"}
            {#key lit}<section class={["wires", { lit }]} aria-label="Connection" bind:this={wires}>
              <h3><Cable />Connection</h3>
          {#if c.type === "portable"}
            <label>Which one<select value={c.of ?? ""} onchange={(e) => change(c.id, being(cases.find((g) => g.id === e.currentTarget.value)))}>
                {#if !cases.some((g) => g.id === c.of)}<option value={c.of ?? ""}>{c.of ? "Gone: choose another" : "None yet"}</option>{/if}
                {#each cases as g}<option value={g.id}>{g.name}</option>{/each}
              </select></label>
            <small>{cases.length ? "Its case, knobs and steps are changed under Portables in Patch. A knob that cannot move while a note sounds is not shown here." : "There are none in this patch. Open Portables in Patch and put one there."}</small>
            {#if c.play}{const play = $derived(c.play)}<label class="tick"><input type="checkbox" checked={!!play.midi} onchange={(e) => change(c.id, { play: { ...play, midi: e.currentTarget.checked || undefined } })} />Play it from a MIDI keyboard</label>{/if}
          {:else if c.play}
            {const play = $derived(c.play)}
            {const n = $derived(p.patch && find(p.patch, play.node))}
            <label>Plays<select value={play.node} onchange={(e) => change(c.id, { play: { ...play, node: e.currentTarget.value } })}>
                {#if !players.some((k) => k.id === play.node)}<option value={play.node}>{play.node ? "Gone: choose another" : "Nothing yet"}</option>{/if}
                {#each players as k}<option value={k.id}>{title(k)}</option>{/each}
              </select></label>
            {#if n}<div class="line"><button title="Show the instrument in the patch" onclick={() => visit(n.id)}><CornerUpRight />In Patch</button></div>{/if}
            {#if c.type === "pads"}
              <div class="pair">
                <label>Across<input type="number" min="1" max="8" value={play.cols} onchange={(e) => change(c.id, { play: { ...play, cols: Math.max(1, Math.min(8, +e.currentTarget.value || 1)) } })} /></label>
                <label>Up<input type="number" min="1" max="8" value={play.rows} onchange={(e) => change(c.id, { play: { ...play, rows: Math.max(1, Math.min(8, +e.currentTarget.value || 1)) } })} /></label>
              </div>
              {#if n?.type === "drums"}
                <label>First drum<select value={String(play.row)} onchange={(e) => change(c.id, { play: { ...play, row: +e.currentTarget.value } })}>{#each ["Kick", "Snare", "Hat", "Open hat", "Clap"] as d, i}<option value={String(i)}>{d}</option>{/each}</select></label>
              {:else}
                <label>Steps of the scale<input value={play.steps.map((s) => s + 1).join(" ")} title="1 is one note. 1 3 5 is a chord." onchange={(e) => change(c.id, { play: { ...play, steps: stepsOf(e.currentTarget.value).length ? stepsOf(e.currentTarget.value) : [0] } })} /></label>
              {/if}
            {/if}
            {#if n?.type !== "drums"}<label>Octave<input type="number" min="-3" max="3" value={play.octave} onchange={(e) => change(c.id, { play: { ...play, octave: Math.max(-3, Math.min(3, +e.currentTarget.value || 0)) } })} /></label>{/if}
            <label class="tick"><input type="checkbox" checked={play.touch} onchange={(e) => change(c.id, { play: { ...play, touch: e.currentTarget.checked } })} />Harder the higher you touch</label>
            <label class="tick"><input type="checkbox" checked={!!play.midi} onchange={(e) => change(c.id, { play: { ...play, midi: e.currentTarget.checked || undefined } })} />Play it from a MIDI keyboard</label>
          {/if}
          {#if c.type === "monitor"}
            <label>Shows<select value={c.show} onchange={(e) => change(c.id, { show: e.currentTarget.value as Control["show"], of: undefined })}>
                <option value="picture">The picture</option><option value="scope">A wave</option><option value="meter">A level</option>{#if pictures.length}<option value="module">One picture module</option>{/if}
              </select></label>
            {#if c.show === "module"}
              <label>Module<select value={c.of ?? ""} onchange={(e) => change(c.id, { of: e.currentTarget.value })}><option value="">Choose…</option>{#each pictures as n}<option value={n.id}>{title(n)}{n.type === "vWorld" ? " · through its camera" : ""}</option>{/each}</select></label>
            {:else if c.show !== "picture"}
              <label>Of<select value={c.of ?? ""} onchange={(e) => change(c.id, { of: e.currentTarget.value || undefined })}><option value="">Everything</option>{#each music.tracks as t}<option value={"track:" + t.name}>{t.name}</option>{/each}</select></label>
            {/if}
          {/if}
          {#if c.type === "scenes"}
            <fieldset><legend>Which scenes</legend>
              {#each p.scenes as s}<label class="tick"><input type="checkbox" checked={!c.scenes?.length || c.scenes.includes(s.name)} onchange={(e) => {
                    const all = p.scenes.map((k) => k.name),
                      now = c.scenes?.length ? c.scenes : all,
                      next = e.currentTarget.checked ? [...now, s.name] : now.filter((k) => k !== s.name);
                    change(c.id, { scenes: next.length === all.length || !next.length ? undefined : next });
                  }} />{s.name}</label>{:else}<small>None are kept yet. Keep one on LIVE.</small>{/each}
            </fieldset>
          {/if}
          {#if ["knob", "fader", "xy", "button"].includes(c.type)}
            {#if !c.dests.length}<p>It moves nothing yet.</p>{/if}
            {#each c.dests as d, i}
              {const t = $derived(desk.targets.get(d.to))}
              <div class={["dest", { gone: !t }]} style:--mark={marks[i % marks.length]}>
                <div class="line top">
                  <div class="what">{#if t}<b>{t.name}</b><small>{t.of}</small>{:else}<b>Gone</b><small>{lostName(d.to)}</small>{/if}</div>
                  <button aria-label="Disconnect" title="Disconnect" onclick={() => change(c.id, { dests: ($state.snapshot(c.dests) as Dest[]).filter((_, k) => k !== i) })}><X /></button>
                </div>
                <div class="line">
                  <button class="bordered" onclick={() => (adding = { id: c.id, at: i })}><Crosshair />Change</button>
                  {#if t && nodeOf(d.to)}<button title="Show the module in the patch" onclick={() => visit(nodeOf(d.to)!)}><CornerUpRight />In Patch</button>{/if}
                </div>
                {#if t}
                  <small class="now">{standing(d)}{t.moved ? " · " + t.moved + ", so a hand cannot" : ""}</small>
                  {#if c.type === "xy"}<label>Direction of the finger<select value={d.axis} onchange={(e) => redest(c, i, { axis: e.currentTarget.value as Dest["axis"] })}><option value="x">Sideways</option><option value="y">Up and down</option></select></label>{/if}
                  <details>
                  <summary>Range: {t.show(d.from)} to {t.show(d.till)}</summary>
                  <label>From <output>{t.show(d.from)}</output><input type="range" min="0" max="1" step="0.01" value={d.from} style:--v={d.from * 100 + "%"} oninput={(e) => redest(c, i, { from: +e.currentTarget.value }, "from")} /></label>
                  <label>To <output>{t.show(d.till)}</output><input type="range" min="0" max="1" step="0.01" value={d.till} style:--v={d.till * 100 + "%"} oninput={(e) => redest(c, i, { till: +e.currentTarget.value }, "till")} /></label>
                  <div class="line"><button onclick={() => redest(c, i, { from: d.till, till: d.from })}>Turn around</button></div>
                  <label>Curve <output>{d.curve > 0.02 ? "late" : d.curve < -0.02 ? "early" : "even"}</output><input type="range" min="-1" max="1" step="0.05" value={d.curve} style:--v={(d.curve + 1) * 50 + "%"} oninput={(e) => redest(c, i, { curve: +e.currentTarget.value }, "curve")} /></label>
                  <label>Glides for <output>{d.smooth < 0.01 ? "no time" : d.smooth.toFixed(2) + " s"}</output><input type="range" min="0" max="2" step="0.01" value={d.smooth} style:--v={d.smooth * 50 + "%"} oninput={(e) => redest(c, i, { smooth: +e.currentTarget.value }, "smooth")} /></label>
                  </details>
                {/if}
              </div>
            {/each}
            <button class="bordered wide" disabled={c.dests.length >= 12} onclick={() => (adding = { id: c.id })}><Crosshair />{c.dests.length ? "Connect one more thing" : "Choose what it moves"}</button>
          {/if}
            </section>{/key}
          {/if}
          <label>Name<input value={c.label} maxlength="40" placeholder={c.dests.map((d) => desk.targets.get(d.to)?.name).filter(Boolean).slice(0, 2).join(" × ")} oninput={(e) => change(c.id, { label: e.currentTarget.value }, "label")} /></label>
          {#if c.type !== "text" && c.type !== "portable"}
            <div class="swatches" role="group" aria-label="Colour">
              {#each colours as hue}<button aria-label={hue || "The colour of the theme"} aria-pressed={c.colour === hue} style:background={hue || "var(--accent)"} onclick={() => change(c.id, { colour: hue })}></button>{/each}
            </div>
          {/if}
          {#if c.type === "button"}<label class="tick"><input type="checkbox" checked={!!c.stays} onchange={(e) => change(c.id, { stays: e.currentTarget.checked || undefined })} />Stays on until pressed again</label>{/if}
          {#if ["xy", "knob", "fader"].includes(c.type)}<label class="tick"><input type="checkbox" checked={!!c.home} onchange={(e) => change(c.id, { home: e.currentTarget.checked ? [desk.thumb(c).x, desk.thumb(c).y] : undefined })} />Goes back here when let go</label>{/if}
          {#if ["knob", "fader", "button", "glide"].includes(c.type)}
            <h3>MIDI</h3>
            <div class="line">
              <button aria-pressed={desk.learning === c.id} onclick={() => (desk.learning = desk.learning === c.id ? "" : c.id)}>{desk.learning === c.id ? "Turn a wheel now…" : c.midi ? "Channel " + c.midi.split(":")[0] + " · CC " + c.midi.split(":")[1] : "Learn"}</button>
              {#if c.midi}<button aria-label="Forget the wheel" onclick={() => change(c.id, { midi: undefined })}><X /></button>{/if}
            </div>
            <small>Connect the controller under Code → MIDI. A wheel takes hold when it passes the value, so nothing jumps.</small>
          {/if}
        {:else}
          <h3>The panel</h3>
          <label class="tick"><input type="checkbox" checked={surface.backdrop} onchange={(e) => commit({ ...plain(), backdrop: e.currentTarget.checked })} />The picture behind everything</label>
          {#if surface.controls.length}
            <h3><Cable />Connections</h3>
            <div class="map">
              {#each surface.controls.filter((c) => ties.get(c.id)) as c (c.id)}
                {const t = $derived(ties.get(c.id)!)}
                <button class={t.state} onclick={() => connect(c.id)}><b>{called(c)}</b><span>{said(c.id)}</span></button>
              {/each}
            </div>
          {/if}
          <p>Press a control to change it. Its tag says what it is connected to: press the tag to change that. Shift adds more to what is chosen. Arrows move, and Shift with arrows changes the size.</p>
          {#if device === "Phone"}<p>Held upright, a phone gets the same controls in rows. Lay them out on a wider screen.</p>{/if}
        {/if}
      </aside>
    {/if}
  </div>
  {#if adding}{const who = $derived(surface.controls.find((c) => c.id === adding?.id))}<Reach who={who ? called(who) : "it"} now={adding.at === undefined ? undefined : who?.dests[adding.at]?.to} used={who?.dests.map((d) => d.to) ?? []} targets={[...desk.targets.values()]} choose={reach} close={() => (adding = undefined)} point={p.patch ? pointed : undefined} />{/if}
</section>

<style>
  .lab {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--bg);
    outline: none;
  }
  .tools {
    display: flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-height: 42px;
    padding: 0 10px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
  }
  .kinds {
    display: flex;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .kinds button {
    padding: 8px 7px;
    white-space: nowrap;
  }
  .kinds button::before {
    content: "+";
    color: var(--accent);
  }
  .gap {
    flex: 1;
  }
  .tools select {
    width: 104px;
    flex: none;
    height: 31px;
    padding: 0 24px 0 9px;
    font-size: 12.5px;
    border: 1px solid var(--edge);
  }
  .play-it :global(svg) {
    color: inherit;
  }
  .play-it {
    color: #050506;
    background: var(--accent);
  }
  .panic {
    color: var(--bad);
  }
  .open {
    position: relative;
    touch-action: none;
    background: linear-gradient(var(--accent), var(--accent)) no-repeat left / 0 100%;
  }
  .open.holding {
    color: #050506;
    background-size: 100% 100%;
    transition: background-size 0.65s linear;
  }
  .work {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .desk {
    position: relative;
    flex: 1;
    min-width: 0;
    margin: 6px;
    overflow: hidden;
  }
  .screen {
    position: absolute;
    left: 50%;
    top: 50%;
  }
  .framed {
    outline: 1px solid var(--edge);
  }
  .over {
    position: absolute;
    inset: 4px;
    cursor: grab;
    touch-action: none;
  }
  /* What a control is connected to, on the control itself. */
  .tietag {
    position: absolute;
    right: 0;
    top: 0;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 5px;
    width: max-content;
    max-width: 100%;
    min-height: 24px;
    padding: 3px 7px;
    font-size: 11px;
    line-height: 1.2;
    text-align: left;
    color: var(--ink);
    background: var(--raised);
    border: 1px solid var(--edge);
    cursor: pointer;
  }
  .tietag span {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .tietag :global(svg) {
    flex: none;
    width: 12px;
    height: 12px;
    color: var(--accent);
  }
  .tietag:hover {
    border-color: var(--accent);
  }
  .tietag.free,
  .tietag.lost {
    color: #16110d;
    background: var(--warn);
    border-color: var(--warn);
  }
  .tietag:is(.free, .lost) :global(svg) {
    color: inherit;
  }
  .wires {
    display: grid;
    gap: 9px;
    padding: 10px;
    border: 1px solid var(--edge);
  }
  .wires .line {
    align-items: center;
  }
  .wires.lit {
    animation: found 0.9s ease-out;
  }
  @keyframes found {
    from {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .wires.lit {
      animation: none;
    }
  }
  h3 :global(svg) {
    display: inline-block;
    width: 16px;
    height: 16px;
    margin-right: 7px;
    vertical-align: -2px;
    color: var(--accent);
  }
  details {
    display: grid;
    gap: 7px;
  }
  details[open] > :global(* + *) {
    margin-top: 8px;
  }
  summary {
    min-height: 26px;
    cursor: pointer;
    font-size: 12px;
  }
  .map {
    display: grid;
  }
  .map button {
    display: grid;
    justify-content: stretch;
    gap: 2px;
    padding: 7px 8px;
    text-align: left;
    white-space: normal;
    border-bottom: 1px solid var(--line);
  }
  .map span {
    color: var(--sub);
    font-size: 12px;
  }
  .map :is(.free, .lost) span {
    color: var(--warn);
  }
  .over:hover {
    outline: 1px solid var(--faint);
  }
  .over.chosen {
    outline: 2px solid var(--accent);
  }
  .grow {
    position: absolute;
    right: -4px;
    bottom: -4px;
    width: 22px;
    height: 22px;
    cursor: nwse-resize;
    touch-action: none;
    background: linear-gradient(135deg, transparent 50%, var(--accent) 50%);
  }
  aside {
    width: 292px;
    flex: none;
    overflow-y: auto;
    padding: 12px 14px 24px;
    border-left: 1px solid var(--line);
    background: var(--panel);
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  h3 {
    margin: 0;
    font: 750 17px/1.2 var(--display);
    flex: 1;
  }
  aside > h3 {
    flex: none;
  }
  h3:not(:first-child) {
    margin-top: 10px;
  }
  aside p,
  aside small {
    color: var(--sub);
    font-size: 12px;
    line-height: 1.5;
  }
  label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--soft);
  }
  label input:not([type="checkbox"]),
  label select {
    width: 100%;
    min-width: 0;
    padding: 7px 24px 7px 8px;
    color: var(--ink);
    background-color: var(--bg);
    border: 1px solid var(--line);
  }
  label input:is(:not([type]), [type="number"]) {
    padding: 7px 8px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: inherit;
  }
  .tick {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 26px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
  }
  .line.top {
    flex-wrap: nowrap;
    align-items: center;
  }
  .swatches {
    display: flex;
    gap: 4px;
  }
  .swatches button {
    flex: 1;
    min-width: 0;
    height: 26px;
    padding: 0;
  }
  .swatches button[aria-pressed="true"] {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .dest {
    display: grid;
    gap: 7px;
    padding: 8px 10px 10px;
    border: 1px solid var(--line);
    border-left: 3px solid var(--mark);
  }
  .dest.gone,
  .lost {
    border: 1px dashed var(--warn);
  }
  .what {
    flex: 1;
    display: grid;
    justify-content: start;
    text-align: left;
    padding: 2px 0;
    min-width: 0;
    white-space: normal;
  }
  aside .now {
    color: var(--ink);
  }
  .wide {
    justify-content: center;
  }
  .lost {
    padding: 8px 10px;
    font-size: 12px;
  }
  fieldset {
    border: 1px solid var(--line);
    padding: 6px 10px;
  }
  .empty {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    text-align: center;
  }
  .empty h2 {
    font: 800 clamp(26px, 3.6vw, 52px) / 1 var(--display);
  }
  .empty p {
    max-width: 46ch;
    color: var(--sub);
    line-height: 1.6;
  }
  /* On a telephone held upright the panel lies above what is said of it. */
  @media (max-width: 600px) {
    .tools {
      overflow: auto hidden;
      scrollbar-width: none;
    }
    .tools > :global(*) {
      flex-shrink: 0;
    }
    .gap {
      display: none;
    }
    .work {
      flex-direction: column;
    }
    aside {
      width: auto;
      max-height: 42%;
      border-left: 0;
      border-top: 1px solid var(--line);
    }
  }
</style>
