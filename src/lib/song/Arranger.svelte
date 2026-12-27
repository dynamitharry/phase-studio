<script lang="ts">
  // Arrange: when everything plays. The same component is the drawer in Patch and the
  // whole Timeline. One finger edits, two fingers move the view. A drag is only a sketch
  // until the finger is lifted, so what sounds is changed once, and undone in one step.
  import { onMount, tick, untrack } from "svelte";
  import { ChevronDown, ChevronRight, Copy, CopyPlus, Crosshair, Eye, Headphones, Infinity as Endless, ListPlus, Maximize, Minus, PackageOpen, Play, Plus, Redo2, Repeat, Repeat1, Scissors, Spline, SquareDashedMousePointer, Trash2, Undo2, X, Zap, Settings2, FoldHorizontal, ClipboardPaste, Circle, Square, ScanSearch } from "lucide-svelte";
  import { clock, cycleNow } from "$lib/playback.svelte";
  import { position } from "$lib/arrangement";
  import { repl } from "$lib/engine";
  import { colors } from "$lib/tracks";
  import { askName, askSure } from "$lib/question.svelte";
  import { channel, inputs, MIXER, placed, place, type Patch } from "$lib/patch/graph";
  import { examples } from "$lib/patch/examples";
  import {
    added, adopted, arranged, begins, changed, clip, clipOf, covers, doubled, dropped, empty, endOf, fadeAt, fromRests, independent, laid, laneOf, lengthOf, markOf, moved, moves, newId, patchOf, pointed, put, repeated, reordered,
    songOf, split, stretched, taken, tidyTime, toRests, trimmed, turnedTo, valueAt, whole, withLane, without,
    type Arrange, type Clip, type Curve, type Cue, type Ease, type End, type Mode, type Part,
  } from "./model";
  import { cueName, cuesFor, curvesOf, cycleName, heldIn, outOfReach, rangeName, rowsOf, sourceRows, tape, targetOf, targetsOf, whySilent, type Mark, type Row } from "./rows";
  import { desk, type Hold, type Trip } from "./hold.svelte";

  let { hold, trip, project, full = false, close }: { hold: Hold; trip: Trip; project: string; full?: boolean; close?: () => void } = $props();

  const graph = $derived(hold.graph);
  const song = $derived(graph.song);
  /** What is worked on: the song, one time that a patch plays, or the patch wherever it plays. */
  const scope = $derived(desk.scope === "song" && song ? "song" : song && clipOf(song, desk.scope) ? desk.scope : "patch");
  const occurrence = $derived(song && scope !== "song" && scope !== "patch" ? clipOf(song, scope) : undefined);
  const settled = $derived((scope === "song" ? song : (occurrence?.own ?? graph.arrange)) ?? empty());
  let sketch = $state.raw<Arrange>();
  const a = $derived(sketch ?? settled);
  const rows = $derived(scope === "song" ? sourceRows(graph, hold.tracks) : rowsOf(graph, hold.tracks, song?.open));
  const shownRows = $derived(rows.filter((r) => !r.depth || !desk.folded["group " + rows.find((g) => g.kind === "group" && g.inside.includes(r.of))?.of]));
  const inPatch = $derived(scope !== "song");

  // --- the view --------------------------------------------------------------
  let room = $state({ w: 1000, h: 300 });
  const HEAD = $derived(room.w < 700 ? 128 : 190),
    ROWS = 36,
    CURVES = 48;
  const seat = $derived(desk.seats[scope] ?? { left: 0, zoom: 0, top: 0, picked: [] });
  const wide = $derived(Math.max(60, room.w - HEAD));
  /** How far there is something. There is always room for more after it. */
  const ends = $derived(Math.max(scope === "song" ? 16 : graph.sections.reduce((n, s) => n + s.length, 0), lengthOf(a), ...a.cues.map((c) => c.at + 1), ...a.curves.flatMap((c) => c.points.map((p) => p.at))));
  const zoom = $derived(seat.zoom || Math.max(6, wide / Math.max(8, ends + 2)));
  const left = $derived(seat.left);
  function look(change: Partial<typeof seat>) {
    desk.seats[scope] = { ...seat, zoom, ...change };
  }
  const xOf = (t: number) => (t - left) * zoom;
  const limit = (z: number) => Math.max(0.5, Math.min(640, z));
  function zoomTo(z: number, x = wide / 2) {
    z = limit(z);
    look({ zoom: z, left: Math.max(0, left + x / zoom - x / z) });
  }
  const fitAll = () => look({ left: 0, zoom: limit(wide / Math.max(4, ends + 1)) });
  function fitPicked() {
    const list = chosen;
    if (!list.length) return fitAll();
    const from = Math.min(...list.map((c) => c.start)),
      to = Math.max(...list.map(endOf)),
      z = limit((wide * 0.8) / Math.max(0.25, to - from));
    look({ zoom: z, left: Math.max(0, from - (wide * 0.1) / z) });
  }
  const picked = $derived(seat.picked);
  const pick = (ids: string[]) => (look({ picked: ids }), (point = undefined), (cued = ""));
  const chosen = $derived(a.lanes.flatMap((l) => l.clips.filter((c) => picked.includes(c.id))));
  const one = $derived(chosen.length === 1 ? chosen[0] : undefined);
  const rowOf = (id: string) => a.lanes.find((l) => l.clips.some((c) => c.id === id))?.of ?? "";
  let point = $state.raw<{ curve: string; clip?: string; i: number }>(),
    cued = $state(""),
    section = $state(""),
    details = $state(false),
    stretching = $state(false),
    adding = $state(false),
    menu = $state(""),
    said = $state(""),
    telling = $state("");

  // --- changes ---------------------------------------------------------------
  /** The patch with another arrangement, wherever that belongs. */
  function having(next: Arrange, g: Patch = hold.graph): Patch {
    if (scope === "song") return { ...g, song: { ...g.song!, ...next } };
    if (occurrence) return { ...g, song: { ...g.song!, lanes: g.song!.lanes.map((l) => ({ ...l, clips: l.clips.map((c) => (c.id === occurrence.id ? { ...c, own: next } : c)) })) } };
    return { ...g, arrange: next };
  }
  function change(next: Arrange, says = "") {
    if (hold.detached || next === settled) return;
    hold.edit(having(next));
    if (says) tell(says);
  }
  let quiet: ReturnType<typeof setTimeout>;
  function tell(text: string) {
    telling = text;
    clearTimeout(quiet);
    quiet = setTimeout(() => (telling = ""), 5200);
  }
  const alter = (ids: string[], how: (c: Clip) => Clip, says = "") => change(changed(settled, ids, how), says);

  // --- where the music is ------------------------------------------------------
  /** From the time that is worked on to the time of the song, and back. */
  const outside = $derived.by(() => {
    if (scope === "song" || !song || song.off) return { out: (t: number) => t, clip: undefined as Clip | undefined };
    const c = occurrence ?? laneOf(song, song.open).clips.find((k) => k.id === playingIn) ?? laneOf(song, song.open).clips[0];
    return { out: (t: number) => (c ? c.start + (t - begins(c)) / c.rate : t), clip: c };
  });
  let playingIn = $state("");
  function here(): number {
    if (clock.status === "Stopped") return -1;
    if (scope === "song" || !song || song.off) {
      const t = position(cycleNow(), trip.move),
        long = whole(scope === "song" ? song : graph.arrange);
      return long === Infinity ? t : t % long;
    }
    const w = hold.where();
    return !w || (occurrence && w.clip !== occurrence.id) ? -1 : w.at;
  }
  function go(t: number, loop: { start: number; length: number; name: string } | null = null) {
    const { out, clip: c } = outside,
      to = out(t);
    desk.cursor = to;
    if (c && (to < c.start - 1e-6 || to >= endOf(c))) return tell("That is outside the part of the patch that plays in the song.");
    if (!trip.go(Math.max(0, to), loop ? { name: loop.name, start: out(loop.start), length: loop.length / (c?.rate ?? 1) } : null, loop ? "Loop " + loop.name : "Jump")) tell(trip.busy ? "One change is already waiting for the next cycle." : "It can be heard as soon as the music is ready.");
  }
  function playHere() {
    const t = marked?.at ?? one?.start ?? 0;
    go(t);
    if (clock.status !== "Playing") trip.play();
  }
  /** The place that was pressed in the ruler, and the range that was drawn there. */
  let marked = $state.raw<{ at: number; to?: number }>();
  const looped = $derived(trip.move.loop);
  function loopThis() {
    if (looped) return void (leaveAlone(), trip.release());
    const from = marked?.to !== undefined ? { start: marked.at, length: marked.to - marked.at } : section && a.parts.find((p) => p.id === section) ? a.parts.find((p) => p.id === section)! : chosen.length ? { start: Math.min(...chosen.map((c) => c.start)), length: Math.max(...chosen.map(endOf)) - Math.min(...chosen.map((c) => c.start)) } : undefined;
    if (!from) return tell("Drag along the ruler to choose what goes round, or choose a clip or a section.");
    go(from.start, { ...from, name: rangeName(from) });
  }
  /** Only this clip, round and round. Everything else is as it was when it is let go. */
  function hearAlone(c: Clip) {
    if (desk.alone) return leaveAlone(true);
    const row = rows.find((r) => r.of === rowOf(c.id))!;
    if (!row.labels.length) return tell("A picture makes no sound to hear alone.");
    const was = Object.fromEntries(hold.tracks.map((t) => [t.label, !!hold.mix["track:" + t.label]?.solo]));
    for (const t of hold.tracks) if (hold.mix["track:" + t.label]) hold.mix["track:" + t.label].solo = row.labels.includes(t.label);
    desk.alone = { id: c.id, solo: was, loop: trip.move.loop };
    go(c.start, { start: c.start, length: c.length, name: c.name || row.name });
    if (clock.status !== "Playing") trip.play();
  }
  function leaveAlone(release = false) {
    if (!desk.alone) return;
    for (const [label, solo] of Object.entries(desk.alone.solo)) if (hold.mix["track:" + label]) hold.mix["track:" + label].solo = solo;
    desk.alone = undefined;
    if (release) trip.release();
  }

  // --- snapping -------------------------------------------------------------------
  const grids = [{ v: -1, name: "section" }, { v: 4, name: "4 cycles" }, { v: 1, name: "cycle" }, { v: 0.25, name: "beat" }, { v: 1 / 16, name: "1/16" }, { v: 1 / 12, name: "1/12" }, { v: 0, name: "free" }];
  const edges = $derived([0, ...(a.parts.length ? a.parts.flatMap((p) => [p.start, p.start + p.length]) : graph.sections.reduce<number[]>((l, s) => [...l, (l.at(-1) ?? 0) + s.length], []))]);
  function snapped(t: number, fine = false): number {
    if (fine || !desk.snap) return tidyTime(Math.max(0, t));
    if (desk.snap < 0) return edges.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), edges[0]);
    return tidyTime(Math.max(0, Math.round(t / desk.snap) * desk.snap));
  }
  const step = $derived(desk.snap > 0 ? desk.snap : desk.snap < 0 ? 1 : 1 / 64);

  // --- fingers ----------------------------------------------------------------------
  // One finger owns one change. A second finger calls it off and moves the view instead,
  // and nothing is edited again before every finger has been lifted.
  const fingers = new Map<number, { x: number; y: number }>();
  let navigating = false,
    gesture: { id: number; move: (e: PointerEvent, dx: number, dy: number) => void; done: (moved: boolean) => void; x: number; y: number; went: boolean } | undefined,
    spread = 0;
  let body = $state<HTMLElement>()!,
    root = $state<HTMLElement>()!;
  function drop() {
    gesture = undefined;
    sketch = undefined;
    marquee = undefined;
    said = "";
  }
  function start(e: PointerEvent, move: NonNullable<typeof gesture>["move"], done: (moved: boolean) => void) {
    if (navigating || (e.pointerType === "mouse" && e.button) || gesture) return;
    e.preventDefault();
    e.stopPropagation();
    root.focus({ preventScroll: true });
    // Also what happens outside the rows belongs to the finger that began in them.
    try { body.setPointerCapture(e.pointerId); } catch {}
    gesture = { id: e.pointerId, move, done, x: e.clientX, y: e.clientY, went: false };
  }
  function down(e: PointerEvent) {
    if (e.pointerType !== "touch") return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) {
      navigating = true;
      drop();
      spread = apart();
    }
  }
  const apart = () => {
    const [p, q] = [...fingers.values()];
    return q ? Math.hypot(p.x - q.x, p.y - q.y) : 0;
  };
  function go_(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    if (was && navigating) {
      const middle = () => [...fingers.values()].reduce((s, f) => ({ x: s.x + f.x / fingers.size, y: s.y + f.y / fingers.size }), { x: 0, y: 0 });
      const before = middle();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // A finger that is left alone moves nothing.
      if (fingers.size < 2) return;
      const after = middle(),
        now = apart(),
        x = after.x - body.getBoundingClientRect().left - HEAD,
        z = limit(zoom * (spread > 20 && now > 20 ? now / spread : 1));
      look({ zoom: z, left: Math.max(0, left + (x - (after.x - before.x)) / zoom - x / z) });
      body.scrollTop -= after.y - before.y;
      spread = now;
      return;
    }
    if (was) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture;
    if (!g || g.id !== e.pointerId) return;
    if (!g.went && Math.hypot(e.clientX - g.x, e.clientY - g.y) < (e.pointerType === "touch" ? 6 : 3)) return;
    g.went = true;
    g.move(e, e.clientX - g.x, e.clientY - g.y);
  }
  function up(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (navigating) {
      if (!fingers.size) navigating = false;
      return;
    }
    const g = gesture;
    if (!g || g.id !== e.pointerId) return;
    gesture = undefined;
    if (e.type === "pointercancel") return drop();
    g.done(g.went);
    drop();
  }
  /** The window lost the fingers: turned round, covered or left. Nothing is kept of what was half done. */
  function lost() {
    fingers.clear();
    navigating = false;
    drop();
    if (desk.writing) endWriting();
  }
  const timeAt = (e: { clientX: number }) => left + (e.clientX - body.getBoundingClientRect().left - HEAD) / zoom;

  // --- clips -------------------------------------------------------------------------
  let marquee = $state.raw<{ x: number; y: number; w: number; h: number }>();
  function drawOn(e: PointerEvent, row: Row) {
    if (hold.detached) return;
    menu = "";
    const from = timeAt(e);
    if (desk.many || e.shiftKey) return sweepFrom(e);
    if (scope === "song") return start(e, () => {}, (went) => { if (!went) pick([]); });
    const base = settled;
    let made: Clip | undefined;
    start(
      e,
      (m) => {
        const to = timeAt(m),
          s = Math.min(snapped(from, m.altKey), snapped(to, m.altKey)),
          grain = desk.snap > 0 && !m.altKey ? desk.snap : 1 / 64,
          first = desk.snap > 0 && !m.altKey ? Math.floor(Math.min(from, to) / grain + 1e-6) * grain : s,
          last = desk.snap > 0 && !m.altKey ? Math.ceil(Math.max(from, to) / grain - 0.35) * grain : Math.max(snapped(from, m.altKey), snapped(to, m.altKey));
        made = clip(first, Math.max(grain, last - first), made ? { id: made.id } : {});
        sketch = put(base, row.of, [made]);
        const over = laneOf(base, row.of).mode === "clips" ? covers(laneOf(base, row.of).clips, [made]) : "";
        said = `${rangeName(made)} · ${+made.length.toFixed(3)} long${over ? " · " + over : ""}`;
      },
      (went) => {
        if (!went) {
          pick([]);
          desk.focus = row.of;
          mark(snapped(from));
          return;
        }
        if (!made) return;
        const first = laneOf(base, row.of).mode === "always";
        change(put(base, row.of, [made]), first ? `${row.name} plays in its clips now. Always brings it back everywhere.` : "");
        pick([made.id]);
      },
    );
  }
  function sweepFrom(e: PointerEvent) {
    const box = body.getBoundingClientRect(),
      x = e.clientX - box.left,
      y = e.clientY - box.top + body.scrollTop,
      was = e.shiftKey || desk.many ? picked : [];
    start(
      e,
      (_, dx, dy) => {
        const m = { x: Math.min(x, x + dx), y: Math.min(y, y + dy), w: Math.abs(dx), h: Math.abs(dy) };
        marquee = m;
        const t0 = left + (m.x - HEAD) / zoom,
          t1 = left + (m.x + m.w - HEAD) / zoom,
          hit = [...body.querySelectorAll<HTMLElement>("[data-clip]")].filter((el) => { const b = el.getBoundingClientRect(), top = b.top - box.top + body.scrollTop; return top < m.y + m.h && top + b.height > m.y; }).map((el) => el.dataset.clip!);
        look({ picked: [...new Set([...was, ...a.lanes.flatMap((l) => l.clips.filter((c) => hit.includes(c.id) && c.start < t1 && endOf(c) > t0).map((c) => c.id))])] });
      },
      (went) => { if (!went) pick([]); },
    );
  }
  function grab(e: PointerEvent, c: Clip, row: Row) {
    menu = "";
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      grip = Math.min(e.pointerType === "touch" ? 16 : 9, box.width / 3),
      edge = e.clientX - box.left < grip ? "left" : box.right - e.clientX < grip ? "right" : "",
      many = desk.many || e.shiftKey || e.metaKey || e.ctrlKey,
      base = settled;
    const ids = picked.includes(c.id) ? picked : [c.id],
      list = base.lanes.flatMap((l) => l.clips.filter((k) => ids.includes(k.id)).map((clip) => ({ of: l.of, clip })));
    let next: Arrange | undefined;
    start(
      e,
      (m, dx) => {
        if (hold.detached) return;
        if (!picked.includes(c.id)) look({ picked: [c.id] });
        const d = dx / zoom;
        let mine: Clip;
        if (edge) {
          const to = snapped((edge === "left" ? c.start : endOf(c)) + d, m.altKey),
            s = edge === "left" ? Math.min(to, endOf(c) - 1 / 64) : c.start,
            x = edge === "right" ? Math.max(to, c.start + 1 / 64) : endOf(c);
          mine = stretching ? { ...stretched(c, x - s), start: tidyTime(s) } : trimmed(c, s, x);
          next = moved(base, [{ of: row.of, clip: mine }]);
          const over = covers(laneOf(base, row.of).clips, [mine]);
          said = `${rangeName(mine)} · ${+mine.length.toFixed(3)} long${stretching ? ` · ${+mine.rate.toFixed(3)} times as fast` : ""}${over ? " · " + over : ""}`;
        } else {
          const by = Math.max(-Math.min(...list.map((k) => k.clip.start)), snapped(c.start + d, m.altKey) - c.start);
          const placed_ = list.map((k) => ({ of: k.of, clip: { ...k.clip, start: tidyTime(k.clip.start + by) } }));
          next = moved(base, placed_);
          mine = placed_.find((k) => k.clip.id === c.id)!.clip;
          const over = placed_.map((k) => covers(laneOf(base, k.of).clips.filter((o) => !ids.includes(o.id)), [k.clip])).find(Boolean) ?? "";
          said = `${rangeName(mine)} · ${+mine.length.toFixed(3)} long${over ? " · " + over : ""}`;
        }
        sketch = next;
      },
      (went) => {
        if (went) {
          if (next) change(next);
          return;
        }
        const now = performance.now(),
          again = pressed.id === c.id && now - pressed.at < 380;
        pressed = { id: c.id, at: now };
        if (again && scope === "song") return openClip(c);
        if (many) pick(picked.includes(c.id) ? picked.filter((k) => k !== c.id) : [...picked, c.id]);
        else pick([c.id]);
        desk.focus = row.of;
        marked = undefined;
        if (inPatch) hold.reveal(row.of);
      },
    );
  }
  let pressed = { id: "", at: 0 };
  function twice() {
    if (!chosen.length) return;
    const { next, ids } = repeated(settled, picked);
    change(next);
    pick(ids);
  }
  async function times() {
    const n = Math.round(Number(await askName("How many times more?", "3", { yes: "Repeat", wrong: (v) => (Number(v) >= 1 && Number(v) <= 64 ? undefined : "From 1 to 64") })));
    if (n >= 1 && n <= 64) change(repeated(settled, picked, n).next);
  }
  function cutHere() {
    const at = marked?.at ?? here(),
      hit = (chosen.length ? chosen : a.lanes.flatMap((l) => l.clips)).filter((c) => at > c.start + 1e-4 && at < endOf(c) - 1e-4);
    if (!hit.length) return tell("Press the ruler where the clip should be cut. The music goes on over the cut as before.");
    let next = settled;
    const ids: string[] = [];
    for (const c of hit) {
      const pair = split(c, at);
      ids.push(pair[1].id);
      next = { ...next, lanes: next.lanes.map((l) => (l.clips.some((k) => k.id === c.id) ? { ...l, clips: l.clips.flatMap((k) => (k.id === c.id ? pair : [k])) } : l)) };
    }
    change(next);
    pick(ids);
  }
  function copyThese() {
    if (!chosen.length) return;
    const from = Math.min(...chosen.map((c) => c.start));
    desk.copied = chosen.map((c) => ({ of: rowOf(c.id), clip: { ...c, start: c.start - from } }));
    tell(`${chosen.length === 1 ? "The clip is" : chosen.length + " clips are"} copied. Press the ruler where it should go, and paste.`);
  }
  function pasteThese() {
    const list = (desk.copied ?? []).filter((k) => rows.some((r) => r.of === k.of));
    if (!list.length) return tell(desk.copied ? "What was copied belongs to another patch." : "Nothing is copied yet.");
    const at = marked?.at ?? Math.max(0, snapped(here() < 0 ? left : here()));
    let next = settled;
    const fresh = list.map((k) => ({ of: k.of, clip: { ...k.clip, id: newId(), start: tidyTime(k.clip.start + at), ...(k.clip.curves ? { curves: k.clip.curves.map((c: Curve) => ({ ...c, id: newId() })) } : {}) } as Clip }));
    for (const of of new Set(fresh.map((k) => k.of))) next = put(next, of, fresh.filter((k) => k.of === of).map((k) => k.clip));
    change(next);
    pick(fresh.map((k) => k.clip.id));
  }
  function erase() {
    if (point) return erasePoint();
    if (cued) return void (change({ ...settled, cues: settled.cues.filter((c) => c.id !== cued) }), (cued = ""));
    if (!picked.length) return;
    change(without(settled, picked));
    pick([]);
  }
  function setMode(row: Row, mode: Mode) {
    const l = laneOf(settled, row.of);
    if (l.mode === mode) return;
    // The clips are kept, so that Always and back again changes nothing.
    change(withLane(settled, row.of, { mode }), mode === "clips" && !l.clips.length ? `${row.name} is silent until you draw a clip.` : "");
  }

  // --- the ruler and its sections --------------------------------------------------------
  function mark(at: number, to?: number) {
    marked = { at, to };
    desk.cursor = outside.out(at);
  }
  function rule(e: PointerEvent) {
    const from = timeAt(e);
    start(
      e,
      (m) => {
        const [s, x] = [snapped(from, m.altKey), snapped(timeAt(m), m.altKey)].sort((p, q) => p - q);
        if (x > s) (mark(s, x), (said = rangeName({ start: s, length: x - s })));
      },
      (went) => {
        if (went) return;
        mark(snapped(from, e.altKey));
        if (clock.status === "Playing") go(marked!.at);
      },
    );
  }
  async function addSection() {
    const last = a.parts.at(-1),
      from = marked?.to !== undefined ? { start: marked.at, length: marked.to - marked.at } : chosen.length ? { start: Math.min(...chosen.map((c) => c.start)), length: Math.max(...chosen.map(endOf)) - Math.min(...chosen.map((c) => c.start)) } : { start: last ? last.start + last.length : 0, length: last?.length ?? 8 };
    if (a.parts.some((p) => p.start < from.start + from.length - 1e-6 && p.start + p.length > from.start + 1e-6)) return tell("There is a section there already. Drag along the ruler where there is none.");
    const name = await askName("Name the section", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[a.parts.length] ?? "Section", { yes: "Add" });
    if (name) change({ ...settled, parts: [...settled.parts, { id: newId(), name: name.slice(0, 40), ...from }].sort((x, y) => x.start - y.start) });
  }
  const chosenPart = $derived(a.parts.find((p) => p.id === section));

  // --- curves -----------------------------------------------------------------------------
  /** Every curve that is drawn in one row of values, with where its time begins. */
  function linesOf(row: Row, k: { to: string; where: "song" | "clip" }): { curve: Curve; from: number; clip?: Clip }[] {
    if (k.where === "song") return a.curves.filter((c) => c.to === k.to).map((curve) => ({ curve, from: 0 }));
    return laneOf(a, row.of).clips.flatMap((c) => (c.curves ?? []).filter((x) => x.to === k.to).map((curve) => ({ curve, from: c.start, clip: c })));
  }
  const curved = (base: Arrange, id: string, how: (c: Curve) => Curve | undefined): Arrange => {
    const each = (list: Curve[]) => list.flatMap((c) => (c.id === id ? (how(c) ?? []) : [c]));
    return { ...base, curves: each(base.curves), lanes: base.lanes.map((l) => (l.clips.some((c) => c.curves?.some((k) => k.id === id)) ? { ...l, clips: l.clips.map((c) => (c.curves?.some((k) => k.id === id) ? { ...c, curves: each(c.curves) } : c)) } : l)) };
  };
  function addCurve(row: Row, to: string, withClip: boolean) {
    menu = "";
    const [node, key] = to.split("/"),
      now = node === "level" ? 1 : node === "pan" ? 0.5 : (hold.actual(node, key) ?? 0.5),
      id = newId();
    if (withClip && one) {
      const own = node === "level" || node === "pan" ? node : to;
      if (one.curves?.some((c) => c.to === own)) return tell("The clip has a curve for that already.");
      alter([one.id], (c) => ({ ...c, curves: [...(c.curves ?? []), { id, to: own, points: [{ at: 0, v: now }, { at: c.length, v: now }] }] }));
    } else {
      if (settled.curves.some((c) => c.to === to)) return tell("There is a curve for that already.");
      change({ ...settled, curves: [...settled.curves, { id, to, points: [{ at: 0, v: now }, { at: Math.max(4, Math.ceil(ends)), v: now }] }] });
    }
    desk.folded["curves " + row.of] = true;
  }
  function touchCurve(e: PointerEvent, line: { curve: Curve; from: number; clip?: Clip }, i: number) {
    const box = (e.currentTarget as Element).closest<HTMLElement>("[data-curve]")!.getBoundingClientRect(),
      base = settled,
      high = CURVES - 12;
    const valueOf = (m: PointerEvent) => Math.max(0, Math.min(1, 1 - (m.clientY - box.top - 6) / high)),
      placeOf = (m: PointerEvent) => Math.max(0, Math.min(line.clip?.length ?? 1e6, snapped(timeAt(m), m.altKey) - line.from));
    let next: Arrange | undefined;
    if (i < 0) {
      const at = placeOf(e);
      next = curved(base, line.curve.id, (c) => pointed(c, at, valueOf(e)));
      sketch = next;
      i = 0;
    }
    const old = line.curve.points[i],
      fresh = !!next;
    start(
      e,
      (m) => {
        const at = placeOf(m),
          v = valueOf(m);
        next = curved(base, line.curve.id, (c) => pointed(fresh ? c : { ...c, points: c.points.filter((p) => p !== c.points[i]) }, at, v, fresh ? undefined : old.ease));
        sketch = next;
        said = `cycle ${cycleName(at + line.from)} · ${wordFor(line.curve.to, v)}`;
      },
      () => {
        if (next) change(next);
        const all = (next ? [...(next.curves), ...next.lanes.flatMap((l) => l.clips.flatMap((c) => c.curves ?? []))] : []).find((c) => c.id === line.curve.id);
        point = { curve: line.curve.id, clip: line.clip?.id, i: all ? Math.max(0, all.points.findIndex((p) => !line.curve.points.some((q) => q.at === p.at && q.v === p.v))) : i };
        cued = "";
      },
    );
  }
  function wordFor(to: string, v: number): string {
    const t = targetOf(graph, to);
    if (!t?.param) return Math.round(v * 100) + "%";
    const x = placed(t.param, v);
    return t.param.show ? t.param.show(x) : String(+x.toPrecision(3));
  }
  const theCurve = $derived(point && [...a.curves, ...a.lanes.flatMap((l) => l.clips.flatMap((c) => c.curves ?? []))].find((c) => c.id === point!.curve));
  const setPoint = (how: Partial<{ at: number; v: number; ease: Ease }>) => {
    const i = point!.i;
    change(curved(settled, point!.curve, (c) => ({ ...c, points: c.points.map((p, k) => (k === i ? { ...p, ...how } : p)).sort((x, y) => x.at - y.at) })));
  };
  function erasePoint() {
    const { curve, i } = point!;
    change(curved(settled, curve, (c) => (c.points.length > 1 ? { ...c, points: c.points.filter((_, k) => k !== i) } : undefined)));
    point = undefined;
  }
  function pathOf(line: { curve: Curve; from: number; clip?: Clip }): string {
    const { points } = line.curve,
      y = (v: number) => 6 + (1 - v) * (CURVES - 12),
      x = (t: number) => xOf(t + line.from);
    if (!points.length) return "";
    let d = `M${line.clip ? x(0) : -10} ${y(points[0].v)}L${x(points[0].at)} ${y(points[0].v)}`;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        q = points[i];
      if (p.ease === "step") d += `H${x(q.at)}V${y(q.v)}`;
      else if (p.ease === "soft") { const m = (x(p.at) + x(q.at)) / 2; d += `C${m} ${y(p.v)} ${m} ${y(q.v)} ${x(q.at)} ${y(q.v)}`; }
      else d += `L${x(q.at)} ${y(q.v)}`;
    }
    return d + `H${line.clip ? x(line.clip.length) : wide + 10}`;
  }
  /** A hand writes the curve while the music plays. The old one is held back meanwhile, so the hand is heard. */
  let written = new Map<string, { at: number; v: number }[]>();
  function write(id: string) {
    if (desk.writing) return endWriting();
    if (clock.status !== "Playing") return tell("Press Play first. Then turn the value, and the curve is written as you go.");
    const curve = [...settled.curves, ...settled.lanes.flatMap((l) => l.clips.flatMap((c) => c.curves ?? []))].find((c) => c.id === id)!,
      home = settled.lanes.flatMap((l) => l.clips).find((c) => c.curves?.some((k) => k.id === id));
    desk.writing = id;
    written = new Map([[id, []]]);
    hold.begin();
    hold.show(having(curved(settled, id, (c) => ({ ...c, held: true }))));
    hold.hear((to, v) => {
      if (to !== curve.to && !(curve.to === "level" && to === "level/" + rowOf(home?.id ?? ""))) return;
      const at = here() - (home?.start ?? 0);
      if (at < 0 || (home && at > home.length)) return;
      written.get(id)!.push({ at, v });
    });
    tell(`Turn ${wordOf(curve.to)}, here, in the patch or on a panel. Press again when you are done.`);
  }
  const wordOf = (to: string) => targetOf(graph, to)?.label ?? to;
  function endWriting() {
    const id = desk.writing,
      list = written.get(id) ?? [];
    desk.writing = "";
    hold.hear(undefined);
    // After a loop only the last time round counts.
    const back = list.findLastIndex((p, i) => i > 0 && p.at < list[i - 1].at - 1e-3),
      last = thinned(list.slice(Math.max(0, back)));
    const from = last[0]?.at ?? 0,
      to = last.at(-1)?.at ?? 0;
    hold.show(having(curved(settled, id, (c) => {
      const { held: _, ...rest } = c;
      return last.length ? { ...rest, points: [...c.points.filter((p) => p.at < from || p.at > to), ...last].sort((x, y) => x.at - y.at) } : rest;
    })));
    hold.end();
    if (!last.length) tell("Nothing was turned, so the curve is as it was.");
  }
  /** Only the points that are needed to draw the same line. */
  function thinned(list: { at: number; v: number }[]) {
    const out: { at: number; v: number }[] = [];
    list.forEach((p, i) => {
      const a = out.at(-1),
        b = list[i + 1];
      if (a && b && p.at - a.at < 0.5 && Math.abs(p.v - (a.v + ((b.v - a.v) * (p.at - a.at)) / Math.max(1e-6, b.at - a.at))) < 0.012) return;
      if (a && p.at - a.at < 1 / 64) out.pop();
      out.push({ at: tidyTime(p.at), v: +p.v.toFixed(3) });
    });
    return out;
  }
  const held = $derived(heldIn(a));
  const giveBack = (to: string) => {
    const free = (c: Curve) => { if (c.to !== to) return c; const { held: _, ...rest } = c; return rest; };
    change({ ...settled, curves: settled.curves.map(free), lanes: settled.lanes.map((l) => ({ ...l, clips: l.clips.map((c) => (c.curves ? { ...c, curves: c.curves.map(free) } : c)) })) }, `The curve moves ${wordOf(to)} again.`);
  };

  // --- cues -------------------------------------------------------------------------------------
  const cueable = $derived(scope === "song" ? (song?.sources ?? []).flatMap((s) => { const p = patchOf(graph, s.id); return p ? cuesFor(p).filter((c) => c.make.kind === "strike").map((c) => ({ ...c, label: s.name + ": " + c.label })) : []; }) : cuesFor(graph));
  function addCue(i: number) {
    menu = "";
    const at = marked?.at ?? Math.max(0, snapped(here() < 0 ? 0 : here())),
      cue: Cue = { ...cueable[i].make, id: newId(), at: cueable[i].make.kind === "state" ? Math.round(at) : at };
    change({ ...settled, cues: [...settled.cues, cue].sort((x, y) => x.at - y.at) });
    cued = cue.id;
  }
  function dragCue(e: PointerEvent, c: Cue) {
    const base = settled;
    let next: Arrange | undefined;
    start(
      e,
      (m, dx) => {
        const at = c.kind === "state" ? Math.max(0, Math.round(c.at + dx / zoom)) : snapped(c.at + dx / zoom, m.altKey);
        next = { ...base, cues: base.cues.map((k) => (k.id === c.id ? { ...k, at } : k)) };
        sketch = next;
        said = "cycle " + cycleName(at);
      },
      () => {
        if (next) change(next);
        pick([]);
        cued = c.id;
      },
    );
  }
  const theCue = $derived(a.cues.find((c) => c.id === cued));

  // --- whole patches ----------------------------------------------------------------------------
  function toSong() {
    if (!song) {
      hold.edit(songOf(hold.graph, hold.name, hold.bpm));
      tell("The patch is one clip in a song now, and plays the whole of it. Bring in others, and place them.");
    }
    desk.scope = "song";
  }
  function bring(one: { name: string; bpm: number; patch: Patch; key?: string }) {
    menu = "";
    const had = song!,
      at = marked?.at ?? Math.ceil(lengthOf(had)),
      made = added(hold.graph, { name: one.name, bpm: one.bpm, patch: one.patch, ...(one.key ? { from: { key: one.key, mark: markOf(one.patch) } } : {}) }, at);
    if (!made) return tell("A song cannot lie inside another song. Open that one, and take the patches from it.");
    hold.edit(made.next);
    pick([made.clip]);
    marked = undefined;
    const lacks = hold.lacks(patchOf(made.next, made.source)!);
    if (lacks.length) tell(`${one.name} needs ${lacks.slice(0, 3).join(", ")}, which this browser does not have.`);
    else if (one.bpm !== hold.bpm) tell(`${one.name} was made at ${one.bpm} bpm. It follows the song, at ${hold.bpm}. Its rate can be set for each clip.`);
  }
  function openClip(c: Clip) {
    const source = rowOf(c.id);
    if (hold.graph.song!.open !== source) hold.show(turnedTo(hold.graph, source));
    desk.scope = c.id;
    marked = undefined;
  }
  const timesOf = $derived(song && inPatch ? laneOf(song, song.open).clips : []);
  const shares = $derived(timesOf.filter((c) => !c.own).length);
  const newer = $derived.by(() => {
    if (!song || scope !== "song") return {} as Record<string, { id: string; name: string; bpm: number; patch: Patch }>;
    const all = trip.library();
    return Object.fromEntries(song.sources.flatMap((s) => { const now = s.from && all.find((k) => k.id === s.from!.key); return now && !now.patch.song && markOf(now.patch) !== s.from!.mark ? [[s.id, now]] : []; }));
  });
  const lacking = $derived(song ? Object.fromEntries(song.sources.map((s) => [s.id, hold.lacks(patchOf(graph, s.id)!)]).filter(([, l]) => l.length)) as Record<string, string[]> : {});

  // --- what is drawn -----------------------------------------------------------------------------
  const notes = tape();
  const papers = new Map<string, HTMLCanvasElement>();
  const paper = (id: string) => (el: HTMLCanvasElement) => {
    papers.set(id, el);
    dirty = true;
    return () => void papers.delete(id);
  };
  let dirty = true,
    playhead = $state<HTMLElement>(),
    overview = $state<HTMLCanvasElement>(),
    nowAt = $state(-1),
    songAt = $state(-1);
  $effect(() => {
    void [a, zoom, left, room, shownRows, desk.folded, picked, hold.tracks];
    dirty = true;
  });
  function sized(el: HTMLCanvasElement, w: number, h: number) {
    const k = Math.min(2, devicePixelRatio || 1);
    if (el.width !== Math.round(w * k) || el.height !== Math.round(h * k)) (el.width = Math.round(w * k)), (el.height = Math.round(h * k));
    const c = el.getContext("2d")!;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, h);
    return c;
  }
  /** Every stretch of a row that sounds, in the time that is worked on. */
  function stretches(row: Row): [number, number][] {
    const l = laneOf(a, row.of);
    if (l.mode === "off") return [];
    if (l.mode === "always") return [[left, left + wide / zoom]];
    return l.clips.map((c) => [c.start, endOf(c)]);
  }
  function paint() {
    const now = performance.now(),
      cps = repl.scheduler.cps || 0.5,
      { out, clip: outer } = outside,
      rate = outer?.rate ?? 1;
    let waits = false;
    if (notes.from(trip.source())) dirty = true;
    if (!dirty) return;
    dirty = false;
    const t0 = Math.max(0, left),
      t1 = left + wide / zoom,
      top = body?.scrollTop ?? 0;
    // From far away only some cycles can be told apart, so only some are asked for.
    const s0 = Math.floor(out(t0)),
      s1 = Math.ceil(out(t1)),
      every = Math.max(1, Math.ceil((s1 - s0) / 260));
    for (const row of shownRows) {
      const el = papers.get(row.of);
      if (!el) continue;
      const y = el.offsetParent ? (el.parentElement as HTMLElement).offsetTop : 0;
      if (y > top + room.h || y + ROWS < top - 60) continue;
      const c = sized(el, wide, ROWS),
        spans = stretches(row);
      if (!row.labels.length) continue;
      const seen: (Mark & { l: string })[] = [];
      for (let k = s0; k < s1; k++) {
        if ((k - s0) % every) continue;
        if (k < 0 || (outer && (k + 1 <= outer.start || k >= endOf(outer)))) continue;
        if (!notes.has(k)) {
          if (performance.now() - now > 7) {
            waits = true;
            break;
          }
        }
        const all = notes.at(k, cps);
        for (const l of row.labels) for (const n of all.get(l) ?? []) seen.push({ ...n, l });
      }
      if (!seen.length) continue;
      const ps = seen.map((n) => n.p),
        low = Math.min(...ps),
        high = Math.max(...ps),
        rows_ = row.kind === "source" ? row.labels.length : 1;
      c.fillStyle = "#fff";
      for (const n of seen) {
        const at = outer ? begins(outer) + (n.s - outer.start) * rate : n.s,
          to = outer ? begins(outer) + (n.e - outer.start) * rate : n.e;
        if (!spans.some(([s, e]) => at >= s - 1e-6 && at < e - 1e-6)) continue;
        const x = xOf(at),
          w = Math.max(zoom < 14 ? 1 : 1.6, (to - at) * zoom - 1);
        const y_ = rows_ > 1 ? 13 + (row.labels.indexOf(n.l) / rows_) * (ROWS - 16) : high === low ? ROWS / 2 : 6 + ((high - n.p) / (high - low)) * (ROWS - 14);
        // Many tracks in one row are a texture behind the name, and not notes to read.
        c.globalAlpha = rows_ > 1 ? 0.2 + 0.35 * n.v : 0.35 + 0.6 * n.v;
        c.fillRect(x, y_, zoom < 5 ? Math.max(1, zoom * every * 0.6) : w, rows_ > 1 ? Math.max(1.4, (ROWS - 16) / rows_ - 1) : zoom > 40 ? 3 : 2);
      }
      c.globalAlpha = 1;
    }
    if (overview) {
      const w = overview.clientWidth,
        h = overview.clientHeight,
        c = sized(overview, w, h),
        long = Math.max(ends, left + wide / zoom),
        list = rows.filter((r) => !r.depth);
      list.forEach((r, i) => {
        c.fillStyle = r.color;
        for (const [s, e] of stretches({ ...r })) {
          const l = laneOf(a, r.of);
          c.globalAlpha = l.mode === "always" ? 0.3 : 0.8;
          c.fillRect((l.mode === "always" ? 0 : s / long) * w, 2 + (i / list.length) * (h - 4), l.mode === "always" ? w : Math.max(1, ((e - s) / long) * w - 0.5), Math.max(1, (h - 4) / list.length - 1));
        }
      });
      c.globalAlpha = 1;
      c.strokeStyle = "#fff";
      c.strokeRect((left / long) * w + 0.5, 0.5, Math.max(3, (wide / zoom / long) * w - 1), h - 1);
    }
    if (waits) dirty = true;
  }
  function overTo(e: PointerEvent) {
    const el = overview!,
      to = (m: PointerEvent) => {
        const b = el.getBoundingClientRect(),
          long = Math.max(ends, left + wide / zoom);
        look({ left: Math.max(0, ((m.clientX - b.left) / b.width) * long - wide / zoom / 2) });
      };
    desk.follow = false;
    to(e);
    start(e, to, () => {});
  }
  onMount(() => {
    if (desk.project !== project) Object.assign(desk, { project, scope: untrack(() => (hold.graph.song ? "song" : "patch")), seats: {}, folded: {}, focus: "", writing: "", alone: undefined, cursor: 0 });
    let frame = 0,
      last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!root?.offsetParent) return;
      const t = here();
      if (playhead) {
        const x = xOf(t);
        playhead.style.display = t < 0 || x < 0 || x > wide ? "none" : "";
        playhead.style.transform = `translateX(${HEAD + x}px)`;
      }
      if (desk.follow && t >= 0 && !gesture && !navigating && (t < left || t > left + (wide / zoom) * 0.92)) look({ left: Math.max(0, t - (wide / zoom) * 0.08) });
      if (now - last > 100) {
        last = now;
        nowAt = t;
        songAt = clock.status === "Stopped" || !song ? -1 : position(cycleNow(), trip.move);
        const w = song && inPatch ? hold.where()?.clip : "";
        if (w && w !== playingIn) playingIn = w;
        // Somebody went back to the beginning, or chose another range: nothing is alone any more.
        if (desk.alone && clock.status === "Stopped" && !trip.move.loop) leaveAlone();
      }
      paint();
    };
    frame = requestAnimationFrame(loop);
    const watch = new ResizeObserver(() => (room = { w: body.clientWidth, h: body.clientHeight }));
    watch.observe(body);
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) (e.preventDefault(), zoomTo(zoom * Math.exp(-e.deltaY * 0.01), e.clientX - body.getBoundingClientRect().left - HEAD));
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) (e.preventDefault(), (desk.follow = false), look({ left: Math.max(0, left + (e.deltaX || e.deltaY) / zoom) }));
    };
    body.addEventListener("wheel", wheel, { passive: false });
    const hide = () => document.hidden && lost();
    window.addEventListener("blur", lost);
    window.addEventListener("orientationchange", lost);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      body?.removeEventListener("wheel", wheel);
      window.removeEventListener("blur", lost);
      window.removeEventListener("orientationchange", lost);
      document.removeEventListener("visibilitychange", hide);
      clearTimeout(quiet);
      if (desk.writing) endWriting();
    };
  });
  // The row that was asked for from the patch comes into sight.
  $effect(() => {
    const of = desk.focus;
    if (!of) return;
    tick().then(() => body?.querySelector(`[data-row="${CSS.escape(of)}"]`)?.scrollIntoView({ block: "nearest" }));
  });

  // --- keys ------------------------------------------------------------------------------------------
  function keys(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (el.closest("input, select, textarea")) return void (e.key !== "Escape" && e.stopPropagation());
    const mod = e.metaKey || e.ctrlKey,
      key = e.key.toLowerCase();
    const act = (f: () => void) => (e.preventDefault(), e.stopPropagation(), f());
    if (mod && key === "z") act(e.shiftKey ? hold.redo : hold.undo);
    else if (mod && key === "c") act(copyThese);
    else if (mod && key === "v") act(pasteThese);
    else if (mod && key === "d") act(twice);
    else if (mod && key === "a") act(() => pick(a.lanes.filter((l) => l.mode === "clips").flatMap((l) => l.clips.map((c) => c.id))));
    else if (mod) return;
    else if (key === "delete" || key === "backspace") act(erase);
    else if (key === "s") act(cutHere);
    else if (key === "l") act(loopThis);
    else if (key === "f") act(chosen.length ? fitPicked : fitAll);
    else if (key === "+" || key === "=") act(() => zoomTo(zoom * 1.4));
    else if (key === "-") act(() => zoomTo(zoom / 1.4));
    else if (key === "p") act(playHere);
    else if (key === "enter" && scope === "song" && one) act(() => openClip(one!));
    else if (key === "enter" && el.dataset.clip) act(() => pick([el.dataset.clip!]));
    else if (key === "escape") act(() => (gesture ? drop() : menu ? (menu = "") : chosen.length || point || cued ? pick([]) : close?.()));
    else if (key.startsWith("arrow")) {
      const by = (key === "arrowright" ? 1 : key === "arrowleft" ? -1 : 0) * (e.shiftKey ? step / 4 : step);
      if (point && theCurve) {
        const p = theCurve.points[point.i];
        if (p) act(() => setPoint(by ? { at: tidyTime(Math.max(0, p.at + by)) } : { v: Math.max(0, Math.min(1, p.v + (key === "arrowup" ? 0.02 : -0.02))) }));
      } else if (cued && theCue && by) act(() => change({ ...settled, cues: settled.cues.map((c) => (c.id === cued ? { ...c, at: tidyTime(Math.max(0, c.at + by)) } : c)) }));
      else if (chosen.length && by) {
        // Alt moves the right edge. Without it the clips are moved.
        if (e.altKey) act(() => { let next = settled; for (const c of chosen) next = moved(next, [{ of: rowOf(c.id), clip: trimmed(c, c.start, Math.max(c.start + 1 / 64, endOf(c) + by)) }]); change(next); });
        else act(() => { const d = Math.max(by, -Math.min(...chosen.map((c) => c.start))); change(moved(settled, chosen.map((c) => ({ of: rowOf(c.id), clip: { ...c, start: tidyTime(c.start + d) } })))); });
      }
    } else if (e.key.length === 1 && key !== " ") e.stopPropagation();
  }

  // --- numbers ------------------------------------------------------------------------------------------
  const number = (e: Event) => { const v = Number((e.currentTarget as HTMLInputElement).value.replace(",", ".")); return Number.isFinite(v) ? v : undefined; };
  function setEdge(which: "start" | "end" | "length", e: Event) {
    const v = number(e),
      c = one!;
    if (v === undefined) return;
    const next = which === "start" ? { ...c, start: Math.max(0, v - 1) } : trimmed(c, c.start, Math.max(c.start + 1 / 256, which === "end" ? v - 1 : c.start + v));
    change(moved(settled, [{ of: rowOf(c.id), clip: next }]));
  }
  const setClip = (more: Partial<Clip>) => alter([...picked], (c) => {
    const next: any = { ...c, ...more };
    for (const k in next) if (next[k] === undefined) delete next[k];
    return next;
  });
  const differs = $derived(one && inPatch ? Object.entries(one.over ?? {}) : []);
  /** Values that a clip may have of its own, also those with named steps. */
  const overable = $derived.by(() => {
    if (!one) return [];
    const p = scope === "song" ? patchOf(graph, rowOf(one.id)) : graph,
      list = scope === "song" ? (p ? rowsOf(p, hold.tracks, rowOf(one.id)).filter((r) => r.kind !== "group").flatMap((r) => targetsOf(p, r)) : []) : targetsOf(graph, rows.find((r) => r.of === rowOf(one.id))!);
    return [...new Map(list.filter((t) => t.param).map((t) => [t.to, t])).values()];
  });
  const patchNow = $derived(one && scope === "song" ? patchOf(graph, rowOf(one.id))! : graph);
  function differ(to: string) {
    const [node, key] = to.split("/"),
      n = patchNow.nodes.find((k) => k.id === node);
    if (n) alter([one!.id], (c) => ({ ...c, over: { ...c.over, [to]: n.values[key] } }));
  }
  const same = (to: string) => alter([one!.id], (c) => { const { [to]: _, ...rest } = c.over ?? {}; return { ...c, over: Object.keys(rest).length ? rest : undefined }; });

  // --- rows ------------------------------------------------------------------------------------------------
  const strip = (row: Row) => (inPatch && row.kind === "sound" ? channel(graph, row.of) : undefined);
  function press(row: Row, key: "mute" | "solo") {
    const g = hold.graph;
    if (row.kind === "sound" || row.kind === "group") {
      const ids = row.kind === "sound" ? [row.of] : row.inside.filter((id) => inputs(g, MIXER).some((c) => c.from === id)),
        on = !ids.every((id) => channel(g, id)[key]);
      hold.edit({ ...g, channels: { ...g.channels, ...Object.fromEntries(ids.map((id) => [id, { ...channel(g, id), [key]: on }])) } });
    } else for (const l of row.labels) if (hold.mix["track:" + l]) hold.mix["track:" + l][key] = !lit(row, key);
  }
  const lit = (row: Row, key: "mute" | "solo") => {
    if (row.kind === "sound") return !!channel(graph, row.of)[key];
    if (row.kind === "group") { const ids = row.inside.filter((id) => inputs(graph, MIXER).some((c) => c.from === id)); return ids.length > 0 && ids.every((id) => channel(graph, id)[key]); }
    return row.labels.length > 0 && row.labels.every((l) => hold.mix["track:" + l]?.[key]);
  };
  const lineAt = $derived(1 / (zoom < 1.2 ? 1 / 64 : zoom < 5 ? 1 / 16 : zoom < 18 ? 1 / 4 : 1));
  const ticks = $derived(Array.from({ length: Math.min(200, Math.ceil(wide / zoom / lineAt) + 1) }, (_, i) => (Math.floor(left / lineAt) + i) * lineAt));
  const reason = $derived.by(() => {
    const row = rows.find((r) => r.of === desk.focus);
    if (!row) return "";
    const t = nowAt >= 0 ? nowAt : (marked?.at ?? 0),
      why = whySilent(graph, a.off ? undefined : a, row, t);
    return why.length ? `${row.name} at cycle ${Math.floor(t) + 1}: ${why.join(", ").toLowerCase()}` : "";
  });
  const off = $derived(scope === "song" ? !!song?.off : !!graph.arrange?.off);
  const resting = $derived(inPatch && !occurrence && graph.sections.length > 1 && inputs(graph, MIXER).some((c) => channel(graph, c.from).rests.length));
  const wasRests = $derived(inPatch && !occurrence && !!graph.arrange?.rests);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section onpointerdowncapture={(e) => { if ((e.target as Element).closest<HTMLElement>("[data-clip]")?.dataset.clip !== pressed.id) pressed.id = ""; }} class={["arranger", { full }]} aria-label="Arrange" bind:this={root} tabindex="-1" onkeydown={keys} style:--head={HEAD + "px"}>
  <div class="ar-bar">
    <nav aria-label="What is arranged">
      {#if song}
        <button class={{ on: scope === "song" }} aria-current={scope === "song" ? "true" : undefined} onclick={() => ((desk.scope = "song"), (marked = undefined))}>Song</button>
        {#if inPatch}
          <span>›</span><b>{rows.length ? song.sources.find((s) => s.id === song.open)?.name : ""}</b>
          <select aria-label="Which time is edited" value={scope} onchange={(e) => (desk.scope = e.currentTarget.value)}>
            {#each timesOf as c}<option value={c.id}>only {rangeName(c)}{c.own ? " · its own" : ""}</option>{/each}
            <option value="patch">every time ({shares} of {timesOf.length} follow)</option>
          </select>
          {#if occurrence}
            {#if occurrence.own}<button title="Play the shared arrangement here again" onclick={() => hold.edit({ ...hold.graph, song: { ...song, lanes: song.lanes.map((l) => ({ ...l, clips: l.clips.map((c) => { if (c.id !== occurrence.id) return c; const { own: _, ...rest } = c; return rest; }) })) } })}>Follow the shared one</button>{/if}
            <button title="This time gets a patch of its own, and the others keep theirs" onclick={() => { const next = independent(hold.graph, occurrence.id), last = next.song!.sources.at(-1)!; hold.edit(turnedTo(next, last.id)); desk.scope = "patch"; tell(`${last.name} is a patch of its own now.`); }}>Make independent</button>
          {/if}
          {#if songAt >= 0}<small class="roomy">song {Math.floor(songAt) + 1}</small>{/if}
        {/if}
      {:else}
        <b>{hold.name}</b>
        <button title="Place whole patches after and over each other" onclick={toSong}><ListPlus />Make a song</button>
      {/if}
      {#if song && scope === "song"}
        <div class="holder">
          <button aria-expanded={menu === "bring"} onclick={() => (menu = menu === "bring" ? "" : "bring")}><Plus />Patch</button>
          {#if menu === "bring"}
            <div class="menu" role="menu" aria-label="Bring a patch into the song">
              <small>From your library</small>
              {#each trip.library().filter((k) => k.id !== project) as k (k.id)}<button role="menuitem" disabled={!!k.patch.song} title={k.patch.song ? "A song cannot lie inside another" : ""} onclick={() => bring({ ...k, key: k.id })}>{k.name}<small>{k.bpm} bpm</small></button>{:else}<p>No other patches there yet.</p>{/each}
              <small>Examples</small>
              {#each examples.filter((e) => !e.make().song) as e (e.name)}<button role="menuitem" onclick={() => bring({ name: e.name, bpm: e.bpm, patch: e.make() })}>{e.name}<small>{e.bpm} bpm</small></button>{/each}
            </div>
          {/if}
        </div>
      {/if}
    </nav>
    <span class="grow"></span>
    {#if trip.queued}<small class="queued" role="status">{trip.queued}</small>{/if}
    <button title="Undo" aria-label="Undo arrangement" disabled={!hold.undoable} onclick={hold.undo}><Undo2 /></button>
    <button title="Redo" aria-label="Redo arrangement" disabled={!hold.redoable} onclick={hold.redo}><Redo2 /></button>
    <button title="Play from the mark (P)" onclick={playHere}><Play /><span class="roomy">From here</span></button>
    <button title="Go round what is chosen (L)" aria-pressed={!!looped} class={{ on: !!looped }} onclick={loopThis}><Repeat /><span class="roomy">Loop</span></button>
    <select aria-label="At the end" title="What happens at the end" value={a.end} onchange={(e) => change({ ...settled, end: e.currentTarget.value as End })}>
      <option value="on">goes on</option><option value="once">plays once</option><option value="repeat">begins again</option>
    </select>
    <label title="Edges stop at">snap<select aria-label="Snap" bind:value={desk.snap}>{#each grids as g}<option value={g.v}>{g.name}</option>{/each}</select></label>
    <button title="Choose many with one finger" aria-label="Select many" aria-pressed={desk.many} class={{ on: desk.many }} onclick={() => (desk.many = !desk.many)}><SquareDashedMousePointer /></button>
    <button title="Follow the music" aria-label="Follow" aria-pressed={desk.follow} class={{ on: desk.follow }} onclick={() => (desk.follow = !desk.follow)}><Crosshair /></button>
    <button title="See all of it (F)" aria-label="Fit song" onclick={fitAll}><Maximize /></button>
    <button title="See what is chosen" aria-label="Fit selection" disabled={!chosen.length} onclick={fitPicked}><ScanSearch /></button>
    <button title="Zoom out (-)" aria-label="Zoom out arrangement" onclick={() => zoomTo(zoom / 1.5)}><Minus /></button>
    <button title="Zoom in (+)" aria-label="Zoom in arrangement" onclick={() => zoomTo(zoom * 1.5)}><Plus /></button>
    <button aria-pressed={off} class={{ on: off }} title="Hear everything as it is without the arrangement. Nothing is lost" onclick={() => hold.edit(scope === "song" ? { ...hold.graph, song: { ...song!, off: !song!.off } } : { ...hold.graph, arrange: { ...(hold.graph.arrange ?? empty()), off: !off } })}><Eye /><span class="roomy">{off ? "Without arrangement" : "Arranged"}</span></button>
    {#if close}<button title="Close (Esc)" aria-label="Close Arrange" onclick={close}><X /></button>{/if}
  </div>
  <div class="ar-bar second" aria-live="polite">
    {#if said}<b class="said">{said}</b>
    {:else if theCurve && point && theCurve.points[point.i]}
      {const p = $derived(theCurve.points[point.i])}
      <b>{wordOf(theCurve.to)}</b>
      <label>cycle<input aria-label="Point at cycle" value={cycleName(p.at + (point.clip ? (clipOf(a, point.clip)?.start ?? 0) : 0))} onchange={(e) => { const v = number(e); if (v !== undefined) setPoint({ at: Math.max(0, v - 1 - (point!.clip ? (clipOf(a, point!.clip)?.start ?? 0) : 0)) }); }} /></label>
      <label>value<input aria-label="Point value in percent" value={+(p.v * 100).toFixed(1)} onchange={(e) => { const v = number(e); if (v !== undefined) setPoint({ v: Math.max(0, Math.min(1, v / 100)) }); }} />% · {wordFor(theCurve.to, p.v)}</label>
      <select aria-label="How it goes on from here" value={p.ease ?? "line"} onchange={(e) => setPoint({ ease: e.currentTarget.value as Ease })}><option value="line">straight</option><option value="soft">soft</option><option value="step">step</option></select>
      <button onclick={erasePoint}><Trash2 />Point</button>
    {:else if theCue}
      <b>{cueName(graph, theCue)}</b>
      <label>cycle<input aria-label="Cue at cycle" value={cycleName(theCue.at)} onchange={(e) => { const v = number(e); if (v !== undefined) change({ ...settled, cues: settled.cues.map((c) => (c.id === cued ? { ...c, at: tidyTime(Math.max(0, v - 1)) } : c)) }); }} /></label>
      {#if theCue.kind === "strike"}<label>force<input aria-label="Force of the cue in percent" value={Math.round((theCue.force ?? 1) * 100)} onchange={(e) => { const v = number(e); if (v !== undefined) change({ ...settled, cues: settled.cues.map((c) => (c.id === cued ? { ...c, force: Math.max(0, Math.min(2, v / 100)) } : c)) }); }} />%</label>
      {:else}<label>for<input aria-label="Cycles the cue lasts" value={theCue.length ?? 1} onchange={(e) => { const v = number(e); if (v !== undefined && v >= 1) change({ ...settled, cues: settled.cues.map((c) => (c.id === cued ? { ...c, length: Math.round(v) } : c)) }); }} />cycles</label>{/if}
      <button onclick={erase}><Trash2 />Cue</button>
    {:else if chosen.length}
      {#if one}<b>{one.name || rows.find((r) => r.of === rowOf(one!.id))?.name}</b><span>{rangeName(one)}</span>{:else}<b>{chosen.length} clips</b>{/if}
      {#if one}<button aria-pressed={!!desk.alone} class={{ on: !!desk.alone }} title="Only this clip, round and round" onclick={() => hearAlone(one!)}><Headphones />{desk.alone ? "Hear all" : "Hear alone"}</button>
        {#if scope === "song"}<button title="Work inside this time that it plays (Enter)" onclick={() => openClip(one!)}><PackageOpen />Open</button>
        {:else}<button title="Show the module that plays here" onclick={() => hold.reveal(rowOf(one!.id))}><Crosshair />Source</button>{/if}{/if}
      <button title="Once more, after it (⌘D)" onclick={twice}><CopyPlus />Duplicate</button>
      <button title="Many times more" aria-label="Repeat many times" onclick={times}><Repeat1 /></button>
      <button title="Cut at the mark (S). The music goes on as before" onclick={cutHere}><Scissors />Split</button>
      <button title="Copy (⌘C)" aria-label="Copy clips" onclick={copyThese}><Copy /></button>
      {#if desk.copied}<button title="Paste at the mark (⌘V)" aria-label="Paste clips" onclick={pasteThese}><ClipboardPaste /></button>{/if}
      <button title="Edges change how fast it plays, and not how much of it is heard" aria-pressed={stretching} class={{ on: stretching }} onclick={() => (stretching = !stretching)}><FoldHorizontal />Stretch</button>
      <button title="Delete" aria-label="Delete clips" onclick={erase}><Trash2 /></button>
      <button aria-expanded={details} class={{ on: details }} onclick={() => (details = !details)}><Settings2 />Values</button>
      {#if marked?.to !== undefined}<button title="Name the range that is marked" onclick={addSection}><Plus />Section</button>{/if}
    {:else if chosenPart}
      <b>{chosenPart.name}</b><span>{rangeName(chosenPart)}</span>
      <button onclick={() => go(chosenPart!.start)}><Play />Go</button>
      <button onclick={loopThis}><Repeat />Loop</button>
      <button title="Earlier, with everything in it" aria-label="Section earlier" onclick={() => change(reordered(settled, section, -1))}>←</button>
      <button title="Later, with everything in it" aria-label="Section later" onclick={() => change(reordered(settled, section, 1))}>→</button>
      <button title="Once more, with everything in it" onclick={() => change(doubled(settled, section))}><CopyPlus />Duplicate</button>
      <button onclick={async () => { const name = await askName("Rename the section", chosenPart!.name, { yes: "Rename" }); if (name) change({ ...settled, parts: settled.parts.map((p) => (p.id === section ? { ...p, name: name.slice(0, 40) } : p)) }); }}>Rename</button>
      <button title="Only the name goes. What plays stays" onclick={() => change({ ...settled, parts: settled.parts.filter((p) => p.id !== section) })}>Remove name</button>
      <button title="The section and its time" onclick={() => change(taken(settled, section))}><Trash2 />Cut out</button>
    {:else}
      {#if telling}<span role="status">{telling}</span>
      {:else if hold.detached}<span>The code has been edited by hand, so there is no patch to arrange. It stays as it is. Go back to the patch to arrange again.</span>
      {:else if reason}<span class="why">{reason}</span>
      {:else if marked}<span>Mark at cycle {cycleName(marked.at)}{marked.to !== undefined ? ` to ${cycleName(marked.to)}` : ""}</span>
      {:else}<span class="hint">{scope === "song" ? "Drag a patch to move it, and its edges to trim it. Double-click to work inside it." : "Drag along a row to say when it plays. Everything else plays on as before."}</span>{/if}
      <button onclick={addSection}><Plus />Section</button>
      {#if desk.copied}<button onclick={pasteThese}><ClipboardPaste />Paste</button>{/if}
      {#if resting}<button title="The mixer's rests become clips. They can become rests again" onclick={() => { hold.edit(fromRests(hold.graph)); tell("The rests of the mixer are clips now. The mixer holds nothing back twice."); }}>Rests to clips</button>{/if}
      {#if wasRests}<button onclick={() => hold.edit(toRests(hold.graph))}>Back to rests</button>{/if}
    {/if}
    {#each held as to (to)}<button class="held" title="The curve waits for as long as the hand has it" onclick={() => giveBack(to)}>{wordOf(to)} is held by hand · Return</button>{/each}
  </div>
  <div class="main">
    <div class="ar-body" role="group" aria-label={scope === "song" ? "The song" : "The patch over time"} bind:this={body} onpointerdowncapture={down} onpointermove={go_} onpointerup={up} onpointercancel={up} onscroll={() => (dirty = true)}>
      <div class="ar-ruler">
        <small class="ar-head"><canvas class="overview" title="All of it. Drag to look elsewhere" bind:this={overview} onpointerdown={overTo}></canvas></small>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="ar-track" onpointerdown={rule} data-ruler>
          {#each ticks as t}<div class="ar-tick" style:left={xOf(t) + "px"}>{t + 1}</div>{/each}
          {#if marked}<em class="ar-mark" style:left={xOf(marked.at) + "px"} style:width={marked.to !== undefined ? (marked.to - marked.at) * zoom + "px" : undefined}></em>{/if}
          {#if looped && scope === "song" || looped && !song}<em class="ar-loop" title="Goes round" style:left={xOf(looped!.start) + "px"} style:width={looped!.length * zoom + "px"}></em>{/if}
          {#each a.parts as part, i (part.id)}
            <button class={["ar-part", { on: section === part.id }]} style:left={xOf(part.start) + "px"} style:width={part.length * zoom - 1 + "px"} style:--tone={colors[i % colors.length]} aria-label={`Section ${part.name}, ${rangeName(part)}`} onpointerdown={(e) => e.stopPropagation()} onclick={() => ((section = section === part.id ? "" : part.id), pick([]))}>{part.name}</button>
          {/each}
        </div>
      </div>
      {#each shownRows as row (row.of)}
        {const l = $derived(laneOf(a, row.of))}
        {const m = $derived(strip(row))}
        {const curves = $derived(desk.folded["curves " + row.of] ? curvesOf(graph, a, row) : [])}
        <div class={["ar-row", row.kind, { focus: desk.focus === row.of, dull: lit(row, "mute") || l.mode === "off" }]} data-row={row.of} style:--hue={row.color} style:height={ROWS + "px"}>
          <div class="ar-head" style:padding-left={8 + row.depth * 12 + "px"}>
            {#if row.kind === "group"}<button class="ar-fold" aria-label={"Unfold " + row.name} aria-expanded={!desk.folded["group " + row.of]} onclick={() => (desk.folded["group " + row.of] = !desk.folded["group " + row.of])}>{#if desk.folded["group " + row.of]}<ChevronRight />{:else}<ChevronDown />{/if}</button>{/if}
            <button class="ar-name" title={row.kind === "source" ? "Press to choose. Double-click a clip to work inside it" : "Show it in the patch"} onclick={() => ((desk.focus = row.of), inPatch && hold.reveal(row.of))}>{row.name}</button>
            {#if row.kind !== "picture"}
              <button aria-label={"Mute " + row.name + " in Arrange"} aria-pressed={lit(row, "mute")} class={["ms", { on: lit(row, "mute") }]} onclick={() => press(row, "mute")}>M</button>
              <button aria-label={"Solo " + row.name + " in Arrange"} aria-pressed={lit(row, "solo")} class={["ms", { on: lit(row, "solo") }]} onclick={() => press(row, "solo")}>S</button>
            {/if}
            <select class={["ar-mode", l.mode]} aria-label={"When " + row.name + " plays"} title="Always: as without a timeline. Clips: only where there are clips. Off: never" value={l.mode} onchange={(e) => setMode(row, e.currentTarget.value as Mode)}>
              <option value="always">Always</option><option value="clips">Clips</option><option value="off">Off</option>
            </select>
            {#if row.kind !== "source" && row.kind !== "group"}<button class="ms" aria-label={"Curves of " + row.name} title="Values that move by themselves" aria-expanded={!!desk.folded["curves " + row.of]} onclick={() => (desk.folded["curves " + row.of] = !desk.folded["curves " + row.of])}><Spline /></button>{/if}
            {#if row.kind === "source" && song}
              {#if newer[row.of]}<button class="ms new" title="The patch in your library has changed. Press to take the new one into the song" aria-label={"Take the new version of " + row.name} onclick={async () => { if (await askSure(`Take the new ${row.name}?`, "The song has a copy of its own. It is exchanged for the one in your library, everywhere it plays. What each time has of its own stays.", "Take it", false)) { const now = newer[row.of]; hold.edit(adopted(hold.graph, row.of, { patch: now.patch, name: now.name, bpm: now.bpm, mark: markOf(now.patch) })); } }}>new</button>{/if}
              {#if song.sources.length > 1}<button class="ms" aria-label={"Take " + row.name + " out of the song"} title="Out of the song" onclick={async () => { if (await askSure(`Take ${row.name} out of the song?`, "Every time that it plays goes with it. Undo brings it back.", "Take out")) { hold.edit(dropped(hold.graph, row.of)); desk.scope = "song"; } }}><X /></button>{/if}
            {/if}
          </div>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class={["ar-track", l.mode]} data-lane={row.of} style:--z={zoom * lineAt + "px"} style:--l={-left * zoom + "px"} onpointerdown={(e) => drawOn(e, row)}>
            {#if l.mode === "always"}<div class="ar-always" style:left={Math.max(0, xOf(0)) + "px"}></div>{/if}
            {#if l.mode !== "always"}
              {#each l.clips.filter((c) => endOf(c) > left && c.start < left + wide / zoom) as c (c.id)}
                {const k = $derived(l.clips.indexOf(c))}
                <button
                  class={["ar-clip", { on: picked.includes(c.id), own: !!c.own || !!c.over || !!c.up || c.rate !== 1, stretching }]}
                  data-clip={c.id}
                  aria-label={`${c.name || row.name}, ${rangeName(c)}${picked.includes(c.id) ? ", chosen" : ""}`}
                  aria-pressed={picked.includes(c.id)}
                  style:left={xOf(c.start) + "px"}
                  style:width={Math.max(3, c.length * zoom - 1) + "px"}
                  onpointerdown={(e) => grab(e, c, row)}
                  onclick={(e) => e.detail === 0 && pick([c.id])}
                >
                  {#if c.in || c.out}<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d={`M0 100${Array.from({ length: 41 }, (_, i) => `L${i * 2.5} ${100 - 100 * fadeAt(c, (i / 40) * c.length)}`).join("")}L100 100Z`} /></svg>{/if}
                  <span>{c.name || (l.clips.length > 1 && l.clips.length < 27 ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[k] : "")}{c.own ? " · its own" : ""}{c.up ? ` ${c.up > 0 ? "+" : ""}${c.up}` : ""}{c.rate !== 1 ? ` ×${+c.rate.toFixed(2)}` : ""}</span>
                </button>
              {/each}
              {#if !l.clips.length}<small class="ar-none">{l.mode === "off" ? "Off" : "Silent. Drag to draw a clip"}</small>{/if}
            {/if}
            {#if lacking[row.of]}<small class="ar-none lacks" title={lacking[row.of].join(", ")}>Needs {lacking[row.of][0]}{lacking[row.of].length > 1 ? ` and ${lacking[row.of].length - 1} more` : ""}. Library, Missing, finds it again</small>{/if}
            {#if !row.labels.length && row.kind === "sound"}<small class="ar-none">No notes known beforehand</small>{/if}
            <canvas {@attach paper(row.of)}></canvas>
          </div>
        </div>
        {#each curves as k (k.where + k.to)}
          {const lines = $derived(linesOf(row, k))}
          <div class="ar-row ar-values" style:height={CURVES + "px"} style:--hue={row.color}>
            <div class="ar-head">
              <span class="ar-name" title={wordOf(k.to)}>{wordOf(k.to)}</span><small>{k.where === "clip" ? "clip" : "song"}</small>
              {#if lines[0]}
                <button class={["ms", { on: desk.writing === lines[0].curve.id }]} title="Write it by hand while it plays" aria-label={"Record " + wordOf(k.to)} aria-pressed={desk.writing === lines[0].curve.id} onclick={() => write((k.where === "clip" && one ? lines.find((x) => x.clip?.id === one!.id) : undefined)?.curve.id ?? lines[0].curve.id)}>{#if desk.writing === lines[0].curve.id}<Square />{:else}<Circle />{/if}</button>
                <button class={["ms", { on: lines.every((x) => x.curve.off) }]} title="Leave the curve out for a while" aria-label={"Bypass " + wordOf(k.to)} aria-pressed={lines.every((x) => x.curve.off)} onclick={() => { const on = !lines.every((x) => x.curve.off); let next = settled; for (const x of lines) next = curved(next, x.curve.id, (c) => ({ ...c, off: on })); change(next); }}>off</button>
                <button class="ms" title="Take the curve away" aria-label={"Erase " + wordOf(k.to)} onclick={() => { let next = settled; for (const x of lines) next = curved(next, x.curve.id, () => undefined); change(next); point = undefined; }}><Trash2 /></button>
              {/if}
            </div>
            <div class="ar-track" data-curve={k.to}>
              <svg width={wide} height={CURVES} role="group" aria-label={"Curve of " + wordOf(k.to)}>
                {#each lines as line (line.curve.id)}
                  <path class={{ off: line.curve.off || line.curve.held }} d={pathOf(line)} />
                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                  <path class="wide" d={pathOf(line)} onpointerdown={(e) => touchCurve(e, line, -1)} />
                  {#each line.curve.points as p, i}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                    <circle class={{ on: point?.curve === line.curve.id && point.i === i }} cx={xOf(p.at + line.from)} cy={6 + (1 - p.v) * (CURVES - 12)} r="5" tabindex="0" role="button" aria-label={`${wordOf(k.to)} at cycle ${cycleName(p.at + line.from)}: ${wordFor(k.to, p.v)}`} onpointerdown={(e) => touchCurve(e, line, i)} onkeydown={(e) => e.key === "Enter" && ((point = { curve: line.curve.id, clip: line.clip?.id, i }), e.stopPropagation())} />
                  {/each}
                {/each}
              </svg>
            </div>
          </div>
        {/each}
        {#if desk.folded["curves " + row.of] && row.kind !== "group" && row.kind !== "source"}
          <div class="ar-row adds" style:--hue={row.color}>
            <div class="ar-head">
              <select aria-label={"Add a curve to " + row.name} value="" onchange={(e) => { const [w, to] = e.currentTarget.value.split(" "); e.currentTarget.value = ""; if (to) addCurve(row, to, w === "clip"); }}>
                <option value="">Add a curve…</option>
                {#if one && rowOf(one.id) === row.of}<optgroup label="Moves with the clip">{#each targetsOf(graph, row) as t}<option value={"clip " + t.to}>{t.label}</option>{/each}</optgroup>{/if}
                <optgroup label={inPatch && song ? "Stays with the patch" : "Stays with the song"}>{#each targetsOf(graph, row) as t}<option value={"song " + t.to}>{t.label}</option>{/each}</optgroup>
              </select>
            </div>
            <div class="ar-track ar-note">{outOfReach(graph, row).join(" ")}</div>
          </div>
        {/if}
      {/each}
      {#if cueable.length || a.cues.length}
        <div class="ar-row cues" style:height={ROWS + "px"}>
          <div class="ar-head"><Zap /><span class="ar-name">Cues</span>
            <div class="holder"><button class="ms" aria-label="Add a cue" aria-expanded={menu === "cue"} title="At the mark, or where the music is" onclick={() => (menu = menu === "cue" ? "" : "cue")}><Plus /></button></div>
          </div>
          <div class="ar-track" style:--z={zoom * lineAt + "px"} style:--l={-left * zoom + "px"}>
            {#each a.cues as c (c.id)}
              <button class={["cue", c.kind, { on: cued === c.id }]} style:left={xOf(c.at) + "px"} style:width={c.kind === "state" ? Math.max(12, (c.length ?? 1) * zoom - 1) + "px" : undefined} aria-label={`${cueName(graph, c)}, cycle ${cycleName(c.at)}`} title={cueName(graph, c)} data-cue={c.id} onpointerdown={(e) => dragCue(e, c)} onclick={(e) => e.detail === 0 && ((cued = c.id), (point = undefined))}>{#if c.kind === "state"}<span>{cueName(graph, c)}</span>{/if}</button>
            {/each}
          </div>
        </div>
      {/if}
      {#if !rows.length}<p class="empty">Nothing goes to the mixer or to a picture yet, so there is nothing to place.</p>{/if}
      <div class="playhead" bind:this={playhead} aria-hidden="true"></div>
      {#if marquee}<div class="marquee" style:left={marquee.x + "px"} style:top={marquee.y + "px"} style:width={marquee.w + "px"} style:height={marquee.h + "px"}></div>{/if}
    </div>
    {#if menu === "cue"}
      <div class="menu cuemenu" role="menu" aria-label="What happens">
        {#each cueable as c, i}<button role="menuitem" onclick={() => addCue(i)}>{c.label}</button>{/each}
      </div>
    {/if}
    {#if details && one}
      <aside aria-label="Values of the clip">
        <label>Name<input aria-label="Clip name" value={one.name ?? ""} onchange={(e) => setClip({ name: e.currentTarget.value.trim().slice(0, 40) || undefined })} /></label>
        <label>Starts at cycle<input aria-label="Clip start" value={cycleName(one.start)} onchange={(e) => setEdge("start", e)} /></label>
        <label>Silent from cycle<input aria-label="Clip end" value={cycleName(endOf(one))} onchange={(e) => setEdge("end", e)} /></label>
        <label>Length<input aria-label="Clip length" value={+one.length.toFixed(4)} onchange={(e) => setEdge("length", e)} /></label>
        <label>Pattern<select aria-label="Where the pattern begins" value={one.from} onchange={(e) => { const to = e.currentTarget.value as Clip["from"]; setClip({ from: to, offset: 0 }); }}><option value="song">Follow song</option><option value="here">Restart here</option></select></label>
        <p>{one.from === "song" ? `It plays cycle ${cycleName(begins(one))} of the pattern first, as if it had been going all along.` : `It begins ${one.offset ? "at cycle " + cycleName(one.offset) : "from the first cycle"} of the pattern, wherever the clip is put.`}</p>
        <label>Pattern offset<input aria-label="Pattern offset" value={+one.offset.toFixed(4)} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ offset: v }); }} /></label>
        <label>Rate<input aria-label="Rate" value={+one.rate.toFixed(4)} onchange={(e) => { const v = number(e); if (v && v > 0) setClip({ rate: Math.max(1 / 64, Math.min(64, v)) }); }} /></label>
        <label>Semitones<input aria-label="Transpose" value={one.up ?? 0} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ up: Math.max(-48, Math.min(48, v)) || undefined }); }} /></label>
        <label>Gain %<input aria-label="Clip gain" value={Math.round((one.gain ?? 1) * 100)} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ gain: v === 100 ? undefined : Math.max(0, Math.min(2, v / 100)) }); }} /></label>
        <label>Pan %<input aria-label="Clip pan" placeholder="as it is" value={one.pan === undefined ? "" : Math.round(one.pan * 200 - 100)} onchange={(e) => { const v = e.currentTarget.value.trim() === "" ? undefined : number(e); setClip({ pan: v === undefined ? undefined : Math.max(0, Math.min(1, (v + 100) / 200)) }); }} /></label>
        <label>Fades in over<input aria-label="Fade in" value={one.in ?? 0} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ in: Math.max(0, Math.min(one!.length, v)) || undefined }); }} /></label>
        <label>Fades out over<input aria-label="Fade out" value={one.out ?? 0} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ out: Math.max(0, Math.min(one!.length, v)) || undefined }); }} /></label>
        {#if scope === "song"}
          <label class="check"><input type="checkbox" checked={!one.seen} onchange={(e) => setClip({ seen: e.currentTarget.checked ? undefined : { in: one!.in ?? 0, out: one!.out ?? 0 } })} />The picture fades with the sound</label>
          {#if one.seen}
            <label>Picture in over<input aria-label="Picture fade in" value={one.seen.in} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ seen: { ...one!.seen!, in: Math.max(0, v) } }); }} /></label>
            <label>Picture out over<input aria-label="Picture fade out" value={one.seen.out} onchange={(e) => { const v = number(e); if (v !== undefined) setClip({ seen: { ...one!.seen!, out: Math.max(0, v) } }); }} /></label>
          {/if}
        {/if}
        <label class="check"><input type="checkbox" checked={!!one.cut} onchange={(e) => setClip({ cut: e.currentTarget.checked || undefined })} />End notes at the right edge</label>
        <strong>Different here</strong>
        {#each Object.entries(one.over ?? {}) as [to, v] (to)}
          {const t = $derived(targetOf(patchNow, to))}
          <label>{t?.label ?? "Something that is gone"}
            {#if t?.param?.options}<select value={String(v)} onchange={(e) => { const x = t.param!.options!.find((o) => String(o) === e.currentTarget.value); if (x !== undefined) setClip({ over: { ...one!.over, [to]: x } }); }}>{#each t.param.options as o}<option>{o}</option>{/each}</select>
            {:else if t?.param}<input type="range" aria-label={t.label} min="0" max="1" step="0.005" value={place(t.param, Number(v))} onpointerdown={hold.begin} oninput={(e) => hold.show(having(changed(settled, [one!.id], (c) => ({ ...c, over: { ...c.over, [to]: +placed(t.param!, +e.currentTarget.value).toFixed(5) } }))))} onchange={hold.end} /><small>{t.param.show ? t.param.show(Number(v)) : +Number(v).toPrecision(3)}</small>{/if}
            <button title="As in the source again" aria-label={"Reset " + (t?.label ?? "value")} onclick={() => same(to)}><X /></button>
          </label>
        {/each}
        <select aria-label="Something different in this clip" value="" onchange={(e) => { const to = e.currentTarget.value; e.currentTarget.value = ""; if (to) differ(to); }}>
          <option value="">Add a value…</option>
          {#each overable.filter((t) => !(t.to in (one!.over ?? {}))) as t}<option value={t.to}>{t.label}</option>{/each}
        </select>
        <p>{scope === "song" ? `${laneOf(a, rowOf(one.id)).clips.length} clips share this patch.` : `${laneOf(a, rowOf(one.id)).clips.length} clips play the same source. What you change in the patch is heard in all of them, except what is different here.`}</p>
      </aside>
    {/if}
  </div>
</section>

<style>
  .arranger { display: flex; flex-direction: column; min-height: 0; min-width: 0; flex: 1; background: var(--panel); font: 12px var(--ui); color: var(--ink); outline: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  button, select, input { font: inherit; color: inherit; }
  button { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; background: none; border: 0; }
  button:disabled { opacity: 0.35; }
  .arranger :global(svg.lucide) { width: 14px; height: 14px; flex-shrink: 0; }
  .ar-bar { display: flex; align-items: center; gap: 2px; min-height: 36px; padding: 0 6px; border-bottom: 1px solid var(--line); flex-shrink: 0; flex-wrap: wrap; }
  .ar-bar button { height: 34px; padding: 0 8px; }
  .ar-bar button:hover:not(:disabled) { background: var(--lift); }
  .ar-bar .on { background: var(--on); color: var(--accent); }
  .ar-bar select { height: 26px; background: var(--bg); border: 1px solid var(--line); padding: 0 4px; }
  .ar-bar label { display: flex; align-items: center; gap: 5px; color: var(--sub); padding: 0 5px; }
  .ar-bar input { width: 58px; height: 26px; background: var(--bg); border: 1px solid var(--line); padding: 0 6px; }
  .ar-bar nav { display: flex; align-items: center; gap: 4px; min-width: 0; }
  .ar-bar b { padding: 0 6px; font-weight: 600; }
  .ar-bar small, .ar-bar span { color: var(--sub); }
  .second { overflow-x: auto; flex-wrap: nowrap; }
  .second > span { padding: 0 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .second > * { flex-shrink: 0; }
  .second > span { flex-shrink: 1; }
  .second .said { color: var(--accent); }
  .why { color: var(--warn) !important; }
  .held { color: var(--warn); }
  .queued { color: var(--accent) !important; }
  .grow { flex: 1; }
  .holder { position: relative; }
  .menu { position: absolute; z-index: 60; top: 100%; left: 0; min-width: 230px; max-height: 46vh; overflow: auto; background: var(--panel); border: 2px solid var(--ink); display: flex; flex-direction: column; }
  .menu button { justify-content: space-between; width: 100%; padding: 0 12px; min-height: 36px; }
  .menu button:hover:not(:disabled) { background: var(--lift); }
  .menu > small, .menu p { padding: 9px 12px 4px; margin: 0; color: var(--sub); }
  .full .menu { max-height: 60vh; }
  .cuemenu { top: auto; bottom: 8px; left: calc(var(--head) + 8px); }
  .main { position: relative; display: flex; flex: 1; min-height: 0; }
  .ar-body { position: relative; flex: 1; min-width: 0; overflow: hidden auto; }
  .ar-ruler { position: sticky; top: 0; z-index: 6; display: flex; height: 38px; background: var(--panel); border-bottom: 1px solid var(--line); }
  .ar-head { width: var(--head); flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding: 0 4px 0 8px; border-right: 1px solid var(--line); box-sizing: border-box; }
  .overview { position: relative; inset: auto; width: 100%; height: 26px; background: var(--bg); touch-action: none; cursor: ew-resize; }
  .ar-track { position: relative; flex: 1; min-width: 0; overflow: clip; touch-action: none; }
  .ar-ruler .ar-track { cursor: crosshair; }
  .ar-tick { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); padding-left: 4px; font-size: 10px; color: var(--sub); pointer-events: none; }
  .ar-ruler em { position: absolute; top: 0; pointer-events: none; }
  .ar-mark { bottom: 0; border-left: 2px solid var(--ink); background: color-mix(in srgb, var(--ink) 16%, transparent); }
  .ar-loop { height: 5px; background: repeating-linear-gradient(90deg, var(--accent) 0 6px, transparent 6px 9px); }
  .ar-part { position: absolute; bottom: 0; height: 21px; padding: 0 6px; overflow: hidden; background: color-mix(in srgb, var(--tone) 26%, var(--panel)); border-left: 2px solid var(--tone); font-size: 11px; }
  .ar-part.on { outline: 2px solid var(--ink); outline-offset: -2px; }
  .ar-row { position: relative; display: flex; border-bottom: 1px solid var(--line); }
  .ar-row > .ar-head { background: var(--panel); border-left: 3px solid var(--hue, var(--line)); touch-action: pan-y; }
  .ar-row.focus > .ar-head { background: var(--lift); }
  .ar-row.dull .ar-track { opacity: 0.45; }
  .ar-name { flex: 1; min-width: 0; height: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; text-align: left; line-height: 34px; padding: 0; }
  .ms { min-width: 22px; height: 28px; justify-content: center; padding: 0 3px; font-size: 11px; color: var(--sub); }
  .ms.on { background: var(--ink); color: var(--bg); }
  .new { color: var(--accent); }
  .ar-fold { height: 100%; padding: 0 2px 0 0; }
  .ar-mode { height: 22px; max-width: 62px; background: transparent; border: 1px solid var(--line); font-size: 10.5px; padding: 0 1px; }
  .ar-mode.clips { border-color: var(--hue); }
  .ar-mode.off { text-decoration: line-through; color: var(--sub); }
  .ar-row .ar-track { background-image: linear-gradient(90deg, color-mix(in srgb, var(--ink) 9%, transparent) 1px, transparent 1px); background-size: var(--z) 100%; background-position-x: var(--l); cursor: crosshair; }
  .ar-row canvas { z-index: 3; position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .ar-always { position: absolute; inset: 9px 0; background: color-mix(in srgb, var(--hue) 20%, transparent); border-block: 1px dashed color-mix(in srgb, var(--hue) 60%, transparent); pointer-events: none; }
  .ar-clip { position: absolute; top: 2px; bottom: 2px; padding: 0; display: block; overflow: hidden; text-align: left; background: color-mix(in srgb, var(--hue) 38%, var(--bg)); border: 1px solid var(--hue); border-width: 1px 3px; cursor: grab; touch-action: none; }
  .ar-clip span { position: absolute; top: 0; left: 4px; font-size: 10px; line-height: 13px; color: var(--ink); pointer-events: none; }
  .ar-clip.on { outline: 2px solid var(--ink); outline-offset: -1px; background: color-mix(in srgb, var(--hue) 58%, var(--bg)); z-index: 2; }
  .ar-clip.own { border-top-style: double; border-top-width: 3px; }
  .ar-clip.stretching { cursor: ew-resize; }
  .ar-clip:focus-visible, .cue:focus-visible, circle:focus-visible { outline: 2px solid var(--accent); }
  .ar-clip svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .ar-clip path { fill: color-mix(in srgb, var(--hue) 34%, transparent); }
  .ar-none { position: absolute; left: 8px; top: 0; line-height: 34px; color: var(--sub); pointer-events: none; }
  .lacks { color: var(--warn); z-index: 3; left: auto; right: 8px; }
  .ar-values .ar-head { padding-left: 20px; }
  .ar-values .ar-name { line-height: 46px; }
  .ar-values small { color: var(--sub); font-size: 10px; }
  .ar-values svg { position: absolute; inset: 0; }
  .ar-values path { fill: none; stroke: var(--hue); stroke-width: 1.6; }
  .ar-values path.off { stroke-dasharray: 3 4; opacity: 0.5; }
  .ar-values path.wide { stroke: transparent; stroke-width: 18; cursor: copy; }
  circle { fill: var(--panel); stroke: var(--hue); stroke-width: 1.8; cursor: grab; touch-action: none; }
  circle.on { fill: var(--ink); }
  .adds { min-height: 30px; }
  .adds select { width: 100%; background: var(--bg); border: 1px solid var(--line); }
  .ar-note { color: var(--sub); font-size: 11px; padding: 7px 10px; background: none !important; cursor: default !important; }
  .cue { position: absolute; top: 8px; width: 18px; height: 18px; margin-left: -9px; padding: 0; background: var(--accent); transform: rotate(45deg); border: 2px solid var(--panel); cursor: grab; touch-action: none; }
  .cue.state { transform: none; margin: 0; background: color-mix(in srgb, var(--accent) 40%, var(--bg)); overflow: hidden; }
  .cue span { font-size: 10px; padding: 0 4px; }
  .cue.on { border-color: var(--ink); }
  .empty { padding: 20px; color: var(--sub); }
  .playhead { position: absolute; top: 0; left: 0; bottom: 0; min-height: 100%; width: 2px; margin-left: -1px; background: var(--ink); pointer-events: none; z-index: 5; }
  .playhead::before { content: ""; position: absolute; top: 0; left: -4px; border: 5px solid transparent; border-top-color: var(--ink); }
  .marquee { position: absolute; border: 1px dashed var(--ink); background: color-mix(in srgb, var(--accent) 14%, transparent); pointer-events: none; z-index: 5; }
  aside { width: 264px; flex-shrink: 0; overflow: auto; border-left: 1px solid var(--line); padding: 8px 10px 16px; box-sizing: border-box; }
  aside label { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 32px; color: var(--sub); }
  aside input:not([type]) { width: 92px; height: 26px; background: var(--bg); border: 1px solid var(--line); padding: 0 6px; color: var(--ink); }
  aside select { max-width: 130px; height: 26px; background: var(--bg); border: 1px solid var(--line); color: var(--ink); }
  aside > select { max-width: none; width: 100%; }
  aside .check { justify-content: flex-start; }
  aside p { margin: 4px 0 8px; color: var(--sub); line-height: 1.45; font-size: 11px; }
  aside strong { display: block; margin: 12px 0 4px; }
  aside input[type="range"] { width: 80px; }
  @media (max-width: 1250px) { .roomy { display: none; } }
  @media (max-width: 700px) { aside { position: absolute; inset: 0 0 0 auto; background: var(--panel); z-index: 8; } }
</style>
