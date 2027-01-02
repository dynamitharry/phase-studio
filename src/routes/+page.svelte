<script lang="ts">
  import Ask from "$lib/Ask.svelte";
  import { askName, askSure, question } from "$lib/question.svelte";
  import {shiftControls} from "../lib/slider";
  import {art,palettes,pickPalette,type Palette} from "$lib/artPalette";
  import {mine,named,restorePalettes} from "$lib/palettes.svelte";
  import Colours from "$lib/Colours.svelte";
  import {visualGroups, modes as visualModes} from "$lib/visuals";
  import {companions,OWN, calm as calmed, cinematic, prepared, pressing, restless} from "$lib/cinema";
  import {painted, blank as emptyPatch} from "$lib/patch/graph";
  import {dealer, intervals, loadDrift, saveDrift, suggested} from "$lib/drift";
  import {Fullscreen, Shrink, Shuffle, Video, HeartPulse} from "lucide-svelte";
  import Logo from "../lib/Logo.svelte";
  import Themes from "../lib/Themes.svelte";
  import { base } from "$app/paths";
  import "../style.css";
  import { onMount, untrack } from "svelte";
  import {
    BookOpen,
    LibraryBig,
    Maximize2,
    Minimize2,
    Play,
    Pause,
    Square,
    RefreshCw,
    ChevronDown,
    ChevronRight,
    Minus,
    Plus,
    Volume2,
    VolumeX,
    Keyboard,
    Folder,
    Download,
    Upload,
    Undo2,
    CircleAlert,
    Redo2,
    CodeXml,
    AudioLines,
    Check,
    X,
    ChevronUp,
    GripVertical,
    ListMusic,
  } from "lucide-svelte";
  import { undo, redo } from "@codemirror/commands";
  import { editor, highlight } from "$lib/editor";
  import { init, repl, ctx } from "$lib/engine";
  import { session } from "$lib/session.svelte";
  import { together } from "$lib/together/host.svelte";
  import { clock, cycleNow, stop, tick, wake } from "$lib/playback.svelte";
  import {setScore} from "$lib/score";
  import { events, type EventNote } from "$lib/events";
  import {fluid} from "$lib/fluid";
  import { connect, mix, waterfall, wave, spectrumFrame } from "$lib/audio";
  import { draw } from "$lib/timeline";
  import Arranger from "$lib/song/Arranger.svelte";
  import { type Hold, type Trip } from "$lib/song/hold.svelte";
  import {
    restore,
    project,
    snapshot,
    patched,
    newcomer,
    save,
    imported, visiting,
    type Project,
    type Library,
  } from "$lib/projects";
  import type { Track } from "$lib/tracks";
  import BrowserPanel from "$lib/Library.svelte";
  import { cancelPreview, registerLibrary } from "$lib/library";
  import * as songs from "$lib/songs/songs.svelte";
  import { plain } from "$lib/songs/still.svelte";
  import Switch from "$lib/songs/Switch.svelte";
  import Steps from "$lib/songs/Steps.svelte";
  import Notice from "$lib/songs/Notice.svelte";
  import type { Sheet } from "$lib/songs/sheet";
  import { own, restoreOwn } from "$lib/own.svelte";
  import { dataOf, fittedPanel, notesOf, stock, studio } from "$lib/stock/stock.svelte";
  import { keep } from "$lib/keep.svelte";
  import Kept from "$lib/Kept.svelte";
  import Moved from "$lib/Moved.svelte";
  import Paths, { type Path } from "$lib/Paths.svelte";
  import { addressIn, asks, exchange, linked, settle, wish } from "$lib/exchange/client.svelte";
  import { keepFrom, keepRecorded } from "$lib/stock/keep";
  import { lostInCode, type Way } from "$lib/stock/place";
  import type { Kind, Made } from "$lib/stock/kinds";
  import Rack from "$lib/Rack.svelte";
  import { onKeep, type KeptSound } from "$lib/takes/resample";
  import { studio as takeStudio } from "$lib/takes/studio.svelte";
  import Intro from "$lib/Intro.svelte";
  import { examples as patches, starter } from "$lib/patch/examples";
  import { three } from "$lib/desk/three";
  import Glide from "$lib/Glide.svelte";
  import Arrange from "$lib/Arrange.svelte";
  import PatchView from "$lib/patch/Patch.svelte";
  import { code2hash } from "@strudel/web";
  import { midi, disconnect, panel as cable } from "$lib/midi.svelte";
  import { hands } from "$lib/panel/hands";
  import { link } from "$lib/panel/link";
  import { panelist } from "$lib/panel/runtime.svelte";
  import { spatial } from "$lib/space/engine";
  import { startCompletion } from "@codemirror/autocomplete";
  import { Circle, Mic, MicVocal, Scissors, Users } from "lucide-svelte";
  /** The examples for Patch lie in front of what is open. */
  let gallery = $state(false);
  let publishing = $state(false);
  let view = $state("Code");
  /** The canvas that is seen now. What fades out over it lies above. */
  const onScreen = () =>
    screen?.width ? screen : [...monitor.querySelectorAll<HTMLCanvasElement>(".trace canvas:not(.veil)")].findLast((c) => c.width && c.style.opacity !== "0");
  function shoot() {
    takes.tick(() => {
      const fading = veil.getAnimations()[0]?.playState === "running";
      return [onScreen(), fading ? veil : undefined, fading ? +getComputedStyle(veil).opacity : 0];
    });
  }
  // Kept once opened, so undo and versions survive a visit to CODE or LIVE.
  let patchOpen = $state(false);
  function show(next: string) {
    if (music.waiting && next === "Code") return;
    if (next === "Patch" || next === "Desk") patchOpen = true;
    view = next;
    // Whoever works at the desk finds it again the next time.
    try { localStorage.setItem("phase-home", next === "Desk" ? "Desk" : ""); } catch {}
    if (view === "Code") requestAnimationFrame(() => ed?.requestMeasure());
  }
  async function addSlider(from: number, method: string) {
    if (busy || music.waiting || ed.state.doc.toString() !== p.code) return;
    music.letGo();
    const insert = "." + method;
    const before = JSON.parse(JSON.stringify(p.controls));
    const previousDials = dials;
    music.dials = [];
    shiftControls(p.controls, from, insert.length);
    ed.dispatch({ changes: { from, insert } });
    if (!(await apply())) {
      p.controls = before;
      music.dials = previousDials;
      ed.dispatch({ changes: { from, to: from + insert.length, insert: "" } });
    }
  }
  // Move the existing view to preserve selections, history and live marks.
  function projectEditor(node:HTMLElement){
    const editorView=ed;
    node.append(editorView.dom);
    editorView.requestMeasure();
    return ()=>{
      if(host && ed===editorView){
        host.append(editorView.dom);
        editorView.requestMeasure();
      }
    };
  }
  let flow:ReturnType<typeof fluid>|undefined;
  let unavailable=$state(false);
  // Off, the visuals follow the beat in light and movement but keep their size.
  let pulsing=$state(true);
  function setPulse(on:boolean){
    pulsing=on;
    calmed.still=!on;
  }
  function togglePulse(){
    setPulse(!pulsing);
    try{localStorage.setItem("phase-pulse",String(pulsing))}catch{}
  }
  let beatBoost=$state(true);
  function toggleBeat(){
    beatBoost=!beatBoost;
    try{localStorage.setItem("phase-fluid-beat",String(beatBoost))}catch{}
  }
  function mountFluid(canvas:HTMLCanvasElement){
    const instance=fluid(canvas,()=>unavailable=true);
    flow=instance;
    return ()=>{instance.destroy();flow=undefined};
  }
  let monitor:HTMLElement;
  let fullscreen=$state(false), overlay=$state(false), hud=$state(true);
  let hideTimer:ReturnType<typeof setTimeout>;
  function reveal(){
    if(!fullscreen)return;
    hud=true;
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>hud=false,3000);
  }
  function exitStage(){
    fullscreen=false;
    clearTimeout(hideTimer);
    if(document.fullscreenElement===monitor)document.exitFullscreen().catch(()=>{});
  }
  let touchLaunch = false;
  function enterStage(){
    fullscreen=true;
    reveal();
    // Mobile Safari can dismiss native fullscreen on contenteditable focus.
    if (!touchLaunch && !navigator.maxTouchPoints && !matchMedia("(any-pointer: coarse)").matches) {
      monitor.requestFullscreen?.().catch(()=>{});
    }
    touchLaunch = false;
  }
  $effect(() => {
    if (!fullscreen) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      monitor.style.setProperty("--stage-height", viewport.height + "px");
      monitor.style.setProperty("--stage-top", viewport.offsetTop + "px");
      ed?.requestMeasure();
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  });
  function syncScreen(){
    // Browser fullscreen and the editor overlay have independent lifetimes.
    if (fullscreen && !document.fullscreenElement && !overlay) exitStage();
  }
  function chooseVisual(name:string){
    unavailable=false;
    analyzer=name;
    shown=0;
    upNext="";
    if(name!==OWN)try{localStorage.setItem("phase-visual",name)}catch{}
  }
  // A patch may ask for a picture, in time with its sections.
  const pictures=visualModes.filter(cinematic);
  function picture(name:string){
    if(name===analyzer || !(name===OWN ? ownPicture : pictures.includes(name)))return name===analyzer;
    dissolve();
    chooseVisual(name);
    return true;
  }
  let expanded = $state(false),
    analyzer = $state("ASCII");
  // Drift counts playing time, readies the next scene early and changes on a bar.
  let drift=$state(loadDrift()), driftMenu=$state(false);
  let driftPlace=$state(""), driftButton:HTMLButtonElement;
  let veil:HTMLCanvasElement, upNext="", shown=0, lastBar=-1;
  const deal=dealer();
  function updateDrift(change:Partial<typeof drift>){
    drift={...drift,...change};
    upNext="";
    saveDrift(drift);
  }
  function togglePick(name:string){
    updateDrift({picks:visualModes.filter(m=>m===name?!drift.picks.includes(m):drift.picks.includes(m))});
  }
  function openDrift(){
    driftMenu=!driftMenu;
    if(!driftMenu)return;
    driftPlace=beside(driftButton);
  }
  /** Where a menu fits next to its button. */
  function beside(button:HTMLElement){
    const box=button.getBoundingClientRect();
    const below=innerHeight-box.bottom>box.top;
    return `right:${Math.max(8,innerWidth-box.right)}px;max-height:${Math.max(160,(below?innerHeight-box.bottom:box.top)-20)}px;`+
      (below?`top:${box.bottom+6}px`:`bottom:${innerHeight-box.top+6}px`);
  }
  function dissolve(){
    const from=[...monitor.querySelectorAll<HTMLCanvasElement>(".trace canvas:not(.veil)")].findLast(c=>c.width&&c.style.opacity!=="0");
    if(!from)return;
    veil.width=from.width;veil.height=from.height;
    veil.getContext("2d")!.drawImage(from,0,0);
    veil.getAnimations().forEach(a=>a.cancel());
    veil.animate([{opacity:1,transform:"scale(1)"},{opacity:0,transform:"scale(1.05)"}],{duration:2600,easing:"cubic-bezier(.4,0,.3,1)"});
  }
  function wander(passed:number){
    const bar=Math.floor(clock.cycle), turned=bar!==lastBar;
    lastBar=bar;
    if(!drift.on || clock.status!=="Playing")return;
    shown+=Math.min(passed,1000)/1000;
    if(shown<drift.seconds-8)return;
    upNext||=deal(drift.picks,analyzer)??"";
    if(!upNext || !prepared(upNext) || shown<drift.seconds || !turned)return;
    dissolve();
    chooseVisual(upNext);
  }
  function insert(value: string, append: boolean) {
    if (music.waiting) return;
    menu = "";
    show("Code");
    const { from, to } = ed.state.selection.main;
    const pos = append ? ed.state.doc.length : from;
    const text = append && pos ? "\n\n" + value : value;
    ed.dispatch({
      changes: { from: pos, to: append ? pos : to, insert: text },
      selection: { anchor: pos + text.length },
      scrollIntoView: true,
    });
    ed.focus();
  }
  let db = $state<Library>({ list: [project("Loading")], id: "" });
  let p = $derived(db.list.find((x) => x.id === db.id) ?? db.list[0]);
  const ownPicture=$derived(!!p.patch && p.code===p.patch.code && !!painted(p.patch));
  $effect(()=>{
    // Another project, or a cable pulled out: go back to what was chosen before.
    if(ownPicture || analyzer!==OWN)return;
    let last="";
    try{last=localStorage.getItem("phase-visual")||""}catch{}
    dissolve();
    chooseVisual(visualModes.includes(last)?last:"ASCII");
  });
  $effect(()=>{
    // The panel and the room need the pictures and the values of the patch.
    if(p.patch && (p.surface || p.space || p.patch.nodes.some(n=>n.type==="screen")))patchOpen=true;
  });
  let saved = $state("Loading"),
    /** The trouble that has been read and folded away. */
    folded = $state(""),
    /** Where Phase is now, when this is the old address. */
    moved = $state((import.meta.env.VITE_MOVED as string | undefined) || "");
  let silent = false;
  /** The music, which goes on whatever is shown here. */
  const music = session(() => p, {
    wrote: (code) => {
      if (!ed) return;
      silent = true;
      ed.dispatch({ changes: { from: 0, to: ed.state.doc.length, insert: code } });
      silent = false;
    },
    arrived: (name, glide, at) => takes.arrived(name, glide, at),
    halting: () => {
      grip.panic();
      // What hangs on something in a World is found where it was last.
      for (const [id, at] of room.places()) {
        const on = p.space?.sources.find((s) => s.id === id)?.on;
        if (on) on.last = [...at];
      }
      takes.halt();
      cancelPreview();
    },
  });
  /** Fingers on the panel, what they reach, and the room it is all heard in. */
  const grip = hands(() => p, () => music.tracks),
    desk = panelist(() => p, music, grip),
    room = spatial({
      space: music.room,
      sounding: music.sounding,
      song: music.localCycle,
      keep: (id, at) => {
        const on = p.space?.sources.find((s) => s.id === id)?.on;
        if (on) on.last = [...at];
      },
    });
  /** What is recorded, and everything that is made of it. */
  const takes = takeStudio({
    project: () => p,
    music,
    targets: () => desk.targets,
    hands: grip,
    picture: onScreen,
    ready: () => p.patch && (patchOpen = true),
    quiet: cancelPreview,
    say: (e) => music.message(e),
  });
  /** Others who play along on their telephones. */
  const band = together(() => p, music, grip, () => desk.targets, () => hold, () => p.patch && (patchOpen = true));
  let inviting = $state(false);
  /** The faders of a track no longer move by themselves. */
  async function still(id: string, name: string) {
    const all = p.controls.curves?.[id];
    if (!all || !(await askSure(`Let ${name} stand still?`, `${Object.entries(all).map(([k, c]) => `${k} goes round in ${c.bars === 1 ? "one bar" : c.bars + " bars"}`).join(", ")}. Without the curve it goes back to where the fader stands.`, "Stand still", false))) return;
    const { [id]: _, ...rest } = $state.snapshot(p.controls.curves!);
    Object.keys(rest).length ? (p.controls.curves = rest) : delete p.controls.curves;
  }
  onMount(() => () => band.quit());
  cable.wheel = desk.wheel;
  cable.note = desk.note;
  let screen = $state.raw<HTMLCanvasElement>(),
    /** Somebody is on the way to the patch to show what a control should move. */
    pointing = $state(false);
  function point(found: (to: string) => void) {
    pointing = true;
    link.shown = (to) => {
      unpoint();
      found(to);
    };
    show("Patch");
  }
  function unpoint() {
    pointing = false;
    link.shown = undefined;
    show("Panel");
  }
  // What is made in Takes is in the library too.
  onMount(() => (onKeep.add(keepRecorded), () => void onKeep.delete(keepRecorded)));
  /** A sound from a take, as an instrument that is ready to be played. */
  function putIn(k: KeptSound) {
    patchOpen = true;
    show("Patch");
    const go = (left: number) => {
      if (link.put) link.put(k.voice, k.title);
      else if (left) setTimeout(() => go(left - 1), 50);
    };
    setTimeout(() => go(40), 50);
    return true;
  }
  const { apply, halt, toggle, tempo, launch, navigate, localCycle, message } = music;
  const ready = $derived(music.ready),
    busy = $derived(music.busy),
    error = $derived(music.error),
    dials = $derived(music.dials),
    tracks = $derived(music.tracks),
    dirty = $derived(music.dirty),
    queued = $derived(music.queued),
    activeScene = $derived(music.activeScene),
    parts = $derived(music.parts),
    move = $derived(music.move),
    away = $derived(music.away);
  let notes: EventNote[] = [],
    start = $state(0),
    cache = "";
  let host: HTMLElement,
    ed: ReturnType<typeof editor>,
    scope: HTMLCanvasElement,
    fft: HTMLCanvasElement,
    lanes: HTMLElement,
    file: HTMLInputElement;
  let peak = $state(0),
    menu = $state(""),
    split = $state(42),
    drag = $state(false),
    previous = 75;
  /** The timeline shows what is heard now, or when everything plays. */
  let arranging = $state(false),
    hold = $state.raw<Hold>();
  const trip: Trip = {
    go: (from, loop, says) => music.travelTo(from, loop, says),
    release: () => music.letLoop(),
    long: () => (Number.isFinite(music.long()) ? music.long() : 0),
    lead: (from) => music.lead(from),
    play: () => void (clock.status !== "Playing" && toggle()),
    get move() { return music.move; },
    get queued() { return music.queued; },
    get busy() { return music.busy || music.waiting; },
    source: () => music.source(),
    library: () => db.list.flatMap((k) => (!songs.binned(k.id) && k.patch && k.patch.code === k.code ? [{ id: k.id, name: k.name, bpm: k.bpm, patch: $state.snapshot(k.patch) as any }] : [])),
  };
  const modes = ["Piano roll", "Steps", "Waveform"];
  const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
  let editingUntil=0,visualPaint=-Infinity;
  let frame = 0,
    lastPaint = -100,
    lastArt = -100;
  let palette=$state.raw<Palette>(palettes[0]);
  let coloursMenu=$state(false),coloursButton=$state<HTMLButtonElement>()!;
  function setPalette(next?:Palette){
    pickPalette(palette=next??palettes[0]);
    try{localStorage.setItem("phase-palette",palette.name)}catch{}
  }
  function openColours(){
    coloursMenu=!coloursMenu;
    if(coloursMenu)driftPlace=beside(coloursButton);
  }
  const accent=()=>art.colors[0]||document.documentElement.style.getPropertyValue("--accent")||"#b49aff";
  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    // Art scenes run at display rate up to 60 fps. The studio keeps its own pace.
    if (ready && !busy && !humming && cinematic(analyzer) && now>=editingUntil && now-lastArt>((view==="Patch" || view==="Desk" || (view==="Panel" && !p.surface?.backdrop)) && !fullscreen && !expanded && !takes.filming && !pressing() ? 30 : 12) &&
      (clock.status==="Playing" || (clock.status==="Stopped" && restless()))) {
      lastArt=now;
      if((takes.filming || (view!=="Space" && view!=="Takes" && view!=="Panel") || screen))waterfall(screen ?? fft,analyzer,accent());
      shoot();
    }
    if (
      !ready ||
      busy ||
      now - lastPaint < (clock.status === "Playing" || takes.running ? 30 : 125)
    )
      return;
    const passed=now-lastPaint;
    lastPaint = now;
    tick();
    music.pass();
    wander(passed);
    takes.pass();
    start = move.at + Math.floor((clock.cycle-move.at) / p.zoom) * p.zoom;
    const key = [start, p.zoom, repl.scheduler.cps, music.fresh].join("/"),
      pattern = music.pattern;
    if (pattern && key !== cache) {
      cache = key;
      try {
        notes = events(pattern, start, start + p.zoom, repl.scheduler.cps);
      } catch (e) {
        notes = [];
        message(e);
      }
    }
    const solo=tracks.some(t=>p.mix[t.id]?.solo);
    setScore({
      voices:tracks.filter(t=>{const m=p.mix[t.id];return m&&!m.mute&&m.volume>0&&(!solo||m.solo)}),
      notes,start,length:p.zoom,cps:repl.scheduler.cps,playing:clock.status==="Playing",code:music.active,cycle:cycleNow
    });
    const pos = clock.status === "Stopped" ? -1 : clock.cycle;
    if(now<editingUntil && now-visualPaint<95)return;
    if(!arranging && !fullscreen && !expanded && view!=="Patch" && view!=="Desk")lanes.querySelectorAll("canvas").forEach((el, i) => {
      const t = tracks[i];
      if (t)
        draw(
          el,
          t,
          notes.filter((n) => n.id === t.id),
          start,
          p.zoom,
          pos,
          p.mode,
          p.mix[t.id].expanded,
        );
    });
    if(!fullscreen && !expanded && view!=="Patch" && view!=="Desk")strike(pos);
    if(fullscreen ? overlay : view==="Code")highlight(
      ed,
      dirty ? [] : notes.filter((n) => n.start <= pos && pos < n.end),
      tracks,
    );
    const ink=accent();
    visualPaint=now;
    if(!fullscreen||analyzer==="Waveform")peak = wave(analyzer==="Waveform"?scope:null,ink);
    if(lastArt!==now && !(cinematic(analyzer) && now-lastArt<30) && (takes.filming || (view!=="Space" && view!=="Takes" && view!=="Panel") || screen))waterfall(screen ?? fft,unavailable?"Ink":analyzer,ink);
    if(analyzer==="Fluid"&&!unavailable)flow?.draw(spectrumFrame(),ctx.currentTime,ink,beatBoost);
    // The painted scenes were filmed as they were drawn.
    if(lastArt!==now)shoot();
  }
  // Each track answers its own notes: the block lights up and the name widens.
  const calm = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : undefined;
  function strike(pos: number) {
    lanes.querySelectorAll<HTMLElement>(".lane").forEach((el, i) => {
      const t = tracks[i];
      if (!t) return;
      let struck = -Infinity, strength = 0;
      if (clock.status === "Playing" && !calm?.matches && !el.classList.contains("quiet"))
        for (const n of notes)
          if (n.id === t.id && n.start <= pos && n.start >= struck) {
            struck = n.start;
            strength = n.velocity;
          }
      const age = (pos - struck) / repl.scheduler.cps;
      const hit = Math.exp(-age / 0.13) * Math.min(1, 0.55 + strength * 0.45);
      const value = hit > 0.03 ? hit.toFixed(2) : "0";
      if (el.style.getPropertyValue("--hit") !== value) el.style.setProperty("--hit", value);
    });
  }
  async function open(next: Project) {
    // What was done to the one that is left is written down before it goes.
    songs.noticed(db.list.map(plain), db.id);
    songs.leaving();
    gallery = false;
    if (pointing) unpoint();
    music.begin();
    room.forget();
    midi.learn = "";
    menu = "";
    db.id = next.id;
    notes = [];
    ed?.destroy();
    ed = editor(host, p.code, (code) =>{
      if(silent)return;
      editingUntil=performance.now()+220;
      p.code=code;
    });
    await music.opened();
    if (db.id === next.id) songs.arrived(p);
  }
  // The editor measures its letters, so it has to look again once they arrive.
  onMount(() => document.getElementById("begins")?.remove());
  onMount(() => void document.fonts?.ready.then(() => ed?.requestMeasure()));
  onMount(() => {
    try{restorePalettes();setPalette(named(localStorage.getItem("phase-palette")||"Theme"));setPulse(localStorage.getItem("phase-pulse")!=="false");beatBoost=localStorage.getItem("phase-fluid-beat")!=="false";const saved=localStorage.getItem("phase-visual");if(saved&&visualModes.includes(saved))analyzer=saved}catch{}
    document.addEventListener("fullscreenchange",syncScreen);
    window.addEventListener("keydown", keys, true);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    ctx.addEventListener("statechange", wake);
    let disposed = false;
    desk.start();
    room.start();
    (async () => {
      await init(message);
      await registerLibrary();
      await restoreOwn().catch(message);
      connect([]);
      try {
        db = await restore();
      } catch {
        db = { list: [project("Untitled")], id: "" };
      }
      await songs.restoreSongs().catch(() => {});
      if (songs.binned(p.id)) db.id = db.list.find((x) => !songs.binned(x.id))?.id ?? (db.list.push(project("Untitled")), db.list.at(-1)!.id);
      if (disposed) return;
      let met=false;
      try{met=!!localStorage.getItem("phase-met")}catch{}
      if (newcomer && !met) await welcome();
      else await open(p);
      frame = requestAnimationFrame(animate);
    })().catch(message);
    return () => {
      document.removeEventListener("fullscreenchange",syncScreen);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      ctx.removeEventListener("statechange", wake);
      clearTimeout(hideTimer);
      window.removeEventListener("keydown", keys, true);
      disposed = true;
      desk.stop();
      room.stop();
      cancelAnimationFrame(frame);
      disconnect();
      takes.close();
      ed?.destroy();
      if (repl) stop();
    };
  });
  /** All of it as plain data. Only the ones that have changed are copied. */
  function whole(): Library {
    const { list, ...rest } = db;
    return { ...($state.snapshot(rest) as Omit<Library, "list">), list: list.map(plain) };
  }
  $effect(() => {
    if (!ready) return;
    const data = whole();
    void keep.turn;
    saved = "Saving…";
    let current = true;
    const persist = () => {
      songs.noticed(data.list, data.id);
      return save(data)
        .then((yes) => {
          if (current) saved = yes ? "Saved locally" : "Not saved";
        });
    };
    // What was done last may still be on its way from the patch, so it is asked for once more.
    const going = () => {
      link.leaving?.();
      const last = whole();
      songs.noticed(last.list, last.id);
      void save(last);
      songs.written();
    };
    const timer = setTimeout(persist, 150);
    window.addEventListener("pagehide", going);
    return () => {
      current = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", going);
    };
  });
  $effect(() => {
    if (ready) mix(p, tracks);
  });
  // The first minute. A patch is ready before anyone has pressed anything.
  let intro = $state(false);
  async function welcome() {
    intro = true;
    menu = "";
    // By name, since the introduction speaks of what is in this one.
    const first = patches.find((e) => e.name === "First Light")!;
    let next = db.list.find((x) => x.name === first.name && x.patch);
    if (!next) db.list.push((next = patched(first.name, first.bpm, first.make())));
    analyzer = "Rhizome";
    prepared(analyzer);
    await open(next);
  }
  function begin() {
    fullscreen = true;
    hud = false;
    toggle();
  }
  function enter(where?: string) {
    intro = false;
    try{localStorage.setItem("phase-met","1")}catch{}
    if (where === "Stay") return;
    exitStage();
    show(where ?? "Code");
  }
  // --- a tune that is hummed -----------------------------------------------------------
  let making = $state<"" | "hum" | "flip">(""),
    /** A file that was dropped, and is waiting to be cut up. */
    record = $state.raw<File>(),
    /** What was open before, and what is being made of the voice. */
    beforeHum = "",
    hummed = $state("");
  const humming = $derived(!!making);
  /** Somebody wants to sing over what is open. */
  let dubs = $state(0);
  function dub() {
    menu = "";
    library = collection = gallery = false;
    if (intro) enter("Stay");
    exitStage();
    show("Patch");
    dubs = 1;
  }
  function hum(what: "hum" | "flip" = "hum", file?: File) {
    menu = "";
    library = collection = gallery = false;
    if (intro) enter("Stay");
    exitStage();
    hummed = "";
    record = file;
    making = what;
  }
  async function startHum(next: Project) {
    beforeHum = db.id;
    db.list.push(next);
    hummed = next.id;
    await open(db.list.at(-1)!);
  }
  function keepHum() {
    music.letLoop();
    making = "";
    show("Patch");
  }
  async function dropHum() {
    const id = hummed;
    await open(db.list.find((x) => x.id === beforeHum) ?? db.list[0]);
    db.list = db.list.filter((x) => x.id !== id);
    hummed = "";
    making = "";
  }
  /** Show how, in a project of its own when something is to be made, so that nothing of theirs is touched. */
  let path = $state<Path>();
  async function lead(to: Path) {
    path = undefined;
    menu = "";
    library = false;
    if (intro) enter("Stay");
    exitStage();
    if (to !== "share") {
      const name = to === "play" ? "My first desk" : "My first patch",
        next = to === "play" ? patched(name, 104, three()) : patched(name, 112, starter());
      db.list.push(next);
      await open(db.list.at(-1)!);
      show(to === "play" ? "Desk" : "Patch");
    }
    path = to;
  }
  function add(next: Project) {
    db.list.push(next);
    // Something made to be played is met where it is played.
    if (next.surface?.locked) show("Panel");
    open(next);
  }
  // --- the library ------------------------------------------------------------------
  let library = $state(false),
    /** The one it shows from the start. */
    wanted = $state(""),
    sending = $state.raw<string[]>(),
    arriving = $state.raw<File>(),
    /** From the Exchange, with where each thing in it came from. */
    given = $state.raw<{ bytes: Uint8Array<ArrayBuffer>; origin: (c: any) => any }>(),
    found = $state(""),
    coding = $state(false);
  studio.projects = () => (ready ? db.list : []);
  studio.current = () => p;
  studio.plain = plain;
  studio.save = () => save(untrack(whole));
  studio.open = async (id) => {
    let next = db.list.find((x) => x.id === id);
    if (!next) db.list.push(project("Untitled")), (next = db.list.at(-1)!);
    await open(next);
  };
  studio.add = (next) => void db.list.push(next);
  studio.swap = (id, next) => {
    // The tracks of the one that goes are not looked for in the one that comes.
    if (db.id === id) music.begin();
    db.list = db.list.map((x) => (x.id === id ? { ...next, id } : x));
    if (db.id === id) void open(db.list.find((x) => x.id === id)!);
  };
  studio.drop = (id) => {
    if (db.list.length === 1) db.list.push(project("Untitled"));
    if (db.id === id) void open(db.list.find((x) => x.id !== id && !songs.binned(x.id)) ?? (db.list.push(project("Untitled")), db.list.at(-1)!));
    db.list = db.list.filter((x) => x.id !== id);
  };
  link.keep = (kind, data, name, shot) => keepFrom(kind as Made, data, name, shot);
  link.pieces = () => stock.items.filter((i) => i.kind === "mechanism" && !i.notes.hidden).map((i) => ({ id: i.id, name: i.name, piece: dataOf(i.key) }));
  link.send = (keys) => (sending = keys);
  link.play = () => toggle();
  link.ask = () => (inviting = true);
  link.room = () => (band.on ? { link: band.link, code: band.code } : undefined);
  /** The stage belongs to the patch, which may not have been seen yet. */
  link.world = () => { patchOpen = true; const go = (n = 0) => (link.stage ? link.stage() : n < 100 && setTimeout(go, 60, n + 1)); go(); };
  link.begin = async (name) => { const [{ examples }, { patched }] = await Promise.all([import("$lib/patch/examples"), import("$lib/projects")]), e = examples.find((k) => k.name === name); if (e) add(patched(e.name, e.bpm, e.make(), e.finish)), show("Patch"), (inviting = false); };
  /** Modules on their way into the library, and who waits to hear what they are called there. */
  let packing = $state.raw<{ patch: any; ids: string[]; name: string; done: (name?: string) => void }>();
  link.pack = (patch, ids, name) => new Promise((done) => (packing = { patch, ids, name, done: (to) => ((packing = undefined), done(to)) }));
  /** Show the library, and this one in it. */
  function browse(key = "") {
    menu = "";
    collection = false;
    if (key) found = "";
    wanted = key;
    library = true;
  }
  /** The part that goes on with songs on other devices. It is fetched by those who have turned it on, and nobody else. */
  async function clouded(on = false) {
    try { if (!on && !localStorage.getItem("phase-cloud")) return; } catch { return; }
    await (await import("$lib/cloud/cloud.svelte")).begin({ hosting: () => band.on }, on);
  }
  /** From one's own page on the Exchange. It turns on the buttons here, and sends nothing. */
  async function toCloud(at: string | null) {
    history.replaceState(history.state, "", location.pathname + location.search);
    if (intro) enter("Stay");
    const there = addressIn(at ?? "") ?? exchange.at, host = there && new URL(there).host;
    if (!there || !(await askSure("Turn on your cloud in this browser?", `Your projects get a button for keeping a sealed copy at ${host} and going on with it on another device. Nothing is sent until you choose a project.`, "Turn it on", false))) return;
    if (there !== exchange.at) settle(there);
    try { localStorage.setItem("phase-cloud", "1"); } catch {}
    await clouded(true);
    songs.tell("Your cloud is on. Choose a project, and press Sync this project.");
    collect();
  }
  /** A link to something on the Exchange. It is shown, and nothing more. */
  async function follow() {
    if (/^#cloud(&at=[\w%.:-]*)?$/.test(location.hash)) return void toCloud(new URLSearchParams(location.hash.slice(7)).get("at"));
    const to = asks(location.hash);
    if (!to) return;
    const { id } = to;
    history.replaceState(history.state, "", location.pathname + location.search);
    if (intro) enter("Stay");
    if (to.at && to.at !== exchange.at) {
      const host = new URL(to.at).host;
      if (!(await askSure(`Open ${host}?`, `The link is from an Exchange at ${host}. Whoever runs it sees what you search for and publish there, and nothing else. ${exchange.at ? `It takes the place of ${new URL(exchange.at).host}, and what you have here stays as it is.` : ""}`, "Use it", false))) return;
      settle(to.at);
    }
    wish.add = to.add ? id : "";
    found = id;
    browse();
  }
  $effect(() => void (ready && untrack(() => {
    try { if (localStorage.getItem("phase-home") === "Desk" && !linked(location.hash) && !intro) show("Desk"); } catch {}
    void clouded().catch(() => {});
    follow();
  })));
  /** Something from the library goes where it was sent. Answers with why it could not. */
  async function place(way: Way["to"], it: { kind: Kind; data: any; name: string }): Promise<string | void> {
    if (busy || queued) return "Something is on its way in. Try again when it is there.";
    if (way === "open") {
      const there = db.list.find((x) => x.id === it.data.id);
      if (!there) return "It is not here any more.";
      if (JSON.stringify($state.snapshot(there)) !== JSON.stringify(it.data)) studio.swap(it.data.id, it.data);
      await open(db.list.find((x) => x.id === it.data.id)!);
      library = false;
      return;
    }
    if (way === "new") {
      const { alone } = await import("$lib/stock/tryout");
      const next = alone(it.kind, it.data, it.name);
      if (db.list.some((x) => x.id === next.id)) next.id = crypto.randomUUID();
      db.list.push(next);
      await open(db.list.at(-1)!);
      show(it.kind === "panel" ? "Panel" : "Patch");
      library = false;
      return;
    }
    if (way === "code") {
      show("Code");
      insert(`$: s("${it.name}")`, true);
      return;
    }
    if (way === "panel") {
      if (p.surface?.controls.length && !(await askSure("Put this panel in the place of yours?", `The panel of ${p.name} has ${p.surface.controls.length} controls. Keep it in the library first if you want it again.`, "Replace it"))) return;
      const { surface, lost } = fittedPanel(it.data.surface, it.data.patch, p.patch && $state.snapshot(p.patch));
      p.surface = { ...surface, locked: false };
      show("Panel");
      if (lost) return `${lost} ${lost === 1 ? "control finds" : "controls find"} nothing to move in this patch. Press ${lost === 1 ? "it" : "them"} in the panel to choose something.`;
      return;
    }
    // A project with nothing in it yet gets a patch to put it in.
    if (!p.patch) {
      const made = patched(p.name, p.bpm, emptyPatch());
      p.patch = made.patch;
      p.code = made.code;
      await open(p);
    }
    show("Patch");
    for (let i = 0; i < 100 && !link.take; i++) await new Promise((done) => setTimeout(done, 30));
    if (!link.take) return "The patch did not open. Try again.";
    link.take(it.kind, it.data, it.name);
  }
  async function create() {
    menu = "";
    const name = await askName("New project", "Untitled", { yes: "Create" });
    if (name) add(project(name));
  }
  async function renameProject() {
    menu = "";
    const it = p;
    const name = await askName("Rename the project", it.name, { yes: "Rename" });
    if (name) it.name = name;
  }
  function twin() {
    menu = "";
    // Everything in it, also what this Phase does not know.
    add({ ...JSON.parse(JSON.stringify(plain(p))), id: crypto.randomUUID(), name: (p.name + " copy").slice(0, 60) });
  }
  // --- the projects, as a place of their own ------------------------------------------
  let collection = $state(false),
    /** What it shows from the start: a view, a set or one song. */
    startAt = $state.raw({ what: "" }),
    sheet = $state<Sheet>();
  function collect(what = "") {
    menu = "";
    library = false;
    startAt = { what };
    collection = true;
  }
  songs.doors.collect = collect;
  songs.doors.sheet = (s) => ((menu = ""), (sheet = s));
  songs.doors.library = () => ((collection = false), browse());
  songs.doors.browse = () => collection;
  const portable = () => {
    const { code } = plain(p);
    return /\bset(cps|cpm)\s*\(/i.test(code) ? code : "setcpm(" + p.bpm + " / 4)\n\n" + code;
  };
  const strudelLink = () => "https://strudel.cc/#" + code2hash(portable());
  function download(json: boolean, extension = ".js") {
    const code = portable();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([json ? JSON.stringify(plain(p), null, 2) : code], {
        type: json ? "application/json" : "text/javascript",
      }),
    );
    a.download = p.name + (json ? ".json" : extension);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    menu = "";
  }
  /** A backup or a package. What is in it says which, and not what it is called. */
  async function meet(f: File) {
    const { isBackup } = await import("$lib/songs/backup");
    if (await isBackup(f)) (sheet = { is: "restore", file: f });
    else arriving = f;
  }
  async function load() {
    const f = file.files?.[0];
    file.value = "";
    if (!f) return;
    if (/\.phase-backup$/i.test(f.name) || /\.phase$/i.test(f.name) || (/\.json$/i.test(f.name) && f.size < 5e6 && /"kind"\s*:\s*"phase-portable"/.test(await f.text()))) {
      await meet(f);
      return;
    }
    if (
      !(await askSure(
        "Open " + f.name + "?",
        "A project is a program. It can reach everything Phase keeps in this browser, so open only files from people you trust.",
        "Open",
        false,
      ))
    )
      return;
    try {
      const text = await f.text();
      let found: Project;
      try {
        found = f.name.endsWith(".json") ? visiting(imported(JSON.parse(text))) : project(f.name, text);
      } catch {
        throw Error(f.name + " is not a project from Phase. Nothing has been changed here.");
      }
      add(found);
    } catch (e) {
      message(e);
    }
  }
  function keys(e: KeyboardEvent) {
    if (
      ready && ed.dom.contains(e.target as Node) &&
      (e.ctrlKey || e.metaKey) &&
      e.key === "/"
    ) {
      e.preventDefault();
      e.stopPropagation();
      startCompletion(ed);
      return;
    }
    // A question that is open takes its own keys, and so does whoever is singing.
    if (question() || sheet || humming) return;
    if (ready && !busy && !intro && (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open], .paper")) {
      e.preventDefault();
      e.stopPropagation();
      popup("projects");
      return;
    }
    if (e.key === "Escape") {
      if (coloursMenu) {coloursMenu=false;coloursButton.focus()}
      else if (driftMenu) {driftMenu=false;driftButton.focus()}
      else if (sending || arriving || given || coding) return;
      else if (publishing) publishing=false;
      else if (menu) { if (menu === "projects") projectButton?.focus(); menu = ""; }
      else if(intro)enter();
      else if(fullscreen)exitStage();
      else expanded = false;
      return;
    }
    if (sending || arriving || given || coding) return;
    // A slider has no use for the space bar, so it plays and pauses from there too.
    const slider = e.target instanceof HTMLInputElement && e.target.type === "range" && e.code === "Space";
    if (!ready || (e.target instanceof HTMLInputElement && !slider) || e.target instanceof HTMLSelectElement || e.repeat) return;
    if (e.target instanceof HTMLTextAreaElement && !(e.ctrlKey || e.metaKey)) return;
    // Shader Lab has an editor of its own.
    if ((e.target as HTMLElement).closest?.(".lab .cm-editor") && !(e.code === "Space" && (e.ctrlKey || e.metaKey))) return;
    if ((view === "Patch" || view === "Desk") && e.key === "Enter") return;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      apply();
    }
    if (
      e.code === "Space" &&
      (e.ctrlKey ||
        e.metaKey ||
        (!ed.dom.contains(e.target as Node) &&
          !(e.target instanceof HTMLButtonElement)))
    ) {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) halt();
      else toggle();
    }
  }
  const mac = typeof navigator !== "undefined" && /Mac|iP(hone|ad)/.test(navigator.platform);
  let projectButton = $state<HTMLButtonElement>();
  function popup(name: string) {
    menu = menu === name ? "" : name;
  }
  function resize(e: PointerEvent) {
    if (!drag) return;
    // Counted from where it begins, which is not the edge of the window while the library is open.
    const at = document.querySelector("main")!.getBoundingClientRect();
    split = Math.max(28, Math.min(60, (100 * (e.clientX - at.left)) / at.width));
  }
  function volume() {
    if (p.master) {
      previous = p.master;
      p.master = 0;
    } else p.master = previous;
  }
