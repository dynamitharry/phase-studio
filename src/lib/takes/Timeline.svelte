<script lang="ts">
  // A take from left to right: the sound, the scenes, the notes, and every
  // movement as a line that can be bent.
  import { surface } from "../patch/canvas";
  import type { Recorded } from "./capture";
  import { barAt, beginOf, endOf, movedPoint, pointed, secondAt, valueAt, withoutPoint, type Lane, type Take } from "./log";
  import { FINE } from "./wav";

  let { take, sound, at, span = $bindable(), show, change, turning }: {
    take: Take;
    sound?: Recorded;
    /** Where the replay is, in bars. */
    at: () => number | undefined;
    /** The piece that is marked, in bars. */
    span?: [number, number];
    /** A value of a lane in words. */
    show: (to: string, v: number) => string;
    /** The take with something changed. `last` when the hand is gone. */
    change: (next: Take, last: boolean) => void;
    /** Whether a lane leads anywhere now. */
    turning: (to: string) => boolean;
  } = $props();
  const LABEL = 148;
  let wide = $state(900),
    zoom = $state(1),
    left = $state(0),
    scroller = $state<HTMLElement>()!,
    open = $state(""),
    point = $state(-1),
    now = $state<number>(),
    ink = $state({ accent: "#a88cff", ink: "#f3f0e9", line: "#2b2b30", sub: "#9c9a9f", font: "monospace" });
  const first = $derived(Math.floor(beginOf(take) + 1e-6)),
    last = $derived(Math.max(first + 1, endOf(take))),
    room = $derived(Math.max(120, wide - LABEL)),
    per = $derived((room * zoom) / (last - first)),
    xOf = $derived((b: number) => (b - first) * per - left),
    barOf = (x: number) => (x + left) / per + first;
  const lane = $derived(take.lanes.find((l) => l.to === open));
  // Only another take starts afresh. A change in this one leaves the open line and the zoom alone.
  const id = $derived(take.id);
  $effect(() => {
    void id;
    open = "";
    point = -1;
    zoom = 1;
  });
  $effect(() => {
    const css = getComputedStyle(scroller),
      v = (k: string, or: string) => css.getPropertyValue(k).trim() || or;
    ink = { accent: v("--accent", "#a88cff"), ink: css.color, line: v("--line", "#2b2b30"), sub: v("--sub", "#9c9a9f"), font: css.fontFamily };
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const next = at();
      if (next !== now) now = next;
    };
    loop();
    return () => cancelAnimationFrame(frame);
  });
  /** Closer or further away, with the middle where it was. */
  function closer(k: number) {
    const mid = barOf(room / 2);
    zoom = Math.max(1, Math.min(64, zoom * k));
    requestAnimationFrame(() => (scroller.scrollLeft = (mid - first) * per - room / 2));
  }
  const step = $derived([0.25, 0.5, 1, 2, 4, 8, 16, 32, 64, 128].find((n) => n * per > 46) ?? 256);
  const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  /** Close up several lines fall within a second, and then tenths tell them apart. */
  const fine = (s: number) => clock(s) + "." + Math.floor((s % 1) * 10);
  type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
  /** A canvas that is drawn again whenever something in it is another. */
  const drawn = (draw: Draw, tall: number) => (el: HTMLCanvasElement) => {
    draw(surface(el, room, tall, devicePixelRatio), room, tall);
  };
  function grid(c: CanvasRenderingContext2D, w: number, h: number) {
    c.fillStyle = ink.line;
    for (let b = Math.ceil(barOf(0) / step) * step; xOf(b) < w; b += step) c.fillRect(Math.round(xOf(b)), 0, 1, h);
  }
  const ruler: Draw = (c, w, h) => {
    grid(c, w, h);
    c.font = "11px " + ink.font;
    for (let b = Math.ceil(barOf(0) / step) * step; xOf(b) < w; b += step) {
      c.fillStyle = ink.ink;
      c.fillText(String(+(b + 1).toFixed(2)), xOf(b) + 5, 13);
      const s = secondAt(take, b);
      if (s < 0) continue;
      c.fillStyle = ink.sub;
      c.fillText(secondAt(take, b + step) - s < 1 ? fine(s) : clock(s), xOf(b) + 5, 27);
    }
  };
  const wave: Draw = (c, w, h) => {
    grid(c, w, h);
    if (span) {
      c.fillStyle = ink.accent;
      c.globalAlpha = 0.22;
      c.fillRect(xOf(span[0]), 0, xOf(span[1]) - xOf(span[0]), h);
      c.globalAlpha = 1;
    }
    if (!sound) return;
    // A quiet take is drawn larger, so that something can be seen in it.
    const tall = 1 / Math.max(0.05, Math.min(1, sound.master.tops.reduce((m, t) => Math.max(m, t || 0), 0))),
      { tops } = sound.master,
      rate = sound.rate / FINE;
    c.fillStyle = ink.ink;
    for (let x = 0; x < w; x++) {
      const a = Math.floor(secondAt(take, barOf(x)) * rate),
        b = Math.max(a + 1, Math.floor(secondAt(take, barOf(x + 1)) * rate));
      let top = 0;
      for (let i = Math.max(0, a); i < b && i < tops.length; i++) top = Math.max(top, (tops[i] || 0) * tall);
      if (a >= 0 && a < tops.length) c.fillRect(x, h / 2 - Math.max(0.5, Math.min(1, top) * (h / 2 - 3)), 1, Math.max(1, Math.min(1, top) * (h - 6)));
    }
  };
  const notes = (i: number): Draw => (c, w, h) => {
    grid(c, w, h);
    const mine = take.notes.filter((n) => n.track === i),
      drum = mine.every((n) => n.drum),
      rows = drum ? [...new Set(mine.map((n) => n.note))].sort((a, b) => a - b) : [],
      lo = drum ? 0 : Math.min(...mine.map((n) => n.note)) - 1,
      hi = drum ? rows.length - 1 : Math.max(...mine.map((n) => n.note)) + 1,
      tall = Math.max(2, Math.min(6, (h - 6) / (hi - lo + 1)));
    for (const n of mine) {
      const x = xOf(n.b);
      if (x > w || x + n.long * per < -2) continue;
      const v = drum ? rows.indexOf(n.note) : n.note;
      c.globalAlpha = 0.4 + 0.6 * n.force;
      c.fillStyle = n.by === "code" ? ink.sub : n.by === "hand" ? ink.accent : "#63d6b4";
      c.fillRect(x, h - 3 - tall - ((v - lo) / Math.max(1, hi - lo)) * (h - 6 - tall), Math.max(2, n.long * per - 1), tall);
    }
    c.globalAlpha = 1;
  };
  const marks = $derived(take.marks.filter((m) => m.kind !== "away"));
  const scenes: Draw = (c, w, h) => {
    grid(c, w, h);
    c.font = "12px " + ink.font;
    marks.forEach((m, i) => {
      const x = xOf(m.b),
        end = marks[i + 1] ? xOf(marks[i + 1].b) : w;
      if (x > w || end < 0) return;
      c.fillStyle = m.kind === "scene" ? ink.accent : ink.sub;
      c.fillRect(x, 0, 2, h);
      c.save();
      c.beginPath();
      c.rect(x, 0, Math.max(0, end - x - 6), h);
      c.clip();
      c.fillStyle = ink.ink;
      c.fillText((m.glide ? "glide to " : m.kind === "part" ? (m.loop ? "loop " : "jump to ") : "") + m.name, Math.max(x, 0) + 7, h / 2 + 4);
      c.restore();
    });
  };
  const EDGE = 8,
    yOf = (v: number, h: number) => h - EDGE - v * (h - 2 * EDGE);
  const line = (l: Lane, mine: boolean): Draw => (c, w, h) => {
    grid(c, w, h);
    if (!l.points.length) return;
    c.strokeStyle = mine ? ink.accent : ink.sub;
    c.lineWidth = mine ? 2 : 1.4;
    c.beginPath();
    c.moveTo(xOf(l.points[0][0]), yOf(l.points[0][1], h));
    l.points.forEach(([b, v], i) => {
      if (l.step && i) c.lineTo(xOf(b), yOf(l.points[i - 1][1], h));
      c.lineTo(xOf(b), yOf(v, h));
    });
    c.lineTo(Math.max(w, xOf(last)), yOf(l.points.at(-1)![1], h));
    c.stroke();
    if (!mine) return;
    l.points.forEach(([b, v], i) => {
      const x = xOf(b);
      if (x < -9 || x > w + 9) return;
      c.fillStyle = i === point ? ink.accent : "#0a0a0c";
      c.strokeStyle = i === point ? ink.ink : ink.accent;
      c.lineWidth = 1.5;
      const r = i === point ? 6 : 4;
      c.fillRect(x - r, yOf(v, h) - r, r * 2, r * 2);
      c.strokeRect(x - r, yOf(v, h) - r, r * 2, r * 2);
    });
  };

  // --- hands ------------------------------------------------------------------
  const place = (e: PointerEvent, el: Element) => {
    const box = el.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top, h: box.height };
  };
  function put(l: Lane, done: boolean) {
    change({ ...take, lanes: take.lanes.map((k) => (k.to === l.to ? l : k)) }, done);
  }
  function drag(e: PointerEvent, move: (m: PointerEvent) => void, done: (m: PointerEvent) => void) {
    const el = e.currentTarget as HTMLElement,
      mine = (m: PointerEvent) => m.pointerId === e.pointerId;
    el.setPointerCapture(e.pointerId);
    const go = (m: PointerEvent) => mine(m) && move(m),
      end = (m: PointerEvent) => {
        if (!mine(m)) return;
        el.removeEventListener("pointermove", go);
        el.removeEventListener("pointerup", end);
        el.removeEventListener("pointercancel", end);
        done(m);
      };
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }
  function bend(e: PointerEvent, l: Lane) {
    if (e.button || !e.isPrimary) return;
    const el = e.currentTarget as HTMLElement;
    // The first touch opens the line, so that a finger that only scrolls changes nothing.
    if (open !== l.to) return void ((open = l.to), (point = -1));
    const { x, y, h } = place(e, el),
      near = e.pointerType === "mouse" ? 11 : 22,
      value = (py: number) => (h - EDGE - py) / (h - 2 * EDGE);
    let i = -1,
      best = near;
    l.points.forEach(([b, v], k) => {
      const d = Math.hypot(xOf(b) - x, yOf(v, h) - y);
      if (d < best) ((best = d), (i = k));
    });
    let mine = l;
    if (i < 0) {
      const made = pointed(l, Math.max(first, Math.min(last, barOf(x))), l.step ? +(value(y) > 0.5) : value(y));
      mine = made.lane;
      i = made.at;
      put(mine, false);
    }
    point = i;
    const off = { x: xOf(mine.points[i][0]) - x, y: yOf(mine.points[i][1], h) - y };
    let moved = mine !== l;
    drag(
      e,
      (m) => {
        const q = place(m, el);
        if (!moved && Math.hypot(q.x - x, q.y - y) < 3) return;
        moved = true;
        mine = movedPoint(mine, i, Math.max(first, barOf(q.x + off.x)), value(q.y + off.y), last);
        put(mine, false);
      },
      () => moved && put(mine, true),
    );
  }
  function keys(e: KeyboardEvent, l: Lane) {
    const p = l.points[point],
      by = (e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1);
    if (e.key === "Enter" && open !== l.to) ((open = l.to), (point = 0));
    else if (open !== l.to) return;
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.altKey && p) put(movedPoint(l, point, p[0] + by / 16, p[1], last), true);
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") point = Math.max(0, Math.min(l.points.length - 1, point + Math.sign(by)));
    else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && p) put(movedPoint(l, point, p[0], l.step ? +(by > 0) : p[1] + by / 100, last), true);
    else if ((e.key === "Delete" || e.key === "Backspace") && p) remove(l);
    else if (e.key === "Enter") add(l);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  function remove(l: Lane) {
    if (l.points.length < 2) return put({ ...l, points: [] }, true), leave(l);
    put(withoutPoint(l, point), true);
    point = Math.min(point, l.points.length - 2);
  }
  /** A new point halfway to the next one. */
  function add(l: Lane) {
    const a = l.points[Math.max(0, point)]?.[0] ?? first,
      b = l.points[Math.max(0, point) + 1]?.[0] ?? last,
      made = pointed(l, (a + b) / 2, valueAt(l, (a + b) / 2));
    point = made.at;
    put(made.lane, true);
  }
  function leave(l: Lane) {
    open = "";
    change({ ...take, lanes: take.lanes.filter((k) => k.to !== l.to) }, true);
  }
  function mark(e: PointerEvent) {
    if (e.button || !e.isPrimary) return;
    const el = e.currentTarget as HTMLElement,
      snap = (b: number) => Math.max(beginOf(take), Math.min(last, e.shiftKey ? b : Math.round(b * 4) / 4)),
      from = place(e, el).x;
    drag(
      e,
      (m) => {
        const x = place(m, el).x;
        if (Math.abs(x - from) < 4) return;
        const a = snap(barOf(Math.min(x, from))),
          b = snap(barOf(Math.max(x, from)));
        if (b > a) span = [a, b];
      },
      (m) => m.type === "pointerup" && Math.abs(place(m, el).x - from) < 4 && (span = undefined),
    );
  }
