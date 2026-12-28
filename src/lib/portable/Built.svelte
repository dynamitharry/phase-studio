<script lang="ts">
  // A machine in a case that somebody has designed. Everything on it does the same
  // as on the ready-made one: the sound comes first, and what is seen comes after.
  import { onMount, untrack } from "svelte";
  import { link } from "../panel/link";
  import { dest, eased, placeOf, reached, type Dest } from "../panel/panel";
  import { find, type Node } from "../patch/graph";
  import { inScale, pitch } from "../patch/hand";
  import { drumRows } from "../patch/modules";
  import { cycleNow } from "../playback.svelte";
  import { acts, faces, onPage, typeOf, type Part } from "./case";
  import { rowOf, stepNow } from "./lanes";
  import { BLEED, bright, mixed, shellOf } from "./material";
  import { fitted, noteOf, type BuiltProps, type Now } from "./machine";
  import { degreeOf, dialAt, players, stepsOf, turnedTo, voiceOf, written, type Dial } from "./portable";
  import { portName, portsOf } from "./ports";
  import { painted } from "./screens";
  import Sequence from "./Sequence.svelte";
  import Sight from "./Sight.svelte";
  let {
    p, g, look, hands, turn, at = (d) => turnedTo(d), says, can = () => true, begin = () => {}, end = () => {}, time, loud, write, socket, quiet = false, typing = false, still = false, page, paged, kept,
  }: BuiltProps = $props();
  // The case it takes the place of may have keys that the pin holds. They go on.
  const from = untrack(() => kept?.());
  const own = from?.own ?? "built" + Math.random().toString(36).slice(2, 7) + ":";
  let wide = $state(780),
    tall = $state(460),
    leaf = $state(""),
    shift = $state(from?.shift ?? 0),
    latch = $state(!!from),
    writing = $state(false),
    cursor = $state(0),
    held = $state.raw<(Now["held"][number] & { node: string })[]>([]),
    seen = $state.raw<Record<string, number>>({}),
    told = $state.raw<{ k: string; until: number }>();
  const on = $derived(look.pages.find((q) => q.id === (page ?? leaf))?.id ?? look.pages[0].id),
    parts = $derived(onPage(look, on)),
    scale = $derived(fitted(look, wide, tall)),
    voice = $derived(voiceOf(p, g)),
    voices = $derived(players(p, g));
  /** What each control reaches, and what it has lost. */
  type Tie = { d: Dest; dial?: Dial };
  const ties = $derived(new Map(look.parts.map((k) => [k.id, k.dests.map((d): Tie => { const dial = dialAt(p, g, d.to); return { d, dial: dial && can(dial) ? dial : undefined }; })])));
  const live = (k: Part) => (ties.get(k.id) ?? []).filter((t): t is { d: Dest; dial: Dial } => !!t.dial);
  const ports = $derived(look.parts.some((k) => k.type === "socket") ? portsOf(p, g) : []);

  // --- notes --------------------------------------------------------------------------------
  type Struck = { node: string; notes: number[]; row: number; drums: boolean };
  const down = new Map<string, Struck>();
  let last: { note: number } | undefined;
  untrack(() => {
    if (!from || !voice) return;
    for (const [id, d] of from.down) down.set(id, { node: voice.id, notes: [d.note], row: d.row, drums: voice.type === "drums" });
    from.taken = true;
  });
  const trail: Now["trail"] = [];
  const nodeOf = (k: Part): Node | undefined => (k.play?.node ? voices.find((n) => n.id === k.play!.node) : voice);
  const stepsFor = (n?: Node) => (n ? stepsOf(p, g, n) : undefined);
  function play(id: string, n: Node, notes: number[], force: number, row = 0) {
    const drums = n.type === "drums";
    down.set(id, { node: n.id, notes, row, drums });
    notes.forEach((note, i) => hands.press(own + id + "/" + i, n.id, drums ? 48 : note, +force.toFixed(2), row));
    last = { note: notes[0] };
    trail.push({ at: performance.now(), note: drums ? 36 + row * 10 : notes[0], force });
    show();
    if (!writing || !write) return;
    const s = stepsFor(n);
    if (!s) return;
    // While it plays a note lands on the step that sounds. Otherwise they come one after the other.
    const r = rowOf(p, { node: s.id, row })!,
      now = time(),
      i = now < 0 ? cursor % r.long : stepNow(r, now + 0.5 / r.pace),
      step = drums ? 0 : degreeOf(p, n, notes[0]);
    // The note first, and what is written about it after.
    setTimeout(() => write?.(written(find(p, s.id) ?? s, i, step, force > 0.85 ? 1 : +force.toFixed(1), row), s.id));
    if (now < 0) cursor = (i + 1) % r.long;
  }
  function lift(id: string) {
    const was = down.get(id);
    if (!was) return;
    down.delete(id);
    was.notes.forEach((_, i) => hands.lift(own + id + "/" + i));
    show();
  }
  /** The keys that are down, seen in the same moment. */
  function show() {
    const mine = hands.held().filter((h) => h.id.startsWith(own)).map((h) => {
      const from = down.get(h.id.slice(own.length, h.id.lastIndexOf("/")));
      return { node: h.node, note: h.note, row: from?.row ?? 0, drums: !!from?.drums };
    });
    const as = (l: typeof held) => l.map((m) => [m.node, m.note, m.row].join(".")).join();
    if (as(mine) !== as(held)) held = mine;
  }
  function release() {
    for (const id of [...down.keys()]) lift(id);
    fingers.clear();
  }
  const black = [1, 3, 6, 8, 10],
    whites = [0, 2, 4, 5, 7, 9, 11];
  const firstOf = (k: Part, n?: Node) => 12 * ((typeof n?.values.octave === "number" ? n.values.octave : 3) + 1 + (k.play?.octave ?? 0) + shift);
  const keysOf = (k: Part) => {
    const first = firstOf(k, nodeOf(k)),
      octaves = Math.min(5, k.play!.cols);
    return { many: octaves * 7 + 1, list: Array.from({ length: octaves * 12 + 1 }, (_, i) => ({ note: first + i, dark: black.includes(i % 12), x: Math.floor(i / 12) * 7 + (black.includes(i % 12) ? whites.filter((w) => w < i % 12).length : whites.indexOf(i % 12)) })) };
  };
  const padsOf = (k: Part) => {
    const n = nodeOf(k),
      { cols, rows, steps, octave, row } = k.play!,
      drums = n?.type === "drums";
    // The lowest is in the corner nearest to the hand.
    return Array.from({ length: rows * cols }, (_, j) => {
      const i = (rows - 1 - Math.floor(j / cols)) * cols + (j % cols);
      return drums ? { i, notes: [(row + i) % 5], row: (row + i) % 5, name: drumRows[(row + i) % 5] } : { i, notes: n ? steps.map((s) => pitch(p, n, s + i, octave + shift)) : [], row: 0, name: steps.length > 1 ? String(i + 1) : "" };
    });
  };
  const spot = (e: PointerEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      fit = (v: number) => Math.max(0, Math.min(0.9999, v));
    return { x: fit((e.clientX - b.left) / b.width), y: fit((e.clientY - b.top) / b.height) };
  };
  function keyAt(k: Part, q: { x: number; y: number }) {
    const { list, many } = keysOf(k),
      x = q.x * many;
    return (q.y < 0.58 && list.find((n) => n.dark && Math.abs(x - n.x) < 0.36) || list.find((n) => !n.dark && n.x === Math.floor(x))!).note;
  }
  const fingers = new Map<number, { id: string; note: number }>();
  let runs = from?.runs ?? 0;
  function catching(e: PointerEvent) {
    if (quiet || e.button) return false;
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    return true;
  }
  const strike = (k: Part, id: string, n: Node, note: number, force: number) => play(id, n, [note], force, n.type === "drums" ? ((note % 5) + 5) % 5 : 0);
  function touch(e: PointerEvent, k: Part) {
    const n = nodeOf(k);
    if (!n || !catching(e)) return;
    const q = spot(e),
      id = "f" + ++runs;
    if (k.type === "pads") {
      const { cols, rows } = k.play!,
        r = Math.floor(q.y * rows),
        pad = padsOf(k)[r * cols + Math.floor(q.x * cols)],
        there = latch && n.type !== "drums" && [...down].find(([, d]) => d.node === n.id && d.notes.join() === pad.notes.join());
      if (there) return lift(there[0]);
      if (!latch || n.type === "drums") fingers.set(e.pointerId, { id, note: pad.i });
      return play(id, n, pad.notes, 0.45 + 0.55 * ((q.y * rows) % 1), pad.row);
    }
    const note = keyAt(k, q),
      sounds = new Set(hands.held().map((h) => h.id)),
      there = latch && [...down].find(([key, d]) => d.node === n.id && d.notes[0] === note && sounds.has(own + key + "/0"));
    if (there) return lift(there[0]);
    if (!latch) fingers.set(e.pointerId, { id, note });
    strike(k, id, n, note, 0.45 + 0.55 * q.y);
  }
  function slide(e: PointerEvent, k: Part) {
    const was = fingers.get(e.pointerId),
      n = nodeOf(k);
    if (!was || !n || k.type !== "keys") return;
    const q = spot(e),
      note = keyAt(k, q);
    if (was.note === note) return;
    lift(was.id);
    const id = "f" + ++runs;
    fingers.set(e.pointerId, { id, note });
    strike(k, id, n, note, 0.45 + 0.55 * q.y);
  }
  function untouch(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (was) lift(was.id);
  }
  /** What the keys of the computer and a keyboard on a cable play: what can be seen, keys first. */
  const board = $derived(parts.find((k) => k.type === "keys" && nodeOf(k)) ?? parts.find((k) => k.type === "pads" && nodeOf(k)));
  const LETTERS = "awsedftgyhujkolp";
  function typed(e: KeyboardEvent, press: boolean) {
    if (!typing || quiet) return;
    const key = e.key.toLowerCase(),
      i = LETTERS.indexOf(key),
      id = "k" + key;
    if (!press) return void (i >= 0 && key.length === 1 && !latch && lift(id));
    if ((e.target as Element).closest?.("input, textarea, select, dialog") || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey || key.length !== 1) return;
    const n = board ? nodeOf(board) : voice;
    if (i >= 0 && n) {
      e.preventDefault();
      if (e.repeat) return;
      if (latch && down.has(id)) return lift(id);
      if (n.type === "drums") {
        const row = "asdfg".indexOf(key);
        if (row >= 0) play(id, n, [row], 0.9, row);
      } else play(id, n, [(board ? firstOf(board, n) : 12 * ((n.values.octave ?? 3) + 1 + shift)) + i], 0.8);
    } else if (key === "z" || key === "x") octave(key === "z" ? -1 : 1);
  }
  /** From a keyboard on a cable. */
  export function note(n: number, force: number) {
    const to = board ? nodeOf(board) : voice;
    if (force > 0 && to) play("m" + n, to, [to.type === "drums" ? n % 5 : n], force, to.type === "drums" ? n % 5 : 0);
    else lift("m" + n);
  }
  /** Keys are held by the pin, and sound without a finger. */
  export const pinned = () => latch && down.size > 0;
  const octave = (by: number) => (release(), (shift = Math.max(-3, Math.min(3, shift + by))));

  // --- what is turned -----------------------------------------------------------------------
  let open = 0;
  /** From the first finger until everything has come to rest is one change to undo. */
  function start() {
    if (!open++) begin();
  }
  function finish() {
    if (open && !--open) end();
  }
  const waiting = new Map<string, { dial: Dial; u: number }>(),
    gliding = new Map<string, { dial: Dial; u: number; goal: number; smooth: number }>();
  let frame = 0;
  /** Everything that was turned since the last picture goes to the patch at once. */
  function flush() {
    cancelAnimationFrame(frame);
    frame = 0;
    const list = [...waiting.values()];
    waiting.clear();
    for (const { dial, u } of list) turn(dial, u);
  }
  /** `hard` when there is no time to glide there. */
  function put(k: Part, u: number, hard = false) {
    for (const { d, dial } of live(k)) {
      const goal = reached(d, u);
      if (hard && gliding.delete(d.to)) finish();
      if (d.smooth > 0.05 && !hard) {
        const was = gliding.get(d.to);
        if (!was) start();
        gliding.set(d.to, { dial, goal, smooth: d.smooth, u: was?.u ?? at(dial) });
      } else waiting.set(d.to, { dial, u: goal });
    }
    // A button and a switch are there at once. What is wound is sent once for each picture.
    if (hard || k.type === "button" || k.type === "switch") flush();
    else frame ||= requestAnimationFrame(flush);
    seen = { ...seen, [k.id]: u };
  }
  function glide(dt: number) {
    for (const [to, q] of gliding) {
      q.u = eased(q.u, q.goal, q.smooth, dt);
      turn(q.dial, q.u);
      if (q.u === q.goal) (gliding.delete(to), finish());
    }
  }
  /** Where a control stands: under the finger, or where the first thing it moves is. */
  function thumb(k: Part): number {
    for (const h of grips.values()) if (h.k === k.id) return h.u;
    const [t] = live(k);
    if (!t) return seen[k.id] ?? 0;
    const moving = gliding.get(t.d.to) ?? waiting.get(t.d.to);
    return placeOf(t.d, moving ? ("goal" in moving ? (moving.goal as number) : moving.u) : at(t.dial));
  }
  type Grip = { k: string; u: number; from: number; x: number; y: number };
  const grips = new Map<number, Grip>();
  const busy = (k: Part) => [...grips.values()].some((h) => h.k === k.id);
  const tell = (k: Part) => (told = { k: k.id, until: performance.now() + 1100 });
  const stop = (k: Part, u: number) => (k.type === "switch" ? Math.round(u * (k.stops! - 1)) / (k.stops! - 1) : u);
  const lying = (k: Part) => k.w > k.h * 1.15;
  function grab(e: PointerEvent, k: Part) {
    if (!live(k).length || busy(k) || !catching(e)) return;
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    start();
    const u = thumb(k);
    grips.set(e.pointerId, { k: k.id, u, from: u, x: e.clientX, y: e.clientY });
    tell(k);
  }
  function wind(e: PointerEvent, k: Part) {
    const h = grips.get(e.pointerId);
    if (!h || k.type === "button") return;
    const long = k.type === "fader" ? (lying(k) ? k.w : k.h) * 0.8 * scale : 170,
      by = k.type === "fader" ? (lying(k) ? e.clientX - h.x : h.y - e.clientY) : h.y - e.clientY + (e.clientX - h.x),
      u = stop(k, Math.max(0, Math.min(1, h.from + by / (long * (e.shiftKey ? 4 : 1)))));
    if (u !== h.u) (h.u = u), put(k, u);
    tell(k);
  }
  function drop(e: PointerEvent, k: Part) {
    const h = grips.get(e.pointerId);
    if (!h) return;
    // A switch that is only pressed goes to the next place.
    if (k.type === "switch" && e.type === "pointerup" && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 5) put(k, h.from > 0.99 ? 0 : h.from + 1 / (k.stops! - 1));
    grips.delete(e.pointerId);
    if (k.home !== undefined && k.type !== "switch") put(k, k.home);
    flush();
    finish();
  }
  function nudge(e: KeyboardEvent, k: Part) {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!by || quiet || !live(k).length) return;
    e.preventDefault();
    e.stopPropagation();
    const o = live(k)[0].dial.param.options;
    start();
    put(k, Math.max(0, Math.min(1, thumb(k) + by * (k.type === "switch" ? 1 / (k.stops! - 1) : o ? 1 / Math.max(1, o.length - 1) : e.shiftKey ? 0.1 : 0.02))));
    finish();
    tell(k);
  }

  // --- buttons ------------------------------------------------------------------------------
  function pressed(e: PointerEvent, k: Part) {
    if (k.act ? quiet || e.button : !live(k).length || busy(k)) return;
    if (!catching(e) || k.act) return;
    start();
    const u = k.stays && thumb(k) > 0.5 ? 0 : 1;
    grips.set(e.pointerId, { k: k.id, u, from: u, x: e.clientX, y: e.clientY });
    put(k, u);
    tell(k);
  }
  function unpressed(e: PointerEvent, k: Part) {
    if (!grips.delete(e.pointerId)) return;
    if (!k.stays) put(k, 0);
    finish();
  }
  function go(to: string) {
    if (to === on) return;
    leave();
    if (paged) paged(to);
    else leaf = to;
  }
  function act(e: MouseEvent, k: Part) {
    if (quiet) return;
    if (!k.act) {
      // By the keyboard. A finger has done it already.
      if (e.detail || !live(k).length) return;
      start();
      put(k, thumb(k) > 0.5 ? 0 : 1);
      return finish();
    }
    if (k.act.startsWith("page/")) go(k.act.slice(5));
    else if (k.act === "up" || k.act === "down") octave(k.act === "up" ? 1 : -1);
    else if (k.act === "silence") (release(), hands.panic(), show());
    else if (k.act === "hold") ((latch = !latch), latch || release());
    else if (k.act === "write") ((writing = !writing && !!write), (cursor = 0));
    else if (k.act === "rest" && write) {
      const s = stepsFor(board ? nodeOf(board) : voice);
      if (!s) return;
      const r = rowOf(p, { node: s.id, row: 0 })!;
      write(written(s, cursor % r.long, null, 1, down.values().next().value?.row ?? 0), s.id);
      cursor = (cursor + 1) % r.long;
    }
  }
  const lights = (k: Part) => (k.act === "hold" ? latch : k.act === "write" ? writing : k.act?.startsWith("page/") ? k.act.slice(5) === on : !k.act && (seen[k.id] ?? 0) > 0.5);
  /** Let go of everything: another page, another window, or the case is gone. */
  function leave() {
    release();
    for (const [id, h] of [...grips]) {
      const k = look.parts.find((q) => q.id === h.k);
      grips.delete(id);
      if (k?.type === "button" && !k.stays) put(k, 0, true);
      else if (k?.home !== undefined) put(k, k.home, true);
      finish();
    }
    flush();
  }
  // The page can also be turned from outside.
  let before = "";
  $effect(() => {
    const now = on;
    untrack(() => {
      if (before && before !== now) leave();
      before = now;
    });
  });

  // --- what is seen ---------------------------------------------------------------------------
  const nameOf = (k: Part) => k.label || (k.act ? (acts[k.act] ?? "Page " + (look.pages.find((q) => "page/" + q.id === k.act)?.name ?? "")) : live(k).map((t) => t.dial.label).slice(0, 3).join(" and ") || typeOf(k.type).title);
  /** What it does to everything it moves, in words. */
  const reads = (k: Part) => {
    const u = seen[k.id] ?? 0;
    return live(k).map(({ d, dial }) => ({ label: dial.label, text: says(dial, reached(d, u)) }));
  };
  const past: number[] = Array(48).fill(0);
  const now: Now = { now: 0, song: -1, loud: past, trail, held: [], rings: false, at: (id) => seen[id] ?? 0, writing: false, cursor: 0 };
  let root: HTMLElement,
    shell: HTMLCanvasElement,
    then = 0,
    asked = -1;
  function tick(t: number) {
    const dt = Math.min(0.2, (t - then) / 1000 || 0);
    then = t;
    show();
    if (gliding.size) glide(dt);
    const next: Record<string, number> = {};
    let other = false;
    for (const k of look.parts) {
      if (!k.dests.length) continue;
      const u = Math.round(thumb(k) * 400) / 400;
      next[k.id] = u;
      other ||= u !== seen[k.id];
    }
    if (other) seen = next;
    if (told && t > told.until && ![...grips.values()].some((h) => h.k === told!.k)) told = undefined;
    past.push(Math.min(1, loud() * 1.8));
    past.shift();
    const song = time();
    // The notes of the song are only looked up when a screen shows them.
    if (parts.some((k) => k.type === "display")) {
      now.rings = false;
      if (song >= 0) {
        const c = cycleNow();
        if (c < asked) asked = c - 0.01;
        for (const n of voices)
          for (const e of link.events(n.id, c)) {
            if (e.s <= c && e.e > c) now.rings = true;
            if (e.s > asked && e.s <= c && c - e.s < 0.5) trail.push({ at: t, note: n.type === "drums" ? 36 + Math.max(0, drumRows.findIndex((r) => r.toLowerCase() === String(e.v?.s ?? "").toLowerCase())) * 10 : (noteOf(e.v) ?? 48), force: Math.min(1, Number(e.v?.velocity ?? e.v?.gain ?? 0.8)) });
          }
        asked = c;
      } else asked = -1;
      now.bands = voice ? link.bands(voice.id) : undefined;
    }
    while (trail.length && (t - trail[0].at > 5000 || trail.length > 90)) trail.shift();
    const k = told && look.parts.find((q) => q.id === told!.k),
      first = k && reads(k)[0];
    Object.assign(now, { now: t, song, held, writing, cursor, told: k && first ? { label: k.label || first.label, text: first.text, u: seen[k.id] ?? 0 } : undefined });
  }
  onMount(() => {
    const off = painted({ el: root as HTMLCanvasElement, brisk: true, plain: true, paint: tick }),
      hidden = () => document.hidden && leave();
    addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      off();
      removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hidden);
      leave();
      for (const q of gliding.values()) (turn(q.dial, q.goal), finish());
      gliding.clear();
    };
  });
  // The case is painted for the size it is seen in, a little sharper than it has to be.
  const sharp = $derived(Math.min(2.5, Math.max(0.5, Math.ceil(scale * (globalThis.devicePixelRatio || 1) * 2) / 2)));
  $effect(() => {
    const from = shellOf(look, sharp);
    [shell.width, shell.height] = [from.width, from.height];
    shell.getContext("2d")!.drawImage(from, 0, 0);
  });
  // The recordings are there before the first finger is.
  const wanted = $derived(JSON.stringify(quiet ? [] : parts.filter((k) => k.type === "keys" || k.type === "pads").flatMap((k) => {
    const n = nodeOf(k);
    return n ? [[n.id, n.type === "drums" ? [48] : k.type === "keys" ? keysOf(k).list.map((q) => q.note) : padsOf(k).flatMap((q) => q.notes), n.type === "drums" ? [0, 1, 2, 3, 4] : [0]]] : [];
  })));
  $effect(() => {
    const ends = (JSON.parse(wanted) as [string, number[], number[]][]).map((w) => hands.warm(...w));
    return () => ends.forEach((f) => f());
  });
  const hueOf = (k: Part) => k.colour ?? (["knob", "fader", "button", "pads", "keys"].includes(k.type) ? look.key : k.type === "label" ? look.print : look.light);
  const typeface = (k: Part) => {
    const f = faces[k.face ?? look.face] ?? faces.wide;
    return `font:${f.css.replace("1em", k.size + "px").replace(".84em", k.size * 0.84 + "px").replace(".92em", k.size * 0.92 + "px")};${f.more}`;
  };
  const tick11 = Array.from({ length: 11 }, (_, i) => -140 + i * 28);
