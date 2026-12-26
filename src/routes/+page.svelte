<script lang="ts">
  import Ask from "$lib/Ask.svelte";
  import { askName, askSure, question } from "$lib/question.svelte";
  import {shiftControls} from "../lib/slider";
  import {art,palettes,pickPalette,type Palette} from "$lib/artPalette";
  import {mine,named,restorePalettes} from "$lib/palettes.svelte";
  import Colours from "$lib/Colours.svelte";
  import {visualGroups, modes as visualModes} from "$lib/visuals";
  import {companions,OWN, calm as calmed, cinematic, prepared, pressing, restless} from "$lib/cinema";
  import {painted} from "$lib/patch/graph";
  import {dealer, intervals, loadDrift, saveDrift, suggested} from "$lib/drift";
  import {Fullscreen, Shrink, Shuffle, Video, HeartPulse} from "lucide-svelte";
  import Logo from "../lib/Logo.svelte";
  import Themes from "../lib/Themes.svelte";
  import { base } from "$app/paths";
  import "../style.css";
  import { onMount } from "svelte";
  import {
    BookOpen,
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
    Redo2,
    CodeXml,
    AudioLines,
    Check,
    Copy,
    Trash2,
    Pencil,
    X,
    FileMusic,
    LayoutGrid,
    Workflow,
    ChevronUp,
    GripVertical,
  } from "lucide-svelte";
  import { undo, redo } from "@codemirror/commands";
  import { editor, highlight } from "$lib/editor";
  import { init, repl, reset, ctx } from "$lib/engine";
  import { evaluate } from "$lib/evaluate";
  import { clock, cycleNow, play, pause, stop, tick, wake } from "$lib/playback.svelte";
  import {setScore} from "$lib/score";
  import { events, type EventNote } from "$lib/events";
  import {fluid} from "$lib/fluid";
  import { connect, lend, levels, mix, waterfall, wave, spectrumFrame } from "$lib/audio";
  import { draw } from "$lib/timeline";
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
  import { restoreOwn } from "$lib/own.svelte";
  import Rack from "$lib/Rack.svelte";
  import { record } from "$lib/recorder";
  import { canFilm, film } from "$lib/shoot";
  import Intro from "$lib/Intro.svelte";
  import { examples as patches } from "$lib/patch/examples";
  import Glide from "$lib/Glide.svelte";
  import { alike, between, effectsBetween, loudness, pairs, share, type Ends } from "$lib/glide";
  import Arrange from "$lib/Arrange.svelte";
  import {arrangement,beginning,position,transportPattern,type Position,type Part} from "$lib/arrangement";
  import { stage, type Dial } from "$lib/performance";
  import { stack } from "@strudel/web";
  import PatchView from "$lib/patch/Patch.svelte";
  import type { Patch } from "$lib/patch/graph";
  import { code2hash } from "@strudel/web";
  import { midi, disconnect } from "$lib/midi.svelte";
  import type { Scene } from "$lib/projects";
  import { fader } from "$lib/engine";
  import { startCompletion } from "@codemirror/autocomplete";
  import { Circle } from "lucide-svelte";
  /** The examples for Patch lie in front of what is open. */
  let gallery = $state(false);
  let view = $state("Code"),
    dials = $state.raw<Dial[]>([]),
    activeScene = $state(""),
    queued = $state("");
  let bank = 0;
  let pending: { at: number; commit: () => void } | undefined;
  let capture = $state.raw<Awaited<ReturnType<typeof record>>>(),
    writing = $state(false),
    take = $state(""),
    takeName = $state(""),
    duration = $state(0);
  async function recording() {
    if (writing) return;
    const name = p.name;
    writing = true;
    try {
      if (capture) {
        const result = capture.stop();
        capture = undefined;
        const blob = await result;
        if (take) URL.revokeObjectURL(take);
        take = URL.createObjectURL(blob);
        takeName =
          name + "-" + new Date().toISOString().replaceAll(":", "-") + ".wav";
      } else {
        duration = 0;
        capture = await record(() => recording());
      }
    } catch (e) {
      message(e);
    } finally {
      writing = false;
    }
  }
  let reel = $state.raw<Awaited<ReturnType<typeof film>>>(),
    developing = $state(false),
    filmed = $state(""),
    filmName = $state(""),
    filmTime = $state(0);
  /** The canvas that is seen now. What fades out over it lies above. */
  const onScreen = () =>
    [...monitor.querySelectorAll<HTMLCanvasElement>(".trace canvas:not(.veil)")].findLast((c) => c.width && c.style.opacity !== "0");
  function shoot() {
    if (!reel) return;
    const fading = veil.getAnimations()[0]?.playState === "running";
    reel.shoot(onScreen(), fading ? veil : undefined, fading ? +getComputedStyle(veil).opacity : 0);
  }
  async function filming() {
    if (developing) return;
    const name = p.name;
    developing = true;
    try {
      if (reel) {
        const take = reel;
        reel = undefined;
        const blob = await take.stop();
        if (filmed) URL.revokeObjectURL(filmed);
        filmed = URL.createObjectURL(blob);
        filmName = name + "-" + new Date().toISOString().replaceAll(":", "-") + "." + take.ending;
      } else {
        const first = onScreen();
        if (!first) return;
        filmTime = 0;
        reel = await film(first, () => filming());
      }
    } catch (e) {
      message(e);
    } finally {
      developing = false;
    }
  }
  // Kept once opened, so undo and versions survive a visit to CODE or LIVE.
  let patchOpen = $state(false);
  function show(next: string) {
    if (pending && next === "Code") return;
    if (next === "Patch") patchOpen = true;
    view = next;
    if (view === "Code") requestAnimationFrame(() => ed?.requestMeasure());
  }
  async function addSlider(from: number, method: string) {
    if (busy || pending || ed.state.doc.toString() !== p.code) return;
    letGo();
    const insert = "." + method;
    const before = JSON.parse(JSON.stringify(p.controls));
    const previousDials = dials;
    dials = [];
    shiftControls(p.controls, from, insert.length);
    ed.dispatch({ changes: { from, insert } });
    if (!(await apply())) {
      p.controls = before;
      dials = previousDials;
      ed.dispatch({ changes: { from, to: from + insert.length, insert: "" } });
    }
  }
  let active = $state("");
  let sourcePattern:any;
  let move=$state.raw<Position>(beginning);
  // A patch knows its own sections. Written code is read for arrange().
  function partsOf(code:string, patch?:Patch):Part[]{
    if(!patch || patch.code!==code)return arrangement(code);
    if(patch.sections.length<2)return [];
    let start=0;
    return patch.sections.map(({name,length})=>{const part={name,length,start} as Part;start+=length;return part});
  }
  let parts=$derived.by(()=>partsOf(active,p.patch));
  let total=$derived(parts.reduce((sum,part)=>sum+part.length,0));
  const localCycle=(cycle:number)=>total?position(cycle,move)%total:cycle;

  function navigate(part:Part, toggleLoop=false){
    if(pending||busy||!sourcePattern)return;
    letGo();
    const running=clock.status!=="Stopped";
    const at=running?Math.floor(repl.scheduler.lastEnd)+1:0;
    const release=toggleLoop&&move.loop;
    const next:Position={at,from:release&&running?position(at-1,move)+1:part.start,
      loop:release?null:(toggleLoop||move.loop?part:null)};
    const target=transportPattern(sourcePattern,next);
    const commit=()=>{
      move=next;
      pattern=target;
      repl.scheduler.pattern=target;
      cache="";
      queued="";
      pending=undefined;
    };
    if(!running){commit();return;}
    repl.scheduler.pattern=stage(pattern,target,at);
    pending={at,commit};
    queued=(release?"Release loop":(next.loop?"Loop ":"Jump ")+part.name)+" · next cycle";
  }

  /** The project becomes the scene that was launched, or glided to. */
  function arrive(copy: Scene, next: Project, result: Awaited<ReturnType<typeof evaluate>>, other: number, ringing = false) {
    for (const [control, key] of Object.entries(p.controls.bindings)) if (key === "glide") next.controls.bindings[control] = key;
    bank = other;
    p.code = copy.code;
    p.mix = next.mix;
    p.controls = next.controls;
    p.patch = copy.patch;
    move=beginning;
    sourcePattern=result.pattern;
    pattern = result.pattern;
    tracks = result.tracks;
    dials = result.dials;
    repl.scheduler.pattern = pattern;
    ed.dispatch({
      changes: { from: 0, to: ed.state.doc.length, insert: p.code },
    });
    active = p.code;
    cache = "";
    activeScene = copy.name;
    queued = "";
    pending = undefined;
    connect(tracks, ringing);
    mix(p, tracks);
  }

  // --- glide ---------------------------------------------------------------
  // Two ends, like a crossfader. The project is always the scene at one of
  // them, its home. The other end can be exchanged for any scene.
  let home = $state(0),
    glideAt = $state(0),
    farName = $state(""),
    left = $state.raw<Scene>(),
    auto = $state.raw<{ from: number; to: number; start: number; cycles: number }>();
  type Trip = Ends & { far: Scene; next: Project; result: Awaited<ReturnType<typeof evaluate>>; other: number; tracks: Track[]; start: Scene; pairs: ReturnType<typeof pairs> };
  let trip: Trip | undefined, preparing: Promise<void> | undefined;
  const farScenes = $derived.by(() => [...p.scenes.filter((s) => s.name !== activeScene), ...(left && !p.scenes.some((s) => s.name === left!.name) ? [left] : [])]);
  const away = $derived(farScenes.find((s) => s.name === farName) ?? farScenes[0]);
  const glideNote = $derived.by(() => (dirty ? "Update your code first, then glide" : ""));
  function glideTo(at: number) {
    if (!away || !ready || dirty || pending || (busy && !preparing)) return;
    glideAt = at;
    if (trip) travel();
    else if (Math.abs(at - home) > 0.002) preparing ??= prepare(away).finally(() => (preparing = undefined));
  }
  async function prepare(scene: Scene) {
    if (working) await working;
    if (busy) return;
    const far = JSON.parse(JSON.stringify(scene)) as Scene,
      start = snapshot(p, activeScene || "Before");
    let next = $state<Project>({ ...p, ...far, name: p.name });
    const id = p.id,
      other = bank === 0 ? 1024 : 0,
      cps = repl.scheduler.cps;
    busy = true;
    error = "";
    try {
      const result = await evaluate(next, other);
      repl.scheduler.pattern = pattern;
      repl.setCps(cps);
      if (p.id !== id) return;
      const same = alike(far.code, start.code);
      const ends: Ends = { a: start, b: JSON.parse(JSON.stringify({ mix: next.mix, controls: next.controls })), from: dials, to: result.dials, same };
      trip = { ...ends, far, start, next, result, other, tracks, pairs: pairs(ends) };
      levels(result.tracks, () => 0);
      lend(true);
      // Different music plays side by side, on tracks of its own. Nothing is
      // asked of the side that cannot be heard.
      if (!same) {
        const mine = trip;
        repl.scheduler.pattern = stack(
          pattern.filterHaps(() => trip !== mine || distance() < 0.998),
          result.pattern.filterHaps(() => trip === mine && distance() > 0.002),
        );
      }
      travel();
    } catch (e) {
      repl.scheduler.pattern = pattern;
      repl.setCps(cps);
      glideAt = home;
      auto = undefined;
      message(e);
    } finally {
      busy = false;
    }
    if (trip && !gripping && !auto) settle();
  }
  const distance = () => Math.abs(glideAt - home);
  function travel() {
    if (!trip) return;
    const t = distance(),
      { a, b, same, next, result } = trip;
    for (const [d, e] of trip.pairs) {
      const v = between(a.controls.values[d.key], b.controls.values[e.key], t, d);
      p.controls.values[d.key] = v;
      next.controls.values[e.key] = v;
    }
    for (const id of new Set([...Object.keys(a.controls.fx), ...Object.keys(b.controls.fx)]))
      if (same || (a.mix[id] && b.mix[id] && trip.tracks.some((x) => x.id === id) && result.tracks.some((x) => x.id === id))) {
        const f = effectsBetween(a.controls.fx[id], b.controls.fx[id], t);
        p.controls.fx[id] = f;
        next.controls.fx[id] = { ...f };
      }
    const [out, into] = share(t);
    levels(trip.tracks, (x) => {
      const from = loudness(a, trip!.tracks, x.id);
      return same ? from + (loudness(b, result.tracks, x.id) - from) * t : from * out;
    });
    if (!same) levels(result.tracks, (x) => loudness(b, result.tracks, x.id) * into);
  }
  let gripping = false;
  /** The hand is gone. At an end the glide is over, in between it stays. */
  function settle() {
    if (!trip) {
      if (!preparing) glideAt = home;
      return;
    }
    const t = distance();
    if (t < 0.01) letGo();
    else if (t > 0.99) {
      const { far, next, result, other, start, pairs: matched } = trip;
      glideAt = 1 - home;
      travel();
      trip = undefined;
      lend(false);
      left = start;
      farName = start.name;
      home = 1 - home;
      // Exactly the scene, not a value that is very nearly there.
      for (const d of result.dials) next.controls.values[d.key] = far.controls.values[d.key] ?? Number(d.key.split(":")[1]);
      next.controls.fx = JSON.parse(JSON.stringify(far.controls.fx));
      for (const [control, key] of Object.entries(p.controls.bindings)) next.controls.bindings[control] = matched.find(([d]) => d.key === key)?.[1].key ?? key;
      arrive(far, next, result, other, true);
    }
  }
  /** Back to where the glide began. */
  function letGo() {
    auto = undefined;
    glideAt = home;
    if (!trip) return;
    travel();
    levels(trip.result.tracks, () => 0);
    // The sliders read this very object, so it is filled and not replaced.
    Object.assign(p.controls.values, trip.start.controls.values);
    p.controls.fx = JSON.parse(JSON.stringify(trip.start.controls.fx));
    trip = undefined;
    lend(false);
    repl.scheduler.pattern = pattern;
    mix(p, tracks);
  }
  function ride(cycles?: number) {
    if (!cycles) return void (auto = undefined);
    auto = { from: glideAt, to: 1 - home, start: clock.cycle, cycles };
    glideTo(glideAt === home ? home + (home ? -0.003 : 0.003) : glideAt);
  }
  function carryOn() {
    if (!auto || clock.status !== "Playing" || !trip) return;
    const { from, to, start, cycles } = auto,
      k = Math.min(1, Math.max(0, (clock.cycle - start) / cycles));
    glideAt = from + (to - from) * k;
    travel();
    if (k === 1) {
      auto = undefined;
      gripping = false;
      settle();
    }
  }

  async function launch(scene: Scene) {
    if (busy || pending) return;
    if (dirty) {
      if (!(await askSure("Launch " + scene.name + "?", "You have edits that are not playing yet. They are lost if the scene takes over.", "Launch"))) return;
      if (busy || pending) return;
    }
    letGo();
    const copy = JSON.parse(JSON.stringify(scene)) as Scene;
    let next = $state<Project>({ ...p, ...copy, name: p.name });
    const playing = clock.status !== "Stopped",
      cps = repl.scheduler.cps;
    const other = bank === 0 ? 1024 : 0;
    busy = true;
    error = "";
    try {
      const result = await evaluate(next, other);
      const commit = () => {
        arrive(copy, next, result, other);
        if (!playing) {
          p.bpm = next.bpm;
          p.master = next.master;
        }
      };
      if (playing) {
        repl.setCps(cps);
        const at = Math.floor(repl.scheduler.lastEnd) + 1;
        const solo = result.tracks.some((t) => next.mix[t.id].solo);
        for (const t of result.tracks) {
          const m = next.mix[t.id];
          fader(t.orbit).gain.value =
            m.mute || (solo && !m.solo) ? 0 : m.volume / 100;
        }
        repl.scheduler.pattern = stage(pattern, result.pattern, at);
        pending = { at, commit };
        queued = scene.name + " · cycle " + (at + 1);
      } else commit();
    } catch (e) {
      repl.scheduler.pattern = pattern;
      repl.setCps(cps);
      message(e);
    } finally {
      busy = false;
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
    if (pending) return;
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
    if(p.patch?.nodes.some(n=>n.type==="screen"))patchOpen=true;
  });
  let ready = $state(false),
    busy = $state(false),
    error = $state(""),
    saved = $state("Loading");
  let tracks = $state.raw<Track[]>([]),
    pattern: any,
    notes: EventNote[] = [],
    start = $state(0),
    cache = "";
  let dirty = $derived(active !== p.code);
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
  const modes = ["Piano roll", "Steps", "Waveform"];
  const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
  const message = (e: unknown) =>
    (error = e instanceof Error ? e.message : String(e));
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
    if (ready && !busy && cinematic(analyzer) && now>=editingUntil && now-lastArt>(view==="Patch" && !fullscreen && !expanded && !reel && !pressing() ? 30 : 12) &&
      (clock.status==="Playing" || (clock.status==="Stopped" && restless()))) {
      lastArt=now;
      waterfall(fft,analyzer,accent());
      shoot();
    }
    if (
      !ready ||
      busy ||
      now - lastPaint < (clock.status === "Playing" ? 30 : 125)
    )
      return;
    const passed=now-lastPaint;
    lastPaint = now;
    tick();
    carryOn();
    wander(passed);
    if (capture) duration = capture.seconds;
    if (reel) filmTime = reel.seconds;
    if (pending && clock.cycle >= pending.at) pending.commit();
    start = move.at + Math.floor((clock.cycle-move.at) / p.zoom) * p.zoom;
    const key = [start, p.zoom, repl.scheduler.cps].join("/");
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
      notes,start,length:p.zoom,cps:repl.scheduler.cps,playing:clock.status==="Playing",code:active,cycle:cycleNow
    });
    const pos = clock.status === "Stopped" ? -1 : clock.cycle;
    if(now<editingUntil && now-visualPaint<95)return;
    if(!fullscreen && !expanded && view!=="Patch")lanes.querySelectorAll("canvas").forEach((el, i) => {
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
    if(!fullscreen && !expanded && view!=="Patch")strike(pos);
    if(fullscreen ? overlay : view==="Code")highlight(
      ed,
      dirty ? [] : notes.filter((n) => n.start <= pos && pos < n.end),
      tracks,
    );
    const ink=accent();
    visualPaint=now;
    if(!fullscreen||analyzer==="Waveform")peak = wave(analyzer==="Waveform"?scope:null,ink);
    if(lastArt!==now && !(cinematic(analyzer) && now-lastArt<30))waterfall(fft,unavailable?"Ink":analyzer,ink);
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
  // A patch rewrites the code many times a second while a knob is turned.
  // The transport keeps running and the buttons stay awake.
  let silent = false, working: Promise<boolean> | undefined;
  async function fromPatch(patch: Patch) {
    if (busy || pending || working || !ready) return false;
    const known = new Map(dials.map((d) => [d.key, d.label]));
    const before = new Map(dials.map((d) => [d.label, { key: d.key, value: p.controls.values[d.key] }]));
    p.patch = patch;
    if (p.code === patch.code && active === p.code) return true;
    silent = true;
    p.code = patch.code;
    ed.dispatch({ changes: { from: 0, to: ed.state.doc.length, insert: p.code } });
    silent = false;
    working = apply(true);
    const fine = await working;
    working = undefined;
    if (!fine) return true;
    // Knobs are found by name, so MIDI follows them through every rewrite.
    for (const [control, key] of Object.entries(p.controls.bindings)) {
      const now = dials.find((d) => d.label === known.get(key));
      if (now) p.controls.bindings[control] = now.key;
    }
    // A knob turned while the code was being read keeps where it was turned to.
    const now = dials.map((d) => {
      const was = before.get(d.label),
        value = was && p.controls.values[was.key];
      return [d.key, was && value !== undefined && value !== was.value ? value : Number(d.key.split(":")[1])] as const;
    });
    for (const key of Object.keys(p.controls.values))
      if (!dials.some((d) => d.key === key)) delete p.controls.values[key];
    for (const [key, value] of now) p.controls.values[key] = value;
    return true;
  }
  async function apply(quiet = false) {
    if (busy || pending) return false;
    if (!quiet && working) await working;
    letGo();
    busy = !quiet;
    error = "";
    const code = p.code;
    try {
      const result = await evaluate(p, bank);
      dials = result.dials;
      activeScene = "";
      const updated=partsOf(code,p.patch);
      if(p.patch?.code===code){
        // Reshaping a patch never moves the music. Only a loop can lose its section.
        const {loop}=move;
        if(loop && !updated.some(part=>part.start===loop.start&&part.length===loop.length)){
          const at=Math.floor(clock.cycle);
          move={at,from:position(at,move),loop:null};
        }
      }else if(!updated.length || updated.length!==parts.length || updated.some((part,i)=>part.length!==parts[i].length))move=beginning;
      sourcePattern=result.pattern;
      pattern=transportPattern(sourcePattern,move);
      repl.scheduler.pattern=pattern;
      tracks = result.tracks;
      active = code;
      connect(tracks);
      mix(p, tracks);
      cache = "";
      return true;
    } catch (e) {
      message(e);
      return false;
    } finally {
      busy = false;
    }
  }
  function halt() {
    if (!repl) return;
    if (capture) recording();
    reel?.stop().catch(() => {});
    letGo();
    if (pending) {
      pending = undefined;
      queued = "";
      repl.scheduler.pattern = pattern;
    }
    cancelPreview();
    stop();
    move=beginning;
    if(sourcePattern)repl.scheduler.pattern=pattern=sourcePattern;
    cache="";
    connect([]);
    reset();
    connect(tracks);
    mix(p, tracks);
  }
  async function toggle() {
    if (!ready || busy) return;
    if (working) await working;
    try {
      if (clock.status === "Playing") {
        await pause();
        return;
      }
      const resume = ctx.resume();
      if ((dirty || !pattern) && !(await apply())) {
        await resume;
        return;
      }
      await resume;
      await play();
    } catch (e) {
      message(e);
    }
  }
  function tempo(n: number) {
    p.bpm = Math.max(20, Math.min(400, n || 112));
    repl.setCps(p.bpm / 240);
  }
  async function open(next: Project) {
    gallery = false;
    if (ready) halt();
    left = undefined;
    farName = "";
    home = glideAt = 0;
    bank = 0;
    dials = [];
    activeScene = "";
    midi.learn = "";
    menu = "";
    db.id = next.id;
    sourcePattern=null;
    pattern = null;
    active = "";
    tracks = [];
    notes = [];
    error = "";
    ed?.destroy();
    ed = editor(host, p.code, (code) =>{
      if(silent)return;
      editingUntil=performance.now()+220;
      p.code=code;
    });
    if (p.code.trim()) await apply();
    else {
      connect([]);
      mix(p, []);
    }
    ready = true;
  }
  // The editor measures its letters, so it has to look again once they arrive.
  onMount(() => void document.fonts?.ready.then(() => ed?.requestMeasure()));
  onMount(() => {
    try{restorePalettes();setPalette(named(localStorage.getItem("phase-palette")||"Theme"));setPulse(localStorage.getItem("phase-pulse")!=="false");beatBoost=localStorage.getItem("phase-fluid-beat")!=="false";const saved=localStorage.getItem("phase-visual");if(saved&&visualModes.includes(saved))analyzer=saved}catch{}
    document.addEventListener("fullscreenchange",syncScreen);
    window.addEventListener("keydown", keys, true);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    ctx.addEventListener("statechange", wake);
    let disposed = false;
    (async () => {
      await init(message);
      await registerLibrary();
      await restoreOwn().catch(message);
      connect([]);
      try {
        db = await restore();
      } catch {
        saved = "Storage unavailable";
        db = { list: [project("Untitled")], id: "" };
      }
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
      cancelAnimationFrame(frame);
      disconnect();
      if (take) URL.revokeObjectURL(take);
      ed?.destroy();
      if (repl) stop();
    };
  });
  $effect(() => {
    if (!ready) return;
    const data = $state.snapshot(db);
    saved = "Saving…";
    let current = true;
    const persist = () =>
      save(data)
        .then(() => {
          if (current) saved = "Saved locally";
        })
        .catch(() => {
          if (current) saved = "Save failed";
        });
    const timer = setTimeout(persist, 150);
    window.addEventListener("pagehide", persist);
    return () => {
      current = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", persist);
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
  function add(next: Project) {
    db.list.push(next);
    open(next);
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
  async function remove() {
    menu = "";
    const id = p.id;
    if (!(await askSure("Delete " + p.name + "?", "The project is removed from this browser and cannot be brought back. Export it first if you may want it again.", "Delete")) || p.id !== id) return;
    const next = db.list.find((x) => x.id !== id) ?? project("Untitled");
    if (db.list.length === 1) db.list.push(next);
    open(next);
    db.list = db.list.filter((x) => x.id !== id);
  }
  const portable = () =>
    /\bset(cps|cpm)\s*\(/i.test(p.code)
      ? p.code
      : "setcpm(" + p.bpm + " / 4)\n\n" + p.code;
  const strudelLink = () => "https://strudel.cc/#" + code2hash(portable());
  function download(json: boolean, extension = ".js") {
    const code = portable();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([json ? JSON.stringify(p, null, 2) : code], {
        type: json ? "application/json" : "text/javascript",
      }),
    );
    a.download = p.name + (json ? ".json" : extension);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    menu = "";
  }
  async function load() {
    const f = file.files?.[0];
    file.value = "";
    if (
      !f ||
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
      add(
        f.name.endsWith(".json")
          ? visiting(imported(JSON.parse(text)))
          : project(f.name, text),
      );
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
    // A question that is open takes its own keys.
    if (question()) return;
    if (e.key === "Escape") {
      if (coloursMenu) {coloursMenu=false;coloursButton.focus()}
      else if (driftMenu) {driftMenu=false;driftButton.focus()}
      else if (menu) menu = "";
      else if(intro)enter();
      else if(fullscreen)exitStage();
      else expanded = false;
      return;
    }
    if (!ready || e.target instanceof HTMLInputElement || e.repeat) return;
    if (e.target instanceof HTMLTextAreaElement && !(e.ctrlKey || e.metaKey)) return;
    // Shader Lab has an editor of its own.
    if ((e.target as HTMLElement).closest?.(".lab .cm-editor") && !(e.code === "Space" && (e.ctrlKey || e.metaKey))) return;
    if (view === "Patch" && e.key === "Enter") return;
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
  function popup(name: string) {
    menu = menu === name ? "" : name;
  }
  function resize(e: PointerEvent) {
    if (drag)
      split = Math.max(28, Math.min(60, (100 * e.clientX) / window.innerWidth));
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
  onpointermove={resize}
  onpointerup={() => (drag = false)}
  onpointercancel={() => (drag = false)}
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
      disabled={!ready || busy}
      onclick={() => popup("projects")}
    >
      <Folder /><strong class="truncate">{p.name}</strong><ChevronDown />
    </button>
    {#if menu === "projects"}
      <div class="menu">
        <small>Projects</small>
        {#each db.list as item}<button onclick={() => open(item)}>
            {#if item.patch}<Workflow />{:else}<FileMusic />{/if}{item.name}{#if item === p}<Check />{/if}
          </button>{/each}
        <hr />
        <button onclick={create}><Plus />New project</button>
        <button onclick={() => ((menu = ""), (gallery = true), show("Patch"))}><LayoutGrid />Patch examples</button>
        <button
          onclick={renameProject}
        >
          <Pencil />Rename
        </button>
        <button onclick={() => add(imported({ ...p, name: p.name + " copy" }))}>
          <Copy />Duplicate
        </button>
        <button onclick={remove}><Trash2 />Delete</button>
      </div>{/if}
  </div>
  <nav class="workspaces" aria-label="Workspace">
    <button aria-pressed={view !== "Patch" && view !== "Perform"} disabled={!!queued} onclick={() => show("Code")}>Code</button>
    <button aria-pressed={view === "Patch"} disabled={!ready} onclick={() => show("Patch")}>Patch</button>
    <button aria-pressed={view === "Perform"} disabled={!ready} onclick={() => show("Perform")}>Live</button>
  </nav>
  <div class="grow"></div>
  <button class="liblink" disabled={!ready} onclick={() => popup("Reference")}>
    <BookOpen />Reference
  </button>
  <button class="liblink" disabled={!ready} onclick={() => popup("Sounds")}>
    <AudioLines />Sounds
  </button>
  <span class="save flex items-center gap-2"><Check />{saved}</span>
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
    accept=".json,.js,.txt,.strudel"
    bind:this={file}
    onchange={load}
  />
  <button disabled={!ready || busy} onclick={() => file.click()}>
    <Upload />Import
  </button>
  <div class="relative">
    <button class="bordered" onclick={() => popup("export")}>
      <Download />Export<ChevronDown />
    </button>
    {#if menu === "export"}<div class="menu right-0 exports">
        <button class="told" onclick={() => download(true)}>Project (.json)<small>Everything, to open in Phase again</small></button>
        <button class="told" onclick={() => download(false)}>Strudel code (.js)<small>The music as text</small></button>
        <button class="told" onclick={() => download(false, ".strudel")}>Strudel file (.strudel)<small>The same text, for programs that know the name</small></button>
        <a class="menulink told" href={strudelLink()} target="_blank" rel="noreferrer" onclick={() => (menu = "")}>Open in strudel.cc<small>The music in a new tab. The code goes along in the address</small></a>
      </div>{/if}
  </div>
</header>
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
    hidden={view === "Patch"}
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
      onchange={(e) => tempo(+e.currentTarget.value)}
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
  <button
    class={["rec", { recording: !!capture }]}
    title={capture ? "Finish WAV" : "Record WAV"}
    disabled={writing || !ready || (!capture && clock.status === "Paused")}
    onclick={recording}
  >
    <Circle fill="currentColor" />{capture
      ? pad(duration / 60) + ":" + pad(duration % 60)
      : "REC"}
  </button>
  {#if take}<a
      class="wav"
      href={take}
      download={takeName}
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
  class={["flex grow min-h-0", { drag, performing: view === "Perform", patching: view === "Patch" }]}
  style:--split={(view === "Perform" ? 43 : split) + "%"}
>
  {#if patchOpen && ready}
    <PatchView
      visible={view === "Patch"}
      covered={fullscreen || expanded}
      {p}
      {dials}
      {move}
      {queued}
      {error}
      locked={busy || !!queued}
      send={fromPatch}
      jump={(part, loop) => navigate(part, loop)}
      open={add}
      leave={() => show("Code")}
      {pictures}
      {picture}
      artAccent={accent}
      bind:gallery
      exported={() => ({ code: portable(), save: () => download(false, ".strudel"), link: strudelLink })}
    />
  {/if}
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
          glideTo={away ? (at) => (glideTo(at), settle()) : undefined}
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
    onkeydown={(e) =>
      (split = Math.min(
        60,
        Math.max(28, split + (e.key === "ArrowLeft" ? -1 : 1)),
      ))}
  >
    <GripVertical />
  </button>
  <div class="right flex flex-col grow min-w-0">
    <section class="panel grow min-h-0">
      <div class="bar">
        <strong>Timeline</strong><span class="badge">
          {tracks.length} tracks
        </span>
        <div class="grow"></div>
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
      </div>
      {#if parts.length}
        <Arrange {parts} cycle={localCycle(clock.cycle)} loop={move.loop}
          locked={busy || !!queued} jump={(part)=>navigate(part)} toggle={(part)=>navigate(part,true)} />
      {/if}
      <div
        class="lanes"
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
                />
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
        {#if canFilm()}
          <button class={["film",{chosen:!!reel}]} title={reel?"Finish the film":"Film the picture with its sound, up to 5 minutes"} aria-pressed={!!reel} disabled={developing||!ready||(!reel&&clock.status==="Paused")} onclick={filming}><Video/>{#if reel}{pad(filmTime/60)+":"+pad(filmTime%60)}{:else}<span class="drift-name">Film</span>{/if}</button>
          {#if filmed&&!reel}<a class="wav" href={filmed} download={filmName} title="Download the last film">{filmName.split(".").at(-1)!.toUpperCase()} ↓</a>{/if}
        {/if}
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
{#if question()}{#key question()}<Ask q={question()!} />{/key}{/if}
{#if intro}<Intro {ready} playing={clock.status === "Playing"} {begin} {enter} />{/if}
{#snippet glide()}
  {#if away}
    <Glide
      travel={{ home, at: glideAt, here: activeScene, away, scenes: farScenes, auto: !!auto }}
      locked={!ready || !!queued || dirty}
      note={glideNote}
      choose={(name) => (farName = name)}
      move={glideTo}
      grab={() => {
        auto = undefined;
        gripping = true;
      }}
      settle={() => {
        gripping = false;
        settle();
      }}
      {ride}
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
    <h4>In Patch</h4>
    <p>Add a module {@render keycaps("A")}</p>
    <p>Show everything, or what is chosen {@render keycaps("F")}</p>
    <p>Hide the pictures {@render keycaps("H")}</p>
    <p>Remove {@render keycaps("Delete")}</p>
    <p>Mutate / bypass {@render keycaps("M / B")}</p>
    <p>Duplicate {@render keycaps("Ctrl D")}</p>
    <p>Make an instrument {@render keycaps("G")}</p>
    <hr />
    <button class="bordered" disabled={!ready} onclick={welcome}><Play />Play the first minute again</button>
    <p>
      One cycle spans four beats. Name tracks with labels like Bass: or use $:
      for anonymous tracks. REC captures up to 10 minutes. Finish recording and
      download WAV before leaving. <b>Film</b>, above the picture, saves the picture
      with its sound for up to 5 minutes.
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
