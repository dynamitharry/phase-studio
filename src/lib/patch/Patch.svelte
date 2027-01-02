<script lang="ts">
  import { askName, askSure } from "../question.svelte";
  import { onDestroy, onMount, untrack } from "svelte";
  import { Blocks, ArrowLeft,
    Zap, Boxes, Braces, ChartGantt, Copy, CopyPlus, Dices, ExternalLink, Image, ImageOff, Download, Lock, LockOpen, Maximize, PackageOpen, FlaskConical, Grid3x3, MicVocal, AudioWaveform, Split, Orbit, Pencil, Plus, Power,
    Redo2, Save, Shuffle, Scissors, SquareDashedMousePointer, FoldVertical, UnfoldVertical, Trash2, Undo2, WandSparkles, ChevronsDownUp, SlidersVertical, Ungroup, X, FolderOpen, KeyboardMusic, Info, Pause, Pin, Play, Search, Group as Frame, Map as MapIcon, History, Focus, PanelRight, StickyNote,
    ArrowLeftRight, Users, Presentation,
  } from "lucide-svelte";
  import type { Part, Position } from "$lib/arrangement";
  import { beginning, position } from "$lib/arrangement";
  import Self from "./Patch.svelte";
  import Arranger from "$lib/song/Arranger.svelte";
  import { layers, desk as bench, seated, type Hold, type Layer, type Trip } from "$lib/song/hold.svelte";
  import { playbackLimit, arranged, begins, fadeAt, gate, inPatch, laneOf, localOf, moves, passed, patchOf, played as read, pointed, readAt, round, seenAt, through as clipThrough, turnedTo as openTo, valueAt, withLane, type Arrange, type Clip, type Curve, type Flow } from "$lib/song/model";
  import { clock, cycleNow } from "$lib/playback.svelte";
  import { ctx, output, repl, scheduled } from "$lib/engine";
  import { webaudioOutput } from "@strudel/web";
  import { tracks } from "$lib/tracks";
  import { carried, effects } from "$lib/performance";
  import { chimes, toneOf, type Landing } from "$lib/world/chimes";
  import { wave } from "$lib/audio";
  import { patched, type Project } from "$lib/projects";
  import type { Dial } from "$lib/performance";
  import {
    FOOT, HEAD, MIXER, ROW, STRIP, accepts, blank, channel, clone, connected, copy, find, forShow, heard, inputs, kindOf,
    modes, painted, pictured, pinned, placeIn, reformed, roots, turnable, turned, turnsOf, same, size, socket, tidy, title, uid,
    box, card, closed, crossings, edge, flowing, framed, under, unframed, branched, exitKind, type Area, grouped, instruments, kept, knob, leaves, opened, outlet, outside, pieces, place, placed, refitted, reshaped, starting, shell, shifted, through,
    type Cable, type Group, type Knob, type Node, type Patch, type Piece, type Values, gives, exitsOf, kindAt, rowNames, sourcesIn } from "./graph";
  import { compile, groupsOf, type Compiled } from "./compile";
  import { drumRows, moduleOf, modules, wants, type Kind, type Module, type Param } from "./modules";
  import { follower } from "./signals";
  import { hexes, linear, wear } from "$lib/artPalette";
  import Wire from "./Wire.svelte";
  import { OWN, direct, hearing, nestable, paintFaces, prepared, tracksHeard } from "$lib/cinema";
  import { yours, type Thread } from "$lib/weave";
  import { triggers, type World } from "./world/world";
  import { directed, strikes } from "./world/director";
  import type { Pose, Stroke } from "$lib/world/engine";
  import { gridded, lengths, longOf, MOST_STRUCK, played as playedBy, sources, type Struck } from "./world/play";
  import { performer } from "./world/perform";
  import { adoptModel, forgetModel, model, models, restoreModels } from "$lib/models.svelte";
  import { spectrumFrame } from "$lib/audio";
  import { adoptPhoto, forgetPhoto, photo, photos, pictureFile, restorePhotos } from "$lib/photos.svelte";
  import { adoptClip, camera, clip as film, clipFile, clips, forgetClip, look as openCamera, restoreClips, roll as rollClips, stopLooking, view as lensView } from "$lib/clips.svelte";
  import { looks as painters } from "./pictures";
  import { GROWS } from "./forms";
  import type { Sown } from "$lib/form/draw";
  import { adopt, forget, own } from "$lib/own.svelte";
  import Sheet from "./Sheet.svelte";
  import { surface } from "./canvas";
  import { fromSynth } from "./sound/voice";
  import type { Note, Rules } from "./logic/rules";
  import { heardOf, voiced } from "../motionlab/band";
  import { people } from "../shared/crowd";
  import { castOf, castKey } from "../shared/cast";
  import { keepPace } from "../shared/pace";
  import type { Steer } from "../shared/conduct";
  import { answering } from "../shared/show";
  import { showing } from "../shared/room";
  import { MOST } from "../motionlab/machine";
  import { hold as holdMotion, sounds as motionHeard, whenChanged as whenMotion } from "../motionlab/runtime";
  import type { Kept } from "../motionlab/capture";
  import type { Out } from "../motionlab/machine";
  import { strung } from "./sound/module";
  import { soundsIn, type Kit } from "../sampler/kit";
  import { ready as readyKit, heardAs } from "../sampler/store";
  import { emptyDub, lengths as dubLengths, soundsOf, type Dub } from "../dub/dub";
  import { editors, fetchEditor, fetchEditors } from "./editors.svelte";
  import { byHand, written, loopsOf, type Lab } from "./lab/shader";
  import { codeTexts, textsOf } from "./lab/host";
  import { shownOn } from "$lib/cinema";
  import { examples, starter } from "./examples";
  import { saysOwn } from "./phrases";
  import { divide, striking, surprise, takeOut, withPart, withSight, type Part as Ready } from "./ideas";
  import Detail from "./Detail.svelte";
  import { additions,normalize } from "./expansion";
  import { modes as scales } from "./graph";
  import { arpContext, arpValues } from "./arp";
  import { faces, passage, renewed, warm, type Pen, type Touch } from "./faces";
  import { height, listener, run, trial, type Ev } from "./live";
  import Readout from "./Readout.svelte";
  import Mixer from "./Mixer.svelte";
  import Palette from "./Palette.svelte";
  import Inspector, { type Api, type Spot } from "./Inspector.svelte";
  import Find from "./Find.svelte";
  import Kind_ from "./Kind.svelte";
  import { drumOf, fitsCable, fresh as freshly, isValue, joined, kinds, openings, portName, ports, replaces, spliced, traced, ways, whyNot, type More, type Way } from "./wiring";
  import { frameOf, freeSpot, noteTall, planned, roomBefore } from "./layout";
  import { longName, purpose, type Facts, type Found } from "./explain";
  import { played as playedHere } from "$lib/panel/panel";
  import { link } from "$lib/panel/link";
  import type { Session } from "$lib/session.svelte";
  import { bench as tables, swapper, type Over } from "./swapper.svelte";
  import { laid, looked, type Laid } from "./settle";
  import { fixed as fixedIn, type Target } from "./swap";
  import type { Hands } from "$lib/panel/hands";
  import { pitch } from "./hand";
  import { added, blank as emptyPanel, play as playsOn, type Surface } from "$lib/panel/panel";
  import PortableView from "$lib/portable/PortableView.svelte";
  import Tray from "$lib/portable/Tray.svelte";
  import Desk from "$lib/desk/Desk.svelte";
  import { three } from "$lib/desk/three";
  import { places as stands, type Look as DeskLook } from "$lib/desk/desk";
  import { factory, shelf } from "$lib/portable/shelf";
  import { bodyOf, critterOf } from "$lib/portable/look";
  import Create from "$lib/portable/Create.svelte";
  import type { View } from "$lib/portable/drafts";
  import { allowed, carries, exits, fromFile, groupOf, handwritten, pedal, packed, reaches, turnedTo, unpacked, voiceOf, type Portable } from "$lib/portable/portable";
  import { moduleFor, type Block } from "$lib/stock/kinds";
  import { EYE } from "$lib/world/engine";

  let {
    p,
    visible,
    table = false,
    onPatch,
    onDesk,
    onPanel,
    halt,
    covered,
    dials,
    move,
    locked,
    queued,
    error,
    send,
    music,
    browse: openLibrary,
    jump,
    open,
    leave,
    exported,
    pictures,
    picture,
    artAccent,
    headless = false,
    grip,
    gallery = $bindable(false),
    trip,
    hold = $bindable(),
    layer = "",
    dubs = 0,
    dubbed,
  }: {
    p: Project;
    visible: boolean;
    /** The machines are seen on the desk, and not the modules. */
    table?: boolean;
    /** Ways between the two, and the stop button. For the desk. */
    onPatch?: () => void;
    onDesk?: () => void;
    onPanel?: () => void;
    halt?: () => void;
    /** Something fills the screen in front of the patch. */
    covered: boolean;
    dials: Dial[];
    move: Position;
    locked: boolean;
    queued: string;
    error: string;
    /** Hand the patch and its code to the studio. False means: ask again. */
    send: (patch: Patch, kin?: Record<string, string>, at?: number) => Promise<boolean>;
    /** Lets something else be heard in the place of what the patch says. `put` goes up when it was called off from outside. */
    music?: Pick<Session, "hear" | "louder"> & { readonly put: number };
    /** Open the library to choose something for the place of a module. */
    browse?: () => void;
    jump: (part: Part, loop: boolean) => void;
    open: (project: Project) => void;
    leave: () => void;
    exported: () => { code: string; save: () => void; link: () => string };
    /** The pictures a patch can steer, and a way to change to one. */
    pictures: string[];
    picture: (name: string) => boolean;
    /** The colour the pictures are painted from. */
    artAccent: () => string;
    /** Only the music and the pictures of it, with nothing to see or to turn. For Player. */
    headless?: boolean;
    /** Fingers on the instruments of the patch. */
    grip?: Hands;
    /** The examples lie in front of the patch. */
    gallery?: boolean;
    /** The transport, for the timeline. */
    trip?: Trip;
    /** The patch as the timeline sees it. */
    hold?: Hold;
    /** Another patch of the same song: only its pictures, which the first one lays together with its own. */
    layer?: string;
    /** Goes up when somebody wants to sing over the song, and is answered once the way in is open. */
    dubs?: number;
    dubbed?: () => void;
  } = $props();

  const hues: Record<string, string> = { rhythm: "#ffb02e", notes: "#57a0ff", mod: "#2fe0b5", sound: "var(--accent)", image: "#ff5d8f" };
  let accent = "#a88cff";
  const solid = (kind: string) => (kind === "sound" ? accent : (hues[kind] ?? "#8d8f9f"));

  // A layer speaks for itself only through its pictures. svelte-ignore state_referenced_locally
  // The patch being worked on is plain, immutable data. The project gets a copy.
  let detail = $state("");
  /** The module that is open in a lab of its own. */
  let lab = $state("");
  let graph = $state.raw<Patch>(blank());
  let made: Compiled = compile(blank());
  /** The patch without the cables that are paused: what plays, and what is painted. */
  const flow = $derived(flowing(graph));
  /** Something that is tried in the place of a module. It is heard and painted, and the patch does not know of it. */
  let instead = $state.raw<Over>();
  const act = $derived(instead?.patch ?? graph);
  const actFlow = $derived(instead ? flowing(instead.patch) : flow);
  let heard_ = made;
  /** A group that is folded together and was looked into, without unfolding it for good. */
  let peeking = $state("");
  const viewed = $derived(peeking && graph.areas?.some((a) => a.id === peeking && a.shut) ? { ...graph, areas: graph.areas.map((a) => (a.id === peeking ? { ...a, shut: undefined } : a)) } : graph);
  /** While the pictures are put away: the movement that was only there for them. */
  let away = $state.raw<Set<string>>();
  /** The modules that are out of sight. What moves a sound as well always stays. */
  const hidden = $derived.by(() => {
    if (!away) return new Set<string>();
    const kept = away;
    return new Set([...forShow(graph)].filter((id) => moduleOf(find(graph, id)!).out !== "mod" || kept.has(id)));
  });
  const shows = $derived(graph.nodes.filter((n) => n.type === "screen" || moduleOf(n).out === "image").length);
  const seenPieces = $derived(pieces(viewed).filter((k) => !hidden.size || !k.ids.every((id) => hidden.has(id))));
  /** Loose modules, and whole instruments, without the ones that are put away. */
  const inSight = $derived(new Set(seenPieces.flatMap((k) => k.ids)));
  function putAway(on: boolean) {
    away = on ? forShow(graph) : undefined;
    if (on) {
      picked = picked.filter((id) => inSight.has(id));
      if (wire && !(inSight.has(wire.from) && inSight.has(wire.to))) wire = undefined;
      if (detail && !inSight.has(detail)) detail = "";
    }
    fit();
  }
  // A picture that has just been added, or pasted, is there to be seen.
  $effect(() => {
    if (away && picked.some((id) => hidden.has(id) && !inSight.has(id))) away = undefined;
  });
  let awake = $state.raw<Set<string>[]>([]);
  /** The same for what is heard now. */
  let heardIn: Set<string>[] = [];
  let seen = "";
  const detached = $derived(!!p.patch && p.code !== p.patch.code);
  const live = listener();
  /** It is a layer from the beginning, or never. */
  const sub = untrack(() => layer);
  /** Whether anything says when things play. */
  const timed = $derived((!!graph.song && !graph.song.off) || arranged(graph.arrange));
  const motionLimit = $derived(playbackLimit(graph));
  async function playContinuously() {
    const limit = motionLimit;
    if (!limit) return;
    const message = [
      limit.detail,
      graph.song && !graph.song.off && "The whole open patch will play from the start on Always. Its clips and their settings stay saved but are bypassed.",
      graph.song && !graph.song.off && graph.song.end !== "on" && "The entire song will go on without stopping or repeating. Other patches keep their own lanes.",
      "Any patch end is lifted. Track clips, mutes and transport loops still apply. Undo restores the arrangement.",
    ].filter(Boolean).join("\n\n");
    if (await askSure("Play this patch continuously?", message, "Play continuously") && motionLimit === limit) edit(limit.apply());
  }
  const outer = $derived(graph.song && !graph.song.off ? graph.song : undefined);
  /** What this patch reads between two times of the clock. In a song that is only where it plays. */
  const flows = (from: number, to: number): Flow[] => (timed ? inPatch(act, read(from, to, move)) : read(from, to, move));
  type Where = { at: number; flow?: Flow; /** The time in the song. */ song: number };
  /** Where this patch is at a time of the clock, or nothing when it does not play then. */
  function where(cycle: number): Where | undefined {
    if (!timed) return { at: position(cycle, move), song: position(cycle, move) };
    const from = Math.max(cycle, move.at),
      flow = flows(from, from + 1e-4)[0];
    return flow && { at: flow.at, flow, song: round(read(from, from + 1e-4, move), outer)[0]?.at ?? 0 };
  }
  /** The channels that a module is heard in, worked out once for each patch. */
  const outlets_ = $derived.by(() => {
    const channels = new Set(inputs(actFlow, MIXER).map((c) => c.from)),
      to = new Map<string, string[]>();
    for (const c of actFlow.cables) to.set(c.from, [...(to.get(c.from) ?? []), c.to]);
    const found = new Map<string, string[]>();
    for (const n of act.nodes) {
      const seen = new Set([n.id]),
        list: string[] = [];
      for (const id of seen) {
        if (channels.has(id)) list.push(id);
        for (const t of to.get(id) ?? []) if (t !== MIXER && moduleOf(find(act, t)!).out !== "image") seen.add(t);
      }
      found.set(n.id, list);
    }
    return found;
  });
  const throughGroups = (list: Flow[], a: Arrange, id: string) => groupsOf(act, id).reduce((l, g) => clipThrough(l, gate(laneOf(a, g.id))), list);
  live.routed((id, from, to) => {
    const list = flows(from, to);
    if (!timed) return list;
    return list.flatMap((f) => {
      const a = localOf(act, f),
        n = a && arranged(a) && find(act, id);
      if (!a || !n) return [f];
      const outs = outlets_.get(id) ?? [];
      if (!outs.length) return [f];
      const all = outs.flatMap((ch) => clipThrough(throughGroups([f], a, ch), laneOf(a, ch))),
        seen = new Set<string>();
      return all.filter((k) => { const key = [k.from, k.at, k.rate].join(); return !seen.has(key) && !!seen.add(key); });
    });
  });
  $effect(() => { void move; live.moved(); });

  /** What lands in a world is played here, through the same code as the rest of its channel. */
  const stage_ = performer(run);

  let waiting = false,
    sending = false,
    /** When the clock is there, and not before, what is sent now is heard. */
    due: number | undefined;
  const heading = () => p.name + " · patched in Phase";
  async function flush() {
    if (sending || !waiting) return;
    takeDials();
    sending = true;
    waiting = false;
    const next = { ...copy(graph), code: made.code },
      known = seen,
      now = made.labels,
      at = due;
    due = undefined;
    // It is our own, so there is nothing to read back when the project has it.
    seen = next.code;
    try {
      if (await send(next, kinOf(now), at)) {
        labels_ = now;
        for (const n of next.nodes) if (n.type === "macro") dialSeen.set(n.id, n.values.value);
      } else {
        waiting = true;
        due ??= at;
        if (seen === next.code) seen = known;
      }
    } finally {
      sending = false;
    }
  }
  /** The values that are played on the panel, which the code has to leave open. */
  const byPanel = $derived(playedHere(p.surface).filter((to) => /^[\w-]+\/[\w-]+$/.test(to)).join(" "));
  $effect(() => {
    void byPanel;
    untrack(() => {
      if (p.patch && !detached && owner === p.id && (graph.played ?? []).join(" ") !== byPanel) show(graph);
    });
  });
  /** The pictures and the drawn notes go by what is heard: the patch, or what is tried in it. */
  function follow_() {
    heard_ = instead?.made ?? made;
    signals.keep(new Set(act.cables.filter((c) => c.how).map((c) => cableKey(c) + "/" + c.how)));
    heardIn = instead ? act.sections.map((_, i) => heard(act, i)) : awake;
    live.follow(heard_).then(() => {
      stale = true;
      for (const n of act.nodes)
        if (n.type === "sampler" || n.type === "own" || n.type === "chop") warm(n.values, Array.from({ length: 8 }, (_, i) => live.local(n.id, i)).flat());
        else if (n.type === "pads") readyKit(n.values.kit);
        else if (n.type === "dub") (n.values.dub as Dub).takes.forEach((t) => void heardAs(t.sound));
    });
    stage_.follow(heard_.lives, (id) => (find(act, id)?.values.gives === "hits" ? 0 : find(act, id)?.values.steps ?? 0));
    stale = true;
  }
  /** What each channel was called when the studio got the patch the last time, and which one stood where another stands now. */
  let labels_: Record<string, string> = {};
  const heirs = new Map<string, string>();
  function kinOf(now: Record<string, string>) {
    const kin: Record<string, string> = {};
    for (const [id, l] of Object.entries(now)) {
      const was = labels_[id] ?? labels_[heirs.get(id) ?? ""];
      if (was && was !== l) kin["track:" + l] = "track:" + was;
    }
    return kin;
  }
  const swaps = untrack(() => !headless && !layer && music) ? swapper({
    graph: () => graph,
    made: () => made,
    around: () => ({ surface: p.surface && ($state.snapshot(p.surface) as Surface), room: p.space?.sources.map((s) => s.id), midi: graph.nodes.filter((n) => n.type === "macro" && dials.some((d) => d.label === made.macros[n.id] && Object.values(p.controls.bindings).includes(d.key))).map((n) => n.id) }),
    async settled() {
      for (let i = 0; i < 400 && (waiting || sending) && !detached; i++) await new Promise((ok) => setTimeout(ok, 16));
    },
    compile: (next) => compile(next, heading()),
    hear: (want, now) => music!.hear(want, now),
    louder: (level) => music!.louder(level),
    over(o) {
      if (o === instead) return;
      instead = o;
      follow_();
      live.moved();
    },
    keep(next, heir) {
      if (heir) heirs.set(heir[0], heir[1]), heirs.set(heir[1], heir[0]);
      instead = undefined;
      edit(next);
      picked = picked.filter((id) => find(next, id));
    },
    tell: (text) => tell(text),
  }) : undefined;
  $effect(() => {
    if (!swaps) return;
    tables.swap = swaps;
    return () => { if (tables.swap === swaps) tables.swap = undefined; swaps.cancel(); };
  });
  // An effect in the library is heard on what is chosen here.
  $effect(() => {
    if (!swaps) return;
    const n = chosen.length === 1 ? chosen[0] : undefined;
    tables.from = n && kindOf(graph, n.id) === "sound" ? { id: n.id, name: title(n) } : undefined;
  });
  // Whoever leaves the patch takes nothing along that was only tried in it.
  $effect(() => { if (!visible || detached || covered && headless) untrack(() => swaps?.cancel()); });
  // Launching a scene, gliding and opening something else take the music over.
  let ended_ = 0;
  $effect(() => {
    const n = music?.put ?? 0;
    if (n !== ended_) (ended_ = n), untrack(() => swaps?.ended());
  });
  function show(next: Patch, tell = true) {
    if ((next.played ?? []).join(" ") !== byPanel) next = { ...next, played: byPanel ? byPanel.split(" ") : undefined };
    // While two versions are compared, the other one is what plays. The patch stays as it is.
    if (hearing_ && next !== graph) hearing_ = undefined;
    next = kept(next);
    for(const n of next.nodes)if(additions[n.type]&&Object.keys(additions[n.type]).some(k=>!(k in n.values)))n.values=normalize(n.type,n.values);
    graph = next;
    made = compile(hearing_ ? { ...next, nodes: next.nodes.map((n) => (n.id === hearing_!.id ? { ...n, values: hearing_!.values } : n)) } : next, heading());
    awake = next.sections.map((_, i) => heard(next, i));
    follow_();
    live.moved();
    for (const n of next.nodes) if (n.type === "macro") live.knob(n.id, n.values.value);
    followHand();
    stale = true;
    if (tell && !layer) waiting = true;
    swaps?.changed();
  }
  let owner = "",
    /** The project that the patch has been read from. */
    read_ = $state("");
  $effect(() => {
    const id = p.id,
      patch = p.patch;
    if (!patch) owner = "";
    if (!patch || (id + (layer && patch.song?.open) === owner && patch.code === seen)) return;
    untrack(() => {
      const fresh = id + (layer && patch.song?.open) !== owner;
      owner = id + (layer && patch.song?.open);
      read_ = id;
      seen = patch.code;
      const loaded = copy($state.snapshot(patch)) as Patch;
      for(const n of loaded.nodes) if(n.type === "arp") n.values = arpValues(n.values);
      // A panel that plays other values than the code leaves open: it is written anew.
      show(loaded, (loaded.played ?? []).join(" ") !== byPanel);
      if (fresh) labels_ = made.labels;
      if (fresh) {
        swaps?.cancel();
        heirs.clear();
        detail="";
        lab = "";
        carrying = undefined;
        away = undefined;
        past = [];
        future = [];
        picked = [];
        slots = {};
        slot = "A";
        spot_ = undefined;
        trail = [];
        held_ = false;
        peeking = "";
        tidying = undefined;
        earlier = undefined;
        dialSeen.clear();
        requestAnimationFrame(() => fit(false));
      }
    });
  });

  // --- the timeline ---------------------------------------------------------
  /** Everything that is not in this browser, by name. */
  const lacks = (g: Patch) => g.nodes.flatMap((n): string[] => {
    const list: string[] = [];
    if ((n.type === "own" || n.type === "chop") && n.values.sound && !own.names.includes(n.values.sound) && !own.lent.includes(n.values.sound)) list.push("the sound " + n.values.sound.replace(/^own_/, "").replaceAll("_", " "));
    if (n.type === "pads" || n.type === "dub") for (const s of n.type === "dub" ? soundsOf(n.values.dub) : soundsIn(n.values.kit)) if (s.startsWith("own_") && !own.names.includes(s) && !own.lent.includes(s)) list.push("the sound " + s.replace(/^own_/, "").replaceAll("_", " "));
    if (n.type === "vPhoto" && n.values.image && !photos.names.includes(n.values.image) && !clips.names.includes(n.values.image)) list.push("the picture " + n.values.image);
    if (n.type === "vWorld") for (const t of (n.values.world as World).things) if (typeof t.values.model === "string" && t.values.model && !models.names.includes(t.values.model)) list.push("the model " + t.values.model);
    return list;
  });
  const holding_: Hold = {
    get graph() { return graph; },
    get detached() { return detached; },
    begin: () => begin(),
    end: () => end(),
    edit: (next) => edit(next),
    show: (next) => show(next),
    outside(change, at) {
      past = past.map(change);
      future = future.map(change);
      if (before) before = change(before);
      due = at;
      show(change(graph));
      void flush();
    },
    settle: (was) => ((past = [...past.slice(-99), was]), (future = [])),
    strike: (node, port, force = 1) => knock(node, port, force),
    undo: () => back("past"),
    redo: () => back("future"),
    get undoable() { return past.length > 0; },
    get redoable() { return future.length > 0; },
    reveal,
    actual: (node, key) => (find(graph, node)?.type === "macro" ? find(graph, node)!.values.value : link.actual(node, key)),
    hear: (fn) => (hearing__ = fn),
    where: () => {
      const w = clock.status === "Stopped" ? undefined : where(cycleNow());
      return w && { at: w.at, song: w.song, clip: w.flow?.clip?.id };
    },
    get tracks() { return (void graph, made.tracks); },
    lacks,
    get name() { return p.name; },
    get bpm() { return p.bpm; },
    get mix() { return p.mix; },
  };
  $effect(() => {
    if (layer || headless) return;
    hold = holding_;
    return () => (hold = undefined);
  });
  /** The module of a row is chosen, and seen, without the view being moved when it is in sight already. */
  function reveal(id: string) {
    const ids = (graph.groups?.find((g) => g.id === id)?.members ?? graph.groups?.find((g) => !g.open && g.members.includes(id))?.members ?? [id]).filter((k) => find(graph, k));
    if (!ids.length) return;
    picked = ids;
    bring(ids);
  }
  /** What lies in a group that is folded together is shown for as long as it is looked at. */
  function lookInto(ids: string[]) {
    const hides = ids.length ? under(graph, ids[0]) : undefined;
    if (hides && ids.length < hides.members.length) peeking = hides.id;
  }
  /** It is brought into sight if it is not there, without coming closer or going away. */
  function bring(ids: string[]) {
    if (!visible || !stage?.clientWidth) return;
    lookInto(ids);
    const b = bounds(ids),
      x = b.x * view.z + view.x,
      y = b.y * view.z + view.y;
    if (x < 0 || y < 0 || x + b.w * view.z > stage.clientWidth || y + b.h * view.z > stage.clientHeight) glideTo({ z: view.z, x: stage.clientWidth / 2 - (b.x + b.w / 2) * view.z, y: stage.clientHeight / 2 - (b.y + b.h / 2) * view.z }, true);
  }
  /** The row that the chosen modules are heard or seen in. */
  const rowOfChosen = $derived.by(() => {
    if (!chosen.length) return "";
    if (played) return played.id;
    const id = chosen[0].id;
    if (moduleOf(chosen[0]).out === "image") return id;
    return outlets_.get(id)?.[0] ?? "";
  });
  function arrangeThis(id = "") {
    seated(p.id, !!graph.song);
    bench.open = true;
    if (!id) return;
    if (bench.scope === "song") bench.scope = "patch";
    bench.focus = "";
    requestAnimationFrame(() => (bench.focus = id));
  }

  // --- history -----------------------------------------------------------
  let past = $state.raw<Patch[]>([]),
    future = $state.raw<Patch[]>([]);
  let before: Patch | undefined;
  function begin() {
    before = graph;
  }
  function end() {
    if (before && before !== graph) {
      past = [...past.slice(-99), before];
      future = [];
    }
    before = undefined;
  }
  function edit(next: Patch | undefined) {
    if (!next || next === graph) return;
    // A picture that has just been patched in is the one to see, in every section.
    if (painted(next) && !painted(graph)) next = { ...next, nodes: next.nodes.map((n) => (n.type === "screen" && n.looks ? { ...n, looks: undefined } : n)) };
    begin();
    show(next);
    end();
  }
  function back(from: "past" | "future") {
    const list = from === "past" ? past : future;
    if (!list.length) return;
    const next = list.at(-1)!;
    if (from === "past") {
      past = past.slice(0, -1);
      future = [...future, graph];
    } else {
      future = future.slice(0, -1);
      past = [...past, graph];
    }
    picked = picked.filter((id) => find(next, id));
    wire = undefined;
    show(next);
  }
  /** A curve is being written by hand, and wants to know everything that is turned. */
  let hearing__: ((to: string, v: number) => void) | undefined;
  const allCurves = (a?: Arrange) => [...(a?.curves ?? []), ...(a?.lanes ?? []).flatMap((l) => l.clips.flatMap((c) => c.curves ?? []))];
  /** The hand takes a value over from its curve, until it is given back. */
  function takeOver(id: string, change: Values) {
    for (const key of Object.keys(change)) {
      const to = id + "/" + key,
        a = find(graph, id) && moduleOf(find(graph, id)!).params.find((b) => b.key === key);
      if (find(graph, id)?.type === "macro" && key === "value") hearing__?.(to, change[key]);
      else if (a && !a.options && typeof change[key] === "number") hearing__?.(to, place(a, change[key]));
      if (!timed || clock.status !== "Playing") continue;
      const one = (a: Arrange | undefined): Arrange | undefined => {
        if (!a || !allCurves(a).some((c) => c.to === to && moves(c))) return a;
        const hold = (c: Curve) => (c.to === to && moves(c) ? { ...c, held: true } : c);
        return { ...a, curves: a.curves.map(hold), lanes: a.lanes.map((l) => ({ ...l, clips: l.clips.map((c) => (c.curves ? { ...c, curves: c.curves.map(hold) } : c)) })) };
      };
      const arrange = one(graph.arrange),
        song = graph.song && { ...graph.song, lanes: graph.song.lanes.map((l) => (l.of === graph.song!.open ? { ...l, clips: l.clips.map((c) => (c.own ? { ...c, own: one(c.own) } : c)) } : l)) };
      if (arrange !== graph.arrange || (song && JSON.stringify(song.lanes) !== JSON.stringify(graph.song!.lanes))) graph = { ...graph, ...(arrange ? { arrange } : {}), ...(song ? { song } : {}) };
    }
  }
  const values = (id: string, change: Values) => {
    tidying = undefined;
    takeOver(id, change);
    // Turned here, so what was left from the panel no longer counts.
    for (const k of Object.keys(change)) delete p.controls.values[`node/${id}/${k}`];
    if (link.shown && !taken) {
      const key = Object.keys(change).find((k) => typeof change[k] === "number");
      if (key) link.shown(`node/${id}/${key}`);
    }
    if ("octaves" in change) {
      const n = find(graph, id)!;
      if (n.type === "arp" && n.values.direction !== "Custom") {
        const rows = arpContext(graph, n,scales).voices * change.octaves;
        const span = n.values.direction === "Bounce" ? 2 * rows - 2 : rows;
        change = { ...change, length: Math.max(n.values.length, Math.min(32, span)) };
      }
    }
    // One of the chosen instruments takes over from any other.
    if ("sound" in change && !("other" in change) && find(graph, id)?.type === "sampler") change = { ...change, other: "" };
    const next = { ...graph, nodes: graph.nodes.map((n) => (n.id === id ? { ...n, values: { ...n.values, ...change } } : n)) };
    show("gives" in change && find(graph, id)?.type === "landings" ? refitted(next, id) : next);
    // A macro is live: the knob is heard before the code has been rewritten.
    if ("value" in change && find(graph, id)?.type === "macro") {
      const dial = dials.find((d) => d.label === made.macros[id]);
      if (dial) {
        p.controls.values[dial.key] = change.value;
        dialSeen.set(id, change.value);
      }
    }
    for (const k of Object.keys(change)) {
      const a = made.open[id + "/" + k] && moduleOf(find(graph, id)!).params.find((b) => b.key === k),
        dial = a && dials.find((d) => d.label === made.open[id + "/" + k]);
      if (a && dial) {
        p.controls.values[dial.key] = +place(a, change[k]).toFixed(3);
        dialSeen.set(id + "/" + k, p.controls.values[dial.key]);
      }
    }
  };
  let taken = false;
  /** What is turned on a panel is heard in the patterns that are drawn as well. */
  function followHand() {
    for (const [id, name] of Object.entries(made.open)) {
      const [node, key] = id.split("/"),
        n = find(graph, node),
        a = n && moduleOf(n).params.find((b) => b.key === key),
        dial = dials.find((d) => d.label === name);
      if (n && a) live.knob(id, (dial && p.controls.values[dial.key]) ?? place(a, n.values[key]));
    }
  }
  // The same knobs exist on LIVE and on MIDI. Follow them when they are moved.
  const dialSeen = new Map<string, number>();
  function followDials() {
    if (!before && !waiting && !sending && !detached) takeDials();
  }
  function takeDials() {
    for (const n of graph.nodes) {
      if (n.type !== "macro") continue;
      const dial = dials.find((d) => d.label === made.macros[n.id]);
      const v = dial && p.controls.values[dial.key];
      if (v === undefined) continue;
      const known = dialSeen.get(n.id);
      dialSeen.set(n.id, v);
      if (v !== n.values.value && v !== known) values(n.id, { value: +v.toFixed(3) });
    }
    taken = true;
    // The same goes for what was played on a panel: the patch has it now.
    for (const [id, name] of Object.entries(made.open)) {
      const [node, key] = id.split("/"),
        n = find(graph, node),
        a = n && moduleOf(n).params.find((b) => b.key === key),
        dial = dials.find((d) => d.label === name),
        v = dial && p.controls.values[dial.key],
        known = dialSeen.get(id);
      if (!n || !a || v === undefined) continue;
      dialSeen.set(id, v);
      if (v !== known && Math.abs(v - place(a, n.values[key])) > 0.0006) values(node, { [key]: +placed(a, v).toFixed(5) });
    }
    for (const id of Object.keys(p.controls.values)) {
      if (!id.startsWith("node/")) continue;
      const [, node, key] = id.split("/"),
        n = find(graph, node),
        a = n && moduleOf(n).params.find((b) => b.key === key);
      if (n && a) values(node, { [key]: +placed(a, p.controls.values[id]).toFixed(5) });
      else delete p.controls.values[id];
    }
    taken = false;
  }
  // --- Shader Lab ----------------------------------------------------------
  // --- portables -------------------------------------------------------------
  /** The shelf is open, or the portable with this id. */
  let carrying = $state.raw<{ id: string; incoming?: Portable; /** Just made, and not kept anywhere. */ born?: boolean; view?: View; /** The front door, where a new one is made. With what it begins from. */ creating?: string[] }>(),
    /** The portable whose animation is in Shader Lab. It is opened again afterwards. */
    waiting_ = "";
  const cased = $derived(!!carrying && !!grip && !detached && visible);
  const tabled = $derived(table && visible && !gallery && !!grip && !detached && !lab);
  /** The machine that was opened from the desk to see its modules. */
  let visiting = $state("");
  function toDesk() {
    if (visiting) edit(closed(graph, visiting));
    visiting = "";
    picked = [];
    onDesk?.();
  }
  /** Where the desk is seen from goes along with the patch, and is nothing to undo. */
  function lookFrom(look: DeskLook) {
    if (detached || JSON.stringify(look) === JSON.stringify(graph.desk?.look)) return;
    graph = { ...graph, desk: { ...graph.desk, at: graph.desk?.at ?? stands(graph), look } };
    waiting = true;
  }
  const deskPut = (it: Portable) => {
    const made = unpacked(graph, it);
    // Those that nobody has moved stay where they are when another one comes.
    edit({ ...made.patch, desk: { ...graph.desk, at: stands({ ...made.patch, desk: { ...graph.desk, at: stands(graph) } }) } });
    return made.id;
  };
  function carryOut(id = "", incoming?: Portable, more: { born?: boolean; view?: View; creating?: string[] } = {}) {
    detail = "";
    lab = "";
    tuning = choosing = false;
    wire = undefined;
    ask = undefined;
    carrying = { id, incoming, ...more };
  }
  function putBack() {
    const g = graph.groups?.find((k) => k.id === carrying?.id);
    carrying = undefined;
    picked = g?.members ?? [];
    stale = true;
    // The tools and the cables are measured anew.
    view = { ...view };
  }
  /** What an instrument is made from. Without a patch there is nothing yet. */
  const bed = $derived(p.patch ? graph : blank());
  /** A new one. What is chosen in the patch is where it begins, if it can be put in a case. */
  function create(from = casable ? chosen.map((n) => n.id) : []) {
    marking = false;
    carryOut("", undefined, { creating: from });
  }
  /** The shelf stands beside the patch. */
  let shelved = $state(false),
    /** A portable is held over the patch, and can be let go. */
    holding = $state(false),
    /** The one that has just come in. */
    landed = $state("");
  /** Under what stands there already, where that ends highest and is not far from the mixer. */
  function beside(w: number) {
    const mixer = find(graph, MIXER);
    if (!mixer) return;
    const taken = pieces(graph).filter((k) => !k.ids.includes(MIXER)).map((k) => box([k])),
      most = mixer.x - w - 96,
      under = (x: number) => Math.max(mixer.y - 56, ...taken.filter((k) => k.x < x + w + 24 && k.x + k.w > x - 24).map((k) => k.y + k.h)) + 56,
      places = [most, ...taken.map((k) => k.x).filter((x) => x < most)].map((x) => ({ x, y: under(x) }));
    return places.reduce((a, q) => (q.y + (most - q.x) * 0.2 < a.y + (most - a.x) * 0.2 ? q : a));
  }
  /** Put one in the patch, ready to play and heard in the mixer. */
  function setDown(it: Portable, q?: { x: number; y: number }) {
    if (!p.patch) return void open(patched(it.name, 112, unpacked(blank(), it).patch));
    const own = outside(it.patch, groupOf(it.patch)),
      to = q && world(q),
      made = unpacked(graph, it, to ? { x: Math.round((to.x - own.w / 2) / 8) * 8, y: Math.round((to.y - own.h / 2) / 8) * 8 } : beside(own.w));
    carrying = undefined;
    ask = undefined;
    edit(made.patch);
    picked = made.ids;
    landed = made.id;
    setTimeout(() => landed === made.id && (landed = ""), 1400);
    if (!q) meet(made.ids);
    stage?.focus({ preventScroll: true });
    tell(`${it.name} is in the patch, and in the mixer. ${pedal(made.patch, made.patch.groups!.find((g) => g.id === made.id)!) ? "Open it and press its sound input to send another machine through it." : "Double-click it to play it by hand."}`);
  }
  const songTime = () => (clock.status === "Stopped" ? -1 : (where(cycleNow())?.at ?? -1));
  function loudOf(id: string) {
    const g = graph.groups?.find((k) => k.id === id),
      // One that only treats sound is as strong as what comes out of it.
      v = g && (voiceOf(graph, g)?.id ?? exits(graph, g)[0]);
    return v ? wave(null, "", track(v)) : 0;
  }
  function ontoPanel(id: string) {
    const g = graph.groups?.find((k) => k.id === id);
    if (!g) return;
    const s = (p.surface ? $state.snapshot(p.surface) : emptyPanel()) as Surface;
    if (s.controls.some((c) => c.type === "portable" && c.of === id)) return "It is on the panel already.";
    p.surface = added(s, "portable", { of: id, dests: reaches(graph, g), play: playsOn(voiceOf(graph, g)?.id ?? "") }).surface;
    return `${g.name} is on the panel. Open Panel to move it, or to play.`;
  }
  /** An instrument made somewhere else: into the patch, into the mixer, and open to be played. */
  if (!sub) link.put = (voice, name) => {
    if (detached) return;
    const n = fresh("tone");
    Object.assign(n, { values: strung({ voice, octave: n.values.octave }), name: name.slice(0, 40) });
    Object.assign(n, beside(size(graph, n).w));
    const next = connected({ ...graph, nodes: [...graph.nodes, n] }, { from: n.id, to: MIXER, port: "in" });
    if (!next) return;
    edit(next);
    picked = [n.id];
    openLab(n.id);
    return n.id;
  };
  const inLab = $derived(lab && !detached ? graph.nodes.find((n) => n.id === lab && labs.includes(n.type)) : undefined);
  /** The small picture keeps clear of the drawer. */
  $effect(() => { if (inLab && !(inLab.type in editors.here)) void fetchEditor(inLab.type); });
  const drawn = $derived(bench.open && !!trip && visible && !cased && !inLab && !tabled && !gallery && !!p.patch);
  $effect(() => {
    if (!drawn) return;
    document.documentElement.style.setProperty("--shelf", `min(${Math.max(150, bench.tall)}px, 60vh)`);
    return () => void document.documentElement.style.removeProperty("--shelf");
  });
  const labs = ["vShader", "vWorld", "tone", "pads", "dub", "rules", "motionlab", "role", "conduct"];
  /** How many steps there were when the lab was opened. What was done from inside it can be undone there, also what it did to others. */
  let entered = $state(0);
  function openLab(id: string) {
    entered = past.length;
    frozen = false;
    detail = "";
    tuning = false;
    wire = undefined;
    ask = undefined;
    lab = id;
  }
  /** A place to sing, as long as the song. */
  function addDub() {
    const n = fresh("dub"),
      long = graph.sections.reduce((a, s) => a + s.length, 0),
      taken = graph.nodes.filter((k) => k.type === "dub").length;
    n.values.dub = emptyDub(dubLengths.find((b) => b >= Math.max(8, timed ? (trip?.long() || long) : long)) ?? 256);
    if (taken) n.name = "Dub " + (taken + 1);
    const next = { ...graph, nodes: [...graph.nodes, n] };
    edit(connected(next, { from: n.id, to: MIXER, port: "in" }) ?? next);
    openLab(n.id);
  }
  $effect(() => {
    if (!dubs || sub) return;
    untrack(() => {
      dubbed?.();
      const there = graph.nodes.find((n) => n.type === "dub");
      if (there) openLab(there.id);
      else addDub();
    });
  });
  function closeLab() {
    picked = [lab];
    if (waiting_ && graph.groups?.some((g) => g.id === waiting_)) carrying = { id: waiting_, view: "design" };
    waiting_ = "";
    lab = "";
    stale = true;
    hearing_ = undefined;
    // A name or a knob may have changed how wide the module is.
    view = { ...view };
  }
  /** Another version of the instrument in the lab, that is heard and not kept. */
  let hearing_ = $state.raw<{ id: string; values: Values }>();
  function hearAs(values: Values | undefined) {
    const next = values && { id: lab, values };
    if (!next && !hearing_) return;
    hearing_ = next;
    show(graph);
  }
  /** What the answers of a Logic Lab are counted in. The code that plays knows. */
  function countedIn(id: string): "scale" | "semitones" | "pitch" {
    return (/, count: '(\w+)'/.exec(made.probes[id] ?? "")?.[1] as any) ?? "scale";
  }
  /** Whether a World plays any of it live, which no code can know beforehand. */
  function wild(id: string, seen: string[] = []): boolean {
    const n = find(graph, id);
    if (!n || seen.includes(id)) return false;
    return n.type === "landings" ? n.values.from !== "take" : inputs(graph, id).some((c) => wild(c.from, [...seen, id]));
  }
  /** Eight bars of answers become notes to edit, beside the module they came from. */
  function keepBars(n: Node, from: number, notes: Note[]) {
    const s = size(graph, n),
      k = { ...fresh("kept", { x: n.x, y: n.y + s.h + 40 }), name: `Bars ${from + 1}–${from + 8}` };
    k.values = { ...k.values, bars: 8, steps: countedIn(n.id), notes };
    const taken = (y: number) => graph.nodes.some((o) => o.x < k.x + 400 && o.x + size(graph, o).w > k.x && o.y < y + 250 && o.y + size(graph, o).h > y);
    for (let i = 0; i < 40 && taken(k.y); i++) k.y += 56;
    edit({ ...graph, nodes: [...graph.nodes, k] });
    closeLab();
    picked = [k.id];
    fit(true, [n.id, k.id]);
    tell("Eight bars are notes of their own now. Patch them in where Logic Lab goes. What While and Cue did is not in them.");
  }
  /** What one output of a machine played, as a pattern of its own beside it. */
  function keepPassage(n: Node, o: Out, from: number, bars: number, notes: Kept[]) {
    const s = size(graph, n),
      at = { x: n.x, y: n.y + s.h + 40 },
      name = `${o.name}, bars ${from + 1}${bars > 1 ? "–" + (from + bars) : ""}`,
      k = o.kind === "hits" ? { ...fresh("landings", at), name } : { ...fresh("kept", at), name };
    k.values = o.kind === "hits"
      ? { ...k.values, from: "take", gives: "hits", grid: "as they fall", bars, take: notes.map(([at, , , force]) => [at, 0, force, 0.5]) }
      : { ...k.values, bars, steps: "pitch", notes };
    const taken = (y: number) => graph.nodes.some((q) => q.x < k.x + 400 && q.x + size(graph, q).w > k.x && q.y < y + 250 && q.y + size(graph, q).h > y);
    for (let i = 0; i < 40 && taken(k.y); i++) k.y += 56;
    edit({ ...graph, nodes: [...graph.nodes, k] });
    closeLab();
    picked = [k.id];
    fit(true, [n.id, k.id]);
    tell(`${notes.length} ${o.kind === "hits" ? "hits" : "notes"} are a pattern of their own now, and ordinary Strudel in the code. Patch it in where ${o.name} goes to compare them. The machine still needs Phase.`);
  }
  /** A Synth becomes an instrument in Sound Lab. It sounds the same, and keeps its cables. */
  function openSynth(n: Node) {
    const voice = fromSynth(n.values, title(n));
    // What moved a value by cable goes on doing so, through a knob of its own.
    const moved = ["fm", "attack", "release"].filter((k) => inputs(graph, n.id, k).length || turnsOf(graph, n, k));
    const next: Node = { ...n, type: "tone", values: strung({ voice, octave: n.values.octave, level: n.values.level }) };
    delete next.pins;
    if (next.turns) next.turns = Object.fromEntries(Object.entries(next.turns).filter(([k]) => k === "level"));
    edit({ ...graph, nodes: graph.nodes.map((k) => (k.id === n.id ? next : k)), cables: graph.cables.filter((c) => c.to !== n.id || !moved.includes(c.port)) });
    openLab(n.id);
    if (moved.length) tell(`${moved.join(" and ")} stood still again: make a knob for it in the lab, and patch into that. Undo brings the Synth back.`);
  }
  /** Only steps that belong to this module can be undone from inside it. */
  const undoes = (list: Patch[]) => {
    const old = list.at(-1);
    return !!inLab && !!old && !!find(old, inLab.id) && find(old, inLab.id) !== inLab;
  };
  /** One long step for everything that is typed without a break. */
  let typing: Patch | undefined;
  function modelFile(done: (name: string) => void) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".glb,model/gltf-binary";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) await adoptModel(file).then(done, (e) => tell(e instanceof Error ? e.message : String(e)));
    };
    input.click();
  }
  async function dropModel(name: string) {
    if (!(await askSure(`Remove ${name} from this browser?`, "Every world that shows it goes without it here.", "Remove"))) return;
    await forgetModel(name).catch(() => tell("The model could not be removed"));
  }
  function typedIn(next: Lab | undefined) {
    if (!next) return void (typing = undefined);
    if (!typing || past.at(-1) !== typing) {
      typing = graph;
      past = [...past.slice(-99), graph];
      future = [];
    }
    show(reshaped(graph, lab, next));
  }
  /** What moves each knob, by the name it has here. */
  const driven = $derived(Object.fromEntries(inLab ? inputs(graph, inLab.id).filter((c) => moduleOf(inLab).params.some((a) => a.key === c.port)).map((c) => [c.port, title(find(graph, c.from)!) + (c.rows ? " (" + rowNames(graph, c) + ")" : "")]) : []));
  function labImage(done: (name: string) => void) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,video/*";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        done(await (pictureFile(file) ? adoptPhoto(file, clips.names) : adoptClip(file, photos.names)));
      } catch (e) {
        tell(e instanceof Error ? e.message : String(e));
      }
    };
    input.click();
  }
  /** The last graph of each shader that was not too heavy to paint. */
  const light = new Map<string, Lab>();
  const backs = new WeakMap<Lab, ReturnType<typeof codeTexts>>();
  function backOf(l: Lab) {
    if (l.mode !== "code" || !l.good) return;
    if (!backs.has(l)) backs.set(l, codeTexts(l.good, l.params));
    return backs.get(l);
  }

  const tweak = (ids: string[], change: (n: Node) => Partial<Node>) =>
    edit({ ...graph, nodes: graph.nodes.map((n) => (ids.includes(n.id) && n.id !== MIXER ? { ...n, ...change(n) } : n)) });

  // --- view --------------------------------------------------------------
  let view = $state.raw({ x: 0, y: 0, z: 0.8 });
  let stage = $state<HTMLElement>()!;
  let room = $state({ w: 1000, h: 600 });
  const far = $derived(view.z < 0.5);
  const limit = (z: number) => Math.max(0.16, Math.min(2.2, z));
  function zoom(by: number, x = room.w / 2, y = room.h / 2) {
    const z = limit(view.z * by),
      k = z / view.z;
    view = { z, x: x - (x - view.x) * k, y: y - (y - view.y) * k };
    stale = true;
  }
  let gliding = 0;
  function fit(smooth = true, ids?: string[], free = 0) {
    if (!graph.nodes.length || !stage) return;
    if (stage.clientWidth) room = { w: stage.clientWidth, h: stage.clientHeight };
    const area = bounds(ids?.length ? ids : undefined),
      z = Math.min(1.1, limit(Math.min((room.w - 56 - free) / area.w, (room.h - 84) / area.h)));
    const goal = { z, x: (room.w + free - area.w * z) / 2 - area.x * z, y: 62 - area.y * z };
    glideTo(goal, smooth);
    return goal;
  }
  /** See everything, or what is new from near by when everything is far away or something stands before it. */
  function meet(ids: string[]) {
    if (stage?.clientWidth) room = { w: stage.clientWidth, h: stage.clientHeight };
    const all = bounds(),
      one = bounds(ids),
      z = Math.min(1.1, (room.w - 56) / all.w, (room.h - 84) / all.h);
    if (z > 0.55 && (one.y + one.h - all.y) * z + 56 < room.h - 210) return fit();
    const near = 0.8;
    glideTo({ z: near, x: room.w / 2 - (one.x + one.w / 2) * near, y: room.h * 0.42 - (one.y + one.h / 2) * near }, true);
  }
  /** Where the view was before the last jump, and after it. */
  let earlier = $state.raw<{ x: number; y: number; z: number }>();
  function lookBack() {
    if (!earlier) return;
    glideTo(earlier, true);
  }
  function glideTo(goal: { x: number; y: number; z: number }, smooth: boolean) {
    cancelAnimationFrame(gliding);
    if (smooth && Math.hypot(goal.x - view.x, goal.y - view.y) + 400 * Math.abs(goal.z - view.z) > 24) earlier = view;
    if (!smooth || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      view = goal;
      stale = true;
      return;
    }
    const from = view,
      start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 320),
        k = 1 - (1 - t) ** 3;
      view = { x: from.x + (goal.x - from.x) * k, y: from.y + (goal.y - from.y) * k, z: from.z + (goal.z - from.z) * k };
      stale = true;
      if (t < 1) gliding = requestAnimationFrame(step);
    };
    gliding = requestAnimationFrame(step);
  }
  /** What the chosen modules cover, or everything. */
  const bounds = (ids?: string[]) => box(seenPieces.filter((k) => !ids || k.ids.some((id) => ids.includes(id))));
  const local = (e: { clientX: number; clientY: number }) => {
    const box = stage.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const world = (q: { x: number; y: number }) => ({ x: (q.x - view.x) / view.z, y: (q.y - view.y) / view.z });

  // --- selection, moving, panning ----------------------------------------
  let picked = $state.raw<string[]>([]),
    wire = $state.raw<Cable>();
  let marking = $state(false),
    marquee = $state.raw<{ x: number; y: number; w: number; h: number }>();
  const touches = new Map<number, { x: number; y: number }>();
  // A pinch owns the whole contact sequence. Never resume a drag whose
  // starting view predates the zoom, even if one finger lingers.
  let pinched = false;
  let pinch = 0,
    press: ReturnType<typeof setTimeout>;
  /** Breaks off whatever a hand is in the middle of. */
  let halted: (() => void) | undefined;
  /** Everything as it was when the gesture began. */
  function undone() {
    const old = before;
    if (old && old !== graph) {
      for (const n of old.nodes) {
        const now = find(graph, n.id);
        // What is played live has to hear of it at once.
        if (now && now.type === "macro" && now.values !== n.values) values(n.id, n.values);
      }
      before = undefined;
      show(old);
    }
    before = undefined;
  }
  function drag(e: PointerEvent, moved: (dx: number, dy: number, e: PointerEvent) => void, done?: (moved: boolean, cancelled: boolean) => void) {
    const x = e.clientX,
      y = e.clientY,
      id = e.pointerId;
    const interrupted = () => e.pointerType === "touch" && pinched;
    let went = false;
    const go = (m: PointerEvent) => {
      if (m.pointerId !== id || interrupted()) return;
      if (!went && Math.hypot(m.clientX - x, m.clientY - y) < 4) return;
      went = true;
      if (touches.size < 2) moved(m.clientX - x, m.clientY - y, m);
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (halted === halt) halted = undefined;
      done?.(went, interrupted() || m.type === "pointercancel");
    };
    const halt = () => stop({ pointerId: id, type: "pointercancel" } as PointerEvent);
    halted = halt;
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }
  function ground(e: PointerEvent) {
    if (e.target !== stage && !(e.target as HTMLElement).classList.contains("ground")) return;
    if (e.button === 2) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    stage.focus({ preventScroll: true });
    const q = local(e),
      from = view;
    const hit = nearCable(q);
    if (hit) {
      wire = hit;
      picked = [];
      return;
    }
    if (e.shiftKey || marking) {
      const kept = e.shiftKey ? picked : [];
      drag(
        e,
        (dx, dy) => {
          marquee = { x: Math.min(q.x, q.x + dx), y: Math.min(q.y, q.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
          const a = world(marquee),
            w = marquee.w / view.z,
            h = marquee.h / view.z;
          picked = [
            ...new Set([
              ...kept,
              ...seenPieces
                .filter((n) => n.x < a.x + w && n.x + n.w > a.x && n.y < a.y + h && n.y + n.h > a.y)
                .flatMap((n) => n.ids),
            ]),
          ];
        },
        (_went, cancelled) => {
          marquee = undefined;
          if (cancelled) picked = kept;
          else marking = false;
        },
      );
      return;
    }
    clearTimeout(press);
    if (e.pointerType !== "mouse") press = setTimeout(() => touches.size === 1 && add(q), 520);
    drag(
      e,
      (dx, dy) => {
        clearTimeout(press);
        view = { ...from, z: view.z, x: from.x + dx, y: from.y + dy };
        stale = true;
      },
      (went, cancelled) => {
        clearTimeout(press);
        if (cancelled) return;
        if (!went) {
          picked = [];
          wire = undefined;
        }
      },
    );
  }
  // Two fingers move and scale the whole patch, wherever they land.
  let pressing = $state(false),
    released: ReturnType<typeof setTimeout>;
  function finger(e: PointerEvent) {
    if (e.pointerType !== "touch") return;
    if (!(e.target as HTMLElement).closest(".actions, .knobs, .sheet")) {
      // Tools that turn up under a finger would be pressed when it lifts.
      clearTimeout(released);
      pressing = true;
      const up = (event: PointerEvent) => {
        if (event.pointerId !== e.pointerId) return;
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        released = setTimeout(() => (pressing = touches.size > 0), 90);
      };
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    }
    touches.set(e.pointerId, local(e));
    pinch = 0;
    pinched = touches.size > 1;
    if (pinched) {
      clearTimeout(press);
      // Two fingers mean the view. What the first one had begun is taken back.
      halted?.();
      window.dispatchEvent(new Event("phase-pinch"));
      e.stopPropagation();
    }
  }
  function fingers(e: PointerEvent) {
    if (!touches.has(e.pointerId)) return;
    const old = [...touches.values()];
    touches.set(e.pointerId, local(e));
    if (touches.size !== 2) return;
    clearTimeout(press);
    const [a, b] = [...touches.values()],
      [c, d] = old;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      was = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
    const apart = Math.hypot(a.x - b.x, a.y - b.y);
    view = { ...view, x: view.x + mid.x - was.x, y: view.y + mid.y - was.y };
    if (pinch) zoom(apart / pinch, mid.x, mid.y);
    pinch = apart;
    stale = true;
  }
  function lift(e: PointerEvent) {
    touches.delete(e.pointerId);
    pinch = 0;
  }
  function wheel(e: WheelEvent) {
    if ((e.target as HTMLElement).closest(".drawer, .palette, .knobs, .sheet")) return;
    e.preventDefault();
    const q = local(e);
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)), q.x, q.y);
    else view = { ...view, x: view.x - e.deltaX, y: view.y - e.deltaY };
    stale = true;
  }
  /** What is dragged is held over the library. */
  let keeping_ = $state(false);
  $effect(() => {
    if (!keeping_) return;
    const el = document.querySelector(".stock");
    el?.classList.add("receives");
    return () => el?.classList.remove("receives");
  });
  function carry(e: PointerEvent, n: { id: string; x: number; y: number }, ids = [n.id]) {
    if (e.button) return;
    e.stopPropagation();
    wire = undefined;
    stage.focus({ preventScroll: true });
    const had = ids.every((id) => picked.includes(id));
    if (e.shiftKey || marking) {
      picked = had ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])];
      return;
    }
    if (!had) picked = ids;
    const from = graph,
      one = picked.length === 1 ? find(graph, picked[0]) : undefined,
      // One that is not connected to anything can be let go in a cable.
      free = !!one && one.id !== MIXER && !graph.cables.some((c) => c.from === one.id || (c.to === one.id && !isValue(one, c.port)));
    begin();
    drag(
      e,
      (dx, dy, m) => {
        const x = Math.round((n.x + dx / view.z) / 8) * 8 - n.x,
          y = Math.round((n.y + dy / view.z) / 8) * 8 - n.y;
        graph = shifted(from, picked, x, y);
        stale = true;
        // Held over the library, it is about to be kept there and not moved.
        keeping_ = !!link.pack && picked.some((id) => id !== MIXER) && !!document.elementFromPoint(m.clientX, m.clientY)?.closest(".stock");
        if (free && !keeping_) over_(one!.id);
      },
      (went, cancelled) => {
        const into = slot_;
        slot_ = undefined;
        if (keeping_) {
          keeping_ = false;
          graph = from;
          before = undefined;
          stale = true;
          if (!cancelled) void store();
          return;
        }
        if (cancelled) {
          graph = from;
          before = undefined;
          stale = true;
          return;
        }
        if (went) waiting = true;
        else if (had) picked = ids;
        if (went && into?.ok) {
          if (into.ports.length > 1) {
            // It is asked where, and nothing is done until that is answered.
            end();
            return splice(into.c, one!.id);
          }
          const made = spliced(graph, into.c, find(graph, one!.id)!);
          if (made) show(made.next), into.lost && tell(into.lost);
        }
        end();
      },
    );
  }

  /** The cable that a loose module is held over, and what would happen there. */
  type Slot = { c: Cable; ok: boolean; text: string; ports: string[]; lost: string; x: number; y: number };
  let slot_ = $state.raw<Slot>();
  function over_(id: string) {
    const n = find(graph, id)!,
      s = size(graph, n),
      q = { x: (n.x + s.w / 2) * view.z + view.x, y: (n.y + s.h / 2) * view.z + view.y },
      c = nearCable(q, Math.max(18, Math.min(44, (s.h / 2) * view.z)));
    if (!c) return void (slot_ = undefined);
    if (slot_ && same(slot_.c, c)) return void (slot_ = { ...slot_, ...q });
    const { ok, text, ports: list } = fitsCable(graph, c, n);
    slot_ = { c, ok, text, ports: list, ...q, lost: ok ? (spliced(graph, c, n)?.lost.join(" ") ?? "") : "" };
  }

  // --- faces -------------------------------------------------------------
  function touch(e: PointerEvent, n: Node) {
    if (e.button) return;
    e.stopPropagation();
    wire = undefined;
    if (!picked.includes(n.id)) picked = [n.id];
    stage.focus({ preventScroll: true });
    const face = faces[n.type];
    if (!face.grab) return;
    const el = e.currentTarget as HTMLElement,
      box = el.getBoundingClientRect(),
      x = e.clientX,
      y = e.clientY;
    const at = (m: { clientX: number; clientY: number }, tap: boolean): Touch => ({
      x: (m.clientX - box.left) / view.z,
      y: (m.clientY - box.top) / view.z,
      w: box.width / view.z,
      h: box.height / view.z,
      dx: (m.clientX - x) / view.z,
      dy: (m.clientY - y) / view.z,
      tap,
    });
    const change = face.grab(find(graph, n.id)!.values, at(e, true), n.type === "arp" ? arpContext(graph, n,scales) : undefined);
    if (!change) return;
    begin();
    const put = (t: Touch) => {
      const next = change(t);
      if (next && Object.keys(next).length) values(n.id, next);
    };
    drag(
      e,
      (_dx, _dy, m) => put(at(m, false)),
      (went, cancelled) => {
        if (cancelled) return undone();
        if (!went) put(at(e, true));
        end();
      },
    );
  }

  // --- cables ------------------------------------------------------------
  type Pull = { node: string; port: string; back: boolean; x: number; y: number; fits: Cable[]; to?: Cable; lost?: Cable; /** Why it cannot go where it is held. */ no?: string; over?: string };
  let pull = $state.raw<Pull>();
  const spot = (id: string, port: string, from?: string) => {
    const a = under(viewed, id);
    if (a) {
      const at = card(viewed, a),
        s = edge(viewed, a, id, port);
      return { x: (at.x + s.x) * view.z + view.x, y: (at.y + s.y) * view.z + view.y, dx: s.dx, dy: s.dy };
    }
    const g = shell(graph, id),
      n = g ?? find(graph, id)!,
      s = g ? through(graph, g, id, port) : socket(graph, n as Node, port, from);
    return { x: (n.x + s.x) * view.z + view.x, y: (n.y + s.y) * view.z + view.y, dx: s.dx, dy: s.dy };
  };
  function options(g: Patch, node: string, port: string, back: boolean, more: More = {}): Cable[] {
    // Inside a closed instrument only what it brings out can be reached.
    const plain = (id: string, k: string) => {
      if (hidden.size && !inSight.has(id)) return false;
      if (under(viewed, id)) return false;
      const s = shell(g, id);
      if (!s) return true;
      const o = outside(g, s);
      return k === "out" ? o.outs.includes(id) : [...o.ins, ...o.knobs].some((a) => a.node === id && a.key === k);
    };
    return back
      ? g.nodes
          .flatMap((n): Cable[] => branched(n.type) ? exitsOf(n).map((o) => ({ from: n.id, to: node, port, rows: [o.id] })) : [{ from: n.id, to: node, port }, ...(n.type === "drums" && !n.fold && !shell(g, n.id) ? drumRows.map((r) => ({ from: n.id, to: node, port, rows: [r] })) : [])])
          .filter((c) => c.from !== MIXER && plain(c.from, "out") && connected(g, c))
      : g.nodes.flatMap((n) => ports(n).map((k): Cable => ({ ...more, ...drumOf(port), from: node, to: n.id, port: k }))).filter((c) => plain(c.to, c.port) && connected(g, c));
  }
  function plug(e: PointerEvent, n: Node, port: string, from?: string) {
    if (e.button) return;
    e.stopPropagation();
    e.preventDefault();
    wire = undefined;
    begin();
    const q = local(e);
    // A cable already here comes loose in your hand.
    const lost = port.startsWith("out") ? undefined : graph.cables.findLast((c) => c.to === n.id && c.port === port && (!from || c.from === from));
    let node = n.id,
      side = port,
      back = !port.startsWith("out");
    drag(
      e,
      (_dx, _dy, m) => {
        if (!pull) {
          let g = graph;
          if (lost) {
            g = { ...graph, cables: graph.cables.filter((c) => c !== lost) };
            graph = g;
            node = lost.from;
            side = branched(find(graph, lost.from)?.type) ? leaves(lost)[0] : "out";
            back = false;
          }
          pull = { node, port: side, back, x: q.x, y: q.y, fits: options(g, node, side, back, lost && { rows: lost.rows, how: lost.how, depth: lost.depth, fall: lost.fall, rise: lost.rise, least: lost.least, off: lost.off }), lost };
        }
        const a = local(m);
        let to: Cable | undefined,
          best = m.pointerType === "mouse" ? 30 : 46;
        for (const c of pull.fits) {
          const s = back ? spot(c.from, leaves(c)[0]) : spot(c.to, c.port),
            d = Math.hypot(s.x - a.x, s.y - a.y);
          if (d < best) [best, to] = [d, c];
        }
        // A named trigger is a drop target across its whole label, even when
        // another socket is closer or the first compatible input is different.
        const target = !back && document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>("[data-trigger]");
        if (target) {
          to = pull.fits.find((c) => c.to === target.dataset.trigger && c.port === target.dataset.port);
        } else if (!to) {
          const w = world(a),
            over = seenPieces.findLast((k) => w.x > k.x && w.x < k.x + k.w && w.y > k.y && w.y < k.y + k.h);
          if (over) to = pull.fits.find((c) => over.ids.includes(back ? c.from : c.to));
          // It does not fit. Say why while it can still be taken somewhere else.
          const id = !to && over?.node && over.id !== node ? over.id : "";
          if (id !== (pull.over ?? "")) pull = { ...pull, over: id, no: id ? whyNot(graph, node, side, back, find(graph, id)!)?.why : undefined };
        }
        if (to) pull = { ...pull, over: "", no: undefined };
        pull = { ...pull, x: a.x, y: a.y, to };
        stale = true;
      },
      (went, cancelled) => {
        const held = pull;
        pull = undefined;
        stale = true;
        if (cancelled) {
          if (held?.lost && before) graph = before;
          before = undefined;
          return;
        }
        if (!went) {
          before = undefined;
          suggest(node, side, back, q, true);
          return;
        }
        if (held?.to) {
          show(connected(graph, held.to) ?? graph);
          // A sound that moves a picture can do it in many ways, so they are shown at once.
          const c = graph.cables.find((k) => same(k, held.to!));
          if (c && !held.lost && (c.how || kitted(c))) (picked = []), (wire = c), (detail = "");
        }
        else if (held?.lost) show(graph);
        end();
        if (held?.no && !held.lost) tell(held.no);
        const box = { x: held!.x, y: held!.y };
        const over = document.elementFromPoint(box.x + stage.getBoundingClientRect().left, box.y + stage.getBoundingClientRect().top);
        if (!held?.to && !held?.lost && over?.closest(".ground, .stage") && !over.closest(".module")) suggest(node, side, back, box);
      },
    );
  }
  const curve = (a: ReturnType<typeof spot>, b: ReturnType<typeof spot>) => {
    const k = Math.max(26 * view.z, Math.min(190 * view.z, Math.hypot(a.x - b.x, a.y - b.y) * 0.42));
    return [a.x, a.y, a.x + a.dx * k, a.y + a.dy * k, b.x + b.dx * k, b.y + b.dy * k, b.x, b.y];
  };
  const along = (q: number[], t: number) => {
    const u = 1 - t;
    const f = (i: number) => u * u * u * q[i] + 3 * u * u * t * q[i + 2] + 3 * u * t * t * q[i + 4] + t * t * t * q[i + 6];
    return { x: f(0), y: f(1) };
  };
  /** One line for each drum that a cable listens to. */
  const strands = (c: Cable) => leaves(c).map((port) => curve(spot(c.from, port), spot(c.to, c.port, c.from)));
  const shape = (c: Cable) => strands(c)[0];
  /** The drums of a kit strike a picture here, all or some. */
  const kitted = (c: Cable) => find(graph, c.from)?.type === "drums" && accepts(find(graph, c.to)!, c.port).includes("rhythm") && (find(graph, c.to)!.type === "screen" || !!painters[find(graph, c.to)!.type]);
  /** Cables inside a closed instrument are out of sight. */
  const plainCables = $derived(graph.cables.filter((c) => {
    if (hidden.size && !(inSight.has(c.from) && inSight.has(c.to))) return false;
    const g = shell(graph, c.from) ?? under(viewed, c.from);
    if (g?.members.includes(c.to)) return false;
    const a = under(viewed, c.from);
    return !a || !a.members.includes(c.to);
  }));
  function nearCable(q: { x: number; y: number }, within?: number) {
    let best = within ?? (matchMedia("(pointer: coarse)").matches ? 16 : 8),
      hit: Cable | undefined;
    for (const c of plainCables) for (const s of strands(c)) {
      for (let i = 0; i <= 40; i++) {
        const a = along(s, i / 40),
          d = Math.hypot(a.x - q.x, a.y - q.y);
        if (d < best) [best, hit] = [d, c];
      }
    }
    return hit;
  }

  // --- adding ------------------------------------------------------------
  type Step = NonNullable<import("svelte").ComponentProps<typeof Palette>["step"]>;
  type Ask = {
    /** Where somebody pointed, if they did. */ from?: { x: number; y: number };
    x: number; y: number; at: { x: number; y: number }; heading: string; says?: string;
    lead?: (m: Module) => boolean; offer: (t: string) => boolean;
    /** The sockets of a new module that would fit. More than one, and it is asked which. */
    open?: (n: Node) => string[];
    done: (n: Node, g: Patch, into?: string) => Patch;
    /** The socket that something is looked for to. */
    of?: { node: string; port: string; back: boolean };
    /** The cable that something is put in. */
    cable?: Cable;
    step?: Step & { node: Node };
    /** The module that is there already, and only has to say where. */
    moving?: string;
  };
  let ask = $state.raw<Ask>();
  const fresh = (type: string, at = { x: 0, y: 0 }): Node => freshly(type, at, type === "quantizer" ? inKey() : {});
  /** A new Quantizer keeps to the key of the patch, where it has that scale. */
  const inKey = () => ({ root: graph.key.root, ...(modules.quantizer.params[1].options!.includes(graph.key.mode) ? { mode: graph.key.mode } : graph.key.mode.includes("minor") || graph.key.mode === "phrygian" ? { mode: "minor" } : {}) });
  function panel(q: { x: number; y: number }) {
    return { x: Math.max(12, Math.min(room.w - 350, q.x)), y: Math.max(12, Math.min(room.h - 532, q.y)) };
  }
  function add(q?: { x: number; y: number }) {
    // Without a place of its own a new module goes below everything else.
    const area = bounds();
    ask = { from: q, ...panel(q ?? { x: 0, y: 0 }), at: q ? world(q) : { x: area.x, y: area.y + area.h + 48 }, heading: "", offer: () => true, done: (_n, g) => g };
  }
  /** What can go in a socket, or where what comes out of one can go. Nothing is changed until something is chosen. */
  function suggest(node: string, port: string, back: boolean, q: { x: number; y: number }, tapped = false) {
    const n = find(graph, node)!,
      kind = back ? "" : kindAt(graph, node, port);
    if (tapped && inspecting && !held_) inspect({ kind: "socket", id: node, port });
    wire = undefined;
    ask = {
      ...panel(q),
      at: world(q),
      of: { node, port, back },
      heading: back ? `Into ${portName(n, port)} on ${title(n)}` : port === "out" ? `Out of ${title(n)}` : `The ${port.slice(4)} of ${title(n)}`,
      says: back ? (isValue(n, port) ? `${purpose(n, port)} Something that moves can turn it for you.` : `Takes ${takes(n, port)}.`) : kind && kind !== "any" ? `Carries ${kinds[kind as Kind].word}: ${kinds[kind as Kind].carries}.` : undefined,
      // A value wants movement first of all, and what lies behind a picture a background.
      lead: !back ? undefined : port === "back" ? (m) => m.type === "vBack" : moduleOf(n).params.some((a) => a.key === port) ? (m) => m.out === "mod" : undefined,
      offer: (type) => openings(graph, fresh(type), node, port, back).length > 0,
      open: (m) => (back ? ["out"] : openings(graph, m, node, port, back)),
      done: (m, g, into) => {
        const s = size(g, m),
          mod = moduleOf(m).out === "mod";
        const placed = { ...m, x: back ? m.x - (mod ? s.w / 2 : s.w) : m.x, y: m.y - (mod && back ? 0 : HEAD + 24) };
        // Nobody pointed at a place, so it gets one of its own beside what it belongs to.
        if (tapped) {
          if (!mod || !back) placed.x += back ? -56 : 56;
          else placed.y += 40;
          placed.y = freeSpot(pieces(viewed), { x: placed.x, y: placed.y, w: s.w, h: s.h });
        }
        const next = { ...g, nodes: g.nodes.map((k) => (k.id === m.id ? placed : k)) };
        return joined(next, placed, node, port, back, into) ?? next;
      },
    };
  }
  const without = (g: Patch, c: Cable): Patch => ({ ...g, cables: g.cables.filter((k) => !same(k, c)) });
  /** Why something that was looked for cannot go here, and what can go between. */
  function refused(type: string) {
    if (!ask) return;
    const m = fresh(type);
    if (ask.cable) return { why: fitsCable(graph, ask.cable, m).text };
    return ask.of && whyNot(graph, ask.of.node, ask.of.port, ask.of.back, m);
  }
  /** The other end is in the patch already. */
  function link_(w: Way) {
    ask = undefined;
    edit(connected(graph, w.c));
    const c = graph.cables.find((k) => same(k, w.c));
    if (c) (picked = []), (wire = c), (detail = "");
    stage.focus({ preventScroll: true });
  }
  /** The cables that are in a socket now, as the chooser shows them. */
  const there = (of: NonNullable<Ask["of"]>): Way[] =>
    (of.back ? inputs(graph, of.node, of.port) : graph.cables.filter((c) => c.from === of.node && (of.port === "out" || c.rows?.includes(of.port.slice(4))))).map((c) => {
      const other = find(graph, of.back ? c.from : c.to)!;
      return { c, id: other.id, name: title(other), socket: of.back ? (c.rows ? rowNames(graph, c) : kinds[gives(graph, c) as Kind]?.word ?? "") : portName(other, c.port), kind: gives(graph, c), instead: [], beside: 0 };
    });
  /** What was just added is in sight, together with what it is connected to. The view moves
   *  no more than it has to, and only goes further away when both do not fit. */
  function show_(id: string) {
    const near = graph.cables.flatMap((c) => (c.from === id ? [c.to] : c.to === id ? [c.from] : [])).filter((k) => k !== MIXER),
      within = (b: { x: number; y: number; w: number; h: number }, v: typeof view) => b.x * v.z + v.x >= 0 && b.y * v.z + v.y >= 0 && (b.x + b.w) * v.z + v.x <= room.w && (b.y + b.h) * v.z + v.y <= room.h && !(mapped && b.x * v.z + v.x < 184 && (b.y + b.h) * v.z + v.y > room.h - 120),
      one = bounds([id]);
    if (within(one, view)) return;
    const slip = (at: number, long: number, off: number, wide: number) => { const a = at * view.z + off, b = a + long * view.z; return b > wide - 24 ? Math.max(wide - 24 - b, 24 - a) : a < 24 ? 24 - a : 0; },
      next = { z: view.z, x: view.x + slip(one.x, one.w, view.x, room.w), y: view.y + slip(one.y, one.h, view.y, room.h) };
    if (within(one, next) && within(bounds([id, ...near]), next)) glideTo(next, true);
    else {
      const goal = fit();
      // It must not lie under the overview.
      if (goal && !within(one, goal)) fit(true, undefined, 176);
    }
  }
  function choose(type: string, into?: string) {
    if (!ask) return;
    const g = graph,
      n = ask.step?.node ?? (ask.moving ? find(graph, ask.moving) : undefined) ?? fresh(type, ask.at),
      list = into || !ask.open ? [] : ask.open(n),
      c = ask.cable,
      loses = c && list.length === 1 ? (spliced({ ...g, nodes: [...g.nodes.filter((k) => k.id !== n.id), n] }, c, n, list[0])?.lost ?? []) : [];
    if (list.length > 1 || loses.length) {
      // It fits in more than one place, or something is lost. The most likely place comes first.
      ask = {
        ...ask,
        step: {
          node: n, title: title(n),
          list: list.map((port) => ({ port, name: portName(n, port), says: isValue(n, port) ? purpose(n, port) : port === "hit" || port === "flash" ? "Every hit strikes it." : `Takes ${takes(n, port)}.`, kind: isValue(n, port) ? "mod" : accepts(n, port)[0], lost: c ? (spliced({ ...g, nodes: [...g.nodes.filter((k) => k.id !== n.id), n] }, c, n, port)?.lost.join(" ") ?? "") : "" })),
        },
      };
      return;
    }
    // One that was dropped here has its step in the history already, and this belongs to it.
    if (ask.moving) show(ask.done(n, graph, into ?? list[0]));
    else edit(ask.done(n, { ...graph, nodes: [...graph.nodes, n] }, into ?? list[0]));
    ask = undefined;
    wire = undefined;
    picked = [n.id];
    stage.focus({ preventScroll: true });
    show_(n.id);
    // How a sound pushes a value can be set in many ways, so they are shown at once.
    const pushed = graph.cables.find((k) => k.to === n.id && k.how);
    if (pushed) (picked = []), (wire = pushed);
  }
  const spoken: Record<string, string> = { image: "a picture", sound: "sound", notes: "notes", rhythm: "rhythm", mod: "movement" };
  function takes(n: Node, port: string) {
    const only = moduleOf(n).inputs.find((i) => i.port === port)?.only;
    return only ? wants(only) : accepts(n, port).map((k) => spoken[k]).join(", ").replace(/, ([^,]*)$/, " or $1");
  }
  const nameOf = (n: Node, port: string) => {
    const m = moduleOf(n),
      a = m.params.find((k) => k.key === port);
    return m.inputs.find((i) => i.port === port)?.label ?? "move " + (a?.full ?? a?.label);
  };
  const triggerOf = (n: Node, port: string) => (port.startsWith("hit_") ? "strike " + moduleOf(n).inputs.find((i) => i.port === port)?.label : undefined);
  /** What a socket is, what fits in it, and what is there now. */
  function about(n: Node, port: string) {
    const from = inputs(graph, n.id, port).map((c) => title(find(graph, c.from)!) + (c.rows ? " (" + rowNames(graph, c) + ")" : ""));
    return ` · takes ${takes(n, port)}` + (from.length ? " · from " + from.join(" and ") : " · drag a cable here, or press to choose");
  }
  /** Where the way in is not given by itself, its name is always there. */
  const named = (n: Node) => moduleOf(n).inputs.length > 1 || n.type === "screen" || moduleOf(n).out === "image";
  /** Put a module in the middle of a cable: a new one, or one that lies there already. */
  function splice(c: Cable, moving = "") {
    const q = along(shape(c), 0.5),
      a = find(graph, c.from)!,
      b = find(graph, c.to)!,
      put = (g: Patch, m: Node, into?: string) => {
        const made = spliced(g, c, m, into);
        if (!made || moving) return made?.next ?? g;
        // Room is made where it goes in. Everything else keeps its place.
        const s = size(made.next, m),
          t = find(made.next, c.to)!,
          along_ = !isValue(b, c.port) && !under(g, c.to) && !shell(g, c.to);
        if (!along_) return made.next;
        const f = find(g, c.from)!,
          gap = t.x - (f.x + size(g, f).w),
          next = gap < s.w + 72 && f.x < t.x ? roomBefore(made.next, c.to, s.w + 104 - Math.max(0, gap), [m.id]) : made.next;
        const x = t.x - s.w - 52,
          y = c.to === MIXER ? find(next, c.from)!.y : t.y;
        return { ...next, nodes: next.nodes.map((k) => (k.id === m.id ? { ...k, x, y } : k)) };
      },
      with_ = (m: Node) => ({ ...graph, nodes: [...graph.nodes.filter((k) => k.id !== m.id), m] });
    ask = {
      ...panel(q),
      at: world(q),
      cable: c,
      moving,
      heading: `Between ${title(a)} and ${title(b)}`,
      says: c.how || c.rows ? "What the cable was set to stays where it can. If something cannot stay, it is said before anything is changed." : "The sound, the notes or the movement goes through it from now on.",
      offer: (type) => { const m = fresh(type); return ports(m).some((k) => spliced(with_(m), c, m, k)); },
      open: (m) => { const g = with_(m), list = ports(m).filter((k) => spliced(g, c, m, k)); return list; },
      done: (m, g, into) => put(g, m, into),
    };
    const n = moving && find(graph, moving);
    if (n) choose(n.type);
  }

  // --- editing the selection ---------------------------------------------
  const chosen = $derived(graph.nodes.filter((n) => picked.includes(n.id) && n.id !== MIXER));
  const inside = (ids: string[]) => ({
    nodes: graph.nodes.filter((n) => ids.includes(n.id) && n.id !== MIXER),
    cables: graph.cables.filter((c) => ids.includes(c.from) && ids.includes(c.to) && c.to !== MIXER),
    groups: (graph.groups ?? []).filter((g) => g.members.every((id) => ids.includes(id))),
    areas: (graph.areas ?? []).filter((a) => a.members.every((id) => ids.includes(id))),
  });
  function remove() {
    if (wire) {
      const gone = wire;
      edit({ ...graph, cables: graph.cables.filter((c) => !same(c, gone)) });
      wire = undefined;
      return;
    }
    const ids = chosen.map((n) => n.id);
    if (!ids.length) return;
    let next: Patch = { ...graph, nodes: graph.nodes.filter((n) => !ids.includes(n.id)), cables: graph.cables.filter((c) => !ids.includes(c.from) && !ids.includes(c.to)) };
    // Heal the chain where a module was taken out of the middle.
    if (ids.length === 1)
      for (const a of inputs(graph, ids[0], "in"))
        for (const b of graph.cables.filter((c) => c.from === ids[0])) next = connected(next, { ...b, from: a.from }) ?? next;
    edit(next);
    picked = [];
  }
  /** The one instrument that is chosen, if that is all there is. */
  const played = $derived((graph.groups ?? []).find((g) => !g.open && g.members.length === chosen.length && chosen.every((n) => g.members.includes(n.id))));
  /** It can be put in a case of its own. */
  const casable = $derived(!played?.look && carries(graph, chosen.map((n) => n.id)));
  const mergeable = $derived(chosen.length > 1 && !played && !(graph.groups ?? []).some((g) => g.members.length === chosen.length && chosen.every((n) => g.members.includes(n.id))));
  let choosing = $state(false),
    tuning = $state(false);
  /** Beside the module, on whichever side has room. */
  const sheetX = (x: number, w: number) => (x + w + 14 + 372 < room.w ? x + w + 14 : x - 386 > 0 ? x - 386 : Math.max(12, room.w - 384));
  async function merge() {
    const last = chosen.find((n) => moduleOf(n).group === "Instruments") ?? chosen[0];
    const ids = picked;
    const name = (await askName("Make one instrument", title(last), { yes: "Make it" }))?.slice(0, 40);
    if (!name) return;
    edit(grouped(graph, ids, name));
    marking = false;
    choosing = true;
  }
  const regroup = (g: Group, change: Partial<Group>) => edit({ ...graph, groups: graph.groups!.map((a) => (a.id === g.id ? { ...a, ...change } : a)) });
  function split(g: Group) {
    const next = opened(graph, g.id);
    edit({ ...next, groups: next.groups!.filter((a) => a.id !== g.id) });
  }
  /** Everything inside that could be a knob on the outside. */
  const candidates = (g: Group) =>
    g.members.map((id) => {
      const n = find(graph, id)!;
      return { n, keys: n.type === "macro" ? ["value"] : moduleOf(n).params.map((a) => a.key) };
    }).filter((c) => c.keys.length);
  const isKnob = (g: Group, k: Knob) => g.knobs.some((a) => a.node === k.node && a.key === k.key);
  const toggleKnob = (g: Group, k: Knob) =>
    regroup(g, { knobs: isKnob(g, k) ? g.knobs.filter((a) => a.node !== k.node || a.key !== k.key) : [...g.knobs, k] });
  /** Two knobs of the same name are told apart by their module. */
  const caption = (list: Knob[], k: Knob) => {
    const a = knob(graph, k)!;
    return list.filter((b) => knob(graph, b)?.label === a.label).length > 1 && find(graph, k.node)!.type !== "macro" ? title(find(graph, k.node)!) + " " + a.label : a.label;
  };
  let clip: { nodes: Node[]; cables: Cable[]; groups?: Group[]; areas?: Area[] } | undefined;
  function paste(from = clip, dx = 32, dy = 32) {
    if (!from?.nodes.length) return;
    const made = clone(from.nodes, from.cables, dx, dy, from.groups, from.areas);
    edit({ ...graph, nodes: [...graph.nodes, ...made.nodes], cables: [...graph.cables, ...made.cables], groups: [...(graph.groups ?? []), ...made.groups], ...(made.areas.length ? { areas: [...(graph.areas ?? []), ...made.areas] } : {}) });
    picked = made.nodes.map((n) => n.id);
  }
  /** Something that already plays, straight into the mixer. */
  function ready(part: Ready, add = withPart) {
    const made = add(graph, part);
    ask = undefined;
    edit(made.patch);
    picked = made.ids;
    stage.focus({ preventScroll: true });
    fit();
  }
  function roll() {
    edit(surprise().patch);
    picked = [];
    detail = "";
    tuning = false;
    fit();
    tell("A new patch at the tempo you had. Undo brings back the last one.");
  }
  let amount = $state(0.5);
  function mutate(ids?: string[]) {
    edit({
      ...graph,
      nodes: graph.nodes.map((n) => {
        const change = moduleOf(n).mutate;
        return change && !n.lock && (ids?.length || !hidden.has(n.id)) && (!ids?.length || ids.includes(n.id)) ? { ...n, values: pinned(n, change(n.values, amount)) } : n;
      }),
    });
  }
  // --- sounds of your own --------------------------------------------------
  let notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 6000);
  }
  /** Drums leave the kit, for effects or synths of their own. */
  function separate(id: string, rows: string[], how: "sound" | "synth") {
    const made = takeOut(graph, id, rows, how);
    edit(made.patch);
    detail = "";
    picked = made.ids;
    fit();
    tell(how === "sound" ? `The ${rows[0]} has its own channel. Put effects between it and the mixer.` : "Played by synths now, from the steps in Drums. Each has a channel of its own.");
  }
  function apartFrom(id: string, note: "lowest" | "highest") {
    const made = divide(graph, id, note);
    edit(made.patch);
    detail = "";
    picked = made.ids;
    fit();
    tell(note === "lowest" ? "The bass has a synth and a channel of its own. The chords play the rest." : "The top note has a synth and a channel of its own. The chords play the rest.");
  }
  function hitWith(id: string, row: string) {
    const made = striking(graph, id, row);
    edit(made.patch);
    detail = "";
    picked = made.ids;
    fit();
    tell(`The ${row} strikes the picture now, and it still plays in the kit.`);
  }
  async function take(files: Iterable<File>, to?: string, q?: { x: number; y: number }) {
    let at = q && world(q);
    for (const file of files) {
      try {
        if (grip && /\.json$/i.test(file.name) && file.size < 2e6) {
          const it = fromFile(await file.text());
          if (!handwritten(it).length || (await askSure(`${it.name} has code of its own`, "It runs in this browser when you play it. Go on only if you trust whoever made it:\n\n" + handwritten(it).map((n) => n.values.code).join("\n\n").slice(0, 600), "Open it"))) setDown(allowed(it), q);
          return;
        }
        if (pictureFile(file) || clipFile(file)) {
          const image = await (pictureFile(file) ? adoptPhoto(file, clips.names) : adoptClip(file, photos.names)),
            onto = to && find(graph, to)?.type === "vPhoto" ? to : undefined;
          if (onto) return edit({ ...graph, nodes: graph.nodes.map((n) => (n.id === onto ? { ...n, values: { ...n.values, image } } : n)) });
          const n = fresh("vPhoto", at);
          n.values.image = image;
          edit({ ...graph, nodes: [...graph.nodes, n] });
          picked = [n.id];
          if (at) at = { x: at.x, y: at.y + size(graph, n).h + 44 };
          continue;
        }
        if (to && find(graph, to)?.type === "vPhoto") throw Error(`${file.name} is not a picture or a film`);
        const sound = await adopt(file);
        renewed(sound);
        if (to) return edit({ ...graph, nodes: graph.nodes.map((n) => (n.id === to ? { ...n, values: { ...n.values, sound } } : n)) });
        // A file on its own is heard at once, and can be patched afterwards.
        const n = fresh("own", at);
        n.values.sound = sound;
        const next = { ...graph, nodes: [...graph.nodes, n] };
        edit(connected(next, { from: n.id, to: MIXER, port: "in" }) ?? next);
        picked = [n.id];
        if (at) at = { x: at.x, y: at.y + size(graph, n).h + 44 };
      } catch (e) {
        tell(e instanceof Error ? e.message : String(e));
      }
    }
  }
  async function discardPhoto(name: string) {
    if (!(await askSure(`Remove ${name} from this browser?`, "Every patch that shows it goes without it here.", "Remove"))) return;
    await (clips.names.includes(name) ? forgetClip(name) : forgetPhoto(name)).catch(() => tell("The picture could not be removed"));
    stale = true;
  }
  function browse(to: string) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = find(graph, to)?.type === "vPhoto" ? "image/*,video/*" : "audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aif,.aiff";
    input.onchange = () => take(input.files ?? [], to);
    input.click();
  }
  async function discard(name: string) {
    if (!(await askSure(`Remove ${name.replace(/^own_/, "")} from this browser?`, "Every patch that plays it goes silent here.", "Remove"))) return;
    await forget(name).catch(() => tell("The sound could not be removed"));
    renewed(name);
    stale = true;
  }

  let blocks = $state.raw<Block[]>([]);
  function keep(list: Block[]) {
    blocks = list;
    try {
      localStorage.setItem("phase-blocks", JSON.stringify(list));
    } catch {}
  }
  /** The blocks may have been changed in the library since. */
  function reread() {
    try {
      const list = JSON.parse(localStorage.getItem("phase-blocks") ?? "[]");
      if (Array.isArray(list)) blocks = list.filter((b) => b?.name && Array.isArray(b.nodes));
    } catch {}
  }
  $effect(() => void (ask && reread()));
  /** A machine as it stands, with its knobs where they are. */
  const machineOf = (n: Node) => ({ kind: "machine", data: { ...n.values.machine, knobs: n.values.machine.knobs.map((k: { id: string; value: number }) => ({ ...k, value: typeof n.values[k.id] === "number" ? n.values[k.id] : k.value })) }, name: n.values.machine.name as string });
  /** What is chosen, as the thing it would be in the library. */
  function keepable(): { kind: string; data: any; name: string } | undefined {
    const n = chosen.length === 1 && !played ? chosen[0] : undefined,
      now = (list: { key: string; value: number }[]) => list.map((a) => ({ ...a, value: typeof n!.values[a.key] === "number" ? n!.values[a.key] : a.value }));
    if (played?.look) {
      const it = packed(graph, played.id);
      return it && { kind: "portable", data: it, name: it.name };
    }
    if (n?.type === "tone") return { kind: "instrument", data: { ...n.values.voice, base: { ...n.values.voice.base, level: n.values.level }, macros: now(n.values.voice.macros) }, name: n.values.voice.name };
    if (n?.type === "vShader") return { kind: "shader", data: { ...n.values.lab, params: now(n.values.lab.params) }, name: n.values.lab.name };
    if (n?.type === "vWorld") return { kind: "world", data: { ...n.values.world, params: now(n.values.world.params) }, name: n.values.world.name };
    if (n?.type === "rules") return { kind: "logic", data: n.values.rules, name: n.values.rules.name };
    if (n?.type === "motionlab") return machineOf(n);
    const part = inside(picked);
    return part.nodes.length ? { kind: "preset", data: { name: "", ...copy(part) }, name: played ? played.name : chosen.length === 1 ? title(chosen[0]) : "My block" } : undefined;
  }
  async function store() {
    const it = keepable();
    if (!it) return;
    // Several of them hang together with the rest, and what that means is said before anything is kept.
    const taken = it.kind === "preset" && link.pack && looked(graph, picked);
    if (taken && (taken.nodes.length > 1 || taken.feeds.length)) {
      const name = await link.pack!(copy($state.snapshot(graph)) as Patch, taken.nodes.map((n) => n.id), it.name);
      if (name) (reread(), tell(`${name} is in the library, for every project in this browser.`));
      return;
    }
    const n = chosen.length === 1 && ["vShader", "vWorld"].includes(chosen[0].type) ? stage.querySelector<HTMLCanvasElement>(`[data-id="${chosen[0].id}"] canvas:not(.meters)`) : undefined;
    let shot = "";
    if (n?.width) {
      const c = document.createElement("canvas"),
        k = Math.max(320 / n.width, 180 / n.height);
      (c.width = 320), (c.height = 180);
      c.getContext("2d")!.drawImage(n, (320 - n.width * k) / 2, (180 - n.height * k) / 2, n.width * k, n.height * k);
      shot = c.toDataURL("image/jpeg", 0.75);
    }
    const name = await link.keep?.(it.kind, copy(it.data), it.name, shot);
    if (name) (reread(), tell(`${name} is in the library, for every project in this browser.`));
  }
  /** Something from the library comes in. */
  function receive(kind: string, data: any, name: string, e?: PointerEvent) {
    const q = e && local(e);
    if (kind === "portable") return setDown(data, q);
    const part: Omit<Block, "name"> = kind === "preset" ? data : { nodes: [moduleFor(kind as "shader", data, name)!], cables: [] },
      b = box(part.nodes.map((n) => ({ x: n.x, y: n.y, ...size(graph, n) }))),
      to = q ? world(q) : undefined,
      at = to ? { x: to.x - b.w / 2, y: to.y - b.h / 2 } : (beside(b.w) ?? { x: 0, y: 0 });
    // It says itself what it waits for, so it is asked before anything is put in.
    if (part.opens?.length) return void (laying = { name, part: copy(part), at, wires: {}, dropped: !!q });
    putIn(name, laid(graph, part, at), !!q);
  }
  /** Something with open inputs, on its way into the patch. Nothing has changed yet. */
  let laying = $state<{ name: string; part: Omit<Block, "name">; at: { x: number; y: number }; wires: Record<number, string>; dropped: boolean }>();
  const proposed = $derived(laying && laid(graph, $state.snapshot(laying.part) as Omit<Block, "name">, laying.at, laying.wires));
  function putIn(name: string, set: Laid, dropped: boolean) {
    edit(set.patch);
    picked = set.ids;
    if (!dropped) meet(set.ids);
    stage?.focus({ preventScroll: true });
    tell([`${name.replace(/^own_/, "").replaceAll("_", " ")} is in the patch.`, ...set.says].join(" "));
  }
  $effect(() => {
    if (headless || !p.patch || detached) return;
    link.take = receive;
    link.over = (e) => {
      const b = stage?.getBoundingClientRect();
      return (holding = !!b && visible && !inLab && !cased && !!e && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom);
    };
    link.chosen = () => { const it = keepable(); return it && { name: it.name, keep: store }; };
    return () => (link.take = link.over = link.chosen = undefined);
  });
  async function renameGroup(g: Group) {
    const name = await askName("Rename the instrument", g.name, { yes: "Rename" });
    if (name) regroup(g, { name: name.slice(0, 40) });
  }
  async function rename(n: Node) {
    const name = await askName("Rename " + title(n), title(n), { yes: "Rename" });
    if (name) tweak([n.id], () => ({ name: name === moduleOf(n).title ? undefined : name.slice(0, 40) }));
  }

  // --- versions to compare -------------------------------------------------
  let slots = $state.raw<Record<string, Patch>>({}),
    slot = $state("A");
  function version(name: string) {
    if (name === slot) return;
    slots = { ...slots, [slot]: graph };
    slot = name;
    const next = slots[name];
    if (next) {
      picked = [];
      edit(next);
    }
  }

  // --- code ----------------------------------------------------------------
  let drawer = $state(false),
    copied = $state(false);
  let drafts = $state<Record<string, string>>({}),
    wrong = $state<Record<string, string>>({});
  async function commit(n: Node) {
    const draft = drafts[n.id];
    if (draft === undefined) return;
    const next = { ...graph, nodes: graph.nodes.map((m) => (m.id === n.id ? { ...m, values: { code: draft } } : m)) };
    const text = draft.trim(),
      feeds = inputs(graph, n.id, "in").length > 0;
    let problem = "";
    if (text.startsWith(".") && !feeds) problem = "Patch something in: a line that starts with a dot changes what arrives";
    else if (text && !text.startsWith(".") && feeds) problem = "Start with a dot to change what comes in";
    else if (!next.cables.every((c) => c.from !== n.id || accepts(find(next, c.to)!, c.port).includes(kindOf(next, n.id) as Kind)))
      problem = "This makes something else than the cable after it can carry";
    else if (text) problem = await trial(compile(next).probes[n.id] ?? "silence");
    wrong = { ...wrong, [n.id]: problem };
    if (problem) return;
    const { [n.id]: _, ...rest } = drafts;
    drafts = rest;
    edit(next);
  }

  function keys(e: KeyboardEvent) {
    if (e.key === "Escape" && halted) return e.preventDefault(), halted();
    if (gallery) {
      if (e.key === "Escape") gallery = false;
      return;
    }
    if (inLab || cased || tabled) return;
    if(detail&&e.key==="Escape"){detail="";return}
    if (!visible) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, .palette") || ask) return;
    const mod = e.metaKey || e.ctrlKey,
      key = e.key.toLowerCase();
    const act = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (mod && key === "z") (act(), back(e.shiftKey ? "future" : "past"));
    else if (mod && key === "d") (act(), paste(inside(picked)));
    else if (mod && key === "c" && chosen.length) (act(), (clip = copy(inside(picked))));
    else if (mod && key === "v") (act(), paste());
    else if (mod && key === "a") (act(), (picked = graph.nodes.map((n) => n.id).filter((id) => inSight.has(id))));
    else if (mod && key === "f") (act(), (finding = true));
    else if (mod) return;
    else if (key === "delete" || key === "backspace") (act(), remove());
    else if (key === "a" || key === "/") (act(), add());
    else if (key === "i") (act(), inspecting ? shut() : ask_());
    else if (key === "0") (act(), lookBack());
    else if (key === "h" && (shows || away)) (act(), putAway(!away));
    else if (key === "f") (act(), fit(true, picked));
    else if (key === "b" && chosen.length) (act(), tweak(picked, (n) => ({ off: !n.off })));
    else if (key === "m") (act(), mutate(picked));
    else if (key === "g" && e.shiftKey && chosen.length) (act(), frame());
    else if (key === "g" && mergeable) (act(), merge());
    else if (key === "escape" && tuning && chosen.length) tuning = false;
    else if (key === "escape" && tidying) tidying = undefined;
    else if (key === "escape") ((picked = []), (wire = undefined), (marking = false));
    else if (key.startsWith("arrow") && chosen.length) {
      act();
      const by = e.shiftKey ? 40 : 8;
      edit(shifted(graph, picked.filter((id) => id !== MIXER), key === "arrowleft" ? -by : key === "arrowright" ? by : 0, key === "arrowup" ? -by : key === "arrowdown" ? by : 0));
    }
  }

  // --- the picture ---------------------------------------------------------
  /** Where a movement stands, 0 to 1. What only listens is asked what it hears. */
  const calm = new Map<string, { at: number; v: number }>();
  function moving(id: string, cycle: number): number | undefined {
    const n = find(act, id);
    if (n?.type === "motion") return followed.get(id) ?? 0.5;
    if (n?.type !== "listen") return live.level(id, cycle);
    const now = performance.now(),
      old = calm.get(id),
      only = inputs(actFlow, id, "sound")[0],
      goal = Math.min(1, hearing(n.values.to, only && track(only.from)) * n.values.reach);
    if (!old || now - old.at > 500) return calm.set(id, { at: now, v: goal }), goal;
    // Asked many times in a frame, it answers the same.
    if (now - old.at < 4) return old.v;
    const v = old.v + (goal - old.v) * (1 - Math.exp(-(now - old.at) / (8 + 900 * n.values.calm ** 2)));
    calm.set(id, { at: now, v });
    return v;
  }
  async function shootCamera() {
    if (camera.on) return stopLooking();
    await openCamera().catch((e) => tell(e.message));
  }
  // It goes off with the last module that shows it.
  $effect(() => {
    if ((camera.on || camera.waiting) && !(p.patch && act.nodes.some((n) => n.type === "vCamera" || (n.type === "vShader" && n.values.lab.nodes.some((k: any) => k.type === "camera"))))) stopLooking();
  });
  /** The channel of the mixer where a module is heard. */
  const track = (id: string) => { const l = "track:" + (heard_.labels[outlet(actFlow, id) ?? ""] ?? ""); return instead?.kin[l] ?? l; };
  const signals = follower();
  const cableKey = (c: Cable) => c.from + ">" + c.to + "." + c.port;
  /** What a cable from something that sounds amounts to right now, 0 to 1. */
  const sound = (c: Cable, cycle: number, index: number, round?: boolean) =>
    signals.read(cableKey(c) + "/" + c.how, {
      how: c.how!,
      fall: c.fall ?? 0.3,
      rise: c.rise,
      round,
      now: performance.now(),
      cycle,
      height,
      events: () => (heardIn[index]?.has(c.from) ? hits(c, cycle) : []),
      loud: () => {
        if (cycle <= 0 || !heardIn[index]?.has(c.from)) return 0;
        return 1 + (20 * Math.log10(wave(null, "", track(c.from)) || 1e-6)) / 42;
      },
    });
  /** The events that a cable into a picture carries. A whole kit would strike
   *  all the time, so its kick speaks for it, unless some drums are chosen. */
  function hits(c: Cable, cycle: number, whole = false): Ev[] {
    if (c.rows?.length && branched(find(act, c.from)?.type)) return sourcesIn(act, c).flatMap((id) => live.around(id, cycle));
    if (c.rows?.length) return c.rows.flatMap((r) => live.around(c.from + "." + r, cycle).map((e) => ({ ...e, v: { s: r, velocity: Number(e.v?.velocity ?? 1) } })));
    const list = live.around(c.from, cycle),
      n = find(act, c.from);
    if (whole || n?.type !== "drums") return list;
    const chosen = String(n.values.sample0 || ""),
      kick = chosen === "syn:tom" ? "sine" : chosen.startsWith("syn:") ? "" : chosen;
    return list.filter((e) => (kick ? e.v?.s === kick : e.v?.s === "sbd" || e.v?.s === "bd"));
  }
  /** What the arrangement says a value is now: a curve of the clip, a value of the clip, or a curve beside the song. */
  function automated(id: string, a: Param, cycle: number) {
    if (!timed || clock.status === "Stopped") return;
    const w = where(cycle);
    if (!w) return;
    const to = id + "/" + a.key,
      local = localOf(act, w.flow),
      clips = local ? [id, ...(outlets_.get(id) ?? []).slice(0, 1)].flatMap((of) => laneOf(local, of).clips.filter((c) => w.at >= c.start && w.at < c.start + c.length).map((c) => ({ c, x: w.at - c.start }))) : [],
      above = outer && w.flow?.clip ? outer.lanes.flatMap((l) => l.clips).find((c) => c.id === w.flow!.clip!.id) : undefined;
    const say = (v: number | string | undefined) => (typeof v === "number" ? v : undefined);
    for (const { c, x } of clips) {
      const k = c.curves?.find((k) => k.to === to && moves(k));
      if (k) return a.options ? undefined : placed(a, valueAt(k.points, x));
      const v = say(c.over?.[to]);
      if (v !== undefined) return v;
    }
    const k = local?.curves.find((k) => k.to === to && moves(k));
    if (k && !a.options) return placed(a, valueAt(k.points, w.at));
    return say(above?.over?.[to]);
  }
  /** How much of a picture module there is because of its clips, and those of its groups. */
  function strengthOf(id: string, w: Where | undefined): number {
    if (!w || !timed) return 1;
    const a = localOf(act, w.flow);
    if (!a || !arranged(a)) return 1;
    let k = 1;
    for (const of of [id, ...groupsOf(act, id).map((g) => g.id)]) {
      const l = laneOf(a, of);
      if (l.mode === "always") continue;
      const c = l.mode === "clips" && l.clips.find((c) => w.at >= c.start - 1e-6 && w.at < c.start + c.length - 1e-6);
      if (!c) return 0;
      k *= seenAt(c, w.at - c.start) * Math.min(1, c.gain ?? 1);
    }
    return k;
  }
  /** Strikes that were put on the timeline, each once every time the music goes past it. A jump passes nothing. */
  let before_ = beginning;
  function fireCues(cycle: number, cps: number) {
    const from = Math.max(0, struck),
      was = before_;
    before_ = move;
    if (!timed || cycle <= 0 || cycle - struck > 1 || cycle <= struck) return;
    const list = was !== move && move.at > from && move.at <= cycle ? [...read(from, move.at, was), ...read(move.at, cycle, move)] : read(from, cycle, move),
      now = performance.now();
    const fire = (cues: { cue: Arrange["cues"][number]; at: number }[]) => {
      for (const { cue, at } of cues)
        if (cue.kind === "strike" && cue.thing && find(act, cue.node)) knock(cue.node, cue.thing === "hit" ? "hit" : "hit_" + cue.thing, cue.force ?? 1, now - ((cycle - at) / cps) * 1000);
    };
    if (outer) fire(passed(round(list, outer), outer.cues));
    for (const f of inPatch(act, list)) fire(passed([f], localOf(act, f)?.cues ?? []));
  }
  /** A value as it is this moment: moved by a cable, or by the section. */
  /** Director says where a knob stands. Cables do to it what they do to any knob. */
  function current(n: Node, a: Param, cycle: number, song: number, led?: number) {
    // A hand on a panel turns the same knob, and is seen before the patch has been told.
    const open = heard_.open[n.id + "/" + a.key],
      dial = open && dials.find((d) => d.label === open),
      hand = dial ? p.controls.values[dial.key] : p.controls.values[`node/${n.id}/${a.key}`];
    if (hand !== undefined && Number.isFinite(hand)) n = { ...n, values: { ...n.values, [a.key]: placed(a, hand) }, turns: undefined };
    else {
      const own = automated(n.id, a, cycle);
      if (own !== undefined) (n = { ...n, values: { ...n.values, [a.key]: own }, turns: undefined }), (led = undefined);
    }
    // A source that is bypassed gives nothing, so the value is its own again. The code does the same.
    const wired = inputs(actFlow, n.id, a.key)[0],
      c = wired && !find(act, wired.from)?.off ? wired : undefined,
      level = c && !c.how ? moving(sourcesIn(act, c)[0], cycle) : undefined,
      u = level === undefined ? undefined : (c!.least ?? 0) + level * ((c!.depth ?? 1) - (c!.least ?? 0));
    if (c?.how) {
      // A sound moves it from where its knob stands, up or down.
      const at = placeIn(act.sections, song).index,
        rest = led ?? (turnable(a) ? turned(act, n, a, song) : n.values[a.key]);
      const to = place(a, rest) + sound(c, cycle, at, a.round) * (c.depth ?? 0);
      return placed(a, a.round ? to - Math.floor(to) : to);
    }
    if (u === undefined && led !== undefined) return led;
    if (u === undefined) return a.mod && !a.options && !c ? turned(act, n, a, song) : n.values[a.key];
    const low = a.min ?? (a.options![0] as number),
      high = a.max ?? (a.options!.at(-1) as number);
    return a.log ? low * (high / low) ** u : low + u * (high - low);
  }
  let look = "",
    struck = 0,
    steering = false;
  /** How hard something has struck a socket since the last frame. */
  function blow(id: string, port: string, cycle: number, index: number) {
    let hard = 0;
    if (cycle > 0 && cycle > struck && cycle - struck < 0.5)
      for (const c of inputs(actFlow, id, port)) {
        if (!heardIn[index]?.has(c.from)) continue;
        for (const e of hits(c, cycle, port !== "hit"))
          if (e.s > struck && e.s <= cycle) hard = Math.max(hard, 0.5 + 0.5 * Math.min(1, Number(e.v?.velocity ?? 1)));
      }
    return hard;
  }
  // --- forms that grow ---------------------------------------------------------
  /** Notes wait here until the form has grown from them, once. */
  const sown = new Map<string, { notes: Sown["notes"]; epoch: string }>();
  function sow(n: Node, stopped: boolean, cycle: number, index: number, place: string, cps: number): Sown {
    let s = sown.get(n.id);
    if (!s) sown.set(n.id, (s = { notes: [], epoch: "" }));
    const wires = inputs(actFlow, n.id, "hit"),
      form = { notes: s.notes, epoch: s.epoch, seed: seedOf(n.id), alone: !wires.length && !stopped };
    // When the music stops, what has grown stays as it is.
    if (stopped) return form;
    const bars = parseInt(n.values.again);
    form.epoch = s.epoch = [plays, here_, n.values.again === "every section" ? place : bars ? Math.floor(cycle / bars + 1e-6) : ""].join("/");
    const now = performance.now() / 1000;
    for (const k of strokes.get(n.id)?.splice(0) ?? []) s.notes.push({ at: k.at / 1000, pitch: -1, force: k.force });
    if (cycle <= 0 || cycle <= struck || cycle - struck > 1) return form;
    const seen = new Set<string>();
    for (const c of wires) {
      if (!heardIn[index]?.has(c.from)) continue;
      for (const e of hits(c, cycle)) {
        if (e.s <= struck || e.s > cycle) continue;
        const has = e.v?.note !== undefined || e.v?.n !== undefined || typeof e.v === "number",
          pitch = has ? height(e) : -1,
          key = Math.round(e.s * 4096) + "/" + (has ? pitch : e.v?.s);
        // The same note from two voices is one note.
        if (seen.has(key)) continue;
        seen.add(key);
        s.notes.push({ at: now - (cycle - e.s) / cps, pitch: has && Number.isFinite(pitch) ? reachOf(n.id, pitch) : -1, force: Math.min(1, Number(e.v?.velocity ?? 1)) });
      }
    }
    // Nobody has looked for a long time. The latest are enough.
    if (s.notes.length > 800) s.notes.splice(0, s.notes.length - 800);
    return form;
  }
  /** A number that belongs to a module, so that two of them never grow alike. */
  const seedOf = (id: string) => [...id].reduce((k, c) => (Math.imul(k, 31) + c.charCodeAt(0)) | 0, 7) & 0xffff;
  // --- worlds ----------------------------------------------------------------
  /** Every strike waits here until the world has used it, once. */
  const strokes = new Map<string, Stroke[]>();
  /** What Director says about a world at this moment, or at the one being looked at in World. */
  function direct_(n: Node, stopped: boolean, song: number) {
    const inside = lab === n.id ? yours.stage : undefined,
      at = placeIn(act.sections, song),
      where = { index: at.index, at: at.at - at.start };
    if (inside) inside.where = stopped ? undefined : where;
    // Somebody who builds a world while nothing plays, and has not opened Director, sees it as it stands.
    if (stopped && inside && !inside.directs) return;
    const moment = (clock.status === "Playing" ? undefined : inside?.peek) ?? where;
    return directed(n.values.world, moment.index, moment.at);
  }
  /** The strikes of Director since the last time, also those at the very end of the section before. */
  function cue(id: string, w: World, cycle: number, song: number, cps: number) {
    const passed = cycle - struck;
    if (cycle <= 0 || passed <= 0 || passed > 1) return;
    const now = performance.now(),
      at = placeIn(act.sections, song),
      here = at.at - at.start,
      send = (index: number, after: number, to: number, late: number) => {
        for (const k of strikes(w, index, after, to)) knock(id, "hit_" + k.thing, k.force, now - ((to - k.at + late) / cps) * 1000);
      };
    if (passed > here) {
      // The section has just begun. The one before is wherever the music really was.
      const was = placeIn(act.sections, where(Math.max(0, struck))?.at ?? 0),
        long = act.sections[was.index].length;
      if (struck > 0) send(was.index, was.at - was.start, Math.min(long - 1e-6, was.at - was.start + passed), here);
      send(at.index, -1e-6, here, 0);
    } else send(at.index, here - passed, here, 0);
  }
  function gather(id: string, port: string, cycle: number, index: number, cps: number) {
    if (cycle <= 0 || cycle <= struck || cycle - struck > 1) return;
    const list = new Map<number, number>();
    for (const c of inputs(actFlow, id, port)) {
      if (!heardIn[index]?.has(c.from)) continue;
      // Notes that begin together are one strike, as hard as the hardest.
      for (const e of hits(c, cycle)) if (e.s > struck && e.s <= cycle) list.set(Math.round(e.s * 4096), Math.max(list.get(Math.round(e.s * 4096)) ?? 0, 0.5 + 0.5 * Math.min(1, Number(e.v?.velocity ?? 1))));
    }
    const now = performance.now();
    for (const [at, force] of [...list].sort((a, b) => a[0] - b[0])) knock(id, port, force, now - ((cycle - at / 4096) / cps) * 1000);
  }
  function knock(id: string, port: string, force = 1, at = performance.now()) {
    const list = strokes.get(id) ?? [];
    if (!strokes.has(id)) strokes.set(id, list);
    // What nobody has looked at for a while is let go.
    while (list.length && at - list[0].at > 500) list.shift();
    list.push({ port, force, at });
  }
  /** What lands in a world is heard in the key of the patch, and in time with it. */
  const struckBars = chimes(ctx, () => output.output.destinationGain);
  function land(world: string, l: Landing) {
    const cps = repl.scheduler.cps || 0.5;
    if (l.who) pass(world, l.who, l.force, cps);
    if (link.led) return;
    const root = roots.indexOf(act.key.root),
      scale = modes[act.key.mode];
    let after = 0;
    const heard = struckBars.land(l, root, scale, () => {
      if (clock.status !== "Playing") return;
      const at = cycleNow() * 16,
        late = (at - Math.floor(at)) / 16 / cps;
      // Just after a sixteenth is still in time. Otherwise it waits for the next one.
      after = late < 0.012 ? 0 : (Math.ceil(at) - at) / 16 / cps;
      return ctx.currentTime + after;
    });
    if (heard) link.fell?.({ chime: { sounds: l.sounds, index: l.index, size: l.size, force: l.force, loud: l.loud, tone: toneOf(l, root, scale) } }, after);
  }
  /** What a recording says landed, once more. */
  if (!sub) link.ring = (fall) => {
    if (detached) return false;
    if ("chime" in fall) return struckBars.land({ ...fall.chime, beat: false }, roots.indexOf(act.key.root), modes[act.key.mode], () => undefined);
    const n = find(act, fall.node);
    if (n?.type !== "landings" || n.off) return false;
    const now = cycleNow();
    ring(n, [0, fall.step, fall.force, fall.pan], now, now, repl.scheduler.cps || 0.5);
    return true;
  };
  if (!sub) link.turn = (id, key, u) => {
    const n = find(act, id),
      a = n && moduleOf(n).params.find((b) => b.key === key);
    if (!a || a.options || detached) return false;
    values(id, { [key]: placed(a, u) });
    return true;
  };
  // --- a world that plays --------------------------------------------------------
  /** A take that is being recorded: it waits for the next bar, and then listens for some bars. */
  type Taking = { id: string; from: number; bars: number; list: Struck[]; was: Values };
  let taking = $state.raw<Taking>();
  const rested = new Map<string, number>();
  /** So many landings a second, however much falls. The rest are left out, and not saved up. */
  const MOST_PLAYED = 48;
  let spent = 0,
    spentAt = 0,
    heardLandings = $state(0);
  const wired = (id: string, type: string) => act.nodes.filter((n) => n.type === type && !n.off && inputs(actFlow, n.id, "world").some((c) => c.from === id));
  /** Something landed. Every Landings that listens to it passes it on, once. */
  function pass(world: string, l: NonNullable<Landing["who"]>, force: number, cps: number) {
    if (clock.status !== "Playing" || detached) return;
    const w = find(act, world)?.values.world as World,
      now = cycleNow(),
      cycle = now - l.ago * cps;
    for (const n of wired(world, "landings")) {
      const e = w && playedBy(n.values, w, l, force);
      if (!e || (cycle - (rested.get(n.id) ?? -9)) / cps < n.values.rest) continue;
      rested.set(n.id, cycle);
      const t = taking?.id === n.id ? taking : undefined;
      if (t && cycle >= t.from && cycle < t.from + t.bars && t.list.length < MOST_STRUCK) t.list.push([+(cycle - t.from).toFixed(5), e[1], e[2], e[3]]);
      if (n.values.from === "take" || link.led) continue;
      const wall = performance.now();
      spent = Math.max(0, spent - ((wall - spentAt) / 1000) * MOST_PLAYED);
      spentAt = wall;
      if (spent >= MOST_PLAYED / 2) continue;
      spent++;
      ring(n, e, Math.max(now, gridded(cycle, n.values.grid, 0.012 * cps)), now, cps);
    }
  }
  function ring(n: Node, e: Struck, cycle: number, now: number, cps: number) {
    const long = longOf(n.values.grid),
      at = ctx.currentTime + Math.max(0.004, (cycle - now) / cps),
      song = where(cycle)?.at ?? position(cycle, move);
    const shown: Ev = { s: cycle, e: cycle + long, v: n.values.gives === "hits" ? { velocity: e[2] } : { n: e[1], velocity: e[2] } };
    live.add(n.id, shown);
    // Pictures and other worlds that listen further on see it too.
    for (let next = [n.id], seen = new Set(next); next.length; ) {
      next = actFlow.cables.filter((c) => next.includes(c.from) && c.port !== "world" && !seen.has(c.to) && c.to !== MIXER && moduleOf(find(act, c.to)!).out !== "image").map((c) => c.to);
      for (const id of new Set(next)) if (!seen.has(id)) (seen.add(id), live.add(id, shown));
      if (seen.size > 80) break;
    }
    const many = stage_.ring(n.id, e, song, long, (l, h, after) => {
      const t = tracks.find((k) => k.name === l.label);
      if (!t) return;
      h.ensureObjectValue();
      const v = { ...h.value, ...effects(p, t.id), orbit: t.orbit, ...(h.value.duckorbit == null ? {} : { duckorbit: [t.orbit] }) },
        hap = h.withValue(() => v),
        when = Math.max(ctx.currentTime + 0.002, at + after / cps);
      for (const tell of scheduled) tell(hap, when, cps, "world");
      Promise.resolve((webaudioOutput as any)(hap, when, cps)).catch(() => {});
    });
    if (many) link.fell?.({ node: n.id, step: e[1], force: e[2], pan: e[3] }, at - ctx.currentTime);
    if (many) heardLandings++;
  }
  /** A Landings for one thing in a world, beside the module of that world. */
  function sendOut(world: string, thing: string) {
    const at = find(graph, world)!,
      s = size(graph, at),
      name = (at.values.world as World).things.find((t) => t.id === thing)?.name,
      n = { ...fresh("landings", { x: at.x + s.w + 48, y: at.y + s.h + 40 }), ...(name ? { name } : {}) };
    n.values.source = thing;
    const taken = (y: number) => graph.nodes.some((o) => o.x < n.x + 304 && o.x + size(graph, o).w > n.x && o.y < y + 250 && o.y + size(graph, o).h > y);
    for (let i = 0; i < 40 && taken(n.y); i++) n.y += 56;
    edit(connected({ ...graph, nodes: [...graph.nodes, n] }, { from: world, to: n.id, port: "world" }));
  }
  function record(n: Node) {
    if (taking?.id === n.id) return stopTaking(false);
    if (clock.status !== "Playing") return tell("Press Play first. The take begins with the next bar.");
    if (!inputs(actFlow, n.id, "world").length) return tell("Patch a World into it first.");
    const was = n.values;
    if (was.from === "take") values(n.id, { from: "live" });
    taking = { id: n.id, from: Math.floor(cycleNow()) + 1, bars: was.bars, list: [], was };
  }
  /** The take is over. It becomes the pattern, or everything is as it was. */
  function stopTaking(keep: boolean) {
    const t = taking;
    taking = undefined;
    const n = t && find(act, t.id);
    if (!t || !n) return;
    if (!keep || !t.list.length) {
      if (t.was.from === "take") values(t.id, { from: "take" });
      if (keep) tell("Nothing landed in those bars, so there is no take.");
      return;
    }
    // One step to undo, whatever happened on the way there.
    show({ ...graph, nodes: graph.nodes.map((k) => (k.id === t.id ? { ...k, values: { ...k.values, from: t.was.from } } : k)) });
    begin();
    values(t.id, { take: t.list, bars: t.bars, from: "take" });
    end();
    tell(`${t.list.length} landings kept. The world is still there: press Live to go back to it.`);
  }
  $effect(() => {
    if (!taking) return;
    if (clock.status === "Stopped" || !find(act, taking.id)) untrack(() => stopTaking(false));
    else if (clock.cycle >= taking.from + taking.bars + 0.02) untrack(() => stopTaking(true));
  });
  // --- a world that several play ----------------------------------------------------------------
  let staged = $state(false);
  let castOn: readonly unknown[] = [];
  $effect(() => {
    if (sub || headless) return;
    const key = castKey(graph).flat();
    if (key.length === castOn.length && key.every((k, i) => k === castOn[i])) return;
    castOn = key;
    untrack(() => people.cast(castOf(graph)));
  });
  const songNow = () => ({ cycle: cycleNow(), on: clock.status !== "Stopped" });
  if (!sub) people.time({ next: () => Math.max(0, repl.scheduler.lastEnd ?? 0), cps: () => repl.scheduler.cps || 0.5, on: () => clock.status === "Playing" });
  // A finger that leads straight into an instrument is heard at once, and not when the song comes round to it.
  if (!sub) people.quick((from, e) => {
    if (!grip || e.step === undefined) return false;
    const on = graph.cables.filter((c) => c.from === from && !c.off && c.rows?.includes(e.exit)), to = on.map((c) => find(graph, c.to)!);
    if (!on.length || on.some((c, i) => c.port !== "in" || to[i].off || !["synth", "tone", "sampler"].includes(to[i].type))) return false;
    for (const n of to) {
      const key = `role/${from}/${Math.random().toString(36).slice(2, 8)}`;
      void grip.press(key, n.id, pitch(graph, n, e.step), e.force), setTimeout(() => grip?.lift(key), ((e.long ?? 0.125) / (repl.scheduler.cps || 0.5)) * 1000);
    }
    return true;
  });
  // Whoever leads may bend the tempo while it plays. The song keeps the one it was written in.
  if (!sub && !headless) { const t = setInterval(() => { if (clock.status === "Playing") keepPace(p.bpm, repl.scheduler, (v) => repl.setCps(v)); }, 60); onDestroy(() => clearInterval(t)); }
  const replies = answering((node, row) => live.around(row ? node + "." + row : node, cycleNow()));
  $effect(() => {
    if (sub || !graph.nodes.some((n) => n.type === "role")) return;
    showing((id) => { const a = people.roles.get(id)?.role.shows; return a ? (people.meetings.has(a.node) || people.roles.has(a.node) ? people.value(a.node, a.row ?? "") : (live.value(a.row ? a.node + "." + a.row : a.node, cycleNow()) ?? 0)) : 0; });
    const t = setInterval(() => clock.status === "Playing" && replies(cycleNow()), 45);
    return () => clearInterval(t);
  });
  /** Where each way out of a player leads, in words. */
  const leadsTo = (n: Node) => { const to: Record<string, string[]> = {}; for (const c of graph.cables) if (c.from === n.id) for (const r of c.rows ?? []) { const k = find(graph, c.to)!; (to[r] ??= []).push(`${title(k)}, ${nameOf(k, c.port)}`); } return to; };
  /** What in the patch can answer a player. */
  const answers = $derived(graph.nodes.flatMap((k) => k.type === "role" ? [] : branched(k.type) ? exitsOf(k).map((o) => ({ node: k.id, row: o.id, name: `${title(k)}: ${o.name}`, value: exitKind(k, o.id) === "mod" })) : ["notes", "rhythm"].includes(String(kindAt(graph, k.id, "out"))) ? [{ node: k.id, name: title(k), value: false }] : []));
  /** A hand's movement becomes a drawn wave, as long as it was. */
  function keepMoves(role: string, name: string, _from: number, bars: number, points: number[]) {
    const n = find(graph, role);
    if (!n) return;
    const k = { ...fresh("lfo", { x: n.x, y: n.y + size(graph, n).h + 40 }), name: name.slice(0, 40) };
    k.values = { ...k.values, shape: "draw", bars, phase: 0, low: 0, high: 1, points: points.map((v) => Math.round(v * 1000) / 1000) };
    const taken = (y: number) => graph.nodes.some((q) => q.x < k.x + 300 && q.x + size(graph, q).w > k.x && q.y < y + 130 && q.y + size(graph, q).h > y);
    for (let i = 0; i < 40 && taken(k.y); i++) k.y += 56;
    edit({ ...graph, nodes: [...graph.nodes, k] });
  }
  /** What people made lies in the machine from now on, and is saved with the song. It does not say who made it. */
  function keepWorld(id: string) {
    const n = find(graph, id), made = people.kept(id);
    if (!n || !made.length) return 0;
    const m = n.values.machine, parts = made.slice(0, Math.max(0, MOST.parts - m.parts.length)).map((k) => ({ ...k, off: undefined }));
    edit(reshaped(graph, id, { ...m, parts: [...m.parts, ...parts] }));
    people.revert();
    return parts.length;
  }
  /** Where the one who leads has put the controls becomes where they begin. */
  function keepConduct() {
    let next = graph, n = 0;
    for (const k of graph.nodes) if (k.type === "conduct" && !k.off) {
      const moved = [...people.led.values()].filter((l) => l.node === k.id && l.moved);
      if (!moved.length) continue;
      n += moved.length;
      next = reshaped(next, k.id, { ...k.values.conduct, steers: k.values.conduct.steers.map((s: Steer) => { const l = moved.find((m) => m.steer.id === s.id); return l ? { ...s, home: Math.round(l.to * 1000) / 1000 } : s; }) });
    }
    if (n) edit(next);
    return n;
  }
  if (!sub) link.stage = (on = true) => { staged = on; };
  if (!sub) onDestroy(() => (link.stage = undefined));
  /** Machines of Motion Lab that stand still while the song goes on. It is asked a moment later, since it can be told in the middle of a question. */
  let stills = $state.raw<Record<string, boolean>>({});
  $effect(() => whenMotion((id) => queueMicrotask(() => { const is = !!motionHeard(id)?.paused; if (is !== !!stills[id]) stills = { ...stills, [id]: is }; })));
  /** Where a Motion stands, 0 to 1, and when that was last told to the patterns that are drawn. */
  const followed = new Map<string, number>(),
    toldAt = new Map<string, number>();
  const seenIn = new Map<string, Map<string, Pose>>();
  let followedAt = 0;
  let moved_ = new Set<string>();
  function followMotions() {
    const now = performance.now(),
      dt = Math.min(0.1, (now - followedAt) / 1000);
    followedAt = now;
    const list = act.nodes.filter((n) => n.type === "motion");
    for (const id of followed.keys()) if (!list.some((n) => n.id === id)) followed.delete(id);
    const names = new Set<string>();
    if (!detached)
      for (const n of list) {
        const { v } = { v: n.values },
          world = inputs(actFlow, n.id, "world")[0]?.from,
          seen = seenIn.get(world ?? ""),
          a = seen?.get(v.source),
          b = seen?.get(v.to);
        if (!a || n.off) continue;
        const raw = v.what === "height" ? a.at[1] : v.what === "across" ? a.at[0] : v.what === "depth" ? a.at[2] : v.what === "speed" ? a.speed : v.what === "turning" ? a.turn : Math.hypot(...a.at.map((x, i) => x - (b?.at[i] ?? 0)));
        let to = Math.max(0, Math.min(1, (raw - v.low) / (v.high - v.low || 1e-3)));
        if (v.flip) to = 1 - to;
        const old = followed.get(n.id) ?? to,
          next = old + (to - old) * (1 - Math.exp(-dt / (0.004 + 0.9 * v.calm ** 2)));
        followed.set(n.id, next);
        const name = heard_.macros[n.id];
        if (name) (names.add(name), carried.set(name, next));
        // Patterns that are only drawn need not know of every small step.
        if (now - (toldAt.get(n.id) ?? 0) > 120) (toldAt.set(n.id, now), live.knob(n.id, +next.toFixed(2)));
      }
    // Those of the other patches in a song are not ours to take away.
    for (const name of moved_) if (!names.has(name)) carried.delete(name);
    moved_ = names;
  }
  /** What the modules after a world need to know of it. */
  const watched = (id: string) => [...new Set([...wired(id, "motion").flatMap((n) => [n.values.source, n.values.to]).filter(Boolean), ...link.things.filter((t) => t.world === id).map((t) => t.thing)])] as string[];
  if (!sub) link.actual = (id, key) => {
    const n = find(act, id),
      a = n && moduleOf(n).params.find((b) => b.key === key);
    if (!n || detached) return;
    if (n.type === "macro") return dials.find((d) => d.label === heard_.macros[id]) ? p.controls.values[dials.find((d) => d.label === heard_.macros[id])!.key] : n.values.value;
    if (!a || a.options) return;
    const stopped = clock.status === "Stopped",
      cycle = stopped ? 0 : cycleNow(),
      song = stopped ? 0 : (where(cycle)?.at ?? 0);
    const v = Number(current(n, a, cycle, song, n.type === "vWorld" ? direct_(n, stopped, song)?.knobs[key] : undefined));
    return Number.isFinite(v) ? place(a, v) : undefined;
  };
  const soundsAt = (id: string, cycle: number) => {
    const w = clock.status === "Stopped" ? undefined : where(cycle);
    return !!w && !!heardIn[placeIn(act.sections, w.at).index]?.has(id);
  };
  if (!sub) link.events = (id, cycle) => (soundsAt(id, cycle) ? live.around(id, cycle) : []);
  if (!sub) link.bands = (id) => tracksHeard.ask(track(id));
  if (!sub) link.pose = (world, thing) => {
    const n = find(act, world);
    // A thing that has been taken out of its world is nowhere, whatever was seen of it before.
    if (!n || n.off || n.type !== "vWorld" || (thing !== EYE && !(n.values.world as World).things.some((t) => t.id === thing.split("/")[0] && !t.off))) return;
    return seenIn.get(world)?.get(thing);
  };

  let plays = 0,
    was = "Stopped",
    stirred = performance.now(),
    seenGraph: Patch | undefined,
    frozen = $state(false);
  const restarts = new Map<string, number>();
  let resting_ = false,
    woven: { threads: Thread[]; out: string; playing: boolean } = { threads: [], out: "", playing: false };
  /** A world goes on for a while when the music has stopped, so that everything can come to rest. */
  const lively = () => clock.status === "Playing" || (clock.status === "Stopped" && performance.now() - stirred < 14000);
  function keepTime() {
    const now = performance.now();
    if (was !== clock.status) {
      if (was === "Stopped" && clock.status === "Playing") plays++;
      stirred = now;
      was = clock.status;
    }
    if (seenGraph !== act) (stirred = now), (seenGraph = act);
    resting_ = lively() && clock.status === "Stopped" && act.nodes.some((n) => n.type === "vWorld" && !n.off);
  }
  const threads = new Map<string, Thread>();
  const BEHIND = "picture over background";
  /** Low is to the left and high to the right, within what is really played. */
  const reach = new Map<string, [number, number]>();
  function reachOf(id: string, pitch: number) {
    let r = reach.get(id);
    if (!r) reach.set(id, (r = [pitch - 7, pitch + 7]));
    r[0] = Math.min(r[0], pitch - 1);
    r[1] = Math.max(r[1], pitch + 1);
    return (pitch - r[0]) / (r[1] - r[0]);
  }
  /** Which of its pictures a Cut shows, and which one it is leaving. */
  const cuts = new Map<string, { was: number; now: number; since: number; count: number }>();
  const sockets = ["in", "b", "c", "d"];
  function cut(n: Node, t: Thread, song: number, index: number, hit: boolean) {
    const wired = sockets.flatMap((port, i) => (t.from[port] ? [i] : []));
    if (!wired.length) return;
    let s = cuts.get(n.id);
    if (!s) cuts.set(n.id, (s = { was: wired[0], now: wired[0], since: -1e9, count: 0 }));
    if (hit) s.count++;
    const { when, bars } = n.values;
    const turn =
      when === "by hand"
        ? wired.indexOf(Math.round(t.values.which) - 1)
        : when === "with the sections"
          ? index
          : when === "on every strike" && t.strike !== undefined
            ? s.count
            : Math.floor(song / bars + 1e-6);
    const next = turn < 0 ? s.now : (wired[turn % wired.length] ?? wired[0]);
    const now = performance.now();
    if (next !== s.now) Object.assign(s, { was: wired.includes(s.now) ? s.now : next, now: next, since: now });
    const mixed = n.values.fade ? Math.min(1, (now - s.since) / 1000 / n.values.fade) : 1;
    Object.assign(t.values, { was: s.was, now: s.now, mixed });
    // What is not seen need not be painted either.
    t.from = Object.fromEntries(Object.entries(t.from).filter(([port]) => [s.now, mixed < 1 ? s.was : s.now].includes(sockets.indexOf(port))));
  }
  /** Colours of its own, worked out once for as long as they stay the same. */
  const mixed = new Map<string, number[][]>();
  function inksOf(text: string) {
    let list = mixed.get(text);
    if (!list) {
      if (mixed.size > 200) mixed.clear();
      mixed.set(text, (list = hexes(text).map(linear)));
    }
    return list.length ? list : undefined;
  }
  /** The section each world was last in, which it stays in when the music stops. */
  const places = new Map<string, string>();
  /** Which time in the song this patch played last, so that every time has a world of its own. */
  let here_ = "";
  /** Everything the picture modules need to know at this moment. */
  function weave(stopped: boolean, cycle: number, song: number, index: number, w?: Where) {
    /** What is there only partly, or is cut away. */
    const dims = new Map<string, number>();
    if (w) here_ = outer ? (w.flow?.clip?.id ?? "") : "";
    const list = p.patch && !detached ? act.nodes.filter((n) => painters[n.type]) : [];
    for (const id of threads.keys()) if (!list.some((n) => n.id === id)) threads.delete(id), reach.delete(id), cuts.delete(id), strokes.delete(id), restarts.delete(id), places.delete(id), sown.delete(id);
    const cps = repl.scheduler.cps || 0.5;
    const inner: Thread[] = [];
    for (const id of light.keys()) if (!list.some((n) => n.id === id)) light.delete(id);
    const spun = list.map((n) => {
      const m = moduleOf(n),
        old = threads.get(n.id);
      const t: Thread = { id: n.id, type: n.type, off: n.off, from: {}, values: {} };
      const k = stopped || n.off ? 1 : strengthOf(n.id, w);
      if (k <= 0) t.off = true;
      else if (k < 0.999) dims.set(n.id, k);
      const idle = n.off || k <= 0;
      for (const c of inputs(actFlow, n.id)) if (m.inputs.some((i) => i.port === c.port && i.kinds.includes("image"))) t.from[c.port] = c.from;
      const cues = n.type === "vWorld" ? direct_(n, stopped, song) : undefined;
      for (const a of m.params) t.values[a.key] = a.options ? a.options.indexOf(n.values[a.key]) : Number(current(n, a, cycle, song, cues?.knobs[a.key]));
      if (GROWS.includes(n.type)) t.form = sow(n, stopped || idle, cycle, index, index + ":" + Math.floor(song / act.sections.reduce((k, s) => k + s.length, 0) + 1e-6), cps);
      if (strokes.has(n.id) && n.type !== "vWorld") for (const k of strokes.get(n.id)!.splice(0)) t.strike = Math.max(t.strike ?? 0, k.force);
      if (inputs(actFlow, n.id, "hit").length) t.strike = stopped ? 0 : Math.max(old?.strike ?? 0, blow(n.id, "hit", cycle, index));
      if (n.values.ink) t.inks = inksOf(n.values.ink);
      const only = inputs(actFlow, n.id, "sound")[0];
      if (only) t.sound = track(only.from);
      if (n.type === "vNotes") {
        const stay = t.values.stay * 1.8 + 0.2;
        t.notes = (stopped ? [] : inputs(actFlow, n.id, "notes").filter((c) => heardIn[index]?.has(c.from)).flatMap((c) => hits(c, cycle, true)))
          .filter((e) => e.s <= cycle && (cycle - e.s) / cps < stay)
          .sort((a, b) => b.s - a.s)
          .slice(0, 24)
          .flatMap((e) => {
            const pitch = height(e);
            return [reachOf(n.id, pitch), (cycle - e.s) / cps, Math.min(1, Number(e.v?.velocity ?? 1)), Math.abs(Math.sin(e.s * 91.7 + pitch * 7.3) * 43758.5) % 1];
          });
      }
      if (n.type === "vLetters") t.text = n.values.text;
      if (n.type === "vPhoto") t.photo = photo(n.values.image) ?? film(n.values.image);
      if (n.type === "vCamera") t.photo = lensView();
      if (n.type === "vScene") t.scene = n.values.scene;
      if (n.type === "vShader") {
        const now = n.values.lab as Lab;
        if (now.mode === "code" || !written(now).wrong) light.set(n.id, now);
        const l = light.get(n.id) ?? now,
          w = written(l);
        t.shader = { texts: textsOf(l), back: backOf(l), knobs: l.mode === "graph" ? w.knobs : [], params: t.values, loops: loopsOf(l), held: (byHand(l) && !!l.guest) || !!(l.mode === "graph" && w.wrong) };
        t.values = {};
        // An image inside a shader is painted by the same module that shows images in Patch.
        w.images.forEach((id, i) => {
          const from = l.nodes.find((k) => k.id === id)!,
            type = from.type === "camera" ? "vCamera" : "vPhoto",
            m = modules[type],
            name = n.id + "/" + id;
          inner.push({ id: name, type, from: {}, strike: 0, values: Object.fromEntries(m.params.map((a) => [a.key, a.options ? a.options.indexOf(m.defaults[a.key]) : m.defaults[a.key]])), photo: type === "vCamera" ? lensView() : (photo(from.values.image) ?? film(from.values.image)) });
          t.from["x" + (i + 1)] = name;
        });
      }
      if (n.type === "vWorld") {
        const w_ = n.values.world as World,
          total = act.sections.reduce((k, s) => k + s.length, 0),
          place = stopped ? "" : (outer && here_ ? here_ + ":" : "") + index + ":" + Math.floor(song / total + 1e-6),
          inside = lab === n.id;
        if (!strokes.has(n.id)) strokes.set(n.id, []);
        if (!stopped && !idle) for (const h of triggers(w_)) gather(n.id, h.port, cycle, index, cps);
        if (!stopped && !idle && w_.director) cue(n.id, w_, cycle, song, cps);
        t.world = {
          world: w_, cues, params: t.values, strokes: strokes.get(n.id)!,
          epoch: [plays, restarts.get(n.id) ?? 0, w_.seed, w_.again === "with every section" ? place || places.get(n.id) : "", ...(outer ? [here_] : [])].join("/"),
          place: place || places.get(n.id) || "",
          going: inside ? !frozen && clock.status !== "Paused" : lively(),
          models: model,
          land: (l) => land(n.id, l),
          plays: !idle && (!outer || !!here_) && (wired(n.id, "landings").length > 0 || wired(n.id, "motion").length > 0 || link.things.some((k) => k.world === n.id)),
        };
        const ids = watched(n.id);
        if (ids.length) {
          if (!seenIn.has(n.id)) seenIn.set(n.id, new Map());
          t.world.watch = { ids, seen: seenIn.get(n.id)! };
        }
        if (place) places.set(n.id, place);
        t.values = {};
      }
      if (n.type === "vCut" && !n.off) cut(n, t, song, index, !stopped && blow(n.id, "hit", cycle, index) > 0);
      threads.set(n.id, t);
      return t;
    });
    spun.push(...inner);
    let out = painted(actFlow) ?? "";
    // With a background as well, one more pass lays the picture over it.
    const shown = p.patch && !detached && out ? pictured(act) : undefined,
      front = shown && inputs(actFlow, shown.id, "image")[0]?.from,
      behind = shown && inputs(actFlow, shown.id, "back")[0]?.from;
    if (front && behind) {
      const id = BEHIND + (layer ? " " + layer : "");
      spun.push({ id, type: "vBlend", from: { in: behind, b: front }, values: { way: 0, amount: 1 } });
      out = id;
    }
    // A picture that is on its way in or out lies over what it was made from, or over nothing.
    for (const [id, k] of dims) {
      const dim = id + " dim",
        base = spun.find((t) => t.id === id)!.from.in;
      for (const t of spun) for (const port in t.from) if (t.from[port] === id) t.from = { ...t.from, [port]: dim };
      if (out === id) out = dim;
      spun.push({ id: dim, type: "vBlend", from: { ...(base ? { in: base } : {}), b: id }, values: { way: 0, amount: k } });
    }
    woven = { threads: spun, out, playing: clock.status === "Playing" && list.some((n) => threads.get(n.id)?.world?.plays) };
    if (!layer) rollClips(clock.status === "Playing", new Set(list.flatMap((n) => (n.type === "vPhoto" ? [n.values.image] : n.type === "vShader" ? n.values.lab.nodes.filter((k: any) => k.type === "image").map((k: any) => k.values.image) : []))));
  }
  function steer() {
    const n = p.patch && !detached ? pictured(act) : undefined;
    const halted = clock.status === "Stopped",
      now = halted ? 0 : cycleNow(),
      w = halted ? undefined : where(now),
      // Where this patch does not play, it is as if the music stood still.
      stopped = !w,
      cycle = stopped ? 0 : now,
      song = w?.at ?? 0,
      { index } = placeIn(act.sections, song),
      cps = repl.scheduler.cps || 0.5;
    keepTime();
    followMotions();
    if (!layer && (visible || link.faces.length)) followHand();
    if (!halted) fireCues(now, cps);
    if (threads.size || act.nodes.some((k) => painters[k.type])) weave(stopped, cycle, song, index, w);
    else woven = { threads: [], out: "", playing: false };
    const mine: Layer = { ...woven, k: outer ? (w?.flow?.clip ? seenAt(outerClip(w)!, w.song - outerClip(w)!.start) : halted && !layer ? 1 : 0) : 1, order: outer ? outer.lanes.findIndex((l) => l.of === act.song!.open) : 0, lively: resting_, look: "", strike: 0 };
    if (n && !n.off) {
      mine.screen = Object.fromEntries(modules.screen.params.map((a) => [a.key, current(n, a, cycle, song)]));
      mine.ink = n.values.ink;
      mine.paper = n.values.paper;
      mine.led = inputs(actFlow, n.id, "flash").length > 0;
      if (!stopped) mine.strike = blow(n.id, "flash", cycle, index);
      mine.look = (act.sections.length > 1 && n.looks?.[index]) || (painted(actFlow) ? OWN : n.values.scene);
    }
    struck = halted ? -1e-3 : now;
    if (layer) return void layers.set(layer, mine);
    lead([mine, ...layers.values()]);
    comingUp(now, halted);
  }
  /** The other patches of the song that play now or soon. Only they are awake, the rest take nothing. */
  let soon = $state.raw<string[]>([]);
  const AHEAD = 4;
  function comingUp(now: number, halted: boolean) {
    const ids = !outer ? [] : [...new Set((halted ? [] : [...read(Math.max(0, now - 1), now + AHEAD, move)]).flatMap((f) => round([f], outer)).flatMap((f) => outer.lanes.filter((l) => l.of !== act.song!.open && patchOf(act, l.of)?.nodes.some((n) => n.type === "screen") && (l.mode === "always" || (l.mode === "clips" && l.clips.some((c) => c.start < readAt(f, f.to) && c.start + c.length > f.at)))).map((l) => l.of)))];
    if (ids.join() !== soon.join()) soon = ids;
  }
  const outerClip = (w: Where): Clip | undefined => outer && laneOf(outer, act.song!.open).clips.find((c) => w.song >= c.start - 1e-6 && w.song < c.start + c.length);
  /** The pictures of everything that plays now, laid together. What is strongest gives the colours. */
  function lead(all: Layer[]) {
    const seen = all.filter((l) => l.screen).sort((a, b) => a.order - b.order),
      strong = seen.reduce<Layer | undefined>((a, l) => (l.k > (a?.k ?? 0) ? l : a), undefined);
    yours.threads = all.flatMap((l) => l.threads);
    yours.playing = all.some((l) => l.playing);
    yours.lively = all.some((l) => l.lively);
    if (seen.length < 2 && (!strong || strong.k > 0.999)) yours.out = (strong ?? all[0]).out;
    else {
      let out = "",
        sum = 0;
      for (const l of seen) {
        if (l.k <= 0 || !l.out) continue;
        if (!out) (out = l.out), (sum = l.k);
        else {
          const id = "song " + l.out;
          sum += l.k;
          yours.threads.push({ id, type: "vBlend", from: { in: out, b: l.out }, values: { way: 0, amount: l.k / sum } });
          out = id;
        }
      }
      if (out && sum < 0.999) (yours.threads.push({ id: "song dim", type: "vBlend", from: { b: out }, values: { way: 0, amount: sum } }), (out = "song dim"));
      yours.out = out;
    }
    if (!strong) {
      if (steering) Object.assign(direct, { led: false, strike: 0, hue: 0, near: 1, speed: 1, force: 1, glow: 1, pulse: 1 });
      wear();
      steering = false;
      look = "";
      return;
    }
    steering = true;
    Object.assign(direct, strong.screen);
    wear(strong.ink, strong.paper);
    direct.led = !!strong.led;
    direct.strike = Math.max(direct.strike, strong.strike);
    const next = strong.look;
    // The studio learns of a new cable a moment later than the patch does.
    if (next !== look && (!next || picture(next) || next !== OWN)) look = next;
  }
  /** Pictures that are coming are made ready, so none is waited for. */
  function rehearse() {
    const n = steering && pictured(act);
    if (n && painted(act)) prepared(OWN);
    if (n) for (const name of new Set(n.looks)) if (pictures.includes(name) && !prepared(name)) return;
  }


  // --- the Inspector --------------------------------------------------------
  let inspecting = $state(false),
    spot_ = $state.raw<Spot>(),
    /** What was looked at before, the last one at the end. */
    trail = $state.raw<Spot[]>([]),
    held_ = $state(false);
  const alive = (k: Spot | undefined): k is Spot => !!k && (k.kind === "cable" ? graph.cables.some((c) => same(c, k.c)) : k.kind === "group" ? !!graph.areas?.some((a) => a.id === k.id) : !!find(graph, k.id));
  /** What is gone from the patch is not looked at any more. What was before it is. */
  const spotted = $derived(alive(spot_) ? spot_ : trail.findLast(alive));
  const eyed = $derived(spotted?.kind === "value" ? spotted : undefined);
  const alike = (a: Spot | undefined, b: Spot | undefined) => JSON.stringify(a?.kind === "cable" ? [a.c.from, a.c.to, a.c.port] : a) === JSON.stringify(b?.kind === "cable" ? [b.c.from, b.c.to, b.c.port] : b);
  function remember(next: Spot) {
    if (alike(spot_, next)) return;
    if (spot_) trail = [...trail.slice(-39), spot_];
    spot_ = next;
  }
  /** What the canvas shows as chosen goes along with what is looked at. */
  function choose_(k: Spot) {
    if (k.kind === "cable") (picked = []), (wire = graph.cables.find((c) => same(c, k.c)));
    else {
      wire = undefined;
      const ids = k.kind === "group" ? (graph.areas?.find((a) => a.id === k.id)?.members ?? []) : (graph.groups?.find((g) => !g.open && g.members.includes(k.id))?.members ?? [k.id]);
      picked = ids.filter((id) => id !== MIXER || ids.length === 1);
      lookInto(picked);
    }
  }
  function inspect(k: Spot, show_ = true) {
    remember(k);
    choose_(k);
    if (detail && !(k.kind !== "cable" && detail === k.id)) detail = "";
    tuning = false;
    if (show_) {
      const was = inspecting;
      inspecting = true;
      if (room.w < 1200) drawer = false;
      // The Inspector takes some of the room. What it is about has to stay in sight.
      if (!was || k.kind !== "cable") requestAnimationFrame(() => requestAnimationFrame(() => bring(k.kind === "cable" ? [k.c.to] : k.kind === "group" ? picked : [k.id])));
    }
  }
  /** The Inspector for whatever is chosen. */
  function ask_() {
    if (wire) return inspect({ kind: "cable", c: wire });
    const a = areaChosen;
    if (a) return inspect({ kind: "group", id: a.id });
    if (eyed && (picked.includes(eyed.id) || !picked.length)) return inspect(eyed);
    if (chosen.length) return inspect({ kind: "module", id: chosen[0].id });
    inspecting = true;
    if (room.w < 1200) drawer = false;
  }
  /** The library opens beside the patch, with everything that can stand here instead. */
  function swapThis(t: Target) {
    const not = swaps?.start(t);
    if (not) return tell(not);
    if (graph.nodes.some((n) => n.id === t.id)) picked = [t.id];
    openLibrary?.();
    requestAnimationFrame(() => requestAnimationFrame(() => bring([t.id])));
  }
  function shut() {
    inspecting = false;
    held_ = false;
    stage.focus({ preventScroll: true });
  }
  function stepBack() {
    const next = trail.findLast((k) => alive(k) && !alike(k, spotted));
    if (!next) return;
    trail = trail.slice(0, trail.lastIndexOf(next));
    spot_ = next;
    choose_(next);
    bring(next.kind === "cable" ? [next.c.to] : next.kind === "group" ? picked : [next.id]);
  }
  /** A tap on a value: what is it? It is not turned. */
  function lookAt(id: string, key: string, open = false) {
    if (held_ && inspecting) return choose_({ kind: "value", id, key });
    inspect({ kind: "value", id, key }, open || inspecting);
  }
  // What is chosen in the patch is what the Inspector shows, unless it was told to stay.
  $effect(() => {
    const c = wire,
      ids = picked;
    if (!inspecting) return;
    untrack(() => {
      if (held_) return;
      if (c) return remember({ kind: "cable", c });
      const a = areaChosen;
      if (a && ids.length > 1) return remember({ kind: "group", id: a.id });
      const g = graph.groups?.find((k) => !k.open && k.members.includes(ids[0]));
      const now = spotted && spotted.kind !== "cable" && spotted.kind !== "group" ? spotted.id : "";
      if (ids.length && !ids.includes(now) && (ids.length === 1 || g)) remember({ kind: "module", id: g ? (outside(graph, g).outs[0] ?? ids[0]) : ids[0] });
    });
  });
  /** The cables on the way through what is looked at. */
  const path = $derived.by(() => {
    const k: Spot | undefined = inspecting ? spotted : wire ? { kind: "cable", c: wire } : undefined;
    if (!k || k.kind === "group") return new Set<Cable>();
    if (k.kind === "cable") return new Set(traced(graph, { cable: k.c }));
    if (k.kind === "value" || (k.kind === "socket" && !k.port.startsWith("out"))) {
      const own = inputs(graph, k.id, k.kind === "value" ? k.key : k.port);
      return new Set([...own, ...traced(graph, { up: own.map((c) => c.from), ...(k.kind === "value" ? { down: [k.id] } : {}) })]);
    }
    return new Set(traced(graph, k.kind === "module" ? { up: [k.id], down: [k.id] } : { down: [k.id] }));
  });
  function timeNow() {
    const halted = clock.status === "Stopped",
      cycle = halted ? 0 : cycleNow(),
      w = halted ? undefined : where(cycle);
    return { halted, cycle, w, song: w?.at ?? 0, index: placeIn(graph.sections, w?.at ?? 0).index };
  }
  /** What the engine goes by at this moment, for one value. The same things that `current` looks at. */
  function factsOf(n: Node, key: string): Facts {
    const { halted, cycle, w, song, index } = timeNow(),
      a = moduleOf(n).params.find((k) => k.key === key);
    if (!a) return { playing: false };
    const open = made.open[n.id + "/" + key],
      dial = open && dials.find((d) => d.label === open),
      // A slider in the code stands where the value stands, until a hand has moved it.
      at = dial ? p.controls.values[dial.key] : p.controls.values[`node/${n.id}/${key}`],
      hand = at !== undefined && Number.isFinite(at) && Math.abs(at - (typeof n.values[key] === "number" ? place(a, n.values[key]) : 0)) > 0.0006 ? at : undefined,
      c = inputs(flow, n.id, key)[0],
      playing = !halted && !!w && clock.status === "Playing";
    return {
      hand, playing,
      curve: automated(n.id, a, cycle),
      held: allCurves(graph.arrange).some((k) => k.to === n.id + "/" + key && k.held),
      led: n.type === "vWorld" ? direct_(n, halted, song)?.knobs[key] : undefined,
      section: turnsOf(graph, n, key) ? { name: graph.sections[index].name, value: turned(graph, n, a, song) } : undefined,
      level: c && !c.how && !find(graph, c.from)?.off ? moving(sourcesIn(graph, c)[0], cycle) : undefined,
    };
  }
  const api: Api = {
    swap: swaps ? (id, row) => swapThis(row === undefined ? { id } : { id, row }) : undefined,
    status: () => (detached ? "Stopped" : clock.status),
    facts: factsOf,
    now: (id, key) => {
      const n = find(graph, id),
        a = n && moduleOf(n).params.find((k) => k.key === key);
      if (!n || !a || a.options || detached) return;
      const { halted, cycle, song } = timeNow(),
        v = Number(current(n, a, cycle, song, n.type === "vWorld" ? direct_(n, halted, song)?.knobs[key] : undefined));
      return Number.isFinite(v) ? place(a, v) : undefined;
    },
    level: (c) => {
      const from = find(graph, c.from);
      if (c.off || !from || from.off || detached || clock.status === "Stopped") return;
      const { cycle, index } = timeNow(),
        a = moduleOf(find(graph, c.to)!).params.find((k) => k.key === c.port);
      if (c.how) return sound(c, cycle, index, a?.round);
      return gives(graph, c) === "mod" ? moving(sourcesIn(graph, c)[0], cycle) : undefined;
    },
    loud: (c) => {
      if (c.off || c.how || clock.status === "Stopped" || !made.labels[c.from] || gives(graph, c) !== "sound") return;
      return Math.max(0, Math.min(1, 1 + (20 * Math.log10(wave(null, "", "track:" + made.labels[c.from]) || 1e-6)) / 48));
    },
    beat: (c) => {
      if (c.off || !soundsAt(c.from, cycleNow())) return;
      const cycle = cycleNow(),
        from = find(graph, c.from)!,
        kit = from.type === "drums" && (c.how || c.rows);
      if (from.off) return;
      return {
        cycle, cps: repl.scheduler.cps || 0.5,
        lanes: kit ? drumRows.map((r) => ({ name: r, through: c.how === "loud" || (c.rows?.length ? c.rows : ["kick"]).includes(r), list: live.around(c.from + "." + r, cycle) })) : sourcesIn(graph, c).map((id, i) => ({ name: c.rows ? (exitsOf(from).find((o) => o.id === c.rows![i])?.name ?? title(from)) : title(from), through: true, list: live.around(id, cycle) })),
      };
    },
    quiet: (c) => {
      const from = find(graph, c.from);
      if (c.off) return "Paused. Nothing goes through, and the settings are kept.";
      if (!from || from.off) return "The source is bypassed, so nothing comes.";
      if (clock.status !== "Playing" || gives(graph, c) === "mod" || gives(graph, c) === "image") return "";
      if (soundsAt(c.from, cycleNow())) return "";
      const name = title(from),
        end_ = outlet(flow, c.from);
      if (!end_) return `${name} is not connected to the mixer, so it does not play and sends no hits.`;
      if (channel(graph, end_).mute) return `${name} is muted in the mixer, so it sends no hits.`;
      if (channel(graph, end_).rests.includes(timeNow().index)) return `${name} rests in this section.`;
      return `${name} is silent now. Something else plays alone, or its machine is muted.`;
    },
    mend: (c) => {
      const from = find(graph, c.from);
      if (!from || c.off) return;
      if (from.off) return { name: "Turn it on again", run: () => tweak([from.id], () => ({ off: undefined })) };
      const end_ = outlet(flow, c.from);
      if (end_) return channel(graph, end_).mute ? { name: "Unmute it", run: () => edit({ ...graph, channels: { ...graph.channels, [end_]: { ...channel(graph, end_), mute: false } } }) } : undefined;
      return moduleOf(from).out === "sound" ? { name: "Connect it to the mixer", run: () => edit(connected(graph, { from: from.id, to: MIXER, port: "in" })) } : undefined;
    },
    go: (k) => inspect(k),
    back: stepBack,
    hold: () => (held_ = !held_),
    close: shut,
    begin: () => begin(),
    end: () => end(),
    cancel: undone,
    set: (id, key, v) => values(id, { [key]: v }),
    reset: (id, key) => (begin(), values(id, { [key]: copy(moduleOf(find(graph, id)!).defaults[key]) }), end()),
    node: (id, change) => show({ ...graph, nodes: graph.nodes.map((k) => (k.id === id ? { ...k, ...change } : k)) }),
    cable: (c, change) => setCable(c, change),
    area: (id, change) => reframe(id, change),
    cut: (c) => {
      wire = graph.cables.find((k) => same(k, c));
      const to = c;
      remove();
      inspect(isValue(find(graph, to.to)!, to.port) ? { kind: "value", id: to.to, key: to.port } : { kind: "module", id: to.to });
      tell("The cable is gone. Undo brings it back as it was.");
    },
    insert: (c) => { const k = graph.cables.find((o) => same(o, c)); if (k) splice(k); },
    connect: (id, port) => { bring([id]); suggest(id, port, !port.startsWith("out"), spot(id, port), true); },
    deeper: (n) => {
      if (labs.includes(n.type)) return { name: n.type === "vWorld" ? "Open World" : n.type === "pads" ? "Open Sampler" : n.type === "dub" ? "Open Dub" : "Open Lab", open: () => openLab(n.id) };
      if (additions[n.type]) return { name: "Open the editor", open: () => ((detail = n.id), (tuning = false)) };
      return;
    },
    sheet: (id) => ((picked = [id]), (detail = ""), (tuning = true)),
    rename: (n) => rename(n),
    places: (id, key) => {
      const to = `node/${id}/${key}`,
        n = find(graph, id)!;
      return [
        ...(p.surface?.controls ?? []).filter((c) => c.dests.some((d) => d.to === to)).map((c) => ({ name: c.label || c.type, of: c.midi ? "on Panel, and on MIDI" : "on Panel", open: onPanel })),
        ...(graph.groups ?? []).filter((g) => g.members.includes(id) && (g.knobs.some((k) => k.node === id && k.key === key) || (g.look && JSON.stringify(g.look).includes(`"${to}"`)))).map((g) => ({ name: g.name, of: g.look ? "Portable that turns it" : "Instrument with it as a knob", open: g.look && grip ? () => carryOut(g.id) : () => reveal(g.id) })),
        ...(n.type === "macro" ? graph.cables.filter((c) => c.from === id).map((c) => ({ name: portName(find(graph, c.to)!, c.port), of: "on " + title(find(graph, c.to)!), open: () => inspect({ kind: "value", id: c.to, key: c.port }) })) : []),
        ...inputs(graph, id, key).flatMap((c) => { const from = find(graph, c.from)!, rules = from.type === "rules" ? from : ["while", "cue"].includes(from.type) ? find(graph, inputs(graph, from.id, "in")[0]?.from ?? "") : undefined; return rules ? [{ name: title(rules), of: "Logic Lab that decides", open: () => openLab(rules.id) }] : []; }),
      ];
    },
    arrange: (id) => arrangeThis(outlets_.get(id)?.[0] ?? id),
    code: () => (drawer = true),
    tidy: (ids) => planTidy(ids),
    pick: (ids) => (picked = ids),
    grow: () => addSection(),
  };
  const addSection = () => edit({ ...graph, sections: [...graph.sections, { name: "ABCDEFGHIJKLMNOP"[graph.sections.length] ?? "Part", length: graph.sections.at(-1)!.length }] });
  /** One step in the history, or a part of the one that a hand is in the middle of. */
  function setCable(c: Cable, change: Partial<Cable>) {
    const next = { ...graph, cables: graph.cables.map((k) => { if (!same(k, c)) return k; const one = { ...k, ...change }; for (const key of Object.keys(one) as (keyof Cable)[]) if (one[key] === undefined) delete one[key]; return one; }) };
    (before ? show : edit)(next);
    if (wire && same(wire, c)) wire = graph.cables.find((k) => same(k, c));
  }

  // --- groups to see by ------------------------------------------------------
  const areaChosen = $derived(graph.areas?.find((a) => a.members.length === picked.filter((id) => id !== MIXER).length && a.members.every((id) => picked.includes(id))));
  /** What only changes how it looks. It is saved, and nothing is written anew or heard differently. */
  function drawnAs(next: Patch) {
    if (next === graph) return;
    begin();
    graph = next;
    waiting = true;
    stale = true;
    end();
  }
  function pin(ids: string[]) {
    const on = !graph.nodes.filter((n) => ids.includes(n.id) && n.id !== MIXER).every((n) => n.still);
    drawnAs({ ...graph, nodes: graph.nodes.map((n) => { if (!ids.includes(n.id) || n.id === MIXER) return n; const { still: _, ...rest } = n; return on ? { ...rest, still: true } : rest; }) });
  }
  async function frame() {
    const ids = chosen.map((n) => n.id);
    if (!ids.length) return;
    const name = (await askName("Make a group", "", { yes: "Make it" }))?.trim().slice(0, 40);
    if (!name) return;
    drawnAs(framed(graph, ids, name));
    marking = false;
    const a = graph.areas?.at(-1);
    if (a) (picked = a.members), inspecting && remember({ kind: "group", id: a.id });
  }
  function reframe(id: string, change: Record<string, any> | undefined) {
    const a = graph.areas?.find((k) => k.id === id);
    if (!a) return;
    if (!change) {
      const ids = a.members;
      drawnAs(unframed(graph, id));
      picked = ids;
      return tell("The frame is gone. The modules and their cables are as they were.");
    }
    if (peeking === id) peeking = "";
    let next: Patch = { ...graph, areas: graph.areas!.map((k) => { if (k.id !== id) return k; const one: any = { ...k, ...change }; for (const key in one) if (one[key] === undefined) delete one[key]; return one; }) };
    if ("shut" in change && !change.shut) {
      // It needs its room back. If something stands there now, the whole group goes beside it.
      const b = frameOf(next, next.areas!.find((k) => k.id === id)!),
        y = freeSpot(pieces(next).filter((k) => !k.ids.some((i) => a.members.includes(i))), b);
      if (y !== b.y) next = shifted(next, a.members, 0, y - b.y);
    }
    drawnAs(next);
    if ("shut" in change) picked = a.members;
  }
  // A group that was only looked into folds again when something else is chosen.
  $effect(() => {
    const ids = picked,
      c = wire;
    if (!peeking) return;
    const a = untrack(() => graph.areas?.find((k) => k.id === peeking));
    if (!a || (ids.length && !ids.some((id) => a.members.includes(id))) || (c && !a.members.includes(c.from) && !a.members.includes(c.to))) peeking = "";
  });

  // --- tidying, seen before it is done ------------------------------------------
  let tidying = $state.raw<{ ids?: string[]; from: Patch; next: Patch; moves: Piece[]; stays: number }>();
  function planTidy(ids?: string[]) {
    const made = planned(graph, ids);
    tidying = { ids, from: graph, ...made };
    ask = undefined;
  }
  function doTidy() {
    const t = tidying;
    tidying = undefined;
    if (!t) return;
    // The patch may have changed since it was planned.
    const next = t.from === graph ? t.next : tidy(graph, t.ids);
    drawnAs(next);
    fit(true, t.ids);
  }
  $effect(() => {
    if (tidying && tidying.from !== graph) untrack(() => planTidy(tidying!.ids));
  });
  const chosenLoose = $derived(seenPieces.filter((k) => k.ids.some((id) => picked.includes(id)) && !k.ids.includes(MIXER)).length);

  // --- finding, and the map -------------------------------------------------------
  let finding = $state(false),
    mapped = $state(true);
  function found(k: Found) {
    finding = false;
    if (k.kind === "group") {
      if (graph.areas?.some((a) => a.id === k.id)) inspect({ kind: "group", id: k.id }, inspecting);
      else reveal(k.id);
      return bring(picked);
    }
    inspect(k.kind === "value" ? { kind: "value", id: k.id, key: k.key! } : { kind: "module", id: k.id }, k.kind === "value" || inspecting);
    if (!inspecting) bring([k.id]);
    stage.focus({ preventScroll: true });
  }
  function showMap(on: boolean) {
    mapped = on;
    try {
      localStorage.setItem("phase-map", on ? "1" : "0");
    } catch {}
  }

  // --- drawing -------------------------------------------------------------
  const canvases = new Map<string, HTMLCanvasElement>();
  const face = (id: string) => (el: HTMLCanvasElement) => {
    canvases.set(id, el);
    stale = true;
    return () => {
      canvases.delete(id);
    };
  };
  let cables = $state<HTMLCanvasElement>()!,
    over = $state<HTMLCanvasElement>()!,
    map = $state<HTMLCanvasElement>();
  let stale = true,
    faced = 0,
    drawnAt = 0,
    here = $state(-1);
  const curves = new Map<string, number[]>();
  function paint(now: number) {
    if (!stage || !p.patch) return;
    const playing = clock.status === "Playing";
    if (cased || (inLab && (inLab.type === "tone" || inLab.type === "pads" || inLab.type === "dub" || inLab.type === "rules" || inLab.type === "motionlab" || inLab.type === "role" || inLab.type === "conduct"))) return void (yours.faces = []);
    if (inLab) {
      // The patch rests underneath, and only the shader and what feeds it are painted.
      yours.faces = [lab];
      faced = now;
      paintFaces(spectrumFrame(), playing, artAccent());
      stale = true;
      return;
    }
    if (!stale && now - drawnAt < (playing || yours.lively ? 14 : 200)) return;
    drawnAt = now;
    stale = false;
    const css = getComputedStyle(document.documentElement);
    accent = css.getPropertyValue("--accent").trim() || accent;
    const cps = repl.scheduler.cps || 0.5,
      w = clock.status === "Stopped" || detached ? undefined : where(cycleNow()),
      stopped = !w,
      cycle = stopped ? -1 : cycleNow(),
      song = w?.at ?? 0;
    const at = placeIn(graph.sections, song);
    here = stopped ? -1 : at.index;
    const sounding = awake[stopped ? 0 : at.index] ?? new Set<string>();
    const events = new Map<string, Ev[]>();
    const around = (id: string) => {
      if (!events.has(id)) events.set(id, live.around(id, cycle));
      return events.get(id)!;
    };
    const heads: Record<string, string> = { pump: "key", screen: "flash", vNotes: "notes" };
    const fed = (n: Node) => inputs(flow, n.id, heads[n.type] ?? (painters[n.type] ? "hit" : "in")).flatMap((c) => sourcesIn(flow, c).flatMap(around));
    const res = Math.min(3, devicePixelRatio * Math.max(0.5, Math.ceil(view.z * 4) / 4));

    // Only the picture modules in sight are painted in small.
    yours.faces = detached ? [] : graph.nodes.filter((n) => {
      if (!painters[n.type] || n.fold || !canvases.has(n.id)) return false;
      const s = size(graph, n), x = n.x * view.z + view.x, y = n.y * view.z + view.y;
      return x < room.w && y < room.h && x + s.w * view.z > 0 && y + s.h * view.z > 0;
    }).map((n) => n.id);
    if (yours.faces.length && now - faced > 30) {
      faced = now;
      paintFaces(spectrumFrame(), playing, artAccent());
    }

    for (const n of graph.nodes) {
      const el = canvases.get(n.id);
      if (!el) continue;
      const s = size(graph, n),
        x = n.x * view.z + view.x,
        y = n.y * view.z + view.y;
      if (x > room.w || y > room.h || x + s.w * view.z < 0 || y + s.h * view.z < 0) continue;
      if (n.id === MIXER) {
        desk(surface(el, s.w, s.h, res), cycle, song, cps, sounding);
        continue;
      }
      const m = moduleOf(n),
        w = m.w,
        h = m.h,
        on = !stopped && sounding.has(n.id) && !n.off;
      const kind = kindOf(graph, n.id);
      const value = (param: string) => current(n, m.params.find((b) => b.key === param)!, cycle, song);
      const pen: Pen = {
        id: n.id,
        kit: n.type === "pick" || n.type === "trigger" ? find(graph, inputs(graph, n.id, "in")[0]?.from ?? "")?.values : undefined,
        arp: n.type === "arp" ? arpContext(graph, n,scales) : undefined,
        c: surface(el, w, h, res),
        w, h, v: n.values, key: ["steps","chords"].includes(n.type)?arpContext(graph,n).key:graph.key, cps,
        now: on ? cycle : -1,
        song: on ? song : 0,
        out: on ? around(n.id) : [],
        right:n.type==="logic"?inputs(graph,n.id,"b").flatMap(c=>sourcesIn(graph,c).flatMap(id=>live.local(id,Math.floor(on?song:0)))):undefined,
        in: on ? fed(n) : [],
        cycle: (k, of = "out") => (of === "out" ? live.local(n.id, k) : inputs(flow, n.id, "in").flatMap((c) => sourcesIn(flow, c).flatMap((id) => live.local(id, k)))),
        at: value,
        told: n.type === "rules" ? (bar) => live.told(n.id, bar) : undefined,
        taking: taking?.id === n.id ? { from: taking.from, bars: taking.bars, list: taking.list } : undefined,
        world: n.type === "landings" || n.type === "motion" ? find(graph, inputs(graph, n.id, "world")[0]?.from ?? "")?.values.world : undefined,
        clock: stopped ? -1 : cycle,
        level: (k) => (n.type === "listen" || n.type === "motion" ? moving(n.id, k) : live.value(n.id, k)) ?? 0,
        accent: solid(kind), ink: "#f4f2fb", dim: "#7c7e8f", line: css.getPropertyValue("--line").trim() || "#262730",
      };
      faces[n.type].draw(pen);
    }

    for (const g of graph.groups ?? []) {
      const el = canvases.get(g.id);
      if (!el || g.open) continue;
      const o = outside(graph, g);
      const x = g.x * view.z + view.x,
        y = g.y * view.z + view.y;
      if (x > room.w || y > room.h || x + o.w * view.z < 0 || y + o.h * view.z < 0) continue;
      const main = o.outs.find((id) => moduleOf(find(graph, id)!).out !== "mod") ?? o.outs[0];
      const on = !stopped && !!main && sounding.has(main);
      passage(surface(el, o.w, o.face, res), o.w, o.face, on ? cycle : -1, on ? around(main) : [], g.look ? bodyOf(g.look).ink : solid(main ? kindOf(graph, main) : "sound"), css.getPropertyValue("--line").trim() || "#262730");
    }

    // Cables: a note leaves early enough to arrive exactly when it is heard.
    const c = surface(cables, room.w, room.h, devicePixelRatio);
    c.lineCap = "round";
    const travel = 0.32 * cps,
      width = Math.max(0.7, Math.min(1.6, view.z * 1.7));
    curves.clear();
    for (const k of plainCables) {
      const lines = strands(k),
        kind = gives(graph, k),
        picks = kitted(k) && k.port !== "notes",
        color = solid(kind),
        on = !stopped && !k.off && sounding.has(k.from) && (k.to === MIXER || sounding.has(k.to)) && !find(graph, k.from)!.off;
      const level = kind === "mod" && on ? (moving(sourcesIn(graph, k)[0], cycle) ?? 0) : 0,
        selected = wire && same(wire, k),
        led = !selected && path.has(k),
        aimed = slot_ && same(slot_.c, k);
      for (const [strand, q] of lines.entries()) {
      c.beginPath();
      c.moveTo(q[0], q[1]);
      c.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]);
      c.strokeStyle = "#050609";
      c.globalAlpha = 0.9;
      c.lineWidth = width + 3;
      c.stroke();
      c.strokeStyle = selected || aimed ? "#fff" : color;
      c.globalAlpha = selected || led || aimed ? 1 : on ? 0.5 + 0.5 * level : 0.34;
      c.lineWidth = selected ? width + 1 : aimed ? width + 3 : led ? width + 1.6 : width + level * 1.4;
      if (k.off) c.setLineDash([3, 6]);
      c.stroke();
      c.setLineDash([]);
      if (selected || led || k.off) sign(c, q, kind, selected ? "#fff" : color, !!k.off);
      if (!on) continue;
      if (kind === "image") {
        // A picture is there all the time, so its cable flows steadily.
        for (let i = 0; i < 4; i++) {
          const a = along(q, (now / 2600 + i / 4) % 1);
          c.globalAlpha = 0.9;
          c.fillStyle = color;
          c.fillRect(a.x - 2 * Math.max(0.7, view.z), a.y - 2 * Math.max(0.7, view.z), 4 * Math.max(0.7, view.z), 4 * Math.max(0.7, view.z));
        }
        continue;
      }
      if (kind === "mod") {
        const a = along(q, level);
        c.globalAlpha = 1;
        c.fillStyle = color;
        c.beginPath();
        c.arc(a.x, a.y, 3 * Math.max(0.7, view.z), 0, 7);
        c.fill();
        continue;
      }
      let drawn = 0;
      for (const e of k.rows ? live.around(k.from + "." + k.rows[strand], cycle) : picks ? hits(k, cycle) : around(k.from)) {
        const t = 1 - (e.s - cycle) / travel;
        if (t <= 0 || t > 1.5 || ++drawn > 40) continue;
        const r = 2.6 * Math.max(0.7, view.z);
        if (t <= 1) {
          c.fillStyle = color;
          for (let i = 0; i < 5; i++) {
            const a = along(q, Math.max(0, t - i * 0.022));
            c.globalAlpha = 0.85 * (1 - i / 5) ** 2;
            c.beginPath();
            c.arc(a.x, a.y, r * (1 - i * 0.13), 0, 7);
            c.fill();
          }
          c.fillStyle = "#fff";
          c.globalAlpha = 0.9;
          const a = along(q, t);
          c.beginPath();
          c.arc(a.x, a.y, r * 0.55, 0, 7);
          c.fill();
        } else {
          c.strokeStyle = color;
          c.lineWidth = 1.2;
          c.globalAlpha = 1.5 - t;
          c.beginPath();
          c.arc(q[6], q[7], r + (t - 1) * 26 * view.z, 0, 7);
          c.stroke();
        }
      }
      }
    }
    c.globalAlpha = 1;
    const o = surface(over, room.w, room.h, devicePixelRatio);
    if (pull) {
      const a = spot(pull.node, pull.port),
        end = pull.to ? (pull.back ? spot(pull.to.from, leaves(pull.to)[0]) : spot(pull.to.to, pull.to.port)) : { x: pull.x, y: pull.y, dx: 0, dy: 0 },
        q = curve(a, end);
      o.beginPath();
      o.moveTo(q[0], q[1]);
      o.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]);
      o.strokeStyle = solid(pull.back ? accepts(find(graph, pull.node)!, pull.port)[0] : kindAt(graph, pull.node, pull.port));
      o.lineWidth = 2;
      if (!pull.to) o.setLineDash([5, 5]);
      o.stroke();
    }
    if (map && mapped) chart(map, sounding, !stopped);
  }
  /** Half way along a cable that is looked at: which way it goes, or that it is paused. */
  function sign(c: CanvasRenderingContext2D, q: number[], kind: string, color: string, off: boolean) {
    const a = along(q, 0.5),
      b = along(q, 0.54),
      r = Math.max(6, Math.min(10, 9 * view.z));
    c.save();
    c.translate(a.x, a.y);
    c.globalAlpha = 1;
    c.fillStyle = "#08090c";
    c.strokeStyle = color;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fill();
    c.stroke();
    c.beginPath();
    if (off) (c.moveTo(-r * 0.25, -r * 0.45), c.lineTo(-r * 0.25, r * 0.45), c.moveTo(r * 0.25, -r * 0.45), c.lineTo(r * 0.25, r * 0.45));
    else {
      c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      (c.moveTo(-r * 0.25, -r * 0.45), c.lineTo(r * 0.35, 0), c.lineTo(-r * 0.25, r * 0.45));
    }
    c.stroke();
    c.restore();
  }
  const LANE = 520 - 12 - 236;
  function desk(c: CanvasRenderingContext2D, cycle: number, song: number, cps: number, sounding: Set<string>) {
    const at = placeIn(graph.sections, song),
      rows = inputs(graph, MIXER);
    rows.forEach((k, r) => {
      const y = HEAD + STRIP + r * ROW,
        m = channel(graph, k.from);
      const level = cycle < 0 ? 0 : wave(null, "", "track:" + made.labels[k.from]),
        db = Math.max(0, Math.min(1, 1 + (20 * Math.log10(level * m.level || 1e-6)) / 48));
      c.fillStyle = "#ffffff14";
      c.fillRect(161, y + 8, 4, ROW - 16);
      c.fillStyle = accent;
      c.fillRect(161, y + ROW - 8 - (ROW - 16) * db, 4, (ROW - 16) * db);
      if (cycle < 0 || !sounding.has(k.from)) return;
      for (const e of live.around(k.from, cycle)) {
        const g = e.s > cycle ? 0 : Math.exp(-(cycle - e.s) / cps / 0.5);
        if (g < 0.04) continue;
        c.globalAlpha = g;
        c.fillStyle = "#fff";
        c.fillRect(LANE + ((at.at - (cycle - e.s) + at.total) % at.total / at.total) * 236, y + 8, 1.5, ROW - 16);
      }
      c.globalAlpha = 1;
    });
    if (cycle >= 0) {
      c.fillStyle = "#fff";
      c.globalAlpha = 0.75;
      c.fillRect(LANE + (at.at / at.total) * 236, HEAD + 4, 1, STRIP + rows.length * ROW - 8);
      c.globalAlpha = 1;
    }
  }
  const TINT: Record<string, string> = { blue: "#57a0ff", green: "#2fbf8f", amber: "#e6a63a", rose: "#e8638c", grey: "#9a9aa8" };
  let chartBox = { x: 0, y: 0, k: 1 };
  function chart(el: HTMLCanvasElement, sounding: Set<string>, playing: boolean) {
    const w = 168,
      h = 104,
      c = surface(el, w, h, devicePixelRatio);
    const area = bounds(),
      k = Math.min((w - 16) / area.w, (h - 16) / area.h);
    chartBox = { x: area.x - (w / k - area.w) / 2, y: area.y - (h / k - area.h) / 2, k };
    const put = (x: number, y: number) => [(x - chartBox.x) * k, (y - chartBox.y) * k] as const;
    for (const n of seenPieces) {
      c.globalAlpha = playing && n.ids.some((id) => sounding.has(id)) ? 0.95 : 0.45;
      c.fillStyle = n.id === MIXER ? "#d8d6e2" : n.area ? TINT[n.area.tint] : solid(kindOf(graph, n.group ? (outside(graph, n.group).outs[0] ?? n.ids[0]) : n.id));
      c.fillRect(...put(n.x, n.y), Math.max(2, n.w * k), Math.max(2, n.h * k));
    }
    c.lineWidth = 1;
    for (const a of viewed.areas ?? []) {
      if (a.shut || !a.members.some((id) => inSight.has(id))) continue;
      const b = frameOf(viewed, a);
      c.globalAlpha = 0.9;
      c.strokeStyle = TINT[a.tint];
      c.strokeRect(...put(b.x, b.y), b.w * k, b.h * k);
    }
    c.globalAlpha = 0.8;
    c.strokeStyle = "#fff";
    const a = put(-view.x / view.z, -view.y / view.z);
    c.strokeRect(a[0], a[1], (room.w / view.z) * k, (room.h / view.z) * k);
    c.globalAlpha = 1;
  }
  function travelTo(e: PointerEvent) {
    e.stopPropagation();
    const go = (m: PointerEvent) => {
      const b = map!.getBoundingClientRect();
      const x = (m.clientX - b.left) / chartBox.k + chartBox.x,
        y = (m.clientY - b.top) / chartBox.k + chartBox.y;
      view = { ...view, x: room.w / 2 - x * view.z, y: room.h / 2 - y * view.z };
      stale = true;
    };
    cancelAnimationFrame(gliding);
    earlier = view;
    go(e);
    drag(e, (_x, _y, m) => go(m));
  }
  function chance() {
    const made = surprise();
    open(patched(made.name, made.bpm, made.patch));
  }
  /** What an example is most about, so that there is less to look through. */
  const sorts = ["Shared World", "Music", "Sound Lab", "Logic Lab", "Pictures", "Shader Lab", "World", "Motion Lab"];
  let sort = $state("All");
  const sorted = $derived(
    !p.patch || gallery
      ? examples.map((e) => {
          const types = e.make().nodes.map((n) => n.type);
          return types.includes("role") || types.includes("conduct") ? "Shared World" : types.includes("motionlab") ? "Motion Lab" : types.includes("vWorld") ? "World" : types.includes("vShader") ? "Shader Lab" : types.some((t) => painters[t]) ? "Pictures" : types.includes("rules") ? "Logic Lab" : types.includes("tone") ? "Sound Lab" : "Music";
        })
      : [],
  );
  function start(make: () => Patch, name: string, bpm: number, finish?: Parameters<typeof patched>[3]) {
    open(patched(name, bpm, make(), finish));
  }
  /** A picture of an example, drawn from its real modules and cables. */
  const portrait = (make: () => Patch) => (el: HTMLCanvasElement) => {
    const g = make(),
      w = 340,
      h = 150,
      c = surface(el, w, h, devicePixelRatio);
    let a = Infinity, b = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const n of g.nodes) {
      const s = size(g, n);
      a = Math.min(a, n.x); b = Math.min(b, n.y); x2 = Math.max(x2, n.x + s.w); y2 = Math.max(y2, n.y + s.h);
    }
    const k = Math.min((w - 24) / (x2 - a), (h - 24) / (y2 - b)),
      X = (x: number) => (w - (x2 - a) * k) / 2 + (x - a) * k,
      Y = (y: number) => (h - (y2 - b) * k) / 2 + (y - b) * k;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || accent;
    const tint = (kind: string) => (kind === "sound" ? color : (hues[kind] ?? "#8d8f9f"));
    for (const q of g.cables) {
      const f = find(g, q.from)!, t = find(g, q.to)!, s = socket(g, f, "out"), e = socket(g, t, q.port, q.from);
      c.beginPath();
      c.moveTo(X(f.x + s.x), Y(f.y + s.y));
      c.lineTo(X(t.x + e.x), Y(t.y + e.y));
      c.strokeStyle = tint(gives(g, q));
      c.globalAlpha = 0.7;
      c.stroke();
    }
    for (const n of g.nodes) {
      const s = size(g, n);
      c.globalAlpha = 1;
      c.fillStyle = n.id === MIXER ? "#f0ede6" : tint(kindOf(g, n.id));
      c.fillRect(X(n.x), Y(n.y), s.w * k, s.h * k);
    }
  };

  $effect(() => {
    if (!visible) return;
    stale = true;
    // Knobs may have been turned on LIVE. Do not wait for the next frame.
    untrack(followDials);
  });
  $effect(() => live.close);
  onMount(() => {
    fetchEditors();
    try {
      const raw = JSON.parse(localStorage.getItem("phase-blocks") || "[]");
      if (Array.isArray(raw))
        blocks = raw
          .filter((b) => b?.name && b.nodes?.every((n: Node) => Object.hasOwn(modules, n.type) && n.values))
          .map((b) => ({ ...b, groups: instruments({ ...blank(), nodes: b.nodes }, b.groups) }));
    } catch {}
    try {
      mapped = localStorage.getItem("phase-map") !== "0";
    } catch {}
    restorePhotos().then(() => (stale = true), () => {});
    restoreClips().catch(() => {});
    restoreModels().then(() => (stale = true), () => {});
    let frame = 0,
      last = 0,
      ready = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      steer();
      if (layer) return;
      if (now - ready > 700) {
        ready = now;
        rehearse();
      }
      // A world that plays goes on wherever you are in the studio.
      if (yours.playing && now - faced > 45) (faced = now), paintFaces(spectrumFrame(), true, artAccent());
      if (!visible || tabled) {
        // A panel may show some of the pictures, each in a window of its own.
        yours.faces = detached ? [] : link.faces.filter((id) => graph.nodes.some((n) => n.id === id && painters[n.type]));
        if (yours.faces.length && now - faced > 30) (faced = now), paintFaces(spectrumFrame(), clock.status === "Playing", artAccent());
        if (waiting && !detached) flush();
        return;
      }
      if (!covered) paint(now);
      else yours.faces = [];
      if (now - last > 80) {
        last = now;
        followDials();
        if (!detached) flush();
      }
    };
    // A shader can follow the pointer over the picture, wherever it is shown.
    const point = (e: PointerEvent) => {
      const el = shownOn();
      if (lab || !el || !threads.size) return;
      const b = el.getBoundingClientRect(),
        s = Math.min(b.width, b.height);
      if (!s || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return;
      yours.pointer = [((e.clientX - b.left) * 2 - b.width) / s, (b.height - (e.clientY - b.top) * 2) / s, e.buttons & 1];
    };
    for (const k of ["pointermove", "pointerdown", "pointerup"] as const) window.addEventListener(k, point, true);
    frame = requestAnimationFrame(loop);
    if (layer) return () => (cancelAnimationFrame(frame), layers.delete(layer));
    window.addEventListener("keydown", keys);
    // The page goes away, and there is no time to hear if the code is right. It was written here, and it is read again when the page is back.
    link.leaving = () => {
      if (!(waiting || sending) || detached || !p.patch || owner !== p.id) return;
      const last = { ...copy(graph), code: made.code };
      seen = last.code;
      p.patch = last;
      p.code = last.code;
    };
    return () => {
      link.leaving = undefined;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(gliding);
      clearTimeout(press);
      clearTimeout(released);
      clearTimeout(noticed);
      stopLooking();
      rollClips(false, new Set());
      Object.assign(direct, { led: false, strike: 0, hue: 0, near: 1, speed: 1, force: 1, glow: 1, pulse: 1 });
      window.removeEventListener("keydown", keys);
      for (const k of ["pointermove", "pointerdown", "pointerup"] as const) window.removeEventListener(k, point, true);
      if (waiting && !detached) flush();
      link.actual = link.pose = link.bands = () => undefined;
      link.events = () => [];
      link.turn = link.ring = () => false;
      link.put = undefined;
    };
  });
  // Somebody on a panel wants to see where a connection goes.
  $effect(() => {
    if (!visible || !stage || !link.look) return;
    const id = link.look;
    link.look = undefined;
    requestAnimationFrame(() => {
      if (!graph.nodes.some((n) => n.id === id)) return;
      carrying = undefined;
      picked = graph.groups?.find((g) => !g.open && g.members.includes(id))?.members ?? [id];
      fit(true, picked);
    });
  });
  $effect(() => {
    if (!stage) return;
    const el = stage;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth) room = { w: el.clientWidth, h: el.clientHeight };
      stale = true;
    });
    watch.observe(el);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      watch.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  });
  const part = (i: number): Part => ({ name: graph.sections[i].name, length: graph.sections[i].length, start: graph.sections.slice(0, i).reduce((n, s) => n + s.length, 0) }) as Part;
  let tray = $state({ w: 300, h: 32 });
  /** Next to the module that a cable moves, so that it can be watched meanwhile. */
  function besideOf(c: Cable) {
    const k = seenPieces.find((a) => a.ids.includes(c.to))!,
      left = k.x * view.z + view.x,
      right = left + k.w * view.z,
      x = left >= 324 ? left - 316 : right <= room.w - 324 ? right + 16 : room.w - left > right ? room.w - 312 : 12;
    return { x: Math.max(12, Math.min(room.w - 312, x)), y: Math.max(12, Math.min(room.h - 262, k.y * view.z + view.y)) };
  }
  const bar = $derived.by(() => {
    if (pressing) return;
    // Beside the Inspector they have a place of their own, so that they never lie over what is looked for next.
    if (inspecting && !marking && (wire || chosen.length) && !pull) return { x: room.w / 2, y: tray.h + 6 };
    // Tools for the selection sit right above it.
    if (wire) {
      const q = along(shape(wire), 0.5);
      return { x: q.x, y: q.y - 24 };
    }
    if (!chosen.length || pull) return;
    void graph;
    const b = bounds(chosen.map((n) => n.id));
    const x = Math.max(tray.w / 2 + 8, Math.min(room.w - tray.w / 2 - 8, (b.x + b.w / 2) * view.z + view.x));
    // While modules are being picked, the tools keep away from the next one.
    if (marking) return { x: room.w / 2, y: room.h - (room.w < 1000 ? 190 : 14) };
    let above = b.y * view.z + view.y - (chosen.some((n) => moduleOf(n).out === "mod") ? 24 : 12);
    // The name of what they lie in, and the button that closes it, are left free.
    const inside = (ids: string[]) => chosen.some((n) => ids.includes(n.id)),
      open = (graph.groups ?? []).find((g) => g.open && inside(g.members)),
      around = viewed.areas?.find((a) => inside(a.members)),
      head = open ? (bounds(open.members).y - 44) * view.z + view.y : around ? frameOf(viewed, around).y * view.z + view.y : undefined;
    if (head !== undefined && above > head && above - tray.h < head + 36) above = head - 6;
    if (above >= tray.h + 8) return { x, y: above };
    // No room above: below, as long as that is still in sight.
    const below = (b.y + b.h) * view.z + view.y + tray.h + 24;
    return { x, y: below < room.h - 8 ? below : tray.h + 8 };
  });
  /** What a socket is for, so that it can have a shape beside its colour. */
  const plugKind = (n: Node, port: string) => {
    if (isValue(n, port)) return "mod";
    const takes = accepts(n, port);
    return takes.length > 1 ? kindOf(graph, n.id) : takes[0];
  };
  const lights = (n: Node, port: string, back: boolean) =>
    pull ? (pull.fits.some((c) => (back ? c.from === n.id && port === leaves(c)[0] : c.to === n.id && c.port === port) && pull!.back === back) ? "fits" : "dull") : "";