</script>

<svelte:window onkeydown={(e) => typed(e, true)} onkeyup={(e) => typed(e, false)} />
{#snippet dialling(k: Part, u: number)}
  <div class="turner" role="slider" tabindex={quiet ? -1 : 0} aria-label={nameOf(k)} aria-orientation={lying(k) ? "horizontal" : "vertical"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(u * 100)} aria-valuetext={reads(k).map((r) => r.label + " " + r.text).join(", ")} aria-disabled={!live(k).length}
    onpointerdown={(e) => grab(e, k)} onpointermove={(e) => wind(e, k)} onpointerup={(e) => drop(e, k)} onpointercancel={(e) => drop(e, k)} onlostpointercapture={(e) => drop(e, k)} onkeydown={(e) => nudge(e, k)}>
    {#if k.type === "knob"}
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        {#if k.style === "ring"}
          <circle r="43" class="track" pathLength="360" stroke-dasharray="280 360" transform="rotate(130)" />
          <circle r="43" class="arc" pathLength="360" stroke-dasharray={`${u * 280} 360`} transform="rotate(130)" />
        {:else}{#each tick11 as a, i}<line y1="-47" y2={i % 5 ? -42 : -39} transform={`rotate(${a})`} />{/each}{/if}
      </svg>
      <span class={["cap", k.style]} style:transform={`rotate(${-140 + u * 280}deg)`}><i></i></span>
    {:else if k.type === "fader"}
      <span class={["slot", { lying: lying(k) }]}></span>
      <span class={["sled", k.style, { lying: lying(k) }]} style={lying(k) ? `left:${10 + u * 80}%` : `top:${90 - u * 80}%`}><i></i></span>
    {:else}
      {#if k.style === "turn"}
        <svg viewBox="-50 -50 100 100" aria-hidden="true">{#each { length: k.stops! } as _, i}<circle r="3.4" cy="-45" class={{ dot: true, here: Math.round(u * (k.stops! - 1)) === i }} transform={`rotate(${-60 + (120 * i) / (k.stops! - 1)})`} />{/each}</svg>
        <span class="cap pointer" style:transform={`rotate(${-60 + u * 120}deg)`}><i></i></span>
      {:else if k.style === "slide"}<span class={["gate", { lying: lying(k) }]}><i style={lying(k) ? `left:${u * 62}%` : `top:${(1 - u) * 62}%`}></i></span>
      {:else}<span class="nut"><i style:transform={lying(k) ? `rotate(90deg) scaleY(${1 - 2 * u || 0.12})` : `scaleY(${2 * u - 1 || 0.12})`}></i></span>{/if}
    {/if}
  </div>
{/snippet}

<div class="room" bind:this={root} bind:clientWidth={wide} bind:clientHeight={tall}>
  <div class={["case", { quiet }]} data-portable={g.name} data-page={on} role="group" aria-label={g.name + ", portable"} style:width={look.w + "px"} style:height={look.h + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`} style:--print={look.print} style:--light={look.light} style:--shell={look.shell} style:--deep={mixed(look.shell, "#000000", 0.72)}>
    <canvas class="shell" bind:this={shell} style:width={look.w + 2 * BLEED + "px"} style:height={look.h + 2 * BLEED + "px"} style:left={-BLEED + "px"} style:top={-BLEED + "px"} aria-hidden="true"></canvas>
    {#each parts as k (k.id)}
      {const u = $derived(seen[k.id] ?? 0)}
      {const lost = $derived((ties.get(k.id) ?? []).filter((t) => !dialAt(p, g, t.d.to)).length)}
      {const hue = $derived(hueOf(k))}
      <div class={["part", "t-" + k.type, "is-" + k.style, "at-" + k.at, { dead: ["knob", "fader", "switch"].includes(k.type) ? !live(k).length : ["keys", "pads"].includes(k.type) && !nodeOf(k) }]} data-part={k.id} data-type={k.type} data-lost={lost || undefined} style:left={k.x + "px"} style:top={k.y + "px"} style:width={k.w + "px"} style:height={k.h + "px"} style:rotate={k.turned ? k.turned + "deg" : undefined} style:--c={hue} style:--hand={bright(hue) > 0.5 ? "#16140f" : "#ffffff"} style:--size={k.size + "px"}>
        {#if k.type === "plate"}<span class="plate"></span>
        {:else if k.type === "label"}<span class="words" style={typeface(k)}>{k.label || "Label"}</span>
        {:else if k.type === "display"}<div class="glass"><Sight {k} {look} {p} {g} {at} {still} now={() => now} /></div>
        {:else if k.type === "sequencer"}<Sequence {k} {look} {p} {time} {quiet} write={write && ((v, node) => write(v, node))} begin={start} end={finish} next={writing ? { node: stepsFor(board ? nodeOf(board) : voice)?.id ?? "", at: cursor } : undefined} />
        {:else if k.type === "keys"}
          {const board = $derived(keysOf(k))}
          {const node = $derived(nodeOf(k)?.id)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="touch" role="group" aria-label={k.label || "Keys"} onpointerdown={(e) => touch(e, k)} onpointermove={(e) => slide(e, k)} onpointerup={untouch} onpointercancel={untouch} onlostpointercapture={untouch} oncontextmenu={(e) => e.preventDefault()}>
            {#each board.list as q (q.note)}<span class={["key", { dark: q.dark, away: !inScale(p, q.note), lit: held.some((h) => h.node === node && h.note === q.note) }]} data-note={q.note} style:left={((q.dark ? q.x - 0.34 : q.x) / board.many) * 100 + "%"} style:width={((q.dark ? 0.68 : 1) / board.many) * 100 + "%"}><i>{#if q.note % 12 === 0}<small>C{Math.floor(q.note / 12) - 1}</small>{/if}</i></span>{/each}
          </div>
        {:else if k.type === "pads"}
          {const node = $derived(nodeOf(k))}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="touch padset" role="group" aria-label={k.label || "Pads"} style:grid-template-columns={`repeat(${k.play!.cols}, minmax(0, 1fr))`} onpointerdown={(e) => touch(e, k)} onpointerup={untouch} onpointercancel={untouch} onlostpointercapture={untouch} oncontextmenu={(e) => e.preventDefault()}>
            {#each padsOf(k) as q (q.i)}<span class={["pad", { lit: held.some((h) => h.node === node?.id && (node?.type === "drums" ? h.row === q.row : q.notes.includes(h.note))) }]} data-pad={q.i}><b>{q.name}</b></span>{/each}
          </div>
        {:else if k.type === "button"}
          <button class="push" disabled={quiet} aria-label={nameOf(k)} aria-pressed={k.act && ["up", "down", "rest", "silence"].includes(k.act) ? undefined : lights(k)} title={nameOf(k)} onpointerdown={(e) => pressed(e, k)} onpointerup={(e) => unpressed(e, k)} onpointercancel={(e) => unpressed(e, k)} onlostpointercapture={(e) => unpressed(e, k)} onclick={(e) => act(e, k)}>
            <span class="face"></span>{#if k.at === "in" && k.label}<span class="words" style={typeface(k)}>{k.label}</span>{/if}
          </button>
        {:else if k.type === "socket"}
          {const port = $derived(ports.find((q) => k.port && portName(q) === portName(k.port)))}
          <button class={["hole", { plugged: port?.cables.length, lost: !port }]} data-port={k.port ? portName(k.port) : ""} disabled={quiet || !socket || !port} title={port ? port.label + (port.cables.length ? ", connected" : port.mixed ? ", to the mixer" : ", nothing in it") : "What it led to is gone"} aria-label={(k.label || port?.label || "Socket") + (port?.cables.length ? ", connected" : "")} onclick={() => port && socket?.(port)}><span><i></i></span></button>
        {:else}{@render dialling(k, k.type === "switch" ? stop(k, u) : u)}{/if}
        {#if k.label && ["below", "above"].includes(k.at) && k.type !== "label"}<span class="tag" style={typeface(k)}>{k.label}</span>{/if}
        {#if told?.k === k.id && reads(k).length}<span class="told" style:--s={1 / Math.max(0.5, scale)}>{#each reads(k) as r}<span>{r.label} <b>{r.text}</b></span>{/each}</span>{/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .room {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .case {
    position: absolute;
    left: 50%;
    top: 50%;
    color: var(--print);
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .shell {
    position: absolute;
    inset: auto;
    pointer-events: none;
  }
  .part {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
  }
  .part.at-above {
    flex-direction: column-reverse;
  }
  .dead > :not(.tag) {
    opacity: 0.45;
  }
  .tag {
    flex: none;
    max-width: 180%;
    white-space: nowrap;
    text-align: center;
    pointer-events: none;
  }
  .words {
    white-space: pre-wrap;
    pointer-events: none;
  }
  .told {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 6px);
    z-index: 9;
    display: grid;
    gap: 2px;
    padding: 6px 9px;
    font: 500 12px/1.3 var(--ui);
    white-space: nowrap;
    color: #cfccda;
    background: #0b0a10;
    transform: translateX(-50%) scale(var(--s));
    transform-origin: 50% 100%;
    pointer-events: none;
  }
  .told b {
    color: #fff;
  }

  /* Knobs, faders and switches */
  .turner {
    position: relative;
    flex: 1;
    width: 100%;
    min-height: 0;
    cursor: ns-resize;
    touch-action: none;
    border-radius: 6px;
  }
  .turner:focus-visible,
  .push:focus-visible,
  .hole:focus-visible {
    outline: 2px solid var(--print);
    outline-offset: 2px;
  }
  .turner svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .turner line {
    stroke: var(--print);
    stroke-width: 1.8;
    opacity: 0.75;
  }
  .track,
  .arc {
    fill: none;
    stroke: var(--deep);
    stroke-width: 6;
  }
  .arc {
    stroke: var(--light);
    filter: drop-shadow(0 0 3px var(--light));
  }
  .dot {
    fill: var(--deep);
  }
  .dot.here {
    fill: var(--light);
  }
  .t-knob .turner {
    container-type: size;
  }
  .t-switch .turner {
    container-type: size;
  }
  .cap {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 72cqmin;
    height: 72cqmin;
    margin: -36cqmin;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 0 0 5cqmin #0002, inset 0 0 0 6.5cqmin #ffffff30;
  }
  /* The shadow does not turn with the knob. */
  .t-knob .turner::before,
  .is-turn .turner::before {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 80cqmin;
    height: 80cqmin;
    margin: -40cqmin;
    border-radius: 50%;
    background: color-mix(in srgb, var(--c) 45%, #08080a);
    box-shadow: 0 4cqmin 6cqmin #0009, 0 1px 0 #ffffff30;
  }
  .cap i {
    position: absolute;
    left: 46%;
    top: 3%;
    width: 8%;
    height: 40%;
    border-radius: 2px;
    background: var(--hand);
  }
  .cap.metal {
    background: conic-gradient(#0003, #ffffff90 12%, #0002 25%, #ffffff40 37%, #0003 50%, #ffffff90 62%, #0002 75%, #ffffff40 87%, #0003), color-mix(in srgb, var(--c) 70%, #b9bcc4);
    box-shadow: inset 0 0 0 1px #ffffff70, inset 0 0 0 6cqmin #0000001c;
  }
  .cap.pointer {
    background: none;
    box-shadow: none;
  }
  .cap.pointer::before {
    content: "";
    position: absolute;
    left: 28%;
    top: -9%;
    width: 44%;
    height: 118%;
    clip-path: polygon(50% 0, 88% 26%, 100% 78%, 80% 100%, 20% 100%, 0 78%, 12% 26%);
    background: linear-gradient(90deg, color-mix(in srgb, var(--c) 82%, white), var(--c) 45%, color-mix(in srgb, var(--c) 70%, black));
  }
  .cap.pointer i {
    top: -6%;
    height: 52%;
  }
  .cap.ring {
    background: var(--c);
    box-shadow: inset 0 3cqmin 0 #ffffff26, inset 0 -3cqmin 0 #0003;
  }
  .cap.ring i {
    top: 8%;
    width: 9%;
    height: 9%;
    border-radius: 50%;
  }
  .slot {
    position: absolute;
    left: calc(50% - 4px);
    top: 5%;
    width: 8px;
    height: 90%;
    border-radius: 4px;
    background: #0a0a0c;
    box-shadow: inset 0 2px 3px #000, 0 1px 0 #ffffff50;
  }
  .slot.lying {
    left: 5%;
    top: calc(50% - 4px);
    width: 90%;
    height: 8px;
  }
  .sled {
    position: absolute;
    left: 50%;
    width: min(100%, 44px);
    height: 26px;
    border-radius: 4px;
    background: linear-gradient(color-mix(in srgb, var(--c) 78%, white), var(--c) 40%, color-mix(in srgb, var(--c) 72%, black));
    box-shadow: 0 5px 7px #0008, 0 0 0 1px #0005;
    transform: translate(-50%, -50%);
  }
  .sled.lying {
    top: 50%;
    width: 26px;
    height: min(100%, 44px);
  }
  .sled i {
    position: absolute;
    left: 0;
    top: calc(50% - 1.5px);
    width: 100%;
    height: 3px;
    background: var(--hand);
  }
  .sled.lying i {
    left: calc(50% - 1.5px);
    top: 0;
    width: 3px;
    height: 100%;
  }
  .sled.block {
    height: 38px;
    background: repeating-linear-gradient(#0003 0 2px, #0000 2px 6px), var(--c);
  }
  .sled.block.lying {
    width: 38px;
    height: min(100%, 44px);
    background: repeating-linear-gradient(90deg, #0003 0 2px, #0000 2px 6px), var(--c);
  }
  .sled.slim {
    height: 12px;
    border-radius: 2px;
  }
  .sled.slim.lying {
    width: 12px;
    height: min(100%, 44px);
  }
  .sled.slim i {
    background: var(--light);
  }
  .nut {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 70cqmin;
    height: 70cqmin;
    margin: -35cqmin;
    border-radius: 50%;
    background: radial-gradient(circle, #08080a 34%, transparent 36%), conic-gradient(#8d8f96, #e9eaee, #8d8f96, #55575e, #b7b9c0, #f3f4f6, #8d8f96);
    box-shadow: 0 2px 4px #0009;
  }
  .nut i {
    position: absolute;
    left: 32%;
    bottom: 50%;
    width: 36%;
    height: 105%;
    border-radius: 50% 50% 20% 20% / 22% 22% 6% 6%;
    background: linear-gradient(90deg, #7b7d85, #fdfdff 38%, #9a9ca4 70%, #5b5d64);
    transform-origin: 50% 100%;
    transition: transform 70ms;
  }
  .gate {
    position: absolute;
    inset: 8% 22%;
    border-radius: 7px;
    background: #0a0a0c;
    box-shadow: inset 0 2px 4px #000, 0 1px 0 #ffffff50;
  }
  .gate.lying {
    inset: 22% 8%;
  }
  .gate i {
    position: absolute;
    left: 8%;
    width: 84%;
    height: 38%;
    border-radius: 5px;
    background: repeating-linear-gradient(#0004 0 2px, #0000 2px 5px), var(--c);
    transition: top 70ms, left 70ms;
  }
  .gate.lying i {
    left: 0;
    top: 8%;
    width: 38%;
    height: 84%;
    background: repeating-linear-gradient(90deg, #0004 0 2px, #0000 2px 5px), var(--c);
  }

  /* Buttons */
  .push,
  .push:hover:hover {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    width: 100%;
    min-height: 0;
    height: auto;
    padding: 0;
    color: var(--hand);
    background: none;
    /* The face is the button. The buttons of a panel would give it a frame as well. */
    border: 0;
    border-radius: 10px;
    opacity: 1;
    touch-action: none;
  }
  .face {
    position: absolute;
    inset: 0 0 4px;
    border-radius: 9px;
    background: var(--c);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--c) 50%, black), 0 6px 7px #0007, inset 0 1px 0 #ffffff80;
  }
  .push .words {
    position: relative;
    top: -2px;
    line-height: 1.05;
    text-align: center;
  }
  .push:active .face,
  .push[aria-pressed="true"] .face {
    top: 3px;
    bottom: 1px;
    box-shadow: 0 1px 0 color-mix(in srgb, var(--c) 50%, black), inset 0 1px 0 #ffffff50;
  }
  .push[aria-pressed="true"] .face {
    background: var(--light);
    box-shadow: 0 0 14px color-mix(in srgb, var(--light) 70%, transparent), inset 0 1px 0 #ffffff80;
  }
  .is-round .face {
    inset: 0;
    margin: auto;
    height: auto;
    aspect-ratio: 1;
    max-width: 100%;
    max-height: 100%;
    border-radius: 50%;
  }
  .is-lamp .face {
    border-radius: 4px;
    background: linear-gradient(var(--deep) 0 0) 50% 5px / 14px 5px no-repeat, var(--c);
  }
  .is-lamp .push[aria-pressed="true"] .face {
    background: linear-gradient(var(--light) 0 0) 50% 5px / 14px 5px no-repeat, var(--c);
    box-shadow: 0 1px 0 #0008, 0 -4px 12px -2px var(--light);
  }
  .is-foot .push {
    container-type: size;
  }
  .is-foot .face,
  .is-foot .push:active .face,
  .is-foot .push[aria-pressed="true"] .face {
    inset: calc(50% - 46cqmin) calc(50% - 46cqmin);
    border-radius: 50%;
    background: radial-gradient(circle at 42% 34%, #ffffffd0, #ffffff00 34%), radial-gradient(circle, #d7d9de 0 40%, #6c6e76 42% 45%, #b4b6bd 47% 60%, #4c4e55 62% 66%, #8d8f97 68%);
    box-shadow: 0 6px 12px #000a;
  }
  .is-foot .push:active .face {
    scale: 0.95;
  }
  .is-foot.at-in .words {
    top: 0;
    color: #16140f;
  }

  /* Pads and keys */
  .touch {
    position: relative;
    flex: 1;
    width: 100%;
    min-height: 0;
    touch-action: none;
    cursor: pointer;
  }
  .padset {
    display: grid;
    grid-auto-rows: minmax(0, 1fr);
    gap: 7px;
  }
  .pad {
    display: flex;
    align-items: end;
    padding: 6px 8px;
    border-radius: 9px;
    color: var(--hand);
    background: var(--c);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--c) 48%, black), 0 6px 7px #0006, inset 0 2px 0 #ffffff3d;
    pointer-events: none;
  }
  .pad b {
    font: 750 12px var(--mono);
  }
  .is-glow .pad {
    color: #fff;
    background: color-mix(in srgb, var(--c) 26%, #0c0c10);
    box-shadow: inset 0 0 0 2px var(--c), 0 0 9px color-mix(in srgb, var(--c) 50%, transparent);
  }
  .is-tile .pad {
    border-radius: 0;
    box-shadow: inset 0 -4px 0 #0003;
  }
  .pad.lit {
    background: color-mix(in srgb, var(--light) 80%, white);
    box-shadow: 0 0 18px var(--light);
    translate: 0 3px;
  }
  .key {
    position: absolute;
    top: 0;
    bottom: 0;
    display: block;
    padding: 0 1.5px;
    pointer-events: none;
  }
  .key.dark {
    z-index: 1;
    height: 58%;
  }
  .key i {
    display: flex;
    align-items: end;
    justify-content: center;
    width: auto;
    height: calc(100% - 5px);
    padding-bottom: 7px;
    font-style: normal;
    color: #0009;
    background: linear-gradient(color-mix(in srgb, var(--c) 82%, black), var(--c) 18%);
    border-radius: 3px 3px 6px 6px;
    box-shadow: 0 5px 0 color-mix(in srgb, var(--c) 55%, black), inset 0 0 0 1px #0002;
  }
  .key.dark i {
    background: linear-gradient(#050507, #303038 82%, #17171b 84%);
    box-shadow: 0 4px 5px #000a;
  }
  .key small {
    font: 650 10px var(--mono);
  }
  .key.away:not(.dark) i {
    background: linear-gradient(color-mix(in srgb, var(--c) 66%, black), color-mix(in srgb, var(--c) 84%, black) 18%);
  }
  .is-round .key i {
    border-radius: 99px;
  }
  .is-flat .key i {
    border-radius: 0;
    box-shadow: inset 0 0 0 1px #0004;
  }
  .key.lit.lit i {
    background: var(--light);
    height: calc(100% - 2px);
    box-shadow: 0 2px 0 #0008, 0 0 16px var(--light);
  }

  /* Screens, words, sockets and plates */
  .glass {
    flex: 1;
    width: 100%;
    min-height: 0;
    overflow: hidden;
    background: #08080a;
  }
  .is-bezel .glass {
    padding: 8px;
    border-radius: 9px;
    box-shadow: inset 0 0 0 2px #000, inset 0 3px 6px #000, 0 1px 0 #ffffff60;
  }
  .is-flush .glass {
    border-radius: 3px;
  }
  .t-display.is-round .glass {
    padding: 6px;
    border-radius: 50%;
    box-shadow: 0 0 0 4px var(--deep), 0 5px 9px #000a;
  }
  .t-display.is-round .glass :global(canvas) {
    border-radius: 50%;
  }
  .t-label {
    align-items: start;
    justify-content: center;
    color: var(--c);
  }
  .t-label.is-plate {
    align-items: center;
    background: linear-gradient(170deg, #fff5, #0000 45%, #0003), var(--c);
    box-shadow: 0 1px 2px #000a, inset 0 0 0 1px #ffffff50;
  }
  .t-label.is-tape {
    align-items: center;
    background: var(--c);
    clip-path: polygon(0 0, 1.5% 14%, 0 28%, 1.5% 43%, 0 57%, 1.5% 72%, 0 86%, 1.5% 100%, 98.5% 100%, 100% 86%, 98.5% 72%, 100% 57%, 98.5% 43%, 100% 28%, 98.5% 14%, 100% 0);
  }
  .is-plate .words,
  .is-tape .words {
    color: var(--hand);
  }
  .hole,
  .hole:hover:hover {
    display: block;
    flex: 1;
    width: 100%;
    min-height: 0;
    padding: 0;
    background: none;
    opacity: 1;
    container-type: size;
  }
  .hole span {
    position: relative;
    display: block;
    width: 84cqmin;
    height: 84cqmin;
    margin: auto;
    border-radius: 50%;
    background: radial-gradient(circle, #060608 0 36%, #2c2d32 38% 44%, #c9cbd1 46% 56%, #787a82 58% 62%, #a8aab1 64%);
    box-shadow: 0 2px 5px #000a;
  }
  .is-mini .hole span {
    width: 58cqmin;
    height: 58cqmin;
  }
  .hole.plugged i {
    position: absolute;
    inset: 14%;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 32%, #fff8, transparent 40%), var(--light);
    box-shadow: 0 6px 9px #000b;
  }
  .hole.lost span {
    box-shadow: 0 0 0 3px #ffbf78;
  }
  .t-plate .plate {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 8px;
    background: var(--c);
  }
  .is-sunk .plate {
    background: color-mix(in srgb, var(--c) 40%, transparent);
    box-shadow: inset 0 3px 6px #000a, 0 1px 0 #ffffff40;
  }
  .is-line .plate {
    background: none;
    border: 2px solid var(--c);
  }
  .is-stripes .plate {
    border-radius: 0;
    background: repeating-linear-gradient(115deg, var(--c) 0 9px, transparent 9px 18px);
  }
  .is-holes .plate {
    border-radius: 0;
    background: radial-gradient(circle, #060608 0 3px, transparent 3.6px) 0 0 / 12px 12px;
  }
</style>
