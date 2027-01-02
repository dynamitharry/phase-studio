<script lang="ts">
  // One world that goes on, and three ways to be with it: with fingers in it, as a picture on a wall,
  // and with the whole performance in hand. To go from one to another stops nothing.
  import { Eraser, Eye, Hand, ListMusic, LogOut, Maximize, Orbit, Pause, Play, QrCode, Redo2, RotateCcw, Save, SlidersVertical, Snowflake, Undo2, Users, VolumeX, Wand2, X } from "lucide-svelte";
  import { onMount, tick } from "svelte";
  import { current, hold, sounds } from "../motionlab/runtime";
  import { passage, type Kept } from "../motionlab/capture";
  import type { Out } from "../motionlab/machine";
  import { askSure } from "../question.svelte";
  import { qr, qrPath } from "../together/qr";
  import { auto } from "./auto";
  import { people, ROOM } from "./crowd";
  import { shapes, type Card } from "./card";
  import { handsOf } from "./hands.svelte";
  import Play_ from "./Play.svelte";
  import Conduct from "./Conduct.svelte";
  import { exitsIn } from "./role";
  import { boxed, draw } from "./stage";
  import { cards } from "./show";
  let { name, time, playing, play, close, keepBars, keepMoves, keepWorld, openLab, openRole, invite, ask, bpm, keepConduct, openConduct, pictured = false }: {
    name: string; time: () => { cycle: number; on: boolean }; playing: boolean; play: () => void; close: () => void;
    keepBars: (machine: string, out: Out, from: number, bars: number, notes: Kept[]) => void; /** A hand's movement, sixteen values to the bar. */ keepMoves: (role: string, name: string, from: number, bars: number, points: number[]) => void;
    /** What people made becomes a part of the machine. */ keepWorld: (machine: string) => number; openLab: (id: string) => void; openRole: (id: string) => void;
    /** The address of the room, when one is open. */ /** The patch paints something. */ pictured?: boolean; invite: { link: string; code: string } | undefined; /** Open the room, or the panel where that is done. */ ask: () => void; bpm: number; keepConduct?: () => number; openConduct: () => void;
  } = $props();
  const IDLE = "phase-stage-idle", SIDE = "phase-stage-side";
  // svelte-ignore state_referenced_locally
  const hands = handsOf(time);
  // svelte-ignore state_referenced_locally
  let begun = playing;
  /** The first touch begins the song. Whoever has paused it since meant to. */
  function wake() { if (playing) return true; if (begun) return false; begun = true; play(); return true; }
  $effect(() => { if (playing) begun = true; });
  let away: ReturnType<typeof setTimeout> | undefined;
  function peek(ms = 5000) { shown = true; clearTimeout(away); if (view === "stage" && !room) away = setTimeout(() => (shown = false), ms); }
  /** Nothing that goes on is told of it: the song, the world and everybody in it are as they were. */
  function go(to: typeof view) { playing_?.letGo(); if (view === "play" && to !== "play") hands.stand(); view = to; if (to === "stage") room = false; peek(); }
  let canvas: HTMLCanvasElement, holder = $state<HTMLElement>(), stage = $state(""), worlds = $state.raw<{ id: string; name: string }[]>([]), roles = $state.raw<{ id: string; card: Card; here: { id: string; seat: number; colour: string; name: string; paused: boolean; muted: boolean; pretend: boolean }[]; paused: boolean; muted: boolean; alone: boolean }[]>([]);
  let view = $state<"stage" | "play" | "conduct">("play"), room = $state(false), /** On the stage the controls come when somebody asks, and go by themselves. */ shown = $state(true), code = $state(true), names = $state(true), teaching = $state(false), joining = $state(false), says = $state(""), frozen = $state(false), left = $state(saved(SIDE) === "left"), box = $state<[number, number, number, number]>([0, 0, 0, 0]), playing_ = $state<Play_>(), density = $state(people.caps.density), volume = $state(people.caps.volume), made = $state(0), idle = $state(+(saved(IDLE) ?? 0)), heard = $state.raw<{ at: string; what: string; who?: string; colour?: string }[]>([]), traces = $state.raw(people.traces), full = $state(false), rail = $state(0);
  /** The browser may have shut its memory. Then it is as it was from the start. */
  function saved(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), square = $derived.by(() => { try { return invite && qr(invite.link); } catch { return; } });
  let told: ReturnType<typeof setTimeout> | undefined;
  const tell = (text: string) => { says = text; clearTimeout(told); told = setTimeout(() => (says = ""), 4500); };
  function know() {
    worlds = [...people.machines].map(([id, m]) => ({ id, name: m.name }));
    if (!people.machines.has(stage)) stage = worlds[0]?.id ?? "";
    const all = cards();
    roles = [...people.roles.values()].map((r) => ({ id: r.id, card: all.find((c) => c.id === r.id)!, here: people.inRole(r.id).map(({ id, seat, colour, name, paused, muted, pretend }) => ({ id, seat, colour, name, paused, muted, pretend })), paused: r.paused, muted: r.muted, alone: auto.on(r.id) }));
    made = people.pieces.length;
    hands.know();
  }
  onMount(() => {
    know();
    const shut = people.whenTold(know), trails = new Map<number, number[]>();
    let going = true, then = 0, worked = 0, empty = false;
    const paint = (now: number) => {
      if (!going) return;
      requestAnimationFrame(paint);
      // Half as often when it costs too much, and the sound comes first.
      if (worked > 12 && now - then < 32) return;
      const { cycle, on } = time(), dpr = Math.min(2, devicePixelRatio || 1), [x, y, w, h] = boxed(holder!.clientWidth, holder!.clientHeight);
      if (box[0] !== x || box[1] !== y || box[2] !== w || box[3] !== h) box = [x, y, w, h];
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) (canvas.width = pw), (canvas.height = ph);
      Object.assign(canvas.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
      const cost = draw(canvas.getContext("2d")!, stage, pw, ph, { t: cycle, on, calm: calm.matches, names, trails, behind: pictured });
      worked += (cost - worked) * 0.1;
      then = now;
    };
    requestAnimationFrame(paint);
    const slow = setInterval(() => {
      const p = sounds(stage), { cycle } = time();
      frozen = !!p?.paused;
      traces = people.traces;
      // What was heard last, and who sent out what played it.
      if (p) {
        const at = frozen ? p.heard : cycle;
        heard = p.m.outs.filter((o) => o.kind !== "level").flatMap((o) => p.notes(o.id, Math.max(0, at - 2), at + 1e-3).filter((n) => n.q <= at).map((n) => ({ n, o }))).sort((a, b) => b.n.q - a.n.q).slice(0, 7)
          .map(({ n, o }) => { const by = n.it?.by ? people.players.get(n.it.by) : undefined; return { at: `${Math.floor(n.q) + 1}.${Math.floor((n.q % 1) * 4) + 1}`, what: `${o.name}${n.pitch === undefined ? "" : " " + Math.round(n.pitch)}, ${Math.round(n.force * 100)} %`, ...(by ? { who: `${people.roles.get(by.role)?.role.name ?? ""} ${by.seat}`, colour: by.colour } : {}) }; });
      } else heard = [];
      // Nobody has done anything for a while. The next ones find it as it was made.
      const still = people.idle() > idle * 60;
      if (idle && still && !empty && !roles.some((r) => r.alone)) { empty = true; seed(); tell("Nobody has played for a while, so it begins again."); }
      if (!still) empty = false;
    }, 200);
    const filled = () => (full = !!document.fullscreenElement);
    document.addEventListener("fullscreenchange", filled);
    return () => { going = false; shut(); clearInterval(slow); clearTimeout(told), clearTimeout(away); hands.close(), people.homeward(); auto.stopAll(); document.removeEventListener("fullscreenchange", filled); if (document.fullscreenElement) void document.exitFullscreen(); };
  });
  function freeze() { if (!sounds(stage)) return tell("Press Play first."); hold(stage); frozen = !!sounds(stage)?.paused; }
  /** Everything as it was made: what people put there is gone, and what moves begins where it began. */
  function seed() { people.revert(); for (const id of people.machines.keys()) { const p = sounds(id); p?.touch({ do: "reset", of: "things" }); p?.touch({ do: "reset", of: "rules" }); } }
  async function revert() { if (!made || (await askSure("Take away what they made?", "Lines, seeds and everything that was sent out go away. The world is as it was before anybody came.", "Take it away"))) { seed(); tell("It is as it was made."); } }
  function four() {
    const p = current(stage), { cycle } = time(), from = Math.max(0, Math.floor(frozen && p ? p.heard : cycle) - 4);
    if (!p) return tell("Nothing has played yet.");
    let n = 0, moves = 0;
    for (const o of p.m.outs) if (o.kind !== "level") { const { notes } = passage(p, o, from, 4); if (notes.length) n += notes.length, keepBars(stage, o, from, 4, notes); }
    // Hands that moved something are kept as curves, so that the four bars can be played again without them.
    for (const r of people.roles.values()) for (const e of exitsIn(r.role)) { if (e.kind !== "mod" || !["x", "y", "wide", "turn"].includes(e.key)) continue; const points = people.moved(r.id, e.id, from, 4); if (points) moves++, keepMoves(r.id, `${r.role.name} ${e.name}`, from, 4, points); }
    tell(n || moves ? `Kept ${n} notes${moves ? ` and ${moves} ${moves === 1 ? "movement" : "movements"}` : ""} from bars ${from + 1} to ${from + 4}. They lie beside the world in the patch.` : "Nothing played in those four bars.");
  }
  function keep() { const n = keepWorld(stage); tell(n ? `${n} ${n === 1 ? "thing is" : "things are"} a part of the world now.` : "Nobody has made anything yet."); }
  /** With this role in the hand, on the world. */
  async function take(id: string) { const w = hands.ways.find((k) => k.role === id); if (!w) return; if (!w.mine && w.free < 1) return tell("Every place in that role is taken."); hands.choose(w.key), (room = false), go("play"); await tick(); }
  function whole() { if (document.fullscreenElement) void document.exitFullscreen(); else void holder?.closest("section")?.requestFullscreen?.().catch(() => tell("This browser does not let it fill the screen.")); }
  function key(e: KeyboardEvent) {
    if ((e.target as Element).matches("input, select, textarea") || document.querySelector("dialog[open]")) return;
    const does: Record<string, () => void> = { h: () => go(view === "stage" ? "play" : "stage"), c: () => go(view === "conduct" ? "play" : "conduct"), r: () => (room = !room), f: freeze, q: () => (view === "stage" ? (code = !code) : (joining = !joining)), Escape: () => (room ? (room = false) : view === "stage" ? go("play") : document.fullscreenElement ? undefined : close()) };
    if (does[e.key] && !e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault(), e.stopPropagation(), does[e.key]();
  }
  const assign = (player: string, role: string) => { if (!role) people.leave(player, true); else { const p = people.players.get(player); if (!p || people.join(player, role, p.name, p.pretend)) return; tell("Every place in that role is taken."); people.join(player, p.role, p.name, p.pretend); } };
</script>

<svelte:window onkeydowncapture={key} />
<section class={["worldstage", "in-" + view]} style:--rail={view === "play" && rail ? rail + "px" : undefined} aria-label={"Shared World: " + name}>
  {#if view !== "stage" || shown}
    <div class="bar">
      <button class="run" onclick={() => { begun = true; play(); }}>{#if playing}<Pause /><span>Pause</span>{:else}<Play /><span>Start</span>{/if}</button>
      <div class="views" role="group" aria-label="How to be with it">
        <button aria-pressed={view === "stage"} onclick={() => go("stage")} title="Only the world, for a wall (H)"><Eye />Stage</button><button aria-pressed={view === "play"} onclick={() => go("play")} title="Your fingers in the world"><Hand />Play</button><button aria-pressed={view === "conduct"} onclick={() => go("conduct")} title="The whole performance (C)"><SlidersVertical />Conduct</button>
      </div>
      {#if view === "stage"}<button aria-pressed={names} onclick={() => ((names = !names), peek())}>Names</button><button aria-pressed={teaching} onclick={() => ((teaching = !teaching), peek())}>Explain</button>{/if}
      <span class="gap"></span>
      {#if view === "play"}<button onclick={() => { const k = people.undo(); tell(k ? "Taken away." : "Nobody has made anything yet."); }} disabled={!made} title="Take away the last thing that was made"><Undo2 />Undo</button><button class="side" onclick={() => { left = !left; try { localStorage.setItem(SIDE, left ? "left" : "right"); } catch {} }} title="Which hand has the controls beside the world">Controls {left ? "left" : "right"}</button>{/if}
      {#if invite}<button aria-pressed={view === "stage" ? code : joining} onclick={() => { if (view !== "stage") joining = !joining; else code = !code; peek(); }} title="The square code (Q)"><QrCode />{view !== "stage" ? invite.code.slice(0, 3) + " " + invite.code.slice(3) : "Code"}</button>{:else}<button class="go" onclick={() => ask()}><QrCode />Invite</button>{/if}
      <button aria-pressed={room} onclick={() => ((room = !room), playing_?.letGo(), peek())} title="Who is here, what is kept, and how much there is room for (R)"><Users />Room{#if roles.some((r) => r.here.length)}<small>{roles.reduce((n, r) => n + r.here.filter((p) => !hands.isMine(p.id)).length, 0)}</small>{/if}</button>
      <button aria-pressed={full} aria-label="Full screen" title="Full screen" onclick={whole}><Maximize /></button><button class="leave" aria-label="Leave the stage" onclick={close}><X /></button>
    </div>
  {/if}
  <div class="area">
  <div class="picture" bind:this={holder}>
    <canvas bind:this={canvas} aria-label="The world, as everybody sees it"></canvas>
    {#if code && invite && square && view === "stage"}<div class="code"><svg viewBox={`-3 -3 ${square.length + 6} ${square.length + 6}`} role="img" aria-label={"Square code for " + invite.link} shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff" /><path d={qrPath(square)} fill="#000" /></svg><b>{invite.code.slice(0, 3)} {invite.code.slice(3)}</b><span>Point your camera here and choose who to be</span></div>{/if}
    {#if names}<ul class="signs" aria-label="Who is here">{#each roles.filter((r) => r.here.length) as r (r.id)}{#each r.here as p (p.id)}<li style:--c={p.colour} class:off={p.paused || p.muted}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[r.card.mark]} /></svg>{r.card.name} {p.seat}</li>{/each}{/each}</ul>{/if}
    {#if teaching}<div class="teach"><h3>What is going on</h3><ol>{#each [...traces].reverse().slice(0, 4) as k (k.n)}<li><b style:color={people.players.get(k.by)?.colour}>{k.role} {k.seat}</b> {k.what.split(": ").at(-1)}{k.refused ? `: ${k.refused}` : ""}</li>{/each}</ol><ol>{#each heard.slice(0, 4) as n, i (i)}<li><span>{n.at}</span> {n.what}{#if n.who} <b style:color={n.colour}>{n.who}</b>{/if}</li>{/each}</ol></div>{/if}
    {#if says}<p class="says" role="status">{says}</p>{/if}
    {#if frozen}<div class="frozen"><b>It stands still. The song goes on.</b><ol>{#each heard as n, i (i)}<li><span>{n.at}</span>{n.what}{#if n.who}<b style:color={n.colour}>{n.who}</b>{/if}</li>{:else}<li>Nothing had played just before.</li>{/each}</ol><button onclick={() => openLab(stage)}><Orbit />See why in Motion Lab</button></div>{/if}
  </div>
  {#if view === "play"}<Play_ bind:this={playing_} bind:rail {hands} {box} {left} {playing} {names} {tell} {wake} ready={() => !!sounds(stage)} />
  {:else if view === "stage"}<button class="ask" aria-label="Show the controls" onclick={() => (shown ? (shown = false) : peek())}></button>{/if}
  {#if joining && view !== "stage" && invite && square}<div class="code join"><svg viewBox={`-3 -3 ${square.length + 6} ${square.length + 6}`} role="img" aria-label={"Square code for " + invite.link} shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff" /><path d={qrPath(square)} fill="#000" /></svg><b>{invite.code.slice(0, 3)} {invite.code.slice(3)}</b><span>Point a camera here and choose who to be</span><button onclick={() => (joining = false)}>Put it away</button></div>{/if}
  {#if room}
    <div class="desk" role="region" aria-label="Room">
      <div class="tools">
        <b class="title">Room</b>
        {#if worlds.length > 1}<select aria-label="Which world" bind:value={stage}>{#each worlds as w (w.id)}<option value={w.id}>{w.name}</option>{/each}</select>{/if}
        <span class="gap"></span><button aria-pressed={names} onclick={() => (names = !names)}>Names</button><button aria-pressed={teaching} onclick={() => (teaching = !teaching)}>Explain</button><button onclick={() => openLab(stage)}><Orbit />Motion Lab</button><button aria-label="Close Room" onclick={() => (room = false)}><X /></button>
      </div>
      <div class="tools">
        <button aria-pressed={frozen} onclick={freeze} title="The world stands still while the song goes on (F)"><Snowflake />{frozen ? "Go on" : "Freeze"}</button>
        {#if view !== "play"}<button onclick={() => { const k = people.undo(); tell(k ? "Taken away." : "Nobody has made anything yet."); }} disabled={!made}><Undo2 />Undo</button>{/if}
        <button onclick={() => people.bring()} title="Put back what was cleared"><Redo2 />Put back</button>
        <button onclick={revert}><RotateCcw />Begin again</button>
        <button onclick={four}><ListMusic />Keep four bars</button>
        <button onclick={keep} disabled={!made} title="What they drew and planted becomes a part of the world, and is saved with the song"><Save />Keep what they made</button>
      </div>
      <ul class="crew">
        {#each roles as r (r.id)}
          <li style:--c={r.card.colour}>
            <div class="lead"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[r.card.mark]} /></svg><button class="name" title="Open Role Lab" onclick={() => openRole(r.id)}><b>{r.card.name}</b><small>{r.here.length} of {r.card.seats}</small></button>
              <button aria-pressed={r.paused} aria-label={`Pause ${r.card.name}`} title="Nothing they do counts" onclick={() => people.say(r.id, { paused: !r.paused })}><Hand /></button><button aria-pressed={r.muted} aria-label={`Mute ${r.card.name}`} title="They can move, and nothing comes of it" onclick={() => people.say(r.id, { muted: !r.muted })}><VolumeX /></button></div>
            <div class="lead"><button aria-pressed={hands.have.includes(r.id)} onclick={() => take(r.id)}><Hand />Play it here</button><button aria-pressed={r.alone} title="It plays gently by itself, until somebody comes" onclick={() => { if (r.alone) auto.stop(r.id); else if (!auto.start(r.id)) tell("Every place in that role is taken."); know(); }}><Wand2 />By itself</button></div>
            {#each r.here as p (p.id)}<div class="seat"><i style:background={p.colour}></i><select aria-label={`What ${p.name} ${p.seat} is`} value={r.id} onchange={(e) => assign(p.id, e.currentTarget.value)}>{#each roles as k (k.id)}<option value={k.id}>{p.name || "Player"} {p.seat}{k.id === r.id ? "" : ": " + k.card.name}</option>{/each}</select><button aria-pressed={p.paused} aria-label={`Pause ${p.name} ${p.seat}`} onclick={() => people.say(p.id, { paused: !p.paused })}><Hand /></button><button aria-pressed={p.muted} aria-label={`Mute ${p.name} ${p.seat}`} onclick={() => people.say(p.id, { muted: !p.muted })}><VolumeX /></button><button aria-label={`Take away what ${p.name} ${p.seat} made`} title="Take away what they made" onclick={() => people.clear(p.id)}><Eraser /></button><button aria-label={`Take the role back from ${p.name} ${p.seat}`} title="Take the role back" onclick={() => assign(p.id, "")}><LogOut /></button></div>{/each}
          </li>
        {:else}<li class="none">There is no Player in this patch yet. Add one, and connect “everything” to a Motion Lab.</li>{/each}
      </ul>
      <div class="tools low">
        <label>Room for<input type="range" min="0.1" max="1" step="0.05" bind:value={density} oninput={() => people.change({ density })} /><output>{made} of {Math.round(ROOM.pieces * density)}</output></label>
        <label>How strong<input type="range" min="0" max="1" step="0.05" bind:value={volume} oninput={() => people.change({ volume })} /><output>{Math.round(volume * 100)} %</output></label>
        <label>Begin again when nobody plays<select bind:value={idle} onchange={() => { try { localStorage.setItem(IDLE, String(idle)); } catch {} }}><option value={0}>never</option><option value={1}>for a minute</option><option value={3}>for 3 minutes</option><option value={10}>for 10 minutes</option></select></label>
        <button onclick={() => people.clear()} disabled={!made}><Eraser />Clear all</button>
      </div>
    </div>
  {/if}
  </div>
  {#if view === "conduct"}<Conduct {bpm} keep={keepConduct} {tell} edit={openConduct} />{/if}
</section>

<style>
  .worldstage { --rail: 0px; position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; color: #eef0fa; background: #000; font: 13px/1.4 var(--ui); }
  .worldstage.in-play { --rail: calc(66px + env(safe-area-inset-bottom)); }
  .worldstage { overscroll-behavior: none; }
  .area { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  .picture { position: absolute; inset: 0 0 var(--rail); overflow: hidden; }
  .picture > :not(.frozen) { pointer-events: none; }
  .bar { height: auto; display: flex; align-items: center; gap: 6px; padding: calc(6px + env(safe-area-inset-top)) 12px 6px; background: #12141d; overflow-x: auto; flex-shrink: 0; }
  .bar button { min-height: 44px; padding: 0 12px; flex-shrink: 0; border-color: transparent; }
  .in-stage .bar { position: absolute; inset: 0 0 auto; z-index: 3; background: #12141de6; }
  .views { display: flex; margin-left: 6px; }
  .bar .views button { font-weight: 700; padding: 0 14px; }
  .run { min-width: 92px; }
  .bar small { color: inherit; font: 700 13px var(--mono); }
  .ask { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: default; }
  .title { font: 800 18px var(--display); margin-right: 10px; }
  canvas { position: absolute; }
  .join { z-index: 4; bottom: calc(var(--rail) + 18px) !important; }
  .join button { justify-content: center; color: #fff; }
  .code { position: absolute; right: 18px; bottom: 18px; width: clamp(120px, 15vw, 230px); padding: 10px; display: flex; flex-direction: column; gap: 4px; color: #000; background: #fff; text-align: center; }
  .code b { font: 750 clamp(18px, 2.3vw, 34px)/1 var(--mono); letter-spacing: 0.06em; }
  .signs { position: absolute; left: 18px; bottom: 16px; margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px 16px; max-width: 70%; font: 700 clamp(13px, 1.3vw, 20px) var(--display); }
  .signs li { display: flex; align-items: center; gap: 6px; color: var(--c); }
  .signs .off { opacity: 0.45; text-decoration: line-through; }
  .signs svg, .lead > svg { width: 1.3em; fill: var(--c); flex-shrink: 0; }
  .teach, .frozen { position: absolute; left: 18px; top: 16px; width: min(340px, 44vw); padding: 12px 14px; background: #0c0d14e6; font-size: clamp(13px, 1.1vw, 17px); }
  .frozen { left: auto; right: 18px; display: flex; flex-direction: column; gap: 8px; }
  .teach h3 { margin: 0 0 6px; font: 750 16px var(--display); }
  ol { margin: 0; padding: 0; list-style: none; }
  ol + ol { margin-top: 8px; border-top: 1px solid #40455e; padding-top: 8px; }
  ol span { display: inline-block; min-width: 42px; color: #b9bccd; font-family: var(--mono); }
  ol li b { margin-left: 6px; }
  .says { position: absolute; left: 50%; top: 18px; translate: -50% 0; margin: 0; padding: 10px 16px; max-width: 80%; color: #0b0c12; background: #eef0fa; font-weight: 650; }
  .desk { position: absolute; z-index: 5; left: 0; right: 0; bottom: 0; max-height: min(100%, 62vh); overflow-y: auto; padding: 10px 14px; display: flex; flex-direction: column; gap: 10px; background: #12141df7; border-top: 1px solid #40455e; }
  .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .gap { flex: 1; }
  .low { gap: 6px 22px; }
  .low label { display: flex; align-items: center; gap: 8px; }
  .low input { width: 130px; height: 24px; background: linear-gradient(#59607f, #59607f) center / 100% 2px no-repeat; }
  button, select { height: 34px; display: inline-flex; align-items: center; gap: 6px; padding: 0 10px; color: inherit; background: #1d2030; border: 1px solid #40455e; border-radius: 0; font: 13px var(--ui); }
  button:disabled { opacity: 0.4; }
  button[aria-pressed="true"], .go { color: #0b0c12; background: #ffb02e; border-color: #ffb02e; }
  .crew { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 244px), 1fr)); gap: 8px; }
  .crew li { padding: 8px; display: flex; flex-direction: column; gap: 6px; background: #0c0d14; }
  .lead, .one { display: flex; align-items: center; gap: 5px; }
  .lead > svg { width: 22px; }
  .lead .name { flex: 1; min-width: 0; justify-content: flex-start; gap: 8px; background: none; border: 0; padding: 0 4px; font-size: 14px; }
  .lead button:not(.name):has(:global(svg:only-child)) { padding: 0 8px; }
  .seat { display: flex; align-items: center; gap: 4px; }
  .seat i { border-radius: 0; width: 8px; height: 26px; flex-shrink: 0; }
  .seat select { flex: 1 1 40px; width: 40px; min-width: 0; height: 30px; }
  .seat button { width: 30px; height: 30px; padding: 0; justify-content: center; }
  small { color: #b9bccd; }
  .worldstage :global(svg.lucide-icon), .worldstage :global(svg.lucide) { width: 15px; height: 15px; flex-shrink: 0; }
  @media (max-width: 860px) { .views :global(svg), .side { display: none; } }
  @media (max-width: 700px) { .run { min-width: 44px; } .run span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .bar .views button { padding: 0 12px; } }
  /* Two rows when it is held upright: what you are doing and the way out, and then the rest. */
  @media (max-width: 700px) and (orientation: portrait) {
    .bar { flex-wrap: wrap; overflow: visible; }
    .bar > * { order: 3; }
    .bar > :is(.run, .views) { order: 0; }
    .bar .leave { order: 1; margin-left: auto; }
    .bar .gap { order: 2; flex: 1 0 100%; height: 0; margin-bottom: -6px; }
  }
  @media (max-width: 900px) and (orientation: portrait) { .in-play .signs { bottom: auto; top: 14px; } }
  @media (max-width: 700px) { .desk { max-height: 56vh; } .tools .gap { display: none; } .title { margin-right: 2px; } .desk .tools button { padding: 0 8px; } .code { width: 104px; } }
</style>
