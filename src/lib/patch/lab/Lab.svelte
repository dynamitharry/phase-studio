<script lang="ts">
  // Shader Lab: the inside of a Shader module. A graph on the left, or its
  // GLSL, and the picture it makes on the right, for as long as you work.
  import { askSure } from "../../question.svelte";
  import { onMount } from "svelte";
  import { ArrowLeft, BookmarkPlus, Braces, CopyPlus, Dices, Download, Eraser, Eye, LayoutGrid, Maximize, Maximize2, Plus, Redo2, Trash2, Undo2, WandSparkles, Workflow, X } from "lucide-svelte";
  import { yours } from "$lib/weave";
  import { card, compiled, retry, verdictOf, type Verdict } from "$lib/shaders";
  import Code from "./Code.svelte";
  import Num from "./Num.svelte";
  import { families, kindFor, kindOf, offers, sorts, CUSTOM, OUTPUT, PARAM, type In, type Offer, type Sort } from "./kinds";
  import Gallery from "./Gallery.svelte";
  import { parsed } from "./custom";
  import { keep, waits } from "./shelf";
  import { exportedGlsl, offered, textsOf } from "./host";
  import {
    FACE, MOST_NODES, MOST_PARAMS, OPT, ROW, TOP, WIDE, conversion, copies, exposed, firstCode, fresh, high, inSort, into, joined, mentions, node, outSort,
    tidied, trouble, withParam, without, withoutParam, written, recoded, varied, type Lab, type LabCable, type LabNode, type LabParam, type Stop,
  } from "./shader";

  let {
    id, lab, values, driven, fed, images, camera, playing, resting, undoable, redoable,
    set, turn, begin, end, typed, undo, redo, close, turnCamera, chooseImage,
  }: {
    /** The module in Patch. */
    id: string;
    lab: Lab;
    values: Record<string, any>;
    /** What moves each knob from Patch, by name. */
    driven: Record<string, string>;
    /** The picture sockets that something is connected to. */
    fed: string[];
    images: string[];
    camera: string;
    playing: boolean;
    /** Something else fills the screen, so nothing is painted here. */
    resting: boolean;
    undoable: boolean;
    redoable: boolean;
    set: (lab: Lab) => void;
    turn: (key: string, v: number) => void;
    begin: () => void;
    end: () => void;
    /** Typing is one long step to undo, and not one for every letter. */
    typed: (lab: Lab | undefined) => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    turnCamera: () => void;
    chooseImage: (done: (name: string) => void) => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let tab = $state<"graph" | "code">(lab.mode),
    wide = $state(false),
    notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 4600);
  }
  /** One change that can be undone. */
  function once(next: Lab | undefined) {
    if (!next || next === lab) return;
    begin();
    set(next);
    end();
  }
  const out = $derived(written(lab));
  const change = (n: LabNode, more: Record<string, any>) => set({ ...lab, nodes: lab.nodes.map((k) => (k.id === n.id ? { ...k, values: { ...k.values, ...more } } : k)) });

  // --- view ------------------------------------------------------------------
  let stage = $state<HTMLElement>(),
    room = $state.raw({ w: 800, h: 600 }),
    view = $state.raw({ x: 0, y: 0, z: 1 });
  let picked = $state.raw<string[]>([]),
    cut = $state.raw<LabCable>(),
    solo = $state("");
  const clampZ = (z: number) => Math.max(0.2, Math.min(2, z));
  function zoom(by: number, x = room.w / 2, y = room.h / 2) {
    const z = clampZ(view.z * by),
      k = z / view.z;
    view = { z, x: x - (x - view.x) * k, y: y - (y - view.y) * k };
  }
  function fit(ids?: string[]) {
    const list = lab.nodes.filter((n) => !ids?.length || ids.includes(n.id));
    const x = Math.min(...list.map((n) => n.x)),
      y = Math.min(...list.map((n) => n.y)),
      w = Math.max(...list.map((n) => n.x + WIDE)) - x,
      h = Math.max(...list.map((n) => n.y + high(n))) - y;
    const z = clampZ(Math.min(1, (room.w - 60) / w, (room.h - 60) / h));
    view = { z, x: (room.w - w * z) / 2 - x * z, y: (room.h - h * z) / 2 - y * z };
  }
  const local = (e: { clientX: number; clientY: number }) => {
    const b = stage!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const world = (q: { x: number; y: number }) => ({ x: (q.x - view.x) / view.z, y: (q.y - view.y) / view.z });
  $effect(() => {
    if (!stage) return;
    const el = stage;
    let first = true;
    const watch = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      room = { w: el.clientWidth, h: el.clientHeight };
      if (first) fit();
      first = false;
    });
    watch.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const q = local(e);
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)), q.x, q.y);
      else view = { ...view, x: view.x - e.deltaX, y: view.y - e.deltaY };
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => (watch.disconnect(), el.removeEventListener("wheel", wheel));
  });

  // --- gestures ---------------------------------------------------------------
  // Two fingers own everything until both are lifted, so that no drag wakes up again
  // from where it began when one of them goes first.
  const touches = new Map<number, { x: number; y: number }>();
  let pinched = false,
    pinch = 0;
  function finger(e: PointerEvent) {
    if (e.pointerType !== "touch") return;
    touches.set(e.pointerId, local(e));
    pinch = 0;
    if (touches.size === 1) pinched = false;
    else (pinched = true), e.stopPropagation();
  }
  function fingers(e: PointerEvent) {
    if (!touches.has(e.pointerId)) return;
    const old = [...touches.values()];
    touches.set(e.pointerId, local(e));
    if (touches.size !== 2) return;
    const [a, b] = [...touches.values()],
      [c, d] = old,
      x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2,
      apart = Math.hypot(a.x - b.x, a.y - b.y);
    view = { ...view, x: view.x + x - (c.x + d.x) / 2, y: view.y + y - (c.y + d.y) / 2 };
    if (pinch) zoom(apart / pinch, x, y);
    pinch = apart;
  }
  const lift = (e: PointerEvent) => (touches.delete(e.pointerId), (pinch = 0));
  function drag(e: PointerEvent, moved: (dx: number, dy: number, e: PointerEvent) => void, done?: (moved: boolean, cancelled: boolean) => void) {
    const { clientX: x, clientY: y, pointerId, pointerType } = e;
    let went = false;
    const broken = () => pointerType === "touch" && pinched;
    const go = (m: PointerEvent) => {
      if (m.pointerId !== pointerId || broken()) return;
      if (!went && Math.hypot(m.clientX - x, m.clientY - y) < 4) return;
      went = true;
      moved(m.clientX - x, m.clientY - y, m);
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      done?.(went, broken() || m.type === "pointercancel");
    };
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }
  let marquee = $state.raw<{ x: number; y: number; w: number; h: number }>();
  let press: ReturnType<typeof setTimeout>;
  function ground(e: PointerEvent) {
    if (e.button || !(e.target as Element).closest(".ground") || (e.target as Element).closest(".node, .wire")) return;
    stage!.focus({ preventScroll: true });
    adding = undefined;
    const q = local(e),
      from = view;
    if (e.shiftKey) {
      drag(e, (dx, dy) => {
        marquee = { x: Math.min(q.x, q.x + dx), y: Math.min(q.y, q.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
        const a = world(marquee), w = marquee.w / view.z, h = marquee.h / view.z;
        picked = lab.nodes.filter((n) => n.x < a.x + w && n.x + WIDE > a.x && n.y < a.y + h && n.y + high(n) > a.y).map((n) => n.id);
      }, () => (marquee = undefined));
      return;
    }
    clearTimeout(press);
    if (e.pointerType === "touch") press = setTimeout(() => !pinched && touches.size === 1 && open(q), 520);
    drag(e, (dx, dy) => (clearTimeout(press), (view = { ...view, x: from.x + dx, y: from.y + dy })), (went, off) => {
      clearTimeout(press);
      if (!went && !off) (picked = []), (cut = undefined);
    });
  }
  function carry(e: PointerEvent, n: LabNode) {
    if (e.button) return;
    e.stopPropagation();
    stage!.focus({ preventScroll: true });
    cut = undefined;
    const had = picked.includes(n.id);
    if (e.shiftKey) return void (picked = had ? picked.filter((k) => k !== n.id) : [...picked, n.id]);
    if (!had) picked = [n.id];
    const from = lab,
      ids = picked;
    begin();
    drag(e, (dx, dy) => {
      const x = Math.round(dx / view.z / 4) * 4, y = Math.round(dy / view.z / 4) * 4;
      set({ ...from, nodes: from.nodes.map((k) => (ids.includes(k.id) ? { ...k, x: k.x + x, y: k.y + y } : k)) });
    }, (went) => {
      end();
      if (!went && had) picked = [n.id];
    });
  }
  /** A drag on the picture of a node: a shape follows the finger, anything else turns two values. */
  function grab(e: PointerEvent, n: LabNode) {
    const k = kindFor(n)!;
    if (e.button || e.shiftKey || (!k.centre && !k.drag)) return carry(e, n);
    e.stopPropagation();
    stage!.focus({ preventScroll: true });
    cut = undefined;
    picked = [n.id];
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      at = (m: PointerEvent) => [((m.clientX - b.left) * 2 - b.width) / b.height, (b.height - (m.clientY - b.top) * 2) / b.height],
      was = n.values,
      from = at(e),
      free = (key: string) => !into(lab, n.id, key).length;
    begin();
    if (k.centre) {
      const c = was[k.centre] as [number, number];
      // From the rim it grows. From within it moves.
      const sizing = k.size && free(k.size) && (Math.hypot(from[0] - c[0], from[1] - c[1]) > was[k.size] * 0.72 || !free(k.centre));
      drag(e, (_x, _y, m) => {
        const [x, y] = at(m);
        if (sizing) {
          const i = k.ins.find((a) => a.key === k.size)!;
          change(n, { [k.size!]: +Math.max(i.min!, Math.min(i.max!, was[k.size!] + Math.hypot(x - c[0], y - c[1]) - Math.hypot(from[0] - c[0], from[1] - c[1]))).toFixed(3) });
        } else if (free(k.centre!)) {
          change(n, { [k.centre!]: [+(c[0] + (x - from[0])).toFixed(3), +(c[1] + (y - from[1])).toFixed(3)] });
        }
      }, end);
      return;
    }
    const [a, d] = k.drag!.map((key) => k.ins.find((i) => i.key === key)!);
    drag(e, (_x, _y, m) => {
      const [x, y] = at(m);
      const put = (i: In, by: number) => +Math.max(i.min!, Math.min(i.max!, Math.round((was[i.key] + by * (i.max! - i.min!) * 0.3) / i.step!) * i.step!)).toFixed(4);
      if (a === d) return free(a.key) && change(n, { [a.key]: put(a, x - from[0] + y - from[1]) });
      change(n, { ...(free(a.key) ? { [a.key]: put(a, x - from[0]) } : {}), ...(free(d.key) ? { [d.key]: put(d, y - from[1]) } : {}) });
    }, end);
  }

  // --- cables ------------------------------------------------------------------
  const rowsFrom = (n: LabNode) => high(n) - 6 - kindFor(n)!.ins.length * ROW;
  const inAt = (n: LabNode, port: string) => ({ x: n.x, y: n.y + rowsFrom(n) + (kindFor(n)!.ins.findIndex((i) => i.key === port) + 0.5) * ROW });
  const outAt = (n: LabNode, out: string) => ({ x: n.x + WIDE, y: n.y + TOP + 18 + kindFor(n)!.outs.findIndex((o) => o.key === out) * 24 });
  const bow = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const k = Math.max(30, Math.min(150, Math.abs(b.x - a.x) * 0.5 + Math.abs(b.y - a.y) * 0.1));
    return `M${a.x},${a.y} C${a.x + k},${a.y} ${b.x - k},${b.y} ${b.x},${b.y}`;
  };
  type Pull = { node: string; key: string; back: boolean; sort: Sort; x: number; y: number; to?: LabCable; why?: string };
  let pull = $state.raw<Pull>();
  const between = (p: { node: string; key: string; back: boolean }, id: string, key: string): LabCable => (p.back ? { from: id, out: key, to: p.node, port: p.key } : { from: p.node, out: p.key, to: id, port: key });
  const fits = (n: LabNode, key: string, back: boolean) => (pull ? (pull.back === back && pull.node !== n.id && !trouble(lab, between(pull, n.id, key)) ? "fits" : "dull") : "");
  function plug(e: PointerEvent, n: LabNode, key: string, back: boolean) {
    if (e.button) return;
    e.stopPropagation();
    e.preventDefault();
    adding = undefined;
    cut = undefined;
    const lost = back ? into(lab, n.id, key)[0] : undefined;
    let from = { node: n.id, key, back };
    begin();
    drag(e, (_x, _y, m) => {
      if (!pull && lost) {
        set({ ...lab, cables: lab.cables.filter((c) => c !== lost) });
        from = { node: lost.from, key: lost.out, back: false };
      }
      const w = world(local(m)),
        sort = (from.back ? inSort(lab, from.node, from.key) : outSort(lab, from.node, from.key))!;
      let best = (m.pointerType === "mouse" ? 22 : 34) / view.z,
        to: LabCable | undefined,
        why = "";
      for (const k of lab.nodes) {
        if (k.id === from.node) continue;
        for (const s of from.back ? kindFor(k)!.outs : kindFor(k)!.ins) {
          const q = from.back ? outAt(k, s.key) : inAt(k, s.key),
            d = Math.hypot(q.x - w.x, q.y - w.y);
          if (d >= best) continue;
          best = d;
          const c = between(from, k.id, s.key);
          why = trouble(lab, c);
          to = why ? undefined : c;
        }
      }
      if (!to && !why) {
        // Anywhere on a node will do: the first free socket that fits.
        const over = lab.nodes.findLast((k) => k.id !== from.node && w.x > k.x && w.x < k.x + WIDE && w.y > k.y && w.y < k.y + high(k));
        if (over) {
          const all = (from.back ? kindFor(over)!.outs : kindFor(over)!.ins).map((s) => between(from, over.id, s.key));
          to = all.filter((c) => !trouble(lab, c)).sort((a, b) => +!!into(lab, a.to, a.port).length - +!!into(lab, b.to, b.port).length || +(outSort(lab, a.from, a.out) !== inSort(lab, a.to, a.port)) - +(outSort(lab, b.from, b.out) !== inSort(lab, b.to, b.port)))[0];
          if (!to && all.length) why = trouble(lab, all[0]);
        }
      }
      pull = { ...from, sort, x: w.x, y: w.y, to, why };
    }, (went, off) => {
      const held = pull;
      pull = undefined;
      if (off) return end();
      if (!went) return end(), open(local(e), from);
      if (held?.to) {
        set(joined(lab, held.to)!);
        const says = conversion(outSort(lab, held.to.from, held.to.out)!, inSort(lab, held.to.to, held.to.port)!);
        if (says) tell(says);
      } else if (held?.why) tell(held.why);
      end();
      if (held && !held.to && !held.why && !lost) open({ x: held.x * view.z + view.x, y: held.y * view.z + view.y }, from);
    });
  }

  // --- adding ------------------------------------------------------------------
  type Adding = { x: number; y: number; at: { x: number; y: number }; from?: { node: string; key: string; back: boolean } };
  let adding = $state.raw<Adding>(),
    query = $state(""),
    index = $state(0);
  function open(q?: { x: number; y: number }, from?: Adding["from"]) {
    const at = q ?? { x: 14, y: 14 };
    query = "";
    index = 0;
    adding = { x: Math.max(8, Math.min(room.w - 308, at.x)), y: Math.max(8, Math.min(Math.max(8, room.h - 428), at.y)), at: q ? world(q) : world({ x: room.w / 2 - 90, y: room.h / 2 - 90 }), from };
  }
  /** How a new node of this type would join on, if it can. */
  function link(g: Lab, n: LabNode, from: NonNullable<Adding["from"]>): Lab | undefined {
    const k = kindFor(n)!,
      sort = from.back ? inSort(g, from.node, from.key) : outSort(g, from.node, from.key);
    const all = [...(from.back ? k.outs : k.ins)].sort((a, b) => +(b.type === sort) - +(a.type === sort));
    for (const s of all) {
      const next = joined(g, between(from, n.id, s.key));
      if (next) return next;
    }
  }
  const can = $derived.by(() => {
    const from = adding?.from;
    if (!from) return () => true;
    const known = new Map<string, boolean>();
    return (type: string) => {
      if (!known.has(type)) {
        const n = fresh(type, 0, 0);
        known.set(type, !!link({ ...lab, nodes: [...lab.nodes, n] }, n, from));
      }
      return known.get(type)!;
    };
  });
  const found = $derived.by(() => {
    if (!adding) return [];
    const w = query.toLowerCase().split(/\s+/).filter(Boolean),
      word = query.trim().toLowerCase();
    const list = offers.filter((o) => can(o.type) && w.every((a) => (o.title + " " + o.family + " " + o.blurb).toLowerCase().includes(a)));
    const rank = (o: Offer) => (o.title.toLowerCase().startsWith(word) ? 0 : o.title.toLowerCase().includes(word) ? 1 : 2);
    return word ? list.sort((a, b) => rank(a) - rank(b)) : list;
  });
  function add(o: Offer) {
    const a = adding!;
    adding = undefined;
    if (lab.nodes.length >= MOST_NODES) return tell(`A shader can have ${MOST_NODES} nodes.`);
    let next = lab,
      extra: Record<string, any> = o.values ?? {};
    if (o.type === PARAM) {
      const free = lab.params.find((p) => !lab.nodes.some((n) => n.type === PARAM && n.values.param === p.key));
      if (free) extra = { param: free.key };
      else {
        if (lab.params.length >= MOST_PARAMS) return tell(`A module has room for ${MOST_PARAMS} knobs.`);
        const made = withParam(lab, { label: "Amount", min: 0, max: 1, value: 0.5 });
        next = made.lab;
        extra = { param: made.key };
      }
    }
    const n = fresh(o.type, Math.round(a.at.x - (a.from?.back ? WIDE : 0)), Math.round(a.at.y - 20), extra);
    next = { ...next, nodes: [...next.nodes, n] };
    once((a.from && link(next, n, a.from)) ?? next);
    picked = [n.id];
    if (n.type === CUSTOM) (coding = ""), reveal(n);
    stage?.focus({ preventScroll: true });
  }

  // --- editing -----------------------------------------------------------------
  function remove() {
    if (cut) {
      const c = cut;
      cut = undefined;
      return once({ ...lab, cables: lab.cables.filter((k) => !(k.to === c.to && k.port === c.port)) });
    }
    if (picked.length) once(without(lab, picked));
    picked = [];
  }
  function twice() {
    const made = copies(lab, picked);
    if (!made.ids.length) return;
    once(made.lab);
    picked = made.ids;
  }
  function keys(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (resting || t.closest("input, textarea, select, .cm-editor")) return;
    const mod = e.metaKey || e.ctrlKey,
      key = e.key.toLowerCase(),
      act = (run: () => void) => (e.preventDefault(), e.stopPropagation(), run());
    if (mod && key === "z") act(e.shiftKey ? redo : undo);
    else if (tab !== "graph") return;
    else if (mod && key === "d") act(twice);
    else if (mod && key === "a") act(() => (picked = lab.nodes.map((n) => n.id)));
    else if (mod) return;
    else if (key === "delete" || key === "backspace") act(remove);
    else if (key === "a" || key === "/") act(() => open());
    else if (key === "f") act(() => fit(picked));
    else if (key === "s" && picked.length === 1) act(() => (solo = solo === picked[0] ? "" : picked[0]));
    else if (key === "escape") (adding = undefined), (picked = []), (cut = undefined), (solo = coding = "");
  }

  // --- parameters ----------------------------------------------------------------
  let opened = $state("");
  const param = (key: string, more: Partial<LabParam>) =>
    set({ ...lab, params: lab.params.map((a) => {
      if (a.key !== key) return a;
      const next = { ...a, ...more };
      if (next.max <= next.min) next.max = next.min + 0.01;
      next.value = Math.max(next.min, Math.min(next.max, next.value));
      return next;
    }) });
  function newParam() {
    if (lab.params.length >= MOST_PARAMS) return tell(`A module has room for ${MOST_PARAMS} knobs.`);
    const made = withParam(lab, { label: "Knob " + (lab.params.length + 1), min: 0, max: 1, value: 0.5 });
    once(made.lab);
    opened = made.key;
  }
  async function removeParam(a: LabParam) {
    const inside = lab.nodes.filter((n) => n.type === PARAM && n.values.param === a.key && lab.cables.some((c) => c.from === n.id)).length;
    const loss = [
      driven[a.key] && `${driven[a.key]} is connected to it in Patch, and that cable goes with it.`,
      inside && `The graph uses it. What it fed keeps its own value.`,
      mentions(lab.code, a.key) && `Your GLSL mentions ${a.key}, and stops working without it.`,
    ].filter(Boolean);
    if (loss.length && !(await askSure(`Remove ${a.label}?`, `${loss.join("\n")}\nUndo brings everything back.`, "Remove"))) return;
    once(withoutParam(lab, a.key));
  }

  // --- graph and code ---------------------------------------------------------------
  /** From the graph to text of your own. What was written before is put aside, and never lost. */
  function takeOver() {
    const now = verdictOf(textsOf(lab).paint).state === "fine" ? lab.code : lab.good;
    once({ ...lab, mode: "code", code: out.text, good: now, shelf: lab.code !== undefined && lab.code !== out.text ? lab.code : lab.shelf, guest: undefined });
    tab = "code";
  }
  const playGraph = () => (once({ ...lab, mode: "graph" }), (tab = "graph"));
  const playCode = () => once({ ...lab, mode: "code" });
  const bringBack = () => once({ ...lab, code: lab.shelf, shelf: lab.code });
  function write(text: string) {
    if (text === lab.code) return;
    const good = lab.mode === "code" && verdictOf(textsOf(lab).paint).state === "fine" ? lab.code : lab.good;
    typed({ ...lab, code: text, good });
  }
  let gallery = $state(false);
  async function begins(name: string, next: Lab) {
    const lost = Object.entries(driven).filter(([key]) => !next.params.some((a) => a.key === key)).map(([, by]) => by);
    if (lost.length && !(await askSure(`Begin from ${name}?`, `It has other knobs, so the cables from ${[...new Set(lost)].join(", ")} go. Undo brings them back.`, "Begin", false))) return;
    gallery = false;
    // Text by hand is kept beside the new graph.
    once({ ...next, ...(next.code === undefined && lab.code !== undefined ? { shelf: lab.code } : next.code !== undefined && lab.code !== undefined && lab.code !== firstCode ? { shelf: lab.code } : {}) });
    tab = next.mode;
    solo = coding = "";
    picked = [];
    requestAnimationFrame(() => stage && fit());
  }
  /** Put it in the gallery, with the picture it makes right now. */
  function keepIt() {
    const c = document.createElement("canvas");
    [c.width, c.height] = [320, 180];
    const x = c.getContext("2d")!;
    x.fillRect(0, 0, 320, 180);
    if (large?.width) x.drawImage(large, 0, 0, 320, 180);
    tell(keep({ ...lab, params: lab.params.map((a) => ({ ...a, value: values[a.key] ?? a.value })) }, c.toDataURL("image/jpeg", 0.7)) ?? `${lab.name} is in the gallery, for every project in this browser.`);
  }
  // --- nodes with code of their own ----------------------------------------------------
  let coding = $state("");
  const coded = $derived(tab === "graph" ? lab.nodes.find((n) => n.id === coding && n.type === CUSTOM) : undefined);
  const nodeFaults = $derived.by(() => {
    if (!coded) return [];
    const p = parsed(coded.values.code);
    if ("wrong" in p) return [{ line: p.line, text: p.wrong }];
    const at = out.customs.indexOf(coded.id);
    return lab.mode === "graph" ? verdict.faults.filter((f) => f.custom === at) : [];
  });
  /** Open the code of a node, and keep the node in sight above it. */
  function reveal(n: LabNode) {
    picked = [n.id];
    coding = coding === n.id ? "" : n.id;
    if (!coding) return;
    const low = (n.y + high(n)) * view.z + view.y,
      over = low - room.h * 0.54;
    if (over > 0) view = { ...view, y: view.y - Math.min(over, n.y * view.z + view.y - 12) };
  }
  const writeNode = (id: string) => (text: string) => node(lab, id) && text !== node(lab, id)!.values.code && typed(recoded(lab, id, text));
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportedGlsl(lab)], { type: "text/plain" }));
    a.download = lab.name.replace(/[^\w -]/g, "").trim().replace(/ +/g, "-").toLowerCase() + ".frag";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // --- the pictures ------------------------------------------------------------------
  let large = $state<HTMLCanvasElement>();
  const small = new Map<string, HTMLCanvasElement>();
  const face = (id: string) => (el: HTMLCanvasElement) => {
    small.set(id, el);
    return () => void small.delete(id);
  };
  let verdict = $state.raw<Verdict>({ state: "waiting", faults: [] }),
    made = $state(0),
    gone = $state(false);
  $effect(() => {
    if (!large) return;
    const el = large,
      size = () => {
        const d = Math.min(2, devicePixelRatio);
        [el.width, el.height] = [Math.round(el.clientWidth * d), Math.round(el.clientHeight * d)];
      };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    return () => watch.disconnect();
  });
  onMount(() => {
    let frame = 0,
      last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (resting) return void (yours.bench = undefined);
      const seen = new Map<string, HTMLCanvasElement>();
      if (tab === "graph")
        for (const n of lab.nodes) {
          const el = small.get(n.id), x = n.x * view.z + view.x, y = n.y * view.z + view.y;
          if (el && x < room.w && y < room.h && x + WIDE * view.z > 0 && y + (TOP + FACE) * view.z > 0) seen.set(n.id, el);
        }
      yours.bench = { id, view: large, small: seen, stages: out.stages, solo: tab === "graph" && node(lab, solo) ? solo : undefined };
      if (now - last > 150) {
        last = now;
        const v = waits(lab) ? { state: "waiting" as const, faults: [] } : verdictOf(textsOf(lab).paint);
        if (v !== verdict) verdict = v;
        made = compiled();
        gone = card.lost;
      }
    };
    frame = requestAnimationFrame(loop);
    window.addEventListener("keydown", keys);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(noticed);
      clearTimeout(press);
      window.removeEventListener("keydown", keys);
      yours.bench = undefined;
    };
  });
  function point(e: PointerEvent, down = yours.pointer[2]) {
    const b = large!.getBoundingClientRect(),
      s = Math.min(b.width, b.height);
    yours.pointer = [((e.clientX - b.left) * 2 - b.width) / s, (b.height - (e.clientY - b.top) * 2) / s, down];
  }
  /** A socket that the shader looks through, with nothing in it. */
  const missing = $derived(
    lab.mode === "code"
      ? mentions(lab.code, "picture") && !fed.includes("in") ? "picture" : mentions(lab.code, "picture2") && !fed.includes("b") ? "second picture" : ""
      : lab.nodes.filter((n) => n.type === "picture" && lab.cables.some((c) => c.from === n.id)).map((n) => (n.values.which === "second" ? (fed.includes("b") ? "" : "second picture") : fed.includes("in") ? "" : "picture")).find((k) => k) ?? "",
  );
  const trouble_ = $derived(
    out.wrong && lab.mode === "graph" ? out.wrong.text
    : gone ? "The graphics card stopped every picture for a moment. They come back when you reload the page, or by themselves within a few minutes."
    : waits(lab) ? "This code came with a file, and has not been run."
    : verdict.state === "heavy" ? "This is too heavy for this computer, so it was stopped before it could freeze the picture."
    : verdict.state === "wrong" ? (lab.mode === "code" ? "The last version that worked is still playing." : verdict.faults[0]?.custom !== undefined ? `Line ${verdict.faults[0].line} in ${kindFor(node(lab, out.customs[verdict.faults[0].custom]))?.title ?? "a GLSL node"} is wrong. The last version that worked is still playing.` : "The graphics card in this device cannot run this graph. " + (verdict.faults[0]?.text ?? ""))
    : missing ? `Nothing is connected to ${missing} in Patch, so a test picture stands in for it here.`
    : "",
  );
  let written_ = $state<ReturnType<typeof Code>>(),
    nodeCode = $state<ReturnType<typeof Code>>();
  const ramp = (stops: Stop[]) => `linear-gradient(90deg, ${[...stops].sort((a, b) => a[0] - b[0]).map(([at, c]) => `${c} ${at * 100}%`).join(", ")})`;
  /** The strip of a gradient: drag a colour, tap it to change it, tap beside it for another one. */
  function stopAt(e: PointerEvent, n: LabNode) {
    if (e.button) return;
    e.stopPropagation();
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      u = (m: PointerEvent) => +Math.max(0, Math.min(1, (m.clientX - b.left) / b.width)).toFixed(3);
    let stops = n.values.stops as Stop[],
      i = stops.findIndex((s) => Math.abs(s[0] - u(e)) * b.width < 11);
    picked = [n.id];
    begin();
    const old = i >= 0;
    if (!old) {
      if (stops.length >= 6) return end(), tell("A gradient has room for six colours.");
      const sorted = [...stops].sort((p, q) => p[0] - q[0]),
        x = u(e),
        lo = sorted.findLast((s) => s[0] <= x) ?? sorted[0],
        hi = sorted.find((s) => s[0] >= x) ?? sorted.at(-1)!,
        t = hi[0] === lo[0] ? 0 : (x - lo[0]) / (hi[0] - lo[0]),
        part = (c: string, k: number) => parseInt(c.slice(1 + k * 2, 3 + k * 2), 16);
      stops = [...stops, [x, "#" + [0, 1, 2].map((k) => Math.round(part(lo[1], k) + (part(hi[1], k) - part(lo[1], k)) * t).toString(16).padStart(2, "0")).join("")]];
      i = stops.length - 1;
      change(n, { stops });
    }
    chosenStop = { node: n.id, i };
    drag(e, (_x, _y, m) => {
      const gone = Math.abs(m.clientY - b.top) > 60 && stops.length > 2;
      change(n, { stops: gone ? stops.filter((_, k) => k !== i) : stops.map((s, k) => (k === i ? [u(m), s[1]] : s)) });
      if (gone) chosenStop = undefined;
      else chosenStop = { node: n.id, i };
    }, end);
  }
  let chosenStop = $state.raw<{ node: string; i: number }>();
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class={["lab", { wide }]} aria-label="Shader Lab" ondblclick={(e) => e.stopPropagation()}>
  <header>
    <button class="back" title="Back to the patch" onclick={close}><ArrowLeft />Patch</button>
    <input class="title" aria-label="Name of the shader" maxlength="40" value={lab.name} onfocus={begin} onblur={end} oninput={(e) => set({ ...lab, name: e.currentTarget.value || "Shader" })} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    <div class="switch" role="tablist" aria-label="How to see the shader">
      <button role="tab" aria-selected={tab === "graph"} onclick={() => (tab = "graph")}><Workflow />Graph{#if lab.mode === "graph"}<i title="This is what plays"></i>{/if}</button>
      <button role="tab" aria-selected={tab === "code"} onclick={() => ((tab = "code"), (adding = undefined))}><Braces />GLSL{#if lab.mode === "code"}<i title="This is what plays"></i>{/if}</button>
    </div>
    {#if tab === "graph"}<button onclick={() => open()}><Plus />Add</button>{/if}
    <button title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    <span class="grow"></span>
    {#if tab === "graph"}
      <button title="Try other values. Press again for more, and undo to go back" onclick={() => once(varied(lab))}><Dices />Vary</button>
      <button title="Tidy up the graph" onclick={() => (once(tidied(lab)), requestAnimationFrame(() => fit()))}><WandSparkles /><span class="word">Tidy</span></button>
      <button title="See the whole graph" onclick={() => fit()}><Maximize /><span class="word">Fit</span></button>
    {/if}
    <button title="Ready-made shaders, and those you keep" aria-expanded={gallery} onclick={() => (gallery = !gallery)}><LayoutGrid />Gallery</button>
    <button title="Keep this shader in the gallery" aria-label="Keep in the gallery" onclick={keepIt}><BookmarkPlus /><span class="word">Keep</span></button>
    <button title="Save as a GLSL file" onclick={save}><Download />.frag</button>
  </header>

  {#if gallery}<Gallery close={() => (gallery = false)} choose={begins} />{/if}
  <div class="body">
    <div class="work">
      {#if tab === "graph"}
        {#if lab.mode === "code"}
          <div class="banner"><p><b>Your GLSL is playing, not this graph.</b> Both are kept.</p><button onclick={playGraph}>Play the graph</button></div>
        {:else if waits(lab)}
          <div class="banner"><p><b>This graph has code that came with a file.</b> A heavy shader can make the browser stop for a while, so look at its GLSL nodes first.</p><button class="strong" onclick={() => once({ ...lab, guest: undefined })}>Run it</button></div>
        {/if}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class={["plane ground", { pulling: !!pull, playing }]}
          role="application"
          aria-label="Shader graph"
          tabindex="0"
          bind:this={stage}
          style:background-position={`${view.x}px ${view.y}px`}
          style:background-size={`${24 * view.z}px ${24 * view.z}px`}
          onpointerdown={ground}
          onpointerdowncapture={finger}
          onpointermove={fingers}
          onpointerup={lift}
          onpointercancel={lift}
          ondblclick={(e) => (e.target as Element).closest(".ground") && !(e.target as Element).closest(".node, .wire, .picker") && open(local(e))}
        >
          <div class="world" style:transform={`translate(${view.x}px,${view.y}px) scale(${view.z})`}>
            <svg aria-hidden="true">
              {#each lab.cables as c (c.to + "." + c.port)}
                {const a = $derived(node(lab, c.from))}
                {const b = $derived(node(lab, c.to))}
                {#if a && b}
                  {const d = $derived(bow(outAt(a, c.out), inAt(b, c.port)))}
                  <g class={["wire", { cut: cut?.to === c.to && cut.port === c.port }]} style:--hue={sorts[outSort(lab, c.from, c.out)!].hue}>
                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                    <path class="hit" {d} onpointerdown={(e) => (e.stopPropagation(), (cut = c), (picked = []), stage?.focus({ preventScroll: true }))} />
                    <path class="line" {d} /><path class="flow" {d} />
                  </g>
                {/if}
              {/each}
              {#if pull}
                {const from = $derived(node(lab, pull.node)!)}
                {const free = $derived({ x: pull.x, y: pull.y })}
                <path class={["line", "held", { no: !!pull.why }]} style:--hue={sorts[pull.sort].hue} d={pull.back ? bow(pull.to ? outAt(node(lab, pull.to.from)!, pull.to.out) : free, inAt(from, pull.key)) : bow(outAt(from, pull.key), pull.to ? inAt(node(lab, pull.to.to)!, pull.to.port) : free)} />
              {/if}
            </svg>
            {#each lab.nodes as n (n.id)}
              {const k = $derived(kindFor(n)!)}
              {const hue = $derived(sorts[k.outs[0]?.type ?? "col"].hue)}
              {const p = $derived(n.type === PARAM ? lab.params.find((a) => a.key === n.values.param) : undefined)}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class={["node", { picked: picked.includes(n.id), solo: solo === n.id, wrong: out.wrong?.node === n.id }]}
                data-node={n.type}
                data-id={n.id}
                style:left={n.x + "px"} style:top={n.y + "px"} style:width={WIDE + "px"} style:height={high(n) + "px"} style:--hue={hue}
                onpointerdown={(e) => carry(e, n)}
              >
                <div class="name" title={k.blurb}>
                  <strong>{p?.label ?? k.title}</strong>
                  {#if n.type !== OUTPUT}<button class="eye" aria-label={"Show " + k.title + " large"} title="Show this step large (S)" aria-pressed={solo === n.id} onpointerdown={(e) => e.stopPropagation()} onclick={() => (solo = solo === n.id ? "" : n.id)}><Eye /></button>{/if}
                </div>
                <div class="face" title={k.centre ? "Drag inside to move it, at the rim to size it" : k.drag ? "Drag to turn its values" : k.blurb} style:height={FACE + "px"} onpointerdown={(e) => grab(e, n)}>
                  <canvas width="282" height="156" {@attach face(n.id)}></canvas>
                  {#if k.centre && !into(lab, n.id, k.centre).length}
                    {const c = $derived(n.values[k.centre] as [number, number])}
                    <u style:left={WIDE / 2 + (c[0] * FACE) / 2 + "px"} style:top={FACE / 2 - (c[1] * FACE) / 2 + "px"}></u>
                  {/if}
                  {#if p}<output>{+Number(values[p.key]).toFixed(2)}{p.unit ? " " + p.unit : ""}</output>{/if}
                </div>
                {#if n.type === "gradient"}
                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                  <div class="strip" onpointerdown={(e) => e.stopPropagation()}>
                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                    <div class="ramp" title="Drag a colour, or tap beside one to add. Pull it away to remove it." style:background={ramp(n.values.stops)} onpointerdown={(e) => stopAt(e, n)}>
                      {#each n.values.stops as s, i}<b class={{ on: chosenStop?.node === n.id && chosenStop.i === i }} style:left={s[0] * 100 + "%"} style:background={s[1]}></b>{/each}
                    </div>
                    {const at = $derived(chosenStop?.node === n.id && n.values.stops[chosenStop.i] ? chosenStop.i : 0)}
                    <input type="color" aria-label="Colour in the gradient" value={n.values.stops[at][1]} onfocus={begin} onblur={end} oninput={(e) => change(n, { stops: n.values.stops.map((s: Stop, i: number) => (i === at ? [s[0], e.currentTarget.value] : s)) })} />
                  </div>
                {/if}
                {#each k.opts ?? [] as o}
                  <label class="opt"><span>{o.label}</span>
                    <select aria-label={k.title + " " + o.label} value={n.values[o.key]} onpointerdown={(e) => e.stopPropagation()} onchange={(e) => (begin(), change(n, { [o.key]: e.currentTarget.value }), end())}>
                      {#each o.options as v}<option>{v}</option>{/each}
                    </select>
                  </label>
                {/each}
                {#if n.type === PARAM}
                  <label class="opt"><span>knob</span>
                    <select aria-label="Which knob" value={n.values.param} onpointerdown={(e) => e.stopPropagation()} onchange={(e) => (begin(), change(n, { param: e.currentTarget.value }), end())}>
                      {#if !p}<option value="">none</option>{/if}
                      {#each lab.params as a}<option value={a.key}>{a.label}</option>{/each}
                    </select>
                  </label>
                {:else if n.type === "image"}
                  <label class="opt">
                    <select aria-label="Which image" value={n.values.image} onpointerdown={(e) => e.stopPropagation()} onchange={(e) => (e.currentTarget.value === "+" ? chooseImage((image) => once({ ...lab, nodes: lab.nodes.map((m) => (m.id === n.id ? { ...m, values: { image } } : m)) })) : once({ ...lab, nodes: lab.nodes.map((m) => (m.id === n.id ? { ...m, values: { image: e.currentTarget.value } } : m)) }))}>
                      <option value="">{images.length ? "choose an image" : "no images yet"}</option>
                      {#if n.values.image && !images.includes(n.values.image)}<option value={n.values.image}>{n.values.image} (missing)</option>{/if}
                      {#each images as name}<option>{name}</option>{/each}
                      <option value="+">Open a file…</option>
                    </select>
                  </label>
                {:else if n.type === "camera"}
                  <div class="opt"><button class="cam" onpointerdown={(e) => e.stopPropagation()} onclick={turnCamera}>{camera}</button></div>
                {/if}
                {#if n.type === CUSTOM}
                  <div class="opt"><button class="cam" aria-pressed={coding === n.id} onpointerdown={(e) => e.stopPropagation()} onclick={() => reveal(n)}>{coding === n.id ? "Close the code" : "Edit the code"}</button></div>
                {/if}
                {#each k.ins as i}
                  {const c = $derived(into(lab, n.id, i.key)[0])}
                  <div class={["row", { fed: !!c }]} style:--hue={sorts[i.type].hue}>
                    <span>{i.label}</span>
                    {#if c}<em>{node(lab, c.from)?.type === PARAM ? (lab.params.find((a) => a.key === node(lab, c.from)!.values.param)?.label ?? "Parameter") : (kindFor(node(lab, c.from)) ?? kindOf[OUTPUT]).title}</em>
                    {:else if i.type === "num"}
                      <Num label={k.title + " " + i.label} value={n.values[i.key]} min={i.min!} max={i.max!} step={i.step} {begin} {end} change={(v) => change(n, { [i.key]: v })} />
                      <button class="expose" title="Make this a knob on the module" aria-label={"Make " + i.label + " a knob"} onpointerdown={(e) => e.stopPropagation()} onclick={() => (lab.params.length < MOST_PARAMS ? once(exposed(lab, n.id, i.key)) : tell(`A module has room for ${MOST_PARAMS} knobs.`))}>◆</button>
                    {:else if i.type === "vec" && i.value}
                      {#each [0, 1] as x}<Num label={k.title + " " + i.label + (x ? " up" : " across")} value={n.values[i.key][x]} min={i.min!} max={i.max!} step={i.step} {begin} {end} change={(v) => change(n, { [i.key]: x ? [n.values[i.key][0], v] : [v, n.values[i.key][1]] })} />{/each}
                    {:else if i.type === "col" && n.type !== OUTPUT}
                      <input type="color" aria-label={k.title + " " + i.label} value={n.values[i.key]} onpointerdown={(e) => e.stopPropagation()} onfocus={begin} onblur={end} oninput={(e) => change(n, { [i.key]: e.currentTarget.value })} />
                    {:else}<em class="none">{i.type === "vec" ? "the point itself" : "nothing yet"}</em>{/if}
                  </div>
                {/each}
                {#each k.ins as i, at}
                  <button class={["socket", i.type, fits(n, i.key, false), { full: into(lab, n.id, i.key).length > 0 }]} data-in={i.key} aria-label={i.label + " into " + k.title} title={i.label + " · " + sorts[i.type].label} style:left="0" style:top={rowsFrom(n) + (at + 0.5) * ROW + "px"} style:--hue={sorts[i.type].hue} onpointerdown={(e) => plug(e, n, i.key, true)} onkeydown={(e) => e.key === "Enter" && (e.preventDefault(), open({ x: n.x * view.z + view.x, y: n.y * view.z + view.y }, { node: n.id, key: i.key, back: true }))}></button>
                {/each}
                {#each k.outs as o, at}
                  <button class={["socket", o.type, fits(n, o.key, true), { full: lab.cables.some((c) => c.from === n.id && c.out === o.key) }]} data-out={o.key} aria-label={o.label + " out of " + k.title} title={o.label + " · " + sorts[o.type].label} style:left={WIDE + "px"} style:top={TOP + 18 + at * 24 + "px"} style:--hue={sorts[o.type].hue} onpointerdown={(e) => plug(e, n, o.key, false)} onkeydown={(e) => e.key === "Enter" && (e.preventDefault(), open({ x: (n.x + WIDE) * view.z + view.x, y: n.y * view.z + view.y }, { node: n.id, key: o.key, back: false }))}></button>
                  {#if k.outs.length > 1}<small class="out" style:top={TOP + 11 + at * 24 + "px"}>{o.label}</small>{/if}
                {/each}
              </div>
            {/each}
          </div>
          {#if marquee}<div class="marquee" style:left={marquee.x + "px"} style:top={marquee.y + "px"} style:width={marquee.w + "px"} style:height={marquee.h + "px"}></div>{/if}
          {#if (picked.length || cut) && !pull && !adding}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="tray" onpointerdown={(e) => e.stopPropagation()}>
              {#if cut}<span>Cable</span>
              {:else}
                {#if picked.length > 1}<span>{picked.length} nodes</span>{/if}
                <button title="Duplicate" onclick={twice}><CopyPlus /></button>
              {/if}
              <button title="Delete" onclick={remove}><Trash2 /></button>
            </div>
          {/if}
          {#if pull?.why}<p class="why" role="status">{pull.why}</p>{/if}
          {#if adding}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="picker" style:left={adding.x + "px"} style:top={adding.y + "px"} onpointerdowncapture={(e) => e.stopPropagation()} onpointerdown={(e) => e.stopPropagation()} onwheelcapture={(e) => e.stopPropagation()}>
              <!-- svelte-ignore a11y_autofocus -->
              <input autofocus aria-label="Search nodes" placeholder={adding.from ? "what fits here" : "search nodes"} bind:value={query} oninput={() => (index = 0)} onkeydown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") (adding = undefined), stage?.focus();
                else if (e.key === "Enter" && found[index]) add(found[index]);
                else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  index = (index + (e.key === "ArrowDown" ? 1 : found.length - 1)) % Math.max(1, found.length);
                  requestAnimationFrame(() => document.querySelector(".lab .picker .on")?.scrollIntoView({ block: "nearest" }));
                }
              }} />
              <div class="list">
                {#each query.trim() ? [""] : families as f}
                  {const list = $derived(f ? found.filter((o) => o.family === f) : found)}
                  {#if list.length}
                    {#if f}<h4>{f}</h4>{/if}
                    {#each list as o}
                      <button class={{ on: found[index] === o }} style:--hue={sorts[kindOf[o.type].outs[0].type].hue} title={o.blurb} onclick={() => add(o)}><i></i>{o.title}<small>{sorts[kindOf[o.type].outs[0].type].label}</small></button>
                    {/each}
                  {/if}
                {/each}
                {#if !found.length}<p>Nothing by that name{adding.from ? " fits here" : ""}.</p>{/if}
              </div>
            </div>
          {/if}
        </div>
        {#if coded}
          <section class="drawer" aria-label={"Code of " + kindFor(coded)!.title}>
            <div class="top"><h3>{kindFor(coded)!.title}</h3><span>every argument of the last function is a socket</span><button title="Close" onclick={() => (coding = "")}><X /></button></div>
            {#key coded.id}<Code bind:this={nodeCode} text={coded.values.code} params={lab.params} faults={nodeFaults} change={writeNode(coded.id)} blur={() => typed(undefined)} />{/key}
            {#if nodeFaults.length}<div class="faults" role="alert">{#each nodeFaults.slice(0, 3) as f}<button onclick={() => nodeCode?.show(f.line)}><b>line {f.line}</b>{f.text}</button>{/each}</div>{/if}
          </section>
        {/if}
      {:else}
        <div class="banner">
          {#if lab.mode === "graph"}
            <p><b>Written by the graph.</b> It follows every change you make there.</p>
            {#if lab.code !== undefined}<button onclick={playCode}>Play my GLSL</button>{/if}
            <button class="strong" onclick={takeOver}>Edit as GLSL</button>
          {:else if lab.guest}
            <p><b>This code came with a file.</b> A heavy shader can make the browser stop for a while, so read it first.</p>
            <button class="strong" onclick={() => once({ ...lab, guest: undefined })}>Run it</button>
          {:else}
            <p><b>Your own GLSL.</b> The graph is kept as it was.</p>
            {#if lab.shelf !== undefined}<button title="Swap with the text that was put aside" onclick={bringBack}>Bring back the other</button>{/if}
            <button title="What you have written is put aside, and can be brought back" onclick={takeOver}>Start over from the graph</button>
            <button onclick={playGraph}>Play the graph</button>
          {/if}
        </div>
        {#key lab.mode}
          <Code bind:this={written_} text={lab.mode === "code" ? (lab.code ?? "") : out.text} params={lab.params} faults={lab.mode === "code" ? verdict.faults : []} change={lab.mode === "code" ? write : undefined} blur={() => typed(undefined)} />
        {/key}
        {#if lab.mode === "code" && verdict.faults.length}
          <div class="faults" role="alert">
            {#each verdict.faults.slice(0, 6) as f}<button onclick={() => written_?.show(f.line)}>{#if f.line}<b>line {f.line}</b>{/if}{f.text}</button>{/each}
          </div>
        {/if}
      {/if}
      {#if notice}<p class="notice" role="status">{notice}</p>{/if}
    </div>

    <aside>
      <div class="view">
        <canvas bind:this={large} aria-label="The picture this shader makes" onpointermove={(e) => point(e)} onpointerdown={(e) => point(e, 1)} onpointerup={(e) => point(e, 0)} onpointerleave={(e) => point(e, 0)}></canvas>
        <div class="over">
          {#if solo && tab === "graph" && node(lab, solo)}<button onclick={() => (solo = "")}><X />{kindFor(node(lab, solo))!.title} only</button>{/if}
          <span class="grow"></span>
          {#if (lab.mode === "code" ? mentions(lab.code, "previous") : out.loops) || textsOf(lab).passes.length}<button title="Forget everything it remembers" onclick={() => yours.clear.add(id)}><Eraser />Clear</button>{/if}
          <button title={wide ? "Smaller picture" : "Larger picture"} aria-pressed={wide} onclick={() => (wide = !wide)}><Maximize2 /></button>
        </div>
        {#if trouble_}<div class="state" role="status"><p>{trouble_}</p>{#if verdict.state === "heavy"}<button onclick={() => retry(textsOf(lab).paint)}>Try again</button>{/if}</div>{/if}
      </div>
      <div class="side">
        <div class="top"><h3>Knobs on the module</h3><button title="Add a knob" onclick={newParam}><Plus />Knob</button></div>
        {#if !lab.params.length}<p class="none">None yet. Press ◆ beside a value in the graph, or add one here and use its name in GLSL.</p>{/if}
        {#each lab.params as a (a.key)}
          <div class="param">
            <div class="line">
              <input aria-label={"Name of " + a.label} maxlength="24" value={a.label} onfocus={begin} onblur={end} oninput={(e) => param(a.key, { label: e.currentTarget.value || a.key })} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
              <button class="more" title="Range, start and unit" aria-expanded={opened === a.key} aria-label={"Settings of " + a.label} onclick={() => (opened = opened === a.key ? "" : a.key)}>⋯</button>
            </div>
            <div class="line">
              <Num label={a.label} value={values[a.key] ?? a.value} min={a.min} max={a.max} step={+((a.max - a.min) / 200).toPrecision(2)} {begin} {end} change={(v) => turn(a.key, v)} show={(v) => +v.toFixed(2) + (a.unit ? " " + a.unit : "")} />
            </div>
            {#if driven[a.key]}<small>moved by {driven[a.key]} in Patch</small>{/if}
            {#if opened === a.key}
              <div class="set">
                <label>lowest<Num label="Lowest" value={a.min} min={-100} max={100} {begin} {end} change={(min) => param(a.key, { min })} /></label>
                <label>highest<Num label="Highest" value={a.max} min={-100} max={100} {begin} {end} change={(max) => param(a.key, { max })} /></label>
                <label>starts at<Num label="Starts at" value={a.value} min={a.min} max={a.max} {begin} {end} change={(value) => param(a.key, { value })} /></label>
                <label>unit<input aria-label="Unit" maxlength="8" placeholder="none" value={a.unit ?? ""} onfocus={begin} onblur={end} oninput={(e) => param(a.key, { unit: e.currentTarget.value.trim() || undefined })} /></label>
                <p>In GLSL it is called <code>{a.key}</code>, whatever its name here.</p>
                <button onclick={() => removeParam(a)}><Trash2 />Remove</button>
              </div>
            {/if}
          </div>
        {/each}
        {#if tab === "code"}
          <details open={lab.mode === "code"}>
            <summary>What you can use</summary>
            <p>Write <code>vec4 image(vec2 p)</code>. The middle of the picture is 0 and the short side goes from -1 to 1. Answer with light, and in the last number how much it covers. Light above 1 glows.</p>
            <p>Code from Shadertoy with a <code>mainImage</code> can be pasted as it is. iChannel0 and 1 are the picture sockets, 2 is the spectrum and 3 the last picture.</p>
            <dl>
              {#each lab.params as a}<dt class="own">{a.key}</dt><dd>float · your {a.label}, {a.min} to {a.max}</dd>{/each}
              {#each offered as o}<dt>{o.call ?? o.name}</dt><dd>{o.says}</dd>{/each}
            </dl>
          </details>
        {/if}
        <p class="count" data-compiled={made}>{lab.nodes.length} nodes · {Math.max(1, Math.round((out.cost / 3200) * 100))}% of what a shader may cost</p>
      </div>
    </aside>
  </div>
</section>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  header { height: 42px; flex-shrink: 0; gap: 2px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  header button { gap: 5px; font: 12px var(--ui); }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover { color: var(--bg); background: var(--ink); }
  .title { width: 190px; margin: 0 8px; padding: 6px 8px; font: 750 16px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; }
  .title:hover { border-color: var(--line); }
  .title:focus { border-color: var(--ink); }
  .grow { flex: 1; }
  .switch { display: flex; border: 1px solid var(--edge); margin-right: 8px; }
  .switch button { min-height: 38px; position: relative; padding: 5px 12px; }
  .switch [aria-selected="true"] { color: var(--bg); background: var(--ink); }
  .switch i { width: 6px; height: 6px; border-radius: 50%; background: #ff5d8f; }
  .body { flex: 1; min-height: 0; display: flex; }
  .work { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .plane { position: relative; flex: 1; min-height: 0; overflow: hidden; outline: none; touch-action: none; cursor: grab; background-image: radial-gradient(#ffffff17 1px, transparent 1.4px); }
  .plane:active { cursor: grabbing; }
  .world { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
  svg { position: absolute; overflow: visible; width: 1px; height: 1px; }
  .hit { fill: none; stroke: transparent; stroke-width: 16; pointer-events: stroke; cursor: pointer; }
  .line { fill: none; stroke: var(--hue); stroke-width: 2.5; opacity: 0.55; pointer-events: none; }
  .flow { fill: none; stroke: color-mix(in srgb, var(--hue) 50%, white); stroke-width: 2.5; stroke-dasharray: 3 21; stroke-linecap: round; opacity: 0; pointer-events: none; }
  .playing .flow { opacity: 0.9; animation: flow 0.9s linear infinite; }
  @keyframes flow { to { stroke-dashoffset: -24; } }
  .cut .line { stroke: var(--ink); opacity: 1; stroke-width: 4; }
  .held { opacity: 1; stroke-dasharray: 6 5; }
  .held.no { stroke: var(--bad); }
  .node { position: absolute; background: var(--panel); box-shadow: 0 0 0 1px var(--line); cursor: move; }
  .node.picked { z-index: 2; box-shadow: 0 0 0 2px var(--ink); }
  .node.solo { box-shadow: 0 0 0 2px var(--hue); }
  .node.wrong { box-shadow: 0 0 0 2px var(--bad); }
  .name { height: 26px; display: flex; align-items: center; padding: 0 2px 0 10px; border-top: 2px solid var(--hue); }
  .name strong { flex: 1; font: 700 13px var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .eye { padding: 5px 7px; color: var(--faint); }
  .eye :global(svg) { position: static; width: 13px; height: 13px; }
  .eye[aria-pressed="true"] { color: var(--hue); }
  .face { position: relative; overflow: hidden; background: #08080b; cursor: crosshair; }
  .face canvas { width: 100%; height: 100%; display: block; }
  .face u { position: absolute; width: 11px; height: 11px; margin: -5.5px; border: 1.5px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px #0009, inset 0 0 0 1px #0009; pointer-events: none; }
  .face output { position: absolute; left: 10px; bottom: 6px; font: 700 26px var(--display); color: #fff; mix-blend-mode: difference; }
  .strip { height: 34px; display: flex; align-items: center; gap: 12px; padding: 0 8px 0 14px; cursor: default; }
  .ramp { position: relative; flex: 1; height: 16px; cursor: copy; touch-action: none; }
  .ramp b { position: absolute; top: -3px; width: 10px; height: 22px; margin-left: -5px; border: 2px solid #fff; box-shadow: 0 0 0 1px #000a; cursor: ew-resize; }
  .ramp b.on { outline: 1px solid var(--ink); outline-offset: 2px; }
  input[type="color"] { width: 34px; height: 19px; padding: 0; border: 1px solid var(--edge); background: none; cursor: pointer; margin-left: auto; }
  input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
  input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 0; }
  .opt { height: 28px; display: flex; align-items: center; gap: 8px; padding: 0 8px 0 10px; }
  .opt span { color: var(--sub); }
  .opt select, .cam { flex: 1; min-width: 0; height: 22px; padding: 0 20px 0 6px; font: 12px var(--ui); border: 1px solid var(--edge); background-color: var(--lift); }
  .cam { padding: 0 4px; font-size: 11px; }
  .row { height: 25px; display: flex; align-items: center; gap: 5px; padding: 0 6px 0 12px; }
  .row > span { min-width: 58px; color: var(--sub); white-space: nowrap; }
  .row em { flex: 1; text-align: right; font-style: normal; color: var(--hue); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: 4px; }
  .row em.none { color: var(--faint); }
  .expose { padding: 2px 4px; font-size: 9px; color: var(--faint); }
  .expose:hover { color: #2fe0b5; }
  .socket { position: absolute; width: 26px; height: 24px; margin: -12px -13px; padding: 0; cursor: crosshair; touch-action: none; background: none; }
  .socket::after { content: ""; width: 9px; height: 9px; border-radius: 50%; background: var(--panel); box-shadow: 0 0 0 2px var(--hue); }
  .socket.vec::after { border-radius: 0; }
  .socket.tex::after { border-radius: 0; transform: rotate(45deg); }
  .socket.body::after { border-radius: 0; clip-path: polygon(50% 0, 100% 100%, 0 100%); width: 13px; height: 12px; background: var(--hue); box-shadow: none; }
  .socket.full::after, .socket:hover::after { background: var(--hue); }
  .socket:focus-visible::after { outline: 2px solid var(--ink); outline-offset: 4px; }
  .pulling .socket.dull { opacity: 0.2; }
  .pulling .socket.fits::after { background: var(--hue); transform: scale(1.35); }
  .pulling .socket.tex.fits::after { transform: rotate(45deg) scale(1.35); }
  small.out { position: absolute; right: 13px; font: 10.5px/14px var(--ui); color: #fff; text-shadow: 0 0 3px #000, 0 0 3px #000; pointer-events: none; }
  .marquee { position: absolute; border: 1px solid var(--ink); background: #ffffff12; pointer-events: none; }
  .tray { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; align-items: center; background: var(--panel); border: 2px solid var(--ink); cursor: default; }
  .tray span { padding: 0 4px 0 10px; }
  .why, .notice { position: absolute; left: 50%; bottom: 60px; transform: translateX(-50%); max-width: min(460px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.5; pointer-events: none; z-index: 6; }
  .picker { position: absolute; width: 300px; background: var(--panel); border: 2px solid var(--ink); z-index: 5; cursor: default; }
  .picker input { width: 100%; padding: 11px 12px; font: 14px var(--ui); color: var(--ink); background: transparent; border: 0; border-bottom: 1px solid var(--line); outline: none; user-select: text; -webkit-user-select: text; }
  .list { max-height: 362px; overflow: auto; padding: 4px 0 8px; touch-action: pan-y; }
  .list h4 { padding: 10px 12px 4px; font: 700 12px var(--display); color: var(--sub); }
  .list button { width: 100%; justify-content: flex-start; padding: 6px 12px; font: 12.5px var(--ui); color: var(--ink); }
  .list button.on, .list button:hover { background: var(--ink); color: var(--bg); }
  .list i { width: 7px; height: 7px; background: var(--hue); }
  .list small { margin-left: auto; color: inherit; opacity: 0.6; }
  .list p { padding: 12px; color: var(--sub); }
  .drawer { height: 44%; min-height: 150px; flex-shrink: 0; display: flex; flex-direction: column; border-top: 2px solid var(--ink); background: var(--panel); }
  .drawer .top { padding: 0 4px 0 14px; gap: 12px; border-bottom: 1px solid var(--line); }
  .drawer .top span { flex: 1; color: var(--sub); }
  .banner { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 8px 10px 8px 14px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .banner p { flex: 1; min-width: 200px; color: var(--sub); line-height: 1.45; }
  .banner b { color: var(--ink); }
  .banner button, .state button { border: 1px solid var(--edge); font: 12px var(--ui); padding: 6px 10px; }
  .banner .strong { color: var(--bg); background: var(--ink); }
  .faults { max-height: 130px; overflow: auto; border-top: 1px solid var(--line); background: var(--panel); }
  .faults button { width: 100%; justify-content: flex-start; white-space: normal; text-align: left; padding: 6px 14px; font: 12px var(--mono); color: var(--bad); }
  .faults b { white-space: nowrap; }
  aside { width: clamp(300px, 32vw, 430px); flex-shrink: 0; display: flex; flex-direction: column; border-left: 1px solid var(--line); background: var(--panel); }
  .wide aside { width: 58%; }
  .view { position: relative; flex-shrink: 0; background: #000; }
  .view canvas { position: static; display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; max-height: 68vh; touch-action: none; }
  .over { position: absolute; left: 0; right: 0; top: 0; display: flex; padding: 6px; pointer-events: none; }
  .over button { pointer-events: auto; color: #fff; background: #0009; font: 12px var(--ui); }
  .state { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #000c; color: #fff; line-height: 1.45; }
  .state p { flex: 1; }
  .state button { color: #fff; }
  .side { flex: 1; min-height: 0; overflow: auto; padding: 6px 14px 16px; }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 38px; }
  h3 { font: 750 14px var(--display); }
  .none, .count, .side small, details p, dd { color: var(--sub); line-height: 1.5; }
  .param { padding: 7px 0 9px; border-top: 1px solid var(--line); --hue: #ff5d8f; }
  .line { fill: none; }
  .param > small { display: block; margin-top: 4px; font-size: 11px; }
  .param .line { display: flex; align-items: center; opacity: 1; pointer-events: auto; }
  .param input, .set input { min-width: 0; padding: 4px 6px; margin-left: -6px; font: 13px var(--ui); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .param .line input { flex: 1; }
  .param input:hover { border-color: var(--line); }
  .param input:focus { border-color: var(--ink); }
  .more { padding: 3px 8px; }
  .set { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 14px; padding: 10px 0 2px; }
  .set label { display: flex; align-items: center; gap: 8px; color: var(--sub); }
  .set label input { flex: 1; width: 0; margin: 0; border-color: var(--line); }
  .set p { grid-column: 1 / -1; color: var(--sub); }
  .set button { justify-self: start; border: 1px solid var(--edge); }
  code, dt { font: 12px var(--mono); color: #2fe0b5; user-select: text; -webkit-user-select: text; }
  dt.own { color: #ff5d8f; }
  dd { margin: 0 0 7px; }
  details { border-top: 1px solid var(--line); padding: 10px 0; }
  summary { font: 750 14px var(--display); cursor: pointer; }
  details p { margin: 8px 0 12px; }
  .count { margin-top: 12px; font-size: 11px; }
  @media (max-width: 900px) {
    .title { width: 130px; }
    aside { width: 270px; }
  }
  @media (pointer: coarse) {
    .socket { width: 40px; height: 25px; margin: -12.5px -20px; }
    .expose { padding: 4px 7px; }
    .list button { padding: 10px 12px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .playing .flow { animation: none; opacity: 0; }
  }
  .word {
    display: none;
  }
  @media (min-width: 1240px) {
    .word {
      display: inline;
    }
  }
  /* On a telephone: the picture, how it is made, and the knobs. */
  @media (max-width: 600px) {
    .body { flex-direction: column; }
    aside { display: contents; }
    .view canvas { max-height: 24vh; object-fit: contain; }
    .work { order: 1; min-height: 0; }
    .side { order: 2; flex: none; max-height: 30%; border-top: 1px solid var(--line); background: var(--panel); }
  }
</style>
