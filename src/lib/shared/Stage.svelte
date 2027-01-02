<script lang="ts">
  // The stage, for a wall and for the one who leads. The picture is as wide as a screen and nothing
  // lies on it but what belongs to the world. The rest can be put away with one key.
  import { Eraser, Eye, EyeOff, Hand, ListMusic, LogOut, Maximize, Orbit, Pause, Play, QrCode, Redo2, RotateCcw, Save, Smartphone, Snowflake, Undo2, VolumeX, Wand2, X } from "lucide-svelte";
  import { onMount } from "svelte";
  import { current, hold, sounds } from "../motionlab/runtime";
  import { passage, type Kept } from "../motionlab/capture";
  import type { Out } from "../motionlab/machine";
  import { askSure } from "../question.svelte";
  import { qr, qrPath } from "../together/qr";
  import { auto } from "./auto";
  import { people, ROOM } from "./crowd";
  import { shapes, type Card } from "./card";
  import { pretended, type Pretended } from "./pretend.svelte";
  import { exitsIn } from "./role";
  import { boxed, draw } from "./stage";
  import { cards } from "./show";
  import Surface from "./Surface.svelte";
  let { name, time, playing, play, close, keepBars, keepMoves, keepWorld, openLab, openRole, invite, ask, pictured = false }: {
    name: string; time: () => { cycle: number; on: boolean }; playing: boolean; play: () => void; close: () => void;
    keepBars: (machine: string, out: Out, from: number, bars: number, notes: Kept[]) => void; /** A hand's movement, sixteen values to the bar. */ keepMoves: (role: string, name: string, from: number, bars: number, points: number[]) => void;
    /** What people made becomes a part of the machine. */ keepWorld: (machine: string) => number; openLab: (id: string) => void; openRole: (id: string) => void;
    /** The address of the room, when one is open. */ /** The patch paints something. */ pictured?: boolean; invite: { link: string; code: string } | undefined; /** Open the room, or the panel where that is done. */ ask: () => void;
  } = $props();
  const IDLE = "phase-stage-idle";
  let canvas: HTMLCanvasElement, holder = $state<HTMLElement>(), stage = $state(""), worlds = $state.raw<{ id: string; name: string }[]>([]), roles = $state.raw<{ id: string; card: Card; here: { id: string; seat: number; colour: string; name: string; paused: boolean; muted: boolean; pretend: boolean }[]; paused: boolean; muted: boolean; alone: boolean }[]>([]);
  let clean = $state(false), code = $state(true), names = $state(true), teaching = $state(false), says = $state(""), frozen = $state(false), phone = $state.raw<Pretended>(), phoneIs = $state(""), density = $state(people.caps.density), volume = $state(people.caps.volume), made = $state(0), idle = $state(+(saved(IDLE) ?? 0)), heard = $state.raw<{ at: string; what: string; who?: string; colour?: string }[]>([]), traces = $state.raw(people.traces), full = $state(false);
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
  }
  onMount(() => {
    know();
    const shut = people.whenTold(know), trails = new Map<number, number[]>();
    let going = true, then = 0, worked = 0, empty = false;
    const paint = (now: number) => {
      if (!going) return;
      requestAnimationFrame(paint);
      phone?.look();
      // Half as often when it costs too much, and the sound comes first.
      if (worked > 12 && now - then < 32) return;
      const { cycle, on } = time(), box = holder!.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), [x, y, w, h] = boxed(box.width, box.height);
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
    return () => { going = false; shut(); clearInterval(slow); clearTimeout(told); phone?.close(); auto.stopAll(); document.removeEventListener("fullscreenchange", filled); if (document.fullscreenElement) void document.exitFullscreen(); };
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
  function take(id: string) { phone?.close(); phone = undefined; phoneIs = ""; if (!id) return; phoneIs = id; const p = pretended(() => id, time); if (p.full) return void (p.close(), (phoneIs = ""), tell("Every place in that role is taken.")); phone = p; }
  const card = $derived(roles.find((r) => r.id === phoneIs)?.card);
  function whole() { if (document.fullscreenElement) void document.exitFullscreen(); else void holder?.closest("section")?.requestFullscreen?.().catch(() => tell("This browser does not let it fill the screen.")); }
  function key(e: KeyboardEvent) {
    if ((e.target as Element).matches("input, select, textarea") || document.querySelector("dialog[open]")) return;
    const does: Record<string, () => void> = { h: () => (clean = !clean), f: freeze, q: () => (code = !code), Escape: () => (clean ? (clean = false) : document.fullscreenElement ? undefined : close()) };
    if (does[e.key] && !e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault(), e.stopPropagation(), does[e.key]();
  }
  const assign = (player: string, role: string) => { if (!role) people.leave(player, true); else { const p = people.players.get(player); if (!p || people.join(player, role, p.name, p.pretend)) return; tell("Every place in that role is taken."); people.join(player, p.role, p.name, p.pretend); } };
</script>

<svelte:window onkeydowncapture={key} />
<section class={["worldstage", { clean }]} aria-label={"Shared World: " + name}>
  <div class="picture" bind:this={holder}>
    <canvas bind:this={canvas} aria-label="The world, as everybody sees it"></canvas>
    {#if code && invite && square}<div class="code"><svg viewBox={`-3 -3 ${square.length + 6} ${square.length + 6}`} role="img" aria-label={"Square code for " + invite.link} shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff" /><path d={qrPath(square)} fill="#000" /></svg><b>{invite.code.slice(0, 3)} {invite.code.slice(3)}</b><span>Point your camera here and choose who to be</span></div>{/if}
    {#if names}<ul class="signs" aria-label="Who is here">{#each roles.filter((r) => r.here.length) as r (r.id)}{#each r.here as p (p.id)}<li style:--c={p.colour} class:off={p.paused || p.muted}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[r.card.mark]} /></svg>{r.card.name} {p.seat}</li>{/each}{/each}</ul>{/if}
    {#if teaching}<div class="teach"><h3>What is going on</h3><ol>{#each [...traces].reverse().slice(0, 4) as k (k.n)}<li><b style:color={people.players.get(k.by)?.colour}>{k.role} {k.seat}</b> {k.what.split(": ").at(-1)}{k.refused ? `: ${k.refused}` : ""}</li>{/each}</ol><ol>{#each heard.slice(0, 4) as n, i (i)}<li><span>{n.at}</span> {n.what}{#if n.who} <b style:color={n.colour}>{n.who}</b>{/if}</li>{/each}</ol></div>{/if}
    {#if says}<p class="says" role="status">{says}</p>{/if}
    {#if frozen}<div class="frozen"><b>It stands still. The song goes on.</b><ol>{#each heard as n, i (i)}<li><span>{n.at}</span>{n.what}{#if n.who}<b style:color={n.colour}>{n.who}</b>{/if}</li>{:else}<li>Nothing had played just before.</li>{/each}</ol><button onclick={() => openLab(stage)}><Orbit />See why in Motion Lab</button></div>{/if}
  </div>
  {#if phone && card}<div class="mine"><div class="bar"><b style:color={phone.colour}>{card.name} {phone.seat}</b><button aria-label="Put this telephone away" onclick={() => take("")}><X /></button></div>{#key phone.id}<div class="screen"><Surface {card} colour={phone.colour} seat={phone.seat} paused={phone.paused} muted={phone.muted} move={phone.move} act={phone.act} ack={phone.ack} lit={phone.lit} scene={phone.scene} sky={phone.sky} shown={phone.shown} small /></div>{/key}</div>{/if}
  {#if clean}<button class="back" aria-label="Show the controls" title="Show the controls (H)" onclick={() => (clean = false)}><Eye /></button>
  {:else}
    <div class="desk">
      <div class="tools">
        <button onclick={play}>{#if playing}<Pause />Pause{:else}<Play />Play{/if}</button>
        <button aria-pressed={frozen} onclick={freeze} title="The world stands still while the song goes on (F)"><Snowflake />{frozen ? "Go on" : "Freeze"}</button>
        <button onclick={() => { const k = people.undo(); tell(k ? "Taken away." : "Nobody has made anything yet."); }} disabled={!made}><Undo2 />Undo</button>
        <button onclick={() => people.bring()} title="Put back what was cleared"><Redo2 />Put back</button>
        <button onclick={revert}><RotateCcw />Begin again</button>
        <button onclick={four}><ListMusic />Keep four bars</button>
        <button onclick={keep} disabled={!made} title="What they drew and planted becomes a part of the world, and is saved with the song"><Save />Keep what they made</button>
        <button onclick={() => openLab(stage)}><Orbit />Motion Lab</button>
        {#if worlds.length > 1}<select aria-label="Which world" bind:value={stage}>{#each worlds as w (w.id)}<option value={w.id}>{w.name}</option>{/each}</select>{/if}
        <span class="gap"></span>
        {#if invite}<button aria-pressed={code} onclick={() => (code = !code)} title="The square code (Q)"><QrCode />Code</button>{:else}<button class="go" onclick={() => ask()}><QrCode />Invite</button>{/if}
        <button aria-pressed={names} onclick={() => (names = !names)}>Names</button><button aria-pressed={teaching} onclick={() => (teaching = !teaching)}>Explain</button>
        <button onclick={() => (clean = true)} title="Only the world is seen (H)"><EyeOff />Hide controls</button><button aria-pressed={full} onclick={whole}><Maximize />Full screen</button><button aria-label="Leave the stage" onclick={close}><X /></button>
      </div>
      <ul class="crew">
        {#each roles as r (r.id)}
          <li style:--c={r.card.colour}>
            <div class="lead"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[r.card.mark]} /></svg><button class="name" title="Open Role Lab" onclick={() => openRole(r.id)}><b>{r.card.name}</b><small>{r.here.length} of {r.card.seats}</small></button>
              <button aria-pressed={r.paused} aria-label={`Pause ${r.card.name}`} title="Nothing they do counts" onclick={() => people.say(r.id, { paused: !r.paused })}><Hand /></button><button aria-pressed={r.muted} aria-label={`Mute ${r.card.name}`} title="They can move, and nothing comes of it" onclick={() => people.say(r.id, { muted: !r.muted })}><VolumeX /></button></div>
            <div class="lead"><button aria-pressed={phoneIs === r.id} onclick={() => take(phoneIs === r.id ? "" : r.id)}><Smartphone />Play it here</button><button aria-pressed={r.alone} title="It plays gently by itself, until somebody comes" onclick={() => { if (r.alone) auto.stop(r.id); else if (!auto.start(r.id)) tell("Every place in that role is taken."); know(); }}><Wand2 />By itself</button></div>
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
</section>

<style>
  .worldstage { position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; color: #eef0fa; background: #000; font: 13px/1.4 var(--ui); }
  .picture { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  canvas { position: absolute; }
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
  .desk { max-height: 46vh; overflow-y: auto; padding: 10px 14px; display: flex; flex-direction: column; gap: 10px; background: #12141d; border-top: 1px solid #2b2f42; }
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
  .mine { position: absolute; z-index: 2; right: 18px; top: 18px; width: min(290px, 44vw); display: flex; flex-direction: column; background: #0b0c12; border: 1px solid #40455e; }
  .mine .bar { display: flex; align-items: center; justify-content: space-between; padding: 4px 4px 4px 12px; }
  .mine .screen { position: relative; height: min(52vh, 480px); }
  .back { position: absolute; right: 8px; top: 8px; opacity: 0.12; }
  .back:hover, .back:focus-visible { opacity: 1; }
  .worldstage :global(svg.lucide-icon), .worldstage :global(svg.lucide) { width: 15px; height: 15px; flex-shrink: 0; }
  @media (max-width: 700px) { .desk { max-height: 56vh; } .code { width: 104px; } }
</style>
