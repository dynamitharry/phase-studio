<script lang="ts">
  // The room, seen from above: who listens, what sounds and where.
  import { onMount } from "svelte";
  import { Headphones, House, Redo2, Speaker, Undo2, X } from "lucide-svelte";
  import type { Project } from "$lib/projects";
  import type { Session } from "$lib/session.svelte";
  import { wave } from "$lib/audio";
  import { clock } from "$lib/playback.svelte";
  import { surface } from "$lib/patch/canvas";
  import { find, title, type Patch } from "$lib/patch/graph";
  import { sources as shapes } from "$lib/patch/world/play";
  import type { World } from "$lib/patch/world/world";
  import { namesOf, parted, voices } from "./routing";
  import { budget, sourceIds, type Spatial } from "./engine";
  import { fromPlan, hues, onPlan, plan, type Item, type Look, type View } from "./plan";
  import { EAR, HIGH, MOST_PLACED, MOST_WALLS, REACH, db, rooms, source, space as fresh, type Source, type Space, type Spot, type Wall } from "./room";
  let { p, music, room, look = $bindable("above") }: { p: Project; music: Session; room: Spatial; look?: Look } = $props();
  let main = $state<HTMLCanvasElement>()!,
    side = $state<HTMLCanvasElement>()!,
    root = $state<HTMLElement>()!,
    chosen = $state("listener"),
    tool = $state<"" | "wall" | "path">(""),
    line = $state.raw<[number, number][] | undefined>(),
    alone = $state(""),
    told = $state.raw<{ gain: number; angle: number; dist: number; hidden: number; lost: boolean; simple: boolean } | undefined>(),
    count = $state({ all: 0, full: 0 });
  const space = $derived(p.space);
  const own = $derived(!!p.patch && p.patch.code === p.code);
  /** Every track, with the id it has in the room. */
  const tracks = $derived.by(() => {
    const ids = own ? sourceIds($state.snapshot(p.patch) as Patch) : {};
    return music.tracks.map((t, i) => ({ t, name: own && ids[t.name] && find(p.patch!, ids[t.name]) ? title(find(p.patch!, ids[t.name])!) : t.name, id: own ? ids[t.name] : t.name, hue: hues[i % hues.length], shares: own && ids[t.name] ? voices(p.patch!, ids[t.name]) : [] }));
  });
  const placed = $derived(tracks.filter((k) => space?.sources.some((s) => s.id === k.id)));
  /** In the room, but nothing sounds there now. */
  const absent = $derived(space?.sources.filter((s) => !tracks.some((k) => k.id === s.id)) ?? []);
  const it = $derived(space?.sources.find((s) => s.id === chosen));
  const wall = $derived(space?.walls.find((w) => w.id === chosen));
  const worlds = $derived(own ? p.patch!.nodes.filter((n) => n.type === "vWorld" && !n.off) : []);
  const things = $derived(worlds.flatMap((n) => shapes(n.values.world as World).map((t) => ({ value: n.id + "|" + t.id, name: t.name || t.type, of: n.name ?? "World" }))));

  // --- history ----------------------------------------------------------------
  let past = $state.raw<string[]>([]),
    ahead = $state.raw<string[]>([]),
    of = "",
    kind = "",
    when = 0;
  $effect(() => {
    if (of !== p.id) ((of = p.id), (past = []), (ahead = []), (chosen = "listener"), (alone = ""));
  });
  /** Remember how it was. A drag, or a slider that is pulled, is one step. */
  function mark(what = "") {
    const now = performance.now();
    if (!what || what !== kind || now - when > 700) ((past = [...past.slice(-79), JSON.stringify(p.space ?? null)]), (ahead = []));
    kind = what;
    when = now;
  }
  function step(back: boolean) {
    const was = (back ? past : ahead).at(-1);
    if (was === undefined) return;
    const now = JSON.stringify(p.space ?? null);
    if (back) ((past = past.slice(0, -1)), (ahead = [...ahead, now]));
    else ((ahead = ahead.slice(0, -1)), (past = [...past, now]));
    kind = "";
    p.space = JSON.parse(was) ?? undefined;
  }
  /** Turn the room on. The sounds are set out in front, where they can be told apart. */
  function enter() {
    mark();
    if (!p.space) {
      const s = fresh(),
        some = tracks.filter((k) => k.id).slice(0, MOST_PLACED);
      s.sources = some.map((k, i) => {
        const a = some.length < 2 ? 0 : ((i / (some.length - 1)) * 130 - 65) * (Math.PI / 180);
        return source(k.id!, [+(Math.sin(a) * 3).toFixed(2), EAR, +(Math.cos(a) * 3).toFixed(2)]);
      });
      s.near = 2;
      p.space = s;
    }
    p.space!.on = true;
  }
  function put(id: string) {
    if (!p.space) return;
    mark();
    // The next free place on a ring round whoever listens.
    const i = p.space.sources.length,
      a = i * 2.4;
    p.space.sources.push(source(id, [+(Math.sin(a) * 3).toFixed(2), EAR, +(Math.cos(a) * 3).toFixed(2)]));
    chosen = id;
  }
  function take(id: string) {
    mark();
    p.space!.sources = p.space!.sources.filter((s) => s.id !== id);
    if (chosen === id) chosen = "listener";
  }
  async function part(id: string) {
    const before = p.patch!,
      next = parted($state.snapshot(before) as Patch, id);
    await music.fromPatch(next);
  }
  function solo(id: string) {
    const t = tracks.find((k) => k.id === id)?.t;
    if (!t) return;
    const m = p.mix[t.id];
    for (const k of Object.values(p.mix)) if (k !== m) k.solo = false;
    m.solo = !m.solo;
    alone = m.solo ? id : "";
  }
  /** What was heard alone while it was placed is not left so. */
  $effect(() => () => {
    const t = alone && tracks.find((k) => k.id === alone)?.t;
    if (t && p.mix[t.id]) p.mix[t.id].solo = false;
  });
  function hang(value: string) {
    const s = p.space!.sources.find((k) => k.id === chosen)!;
    mark();
    if (!value) {
      // It stays where it was when it came off.
      const at = room.told.sources.get(s.id)?.at;
      if (at) s.at = [...at];
      delete s.on;
      return;
    }
    const [world, thing] = value.split("|");
    s.on = { world, thing, scale: 2, last: [...(room.told.sources.get(s.id)?.at ?? s.at)] };
  }

  // --- drawing -----------------------------------------------------------------
  const items = (): Item[] => {
    const solo = music.tracks.some((t) => p.mix[t.id]?.solo);
    return placed.map((k) => {
      const m = p.mix[k.t.id];
      return { id: k.id!, name: k.name, hue: k.hue, loud: Math.min(1, wave(null, "", "track:" + k.t.name) * 3), quiet: !m || m.mute || (solo && !m.solo) };
    });
  };
  const viewOf = (el: HTMLCanvasElement, of: Look): View => ({ w: el.clientWidth, h: el.clientHeight, look: of });
  onMount(() => {
    let frame = 0,
      last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 24 || !p.space) return;
      last = now;
      const list = items();
      for (const [el, of] of [[main, look], [side, "side"]] as const)
        if (el?.clientWidth) plan(surface(el, el.clientWidth, el.clientHeight, Math.min(2, devicePixelRatio)), viewOf(el, of), p.space, room.told, list, chosen, of === "side" ? undefined : line);
      const s = room.told.sources.get(chosen);
      told = s && { gain: s.heard.gain, angle: s.heard.angle, dist: s.heard.dist, hidden: s.heard.hidden, lost: s.lost, simple: s.simple };
      const c = room.count();
      if (c.all !== count.all || c.full !== count.full) count = c;
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  });

  // --- hands --------------------------------------------------------------------
  let drag: { what: "source" | "listener" | "turn" | "end"; id: string; end?: "a" | "b"; marked: boolean; view: View; off: [number, number] } | undefined;
  const at = (e: PointerEvent, el: HTMLElement): [number, number] => {
    const b = el.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  function down(e: PointerEvent, of: Look) {
    if (e.button || !p.space) return;
    const el = e.currentTarget as HTMLCanvasElement,
      v = viewOf(el, of),
      [x, y] = at(e, el),
      far = (s: Spot) => {
        const q = onPlan(v, s);
        return Math.hypot(q[0] - x, q[1] - y);
      };
    root.focus({ preventScroll: true });
    if (of === "deep") {
      const near = p.space.sources.map((s) => ({ id: s.id, d: far(room.told.sources.get(s.id)?.at ?? s.at) })).sort((a, b) => a.d - b.d)[0];
      if (near?.d < 30) chosen = near.id;
      return;
    }
    el.setPointerCapture(e.pointerId);
    if (tool && of === "above") {
      const q = fromPlan(v, x, y, [0, 0, 0]);
      line = [[q[0], q[2]]];
      drag = undefined;
      return;
    }
    const l = room.told.listener,
      a = (l.turn * Math.PI) / 180,
      nose: Spot = [l.at[0] + Math.sin(a) * 1.1, l.at[1], l.at[2] + Math.cos(a) * 1.1],
      hits: { d: number; drag: Omit<NonNullable<typeof drag>, "marked" | "view" | "off">; at: Spot }[] = p.space.sources.map((s) => {
        const w = room.told.sources.get(s.id)?.at ?? s.at;
        return { d: far(w), at: w, drag: { what: "source", id: s.id } };
      });
    hits.push({ d: far(l.at), at: l.at, drag: { what: "listener", id: "listener" } });
    if (of === "above") {
      hits.push({ d: far(nose) + 6, at: nose, drag: { what: "turn", id: "listener" } });
      for (const w of p.space.walls) for (const end of ["a", "b"] as const) hits.push({ d: far([w[end][0], 0, w[end][1]]) + 4, at: [w[end][0], 0, w[end][1]], drag: { what: "end", id: w.id, end } });
    }
    const hit = hits.sort((a, b) => a.d - b.d)[0];
    if (!hit || hit.d > (e.pointerType === "touch" ? 36 : 24)) return;
    chosen = hit.drag.id;
    const q = onPlan(v, hit.at);
    drag = { ...hit.drag, marked: false, view: v, off: [q[0] - x, q[1] - y] };
  }
  function pull(e: PointerEvent, of: Look) {
    const el = e.currentTarget as HTMLCanvasElement,
      [x, y] = at(e, el);
    if (line && tool) {
      const q = fromPlan(viewOf(el, of), x, y, [0, 0, 0]),
        end = line.at(-1)!;
      if (tool === "wall") line = [line[0], [q[0], q[2]]];
      else if (Math.hypot(end[0] - q[0], end[1] - q[2]) > 0.35 && line.length < 64) line = [...line, [q[0], q[2]]];
      return;
    }
    if (!drag || !p.space) return;
    if (!drag.marked) (mark(), (drag.marked = true));
    const round = (s: Spot) => s.map((n) => Math.round(n * 100) / 100) as Spot,
      to = (was: Spot) => round(fromPlan(drag!.view, x + drag!.off[0], y + drag!.off[1], was)),
      l = p.space.listener;
    if (drag.what === "turn") {
      const q = fromPlan(drag.view, x, y, l.at);
      l.turn = Math.round((Math.atan2(q[0] - l.at[0], q[2] - l.at[2]) * 180) / Math.PI);
    } else if (drag.what === "listener") {
      if (l.still) l.still = false;
      l.follow = "";
      l.at = to(l.at);
    } else if (drag.what === "end") {
      const q = to([0, 0, 0]);
      p.space.walls.find((w) => w.id === drag!.id)![drag.end!] = [q[0], q[2]];
    } else {
      const s = p.space.sources.find((k) => k.id === drag!.id)!;
      if (s.on) return;
      const next = to(s.at),
        [dx, dz] = [next[0] - s.at[0], next[2] - s.at[2]];
      // A line that was drawn goes with it.
      if (s.path?.kind === "drawn" && of === "above") s.path.points = s.path.points.map(([a, b]) => [Math.max(-REACH, Math.min(REACH, a + dx)), Math.max(-REACH, Math.min(REACH, b + dz))]);
      s.at = next;
    }
  }
  function up() {
    drag = undefined;
    const l = line;
    line = undefined;
    if (!l || !p.space) return;
    if (tool === "wall" && l.length > 1 && Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) > 0.5) {
      mark();
      const id = "w" + Math.random().toString(36).slice(2, 7);
      p.space.walls.push({ id, a: l[0], b: l[1], soft: 0.2 } satisfies Wall);
      chosen = id;
    }
    if (tool === "path" && it && l.length > 2) {
      mark();
      it.path = { kind: "drawn", points: l, far: 2, bars: it.path?.bars ?? 4, back: Math.hypot(l[0][0] - l.at(-1)![0], l[0][1] - l.at(-1)![1]) > 1.5 || undefined };
      it.at = [l[0][0], it.at[1], l[0][1]];
    }
    tool = "";
  }
  function keys(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input, select, textarea") || !p.space) return;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key],
      meta = e.metaKey || e.ctrlKey;
    if (meta && e.key.toLowerCase() === "z") step(!e.shiftKey);
    else if (e.key === "Escape") ((tool = ""), (line = undefined));
    else if (["Delete", "Backspace"].includes(e.key) && wall) (mark(), (p.space.walls = p.space.walls.filter((w) => w !== wall)), (chosen = "listener"));
    else if (by) {
      const target = chosen === "listener" ? p.space.listener : it;
      if (!target) return;
      mark("keys");
      const s = 0.25,
        fit = (n: number) => Math.max(-REACH, Math.min(REACH, n));
      if (e.shiftKey && chosen === "listener") p.space.listener.turn += by[0] * 10;
      else if (e.shiftKey) target.at[1] = Math.max(0, Math.min(HIGH, target.at[1] + by[1] * s));
      else target.at = [fit(target.at[0] + by[0] * s), target.at[1], fit(target.at[2] + by[1] * s)];
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const where = (a: number) => (Math.abs(a) < 20 ? "ahead" : Math.abs(a) > 160 ? "behind" : a > 0 ? (a > 110 ? "behind to the right" : a < 60 ? "ahead to the right" : "to the right") : a < -110 ? "behind to the left" : a > -60 ? "ahead to the left" : "to the left");
  const roomNow = $derived(space && rooms.find((r) => Object.keys(r.room).every((k) => Math.abs((r.room as any)[k] - (space!.room as any)[k]) < 0.005))?.name);
</script>

{#snippet dial(label: string, value: number, low: number, high: number, by: number, show: string, set: (v: number) => void)}
  <label>{label} <output>{show}</output><input type="range" min={low} max={high} step={by} {value} style:--v={(100 * (value - low)) / (high - low) + "%"} oninput={(e) => (mark(label), set(+e.currentTarget.value))} /></label>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section class="room" aria-label="Space Lab" bind:this={root} tabindex="-1" onkeydown={keys}>
  {#if !space?.on}
    <div class="empty">
      <h2>Put the sounds in a room</h2>
      <p>Walk among the parts of your piece. Until you turn it on, everything sounds exactly as you mixed it.</p>
      <button class="bordered go" disabled={!tracks.length} onclick={enter}>{space ? "Turn the room on again" : "Turn the room on"}</button>
      {#if !tracks.length}<p>There is nothing to place yet. Make a sound first.</p>{/if}
    </div>
  {:else}
    <div class="tools">
      <div class="modes" role="group" aria-label="How it is heard">
        <button aria-pressed={space.mode === "headphones"} onclick={() => (space.mode = "headphones")}><Headphones />Headphones</button>
        <button aria-pressed={space.mode === "speakers"} onclick={() => (space.mode = "speakers")}><Speaker />Speakers</button>
        <button aria-pressed={space.mode === "bypass"} title="Hear it without the room, as loud all in all" onclick={() => (space.mode = "bypass")}>As mixed</button>
      </div>
      <div class="gap"></div>
      <button aria-pressed={tool === "wall"} disabled={space.walls.length >= MOST_WALLS || look !== "above"} onclick={() => (tool = tool === "wall" ? "" : "wall")}>{tool === "wall" ? "Drag a wall…" : "+ Wall"}</button>
      <div class="modes" role="group" aria-label="Seen from">
        <button aria-pressed={look === "above"} onclick={() => (look = "above")}>From above</button>
        <button aria-pressed={look === "deep"} onclick={() => (look = "deep")}>In depth</button>
      </div>
      <button title="Undo" aria-label="Undo" disabled={!past.length} onclick={() => step(true)}><Undo2 /></button>
      <button title="Redo" aria-label="Redo" disabled={!ahead.length} onclick={() => step(false)}><Redo2 /></button>
      <button onclick={() => (mark(), (space.on = false))}>Turn off</button>
    </div>
    <div class="work">
      <aside class="list" aria-label="Sounds">
        <button class="row" aria-pressed={chosen === "listener"} onclick={() => (chosen = "listener")}><i></i><b>Listener</b></button>
        {#each tracks as k (k.t.id)}
          {const inside = $derived(space.sources.some((s) => s.id === k.id))}
          <div class={["one", { inside }]}>
            <button class="row" aria-pressed={chosen === k.id} disabled={!inside} onclick={() => (chosen = k.id!)}><i style:background={k.hue}></i><b>{k.name}</b></button>
            {#if inside}<button title={"Hear only " + k.name} aria-pressed={!!p.mix[k.t.id]?.solo} onclick={() => solo(k.id!)}>S</button><button title="Back to the middle" aria-label={"Take " + k.name + " out of the room"} onclick={() => take(k.id!)}><X /></button>
            {:else}<button disabled={!k.id || space.sources.length >= 64} onclick={() => put(k.id!)}>Place</button>{/if}
            {#if k.shares.length > 1}
              <small>{namesOf(p.patch!, k.shares).join(" and ")} share this way to the mixer, so they move as one. <button class="part" disabled={music.busy || !!music.queued} onclick={() => part(k.id!)}>Give each its own</button></small>
            {/if}
          </div>
        {/each}
        {#each absent as s (s.id)}<div class="one"><span class="row"><i></i><b>{own ? (find(p.patch!, s.id) ? "Not playing now" : "Gone") : s.id}</b></span><button aria-label="Forget it" onclick={() => take(s.id)}><X /></button></div>{/each}
        <p>What is not placed stays in the middle, as you mixed it.</p>
        <p class="many">{count.full} of {count.all} heard in full{#if count.all > count.full && space.mode === "headphones"}. The rest go from left to right only, since this device manages {budget()}{/if}.</p>
      </aside>
      <div class="plans">
        <canvas class={["main", { drawing: tool }]} bind:this={main} aria-label="The room from above. Arrows move what is chosen." onpointerdown={(e) => down(e, look)} onpointermove={(e) => pull(e, look)} onpointerup={up} onpointercancel={up}></canvas>
        <canvas class="side" bind:this={side} aria-label="The room from the side, for height" onpointerdown={(e) => down(e, "side")} onpointermove={(e) => pull(e, "side")} onpointerup={up} onpointercancel={up}></canvas>
      </div>
      <aside class="fields" aria-label="What is chosen">
        {#if it}
          {const s = $derived(it)}
          <h3>{tracks.find((k) => k.id === s.id)?.name ?? "Sound"}</h3>
          {#if told}<p class="heard"><b>{Math.round(db(told.gain))} dB</b> · {told.dist.toFixed(1)} m · {where(told.angle)}{told.hidden > 0.1 ? " · behind a wall" : ""}{told.simple ? " · placed in the simple way" : ""}</p>{/if}
          {#if told?.lost}<p class="lost" role="status">What it hung on is gone. It stays where it was last.</p>{/if}
          {#if !s.on}{@render dial("Height", s.at[1], 0, HIGH, 0.05, s.at[1].toFixed(1) + " m", (v) => (s.at[1] = v))}{/if}
          {@render dial("Width", s.spread, 0, 1, 0.01, s.spread < 0.02 ? "a point" : Math.round(s.spread * 100) + "%", (v) => (s.spread = v))}
          {@render dial("Faces one way", s.beam, 0, 1, 0.01, s.beam < 0.02 ? "all ways" : Math.round(s.beam * 100) + "%", (v) => (s.beam = v))}
          {#if s.beam > 0.01}{@render dial("Direction", ((s.aim % 360) + 360) % 360, 0, 360, 1, Math.round(((s.aim % 360) + 360) % 360) + "°", (v) => (s.aim = v))}{/if}
          <h3>Moves</h3>
          {#if s.on}
            <p>It goes where {things.find((t) => t.value === s.on!.world + "|" + s.on!.thing)?.name ?? "something that is gone"} goes.</p>
            {@render dial("One step there is", s.on.scale, 0.2, 8, 0.1, s.on.scale.toFixed(1) + " m", (v) => (s.on!.scale = v))}
          {:else}
            <label>By itself<select value={s.path?.kind ?? ""} onchange={(e) => {
                  const v = e.currentTarget.value;
                  if (v === "drawn") return void ((tool = "path"), (look = "above"), (e.currentTarget.value = s.path?.kind ?? ""));
                  mark();
                  if (v) s.path = { kind: "circle", points: [], far: 2, bars: 4 };
                  else delete s.path;
                }}><option value="">Stands still</option><option value="circle">In a circle</option><option value="drawn">Along a line you draw</option></select></label>
            {#if tool === "path"}<p class="lost">Draw the line on the plan now.</p>{/if}
            {#if s.path}
              <label>Once round in<select value={String(s.path.bars)} onchange={(e) => (mark(), (s.path!.bars = +e.currentTarget.value))}>{#each [0.5, 1, 2, 4, 8, 16, 32] as n}<option value={String(n)}>{n === 1 ? "1 cycle" : n + " cycles"}</option>{/each}</select></label>
              {#if s.path.kind === "circle"}{@render dial("Radius", s.path.far, 0.2, 8, 0.1, s.path.far.toFixed(1) + " m", (v) => (s.path!.far = v))}{/if}
              <label class="tick"><input type="checkbox" checked={!!s.path.back} onchange={(e) => (mark(), (s.path!.back = e.currentTarget.checked || undefined))} />{s.path.kind === "circle" ? "The other way round" : "There and back"}</label>
            {/if}
          {/if}
          {#if things.length || s.on}
            <label>Hangs on<select value={s.on ? s.on.world + "|" + s.on.thing : ""} onchange={(e) => hang(e.currentTarget.value)}>
                <option value="">Nothing</option>{#if s.on && !things.some((t) => t.value === s.on!.world + "|" + s.on!.thing)}<option value={s.on.world + "|" + s.on.thing}>Gone</option>{/if}
                {#each things as t}<option value={t.value}>{t.name} · {t.of}</option>{/each}
              </select></label>
          {/if}
        {:else if wall}
          {const w = $derived(wall)}
          <h3>Wall</h3>
          {@render dial("Made of", w.soft, 0, 1, 0.05, w.soft < 0.3 ? "stone" : w.soft > 0.7 ? "cloth" : "wood", (v) => (w.soft = v))}
          <p>What is behind it gets softer and loses its treble. A dashed line to the listener shows which. This is an approximation: sound that bends round the edge is not worked out.</p>
          <button class="bordered" onclick={() => (mark(), (space.walls = space.walls.filter((k) => k !== w)), (chosen = "listener"))}>Take away</button>
        {:else}
          {const l = $derived(space.listener)}
          <h3>Listener</h3>
          {@render dial("Looks", ((l.turn % 360) + 540) % 360 - 180, -180, 180, 1, Math.round(((l.turn % 360) + 540) % 360 - 180) + "°", (v) => (l.turn = v))}
          {@render dial("Ears at", l.at[1], 0, HIGH, 0.05, l.at[1].toFixed(1) + " m", (v) => (l.at[1] = v))}
          <div class="line">
            <button onclick={() => (mark(), (l.at = [l.home[0], l.at[1], l.home[1]]), (l.turn = 0))}><House />Go home</button>
            <button onclick={() => (mark(), (l.home = [l.at[0], l.at[2]]))}>Home is here</button>
          </div>
          <label class="tick"><input type="checkbox" checked={l.still} onchange={(e) => (mark(), (l.still = e.currentTarget.checked))} />Stay at home, whatever moves</label>
          {#if worlds.length}
            <label>Goes with the camera of<select value={l.follow} onchange={(e) => (mark(), (l.follow = e.currentTarget.value))}><option value="">Nobody, it walks by itself</option>{#each worlds as n}<option value={n.id}>{n.name ?? "World"}</option>{/each}</select></label>
            {#if l.follow && !worlds.some((n) => n.id === l.follow)}<p class="lost">That World is gone.</p>{/if}
          {/if}
        {/if}
        <h3>The room</h3>
        <div class="line">{#each rooms as r}<button title={r.says} aria-pressed={roomNow === r.name} onclick={() => (mark(), (space.room = { ...r.room }))}>{r.name}</button>{/each}</div>
        {@render dial("How much", space.room.amount, 0, 1, 0.01, Math.round(space.room.amount * 100) + "%", (v) => (space.room.amount = v))}
        {@render dial("Size", space.room.size, 2, 40, 0.5, space.room.size.toFixed(1) + " m", (v) => (space.room.size = v))}
        {@render dial("Rings for", space.room.decay, 0.1, 8, 0.1, space.room.decay.toFixed(1) + " s", (v) => (space.room.decay = v))}
        {@render dial("Walls are", space.room.absorb, 0, 1, 0.01, space.room.absorb < 0.3 ? "hard" : space.room.absorb > 0.7 ? "soft" : "mixed", (v) => (space.room.absorb = v))}
        <h3>Distance</h3>
        {@render dial("Gets softer", space.falloff, 0, 2, 0.05, space.falloff < 0.03 ? "not at all" : space.falloff.toFixed(2) + "×", (v) => (space.falloff = v))}
        {@render dial("Full within", space.near, 0.2, 5, 0.1, space.near.toFixed(1) + " m", (v) => (space.near = v))}
        {@render dial("Pitch bends in passing", space.doppler, 0, 1, 0.01, space.doppler < 0.01 ? "off" : Math.round(space.doppler * 100) + "%", (v) => (space.doppler = v))}
        <p>The room is worked out, not measured: four first echoes and a tail that fit its size and its walls.{clock.status === "Stopped" ? " Press Play to hear it." : ""}</p>
        <p>In a Strudel export all of this is left out. Player keeps it.</p>
      </aside>
    </div>
  {/if}
</section>

<style>
  .room {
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
    gap: 6px;
    min-height: 42px;
    padding: 0 10px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
  }
  .gap {
    flex: 1;
  }
  .modes {
    display: flex;
    border: 1px solid var(--line);
  }
  button[aria-pressed="true"] {
    color: #050506;
    background: var(--accent);
  }
  .work {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .plans {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  canvas {
    position: static;
    width: 100%;
    min-height: 0;
    touch-action: none;
    cursor: grab;
  }
  .main {
    flex: 1 1 0;
    height: 0;
  }
  .drawing {
    cursor: crosshair;
  }
  .side {
    flex: none;
    height: 116px;
    border-top: 1px solid var(--line);
  }
  aside {
    width: 280px;
    flex: none;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 9px;
    padding: 12px 14px 24px;
    border-left: 1px solid var(--line);
    background: var(--panel);
  }
  .list {
    width: 230px;
    gap: 2px;
    padding: 8px;
    border: 0;
    border-right: 1px solid var(--line);
  }
  .one .row {
    width: auto;
    flex: 1;
  }
  .one {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }
  .one small {
    padding: 2px 8px 10px 26px;
  }
  .part {
    display: inline;
    padding: 0;
    text-decoration: underline;
    color: var(--ink);
    white-space: normal;
  }
  .row {
    justify-content: start;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 9px 8px;
    text-align: left;
  }
  .row b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row i {
    flex: none;
    width: 10px;
    height: 10px;
    margin: 0;
    border-radius: 50%;
    background: #fff;
    box-shadow: none;
  }
  h3 {
    margin: 0;
    font: 750 17px/1.2 var(--display);
  }
  h3:not(:first-child) {
    margin-top: 12px;
  }
  p,
  small {
    color: var(--sub);
    font-size: 12px;
    line-height: 1.5;
  }
  .list p {
    padding: 8px;
  }
  .heard {
    color: var(--ink);
  }
  .lost {
    color: var(--warn);
  }
  label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--soft);
  }
  label :is(input[type="range"], select) {
    width: 100%;
  }
  label select {
    padding: 7px 24px 7px 8px;
    color: var(--ink);
    background-color: var(--bg);
    border: 1px solid var(--line);
  }
  .tick {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 26px;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .line button {
    border: 1px solid var(--edge);
  }
  .empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    text-align: center;
  }
  .empty h2 {
    font: 800 clamp(26px, 3.6vw, 52px) / 1 var(--display);
  }
  .empty p {
    max-width: 48ch;
  }
  .go {
    color: #050506;
    background: var(--accent);
  }
  /* On a telephone the room lies between what is in it and what is said of it. */
  @media (max-width: 600px) {
    .tools {
      overflow: auto hidden;
      scrollbar-width: none;
    }
    .tools > :global(*) {
      flex-shrink: 0;
    }
    .work {
      flex-direction: column;
    }
    aside {
      width: auto;
      max-height: 38%;
      border-left: 0;
      border-top: 1px solid var(--line);
    }
    .list {
      width: auto;
      max-height: 24%;
      border-right: 0;
      border-top: 0;
      border-bottom: 1px solid var(--line);
    }
    .side {
      height: 72px;
    }
  }
</style>
