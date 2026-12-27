<script lang="ts">
  import { onMount } from "svelte";
  import { wave } from "$lib/audio";
  import { shownOn, pictureOf } from "$lib/cinema";
  import { surface } from "$lib/patch/canvas";
  import type { Session } from "$lib/session.svelte";
  import type { Project } from "$lib/projects";
  import { find, title } from "$lib/patch/graph";
  import { inScale } from "$lib/patch/hand";
  import { REACH } from "$lib/space/room";
  import type { Spatial } from "$lib/space/engine";
  import type { Hands } from "./hands";
  import type { Panelist } from "./runtime.svelte";
  import type { Control } from "./panel";
  import { clock, cycleNow } from "$lib/playback.svelte";
  import { actual, lostName } from "./reach";
  import Machine from "$lib/portable/Machine.svelte";
  import { dialsOf, exits, says, turnedTo, valueOf } from "$lib/portable/portable";
  import { fader, field, knob, marks, meter, slide, type Garden, type Mark, type Trail } from "./paint";

  let {
    c,
    p,
    music,
    desk,
    hands,
    room,
    quiet = false,
    paints,
  }: {
    c: Control;
    p: Project;
    music: Session;
    desk: Panelist;
    hands: Hands;
    room?: Spatial;
    /** It is being laid out, and does not play. */
    quiet?: boolean;
    /** Everything on a panel is drawn in one go. */
    paints: Set<(now: number) => void>;
  } = $props();
  let el = $state<HTMLCanvasElement>(),
    box = $state<HTMLElement>()!;
  const hue = $derived(c.colour || "var(--accent)");
  const real = () => c.colour || getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#a88cff";
  /** Where a sound that is played here comes out. */
  const instrument = $derived(c.play && p.patch ? find(p.patch, c.play.node) : undefined);
  const channel = $derived.by(() => {
    const made = music.made();
    let id: string | undefined = instrument?.id ?? (carried && exits(p.patch!, carried)[0]);
    if (!made || !id) return "";
    for (let i = 0; id && i < 40; i++) {
      if (made.labels[id]) return "track:" + made.labels[id];
      id = p.patch!.cables.find((k) => k.from === id && k.port === "in")?.to;
    }
    return "";
  });
  /** The portable that this is, with the knobs that can be turned while it plays. */
  const carried = $derived(c.type === "portable" ? p.patch?.groups?.find((g) => g.id === c.of) : undefined);
  const dials = $derived(carried ? dialsOf(p.patch!, carried).filter((d) => c.dests.some((k) => k.to === `node/${d.node}/${d.key}`) && desk.targets.has(`node/${d.node}/${d.key}`)) : []);
  const broken = $derived(c.type === "portable" ? !carried || (!!c.play?.node && !instrument) : c.play ? !instrument || !!instrument.off : c.dests.some((d) => !desk.targets.has(d.to)) || (c.type === "monitor" && c.show === "module" && !p.patch?.nodes.some((n) => n.id === c.of)));
  const list = $derived(c.dests.map((d, i) => ({ d, hue: marks[i % marks.length] })));
  const label = $derived(c.label || carried?.name || (instrument ? title(instrument) : c.dests.map((d) => desk.targets.get(d.to)?.name).filter(Boolean).slice(0, 2).join(" × ")));
  let reading = $state(""),
    left = $state(0),
    turned = $state(false),
    held = $state.raw<string[]>([]);
  const trail: Trail = [];

  // --- fingers ---------------------------------------------------------------
  const fingers = new Map<number, number>();
  const at = (e: PointerEvent, el = e.currentTarget as HTMLElement) => {
    const b = el.getBoundingClientRect(),
      clamp = (v: number) => Math.max(0, Math.min(1, v));
    return { x: clamp((e.clientX - b.left) / b.width), y: clamp(1 - (e.clientY - b.top) / b.height) };
  };
  const catching = (e: PointerEvent) => {
    if (quiet || e.button) return false;
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    return true;
  };
  /** One finger at a time on a thing that has one thumb. */
  let mine: number | undefined,
    origin = { u: 0, y: 0 };
  function down(e: PointerEvent) {
    if (mine !== undefined || !catching(e)) return;
    mine = e.pointerId;
    const q = at(e);
    if (c.type === "glide") {
      music.grab();
      origin = { u: music.glideAt, y: e.clientX };
      return;
    }
    if (c.type === "xy") {
      trail.length = 0;
      trail.push({ ...q, at: performance.now() });
      return desk.grab(c, q);
    }
    // A knob starts where it stands and not where it was touched.
    origin = { u: desk.thumb(c).y, y: e.clientY };
    desk.grab(c, { x: 0, y: origin.u });
  }
  function drag(e: PointerEvent) {
    if (e.pointerId !== mine) return;
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (c.type === "glide") return music.glideTo(Math.max(0, Math.min(1, origin.u + (e.clientX - origin.y) / Math.max(60, b.width - 36))));
    if (c.type === "xy") {
      const q = at(e);
      trail.push({ ...q, at: performance.now() });
      if (trail.length > 120) trail.shift();
      return desk.grab(c, q);
    }
    const far = c.type === "fader" ? Math.max(40, b.height - 26) : e.shiftKey ? 600 : 160;
    desk.grab(c, { x: 0, y: Math.max(0, Math.min(1, origin.u + (origin.y - e.clientY) / far)) });
  }
  function up(e: { pointerId: number }) {
    if (e.pointerId !== mine) return;
    mine = undefined;
    if (c.type === "glide") music.settle();
    else desk.letGo(c);
  }
  function nudge(e: KeyboardEvent) {
    if (quiet) return;
    const by = (e.shiftKey ? 5 : 1) * 0.02,
      dx = { ArrowRight: by, ArrowLeft: -by }[e.key] ?? 0,
      dy = { ArrowUp: by, ArrowDown: -by }[e.key] ?? 0;
    if (!dx && !dy) return;
    e.preventDefault();
    e.stopPropagation();
    if (c.type === "glide") return void music.nudge(Math.max(0, Math.min(1, music.glideAt + dx + dy)));
    const t = desk.thumb(c),
      fit = (v: number) => Math.max(0, Math.min(1, v));
    desk.move(c, c.type === "xy" ? { x: fit(t.x + dx), y: fit(t.y + dy) } : { y: fit(t.y + dx + dy) });
  }
  // --- pads and keys ------------------------------------------------------------
  const cols = $derived(c.play?.cols ?? 1),
    rows = $derived(c.play?.rows ?? 1);
  /** Two octaves, or as many as there is room for. */
  const octaves = $derived(Math.max(1, Math.min(4, Math.round(c.w / 7))));
  const first = $derived.by(() => {
    if (!instrument) return 48;
    const o = typeof instrument.values.octave === "number" ? instrument.values.octave : 3;
    return 12 * (o + 1 + (c.play?.octave ?? 0) + shift);
  });
  let shift = $state(0);
  const black = [1, 3, 6, 8, 10],
    whites = [0, 2, 4, 5, 7, 9, 11];
  const keys = $derived(Array.from({ length: octaves * 12 + 1 }, (_, i) => ({ note: first + i, dark: black.includes(i % 12), x: Math.floor(i / 12) * 7 + (black.includes(i % 12) ? whites.filter((w) => w < i % 12).length : whites.indexOf(i % 12)) })));
  const wide = $derived(octaves * 7 + 1);
  function keyAt(q: { x: number; y: number }) {
    const x = q.x * wide;
    if (q.y > 0.38) {
      const b = keys.find((k) => k.dark && Math.abs(x - k.x) < 0.32);
      if (b) return b.note;
    }
    return keys.find((k) => !k.dark && k.x === Math.min(wide - 1, Math.floor(x)))!.note;
  }
  const force = (q: { y: number }, e: PointerEvent, tall = 1) => {
    if (e.pointerType === "pen" && e.pressure) return 0.3 + 0.7 * e.pressure;
    return c.play?.touch ? 0.4 + 0.6 * ((q.y * tall) % 1 || (q.y === 1 ? 1 : 0)) : 0.8;
  };
  const finger = (id: number | string) => c.id + ":" + id;
  function hit(e: PointerEvent, q: { x: number; y: number }) {
    if (c.type === "keys") {
      const note = keyAt(q);
      if (fingers.get(e.pointerId) === note) return;
      fingers.set(e.pointerId, note);
      desk.lift(finger(e.pointerId));
      hands.press(finger(e.pointerId) + "/0", c.play!.node, note, force(q, e), Math.abs(note) % 5);
    } else {
      const i = Math.min(rows - 1, Math.floor(q.y * rows)) * cols + Math.min(cols - 1, Math.floor(q.x * cols));
      if (fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, i);
      desk.strike(c, finger(e.pointerId), i, force(q, e, rows));
    }
    look();
  }
  /** The keys that are down, seen in the same moment. */
  function look() {
    const now = hands.held().filter((h) => h.id.startsWith(c.id + ":")).map((h) => h.id);
    if (now.join() !== held.join()) held = now;
  }
  function lift(e: { pointerId: number }) {
    if (!fingers.delete(e.pointerId)) return;
    desk.lift(finger(e.pointerId));
    look();
  }
  /** From the keys of a computer, where every pad is a button. */
  function typed(e: KeyboardEvent, i: number, on: boolean) {
    if (quiet || ![" ", "Enter"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (on) desk.strike(c, finger("k" + i), i, 0.8);
    else desk.lift(finger("k" + i));
  }

  // --- what is seen -----------------------------------------------------------
  const garden = (): Garden | undefined => {
    if (!room || !p.space?.on || !c.dests.some((d) => d.to.startsWith("space/walk"))) return;
    const span = (axis: "x" | "y") => {
        const d = c.dests.find((k) => k.axis === axis && k.to === "space/walk/" + (axis === "x" ? "x" : "z"));
        return (v: number) => (d ? ((v + REACH) / 2 / REACH - d.from) / (d.till - d.from || 1) : 0.5);
      },
      x = span("x"),
      y = span("y"),
      made = music.made();
    return {
      sources: [...room.told.sources].map(([id, s], i) => {
        const name = made?.labels[id] ?? id,
          said = p.patch && find(p.patch, id),
          pad = p.surface?.controls.find((k) => k.play && k.colour && k.play.node && (k.play.node === id || way(k.play.node).includes(id)));
        return { x: x(s.at[0]), y: y(s.at[2]), hue: pad?.colour ?? marks[i % marks.length], loud: Math.min(1, wave(null, "", "track:" + name) * 3), name: pad?.label || (said ? title(said) : name) };
      }),
      home: [x(p.space.listener.home[0]), y(p.space.listener.home[1])],
      turn: room.told.listener.turn,
    };
  };
  const way = (id: string): string[] => {
    const next = p.patch?.cables.find((k) => k.from === id && k.port === "in" && k.to !== "mixer")?.to;
    return next ? [next, ...way(next)] : [];
  };
  function paint(now: number) {
    if (c.type === "pads" || c.type === "keys") {
      look();
      const loud = channel ? Math.min(1, wave(null, "", channel) * 2.4) : 0;
      box?.style.setProperty("--loud", loud.toFixed(2));
      return;
    }
    if (c.type === "portable") return;
    if (c.type === "button") return void (turned = desk.on(c));
    if (!el || !el.clientWidth) return;
    const w = el.clientWidth,
      h = el.clientHeight;
    if (c.type === "monitor") return watch(w, h);
    const pen = surface(el, w, h, Math.min(2.5, devicePixelRatio)),
      ink = real();
    if (c.type === "glide") {
      left = music.home ? 1 - music.glideAt : music.glideAt;
      return slide(pen, w, h, music.glideAt, ink, mine !== undefined);
    }
    const u = desk.thumb(c),
      on = desk.holds(c.id),
      marked: Mark[] = list.map((m) => ({ ...m, at: desk.where(m.d) }));
    if (c.type === "xy") {
      // Not written out, but told to whoever cannot see the pad.
      const at = `${Math.round(u.x * 100)}% across, ${Math.round(u.y * 100)}% up`;
      if (at !== reading) reading = at;
    }
    if (c.type === "xy") return field(pen, w, h, u, ink, marked, trail, now, on, c.home, garden());
    (c.type === "knob" ? knob : fader)(pen, w, h, u.y, ink, marked, on);
    const wait = desk.waiting[c.id];
    if (wait !== undefined) {
      pen.fillStyle = "#ffbf78";
      if (c.type === "fader") pen.fillRect(0, h - 13 - wait * (h - 26), 10, 2);
    }
    const t = c.dests.length === 1 ? desk.targets.get(c.dests[0].to) : undefined,
      v = marked[0]?.at,
      text = wait !== undefined ? "turn it to " + Math.round(u.y * 100) + "%" : t && v !== undefined ? t.show(v) : Math.round(u.y * 100) + "%";
    if (text !== reading) reading = text;
  }
  function watch(w: number, h: number) {
    const pen = surface(el!, w, h, Math.min(2, devicePixelRatio)),
      ink = real();
    if (c.show === "scope") return void wave(el!, ink, c.of || undefined);
    if (c.show === "meter") return meter(pen, w, h, wave(null, "", c.of || undefined), ink);
    const put = (from: CanvasImageSource, x: number, y: number, a: number, b: number) => {
      const k = Math.max(w / a, h / b);
      pen.drawImage(from, x + (a - w / k) / 2, y + (b - h / k) / 2, w / k, h / k, 0, 0, w, h);
    };
    if (c.show === "module") {
      const f = c.of && (pictureOf(c.of) as any);
      if (f) put(f.from, f.x, f.y, f.w, f.h);
      return;
    }
    const from = shownOn();
    if (from?.width && from !== el) put(from, 0, 0, from.width, from.height);
  }
  onMount(() => {
    const own = (now: number) => paint(now);
    paints.add(own);
    return () => {
      paints.delete(own);
      for (const id of fingers.keys()) desk.lift(finger(id));
      if (mine !== undefined) up({ pointerId: mine });
    };
  });
  // The recordings are there before the first finger is.
  $effect(() => {
    if (!c.play?.node || !instrument || c.type === "portable") return;
    const i = c.type === "keys" ? keys.map((k) => k.note) : Array.from({ length: cols * rows }, (_, k) => desk.notesOf(c, k)).flat();
    return hands.warm(c.play.node, instrument.type === "drums" ? [48] : i, instrument.type !== "drums" ? [0] : c.type === "keys" ? [0, 1, 2, 3, 4] : [...new Set(Array.from({ length: cols * rows }, (_, k) => (c.play!.row + k) % 5))]);
  });
  /** The scenes this one can launch, in the order of the project. */
  const scenes = $derived(p.scenes.filter((s) => !c.scenes?.length || c.scenes.includes(s.name)));
</script>

<div class={["control", "is-" + c.type, { broken, quiet, bare: c.type === "text" }]} bind:this={box} style:--hue={hue} data-control={c.type} data-label={label}>
  {#if c.type === "portable"}
    {#if carried && p.patch}
      <Machine p={p.patch} g={carried} {hands} {dials} {quiet}
        can={(d) => { const to = `node/${d.node}/${d.key}`; return c.dests.some((k) => k.to === to) && desk.targets.has(to); }}
        turn={(d, u) => desk.targets.get(`node/${d.node}/${d.key}`)?.set(u)}
        at={(d) => { const t = desk.targets.get(`node/${d.node}/${d.key}`); return (t && actual(t)) ?? turnedTo(d); }}
        says={(d, u) => desk.targets.get(`node/${d.node}/${d.key}`)?.show(u) ?? says(d, valueOf(d, u))}
        time={() => (clock.status === "Stopped" ? -1 : music.localCycle(cycleNow()))}
        loud={() => (channel ? wave(null, "", channel) : 0)} />
    {:else}<p class="none">Choose a portable from the patch.</p>{/if}
  {:else if c.type === "text"}
    <p>{c.label || "Text"}</p>
  {:else if c.type === "pads"}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="touch grid" style:grid-template-columns={`repeat(${cols}, 1fr)`} onpointerdown={(e) => catching(e) && hit(e, at(e))} onpointerup={lift} onpointercancel={lift} onlostpointercapture={lift} oncontextmenu={(e) => e.preventDefault()}>
      {#each Array(rows) as _, r}
        {#each Array(cols) as _, k}
          {const i = $derived((rows - 1 - r) * cols + k)}
          <button class={["padkey", { lit: held.some((id) => fingers.get(+id.split(":")[1].split("/")[0]) === i || id.startsWith(finger("k" + i) + "/")) }]} aria-label={label + (cols * rows > 1 ? " " + (i + 1) : "")} tabindex={quiet ? -1 : 0} onkeydown={(e) => typed(e, i, true)} onkeyup={(e) => typed(e, i, false)} onblur={() => desk.lift(finger("k" + i))}>
            {#if cols * rows === 1}<b>{label}</b>{/if}
          </button>
        {/each}
      {/each}
    </div>
    {#if cols * rows > 1}<span class="label">{label}</span>{/if}
  {:else if c.type === "keys"}
    <div class="keyhead">
      <span class="label">{label}</span>
      <button aria-label="An octave down" disabled={quiet || shift < -2} onclick={() => (hands.panic(), shift--)}>−</button>
      <small>{shift > 0 ? "+" + shift : shift}</small>
      <button aria-label="An octave up" disabled={quiet || shift > 2} onclick={() => (hands.panic(), shift++)}>+</button>
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="touch board" role="group" aria-label={label + " keyboard"} onpointerdown={(e) => catching(e) && hit(e, at(e))} onpointermove={(e) => fingers.has(e.pointerId) && hit(e, at(e))} onpointerup={lift} onpointercancel={lift} onlostpointercapture={lift}>
      {#each keys as k (k.note)}
        <span class={["key", { dark: k.dark, inside: !!p.patch && inScale(p.patch, k.note), lit: held.some((id) => fingers.get(+id.split(":")[1].split("/")[0]) === k.note) }]} style:left={((k.dark ? k.x - 0.3 : k.x) / wide) * 100 + "%"} style:width={((k.dark ? 0.6 : 1) / wide) * 100 + "%"}></span>
      {/each}
    </div>
  {:else if c.type === "button"}
    <button class={["touch big", { on: turned }]} aria-pressed={turned} disabled={quiet} onpointerdown={(e) => catching(e) && (fingers.set(e.pointerId, 0), desk.press(c, true))} onpointerup={(e) => fingers.delete(e.pointerId) && desk.press(c, false)} onpointercancel={(e) => fingers.delete(e.pointerId) && desk.press(c, false)} onlostpointercapture={(e) => fingers.delete(e.pointerId) && desk.press(c, false)}
      onkeydown={(e) => [" ", "Enter"].includes(e.key) && !e.repeat && (e.preventDefault(), e.stopPropagation(), desk.press(c, true))} onkeyup={(e) => [" ", "Enter"].includes(e.key) && desk.press(c, false)}>
      <b>{label || "Button"}</b><small>{c.stays ? (turned ? "on" : "off") : "hold"}</small>
    </button>
  {:else if c.type === "scenes"}
    <div class="launch">
      {#each scenes as s (s.name)}
        {const waits = $derived(music.queued.startsWith(s.name + " · "))}
        <button class={{ on: music.activeScene === s.name, waits }} aria-pressed={music.activeScene === s.name} disabled={quiet || (!!music.queued && !waits) || music.busy} onclick={() => music.launch(s)}>
          <b>{s.name}</b><small>{waits ? "next bar" : music.activeScene === s.name ? "now" : ""}</small>
        </button>
      {:else}<p class="none">Keep a scene on LIVE, and it can be launched here.</p>{/each}
    </div>
  {:else if c.type === "glide"}
    <canvas class="touch" bind:this={el} role="slider" tabindex={quiet ? -1 : 0} aria-label={label || "Glide"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(music.glideAt * 100)} aria-disabled={!music.away} onpointerdown={down} onpointermove={drag} onpointerup={up} onpointercancel={up} onlostpointercapture={up} onkeydown={nudge}></canvas>
    <div class="ends">
      {#if music.away}
        <b style:opacity={1 - music.glideAt * 0.6}>{music.home ? music.away.name : music.activeScene || "Now"}</b>
        <span class="label">{c.label || "Glide"}{left > 0.01 && left < 0.99 ? " · " + Math.round(left * 100) + "%" : ""}</span>
        <b style:opacity={0.4 + music.glideAt * 0.6}>{music.home ? music.activeScene || "Now" : music.away.name}</b>
      {:else}<span class="label">{p.scenes.length ? "Launch a scene first" : "Keep two scenes on LIVE to glide between"}</span>{/if}
    </div>
  {:else}
    <canvas class={{ touch: c.type !== "monitor" }} bind:this={el} role={c.type === "monitor" ? "img" : "slider"} tabindex={quiet || c.type === "monitor" ? -1 : 0} aria-label={label || c.type} aria-valuemin={c.type === "monitor" ? undefined : 0} aria-valuemax={c.type === "monitor" ? undefined : 100} aria-valuetext={reading || undefined} aria-valuenow={c.type === "monitor" ? undefined : 0} onpointerdown={c.type === "monitor" ? undefined : down} onpointermove={drag} onpointerup={up} onpointercancel={up} onlostpointercapture={up} onkeydown={c.type === "monitor" ? undefined : nudge}></canvas>
    {#if c.type !== "monitor" || c.label}<span class="label">{label}{#if c.type !== "xy" && c.type !== "monitor"}<small>{reading}</small>{/if}</span>{/if}
  {/if}
  {#if broken && !quiet}<em title={"It has lost " + (c.dests.filter((d) => !desk.targets.has(d.to)).map((d) => lostName(d.to)).join(" and ") || "what it belongs to")}>!</em>{/if}
</div>

<style>
  .control {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-width: 0;
    overflow: hidden;
    background: color-mix(in srgb, var(--panel) 82%, transparent);
    border: 1px solid color-mix(in srgb, var(--hue) 30%, var(--line));
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .is-xy,
  .is-monitor {
    background: color-mix(in srgb, var(--panel) 45%, transparent);
  }
  .is-portable {
    background: none;
    border-color: transparent;
  }
  .bare {
    background: none;
    border: 0;
    justify-content: center;
  }
  .bare p {
    font: 750 clamp(16px, 2.3vw, 34px) / 1.05 var(--display);
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  /* Only what is played on keeps the finger. Anywhere else it scrolls the page. */
  .touch {
    touch-action: none;
    cursor: pointer;
  }
  .quiet .touch {
    pointer-events: none;
  }
  canvas {
    position: static;
    flex: 1;
    width: 100%;
    height: 0;
    min-height: 0;
    outline-offset: -3px;
  }
  .label {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 8px 6px;
    font: 600 12px/1.2 var(--mono);
    color: var(--soft);
    white-space: nowrap;
    overflow: hidden;
  }
  .label small {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .is-xy .label {
    position: absolute;
    left: 4px;
    top: 4px;
    pointer-events: none;
    font: 750 clamp(16px, 1.7vw, 24px) / 1 var(--display);
    color: var(--ink);
  }
  .is-monitor .label {
    position: absolute;
    left: 2px;
    bottom: 0;
    pointer-events: none;
  }
  em {
    position: absolute;
    right: 6px;
    top: 4px;
    font: 700 13px var(--mono);
    color: var(--warn);
  }
  .broken {
    border: 1px dashed var(--warn);
  }
  .grid {
    flex: 1;
    display: grid;
    gap: 5px;
    padding: 5px;
    min-height: 0;
  }
  .padkey {
    width: 100%;
    border: 0;
    min-width: 0;
    height: 100%;
    padding: 6px;
    white-space: normal;
    align-items: end;
    justify-content: start;
    color: var(--ink);
    /* It shines as much as it sounds, whoever plays it. */
    background:
      radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--hue) calc(22% + 60% * var(--loud, 0)), transparent), transparent 72%),
      color-mix(in srgb, var(--hue) 13%, var(--panel));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hue) 55%, transparent);
    pointer-events: none;
  }
  .padkey b {
    font: 750 clamp(16px, 1.9vw, 28px) / 1 var(--display);
  }
  .padkey.lit {
    color: #050506;
    background: radial-gradient(circle at 50% 45%, white, color-mix(in srgb, var(--hue) 82%, white) 45%, var(--hue));
  }
  .keyhead {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .keyhead .label {
    flex: 1;
  }
  .keyhead button {
    min-width: 34px;
    padding: 4px;
    font: 600 16px var(--mono);
  }
  .board {
    position: relative;
    flex: 1;
    margin: 0 5px 5px;
    min-height: 0;
  }
  .key {
    position: absolute;
    top: 0;
    bottom: 0;
    background: #c9c6bf;
    box-shadow: inset -1px 0 0 var(--panel);
    pointer-events: none;
  }
  .key.inside {
    background: color-mix(in srgb, var(--hue) 20%, #f3f0e9);
  }
  .key.dark {
    z-index: 1;
    bottom: 38%;
    background: #17171b;
    box-shadow: inset 0 0 0 1px #000;
  }
  .key.dark.inside {
    background: color-mix(in srgb, var(--hue) 34%, #17171b);
  }
  .key.lit.lit {
    background: var(--hue);
  }
  .big {
    flex: 1;
    flex-direction: column;
    align-items: start;
    justify-content: end;
    padding: 10px;
    white-space: normal;
    text-align: left;
    color: var(--ink);
    background: color-mix(in srgb, var(--hue) 10%, var(--panel));
  }
  .big b,
  .launch b,
  .ends b {
    font: 750 clamp(15px, 1.5vw, 21px) / 1.05 var(--display);
  }
  .big.on,
  .big.on:hover {
    color: #050506;
    background: var(--hue);
  }
  .big.on small {
    color: #050506;
  }
  .launch {
    flex: 1;
    display: flex;
    gap: 5px;
    padding: 5px;
    min-height: 0;
  }
  .launch button {
    flex: 1;
    padding: 9px 11px;
    height: 100%;
    min-width: 0;
    flex-direction: column;
    align-items: start;
    justify-content: end;
    white-space: normal;
    text-align: left;
    color: var(--ink);
    background: color-mix(in srgb, var(--hue) 9%, var(--panel));
    touch-action: manipulation;
  }
  .launch small {
    min-height: 15px;
  }
  .launch button.on {
    color: #050506;
    background: var(--hue);
  }
  .launch .on small {
    color: #050506;
  }
  .launch button.waits {
    opacity: 1;
    box-shadow: inset 0 0 0 3px var(--hue);
    animation: wait 0.5s steps(2) infinite;
  }
  @keyframes wait {
    50% {
      background: color-mix(in srgb, var(--hue) 40%, var(--panel));
    }
  }
  .none {
    margin: auto;
    color: var(--sub);
    font-size: 12px;
  }
  .ends {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 9px;
  }
  .ends .label {
    color: var(--sub);
    font-weight: 500;
  }
  @media (prefers-reduced-motion: reduce) {
    .launch button.waits {
      animation: none;
    }
  }
</style>
