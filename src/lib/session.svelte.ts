// The music itself: what plays, how it changes, and how one scene becomes
// another. The studio and Player both stand on this, so that a project behaves
// the same in the two. Nothing here knows of editors or of storage.
import { ctx, repl, reset, fader, ways } from "./engine";
import { evaluate } from "./evaluate";
import { clock, cycleNow, pause, play, stop, cycleDue } from "./playback.svelte";
import { connect, follow, lend, levels, mix, ride as follows } from "./audio";
import { FIRST, fade, fetched, retire, takenUp } from "./aside";
import { fitted, snapshot, type Project, type Scene } from "./projects";
import type { Track } from "./tracks";
import { find, place, type Patch } from "./patch/graph";
import { moduleOf } from "./patch/modules";
import { compile } from "./patch/compile";
import { alike, between, effectsBetween, loudness, pairs, share, type Ends } from "./glide";
import { arrangement, beginning, position, transportPattern, type Part, type Position } from "./arrangement";
import { stage, standing, type Dial } from "./performance";
import { blend, type Space } from "./space/room";
import { askSure } from "./question.svelte";
import { arranged, lengthOf, topOf, whole } from "./song/model";
import { stack } from "@strudel/web";

export type Hooks = {
  /** The code was written by something else than the editor. */
  wrote?: (code: string) => void;
  /** A scene has come in, at a cycle or when a glide was over. */
  arrived?: (name: string, glide: boolean, at?: number) => void;
  /** Everything stops now. */
  halting?: () => void;
};
/** Other music than the project's: its code, what its tracks are called in the project, and which of those sound different. */
export type Wanted = { code: string; kin: Record<string, string>; hit: string[]; step: "beat" | "bar"; /** How loud the tracks are that the project does not have, 0 to 1. */ level?: number };
export type Heard = { heard?: true; /** Something newer has been asked for. */ late?: true; why?: string };
export function session(project: () => Project, hooks: Hooks = {}) {
  const p = $derived(project());
  let dials = $state.raw<Dial[]>([]),
    activeScene = $state(""),
    queued = $state(""),
    ready = $state(false),
    busy = $state(false),
    error = $state(""),
    tracks = $state.raw<Track[]>([]),
    /** Goes up whenever the notes that are drawn have to be asked for again. */
    fresh = 0;
  let bank = 0,
    pattern: any;
  let pending: { at: number; commit: () => void } | undefined;
  const message = (e: unknown) => (error = e instanceof Error ? e.message : String(e));
  let active = $state("");
  const dirty = $derived(active !== p.code);
  let sourcePattern:any;
  /** What the clock asks for notes. Reading code puts another one there for a moment. */
  let air:any;
  const onAir=(next:any)=>(air=repl.scheduler.pattern=next);
  let move=$state.raw<Position>(beginning);
  /** Somebody has said when things play. */
  const timed=(patch?:Patch)=>!!patch && ((!!patch.song && !patch.song.off) || arranged(patch.arrange));
  /** The arrangement that is heard now, if the patch wrote the code. */
  const top=()=>p.patch && p.patch.code===active && timed(p.patch) ? topOf(p.patch) : undefined;
  const read=(base:any,at:Position)=>transportPattern(base,at,!!top());
  // A patch knows its own sections. Written code is read for arrange().
  function partsOf(code:string, patch?:Patch):Part[]{
    if(!patch || patch.code!==code)return arrangement(code);
    const top=topOf(patch);
    if(timed(patch) && top!.parts.length)return top!.parts.map(({name,start,length})=>({name,start,length}));
    if(patch.sections.length<2)return [];
    let start=0;
    return patch.sections.map(({name,length})=>{const part={name,length,start} as Part;start+=length;return part});
  }
  let parts=$derived.by(()=>partsOf(active,p.patch));
  let total=$derived(parts.reduce((sum,part)=>sum+part.length,0));
  const localCycle=(cycle:number)=>{
    const long=whole(top());
    if(top())return position(cycle,move)%(long===Infinity?1e9:long);
    return total?position(cycle,move)%total:cycle;
  };
  /** To any place in the song, and round a stretch of it if that is wanted. Nothing that sounds is started again:
   *  what is ahead is exchanged at the next cycle, which is further than what has been scheduled. */
  function travelTo(from:number, loop:Part|null, says:string){
    if(pending||joining||busy||!sourcePattern)return false;
    if(!(from>=0) || (loop && !(loop.length>0)))return false;
    letGo();
    if(clock.status==="Stopped"){
      seek(from,loop);
      return true;
    }
    const at=Math.floor(repl.scheduler.lastEnd)+1;
    // Inside a loop position counts from where it was entered.
    const next:Position=loop?{at:at-(from-loop.start),from:loop.start,loop}:{at,from,loop:null};
    const target=read(sourcePattern,next),
      tried=aside&&read(aside.source,next);
    const commit=()=>{
      move=next;pattern=target;
      if(aside)aside.pattern=tried;
      onAir(played());
      fresh++;queued="";pending=undefined;
    };
    onAir(stage(played(),tried??target,at));
    pending={at,commit};
    queued=says+" · next cycle";
    return true;
  }
  /** Go on from here without the loop. */
  function letLoop(){
    if(!move.loop)return;
    if(clock.status==="Stopped"){seek(move.from);return;}
    const at=Math.floor(repl.scheduler.lastEnd)+1;
    travelTo(position(at-1,move)+1,null,"Release loop");
  }

  function navigate(part:Part, toggleLoop=false){
    if(pending||joining||busy||!sourcePattern)return;
    letGo();
    const running=clock.status!=="Stopped";
    const at=running?Math.floor(repl.scheduler.lastEnd)+1:0;
    const release=toggleLoop&&move.loop;
    const next:Position={at,from:release&&running?position(at-1,move)+1:part.start,
      loop:release?null:(toggleLoop||move.loop?part:null)};
    const target=read(sourcePattern,next),
      tried=aside&&read(aside.source,next);
    const commit=()=>{
      move=next;
      pattern=target;
      if(aside)aside.pattern=tried;
      onAir(played());
      fresh++;
      queued="";
      pending=undefined;
    };
    if(!running){commit();return;}
    onAir(stage(played(),tried??target,at));
    pending={at,commit};
    queued=(release?"Release loop":(next.loop?"Loop ":"Jump ")+part.name)+" · next cycle";
  }

  /** Begin somewhere in the song with the next Play. */
  let ahead = 0;
  const onward = () => ({ at: 0, from: ahead, loop: null });
  /** `past` is how many cycles the clock had gone when this was first played, for the scenes that come later. */
  function seek(from: number, loop: Part | null = null, past = 0) {
    if (clock.status !== "Stopped" || !sourcePattern) return;
    ahead = past;
    move = { at: loop ? loop.start - from : 0, from: loop ? loop.start : from, loop };
    pattern = read(sourcePattern, move);
    if (aside) aside.pattern = read(aside.source, move);
    onAir(played());
    fresh++;
  }
  /** One bar before a place in the song. Before the very first one there is silence. */
  function lead(from: number) {
    if (clock.status !== "Stopped" || !sourcePattern || pending || joining || busy) return false;
    letGo();
    ahead = 0;
    move = { at: 1, from, loop: null };
    const hush = (q: any) => (from >= 1 ? q : q.filterHaps((h: any) => +(h.whole ?? h.part).begin >= 1 - 1e-9));
    pattern = hush(read(sourcePattern, move));
    if (aside) aside.pattern = hush(read(aside.source, move));
    onAir(played());
    fresh++;
    return true;
  }
  /** The project becomes the scene that was launched, or glided to. */
  function arrive(copy: Scene, next: Project, result: Awaited<ReturnType<typeof evaluate>>, other: number, ringing = false, at?: number) {
    for (const [control, key] of Object.entries(p.controls.bindings)) if (key === "glide") next.controls.bindings[control] = key;
    quit();
    bank = other;
    p.code = copy.code;
    p.mix = next.mix;
    p.controls = next.controls;
    p.patch = copy.patch;
    // The room is that of the scene. Whoever listens stays where they are.
    if (copy.space) p.space = { ...copy.space, listener: { ...copy.space.listener, ...(p.space ? { at: p.space.listener.at, turn: p.space.listener.turn, still: p.space.listener.still } : {}) } };
    move=ahead?onward():beginning;
    sourcePattern=result.pattern;
    pattern = transportPattern(sourcePattern, move);
    routes = result.tracks;
    tracks = shown(routes);
    dials = result.dials;
    onAir(pattern);
    hooks.wrote?.(p.code);
    active = p.code;
    fresh++;
    activeScene = copy.name;
    queued = "";
    pending = undefined;
    connect(tracks, ringing);
    mix(p, tracks);
    hooks.arrived?.(copy.name, ringing, at);
  }

  // --- glide ---------------------------------------------------------------
  // Two ends, like a crossfader. The project is always the scene at one of
  // them, its home. The other end can be exchanged for any scene.
  let home = $state(0),
    glideAt = $state(0),
    farName = $state(""),
    left = $state.raw<Scene>(),
    auto = $state.raw<{ from: number; to: number; start: number; cycles: number }>();
  type Trip = Ends & { far: Scene; next: Project; result: Awaited<ReturnType<typeof evaluate>>; other: number; tracks: Track[]; start: Scene; pairs: ReturnType<typeof pairs>; sights: Sight[]; /** What a hand has turned on the way. The glide leaves it alone. */ held: Set<string> };
  /** A value of a picture, and where it is in the two scenes. */
  type Sight = { id: string; from: number; to: number };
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
    quit();
    const far = JSON.parse(JSON.stringify(fitted(scene, p.patch?.played, p.name))) as Scene,
      start = snapshot(p, activeScene || "Before");
    let next = $state<Project>({ ...p, ...far, name: p.name });
    const id = p.id,
      other = bank === 0 ? 1024 : 0,
      cps = repl.scheduler.cps;
    busy = true;
    error = "";
    try {
      const result = await evaluate(next, other);
      onAir(pattern);
      repl.setCps(cps);
      if (p.id !== id) return;
      const same = alike(far.code, start.code);
      const ends: Ends = { a: start, b: JSON.parse(JSON.stringify({ mix: next.mix, controls: next.controls })), from: dials, to: result.dials, same };
      trip = { ...ends, far, start, next, result, other, tracks, pairs: pairs(ends), sights: sights(start, far), held: new Set() };
      ways.look?.(result.tracks);
      levels(result.tracks, () => 0);
      lend(true);
      // Different music plays side by side, on tracks of its own. Nothing is
      // asked of the side that cannot be heard.
      if (!same) {
        const mine = trip;
        onAir(stack(
          pattern.filterHaps(() => trip !== mine || distance() < 0.998),
          transportPattern(result.pattern, onward()).filterHaps(() => trip === mine && distance() > 0.002),
        ));
      }
      travel();
    } catch (e) {
      onAir(pattern);
      repl.setCps(cps);
      glideAt = home;
      auto = undefined;
      message(e);
    } finally {
      busy = false;
    }
    if (trip && !gripping && !auto) settle();
  }
  /** Pictures are not in the code, so their values travel by themselves. */
  function sights(a: Scene, b: Scene): Sight[] {
    return (a.patch?.nodes ?? []).flatMap((n) => {
      const o = b.patch && find(b.patch, n.id);
      if (!o || o.type !== n.type || (moduleOf(n).out !== "image" && n.type !== "screen")) return [];
      return moduleOf(n).params.flatMap((k) => {
        if (k.options || typeof n.values[k.key] !== "number" || typeof o.values[k.key] !== "number") return [];
        const id = `node/${n.id}/${k.key}`,
          from = a.controls.values[id] ?? place(k, n.values[k.key]),
          to = b.controls.values[id] ?? place(k, o.values[k.key]);
        return Math.abs(from - to) > 1e-4 ? [{ id, from, to }] : [];
      });
    });
  }
  const distance = () => Math.abs(glideAt - home);
  function travel() {
    if (!trip) return;
    const t = distance(),
      { a, b, same, next, result } = trip;
    for (const { id, from, to } of trip.sights) if (!trip.held.has(id)) p.controls.values[id] = from + (to - from) * t;
    for (const [d, e] of trip.pairs) {
      if (trip.held.has(d.key)) continue;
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
      const { far, next, result, other, start, pairs: matched, held } = trip;
      glideAt = 1 - home;
      travel();
      trip = undefined;
      lend(false);
      left = start;
      farName = start.name;
      home = 1 - home;
      // Exactly the scene, not a value that is very nearly there.
      for (const d of result.dials) if (!held.has(matched.find(([, e]) => e.key === d.key)?.[0].key ?? "")) next.controls.values[d.key] = far.controls.values[d.key] ?? Number(d.key.split(":")[1]);
      for (const id of held) if (id.startsWith("node/") && far.patch && find(far.patch, id.split("/")[1])) next.controls.values[id] = p.controls.values[id];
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
    const mine = [...trip.held].map((k) => [k, p.controls.values[k]] as const);
    for (const { id } of trip.sights) delete p.controls.values[id];
    Object.assign(p.controls.values, trip.start.controls.values);
    for (const [k, v] of mine) p.controls.values[k] = v;
    p.controls.fx = JSON.parse(JSON.stringify(trip.start.controls.fx));
    trip = undefined;
    lend(false);
    onAir(pattern);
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
    quit();
    const copy = JSON.parse(JSON.stringify(fitted(scene, p.patch?.played, p.name))) as Scene;
    let next = $state<Project>({ ...p, ...copy, name: p.name });
    const playing = clock.status !== "Stopped",
      cps = repl.scheduler.cps;
    const other = bank === 0 ? 1024 : 0;
    busy = true;
    error = "";
    try {
      const result = await evaluate(next, other);
      const commit = (at?: number) => {
        arrive(copy, next, result, other, false, at);
        if (!playing) {
          p.bpm = next.bpm;
          p.master = next.master;
        }
      };
      if (playing) {
        repl.setCps(cps);
        const at = Math.floor(repl.scheduler.lastEnd) + 1;
        ways.look?.(result.tracks);
        const solo = result.tracks.some((t) => next.mix[t.id].solo);
        for (const t of result.tracks) {
          const m = next.mix[t.id];
          fader(t.orbit).gain.value =
            m.mute || (solo && !m.solo) ? 0 : m.volume / 100;
        }
        onAir(stage(pattern, transportPattern(result.pattern, onward()), at));
        pending = { at, commit: () => commit(at) };
        queued = scene.name + " · cycle " + (at + 1);
      } else commit();
    } catch (e) {
      onAir(pattern);
      repl.setCps(cps);
      message(e);
    } finally {
      busy = false;
    }
  }
  // A patch rewrites the code many times a second while a knob is turned.
  // The transport keeps running and the buttons stay awake.
  let working: Promise<boolean> | undefined;
  /** `kin` says what a track was called before, for the ones that have another name now. */
  async function fromPatch(patch: Patch, kin: Record<string, string> = {}, at?: number) {
    if (busy || pending || joining || working || !ready) return false;
    const known = new Map(dials.map((d) => [d.key, d.label]));
    const before = new Map(dials.map((d) => [d.label, { key: d.key, value: p.controls.values[d.key] }]));
    p.patch = patch;
    if (p.code === patch.code && active === p.code) return true;
    // What was heard goes on until then, also when more is written in the meantime.
    if (at !== undefined && clock.status === "Playing") until = { at, old: until && until.at > clock.cycle ? until.old : played() };
    p.code = patch.code;
    hooks.wrote?.(p.code);
    // The mixer and the effects of a track stay with it when it is called something else.
    const mine = Object.entries(kin).map(([now, was]) => [now, p.mix[was] && { ...p.mix[was] }, p.controls.fx[was] && { ...p.controls.fx[was] }] as const);
    for (const [now, m, f] of mine) {
      if (m) p.mix[now] = m;
      if (f) p.controls.fx[now] = f;
      else delete p.controls.fx[now];
    }
    const drawn = p.controls.curves;
    if (drawn && Object.keys(kin).length) p.controls.curves = Object.fromEntries([...Object.entries(drawn).filter(([id]) => !(id in kin) && !Object.values(kin).includes(id)), ...Object.entries(kin).flatMap(([now, was]) => (drawn[was] ? [[now, drawn[was]]] : []))]);
    // So do the knobs of a controller that turn them.
    for (const [control, key] of Object.entries(p.controls.bindings))
      for (const [now, was] of Object.entries(kin)) if (key === was || key.startsWith(was + "/")) p.controls.bindings[control] = now + key.slice(was.length);
    if (aside?.code === patch.code) adopt(aside);
    else {
      renamed = kin;
      working = apply(true);
      const fine = await working;
      working = undefined;
      renamed = {};
      if (!fine) return true;
    }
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
      if (!key.startsWith("node/") && !dials.some((d) => d.key === key)) delete p.controls.values[key];
    for (const [key, value] of now) p.controls.values[key] = value;
    return true;
  }
  /** Until the clock is there, this is heard in the place of what has been written since. */
  let until: { at: number; old: any } | undefined;
  async function apply(quiet = false) {
    if (busy || pending) return false;
    if (!quiet && working) await working;
    letGo();
    if (!quiet) quit();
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
        if(loop && !timed(p.patch) && !updated.some(part=>part.start===loop.start&&part.length===loop.length)){
          const at=Math.floor(clock.cycle);
          move={at,from:position(at,move),loop:null};
        }
      }else if(!updated.length || updated.length!==parts.length || updated.some((part,i)=>part.length!==parts[i].length))move=beginning;
      sourcePattern=result.pattern;
      active = code;
      pattern=read(sourcePattern,move);
      if (until && (!quiet || clock.status !== "Playing" || clock.cycle >= until.at)) until = undefined;
      onAir(until ? stage(until.old, played(), until.at) : played());
      routes = result.tracks;
      // A track that was tried and kept has a place of its own, and stays there.
      for (const t of routes) {
        const was = tracks.find((o) => o.id === (renamed[t.id] ?? t.id));
        if (was && (aside || was.orbit >= FIRST)) t.orbit = was.orbit;
        // Its number in the list may be the place of another one while something is tried.
        else if (aside) t.orbit = seat++;
      }
      tracks = shown(routes);
      connect(tracks);
      mix(p, tracks);
      fresh++;
      return true;
    } catch (e) {
      message(e);
      return false;
    } finally {
      busy = false;
    }
  }

  // --- something else in the place of a part of it ---------------------------
  // The project stays as it is and goes on being the truth. What is heard is
  // other music, on tracks of its own, that comes in and goes away in time.
  type Aside = {
    code: string;
    /** What a track of it is called in the project. */
    kin: Record<string, string>;
    /** The tracks of the project that sound different. */
    hit: string[];
    routes: Track[];
    /** Tracks that the project does not have. */
    guests: Track[];
    level: number;
    dials: Dial[];
    source: any;
    pattern: any;
    keep: () => void;
  };
  let aside = $state.raw<Aside>(),
    routes: Track[] = [],
    renamed: Record<string, string> = {},
    joining: { at: number; commit: () => void; drop: () => void; extra: Track[] } | undefined,
    joinsAt = $state<number>(),
    ticket = 0,
    put = $state(0),
    seat = FIRST;
  const played = () => aside?.pattern ?? pattern,
    shown = (list: Track[]) => list.map((t) => ({ ...t }));
  /** Read code that is not the project's, with the knobs and the mixer that are. */
  async function other(want: Wanted): Promise<Aside> {
    let kept = false;
    const same = new Map<string, string>(),
      was = (id: string) => want.kin[id] ?? id;
    const values = new Proxy({} as Record<string, number>, { get: (own, k: string) => (kept ? p.controls.values[k] : same.has(k) ? p.controls.values[same.get(k)!] : own[k]) }),
      fx = new Proxy({} as Record<string, any>, { get: (_, id: string) => p.controls.fx[kept ? id : was(id)] });
    const cps = repl.scheduler.cps;
    let done!: (fine: boolean) => void;
    working = new Promise((ok) => (done = ok));
    try {
      const result = await evaluate({ code: want.code, bpm: p.bpm, mix: { ...p.mix }, controls: { fx, values, bindings: {} } } as unknown as Project, bank);
      // The same knob with the same value from the start is the same knob.
      for (const d of result.dials) {
        const o = d.label !== "Slider" && dials.find((o) => o.label === d.label && o.key.split(":")[1] === d.key.split(":")[1]);
        if (o) same.set(d.key, o.key);
      }
      return { code: want.code, kin: want.kin, hit: want.hit, routes: result.tracks, guests: [], level: want.level ?? 0.8, dials: result.dials, source: result.pattern, pattern: read(result.pattern, move), keep: () => (kept = true) };
    } finally {
      repl.scheduler.pattern = air;
      repl.setCps(cps);
      working = undefined;
      done(true);
    }
  }
  /** Hear this in the place of what the project says, or without anything the project again. Only the last one
   *  that is asked for comes in, and not before everything it plays is here. */
  async function hear(want?: Wanted, now = false): Promise<Heard> {
    const mine = ++ticket,
      id = p.id,
      late = () => mine !== ticket || p.id !== id;
    unjoin();
    if (!want && !aside) return { heard: true };
    const calm = async () => {
      while (!late() && (busy || pending || working)) await (working ?? new Promise((ok) => setTimeout(ok, 30)));
      return !late();
    };
    if (!(await calm())) return { late: true };
    if (!ready || trip || !sourcePattern) return { why: trip ? "The music is between two scenes. Finish the glide first." : "The music is not ready yet." };
    let next: Aside | undefined;
    if (want)
      try {
        next = await other(want);
        if (late()) return { late: true };
        const from = Math.max(0, Math.floor(clock.cycle)),
          mineOnly = new Set(next.hit);
        await fetched(next.pattern.queryArc(from, from + 8).filter((h: any) => { const t = want.kin[h.context.phaseId] ?? h.context.phaseId; return mineOnly.has(t) || !tracks.some((o) => o.id === t); }));
        if (!(await calm())) return { late: true };
        // The song may have been moved while this was on its way.
        next.pattern = read(next.source, move);
      } catch (e) {
        return late() ? { late: true } : { why: e instanceof Error ? e.message : String(e) };
      }
    return (await new Promise<boolean>((came) => join(next, want?.step ?? "beat", now, came))) ? { heard: true } : { late: true };
  }
  /** `came` is told when it is in, or that it never will be. */
  function join(next: Aside | undefined, step: "beat" | "bar", now: boolean, came: (yes: boolean) => void) {
    const running = clock.status === "Playing" && !now,
      hit = new Set([...(aside?.hit ?? []), ...(next?.hit ?? [])]),
      to = next?.routes ?? routes,
      was = (id: string) => next?.kin[id] ?? id,
      extra: Track[] = [],
      guests: Track[] = [],
      leaving = aside?.guests ?? [];
    for (const t of to) {
      const here = tracks.find((o) => o.id === was(t.id));
      if (here && !(running && hit.has(here.id))) t.orbit = here.orbit;
      else {
        t.orbit = seat++;
        if (here) extra.push({ ...here, orbit: t.orbit });
        else guests.push(t);
      }
    }
    // Tracks that have nothing to play in the new one go silent with the others.
    const gone = running ? tracks.filter((t) => hit.has(t.id)) : [],
      commit = () => {
        joining = joinsAt = undefined;
        aside = next;
        if (next) next.guests = guests;
        onAir(played());
        tracks = tracks.map((t) => extra.find((e) => e.id === t.id) ?? t);
        follow(tracks);
        mix(p, tracks);
        for (const { orbit } of [...gone, ...leaving])
          if (!tracks.some((t) => t.orbit === orbit)) {
            fade(orbit, 0);
            setTimeout(() => tracks.some((t) => t.orbit === orbit) || retire(orbit), 1200);
          }
        fresh++;
        came(true);
      };
    for (const t of guests) fader(t.orbit).gain.value = next!.level;
    if (!running) return commit();
    const s = repl.scheduler,
      at = step === "bar" ? Math.floor(s.lastEnd) + 1 : (Math.floor(s.lastEnd * 4 + 1e-6) + 1) / 4,
      when = s.lastTick + s.latency + (at - s.lastBegin) / s.cps;
    ways.look?.(extra);
    for (const t of extra) fader(t.orbit).gain.value = loudness(p, tracks, t.id);
    for (const t of [...gone, ...leaving]) fade(t.orbit, when);
    onAir(stage(played(), takenUp(next?.pattern ?? pattern, at, (id) => hit.has(was(id)) || guests.some((t) => t.id === id)), at));
    joinsAt = at;
    joining = {
      at,
      extra,
      commit,
      drop: () => {
        joining = joinsAt = undefined;
        onAir(played());
        mix(p, tracks);
        louder(aside?.level ?? 1);
        for (const t of [...extra, ...guests]) retire(t.orbit);
        for (const t of routes) t.orbit = tracks.find((o) => o.id === t.id)?.orbit ?? t.orbit;
        came(false);
      },
    };
  }
  /** How loud what is only tried beside the project is. Its own tracks have the mixer. */
  function louder(level: number) {
    if (!aside) return;
    aside.level = level;
    levels(aside.guests, () => level);
  }
  /** What was on its way in stays out, unless some of it has been played. */
  function unjoin() {
    if (!joining) return;
    if (repl.scheduler.lastEnd > joining.at + 1e-6) joining.commit();
    else joining.drop();
  }
  /** The project as it is, at once, before something larger happens. */
  function quit() {
    ticket++;
    if (!aside && !joining) return void put++;
    if (joining) joining.drop();
    if (aside) {
      for (const t of routes) t.orbit = tracks.find((o) => o.id === t.id)?.orbit ?? t.orbit;
      for (const { orbit } of aside.guests) fade(orbit, 0), setTimeout(() => retire(orbit), 1200);
      aside = undefined;
      onAir(pattern);
      fresh++;
    }
    put++;
  }
  /** What is heard becomes the project. It goes on, and nothing is started again. */
  function adopt(it: Aside) {
    ticket++;
    it.keep();
    aside = undefined;
    dials = it.dials;
    sourcePattern = it.source;
    pattern = it.pattern;
    active = it.code;
    activeScene = "";
    routes = it.routes;
    tracks = shown(routes);
    for (const t of tracks) p.mix[t.id] ??= { mute: false, solo: false, volume: 80, expanded: false };
    connect(tracks);
    mix(p, tracks);
    fresh++;
  }

  function halt() {
    if (!repl) return;
    hooks.halting?.();
    letGo();
    if (pending) {
      pending = undefined;
      queued = "";
      onAir(pattern);
    }
    if (joining) joining.commit();
    stop();
    ahead=0;
    move=beginning;
    if(sourcePattern){
      pattern=sourcePattern;
      if(aside)aside.pattern=aside.source;
      onAir(played());
    }
    fresh++;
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
  /** Another project takes the place of the one that was open. */
  function begin() {
    quit();
    if (ready) halt();
    hooks.halting?.();
    left = undefined;
    farName = "";
    home = glideAt = 0;
    bank = ahead = 0;
    dials = [];
    activeScene = "";
    sourcePattern = null;
    pattern = null;
    active = "";
    tracks = [];
    error = "";
  }
  async function opened() {
    if (p.code.trim()) await apply();
    else {
      connect([]);
      mix(p, []);
    }
    // Saved as one of its scenes: then it stands in that one, and there is somewhere to glide from.
    if (p.surface && !error) activeScene = p.scenes.find((s) => s.code === p.code && JSON.stringify(s.patch?.nodes) === JSON.stringify(p.patch?.nodes) && JSON.stringify(s.space) === JSON.stringify(p.space))?.name ?? "";
    ready = true;
  }
  /** Called for every picture, or as often as the page can. */
  let rode = 0;
  function pass() {
    carryOn();
    if (performance.now() - rode > 60) {
      rode = performance.now();
      const on = clock.status === "Playing", cps = repl?.scheduler?.cps || 0.5, now = on ? cycleDue() : 0;
      standing.at = on ? position(Math.max(0, now), move) : 0;
      // While it is paused time stands still, and so does everything that was asked for.
      if (clock.status !== "Paused" && !trip) follows(p, tracks, on, cps, (s) => position(Math.max(0, now + s * cps), move));
    }
    if (pending && clock.cycle >= pending.at) pending.commit();
    if (joining && clock.cycle >= joining.at) joining.commit();
    // Played once: what rings gets a moment, and then everything stops.
    const a = top();
    if (a?.end === "once" && !move.loop && !pending && clock.status === "Playing" && position(clock.cycle, move) > whole(a) + Math.max(0.5, 2.5 * (repl.scheduler.cps || 0.5))) halt();
  }
  /** Turn a knob that lives in the code. Halfway between two scenes it is the same knob in both. */
  function dial(key: string, value: number) {
    p.controls.values[key] = value;
    trip?.held.add(key);
    const other = trip?.pairs.find(([d]) => d.key === key)?.[1];
    if (trip && other) trip.next.controls.values[other.key] = value;
  }
  /** What the patch calls everything in the code it wrote. */
  const wrote = $derived(p.patch && p.patch.code === p.code ? compile($state.snapshot(p.patch) as Patch) : undefined);
  /** Turn a value of a picture, which no code knows of. */
  function sight(id: string, value: number) {
    p.controls.values[id] = value;
    trip?.held.add(id);
  }
  /** The room as it is this moment, also halfway between two scenes. */
  function room(): Space | undefined {
    if (!trip || !p.space || !trip.far.space) return p.space;
    return { ...blend(p.space, trip.far.space, distance()), listener: p.space.listener };
  }
  /** Everything that can be heard now: the tracks here, and those on the other side of a glide. */
  const sounding = (): { tracks: Track[]; patch?: Patch }[] => [{ tracks, patch: p.patch }, ...(joining ? [{ tracks: joining.extra, patch: p.patch }] : []), ...(trip ? [{ tracks: trip.result.tracks, patch: trip.far.patch }] : [])];
  return {
    get dials() { return dials; },
    set dials(v) { dials = v; },
    get tracks() { return tracks; },
    get pattern() { return pattern; },
    get active() { return active; },
    get activeScene() { return activeScene; },
    get queued() { return queued; },
    get waiting() { return !!pending || !!joining; },
    /** The code that is heard in the place of the project's. */
    get aside() { return aside?.code; },
    /** The cycle at which it comes in, or goes away. */
    get joinsAt() { return joinsAt; },
    /** Goes up when something larger took over from what was tried. */
    get put() { return put; },
    get ready() { return ready; },
    get busy() { return busy; },
    get error() { return error; },
    set error(v) { error = v; },
    get dirty() { return dirty; },
    get move() { return move; },
    get parts() { return parts; },
    get home() { return home; },
    get glideAt() { return glideAt; },
    get auto() { return !!auto; },
    get away() { return away; },
    get farScenes() { return farScenes; },
    get glideNote() { return glideNote; },
    /** Whether the music is somewhere between two scenes. */
    get travelling() { return !!trip; },
    get fresh() { return fresh; },
    /** Whether a hand has taken this slider from the glide that is under way. */
    holds: (key: string) => !!trip?.held.has(key),
    /** How far ahead of the clock the music is, after `seek`. */
    get ahead() { return ahead; },
    localCycle, seek, lead, navigate, travelTo, letLoop, /** Everything as it plays in the song, before any jump. */ source: () => sourcePattern,
    /** Where an arranged song ends, if it is arranged. */ long: () => (top() ? lengthOf(top()) : 0), launch, glideTo, ride, letGo, fromPatch, hear, louder, quit, apply, halt, toggle, tempo, begin, opened, pass, dial, sight, made: () => wrote, room, sounding, message,
    choose: (name: string) => (farName = name),
    grab() {
      auto = undefined;
      gripping = true;
    },
    settle() {
      gripping = false;
      settle();
    },
    /** One step of the handle, as from a knob that cannot say when it is let go. */
    nudge(at: number) {
      glideTo(at);
      settle();
    },
  };
}
export type Session = ReturnType<typeof session>;