</script>

<svelte:head>
  <title>Phase — Strudel Studio</title><link rel="icon" type="image/svg+xml" href={base + "/favicon.svg"} />
</svelte:head>
<svelte:window
  onhashchange={follow}
  onpointermove={resize}
  onpointerup={() => (drag = false)}
  onpointercancel={() => (drag = false)}
  ondragover={(e) => {
    if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
  }}
  ondrop={(e) => {
    // Where nobody else takes a sound, it is cut up. A file never takes the place of the studio.
    const file = e.dataTransfer?.files[0];
    if (!file || e.defaultPrevented) return;
    e.preventDefault();
    const sound = file.type.startsWith("audio/") || /\.(wav|mp3|m4a|flac|ogg|aiff?)$/i.test(file.name);
    if (sound && ready && !humming && !takes.running && !queued && !question() && !sheet && !document.querySelector("dialog[open], .paper, .stock")) hum("flip", file);
  }}
/>
{#if menu}<button
    class="backdrop"
    aria-label="Close menu"
    onclick={() => (menu = "")}
  ></button>{/if}
<header class="flex items-center">
  <div class="brand flex items-center">
<Logo cycle={clock.cycle} />Phase
  </div>
  <div class="relative">
    <button
      class="project"
      title={`Projects (${mac ? "⌘" : "Ctrl"} K)`}
      aria-expanded={menu === "projects"}
      bind:this={projectButton}
      disabled={!ready || busy}
      onclick={() => popup("projects")}
    >
      <Folder /><strong class="truncate">{p.name}</strong><ChevronDown />
    </button>
    {#if menu === "projects"}
      <Switch {p} {mac} close={() => ((menu = ""), projectButton?.focus())} {create} rename={renameProject} duplicate={twin}
        open={(id) => { menu = ""; if (id !== p.id) void songs.tried(() => songs.openSong(id)); }}
        examples={() => ((menu = ""), (gallery = true), show("Patch"))}
        pack={() => ((menu = ""), (sending = ["project/" + p.id]))} />{/if}
  </div>
  <Steps locked={!ready || busy} />
  <nav class="workspaces" aria-label="Workspace">
    <button aria-pressed={!["Patch", "Desk", "Perform", "Panel", "Space", "Takes"].includes(view)} disabled={!!queued} onclick={() => show("Code")}>Code</button>
    <button aria-pressed={view === "Patch"} disabled={!ready} onclick={() => show("Patch")}>Patch</button>
    <button aria-pressed={view === "Desk"} disabled={!ready} onclick={() => show("Desk")}>Desk</button>
    <button aria-pressed={view === "Perform"} disabled={!ready} onclick={() => show("Perform")}>Live</button>
    <button aria-pressed={view === "Panel"} disabled={!ready} onclick={() => show("Panel")}>Panel</button>
    <button aria-pressed={view === "Space"} disabled={!ready} onclick={() => show("Space")}>Space</button>
  </nav>
  <div class="grow"></div>
  <button class="liblink" title="Library" aria-expanded={library} disabled={!ready} onclick={() => (library ? (library = false) : browse())}>
    <LibraryBig />Library
  </button>
  <button class="liblink" title="Reference" disabled={!ready} onclick={() => popup("Reference")}>
    <BookOpen />Reference
  </button>
  <button class="liblink" title="Takes" aria-pressed={view === "Takes"} disabled={!ready} onclick={() => show("Takes")}>
    <ListMusic />Takes
  </button>
  <button class="liblink" title="Play together" aria-expanded={inviting} disabled={!ready} onclick={() => (inviting = !inviting)}>
    <Users />{band.on ? band.guests.length : "Together"}
  </button>
  <button class="liblink" title="Sounds" disabled={!ready} onclick={() => popup("Sounds")}>
    <AudioLines />Sounds
  </button>
  {#if saved === "Not saved"}<button class="save unsaved" title="Why it is not saved" onclick={() => (folded = "")}><CircleAlert />{saved}</button>{:else}<span class="save flex items-center gap-2"><Check />{saved}</span>{/if}
  <Themes open={menu === "themes"} toggle={() => popup("themes")} />
  <button
    title="Keyboard shortcuts"
    aria-label="Keyboard shortcuts"
    onclick={() => popup("help")}
  >
    <Keyboard />
  </button>
  <span class="divider"></span>
  <input
    hidden
    type="file"
    accept=".phase,.phase-backup,.json,.js,.txt,.strudel"
    bind:this={file}
    onchange={load}
  />
  <button title="Import" disabled={!ready || busy} onclick={() => file.click()}>
    <Upload />Import
  </button>
  <div class="relative">
    <button class="bordered" onclick={() => popup("export")}>
      <Download />Export<ChevronDown />
    </button>
    {#if menu === "export"}<div class="menu right-0 exports">
        <button class="told" onclick={() => ((menu = ""), (sending = ["project/" + p.id]))}>Phase package (.phase)<small>All of it, with its sounds and pictures, to play and change in Phase</small></button>
        <button class="told" onclick={() => ((menu = ""), (publishing = true))}>Player (.zip)<small>A small site where others can play it</small></button>
        <button class="told" onclick={() => ((menu = ""), (coding = true))}>Strudel code<small>The music as text. Says first what is not in it</small></button>
        <button class="told" onclick={() => download(true)}>Project (.json)<small>Without your own sounds and pictures</small></button>
      </div>{/if}
  </div>
</header>
{#if inviting}{#await import("$lib/together/Together.svelte") then { default: Together }}<Together room={band} close={() => (inviting = false)} />{/await}{/if}
<section class="transport flex items-center">
  <button
    class="play"
    title={clock.status === "Playing" ? "Pause" : "Play"}
    disabled={!ready || busy}
    onclick={toggle}
  >
    {#if clock.status === "Playing"}<Pause
        fill="currentColor"
      />Pause{:else}<Play fill="currentColor" />Play{/if}
  </button>
  <button
    class="boxed"
    title="Stop"
    aria-label="Stop"
    disabled={!ready}
    onclick={halt}
  >
    <Square fill="currentColor" />
  </button>
  <button
    hidden={view === "Patch" || view === "Desk" || ((view === "Panel" || view === "Space" || view === "Takes") && !dirty)}
    class={["boxed", { changed: dirty }]}
    disabled={!ready || busy || !!queued}
    onclick={() => apply()}
  >
    <RefreshCw />Update
  </button>
  <span class="divider"></span>
  <div class="tempo flex items-center">
    <input
      disabled={!ready}
      aria-label="BPM"
      type="number"
      min="20"
      max="400"
      value={p.bpm}
      onchange={(e) => {
        // An empty field is not a tempo, and what is out of reach is shown as what it became.
        if (e.currentTarget.value) tempo(+e.currentTarget.value);
        e.currentTarget.value = String(p.bpm);
      }}
    /><small>BPM</small>
    <div>
      <button
        disabled={!ready}
        title="Increase BPM"
        onclick={() => tempo(p.bpm + 1)}
      >
        <ChevronUp />
      </button><button
        disabled={!ready}
        title="Decrease BPM"
        onclick={() => tempo(p.bpm - 1)}
      >
        <ChevronDown />
      </button>
    </div>
  </div>
  <span class="divider"></span>
  <div class="time">
    {pad(clock.seconds / 60)}:{pad(clock.seconds % 60)}<span>
      .{pad((clock.seconds * 100) % 100)}
    </span>
  </div>
  <div class="cycle flex items-center gap-2">
    <small>Cycle</small>{pad(localCycle(clock.cycle) + 1)}
    <span class="beats" aria-hidden="true">
      {#each [0, 1, 2, 3] as beat}<i class={{ on: clock.status === "Playing" && Math.floor((((clock.cycle % 1) + 1) % 1) * 4) === beat }}></i>{/each}
    </span>
  </div>
  <div class="grow"></div>
  <button class="humkey" title="Hum a tune, and a band comes in round it" disabled={!ready || !!takes.running || !!queued} onclick={() => hum()}><Mic />Hum</button>
  <button class="humkey" title="Cut up a recording, and make something else of it" disabled={!ready || !!takes.running || !!queued} onclick={() => hum("flip")}><Scissors />Flip</button>
  <button class="humkey" title={p.patch && p.patch.code === p.code ? "Sing or play over the song that is open" : "To sing over a song it has to be a patch. Open one under Patch first"} disabled={!ready || !!takes.running || !!queued || !(p.patch && p.patch.code === p.code)} onclick={dub}><MicVocal />Dub</button>
  <button
    class={["rec", { recording: !!takes.running }]}
    title={takes.running ? "Finish WAV" : "Record WAV"}
    disabled={takes.waiting || !ready || (!takes.running && clock.status === "Paused")}
    onclick={takes.press}
  >
    <Circle fill="currentColor" />{takes.running
      ? pad(takes.seconds / 60) + ":" + pad(takes.seconds % 60)
      : "REC"}
  </button>
  <button class="totakes" title="Takes: stems, MIDI, movements, film and new sounds" aria-label="Takes" aria-pressed={view === "Takes"} disabled={!ready} onclick={() => show("Takes")}><ListMusic /></button>
  {#if takes.wav}<a
      class="wav"
      href={takes.wav.url}
      download={takes.wav.name}
      title="Download last take"
    >
      WAV ↓
    </a>{/if}
  <div class="master flex items-center">
    <button title="Mute master" onclick={volume}>
      {#if p.master}<Volume2 />{:else}<VolumeX />{/if}
    </button><input
      type="range"
      aria-label="Master volume"
      bind:value={p.master}
      style:--v={p.master + "%"}
    />{p.master}%
  </div>
</section>
<main
  class={["flex grow min-h-0", { drag, performing: view === "Perform", patching: view === "Patch" || view === "Desk", whole: view === "Panel" || view === "Space" || view === "Takes", beside: library, filming: !!takes.filming }]}
  style:--split={(view === "Perform" ? 43 : split) + "%"}
>
  {#if patchOpen && ready}
    <PatchView
      visible={view === "Patch" || view === "Desk"}
      table={view === "Desk"}
      onPatch={() => show("Patch")}
      onDesk={() => show("Desk")}
      onPanel={() => show("Panel")}
      {halt}
      covered={fullscreen || expanded || humming}
      {p}
      {dials}
      {move}
      {queued}
      {error}
      locked={busy || !!queued}
      send={music.fromPatch}
      {music}
      browse={() => { if (!library) browse(); }}
      jump={(part, loop) => navigate(part, loop)}
      open={add}
      leave={() => show("Code")}
      {pictures}
      {picture}
      artAccent={accent}
      {grip}
      bind:gallery
      bind:hold
      {trip}
      {dubs}
      dubbed={() => (dubs = 0)}
      exported={() => ({ code: portable(), save: () => download(false, ".strudel"), link: strudelLink })}
    />
  {/if}
  {#if view === "Panel" && ready}
    {#await import("$lib/panel/PanelLab.svelte") then { default: PanelLab }}<PanelLab {p} {music} {desk} hands={grip} {room} screen={(el) => (screen = el)} {point} visit={(id) => ((link.look = id), show("Patch"))} publish={() => (publishing = true)} />{/await}
  {:else if view === "Space" && ready}
    {#await import("$lib/space/SpaceLab.svelte") then { default: SpaceLab }}<SpaceLab {p} {music} {room} />{/await}
  {:else if view === "Takes" && ready}
    {#await import("$lib/takes/Takes.svelte") then { default: Takes }}<Takes {p} {takes} targets={() => desk.targets} stopped={clock.status === "Paused"} put={p.patch && p.patch.code === p.code ? putIn : undefined} code={(line) => insert(line, true)} />{/await}
  {/if}
  {#if pointing}<div class="pointing" role="status">Turn any value here, and the control is connected to it.<button class="bordered" onclick={unpoint}>Cancel</button></div>{/if}
  <section class="panel code">
    <div class="bar">
      {#if view === "Perform"}<strong>Live</strong>
      {:else}
        <nav class="tabs">
          {#each ["Code", "FX", "Live", "Scenes", "MIDI"] as tab}<button
              class={{ selected: tab === view }}
              onclick={() => show(tab)}
            >
              {tab === "Live" ? "Knobs" : tab}
            </button>{/each}
        </nav>
        <div class="grow"></div>
        {#if view === "Code"}<button
            disabled={!ready || !!queued}
            title="Undo"
            onclick={() => undo(ed)}
          >
            <Undo2 />
          </button><button
            disabled={!ready || !!queued}
            title="Redo"
            onclick={() => redo(ed)}
          >
            <Redo2 />
          </button>{/if}
      {/if}
    </div>
    <div
      class="grow min-h-0"
      hidden={view !== "Code"}
      inert={!!queued}
      bind:this={host}
    ></div>
    {#if ready}<div class="rackwrap" hidden={view === "Code"}>
        <Rack
          {p}
          {tracks}
          {view}
          {dials}
          {launch}
          {queued}
          {activeScene}
          {glide}
          glideTo={away ? music.nudge : undefined}
          {addSlider}
          locked={busy || !!queued}
        />
      </div>{/if}
    {#if error}<div class="error" role="alert">{error}</div>{/if}
    <div class="foot flex items-center">
      <i class={{ warn: dirty || !!error }}></i>{error
        ? "Error"
        : busy
          ? "Evaluating…"
          : dirty
            ? "Changes pending"
            : ready
              ? "Ready"
              : "Initializing…"}
      <div class="grow"></div>
      {queued ||
        (view !== "Perform" ? mac ? "⌘ Enter to update" : "Ctrl + Enter to update" : activeScene || "Phase")}
    </div>
  </section>
  <button
    disabled={view === "Perform"}
    class="resize"
    aria-label="Resize editor"
    title="Drag to resize"
    onpointerdown={() => (drag = true)}
    onkeydown={(e) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!by) return;
      e.preventDefault();
      split = Math.min(60, Math.max(28, split + by));
    }}
  >
    <GripVertical />
  </button>
  <div class="right flex flex-col grow min-w-0">
    <section class="panel grow min-h-0">
      <div class="bar">
        <strong>Timeline</strong><span class="badge">
          {tracks.length} tracks
        </span>
        <div class="switch" role="group" aria-label="What the timeline shows">
          <button aria-pressed={!arranging} onclick={() => (arranging = false)}>Events</button>
          <button aria-pressed={arranging} disabled={!ready} title="Say when everything plays" onclick={() => ((arranging = true), p.patch && (patchOpen = true))}>Arrange</button>
        </div>
        <div class="grow"></div>
        {#if !arranging}
        <div class="relative">
          <button class="bordered mode" onclick={() => popup("mode")}>
            {p.mode}<ChevronDown />
          </button>
          {#if menu === "mode"}<div class="menu right-0">
              {#each modes as mode}<button
                  onclick={() => {
                    p.mode = mode;
                    menu = "";
                  }}
                >
                  {mode}{#if mode === p.mode}<Check />{/if}
                </button>{/each}
            </div>{/if}
        </div>
        <span class="divider"></span><button
          disabled={p.zoom === 16}
          title="Zoom out"
          onclick={() => (p.zoom *= 2)}
        >
          <Minus />
        </button><span class="zoom" title="How many cycles are seen at a time">{p.zoom} cyc</span><button
          disabled={p.zoom === 1}
          title="Zoom in"
          onclick={() => (p.zoom /= 2)}
        >
          <Plus />
        </button>
        {/if}
      </div>
      {#if arranging}
        {#if hold && p.patch}{#key p.id}<Arranger {hold} {trip} project={p.id} full />{/key}
        {:else if !p.patch}<div class="writtenby"><p><strong>{p.name} is written in code.</strong> It stays exactly as it is. {parts.length ? "Its sections come from arrange(), and are shown over the events: press one to go there, or to loop it." : "Write arrange() in it to give it sections."} Regions are drawn for what is made in Patch.</p><button class="bordered" onclick={() => show("Patch")}>Open Patch</button></div>{/if}
      {/if}
      {#if parts.length && !arranging}
        <Arrange {parts} cycle={localCycle(clock.cycle)} loop={move.loop}
          locked={busy || !!queued} jump={(part)=>navigate(part)} toggle={(part)=>navigate(part,true)} />
      {/if}
      <div
        class="lanes"
        hidden={arranging}
        bind:this={lanes}
        style:--cycles={p.zoom}
        style:--pos={p.mode === "Waveform"
          ? "-100%"
          : (100 * (clock.cycle - start)) / p.zoom + "%"}
      >
        <div class="ruler flex">
          <small class="head">Tracks</small>
          <div class="gridbg flex grow relative">
            {#each Array(p.zoom) as _, i}<span class="flex-1">
                {localCycle(start + i) + 1}
              </span>{/each}
          </div>
        </div>
        {#each tracks as t (t.id)}
          {@render lane(t, p.mix[t.id])}
        {/each}
        {#snippet lane(t: Track, m: Project["mix"][string])}
          <div
            class={["lane flex", { expanded: m.expanded, quiet: m.mute || (!m.solo && tracks.some((a) => p.mix[a.id].solo)) }]}
            style:--accent={t.color}
          >
            <div class="head">
              <div class="flex items-center">
                <button
                  class="track"
                  onclick={() => (m.expanded = !m.expanded)}
                >
                  <b>{t.name}</b>{#if m.expanded}<ChevronDown />{:else}<ChevronRight />{/if}
                </button>
              </div>
              <div class="controls flex items-center">
                <button
                  title={"Mute " + t.name}
                  class={{ on: m.mute }}
                  onclick={() => (m.mute = !m.mute)}
                >
                  M
                </button><button
                  title={"Solo " + t.name}
                  class={{ on: m.solo }}
                  onclick={() => (m.solo = !m.solo)}
                >
                  S
                </button>
                <input
                  type="range"
                  aria-label={t.name + " volume"}
                  style:--v={m.volume + "%"}
                  bind:value={m.volume}
                  disabled={!!p.controls.curves?.[t.id]?.Volume}
                />
                {#if p.controls.curves?.[t.id]}<button class="on" title={`${Object.keys(p.controls.curves[t.id]).join(" and ")} of ${t.name} ${Object.keys(p.controls.curves[t.id]).length > 1 ? "follow curves" : "follows a curve"}. Press to let it stand still`} aria-label={`Curves of ${t.name}`} onclick={() => still(t.id, t.name)}>∿</button>{/if}
              </div>
              {#if m.expanded}<small>Vol {m.volume}%</small>{/if}
            </div>
            <div
              class={[
                "gridbg grow relative",
                {
                  muted:
                    m.mute || (!m.solo && tracks.some((a) => p.mix[a.id].solo)),
                },
              ]}
            >
              <canvas></canvas>
            </div>
          </div>
        {/snippet}
        {#if !tracks.length}<div class="m-auto text-center">
            Write a pattern and press Update
          </div>{/if}
      </div>
    </section>
    <section bind:this={monitor} aria-label="Master visuals" onpointermove={reveal} onpointerdown={reveal} onfocusin={reveal}
      class={["panel monitor", { enlarged: expanded&&!fullscreen, stage:fullscreen, quiet:fullscreen&&!hud&&!overlay&&!driftMenu&&!coloursMenu }]}>
      <div class="analyzer-head flex items-center gap-2">
        <strong>Output</strong>
        <div class="grow"></div>
        {#if analyzer==="Fluid"&&!unavailable}
          <button title="Boost bass hits" aria-pressed={beatBoost} class={{chosen:beatBoost}} onclick={toggleBeat}>Beat</button>
        {/if}
        {#if cinematic(analyzer)}
          <button class={["pulse",{chosen:pulsing}]} title={pulsing?"The picture grows with the beat · press to keep its size":"The picture keeps its size · press to let it grow with the beat"} aria-label="Pulse" aria-pressed={pulsing} onclick={togglePulse}><HeartPulse/><span class="drift-name">Pulse</span></button>
        {/if}
        <div class="art-palette" title={"Visual palette · "+palette.name}>
          <button bind:this={coloursButton} class="swatch" title="Choose your own colours" aria-label="Choose your own colours" aria-expanded={coloursMenu} onclick={openColours}><span style:background={palette.colors.length>1?"linear-gradient(115deg,"+palette.colors.join(",")+")":palette.colors[0]??"var(--accent)"}></span></button>
          <select aria-label="Visual palette" value={palette.name} onchange={(e)=>setPalette(named(e.currentTarget.value))}>
            {#if mine.list.length}<optgroup label="Yours">{#each mine.list as item}<option value={item.name}>{item.name}</option>{/each}</optgroup>{/if}
            {#each palettes as item}<option value={item.name}>{item.name}</option>{/each}
          </select>
        </div>
        <select aria-label="Visualization" value={analyzer} onchange={(e)=>chooseVisual(e.currentTarget.value)}>
          {#if ownPicture}<optgroup label="Patch"><option value={OWN}>Your own</option></optgroup>{/if}
          {#each visualGroups as group}
            <optgroup label={group.label}>
              {#each group.items as mode}<option value={mode}>{mode}</option>{/each}
            </optgroup>
          {/each}
        </select>
        <button bind:this={driftButton} title="Drift between visuals" aria-expanded={driftMenu} aria-pressed={drift.on} class={{chosen:drift.on}} onclick={openDrift}><Shuffle/><span class="drift-name">Drift</span></button>
        <button class={["film",{chosen:!!takes.filming}]} title={takes.filming?"Finish the film":"Film the picture with its sound, up to 10 minutes"} aria-pressed={!!takes.filming} disabled={takes.waiting||!ready||(!takes.running&&clock.status==="Paused")} onclick={takes.shoot}><Video/>{#if takes.filming}{pad(takes.seconds/60)+":"+pad(takes.seconds%60)}{:else}<span class="drift-name">Film</span>{/if}</button>
        {#if takes.film&&!takes.filming}<a class="wav" href={takes.film.url} download={takes.film.name} title="Download the last film">{takes.film.ending.toUpperCase()} ↓</a>{/if}
        {#if fullscreen}
          {#if overlay}
            <button title="Apply code" class={{chosen:dirty}} disabled={busy||!!queued} onclick={() => apply()}>{busy?"Applying…":dirty?"Update •":"Update"}</button>
          {/if}
          <button disabled={!ready} title="Toggle code overlay" aria-pressed={overlay} class={{chosen:overlay}} onclick={()=>overlay=!overlay}><CodeXml/>Code</button>
          <button title={clock.status==="Playing"?"Pause visuals playback":"Start visuals playback"} onclick={toggle}>{clock.status==="Playing"?"Pause":"Play"}</button>
          <button title="Exit fullscreen" onclick={exitStage}><Shrink/></button>
        {:else}
        <button title="Fullscreen visuals" onpointerdown={(e)=>touchLaunch=e.pointerType==="touch"} ontouchstart={()=>touchLaunch=true} onclick={enterStage}><Fullscreen/></button>
        <button
          title={expanded ? "Collapse analyzer" : "Expand analyzer"}
          onclick={() => (expanded = !expanded)}
        >
          {#if expanded}<Minimize2 />{:else}<Maximize2 />{/if}
        </button>
        {/if}
      </div>
      {#if coloursMenu}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="drift-shade" onclick={()=>coloursMenu=false}></div>
        <div class="drift-menu" role="dialog" aria-label="Colours" style={driftPlace}>
          <Colours {palette} start={companions(accent())} use={setPalette} close={()=>{coloursMenu=false;coloursButton.focus()}}/>
        </div>
      {/if}
      {#if driftMenu}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="drift-shade" onclick={()=>driftMenu=false}></div>
        <div class="drift-menu" role="dialog" aria-label="Drift" style={driftPlace}>
          <div class="drift-row">
            <label><input type="checkbox" checked={drift.on} onchange={(e)=>{shown=0;updateDrift({on:e.currentTarget.checked})}}/><strong>Change visuals automatically</strong></label>
            <select aria-label="Change every" value={String(drift.seconds)} onchange={(e)=>updateDrift({seconds:+e.currentTarget.value})}>
              {#each intervals as item}<option value={String(item.seconds)}>{item.label}</option>{/each}
            </select>
          </div>
          <div class="drift-row">
            <small>{drift.picks.length<2?"Pick at least two":drift.picks.length+" selected"}</small>
            <button onclick={()=>updateDrift({picks:[...suggested]})}>Suggested</button>
            <button onclick={()=>updateDrift({picks:[...visualModes]})}>All</button>
            <button onclick={()=>updateDrift({picks:[]})}>None</button>
          </div>
          {#each visualGroups as group}
            <fieldset><legend>{group.label}</legend>
              {#each group.items as mode}
                <label><input type="checkbox" checked={drift.picks.includes(mode)} onchange={()=>togglePick(mode)}/>{mode}</label>
              {/each}
            </fieldset>
          {/each}
        </div>
      {/if}
      <div class="monitor-body">
        <div class="trace">
        {#if fullscreen&&overlay}
          <div class="projection">
            <div class="stage-editor" inert={!!queued} {@attach projectEditor}></div>
            {#if error}<div class="error" role="alert">{error}</div>{/if}
          </div>
        {/if}
        <canvas style:opacity={analyzer !== "Waveform" ? 1 : 0} bind:this={fft}
        ></canvas>
        <canvas
          style:opacity={analyzer === "Waveform" ? 1 : 0}
          bind:this={scope}
        ></canvas>
        {#if analyzer==="Fluid"}
          {#if unavailable}
            <small class="fluid-note">WebGL unavailable · showing Ink</small>
          {:else}
            <canvas class="fluid" aria-label="Fluid · drag to stir" {@attach mountFluid}></canvas>
          {/if}
        {/if}
        <canvas class="veil" aria-hidden="true" bind:this={veil}></canvas>
        </div>
        <div class="output-meter">
          <small>OUT</small>
          <div class="meter">
            <div
              style:height={Math.min(
                100,
                Math.max(0, 100 + (20 * Math.log10(peak || 1e-8) * 100) / 60),
              ) + "%"}
            ></div>
          </div>
          <span class="db">
            {peak > 0.0001 ? (20 * Math.log10(peak)).toFixed(1) : "−∞"} dB
          </span>
        </div>
      </div>
    </section>
  </div>
</main>
<footer class="flex items-center">
  <i class={{ idle: clock.status !== "Playing" }}></i>{clock.status}<span
    class="divider"
  ></span>{ready ? Math.round(ctx.sampleRate / 100) / 10 + " kHz" : "…"}
  <div class="grow"></div>
  <a href="https://strudel.cc" target="_blank" rel="noreferrer">
    Powered by Strudel
  </a><span class="divider"></span><a href={base + "/LICENSE.txt"} target="_blank">
    AGPL-3.0+
  </a><a href={base + "/fluid-license.txt"} target="_blank">Fluid MIT</a><a href={base + "/font-license.txt"} target="_blank">Fonts OFL</a><a href={base + "/source.zip"} download>Source</a>
</footer>
{#if publishing && ready}
  {#await import("$lib/player/Publish.svelte") then { default: Publish }}<Publish {p} visual={analyzer} still={!pulsing} close={() => (publishing = false)} quiet={halt} />{/await}
{/if}
{#if library && ready}
  {#key wanted + "|" + found}{#await import("$lib/stock/Drawer.svelte") then { default: Drawer }}<Drawer {p} start={wanted} {found} wanted={(bytes, origin) => (given = { bytes, origin })} playing={clock.status === "Playing"} close={() => ((library = false), (found = ""))} go={place} send={(keys) => (sending = keys)} arrive={meet} quiet={halt} {music} />{/await}{/key}
{/if}
{#if collection && ready}
  {#await import("$lib/songs/Projects.svelte") then { default: Projects }}{#key startAt}<Projects {p} start={startAt.what} playing={clock.status === "Playing"} quiet={halt} {create} close={() => (collection = false)} send={(keys) => (sending = keys)} arrive={meet} />{/key}{/await}
{/if}
{#if sheet}
  {#await import("$lib/songs/Sheets.svelte") then { default: Sheets }}<Sheets {sheet} close={() => (sheet = undefined)} />{/await}
{/if}
<Notice />
{#if packing}
  {#await import("$lib/stock/KeepSheet.svelte") then { default: KeepSheet }}<KeepSheet {...packing!} />{/await}
{/if}
{#if sending}
  {#await import("$lib/stock/Send.svelte") then { default: Send }}<Send keys={sending!} close={() => (sending = undefined)} />{/await}
{/if}
{#if arriving || given}
  {#await import("$lib/stock/Arrive.svelte") then { default: Arrive }}<Arrive file={arriving} bytes={given?.bytes} origin={given?.origin} playing={clock.status === "Playing"} close={() => (arriving = given = undefined)} quiet={halt} done={(l, now) => {
    arriving = given = undefined;
    const first = l.keys.find((k) => k.startsWith("project/"));
    if (now && first && !notesOf(first).guest) return void open(db.list.find((x) => "project/" + x.id === first)!);
    library = false;
    browse(now && first ? first : l.keys.length === 1 ? l.keys[0] : "");
  }} />{/await}
{/if}
{#if coding}
  {#await import("$lib/stock/Code.svelte") then { default: Code }}<Code lost={lostInCode(p, own.names.filter((n) => p.code.includes(n)))} link={strudelLink()} save={(ending) => download(false, ending)} close={() => (coding = false)} />{/await}
{/if}
{#if keep.trouble && keep.trouble !== folded}
  <Kept file={() => download(true)} room={() => ((folded = keep.trouble), browse())} close={() => (folded = keep.trouble)} />
{:else if moved}
  <Moved to={moved} room={() => ((moved = ""), browse())} close={() => (moved = "")} />
{/if}
{#if question()}{#key question()}<Ask q={question()!} />{/key}{/if}
{#if making === "flip" && ready}
  {#await import("$lib/flip/Flip.svelte") then { default: Flip }}<Flip {music} file={record} draft={db.list.find((x) => x.id === hummed)} start={startHum} keep={keepHum} drop={dropHum} close={() => (making = "")} />{/await}
{:else if making && ready}
  {#await import("$lib/hum/Hum.svelte") then { default: Hum }}<Hum {music} draft={db.list.find((x) => x.id === hummed)} start={startHum} keep={keepHum} drop={dropHum} close={() => (making = "")} />{/await}
{/if}
{#if intro}<Intro hum={() => hum()} {ready} playing={clock.status === "Playing"} {begin} {enter} {lead} others={exchange.at} />{/if}
{#if path}{#key path}<Paths {path} {p} playing={clock.status === "Playing"} recording={!!takes.running} go={lead} close={() => (path = undefined)} />{/key}{/if}
{#snippet glide()}
  {#if away}
    <Glide
      travel={{ home: music.home, at: music.glideAt, here: activeScene, away, scenes: music.farScenes, auto: music.auto }}
      locked={!ready || !!queued || dirty}
      note={music.glideNote}
      choose={music.choose}
      move={music.glideTo}
      grab={music.grab}
      settle={music.settle}
      ride={music.ride}
    />
  {/if}
{/snippet}
{#snippet keycaps(keys: string)}
  <kbd>{#each keys.split(" ") as key}{#if key === "/" && keys.includes(" / ")}<b>/</b>{:else}<span>{mac && key === "Ctrl" && !keys.includes("Space") ? "⌘" : key}</span>{/if}{/each}</kbd>
{/snippet}
{#if menu === "help"}<div class="help panel">
    <div class="bar">
      <Keyboard />Keyboard shortcuts
      <div class="grow"></div>
      <button title="Close" onclick={() => (menu = "")}><X /></button>
    </div>
    <p>Play / pause {@render keycaps("Ctrl Space")}</p>
    <p>Stop {@render keycaps("Ctrl Shift Space")}</p>
    <p>Update {@render keycaps("Ctrl Enter")}</p>
    <p>Undo / redo {@render keycaps("Ctrl Z / Ctrl Shift Z")}</p>
    <p>Autocomplete {@render keycaps("Ctrl /")}</p>
    <p>Find a project {@render keycaps("Ctrl K")}</p>
    <h4>In Patch</h4>
    <p>Add a module {@render keycaps("A")}</p>
    <p>Show everything, or what is chosen {@render keycaps("F")}</p>
    <p>Hide the pictures {@render keycaps("H")}</p>
    <p>Remove {@render keycaps("Delete")}</p>
    <p>Mutate / bypass {@render keycaps("M / B")}</p>
    <p>Duplicate {@render keycaps("Ctrl D")}</p>
    <p>Make an instrument {@render keycaps("G")}</p>
    <p>To hear something else in the place of a module, choose it and press <b>Swap</b>. Nothing changes until <b>Apply</b>.</p>
    <hr />
    <h4>Show me how</h4>
    <div class="ways">{#each [["play", "Play"], ["build", "Build"], ["share", "Share"]] as const as [k, name]}<button class="bordered" disabled={!ready} onclick={() => lead(k)}>{name}</button>{/each}</div>
    <button class="bordered" disabled={!ready} onclick={welcome}><Play />Play the first minute again</button>
    <p><a href="https://github.com/dynamitharry/phase-studio/blob/main/docs/help.md" target="_blank" rel="noreferrer">When something does not work</a></p>
    <p>
      One cycle spans four beats. Name tracks with labels like Bass: or use $:
      for anonymous tracks. REC captures up to 10 minutes. Press it again and
      save the WAV before leaving. <b>Takes</b>, beside it, has every track, the notes
      and what you moved. <b>Film</b>, above the picture, saves the picture with its sound.
    </p>
    <p>
      Only run trusted JavaScript. Built-in synths are available offline after
      loading. Load sample banks with samples().
    </p>
    <p>
      Phase © 2026 Phase contributors. Strudel © Strudel contributors.
      AGPL-3.0-or-later, without warranty.
    </p>
  </div>{/if}

{#if menu === "Reference" || menu === "Sounds"}<BrowserPanel
    tab={menu}
    close={() => (menu = "")}
    {insert}
  />{/if}
