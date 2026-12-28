<script lang="ts">
  // The machines of the patch on one table: played together, moved about, and cabled
  // to each other. Everything that is done here is done to the patch itself.
  import { onMount, untrack } from "svelte";
  import { Cable as CableIcon, Expand, LayoutDashboard, LayoutGrid, Maximize, Minus, Octagon, PackageOpen, Plus, Redo2, Shrink, Trash2, Undo2, Unplug, X } from "lucide-svelte";
  import { panel as wire } from "../midi.svelte";
  import type { Hands } from "../panel/hands";
  import { MIXER, find, kindOf, title, type Cable, type Group, type Patch, type Values } from "../patch/graph";
  import { moduleOf } from "../patch/modules";
  import Machine from "../portable/Machine.svelte";
  import Plugs from "../portable/Plugs.svelte";
  import Tray from "../portable/Tray.svelte";
  import type { Draft } from "../portable/drafts";
  import { BLEED } from "../portable/material";
  import { carries, dialsOf, encased, players, says, stepsOf, valueOf, withSteps, hollow, type Dial, type Portable } from "../portable/portable";
  import { groupAt, plugged, portName, portsOf, unplugged, type Port } from "../portable/ports";
  import { FAR, NEAR, STRIP, VIEWS, around, boxOf, isMuted, isSolo, lined, machinesOf, mute, places, solo, type Box, type Look, type Spot } from "./desk";
  let {
    graph, grip, edit, turn, begin, end, at, time, loud, status, undoable, redoable, undo, redo, look, keep, open, inside, toPanel, put, attempt, create, resume, panic, hues,
  }: {
    graph: Patch;
    grip: Hands;
    edit: (next: Patch) => void;
    turn: (node: string, change: Values) => void;
    begin: () => void;
    end: () => void;
    at: (d: Dial) => number;
    time: () => number;
    loud: (id: string) => number;
    status: string;
    undoable: boolean;
    redoable: boolean;
    undo: () => void;
    redo: () => void;
    /** From where the desk was seen last. */
    look?: Look;
    /** Remember it. It is no change to undo. */
    keep: (look: Look) => void;
    /** Large, with its shelf and its designer. */
    open: (id: string) => void;
    /** Its modules in the patch. */
    inside: (id: string) => void;
    toPanel: (id: string) => string | undefined;
    put: (it: Portable) => string;
    attempt: (it: Portable) => void;
    /** Make a new one. */
    create: () => void;
    /** Go on with one that was not finished. */
    resume: (d: Draft) => void;
    /** Silence, now. */
    panic: () => void;
    hues: Record<string, string>;
  } = $props();

  const list = $derived(machinesOf(graph)),
    spots = $derived(places(graph));
  let wide = $state(0),
    tall = $state(0),
    table = $state<HTMLElement>();
  /** One that is being moved or made larger, until it is let go. */
  let loose = $state.raw<{ id: string; spot: Spot }>();
  const spotOf = (g: Group) => (loose?.id === g.id ? loose.spot : spots[g.id]);
  const boxes = $derived(new Map(list.map((g) => [g.id, boxOf(g, spotOf(g))])));

  // --- where it is seen from -----------------------------------------------------------
  // svelte-ignore state_referenced_locally
  let eye = $state.raw<Look>(look ?? { x: 0, y: 0, z: 1 });
  // svelte-ignore state_referenced_locally
  let placed = !!look;
  const px = (x: number) => (x - eye.x) * eye.z + wide / 2,
    py = (y: number) => (y - eye.y) * eye.z + tall / 2,
    there = (u: number, v: number) => ({ x: (u - wide / 2) / eye.z + eye.x, y: (v - tall / 2) / eye.z + eye.y });
  let keeping: ReturnType<typeof setTimeout>;
  function see(next: Look, glide = false) {
    whole = false;
    next = { x: next.x, y: next.y, z: Math.max(FAR, Math.min(NEAR, next.z)) };
    cancelAnimationFrame(gliding);
    clearTimeout(keeping);
    keeping = setTimeout(() => keep({ x: Math.round(next.x), y: Math.round(next.y), z: +next.z.toFixed(3) }), 500);
    if (!glide || matchMedia("(prefers-reduced-motion: reduce)").matches) return void (eye = next);
    const from = eye,
      began = performance.now();
    const step = (now: number) => {
      const u = Math.min(1, (now - began) / 320),
        k = 1 - (1 - u) ** 3,
        z = from.z * (next.z / from.z) ** k;
      eye = u < 1 ? { x: from.x + (next.x - from.x) * k, y: from.y + (next.y - from.y) * k, z } : next;
      if (u < 1) gliding = requestAnimationFrame(step);
    };
    gliding = requestAnimationFrame(step);
  }
  let gliding = 0;
  const onto = (b: Box): Look => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, z: Math.min(1.2, (wide - 130) / b.w, (tall - 90) / b.h) });
  /** Everything is in sight, and stays so when the window changes. */
  let whole = false;
  const all = (glide = true) => { if (list.length && wide) see(onto(around([...boxes.values()])), glide), (whole = true); };
  $effect(() => {
    if (!wide || !tall || placed || !list.length) return;
    placed = true;
    untrack(() => all(false));
  });
  $effect(() => {
    void [wide, tall];
    untrack(() => whole && all(false));
  });
  const nearer = (k: number, u = wide / 2, v = tall / 2) => {
    const z = Math.max(FAR, Math.min(NEAR, eye.z * k)),
      q = there(u, v);
    see({ z, x: q.x - (u - wide / 2) / z, y: q.y - (v - tall / 2) / z });
  };
  /** The one that fills the window, and where the eye was before. */
  let focus = $state.raw<{ id: string; from: Look }>();
  function closer(id: string) {
    if (focus?.id === id) return away();
    focus = { id, from: focus?.from ?? eye };
    chosen = id;
    const b = boxes.get(id)!;
    see(onto({ ...b, y: b.y - STRIP / 2, h: b.h + STRIP / 2 }), true);
  }
  function away() {
    if (!focus) return;
    see(focus.from, true);
    focus = undefined;
  }
  const views = $derived(graph.desk?.views ?? []);
  const viewed = (views: (Look & { name: string })[]) => edit({ ...graph, desk: { ...graph.desk, at: spots, views } });
  function recall(i: number) {
    const v = views[i];
    if (v) (focus = undefined), see(v, true);
  }

  // --- hands on the table ----------------------------------------------------------------
  let chosen = $state("");
  const current = $derived(list.some((g) => g.id === chosen) ? chosen : (list.find((g) => players(graph, g).length)?.id ?? ""));
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch: { gap: number; x: number; y: number; eye: Look } | undefined;
  const local = (e: { clientX: number; clientY: number }) => { const b = table!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  function touch(e: PointerEvent) {
    if (e.button > 1 || (e.target as Element).closest("button, .machine, .cord, .plugs, .pull")) return;
    table!.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
    picked = undefined;
    socket = undefined;
    cancelAnimationFrame(gliding);
    grasp();
  }
  /** What the fingers hold on to: one moves the table, two make it larger too. */
  function grasp() {
    const [a, b] = [...fingers.values()];
    pinch = a && { gap: b ? Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) : 0, x: b ? (a.x + b.x) / 2 : a.x, y: b ? (a.y + b.y) / 2 : a.y, eye };
  }
  function slide(e: PointerEvent) {
    if (!fingers.has(e.pointerId) || !pinch) return;
    fingers.set(e.pointerId, local(e));
    const [a, b] = [...fingers.values()],
      from = pinch,
      x = b ? (a.x + b.x) / 2 : a.x,
      y = b ? (a.y + b.y) / 2 : a.y,
      z = b && from.gap ? Math.max(FAR, Math.min(NEAR, (from.eye.z * Math.hypot(a.x - b.x, a.y - b.y)) / from.gap)) : from.eye.z;
    focus = undefined;
    // What was under the fingers stays under them.
    const qx = (from.x - wide / 2) / from.eye.z + from.eye.x,
      qy = (from.y - tall / 2) / from.eye.z + from.eye.y;
    see({ z, x: qx - (x - wide / 2) / z, y: qy - (y - tall / 2) / z });
  }
  function lift(e: PointerEvent) {
    if (fingers.delete(e.pointerId)) grasp();
  }
  function roll(e: WheelEvent) {
    if ((e.target as Element).closest(".plugs, .pull, aside")) return;
    e.preventDefault();
    const q = local(e),
      by = e.deltaMode ? 24 : 1;
    if (e.ctrlKey || e.metaKey) nearer(Math.exp(-e.deltaY * by * 0.008), q.x, q.y);
    else (focus = undefined), see({ ...eye, x: eye.x + (e.deltaX * by) / eye.z, y: eye.y + (e.deltaY * by) / eye.z });
  }
  $effect(() => {
    if (!table) return;
    const el = table;
    el.addEventListener("wheel", roll, { passive: false });
    return () => el.removeEventListener("wheel", roll);
  });
  // --- one machine moved, or made larger ---------------------------------------------------
  let held: { id: string; pointer: number; x: number; y: number; from: Spot; size: boolean; w: number } | undefined;
  function grab(e: PointerEvent, g: Group, size = false) {
    if (e.button || (e.target as Element).closest("button:not(.corner)")) return;
    e.preventDefault();
    e.stopPropagation();
    chosen = g.id;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    held = { id: g.id, pointer: e.pointerId, x: e.clientX, y: e.clientY, from: spots[g.id], size, w: boxes.get(g.id)!.w };
  }
  function drag(e: PointerEvent) {
    if (held?.pointer !== e.pointerId) return;
    const dx = (e.clientX - held.x) / eye.z,
      dy = (e.clientY - held.y) / eye.z,
      f = held.from;
    if (!loose && Math.hypot(dx, dy) * eye.z < 4) return;
    loose = { id: held.id, spot: held.size ? { ...f, s: Math.max(0.4, Math.min(2, +((f.s * (held.w + dx)) / held.w).toFixed(2))) } : { ...f, x: Math.round((f.x + dx) / 10) * 10, y: Math.round((f.y + dy) / 10) * 10 } };
  }
  function drop(e: PointerEvent, take = true) {
    if (held?.pointer !== e.pointerId) return;
    if (loose && take) edit({ ...graph, desk: { ...graph.desk, at: { ...spots, [loose.id]: loose.spot } } });
    held = loose = undefined;
  }
  function nudge(e: KeyboardEvent, g: Group) {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by || e.target !== e.currentTarget) return;
    e.preventDefault();
    e.stopPropagation();
    const s = spots[g.id], k = e.shiftKey ? 100 : 20;
    edit({ ...graph, desk: { ...graph.desk, at: { ...spots, [g.id]: { ...s, x: s.x + by[0] * k, y: s.y + by[1] * k } } } });
  }

  // --- cables ------------------------------------------------------------------------------
  const color = (kind: Port["kind"]) => ({ sound: hues.sound, notes: hues.notes, clock: hues.rhythm, control: hues.mod })[kind];
  type Jack = { g: Group; port: Port; x: number; y: number; shown: boolean };
  /** All sockets of a machine, also those where something is plugged that the case does not tell of. */
  const every = $derived(new Map(list.map((g) => {
    const has = (id: string) => g.members.includes(id),
      ports = portsOf(graph, g);
    for (const c of graph.cables) {
      if (has(c.from) === has(c.to) || c.to === MIXER) continue;
      const io = has(c.to) ? "in" : "out",
        q = { io, node: has(c.to) ? c.to : c.from, key: has(c.to) ? c.port : "out" } as const,
        there_ = ports.find((p) => portName(p) === portName(q));
      if (there_) continue;
      const kind = { sound: "sound", notes: "notes", rhythm: "clock", mod: "control" }[kindOf(graph, c.from) as string] as Port["kind"] | undefined;
      if (kind) ports.push({ ...q, kind, label: title(find(graph, q.node)!) + (io === "in" && c.port !== "in" ? " " + c.port : ""), cables: graph.cables.filter((k) => (io === "in" ? k.to === c.to && k.port === c.port : k.from === c.from) && has(k.from) !== has(k.to) && k.to !== MIXER) });
    }
    return [g.id, ports] as const;
  })));
  let showing = $state(""),
    socket = $state.raw<{ g: Group; port: Port }>(),
    picked = $state.raw<Cable>(),
    pull = $state.raw<{ g: Group; port: Port; pointer: number; x: number; y: number; far: boolean }>();
  const suits = (g: Group, q: Port) => !!pull?.far && pull.g.id !== g.id && q.io !== pull.port.io && !!plugged(graph, pull.port, q);
  const jacks = $derived.by(() => {
    const out: Jack[] = [];
    for (const g of list) {
      const b = boxes.get(g.id)!;
      for (const io of ["in", "out"] as const) {
        const ports = every.get(g.id)!.filter((q) => q.io === io && (q.kind === "sound" || q.cables.length || showing === g.id || (pull?.g.id === g.id && portName(pull.port) === portName(q)) || suits(g, q))),
          gap = Math.min(40, (b.h * eye.z) / Math.max(1, ports.length));
        ports.forEach((port, i) => out.push({ g, port, shown: showing === g.id || suits(g, port), x: px(io === "in" ? b.x : b.x + b.w) + (io === "in" ? -15 : 15), y: py(b.y + b.h / 2) + (i - (ports.length - 1) / 2) * gap }));
      }
    }
    return out;
  });
  const jackAt = (g: string, name: string) => jacks.find((j) => j.g.id === g && portName(j.port) === name);
  const bend = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const d = Math.max(36, Math.min(190, Math.abs(b.x - a.x) * 0.5 + Math.abs(b.y - a.y) * 0.18)),
      sag = Math.min(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.1);
    return `M${a.x} ${a.y}C${a.x + d} ${a.y + sag} ${b.x - d} ${b.y + sag} ${b.x} ${b.y}`;
  };
  type Cord = { c: Cable; key: string; d: string; kind: Port["kind"]; from: string; to: string; mid: { x: number; y: number }; off?: { x: number; y: number; name: string; back: boolean } };
  const nameOf = (id: string) => { const g = groupAt(graph, id), n = find(graph, id); return g?.look ? g.name : n ? title(n) : ""; };
  /** A cable that comes from a module without a case, or goes to one, ends in the air with a name on it. */
  const cords = $derived.by(() => {
    const out: Cord[] = [];
    for (const c of graph.cables) {
      if (c.to === MIXER) continue;
      const a = groupAt(graph, c.from), b = groupAt(graph, c.to), p = a?.look && jackAt(a.id, `out/${c.from}/out`), q = b?.look && jackAt(b.id, `in/${c.to}/${c.port}`);
      if ((a && a === b) || (!p && !q)) continue;
      const A = p || { x: (q as Jack).x - 70, y: (q as Jack).y + 26 }, B = q || { x: (p as Jack).x + 70, y: (p as Jack).y + 26 };
      out.push({ c, key: [c.from, c.to, c.port].join("/"), d: bend(A, B), kind: ((p || q) as Jack).port.kind, from: nameOf(c.from), to: nameOf(c.to), mid: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, ...(p && q ? {} : { off: { ...(p ? B : A), name: nameOf(p ? c.to : c.from), back: !p } }) });
    }
    return out;
  });
  function seize(e: PointerEvent, j: Jack) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pull = { g: j.g, port: j.port, pointer: e.pointerId, ...local(e), far: false };
  }
  function draw(e: PointerEvent) {
    if (pull?.pointer !== e.pointerId) return;
    const q = local(e);
    pull = { ...pull, ...q, far: pull.far || Math.hypot(q.x - pull.x, q.y - pull.y) > 6 };
  }
  function plug(e: PointerEvent, take = true) {
    if (pull?.pointer !== e.pointerId) return;
    const from = pull;
    if (!take) return void (pull = undefined);
    if (!from.far) {
      pull = undefined;
      picked = undefined;
      socket = socket && portName(socket.port) === portName(from.port) ? undefined : { g: from.g, port: from.port };
      return;
    }
    const q = local(e),
      near = jacks.filter((j) => j.g.id !== from.g.id && j.port.io !== from.port.io).map((j) => ({ j, d: Math.hypot(j.x - q.x, j.y - q.y) })).filter((k) => k.d < 30).sort((a, b) => a.d - b.d)[0]?.j,
      over = list.find((g) => { const b = boxes.get(g.id)!; return g.id !== from.g.id && q.x > px(b.x) && q.x < px(b.x + b.w) && q.y > py(b.y) - STRIP && q.y < py(b.y + b.h); }),
      rank = (p: Port) => (p.kind === from.port.kind ? 0 : 1),
      to = near ?? (over && every.get(over.id)!.filter((p) => p.io !== from.port.io && plugged(graph, from.port, p)).sort((a, b) => rank(a) - rank(b)).map((port) => ({ g: over, port }))[0]);
    pull = undefined;
    if (!to) return over ? tell(round(from.g, over, from.port.io === "out") ? CIRCLE : `Nothing in ${over.name} takes ${from.port.kind === "sound" ? "a sound" : from.port.kind === "clock" ? "strikes" : from.port.kind === "notes" ? "notes" : "a movement"}.`) : undefined;
    const next = plugged(graph, from.port, to.port);
    if (!next) return tell(round(from.g, to.g, from.port.io === "out") ? CIRCLE : "Those two do not go together.");
    edit(next);
    const [a, b] = from.port.io === "out" ? [from, to] : [to, from];
    tell(`${a.g.name} goes into ${b.g.name}.`);
  }
  const CIRCLE = "That would go round in a circle and grow louder and louder, so it cannot be done. Pull out the cable that goes the other way first.";
  /** Whether the second one already leads to the first. */
  function round(a: Group, b: Group, forth: boolean) {
    const [from, to] = forth ? [a, b] : [b, a],
      seen = new Set(to.members), todo = [...to.members];
    while (todo.length) { const id = todo.pop()!; for (const c of graph.cables) if (c.from === id && !seen.has(c.to)) (seen.add(c.to), todo.push(c.to)); }
    return from.members.some((id) => seen.has(id));
  }

  // --- the rest ------------------------------------------------------------------------------
  let notice = $state(""),
    noticed: ReturnType<typeof setTimeout>,
    adding = $state(false),
    more = $state("");
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 6000);
  }
  function add(it: Portable) {
    const id = put(it);
    chosen = id;
    requestAnimationFrame(() => all());
    tell(`${it.name} is on the desk, and in the mixer.`);
  }
  function remove(g: Group) {
    let next = graph;
    // What went through it is heard by itself again.
    for (const c of graph.cables) if (g.members.includes(c.to) && !g.members.includes(c.from) && c.port === "in") next = unplugged(next, c);
    const gone = new Set(g.members);
    edit({ ...next, nodes: next.nodes.filter((n) => !gone.has(n.id)), cables: next.cables.filter((c) => !gone.has(c.from) && !gone.has(c.to)) });
    more = "";
    tell(`${g.name} is gone from the patch. Undo brings it back.`);
  }
  /** Instruments in the patch that have no case, each with what belongs to it. */
  const bare = $derived.by(() => {
    const seen = new Set<string>(list.flatMap((g) => g.members)),
      out: { name: string; ids: string[] }[] = [];
    for (const n of graph.nodes) {
      if (seen.has(n.id) || n.id === MIXER || moduleOf(n).out !== "sound") continue;
      const ids = [n.id];
      seen.add(n.id);
      for (let i = 0; i < ids.length; i++)
        for (const c of graph.cables) {
          const k = c.from === ids[i] ? c.to : c.to === ids[i] ? c.from : "", m = k && find(graph, k);
          if (m && !seen.has(k) && k !== MIXER && m.type !== "master" && m.type !== "macro" && !["image", "none"].includes(moduleOf(m).out)) (seen.add(k), ids.push(k));
        }
      if (carries(graph, ids)) out.push({ name: title(n), ids });
    }
    return out;
  });
  function encase(b: { name: string; ids: string[] }) {
    const made = encased(graph, b.ids, b.name);
    if (!made) return tell("It hangs together with too much else to stand by itself. Choose its modules in Patch, and press Portable.");
    edit(made.patch);
    requestAnimationFrame(() => all());
  }
  const devices: Record<string, Machine | undefined> = {},
    lamps: Record<string, HTMLElement | undefined> = {};
  /** Those that have been seen. They stay, so that a note that is held goes on when it is out of sight. */
  let met = $state.raw(new Set<string>());
  $effect(() => {
    const now = list.filter((g) => { const b = boxes.get(g.id)!; return wide && px(b.x) < wide + 80 && px(b.x + b.w) > -80 && py(b.y) < tall + 80 && py(b.y + b.h) > -80; }).map((g) => g.id);
    untrack(() => { if (now.some((id) => !met.has(id))) met = new Set([...met, ...now]); });
  });
  onMount(() => {
    const was = wire.note;
    wire.note = (n, force) => (devices[current] ? (devices[current]!.note(n, force), true) : false);
    const blink = setInterval(() => { for (const g of list) lamps[g.id]?.style.setProperty("--loud", String(Math.min(1, loud(g.id) * 2.4).toFixed(2))); }, 60);
    return () => {
      wire.note = was;
      clearInterval(blink);
      clearTimeout(noticed);
      clearTimeout(keeping);
      cancelAnimationFrame(gliding);
      if (placed) keep({ x: Math.round(eye.x), y: Math.round(eye.y), z: +eye.z.toFixed(3) });
      grip.panic();
    };
  });
  function keys(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, select, textarea, dialog, .paper") || document.querySelector("dialog[open], .paper")) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z") return e.preventDefault(), void ((e.shiftKey ? redoable : undoable) && (e.shiftKey ? redo : undo)());
    if (mod || e.altKey) return;
    if (e.key === "Escape") {
      if (pull) pull = undefined;
      else if (more) more = "";
      else if (socket) socket = undefined;
      else if (picked) picked = undefined;
      else if (showing) showing = "";
      else if (focus) away();
      else if (adding) adding = false;
      else return;
      e.preventDefault();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (picked) e.preventDefault(), edit(unplugged(graph, picked)), (picked = undefined);
    } else if (e.key === "0") all();
    else if (/^[1-8]$/.test(e.key)) recall(+e.key - 1);
  }
  const small = $derived(wide < 760);
