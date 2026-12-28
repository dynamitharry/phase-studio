<script lang="ts">
  // Where a case is designed: parts are laid out on it as they will be, and each is
  // connected to what it turns. Nothing here plays, so nothing is played by mistake.
  import { onMount } from "svelte";
  import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal, AlignStartVertical, AlignVerticalSpaceAround, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Cable, ChevronLeft, ChevronRight, Copy, Crosshair, CornerUpRight, Dices, Ear, LayoutTemplate, Plus, Sparkles, Trash2, X } from "lucide-svelte";
  import Reach from "../panel/Reach.svelte";
  import { lostName, open, type Target } from "../panel/reach";
  import { placeOf, reached, type Dest } from "../panel/panel";
  import { find, inputs, placed, title, type Group, type Patch } from "../patch/graph";
  import { drumRows, moduleOf } from "../patch/modules";
  import type { Lab } from "../patch/lab/shader";
  import { shelf as keptShaders, waits } from "../patch/lab/shelf";
  import { aligned, around, doubled, layered, linesOf, placedIn, pulled, removed, resized, shifted, snapped, spread, stretched, touching, type Box, type Edge, type Line, type Way } from "./arrange";
  import Built from "./Built.svelte";
  import { MOST_LANES, MOST_PAGES, MOST_PARTS, acts, faces, forms, materials, newId, onPage, part, pictures, screws, seeded, shapes, sides, sources, tools, typeOf, types, type Case, type Part, type Screen, type Tool, type Type } from "./case";
  import { animations, drafted, lanesIn, moves, withPicture } from "./draft";
  import { calls, rowOf } from "./lanes";
  import type { MachineProps } from "./machine";
  import { fitted } from "./machine";
  import { dialAt, dialsIn, hollow, players, says as sayOf, turnedTo, valueOf, voiceOf, withSteps, type Dial } from "./portable";
  import { portName, portsOf } from "./ports";
  import { proposed } from "./propose";
  import type { Stop } from "./signal";
  import { friendly, lost as lostOn, missed, turns } from "./wires";
  import { wordsFor } from "../panel/words";
  import { settings as settingsOf } from "./settings";
  let { p, g, machine, change, revise, bare, lab, visit, learn, near = [], take, page = $bindable(""), picked = $bindable([]) }: {
    p: Patch;
    g: Group;
    /** What the machine needs to be drawn as it is. */
    machine: Pick<MachineProps, "hands" | "at" | "time" | "loud">;
    /** Another design. Each one can be undone. */
    change: (next: Case) => void;
    /** Another patch, when a module is added for the case. */
    revise: (next: Patch) => void;
    /** Back to the case that comes with Phase. */
    bare: () => void;
    /** Open an animation in Shader Lab. Not there before the machine is in a patch. */
    lab?: (id: string) => void;
    /** Show a module in the patch. */
    visit?: (id: string) => void;
    /** Show it what to move, by moving that. */
    learn?: (part: string, i?: number) => void;
    /** Modules beside the case that could be taken in. */
    near?: Stop[];
    take?: (s: Stop) => void;
    page?: string;
    /** The parts that are chosen. They are still chosen after another view. */
    picked?: string[];
  } = $props();
  let draft = $state.raw<Case>(),
    /** Another panel that is only looked at so far, and how it is dressed. */
    sketch_ = $state.raw<{ look: Case; n: number }>(),
    /** For a finger, that has no Shift and no Alt. */
    several = $state(false),
    loose = $state(false),
    guides = $state.raw<Line[]>([]),
    area = $state.raw<Box>(),
    adding = $state.raw<{ id: string; at?: number }>(),
    wide = $state(600),
    tall = $state(400),
    beats = $state(0),
    stage: HTMLElement,
    side = $state<HTMLElement>();
  const look = $derived(sketch_?.look ?? draft ?? g.look!.case!),
    on = $derived(look.pages.some((q) => q.id === page) ? page : look.pages[0].id),
    here = $derived(onPage(look, on)),
    chosen = $derived(here.filter((k) => picked.includes(k.id))),
    one = $derived(chosen.length === 1 ? chosen[0] : undefined),
    scale = $derived(fitted(look, wide, tall)),
    frame = $derived(chosen.length ? around(chosen) : undefined);
  const plain = (): Case => JSON.parse(JSON.stringify(look));
  function commit(next: Case) {
    draft = undefined;
    guides = [];
    if (JSON.stringify(next) !== JSON.stringify(g.look!.case)) change(next);
  }
  /** While something is pulled it is only shown. It counts when it is let go. */
  const set = (next: Case, live = false) => (live ? (draft = next) : commit(next));
  const dress = (more: Partial<Case>, live = false) => set({ ...look, ...more }, live);
  const mend = (ids: string[], more: Partial<Part> | ((k: Part) => Partial<Part>), live = false) => set({ ...look, parts: look.parts.map((k) => (ids.includes(k.id) ? { ...k, ...(typeof more === "function" ? more(k) : more) } : k)) }, live);
  const settle = () => draft && commit(draft);

  // --- adding -----------------------------------------------------------------------------
  function made(type: Type): Part {
    const voice = voiceOf(p, g),
      more: Partial<Part> = {};
    if (type === "sequencer") more.lanes = lanesIn(p, g).slice(0, voice?.type === "drums" ? 5 : 4);
    if (type === "label") more.label = "Label";
    if (type === "button") more.label = "A";
    if (type === "pads" && voice && voice.type !== "drums") more.play = { node: "", steps: [0], row: 0, octave: 0, cols: 4, rows: 2 };
    if (type === "socket") {
      const used = look.parts.flatMap((k) => (k.port ? [portName(k.port)] : [])),
        q = portsOf(p, g).find((k) => !used.includes(portName(k)));
      if (q) (more.port = { io: q.io, node: q.node, key: q.key }), (more.label = q.label);
    }
    return part(type, { ...more, page: look.pages.length > 1 ? on : "" });
  }
  function add(type: Type, at?: { x: number; y: number }) {
    if (look.parts.length >= MOST_PARTS) return;
    const k = made(type);
    commit(placedIn(look, on, k, at));
    picked = [k.id];
    side?.scrollTo(0, 0);
  }
  /** From the list onto the case. A press without moving puts it where there is room. */
  let held: { type: Type; id: number; x: number; y: number } | undefined,
    ghost = $state.raw<{ type: Type; x: number; y: number }>(),
    dragged = false;
  function lift(e: PointerEvent, type: Type) {
    if (e.button) return;
    dragged = false;
    held = { type, id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function carry(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    if (!ghost && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    dragged = true;
    ghost = { type: held.type, x: e.clientX, y: e.clientY };
  }
  function letGo(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    const type = held.type,
      q = spot(e),
      inside = ghost && e.type === "pointerup" && q.x > 0 && q.y > 0 && q.x < look.w && q.y < look.h;
    held = ghost = undefined;
    if (inside) add(type, q);
  }

  // --- moving -----------------------------------------------------------------------------
  let sheet: HTMLElement;
  const spot = (e: { clientX: number; clientY: number }) => {
    const b = sheet.getBoundingClientRect();
    return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale };
  };
  let grip: { id: number; kind: "move" | "pull" | "area"; edge: Edge; from: { x: number; y: number }; look: Case; box: Box; was: string[]; one?: string; far: boolean } | undefined;
  function press(e: PointerEvent, kind: "move" | "pull" | "area", id = "", edge: Edge = "") {
    if (e.button || grip || sketch_) return;
    e.preventDefault();
    e.stopPropagation();
    stage.focus({ preventScroll: true });
    settle();
    const more = several || e.shiftKey || e.metaKey || e.ctrlKey,
      was = picked;
    if (kind === "move" && more) return void (picked = picked.includes(id) ? picked.filter((k) => k !== id) : [...picked, id]);
    if (kind === "move" && !picked.includes(id)) picked = [id];
    if (kind === "area" && !more) picked = [];
    try {
      sheet.setPointerCapture(e.pointerId);
    } catch {}
    const list = look.parts.filter((k) => picked.includes(k.id) && here.includes(k));
    grip = { id: e.pointerId, kind, edge, from: spot(e), look, box: list.length ? around(list) : { x: 0, y: 0, w: 0, h: 0 }, was: more ? was : [], one: id, far: false };
  }
  function move(e: PointerEvent) {
    if (grip?.id !== e.pointerId) return;
    const q = spot(e),
      dx = q.x - grip.from.x,
      dy = q.y - grip.from.y;
    if (!grip.far && Math.hypot(dx, dy) * scale < 4) return;
    grip.far = true;
    if (grip.kind === "area") {
      area = { x: Math.min(q.x, grip.from.x), y: Math.min(q.y, grip.from.y), w: Math.abs(dx), h: Math.abs(dy) };
      return void (picked = [...new Set([...grip.was, ...here.filter((k) => touching(k, area!)).map((k) => k.id)])]);
    }
    const ids = picked,
      lines = linesOf(grip.look, here.filter((k) => !ids.includes(k.id))),
      reach = loose || e.altKey ? 0 : 7 / scale;
    if (grip.kind === "move") {
      const s = snapped(grip.box, dx, dy, lines, reach);
      guides = s.guides;
      draft = shifted(grip.look, ids, s.dx, s.dy);
    } else {
      const s = pulled(grip.box, grip.edge, dx, dy, grip.look, e.shiftKey, lines, reach);
      guides = s.guides;
      draft = stretched(grip.look, ids, grip.box, s.box);
    }
  }
  function up(e: PointerEvent) {
    if (grip?.id !== e.pointerId) return;
    const was = grip;
    grip = area = undefined;
    guides = [];
    // The system took the finger away. It is as if nothing had been moved.
    if (e.type !== "pointerup") return void (draft = undefined);
    if (was.kind === "move" && !was.far && was.one) picked = [was.one];
    settle();
  }
  const remove = () => (commit(removed(look, picked)), (picked = []));
  function copy() {
    const next = doubled(look, picked);
    commit(next.look);
    picked = next.ids;
  }
  function keys(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, select, textarea, dialog, [role=dialog]") || document.querySelector("dialog[open]")) return;
    const by = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key],
      cmd = e.metaKey || e.ctrlKey;
    if (by && picked.length) commit(shifted(look, picked, by[0] * (e.shiftKey ? 10 : 1), by[1] * (e.shiftKey ? 10 : 1)));
    else if ((e.key === "Delete" || e.key === "Backspace") && picked.length) remove();
    else if (e.key === "Escape" && (picked.length || grip)) ((grip = area = undefined), (draft = undefined), (guides = []), (picked = []));
    else if (cmd && e.key.toLowerCase() === "a") picked = here.map((k) => k.id);
    else if (cmd && e.key.toLowerCase() === "d" && picked.length) copy();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  onMount(() => {
    addEventListener("keydown", keys, true);
    const beat = setInterval(() => beats++, 150);
    return () => (removeEventListener("keydown", keys, true), clearInterval(beat));
  });

  // --- connections ----------------------------------------------------------------------------
  const at = (d: Dial) => machine.at?.(d) ?? turnedTo(d);
  const says = (d: Dial, u: number) => sayOf(d, valueOf(d, u));
  /** Asked again a few times a second, since other things can move it too. */
  const standing = (to: Dial, d: Dest, _beat: number) => `${says(to, at(to))} now, the control at ${Math.round(placeOf(d, at(to)) * 100)}%`;
  const reachable = $derived(adding ? dialsIn(p, g).map((d): Target => {
    const c = inputs(p, d.node, d.key)[0];
    return { to: `node/${d.node}/${d.key}`, name: d.param.full ?? d.label, of: title(d.n), words: wordsFor(d.n, d.key), group: moduleOf(d.n).out === "image" ? "Pictures" : "Music", get: () => at(d), set: () => {}, show: (u) => says(d, u), ...(c && !c.how && !c.off ? { moved: title(find(p, c.from)!) + " moves it" } : {}) };
  }) : []);
  const redo = (id: string, i: number, more: Partial<Dest>, live = false) => mend([id], (k) => ({ dests: k.dests.map((d, j) => (j === i ? { ...d, ...more } : d)) }), live);
  function connect(to: string) {
    const a = adding!,
      d = dialAt(p, g, to);
    adding = undefined;
    if (!d) return;
    mend([a.id], (k) => ({
      dests: a.at === undefined ? [...k.dests, moves(d)] : k.dests.map((q, j) => (j === a.at ? { ...q, to } : q)),
      // Something without a name is called what it turns.
      ...(!k.label && !k.dests.length && k.at !== "none" ? { label: friendly(d) } : {}),
    }));
  }
  const gone = $derived(lostOn(p, g, look));
  const lostIn = (k: Part) => gone.filter((q) => q.part === k.id).length;
  const others = (to: string, but: string) => look.parts.filter((k) => k.id !== but && k.dests.some((d) => d.to === to)).map(nameOf);
  const mover = (d: Dial) => { const c = inputs(p, d.node, d.key)[0]; return c && !c.how && !c.off ? title(find(p, c.from)!) : ""; };
  const seeMore = (by: number) => (sketch_ = { look: proposed(p, g, (sketch_?.n ?? -1) + by), n: (sketch_?.n ?? -1) + by });
  const ports = $derived(portsOf(p, g));
  /** What a part is connected to, in a few words. */
  function tied(k: Part): { state: "tied" | "free" | "lost"; text: string } | undefined {
    const lost = lostIn(k);
    if (lost) return { state: "lost", text: "Has lost what it was connected to" };
    if (turns(k)) return k.dests.length ? { state: "tied", text: k.dests.map((d) => dialAt(p, g, d.to)!).map((d) => title(d.n) + " " + d.label).join(", ") } : { state: "free", text: "Not connected" };
    if (k.act) return { state: "tied", text: acts[k.act] ?? "Turns to page " + look.pages.find((q) => "page/" + q.id === k.act)?.name };
    if (k.play) return { state: "tied", text: "Plays " + title(players(p, g).find((n) => n.id === k.play!.node) ?? voiceOf(p, g) ?? { type: "steps", values: {} } as any) };
    if (k.type === "sequencer") return k.lanes?.length ? { state: "tied", text: "Steps of " + [...new Set(k.lanes.map((l) => title(find(p, l.node)!)))].join(", ") } : { state: "free", text: "No steps yet" };
    if (k.type === "display") return { state: "tied", text: k.screen!.shows === "shader" ? (k.screen!.of ? "Shows " + title(find(p, k.screen!.of)!) : "No animation yet") : "Shows " + pictures[k.screen!.shows].toLowerCase() };
    if (k.port) return { state: "tied", text: ports.find((q) => portName(q) === portName(k.port!))!.label };
    if (k.type === "socket") return { state: "free", text: "Not connected" };
  }
  const nameOf = (k: Part) => k.label || typeOf(k.type).title;

  // --- animations -----------------------------------------------------------------------------
  const shaders = $derived(g.members.flatMap((id) => { const n = find(p, id); return n?.type === "vShader" ? [n] : []; }));
  function animate(k: Part, shader: Lab, feeds: Record<string, string>) {
    const made = withPicture(p, g, shader),
      next: Case = { ...look, parts: look.parts.map((q) => (q.id === k.id ? { ...q, screen: { ...q.screen!, shows: "shader", of: made.id, feeds } } : q)) };
    draft = undefined;
    revise({ ...made.patch, groups: made.patch.groups!.map((q) => (q.id === g.id ? { ...q, look: { ...q.look!, case: next } } : q)) });
  }
  const screen = (k: Part, more: Partial<Screen>) => mend([k.id], { screen: { ...k.screen!, ...more } });

  // --- pages ------------------------------------------------------------------------------------
  function newPage() {
    const id = newId();
    commit({ ...look, pages: [...look.pages, { id, name: String(look.pages.length + 1) }] });
    page = id;
    picked = [];
  }
  function dropPage(id: string) {
    const pages = look.pages.filter((q) => q.id !== id);
    commit({ ...removed(look, look.parts.filter((k) => k.page === id || k.act === "page/" + id).map((k) => k.id)), pages });
    page = pages[0].id;
    picked = [];
  }
  const swapped = (i: number) => dress({ pages: look.pages.map((q, j) => (j === i - 1 ? look.pages[i] : j === i ? look.pages[i - 1] : q)) });
  const numbers = (text: string) => text.split(/[\s,]+/).filter(Boolean).map((v) => Math.round(+v) - 1).filter((v) => Number.isFinite(v) && Math.abs(v) <= 28).slice(0, 6);
  const edges: [Edge, number, number][] = [["nw", 0, 0], ["n", 0.5, 0], ["ne", 1, 0], ["e", 1, 0.5], ["se", 1, 1], ["s", 0.5, 1], ["sw", 0, 1], ["w", 0, 0.5]];
  const lines: { way: Way; icon: typeof X; says: string }[] = [
    { way: "left", icon: AlignStartVertical, says: "Line up on the left" }, { way: "middle", icon: AlignCenterVertical, says: "Line up down the middle" }, { way: "right", icon: AlignEndVertical, says: "Line up on the right" },
    { way: "top", icon: AlignStartHorizontal, says: "Line up at the top" }, { way: "centre", icon: AlignCenterHorizontal, says: "Line up across the middle" }, { way: "bottom", icon: AlignEndHorizontal, says: "Line up at the bottom" },
  ];
</script>

{#snippet colour(name: string, value: string, put: (v: string, live: boolean) => void)}
  <label class="ink"><input type="color" {value} aria-label={name} oninput={(e) => put(e.currentTarget.value, true)} onchange={(e) => put(e.currentTarget.value, false)} />{name}</label>
{/snippet}
{#snippet number(name: string, value: number, put: (v: number) => void, low = 0, high = 1400)}
  <label>{name}<input type="number" min={low} max={high} value={Math.round(value)} onchange={(e) => { const v = +e.currentTarget.value; if (e.currentTarget.value && Number.isFinite(v)) put(Math.max(low, Math.min(high, v))); e.currentTarget.value = String(Math.round(value)); }} /></label>
{/snippet}
{#snippet choice(name: string, value: string, options: Record<string, string>, put: (v: string) => void)}
  <label>{name}<select {value} onchange={(e) => put(e.currentTarget.value)}>{#each Object.entries(options) as [k, says] (k)}<option value={k}>{says}</option>{/each}</select></label>
{/snippet}
{#snippet slider(name: string, value: number, low: number, high: number, step: number, says: string, put: (v: number, live: boolean) => void)}
  <label>{name} <output>{says}</output><input type="range" aria-label={name} min={low} max={high} {step} {value} style:--v={((value - low) / (high - low)) * 100 + "%"} oninput={(e) => put(+e.currentTarget.value, true)} onchange={(e) => put(+e.currentTarget.value, false)} /></label>
{/snippet}

<div class="designer">
  <div class="shelf" role="toolbar" aria-label="Parts to add">
    {#each types as t (t.type)}
      <button title={t.says} onpointerdown={(e) => lift(e, t.type)} onclick={() => (dragged ? (dragged = false) : add(t.type))}><Plus />{t.title}</button>
    {/each}
  </div>
  {#if sketch_}
    <div class="sketch" role="status"><p><b>Only a preview.</b> A new panel made from what is in the case. Yours is still there.</p><button class="bordered" onclick={() => seeMore(1)}>Another look</button><button class="bordered" onclick={() => (sketch_ = undefined)}>Keep mine</button><button class="use" onclick={() => { const next = sketch_!.look; sketch_ = undefined; commit(next); page = ""; }}>Use this one</button></div>
  {/if}
  <div class="desk">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div class="stage" bind:this={stage} bind:clientWidth={wide} bind:clientHeight={tall} tabindex="0" role="application" aria-label="The case. Arrows move what is chosen" onpointerdown={(e) => press(e, "area")}>
      <Built {p} {g} {look} page={on} hands={machine.hands} at={machine.at} time={machine.time} loud={machine.loud} turn={() => {}} {says} quiet still />
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="sheet" bind:this={sheet} style:width={look.w + "px"} style:height={look.h + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`} style:--s={1 / scale} onpointermove={move} onpointerup={up} onpointercancel={up}>
        {#each here as k (k.id)}
          {const lost = $derived(lostIn(k) > 0)}
          <div class={["over", { on: picked.includes(k.id), lost, free: turns(k) && !k.dests.length }]} data-over={k.id} title={nameOf(k)} style:left={k.x + "px"} style:top={k.y + "px"} style:width={k.w + "px"} style:height={k.h + "px"} onpointerdown={(e) => press(e, "move", k.id)}>
            {#if lost}<span class="tag">Lost its connection</span>{/if}
          </div>
        {/each}
        {#each guides as l}<i class={["guide", l.way]} style={l.way === "x" ? `left:${l.at}px` : `top:${l.at}px`}></i>{/each}
        {#if area}<i class="area" style:left={area.x + "px"} style:top={area.y + "px"} style:width={area.w + "px"} style:height={area.h + "px"}></i>{/if}
        {#if frame}
          <div class="frame" style:left={frame.x + "px"} style:top={frame.y + "px"} style:width={frame.w + "px"} style:height={frame.h + "px"}>
            {#each edges as [edge, x, y] (edge)}<span class="pull" data-edge={edge} style:left={x * 100 + "%"} style:top={y * 100 + "%"} style:cursor={edge + "-resize"} onpointerdown={(e) => press(e, "pull", "", edge)}></span>{/each}
          </div>
        {/if}
      </div>
    </div>
    <aside bind:this={side} aria-label="Settings">
      {#if chosen.length}
        <div class="line top">
          <h3>{one ? typeOf(one.type).title : chosen.length + " parts"}</h3>
          <button title="Duplicate" aria-label="Duplicate" onclick={copy}><Copy /></button>
          <button title="Remove" aria-label="Remove" onclick={remove}><Trash2 /></button>
          <button title="Choose nothing" aria-label="Choose nothing" onclick={() => (picked = [])}><X /></button>
        </div>
      {/if}
      {#if one}
        {const k = $derived(one)}
        {const t = $derived(typeOf(k.type))}
        {#if turns(k)}
          <section class="wires" aria-label="Connections">
            <h4><Cable />Moves</h4>
            {#if !k.dests.length}<p>It moves nothing yet.</p>{/if}
            {#each k.dests as d, i}
              {const to = $derived(dialAt(p, g, d.to))}
              <div class={["dest", { gone: !to }]}>
                <div class="line top">
                  <div class="what">{#if to}<b>{to.param.full ?? to.label}</b><small>{title(to.n)}</small>{:else}<b>Gone</b><small>{lostName(d.to)}</small>{/if}</div>
                  <button title="Change" aria-label={"Change connection " + (i + 1)} onclick={() => (adding = { id: k.id, at: i })}><Crosshair /></button>
                  {#if to && visit}<button title="Show the module in the patch" aria-label="Show in the patch" onclick={() => visit?.(to.node)}><CornerUpRight /></button>{/if}
                  <button title="Disconnect" aria-label={"Disconnect " + (i + 1)} onclick={() => mend([k.id], (q) => ({ dests: q.dests.filter((_, j) => j !== i) }))}><X /></button>
                </div>
                {#if to}
                  <small class="now" data-live={i}>{standing(to, d, beats)}</small>
                  {#if others(d.to, k.id).length}<small>{others(d.to, k.id).join(" and ")} turns this too. The last one turned decides.</small>{/if}
                  {#if mover(to)}<small class="warn">{mover(to)} moves it through a cable, and wins over a hand.</small>{/if}
                  <details open={k.dests.length < 3}>
                    <summary>{says(to, reached(d, 0))} to {says(to, reached(d, 1))}</summary>
                    {@render slider("From", d.from, 0, 1, 0.01, says(to, d.from), (from, live) => redo(k.id, i, { from }, live))}
                    {@render slider("To", d.till, 0, 1, 0.01, says(to, d.till), (till, live) => redo(k.id, i, { till }, live))}
                    <button class="bordered" onclick={() => redo(k.id, i, { from: d.till, till: d.from })}>Turn around</button>
                    {@render slider("Curve", d.curve, -1, 1, 0.05, d.curve > 0.02 ? "late" : d.curve < -0.02 ? "early" : "even", (curve, live) => redo(k.id, i, { curve }, live))}
                    {@render slider("Glides for", d.smooth, 0, 2, 0.05, d.smooth <= 0.05 ? "no time" : d.smooth.toFixed(2) + " s", (smooth, live) => redo(k.id, i, { smooth }, live))}
                    {#if to.n.type !== "macro" && !open(to.n.type, moduleOf(to.n).out === "image", to.param)}<small>This one cannot move while a note sounds, so on a panel it stands still.</small>{/if}
                  </details>
                {/if}
              </div>
            {/each}
            <button class="bordered full" disabled={k.dests.length >= 12} onclick={() => (adding = { id: k.id })}><Crosshair />{k.dests.length ? "Connect one more thing" : "Choose what it moves"}</button>
            {#if learn}<button class="bordered full" disabled={k.dests.length >= 12} title="Press, and move the value it should turn" onclick={() => learn?.(k.id)}><Ear />Learn</button>{/if}
          </section>
        {/if}
        {#if k.type === "button"}
          {@render choice("Pressing it", k.act ?? "", { "": "Moves what it is connected to", ...acts, ...Object.fromEntries(look.pages.map((q) => ["page/" + q.id, "Turns to page " + q.name])) }, (act) => mend([k.id], { act: act || undefined }))}
          {#if !k.act}<label class="tick"><input type="checkbox" checked={!!k.stays} onchange={(e) => mend([k.id], { stays: e.currentTarget.checked || undefined })} />Stays on until pressed again</label>{/if}
        {:else if k.type === "switch"}{@render number("Places", k.stops!, (stops) => mend([k.id], { stops }), 2, 5)}
        {:else if k.type === "knob" || k.type === "fader"}<label class="tick"><input type="checkbox" checked={k.home !== undefined} onchange={(e) => mend([k.id], { home: e.currentTarget.checked ? 0.5 : undefined })} />Goes back when let go</label>
          {#if k.home !== undefined}{@render slider("Back to", k.home, 0, 1, 0.01, Math.round(k.home * 100) + "%", (home, live) => mend([k.id], { home }, live))}{/if}
        {:else if k.play}
          {const play = $derived(k.play)}
          {const n = $derived(players(p, g).find((q) => q.id === play.node) ?? (play.node ? undefined : voiceOf(p, g)))}
          {@render choice("Plays", play.node, { "": "What the machine plays", ...Object.fromEntries(players(p, g).map((q) => [q.id, title(q)])), ...(play.node && !n ? { [play.node]: "Gone: choose another" } : {}) }, (node) => mend([k.id], { play: { ...play, node } }))}
          <div class="pair">
            {@render number(k.type === "keys" ? "Octaves" : "Across", play.cols, (cols) => mend([k.id], { play: { ...play, cols } }), 1, k.type === "keys" ? 5 : 8)}
            {#if k.type === "pads"}{@render number("Up", play.rows, (rows) => mend([k.id], { play: { ...play, rows } }), 1, 8)}{/if}
            {#if n?.type !== "drums"}{@render number("Octave", play.octave, (octave) => mend([k.id], { play: { ...play, octave } }), -3, 3)}{/if}
          </div>
          {#if k.type === "pads" && n?.type === "drums"}{@render choice("First drum", String(play.row), Object.fromEntries(drumRows.map((r, i) => [i, r])), (row) => mend([k.id], { play: { ...play, row: +row } }))}
          {:else if k.type === "pads"}<label>Steps of the scale<input value={play.steps.map((s) => s + 1).join(" ")} title="1 is one note. 1 3 5 is a chord." onchange={(e) => mend([k.id], { play: { ...play, steps: numbers(e.currentTarget.value).length ? numbers(e.currentTarget.value) : [0] } })} /></label>{/if}
        {:else if k.type === "sequencer"}
          {const every = $derived(lanesIn(p, g))}
          {const named = $derived(Object.fromEntries(every.map((l) => [l.node + "/" + l.row, calls(rowOf(p, l)!) + " · " + title(find(p, l.node)!)])))}
          <section aria-label="Rows">
            <h4>Rows</h4>
            {#each k.lanes! as l, i}
              {const key = $derived(l.node + "/" + l.row)}
              <div class={["line", { gone: !named[key] }]}>
                <select aria-label={"Row " + (i + 1)} value={key} onchange={(e) => { const [node, row] = e.currentTarget.value.split("/"); mend([k.id], { lanes: k.lanes!.map((q, j) => (j === i ? { node, row: +row } : q)) }); }}>{#if !named[key]}<option value={key}>Gone: choose another</option>{/if}{#each Object.entries(named) as [v, says]}<option value={v}>{says}</option>{/each}</select>
                <button aria-label={"Take away row " + (i + 1)} onclick={() => mend([k.id], { lanes: k.lanes!.filter((_, j) => j !== i) })}><X /></button>
              </div>
            {/each}
            {#if every.length}<button class="bordered full" disabled={k.lanes!.length >= MOST_LANES} onclick={() => mend([k.id], { lanes: [...k.lanes!, every.find((l) => !k.lanes!.some((q) => q.node === l.node && q.row === l.row)) ?? every[0]] })}><Plus />One more row</button>
            {:else if hollow(p, g)}<button class="bordered full" onclick={() => (settle(), revise(withSteps(p, g)))}><Plus />Give the machine steps</button>
            {:else}<p>There are no steps in this machine. Put a Steps module in its group in the patch.</p>{/if}
          </section>
          {@render choice("Laid out as", k.form!, forms, (form) => mend([k.id], { form: form as Part["form"] }))}
          {#if k.form !== "ring"}{@render number("Steps across", k.cols!, (cols) => mend([k.id], { cols }), 2, 64)}{/if}
          <fieldset><legend>What it can set</legend>{#each Object.entries(tools).slice(1) as [t, says]}<label class="tick"><input type="checkbox" checked={k.tools!.includes(t as Tool)} onchange={(e) => mend([k.id], { tools: e.currentTarget.checked ? [...k.tools!, t as Tool] : k.tools!.filter((q) => q !== t) })} />{says}</label>{/each}</fieldset>
        {:else if k.type === "display"}
          {const s = $derived(k.screen!)}
          {const shader = $derived(shaders.find((n) => n.id === s.of))}
          {@render choice("Shows", s.shows, pictures, (shows) => screen(k, { shows: shows as Screen["shows"], ...(shows === "shader" && !s.of && shaders[0] ? { of: shaders[0].id } : {}) }))}
          {#if s.shows === "shader"}
            {#if shaders.length || s.of}{@render choice("Painted by", s.of ?? "", { ...(shader ? {} : { [s.of ?? ""]: s.of ? "Gone: choose another" : "Nothing yet" }), ...Object.fromEntries(shaders.map((n) => [n.id, title(n)])) }, (of) => screen(k, { of }))}{/if}
            {#if shader}
              {#if lab}<button class="bordered full" onclick={() => lab?.(shader.id)}><Sparkles />Change it in Shader Lab</button>{:else}<small>Add the machine to a patch to change this in Shader Lab.</small>{/if}
              <section aria-label="What moves it">
                <h4>What moves it</h4>
                {#each moduleOf(shader).params as a (a.key)}
                  {@render choice(a.label, s.feeds?.[a.key] ?? "", { "": "Stands where it is set", ...sources, ...Object.fromEntries(look.parts.filter(turns).map((q) => ["part/" + q.id, "The control " + nameOf(q)])) }, (v) => screen(k, { feeds: Object.fromEntries(Object.entries({ ...s.feeds, [a.key]: v }).filter(([, q]) => q)) }))}
                {/each}
                <small>A knob on the case can also be connected straight to one of these.</small>
              </section>
            {/if}
            <section aria-label="Animations">
              <h4>Begin with</h4>
              <div class="chips">
                {#each animations as a}<button class="bordered" title={a.says} onclick={() => animate(k, a.make(), a.feeds)}>{a.name}</button>{/each}
                {#each keptShaders().filter((q) => !waits(q.lab)) as q}<button class="bordered" title="Kept in Shader Lab" onclick={() => animate(k, q.lab, {})}>{q.name}</button>{/each}
              </div>
            </section>
          {/if}
          <label class="tick"><input type="checkbox" checked={!!s.saver} onchange={(e) => screen(k, { saver: e.currentTarget.checked || undefined })} />Paint it seldom, to save power</label>
        {:else if k.type === "socket"}
          {@render choice("Leads to", k.port ? portName(k.port) : "", { ...(k.port && ports.some((q) => portName(q) === portName(k.port!)) ? {} : { [k.port ? portName(k.port) : ""]: k.port ? "Gone: choose another" : "Nothing yet" }), ...Object.fromEntries(ports.map((q) => [portName(q), q.label + (q.io === "in" ? " (in)" : " (out)")])) }, (v) => { const q = ports.find((o) => portName(o) === v); if (q) mend([k.id], { port: { io: q.io, node: q.node, key: q.key }, label: k.label || q.label }); })}
        {/if}
        <h4>Looks</h4>
        {#if k.type === "label"}<label>Words<textarea rows="2" maxlength="60" value={k.label} oninput={(e) => mend([k.id], { label: e.currentTarget.value }, true)} onchange={settle}></textarea></label>
        {:else if k.type !== "plate"}<label>Printed name<input maxlength="60" value={k.label} oninput={(e) => mend([k.id], { label: e.currentTarget.value }, true)} onchange={settle} /></label>
          {@render choice("Where", k.at, { below: "Below", above: "Above", ...(k.type === "button" ? { in: "On it" } : {}), none: "Not printed" }, (v) => mend([k.id], { at: v as Part["at"] }))}{/if}
        {@render choice("Kind", k.style, t.styles, (style) => mend([k.id], { style }))}
        {#if k.type !== "plate"}
          {@render choice("Typeface", k.face ?? "", { "": "As the case", ...Object.fromEntries(Object.entries(faces).map(([q, f]) => [q, f.title])) }, (face) => mend([k.id], { face: face || undefined }))}
          {@render slider("Size of the print", k.size, 6, 120, 1, k.size + "", (size, live) => mend([k.id], { size }, live))}
        {/if}
        <div class="line">
          {@render colour("Colour", k.colour ?? (k.type === "label" ? look.print : ["display"].includes(k.type) ? look.ink : ["sequencer", "socket", "plate", "switch"].includes(k.type) ? look.light : look.key), (v, live) => mend([k.id], { colour: v }, live))}
          {#if k.colour}<button onclick={() => mend([k.id], { colour: undefined })}>As the case</button>{/if}
        </div>
        <h4>Place</h4>
        <div class="pair">
          {@render number("Across", k.x, (x) => mend([k.id], { x: Math.min(x, look.w - k.w) }))}{@render number("Down", k.y, (y) => mend([k.id], { y: Math.min(y, look.h - k.h) }))}
          {@render number("Width", k.w, (w) => mend([k.id], { w: Math.min(w, look.w - k.x) }), t.least[0])}{@render number("Height", k.h, (h) => mend([k.id], { h: Math.min(h, look.h - k.y) }), t.least[1])}
        </div>
        {#if ["label", "plate"].includes(k.type)}{@render slider("Turned", k.turned ?? 0, -180, 180, 1, (k.turned ?? 0) + "°", (v, live) => mend([k.id], { turned: v || undefined }, live))}{/if}
      {/if}
      {#if chosen.length}
        {#if !one}
          <p>They move and grow together. Shift adds one more or takes one out.</p>
          {@render colour("Colour of them all", chosen[0].colour ?? look.light, (v, live) => mend(picked, { colour: v }, live))}
        {/if}
        <div class="icons" role="group" aria-label="Line up">
          {#each lines as l}<button title={l.says + (one ? " of the case" : "")} aria-label={l.says} onclick={() => commit(aligned(look, picked, l.way))}><l.icon /></button>{/each}
          {#if chosen.length > 2}<button title="The same room between, sideways" aria-label="Spread sideways" onclick={() => commit(spread(look, picked, "x"))}><AlignHorizontalSpaceAround /></button><button title="The same room between, up and down" aria-label="Spread up and down" onclick={() => commit(spread(look, picked, "y"))}><AlignVerticalSpaceAround /></button>{/if}
        </div>
        <div class="icons" role="group" aria-label="Layers">
          <button title="On top of everything" aria-label="To the front" onclick={() => commit(layered(look, picked, "front"))}><ArrowUpToLine /></button><button title="One layer up" aria-label="One layer up" onclick={() => commit(layered(look, picked, "up"))}><ArrowUp /></button>
          <button title="One layer down" aria-label="One layer down" onclick={() => commit(layered(look, picked, "down"))}><ArrowDown /></button><button title="Under everything" aria-label="To the back" onclick={() => commit(layered(look, picked, "back"))}><ArrowDownToLine /></button>
        </div>
        {#if look.pages.length > 1}{@render choice("On page", chosen.every((k) => k.page === chosen[0].page) ? chosen[0].page : "?", { "": "All of them", ...Object.fromEntries(look.pages.map((q) => [q.id, q.name])), ...(chosen.every((k) => k.page === chosen[0].page) ? {} : { "?": "Different ones" }) }, (v) => { if (v === "?") return; mend(picked, { page: v }); if (v) page = v; })}{/if}
      {:else}
        <h3>The case</h3>
        <div class="chips">{#each settingsOf as s}<button class="theme" title={s.title} aria-label={s.title} style:background={`linear-gradient(135deg, ${s.more.shell} 55%, ${s.more.light} 55% 78%, ${s.more.key} 78%)`} onclick={() => dress(s.more)}></button>{/each}</div>
        {@render choice("Made of", look.material, materials, (v) => dress({ material: v as Case["material"] }))}
        {@render choice("Shape", look.shape, shapes, (v) => dress({ shape: v as Case["shape"] }))}
        {@render slider("Corners", look.round, 0, 140, 1, look.round + "", (round, live) => dress({ round }, live))}
        <div class="pair">{@render number("Width", look.w, (w) => commit(resized(look, w, look.h)), 160, 1400)}{@render number("Height", look.h, (h) => commit(resized(look, look.w, h)), 120, 1200)}</div>
        {@render choice("Sides", look.sides, sides, (v) => dress({ sides: v as Case["sides"] }))}
        {@render choice("Screws", look.screws, screws, (v) => dress({ screws: v as Case["screws"] }))}
        {@render slider("Wear", look.wear, 0, 1, 0.05, Math.round(look.wear * 100) + "%", (wear, live) => dress({ wear }, live))}
        <button class="bordered full" title="The grain, the scratches and the screws of another one" onclick={() => dress({ seed: seeded() })}><Dices />Another piece of the same</button>
        {@render choice("Typeface", look.face, Object.fromEntries(Object.entries(faces).map(([q, f]) => [q, f.title])), (face) => dress({ face }))}
        <div class="pair">
          {@render colour("Shell", look.shell, (shell, live) => dress({ shell }, live))}{@render colour("Print", look.print, (print, live) => dress({ print }, live))}
          {@render colour("Keys and knobs", look.key, (key, live) => dress({ key }, live))}{@render colour("Lights", look.light, (light, live) => dress({ light }, live))}
          {@render colour("Glass", look.glass, (glass, live) => dress({ glass }, live))}{@render colour("Screen ink", look.ink, (ink, live) => dress({ ink }, live))}
        </div>
        <h4><Cable />Connections</h4>
        <div class="map">
          {#each look.parts.filter((k) => tied(k)) as k (k.id)}{const t = $derived(tied(k)!)}<button class={t.state} onclick={() => ((page = k.page || on), (picked = [k.id]))}><b>{nameOf(k)}</b><span>{t.text}</span></button>{:else}<p>Nothing on it is connected yet.</p>{/each}
        </div>
        <h4>Start over</h4>
        <button class="bordered full" onclick={() => (settle(), (picked = []), seeMore(1))}><LayoutTemplate />Make a panel from the instrument</button>
        <button class="bordered full" onclick={() => commit(drafted(p, g))}>Lay it out as the ready-made one</button>
        <button class="bordered full" onclick={bare}>Use the ready-made case</button>
      {/if}
    </aside>
  </div>
  <div class="pages" role="group" aria-label="Pages">
    {#each look.pages as q, i (q.id)}
      {#if q.id === on && look.pages.length > 1}
        <span class="leaf"><input aria-label="Name of the page" maxlength="20" value={q.name} onchange={(e) => dress({ pages: look.pages.map((o) => (o.id === q.id ? { ...o, name: e.currentTarget.value.trim() || String(i + 1) } : o)) })} />
          <button title="Earlier" aria-label="Move the page earlier" disabled={!i} onclick={() => swapped(i)}><ChevronLeft /></button><button title="Later" aria-label="Move the page later" disabled={i === look.pages.length - 1} onclick={() => swapped(i + 1)}><ChevronRight /></button>
          <button title="Remove the page and what is on it" aria-label="Remove the page" onclick={() => dropPage(q.id)}><Trash2 /></button></span>
      {:else}<button aria-pressed={q.id === on} onclick={() => ((page = q.id), (picked = []))}>{look.pages.length > 1 ? q.name : "One page"}</button>{/if}
    {/each}
    <button disabled={look.pages.length >= MOST_PAGES} onclick={newPage}><Plus />New page</button>
    <span class="grow"></span>
    <button aria-pressed={several} title="Each part you press is added to what is chosen, as with Shift" onclick={() => (several = !several)}>Choose several</button>
    <button aria-pressed={!loose} title="Parts stop at each other's edges and middles. Alt does the same as turning it off" onclick={() => (loose = !loose)}>Snap</button>
  </div>
</div>
<svelte:window onpointermove={carry} onpointerup={letGo} onpointercancel={letGo} />
{#if ghost}<div class="ghost" style:left={ghost.x + "px"} style:top={ghost.y + "px"} style:width={typeOf(ghost.type).w * scale + "px"} style:height={typeOf(ghost.type).h * scale + "px"}>{typeOf(ghost.type).title}</div>{/if}
{#if adding}{const who = $derived(look.parts.find((k) => k.id === adding?.id))}<Reach who={who ? nameOf(who) : "it"} now={adding.at === undefined ? undefined : who?.dests[adding.at]?.to} used={who?.dests.map((d) => d.to) ?? []} targets={reachable} choose={connect} close={() => (adding = undefined)} {empty} />{/if}
{#snippet empty(words: string)}
  {const out = $derived(words.trim() ? missed(p, near, words) : [])}
  {#each out as s (s.id)}<button onclick={() => (take?.(s), (adding = undefined))}><b>{s.name} is not in the case</b><span>{s.can.includes("in") ? "Take it in" : s.can.includes("copy") ? "Take a copy" : s.why}</span></button>{/each}
{/snippet}

<style>
  .designer {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .shelf {
    flex: none;
    display: flex;
    gap: 2px;
    padding: 4px 8px;
    overflow-x: auto;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
    scrollbar-width: none;
  }
  .shelf button {
    flex: none;
    padding: 8px 10px;
    touch-action: pan-x;
  }
  .sketch {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-bottom: 2px solid var(--accent);
    background: var(--on);
  }
  .sketch p {
    flex: 1;
    min-width: 200px;
  }
  .sketch b {
    color: var(--ink);
  }
  .sketch button {
    min-height: 42px;
  }
  .use,
  .use:hover:hover {
    color: var(--bg);
    background: var(--accent);
    font-weight: 650;
  }
  .warn {
    color: var(--warn);
  }
  .desk {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .stage {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    outline: none;
    touch-action: none;
    background: var(--bg);
  }
  .sheet {
    position: absolute;
    left: 50%;
    top: 50%;
    touch-action: none;
  }
  .over {
    position: absolute;
    cursor: move;
  }
  .over:hover {
    outline: calc(1px * var(--s)) solid #fff9;
  }
  .over.on {
    outline: calc(1px * var(--s)) solid #fff;
  }
  .over.free {
    outline: calc(1.5px * var(--s)) dashed #000a;
  }
  .over.lost {
    outline: calc(2px * var(--s)) solid #ffbf78;
  }
  .tag {
    position: absolute;
    left: 50%;
    top: 100%;
    padding: 3px 7px;
    font: 600 11px/1.2 var(--ui);
    white-space: nowrap;
    color: #1a1208;
    background: #ffbf78;
    transform: translateX(-50%) scale(var(--s));
    transform-origin: 50% 0;
    pointer-events: none;
  }
  .guide {
    position: absolute;
    display: block;
    background: #ff3d8b;
    pointer-events: none;
  }
  .guide.x {
    top: 0;
    width: calc(1px * var(--s));
    height: 100%;
  }
  .guide.y {
    left: 0;
    width: 100%;
    height: calc(1px * var(--s));
  }
  .area {
    position: absolute;
    display: block;
    border: calc(1px * var(--s)) solid #fff;
    background: #ffffff1c;
    pointer-events: none;
  }
  .frame {
    position: absolute;
    outline: calc(1.5px * var(--s)) solid var(--accent);
    pointer-events: none;
  }
  .pull {
    position: absolute;
    width: calc(22px * var(--s));
    height: calc(22px * var(--s));
    margin: calc(-11px * var(--s));
    pointer-events: auto;
    touch-action: none;
  }
  .pull::after {
    content: "";
    position: absolute;
    inset: 32%;
    background: #fff;
    outline: calc(1.5px * var(--s)) solid #000;
  }
  @media (pointer: coarse) {
    .pull {
      width: calc(36px * var(--s));
      height: calc(36px * var(--s));
      margin: calc(-18px * var(--s));
    }
  }
  aside {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 9px;
    width: 292px;
    padding: 12px 14px 30px;
    overflow: auto;
    overscroll-behavior: contain;
    border-left: 1px solid var(--line);
    background: var(--panel);
  }
  aside > :global(*) {
    flex: none;
  }
  h3 {
    flex: 1;
    margin: 0;
    font: 750 17px/1.15 var(--display);
    color: var(--ink);
  }
  h4 {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 8px 0 0;
    font: 750 13px/1.15 var(--display);
    color: var(--ink);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: auto;
  }
  p,
  small {
    line-height: 1.45;
    color: var(--soft);
  }
  aside label {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 3px 8px;
    color: var(--soft);
  }
  aside label > input:not([type="color"], [type="checkbox"]),
  aside label > select,
  aside textarea {
    grid-column: 1 / -1;
    width: 100%;
    min-width: 0;
  }
  aside textarea {
    padding: 6px 8px;
    resize: vertical;
    font: inherit;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
  }
  aside label.tick,
  aside label.ink {
    display: flex;
    gap: 9px;
    min-height: 26px;
  }
  .ink input {
    flex: none;
    width: 34px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--edge);
    background: none;
  }
  fieldset {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0 0 4px;
    color: var(--soft);
  }
  output {
    color: var(--ink);
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px 10px;
  }
  .line {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .line select {
    flex: 1;
    min-width: 0;
  }
  .line.gone select {
    border-color: #ffbf78;
  }
  .what {
    flex: 1;
    display: grid;
    min-width: 0;
  }
  .what b {
    color: var(--ink);
  }
  .dest {
    display: grid;
    gap: 6px;
    padding: 9px 10px;
    border: 1px solid var(--line);
    background: var(--bg);
  }
  .dest.gone {
    border-color: #ffbf78;
  }
  .dest.gone b,
  .map .lost span {
    color: #ffbf78;
  }
  details {
    display: grid;
    gap: 7px;
  }
  summary {
    padding: 3px 0;
    cursor: pointer;
    color: var(--ink);
  }
  .bordered {
    padding: 8px 10px;
    border: 1px solid var(--line);
  }
  .full {
    width: 100%;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .theme,
  .theme:hover:hover {
    width: 38px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--edge);
  }
  .icons {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
  }
  .icons button {
    padding: 8px;
  }
  .map {
    display: grid;
    gap: 3px;
  }
  .map button {
    display: grid;
    justify-content: stretch;
    gap: 1px;
    padding: 7px 9px;
    text-align: left;
    white-space: normal;
    border: 1px solid var(--line);
  }
  .map button.lost {
    border-color: #ffbf78;
  }
  .map span {
    color: var(--soft);
  }
  .pages {
    flex: none;
    display: flex;
    align-items: center;
    gap: 3px;
    min-height: 42px;
    padding: 3px 10px;
    overflow-x: auto;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .pages button {
    flex: none;
    padding: 8px 11px;
  }
  .pages button[aria-pressed="true"],
  .leaf {
    color: var(--ink);
    background: var(--rail);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .leaf {
    display: flex;
    flex: none;
    align-items: center;
  }
  .leaf input {
    width: 90px;
    background: none;
    border: 0;
  }
  .leaf button {
    padding: 8px 6px;
  }
  .grow {
    flex: 1;
  }
  .ghost {
    position: fixed;
    z-index: 60;
    display: grid;
    place-content: center;
    font: 650 12px var(--ui);
    color: var(--ink);
    border: 2px solid var(--accent);
    background: #000a;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
  @media (max-width: 860px) {
    .desk {
      flex-direction: column;
    }
    aside {
      width: auto;
      height: 44%;
      border-left: 0;
      border-top: 1px solid var(--line);
    }
  }
</style>
