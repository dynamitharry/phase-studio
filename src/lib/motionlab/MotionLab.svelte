<script lang="ts" module>
  import type { Piece as Copied } from "./machine";
  /** What was copied, also when another machine is opened. */
  let board: Copied | undefined;
</script>

<script lang="ts">
  // Motion Lab: a surface to draw on, things that move, and rules about what happens
  // between them. Everything that is seen here is what the engine plays, and everything a
  // study does can be done from here.
  import { onMount, untrack } from "svelte";
  import {
    ArrowLeft, Bookmark, Camera, ChevronDown, Circle, CircleHelp, Dices, Eraser, Expand, Library, ListMusic, Magnet, Minus, Octagon, PanelRightClose, PanelRightOpen, Pause, Play, Plus, Redo2, RotateCcw, Scan, Shuffle, SkipForward, SlidersVertical,
    SquareStack, Trash2, Type, Undo2, Volume2, VolumeX, X, Rewind,
  } from "lucide-svelte";
  import { askSure } from "../question.svelte";
  import { answers } from "../patch/faces";
  import {
    MOST, about, cleanedMachine, blankMachine, broken, called, circle, copy as cloned, group, groupAt, grids, isClosed, isLive, leftBehind, moved, out, outChoices, outOf, outProps, part, partOf, piece, placedIn, propsOf, read, rounder, rule as newRule, play, simpler, uid, without,
    type Kind, type Machine, type Mechanism, type Out, type Part, type Piece, type Rule,
  } from "./machine";
  import type { Mark, Missed, Note } from "./engine";
  import { AHEAD, Bench } from "./bench";
  import { MOST_KEPT, passage, settled, type Kept } from "./capture";
  import { Eye, roomOf, type Sight } from "./eye";
  import { burst, letGo } from "./burst";
  import { hands, type Spot } from "./gestures";
  import { fitted, grid, paint, toScreen, toWorld, tone, under, type Ink, type View } from "./paint";
  import { studies } from "./studies";
  import { dotOn, firstOf, offers, rulesAbout, saysRule, saysWhen, setsOff, nameOf } from "./words";
  import { signOf, toolbox, tools, type Tool } from "./tools";
  import Keys from "./Keys.svelte";
  import NumBox from "./NumBox.svelte";
  import PartPanel from "./PartPanel.svelte";
  import RuleCard from "./RuleCard.svelte";
  import Strip from "./Strip.svelte";
  import Thumb from "./Thumb.svelte";
  import Steer from "./Steer.svelte";
  import { steers, theremin } from "./steer";

  let { id, m, values, key, sections, cps, song, playing, connected, driven, undoable, redoable, set, turn, begin: began, end, undo: undone, redo: redone, close, voice, keepBars, pieces, keepPiece, keepAll }: {
    id: string;
    m: Machine;
    values: Record<string, any>;
    key: [string, string];
    sections: number[];
    cps: () => number;
    /** Where the song is in bars, or below 0. */
    song: () => number;
    playing: boolean;
    /** Outputs that something in the patch listens to. */
    connected: string[];
    driven: Record<string, string>;
    undoable: boolean; redoable: boolean;
    set: (m: Machine) => void;
    turn: (more: Record<string, any>) => void;
    begin: () => void; end: () => void; undo: () => void; redo: () => void;
    close: () => void;
    /** Give these outputs an instrument in the patch, or all that have none. */
    voice: (only?: string[]) => void;
    keepBars: (o: Out, from: number, bars: number, notes: Kept[]) => void;
    /** Mechanisms in the library. */
    pieces: { id: string; name: string; piece: Piece }[];
    keepPiece: (p: Piece) => void;
    keepAll: () => void;
  } = $props();

  /** A step that can be undone. What the last message offered to take back is then not the last thing any more. */
  const begin = () => { letGo(); offer = undefined; began(); };
  const undo = () => { letGo(); offer = undefined; notice = ""; undone(); }, redo = () => { letGo(); offer = undefined; notice = ""; redone(); };
  const once = (next: Machine) => (begin(), set(next), end());
  let notice = $state(""), offer = $state.raw<{ says: string; do: () => void }>(), noticed: ReturnType<typeof setTimeout>;
  /** Something said over the surface, for as long as it takes to read. */
  function tell(text: string, more?: { says: string; do: () => void }) {
    notice = text;
    offer = more;
    clearTimeout(noticed);
    noticed = setTimeout(() => ((notice = ""), (offer = undefined)), more ? 8000 : 3000 + text.length * 45);
  }
  /** Somebody goes on, so what was said has been read. What can be taken back stays its time. */
  const said = () => { if (!offer) notice = ""; };
  const andUndo = { says: "Undo", do: () => { undo(); notice = ""; } };

  // --- what plays -------------------------------------------------------------------------
  const extra = $derived({ key, sections, set: Object.fromEntries(m.knobs.map((k) => [k.id, values[k.id] ?? k.value])) });
  const say = () => ({ id, machine: m, extra, cps: cps(), song: song(), playing, connected });
  const bench = untrack(() => new Bench(say()));
  $effect(() => { void m; void extra; void playing; void connected; untrack(() => bench.tell(say())); });
  let running = $state(true), aloud = $state(true), loud = $state(0.5), quiet = $state.raw<string[]>([]), sounding = $state(false);
  $effect(() => { bench.quiet = new Set(quiet); });
  const wake = () => { if (aloud) bench.trial.wake(); };
  /** Paused while the song goes on, and about to go on with the next bar that fits. */
  let rests = $state(false), waits = $state(false);
  function toggle() {
    bench.pause();
    rests = bench.follows && bench.shown.paused;
    running = bench.running;
    if (running) asked = undefined;
  }
  function step() {
    const next = bench.step();
    running = false;
    if (!next) return tell(m.rules.length ? "Nothing happens in the next eight bars." : "There are no rules yet, so nothing happens. Tap a line and choose what it does.");
    asked = undefined;
    const r = m.rules.find((r) => r.id === next.rule);
    tell(r ? saysRule(m, r) : "");
  }
  const again = () => (bench.again(1), (running = true), (asked = undefined));
  const over = () => (bench.over(), (asked = undefined), trails.clear());

  // --- what is chosen -----------------------------------------------------------------------
  let tool = $state<Tool>("pick"), kept = $state(false), picked = $state.raw<string[]>([]), many = $state(false), over_ = $state<string>(), tab = $state<"things" | "rules" | "sound" | "why" | "machine">("things"), opened = $state(""), looked = $state.raw<string[]>([]), choosing = $state(false), helping = $state(false), show = $state(false), folded = $state(false), tucked = $state(false), tuning = $state("");
  let asked = $state.raw<{ note?: Note; missed?: Missed; t: number; trace?: string[] }>();
  const chosen = $derived(picked.length === 1 ? partOf(m, picked[0]) : undefined);
  const whole = $derived(m.groups.find((g) => picked.length > 0 && g.parts.length === picked.length && g.parts.every((k) => picked.includes(k))));
  $effect(() => { if (picked.some((k) => !partOf(m, k))) picked = picked.filter((k) => partOf(m, k)); });
  function choose(ids: string[]) {
    // A mechanism that is shut is chosen as one thing.
    picked = [...new Set(ids.flatMap((k) => { const g = groupAt(m, k); return g?.shut ? g.parts : [k]; }))];
    if (picked.length && !show) tab = "things";
    tucked = false;
    said();
  }
  // How it is looked at is remembered here, and is no part of the machine.
  let names = $state(false), snap = $state(false), predict = $state(true), full = $state(false), led = $state(true), shut = $state(false), wide = $state(1200), across = $state(1200), high = $state(900);
  /** Too little room for tools, surface and panel beside each other. */
  const narrow = $derived(wide < 820 && !(high < 480 && across > high));
  /** A phone on its side. The lab then has the whole screen, or there would be nothing left of the surface. */
  const short = $derived(high < 480 && across > high);
  try { const k = JSON.parse(localStorage.getItem("phase-motion-view") ?? "{}"); names = k.names === true; snap = k.snap === true; predict = k.predict !== false; full = k.full === true; led = k.led !== false; shut = k.shut === true; aloud = k.aloud !== false; if (k.loud >= 0 && k.loud <= 1) loud = k.loud; } catch {}
  untrack(() => { bench.aloud = aloud; bench.trial.volume(loud); });
  const looks = () => { try { localStorage.setItem("phase-motion-view", JSON.stringify({ names, snap, predict, full, led, shut, aloud, loud })); } catch {} };
  $effect(() => { const small = narrow || short; untrack(() => (folded = small || shut)); });
  /** Put away, or brought back. On a wide screen it stays so the next time. */
  function fold(yes = !folded) { folded = yes; if (!narrow && !short) ((shut = yes), looks()); }
  /** Another list begins at its top. Before it is drawn, so that a rule that opens can still come into sight. */
  let scroll = $state<HTMLDivElement>();
  $effect.pre(() => { void tab; void picked; untrack(() => scroll && (scroll.scrollTop = 0)); });
  function turnTo(k: typeof tab) {
    folded = narrow && tab === k && !folded;
    tab = k;
    said();
    if (k !== "why") asked = undefined;
  }
  function take(t: Tool, now = false) {
    wake();
    if (t === "clock" || t === "memory" || t === "signal") return void put(part(t, t === "clock" ? { every: 0.25 } : {}));
    if (now) return place(t, [view.x, view.y]);
    if (tool === t && t !== "pick" && t !== "hand") return void ((kept = !kept), tell(kept ? "It stays until you take another tool." : "Once more, and then back to Choose."));
    kept = false;
    tool = t;
    dots = [];
    held = "";
    tell(tools.find((k) => k.id === t)?.says ?? "");
  }
  const back = () => { if (!kept) tool = "pick"; };
  function put(k: Part, more: Part[] = []) {
    if (m.parts.length + more.length >= MOST.parts) return tell(`There are ${MOST.parts} things, and no room for more.`);
    once({ ...m, parts: [...m.parts, k, ...more] });
    choose([k.id]);
    notice = "";
    back();
  }
  const near = (v: number) => +v.toFixed(3);
  /** A place, or how far something is moved: anywhere, or in halves. */
  const step_ = (v: number) => (snap ? Math.round(v * 2) / 2 : near(v));
  /** Something new here. `to` is where the finger let go, when it was dragged. */
  function place(t: Tool, at: [number, number], to?: [number, number]) {
    const free = at;
    if (snap) ((at = [step_(at[0]), step_(at[1])]), to && (to = [step_(to[0]), step_(to[1])]));
    const [x, y] = [near(at[0]), near(at[1])], far = to ? Math.hypot(to[0] - at[0], to[1] - at[1]) : 0, heading = to ? near((Math.atan2(to[1] - at[1], to[0] - at[0]) * 180) / Math.PI) : 0;
    if (t === "path" || t === "wall") return put(part("path", {}, t === "wall" ? { wall: "yes", gate: "yes" } : {}, { points: [near(x - 2), y, near(x + 2), y] }));
    if (t === "body") {
      const on = !to && pathAt(free, 30 / view.z);
      if (on) return put({ ...dotOn(m, on.id, near(on.at), 1) });
      put(part("body", { x, y, speed: near(far * 3), heading }));
      if (!to) tell("It stands still. Drag out the next one to throw it, or let its height be the note and drag it to play.");
      return;
    }
    if (t === "emitter") return put(part("emitter", { x, y, ...(to ? { heading, speed: near(Math.max(1, far * 3)) } : {}) }));
    if (t === "zone") return put(part("zone", to ? { x: near((x + to[0]) / 2), y: near((y + to[1]) / 2), w: near(Math.max(0.3, Math.abs(to[0] - x))), h: near(Math.max(0.3, Math.abs(to[1] - y))) } : { x, y, w: 2.4, h: 2.4 }));
    if (t === "cells") return put(part("cells", to ? { x: near((x + to[0]) / 2), y: near((y + to[1]) / 2), w: near(Math.max(1, Math.abs(to[0] - x))), h: near(Math.max(1, Math.abs(to[1] - y))) } : { x, y, w: 6, h: 6 }));
    if (t === "field") return put(part("field", { x, y, ...(to ? { reach: near(far) } : {}) }));
    if (t === "plant") return put(part("plant", { x, y }));
    if (t === "note") return put(part("note", { x, y }, { text: "" }));
    if (t === "pendulum") {
      const b = part("body", { size: 0.2 });
      return put(part("joint", { x, y, length: near(to ? Math.max(0.4, far) : 3), start: to ? near((Math.atan2(to[0] - x, y - to[1]) * 180) / Math.PI) : 60 }, { form: "swing", a: b.id }), [b]);
    }
    if (t === "switch") {
      const paths = m.parts.filter((k) => k.kind === "path" && k.o.wall !== "yes"), on = pathAt(free, 40 / view.z) ?? (paths[0] && { id: paths[0].id, at: 0.5 }), other = paths.filter((k) => k.id !== on?.id).map((k) => ({ id: k.id, near: nearest(k.id, at) })).sort((a, b) => a.near.far - b.near.far)[0];
      if (!on || !other) return tell("A switch needs two paths: one it stands on, and one it leads to.");
      return put(part("switch", { at: near(on.at), toAt: near(other.near.at) }, { on: on.id, to: other.id }));
    }
    if (t === "spring") {
      const hit = m.parts.find((k) => k.kind === "body" && far_(k.id, free) < 30 / view.z);
      if (!held) { if (!hit) return tell("Tap the dot it is to hold first."); held = hit.id; return tell("Now another dot, or an empty place."); }
      if (hit?.id === held) return;
      const long = hit ? far_(held, spotOf(hit.id) ?? at) : far_(held, at);
      put(part("joint", { x, y, length: near(Math.max(0.2, long)) }, { form: "spring", a: held, ...(hit ? { b: hit.id } : {}) }));
      held = "";
    }
  }
  const run = () => sight?.run;
  /** The design as it can be drawn: the one that runs, until it has everything that the new one has. */
  const drawable = () => { const r = run(); return !r || m.parts.every((k) => r.s.v[k.id]) ? m : r.m; };
  /** With what players have put into the one that is heard. It is seen here, and is no part of the design before somebody keeps it. */
  const withTheirs = () => { const d = drawable(), r = run(), theirs = r ? r.m.parts.filter((k) => k.like && !partOf(d, k.id) && r.s.v[k.id]) : []; return theirs.length ? { ...d, parts: [...d.parts, ...theirs] } : d; };
  /** What is new in the design is in the machine that runs a moment later. */
  const known = (k: string) => { const r = run(); return !!r && !!partOf(r.m, k); };
  const spotOf = (k: string): [number, number] | undefined => { const b = run()?.s.bodies.find((b) => b.p === k); return b && [b.x, b.y]; };
  const far_ = (k: string, at: [number, number]) => { const s = spotOf(k); return s ? Math.hypot(s[0] - at[0], s[1] - at[1]) : Infinity; };
  function nearest(k: string, at: [number, number]) { const r = run(); if (!r || !known(k)) return { at: 0, far: Infinity }; const u = r.nearest(k, at[0], at[1]), q = r.at(k, u); return { at: u, far: Math.hypot(q[0] - at[0], q[1] - at[1]) }; }
  function pathAt(at: [number, number], reach: number) {
    return m.parts.filter((k) => k.kind === "path" && k.o.wall !== "yes" && !k.off).map((k) => ({ id: k.id, ...nearest(k.id, at) })).filter((k) => k.far < reach).sort((a, b) => a.far - b.far)[0];
  }

  // --- the surface ------------------------------------------------------------------------------
  let stage = $state<HTMLDivElement>(), canvas = $state<HTMLCanvasElement>(), bubble = $state<HTMLDivElement>(), w = $state(800), h = $state(500);
  let view: View = { x: 0, y: 0, z: 60, w: 800, h: 500 };
  let dots: number[] = [], drawing: number[] | undefined, held = "", pull: { from: [number, number]; to: [number, number]; tool: Tool } | undefined, box: { from: [number, number]; to: [number, number] } | undefined;
  let sight: Sight | undefined;
  const eye = new Eye(), trails = new Map<number, number[]>();
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fit = () => { view = fitted(m.parts.length ? roomOf(m) : [-6, -4.5, 6, 4.5], w, h, show ? 40 : Math.min(56, w * 0.12, h * 0.12), 130); };
  const zoom = (by: number) => (view = { ...view, z: Math.max(4, Math.min(400, view.z * by)) });
  const change = (k: Part) => once({ ...m, parts: m.parts.map((q) => (q.id === k.id ? k : q)) });
  const put_ = (k: Part) => set({ ...m, parts: m.parts.map((q) => (q.id === k.id ? k : q)) });
  /** A point of a line, moved over the surface, as it is written in a line that may be turned and stretched. */
  function within(k: Part, dx: number, dy: number): [number, number] {
    const n = (key: string, or: number) => (typeof k.v[key] === "number" ? (k.v[key] as number) : or), a = (-n("turn", 0) * Math.PI) / 180, s = n("size", 1) || 1;
    return [(dx * Math.cos(a) - dy * Math.sin(a)) / s, (dx * Math.sin(a) + dy * Math.cos(a)) / s];
  }
  const handles = (k?: Part) => (k?.kind === "path" && k.points!.length <= 26 && known(k.id) ? run()!.line(k.id).line : undefined);
  function handleAt(s: Spot): number {
    const line = handles(chosen);
    if (!line || line.length !== chosen!.points!.length) return -1;
    let best = -1, d = s.coarse ? 26 : 12;
    for (let i = 0; i < line.length; i += 2) { const [x, y] = toScreen(view, line[i], line[i + 1]), q = Math.hypot(x - s.x, y - s.y); if (q < d) ((d = q), (best = i / 2)); }
    return best;
  }
  type Grip = { at: [number, number]; /** Where its line begins, when it has one. */ from?: [number, number]; pull: (q: [number, number]) => Part };
  /** What can be pulled at in the thing that is chosen: its corners, how far it is felt, and which way it is sent. */
  function grips(k?: Part): Grip[] {
    if (!k || many || !known(k.id)) return [];
    const n = (key: string) => k.v[key] as number, fixed = (...keys: string[]) => keys.every((a) => typeof k.v[a] === "number"), to = (v: Record<string, number>): Part => ({ ...k, v: { ...k.v, ...v } });
    if ((k.kind === "zone" || k.kind === "cells") && fixed("x", "y", "w", "h") && !k.o.follow)
      return [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([sx, sy]) => {
        const ox = n("x") - (sx * n("w")) / 2, oy = n("y") - (sy * n("h")) / 2;
        return { at: [n("x") + (sx * n("w")) / 2, n("y") + (sy * n("h")) / 2], pull: (q) => { const w = Math.max(0.3, sx * (step_(q[0]) - ox)), h = Math.max(0.3, sy * (step_(q[1]) - oy)); return to({ w: near(w), h: near(h), x: near(ox + (sx * w) / 2), y: near(oy + (sy * h) / 2) }); } };
      });
    if (k.kind === "field" && fixed("x", "y", "reach") && !k.o.follow) {
      const c: [number, number] = [n("x"), n("y")], least = 34 / view.z;
      return [{ at: [c[0] + (n("reach") || least), c[1]], pull: (q) => { const far = Math.hypot(q[0] - c[0], q[1] - c[1]); return to({ reach: far < least ? 0 : near(Math.min(40, step_(far))) }); } }];
    }
    if (((k.kind === "body" && !swings(k.id)) || k.kind === "emitter") && !k.o.on && fixed("x", "y", "heading", "speed") && !(k.o.still === "yes" || (k.v.speed === 0 && steers(m, k.id).length))) {
      const from: [number, number] = [n("x"), n("y")], a = (n("heading") * Math.PI) / 180, back = n("speed") < 0 ? -1 : 1, long = Math.max(46 / view.z, Math.abs(n("speed")) / 3) * back;
      return [{ from, at: [from[0] + Math.cos(a) * long, from[1] + Math.sin(a) * long], pull: (q) => { const x = step_(q[0]) - from[0], y = step_(q[1]) - from[1], far = Math.hypot(x, y); return to({ heading: Math.round((Math.atan2(y, x) * 180) / Math.PI), speed: far < 46 / view.z ? 0 : near(Math.min(64, far * 3)) }); } }];
    }
    return [];
  }
  const swings = (k: string) => m.parts.some((j) => j.kind === "joint" && j.o.form !== "spring" && j.o.a === k);
  /** The same place tapped twice, soon after each other. */
  let tapped = { of: "", t: 0 };
  function twice(of: string) {
    const now = performance.now(), yes = tapped.of === of && now - tapped.t < 380;
    tapped = { of: yes ? "" : of, t: now };
    return yes;
  }
  function lessPoint(k: Part, i: number) {
    const n = k.points!.length / 2, round = isClosed(k.points!);
    if (n <= (round ? 4 : 2)) return tell("A line needs the points it has left.");
    const p = k.points!.filter((_, a) => Math.floor(a / 2) !== i);
    // A loop begins and ends in the same place, also when that place is taken away.
    if (round && (i === 0 || i === n - 1)) { if (i === 0) p.splice(-2, 2, p[0], p[1]); else p.splice(0, 2, p.at(-2)!, p.at(-1)!); }
    change({ ...k, points: p });
  }
  function morePoint(k: Part, s: Spot) {
    const line = handles(k);
    if (!line || line.length !== k.points!.length || line.length >= MOST.points * 2) return;
    let best = 0, u = 0, far = Infinity;
    for (let i = 0; i < line.length / 2 - 1; i++) {
      const [ax, ay] = toScreen(view, line[2 * i], line[2 * i + 1]), [bx, by] = toScreen(view, line[2 * i + 2], line[2 * i + 3]), dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, v = q ? Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy) / q)) : 0, d = Math.hypot(ax + dx * v - s.x, ay + dy * v - s.y);
      if (d < far) ((far = d), (best = i), (u = v));
    }
    const p = [...k.points!], a = 2 * best;
    p.splice(a + 2, 0, near(p[a] + (p[a + 2] - p[a]) * u), near(p[a + 1] + (p[a + 3] - p[a + 1]) * u));
    change({ ...k, points: p });
  }
  function bend(k: Part, at: [number, number], from: Part, start: [number, number]): Part {
    // What is near the finger follows it, and the rest less and less.
    const p = from.points!, n = p.length / 2, round = isClosed(p), long = [0];
    for (let i = 1; i < n; i++) long.push(long[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]));
    const total = long[n - 1] || 1, u = nearestIn(from, start) * total, [dx, dy] = within(from, at[0] - start[0], at[1] - start[1]), wide = total * 0.09;
    const points = p.map((v, i) => { const q = Math.floor(i / 2); let d = Math.abs(long[q] - u); if (round) d = Math.min(d, total - d); return near(v + (i % 2 ? dy : dx) * Math.exp(-((d / wide) ** 2))); });
    if (round) ((points[2 * n - 2] = points[0]), (points[2 * n - 1] = points[1]));
    return { ...k, points };
  }
  let bentAt = 0;
  const nearestIn = (_k: Part, _at: [number, number]) => bentAt;
  /** So many points that a bend has something to work with. */
  function denser(k: Part): Part {
    const p = k.points!;
    if (p.length >= 48) return k;
    const pts: number[] = [], n = p.length / 2, each = Math.ceil(32 / Math.max(1, n - 1));
    for (let i = 0; i < n - 1; i++) for (let q = 0; q < each; q++) pts.push(near(p[2 * i] + ((p[2 * i + 2] - p[2 * i]) * q) / each), near(p[2 * i + 1] + ((p[2 * i + 3] - p[2 * i + 1]) * q) / each));
    return { ...k, points: [...pts, p[2 * n - 2], p[2 * n - 1]] };
  }
  function finish(points: number[], coarse: boolean, free = false) {
    const n = points.length / 2;
    if (n < 2) return;
    const long = points.reduce((a, _, i) => (i > 1 && i % 2 === 0 ? a + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]) : a), 0), gap = Math.hypot(points[0] - points.at(-2)!, points[1] - points.at(-1)!);
    if (long < 0.15) return;
    // A spiral ends far from where it began, however long it is, and is left open.
    const xs = points.filter((_, i) => !(i % 2)), ys = points.filter((_, i) => i % 2), wide = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    let p = simpler(points, 1.6 / view.z).map(near);
    // Ends that nearly meet are meant to.
    if (p.length > 6 && gap < Math.max((coarse ? 34 : 20) / view.z, wide * 0.12)) { if (gap < 6 / view.z) p = p.slice(0, -2); p = [...p, p[0], p[1]]; }
    if (free) {
      // A hand shakes a little, and a screen answers in steps. Neither was meant.
      let close = 0.35 / view.z;
      const soft = rounder(simpler(p, 2 / view.z), 3);
      do p = simpler(soft, close).map(near); while (p.length > MOST.points * 2 && (close *= 1.5));
    }
    put(part("path", {}, tool === "wall" ? { wall: "yes" } : {}, { points: p }));
  }
  function down(s: Spot) {
    wake();
    said();
    choosing = false;
    const t = tool;
    if (t === "path" || t === "wall") {
      const line = [...s.at];
      drawing = line;
      return {
        move: (q: Spot, slipped: boolean) => { if (slipped && Math.hypot(q.at[0] - line.at(-2)!, q.at[1] - line.at(-1)!) * view.z > 2) line.push(...q.at); },
        up: (q: Spot, slipped: boolean) => {
          drawing = undefined;
          if (slipped) { dots = []; return finish(line, q.coarse, true); }
          // Tapped from place to place. The first or the last place once more, and it is done.
          const same = (i: number) => dots.length > 2 && Math.hypot(dots[i] - q.at[0], dots[i + 1] - q.at[1]) * view.z < (q.coarse ? 26 : 14);
          if (same(dots.length - 2)) { const d = dots; dots = []; return finish(d, q.coarse); }
          if (dots.length > 4 && same(0)) { const d = dots; dots = []; return finish([...d, d[0], d[1]], q.coarse); }
          dots = [...dots, ...q.at];
          if (dots.length === 2) tell("Tap the next place. Tap the last one again when it is done, or the first one to close it.");
        },
        cancel: () => (drawing = undefined),
      };
    }
    if (t === "hand") return byHand(s);
    if (t !== "pick" && t !== "bend") {
      const from = s.at;
      return {
        move: (q: Spot, slipped: boolean) => { if (slipped) pull = { from, to: q.at, tool: t }; },
        up: (q: Spot, slipped: boolean) => { pull = undefined; place(t, from, slipped ? q.at : undefined); },
        cancel: () => (pull = undefined),
      };
    }
    const before = m;
    /** A drag that changes the design. A second finger takes it back. */
    const drag = (f: (q: Spot) => Machine | undefined, tap?: () => void) => {
      let on = false;
      return {
        move: (q: Spot, slipped: boolean) => { if (!slipped) return; if (!on) (begin(), (on = true)); const next = f(q); if (next) set(next); },
        up: () => { if (on) end(); else tap?.(); },
        cancel: () => { if (on) (set(before), end()); },
      };
    };
    if (chosen && t === "bend" && chosen.kind === "path") {
      const from = denser(chosen), r = run();
      bentAt = r && known(chosen.id) ? r.nearest(chosen.id, ...s.at) : 0;
      return drag((q) => ({ ...before, parts: before.parts.map((k) => (k.id === from.id ? bend(from, q.at, from, s.at) : k)) }), () => (tool = "pick"));
    }
    const i = handleAt(s);
    if (chosen && i >= 0) {
      const from = chosen, round = isClosed(from.points!), n = from.points!.length / 2;
      return drag((q) => {
        const [dx, dy] = within(from, step_(q.at[0] - s.at[0]), step_(q.at[1] - s.at[1])), points = [...from.points!];
        for (const a of round && (i === 0 || i === n - 1) ? [0, n - 1] : [i]) ((points[2 * a] = near(from.points![2 * a] + dx)), (points[2 * a + 1] = near(from.points![2 * a + 1] + dy)));
        return { ...before, parts: before.parts.map((k) => (k.id === from.id ? { ...from, points } : k)) };
      }, () => { if (twice(from.id + "/" + i)) lessPoint(from, i); });
    }
    for (const g of grips(chosen)) {
      const [x, y] = toScreen(view, ...g.at);
      if (Math.hypot(x - s.x, y - s.y) < (s.coarse ? 26 : 12)) return drag((q) => { const next = g.pull(q.at); return { ...before, parts: before.parts.map((k) => (k.id === next.id ? next : k)) }; });
    }
    // Cells that are chosen are written in.
    const cells = chosen?.kind === "cells" && known(chosen.id) ? run()?.cellAt(chosen.id, ...s.at) : undefined;
    if (cells && chosen) {
      const from = chosen, to = from.live![cells[1]][cells[0]] === "x" ? "." : "x", rows = from.live!.map((r) => [...r]);
      const write = (at?: [number, number]) => { if (at && rows[at[1]]?.[at[0]] !== undefined && rows[at[1]][at[0]] !== to) ((rows[at[1]][at[0]] = to), set({ ...before, parts: before.parts.map((k) => (k.id === from.id ? { ...from, live: rows.map((r) => r.join("")) } : k)) })); };
      begin();
      write(cells);
      return { move: (q: Spot) => write(run()?.cellAt(from.id, ...q.at)), up: () => end(), cancel: () => (set(before), end()) };
    }
    const hit = under(drawable(), run(), view, s.x, s.y, s.coarse, picked);
    if (!hit) {
      if (many || s.shift) {
        return {
          move: (q: Spot, slipped: boolean) => { if (slipped) box = { from: s.at, to: q.at }; },
          up: () => {
            if (!box) return;
            const [a, b] = [box.from, box.to], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), r = run();
            box = undefined;
            choose([...picked, ...m.parts.filter((k) => {
              const body = r?.s.bodies.find((b) => b.p === k.id), room = body ? [body.x, body.y, body.x, body.y] : k.kind === "switch" && r && known(k.id) && known(k.o.on) ? [...r.at(k.o.on, r.s.v[k.id].at).slice(0, 2), ...r.at(k.o.on, r.s.v[k.id].at).slice(0, 2)] : ["clock", "memory", "signal"].includes(k.kind) ? undefined : roomOf(m, [k.id]);
              return room && room[0] >= x0 && room[2] <= x1 && room[1] >= y0 && room[3] <= y1;
            }).map((k) => k.id)]);
          },
          cancel: () => (box = undefined),
        };
      }
      const v = view;
      return { move: (q: Spot, slipped: boolean) => { if (slipped) view = { ...v, x: v.x - (q.x - s.x) / v.z, y: v.y + (q.y - s.y) / v.z }; }, up: (_: Spot, slipped: boolean) => { if (!slipped) choose([]); }, cancel: () => (view = v) };
    }
    const had = picked.includes(hit);
    if (many || s.shift) return { up: (_: Spot, slipped: boolean) => { if (!slipped) picked = had ? picked.filter((k) => k !== hit) : [...picked, hit]; } };
    if (!had) choose([hit]);
    const ids = had ? picked : picked.length ? picked : [hit], r = run();
    return drag((q) => {
      const dx = step_(q.at[0] - s.at[0]), dy = step_(q.at[1] - s.at[1]);
      return { ...before, parts: before.parts.map((k) => {
        if (!ids.includes(k.id)) return k;
        if (k.kind === "body" && k.o.on) return ids.length > 1 || !r || isLive(k.v.at) ? k : { ...k, v: { ...k.v, at: near(r.nearest(k.o.on, ...q.at)) } };
        if (k.kind === "body") {
          const j = before.parts.find((j) => j.kind === "joint" && j.o.form !== "spring" && j.o.a === k.id);
          if (j) return k;
          if (ids.length === 1 && r && !isLive(k.v.x) && !isLive(k.v.y)) return { ...k, v: { ...k.v, x: step_(q.at[0]), y: step_(q.at[1]) } };
        }
        if (k.kind === "joint" && !ids.includes(k.id)) return k;
        if (k.kind === "switch") return ids.length === 1 && r && partOf(m, k.o.on) && !isLive(k.v.at) ? { ...k, v: { ...k.v, at: near(r.nearest(k.o.on, ...q.at)) } } : k;
        return moved(k, near(dx), near(dy));
      }).map((k) => {
        // The weight of a pendulum is pulled out to where it is to begin.
        const b = k.kind === "joint" && k.o.form !== "spring" && !ids.includes(k.id) && ids.length === 1 && ids[0] === k.o.a;
        return b ? { ...k, v: { ...k.v, start: near((Math.atan2(q.at[0] - (k.v.x as number), (k.v.y as number) - q.at[1]) * 180) / Math.PI) } } : k;
      }) };
    }, () => {
      tucked = false;
      const k = partOf(m, hit);
      if (had && k?.kind === "path" && picked.length === 1 && twice(k.id)) morePoint(k, s);
    });
  }
  /** Fingers on the surface. It is asked once, and looks up everything when it happens. */
  const reach = (node: HTMLElement) => hands(node, { view: () => view, look: (v) => (view = v), down, over: (s) => (over_ = s && (tool === "pick" || tool === "hand") ? under(drawable(), run(), view, s.x, s.y, false, picked) : undefined) }).destroy;
  let recording = $state(false);
  function touched(k: Parameters<Bench["touch"]>[0]) {
    const done = bench.touch(k);
    if (recording) begin(), set({ ...m, touches: [...(m.touches ?? []), done].slice(-MOST.touches) }), end();
  }
  function byHand(s: Spot) {
    const r = run(), hit = under(drawable(), r, view, s.x, s.y, true), k = partOf(m, hit), b = k && (k.kind === "body" || k.kind === "emitter") ? r?.s.bodies.filter((b) => b.p === k.id).sort((a, c) => Math.hypot(a.x - s.at[0], a.y - s.at[1]) - Math.hypot(c.x - s.at[0], c.y - s.at[1]))[0] : undefined;
    if (!k) return;
    if (b && Math.hypot(b.x - s.at[0], b.y - s.at[1]) * view.z < 40) {
      let last: { at: [number, number]; t: number }[] = [], sent = 0;
      return {
        move: (q: Spot) => { const now = performance.now(); last = [...last.filter((p) => now - p.t < 90), { at: q.at, t: now }]; if (now - sent > 40) ((sent = now), touched({ do: "move", of: "u" + b.u, x: near(q.at[0]), y: near(q.at[1]) })); },
        up: (q: Spot, slipped: boolean) => {
          if (!slipped) return touched({ do: "tap", of: k.id, x: near(s.at[0]), y: near(s.at[1]) });
          const a = last[0], dt = a ? ((performance.now() - a.t) / 1000) * cps() : 0;
          if (dt > 0 && !b.on && !b.j) touched({ do: "throw", of: "u" + b.u, x: near(Math.max(-64, Math.min(64, (q.at[0] - a.at[0]) / dt))), y: near(Math.max(-64, Math.min(64, (q.at[1] - a.at[1]) / dt))) });
        },
      };
    }
    if (k.kind === "cells") { let was = ""; const write = (q: Spot) => { const c = run()?.cellAt(k.id, ...q.at); if (c && c.join() !== was) ((was = c.join()), touched({ do: "tap", of: k.id, x: near(q.at[0]), y: near(q.at[1]) })); }; write(s); return { move: write }; }
    return { up: () => touched(k.kind === "signal" ? { do: "send", of: k.id, value: 1 } : { do: "tap", of: k.id, x: near(s.at[0]), y: near(s.at[1]) }) };
  }

  // --- pictures ---------------------------------------------------------------------------------------
  let ink: Ink = { ground: "#050506", ink: "#eee", dim: "#999", line: "#2b2b30", accent: "#a88cff" };
  let shown_ = $state.raw<Ink>(ink);
  function inks() {
    if (!stage) return;
    const probe = document.createElement("i"), all = {} as Record<string, string>;
    stage.append(probe);
    for (const [k, v] of [["ground", "--bg"], ["ink", "--ink"], ["dim", "--sub"], ["line", "--line"], ["accent", "--accent"]]) ((probe.style.color = `var(${v})`), (all[k] = getComputedStyle(probe).color));
    probe.remove();
    ink = { ...(all as any), light: lightness(all.ground) > 0.5 };
    // Pictures in the panels are drawn again only when the colours are others.
    if (JSON.stringify(shown_) !== JSON.stringify(ink)) shown_ = ink;
  }
  function lightness(color: string) {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    c.fillStyle = color;
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    return (r * 0.3 + g * 0.6 + b * 0.1) / 255;
  }
  let vals = $state.raw<Record<string, Record<string, number>>>({}), fired = $state.raw<string[]>([]), why = $state.raw<Record<string, string>>({}), trip = $state.raw<{ rule: string; says: string }>(), slow = $state(false), at = $state(0), follows = $state(false), counts = $state(""), soonest = $state.raw<Mark>();
  let past = $state.raw<({ note: Note; missed?: undefined; t: number } | { note?: undefined; missed: Missed; t: number })[]>([]);
  /** Somebody is about to press something in the list, so it stands still. */
  let reading = $state(false);
  let was = 0;
  function frame() {
    const c = canvas?.getContext("2d");
    if (!c || !canvas) return;
    const dpr = Math.min(show ? 2 : 2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) ((canvas.width = Math.round(w * dpr)), (canvas.height = Math.round(h * dpr)));
    view.w = w;
    view.h = h;
    const t = bench.at(), p = bench.shown, seen = eye.look(p, asked ? asked.t : t);
    slow = !seen;
    if (seen) sight = seen;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    if (!show) grid(c, view, ink);
    if (!sight) return;
    const here = asked ? asked.t : t, ran = p.run(here), marks: Mark[] = [], soon: Mark[] = [];
    for (let i = ran.marks.length - 1; i >= 0; i--) { const a = ran.marks[i]; if (a.t < here - 0.4) break; if (a.t <= here + 1e-6) marks.push(a); }
    if (!asked && m.rules.length && p.ready(t + 1)) {
      const list = p.run(t + 0.5).marks, first = new Set<string>();
      for (let i = Math.max(0, list.length - 900); i < list.length; i++) { const a = list[i]; if (a.t > t && a.t < t + 1 && a.rule && !first.has(a.rule)) (first.add(a.rule), soon.push(a)); }
    }
    if (Math.abs(here - was) > 0.3 || here < was) trails.clear();
    // In a pause the trails stay as they are.
    if (here !== was && !(bench.follows && p.still(here))) {
      const most = show ? 150 : 60, live = new Set<number>();
      for (const b of sight.run.s.bodies) {
        const q = sight.at(b.u) ?? [b.x, b.y], line = trails.get(b.u) ?? [];
        live.add(b.u);
        line.push(...q);
        if (line.length > most * 2) line.splice(0, line.length - most * 2);
        trails.set(b.u, line);
      }
      for (const u of trails.keys()) if (!live.has(u)) trails.delete(u);
    }
    was = here;
    const trace = asked?.trace;
    paint(c, view, withTheirs(), sight, ink, { build: !show, picked: show ? [] : picked, over: show ? undefined : over_, marks, soon: show || !predict ? [] : soon, trails: calm() ? undefined : trails, lit: trace ?? looked, names: names && !show, ...(trace ? { only: trace } : {}) });
    if (!show) marks_(c);
    soonest = soon.sort((a, b) => a.t - b.t)[0];
    // The offers stand by what is chosen, and go along with it.
    if (bubble) {
      const place = anchor();
      if (place) {
        const [x, y] = beside(place, bubble.offsetWidth, bubble.offsetHeight);
        bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }
    }
  }
  let laid: [number, number] = [0, 0], laidFor = "";
  /** Where the offers hide least of what they are about, and nothing that is said or pressed. */
  function beside(at: [number, number], bw: number, bh: number): [number, number] {
    const key = spotFor + "/" + bw + "/" + bh + "/" + w + "/" + h;
    if (laidFor === key) return laid;
    laidFor = key;
    const k = partOf(m, picked[0]), pts: [number, number][] = [at];
    if (picked.length === 1 && k) {
      const r = run(), line = k.kind === "path" && r && known(k.id) ? r.line(k.id).line : undefined;
      if (line) for (let i = 0; i < line.length; i += 2) pts.push(toScreen(view, line[i], line[i + 1]));
      for (const g of grips(k)) pts.push(toScreen(view, ...g.at));
    }
    if (!pts[1] && k && !["clock", "memory", "signal", "body"].includes(k.kind)) { const [a, b, c, d] = roomOf(m, picked); for (const x of [a, c]) for (const y of [b, d]) pts.push(toScreen(view, x, y)); }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), top = 64, low = h - bh - 54,
      put = (x: number, y: number): [number, number] => [Math.max(8, Math.min(w - bw - 8, x)), Math.max(top, Math.min(low, y))],
      all = [put(x1 + 24, y0 - 12), put(x1 + 24, at[1] - bh / 2), put(x0 - bw - 24, y0 - 12), put(at[0] + 26, y0 - bh - 22), put(at[0] + 26, y1 + 26), put(w, 0), put(0, 0), put(w, h), put(0, h)];
    let least = Infinity;
    for (const q of all) {
      const under = pts.filter((p) => p[0] > q[0] - 14 && p[0] < q[0] + bw + 14 && p[1] > q[1] - 14 && p[1] < q[1] + bh + 14).length / pts.length, cost = under * 4000 + Math.hypot(q[0] + bw / 2 - at[0], q[1] + bh / 2 - at[1]);
      if (cost < least) ((least = cost), (laid = q));
    }
    return laid;
  }
  let spot: [number, number] | undefined, spotFor = "";
  /** It keeps to one place while the thing moves, or nobody could tap it. */
  function anchor(): [number, number] | undefined {
    // One that stands still takes the offers along when it is dragged.
    const rests = chosen?.kind === "body" && !chosen.o.on && chosen.v.speed === 0 && typeof chosen.v.x === "number" && typeof chosen.v.y === "number" && !swings(chosen.id) ? [chosen.v.x, chosen.v.y] as [number, number] : undefined;
    const now = picked.join() + "/" + (rests ?? "") + "/" + m.parts.length + "/" + view.z.toFixed(1) + view.x.toFixed(1) + view.y.toFixed(1);
    if (spotFor === now && spot) return spot;
    spotFor = now;
    const k = partOf(m, picked[0]), r = run();
    if (!k || !r) return (spot = undefined);
    const b = r.s.bodies.find((b) => b.p === k.id);
    if (b) return (spot = toScreen(view, ...(rests ?? ([b.x, b.y] as [number, number]))));
    if (k.kind === "switch" && known(k.id) && known(k.o.on)) return (spot = toScreen(view, ...(r.at(k.o.on, r.s.v[k.id].at).slice(0, 2) as [number, number])));
    if (["clock", "memory", "signal"].includes(k.kind)) return (spot = [w - 40, h - 20]);
    const [x0, y0, x1, y1] = roomOf(m, [k.id]);
    return (spot = toScreen(view, (x0 + x1) / 2, y1));
  }
  /** Where the notes are, for a dot whose place decides them: lines over the surface like on a stave. */
  function lanes(c: CanvasRenderingContext2D) {
    const r = run();
    if (!r) return;
    for (const p of m.parts) {
      if (p.kind !== "body") continue;
      const s = steers(m, p.id).find((k) => k.aim === "step"), v = s?.out.v.step, b = r.s.bodies.find((b) => b.p === p.id);
      if (!s || !b || !isLive(v) || !v.range || !v.into || !r.s.v[s.out.id]) continue;
      const [x, y] = toScreen(view, b.x, b.y), up = s.axis === "y", on = Math.round(r.s.v[s.out.id].step), [r0, r1] = v.range, [i0, i1] = v.into;
      c.save();
      c.font = `600 11px ${getComputedStyle(document.documentElement).getPropertyValue("--mono") || "monospace"}`;
      if (chosen === p && !v.curve && !v.then?.length && i1 !== i0) for (let n = Math.ceil(Math.min(i0, i1)); n <= Math.max(i0, i1); n++) {
        const at = r0 + ((n - i0) * (r1 - r0)) / (i1 - i0), [lx, ly] = toScreen(view, at, at), here = n === on, name = pitchName(r.pitched(s.out.id, n)), close = Math.abs(((r1 - r0) / (i1 - i0)) * view.z) < (up ? 13 : 30);
        c.globalAlpha = here ? 0.9 : 0.22; c.strokeStyle = c.fillStyle = here ? ink.accent : ink.ink; c.lineWidth = here ? 1.5 : 1;
        c.beginPath(); if (up) (c.moveTo(0, ly), c.lineTo(w, ly)); else (c.moveTo(lx, 0), c.lineTo(lx, h)); c.stroke();
        c.globalAlpha = here ? 1 : 0.6;
        if (here || !close || n % 7 === 0) up ? c.fillText(name, 8, ly - 3) : c.fillText(name, lx + 4, 14);
      }
      c.globalAlpha = 1; c.fillStyle = ink.accent;
      c.fillText(pitchName(r.pitched(s.out.id, on)), x - 9, y - Math.max(8, b.r * view.z) - 7);
      c.restore();
    }
  }
  function marks_(c: CanvasRenderingContext2D) {
    c.lineWidth = 1.5;
    c.strokeStyle = ink.accent;
    const line = handles(chosen);
    if (line && line.length === chosen!.points!.length) for (let i = 0; i < line.length; i += 2) { const [x, y] = toScreen(view, line[i], line[i + 1]); c.fillStyle = ink.ground; c.fillRect(x - 4.5, y - 4.5, 9, 9); c.strokeRect(x - 4.5, y - 4.5, 9, 9); }
    lanes(c);
    for (const g of grips(chosen)) {
      const [x, y] = toScreen(view, ...g.at);
      if (g.from) {
        const [a, b] = toScreen(view, ...g.from), d = Math.hypot(x - a, y - b) || 1, dx = (x - a) / d, dy = (y - b) / d;
        const rest = chosen!.v.speed === 0, gone = rest ? 20 : 9;
        c.setLineDash([3, 4]); if (!rest) { c.beginPath(); c.arc(a, b, 7, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(a + dx * gone, b + dy * gone); c.lineTo(x - dx * 8, y - dy * 8); c.stroke(); c.setLineDash([]);
      }
      c.fillStyle = ink.ground; c.beginPath(); if (g.from || chosen!.kind === "field") c.arc(x, y, 6, 0, 7); else c.rect(x - 5.5, y - 5.5, 11, 11); c.fill(); c.stroke();
    }
    for (const pts of [drawing, dots]) if (pts?.length) {
      c.strokeStyle = ink.ink; c.lineWidth = tool === "wall" ? 4 : 2; c.beginPath();
      for (let i = 0; i < pts.length; i += 2) { const [x, y] = toScreen(view, pts[i], pts[i + 1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      if (pts === dots) for (let i = 0; i < pts.length; i += 2) { const [x, y] = toScreen(view, pts[i], pts[i + 1]); c.fillStyle = ink.accent; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    }
    if (pull) {
      const [x0, y0] = toScreen(view, ...pull.from), [x1, y1] = toScreen(view, ...pull.to);
      c.strokeStyle = ink.ink; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath();
      if (pull.tool === "zone") c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, 7); else if (pull.tool === "cells") c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); else if (pull.tool === "field") c.arc(x0, y0, Math.hypot(x1 - x0, y1 - y0), 0, 7); else { c.moveTo(x0, y0); c.lineTo(x1, y1); }
      c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(pull.tool === "pendulum" ? x1 : x0, pull.tool === "pendulum" ? y1 : y0, 6, 0, 7); c.stroke();
    }
    if (box) { const [x0, y0] = toScreen(view, ...box.from), [x1, y1] = toScreen(view, ...box.to); c.strokeStyle = ink.accent; c.setLineDash([4, 4]); c.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); c.setLineDash([]); }
    if (picked.length > 1) { const [x0, y0, x1, y1] = roomOf(m, picked.filter((k) => !["clock", "memory", "signal"].includes(partOf(m, k)?.kind ?? ""))), a = toScreen(view, x0, y1), b = toScreen(view, x1, y0); if (Number.isFinite(a[0])) { c.strokeStyle = ink.accent; c.globalAlpha = 0.6; c.setLineDash([2, 4]); c.strokeRect(a[0] - 10, a[1] - 10, b[0] - a[0] + 20, b[1] - a[1] + 20); c.setLineDash([]); c.globalAlpha = 1; } }
  }
  const goes = $derived(follows ? !rests : running),
    does = $derived(follows ? (rests ? "Go on with the song" : "Pause only this machine") : running ? "Pause the machine" : "Run the machine");
  /** What the panels say. Six times a second is enough to read. */
  function report() {
    const p = bench.shown, t = bench.t, r = p.run(t);
    at = t;
    follows = bench.follows;
    running = bench.running;
    rests = follows && p.paused;
    waits = follows && !rests && p.still(t);
    sounding = bench.trial.on;
    if (sight) vals = { ...sight.run.s.v };
    const now: string[] = [], miss: Record<string, string> = {}, last = new Map<string, number>();
    for (let i = r.marks.length - 1; i >= 0 && r.marks[i].t > t - 2; i--) { const a = r.marks[i]; if (!a.rule || a.t > t) continue; if (a.t > t - 0.12) now.push(a.rule); if (!last.has(a.rule)) last.set(a.rule, a.t); }
    for (let i = r.missed.length - 1; i >= 0 && r.missed[i].t > t - 2; i--) { const a = r.missed[i]; if (a.t <= t && !miss[a.rule] && !((last.get(a.rule) ?? -1) > a.t)) miss[a.rule] = a.why; }
    fired = now;
    why = miss;
    const bad = r.trips.findLast((a) => a.t <= t && a.t > t - 2);
    if (bad?.says !== trip?.says || bad?.rule !== trip?.rule) trip = bad;
    const s = sight?.run.s;
    counts = s ? `${s.bodies.length} ${s.bodies.length === 1 ? "dot" : "dots"} · ${s.waits.length} waiting · ${Math.round((s.work / 30e6) * 100)}% of the work a bar may take` : "";
    if (tab === "why" && !asked && !reading) {
      const notes = m.outs.flatMap((o) => (o.kind === "level" ? [] : p.notes(o.id, Math.max(0, t - 2), t + 0.001))).map((note) => ({ note, t: note.r })), missed = r.missed.filter((a) => a.t <= t && a.t > t - 2).map((missed) => ({ missed, t: missed.t }));
      past = [...notes, ...missed].filter((a) => a.t <= t).sort((a, b) => b.t - a.t).slice(0, 24);
    }
  }
  onMount(() => {
    fit();
    let n = 0, req = 0;
    const loop = () => {
      req = requestAnimationFrame(loop);
      if (n % 90 === 0) inks();
      bench.tell(say());
      frame();
      if (n++ % 10 === 0) report();
    };
    loop();
    (window as any).motionBench = Object.assign(bench, { look: () => view });
    return () => { letGo(); cancelAnimationFrame(req); clearTimeout(noticed); clearTimeout(slept); bench.close(); if ((window as any).motionBench === bench) delete (window as any).motionBench; if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  });
  let first = true;
  $effect(() => { void w; void h; void show; untrack(() => { if (first || show || narrow) fit(); if (w > 100) first = false; }); });

  // --- why ---------------------------------------------------------------------------------------------
  function ask(q: { note?: Note; missed?: Missed; t: number }) {
    const n = q.note, r = m.rules.find((r) => r.id === (n?.rule ?? q.missed!.rule)), ids = [n?.of, n?.it?.part, n?.other?.part, q.missed?.it?.part, r?.when.of].filter((k): k is string => !!k && !!partOf(m, k));
    if (!bench.follows && bench.running) toggle();
    // A hair after, so that it stands where it happened.
    asked = { ...q, trace: [...new Set(ids)] };
    tab = "why";
    folded = false;
  }
  const pitchName = (p = 60) => ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][((Math.round(p) % 12) + 12) % 12] + (Math.floor(Math.round(p) / 12) - 1);
  const bars = (t: number) => `bar ${Math.floor(t) + 1}, ${(Math.floor((t % 1) * 16) / 4 + 1).toFixed(2)}`;

  // --- sound --------------------------------------------------------------------------------------------
  const newOut = (kind: Out["kind"]) => (now: Machine): { machine: Machine; id: string } => {
    if (now.outs.length >= MOST.outs) return { machine: now, id: (now.outs.find((o) => o.kind === kind) ?? now.outs[0]).id };
    const n = now.outs.filter((o) => o.kind === kind).length, hitNames = ["Kick", "Snare", "Hat", "Wood", "Bell"], name = kind === "hits" ? (hitNames[n] ?? `Hits ${n + 1}`) : kind === "level" ? `Level${n ? " " + (n + 1) : ""}` : n ? `Notes ${n + 1}` : "Notes",
      o = out(name, kind, kind === "notes" ? { octave: [4, 3, 5, 2][n % 4] } : {}, kind === "level" ? {} : { voice: kind === "hits" ? (["kick", "snare", "hat", "wood", "bell"][n] ?? "wood") : ["glass", "pluck", "soft", "bass"][n % 4] });
    return { machine: { ...now, outs: [...now.outs, o] }, id: o.id };
  };
  const changeOut = (o: Out, done = true) => (done ? once : set)({ ...m, outs: m.outs.map((k) => (k.id === o.id ? o : k)) });
  let alone = $state<{ id: string; was: Record<string, boolean> }>();
  /** Only this one is heard, and still is: an undo or a mute ends it. */
  const only = $derived(alone && m.outs.some((o) => o.id === alone!.id) && m.outs.every((o) => o.kind === "level" || !!o.off === (o.id !== alone!.id)) ? alone.id : "");
  function solo(o: Out) {
    const was = only ? alone!.was : Object.fromEntries(m.outs.map((k) => [k.id, !!k.off]));
    if (only === o.id) {
      once({ ...m, outs: m.outs.map((k) => ({ ...k, off: was[k.id] || undefined })) });
      alone = undefined;
      return;
    }
    alone = { id: o.id, was };
    once({ ...m, outs: m.outs.map((k) => ({ ...k, off: k.id === o.id ? undefined : k.kind === "level" ? k.off : true })) });
  }
  let keptBars = $state(4);
  function capture(o: Out) {
    // The bars that were heard last, from a bar line. Nothing has played yet: the first ones.
    const from = Math.max(0, Math.floor(bench.t) - keptBars), { notes, left } = passage(bench.shown, o, from, keptBars);
    if (!notes.length) return tell(`${o.name} played nothing in ${keptBars === 1 ? "that bar" : "those bars"}.`);
    if (left) tell(`Only the first ${MOST_KEPT} notes have room.`);
    keepBars(o, from, keptBars, notes);
  }

  // --- parts of its own ---------------------------------------------------------------------------------
  function duplicate(ids = picked) {
    if (m.parts.length + ids.length > MOST.parts) return tell(`There are ${MOST.parts} things, and no room for more.`);
    const own = m.groups.find((g) => g.parts.length === ids.length && g.parts.every((k) => ids.includes(k))), placed = placedIn(m, piece(m, ids, own?.name ?? "Copy"), 0.8, -0.8), g = placed.machine.groups.at(-1)!;
    // Without a mechanism to be a copy of, they are only things.
    once(own ? placed.machine : { ...placed.machine, groups: placed.machine.groups.slice(0, -1) });
    picked = g.parts;
  }
  function remove(ids: string[]) {
    const name = ids.length === 1 ? called(m, ids[0]) : (whole?.name ?? `${ids.length} things`), next = without(m, ids), less = m.rules.length - next.rules.length;
    once(next);
    picked = [];
    many = false;
    tell(`${name} removed${less ? `, and ${less} ${less === 1 ? "rule" : "rules"} with it` : ""}.`, andUndo);
  }
  function removeRule(r: Rule) {
    once({ ...m, rules: m.rules.filter((k) => k.id !== r.id) });
    if (asked) asked = undefined;
    tell(`${r.name ? `“${r.name}”` : "The rule"} removed.`, andUndo);
  }
  function copyRule(r: Rule) {
    if (m.rules.length >= MOST.rules) return tell(`There is room for ${MOST.rules} rules.`);
    const c = { ...cloned(r), id: uid() };
    once({ ...m, rules: [...m.rules, c] });
    opened = c.id;
  }
  function paste() {
    if (!board) return tell("Nothing is copied yet.");
    if (m.parts.length + board.parts.length > MOST.parts || m.rules.length + board.rules.length > MOST.rules) return tell("There is no room for it.");
    const placed = placedIn(m, board, 0.8, -0.8), g = placed.machine.groups.at(-1)!;
    once(board.name ? placed.machine : { ...placed.machine, groups: placed.machine.groups.slice(0, -1) });
    picked = g.parts;
    tab = "things";
  }
  function gather() {
    const free = picked.filter((k) => !groupAt(m, k));
    if (!free.length) return tell("They belong to a mechanism already.");
    if (m.groups.length >= MOST.groups) return tell(`There is room for ${MOST.groups} mechanisms.`);
    const p = piece(m, free, ""), left = leftBehind(m, free), g = group(`Mechanism ${m.groups.length + 1}`, free, p.rules.map((r) => r.id));
    once({ ...m, groups: [...m.groups, g] });
    picked = free;
    many = false;
    tell(left.length ? `${left.length} ${left.length === 1 ? "rule" : "rules"} also need something outside it, and stay in the machine.` : "It is one thing now, with a pace of its own. Keep it in the library, or make a copy.");
  }
  const changeGroup = (g: Mechanism, done = true) => (done ? once : set)({ ...m, groups: m.groups.map((k) => (k.id === g.id ? g : k)) });
  function insert(p: Piece) {
    if (m.parts.length + p.parts.length > MOST.parts || m.rules.length + p.rules.length > MOST.rules) return tell("There is no room for it.");
    const done = placedIn(m, p, m.parts.length ? near(view.x - centre(p)[0]) : 0, m.parts.length ? near(view.y - centre(p)[1]) : 0);
    once(done.machine);
    picked = done.machine.groups.at(-1)!.parts;
    choosing = false;
    tab = "things";
    tell(`${done.machine.groups.at(-1)!.name} is in the machine, with things and rules of its own.`);
  }
  const centre = (p: Piece): [number, number] => { const b = roomOf({ ...blankMachine(), parts: p.parts, rules: p.rules }); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  function dial(id: string, key: string) {
    if (m.knobs.length >= MOST.knobs) return tell(`There is room for ${MOST.knobs} knobs.`);
    const p = propsOf(m, id)!.props.find((a) => a.key === key)!, k = partOf(m, id) ?? outOf(m, id), old = k!.v[key];
    if (isLive(old)) return;
    const wide = p.max - p.min > 60, min = wide ? Math.max(p.min, Math.min(old < 0 ? old * 3 : 0, old)) : p.min, max = wide ? Math.min(p.max, Math.max(10, Math.abs(old) * 3)) : p.max, base = called(m, id) + " " + p.label, knob = { id: uid(), name: base.length > 24 ? p.label[0].toUpperCase() + p.label.slice(1) : base, min: +min.toFixed(3), max: +max.toFixed(3), value: old };
    const v = read("value", knob.id), swap = <T extends { id: string; v: Record<string, any> }>(q: T): T => (q.id === id ? { ...q, v: { ...q.v, [key]: v } } : q);
    once({ ...m, knobs: [...m.knobs, knob], parts: m.parts.map(swap), outs: m.outs.map(swap), groups: m.groups.map((g) => (g.parts.includes(id) ? { ...g, knobs: [...g.knobs, id + "/" + key] } : g)) });
    tell(`${knob.name} is a knob on the module now. It can be moved by a cable, and played from a Portable.`);
  }
  const knobsOf = (g: Mechanism) => m.knobs.filter((k) => [...m.parts.filter((p) => g.parts.includes(p.id)), ...m.rules.filter((r) => g.rules.includes(r.id))].some((q) => JSON.stringify(q).includes(`"${k.id}"`)));

  // --- the design as a whole ------------------------------------------------------------------------------
  type Shot = { name: string; m: Machine };
  const shelf = () => "phase-motion-shots-" + id;
  let shots = $state.raw<Shot[]>([]), mine = $state.raw<Machine>(), tried = $state(-1);
  const keepShots = () => { try { localStorage.setItem(shelf(), JSON.stringify(shots)); return true; } catch { return false; } };
  const kept_ = (k: any): Shot[] => (k?.m && Array.isArray(k.m.parts) ? [{ name: String(k.name ?? "Snapshot").slice(0, 60), m: cleanedMachine(k.m) }] : []);
  onMount(() => {
    try { const list = JSON.parse(localStorage.getItem(shelf()) ?? "[]"); if (Array.isArray(list)) shots = list.slice(-8).flatMap(kept_); } catch {}
    // The lab was left while another one was compared with. What had been put aside is not lost.
    try { const [aside] = kept_({ m: JSON.parse(localStorage.getItem(shelf() + "-mine") ?? "null") }); localStorage.removeItem(shelf() + "-mine"); if (aside) { snap_("Yours before comparing", aside.m); tell("You left while comparing. What was yours is under Snapshots."); } } catch {}
  });
  /** Room for eight. One that was kept by itself goes before one that somebody has asked for. */
  function snap_(name?: string, of = m) {
    const next = Math.max(0, ...shots.map((s) => +(/^Snapshot (\d+)$/.exec(s.name)?.[1] ?? 0))) + 1;
    let list = [...shots], lost = "";
    if (list.length >= 8) { const free = (n: number) => n !== tried, own = list.findIndex((s, n) => free(n) && s.name.startsWith("Before ")), i = own >= 0 ? own : list.findIndex((_, n) => free(n)); if (i < tried) tried--; lost = list[i].name; list = list.filter((_, n) => n !== i); }
    shots = [...list, { name: name ?? `Snapshot ${next}`, m: cloned(of) }];
    if (!keepShots()) return tell("There is no room to keep it after the page closes. It is here until then.");
    if (!name) tell(lost ? `Kept as it is now. There is room for eight, so ${lost} is gone.` : "Kept as it is now. Go on, and compare whenever you like.");
  }
  function compare(i: number) {
    if (tried < 0) { mine = m; try { localStorage.setItem(shelf() + "-mine", JSON.stringify(m)); } catch {} }
    if (tried === i) { once(mine!); settle(); return; }
    once(cloned(shots[i].m));
    tried = i;
  }
  function settle() { tried = -1; mine = undefined; try { localStorage.removeItem(shelf() + "-mine"); } catch {} }
  function rename(i: number, name: string) { shots = shots.map((s, n) => (n === i ? { ...s, name } : s)); keepShots(); }
  function forget(i: number) { shots = shots.filter((_, n) => n !== i); if (tried >= 0) settle(); keepShots(); }
  const something = $derived(m.parts.length > 0 || m.rules.length > 0);
  async function load(next: Machine, name: string) {
    const had = something;
    if (had) {
      if (name === "Blank" && !(await askSure("Clear the surface?", "Everything on it goes. A snapshot is kept first, and Undo brings it back too.", "Clear"))) return;
      // While another one is compared with, it is the one that was put aside that would be lost.
      if (tried >= 0 && mine) snap_("Yours before comparing", mine); else snap_(`Before ${name}`);
    }
    const turned = Object.fromEntries(next.knobs.map((k) => [k.id, k.value]));
    begin();
    set(next);
    if (next.knobs.length) turn(turned);
    end();
    choosing = false;
    picked = [];
    opened = "";
    asked = undefined;
    settle();
    bench.tell(say());
    requestAnimationFrame(() => { if (!bench.follows) { bench.over(); bench.run(true); } fit(); trails.clear(); });
    tab = name === "Blank" ? "things" : "machine";
    if (name === "Blank" ? had : true) tell(name === "Blank" ? "The surface is clear. What was there is under Snapshots." : had ? `This is ${name}. Yours is under Snapshots.` : `This is ${name}. Take it apart, and see what happens.`, had ? andUndo : undefined);
  }
  function startHere() {
    const r = run();
    if (!r) return;
    const { machine, without: lost } = settled(m, r);
    once(machine);
    tell("It begins from here now." + (lost.length ? " But " + lost.join(", and ") + "." : ""));
  }
  function addRule(of?: string) {
    if (m.rules.length >= MOST.rules) return tell(`There is room for ${MOST.rules} rules.`);
    const r = newRule(firstOf(m, of), [play((m.outs.find((o) => o.kind !== "level") ?? m.outs[0]).id)]);
    once({ ...m, rules: [...m.rules, r] });
    opened = r.id;
    tab = "rules";
  }
  /** What a new rule is most likely about: something that is waited for often, and that no rule waits for yet. */
  const likely = () => { const free = (k: Part) => !m.rules.some((r) => r.when.of === k.id), rides = (k: Part) => m.parts.some((q) => q.o.on === k.id), order = ["clock", "zone", "path", "cells", "plant", "signal", "switch", "body", "emitter"]; return m.parts.filter((k) => order.includes(k.kind)).sort((a, b) => +free(b) - +free(a) || +rides(a) - +rides(b) || order.indexOf(a.kind) - order.indexOf(b.kind))[0]; };
  const setRule = (r: Rule) => set({ ...m, rules: m.rules.map((k) => (k.id === r.id ? r : k)) });
  const ruleOnce = (r: Rule) => (begin(), setRule(r), end());
  function shift(r: Rule, by: number) {
    const i = m.rules.indexOf(r), to = i + by;
    if (to < 0 || to >= m.rules.length) return;
    const list = m.rules.filter((k) => k !== r);
    list.splice(to, 0, r);
    once({ ...m, rules: list });
  }
  const listed = $derived(tab === "things" && picked.length ? m.rules.filter((r) => picked.some((k) => rulesAbout(m, k).includes(r))) : m.rules);
  const off = $derived(chosen ? setsOff(m, chosen.id) : []);
  const wrong = $derived(broken(m).filter((k) => k.part)), wrongRules = $derived(broken(m).some((k) => k.rule));
  /** Nothing can cross a line while nothing moves. */
  const still = $derived(!m.parts.some((k) => ["body", "emitter"].includes(k.kind)) && !m.rules.length);
  const beside_ = $derived(!show && !tucked && !(narrow && !folded));
  const able = $derived(!show && tab === "things" && chosen && !many && tool === "pick" ? offers(m, chosen.id, newOut).map((o) => (still && o.says.startsWith("Put a dot") ? { ...o, main: true } : still ? { ...o, main: false } : o)).sort((a, b) => +!!b.main - +!!a.main).slice(0, 5) : []);
  const nexts = $derived(beside_ ? able : []);
  function accept(o: (typeof nexts)[number]) {
    const before = m, next = o.do(m);
    wake();
    if (!bench.follows && !bench.running) toggle();
    once(next);
    const made = next.rules.find((r) => !before.rules.some((k) => k.id === r.id));
    if (made) { opened = made.id; if (made.do[0].do === "play") tell(voiceSays(outOf(next, made.do[0].to)!)); }
    const born = next.parts.find((k) => !before.parts.some((q) => q.id === k.id) && k.kind === "body");
    if (born && !made) tell(born.v.speed === 0 && !born.o.on ? "Another dot. Tap it to choose what its place decides." : "Another dot, in a time of its own. Tap it to change how fast it goes.");
  }
  const voiceName = (o: Out) => outChoices.find((c) => c.key === "voice")!.options.find(([k]) => k === o.o.voice)?.[1] ?? "";
  const voiceSays = (o: Out) => (connected.includes(o.id) ? `${o.name} plays what it is connected to in the patch.` : `You hear the trial voice ${voiceName(o)}. Connect ${o.name} in the patch to give it an instrument.`);
  /** One thing to do next, for somebody who has not done it before. It is gone as soon as it is done. */
  /** The three things a machine needs before it is heard as somebody wants it. */
  const stages = $derived([
    { says: "Something that moves", how: "A dot, a pendulum, cells or a clock", done: m.parts.some((k) => ["body", "emitter", "clock", "cells", "plant"].includes(k.kind)), act: "Take a dot", go: () => take("body") },
    { says: "Something that plays", how: "Tap a dot or a line, and choose what it does", done: m.rules.some((r) => r.do.some((a) => a.do === "play")), act: "", go: undefined as (() => void) | undefined },
    { says: "A sound of its own", how: "Until then you hear a trial voice", done: m.outs.some((o) => connected.includes(o.id)), act: "Choose", go: () => { tab = "sound"; } },
  ]);
  /** The note that a dot stands on, when its place decides it. */
  function noteOf(id: string) {
    const o = steers(m, id).find((k) => k.aim === "step")?.out, r = sight?.run;
    return o && vals[o.id] && r?.s.v[o.id] ? pitchName(r.pitched(o.id, vals[o.id].step ?? 0)) : undefined;
  }
  /** A loop, a dot on it and a line across: the first machine that most would build. */
  function loopOf(m: Machine): Machine {
    const ring = part("path", {}, {}, { points: circle(2.6) }), line = part("path", {}, {}, { points: [0, 0.6, 0, 3.8] }), o = m.outs.find((k) => k.kind === "notes") ?? newOut("notes")(m).machine.outs.at(-1)!;
    return { ...m, outs: m.outs.includes(o) ? m.outs : [...m.outs, o], parts: [...m.parts, ring, line, part("body", { speed: 1, at: 0 }, { on: ring.id, pace: "laps" })], rules: [...m.rules, newRule({ on: "cross", of: line.id }, [play(o.id)])] };
  }
  /** An empty surface says how to begin, until a tool is taken. In the panel instead when that covers most of it. */
  const hello = $derived(!show && !m.parts.length && tool === "pick" && !(narrow && !folded));
  const hint = $derived.by(() => {
    const paths = m.parts.filter((k) => k.kind === "path"), moving = m.parts.some((k) => ["body", "emitter", "clock", "cells", "plant"].includes(k.kind));
    if (tool === "path" || tool === "wall") return dots.length ? "" : "Draw with a finger. A loop closes by itself.";
    if (!m.parts.length) return "";
    if (!moving && paths.length) return "Now something that moves: take Dot and tap the line.";
    if (moving && !m.rules.length && m.parts.some((k) => k.kind === "body" && k.o.on) && paths.length < 2) return "Draw another line across its way.";
    if (!m.rules.length && picked.length === 0) return paths.length ? "Tap a line and choose what happens when it is crossed." : "Tap it, and choose what it does.";
    return "";
  });
  let leaving = -1e9;
  function typed(e: KeyboardEvent) {
    if (e.key !== "Escape") leaving = -1e9;
    if ((e.target as Element).closest?.("input:not([type=range]), select, textarea, dialog") || document.querySelector("dialog[open]")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") return void (e.preventDefault(), e.shiftKey ? redo() : undo());
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && picked.length) return void (e.preventDefault(), duplicate());
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") return void (e.preventDefault(), redo());
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !show && !getSelection()?.toString()) {
      const k = e.key.toLowerCase();
      if (k === "a" && m.parts.length) return void (e.preventDefault(), (tool = "pick"), choose(m.parts.map((q) => q.id)));
      if ((k === "c" || k === "x") && picked.length) {
        board = piece(m, picked, whole?.name ?? "");
        if (k === "x") remove(picked); else tell(`${chosen ? called(m, chosen.id) : (whole?.name ?? `${picked.length} things`)} copied. It can be put in another machine too.`);
        return void e.preventDefault();
      }
      if (k === "v") return void (e.preventDefault(), paste());
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === "Escape") {
      if (show) leave();
      else if (helping) helping = false;
      else if (choosing) choosing = false;
      else if (dots.length) dots = [];
      else if (asked) asked = undefined;
      else if (tool !== "pick") ((tool = "pick"), (kept = false));
      else if (picked.length) picked = [];
      // One Esc too many is easily pressed, so it takes two to leave.
      else if (performance.now() - leaving < 2500) close();
      else ((leaving = performance.now()), tell("Esc once more goes back to the patch."));
    } else if ((e.key === "Delete" || e.key === "Backspace") && picked.length && !show) remove(picked);
    else if (by && picked.length && (e.target as Element) === stage) {
      const far = e.shiftKey ? 1 : 0.1;
      burst("move " + picked.join(), begin, () => set({ ...m, parts: m.parts.map((k) => (picked.includes(k.id) ? (k.kind === "body" && k.o.on && !isLive(k.v.at) ? { ...k, v: { ...k.v, at: near((((k.v.at as number) + (by[0] || by[1]) * far * 0.1) % 1 + 1) % 1) } } : moved(k, by[0] * far, by[1] * far)) : k)) }), end);
    } else if (e.key === "Enter" && (e.target as Element) === stage && tool !== "pick" && tool !== "hand") place(tool, [view.x, view.y]);
    else if (e.key === ".") step();
    else if (e.key === ",") again();
    else if (e.repeat) return;
    else if (e.key.toLowerCase() === "r") toggle();
    else if (show) return;
    else if (e.key === "?") helping = !helping;
    else if (e.key === "\\") fold();
    else if (e.key === "0") fit();
    else if (e.key === "+" || e.key === "=") zoom(1.25);
    else if (e.key === "-") zoom(0.8);
    else {
      const t = tools.find((t) => t.key === e.key.toLowerCase());
      if (!t || e.shiftKey) return;
      take(t.id);
    }
    e.preventDefault();
    e.stopPropagation();
  }
  let root = $state<HTMLDivElement>(), awake = $state(true), slept: ReturnType<typeof setTimeout>;
  /** On a wall there is only the machine, until somebody reaches for it. */
  function stir() {
    if (!show) return;
    awake = true;
    clearTimeout(slept);
    slept = setTimeout(() => (awake = false), 2600);
  }
  function outside(e: PointerEvent) {
    leaving = -1e9;
    if (choosing && !(e.target as Element).closest?.(".shelf, .from, dialog")) choosing = false;
    if (helping && !(e.target as Element).closest?.(".keys, .ask")) helping = false;
  }
  function perform() {
    show = true;
    picked = [];
    asked = undefined;
    tool = "hand";
    wake();
    choosing = helping = false;
    stir();
    tell(matchMedia("(pointer: coarse)").matches ? "Push, throw and tap." : "Push, throw and tap. Esc leaves.");
    void root?.requestFullscreen?.().catch(() => {});
  }
  function leave() {
    show = false;
    tool = "pick";
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    requestAnimationFrame(fit);
  }
  /** A slider moved with the keys is a step that can be undone too. */
  const byKeys = (id: string) => (e: KeyboardEvent) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) burst("knob " + id, begin, () => {}, end); };
  const made = studies.map((s) => ({ ...s, m: s.make() }));
  /** What stands beside its name in the list: what it is, unless the name says so already, and where it goes. */
  const beingOf = (k: Part) => [k.name ? about[k.kind].title.toLowerCase() : "", k.o.on && partOf(m, k.o.on) ? "on " + called(m, k.o.on) : ""].filter(Boolean).join(", ");
  const racks: Kind[] = ["clock", "memory", "signal"];
</script>

<svelte:window bind:innerWidth={across} bind:innerHeight={high} onkeydown={(e) => (stir(), typed(e))} onpointerdown={outside} onfullscreenchange={() => { if (show && !document.fullscreenElement && document.fullscreenEnabled) leave(); }} />

{#snippet knobs()}
  {#each m.knobs as k (k.id)}
    <label class="knob"><span>{k.name}</span><input type="range" min={k.min} max={k.max} step={(k.max - k.min) / 200} value={values[k.id] ?? k.value} style:--v={((((values[k.id] ?? k.value) as number) - k.min) / (k.max - k.min)) * 100 + "%"} disabled={!!driven[k.id]} title={driven[k.id] ? `Moved by ${driven[k.id]}` : ""} onpointerdown={begin} onpointerup={end} onpointercancel={end} onkeydown={byKeys(k.id)} oninput={(e) => { turn({ [k.id]: +e.currentTarget.value }); if (recording) touched({ do: "set", of: k.id, value: +e.currentTarget.value }); }} /><output>{+(vals[k.id]?.value ?? values[k.id] ?? k.value).toFixed(k.max - k.min > 20 ? 0 : 2)}{k.unit ?? ""}</output></label>
  {/each}
{/snippet}

{#snippet trial(o: Out)}
  <p class="hint">{connected.includes(o.id) ? "Connected in the patch, and heard there." : `Not connected. What you hear is the trial voice ${voiceName(o)}.`}{#if !connected.includes(o.id)} <button class="do" onclick={() => { voice([o.id]); tell(`${o.name} has an instrument in the patch now. It is heard when the song plays.`); }}>Give it an instrument</button>{/if}</p>
{/snippet}

{#snippet tag(name: string)}
  <strong><span>{name}</span><button aria-label="Put these offers away" title="Put these away. Tap it again to see them." onclick={() => (tucked = true)}><X /></button></strong>
{/snippet}

{#snippet doing()}
  {#if chosen}
    {#if chosen.kind === "body"}<Steer {m} id={chosen.id} {once} {tell} add={newOut("notes")} now={noteOf(chosen.id)} />{/if}
    {#if chosen.kind !== "note"}
      <h3>What it does</h3>
      {#each listed as r (r.id)}{@render card(r)}{/each}
      {#if off.length}<p class="hint">{listed.length ? "It can also set these off" : "By itself nothing, but it can set these off"}:</p>{#each off.slice(0, 5) as r (r.id)}<button class="sets" onpointerenter={() => (looked = [r.when.of ?? ""])} onpointerleave={() => (looked = [])} onclick={() => { looked = []; tab = "rules"; opened = r.id; }}>{saysRule(m, r)}</button>{/each}{#if off.length > 5}<p class="hint">And {off.length - 5} more, under Rules.</p>{/if}{/if}
      {#if !listed.length && !(off.length && beside_)}<p class="hint">{off.length ? "" : !steers(m, chosen.id).length ? "Nothing in the sound yet." : "Nothing more than that."}{!beside_ && able.length ? " Choose what happens:" : ""}</p>{/if}
      {#if !beside_ && able.length}<div class="wrap">{#each able as o (o.says)}<button class={{ main: o.main }} onclick={() => accept(o)}><Plus />{o.says}</button>{/each}</div>{/if}
      <button class="add" onclick={() => addRule(chosen!.id)}><Plus />When something happens to it</button>
    {/if}
  {/if}
{/snippet}

{#snippet begins()}
  <h3>Begin with one tap</h3>
  <button class="big" onclick={() => { wake(); const a = theremin(m, newOut("notes")); once(a.machine); choose([a.id]); tucked = true; if (narrow) folded = true; tell("Drag the dot. Up is a higher note, right is louder."); }}><b>A dot you play</b><small>Where it stands is the note</small></button>
  <button class="big" onclick={() => { wake(); once(loopOf(m)); if (narrow) folded = true; requestAnimationFrame(fit); tell("A dot goes round and plays when it passes the line. Drag the line."); }}><b>A loop that plays</b><small>A dot goes round, and passes a line</small></button>
  <button class="big" onclick={() => (choosing = true)}><b>Something that is made</b><small>Take a whole machine apart</small></button>
{/snippet}

{#snippet lead()}
  <section class="lead" aria-label="How it is built">
    {#if !m.parts.length && !hello}{@render begins()}{/if}
    <h3>How it is built</h3>
    <ol>
      {#each stages as s, i (s.says)}<li class={{ done: s.done, now: !s.done && stages.slice(0, i).every((k) => k.done) }}><b>{s.done ? "✓" : i + 1}</b><div><span>{s.says}</span><small>{s.how}</small></div>{#if !s.done && s.go}<button onclick={s.go}>{s.act}</button>{/if}</li>{/each}
    </ol>
    <button class="small" onclick={() => ((led = false), looks())}>Do not show this again</button>
  </section>
{/snippet}

{#snippet card(r: Rule)}
  <RuleCard {m} {r} {full} all={() => ((full = !full), looks())} open={opened === r.id} lit={fired.includes(r.id)} missed={asked ? undefined : why[r.id]} set={setRule} once={ruleOnce} {begin} {end} toggle={() => (opened = opened === r.id ? "" : r.id)} remove={() => removeRule(r)} copy={() => copyRule(r)} shift={(by) => shift(r, by)} look={(ids) => (looked = ids)} />
{/snippet}

<div class={["lab", { show, narrow, short: short && !show, open: !folded, asleep: show && !awake }]} data-lab="motion" bind:this={root} bind:clientWidth={wide} onpointermove={stir} onpointerdown={stir} role="presentation">
  {#if !show}
    <header>
      <button class="back" onclick={close}><ArrowLeft />Patch</button>
      <input class="title" aria-label="Name of the machine" maxlength="40" value={m.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) once({ ...m, name }); else e.currentTarget.value = m.name; }} />
      <button aria-label="Begin from" class="from" aria-expanded={choosing} onclick={() => ((choosing = !choosing), (helping = false))}><Bookmark /><span>Begin from</span></button>
      <button aria-label="Snapshot" title="Keep this version, to compare with" onclick={() => snap_()}><Camera /><span>Snapshot</span></button>
      <span class="grow"></span>
      <button aria-label="Perform" title="Only the machine, over the whole screen" onclick={perform}><Expand /><span>Perform</span></button>
      <button class="ask" aria-label="Gestures and keys" title="Gestures and keys ( ? )" aria-expanded={helping} onclick={() => ((helping = !helping), (choosing = false))}><CircleHelp /></button>
      <button aria-label="Undo" title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
      <button aria-label="Redo" title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
    </header>
  {/if}
  {#if tried >= 0 && !show}
    <div class="bar"><span>This is <b>{shots[tried]?.name}</b>. Yours is kept aside.</span><button onclick={() => compare(tried)}>Back to mine</button><button onclick={settle}>Go on from this one</button></div>
  {/if}
  {#if trip && !show}
    <div class="bar warn" role="status"><span>{trip.says}.{#if trip.rule} It was the rule “{m.rules.find((r) => r.id === trip!.rule)?.name ?? (m.rules.find((r) => r.id === trip!.rule) ? saysWhen(m, m.rules.find((r) => r.id === trip!.rule)!.when) : "that is gone")}”.{/if}</span>{#if m.rules.some((r) => r.id === trip!.rule)}<button onclick={() => { tab = "rules"; opened = trip!.rule; picked = []; folded = false; }}>Open the rule</button><button onclick={() => { const r = m.rules.find((r) => r.id === trip!.rule)!; ruleOnce({ ...r, off: true }); }}>Leave it out</button>{/if}</div>
  {/if}

  <div class="body">
    {#if !show}
      <div class="rail" role="toolbar" aria-label="Tools" aria-orientation="vertical">
        {#each toolbox as g (g.name)}
          <div class="kin" role="group" aria-label={g.name}>
            {#each g.tools as t (t.id)}
              <button class={{ kept: tool === t.id && kept }} aria-pressed={tool === t.id} title={`${t.says} ( ${t.key.toUpperCase()} )`} data-tool={t.id} style:--hue={t.kind ? tone(shown_, t.kind) : undefined} onclick={(e) => take(t.id, e.detail === 0 && !["pick", "hand", "spring"].includes(t.id))}><t.icon /><span>{t.label}</span></button>
            {/each}
          </div>
        {/each}
      </div>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div class={["stage", tool, { over: !!over_ && tool === "pick" }]} bind:this={stage} bind:clientWidth={w} bind:clientHeight={h} tabindex="0" role="application" aria-label={`The surface of ${m.name}. ${m.parts.length} things and ${m.rules.length} rules. Everything on it is listed under Things.`}
      {@attach reach} oncontextmenu={(e) => e.preventDefault()}>
      <canvas bind:this={canvas} style:width={w + "px"} style:height={h + "px"}></canvas>
      {#if notice || (hint && !show && !choosing)}<p class={["next", { said: notice }]} role="status">{notice || hint}{#if notice && offer}<button onclick={() => offer?.do()}>{offer.says}</button>{/if}</p>{/if}
      {#if !show}
        {#if folded && !narrow}<button class="unfold" title="The panel ( \ )" onclick={() => fold(false)}><PanelRightOpen />Panel</button>{/if}
        <div class="corner">
          <div class="zoom"><button title="Further away ( − )" aria-label="Further away" onclick={() => zoom(0.8)}><Minus /></button><button title="Everything in sight ( 0 )" aria-label="Everything in sight" onclick={fit}><Scan /></button><button title="Nearer ( + )" aria-label="Nearer" onclick={() => zoom(1.25)}><Plus /></button></div>
          <button aria-label="Several" aria-pressed={many} title="Tap several, or draw round them" onclick={() => { many = !many; tool = "pick"; tell(many ? "Tap one after the other, or draw a frame round them." : ""); }}><SquareStack /><span>Several</span></button>
          <button aria-label="Ahead" aria-pressed={predict} title="Rings where something is about to happen" onclick={() => ((predict = !predict), looks())}><Circle /><span>Ahead</span></button>
          <button aria-label="Names" aria-pressed={names} title="Say what everything is called" onclick={() => ((names = !names), looks())}><Type /><span>Names</span></button>
          <button aria-label="Steps" aria-pressed={snap} title="What is put or moved goes in even steps" onclick={() => ((snap = !snap), looks())}><Magnet /><span>Steps</span></button>
        </div>
        {#if nexts.length || (picked.length > 1 && !tucked && !(narrow && !folded))}
          <div class="bubble" bind:this={bubble} role="group" aria-label={`What to do with ${chosen ? called(m, chosen.id) : "these"}`}>
            {#if picked.length > 1}
              {@render tag(whole?.name ?? `${picked.length} things`)}
              {#if !whole}<button class="main" onclick={gather}><SquareStack />Make them one mechanism</button>{/if}
              <button onclick={() => duplicate()}><Plus />Another copy</button>
              {#if whole}<button onclick={() => keepPiece(piece(m, whole!.parts, whole!.name))}><Library />Keep in the library</button><button onclick={() => { const g = whole!; changeGroup({ ...g, shut: g.shut ? undefined : true }); if (g.shut) picked = []; }}>{whole.shut ? "Open its inside" : "Close it"}</button>{/if}
              <button onclick={() => remove(picked)}><Trash2 />Remove</button>
            {:else if chosen}
              {@render tag(called(m, chosen.id))}
              {#each nexts as o (o.says)}<button class={{ main: o.main }} onclick={() => accept(o)}>{o.says}</button>{/each}
              {#if folded}<button onclick={() => ((folded = false), (tab = "things"))}><SlidersVertical />All about it</button>{/if}
            {/if}
          </div>
        {/if}
      {/if}
      {#if hello}<div class="hello" role="group" aria-label="Begin">{@render begins()}<p class="hint">Or take a tool and draw.</p></div>{/if}
      {#if slow}<p class="working" role="status">Working out how it got here. It is silent until then.</p>{/if}
    </div>

    {#if !show}
      <aside class={{ folded }}>
        <nav>
          {#each [["things", "Things"], ["rules", "Rules"], ["sound", "Sound"], ["why", "Why"], ["machine", "Machine"]] as const as [k, name] (k)}<button aria-pressed={tab === k} onclick={() => turnTo(k)}>{name}{#if k === "things" ? wrong.length : k === "rules" && wrongRules}<i title="Something here points at nothing"></i>{/if}</button>{/each}
          <button class="fold" aria-label={folded ? "Show the panel" : "Hide the panel"} title={folded ? "Show the panel ( \\ )" : "Hide the panel ( \\ )"} aria-expanded={!folded} onclick={() => fold()}><PanelRightClose /></button>
        </nav>
        <div class="scroll" bind:this={scroll} hidden={folded}>
          {#if tab === "things"}
            {#if chosen && !many}
              <PartPanel {m} k={chosen} now={vals[chosen.id]} {change} set={put_} {begin} {end} dial={(key) => dial(chosen!.id, key)} remove={() => remove([chosen!.id])} copy={() => duplicate([chosen!.id])} back={() => choose([])} {tell} bending={tool === "bend"} {full} all={() => ((full = !full), looks())} does={doing} bend={() => { tool = tool === "bend" ? "pick" : "bend"; if (tool === "bend") tell("Pull at the line. What is near your finger follows."); }} />
            {:else if whole}
              {const g = $derived(whole)}
              <div class="top"><input class="name" aria-label="Name of the mechanism" maxlength="40" value={g.name} onchange={(e) => changeGroup({ ...g, name: e.currentTarget.value.trim() || g.name })} /><button class="small" aria-pressed={!g.off} title={g.off ? "Use it again" : "Leave it out for now"} onclick={() => changeGroup({ ...g, off: g.off ? undefined : true })}>{g.off ? "Off" : "On"}</button></div>
              <p class="hint">{g.parts.length} things and {g.rules.length} rules that belong together. A copy has things, rules and knobs of its own.</p>
              <NumBox {m} label="pace" unit="×" says="How fast time goes for everything in it" value={g.v.rate} set={(v) => changeGroup({ ...g, v: { ...g.v, rate: v } }, false)} {begin} {end} min={0} max={16} step={0.01} log now={vals[g.id]?.rate} />
              <div class="wrap"><button onclick={() => duplicate(g.parts)}><Plus />Another copy</button><button onclick={() => keepPiece(piece(m, g.parts, g.name))}><Library />Keep in the library</button><button onclick={() => changeGroup({ ...g, shut: g.shut ? undefined : true })}>{g.shut ? "Open its inside" : "Close it"}</button><button onclick={() => (once({ ...m, groups: m.groups.filter((k) => k.id !== g.id) }), tell("They are things among the others again."))}>Take apart</button></div>
              <h3>What it shows outside</h3>
              {#each knobsOf(g) as k (k.id)}<p class="sock">Knob <b>{k.name}</b></p>{/each}
              {#each m.parts.filter((k) => g.parts.includes(k.id) && k.kind === "signal" && k.o.way) as k (k.id)}<p class="sock">{k.o.way === "out" ? "Signal out" : "Way in"} <b>{called(m, k.id)}</b></p>{/each}
              {#each m.outs.filter((o) => m.rules.some((r) => g.rules.includes(r.id) && r.do.some((a) => a.to === o.id))) as o (o.id)}<p class="sock">Output <b>{o.name}</b></p>{/each}
              <p class="hint">Make a knob of any number with the slider sign beside it. A Signal in it can be a way in.</p>
            {:else if !many && !picked.length && led && stages.some((s) => !s.done)}{@render lead()}
            {/if}
            {#if !chosen || many}
              {#if many}<p class="hint">Tap those that belong together, here or on the surface.</p>{/if}
              {#if !whole && m.groups.length}
                <h3>Mechanisms</h3>
                {#each m.groups as g (g.id)}<button class={["thing", { off: g.off }]} onclick={() => (picked = g.parts)}><SquareStack /><span>{g.name}</span><small>{g.parts.length} things</small></button>{/each}
              {/if}
              {#each [["Without a place", racks], ["On the surface", (Object.keys(about) as Kind[]).filter((k) => !racks.includes(k))]] as [string, Kind[]][] as [head, kinds] (head)}
                {#if m.parts.some((k) => kinds.includes(k.kind))}
                  <h3>{head}</h3>
                  {#each m.parts.filter((k) => kinds.includes(k.kind)) as k (k.id)}
                    {const Sign = $derived(signOf(k.kind))}
                    <div class="pair">
                      <button class={["thing", { off: k.off, on: picked.includes(k.id) }]} aria-pressed={picked.includes(k.id)} onpointerenter={() => (looked = [k.id])} onpointerleave={() => (looked = [])} onclick={(e) => (many || e.shiftKey ? (picked = picked.includes(k.id) ? picked.filter((q) => q !== k.id) : [...picked, k.id]) : choose([k.id]))}><Sign color={picked.includes(k.id) ? "currentColor" : tone(shown_, k.kind)} /><span>{called(m, k.id)}</span><small>{k.kind === "clock" ? `every ${isLive(k.v.every) ? "…" : +(k.v.every as number).toFixed(3)}` : k.kind === "memory" || k.kind === "signal" ? +(vals[k.id]?.value ?? 0).toFixed(2) : beingOf(k)}</small></button>
                      {#if k.kind === "signal" && k.o.way !== "level"}<button class="small" title="Send it once, by hand" onclick={() => (wake(), touched({ do: "send", of: k.id, value: 1 }))}>Send</button>{/if}
                    </div>
                  {/each}
                {/if}
              {/each}
              {#each wrong as q}<button class="hint warn link" onclick={() => choose([q.part!])}>{called(m, q.part)}: {q.says}</button>{/each}
            {/if}
          {:else if tab === "rules"}
            <p class="hint">All of them are asked, from the top down, each time something happens.</p>
            {#each m.rules as r (r.id)}{@render card(r)}{/each}
            <button class="add" onclick={() => addRule(picked[0] ?? likely()?.id)}><Plus />New rule</button>
          {:else if tab === "sound"}
            <div class="wrap"><button aria-pressed={aloud} onclick={() => { aloud = !aloud; bench.aloud = aloud; looks(); if (aloud) wake(); else bench.trial.hush(); }}>{#if aloud}<Volume2 />{:else}<VolumeX />{/if}Trial voices</button><input class="grow" type="range" min="0" max="1" step="0.01" aria-label="How loud the trial voices are" value={loud} style:--v={loud * 100 + "%"} oninput={(e) => { loud = +e.currentTarget.value; bench.trial.volume(loud); }} onchange={looks} /></div>
            {#each m.outs as o, i (o.id)}
              <section class={["out", { off: o.off }]} style:--hue={answers[i % answers.length]}>
                <div class="top"><input class="name" aria-label="Name of the output" maxlength="24" value={o.name} onchange={(e) => changeOut({ ...o, name: e.currentTarget.value.trim() || o.name })} />
                  <button class="small" aria-pressed={!!o.off} title="Silent, but still there" onclick={() => changeOut({ ...o, off: o.off ? undefined : true })}>Mute</button>
                  {#if o.kind !== "level"}<button class="small" aria-pressed={only === o.id} title="Only this one" onclick={() => solo(o)}>Solo</button>{/if}
                  {#if m.outs.length > 1}<button class="small" aria-label={`Remove ${o.name}`} title="Remove it" onclick={() => { once(without(m, [o.id])); tell(`${o.name} removed.`, andUndo); }}><Trash2 /></button>{/if}
                </div>
                {#if o.kind === "level"}
                  <p class="hint">A movement for others to follow: a filter, a shader, a reverb. <meter min="0" max="1" value={bench.shown.run(at).level(o.id, at)}></meter></p>
                  <NumBox {m} label="value" says="0 to 1 is what the patch reads" value={o.v.value} set={(v) => changeOut({ ...o, v: { ...o.v, value: v } }, false)} {begin} {end} min={0} max={1} step={0.01} now={vals[o.id]?.value} />
                  <NumBox {m} label="smooth" unit="bars" value={o.v.smooth} set={(v) => changeOut({ ...o, v: { ...o.v, smooth: v } }, false)} {begin} {end} min={0} max={2} step={0.01} still />
                {:else}
                  {@render trial(o)}
                  {#each outChoices.filter((c) => (o.kind === "notes" || c.key === "grid" || c.key === "voice") && (full || ["grid", "scale", "voice"].includes(c.key) || (o.o[c.key] ?? c.value) !== c.value)) as c (c.key)}
                    <div class="line"><label for={o.id + c.key} title={c.says}>{c.label}</label><select id={o.id + c.key} value={o.o[c.key]} onchange={(e) => changeOut({ ...o, o: { ...o.o, [c.key]: e.currentTarget.value } })}>{#each c.options as [v, name] (v)}<option value={v}>{name}</option>{/each}</select></div>
                  {/each}
                  {#each outProps.filter((p) => !["value", "smooth"].includes(p.key) && (o.kind === "notes" || ["swing", "force"].includes(p.key)) && !(p.key === "swing" && !o.o.grid) && (full || ["octave", "force"].includes(p.key) || isLive(o.v[p.key]) || o.v[p.key] !== p.value)) as p (p.key)}
                    <NumBox {m} label={p.label} value={o.v[p.key]} set={(v) => changeOut({ ...o, v: { ...o.v, [p.key]: v } }, false)} {begin} {end} min={p.min} max={p.max} step={p.step} unit={p.unit} log={p.log} says={p.says} now={vals[o.id]?.[p.key]} or={p.value} dial={() => dial(o.id, p.key)} />
                  {/each}
                  <div class="line"><button class="do" title="As notes of their own in the patch, that can be edited and exported as Strudel" onclick={() => capture(o)}><ListMusic />Keep the last</button><select aria-label="How many bars" value={keptBars} onchange={(e) => (keptBars = +e.currentTarget.value)}>{#each [1, 2, 4, 8] as n (n)}<option value={n}>{n} {n === 1 ? "bar" : "bars"}</option>{/each}</select></div>
                {/if}
              </section>
            {/each}
            <button class="rest" aria-expanded={full} onclick={() => ((full = !full), looks())}><ChevronDown />{full ? "Only what matters most" : "Everything about them"}</button>
            {#if m.outs.length < MOST.outs}<div class="wrap">{#each [["notes", "Notes"], ["hits", "Drum hits"], ["level", "A movement"]] as [k, name] (k)}<button onclick={() => once(newOut(k as Out["kind"])(m).machine)}><Plus />{name}</button>{/each}</div>{/if}
            <p class="hint">Hits at the same moment sound together, up to “at once”. A note in time waits for the next place in the grid and is never early. What you change is heard after {Math.round(AHEAD * 1000)} milliseconds at the latest, or after what the song has already sent off.</p>
          {:else if tab === "why"}
            {#if asked}
              {const n = $derived(asked.note)}
              {const r = $derived(m.rules.find((r) => r.id === (asked!.note?.rule ?? asked!.missed!.rule)))}
              <div class="answer">
                <button class="small right" onclick={() => (asked = undefined)}><X />Let go</button>
                {#if n}
                  <h3>{outOf(m, n.out)?.name} {outOf(m, n.out)?.kind === "hits" ? "was struck" : `played ${pitchName(n.pitch)}`}</h3>
                  <ol>
                    {#if n.it}<li><b>{called(m, n.it.part)}</b> at {n.it.x.toFixed(2)} across, {n.it.y.toFixed(2)} up</li>{/if}
                    {#if n.of && n.of !== n.it?.part}<li>met <b>{called(m, n.of)}</b></li>{/if}
                    <li>in {bars(n.r)}</li>
                    {#if r}<li>and the rule says: {saysRule(m, r)}</li>{:else}<li>by a rule that is gone</li>{/if}
                    {#each Object.entries(n.read) as [k, v] (k)}<li>{k.split(": ")[0] === "force" ? "loudness" : k.split(": ")[0] === "long" ? "length" : "pitch"} from the {nameOf(k.split(": ")[1])}, which was <b>{+v.toFixed(2)}</b></li>{/each}
                    <li>{n.q - n.r > 1e-3 ? `it waited ${(((n.q - n.r) / cps()) * 1000).toFixed(0)} ms for the ${grids.find(([k]) => k === outOf(m, n.out)?.o.grid)?.[1] ?? "grid"}` : "it was heard as it happened"}, {Math.round(n.force * 100)}% hard, for {+n.long.toFixed(3)} bars</li>
                  </ol>
                {:else if asked.missed}
                  <h3>Nothing was played</h3>
                  <ol>{#if r}<li>{saysWhen(m, r.when)}, in {bars(asked.missed.t)}</li>{/if}<li>but <b>{asked.missed.why}</b></li></ol>
                {/if}
                {#if r}{@render card(r)}{/if}
              </div>
            {:else}
              <p class="hint">Tap a note below the surface, or one here, to see what made it. A cross is something that happened without being played.</p>
              <div role="presentation" onpointerenter={() => (reading = true)} onpointerleave={() => ((reading = false), (looked = []))}>
              {#each past as q, i (i)}
                <button class="thing" onclick={() => { reading = false; looked = []; ask(q); }} onpointerenter={() => (looked = (q.note ? [q.note.of, q.note.it?.part] : [q.missed!.it?.part]).filter((k): k is string => !!k))}>{#if q.note}<span>{outOf(m, q.note.out)?.name}{outOf(m, q.note.out)?.kind === "hits" ? "" : " " + pitchName(q.note.pitch)}</span><small>{called(m, q.note.it?.part ?? q.note.of)}, {bars(q.t)}</small>{:else}<span class="warn">× {q.missed!.why}</span><small>{bars(q.t)}</small>{/if}</button>
              {:else}<p class="hint">Nothing in the last two bars.</p>{/each}
              </div>
            {/if}
          {:else}
            {#if m.about}<div class="try"><b>Try this</b><p>{m.about}</p></div>{/if}
            {#if m.knobs.length}<div class="top"><h3>Knobs</h3><button class="small" aria-pressed={tuning === "knobs"} onclick={() => (tuning = tuning === "knobs" ? "" : "knobs")}>Edit</button></div>
              {#if tuning !== "knobs"}{@render knobs()}{:else}
                <div class="line small-line head_" aria-hidden="true"><span>name</span><small>lowest</small><small>highest</small></div>
                {#each m.knobs as k (k.id)}
                  <div class="line small-line"><input aria-label="Name of the knob" maxlength="24" value={k.name} onchange={(e) => once({ ...m, knobs: m.knobs.map((q) => (q.id === k.id ? { ...q, name: e.currentTarget.value.trim() || q.name } : q)) })} />{#each ["min", "max"] as const as side (side)}<input class="tiny" inputmode="decimal" aria-label={side === "min" ? "Lowest" : "Highest"} value={k[side]} onchange={(e) => { const v = parseFloat(e.currentTarget.value.replace(",", ".")); if (Number.isFinite(v) && (side === "min" ? v < k.max : v > k.min)) once({ ...m, knobs: m.knobs.map((q) => (q.id === k.id ? { ...q, [side]: v } : q)) }); else e.currentTarget.value = String(k[side]); }} />{/each}<button class="small" aria-label={`Remove the knob ${k.name}`} title="Remove it" onclick={() => once(without({ ...m, parts: m.parts.map((p) => ({ ...p, v: Object.fromEntries(Object.entries(p.v).map(([a, v]) => [a, isLive(v) && v.of === k.id && !v.then?.length && !v.range ? (values[k.id] ?? k.value) : v])) })) }, [k.id]))}><X /></button></div>
                {/each}
              {/if}
            {/if}
            <h3>Dice</h3>
            <div class="wrap"><button title="Another throw" onclick={() => once({ ...m, seed: Math.floor(Math.random() * 1000) })}><Dices />Throw again</button><button aria-pressed={m.locked} title="The same throws every time it starts over" onclick={() => once({ ...m, locked: !m.locked })}>{m.locked ? "The same each time" : "New each time"}</button><small>number {m.seed}</small></div>
            <h3>Time</h3>
            <div class="line"><label for={id + "again"}>starts over</label><select id={id + "again"} value={m.again} onchange={(e) => once({ ...m, again: +e.currentTarget.value })}>{#each [[0, "never, it runs on"], [1, "every bar"], [2, "every 2 bars"], [4, "every 4 bars"], [8, "every 8 bars"], [16, "every 16 bars"], [32, "every 32 bars"], [64, "every 64 bars"], [-1, "at each section of the song"]] as [v, name] (v)}<option value={v}>{name}</option>{/each}</select></div>
            <h3>Begin again</h3>
            <div class="wrap">
              <button title="Dots, cells and plants stand where they were drawn. What the rules remember stays." onclick={() => touched({ do: "reset", of: "things" })}><RotateCcw />Things back</button>
              <button title="Memories, clocks, counters and waiting actions begin again. What moves goes on." onclick={() => touched({ do: "reset", of: "rules" })}><Eraser />Forget</button>
              <button title="What you see now is what it begins from" onclick={startHere}><Shuffle />Start from here</button>
              <button onclick={() => load({ ...blankMachine(), name: m.name }, "Blank")}><Trash2 />Clear the surface</button>
            </div>
            <h3>By hand</h3>
            <div class="wrap"><button aria-pressed={recording} onclick={() => { recording = !recording; tell(recording ? "What you do with Play it and the knobs is written down with its time, and done again." : "Not written down any more."); if (recording) tool = "hand"; }}><Circle />Write down what I do</button>{#if m.touches?.length}<button onclick={() => { const { touches: _, ...rest } = m; once(rest as Machine); }}>Forget {m.touches.length} {m.touches.length === 1 ? "touch" : "touches"}</button>{/if}</div>
            <p class="hint">The same design, dice and written touches give the same music each time. A touch that is not written down, or a cable from something live, does not come back.</p>
            <h3>Snapshots</h3>
            {#each shots as s, i (s)}<div class="pair shot"><button class={["thing", { on: tried === i }]} aria-pressed={tried === i} title={tried === i ? "Back to yours" : "See and hear this one. Yours is kept aside."} onclick={() => compare(i)}><div class="pic"><Thumb m={s.m} ink={shown_} w={72} h={46} /></div><span>{s.name}</span><small>{tried === i ? "heard now" : "compare"}</small></button><button class="small" aria-label={`Forget ${s.name}`} title="Forget it" onclick={() => forget(i)}><X /></button></div>{#if tried === i}<div class="line small-line"><input aria-label="Name of the snapshot" maxlength="60" value={s.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) rename(i, name); else e.currentTarget.value = s.name; }} /></div>{/if}{:else}<p class="hint">None yet. A snapshot is kept in this browser.</p>{/each}
            <h3>Room</h3>
            <p class="hint">{counts}</p>
            <div class="wrap"><button onclick={keepAll}><Library />Keep the machine in the library</button></div>
          {/if}
        </div>
      </aside>
    {/if}
  </div>

  {#if !show}
    <footer>
      <div class="go">
        <button disabled={follows} aria-label="From the beginning" title="From the beginning" onclick={() => (over(), bench.run(true))}><RotateCcw /></button>
        <button disabled={follows} aria-label="The last bar again" title="The last bar again ( , )" onclick={again}><Rewind /></button>
        <button class="run" title={(follows ? does + (rests ? ", at the same place in the bar" : ". The song goes on") : does) + " ( R )"} aria-label={does} onclick={toggle}>{#if goes}<Pause />{:else}<Play />{/if}</button>
        <button disabled={follows} aria-label="One event further" title="One event further ( . )" onclick={step}><SkipForward /></button>
        <button class="panic" aria-label="Silence" title="Silence at once" onclick={() => { bench.panic(); running = bench.running; }}><Octagon /></button>
        <small class="state">{rests ? "Paused, the song goes on" : waits ? "Goes on in a moment" : follows ? "With the song" : running ? (sounding || !m.rules.length ? "By itself" : "By itself, tap for sound") : "Still"}, bar {Math.floor(at) + 1}{#if soonest && !follows}, next in {Math.max(0, soonest.t - at).toFixed(2)}{/if}</small>
      </div>
      <Strip {m} {bench} picked={asked} why={ask} hues={answers} scrub={(t) => { if (bench.running) bench.run(false); running = false; asked = undefined; bench.seek(t); }} />
    </footer>
  {:else}
    <div class="stand">{@render knobs()}<span class="grow"></span><button aria-label={does} title={does} onclick={toggle}>{#if goes}<Pause />{:else}<Play />{/if}</button><button onclick={leave}><X />Leave</button></div>
  {/if}

  {#if choosing}
    <div class="shelf" role="dialog" aria-label="Begin from">
      <div class="top"><h3>Begin from</h3><button class="small" aria-label="Close" onclick={() => (choosing = false)}><X /></button></div>
      <div class="starts">
        <div class="start"><button class="load" onclick={() => load({ ...blankMachine(), name: "Motion Lab", outs: m.outs.length && !something ? m.outs : [{ ...out("Notes"), id: "notes" }] }, "Blank")}><div class="pic empty"><Plus /></div><b>Blank</b><small>An empty surface. Draw, set something moving, decide what counts.</small></button></div>
        {#each made as s (s.name)}<div class="start"><button class="load" onclick={() => load(s.make(), s.name)}><div class="pic"><Thumb m={s.m} ink={shown_} /></div><b>{s.name}</b><small>{s.says}</small></button>{#if something}<button class="also" title={`Put all of ${s.name} beside what is here`} onclick={() => { const q = s.make(); insert(piece(q, q.parts.map((k) => k.id), s.name)); }}><Plus />Add to this one</button>{/if}</div>{/each}
      </div>
      {#if pieces.length}
        <h3>Put in a mechanism of yours</h3>
        <div class="wrap">{#each pieces as p (p.id)}<button onclick={() => insert(p.piece)}><Plus />{p.name}</button>{/each}</div>
      {/if}
    </div>
  {/if}
  {#if helping}<Keys close={() => (helping = false)} />{/if}
</div>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .lab.show { position: fixed; z-index: 90; }
  button { font: 12px var(--ui); gap: 5px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  header { height: 42px; flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover { color: var(--bg); background: var(--ink); }
  .title { width: 200px; margin: 0 8px; padding: 6px 8px; font: 750 16px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; }
  .title:hover { border-color: var(--line); }
  .title:focus { border-color: var(--ink); }
  .grow { flex: 1; }
  .bar { flex-shrink: 0; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 4px 12px; background: var(--tint); border-bottom: 1px solid var(--line); }
  .bar span { flex: 1; line-height: 1.4; }
  .bar.warn { box-shadow: inset 3px 0 var(--warn); color: var(--ink); }
  .bar button { padding: 5px 10px; border: 1px solid var(--edge); }
  .body { flex: 1; min-height: 0; display: flex; }
  .rail { width: 122px; flex-shrink: 0; overflow-y: auto; scrollbar-width: thin; background: var(--panel); border-right: 1px solid var(--line); }
  .kin { display: grid; grid-template-columns: 1fr 1fr; padding: 3px 0; }
  .kin + .kin { border-top: 1px solid var(--line); }
  .rail button { min-width: 0; height: 46px; padding: 0 2px; flex-direction: column; justify-content: center; gap: 3px; font-size: 11px; color: var(--soft); border-radius: 0; }
  .rail button :global(svg) { color: var(--hue, currentColor); }
  .rail button[aria-pressed="true"], .rail button[aria-pressed="true"] :global(svg) { color: var(--bg); }
  .rail button.kept { box-shadow: inset 0 -4px var(--accent); }
  .stage { flex: 1; min-width: 0; position: relative; overflow: hidden; outline: none; touch-action: none; cursor: default; }
  .stage:focus-visible { box-shadow: inset 0 0 0 2px var(--accent); }
  .stage:not(.pick, .hand) { cursor: crosshair; }
  .stage.hand { cursor: grab; }
  .stage.pick { cursor: grab; }
  .stage.pick.over { cursor: pointer; }
  .stage:active:is(.pick, .hand) { cursor: grabbing; }
  .asleep .stage { cursor: none; }
  canvas { display: block; pointer-events: none; }
  .next { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 7px 13px; font-size: 13px; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); pointer-events: none; line-height: 1.4; }
  .next.said { color: var(--bg); background: var(--ink); border-color: var(--ink); max-width: min(640px, 88%); width: max-content; }
  .next button { display: inline-flex; margin: -4px -7px -4px 10px; padding: 4px 9px; color: inherit; font-weight: 650; text-decoration: underline; text-underline-offset: 3px; pointer-events: auto; }
  .next button:hover { color: var(--ink); background: var(--bg); }
  .working { position: absolute; left: 12px; bottom: 48px; color: var(--warn); pointer-events: none; }
  .corner { position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; flex-wrap: wrap; gap: 4px; pointer-events: none; }
  .corner button { pointer-events: auto; }
  .corner .zoom { display: flex; }
  .corner .zoom button + button { border-left: 0; }
  .unfold { position: absolute; right: 10px; top: 10px; height: 30px; background: var(--panel); border: 1px solid var(--line); }
  .corner button { height: 30px; padding: 0 9px; background: var(--panel); border: 1px solid var(--line); color: var(--soft); }
  .corner button[aria-pressed="true"] { color: var(--ink); background: var(--panel); border-color: var(--ink); }
  .bubble { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: stretch; min-width: 170px; max-width: 250px; background: var(--panel); border: 1px solid var(--ink); }
  .bubble strong { display: flex; align-items: center; padding-left: 10px; font: 750 12px var(--display); color: var(--sub); }
  .bubble strong span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bubble strong button { min-height: 0; padding: 7px 8px; border: 0; color: var(--sub); }
  .bubble button { justify-content: flex-start; min-height: 32px; padding: 6px 10px; text-align: left; white-space: normal; border-top: 1px solid var(--line); border-radius: 0; color: var(--soft); }
  .bubble .main { color: var(--ink); font-weight: 600; }
  .bubble button:hover { color: var(--bg); background: var(--ink); }
  aside { width: 340px; flex-shrink: 0; display: flex; flex-direction: column; background: var(--panel); border-left: 1px solid var(--line); }
  nav { display: flex; flex-shrink: 0; border-bottom: 1px solid var(--line); }
  nav button { position: relative; flex: 1; height: 36px; padding: 0; justify-content: center; border-radius: 0; color: var(--sub); }
  nav button[aria-pressed="true"] { color: var(--ink); background: transparent; box-shadow: inset 0 -2px var(--ink); }
  nav i { position: absolute; top: 7px; right: 5px; width: 6px; height: 6px; background: var(--warn); }
  nav .fold { flex: 0 0 34px; border-left: 1px solid var(--line); }
  aside.folded { display: none; }
  .scroll[hidden] { display: none; }
  .scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 12px 24px; }
  h3 { padding: 12px 0 5px; font: 750 13px var(--display); }
  .hint { padding: 0 0 8px; color: var(--sub); line-height: 1.5; }
  .warn { color: var(--warn); }
  .link { text-align: left; white-space: normal; }
  .top { display: flex; align-items: center; gap: 2px; }
  .top h3 { flex: 1; }
  .name { flex: 1; min-width: 0; padding: 6px 6px 6px 0; font: 750 14px var(--display); color: var(--ink); background: transparent; border: 0; border-bottom: 1px solid transparent; outline: none; }
  .name:hover, .name:focus { border-bottom-color: var(--edge); }
  input { user-select: text; -webkit-user-select: text; }
  .small { padding: 6px 7px; color: var(--sub); flex-shrink: 0; }
  .small:hover { color: var(--ink); }
  .small[aria-pressed="true"]:hover { color: var(--bg); }
  .wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding-bottom: 8px; }
  .wrap button, .do { padding: 6px 9px; border: 1px solid var(--edge); }
  .wrap small { color: var(--sub); }
  .pair { display: flex; align-items: stretch; }
  .thing { flex: 1; width: 100%; min-width: 0; min-height: 31px; padding: 5px 7px; justify-content: flex-start; text-align: left; border-bottom: 1px solid var(--line); border-radius: 0; color: var(--ink); }
  .thing span { flex: 1; min-width: 0; white-space: normal; line-height: 1.35; }
  .thing small { color: var(--sub); }
  .thing :global(svg) { width: 14px; height: 14px; }
  .thing.off { opacity: 0.5; }
  .thing:not([aria-pressed="true"]):hover { background: var(--lift); }
  .thing[aria-pressed="true"], .thing[aria-pressed="true"] small { color: var(--bg); }
  .add { width: 100%; justify-content: center; padding: 9px; border: 1px dashed var(--edge); color: var(--soft); }
  .sock { padding: 5px 0; color: var(--sub); border-bottom: 1px solid var(--line); }
  .sock b { color: var(--ink); }
  .out { margin: 6px 0 12px; padding: 0 0 4px 9px; border-left: 3px solid var(--hue); }
  .out.off { opacity: 0.55; }
  .out .name { color: var(--hue); }
  .line { display: flex; align-items: center; gap: 6px; min-height: 33px; }
  .line > label { width: 84px; flex-shrink: 0; color: var(--sub); }
  select { flex: 1; min-width: 0; height: 28px; padding: 0 20px 0 7px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--lift); }
  .small-line input { flex: 1; min-width: 0; height: 26px; padding: 0 6px; font: 12px var(--ui); color: var(--ink); background: var(--lift); border: 1px solid transparent; }
  .small-line .tiny { flex: 0 0 54px; text-align: right; }
  .head_ { min-height: 0; color: var(--sub); }
  .head_ span { flex: 1; }
  .head_ small { flex: 0 0 54px; text-align: right; }
  .head_ small:last-child { margin-right: 34px; }
  .shot .pic { width: 72px; flex-shrink: 0; margin: 0 4px 0 -3px; }
  meter { width: 90px; height: 9px; }
  input[type="range"] { min-width: 40px; width: auto; height: 28px; }
  .knob { display: flex; align-items: center; gap: 8px; min-height: 34px; }
  .knob span { width: 96px; flex-shrink: 0; color: var(--soft); line-height: 1.2; }
  .knob input { flex: 1; }
  .knob output { width: 42px; text-align: right; font: 12px var(--mono); }
  .sets { width: 100%; margin-bottom: 5px; padding: 7px 10px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; color: var(--soft); border-left: 3px solid var(--edge); border-radius: 0; }
  .sets:hover { color: var(--ink); background: var(--lift); }
  .hello { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -54%); width: min(300px, 90%); padding: 2px 14px 6px; background: var(--panel); border: 1px solid var(--edge); }
  .hello .hint { padding: 4px 0; }
  .big { width: 100%; margin-bottom: 6px; padding: 10px 12px; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; white-space: normal; border: 1px solid var(--edge); }
  .big:hover { border-color: var(--ink); }
  .big b { font-weight: 650; color: var(--ink); }
  .big small { color: var(--sub); line-height: 1.4; }
  .rest { width: 100%; margin-bottom: 8px; padding: 6px 0; justify-content: flex-start; color: var(--sub); border-radius: 0; }
  .rest:hover { color: var(--ink); background: transparent; }
  .rest[aria-expanded="true"] :global(svg) { transform: rotate(180deg); }
  .lead { margin-bottom: 8px; }
  .lead small { color: var(--sub); line-height: 1.4; }
  .lead ol { margin: 0; padding: 0; list-style: none; }
  .lead li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line); color: var(--sub); }
  .lead li > b { width: 20px; height: 20px; flex-shrink: 0; display: grid; place-items: center; font: 700 11px var(--mono); border: 1px solid var(--edge); }
  .lead li > div { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .lead li.now { color: var(--ink); }
  .lead li.now > b { color: var(--bg); background: var(--ink); }
  .lead li.done > b { color: var(--good); }
  .lead li button { padding: 6px 9px; border: 1px solid var(--edge); }
  .lead > .small { padding-left: 0; }
  .try { padding: 9px 11px; border-left: 3px solid var(--accent); background: var(--tint); line-height: 1.5; }
  .answer { position: relative; }
  .answer ol { padding: 0 0 10px 18px; margin: 0; line-height: 1.55; color: var(--soft); }
  .answer li { list-style: decimal; padding: 2px 0; }
  .answer b { color: var(--ink); }
  .right { position: absolute; right: 0; top: 6px; }
  footer { align-items: stretch; padding: 0; gap: 0; height: 92px; flex-shrink: 0; display: flex; background: var(--panel); border-top: 1px solid var(--line); }
  .go { width: 230px; flex-shrink: 0; display: grid; grid-template-columns: repeat(5, 1fr); grid-template-rows: 1fr 26px; border-right: 1px solid var(--line); }
  .go button { justify-content: center; border-radius: 0; color: var(--ink); }
  .go button:disabled { opacity: 0.35; }
  .go button:not(:disabled):hover { color: var(--bg); background: var(--ink); }
  .go .run { color: var(--bg); background: var(--ink); }
  .go .run:not(:disabled):hover { background: var(--accent); }
  .go .panic { color: var(--bad); }
  .state { grid-column: 1 / -1; font-size: 11px; font-variant-numeric: tabular-nums; align-self: center; padding-left: 10px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .shelf { position: absolute; z-index: 6; top: 50px; left: 50%; transform: translateX(-50%); width: min(900px, calc(100% - 16px)); max-height: calc(100% - 60px); overflow-y: auto; padding: 0 16px 14px; background: var(--panel); border: 2px solid var(--ink); }
  .shelf .top { position: sticky; top: 0; z-index: 1; background: var(--panel); }
  .shelf h3 { font-size: 15px; }
  .starts { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .start { display: flex; flex-direction: column; border: 1px solid var(--line); }
  .start:hover, .start:focus-within { border-color: var(--ink); }
  .load { flex: 1; width: 100%; flex-direction: column; justify-content: flex-start; align-items: stretch; gap: 0; padding: 0 0 9px; text-align: left; white-space: normal; border-radius: 0; }
  .load b, .load small { display: block; padding: 0 10px; line-height: 1.45; }
  .load b { padding-top: 7px; color: var(--ink); font-size: 13px; }
  .load small { color: var(--sub); }
  .empty { aspect-ratio: 200 / 104; display: grid; place-items: center; background: var(--bg); }
  .also { padding: 8px; border-top: 1px solid var(--line); color: var(--sub); }
  .load:hover { background: var(--lift); }
  .stand { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 22px; padding: 8px 18px 14px; transition: opacity 0.5s; }
  .asleep .stand:not(:hover, :has(:focus-visible)) { opacity: 0; }
  .stand .knob { width: 260px; }
  .stand button { height: 40px; padding: 0 14px; }
  @media (max-width: 1100px) { aside { width: 310px; } .rail { width: 116px; } .go { width: 216px; } }
  /* Upright, or in a hand: the surface on top, the tools under it, and the panel to be pulled up. */
  .narrow .body { flex-direction: column; }
  .narrow .stage { flex: 1 1 160px; min-height: 120px; }
  .narrow.open .corner { display: none; }
  .narrow .rail { order: 1; width: auto; display: flex; overflow: auto hidden; scrollbar-width: none; border-right: 0; border-top: 1px solid var(--line); }
  .narrow .kin { display: flex; padding: 0 3px; }
  .narrow .kin + .kin { border-top: 0; border-left: 1px solid var(--line); }
  .narrow .rail button { width: 62px; height: 50px; }
  .narrow aside, .narrow aside.folded { order: 2; flex: 0 1 auto; min-height: 42px; display: flex; width: auto; border-left: 0; border-top: 1px solid var(--line); }
  .narrow .scroll { flex: 0 1 min(40vh, 400px); }
  .narrow aside.folded nav { border-bottom: 0; }
  .narrow aside.folded nav button[aria-pressed="true"] { color: var(--sub); box-shadow: none; }
  .narrow .fold :global(svg) { transform: rotate(90deg); }
  .narrow .folded .fold :global(svg) { transform: rotate(-90deg); }
  .narrow footer { flex-direction: column; height: 116px; }
  .narrow .go { width: auto; height: 60px; flex-shrink: 0; grid-template-rows: 1fr 20px; border-right: 0; border-bottom: 1px solid var(--line); }
  .narrow .title { flex: 1 1 60px; width: 60px; }
  .narrow header .grow { display: none; }
  .narrow .bubble { top: auto; bottom: 54px; right: 0; max-width: none; flex-direction: row; overflow-x: auto; scrollbar-width: none; transform: none !important; border-width: 1px 0; }
  :is(.narrow, .short) .bubble > * { flex-shrink: 0; }
  :is(.narrow, .short) .bubble button { white-space: nowrap; border-top: 0; border-left: 1px solid var(--line); }
  :is(.narrow, .short) .bubble strong { flex-direction: row-reverse; padding: 0 10px 0 0; }
  :is(.narrow, .short) .bubble strong button { border: 0; }
  :is(.narrow, .short) .bubble strong span { max-width: 110px; }
  .short .bubble { top: auto; bottom: 54px; right: 0; max-width: none; flex-direction: row; overflow-x: auto; scrollbar-width: none; transform: none !important; border-width: 1px 0; }
  @media (max-width: 560px) { header button span, .corner button span { display: none; } .starts { grid-template-columns: 1fr 1fr; } .next { top: 8px; padding: 6px 10px; font-size: 12px; } .next, .next.said { max-width: 96%; } header .back { padding: 0 10px; } .title { margin: 0; padding: 6px; font-size: 13px; } header button { padding: 0 8px; } .stand .knob { width: 100%; } .narrow.open .rail { display: none; } }
  /* A phone on its side has width and no height. */
  .short { position: fixed; z-index: 80; }
  .short header button:not(.back) span { display: none; }
  .short footer { height: 50px; }
  .short .go { grid-template-rows: 1fr; }
  .short .state, .short .corner button span { display: none; }
  .short .next { top: 6px; padding: 5px 10px; font-size: 12px; }
  .short .hello { width: min(560px, 96%); display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 6px; }
  .short .hello :is(h3, .hint) { grid-column: 1 / -1; }
  @media (pointer: coarse) {
    nav button { height: 42px; }
    select { height: 38px; }
    .small { padding: 11px 9px; }
    .thing { min-height: 42px; }
    .wrap button, .do, .bar button { padding: 10px 11px; }
    .bubble button { min-height: 42px; }
    .corner button { height: 40px; min-width: 40px; }
    .unfold { height: 40px; }
    .fold { min-width: 42px; }
    .knob { min-height: 42px; }
  }
</style>