</script>

{#snippet row(name: string, more: string, tall: number, draw: Draw, attrs: Record<string, unknown> = {})}
  <div class="row" style:height={tall + "px"}>
    <div class="name"><b title={name}>{name}</b><span>{more}</span></div>
    <canvas {...attrs} style:width={room + "px"} style:height={tall + "px"} {@attach drawn(draw, tall)}></canvas>
  </div>
{/snippet}

<div class="tools">
  <span class="count">{take.notes.length} notes, {take.lanes.length} {take.lanes.length === 1 ? "movement" : "movements"}</span>
  <button class="bordered" aria-label="Further away" title="Further away" disabled={zoom <= 1} onclick={() => closer(0.5)}>−</button>
  <button class="bordered" aria-label="Closer" title="Closer" onclick={() => closer(2)}>+</button>
</div>
<div class="time" bind:this={scroller} bind:clientWidth={wide} onscroll={() => (left = scroller.scrollLeft)}>
  <div class="inner" style:width={LABEL + room * zoom + "px"}>
    {@render row("Bars", "minutes below", 34, ruler)}
    {@render row("Sound", sound ? "drag to mark" : "not here any more", 64, wave, { class: "sound", onpointerdown: mark, "aria-label": span ? `The sound, with bar ${+(span[0] + 1).toFixed(2)} to ${+(span[1] + 1).toFixed(2)} marked` : "The sound of the take" })}
    {#if marks.length}{@render row("Scenes", marks.length + " changes", 30, scenes, { "aria-label": marks.map((m) => `${m.name} at bar ${+(m.b + 1).toFixed(2)}`).join(", ") })}{/if}
    {#each take.tracks as name, i}
      {const many = $derived(take.notes.filter((n) => n.track === i).length)}
      {#if many}{@render row(name, many + (many === 1 ? " note" : " notes"), 44, notes(i), { "aria-label": `${many} notes on ${name}` })}{/if}
    {/each}
    {#each take.lanes as l (l.to)}
      {const mine = $derived(open === l.to)}
      <div class={["row", "lane", { mine }]} style:height={(mine ? 112 : 40) + "px"} data-lane={l.to}>
        <button class="name" aria-expanded={mine} onclick={() => ((open = mine ? "" : l.to), (point = mine ? -1 : 0))}><b title={l.name}>{l.name}</b><span class={{ lost: !turning(l.to) }}>{turning(l.to) ? l.of : "leads nowhere now"}</span></button>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class={["line", { bent: mine }]}
          tabindex="0"
          role="application"
          aria-label={`${l.name} of ${l.of}, ${l.points.length} points. Enter opens it. Left and right choose a point, up and down turn it, Alt with left and right moves it, Enter adds one, Delete takes it away.`}
          style:width={room + "px"}
          style:height={(mine ? 112 : 40) + "px"}
          onpointerdown={(e) => bend(e, l)}
          onkeydown={(e) => keys(e, l)}
        ><canvas style:width={room + "px"} style:height={(mine ? 112 : 40) + "px"} {@attach drawn(line(l, mine), mine ? 112 : 40)}></canvas></div>
      </div>
    {/each}
    {#if now !== undefined && xOf(now) >= 0 && xOf(now) <= room}<div class="now" style:left={LABEL + left + xOf(now) + "px"}></div>{/if}
  </div>
</div>
{#if lane}
  {const p = $derived(lane.points[point])}
  <div class="edit" role="group" aria-label={"Edit " + lane.name}>
    <strong>{lane.name}</strong>
    {#if p}
      <label>Bar <input type="number" step="0.0625" min={first + 1} max={last + 1} value={+(p[0] + 1).toFixed(3)} onchange={(e) => put(movedPoint(lane, point, Math.max(first, +e.currentTarget.value - 1), p[1], last), true)} /></label>
      <label>Value <input type="range" min="0" max="1" step={lane.step ? 1 : 0.005} value={p[1]} style:--v={p[1] * 100 + "%"} aria-valuetext={show(lane.to, p[1])} oninput={(e) => put(movedPoint(lane, point, p[0], +e.currentTarget.value, last), false)} onchange={(e) => put(movedPoint(lane, point, p[0], +e.currentTarget.value, last), true)} /><output>{show(lane.to, p[1])}</output></label>
      <button class="bordered" onclick={() => remove(lane)}>Delete point</button>
    {:else}<span>Tap the line to add a point, or a point to move it.</span>{/if}
    <button class="bordered" onclick={() => add(lane)}>Add point</button>
    <span class="grow"></span>
    <button onclick={() => leave(lane)}>Remove this movement</button>
  </div>
{/if}

<style>
  .tools {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-bottom: 1px solid var(--line);
  }
  .count {
    flex: 1;
    color: var(--sub);
    font-size: 12px;
  }
  .tools button {
    min-width: 36px;
  }
  .time {
    flex: 1;
    min-height: 0;
    padding: 0;
    overflow: auto;
    font: 12px var(--ui);
    letter-spacing: 0;
    color: var(--ink);
  }
  .inner {
    position: relative;
    display: block;
  }
  .row {
    min-height: 0;
    padding: 0;
    display: flex;
    border-bottom: 1px solid var(--line);
  }
  .name {
    position: sticky;
    left: 0;
    z-index: 2;
    width: 148px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 1px;
    padding: 0 10px 0 12px;
    overflow: hidden;
    background: var(--panel);
    border-right: 1px solid var(--line);
    text-align: left;
  }
  .name b {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    font-size: 12px;
    color: var(--ink);
    white-space: nowrap;
  }
  .name span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 400;
    color: var(--sub);
  }
  .name .lost {
    color: var(--warn);
  }
  .row > canvas,
  .line {
    position: sticky;
    left: 148px;
    flex: none;
  }
  canvas {
    display: block;
  }
  .sound {
    cursor: text;
    touch-action: pan-y;
  }
  .line {
    cursor: pointer;
  }
  .line:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .line.bent {
    cursor: crosshair;
    touch-action: none;
  }
  .mine .name {
    border-left: 3px solid var(--accent);
    padding-left: 9px;
  }
  .now {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    z-index: 1;
    background: var(--accent);
    pointer-events: none;
  }
  .edit {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border-top: 1px solid var(--accent);
    background: var(--panel);
    font-size: 12px;
  }
  .edit label {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--sub);
  }
  .edit input[type="number"] {
    width: 84px;
    padding: 6px 8px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink);
    font: inherit;
  }
  .edit output {
    min-width: 64px;
    color: var(--ink);
  }
  .grow {
    flex: 1;
  }
  @media (pointer: coarse) {
    .tools button,
    .edit button {
      min-height: 38px;
    }
  }
</style>