</script>

<svelte:window onkeydown={keys} />
<section class="bench" aria-label="Desk">
  <div class="tools">
    <button class="add" aria-pressed={adding} onclick={() => (adding = !adding)}><Plus />Machine</button>
    <button title="Undo" aria-label="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button title="Redo" aria-label="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    <span class="gap"></span>
    {#each views as v, i (i)}
      <span class="view"><button title={`Go to ${v.name} (${i + 1})`} onclick={() => recall(i)}>{v.name}</button><button class="gone" aria-label={`Forget ${v.name}`} title={`Forget ${v.name}`} onclick={() => viewed(views.filter((_, k) => k !== i))}><X /></button></span>
    {/each}
    {#if list.length && views.length < VIEWS}<button title="Remember what is seen now, to go back to it with a press or a number key" onclick={() => viewed([...views, { ...eye, name: focus ? list.find((g) => g.id === focus!.id)!.name : "View " + (views.length + 1) }])}><Plus />{small ? "" : "Keep this "}view</button>{/if}
    <span class="grow"></span>
    <button title="Stand them side by side again" aria-label="Line up" disabled={!list.length} onclick={() => { edit(lined(graph)); requestAnimationFrame(() => all()); }}><LayoutGrid />{#if !small}Line up{/if}</button>
    <button title="See everything (0)" aria-label="See everything" disabled={!list.length} onclick={() => ((focus = undefined), all())}><Maximize />{#if !small}Fit{/if}</button>
    <button aria-label="Further away" title="Further away" onclick={() => nearer(1 / 1.25)}><Minus /></button><small class="near">{Math.round(eye.z * 100)}%</small><button aria-label="Nearer" title="Nearer" onclick={() => nearer(1.25)}><Plus /></button>
    <button class="panic" title="Stop the song and every note that sounds" onclick={() => (panic(), tell("Everything is silent."))}><Octagon />Panic</button>
  </div>
  <div class="floor">
    {#if adding}<Tray {add} {attempt} {create} {resume} close={() => (adding = false)} over={(e) => { const b = table!.getBoundingClientRect(); return !!e && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom; }}
      drop={(it, e) => { const q = local(e), to = there(q.x, q.y), id = put(it); chosen = id; requestAnimationFrame(() => { const g = list.find((k) => k.id === id); if (g) { const b = boxes.get(id)!; edit({ ...graph, desk: { ...graph.desk, at: { ...spots, [id]: { x: Math.round(to.x - b.w / 2), y: Math.round(to.y - b.h / 2), s: 1 } } } }); } }); }} />{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class={["table", { pulling: pull?.far }]} bind:this={table} bind:clientWidth={wide} bind:clientHeight={tall} style:--grid={80 * eye.z + "px"} style:--gx={px(0) + "px"} style:--gy={py(0) + "px"} onpointerdown={touch} onpointermove={slide} onpointerup={lift} onpointercancel={lift}>
      {#each list as g (g.id)}
        {const b = $derived(boxes.get(g.id)!)}
        {const w = $derived(b.w * eye.z)}
        {const h = $derived(b.h * eye.z)}
        {const quiet = $derived(isMuted(graph, g))}
        {const alone = $derived(isSolo(graph, g))}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class={["machine", { chosen: current === g.id, quiet }]} data-machine={g.name} style:left={px(b.x) + "px"} style:top={py(b.y) + "px"} style:width={w + "px"} style:height={h + "px"} onpointerdowncapture={() => (chosen = g.id)}>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
          <div class="strip" role="group" aria-label={`${g.name}. The arrow keys move it`} tabindex="0" onkeydown={(e) => nudge(e, g)} onpointerdown={(e) => grab(e, g)} onpointermove={drag} onpointerup={(e) => drop(e)} onpointercancel={(e) => drop(e, false)} ondblclick={(e) => !(e.target as Element).closest("button") && closer(g.id)}>
            <span class="lamp" bind:this={lamps[g.id]}></span>{#if w > 230}<b>{g.name}</b>{/if}
            <span class="grow"></span>
            <button class="m" aria-pressed={quiet} aria-label={`Mute ${g.name}`} title="Mute" onclick={() => edit(mute(graph, g, !quiet))}>M</button>
            <button class="s" aria-pressed={alone} aria-label={`Solo ${g.name}`} title="Hear only this one" onclick={() => edit(solo(graph, g, !alone))}>S</button>
            <button aria-pressed={showing === g.id} aria-label={`Sockets of ${g.name}`} title="Every way in and out of it" onclick={() => (showing = showing === g.id ? "" : g.id)}><CableIcon /></button>
            {#if w > 300}<button aria-label={focus?.id === g.id ? "Back to the desk" : `Closer to ${g.name}`} title={focus?.id === g.id ? "Back to where you were" : "Fill the window with it"} onclick={() => closer(g.id)}>{#if focus?.id === g.id}<Shrink />{:else}<Expand />{/if}</button>{/if}
            <button class="dots" aria-expanded={more === g.id} aria-label={`More about ${g.name}`} title="More" onclick={() => (more = more === g.id ? "" : g.id)}>⋯</button>
            {#if more === g.id}<div class="pull">
              <button onclick={() => open(g.id)}><Expand />Open it large, or design it</button>
              <button onclick={() => inside(g.id)}><PackageOpen />See its modules in Patch</button>
              {#if hollow(graph, g)}<button onclick={() => (edit(withSteps(graph, g)), (more = ""))}><Plus />Give it steps</button>{/if}
              <button onclick={() => (tell(toPanel(g.id) ?? ""), (more = ""))}><LayoutDashboard />Put it on the panel</button>
              <button onclick={() => remove(g)}><Trash2 />Take it off the desk</button>
            </div>{/if}
          </div>
          <div class="body" style:inset={-BLEED * (w / (g.look?.case?.w ?? 1e9)) + "px"}>
            {#if met.has(g.id)}
              <Machine bind:this={devices[g.id]} p={graph} {g} hands={grip} dials={dialsOf(graph, g)} turn={(d, u) => turn(d.node, { [d.key]: valueOf(d, u) })} {at} says={(d, u) => says(d, valueOf(d, u))} {begin} {end} {time} loud={() => loud(g.id)}
                write={(change, node) => { const id = node ?? stepsOf(graph, g)?.id; if (!id) return; if (!node) begin(); turn(id, change); if (!node) end(); }}
                socket={(port) => ((picked = undefined), (socket = { g, port }))} typing={current === g.id} />
            {/if}
          </div>
          <button class="corner" aria-label={`Size of ${g.name}`} title="Drag to make it larger or smaller" onpointerdown={(e) => grab(e, g, true)} onpointermove={drag} onpointerup={(e) => drop(e)} onpointercancel={(e) => drop(e, false)}></button>
        </div>
      {/each}
      <svg class="cords" width={wide} height={tall}>
        {#each cords as k (k.key)}
          <g class={["cord", { on: picked && k.c === picked, playing: status === "Playing" }]} style:--hue={color(k.kind)}>
            <path class="under" d={k.d} /><path class="line" d={k.d} /><path class="flow" d={k.d} />
            <path class="hit" d={k.d} role="button" tabindex="0" aria-label={`Cable from ${k.from} to ${k.to}, ${k.kind}`} onpointerdown={(e) => (e.stopPropagation(), (socket = undefined), (picked = picked === k.c ? undefined : k.c))} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") (e.preventDefault(), (picked = k.c)); }} />
          </g>
        {/each}
        {#if pull?.far}{const from = $derived(jackAt(pull.g.id, portName(pull.port)))}{#if from}<path class="line" style:stroke={color(pull.port.kind)} d={pull.port.io === "out" ? bend(from, pull) : bend(pull, from)} />{/if}{/if}
      </svg>
      {#each cords.filter((k) => k.off) as k (k.key)}<span class={["loose", { back: k.off!.back }]} style:left={k.off!.x + "px"} style:top={k.off!.y + "px"}>{k.off!.name}</span>{/each}
      {#each jacks as j (j.g.id + portName(j.port))}
        <button class={["jack", j.port.io, { full: j.port.cables.length, mixed: j.port.mixed, fits: suits(j.g, j.port), named: j.shown }]} data-jack={`${j.g.name}/${j.port.io}/${j.port.kind}`} style:left={j.x + "px"} style:top={j.y + "px"} style:--hue={color(j.port.kind)}
          aria-label={`${j.g.name}, ${j.port.label}${j.port.cables.length ? ", in use" : j.port.mixed ? ", to the mixer" : ""}`} title={`${j.port.label}${j.port.mixed ? ", to the mixer" : ""}. Press to choose, or drag to another machine`} onpointerdown={(e) => seize(e, j)} onpointermove={draw} onpointerup={(e) => plug(e)} onpointercancel={(e) => plug(e, false)} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") (e.preventDefault(), (socket = { g: j.g, port: j.port })); }}><i></i>{#if j.shown}<span>{j.port.label}</span>{/if}</button>
      {/each}
      {#if picked}{const k = $derived(cords.find((a) => a.c === picked))}{#if k}<div class="pull at" style:left={Math.max(130, Math.min(wide - 130, k.mid.x)) + "px"} style:top={Math.max(20, Math.min(tall - 90, k.mid.y + 18)) + "px"}><small>{k.from} → {k.to}</small><button onclick={() => (edit(unplugged(graph, k.c)), (picked = undefined))}><Unplug />Pull it out</button></div>{/if}{/if}
      {#if socket}{const g = $derived(list.find((k) => k.id === socket!.g.id))}{#if g}<Plugs p={graph} {g} port={socket.port} {edit} close={() => (socket = undefined)} />{/if}{/if}
      {#if !list.length}
        <div class="empty">
          <h2>An empty desk</h2>
          <p>Put a few machines on it and play them together. What you do here is in the patch as well.</p>
          <button class="strong" onclick={() => (adding = true)}><Plus />Put a machine on it</button>
        </div>
      {/if}
      {#if bare.length && !focus}<div class="bare"><small>In the patch, without a case</small>{#each bare.slice(0, 4) as b (b.ids[0])}<button title="Give it a case, so that it can stand here" onclick={() => encase(b)}><Plus />{b.name}</button>{/each}</div>{/if}
      {#if notice}<p class="notice" role="status">{notice}</p>
      {:else if status === "Paused"}<p class="notice">The song is paused, and the keys with it. Press Play or Stop above.</p>{/if}
    </div>
  </div>
</section>

<style>
  .bench {
    position: absolute;
    inset: 0;
    z-index: 25;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    font: 12px var(--ui);
  }
  .tools {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
    height: 46px;
    padding: 0 10px 0 0;
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tools > button,
  .view {
    flex: none;
  }
  .add {
    height: 100%;
    padding: 0 16px;
    border-right: 1px solid var(--line);
    font-weight: 650;
    color: var(--ink);
  }
  .add[aria-pressed="true"] {
    background: var(--ink);
    color: var(--bg);
  }
  .gap {
    width: 8px;
  }
  .grow {
    flex: 1;
  }
  .view {
    display: flex;
    border: 1px solid var(--line);
  }
  .view .gone {
    padding: 4px;
    color: var(--faint);
  }
  .near {
    width: 40px;
    text-align: center;
    color: var(--sub);
    font: 11px var(--mono);
  }
  .panic {
    margin-left: 8px;
    border: 1px solid var(--edge);
    color: var(--bad);
  }
  .floor {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .table {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    background:
      radial-gradient(circle at 50% 30%, #1d1c22, transparent 70%),
      linear-gradient(#ffffff09 1px, transparent 1px) var(--gx) var(--gy) / var(--grid) var(--grid),
      linear-gradient(90deg, #ffffff09 1px, transparent 1px) var(--gx) var(--gy) / var(--grid) var(--grid),
      #101014;
  }
  .table:active {
    cursor: grabbing;
  }
  .machine {
    position: absolute;
    cursor: default;
  }
  .body {
    position: absolute;
  }
  .quiet .body {
    opacity: 0.45;
  }
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    bottom: calc(100% + 6px);
    display: flex;
    align-items: center;
    gap: 1px;
    height: 38px;
    min-width: 184px;
    padding: 0 0 0 9px;
    color: var(--sub);
    border: 1px solid transparent;
    cursor: move;
    touch-action: none;
    z-index: 4;
  }
  .chosen > .strip {
    color: var(--ink);
    background: #0b0b0dcc;
    border-color: var(--edge);
  }
  .strip b {
    overflow: hidden;
    margin-left: 8px;
    font: 750 14px/1.2 var(--display);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .strip > button {
    flex: none;
    display: grid;
    place-items: center;
    width: 34px;
    height: 36px;
    padding: 0;
    font: 650 12px var(--mono);
  }
  .m[aria-pressed="true"] {
    color: #0b0b0d;
    background: var(--warn);
  }
  .s[aria-pressed="true"],
  .strip [aria-label^="Sockets"][aria-pressed="true"] {
    color: #0b0b0d;
    background: var(--accent);
  }
  .lamp {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--good) calc(var(--loud, 0) * 100%), #3a3a42);
  }
  .corner {
    position: absolute;
    right: -14px;
    bottom: -14px;
    width: 28px;
    height: 28px;
    padding: 0;
    background: none;
    cursor: nwse-resize;
    touch-action: none;
  }
  .corner::after {
    content: "";
    position: absolute;
    right: 8px;
    bottom: 8px;
    width: 9px;
    height: 9px;
    border: solid var(--sub);
    border-width: 0 2px 2px 0;
  }
  .cords {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .cords path {
    fill: none;
    stroke-linecap: round;
  }
  .under {
    stroke: #000a;
    stroke-width: 9;
  }
  .line {
    stroke: var(--hue);
    stroke-width: 5;
  }
  .flow {
    stroke: #fffc;
    stroke-width: 2;
    stroke-dasharray: 1 15;
  }
  .playing .flow {
    animation: flow 0.9s linear infinite;
  }
  @keyframes flow {
    to {
      stroke-dashoffset: -16;
    }
  }
  .on .line {
    stroke: var(--ink);
  }
  .hit {
    stroke: transparent;
    stroke-width: 24;
    pointer-events: stroke;
    cursor: pointer;
    outline: none;
  }
  .hit:focus-visible {
    stroke: #fff3;
  }
  .jack {
    position: absolute;
    width: 36px;
    height: 36px;
    padding: 0;
    translate: -50% -50%;
    background: none;
    cursor: crosshair;
    touch-action: none;
    z-index: 3;
  }
  .jack:hover:hover {
    background: none;
  }
  .jack i {
    position: absolute;
    left: 8px;
    top: 8px;
    width: 20px;
    height: 20px;
    border: 4px solid var(--hue);
    border-radius: 50%;
    background: #08080a;
  }
  .jack.full i {
    background: var(--hue);
  }
  .jack.mixed:not(.full) i {
    background: radial-gradient(circle, var(--hue) 38%, #08080a 44%);
  }
  .jack.fits i {
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--hue) 40%, transparent);
  }
  .jack span,
  .loose {
    position: absolute;
    padding: 3px 7px;
    font: 11px var(--ui);
    white-space: nowrap;
    color: var(--ink);
    background: #0b0b0dee;
    border: 1px solid var(--edge);
    pointer-events: none;
  }
  .jack.in span {
    right: 34px;
  }
  .jack.out span {
    left: 34px;
  }
  .loose {
    translate: 0 -50%;
    color: var(--soft);
  }
  .loose.back {
    translate: -100% -50%;
  }
  .pull {
    position: absolute;
    right: 0;
    top: 100%;
    z-index: 6;
    display: grid;
    padding: 5px;
    border: 1px solid var(--edge);
    background: var(--panel);
    cursor: default;
  }
  .pull.at {
    right: auto;
    translate: -50% 0;
  }
  .pull button {
    display: flex;
    justify-content: start;
    gap: 10px;
    width: 100%;
    height: auto;
    padding: 9px 12px;
    font: 12px var(--ui);
    white-space: nowrap;
  }
  .pull small {
    padding: 5px 12px;
    color: var(--sub);
  }
  .empty {
    position: absolute;
    left: 50%;
    top: 42%;
    display: grid;
    justify-items: center;
    gap: 12px;
    width: min(420px, 90%);
    translate: -50% -50%;
    text-align: center;
    color: var(--soft);
    line-height: 1.5;
  }
  .empty h2 {
    font: 800 30px/1.1 var(--display);
    color: var(--ink);
  }
  .strong,
  .strong:hover:hover {
    padding: 12px 18px;
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
  .bare {
    position: absolute;
    left: 12px;
    bottom: 12px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    color: var(--sub);
  }
  .bare button {
    border: 1px solid var(--edge);
    background: var(--panel);
  }
  .notice {
    position: absolute;
    left: 50%;
    top: 12px;
    max-width: min(560px, 90%);
    padding: 9px 14px;
    translate: -50% 0;
    line-height: 1.45;
    background: var(--panel);
    border: 1px solid var(--edge);
    z-index: 7;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .playing .flow {
      animation: none;
    }
  }
</style>