</script>

{#snippet casing()}
  {#if carrying && grip}
    {#if carrying.creating}
      <Create graph={bed} chosen={carrying.creating} back={table ? "Desk" : "Patch"} close={() => (carrying = undefined)} begun={(it, view) => (carrying = { id: "", incoming: it, born: true, view })} commit={(next, id) => (edit(next), (carrying = { id, view: "play" }))} />
    {:else}
    <PortableView
      graph={bed}
      id={carrying.id}
      incoming={carrying.incoming}
      {grip}
      edit={(next) => (before ? show(next) : edit(next))}
      turn={values}
      {begin}
      {end}
      at={(d) => link.actual(d.node, d.key) ?? turnedTo(d)}
      time={songTime}
      loud={loudOf}
      status={clock.status}
      undoable={past.length > 0}
      redoable={future.length > 0}
      undo={() => back("past")}
      redo={() => back("future")}
      close={putBack}
      go={(id) => (carrying = { id, view: carrying?.view })}
      put={setDown}
      back={table ? "Desk" : "Patch"}
      inside={(id) => (edit(opened(graph, id)), putBack(), table && ((visiting = id), onPatch?.()), fit())}
      toPanel={ontoPanel}
      born={carrying.born}
      bind:view={() => carrying?.view ?? "play", (view) => carrying && (carrying = { ...carrying, view })}
      create={() => create([])}
      openLab={(id) => { waiting_ = carrying!.id; carrying = undefined; openLab(id); }}
      reveal={(node) => { const id = carrying!.id; edit(opened(graph, id)); putBack(); if (table) (visiting = id), onPatch?.(); picked = [node]; meet([node]); }}
    />
    {/if}
  {/if}
{/snippet}
{#snippet table_()}
  <div class="intro">
    <h1>Desk</h1>
    <p>A table for machines. Play several together, cable one into another, and mute and solo them. It is the same patch, seen from outside.</p>
    <p class="note">{p.code.trim() ? `“${p.name}” is written in code and stays as it is. A desk opens as a project of its own.` : "Start with three that play together, or with an empty table."}</p>
    <button class="begin" onclick={() => start(three, "Three machines", 104)}><Plus />Start with three machines</button>
    <button class="other" onclick={() => start(blank, "New desk", 112)}>An empty desk</button>
    {#if grip}<button class="other" onclick={() => create([])}><Blocks />Create Portable</button>{/if}
  </div>
{/snippet}
{#snippet wall()}
  <div class="intro">
    <h1>Patch</h1>
    <p>
      Build music by connecting small machines. Everything you see moving is really playing, and all of it is
      Strudel code you can read and take with you.
    </p>
    <p class="note">
      {p.patch ? `Each one opens as a project of its own. “${p.name}” stays as it is.` : p.code.trim() ? `“${p.name}” is written in code and stays as it is. A patch opens as a project of its own.` : "Start from one of these, or from almost nothing."}
    </p>
    <button class="begin" onclick={() => start(starter, "New patch", 112)}><Plus />Start with one synth</button>
    <button class="other" onclick={chance}><Shuffle />Surprise me</button>
    {#if grip}<button class="other" title="An instrument of your own, to play by hand" onclick={() => ((gallery = false), create([]))}><Blocks />Create Portable</button>{/if}
    {#if p.patch}<button class="other" onclick={() => (gallery = false)}><X />Back to {p.name}</button>{/if}
    <div class="sorts" role="group" aria-label="Which examples">
      {#each ["All", ...sorts] as s}
        <button aria-pressed={sort === s} onclick={() => (sort = s)}>{s}<small>{s === "All" ? examples.length : sorted.filter((k) => k === s).length}</small></button>
      {/each}
    </div>
  </div>
  <div class="gallery">
    {#each examples.filter((_, i) => sort === "All" || sorted[i] === sort) as e (e.name)}
      <button onclick={() => start(e.make, e.name, e.bpm, e.finish)}>
        <div class="portrait"><canvas {@attach portrait(e.make)}></canvas></div>
        <strong>{e.name}</strong><em>{e.bpm} bpm</em>
        <span>{e.blurb}</span>
      </button>
    {/each}
  </div>
{/snippet}
{#each layer ? [] : soon as id (id)}
  <Self p={{ ...p, patch: openTo(p.patch!, id) }} visible={false} covered={false} headless layer={id} {dials} {move} {locked} {queued} error="" send={async () => true} {jump} {open} {leave} {exported} {pictures} picture={() => false} {artAccent} />
{/each}
{#if headless}
  <!-- The patch works on, and is not shown. -->
{:else if !p.patch && cased}
  <!-- An instrument can be made before there is a patch to put it in. -->
  <section class="patch">{@render casing()}</section>
{:else if !p.patch}
  <section class="welcome" hidden={!visible}>{#if table}{@render table_()}{:else}{@render wall()}{/if}</section>
{:else}
  <section class="patch" hidden={!visible} data-played={heardLandings}>
    {#if gallery}<section class="welcome front" aria-label="Examples">{@render wall()}</section>{/if}
    <div class="tools" hidden={!!inLab || cased || tabled}>
      {#if visiting && graph.groups?.some((g) => g.id === visiting)}<button class="add" onclick={toDesk}><ArrowLeft />Desk</button>{/if}
      <button class="add" onclick={() => add()}><Plus />Add</button>
      {#if grip}<button title="Portables: small instruments of your own, for every patch" aria-label="Portables" aria-pressed={shelved} class={{ chosen: shelved }} onclick={() => (shelved = !shelved)}><KeyboardMusic /><span class="roomy">Portables</span></button>{/if}
      <button title="Undo" disabled={!past.length} onclick={() => back("past")}><Undo2 /></button>
      <button title="Redo" disabled={!future.length} onclick={() => back("future")}><Redo2 /></button>
      <span class="gap"></span>
      <label title="The key everything is in">
        <small>key</small>
        <select aria-label="Root" value={graph.key.root} onchange={(e) => edit({ ...graph, key: { ...graph.key, root: e.currentTarget.value } })}>
          {#each roots as r}<option>{r}</option>{/each}
        </select>
        <select aria-label="Scale" value={graph.key.mode} onchange={(e) => edit({ ...graph, key: { ...graph.key, mode: e.currentTarget.value } })}>
          {#each Object.keys(modes) as m}<option>{m}</option>{/each}
        </select>
      </label>
      <span class="gap"></span>
      <button title={chosen.length ? "Mutate the selection" : "Mutate everything that is not locked"} aria-label="Mutate" onclick={() => mutate(chosen.length ? picked : undefined)}><Dices /><span class="roomy">Mutate</span></button>
      <input type="range" class="amount" aria-label="How much mutation changes" min="0.1" max="1" step="0.05" bind:value={amount} style:--v={((amount - 0.1) / 0.9) * 100 + "%"} />
      <button title="Surprise me with a new patch" onclick={roll}><Shuffle /><span class="word">Surprise</span></button>
      <small class="word versions">version</small>
      <div class="slots" role="group" aria-label="Versions to compare">
        {#each ["A", "B", "C", "D"] as name}
          <button aria-pressed={slot === name} class={{ chosen: slot === name, full: !!slots[name] }} title={slots[name] ? "Hear version " + name : slot === name ? "Version " + name : "Keep going as version " + name} onclick={() => version(name)}>{name}</button>
        {/each}
      </div>
      <span class="grow"></span>
      {#if queued}<small class="queued">{queued}</small>{/if}
      {#if shows || away}
        <button title={(away ? "Show" : "Hide") + " the picture modules (H)"} aria-label="Hide the picture modules" aria-pressed={!!away} class={{ chosen: !!away }} onclick={() => putAway(!away)}>
          {#if away}<ImageOff /><span class="count">{shows} hidden</span>{:else}<Image /><span class="word">Pictures</span>{/if}
        </button>
      {/if}
      <button title="Select by dragging" aria-label="Select" aria-pressed={marking} class={{ chosen: marking }} onclick={() => (marking = !marking)}><SquareDashedMousePointer /><span class="word">Select</span></button>
      <button title="Find a module, a value or a group (Ctrl F)" aria-label="Find" aria-pressed={finding} class={{ chosen: finding }} onclick={() => (finding = !finding)}><Search /><span class="word">Find</span></button>
      <button title="Tidy up the layout" aria-label="Tidy" aria-pressed={!!tidying} class={{ chosen: !!tidying }} onclick={() => (tidying ? (tidying = undefined) : planTidy(chosenLoose > 1 ? picked : undefined))}><WandSparkles /><span class="word">Tidy</span></button>
      <button class="spare" title="See everything (F)" aria-label="Fit" onclick={() => fit()}><Maximize /><span class="word">Fit</span></button>
      {#if trip}<button title="Say when everything plays" aria-label="Arrange" aria-pressed={bench.open} class={{ chosen: bench.open }} onclick={() => (bench.open = !bench.open)}><ChartGantt /><span class="roomy">Arrange</span></button>{/if}
      <button title="What it does, what moves it and where it leads (I)" aria-label="Inspector" aria-pressed={inspecting} class={{ chosen: inspecting }} onclick={() => (inspecting ? shut() : ask_())}><PanelRight /><span class="wide">Inspect</span></button>
      <button title="The code this patch writes" aria-label="Code" aria-pressed={drawer} class={{ chosen: drawer }} onclick={() => { drawer = !drawer; if (drawer && room.w < 1200) inspecting = false; }}><Braces /><span class="roomy">Code</span></button>
    </div>
    <div class="desk">
      {#if shelved && grip && !cased && !inLab && !tabled}
        <Tray
          add={setDown}
          over={(e) => {
            const b = stage.getBoundingClientRect();
            return (holding = !!e && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom);
          }}
          drop={(it, e) => setDown(it, local(e))}
          attempt={(it) => carryOut("", it)}
          close={() => (shelved = false)}
          create={() => create()}
          resume={(d) => carryOut("", d.it, { born: true, view: d.view })}
          chosen={casable ? chosen.map(title).slice(0, 3).join(", ") : ""}
        />
      {/if}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        class={["stage", { far, pulling: !!pull, marking, holding }]}
        role="application"
        aria-label="Patch"
        style:display={tabled ? "none" : undefined}
        tabindex="0"
        inert={cased}
        bind:this={stage}
        style:--z={view.z}
        style:background-position={`${view.x}px ${view.y}px`}
        style:background-size={`${32 * view.z * (view.z < 0.4 ? 4 : 1)}px ${32 * view.z * (view.z < 0.4 ? 4 : 1)}px`}
        onpointerdown={ground}
        onpointerdowncapture={finger}
        onpointermove={fingers}
        onpointerup={lift}
        onpointercancel={lift}
        ondragover={(e) => {
          if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
        }}
        ondrop={(e) => {
          if (!e.dataTransfer?.files.length) return;
          e.preventDefault();
          const over = (e.target as HTMLElement).closest<HTMLElement>("[data-own]")?.dataset.own;
          take([...e.dataTransfer.files], over, local(e));
        }}
        ondblclick={(e) => {
          if (e.target !== stage && !(e.target as HTMLElement).classList.contains("ground")) return;
          const q = local(e),
            hit = nearCable(q);
          if (hit) splice(hit);
          else add(q);
        }}
      >
        <canvas class="cables ground" bind:this={cables}></canvas>
        <div class="world" style:transform={`translate(${view.x}px,${view.y}px) scale(${view.z})`}>
          {#each (viewed.areas ?? []).filter((a) => !a.shut && a.members.some((id) => inSight.has(id))) as a (a.id)}
            {const b = $derived(frameOf(viewed, a))}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class={["area", { picked: areaChosen?.id === a.id }]} data-area={a.id} style:--tint={TINT[a.tint]} style:left={b.x + "px"} style:top={b.y + "px"} style:width={b.w + "px"} style:height={b.h + "px"}>
              <div class="head" title="Drag to move the whole group" onpointerdown={(e) => carry(e, { id: a.id, x: b.x, y: b.y }, a.members.filter((id) => inSight.has(id)))} ondblclick={(e) => (e.stopPropagation(), inspect({ kind: "group", id: a.id }))}>
                <strong>{a.name}</strong>
                <button title={peeking === a.id ? "Close it again" : "Fold the group together"} aria-label={"Fold " + a.name} onpointerdown={(e) => e.stopPropagation()} onclick={() => (peeking === a.id ? (peeking = "") : reframe(a.id, { shut: true }))}><FoldVertical /></button>
              </div>
              {#if a.note}<p style:height={noteTall(a) + "px"}>{a.note}</p>{/if}
            </div>
          {/each}
          {#if tidying}
            {#each tidying.moves as k (k.id)}<div class="ghost" style:left={k.x + "px"} style:top={k.y + "px"} style:width={k.w + "px"} style:height={k.h + "px"}><span>{k.area?.name ?? k.group?.name ?? (k.node ? title(k.node) : "")}</span></div>{/each}
          {/if}
          {#each (graph.groups ?? []).filter((g) => g.open && g.members.some((id) => inSight.has(id))) as g (g.id)}
            {const area = $derived(bounds(g.members))}
            <div class="frame" style:left={area.x - 16 + "px"} style:top={area.y - 44 + "px"} style:width={area.w + 32 + "px"} style:height={area.h + 60 + "px"}>
              <button onpointerdown={(e) => e.stopPropagation()} onclick={() => (edit(closed(graph, g.id)), (picked = g.members))}><ChevronsDownUp />Close {g.name}</button>
            </div>
          {/each}
          {#each seenPieces.filter((k) => k.area) as k (k.id)}
            {const a = $derived(k.area!)}
            {const io = $derived(crossings(viewed, a))}
            {#snippet gate(id: string, port: string)}
              {const n = $derived(find(graph, id)!)}
              {const q = $derived(edge(viewed, a, id, port))}
              {const out = $derived(port === "out")}
              {const kind = $derived(out ? kindOf(graph, id) : plugKind(n, port))}
              <button class={["socket full", { out }, lights(n, port, out)]} data-port={port} data-kind={kind} aria-label={(out ? "Out of " : portName(n, port) + " into ") + title(n) + " in " + a.name} title={title(n) + (out ? "" : " · " + portName(n, port) + about(n, port))} style:left={q.x + "px"} style:top={q.y + "px"} style:--plug={hues[kind] ?? "#8d8f9f"}
                onpointerdown={(e) => plug(e, n, port)} onkeydown={(e) => e.key === "Enter" && suggest(id, port, !out, spot(id, port), true)}><span class={["port-label", { left: out }]} aria-hidden="true"><span>{title(n)}{out ? "" : " · " + portName(n, port)}</span></span></button>
            {/snippet}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class={["module", "shutarea", { picked: areaChosen?.id === a.id }]} data-module="area" data-area={a.id} style:--tint={TINT[a.tint]} style:--hue={TINT[a.tint]} style:left={k.x + "px"} style:top={k.y + "px"} style:width={k.w + "px"} style:height={k.h + "px"}
              onpointerdown={(e) => carry(e, { id: a.id, x: k.x, y: k.y }, a.members)} ondblclick={(e) => (e.stopPropagation(), reframe(a.id, { shut: undefined }))}>
              <div class="title" title="A group that is folded together. Double-click to unfold it"><span role="heading" aria-level="3">{a.name}</span><small>{a.members.length} modules</small>
                <button class="unfold" title="Unfold the group" aria-label={"Unfold " + a.name} onpointerdown={(e) => e.stopPropagation()} onclick={() => reframe(a.id, { shut: undefined })}><UnfoldVertical /></button></div>
              <div class="name" aria-hidden="true"><span>{a.name}</span></div>
              {#each io.ins as i (i.node + "/" + i.key)}{@render gate(i.node, i.key)}{/each}
              {#each io.outs as id (id)}{@render gate(id, "out")}{/each}
            </div>
          {/each}
          {#each seenPieces.filter((k) => k.group) as k (k.id)}
            {@render instrument(k, k.group!)}
          {/each}
          {#each graph.nodes.filter((n) => !shell(graph, n.id) && !under(viewed, n.id) && inSight.has(n.id)) as n (n.id)}
            {const m = $derived(moduleOf(n))}
            {const s = $derived(size(graph, n))}
            {const kind = $derived(kindOf(graph, n.id))}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class={["module", n.type, { picked: picked.includes(n.id), off: n.off, silent: !awake.some((a) => a.has(n.id)) && n.id !== MIXER && kind !== "image" && !["listen", "motion"].includes(n.type) }]}
              data-module={n.type}
              data-id={n.id}
              data-own={n.type === "own" || n.type === "chop" || n.type === "vPhoto" ? n.id : undefined}
              style:left={n.x + "px"}
              style:top={n.y + "px"}
              style:width={s.w + "px"}
              style:height={s.h + "px"}
              style:--hue={n.id === MIXER ? "var(--accent)" : (hues[kind] ?? "#8d8f9f")}
              onpointerdown={(e) => {
                if (n.id === MIXER && (e.target as HTMLElement).closest("button, input")) e.stopPropagation();
                else carry(e, n);
              }}
            >
              <div class="title" title={m.blurb + ". " + m.hint}>
                <span role="heading" aria-level="3" ondblclick={() => n.id !== MIXER && rename(n)}>{title(n)}</span>
                {#if n.name && n.name !== m.title}<small>{m.title}</small>{/if}
                {#if additions[n.type]}
                  <button class="detail" aria-label={"Edit "+m.title} onpointerdown={e=>e.stopPropagation()} onclick={() => ((detail = detail === n.id ? "" : n.id), (tuning = false))}>Edit</button>
                {/if}

                {#if n.phrases && saysOwn(graph, n)}<button class="own" title="Some sections play something else than what is seen here. Press to have the same everywhere" onpointerdown={(e) => e.stopPropagation()} onclick={async () => { if (await askSure("Play the same in every section?", `${title(n)} has ${saysOwn(graph, n)}. What is seen here is heard there as well, and the variations are gone. You can undo it.`, "The same everywhere", false)) edit({ ...graph, nodes: graph.nodes.map((k) => { if (k.id !== n.id) return k; const { phrases: _, ...rest } = k; return rest; }) }); }}>{saysOwn(graph, n)}</button>{/if}
                {#if n.still}<Pin />{/if}
                {#if n.lock}<Lock />{/if}
                {#if n.off}<small>bypassed</small>{/if}
              </div>
              {#if n.id === MIXER}
                <canvas class="meters" {@attach face(n.id)}></canvas>
                <Mixer
                  {graph}
                  {here}
                  {locked}
                  loop={move.loop}
                  {begin}
                  {end}
                  set={(id, change) => show({ ...graph, channels: { ...graph.channels, [id]: { ...channel(graph, id), ...change } } })}
                  form={(sections, moved) => show(reformed(graph, sections, moved))}
                  jump={(i) => jump(part(i), false)}
                  repeat={(i) => jump(part(i), true)}
                  place={trip ? arrangeThis : undefined}
                />
              {:else if !n.fold}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div class="face" style:height={m.h + "px"} title={m.hint} onpointerdown={(e) => (n.type === "code" ? undefined : touch(e, n))} ondblclick={(e) => labs.includes(n.type) && !(e.target as Element).closest(".choice") && openLab(n.id)}>
                  <canvas {@attach face(n.id)}></canvas>
                  {#if n.type === "screen" || n.type === "own" || n.type === "chop" || ["vLetters", "vPhoto", "vScene", "vCamera", "vShader", "vWorld", "landings", "motion", "tone", "pads", "dub", "rules", "motionlab", "role", "conduct", "while", "cue"].includes(n.type)}
                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                    <div class="choice" onpointerdown={(e) => e.stopPropagation()}>
                      {#if n.type === "vLetters"}
                        <input aria-label="Words" maxlength="80" placeholder="write something" value={n.values.text} onfocus={begin} onblur={end} onkeydown={(e) => (e.stopPropagation(), e.key === "Enter" && e.currentTarget.blur())} oninput={(e) => values(n.id, { text: e.currentTarget.value })} />
                      {:else if n.type === "vShader"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><FlaskConical />Open Lab</button>
                        {#if n.values.lab.guest && byHand(n.values.lab)}<small>Its code came with a file. Open Lab to run it.</small>{/if}
                      {:else if n.type === "tone"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><AudioWaveform />Open Lab</button>
                      {:else if n.type === "pads"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><Grid3x3 />Open Sampler</button>
                      {:else if n.type === "dub"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><MicVocal />Open Dub</button>
                      {:else if n.type === "motionlab"}
                        {#if motionLimit}
                          <button class="motion-limit" aria-label={"Arrange: " + motionLimit.detail + ". Play continuously"} title={motionLimit.detail + " · Play continuously…"} onclick={playContinuously}><ChartGantt />{motionLimit.label}</button>
                        {/if}
                        <button class="open-lab" onclick={() => openLab(n.id)}><Orbit />Open Lab</button>
                        {#if clock.status === "Playing" && !n.off}
                          <button class="open-lab" aria-pressed={!!stills[n.id]} title={stills[n.id] ? "Go on, at the same place in the bar" : "Pause only this machine. The song goes on"} onclick={() => holdMotion(n.id)}>{#if stills[n.id]}<Play />Go on{:else}<Pause />Pause{/if}</button>
                        {/if}
                      {:else if n.type === "role"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><Users />Open Role</button>
                        <button class="open-lab" title="The world as everybody sees it, and what the one who leads can do" onclick={() => (staged = true)}><Presentation />Stage</button>
                      {:else if n.type === "conduct"}
                        <button class="open-lab" title="Choose what there is to conduct with" onclick={() => openLab(n.id)}><SlidersVertical />Controls</button>
                        <button class="open-lab" title="The world, and everything that plays it" onclick={() => (staged = true)}><Presentation />Stage</button>
                      {:else if n.type === "rules"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><Split />Open Lab</button>
                        <select aria-label="Which drum it listens to" title="Which drum it listens to, when a drum machine is patched in" value={n.values.drum} onchange={(e) => (begin(), values(n.id, { drum: e.currentTarget.value }), end())}>
                          {#each [...drumRows, "every drum"] as d}<option value={d}>{d === "every drum" ? d : "listens to the " + d}</option>{/each}
                        </select>
                      {:else if n.type === "while" || n.type === "cue"}
                        {const from = $derived(find(graph, inputs(graph, n.id, "in")[0]?.from ?? "")?.values.rules as Rules | undefined)}
                        <select aria-label="Which answer" value={n.values.state} onchange={(e) => (begin(), values(n.id, { state: e.currentTarget.value, name: from?.states.find((s) => s.id === e.currentTarget.value)?.name ?? "" }), end())}>
                          {#if !from?.states.some((s) => s.id === n.values.state)}<option value={n.values.state}>{from ? "choose an answer" : "no Logic Lab yet"}</option>{/if}
                          {#each from?.states ?? [] as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
                        </select>
                      {:else if n.type === "landings" || n.type === "motion"}
                        {const from = $derived(find(graph, inputs(graph, n.id, "world")[0]?.from ?? "")?.values.world as World | undefined)}
                        {#if n.values.from !== "take"}
                          <select aria-label={n.type === "motion" ? "What to follow" : "What plays"} value={n.values.source} onchange={(e) => (begin(), values(n.id, { source: e.currentTarget.value }), end())}>
                            <option value="" disabled={n.type === "motion"}>{!from ? "no world yet" : n.type === "motion" ? "choose something" : "everything that lands"}</option>
                            {#each from ? (n.type === "motion" ? from.things.filter((t) => t.values.at) : sources(from)) : [] as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
                          </select>
                          {#if n.type === "motion" && n.values.what === "distance"}
                            <select aria-label="Distance to" value={n.values.to} onchange={(e) => (begin(), values(n.id, { to: e.currentTarget.value }), end())}>
                              <option value="">to the middle</option>
                              {#each from ? from.things.filter((t) => t.values.at && t.id !== n.values.source) : [] as t (t.id)}<option value={t.id}>to {t.name}</option>{/each}
                            </select>
                          {/if}
                        {/if}
                        {#if n.type === "motion"}
                          <button aria-pressed={!!n.values.flip} title="Turn it round, so that low becomes high" onclick={() => (begin(), values(n.id, { flip: n.values.flip ? 0 : 1 }), end())}>Flip</button>
                        {:else}
                          {#if n.values.take.length && taking?.id !== n.id}
                            <button aria-pressed={n.values.from === "take"} title={n.values.from === "take" ? "Let the world play again. The take is kept" : "Play the take instead of the world"} onclick={() => (begin(), values(n.id, { from: n.values.from === "take" ? "live" : "take" }), end())}>{n.values.from === "take" ? "Live" : "Take"}</button>
                          {/if}
                          <button class={["rec", { on: taking?.id === n.id }]} aria-pressed={taking?.id === n.id} title="Keep what lands during the next bars as a pattern" onclick={() => record(n)}>{taking?.id !== n.id ? `Record ${n.values.bars} bar${n.values.bars > 1 ? "s" : ""}` : clock.cycle < taking.from ? "Waiting for the bar" : `${Math.min(taking.bars, Math.floor(clock.cycle - taking.from) + 1)} of ${taking.bars}`}</button>
                        {/if}
                      {:else if n.type === "vWorld"}
                        <button class="open-lab" onclick={() => openLab(n.id)}><Orbit />Open World</button>
                      {:else if n.type === "vPhoto"}
                        <select aria-label="Which image" value={n.values.image} onchange={(e) => (begin(), values(n.id, { image: e.currentTarget.value }), end())}>
                          <option value="" disabled>{photos.names.length + clips.names.length ? "choose an image" : "no images yet"}</option>
                          {#if n.values.image && ![...photos.names, ...clips.names].includes(n.values.image)}<option value={n.values.image}>{n.values.image} (missing)</option>{/if}
                          {#each photos.names as name}<option>{name}</option>{/each}
                          {#if clips.names.length}<optgroup label="Films">{#each clips.names as name}<option>{name}</option>{/each}</optgroup>{/if}
                        </select>
                        <button title="Choose an image or a film" onclick={() => browse(n.id)}><FolderOpen />File</button>
                        {#if [...photos.names, ...clips.names].includes(n.values.image)}<button title="Remove this image from the browser" onclick={() => discardPhoto(n.values.image)}><Trash2 /></button>{/if}
                      {:else if n.type === "vScene"}
                        <select aria-label="Which scene" value={n.values.scene} onchange={(e) => (begin(), values(n.id, { scene: e.currentTarget.value }), end())}>
                          {#each pictures.filter(nestable) as name}<option>{name}</option>{/each}
                        </select>
                      {:else if n.type === "vCamera"}
                        <button aria-pressed={camera.on} onclick={shootCamera}>{camera.on ? "Turn off the camera" : camera.waiting ? "Waiting for the camera…" : "Turn on the camera"}</button>
                      {:else if n.type === "screen" && painted(graph)}
                        <span class="own-picture">Your own picture</span>
                      {:else if n.type === "screen"}
                        <select aria-label="Which picture" value={n.values.scene} onchange={(e) => (begin(), values(n.id, { scene: e.currentTarget.value }), end())}>
                          <option value="">whichever is chosen</option>
                          {#each pictures as name}<option>{name}</option>{/each}
                        </select>
                      {:else}
                        <select aria-label="Which sound" value={n.values.sound} onchange={(e) => (begin(), values(n.id, { sound: e.currentTarget.value }), end())}>
                          <option value="" disabled>{own.names.length ? "choose a sound" : "no sounds yet"}</option>
                          {#if n.values.sound && !own.names.includes(n.values.sound)}<option value={n.values.sound}>{n.values.sound.replace(/^own_/, "")} (missing)</option>{/if}
                          {#each own.names as name}<option value={name}>{name.replace(/^own_/, "")}</option>{/each}
                        </select>
                        <button title="Choose a file" onclick={() => browse(n.id)}><FolderOpen />File</button>
                        {#if own.names.includes(n.values.sound)}<button title="Remove this sound from the browser" onclick={() => discard(n.values.sound)}><Trash2 /></button>{/if}
                      {/if}
                    </div>
                  {/if}
                  {#if n.type === "code"}
                    <textarea
                      aria-label="Strudel code"
                      spellcheck="false"
                      value={drafts[n.id] ?? n.values.code}
                      onpointerdown={(e) => e.stopPropagation()}
                      oninput={(e) => (drafts = { ...drafts, [n.id]: e.currentTarget.value })}
                      onblur={() => commit(n)}
                      onkeydown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          commit(n);
                        }
                      }}
                    ></textarea>
                    {#if wrong[n.id]}<p class="wrong" role="alert">{wrong[n.id]}</p>{/if}
                  {/if}
                </div>
                {#if m.params.length}
                  <div class="values" style:height={FOOT + "px"}>
                    {#each m.params as a (a.key)}
                      <Readout
                        param={a}
                        value={n.values[a.key]}
                        moved={!!a.mod && inputs(flow, n.id, a.key).some((c) => !c.how)}
                        look={(open) => lookAt(n.id, a.key, open)}
                        looking={inspecting}
                        looked={inspecting && eyed?.id === n.id && eyed.key === a.key}
                        cancel={undone}
                        turned={!!turnsOf(graph, n, a.key)}
                        pinned={!!n.pins?.includes(a.key)}
                        tight={s.w / m.params.length < 52}
                        {begin}
                        {end}
                        change={(v) => values(n.id, { [a.key]: v })}
                        reset={() => (begin(), values(n.id, { [a.key]: copy(m.defaults[a.key]) }), end())}
                      />
                    {/each}
                  </div>
                {/if}
              {/if}
              <div class="name" aria-hidden="true"><span>{title(n)}</span></div>
              {#each ports(n) as port (port)}
                {#each port === "in" && n.id === MIXER ? [...inputs(graph, MIXER).map((c) => c.from), undefined] : [undefined] as from}
                  {const q = $derived(socket(graph, n, port, from))}
                  {const takes_ = $derived(accepts(n, port))}
                  {const trigger = $derived(n.type === "vWorld" && port.startsWith("hit_") ? m.inputs.find((i) => i.port === port)?.label : undefined)}
                  <button
                    class={["socket", lights(n, port, false), { full: !!from || (n.id !== MIXER && inputs(graph, n.id, port).length > 0) }]}
                    data-port={port}
                    data-kind={plugKind(n, port)}
                    data-trigger={trigger ? n.id : undefined}
                    aria-label={(m.inputs.find((i) => i.port === port)?.label ?? m.params.find((a) => a.key === port)?.label) + " into " + title(n)}
                    title={(trigger ? "Strike " + trigger : nameOf(n, port)) + about(n, port)}
                    style:left={q.x + "px"}
                    style:top={q.y + "px"}
                    style:--plug={!m.inputs.some((i) => i.port === port) ? hues.mod : takes_.length > 1 ? (hues[kind] ?? "#8d8f9f") : hues[takes_[0]]}
                    onpointerdown={(e) => plug(e, n, port, from)}
                    onkeydown={(e) => e.key === "Enter" && suggest(n.id, port, true, spot(n.id, port), true)}
                  >
                    {#if trigger && !n.fold}
                      <span class="trigger-label" aria-hidden="true"><Zap /><span>{trigger}</span></span>
                    {:else if !n.fold && n.id !== MIXER && m.inputs.some((i) => i.port === port)}
                      <span class={["port-label", { shy: !named(n) }]} aria-hidden="true">{#if port === "hit" || port === "flash"}<Zap />{/if}<span>{nameOf(n, port)}</span></span>
                    {/if}
                  </button>
                {/each}
              {/each}
              {#if branched(n.type) && !n.fold}
                {#each exitsOf(n) as o (o.id)}
                  {const r = $derived(socket(graph, n, "out." + o.id))}
                  {const k = $derived(kindAt(graph, n.id, "out." + o.id))}
                  <button
                    class={["socket", "out", lights(n, "out." + o.id, true), { full: graph.cables.some((c) => c.from === n.id && c.rows?.includes(o.id)) }]}
                    data-port={"out." + o.id}
                    data-kind={k}
                    aria-label={o.name + " out of " + title(n)}
                    title={o.name + " · " + (kinds[k as Kind]?.word ?? "")}
                    style:left={r.x + "px"}
                    style:top={r.y + "px"}
                    style:--plug={hues[k] ?? "#8d8f9f"}
                    onpointerdown={(e) => plug(e, n, "out." + o.id)}
                    onkeydown={(e) => e.key === "Enter" && suggest(n.id, "out." + o.id, false, spot(n.id, "out." + o.id), true)}
                  ><span class="port-label left" aria-hidden="true"><span>{o.name}</span></span></button>
                {/each}
              {:else if m.out !== "none"}
                {const q = $derived(socket(graph, n, "out"))}
                <button
                  class={["socket", "out", lights(n, "out", true), { full: graph.cables.some((c) => c.from === n.id) }]}
                  data-port="out"
                  data-kind={kind}
                  aria-label={"Out of " + title(n)}
                  title={"out · " + (kinds[kind as Kind]?.word ?? "takes what is put in")}
                  style:left={q.x + "px"}
                  style:top={q.y + "px"}
                  style:--plug={hues[kind] ?? "#8d8f9f"}
                  onpointerdown={(e) => plug(e, n, "out")}
                  onkeydown={(e) => e.key === "Enter" && suggest(n.id, "out", false, spot(n.id, "out"), true)}
                ></button>
                {#if n.type === "drums" && !n.fold}
                  {#each drumRows as row}
                    {const r = $derived(socket(graph, n, "out." + row))}
                    <button
                      class={["socket", "out", lights(n, "out." + row, true), { full: graph.cables.some((c) => c.from === n.id && c.rows?.includes(row)) }]}
                      data-port={"out." + row}
                      data-kind="rhythm"
                      aria-label={row[0].toUpperCase() + row.slice(1) + " out of " + title(n)}
                      title={row + " · drag it to a picture"}
                      style:left={r.x + "px"}
                      style:top={r.y + "px"}
                      style:--plug={hues.rhythm}
                      onpointerdown={(e) => plug(e, n, "out." + row)}
                      onkeydown={(e) => e.key === "Enter" && suggest(n.id, "out." + row, false, spot(n.id, "out." + row), true)}
                    ></button>
                  {/each}
                {/if}
              {/if}
            </div>
          {/each}
        </div>
        {#snippet instrument(k: Piece, g: Group)}
          {const o = $derived(outside(graph, g))}
          {const hue = $derived(hues[kindOf(graph, o.outs[0] ?? g.members[0])] ?? "#8d8f9f")}
          {#snippet hole(id: string, port: string, label: string)}
            {const q = $derived(through(graph, g, id, port))}
            {const n = $derived(find(graph, id)!)}
            {const back = $derived(port === "out")}
            <button
              class={["socket", { out: back }, lights(n, port, back), { full: back ? graph.cables.some((c) => c.from === id) : inputs(graph, id, port).length > 0 }]}
              data-port={port}
              data-kind={back ? kindOf(graph, id) : plugKind(n, port)}
              aria-label={(back ? "Out of " : label + " into ") + g.name + (back ? " from " + title(n) : "")}
              title={title(n) + " · " + label + (back ? "" : about(n, port))}
              style:left={q.x + "px"}
              style:top={q.y + "px"}
              style:--plug={hues[back ? kindOf(graph, id) : accepts(n, port).length > 1 ? kindOf(graph, id) : accepts(n, port)[0]] ?? "#8d8f9f"}
              onpointerdown={(e) => plug(e, n, port)}
              onkeydown={(e) => e.key === "Enter" && suggest(id, port, !back, spot(id, port), true)}
            >
              {#if !back && moduleOf(n).inputs.some((i) => i.port === port)}<span class="port-label" aria-hidden="true"><span>{title(n)} · {label}</span></span>{/if}
            </button>
          {/snippet}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class={["module", "instrument", { portable: !!g.look, landed: landed === g.id }, { picked: g.members.every((id) => picked.includes(id)), off: g.members.every((id) => find(graph, id)?.off), silent: !awake.some((a) => g.members.some((id) => a.has(id))) }]}
            data-module="instrument"
            style:left={g.x + "px"}
            style:top={g.y + "px"}
            style:width={k.w + "px"}
            style:height={k.h + "px"}
            style:--hue={hue}
            style:--shell={g.look && bodyOf(g.look).shell[0]}
            style:--shade={g.look && bodyOf(g.look).shell[1]}
            style:--print={g.look && bodyOf(g.look).print}
            style:--glass={g.look && bodyOf(g.look).glass}
            style:--dot={g.look && bodyOf(g.look).ink}
            onpointerdown={(e) => carry(e, g, g.members)}
            ondblclick={(e) => {
              if (!(e.target as HTMLElement).closest(".title, .face")) return;
              e.stopPropagation();
              if (g.look && grip) return carryOut(g.id);
              edit(opened(graph, g.id));
            }}
          >
            <div class="title" title={g.look ? "A portable. Double-click to play it" : "An instrument of your own. Double-click to open it"}>
              <span role="heading" aria-level="3">{g.name}</span>
              <small>{g.members.length} modules</small>
            </div>
            <div class="face" style:height={o.face + "px"}><canvas {@attach face(g.id)}></canvas>
              {#if g.look}<svg class="beast" viewBox="0 0 14 10" aria-hidden="true">{#each critterOf(g.look).frames[0] as line, y}{#each [...line] as dot, x}{#if dot === "#"}<rect {x} {y} width="1.04" height="1.04" />{/if}{/each}{/each}</svg>{/if}
            </div>
            {#if o.knobs.length}
              <div class="values" style:height={FOOT + "px"}>
                {#each o.knobs as a (a.node + "/" + a.key)}
                  {const n = $derived(find(graph, a.node)!)}
                  <Readout
                    param={{ ...knob(graph, a)!, label: caption(o.knobs, a) }}
                    value={n.values[a.key]}
                    moved={n.type !== "macro" && inputs(flow, a.node, a.key).some((c) => !c.how)}
                    look={(open) => lookAt(a.node, a.key, open)}
                    looking={inspecting}
                    looked={inspecting && eyed?.id === a.node && eyed.key === a.key}
                    cancel={undone}
                    turned={n.type !== "macro" && !!turnsOf(graph, n, a.key)}
                    pinned={!!n.pins?.includes(a.key)}
                    {begin}
                    {end}
                    change={(v) => values(a.node, { [a.key]: v })}
                    reset={() => (begin(), values(a.node, { [a.key]: copy(moduleOf(n).defaults[a.key]) }), end())}
                  />
                {/each}
              </div>
            {/if}
            <div class="name" aria-hidden="true"><span>{g.name}</span></div>
            {#each o.ins as i (i.node + "/" + i.key)}{@render hole(i.node, i.key, moduleOf(find(graph, i.node)!).inputs.find((a) => a.port === i.key)!.label)}{/each}
            {#each o.knobs.filter((a) => knob(graph, a)?.mod) as i (i.node + "/" + i.key)}{@render hole(i.node, i.key, "move " + knob(graph, i)!.label)}{/each}
            {#each o.outs as id (id)}{@render hole(id, "out", "out")}{/each}
          </div>
        {/snippet}
        <canvas class="over" bind:this={over}></canvas>
        {#if pull}
          {const to = $derived(pull.to && find(graph, pull.back ? pull.to.from : pull.to.to))}
          <div class={["landing", { set: !!to, turned: pull.x > room.w - 300 }]} role="status" style:left={pull.x + "px"} style:top={pull.y + "px"}>
            {#if to && pull.back}<b>{title(to)}</b> into {nameOf(find(graph, pull.node)!, pull.port)}
            {:else if to && to.id === MIXER}into the <b>Mixer</b>
            {:else if to}<b>{triggerOf(to, pull.to!.port) ?? nameOf(to, pull.to!.port)}</b> on {title(to)}
            {:else if pull.no}<b>Not here.</b> {pull.no}
            {:else}Let go here to choose a module{/if}
            {#if pull.to}{const gone = $derived(replaces(graph, pull.to).filter((c) => !pull?.lost || !same(c, pull.lost)))}{#if gone.length}<br /><em>takes the place of {gone.map((c) => title(find(graph, c.from)!)).join(" and ")}</em>{/if}{/if}
          </div>
        {/if}
        {#if slot_}
          <div class={["landing", { set: slot_.ok, turned: slot_.x > room.w - 300 }]} role="status" style:left={slot_.x + "px"} style:top={slot_.y + "px"}>{#if slot_.ok}<b>Let go to put it in the cable.</b> {:else}<b>Not here.</b> {/if}{slot_.text}{#if slot_.lost}<br /><em>{slot_.lost}</em>{/if}</div>
        {/if}
        {#if tidying}
          <div class="planned" role="group" aria-label="Tidy" onpointerdown={(e) => e.stopPropagation()}>
            <p role="status">{#if tidying.moves.length}<strong>{tidying.moves.length} {tidying.moves.length === 1 ? "moves" : "move"}</strong> to where the outlines are{:else}<strong>It is tidy already</strong>{/if}{tidying.stays ? `, ${tidying.stays} pinned ${tidying.stays === 1 ? "stays" : "stay"}` : ""}. Nothing sounds different.</p>
            <div>
              <button aria-pressed={!tidying.ids} onclick={() => planTidy()}>Whole patch</button>
              <button aria-pressed={!!tidying.ids} disabled={chosenLoose < 2 && !tidying.ids} title="Choose two modules or more first" onclick={() => planTidy(picked)}>Only what is chosen</button>
              <span class="grow"></span>
              <button onclick={() => (tidying = undefined)}>Cancel</button>
              <button class="strong" disabled={!tidying.moves.length} onclick={doTidy}>Tidy</button>
            </div>
          </div>
        {/if}
        {#if laying && proposed}
          {const set = $derived(proposed)}
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <div class="sheet laying" role="dialog" tabindex="-1" aria-label={"Put in " + laying.name} {@attach (el) => el.focus()} onpointerdown={(e) => e.stopPropagation()} onkeydown={(e) => { if (e.key !== "Escape") return; e.stopPropagation(); laying = undefined; stage.focus({ preventScroll: true }); }}>
            <strong>{laying.name}</strong>
            <p>Nothing has changed yet. This is how it will be connected.</p>
            {#each set.opens as o, i}
              <label><span>{o.label}</span><select aria-label={"What goes into " + o.label} value={laying.wires[i] ?? ""} onchange={(e) => (laying!.wires[i] = e.currentTarget.value)}><option value="">Leave it open</option>{#each o.choices as c}<option value={c.id}>{c.name}</option>{/each}</select></label>
            {/each}
            {#if set.says.length}<ul>{#each set.says as line}<li>{line}</li>{/each}</ul>{/if}
            <div class="deeds"><button onclick={() => ((laying = undefined), stage.focus({ preventScroll: true }))}>Cancel</button><button class="strong" onclick={() => { const l = laying!, now = set; laying = undefined; putIn(l.name, now, l.dropped); }}>Put it in</button></div>
          </div>
        {/if}
        {#if finding}<Find {graph} go={found} close={() => ((finding = false), stage.focus({ preventScroll: true }))} />{/if}
        {#if marquee}<div class="marquee" style:left={marquee.x + "px"} style:top={marquee.y + "px"} style:width={marquee.w + "px"} style:height={marquee.h + "px"}></div>{/if}
        {#if bar}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="actions" bind:offsetWidth={tray.w} bind:offsetHeight={tray.h} style:left={bar.x + "px"} style:top={bar.y + "px"} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
            {#if wire}
              {const c = $derived(graph.cables.find((k) => wire && same(k, wire)))}
              <button title="Put a module in this cable" onclick={() => wire && splice(wire)}><Plus />Insert</button>
              {#if !inspecting}<button title="See what goes through it" onclick={ask_}><Info />Inspect</button>{/if}
              {#if c}<button title={c.off ? "Let it through again" : "Pause this cable. Its settings are kept"} aria-label={c.off ? "Let it through again" : "Pause this cable"} aria-pressed={!!c.off} onclick={() => setCable(c, { off: c.off ? undefined : true })}>{#if c.off}<Play />{:else}<Pause />{/if}</button>{/if}
              <button title="Pull out this cable" onclick={remove}><Scissors /></button>
            {:else}
              {#if areaChosen}
                {const a = $derived(areaChosen)}
                <button title="Its name, colour and note" onclick={() => inspect({ kind: "group", id: a.id })}><StickyNote />{a.name}</button>
                <button title={a.shut ? "Unfold the group" : "Fold the group together"} aria-label={a.shut ? "Unfold the group" : "Fold the group"} aria-pressed={!!a.shut} onclick={() => reframe(a.id, { shut: a.shut ? undefined : true })}>{#if a.shut}<UnfoldVertical />{:else}<FoldVertical />{/if}</button>
                <button title="Take the frame away. The modules stay" aria-label="Ungroup" onclick={() => reframe(a.id, undefined)}><Ungroup /></button>
              {:else if !inspecting && (chosen.length === 1 || played)}
                <button title="What it does, what moves it and where it leads" onclick={ask_}><Info />{eyed && picked.includes(eyed.id) ? longName(moduleOf(find(graph, eyed.id)!).params.find((k) => k.key === eyed.key)!) : "Inspect"}</button>
              {/if}
              {#if chosen.length === 1 && chosen[0].type === "vShader"}<button title="Open Shader Lab" onclick={() => openLab(chosen[0].id)}><FlaskConical />Open Lab</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "vWorld"}<button title="Step inside" onclick={() => openLab(chosen[0].id)}><Orbit />Open World</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "tone"}<button title="Shape its sound" onclick={() => openLab(chosen[0].id)}><AudioWaveform />Open Lab</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "pads"}<button title="Its pads, its sounds and its pattern" onclick={() => openLab(chosen[0].id)}><Grid3x3 />Open Sampler</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "dub"}<button title="Record over the song, and choose between the takes" onclick={() => openLab(chosen[0].id)}><MicVocal />Open Dub</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "synth"}<button title="Turn it into an instrument of your own that sounds the same, and shape it" onclick={() => openSynth(chosen[0])}><AudioWaveform />Sound Lab</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "rules"}<button title="See and change what it decides" onclick={() => openLab(chosen[0].id)}><Split />Open Lab</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "motionlab"}<button title="See inside, draw in it and change its rules" onclick={() => openLab(chosen[0].id)}><Orbit />Open Lab</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "conduct"}<button title="Choose what there is to conduct with" onclick={() => openLab(chosen[0].id)}><SlidersVertical />Controls</button>{/if}
              {#if chosen.length === 1 && chosen[0].type === "role"}<button title="What a player sees, does and hears back" onclick={() => openLab(chosen[0].id)}><Users />Open Role</button>{/if}
              {#if grip && !played?.look && carries(graph, chosen.map((n) => n.id))}
                <button title="Put it in a case with keys and knobs, to play and to keep" onclick={() => create()}><KeyboardMusic />Portable</button>
              {/if}
              {#if mergeable}
                <button title="Make one instrument of these" onclick={merge}><Boxes />Instrument</button>
              {/if}
              {#if chosen.length > 1 && !areaChosen && !played}<button title="Put a frame with a name round these. Nothing sounds different" onclick={frame}><Frame />Group</button>{/if}
              {#if played}
                {const g = $derived(played)}
                {#if grip && g.look}<button title="Play it" onclick={() => carryOut(g.id)}><KeyboardMusic />Play</button>{/if}
                <button title="Choose knobs" aria-pressed={choosing} onclick={() => (choosing = !choosing)}><SlidersVertical />Knobs</button>
                <button title="Open and work inside" onclick={() => edit(opened(graph, g.id))}><PackageOpen />Open</button>
                <button title="Rename" onclick={() => renameGroup(g)}><Pencil /></button>
                <button title="Take apart" onclick={() => split(g)}><Ungroup /></button>
              {:else if chosen.length === 1}
                {#if moduleOf(chosen[0]).params.length}<button title="Each value, section by section" aria-pressed={tuning} onclick={() => ((tuning = !tuning), (detail = ""))}><SlidersVertical />Values</button>{/if}
                <button title="Rename" onclick={() => rename(chosen[0])}><Pencil /></button>
              {/if}
              {#if trip && rowOfChosen}<button title="Say when it plays" onclick={() => arrangeThis(rowOfChosen)}><ChartGantt />Arrange</button>{/if}
              <button title={chosen.every((n) => n.still) ? "Tidy may move it again" : "Pin its place, so that Tidy leaves it there"} aria-label="Pin its place" aria-pressed={chosen.every((n) => n.still)} onclick={() => pin(picked)}><Pin /></button>
              <button title="Mutate" onclick={() => mutate(picked)}><Dices /></button>
              <button title={chosen.every((n) => n.lock) ? "Unlock" : "Lock against mutation"} aria-pressed={chosen.every((n) => n.lock)} onclick={() => { const on = !chosen.every((n) => n.lock); tweak(picked, () => ({ lock: on })); }}>
                {#if chosen.every((n) => n.lock)}<Lock />{:else}<LockOpen />{/if}
              </button>
              <button title="Bypass" aria-pressed={chosen.every((n) => n.off)} onclick={() => { const on = !chosen.every((n) => n.off); tweak(picked, () => ({ off: on })); }}><Power /></button>
              {#if !played}<button title="Fold" aria-pressed={chosen.every((n) => n.fold)} onclick={() => { const on = !chosen.every((n) => n.fold); tweak(picked, () => ({ fold: on })); }}><ChevronsDownUp /></button>{/if}
              {#if swaps && chosen.length === 1 && !fixedIn(graph, { id: chosen[0].id })}<button title="Hear other things in its place before you choose one" onclick={() => swapThis({ id: chosen[0].id })}><ArrowLeftRight />Swap</button>{/if}
              <button title="Duplicate" onclick={() => paste(inside(picked))}><CopyPlus /></button>
              <button title="Keep it in the library" onclick={store}><Save /></button>
              <button title="Delete" onclick={remove}><Trash2 /></button>
            {/if}
          </div>
        {/if}
        {#if played && choosing && bar}
          {const g = $derived(played)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="knobs" role="group" aria-label={"Knobs on " + g.name} style:left={Math.max(12, Math.min(room.w - 292, (g.x + outside(graph, g).w) * view.z + view.x + 14)) + "px"} style:top={Math.max(12, Math.min(room.h - 330, g.y * view.z + view.y)) + "px"} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
            <header><strong>Knobs to play</strong><button title="Done" onclick={() => (choosing = false)}><X /></button></header>
            <div>
              {#each candidates(g) as c (c.n.id)}
                <small>{title(c.n)}</small>
                <p>
                  {#each c.keys as key}
                    <button aria-pressed={isKnob(g, { node: c.n.id, key })} onclick={() => toggleKnob(g, { node: c.n.id, key })}>{c.n.type === "macro" ? "amount" : knob(graph, { node: c.n.id, key })!.label}</button>
                  {/each}
                </p>
              {/each}
            </div>
          </div>
        {/if}
        {#if wire && bar && !pull && !inspecting}
          {const c = $derived(graph.cables.find((k) => wire && same(k, wire)))}
          {#if c && (c.how || kitted(c) || gives(graph, c) === "mod")}
            <div class="sheet cable" style:left={besideOf(c).x + "px"} style:top={besideOf(c).y + "px"}>
              <Wire {graph} {c} {begin} {end} set={(change) => setCable(c, change)} close={() => (wire = undefined)} />
            </div>
          {/if}
        {/if}
        {#if detail && find(graph, detail)}
          {const active = $derived(find(graph, detail)!)}
          {const key = $derived(arpContext(graph, active).key)}
          <div class="sheet deep" style:--hue={hues[kindOf(graph, active.id)] ?? "var(--accent)"}>
            {#key detail}
              <Detail
                n={active}
                {graph}
                scale={scales[key.mode]}
                root={key.root}
                place={() => (clock.status === "Playing" ? songTime() : -1)}
                {begin}
                {end}
                change={(delta) => (before ? values(active.id, delta) : (begin(), values(active.id, delta), end()))}
                depth={(c, x) => (before ? show : edit)({ ...graph, cables: graph.cables.map((k) => (same(k, c) ? { ...k, depth: x } : k)) })}
                accent={artAccent}
                close={() => (detail = "")}
                separate={(rows, how) => separate(active.id, rows, how)}
                divide={(note) => apartFrom(active.id, note)}
                strike={(row) => hitWith(active.id, row)}
              />
            {/key}
          </div>
        {/if}
        {#if tuning && chosen.length === 1 && !played && !pull && moduleOf(chosen[0]).params.length}
          {const n = $derived(chosen[0])}
          {const s = $derived(size(graph, n))}
          <div class="sheet" style:--hue={hues[kindOf(graph, n.id)] ?? "var(--ink)"} style:left={sheetX(n.x * view.z + view.x, s.w * view.z) + "px"} style:top={Math.max(12, Math.min(room.h - 400, n.y * view.z + view.y)) + "px"}>
            <Sheet
              {graph}
              node={n}
              {here}
              looks={pictures}
              {begin}
              {end}
              set={(change) => show({ ...graph, nodes: graph.nodes.map((k) => (k.id === n.id ? { ...k, ...change } : k)) })}
              change={(key, v) => values(n.id, { [key]: v })}
              reset={(key) => (begin(), values(n.id, { [key]: copy(moduleOf(n).defaults[key]) }), end())}
              grow={addSection}
              close={() => (tuning = false)}
              cancel={undone}
              ask={(key) => inspect({ kind: "value", id: n.id, key })}
            />
          </div>
        {/if}
        {#if graph.cables.length === 0}<p class="hint">Double-click, or press and hold, to add a module. Then drag from one socket to another.</p>{/if}
        {#if mapped}<canvas class="map" aria-label="Overview. Press to go there" bind:this={map} onpointerdown={travelTo}></canvas>{/if}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class={["mapbar", { alone: !mapped }]} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
          <button title={mapped ? "Hide the overview" : "Show the overview"} aria-label={mapped ? "Hide the overview" : "Show the overview"} aria-pressed={mapped} onclick={() => showMap(!mapped)}><MapIcon /></button>
          {#if earlier}<button title="Back to the view before (0)" aria-label="Back to the view before" onclick={lookBack}><History /></button>{/if}
          <button title={chosen.length ? "Fit what is chosen (F)" : "Fit everything (F)"} aria-label={chosen.length ? "Fit what is chosen" : "Fit everything"} onclick={() => fit(true, picked)}><Focus /></button>
          <button class="percent" title="Actual size" onclick={() => zoom(1 / view.z)}>{Math.round(view.z * 100)}%</button>
        </div>
        {#if ask}
          <Palette
            x={ask.x}
            y={ask.y}
            offer={(type) => (type !== "screen" || !pictured(graph)) && (type !== "master" || !graph.nodes.some((n) => n.type === "master")) && ask!.offer(type)}
            lead={ask.lead}
            heading={ask.heading}
            says={ask.says}
            ways={ask.of ? ways(graph, ask.of.node, ask.of.port, ask.of.back) : []}
            there={ask.of ? there(ask.of) : []}
            take={link_}
            look={(w) => ((ask = undefined), inspect({ kind: "cable", c: w.c }))}
            loosen={(w) => edit(without(graph, w.c))}
            why={ask.heading ? (type) => refused(type) : undefined}
            step={ask.step}
            into={(port) => choose(ask!.step!.node.type, port)}
            undo={() => (ask = ask?.moving ? undefined : ask && { ...ask, step: undefined })}
            {hues}
            {blocks}
            {choose}
            {ready}
            see={(s) => ready(s, withSight)}
            cases={grip && !ask.heading ? [...shelf().map((it) => ({ name: it.name, blurb: "A portable from your shelf", it })), ...factory.map((k) => ({ blurb: k.blurb, it: k.make() })).map((k) => ({ ...k, name: k.it.name }))] : []}
            carry={(it) => setDown(it, ask!.from)}
            insert={(b) => {
              const at = ask!.at,
                first = (b as Block).groups?.[0] ?? b.nodes[0];
              ask = undefined;
              paste(b as Block, at.x - first.x, at.y - first.y);
            }}
            forget={(b) => keep(blocks.filter((k) => k !== b))}
            close={() => (ask = undefined)}
          />
        {/if}
        {#if detached}
          <div class="banner" role="alert">
            <p><strong>The code has been edited by hand.</strong> It plays as written, but this patch no longer describes it.</p>
            <button onclick={leave}>Stay with the code</button>
            <button class="strong" onclick={() => { seen = ""; made = compile(graph, heading()); send({ ...copy(graph), code: made.code }).then((ok) => { if (ok) seen = made.code; }); }}>Go back to the patch</button>
          </div>
        {:else if notice}
          <div class="banner" role="status"><p>{notice}</p></div>
        {:else if error}
          <div class="banner" role="alert"><p>{error}</p></div>
        {/if}
      </div>
      {#if cased && carrying && grip}
        {@render casing()}
      {:else if tabled && grip && read_ === p.id}
        {#key p.id}
        <Desk {graph} {grip} edit={(next) => (before ? show(next) : edit(next))} turn={values} {begin} {end}
          at={(d) => link.actual(d.node, d.key) ?? turnedTo(d)} time={songTime} loud={loudOf} status={clock.status}
          undoable={past.length > 0} redoable={future.length > 0} undo={() => back("past")} redo={() => back("future")}
          look={graph.desk?.look} keep={lookFrom} open={(id) => carryOut(id)} attempt={(it) => carryOut("", it)} create={() => create([])} resume={(d) => carryOut("", d.it, { born: true, view: d.view })} put={deskPut} toPanel={ontoPanel}
          inside={(id) => { edit(opened(graph, id)); visiting = id; onPatch?.(); requestAnimationFrame(() => fit()); }}
          panic={() => (grip.panic(), halt?.())} {hues} />
        {/key}
      {:else if inLab?.type === "vWorld" && editors.here.vWorld}
        {const n = $derived(inLab), WorldView = editors.here.vWorld}
        {#key n.id}
          <WorldView
            id={n.id}
            world={n.values.world}
            values={n.values}
            {driven}
            struckBy={Object.fromEntries(triggers(n.values.world).map((t) => [t.port, inputs(graph, n.id, t.port).map((c) => title(find(graph, c.from)!) + (c.rows ? " (" + rowNames(graph, c) + ")" : "")).join(" and ")]))}
            fed={inputs(graph, n.id).map((c) => c.port)}
            models={models.names}
            status={clock.status}
            {frozen}
            sections={graph.sections}
            resting={covered || !visible}
            undoable={undoes(past)}
            redoable={undoes(future)}
            set={(next) => show(reshaped(graph, n.id, next))}
            turn={(more) => values(n.id, more)}
            {begin}
            {end}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            freeze={() => (frozen = !frozen)}
            restart={() => restarts.set(n.id, (restarts.get(n.id) ?? 0) + 1)}
            strike={(port) => knock(n.id, port)}
            sends={(thing) => sendOut(n.id, thing)}
            sentTo={(thing) => graph.nodes.filter((k) => (k.type === "landings" || k.type === "motion") && k.values.source === thing && inputs(graph, k.id, "world").some((c) => c.from === n.id)).map(title)}
            chooseModel={modelFile}
            {dropModel}
          />
        {/key}
      {:else if inLab?.type === "tone" && editors.here.tone}
        {const n = $derived(inLab), SoundLab = editors.here.tone}
        {#key n.id}
          <SoundLab
            voice={n.values.voice}
            values={n.values}
            key={graph.key}
            {driven}
            status={clock.status}
            undoable={undoes(past)}
            redoable={undoes(future)}
            compared={!!hearing_}
            set={(next) => show(reshaped(graph, n.id, next))}
            put={(next) => show(reshaped({ ...graph, nodes: graph.nodes.map((k) => (k.id === n.id ? { ...k, values: { octave: k.values.octave } } : k)) }, n.id, next))}
            turn={(key, v) => values(n.id, { [key]: v })}
            {begin}
            {end}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            compare={hearAs}
            at={(key) => {
              const a = moduleOf(n).params.find((k) => k.key === key),
                cycle = clock.status === "Stopped" ? 0 : cycleNow();
              return a ? Number(current(n, a, cycle, where(cycle)?.at ?? 0)) : 0;
            }}
            events={() => {
              const cycle = clock.status === "Stopped" ? -1 : cycleNow();
              const on = cycle >= 0 && soundsAt(n.id, cycle);
              return { now: on ? cycle : -1, list: on ? live.around(n.id, cycle) : [] };
            }}
            orbits={() => inputs(graph, MIXER).flatMap((c, i) => (outlet(graph, n.id) === c.from ? [i + 1] : []))}
            time={() => ({ cycle: clock.status === "Stopped" ? 0 : cycleNow(), cps: repl.scheduler.cps || 0.5 })}
          />
        {/key}
      {:else if inLab?.type === "dub" && editors.here.dub}
        {const n = $derived(inLab), DubView = editors.here.dub}
        {#key n.id}
          <DubView
            dub={n.values.dub as Dub}
            name={title(n)}
            level={n.values.level}
            key={graph.key}
            parts={graph.sections.map((s, i) => ({ name: s.name, length: s.length, start: graph.sections.slice(0, i).reduce((a, k) => a + k.length, 0) }))}
            {driven}
            status={clock.status}
            undoable={undoes(past)}
            redoable={undoes(future)}
            set={(dub) => values(n.id, { dub })}
            turn={(key, v) => values(n.id, { [key]: v })}
            {begin}
            {end}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            place={() => (clock.status === "Playing" ? songTime() : -1)}
            cps={() => p.bpm / 240}
            lead={(from) => !!trip?.lead(from)}
            play={() => trip?.play()}
            go={(from) => void trip?.go(from, null, "Jump")}
            halt={() => halt?.()}
            another={addDub}
            renewed={(s) => renewed(s)}
          />
        {/key}
      {:else if inLab?.type === "pads" && editors.here.pads}
        {const n = $derived(inLab), SamplerView = editors.here.pads}
        {#key n.id}
          <SamplerView
            kit={n.values.kit as Kit}
            name={title(n)}
            lead={n.values.lead}
            level={n.values.level}
            tune={n.values.tune}
            {driven}
            status={clock.status}
            undoable={undoes(past)}
            redoable={undoes(future)}
            set={(kit) => values(n.id, { kit })}
            turn={(key, v) => values(n.id, { [key]: v })}
            {begin}
            {end}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            place={() => (clock.status === "Playing" ? songTime() : -1)}
            time={() => ({ cps: repl?.scheduler?.cps || 0.5 })}
            events={() => {
              const cycle = clock.status === "Stopped" ? -1 : cycleNow();
              const on = cycle >= 0 && soundsAt(n.id, cycle);
              return { now: on ? cycle : -1, list: on ? live.around(n.id, cycle) : [] };
            }}
            renewed={(s) => renewed(s)}
          />
        {/key}
      {:else if inLab?.type === "rules" && editors.here.rules}
        {const n = $derived(inLab), LogicLab = editors.here.rules}
        {#key n.id}
          <LogicLab
            rules={n.values.rules}
            values={n.values}
            steps={countedIn(n.id)}
            {driven}
            fed={inputs(graph, n.id).map((c) => c.port)}
            listens={{ drums: inputs(graph, n.id, "heard").some((c) => find(graph, c.from)?.type === "drums"), name: inputs(graph, n.id, "heard").map((c) => title(find(graph, c.from)!)).join(" and "), live: inputs(graph, n.id, "heard").some((c) => wild(c.from)) }}
            status={clock.status}
            undoable={undoes(past)}
            redoable={undoes(future)}
            set={(next) => show(reshaped(graph, n.id, next))}
            load={(next) => show(reshaped({ ...graph, nodes: graph.nodes.map((k) => (k.id === n.id ? { ...k, values: { seed: k.values.seed, control: k.values.control, drum: k.values.drum } } : k)) }, n.id, next))}
            turn={(more) => values(n.id, more)}
            {begin}
            {end}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            told={(bar) => live.told(n.id, bar)}
            here={songTime}
            keep={(from, notes) => keepBars(n, from, notes)}
          />
        {/key}
      {:else if inLab?.type === "motionlab" && editors.here.motionlab}
        {const n = $derived(inLab), MotionLab = editors.here.motionlab}
        {#key n.id}
          <MotionLab
            id={n.id}
            m={n.values.machine}
            values={n.values}
            key={[graph.key.root, graph.key.mode]}
            sections={graph.sections.map((s) => s.length)}
            cps={() => repl.scheduler.cps || p.bpm / 240}
            song={songTime}
            playing={clock.status === "Playing"}
            connected={heardOf(graph, n.id)}
            {driven}
            undoable={undoes(past) || past.length > entered}
            redoable={undoes(future) || (future.length > 0 && past.length >= entered)}
            set={(next) => show(reshaped(graph, n.id, next))}
            turn={(more) => values(n.id, more)}
            {begin}
            {end}
            undo={() => (undoes(past) || past.length > entered) && back("past")}
            redo={() => future.length > 0 && past.length >= entered && back("future")}
            close={closeLab}
            voice={(only) => edit(voiced(graph, n.id, only).patch)}
            keepBars={(o, from, bars, notes) => keepPassage(n, o, from, bars, notes)}
            pieces={link.pieces?.() ?? []}
            keepPiece={(it) => void link.keep?.("mechanism", copy(it), it.name)}
            keepAll={() => { const it = machineOf(n); void link.keep?.(it.kind, copy(it.data), it.name); }}
          />
        {/key}
      {:else if inLab?.type === "role" && editors.here.role}
        {const n = $derived(inLab), RoleLab = editors.here.role}
        {#key n.id}
          <RoleLab
            id={n.id}
            role={n.values.role}
            set={(next) => show(reshaped(graph, n.id, next))}
            {begin}
            {end}
            undo={() => (undoes(past) || past.length > entered) && back("past")}
            redo={() => future.length > 0 && past.length >= entered && back("future")}
            undoable={undoes(past) || past.length > entered}
            redoable={undoes(future) || (future.length > 0 && past.length >= entered)}
            close={closeLab}
            targets={leadsTo(n)}
            worlds={graph.cables.filter((c) => c.from === n.id && c.port === "people").flatMap((c) => { const k = find(graph, c.to); return k?.type === "motionlab" ? [{ id: k.id, machine: k.values.machine }] : []; })}
            {answers}
            time={songNow}
            playing={clock.status === "Playing"}
            play={() => link.play?.()}
            connect={(exit) => { closeLab(); picked = [n.id]; fit(true, [n.id, ...graph.cables.filter((c) => c.from === n.id && c.rows?.includes(exit)).map((c) => c.to)]); }}
          />
        {/key}
      {:else if inLab?.type === "conduct" && editors.here.conduct}
        {const n = $derived(inLab), ConductLab = editors.here.conduct}
        {#key n.id}
          <ConductLab
            conduct={n.values.conduct}
            set={(next) => show(reshaped(graph, n.id, next))}
            {begin}
            {end}
            undo={() => (undoes(past) || past.length > entered) && back("past")}
            redo={() => future.length > 0 && past.length >= entered && back("future")}
            undoable={undoes(past) || past.length > entered}
            redoable={undoes(future) || (future.length > 0 && past.length >= entered)}
            close={closeLab}
            targets={leadsTo(n)}
            connect={(exit) => { closeLab(); picked = [n.id]; fit(true, [n.id, ...graph.cables.filter((c) => c.from === n.id && c.rows?.includes(exit)).map((c) => c.to)]); }}
          />
        {/key}
      {:else if inLab?.type === "vShader" && editors.here.vShader}
        {const n = $derived(inLab), LabView = editors.here.vShader}
        {#key n.id}
          <LabView
            id={n.id}
            lab={n.values.lab}
            values={n.values}
            {driven}
            fed={inputs(graph, n.id).map((c) => c.port)}
            images={[...photos.names, ...clips.names]}
            camera={camera.on ? "Turn off the camera" : camera.waiting ? "Waiting for the camera…" : "Turn on the camera"}
            playing={clock.status === "Playing"}
            resting={covered || !visible}
            undoable={undoes(past)}
            redoable={undoes(future)}
            set={(next) => show(reshaped(graph, n.id, next))}
            turn={(key, v) => values(n.id, { [key]: v })}
            {begin}
            {end}
            typed={typedIn}
            undo={() => undoes(past) && back("past")}
            redo={() => undoes(future) && back("future")}
            close={closeLab}
            turnCamera={shootCamera}
            chooseImage={labImage}
          />
        {/key}
      {:else if inLab}
        <div class="fetching" role="status">
          {#if editors.missing(inLab.type)}
            <p>This editor could not be fetched. Is there a connection? Your patch is as it was.</p>
            {#if editors.missing(inLab.type) > 1}<button onclick={() => location.reload()}>Load Phase again</button>
            {:else}<button onclick={() => void fetchEditor(inLab!.type)}>Try again</button>{/if}
          {/if}
          <button onclick={closeLab}>Back to the patch</button>
        </div>
      {/if}
      {#if inspecting && visible && !cased && !tabled && !inLab}
        <Inspector {graph} spot={spotted} held={held_} trail={trail.filter((k) => alive(k) && !alike(k, spotted)).length} {here} looks={pictures} {api} />
      {/if}
      {#if drawer}
        {const out = $derived(exported())}
        <aside class="drawer">
          <div class="head">
            <strong>Strudel</strong><span class="grow"></span>
            <button title="Copy code" onclick={() => navigator.clipboard.writeText(out.code).then(() => { copied = true; setTimeout(() => (copied = false), 1400); })}><Copy />{copied ? "Copied" : "Copy"}</button>
            <button title="Save as .strudel" onclick={out.save}><Download /></button>
            <a title="Open in strudel.cc" href={out.link()} target="_blank" rel="noreferrer"><ExternalLink /></a>
            <button title="Close code" onclick={() => (drawer = false)}><X /></button>
          </div>
          <pre>{out.code}</pre>
          <p>
            {#if graph.nodes.some((n) => ((n.type === "own" || n.type === "chop") && n.values.sound) || (n.type === "pads" && soundsIn(n.values.kit).some((s) => s.startsWith("own_"))) || (n.type === "dub" && n.values.dub.takes.length))}
              This is all that plays. <b>Your own sounds are only in this browser, so load them with samples() anywhere else.</b>
            {:else}This is all that plays, and it needs nothing from Phase.{/if}
            {#if pictured(graph) || graph.nodes.some((n) => painters[n.type])}<b>The picture is not in the code.</b>{/if}
            {#if Object.values(p.controls.fx).some((f) => Object.keys(f).length)}<b>The FX you set on LIVE are not in the code.</b>{/if}
          </p>
        </aside>
      {/if}
    </div>
    {#if drawn && trip}
      <div class="timeline" style:height={Math.max(150, Math.min(bench.tall, 900)) + "px"}>
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
        <div class="sill" role="separator" aria-orientation="horizontal" aria-label="Height of Arrange" aria-valuenow={bench.tall} tabindex="0"
          onpointerdown={(e) => { const was = bench.tall; drag(e, (_, dy) => (bench.tall = Math.max(150, Math.min(innerHeight * 0.72, was - dy)))); }}
          onkeydown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") (e.preventDefault(), e.stopPropagation(), (bench.tall = Math.max(150, Math.min(innerHeight * 0.72, bench.tall + (e.key === "ArrowUp" ? 24 : -24))))); }}></div>
        {#key p.id}<Arranger hold={holding_} {trip} project={p.id} close={() => (bench.open = false)} />{/key}
      </div>
    {/if}
  </section>
{/if}
{#if staged && !sub && p.patch}
  {#await import("$lib/shared/Stage.svelte") then { default: Stage }}
    <Stage
      name={p.name}
      time={songNow}
      playing={clock.status === "Playing"}
      play={() => link.play?.()}
      close={() => (staged = false)}
      keepBars={(id, o, from, bars, notes) => { const n = find(graph, id); if (n) keepPassage(n, o, from, bars, notes); }}
      {keepMoves}
      {keepWorld}
      bpm={p.bpm}
      keepConduct={graph.nodes.some((n) => n.type === "conduct" && !n.off) ? keepConduct : undefined}
      openConduct={() => { staged = false; onPatch?.(); const n = graph.nodes.find((k) => k.type === "conduct"); if (n) openLab(n.id); else tell("Add a Conduct module from People, and connect its controls to what they should change."); }}
      openLab={(id) => { staged = false; onPatch?.(); openLab(id); }}
      openRole={(id) => { staged = false; onPatch?.(); openLab(id); }}
      pictured={!!painted(graph)}
      invite={link.room?.()}
      ask={() => link.ask?.()}
    />
  {/await}
{/if}

<style>
  .sheet.laying {
    position: absolute;
    color: var(--ink);
    background: var(--panel);
    border: 2px solid var(--ink);
    outline: none;
    left: 50%;
    top: 14px;
    width: min(380px, calc(100% - 24px));
    max-height: calc(100% - 28px);
    padding: 16px;
    transform: translateX(-50%);
    display: grid;
    gap: 10px;
    overflow: auto;
    z-index: 9;
    font: 13px/1.5 var(--ui);
  }
  .laying strong {
    font: 750 18px/1.2 var(--display);
  }
  .laying label {
    display: grid;
    gap: 4px;
    color: var(--sub);
  }
  .laying select {
    min-height: 40px;
    padding: 0 8px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--edge);
    font: 14px var(--ui);
  }
  .laying ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0 0 0 16px;
    list-style: square;
    color: var(--soft);
  }
  .laying .deeds {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .laying .deeds button {
    min-height: 42px;
    padding: 0 16px;
    border: 1px solid var(--edge);
  }
  .laying .deeds .strong {
    color: var(--bg);
    background: var(--ink);
  }
  .timeline {
    position: relative;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    max-height: 72%;
    border-top: 1px solid var(--edge);
  }
  .sill {
    position: absolute;
    top: -7px;
    left: 0;
    right: 0;
    height: 14px;
    z-index: 20;
    cursor: ns-resize;
    touch-action: none;
  }
  .sill::after {
    content: "";
    position: absolute;
    left: calc(50% - 22px);
    top: 5px;
    width: 44px;
    height: 3px;
    background: var(--sub);
  }
  .patch,
  .welcome {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .patch {
    position: relative;
  }
  .patch[hidden],
  .welcome[hidden] {
    display: none;
  }
  .tools[hidden] {
    display: none;
  }
  .tools {
    display: flex;
    align-items: center;
    gap: 2px;
    height: 42px;
    padding-right: 6px;
    flex-shrink: 0;
    font: 12px var(--ui);
    position: relative;
    background: var(--panel);
    border-bottom: 1px solid var(--line);
  }
  .tools button {
    font: 12px var(--ui);
    padding: 7px 8px;
    border-radius: var(--nook);
  }
  .tools .add {
    color: var(--ink);
    height: 100%;
    padding: 0 20px 0 16px;
    font-weight: 600;
    border-right: 1px solid var(--line);
    margin-right: 6px;
  }
  .tools .add:hover {
    color: var(--bg);
    background: var(--ink);
  }
  .tools label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .tools select {
    background-color: transparent;
    border: 1px solid var(--edge);
    padding: 5px 24px 5px 8px;
    font: 12px var(--ui);
  }
  .gap {
    width: 12px;
    flex-shrink: 0;
  }
  .amount {
    width: 56px;
  }
  .chosen,
  .slots .chosen,
  .chosen:hover:hover {
    color: var(--bg);
    background: var(--ink);
  }
  .versions {
    margin-left: 14px;
  }
  .slots {
    display: flex;
    margin-left: 6px;
    border: 1px solid var(--edge);
  }
  .slots button {
    padding: 5px 9px;
    border-radius: 0;
    color: var(--faint);
  }
  .slots .full {
    color: var(--ink);
  }
  .queued {
    color: var(--accent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .desk {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    overflow: hidden;
  }
  .stage {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    touch-action: none;
    outline: none;
    cursor: grab;
    background-color: var(--bg);
    background-image: linear-gradient(90deg, #ffffff0b 1px, transparent 1px), linear-gradient(#ffffff0b 1px, transparent 1px);
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .stage:active {
    cursor: grabbing;
  }
  .stage.marking {
    cursor: crosshair;
  }
  .world {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    transform-origin: 0 0;
  }
  .over {
    pointer-events: none;
    z-index: 4;
  }
  .module {
    position: absolute;
    /* The code module shares its name with the code panel, which clips. */
    overflow: visible;
    background: var(--panel);
    box-shadow: 0 0 0 1px var(--line);
    cursor: default;
  }
  .module.picked {
    z-index: 2;
    box-shadow:
      0 0 0 2px var(--bg),
      0 0 0 5px var(--ink);
  }
  .module.silent .face {
    opacity: 0.62;
  }
  .module.off .face {
    opacity: 0.25;
  }
  /* A group: a frame with a name, a colour and a note. It is only to see by. */
  .area {
    position: absolute;
    border: 1.5px solid color-mix(in srgb, var(--tint) 60%, transparent);
    background: color-mix(in srgb, var(--tint) 9%, transparent);
    pointer-events: none;
  }
  .area.picked {
    border-color: var(--tint);
  }
  .area .head {
    pointer-events: auto;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    height: 32px;
    padding-left: 10px;
    color: var(--ink);
    cursor: move;
    touch-action: none;
  }
  .area strong {
    font: 750 14px var(--display);
    font-size: clamp(14px, calc(12px / var(--z)), 30px);
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .area .head button {
    padding: 8px;
  }
  .area p {
    margin: 0;
    padding: 0 10px;
    font: 13px/20px var(--ui);
    color: var(--sub);
    white-space: pre-wrap;
    overflow: hidden;
  }
  .shutarea {
    background: color-mix(in srgb, var(--tint) 14%, var(--panel));
    box-shadow: 0 0 0 1.5px var(--tint);
  }
  .shutarea .unfold {
    margin-left: auto;
    padding: 6px;
    color: inherit;
  }
  .shutarea .port-label {
    max-width: 92px;
    overflow: hidden;
    font-size: 11px;
  }
  .port-label.left {
    left: auto;
    right: calc(50% + 8px);
  }
  .ghost {
    position: absolute;
    z-index: 3;
    border: 2px dashed var(--ink);
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    pointer-events: none;
  }
  .ghost span {
    font: 600 12px var(--ui);
    font-size: clamp(12px, calc(11px / var(--z)), 26px);
    padding: 2px 6px;
    color: var(--ink);
  }
  .planned {
    position: absolute;
    z-index: 7;
    left: 50%;
    top: 12px;
    width: min(430px, calc(100% - 24px));
    transform: translateX(-50%);
    padding: 10px 12px;
    background: var(--panel);
    border: 2px solid var(--ink);
    font: 12px/1.5 var(--ui);
    cursor: default;
  }
  .planned p {
    margin: 0 0 8px;
    color: var(--sub);
  }
  .planned strong {
    color: var(--ink);
  }
  .planned div {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .planned button {
    padding: 8px 10px;
    border: 1px solid var(--edge);
    font: 12px var(--ui);
    color: var(--ink);
  }
  .planned button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  .planned .strong {
    font-weight: 650;
    border-color: var(--ink);
  }
  .landing em {
    font-style: normal;
    color: var(--warn);
  }
  /* What goes in a socket has a shape of its own, for those who do not see the colour. */
  .socket[data-kind="rhythm"]:before {
    border-radius: 0;
  }
  .socket[data-kind="notes"]:before {
    border-radius: 0;
    rotate: 45deg;
  }
  .socket[data-kind="image"]:before {
    border-radius: 0;
    width: 13px;
    height: 7px;
  }
  .socket[data-kind="sound"]:before {
    outline: 1px solid color-mix(in srgb, var(--plug) 55%, transparent);
    outline-offset: 2px;
  }
  .frame {
    position: absolute;
    border: 1px dashed var(--edge);
    background: color-mix(in srgb, var(--accent) 4%, transparent);
    pointer-events: none;
  }
  .frame button {
    pointer-events: auto;
    font: 500 12px var(--ui);
    font-size: max(12px, calc(11px / var(--z)));
    padding: 4px 10px;
    color: var(--accent);
  }
  .instrument {
    background: color-mix(in srgb, var(--hue) 5%, var(--panel));
  }
  .instrument .face {
    cursor: move;
  }
  .stage.holding {
    box-shadow: inset 0 0 0 3px var(--accent);
  }
  .landed {
    animation: land 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  @keyframes land {
    from {
      scale: 1.12;
      translate: 0 -18px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .landed {
      animation: none;
    }
  }
  /* A portable is in its own case here as well. */
  .portable {
    color: var(--print);
    border-radius: 14px;
    background: linear-gradient(170deg, var(--shell), var(--shade));
    box-shadow: inset 0 2px 0 #ffffff70, 0 5px 0 color-mix(in srgb, var(--shade) 50%, black);
  }
  .portable.picked {
    box-shadow: inset 0 2px 0 #ffffff70, 0 0 0 2px var(--bg), 0 0 0 5px var(--ink);
  }
  .portable .title,
  .portable .title :is(span, small) {
    color: var(--print);
    background: none;
    border: 0;
  }
  .portable .face {
    background: none;
    padding: 0;
  }
  .portable .face canvas {
    border-radius: 7px;
    background: var(--glass);
    box-shadow: 0 0 0 3px #08080a;
    left: 26px;
    top: 5px;
    width: calc(100% - 52px);
    height: calc(100% - 12px);
  }
  .portable .beast {
    position: absolute;
    left: 38px;
    bottom: 16px;
    width: 46px;
    fill: var(--dot);
    pointer-events: none;
  }
  .portable .values {
    border-color: color-mix(in srgb, var(--print) 25%, transparent);
    background: none;
    --ink: var(--print);
    --sub: var(--print);
    --soft: var(--print);
    --line: color-mix(in srgb, var(--print) 25%, transparent);
  }
  .knobs {
    position: absolute;
    z-index: 5;
    width: 280px;
    background: var(--panel);
    border: 2px solid var(--ink);

    font: 12px var(--ui);
    cursor: default;
  }
  .knobs header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: auto;
    padding: 6px 6px 6px 12px;
    border-bottom: 1px solid var(--line);
  }
  .knobs > div {
    max-height: 270px;
    overflow: auto;
    padding: 4px 12px 12px;
    touch-action: pan-y;
  }
  .knobs small {
    display: block;
    margin: 10px 0 5px;
    color: var(--sub);
  }
  .knobs p {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .knobs p button {
    font: 12px var(--ui);
    padding: 6px 9px;
    border: 1px solid var(--edge);
  }
  .knobs p button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  .sheet {
    position: absolute;
    z-index: 6;
    width: 372px;
    max-width: calc(100% - 24px);
  }
  .choice {
    position: absolute;
    inset: auto 0 0;
    height: 32px;
    display: flex;
    border-top: 1px solid var(--line);
    background: var(--panel);
    cursor: default;
  }
  .choice .motion-limit {
    position: absolute;
    bottom: 36px;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    height: 28px;
    background: var(--panel);
    border: 1px solid var(--accent);
    color: var(--accent);
    gap: 6px;
  }
  .choice select {
    flex: 1;
    min-width: 0;
    background-color: transparent;
    font: 12px var(--ui);
    padding: 0 24px 0 10px;
  }
  .choice input,
  .own-picture {
    flex: 1;
    min-width: 0;
    align-self: center;
    background: none;
    color: var(--ink);
    outline: none;
    font: 12px var(--ui);
    padding: 0 10px;
  }
  .choice button {
    font: 12px var(--ui);
    padding: 0 10px;
    border-left: 1px solid var(--line);
  }
  .far .choice {
    visibility: hidden;
  }
  .detail {
    margin-left: auto;
    font: 11px var(--ui);
    color: inherit;
    border: 1px solid currentColor;
    padding: 1px 6px;
    background: transparent;
  }
  .detail:hover {
    background: var(--ink);
    color: var(--bg);
  }
  .sheet.cable {
    width: 300px;
  }
  .drums .title {
    padding-right: 22px;
  }
  .sheet.deep {
    width: 420px;
    top: 12px;
    right: 12px;
    max-height: calc(100% - 24px);
    display: flex;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 28px;
    padding: 0 10px;
    font: 750 15px var(--display);
    cursor: move;
    touch-action: none;
    /* The faceplate: a strip of colour while it sounds. */
    color: #08080a;
    background: var(--hue);
  }
  .silent .title,
  .off .title {
    color: var(--hue);
    background: color-mix(in srgb, var(--hue) 20%, var(--panel));
  }
  .title span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title .own {
    flex: 0 1 auto;
    min-width: 0;
    width: auto;
    height: 20px;
    padding: 0 6px;
    overflow: hidden;
    white-space: nowrap;
    font: 600 11px var(--mono);
    color: inherit;
    background: #0003;
  }
  .title small {
    font: 10px var(--mono);
    color: inherit;
    margin-left: auto;
  }
  .title :global(svg) {
    width: 11px;
    height: 11px;
    color: inherit;
    margin-left: auto;
  }
  .face {
    position: relative;
    touch-action: none;
    cursor: crosshair;
    overflow: hidden;
  }
  .meters {
    pointer-events: none;
    z-index: 1;
  }
  .values {
    display: flex;
    border-top: 1px solid var(--line);
  }
  textarea {
    position: absolute;
    inset: 6px 10px 32px;
    background: none;
    resize: none;
    outline: none;
    font: 13px/1.55 var(--mono);
    color: var(--ink);
    user-select: text;
    -webkit-user-select: text;
    cursor: text;
  }
  .wrong {
    position: absolute;
    inset: auto 0 0;
    padding: 7px 10px;
    background: color-mix(in srgb, var(--panel) 84%, #ff5a5f);
    color: var(--bad);
    font: 11px/1.4 var(--ui);
  }
  .socket {
    position: absolute;
    width: 26px;
    height: 26px;
    margin: -13px 0 0 -13px;
    padding: 0;
    border-radius: 50%;
    cursor: crosshair;
    touch-action: none;
    z-index: 3;
    transition: none;
  }
  .socket:before {
    content: "";
    width: 9px;
    height: 9px;
    border-radius: 50%;
    border: 1.5px solid var(--plug);
    background: #08090c;
  }
  .trigger-label {
    position: absolute;
    left: calc(50% + 9px);
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 13.5em;
    padding: 0.2em 0.55em;
    background: #08090ce6;
    color: #fff;
    border: 1px solid color-mix(in srgb, var(--plug) 55%, transparent);
    border-radius: 5px;
    font: 600 12px var(--mono);
    font-size: clamp(11px, calc(9.5px / var(--z)), 18px);
    line-height: 1.35;
  }
  .trigger-label span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .trigger-label :global(svg) {
    flex-shrink: 0;
    width: 1em;
    height: 1em;
    color: var(--plug);
  }
  .port-label {
    position: absolute;
    left: calc(50% + 8px);
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0.2em 0.45em;
    background: #08090ccc;
    color: #d8d6e0;
    border-radius: 4px;
    /* Seen from a little further away it is written larger. */
    font: 500 11px var(--mono);
    font-size: clamp(11px, calc(9.5px / var(--z)), 18px);
    line-height: 1.35;
    white-space: nowrap;
    pointer-events: none;
  }
  .port-label :global(svg) {
    width: 0.95em;
    height: 0.95em;
    color: var(--plug);
  }
  .full .port-label :global(svg) {
    fill: currentColor;
  }
  .full .port-label,
  .socket:hover .port-label,
  .fits .port-label {
    color: #fff;
  }
  /* A single way in is clear enough until somebody asks. */
  .shy {
    display: none;
  }
  .socket:hover .shy,
  .socket:focus-visible .shy,
  .fits .shy {
    display: flex;
  }
  .far .port-label {
    display: none;
  }
  /* A finger cannot point, so what is chosen says what its sockets are. */
  .far .module.picked .port-label {
    display: flex;
  }
  /* What happens if the cable is let go of here. */
  .landing {
    position: absolute;
    z-index: 6;
    margin: 18px 0 0 18px;
    padding: 7px 10px;
    background: var(--panel);
    border: 1px solid var(--edge);
    font: 12px var(--ui);
    color: var(--sub);
    white-space: nowrap;
    pointer-events: none;
  }
  .landing.set {
    color: var(--ink);
    border-color: var(--ink);
  }
  .landing.turned {
    transform: translateX(calc(-100% - 36px));
  }
  .landing b {
    font-weight: 700;
  }
  .word {
    display: none;
  }
  @media (min-width: 1540px) {
    .word {
      display: inline;
    }
  }
  @media (pointer: coarse) {
    .landing {
      margin-top: -64px;
    }
  }
  .full .trigger-label :global(svg) { fill: currentColor; }
  .fits .trigger-label, .socket:hover .trigger-label { border-color: var(--plug); }
  .socket.full:before {
    background: var(--plug);
  }
  .socket:hover,
  .socket:hover:hover {
    background: color-mix(in srgb, var(--plug) 22%, transparent);
  }
  .socket.fits:before {
    transform: scale(1.5);
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--plug) 30%, transparent);
  }
  .socket.dull {
    opacity: 0.15;
  }
  @media (pointer: coarse) {
    .socket {
      width: 40px;
      height: 40px;
      margin: -20px 0 0 -20px;
    }
    .socket:before {
      width: 12px;
      height: 12px;
    }
  }
  /* From far away a module is its name and its light. */
  .name {
    display: none;
  }
  .far .name {
    position: absolute;
    display: block;
    inset: 0 0 auto;
    overflow: hidden;
    pointer-events: none;
    z-index: 2;
  }
  .name span {
    display: block;
    font: 750 12px var(--display);
    font-size: calc(12px / var(--z));
    line-height: 1.25;
    color: #08080a;
    background: var(--hue);
    padding: 0 0.4em;
    white-space: nowrap;
  }
  .far .title > :global(*),
  .far .values {
    visibility: hidden;
  }
  /* From far off the name has the room, until the module is pointed at. */
  .far .title .detail {
    display: none;
    position: absolute;
    top: 0;
    right: 0;
    z-index: 3;
    height: calc(15px / var(--z));
    font-size: calc(9px / var(--z));
    border: none;
    background: var(--ink);
    color: var(--bg);
  }
  .far .module:is(:hover, .picked) .title .detail {
    display: block;
    visibility: visible;
  }
  .silent .name span,
  .off .name span {
    color: var(--hue);
    background: color-mix(in srgb, var(--hue) 20%, var(--panel));
  }
  .marquee {
    position: absolute;
    border: 1px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    pointer-events: none;
  }
  .actions {
    position: absolute;
    z-index: 5;
    transform: translate(-50%, -100%);
    display: flex;
    flex-wrap: wrap;
    width: max-content;
    max-width: calc(100% - 16px);
    background: var(--panel);
    border: 2px solid var(--ink);
    cursor: default;
  }
  .actions button {
    padding: 7px 8px;
    border-radius: 0;
    font: 11px var(--ui);
  }
  .actions button[aria-pressed="true"] {
    color: var(--accent);
  }
  .actions :global(svg) {
    width: 14px;
    height: 14px;
  }
  @media (pointer: coarse) {
    .actions button {
      padding: 13px 12px;
    }
    .actions :global(svg) {
      width: 17px;
      height: 17px;
    }
    .knobs p button {
      padding: 11px 13px;
    }
    .knobs header button {
      padding: 12px;
    }
    .tools {
      height: 48px;
      gap: 2px;
    }
    .tools button {
      min-width: 42px;
      min-height: 42px;
      justify-content: center;
    }
    .tools select {
      padding-block: 11px;
    }
    .slots {
      margin-left: 6px;
    }
    .mapbar {
      bottom: 4px;
    }
    .mapbar button {
      min-width: 42px;
      min-height: 42px;
      justify-content: center;
    }
    .planned button,
    .area .head button,
    .shutarea .unfold {
      min-height: 42px;
      min-width: 42px;
      justify-content: center;
    }
    .area .head {
      height: 42px;
    }
  }
  .map {
    inset: auto auto 12px 12px;
    width: 168px;
    height: 104px;
    background: var(--panel);
    border: 1px solid var(--edge);
    cursor: pointer;
    z-index: 4;
    touch-action: none;
  }
  .mapbar {
    position: absolute;
    left: 184px;
    bottom: 12px;
    display: flex;
    z-index: 5;
    background: color-mix(in srgb, var(--bg) 82%, transparent);
    cursor: default;
  }
  .mapbar.alone {
    left: 12px;
  }
  .mapbar button {
    font: 11px var(--ui);
    color: var(--sub);
    padding: 5px 7px;
  }
  .mapbar :global(svg) {
    width: 14px;
    height: 14px;
  }
  .hint {
    position: absolute;
    left: 50%;
    top: 24px;
    transform: translateX(-50%);
    font: 12px var(--ui);
    color: var(--sub);
    pointer-events: none;
  }
  .banner {
    position: absolute;
    z-index: 6;
    left: 50%;
    top: 14px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 92%;
    padding: 10px 12px;
    background: var(--raised);
    border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--panel));
    font: 12px/1.5 var(--ui);
    cursor: default;
  }
  .banner button {
    border: 1px solid var(--line);
    font: 12px var(--ui);
  }
  .banner .strong {
    background: var(--accent);
    color: var(--on);
  }
  /* Said only when it takes a while, or it would blink. */
  .fetching {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 10px;
    background: var(--bg);
    animation: fetching 0.2s 0.4s backwards;
  }
  .fetching p {
    max-width: 34ch;
    margin: 0;
    text-align: center;
    color: var(--sub);
  }
  @keyframes fetching {
    from { opacity: 0; }
  }
  .drawer {
    width: 380px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--line);
    background: var(--panel);
    font: 12px var(--ui);
  }
  .drawer .head {
    width: auto;
    height: 40px;
    flex-direction: row;
    align-items: center;
    justify-content: start;
    gap: 2px;
    padding: 0 8px 0 14px;
    border: 0;
    border-bottom: 1px solid var(--line);
  }
  .drawer .head :is(button, a) {
    font: 11px var(--ui);
    padding: 7px;
    color: var(--soft);
  }
  pre {
    flex: 1;
    overflow: auto;
    padding: 14px;
    white-space: pre-wrap;
    word-break: break-all;
    font-family: var(--mono);
    line-height: 1.65;
    color: var(--ink);
    user-select: text;
    -webkit-user-select: text;
  }
  .drawer p {
    padding: 10px 14px;
    border-top: 1px solid var(--line);
    color: var(--sub);
    line-height: 1.5;
  }
  .drawer b {
    color: var(--warn);
    font-weight: normal;
  }
  .welcome {
    flex-direction: row;
    gap: clamp(24px, 4vw, 64px);
    padding: clamp(18px, 4vh, 48px) clamp(12px, 3vw, 48px);
    overflow: auto;
    font: 13px/1.65 var(--ui);
  }
  .welcome.front {
    position: absolute;
    inset: 0;
    z-index: 30;
    background: var(--bg);
  }
  .sorts {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 28px;
  }
  .sorts button {
    display: flex;
    gap: 7px;
    padding: 7px 10px;
    border: 1px solid var(--edge);
    font: 12px var(--ui);
  }
  .sorts button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--bg);
  }
  .sorts small {
    color: inherit;
    opacity: 0.6;
  }
  @media (pointer: coarse) {
    .sorts button {
      padding: 12px;
    }
  }
  .intro {
    width: 280px;
    flex-shrink: 0;
    position: sticky;
    top: 0;
    align-self: flex-start;
  }
  h1 {
    font: 850 68px/1 var(--display);
    font-stretch: 112%;
    margin-left: -3px;
    margin-bottom: 18px;
  }
  .note {
    color: var(--sub);
    margin: 14px 0 22px;
  }
  .begin {
    background: var(--ink);
    color: var(--bg);
    padding: 13px 16px;
    font: 600 13px var(--ui);
  }
  .begin:hover:hover {
    color: var(--on);
    background: var(--accent);
  }
  .other {
    margin-top: 10px;
    padding: 12px 16px;
    border: 1px solid var(--ink);
    font: 600 13px var(--ui);
  }
  .gallery {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(230px, 30%), 1fr));
    gap: 26px 20px;
    align-content: start;
  }
  .gallery button {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 8px;
    text-align: left;
    white-space: normal;
    padding: 0;
    align-content: start;
    justify-content: stretch;
    border-radius: 0;
    font: 12px/1.5 var(--ui);
  }
  .gallery button:hover:hover {
    background: none;
  }
  .portrait {
    grid-column: 1/-1;
    position: relative;
    height: clamp(118px, 17vh, 176px);
    width: 100%;
    margin-bottom: 8px;
    border: 1px solid var(--line);
    background: var(--panel);
    overflow: hidden;
  }
  .portrait canvas {
    object-fit: contain;
  }
  .gallery strong {
    font: 800 19px/1.2 var(--display);
  }
  .gallery button:hover .portrait {
    border-color: var(--ink);
    background: var(--rail);
  }
  .gallery em {
    font-style: normal;
    color: var(--sub);
    font-size: 11px;
  }
  .gallery span {
    grid-column: 1/-1;
    color: var(--sub);
  }
  /* The words and the buttons have to be reached on a low screen too. */
  @media (max-height: 800px) {
    .intro {
      position: static;
    }
  }
  @media (max-width: 1239px) {
    .roomy {
      display: none;
    }
  }
  @media (max-width: 900px) {
    .slots button {
      min-width: 31px;
    }
    .tools label small {
      display: none;
    }
    .tools label select:last-child {
      width: 92px;
    }
    .tools .count {
      display: none;
    }
  }
  @media (max-width: 760px) {
    .tools {
      gap: 0;
      padding-right: 2px;
    }
    .tools .add {
      padding: 0 13px 0 10px;
      margin-right: 2px;
    }
    .tools label select:last-child {
      width: 72px;
    }
  }
  @media (max-width: 1180px) {
    /* What does not fit is reached by sliding, and nothing is squeezed. */
    .tools {
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tools > :global(*) {
      flex-shrink: 0;
    }
    .amount,
    .gap {
      display: none;
    }
    .drawer {
      width: 320px;
    }
  }
  @media (max-width: 860px) {
    .wide {
      display: none;
    }
    .tools button {
      min-width: 38px;
      padding-inline: 8px;
    }
    .slots button {
      min-width: 28px;
      padding-inline: 4px;
    }
  }
  @media (max-width: 860px) {
    /* It is in the corner beside the overview as well. */
    .tools .spare {
      display: none;
    }
    .tools button:not(.add, .slots button) {
      min-width: 36px;
      padding-inline: 7px;
    }
    .tools label select:last-child {
      width: 58px;
    }
  }
  /* With the library open the row has 430 less. The words go first, then what is found elsewhere as
     well, and whatever is still too much is drawn sideways. */
  @media (min-width: 1100px) and (max-width: 1979px) {
    :global(main.beside) .tools {
      overflow: auto hidden;
      scrollbar-width: none;
    }
    :global(main.beside) .tools > :global(*) {
      flex-shrink: 0;
    }
    :global(main.beside) .tools :is(.word, .versions) {
      display: none;
    }
  }
  @media (min-width: 1100px) and (max-width: 1699px) {
    :global(main.beside) .tools :is(.spare, .amount, .roomy, .wide, label small) {
      display: none;
    }
    :global(main.beside) .tools .gap {
      width: 4px;
    }
    :global(main.beside) .tools .add {
      padding: 0 12px;
      margin-right: 2px;
    }
  }
  @media (min-width: 1100px) and (max-width: 1239px) {
    :global(main.beside) .tools label select:last-child {
      width: 72px;
    }
  }
  /* On a telephone the row is drawn sideways, with nothing squeezed. */
  @media (max-width: 600px) {
    .tools {
      overflow: auto hidden;
      scrollbar-width: none;
    }
    .tools > :global(*) {
      flex-shrink: 0;
    }
    /* There is no room for a small map of a small picture. */
    .map {
      display: none;
    }
    .mapbar {
      left: 12px;
    }
  }
</style>
